-- A selfie check needs the member's explicit consent to process biometric
-- data (Kenya Data Protection Act, sensitive personal data). It is recorded
-- when the check starts.
alter type public.consent_kind add value 'biometric';

drop function public.start_verification(uuid, text, text, uuid);

create function public.start_verification(
  p_user_id uuid,
  p_provider text,
  p_job_id text,
  p_photo_id uuid,
  p_consent_version text
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
begin
  perform 1 from public.profiles where id = p_user_id for update;
  if not public.is_live_member(p_user_id) then
    raise exception 'not a live member' using errcode = 'NG006';
  end if;
  if (select is_verified from public.profiles where id = p_user_id) then
    raise exception 'already verified' using errcode = 'NG010';
  end if;
  if exists (
    select 1 from public.verifications
    where user_id = p_user_id and status in ('submitted', 'review')
  ) then
    raise exception 'a check is already waiting' using errcode = 'NG011';
  end if;
  if (select count(*) from public.verifications
      where user_id = p_user_id
        and (created_at at time zone 'Africa/Nairobi')::date = public.nairobi_today()) >= 3 then
    raise exception 'daily limit reached' using errcode = 'NG009';
  end if;

  insert into public.consents (user_id, kind, version)
  values (p_user_id, 'biometric', p_consent_version)
  on conflict do nothing;

  insert into public.verifications (user_id, provider, job_id, compared_photo_id)
  values (p_user_id, p_provider, p_job_id, p_photo_id)
  returning id into v_id;
  return v_id;
end;
$$;

revoke execute on function public.start_verification(uuid, text, text, uuid, text)
  from public, anon, authenticated;
grant execute on function public.start_verification(uuid, text, text, uuid, text) to service_role;
