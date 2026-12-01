"use client";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { useState } from "react";
export default function SignOutButton() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function signOut() {
    setError("");
    setBusy(true);
    try {
      const { error: signOutError } = await createClient().auth.signOut();
      if (signOutError) throw new Error(signOutError.message);
      router.replace("/admin/login");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to sign out.");
    } finally {
      setBusy(false);
    }
  }
  return <div className="flex flex-col items-end gap-1">
    <button className="btn-outline text-xs" disabled={busy} onClick={signOut}>{busy ? "Signing out…" : "Sign out"}</button>
    {error && <span role="alert" className="max-w-40 text-right text-xs text-red-400">{error}</span>}
  </div>;
}
