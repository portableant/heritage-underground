import { useCallback, useMemo } from 'react';

const MAP_BOUNDS_LAYER_IDS = [
  'grade-i',
  'grade-ii-star',
  'scheduled-monument',
  'park-garden',
  'world-heritage',
];

/**
 * Wraps useNhleData loaders with unified post-load state resets, viewport fitting,
 * and toast notifications.
 */
export function useDatasetActions(nhleData, onDatasetLoaded) {
  const {
    loadPreset,
    loadLiveHistoricEngland,
    loadLiveHeritageAtRisk,
    loadByPostcodeOrPlace,
    loadNearCoordinates,
    loadFromFile,
    resetToSample,
  } = nhleData;

  const runLoader = useCallback(
    async (loader, arg, formatMessage) => {
      const res = await loader(arg);
      if (res?.ok) onDatasetLoaded(formatMessage(res));
      return res;
    },
    [onDatasetLoaded]
  );

  const selectPreset = useCallback(
    (presetId) =>
      runLoader(loadPreset, presetId, (res) => `Loaded ${res.label} (${res.count} sites)`),
    [runLoader, loadPreset]
  );

  const fetchLiveNhle = useCallback(
    (options) =>
      runLoader(
        loadLiveHistoricEngland,
        options,
        (res) => `Fetched ${res.count} live NHLE sites from ${res.label}`
      ),
    [runLoader, loadLiveHistoricEngland]
  );

  const fetchLiveHar = useCallback(
    (options) =>
      runLoader(
        loadLiveHeritageAtRisk,
        options,
        (res) => `Fetched ${res.count} live 2026 Heritage at Risk sites in ${res.label}`
      ),
    [runLoader, loadLiveHeritageAtRisk]
  );

  const fetchByPostcode = useCallback(
    (options) =>
      runLoader(
        loadByPostcodeOrPlace,
        options,
        (res) => `Built local tube map for ${res.label} (${res.count} sites)`
      ),
    [runLoader, loadByPostcodeOrPlace]
  );

  const fetchNearMe = useCallback(
    (options) =>
      runLoader(
        loadNearCoordinates,
        options,
        (res) => `Built local tube map near you (${res.count} sites)`
      ),
    [runLoader, loadNearCoordinates]
  );

  const fetchMapBounds = useCallback(
    (bbox) =>
      runLoader(
        loadLiveHistoricEngland,
        {
          customBbox: bbox,
          customLabel: 'Map Viewport',
          layerIds: MAP_BOUNDS_LAYER_IDS,
          maxTotal: 65,
        },
        (res) => `Loaded ${res.count} live NHLE sites in current map view`
      ),
    [runLoader, loadLiveHistoricEngland]
  );

  const uploadFile = useCallback(
    (file) => runLoader(loadFromFile, file, (res) => `Loaded ${res.label} (${res.count} sites)`),
    [runLoader, loadFromFile]
  );

  const resetSample = useCallback(
    () => runLoader(resetToSample, undefined, () => 'Restored England Highlights dataset'),
    [runLoader, resetToSample]
  );

  return useMemo(
    () => ({
      selectPreset,
      fetchLiveNhle,
      fetchLiveHar,
      fetchByPostcode,
      fetchNearMe,
      fetchMapBounds,
      uploadFile,
      resetSample,
    }),
    [
      selectPreset,
      fetchLiveNhle,
      fetchLiveHar,
      fetchByPostcode,
      fetchNearMe,
      fetchMapBounds,
      uploadFile,
      resetSample,
    ]
  );
}
