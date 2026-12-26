AppSettingsPage({
  build() {
    return Section(
      {
        style: { padding: '16px' },
      },
      [
        Text(
          {
            style: { fontSize: '18px', fontWeight: 'bold', marginBottom: '8px' },
          },
          'fitnessOS Telemetry Bridge',
        ),
        Text(
          {
            style: { fontSize: '13px', color: '#64748b', marginBottom: '16px' },
          },
          'Paste your Endpoint URL and Watch Ingest Token from fitnessOS → Goals & Settings → Settings & Sync.',
        ),
        TextInput({
          label: 'Ingest Endpoint URL',
          placeholder: 'https://<project>.supabase.co/functions/v1/watch-telemetry-ingest',
          settingsKey: 'endpoint',
        }),
        TextInput({
          label: 'Watch Ingest Token (X-Watch-Token)',
          placeholder: 'fos_...',
          settingsKey: 'watchToken',
        }),
      ],
    )
  },
})
