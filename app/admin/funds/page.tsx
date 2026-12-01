"use client";

import { Suspense, useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import PageTitle from "@/components/PageTitle";
import { createClient } from "@/lib/supabase/client";
import { commissionSummaryAction } from "./commission-action";

const tabs = ["overview", "payouts", "commissions", "live-balance"] as const;
type Tab = typeof tabs[number];
type PayoutRow = { id: string; amount: number; status: string; created_at: string; currency: string };
type CommissionRow = Record<string, unknown>;
type Totals = { collection_total: number; commission_total: number; payout_count: number };

function FundsContent() {
  const params = useSearchParams();
  const initialTab = params.get("tab");
  const [tab, setTab] = useState<Tab>(tabs.includes(initialTab as Tab) ? initialTab as Tab : "overview");
  const [totals, setTotals] = useState<Totals>({ collection_total: 0, commission_total: 0, payout_count: 0 });
  const [payouts, setPayouts] = useState<PayoutRow[]>([]);
  const [summary, setSummary] = useState<CommissionRow[]>([]);
  const [summaryMessage, setSummaryMessage] = useState("");
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [busy, startTransition] = useTransition();

  useEffect(() => {
    const db = createClient();
    void Promise.all([
      db.rpc("gr_financial_totals"),
      db.from("gr_payout_requests").select("id,amount,status,created_at,currency").order("created_at", { ascending: false }).limit(200),
    ]).then(([totalsResult, payoutResult]) => {
      if (totalsResult.error || payoutResult.error) {
        setError(totalsResult.error?.message ?? payoutResult.error?.message ?? "Unable to load financial records.");
        setLoaded(true);
        return;
      }
      const row = Array.isArray(totalsResult.data) ? totalsResult.data[0] : null;
      if (row) setTotals({
        collection_total: Number(row.collection_total ?? 0),
        commission_total: Number(row.commission_total ?? 0),
        payout_count: Number(row.payout_count ?? 0),
      });
      setPayouts(payoutResult.data ?? []);
      setLoaded(true);
    }).catch((caught: unknown) => {
      setError(caught instanceof Error ? caught.message : "Unable to load financial records.");
      setLoaded(true);
    });
  }, []);

  const money = (amount: number) => new Intl.NumberFormat("en-KE", { style: "currency", currency: "KES", maximumFractionDigits: 0 }).format(amount);

  function calculate(form: FormData) {
    setSummaryMessage("");
    startTransition(async () => {
      const result = await commissionSummaryAction(form);
      if (!result.ok) {
        setSummaryMessage(result.message);
        setSummary([]);
        return;
      }
      setSummary(result.rows);
      setSummaryMessage("Commission summary calculated from paid orders for the selected period.");
    });
  }

  return <>
    <PageTitle title="Funds" description="Financial information is derived from existing order and verified-ledger records only." />
    <div className="mb-5 flex flex-wrap gap-2">{tabs.map((item) => <Link key={item} href={`/admin/funds?tab=${item}`} onClick={() => setTab(item)} className={`rounded-lg px-4 py-2 text-sm capitalize ${tab === item ? "gold-gradient text-black font-bold" : "panel text-gray-300"}`}>{item.replace("-", " ")}</Link>)}</div>
    {error && <p role="alert" className="mb-4 text-sm text-red-400">{error}</p>}
    {!loaded && <p role="status" className="muted text-sm">Loading financial records…</p>}
    {loaded && !error && tab === "overview" && <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <FundCard label="Verified collections" value={money(totals.collection_total)} />
      <FundCard label="Payout requests awaiting review" value={String(totals.payout_count)} />
    </div>}
    {loaded && !error && tab === "payouts" && <div className="space-y-4">
      <div className="panel overflow-x-auto"><table><thead><tr><th>Request ID</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead><tbody>{payouts.length ? payouts.map((payout) => <tr key={payout.id}><td>{payout.id.slice(0, 8)}…</td><td>{money(Number(payout.amount))}</td><td>{payout.status}</td><td>{new Date(payout.created_at).toLocaleString()}</td></tr>) : <tr><td colSpan={4} className="muted">No payout requests.</td></tr>}</tbody></table></div>
      <Link className="btn-outline inline-block" href="/admin/funds/operations">Open payout review & reconciliation</Link>
      <p className="muted text-sm">Review approval does not mark a payout as transferred. Settlement remains disabled until provider verification exists.</p>
    </div>}
    {loaded && !error && tab === "commissions" && <div className="panel space-y-4 p-5">
      <div><h2 className="font-semibold">Commission summary by event</h2><p className="muted mt-2 text-sm">Calculations use paid order items and the effective-dated commission rule. No rate is assumed when none is configured.</p></div>
      <form action={calculate} className="grid gap-3 md:grid-cols-3"><label className="text-sm">From<input name="start" type="datetime-local" required className="field mt-1" /></label><label className="text-sm">To<input name="end" type="datetime-local" required className="field mt-1" /></label><button className="gold-button self-end" disabled={busy}>{busy ? "Calculating…" : "Calculate summary"}</button></form>
      {summaryMessage && <p role="status" className="text-sm">{summaryMessage}</p>}
      {summary.length > 0 && <div className="overflow-x-auto"><table className="data-table"><thead><tr><th>Event</th><th>Confirmed collections</th><th>Commission rate</th><th>Commission</th><th>Organiser share</th></tr></thead><tbody>{summary.map((row, index) => <tr key={`${String(row.event_id)}-${index}`}><td>{String(row.event_title ?? "—")}</td><td>{money(Number(row.confirmed_collections ?? 0))}</td><td>{(Number(row.commission_rate ?? 0) * 100).toFixed(2)}%</td><td>{money(Number(row.commission_amount ?? 0))}</td><td>{money(Number(row.organiser_share ?? 0))}</td></tr>)}</tbody></table></div>}
      <p className="muted text-xs">Verified commission ledger total: {money(totals.commission_total)}. A calculation is a report, not a financial ledger posting.</p>
    </div>}
    {loaded && !error && tab === "live-balance" && <div className="panel p-5"><h2 className="font-semibold">Live balance availability</h2><p className="muted mt-2 text-sm">Live balance and withdrawal controls remain inactive until a payment provider and settlement reconciliation process are integrated.</p><p className="mt-4 text-2xl text-gold">{money(totals.collection_total)}</p><p className="muted mt-2 text-xs">Verified collection ledger total only; this is not a bank or wallet balance.</p></div>}
  </>;
}

function FundCard({ label, value }: { label: string; value: string }) {
  return <div className="panel p-5"><p className="muted text-sm">{label}</p><p className="mt-3 text-2xl font-bold">{value}</p></div>;
}

export default function Funds() {
  return <Suspense fallback={<p className="muted">Loading funds…</p>}><FundsContent /></Suspense>;
}
