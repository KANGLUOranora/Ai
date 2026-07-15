create extension if not exists pgcrypto;

alter table public.profiles
add column if not exists membership text not null default 'Free'
  check (membership in ('Free', 'Pro')),
add column if not exists membership_plan_code text,
add column if not exists membership_period_end timestamptz;

alter table public.payment_orders
add column if not exists plan_name text,
add column if not exists audience text not null default 'personal'
  check (audience in ('personal', 'team', 'topup')),
add column if not exists team_id uuid references public.team_workspaces(id) on delete set null;

alter table public.subscriptions
add column if not exists team_id uuid references public.team_workspaces(id) on delete set null,
add column if not exists plan_name text,
add column if not exists credits_per_period integer not null default 0;

alter table public.credit_transactions
add column if not exists team_id uuid references public.team_workspaces(id) on delete set null,
add column if not exists balance_after integer;

create table if not exists public.team_credit_transactions (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.team_workspaces(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  amount integer not null,
  reason text not null,
  reference_type text,
  reference_id uuid,
  balance_after integer,
  created_at timestamptz not null default now()
);

alter table public.team_credit_transactions enable row level security;

drop policy if exists "team_credit_transactions_member_select" on public.team_credit_transactions;
create policy "team_credit_transactions_member_select"
on public.team_credit_transactions for select
using (
  exists (
    select 1 from public.team_members
    where team_members.team_id = team_credit_transactions.team_id
      and team_members.user_id = auth.uid()
      and team_members.status = 'active'
  )
);

drop policy if exists "payment_orders_owner_insert" on public.payment_orders;
create policy "payment_orders_owner_insert"
on public.payment_orders for insert
with check (user_id = auth.uid());

drop policy if exists "credit_transactions_owner_insert" on public.credit_transactions;
create policy "credit_transactions_owner_insert"
on public.credit_transactions for insert
with check (user_id = auth.uid());

drop policy if exists "subscriptions_owner_insert" on public.subscriptions;
create policy "subscriptions_owner_insert"
on public.subscriptions for insert
with check (user_id = auth.uid());

create or replace function public.record_paypal_purchase(
  p_provider_order_id text,
  p_plan_code text,
  p_plan_name text,
  p_audience text,
  p_amount_cents integer,
  p_currency text,
  p_credits integer,
  p_team_id uuid default null,
  p_membership text default null,
  p_raw_payload jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_order_id uuid;
  v_profile_balance integer;
  v_team_balance integer;
begin
  if v_user_id is null then
    raise exception 'User must be authenticated to record a payment.';
  end if;

  insert into public.payment_orders (
    user_id,
    provider,
    provider_order_id,
    plan_code,
    plan_name,
    audience,
    team_id,
    amount_cents,
    currency,
    credits,
    status,
    raw_payload
  )
  values (
    v_user_id,
    'paypal',
    p_provider_order_id,
    p_plan_code,
    p_plan_name,
    p_audience,
    p_team_id,
    p_amount_cents,
    upper(coalesce(p_currency, 'USD')),
    greatest(coalesce(p_credits, 0), 0),
    'captured',
    coalesce(p_raw_payload, '{}'::jsonb)
  )
  on conflict (provider_order_id) do update
  set
    status = 'captured',
    raw_payload = excluded.raw_payload,
    updated_at = now()
  returning id into v_order_id;

  if p_audience = 'team' and p_team_id is not null then
    update public.team_workspaces
    set credit_pool = credit_pool + greatest(coalesce(p_credits, 0), 0)
    where id = p_team_id
      and (
        owner_id = v_user_id
        or exists (
          select 1 from public.team_members
          where team_members.team_id = p_team_id
            and team_members.user_id = v_user_id
            and team_members.role in ('owner', 'admin')
            and team_members.status = 'active'
        )
      )
    returning credit_pool into v_team_balance;

    if v_team_balance is null then
      raise exception 'No permission to recharge this team.';
    end if;

    insert into public.team_credit_transactions (
      team_id,
      user_id,
      amount,
      reason,
      reference_type,
      reference_id,
      balance_after
    )
    values (
      p_team_id,
      v_user_id,
      greatest(coalesce(p_credits, 0), 0),
      'paypal_purchase',
      'payment_order',
      v_order_id,
      v_team_balance
    );
  else
    update public.profiles
    set
      credits = credits + greatest(coalesce(p_credits, 0), 0),
      membership = case when coalesce(p_membership, '') = 'Pro' then 'Pro' else membership end,
      membership_plan_code = case when coalesce(p_membership, '') = 'Pro' then p_plan_code else membership_plan_code end,
      membership_period_end = case when coalesce(p_membership, '') = 'Pro' then now() + interval '30 days' else membership_period_end end
    where id = v_user_id
    returning credits into v_profile_balance;

    insert into public.credit_transactions (
      user_id,
      amount,
      reason,
      reference_type,
      reference_id,
      balance_after
    )
    values (
      v_user_id,
      greatest(coalesce(p_credits, 0), 0),
      'paypal_purchase',
      'payment_order',
      v_order_id,
      v_profile_balance
    );
  end if;

  if coalesce(p_membership, '') = 'Pro' then
    insert into public.subscriptions (
      user_id,
      team_id,
      provider,
      provider_subscription_id,
      plan_code,
      plan_name,
      status,
      credits_per_period,
      current_period_end
    )
    values (
      v_user_id,
      case when p_audience = 'team' then p_team_id else null end,
      'paypal',
      p_provider_order_id,
      p_plan_code,
      p_plan_name,
      'active',
      greatest(coalesce(p_credits, 0), 0),
      now() + interval '30 days'
    )
    on conflict (provider_subscription_id) do update
    set
      status = 'active',
      plan_code = excluded.plan_code,
      plan_name = excluded.plan_name,
      credits_per_period = excluded.credits_per_period,
      current_period_end = excluded.current_period_end,
      updated_at = now();
  end if;

  return jsonb_build_object(
    'payment_order_id', v_order_id,
    'profile_balance', v_profile_balance,
    'team_balance', v_team_balance
  );
end;
$$;
