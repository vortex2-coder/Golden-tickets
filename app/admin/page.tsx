import { createClient } from "@/lib/supabase/server";
import PageTitle from "@/components/PageTitle";
import StatCard from "@/components/StatCard";
import { CalendarDays, CircleDollarSign, Clock3, Ticket, Users } from "lucide-react";

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const { denied } = await searchParams;
  const db = await createClient();
  const permissionKeys = ["organisers.manage", "customers.read", "funds.read", "payouts.review", "audit.read"] as const;
  const permissionResults = await Promise.all(permissionKeys.map((permission) =>
    db.rpc("gr_has_permission", { required_permission: permission }),
  ));
  const permissionError = permissionResults.find((result) => result.error);
  if (permissionError?.error) throw new Error(`Unable to load dashboard permissions: ${permissionError.error.message}`);
  const allowed = Object.fromEntries(permissionKeys.map((permission, index) => [permission, permissionResults[index].data === true]));

  const [events, organisers, customers, payouts, totals, audit] = await Promise.all([
    db.from("events").select("id", { count: "exact", head: true }),
    allowed["organisers.manage"] ? db.from("gr_organisers").select("id", { count: "exact", head: true }) : null,
    allowed["customers.read"] ? db.from("gr_customer_directory").select("id", { count: "exact", head: true }) : null,
    allowed["payouts.review"] || allowed["funds.read"] ? db.from("gr_payout_requests").select("id", { count: "exact", head: true }).in("status", ["requested", "approved", "on_hold"]) : null,
    allowed["funds.read"] ? db.rpc("gr_financial_totals") : null,
    allowed["audit.read"] ? db.from("gr_audit_logs").select("action,entity_type,created_at,outcome").order("created_at", { ascending: false }).limit(8) : null,
  ]);
  const paidOrders = allowed["customers.read"]
    ? await db.from("orders").select("id", { count: "exact", head: true }).eq("payment_status", "paid")
    : allowed["funds.read"] ? await db.rpc("gr_paid_orders_count") : null;
  if (events.error) throw new Error(`Unable to load event totals: ${events.error.message}`);
  if (organisers?.error) throw new Error(`Unable to load organiser totals: ${organisers.error.message}`);
  if (customers?.error) throw new Error(`Unable to load customer totals: ${customers.error.message}`);
  if (paidOrders?.error) throw new Error(`Unable to load paid order totals: ${paidOrders.error.message}`);
  if (payouts?.error) throw new Error(`Unable to load payout totals: ${payouts.error.message}`);
  if (totals?.error) throw new Error(`Unable to load financial totals: ${totals.error.message}`);
  if (audit?.error) throw new Error(`Unable to load audit activity: ${audit.error.message}`);

  const financial = Array.isArray(totals?.data) ? totals.data[0] : null;
  const paidOrderCount = !paidOrders ? null : allowed["customers.read"]
    ? paidOrders.count ?? 0
    : Number(paidOrders.data ?? 0);
  const formatMoney = (value: number) => new Intl.NumberFormat("en-KE", { style: "currency", currency: "KES", maximumFractionDigits: 0 }).format(value);
  const cards = [
    ["Total Events", String(events.count ?? 0), CalendarDays],
    ...(organisers ? [["Total Organisers", String(organisers.count ?? 0), Users] as const] : []),
    ...(customers ? [["Total Customers", String(customers.count ?? 0), Users] as const] : []),
    ...(paidOrderCount !== null ? [["Paid Orders", String(paidOrderCount), Ticket] as const] : []),
    ...(totals ? [["Verified Collections", formatMoney(Number(financial?.collection_total ?? 0)), CircleDollarSign] as const] : []),
    ...(payouts ? [["Pending Payout Requests", String(payouts.count ?? 0), Clock3] as const] : []),
  ] as const;

  const statusNames = ["draft", "pending_organiser", "approved", "published", "suspended", "cancelled"];
  const statusCounts = await Promise.all(statusNames.map(async (status) => {
    const result = await db.from("events").select("id", { count: "exact", head: true }).eq("status", status);
    if (result.error) throw new Error(`Unable to load ${status} event count: ${result.error.message}`);
    return [status, result.count ?? 0] as const;
  }));
  const auditRows = audit?.data ?? [];

  return <>
    <PageTitle title="Welcome to GoldenReward Administration" description="Operational overview based on permission-scoped, existing platform records." />
    {denied && <p role="status" className="mb-5 rounded border border-amber-400/40 p-3 text-sm text-amber-200">Your account does not have permission to open that section.</p>}
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">{cards.map(([label, value, icon]) => <StatCard key={label} label={label} value={value} icon={icon} />)}</div>
    <div className="mt-6 grid gap-5 xl:grid-cols-2">
      <section className="panel p-5"><h2 className="mb-3 font-semibold">Event status overview</h2><div className="space-y-3">{statusCounts.map(([status, count]) => <div key={status} className="flex justify-between text-sm"><span className="capitalize text-gray-300">{status.replaceAll("_", " ")}</span><b>{count}</b></div>)}</div></section>
      {financial && <section className="panel p-5"><h2 className="mb-2 font-semibold">Financial integrity</h2><p className="muted text-sm leading-6">Only verified collection ledger entries are included. Pending payments and unverified settlements are excluded; payout approval is not settlement.</p><div className="mt-4 border-t border-[#303030] pt-4"><p className="text-xs muted">Verified collection ledger total</p><p className="mt-1 text-2xl font-bold text-gold">{formatMoney(Number(financial.collection_total ?? 0))}</p></div></section>}
    </div>
    {audit && <section className="panel mt-5 p-5"><h2 className="mb-2 font-semibold">Recent audit activity</h2>{auditRows.length ? <div className="divide-y divide-[#292929]">{auditRows.map((row, index) => <div key={`${row.created_at}-${index}`} className="flex justify-between gap-3 py-3 text-sm"><span>{row.action} · {row.entity_type}</span><span className="muted text-xs">{new Date(row.created_at).toLocaleString()}</span></div>)}</div> : <p className="muted py-4 text-sm">No audit activity recorded yet.</p>}</section>}
  </>;
}
