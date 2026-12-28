import { useState, useCallback, useMemo, useRef } from 'react';
import { SAMPLE_NHLE_DATA } from '../utils/sampleNhleData.js';
import { normaliseNhleRecord, parseNhleInput } from '../utils/nhleSchema.js';
import { REGIONAL_PRESETS } from '../utils/regionalPresets.js';
import {
  fetchLiveNhleFeatureServer,
  fetchLiveHeritageAtRisk,
} from '../utils/historicEnglandApi.js';
import { resolveUkLocation } from '../utils/postcodesApi.js';

const INITIAL_SAMPLE = SAMPLE_NHLE_DATA.map((rec, idx) => normaliseNhleRecord(rec, idx));

/**
 * Zero-backend NHLE dataset loader hook.
 * Supports:
 * - Instant offline curated national dataset
 * - Regional Preset Packs (`./presets/*.json`)
 * - Live Historic England ArcGIS FeatureServer queries
 * - Local drag-and-drop / file picker uploads (JSON, GeoJSON, CSV)
 */
export function useNhleData() {
  const [records, setRecords] = useState(INITIAL_SAMPLE);
  const [activePresetId, setActivePresetId] = useState('national-highlights');
  const [sourceLabel, setSourceLabel] = useState(
    `England Highlights (${INITIAL_SAMPLE.length} sites)`
  );
  const [sourceType, setSourceType] = useState('preset'); // 'preset' | 'live' | 'file'
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const abortRef = useRef(null);

  const cancelInFlight = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  }, []);

  const loadPreset = useCallback(
    async (presetId) => {
      cancelInFlight();
      const preset = REGIONAL_PRESETS.find((p) => p.id === presetId);
      if (!preset) return false;

      if (!preset.path) {
        setRecords(INITIAL_SAMPLE);
        setActivePresetId(preset.id);
        setSourceLabel(`${preset.name} (${INITIAL_SAMPLE.length} sites)`);
        setSourceType('preset');
        setError(null);
        return { ok: true, label: preset.name, count: INITIAL_SAMPLE.length };
      }

      const controller = new AbortController();
      abortRef.current = controller;
      setIsLoading(true);
      setError(null);

      try {
        const res = await fetch(preset.path, { signal: controller.signal });
        if (!res.ok) {
          throw new Error(`Could not load preset pack (${res.status}).`);
        }
        const text = await res.text();
        const parsed = parseNhleInput(text, preset.path);
        setRecords(parsed);
        setActivePresetId(preset.id);
        setSourceLabel(`${preset.name} (${parsed.length} sites)`);
        setSourceType('preset');
        setIsLoading(false);
        return { ok: true, label: preset.name, count: parsed.length };
      } catch (err) {
        if (err?.name === 'AbortError') return false;
        setError(err instanceof Error ? err.message : 'Failed to load regional preset.');
        setIsLoading(false);
        return false;
      }
    },
    [cancelInFlight]
  );

  const loadLiveHistoricEngland = useCallback(
    async (options) => {
      cancelInFlight();
      const controller = new AbortController();
      abortRef.current = controller;
      setIsLoading(true);
      setError(null);

      try {
        const result = await fetchLiveNhleFeatureServer({
          ...options,
          signal: controller.signal,
        });
        setRecords(result.records);
        setActivePresetId('live-api');
        setSourceLabel(result.sourceLabel);
        setSourceType('live');
        setIsLoading(false);
        return { ok: true, label: result.areaLabel, count: result.records.length };
      } catch (err) {
        if (err?.name === 'AbortError') return false;
        setError(
          err instanceof Error
            ? err.message
            : 'Failed to query Historic England FeatureServer.'
        );
        setIsLoading(false);
        return false;
      }
    },
    [cancelInFlight]
  );

  const loadLiveHeritageAtRisk = useCallback(
    async (options) => {
      cancelInFlight();
      const controller = new AbortController();
      abortRef.current = controller;
      setIsLoading(true);
      setError(null);

      try {
        const result = await fetchLiveHeritageAtRisk({
          ...options,
          signal: controller.signal,
        });
        setRecords(result.records);
        setActivePresetId('live-har');
        setSourceLabel(result.sourceLabel);
        setSourceType('live');
        setIsLoading(false);
        return { ok: true, label: result.areaLabel, count: result.records.length };
      } catch (err) {
        if (err?.name === 'AbortError') return false;
        setError(
          err instanceof Error
            ? err.message
            : 'Failed to query Historic England 2026 Heritage at Risk Register.'
        );
        setIsLoading(false);
        return false;
      }
    },
    [cancelInFlight]
  );

  const loadByPostcodeOrPlace = useCallback(
    async ({
      query,
      radiusKm = 5,
      layerIds = ['grade-i', 'grade-ii-star', 'scheduled-monument', 'park-garden', 'world-heritage'],
      harOnly = false,
    }) => {
      cancelInFlight();
      const controller = new AbortController();
      abortRef.current = controller;
      setIsLoading(true);
      setError(null);

      try {
        const loc = await resolveUkLocation(query, radiusKm, controller.signal);
        const result = harOnly
          ? await fetchLiveHeritageAtRisk({
              customBbox: loc.bbox,
              customLabel: `${loc.label} (${radiusKm} km)`,
              customCounty: loc.county,
              customRegion: loc.region,
              maxTotal: 55,
              signal: controller.signal,
            })
          : await fetchLiveNhleFeatureServer({
              customBbox: loc.bbox,
              customLabel: `${loc.label} (${radiusKm} km)`,
              customCounty: loc.county,
              customRegion: loc.region,
              layerIds,
              maxTotal: 65,
              signal: controller.signal,
            });
        setRecords(result.records);
        setActivePresetId('live-local');
        setSourceLabel(result.sourceLabel);
        setSourceType('live');
        setIsLoading(false);
        return { ok: true, label: loc.label, count: result.records.length };
      } catch (err) {
        if (err?.name === 'AbortError') return false;
        setError(
          err instanceof Error
            ? err.message
            : 'Could not build local heritage tube map for that location.'
        );
        setIsLoading(false);
        return false;
      }
    },
    [cancelInFlight]
  );

  const loadFromFile = useCallback(
    async (file) => {
      if (!file) return false;
      cancelInFlight();
      setIsLoading(true);
      setError(null);
      try {
        const text = await file.text();
        const parsed = parseNhleInput(text, file.name);
        setRecords(parsed);
        setActivePresetId('custom-file');
        setSourceLabel(`${file.name} (${parsed.length} sites)`);
        setSourceType('file');
        setIsLoading(false);
        return { ok: true, label: file.name, count: parsed.length };
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to parse uploaded NHLE file.');
        setIsLoading(false);
        return false;
      }
    },
    [cancelInFlight]
  );

  const loadFromUrl = useCallback(
    async (url) => {
      if (!url) return false;
      cancelInFlight();
      setIsLoading(true);
      setError(null);
      try {
        const res = await fetch(url);
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}: Could not load ${url}`);
        }
        const text = await res.text();
        const parsed = parseNhleInput(text, url);
        setRecords(parsed);
        setActivePresetId('remote-url');
        setSourceLabel(`Remote dataset (${parsed.length} sites)`);
        setSourceType('live');
        setIsLoading(false);
        return { ok: true, label: url, count: parsed.length };
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to fetch remote NHLE dataset.');
        setIsLoading(false);
        return false;
      }
    },
    [cancelInFlight]
  );

  const resetToSample = useCallback(() => {
    cancelInFlight();
    setRecords(INITIAL_SAMPLE);
    setActivePresetId('national-highlights');
    setSourceLabel(`England Highlights (${INITIAL_SAMPLE.length} sites)`);
    setSourceType('preset');
    setError(null);
    setIsLoading(false);
  }, [cancelInFlight]);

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

  const isCustomData = activePresetId !== 'national-highlights';

  return {
    records,
    activePresetId,
    sourceLabel,
    sourceType,
    isCustomData,
    isLoading,
    error,
    facets,
    loadPreset,
    loadLiveHistoricEngland,
    loadLiveHeritageAtRisk,
    loadByPostcodeOrPlace,
    loadFromFile,
    loadFromUrl,
    resetToSample,
    clearError,
  };
}
