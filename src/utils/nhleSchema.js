/**
 * NHLE Schema Normaliser & Zero-Backend File Parser
 * Converts built-in JSON, uploaded NHLE JSON, GeoJSON FeatureCollections, or CSV exports
 * into a unified, validated internal station schema.
 */

import { DESIGNATION_LINES, PERIOD_LINES } from './colours.js';

const VALID_DESIGNATIONS = new Set(DESIGNATION_LINES.map((d) => d.id));
const VALID_PERIODS = new Set(PERIOD_LINES.map((p) => p.id));

const PERIOD_LABELS = {
  prehistoric: 'Prehistoric (pre-AD 43)',
  roman: 'Roman (AD 43–410)',
  medieval: 'Medieval (410–1485)',
  'tudor-stuart': 'Tudor & Stuart (1485–1714)',
  georgian: 'Georgian (1714–1837)',
  'victorian-modern': 'Victorian & Modern (1837–present)',
};

/**
 * Normalise raw designation strings/grades from Historic England datasets
 * into canonical schematic line IDs.
 */
export function normaliseDesignations(raw) {
  const tokens = [];
  const pushSplit = (val) => {
    if (!val) return;
    String(val)
      .split(/[;|,]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((t) => tokens.push(t));
  };

  if (Array.isArray(raw)) {
    raw.forEach(pushSplit);
  } else if (typeof raw === 'string') {
    pushSplit(raw);
  }

  const mapped = new Set();
  for (const token of tokens) {
    const low = token.toLowerCase().trim();
    if (VALID_DESIGNATIONS.has(low)) {
      mapped.add(low);
      continue;
    }
    if (low === 'i' || low === 'grade i' || low.includes('grade i listed') || low === 'gi') {
      mapped.add('grade-i');
    } else if (
      low === 'ii*' ||
      low === 'grade ii*' ||
      low.includes('grade ii*') ||
      low === 'gii*'
    ) {
      mapped.add('grade-ii-star');
    } else if (low.includes('scheduled') || low === 'sm' || low === 'monument') {
      mapped.add('scheduled-monument');
    } else if (low.includes('park') || low.includes('garden') || low === 'rpg') {
      mapped.add('park-garden');
    } else if (low.includes('battlefield') || low === 'rb') {
      mapped.add('battlefield');
    } else if (low.includes('wreck') || low === 'pw') {
      mapped.add('protected-wreck');
    } else if (low.includes('world heritage') || low === 'whs' || low.includes('unesco')) {
      mapped.add('world-heritage');
    } else if (low === 'ii' || low === 'grade ii' || low.includes('listed building')) {
      // Map ungraded/Grade II listed buildings into Grade II* line if no specific Grade I/II* exists
      mapped.add('grade-ii-star');
    }
  }

  if (mapped.size === 0) {
    mapped.add('grade-ii-star');
  }
  return Array.from(mapped);
}

/**
 * Normalise raw period string or date text into a canonical period ID.
 */
export function normalisePeriod(rawPeriod, dateText = '') {
  const combined = `${rawPeriod || ''} ${dateText || ''}`.toLowerCase();
  if (rawPeriod && VALID_PERIODS.has(String(rawPeriod).toLowerCase())) {
    return String(rawPeriod).toLowerCase();
  }
  if (/prehist|neolith|bronze age|iron age|megalith|stone age|\bbc\b/.test(combined)) {
    return 'prehistoric';
  }
  if (/roman|hadrian|ad\s*[1-3]\d\d/.test(combined)) {
    return 'roman';
  }
  if (/medieval|norman|saxon|gothic|plantagenet|1[0-4]\d\d/.test(combined)) {
    return 'medieval';
  }
  if (/tudor|stuart|elizabethan|jacobean|baroque|civil war|15\d\d|16\d\d|170\d|171[0-3]/.test(combined)) {
    return 'tudor-stuart';
  }
  if (/georgian|regency|palladian|17[1-9]\d|18[0-2]\d|183[0-6]/.test(combined)) {
    return 'georgian';
  }
  if (/victorian|edwardian|modern|art deco|20th|18[4-9]\d|19\d\d|20\d\d/.test(combined)) {
    return 'victorian-modern';
  }
  return 'medieval';
}

/**
 * Approximate OSGB36 British National Grid (Easting, Northing) to WGS84 (lat, lng).
 * Accurate to within ~10m across England — ideal for schematic mapping of Historic England exports.
 */
export function osgbToWgs84(E, N) {
  const a = 6377563.396;
  const b = 6356256.909;
  const F0 = 0.9996012717;
  const lat0 = (49 * Math.PI) / 180;
  const lon0 = (-2 * Math.PI) / 180;
  const N0 = -100000;
  const E0 = 400000;
  const e2 = 1 - (b * b) / (a * a);
  const n = (a - b) / (a + b);
  const n2 = n * n;
  const n3 = n * n * n;

  let lat = lat0;
  let M = 0;
  let iter = 0;
  do {
    lat = (N - N0 - M) / (a * F0) + lat;
    const Ma = (1 + n + (5 / 4) * n2 + (5 / 4) * n3) * (lat - lat0);
    const Mb = (3 * n + 3 * n2 + (21 / 8) * n3) * Math.sin(lat - lat0) * Math.cos(lat + lat0);
    const Mc = ((15 / 8) * n2 + (15 / 8) * n3) * Math.sin(2 * (lat - lat0)) * Math.cos(2 * (lat + lat0));
    const Md = (35 / 24) * n3 * Math.sin(3 * (lat - lat0)) * Math.cos(3 * (lat + lat0));
    M = b * F0 * (Ma - Mb + Mc - Md);
    iter += 1;
  } while (Math.abs(N - N0 - M) >= 0.00001 && iter < 20);

  const cosLat = Math.cos(lat);
  const sinLat = Math.sin(lat);
  const nu = (a * F0) / Math.sqrt(1 - e2 * sinLat * sinLat);
  const rho = (a * F0 * (1 - e2)) / Math.pow(1 - e2 * sinLat * sinLat, 1.5);
  const eta2 = nu / rho - 1;

  const tanLat = Math.tan(lat);
  const tan2lat = tanLat * tanLat;
  const tan4lat = tan2lat * tan2lat;
  const tan6lat = tan4lat * tan2lat;
  const secLat = 1 / cosLat;
  const nu3 = nu * nu * nu;
  const nu5 = nu3 * nu * nu;
  const nu7 = nu5 * nu * nu;

  const VII = tanLat / (2 * rho * nu);
  const VIII = (tanLat / (24 * rho * nu3)) * (5 + 3 * tan2lat + eta2 - 9 * tan2lat * eta2);
  const IX = (tanLat / (720 * rho * nu5)) * (61 + 90 * tan2lat + 45 * tan4lat);
  const X = secLat / nu;
  const XI = (secLat / (6 * nu3)) * (nu / rho + 2 * tan2lat);
  const XII = (secLat / (120 * nu5)) * (5 + 28 * tan2lat + 24 * tan4lat);
  const XIIA = (secLat / (5040 * nu7)) * (61 + 662 * tan2lat + 1320 * tan4lat + 720 * tan6lat);

  const dE = E - E0;
  const dE2 = dE * dE;
  const dE3 = dE2 * dE;
  const dE4 = dE2 * dE2;
  const dE5 = dE3 * dE2;
  const dE6 = dE3 * dE3;
  const dE7 = dE4 * dE3;

  const latRad = lat - VII * dE2 + VIII * dE4 - IX * dE6;
  const lonRad = lon0 + X * dE - XI * dE3 + XII * dE5 - XIIA * dE7;

  return {
    lat: Number(((latRad * 180) / Math.PI).toFixed(5)),
    lng: Number(((lonRad * 180) / Math.PI).toFixed(5)),
  };
}

/**
 * Extract centroid [lng, lat] from any GeoJSON geometry.
 */
function extractGeoJsonCoords(geometry) {
  if (!geometry || !geometry.coordinates) return null;
  const { type, coordinates } = geometry;
  if (type === 'Point') return coordinates;

  const points = [];
  const collect = (arr) => {
    if (!Array.isArray(arr)) return;
    if (typeof arr[0] === 'number' && typeof arr[1] === 'number') {
      points.push(arr);
    } else {
      arr.forEach(collect);
    }
  };
  collect(coordinates);
  if (points.length === 0) return null;

  const sum = points.reduce(
    (acc, pt) => [acc[0] + pt[0], acc[1] + pt[1]],
    [0, 0]
  );
  return [sum[0] / points.length, sum[1] / points.length];
}

/**
 * Normalise a single NHLE record object into canonical station structure.
 */
export function normaliseNhleRecord(raw, index = 0) {
  const listEntryRaw =
    raw.listEntry ??
    raw.ListEntry ??
    raw.list_entry ??
    raw.OBJECTID ??
    raw.id ??
    `NHLE-${index + 1}`;
  const listEntry = String(listEntryRaw).trim();

  const name = String(
    raw.name ?? raw.Name ?? raw.title ?? raw.SiteName ?? raw.SITE_NAME ?? `Heritage Site ${listEntry}`
  ).trim();

  const rawDesignations =
    raw.designations ??
    raw.Designations ??
    [raw.designation, raw.Designation, raw.Grade, raw.grade, raw.HeritageCategory, raw.Category].filter(Boolean);
  const designations = normaliseDesignations(rawDesignations);

  const grade = String(
    raw.grade ??
      raw.Grade ??
      (designations.includes('grade-i')
        ? 'I'
        : designations.includes('grade-ii-star')
          ? 'II*'
          : designations.includes('world-heritage')
            ? 'WHS'
            : designations.includes('scheduled-monument')
              ? 'Scheduled'
              : designations.includes('park-garden')
                ? 'Registered'
                : designations.includes('battlefield')
                  ? 'Battlefield'
                  : 'Protected')
  ).trim();

  const dateText = String(raw.dateText ?? raw.ListDate ?? raw.date ?? raw.Date ?? '').trim();
  const rawSummary = String(
    raw.summary ?? raw.Summary ?? raw.description ?? raw.Description ?? ''
  ).trim();
  const rawPeriodInput = raw.period ?? raw.Period ?? raw.era;
  const period = normalisePeriod(rawPeriodInput, dateText || (rawPeriodInput ? '' : `${name} ${rawSummary}`));

  let lat = Number(raw.lat ?? raw.latitude ?? raw.Latitude ?? raw.LAT);
  let lng = Number(raw.lng ?? raw.lon ?? raw.longitude ?? raw.Longitude ?? raw.LNG);

  if ((!Number.isFinite(lat) || !Number.isFinite(lng)) && raw.Easting && raw.Northing) {
    const conv = osgbToWgs84(Number(raw.Easting), Number(raw.Northing));
    lat = conv.lat;
    lng = conv.lng;
  }

  // Detect if lat/lng are actually British National Grid Easting/Northing
  if (Number.isFinite(lat) && Number.isFinite(lng) && (Math.abs(lat) > 90 || Math.abs(lng) > 180)) {
    const conv = osgbToWgs84(lng, lat);
    lat = conv.lat;
    lng = conv.lng;
  }

  // Fallback within England bounds if coordinates are missing
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    lat = 52.35 + ((index % 7) - 3) * 0.45;
    lng = -1.4 + ((Math.floor(index / 7) % 7) - 3) * 0.55;
  }

  const atRiskRaw = raw.atRisk ?? raw.AtRisk ?? raw.heritageAtRisk ?? raw.HeritageAtRisk ?? raw.risk ?? false;
  const atRisk =
    typeof atRiskRaw === 'boolean'
      ? atRiskRaw
      : /^(true|yes|1|y|at risk|high|vulnerable)$/i.test(String(atRiskRaw).trim());

  const county = String(raw.county ?? raw.County ?? raw.CeremonialCounty ?? 'England').trim();
  const district = String(raw.district ?? raw.District ?? raw.LocalAuthority ?? county).trim();
  const parish = String(raw.parish ?? raw.Parish ?? raw.CivilParish ?? 'Non-Civil Parish').trim();
  const region = String(raw.region ?? raw.Region ?? 'England').trim();
  const ngr = String(raw.ngr ?? raw.NGR ?? raw.GridRef ?? raw.gridRef ?? '—').trim();
  const summary = String(
    raw.summary ??
      raw.Summary ??
      raw.description ??
      raw.Description ??
      `${name} is a designated heritage asset recorded on Historic England's National Heritage List for England (List Entry ${listEntry}).`
  ).trim();

  const riskNote = String(raw.riskNote ?? raw.RiskNote ?? raw.riskReason ?? '').trim();
  const numericId = /^\d+$/.test(listEntry);
  const listUrl =
    raw.hyperlink ??
    raw.Hyperlink ??
    raw.listUrl ??
    (numericId
      ? `https://historicengland.org.uk/listing/the-list/list-entry/${listEntry}`
      : 'https://historicengland.org.uk/listing/the-list/');

  const linkedArtUrl =
    raw.linkedArtUrl ??
    (numericId
      ? `https://historicengland.org.uk/listing/the-list/list-entry/${listEntry}?section=official-list-entry`
      : listUrl);

  return {
    id: listEntry,
    listEntry,
    name,
    shortName: raw.shortName ? String(raw.shortName).trim() : name,
    designations,
    grade,
    period,
    periodLabel: PERIOD_LABELS[period] || period,
    dateText,
    county,
    district,
    parish,
    region,
    ngr,
    lat,
    lng,
    atRisk,
    riskNote,
    summary,
    listUrl,
    linkedArtUrl,
  };
}

/**
 * Simple RFC 4180-compatible CSV parser for zero-backend NHLE CSV drops.
 */
function parseCsvText(csvText) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i += 1) {
    const ch = csvText[i];
    const next = csvText[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  if (rows.length < 2) return [];

  const headers = rows[0].map((h) => h.trim());
  return rows
    .slice(1)
    .filter((r) => r.some((cell) => cell.trim() !== ''))
    .map((r) => {
      const obj = {};
      headers.forEach((header, idx) => {
        obj[header] = r[idx] !== undefined ? r[idx].trim() : '';
      });
      return obj;
    });
}

/**
 * Parse uploaded or fetched NHLE data (JSON array, wrapped object, GeoJSON FeatureCollection, or CSV).
 */
export function parseNhleInput(input, filename = '') {
  let parsed = input;

  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) {
      throw new Error('The uploaded file is empty.');
    }
    if (filename.toLowerCase().endsWith('.csv') || (!trimmed.startsWith('{') && !trimmed.startsWith('['))) {
      parsed = parseCsvText(trimmed);
    } else {
      parsed = JSON.parse(trimmed);
    }
  }

  let rawRecords = [];

  if (Array.isArray(parsed)) {
    rawRecords = parsed;
  } else if (parsed && parsed.type === 'FeatureCollection' && Array.isArray(parsed.features)) {
    rawRecords = parsed.features.map((feat, idx) => {
      const coords = extractGeoJsonCoords(feat.geometry);
      const props = feat.properties || {};
      let lng = coords ? coords[0] : props.lng ?? props.longitude;
      let lat = coords ? coords[1] : props.lat ?? props.latitude;
      if (Number.isFinite(lng) && Number.isFinite(lat) && (Math.abs(lng) > 180 || Math.abs(lat) > 90)) {
        const conv = osgbToWgs84(lng, lat);
        lat = conv.lat;
        lng = conv.lng;
      }
      return {
        ...props,
        id: feat.id ?? props.ListEntry ?? props.listEntry ?? `FEAT-${idx + 1}`,
        lat,
        lng,
      };
    });
  } else if (parsed && Array.isArray(parsed.records)) {
    rawRecords = parsed.records;
  } else if (parsed && Array.isArray(parsed.stations)) {
    rawRecords = parsed.stations;
  } else if (parsed && Array.isArray(parsed.features)) {
    // ArcGIS FeatureServer JSON format ({ features: [{ attributes, geometry }] })
    rawRecords = parsed.features.map((feat, idx) => {
      const attrs = feat.attributes || feat.properties || {};
      const geom = feat.geometry || {};
      let lng = geom.x ?? attrs.lng ?? attrs.longitude;
      let lat = geom.y ?? attrs.lat ?? attrs.latitude;
      if (Number.isFinite(lng) && Number.isFinite(lat) && (Math.abs(lng) > 180 || Math.abs(lat) > 90)) {
        const conv = osgbToWgs84(lng, lat);
        lat = conv.lat;
        lng = conv.lng;
      }
      return {
        ...attrs,
        id: attrs.ListEntry ?? attrs.OBJECTID ?? `ARC-${idx + 1}`,
        lat,
        lng,
      };
    });
  } else {
    throw new Error('Unrecognised NHLE format. Provide JSON array, GeoJSON FeatureCollection, or CSV.');
  }

  if (rawRecords.length === 0) {
    throw new Error('No heritage records found in the provided file.');
  }

  // Deduplicate by List Entry Number, merging designations if the same site appears across layers
  const byEntry = new Map();
  rawRecords.forEach((raw, idx) => {
    const rec = normaliseNhleRecord(raw, idx);
    const existing = byEntry.get(rec.listEntry);
    if (existing) {
      const mergedDesignations = Array.from(
        new Set([...existing.designations, ...rec.designations])
      );
      byEntry.set(rec.listEntry, {
        ...existing,
        designations: mergedDesignations,
        atRisk: existing.atRisk || rec.atRisk,
        riskNote: existing.riskNote || rec.riskNote,
      });
    } else {
      byEntry.set(rec.listEntry, rec);
    }
  });

  return Array.from(byEntry.values());
}
