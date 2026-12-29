"use client";
import { useActionState } from "react";
import { authenticate } from "./actions";

const input = "focus-ring w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm";
export default function LoginPage() {
  const [message, action, busy] = useActionState(authenticate, "");
  return <main className="grid min-h-dvh place-items-center p-4">
    <form action={action} className="glass w-full max-w-sm space-y-3 rounded-3xl p-6">
      <h1 className="text-xl font-semibold">Masuk ke Dokter Repo</h1>
      <input name="email" type="email" required autoComplete="email" placeholder="Email" aria-label="Email" className={input} />
      <input name="password" type="password" required minLength={8} autoComplete="current-password" placeholder="Password" aria-label="Password" className={input} />
      <button name="intent" value="in" disabled={busy} className="w-full rounded-xl bg-[#dce3ff] py-3 text-sm font-semibold text-[#10182b] disabled:opacity-40">{busy ? "Memproses…" : "Masuk"}</button>
      <button name="intent" value="up" disabled={busy} className="w-full rounded-xl border border-white/10 py-3 text-sm disabled:opacity-40">Daftar akun baru</button>
      {message && <p role="status" className="text-xs">{message}</p>}
    </form>
  </main>;
}
