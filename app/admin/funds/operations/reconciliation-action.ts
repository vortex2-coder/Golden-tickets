"use server";
import { runFinancialReconciliation } from "@/lib/admin-workflows";
const v=(f:FormData,k:string)=>String(f.get(k)??"").trim();
export async function reconciliationAction(f:FormData){
 try{const start=new Date(v(f,"start")).toISOString();const end=new Date(v(f,"end")).toISOString();const id=await runFinancialReconciliation(start,end);return{ok:true,message:`Reconciliation completed. Run ID: ${id}`};}
 catch(e){return{ok:false,message:e instanceof Error?e.message:"Reconciliation failed."};}
}
