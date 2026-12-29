"use client";

import { UserSearch } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { COMPETENCIES } from "@/lib/competencies";
import { getAttempts, type StudentData } from "@/lib/report/parse";
import { AttemptBrowser } from "@/components/report/attempt-browser";
import { CompetencyCards, DashboardTabs, defaultTab, type ResultTab } from "@/components/report/dashboard";
import { OfflineCards } from "@/components/offline/offline-cards";
import { OfflineAttemptView } from "@/components/offline/offline-report";
import { getOfflineCompetency, offlineAttemptsFor } from "@/lib/offline/competencies";
import { Icon } from "@/components/report/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { adminLookup } from "./actions";

/** Look up any student by email and see their full reports, including internal audit notes. */
export function AdminDashboard() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [data, setData] = useState<StudentData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [slug, setSlug] = useState<string | null>(null);
  const [tab, setTab] = useState<ResultTab>("tr");
  const [pending, startTransition] = useTransition();
  const [actionsSlot, setActionsSlot] = useState<HTMLDivElement | null>(null);

  const lookup = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await adminLookup(email);
      if (result.signedOut) return router.replace("/admin/login");
      if (result.error) {
        setError(result.error);
        setData(null);
        return;
      }
      const next = result.data ?? null;
      setData(next);
      // Start on the same cards and tab the student sees after signing in.
      setSlug(null);
      setTab(defaultTab(next));
    });
  };

  const open = (next: string | null) => {
    setSlug(next);
    window.scrollTo({ top: 0 });
  };
  const switchTab = (next: ResultTab) => {
    setTab(next);
    setSlug(null);
  };
  const current = data && slug && tab === "tr" ? COMPETENCIES.find((c) => c.slug === slug) : undefined;
  const attempts = data && current ? getAttempts(data, current) : [];
  const offlineCurrent = data && slug && tab === "offline" ? getOfflineCompetency(slug) : undefined;
  const offlineAttempts = data && offlineCurrent ? offlineAttemptsFor(data.offline, offlineCurrent.slug) : [];

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-line bg-surface p-5 shadow-sm sm:p-7">
        <h1 className="font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Student lookup</h1>
        <p className="mt-1 text-subtle">Full reports with interviewer audit notes, recordings and recorded levels. Nothing here is stored in the browser.</p>
        <form onSubmit={lookup} className="mt-5 flex flex-wrap gap-3">
          <label className="relative min-w-0 flex-1 basis-72">
            <span className="sr-only">Student email</span>
            <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" />
            <Input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="student@example.com"
              className="h-10 pl-9"
            />
          </label>
          <Button type="submit" disabled={pending} size="lg">
            {pending ? <Spinner /> : <UserSearch aria-hidden />}
            {pending ? "Looking up" : "Look up"}
          </Button>
        </form>
        {error && (
          <p role="alert" className="mt-4 rounded-xl bg-bad-soft px-3 py-2 text-sm text-bad">
            {error}
          </p>
        )}
      </section>

      {data && (
        <div>
          <div className="min-w-0">
            <h2 className="break-words font-serif text-2xl font-semibold tracking-tight text-ink sm:text-4xl">{data.name || data.email}</h2>
            <p className="mt-1 break-all font-mono text-sm text-subtle">{data.email}</p>
          </div>

          {offlineCurrent ? (
            <div className="mt-6 space-y-6">
              <div>
                <button type="button" onClick={() => open(null)} className="no-print text-sm text-subtle hover:text-ink">
                  ← All offline assessments
                </button>
                <p className="mt-2 text-sm font-medium text-subtle">{offlineCurrent.title} · Offline Assessment</p>
              </div>
              {offlineAttempts.length === 0 ? (
                <section className="rounded-2xl border border-line bg-surface p-8 text-center">
                  <p className="font-medium">No {offlineCurrent.title} offline assessment yet</p>
                  <p className="mt-1 text-sm text-subtle">This student hasn&apos;t taken this assessment.</p>
                </section>
              ) : (
                <OfflineAttemptView
                  key={`${data.email}-offline-${offlineCurrent.slug}`}
                  attempts={offlineAttempts}
                  title={offlineCurrent.title}
                  name={data.name || data.email}
                  email={data.email}
                />
              )}
            </div>
          ) : current ? (
            // Same layout as the student's competency page, with admin-only details included.
            <div className="mt-6 space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <button type="button" onClick={() => open(null)} className="no-print text-sm text-subtle hover:text-ink">
                    ← All competencies
                  </button>
                  <p className="mt-2 text-sm font-medium text-subtle">{current.title}</p>
                </div>
                <div ref={setActionsSlot} className="no-print flex flex-wrap items-center gap-2" />
              </div>
              {attempts.length === 0 ? (
                <section className="rounded-2xl border border-line bg-surface p-8 text-center">
                  <p className="font-medium">No {current.title} interview yet</p>
                  <p className="mt-1 text-sm text-subtle">This student hasn&apos;t taken this interview.</p>
                </section>
              ) : (
                // key resets the attempt view when switching student or competency
                <AttemptBrowser
                  key={`${data.email}-${current.slug}`}
                  competency={current}
                  attempts={attempts}
                  name={data.name}
                  email={data.email}
                  actionsSlot={actionsSlot}
                />
              )}
            </div>
          ) : (
            <>
              <DashboardTabs active={tab} onSelect={switchTab} />
              {tab === "offline" ? <OfflineCards attempts={data.offline} onOpen={open} /> : <CompetencyCards data={data} onOpen={open} />}
            </>
          )}
        </div>
      )}
    </div>
  );
}
