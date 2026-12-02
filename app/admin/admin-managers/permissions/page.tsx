import { createClient } from "@/lib/supabase/server";
import PageTitle from "@/components/PageTitle";
export const dynamic="force-dynamic";
export default async function AdminPermissionsPage(){
 const supabase=await createClient();
 const [{data:admins},{data:permissions},{data:grants}]=await Promise.all([
  supabase.from("admin_profiles").select("id,user_id,full_name,role,is_active,created_at").order("created_at",{ascending:false}),
  supabase.from("gr_admin_permissions").select("permission_key,description").order("permission_key"),
  supabase.from("gr_admin_user_permissions").select("user_id,permission_key,granted,granted_by,created_at")
 ]);
 return <div className="space-y-5"><PageTitle title="Admin Managers & permissions" description="Review provisioned administrators and explicit permission overrides. Account creation must use a trusted server-side invitation process."/>
 <div className="panel overflow-x-auto"><h2 className="mb-3 text-lg font-semibold">Administrator accounts</h2><table className="data-table"><thead><tr><th>Name</th><th>Role</th><th>Status</th><th>Created</th></tr></thead><tbody>{(admins??[]).map(a=><tr key={a.id}><td>{a.full_name}</td><td>{a.role}</td><td>{a.is_active?"Active":"Inactive"}</td><td>{new Date(a.created_at).toLocaleString()}</td></tr>)}</tbody></table></div>
 <div className="panel overflow-x-auto"><h2 className="mb-3 text-lg font-semibold">Permission catalogue</h2><table className="data-table"><thead><tr><th>Permission</th><th>Description</th></tr></thead><tbody>{(permissions??[]).map(p=><tr key={p.permission_key}><td>{p.permission_key}</td><td>{p.description}</td></tr>)}</tbody></table></div>
 <div className="panel overflow-x-auto"><h2 className="mb-3 text-lg font-semibold">Explicit user permission overrides</h2><table className="data-table"><thead><tr><th>User ID</th><th>Permission</th><th>Granted</th></tr></thead><tbody>{(grants??[]).map(g=><tr key={`${g.user_id}-${g.permission_key}`}><td>{g.user_id}</td><td>{g.permission_key}</td><td>{g.granted?"Yes":"No"}</td></tr>)}</tbody></table><p className="muted mt-3 text-xs">No browser-side grant/revoke controls are provided. Provisioning and permission changes must be performed by a trusted server action after Super Admin verification and must write an audit record.</p></div>
 </div>;
}
