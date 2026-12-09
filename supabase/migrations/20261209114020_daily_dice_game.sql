-- Five free daily dice rolls. All outcomes and credits are server-authoritative.
-- Quarter Points are preserved separately; completed whole Points enter the existing
-- ledger. No existing gift prices, balances, redemption functions or tables change.
create schema wenik_game_private;
revoke all on schema wenik_game_private from public,anon,authenticated;
grant usage on schema wenik_game_private to authenticated;

create table wenik_game_private.dice_totals (
  customer_id uuid primary key references public.customers(id) on delete cascade,
  quarters bigint not null default 0 check (quarters>=0)
);
create table wenik_game_private.dice_rolls (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  request_id uuid not null,
  game_day date not null,
  roll_number smallint not null check (roll_number between 1 and 5),
  die smallint not null check (die between 1 and 6),
  ledger_entry_id uuid unique references public.points_ledger(id),
  created_at timestamptz not null default now(),
  unique(customer_id,request_id),
  unique(customer_id,game_day,roll_number)
);
alter table wenik_game_private.dice_totals enable row level security;
alter table wenik_game_private.dice_rolls enable row level security;
revoke all on wenik_game_private.dice_totals,wenik_game_private.dice_rolls from public,anon,authenticated;

create function wenik_game_private.status_for(p_customer uuid)
returns jsonb language sql stable security invoker set search_path=''
as $$
  with day as (select (statement_timestamp() at time zone 'Asia/Beirut')::date d),
  rolls as (select r.* from wenik_game_private.dice_rolls r,day where r.customer_id=p_customer and r.game_day=day.d)
  select jsonb_build_object(
    'daily_limit',5,
    'game_day',(select d from day),
    'resets_at',((select d from day)+1)::timestamp at time zone 'Asia/Beirut',
    'rolls_remaining',5-(select count(*) from rolls),
    'today_points',(select coalesce(sum(die),0)::numeric/4 from rolls),
    'balance',(select coalesce(sum(points),0) from public.points_ledger where customer_id=p_customer)
      +coalesce((select mod(quarters,4)::numeric/4 from wenik_game_private.dice_totals where customer_id=p_customer),0),
    'rolls',(select coalesce(jsonb_agg(jsonb_build_object('die',die,'points',die::numeric/4,'roll_number',roll_number) order by roll_number),'[]'::jsonb) from rolls)
  );
$$;
revoke all on function wenik_game_private.status_for(uuid) from public,anon,authenticated;

create function wenik_game_private.status_impl()
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_customer uuid;
begin
  if auth.uid() is null then raise exception 'AUTHENTICATION_REQUIRED'; end if;
  select id into v_customer from public.customers where auth_user_id=auth.uid() and status='active' limit 1;
  if v_customer is null then raise exception 'CUSTOMER_NOT_FOUND'; end if;
  return wenik_game_private.status_for(v_customer);
end;
$$;
revoke all on function wenik_game_private.status_impl() from public,anon,authenticated;
grant execute on function wenik_game_private.status_impl() to authenticated;

create function wenik_game_private.roll_impl(p_request_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  v_customer uuid; v_day date; v_count int; v_die smallint; v_byte int;
  v_old bigint; v_credit int; v_ledger uuid; v_previous wenik_game_private.dice_rolls%rowtype;
begin
  if auth.uid() is null then raise exception 'AUTHENTICATION_REQUIRED'; end if;
  if p_request_id is null then raise exception 'REQUEST_ID_REQUIRED'; end if;
  -- The same customer row is locked by existing gift spending: concurrent tabs,
  -- rolls and redemptions cannot race or double-credit.
  select id into v_customer from public.customers
  where auth_user_id=auth.uid() and status='active' limit 1 for update;
  if v_customer is null then raise exception 'CUSTOMER_NOT_FOUND'; end if;
  select * into v_previous from wenik_game_private.dice_rolls
  where customer_id=v_customer and request_id=p_request_id;
  if found then
    return wenik_game_private.status_for(v_customer)||jsonb_build_object(
      'die',v_previous.die,'awarded_points',v_previous.die::numeric/4,
      'replayed',true,'roll_id',v_previous.id,'request_id',p_request_id);
  end if;
  v_day:=(clock_timestamp() at time zone 'Asia/Beirut')::date;
  select count(*) into v_count from wenik_game_private.dice_rolls where customer_id=v_customer and game_day=v_day;
  if v_count>=5 then return wenik_game_private.status_for(v_customer)||jsonb_build_object('limit_reached',true); end if;
  -- Rejection sampling avoids modulo bias and does not expose a client seed.
  loop
    v_byte:=get_byte(extensions.gen_random_bytes(1),0);
    exit when v_byte<252;
  end loop;
  v_die:=1+mod(v_byte,6);
  insert into wenik_game_private.dice_totals(customer_id) values(v_customer) on conflict do nothing;
  select quarters into v_old from wenik_game_private.dice_totals where customer_id=v_customer for update;
  v_credit:=((v_old+v_die)/4-v_old/4)::int;
  if v_credit>0 then
    insert into public.points_ledger(customer_id,entry_type,points)
    values(v_customer,'earn',v_credit) returning id into v_ledger;
  end if;
  update wenik_game_private.dice_totals set quarters=quarters+v_die where customer_id=v_customer;
  insert into wenik_game_private.dice_rolls(customer_id,request_id,game_day,roll_number,die,ledger_entry_id)
  values(v_customer,p_request_id,v_day,v_count+1,v_die,v_ledger);
  return wenik_game_private.status_for(v_customer)||jsonb_build_object(
    'die',v_die,'awarded_points',v_die::numeric/4,'replayed',false,'request_id',p_request_id);
end;
$$;
revoke all on function wenik_game_private.roll_impl(uuid) from public,anon,authenticated;
grant execute on function wenik_game_private.roll_impl(uuid) to authenticated;

create function wenik_game_private.balance_exact_impl()
returns numeric language sql stable security definer set search_path=''
as $$
  select coalesce((select sum(p.points) from public.points_ledger p join public.customers c on c.id=p.customer_id where c.auth_user_id=auth.uid()),0)
  +coalesce((select sum(mod(t.quarters,4))::numeric/4 from wenik_game_private.dice_totals t join public.customers c on c.id=t.customer_id where c.auth_user_id=auth.uid()),0)
  where auth.uid() is not null;
$$;
revoke all on function wenik_game_private.balance_exact_impl() from public,anon,authenticated;
grant execute on function wenik_game_private.balance_exact_impl() to authenticated;

-- Only invoker wrappers are exposed to PostgREST; private privileged functions
-- authenticate the caller and accept no customer, die, date or points arguments.
create function public.customer_dice_status()
returns jsonb language sql security invoker set search_path=''
as $$ select wenik_game_private.status_impl(); $$;
create function public.customer_roll_dice(p_request_id uuid)
returns jsonb language sql security invoker set search_path=''
as $$ select wenik_game_private.roll_impl(p_request_id); $$;
create function public.wenik_customer_points_balance_exact()
returns numeric language sql stable security invoker set search_path=''
as $$ select wenik_game_private.balance_exact_impl(); $$;
revoke all on function public.customer_dice_status(),public.customer_roll_dice(uuid),public.wenik_customer_points_balance_exact() from public,anon,authenticated;
grant execute on function public.customer_dice_status(),public.customer_roll_dice(uuid),public.wenik_customer_points_balance_exact() to authenticated;
