-- Phase 3: discovery, likes and matches
--
-- Same access rules as before: members read only their own rows, and every
-- write goes through a service-role function the server calls after checking
-- the session. Who may meet whom is decided in one place, open_to_meet(), so
-- blocking (Phase 4) only has to be added there.

-- The settings row must exist everywhere, not only where seed.sql runs: the
-- like limit is read from it and is never hard-coded.
insert into public.app_settings (id) values (true) on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- profiles: when the member last used Discover
-- ---------------------------------------------------------------------
alter table public.profiles
  add column last_active_at timestamptz not null default now();
comment on column public.profiles.last_active_at is
  'Used to order the deck. Never shown to other members.';
create index profiles_active_town_idx on public.profiles (town_id)
  where status = 'active' and deleted_at is null;

-- ---------------------------------------------------------------------
-- discovery_filters: a member with no row uses the defaults (any adult age,
-- their own county). Who they want to see stays in profiles.show_me.
-- ---------------------------------------------------------------------
create table public.discovery_filters (
  user_id        uuid primary key references public.profiles (id) on delete cascade,
  min_age        smallint not null default 18,
  max_age        smallint not null default 100,
  all_counties   boolean not null default false,
  county_code    smallint references public.counties (code),
  verified_only  boolean not null default false,
  updated_at     timestamptz not null default now(),
  check (min_age between 18 and 100 and max_age between min_age and 100),
  check (not (all_counties and county_code is not null))
);
comment on column public.discovery_filters.county_code is
  'A chosen county, or null for the member''s own county (or all, with all_counties).';

create trigger discovery_filters_set_updated_at
  before update on public.discovery_filters
  for each row execute function public.set_updated_at();

alter table public.discovery_filters enable row level security;
create policy "Members can read their own filters"
  on public.discovery_filters for select to authenticated
  using (user_id = (select auth.uid()));
grant select on public.discovery_filters to authenticated;
grant all on public.discovery_filters to service_role;

-- ---------------------------------------------------------------------
-- likes: likes and passes, one row per pair and direction
-- ---------------------------------------------------------------------
create table public.likes (
  from_id     uuid not null references public.profiles (id) on delete cascade,
  to_id       uuid not null references public.profiles (id) on delete cascade,
  is_pass     boolean not null default false,
  created_at  timestamptz not null default now(),
  primary key (from_id, to_id),
  check (from_id <> to_id)
);
create index likes_to_id_idx on public.likes (to_id) where not is_pass;
create index likes_from_id_created_at_idx on public.likes (from_id, created_at desc);
comment on table public.likes is
  'A pass hides someone for 30 days; a like stays. Members never see who liked or passed them here.';

alter table public.likes enable row level security;
create policy "Members can read the likes they gave"
  on public.likes for select to authenticated
  using (from_id = (select auth.uid()));
grant select on public.likes to authenticated;
grant all on public.likes to service_role;

-- ---------------------------------------------------------------------
-- matches: one row per pair, smaller ID first
-- ---------------------------------------------------------------------
create table public.matches (
  id            uuid primary key default gen_random_uuid(),
  member_a      uuid not null references public.profiles (id) on delete cascade,
  member_b      uuid not null references public.profiles (id) on delete cascade,
  created_at    timestamptz not null default now(),
  unmatched_at  timestamptz,
  a_seen_at     timestamptz,
  b_seen_at     timestamptz,
  unique (member_a, member_b),
  check (member_a < member_b)
);
create index matches_member_b_idx on public.matches (member_b);

alter table public.matches enable row level security;
create policy "Members can read their own matches"
  on public.matches for select to authenticated
  using ((select auth.uid()) in (member_a, member_b) and unmatched_at is null);
-- Not the "seen" columns: whether the other person has looked is theirs to know.
grant select (id, member_a, member_b, created_at, unmatched_at)
  on public.matches to authenticated;
grant all on public.matches to service_role;

-- ---------------------------------------------------------------------
-- Functions the server calls (service role only)
-- ---------------------------------------------------------------------

-- Whether a "Show me" choice includes a gender. "Non-binary people and other
-- genders" also covers members who described their own.
create function public.shows_gender(p_show_me public.gender[], p_gender public.gender)
returns boolean
language sql immutable
set search_path = ''
as $$
  select p_gender = any (p_show_me)
      or (p_gender = 'self_described' and 'non_binary' = any (p_show_me));
$$;

create function public.age_from(p_date_of_birth date)
returns integer
language sql stable
set search_path = ''
as $$
  select extract(year from age(public.nairobi_today(), p_date_of_birth))::integer;
$$;

-- Whether p_member can be shown to p_viewer and is open to meeting someone
-- like them: active, with an approved photo, and the viewer fits the
-- member's own "Show me" and age range. Checked in both directions for the
-- deck, and again when a like is sent.
create function public.open_to_meet(p_member_id uuid, p_viewer_id uuid)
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
      and m.status = 'active' and m.deleted_at is null
      and public.shows_gender(m.show_me, v.gender)
      and public.age_from(vp.date_of_birth)
          between coalesce(mf.min_age, 18) and coalesce(mf.max_age, 100)
      and exists (select 1 from public.photos ph
                  where ph.user_id = m.id and ph.status = 'approved')
  );
$$;

-- The next cards for a member. Same privacy rules as member_profile(): an
-- age, never the date of birth; approved photos only; no distance if hidden.
-- Verified, recently active and complete profiles come first, then nearest.
create function public.discovery_deck(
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
           coalesce(f.verified_only, false) as verified_only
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

-- Notes that a member is using the app, at most every 10 minutes.
create function public.touch_member(p_user_id uuid)
returns void
language sql
set search_path = ''
as $$
  update public.profiles set last_active_at = now()
  where id = p_user_id and last_active_at < now() - interval '10 minutes';
$$;

create function public.likes_used_today(p_user_id uuid)
returns integer
language sql stable
set search_path = ''
as $$
  select count(*)::integer from public.likes
  where from_id = p_user_id and not is_pass
    and created_at >= (public.nairobi_today()::timestamp at time zone 'Africa/Nairobi');
$$;

-- Sends a like and, if it is mutual, creates the match. Returns the
-- match, or null. Sending the same like twice changes nothing. Raises:
--   NG006 not a live member, NG015 daily limit reached,
--   NG016 the other person isn't available, NG017 the sender is paused
create function public.send_like(p_from_id uuid, p_to_id uuid)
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
    if public.likes_used_today(p_from_id) >= v_limit then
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

-- Hides someone from the deck for 30 days. Never undoes a like.
create function public.send_pass(p_from_id uuid, p_to_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if not public.is_live_member(p_from_id) then
    raise exception 'not a live member' using errcode = 'NG006';
  end if;
  insert into public.likes (from_id, to_id, is_pass)
  select p_from_id, id, true from public.profiles where id = p_to_id and id <> p_from_id
  on conflict (from_id, to_id) do update set created_at = now()
    where public.likes.is_pass;
end;
$$;

-- How many people like this member and are waiting for an answer. Someone
-- the member passed still counts: a count that dropped after a pass would
-- give away who it was.
create function public.waiting_likes_count(p_user_id uuid)
returns integer
language sql stable
set search_path = ''
as $$
  select count(*)::integer
  from public.likes l
  join public.profiles p on p.id = l.from_id
  where l.to_id = p_user_id and not l.is_pass
    and p.status = 'active' and p.deleted_at is null
    and not exists (select 1 from public.likes mine
                    where mine.from_id = p_user_id and mine.to_id = l.from_id
                      and not mine.is_pass);
$$;

-- A member's matches, newest first. People who paused stay (their chats
-- do too); deleted, suspended and banned accounts disappear.
create function public.member_matches(p_user_id uuid)
returns table (
  match_id uuid,
  member_id uuid,
  first_name text,
  is_verified boolean,
  photo_path text,
  matched_at timestamptz,
  is_new boolean
)
language sql stable
set search_path = ''
as $$
  select m.id, p.id, p.first_name, p.is_verified,
         (select ph.storage_path from public.photos ph
          where ph.user_id = p.id and ph.status = 'approved'
          order by ph.position limit 1),
         m.created_at,
         case when m.member_a = p_user_id then m.a_seen_at else m.b_seen_at end is null
  from public.matches m
  join public.profiles p
    on p.id = case when m.member_a = p_user_id then m.member_b else m.member_a end
  where p_user_id in (m.member_a, m.member_b)
    and m.unmatched_at is null
    and p.status in ('active', 'paused') and p.deleted_at is null
    and public.is_live_member(p_user_id)
  order by m.created_at desc, m.id;
$$;

-- Marks one match, or all of them (null), as seen by this member.
create function public.mark_matches_seen(p_user_id uuid, p_match_id uuid default null)
returns void
language sql
set search_path = ''
as $$
  update public.matches set
    a_seen_at = case when member_a = p_user_id then coalesce(a_seen_at, now()) else a_seen_at end,
    b_seen_at = case when member_b = p_user_id then coalesce(b_seen_at, now()) else b_seen_at end
  where p_user_id in (member_a, member_b)
    and (p_match_id is null or id = p_match_id);
$$;

create function public.save_filters(
  p_user_id uuid,
  p_show_me public.gender[],
  p_min_age integer,
  p_max_age integer,
  p_all_counties boolean,
  p_county_code integer,
  p_verified_only boolean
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
end;
$$;

revoke execute on function
  public.shows_gender(public.gender[], public.gender),
  public.age_from(date),
  public.open_to_meet(uuid, uuid),
  public.discovery_deck(uuid, integer, uuid[]),
  public.touch_member(uuid),
  public.likes_used_today(uuid),
  public.send_like(uuid, uuid),
  public.send_pass(uuid, uuid),
  public.waiting_likes_count(uuid),
  public.member_matches(uuid),
  public.mark_matches_seen(uuid, uuid),
  public.save_filters(uuid, public.gender[], integer, integer, boolean, integer, boolean)
from public, anon, authenticated;

grant execute on function
  public.shows_gender(public.gender[], public.gender),
  public.age_from(date),
  public.open_to_meet(uuid, uuid),
  public.discovery_deck(uuid, integer, uuid[]),
  public.touch_member(uuid),
  public.likes_used_today(uuid),
  public.send_like(uuid, uuid),
  public.send_pass(uuid, uuid),
  public.waiting_likes_count(uuid),
  public.member_matches(uuid),
  public.mark_matches_seen(uuid, uuid),
  public.save_filters(uuid, public.gender[], integer, integer, boolean, integer, boolean)
to service_role;
