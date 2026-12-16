// Fetches everything about one offline assessment, keyed by its assessment ID (the same UUID
// Topin calls org_assess_id). Each student takes an assessment at most once, so the result is
// one record per candidate. Nothing here touches the database; the caller decides what to store.

import { chunk, mapLimit, TOPIN_PAGE_SIZE, TopinError, topinGet, topinPost } from "./client";

// ---- Response shapes (from topin-api-reference.md) -----------------------

export type AssessmentStatus = "SCHEDULED" | "IN_PROGRESS" | "COMPLETED";
export type AttemptStatus = "YET_TO_START" | "ATTEMPTED" | "IN_PROGRESS" | "NOT_ATTEMPTED" | "SELECTED" | "REJECTED";
export type SectionType = "CODE_ANALYSIS" | "CODING" | "SQL_CODING" | "PRIMITIVE_CODING" | "HTML_CODING" | "IDE_BASED_CODING";

export type OrgAssessment = {
  assessment_id: string;
  title: string;
  start_datetime: string;
  end_datetime: string;
  published_datetime: string;
  assessment_total_score: number;
};

export type AssessmentDetails = {
  title: string;
  creation_datetime: string;
  published_datetime: string;
  start_datetime: string;
  end_datetime: string;
  total_score: number;
  duration_in_seconds: number;
  status: AssessmentStatus;
  assessment_link: string;
  content_tags?: string[];
  entity_profile_details?: { logo_url: string; name: string };
  custom_properties?: { key: string; value: string }[];
  sections?: { title: string; content_type: string; section_total_score: number; duration_in_seconds: number }[];
};

type InvitedCandidate = { user_id?: string; name: string; email: string; phone_number: string; invited_on: string };

export type AttemptSection = {
  title: string;
  section_type: SectionType | string;
  attempt_status: string;
  user_score: number;
  section_total_score: number;
  time_spent_in_seconds: number;
  attempt_end_reason?: string;
  exam_id: string;
  exam_attempt_id: string;
  trait_details?: { trait_name: string; attempt_score: number; max_score: number }[];
};

export type CandidateAttemptStats = {
  candidate_id: string;
  name: string;
  email: string;
  phone_number: string;
  invited_on: string;
  status: AttemptStatus | string;
  user_total_score: number;
  user_trust_score: number;
  assessment_total_score: number;
  time_spent_in_seconds: number;
  report_link: string;
  exited_by?: string;
  exited_at?: string;
  is_checked_in: boolean;
  section_details: AttemptSection[];
  proctor_details?: Record<string, number | boolean>;
};

export type TagGroupAttempt = { tag_group: string[]; user_score: number; total_score: number; user_score_accuracy_percentage: number };

export type DifficultyAttempt = {
  difficulty_level: string;
  user_score: number;
  total_score: number;
  total_questions_count: number;
  user_score_accuracy_percentage: number;
};

/** Coding, HTML coding and IDE coding summaries share these core fields. */
export type CodingQuestionSummary = {
  question_id: string;
  question_number: number;
  question_status: string;
  short_text: string;
  difficulty: string;
  test_cases_summary?: { total_test_cases_count: number; passed_test_cases_count: number };
  latest_user_submission_score: number;
  max_question_score: number;
  plagiarism_match_score?: number;
  [extra: string]: unknown;
};

// ---- Endpoints -----------------------------------------------------------

/** Every assessment of the organisation in one status (pages through Topin's 20-item limit). */
export async function listOrgAssessments(status: AssessmentStatus): Promise<OrgAssessment[]> {
  const out: OrgAssessment[] = [];
  for (let offset = 0; ; offset += TOPIN_PAGE_SIZE) {
    const page = await topinPost<{ assessments: OrgAssessment[]; total_assessments_count: number }>(
      "/org/assessments/get/v1/",
      { assessments_status: status },
      { offset, limit: TOPIN_PAGE_SIZE },
    );
    out.push(...(page.assessments ?? []));
    if (!page.assessments?.length || out.length >= page.total_assessments_count) return out;
  }
}

export async function getAssessmentDetails(assessmentId: string) {
  return topinPost<{
    assessment_details: AssessmentDetails;
    candidates_stats: { no_of_invited_candidates: number; no_of_in_progress_candidates: number; no_of_attempted_candidates: number };
  }>("/assessment/details/get/v1/", { assessment_id: assessmentId });
}

/** Candidate IDs with their attempt status, in one call. */
async function getAssessmentStats(assessmentId: string) {
  return topinPost<{ candidates_attempt_details?: { candidate_id: string; status: string; user_total_score: number }[] }>(
    "/assessment/stats/get/v1/",
    { assessment_id: assessmentId },
  );
}

type InvitedPage = { candidates_details: InvitedCandidate[]; total_invited_candidates_count: number };

// Topin fails a whole page with a 400 when one invited candidate on it has a blank email (its response
// validation: {"candidates_details":[{},{"email":["This field may not be blank."]},…]}).
const isBlankEmailPage = (error: unknown) =>
  error instanceof TopinError && error.httpStatus === 400 && error.message.includes("may not be blank");

async function listInvitedCandidates(assessmentId: string): Promise<InvitedCandidate[]> {
  const get = (offset: number, limit: number) =>
    topinPost<InvitedPage>("/assessment/invited/candidates/get/v1/", { assessment_id: assessmentId }, { offset, limit });
  const out: InvitedCandidate[] = [];
  let skipped = 0;
  for (let offset = 0; ; offset += TOPIN_PAGE_SIZE) {
    let page: InvitedPage;
    try {
      page = await get(offset, TOPIN_PAGE_SIZE);
    } catch (error) {
      if (!isBlankEmailPage(error)) throw error;
      // Fetch that page one candidate at a time and leave out only the ones Topin can't return. Without
      // an email they couldn't sign in to see a report anyway.
      page = { candidates_details: [], total_invited_candidates_count: Infinity };
      for (let i = 0; i < TOPIN_PAGE_SIZE; i++) {
        try {
          const one = await get(offset + i, 1);
          page.total_invited_candidates_count = one.total_invited_candidates_count;
          if (!one.candidates_details?.length) break;
          page.candidates_details.push(...one.candidates_details);
        } catch (inner) {
          if (!isBlankEmailPage(inner)) throw inner;
          skipped++;
        }
      }
      // Count skipped candidates as seen, so the stop check below still works.
      out.push(...page.candidates_details);
      if (out.length + skipped >= page.total_invited_candidates_count || !page.candidates_details.length) break;
      continue;
    }
    out.push(...(page.candidates_details ?? []));
    if (!page.candidates_details?.length || out.length + skipped >= page.total_invited_candidates_count) break;
  }
  if (skipped) console.log(`· skipped ${skipped} invited candidate(s) with a blank email in Topin`);
  return out;
}

async function getAttemptStats(assessmentId: string, candidateIds: string[]): Promise<CandidateAttemptStats[]> {
  const res = await topinPost<{ candidate_attempt_stats: CandidateAttemptStats[] }>("/assessment/candidates/attempt/stats/get/v1/", {
    assessment_id: assessmentId,
    candidate_ids: candidateIds,
  });
  return res.candidate_attempt_stats ?? [];
}

async function getDifficulty(assessmentId: string, candidateId: string): Promise<DifficultyAttempt[]> {
  const res = await topinPost<{ assess_difficulties: DifficultyAttempt[] }>("/org_assess/user/attempt/difficulty_analysis_details/get/", {
    org_assess_id: assessmentId,
    attempt_user_id: candidateId,
  });
  return res.assess_difficulties ?? [];
}

async function getTagGroups(assessmentId: string, section: AttemptSection): Promise<TagGroupAttempt[]> {
  const res = await topinPost<{ tag_group_attempts: TagGroupAttempt[] }>("/org_assess/user/attempt/exam/tag_group_details/get/", {
    org_assess_id: assessmentId,
    exam_id: section.exam_id,
    exam_attempt_id: section.exam_attempt_id,
  });
  return res.tag_group_attempts ?? [];
}

/**
 * Question-level summary endpoints by section type. Primitive coding (MCQs) is handled by
 * getMcqs; SQL coding only exposes paginated submission lists and is left out for now.
 */
const CODING_SUMMARY_PATH: Partial<Record<string, string>> = {
  CODING: "/org_assess/user/attempt/exam/coding_questions_summary/get/",
  HTML_CODING: "/org_assess/user/attempt/exam/html_coding_questions_summary/get/",
  IDE_BASED_CODING: "/org_assess/user/attempt/exam/ide_coding_questions_summary/get/",
};

async function getCodingQuestions(assessmentId: string, candidateId: string, section: AttemptSection): Promise<CodingQuestionSummary[] | undefined> {
  const path = CODING_SUMMARY_PATH[section.section_type];
  if (!path) return undefined;
  // CODING and HTML_CODING return a bare list; IDE_BASED_CODING wraps it as { questions, session_details }.
  const res = await topinPost<CodingQuestionSummary[] | { questions?: CodingQuestionSummary[] }>(path, {
    org_assess_id: assessmentId,
    attempt_user_id: candidateId,
    exam_attempt_id: section.exam_attempt_id,
  });
  if (Array.isArray(res)) return res;
  return Array.isArray(res?.questions) ? res.questions : [];
}

/** One submission of an IDE coding question. The project zip (submission_url) isn't readable with our key. */
export type IdeSubmission = {
  submission_id: string;
  submission_status: string;
  passed_test_cases_count: number;
  total_test_cases_count: number;
  submission_datetime: string;
};

/** Every submission of one IDE coding question, newest first. */
async function getIdeSubmissions(
  assessmentId: string,
  candidateId: string,
  section: AttemptSection,
  question: { question_id: string; question_number: number },
): Promise<IdeSubmission[]> {
  const res = await topinPost<{ submissions?: (IdeSubmission & { submission_url?: string })[] }>(
    "/user/exam_attempt/ide_coding_question/submissions/",
    {
      org_assess_id: assessmentId,
      attempt_user_id: candidateId,
      exam_attempt_id: section.exam_attempt_id,
      question_id: question.question_id,
      question_number: question.question_number,
    },
  );
  return (res.submissions ?? [])
    .map(({ submission_id, submission_status, passed_test_cases_count, total_test_cases_count, submission_datetime }) => ({
      submission_id,
      submission_status,
      passed_test_cases_count,
      total_test_cases_count,
      submission_datetime,
    }))
    .sort((a, b) => b.submission_datetime.localeCompare(a.submission_datetime));
}

/** One answered MCQ, trimmed to what a report needs. */
export type McqResult = {
  question_id: string;
  question_number: number;
  question: string;
  options: { option_id: string; order: number; content: string }[];
  chosen_option_id: string | null;
  correct_option_id: string | null;
  explanation: string | null;
  result: string;
  score: number;
  time_spent: number;
};

type PrimitiveSubmission = {
  question_details: {
    question_id: string;
    question_number: number;
    question: { content: string };
    options?: { option_id: string; order: number; content: string }[];
  };
  latest_submission: { evaluation_result: string; score: number; time_spent: number; multiple_choice_answer_id: string | null };
  answer?: { multiple_choice_answer_id: string | null; explanation_for_answer?: { content: string } | null };
};

const MCQ_RESULTS = ["CORRECT", "INCORRECT", "PARTIALLY_CORRECT"] as const;

/**
 * Answered MCQs of a PRIMITIVE_CODING section. Topin only lists them filtered by result, so this
 * asks once per result; questions the student skipped appear in none of the lists.
 */
async function getMcqs(assessmentId: string, candidateId: string, section: AttemptSection): Promise<McqResult[]> {
  const out: McqResult[] = [];
  for (const evaluation_result of MCQ_RESULTS) {
    for (let offset = 0; ; offset += TOPIN_PAGE_SIZE) {
      const page = await topinPost<{ submissions?: PrimitiveSubmission[] }>(
        "/org_assess/user/attempt/exam/primitive_coding_questions_submissions/get/",
        { org_assess_id: assessmentId, attempt_user_id: candidateId, exam_attempt_id: section.exam_attempt_id, evaluation_result },
        { offset, length: TOPIN_PAGE_SIZE },
      );
      const subs = page.submissions ?? [];
      for (const s of subs) {
        out.push({
          question_id: s.question_details.question_id,
          question_number: s.question_details.question_number,
          question: s.question_details.question?.content ?? "",
          options: (s.question_details.options ?? []).map(({ option_id, order, content }) => ({ option_id, order, content })),
          chosen_option_id: s.latest_submission.multiple_choice_answer_id,
          correct_option_id: s.answer?.multiple_choice_answer_id ?? null,
          explanation: s.answer?.explanation_for_answer?.content ?? null,
          result: s.latest_submission.evaluation_result,
          score: s.latest_submission.score,
          time_spent: s.latest_submission.time_spent,
        });
      }
      if (subs.length < TOPIN_PAGE_SIZE) break;
    }
  }
  return out.sort((a, b) => a.question_number - b.question_number);
}

/** Latest submission of one coding question (CODING sections), with the problem and visible tests. */
export type CodingSubmission = {
  question_details: {
    question_id: string;
    question_number: number;
    question: { content: string; short_text?: string; difficulty?: string };
    latest_saved_code?: { code_content: string; language: string } | null;
    test_cases?: { test_case_id: string; input: string; output: string }[];
  };
  latest_submission: {
    evaluation_result: string;
    score: number;
    coding_answer: string;
    errors: string | null;
    language: string;
    test_case_results?: { test_case_id: string; errors: string | null; evaluation_result: string }[];
  } | null;
};

/** Full submissions for the given coding questions (Topin batches at most 20 per call). */
async function getCodingSubmissions(
  assessmentId: string,
  candidateId: string,
  section: AttemptSection,
  questions: { question_id: string; question_number: number }[],
): Promise<CodingSubmission[]> {
  const out: CodingSubmission[] = [];
  for (const batch of chunk(questions, TOPIN_PAGE_SIZE)) {
    const res = await topinPost<{ submissions?: CodingSubmission[] }>("/user/exam_attempt/coding/questions/submissions/v1/", {
      org_assess_id: assessmentId,
      attempt_user_id: candidateId,
      exam_attempt_id: section.exam_attempt_id,
      questions: batch,
    });
    out.push(...(res.submissions ?? []));
  }
  return out;
}

/** One SQL question with the candidate's latest submission (null if they never submitted). */
export type SqlSubmission = {
  question_details: {
    question_id: string;
    question_number: number;
    table_names?: string[];
    question: { content: string; short_text?: string; difficulty?: string };
    default_code?: { code_content: string } | null;
    latest_saved_code?: { code_content: string; language: string } | null;
  };
  latest_submission: { evaluation_result: string; coding_answer: string; score: number } | null;
};

/** Every question of a SQL_CODING section, whether or not the candidate submitted it. */
async function getSqlSubmissions(assessmentId: string, candidateId: string, section: AttemptSection): Promise<SqlSubmission[]> {
  const out: SqlSubmission[] = [];
  for (let offset = 0; ; offset += TOPIN_PAGE_SIZE) {
    const page = await topinPost<{ submissions?: SqlSubmission[] }>(
      "/org_assess/user/attempt/exam/sql_coding_questions_submissions/get/",
      { org_assess_id: assessmentId, attempt_user_id: candidateId, exam_attempt_id: section.exam_attempt_id },
      { offset, length: TOPIN_PAGE_SIZE },
    );
    const subs = page.submissions ?? [];
    out.push(...subs);
    if (subs.length < TOPIN_PAGE_SIZE) return out;
  }
}

// ---- Assembled result ----------------------------------------------------

/** Candidate statuses that mean they actually sat the exam. */
const TOOK_EXAM = new Set(["ATTEMPTED", "IN_PROGRESS", "SELECTED", "REJECTED"]);
/** Section statuses worth asking Topin for detail on. */
const SECTION_TAKEN = new Set(["ATTEMPTED", "IN_PROGRESS"]);

export type CandidateSectionResult = AttemptSection & {
  tag_groups?: TagGroupAttempt[];
  coding_questions?: CodingQuestionSummary[];
  mcqs?: McqResult[];
  /** CODING sections: full submissions for the questions attempted without full marks. */
  coding_submissions?: CodingSubmission[];
  sql_submissions?: SqlSubmission[];
  /** IDE_BASED_CODING sections: submission history per question attempted without full marks. */
  ide_submissions?: { question_id: string; submissions: IdeSubmission[] }[];
};

export type CandidateResult = {
  /** Lower-cased; this is what login matches on. */
  email: string;
  candidate_id: string;
  name: string;
  took_exam: boolean;
  attempt: Omit<CandidateAttemptStats, "section_details">;
  sections: CandidateSectionResult[];
  difficulty?: DifficultyAttempt[];
  /** Detail calls that failed for this candidate; the rest of their record is still usable. */
  errors?: string[];
};

export type AssessmentSnapshot = {
  assessment_id: string;
  fetched_at: string;
  details: AssessmentDetails;
  candidates_stats: { no_of_invited_candidates: number; no_of_in_progress_candidates: number; no_of_attempted_candidates: number };
  candidates: CandidateResult[];
  /** Candidate IDs Topin listed but returned no attempt stats for. */
  missing_candidate_ids: string[];
};

export type FetchProgress = (message: string) => void;

function describe(error: unknown): string {
  return error instanceof TopinError ? `${error.path}: ${error.resStatus}` : String(error instanceof Error ? error.message : error);
}

/**
 * Pulls one assessment end to end: details, every candidate's attempt stats, and for those who
 * took it, difficulty analysis plus per-section tag groups and coding question summaries.
 * Per-candidate detail failures are recorded on that candidate instead of failing the run.
 */
export async function fetchAssessmentSnapshot(
  assessmentId: string,
  { concurrency = 4, onProgress = () => {} }: { concurrency?: number; onProgress?: FetchProgress } = {},
): Promise<AssessmentSnapshot> {
  const { assessment_details: details, candidates_stats } = await getAssessmentDetails(assessmentId);
  onProgress(`"${details.title}" (${details.status}) — ${candidates_stats.no_of_invited_candidates} invited, ${candidates_stats.no_of_attempted_candidates} attempted`);

  // Stats lists candidate IDs in one call; the invited list fills in anyone it leaves out.
  const [stats, invited] = await Promise.all([getAssessmentStats(assessmentId), listInvitedCandidates(assessmentId)]);
  const ids = new Set<string>();
  for (const c of stats.candidates_attempt_details ?? []) if (c.candidate_id) ids.add(c.candidate_id);
  for (const c of invited) if (c.user_id) ids.add(c.user_id);
  onProgress(`${ids.size} candidate IDs (${invited.length} invited rows)`);

  const batches = chunk([...ids], TOPIN_PAGE_SIZE);
  const attemptStats = (await mapLimit(batches, concurrency, (batch) => getAttemptStats(assessmentId, batch))).flat();
  const returned = new Set(attemptStats.map((a) => a.candidate_id));
  const missing = [...ids].filter((id) => !returned.has(id));
  onProgress(`attempt stats for ${attemptStats.length} candidates`);

  let done = 0;
  const takers = attemptStats.filter((a) => TOOK_EXAM.has(a.status)).length;
  const candidates = await mapLimit(attemptStats, concurrency, async (stat): Promise<CandidateResult> => {
    const { section_details, ...attempt } = stat;
    const result: CandidateResult = {
      email: (stat.email ?? "").trim().toLowerCase(),
      candidate_id: stat.candidate_id,
      name: stat.name ?? "",
      took_exam: TOOK_EXAM.has(stat.status),
      attempt,
      sections: section_details ?? [],
    };
    if (!result.took_exam) return result;

    const errors: string[] = [];
    const guard = async <R,>(p: Promise<R>): Promise<R | undefined> => {
      try {
        return await p;
      } catch (error) {
        errors.push(describe(error));
        return undefined;
      }
    };

    result.difficulty = await guard(getDifficulty(assessmentId, stat.candidate_id));
    result.sections = [];
    for (const section of section_details ?? []) {
      const enriched: CandidateSectionResult = { ...section };
      if (SECTION_TAKEN.has(section.attempt_status) && section.exam_attempt_id) {
        enriched.tag_groups = await guard(getTagGroups(assessmentId, section));
        enriched.coding_questions = await guard(getCodingQuestions(assessmentId, stat.candidate_id, section));
        if (section.section_type === "PRIMITIVE_CODING") enriched.mcqs = await guard(getMcqs(assessmentId, stat.candidate_id, section));
        if (section.section_type === "SQL_CODING") enriched.sql_submissions = await guard(getSqlSubmissions(assessmentId, stat.candidate_id, section));
        if (section.section_type === "CODING" && enriched.coding_questions) {
          const missed = enriched.coding_questions.filter(
            (q) => q.question_status !== "NOT_ATTEMPTED" && (q.latest_user_submission_score ?? 0) < q.max_question_score,
          );
          if (missed.length) {
            const refs = missed.map(({ question_id, question_number }) => ({ question_id, question_number }));
            enriched.coding_submissions = await guard(getCodingSubmissions(assessmentId, stat.candidate_id, section, refs));
          }
        }
        if (section.section_type === "IDE_BASED_CODING" && enriched.coding_questions) {
          const missed = enriched.coding_questions.filter(
            (q) => q.question_status !== "NOT_ATTEMPTED" && (q.latest_user_submission_score ?? 0) < q.max_question_score,
          );
          const history: NonNullable<CandidateSectionResult["ide_submissions"]> = [];
          for (const q of missed) {
            const submissions = await guard(getIdeSubmissions(assessmentId, stat.candidate_id, section, q));
            if (submissions) history.push({ question_id: q.question_id, submissions });
          }
          if (history.length) enriched.ide_submissions = history;
        }
      }
      result.sections.push(enriched);
    }
    if (errors.length) result.errors = errors;

    done++;
    if (done % 25 === 0 || done === takers) onProgress(`details ${done}/${takers}`);
    return result;
  });

  return {
    assessment_id: assessmentId,
    fetched_at: new Date().toISOString(),
    details,
    candidates_stats,
    candidates,
    missing_candidate_ids: missing,
  };
}

/** Confirms TOPIN_API_KEY is accepted. */
export async function checkApiKey(): Promise<void> {
  await topinGet("/authenticate/v1/");
}
