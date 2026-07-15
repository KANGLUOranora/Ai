create extension if not exists pgcrypto;

create table if not exists public.seedance_assets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles(id) on delete set null,
  provider text not null default 'icover',
  asset_id text not null,
  asset_uri text generated always as ('asset://' || asset_id) stored,
  asset_type text not null default 'Image' check (asset_type in ('Image', 'Video', 'Audio')),
  label text,
  group_id text,
  status text not null default 'Processing' check (status in ('Processing', 'Active', 'Failed', 'Deleted')),
  preview_url text,
  raw_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, asset_id)
);

create table if not exists public.seedance_video_tasks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles(id) on delete set null,
  provider text not null default 'seedance2',
  provider_task_id text not null unique,
  mode text not null default 'video' check (mode in ('video', 'human')),
  model_name text not null,
  prompt text not null,
  ratio text not null default '16:9',
  resolution text not null default '720p',
  duration_seconds integer,
  status text not null default 'queued' check (status in ('queued', 'running', 'succeeded', 'failed', 'expired')),
  output_url text,
  reference_asset_uri text,
  usage_tokens integer,
  raw_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists set_seedance_assets_updated_at on public.seedance_assets;
create trigger set_seedance_assets_updated_at
before update on public.seedance_assets
for each row execute function public.set_updated_at();

drop trigger if exists set_seedance_video_tasks_updated_at on public.seedance_video_tasks;
create trigger set_seedance_video_tasks_updated_at
before update on public.seedance_video_tasks
for each row execute function public.set_updated_at();

alter table public.seedance_assets enable row level security;
alter table public.seedance_video_tasks enable row level security;

drop policy if exists "seedance_assets_owner_all" on public.seedance_assets;
create policy "seedance_assets_owner_all"
on public.seedance_assets for all
using (owner_id = auth.uid())
with check (owner_id = auth.uid());

drop policy if exists "seedance_assets_prototype_insert" on public.seedance_assets;
create policy "seedance_assets_prototype_insert"
on public.seedance_assets for insert
with check (owner_id is null);

drop policy if exists "seedance_assets_prototype_select" on public.seedance_assets;
create policy "seedance_assets_prototype_select"
on public.seedance_assets for select
using (owner_id is null);

drop policy if exists "seedance_video_tasks_owner_all" on public.seedance_video_tasks;
create policy "seedance_video_tasks_owner_all"
on public.seedance_video_tasks for all
using (owner_id = auth.uid())
with check (owner_id = auth.uid());

drop policy if exists "seedance_video_tasks_prototype_insert" on public.seedance_video_tasks;
create policy "seedance_video_tasks_prototype_insert"
on public.seedance_video_tasks for insert
with check (owner_id is null);

drop policy if exists "seedance_video_tasks_prototype_select" on public.seedance_video_tasks;
create policy "seedance_video_tasks_prototype_select"
on public.seedance_video_tasks for select
using (owner_id is null);
