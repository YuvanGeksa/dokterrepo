-- Server-only, persistent approval state for reviewed repository changes.
create table if not exists public.change_proposals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  repo text not null check (repo ~ '^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$'),
  source_branch text not null,
  base_sha text not null check (base_sha ~ '^[0-9a-f]{40}$'),
  changes jsonb not null check (jsonb_typeof(changes) = 'array'),
  diff_hash text not null check (diff_hash ~ '^[0-9a-f]{64}$'),
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'consumed', 'committed', 'pr_pending', 'pr_opened', 'stale')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '15 minutes'),
  approved_at timestamptz,
  approval_expires_at timestamptz,
  approval_token_hash text,
  consumed_at timestamptz,
  working_branch text,
  commit_sha text check (commit_sha is null or commit_sha ~ '^[0-9a-f]{40}$'),
  pull_request_url text
);

create index if not exists change_proposals_user_status_created_idx
  on public.change_proposals (user_id, status, created_at desc);

alter table public.change_proposals enable row level security;
-- Routes authenticate with Supabase Auth, derive user_id from getUser(), then
-- use a server-only service-role client. Browsers receive no direct table access.
revoke all on public.change_proposals from anon, authenticated;
grant all on public.change_proposals to service_role;
