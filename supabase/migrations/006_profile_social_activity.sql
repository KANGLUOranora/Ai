create extension if not exists pgcrypto;

alter table public.profiles
add column if not exists handle text,
add column if not exists bio text,
add column if not exists website text,
add column if not exists instagram text,
add column if not exists x_url text,
add column if not exists membership text not null default 'Free' check (membership in ('Free', 'Pro'));

create unique index if not exists profiles_handle_unique_idx
on public.profiles (lower(handle))
where handle is not null and handle <> '';

create table if not exists public.creator_follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

create table if not exists public.work_reactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  owner_id uuid references public.profiles(id) on delete set null,
  asset_type text not null check (asset_type in ('generation_job', 'published_asset', 'creator_template')),
  asset_id uuid not null,
  reaction text not null default 'like' check (reaction in ('like')),
  created_at timestamptz not null default now(),
  unique (user_id, asset_type, asset_id, reaction)
);

create table if not exists public.work_usage_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  owner_id uuid references public.profiles(id) on delete set null,
  asset_type text not null check (asset_type in ('published_asset', 'creator_template')),
  asset_id uuid not null,
  source text not null default 'template_use',
  created_at timestamptz not null default now()
);

alter table public.creator_follows enable row level security;
alter table public.work_reactions enable row level security;
alter table public.work_usage_events enable row level security;

drop policy if exists "creator_follows_read" on public.creator_follows;
create policy "creator_follows_read"
on public.creator_follows for select
using (true);

drop policy if exists "creator_follows_insert_own" on public.creator_follows;
create policy "creator_follows_insert_own"
on public.creator_follows for insert
with check (follower_id = auth.uid());

drop policy if exists "creator_follows_delete_own" on public.creator_follows;
create policy "creator_follows_delete_own"
on public.creator_follows for delete
using (follower_id = auth.uid());

drop policy if exists "work_reactions_read_own_or_owner" on public.work_reactions;
create policy "work_reactions_read_own_or_owner"
on public.work_reactions for select
using (user_id = auth.uid() or owner_id = auth.uid());

drop policy if exists "work_reactions_insert_own" on public.work_reactions;
create policy "work_reactions_insert_own"
on public.work_reactions for insert
with check (user_id = auth.uid());

drop policy if exists "work_reactions_delete_own" on public.work_reactions;
create policy "work_reactions_delete_own"
on public.work_reactions for delete
using (user_id = auth.uid());

drop policy if exists "work_usage_events_read_owner" on public.work_usage_events;
create policy "work_usage_events_read_owner"
on public.work_usage_events for select
using (owner_id = auth.uid() or user_id = auth.uid());

drop policy if exists "work_usage_events_insert_signed_in" on public.work_usage_events;
create policy "work_usage_events_insert_signed_in"
on public.work_usage_events for insert
with check (auth.uid() is not null);

create index if not exists creator_follows_follower_idx
on public.creator_follows(follower_id, created_at desc);

create index if not exists creator_follows_following_idx
on public.creator_follows(following_id, created_at desc);

create index if not exists work_reactions_user_idx
on public.work_reactions(user_id, created_at desc);

create index if not exists work_reactions_owner_idx
on public.work_reactions(owner_id, created_at desc);

create index if not exists work_usage_events_owner_idx
on public.work_usage_events(owner_id, created_at desc);
