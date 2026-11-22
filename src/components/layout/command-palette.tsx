"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Search } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { useUIStore } from "@/stores/ui-store";
import { ALL_NAV_ITEMS } from "./nav-items";

export function CommandPalette() {
  const router = useRouter();
  const { commandPaletteOpen, setCommandPaletteOpen, setAiDrawerOpen } = useUIStore();
  const [query, setQuery] = React.useState("");
  const [selectedIndex, setSelectedIndex] = React.useState(0);

  React.useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandPaletteOpen(!commandPaletteOpen);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [commandPaletteOpen, setCommandPaletteOpen]);

  const actions = React.useMemo(() => {
    const navActions = ALL_NAV_ITEMS.map((item) => ({
      id: item.key,
      label: `Go to ${item.label}`,
      hint: item.href,
      icon: item.icon,
      run: () => router.push(item.href),
    }));

    const quickCommands = [
      {
        id: "open-ai",
        label: "Open AI Assistant Drawer",
        hint: "Context-aware assistant",
        icon: ALL_NAV_ITEMS.find((i) => i.key === "assistant")!.icon,
        run: () => setAiDrawerOpen(true),
      },
    ];

    const all = [...navActions, ...quickCommands];
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return all;
    return all.filter(
      (item) =>
        item.label.toLowerCase().includes(trimmed) ||
        item.hint.toLowerCase().includes(trimmed),
    );
  }, [query, router, setAiDrawerOpen]);

  React.useEffect(() => {
    setSelectedIndex(0);
  }, [query, commandPaletteOpen]);

  function executeIndex(index: number) {
    const target = actions[index];
    if (!target) return;
    setCommandPaletteOpen(false);
    setQuery("");
    target.run();
  }

  return (
    <Dialog open={commandPaletteOpen} onOpenChange={setCommandPaletteOpen}>
      <DialogContent hideClose className="p-0 overflow-hidden max-w-md gap-0">
        <DialogTitle className="sr-only">Command Palette</DialogTitle>
        <div className="flex items-center border-b border-border-hairline px-3">
          <Search className="h-4 w-4 text-ink-muted shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setSelectedIndex((prev) => (prev + 1) % Math.max(actions.length, 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setSelectedIndex(
                  (prev) => (prev - 1 + Math.max(actions.length, 1)) % Math.max(actions.length, 1),
                );
              } else if (e.key === "Enter") {
                e.preventDefault();
                executeIndex(selectedIndex);
              }
            }}
            placeholder="Type a page or command…"
            aria-label="Search commands"
            className="h-11 w-full bg-transparent px-2.5 text-sm text-ink placeholder:text-ink-muted focus:outline-none"
          />
          <kbd className="rounded border border-border-hairline bg-subtle px-1.5 py-0.5 font-mono text-[10px] text-ink-muted">
            ESC
          </kbd>
        </div>
        <div className="max-h-72 overflow-y-auto p-1.5">
          {actions.length === 0 ? (
            <p className="py-6 text-center text-xs text-ink-muted">No matching commands.</p>
          ) : (
            actions.map((action, index) => {
              const Icon = action.icon;
              return (
                <button
                  key={action.id}
                  type="button"
                  onClick={() => executeIndex(index)}
                  className={cn(
                    "flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-sm transition-colors cursor-pointer",
                    index === selectedIndex
                      ? "bg-brand-subtle text-brand"
                      : "text-ink hover:bg-subtle",
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                    <span className="font-medium">{action.label}</span>
                  </span>
                  <span className="flex items-center gap-1.5 text-xs text-ink-muted">
                    <span>{action.hint}</span>
                    <ArrowRight className="h-3 w-3" />
                  </span>
                </button>
              );
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
