"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";

export async function markNotificationReadAction(id: string) {
  const notificationId = z.string().uuid().parse(id);
  const db = await createClient();
  const { data: { user }, error: authError } = await db.auth.getUser();
  if (authError || !user) throw new Error("Authentication required.");
  const { error } = await db.rpc("gr_mark_notification_read", { p_notification: notificationId });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/notifications");
}
