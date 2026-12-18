// A student's offline assessment results, read from the database on login and Refetch.
// Only attempts the student actually took are returned. The AI report is cut down to its
// student-facing parts; feedback_input (questions and answers) never leaves the server.
import { db } from "../db";
import { DSA_PLAN_ASSESSMENTS, dsaWeeklyPlan } from "./practice/dsa-plan";
import {
  offlineCompetencyForTitle,
  percent,
  type OfflineActionItem,
  type OfflineAttempt,
  type OfflinePriority,
  type OfflineSectionFeedback,
  type OfflineStudentFeedback,
  type OfflineWeakArea,
} from "./competencies";
import type { OfflineFeedback, OfflineFeedbackSection } from "./feedback-prompt";

const TOOK_EXAM = ["ATTEMPTED", "IN_PROGRESS", "SELECTED", "REJECTED"];

type Row = {
  assessment_id: string;
  name: string;
  title: string;
  exam_date: string | Date | null;
  user_score: string | number | null;
  total_score: string | number | null;
  section_scores: { title: string; scored: number | null; max: number | null }[] | null;
  raw_feedback: string | null;
};

function toNumber(value: string | number | null): number | null {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function toDay(value: string | Date | null): string {
  if (!value) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return value.slice(0, 10);
}

const PRIORITIES = new Set<OfflinePriority>(["High", "Medium", "Low"]);
const priority = (p: unknown): OfflinePriority => (PRIORITIES.has(p as OfflinePriority) ? (p as OfflinePriority) : "Medium");
const text = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

function weakAreas(list: unknown): OfflineWeakArea[] {
  return (Array.isArray(list) ? (list as Partial<OfflineFeedbackSection["weak_areas"][number]>[]) : [])
    .map((w) => ({
      topic: text(w?.topic),
      detail: text(w?.detail),
      whereToWork: text(w?.where_to_work),
      priority: priority(w?.priority),
    }))
    .filter((w) => w.topic && w.detail);
}

function actionItems(list: unknown): OfflineActionItem[] {
  return (Array.isArray(list) ? (list as Partial<OfflineFeedbackSection["action_items"][number]>[]) : [])
    .map((a) => ({ topic: text(a?.topic), action: text(a?.action), priority: priority(a?.priority) }))
    .filter((a) => a.action);
}

/**
 * The parts of the AI report a student sees (the same in the admin lookup).
 * Reports written before section-wise output (top-level weak_areas / action_items) become one
 * "Overall" section. null when there's no usable report.
 */
export function studentFeedback(raw: string | null): OfflineStudentFeedback | null {
  if (!raw) return null;
  let report: Partial<OfflineFeedback> & { weak_areas?: unknown; action_items?: unknown };
  try {
    report = JSON.parse(raw) as typeof report;
  } catch {
    return null;
  }
  const summary = text(report.summary);
  let sections: OfflineSectionFeedback[] = (Array.isArray(report.sections) ? report.sections : []).map((sec) => ({
    title: text(sec?.section),
    summary: text(sec?.summary),
    weakAreas: weakAreas(sec?.weak_areas),
    actionItems: actionItems(sec?.action_items),
  }));
  if (sections.length === 0 && (report.weak_areas || report.action_items)) {
    sections = [{ title: "Overall", summary: "", weakAreas: weakAreas(report.weak_areas), actionItems: actionItems(report.action_items) }];
  }
  sections = sections.filter((sec) => sec.title && (sec.summary || sec.weakAreas.length || sec.actionItems.length));
  if (!summary && sections.length === 0) return null;
  return { summary, sections };
}

/** The student's taken offline assessments, plus the name Topin has for them. */
export async function fetchOfflineAttempts(email: string): Promise<{ attempts: OfflineAttempt[]; name: string }> {
  const conn = await db();
  const rows = await conn.query<Row>(
    `SELECT a.assessment_id, a.name, s.title, s.exam_date, a.user_score, a.total_score, a.section_scores, a.raw_feedback
       FROM skilllens.offline_attempts a
       JOIN skilllens.offline_assessments s USING (assessment_id)
      WHERE a.email = $1 AND a.status = ANY($2::text[])`,
    [email.trim().toLowerCase(), TOOK_EXAM],
  );

  const attempts: OfflineAttempt[] = [];
  for (const r of rows) {
    const competency = offlineCompetencyForTitle(r.title);
    if (!competency) continue;
    const score = toNumber(r.user_score);
    const maxScore = toNumber(r.total_score);
    const feedback = studentFeedback(r.raw_feedback);
    const weeklyPlan = DSA_PLAN_ASSESSMENTS.has(r.assessment_id) ? dsaWeeklyPlan(feedback, percent(score, maxScore)) : [];
    attempts.push({
      assessmentId: r.assessment_id,
      slug: competency.slug,
      title: competency.title,
      examDate: toDay(r.exam_date),
      score,
      maxScore,
      sections: (r.section_scores ?? []).map((s) => ({ title: s.title, scored: toNumber(s.scored), max: toNumber(s.max) })),
      feedback,
      ...(weeklyPlan.length > 0 && { weeklyPlan }),
    });
  }
  attempts.sort((a, b) => b.examDate.localeCompare(a.examDate));
  return { attempts, name: rows.find((r) => r.name)?.name ?? "" };
}
