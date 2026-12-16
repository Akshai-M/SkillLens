// The AI feedback system prompt of each offline competency, from its own <slug>/prompt.ts.
// Server only. A competency without a prompt here has no reports generated yet.
import { getOfflineCompetency } from ".";
import { feedbackSystemPrompt as dsa } from "./dsa/prompt";
import { feedbackSystemPrompt as seFundamentals } from "./se-fundamentals/prompt";

const PROMPTS: Record<string, (track: string) => string> = {
  "se-fundamentals": seFundamentals,
  dsa,
};

export function hasFeedbackPrompt(slug: string): boolean {
  return slug in PROMPTS;
}

/** The system prompt for a competency's offline feedback report. Throws when the competency has none yet. */
export function feedbackSystemPromptFor(slug: string): string {
  const prompt = PROMPTS[slug];
  const competency = getOfflineCompetency(slug);
  if (!prompt || !competency) {
    throw new Error(`No offline feedback prompt for "${slug}" yet. Add lib/offline/competencies/${slug}/prompt.ts and register it in prompts.ts.`);
  }
  return prompt(competency.title);
}
