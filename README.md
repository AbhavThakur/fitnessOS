# fitnessOS V2 — Personal Hybrid Athlete PWA

A single-user, phone-first Progressive Web App (Android & iOS) built for real-life hybrid training: **3–4×/week strength training**, **badminton**, **monthly trekking (with `.GPX` import)**, **customizable goals**, and **body recomposition tracking**.

## Key Features

- **Today:** Real calendar-week (Mon–Sun) & monthly goal rings, smart next-workout rotation, unified 7-day activity strip (no punishing daily streaks), BodyAnalyse recomp snapshot, and live DB connection indicator.
- **Train:** 2-tap live gym logger with previous-session prefill, progressive-overload hints, warmup/working set toggle, background-safe rest timer, `localStorage` draft recovery, inline barbell plate calculator, customizable splits, and Epley 1RM progression charts.
- **Progress:** Unified multi-sport log (Gym, Badminton, Trekking, Running, and custom activity types), client-side `.GPX` route & elevation importer, Body Composition trends + segmental breakdown, and 8-week consistency analytics.
- **Goals & Settings:** Full CRUD custom goals engine (weekly/monthly frequency, distance, elevation, body-comp higher/lower targets, lift 1RM targets), Supabase Email/Password Auth, JSON backup export, and Android/iOS PWA install support.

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

## Amazfit T-Rex 3 Sync Architecture (100% Free)

- **Primary automated sync (zero watch code):** Zepp App → **Intervals.icu** (free tier, official Zepp 3rd-party link) → `intervals-sync` Supabase Edge Function pulls both completed workouts (hikes, badminton, runs) **and** daily wellness (Sleep, HRV, RHR, Steps, CTL/ATL) using your free personal API key from `intervals.icu → Settings → Developer Settings`.
- **Route tracks:** Import `.GPX` files right in **Log Activity** whenever you want a route preview SVG for a trek or run.
- **Optional headless watch telemetry (`watch-bridge/`):** Per Zepp OS docs (`https://docs.zepp.com/docs/intro/`), watch apps relay via BLE to the phone Side Service (`fetch()`). The tiny UI-less service in `watch-bridge/` pushes Battery, VO₂ Max, Training Load & Recovery Hours to `watch_telemetry` via `watch-telemetry-ingest` (`X-Watch-Token`).
