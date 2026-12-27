-- ============================================================================
-- Migration 009: run the reminder function every 15 minutes
-- ============================================================================
-- First save two Vault secrets (see README, Reminders):
--   project_url          https://<project-ref>.supabase.co
--   reminder_cron_secret the same value as the function secret CRON_SECRET

CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

SELECT cron.schedule(
  'send-reminders',
  '*/15 * * * *',
  $$
  SELECT net.http_post(
    url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'project_url')
      || '/functions/v1/send-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'reminder_cron_secret')
    ),
    body := '{"action":"run"}'::jsonb
  );
  $$
);
