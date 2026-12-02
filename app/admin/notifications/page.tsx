import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import PageTitle from "@/components/PageTitle";
import { markNotificationReadAction } from "./actions";
export const dynamic="force-dynamic";
export default async function NotificationsPage(){
 const supabase=await createClient();
 const {data,error}=await supabase.from("gr_notifications").select("id,title,body,target_path,read_at,created_at").order("created_at",{ascending:false}).limit(100);
 return <div className="space-y-5"><PageTitle title="Notifications" description="Notifications addressed to your authenticated administrator account."/>
 {error&&<p role="alert" className="text-red-400 text-sm">{error.message}</p>}
 <div className="space-y-3">{(data??[]).map(n=><article key={n.id} className={`panel ${n.read_at?"opacity-75":""}`}><div className="flex justify-between gap-3"><strong>{n.title}</strong><span className="muted text-xs">{n.read_at?"Read":"Unread"}</span></div><p className="mt-2 text-sm">{n.body}</p><p className="muted mt-2 text-xs">{new Date(n.created_at).toLocaleString()}</p><div className="flex flex-wrap gap-4 mt-3">{n.target_path&&<Link className="text-sm text-gold underline" href={n.target_path}>Open related record</Link>}{!n.read_at&&<form action={markNotificationReadAction.bind(null,n.id)}><button className="text-sm underline">Mark as read</button></form>}</div></article>)}{(!data||data.length===0)&&<p className="panel muted">No notifications.</p>}</div></div>;
}
