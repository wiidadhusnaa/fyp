# Teduh web dashboard prototype

The website is for Super Admins only. Opening `/` shows the Super Admin sign-in page, and successful sign-in opens the dashboard. Public users and PPS relief staff use the mobile app and do not have web sign-in pages or workspaces.

## Run locally

1. Run `npm install`.
2. Copy `.env.example` to `.env` and fill in your Supabase project URL and publishable key (the legacy anon key also works).
3. In Supabase Dashboard → SQL Editor, run `supabase/schema.sql`.
4. Create the Super Admin account in Supabase Dashboard → Authentication → Users.
5. Promote that account’s role in SQL Editor (replace the email):

   ```sql
   update public.profiles
   set role = 'super_admin', status = 'active'
   where email = 'admin@example.com';
   ```

   New accounts get a `public_user` profile automatically. For the website, set the administrator account role to `super_admin`. Public and relief staff roles are reserved for the mobile app. Role changes must be made by a trusted project administrator.
6. Run `npm run dev` and open <http://localhost:8080/>.

## Supabase integration

- Supabase Auth handles Super Admin sign-in, sessions, and password reset on the root page.
- Postgres stores profiles and the web workflow tables. `supabase/schema.sql` creates the tables, role policies, grants, profile trigger, and Realtime publication.
- Row Level Security limits Super Admin, relief staff, and public-user access by role. The website admits only Super Admins; public and relief staff access is intended for the mobile app. The dashboard reads real operational rows (`is_dummy = false`) from Supabase and keeps older exercise rows hidden. New dashboard records are saved as real records. Rerun the schema after updates to apply the production row policies and defaults; existing rows are not deleted.
- Supabase Realtime refreshes connected dashboard views when rows change.
- Incident verification and rescue dispatch share the Super Admin Operations Control page and unified queue.
- Road-condition records are managed in the Super Admin dashboard; there is no separate JKR page or sign-in screen.
- Broadcast records can be saved and scheduled in Supabase, but push delivery and automatic scheduling are not connected. Dispatch actions save operational records but do not notify responders. The mobile report intake is not connected yet.
- The public web landing page and staff web workspace have been removed. Public reporting and relief staff workflows belong in the mobile app.
- The operations map uses MapLibre and OpenStreetMap tiles with coordinates saved on real Supabase records. Public flood readings are point-in-time imports; they are not an automatic feed. Live GPS, geocoding, and safe-route calculations are not connected.

## Public Selangor data snapshot

1. Run `supabase/flood_gauge_snapshot.sql` once to create the JPS gauge tables and JKR source metadata.
2. Run `supabase/selangor_public_data_snapshot.sql` in Supabase SQL Editor to import the Selangor-wide JPS river and rainfall observations and Selangor JKR road-hazard records.

The snapshot was retrieved on 30 Dec 2026 and contains 124 river-level stations, 247 rainfall stations, and the one Selangor road hazard returned by JKR's public active list at that time. It replaces the earlier Shah Alam subset and removes the older nationwide JKR snapshot rows. Refresh it from the official sources before using it for a later operational date. It does not provide current PPS status or private reports, dispatches, staff, stock, or broadcast data.

### Automatic public feed refresh

The JPS and JKR pages do not allow browser cross-origin requests, so automatic refresh uses the Supabase Edge Function `sync-jps` rather than putting credentials or a proxy in browser code. To turn it on, deploy the function with `npx supabase functions deploy sync-jps --project-ref qzkuaxjmgynmbwskihep`, then save the project URL and the project's default Secret API key in Supabase Vault under the names `project_url` and `secret_key`. Run `supabase/schedule_jps_sync.sql` once; it schedules a refresh every 15 minutes. Keep the secret key in Vault, never in `.env`, the browser, or source control. Verify runs under Database → Cron and Edge Functions → Logs.

## Main files

- `index.html`: Super Admin sign-in page and main website entry.
- `scripts/pages/index.js`: Supabase Auth sign-in and password reset.
- `scripts/shared/supabase.js`: browser client setup from Vite environment variables.
- `scripts/shared/operations.js`: Supabase-backed dashboard CRUD, unified incident triage and dispatch records, and Realtime updates.
- `supabase/schema.sql`: database schema, RLS policies, and Realtime setup.
- `supabase/selangor_public_data_snapshot.sql`: point-in-time Selangor-wide public JPS/JKR import.
- `supabase/functions/sync-jps/index.ts`: server-side JPS/JKR feed importer for automatic refresh.
- `supabase/schedule_jps_sync.sql`: 15-minute Supabase Cron job setup.

Only the Supabase project URL and publishable/anon key belong in `.env`; do not put a service-role key in browser code. Vite reads `.env` at startup, so restart `npm run dev` after changing it.
