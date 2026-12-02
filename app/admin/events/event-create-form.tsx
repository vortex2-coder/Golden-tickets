"use client";

import { useActionState } from "react";
import { createEventAction } from "./actions";

type FormState = { ok: boolean; message: string };

export default function EventCreateForm({
  organisers,
}: {
  organisers: { id: string; full_name: string; email: string }[];
}) {
  const [state, action, pending] = useActionState(
    async (_previous: FormState, formData: FormData) => createEventAction(formData),
    { ok: false, message: "" },
  );

  return <form action={action} className="panel grid gap-3 p-5 md:grid-cols-2">
    <h2 className="font-semibold md:col-span-2">Create an approved event</h2>
    <input className="field" name="title" placeholder="Event title" required minLength={3} maxLength={180}/>
    <input className="field" name="venue" placeholder="Venue" maxLength={500}/>
    <input className="field" name="startsAt" type="datetime-local" required/>
    <input className="field" name="description" placeholder="Description" maxLength={10000}/>
    <select className="field md:col-span-2" name="organiserId" required defaultValue="">
      <option value="" disabled>Select an active organiser</option>
      {organisers.map((organiser) => <option key={organiser.id} value={organiser.id}>{organiser.full_name} · {organiser.email}</option>)}
    </select>
    <p className="muted text-xs md:col-span-2">The assigned organiser can add ticket categories and publish this event. No payment or tickets are created here.</p>
    {state.message && <p role={state.ok ? "status" : "alert"} className={`text-sm md:col-span-2 ${state.ok ? "text-emerald-300" : "text-red-300"}`}>{state.message}</p>}
    <button className="gold-button md:col-span-2" disabled={pending}>{pending ? "Creating event…" : "Create and assign event"}</button>
  </form>;
}
