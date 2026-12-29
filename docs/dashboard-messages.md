# Dashboard Message Catalogue

This lists every message a **student** can see on the dashboard: the condition that picks it, and what shows when the condition is true or false. Error messages are in §1 and §2.

Notation:
- `cond ? "A" : "B"` means "A" shows when the condition is true and "B" when it's false.
- `—` / `–` are the dash placeholders the UI shows for missing values.
- `<x>` is a placeholder for data.

Written from branch `feat/assessment-report-naming-offline-export`. Messages marked **[branch only]** aren't on `main` / production yet.

---

## 1. Errors (every one a student can hit)

| # | Where | Condition | Exact message | Source |
|---|---|---|---|---|
| E1 | Login | Email field empty (after trim). The browser's own "Please fill out this field" usually appears first | **Enter your email address.** | `app/actions.ts` `login` |
| E2 | Login | Email fails `^[^\s@]+@[^\s@]+\.[^\s@]+$`. The browser's own `type="email"` message may appear first | **Enter a valid email address.** | `app/actions.ts` |
| E3 | Login | Sheets API failed (URL not set, HTTP error, `ok:false`, network) | **We couldn't reach the results service. Please try again in a minute.** | `app/actions.ts` |
| E4 | Login | No sheet row for the email AND no offline attempt taken (also: wrong email, typo, offline not synced, offline DB down) | **No interview or offline assessment found for this email. Use the email you registered with.** | `app/actions.ts` |
| E5 | Refetch / Load my results | The refetch server call failed | **Couldn't refresh right now. Please try again in a minute.** | `app/actions.ts` `refetchReport` |
| E6 | Refetch / Load my results | Call returned neither data nor an error (fallback) | **Something went wrong.** | `lib/report/store.ts` `useRefetch` |
| E7 | Any page, Refetch | Session expired or missing | *(no message)* Silent redirect to `/login`; stored data is cleared on Refetch | `lib/auth.ts`, `lib/report/store.ts` |
| E8 | `/offline/<unknown-slug>` or `/ai-ml` | Route doesn't exist | Next.js default **404** page | `app/offline/[slug]/page.tsx` `notFound()`; there is no `/ai-ml` route |
| E9 | Copy Action Items | Clipboard write failed | *(no message)* The button just stays as is | `tab-summary.tsx` `CopyButton` |

Errors show as red inline text (`role="alert"`). There are no toasts or popups.

---

## 2. Empty / "nothing here" states

| Where | Condition | Title | Body |
|---|---|---|---|
| Any report page / home | Signed in, but this browser has no stored results | **Your results aren't loaded in this browser** | Load them once and they'll stay here until you sign out. + button **Load my results** |
| Any page | Data still being read | **Loading your report** (spinner) | — |
| TR report `/<slug>` | No attempts in this competency | **No <Competency> interview yet** | Once you take this interview, your feedback will appear here. Use Refetch to check for new results. |
| TR card (home) | No attempts | Badge **No interview yet** | Your feedback will appear here once you take this interview. |
| Offline report `/offline/<slug>` | No attempts | **No <Competency> offline assessment yet** | Once you take this assessment, your results will appear here. Use Refetch to check for new results. |
| Offline card (home) | No attempts | Badge **Not taken yet** | Your results will appear here once you take this offline assessment. · `<n> section(s) · <m> mins · <k> marks` |
| Best tab (TR) | No scored completed attempt | **No scored interview yet** | Your best result will show here once a completed interview has been scored. |
| Best tab (offline) **[branch only]** | No attempt to rank | **No scored assessment yet** | Your best result will show here once an assessment has been scored. |
| Concept Mastery | Filters / search match nothing | — | No concepts matched your current search and filters. |
| Offline gaps | Search matches nothing | — | No gaps match your search. |
| Offline section | No weak areas and no action items | — | ✓ No gaps found in this section. |
| Offline attempt | `feedback === null` (report not generated) | **Feedback** | Your detailed feedback for this assessment is being prepared. Use Refetch later to check whether it's ready. |
| Offline date | Exam date unknown | — | Date not available |

---

## 3. Login page

| Condition | True | False |
|---|---|---|
| `pending` (request running) | Button: **Fetching your results** (spinner, disabled) | **View my report** |
| `state.error` set | Red alert with E1–E4 | Nothing |

Static text:
- Eyebrow: "Competency Assessment".
- Heading: "Your feedback report".
- Body: "Sign in with the email you used for your interviews and assessments."
- Placeholder: `you@example.com`.

---

## 4. Home dashboard `/`

| Condition | True | False |
|---|---|---|
| `data.name` present | Hi **<name from data>** | Hi **<name from session>** |
| Student has any offline attempt (default tab) | Opens on **Offline Assessment** tab | Opens on **Technical Round** tab |
| Tab = offline | Intro: "Pick a competency to see your offline assessment results and feedback." | Intro: "Pick a competency to see your interview feedback." |
| Refetch pending | **Refetching** (spinner) | **Refetch** |
| Always | "Updated <d Mon, h:mm am/pm>" | — |

Section headers:
- TR tab: "Competencies Evaluation Matrix", "<n> of 5 taken".
- Offline tab: "Offline Assessments", "<n> of 5 taken".

### 4a. TR competency card

| Condition | True | False |
|---|---|---|
| `count === 1` | "1 **attempt**" | "<n> **attempts**" |
| Newest attempt cancelled/no-show and an older completed one exists (`newerMissed`) | Label "**Latest completed score**" | "**Latest score**" |
| `scored` (status completed AND score not null) | Big score "<score> /100" | Pending label (below) |
| Pending label, by status | `cancelled` → **Interview cancelled** · `no_show` → **Interview not attended** · `completed` → **Under review** · anything else → **Scheduled** | — |
| Pending note, by status | `no_show` → "You didn't join this interview, so there's no feedback." · `cancelled` → "This interview was cancelled." | (none for completed or scheduled) |
| `scored && clearance` present | "Result" block shown | Hidden |
| `cleared` | **Cleared · <Level>** (or just **Cleared** if no level), green | **Not Cleared**, red |
| `newerMissed === "no_show"` | "A later interview wasn't attended. Open the report and use History to see every attempt." | "A later interview was cancelled. Open the report and use History to see every attempt." (only when `newerMissed` is set) |
| More than 3 rated skills | Shows 3 chips plus "+<n> more" | All chips |
| Time present | "<date>, <time>" | "<date>" |
| Always | Links **Interview prep material**, **View report** | — |

### 4b. Offline competency card

| Condition | True | False |
|---|---|---|
| `count === 1` | "1 attempt" | "<n> attempts" |
| Score / max null | "–" | Number (rounded to 2 dp) |
| Percentage computable | "Percentage <p>%" | Hidden |
| More than one attempt and best ≠ latest | "Best: <x>/<y> on <date>" | Hidden |
| More than 3 sections | 3 chips plus "+<n> more" | All |
| `latest.feedback` | **Feedback ready** (green) | **Feedback being prepared** (grey) |

---

## 5. TR report page `/<slug>`

### 5a. Attempt switcher (shared with offline)

| Condition | True | False |
|---|---|---|
| View = Best and latest = best and more than 1 attempt | Chip "**Your latest interview is also your best**" | Hidden |
| View = History and a row opened | "← Back to all attempts" + that report | History table |
| History "Status" column | `completed` + no score → **Under review** · `completed` → **Completed** · `no_show` → **Not attended** · `cancelled` → **Cancelled** · other → **Scheduled** | — |
| History "Score" | scored → number | — |
| History "Result" | scored and clearance → **Cleared** / **Not Cleared** | — |
| History "Level" | scored, cleared and level → level | — (not-cleared students never see a level) |
| Row is best | Tag **Best** next to the date | — |

### 5b. Status screens (no full report)

| Condition | Title | Body |
|---|---|---|
| `status = no_show` | You didn't attend this interview | You didn't join this interview at the scheduled time, so there's no feedback for it. Contact your coordinator to reschedule. |
| `status = cancelled` | This interview was cancelled | There's no feedback for a cancelled interview. |
| `status` = anything else that isn't completed | Interview scheduled | Your feedback will appear here after the interview is completed and reviewed. |
| `completed` but no feedback yet (`!hasFeedback`) | Your report is being finalised | Your interview is complete. Feedback will show up here once it's ready. |

Header line on these screens: "<Competency> · <date>, <time> · Attempt <n>".

### 5c. Hero (top of report)

| Condition | True | False |
|---|---|---|
| UID present | "ID <UID>" | Hidden |
| `placementEligible` | "Placement Pool: **Eligible**" | Nothing (never says "not eligible") |
| Score null | Overall score "—" /100 | Number |
| `clearance` empty | **Pending** + note "Result pending" | — |
| `clearance` set and cleared | **Cleared** ✓ (no note) | **Not Cleared** ⚠ + note "You can retake this interview" |
| `cleared` | Tile "Certified level: <L>"; note: `target` ? "Next target: Level <L+1>" : "Top level for this track" | Tile "Target level: L2"; note "Aim to clear at Level L2" |
| Certified level missing | "—" | Level |
| `focusCount === 1` | "**Domain** rated 2 or below" | "**Domains** rated 2 or below" |
| Summary exists (JSON `executive_summary`, else sheet Overall Feedback) | "Interviewer Executive Summary" block | Hidden |
| `next_step_focus` exists | Amber callout shown | Hidden |
| Callout title | cleared and target → "Core breakthrough required for <L>" · cleared at top → "Keep sharpening your edge" · not cleared → "What it takes to clear at L2" | — |
| Plan has weeks | Button **View Remediation Plan** | Hidden |
| Long text | **Show more** / **Show less** | — |

### 5d. Tabs (only when a structured JSON report exists; otherwise §5h)

| Tab | Shown when | Label |
|---|---|---|
| Executive Summary & Matrix | Always | — |
| Domain Evaluations (n) | Always | — |
| Concept Mastery (n Topics) | Concepts or topics > 0 | Else hidden |
| N-Week Prep Plan (N Weeks) | `weekly_plan` length > 0 | Else hidden |

### 5e. Executive Summary tab

| Condition | True | False |
|---|---|---|
| Domains include coding and theory types | "<n> core evaluated dimensions **across live coding, theory & communication**" | "<n> core evaluated dimensions **evaluated in this interview**" |
| Domain status (or rating rule: ≥4 / ≥3 / <3 / null) | **Strong Mastery** · **Partially Demonstrates** · **Needs Remediation** · **Not Yet Familiar** · **Not Assessed** | — |
| Domain rating null | "—" / 5 | Number |
| Domain has concepts | "<n> Tested Concept(s)" | "Problem Breakdown" |
| Evaluation summary present | "Holistic Evaluation Summary" card | Hidden |
| Strengths or improvements present | "Validated Strengths & Coverage" / "High-Impact Remediation Areas" | Hidden |
| Action items present | "Prioritized Candidate Action Items" + **Copy Action Items** | Hidden |
| Copy clicked | **Copied to Clipboard** (2 seconds) | **Copy Action Items** |
| Plan has weeks | "Structured <N>-Week Remediation Plan Ready" + **Open Roadmap & Checklist** | Hidden |

Legend: Strong (4-5) · Partly (3) · Remediate (0-2).

### 5f. Interview setup & integrity (Summary tab, and the sheet fallback)

| Condition | Subtitle |
|---|---|
| No checks | "Notes on your interview setup" |
| All checks passed | "Your setup met every requirement" |
| 1 failed | "1 check was not met — please fix it for your next interview" |
| n failed | "<n> checks were not met — please fix these for your next interview" |

| Condition | True | False |
|---|---|---|
| Check passed | ✓ (green) | ✕ (red, bold) |
| Integrity score present | "Score <x> / 5" | Hidden |
| Context note present | "**Before your next interview:** <note>" | Hidden |
| Integrity remarks present | "Interviewer remarks" box | Hidden |
| No checks, no note, no remarks | Whole card hidden | — |

### 5g. Domain Evaluations / Concept Mastery

| Condition | True | False |
|---|---|---|
| Concepts panel open | **Collapse** | **Expand** |
| Topic result | correct ✓ **Correct** · partial ◐ **Partly correct** · wrong ✕ **Incorrect** · dont_know ? **Didn't know** · no_answer – **No answer** | — |
| Domain fields present | "Stronger Performance Looks Like (Next Level)", "What Went Well", "Areas of Improvement", "Targeted Action Items for this Domain", "Concept Areas Evaluated (n)" | Each is hidden when empty |
| Concept strong, or no gap | Shows "Demonstrated Competency:" | Shows "Identified Gap:" + "Remediation Action:" |
| Tiers count | "…across 1 **domain**" | "…across <n> **domains**" |

Filters: All Concepts / Strong / Partly There / Needs Work / Not Yet Familiar (with counts), "All Domains".

### 5h. Sheet fallback (no JSON report)

| Condition | True | False |
|---|---|---|
| Skill rating null | Dashed card, **Not Assessed** only | Rating, "Where you are", next step |
| Rating ≥ 5 | "**Next step:** Top of the rubric — keep this sharp with real projects." | "**To reach the next level:** <rubric text>" |
| "Where you are" text missing | "—" | Text |
| Remarks present | "Interviewer remarks" | Hidden |

### 5i. Prep Plan tab (TR) / Weekly Guide (offline)

| Condition | True | False |
|---|---|---|
| Title given (offline) | "<N>-Week Guide" | "Personalized <N>-Week Remediation Roadmap" |
| Subtitle (TR) | cleared with target → "Structured roadmap to move you from Level <L> to Level <L+1>" · cleared at top → "Structured roadmap to keep you sharp at the top level of this track" · not cleared → "Structured roadmap to help you clear at Level L2" | — |
| Subtitle (offline) | "Built from the gaps in this report: one focus topic a week, with the course to study and practice questions to solve." | — |
| `hideExport` (offline) | No export button | **Export Plan (.md)** |
| Any item ticked | **Reset** button shown | Hidden |
| Reset clicked | "Reset all ticks?" **Reset** / **Cancel** | **Reset** |
| Items exist | "Roadmap Completion Progress: <x> of <y> completed", "<p>%", "Tasks & practice questions" | Hidden |
| Week tabs (offline, more than 1 week) **[branch only]** | Tab shows "WEEK 0N", "<done>/<total>" (green when all done), focus | Weeks stacked |
| Item ticked | Struck through, green | Normal |
| Learning material present | "Learning Material" + **Open course** | Hidden |
| Practice questions present | "Practice Questions" + **Solve** | Hidden |
| Week target present | "Milestone Target" | Hidden |

---

## 6. Offline report page `/offline/<slug>`

| Condition | True | False |
|---|---|---|
| Always | Header "← All offline assessments", "<Competency> · Offline Assessment" | — |
| Always **[branch only]** | **Download (.md)** top right | — |
| Score / max null | "–" | Number |
| % computable | "<p>%" coloured: **≥70 green**, **≥40 amber**, **<40 red** | Hidden |
| `feedback` present and `summary` present | "Summary" card | (feedback present, no summary) → card hidden |
| `feedback` null | "Feedback" card: "Your detailed feedback for this assessment is being prepared. Use Refetch later to check whether it's ready." | — |
| Sections exist | "Section scores — Your score in each section of the assessment." | Hidden |
| Summary and sections both exist **[branch only]** | Side by side (desktop) | Single full-width card |
| Feedback has sections | "Section-wise feedback — Pick a section to see its gaps and action plan." + tabs | Hidden |
| Section tab gaps | "<n> gap(s)" (amber) | "**No gaps**" (green) |
| Weak areas count | "<n> specific concept **area** observed…" (1) | "…**areas** observed in this section." |
| Priority filters | "All gaps (n)", "High (n)", "Medium (n)", "Low (n)": a level is shown only if its count is > 0 | — |
| Gap priority | High → **High severity** / footer "Immediate score blocker" · Medium → **Medium priority** / "Core concept review" · Low → **Refinement** / "Polishing topic" | — |
| `where_to_work` present | "**Where to work:** <text>" | Hidden |
| Action items exist | **View action plan** link; "What to practise next — Ordered by priority. Start with the high-priority items." | Hidden |
| Weekly guide exists (DSA listed assessments only) | "<N>-Week Guide" (§5i) | Hidden; no message explains why |
| History "Feedback" column | **Ready** | **Being prepared** |
| Best = latest (more than 1 attempt) | "Your latest assessment is also your best" | Hidden |

Never shown for offline: a pass/fail or cleared result (the code computes it but doesn't display it), or a level.

---

## 7. Always-on elements

| Element | Text | Note |
|---|---|---|
| Floating button (every page incl. login) | **Connect with mentor** | Opens the feedback form in a new tab; nothing prefilled |
| Header | "Competency Assessment Report" **[branch only]** (main: "Competency Technical Interview Report"), **Sign out** (icon only on phones), "Powered by" NxtWave Academy | — |
| Browser tab titles | "Sign in · Competency Assessment Report", "<Competency> · Competency Assessment Report", "<Competency> · Offline Assessment Report" | — |

---

## 8. Messages that may confuse students (worth fixing or covering in help flows)

1. **E4 covers six different causes:** a typo, a different registered email, never registered, an offline exam not yet synced, an offline status that doesn't count as taken, and the offline DB being down. The student can't tell which applies.
2. **"Under review"** on the card, but the report opens fully. This happens when an interview is completed with feedback but no score.
3. **"Feedback being prepared" has no ETA,** and for Frontend, Backend and Gen AI offline it never resolves: there's no report prompt for those yet.
4. **"Contact your coordinator to reschedule"** gives no contact.
5. **Not-cleared students see "Target level L2"** and no level at all, even if they performed at L1.
6. **Placement Pool shows only when the student is eligible;** there's no message otherwise.
7. **"Connect with mentor" opens a feedback form,** not a mentor contact.
8. **A missing weekly guide** (offline non-DSA, or a TR report without a plan) is silently absent.
9. **A 404 for the AI&ML "View report"** link.
