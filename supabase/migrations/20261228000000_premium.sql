-- Phase 5: payments, Premium and what it unlocks
--
-- A payment is saved as pending before M-Pesa is asked. Only
-- settle_payment(), called after the server has asked the payment provider
-- itself, starts Premium. Premium is on exactly while now() is inside a
-- subscription, so it ends on time even if no scheduled job runs.

create type public.payment_status as enum ('pending', 'paid', 'failed', 'unconfirmed');

create table public.payments (
  id                  uuid primary key default gen_random_uuid(),
  -- Kept without the member when an account is erased: the law requires records
  user_id             uuid references public.profiles (id) on delete set null,
  plan_id             uuid not null references public.plans (id) on delete restrict,
  -- As bought: later price changes don't touch it
  plan_name           text not null,
  duration_days       integer not null check (duration_days > 0),
  amount_kes          integer not null check (amount_kes > 0),
  phone               text not null check (phone ~ '^\+254[17]\d{8}$'),
  status              public.payment_status not null default 'pending',
  failure_reason      text check (failure_reason in
                        ('cancelled', 'timeout', 'funds', 'pin', 'refused')),
  provider            text not null,
  provider_reference  text,
  receipt             text,
  checked_at          timestamptz,
  created_at          timestamptz not null default now(),
  settled_at          timestamptz,
  unique (provider, provider_reference),
  unique (provider, receipt),
  check ((status = 'paid') = (receipt is not null))
);
create index payments_user_id_idx on public.payments (user_id, created_at desc);
create index payments_pending_idx on public.payments (created_at) where status = 'pending';

alter table public.payments enable row level security;
create policy "Members can read their own payments"
  on public.payments for select to authenticated
  using (user_id = (select auth.uid()));
grant select (id, user_id, plan_id, plan_name, duration_days, amount_kes, phone, status,
              failure_reason, receipt, created_at, settled_at)
  on public.payments to authenticated;
grant all on public.payments to service_role;

create table public.subscriptions (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.profiles (id) on delete cascade,
  payment_id     uuid not null unique references public.payments (id),
  starts_at      timestamptz not null,
  ends_at        timestamptz not null check (ends_at > starts_at),
  -- Which "days before the end" reminders have gone out
  reminded_days  integer[] not null default '{}'
);
create index subscriptions_user_id_idx on public.subscriptions (user_id, ends_at desc);
create index subscriptions_ends_at_idx on public.subscriptions (ends_at);

alter table public.subscriptions enable row level security;
create policy "Members can read their own subscriptions"
  on public.subscriptions for select to authenticated
  using (user_id = (select auth.uid()));
grant select on public.subscriptions to authenticated;
grant all on public.subscriptions to service_role;

create function public.is_premium(p_user_id uuid)
returns boolean
language sql stable
set search_path = ''
as $$
  select exists (select 1 from public.subscriptions
                 where user_id = p_user_id and now() >= starts_at and now() < ends_at);
$$;

-- Saves a pending payment at today's price. Raises NG021 while another
-- request is less than 2 minutes old, and NG022 if the plan is gone or no
-- longer costs what the member was shown.
create function public.start_payment(
  p_user_id uuid, p_plan_id uuid, p_shown_price integer, p_phone text, p_provider text
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_plan public.plans;
  v_id uuid;
begin
  perform 1 from public.profiles where id = p_user_id for no key update;
  if not public.is_live_member(p_user_id) then
    raise exception 'not a live member' using errcode = 'NG006';
  end if;
  if exists (select 1 from public.payments where user_id = p_user_id and status = 'pending'
             and created_at > now() - interval '2 minutes') then
    raise exception 'a payment is already waiting' using errcode = 'NG021';
  end if;
  select * into v_plan from public.plans where id = p_plan_id and is_active;
  if not found or v_plan.price_kes <> p_shown_price then
    raise exception 'plan or price changed' using errcode = 'NG022';
  end if;
  insert into public.payments
    (user_id, plan_id, plan_name, duration_days, amount_kes, phone, provider)
  values (p_user_id, v_plan.id, v_plan.name, v_plan.duration_days, v_plan.price_kes, p_phone, p_provider)
  returning id into v_id;
  return v_id;
end;
$$;

-- Saves what the provider answered. Returns true only the first time a
-- payment turns out paid, which starts Premium: now, or when the current
-- plan ends. A late "paid" still counts after a "failed", never the reverse.
create function public.settle_payment(
  p_payment_id uuid, p_paid boolean, p_receipt text default null, p_reason text default null
)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_payment public.payments;
  v_starts timestamptz;
begin
  -- The member first, then the payment: the same order as start_payment()
  perform 1 from public.profiles
    where id = (select user_id from public.payments where id = p_payment_id) for no key update;
  select * into v_payment from public.payments where id = p_payment_id for update;
  if not found or v_payment.status = 'paid' then
    return false;
  end if;

  if not p_paid then
    update public.payments
    set status = 'failed', settled_at = coalesce(settled_at, now()),
        failure_reason = coalesce(p_reason, failure_reason)
    where id = p_payment_id;
    return false;
  end if;

  update public.payments
  set status = 'paid', receipt = p_receipt, failure_reason = null, settled_at = now()
  where id = p_payment_id;
  if v_payment.user_id is not null then
    select greatest(now(), max(ends_at)) into v_starts
      from public.subscriptions where user_id = v_payment.user_id;
    insert into public.subscriptions (user_id, payment_id, starts_at, ends_at)
    values (v_payment.user_id, p_payment_id, v_starts,
            v_starts + make_interval(days => v_payment.duration_days));
  end if;
  return true;
end;
$$;

-- Lets one caller at a time ask the provider about a payment, at most every
-- p_seconds. Returns nothing if it is paid or was asked about just now.
create function public.claim_payment_check(p_payment_id uuid, p_seconds integer)
returns setof public.payments
language sql
set search_path = ''
as $$
  update public.payments set checked_at = now()
  where id = p_payment_id and status <> 'paid' and provider_reference is not null
    and coalesce(checked_at, created_at) <= now() - make_interval(secs => p_seconds)
  returning *;
$$;

-- Payments that waited a day without an answer. A late confirmation still
-- turns them into paid.
create function public.give_up_on_payments()
returns integer
language sql
set search_path = ''
as $$
  with old as (
    update public.payments set status = 'unconfirmed'
    where status = 'pending' and created_at < now() - interval '1 day' returning 1
  )
  select count(*)::integer from old;
$$;

-- Members whose Premium ends within one of the admin-set reminder days and
-- who haven't had that reminder. Marks them, so two runs never send twice;
-- previous_days lets the caller undo that if nothing could be sent.
create function public.claim_expiry_reminders(p_limit integer)
returns table (subscription_id uuid, user_id uuid, ends_at timestamptz, previous_days integer[])
language sql
set search_path = ''
as $$
  with due as (
    select s.id, s.reminded_days as before, array_agg(d.day) as days
    from public.subscriptions s
    cross join public.app_settings a
    cross join lateral unnest(a.reminder_days_before_expiry) as d (day)
    where s.ends_at > now()
      and s.ends_at <= now() + make_interval(days => d.day)
      -- Not straight after buying a plan shorter than the reminder
      and s.starts_at < s.ends_at - make_interval(days => d.day)
      and d.day <> all (s.reminded_days)
      and public.is_live_member(s.user_id)
      and not exists (select 1 from public.subscriptions later
                      where later.user_id = s.user_id and later.ends_at > s.ends_at)
    group by s.id
    order by s.ends_at
    limit p_limit
  )
  update public.subscriptions s set reminded_days = due.before || due.days
  from due where s.id = due.id and s.reminded_days = due.before
  returning s.id, s.user_id, s.ends_at, due.before;
$$;

-- ---------------------------------------------------------------------
-- What Premium unlocks
-- ---------------------------------------------------------------------
alter table public.discovery_filters
  add column max_distance_km smallint check (max_distance_km between 1 and 500),
  add column looking_for public.looking_for[],
  add column active_recently boolean not null default false;

-- As in Phase 3, plus the Premium filters.
create or replace function public.discovery_deck(
  p_viewer_id uuid,
  p_limit integer,
  p_exclude uuid[] default '{}'
)
returns table (
  id uuid,
  first_name text,
  age integer,
  town text,
  county text,
  distance_km integer,
  is_verified boolean,
  photo_paths text[]
)
language sql stable
set search_path = ''
as $$
  with viewer as (
    select v.id, v.show_me, vt.location, vt.county_code as own_county,
           coalesce(f.min_age, 18) as min_age, coalesce(f.max_age, 100) as max_age,
           coalesce(f.all_counties, false) as all_counties, f.county_code,
           coalesce(f.verified_only, false) as verified_only,
           -- Premium filters are kept when Premium ends, but do nothing
           case when public.is_premium(v.id) then f.max_distance_km end as max_distance_km,
           case when public.is_premium(v.id) then f.looking_for end as looking_for,
           public.is_premium(v.id) and coalesce(f.active_recently, false) as active_recently
    from public.profiles v
    join public.towns vt on vt.id = v.town_id
    left join public.discovery_filters f on f.user_id = v.id
    where v.id = p_viewer_id and v.status = 'active' and v.deleted_at is null
  )
  select
    p.id,
    p.first_name,
    public.age_from(pp.date_of_birth),
    t.name,
    c.name,
    case when p.hide_distance then null
         else round(extensions.st_distance(t.location, viewer.location) / 1000)::integer end,
    p.is_verified,
    photos.paths
  from viewer
  join public.profiles p on p.status = 'active' and p.deleted_at is null and p.id <> viewer.id
  join public.profile_private pp on pp.user_id = p.id
  join public.towns t on t.id = p.town_id
  join public.counties c on c.code = t.county_code
  cross join lateral (
    select array_agg(ph.storage_path order by ph.position) as paths
    from public.photos ph where ph.user_id = p.id and ph.status = 'approved'
  ) photos
  where (viewer.all_counties
         or t.county_code = coalesce(viewer.county_code, viewer.own_county))
    and (p.is_verified or not viewer.verified_only)
    and (viewer.max_distance_km is null
         or extensions.st_dwithin(t.location, viewer.location, viewer.max_distance_km * 1000))
    and (viewer.looking_for is null or p.looking_for && viewer.looking_for)
    and (not viewer.active_recently or p.last_active_at > now() - interval '7 days')
    and public.shows_gender(viewer.show_me, p.gender)
    and public.age_from(pp.date_of_birth) between viewer.min_age and viewer.max_age
    and p.id <> all (coalesce(p_exclude, '{}'))
    and not exists (
      select 1 from public.likes l
      where l.from_id = viewer.id and l.to_id = p.id
        and (not l.is_pass or l.created_at > now() - interval '30 days')
    )
    and public.open_to_meet(p.id, viewer.id)
  order by
    (case when p.is_verified then 2 else 0 end
     + case when p.last_active_at > now() - interval '7 days' then 2 else 0 end
     + case when p.bio is not null and cardinality(photos.paths) >= 3 then 1 else 0 end) desc,
    -- By area, for hidden distances too: the area is public anyway.
    extensions.st_distance(t.location, viewer.location),
    p.last_active_at desc,
    p.id
  limit least(greatest(p_limit, 1), 20);
$$;

-- As in Phase 3, without the daily limit for Premium.
create or replace function public.send_like(p_from_id uuid, p_to_id uuid)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_limit integer;
  v_match uuid;
begin
  -- Lock both people in a fixed order, so two likes sent at the same moment
  -- can't miss each other and the daily count can't be raced.
  perform 1 from public.profiles where id in (p_from_id, p_to_id)
    order by id for no key update;

  if not public.is_live_member(p_from_id) then
    raise exception 'not a live member' using errcode = 'NG006';
  end if;

  if not exists (select 1 from public.likes
                 where from_id = p_from_id and to_id = p_to_id and not is_pass) then
    if (select status from public.profiles where id = p_from_id) = 'paused' then
      raise exception 'paused members cannot like' using errcode = 'NG017';
    end if;
    if not public.open_to_meet(p_to_id, p_from_id) then
      raise exception 'this member is not available' using errcode = 'NG016';
    end if;
    select free_daily_likes into strict v_limit from public.app_settings;
    if not public.is_premium(p_from_id)
       and public.likes_used_today(p_from_id) >= v_limit then
      raise exception 'daily like limit reached' using errcode = 'NG015', detail = v_limit::text;
    end if;

    insert into public.likes (from_id, to_id) values (p_from_id, p_to_id)
    on conflict (from_id, to_id) do update set is_pass = false, created_at = now();

    if exists (select 1 from public.likes
               where from_id = p_to_id and to_id = p_from_id and not is_pass) then
      insert into public.matches (member_a, member_b)
      values (least(p_from_id, p_to_id), greatest(p_from_id, p_to_id))
      on conflict (member_a, member_b) do nothing;
    end if;
  end if;

  select m.id into v_match from public.matches m
  where m.member_a = least(p_from_id, p_to_id)
    and m.member_b = greatest(p_from_id, p_to_id)
    and m.unmatched_at is null;
  return v_match;
end;
$$;

-- As in Phase 3, plus the Premium filters, saved only for Premium members.
drop function public.save_filters(uuid, public.gender[], integer, integer, boolean, integer, boolean);
create function public.save_filters(
  p_user_id uuid,
  p_show_me public.gender[],
  p_min_age integer,
  p_max_age integer,
  p_all_counties boolean,
  p_county_code integer,
  p_verified_only boolean,
  p_max_distance_km integer default null,
  p_looking_for public.looking_for[] default null,
  p_active_recently boolean default false
)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if not public.is_live_member(p_user_id) then
    raise exception 'not a live member' using errcode = 'NG006';
  end if;
  if p_county_code is not null and not exists (
    select 1 from public.counties where code = p_county_code and is_open
  ) then
    raise exception 'county is not open' using errcode = 'NG004';
  end if;
  update public.profiles set show_me = p_show_me where id = p_user_id;
  insert into public.discovery_filters
    (user_id, min_age, max_age, all_counties, county_code, verified_only)
  values
    (p_user_id, p_min_age, p_max_age, p_all_counties, p_county_code, p_verified_only)
  on conflict (user_id) do update set
    min_age = excluded.min_age,
    max_age = excluded.max_age,
    all_counties = excluded.all_counties,
    county_code = excluded.county_code,
    verified_only = excluded.verified_only;
  if public.is_premium(p_user_id) then
    update public.discovery_filters set
      max_distance_km = p_max_distance_km,
      looking_for = nullif(p_looking_for, '{}'),
      active_recently = coalesce(p_active_recently, false)
    where user_id = p_user_id;
  end if;
end;
$$;

-- Takes back a pass, if it was the member's latest. Premium only (NG023).
create function public.undo_pass(p_user_id uuid, p_member_id uuid)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  if not public.is_live_member(p_user_id) then
    raise exception 'not a live member' using errcode = 'NG006';
  end if;
  if not public.is_premium(p_user_id) then
    raise exception 'needs Premium' using errcode = 'NG023';
  end if;
  delete from public.likes
  where from_id = p_user_id and to_id = p_member_id and is_pass
    and created_at = (select max(created_at) from public.likes
                      where from_id = p_user_id and is_pass);
  return found;
end;
$$;

-- People who like this member and can be liked back. The count everyone
-- sees is the length of this list, so Premium shows exactly what the count
-- promised. People the member passed stay in both: a count that dropped
-- after a pass would give away who it was.
create function public.waiting_likes(p_user_id uuid)
returns table (from_id uuid, liked_at timestamptz)
language sql stable
set search_path = ''
as $$
  select l.from_id, l.created_at
  from public.likes l
  where l.to_id = p_user_id and not l.is_pass
    and public.open_to_meet(l.from_id, p_user_id)
    and not exists (select 1 from public.likes mine
                    where mine.from_id = p_user_id and mine.to_id = l.from_id
                      and not mine.is_pass);
$$;

create or replace function public.waiting_likes_count(p_user_id uuid)
returns integer
language sql stable
set search_path = ''
as $$
  select count(*)::integer from public.waiting_likes(p_user_id);
$$;

create function public.people_who_like(p_user_id uuid, p_limit integer)
returns table (
  member_id uuid, first_name text, age integer, town text, is_verified boolean, photo_path text
)
language plpgsql stable
set search_path = ''
as $$
begin
  if not public.is_premium(p_user_id) then
    raise exception 'needs Premium' using errcode = 'NG023';
  end if;
  return query
  select p.id, p.first_name, public.age_from(pp.date_of_birth), t.name, p.is_verified,
         (select ph.storage_path from public.photos ph
          where ph.user_id = p.id and ph.status = 'approved' order by ph.position limit 1)
  from public.waiting_likes(p_user_id) w
  join public.profiles p on p.id = w.from_id
  join public.profile_private pp on pp.user_id = p.id
  join public.towns t on t.id = p.town_id
  order by w.liked_at desc, p.id
  limit least(greatest(p_limit, 1), 200);
end;
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'is_premium(uuid)', 'start_payment(uuid, uuid, integer, text, text)',
    'settle_payment(uuid, boolean, text, text)', 'claim_payment_check(uuid, integer)',
    'give_up_on_payments()', 'claim_expiry_reminders(integer)',
    'save_filters(uuid, public.gender[], integer, integer, boolean, integer, boolean, integer, public.looking_for[], boolean)',
    'undo_pass(uuid, uuid)', 'waiting_likes(uuid)', 'people_who_like(uuid, integer)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end;
$$;
