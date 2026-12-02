import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const uuid = z.string().uuid();
const reason = z.string().trim().min(3).max(1000);
const eventName = z.string().trim().min(1).max(200);

async function rpc<T>(name: string, args: Record<string, unknown>) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new Error(error.message);
  return data as T;
}

export async function changeEventStatus(input: {
  eventId: string; status: "suspended" | "approved" | "cancelled"; reason: string; typedEventTitle: string;
}) {
  const parsed = z.object({
    eventId: uuid, status: z.enum(["suspended", "approved", "cancelled"]), reason, typedEventTitle: eventName,
  }).parse(input);
  return rpc<null>("gr_change_event_status", {
    p_event: parsed.eventId, p_new_status: parsed.status, p_reason: parsed.reason, p_typed_title: parsed.typedEventTitle,
  });
}

export async function reviewPayout(input: { payoutId: string; decision: "approved" | "rejected" | "on_hold"; reason: string }) {
  const parsed = z.object({ payoutId: uuid, decision: z.enum(["approved", "rejected", "on_hold"]), reason }).parse(input);
  return rpc<null>("gr_review_payout", {
    p_payout: parsed.payoutId, p_decision: parsed.decision, p_reason: parsed.reason,
  });
}

export async function getCustomerPurchaseHistory(customerId: string) {
  return rpc<Array<Record<string, unknown>>>("gr_customer_purchase_history", { p_customer: uuid.parse(customerId) });
}

export async function getCommissionSummary(start: string, end: string) {
  const range = z.object({ start: z.string().datetime(), end: z.string().datetime() }).parse({ start, end });
  if (new Date(range.end) <= new Date(range.start)) throw new Error("End date must be after start date.");
  return rpc<Array<Record<string, unknown>>>("gr_commission_summary", { p_start: range.start, p_end: range.end });
}

export async function runFinancialReconciliation(start: string, end: string) {
  const range = z.object({ start: z.string().datetime(), end: z.string().datetime() }).parse({ start, end });
  if (new Date(range.end) <= new Date(range.start)) throw new Error("End date must be after start date.");
  return rpc<string>("gr_start_reconciliation", { p_start: range.start, p_end: range.end });
}


export async function createEventDraft(input: { title: string; description?: string; venue?: string; startsAt: string; organiserId: string }) {
  const parsed = z.object({
    title: z.string().trim().min(3).max(200),
    description: z.string().trim().max(10000).optional(),
    venue: z.string().trim().max(500).optional(),
    startsAt: z.string().datetime(),
    organiserId: uuid,
  }).parse(input);
  return rpc<string>("gr_create_event", {
    p_title: parsed.title,
    p_description: parsed.description ?? "",
    p_venue: parsed.venue ?? "",
    p_starts_at: parsed.startsAt,
    p_organiser: parsed.organiserId,
  });
}

export async function reviewEventProposal(input: {
  eventId: string; decision: "approved" | "declined"; reason: string; typedEventTitle: string;
}) {
  const parsed = z.object({
    eventId: uuid,
    decision: z.enum(["approved", "declined"]),
    reason,
    typedEventTitle: eventName,
  }).parse(input);
  return rpc<null>("gr_review_event_proposal", {
    p_event: parsed.eventId,
    p_decision: parsed.decision,
    p_reason: parsed.reason,
    p_typed_title: parsed.typedEventTitle,
  });
}


export async function editEventProposal(input: {
  eventId: string; title: string; description?: string; venue?: string; startsAt: string; reason: string;
}) {
  const parsed = z.object({
    eventId: uuid,
    title: z.string().trim().min(3).max(200),
    description: z.string().trim().max(10000).optional(),
    venue: z.string().trim().max(500).optional(),
    startsAt: z.string().datetime(),
    reason,
  }).parse(input);
  return rpc<null>("gr_edit_event_proposal", {
    p_event: parsed.eventId, p_title: parsed.title, p_description: parsed.description ?? "",
    p_venue: parsed.venue ?? "", p_starts_at: parsed.startsAt, p_reason: parsed.reason,
  });
}
