"use client";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
export default function SignOutButton() {
  const router = useRouter();
  return <button className="btn-outline text-xs" onClick={async () => { const supabase = createClient(); await supabase.auth.signOut(); router.push("/admin/login"); router.refresh(); }}>Sign out</button>;
}
