/**
 * Pure client-side .GPX parser for Amazfit T-Rex 3 / Zepp / Strava / Komoot exports.
 * Works both in the browser and in Node unit tests (no DOMParser dependency).
 */

const EARTH_RADIUS_KM = 6371

function toRad(deg) {
  return (deg * Math.PI) / 180
}

export function haversineKm(lat1, lon1, lat2, lon2) {
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a))
}

function extractTag(block, tag) {
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'i')
  const m = block.match(re)
  return m ? m[1].trim() : null
}

/**
 * Parse a GPX XML string into normalized activity stats + downsampled route points.
 */
export function parseGpx(xmlText) {
  if (!xmlText || typeof xmlText !== 'string') {
    throw new Error('Empty GPX file.')
  }

  const nameMatch = extractTag(xmlText, 'trk')
    ? extractTag(extractTag(xmlText, 'trk'), 'name')
    : extractTag(xmlText, 'name')

  const points = []
  const trkptRe = /<trkpt\b([^>]*)>([\s\S]*?)<\/trkpt>/gi
  let match

  while ((match = trkptRe.exec(xmlText)) !== null) {
    const attrs = match[1]
    const body = match[2]
    const latM = attrs.match(/\blat=["']([^"']+)["']/i)
    const lonM = attrs.match(/\blon=["']([^"']+)["']/i)
    if (!latM || !lonM) continue

    const lat = Number(latM[1])
    const lon = Number(lonM[1])
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue

    const eleStr = extractTag(body, 'ele')
    const timeStr = extractTag(body, 'time')
    const hrMatch = body.match(/<(?:ns\d+:)?hr[^>]*>(\d+)<\/(?:ns\d+:)?hr>/i)

    points.push({
      lat,
      lon,
      ele: eleStr != null ? Number(eleStr) : null,
      time: timeStr ? Date.parse(timeStr) : null,
      hr: hrMatch ? Number(hrMatch[1]) : null,
    })
  }

  if (points.length < 2) {
    throw new Error('GPX file does not contain enough track points.')
  }

  let distanceKm = 0
  let elevationGainM = 0
  let hrSum = 0
  let hrCount = 0
  let peakHr = 0
  let lastEle = points[0].ele

  for (let i = 1; i < points.length; i += 1) {
    const prev = points[i - 1]
    const cur = points[i]
    distanceKm += haversineKm(prev.lat, prev.lon, cur.lat, cur.lon)

    if (cur.ele != null && lastEle != null) {
      const delta = cur.ele - lastEle
      // 2m deadband smooths barometric/GPS micro-jitter
      if (delta >= 2) {
        elevationGainM += delta
        lastEle = cur.ele
      } else if (delta <= -2) {
        lastEle = cur.ele
      }
    } else if (cur.ele != null) {
      lastEle = cur.ele
    }

    if (cur.hr && cur.hr > 35 && cur.hr < 230) {
      hrSum += cur.hr
      hrCount += 1
      if (cur.hr > peakHr) peakHr = cur.hr
    }
  }

  // Include first point HR
  if (points[0].hr && points[0].hr > 35 && points[0].hr < 230) {
    hrSum += points[0].hr
    hrCount += 1
    if (points[0].hr > peakHr) peakHr = points[0].hr
  }

  const timedPoints = points.filter((p) => Number.isFinite(p.time))
  const startedAt = timedPoints.length > 0 ? new Date(timedPoints[0].time).toISOString() : new Date().toISOString()
  const durationSec =
    timedPoints.length >= 2
      ? Math.max(0, Math.round((timedPoints[timedPoints.length - 1].time - timedPoints[0].time) / 1000))
      : 0

  // Downsample to max 160 points for compact DB storage & crisp SVG previews
  const maxPoints = 160
  const step = Math.max(1, Math.ceil(points.length / maxPoints))
  const routePoints = points
    .filter((_, idx) => idx % step === 0 || idx === points.length - 1)
    .map((p) => ({
      lat: Math.round(p.lat * 100000) / 100000,
      lon: Math.round(p.lon * 100000) / 100000,
      ele: p.ele != null ? Math.round(p.ele * 10) / 10 : null,
    }))

  return {
    title: nameMatch || 'Imported GPX Route',
    started_at: startedAt,
    duration_sec: durationSec,
    distance_km: Math.round(distanceKm * 100) / 100,
    elevation_gain_m: Math.round(elevationGainM),
    avg_hr: hrCount > 0 ? Math.round(hrSum / hrCount) : null,
    peak_hr: peakHr > 0 ? peakHr : null,
    route_points: routePoints,
    point_count: points.length,
  }
}

/**
 * Convert routePoints into a normalized SVG polyline string inside viewBox (w × h).
 */
export function routeToSvgPoints(routePoints = [], width = 240, height = 96, pad = 8) {
  if (!Array.isArray(routePoints) || routePoints.length < 2) return null
  const lats = routePoints.map((p) => p.lat)
  const lons = routePoints.map((p) => p.lon)
  const minLat = Math.min(...lats)
  const maxLat = Math.max(...lats)
  const minLon = Math.min(...lons)
  const maxLon = Math.max(...lons)
  const latSpan = Math.max(0.0001, maxLat - minLat)
  const lonSpan = Math.max(0.0001, maxLon - minLon)

  const innerW = width - pad * 2
  const innerH = height - pad * 2
  const scale = Math.min(innerW / lonSpan, innerH / latSpan)
  const xOffset = pad + (innerW - lonSpan * scale) / 2
  const yOffset = pad + (innerH - latSpan * scale) / 2

  return routePoints
    .map((p) => {
      const x = xOffset + (p.lon - minLon) * scale
      const y = yOffset + (maxLat - p.lat) * scale
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')
}
