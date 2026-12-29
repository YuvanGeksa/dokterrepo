import { Activity, ArrowUpRight, Bot, GitBranch, GitPullRequest, ShieldCheck, Sparkles, TerminalSquare } from "lucide-react";
import Link from "next/link";

const stats = [
  { label: "Connected repositories", value: "—", detail: "Live metrics not wired yet", icon: GitBranch, tone: "blue" },
  { label: "Agent sessions", value: "—", detail: "Live metrics not wired yet", icon: Bot, tone: "violet" },
  { label: "Pull requests", value: "—", detail: "Live metrics not wired yet", icon: GitPullRequest, tone: "cyan" },
  { label: "Security status", value: "—", detail: "Repository scanning is not implemented yet", icon: ShieldCheck, tone: "green" },
];
const tasks: { title: string; repo: string; time: string; status: string; tone: string }[] = [];

export default function DashboardPage() {
  return (
    <div className="space-y-6 sm:space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">OVERVIEW</p>
          <h1 className="page-title mt-2">Your codebase, in focus.</h1>
          <p className="mt-2 max-w-xl text-sm muted">Understand your repositories, investigate issues, and review AI-prepared changes from one workspace.</p>
        </div>
        <Link href="/agent" className="primary-button"><Sparkles size={16} /> Open AI Agent <ArrowUpRight size={15} /></Link>
      </div>

      <section className="hero-surface specular relative overflow-hidden rounded-[28px] p-6 sm:p-8">
        <div className="hero-orb" />
        <div className="relative z-10 max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-indigo-200/15 bg-indigo-200/[.07] px-3 py-1.5 text-[10px] font-medium tracking-wide text-indigo-100/80"><span className="status-dot" /> YOUR AI REPOSITORY ENGINEER</span>
          <h2 className="mt-5 text-3xl font-semibold leading-[1.1] tracking-[-.05em] sm:text-[40px]">A better way to work<br className="hidden sm:block" /> with your repository.</h2>
          <p className="mt-3 max-w-lg text-sm leading-6 text-white/45">Bring your own AI provider. Connect GitHub. Let the agent investigate first—and ask before it changes anything.</p>
          <div className="mt-6 flex flex-wrap gap-2"><Link href="/repositories" className="primary-button">Connect a repository <ArrowUpRight size={14}/></Link><Link href="/settings" className="secondary-button">Configure AI provider</Link></div>
        </div>
        <div className="hero-floating-card"><div className="flex items-center gap-2 text-[10px] tracking-wider text-white/40"><span className="status-dot"/> AGENT STATUS</div><p className="mt-2 text-sm font-semibold">Workspace ready to configure</p><p className="mt-1 text-[10px] text-white/35">Connect GitHub and add a provider key to begin</p></div>
      </section>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((item) => <section key={item.label} className="glass-panel rounded-2xl p-4 sm:p-5"><div className="flex items-center justify-between"><span className="text-xs muted">{item.label}</span><item.icon size={17} className={`tone-${item.tone}`} /></div><p className="mt-4 text-3xl font-semibold tracking-tight">{item.value}</p><p className="mt-1 text-[10px] muted">{item.detail}</p></section>)}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.25fr_.85fr]">
        <section className="glass-panel rounded-[24px] p-5 sm:p-6">
          <div className="flex items-center justify-between"><div><h2 className="section-title">Recent activity</h2><p className="mt-1 text-xs muted">No tasks yet. Agent runs will appear here.</p></div><Link href="/activity" className="text-xs text-indigo-200/75 hover:text-white">View all <ArrowUpRight size={13} className="inline"/></Link></div>
          <div className="mt-5 space-y-3">{tasks.map((task) => <div key={task.title} className="activity-card"><div className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/[.06] text-indigo-100/75"><TerminalSquare size={17}/></div><div className="min-w-0 flex-1"><p className="truncate text-xs font-medium">{task.title}</p><p className="mt-1 truncate text-[10px] muted">{task.repo} · {task.time}</p></div><span className={`status-tag tag-${task.tone}`}>{task.status}</span></div>)}</div>
        </section>
        <section className="glass-panel rounded-[24px] p-5 sm:p-6">
          <div className="flex items-center gap-2"><Activity size={16} className="text-emerald-200"/><h2 className="section-title">Safe by design</h2></div>
          <p className="mt-3 text-sm leading-6 muted">The agent can inspect repository content, prepare a patch, and show a diff. Write operations stay behind explicit user approval.</p>
          <div className="mt-5 space-y-3 text-xs text-white/55"><p className="flex items-center gap-2"><ShieldCheck size={14} className="text-emerald-200"/> No silent writes to the default branch</p><p className="flex items-center gap-2"><GitBranch size={14} className="text-indigo-200"/> Work on a separate branch</p><p className="flex items-center gap-2"><Bot size={14} className="text-violet-200"/> Provider-neutral agent architecture</p></div>
        </section>
      </div>
    </div>
  );
}

