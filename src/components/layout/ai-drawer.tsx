"use client";

import Link from "next/link";
import { ExternalLink, Sparkles, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { AiChatClient } from "@/modules/ai/components/ai-chat-client";
import { useUIStore } from "@/stores/ui-store";

export function AiDrawer() {
  const { aiDrawerOpen, setAiDrawerOpen, aiContextModule } = useUIStore();

  if (!aiDrawerOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        aria-hidden="true"
        onClick={() => setAiDrawerOpen(false)}
        className="fixed inset-0 bg-slate-900/30"
      />
      <aside
        role="dialog"
        aria-label="AI Personal Assistant"
        className="relative z-10 flex h-full w-full max-w-[420px] flex-col border-l border-border-hairline bg-surface shadow-xl"
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-border-hairline px-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-brand" strokeWidth={1.75} />
            <span className="text-sm font-semibold text-ink">AI Assistant</span>
            <Badge variant="brand" className="capitalize">
              {aiContextModule}
            </Badge>
          </div>
          <div className="flex items-center gap-1">
            <Link
              href="/assistant"
              onClick={() => setAiDrawerOpen(false)}
              aria-label="Open full AI workspace"
              className="rounded-md p-1.5 text-ink-muted hover:bg-subtle hover:text-ink transition-colors"
            >
              <ExternalLink className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={() => setAiDrawerOpen(false)}
              aria-label="Close AI Assistant drawer"
              className="rounded-md p-1.5 text-ink-muted hover:bg-subtle hover:text-ink transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1">
          <AiChatClient compact contextModule={aiContextModule} />
        </div>
      </aside>
    </div>
  );
}
