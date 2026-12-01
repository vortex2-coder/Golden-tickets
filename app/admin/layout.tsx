import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AdminShell from "@/components/AdminShell";
import { createClient } from "@/lib/supabase/server";
import "./admin.css";

export const metadata: Metadata = { title: "GoldenReward Administration" };

const navigationPermissions = [
  "events.create",
  "organisers.manage",
  "customers.read",
  "funds.read",
  "admins.manage",
  "settings.manage",
] as const;
type NavigationPermission = (typeof navigationPermissions)[number];

export default async function Layout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError) throw new Error(`Unable to verify administrator session: ${authError.message}`);
  if (!user) redirect("/admin/login");

  const { data: profile, error: profileError } = await supabase
    .from("admin_profiles")
    .select("full_name,role,is_active")
    .eq("user_id", user.id)
    .maybeSingle();
  if (profileError) throw new Error(`Unable to load administrator profile: ${profileError.message}`);
  if (!profile || !profile.is_active) {
    return <main className="admin-portal min-h-screen flex items-center justify-center p-6">
      <section className="panel max-w-lg p-8">
        <h1 className="text-xl font-bold text-gold">Administrator access not configured</h1>
        <p className="muted mt-3 text-sm">This authenticated account does not have an active administrator profile. Contact the platform owner.</p>
        <form action="/auth/signout" method="post" className="mt-5"><button className="btn-outline">Sign out</button></form>
      </section>
    </main>;
  }

  const permissionResults = await Promise.all(navigationPermissions.map((permission) =>
    supabase.rpc("gr_has_permission", { required_permission: permission }),
  ));
  const failedPermission = permissionResults.find((result) => result.error);
  if (failedPermission?.error) throw new Error(`Unable to load administrator permissions: ${failedPermission.error.message}`);
  const permissions = Object.fromEntries(navigationPermissions.map((permission, index) => [
    permission,
    permissionResults[index].data === true,
  ])) as Record<NavigationPermission, boolean>;

  const { count: unreadCount, error: notificationError } = await supabase
    .from("gr_notifications")
    .select("id", { count: "exact", head: true })
    .is("read_at", null);
  if (notificationError) throw new Error(`Unable to load administrator notifications: ${notificationError.message}`);

  return <AdminShell
    fullName={profile.full_name}
    role={profile.role}
    permissions={permissions}
    unreadNotifications={unreadCount ?? 0}
  >{children}</AdminShell>;
}
