-- Phase 4: chat, blocking, reports, message checks and push devices
--
-- Same access rules as before: members read only what is theirs, and every
-- write goes through a service-role function the server calls after checking
-- the session. Live updates are signals on a private Realtime channel per
-- member; they never carry the text of a message.

-- ---------------------------------------------------------------------
-- messages
-- ---------------------------------------------------------------------
create table public.messages (
  id         bigint generated always as identity primary key,
  match_id   uuid not null references public.matches (id) on delete cascade,
  sender_id  uuid not null references public.profiles (id) on delete cascade,
  client_id  uuid not null,
  body       text not null check (char_length(body) between 1 and 1000),
  sent_at    timestamptz not null default now(),
  read_at    timestamptz,
  unique (sender_id, client_id)
);
create index messages_match_id_id_idx on public.messages (match_id, id desc);
create index messages_unread_idx on public.messages (match_id, sender_id) where read_at is null;
comment on column public.messages.client_id is
  'Made by the sender''s phone, so trying again never sends a message twice.';

alter table public.messages enable row level security;
-- The subquery runs under the policy on matches: own and not unmatched.
create policy "Members can read messages in their open matches"
  on public.messages for select to authenticated
  using (exists (select 1 from public.matches m where m.id = match_id));
grant select on public.messages to authenticated;
grant all on public.messages to service_role;

-- ---------------------------------------------------------------------
-- blocks
-- ---------------------------------------------------------------------
create table public.blocks (
  blocker_id  uuid not null references public.profiles (id) on delete cascade,
  blocked_id  uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index blocks_blocked_id_idx on public.blocks (blocked_id);

alter table public.blocks enable row level security;
create policy "Members can read the blocks they made"
  on public.blocks for select to authenticated
  using (blocker_id = (select auth.uid()));
grant select on public.blocks to authenticated;
grant all on public.blocks to service_role;

-- ---------------------------------------------------------------------
-- reports and message_flags: what moderators review. They hold copies, and
-- outlive the accounts, so deleting an account can't wipe the evidence.
-- Closed cases are erased after 90 days (purge_closed_cases).
-- ---------------------------------------------------------------------
create type public.report_reason as enum
  ('under_18', 'selling', 'scam', 'threats', 'harassment', 'explicit', 'other');
create type public.case_status as enum ('open', 'closed');

create table public.reports (
  id             uuid primary key default gen_random_uuid(),
  reporter_id    uuid references public.profiles (id) on delete set null,
  reported_id    uuid references public.profiles (id) on delete set null,
  reported_name  text not null,
  reported_bio   text,
  reason         public.report_reason not null,
  details        text check (char_length(details) <= 1000),
  evidence       jsonb not null default '[]',
  status         public.case_status not null default 'open',
  created_at     timestamptz not null default now(),
  closed_at      timestamptz,
  check ((status = 'closed') = (closed_at is not null))
);
create index reports_reporter_idx on public.reports (reporter_id, created_at desc);
create index reports_reported_idx on public.reports (reported_id);
comment on column public.reports.evidence is
  'The last 50 messages between the two when the report was made: from, body, sent_at.';

create table public.message_flags (
  id          uuid primary key default gen_random_uuid(),
  message_id  bigint references public.messages (id) on delete set null,
  sender_id   uuid references public.profiles (id) on delete set null,
  sender_name text not null,
  kinds       public.banned_term_kind[] not null check (cardinality(kinds) > 0),
  body        text not null,
  sent_at     timestamptz not null,
  status      public.case_status not null default 'open',
  created_at  timestamptz not null default now(),
  closed_at   timestamptz,
  check ((status = 'closed') = (closed_at is not null))
);
create index message_flags_sender_idx on public.message_flags (sender_id);
create index message_flags_message_idx on public.message_flags (message_id);

alter table public.reports enable row level security;
alter table public.message_flags enable row level security;
-- No policies and no grants to members: server and staff only. A sender is
-- never told their message was flagged.
grant all on public.reports, public.message_flags to service_role;

-- Everything waiting for a moderator: urgent first, then oldest.
create view public.moderation_queue with (security_invoker = true) as
  select 'report'::text as kind, r.id, r.reported_id as member_id, r.reported_name as member_name,
         r.reason::text as reason, r.reason = 'under_18' as urgent, r.created_at
  from public.reports r where r.status = 'open'
  union all
  select 'message', f.id, f.sender_id, f.sender_name,
         array_to_string(f.kinds, ', '), false, f.created_at
  from public.message_flags f where f.status = 'open'
  order by urgent desc, created_at;
revoke all on public.moderation_queue from anon, authenticated;
grant select on public.moderation_queue to service_role;

-- ---------------------------------------------------------------------
-- push_subscriptions: phones and browsers that asked for notifications
-- ---------------------------------------------------------------------
create table public.push_subscriptions (
  endpoint    text primary key check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  p256dh      text not null check (char_length(p256dh) between 80 and 100),
  auth        text not null check (char_length(auth) between 16 and 40),
  created_at  timestamptz not null default now()
);
create index push_subscriptions_user_id_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;
create policy "Members can read their own push devices"
  on public.push_subscriptions for select to authenticated
  using (user_id = (select auth.uid()));
grant select on public.push_subscriptions to authenticated;
grant all on public.push_subscriptions to service_role;

-- ---------------------------------------------------------------------
-- Realtime: each member may listen to their own channel, and nobody may
-- send on any channel from a browser (no insert policy).
-- ---------------------------------------------------------------------
create policy "Members can listen to their own channel"
  on realtime.messages for select to authenticated
  using (
    realtime.messages.extension = 'broadcast'
    and (select realtime.topic()) = 'member:' || (select auth.uid())::text
  );

create function public.signal_member(p_user_id uuid, p_event text, p_match_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  select realtime.send(jsonb_build_object('match_id', p_match_id), p_event,
                       'member:' || p_user_id::text, true);
$$;

-- ---------------------------------------------------------------------
-- Text rules: every kind a text breaks, not only the first
-- ---------------------------------------------------------------------
create function public.text_rule_breaks(p_text text)
returns public.banned_term_kind[]
language plpgsql stable
set search_path = ''
as $$
declare
  v_text text := lower(regexp_replace(coalesce(p_text, ''), '\s+', ' ', 'g'));
  v_kinds public.banned_term_kind[] := '{}';
begin
  -- 9 or more digits, spaced or not: a phone number. Links, emails, @handles.
  if v_text ~ '(\d[ .\-]?){9,}'
     or v_text ~ '(https?://|www\.|\m[a-z0-9-]+\.(com|co\.ke|ke|net|org|me|ly)\M|@[a-z0-9_.]{2,})' then
    v_kinds := v_kinds || 'contact'::public.banned_term_kind;
  end if;
  -- prices: "2k", "5,000/=", "1500 bob"
  if v_text ~ '(\m\d+ ?k\M|\d ?/=|\m\d+ ?bob\M)' then
    v_kinds := v_kinds || 'money'::public.banned_term_kind;
  end if;

  return v_kinds || array(
    select distinct kind
    from public.banned_terms
    where is_active
      and kind <> all (v_kinds)
      and v_text ~ ('(^|[^[:alnum:]])' || regexp_replace(term, '([.\-+*?()\[\]{}|^$\\])', '\\\1', 'g') || '($|[^[:alnum:]])')
    order by kind desc
  );
end;
$$;

-- For bios: the first rule broken, as before.
create or replace function public.text_rule_break(p_text text)
returns public.banned_term_kind
language sql stable
set search_path = ''
as $$ select (public.text_rule_breaks(p_text))[1]; $$;

-- ---------------------------------------------------------------------
-- Blocking, everywhere two members could meet
-- ---------------------------------------------------------------------
create function public.blocked_between(p_a uuid, p_b uuid)
returns boolean
language sql stable
set search_path = ''
as $$
  select exists (
    select 1 from public.blocks
    where (blocker_id = p_a and blocked_id = p_b) or (blocker_id = p_b and blocked_id = p_a)
  );
$$;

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
      and m.status = 'active' and m.deleted_at is null
      and public.shows_gender(m.show_me, v.gender)
      and public.age_from(vp.date_of_birth)
          between coalesce(mf.min_age, 18) and coalesce(mf.max_age, 100)
      and exists (select 1 from public.photos ph
                  where ph.user_id = m.id and ph.status = 'approved')
      and not public.blocked_between(m.id, v.id)
  );
$$;

-- As in Phase 2, but closed to people who blocked each other or unmatched.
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

create or replace function public.waiting_likes_count(p_user_id uuid)
returns integer
language sql stable
set search_path = ''
as $$
  select count(*)::integer
  from public.likes l
  join public.profiles p on p.id = l.from_id
  where l.to_id = p_user_id and not l.is_pass
    and p.status = 'active' and p.deleted_at is null
    and not public.blocked_between(l.from_id, p_user_id)
    and not exists (select 1 from public.likes mine
                    where mine.from_id = p_user_id and mine.to_id = l.from_id
                      and not mine.is_pass);
$$;

-- ---------------------------------------------------------------------
-- Chat functions
-- ---------------------------------------------------------------------

-- The other person in an open chat, or null: not unmatched, both accounts
-- in use (paused members keep their chats).
create function public.chat_partner(p_user_id uuid, p_match_id uuid)
returns uuid
language sql stable
set search_path = ''
as $$
  select p.id
  from public.matches m
  join public.profiles p
    on p.id = case when m.member_a = p_user_id then m.member_b else m.member_a end
  where m.id = p_match_id
    and p_user_id in (m.member_a, m.member_b)
    and m.unmatched_at is null
    and public.is_live_member(p.id)
    and public.is_live_member(p_user_id);
$$;

-- Sends a message. Contact details are flagged in a chat's first 10
-- messages; money and selling at any point. A flagged message is still
-- delivered, with a copy for the moderators. Raises:
--   NG019 the chat is closed, NG020 the sender isn't verified
create function public.send_message(
  p_sender_id uuid,
  p_match_id uuid,
  p_client_id uuid,
  p_body text
)
returns public.messages
language plpgsql
set search_path = ''
as $$
declare
  v_message public.messages;
  v_partner uuid;
  v_kinds public.banned_term_kind[];
  v_before integer;
begin
  -- One at a time per chat, so the first 10 are counted right and an
  -- unmatch or block can't slip in between.
  perform 1 from public.matches where id = p_match_id for no key update;
  v_partner := public.chat_partner(p_sender_id, p_match_id);
  if v_partner is null then
    raise exception 'chat is closed' using errcode = 'NG019';
  end if;
  if not (select is_verified from public.profiles where id = p_sender_id) then
    raise exception 'only verified members can send messages' using errcode = 'NG020';
  end if;

  select * into v_message from public.messages
    where sender_id = p_sender_id and client_id = p_client_id;
  if found then
    return v_message;
  end if;

  select count(*) into v_before
  from (select 1 from public.messages where match_id = p_match_id limit 10) first_ten;

  insert into public.messages (match_id, sender_id, client_id, body)
  values (p_match_id, p_sender_id, p_client_id, btrim(p_body, E' \t\r\n'))
  returning * into v_message;

  v_kinds := public.text_rule_breaks(v_message.body);
  if v_before >= 10 then
    v_kinds := array_remove(v_kinds, 'contact');
  end if;
  if cardinality(v_kinds) > 0 then
    insert into public.message_flags (message_id, sender_id, sender_name, kinds, body, sent_at)
    select v_message.id, id, first_name, v_kinds, v_message.body, v_message.sent_at
    from public.profiles where id = p_sender_id;
  end if;

  perform public.signal_member(v_partner, 'message', p_match_id);
  perform public.signal_member(p_sender_id, 'message', p_match_id);
  return v_message;
end;
$$;

-- Marks the other person's messages as read, and the match as seen.
create function public.mark_chat_read(p_user_id uuid, p_match_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_partner uuid := public.chat_partner(p_user_id, p_match_id);
begin
  if v_partner is null then
    return;
  end if;
  perform public.mark_matches_seen(p_user_id, p_match_id);
  update public.messages set read_at = now()
  where match_id = p_match_id and sender_id = v_partner and read_at is null;
  if found then
    perform public.signal_member(v_partner, 'read', p_match_id);
  end if;
end;
$$;

-- Open chats: new matches without messages and conversations, newest first.
create function public.member_chats(p_user_id uuid)
returns table (
  match_id uuid,
  member_id uuid,
  first_name text,
  is_verified boolean,
  photo_path text,
  matched_at timestamptz,
  is_new boolean,
  last_body text,
  last_at timestamptz,
  last_is_mine boolean,
  unread integer
)
language sql stable
set search_path = ''
as $$
  select m.match_id, m.member_id, m.first_name, m.is_verified, m.photo_path, m.matched_at, m.is_new,
         last.body, last.sent_at, last.sender_id = p_user_id,
         (select count(*)::integer from public.messages u
          where u.match_id = m.match_id and u.sender_id = m.member_id and u.read_at is null)
  from public.member_matches(p_user_id) m
  left join lateral (
    select body, sent_at, sender_id from public.messages x
    where x.match_id = m.match_id order by x.id desc limit 1
  ) last on true
  order by coalesce(last.sent_at, m.matched_at) desc, m.match_id;
$$;

-- ---------------------------------------------------------------------
-- Unmatch, block, report
-- ---------------------------------------------------------------------

-- Closes the match between two members for both at once, and for good.
create function public.close_match(p_a uuid, p_b uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_match uuid;
begin
  update public.matches set unmatched_at = now()
  where member_a = least(p_a, p_b) and member_b = greatest(p_a, p_b) and unmatched_at is null
  returning id into v_match;
  if v_match is not null then
    perform public.signal_member(p_a, 'closed', v_match);
    perform public.signal_member(p_b, 'closed', v_match);
  end if;
end;
$$;

create function public.unmatch(p_user_id uuid, p_match_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_other uuid;
begin
  select case when member_a = p_user_id then member_b else member_a end into v_other
  from public.matches where id = p_match_id and p_user_id in (member_a, member_b);
  if v_other is not null then
    perform public.close_match(p_user_id, v_other);
  end if;
end;
$$;

create function public.block_member(p_user_id uuid, p_member_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if not public.is_live_member(p_user_id) then
    raise exception 'not a live member' using errcode = 'NG006';
  end if;
  insert into public.blocks (blocker_id, blocked_id)
  select p_user_id, id from public.profiles where id = p_member_id and id <> p_user_id
  on conflict do nothing;
  perform public.close_match(p_user_id, p_member_id);
end;
$$;

create function public.unblock_member(p_user_id uuid, p_member_id uuid)
returns void
language sql
set search_path = ''
as $$
  delete from public.blocks where blocker_id = p_user_id and blocked_id = p_member_id;
$$;

create function public.blocked_members(p_user_id uuid)
returns table (member_id uuid, first_name text, blocked_at timestamptz)
language sql stable
set search_path = ''
as $$
  select p.id, p.first_name, b.created_at
  from public.blocks b join public.profiles p on p.id = b.blocked_id
  where b.blocker_id = p_user_id
  order by b.created_at desc;
$$;

-- Reports a member, with a copy of the last 50 messages between the two,
-- and blocks them in the same step if asked. If someone they matched with
-- says a member may be under 18, that account is suspended at once until a
-- moderator has looked. At most 10 reports a day (NG018).
create function public.report_member(
  p_user_id uuid,
  p_member_id uuid,
  p_reason public.report_reason,
  p_details text,
  p_block boolean
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
  v_match uuid;
begin
  perform 1 from public.profiles where id = p_user_id for no key update;
  if not public.is_live_member(p_user_id) then
    raise exception 'not a live member' using errcode = 'NG006';
  end if;
  if (select count(*) from public.reports
      where reporter_id = p_user_id and created_at > now() - interval '1 day') >= 10 then
    raise exception 'too many reports today' using errcode = 'NG018';
  end if;

  select id into v_match from public.matches
  where member_a = least(p_user_id, p_member_id) and member_b = greatest(p_user_id, p_member_id);

  insert into public.reports
    (reporter_id, reported_id, reported_name, reported_bio, reason, details, evidence)
  select p_user_id, p.id, p.first_name, p.bio, p_reason, nullif(btrim(p_details), ''),
    coalesce((
      select jsonb_agg(jsonb_build_object(
               'from', case when x.sender_id = p_user_id then 'reporter' else 'reported' end,
               'body', x.body, 'sent_at', x.sent_at) order by x.id)
      from (select * from public.messages where match_id = v_match order by id desc limit 50) x
    ), '[]')
  from public.profiles p where p.id = p_member_id and p.id <> p_user_id
  returning id into v_id;
  if v_id is null then
    raise exception 'no such member' using errcode = 'NG016';
  end if;

  if p_reason = 'under_18' and v_match is not null then
    update public.profiles set status = 'suspended'
    where id = p_member_id and status in ('active', 'paused');
  end if;
  if p_block then
    perform public.block_member(p_user_id, p_member_id);
  end if;
  return v_id;
end;
$$;

-- Erases cases closed more than 90 days ago. Open cases stay.
create function public.purge_closed_cases()
returns integer
language sql
set search_path = ''
as $$
  with r as (
    delete from public.reports where closed_at < now() - interval '90 days' returning 1
  ), f as (
    delete from public.message_flags where closed_at < now() - interval '90 days' returning 1
  )
  select ((select count(*) from r) + (select count(*) from f))::integer;
$$;

-- ---------------------------------------------------------------------
-- Push devices
-- ---------------------------------------------------------------------

-- A device belongs to whoever turned notifications on last, so a shared
-- phone never shows another member's.
create function public.save_push_subscription(
  p_user_id uuid, p_endpoint text, p_p256dh text, p_auth text
)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if not public.is_live_member(p_user_id) then
    raise exception 'not a live member' using errcode = 'NG006';
  end if;
  insert into public.push_subscriptions (endpoint, user_id, p256dh, auth)
  values (p_endpoint, p_user_id, p_p256dh, p_auth)
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
  -- Enough for anyone's own phones and computers.
  delete from public.push_subscriptions
  where user_id = p_user_id and endpoint not in (
    select endpoint from public.push_subscriptions
    where user_id = p_user_id order by created_at desc, endpoint limit 10);
end;
$$;

create function public.push_devices(p_user_id uuid)
returns table (endpoint text, p256dh text, auth text)
language sql stable
set search_path = ''
as $$
  select endpoint, p256dh, auth from public.push_subscriptions
  where user_id = p_user_id and public.is_live_member(p_user_id);
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'signal_member(uuid, text, uuid)', 'text_rule_breaks(text)', 'blocked_between(uuid, uuid)',
    'chat_partner(uuid, uuid)', 'send_message(uuid, uuid, uuid, text)',
    'mark_chat_read(uuid, uuid)', 'member_chats(uuid)', 'close_match(uuid, uuid)',
    'unmatch(uuid, uuid)', 'block_member(uuid, uuid)', 'unblock_member(uuid, uuid)',
    'blocked_members(uuid)', 'report_member(uuid, uuid, public.report_reason, text, boolean)',
    'purge_closed_cases()', 'save_push_subscription(uuid, text, text, text)', 'push_devices(uuid)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end;
$$;
