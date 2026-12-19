# Hello Talkies Admin

React web app + Node API for reading Hello Talkies bug reports and feature requests
(Firebase project `hellotalkies-4aece`). See `PLAN.md` for the design.

## First time

1. `npm install`
2. Put the service account key at `server/service-account.json` (secret, ignored by git).
3. `web/.env.local` holds the Firebase web app config (`VITE_FIREBASE_*`).
4. In the Firebase console, turn on Email/Password and Google sign-in, and make sure
   `localhost` is under Authentication > Settings > Authorized domains.
5. Make yourself an admin: `npm run grant-admin -- you@example.com`
   (`--remove` takes it away).
6. Deploy the security rules and indexes (needed before the filters work):
   `npx firebase-tools deploy --only firestore`

## Run

`npm run dev`, then open http://localhost:5173 (use `localhost`, not `127.0.0.1`).

## Test data, without touching the real project

Three terminals:

1. `npm run emulators`
2. `npm run seed`
3. `npm run dev:emulator` (the sample admin login is in `server/scripts/seed.ts`)

## Checks

`npm test` (starts its own emulators), `npm run typecheck`, `npm run build`.
