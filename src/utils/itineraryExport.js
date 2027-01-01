/**
 * Export planned Heritage Journey itineraries to GPX 1.1 (for GPS devices, Apple/Google Maps
 * import, Komoot, OS Maps) or open directly as a multi-stop Google Maps directions route.
 */

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Extract ordered unique stations along a planned journey.
 */
export function getOrderedJourneyStations(journey) {
  if (!journey?.legPolylines?.length) return [];
  const ordered = [];
  const seen = new Set();
  for (const leg of journey.legPolylines) {
    for (const st of leg.stations || []) {
      if (!st || seen.has(st.id)) continue;
      seen.add(st.id);
      ordered.push(st);
    }
  }
  return ordered;
}

/**
 * Build a standards-compliant GPX 1.1 XML string containing waypoints and a route (`<rte>`).
 */
export function buildJourneyGpx(journey) {
  const stations = getOrderedJourneyStations(journey);
  if (stations.length < 2) return null;

  const title = `${journey.from?.name || 'Origin'} to ${journey.to?.name || 'Destination'}`;
  const now = new Date().toISOString();

  const wpts = stations
    .map(
      (s, idx) => `  <wpt lat="${s.lat.toFixed(6)}" lon="${s.lng.toFixed(6)}">
    <name>${escapeXml(`${idx + 1}. ${s.name}`)}</name>
    <desc>${escapeXml(`NHLE #${s.listEntry} · ${s.grade || ''} · ${s.county || ''}`)}</desc>
    ${s.listUrl ? `<link href="${escapeXml(s.listUrl)}" />` : ''}
  </wpt>`
    )
    .join('\n');

  const rtepts = stations
    .map(
      (s) => `    <rtept lat="${s.lat.toFixed(6)}" lon="${s.lng.toFixed(6)}">
      <name>${escapeXml(s.shortName || s.name)}</name>
    </rtept>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="NHLE Heritage Underground" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata>
    <name>${escapeXml(`Heritage Journey: ${title}`)}</name>
    <time>${now}</time>
  </metadata>
${wpts}
  <rte>
    <name>${escapeXml(title)}</name>
${rtepts}
  </rte>
</gpx>`;
}

/**
 * Trigger browser download of a GPX itinerary file.
 */
export function downloadJourneyGpx(journey) {
  const xml = buildJourneyGpx(journey);
  if (!xml) return false;
  const blob = new Blob([xml], { type: 'application/gpx+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const slug = `${journey.from?.shortName || 'origin'}-to-${journey.to?.shortName || 'dest'}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  a.href = url;
  a.download = `nhle-journey-${slug}.gpx`;
  a.click();
  URL.revokeObjectURL(url);
  return true;
}

/**
 * Build a Google Maps multi-stop Directions URL for the planned heritage route.
 */
export function buildGoogleMapsJourneyUrl(journey) {
  const stations = getOrderedJourneyStations(journey);
  if (stations.length < 2) return null;

  const coord = (s) => `${s.lat.toFixed(5)},${s.lng.toFixed(5)}`;
  const origin = coord(stations[0]);
  const destination = coord(stations[stations.length - 1]);
  // Google Maps supports up to 9 intermediate waypoints in URL mode
  const middle = stations.slice(1, -1).slice(0, 9).map(coord);

  const params = new URLSearchParams({
    api: '1',
    origin,
    destination,
    travelmode: 'driving',
  });
  if (middle.length > 0) {
    params.set('waypoints', middle.join('|'));
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}
