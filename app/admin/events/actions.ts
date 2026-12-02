"use server";
import { revalidatePath } from "next/cache";
import { createEventDraft, reviewEventProposal, editEventProposal } from "@/lib/admin-workflows";

const v = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const fail = (error: unknown) => ({ ok: false, message: error instanceof Error ? error.message : "Operation failed." });

export async function createEventAction(form: FormData) {
  try {
    const title = v(form, "title");
    const venue = v(form, "venue");
    const description = v(form, "description");
    const starts = v(form, "startsAt");
    const organiserId = v(form, "organiserId");
    if (!starts || Number.isNaN(Date.parse(starts))) throw new Error("Enter a valid event date and time.");
    await createEventDraft({
      title, venue, description, startsAt: new Date(`${starts}:00+03:00`).toISOString(), organiserId,
    });
    revalidatePath("/admin/events");
    return { ok: true, message: "Approved event created and assigned to the organiser." };
  } catch (error) { return fail(error); }
}

export async function reviewEventProposalAction(form: FormData) {
  try {
    const decision = v(form, "decision");
    if (decision !== "approved" && decision !== "declined") throw new Error("Choose approve or decline.");
    await reviewEventProposal({
      eventId: v(form, "eventId"),
      decision,
      reason: v(form, "reason"),
      typedEventTitle: v(form, "typedEventTitle"),
    });
    revalidatePath("/admin/events");
    revalidatePath("/admin/events/proposals");
    return { ok: true, message: `Proposal ${decision}.` };
  } catch (error) { return fail(error); }
}


export async function editEventProposalAction(form: FormData) {
  try {
    const starts = v(form, "startsAt");
    if (!starts || Number.isNaN(Date.parse(starts))) throw new Error("Enter a valid event date and time.");
    await editEventProposal({
      eventId: v(form, "eventId"),
      title: v(form, "title"),
      description: v(form, "description"),
      venue: v(form, "venue"),
      startsAt: new Date(`${starts}:00+03:00`).toISOString(),
      reason: v(form, "editReason"),
    });
    revalidatePath("/admin/events/proposals");
    return { ok: true, message: "Proposal updated and audit logged." };
  } catch (error) { return fail(error); }
}
