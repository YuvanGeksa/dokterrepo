import { Activity, Clock3 } from "lucide-react";

export default function ActivityPage() {
  return <div className="space-y-6"><div><p className="eyebrow">WORKSPACE LOG</p><h1 className="page-title mt-2">Activity</h1><p className="mt-2 text-sm muted">A transparent history of agent tasks and repository operations.</p></div><section className="glass-panel rounded-[26px] p-8 text-center sm:p-12"><Activity size={27} className="mx-auto text-indigo-200"/><h2 className="mt-4 text-lg font-semibold">No activity yet</h2><p className="mt-2 text-sm muted">Events will appear here after GitHub and agent integrations are connected.</p></section><p className="flex items-center gap-2 text-xs muted"><Clock3 size={14}/> Task history persistence is planned as part of the Supabase data layer.</p></div>;
}

