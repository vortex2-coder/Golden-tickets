import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";
export async function POST(request:Request) {
 const supabase=await createClient();
 const {error}=await supabase.auth.signOut();
 if(error)return NextResponse.json({error:"Unable to sign out."},{status:503});
 return NextResponse.redirect(new URL("/admin/login",request.url),{status:303});
}
