"use server";
import { revalidatePath } from "next/cache";
import { assignEvent, changeEventStatus, createEvent, reviewAssignment, setOrganiserStatus } from "@/lib/admin-workflows";

function value(form: FormData, key: string) { return String(form.get(key) ?? "").trim(); }
function result(error: unknown) { return { ok: false, message: error instanceof Error ? error.message : "Operation failed." }; }

export async function createEventAction(form: FormData) {
  try {
    const startsAt = new Date(value(form, "startsAt"));
    if (Number.isNaN(startsAt.getTime())) throw new Error("Enter a valid event date.");
    await createEvent({
      title: value(form, "title"),
      venue: value(form, "venue"),
      startsAt: startsAt.toISOString(),
      description: value(form, "description"),
    });
    revalidatePath("/admin/events");
    revalidatePath("/");
    return { ok: true, message: "Event draft created." };
  } catch (error) { return result(error); }
}

export async function assignEventAction(form: FormData) {
  try { await assignEvent({ eventId:value(form,"eventId"), organiserId:value(form,"organiserId"), typedEventTitle:value(form,"typedEventTitle") }); revalidatePath("/admin/events/workflows"); return {ok:true,message:"Assignment sent for organiser approval."}; }
  catch(e) { return result(e); }
}
export async function reviewAssignmentAction(id: string, decision: "approved"|"declined", form: FormData) {
  try { await reviewAssignment({reviewId:id,decision,reason:value(form,"reason")}); revalidatePath("/admin/events/workflows"); return {ok:true,message:`Assignment ${decision}.`}; }
  catch(e) { return result(e); }
}
export async function changeEventStatusAction(form: FormData) {
  try {
    const status = value(form, "status");
    if (!["suspended", "approved", "published", "cancelled"].includes(status)) throw new Error("Choose a supported event status.");
    await changeEventStatus({
      eventId: value(form, "eventId"),
      status: status as "suspended" | "approved" | "published" | "cancelled",
      reason: value(form, "reason"),
      typedEventTitle: value(form, "typedEventTitle"),
    });
    revalidatePath("/admin/events/workflows");
    revalidatePath("/admin/events");
    revalidatePath("/");
    return { ok: true, message: `Event status updated to ${status}.` };
  }
  catch(e) { return result(e); }
}

export async function setOrganiserStatusAction(id: string, status: "active" | "suspended" | "inactive", form: FormData) {
  try {
    await setOrganiserStatus({ organiserId: id, status, reason: value(form, "reason") });
    revalidatePath("/admin/organisers");
    return { ok: true, message: `Organiser status set to ${status}.` };
  } catch (error) { return result(error); }
}
