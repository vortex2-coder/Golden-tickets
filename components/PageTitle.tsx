export default function PageTitle({title,description,action}:{title:string;description:string;action?:React.ReactNode}) {
 return <div className="flex flex-wrap items-end justify-between gap-4 mb-6"><div><h2 className="text-2xl font-bold">{title}</h2><p className="muted text-sm mt-1">{description}</p></div>{action}</div>;
}
