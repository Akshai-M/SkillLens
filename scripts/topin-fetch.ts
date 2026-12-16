// Pulls offline assessment results from Topin so we can inspect the data before storing it.
// Read-only against Topin; writes JSON under .data/topin/ (gitignored: it holds student emails).
//
//   bun run topin:fetch --check                     verify TOPIN_API_KEY
//   bun run topin:fetch --list [COMPLETED]          list the org's assessments (SCHEDULED | IN_PROGRESS | COMPLETED)
//   bun run topin:fetch <assessment-id> [--out f]   fetch every candidate's result for one assessment
//   bun run topin:fetch <assessment-id> --push      …and save it to the database (DATABASE_URL)
import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { db } from "../lib/db";
import { saveSnapshot } from "../lib/topin/store";
import { checkApiKey, fetchAssessmentSnapshot, listOrgAssessments, type AssessmentStatus } from "../lib/topin/assessment";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATUSES = ["SCHEDULED", "IN_PROGRESS", "COMPLETED"];

async function main() {
  const args = process.argv.slice(2);

  if (args[0] === "--check") {
    await checkApiKey();
    console.log("TOPIN_API_KEY is valid.");
    return;
  }

  if (args[0] === "--list") {
    const status = (args[1] ?? "COMPLETED").toUpperCase();
    if (!STATUSES.includes(status)) throw new Error(`Status must be one of ${STATUSES.join(", ")}`);
    const list = await listOrgAssessments(status as AssessmentStatus);
    console.table(list.map((a) => ({ id: a.assessment_id, title: a.title, start: a.start_datetime, end: a.end_datetime, total: a.assessment_total_score })));
    return;
  }

  const id = args[0];
  if (!id || !UUID.test(id)) {
    console.error("Usage: bun run topin:fetch <assessment-id> [--out path] | --list [STATUS] | --check");
    process.exit(1);
  }
  const outIdx = args.indexOf("--out");
  const out = outIdx >= 0 ? args[outIdx + 1] : `.data/topin/${id}.json`;

  const started = Date.now();
  const snapshot = await fetchAssessmentSnapshot(id, { onProgress: (m) => console.log(`· ${m}`) });
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, JSON.stringify(snapshot, null, 2));

  const took = snapshot.candidates.filter((c) => c.took_exam);
  const withErrors = snapshot.candidates.filter((c) => c.errors?.length);
  const noEmail = snapshot.candidates.filter((c) => !c.email);
  const emails = new Map<string, number>();
  for (const c of snapshot.candidates) if (c.email) emails.set(c.email, (emails.get(c.email) ?? 0) + 1);
  const dupEmails = [...emails.values()].filter((n) => n > 1).length;

  console.log(`\nSaved ${out} in ${((Date.now() - started) / 1000).toFixed(1)}s`);
  console.log(`  candidates: ${snapshot.candidates.length}, took exam: ${took.length}`);
  console.log(`  section types: ${[...new Set(took.flatMap((c) => c.sections.map((s) => s.section_type)))].join(", ") || "—"}`);
  console.log(`  missing stats: ${snapshot.missing_candidate_ids.length}, with detail errors: ${withErrors.length}, no email: ${noEmail.length}, duplicate emails: ${dupEmails}`);

  if (args.includes("--push")) {
    if (withErrors.length) throw new Error(`Not pushing: ${withErrors.length} candidates have detail errors. Re-run the fetch.`);
    const conn = await db();
    try {
      const saved = await saveSnapshot(conn, snapshot);
      console.log(`Pushed to ${process.env.DATABASE_URL ? "DATABASE_URL" : "local PGlite"}: ${saved.attempts} attempts (${saved.tookExam} took the exam, ${saved.withWrongQuestions} with wrong questions)`);
    } finally {
      await conn.close();
    }
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
