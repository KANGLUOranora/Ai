create extension if not exists pgcrypto;

create table if not exists public.lora_models (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles(id) on delete set null,
  team_id uuid references public.team_workspaces(id) on delete set null,
  name text not null,
  training_type text not null default 'product'
    check (training_type in ('person', 'product', 'style', 'outfit', 'brand')),
  trigger_word text not null,
  base_model text not null default 'Flux Pro',
  description text,
  status text not null default 'draft'
    check (status in ('draft', 'queued', 'training', 'ready', 'failed')),
  progress integer not null default 0 check (progress >= 0 and progress <= 100),
  cover_url text,
  lora_file_url text,
  training_images jsonb not null default '[]'::jsonb,
  visibility text not null default 'private'
    check (visibility in ('private', 'team', 'public')),
  usage_count integer not null default 0,
  save_count integer not null default 0,
  provider text,
  provider_job_id text,
  raw_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.lora_training_jobs (
  id uuid primary key default gen_random_uuid(),
  lora_model_id uuid not null references public.lora_models(id) on delete cascade,
  owner_id uuid references public.profiles(id) on delete set null,
  team_id uuid references public.team_workspaces(id) on delete set null,
  provider text,
  provider_job_id text,
  status text not null default 'queued'
    check (status in ('queued', 'training', 'ready', 'failed', 'cancelled')),
  progress integer not null default 0 check (progress >= 0 and progress <= 100),
  error_message text,
  raw_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

drop trigger if exists set_lora_models_updated_at on public.lora_models;
create trigger set_lora_models_updated_at
before update on public.lora_models
for each row execute function public.set_updated_at();

alter table public.lora_models enable row level security;
alter table public.lora_training_jobs enable row level security;

drop policy if exists "lora_models_public_or_owner_select" on public.lora_models;
create policy "lora_models_public_or_owner_select"
on public.lora_models for select
using (
  visibility = 'public'
  or owner_id = auth.uid()
  or (
    visibility = 'team'
    and exists (
      select 1 from public.team_members
      where team_members.team_id = lora_models.team_id
        and team_members.user_id = auth.uid()
        and team_members.status = 'active'
    )
  )
);

drop policy if exists "lora_models_owner_insert" on public.lora_models;
create policy "lora_models_owner_insert"
on public.lora_models for insert
with check (owner_id = auth.uid());

drop policy if exists "lora_models_owner_update" on public.lora_models;
create policy "lora_models_owner_update"
on public.lora_models for update
using (owner_id = auth.uid())
with check (owner_id = auth.uid());

drop policy if exists "lora_models_owner_delete" on public.lora_models;
create policy "lora_models_owner_delete"
on public.lora_models for delete
using (owner_id = auth.uid());

drop policy if exists "lora_training_jobs_owner_select" on public.lora_training_jobs;
create policy "lora_training_jobs_owner_select"
on public.lora_training_jobs for select
using (
  owner_id = auth.uid()
  or exists (
    select 1 from public.team_members
    where team_members.team_id = lora_training_jobs.team_id
      and team_members.user_id = auth.uid()
      and team_members.status = 'active'
  )
);

drop policy if exists "lora_training_jobs_owner_insert" on public.lora_training_jobs;
create policy "lora_training_jobs_owner_insert"
on public.lora_training_jobs for insert
with check (owner_id = auth.uid());

drop policy if exists "lora_training_jobs_owner_update" on public.lora_training_jobs;
create policy "lora_training_jobs_owner_update"
on public.lora_training_jobs for update
using (owner_id = auth.uid())
with check (owner_id = auth.uid());

create index if not exists lora_models_owner_created_idx
on public.lora_models(owner_id, created_at desc);

create index if not exists lora_models_team_created_idx
on public.lora_models(team_id, created_at desc);

create index if not exists lora_models_public_ready_idx
on public.lora_models(visibility, status, created_at desc);

create index if not exists lora_training_jobs_model_created_idx
on public.lora_training_jobs(lora_model_id, created_at desc);
