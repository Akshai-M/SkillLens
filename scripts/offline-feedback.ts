// Generates offline feedback reports with Claude, from the feedback_input stored in
// skilllens.offline_attempts, using the system prompt of the assessment's competency
// (lib/offline/competencies/<slug>/prompt.ts). Each report is two calls merged into one:
// Sonnet writes the coding sections (CODING, SQL, IDE) and the overall summary, Haiku writes the
// MCQ sections. Every report is also written to .data/reports/ as a local backup.
//
//   bun run offline:feedback <email>          generate the report for the student's offline assessment
//   bun run offline:feedback <email> --save   also store it in offline_attempts.raw_feedback (shown to the student)
//   bun run offline:feedback --all <assessment_id>...   generate and save for every attempted student of these
//                                             assessments who has no report yet (safe to re-run)
//   bun run offline:feedback --usage          token and cost totals from skilllens.ai_usage
//   bun run offline:feedback --cc-export <assessment_id>... / --cc-import
//                                             the same reports written in Claude Code instead (see ccExport)
//
// Every call's tokens and cost are stored in skilllens.ai_usage (and appended to .data/ai-usage.jsonl).
import Anthropic from "@anthropic-ai/sdk";
import { appendFile, mkdir, readdir, readFile, rename, writeFile } from "node:fs/promises";
import { db } from "../lib/db";
import { offlineCompetencyForTitle } from "../lib/offline/competencies";
import {
  CODING_SECTION_TYPES,
  FEEDBACK_MODEL,
  feedbackSchema,
  MCQ_FEEDBACK_MODEL,
  PRICES_PER_MTOK,
  type OfflineFeedback,
} from "../lib/offline/feedback-prompt";
import { feedbackSystemPromptFor } from "../lib/offline/competencies/prompts";
import type { FeedbackInput, FeedbackSection } from "../lib/topin/feedback-input";

const USAGE_LOG = ".data/ai-usage.jsonl";
const CONCURRENCY = 5;

type Conn = Awaited<ReturnType<typeof db>>;
type Row = { assessment_id: string; candidate_id: string; title: string; feedback_input: FeedbackInput };

type UsageEntry = {
  at: string;
  assessment_id: string;
  candidate_id: string;
  candidate: string;
  model: string;
  served_by: string;
  input_tokens: number;
  output_tokens: number;
  cache_write_tokens: number;
  cache_read_tokens: number;
  cost_usd: number;
  stop_reason: string | null;
};

function cost(model: string, u: { input: number; output: number; cacheWrite: number; cacheRead: number }): number {
  const p = PRICES_PER_MTOK[model];
  if (!p) throw new Error(`No price for ${model} in PRICES_PER_MTOK`);
  return (u.input * p.input + u.output * p.output + u.cacheWrite * p.cacheWrite + u.cacheRead * p.cacheRead) / 1_000_000;
}

async function printTotals(conn: Conn) {
  const rows = await conn.query<{ model: string; n: number; input: number; output: number; cost: number }>(
    `SELECT model, count(*)::int n, coalesce(sum(input_tokens), 0)::int input, coalesce(sum(output_tokens), 0)::int output,
            coalesce(sum(cost_usd), 0)::float cost
       FROM skilllens.ai_usage GROUP BY model ORDER BY model`,
  );
  console.log("\nAI calls so far:");
  for (const t of rows) {
    console.log(`  ${t.model}: ${t.n} calls, input ${t.input}, output ${t.output}, $${t.cost.toFixed(4)}`);
  }
  console.log(`  total: $${rows.reduce((s, t) => s + t.cost, 0).toFixed(4)}`);
}

async function recordUsage(conn: Conn, e: UsageEntry) {
  // Local backup first, so the numbers survive even if the database write fails.
  await mkdir(".data", { recursive: true });
  await appendFile(USAGE_LOG, JSON.stringify(e) + "\n");
  await conn.query(
    `INSERT INTO skilllens.ai_usage (created_at, assessment_id, candidate_id, model, served_by, input_tokens, output_tokens,
       cache_write_tokens, cache_read_tokens, cost_usd, stop_reason)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
    [
      e.at,
      e.assessment_id,
      e.candidate_id,
      e.model,
      e.served_by,
      e.input_tokens,
      e.output_tokens,
      e.cache_write_tokens,
      e.cache_read_tokens,
      e.cost_usd,
      e.stop_reason,
    ],
  );
}

// The report is written in two parts; these notes keep each part from describing the split to the student.
// Sonnet sees only the coding sections but writes the overall summary.
const CODING_PART_NOTE =
  'This input holds only the coding sections; the MCQ sections are reviewed separately and listed in "other_sections" ' +
  'with their scores. Write "sections" entries only for the sections in "sections". The overall "summary" must still ' +
  'describe the whole attempt, using "score" and "other_sections". Do not mention in "notes" or anywhere else that ' +
  "the MCQ sections are reviewed separately.";
// Haiku sees only the MCQ sections; its summary and section comparisons would otherwise cover just those.
const MCQ_PART_NOTE =
  "This input holds only the MCQ sections; the assessment also has coding sections, reviewed separately. Describe " +
  'each section on its own and do not compare it with or rank it against the other sections (for example, not "the ' +
  'weakest of the sections"). Do not mention in "notes" or anywhere else that sections are reviewed separately.';

type CallArgs = {
  conn: Conn;
  client: Anthropic;
  row: Row;
  model: string;
  system: string;
  input: unknown;
  sections: FeedbackSection[];
  note?: string;
};

// One Claude call for part of an attempt: records its usage and returns the parsed partial report.
async function callModel({ conn, client, row, model, system, input, sections, note }: CallArgs) {
  const isSonnet = model === FEEDBACK_MODEL;
  const response = await client.beta.messages.create({
    model,
    max_tokens: 16000,
    // Sonnet only: on a safety decline the API re-runs the request on a fallback model it picks.
    ...(isSonnet ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
    system,
    output_config: {
      // Haiku defaults to medium effort; high is the level it was compared against Sonnet at.
      ...(isSonnet ? {} : { effort: "high" as const }),
      format: { type: "json_schema", schema: feedbackSchema(sections.map((s) => s.title)) },
    },
    messages: [{ role: "user", content: note ? `${note}\n\n${JSON.stringify(input)}` : JSON.stringify(input) }],
  });

  const u = response.usage;
  const tokens = {
    input: u.input_tokens,
    output: u.output_tokens,
    cacheWrite: u.cache_creation_input_tokens ?? 0,
    cacheRead: u.cache_read_input_tokens ?? 0,
  };
  const entry: UsageEntry = {
    at: new Date().toISOString(),
    assessment_id: row.assessment_id,
    candidate_id: row.candidate_id,
    candidate: row.feedback_input.candidate,
    model,
    served_by: response.model,
    input_tokens: tokens.input,
    output_tokens: tokens.output,
    cache_write_tokens: tokens.cacheWrite,
    cache_read_tokens: tokens.cacheRead,
    // Priced at the requested model's rates; if a fallback model served the call its rates may differ.
    cost_usd: Number(cost(model, tokens).toFixed(6)),
    stop_reason: response.stop_reason,
  };
  await recordUsage(conn, entry);

  if (response.stop_reason === "refusal") throw new Error(`Refused (${model}): ${JSON.stringify(response.stop_details)}`);
  if (response.stop_reason === "max_tokens") throw new Error(`Cut off at max_tokens (${model})`);
  const text = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
  const part = JSON.parse(text) as OfflineFeedback;

  // Every requested section exactly once, nothing extra (Haiku once repeated a section).
  const got = part.sections.map((s) => s.section);
  const want = sections.map((s) => s.title);
  if (got.length !== want.length || want.some((t) => !got.includes(t))) {
    throw new Error(`${model} returned sections [${got.join(", ")}], expected [${want.join(", ")}]`);
  }
  return { part, entry };
}

// Retries a part once when it comes back malformed (wrong sections, bad JSON, cut off). Refusals aren't retried.
async function callModelWithRetry(args: CallArgs) {
  try {
    return await callModel(args);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Refused")) throw error;
    console.log(`  retrying ${args.model} for ${args.row.candidate_id}: ${error instanceof Error ? error.message : error}`);
    return await callModel(args);
  }
}

// Splits an attempt into the coding part (Sonnet: coding sections + overall summary) and the MCQ part (Haiku).
function splitAttempt(row: Row) {
  const input = row.feedback_input;
  const competency = offlineCompetencyForTitle(row.title);
  if (!competency) throw new Error(`"${row.title}" doesn't match a competency in lib/offline/competencies/`);
  const system = feedbackSystemPromptFor(competency.slug);
  const coding = input.sections.filter((s) => CODING_SECTION_TYPES.has(s.type));
  const mcq = input.sections.filter((s) => !CODING_SECTION_TYPES.has(s.type));
  if (!coding.length) throw new Error(`${row.title} has no coding section, and the coding part writes the summary`);
  const codingInput = {
    ...input,
    sections: coding,
    other_sections: mcq.map((s) => ({ title: s.title, type: s.type, scored: s.scored, max: s.max, wrong: s.wrong_questions.length })),
  };
  return { slug: competency.slug, system, coding, mcq, codingInput, mcqInput: { ...input, sections: mcq } };
}

const ISSUE_TYPES = new Set(["logic", "edge_case", "approach", "incomplete", "syntax_or_api", "output_format", "mcq_gap"]);
const PRIORITIES = new Set(["High", "Medium", "Low"]);

// The same checks structured outputs enforce on the API path, for parts written outside it (Claude Code).
function checkPart(part: unknown, sections: FeedbackSection[]): asserts part is OfflineFeedback {
  const str = (v: unknown) => typeof v === "string";
  const keys = (o: object, want: string[]) => Object.keys(o).length === want.length && want.every((k) => k in o);
  const p = part as OfflineFeedback;
  if (!p || typeof p !== "object" || !keys(p, ["candidate", "track", "summary", "sections", "notes"])) throw new Error("top-level keys");
  if (![p.candidate, p.track, p.summary, p.notes].every(str) || !Array.isArray(p.sections)) throw new Error("top-level types");
  const want = sections.map((s) => s.title);
  const got = p.sections.map((s) => s?.section);
  if (got.length !== want.length || want.some((t) => !got.includes(t))) throw new Error(`sections [${got.join(", ")}]`);
  for (const s of p.sections) {
    if (!keys(s, ["section", "summary", "weak_areas", "action_items"]) || !str(s.summary)) throw new Error(`section ${s.section}`);
    if (!Array.isArray(s.weak_areas) || !Array.isArray(s.action_items)) throw new Error(`section ${s.section} lists`);
    for (const w of s.weak_areas) {
      if (!keys(w, ["topic", "issue_type", "detail", "where_to_work", "priority"])) throw new Error(`weak area keys in ${s.section}`);
      if (![w.topic, w.detail, w.where_to_work].every(str) || !ISSUE_TYPES.has(w.issue_type) || !PRIORITIES.has(w.priority)) {
        throw new Error(`weak area values in ${s.section}`);
      }
    }
    for (const a of s.action_items) {
      if (!keys(a, ["topic", "action", "priority"]) || !str(a.topic) || !str(a.action) || !PRIORITIES.has(a.priority)) {
        throw new Error(`action item in ${s.section}`);
      }
    }
  }
}

// Joins the two parts into one report, in the assessment's section order.
function mergeParts(row: Row, codingPart: OfflineFeedback, mcqPart: OfflineFeedback | null): OfflineFeedback {
  const byTitle = new Map([...codingPart.sections, ...(mcqPart?.sections ?? [])].map((s) => [s.section, s]));
  return {
    candidate: codingPart.candidate,
    track: codingPart.track,
    summary: codingPart.summary,
    sections: row.feedback_input.sections.map((s) => byTitle.get(s.title)!),
    notes: [codingPart.notes, mcqPart?.notes].filter(Boolean).join(" "),
  };
}

// Local backup first, then the database (only when the attempt has no report yet, unless overwrite).
async function storeReport(conn: Conn, row: Row, report: OfflineFeedback, save: boolean) {
  await mkdir(".data/reports", { recursive: true });
  const out = `.data/reports/${row.assessment_id}__${row.candidate_id}.json`;
  await writeFile(out, JSON.stringify(report, null, 2));
  if (save) {
    await conn.query(`UPDATE skilllens.offline_attempts SET raw_feedback = $3 WHERE assessment_id = $1 AND candidate_id = $2`, [
      row.assessment_id,
      row.candidate_id,
      JSON.stringify(report),
    ]);
  }
  return out;
}

// One report for one attempt through the API: Sonnet for the coding part, Haiku for the MCQ part, merged.
async function generate(conn: Conn, client: Anthropic, row: Row, save: boolean) {
  const { system, coding, mcq, codingInput, mcqInput } = splitAttempt(row);
  const [sonnet, haiku] = await Promise.all([
    callModelWithRetry({ conn, client, row, model: FEEDBACK_MODEL, system, input: codingInput, sections: coding, note: CODING_PART_NOTE }),
    mcq.length
      ? callModelWithRetry({ conn, client, row, model: MCQ_FEEDBACK_MODEL, system, input: mcqInput, sections: mcq, note: MCQ_PART_NOTE })
      : null,
  ]);
  const report = mergeParts(row, sonnet.part, haiku?.part ?? null);
  const entries = [sonnet.entry, ...(haiku ? [haiku.entry] : [])];
  const out = await storeReport(conn, row, report, save);
  return { report, entries, out, costUsd: entries.reduce((t, e) => t + e.cost_usd, 0) };
}

// ---- Claude Code path: the same two parts, written by Sonnet and Haiku subagents from files ----
//   --cc-export <assessment_id>...  writes .data/cc/prompts/<slug>.<part>.md and .data/cc/in/<a>__<c>.<part>.json
//                                   for every attempt without a report (skips parts already answered)
//   --cc-import                     checks .data/cc/out/*.json, merges, saves (backup + DB), logs usage;
//                                   a part that fails the checks is moved to .data/cc/rejected/ to be redone
const CC = ".data/cc";
const PART_FORMAT =
  "\n\nOUTPUT FILE FORMAT\nWrite exactly one JSON object and nothing else, with these keys only: " +
  '{"candidate": string, "track": string, "summary": string, "sections": [{"section": string (exactly one of the ' +
  'section titles in the input), "summary": string, "weak_areas": [{"topic": string, "issue_type": one of "logic" | ' +
  '"edge_case" | "approach" | "incomplete" | "syntax_or_api" | "output_format" | "mcq_gap", "detail": string, ' +
  '"where_to_work": string, "priority": "High" | "Medium" | "Low"}], "action_items": [{"topic": string, "action": ' +
  'string, "priority": "High" | "Medium" | "Low"}]}], "notes": string}. One "sections" entry per input section.';

async function ccExport(conn: Conn, assessmentIds: string[]) {
  const rows = await pendingRows(conn, assessmentIds);
  await Promise.all(["prompts", "in", "out"].map((d) => mkdir(`${CC}/${d}`, { recursive: true })));
  const answered = new Set(await readdir(`${CC}/out`));
  let files = 0;
  for (const row of rows) {
    const { slug, system, mcq, codingInput, mcqInput } = splitAttempt(row);
    await writeFile(`${CC}/prompts/${slug}.coding.md`, `${system}\n\n${CODING_PART_NOTE}${PART_FORMAT}\n`);
    await writeFile(`${CC}/prompts/${slug}.mcq.md`, `${system}\n\n${MCQ_PART_NOTE}${PART_FORMAT}\n`);
    const base = `${row.assessment_id}__${row.candidate_id}`;
    const parts: [string, unknown][] = [["coding", codingInput], ...(mcq.length ? [["mcq", mcqInput] as [string, unknown]] : [])];
    for (const [part, input] of parts) {
      if (answered.has(`${base}.${part}.json`)) continue;
      await writeFile(`${CC}/in/${base}.${part}.json`, JSON.stringify(input, null, 2));
      files++;
    }
  }
  console.log(`${rows.length} attempts without a report; wrote ${files} part inputs to ${CC}/in/`);
}

async function ccImport(conn: Conn) {
  await mkdir(`${CC}/rejected`, { recursive: true });
  const out = new Set(await readdir(`${CC}/out`));
  const bases = [...new Set([...out].map((f) => f.replace(/\.(coding|mcq)\.json$/, "")))];
  let saved = 0;
  let waiting = 0;
  const rejected: string[] = [];
  for (const base of bases) {
    const [assessmentId, candidateId] = base.split("__");
    const [row] = await conn.query<Row & { raw_feedback: string | null }>(
      `SELECT a.assessment_id, a.candidate_id, s.title, a.feedback_input, a.raw_feedback
         FROM skilllens.offline_attempts a JOIN skilllens.offline_assessments s USING (assessment_id)
        WHERE a.assessment_id = $1 AND a.candidate_id = $2`,
      [assessmentId, candidateId],
    );
    if (!row?.feedback_input || row.raw_feedback) continue; // gone, or already has a report: never overwrite
    const { coding, mcq } = splitAttempt(row);
    const needMcq = mcq.length > 0;
    if (!out.has(`${base}.coding.json`) || (needMcq && !out.has(`${base}.mcq.json`))) {
      waiting++;
      continue;
    }
    const parts: { part: string; sections: FeedbackSection[]; value?: OfflineFeedback }[] = [
      { part: "coding", sections: coding },
      ...(needMcq ? [{ part: "mcq", sections: mcq }] : []),
    ];
    let ok = true;
    for (const p of parts) {
      const file = `${CC}/out/${base}.${p.part}.json`;
      try {
        const value: unknown = JSON.parse(await readFile(file, "utf8"));
        checkPart(value, p.sections);
        // A subagent working through a batch can attach a report to the wrong student; the name must match.
        if (value.candidate.trim().toLowerCase() !== row.feedback_input.candidate.trim().toLowerCase()) {
          throw new Error(`candidate "${value.candidate}" doesn't match "${row.feedback_input.candidate}"`);
        }
        p.value = value;
      } catch (error) {
        ok = false;
        rejected.push(`${base}.${p.part}: ${error instanceof Error ? error.message : error}`);
        await rename(file, `${CC}/rejected/${base}.${p.part}.json`);
      }
    }
    if (!ok) continue;
    const report = mergeParts(row, parts[0].value!, parts[1]?.value ?? null);
    await storeReport(conn, row, report, true);
    for (const p of parts) {
      await recordUsage(conn, {
        at: new Date().toISOString(),
        assessment_id: row.assessment_id,
        candidate_id: row.candidate_id,
        candidate: row.feedback_input.candidate,
        // Written in Claude Code (plan usage, not the API key): no per-call token counts, so 0 tokens / $0.
        model: `claude-code:${p.part === "coding" ? FEEDBACK_MODEL : MCQ_FEEDBACK_MODEL}`,
        served_by: "claude-code",
        input_tokens: 0,
        output_tokens: 0,
        cache_write_tokens: 0,
        cache_read_tokens: 0,
        cost_usd: 0,
        stop_reason: null,
      });
    }
    saved++;
  }
  console.log(`Saved ${saved} reports; ${waiting} still waiting for a part; ${rejected.length} parts rejected (moved to ${CC}/rejected/, re-export to redo):`);
  for (const r of rejected) console.log(`  ${r}`);
}

async function pendingRows(conn: Conn, assessmentIds: string[]) {
  return conn.query<Row>(
    `SELECT a.assessment_id, a.candidate_id, s.title, a.feedback_input
       FROM skilllens.offline_attempts a JOIN skilllens.offline_assessments s USING (assessment_id)
      WHERE a.assessment_id = ANY($1::uuid[]) AND a.feedback_input IS NOT NULL AND a.raw_feedback IS NULL
      ORDER BY a.assessment_id, a.candidate_id`,
    [assessmentIds],
  );
}

// Every attempted student of the given assessments without a report yet, CONCURRENCY students at a time.
async function runAll(conn: Conn, assessmentIds: string[]) {
  const rows = await pendingRows(conn, assessmentIds);
  console.log(`${rows.length} students without a report`);
  const client = new Anthropic({ maxRetries: 4 });
  const failed: string[] = [];
  let done = 0;
  let spent = 0;
  let next = 0;
  const worker = async () => {
    while (next < rows.length) {
      const row = rows[next++];
      try {
        const { costUsd } = await generate(conn, client, row, true);
        spent += costUsd;
        done++;
        console.log(`[${done + failed.length}/${rows.length}] ${row.feedback_input.candidate}: $${costUsd.toFixed(4)} (run $${spent.toFixed(2)})`);
      } catch (error) {
        failed.push(`${row.assessment_id} ${row.candidate_id}: ${error instanceof Error ? error.message : error}`);
        console.log(`[${done + failed.length}/${rows.length}] FAILED ${row.candidate_id}`);
      }
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  console.log(`\nSaved ${done} reports, $${spent.toFixed(4)} this run.`);
  if (failed.length) {
    console.log(`${failed.length} failed (re-run the same command to retry them):\n  ${failed.join("\n  ")}`);
    process.exitCode = 1;
  }
  await printTotals(conn);
}

async function main() {
  const args = process.argv.slice(2);
  // db() returns one shared connection, so it stays open until the script ends (closed in main's caller).
  const conn = await db();
  if (args.includes("--usage")) return printTotals(conn);
  if (args.includes("--cc-import")) return ccImport(conn);
  const positional = args.filter((a) => !a.startsWith("--"));
  if (args.includes("--cc-export")) {
    if (!positional.length) throw new Error("Usage: bun run offline:feedback --cc-export <assessment_id>...");
    return ccExport(conn, positional);
  }
  if (args.includes("--all")) {
    if (!positional.length) throw new Error("Usage: bun run offline:feedback --all <assessment_id>...");
    return runAll(conn, positional);
  }
  const save = args.includes("--save");
  const email = positional[0];
  if (!email) throw new Error("Usage: bun run offline:feedback <email> [--save] | --all <assessment_id>... | --usage");

  const [row] = await conn.query<Row>(
    `SELECT a.assessment_id, a.candidate_id, s.title, a.feedback_input
       FROM skilllens.offline_attempts a JOIN skilllens.offline_assessments s USING (assessment_id)
      WHERE a.email = $1 AND a.feedback_input IS NOT NULL ORDER BY s.exam_date DESC NULLS LAST LIMIT 1`,
    [email.trim().toLowerCase()],
  );
  if (!row) throw new Error(`No attempted offline assessment with feedback input for ${email}`);

  const started = Date.now();
  const { report, entries, out, costUsd } = await generate(conn, new Anthropic(), row, save);
  console.log(JSON.stringify(report, null, 2));
  console.log(`\nSaved ${out}${save ? " and raw_feedback in the database" : ""} in ${((Date.now() - started) / 1000).toFixed(1)}s`);
  for (const e of entries) console.log(`  ${e.served_by}: input ${e.input_tokens}, output ${e.output_tokens}, $${e.cost_usd.toFixed(4)}`);
  console.log(`This report: $${costUsd.toFixed(4)}`);
  await printTotals(conn);
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await (await db()).close();
  });
