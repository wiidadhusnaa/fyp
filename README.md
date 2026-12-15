# FYP SafeZone Web App

## Start the site

Run `npm start` in the project folder, then open <http://localhost:8080>.

## Where to make changes

| If you need to change… | Edit… |
| --- | --- |
| Sign-in page content | `index.html` |
| Sign-in behavior and Firebase Authentication | `scripts/login.js` |
| Shared Firebase setup for Auth and Firestore | `scripts/firebase.js` |
| Dashboard layout and behavior | `dashboard.html`, `styles/dashboard.css`, `scripts/dashboard.js` |
| Map layout and behavior | `map.html`, `styles/map.css`, `scripts/map.js` |
| Dispatch page | `dispatch.html`, `styles/dispatch.css`, `scripts/dispatch.js` |
| Verification page | `verification.html`, `styles/verification.css`, `scripts/verification.js` |
| Shared placeholder and Firestore test styling | `styles/module-placeholder.css` |
| Firestore access rules | `firestore.rules` |

## Folder guide

- HTML pages are in the project root so Vite can serve each page directly.
- `styles/` contains the page stylesheets.
- `scripts/` contains page behavior, Firebase setup, and authentication guards.
- `tools/legacy-server.js` is the old basic static server. Use `npm start` instead; Vite is needed to resolve Firebase package imports.

The pages `alerts.html`, `broadcast.html`, `pps.html`, `analytics.html`, `audit.html`, and `users.html` are currently placeholders.
