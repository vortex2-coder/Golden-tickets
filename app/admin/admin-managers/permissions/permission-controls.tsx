"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setAdminPermissionAction } from "../actions";

type AdminOption = { user_id: string; full_name: string; role: string };
type PermissionOption = { permission_key: string; description: string };

export function PermissionOverrideForm({ admins, permissions }: { admins: AdminOption[]; permissions: PermissionOption[] }) {
  const [message, setMessage] = useState("");
  const [busy, startTransition] = useTransition();
  const router = useRouter();

  function submit(form: FormData) {
    setMessage("");
    startTransition(async () => {
      const result = await setAdminPermissionAction(form);
      setMessage(result.message);
      if (result.ok) router.refresh();
    });
  }

  return <section className="panel space-y-3">
    <h2 className="text-lg font-semibold">Set a permission override</h2>
    <form action={submit} className="grid gap-3 md:grid-cols-4">
      <select className="field" name="userId" required defaultValue=""><option value="" disabled>Choose administrator</option>{admins.map((admin)=><option key={admin.user_id} value={admin.user_id}>{admin.full_name} · {admin.role}</option>)}</select>
      <select className="field" name="permissionKey" required defaultValue=""><option value="" disabled>Choose permission</option>{permissions.map((permission)=><option key={permission.permission_key} value={permission.permission_key}>{permission.permission_key}</option>)}</select>
      <select className="field" name="decision" required defaultValue="inherit"><option value="inherit">Inherit role</option><option value="grant">Grant</option><option value="deny">Deny</option></select>
      <button className="gold-button" disabled={busy}>{busy ? "Saving…" : "Save audited override"}</button>
    </form>
    {message && <p role="status" className="text-sm">{message}</p>}
  </section>;
}
