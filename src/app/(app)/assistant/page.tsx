import type { Metadata } from "next";
import Link from "next/link";
import { MessageSquare, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { requireUser } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import {
  AiChatClient,
  type UiChatMessage,
  type UiProposalCard,
  type UiVerifiedCard,
} from "@/modules/ai/components/ai-chat-client";

export const metadata: Metadata = { title: "AI Assistant" };

export default async function AssistantPage({
  searchParams,
}: {
  searchParams: Promise<{ c?: string }>;
}) {
  const [{ supabase, user }, params] = await Promise.all([requireUser(), searchParams]);

  const { data: conversations } = await supabase
    .from("ai_conversations")
    .select("id, title, updated_at")
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false })
    .limit(20);

  const activeConvId = params.c && conversations?.some((c) => c.id === params.c)
    ? params.c
    : undefined;

  let initialMessages: UiChatMessage[] = [];

  if (activeConvId) {
    const [msgsRes, propsRes] = await Promise.all([
      supabase
        .from("ai_messages")
        .select("*")
        .eq("conversation_id", activeConvId)
        .eq("user_id", user.id)
        .order("created_at", { ascending: true }),
      supabase
        .from("ai_action_proposals")
        .select("*")
        .eq("conversation_id", activeConvId)
        .eq("user_id", user.id)
        .order("created_at", { ascending: true }),
    ]);

    const propsByMsg = new Map<string, UiProposalCard[]>();
    for (const p of propsRes.data ?? []) {
      const key = p.message_id ?? "unattached";
      const arr = propsByMsg.get(key) ?? [];
      arr.push({
        proposalId: p.id,
        actionType: p.action_type,
        summary: p.summary,
        payload: p.payload as Record<string, unknown>,
        expiresAt: p.expires_at,
        status: p.status,
      });
      propsByMsg.set(key, arr);
    }

    initialMessages = (msgsRes.data ?? [])
      .filter((m) => m.role === "user" || m.role === "assistant")
      .map((m) => ({
        id: m.id,
        role: m.role as "user" | "assistant",
        content: m.content,
        verifiedCards: Array.isArray(m.grounded_data)
          ? (m.grounded_data as unknown as UiVerifiedCard[])
          : undefined,
        proposals: propsByMsg.get(m.id),
      }));
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-ink">AI Personal Assistant</h2>
          <p className="text-sm text-ink-secondary">
            Session-scoped Gemini analysis separating verified database metrics from AI
            recommendations.
          </p>
        </div>
        <Button size="sm" variant="secondary" asChild>
          <Link href="/assistant">
            <Plus className="h-4 w-4" />
            <span>New Chat</span>
          </Link>
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-4">
        <Card className="p-3 lg:col-span-1 space-y-1.5 h-fit">
          <p className="px-2 py-1 text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Conversations
          </p>
          {(conversations ?? []).length === 0 ? (
            <p className="px-2 py-4 text-xs text-ink-muted">No conversation history yet.</p>
          ) : (
            (conversations ?? []).map((conv) => (
              <Link
                key={conv.id}
                href={`/assistant?c=${conv.id}`}
                className={cn(
                  "flex items-center gap-2 rounded-md px-2.5 py-2 text-xs font-medium transition-colors",
                  conv.id === activeConvId
                    ? "bg-brand-subtle text-brand"
                    : "text-ink-secondary hover:bg-subtle hover:text-ink",
                )}
              >
                <MessageSquare className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{conv.title}</span>
              </Link>
            ))
          )}
        </Card>

        <Card className="lg:col-span-3 flex h-[640px] flex-col overflow-hidden">
          <AiChatClient
            initialConversationId={activeConvId}
            initialMessages={initialMessages}
            contextModule="assistant"
          />
        </Card>
      </div>
    </div>
  );
}
