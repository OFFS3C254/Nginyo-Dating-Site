-- Phase 7: an invite code for the private beta
--
-- While a code is set, nobody can start a profile without it. Owners and
-- admins change it, or clear it to open Nginyo to everyone.
alter table public.app_settings add column invite_code text
  check (invite_code ~ '^[A-Z0-9]{6,20}$');
comment on column public.app_settings.invite_code is 'Needed to join. Null: anyone can.';

drop function if exists public.save_basics(uuid, text, date, public.gender, text, public.gender[], public.looking_for[], uuid, text);
create function public.save_basics(
  p_user_id uuid,
  p_first_name text,
  p_date_of_birth date,
  p_gender public.gender,
  p_gender_self_described text,
  p_show_me public.gender[],
  p_looking_for public.looking_for[],
  p_town_id uuid,
  p_consent_version text,
  p_invite_code text default null
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_code text := (select invite_code from public.app_settings);
begin
  -- Only for joining: someone who has started keeps their place
  if v_code is not null
     and upper(btrim(coalesce(p_invite_code, ''))) <> v_code
     and not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'an invite code is needed to join' using errcode = 'NG037';
  end if;

  if not exists (
    select 1 from public.towns t join public.counties c on c.code = t.county_code
    where t.id = p_town_id and c.is_open
  ) then
    raise exception 'town is not open for sign-up' using errcode = 'NG004';
  end if;

  if exists (
    select 1 from public.profiles where id = p_user_id and status <> 'onboarding'
  ) then
    raise exception 'onboarding is already finished' using errcode = 'NG005';
  end if;

  insert into public.profiles
    (id, first_name, gender, gender_self_described, show_me, looking_for, town_id)
  values
    (p_user_id, p_first_name, p_gender, p_gender_self_described, p_show_me, p_looking_for, p_town_id)
  on conflict (id) do update set
    first_name = excluded.first_name,
    gender = excluded.gender,
    gender_self_described = excluded.gender_self_described,
    show_me = excluded.show_me,
    looking_for = excluded.looking_for,
    town_id = excluded.town_id;

  -- A date that is already stored stays as it is.
  if not exists (select 1 from public.profile_private where user_id = p_user_id) then
    insert into public.profile_private (user_id, date_of_birth)
    values (p_user_id, p_date_of_birth);
  end if;

  insert into public.consents (user_id, kind, version)
  values (p_user_id, 'sensitive_data', p_consent_version)
  on conflict do nothing;
end;
$$;
revoke execute on function public.save_basics(uuid, text, date, public.gender, text, public.gender[], public.looking_for[], uuid, text, text) from public, anon, authenticated;
grant execute on function public.save_basics(uuid, text, date, public.gender, text, public.gender[], public.looking_for[], uuid, text, text) to service_role;

-- The audit log says whether a code was needed, never the code itself.
drop function public.staff_save_settings(uuid, integer, integer[]);
create function public.staff_save_settings(
  p_staff_id uuid, p_free_daily_likes integer, p_reminder_days integer[],
  p_invite_code text
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_staff public.staff := public.staff_check(p_staff_id, true);
  v_before public.app_settings;
  v_code text := nullif(upper(btrim(p_invite_code)), '');
begin
  select * into v_before from public.app_settings for update;
  update public.app_settings
  set free_daily_likes = p_free_daily_likes, reminder_days_before_expiry = p_reminder_days,
      invite_code = v_code
  where id;
  perform public.audit(v_staff, 'change_settings', 'settings', null, null, jsonb_build_object(
    'before', jsonb_build_object('free_daily_likes', v_before.free_daily_likes,
                                 'reminder_days', v_before.reminder_days_before_expiry,
                                 'invite_only', v_before.invite_code is not null),
    'after', jsonb_build_object('free_daily_likes', p_free_daily_likes, 'reminder_days', p_reminder_days,
                                 'invite_only', v_code is not null)));
end;
$$;
revoke execute on function public.staff_save_settings(uuid, integer, integer[], text) from public, anon, authenticated;
grant execute on function public.staff_save_settings(uuid, integer, integer[], text) to service_role;
