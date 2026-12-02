"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { changeEventStatusAction } from "./workflow-actions";

type EventOption = { id: string; title: string; status: string };
export default function EventStatusControls({ events }: { events: EventOption[] }) {
  const [busy,start]=useTransition();
  const [message,setMessage]=useState("");
  const router=useRouter();
  function submit(form:FormData) {
    start(async()=>{
      const result=await changeEventStatusAction(form);
      setMessage(result.message);
      if(result.ok)router.refresh();
    });
  }
  return <section className="panel p-5 space-y-3">
    <h2 className="text-lg font-semibold">Suspend, restore or cancel an event</h2>
    <p className="muted text-sm">These actions are Super Admin only. A reason and exact event-title confirmation are mandatory.</p>
    <form action={submit} className="grid gap-3 md:grid-cols-2">
      <select name="eventId" required className="field"><option value="">Choose event</option>{events.map(e=><option key={e.id} value={e.id}>{e.title} · {e.status}</option>)}</select>
      <select name="status" required className="field" defaultValue="suspended">
        <option value="suspended">Suspend</option><option value="approved">Restore suspended event</option><option value="cancelled">Cancel permanently</option>
      </select>
      <input name="typedEventTitle" required placeholder="Type the complete event title" className="field"/>
      <input name="reason" required minLength={3} maxLength={1000} placeholder="Mandatory reason" className="field"/>
      <button disabled={busy} className="gold-button md:col-span-2">Confirm status change</button>
    </form>
    {message&&<p role="status" className="text-sm">{message}</p>}
  </section>;
}
