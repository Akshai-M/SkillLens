import type { Metadata } from "next";
import { CompetencyPage } from "@/components/competency-page";

export const metadata: Metadata = { title: "AI & ML · Competency Assessment Report" };

export default function Page() {
  return <CompetencyPage slug="ai-ml" />;
}
