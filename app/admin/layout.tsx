import AdminLayout from "@/components/AdminLayout";
import {createClient} from "@/lib/supabase/server";
import {redirect} from "next/navigation";
export default async function Layout({children}:{children:React.ReactNode}){
 const db=await createClient();const {data:{user}}=await db.auth.getUser();if(!user)redirect("/admin/login");
 const {data:profile}=await db.from("admin_profiles").select("is_active").eq("user_id",user.id).single();
 if(!profile?.is_active)redirect("/organiser");
 return <AdminLayout>{children}</AdminLayout>;
}
