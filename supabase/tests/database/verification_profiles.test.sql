-- pgTAP tests for the Phase 2 tables and functions.
begin;
create extension if not exists pgtap with schema extensions;

select no_plan();

select policies_are('public', 'verifications', array['Members can read their own verifications']);
select policies_are('public', 'banned_terms', array[]::name[]);

-- Fixtures: A and B are live in Nairobi, C is still onboarding --------------
insert into auth.users (id, raw_app_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', '{"provider":"google"}'),
  ('00000000-0000-0000-0000-0000000000b1', '{"provider":"google"}'),
  ('00000000-0000-0000-0000-0000000000c1', '{"provider":"google"}');

create function pg_temp.member(p_user uuid, p_town text, p_live boolean) returns void
language plpgsql as $$
begin
  perform public.save_basics(p_user, 'Wanjiru', '1995-03-04', 'woman', null, '{man}',
    '{relationship}', (select id from public.towns where name = p_town and county_code = 47), 'v1');
  perform public.add_photo(p_user, gen_random_uuid(), 'approved');
  perform public.add_photo(p_user, gen_random_uuid(), 'pending');
  if p_live then
    perform public.finish_onboarding(p_user, 'v1');
  end if;
end;
$$;

select pg_temp.member('00000000-0000-0000-0000-0000000000a1', 'Westlands', true);
select pg_temp.member('00000000-0000-0000-0000-0000000000b1', 'Karen', true);
select pg_temp.member('00000000-0000-0000-0000-0000000000c1', 'Westlands', false);

update public.profiles set is_verified = true where id::text like '00000000-0000-0000-0000-0000000000_1';

-- Bio rules -------------------------------------------------------------------
select is(public.text_rule_break('I love hiking in Ngong and good chai.'), null, 'an ordinary bio passes');
select is(public.text_rule_break('Call 0712 345 678'), 'contact', 'a spaced phone number is caught');
select is(public.text_rule_break('find me @wanjiru_k'), 'contact', 'a handle is caught');
select is(public.text_rule_break('WhatsApp me'), 'contact', 'a contact app is caught, any case');
select is(public.text_rule_break('see www.example.com'), 'contact', 'a link is caught');
select is(public.text_rule_break('my rates are fair'), 'sale', 'rates are caught');
select is(public.text_rule_break('looking for a sponsor'), 'sale', 'sponsor is caught');
select is(public.text_rule_break('2k only'), 'money', 'a price is caught');
select is(public.text_rule_break('ksh 500'), 'money', 'shillings are caught');
select is(public.text_rule_break('I offer good company and services'), 'sale', '"services" is caught');
select is(public.text_rule_break('Born in 1995, I am 5 ft 6'), null, 'a few numbers are fine');
select is(public.text_rule_break('I work in customer service'), null, 'whole words only: "service" is fine');

select throws_ok(
  $$select public.update_profile('00000000-0000-0000-0000-0000000000a1', 'Wanjiru', 'my rates are fair',
    'woman', null, '{man}', '{relationship}', (select id from public.towns where name = 'Westlands'))$$,
  'NG013', null, 'a bio that breaks the rules is refused');
select lives_ok(
  $$select public.update_profile('00000000-0000-0000-0000-0000000000a1', 'Wanjiru', '  Chai and long walks.  ',
    'woman', null, '{man}', '{relationship,friendship}', (select id from public.towns where name = 'Westlands'))$$,
  'a fine bio is saved');
select is((select bio from public.profiles where id = '00000000-0000-0000-0000-0000000000a1'),
  'Chai and long walks.', 'the bio is trimmed');
select throws_ok(
  $$select public.update_profile('00000000-0000-0000-0000-0000000000c1', 'Ann', null,
    'woman', null, '{man}', '{relationship}', (select id from public.towns where name = 'Westlands'))$$,
  'NG006', null, 'a member still onboarding cannot use the profile editor');

-- Seeing another member ---------------------------------------------------------
select is(
  (select age from public.member_profile('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1')),
  extract(year from age(public.nairobi_today(), '1995-03-04'::date))::integer,
  'the viewer gets an age');
select is(
  (select cardinality(photo_paths) from public.member_profile('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1')),
  1, 'only approved photos are shown');
select ok(
  (select distance_km between 5 and 15 from public.member_profile('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1')),
  'the distance between areas is shown');
select is_empty(
  $$select 1 from public.member_profile('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000c1')$$,
  'a profile still onboarding is not shown');
select is_empty(
  $$select 1 from public.member_profile('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000a1')$$,
  'a member still onboarding cannot see others');
select is_empty(
  $$select 1 from public.member_profile('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a1')$$,
  'own profile is not returned as someone else''s');

select lives_ok($$select public.set_hide_distance('00000000-0000-0000-0000-0000000000a1', true)$$, 'distance can be hidden');
select is(
  (select distance_km from public.member_profile('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1')),
  null, 'a hidden distance is not shown');
select is(
  (select town from public.member_profile('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1')),
  'Westlands', 'the area is still shown');

select lives_ok($$select public.set_paused('00000000-0000-0000-0000-0000000000a1', true)$$, 'a member can pause');
select is_empty(
  $$select 1 from public.member_profile('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1')$$,
  'a paused member is hidden');
select isnt_empty(
  $$select 1 from public.member_profile('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b1')$$,
  'a paused member can still look at others');
select lives_ok($$select public.set_paused('00000000-0000-0000-0000-0000000000a1', false)$$, 'and unpause');
select throws_ok($$select public.set_paused('00000000-0000-0000-0000-0000000000c1', true)$$,
  'NG006', null, 'onboarding members cannot pause');

-- Verification ------------------------------------------------------------------
update public.profiles set is_verified = false where id::text like '00000000-0000-0000-0000-0000000000_1';
select lives_ok(
  $$select public.start_verification('00000000-0000-0000-0000-0000000000a1', 'dev', 'job-1', null, 'v1')$$,
  'a check can start');
select isnt_empty($$select 1 from public.consents where user_id = '00000000-0000-0000-0000-0000000000a1' and kind = 'biometric'$$,
  'starting a check records the biometric consent');
select is(public.verification_blocker('00000000-0000-0000-0000-0000000000a1'), 'waiting', 'it is reported as waiting');
select throws_ok(
  $$select public.start_verification('00000000-0000-0000-0000-0000000000a1', 'dev', 'job-2', null, 'v1')$$,
  'NG011', null, 'no second check while one is waiting');
select ok(public.record_verification_result('dev', 'job-1', 'refused', 'face_verification_failed'),
  'a refusal is recorded');
select is((select is_verified from public.profiles where id = '00000000-0000-0000-0000-0000000000a1'),
  false, 'a refusal does not verify');
select is(public.record_verification_result('dev', 'job-1', 'passed', null), false,
  'a finished result never changes');
select lives_ok($$select public.start_verification('00000000-0000-0000-0000-0000000000a1', 'dev', 'job-2', null, 'v1')$$, 'retry 2');
select lives_ok($$select public.record_verification_result('dev', 'job-2', 'error', null)$$, 'error recorded');
select lives_ok($$select public.start_verification('00000000-0000-0000-0000-0000000000a1', 'dev', 'job-3', null, 'v1')$$, 'retry 3');
select lives_ok($$select public.record_verification_result('dev', 'job-3', 'review', 'medium_risk')$$, 'review recorded');
select is((select is_verified from public.profiles where id = '00000000-0000-0000-0000-0000000000a1'),
  false, 'waiting for review does not verify');
select ok(public.record_verification_result('dev', 'job-3', 'passed', null), 'a review can be settled');
select is((select is_verified from public.profiles where id = '00000000-0000-0000-0000-0000000000a1'),
  true, 'a pass verifies');
select is(public.verification_blocker('00000000-0000-0000-0000-0000000000a1'), 'verified', 'reported as verified');
select throws_ok(
  $$select public.start_verification('00000000-0000-0000-0000-0000000000a1', 'dev', 'job-4', null, 'v1')$$,
  'NG010', null, 'no check once verified');
select throws_ok($$select public.record_verification_result('dev', 'nope', 'passed', null)$$,
  'NG012', null, 'an unknown job is refused');

select lives_ok($$select public.start_verification('00000000-0000-0000-0000-0000000000b1', 'dev', 'b-1', null, 'v1')$$, 'B try 1');
select lives_ok($$select public.record_verification_result('dev', 'b-1', 'refused', null)$$, 'B refused');
select lives_ok($$select public.start_verification('00000000-0000-0000-0000-0000000000b1', 'dev', 'b-2', null, 'v1')$$, 'B try 2');
select lives_ok($$select public.record_verification_result('dev', 'b-2', 'refused', null)$$, 'B refused');
select lives_ok($$select public.start_verification('00000000-0000-0000-0000-0000000000b1', 'dev', 'b-3', null, 'v1')$$, 'B try 3');
select lives_ok($$select public.record_verification_result('dev', 'b-3', 'refused', null)$$, 'B refused');
select is(public.verification_blocker('00000000-0000-0000-0000-0000000000b1'), 'limit', 'reported as at the limit');
select throws_ok(
  $$select public.start_verification('00000000-0000-0000-0000-0000000000b1', 'dev', 'b-4', null, 'v1')$$,
  'NG009', null, 'a fourth check in a day is refused');
select throws_ok(
  $$select public.start_verification('00000000-0000-0000-0000-0000000000c1', 'dev', 'c-1', null, 'v1')$$,
  'NG006', null, 'members still onboarding cannot start a check');

update public.profiles set is_verified = true where id = '00000000-0000-0000-0000-0000000000b1';

-- Deleting an account -------------------------------------------------------------
select lives_ok($$select public.request_account_deletion('00000000-0000-0000-0000-0000000000a1')$$, 'a member can delete');
select is_empty(
  $$select 1 from public.member_profile('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1')$$,
  'a deleted member is hidden at once');
select ok(not public.is_live_member('00000000-0000-0000-0000-0000000000a1'), 'a deleted member is not live');
select is_empty('select 1 from public.accounts_to_erase(10)', 'nothing is erased before 30 days');
select lives_ok($$select public.restore_account('00000000-0000-0000-0000-0000000000a1')$$, 'it can be restored');
select ok(public.is_live_member('00000000-0000-0000-0000-0000000000a1'), 'a restored member is live again');

update public.profiles set deleted_at = now() - interval '31 days', status = 'banned'
  where id = '00000000-0000-0000-0000-0000000000a1';
select throws_ok($$select public.restore_account('00000000-0000-0000-0000-0000000000a1')$$,
  'NG014', null, 'it cannot be restored after 30 days');
select results_eq('select user_id, keep_blocked from public.accounts_to_erase(10)',
  $$values ('00000000-0000-0000-0000-0000000000a1'::uuid, true)$$,
  'it is due for erasing, keeping a banned login blocked');

-- What members can touch ------------------------------------------------------------
set local role anon;
select throws_ok('select * from public.verifications', '42501', null, 'anon cannot read verifications');
select throws_ok('select * from public.banned_terms', '42501', null, 'anon cannot read banned terms');
reset role;

set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-0000000000b1", "role": "authenticated"}';
select results_eq('select distinct user_id from public.verifications',
  array['00000000-0000-0000-0000-0000000000b1'::uuid], 'a member reads only their own checks');
select throws_ok('select * from public.banned_terms', '42501', null, 'members cannot read banned terms');
select throws_ok($$update public.verifications set status = 'passed'$$, '42501', null,
  'members cannot pass their own check');
select throws_ok($$insert into public.verifications (user_id, provider, job_id)
  values ('00000000-0000-0000-0000-0000000000b1', 'dev', 'x')$$, '42501', null,
  'members cannot add checks');
select throws_ok('update public.profiles set deleted_at = null, hide_distance = true', '42501', null,
  'members cannot change settings directly');
select throws_ok(
  $$select * from public.member_profile('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1')$$,
  '42501', null, 'members cannot read profiles around the server');
select throws_ok(
  $$select public.record_verification_result('dev', 'b-3', 'passed', null)$$,
  '42501', null, 'members cannot record results');
select throws_ok($$select public.restore_account('00000000-0000-0000-0000-0000000000b1')$$,
  '42501', null, 'members cannot call settings functions');
reset role;

select * from finish();
rollback;
