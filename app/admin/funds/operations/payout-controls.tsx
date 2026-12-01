"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { payoutReviewAction } from "./payout-actions";
type Payout={id:string;amount:number;currency:string;status:string;created_at:string;provider_reference:string|null;decision_reason:string|null};
export function PayoutControls({payouts}:{payouts:Payout[]}) {
 const [busy,start]=useTransition(); const [msg,setMsg]=useState(""); const router=useRouter();
 const run=(fn:()=>Promise<{ok:boolean;message:string}>)=>start(async()=>{const r=await fn();setMsg(r.message);if(r.ok)router.refresh();});
 return <section className="panel space-y-4"><h2 className="text-lg font-semibold">Payout requests</h2>{msg&&<p role="status">{msg}</p>}
 {payouts.length===0?<p className="muted">No payout records found.</p>:payouts.map(p=><div key={p.id} className="grid gap-3 border-b border-white/10 pb-4 md:grid-cols-[1fr_2fr]">
 <div><strong>{p.currency} {Number(p.amount).toLocaleString()}</strong><p className="muted text-sm">{p.status} · {new Date(p.created_at).toLocaleString()}</p><p className="muted text-xs">{p.provider_reference??"No settlement reference"}</p></div>
 <div className="grid gap-2 md:grid-cols-2">
 {p.status==="requested"||p.status==="on_hold"?<>
  <form action={f=>run(()=>payoutReviewAction(p.id,"approved",f))}><input name="reason" required minLength={3} maxLength={1000} placeholder="Approval reason" className="field mb-2"/><button disabled={busy} className="gold-button">Approve request</button></form>
  <form action={f=>run(()=>payoutReviewAction(p.id,"on_hold",f))}><input name="reason" required minLength={3} maxLength={1000} placeholder="Hold reason" className="field mb-2"/><button disabled={busy} className="btn-outline">Place on hold</button></form>
  <form action={f=>run(()=>payoutReviewAction(p.id,"rejected",f))}><input name="reason" required minLength={3} maxLength={1000} placeholder="Rejection reason" className="field mb-2"/><button disabled={busy} className="danger-button">Reject request</button></form>
 </>:<p className="muted text-sm md:col-span-2">No further review action is available for this request.</p>}
 </div></div>)}
 <p className="muted text-sm">Payout settlement is disabled until a trusted payment-provider verification integration is configured. Approval does not record a transfer.</p>
 </section>;
}
