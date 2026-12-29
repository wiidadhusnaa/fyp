# Teduh web dashboard prototype

The current project focuses on the web experience first. The front pages are `/` for public users, `/login.html` for Super Admin sign-in, `/jkr-login.html` for JKR officer sign-in, and `/staff-login.html` for relief staff. Successful sign-in opens the corresponding `/dashboard.html`, `/jkr.html`, or `/staff.html` workspace.

## Start

Run `npm install`, then `npm run dev` and open <http://localhost:8080/>.

## Current prototype behavior

- Firebase Authentication is used for staff sign-in. Super Admin routes require an active `super_admin` profile in `users/{uid}`. The JKR workspace accepts an active `jkr_officer` profile; the relief staff workspace accepts an active `relief_staff` profile. Super Admins can also open both.
- Admin prototype records use the separate `sampleOperations` Firestore namespace. They are visibly labeled as fictional and update across open dashboard views through Firestore listeners. JKR officers can only access dummy road records and append audit entries. Relief staff can access dummy centre, supply, and dispatch records.
- Incident status, dispatch status, centre and supply records can be edited in the admin workspace. Record changes create prototype audit entries.
- Broadcast records are drafts in the admin prototype. No push notification is sent, no rescue team is dispatched, and no public mobile client is connected.
- The operations map uses MapLibre and OpenStreetMap tiles to display approximate prototype coordinates. It does not provide live GPS, flood feeds, geocoding, or safe route calculations.
- Public report previews are not transmitted or stored. The public page's centre status and capacity are illustrative.

## Backend direction

The proposal names both Supabase and Firebase in different sections. This web prototype currently uses Firebase Authentication and Cloud Firestore, matching the existing project setup and the proposal's Firestore data model. Supabase is not configured. The later mobile app should use the backend decision confirmed for the project and share the agreed data model with this web dashboard.

## Main files

- `index.html`: public Teduh landing page.
- `login.html`, `scripts/pages/index.js`: administrator sign-in.
- `dashboard.html`, `map.html`, `verification.html`, `dispatch.html`, `broadcast.html`, `pps.html`, `analytics.html`, `audit.html`, `users.html`, `jkr.html`, `staff.html`: web dashboard routes.
- `scripts/shared/operations.js`: shared admin workflows and Firestore prototype data access.
- `styles/shared/operations.css`: shared responsive dashboard styles.
- `scripts/shared/firebase.js`: Firebase configuration.
- `firestore.rules`: access rules for user profiles, connection checks, and the isolated sample namespace.

To enable role sign-in, create authenticated Firebase users and set `users/{uid}` to `{ role: "jkr_officer", status: "active" }` for JKR or `{ role: "relief_staff", status: "active" }` for relief staff, using a trusted admin workflow. Super Admin users need `{ role: "super_admin", status: "active" }`. Public users currently use the no-login public landing page; public account registration and report submission are not connected. Deploy the updated `firestore.rules` to Firebase before using Firestore prototype records. The mobile app is intentionally outside the current implementation scope.
