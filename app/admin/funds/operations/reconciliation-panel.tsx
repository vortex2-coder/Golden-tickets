"use client";
import { useState, useTransition } from "react";
import { reconciliationAction } from "./reconciliation-action";
export function ReconciliationPanel(){
 const [busy,start]=useTransition();const [msg,setMsg]=useState("");
 return <section className="panel space-y-3"><h2 className="text-lg font-semibold">Financial reconciliation</h2>
 <p className="muted text-sm">Compares successful ticket sales with verified collection ledger entries. A variance is a finding to investigate, not an automatic balance adjustment.</p>
 <form action={f=>start(async()=>{const r=await reconciliationAction(f);setMsg(r.message);})} className="grid gap-3 md:grid-cols-3">
 <input name="start" type="datetime-local" required className="field"/><input name="end" type="datetime-local" required className="field"/>
 <button disabled={busy} className="gold-button">Run reconciliation</button></form>{msg&&<p role="status" className="text-sm">{msg}</p>}</section>;
}
