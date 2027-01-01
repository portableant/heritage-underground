/**
 * Live Historic England NHLE & 2026 Heritage at Risk ArcGIS FeatureServer Client (Zero Backend)
 *
 * Queries Historic England's public Open Data ArcGIS REST FeatureServers directly
 * from the browser (CORS-enabled, Open Government Licence v3.0):
 * - NHLE v02: National_Heritage_List_for_England_NHLE_v02_VIEW/FeatureServer
 * - HAR 2026: Historic England Heritage at Risk Register 2026 points/FeatureServer/0
 */

import { createSessionCache } from './sessionCache.js';
import { normaliseNhleRecord, osgbToWgs84 } from './nhleSchema.js';

export const ARCGIS_ORG_BASE =
  'https://services-eu1.arcgis.com/ZOdPfBS3aqqDYPUQ/arcgis/rest/services';

export const NHLE_FEATURESERVER_BASE = `${ARCGIS_ORG_BASE}/National_Heritage_List_for_England_NHLE_v02_VIEW/FeatureServer`;

export const HAR_2026_POINTS_LAYER = `${ARCGIS_ORG_BASE}/${encodeURIComponent(
  'Historic England Heritage at Risk Register 2026 points'
)}/FeatureServer/0`;

export const HAR_2025_POINTS_LAYER = `${ARCGIS_ORG_BASE}/HAR_2025_OTHR_WGS84_Point/FeatureServer/0`;

/**
 * Official NHLE FeatureServer layer mapping corresponding to our 7 Designation lines.
 */
export const NHLE_LIVE_LAYERS = [
  {
    id: 'grade-i',
    layerId: 0,
    label: 'Grade I Listed',
    where: "Grade = 'I'",
    defaultGrade: 'I',
  },
  {
    id: 'grade-ii-star',
    layerId: 0,
    label: 'Grade II* Listed',
    where: "Grade = 'II*'",
    defaultGrade: 'II*',
  },
  {
    id: 'scheduled-monument',
    layerId: 6,
    label: 'Scheduled Monuments',
    where: '1=1',
    defaultGrade: 'Scheduled',
  },
  {
    id: 'park-garden',
    layerId: 7,
    label: 'Parks & Gardens',
    where: '1=1',
    defaultGrade: 'Registered',
  },
  {
    id: 'battlefield',
    layerId: 8,
    label: 'Battlefields',
    where: '1=1',
    defaultGrade: 'Battlefield',
  },
  {
    id: 'protected-wreck',
    layerId: 9,
    label: 'Protected Wrecks',
    where: '1=1',
    defaultGrade: 'Protected Wreck',
  },
  {
    id: 'world-heritage',
    layerId: 10,
    label: 'World Heritage Sites',
    where: '1=1',
    defaultGrade: 'WHS',
  },
];

/**
 * Curated WGS84 spatial bounding boxes [xmin, ymin, xmax, ymax] for quick live NHLE/HAR queries.
 */
export const NHLE_LIVE_BBOXES = [
  {
    id: 'central-london',
    label: 'Central London & Thames',
    region: 'London',
    county: 'Greater London',
    bbox: [-0.22, 51.47, 0.04, 51.54],
  },
  {
    id: 'bath-stonehenge',
    label: 'Bath, Bristol & Stonehenge',
    region: 'South West',
    county: 'Wiltshire & Somerset',
    bbox: [-2.68, 51.12, -1.72, 51.52],
  },
  {
    id: 'york-dales',
    label: 'York & North Yorkshire',
    region: 'Yorkshire and the Humber',
    county: 'North Yorkshire',
    bbox: [-1.78, 53.8, -0.75, 54.22],
  },
  {
    id: 'hadrian-northumberland',
    label: 'Hadrian’s Wall & Northumberland',
    region: 'North East',
    county: 'Northumberland',
    bbox: [-2.55, 54.72, -1.45, 55.72],
  },
  {
    id: 'oxford-cotswolds',
    label: 'Oxford & Cotswolds',
    region: 'South East',
    county: 'Oxfordshire',
    bbox: [-1.85, 51.68, -0.95, 52.08],
  },
  {
    id: 'cornwall-devon',
    label: 'Cornwall & Devon Coast',
    region: 'South West',
    county: 'Cornwall & Devon',
    bbox: [-5.78, 49.9, -3.5, 50.75],
  },
  {
    id: 'cambridge-fens',
    label: 'Cambridge, Ely & Norfolk',
    region: 'East of England',
    county: 'Cambridgeshire & Norfolk',
    bbox: [-0.05, 52.12, 1.35, 52.98],
  },
  {
    id: 'england-wide',
    label: 'All England (Highlights)',
    region: 'England',
    county: 'England',
    bbox: [-6.4, 49.85, 1.8, 55.85],
  },
];

function escapeSqlString(input) {
  return String(input || '')
    .trim()
    .replace(/'/g, "''")
    .replace(/[;\\]/g, '');
}

function extractCentroid(geometry) {
  if (!geometry || !geometry.coordinates) return null;
  if (geometry.type === 'Point') return geometry.coordinates;

  const pts = [];
  const walk = (arr) => {
    if (!Array.isArray(arr)) return;
    if (typeof arr[0] === 'number' && typeof arr[1] === 'number') {
      pts.push(arr);
    } else {
      arr.forEach(walk);
    }
  };
  walk(geometry.coordinates);
  if (pts.length === 0) return null;

  let sx = 0;
  let sy = 0;
  for (let i = 0; i < pts.length; i += 1) {
    sx += pts[i][0];
    sy += pts[i][1];
  }
  return [sx / pts.length, sy / pts.length];
}

function formatArcGisDate(rawDate) {
  if (!rawDate) return '';
  if (typeof rawDate === 'number' && Number.isFinite(rawDate)) {
    const d = new Date(rawDate);
    if (!Number.isNaN(d.getTime())) {
      return `Listed ${d.getUTCFullYear()}`;
    }
  }
  return String(rawDate).trim();
}

/**
 * Build a live ArcGIS REST query URL for a specific NHLE layer.
 */
export function buildFeatureServerQueryUrl({
  layerConfig,
  bbox,
  keyword = '',
  limit = 18,
}) {
  const whereClauses = [layerConfig.where || '1=1'];
  const cleanKw = escapeSqlString(keyword);
  if (cleanKw) {
    whereClauses.push(`UPPER(Name) LIKE UPPER('%${cleanKw}%')`);
  }

  const params = new URLSearchParams({
    where: whereClauses.join(' AND '),
    outFields: '*',
    outSR: '4326',
    f: 'geojson',
    resultRecordCount: String(Math.max(1, Math.min(100, limit))),
  });

  if (Array.isArray(bbox) && bbox.length === 4) {
    params.set('geometry', bbox.join(','));
    params.set('geometryType', 'esriGeometryEnvelope');
    params.set('inSR', '4326');
    params.set('spatialRel', 'esriSpatialRelIntersects');
  }

  return `${NHLE_FEATURESERVER_BASE}/${layerConfig.layerId}/query?${params.toString()}`;
}

/**
 * Build a live query URL for Historic England's 2026 Heritage at Risk Register FeatureServer.
 */
export function buildHarQueryUrl({
  bbox,
  keyword = '',
  limit = 55,
  endpoint = HAR_2026_POINTS_LAYER,
} = {}) {
  const whereClauses = ['1=1'];
  const cleanKw = escapeSqlString(keyword);
  if (cleanKw) {
    whereClauses.push(`UPPER(EntryName) LIKE UPPER('%${cleanKw}%')`);
  }

  const params = new URLSearchParams({
    where: whereClauses.join(' AND '),
    outFields: '*',
    outSR: '4326',
    f: 'geojson',
    resultRecordCount: String(Math.max(1, Math.min(100, limit))),
  });

  if (Array.isArray(bbox) && bbox.length === 4) {
    params.set('geometry', bbox.join(','));
    params.set('geometryType', 'esriGeometryEnvelope');
    params.set('inSR', '4326');
    params.set('spatialRel', 'esriSpatialRelIntersects');
  }

  return `${endpoint}/query?${params.toString()}`;
}

/**
 * Ray-casting point-in-ring test for spatial interchange merging on live NHLE queries.
 */
function pointInRing(lng, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect =
      yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointInGeoJsonPolygon(lng, lat, geometry) {
  if (!geometry || !geometry.coordinates) return false;
  if (geometry.type === 'Polygon') {
    const [outer, ...holes] = geometry.coordinates;
    if (!outer || !pointInRing(lng, lat, outer)) return false;
    return !holes.some((h) => pointInRing(lng, lat, h));
  }
  if (geometry.type === 'MultiPolygon') {
    return geometry.coordinates.some((poly) => {
      const [outer, ...holes] = poly;
      if (!outer || !pointInRing(lng, lat, outer)) return false;
      return !holes.some((h) => pointInRing(lng, lat, h));
    });
  }
  return false;
}

/**
 * Fetch live records from Historic England's 2026 Heritage at Risk Register FeatureServer.
 * Accepts either a preset `bboxId` OR an explicit `customBbox` (`[minLng, minLat, maxLng, maxLat]`).
 */
export async function fetchLiveHeritageAtRisk({
  bboxId = 'central-london',
  customBbox = null,
  customLabel = '',
  customCounty = 'England',
  customRegion = 'England',
  keyword = '',
  maxTotal = 55,
  signal,
} = {}) {
  const area = customBbox
    ? {
        label: customLabel || 'Current Map View',
        county: customCounty,
        region: customRegion,
        bbox: customBbox,
      }
    : NHLE_LIVE_BBOXES.find((b) => b.id === bboxId) || NHLE_LIVE_BBOXES[0];

  let data = null;
  let lastErr = null;
  for (const endpoint of [HAR_2026_POINTS_LAYER, HAR_2025_POINTS_LAYER]) {
    try {
      const url = buildHarQueryUrl({ bbox: area.bbox, keyword, limit: maxTotal, endpoint });
      const res = await fetch(url, { signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (json.error) throw new Error(json.error.message || 'ArcGIS HAR error');
      data = json;
      break;
    } catch (err) {
      if (err?.name === 'AbortError') throw err;
      lastErr = err;
    }
  }

  if (!data) {
    throw new Error(
      lastErr?.message || 'Unable to reach Historic England Heritage at Risk Register FeatureServer.'
    );
  }

  const features = Array.isArray(data.features) ? data.features : [];
  const byEntry = new Map();

  features.forEach((feat, idx) => {
    const p = feat.properties || {};
    const coords = extractCentroid(feat.geometry);
    if (!coords) return;

    const listEntry = String(p.List_Entry ?? p.OBJECTID ?? `HAR-${idx + 1}`).trim();
    const rawName = String(p.EntryName || `Heritage at Risk Entry ${listEntry}`).trim();
    const shortName = rawName.length > 34 ? `${rawName.slice(0, 32).trimEnd()}…` : rawName;
    const category = String(p.HeritageCa || 'Listed Building').trim();
    const riskMethod = String(p.Risk_Metho || 'Heritage at Risk assessment').trim();
    const harUrl = p.URL || `https://historicengland.org.uk/listing/the-list/list-entry/${listEntry}`;

    const normalised = normaliseNhleRecord(
      {
        listEntry,
        name: rawName,
        shortName,
        designations: [category],
        grade: category,
        county: area.county,
        district: area.label,
        parish: 'See Heritage at Risk Register',
        region: area.region,
        ngr: '—',
        lat: coords[1],
        lng: coords[0],
        atRisk: true,
        riskNote: `Live Historic England 2026 Heritage at Risk Register (${category} · ${riskMethod}).`,
        hyperlink: /^\d+$/.test(listEntry)
          ? `https://historicengland.org.uk/listing/the-list/list-entry/${listEntry}`
          : harUrl,
        linkedArtUrl: harUrl,
        summary: `${rawName} appears on Historic England’s live 2026 Heritage at Risk Register under ${category} (${riskMethod}). Use the official Historic England List and Heritage at Risk Register links below to view full condition assessment, priority category, and conservation progress.`,
      },
      idx
    );

    if (!byEntry.has(normalised.listEntry)) {
      byEntry.set(normalised.listEntry, normalised);
    }
  });

  const records = Array.from(byEntry.values()).slice(0, maxTotal);
  if (records.length === 0) {
    throw new Error(
      `No Heritage at Risk entries matched in ${area.label}${keyword ? ` for “${keyword}”` : ''}.`
    );
  }

  return {
    records,
    areaLabel: area.label,
    sourceLabel: `Live HAR 2026 · ${area.label}${keyword ? ` (“${keyword}”)` : ''} (${records.length} at risk)`,
  };
}

/**
 * Fetch live records from Historic England's NHLE FeatureServer across the selected
 * designation layers and bounding box (preset `bboxId` OR explicit `customBbox`),
 * spatially merging overlapping designations into authentic multi-line interchanges
 * and cross-referencing live 2026 HAR status.
 */
export async function fetchLiveNhleFeatureServer({
  bboxId = 'central-london',
  customBbox = null,
  customLabel = '',
  customCounty = 'England',
  customRegion = 'England',
  layerIds = ['grade-i', 'scheduled-monument', 'park-garden', 'world-heritage'],
  keyword = '',
  maxTotal = 65,
  signal,
} = {}) {
  const area = customBbox
    ? {
        label: customLabel || 'Current Map View',
        county: customCounty,
        region: customRegion,
        bbox: customBbox,
      }
    : NHLE_LIVE_BBOXES.find((b) => b.id === bboxId) || NHLE_LIVE_BBOXES[0];
  const selectedLayers = NHLE_LIVE_LAYERS.filter((l) => layerIds.includes(l.id));
  if (selectedLayers.length === 0) {
    throw new Error('Select at least one NHLE layer to query.');
  }

  const perLayerLimit = Math.max(8, Math.ceil(maxTotal / selectedLayers.length) + 4);

  const layerResults = await Promise.allSettled(
    selectedLayers.map(async (layerConfig) => {
      const url = buildFeatureServerQueryUrl({
        layerConfig,
        bbox: area.bbox,
        keyword,
        limit: perLayerLimit,
      });

      const res = await fetch(url, { signal });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} querying ${layerConfig.label}`);
      }
      const data = await res.json();
      if (data.error) {
        throw new Error(data.error.message || `ArcGIS error on ${layerConfig.label}`);
      }
      return {
        layerConfig,
        features: Array.isArray(data.features) ? data.features : [],
      };
    })
  );

  const byListEntry = new Map();
  const polygonEnclosures = []; // { desId, geometry } for spatial point-in-polygon interchange merging
  let succeededLayers = 0;
  let lastError = null;

  layerResults.forEach((settled) => {
    if (settled.status !== 'fulfilled') {
      lastError = settled.reason;
      return;
    }
    succeededLayers += 1;
    const { layerConfig, features } = settled.value;

    features.forEach((feat, idx) => {
      const props = feat.properties || feat.attributes || {};
      if (feat.geometry && /Polygon/i.test(feat.geometry.type)) {
        polygonEnclosures.push({ desId: layerConfig.id, geometry: feat.geometry });
      }
      const coords = extractCentroid(feat.geometry);
      let lng = coords ? coords[0] : Number(props.Longitude ?? props.lng);
      let lat = coords ? coords[1] : Number(props.Latitude ?? props.lat);

      if ((!Number.isFinite(lat) || !Number.isFinite(lng)) && props.Easting && props.Northing) {
        const conv = osgbToWgs84(Number(props.Easting), Number(props.Northing));
        lat = conv.lat;
        lng = conv.lng;
      }

      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

      const listEntry = String(
        props.ListEntry ?? props.LISTENTRY ?? props.OBJECTID ?? `${layerConfig.id}-${idx}`
      ).trim();

      const rawName = String(props.Name ?? props.NAME ?? `NHLE Site ${listEntry}`).trim();
      const shortName =
        rawName.length > 34 ? `${rawName.slice(0, 32).trimEnd()}…` : rawName;
      const listDateText = formatArcGisDate(props.ListDate ?? props.LISTDATE);
      const ngr = String(props.NGR ?? props.ngr ?? '—').trim();
      const grade = String(props.Grade ?? props.GRADE ?? layerConfig.defaultGrade).trim();
      const hyperlink =
        props.Hyperlink ??
        props.HYPERLINK ??
        `https://historicengland.org.uk/listing/the-list/list-entry/${listEntry}`;

      const normalised = normaliseNhleRecord(
        {
          listEntry,
          name: rawName,
          shortName,
          designations: [layerConfig.id],
          grade,
          dateText: listDateText,
          county: props.County ?? props.COUNTY ?? area.county,
          district: props.District ?? props.DISTRICT ?? area.label,
          parish: props.Parish ?? props.PARISH ?? 'See Official List Entry',
          region: area.region,
          ngr,
          lat,
          lng,
          atRisk: false,
          hyperlink,
          summary: `${rawName} is a live statutory entry fetched directly from Historic England’s National Heritage List for England ArcGIS FeatureServer (Layer: ${layerConfig.label}${listDateText ? `, ${listDateText}` : ''}${ngr && ngr !== '—' ? `, NGR ${ngr}` : ''}). Open the Official NHLE Entry link below for the complete architectural description, statutory map boundary, and conservation history.`,
        },
        idx
      );

      const existing = byListEntry.get(normalised.listEntry);
      if (existing) {
        byListEntry.set(normalised.listEntry, {
          ...existing,
          designations: Array.from(
            new Set([...existing.designations, ...normalised.designations])
          ),
        });
      } else {
        byListEntry.set(normalised.listEntry, normalised);
      }
    });
  });

  if (succeededLayers === 0) {
    throw new Error(
      lastError?.message ||
        'Unable to reach Historic England ArcGIS FeatureServer. Check network connectivity or try a regional preset pack.'
    );
  }

  let records = Array.from(byListEntry.values()).slice(0, maxTotal);
  if (records.length === 0) {
    throw new Error(
      `No NHLE records matched in ${area.label}${keyword ? ` for “${keyword}”` : ''}. Try broadening the area or clearing the keyword.`
    );
  }

  // Spatial point-in-polygon interchange enrichment:
  // If a Listed Building or Monument falls inside a returned Park & Garden, Battlefield,
  // Scheduled Monument, or World Heritage Site polygon, attach that designation so true
  // multi-designation interchange hubs appear automatically on live queries!
  if (polygonEnclosures.length > 0) {
    records = records.map((rec) => {
      const desSet = new Set(rec.designations);
      for (let i = 0; i < polygonEnclosures.length; i += 1) {
        const enc = polygonEnclosures[i];
        if (desSet.has(enc.desId)) continue;
        if (pointInGeoJsonPolygon(rec.lng, rec.lat, enc.geometry)) {
          desSet.add(enc.desId);
        }
      }
      if (desSet.size === rec.designations.length) return rec;
      return { ...rec, designations: Array.from(desSet) };
    });
  }

  // Non-blocking enrichment: flag any fetched List Entries that appear on the live 2026 HAR Register
  const numericIds = records
    .map((r) => Number(r.listEntry))
    .filter(Number.isFinite);
  if (numericIds.length > 0) {
    try {
      const harCheckUrl = `${HAR_2026_POINTS_LAYER}/query?where=${encodeURIComponent(
        `List_Entry IN (${numericIds.join(',')})`
      )}&outFields=List_Entry,HeritageCa,Risk_Metho,URL&f=json`;
      const harRes = await fetch(harCheckUrl, { signal });
      if (harRes.ok) {
        const harJson = await harRes.json();
        const harLookup = new Map();
        (harJson.features || []).forEach((f) => {
          const a = f.attributes || {};
          if (a.List_Entry) harLookup.set(String(a.List_Entry), a);
        });
        if (harLookup.size > 0) {
          records = records.map((r) => {
            const match = harLookup.get(r.listEntry);
            if (!match) return r;
            return {
              ...r,
              atRisk: true,
              riskNote: `Flagged on Historic England’s 2026 Heritage at Risk Register (${match.HeritageCa || r.grade}${match.Risk_Metho ? ` · ${match.Risk_Metho}` : ''}).`,
              linkedArtUrl: match.URL || r.linkedArtUrl,
            };
          });
        }
      }
    } catch {
      // Ignore HAR cross-check failure so primary NHLE results still load smoothly
    }
  }

  return {
    records,
    areaLabel: area.label,
    layersQueried: selectedLayers.length,
    sourceLabel: `Live NHLE · ${area.label}${keyword ? ` (“${keyword}”)` : ''} (${records.length} sites)`,
  };
}

const polygonCache = createSessionCache('statutory-polygon', 60);

/**
 * Fetch Historic England's official statutory polygon footprint for a given NHLE List Entry Number.
 * Queries polygon layers 3 (Listed Buildings), 6 (Scheduled Monuments), 7 (Parks & Gardens),
 * 8 (Battlefields), 9 (Protected Wrecks), and 10 (World Heritage Sites).
 */
export async function fetchStationStatutoryPolygon(listEntry, signal) {
  const num = Number(listEntry);
  if (!Number.isFinite(num)) return null;
  const cacheKey = String(num);
  const cached = polygonCache.get(cacheKey);
  if (cached.hit) return cached.value;

  const polygonLayers = [6, 7, 10, 8, 9, 3];
  const results = await Promise.allSettled(
    polygonLayers.map(async (layerId) => {
      const url = `${NHLE_FEATURESERVER_BASE}/${layerId}/query?where=ListEntry=${num}&outFields=ListEntry,Name&outSR=4326&f=geojson&resultRecordCount=3`;
      const res = await fetch(url, { signal });
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data.features) ? data.features : [];
    })
  );

  const features = [];
  results.forEach((r) => {
    if (r.status === 'fulfilled') {
      r.value.forEach((f) => {
        if (f.geometry && /Polygon/i.test(f.geometry.type)) {
          features.push(f);
        }
      });
    }
  });

  const fc = features.length > 0 ? { type: 'FeatureCollection', features } : null;
  polygonCache.set(cacheKey, fc);
  return fc;
}
