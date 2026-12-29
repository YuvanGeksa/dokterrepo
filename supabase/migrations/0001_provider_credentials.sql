create table if not exists public.provider_credentials (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (provider in ('gemini','openai','anthropic','deepseek')),
  ciphertext text not null,
  iv text not null,
  auth_tag text not null,
  key_version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, provider)
);

alter table public.provider_credentials enable row level security;
-- No direct browser access. A server route verifies the Supabase Auth user first,
-- then uses the server-only service-role client and writes that verified user.id.
revoke all on public.provider_credentials from anon, authenticated;
grant all on public.provider_credentials to service_role;

