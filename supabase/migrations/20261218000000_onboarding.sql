-- Phase 1: sign-up and onboarding
--
-- How access works here:
--   * Members can read their own rows and nothing else.
--   * Nobody writes through the API. The server checks the session, then calls
--     the functions below with the service role, so the age check, the photo
--     check and the status rules can't be skipped from a browser.

-- New objects start closed: anon and authenticated get only what is granted.
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on functions from anon, authenticated;
alter default privileges for role postgres
  revoke execute on functions from public;

-- ---------------------------------------------------------------------
-- counties and towns: where members can join from
-- ---------------------------------------------------------------------
create table public.counties (
  code     smallint primary key check (code between 1 and 47),
  name     text not null unique,
  is_open  boolean not null default false
);
comment on table public.counties is
  'Counties by official code. Only open counties can be chosen at sign-up.';

create table public.towns (
  id           uuid primary key default gen_random_uuid(),
  county_code  smallint not null references public.counties (code),
  name         text not null,
  location     extensions.geography(point, 4326) not null,
  unique (county_code, name)
);
comment on column public.towns.location is
  'Approximate centre of the area. Members are placed here; phone GPS is never stored.';

alter table public.counties enable row level security;
alter table public.towns enable row level security;

create policy "Members can read open counties"
  on public.counties for select to authenticated
  using (is_open);

create policy "Members can read towns in open counties"
  on public.towns for select to authenticated
  using (exists (
    select 1 from public.counties c where c.code = county_code and c.is_open
  ));

grant select on public.counties, public.towns to authenticated;
grant all on public.counties, public.towns to service_role;

insert into public.counties (code, name, is_open) values
  (1, 'Mombasa', true), (42, 'Kisumu', true), (47, 'Nairobi', true);

insert into public.towns (county_code, name, location)
select county_code, name,
       extensions.st_setsrid(extensions.st_makepoint(lng, lat), 4326)::extensions.geography
from (values
  (47, 'Buruburu', -1.2880, 36.8790), (47, 'City centre', -1.2864, 36.8230),
  (47, 'Dagoretti', -1.2960, 36.7510), (47, 'Donholm', -1.2960, 36.8890),
  (47, 'Eastleigh', -1.2740, 36.8500), (47, 'Embakasi', -1.3190, 36.9140),
  (47, 'Karen', -1.3190, 36.7070), (47, 'Kasarani', -1.2210, 36.8970),
  (47, 'Kayole', -1.2740, 36.9120), (47, 'Kibra', -1.3130, 36.7880),
  (47, 'Kileleshwa', -1.2790, 36.7830), (47, 'Kilimani', -1.2900, 36.7860),
  (47, 'Langata', -1.3660, 36.7380), (47, 'Lavington', -1.2780, 36.7680),
  (47, 'Parklands', -1.2620, 36.8180), (47, 'Roysambu', -1.2190, 36.8860),
  (47, 'Ruaraka', -1.2450, 36.8760), (47, 'South B', -1.3110, 36.8370),
  (47, 'South C', -1.3200, 36.8290), (47, 'Umoja', -1.2830, 36.8970),
  (47, 'Westlands', -1.2670, 36.8070),
  (1, 'Bamburi', -3.9980, 39.7200), (1, 'Changamwe', -4.0260, 39.6300),
  (1, 'Jomvu', -4.0060, 39.6080), (1, 'Kisauni', -4.0180, 39.6900),
  (1, 'Likoni', -4.0880, 39.6620), (1, 'Miritini', -4.0030, 39.5870),
  (1, 'Mombasa Island', -4.0550, 39.6680), (1, 'Nyali', -4.0220, 39.7180),
  (1, 'Shanzu', -3.9670, 39.7480), (1, 'Tudor', -4.0390, 39.6640),
  (42, 'Ahero', -0.1730, 34.9190), (42, 'City centre', -0.1022, 34.7617),
  (42, 'Katito', -0.2700, 34.9700), (42, 'Kombewa', -0.1030, 34.5180),
  (42, 'Kondele', -0.0830, 34.7750), (42, 'Mamboleo', -0.0610, 34.7900),
  (42, 'Manyatta', -0.0960, 34.7800), (42, 'Maseno', -0.0040, 34.6000),
  (42, 'Milimani', -0.1090, 34.7480), (42, 'Muhoroni', -0.1550, 35.1980),
  (42, 'Nyalenda', -0.1180, 34.7690)
) as t (county_code, name, lat, lng);

-- ---------------------------------------------------------------------
-- profiles: no date of birth and no phone number in here
-- ---------------------------------------------------------------------
create type public.member_status as enum
  ('onboarding', 'active', 'paused', 'suspended', 'banned');
create type public.gender as enum
  ('woman', 'man', 'trans_woman', 'trans_man', 'non_binary', 'self_described');
create type public.looking_for as enum ('relationship', 'casual_dating', 'friendship');

-- Letters, spaces, hyphens and apostrophes: no digits, prices or handles.
create function public.is_plain_name(value text, max_length integer)
returns boolean
language sql immutable
set search_path = ''
as $$
  select char_length(value) between 2 and max_length
     and value ~ '^[[:alpha:]]+([ ''’-][[:alpha:]]+)*$';
$$;

create table public.profiles (
  id                     uuid primary key references auth.users (id) on delete cascade,
  first_name             text not null check (public.is_plain_name(first_name, 30)),
  gender                 public.gender not null,
  gender_self_described  text check (public.is_plain_name(gender_self_described, 30)),
  show_me                public.gender[] not null check (cardinality(show_me) between 1 and 6),
  looking_for            public.looking_for[] not null check (cardinality(looking_for) between 1 and 3),
  town_id                uuid not null references public.towns (id),
  status                 public.member_status not null default 'onboarding',
  is_verified            boolean not null default false,
  onboarded_at           timestamptz,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  check ((gender = 'self_described') = (gender_self_described is not null))
);
create index profiles_town_id_idx on public.profiles (town_id);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;
create policy "Members can read their own profile"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));
grant select on public.profiles to authenticated;
grant all on public.profiles to service_role;

-- ---------------------------------------------------------------------
-- profile_private: date of birth, kept apart because row-level security
-- protects rows, not columns
-- ---------------------------------------------------------------------
create table public.profile_private (
  user_id        uuid primary key references public.profiles (id) on delete cascade,
  date_of_birth  date not null,
  created_at     timestamptz not null default now()
);

alter table public.profile_private enable row level security;
create policy "Members can read their own private details"
  on public.profile_private for select to authenticated
  using (user_id = (select auth.uid()));
grant select on public.profile_private to authenticated;
grant all on public.profile_private to service_role;

-- Today's date in Kenya, whatever time zone the server runs in.
create function public.nairobi_today()
returns date
language sql stable
set search_path = ''
as $$ select (now() at time zone 'Africa/Nairobi')::date; $$;

-- The last line of defence: no under-18 date of birth can be stored by
-- anyone, and a stored date can't be changed.
create function public.guard_date_of_birth()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.date_of_birth is distinct from old.date_of_birth then
    raise exception 'date of birth cannot be changed' using errcode = 'NG002';
  end if;
  if new.date_of_birth + interval '18 years' > public.nairobi_today() then
    raise exception 'member must be 18 or older' using errcode = 'NG001';
  end if;
  if new.date_of_birth + interval '100 years' < public.nairobi_today() then
    raise exception 'date of birth is too long ago' using errcode = 'NG003';
  end if;
  return new;
end;
$$;

create trigger profile_private_guard_date_of_birth
  before insert or update on public.profile_private
  for each row execute function public.guard_date_of_birth();

-- ---------------------------------------------------------------------
-- photos: files live in the private "photos" bucket
-- ---------------------------------------------------------------------
create type public.photo_status as enum ('pending', 'approved', 'rejected');

create table public.photos (
  id            uuid primary key,
  user_id       uuid not null references public.profiles (id) on delete cascade,
  storage_path  text not null unique,
  position      smallint not null check (position between 1 and 6),
  status        public.photo_status not null default 'pending',
  created_at    timestamptz not null default now(),
  unique (user_id, position) deferrable initially deferred,
  check (storage_path = user_id::text || '/' || id::text || '.webp')
);

alter table public.photos enable row level security;
create policy "Members can read their own photos"
  on public.photos for select to authenticated
  using (user_id = (select auth.uid()));
grant select on public.photos to authenticated;
grant all on public.photos to service_role;

-- Private bucket with no storage policies: only the server can read or write
-- files, and members see them through short-lived signed URLs.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 5242880, array['image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- ---------------------------------------------------------------------
-- consents: what a member agreed to, which wording, and when
-- ---------------------------------------------------------------------
create type public.consent_kind as enum ('sensitive_data', 'community_rules');

create table public.consents (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles (id) on delete cascade,
  kind         public.consent_kind not null,
  version      text not null check (length(version) between 1 and 40),
  accepted_at  timestamptz not null default now(),
  unique (user_id, kind, version)
);

alter table public.consents enable row level security;
create policy "Members can read their own consents"
  on public.consents for select to authenticated
  using (user_id = (select auth.uid()));
grant select on public.consents to authenticated;
grant all on public.consents to service_role;

-- ---------------------------------------------------------------------
-- signup_blocks: numbers that can't sign up for now. Only a keyed hash of
-- the number is kept, never the number itself.
-- ---------------------------------------------------------------------
create table public.signup_blocks (
  phone_hash     text primary key check (phone_hash ~ '^[0-9a-f]{64}$'),
  blocked_until  date not null,
  created_at     timestamptz not null default now()
);
comment on table public.signup_blocks is
  'Under-18 sign-up attempts. blocked_until is the day the person turns 18; expired rows are deleted.';

alter table public.signup_blocks enable row level security;
-- No policies and no grants to members: server only.
grant all on public.signup_blocks to service_role;

-- ---------------------------------------------------------------------
-- Functions the server calls (service role only)
-- ---------------------------------------------------------------------

-- Saves the basics step in one go. Raises NG001 for an under-18 date.
create function public.save_basics(
  p_user_id uuid,
  p_first_name text,
  p_date_of_birth date,
  p_gender public.gender,
  p_gender_self_described text,
  p_show_me public.gender[],
  p_looking_for public.looking_for[],
  p_town_id uuid,
  p_consent_version text
)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.towns t join public.counties c on c.code = t.county_code
    where t.id = p_town_id and c.is_open
  ) then
    raise exception 'town is not open for sign-up' using errcode = 'NG004';
  end if;

  if exists (
    select 1 from public.profiles where id = p_user_id and status <> 'onboarding'
  ) then
    raise exception 'onboarding is already finished' using errcode = 'NG005';
  end if;

  insert into public.profiles
    (id, first_name, gender, gender_self_described, show_me, looking_for, town_id)
  values
    (p_user_id, p_first_name, p_gender, p_gender_self_described, p_show_me, p_looking_for, p_town_id)
  on conflict (id) do update set
    first_name = excluded.first_name,
    gender = excluded.gender,
    gender_self_described = excluded.gender_self_described,
    show_me = excluded.show_me,
    looking_for = excluded.looking_for,
    town_id = excluded.town_id;

  -- A date that is already stored stays as it is.
  if not exists (select 1 from public.profile_private where user_id = p_user_id) then
    insert into public.profile_private (user_id, date_of_birth)
    values (p_user_id, p_date_of_birth);
  end if;

  insert into public.consents (user_id, kind, version)
  values (p_user_id, 'sensitive_data', p_consent_version)
  on conflict do nothing;
end;
$$;

-- Under 18: remember the scrambled number until their 18th birthday and
-- remove the login, in one transaction.
create function public.block_underage_signup(
  p_user_id uuid,
  p_phone_hash text,
  p_date_of_birth date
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
  if exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'this login already has a profile' using errcode = 'NG005';
  end if;

  delete from public.signup_blocks where blocked_until <= public.nairobi_today();

  insert into public.signup_blocks (phone_hash, blocked_until)
  values (p_phone_hash, v_turns_18)
  on conflict (phone_hash) do update
    set blocked_until = greatest(public.signup_blocks.blocked_until, excluded.blocked_until);

  delete from auth.users where id = p_user_id;
end;
$$;

-- Adds a checked photo at the end of the member's set. At most 6.
create function public.add_photo(
  p_user_id uuid,
  p_photo_id uuid,
  p_status public.photo_status
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_count integer;
begin
  perform 1 from public.profiles where id = p_user_id for update;
  if not found then
    raise exception 'no profile' using errcode = 'NG006';
  end if;
  select count(*) into v_count from public.photos where user_id = p_user_id;
  if v_count >= 6 then
    raise exception 'photo limit reached' using errcode = 'NG007';
  end if;
  insert into public.photos (id, user_id, storage_path, position, status)
  values (p_photo_id, p_user_id,
          p_user_id::text || '/' || p_photo_id::text || '.webp', v_count + 1, p_status);
end;
$$;

-- Deletes a photo, closes the gap, and returns the file path to remove.
create function public.delete_photo(p_user_id uuid, p_photo_id uuid)
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_path text;
  v_position smallint;
  v_status public.member_status;
begin
  select status into v_status from public.profiles where id = p_user_id for update;
  if v_status <> 'onboarding'
     and (select count(*) from public.photos where user_id = p_user_id) <= 2 then
    raise exception 'a live profile needs 2 photos' using errcode = 'NG008';
  end if;
  delete from public.photos where id = p_photo_id and user_id = p_user_id
    returning storage_path, position into v_path, v_position;
  if v_path is not null then
    update public.photos set position = position - 1
    where user_id = p_user_id and position > v_position;
  end if;
  return v_path;
end;
$$;

-- Swaps a photo with the one before it.
create function public.move_photo_earlier(p_user_id uuid, p_photo_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_position smallint;
begin
  perform 1 from public.profiles where id = p_user_id for update;
  select position into v_position from public.photos
    where id = p_photo_id and user_id = p_user_id;
  if v_position is null or v_position = 1 then
    return;
  end if;
  update public.photos
  set position = case when id = p_photo_id then v_position - 1 else v_position end
  where user_id = p_user_id and position in (v_position, v_position - 1);
end;
$$;

-- Records the rules acceptance and makes the profile live.
create function public.finish_onboarding(p_user_id uuid, p_rules_version text)
returns void
language plpgsql
set search_path = ''
as $$
begin
  perform 1 from public.profiles
    where id = p_user_id and status = 'onboarding' for update;
  if not found then
    raise exception 'nothing to finish' using errcode = 'NG005';
  end if;
  if not exists (select 1 from public.profile_private where user_id = p_user_id) then
    raise exception 'basics are missing' using errcode = 'NG006';
  end if;
  if (select count(*) from public.photos
      where user_id = p_user_id and status <> 'rejected') < 2 then
    raise exception 'at least 2 photos are needed' using errcode = 'NG008';
  end if;
  insert into public.consents (user_id, kind, version)
  values (p_user_id, 'community_rules', p_rules_version)
  on conflict do nothing;
  update public.profiles set status = 'active', onboarded_at = now() where id = p_user_id;
end;
$$;

revoke execute on function
  public.set_updated_at(),
  public.is_plain_name(text, integer),
  public.nairobi_today(),
  public.guard_date_of_birth(),
  public.save_basics(uuid, text, date, public.gender, text, public.gender[], public.looking_for[], uuid, text),
  public.block_underage_signup(uuid, text, date),
  public.add_photo(uuid, uuid, public.photo_status),
  public.delete_photo(uuid, uuid),
  public.move_photo_earlier(uuid, uuid),
  public.finish_onboarding(uuid, text)
from public, anon, authenticated;

grant execute on function
  public.is_plain_name(text, integer),
  public.nairobi_today(),
  public.save_basics(uuid, text, date, public.gender, text, public.gender[], public.looking_for[], uuid, text),
  public.block_underage_signup(uuid, text, date),
  public.add_photo(uuid, uuid, public.photo_status),
  public.delete_photo(uuid, uuid),
  public.move_photo_earlier(uuid, uuid),
  public.finish_onboarding(uuid, text)
to service_role;
