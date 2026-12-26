-- pgTAP tests for the Phase 0 tables. Run with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(22);

-- Structure -------------------------------------------------------------
select has_extension('postgis', 'PostGIS is installed');
select has_table('public', 'plans', 'plans table exists');
select has_table('public', 'app_settings', 'app_settings table exists');
select is(
  (select relrowsecurity from pg_class where oid = 'public.plans'::regclass),
  true, 'RLS is on for plans');
select is(
  (select relrowsecurity from pg_class where oid = 'public.app_settings'::regclass),
  true, 'RLS is on for app_settings');
select policies_are('public', 'plans', array['Anyone can read active plans'],
  'plans has only the public read policy');
select policies_are('public', 'app_settings', array[]::name[],
  'app_settings has no policies');

-- Fixtures (as the table owner, inside this transaction) -----------------
delete from public.subscriptions; -- left by browser tests; rolled back
delete from public.payments;
delete from public.plans;
insert into public.plans (slug, name, duration_days, price_kes, is_active, sort_order) values
  ('test-active',   'Test active',   7, 150, true,  1),
  ('test-inactive', 'Test inactive', 7, 999, false, 2);
insert into public.app_settings (id) values (true) on conflict (id) do nothing;

-- Visitors (anon) -------------------------------------------------------
set local role anon;

select results_eq(
  'select slug from public.plans order by sort_order',
  array['test-active'],
  'anon sees active plans only');

select throws_ok(
  $$insert into public.plans (slug, name, duration_days, price_kes) values ('x', 'X', 7, 1)$$,
  '42501', null, 'anon cannot insert plans');

select throws_ok(
  $$update public.plans set price_kes = 1$$,
  '42501', null, 'anon cannot update plans');

select throws_ok(
  $$delete from public.plans$$,
  '42501', null, 'anon cannot delete plans');

select throws_ok(
  $$select * from public.app_settings$$,
  '42501', null, 'anon cannot read app_settings');

select throws_ok(
  $$update public.app_settings set free_daily_likes = 1000$$,
  '42501', null, 'anon cannot update app_settings');

reset role;

-- Signed-in members (authenticated) ------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-000000000001", "role": "authenticated"}';

select results_eq(
  'select slug from public.plans order by sort_order',
  array['test-active'],
  'members see active plans only');

select throws_ok(
  $$insert into public.plans (slug, name, duration_days, price_kes) values ('x', 'X', 7, 1)$$,
  '42501', null, 'members cannot insert plans');

select throws_ok(
  $$update public.plans set price_kes = 1$$,
  '42501', null, 'members cannot update plans');

select throws_ok(
  $$delete from public.plans$$,
  '42501', null, 'members cannot delete plans');

select throws_ok(
  $$select * from public.app_settings$$,
  '42501', null, 'members cannot read app_settings');

select throws_ok(
  $$insert into public.app_settings (id) values (true)$$,
  '42501', null, 'members cannot insert app_settings');

reset role;

-- Constraints -----------------------------------------------------------
select throws_ok(
  $$insert into public.plans (slug, name, duration_days, price_kes) values ('free-lunch', 'Free', 7, 0)$$,
  '23514', null, 'a plan cannot cost KES 0');

select throws_ok(
  $$insert into public.app_settings (id) values (false)$$,
  '23514', null, 'app_settings holds a single row');

select throws_ok(
  $$update public.app_settings set reminder_days_before_expiry = '{0}'$$,
  '23514', null, 'reminder days must be at least 1');

select * from finish();
rollback;
