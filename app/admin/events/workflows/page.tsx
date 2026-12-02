import PageTitle from "@/components/PageTitle";
import { createClient } from "@/lib/supabase/server";
import EventStatusControls from "./status-controls";

export const dynamic = "force-dynamic";
export default async function EventWorkflowsPage() {
  const supabase=await createClient();
  const {data,error}=await supabase.from("gr_events").select("id,title,status").order("created_at",{ascending:false}).limit(200);
  return <div className="space-y-5">
    <PageTitle title="Event status controls" description="Manage suspension, restoration and cancellation using mandatory confirmation and audit logging."/>
    {error&&<p role="alert" className="text-red-400 text-sm">{error.message}</p>}
    <EventStatusControls events={data??[]}/>
  </div>;
}
