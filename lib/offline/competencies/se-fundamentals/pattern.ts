// Software Engineering Fundamentals: section names, pattern and QC (Nov onwards, offline).
import type { OfflineCompetency } from "../types";

export const competency: OfflineCompetency = {
  slug: "se-fundamentals",
  title: "Software Engineering Fundamentals",
  sections: [
    { name: "CS Fundamentals", kind: "MCQ", minutes: 45, questions: "45", marks: 45, cutoff: 18 },
    { name: "Object Oriented Programming 1", kind: "MCQ", minutes: 30, questions: "30", marks: 30, cutoff: 12 },
    { name: "Object Oriented Programming 2", kind: "CODING", minutes: 60, questions: "2M", marks: 60, cutoff: 24 },
    { name: "SQL 1", kind: "MCQ", minutes: 30, questions: "30", marks: 30, cutoff: 12 },
    { name: "SQL 2", kind: "SQL", minutes: 30, questions: "1M, 1H", marks: 50, cutoff: 20 },
  ],
  totalMinutes: 195,
  totalQuestions: 109,
  totalMarks: 215,
  notes: "OOP 2: two medium questions, 30 marks each. SQL 2: one medium (20 marks) and one hard (30 marks).",
};
