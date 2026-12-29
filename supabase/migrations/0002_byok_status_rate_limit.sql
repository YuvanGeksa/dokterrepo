alter table public.provider_credentials add column if not exists key_hint text not null default '', add column if not exists validated_at timestamptz;
create table if not exists public.rate_limits (
  user_id uuid not null references auth.users(id) on delete cascade,
  bucket text not null,
  window_start timestamptz not null default now(),
  hits integer not null default 1,
  primary key (user_id, bucket)
);
alter table public.rate_limits enable row level security;
revoke all on public.rate_limits from anon, authenticated;
grant all on public.rate_limits to service_role;
create or replace function public.hit_rate_limit(p_user uuid, p_bucket text, p_max int, p_window int)
returns boolean language sql set search_path = '' as $$
  insert into public.rate_limits as r (user_id, bucket) values (p_user, p_bucket)
  on conflict (user_id, bucket) do update set
    hits = case when r.window_start < now() - make_interval(secs => p_window) then 1 else r.hits + 1 end,
    window_start = case when r.window_start < now() - make_interval(secs => p_window) then now() else r.window_start end
  returning r.hits <= p_max;
$$;
revoke all on function public.hit_rate_limit(uuid, text, int, int) from public, anon, authenticated;
grant execute on function public.hit_rate_limit(uuid, text, int, int) to service_role;
