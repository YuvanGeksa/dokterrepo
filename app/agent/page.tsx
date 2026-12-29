"use client";
import { useEffect, useState } from "react";
import { ChangeReview, type Proposal } from "@/components/change-review";

type Repo = { name: string; branch: string };
type Branch = { name: string; sha: string };
const field = "focus-ring w-full rounded-xl border border-white/10 bg-[#141a2a] px-4 py-3 text-sm";

async function post(url: string, body: object) {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Request failed");
  return res;
}

export default function AgentPage() {
  const [repos, setRepos] = useState<Repo[]>([]); const [repo, setRepo] = useState("");
  const [branches, setBranches] = useState<Branch[]>([]); const [branch, setBranch] = useState("");
  const [models, setModels] = useState<string[]>([]); const [model, setModel] = useState("auto");
  const [instruction, setInstruction] = useState(""); const [steps, setSteps] = useState<string[]>([]);
  const [answer, setAnswer] = useState(""); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const [proposal, setProposal] = useState<Proposal>();
  const report = (e: unknown) => setError(e instanceof Error ? e.message : "Request failed");

  useEffect(() => {
    post("/api/github", { op: "repos" }).then((r) => r.json()).then((d) => setRepos(d.repos)).catch(report);
    post("/api/ai", { action: "models" }).then((r) => r.json()).then((d) => setModels(d.models)).catch(report);
  }, []);
  useEffect(() => {
    setBranches([]); setBranch("");
    if (!repo) return;
    let stale = false;
    post("/api/github", { op: "branches", repo }).then((r) => r.json()).then((d: { branches: Branch[] }) => {
      if (stale) return;
      setBranches(d.branches);
      setBranch((d.branches.find((b) => b.name === repos.find((r) => r.name === repo)?.branch) ?? d.branches[0])?.name ?? "");
    }).catch(report);
    return () => { stale = true; };
  }, [repo, repos]);

  async function run() {
    const head = branches.find((b) => b.name === branch);
    if (!head) return;
    setBusy(true); setSteps([]); setAnswer(""); setProposal(undefined); setError("");
    try {
      const reader = (await post("/api/agent", { model, repo, branch, sha: head.sha, instruction })).body!.getReader();
      const decoder = new TextDecoder();
      let buffer = "", finished = false;
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        const lines = (buffer + decoder.decode(value, { stream: true })).split("\n");
        buffer = lines.pop()!;
        for (const line of lines) {
          const event = JSON.parse(line);
          if (event.type === "step") setSteps((s) => [...s, event.text]);
          else if (event.type === "changes") { const data = JSON.parse(event.text); setProposal({ proposalId: data.proposalId, repo, branch, changes: data.changes }); }
          else { finished = true; (event.type === "answer" ? setAnswer : setError)(event.text); }
        }
      }
      if (!finished) setError("The connection ended before the agent finished.");
    } catch (e) { report(e); }
    finally { setBusy(false); }
  }

  return <div className="max-w-3xl space-y-4">
    <div><h1 className="page-title">AI Agent</h1><p className="mt-2 text-sm muted">Reads your repository and answers with file evidence. It writes nothing without your approval.</p></div>
    <section className="glass-panel space-y-3 rounded-[26px] p-5">
      <select aria-label="Repository" value={repo} disabled={busy} onChange={(e) => setRepo(e.target.value)} className={field}>
        <option value="">Choose a repository</option>{repos.map((r) => <option key={r.name}>{r.name}</option>)}
      </select>
      <select aria-label="Branch" value={branch} disabled={busy || !branches.length} onChange={(e) => setBranch(e.target.value)} className={field}>
        {branches.map((b) => <option key={b.name}>{b.name}</option>)}
      </select>
      <select aria-label="Model" value={model} disabled={busy} onChange={(e) => setModel(e.target.value)} className={field}>
        <option value="auto">Automatic (Gemini Flash first)</option>{models.map((m) => <option key={m}>{m}</option>)}
      </select>
      <textarea aria-label="Task" rows={4} maxLength={8000} value={instruction} onChange={(e) => setInstruction(e.target.value)} placeholder="Explain how login works in this repository" className={field} />
      <button onClick={run} disabled={busy || !branch || !instruction.trim()} className="secondary-button disabled:opacity-40">{busy ? "Working…" : "Run agent"}</button>
      {error && <p role="alert" className="text-xs text-red-200">{error}</p>}
    </section>
    {steps.length > 0 && <section className="glass-panel rounded-[26px] p-5"><h2 className="text-sm font-semibold">Steps</h2><ol className="mt-2 space-y-1">{steps.map((s, i) => <li key={i} className="break-all text-xs muted">{s}</li>)}</ol></section>}
    {answer && <section className="glass-panel rounded-[26px] p-5"><p className="whitespace-pre-wrap break-words text-sm leading-6">{answer}</p></section>}
    {proposal && <ChangeReview {...proposal} />}
  </div>;
}
