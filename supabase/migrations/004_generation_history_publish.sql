create extension if not exists pgcrypto;

alter table public.generation_jobs
drop constraint if exists generation_jobs_mode_check;

alter table public.generation_jobs
add constraint generation_jobs_mode_check
check (mode in ('image', 'video', 'human'));

create table if not exists public.published_assets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles(id) on delete set null,
  source_job_id uuid references public.generation_jobs(id) on delete set null,
  title text not null,
  description text,
  mode text not null check (mode in ('image', 'video', 'human')),
  prompt text not null,
  model_name text not null,
  ratio text not null default '1:1',
  cover_url text,
  output_url text,
  visibility text not null default 'public' check (visibility in ('public', 'unlisted')),
  status text not null default 'published' check (status in ('published', 'hidden', 'removed')),
  usage_count integer not null default 0,
  save_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists set_published_assets_updated_at on public.published_assets;
create trigger set_published_assets_updated_at
before update on public.published_assets
for each row execute function public.set_updated_at();

alter table public.published_assets enable row level security;

drop policy if exists "published_assets_public_select" on public.published_assets;
create policy "published_assets_public_select"
on public.published_assets for select
using (visibility = 'public' and status = 'published');

drop policy if exists "published_assets_owner_insert" on public.published_assets;
create policy "published_assets_owner_insert"
on public.published_assets for insert
with check (owner_id = auth.uid());

drop policy if exists "published_assets_owner_update" on public.published_assets;
create policy "published_assets_owner_update"
on public.published_assets for update
using (owner_id = auth.uid())
with check (owner_id = auth.uid());

drop policy if exists "published_assets_owner_delete" on public.published_assets;
create policy "published_assets_owner_delete"
on public.published_assets for delete
using (owner_id = auth.uid());
