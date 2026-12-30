-- Creates the public JPS gauge tables and source metadata used by the Selangor-wide snapshot.
-- Run supabase/selangor_public_data_snapshot.sql after this setup file to import data.

create table if not exists public.flood_gauges (
  station_key text primary key,
  title text not null,
  district text not null,
  river_basin text not null default '',
  level_m numeric not null,
  normal_m numeric,
  alert_m numeric,
  warning_m numeric,
  danger_m numeric,
  observed_at timestamptz not null,
  source_url text not null,
  is_dummy boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.flood_gauges enable row level security;
drop policy if exists "super admin manages flood_gauges" on public.flood_gauges;
create policy "super admin manages flood_gauges" on public.flood_gauges for all to authenticated
  using (public.current_app_role() = 'super_admin')
  with check (public.current_app_role() = 'super_admin');
grant select, insert, update, delete on public.flood_gauges to authenticated;

create table if not exists public.rain_gauges (
  station_key text primary key,
  title text not null,
  district text not null,
  rainfall_today_mm numeric not null,
  rainfall_last_hour_mm numeric not null,
  station_status text not null default '',
  observed_at timestamptz not null,
  source_url text not null,
  is_dummy boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Existing projects may already have this table from an earlier setup that
-- did not include the audit timestamps. Add them without replacing data.
alter table public.flood_gauges add column if not exists created_at timestamptz not null default now();
alter table public.flood_gauges add column if not exists updated_at timestamptz not null default now();
alter table public.rain_gauges add column if not exists created_at timestamptz not null default now();
alter table public.rain_gauges add column if not exists updated_at timestamptz not null default now();
alter table public.rain_gauges enable row level security;
drop policy if exists "super admin manages rain_gauges" on public.rain_gauges;
create policy "super admin manages rain_gauges" on public.rain_gauges for all to authenticated
  using (public.current_app_role() = 'super_admin')
  with check (public.current_app_role() = 'super_admin');
grant select, insert, update, delete on public.rain_gauges to authenticated;

alter table public.road_conditions add column if not exists source_name text;
alter table public.road_conditions add column if not exists source_url text;
alter table public.road_conditions add column if not exists source_record_id text;
alter table public.road_conditions add column if not exists source_observed_at timestamptz;
create unique index if not exists road_conditions_source_record_id_uq on public.road_conditions(source_record_id) where source_record_id is not null;

-- Data import is kept in supabase/selangor_public_data_snapshot.sql so the geographic scope stays statewide.

notify pgrst, 'reload schema';
