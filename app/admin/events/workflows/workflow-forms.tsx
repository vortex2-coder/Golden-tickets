"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { assignEventAction, reviewAssignmentAction, changeEventStatusAction } from "./workflow-actions";

type EventRow = { id: string; title: string; status: string };
type Organiser = { id: string; full_name: string; email: string };
type Review = { id: string; event_id: string; organiser_id: string; created_at: string };

export function WorkflowForms({ events, organisers, reviews }: { events: EventRow[]; organisers: Organiser[]; reviews: Review[] }) {
  const [busy, start] = useTransition();
  const [message, setMessage] = useState("");
  const router = useRouter();
  function run(action: () => Promise<{ ok: boolean; message: string }>) {
    start(async () => { const result = await action(); setMessage(result.message); if (result.ok) router.refresh(); });
  }
  return <div className="space-y-6">
    {message && <p role="status" className="rounded border border-gold/40 p-3 text-sm">{message}</p>}
    <section className="panel space-y-3">
      <h2 className="text-lg font-semibold">Assign an event to an organiser</h2>
      <form action={(form) => run(() => assignEventAction(form))} className="grid gap-3 md:grid-cols-3">
        <select name="eventId" required className="field"><option value="">Choose event</option>{events.map(e=><option key={e.id} value={e.id}>{e.title} · {e.status}</option>)}</select>
        <select name="organiserId" required className="field"><option value="">Choose organiser</option>{organisers.map(o=><option key={o.id} value={o.id}>{o.full_name} · {o.email}</option>)}</select>
        <input name="typedEventTitle" required placeholder="Type exact event title" className="field" />
        <button disabled={busy} className="gold-button md:col-span-3">Send assignment for approval</button>
      </form>
    </section>
    <section className="panel space-y-3">
      <h2 className="text-lg font-semibold">Pending organiser responses</h2>
      {reviews.length === 0 ? <p className="muted">No pending assignment responses.</p> : reviews.map(r => {
        const e=events.find(x=>x.id===r.event_id); const o=organisers.find(x=>x.id===r.organiser_id);
        return <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 py-3">
          <div><strong>{e?.title ?? "Event"}</strong><p className="muted text-sm">{o?.full_name ?? "Assigned organiser"}</p></div>
          <div className="flex gap-2">
            <form action={f=>run(()=>reviewAssignmentAction(r.id,"approved",f))}><input name="reason" className="field mb-2" placeholder="Approval note" required/><button className="gold-button" disabled={busy}>Approve</button></form>
            <form action={f=>run(()=>reviewAssignmentAction(r.id,"declined",f))}><input name="reason" className="field mb-2" placeholder="Decline reason" required/><button className="danger-button" disabled={busy}>Decline</button></form>
          </div>
        </div>;
      })}
    </section>
    <section className="panel space-y-3">
      <h2 className="text-lg font-semibold">Suspend, restore or cancel an event</h2>
      <form action={f=>run(()=>changeEventStatusAction(f))} className="grid gap-3 md:grid-cols-2">
        <select name="eventId" required className="field"><option value="">Choose event</option>{events.map(e=><option key={e.id} value={e.id}>{e.title} · {e.status}</option>)}</select>
        <select name="status" required className="field"><option value="suspended">Suspend</option><option value="approved">Restore to approved</option><option value="published">Publish</option><option value="cancelled">Cancel permanently</option></select>
        <input name="typedEventTitle" required placeholder="Type the complete event title" className="field"/>
        <input name="reason" required minLength={3} placeholder="Mandatory reason" className="field"/>
        <button disabled={busy} className="gold-button md:col-span-2">Confirm status change</button>
      </form>
    </section>
  </div>;
}
