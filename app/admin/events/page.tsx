import Link from "next/link";
import PageTitle from "@/components/PageTitle";
import { createClient } from "@/lib/supabase/server";
import EventCreateForm from "./event-create-form";

export const dynamic = "force-dynamic";

export default async function EventsPage() {
  const supabase = await createClient();
  const { data: events, error } = await supabase
    .from("gr_events")
    .select("id,title,venue,starts_at,status,created_at")
    .order("created_at", { ascending: false })
    .limit(200);
  const { data: organisers, error: organiserError } = await supabase
    .from("organiser_profiles")
    .select("id,full_name,email")
    .eq("active", true)
    .order("full_name");

  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <PageTitle title="Events" description="Create approved events for active organisers and review submitted proposals." />
      <div className="flex flex-wrap gap-2"><Link href="/admin/events/proposals" className="gold-button">Review organiser proposals</Link><Link href="/admin/events/workflows" className="btn-outline">Suspension / cancellation</Link></div>
    </div>
    {organiserError && <p role="alert" className="text-red-400 text-sm">{organiserError.message}</p>}
    {organisers?.length ? <EventCreateForm organisers={organisers}/> : !organiserError && <p className="panel muted">Approve an organiser application before creating an assigned event.</p>}
    {error && <p role="alert" className="text-red-400 text-sm">{error.message}</p>}
    <div className="panel overflow-x-auto">
      <table><thead><tr><th>Event</th><th>Venue</th><th>Date</th><th>Status</th></tr></thead>
        <tbody>{!events?.length ? <tr><td colSpan={4} className="muted">No events found.</td></tr> :
          events.map((event) => <tr key={event.id}>
            <td className="font-medium">{event.title}</td><td>{event.venue || "—"}</td>
            <td>{new Date(event.starts_at).toLocaleString()}</td><td><span className="text-gold">{event.status}</span></td>
          </tr>)}
        </tbody>
      </table>
    </div>
    <p className="muted text-xs">Event status changes must use the audited workflow forms. This page intentionally has no direct database status-edit controls.</p>
  </div>;
}
