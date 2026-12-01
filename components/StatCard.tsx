import type { LucideIcon } from "lucide-react";
export default function StatCard({label,value,icon:Icon}:{label:string;value:string;icon:LucideIcon}) {
 return <div className="panel p-4"><div className="flex justify-between items-start"><span className="muted text-xs">{label}</span><Icon className="text-gold" size={21}/></div><p className="text-2xl font-bold mt-3">{value}</p></div>;
}
