"use client";

import { ExternalLink } from "lucide-react";
import { useCallback, useState, useSyncExternalStore } from "react";
import type { AiWeek } from "@/lib/report/ai";
import { Button } from "@/components/ui/button";
import { trackPracticeClick } from "@/lib/analytics/tracker";
import { Icon } from "./ui";

// Ticked tasks are a per-student convenience, kept in this browser only.
const EVENT = "competency-report:plan";
const EMPTY: string[] = [];
const snapshots = new Map<string, { raw: string | null; value: string[] }>();

function read(key: string): string[] {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(key);
  } catch {}
  const cached = snapshots.get(key);
  if (cached && cached.raw === raw) return cached.value;
  let value: string[] = EMPTY;
  try {
    const parsed = raw ? JSON.parse(raw) : null;
    if (Array.isArray(parsed)) value = parsed.filter((x): x is string => typeof x === "string");
  } catch {}
  snapshots.set(key, { raw, value });
  return value;
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function useDoneTasks(storageKey: string) {
  const done = useSyncExternalStore(subscribe, () => read(storageKey), () => EMPTY);
  const toggle = useCallback(
    (id: string) => {
      const current = read(storageKey);
      const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {}
      window.dispatchEvent(new Event(EVENT));
    },
    [storageKey],
  );
  const clear = useCallback(() => {
    try {
      window.localStorage.removeItem(storageKey);
    } catch {}
    window.dispatchEvent(new Event(EVENT));
  }, [storageKey]);
  return { done, toggle, clear };
}

function toMarkdown(weeks: AiWeek[], heading: string, done: string[], name: string): string {
  const total = weeks.reduce((n, w) => n + w.tasks.length + w.questions.length, 0);
  const completed = done.length;
  const lines = [`# ${heading}${name ? ` for ${name}` : ""}`, "", `Progress: ${completed}/${total} completed (tasks and practice questions)`, ""];
  for (const w of weeks) {
    lines.push(`## Week ${w.week}: ${w.focus}`, "");
    if (w.target) lines.push(`**Target:** ${w.target}`, "");
    if (w.why) lines.push(`**Why it matters:** ${w.why}`, "");
    if (w.learning?.length) lines.push("### Learning material", ...w.learning.map((l) => `- ${l.link ? `[${l.name}](${l.link})` : l.name}`), "");
    if (w.tasks.length) lines.push("### Tasks & daily drills", ...w.tasks.map((t, i) => `- [${done.includes(`${w.week}:${i}`) ? "x" : " "}] ${t}`), "");
    if (w.questions.length)
      lines.push(
        "### Practice questions",
        ...w.questions.map((q, i) => `- [${done.includes(questionId(w.week, i)) ? "x" : " "}] ${q.link ? `[${q.name}](${q.link})` : q.name}`),
        "",
      );
    lines.push("---", "");
  }
  return lines.join("\n");
}

/** Ticked practice questions share the task store; their ids are prefixed so they never collide with tasks. */
const questionId = (week: number, index: number) => `q:${week}:${index}`;

export function PlanTab({
  weeks,
  storageKey,
  subtitle,
  name,
  title,
  hideExport = false,
  weekTabs = false,
}: {
  weeks: AiWeek[];
  storageKey: string;
  subtitle: string;
  name: string;
  /** Overrides the default "Personalized N-Week Remediation Roadmap" heading. */
  title?: string;
  /** Hide "Export Plan" when the page has its own download for the whole report. */
  hideExport?: boolean;
  /** One tab per week instead of every week stacked (printing still shows every week). */
  weekTabs?: boolean;
}) {
  const { done, toggle, clear } = useDoneTasks(storageKey);
  const [confirmReset, setConfirmReset] = useState(false);
  const [activeWeek, setActiveWeek] = useState(weeks[0]?.week);
  const weekIds = (w: AiWeek) => [...w.tasks.map((_, i) => `${w.week}:${i}`), ...w.questions.map((_, i) => questionId(w.week, i))];
  // One combined progress figure for tasks and practice questions.
  const validIds = weeks.flatMap(weekIds);
  const doneValid = done.filter((id) => validIds.includes(id));
  const total = validIds.length;
  const completed = doneValid.length;
  const pct = total ? Math.round((completed / total) * 100) : 0;
  const heading = title ?? `Personalized ${weeks.length}-Week Remediation Roadmap`;

  const exportPlan = () => {
    const blob = new Blob([toMarkdown(weeks, heading, doneValid, name)], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${weeks.length}-week-prep-plan${name ? `-${name.toLowerCase().replace(/\s+/g, "-")}` : ""}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 rounded-lg border border-line bg-white p-4 sm:p-7">
      <div data-pdf-block className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-line pb-4 md:flex-row md:items-center">
        <div>
          <h2 className="font-display text-base font-semibold">{heading}</h2>
          <p className="text-xs text-subtle">{subtitle}</p>
        </div>
        <div className="no-print flex shrink-0 flex-wrap items-center gap-3">
          {!hideExport && (
            <Button type="button" variant="secondary" size="sm" onClick={exportPlan}>
              <Icon name="download" /> Export Plan (.md)
            </Button>
          )}
          {completed > 0 &&
            (confirmReset ? (
              <span className="inline-flex items-center gap-2 text-xs">
                <span className="text-subtle">Reset all ticks?</span>
                <Button
                  type="button"
                  variant="destructive"
                  size="xs"
                  onClick={() => {
                    clear();
                    setConfirmReset(false);
                  }}
                >
                  Reset
                </Button>
                <Button type="button" variant="ghost" size="xs" onClick={() => setConfirmReset(false)}>
                  Cancel
                </Button>
              </span>
            ) : (
              <Button type="button" variant="ghost" size="sm" onClick={() => setConfirmReset(true)} className="text-subtle">
                <Icon name="reset" /> Reset
              </Button>
            ))}
        </div>
      </div>

      {total > 0 && (
        <div className="flex flex-col justify-between gap-3 rounded border border-line bg-slate-50 p-4 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <p className="text-xs font-medium text-slate-700">
              Roadmap Completion Progress:{" "}
              <span className="font-mono font-semibold tabular-nums text-ink">
                {completed} of {total} completed
              </span>
            </p>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 sm:w-72" aria-hidden>
              <div className="h-full bg-emerald-600 transition-all duration-300" style={{ width: `${pct}%` }} />
            </div>
          </div>
          <div className="sm:text-right">
            <p className="font-mono text-2xl font-bold tabular-nums">{pct}%</p>
            <p className="text-[11px] text-subtle">Tasks &amp; practice questions</p>
          </div>
        </div>
      )}

      </div>

      {weekTabs && weeks.length > 1 && (
        <div role="tablist" aria-label="Weeks" className="no-print -mx-1 flex gap-2 overflow-x-auto px-1 py-1">
          {weeks.map((w) => {
            const active = w.week === activeWeek;
            const ids = weekIds(w);
            const doneCount = ids.filter((id) => done.includes(id)).length;
            const finished = ids.length > 0 && doneCount === ids.length;
            return (
              <button
                key={w.week}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveWeek(w.week)}
                className={`w-52 shrink-0 rounded-xl border px-4 py-3 text-left transition-colors ${
                  active ? "border-brand bg-white shadow-sm" : "border-line bg-slate-50 hover:border-slate-300 hover:bg-white"
                }`}
              >
                <span className="flex items-center justify-between gap-2 font-mono text-xs font-semibold text-subtle">
                  <span>WEEK {String(w.week).padStart(2, "0")}</span>
                  <span className={finished ? "text-good" : ""}>
                    {doneCount}/{ids.length}
                  </span>
                </span>
                <span className={`mt-1 line-clamp-2 block text-sm font-semibold leading-snug ${active ? "text-ink" : "text-slate-700"}`}>{w.focus}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="space-y-6">
        {weeks.map((w) => (
          <article
            data-pdf-block
            key={w.week}
            className={`print-avoid-break space-y-4 rounded-lg border border-line bg-slate-50/30 p-4 sm:p-6 ${
              weekTabs && weeks.length > 1 && w.week !== activeWeek ? "hidden print:block" : ""
            }`}
          >
            <header className="flex flex-col justify-between gap-3 border-b border-line pb-3 sm:flex-row sm:items-start">
              <div className="space-y-1">
                <p className="flex items-center gap-2 font-mono text-xs font-semibold text-subtle">
                  <Icon name="calendar" className="size-3.5" />
                  <span>WEEK {String(w.week).padStart(2, "0")}</span>
                </p>
                <h3 className="font-display text-lg font-bold">{w.focus}</h3>
              </div>
              {w.target && (
                <div className="shrink-0 sm:max-w-md sm:text-right">
                  <p className="text-xs font-semibold uppercase tracking-wider text-subtle">Milestone Target</p>
                  <p className="mt-0.5 text-xs font-medium text-emerald-800 sm:text-sm">{w.target}</p>
                </div>
              )}
            </header>

            {w.why && (
              <p className="rounded border border-amber-200/70 bg-amber-50/70 p-3 text-xs text-amber-950">
                <span className="font-semibold text-amber-900">Why this week is critical: </span>
                {w.why}
              </p>
            )}

            {w.learning && w.learning.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-700">Learning Material</p>
                <ul className="space-y-2">
                  {w.learning.map((l) => (
                    <li key={l.link || l.name} className="flex items-center justify-between gap-3 rounded border border-line bg-white p-3">
                      <span className="flex min-w-0 items-start gap-3 text-xs leading-relaxed text-slate-800 sm:text-sm">
                        <Icon name="book" className="mt-0.5 size-4 shrink-0 text-subtle" />
                        <span className="min-w-0 break-words">{l.name}</span>
                      </span>
                      {l.link && (
                        <a
                          href={l.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
                        >
                          <span className="underline decoration-blue-600/60 underline-offset-2 group-hover:decoration-blue-700">Open course</span>
                          <ExternalLink aria-hidden className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                          <span className="sr-only">(opens in a new tab)</span>
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {w.tasks.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-700">Actionable Tasks &amp; Drills</p>
                <ul className="grid grid-cols-1 gap-2.5">
                  {w.tasks.map((t, i) => {
                    const id = `${w.week}:${i}`;
                    const checked = done.includes(id);
                    return (
                      <li key={id}>
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={checked}
                          onClick={() => toggle(id)}
                          className={`flex w-full select-none items-start gap-3 rounded border p-3 text-left transition-colors ${
                            checked ? "border-emerald-200 bg-emerald-50/50 text-slate-600 line-through" : "border-line bg-white text-slate-800 hover:border-slate-300"
                          }`}
                        >
                          <Icon name={checked ? "check" : "circle"} className={`mt-0.5 size-4 shrink-0 ${checked ? "text-emerald-600" : "text-slate-400"}`} />
                          <span className="text-xs leading-relaxed sm:text-sm">{t}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {w.questions.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-700">Practice Questions</p>
                <ol className="space-y-2">
                  {w.questions.map((q, i) => (
                    <li key={i}>
                      <PracticeQuestionRow
                        index={i + 1}
                        name={q.name}
                        link={q.link}
                        checked={done.includes(questionId(w.week, i))}
                        onToggle={() => toggle(questionId(w.week, i))}
                        onOpen={() => trackPracticeClick({ name: q.name, link: q.link, week: w.week })}
                      />
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}

/** One practice question: tick it once solved; Solve opens the question in a new tab. */
function PracticeQuestionRow({
  index,
  name,
  link,
  checked,
  onToggle,
  onOpen,
}: {
  index: number;
  name: string;
  link: string;
  checked: boolean;
  onToggle: () => void;
  onOpen: () => void;
}) {
  return (
    <div
      className={`flex items-center justify-between gap-3 rounded border transition-colors ${
        checked ? "border-emerald-200 bg-emerald-50/50" : "border-line bg-white hover:border-slate-300"
      }`}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={checked}
        aria-label={`Mark "${name}" as solved`}
        onClick={onToggle}
        className="flex min-w-0 flex-1 select-none items-start gap-3 p-3 text-left"
      >
        <Icon name={checked ? "check" : "circle"} className={`mt-0.5 size-4 shrink-0 ${checked ? "text-emerald-600" : "text-slate-400"}`} />
        <span className={`min-w-0 break-words text-xs leading-relaxed sm:text-sm ${checked ? "text-slate-600 line-through" : "text-slate-800"}`}>
          <span className="mr-1.5 font-mono text-subtle">{index}.</span>
          {name}
        </span>
      </button>
      {link && (
        <a
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onOpen}
          onAuxClick={(e) => {
            if (e.button === 1) onOpen(); // middle-click opens it too
          }}
          className="group mr-3 inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
        >
          <span className="underline decoration-blue-600/60 underline-offset-2 group-hover:decoration-blue-700">Solve</span>
          <ExternalLink aria-hidden className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      )}
    </div>
  );
}
