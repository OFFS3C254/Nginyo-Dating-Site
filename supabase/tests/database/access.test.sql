-- pgTAP: a sweep over everything in the database, so that a table, function or
-- bucket added later can't be left open by mistake. Lists are exact: a new way
-- in must be added here on purpose.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

create temp view ours as
  select p.oid, p.prosecdef, p.proconfig from pg_proc p
  where p.pronamespace = 'public'::regnamespace
    and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e');

select is_empty($$
  select relname from pg_class
  where relnamespace = 'public'::regnamespace and relkind in ('r', 'p') and not relrowsecurity
$$, 'every table has row-level security');

select is_empty($$
  select grantee, table_name, privilege_type from information_schema.role_table_grants
  where table_schema = 'public' and grantee in ('anon', 'authenticated', 'PUBLIC')
    and privilege_type in ('INSERT', 'UPDATE', 'DELETE', 'TRUNCATE')
  union all
  select grantee, table_name, privilege_type from information_schema.column_privileges
  where table_schema = 'public' and grantee in ('anon', 'authenticated', 'PUBLIC')
    and privilege_type in ('INSERT', 'UPDATE')
$$, 'neither visitors nor members can write to any table');

select is((
  select string_agg(distinct table_name, ' ' order by table_name) from information_schema.column_privileges
  where table_schema = 'public' and grantee in ('anon', 'PUBLIC') and privilege_type = 'SELECT'
), 'plans', 'visitors can read the plans and nothing else');

select is((
  select string_agg(distinct table_name, ' ' order by table_name) from information_schema.column_privileges
  where table_schema = 'public' and grantee = 'authenticated' and privilege_type = 'SELECT'
), 'blocks consents counties discovery_filters likes matches member_notices messages payments photos plans profile_private profiles push_subscriptions subscriptions towns verifications',
  'members can ask only these tables, each limited to their own rows');

select is_empty($$
  select tablename, policyname from pg_policies
  where schemaname = 'public'
    and (cmd <> 'SELECT' or coalesce(qual, 'true') = 'true'
         or (qual !~ 'auth\.uid\(\)' and tablename not in ('plans', 'counties', 'towns', 'messages')))
$$, 'every policy is read-only and tied to the person asking');

select is_empty($$
  select o.oid::regprocedure, r from ours o cross join (values ('anon'), ('authenticated')) v(r)
  where has_function_privilege(r, o.oid, 'execute')
$$, 'neither visitors nor members can call any of our functions');

select is_empty($$
  select oid::regprocedure from ours
  where prosecdef and not coalesce(proconfig::text ~ 'search_path=', false)
$$, 'functions with the owner''s rights have a fixed search path');

select is_empty($$
  select c.relname from pg_class c
  where c.relnamespace = 'public'::regnamespace and c.relkind in ('v', 'm')
    and not coalesce('security_invoker=true' = any (c.reloptions), false)
$$, 'views use the rights of whoever asks');

select is((
  select string_agg(id, ' ' order by id) from storage.buckets where not public
), 'photos selfies', 'both buckets are private');
select is_empty($$
  select policyname from pg_policies where schemaname = 'storage'
$$, 'and only the server can reach the files');

-- The same, tried for real
insert into auth.users (id, email, raw_app_meta_data) values
  ('00000000-0000-0000-0000-000000000e01', 'a@example.com', '{"provider":"google"}'),
  ('00000000-0000-0000-0000-000000000e02', 'b@example.com', '{"provider":"google"}');
select public.save_basics(u, 'Akinyi', '1995-03-04', 'woman', null, '{man}', '{relationship}',
  (select id from public.towns where name = 'Westlands'), 'v1',
  (select invite_code from public.app_settings))
from unnest(array['00000000-0000-0000-0000-000000000e01',
                  '00000000-0000-0000-0000-000000000e02']::uuid[]) u;
insert into storage.objects (bucket_id, name) values
  ('photos', 'sweep/1.webp'), ('selfies', 'sweep/1/face.jpg');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-000000000e01","role":"authenticated"}';
select is((select count(*)::int from public.profiles), 1, 'a member reads one profile: their own');
select is((select count(*)::int from public.profile_private), 1, 'and one date of birth');
select is((select count(*)::int from storage.objects), 0, 'and no files');
select throws_ok('select * from public.staff', '42501', null, 'and not the staff list');
select throws_ok('select * from public.audit_log', '42501', null, 'nor the audit log');
select throws_ok('select * from public.app_settings', '42501', null, 'nor the invite code');
select throws_ok('select * from public.moderation_queue', '42501', null, 'nor the queue');
reset role;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select throws_ok('select * from public.profiles', '42501', null, 'a visitor reads no profiles');
select is((select count(*)::int from storage.objects), 0, 'and no files');
reset role;

select * from finish();
rollback;
