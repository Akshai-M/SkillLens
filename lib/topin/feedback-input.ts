// Builds the JSON the AI reads to write a candidate's offline feedback: scores, plus only the
// questions they attempted but did not get full marks on. Unattempted questions are left out,
// and so are MCQ options, the candidate's code and test cases.

import { sectionDef, type OfflineCompetency, type OfflineSectionKind } from "../offline/competencies";
import type { AssessmentDetails, CandidateResult, CandidateSectionResult } from "./assessment";

export type WrongMcq = {
  question: string;
  student_answer: string;
  correct_answer: string;
  explanation: string | null;
  result: string;
};

export type WrongCoding = {
  question: string;
  difficulty: string | null;
  language: string | null;
  result: string;
  scored: number;
  max: number;
  errors: string | null;
};

export type WrongSql = {
  question: string;
  tables: string[];
  difficulty: string | null;
  /** INCORRECT, or NOT_SUBMITTED when a query was written but never submitted. */
  result: string;
  scored: number;
};

/**
 * An IDE project question (e.g. "Bookstore Management Portal"). Topin gives no problem statement or
 * code for these, only the project title, test counts and each submission's result.
 */
export type WrongIde = {
  project: string;
  difficulty: string | null;
  /** NOT_SUBMITTED when they worked on it but never submitted. */
  result: string;
  scored: number;
  max: number;
  tests_passed: number | null;
  tests_total: number | null;
  submissions: number;
  /** How many submissions ended in each result, e.g. { PARTIALLY_CORRECT: 4, COMPILE_ERROR: 1 }. */
  submission_results: Record<string, number>;
  /** Tests passed by the first and the last submission, to show whether they improved. */
  first_tests_passed: number | null;
};

export type FeedbackSection = {
  title: string;
  type: string;
  scored: number | null;
  max: number;
  wrong_questions: (WrongMcq | WrongCoding | WrongSql | WrongIde)[];
};

export type FeedbackInput = {
  candidate: string;
  track: string;
  assessment: string;
  score: { scored: number | null; max: number };
  sections: FeedbackSection[];
};

// Topin stores some text as UTF-8 read back as Windows-1252 ("â€”" for "—").
const MOJIBAKE: [string, string][] = [
  ["â€”", "—"],
  ["â€“", "–"],
  ["â€™", "’"],
  ["â€˜", "‘"],
  ["â€œ", "“"],
  ["â€\u009d", "”"],
  ["â€¦", "…"],
  ["Â ", " "],
];

export function cleanText(text: string | null | undefined): string {
  let out = (text ?? "").replace(/\r/g, "");
  for (const [bad, good] of MOJIBAKE) out = out.split(bad).join(good);
  return out.trim();
}

/** Topin sends the string "null" for "no errors". */
function cleanErrors(errors: string | null | undefined): string | null {
  const e = cleanText(errors);
  return e && e !== "null" ? e : null;
}


function wrongMcqs(section: CandidateSectionResult): WrongMcq[] {
  return (section.mcqs ?? [])
    .filter((q) => q.result !== "CORRECT")
    .map((q) => {
      const option = (id: string | null) => cleanText(q.options.find((o) => o.option_id === id)?.content);
      return {
        question: cleanText(q.question),
        student_answer: option(q.chosen_option_id),
        correct_answer: option(q.correct_option_id),
        explanation: cleanText(q.explanation) || null,
        result: q.result,
      };
    });
}

function wrongCoding(section: CandidateSectionResult): WrongCoding[] {
  const summaries = new Map((section.coding_questions ?? []).map((q) => [q.question_id, q]));
  return (section.coding_submissions ?? [])
    .map((s) => {
      const summary = summaries.get(s.question_details.question_id);
      const sub = s.latest_submission;
      return {
        question: cleanText(s.question_details.question.content),
        difficulty: s.question_details.question.difficulty ?? summary?.difficulty ?? null,
        language: sub?.language ?? s.question_details.latest_saved_code?.language ?? null,
        result: sub?.evaluation_result ?? "NOT_SUBMITTED",
        scored: sub?.score ?? summary?.latest_user_submission_score ?? 0,
        max: summary?.max_question_score ?? 0,
        errors: cleanErrors(sub?.errors),
      };
    })
    .filter((q) => q.scored < q.max);
}

function wrongSql(section: CandidateSectionResult): WrongSql[] {
  const out: WrongSql[] = [];
  for (const s of section.sql_submissions ?? []) {
    const d = s.question_details;
    const sub = s.latest_submission;
    if (sub?.evaluation_result === "CORRECT") continue;
    if (!sub) {
      // Attempted only if they typed something beyond the starter code.
      const saved = cleanText(d.latest_saved_code?.code_content);
      if (!saved || saved === cleanText(d.default_code?.code_content)) continue;
    }
    out.push({
      question: cleanText(d.question.content),
      tables: d.table_names ?? [],
      difficulty: d.question.difficulty ?? null,
      result: sub?.evaluation_result ?? "NOT_SUBMITTED",
      scored: sub?.score ?? 0,
    });
  }
  return out;
}

function wrongIde(section: CandidateSectionResult): WrongIde[] {
  const history = new Map((section.ide_submissions ?? []).map((h) => [h.question_id, h.submissions]));
  return (section.coding_questions ?? [])
    .filter((q) => q.question_status !== "NOT_ATTEMPTED" && (q.latest_user_submission_score ?? 0) < q.max_question_score)
    .map((q) => {
      const subs = history.get(q.question_id) ?? []; // newest first
      const results: Record<string, number> = {};
      for (const s of subs) results[s.submission_status] = (results[s.submission_status] ?? 0) + 1;
      return {
        project: cleanText(q.short_text),
        difficulty: q.difficulty ?? null,
        result: subs[0]?.submission_status ?? "NOT_SUBMITTED",
        scored: q.latest_user_submission_score ?? 0,
        max: q.max_question_score,
        tests_passed: q.test_cases_summary?.passed_test_cases_count ?? subs[0]?.passed_test_cases_count ?? null,
        tests_total: q.test_cases_summary?.total_test_cases_count ?? subs[0]?.total_test_cases_count ?? null,
        submissions: subs.length,
        submission_results: results,
        first_tests_passed: subs.length ? subs[subs.length - 1].passed_test_cases_count : null,
      };
    });
}

/** What the AI is told each section kind is, and which Topin section type it must be. */
const KIND: Record<OfflineSectionKind, { label: string; topinType: string; wrong: (s: CandidateSectionResult) => FeedbackSection["wrong_questions"] }> = {
  MCQ: { label: "MCQ", topinType: "PRIMITIVE_CODING", wrong: wrongMcqs },
  CODING: { label: "CODING", topinType: "CODING", wrong: wrongCoding },
  SQL: { label: "SQL", topinType: "SQL_CODING", wrong: wrongSql },
  IDE: { label: "IDE_PROJECT", topinType: "IDE_BASED_CODING", wrong: wrongIde },
};

/**
 * The AI input for one candidate, or null if they did not sit the assessment. Each section is read
 * the way the competency's own pattern says (lib/offline/competencies/<slug>/pattern.ts), so one
 * competency's section kinds never change another's input. Throws when Topin's sections don't match
 * the pattern, so a changed exam is caught at sync time instead of producing a wrong report.
 */
export function buildFeedbackInput(candidate: CandidateResult, details: AssessmentDetails, competency: OfflineCompetency): FeedbackInput | null {
  if (!candidate.took_exam) return null;
  return {
    candidate: candidate.name,
    track: competency.title,
    assessment: details.title,
    score: { scored: candidate.attempt.user_total_score, max: candidate.attempt.assessment_total_score },
    sections: candidate.sections.map((s) => {
      const def = sectionDef(competency, s.title);
      if (!def) throw new Error(`Section "${s.title}" isn't in the ${competency.title} pattern (lib/offline/competencies/${competency.slug}/pattern.ts)`);
      const kind = KIND[def.kind];
      if (s.section_type !== kind.topinType) {
        throw new Error(`Section "${s.title}" is ${s.section_type} in Topin but ${def.kind} in the ${competency.title} pattern`);
      }
      return { title: s.title, type: kind.label, scored: s.user_score, max: s.section_total_score, wrong_questions: kind.wrong(s) };
    }),
  };
}
