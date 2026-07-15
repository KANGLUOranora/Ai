create extension if not exists pgcrypto;

create table if not exists public.team_assets (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.team_workspaces(id) on delete cascade,
  owner_id uuid references public.profiles(id) on delete set null,
  member_id uuid references public.team_members(id) on delete set null,
  asset_type text not null check (asset_type in ('generation_job', 'creator_template', 'uploaded_asset')),
  asset_id uuid,
  title text not null,
  prompt text,
  model_name text,
  ratio text,
  mode text check (mode in ('image', 'video', 'human')),
  cover_url text,
  output_url text,
  visibility text not null default 'team' check (visibility in ('team', 'private')),
  allow_remix boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists set_team_assets_updated_at on public.team_assets;
create trigger set_team_assets_updated_at
before update on public.team_assets
for each row execute function public.set_updated_at();

alter table public.team_assets enable row level security;

drop policy if exists "team_assets_team_member_select" on public.team_assets;
create policy "team_assets_team_member_select"
on public.team_assets for select
using (
  visibility = 'team'
  and exists (
    select 1 from public.team_members
    where team_members.team_id = team_assets.team_id
      and team_members.user_id = auth.uid()
      and team_members.status = 'active'
  )
);

drop policy if exists "team_assets_member_insert" on public.team_assets;
create policy "team_assets_member_insert"
on public.team_assets for insert
with check (
  exists (
    select 1 from public.team_members
    where team_members.team_id = team_assets.team_id
      and team_members.user_id = auth.uid()
      and team_members.status = 'active'
  )
);

drop policy if exists "team_assets_owner_or_team_admin_update" on public.team_assets;
create policy "team_assets_owner_or_team_admin_update"
on public.team_assets for update
using (
  owner_id = auth.uid()
  or exists (
    select 1 from public.team_workspaces
    where team_workspaces.id = team_assets.team_id
      and team_workspaces.owner_id = auth.uid()
  )
  or exists (
    select 1 from public.team_members
    where team_members.team_id = team_assets.team_id
      and team_members.user_id = auth.uid()
      and team_members.role = 'admin'
      and team_members.status = 'active'
  )
)
with check (
  owner_id = auth.uid()
  or exists (
    select 1 from public.team_workspaces
    where team_workspaces.id = team_assets.team_id
      and team_workspaces.owner_id = auth.uid()
  )
  or exists (
    select 1 from public.team_members
    where team_members.team_id = team_assets.team_id
      and team_members.user_id = auth.uid()
      and team_members.role = 'admin'
      and team_members.status = 'active'
  )
);

drop policy if exists "team_assets_owner_or_team_admin_delete" on public.team_assets;
create policy "team_assets_owner_or_team_admin_delete"
on public.team_assets for delete
using (
  owner_id = auth.uid()
  or exists (
    select 1 from public.team_workspaces
    where team_workspaces.id = team_assets.team_id
      and team_workspaces.owner_id = auth.uid()
  )
  or exists (
    select 1 from public.team_members
    where team_members.team_id = team_assets.team_id
      and team_members.user_id = auth.uid()
      and team_members.role = 'admin'
      and team_members.status = 'active'
  )
);

create index if not exists team_assets_team_created_idx
on public.team_assets(team_id, created_at desc);

create index if not exists team_assets_owner_idx
on public.team_assets(owner_id, created_at desc);

create index if not exists team_assets_asset_idx
on public.team_assets(asset_type, asset_id);
