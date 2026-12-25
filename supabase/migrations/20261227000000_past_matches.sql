-- People this member was matched with until recently, so someone who
-- unmatches (or blocks) first can still be reported. It never says who ended
-- it, and gives a first name only. report_member() already copies the
-- messages of a closed chat.
create function public.past_matches(p_user_id uuid)
returns table (member_id uuid, first_name text, ended_at timestamptz, reported boolean)
language sql stable
set search_path = ''
as $$
  select p.id, p.first_name, m.unmatched_at,
         exists (select 1 from public.reports r
                 where r.reporter_id = p_user_id and r.reported_id = p.id)
  from public.matches m
  join public.profiles p
    on p.id = case when m.member_a = p_user_id then m.member_b else m.member_a end
  where p_user_id in (m.member_a, m.member_b)
    and m.unmatched_at > now() - interval '30 days'
  order by m.unmatched_at desc, p.id;
$$;
revoke execute on function public.past_matches(uuid) from public, anon, authenticated;
grant execute on function public.past_matches(uuid) to service_role;
