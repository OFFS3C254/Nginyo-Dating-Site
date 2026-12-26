-- pgTAP tests for the Phase 3 tables and functions.
begin;
create extension if not exists pgtap with schema extensions;

select no_plan();

select policies_are('public', 'discovery_filters', array['Members can read their own filters']);
select policies_are('public', 'likes', array['Members can read the likes they gave']);
select policies_are('public', 'matches', array['Members can read their own matches']);
select ok((select bool_and(relrowsecurity) from pg_class
  where oid in ('public.discovery_filters'::regclass, 'public.likes'::regclass, 'public.matches'::regclass)),
  'row-level security is on');

-- Everyone else in the local database is out of the way for this test.
update public.profiles set status = 'suspended';

-- Fixtures --------------------------------------------------------------------
create function pg_temp.uid(p_key text) returns uuid language sql immutable as $$
  select ('00000000-0000-0000-0000-0000000d00' || p_key)::uuid;
$$;
create function pg_temp.member(
  p_key text, p_name text, p_gender public.gender, p_show public.gender[],
  p_age integer, p_town text, p_county integer
) returns void language plpgsql as $$
declare v_id uuid := pg_temp.uid(p_key);
begin
  insert into auth.users (id, email, raw_app_meta_data)
    values (v_id, 'discovery-' || p_key || '@example.com', '{"provider":"google"}');
  perform public.save_basics(v_id, p_name,
    (public.nairobi_today() - make_interval(years => p_age, days => 40))::date, p_gender,
    case when p_gender = 'self_described' then 'Genderfluid' end, p_show, '{relationship}',
    (select id from public.towns where name = p_town and county_code = p_county), 'v1');
  perform public.add_photo(v_id, gen_random_uuid(), 'approved');
  perform public.add_photo(v_id, gen_random_uuid(), 'pending');
  perform public.finish_onboarding(v_id, 'v1');
  update public.profiles set is_verified = true where id = v_id;
end;
$$;
create function pg_temp.deck(p_key text) returns text[] language sql as $$
  select coalesce(array_agg(first_name order by n), '{}')
  from public.discovery_deck(pg_temp.uid(p_key), 20) with ordinality as d
    (id, first_name, age, town, county, distance_km, is_verified, photo_paths, n);
$$;

select pg_temp.member('01', 'Kamau',   'man',            '{woman}',      30, 'Westlands', 47);
select pg_temp.member('02', 'Wanjiru', 'woman',          '{man}',        28, 'Karen',     47);
select pg_temp.member('03', 'Achieng', 'woman',          '{man}',        35, 'Parklands', 47);
select pg_temp.member('04', 'Njeri',   'woman',          '{woman}',      29, 'Westlands', 47);
select pg_temp.member('05', 'Fatuma',  'woman',          '{man}',        27, 'Nyali',      1);
select pg_temp.member('06', 'Otieno',  'man',            '{woman}',      33, 'Westlands', 47);
select pg_temp.member('07', 'Sasha',   'self_described', '{non_binary}', 26, 'Westlands', 47);
select pg_temp.member('08', 'Robin',   'non_binary',     '{non_binary}', 26, 'Westlands', 47);

-- The deck --------------------------------------------------------------------
select is(pg_temp.deck('01'), array['Achieng', 'Wanjiru'],
  'both ways: women who want men, in the same county, nearest first');
select is(pg_temp.deck('08'), array['Sasha'],
  '"Non-binary people and other genders" includes members who described their own');
select is(pg_temp.deck('07'), array['Robin'], 'and they see others too');
select is(
  (select age from public.discovery_deck(pg_temp.uid('01'), 20) where first_name = 'Wanjiru'),
  28, 'cards show an age');
select is(
  (select cardinality(photo_paths) from public.discovery_deck(pg_temp.uid('01'), 20) where first_name = 'Wanjiru'),
  1, 'only approved photos are on cards');
select is((select count(*)::integer from public.discovery_deck(pg_temp.uid('01'), 1)), 1, 'the deck has a size');
select is(
  (select array_agg(first_name) from public.discovery_deck(pg_temp.uid('01'), 20, array[pg_temp.uid('03')])),
  array['Wanjiru'], 'cards already held can be left out');

select public.set_hide_distance(pg_temp.uid('03'), true);
select is(
  (select distance_km from public.discovery_deck(pg_temp.uid('01'), 20) where first_name = 'Achieng'),
  null, 'a hidden distance is not on the card');

-- Staff approve members by selfie before they meet anyone
update public.profiles set is_verified = false where id = pg_temp.uid('02');
select is(pg_temp.deck('01'), array['Achieng'], 'a member waiting for approval is hidden');
select is(pg_temp.deck('02'), array[]::text[], 'and sees nobody');
select throws_ok($$select public.send_like(pg_temp.uid('02'), pg_temp.uid('01'))$$, 'NG016', null, 'or likes anybody');
select throws_ok($$select public.send_like(pg_temp.uid('01'), pg_temp.uid('02'))$$, 'NG016', null, 'or is liked');
select is_empty($$select 1 from public.member_profile(pg_temp.uid('01'), pg_temp.uid('02'))$$, 'their profile is hidden');
select is_empty($$select 1 from public.member_profile(pg_temp.uid('02'), pg_temp.uid('01'))$$, 'and other profiles from them');
update public.profiles set is_verified = true where id = pg_temp.uid('02');
update public.profiles set last_active_at = now() - interval '20 days' where id = pg_temp.uid('03');
select is(pg_temp.deck('01'), array['Wanjiru', 'Achieng'], 'recently active members come first');

select public.set_paused(pg_temp.uid('03'), true);
select is(pg_temp.deck('01'), array['Wanjiru'], 'paused members are hidden');
select is(pg_temp.deck('03'), array[]::text[], 'a paused member gets no cards');
select public.set_paused(pg_temp.uid('03'), false);
select public.request_account_deletion(pg_temp.uid('03'));
select is(pg_temp.deck('01'), array['Wanjiru'], 'deleted members are hidden');
select public.restore_account(pg_temp.uid('03'));
update public.photos set status = 'rejected' where user_id = pg_temp.uid('03');
select is(pg_temp.deck('01'), array['Wanjiru'], 'a member with no approved photo is hidden');
update public.photos set status = 'approved' where user_id = pg_temp.uid('03');

-- Filters ----------------------------------------------------------------------
select lives_ok($$select public.save_filters(pg_temp.uid('01'), '{woman}', 30, 40, false, null, false)$$, 'filters save');
select is(pg_temp.deck('01'), array['Achieng'], 'my age range applies');
select lives_ok($$select public.save_filters(pg_temp.uid('01'), '{woman}', 18, 100, true, null, false)$$, 'all counties');
select is((select count(*)::integer from public.discovery_deck(pg_temp.uid('01'), 20)), 3, 'other counties show');
select lives_ok($$select public.save_filters(pg_temp.uid('01'), '{woman}', 18, 100, false, 1, false)$$, 'one other county');
select is(pg_temp.deck('01'), array['Fatuma'], 'a chosen county applies');
select lives_ok($$select public.save_filters(pg_temp.uid('01'), '{woman}', 18, 100, false, null, false)$$, 'back to defaults');
select lives_ok($$select public.save_filters(pg_temp.uid('02'), '{man}', 18, 25, false, null, false)$$, 'Wanjiru wants 18 to 25');
select is(pg_temp.deck('01'), array['Achieng'], 'their age range counts too');
select throws_ok($$select public.send_like(pg_temp.uid('01'), pg_temp.uid('02'))$$,
  'NG016', null, 'and a like outside it is refused');
select lives_ok($$select public.save_filters(pg_temp.uid('02'), '{man}', 18, 100, false, null, false)$$, 'Wanjiru widens it');
select throws_ok($$select public.save_filters(pg_temp.uid('01'), '{woman}', 17, 40, false, null, false)$$,
  '23514', null, 'nobody can look for under-18s');
select throws_ok($$select public.save_filters(pg_temp.uid('01'), '{woman}', 40, 30, false, null, false)$$,
  '23514', null, 'an upside-down age range is refused');
select throws_ok($$select public.save_filters(pg_temp.uid('01'), '{woman}', 18, 40, false, 12, false)$$,
  'NG004', null, 'a closed county is refused');

-- Passes -----------------------------------------------------------------------
select lives_ok($$select public.send_pass(pg_temp.uid('01'), pg_temp.uid('03'))$$, 'a pass is saved');
select is(pg_temp.deck('01'), array['Wanjiru'], 'a passed member is hidden');
update public.likes set created_at = now() - interval '31 days' where from_id = pg_temp.uid('01');
select is(pg_temp.deck('01'), array['Wanjiru', 'Achieng'], 'and comes back after 30 days');
select lives_ok($$select public.send_pass(pg_temp.uid('01'), gen_random_uuid())$$, 'passing nobody does nothing');

-- Likes and matches ------------------------------------------------------------
select is(public.send_like(pg_temp.uid('01'), pg_temp.uid('02')), null, 'a first like is not a match');
select is(public.likes_used_today(pg_temp.uid('01')), 1, 'it counts for today, passes do not');
select is(pg_temp.deck('01'), array['Achieng'], 'a liked member leaves the deck');
select is(public.send_like(pg_temp.uid('01'), pg_temp.uid('02')), null, 'liking twice changes nothing');
select is(public.likes_used_today(pg_temp.uid('01')), 1, 'and is not counted twice');
select public.send_pass(pg_temp.uid('01'), pg_temp.uid('02'));
select ok((select not is_pass from public.likes where from_id = pg_temp.uid('01') and to_id = pg_temp.uid('02')),
  'a pass never undoes a like');
select is(public.waiting_likes_count(pg_temp.uid('02')), 1, 'Wanjiru has one like waiting');
select public.send_pass(pg_temp.uid('02'), pg_temp.uid('01'));
select is(public.waiting_likes_count(pg_temp.uid('02')), 1, 'passing does not give away who liked them');

select isnt(public.send_like(pg_temp.uid('02'), pg_temp.uid('01')), null, 'a like back, even after a pass, is a match');
select is((select count(*)::integer from public.matches
  where pg_temp.uid('01') in (member_a, member_b)), 1, 'there is one match');
select is(public.waiting_likes_count(pg_temp.uid('02')), 0, 'the like is no longer waiting');
select results_eq(
  $$select member_id, first_name, is_new from public.member_matches(pg_temp.uid('01'))$$,
  $$values (pg_temp.uid('02'), 'Wanjiru'::text, true)$$, 'the first liker sees the match as new');
select public.mark_matches_seen(pg_temp.uid('01'));
select is((select is_new from public.member_matches(pg_temp.uid('01'))), false, 'seen by one');
select is((select is_new from public.member_matches(pg_temp.uid('02'))), true, 'still new to the other');
select public.mark_matches_seen(pg_temp.uid('06'), (select id from public.matches
  where pg_temp.uid('01') in (member_a, member_b)));
select is((select is_new from public.member_matches(pg_temp.uid('02'))), true, 'an outsider cannot mark it');
select is_empty($$select 1 from public.member_matches(pg_temp.uid('06'))$$, 'an outsider has no matches');

select public.set_paused(pg_temp.uid('02'), true);
select isnt_empty($$select 1 from public.member_matches(pg_temp.uid('01'))$$, 'a paused match stays');
select public.set_paused(pg_temp.uid('02'), false);
select public.request_account_deletion(pg_temp.uid('02'));
select is_empty($$select 1 from public.member_matches(pg_temp.uid('01'))$$, 'a deleted match disappears');
select public.restore_account(pg_temp.uid('02'));

select throws_ok($$select public.send_like(pg_temp.uid('01'), pg_temp.uid('04'))$$,
  'NG016', null, 'someone who does not want to see men cannot be liked by one');
select throws_ok($$select public.send_like(pg_temp.uid('01'), pg_temp.uid('01'))$$,
  'NG016', null, 'nobody can like themselves');
select public.set_paused(pg_temp.uid('06'), true);
select throws_ok($$select public.send_like(pg_temp.uid('06'), pg_temp.uid('03'))$$,
  'NG017', null, 'a paused member cannot like');
select public.set_paused(pg_temp.uid('06'), false);

-- The daily limit, read from the database -------------------------------------
update public.app_settings set free_daily_likes = 2;
select lives_ok($$select public.send_like(pg_temp.uid('01'), pg_temp.uid('03'))$$, 'the second like is allowed');
select throws_ok($$select public.send_like(pg_temp.uid('01'), pg_temp.uid('05'))$$,
  'NG015', null, 'the third is refused');
select is(public.send_like(pg_temp.uid('01'), pg_temp.uid('03')), null, 'repeating a sent like is not refused');
update public.likes
  set created_at = (public.nairobi_today()::timestamp at time zone 'Africa/Nairobi') - interval '1 second'
  where from_id = pg_temp.uid('01');
select is(public.likes_used_today(pg_temp.uid('01')), 0, 'the count starts again at midnight in Nairobi');
select lives_ok($$select public.send_like(pg_temp.uid('01'), pg_temp.uid('05'))$$, 'and likes work again');

-- What members can touch --------------------------------------------------------
set local role anon;
select throws_ok('select * from public.likes', '42501', null, 'anon cannot read likes');
select throws_ok('select id from public.matches', '42501', null, 'anon cannot read matches');
select throws_ok('select * from public.discovery_filters', '42501', null, 'anon cannot read filters');
reset role;

set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-0000000d0002", "role": "authenticated"}';
select results_eq('select distinct from_id from public.likes',
  array['00000000-0000-0000-0000-0000000d0002'::uuid], 'a member reads only the likes they gave');
select is((select count(*)::integer from public.matches), 1, 'a member reads their own match');
select throws_ok('select a_seen_at from public.matches', '42501', null, 'but not who has seen it');
select throws_ok($$insert into public.likes (from_id, to_id)
  values ('00000000-0000-0000-0000-0000000d0002', '00000000-0000-0000-0000-0000000d0006')$$,
  '42501', null, 'members cannot add likes around the limit');
select throws_ok('delete from public.likes', '42501', null, 'or remove them');
select throws_ok($$insert into public.matches (member_a, member_b)
  values ('00000000-0000-0000-0000-0000000d0002', '00000000-0000-0000-0000-0000000d0006')$$,
  '42501', null, 'members cannot make matches');
select throws_ok('update public.discovery_filters set min_age = 18', '42501', null, 'or change filters directly');
select throws_ok($$select * from public.discovery_deck('00000000-0000-0000-0000-0000000d0001', 20)$$,
  '42501', null, 'members cannot read anyone''s deck');
select throws_ok($$select public.waiting_likes_count('00000000-0000-0000-0000-0000000d0002')$$,
  '42501', null, 'or call the like functions');
select throws_ok($$select public.send_like('00000000-0000-0000-0000-0000000d0006', '00000000-0000-0000-0000-0000000d0002')$$,
  '42501', null, 'or like as someone else');

set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-0000000d0006", "role": "authenticated"}';
select is_empty('select 1 from public.matches', 'an outsider cannot read the match');
select is_empty('select 1 from public.discovery_filters', 'or anyone else''s filters');
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-0000000d0001", "role": "authenticated"}';
select is((select count(*)::integer from public.discovery_filters), 1, 'a member reads their own filters');
reset role;

update public.matches set unmatched_at = now();
set local role authenticated;
select is_empty('select 1 from public.matches', 'an unmatched pair can no longer read it');
reset role;

select * from finish();
rollback;
