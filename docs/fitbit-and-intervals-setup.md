# Fitbit keys and Intervals.icu sign-in

## Is this needed for Fitbit data?

| What you want                                         | What is needed                                                                                       |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Fitbit connected directly to fitnessOS                | Google keys (part A)                                                                                 |
| Intervals.icu registration for Fitbit                 | Not needed                                                                                           |
| Fitbit without Google keys (Android only, not tested) | Health Sync app copies Fitbit data to Intervals.icu, then paste the Intervals.icu API key in the app |

## A. Google keys for Fitbit

Already done: database migration 007 and the `fitbit-sync` function are live.

1. On the Fitbit owner's phone, install **Google Health** (the new Fitbit app), sign in with a personal Google account (not work or school) and check that the watch data shows there.
2. Open <https://console.cloud.google.com/> with your personal Google account. Use the project picker at the top, then **New project**, name it `fitnessOS` and select it.
3. Go to **APIs & Services > Library**, search **Google Health API**, open it and click **Enable**.
4. Go to **Google Auth Platform > Branding > Get started**. App name `fitnessOS`, your email as support and contact email, audience **External**.
5. Go to **Data Access > Add or remove scopes**, search `Google Health API`, tick these three, click **Update**, then **Save**:
   - `https://www.googleapis.com/auth/googlehealth.activity_and_fitness.readonly`
   - `https://www.googleapis.com/auth/googlehealth.health_metrics_and_measurements.readonly`
   - `https://www.googleapis.com/auth/googlehealth.sleep.readonly`
6. Go to **Clients > Create client**. Type **Web application**, name `fitnessOS web`. Under **Authorized redirect URIs** add `https://fitness-level.vercel.app/` (keep the last slash). Click **Create**.
7. Copy the **Client ID** and **Client secret** immediately. Keep them private: never put them in the code, Git or a chat.
8. Go to **Audience**. Under **Test users**, add each person's personal Google account. Then click **Publish app** so people do not have to reconnect every 7 days. If Google asks for links:
   - Home page: `https://fitness-level.vercel.app/`
   - Privacy policy: `https://fitness-level.vercel.app/privacy.html`

   Do not submit for verification. Up to 100 people can use it, with a warning screen.

9. In Supabase, open project **IronPulse > Edge Functions > Secrets** and add:
   - `GOOGLE_HEALTH_CLIENT_ID`
   - `GOOGLE_HEALTH_CLIENT_SECRET`
10. In fitnessOS, signed in as the Fitbit owner, open **Settings**, choose **Fitbit or Pixel Watch** in the watch section and tap **Connect with Google**. Tick all the boxes. On the warning screen tap **Advanced > Go to fitnessOS**.
11. Check that sleep, resting heart rate, steps and a workout match the Google Health app.

This connection has never run against real Google, so the first try may need fixes.

## B. Intervals.icu one-tap sign-in (optional)

This only replaces pasting an API key. The key you use today keeps working.

1. Sign in to Intervals.icu with your own account. It will own the app.
2. Open <https://intervals.icu/oauth/apply> and fill in the form: name `fitnessOS`, website `https://fitness-level.vercel.app/`, privacy link `https://fitness-level.vercel.app/privacy.html`.
3. Wait for approval. The app shows **Pending** until then and sign-in does not work. You get a notification when it is approved.
4. Open **Settings > Apps > Manage App**. Add the redirect address `https://fitness-level.vercel.app/`.
5. Note the client ID and client secret. Keep the secret private.
6. The sign-in button is **not built yet**. It needs these scopes: `ACTIVITY:READ,WELLNESS:READ`.
