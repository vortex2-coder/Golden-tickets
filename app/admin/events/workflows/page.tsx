import { createClient } from "@/lib/supabase/server";
import PageTitle from "@/components/PageTitle";
import { WorkflowForms } from "./workflow-forms";

export const dynamic = "force-dynamic";

export default async function EventWorkflowsPage() {
  const supabase = await createClient();
  const [eventResult, organiserResult, reviewResult] = await Promise.all([
    supabase.from("events").select("id,title,status,organiser_id,starts_at").order("created_at", { ascending: false }).limit(100),
    supabase.from("gr_organisers").select("id,full_name,email,status").eq("status", "active").order("full_name"),
    supabase.from("gr_event_assignment_reviews").select("id,event_id,organiser_id,decision,created_at").eq("decision", "pending").order("created_at"),
  ]);
  if (eventResult.error) throw new Error(`Unable to load events: ${eventResult.error.message}`);
  if (organiserResult.error) throw new Error(`Unable to load organisers: ${organiserResult.error.message}`);
  if (reviewResult.error) throw new Error(`Unable to load assignment reviews: ${reviewResult.error.message}`);
  return <div className="space-y-6">
    <PageTitle title="Event workflows" description="Assign events, review organiser responses, and control suspension or cancellation." />
    <WorkflowForms events={eventResult.data ?? []} organisers={organiserResult.data ?? []} reviews={reviewResult.data ?? []} />
  </div>;
}
