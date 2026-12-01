"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { provisionAdminAction } from "./actions";
export function AdminProvisionForm(){
 const [busy,start]=useTransition();const [message,setMessage]=useState("");const router=useRouter();
 return <section className="panel space-y-3"><h2 className="text-lg font-semibold">Invite an Admin Manager</h2>
 <form action={f=>start(async()=>{const r=await provisionAdminAction(f);setMessage(r.message);if(r.ok)router.refresh();})} className="grid gap-3 md:grid-cols-3">
 <input name="fullName" required minLength={2} placeholder="Full name" className="field"/>
 <input name="email" type="email" required placeholder="Work email" className="field"/>
 <select name="role" required className="field"><option value="support">Customer Support</option><option value="operations">Operations Manager</option><option value="finance">Finance Assistant</option></select>
 <button disabled={busy} className="gold-button md:col-span-3">Send secure invitation</button></form>
 {message&&<p role="status" className="text-sm">{message}</p>}</section>;
}
