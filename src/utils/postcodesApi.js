/**
 * Zero-Backend UK Postcode & Town Geocoder (postcodes.io + OpenStreetMap Nominatim fallback)
 *
 * Resolves any UK postcode (e.g. "YO1 7HH"), outcode (e.g. "SW1A"), or English town/place name
 * into a WGS84 center point and bounding box for instant local NHLE tube-map generation.
 */

const UK_POSTCODE_RE = /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i;
const UK_OUTCODE_RE = /^[A-Z]{1,2}\d[A-Z\d]?$/i;

/**
 * Compute a WGS84 bounding box [minLng, minLat, maxLng, maxLat] for a center point and radius in km.
 */
export function bboxFromCenterRadius(lat, lng, radiusKm = 5) {
  const r = Math.max(0.5, Math.min(40, Number(radiusKm) || 5));
  const latDelta = r / 111.32;
  const lngDelta = r / (111.32 * Math.max(0.25, Math.cos((lat * Math.PI) / 180)));
  return [
    Number((lng - lngDelta).toFixed(5)),
    Number((lat - latDelta).toFixed(5)),
    Number((lng + lngDelta).toFixed(5)),
    Number((lat + latDelta).toFixed(5)),
  ];
}

/**
 * Resolve a UK postcode, outcode, or English place name into `{ lat, lng, label, region, county, bbox }`.
 */
export async function resolveUkLocation(query, radiusKm = 5, signal) {
  const clean = String(query || '').trim();
  if (!clean) {
    throw new Error('Enter a UK postcode (e.g. YO1 7HH) or town name (e.g. Bath, Durham).');
  }

  // 1. Full UK Postcode via api.postcodes.io (free, CORS-enabled, authoritative ONS data)
  if (UK_POSTCODE_RE.test(clean)) {
    const res = await fetch(
      `https://api.postcodes.io/postcodes/${encodeURIComponent(clean.replace(/\s+/g, ''))}`,
      { signal }
    );
    if (res.ok) {
      const json = await res.json();
      if (json.status === 200 && json.result) {
        const r = json.result;
        return {
          lat: r.latitude,
          lng: r.longitude,
          label: `${r.postcode}${r.admin_district ? ` (${r.admin_district})` : ''}`,
          county: r.admin_county || r.admin_district || 'England',
          region: r.region || 'England',
          bbox: bboxFromCenterRadius(r.latitude, r.longitude, radiusKm),
        };
      }
    }
    throw new Error(`Postcode “${clean}” was not found on postcodes.io.`);
  }

  // 2. UK Outcode (e.g. "SW1A", "YO1", "BA1") via api.postcodes.io/outcodes
  if (UK_OUTCODE_RE.test(clean)) {
    const res = await fetch(
      `https://api.postcodes.io/outcodes/${encodeURIComponent(clean.toUpperCase())}`,
      { signal }
    );
    if (res.ok) {
      const json = await res.json();
      if (json.status === 200 && json.result) {
        const r = json.result;
        const district = Array.isArray(r.admin_district) ? r.admin_district[0] : r.admin_district;
        return {
          lat: r.latitude,
          lng: r.longitude,
          label: `${r.outcode}${district ? ` (${district})` : ''}`,
          county: (Array.isArray(r.admin_county) ? r.admin_county[0] : r.admin_county) || district || 'England',
          region: 'England',
          bbox: bboxFromCenterRadius(r.latitude, r.longitude, radiusKm),
        };
      }
    }
  }

  // 3. Place / Town name via postcodes.io/places (OS Open Names) -> Nominatim UK fallback
  try {
    const res = await fetch(
      `https://api.postcodes.io/places?q=${encodeURIComponent(clean)}&limit=5`,
      { signal }
    );
    if (res.ok) {
      const json = await res.json();
      const places = json.result || [];
      const engPlace =
        places.find((p) => p.country === 'England') || places[0];
      if (engPlace && Number.isFinite(engPlace.latitude) && Number.isFinite(engPlace.longitude)) {
        return {
          lat: engPlace.latitude,
          lng: engPlace.longitude,
          label: `${engPlace.name_1}${engPlace.county_unitary ? `, ${engPlace.county_unitary}` : ''}`,
          county: engPlace.county_unitary || engPlace.district_borough || 'England',
          region: engPlace.region || 'England',
          bbox: bboxFromCenterRadius(engPlace.latitude, engPlace.longitude, radiusKm),
        };
      }
    }
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
  }

  // Fallback to OSM Nominatim restricted to UK
  const nomRes = await fetch(
    `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=gb&limit=1&q=${encodeURIComponent(clean)}`,
    { signal }
  );
  if (nomRes.ok) {
    const items = await nomRes.json();
    if (items[0]) {
      const lat = Number(items[0].lat);
      const lng = Number(items[0].lon);
      const shortName = String(items[0].display_name || clean).split(',').slice(0, 2).join(', ');
      return {
        lat,
        lng,
        label: shortName,
        county: 'England',
        region: 'England',
        bbox: bboxFromCenterRadius(lat, lng, radiusKm),
      };
    }
  }

  throw new Error(`Could not locate “${clean}” in England. Try a UK postcode (e.g. YO1 7HH) or town name.`);
}
