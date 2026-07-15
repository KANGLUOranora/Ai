create extension if not exists pgcrypto;

create table if not exists public.seedance_assets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles(id) on delete cascade,
  provider_asset_id text,
  asset_uri text,
  asset_type text not null default 'Image' check (asset_type in ('Image', 'Video', 'Audio')),
  label text not null default 'Seedance asset',
  preview_url text,
  source_url text,
  status text not null default 'processing' check (status in ('processing', 'active', 'failed', 'deleted')),
  is_real_person boolean not null default false,
  group_id text,
  raw_payload jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists set_seedance_assets_updated_at on public.seedance_assets;
create trigger set_seedance_assets_updated_at
before update on public.seedance_assets
for each row execute function public.set_updated_at();

alter table public.seedance_assets enable row level security;

drop policy if exists "seedance_assets_owner_select" on public.seedance_assets;
create policy "seedance_assets_owner_select"
on public.seedance_assets for select
using (owner_id = auth.uid());

drop policy if exists "seedance_assets_owner_insert" on public.seedance_assets;
create policy "seedance_assets_owner_insert"
on public.seedance_assets for insert
with check (owner_id = auth.uid());

drop policy if exists "seedance_assets_owner_update" on public.seedance_assets;
create policy "seedance_assets_owner_update"
on public.seedance_assets for update
using (owner_id = auth.uid())
with check (owner_id = auth.uid());

drop policy if exists "seedance_assets_owner_delete" on public.seedance_assets;
create policy "seedance_assets_owner_delete"
on public.seedance_assets for delete
using (owner_id = auth.uid());

create index if not exists seedance_assets_owner_created_idx
on public.seedance_assets(owner_id, created_at desc);

create index if not exists seedance_assets_asset_uri_idx
on public.seedance_assets(asset_uri);
