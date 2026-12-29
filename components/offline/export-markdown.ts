// Markdown export of one offline attempt: exactly what the student sees on screen
// (scores, summary, section-wise feedback and the weekly guide with this browser's ticks).
import { percent, type OfflineAttempt } from "@/lib/offline/competencies";
import { formatExamDate, formatScore } from "./offline-cards";

/** Where the weekly guide's ticks are saved in this browser. */
export const offlinePlanKey = (assessmentId: string, email: string) => `competency-report:offline-plan:${assessmentId}:${email}`;

function readTicks(key: string): string[] {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(key) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

const score = (scored: number | null, max: number | null) => {
  const pct = percent(scored, max);
  return `${formatScore(scored)} / ${formatScore(max)}${pct != null ? ` (${pct}%)` : ""}`;
};

const link = (name: string, url: string) => (url ? `[${name}](${url})` : name);

export function offlineAttemptToMarkdown({ attempt, title, name, email }: { attempt: OfflineAttempt; title: string; name: string; email: string }): string {
  const out: string[] = [
    `# ${title} · Offline Assessment Report`,
    "",
    `**Student:** ${name}  `,
    `**Email:** ${email}  `,
    `**Exam date:** ${formatExamDate(attempt.examDate)}  `,
    `**Total score:** ${score(attempt.score, attempt.maxScore)}`,
    "",
  ];

  if (attempt.sections.length) {
    out.push("## Section Scores", "", "| Section | Score |", "|---|---|");
    for (const s of attempt.sections) out.push(`| ${s.title} | ${score(s.scored, s.max)} |`);
    out.push("");
  }

  const fb = attempt.feedback;
  if (!fb) {
    out.push("_Detailed feedback for this assessment is being prepared._", "");
  } else {
    if (fb.summary) out.push("## Summary", "", fb.summary, "");
    if (fb.sections.length) out.push("## Section-wise Feedback", "");
    for (const sec of fb.sections) {
      const sc = attempt.sections.find((s) => s.title === sec.title);
      out.push(`### ${sec.title}${sc ? ` · ${score(sc.scored, sc.max)}` : ""}`, "");
      if (sec.summary) out.push(sec.summary, "");
      if (sec.weakAreas.length) {
        out.push("#### Identified gaps", "");
        sec.weakAreas.forEach((a, i) => {
          out.push(`${i + 1}. **${a.topic}** (${a.priority} priority): ${a.detail}`);
          if (a.whereToWork) out.push(`   - Where to work: ${a.whereToWork}`);
        });
        out.push("");
      }
      if (sec.actionItems.length) {
        out.push("#### What to practise next", "", ...sec.actionItems.map((a, i) => `${i + 1}. **${a.topic}** (${a.priority}): ${a.action}`), "");
      }
      if (!sec.weakAreas.length && !sec.actionItems.length) out.push("No gaps found in this section.", "");
    }
  }

  const weeks = attempt.weeklyPlan ?? [];
  if (weeks.length) {
    const done = readTicks(offlinePlanKey(attempt.assessmentId, email));
    const ids = weeks.flatMap((w) => [...w.tasks.map((_, i) => `${w.week}:${i}`), ...w.questions.map((_, i) => `q:${w.week}:${i}`)]);
    const completed = ids.filter((id) => done.includes(id)).length;
    out.push(`## ${weeks.length}-Week Guide`, "", `**Progress:** ${completed} of ${ids.length} completed (tasks and practice questions)`, "");
    for (const w of weeks) {
      out.push(`### Week ${w.week}: ${w.focus}`, "");
      if (w.target) out.push(`**Milestone target:** ${w.target}`, "");
      if (w.why) out.push(`**Why this week is critical:** ${w.why}`, "");
      if (w.learning?.length) out.push("**Learning Material**", "", ...w.learning.map((l) => `- ${link(l.name, l.link)}`), "");
      if (w.tasks.length) out.push("**Actionable Tasks & Drills**", "", ...w.tasks.map((t, i) => `- [${done.includes(`${w.week}:${i}`) ? "x" : " "}] ${t}`), "");
      if (w.questions.length)
        out.push("**Practice Questions**", "", ...w.questions.map((q, i) => `- [${done.includes(`q:${w.week}:${i}`) ? "x" : " "}] ${link(q.name, q.link)}`), "");
    }
  }

  out.push("---", "", `_Exported on ${new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })} IST_`, "");
  return out.join("\n");
}
