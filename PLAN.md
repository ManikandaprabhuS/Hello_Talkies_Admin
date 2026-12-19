# Hello Talkies Admin Dashboard — Plan

Status: built (2026-12-17). Changed since the plan: the app now sends reports itself.
It writes straight to Firestore with an anonymous sign-in, and the rules allow only
adding a valid new report (no reading, changing or deleting). See `firestore.rules`.
Firebase project: `hellotalkies-4aece`. Folder: `E:\Hello Talkies Admin`.

## 1. What we are building (this round)

- A login page (Email/password and "Sign in with Google").
- After login, only approved admins get in. Anyone else sees "You are not an admin" and is signed out.
- Two lists: **Bug Reports** and **Feature Requests**, newest first, with a category filter, a text search on title/reference, and a detail view for one item (all fields, device details, contact name/email).
- Read-only for now. Changing status and writing admin notes is the next round (the schema already has the fields).
- The Flutter app is **not** changed in this round. It still saves feedback on the phone. The schema below matches its JSON so it can send later.

## 2. Architecture

```
Browser (React, Vite)                 Node.js API (Express)               Firebase
  Login: Firebase Auth JS SDK  --ID token-->  verifies token + admin claim  --Admin SDK-->  Firestore
  Lists: fetch /api/...        <--JSON------  reads Firestore                               Auth
```

- **React never reads Firestore directly.** It only uses Firebase Auth to sign in, then calls the Node API with the user's ID token.
- **Node API** uses the Firebase Admin SDK. Every request: `verifyIdToken(token, checkRevoked=true)` and require the custom claim `admin: true`.
- **Firestore security rules deny all client access.** Only the Admin SDK (our server) can read or write. This is the safest setup and needs no complex rules.
- **Who is admin:** a custom claim `admin: true`, set by a small script (`npm run grant-admin -- someone@gmail.com`). No admin list in the browser code.
- **Running it:** this round runs on your laptop (`npm run dev` starts both). Web on http://localhost:5173, API on http://localhost:4000 (Vite proxies `/api`). Putting it online is a later step (see section 8).

## 3. Folder layout

```
E:\Hello Talkies Admin\
  PLAN.md
  README.md                 how to run, how to add an admin
  package.json              root scripts: dev, test (npm workspaces)
  firebase.json, .firebaserc  project = hellotalkies-4aece, emulators config
  firestore.rules           deny all client reads/writes
  firestore.indexes.json
  .gitignore                ignores .env*, service-account*.json, node_modules
  web/                      React + TypeScript + Vite
    src/firebase.ts         initializeApp(config from .env.local), getAuth
    src/auth/               AuthProvider, RequireAdmin route guard
    src/pages/LoginPage.tsx           email/password form + Google button + "forgot password"
    src/pages/BugReportsPage.tsx
    src/pages/FeatureRequestsPage.tsx
    src/pages/FeedbackDetailPage.tsx
    src/pages/NotAdminPage.tsx
    src/api.ts              fetch wrapper that attaches the ID token
    .env.local              VITE_FIREBASE_* web config (not secret, but kept out of git)
  server/                   Node 24 + Express + TypeScript + firebase-admin
    src/index.ts            app, CORS (localhost only), helmet, JSON errors
    src/auth.ts             requireAdmin middleware
    src/routes/feedback.ts  list + detail endpoints
    src/schema.ts           field names, categories, statuses (shared constants)
    scripts/grant-admin.ts  set/remove admin claim by email
    scripts/seed.ts         writes sample bug reports/feature requests (emulator by default)
    .env                    GOOGLE_APPLICATION_CREDENTIALS path (not in git)
```

Libraries: react, react-router, firebase (web SDK), vite; express, firebase-admin, helmet, cors, zod (validate query params). Tests: vitest + testing-library (web), vitest + supertest against the Firebase Auth/Firestore emulators (server). Emulators need Java, which you already have (JDK 17).

## 4. API

All routes need `Authorization: Bearer <Firebase ID token>` from an admin.

| Method | Path | Returns |
|---|---|---|
| GET | `/api/me` | `{ uid, email, admin: true }` (used after login) |
| GET | `/api/bug-reports?category=&status=&q=&limit=25&cursor=` | page of bug reports, newest first, plus `nextCursor` |
| GET | `/api/bug-reports/:id` | one bug report |
| GET | `/api/feature-requests?...` | same, for feature requests |
| GET | `/api/feature-requests/:id` | one feature request |

Errors: 401 (no/expired token), 403 (not admin), 404, 400 (bad query). Later round adds `PATCH /:id` for status and notes, and a public `POST /api/feedback` for the app.

## 5. Firestore schema

Two collections, so each list is a simple query with no composite index:

- `bug_reports/{client_id}`
- `feature_requests/{client_id}`

The document id is the app's `client_id` (UUID). If the app sends the same report twice, it overwrites the same document instead of making a duplicate.

Fields copied from the app's `FeedbackSubmission.toJson()` (same snake_case names):

| Field | Type | Notes |
|---|---|---|
| `schema_version` | number | 1 today |
| `client_id` | string | same as doc id |
| `reference` | string | `BUG-7K3Q9F` or `IDEA-4M8T2C`, shown to the creator |
| `kind` | string | `bug` or `feature` |
| `category` | string | bug: `recording, camera, audio, videoSaving, playback, subtitles, uiPerformance, other`; feature: `recording, camera, teleprompter, subtitles, videoEditing, exportSharing, other` |
| `title` | string | 5 to 80 chars |
| `description` | string | 10 to 2000 chars |
| `contact_name` | string | 2 to 60 chars |
| `contact_email` | string | up to 120 chars |
| `steps_to_reproduce` | string or null | bugs, up to 2000 |
| `expected_behaviour` | string or null | bugs, up to 1000 |
| `actual_behaviour` | string or null | bugs, up to 1000 |
| `how_it_helps` | string or null | features, up to 1000 |
| `diagnostics` | map or null | `app_version, build_number, android_version, sdk_int, manufacturer, model, screen, locale` |
| `created_at` | timestamp | when the creator submitted (from the app, ISO string converted to Timestamp) |

Not stored (phone-only): `delivery_state`, `server_reference`, `sent_at`, `last_error`.

Server-only fields (added by the backend, never sent by the app):

| Field | Type | Notes |
|---|---|---|
| `received_at` | timestamp | server time when it arrived |
| `status` | string | bugs: `new, investigating, fixed, wont_fix, duplicate`; features: `new, planned, in_progress, done, declined`. Starts as `new` |
| `admin_notes` | string or null | next round |
| `resolved_at` | timestamp or null | set when status becomes a final one; used for the 12-month retention cleanup |
| `updated_at`, `updated_by` | timestamp, string | who last changed it |

Index: lists sort by `created_at desc` and filter by `category` or `status`, so `firestore.indexes.json` will hold two small composite indexes per collection (`category + created_at`, `status + created_at`).

Privacy: contact name and email are personal data. Only admins see them; rules block everyone else; retention follows your 12-month decision.

## 6. Build steps (the coding phase, on Sonnet)

1. Scaffold: git init, npm workspaces, Vite React TS app, Express TS server, `.gitignore`, README.
2. Firebase wiring: `.firebaserc`, `firebase.json` (Auth + Firestore emulators), `firestore.rules` (deny all), indexes. Register the web app in `hellotalkies-4aece` with the Firebase CLI and write its config into `web/.env.local`.
3. Server: Admin SDK init, `requireAdmin` middleware, list/detail routes with pagination and filters, `grant-admin` and `seed` scripts.
4. Web: AuthProvider, Login page (email/password, Google popup, password reset email), route guard, Not-admin page, two list pages with filter/search, detail page, sign-out.
5. Tests: server routes against emulators (401/403/200, filters, paging); web login and guard behaviour. Run everything on the emulators with seed data.
6. Real project check (after your OK): deploy only `firestore.rules` and indexes, grant your admin account, sign in for real.

## 7. What you (Mani) need to do

Things only you can do (they need your Google account or a console click):

1. **Firebase CLI login.** In PowerShell run `npx firebase-tools@latest login` and sign in with the Google account that owns `hellotalkies-4aece`. (Node 24 and npm are already installed; the CLI is not logged in yet.)
2. **Enable sign-in methods.** Firebase console > Authentication > Get started (if not done) > Sign-in method: turn on **Email/Password** and **Google** (pick your support email for Google).
3. **Create the Firestore database** if it does not exist yet: Firestore Database > Create database > **Production mode**. Pick the location carefully, it cannot be changed later. If most users are in India, choose `asia-south1 (Mumbai)`.
4. **Choose the admin accounts.** Tell me which emails are admins (for example your Gmail). For Email/password admins, create the user in Authentication > Users > Add user (you set the password; I never type it).
5. **Service account key for the Node server.** Project settings > Service accounts > Generate new private key. Save it as `E:\Hello Talkies Admin\server\service-account.json`. It is a secret: never share it or commit it (the `.gitignore` will block it).
6. **Billing:** nothing is needed for this round. Auth and Firestore work on the free Spark plan and the server runs on your laptop. Billing (Blaze) only comes in when we put the Node backend online on Cloud Functions/Cloud Run.
7. **Approve before real changes.** I will ask before: registering the web app (you already asked for it, so I'll do it right after login and tell you), deploying Firestore rules/indexes, writing seed data to the real database (default is the emulator only).

## 8. Later rounds (not in this build)

- Status changes and admin notes in the dashboard.
- Public `POST /api/feedback` endpoint for the Flutter app (validates with the same limits, uses `client_id` as doc id, rate-limited, App Check), and the app's `HttpsFeedbackSubmitter`.
- Putting it online: web on Firebase Hosting (free), Node API on Cloud Functions 2nd gen or Cloud Run (needs Blaze billing, low cost at this volume).
- Retention job: delete or anonymise items 12 months after `resolved_at`.
- Privacy policy update in the app once feedback is actually sent to a server.
