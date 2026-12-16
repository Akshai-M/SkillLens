import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AnalyticsTracker } from "@/components/analytics-tracker";
import { AppHeader, PageSkeleton } from "@/components/app-header";
import { OfflineReport } from "@/components/offline/offline-report";
import { requireStudent } from "@/lib/auth";
import { getOfflineCompetency, OFFLINE_COMPETENCIES } from "@/lib/offline/competencies";

export function generateStaticParams() {
  return OFFLINE_COMPETENCIES.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata(props: PageProps<"/offline/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const competency = getOfflineCompetency(slug);
  return { title: competency ? `${competency.title} · Offline Assessment Report` : "Offline Assessment Report" };
}

/** Server shell for an offline report: checks the session cookie, then the client renders from localStorage. */
export default function Page(props: PageProps<"/offline/[slug]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Shell params={props.params} />
    </Suspense>
  );
}

async function Shell({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!getOfflineCompetency(slug)) notFound();
  const student = await requireStudent();
  return (
    <>
      <AnalyticsTracker />
      <AppHeader />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-28 pt-6 sm:px-6 sm:pb-24 sm:pt-8 lg:px-8">
        <OfflineReport slug={slug} email={student.email} name={student.name} />
      </main>
    </>
  );
}
