// Frontend Development: section names, pattern and QC (Nov onwards, offline).
import type { OfflineCompetency } from "../types";

export const competency: OfflineCompetency = {
  slug: "frontend-development",
  title: "Frontend Development",
  sections: [
    { name: "HTML & CSS MCQs", kind: "MCQ", minutes: 15, questions: "15", marks: 15, cutoff: 7 },
    { name: "Javascript MCQs", kind: "MCQ", minutes: 15, questions: "15", marks: 15, cutoff: 7 },
    { name: "JS Coding", kind: "CODING", minutes: 40, questions: "2", marks: 20, cutoff: 8 },
    { name: "React MCQs", kind: "MCQ", minutes: 15, questions: "15", marks: 15, cutoff: 6 },
    { name: "React IDE Coding", kind: "IDE", minutes: 90, questions: "1", marks: 40, cutoff: 0 },
    { name: "Production Ready MCQs", kind: "MCQ", minutes: 10, questions: "10", marks: 10, cutoff: 4 },
  ],
  totalMinutes: 185,
  totalQuestions: 58,
  totalMarks: 115,
};
