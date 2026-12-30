-- Publicly documented PPS activations near Shah Alam.
-- These are historical venue references, not a live PPS directory. The cited
-- NADMA report confirms they were opened on 11 Apr 2025; no current status,
-- occupancy, capacity, or coordinates are asserted here.
-- Safe to run directly in Supabase SQL Editor; existing rows are not replaced.

alter table public.relief_centres add column if not exists source_name text;
alter table public.relief_centres add column if not exists source_url text;
alter table public.relief_centres add column if not exists source_checked_at timestamptz;

insert into public.relief_centres
  (title, status, location, occupancy, capacity, source_name, source_url, source_checked_at, is_dummy)
select source.title, 'Historical activation (11 Apr 2025) · current status unverified',
       source.location, 0, 0, 'NADMA', source.url, '2026-12-30 00:00:00+08', false
from (values
  ('Dewan Kenanga MBSA Seksyen 28', 'Seksyen 28, Shah Alam, Petaling, Selangor'),
  ('SK Seksyen 16 Shah Alam', 'Seksyen 16, Shah Alam, Petaling, Selangor'),
  ('Dewan Camelia Putra Heights', 'Putra Heights, Petaling, Selangor'),
  ('SK Sungai Binjai', 'Klang, Selangor'),
  ('Dewan Azalea Taman Seri Muda', 'Taman Seri Muda, Shah Alam, Klang, Selangor'),
  ('Dewan Bunga Bakawali Seksyen 35', 'Seksyen 35, Shah Alam, Klang, Selangor')
) as source(title, location)
cross join (select 'https://www.nadma.gov.my/bi/media-en/news/3803-banjir-6-pps-dibuka-1-000-mangsa-di-petaling-klang'::text as url) as article
where not exists (
  select 1 from public.relief_centres existing
  where lower(existing.title) = lower(source.title)
    and lower(existing.location) = lower(source.location)
    and not existing.is_dummy
);
