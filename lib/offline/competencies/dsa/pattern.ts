// Programming with Problem Solving (DSA): section names, pattern and QC (Nov onwards, offline).
import type { OfflineCompetency } from "../types";

export const competency: OfflineCompetency = {
  slug: "dsa",
  title: "Programming with Problem Solving (DSA)",
  aliases: ["Programming with Problem Solving", "DSA"],
  sections: [
    { name: "Problem Solving Coding", kind: "CODING", minutes: 105, questions: "5", marks: 120, cutoff: 50 },
    { name: "DSA MCQs", kind: "MCQ", minutes: 15, questions: "10", marks: 10, cutoff: null },
  ],
  totalMinutes: 120,
  totalQuestions: 15,
  totalMarks: 130,
  notes: "Coding marks follow the assessment config. Languages allowed: Python, C++, Java (default Python).",
};
