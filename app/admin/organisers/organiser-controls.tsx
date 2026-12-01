"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setOrganiserStatusAction } from "../events/workflows/workflow-actions";

export function OrganiserControls({ id, status, onUpdated }: { id: string; status: string; onUpdated: () => void }) {
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const [busy, startTransition] = useTransition();
  const router = useRouter();

  function change(nextStatus: "active" | "suspended" | "inactive") {
    if (!reason.trim()) {
      setMessage("Enter a reason before changing organiser status.");
      return;
    }
    if (!window.confirm(`Confirm changing this organiser to ${nextStatus}?`)) return;
    const form = new FormData();
    form.set("reason", reason);
    startTransition(async () => {
      const result = await setOrganiserStatusAction(id, nextStatus, form);
      setMessage(result.message);
      if (result.ok) {
        setReason("");
        router.refresh();
        onUpdated();
      }
    });
  }

  return <div className="min-w-[220px] space-y-2">
    <input className="field" value={reason} onChange={(event) => setReason(event.target.value)} minLength={3} maxLength={1000} placeholder="Reason required" aria-label="Reason for organiser status change" />
    <div className="flex flex-wrap gap-2">
      {status !== "active" && <button type="button" className="btn-outline text-xs" disabled={busy} onClick={() => change("active")}>Activate</button>}
      {status !== "suspended" && status !== "inactive" && <button type="button" className="btn-outline text-xs" disabled={busy} onClick={() => change("suspended")}>Suspend</button>}
      {status !== "inactive" && <button type="button" className="danger-button text-xs" disabled={busy} onClick={() => change("inactive")}>Deactivate</button>}
    </div>
    {message && <p role="status" className="text-xs text-amber-200">{message}</p>}
  </div>;
}
