-- Phase 2: selfie verification, profiles others can see, and settings
--
-- Same access rules as Phase 1: members read only their own rows, and every
-- write goes through a service-role function the server calls after checking
-- the session. Other members' profiles are read only through
-- member_profile(), which returns the public fields and an age, never a date
-- of birth or a phone number.

-- ---------------------------------------------------------------------
-- profiles: bio, hide distance and deletion
-- ---------------------------------------------------------------------
alter table public.profiles
  add column bio text check (char_length(bio) between 1 and 300),
  add column hide_distance boolean not null default false,
  add column deleted_at timestamptz;

comment on column public.profiles.deleted_at is
  'Set when the member deletes their account. Hidden from everyone at once; erased after 30 days unless restored.';

-- ---------------------------------------------------------------------
-- banned_terms: words and phrases a bio may not contain (contact details,
-- money, selling sex). Staff edit the list; members can't read it.
-- ---------------------------------------------------------------------
create type public.banned_term_kind as enum ('contact', 'money', 'sale');

create table public.banned_terms (
  id          uuid primary key default gen_random_uuid(),
  term        text not null unique check (term = lower(term) and char_length(term) between 2 and 60),
  kind        public.banned_term_kind not null,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);
comment on table public.banned_terms is
  'Matched as whole words, ignoring case. Patterns for phone numbers, links and handles are in text_rule_break().';

alter table public.banned_terms enable row level security;
-- No policies and no grants to members: server and staff only.
grant all on public.banned_terms to service_role;

insert into public.banned_terms (term, kind) values
  ('whatsapp', 'contact'), ('watsapp', 'contact'), ('telegram', 'contact'),
  ('instagram', 'contact'), ('insta', 'contact'), ('snapchat', 'contact'),
  ('snap me', 'contact'), ('tiktok', 'contact'), ('facebook', 'contact'),
  ('call me on', 'contact'), ('text me on', 'contact'), ('dm me', 'contact'),
  ('ksh', 'money'), ('kes', 'money'), ('kshs', 'money'), ('mpesa', 'money'),
  ('m-pesa', 'money'), ('till number', 'money'), ('paybill', 'money'),
  ('send money', 'money'), ('per hour', 'money'), ('per night', 'money'),
  ('rates', 'sale'), ('my rates', 'sale'), ('services', 'sale'),
  ('sponsor', 'sale'), ('sponsors', 'sale'), ('sugar daddy', 'sale'),
  ('sugar mummy', 'sale'), ('sugar mommy', 'sale'), ('escort', 'sale'),
  ('escorts', 'sale'), ('happy ending', 'sale'), ('short time', 'sale'),
  ('long time', 'sale'), ('incall', 'sale'), ('outcall', 'sale'),
  ('massage', 'sale'), ('hookup for cash', 'sale'), ('pay me', 'sale');

-- Why a text breaks the rules: 'contact', 'money' or 'sale', or null if it
-- doesn't. Phone numbers, links and handles count as contact details.
create function public.text_rule_break(p_text text)
returns public.banned_term_kind
language plpgsql stable
set search_path = ''
as $$
declare
  v_text text := lower(regexp_replace(coalesce(p_text, ''), '\s+', ' ', 'g'));
  v_kind public.banned_term_kind;
begin
  -- 9 or more digits, spaced or not: a phone number
  if v_text ~ '(\d[ .\-]?){9,}' then
    return 'contact';
  end if;
  -- links, emails and @handles
  if v_text ~ '(https?://|www\.|\m[a-z0-9-]+\.(com|co\.ke|ke|net|org|me|ly)\M|@[a-z0-9_.]{2,})' then
    return 'contact';
  end if;
  -- prices: "2k", "5,000/=", "1500 bob"
  if v_text ~ '(\m\d+ ?k\M|\d ?/=|\m\d+ ?bob\M)' then
    return 'money';
  end if;

  select kind into v_kind
  from public.banned_terms
  where is_active
    and v_text ~ ('(^|[^[:alnum:]])' || regexp_replace(term, '([.\-+*?()\[\]{}|^$\\])', '\\\1', 'g') || '($|[^[:alnum:]])')
  order by kind desc
  limit 1;
  return v_kind;
end;
$$;

-- ---------------------------------------------------------------------
-- verifications: one row per selfie check. No images are stored.
-- ---------------------------------------------------------------------
create type public.verification_status as enum
  ('submitted', 'passed', 'review', 'refused', 'error');

create table public.verifications (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references public.profiles (id) on delete cascade,
  provider           text not null check (provider in ('smileid', 'dev')),
  job_id             text not null,
  status             public.verification_status not null default 'submitted',
  reason             text check (char_length(reason) <= 60),
  compared_photo_id  uuid references public.photos (id) on delete set null,
  created_at         timestamptz not null default now(),
  completed_at       timestamptz,
  unique (provider, job_id)
);
create index verifications_user_id_created_at_idx
  on public.verifications (user_id, created_at desc);
comment on table public.verifications is
  'Selfie checks. The result comes only from the provider, fetched by the server; never from the browser.';

alter table public.verifications enable row level security;
create policy "Members can read their own verifications"
  on public.verifications for select to authenticated
  using (user_id = (select auth.uid()));
grant select on public.verifications to authenticated;
grant all on public.verifications to service_role;

-- signup_blocks now also holds numbers of erased banned or suspended members
alter table public.signup_blocks
  add column reason text not null default 'underage' check (reason in ('underage', 'banned'));

-- ---------------------------------------------------------------------
-- Functions the server calls (service role only)
-- ---------------------------------------------------------------------

-- A member who can use the app: finished onboarding, not suspended, banned
-- or deleted.
create function public.is_live_member(p_user_id uuid)
returns boolean
language sql stable
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = p_user_id and status in ('active', 'paused') and deleted_at is null
  );
$$;

-- Starts a selfie check. At most 3 a day (Nairobi time); none once verified
-- or while one is waiting for a result.
create function public.start_verification(
  p_user_id uuid,
  p_provider text,
  p_job_id text,
  p_photo_id uuid
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
begin
  perform 1 from public.profiles where id = p_user_id for update;
  if not public.is_live_member(p_user_id) then
    raise exception 'not a live member' using errcode = 'NG006';
  end if;
  if (select is_verified from public.profiles where id = p_user_id) then
    raise exception 'already verified' using errcode = 'NG010';
  end if;
  if exists (
    select 1 from public.verifications
    where user_id = p_user_id and status in ('submitted', 'review')
  ) then
    raise exception 'a check is already waiting' using errcode = 'NG011';
  end if;
  if (select count(*) from public.verifications
      where user_id = p_user_id
        and (created_at at time zone 'Africa/Nairobi')::date = public.nairobi_today()) >= 3 then
    raise exception 'daily limit reached' using errcode = 'NG009';
  end if;

  insert into public.verifications (user_id, provider, job_id, compared_photo_id)
  values (p_user_id, p_provider, p_job_id, p_photo_id)
  returning id into v_id;
  return v_id;
end;
$$;

-- Whether a member may start a selfie check now, and if not, why.
-- Returns null, 'verified', 'waiting' or 'limit'.
create function public.verification_blocker(p_user_id uuid)
returns text
language sql stable
set search_path = ''
as $$
  select case
    when (select is_verified from public.profiles where id = p_user_id) then 'verified'
    when exists (select 1 from public.verifications
                 where user_id = p_user_id and status in ('submitted', 'review')) then 'waiting'
    when (select count(*) from public.verifications
          where user_id = p_user_id
            and (created_at at time zone 'Africa/Nairobi')::date = public.nairobi_today()) >= 3 then 'limit'
  end;
$$;

-- Records a result fetched from the provider. Callbacks can arrive more
-- than once and out of order, so a finished result never changes, except a
-- 'review' that a moderator (or the provider) later settles. Returns true if
-- anything changed.
create function public.record_verification_result(
  p_provider text,
  p_job_id text,
  p_status public.verification_status,
  p_reason text
)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_row public.verifications;
begin
  if p_status = 'submitted' then
    return false;
  end if;
  select * into v_row from public.verifications
    where provider = p_provider and job_id = p_job_id for update;
  if not found then
    raise exception 'unknown job' using errcode = 'NG012';
  end if;
  if not (v_row.status = 'submitted'
          or (v_row.status = 'review' and p_status in ('passed', 'refused'))) then
    return false;
  end if;

  update public.verifications
  set status = p_status,
      reason = coalesce(left(p_reason, 60), reason),
      completed_at = now()
  where id = v_row.id;

  if p_status = 'passed' then
    update public.profiles set is_verified = true where id = v_row.user_id;
  end if;
  return true;
end;
$$;

-- Saves the edit-profile form. Raises NG013 with the kind in the detail when
-- the bio breaks the rules.
create function public.update_profile(
  p_user_id uuid,
  p_first_name text,
  p_bio text,
  p_gender public.gender,
  p_gender_self_described text,
  p_show_me public.gender[],
  p_looking_for public.looking_for[],
  p_town_id uuid
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_break public.banned_term_kind := public.text_rule_break(p_bio);
begin
  if not public.is_live_member(p_user_id) then
    raise exception 'not a live member' using errcode = 'NG006';
  end if;
  if v_break is not null then
    raise exception 'bio breaks the rules' using errcode = 'NG013', detail = v_break::text;
  end if;
  if not exists (
    select 1 from public.towns t join public.counties c on c.code = t.county_code
    where t.id = p_town_id and c.is_open
  ) then
    raise exception 'town is not open' using errcode = 'NG004';
  end if;

  update public.profiles set
    first_name = p_first_name,
    bio = nullif(btrim(p_bio), ''),
    gender = p_gender,
    gender_self_described = p_gender_self_described,
    show_me = p_show_me,
    looking_for = p_looking_for,
    town_id = p_town_id
  where id = p_user_id;
end;
$$;

-- Pause or unpause. Only active and paused members can switch.
create function public.set_paused(p_user_id uuid, p_paused boolean)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if not public.is_live_member(p_user_id) then
    raise exception 'not a live member' using errcode = 'NG006';
  end if;
  update public.profiles
  set status = case when p_paused then 'paused' else 'active' end::public.member_status
  where id = p_user_id;
end;
$$;

create function public.set_hide_distance(p_user_id uuid, p_hide boolean)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if not public.is_live_member(p_user_id) then
    raise exception 'not a live member' using errcode = 'NG006';
  end if;
  update public.profiles set hide_distance = p_hide where id = p_user_id;
end;
$$;

-- Hides the account from everyone at once. Works for any status, so a
-- suspended member can still ask to be deleted; their number is kept as a
-- hash when the account is erased.
create function public.request_account_deletion(p_user_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  update public.profiles set deleted_at = now()
  where id = p_user_id and deleted_at is null;
  if not found and not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'no profile' using errcode = 'NG006';
  end if;
end;
$$;

-- Undoes a deletion within 30 days.
create function public.restore_account(p_user_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  update public.profiles set deleted_at = null
  where id = p_user_id and deleted_at > now() - interval '30 days';
  if not found then
    raise exception 'nothing to restore' using errcode = 'NG014';
  end if;
end;
$$;

-- Accounts due to be erased, with what the eraser needs to know.
create function public.accounts_to_erase(p_limit integer)
returns table (user_id uuid, keep_phone_blocked boolean)
language sql stable
set search_path = ''
as $$
  select id, status in ('suspended', 'banned')
  from public.profiles
  where deleted_at <= now() - interval '30 days'
  order by deleted_at
  limit p_limit;
$$;

-- Another member's profile as the viewer may see it, or no row. Only
-- approved photos; an age, never the date; a distance between areas unless
-- the member hides it.
create function public.member_profile(p_viewer_id uuid, p_member_id uuid)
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
    extract(year from age(public.nairobi_today(), pp.date_of_birth))::integer,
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
    and p.status = 'active'
    and p.deleted_at is null
    and public.is_live_member(p_viewer_id);
$$;

revoke execute on function
  public.text_rule_break(text),
  public.is_live_member(uuid),
  public.start_verification(uuid, text, text, uuid),
  public.verification_blocker(uuid),
  public.record_verification_result(text, text, public.verification_status, text),
  public.update_profile(uuid, text, text, public.gender, text, public.gender[], public.looking_for[], uuid),
  public.set_paused(uuid, boolean),
  public.set_hide_distance(uuid, boolean),
  public.request_account_deletion(uuid),
  public.restore_account(uuid),
  public.accounts_to_erase(integer),
  public.member_profile(uuid, uuid)
from public, anon, authenticated;

grant execute on function
  public.text_rule_break(text),
  public.is_live_member(uuid),
  public.start_verification(uuid, text, text, uuid),
  public.verification_blocker(uuid),
  public.record_verification_result(text, text, public.verification_status, text),
  public.update_profile(uuid, text, text, public.gender, text, public.gender[], public.looking_for[], uuid),
  public.set_paused(uuid, boolean),
  public.set_hide_distance(uuid, boolean),
  public.request_account_deletion(uuid),
  public.restore_account(uuid),
  public.accounts_to_erase(integer),
  public.member_profile(uuid, uuid)
to service_role;
