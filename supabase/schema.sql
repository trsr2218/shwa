-- SHWA database schema. Run this whole file once in the Supabase SQL Editor.

-- ========== PROFILES ==========
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  phone text,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

-- Auto-create a profile row when a user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone)
  values (
    new.id,
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'phone'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Helper used by RLS policies
create or replace function public.is_admin()
returns boolean
language sql
security definer set search_path = public
stable
as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;

-- ========== SETTINGS (single row, id = 1) ==========
create table public.settings (
  id int primary key check (id = 1),
  rate_eth_zmw numeric not null default 0,
  rate_usdc_zmw numeric not null default 0,
  rate_usdt_zmw numeric not null default 0,
  wallet_base text,
  wallet_solana text,
  min_zmw numeric not null default 50,
  max_zmw numeric not null default 50000,
  live boolean not null default false,
  updated_at timestamptz not null default now()
);

insert into public.settings (id) values (1);

-- ========== ORDERS ==========
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id),
  asset text not null check (asset in ('ETH', 'USDC', 'USDT')),
  network text not null check (network in ('base', 'solana')),
  amount_crypto numeric not null check (amount_crypto > 0),
  rate_zmw numeric not null check (rate_zmw > 0),
  amount_zmw numeric not null check (amount_zmw > 0),
  momo_provider text not null check (momo_provider in ('airtel', 'mtn', 'zamtel')),
  momo_number text not null,
  momo_name text not null,
  deposit_address text not null,
  tx_hash text,
  payout_ref text,
  status text not null default 'pending_deposit' check (
    status in ('pending_deposit', 'deposit_marked', 'deposit_confirmed', 'paid', 'completed', 'cancelled')
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index orders_user_idx on public.orders (user_id, created_at desc);
create index orders_status_idx on public.orders (status, created_at desc);

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger orders_touch before update on public.orders
  for each row execute function public.touch_updated_at();

-- Enforce the status flow so users cannot skip steps or edit locked fields
create or replace function public.enforce_order_transition()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  admin boolean := public.is_admin();
begin
  -- Locked fields never change after creation
  if new.user_id <> old.user_id or new.asset <> old.asset or new.network <> old.network
     or new.amount_crypto <> old.amount_crypto or new.rate_zmw <> old.rate_zmw
     or new.amount_zmw <> old.amount_zmw or new.deposit_address <> old.deposit_address then
    raise exception 'Order details are locked';
  end if;

  if old.status = new.status then
    return new;
  end if;

  if admin then
    -- Admin transitions
    if (old.status = 'deposit_marked' and new.status = 'deposit_confirmed')
       or (old.status = 'deposit_confirmed' and new.status = 'paid')
       or (old.status in ('pending_deposit', 'deposit_marked') and new.status = 'cancelled') then
      return new;
    end if;
    raise exception 'Invalid admin transition from % to %', old.status, new.status;
  else
    -- User transitions (only on own order)
    if old.user_id <> auth.uid() then
      raise exception 'Not your order';
    end if;
    if (old.status = 'pending_deposit' and new.status = 'deposit_marked')
       or (old.status = 'pending_deposit' and new.status = 'cancelled')
       or (old.status = 'paid' and new.status = 'completed') then
      return new;
    end if;
    raise exception 'Invalid transition from % to %', old.status, new.status;
  end if;
end;
$$;

create trigger orders_transition before update on public.orders
  for each row execute function public.enforce_order_transition();

-- ========== ORDER EVENTS (evidence trail, append-only) ==========
create table public.order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  actor text not null check (actor in ('user', 'admin', 'system')),
  action text not null,
  note text,
  created_at timestamptz not null default now()
);

create index order_events_order_idx on public.order_events (order_id, created_at);

-- ========== ROW LEVEL SECURITY ==========
alter table public.profiles enable row level security;
alter table public.settings enable row level security;
alter table public.orders enable row level security;
alter table public.order_events enable row level security;

-- Profiles: read own (or admin reads all); users may update own name/phone
create policy "profiles read own or admin" on public.profiles
  for select using (id = auth.uid() or public.is_admin());
create policy "profiles update own" on public.profiles
  for update using (id = auth.uid())
  with check (id = auth.uid() and is_admin = (select p.is_admin from public.profiles p where p.id = auth.uid()));

-- Settings: any signed-in user can read (rates + deposit address); only admin writes
create policy "settings read" on public.settings
  for select using (auth.role() = 'authenticated');
create policy "settings admin write" on public.settings
  for update using (public.is_admin());

-- Orders: users create and see their own; admin sees all; updates guarded by trigger
create policy "orders insert own" on public.orders
  for insert with check (user_id = auth.uid());
create policy "orders read own or admin" on public.orders
  for select using (user_id = auth.uid() or public.is_admin());
create policy "orders update own or admin" on public.orders
  for update using (user_id = auth.uid() or public.is_admin());

-- Events: append-only by order owner or admin; no update/delete policies means immutable
create policy "events read own or admin" on public.order_events
  for select using (
    public.is_admin()
    or exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid())
  );
create policy "events insert own or admin" on public.order_events
  for insert with check (
    public.is_admin()
    or exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid())
  );
