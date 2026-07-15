create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.creator_templates (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles(id) on delete set null,
  source_job_id text,
  title text not null,
  description text,
  prompt text not null,
  remix_instructions text,
  model_name text not null,
  ratio text not null default '1:1',
  cover_url text,
  slots text[] not null default array['产品图', '品牌名', '主标题', '价格/活动文案'],
  visibility text not null default 'public' check (visibility in ('private', 'public')),
  status text not null default 'approved' check (status in ('draft', 'pending', 'approved', 'rejected')),
  price_type text not null default 'free' check (price_type in ('free', 'pro', 'credit')),
  usage_count integer not null default 0,
  save_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists set_creator_templates_updated_at on public.creator_templates;
create trigger set_creator_templates_updated_at
before update on public.creator_templates
for each row execute function public.set_updated_at();

alter table public.creator_templates enable row level security;

drop policy if exists "templates_public_approved" on public.creator_templates;
create policy "templates_public_approved"
on public.creator_templates for select
using (visibility = 'public' and status = 'approved');

drop policy if exists "templates_owner_select" on public.creator_templates;
create policy "templates_owner_select"
on public.creator_templates for select
using (owner_id = auth.uid());

drop policy if exists "templates_owner_insert" on public.creator_templates;
create policy "templates_owner_insert"
on public.creator_templates for insert
with check (owner_id = auth.uid());

drop policy if exists "templates_public_prototype_insert" on public.creator_templates;
create policy "templates_public_prototype_insert"
on public.creator_templates for insert
with check (owner_id is null and visibility = 'public' and status = 'approved');

drop policy if exists "templates_owner_update" on public.creator_templates;
create policy "templates_owner_update"
on public.creator_templates for update
using (owner_id = auth.uid())
with check (owner_id = auth.uid());
