// Backend Development: section names, pattern and QC (Nov onwards, offline).
import type { OfflineCompetency } from "../types";

export const competency: OfflineCompetency = {
  slug: "backend-development",
  title: "Backend Development",
  sections: [
    { name: "Node JS MCQs", kind: "MCQ", minutes: 40, questions: "40", marks: 40, cutoff: 16 },
    { name: "Production Ready MCQs", kind: "MCQ", minutes: 15, questions: "15", marks: 15, cutoff: 6 },
    { name: "Node JS IDE Coding", kind: "IDE", minutes: 120, questions: "2M", marks: 40, cutoff: 16 },
  ],
  totalMinutes: 175,
  totalQuestions: 57,
  totalMarks: 95,
};
