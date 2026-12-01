"use server";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseAdminOrThrow } from "@/lib/supabase-server";
import { revalidatePath } from "next/cache";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const permissionPattern = /^[a-z][a-z0-9._-]{2,99}$/;

function field(form: FormData, key: string) {
  const value = form.get(key);
  if (typeof value !== "string") throw new Error(`Missing or invalid ${key}.`);
  return value.trim();
}

function bounded(value: string, label: string, min: number, max: number) {
  if (value.length < min || value.length > max) throw new Error(`${label} must be between ${min} and ${max} characters.`);
  return value;
}

async function requireSuperAdmin() {
  const session = await createClient();
  const { data: { user }, error } = await session.auth.getUser();
  if (error) throw new Error(`Unable to verify authentication: ${error.message}`);
  if (!user) throw new Error("Authentication required.");
  const { data: profile, error: profileError } = await session.from("admin_profiles")
    .select("role,is_active").eq("user_id", user.id).maybeSingle();
  if (profileError) throw new Error(`Unable to verify administrator access: ${profileError.message}`);
  if (!profile?.is_active || profile.role !== "super_admin") throw new Error("Only an active Super Admin can perform this action.");
  return { session, admin: getSupabaseAdminOrThrow() };
}

export async function provisionAdminAction(form: FormData) {
  try {
    const fullName = bounded(field(form, "fullName"), "Full name", 2, 120);
    const email = bounded(field(form, "email").toLowerCase(), "Email", 6, 254);
    const role = field(form, "role");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid email address.");
    if (role !== "finance" && role !== "operations" && role !== "support") throw new Error("Choose a supported administrator role.");
    const { session, admin } = await requireSuperAdmin();
    const { data: invited, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
      data: { full_name: fullName },
    });
    if (inviteError || !invited.user) throw new Error(inviteError?.message ?? "Invitation could not be created.");
    const { error: profileError } = await session.rpc("gr_provision_admin_profile", {
      p_user: invited.user.id,
      p_full_name: fullName,
      p_role: role,
    });
    if (profileError) {
      const { error: rollbackError } = await admin.auth.admin.deleteUser(invited.user.id);
      if (rollbackError) {
        throw new Error(`Administrator profile creation failed: ${profileError.message}. The invited Auth user could not be removed (${invited.user.id}): ${rollbackError.message}`);
      }
      throw new Error(`Administrator profile creation failed; the invitation was rolled back: ${profileError.message}`);
    }
    revalidatePath("/admin/admin-managers");
    return { ok: true, message: `Invitation sent to ${email}.` };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Administrator provisioning failed." };
  }
}

export async function setAdminPermissionAction(form: FormData) {
  try {
    const userId = field(form, "userId");
    const permissionKey = field(form, "permissionKey");
    const decision = field(form, "decision");
    if (!uuidPattern.test(userId)) throw new Error("Administrator identifier is invalid.");
    if (!permissionPattern.test(permissionKey)) throw new Error("Permission key is invalid.");
    if (decision !== "grant" && decision !== "deny" && decision !== "inherit") throw new Error("Choose a valid permission decision.");
    const { session } = await requireSuperAdmin();
    const { error } = await session.rpc("gr_set_admin_permission", {
      p_user: userId,
      p_permission: permissionKey,
      p_decision: decision,
    });
    if (error) throw new Error(error.message);
    revalidatePath("/admin/admin-managers/permissions");
    return { ok: true, message: "Permission override saved and audited." };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Permission update failed." };
  }
}
