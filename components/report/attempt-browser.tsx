"use client";

import type { Competency } from "@/lib/competencies";
import { formatDate } from "@/lib/report/fields";
import { bestAttempt, isCleared, isScored, type Interview } from "@/lib/report/parse";
import { AttemptSwitcher, BestTag, HistoryTable, ViewAttemptButton } from "./attempt-switcher";
import { ReportView } from "./report-view";
import { AdminOnlyBadge } from "./ui";

const STATUS_LABEL: Record<string, string> = { completed: "Completed", no_show: "Not attended", cancelled: "Cancelled" };

/** Best / Latest / History switcher over a student's interview attempts in one competency. */
export function AttemptBrowser({
  competency,
  attempts,
  name,
  email,
  actionsSlot,
}: {
  competency: Competency;
  attempts: Interview[];
  name: string;
  email: string;
  actionsSlot?: HTMLElement | null;
}) {
  const isAdmin = Boolean(attempts[0]?.admin);
  return (
    <AttemptSwitcher
      attempts={attempts}
      attemptKey={(a) => a.key}
      best={bestAttempt(attempts)}
      noun="interview"
      // key resets tab state when switching attempts
      renderAttempt={(a) => <ReportView key={a.key} interview={a} competency={competency} name={name} email={email} actionsSlot={actionsSlot} />}
      renderHistory={({ bestKey, onOpen }) => <History attempts={attempts} bestKey={bestKey} showLevels={isAdmin} onOpen={onOpen} />}
      emptyTitle="No scored interview yet"
      emptyBody="Your best result will show here once a completed interview has been scored."
    />
  );
}

function History({
  attempts,
  bestKey,
  showLevels,
  onOpen,
}: {
  attempts: Interview[];
  bestKey?: string;
  showLevels: boolean;
  onOpen: (key: string) => void;
}) {
  return (
    <HistoryTable headers={[{ label: "#" }, { label: "Date" }, { label: "Status" }, { label: "Score", align: "right" }, { label: "Result" }, { label: "Level" }]}>
      {attempts.map((a) => {
        const scored = isScored(a);
        const cleared = isCleared(a.clearance);
        const status = a.status === "completed" && a.score === null ? "Under review" : STATUS_LABEL[a.status] ?? "Scheduled";
        // Students who didn't clear never see a level; admins see the recorded one.
        const level = showLevels ? a.admin?.level || a.level : cleared ? a.level : "";
        return (
          <tr key={a.key} className="hover:bg-sunken">
            <td className="px-5 py-3.5 font-mono text-subtle">{a.attemptNo}</td>
            <td className="whitespace-nowrap px-5 py-3.5">
              {formatDate(a.date)}
              {a.key === bestKey && <BestTag />}
            </td>
            <td className="px-5 py-3.5">{status}</td>
            <td className="px-5 py-3.5 text-right font-semibold tabular-nums">{scored ? a.score : "—"}</td>
            <td className="px-5 py-3.5">
              {scored && a.clearance ? (
                <span className={`font-medium ${cleared ? "text-good" : "text-bad"}`}>{cleared ? "Cleared" : "Not Cleared"}</span>
              ) : (
                "—"
              )}
            </td>
            <td className="px-5 py-3.5">
              {scored && level ? (
                <span className="inline-flex items-center gap-2">
                  {level}
                  {/* Students who didn't clear never see their level. */}
                  {showLevels && !cleared && <AdminOnlyBadge compact />}
                </span>
              ) : (
                "—"
              )}
            </td>
            <td className="px-5 py-3.5 text-right">
              <ViewAttemptButton onClick={() => onOpen(a.key)} />
            </td>
          </tr>
        );
      })}
    </HistoryTable>
  );
}
