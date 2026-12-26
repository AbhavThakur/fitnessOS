import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseGpx, routeToSvgPoints } from '../src/lib/gpx.js'

const SAMPLE_GPX = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Amazfit T-Rex 3">
  <trk>
    <name>Rajmachi Morning Trek</name>
    <trkseg>
      <trkpt lat="18.8200" lon="73.3900">
        <ele>500</ele>
        <time>2026-12-20T01:00:00Z</time>
        <extensions><gpxtpx:TrackPointExtension><ns3:hr>118</ns3:hr></gpxtpx:TrackPointExtension></extensions>
      </trkpt>
      <trkpt lat="18.8290" lon="73.3900">
        <ele>540</ele>
        <time>2026-12-20T01:30:00Z</time>
        <extensions><gpxtpx:TrackPointExtension><ns3:hr>142</ns3:hr></gpxtpx:TrackPointExtension></extensions>
      </trkpt>
      <trkpt lat="18.8380" lon="73.3900">
        <ele>610</ele>
        <time>2026-12-20T02:00:00Z</time>
        <extensions><gpxtpx:TrackPointExtension><ns3:hr>158</ns3:hr></gpxtpx:TrackPointExtension></extensions>
      </trkpt>
    </trkseg>
  </trk>
</gpx>`

test('parseGpx: extracts trail name, distance, elevation gain, duration, and HR', () => {
  const parsed = parseGpx(SAMPLE_GPX)
  assert.equal(parsed.title, 'Rajmachi Morning Trek')
  assert.equal(parsed.duration_sec, 3600)
  assert.ok(parsed.distance_km > 1.9 && parsed.distance_km < 2.1, `unexpected distance ${parsed.distance_km}`)
  assert.equal(parsed.elevation_gain_m, 110)
  assert.equal(parsed.avg_hr, 139)
  assert.equal(parsed.peak_hr, 158)
  assert.equal(parsed.route_points.length, 3)

  const svg = routeToSvgPoints(parsed.route_points)
  assert.ok(svg && svg.split(' ').length === 3)
})

test('parseGpx: rejects invalid or empty GPX', () => {
  assert.throws(() => parseGpx(''), /Empty/)
  assert.throws(() => parseGpx('<gpx></gpx>'), /enough track points/)
})
