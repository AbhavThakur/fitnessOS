/**
 * Supabase Edge Function: watch-telemetry-ingest
 *
 * Accepts headless health telemetry POSTs from the Zepp OS Side Service
 * authenticated with a per-user `X-Watch-Token` (SHA-256 hashed in DB).
 * Also allows the signed-in web user (Bearer JWT) to create/list/revoke tokens.
 */

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { CORS_HEADERS } from '../_shared/intervals.ts'

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  })
}

async function sha256Hex(value: string): Promise<string> {
  const data = new TextEncoder().encode(value)
  const hash = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, '0')).join('')
}

function generateToken(): string {
  const bytes = new Uint8Array(24)
  crypto.getRandomValues(bytes)
  const hex = Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('')
  return `fos_${hex}`
}

function optInt(v: unknown, min: number, max: number): number | null {
  if (v == null || v === '') return null
  const n = Math.round(Number(v))
  if (!Number.isFinite(n) || n < min || n > max) return null
  return n
}

function optNum(v: unknown, min: number, max: number): number | null {
  if (v == null || v === '') return null
  const n = Number(v)
  if (!Number.isFinite(n) || n < min || n > max) return null
  return Math.round(n * 10) / 10
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || ''
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') || ''
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
  const admin = createClient(supabaseUrl, serviceKey)

  // Path A: Headless watch Side Service ingest authenticated by X-Watch-Token
  const watchToken = req.headers.get('X-Watch-Token') || ''
  if (watchToken) {
    try {
      const tokenHash = await sha256Hex(watchToken.trim())
      const { data: tokenRow, error: tokErr } = await admin
        .from('watch_ingest_tokens')
        .select('id, user_id, revoked_at')
        .eq('token_hash', tokenHash)
        .maybeSingle()

      if (tokErr) throw tokErr
      if (!tokenRow || tokenRow.revoked_at) {
        return json({ error: 'Invalid or revoked watch token' }, 401)
      }

      const payload = await req.json().catch(() => ({}))
      const record = {
        user_id: tokenRow.user_id,
        recorded_at: payload.recorded_at || new Date().toISOString(),
        device: String(payload.device || 'Amazfit T-Rex 3').slice(0, 80),
        battery_pct: optInt(payload.battery_pct, 0, 100),
        resting_hr: optInt(payload.resting_hr, 30, 220),
        hr_current: optInt(payload.hr_current, 30, 240),
        hr_min: optInt(payload.hr_min, 30, 220),
        hr_max: optInt(payload.hr_max, 30, 240),
        sleep_score: optInt(payload.sleep_score, 0, 100),
        sleep_total_min: optInt(payload.sleep_total_min, 0, 1440),
        sleep_deep_min: optInt(payload.sleep_deep_min, 0, 1440),
        steps: optInt(payload.steps, 0, 200000),
        calories: optInt(payload.calories, 0, 30000),
        spo2: optInt(payload.spo2, 50, 100),
        stress: optInt(payload.stress, 0, 100),
        vo2_max: optNum(payload.vo2_max, 10, 100),
        training_load: optInt(payload.training_load, 0, 5000),
        recovery_hours: optInt(payload.recovery_hours, 0, 240),
        raw_payload: payload,
      }

      const { data: inserted, error: insErr } = await admin
        .from('watch_telemetry')
        .insert(record)
        .select('id, recorded_at')
        .single()
      if (insErr) throw insErr

      await admin
        .from('watch_ingest_tokens')
        .update({ last_used_at: new Date().toISOString() })
        .eq('id', tokenRow.id)

      return json({ ok: true, id: inserted.id, recorded_at: inserted.recorded_at })
    } catch (err) {
      return json({ error: err instanceof Error ? err.message : 'Ingest failed' }, 500)
    }
  }

  // Path B: Authenticated web user managing watch tokens (Bearer JWT)
  const authHeader = req.headers.get('Authorization') || ''
  if (!authHeader.startsWith('Bearer ')) return json({ error: 'Missing Authorization or X-Watch-Token' }, 401)

  const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } })
  const { data: { user }, error: userErr } = await userClient.auth.getUser()
  if (userErr || !user) return json({ error: 'Unauthorized' }, 401)

  const body = await req.json().catch(() => ({}))
  const action = String(body.action || 'list')

  try {
    if (action === 'list') {
      const { data, error } = await admin
        .from('watch_ingest_tokens')
        .select('id, token_prefix, label, last_used_at, revoked_at, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
      if (error) throw error
      return json({ tokens: data || [] })
    }

    if (action === 'create') {
      const plaintext = generateToken()
      const tokenHash = await sha256Hex(plaintext)
      const label = String(body.label || 'Amazfit T-Rex 3').slice(0, 60)

      const { data, error } = await admin
        .from('watch_ingest_tokens')
        .insert({
          user_id: user.id,
          token_hash: tokenHash,
          token_prefix: plaintext.slice(0, 10),
          label,
        })
        .select('id, token_prefix, label, created_at')
        .single()
      if (error) throw error

      // Plaintext token is returned ONCE and never stored in Postgres.
      return json({ token: plaintext, meta: data })
    }

    if (action === 'revoke') {
      const tokenId = String(body.tokenId || '')
      if (!tokenId) return json({ error: 'Missing tokenId' }, 400)
      const { error } = await admin
        .from('watch_ingest_tokens')
        .delete()
        .eq('id', tokenId)
        .eq('user_id', user.id)
      if (error) throw error
      return json({ revoked: true })
    }

    return json({ error: `Unknown action: ${action}` }, 400)
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : 'Token error' }, 500)
  }
})
