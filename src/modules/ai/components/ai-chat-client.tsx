"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Database,
  Loader2,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type UiVerifiedCard = {
  toolName: string;
  label: string;
  verifiedData: Record<string, unknown>;
};

export type UiProposalCard = {
  proposalId: string;
  actionType: string;
  summary: string;
  payload: Record<string, unknown>;
  expiresAt: string;
  status: "pending" | "confirmed" | "rejected" | "expired";
};

export type UiChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  verifiedCards?: UiVerifiedCard[];
  proposals?: UiProposalCard[];
};

const QUICK_PROMPTS = [
  "How much did I spend this month?",
  "Help me organize my upcoming week.",
  "Which habits am I struggling to maintain?",
  "Am I making progress toward my goals?",
];

export function AiChatClient({
  initialConversationId,
  initialMessages = [],
  contextModule = "dashboard",
  compact = false,
}: {
  initialConversationId?: string;
  initialMessages?: UiChatMessage[];
  contextModule?: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const [conversationId, setConversationId] = React.useState<string | undefined>(
    initialConversationId,
  );
  const [messages, setMessages] = React.useState<UiChatMessage[]>(initialMessages);
  const [input, setInput] = React.useState("");
  const [streaming, setStreaming] = React.useState(false);
  const [resolvingId, setResolvingId] = React.useState<string | null>(null);
  const scrollRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    setConversationId(initialConversationId);
    setMessages(initialMessages);
  }, [initialConversationId, initialMessages]);

  React.useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, streaming]);

  async function sendPrompt(promptText: string) {
    const trimmed = promptText.trim();
    if (!trimmed || streaming) return;

    const userMsgId = `u-${Date.now()}`;
    const assistantMsgId = `a-${Date.now() + 1}`;

    setInput("");
    setStreaming(true);
    setMessages((prev) => [
      ...prev,
      { id: userMsgId, role: "user", content: trimmed },
      { id: assistantMsgId, role: "assistant", content: "", verifiedCards: [], proposals: [] },
    ]);

    try {
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId,
          message: trimmed,
          contextModule,
        }),
      });

      if (!response.ok || !response.body) {
        const errBody = await response.json().catch(() => null);
        const msg = errBody?.error?.message ?? "Assistant request failed.";
        toast.error(msg);
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantMsgId ? { ...m, content: msg } : m)),
        );
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const chunks = buffer.split("\n\n");
        buffer = chunks.pop() ?? "";

        for (const chunk of chunks) {
          const lines = chunk.split("\n");
          let eventName = "message";
          let dataLine = "";
          for (const line of lines) {
            if (line.startsWith("event:")) eventName = line.slice(6).trim();
            else if (line.startsWith("data:")) dataLine += line.slice(5).trim();
          }
          if (!dataLine) continue;

          try {
            const payload = JSON.parse(dataLine);
            if (eventName === "conversation" && payload.conversationId) {
              setConversationId(payload.conversationId);
            } else if (eventName === "tool_result") {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantMsgId
                    ? { ...m, verifiedCards: [...(m.verifiedCards ?? []), payload] }
                    : m,
                ),
              );
            } else if (eventName === "delta" && typeof payload.text === "string") {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantMsgId ? { ...m, content: m.content + payload.text } : m,
                ),
              );
            } else if (eventName === "proposal") {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantMsgId
                    ? { ...m, proposals: [...(m.proposals ?? []), payload] }
                    : m,
                ),
              );
            } else if (eventName === "error") {
              toast.error(payload.message ?? "Assistant error");
            }
          } catch {
            // Skip malformed SSE frame
          }
        }
      }
      router.refresh();
    } catch {
      toast.error("Connection error while contacting AI assistant.");
    } finally {
      setStreaming(false);
    }
  }

  async function resolveProposal(proposalId: string, decision: "confirm" | "reject") {
    setResolvingId(proposalId);
    try {
      const res = await fetch(`/api/ai/proposals/${proposalId}/${decision}`, { method: "POST" });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast.error(data?.error?.message ?? "Could not resolve action.");
        return;
      }

      const nextStatus = decision === "confirm" ? "confirmed" : "rejected";
      setMessages((prev) =>
        prev.map((m) => ({
          ...m,
          proposals: m.proposals?.map((p) =>
            p.proposalId === proposalId ? { ...p, status: nextStatus } : p,
          ),
        })),
      );
      toast.success(
        decision === "confirm" ? "Confirmed and applied to your workspace" : "Proposal dismissed",
      );
      router.refresh();
    } finally {
      setResolvingId(null);
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div
        ref={scrollRef}
        className={cn(
          "flex-1 space-y-4 overflow-y-auto p-4",
          !compact && "min-h-[420px]",
        )}
      >
        {messages.length === 0 ? (
          <div className="space-y-4 py-4">
            <div className="rounded-lg border border-border-hairline bg-canvas p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                <ShieldCheck className="h-4 w-4 text-positive" />
                <span>Grounded & User-Confirmed AI</span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                Questions query your real account via session-scoped read tools. Verified numbers
                render separately from AI recommendations, and mutations always ask your permission.
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-ink-muted">Try asking:</p>
              <div className="grid gap-2">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => sendPrompt(q)}
                    className="rounded-md border border-border-hairline bg-surface px-3 py-2 text-left text-xs font-medium text-ink hover:bg-subtle transition-colors cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={cn("flex flex-col gap-2", msg.role === "user" ? "items-end" : "items-start")}
            >
              {msg.role === "user" ? (
                <div className="max-w-[85%] rounded-lg bg-subtle px-3.5 py-2 text-sm text-ink">
                  {msg.content}
                </div>
              ) : (
                <div className="w-full space-y-2.5">
                  {/* 1. Verified Account Data Cards */}
                  {msg.verifiedCards && msg.verifiedCards.length > 0 && (
                    <div className="space-y-2">
                      {msg.verifiedCards.map((card, idx) => (
                        <div
                          key={`${card.toolName}-${idx}`}
                          className="rounded-lg border border-border-hairline bg-canvas p-3"
                        >
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-ink">
                              <Database className="h-3.5 w-3.5 text-positive" />
                              <span>Verified Account Data · {card.label}</span>
                            </span>
                            <Badge variant="positive" className="text-[10px]">
                              DB Verified
                            </Badge>
                          </div>
                          <div className="grid gap-1.5 sm:grid-cols-2">
                            {Object.entries(card.verifiedData).map(([k, v]) => (
                              <div key={k} className="text-xs">
                                <span className="text-ink-muted">{k}: </span>
                                <span className="font-mono font-medium text-ink tabular-nums break-words">
                                  {typeof v === "object" ? JSON.stringify(v) : String(v)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* 2. AI Analysis & Narrative */}
                  <div className="rounded-lg border border-border-hairline bg-surface p-3.5">
                    <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium text-ink-muted">
                      <Sparkles className="h-3 w-3 text-brand" />
                      <span>AI Analysis & Suggestions</span>
                    </div>
                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink">
                      {msg.content || (streaming ? "Analyzing your workspace data…" : "")}
                    </p>
                  </div>

                  {/* 3. Pending Confirmation Cards */}
                  {msg.proposals && msg.proposals.length > 0 && (
                    <div className="space-y-2">
                      {msg.proposals.map((prop) => (
                        <div
                          key={prop.proposalId}
                          className="rounded-lg border border-border-hairline border-l-[3px] border-l-brand bg-surface p-3.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-ink">
                              Proposed Action · Requires Confirmation
                            </span>
                            <Badge
                              variant={
                                prop.status === "confirmed"
                                  ? "positive"
                                  : prop.status === "rejected"
                                    ? "default"
                                    : "brand"
                              }
                              className="capitalize text-[10px]"
                            >
                              {prop.status}
                            </Badge>
                          </div>
                          <p className="mt-1.5 text-sm text-ink-secondary">{prop.summary}</p>
                          {prop.status === "pending" && (
                            <div className="mt-3 flex items-center justify-end gap-2">
                              <Button
                                size="sm"
                                variant="secondary"
                                disabled={resolvingId === prop.proposalId}
                                onClick={() => resolveProposal(prop.proposalId, "reject")}
                              >
                                <X className="h-3.5 w-3.5" />
                                <span>Dismiss</span>
                              </Button>
                              <Button
                                size="sm"
                                disabled={resolvingId === prop.proposalId}
                                onClick={() => resolveProposal(prop.proposalId, "confirm")}
                              >
                                {resolvingId === prop.proposalId ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Check className="h-3.5 w-3.5" />
                                )}
                                <span>Confirm & Apply</span>
                              </Button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Chat Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendPrompt(input);
        }}
        className="flex items-center gap-2 border-t border-border-hairline bg-surface p-3"
      >
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={streaming}
          placeholder="Ask about your finances, tasks, habits, or goals…"
          className="h-9 text-sm"
        />
        <Button type="submit" size="icon" disabled={streaming || !input.trim()} aria-label="Send message">
          {streaming ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </Button>
      </form>
    </div>
  );
}
