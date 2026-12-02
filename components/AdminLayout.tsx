import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import AdminShell from "./AdminShell";

export default async function AdminLayout({children}:{children:React.ReactNode}) {
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user) redirect("/admin/login");
 const {data:profile,error}=await supabase.from("admin_profiles").select("full_name,role,is_active").eq("user_id",user.id).maybeSingle();
 if(error || !profile || !profile.is_active) {
   return <main className="min-h-screen flex items-center justify-center p-6"><div className="panel p-8 max-w-lg"><h1 className="text-xl font-bold text-gold">Administrator access not configured</h1><p className="muted text-sm mt-3">Your account is authenticated, but it does not have an active admin profile. A project owner must provision your account in the database. Sign out and contact the platform owner.</p><form action="/auth/signout" method="post" className="mt-5"><button className="btn-outline">Sign out</button></form></div></main>;
 }
 return <AdminShell title="Administration" role={profile.role} fullName={profile.full_name}>{children}</AdminShell>;
}
