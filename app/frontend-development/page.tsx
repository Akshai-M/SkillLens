import type { Metadata } from "next";
import { CompetencyPage } from "@/components/competency-page";

export const metadata: Metadata = { title: "Frontend Development · Competency Assessment Report" };

export default function Page() {
  return <CompetencyPage slug="frontend-development" />;
}
