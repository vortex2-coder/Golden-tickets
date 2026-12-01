"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function markNotificationReadAction(form: FormData) {
  const id = form.get("notificationId");
  if (typeof id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    throw new Error("Invalid notification identifier.");
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("gr_notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", id)
    .is("read_at", null)
    .select("id")
    .maybeSingle();
  if (error) throw new Error(`Unable to mark notification as read: ${error.message}`);
  if (!data) throw new Error("Notification is unavailable or already read.");
  revalidatePath("/admin/notifications");
  revalidatePath("/admin");
}
