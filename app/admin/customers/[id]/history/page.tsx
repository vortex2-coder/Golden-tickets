import { getCustomerPurchaseHistory } from "@/lib/admin-workflows";
import PageTitle from "@/components/PageTitle";
export const dynamic="force-dynamic";
export default async function CustomerHistoryPage({params}:{params:Promise<{id:string}>}){
 const {id}=await params; let rows:Awaited<ReturnType<typeof getCustomerPurchaseHistory>>=[];
 let error="";
 try{rows=await getCustomerPurchaseHistory(id);}catch(e){error=e instanceof Error?e.message:"Unable to load history.";}
 return <div className="space-y-5"><PageTitle title="Customer purchase & ticket history" description="Read-only purchase records and ticket snapshots."/>
 {error&&<p className="rounded border border-red-500/40 p-3 text-sm">{error}</p>}
 <div className="panel overflow-x-auto"><table className="data-table"><thead><tr><th>Event</th><th>Purchase date</th><th>Amount</th><th>Quantity</th><th>Payment</th><th>Reference</th><th>Ticket reference</th><th>Ticket status</th><th>Category</th></tr></thead><tbody>
 {rows.map((r,i)=><tr key={`${String(r.sale_id)}-${String(r.ticket_id??i)}`}><td>{String(r.event_title??"—")}</td><td>{r.purchased_at?new Date(String(r.purchased_at)).toLocaleString():"—"}</td><td>{String(r.currency??"KES")} {Number(r.paid_amount??0).toLocaleString()}</td><td>{String(r.quantity??"—")}</td><td>{String(r.payment_status??"—")}</td><td>{String(r.payment_reference??"—")}</td><td>{String(r.ticket_code??"—")}</td><td>{String(r.ticket_status??"—")}</td><td>{String(r.ticket_category??"—")}</td></tr>)}
 {rows.length===0&&<tr><td colSpan={9}>No purchase or ticket records found.</td></tr>}</tbody></table></div></div>;
}
