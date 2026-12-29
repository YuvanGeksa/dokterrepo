"use client";
import { useState } from "react";

export type Change = { path: string; before: string | null; after: string | null };
export type Proposal = { proposalId: string; repo: string; branch: string; changes: Change[] };
type Line = { t: "+" | "-" | " "; s: string };

function diff(a: string | null, b: string | null): Line[] {
  const x = a ? a.split("\n") : [], y = b ? b.split("\n") : [];
  if (x.length * y.length > 25_000_000) return y.map((s) => ({ t: "+", s }));
  const table = Array.from({ length: x.length + 1 }, () => new Uint16Array(y.length + 1));
  for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--)
    table[i][j] = x[i] === y[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
  const all: Line[] = [];
  for (let i = 0, j = 0; i < x.length || j < y.length;) {
    if (i < x.length && j < y.length && x[i] === y[j]) { all.push({ t: " ", s: x[i] }); i++; j++; }
    else if (j < y.length && (i === x.length || table[i][j + 1] > table[i + 1][j])) all.push({ t: "+", s: y[j++] });
    else all.push({ t: "-", s: x[i++] });
  }
  const out: Line[] = [];
  all.forEach((line, k) => {
    if (all.slice(Math.max(0, k - 3), k + 4).some((l) => l.t !== " ")) out.push(line);
    else if (out.at(-1)?.s !== "⋯") out.push({ t: " ", s: "⋯" });
  });
  return out;
}

export function ChangeReview({ proposalId, repo, branch, sha, changes }: Proposal) {
  const [title, setTitle] = useState("Changes proposed by Dokter Repo");
  const [approved, setApproved] = useState(false);
  const [receipt, setReceipt] = useState<string>();
  const [done, setDone] = useState<{ branch?: string; commit?: string; url?: string; warning?: string }>({});
  const [busy, setBusy] = useState(false);
  const [commitAttempted, setCommitAttempted] = useState(false);
  const [prAttempted, setPrAttempted] = useState(false);
  const [error, setError] = useState("");

  async function request(body: object) {
    const res = await fetch("/api/agent/apply", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Request failed");
    return data;
  }

  async function approveAndCommit() {
    setBusy(true); setError("");
    try {
      // This handler only runs after the user checks the explicit approval box and presses the button.
      let activeReceipt = receipt;
      if (!activeReceipt) {
        const approval = await request({ action: "approve", proposalId });
        activeReceipt = approval.receipt;
        setReceipt(activeReceipt);
      }
      setCommitAttempted(true);
      const result = await request({ action: "commit", proposalId, receipt: activeReceipt, title });
      setDone((d) => ({ ...d, ...result }));
    } catch (e) { setError(e instanceof Error ? e.message : "Request failed"); }
    finally { setBusy(false); }
  }

  async function openPullRequest() {
    setBusy(true); setError(""); setPrAttempted(true);
    try {
      const result = await request({ action: "pr", proposalId, title, base: branch });
      setDone((d) => ({ ...d, ...result }));
    } catch (e) { setError(e instanceof Error ? e.message : "Request failed"); }
    finally { setBusy(false); }
  }

  return <section className="glass-panel space-y-3 rounded-[26px] p-5">
    <h2 className="text-sm font-semibold">Proposed changes: {changes.length} {changes.length === 1 ? "file" : "files"}</h2>
    <p className="break-all text-xs muted">{repo}, from {branch}</p>
    {changes.map((c) => {
      const lines = diff(c.before, c.after);
      return <details key={c.path} open={changes.length === 1}>
        <summary className="break-all py-2 text-xs">{c.path} ({c.before === null ? "new" : c.after === null ? "deleted" : "modified"}, +{lines.filter((l) => l.t === "+").length} −{lines.filter((l) => l.t === "-").length})</summary>
        <pre className="max-h-[50vh] overflow-auto rounded-xl bg-[#0d1220] p-3 text-xs leading-5">{lines.map((l, i) => <div key={i} className={l.t === "+" ? "bg-emerald-500/15" : l.t === "-" ? "bg-red-500/15" : ""}>{l.t} {l.s}</div>)}</pre>
      </details>;
    })}
    {!done.branch ? <>
      <input aria-label="Commit message" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} className="focus-ring w-full rounded-xl border border-white/10 bg-[#141a2a] px-4 py-3 text-sm" />
      <label className="flex items-start gap-2 text-xs"><input type="checkbox" checked={approved} onChange={(e) => setApproved(e.target.checked)} /> I reviewed every file and approve writing these changes to a new branch.</label>
      <button disabled={!approved || busy || !!receipt || title.trim().length < 3} onClick={approveAndCommit} className="secondary-button disabled:opacity-40">{busy ? "Approving and committing…" : receipt ? "Approval issued — verify before retrying" : "Approve and commit to new branch"}</button>
      {commitAttempted && error && <p role="status" className="text-xs text-amber-100">This approval may already have been consumed. Do not replay it. Check GitHub for a new dokter-repo branch; if no matching commit exists, run the agent again to create a fresh proposal.</p>}
    </> : <>
      <p className="break-all text-xs">Committed {done.commit?.slice(0, 7)} to {done.branch}.</p>
      {done.url ? <a href={done.url} target="_blank" rel="noreferrer" className="text-sm underline">View pull request</a>
        : done.warning ? <p className="text-xs muted">Pull request status needs manual verification; this proposal cannot be replayed.</p>
        : prAttempted ? <p role="status" className="text-xs text-amber-100">{busy ? "Submitting pull request…" : "The PR request may have been accepted. Check GitHub before taking another action; this proposal will not submit a duplicate request."}</p>
        : <button disabled={busy} onClick={openPullRequest} className="secondary-button disabled:opacity-40">{busy ? "Opening…" : "Open pull request"}</button>}
      {done.warning && <p role="status" className="text-xs text-amber-100">{done.warning}</p>}
      <p className="text-xs muted">Build checks are not verified here. See them on the pull request.</p>
    </>}
    {error && <p role="alert" className="text-xs text-red-200">{error}</p>}
  </section>;
}
