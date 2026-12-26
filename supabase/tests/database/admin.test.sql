-- pgTAP tests for Phase 6: staff, moderation, audit log, refunds, settings.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- Left by browser tests or by hand; all of this is rolled back
delete from public.subscriptions;
delete from public.payments;
delete from public.staff;

-- Access rules -------------------------------------------------------------------
select policies_are('public', 'staff', array[]::name[]);
select policies_are('public', 'audit_log', array[]::name[]);
select policies_are('public', 'moderation_actions', array[]::name[]);
select policies_are('public', 'member_holds', array[]::name[]);
select policies_are('public', 'premium_grants', array[]::name[]);
select policies_are('public', 'member_notices', array['Members can read their own notices']);
select ok((select bool_and(relrowsecurity) from pg_class where oid in (
  'public.staff'::regclass, 'public.audit_log'::regclass, 'public.moderation_actions'::regclass,
  'public.member_holds'::regclass, 'public.premium_grants'::regclass, 'public.member_notices'::regclass)),
  'row-level security is on');

create function pg_temp.uid(p_key text) returns uuid language sql immutable as $$
  select ('00000000-0000-0000-0000-0000000e00' || p_key)::uuid;
$$;
create function pg_temp.member(p_key text, p_name text, p_gender public.gender, p_show public.gender[])
returns void language plpgsql as $$
declare v_id uuid := pg_temp.uid(p_key);
begin
  insert into auth.users (id, email, raw_app_meta_data)
    values (v_id, 'admin-' || p_key || '@example.com', '{"provider":"google"}');
  perform public.save_basics(v_id, p_name, '1995-03-04', p_gender, null, p_show, '{relationship}',
    (select id from public.towns where name = 'Westlands'), 'v1');
  perform public.add_photo(v_id, gen_random_uuid(), 'approved');
  perform public.add_photo(v_id, gen_random_uuid(), 'pending');
  perform public.finish_onboarding(v_id, 'v1');
  update public.profiles set is_verified = true where id = v_id;
end;
$$;
select pg_temp.member('01', 'Kamau', 'man', '{woman}');
select pg_temp.member('02', 'Wanjiru', 'woman', '{man}');
select pg_temp.member('03', 'Achieng', 'woman', '{man}');
select pg_temp.member('04', 'Otieno', 'man', '{woman}');
insert into auth.users (id, email) values (pg_temp.uid('0a'), 'olive@example.com'),
  (pg_temp.uid('0b'), 'adam@example.com'), (pg_temp.uid('0c'), 'mo@example.com');
insert into public.staff (user_id, name, role) values
  (pg_temp.uid('0a'), 'Olive Owner', 'owner'), (pg_temp.uid('0b'), 'Adam Admin', 'admin'),
  (pg_temp.uid('0c'), 'Mo Moderator', 'moderator');

create function pg_temp.status(p_key text) returns text language sql as $$
  select status::text from public.profiles where id = pg_temp.uid(p_key);
$$;
create function pg_temp.act(p_staff text, p_key text, p_action text, p_category text) returns void language sql as $$
  select public.staff_moderate(pg_temp.uid(p_staff), pg_temp.uid(p_key), p_action, p_category, 'Test reason');
$$;
create function pg_temp.report(p_from text, p_about text, p_reason public.report_reason) returns uuid language sql as $$
  select public.report_member(pg_temp.uid(p_from), pg_temp.uid(p_about), p_reason, null, false);
$$;
create function pg_temp.decide(p_staff text, p_kind text, p_case uuid, p_action text, p_category text default null)
returns void language sql as $$
  select public.staff_decide_case(pg_temp.uid(p_staff), p_kind, p_case, p_action, p_category, 'Test reason');
$$;

-- Members can't reach any of it ------------------------------------------------------
select is((select count(*)::integer from pg_proc p
  where p.pronamespace = 'public'::regnamespace
    and (p.proname like 'staff\_%' or p.proname in ('audit', 'login_email', 'login_by_email',
         'notify_member', 'lift_due_suspensions', 'mark_notices_seen'))
    and (has_function_privilege('authenticated', p.oid, 'execute')
         or has_function_privilege('anon', p.oid, 'execute'))),
  0, 'members and visitors cannot call a staff function');
select throws_ok($$select pg_temp.act('01', '02', 'ban', 'other')$$, 'NG030', null, 'a member is not staff');

set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-0000000e0001", "role": "authenticated"}';
select throws_ok('select * from public.staff', '42501', null, 'members cannot read staff');
select throws_ok('select * from public.audit_log', '42501', null, 'members cannot read the audit log');
select throws_ok('select * from public.moderation_actions', '42501', null, 'members cannot read moderation actions');
select throws_ok('select * from public.member_holds', '42501', null, 'members cannot read why an account is held');
select throws_ok('select * from public.premium_grants', '42501', null, 'members cannot read Premium grants');
select throws_ok('select * from public.moderation_queue', '42501', null, 'members cannot read the queue');
select throws_ok($$update public.member_notices set seen_at = now()$$, '42501', null, 'members cannot change notices');
select throws_ok($$insert into public.staff values ('00000000-0000-0000-0000-0000000e0001', 'Me Me', 'owner')$$,
  '42501', null, 'members cannot make themselves staff');
reset role;

-- Warnings and notices ------------------------------------------------------------------
select lives_ok($$select pg_temp.act('0c', '01', 'warn', 'harassment')$$, 'a moderator warns');
select throws_ok($$select pg_temp.act('0c', '01', 'warn', 'selling')$$, 'NG032', null, 'selling is never just a warning');
select throws_ok($$select pg_temp.act('0c', '01', 'warn', 'scam')$$, 'NG032', null, 'nor is a scam');
select throws_ok($$select public.staff_moderate(pg_temp.uid('0c'), pg_temp.uid('01'), 'warn', 'other', ' ')$$,
  '23514', null, 'a reason is needed');
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-0000000e0001", "role": "authenticated"}';
select is((select array_agg(kind) from public.member_notices), array['warning'], 'the member sees the warning');
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-0000000e0002", "role": "authenticated"}';
select is_empty('select 1 from public.member_notices', 'nobody else does');
reset role;
select public.mark_notices_seen(pg_temp.uid('02'), (select array_agg(id) from public.member_notices));
select is((select count(*)::integer from public.member_notices where user_id = pg_temp.uid('01') and seen_at is null), 1,
  'another member cannot mark it as read');

-- Suspending ----------------------------------------------------------------------------
select pg_temp.act('0c', '01', 'suspend', 'harassment');
select is(pg_temp.status('01'), 'suspended', 'a moderator suspends');
select ok((select until between now() + interval '6 days' and now() + interval '8 days'
  from public.member_holds where user_id = pg_temp.uid('01')), 'for 7 days');
select throws_ok($$select pg_temp.act('0c', '01', 'suspend', 'other')$$, 'NG034', null, 'not twice');
select is(public.lift_due_suspensions(), 0, 'it does not end early');
update public.member_holds set until = now() - interval '1 minute' where user_id = pg_temp.uid('01');
select is(public.lift_due_suspensions(pg_temp.uid('02')), 0, 'asking about someone else changes nothing');
select is(public.lift_due_suspensions(pg_temp.uid('01')), 1, 'it ends when the time is up');
select is(pg_temp.status('01'), 'active', 'and the account works again');
select public.set_paused(pg_temp.uid('01'), true);
select pg_temp.act('0c', '01', 'suspend', 'other');
select pg_temp.act('0c', '01', 'lift', null);
select is(pg_temp.status('01'), 'paused', 'a paused account comes back paused');
select public.set_paused(pg_temp.uid('01'), false);

-- Banning, from a report --------------------------------------------------------------------
insert into public.matches (member_a, member_b) values
  (pg_temp.uid('01'), pg_temp.uid('02')), (pg_temp.uid('01'), pg_temp.uid('03'));
create temp table cases (name text primary key, id uuid) on commit drop;
insert into cases values ('scam', pg_temp.report('02', '01', 'scam')), ('other', pg_temp.report('03', '01', 'other'));
select pg_temp.act('0c', '01', 'suspend', 'scam');
select lives_ok($$select pg_temp.decide('0c', 'report', (select id from cases where name = 'scam'), 'ban', 'scam')$$,
  'a moderator bans a member who is already suspended');
select is(pg_temp.status('01'), 'banned', 'banned');
select is((select count(*)::integer from public.reports where reported_id = pg_temp.uid('01') and status = 'open'), 0,
  'every open report about them is closed');
select is((select count(*)::integer from public.member_notices where user_id = pg_temp.uid('02') and kind = 'report_reviewed'),
  1, 'the reporter is told once');
select is((select count(*)::integer from public.member_notices
  where user_id in (pg_temp.uid('02'), pg_temp.uid('03')) and kind = 'scam_match' and about_name = 'Kamau'),
  2, 'people who matched with a scammer are warned');
select is((select array_agg(action order by id) from public.audit_log
  where staff_id = pg_temp.uid('0c') and action in ('ban', 'uphold')), array['ban', 'uphold'], 'both steps are in the audit log');
select throws_ok($$select pg_temp.decide('0c', 'report', (select id from cases where name = 'scam'), 'dismiss')$$,
  'NG034', null, 'a closed case stays closed');
select throws_ok($$select pg_temp.act('0c', '01', 'lift', null)$$, 'NG030', null, 'a moderator cannot undo a ban');
select is(public.lift_due_suspensions(), 0, 'a ban never runs out');
select lives_ok($$select pg_temp.act('0b', '01', 'lift', null)$$, 'an admin can');
select is(pg_temp.status('01'), 'active', 'back to how it was before the suspension');

-- Suspected minors: the owner decides ----------------------------------------------------------
insert into cases values ('minor', pg_temp.report('02', '01', 'under_18'));
select is(pg_temp.status('01'), 'suspended', 'suspended by the report');
select is((select category from public.member_holds where user_id = pg_temp.uid('01')), 'under_18', 'the hold is recorded');
select ok((select until is null from public.member_holds where user_id = pg_temp.uid('01')), 'without an end');
select throws_ok($$select pg_temp.decide('0b', 'report', (select id from cases where name = 'minor'), 'dismiss')$$,
  'NG031', null, 'an admin cannot dismiss it');
select throws_ok($$select pg_temp.act('0b', '01', 'lift', null)$$, 'NG031', null, 'or lift it');
select throws_ok($$select pg_temp.act('0c', '01', 'ban', 'other')$$, 'NG031', null, 'or ban for another reason');
select throws_ok($$select pg_temp.act('0b', '04', 'ban', 'under_18')$$, 'NG031', null, 'only the owner confirms a minor');
select lives_ok($$select pg_temp.decide('0a', 'report', (select id from cases where name = 'minor'), 'dismiss')$$,
  'the owner dismisses it');
select is(pg_temp.status('01'), 'active', 'and the account is back');
select pg_temp.act('0c', '04', 'suspend', 'under_18');
select ok((select urgent from public.moderation_queue where kind = 'hold' and member_id = pg_temp.uid('04')),
  'a moderator''s own suspicion waits for the owner, as urgent');
select is(public.lift_due_suspensions(), 0, 'and never runs out');
select pg_temp.act('0a', '04', 'ban', 'under_18');
select is(pg_temp.status('04'), 'banned', 'the owner bans');

-- Staff accounts --------------------------------------------------------------------------------
insert into public.staff (user_id, name, role) values (pg_temp.uid('03'), 'Achieng Staff', 'moderator');
select throws_ok($$select pg_temp.act('0b', '03', 'ban', 'other')$$, 'NG033', null, 'an admin cannot ban staff');
select throws_ok($$select pg_temp.act('03', '03', 'warn', 'other')$$, 'NG033', null, 'nobody moderates themselves');
delete from public.staff where user_id = pg_temp.uid('03');

-- Photos, bios, selfies ----------------------------------------------------------------------------
create temp table waiting on commit drop as
  select ph.id, ph.storage_path, ph.user_id from public.photos ph
  where ph.status = 'pending' and ph.user_id in (pg_temp.uid('02'), pg_temp.uid('03'));
select is((select count(*)::integer from public.moderation_queue where kind = 'photo'
  and member_id in (pg_temp.uid('02'), pg_temp.uid('03'))), 2, 'waiting photos are in the queue');
select is((select public.staff_decide_photo(pg_temp.uid('0c'), id, true, null) from waiting where user_id = pg_temp.uid('02')),
  null, 'approving returns no file to delete');
select is((select status::text from public.photos where id = (select id from waiting where user_id = pg_temp.uid('02'))),
  'approved', 'the photo is approved');
select throws_ok($$select public.staff_decide_photo(pg_temp.uid('0c'), (select id from waiting where user_id = pg_temp.uid('03')), false, null)$$,
  '23502', null, 'removing needs a reason');
select is((select public.staff_decide_photo(pg_temp.uid('0c'), id, false, 'Not a person') from waiting where user_id = pg_temp.uid('03')),
  (select storage_path from waiting where user_id = pg_temp.uid('03')), 'removing returns the file to delete');
update public.profiles set bio = 'Something rude' where id = pg_temp.uid('02');
select public.staff_remove_bio(pg_temp.uid('0c'), pg_temp.uid('02'), 'Rude words');
select is((select bio from public.profiles where id = pg_temp.uid('02')), null, 'a bio is removed');

update public.profiles set is_verified = false where id = pg_temp.uid('02');
insert into public.verifications (id, user_id, provider, job_id, status) values
  (pg_temp.uid('e1'), pg_temp.uid('02'), 'dev', 'admin-test-1', 'review'),
  (pg_temp.uid('e2'), pg_temp.uid('03'), 'dev', 'admin-test-2', 'refused');
select public.staff_decide_selfie(pg_temp.uid('0c'), pg_temp.uid('e1'), true, 'Same person');
select ok((select is_verified from public.profiles where id = pg_temp.uid('02')), 'a moderator settles an unsure selfie');
select throws_ok($$select public.staff_decide_selfie(pg_temp.uid('0c'), pg_temp.uid('e2'), true, 'Same person')$$,
  'NG034', null, 'a refused selfie cannot be turned into a pass');

-- Payments -------------------------------------------------------------------------------------------
insert into public.plans (id, slug, name, duration_days, price_kes)
values (pg_temp.uid('f1'), 'test-admin', 'Test plan', 7, 100);
create function pg_temp.pay(p_receipt text) returns uuid language plpgsql as $$
declare v_id uuid := public.start_payment(pg_temp.uid('02'), pg_temp.uid('f1'),
  (select price_kes from public.plans where id = pg_temp.uid('f1')), '+254712345678', 'dev');
begin
  if p_receipt is not null then perform public.settle_payment(v_id, true, p_receipt); end if;
  return v_id;
end;
$$;
create function pg_temp.days_left(p_key text) returns integer language sql as $$
  select round(extract(epoch from max(ends_at) - now()) / 86400)::integer
  from public.subscriptions where user_id = pg_temp.uid(p_key) and ends_at > now();
$$;
insert into cases values ('pay1', pg_temp.pay('AAAAAAAAA1')), ('pay2', pg_temp.pay('AAAAAAAAA2'));
select is(pg_temp.days_left('02'), 14, 'two paid weeks');
select throws_ok($$select public.staff_grant_premium(pg_temp.uid('0c'), pg_temp.uid('02'), 7, 'Test reason')$$,
  'NG030', null, 'a moderator cannot give Premium');
select public.staff_grant_premium(pg_temp.uid('0b'), pg_temp.uid('02'), 3, 'Lost a day to an outage');
select is(pg_temp.days_left('02'), 17, 'an admin''s grant goes on the end');
select is((select count(*)::integer from public.payments where user_id = pg_temp.uid('02')), 2, 'and is not a payment');
select throws_ok($$select public.staff_refund(pg_temp.uid('0c'), (select id from cases where name = 'pay1'), 'BBBBBBBBB1', 'Test reason')$$,
  'NG030', null, 'a moderator cannot refund');
select public.staff_refund(pg_temp.uid('0b'), (select id from cases where name = 'pay1'), 'bbbbbbbbb1', 'Paid twice');
select is(pg_temp.days_left('02'), 10, 'a refund takes back only the days it paid for');
select ok(public.is_premium(pg_temp.uid('02')), 'and what is left has no gap');
select throws_ok($$select public.staff_refund(pg_temp.uid('0b'), (select id from cases where name = 'pay1'), 'BBBBBBBBB2', 'Test reason')$$,
  'NG034', null, 'not refunded twice');

insert into cases values ('unclear', pg_temp.pay(null));
select throws_ok($$select public.staff_match_payment(pg_temp.uid('0c'), (select id from cases where name = 'unclear'), 'CCCCCCCCC1', 'Test reason')$$,
  'NG030', null, 'a moderator cannot match a payment');
select throws_ok($$select public.staff_match_payment(pg_temp.uid('0b'), (select id from cases where name = 'unclear'), 'AAAAAAAAA2', 'Test reason')$$,
  '23505', null, 'an M-Pesa code counts once');
update public.payments set provider_reference = 'known' where id = (select id from cases where name = 'unclear');
select throws_ok($$select public.staff_match_payment(pg_temp.uid('0b'), (select id from cases where name = 'unclear'), 'CCCCCCCCC1', 'Test reason')$$,
  'NG034', null, 'with a reference, only the provider''s answer counts');
update public.payments set provider_reference = null where id = (select id from cases where name = 'unclear');
select ok(public.staff_match_payment(pg_temp.uid('0b'), (select id from cases where name = 'unclear'), 'CCCCCCCCC1', 'In the statement'),
  'without one, an admin matches the M-Pesa code');
select is(pg_temp.days_left('02'), 17, 'which starts what was paid for');

-- Plans, settings, words -------------------------------------------------------------------------------
select throws_ok($$select public.staff_save_plan(pg_temp.uid('0c'), pg_temp.uid('f1'), 'Test plan', 7, 1, true, 1)$$,
  'NG030', null, 'a moderator cannot change a price');
select public.staff_save_plan(pg_temp.uid('0b'), pg_temp.uid('f1'), 'Test plan', 7, 250, true, 1);
select is((select price_kes from public.plans where id = pg_temp.uid('f1')), 250, 'an admin can');
select is((select detail #>> '{before,price_kes}' || ' to ' || (detail #>> '{after,price_kes}') from public.audit_log
  where action = 'change_plan' and target_id = pg_temp.uid('f1')::text), '100 to 250', 'with both prices in the audit log');
select is((select amount_kes from public.payments where id = (select id from cases where name = 'pay2')), 100,
  'what members already paid is untouched');
select lives_ok($$select public.staff_save_plan(pg_temp.uid('0b'), null, 'New plan', 14, 300, false, 9)$$, 'a new plan is added');
select public.staff_save_settings(pg_temp.uid('0b'), 30, '{5,2}', ' beta27 ');
select is((select invite_code from public.app_settings), 'BETA27', 'an admin sets the invite code');
select is((select count(*)::int from public.audit_log where detail::text ilike '%beta27%'), 0, 'which the log never shows');
select throws_ok($$select public.staff_save_settings(pg_temp.uid('0b'), 30, '{5,2}', 'ab')$$, '23514', null, 'a short code is refused');
select public.staff_save_settings(pg_temp.uid('0b'), 30, '{5,2}', '');
select is((select invite_code from public.app_settings), null, 'and an empty one opens sign-up');
select is((select free_daily_likes from public.app_settings), 30, 'daily likes are changed');
select throws_ok($$select public.staff_save_settings(pg_temp.uid('0c'), 99, '{1}', null)$$, 'NG030', null, 'not by a moderator');
select public.staff_save_term(pg_temp.uid('0b'), '  Rent  Me ', 'sale', true);
select is(public.text_rule_break('you can rent me'), 'sale', 'a new banned word works at once');
select public.staff_save_term(pg_temp.uid('0b'), 'rent me', 'sale', false);
select is(public.text_rule_break('you can rent me'), null, 'and can be switched off');

-- Team -----------------------------------------------------------------------------------------------------
select throws_ok($$select public.staff_save_team(pg_temp.uid('0b'), pg_temp.uid('0b'), 'Adam Admin', 'owner')$$,
  'NG030', null, 'an admin cannot make themselves owner');
select throws_ok($$select public.staff_save_team(pg_temp.uid('0a'), pg_temp.uid('0a'), 'Olive Owner', 'admin')$$,
  'NG035', null, 'the last owner stays');
select public.staff_save_team(pg_temp.uid('0a'), pg_temp.uid('0c'), null, null);
select throws_ok($$select pg_temp.act('0c', '02', 'warn', 'other')$$, 'NG030', null, 'removed staff lose access at once');
insert into public.staff (user_id, name, role) values (pg_temp.uid('0c'), 'Mo Moderator', 'moderator');

-- What each role sees -----------------------------------------------------------------------------------------
select ok(public.staff_overview(pg_temp.uid('0b')) ? 'revenue_today', 'an admin sees revenue');
select ok(not public.staff_overview(pg_temp.uid('0c')) ? 'revenue_today', 'a moderator does not');
select is((select email from public.staff_find_members(pg_temp.uid('0b'), 'Admin-02@example.com', null, null)),
  'admin-02@example.com', 'an admin finds a member by email');
select is((select email from public.staff_find_members(pg_temp.uid('0c'), 'admin-02@example.com', null, null)),
  'a•••@example.com', 'a moderator sees only part of it');
select ok(not (public.staff_member_record(pg_temp.uid('0c'), pg_temp.uid('02')) ? 'payments'), 'and no payments');
select is(jsonb_array_length(public.staff_member_record(pg_temp.uid('0b'), pg_temp.uid('02')) -> 'payments'), 3,
  'an admin sees payments');
select ok(public.staff_member_record(pg_temp.uid('0a'), pg_temp.uid('02'))::text not like '%1995-03-04%',
  'nobody is shown a date of birth');
select ok((select count(*) = 3 from public.audit_log where action = 'open_record' and target_id = pg_temp.uid('02')::text),
  'opening a record is logged');
select throws_ok($$select public.staff_overview(pg_temp.uid('02'))$$, 'NG030', null, 'a member sees no overview');

-- The audit log is final ------------------------------------------------------------------------------------------
select throws_ok('update public.audit_log set staff_name = ''x''', '42501', null, 'entries cannot be changed');
select throws_ok('delete from public.audit_log', '42501', null, 'or deleted');
select throws_ok('truncate public.audit_log', '42501', null, 'or cleared');
set local role service_role;
select throws_ok('delete from public.audit_log', '42501', null, 'not by the server either');
select throws_ok('update public.moderation_actions set reason = ''changed''', '42501', null, 'nor can moderation actions');
reset role;
delete from auth.users where id = pg_temp.uid('0b');
select ok((select count(*) > 0 from public.audit_log where staff_name = 'Adam Admin'), 'entries outlive the staff member');

select * from finish();
rollback;
