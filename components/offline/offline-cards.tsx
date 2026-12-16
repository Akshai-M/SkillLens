"use client";

import Link from "next/link";
import {
  bestOfflineAttempt,
  OFFLINE_COMPETENCIES,
  offlineAttemptsFor,
  percent,
  type OfflineAttempt,
  type OfflineCompetency,
} from "@/lib/offline/competencies";
import { BAR_COLOR, Icon } from "@/components/report/ui";

const MAX_CHIPS = 3;

const OPEN_REPORT_CLASS =
  "flex cursor-pointer items-center gap-2 text-sm font-medium after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-brand sm:text-base";

/** "2026-11-29" → "29 Nov 2026". */
export function formatExamDate(day: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return day || "Date not available";
  return new Date(`${day}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export function formatScore(value: number | null): string {
  return value == null ? "–" : String(Math.round(value * 100) / 100);
}

/**
 * One card per offline competency, taken ones first, in the same layout as the interview cards.
 * Students follow links; the admin passes `onOpen` to open a report in place.
 */
export function OfflineCards({ attempts, onOpen }: { attempts: OfflineAttempt[] | undefined; onOpen?: (slug: string) => void }) {
  const cards = OFFLINE_COMPETENCIES.map((c) => ({ c, attempts: offlineAttemptsFor(attempts, c.slug) })).sort(
    (a, b) => Number(b.attempts.length > 0) - Number(a.attempts.length > 0),
  );
  const taken = cards.filter((x) => x.attempts.length > 0).length;

  return (
    <section className="mt-8 sm:mt-10">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 sm:mb-5">
        <h2 className="font-display text-lg font-semibold tracking-tight sm:text-xl">Offline Assessments</h2>
        <p className="font-mono text-xs text-subtle sm:text-sm">
          {taken} of {OFFLINE_COMPETENCIES.length} taken
        </p>
      </div>
      <ul className="grid grid-cols-1 gap-4 sm:gap-5 md:grid-cols-2">
        {cards.map(({ c, attempts }) => (
          <li key={c.slug}>
            <OfflineCard competency={c} attempts={attempts} onOpen={onOpen && (() => onOpen(c.slug))} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function OfflineCard({ competency, attempts, onOpen }: { competency: OfflineCompetency; attempts: OfflineAttempt[]; onOpen?: () => void }) {
  if (attempts.length === 0) {
    return (
      <div className="flex h-full flex-col rounded-2xl border border-dashed border-line bg-white/60 p-5 sm:p-8">
        <CardHeader title={competency.title}>
          <span className="shrink-0 rounded-full border border-line px-2.5 py-0.5 text-xs text-subtle sm:px-3 sm:py-1 sm:text-sm">Not taken yet</span>
        </CardHeader>
        <p className="mt-5 border-t border-line pt-5 text-sm text-subtle sm:mt-6 sm:pt-6">
          Your results will appear here once you take this offline assessment.
        </p>
        <p className="mt-auto pt-5 font-mono text-xs text-subtle sm:pt-6">
          {competency.sections.length} {competency.sections.length === 1 ? "section" : "sections"} · {competency.totalMinutes} mins · {competency.totalMarks} marks
        </p>
      </div>
    );
  }

  const latest = attempts[0];
  const best = attempts.length > 1 ? bestOfflineAttempt(attempts) : undefined;
  const pct = percent(latest.score, latest.maxScore);
  const count = attempts.length;

  return (
    <div className="group relative flex h-full min-w-0 flex-col rounded-2xl border border-line bg-white p-5 transition hover:border-slate-300 hover:shadow-md active:bg-slate-50 sm:p-8">
      <CardHeader title={competency.title}>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 sm:gap-2 sm:px-3 sm:py-1 sm:text-sm">
          <span className="size-2 rounded-full bg-emerald-500" aria-hidden />
          {count} {count === 1 ? "attempt" : "attempts"}
        </span>
      </CardHeader>

      <div className="mt-5 border-t border-line pt-5 sm:mt-6 sm:pt-6">
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
          <div>
            <p className="text-sm text-subtle">Latest score</p>
            <p className="mt-1 flex items-baseline gap-1.5">
              <span className="font-mono text-3xl font-semibold tabular-nums tracking-tight sm:text-4xl">{formatScore(latest.score)}</span>
              <span className="font-mono text-sm text-subtle">/{formatScore(latest.maxScore)}</span>
            </p>
          </div>
          {pct != null && (
            <div className="sm:text-right">
              <p className="text-sm text-subtle">Percentage</p>
              <p className="mt-1 font-mono font-semibold tabular-nums">{pct}%</p>
            </div>
          )}
        </div>

        <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100 sm:mt-5 sm:h-2.5" aria-hidden>
          <div className={`h-full rounded-full ${BAR_COLOR[competency.slug] ?? "bg-slate-500"}`} style={{ width: `${Math.min(100, Math.max(0, pct ?? 0))}%` }} />
        </div>

        <p className="mt-4 flex items-center gap-2 text-sm text-slate-600 sm:mt-5">
          <Icon name="calendar" className="size-4 shrink-0 text-subtle" />
          {formatExamDate(latest.examDate)}
        </p>
        {best && best !== latest && (
          <p className="mt-2 text-sm text-subtle">
            Best: <span className="font-mono font-medium text-ink">{formatScore(best.score)}/{formatScore(best.maxScore)}</span> on {formatExamDate(best.examDate)}
          </p>
        )}

        {latest.sections.length > 0 && (
          <ul className="mt-3 flex flex-wrap items-center gap-1.5 sm:mt-4 sm:gap-2">
            {latest.sections.slice(0, MAX_CHIPS).map((s) => (
              <li key={s.title} className="max-w-full break-words rounded-md border border-line bg-slate-50 px-2 py-1 font-mono text-[11px] text-slate-600 sm:px-2.5 sm:text-xs">
                {s.title}{" "}
                <span className="font-semibold text-ink">
                  {formatScore(s.scored)}/{formatScore(s.max)}
                </span>
              </li>
            ))}
            {latest.sections.length > MAX_CHIPS && <li className="text-sm text-subtle">+{latest.sections.length - MAX_CHIPS} more</li>}
          </ul>
        )}
      </div>

      <div className="mt-auto pt-5 sm:pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 sm:pt-5">
          <span className={`text-sm ${latest.feedback ? "text-good" : "text-subtle"}`}>
            {latest.feedback ? "Feedback ready" : "Feedback being prepared"}
          </span>
          {/* The ::after overlay makes the whole card open the report. */}
          {onOpen ? (
            <button type="button" onClick={onOpen} className={OPEN_REPORT_CLASS}>
              View report
              <Icon name="arrowRight" className="size-5 transition-transform group-hover:translate-x-1" />
            </button>
          ) : (
            <Link href={`/offline/${competency.slug}`} className={OPEN_REPORT_CLASS}>
              View report
              <Icon name="arrowRight" className="size-5 transition-transform group-hover:translate-x-1" />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

function CardHeader({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0 flex-1 basis-52">
        <h3 className="break-words font-display text-lg font-semibold leading-snug tracking-tight sm:text-2xl">{title}</h3>
      </div>
      {children}
    </div>
  );
}
