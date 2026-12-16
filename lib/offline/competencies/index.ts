// Offline competency assessments (Topin). Each competency lives in its own folder:
//
//   <slug>/pattern.ts   section names, pattern and QC cutoffs
//   <slug>/prompt.ts    the AI feedback system prompt (only competencies that have one)
//
// To add a competency: create its folder, then register it below (and its prompt in ./prompts.ts).
// A student clears an assessment only by reaching the cutoff in every section that has one.
// Safe for the browser: no server imports, no prompts.
import { competency as backendDevelopment } from "./backend-development/pattern";
import { competency as dsa } from "./dsa/pattern";
import { competency as frontendDevelopment } from "./frontend-development/pattern";
import { competency as genAi } from "./gen-ai/pattern";
import { competency as seFundamentals } from "./se-fundamentals/pattern";
import type { OfflineAttempt, OfflineCompetency, OfflineSectionDef } from "./types";

export type * from "./types";

/** In the order the cards are shown. */
export const OFFLINE_COMPETENCIES: OfflineCompetency[] = [frontendDevelopment, dsa, seFundamentals, backendDevelopment, genAi];

function normalize(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

/** "Software Engineering Fundamentals Competency Offline Assessment" → "Software Engineering Fundamentals". */
export function trackFromTitle(title: string): string {
  return title.replace(/\s*competency\s+offline\s+assessment\s*$/i, "").trim() || title;
}

/** The competency a Topin assessment belongs to, from its title. */
export function offlineCompetencyForTitle(title: string): OfflineCompetency | undefined {
  const track = normalize(trackFromTitle(title));
  return OFFLINE_COMPETENCIES.find((c) => [c.title, ...(c.aliases ?? [])].some((name) => normalize(name) === track));
}

export function getOfflineCompetency(slug: string): OfflineCompetency | undefined {
  return OFFLINE_COMPETENCIES.find((c) => c.slug === slug);
}

/** The pattern's definition of a section, matched by name (Topin's section titles follow the pattern). */
export function sectionDef(competency: OfflineCompetency, title: string): OfflineSectionDef | undefined {
  return competency.sections.find((s) => normalize(s.name) === normalize(title));
}

export type SectionQualification = { title: string; scored: number | null; cutoff: number | null; cleared: boolean };

/**
 * QC for one attempt: cleared only when every section with a cutoff reaches it. null when the
 * cutoffs can't be applied (a section isn't in the pattern), so nothing wrong is shown.
 */
export function qualification(
  competency: OfflineCompetency,
  sections: { title: string; scored: number | null }[],
): { cleared: boolean; sections: SectionQualification[] } | null {
  const result: SectionQualification[] = [];
  for (const s of sections) {
    const def = sectionDef(competency, s.title);
    if (!def) return null;
    result.push({ title: s.title, scored: s.scored, cutoff: def.cutoff, cleared: def.cutoff === null || (s.scored ?? 0) >= def.cutoff });
  }
  return { cleared: result.length > 0 && result.every((s) => s.cleared), sections: result };
}

/** A competency's attempts, newest first. */
export function offlineAttemptsFor(attempts: OfflineAttempt[] | undefined, slug: string): OfflineAttempt[] {
  return (attempts ?? []).filter((a) => a.slug === slug).sort((a, b) => b.examDate.localeCompare(a.examDate));
}

export function percent(scored: number | null, max: number | null): number | null {
  return scored == null || !max ? null : Math.round((scored / max) * 100);
}

/** Highest-scoring attempt by percentage. */
export function bestOfflineAttempt(attempts: OfflineAttempt[]): OfflineAttempt | undefined {
  return attempts.reduce<OfflineAttempt | undefined>((best, a) => {
    const p = percent(a.score, a.maxScore) ?? -1;
    return !best || p > (percent(best.score, best.maxScore) ?? -1) ? a : best;
  }, undefined);
}
