// Model, prices and output schema for offline assessment feedback reports. The AI reads a
// candidate's feedback_input (see lib/topin/feedback-input.ts) with the competency's system
// prompt (lib/offline/competencies/<slug>/prompt.ts) and returns OfflineFeedback.

// Coding sections (CODING, SQL, IDE_PROJECT) are written by Sonnet; MCQ sections by Haiku,
// which reads them nearly as well at a tenth of the cost. The two halves are merged into one report.
export const FEEDBACK_MODEL = "claude-sonnet-5-5";
export const MCQ_FEEDBACK_MODEL = "claude-haiku-5-5";

/** List prices, USD per million tokens (Haiku 5.5: prompts under 100K tokens). */
export const PRICES_PER_MTOK: Record<string, { input: number; output: number; cacheWrite: number; cacheRead: number }> = {
  "claude-sonnet-5-5": { input: 2, output: 10, cacheWrite: 2.5, cacheRead: 0.1 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5, cacheWrite: 0.125, cacheRead: 0.01 },
};

/** Section types in feedback_input that count as coding (written by FEEDBACK_MODEL). */
export const CODING_SECTION_TYPES = new Set(["CODING", "SQL", "IDE_PROJECT"]);

const PRIORITY = { type: "string", enum: ["High", "Medium", "Low"] };

const WEAK_AREA = {
  type: "object",
  additionalProperties: false,
  required: ["topic", "issue_type", "detail", "where_to_work", "priority"],
  properties: {
    topic: { type: "string" },
    issue_type: {
      type: "string",
      enum: ["logic", "edge_case", "approach", "incomplete", "syntax_or_api", "output_format", "mcq_gap"],
    },
    detail: { type: "string" },
    where_to_work: { type: "string" },
    priority: PRIORITY,
  },
};

const ACTION_ITEM = {
  type: "object",
  additionalProperties: false,
  required: ["topic", "action", "priority"],
  properties: { topic: { type: "string" }, action: { type: "string" }, priority: PRIORITY },
};

/**
 * JSON schema the response must match (structured outputs). The section titles come from the
 * candidate's feedback_input, so every entry in "sections" names a real section of the assessment.
 */
export function feedbackSchema(sectionTitles: string[]) {
  return {
    type: "object",
    additionalProperties: false,
    required: ["candidate", "track", "summary", "sections", "notes"],
    properties: {
      candidate: { type: "string" },
      track: { type: "string" },
      summary: { type: "string" },
      sections: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["section", "summary", "weak_areas", "action_items"],
          properties: {
            section: { type: "string", enum: sectionTitles },
            summary: { type: "string" },
            weak_areas: { type: "array", items: WEAK_AREA },
            action_items: { type: "array", items: ACTION_ITEM },
          },
        },
      },
      notes: { type: "string" },
    },
  };
}

type Priority = "High" | "Medium" | "Low";

export type OfflineFeedbackSection = {
  /** The section's title, exactly as in the assessment. */
  section: string;
  summary: string;
  weak_areas: { topic: string; issue_type: string; detail: string; where_to_work: string; priority: Priority }[];
  action_items: { topic: string; action: string; priority: Priority }[];
};

export type OfflineFeedback = {
  candidate: string;
  track: string;
  summary: string;
  sections: OfflineFeedbackSection[];
  notes: string;
};
