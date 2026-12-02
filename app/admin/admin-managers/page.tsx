import { createClient } from "@/lib/supabase/server";
import PageTitle from "@/components/PageTitle";
import { AdminProvisionForm } from "./provision-form";
export const dynamic = "force-dynamic";
export default async function ManagersPage() {
 const supabase=await createClient();
 const {data,error}=await supabase.from("admin_profiles").select("id,user_id,full_name,role,is_active,created_at").order("created_at",{ascending:false});
 return <div className="space-y-5"><PageTitle title="Admin Managers" description="Invite support, operations and finance administrators with controlled roles."/>
 <AdminProvisionForm/>
 {error&&<p className="text-red-400">{error.message}</p>}
 <section className="panel overflow-x-auto"><table className="data-table"><thead><tr><th>Name</th><th>Role</th><th>Status</th><th>Created</th></tr></thead><tbody>{(data??[]).map(r=><tr key={r.id}><td>{r.full_name}</td><td>{r.role}</td><td>{r.is_active?"Active":"Inactive"}</td><td>{new Date(r.created_at).toLocaleDateString()}</td></tr>)}{(!data||data.length===0)&&<tr><td colSpan={4}>No administrator profiles found.</td></tr>}</tbody></table></section>
 <p className="muted text-xs">Super Admin accounts cannot be created from this form. Use a separately secured owner-controlled bootstrap process.</p></div>;
}
