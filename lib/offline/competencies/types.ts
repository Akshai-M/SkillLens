// Types shared by every offline competency. Safe for the browser: no server imports.
import type { AiWeek } from "@/lib/report/ai";

/**
 * What a section contains, which decides what the AI is given for it:
 * MCQ (Topin PRIMITIVE_CODING), CODING (CODING), SQL (SQL_CODING), IDE project (IDE_BASED_CODING).
 */
export type OfflineSectionKind = "MCQ" | "CODING" | "SQL" | "IDE";

export type OfflineSectionDef = {
  /** As Topin titles the section (matched ignoring case, spacing and punctuation). */
  name: string;
  kind: OfflineSectionKind;
  minutes: number;
  /** As written in the pattern: "45", "2M" (two medium), "1M, 1H". */
  questions: string;
  marks: number;
  /** QC: minimum marks to clear this section; null when the section has no cutoff. */
  cutoff: number | null;
};

/** One competency's offline assessment: section names, pattern and QC. */
export type OfflineCompetency = {
  /** Same slug as the competency's Technical Round, where there is one. */
  slug: string;
  title: string;
  /** Other names the Topin assessment title may use for this competency. */
  aliases?: string[];
  sections: OfflineSectionDef[];
  totalMinutes: number;
  totalQuestions: number;
  totalMarks: number;
  /** Extra facts about the exam, such as the languages allowed. */
  notes?: string;
};

// ---- What the student's browser receives -----------------------------------

export type OfflinePriority = "High" | "Medium" | "Low";

/** The student-facing part of the AI report (issue types and review notes are never sent to the browser). */
export type OfflineWeakArea = { topic: string; detail: string; whereToWork: string; priority: OfflinePriority };
export type OfflineActionItem = { topic: string; action: string; priority: OfflinePriority };

/** Feedback for one section of the assessment (CS Fundamentals, SQL 2, …). */
export type OfflineSectionFeedback = {
  title: string;
  summary: string;
  weakAreas: OfflineWeakArea[];
  actionItems: OfflineActionItem[];
};

export type OfflineStudentFeedback = {
  summary: string;
  sections: OfflineSectionFeedback[];
};

export type OfflineAttempt = {
  assessmentId: string;
  slug: string;
  title: string;
  /** Exam day, YYYY-MM-DD, or "" when unknown. */
  examDate: string;
  score: number | null;
  maxScore: number | null;
  sections: { title: string; scored: number | null; max: number | null }[];
  /** null until the report has been generated. */
  feedback: OfflineStudentFeedback | null;
  /** Weekly guide built from the report (only some assessments have one). */
  weeklyPlan?: AiWeek[];
};
