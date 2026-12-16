// Saves a fetched offline assessment into skilllens.offline_assessments / offline_attempts.
// Re-running for the same assessment updates scores and feedback_input but never touches
// raw_feedback, so AI output already generated is kept.

import type { Db } from "../db";
import type { AssessmentSnapshot } from "./assessment";
import { offlineCompetencyForTitle } from "../offline/competencies";
import { buildFeedbackInput } from "./feedback-input";

export type SaveSummary = { attempts: number; tookExam: number; withWrongQuestions: number };

// JSON values are sent as text and cast in SQL: postgres.js would otherwise encode a string
// parameter for a jsonb column a second time, storing a JSON string instead of an object.
export async function saveSnapshot(db: Db, snapshot: AssessmentSnapshot): Promise<SaveSummary> {
  const { details } = snapshot;
  // Every assessment must belong to a set-up competency: its pattern decides how sections are read.
  const competency = offlineCompetencyForTitle(details.title);
  if (!competency) throw new Error(`"${details.title}" doesn't match a competency in lib/offline/competencies/; add it there first.`);

  // Build every feedback input before writing anything: a section that doesn't match the competency's
  // pattern (e.g. an older paper) throws here, so a mismatched assessment is never half-saved.
  const rows = snapshot.candidates.map((c) => {
    // Topin marks an exam opened but never answered (timed out by its scheduler) as ATTEMPTED with no
    // total score, e.g. a student who then sat the exam on the other link. Stored as NO_SCORE so it
    // isn't shown to the student as an attempt and gets no report.
    const abandoned = c.took_exam && c.attempt.user_total_score == null;
    return { c, abandoned, input: abandoned ? null : buildFeedbackInput(c, details, competency) };
  });

  await db.query(
    `INSERT INTO skilllens.offline_assessments (assessment_id, title, total_score, sections, exam_date)
     VALUES ($1, $2, $3, $4::text::jsonb, $5::date)
     ON CONFLICT (assessment_id) DO UPDATE
       SET title = EXCLUDED.title, total_score = EXCLUDED.total_score, sections = EXCLUDED.sections,
           exam_date = EXCLUDED.exam_date`,
    [
      snapshot.assessment_id,
      details.title,
      details.total_score,
      JSON.stringify((details.sections ?? []).map((s) => ({ title: s.title, type: s.content_type, max: s.section_total_score }))),
      // Exam day only ("2026-11-29 10:00:00" → "2026-11-29"); used to order a student's attempts.
      details.start_datetime ? details.start_datetime.slice(0, 10) : null,
    ],
  );

  let withWrongQuestions = 0;
  let tookExam = 0;
  for (const { c, abandoned, input } of rows) {
    const status = abandoned ? "NO_SCORE" : c.attempt.status;
    if (c.took_exam && !abandoned) tookExam++;
    if (input?.sections.some((s) => s.wrong_questions.length > 0)) withWrongQuestions++;
    const sectionScores = c.sections.map((s) => ({ title: s.title, scored: s.user_score, max: s.section_total_score }));

    await db.query(
      `INSERT INTO skilllens.offline_attempts
         (assessment_id, candidate_id, email, name, status, user_score, total_score, section_scores, feedback_input)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::text::jsonb, $9::text::jsonb)
       ON CONFLICT (assessment_id, candidate_id) DO UPDATE
         SET email = EXCLUDED.email, name = EXCLUDED.name, status = EXCLUDED.status,
             user_score = EXCLUDED.user_score, total_score = EXCLUDED.total_score,
             section_scores = EXCLUDED.section_scores, feedback_input = EXCLUDED.feedback_input`,
      [
        snapshot.assessment_id,
        c.candidate_id,
        c.email,
        c.name,
        status,
        c.attempt.user_total_score,
        c.attempt.assessment_total_score,
        JSON.stringify(sectionScores),
        input ? JSON.stringify(input) : null,
      ],
    );
  }

  return { attempts: snapshot.candidates.length, tookExam, withWrongQuestions };
}
