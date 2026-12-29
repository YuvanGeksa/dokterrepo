create table if not exists public.github_connections (
  user_id uuid primary key references auth.users(id) on delete cascade,
  login text not null,
  ciphertext text not null,
  iv text not null,
  auth_tag text not null,
  updated_at timestamptz not null default now()
);
alter table public.github_connections enable row level security;
revoke all on public.github_connections from anon, authenticated;
grant all on public.github_connections to service_role;
