import { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import { normaliseNhleRecord, parseNhleInput } from '../utils/nhleSchema.js';
import { REGIONAL_PRESETS } from '../utils/regionalPresets.js';
import {
  fetchLiveNhleFeatureServer,
  fetchLiveHeritageAtRisk,
} from '../utils/historicEnglandApi.js';
import { resolveUkLocation, bboxFromCenterRadius } from '../utils/postcodesApi.js';

const DEFAULT_LOCAL_LAYERS = [
  'grade-i',
  'grade-ii-star',
  'scheduled-monument',
  'park-garden',
  'world-heritage',
];

let cachedSampleRecords = null;

async function getSampleRecords() {
  if (cachedSampleRecords) return cachedSampleRecords;
  const { SAMPLE_NHLE_DATA } = await import('../utils/sampleNhleData.js');
  cachedSampleRecords = SAMPLE_NHLE_DATA.map((rec, idx) => normaliseNhleRecord(rec, idx));
  return cachedSampleRecords;
}

/**
 * Zero-backend NHLE dataset loader hook.
 * Lazily code-splits the default national highlights dataset into its own chunk so
 * initial app boot stays lean (and deep-linked regional presets skip loading it altogether).
 */
export function useNhleData(initialPresetId = 'national-highlights') {
  const [records, setRecords] = useState([]);
  const [activePresetId, setActivePresetId] = useState(initialPresetId || 'national-highlights');
  const [sourceLabel, setSourceLabel] = useState('Loading England Highlights…');
  const [sourceType, setSourceType] = useState('preset'); // 'preset' | 'live' | 'file'
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const abortRef = useRef(null);

  const cancelInFlight = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  }, []);

  /**
   * Shared async loader wrapper managing AbortController lifecycle, loading state, and error handling.
   */
  const runLoad = useCallback(
    async (taskFn, fallbackError) => {
      cancelInFlight();
      const controller = new AbortController();
      abortRef.current = controller;
      setIsLoading(true);
      setError(null);

      try {
        const res = await taskFn(controller.signal);
        if (controller.signal.aborted) return false;
        setRecords(res.records);
        setActivePresetId(res.presetId);
        setSourceLabel(res.sourceLabel);
        setSourceType(res.sourceType);
        setIsLoading(false);
        return { ok: true, label: res.toastLabel, count: res.records.length };
      } catch (err) {
        if (err?.name === 'AbortError') return false;
        setError(err instanceof Error ? err.message : fallbackError);
        setIsLoading(false);
        return false;
      }
    },
    [cancelInFlight]
  );

  const loadPreset = useCallback(
    async (presetId) => {
      const preset = REGIONAL_PRESETS.find((p) => p.id === presetId);
      if (!preset) return false;

      if (!preset.path) {
        return runLoad(async () => {
          const sample = await getSampleRecords();
          return {
            records: sample,
            presetId: preset.id,
            sourceLabel: `${preset.name} (${sample.length} sites)`,
            sourceType: 'preset',
            toastLabel: preset.name,
          };
        }, 'Failed to load England Highlights dataset.');
      }

      return runLoad(async (signal) => {
        const res = await fetch(preset.path, { signal });
        if (!res.ok) throw new Error(`Could not load preset pack (${res.status}).`);
        const parsed = parseNhleInput(await res.text(), preset.path);
        return {
          records: parsed,
          presetId: preset.id,
          sourceLabel: `${preset.name} (${parsed.length} sites)`,
          sourceType: 'preset',
          toastLabel: preset.name,
        };
      }, 'Failed to load regional preset.');
    },
    [runLoad]
  );

  // Load initial dataset (default national highlights OR deep-linked regional preset) once on mount
  const didBootRef = useRef(false);
  useEffect(() => {
    if (didBootRef.current) return;
    didBootRef.current = true;
    const bootId = REGIONAL_PRESETS.some((p) => p.id === initialPresetId)
      ? initialPresetId
      : 'national-highlights';
    loadPreset(bootId);
  }, [initialPresetId, loadPreset]);

  const loadLiveHistoricEngland = useCallback(
    (options) =>
      runLoad(async (signal) => {
        const result = await fetchLiveNhleFeatureServer({ ...options, signal });
        return {
          records: result.records,
          presetId: 'live-api',
          sourceLabel: result.sourceLabel,
          sourceType: 'live',
          toastLabel: result.areaLabel,
        };
      }, 'Failed to query Historic England FeatureServer.'),
    [runLoad]
  );

  const loadLiveHeritageAtRisk = useCallback(
    (options) =>
      runLoad(async (signal) => {
        const result = await fetchLiveHeritageAtRisk({ ...options, signal });
        return {
          records: result.records,
          presetId: 'live-har',
          sourceLabel: result.sourceLabel,
          sourceType: 'live',
          toastLabel: result.areaLabel,
        };
      }, 'Failed to query Historic England 2026 Heritage at Risk Register.'),
    [runLoad]
  );

  const loadByPostcodeOrPlace = useCallback(
    ({ query, radiusKm = 5, layerIds = DEFAULT_LOCAL_LAYERS, harOnly = false }) =>
      runLoad(async (signal) => {
        const loc = await resolveUkLocation(query, radiusKm, signal);
        const common = {
          customBbox: loc.bbox,
          customLabel: `${loc.label} (${radiusKm} km)`,
          customCounty: loc.county,
          customRegion: loc.region,
          signal,
        };
        const result = harOnly
          ? await fetchLiveHeritageAtRisk({ ...common, maxTotal: 55 })
          : await fetchLiveNhleFeatureServer({ ...common, layerIds, maxTotal: 65 });
        return {
          records: result.records,
          presetId: 'live-local',
          sourceLabel: result.sourceLabel,
          sourceType: 'live',
          toastLabel: loc.label,
        };
      }, 'Could not build local heritage tube map for that location.'),
    [runLoad]
  );

  const loadNearCoordinates = useCallback(
    ({ lat, lng, radiusKm = 5, layerIds = DEFAULT_LOCAL_LAYERS, label = 'Your Location' }) =>
      runLoad(async (signal) => {
        const customBbox = bboxFromCenterRadius(lat, lng, radiusKm);
        const result = await fetchLiveNhleFeatureServer({
          customBbox,
          customLabel: `${label} (${radiusKm} km)`,
          layerIds,
          maxTotal: 65,
          signal,
        });
        return {
          records: result.records,
          presetId: 'live-local',
          sourceLabel: result.sourceLabel,
          sourceType: 'live',
          toastLabel: `${label} (${radiusKm} km)`,
        };
      }, 'No NHLE heritage sites found near your current location.'),
    [runLoad]
  );

  const loadFromFile = useCallback(
    (file) => {
      if (!file) return Promise.resolve(false);
      return runLoad(async () => {
        const parsed = parseNhleInput(await file.text(), file.name);
        return {
          records: parsed,
          presetId: 'custom-file',
          sourceLabel: `${file.name} (${parsed.length} sites)`,
          sourceType: 'file',
          toastLabel: file.name,
        };
      }, 'Failed to parse uploaded NHLE file.');
    },
    [runLoad]
  );

  const loadFromUrl = useCallback(
    (url) => {
      if (!url) return Promise.resolve(false);
      return runLoad(async (signal) => {
        const res = await fetch(url, { signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}: Could not load ${url}`);
        const parsed = parseNhleInput(await res.text(), url);
        return {
          records: parsed,
          presetId: 'remote-url',
          sourceLabel: `Remote dataset (${parsed.length} sites)`,
          sourceType: 'live',
          toastLabel: url,
        };
      }, 'Failed to fetch remote NHLE dataset.');
    },
    [runLoad]
  );

  const resetToSample = useCallback(() => loadPreset('national-highlights'), [loadPreset]);

  const clearError = useCallback(() => setError(null), []);

  const facets = useMemo(() => {
    const counties = new Set();
    const regions = new Set();
    const districts = new Set();
    records.forEach((r) => {
      if (r.county) counties.add(r.county);
      if (r.region) regions.add(r.region);
      if (r.district) districts.add(r.district);
    });
    return {
      counties: Array.from(counties).sort((a, b) => a.localeCompare(b)),
      regions: Array.from(regions).sort((a, b) => a.localeCompare(b)),
      districts: Array.from(districts).sort((a, b) => a.localeCompare(b)),
    };
  }, [records]);

  return {
    records,
    activePresetId,
    sourceLabel,
    sourceType,
    isCustomData: activePresetId !== 'national-highlights',
    isLoading,
    error,
    facets,
    loadPreset,
    loadLiveHistoricEngland,
    loadLiveHeritageAtRisk,
    loadByPostcodeOrPlace,
    loadNearCoordinates,
    loadFromFile,
    loadFromUrl,
    resetToSample,
    clearError,
  };
}
