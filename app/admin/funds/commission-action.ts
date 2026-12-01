"use server";

import { getCommissionSummary } from "@/lib/admin-workflows";

export async function commissionSummaryAction(form: FormData) {
  const start = new Date(String(form.get("start") ?? ""));
  const end = new Date(String(form.get("end") ?? ""));
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return { ok: false as const, message: "Choose a valid start and end date." };
  }
  try {
    const rows = await getCommissionSummary(start.toISOString(), end.toISOString());
    return { ok: true as const, rows };
  } catch (error) {
    return { ok: false as const, message: error instanceof Error ? error.message : "Unable to calculate commission summary." };
  }
}
