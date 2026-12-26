-- Phase 6: staff, moderation, the audit log, refunds and manual Premium
--
-- Every staff_* function checks the staff member's role itself and writes
-- the audit log in the same transaction, so nothing can be done without a
-- trace. Only the server can call them, after checking the session and the
-- authenticator code. Errors:
--   NG030 not staff, or not allowed for this role
--   NG031 a suspected minor: only the owner decides
--   NG032 this problem can't end in a warning
--   NG033 staff accounts can't be moderated here (only by the owner; never your own)
--   NG034 nothing to do: already done, or not there any more
--   NG035 there must always be an owner

-- ---------------------------------------------------------------------
-- staff and audit_log
-- ---------------------------------------------------------------------
create type public.staff_role as enum ('owner', 'admin', 'moderator');

create table public.staff (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  name        text not null check (char_length(btrim(name)) between 2 and 60),
  role        public.staff_role not null,
  created_at  timestamptz not null default now()
);
alter table public.staff enable row level security;
-- No policies and no grants to members: server only.
revoke all on public.staff from anon, authenticated;
grant all on public.staff to service_role;

create table public.audit_log (
  id           bigint generated always as identity primary key,
  -- Copied, not linked: entries outlive the staff member and the target
  staff_id     uuid,
  staff_name   text not null,
  action       text not null,
  target_kind  text not null,
  target_id    text,
  reason       text,
  detail       jsonb not null default '{}',
  created_at   timestamptz not null default now()
);
create index audit_log_target_idx on public.audit_log (target_id, id desc);
alter table public.audit_log enable row level security;
revoke all on public.audit_log from anon, authenticated, service_role;
grant select, insert on public.audit_log to service_role;

-- Not even the database owner changes or removes an entry by accident.
create function public.refuse_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception '% entries cannot be changed', tg_table_name using errcode = '42501';
end;
$$;
create trigger audit_log_is_final
  before update or delete or truncate on public.audit_log
  for each statement execute function public.refuse_change();

-- ---------------------------------------------------------------------
-- moderation_actions: one member's record. Erased with the account.
-- ---------------------------------------------------------------------
create table public.moderation_actions (
  id          uuid primary key default gen_random_uuid(),
  member_id   uuid not null references public.profiles (id) on delete cascade,
  staff_id    uuid references public.staff (user_id) on delete set null,
  staff_name  text not null,
  action      text not null check (action in
                ('warn', 'suspend', 'ban', 'lift', 'remove_bio', 'remove_photo', 'verify', 'refuse_selfie')),
  category    text check (category in ('under_18', 'selling', 'scam', 'threats', 'harassment',
                'explicit', 'contact', 'other')),
  reason      text not null check (char_length(reason) between 5 and 500),
  created_at  timestamptz not null default now()
);
create index moderation_actions_member_idx on public.moderation_actions (member_id, created_at desc);
alter table public.moderation_actions enable row level security;
revoke all on public.moderation_actions from anon, authenticated, service_role;
grant select, insert on public.moderation_actions to service_role;

-- ---------------------------------------------------------------------
-- member_holds: why an account is suspended or banned, and until when.
-- Never readable by members: a suspected minor isn't told why.
-- ---------------------------------------------------------------------
create table public.member_holds (
  user_id          uuid primary key references public.profiles (id) on delete cascade,
  category         text not null,
  previous_status  public.member_status not null check (previous_status not in ('suspended', 'banned')),
  until            timestamptz, -- null: until staff decide
  created_at       timestamptz not null default now()
);
alter table public.member_holds enable row level security;
revoke all on public.member_holds from anon, authenticated;
grant all on public.member_holds to service_role;

-- So far only "may be under 18" reports could suspend anyone.
insert into public.member_holds (user_id, category, previous_status)
select id, 'under_18', 'active' from public.profiles where status in ('suspended', 'banned');

-- ---------------------------------------------------------------------
-- member_notices: what moderators tell a member, shown in the app once
-- ---------------------------------------------------------------------
create table public.member_notices (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  kind        text not null check (kind in
                ('warning', 'photo_removed', 'bio_removed', 'report_reviewed', 'scam_match', 'selfie_refused')),
  category    text,
  about_name  text,
  created_at  timestamptz not null default now(),
  seen_at     timestamptz
);
create index member_notices_unseen_idx on public.member_notices (user_id, created_at) where seen_at is null;
alter table public.member_notices enable row level security;
create policy "Members can read their own notices"
  on public.member_notices for select to authenticated
  using (user_id = (select auth.uid()));
revoke all on public.member_notices from anon, authenticated;
grant select on public.member_notices to authenticated;
grant all on public.member_notices to service_role;

-- ---------------------------------------------------------------------
-- Premium given by hand, kept apart from payments; and refunds
-- ---------------------------------------------------------------------
create table public.premium_grants (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  days        integer not null check (days between 1 and 366),
  reason      text not null check (char_length(reason) between 5 and 500),
  staff_name  text not null,
  created_at  timestamptz not null default now()
);
create index premium_grants_user_idx on public.premium_grants (user_id);
alter table public.premium_grants enable row level security;
revoke all on public.premium_grants from anon, authenticated, service_role;
grant select, insert on public.premium_grants to service_role;

alter table public.subscriptions
  alter column payment_id drop not null,
  add column grant_id uuid unique references public.premium_grants (id),
  add check (num_nonnulls(payment_id, grant_id) = 1);

alter table public.payments
  add column refunded_at timestamptz,
  add column refund_receipt text,
  add check (refunded_at is null or status = 'paid');
grant select (refunded_at) on public.payments to authenticated;

-- ---------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------
create function public.staff_check(p_staff_id uuid, p_admin boolean default false)
returns public.staff
language plpgsql stable
set search_path = ''
as $$
declare
  v_staff public.staff;
begin
  select * into v_staff from public.staff where user_id = p_staff_id;
  if not found or (p_admin and v_staff.role = 'moderator') then
    raise exception 'not allowed' using errcode = 'NG030';
  end if;
  return v_staff;
end;
$$;

create function public.audit(
  p_staff public.staff, p_action text, p_kind text, p_target text,
  p_reason text default null, p_detail jsonb default '{}'
)
returns void
language sql
set search_path = ''
as $$
  insert into public.audit_log (staff_id, staff_name, action, target_kind, target_id, reason, detail)
  values (p_staff.user_id, p_staff.name, p_action, p_kind, p_target, p_reason, p_detail);
$$;

-- The login's phone number. Owner rights, because the server role can't
-- read auth.users; only the staff functions below use these two.
create function public.login_phone(p_user_id uuid)
returns text
language sql stable security definer
set search_path = ''
as $$ select '+' || ltrim(phone, '+') from auth.users where id = p_user_id; $$;

create function public.login_by_phone(p_phone text)
returns uuid
language sql stable security definer
set search_path = ''
as $$ select id from auth.users where phone = ltrim(p_phone, '+'); $$;

-- Moderators see the last three digits only.
create function public.phone_for(p_role public.staff_role, p_phone text)
returns text
language sql immutable
set search_path = ''
as $$
  select case when p_role = 'moderator' then '+254 ••• ••• ' || right(p_phone, 3) else p_phone end;
$$;

create function public.notify_member(
  p_user_id uuid, p_kind text, p_category text default null, p_about text default null
)
returns void
language sql
set search_path = ''
as $$
  insert into public.member_notices (user_id, kind, category, about_name)
  select id, p_kind, p_category, p_about from public.profiles where id = p_user_id;
$$;

-- Ends suspensions whose time is up: one member's, or everyone's.
create function public.lift_due_suspensions(p_user_id uuid default null)
returns integer
language sql
set search_path = ''
as $$
  with due as (
    delete from public.member_holds h using public.profiles p
    where p.id = h.user_id and p.status = 'suspended' and h.until <= now()
      and (p_user_id is null or h.user_id = p_user_id)
    returning h.user_id, h.previous_status
  ), lifted as (
    update public.profiles p set status = due.previous_status from due where p.id = due.user_id returning 1
  )
  select count(*)::integer from lifted;
$$;

-- As in Phase 4, and the hold is recorded too.
create function public.hold_suspected_minor()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'suspended' and old.status not in ('suspended', 'banned') then
    insert into public.member_holds (user_id, category, previous_status)
    values (new.id, 'under_18', old.status)
    on conflict (user_id) do nothing;
  end if;
  return null;
end;
$$;
-- Any suspension nobody explained (report_member's, or one made by hand in
-- the database) waits for the owner. staff_moderate() records its own first.
create trigger profiles_hold_suspected_minor
  after update of status on public.profiles
  for each row execute function public.hold_suspected_minor();

-- ---------------------------------------------------------------------
-- Moderation
-- ---------------------------------------------------------------------
create or replace view public.moderation_queue with (security_invoker = true) as
  select 'report'::text as kind, r.id, r.reported_id as member_id, r.reported_name as member_name,
         r.reason::text as reason, r.reason = 'under_18' as urgent, r.created_at
  from public.reports r where r.status = 'open'
  union all
  select 'message', f.id, f.sender_id, f.sender_name,
         array_to_string(f.kinds, ', '), false, f.created_at
  from public.message_flags f where f.status = 'open'
  union all
  select 'photo', ph.id, p.id, p.first_name, null, false, ph.created_at
  from public.photos ph join public.profiles p on p.id = ph.user_id
  where ph.status = 'pending' and p.deleted_at is null and p.status <> 'banned'
  union all
  select 'selfie', v.id, p.id, p.first_name, v.reason, false, v.created_at
  from public.verifications v join public.profiles p on p.id = v.user_id
  where v.status = 'review' and p.deleted_at is null and p.status <> 'banned'
  union all
  -- Suspected minors waiting for the owner, once no report is left open
  select 'hold', p.id, p.id, p.first_name, h.category, true, h.created_at
  from public.member_holds h join public.profiles p on p.id = h.user_id
  where h.category = 'under_18' and p.status = 'suspended'
    and not exists (select 1 from public.reports r
                    where r.reported_id = p.id and r.status = 'open' and r.reason = 'under_18')
  order by urgent desc, created_at;

-- Warn, suspend, ban, or lift a suspension or ban.
create function public.staff_moderate(
  p_staff_id uuid, p_member_id uuid, p_action text, p_category text, p_reason text
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_staff public.staff := public.staff_check(p_staff_id);
  v_member public.profiles;
  v_hold public.member_holds;
  v_reason text := btrim(p_reason);
begin
  select * into v_member from public.profiles where id = p_member_id for update;
  if not found or p_action not in ('warn', 'suspend', 'ban', 'lift') then
    raise exception 'nothing to do' using errcode = 'NG034';
  end if;
  if p_member_id = p_staff_id
     or (v_staff.role <> 'owner' and exists (select 1 from public.staff where user_id = p_member_id)) then
    raise exception 'staff account' using errcode = 'NG033';
  end if;
  select * into v_hold from public.member_holds where user_id = p_member_id;

  -- A suspected minor stays suspended until the owner has decided, and only
  -- the owner confirms that someone is a minor.
  if v_staff.role <> 'owner'
     and (v_hold.category = 'under_18' or (p_action = 'ban' and p_category = 'under_18')) then
    raise exception 'only the owner decides' using errcode = 'NG031';
  end if;
  if p_action = 'warn' and p_category in ('under_18', 'selling', 'scam', 'threats') then
    raise exception 'too serious for a warning' using errcode = 'NG032';
  end if;

  if p_action = 'lift' then
    if v_member.status not in ('suspended', 'banned') then
      raise exception 'nothing to lift' using errcode = 'NG034';
    end if;
    if v_member.status = 'banned' and v_staff.role = 'moderator' then
      raise exception 'not allowed' using errcode = 'NG030';
    end if;
    update public.profiles set status = v_hold.previous_status where id = p_member_id;
    delete from public.member_holds where user_id = p_member_id;
  elsif p_action = 'warn' then
    perform public.notify_member(p_member_id, 'warning', p_category);
  else
    if v_member.status = 'banned' or (p_action = 'suspend' and v_member.status = 'suspended') then
      raise exception 'already done' using errcode = 'NG034';
    end if;
    insert into public.member_holds (user_id, category, previous_status, until)
    values (p_member_id, p_category, coalesce(v_hold.previous_status, v_member.status),
            case when p_action = 'suspend' and p_category <> 'under_18' then now() + interval '7 days' end)
    on conflict (user_id) do update set category = excluded.category, until = excluded.until;
    update public.profiles
    set status = case when p_action = 'ban' then 'banned' else 'suspended' end::public.member_status
    where id = p_member_id;
  end if;

  insert into public.moderation_actions (member_id, staff_id, staff_name, action, category, reason)
  values (p_member_id, v_staff.user_id, v_staff.name, p_action,
          case when p_action = 'lift' then null else p_category end, v_reason);
  perform public.audit(v_staff, p_action, 'member', p_member_id::text, v_reason,
                       jsonb_build_object('category', p_category));

  if p_action = 'ban' then
    -- Nothing about this member is left to decide
    perform public.notify_member(reporter_id, 'report_reviewed')
      from public.reports where reported_id = p_member_id and status = 'open';
    update public.reports set status = 'closed', closed_at = now()
      where reported_id = p_member_id and status = 'open';
    update public.message_flags set status = 'closed', closed_at = now()
      where sender_id = p_member_id and status = 'open';
    if p_category = 'scam' then
      perform public.notify_member(
          case when member_a = p_member_id then member_b else member_a end,
          'scam_match', null, v_member.first_name)
        from public.matches
        where p_member_id in (member_a, member_b)
          and (unmatched_at is null or unmatched_at > now() - interval '30 days');
    end if;
  end if;
end;
$$;

-- Decides a report or a flagged message: dismiss it, or act on the member.
create function public.staff_decide_case(
  p_staff_id uuid, p_kind text, p_case_id uuid, p_action text, p_category text, p_reason text
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_staff public.staff := public.staff_check(p_staff_id);
  v_member uuid;
  v_reporter uuid;
  v_minor boolean := false;
begin
  if p_kind = 'report' then
    select reported_id, reporter_id, reason = 'under_18' into v_member, v_reporter, v_minor
      from public.reports where id = p_case_id and status = 'open' for update;
  elsif p_kind = 'message' then
    select sender_id into v_member
      from public.message_flags where id = p_case_id and status = 'open' for update;
  end if;
  if not found or p_kind not in ('report', 'message') then
    raise exception 'case is closed' using errcode = 'NG034';
  end if;
  if char_length(btrim(p_reason)) < 5 then
    raise exception 'a reason is needed' using errcode = '23514';
  end if;

  if p_action = 'dismiss' then
    if v_minor and exists (select 1 from public.member_holds
                           where user_id = v_member and category = 'under_18') then
      if v_staff.role <> 'owner' then
        raise exception 'only the owner decides' using errcode = 'NG031';
      end if;
      -- The last such report dismissed: the member gets their account back
      if not exists (select 1 from public.reports where reported_id = v_member and status = 'open'
                     and reason = 'under_18' and id <> p_case_id) then
        perform public.staff_moderate(p_staff_id, v_member, 'lift', null, p_reason);
      end if;
    end if;
    perform public.audit(v_staff, 'dismiss', p_kind, p_case_id::text, btrim(p_reason),
                         jsonb_build_object('member_id', v_member));
  else
    perform public.staff_moderate(p_staff_id, v_member, p_action, p_category, p_reason);
    perform public.audit(v_staff, 'uphold', p_kind, p_case_id::text, btrim(p_reason),
                         jsonb_build_object('member_id', v_member, 'action', p_action));
  end if;

  -- A ban has already closed it and told the reporter
  if p_kind = 'report' then
    update public.reports set status = 'closed', closed_at = now()
      where id = p_case_id and status = 'open';
    if found then
      perform public.notify_member(v_reporter, 'report_reviewed');
    end if;
  else
    update public.message_flags set status = 'closed', closed_at = now()
      where id = p_case_id and status = 'open';
  end if;
end;
$$;

-- Approves a waiting photo, or removes any photo. Returns the path of the
-- file to delete when removed.
create function public.staff_decide_photo(
  p_staff_id uuid, p_photo_id uuid, p_approve boolean, p_reason text
)
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_staff public.staff := public.staff_check(p_staff_id);
  v_photo public.photos;
begin
  perform 1 from public.profiles
    where id = (select user_id from public.photos where id = p_photo_id) for update;
  select * into v_photo from public.photos where id = p_photo_id;
  if not found or (p_approve and v_photo.status <> 'pending') then
    raise exception 'photo already decided' using errcode = 'NG034';
  end if;
  if p_approve then
    update public.photos set status = 'approved' where id = p_photo_id;
    perform public.audit(v_staff, 'approve_photo', 'photo', p_photo_id::text, null,
                         jsonb_build_object('member_id', v_photo.user_id));
    return null;
  end if;
  insert into public.moderation_actions (member_id, staff_id, staff_name, action, reason)
  values (v_photo.user_id, v_staff.user_id, v_staff.name, 'remove_photo', btrim(p_reason));
  delete from public.photos where id = p_photo_id;
  update public.photos set position = position - 1
  where user_id = v_photo.user_id and position > v_photo.position;
  perform public.notify_member(v_photo.user_id, 'photo_removed');
  perform public.audit(v_staff, 'remove_photo', 'photo', p_photo_id::text, btrim(p_reason),
                       jsonb_build_object('member_id', v_photo.user_id));
  return v_photo.storage_path;
end;
$$;

create function public.staff_remove_bio(p_staff_id uuid, p_member_id uuid, p_reason text)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_staff public.staff := public.staff_check(p_staff_id);
begin
  update public.profiles set bio = null where id = p_member_id and bio is not null;
  if not found then
    raise exception 'no bio' using errcode = 'NG034';
  end if;
  insert into public.moderation_actions (member_id, staff_id, staff_name, action, reason)
  values (p_member_id, v_staff.user_id, v_staff.name, 'remove_bio', btrim(p_reason));
  perform public.notify_member(p_member_id, 'bio_removed');
  perform public.audit(v_staff, 'remove_bio', 'member', p_member_id::text, btrim(p_reason));
end;
$$;

-- Settles a selfie check the provider was unsure about. Nothing else can be
-- turned into a pass here.
create function public.staff_decide_selfie(
  p_staff_id uuid, p_verification_id uuid, p_pass boolean, p_reason text
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_staff public.staff := public.staff_check(p_staff_id);
  v_check public.verifications;
begin
  select * into v_check from public.verifications where id = p_verification_id for update;
  if not found or v_check.status <> 'review' then
    raise exception 'already decided' using errcode = 'NG034';
  end if;
  insert into public.moderation_actions (member_id, staff_id, staff_name, action, reason)
  values (v_check.user_id, v_staff.user_id, v_staff.name,
          case when p_pass then 'verify' else 'refuse_selfie' end, btrim(p_reason));
  perform public.record_verification_result(v_check.provider, v_check.job_id,
    case when p_pass then 'passed' else 'refused' end::public.verification_status, null);
  if not p_pass then
    perform public.notify_member(v_check.user_id, 'selfie_refused');
  end if;
  perform public.audit(v_staff, case when p_pass then 'verify' else 'refuse_selfie' end,
                       'member', v_check.user_id::text, btrim(p_reason));
end;
$$;

-- ---------------------------------------------------------------------
-- Payments (owner and admin)
-- ---------------------------------------------------------------------

-- Adds days of Premium: now, or when the current Premium ends.
create function public.staff_grant_premium(
  p_staff_id uuid, p_member_id uuid, p_days integer, p_reason text
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_staff public.staff := public.staff_check(p_staff_id, true);
  v_grant uuid;
  v_starts timestamptz;
begin
  perform 1 from public.profiles where id = p_member_id for no key update;
  if not found then
    raise exception 'no such member' using errcode = 'NG034';
  end if;
  if p_member_id = p_staff_id then
    raise exception 'not to yourself' using errcode = 'NG033';
  end if;
  insert into public.premium_grants (user_id, days, reason, staff_name)
  values (p_member_id, p_days, btrim(p_reason), v_staff.name) returning id into v_grant;
  select greatest(now(), max(ends_at)) into v_starts
    from public.subscriptions where user_id = p_member_id;
  insert into public.subscriptions (user_id, grant_id, starts_at, ends_at)
  values (p_member_id, v_grant, v_starts, v_starts + make_interval(days => p_days));
  perform public.audit(v_staff, 'grant_premium', 'member', p_member_id::text, btrim(p_reason),
                       jsonb_build_object('days', p_days));
end;
$$;

-- For a payment whose request got no clear answer, so the provider gave no
-- reference to look up: staff found the money in the M-Pesa statement.
-- Payments with a reference can only be settled by the provider's answer.
create function public.staff_match_payment(
  p_staff_id uuid, p_payment_id uuid, p_receipt text, p_reason text
)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_staff public.staff := public.staff_check(p_staff_id, true);
  v_started boolean;
begin
  if upper(btrim(p_receipt)) !~ '^[A-Z0-9]{10}$' or char_length(btrim(p_reason)) < 5 then
    raise exception 'a code and a reason are needed' using errcode = '23514';
  end if;
  if not exists (select 1 from public.payments where id = p_payment_id
                 and provider_reference is null and status in ('pending', 'unconfirmed')
                 and user_id is distinct from p_staff_id) then
    raise exception 'ask the provider instead' using errcode = 'NG034';
  end if;
  -- One M-Pesa code pays once, whichever provider it came through
  if exists (select 1 from public.payments where receipt = upper(btrim(p_receipt))) then
    raise exception 'code already used' using errcode = '23505';
  end if;
  v_started := public.settle_payment(p_payment_id, true, upper(btrim(p_receipt)));
  perform public.audit(v_staff, 'match_payment', 'payment', p_payment_id::text, btrim(p_reason),
                       jsonb_build_object('receipt', upper(btrim(p_receipt))));
  return v_started;
end;
$$;

-- Records money sent back by hand through M-Pesa, and ends the Premium it
-- bought. Premium bought or given after it moves forward to fill the gap.
create function public.staff_refund(
  p_staff_id uuid, p_payment_id uuid, p_refund_receipt text, p_reason text
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_staff public.staff := public.staff_check(p_staff_id, true);
  v_sub public.subscriptions;
  v_cut interval;
begin
  perform 1 from public.profiles
    where id = (select user_id from public.payments where id = p_payment_id) for no key update;
  if upper(btrim(p_refund_receipt)) !~ '^[A-Z0-9]{10}$' or char_length(btrim(p_reason)) < 5 then
    raise exception 'a code and a reason are needed' using errcode = '23514';
  end if;
  update public.payments
  set refunded_at = now(), refund_receipt = upper(btrim(p_refund_receipt))
  where id = p_payment_id and status = 'paid' and refunded_at is null;
  if not found then
    raise exception 'nothing to refund' using errcode = 'NG034';
  end if;

  select * into v_sub from public.subscriptions where payment_id = p_payment_id and ends_at > now();
  if found then
    v_cut := v_sub.ends_at - greatest(v_sub.starts_at, now());
    if v_sub.starts_at < now() then
      update public.subscriptions set ends_at = now() where id = v_sub.id;
    else
      delete from public.subscriptions where id = v_sub.id;
    end if;
    update public.subscriptions
    set starts_at = starts_at - v_cut, ends_at = ends_at - v_cut
    where user_id = v_sub.user_id and starts_at >= v_sub.ends_at;
  end if;
  perform public.audit(v_staff, 'refund', 'payment', p_payment_id::text, btrim(p_reason),
                       jsonb_build_object('receipt', upper(btrim(p_refund_receipt))));
end;
$$;

-- The server asks the provider itself; this checks the role and logs it.
create function public.staff_log_payment_check(p_staff_id uuid, p_payment_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  perform public.audit(public.staff_check(p_staff_id, true), 'check_payment', 'payment', p_payment_id::text);
end;
$$;

-- ---------------------------------------------------------------------
-- Plans, settings and banned words (owner and admin); team (owner)
-- ---------------------------------------------------------------------
create function public.staff_save_plan(
  p_staff_id uuid, p_plan_id uuid, p_name text, p_days integer, p_price integer,
  p_active boolean, p_sort integer
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_staff public.staff := public.staff_check(p_staff_id, true);
  v_before public.plans;
  v_after public.plans;
begin
  if p_plan_id is null then
    insert into public.plans (slug, name, duration_days, price_kes, is_active, sort_order)
    values ('plan-' || left(gen_random_uuid()::text, 8), btrim(p_name), p_days, p_price, p_active, p_sort)
    returning * into v_after;
  else
    select * into v_before from public.plans where id = p_plan_id for update;
    if not found then
      raise exception 'no such plan' using errcode = 'NG034';
    end if;
    update public.plans set name = btrim(p_name), duration_days = p_days, price_kes = p_price,
                            is_active = p_active, sort_order = p_sort
    where id = p_plan_id returning * into v_after;
  end if;
  perform public.audit(v_staff, case when p_plan_id is null then 'create_plan' else 'change_plan' end,
    'plan', v_after.id::text, null, jsonb_strip_nulls(jsonb_build_object(
      'before', case when p_plan_id is not null then
        to_jsonb(v_before) - '{id,slug,created_at,updated_at}'::text[] end,
      'after', to_jsonb(v_after) - '{id,slug,created_at,updated_at}'::text[])));
end;
$$;

create function public.staff_save_settings(
  p_staff_id uuid, p_free_daily_likes integer, p_reminder_days integer[]
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_staff public.staff := public.staff_check(p_staff_id, true);
  v_before public.app_settings;
begin
  select * into v_before from public.app_settings for update;
  update public.app_settings
  set free_daily_likes = p_free_daily_likes, reminder_days_before_expiry = p_reminder_days
  where id;
  perform public.audit(v_staff, 'change_settings', 'settings', null, null, jsonb_build_object(
    'before', jsonb_build_object('free_daily_likes', v_before.free_daily_likes,
                                 'reminder_days', v_before.reminder_days_before_expiry),
    'after', jsonb_build_object('free_daily_likes', p_free_daily_likes, 'reminder_days', p_reminder_days)));
end;
$$;

-- Adds a banned word, or switches an existing one on or off.
create function public.staff_save_term(
  p_staff_id uuid, p_term text, p_kind public.banned_term_kind, p_active boolean
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_staff public.staff := public.staff_check(p_staff_id, true);
  v_term text := lower(regexp_replace(btrim(p_term), '\s+', ' ', 'g'));
begin
  insert into public.banned_terms (term, kind, is_active) values (v_term, p_kind, p_active)
  on conflict (term) do update set kind = excluded.kind, is_active = excluded.is_active;
  perform public.audit(v_staff, case when p_active then 'ban_term' else 'allow_term' end,
                       'term', v_term, null, jsonb_build_object('kind', p_kind));
end;
$$;

-- Adds someone to the team, changes their role, or removes them (role null).
create function public.staff_save_team(
  p_staff_id uuid, p_user_id uuid, p_name text, p_role public.staff_role
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_staff public.staff := public.staff_check(p_staff_id, true);
  v_before public.staff;
begin
  if v_staff.role <> 'owner' then
    raise exception 'owner only' using errcode = 'NG030';
  end if;
  lock table public.staff in share row exclusive mode;
  select * into v_before from public.staff where user_id = p_user_id;
  if v_before.role = 'owner' and p_role is distinct from 'owner'
     and (select count(*) from public.staff where role = 'owner') = 1 then
    raise exception 'the last owner stays' using errcode = 'NG035';
  end if;
  if p_role is null then
    delete from public.staff where user_id = p_user_id;
  else
    insert into public.staff (user_id, name, role) values (p_user_id, btrim(p_name), p_role)
    on conflict (user_id) do update set name = excluded.name, role = excluded.role;
  end if;
  perform public.audit(v_staff, case when p_role is null then 'remove_staff' else 'save_staff' end,
    'staff', p_user_id::text, null, jsonb_build_object(
      'name', coalesce(p_name, v_before.name), 'before', v_before.role, 'after', p_role));
end;
$$;

create function public.staff_log_code_reset(p_staff_id uuid, p_user_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_staff public.staff := public.staff_check(p_staff_id, true);
begin
  if v_staff.role <> 'owner' or p_user_id = p_staff_id
     or not exists (select 1 from public.staff where user_id = p_user_id) then
    raise exception 'owner only' using errcode = 'NG030';
  end if;
  perform public.audit(v_staff, 'reset_authenticator', 'staff', p_user_id::text);
end;
$$;

-- ---------------------------------------------------------------------
-- What the dashboard reads
-- ---------------------------------------------------------------------
create function public.staff_overview(p_staff_id uuid)
returns jsonb
language plpgsql stable
set search_path = ''
as $$
declare
  v_staff public.staff := public.staff_check(p_staff_id);
  v_today timestamptz := public.nairobi_today()::timestamp at time zone 'Africa/Nairobi';
begin
  return jsonb_build_object(
    'signups_today', (select count(*) from public.profiles where created_at >= v_today),
    'members', (select count(*) from public.profiles
                where status in ('active', 'paused') and deleted_at is null),
    'verified', (select count(*) from public.profiles
                 where status in ('active', 'paused') and deleted_at is null and is_verified),
    'premium', (select count(distinct user_id) from public.subscriptions
                where now() >= starts_at and now() < ends_at),
    'waiting', (select coalesce(jsonb_object_agg(kind, n), '{}')
                from (select kind, count(*) as n from public.moderation_queue group by kind) q)
  ) || case when v_staff.role = 'moderator' then '{}' else jsonb_build_object(
    'revenue_today', (select coalesce(sum(amount_kes), 0) from public.payments
                      where status = 'paid' and refunded_at is null and settled_at >= v_today),
    'revenue_30_days', (select coalesce(sum(amount_kes), 0) from public.payments
                        where status = 'paid' and refunded_at is null
                          and settled_at >= now() - interval '30 days'),
    'unclear_payments', (select count(*) from public.payments where status = 'unconfirmed')
  ) end;
end;
$$;

-- By whole phone number, by member ID, or by the start of a first name.
create function public.staff_find_members(
  p_staff_id uuid, p_phone text, p_id uuid, p_name text
)
returns table (id uuid, first_name text, status public.member_status, is_verified boolean,
               town text, phone text, joined_at timestamptz, deleted boolean)
language plpgsql stable
set search_path = ''
as $$
declare
  v_staff public.staff := public.staff_check(p_staff_id);
begin
  return query
  select p.id, p.first_name, p.status, p.is_verified, t.name,
         public.phone_for(v_staff.role, public.login_phone(p.id)), p.created_at, p.deleted_at is not null
  from public.profiles p join public.towns t on t.id = p.town_id
  where p.id = p_id
     or (p_phone is not null and p.id = public.login_by_phone(p_phone))
     or (p_name is not null and starts_with(lower(p.first_name), lower(p_name)))
  order by p.created_at desc
  limit 50;
end;
$$;

-- One member's record. Opening it is logged. Payments only for owner and
-- admin; never the date of birth, only the age.
create function public.staff_member_record(p_staff_id uuid, p_member_id uuid)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_staff public.staff := public.staff_check(p_staff_id);
  v_record jsonb;
begin
  select jsonb_build_object(
    'id', p.id, 'first_name', p.first_name, 'status', p.status, 'is_verified', p.is_verified,
    'age', public.age_from(pp.date_of_birth), 'gender', p.gender,
    'gender_self_described', p.gender_self_described, 'looking_for', p.looking_for, 'bio', p.bio,
    'town', t.name, 'joined_at', p.created_at, 'last_active_at', p.last_active_at,
    'deleted_at', p.deleted_at,
    'phone', public.phone_for(v_staff.role, public.login_phone(p.id)),
    'is_staff', exists (select 1 from public.staff where user_id = p.id),
    'hold', (select jsonb_build_object('category', h.category, 'until', h.until)
             from public.member_holds h where h.user_id = p.id),
    'premium_until', (select max(ends_at) from public.subscriptions
                      where user_id = p.id and ends_at > now()),
    'photos', (select coalesce(jsonb_agg(jsonb_build_object(
                 'id', ph.id, 'path', ph.storage_path, 'status', ph.status) order by ph.position), '[]')
               from public.photos ph where ph.user_id = p.id),
    'selfies', (select coalesce(jsonb_agg(jsonb_build_object(
                 'id', v.id, 'status', v.status, 'reason', v.reason, 'created_at', v.created_at)
                 order by v.created_at desc), '[]')
               from public.verifications v where v.user_id = p.id),
    'reports', (select coalesce(jsonb_agg(jsonb_build_object(
                 'id', r.id, 'reason', r.reason, 'status', r.status, 'created_at', r.created_at)
                 order by r.created_at desc), '[]')
               from public.reports r where r.reported_id = p.id),
    'flags', (select count(*) from public.message_flags f where f.sender_id = p.id),
    'reports_made', (select count(*) from public.reports r where r.reporter_id = p.id),
    'actions', (select coalesce(jsonb_agg(jsonb_build_object(
                 'action', a.action, 'category', a.category, 'reason', a.reason,
                 'staff_name', a.staff_name, 'created_at', a.created_at) order by a.created_at desc), '[]')
               from public.moderation_actions a where a.member_id = p.id)
  ) || case when v_staff.role = 'moderator' then '{}' else jsonb_build_object(
    'payments', (select coalesce(jsonb_agg(jsonb_build_object(
                 'id', y.id, 'plan_name', y.plan_name, 'amount_kes', y.amount_kes, 'status', y.status,
                 'receipt', y.receipt, 'refunded_at', y.refunded_at, 'created_at', y.created_at)
                 order by y.created_at desc), '[]')
               from public.payments y where y.user_id = p.id),
    'grants', (select coalesce(jsonb_agg(jsonb_build_object(
                 'days', g.days, 'reason', g.reason, 'staff_name', g.staff_name, 'created_at', g.created_at)
                 order by g.created_at desc), '[]')
               from public.premium_grants g where g.user_id = p.id)
  ) end into v_record
  from public.profiles p
  left join public.profile_private pp on pp.user_id = p.id
  join public.towns t on t.id = p.town_id
  where p.id = p_member_id;
  if v_record is null then
    raise exception 'no such member' using errcode = 'NG034';
  end if;
  perform public.audit(v_staff, 'open_record', 'member', p_member_id::text);
  return v_record;
end;
$$;

-- Marks a member's notices as read.
create function public.mark_notices_seen(p_user_id uuid, p_ids uuid[])
returns void
language sql
set search_path = ''
as $$
  update public.member_notices set seen_at = now()
  where user_id = p_user_id and id = any (p_ids) and seen_at is null;
$$;

-- Server only, all of it.
do $$
declare
  f regprocedure;
begin
  for f in
    select p.oid::regprocedure from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and (p.proname like 'staff\_%' or p.proname in
        ('audit', 'login_phone', 'login_by_phone', 'phone_for', 'notify_member',
         'lift_due_suspensions', 'mark_notices_seen', 'refuse_change', 'hold_suspected_minor'))
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end;
$$;
