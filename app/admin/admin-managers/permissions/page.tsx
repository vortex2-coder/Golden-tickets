import { createClient } from "@/lib/supabase/server";
import PageTitle from "@/components/PageTitle";
import { PermissionOverrideForm } from "./permission-controls";
export const dynamic="force-dynamic";
export default async function AdminPermissionsPage(){
 const supabase=await createClient();
 const [adminResult,permissionResult,grantResult]=await Promise.all([
  supabase.from("admin_profiles").select("id,user_id,full_name,role,is_active,created_at").order("created_at",{ascending:false}),
  supabase.from("gr_admin_permissions").select("permission_key,description").order("permission_key"),
  supabase.from("gr_admin_user_permissions").select("user_id,permission_key,granted,granted_by,created_at")
 ]);
 if(adminResult.error)throw new Error(`Unable to load administrator accounts: ${adminResult.error.message}`);
 if(permissionResult.error)throw new Error(`Unable to load permission catalogue: ${permissionResult.error.message}`);
 if(grantResult.error)throw new Error(`Unable to load permission overrides: ${grantResult.error.message}`);
 const admins=adminResult.data??[];
 const permissions=permissionResult.data??[];
 const grants=grantResult.data??[];
 return <div className="space-y-5"><PageTitle title="Admin Managers & permissions" description="Review provisioned administrators and explicit permission overrides. Account creation must use a trusted server-side invitation process."/>
 <div className="panel overflow-x-auto"><h2 className="mb-3 text-lg font-semibold">Administrator accounts</h2><table className="data-table"><thead><tr><th>Name</th><th>Role</th><th>Status</th><th>Created</th></tr></thead><tbody>{admins.map(a=><tr key={a.id}><td>{a.full_name}</td><td>{a.role}</td><td>{a.is_active?"Active":"Inactive"}</td><td>{new Date(a.created_at).toLocaleString()}</td></tr>)}</tbody></table></div>
 <div className="panel overflow-x-auto"><h2 className="mb-3 text-lg font-semibold">Permission catalogue</h2><table className="data-table"><thead><tr><th>Permission</th><th>Description</th></tr></thead><tbody>{permissions.map(p=><tr key={p.permission_key}><td>{p.permission_key}</td><td>{p.description}</td></tr>)}</tbody></table></div>
 <div className="panel overflow-x-auto"><h2 className="mb-3 text-lg font-semibold">Explicit user permission overrides</h2><table className="data-table"><thead><tr><th>User ID</th><th>Permission</th><th>Override</th></tr></thead><tbody>{grants.map(g=><tr key={`${g.user_id}-${g.permission_key}`}><td>{g.user_id}</td><td>{g.permission_key}</td><td>{g.granted?"Allowed":"Denied"}</td></tr>)}</tbody></table></div>
 <PermissionOverrideForm admins={admins.filter((admin)=>admin.role!=="super_admin"&&admin.is_active)} permissions={permissions}/>
 </div>;
}
