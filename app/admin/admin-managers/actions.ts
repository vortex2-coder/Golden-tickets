"use server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { revalidatePath } from "next/cache";

const provisionSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  role: z.enum(["finance", "operations", "support"]),
});
const grantSchema = z.object({
  userId: z.string().uuid(),
  permissionKey: z.string().trim().min(3).max(100),
  granted: z.enum(["true", "false"]),
});

async function requireSuperAdmin() {
  const session = await createClient();
  const { data: { user }, error } = await session.auth.getUser();
  if (error || !user) throw new Error("Authentication required.");
  const { data: profile } = await session.from("admin_profiles")
    .select("role,is_active").eq("user_id", user.id).maybeSingle();
  if (!profile?.is_active || profile.role !== "super_admin") throw new Error("Only an active Super Admin can perform this action.");
  return { user, admin: createAdminClient() };
}

export async function provisionAdminAction(form: FormData) {
  try {
    const input = provisionSchema.parse({
      fullName: form.get("fullName"), email: form.get("email"), role: form.get("role"),
    });
    const { user: actor, admin } = await requireSuperAdmin();
    const { data: invited, error: inviteError } = await admin.auth.admin.inviteUserByEmail(input.email, {
      data: { full_name: input.fullName },
    });
    if (inviteError || !invited.user) throw new Error(inviteError?.message ?? "Invitation could not be created.");
    const { error: profileError } = await admin.from("admin_profiles").insert({
      user_id: invited.user.id, full_name: input.fullName, role: input.role, is_active: true,
    });
    if (profileError) {
      await admin.auth.admin.deleteUser(invited.user.id);
      throw new Error(`Profile creation failed; invitation rolled back: ${profileError.message}`);
    }
    const { error: auditError } = await admin.from("gr_audit_logs").insert({
      actor_user_id: actor.id, action: "admin.invited", entity_type: "admin",
      entity_id: invited.user.id, reason: "Administrator invitation",
      metadata: { role: input.role, email: input.email },
    });
    if (auditError) {
      await admin.from("admin_profiles").delete().eq("user_id", invited.user.id);
      await admin.auth.admin.deleteUser(invited.user.id);
      throw new Error(`Audit record failed; invitation was rolled back: ${auditError.message}`);
    }
    revalidatePath("/admin/admin-managers");
    return { ok: true, message: `Invitation sent to ${input.email}.` };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Administrator provisioning failed." };
  }
}

export async function setAdminPermissionAction(form: FormData) {
  try {
    const input = grantSchema.parse({
      userId: form.get("userId"), permissionKey: form.get("permissionKey"), granted: form.get("granted"),
    });
    const { user: actor, admin } = await requireSuperAdmin();
    const { data: target, error: targetError } = await admin.from("admin_profiles")
      .select("user_id,role").eq("user_id", input.userId).maybeSingle();
    if (targetError || !target) throw new Error("Administrator account not found.");
    if (target.role === "super_admin") throw new Error("Individual permission overrides cannot be used to alter Super Admin privileges.");
    const { data: previous } = await admin.from("gr_admin_user_permissions")
      .select("user_id,permission_key,granted,granted_by").eq("user_id", input.userId)
      .eq("permission_key", input.permissionKey).maybeSingle();
    const { error } = await admin.from("gr_admin_user_permissions").upsert({
      user_id: input.userId, permission_key: input.permissionKey,
      granted: input.granted === "true", granted_by: actor.id,
    }, { onConflict: "user_id,permission_key" });
    if (error) throw new Error(error.message);
    const { error: auditError } = await admin.from("gr_audit_logs").insert({
      actor_user_id: actor.id, action: "admin.permission.changed", entity_type: "admin",
      entity_id: input.userId, reason: "Permission override updated",
      metadata: { permission_key: input.permissionKey, granted: input.granted === "true" },
    });
    if (auditError) {
      if (previous) {
        await admin.from("gr_admin_user_permissions").upsert(previous, { onConflict: "user_id,permission_key" });
      } else {
        await admin.from("gr_admin_user_permissions").delete().eq("user_id", input.userId).eq("permission_key", input.permissionKey);
      }
      throw new Error(`Audit record failed; permission change was rolled back: ${auditError.message}`);
    }
    revalidatePath("/admin/admin-managers/permissions");
    return { ok: true, message: "Permission override saved and audited." };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Permission update failed." };
  }
}
