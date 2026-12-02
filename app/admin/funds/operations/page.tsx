import { createClient } from "@/lib/supabase/server";
import PageTitle from "@/components/PageTitle";
import { PayoutControls } from "./payout-controls";
import { ReconciliationPanel } from "./reconciliation-panel";

export const dynamic = "force-dynamic";
export default async function FinancialOperationsPage() {
 const supabase=await createClient();
 const [{data:payouts},{data:ledger}] = await Promise.all([
  supabase.from("gr_payout_requests").select("id,amount,currency,status,created_at,provider_reference,decision_reason,event_id,organiser_id").order("created_at",{ascending:false}).limit(100),
  supabase.from("gr_financial_ledger").select("id,entry_type,amount,currency,entry_status,provider_reference,created_at").order("created_at",{ascending:false}).limit(100)
 ]);
 return <div className="space-y-6"><PageTitle title="Payout processing & reconciliation" description="Review payout requests; record settlement only after independent provider verification."/>
 <PayoutControls payouts={payouts??[]}/>
 <ReconciliationPanel/>
 <section className="panel"><h2 className="mb-3 text-lg font-semibold">Recent ledger entries</h2><div className="overflow-x-auto"><table className="data-table"><thead><tr><th>Type</th><th>Amount</th><th>Status</th><th>Reference</th><th>Date</th></tr></thead><tbody>{(ledger??[]).map(x=><tr key={x.id}><td>{x.entry_type}</td><td>{x.currency} {Number(x.amount).toLocaleString()}</td><td>{x.entry_status}</td><td>{x.provider_reference??"—"}</td><td>{new Date(x.created_at).toLocaleString()}</td></tr>)}</tbody></table></div></section>
 </div>;
}
