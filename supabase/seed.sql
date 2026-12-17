-- Local development seed data. Loaded by `supabase db reset`.

-- Launch plans (docs/01-prd.md, Monetization). Admins change these later.
insert into public.plans (slug, name, duration_days, price_kes, sort_order)
values
  ('1-week',   '1 week',     7,   150, 1),
  ('1-month',  '1 month',   30,   450, 2),
  ('3-months', '3 months',  90,  1100, 3)
on conflict (slug) do nothing;

-- Settings: 25 free likes a day; reminders 3 days and 1 day before expiry.
insert into public.app_settings (id, free_daily_likes, reminder_days_before_expiry)
values (true, 25, '{3,1}')
on conflict (id) do nothing;
