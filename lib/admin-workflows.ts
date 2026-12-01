import "server-only";
import { createClient } from "@/lib/supabase/server";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function boundedText(value: string, label: string, min: number, max: number) {
  const parsed = value.trim();
  if (parsed.length < min || parsed.length > max) throw new Error(`${label} must be between ${min} and ${max} characters.`);
  return parsed;
}

function validUuid(value: string, label: string) {
  if (!uuidPattern.test(value)) throw new Error(`${label} is invalid.`);
  return value;
}

function validDate(value: string, label: string) {
  const parsed = new Date(value);
  if (!value || Number.isNaN(parsed.getTime())) throw new Error(`${label} must be a valid date and time.`);
  return parsed.toISOString();
}

async function rpc<T>(name: string, args: Record<string, unknown>) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new Error(error.message);
  return data as T;
}

export async function createEvent(input: {
  title: string;
  venue: string;
  startsAt: string;
  description: string;
}) {
  return rpc<string>("gr_create_event", {
    p_title: boundedText(input.title, "Event title", 2, 180),
    p_venue: boundedText(input.venue, "Event venue", 1, 200),
    p_starts_at: validDate(input.startsAt, "Event start time"),
    p_description: boundedText(input.description, "Event description", 0, 5000) || null,
  });
}

export async function assignEvent(input: { eventId: string; organiserId: string; typedEventTitle: string }) {
  return rpc<string>("gr_assign_event", {
    p_event: validUuid(input.eventId, "Event"),
    p_organiser: validUuid(input.organiserId, "Organiser"),
    p_confirm_event_title: boundedText(input.typedEventTitle, "Typed event title", 1, 200),
  });
}

export async function reviewAssignment(input: { reviewId: string; decision: "approved" | "declined"; reason: string }) {
  if (input.decision !== "approved" && input.decision !== "declined") throw new Error("Choose a valid assignment decision.");
  return rpc<null>("gr_review_event_assignment", {
    p_review: validUuid(input.reviewId, "Assignment review"),
    p_decision: input.decision,
    p_reason: boundedText(input.reason, "Reason", 3, 1000),
  });
}

export async function changeEventStatus(input: {
  eventId: string; status: "suspended" | "approved" | "published" | "cancelled"; reason: string; typedEventTitle: string;
}) {
  if (!["suspended", "approved", "published", "cancelled"].includes(input.status)) throw new Error("Choose a supported event status.");
  return rpc<null>("gr_change_event_status", {
    p_event: validUuid(input.eventId, "Event"),
    p_new_status: input.status,
    p_reason: boundedText(input.reason, "Reason", 3, 1000),
    p_typed_title: boundedText(input.typedEventTitle, "Typed event title", 1, 200),
  });
}

export async function setOrganiserStatus(input: {
  organiserId: string;
  status: "active" | "suspended" | "inactive";
  reason: string;
}) {
  if (!["active", "suspended", "inactive"].includes(input.status)) throw new Error("Choose a supported organiser status.");
  return rpc<null>("gr_set_organiser_status", {
    p_organiser: validUuid(input.organiserId, "Organiser"),
    p_status: input.status,
    p_reason: boundedText(input.reason, "Reason", 3, 1000),
  });
}

export async function reviewPayout(input: { payoutId: string; decision: "approved" | "rejected" | "on_hold"; reason: string }) {
  if (!["approved", "rejected", "on_hold"].includes(input.decision)) throw new Error("Choose a valid payout decision.");
  return rpc<null>("gr_review_payout", {
    p_payout: validUuid(input.payoutId, "Payout"),
    p_decision: input.decision,
    p_reason: boundedText(input.reason, "Reason", 3, 1000),
  });
}

export async function getCustomerPurchaseHistory(customerId: string) {
  return rpc<Array<Record<string, unknown>>>("gr_customer_purchase_history", {
    p_customer: validUuid(customerId, "Customer history key"),
  });
}

export async function getCommissionSummary(start: string, end: string) {
  const startAt = validDate(start, "Start date");
  const endAt = validDate(end, "End date");
  if (new Date(endAt) <= new Date(startAt)) throw new Error("End date must be after start date.");
  return rpc<Array<Record<string, unknown>>>("gr_commission_summary", { p_start: startAt, p_end: endAt });
}

export async function runFinancialReconciliation(start: string, end: string) {
  const startAt = validDate(start, "Start date");
  const endAt = validDate(end, "End date");
  if (new Date(endAt) <= new Date(startAt)) throw new Error("End date must be after start date.");
  return rpc<string>("gr_start_reconciliation", { p_start: startAt, p_end: endAt });
}
