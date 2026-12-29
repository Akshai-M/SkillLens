"use client";

import { Clock, History as HistoryIcon, Trophy, type LucideIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

type View = "best" | "latest" | "history";

/**
 * Best / Latest / History switcher over a student's attempts (newest first).
 * Shared by interview reports and offline assessment reports: each passes its own
 * history table and attempt view; this handles the tabs and the open/back flow.
 */
export function AttemptSwitcher<T>({
  attempts,
  attemptKey,
  best,
  noun,
  renderAttempt,
  renderHistory,
  emptyTitle,
  emptyBody,
}: {
  attempts: T[];
  attemptKey: (a: T) => string;
  best: T | undefined;
  /** "interview" or "assessment", for "Your latest … is also your best". */
  noun: string;
  renderAttempt: (a: T) => ReactNode;
  renderHistory: (props: { bestKey?: string; onOpen: (key: string) => void }) => ReactNode;
  emptyTitle: string;
  emptyBody: string;
}) {
  // The most recent attempt opens by default.
  const [view, setView] = useState<View>("latest");
  const [selected, setSelected] = useState<string | null>(null);

  const latest = attempts[0];
  const bestKey = best === undefined ? undefined : attemptKey(best);
  const picked = attempts.find((a) => attemptKey(a) === selected);
  const shown = view === "best" ? best : view === "latest" ? latest : picked;

  const views: { id: View; label: string; icon: LucideIcon }[] = [
    { id: "latest", label: "Latest", icon: Clock },
    { id: "best", label: "Best", icon: Trophy },
    { id: "history", label: `History (${attempts.length})`, icon: HistoryIcon },
  ];

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center gap-3">
        <div role="group" aria-label="Choose attempt" className="flex gap-1 rounded-xl bg-brand-soft p-1">
          {views.map((v) => {
            const active = view === v.id;
            return (
              <button
                key={v.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setView(v.id);
                  setSelected(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-sm ${active ? "border-brand bg-surface font-medium text-ink shadow-sm" : "border-transparent text-subtle hover:text-ink"}`}
              >
                <v.icon aria-hidden className="size-4" />
                {v.label}
              </button>
            );
          })}
        </div>
        {view === "best" && latest !== undefined && bestKey === attemptKey(latest) && attempts.length > 1 && (
          <span className="rounded-full bg-good-soft px-3 py-1 text-sm text-good">Your latest {noun} is also your best</span>
        )}
      </div>

      {view === "history" && !picked ? (
        renderHistory({ bestKey, onOpen: setSelected })
      ) : shown !== undefined ? (
        <>
          {view === "history" && (
            <Button type="button" variant="ghost" size="sm" onClick={() => setSelected(null)} className="no-print -ml-3 text-subtle">
              ← Back to all attempts
            </Button>
          )}
          {renderAttempt(shown)}
        </>
      ) : (
        <section className="rounded-2xl border border-line bg-surface p-8">
          <p className="text-lg font-semibold">{emptyTitle}</p>
          <p className="mt-1 text-subtle">{emptyBody}</p>
        </section>
      )}
    </div>
  );
}

/** The table shell for an attempt history list. */
export function HistoryTable({ headers, children }: { headers: { label: string; align?: "right" }[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
      <table className="w-full min-w-[40rem] text-left text-sm">
        <thead className="border-b border-line text-xs uppercase tracking-[0.06em] text-subtle">
          <tr>
            {headers.map((h) => (
              <th key={h.label} scope="col" className={`px-5 py-3.5 font-semibold ${h.align === "right" ? "text-right" : ""}`}>
                {h.label}
              </th>
            ))}
            <th scope="col" className="px-5 py-3.5">
              <span className="sr-only">Open</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}

/** "Best" tag next to the best attempt's date. */
export function BestTag() {
  return <span className="ml-2 rounded bg-good-soft px-1.5 py-0.5 text-xs font-medium text-good">Best</span>;
}

/** The "View" link at the end of a history row. */
export function ViewAttemptButton({ onClick }: { onClick: () => void }) {
  return (
    <Button type="button" variant="link" size="sm" onClick={onClick} className="h-auto p-0">
      View
    </Button>
  );
}
