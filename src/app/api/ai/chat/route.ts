import { NextResponse, type NextRequest } from "next/server";
import { getLocalDateString } from "@/lib/dates";
import { logger } from "@/lib/logger";
import type { Json } from "@/lib/supabase/database.types";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { runAssistantTurn } from "@/modules/ai/orchestrator";
import { chatRequestSchema } from "@/modules/ai/schema";
import { checkAiDailyQuota, recordAiUsage } from "@/modules/ai/usage";
import { getCurrentProfile } from "@/modules/settings/queries";

function formatSseEvent(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost !== host) {
        return NextResponse.json(
          { ok: false, error: { code: "FORBIDDEN", message: "Cross-origin request blocked." } },
          { status: 403 },
        );
      }
    } catch {
      return NextResponse.json(
        { ok: false, error: { code: "FORBIDDEN", message: "Invalid origin." } },
        { status: 403 },
      );
    }
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: { code: "INTERNAL_ERROR", message: "Supabase is not configured." } },
      { status: 500 },
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { ok: false, error: { code: "UNAUTHORIZED", message: "Authentication required." } },
      { status: 401 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: { code: "VALIDATION_ERROR", message: "Invalid JSON body." } },
      { status: 400 },
    );
  }

  const parsed = chatRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message ?? "Invalid chat request.",
        },
      },
      { status: 400 },
    );
  }

  const profile = await getCurrentProfile(supabase, user.id);
  const timeZone = profile?.timezone ?? "UTC";
  const currency = profile?.currency ?? "USD";
  const locale = profile?.locale ?? "en-US";
  const todayDate = getLocalDateString(new Date(), timeZone);

  const quota = await checkAiDailyQuota(supabase, user.id, Boolean(profile?.is_demo), todayDate);
  if (!quota.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "RATE_LIMITED",
          message: `Daily AI request limit (${quota.limit}) reached. Try again tomorrow.`,
        },
      },
      { status: 429 },
    );
  }

  let conversationId = parsed.data.conversationId;
  if (!conversationId) {
    const title = parsed.data.message.slice(0, 60);
    const { data: conv, error: convErr } = await supabase
      .from("ai_conversations")
      .insert({ user_id: user.id, title })
      .select("id")
      .single();

    if (convErr || !conv) {
      return NextResponse.json(
        { ok: false, error: { code: "INTERNAL_ERROR", message: "Could not start conversation." } },
        { status: 500 },
      );
    }
    conversationId = conv.id;
  }

  const { data: priorMessages } = await supabase
    .from("ai_messages")
    .select("role, content")
    .eq("conversation_id", conversationId)
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
    .limit(12);

  await supabase.from("ai_messages").insert({
    user_id: user.id,
    conversation_id: conversationId,
    role: "user",
    content: parsed.data.message,
  });

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        controller.enqueue(encoder.encode(formatSseEvent("conversation", { conversationId })));

        const result = await runAssistantTurn({
          userMessage: parsed.data.message,
          history: (priorMessages ?? [])
            .filter((m): m is { role: "user" | "assistant"; content: string } =>
              m.role === "user" || m.role === "assistant",
            ),
          contextModule: parsed.data.contextModule,
          ctx: {
            supabase,
            userId: user.id,
            conversationId: conversationId!,
            timeZone,
            currency,
            locale,
          },
        });

        for (const tr of result.toolResults) {
          controller.enqueue(encoder.encode(formatSseEvent("tool_result", tr)));
        }

        // Stream narrative in clean chunks
        const words = result.narrative.split(/(\s+)/);
        for (let i = 0; i < words.length; i += 6) {
          const chunk = words.slice(i, i + 6).join("");
          controller.enqueue(encoder.encode(formatSseEvent("delta", { text: chunk })));
        }

        for (const proposal of result.proposals) {
          controller.enqueue(encoder.encode(formatSseEvent("proposal", proposal)));
        }

        const { data: savedMsg } = await supabase
          .from("ai_messages")
          .insert({
            user_id: user.id,
            conversation_id: conversationId!,
            role: "assistant",
            content: result.narrative,
            grounded_data: (result.toolResults.length > 0 ? result.toolResults : null) as Json,
          })
          .select("id")
          .single();

        if (savedMsg && result.proposals.length > 0) {
          await supabase
            .from("ai_action_proposals")
            .update({ message_id: savedMsg.id })
            .in(
              "id",
              result.proposals.map((p) => p.proposalId),
            )
            .eq("user_id", user.id);
        }

        await recordAiUsage(supabase, user.id, todayDate, result.inputTokens, result.outputTokens);

        controller.enqueue(
          encoder.encode(
            formatSseEvent("done", {
              messageId: savedMsg?.id ?? null,
              usage: { inputTokens: result.inputTokens, outputTokens: result.outputTokens },
            }),
          ),
        );
      } catch (err) {
        logger.error("ai", "AI chat stream failed", { error: err });
        controller.enqueue(
          encoder.encode(
            formatSseEvent("error", {
              code: "INTERNAL_ERROR",
              message: "Assistant could not complete this request. Please try again.",
            }),
          ),
        );
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
