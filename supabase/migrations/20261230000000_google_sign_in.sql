-- Continue with Google: a login can now exist without a phone number, but a
-- member can't. Bans and under-18 blocks go by phone number.

-- The last line of defence behind the "Confirm your phone number" screen.
-- Supabase Auth fills auth.users.phone only for a number that was sent a
-- code. Raises NG036. Owner rights, because the server role can't read
-- auth.users.
create function public.require_phone()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from auth.users where id = new.id and coalesce(phone, '') <> '') then
    raise exception 'a member needs a phone number' using errcode = 'NG036';
  end if;
  return new;
end;
$$;
create trigger profiles_require_phone
  before insert on public.profiles
  for each row execute function public.require_phone();

-- Google logins left for a day without a phone number, for the daily job.
create function public.logins_without_phone(p_limit integer)
returns table (user_id uuid)
language sql stable
security definer
set search_path = ''
as $$
  select u.id from auth.users u
  where coalesce(u.phone, '') = ''
    and u.created_at < now() - interval '1 day'
    and not exists (select 1 from public.profiles p where p.id = u.id)
    and not exists (select 1 from public.staff s where s.user_id = u.id)
  order by u.created_at
  limit p_limit;
$$;

revoke execute on function public.require_phone(), public.logins_without_phone(integer)
  from public, anon, authenticated;
grant execute on function public.logins_without_phone(integer) to service_role;
