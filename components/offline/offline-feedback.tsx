"use client";

import { useState } from "react";
import {
  percent,
  type OfflineActionItem,
  type OfflineAttempt,
  type OfflinePriority,
  type OfflineSectionFeedback,
  type OfflineStudentFeedback,
} from "@/lib/offline/competencies";
import { Card, Icon } from "@/components/report/ui";
import { formatScore } from "./offline-cards";

type WeakArea = OfflineSectionFeedback["weakAreas"][number];
type ActionItem = OfflineActionItem;
type SectionScore = OfflineAttempt["sections"][number];
type Filter = "All" | OfflinePriority;

const PRIORITIES: OfflinePriority[] = ["High", "Medium", "Low"];

const PRIORITY_STYLE: Record<OfflinePriority, { label: string; footer: string; card: string; text: string; dot: string }> = {
  High: { label: "High severity", footer: "Immediate score blocker", card: "border-rose-100 bg-bad-soft/60", text: "text-bad", dot: "bg-bad-bar" },
  Medium: { label: "Medium priority", footer: "Core concept review", card: "border-amber-100 bg-warn-soft/60", text: "text-warn", dot: "bg-warn-bar" },
  Low: { label: "Refinement", footer: "Polishing topic", card: "border-line bg-slate-50", text: "text-slate-600", dot: "bg-slate-500" },
};

const ACTION_ID = (i: number) => `offline-action-${i}`;

function words(s: string): Set<string> {
  return new Set(s.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2));
}

/** Index of the action item whose topic shares the most words with the weak area's topic, or -1. */
function matchingAction(area: WeakArea, actions: ActionItem[]): number {
  const topic = words(area.topic);
  let best = -1;
  let bestScore = 0;
  actions.forEach((a, i) => {
    const score = [...words(a.topic)].filter((w) => topic.has(w)).length;
    if (score > bestScore) [best, bestScore] = [i, score];
  });
  return best;
}

function scrollToAction(index: number) {
  const el = document.getElementById(index >= 0 ? ACTION_ID(index) : "offline-action-plan");
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  el.classList.add("ring-2", "ring-brand");
  window.setTimeout(() => el.classList.remove("ring-2", "ring-brand"), 1600);
}

/**
 * The AI feedback for one offline attempt: the overall summary, then one tab per assessment
 * section with that section's diagnostic breakdown and action plan.
 */
export function OfflineFeedbackView({ feedback, scores }: { feedback: OfflineStudentFeedback; scores: SectionScore[] }) {
  // Sections stay in assessment order, the order students saw them in the exam.
  const [selected, setSelected] = useState(0);
  const section = feedback.sections[Math.min(selected, feedback.sections.length - 1)];
  return (
    <>
      {feedback.summary && (
        <Card>
          <h2 className="font-display text-base font-semibold">Summary</h2>
          <p className="mt-3 leading-relaxed text-slate-700">{feedback.summary}</p>
        </Card>
      )}

      {section && (
        <>
          <SectionTabs sections={feedback.sections} scores={scores} selected={section} onSelect={setSelected} />
          {/* key resets the filters and search when switching sections */}
          <SectionFeedback key={section.title} section={section} score={scores.find((sc) => sc.title === section.title)} />
        </>
      )}
    </>
  );
}

function SectionTabs({
  sections,
  scores,
  selected,
  onSelect,
}: {
  sections: OfflineSectionFeedback[];
  scores: SectionScore[];
  selected: OfflineSectionFeedback;
  onSelect: (index: number) => void;
}) {
  return (
    <div>
      <h2 className="font-display text-lg font-semibold tracking-tight sm:text-xl">Section-wise feedback</h2>
      <p className="mt-1 text-sm text-subtle">Pick a section to see its gaps and action plan.</p>
      <div role="tablist" aria-label="Assessment sections" className="no-print mt-4 flex gap-2 overflow-x-auto pb-1">
        {sections.map((sec, i) => {
          const active = sec === selected;
          const score = scores.find((sc) => sc.title === sec.title);
          const gaps = sec.weakAreas.length;
          return (
            <button
              key={sec.title}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelect(i)}
              className={`min-w-40 shrink-0 rounded-xl border px-4 py-3 text-left transition ${
                active ? "border-brand bg-white shadow-sm ring-1 ring-brand" : "border-line bg-slate-50 hover:border-slate-300 hover:bg-white"
              }`}
            >
              <span className={`block text-sm font-semibold ${active ? "text-ink" : "text-slate-700"}`}>{sec.title}</span>
              <span className="mt-1 flex items-center justify-between gap-3 font-mono text-xs text-subtle">
                {score ? (
                  <span>
                    {formatScore(score.scored)}/{formatScore(score.max)}
                  </span>
                ) : (
                  <span />
                )}
                <span className={gaps ? "text-warn" : "text-good"}>{gaps ? `${gaps} ${gaps === 1 ? "gap" : "gaps"}` : "No gaps"}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function SectionFeedback({ section, score }: { section: OfflineSectionFeedback; score?: SectionScore }) {
  const pct = score ? percent(score.scored, score.max) : null;
  return (
    <>
      <Card>
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="font-display text-xl font-semibold tracking-tight">{section.title}</h2>
          {score && (
            <p className="font-mono text-sm tabular-nums">
              <span className="font-semibold">{formatScore(score.scored)}</span>
              <span className="text-subtle">/{formatScore(score.max)}</span>
              {pct != null && <span className="ml-2 text-subtle">{pct}%</span>}
            </p>
          )}
        </div>
        {section.summary && <p className="mt-3 leading-relaxed text-slate-700">{section.summary}</p>}
      </Card>
      {section.weakAreas.length > 0 && <DiagnosticBreakdown sectionTitle={section.title} areas={section.weakAreas} actions={section.actionItems} />}
      {section.actionItems.length > 0 && <ActionPlan sectionTitle={section.title} actions={section.actionItems} />}
      {section.weakAreas.length === 0 && section.actionItems.length === 0 && (
        <Card>
          <p className="flex items-center gap-2 text-sm text-good">
            <Icon name="check" className="size-4" />
            No gaps found in this section.
          </p>
        </Card>
      )}
    </>
  );
}

function SectionHeading({ sectionTitle, eyebrow, icon, title, subtitle }: { sectionTitle: string; eyebrow: string; icon: "warning" | "listTodo"; title: string; subtitle: string }) {
  return (
    <div className="min-w-0">
      <p className="text-sm text-subtle">
        {sectionTitle} · {eyebrow}
      </p>
      <h2 className="mt-1 flex items-center gap-2.5 font-display text-xl font-semibold tracking-tight sm:text-2xl">
        <Icon name={icon} className={`size-5 shrink-0 sm:size-6 ${icon === "warning" ? "text-warn-bar" : "text-subtle"}`} />
        {title}
      </h2>
      <p className="mt-1 text-sm text-subtle sm:text-base">{subtitle}</p>
    </div>
  );
}

function DiagnosticBreakdown({ sectionTitle, areas, actions }: { sectionTitle: string; areas: WeakArea[]; actions: ActionItem[] }) {
  const [filter, setFilter] = useState<Filter>("All");
  const [query, setQuery] = useState("");

  const counts = Object.fromEntries(PRIORITIES.map((p) => [p, areas.filter((a) => a.priority === p).length])) as Record<OfflinePriority, number>;
  const q = query.trim().toLowerCase();
  // Numbered in report order, which is most important first.
  const shown = areas
    .map((area, i) => ({ area, n: i + 1 }))
    .filter(({ area }) => filter === "All" || area.priority === filter)
    .filter(({ area }) => !q || `${area.topic} ${area.detail} ${area.whereToWork}`.toLowerCase().includes(q));

  const filters: { id: Filter; label: string }[] = [
    { id: "All", label: `All gaps (${areas.length})` },
    ...PRIORITIES.filter((p) => counts[p] > 0).map((p) => ({ id: p, label: `${p} (${counts[p]})` })),
  ];

  return (
    <Card>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <SectionHeading
          sectionTitle={sectionTitle}
          eyebrow="Diagnostic breakdown"
          icon="warning"
          title="Identified knowledge and implementation gaps"
          subtitle={`${areas.length} specific concept ${areas.length === 1 ? "area" : "areas"} observed in this section.`}
        />
        <div role="group" aria-label="Filter by priority" className="no-print flex shrink-0 flex-wrap gap-1 self-start rounded-xl border border-line bg-slate-50 p-1 lg:self-auto">
          {filters.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              aria-pressed={filter === f.id}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                filter === f.id ? "bg-white text-ink shadow-sm ring-1 ring-line" : "text-subtle hover:text-ink"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <label className="no-print relative mt-5 block">
        <span className="sr-only">Search gaps</span>
        <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-subtle" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search gaps (e.g. joins, inheritance, normalization)…"
          className="h-11 w-full rounded-lg border border-line bg-white pl-10 pr-3 text-sm outline-none transition placeholder:text-subtle focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
        />
      </label>

      {shown.length === 0 ? (
        <p className="mt-6 rounded-lg border border-dashed border-line p-6 text-center text-sm text-subtle">No gaps match your search.</p>
      ) : (
        <ul className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {shown.map(({ area, n }) => (
            <li key={n}>
              <GapCard area={area} n={n} actionIndex={matchingAction(area, actions)} hasActions={actions.length > 0} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function GapCard({ area, n, actionIndex, hasActions }: { area: WeakArea; n: number; actionIndex: number; hasActions: boolean }) {
  const style = PRIORITY_STYLE[area.priority];
  return (
    <article className={`flex h-full flex-col rounded-2xl border p-5 sm:p-6 ${style.card}`}>
      <div className="flex items-center justify-between gap-3">
        <p className={`flex items-center gap-2 text-xs font-semibold uppercase tracking-wider ${style.text}`}>
          <span className={`size-2 rounded-full ${style.dot}`} aria-hidden />
          {style.label}
        </p>
        <span className="font-mono text-xs text-subtle">#{n}</span>
      </div>
      <h3 className="mt-3 font-display text-lg font-semibold leading-snug">{area.topic}</h3>
      <p className="mt-3 text-sm leading-relaxed text-slate-600">{area.detail}</p>
      {area.whereToWork && (
        <p className="mt-3 flex gap-2 text-sm leading-relaxed text-slate-600">
          <Icon name="target" className="mt-0.5 size-4 shrink-0 text-subtle" />
          <span>
            <span className="font-medium text-ink">Where to work: </span>
            {area.whereToWork}
          </span>
        </p>
      )}
      <div className="mt-auto pt-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-black/5 pt-4 text-sm">
          <span className="text-subtle">{style.footer}</span>
          {hasActions && (
            <button
              type="button"
              onClick={() => scrollToAction(actionIndex)}
              className="no-print inline-flex items-center gap-1 rounded-md px-1 py-0.5 font-medium text-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              View action plan
              <Icon name="arrowUpRight" className="size-4" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

function ActionPlan({ sectionTitle, actions }: { sectionTitle: string; actions: ActionItem[] }) {
  return (
    <Card id="offline-action-plan">
      <SectionHeading sectionTitle={sectionTitle} eyebrow="Action plan" icon="listTodo" title="What to practise next" subtitle="Ordered by priority. Start with the high-priority items." />
      <ol className="mt-6 space-y-3">
        {actions.map((a, i) => {
          const style = PRIORITY_STYLE[a.priority];
          return (
            <li key={i} id={ACTION_ID(i)} className="scroll-mt-24 rounded-xl border border-line p-4 transition-shadow sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="flex gap-3 font-semibold">
                  <span className="w-6 shrink-0 font-mono text-sm font-normal text-subtle">{String(i + 1).padStart(2, "0")}</span>
                  {a.topic}
                </p>
                <span className={`flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider ${style.text}`}>
                  <span className={`size-2 rounded-full ${style.dot}`} aria-hidden />
                  {a.priority}
                </span>
              </div>
              <p className="mt-2 pl-9 text-sm leading-relaxed text-slate-700">{a.action}</p>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
