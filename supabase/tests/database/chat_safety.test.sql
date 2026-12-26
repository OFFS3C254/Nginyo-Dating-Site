-- pgTAP tests for the Phase 4 tables and functions.
begin;
create extension if not exists pgtap with schema extensions;

select no_plan();

-- Rows left by browser tests or by hand; all of this is rolled back
delete from public.reports;
delete from public.message_flags;

select policies_are('public', 'messages', array['Members can read messages in their open matches']);
select policies_are('public', 'blocks', array['Members can read the blocks they made']);
select policies_are('public', 'reports', array[]::name[]);
select policies_are('public', 'message_flags', array[]::name[]);
select policies_are('public', 'push_subscriptions', array['Members can read their own push devices']);
select ok((select bool_and(relrowsecurity) from pg_class where oid in (
  'public.messages'::regclass, 'public.blocks'::regclass, 'public.reports'::regclass,
  'public.message_flags'::regclass, 'public.push_subscriptions'::regclass)),
  'row-level security is on');

-- Fixtures: A and B match, C is an outsider who also fits A -------------------
create function pg_temp.uid(p_key text) returns uuid language sql immutable as $$
  select ('00000000-0000-0000-0000-0000000e00' || p_key)::uuid;
$$;
create function pg_temp.member(p_key text, p_name text, p_gender public.gender, p_show public.gender[])
returns void language plpgsql as $$
declare v_id uuid := pg_temp.uid(p_key);
begin
  insert into auth.users (id, email, raw_app_meta_data)
    values (v_id, 'chat_safety-' || p_key || '@example.com', '{"provider":"google"}');
  perform public.save_basics(v_id, p_name, '1995-03-04', p_gender, null, p_show, '{relationship}',
    (select id from public.towns where name = 'Westlands'), 'v1');
  perform public.add_photo(v_id, gen_random_uuid(), 'approved');
  perform public.add_photo(v_id, gen_random_uuid(), 'approved');
  perform public.finish_onboarding(v_id, 'v1');
  update public.profiles set is_verified = true where id = v_id;
end;
$$;
create function pg_temp.say(p_from text, p_match uuid, p_body text) returns bigint language sql as $$
  select (public.send_message(pg_temp.uid(p_from), p_match, gen_random_uuid(), p_body)).id;
$$;
select pg_temp.member('0a', 'Kamau', 'man', '{woman}');
select pg_temp.member('0b', 'Wanjiru', 'woman', '{man}');
select pg_temp.member('0c', 'Achieng', 'woman', '{man}');
select public.send_like(pg_temp.uid('0a'), pg_temp.uid('0b'));
create temp table t as select public.send_like(pg_temp.uid('0b'), pg_temp.uid('0a')) as match;
grant select on t to authenticated;

-- Sending ----------------------------------------------------------------------
update public.profiles set is_verified = false where id = pg_temp.uid('0a');
select throws_ok($$select pg_temp.say('0a', (select match from t), 'Hi')$$,
  'NG020', null, 'an unverified member cannot send');
update public.profiles set is_verified = true where id in (pg_temp.uid('0a'), pg_temp.uid('0b'), pg_temp.uid('0c'));
select lives_ok($$select pg_temp.say('0a', (select match from t), '  Habari yako?  ')$$, 'a verified member can');
select is((select body from public.messages where match_id = (select match from t)), 'Habari yako?', 'trimmed');
select throws_ok($$select pg_temp.say('0c', (select match from t), 'Hi')$$,
  'NG019', null, 'an outsider cannot send into a chat');
select throws_ok($$select pg_temp.say('0a', (select match from t), '   ')$$, '23514', null, 'nothing is not a message');
select throws_ok($$select pg_temp.say('0a', (select match from t), repeat('a', 1001))$$, '23514', null, 'nor is an essay');
select is(
  (public.send_message(pg_temp.uid('0a'), (select match from t), '11111111-1111-4111-8111-111111111111', 'Once')).id,
  (public.send_message(pg_temp.uid('0a'), (select match from t), '11111111-1111-4111-8111-111111111111', 'Once')).id,
  'trying again does not send twice');

-- Unread and read ----------------------------------------------------------------
select results_eq($$select first_name, last_body, last_is_mine, unread from public.member_chats(pg_temp.uid('0b'))$$,
  $$values ('Kamau'::text, 'Once'::text, false, 2)$$, 'the other person has 2 unread');
select is((select unread from public.member_chats(pg_temp.uid('0a'))), 0, 'the sender has none');
select public.mark_chat_read(pg_temp.uid('0c'), (select match from t));
select is((select unread from public.member_chats(pg_temp.uid('0b'))), 2, 'an outsider cannot mark them read');
select public.mark_chat_read(pg_temp.uid('0a'), (select match from t));
select is((select unread from public.member_chats(pg_temp.uid('0b'))), 2, 'nor can the sender');
select public.mark_chat_read(pg_temp.uid('0b'), (select match from t));
select results_eq($$select unread, is_new from public.member_chats(pg_temp.uid('0b'))$$,
  $$values (0, false)$$, 'reading clears them');

-- Message checks -------------------------------------------------------------------
select is_empty('select 1 from public.message_flags', 'ordinary messages are not flagged');
select pg_temp.say('0a', (select match from t), 'Call me 0712 345 678');
select results_eq('select sender_name, kinds::text, body from public.message_flags',
  $$values ('Kamau'::text, '{contact}'::text, 'Call me 0712 345 678'::text)$$, 'a phone number is flagged, with a copy');
select is((select count(*)::integer from public.messages where body like 'Call me%'), 1, 'and still delivered');
select ok(exists (select 1 from public.moderation_queue where kind = 'message' and member_id = pg_temp.uid('0a')),
  'it is in the moderation queue');
select pg_temp.say('0b', (select match from t), 'Message ' || n) from generate_series(1, 7) n;
select pg_temp.say('0a', (select match from t), 'My number is 0712 345 678');
select is((select count(*)::integer from public.message_flags), 1, 'after 10 messages a phone number is fine');
select pg_temp.say('0a', (select match from t), 'Send 2k to 0712 345 678');
select is((select kinds::text from public.message_flags where body like 'Send 2k%'), '{money}',
  'money is flagged at any point');
select is(public.text_rule_breaks('my rates: 2k, call 0712345678')::text, '{contact,money,sale}', 'every kind is found');

-- Who can read ----------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-0000000e000b", "role": "authenticated"}';
select isnt_empty('select 1 from public.messages', 'a member reads their chat');
select throws_ok('select * from public.message_flags', '42501', null, 'but not the flags');
select throws_ok('select * from public.reports', '42501', null, 'or reports');
select throws_ok('select * from public.moderation_queue', '42501', null, 'or the queue');
select throws_ok($$update public.messages set body = 'x'$$, '42501', null, 'messages cannot be changed');
select throws_ok($$insert into public.messages (match_id, sender_id, client_id, body)
  select match, '00000000-0000-0000-0000-0000000e000b', gen_random_uuid(), 'x' from t$$,
  '42501', null, 'or sent around the checks');
select throws_ok($$select public.send_message('00000000-0000-0000-0000-0000000e000a', (select match from t), gen_random_uuid(), 'x')$$,
  '42501', null, 'or sent as someone else');
select throws_ok('select * from public.member_chats(''00000000-0000-0000-0000-0000000e000a'')', '42501', null,
  'nobody can list another member''s chats');
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-0000000e000c", "role": "authenticated"}';
select is_empty('select 1 from public.messages', 'an outsider reads nothing');
reset role;
set local role anon;
select throws_ok('select * from public.messages', '42501', null, 'anon cannot read messages');
select throws_ok('select * from public.blocks', '42501', null, 'anon cannot read blocks');
select throws_ok('select * from public.push_subscriptions', '42501', null, 'anon cannot read devices');
reset role;

-- Realtime channels ---------------------------------------------------------------
insert into realtime.messages (topic, extension, payload, event, private)
  values ('member:' || pg_temp.uid('0a'), 'broadcast', '{}', 'test', true);
select is((select count(*)::integer from realtime.messages
  where topic = 'member:' || pg_temp.uid('0b') and payload::text like '%habari%'), 0, 'signals carry no text');
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-0000000e000a", "role": "authenticated"}';
select set_config('realtime.topic', 'member:00000000-0000-0000-0000-0000000e000a', true);
select isnt_empty('select 1 from realtime.messages', 'a member can listen to their own channel');
select set_config('realtime.topic', 'member:00000000-0000-0000-0000-0000000e000b', true);
select is_empty('select 1 from realtime.messages', 'but not to anyone else''s');
select throws_ok($$insert into realtime.messages (topic, extension, payload, event, private)
  values ('member:00000000-0000-0000-0000-0000000e000b', 'broadcast', '{}', 'fake', true)$$,
  '42501', null, 'and cannot send signals');
reset role;

-- Reports --------------------------------------------------------------------------
select lives_ok($$select public.report_member(pg_temp.uid('0b'), pg_temp.uid('0a'), 'scam', ' Asked for money ', false)$$,
  'a member can report');
select is((select details from public.reports), 'Asked for money', 'the details are kept');
select ok((select jsonb_array_length(evidence) > 5 and evidence -> 0 ->> 'from' = 'reported' from public.reports),
  'with a copy of the chat');
select isnt_empty($$select 1 from public.member_chats(pg_temp.uid('0b'))$$, 'without blocking the chat stays');
select throws_ok($$select public.report_member(pg_temp.uid('0b'), pg_temp.uid('0b'), 'scam', null, false)$$,
  'NG016', null, 'nobody can report themselves');
select lives_ok($$select public.report_member(pg_temp.uid('0c'), pg_temp.uid('0a'), 'under_18', null, false)$$,
  'someone who never matched can report an age');
select is((select status::text from public.profiles where id = pg_temp.uid('0a')), 'active', 'which does not suspend');
select is((select member_id from public.moderation_queue limit 1), pg_temp.uid('0a'), 'but goes to the top');
select is((select urgent from public.moderation_queue limit 1), true, 'as urgent');

-- Unmatch ----------------------------------------------------------------------------
savepoint before_unmatch;
select public.unmatch(pg_temp.uid('0c'), (select match from t));
select isnt_empty($$select 1 from public.member_chats(pg_temp.uid('0b'))$$, 'an outsider cannot unmatch a pair');
select public.unmatch(pg_temp.uid('0a'), (select match from t));
select is_empty($$select 1 from public.member_chats(pg_temp.uid('0b'))$$, 'unmatching removes the chat for both');
select throws_ok($$select pg_temp.say('0b', (select match from t), 'Hey?')$$, 'NG019', null, 'and closes it');
select is_empty($$select 1 from public.member_profile(pg_temp.uid('0b'), pg_temp.uid('0a'))$$, 'and the profile');
select is(public.send_like(pg_temp.uid('0b'), pg_temp.uid('0a')), null, 'liking again does not reopen it');
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-0000000e000b", "role": "authenticated"}';
select is_empty('select 1 from public.messages', 'the messages can no longer be read');
reset role;
rollback to before_unmatch;

-- Blocking ---------------------------------------------------------------------------
select ok(exists (select 1 from public.discovery_deck(pg_temp.uid('0c'), 20) where first_name = 'Kamau'
  and id = pg_temp.uid('0a')) or (select count(*) from public.discovery_deck(pg_temp.uid('0c'), 20)) = 20,
  'C could meet A');
select public.send_like(pg_temp.uid('0a'), pg_temp.uid('0c'));
select is(public.waiting_likes_count(pg_temp.uid('0c')), 1, 'A likes C');
select lives_ok($$select public.block_member(pg_temp.uid('0c'), pg_temp.uid('0a'))$$, 'C blocks A');
select ok(not public.open_to_meet(pg_temp.uid('0a'), pg_temp.uid('0c'))
  and not public.open_to_meet(pg_temp.uid('0c'), pg_temp.uid('0a')), 'neither is shown to the other');
select is(public.waiting_likes_count(pg_temp.uid('0c')), 0, 'the like is gone');
select is_empty($$select 1 from public.member_profile(pg_temp.uid('0a'), pg_temp.uid('0c'))$$, 'A cannot see C');
select is_empty($$select 1 from public.member_profile(pg_temp.uid('0c'), pg_temp.uid('0a'))$$, 'C cannot see A');
select throws_ok($$select public.send_like(pg_temp.uid('0c'), pg_temp.uid('0a'))$$, 'NG016', null, 'or like them');
select results_eq($$select first_name from public.blocked_members(pg_temp.uid('0c'))$$, array['Kamau'], 'the block is listed');
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-0000000e000a", "role": "authenticated"}';
select is_empty('select 1 from public.blocks', 'the blocked person cannot tell');
reset role;
select public.unblock_member(pg_temp.uid('0c'), pg_temp.uid('0a'));
select isnt_empty($$select 1 from public.member_profile(pg_temp.uid('0c'), pg_temp.uid('0a'))$$, 'unblocking undoes it');

select lives_ok($$select public.report_member(pg_temp.uid('0b'), pg_temp.uid('0a'), 'harassment', null, true)$$, 'report and block');
select is_empty($$select 1 from public.member_chats(pg_temp.uid('0a'))$$, 'closes the chat for both');

-- A match says someone is under 18 -----------------------------------------------
select lives_ok($$select public.report_member(pg_temp.uid('0b'), pg_temp.uid('0a'), 'under_18', null, true)$$,
  'someone who matched with them reports an age');
select is((select status::text from public.profiles where id = pg_temp.uid('0a')), 'suspended', 'suspended at once');

-- Limits and keeping evidence --------------------------------------------------------
select public.report_member(pg_temp.uid('0b'), pg_temp.uid('0c'), 'other', null, false) from generate_series(1, 7);
select throws_ok($$select public.report_member(pg_temp.uid('0b'), pg_temp.uid('0c'), 'other', null, false)$$,
  'NG018', null, 'an 11th report in a day is refused');
create temp table before_erase as
  select (select count(*) from public.reports) r, (select count(*) from public.message_flags) f;
delete from auth.users where id = pg_temp.uid('0a');
select is((select count(*) from public.messages where match_id = (select match from t)), 0::bigint, 'erasing removes the chat');
select ok((select r = (select count(*) from public.reports) and f = (select count(*) from public.message_flags)
  from before_erase), 'but not the evidence');
select is(public.purge_closed_cases(), 0, 'open cases stay');
update public.reports set status = 'closed', closed_at = now() - interval '89 days' where reason <> 'scam';
update public.reports set status = 'closed', closed_at = now() - interval '91 days' where reason = 'scam';
select is(public.purge_closed_cases(), 1, 'cases closed over 90 days ago are erased');

-- Push devices -------------------------------------------------------------------------
select lives_ok($$select public.save_push_subscription(pg_temp.uid('0b'), 'https://fcm.googleapis.com/x', repeat('p', 87), repeat('a', 22))$$, 'a device is saved');
select lives_ok($$select public.save_push_subscription(pg_temp.uid('0c'), 'https://fcm.googleapis.com/x', repeat('p', 87), repeat('a', 22))$$, 'someone else uses the same phone');
select is_empty($$select 1 from public.push_devices(pg_temp.uid('0b'))$$, 'it stops being the first member''s');
select isnt_empty($$select 1 from public.push_devices(pg_temp.uid('0c'))$$, 'and is the second''s');
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-0000000e000b", "role": "authenticated"}';
select is_empty('select 1 from public.push_subscriptions', 'devices are private');
select throws_ok('delete from public.push_subscriptions', '42501', null, 'and written only by the server');
reset role;
select public.request_account_deletion(pg_temp.uid('0c'));
select is_empty($$select 1 from public.push_devices(pg_temp.uid('0c'))$$, 'a deleted account gets no notifications');

select * from finish();
rollback;
