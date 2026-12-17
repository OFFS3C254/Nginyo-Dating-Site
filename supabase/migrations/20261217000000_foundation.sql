-- Phase 0: foundation
-- PostGIS for distance search, plus the plans and app_settings tables.
-- Row-level security is on for every table from this migration onward.
-- Staff roles arrive in a later phase; until then nobody can write these
-- tables through the API. Changes go through migrations, seed.sql or the
-- service role (server only).

create extension if not exists postgis with schema extensions;

-- ---------------------------------------------------------------------
-- Shared helper: keep updated_at current
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- plans: Premium plans members can buy. Prices are set by admins and are
-- read from here, never hard-coded.
-- ---------------------------------------------------------------------
create table public.plans (
  id             uuid primary key default gen_random_uuid(),
  slug           text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name           text not null check (length(trim(name)) between 1 and 60),
  duration_days  integer not null check (duration_days between 1 and 366),
  price_kes      integer not null check (price_kes between 1 and 150000),
  is_active      boolean not null default true,
  sort_order     integer not null default 0,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

comment on table public.plans is
  'Premium plans. Everyone reads active plans; only staff edit (staff policies arrive with the admin phase).';
comment on column public.plans.price_kes is
  'Price in whole Kenyan shillings. A new price applies from the next purchase.';

create trigger plans_set_updated_at
  before update on public.plans
  for each row execute function public.set_updated_at();

alter table public.plans enable row level security;

create policy "Anyone can read active plans"
  on public.plans
  for select
  to anon, authenticated
  using (is_active);

-- No insert, update or delete policies: no one edits plans through the API.
revoke insert, update, delete, truncate on public.plans from anon, authenticated;

-- ---------------------------------------------------------------------
-- app_settings: admin-set values. One row only (id is always true).
-- ---------------------------------------------------------------------
create table public.app_settings (
  id                          boolean primary key default true check (id),
  free_daily_likes            integer not null default 25 check (free_daily_likes between 0 and 1000),
  reminder_days_before_expiry integer[] not null default '{3,1}'
    check (
      cardinality(reminder_days_before_expiry) between 1 and 5
      and 0 < all (reminder_days_before_expiry)
      and 30 >= all (reminder_days_before_expiry)
    ),
  updated_at                  timestamptz not null default now()
);

comment on table public.app_settings is
  'Single row of admin-set values. Not readable through the API; the server reads it with the service role.';

create trigger app_settings_set_updated_at
  before update on public.app_settings
  for each row execute function public.set_updated_at();

alter table public.app_settings enable row level security;

-- No policies at all: members and visitors can neither read nor write.
revoke all on public.app_settings from anon, authenticated;
