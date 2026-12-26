-- pgTAP tests for Phase 5: payments, Premium and past matches.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- Rows left by browser tests or by hand; all of this is rolled back
delete from public.subscriptions;
delete from public.payments;
update public.app_settings set free_daily_likes = 2, reminder_days_before_expiry = '{3,1}';

select policies_are('public', 'payments', array['Members can read their own payments']);
select policies_are('public', 'subscriptions', array['Members can read their own subscriptions']);
select ok((select bool_and(relrowsecurity) from pg_class
  where oid in ('public.payments'::regclass, 'public.subscriptions'::regclass)), 'row-level security is on');

create function pg_temp.uid(p_key text) returns uuid language sql immutable as $$
  select ('00000000-0000-0000-0000-0000000f00' || p_key)::uuid;
$$;
create function pg_temp.member(p_key text, p_name text, p_gender public.gender, p_show public.gender[], p_town text)
returns void language plpgsql as $$
declare v_id uuid := pg_temp.uid(p_key);
begin
  insert into auth.users (id, email, raw_app_meta_data)
    values (v_id, 'premium-' || p_key || '@example.com', '{"provider":"google"}');
  perform public.save_basics(v_id, p_name, '1995-03-04', p_gender, null, p_show, '{relationship}',
    (select id from public.towns where name = p_town), 'v1');
  perform public.add_photo(v_id, gen_random_uuid(), 'approved');
  perform public.add_photo(v_id, gen_random_uuid(), 'approved');
  perform public.finish_onboarding(v_id, 'v1');
  update public.profiles set is_verified = true where id = v_id;
end;
$$;
select pg_temp.member('0a', 'Kamau', 'man', '{woman}', 'Westlands');
select pg_temp.member('0b', 'Wanjiru', 'woman', '{man}', 'Westlands');
select pg_temp.member('0c', 'Achieng', 'woman', '{man}', 'Karen');
select pg_temp.member('0d', 'Njeri', 'woman', '{man}', 'Westlands');
insert into public.plans (id, slug, name, duration_days, price_kes)
values ('00000000-0000-0000-0000-0000000f0001', 'test-week', 'Test week', 7, 1);
create function pg_temp.pay(p_key text, p_price integer default 1) returns uuid language sql as $$
  select public.start_payment(pg_temp.uid(p_key), '00000000-0000-0000-0000-0000000f0001', p_price, '+254712345678', 'dev');
$$;

-- The deck without anyone but these test members
create function pg_temp.sees(p_key text, p_other text) returns boolean language sql as $$
  select exists (select 1 from public.discovery_deck(pg_temp.uid(p_key), 20,
    (select array_agg(id) from public.profiles where id::text not like '00000000-0000-0000-0000-0000000f00%'))
    where id = pg_temp.uid(p_other));
$$;

-- Paying -----------------------------------------------------------------------
update public.profiles set is_verified = false where id = pg_temp.uid('0a');
select throws_ok($$select pg_temp.pay('0a')$$, 'NG020', null, 'nobody pays before staff approve them');
update public.profiles set is_verified = true where id = pg_temp.uid('0a');
select throws_ok($$select pg_temp.pay('0a', 2)$$, 'NG022', null, 'a price the member was not shown is refused');
update public.plans set is_active = false where slug = 'test-week';
select throws_ok($$select pg_temp.pay('0a')$$, 'NG022', null, 'a plan switched off cannot be bought');
update public.plans set is_active = true where slug = 'test-week';
create temp table pay as select pg_temp.pay('0a') as one;
select is((select status::text from public.payments), 'pending', 'saved as pending first');
select ok(not public.is_premium(pg_temp.uid('0a')), 'asking to pay is not paying');
select throws_ok($$select pg_temp.pay('0a')$$, 'NG021', null, 'one request at a time');
select ok(not public.settle_payment((select one from pay), false, null, 'cancelled'), 'cancelled');
select ok(not public.is_premium(pg_temp.uid('0a')), 'a cancelled payment starts nothing');
select is((select failure_reason from public.payments), 'cancelled', 'with the reason');
select throws_ok($$select public.settle_payment((select one from pay), true, null)$$, '23514', null,
  'nothing is paid without a receipt');
select ok(public.settle_payment((select one from pay), true, 'RCPT1'), 'a late confirmation counts');
select ok(public.is_premium(pg_temp.uid('0a')), 'and starts Premium');
select ok(not public.settle_payment((select one from pay), true, 'RCPT1'), 'a repeat changes nothing');
select ok(not public.settle_payment((select one from pay), false), 'paid never turns into failed');
select is((select count(*)::integer from public.subscriptions), 1, 'one payment, one plan');
select is((select ends_at - starts_at from public.subscriptions), interval '7 days', 'for the days bought');

alter table pay add column two uuid;
update pay set two = pg_temp.pay('0a');
select throws_ok($$select public.settle_payment((select two from pay), true, 'RCPT1')$$, '23505', null,
  'a receipt works once');
update public.plans set price_kes = 5, duration_days = 30 where slug = 'test-week';
select ok(public.settle_payment((select two from pay), true, 'RCPT2'), 'renewing early');
select is((select max(ends_at) - min(starts_at) from public.subscriptions), interval '14 days',
  'adds the days bought to the end, whatever the plan is now');

-- Checking with the provider ---------------------------------------------------
create temp table p3 as select pg_temp.pay('0b', 5) as id;
select is_empty($$select 1 from public.claim_payment_check((select id from p3), 0)$$, 'nothing to ask without a reference');
update public.payments set provider_reference = 'ref3' where id = (select id from p3);
select isnt_empty($$select 1 from public.claim_payment_check((select id from p3), 0)$$, 'then it can be asked');
select is_empty($$select 1 from public.claim_payment_check((select id from p3), 20)$$, 'not twice in a row');
update public.payments set created_at = now() - interval '25 hours' where id = (select id from p3);
select is(public.give_up_on_payments(), 1, 'a day without an answer is unconfirmed');
select ok(public.settle_payment((select id from p3), true, 'RCPT3'), 'and can still be confirmed');

-- Access -----------------------------------------------------------------------
select set_config('request.jwt.claims', json_build_object('sub', pg_temp.uid('0b'), 'role', 'authenticated')::text, true);
set local role authenticated;
select is((select count(*)::integer from public.payments), 1, 'a member reads only their own payments');
select is((select count(*)::integer from public.subscriptions), 1, 'and subscriptions');
select throws_ok($$select provider_reference from public.payments$$, '42501', null, 'not the provider reference');
select throws_ok($$insert into public.subscriptions (user_id, payment_id, starts_at, ends_at)
  values ('00000000-0000-0000-0000-0000000f000b', gen_random_uuid(), now(), now() + interval '1 day')$$, '42501', null, 'nobody gives themselves Premium');
select throws_ok($$update public.payments set status = 'paid'$$, '42501', null, 'or marks a payment paid');
select throws_ok($$select public.settle_payment(gen_random_uuid(), true, 'x')$$, '42501', null, 'or settles one');
reset role;

-- Reminders --------------------------------------------------------------------
select is_empty($$select 1 from public.claim_expiry_reminders(10)$$, 'none while the end is far');
update public.subscriptions set starts_at = now() - interval '5 days', ends_at = now() + interval '2 days'
  where user_id = pg_temp.uid('0b');
select is((select count(*)::integer from public.claim_expiry_reminders(10)), 1, 'three days before');
select is_empty($$select 1 from public.claim_expiry_reminders(10)$$, 'once');
update public.subscriptions set ends_at = now() + interval '20 hours' where user_id = pg_temp.uid('0b');
select is((select previous_days from public.claim_expiry_reminders(10)), '{3}', 'and one day before');

-- What Premium unlocks -----------------------------------------------------------
select public.send_like(pg_temp.uid('0c'), pg_temp.uid('0a'));
select public.send_like(pg_temp.uid('0d'), pg_temp.uid('0a'));
select is(public.waiting_likes_count(pg_temp.uid('0a')), 2, 'the count');
select is((select count(*)::integer from public.people_who_like(pg_temp.uid('0a'), 50)), 2, 'matches the Premium list');
select throws_ok($$select * from public.people_who_like(pg_temp.uid('0c'), 50)$$, 'NG023', null, 'which free members cannot read');
select public.save_filters(pg_temp.uid('0a'), '{woman}', 18, 100, true, null, false, 3);
select ok(not pg_temp.sees('0a', '0c'), 'the distance filter leaves out people further away');
select ok(pg_temp.sees('0a', '0d'), 'and keeps people nearby');
select public.save_filters(pg_temp.uid('0a'), '{woman}', 18, 100, true, null, false, null, '{friendship}');
select ok(not pg_temp.sees('0a', '0d'), 'the looking-for filter works');
update public.profiles set last_active_at = now() - interval '8 days' where id = pg_temp.uid('0c');
select public.save_filters(pg_temp.uid('0a'), '{woman}', 18, 100, true, null, false, null, null, true);
select ok(not pg_temp.sees('0a', '0c') and pg_temp.sees('0a', '0d'), 'and active in the last 7 days');
select public.send_pass(pg_temp.uid('0a'), pg_temp.uid('0d'));
select throws_ok($$select public.undo_pass(pg_temp.uid('0c'), pg_temp.uid('0a'))$$, 'NG023', null, 'undo needs Premium');
select ok(public.undo_pass(pg_temp.uid('0a'), pg_temp.uid('0d')), 'the last pass can be undone');
update public.app_settings set free_daily_likes = 0;
select lives_ok($$select public.send_like(pg_temp.uid('0a'), pg_temp.uid('0d'))$$, 'no like limit with Premium');

-- Expiry -------------------------------------------------------------------------
update public.subscriptions set starts_at = now() - interval '30 days', ends_at = now();
select ok(not public.is_premium(pg_temp.uid('0a')), 'Premium stops at the end time');
select throws_ok($$select public.send_like(pg_temp.uid('0a'), pg_temp.uid('0b'))$$, 'NG015', null, 'the like limit is back');
select ok(pg_temp.sees('0a', '0c'), 'and Premium filters do nothing');

-- Past matches -------------------------------------------------------------------
select is_empty($$select 1 from public.past_matches(pg_temp.uid('0a'))$$, 'an open match is not a past one');
select public.unmatch(pg_temp.uid('0d'), (select id from public.matches where pg_temp.uid('0d') in (member_a, member_b)));
select results_eq($$select first_name, reported from public.past_matches(pg_temp.uid('0a'))$$, $$values ('Njeri', false)$$, 'someone who unmatched can still be found');
select public.report_member(pg_temp.uid('0a'), pg_temp.uid('0d'), 'threats', null, false);
select results_eq($$select reported from public.past_matches(pg_temp.uid('0a'))$$, $$values (true)$$, 'and reported');
update public.matches set unmatched_at = now() - interval '31 days';
select is_empty($$select 1 from public.past_matches(pg_temp.uid('0a'))$$, 'for 30 days');

-- Erasing an account keeps the payment, without the member
delete from auth.users where id = pg_temp.uid('0a');
select is((select count(*)::integer from public.payments where user_id is null and status = 'paid'), 2, 'payment records stay');
select * from finish();
rollback;
