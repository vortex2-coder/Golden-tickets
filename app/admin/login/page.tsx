"use client";
import { useState } from "react";
import Image from "next/image";
import { createClient } from "@/lib/supabase/client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError(""); setBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      router.replace("/admin"); router.refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to sign in."); }
    finally { setBusy(false); }
  }
  return <main className="min-h-screen flex items-center justify-center px-5 bg-[radial-gradient(ellipse_at_top,rgba(231,184,63,.13),transparent_48%)]">
    <form onSubmit={submit} className="panel w-full max-w-md p-8 shadow-gold">
      <div className="mb-8 flex flex-col items-center"><Image src="/images/goldenreward-logo.jpg" alt="GoldenReward official logo" width={280} height={76} priority className="h-auto w-[260px]"/><p className="muted text-sm mt-3">Super Admin Portal</p></div>
      {params.get("setup") && <p className="text-amber-300 text-xs mb-4">Configure Supabase URL and anon key in .env.local, then restart the server.</p>}
      {params.get("access") === "denied" && <p className="text-amber-300 text-xs mb-4">This account is not provisioned for administrator access.</p>}
      <label className="text-sm">Email address</label><input className="field mt-2 mb-4" type="email" required value={email} onChange={e=>setEmail(e.target.value)} />
      <label className="text-sm">Password</label><input className="field mt-2 mb-5" type="password" required value={password} onChange={e=>setPassword(e.target.value)} />
      {error && <p role="alert" className="text-red-400 text-sm mb-4">{error}</p>}
      <button disabled={busy} className="btn-gold w-full disabled:opacity-50">{busy ? "Signing in…" : "Sign in securely"}</button>
      <p className="muted text-xs mt-5 text-center">Administrator accounts are provisioned privately. Public registration is disabled.</p>
    </form>
  </main>;
}
export default function LoginPage(){ return <Suspense><LoginForm/></Suspense>; }
