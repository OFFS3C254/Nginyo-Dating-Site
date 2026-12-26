-- pgTAP tests for the Phase 1 tables and functions.
begin;
create extension if not exists pgtap with schema extensions;

select no_plan();

-- Structure ------------------------------------------------------------------
select is_empty(
  $$select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r','p') and not c.relrowsecurity$$,
  'RLS is on for every public table');

select policies_are('public', 'counties', array['Members can read open counties']);
select policies_are('public', 'towns', array['Members can read towns in open counties']);
select policies_are('public', 'profiles', array['Members can read their own profile']);
select policies_are('public', 'profile_private', array['Members can read their own private details']);
select policies_are('public', 'photos', array['Members can read their own photos']);
select policies_are('public', 'consents', array['Members can read their own consents']);
select policies_are('public', 'signup_blocks', array[]::name[]);
select is((select public from storage.buckets where id = 'photos'), false, 'photos bucket is private');

-- Fixtures -------------------------------------------------------------------
insert into public.counties (code, name, is_open) values (32, 'Nakuru', false);
insert into public.towns (id, county_code, name, location) values
  ('00000000-0000-0000-0000-0000000000c1', 32, 'Test closed town', 'SRID=4326;POINT(36 0)');

insert into auth.users (id, raw_app_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', '{"provider":"google"}'),
  ('00000000-0000-0000-0000-00000000000b', '{"provider":"google"}'),
  ('00000000-0000-0000-0000-00000000000c', '{"provider":"google"}');

create function pg_temp.save(
  p_user uuid, p_dob date, p_name text default 'Wanjiru', p_town uuid default null)
returns void language sql as $$
  select public.save_basics(p_user, p_name, p_dob, 'woman', null, '{man}', '{relationship}',
    coalesce(p_town, (select id from public.towns where county_code = 47 and name = 'Westlands')), 'v1')
$$;

-- The age check in the database ----------------------------------------------
select throws_ok(
  $$select pg_temp.save('00000000-0000-0000-0000-00000000000c', (public.nairobi_today() - interval '18 years' + interval '2 days')::date)$$,
  'NG001', null, 'someone just under 18 is refused');
select is_empty(
  $$select 1 from public.profiles where id = '00000000-0000-0000-0000-00000000000c'$$,
  'a refused sign-up leaves no profile');
select lives_ok(
  $$select pg_temp.save('00000000-0000-0000-0000-00000000000a', (public.nairobi_today() - interval '18 years')::date)$$,
  'someone who turns 18 today is accepted');
select lives_ok(
  $$select pg_temp.save('00000000-0000-0000-0000-00000000000b', '1995-03-04')$$,
  'an adult is accepted');
select throws_ok(
  $$update public.profile_private set date_of_birth = '1990-01-01'
    where user_id = '00000000-0000-0000-0000-00000000000b'$$,
  'NG002', null, 'a stored date of birth cannot change');
select lives_ok(
  $$select pg_temp.save('00000000-0000-0000-0000-00000000000b', '1980-01-01')$$,
  'basics can be saved again during onboarding');
select is(
  (select date_of_birth from public.profile_private
   where user_id = '00000000-0000-0000-0000-00000000000b'),
  '1995-03-04'::date, 'saving basics again keeps the first date of birth');

-- Names and towns ------------------------------------------------------------
select throws_ok(
  $$select pg_temp.save('00000000-0000-0000-0000-00000000000c', '1995-01-01', 'Call 0712345678')$$,
  '23514', null, 'a name cannot hold a phone number');
select throws_ok(
  $$select pg_temp.save('00000000-0000-0000-0000-00000000000c', '1995-01-01', 'Ann', '00000000-0000-0000-0000-0000000000c1')$$,
  'NG004', null, 'a closed county cannot be chosen');

-- Photos and finishing -------------------------------------------------------
select lives_ok(
  $$select public.add_photo('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000f1', 'approved')$$,
  'a photo can be added');
select throws_ok(
  $$select public.finish_onboarding('00000000-0000-0000-0000-00000000000a', 'v1')$$,
  'NG008', null, 'one photo is not enough to finish');
select lives_ok(
  $$select public.add_photo('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000f2', 'pending');
    select public.add_photo('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000f3', 'approved');
    select public.move_photo_earlier('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000f3')$$,
  'photos can be added and moved');
select is(
  (select position::int from public.photos where id = '00000000-0000-0000-0000-0000000000f3'),
  2, 'a photo moves one place earlier');
select is(
  public.delete_photo('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-0000000000f1'),
  null, 'a member cannot delete someone else''s photo');
select isnt(
  public.delete_photo('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000f1'),
  null, 'a member can delete their own photo');
select results_eq(
  $$select position::int from public.photos
    where user_id = '00000000-0000-0000-0000-00000000000a' order by 1$$,
  array[1, 2], 'positions close up after a delete');
select lives_ok(
  $$select public.finish_onboarding('00000000-0000-0000-0000-00000000000a', 'v1')$$,
  'two photos are enough to finish');
select is(
  (select status::text from public.profiles where id = '00000000-0000-0000-0000-00000000000a'),
  'active', 'the profile goes live');
select throws_ok(
  $$select public.delete_photo('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000f2')$$,
  'NG008', null, 'a live profile keeps at least 2 photos');
select throws_ok(
  $$select pg_temp.save('00000000-0000-0000-0000-00000000000a', '1995-01-01')$$,
  'NG005', null, 'basics cannot be redone once live');
select throws_ok(
  $$select public.add_photo('00000000-0000-0000-0000-00000000000a', gen_random_uuid(), 'approved')
    from generate_series(1, 5)$$,
  'NG007', null, 'a seventh photo is refused');

-- Under-18 block -------------------------------------------------------------
select throws_ok(
  $$select public.block_underage_signup('00000000-0000-0000-0000-00000000000c', array[repeat('a', 64)], '1990-01-01')$$,
  'P0001', null, 'an adult cannot be blocked as under 18');
select throws_ok(
  $$select public.block_underage_signup('00000000-0000-0000-0000-00000000000b', array[repeat('a', 64)], public.nairobi_today())$$,
  'NG005', null, 'a login with a profile is never deleted here');
select lives_ok(
  $$select public.block_underage_signup('00000000-0000-0000-0000-00000000000c', array[repeat('a', 64), repeat('c', 64)], (public.nairobi_today() - interval '16 years')::date)$$,
  'an under-18 sign-up is blocked');
select is_empty(
  $$select 1 from auth.users where id = '00000000-0000-0000-0000-00000000000c'$$,
  'the under-18 login is deleted');
select results_eq(
  $$select login_hash, blocked_until from public.signup_blocks where login_hash in (repeat('a', 64), repeat('c', 64)) order by 1$$,
  $$select h, ((public.nairobi_today() - interval '16 years')::date + interval '18 years')::date
    from unnest(array[repeat('a', 64), repeat('c', 64)]) h$$,
  'the account ID and the email are blocked until they turn 18');

insert into storage.objects (bucket_id, name) values ('photos', 'secret.webp');

-- Visitors (anon) see none of it ----------------------------------------------
set local role anon;
select throws_ok('select * from public.counties', '42501', null, 'anon cannot read counties');
select throws_ok('select * from public.towns', '42501', null, 'anon cannot read towns');
select throws_ok('select * from public.profiles', '42501', null, 'anon cannot read profiles');
select throws_ok('select * from public.profile_private', '42501', null, 'anon cannot read private details');
select throws_ok('select * from public.photos', '42501', null, 'anon cannot read photos');
select throws_ok('select * from public.consents', '42501', null, 'anon cannot read consents');
select throws_ok('select * from public.signup_blocks', '42501', null, 'anon cannot read sign-up blocks');
select is_empty($$select 1 from storage.objects where bucket_id = 'photos'$$, 'anon cannot list photo files');
reset role;

-- Member B sees only their own rows --------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';

select results_eq('select name from public.counties order by name',
  array['Kisumu', 'Mombasa', 'Nairobi'], 'only open counties are listed');
select is_empty($$select 1 from public.towns where name = 'Test closed town'$$,
  'towns in closed counties are hidden');
select results_eq('select id from public.profiles',
  array['00000000-0000-0000-0000-00000000000b'::uuid], 'a member reads only their own profile');
select results_eq('select user_id from public.profile_private',
  array['00000000-0000-0000-0000-00000000000b'::uuid], 'a member reads only their own date of birth');
select is_empty('select 1 from public.photos', 'a member cannot read another member''s photos');
select results_eq('select distinct user_id from public.consents',
  array['00000000-0000-0000-0000-00000000000b'::uuid], 'a member reads only their own consents');
select throws_ok('select * from public.signup_blocks', '42501', null, 'members cannot read sign-up blocks');
select is_empty($$select 1 from storage.objects where bucket_id = 'photos'$$, 'members cannot list photo files');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('photos', 'x.webp')$$,
  '42501', null, 'members cannot upload around the photo check');

select throws_ok('update public.profiles set is_verified = true', '42501', null, 'members cannot verify themselves');
select throws_ok($$update public.profiles set status = 'active'$$, '42501', null, 'members cannot change their status');
select throws_ok($$update public.profile_private set date_of_birth = '1990-01-01'$$,
  '42501', null, 'members cannot write their date of birth');
select throws_ok($$update public.photos set status = 'approved'$$, '42501', null, 'members cannot approve photos');
select throws_ok('delete from public.consents', '42501', null, 'members cannot delete consents');
select throws_ok('update public.counties set is_open = true', '42501', null, 'members cannot open counties');
select throws_ok('delete from public.towns', '42501', null, 'members cannot delete towns');
select throws_ok(
  $$select public.finish_onboarding('00000000-0000-0000-0000-00000000000b', 'v1')$$,
  '42501', null, 'members cannot call server functions');
select throws_ok(
  $$select public.block_underage_signup('00000000-0000-0000-0000-00000000000a', array[repeat('b', 64)], '2015-01-01')$$,
  '42501', null, 'members cannot call the under-18 block');
reset role;

select * from finish();
rollback;
