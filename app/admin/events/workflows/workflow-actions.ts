"use server";
import { revalidatePath } from "next/cache";
import { changeEventStatus } from "@/lib/admin-workflows";

function value(form: FormData, key: string) { return String(form.get(key) ?? "").trim(); }
function result(error: unknown) { return { ok: false, message: error instanceof Error ? error.message : "Operation failed." }; }

export async function changeEventStatusAction(form: FormData) {
  try {
    const status=value(form,"status") as "suspended" | "approved" | "cancelled";
    await changeEventStatus({
      eventId:value(form,"eventId"), status,
      reason:value(form,"reason"), typedEventTitle:value(form,"typedEventTitle"),
    });
    revalidatePath("/admin/events");
    revalidatePath("/admin/events/workflows");
    return {ok:true,message:`Event status updated to ${status}.`};
  } catch(error) { return result(error); }
}
