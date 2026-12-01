import { createClient } from "@/lib/supabase/server";
import PageTitle from "@/components/PageTitle";
import Link from "next/link";
import { markNotificationReadAction } from "./notification-actions";
export const dynamic="force-dynamic";
export default async function NotificationsPage(){
 const supabase=await createClient();
 const {data,error}=await supabase.from("gr_notifications").select("id,title,body,target_path,read_at,created_at").order("created_at",{ascending:false}).limit(100);
 if(error)throw new Error(`Unable to load notifications: ${error.message}`);
 return <div className="space-y-5"><PageTitle title="Notifications" description="Notifications addressed to your authenticated administrator account."/>
 <div className="space-y-3">{(data??[]).map(n=><article key={n.id} className="panel p-4"><div className="flex justify-between gap-3"><strong>{n.title}</strong><span className="muted text-xs">{n.read_at?"Read":"Unread"}</span></div><p className="mt-2 text-sm">{n.body}</p><p className="muted mt-2 text-xs">{new Date(n.created_at).toLocaleString()}</p>{n.target_path?.startsWith("/admin/")&&<Link className="text-sm text-gold underline" href={n.target_path}>Open related record</Link>}{!n.read_at&&<form action={markNotificationReadAction} className="mt-3"><input type="hidden" name="notificationId" value={n.id}/><button className="btn-outline text-xs">Mark as read</button></form>}</article>)}{(!data||data.length===0)&&<p className="panel muted">No notifications.</p>}</div></div>;
}
