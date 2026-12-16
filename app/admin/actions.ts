"use server";

import { redirect } from "next/navigation";
import { fetchOfflineAttempts } from "@/lib/offline/student";
import type { StudentData } from "@/lib/report/parse";
import { adminAccountsConfigured, checkAdminCredentials, createAdminSession, destroyAdminSession, getAdminRole } from "@/lib/session";
import { fetchAdminData, hasInterviews } from "@/lib/sheets";

export type AdminLoginState = { error?: string };

export async function adminLogin(_prev: AdminLoginState, formData: FormData): Promise<AdminLoginState> {
  const username = String(formData.get("username") ?? "");
  const password = String(formData.get("password") ?? "");
  if (!adminAccountsConfigured()) return { error: "Admin access isn't configured. Set the admin usernames and passwords in .env." };
  const role = checkAdminCredentials(username, password);
  if (!role) return { error: "Incorrect username or password." };
  await createAdminSession(role);
  redirect("/admin");
}

export async function adminLogout(): Promise<void> {
  await destroyAdminSession();
  redirect("/admin/login");
}

export type AdminLookupResult = { data?: StudentData; error?: string; signedOut?: boolean };

/** Full report data (including internal notes) for one student. Either admin role may look up reports. */
export async function adminLookup(email: string): Promise<AdminLookupResult> {
  if (!(await getAdminRole())) return { signedOut: true };
  const clean = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return { error: "Enter a valid email address." };
  try {
    const [sheets, offline] = await Promise.all([
      fetchAdminData(clean),
      // Offline results come from our database; a problem there shouldn't hide the interviews.
      fetchOfflineAttempts(clean).catch((error) => {
        console.error("[offline] admin lookup failed", error);
        return { attempts: [], name: "" };
      }),
    ]);
    const data: StudentData = { ...sheets, name: sheets.name || offline.name, offline: offline.attempts };
    return hasInterviews(data) || offline.attempts.length > 0
      ? { data }
      : { error: `No interviews or offline assessments found for ${clean}.` };
  } catch {
    return { error: "Couldn't reach the results service. Try again in a minute." };
  }
}
