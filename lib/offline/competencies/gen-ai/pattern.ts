// Gen AI: section names, pattern and QC (Nov onwards, offline).
import type { OfflineCompetency } from "../types";

export const competency: OfflineCompetency = {
  slug: "gen-ai",
  title: "Gen AI",
  aliases: ["GenAI", "Generative AI"],
  sections: [{ name: "Gen AI MCQs", kind: "MCQ", minutes: 60, questions: "60", marks: 60, cutoff: 24 }],
  totalMinutes: 60,
  totalQuestions: 60,
  totalMarks: 60,
};
