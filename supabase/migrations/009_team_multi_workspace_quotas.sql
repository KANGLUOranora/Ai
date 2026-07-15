alter table public.team_workspaces
add column if not exists description text,
add column if not exists video_seconds_pool integer not null default 0 check (video_seconds_pool >= 0);

alter table public.team_members
add column if not exists video_seconds_quota integer not null default 0 check (video_seconds_quota >= 0),
add column if not exists video_seconds_used integer not null default 0 check (video_seconds_used >= 0);

alter table public.generation_jobs
add column if not exists team_id uuid references public.team_workspaces(id) on delete set null,
add column if not exists team_member_id uuid references public.team_members(id) on delete set null;

alter table public.creator_templates
add column if not exists team_id uuid references public.team_workspaces(id) on delete set null,
add column if not exists team_member_id uuid references public.team_members(id) on delete set null;

alter table public.team_credit_usage_events
add column if not exists usage_unit text not null default 'credit' check (usage_unit in ('credit', 'video_second'));

create table if not exists public.team_invite_links (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.team_workspaces(id) on delete cascade,
  created_by uuid references public.profiles(id) on delete set null,
  invite_code text not null unique,
  status text not null default 'active' check (status in ('active', 'disabled')),
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.team_invite_links enable row level security;

drop policy if exists "team_invite_links_team_owner_select" on public.team_invite_links;
create policy "team_invite_links_team_owner_select"
on public.team_invite_links for select
using (
  exists (
    select 1 from public.team_workspaces
    where team_workspaces.id = team_invite_links.team_id
      and team_workspaces.owner_id = auth.uid()
  )
);

drop policy if exists "team_invite_links_team_owner_insert" on public.team_invite_links;
create policy "team_invite_links_team_owner_insert"
on public.team_invite_links for insert
with check (
  exists (
    select 1 from public.team_workspaces
    where team_workspaces.id = team_invite_links.team_id
      and team_workspaces.owner_id = auth.uid()
  )
);

drop policy if exists "team_invite_links_team_owner_update" on public.team_invite_links;
create policy "team_invite_links_team_owner_update"
on public.team_invite_links for update
using (
  exists (
    select 1 from public.team_workspaces
    where team_workspaces.id = team_invite_links.team_id
      and team_workspaces.owner_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.team_workspaces
    where team_workspaces.id = team_invite_links.team_id
      and team_workspaces.owner_id = auth.uid()
  )
);

create index if not exists generation_jobs_team_created_idx
on public.generation_jobs(team_id, created_at desc);

create index if not exists creator_templates_team_created_idx
on public.creator_templates(team_id, created_at desc);

create index if not exists team_invite_links_team_status_idx
on public.team_invite_links(team_id, status, created_at desc);
