"use server";
import { revalidatePath } from "next/cache";
import { reviewPayout } from "@/lib/admin-workflows";
const v=(f:FormData,k:string)=>String(f.get(k)??"").trim();
const fail=(e:unknown)=>({ok:false,message:e instanceof Error?e.message:"Request failed."});
export async function payoutReviewAction(id:string,decision:"approved"|"rejected"|"on_hold",f:FormData){
 try{await reviewPayout({payoutId:id,decision,reason:v(f,"reason")});revalidatePath("/admin/funds/operations");return{ok:true,message:`Payout ${decision}.`};}catch(e){return fail(e);}
}
