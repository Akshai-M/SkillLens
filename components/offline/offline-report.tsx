"use client";

import Link from "next/link";
import {
  bestOfflineAttempt,
  getOfflineCompetency,
  offlineAttemptsFor,
  percent,
  type OfflineAttempt,
} from "@/lib/offline/competencies";
import { useStoredReport } from "@/lib/report/store";
import { ContentSkeleton } from "@/components/app-header";
import { NoStoredData, RefetchBar } from "@/components/report/refetch-bar";
import { Card, Icon, SectionTitle, TONE_BAR, TONE_TEXT, type Tone } from "@/components/report/ui";
import { formatExamDate, formatScore } from "./offline-cards";
import { FileDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { downloadMarkdown } from "@/components/report/export-markdown";
import { AttemptSwitcher, BestTag, HistoryTable, ViewAttemptButton } from "@/components/report/attempt-switcher";
import { PlanTab } from "@/components/report/tab-plan";
import { offlineAttemptToMarkdown, offlinePlanKey } from "./export-markdown";
import { OfflineFeedbackView } from "./offline-feedback";

function scoreTone(pct: number | null): Tone {
  if (pct == null) return "muted";
  return pct >= 70 ? "good" : pct >= 40 ? "warn" : "bad";
}

/** A student's offline assessment results for one competency, rendered from the copy stored in this browser. */
export function OfflineReport({ slug, email, name }: { slug: string; email: string; name: string }) {
  const competency = getOfflineCompetency(slug);
  const data = useStoredReport(email);

  if (data === undefined) return <ContentSkeleton />;
  const title = competency?.title ?? "Offline assessment";

  const header = (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <Link href="/?tab=offline" className="no-print text-sm text-subtle hover:text-ink">
          ← All offline assessments
        </Link>
        <p className="mt-2 text-sm font-medium text-subtle">{title} · Offline Assessment</p>
      </div>
      {data && <RefetchBar fetchedAt={data.fetchedAt} />}
    </div>
  );

  if (data === null) {
    return (
      <>
        {header}
        <NoStoredData />
      </>
    );
  }

  const attempts = offlineAttemptsFor(data.offline, slug);
  if (attempts.length === 0) {
    return (
      <div className="space-y-6">
        {header}
        <section className="rounded-2xl border border-line bg-surface p-8 text-center">
          <p className="font-medium">No {title} offline assessment yet</p>
          <p className="mt-1 text-sm text-subtle">Once you take this assessment, your results will appear here. Use Refetch to check for new results.</p>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {header}
      <OfflineAttemptView attempts={attempts} title={title} name={data.name || name} email={email} />
    </div>
  );
}

/**
 * One competency's offline attempts (newest first) with the same Best / Latest / History
 * switcher as interview reports. Shared by the student's page and the admin lookup.
 */
export function OfflineAttemptView({ attempts, title, name, email }: { attempts: OfflineAttempt[]; title: string; name: string; email: string }) {
  return (
    <AttemptSwitcher
      attempts={attempts}
      attemptKey={(a) => a.assessmentId}
      best={bestOfflineAttempt(attempts)}
      noun="assessment"
      // key resets the section tabs and filters when switching attempts
      renderAttempt={(a) => <OfflineAttemptDetail key={a.assessmentId} attempt={a} title={title} name={name} email={email} />}
      renderHistory={({ bestKey, onOpen }) => <OfflineHistory attempts={attempts} bestKey={bestKey} onOpen={onOpen} />}
      emptyTitle="No scored assessment yet"
      emptyBody="Your best result will show here once an assessment has been scored."
    />
  );
}

/** One attempt: download, scores, feedback and weekly guide. */
function OfflineAttemptDetail({ attempt, title, name, email }: { attempt: OfflineAttempt; title: string; name: string; email: string }) {
  // Download (.md): everything on this page for the selected attempt, weekly guide included.
  const exportMarkdown = () => {
    const slug = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    downloadMarkdown(
      offlineAttemptToMarkdown({ attempt, title, name, email }),
      `${slug(name) || "student"}-${attempt.slug}-offline-${attempt.examDate || "assessment"}-report.md`,
    );
  };

  return (
    <div className="space-y-6">
      <div className="no-print flex justify-end">
        <Button type="button" size="sm" onClick={exportMarkdown}>
          <FileDown aria-hidden /> Download (.md)
        </Button>
      </div>
      <ScoreHero attempt={attempt} title={title} name={name} email={email} />
      {/* Summary and section scores side by side on wide screens, stacked on phones. */}
      <div className={`grid grid-cols-1 gap-6 ${attempt.sections.length > 0 && (!attempt.feedback || attempt.feedback.summary) ? "lg:grid-cols-2" : ""}`}>
        {attempt.feedback ? (
          attempt.feedback.summary && (
            <Card className="h-full">
              <SectionTitle title="Summary" />
              <p className="mt-3 leading-relaxed text-slate-700">{attempt.feedback.summary}</p>
            </Card>
          )
        ) : (
          <Card className="h-full">
            <SectionTitle title="Feedback" />
            <p className="mt-3 text-sm text-subtle">
              Your detailed feedback for this assessment is being prepared. Use Refetch later to check whether it&apos;s ready.
            </p>
          </Card>
        )}
        <SectionScores attempt={attempt} />
      </div>
      {attempt.feedback && <OfflineFeedbackView key={attempt.assessmentId} feedback={attempt.feedback} scores={attempt.sections} />}
      {attempt.weeklyPlan && attempt.weeklyPlan.length > 0 && (
        <PlanTab
          key={`plan-${attempt.assessmentId}`}
          weeks={attempt.weeklyPlan}
          storageKey={offlinePlanKey(attempt.assessmentId, email)}
          title={`${attempt.weeklyPlan.length}-Week Guide`}
          subtitle="Built from the gaps in this report: one focus topic a week, with the course to study and practice questions to solve."
          name={name}
          hideExport
          weekTabs
        />
      )}
    </div>
  );
}

/** Every offline attempt, newest first; attempt 1 is the oldest. */
function OfflineHistory({ attempts, bestKey, onOpen }: { attempts: OfflineAttempt[]; bestKey?: string; onOpen: (key: string) => void }) {
  return (
    <HistoryTable headers={[{ label: "#" }, { label: "Date" }, { label: "Score", align: "right" }, { label: "Percentage", align: "right" }, { label: "Feedback" }]}>
      {attempts.map((a, i) => {
        const pct = percent(a.score, a.maxScore);
        return (
          <tr key={a.assessmentId} className="hover:bg-sunken">
            <td className="px-5 py-3.5 font-mono text-subtle">{attempts.length - i}</td>
            <td className="whitespace-nowrap px-5 py-3.5">
              {formatExamDate(a.examDate)}
              {a.assessmentId === bestKey && <BestTag />}
            </td>
            <td className="px-5 py-3.5 text-right font-semibold tabular-nums">
              {formatScore(a.score)}
              <span className="font-normal text-subtle">/{formatScore(a.maxScore)}</span>
            </td>
            <td className={`px-5 py-3.5 text-right font-mono tabular-nums ${TONE_TEXT[scoreTone(pct)]}`}>{pct != null ? `${pct}%` : "—"}</td>
            <td className="px-5 py-3.5">{a.feedback ? "Ready" : "Being prepared"}</td>
            <td className="px-5 py-3.5 text-right">
              <ViewAttemptButton onClick={() => onOpen(a.assessmentId)} />
            </td>
          </tr>
        );
      })}
    </HistoryTable>
  );
}

function ScoreHero({ attempt, title, name, email }: { attempt: OfflineAttempt; title: string; name: string; email: string }) {
  const pct = percent(attempt.score, attempt.maxScore);
  const tone = scoreTone(pct);
  return (
    <section className="rounded-lg border border-line bg-white p-4 sm:p-8">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0 space-y-2">
          <h1 className="break-words font-display text-2xl font-bold tracking-tight sm:text-3xl">{name}</h1>
          <ul className="flex flex-col gap-1.5 text-sm text-slate-600 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-4">
            <li className="flex items-center gap-1.5 font-medium text-ink">
              <Icon name="book" className="size-4 text-subtle" />
              {title}
            </li>
            <li className="flex items-center gap-1.5 break-all">
              <Icon name="mail" className="size-4 shrink-0 text-subtle" />
              {email}
            </li>
            <li className="flex items-center gap-1.5">
              <Icon name="calendar" className="size-4 text-subtle" />
              {formatExamDate(attempt.examDate)}
            </li>
          </ul>
        </div>
        <div className="lg:text-right">
          <p className="text-sm text-subtle">Total score</p>
          <p className="mt-1 flex items-baseline gap-1.5 lg:justify-end">
            <span className="font-mono text-4xl font-semibold tabular-nums tracking-tight">{formatScore(attempt.score)}</span>
            <span className="font-mono text-sm text-subtle">/{formatScore(attempt.maxScore)}</span>
            {pct != null && <span className={`ml-2 font-mono text-sm font-semibold ${TONE_TEXT[tone]}`}>{pct}%</span>}
          </p>
        </div>
      </div>
    </section>
  );
}

function SectionScores({ attempt }: { attempt: OfflineAttempt }) {
  if (attempt.sections.length === 0) return null;
  return (
    <Card className="h-full">
      <SectionTitle title="Section scores" subtitle="Your score in each section of the assessment." />
      <ul className="mt-5 space-y-4">
        {attempt.sections.map((s) => {
          const pct = percent(s.scored, s.max);
          const tone = scoreTone(pct);
          return (
            <li key={s.title}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="font-medium">{s.title}</span>
                <span className="shrink-0 font-mono tabular-nums">
                  <span className="font-semibold">{formatScore(s.scored)}</span>
                  <span className="text-subtle">/{formatScore(s.max)}</span>
                </span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100" aria-hidden>
                <div className={`h-full rounded-full ${TONE_BAR[tone]}`} style={{ width: `${Math.min(100, Math.max(0, pct ?? 0))}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
