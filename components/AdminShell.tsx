"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Bell, CalendarDays, CircleDollarSign, Cog, LayoutDashboard, ShieldCheck, Users, UserRoundCog } from "lucide-react";
import SignOutButton from "./SignOutButton";

const nav = [
  { href:"/admin", label:"Dashboard", icon:LayoutDashboard, permission:"dashboard.read" },
  { href:"/admin/events", label:"Events", icon:CalendarDays, permission:"events.read" },
  { href:"/admin/organisers", label:"Organisers", icon:UserRoundCog, permission:"organisers.read" },
  { href:"/admin/customers", label:"Customers", icon:Users, permission:"customers.read" },
  { href:"/admin/funds", label:"Funds", icon:CircleDollarSign, permission:"funds.read" },
  { href:"/admin/admin-managers", label:"Admin Managers", icon:ShieldCheck, permission:"admins.manage" },
  { href:"/admin/settings", label:"Settings", icon:Cog, permission:"settings.manage" }
];
export default function AdminShell({children, title, role, fullName}:{children:React.ReactNode;title:string;role:string;fullName:string}) {
 const path=usePathname();
 const [unreadCount,setUnreadCount]=useState(0);
 const [visibleNav,setVisibleNav]=useState<string[]>([]);
 const [navigationError,setNavigationError]=useState("");
 useEffect(()=>{
  const db=createClient();
  let channel: ReturnType<typeof db.channel> | undefined;
  let active=true;
  void (async()=>{
   try {
    const {data:{user},error:authError}=await db.auth.getUser();
    if(authError)throw authError;
    if(!user||!active)return;
    const results=await Promise.all(nav.map(async item=>{
     const {data,error}=await db.rpc("gr_has_permission",{p_permission:item.permission});
     if(error)throw error;
     return data?item.href:null;
    }));
    if(!active)return;
    setVisibleNav(results.filter((href):href is string=>Boolean(href)));
    const refresh=async()=>{
     const {count,error}=await db.from("gr_notifications").select("id",{count:"exact",head:true}).is("read_at",null);
     if(error)throw error;
     if(active)setUnreadCount(count??0);
    };
    await refresh();
    channel=db.channel(`admin-notifications-${user.id}`)
     .on("postgres_changes",{event:"*",schema:"public",table:"gr_notifications",filter:`recipient_user_id=eq.${user.id}`},()=>{void refresh().catch(error=>{if(active)setNavigationError(error.message)})})
     .subscribe();
   } catch(error) {
    if(active)setNavigationError(error instanceof Error?error.message:"Could not load administrator permissions.");
   }
  })();
  return ()=>{active=false;if(channel)void db.removeChannel(channel);};
 },[]);
 return <div className="min-h-screen md:flex">
  <aside className="w-full md:w-[245px] md:min-h-screen bg-black border-r border-[#242424] p-4 flex md:flex-col gap-3">
   <Link href="/admin" className="flex items-center gap-3 px-2 py-4 mb-3"><Image src="/goldenreward-brand.png" alt="GoldenReward official logo" width={260} height={70} priority className="h-auto w-full max-w-[220px] object-contain object-left" /></Link>
   <nav className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-1 gap-1">{nav.filter(item=>visibleNav.includes(item.href)).map(item=>{const Icon=item.icon;const active=path===item.href || (item.href!=="/admin"&&path.startsWith(item.href));return <Link key={item.href} href={item.href} className={`flex items-center gap-3 rounded-lg px-3 py-3 text-sm ${active?"gold-gradient text-black font-bold":"text-gray-300 hover:bg-[#191919]"}`}><Icon size={18}/>{item.label}</Link>})}</nav>
   <div className="hidden md:block mt-auto border-t border-[#242424] pt-4 text-xs text-gray-500">GoldenReward Administration</div>
  </aside>
  <main className="min-w-0 flex-1">
   <header className="h-[74px] border-b border-[#242424] flex items-center justify-between px-5 md:px-8"><div><p className="text-xs text-gray-500">GOLDENREWARD / ADMIN</p><h1 className="font-semibold text-lg">{title}</h1></div><div className="flex items-center gap-4"><Link href="/admin/notifications" aria-label={`Notifications, ${unreadCount} unread`} className="relative text-gray-300"><Bell size={20}/>{unreadCount>0&&<span className="absolute -right-2 -top-2 rounded-full bg-red-600 text-white text-[9px] px-1">{unreadCount>99?"99+":unreadCount}</span>}</Link><span className="hidden sm:block text-xs text-gray-400">{fullName} · {role.replaceAll("_"," ")}</span><SignOutButton/></div></header>
   <div className="p-5 md:p-8 max-w-[1600px] mx-auto">{navigationError&&<p role="alert" className="panel mb-4 text-sm text-red-300">Administrator navigation is unavailable: {navigationError}</p>}{children}</div>
  </main>
 </div>;
}
