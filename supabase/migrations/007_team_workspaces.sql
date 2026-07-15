create extension if not exists pgcrypto;

create table if not exists public.team_workspaces (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  invite_code text not null unique,
  credit_pool integer not null default 0 check (credit_pool >= 0),
  status text not null default 'active' check (status in ('active', 'disbanded')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.team_members (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.team_workspaces(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  email text not null,
  display_name text not null,
  role text not null default 'member' check (role in ('owner', 'admin', 'member')),
  quota_credits integer not null default 0 check (quota_credits >= 0),
  used_credits integer not null default 0 check (used_credits >= 0),
  status text not null default 'active' check (status in ('active', 'removed')),
  joined_at timestamptz not null default now(),
  unique (team_id, email)
);

create table if not exists public.team_join_requests (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.team_workspaces(id) on delete cascade,
  requester_id uuid references public.profiles(id) on delete set null,
  email text not null,
  display_name text not null,
  message text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles(id) on delete set null
);

create table if not exists public.team_credit_usage_events (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.team_workspaces(id) on delete cascade,
  member_id uuid references public.team_members(id) on delete set null,
  user_id uuid references public.profiles(id) on delete set null,
  amount integer not null check (amount > 0),
  reference_type text,
  reference_id uuid,
  created_at timestamptz not null default now()
);

drop trigger if exists set_team_workspaces_updated_at on public.team_workspaces;
create trigger set_team_workspaces_updated_at
before update on public.team_workspaces
for each row execute function public.set_updated_at();

alter table public.team_workspaces enable row level security;
alter table public.team_members enable row level security;
alter table public.team_join_requests enable row level security;
alter table public.team_credit_usage_events enable row level security;

drop policy if exists "team_workspaces_owner_or_member_select" on public.team_workspaces;
create policy "team_workspaces_owner_or_member_select"
on public.team_workspaces for select
using (
  owner_id = auth.uid()
  or exists (
    select 1 from public.team_members
    where team_members.team_id = team_workspaces.id
      and team_members.user_id = auth.uid()
      and team_members.status = 'active'
  )
);

drop policy if exists "team_workspaces_owner_insert" on public.team_workspaces;
create policy "team_workspaces_owner_insert"
on public.team_workspaces for insert
with check (owner_id = auth.uid());

drop policy if exists "team_workspaces_owner_update" on public.team_workspaces;
create policy "team_workspaces_owner_update"
on public.team_workspaces for update
using (owner_id = auth.uid())
with check (owner_id = auth.uid());

drop policy if exists "team_members_owner_or_member_select" on public.team_members;
create policy "team_members_owner_or_member_select"
on public.team_members for select
using (
  user_id = auth.uid()
  or exists (
    select 1 from public.team_workspaces
    where team_workspaces.id = team_members.team_id
      and team_workspaces.owner_id = auth.uid()
  )
);

drop policy if exists "team_members_owner_manage" on public.team_members;
create policy "team_members_owner_manage"
on public.team_members for all
using (
  exists (
    select 1 from public.team_workspaces
    where team_workspaces.id = team_members.team_id
      and team_workspaces.owner_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.team_workspaces
    where team_workspaces.id = team_members.team_id
      and team_workspaces.owner_id = auth.uid()
  )
);

drop policy if exists "team_join_requests_owner_or_requester_select" on public.team_join_requests;
create policy "team_join_requests_owner_or_requester_select"
on public.team_join_requests for select
using (
  requester_id = auth.uid()
  or exists (
    select 1 from public.team_workspaces
    where team_workspaces.id = team_join_requests.team_id
      and team_workspaces.owner_id = auth.uid()
  )
);

drop policy if exists "team_join_requests_signed_in_insert" on public.team_join_requests;
create policy "team_join_requests_signed_in_insert"
on public.team_join_requests for insert
with check (auth.uid() is not null);

drop policy if exists "team_join_requests_owner_update" on public.team_join_requests;
create policy "team_join_requests_owner_update"
on public.team_join_requests for update
using (
  exists (
    select 1 from public.team_workspaces
    where team_workspaces.id = team_join_requests.team_id
      and team_workspaces.owner_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.team_workspaces
    where team_workspaces.id = team_join_requests.team_id
      and team_workspaces.owner_id = auth.uid()
  )
);

drop policy if exists "team_credit_usage_owner_or_member_select" on public.team_credit_usage_events;
create policy "team_credit_usage_owner_or_member_select"
on public.team_credit_usage_events for select
using (
  user_id = auth.uid()
  or exists (
    select 1 from public.team_workspaces
    where team_workspaces.id = team_credit_usage_events.team_id
      and team_workspaces.owner_id = auth.uid()
  )
);

drop policy if exists "team_credit_usage_member_insert" on public.team_credit_usage_events;
create policy "team_credit_usage_member_insert"
on public.team_credit_usage_events for insert
with check (user_id = auth.uid());

create index if not exists team_members_team_idx
on public.team_members(team_id, status);

create index if not exists team_join_requests_team_status_idx
on public.team_join_requests(team_id, status, created_at desc);

create index if not exists team_credit_usage_team_created_idx
on public.team_credit_usage_events(team_id, created_at desc);
