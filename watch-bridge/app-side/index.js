import { BaseSideService } from '@zeppos/zml/base-side'

AppSideService(
  BaseSideService({
    onInit() {},

    async onRequest(req, res) {
      if (req.method !== 'SYNC_TELEMETRY') {
        res(null, { ok: false, error: 'Unknown method' })
        return
      }

      const endpoint = (settings.settingsStorage.getItem('endpoint') || '').trim()
      const watchToken = (settings.settingsStorage.getItem('watchToken') || '').trim()

      if (!endpoint || !watchToken) {
        res(null, { ok: false, error: 'Configure Endpoint URL & Watch Token in Zepp App settings.' })
        return
      }

      try {
        const resp = await fetch({
          url: endpoint,
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Watch-Token': watchToken,
          },
          body: JSON.stringify(req.params || {}),
        })

        const body = typeof resp.body === 'string' ? JSON.parse(resp.body) : resp.body
        if (resp.status >= 200 && resp.status < 300) {
          res(null, { ok: true, id: body?.id || null })
        } else {
          res(null, { ok: false, error: body?.error || `HTTP ${resp.status}` })
        }
      } catch (err) {
        res(null, { ok: false, error: String(err?.message || err) })
      }
    },

    onDestroy() {},
  }),
)
