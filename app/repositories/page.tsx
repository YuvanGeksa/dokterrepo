"use client";
import { useEffect, useRef, useState } from "react";

type Repo = { name: string; private: boolean; branch: string; description: string | null; language: string | null };
type Branch = { name: string; sha: string };
type Entry = { path: string; type: string; sha: string; size?: number };
type Commit = { sha: string; message: string; author?: string; date?: string };
const field = "focus-ring w-full rounded-xl border border-white/10 bg-[#141a2a] px-4 py-3 text-sm";
const row = "block w-full break-all rounded-lg px-3 py-2 text-left text-sm hover:bg-white/[.06]";

export default function RepositoriesPage() {
  const [account, setAccount] = useState<{ login: string; repos: Repo[]; installUrl: string | null; truncated: boolean }>();
  const [repo, setRepo] = useState(""); const [branches, setBranches] = useState<Branch[]>([]); const [sha, setSha] = useState("");
  const [tree, setTree] = useState<Entry[]>([]); const [dir, setDir] = useState(""); const [file, setFile] = useState<{ path: string; content: string }>();
  const [commits, setCommits] = useState<Commit[]>(); const [error, setError] = useState(""); const [busy, setBusy] = useState(true);
  const latest = useRef(0);
  const [notice, setNotice] = useState("");

  // Only the newest request may update the screen, so a slow reply can't show another repository's data.
  async function call<T>(body: object, done: (data: T) => void) {
    const id = ++latest.current;
    setBusy(true); setError("");
    try {
      const res = await fetch("/api/github", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Request failed");
      if (id === latest.current) done(data);
    } catch (e) { if (id === latest.current) setError(e instanceof Error ? e.message : "Request failed"); }
    finally { if (id === latest.current) setBusy(false); }
  }
  useEffect(() => { const code = new URLSearchParams(window.location.search).get("error"); if (code) setNotice(`GitHub connection failed (${code}). Check SETUP_GITHUB.md and try again.`); }, []);
  useEffect(() => { call<NonNullable<typeof account>>({ op: "repos" }, setAccount); }, []);

  function openRef(name: string, next: string) {
    setSha(next); setDir(""); setFile(undefined); setCommits(undefined); setTree([]);
    call<{ tree: Entry[]; truncated: boolean }>({ op: "tree", repo: name, sha: next }, (d) => { setTree(d.tree); if (d.truncated) setError("Large repository: the file list is incomplete."); });
  }
  function openRepo(name: string) {
    setRepo(name); setBranches([]); setTree([]); setSha(""); setFile(undefined); setCommits(undefined);
    if (name) call<{ branches: Branch[] }>({ op: "branches", repo: name }, (d) => {
      setBranches(d.branches);
      const start = d.branches.find((b) => b.name === account?.repos.find((r) => r.name === name)?.branch) ?? d.branches[0];
      if (start) openRef(name, start.sha); else setError("This repository has no branches yet.");
    });
  }
  const meta = account?.repos.find((r) => r.name === repo);
  const entries = tree.filter((e) => e.path.startsWith(dir) && !e.path.slice(dir.length).includes("/"))
    .sort((a, b) => Number(b.type === "tree") - Number(a.type === "tree") || a.path.localeCompare(b.path));

  return <div className="max-w-3xl space-y-4">
    <h1 className="page-title">Repositories</h1>
    <section className="glass-panel space-y-3 rounded-[26px] p-5">
      {account ? <>
        <p className="text-xs muted">Connected as {account.login}</p>
        <select aria-label="Repository" value={repo} onChange={(e) => openRepo(e.target.value)} className={field}>
          <option value="">Choose a repository</option>
          {account.repos.map((r) => <option key={r.name} value={r.name}>{r.name}</option>)}
        </select>
        {meta && <p className="text-xs muted">{meta.private ? "Private" : "Public"}{meta.language ? `, ${meta.language}` : ""}. {meta.description}</p>}
        {branches.length > 0 && <select aria-label="Branch" value={sha} onChange={(e) => openRef(repo, e.target.value)} className={field}>
          {branches.map((b) => <option key={b.name} value={b.sha}>{b.name}</option>)}
        </select>}
        {account.truncated && <p className="text-xs muted">Only the first 100 repositories per installation are shown.</p>}
      </> : !busy && <p className="text-sm muted">Connect GitHub to see your repositories.</p>}
      <div className="flex flex-wrap gap-4 text-xs underline">
        <a href="/api/github/connect">{account ? "Reconnect GitHub" : "Connect GitHub"}</a>
        {account?.installUrl && <a href={account.installUrl}>Choose repositories on GitHub</a>}
        {account && <button className="underline" onClick={() => call({ op: "disconnect" }, () => { setAccount(undefined); openRepo(""); })}>Disconnect</button>}
      </div>
      {notice && <p role="alert" className="text-xs text-red-200">{notice}</p>}
      {busy && <p role="status" className="text-xs muted">Loading…</p>}
      {error && <p role="alert" className="text-xs text-red-200">{error}</p>}
    </section>
    {sha && <section className="glass-panel rounded-[26px] p-4">
      <div className="mb-3 flex gap-4 text-xs">
        <button className={commits ? "muted" : "font-semibold"} onClick={() => { setCommits(undefined); setFile(undefined); }}>Files</button>
        <button className={commits ? "font-semibold" : "muted"} onClick={() => call<{ commits: Commit[] }>({ op: "commits", repo, sha }, (d) => setCommits(d.commits))}>Commits</button>
      </div>
      {commits ? commits.map((c) => <div key={c.sha} className="px-3 py-2"><p className="break-words text-sm">{c.message}</p><p className="text-xs muted">{c.sha.slice(0, 7)}, {c.author}, {c.date?.slice(0, 10)}</p></div>)
      : file ? <><button className={row} onClick={() => setFile(undefined)}>Back to {dir || "root"}</button><p className="break-all px-3 py-2 text-xs muted">{file.path}</p><pre className="max-h-[60vh] overflow-auto rounded-xl bg-[#0d1220] p-3 text-xs leading-5">{file.content}</pre></>
      : <>{dir && <button className={row} onClick={() => setDir(dir.replace(/[^/]+\/$/, ""))}>Up one folder</button>}
        {entries.map((e) => <button key={e.path} className={row} onClick={() => {
          if (e.type === "tree") setDir(`${e.path}/`);
          else if (e.type === "blob") call<{ content: string }>({ op: "blob", repo, sha: e.sha }, (d) => setFile({ path: e.path, content: d.content }));
        }}>{e.path.slice(dir.length)}{e.type === "tree" ? "/" : ""}</button>)}</>}
    </section>}
  </div>;
}
