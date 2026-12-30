-- Teduh Supabase schema. Run in the Supabase SQL Editor.
-- Real operational rows use is_dummy = false. Existing exercise rows stay isolated.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '', display_name text not null default '',
  role text not null default 'public_user' check (role in ('public_user','relief_staff','super_admin','jkr_officer')),
  status text not null default 'active' check (status in ('active','disabled')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create or replace function public.create_profile_for_auth_user()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into public.profiles(id,email,display_name,role,status)
  values(new.id,coalesce(new.email,''),coalesce(new.raw_user_meta_data->>'display_name',''),'public_user','active')
  on conflict(id) do nothing;
  return new;
end; $$;
drop trigger if exists teduh_create_profile on auth.users;
create trigger teduh_create_profile after insert on auth.users for each row execute function public.create_profile_for_auth_user();
create or replace function public.current_app_role()
returns text language sql stable security definer set search_path=public as $$
  select role from public.profiles where id=(select auth.uid()) and status='active' limit 1;
$$;
revoke all on function public.current_app_role() from public;
grant execute on function public.current_app_role() to authenticated;

create table if not exists public.reports (
 id uuid primary key default gen_random_uuid(), reporter_id uuid references public.profiles(id) on delete set null,
 title text not null, report_type text not null default 'Flood hazard', status text not null default 'Needs review',
 priority text not null default 'Moderate', location text not null default '', people integer not null default 0 check(people>=0),
 description text not null default '', lat double precision, lng double precision, is_dummy boolean not null default false,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.relief_centres (
 id uuid primary key default gen_random_uuid(), title text not null, status text not null default 'Open',
 location text not null default '', occupancy integer not null default 0 check(occupancy>=0), capacity integer not null default 0 check(capacity>=0),
 source_name text, source_url text, source_checked_at timestamptz,
 lat double precision, lng double precision, is_dummy boolean not null default false,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table public.relief_centres add column if not exists source_name text;
alter table public.relief_centres add column if not exists source_url text;
alter table public.relief_centres add column if not exists source_checked_at timestamptz;
create table if not exists public.inventories (
 id uuid primary key default gen_random_uuid(), centre_id uuid references public.relief_centres(id) on delete set null,
 title text not null, status text not null default 'Available', location text not null default '', quantity integer not null default 0 check(quantity>=0),
 description text not null default '', is_dummy boolean not null default false,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.dispatch_tasks (
 id uuid primary key default gen_random_uuid(), report_id uuid references public.reports(id) on delete set null,
 assigned_staff_id uuid references public.profiles(id) on delete set null, title text not null,
 status text not null default 'Awaiting assignment', priority text not null default 'Moderate', location text not null default '',
 team text not null default '', description text not null default '', is_dummy boolean not null default false,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.alerts (
 id uuid primary key default gen_random_uuid(), title text not null, status text not null default 'Draft',
 priority text not null default 'Information', location text not null default '', message text not null default '',
 category text not null default 'General', audience text not null default 'Public + PPS staff', channel text not null default 'In-app preview',
 publish_at timestamptz, valid_for_hours integer not null default 6,
 related_report_id uuid references public.reports(id) on delete set null,
 relief_centre_id uuid references public.relief_centres(id) on delete set null,
 created_by uuid references public.profiles(id) on delete set null, is_dummy boolean not null default false,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table public.alerts add column if not exists category text not null default 'General';
alter table public.alerts add column if not exists audience text not null default 'Public + PPS staff';
alter table public.alerts add column if not exists channel text not null default 'In-app preview';
alter table public.alerts add column if not exists publish_at timestamptz;
alter table public.alerts add column if not exists valid_for_hours integer not null default 6;
alter table public.alerts add column if not exists related_report_id uuid references public.reports(id) on delete set null;
alter table public.alerts add column if not exists relief_centre_id uuid references public.relief_centres(id) on delete set null;
create table if not exists public.staff_directory (
 id uuid primary key default gen_random_uuid(), title text not null, status text not null default 'Available',
 location text not null default '', team text not null default '', phone text not null default '', is_dummy boolean not null default false,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.user_directory (
 id uuid primary key default gen_random_uuid(), title text not null, status text not null default 'Active',
 location text not null default '', description text not null default '', is_dummy boolean not null default false,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.road_conditions (
 id uuid primary key default gen_random_uuid(), title text not null, status text not null default 'Open',
 priority text not null default 'Low', location text not null default '', description text not null default '',
 lat double precision, lng double precision, updated_by uuid references public.profiles(id) on delete set null,
 source_name text, source_url text, source_record_id text, source_observed_at timestamptz,
 is_dummy boolean not null default false, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table public.road_conditions add column if not exists source_name text;
alter table public.road_conditions add column if not exists source_url text;
alter table public.road_conditions add column if not exists source_record_id text;
alter table public.road_conditions add column if not exists source_observed_at timestamptz;
create unique index if not exists road_conditions_source_record_id_uq on public.road_conditions(source_record_id) where source_record_id is not null;
create table if not exists public.flood_gauges (
 station_key text primary key, title text not null, district text not null, river_basin text not null default '',
 level_m numeric not null, normal_m numeric, alert_m numeric, warning_m numeric, danger_m numeric,
 observed_at timestamptz not null, source_url text not null, is_dummy boolean not null default false,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.rain_gauges (
 station_key text primary key, title text not null, district text not null,
 rainfall_today_mm numeric not null, rainfall_last_hour_mm numeric not null,
 station_status text not null default '', observed_at timestamptz not null, source_url text not null,
 is_dummy boolean not null default false, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.audit_logs (
 id uuid primary key default gen_random_uuid(), kind text not null default 'audit', title text not null,
 status text not null default 'Recorded', location text not null default '', description text not null default '',
 actor_id uuid references public.profiles(id) on delete set null, is_dummy boolean not null default false,
 created_at timestamptz not null default now()
);

-- RLS and Super Admin policies.
do $$ declare t text; begin
  foreach t in array array['profiles','reports','relief_centres','inventories','dispatch_tasks','alerts','staff_directory','user_directory','road_conditions','flood_gauges','rain_gauges','audit_logs'] loop
    execute format('alter table public.%I enable row level security',t);
  end loop;
  foreach t in array array['reports','relief_centres','inventories','dispatch_tasks','alerts','staff_directory','user_directory','road_conditions','flood_gauges','rain_gauges','audit_logs'] loop
    execute format('drop policy if exists "super admin manages %1$s" on public.%1$I',t);
    execute format('create policy "super admin manages %1$s" on public.%1$I for all to authenticated using (public.current_app_role() = ''super_admin'') with check (public.current_app_role() = ''super_admin'')',t);
  end loop;
end $$;

alter table public.reports alter column is_dummy set default false;
alter table public.relief_centres alter column is_dummy set default false;
alter table public.inventories alter column is_dummy set default false;
alter table public.dispatch_tasks alter column is_dummy set default false;
alter table public.alerts alter column is_dummy set default false;
alter table public.staff_directory alter column is_dummy set default false;
alter table public.user_directory alter column is_dummy set default false;
alter table public.road_conditions alter column is_dummy set default false;
alter table public.flood_gauges alter column is_dummy set default false;
alter table public.rain_gauges alter column is_dummy set default false;
alter table public.audit_logs alter column is_dummy set default false;

-- RLS policies remain the access boundary; these grants let the authenticated
-- browser client reach the tables and rely on those policies for each row.
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
drop policy if exists "profile self or admin read" on public.profiles;
create policy "profile self or admin read" on public.profiles for select to authenticated
using(id=(select auth.uid()) or public.current_app_role()='super_admin');
drop policy if exists "profile admin manage" on public.profiles;
create policy "profile admin manage" on public.profiles for all to authenticated
using(public.current_app_role()='super_admin') with check(public.current_app_role()='super_admin');

-- Public users submit/read only their own real reports.
drop policy if exists "public reads own dummy reports" on public.reports;
drop policy if exists "public reads own reports" on public.reports;
create policy "public reads own reports" on public.reports for select to authenticated
using(public.current_app_role()='public_user' and reporter_id=(select auth.uid()) and not is_dummy);
drop policy if exists "public creates own dummy reports" on public.reports;
drop policy if exists "public creates own reports" on public.reports;
create policy "public creates own reports" on public.reports for insert to authenticated
with check(public.current_app_role()='public_user' and reporter_id=(select auth.uid()) and not is_dummy);

-- Relief staff manage real shelter, inventory, and dispatch rows.
drop policy if exists "relief staff manages dummy centres" on public.relief_centres;
drop policy if exists "relief staff manages centres" on public.relief_centres;
create policy "relief staff manages centres" on public.relief_centres for all to authenticated
using(public.current_app_role()='relief_staff' and not is_dummy) with check(public.current_app_role()='relief_staff' and not is_dummy);
drop policy if exists "relief staff manages dummy inventory" on public.inventories;
drop policy if exists "relief staff manages inventory" on public.inventories;
create policy "relief staff manages inventory" on public.inventories for all to authenticated
using(public.current_app_role()='relief_staff' and not is_dummy) with check(public.current_app_role()='relief_staff' and not is_dummy);
drop policy if exists "relief staff manages dummy dispatch" on public.dispatch_tasks;
drop policy if exists "relief staff manages dispatch" on public.dispatch_tasks;
create policy "relief staff manages dispatch" on public.dispatch_tasks for all to authenticated
using(public.current_app_role()='relief_staff' and not is_dummy) with check(public.current_app_role()='relief_staff' and not is_dummy);

-- Remove the earlier standalone JKR workspace policy if this schema is rerun.
drop policy if exists "jkr manages dummy roads" on public.road_conditions;

-- Authenticated public users can browse real centre and road records.
drop policy if exists "public reads dummy centres" on public.relief_centres;
drop policy if exists "public reads centres" on public.relief_centres;
create policy "public reads centres" on public.relief_centres for select to authenticated
using(public.current_app_role()='public_user' and not is_dummy);
drop policy if exists "public reads dummy roads" on public.road_conditions;
drop policy if exists "public reads roads" on public.road_conditions;
create policy "public reads roads" on public.road_conditions for select to authenticated
using(public.current_app_role()='public_user' and not is_dummy);

-- Relief staff can append real audit events.
drop policy if exists "staff append dummy audit" on public.audit_logs;
drop policy if exists "staff append audit" on public.audit_logs;
create policy "staff append audit" on public.audit_logs for insert to authenticated
with check(public.current_app_role()='relief_staff' and actor_id=(select auth.uid()) and not is_dummy);

-- Mobile roles can read only currently published real alerts.
drop policy if exists "mobile users read published alerts" on public.alerts;
create policy "mobile users read published alerts" on public.alerts for select to authenticated
using(
  public.current_app_role() in ('public_user','relief_staff') and not is_dummy
  and status='Published'
  and (publish_at is null or publish_at <= now())
  and created_at + make_interval(hours => valid_for_hours) >= now()
);

-- Realtime table publication used by the web admin.
do $$ declare t text; begin
 foreach t in array array['reports','relief_centres','inventories','dispatch_tasks','alerts','staff_directory','user_directory','road_conditions','flood_gauges','rain_gauges','audit_logs','profiles'] loop
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then
   execute format('alter publication supabase_realtime add table public.%I',t);
  end if;
 end loop;
end $$;
