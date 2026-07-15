create table if not exists public.system_notifications (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  message text not null,
  category text not null default 'system'
    check (category in ('system', 'billing', 'marketing', 'feature', 'security')),
  target_type text not null default 'all'
    check (target_type in ('all', 'user')),
  target_user_id uuid references public.profiles(id) on delete cascade,
  action_label text,
  action_url text,
  status text not null default 'published'
    check (status in ('draft', 'published', 'archived')),
  sent_by uuid references public.profiles(id) on delete set null,
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint system_notifications_target_check check (
    (target_type = 'all' and target_user_id is null)
    or (target_type = 'user' and target_user_id is not null)
  )
);

create table if not exists public.user_notifications (
  id uuid primary key default gen_random_uuid(),
  notification_id uuid not null references public.system_notifications(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  is_read boolean not null default false,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (notification_id, user_id)
);

drop trigger if exists set_system_notifications_updated_at on public.system_notifications;
create trigger set_system_notifications_updated_at
before update on public.system_notifications
for each row execute function public.set_updated_at();

create index if not exists system_notifications_published_idx
on public.system_notifications(status, published_at desc);

create index if not exists user_notifications_user_created_idx
on public.user_notifications(user_id, created_at desc);

alter table public.system_notifications enable row level security;
alter table public.user_notifications enable row level security;

drop policy if exists "system_notifications_read_all" on public.system_notifications;
create policy "system_notifications_read_all"
on public.system_notifications for select
using (
  status = 'published'
  and (
    target_type = 'all'
    or target_user_id = auth.uid()
  )
);

drop policy if exists "system_notifications_admin_insert" on public.system_notifications;
create policy "system_notifications_admin_insert"
on public.system_notifications for insert
with check (
  exists (
    select 1 from public.profiles
    where profiles.id = auth.uid()
      and profiles.role = 'admin'
  )
);

drop policy if exists "system_notifications_admin_update" on public.system_notifications;
create policy "system_notifications_admin_update"
on public.system_notifications for update
using (
  exists (
    select 1 from public.profiles
    where profiles.id = auth.uid()
      and profiles.role = 'admin'
  )
)
with check (
  exists (
    select 1 from public.profiles
    where profiles.id = auth.uid()
      and profiles.role = 'admin'
  )
);

drop policy if exists "user_notifications_select_own" on public.user_notifications;
create policy "user_notifications_select_own"
on public.user_notifications for select
using (user_id = auth.uid());

drop policy if exists "user_notifications_update_own" on public.user_notifications;
create policy "user_notifications_update_own"
on public.user_notifications for update
using (user_id = auth.uid())
with check (user_id = auth.uid());

create or replace function public.publish_system_notification(
  p_title text,
  p_message text,
  p_category text default 'system',
  p_target_type text default 'all',
  p_target_user_id uuid default null,
  p_action_label text default null,
  p_action_url text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sender_id uuid := auth.uid();
  v_notification_id uuid;
begin
  if v_sender_id is null then
    raise exception 'User must be authenticated.';
  end if;

  if not exists (
    select 1 from public.profiles
    where profiles.id = v_sender_id
      and profiles.role = 'admin'
  ) then
    raise exception 'Only admins can publish system notifications.';
  end if;

  insert into public.system_notifications (
    title,
    message,
    category,
    target_type,
    target_user_id,
    action_label,
    action_url,
    status,
    sent_by,
    published_at
  )
  values (
    trim(p_title),
    trim(p_message),
    coalesce(nullif(trim(p_category), ''), 'system'),
    coalesce(nullif(trim(p_target_type), ''), 'all'),
    p_target_user_id,
    nullif(trim(coalesce(p_action_label, '')), ''),
    nullif(trim(coalesce(p_action_url, '')), ''),
    'published',
    v_sender_id,
    now()
  )
  returning id into v_notification_id;

  if coalesce(nullif(trim(p_target_type), ''), 'all') = 'all' then
    insert into public.user_notifications (notification_id, user_id)
    select v_notification_id, profiles.id
    from public.profiles
    on conflict (notification_id, user_id) do nothing;
  else
    insert into public.user_notifications (notification_id, user_id)
    values (v_notification_id, p_target_user_id)
    on conflict (notification_id, user_id) do nothing;
  end if;

  return v_notification_id;
end;
$$;
