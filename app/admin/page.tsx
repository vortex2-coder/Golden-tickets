import { createClient } from "@/lib/supabase/server";
import PageTitle from "@/components/PageTitle";
import StatCard from "@/components/StatCard";
import { CalendarDays, Users, Ticket, CircleDollarSign, Clock3 } from "lucide-react";

export default async function Dashboard() {
 const db=await createClient();
 const [events,organisers,customers,tickets,payouts,ledger]=await Promise.all([
  db.from("gr_events").select("id,status",{count:"exact",head:true}),
  db.from("gr_organisers").select("id",{count:"exact",head:true}),
  db.from("gr_customers").select("id",{count:"exact",head:true}),
  db.from("gr_ticket_sales").select("id",{count:"exact",head:true}).eq("payment_status","successful"),
  db.from("gr_payout_requests").select("id",{count:"exact",head:true}).in("status",["requested","approved","on_hold"]),
  db.from("gr_financial_ledger").select("amount").eq("entry_status","verified").eq("entry_type","collection")
 ]);
 const sum=(ledger.data||[]).reduce((a,r)=>a+Number(r.amount||0),0);
 const fmt=(n:number)=>new Intl.NumberFormat("en-KE",{style:"currency",currency:"KES",maximumFractionDigits:0}).format(n);
 const cards=[
  ["Total Events",String(events.count??0),CalendarDays],["Total Organisers",String(organisers.count??0),Users],
  ["Total Customers",String(customers.count??0),Users],["Successful Tickets",String(tickets.count??0),Ticket],
  ["Verified Collections",fmt(sum),CircleDollarSign],["Pending Payout Requests",String(payouts.count??0),Clock3]
 ] as const;
 return <><PageTitle title="Welcome Back, Super Admin" description="Here's what's happening on your platform today."/>
  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">{cards.map(([label,value,icon])=><StatCard key={label} label={label} value={value} icon={icon}/>)}</div>
  <div className="grid xl:grid-cols-2 gap-5 mt-6">
   <section className="panel p-5"><h3 className="font-semibold mb-3">Event status overview</h3><div className="space-y-3">{["draft","pending_organiser","approved","published","suspended","cancelled"].map(asyncStatus=><StatusRow key={asyncStatus} status={asyncStatus} />)}</div></section>
   <section className="panel p-5"><h3 className="font-semibold mb-3">Financial integrity</h3><p className="muted text-sm leading-6">Collections shown here are summed from verified ledger entries only. Pending payments and unverified settlements are excluded. Payout requests are not counted as completed payouts.</p><div className="mt-4 border-t border-[#303030] pt-4"><p className="text-xs muted">Verified collection ledger total</p><p className="text-2xl font-bold text-gold mt-1">{fmt(sum)}</p></div></section>
  </div>
  <section className="panel p-5 mt-5"><h3 className="font-semibold mb-2">Recent audit activity</h3><AuditFeed/></section>
 </>;
}
async function StatusRow({status}:{status:string}) {
 const db=await createClient();const {count}=await db.from("gr_events").select("id",{count:"exact",head:true}).eq("status",status);
 return <div className="flex justify-between text-sm"><span className="capitalize text-gray-300">{status.replaceAll("_"," ")}</span><b>{count??0}</b></div>;
}
async function AuditFeed() {
 const db=await createClient();const {data,error}=await db.from("gr_audit_logs").select("action,entity_type,created_at,outcome").order("created_at",{ascending:false}).limit(8);
 if(error||!data?.length)return <p className="muted text-sm py-4">No audit activity recorded yet.</p>;
 return <div className="divide-y divide-[#292929]">{data.map((r,i)=><div key={i} className="py-3 flex justify-between gap-3 text-sm"><span>{r.action} · {r.entity_type}</span><span className="muted text-xs">{new Date(r.created_at).toLocaleString()}</span></div>)}</div>;
}
