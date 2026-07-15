create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  avatar_url text,
  role text not null default 'user' check (role in ('user', 'creator', 'admin')),
  credits integer not null default 50 check (credits >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.creator_models (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles(id) on delete set null,
  title text not null,
  description text,
  asset_type text not null check (asset_type in ('checkpoint', 'lora', 'workflow', 'prompt_pack', 'video_model', 'template')),
  engine text not null,
  cover_url text,
  tags text[] not null default '{}',
  price_type text not null default 'free' check (price_type in ('free', 'pro', 'credit')),
  status text not null default 'draft' check (status in ('draft', 'pending', 'approved', 'rejected')),
  commercial_license text not null default 'standard',
  usage_count integer not null default 0,
  save_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.generation_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  model_id uuid references public.creator_models(id) on delete set null,
  mode text not null check (mode in ('image', 'video')),
  prompt text not null,
  model_name text not null,
  ratio text not null default '1:1',
  duration_seconds integer,
  motion text,
  camera text,
  status text not null default 'queued' check (status in ('queued', 'running', 'complete', 'failed', 'cancelled')),
  provider text,
  provider_job_id text,
  output_url text,
  thumbnail_url text,
  error_message text,
  cost_credits integer not null default 1 check (cost_credits >= 0),
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create table if not exists public.credit_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount integer not null,
  reason text not null,
  reference_type text,
  reference_id uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.payment_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  provider text not null default 'paypal' check (provider in ('paypal')),
  provider_order_id text unique,
  plan_code text not null,
  amount_cents integer not null check (amount_cents > 0),
  currency text not null default 'USD',
  credits integer not null default 0,
  status text not null default 'created' check (status in ('created', 'approved', 'captured', 'failed', 'refunded')),
  raw_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  provider text not null default 'paypal' check (provider in ('paypal')),
  provider_subscription_id text unique,
  plan_code text not null,
  status text not null default 'inactive' check (status in ('inactive', 'active', 'past_due', 'cancelled')),
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.review_queue (
  id uuid primary key default gen_random_uuid(),
  model_id uuid references public.creator_models(id) on delete cascade,
  submitted_by uuid references public.profiles(id) on delete set null,
  review_type text not null default 'model',
  risk_label text not null default 'low',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  notes text,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists set_creator_models_updated_at on public.creator_models;
create trigger set_creator_models_updated_at
before update on public.creator_models
for each row execute function public.set_updated_at();

drop trigger if exists set_payment_orders_updated_at on public.payment_orders;
create trigger set_payment_orders_updated_at
before update on public.payment_orders
for each row execute function public.set_updated_at();

drop trigger if exists set_subscriptions_updated_at on public.subscriptions;
create trigger set_subscriptions_updated_at
before update on public.subscriptions
for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.creator_models enable row level security;
alter table public.generation_jobs enable row level security;
alter table public.credit_transactions enable row level security;
alter table public.payment_orders enable row level security;
alter table public.subscriptions enable row level security;
alter table public.review_queue enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
on public.profiles for select
using (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
on public.profiles for update
using (auth.uid() = id)
with check (auth.uid() = id);

drop policy if exists "models_public_approved" on public.creator_models;
create policy "models_public_approved"
on public.creator_models for select
using (status = 'approved' or owner_id = auth.uid());

drop policy if exists "models_owner_insert" on public.creator_models;
create policy "models_owner_insert"
on public.creator_models for insert
with check (owner_id = auth.uid());

drop policy if exists "models_owner_update" on public.creator_models;
create policy "models_owner_update"
on public.creator_models for update
using (owner_id = auth.uid())
with check (owner_id = auth.uid());

drop policy if exists "jobs_owner_all" on public.generation_jobs;
create policy "jobs_owner_all"
on public.generation_jobs for all
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists "credit_transactions_owner_select" on public.credit_transactions;
create policy "credit_transactions_owner_select"
on public.credit_transactions for select
using (user_id = auth.uid());

drop policy if exists "payment_orders_owner_select" on public.payment_orders;
create policy "payment_orders_owner_select"
on public.payment_orders for select
using (user_id = auth.uid());

drop policy if exists "subscriptions_owner_select" on public.subscriptions;
create policy "subscriptions_owner_select"
on public.subscriptions for select
using (user_id = auth.uid());

drop policy if exists "review_submitter_select" on public.review_queue;
create policy "review_submitter_select"
on public.review_queue for select
using (submitted_by = auth.uid());

insert into public.creator_models
  (title, description, asset_type, engine, cover_url, tags, price_type, status, commercial_license, usage_count, save_count)
values
  (
    'Cinematic Product Lightbox',
    'Studio product workflow for ecommerce campaign images.',
    'workflow',
    'Flux Pro',
    'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=80',
    array['Ecommerce', 'Studio', 'Ads'],
    'pro',
    'approved',
    'standard',
    2800000,
    48200
  ),
  (
    'Launch Video Motion Kit',
    'Short-form video preset for product launch clips.',
    'video_model',
    'Runway API',
    'https://images.unsplash.com/photo-1518005020951-eccb494ad742?auto=format&fit=crop&w=900&q=80',
    array['Video', 'Launch', 'Social'],
    'credit',
    'approved',
    'standard',
    312000,
    9800
  )
on conflict do nothing;
