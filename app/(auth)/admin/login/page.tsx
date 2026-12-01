"use client";
import "@/app/admin/admin.css";
import { useState } from "react";
import Image from "next/image";
import { Eye, EyeOff } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");
  const [showPassword,setShowPassword] = useState(false);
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
  return <main className="admin-portal admin-login-page min-h-screen flex items-center justify-center px-5">
    <form onSubmit={submit} className="w-full max-w-md p-8">
      <div className="text-center mb-8">
        <Image src="/images/goldenreward-mark-clean.png" alt="" width={122} height={84} priority className="w-[122px] h-[84px] object-contain mx-auto" />
        <h1 className="text-2xl font-bold tracking-tight mt-1"><span className="text-gold">Golden</span><span className="text-white">Reward</span></h1>
        <p className="muted text-sm mt-1">Super Admin Portal</p>
      </div>
      {params.get("setup") && <p className="text-amber-300 text-xs mb-4">Configure Supabase URL and anon key in .env.local, then restart the server.</p>}
      <label className="text-sm">Email address</label><input className="field mt-2 mb-4" type="email" required value={email} onChange={e=>setEmail(e.target.value)} />
      <label htmlFor="admin-password" className="text-sm">Password</label>
      <div className="admin-password-field mt-2 mb-5">
        <input id="admin-password" className="field" type={showPassword ? "text" : "password"} autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} />
        <button type="button" className="admin-password-toggle" aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} onClick={() => setShowPassword(value => !value)}>
          {showPassword ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
        </button>
      </div>
      {error && <p role="alert" className="text-red-400 text-sm mb-4">{error}</p>}
      <button disabled={busy} className="btn-gold w-full disabled:opacity-50">{busy ? "Signing in…" : "Sign in securely"}</button>
      <p className="muted text-xs mt-5 text-center">Administrator accounts are provisioned privately. Public registration is disabled.</p>
    </form>
  </main>;
}
export default function LoginPage(){ return <Suspense><LoginForm/></Suspense>; }
