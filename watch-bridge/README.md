# fitnessOS Headless Telemetry Bridge (Zepp OS 3.5+ / T-Rex 3)

A tiny **UI-less background service** that syncs **Battery, HR, Sleep Score/Duration, Steps, VO₂ Max, Training Load, and Recovery Hours** from your Amazfit T-Rex 3 to Supabase every 2 hours — authenticated with a SHA-256-hashed `X-Watch-Token` (RLS stays 100% ON).

> Workouts (treks, runs, badminton) sync **automatically via Zepp → Intervals.icu (free) → `intervals-sync` Edge Function** with zero watch code.

## Build & Sideload
1. Install Zeus CLI:
   ```bash
   npm install -g @zeppos/zeus-cli
   ```
2. Install dependencies inside `watch-bridge/`:
   ```bash
   cd watch-bridge
   npm install
   ```
   *(Add a `192×192` PNG named `assets/trex-3/icon.png` before building if Zeus prompts for an app icon.)*
3. Login & preview/install via Developer Mode in the Zepp App:
   ```bash
   zeus login
   zeus preview
   ```
4. In the Zepp Phone App → **Devices → Developer Mode → Mini Programs → fitnessOS Sync → Settings**, paste:
   - **Ingest Endpoint URL** (copy from `fitnessOS → Goals & Settings → Settings & Sync`)
   - **Watch Ingest Token** (`fos_...`, generated once in `fitnessOS`)
5. Open **fitnessOS Sync** on the T-Rex 3 once and tap **Sync Now** to trigger the first sync and arm the 2-hour background alarm.

## Notes
- Per Zepp OS rules, the watch only relays when Bluetooth is connected to your phone and the Zepp app can run its Side Service.
- If BLE is temporarily disconnected, the alarm simply tries again 2 hours later without draining battery or throwing popups.
