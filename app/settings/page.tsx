import { ProviderKeyForm } from "@/components/provider-key-form";
import { LockKeyhole, ShieldCheck } from "lucide-react";

import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const providers = [
  { id: "gemini", name: "Google Gemini", note: "Gemini Flash family", description: "Suggested default. Exact model ID must be checked against current API availability and tool-calling support." },
  { id: "openai", name: "OpenAI", note: "Native API", description: "Bring an OpenAI API key. ChatGPT subscriptions do not automatically include API credits." },
  { id: "anthropic", name: "Anthropic Claude", note: "Native API", description: "Bring an Anthropic API key. Claude app subscriptions are separate from API billing." },
  { id: "deepseek", name: "DeepSeek", note: "Native API", description: "Connect directly through the provider's native API." },
];

export default async function SettingsPage() {
  const { data: { user } } = await (await createSupabaseServerClient()).auth.getUser();
  if (!user) redirect("/login");
  const { data: saved, error } = await createSupabaseAdminClient().from("provider_credentials").select("provider,key_hint,validated_at").eq("user_id", user.id);
  return <div className="mx-auto max-w-4xl space-y-6"><div><p className="eyebrow">PREFERENCES</p><h1 className="page-title mt-2">AI providers</h1><p className="mt-2 text-sm muted">Your keys, your models, your choice. Dokter Repo stays provider-neutral.</p></div>
    <section className="glass-panel rounded-[26px] p-5 sm:p-6"><div className="flex items-start gap-3"><div className="grid size-10 place-items-center rounded-xl bg-emerald-200/10 text-emerald-100"><LockKeyhole size={18}/></div><div><h2 className="text-sm font-semibold">Encrypted credential vault</h2><p className="mt-1 text-xs leading-5 muted">API keys are encrypted on the server using AES-256-GCM before database storage. Plaintext keys are not returned to the browser.</p></div></div><div className="mt-5 grid gap-3 sm:grid-cols-3">{[{a:"Encryption",b:"AES-256-GCM"},{a:"Endpoint policy",b:"Native provider APIs"},{a:"Model routing",b:"Manual + automatic"}].map(x=><div key={x.a} className="glass-soft rounded-2xl p-3"><p className="text-[10px] muted">{x.a}</p><p className="mt-1 text-xs font-medium">{x.b}</p></div>)}</div></section>
    <div className="space-y-3">{providers.map(p=><ProviderKeyForm key={p.id} provider={p} saved={saved?.find(s=>s.provider===p.id)}/>)}{error&&<p role="alert" className="text-xs text-red-200">Could not load key status. Check that migration 0002 has run.</p>}</div>
    <div className="flex gap-3 rounded-2xl border border-amber-200/10 bg-amber-100/[.035] p-4 text-xs leading-5 text-amber-100/70"><ShieldCheck size={16} className="mt-0.5 shrink-0"/><p>Each key is checked with its provider before it is encrypted and stored.</p></div>
  </div>;
}

