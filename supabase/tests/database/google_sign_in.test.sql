-- pgTAP tests for Google sign-in: no member without a phone number.
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

insert into auth.users (id, email, phone, created_at) values
  ('00000000-0000-0000-0000-0000000d0001', 'new@example.com', null, now()),
  ('00000000-0000-0000-0000-0000000d0002', 'old@example.com', null, now() - interval '2 days'),
  ('00000000-0000-0000-0000-0000000d0003', 'staff@example.com', null, now() - interval '2 days'),
  ('00000000-0000-0000-0000-0000000d0004', 'phone@example.com', '254700009501', now() - interval '2 days');
insert into public.staff (user_id, name, role)
values ('00000000-0000-0000-0000-0000000d0003', 'Test Staff', 'moderator');

create function pg_temp.basics(p_id uuid) returns void language sql as $$
  select public.save_basics(p_id, 'Wanjiru', '1995-03-04', 'woman', null, '{man}', '{relationship}',
    (select id from public.towns where name = 'Westlands'), 'v1');
$$;
select throws_ok($$select pg_temp.basics('00000000-0000-0000-0000-0000000d0001')$$,
  'NG036', null, 'a Google login without a phone cannot become a member');
select lives_ok($$select pg_temp.basics('00000000-0000-0000-0000-0000000d0004')$$,
  'with a phone it can');

select ok('00000000-0000-0000-0000-0000000d0002' in (select user_id from public.logins_without_phone(1000)),
  'a login left for a day without a phone is cleaned up');
select ok('00000000-0000-0000-0000-0000000d0001' not in (select user_id from public.logins_without_phone(1000)),
  'not one from today');
select ok('00000000-0000-0000-0000-0000000d0003' not in (select user_id from public.logins_without_phone(1000)),
  'not a staff login');
select ok('00000000-0000-0000-0000-0000000d0004' not in (select user_id from public.logins_without_phone(1000)),
  'not a member');

select ok(not has_function_privilege('authenticated', 'public.logins_without_phone(integer)', 'execute'),
  'members cannot list logins');
select ok(not has_function_privilege('anon', 'public.logins_without_phone(integer)', 'execute'),
  'nor can visitors');
select ok(not has_function_privilege('authenticated', 'public.require_phone()', 'execute'),
  'nor call the phone check');

select * from finish();
rollback;
