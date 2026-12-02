import PageTitle from "@/components/PageTitle";
import { createClient } from "@/lib/supabase/server";
import ProposalReview from "./proposal-review";
export const dynamic="force-dynamic";
type ProposalRow={
 id:string;title:string;description:string|null;venue:string;city:string;starts_at:string;
 organiser_profiles:{full_name:string;email:string}|{full_name:string;email:string}[]|null;
 organiser_proposed_ticket_categories:{name:string;price_minor:number;quantity_total:number}[]|null;
};
export default async function EventProposalsPage(){
 const db=await createClient();
 const {data,error}=await db.from("organiser_event_proposals").select("id,title,description,venue,city,starts_at,status,organiser_profiles(full_name,email),organiser_proposed_ticket_categories(name,price_minor,quantity_total)").is("event_id",null).in("status",["submitted","under_review","changes_requested","declined"]).order("created_at",{ascending:true}).limit(100);
 const proposals=((data||[]) as ProposalRow[]).map((r)=>{const o=Array.isArray(r.organiser_profiles)?r.organiser_profiles[0]:r.organiser_profiles;return {id:r.id,title:r.title,description:r.description,venue:r.venue,city:r.city,starts_at:r.starts_at,organiser_name:o?.full_name||"Organiser",organiser_email:o?.email||"",ticket_categories:r.organiser_proposed_ticket_categories||[]}});
 return <div className="space-y-5"><PageTitle title="Organiser event proposals" description="Review the original event proposal submitted by the organiser. Approving it releases the same event record for organiser publication."/>{error&&<p role="alert" className="text-red-400 text-sm">{error.message}</p>}<ProposalReview proposals={proposals}/></div>;
}
