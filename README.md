# fitnessOS V2 — Personal Hybrid Athlete PWA

A single-user, phone-first Progressive Web App (Android & iOS) built for real-life hybrid training: **3–4×/week strength training**, **badminton**, **monthly trekking (with `.GPX` import)**, **customizable goals**, and **body recomposition tracking**.

## Key Features

- **Overview:** Readiness score out of 100 worked out from sleep, resting pulse, heart variability and training, with a daily suggestion, target rings, 7/30/90-day trends, weeks on target, week and month recaps, and a quick log drawer. Dark and light themes.
- **Workouts:** 2-tap live gym logger with previous-session prefill, progressive-overload hints, warmup/working set toggle, background-safe rest timer, `localStorage` draft recovery, inline barbell plate calculator, customizable splits, and Epley 1RM progression charts.
- **Progress:** Unified multi-sport log (Gym, Badminton, Trekking, Running, and custom activity types), client-side `.GPX` route & elevation importer, Body Composition trends + segmental breakdown, and 8-week consistency analytics.
- **Goals:** Full CRUD custom goals engine (weekly/monthly frequency, distance, elevation, body-comp higher/lower targets, lift 1RM targets).
- **Settings:** Weight log, personal details, watch connection, install steps, JSON backup and Supabase Email/Password Auth.

## Setup

1. **Supabase Schema:** Run every file in [`src/data/migrations/`](src/data/migrations) in order (`001` to `006`) in the Supabase SQL Editor. `001` drops the old V1 tables and creates normalized tables with **Row Level Security enabled** on every table and scoped to `auth.uid()`.
2. **Environment Variables:** Copy `.env.example` to `.env.local` (and set the same keys in Vercel):
   ```bash
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-public-key
   ```
3. **Run Locally:**
   ```bash
   npm install
   npm run dev
   ```
4. **Tests & Build:**
   ```bash
   node --test test/*.test.mjs
   npm run lint
   npm run build
   ```

## Optional: typed questions for the AI coach

The coach's ready-made questions and the week/month recap run on the device and need no key. To also type your own questions:

1. Create a Gemini API key in Google AI Studio. Turn billing on: on the free tier Google may use the text to improve its products and people may read it.
2. In Supabase → Edge Functions → Secrets, add `GEMINI_API_KEY` and `COACH_OWNER_EMAIL` (your sign-in email, the only account allowed to use the key). `GEMINI_MODEL` is optional.
3. Deploy with `supabase functions deploy coach --no-verify-jwt`. The function checks the signed-in user itself.

Name, email, workout titles, notes and routes are never added to the numbers that are sent.

## Fitbit and Pixel Watch (Google Health API)

Until these steps are done, the app shows Fitbit as "Not possible yet".

1. In the [Google Cloud console](https://console.cloud.google.com/), create a project and enable the **Google Health API**.
2. Under **Google Auth Platform**, set up the consent screen: name `fitnessOS`, user type **External**. Under **Data Access**, add `googlehealth.activity_and_fitness.readonly`, `googlehealth.health_metrics_and_measurements.readonly` and `googlehealth.sleep.readonly`.
3. Under **Clients**, create a **Web application** client with the redirect address `https://fitness-level.vercel.app/` (with the slash at the end).
4. Under **Audience**, add each person's personal Google account as a test user. While the status is "Testing", Google asks everyone to connect again every 7 days; "In production" does not. Up to 100 people can use it without Google's paid review.
5. In Supabase, run `src/data/migrations/007_fitbit.sql` in the SQL Editor.
6. In Supabase → Edge Functions → Secrets, add `GOOGLE_HEALTH_CLIENT_ID` and `GOOGLE_HEALTH_CLIENT_SECRET`. Never put the secret in the app or in Git.
7. Deploy the function `fitbit-sync` with both files, `index.ts` and `core.ts`, and keep the legacy JWT check off. The function checks the user itself.

## 3D exercise demos

Workouts → 3D guide shows each exercise with correct and wrong form. The "How to" button on an exercise opens the same view.

The player in `src/lib/demo3d/` and the files in `public/demo3d/` come from [talktofit-3d-exercises](https://github.com/cihataykas/talktofit-3d-exercises) (MIT). Only the exercises listed in `src/lib/demos.js` are copied. To add one, copy its two clips from that project's `data/clips/`, any new rig or equipment they name, and its entry in `catalog.json`. Add a fix for any new mistake in `src/lib/formTips.js`.

## Deleting an account and privacy

Settings → Account → Delete my account needs the function `delete-account`: deploy both files, `index.ts` and `core.ts`, and keep the legacy JWT check off. It removes only the account that is signed in. The privacy page is `public/privacy.html`; change its "Questions" line if people should write to a set address.

## Reminders

Settings → Reminders sends at most one message a day to each device that turned it on: rest after a hard day, a nudge after three quiet days, what is left of the week, or a cheer when the gym target is reached. Nothing is sent after exercise that day. On iPhone the app has to be on the Home Screen.

To set it up:

1. Run `src/data/migrations/008_push.sql` in the Supabase SQL Editor.
2. Make a key pair with `npx web-push generate-vapid-keys`, and any long random text for the schedule.
3. In Edge Functions → Secrets add `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `CRON_SECRET` (the random text). Never put these in Git.
4. Deploy the function `send-reminders` with `index.ts`, `core.ts` and `hard.ts`, and keep the legacy JWT check off.
5. In Project Settings → Vault add `project_url` (the project address) and `reminder_cron_secret` (the same random text).
6. Run `src/data/migrations/009_reminder_schedule.sql`.

## Password reset

In Supabase → Authentication → URL Configuration, the site URL must be the live address, and `https://fitness-level.vercel.app/?reset=1` must be an allowed redirect.

## Amazfit T-Rex 3 Sync Architecture (100% Free)

- **Primary automated sync (zero watch code):** Zepp App → **Intervals.icu** (free tier, official Zepp 3rd-party link) → `intervals-sync` Supabase Edge Function pulls both completed workouts (hikes, badminton, runs) **and** daily wellness (Sleep, HRV, RHR, Steps, CTL/ATL) using your free personal API key from `intervals.icu → Settings → Developer Settings`.
- **Route tracks:** Import `.GPX` files right in **Log Activity** whenever you want a route preview SVG for a trek or run.
- **Optional headless watch telemetry (`watch-bridge/`):** Per Zepp OS docs (`https://docs.zepp.com/docs/intro/`), watch apps relay via BLE to the phone Side Service (`fetch()`). The tiny UI-less service in `watch-bridge/` pushes Battery, VO₂ Max, Training Load & Recovery Hours to `watch_telemetry` via `watch-telemetry-ingest` (`X-Watch-Token`).
