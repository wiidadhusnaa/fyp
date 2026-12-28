# FYP SafeZone Web App

## Start the site

Run `npm start` in the project folder and keep the terminal open, then open
<http://localhost:8080/>. The root page is the SafeZone sign-in page.
After cloning, run `npm install` first.

## Project structure

```text
Webpage/
├── index.html, dashboard.html, map.html, ...  # Page routes kept at root
├── scripts/
│   ├── pages/                                 # JavaScript for each page
│   ├── shared/                                # Firebase, access guard, shared header
│   └── tools/                                 # Firestore test page logic
├── styles/
│   ├── pages/                                 # Page-specific CSS
│   └── shared/                                # Shared header and placeholder CSS
├── tools/                                     # Developer utilities
├── firestore.rules                            # Firestore security rules
├── vite.config.mjs                            # Multi-page development/build entries
└── package.json                               # npm scripts and dependencies
```

The HTML files stay at the project root so existing links such as `/pps.html`
and `/dashboard.html` keep working.

## Where to make changes

| Change | Files |
| --- | --- |
| Sign-in page | `index.html`, `styles/pages/index.css`, `scripts/pages/index.js` |
| Firebase setup and administrator access | `scripts/shared/firebase.js`, `scripts/shared/auth-guard.js` |
| Shared workspace header | `scripts/shared/workspace-bar.js`, `styles/shared/workspace-bar.css` |
| Dashboard | `dashboard.html`, `styles/pages/dashboard.css`, `scripts/pages/dashboard.js` |
| Live map | `map.html`, `styles/pages/map.css`, `scripts/pages/map.js` |
| Incident verification | `verification.html`, `styles/pages/verification.css`, `scripts/pages/verification.js` |
| Rescue dispatch | `dispatch.html`, `styles/pages/dispatch.css`, `scripts/pages/dispatch.js` |
| Emergency broadcasts | `broadcast.html`, `styles/pages/broadcast.css`, `scripts/pages/broadcast.js` |
| PPS and staff monitor | `pps.html`, `styles/pages/pps.css`, `scripts/pages/pps.js` |
| Analytics and reports | `analytics.html`, `scripts/pages/analytics.js` |
| Audit logs | `audit.html`, `styles/pages/audit.css`, `scripts/pages/audit.js` |
| Users and access | `users.html`, `styles/pages/users.css`, `scripts/pages/users.js` |
| Firestore test page | `firestore-test.html`, `scripts/tools/firestore-test.js` |
| Firestore security | `firestore.rules` |

Each page script imports shared Firebase/auth modules from `scripts/shared/`.
Page styles that inherit the common SafeZone layout import
`styles/pages/verification.css` from the same folder.

## Live map

The map uses MapLibre GL JS with OpenStreetMap raster tiles and needs no map API
key. OpenStreetMap attribution is shown on the map. Do not bulk download tiles
or use the public tile service for offline maps; use a suitable tile provider
for a high-traffic production deployment.

Current map records use approximate demo coordinates around Shah Alam. They are
not live GPS locations. The route overlay is a visual path preview, not
turn-by-turn directions.

`alerts.html` redirects to the Emergency Broadcast page at `broadcast.html`.
