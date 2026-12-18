"use client";

import Link from "next/link";
import { useState } from "react";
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
import { PlanTab } from "@/components/report/tab-plan";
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
 * One competency's offline attempts (newest first): attempt picker, scores and feedback.
 * Shared by the student's page and the admin lookup.
 */
export function OfflineAttemptView({ attempts, title, name, email }: { attempts: OfflineAttempt[]; title: string; name: string; email: string }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const attempt = attempts.find((a) => a.assessmentId === selectedId) ?? attempts[0];
  const best = bestOfflineAttempt(attempts);

  return (
    <div className="space-y-6">
      {attempts.length > 1 && (
        <AttemptPicker attempts={attempts} selected={attempt} latestId={attempts[0].assessmentId} bestId={best?.assessmentId} onSelect={setSelectedId} />
      )}
      <ScoreHero attempt={attempt} title={title} name={name} email={email} />
      <SectionScores attempt={attempt} />
      {attempt.feedback ? (
        <OfflineFeedbackView key={attempt.assessmentId} feedback={attempt.feedback} scores={attempt.sections} />
      ) : (
        <Card>
          <SectionTitle title="Feedback" />
          <p className="mt-3 text-sm text-subtle">
            Your detailed feedback for this assessment is being prepared. Use Refetch later to check whether it&apos;s ready.
          </p>
        </Card>
      )}
      {attempt.weeklyPlan && attempt.weeklyPlan.length > 0 && (
        <PlanTab
          key={`plan-${attempt.assessmentId}`}
          weeks={attempt.weeklyPlan}
          storageKey={`competency-report:offline-plan:${attempt.assessmentId}:${email}`}
          title={`${attempt.weeklyPlan.length}-Week Guide`}
          subtitle="Built from the gaps in this report: one focus topic a week, with the course to study and practice questions to solve."
          name={name}
        />
      )}
    </div>
  );
}

function AttemptPicker({
  attempts,
  selected,
  latestId,
  bestId,
  onSelect,
}: {
  attempts: OfflineAttempt[];
  selected: OfflineAttempt;
  latestId: string;
  bestId?: string;
  onSelect: (id: string) => void;
}) {
  return (
    <nav aria-label="Attempts" className="no-print flex flex-wrap gap-2">
      {attempts.map((a) => {
        const active = a.assessmentId === selected.assessmentId;
        const tags = [a.assessmentId === latestId && "Latest", a.assessmentId === bestId && "Best"].filter(Boolean).join(" · ");
        return (
          <button
            key={a.assessmentId}
            type="button"
            onClick={() => onSelect(a.assessmentId)}
            aria-pressed={active}
            className={`rounded-lg border px-3 py-2 text-left text-sm transition ${
              active ? "border-brand bg-white text-ink shadow-sm" : "border-line bg-slate-50 text-subtle hover:text-ink"
            }`}
          >
            <span className="block font-medium">{formatExamDate(a.examDate)}</span>
            <span className="font-mono text-xs">
              {formatScore(a.score)}/{formatScore(a.maxScore)}
              {tags && ` · ${tags}`}
            </span>
          </button>
        );
      })}
    </nav>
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
    <Card>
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
