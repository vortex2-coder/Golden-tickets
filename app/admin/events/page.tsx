"use client";
import Link from "next/link";
import { useCallback, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import PageTitle from "@/components/PageTitle";
import { createClient } from "@/lib/supabase/client";
import { createEventAction } from "./workflows/workflow-actions";
type EventRow={id:string;title:string;venue:string;starts_at:string;status:string;created_at:string};
export default function EventsPage(){
 const [rows,setRows]=useState<EventRow[]>([]);const [loading,setLoading]=useState(true);const [error,setError]=useState("");const [message,setMessage]=useState("");const [busy,startTransition]=useTransition();const router=useRouter();
 const load=useCallback(async()=>{setLoading(true);try{const {data,error}=await createClient().from("events").select("id,title,venue,starts_at,status,created_at").order("created_at",{ascending:false});if(error)throw new Error(error.message);setError("");setRows(data||[]);}catch(caught){setError(caught instanceof Error?caught.message:"Unable to load events.");setRows([]);}finally{setLoading(false);}},[]);
 useEffect(()=>{void load()},[load]);
 function create(formData:FormData){setError("");setMessage("");startTransition(async()=>{const result=await createEventAction(formData);if(!result.ok){setError(result.message);return;}setMessage(result.message);router.refresh();await load();});}
 return <><PageTitle title="Events" description="Create drafts and use the audited workflow for assignment, publication, suspension and cancellation."/>
 <form action={create} className="panel p-5 mb-5 grid md:grid-cols-2 gap-3"><h3 className="md:col-span-2 font-semibold">Create an event draft</h3><input name="title" className="field" placeholder="Event title" minLength={2} maxLength={180} required/><input name="venue" className="field" placeholder="Venue" maxLength={200} required/><input name="startsAt" className="field" type="datetime-local" required/><textarea name="description" className="field" placeholder="Description" maxLength={5000}/><div className="md:col-span-2"><button disabled={busy} className="btn-gold">{busy?"Saving…":"Save draft"}</button></div></form>
 {error&&<p role="alert" className="text-red-400 text-sm mb-3">{error}</p>}{message&&<p role="status" className="text-green-300 text-sm mb-3">{message}</p>}
 <div className="panel overflow-x-auto"><table><thead><tr><th>Event</th><th>Venue</th><th>Date</th><th>Status</th></tr></thead><tbody>{loading?<tr><td colSpan={4}>Loading…</td></tr>:rows.length===0?<tr><td colSpan={4} className="muted">No events found.</td></tr>:rows.map(r=><tr key={r.id}><td className="font-medium">{r.title}</td><td>{r.venue}</td><td>{new Date(r.starts_at).toLocaleString()}</td><td><span className="text-gold">{r.status}</span></td></tr>)}</tbody></table></div>
 <div className="mt-4"><Link className="btn-outline inline-block" href="/admin/events/workflows">Open event workflows</Link></div></>;
}
