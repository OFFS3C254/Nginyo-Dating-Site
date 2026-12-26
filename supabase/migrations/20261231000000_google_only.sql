-- Phase 7: Google only, and staff approve every member by selfie
--
-- There are no SMS codes any more, so a login proves only a Google account,
-- and a banned person can make another. That is why nobody is shown to others,
-- and nobody can see, like, message or pay, until staff have compared their
-- selfie with their photos.

-- ---------------------------------------------------------------------
-- Logins: Google accounts instead of phone numbers
-- ---------------------------------------------------------------------
drop trigger profiles_require_phone on public.profiles;
drop function public.require_phone();
drop function public.logins_without_phone(integer);

-- The last line of defence if email or phone sign-in is ever switched on by
-- mistake. Only the Auth server writes raw_app_meta_data. Raises NG036.
create function public.require_google()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from auth.users
                 where id = new.id and raw_app_meta_data ->> 'provider' = 'google') then
    raise exception 'a member needs a Google login' using errcode = 'NG036';
  end if;
  return new;
end;
$$;
create trigger profiles_require_google
  before insert on public.profiles
  for each row execute function public.require_google();

-- Logins that never became a member, for the daily job.
create function public.unused_logins(p_limit integer)
returns table (user_id uuid)
language sql stable
security definer
set search_path = ''
as $$
  select u.id from auth.users u
  where u.created_at < now() - interval '7 days'
    and coalesce(u.last_sign_in_at, u.created_at) < now() - interval '7 days'
    and not exists (select 1 from public.profiles p where p.id = u.id)
    and not exists (select 1 from public.staff s where s.user_id = u.id)
  order by u.created_at
  limit p_limit;
$$;

-- Now a keyed hash of the Google account's ID, and one of its email address
alter table public.signup_blocks rename column phone_hash to login_hash;

drop function public.block_underage_signup(uuid, text, date);
create function public.block_underage_signup(
  p_user_id uuid, p_login_hashes text[], p_date_of_birth date
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_turns_18 date := (p_date_of_birth + interval '18 years')::date;
begin
  if v_turns_18 <= public.nairobi_today() then
    raise exception 'this person is 18 or older';
  end if;
  if coalesce(cardinality(p_login_hashes), 0) = 0 then
    raise exception 'nothing to block';
  end if;
  if exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'this login already has a profile' using errcode = 'NG005';
  end if;

  delete from public.signup_blocks where blocked_until <= public.nairobi_today();

  insert into public.signup_blocks (login_hash, blocked_until)
  select distinct h, v_turns_18 from unnest(p_login_hashes) as h
  on conflict (login_hash) do update
    set blocked_until = greatest(public.signup_blocks.blocked_until, excluded.blocked_until);

  delete from auth.users where id = p_user_id;
end;
$$;

drop function public.accounts_to_erase(integer);
create function public.accounts_to_erase(p_limit integer)
returns table (user_id uuid, keep_blocked boolean)
language sql stable
set search_path = ''
as $$
  select id, status in ('suspended', 'banned')
  from public.profiles
  where deleted_at <= now() - interval '30 days'
  order by deleted_at
  limit p_limit;
$$;

-- ---------------------------------------------------------------------
-- Staff find members by email
-- ---------------------------------------------------------------------
create function public.login_email(p_user_id uuid)
returns text
language sql stable security definer
set search_path = ''
as $$ select email from auth.users where id = p_user_id; $$;

create function public.login_by_email(p_email text)
returns uuid
language sql stable security definer
set search_path = ''
as $$ select id from auth.users where lower(email) = lower(btrim(p_email)); $$;

-- Moderators see the first letter and the provider only.
create function public.email_for(p_role public.staff_role, p_email text)
returns text
language sql immutable
set search_path = ''
as $$
  select case when p_role = 'moderator' then left(p_email, 1) || '•••@' || split_part(p_email, '@', 2)
              else p_email end;
$$;

drop function public.staff_find_members(uuid, text, uuid, text);
create function public.staff_find_members(
  p_staff_id uuid, p_email text, p_id uuid, p_name text
)
returns table (id uuid, first_name text, status public.member_status, is_verified boolean,
               town text, email text, joined_at timestamptz, deleted boolean)
language plpgsql stable
set search_path = ''
as $$
declare
  v_staff public.staff := public.staff_check(p_staff_id);
begin
  return query
  select p.id, p.first_name, p.status, p.is_verified, t.name,
         public.email_for(v_staff.role, public.login_email(p.id)), p.created_at, p.deleted_at is not null
  from public.profiles p join public.towns t on t.id = p.town_id
  where p.id = p_id
     or (p_email is not null and p.id = public.login_by_email(p_email))
     or (p_name is not null and starts_with(lower(p.first_name), lower(p_name)))
  order by p.created_at desc
  limit 50;
end;
$$;

create or replace function public.staff_member_record(p_staff_id uuid, p_member_id uuid)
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
    'email', public.email_for(v_staff.role, public.login_email(p.id)),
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

drop function public.phone_for(public.staff_role, text);
drop function public.login_by_phone(text);
drop function public.login_phone(uuid);

-- ---------------------------------------------------------------------
-- Selfies: compared by staff, then deleted
-- ---------------------------------------------------------------------

-- No policies: members can't read this bucket, not even their own selfie.
-- Staff see it through signed links that last minutes.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('selfies', 'selfies', false, 2097152, '{image/jpeg}');

alter table public.verifications
  drop constraint verifications_provider_check,
  -- 'smileid' and 'dev' only on checks made before staff did them
  add constraint verifications_provider_check check (provider in ('staff', 'smileid', 'dev')),
  add column pose text check (char_length(pose) <= 30),
  add column images_deleted_at timestamptz;
comment on column public.verifications.images_deleted_at is
  'For provider staff: the images are in the selfies bucket under <user_id>/<job_id>/ until this is set.';

-- A selfie sent in: it waits for staff straight away.
create function public.start_staff_check(
  p_user_id uuid, p_job_id text, p_photo_id uuid, p_pose text, p_consent_version text
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid := public.start_verification(p_user_id, 'staff', p_job_id, p_photo_id, p_consent_version);
begin
  update public.verifications set status = 'review', pose = p_pose where id = v_id;
  return v_id;
end;
$$;

-- Images nobody needs any more: the check is decided, or the member is
-- banned or has deleted their account (then the check ends without a result).
create function public.selfies_to_delete(p_limit integer)
returns table (id uuid, user_id uuid, job_id text)
language sql
set search_path = ''
as $$
  update public.verifications v set status = 'error', completed_at = now()
  from public.profiles p
  where p.id = v.user_id and v.provider = 'staff' and v.status = 'review'
    and (p.deleted_at is not null or p.status = 'banned');
  select v.id, v.user_id, v.job_id from public.verifications v
  where v.provider = 'staff' and v.images_deleted_at is null and v.status <> 'review'
  order by v.created_at
  limit p_limit;
$$;

-- ---------------------------------------------------------------------
-- Nobody meets anybody before staff approve them
-- ---------------------------------------------------------------------

-- As in Phase 4, for approved members only, on both sides. The deck, likes,
-- matches and "likes you" all go through this.
create or replace function public.open_to_meet(p_member_id uuid, p_viewer_id uuid)
returns boolean
language sql stable
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles m
    left join public.discovery_filters mf on mf.user_id = m.id
    join public.profiles v on v.id = p_viewer_id
    join public.profile_private vp on vp.user_id = v.id
    where m.id = p_member_id
      and m.id <> v.id
      and m.is_verified and v.is_verified
      and m.status = 'active' and m.deleted_at is null
      and public.shows_gender(m.show_me, v.gender)
      and public.age_from(vp.date_of_birth)
          between coalesce(mf.min_age, 18) and coalesce(mf.max_age, 100)
      and exists (select 1 from public.photos ph
                  where ph.user_id = m.id and ph.status = 'approved')
      and not public.blocked_between(m.id, v.id)
  );
$$;

-- As in Phase 4, with the same rule.
create or replace function public.member_profile(p_viewer_id uuid, p_member_id uuid)
returns table (
  id uuid,
  first_name text,
  age integer,
  gender public.gender,
  gender_self_described text,
  looking_for public.looking_for[],
  bio text,
  town text,
  county text,
  distance_km integer,
  is_verified boolean,
  photo_paths text[]
)
language sql stable
set search_path = ''
as $$
  select
    p.id,
    p.first_name,
    public.age_from(pp.date_of_birth),
    p.gender,
    p.gender_self_described,
    p.looking_for,
    p.bio,
    t.name,
    c.name,
    case when p.hide_distance then null
         else round(extensions.st_distance(t.location, vt.location) / 1000)::integer end,
    p.is_verified,
    coalesce((select array_agg(ph.storage_path order by ph.position)
              from public.photos ph
              where ph.user_id = p.id and ph.status = 'approved'), '{}')
  from public.profiles p
  join public.profile_private pp on pp.user_id = p.id
  join public.towns t on t.id = p.town_id
  join public.counties c on c.code = t.county_code
  join public.profiles v on v.id = p_viewer_id
  join public.towns vt on vt.id = v.town_id
  where p.id = p_member_id
    and p.id <> p_viewer_id
    and p.is_verified and v.is_verified
    and p.status = 'active'
    and p.deleted_at is null
    and public.is_live_member(p_viewer_id)
    and not public.blocked_between(p.id, p_viewer_id)
    and not exists (
      select 1 from public.matches m
      where m.member_a = least(p.id, p_viewer_id) and m.member_b = greatest(p.id, p_viewer_id)
        and m.unmatched_at is not null
    );
$$;

-- As in Phase 5; NG020 before approval, so nobody pays and is then refused.
create or replace function public.start_payment(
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
  if not (select is_verified from public.profiles where id = p_user_id) then
    raise exception 'not approved yet' using errcode = 'NG020';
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

-- ---------------------------------------------------------------------
-- Notices in the app take over from SMS
-- ---------------------------------------------------------------------
alter table public.member_notices
  drop constraint member_notices_kind_check,
  add constraint member_notices_kind_check check (kind in
    ('warning', 'photo_removed', 'bio_removed', 'report_reviewed', 'scam_match', 'selfie_refused',
     'selfie_approved', 'premium_ending'));

-- As in Phase 6, and an approved member is told so.
create or replace function public.staff_decide_selfie(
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
  perform public.notify_member(v_check.user_id,
    case when p_pass then 'selfie_approved' else 'selfie_refused' end);
  perform public.audit(v_staff, case when p_pass then 'verify' else 'refuse_selfie' end,
                       'member', v_check.user_id::text, btrim(p_reason));
end;
$$;

-- One reminder at a time: a newer one replaces one not read yet.
create function public.remind_premium_ending(p_user_id uuid)
returns void
language sql
set search_path = ''
as $$
  delete from public.member_notices
    where user_id = p_user_id and kind = 'premium_ending' and seen_at is null;
  select public.notify_member(p_user_id, 'premium_ending');
$$;

-- Server only, all of it.
do $$
declare
  f regprocedure;
begin
  for f in
    select p.oid::regprocedure from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proname in ('require_google', 'unused_logins', 'block_underage_signup', 'accounts_to_erase',
        'login_email', 'login_by_email', 'email_for', 'staff_find_members', 'start_staff_check',
        'selfies_to_delete', 'remind_premium_ending')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end;
$$;
