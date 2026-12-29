"use client";

import { BookOpen } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { COMPETENCIES, type Competency } from "@/lib/competencies";
import { formatDate } from "@/lib/report/fields";
import { cardAttempt, getAttempts, isCleared, isScored, type Interview, type StudentData } from "@/lib/report/parse";
import { useStoredReport } from "@/lib/report/store";
import { ContentSkeleton } from "@/components/app-header";
import { OfflineCards } from "@/components/offline/offline-cards";
import { NoStoredData, RefetchBar } from "./refetch-bar";
import { BAR_COLOR, Icon } from "./ui";

const MAX_CHIPS = 3;

const OPEN_REPORT_CLASS =
  "flex cursor-pointer items-center gap-2 text-sm font-medium after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-brand sm:text-base";

export type ResultTab = "tr" | "offline";
type Tab = ResultTab;

const TABS: { id: Tab; label: string; intro: string }[] = [
  { id: "offline", label: "Offline Assessment", intro: "Pick a competency to see your offline assessment results and feedback." },
  { id: "tr", label: "Technical Round", intro: "Pick a competency to see your interview feedback." },
];

/** Offline comes first: students with offline results open on it, everyone else on Technical Round. */
export function defaultTab(data: StudentData | null): Tab {
  return data?.offline?.length ? "offline" : "tr";
}

export function Dashboard({ email, name }: { email: string; name: string }) {
  const data = useStoredReport(email);
  const param = useSearchParams().get("tab");
  if (data === undefined) return <ContentSkeleton />;

  const tab: Tab = param === "offline" || param === "tr" ? param : defaultTab(data);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="break-words font-serif text-2xl font-semibold tracking-tight text-ink sm:text-4xl">Hi {data?.name || name}</h1>
          <p className="mt-1 text-sm text-subtle sm:text-base">{TABS.find((t) => t.id === tab)?.intro}</p>
        </div>
        {data && <RefetchBar fetchedAt={data.fetchedAt} />}
      </div>

      {data === null ? (
        <NoStoredData />
      ) : (
        <>
          <DashboardTabs active={tab} />
          {tab === "offline" ? <OfflineCards attempts={data.offline} /> : <CompetencyCards data={data} />}
        </>
      )}
    </>
  );
}

const TAB_CLASS = "flex-1 rounded-lg border px-4 py-2 text-center text-sm font-medium transition sm:flex-none sm:px-5";
const tabState = (active: boolean) => (active ? "border-brand bg-surface text-ink shadow-sm" : "border-transparent text-subtle hover:text-ink");

/**
 * Switches between interview and offline results. For students the tab lives in the URL so Back
 * returns to it; the admin passes `onSelect` to switch in place.
 */
export function DashboardTabs({ active, onSelect }: { active: Tab; onSelect?: (tab: Tab) => void }) {
  return (
    <nav aria-label="Result type" className="mt-6 flex gap-1 rounded-xl border border-line bg-slate-50 p-1 sm:mt-8 sm:inline-flex">
      {TABS.map((t) =>
        onSelect ? (
          <button
            key={t.id}
            type="button"
            onClick={() => onSelect(t.id)}
            aria-pressed={active === t.id}
            className={`${TAB_CLASS} ${tabState(active === t.id)}`}
          >
            {t.label}
          </button>
        ) : (
          <Link
            key={t.id}
            href={t.id === "tr" ? "/?tab=tr" : "/?tab=offline"}
            replace
            scroll={false}
            aria-current={active === t.id ? "page" : undefined}
            className={`${TAB_CLASS} ${tabState(active === t.id)}`}
          >
            {t.label}
          </Link>
        ),
      )}
    </nav>
  );
}

/**
 * The competency cards grid. Shared by the student home page and the admin lookup, so both
 * always look the same. Students follow links; the admin passes `onOpen` to open a report in place.
 */
export function CompetencyCards({ data, onOpen }: { data: StudentData; onOpen?: (slug: string) => void }) {
  const cards = COMPETENCIES.map((c) => ({ c, attempts: getAttempts(data, c) }))
    // Competencies the student has taken come first; config order otherwise.
    .sort((a, b) => Number(b.attempts.length > 0) - Number(a.attempts.length > 0));
  const taken = cards.filter((x) => x.attempts.length > 0).length;

  return (
    <section className="mt-8 sm:mt-10">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 sm:mb-5">
        <h2 className="font-serif text-xl font-semibold tracking-tight text-ink sm:text-2xl">Competencies Evaluation Matrix</h2>
        <p className="font-mono text-xs text-subtle sm:text-sm">
          {taken} of {COMPETENCIES.length} taken
        </p>
      </div>
      <ul className="grid grid-cols-1 gap-4 sm:gap-5 md:grid-cols-2">
        {cards.map(({ c, attempts }) => (
          <li key={c.slug}>
            <CompetencyCard competency={c} attempts={attempts} onOpen={onOpen && (() => onOpen(c.slug))} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function CompetencyCard({ competency, attempts, onOpen }: { competency: Competency; attempts: Interview[]; onOpen?: () => void }) {
  const count = attempts.length;

  if (count === 0) {
    return (
      <div className="flex h-full flex-col rounded-2xl border border-dashed border-line bg-white/60 p-5 sm:p-8">
        <CardHeader competency={competency}>
          <span className="shrink-0 rounded-full border border-line px-2.5 py-0.5 text-xs text-subtle sm:px-3 sm:py-1 sm:text-sm">No interview yet</span>
        </CardHeader>
        <p className="mt-5 border-t border-line pt-5 text-sm text-subtle sm:mt-6 sm:pt-6">Your feedback will appear here once you take this interview.</p>
        <div className="mt-auto pt-5 sm:pt-6">
          <div className="border-t border-line pt-4 sm:pt-5">
            <PrepMaterialLink competency={competency} />
          </div>
        </div>
      </div>
    );
  }

  // The newest attempt, or the newest completed one when a later interview was cancelled or missed.
  const { shown: latest, newerMissed } = cardAttempt(attempts);
  const scored = isScored(latest);
  const cleared = scored && isCleared(latest.clearance);
  const chips = scored ? topSkills(latest) : [];
  const pendingLabel =
    latest?.status === "cancelled"
      ? "Interview cancelled"
      : latest?.status === "no_show"
        ? "Interview not attended"
        : latest?.status === "completed"
          ? "Under review"
          : "Scheduled";
  const pendingNote =
    latest?.status === "no_show"
      ? "You didn't join this interview, so there's no feedback."
      : latest?.status === "cancelled"
        ? "This interview was cancelled."
        : null;

  return (
    <div className="group relative flex h-full min-w-0 flex-col rounded-2xl border border-line bg-white p-5 transition hover:border-slate-300 hover:shadow-md active:bg-slate-50 sm:p-8">
      <CardHeader competency={competency}>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 sm:gap-2 sm:px-3 sm:py-1 sm:text-sm">
          <span className="size-2 rounded-full bg-emerald-500" aria-hidden />
          {count} {count === 1 ? "attempt" : "attempts"}
        </span>
      </CardHeader>

      <div className="mt-5 border-t border-line pt-5 sm:mt-6 sm:pt-6">
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
          <div>
            <p className="text-sm text-subtle">{newerMissed ? "Latest completed score" : "Latest score"}</p>
            {scored && latest.score != null ? (
              <p className="mt-1 flex items-baseline gap-1.5">
                <span className="font-mono text-3xl font-semibold tabular-nums tracking-tight sm:text-4xl">{latest.score}</span>
                <span className="font-mono text-sm text-subtle">/100</span>
              </p>
            ) : (
              <>
                <p className="mt-1 text-lg font-semibold text-subtle sm:text-xl">{pendingLabel}</p>
                {pendingNote && <p className="mt-1 max-w-sm text-sm text-subtle">{pendingNote}</p>}
              </>
            )}
          </div>
          {scored && latest.clearance && (
            <div className="sm:text-right">
              <p className="text-sm text-subtle">Result</p>
              <p className={`mt-1 font-semibold ${cleared ? "text-good" : "text-bad"}`}>
                {cleared ? `Cleared${latest.level ? ` · ${latest.level}` : ""}` : "Not Cleared"}
              </p>
            </div>
          )}
        </div>

        <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100 sm:mt-5 sm:h-2.5" aria-hidden>
          <div
            className={`h-full rounded-full ${BAR_COLOR[competency.slug] ?? "bg-slate-500"}`}
            style={{ width: `${Math.min(100, Math.max(0, scored ? latest.score ?? 0 : 0))}%` }}
          />
        </div>

        <p className="mt-4 flex items-center gap-2 text-sm text-slate-600 sm:mt-5">
          <Icon name="calendar" className="size-4 shrink-0 text-subtle" />
          {formatDate(latest.date)}
          {latest.time && `, ${latest.time}`}
        </p>
        {newerMissed && (
          <p className="mt-2 text-sm text-subtle">
            {newerMissed === "no_show" ? "A later interview wasn't attended." : "A later interview was cancelled."} Open the report and use History to see every attempt.
          </p>
        )}

        {chips.length > 0 && (
          <ul className="mt-3 flex flex-wrap items-center gap-1.5 sm:mt-4 sm:gap-2">
            {chips.slice(0, MAX_CHIPS).map((s) => (
              <li key={s.name} className="max-w-full break-words rounded-md border border-line bg-slate-50 px-2 py-1 font-mono text-[11px] text-slate-600 sm:px-2.5 sm:text-xs">
                {s.name} <span className="font-semibold text-ink">{s.rating}/5</span>
              </li>
            ))}
            {chips.length > MAX_CHIPS && <li className="text-sm text-subtle">+{chips.length - MAX_CHIPS} more</li>}
          </ul>
        )}
      </div>

      <div className="mt-auto pt-5 sm:pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 sm:pt-5">
          <PrepMaterialLink competency={competency} />
          {/* The ::after overlay makes the whole card open the report; the prep material link sits above it. */}
          {onOpen ? (
            <button type="button" onClick={onOpen} className={OPEN_REPORT_CLASS}>
              View report
              <Icon name="arrowRight" className="size-5 transition-transform group-hover:translate-x-1" />
            </button>
          ) : (
            <Link href={`/${competency.slug}`} className={OPEN_REPORT_CLASS}>
              View report
              <Icon name="arrowRight" className="size-5 transition-transform group-hover:translate-x-1" />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

/** Link to the competency's interview preparation material (the doc shared before scheduling). */
function PrepMaterialLink({ competency }: { competency: Competency }) {
  if (!competency.prepMaterialUrl) return null;
  return (
    <a
      href={competency.prepMaterialUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="relative z-10 inline-flex items-center gap-1.5 rounded-md border border-line bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 hover:text-ink"
    >
      <BookOpen aria-hidden className="size-4" />
      Interview prep material
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}

function CardHeader({ competency, children }: { competency: Competency; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0 flex-1 basis-52">
        <h3 className="break-words font-display text-lg font-semibold leading-snug tracking-tight sm:text-2xl">{competency.title}</h3>
      </div>
      {children}
    </div>
  );
}

/** Rated skills of an attempt, strongest first. */
function topSkills(interview: Interview): { name: string; rating: number }[] {
  const rows = interview.structured
    ? interview.structured.domains.filter((d) => d.status !== "not_assessed").map((d) => ({ name: d.name, rating: d.rating }))
    : interview.skills.map((s) => ({ name: s.title, rating: s.rating }));
  return rows
    .filter((r): r is { name: string; rating: number } => r.rating !== null)
    .sort((a, b) => b.rating - a.rating);
}
