-- pgTAP tests for Google-only logins and selfies checked by staff.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

create function pg_temp.uid(p_key text) returns uuid language sql immutable as $$
  select ('00000000-0000-0000-0000-0000000d00' || p_key)::uuid;
$$;
insert into auth.users (id, email, raw_app_meta_data, created_at) values
  (pg_temp.uid('01'), 'one@example.com', '{"provider":"google"}', now()),
  (pg_temp.uid('02'), 'two@example.com', '{"provider":"email"}', now()),
  (pg_temp.uid('03'), 'three@example.com', '{"provider":"google"}', now() - interval '8 days'),
  (pg_temp.uid('04'), 'four@example.com', '{"provider":"google"}', now() - interval '8 days'),
  (pg_temp.uid('05'), 'five@example.com', '{"provider":"google"}', now() - interval '8 days');
insert into public.staff (user_id, name, role) values (pg_temp.uid('04'), 'Test Staff', 'moderator');

create function pg_temp.basics(p_key text) returns void language sql as $$
  select public.save_basics(pg_temp.uid(p_key), 'Wanjiru', '1995-03-04', 'woman', null, '{man}',
    '{relationship}', (select id from public.towns where name = 'Westlands'), 'v1');
$$;
create function pg_temp.live(p_key text) returns void language sql as $$
  select pg_temp.basics(p_key);
  select public.add_photo(pg_temp.uid(p_key), gen_random_uuid(), 'approved');
  select public.add_photo(pg_temp.uid(p_key), gen_random_uuid(), 'approved');
  select public.finish_onboarding(pg_temp.uid(p_key), 'v1');
$$;

-- Invite code -----------------------------------------------------------------
create function pg_temp.join_with(p_code text) returns void language sql as $$
  select public.save_basics(pg_temp.uid('05'), 'Akinyi', '1995-03-04', 'woman', null, '{man}',
    '{relationship}', (select id from public.towns where name = 'Westlands'), 'v1', p_code);
$$;
update public.app_settings set invite_code = 'BETA27';
select throws_ok($$select pg_temp.join_with(null)$$, 'NG037', null, 'joining needs the invite code');
select throws_ok($$select pg_temp.join_with('WRONG1')$$, 'NG037', null, 'the right one');
select lives_ok($$select pg_temp.join_with(' beta27 ')$$, 'however it is typed');
select lives_ok($$select pg_temp.join_with(null)$$, 'and only once');
delete from public.profiles where id = pg_temp.uid('05');
update public.app_settings set invite_code = null;

-- Logins ---------------------------------------------------------------------
select throws_ok($$select pg_temp.basics('02')$$, 'NG036', null, 'only a Google login can become a member');
select lives_ok($$select pg_temp.live('01')$$, 'a Google login can');
select lives_ok($$select pg_temp.live('05')$$, 'and another');
create temp table unused as select user_id from public.unused_logins(1000);
select ok(pg_temp.uid('03') in (select user_id from unused), 'a login never used for a week is cleaned up');
select ok(pg_temp.uid('02') not in (select user_id from unused), 'not a new one');
select ok(pg_temp.uid('04') not in (select user_id from unused), 'not a staff login');
select ok(pg_temp.uid('05') not in (select user_id from unused), 'not a member');

-- Selfies ----------------------------------------------------------------------
select is((select public from storage.buckets where id = 'selfies'), false, 'the selfies bucket is private');
select is_empty($$select 1 from pg_policies where schemaname = 'storage'
  and (coalesce(qual, '') || coalesce(with_check, '')) like '%selfies%'$$, 'no policy opens it to anyone');
select lives_ok($$select public.start_staff_check(pg_temp.uid('01'), 'job-1', null, 'wave', 'v1')$$, 'a selfie is sent in');
select results_eq($$select status::text, pose from public.verifications where job_id = 'job-1'$$,
  $$values ('review', 'wave')$$, 'and waits for staff');
select ok(not (select is_verified from public.profiles where id = pg_temp.uid('01')), 'without approving anyone');
select throws_ok($$select public.start_staff_check(pg_temp.uid('01'), 'job-2', null, 'wave', 'v1')$$,
  'NG011', null, 'one at a time');
create function pg_temp.due() returns text[] language sql as $$
  select coalesce(array_agg(job_id order by job_id), '{}') from public.selfies_to_delete(1000)
  where user_id in (pg_temp.uid('01'), pg_temp.uid('05'));
$$;
select is(pg_temp.due(), '{}'::text[], 'its images stay while staff decide');
select public.staff_decide_selfie(pg_temp.uid('04'), (select id from public.verifications where job_id = 'job-1'), true, 'Same person');
select ok((select is_verified from public.profiles where id = pg_temp.uid('01')), 'staff approve the member');
select is((select kind from public.member_notices where user_id = pg_temp.uid('01')), 'selfie_approved', 'who is told');
select is(pg_temp.due(), array['job-1'], 'then the images are due for deleting');
update public.verifications set images_deleted_at = now() where job_id = 'job-1';
select is(pg_temp.due(), '{}'::text[], 'once');
select public.start_staff_check(pg_temp.uid('05'), 'job-5', null, 'wave', 'v1');
select public.request_account_deletion(pg_temp.uid('05'));
select is(pg_temp.due(), array['job-5'], 'and at once when the member deletes their account');
select is((select status::text from public.verifications where job_id = 'job-5'), 'error', 'which ends the check');

-- Reminders ----------------------------------------------------------------------
select public.remind_premium_ending(pg_temp.uid('01'));
select public.remind_premium_ending(pg_temp.uid('01'));
select is((select count(*)::integer from public.member_notices
  where user_id = pg_temp.uid('01') and kind = 'premium_ending'), 1, 'reminders do not pile up');

-- Who can call these ----------------------------------------------------------------
select is((select count(*)::integer from pg_proc p
  where p.pronamespace = 'public'::regnamespace
    and p.proname in ('require_google', 'unused_logins', 'block_underage_signup', 'accounts_to_erase',
      'login_email', 'login_by_email', 'email_for', 'staff_find_members', 'staff_member_record',
      'start_staff_check', 'selfies_to_delete', 'remind_premium_ending', 'open_to_meet',
      'member_profile', 'start_payment', 'staff_decide_selfie')
    and (has_function_privilege('authenticated', p.oid, 'execute')
         or has_function_privilege('anon', p.oid, 'execute'))),
  0, 'members and visitors can call none of them');

select * from finish();
rollback;
