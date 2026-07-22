-- SHWA security hardening migration (applied 2026-07-22).
-- Enforces order integrity server-side so direct API calls cannot cheat the flow.

-- ========== 1. Validate every new order against live settings ==========
-- Stops fake rates/amounts, wrong deposit addresses, orders while paused,
-- out-of-limit orders, and open-order spam.
create or replace function public.validate_new_order()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  s public.settings%rowtype;
  expected_rate numeric;
  expected_wallet text;
  open_count int;
begin
  select * into s from public.settings where id = 1;

  if not s.live then
    raise exception 'Swaps are currently paused';
  end if;

  if new.status <> 'pending_deposit' then
    raise exception 'New orders must start as pending_deposit';
  end if;

  if new.asset = 'ETH' and new.network <> 'base' then
    raise exception 'ETH is only supported on Base';
  end if;

  expected_rate := case new.asset
    when 'ETH' then s.rate_eth_zmw
    when 'USDC' then s.rate_usdc_zmw
    when 'USDT' then s.rate_usdt_zmw
  end;
  if new.rate_zmw is distinct from expected_rate then
    raise exception 'Rate does not match the current rate. Please refresh and try again.';
  end if;

  if abs(new.amount_zmw - new.amount_crypto * new.rate_zmw) > 0.01 then
    raise exception 'Kwacha amount does not match amount times rate';
  end if;

  if new.amount_zmw < s.min_zmw or new.amount_zmw > s.max_zmw then
    raise exception 'Order value is outside the allowed limits';
  end if;

  expected_wallet := case new.network
    when 'base' then s.wallet_base
    when 'solana' then s.wallet_solana
  end;
  if expected_wallet is null or new.deposit_address is distinct from expected_wallet then
    raise exception 'Deposit address mismatch. Please refresh and try again.';
  end if;

  select count(*) into open_count from public.orders
  where user_id = new.user_id and status in ('pending_deposit', 'deposit_marked');
  if open_count >= 5 then
    raise exception 'Too many open orders. Complete or cancel existing orders first.';
  end if;

  -- These fields are set later in the flow, never at creation
  new.tx_hash := null;
  new.payout_ref := null;
  return new;
end;
$$;

drop trigger if exists orders_validate on public.orders;
create trigger orders_validate before insert on public.orders
  for each row execute function public.validate_new_order();

-- ========== 2. Tighten update rules: field-level locks ==========
-- tx_hash: only the owner, only when marking the deposit sent.
-- payout_ref: only admin, only when marking Kwacha sent.
-- Mobile money details: only the owner, only before the deposit is marked sent.
create or replace function public.enforce_order_transition()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  admin boolean := public.is_admin();
begin
  -- Core order details never change after creation
  if new.user_id <> old.user_id or new.asset <> old.asset or new.network <> old.network
     or new.amount_crypto <> old.amount_crypto or new.rate_zmw <> old.rate_zmw
     or new.amount_zmw <> old.amount_zmw or new.deposit_address <> old.deposit_address
     or new.created_at <> old.created_at then
    raise exception 'Order details are locked';
  end if;

  if new.tx_hash is distinct from old.tx_hash then
    if admin or old.status <> 'pending_deposit' or new.status <> 'deposit_marked' then
      raise exception 'Transaction hash can only be set when marking the deposit as sent';
    end if;
  end if;

  if new.payout_ref is distinct from old.payout_ref then
    if not admin or old.status <> 'deposit_confirmed' or new.status <> 'paid' then
      raise exception 'Payout reference can only be set by admin when marking Kwacha sent';
    end if;
  end if;

  if new.momo_provider is distinct from old.momo_provider
     or new.momo_number is distinct from old.momo_number
     or new.momo_name is distinct from old.momo_name then
    if old.status <> 'pending_deposit' or old.user_id <> auth.uid() then
      raise exception 'Mobile money details are locked once the deposit is marked sent';
    end if;
  end if;

  if old.status = new.status then
    return new;
  end if;

  if admin then
    if (old.status = 'deposit_marked' and new.status = 'deposit_confirmed')
       or (old.status = 'deposit_confirmed' and new.status = 'paid')
       or (old.status in ('pending_deposit', 'deposit_marked') and new.status = 'cancelled') then
      return new;
    end if;
    raise exception 'Invalid admin transition from % to %', old.status, new.status;
  else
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

-- ========== 3. Event log: users cannot impersonate admin ==========
drop policy "events insert own or admin" on public.order_events;
create policy "events insert own or admin" on public.order_events
  for insert with check (
    (public.is_admin() and actor in ('admin', 'system'))
    or (
      actor = 'user'
      and exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid())
    )
  );
