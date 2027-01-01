import { useEffect } from 'react';

/**
 * Shareable Deep-Link URL Hash State Helpers
 * Encodes active preset, schematic mode, Beck/MapLibre view, theme, filters,
 * selected NHLE station, and journey endpoints in the URL hash (GitHub Pages friendly).
 */

export function readUrlState() {
  if (typeof window === 'undefined') return {};
  const rawHash = window.location.hash.replace(/^#/, '');
  if (!rawHash) return {};

  const params = new URLSearchParams(rawHash);
  return {
    preset: params.get('preset') || undefined,
    mode: params.get('mode') === 'period' ? 'period' : params.get('mode') === 'designation' ? 'designation' : undefined,
    view:
      params.get('view') === 'map'
        ? 'map'
        : params.get('view') === 'split'
          ? 'split'
          : params.get('view') === 'beck'
            ? 'beck'
            : undefined,
    theme: params.get('theme') === 'dark' ? 'dark' : params.get('theme') === 'light' ? 'light' : undefined,
    station: params.get('station') || undefined,
    risk: params.get('risk') === '1',
    hubs: params.get('hubs') === '1',
    area: params.get('area') || undefined,
    from: params.get('from') || undefined,
    to: params.get('to') || undefined,
  };
}

export function writeUrlState({
  preset,
  mode,
  view,
  isDark,
  stationId,
  atRiskOnly,
  interchangesOnly,
  selectedArea,
  journeyFromId,
  journeyToId,
}) {
  if (typeof window === 'undefined') return;
  const params = new URLSearchParams();

  if (preset && preset !== 'national-highlights' && !['live-api', 'custom-file', 'remote-url'].includes(preset)) {
    params.set('preset', preset);
  }
  if (mode && mode !== 'designation') params.set('mode', mode);
  if (view && view !== 'beck') params.set('view', view);
  if (isDark) params.set('theme', 'dark');
  if (stationId) params.set('station', stationId);
  if (atRiskOnly) params.set('risk', '1');
  if (interchangesOnly) params.set('hubs', '1');
  if (selectedArea && selectedArea !== 'all') params.set('area', selectedArea);
  if (journeyFromId) params.set('from', journeyFromId);
  if (journeyToId) params.set('to', journeyToId);

  const hashStr = params.toString();
  const nextUrl = hashStr
    ? `${window.location.pathname}${window.location.search}#${hashStr}`
    : `${window.location.pathname}${window.location.search}`;

  if (window.location.href !== new URL(nextUrl, window.location.origin).href) {
    window.history.replaceState(null, '', nextUrl);
  }
}

export function getShareableUrl() {
  if (typeof window === 'undefined') return '';
  return window.location.href;
}

/**
 * Keeps the browser URL hash synchronized with shareable application state.
 */
export function useUrlStateSync({
  preset,
  mode,
  view,
  isDark,
  stationId,
  atRiskOnly,
  interchangesOnly,
  selectedArea,
  journeyFromId,
  journeyToId,
}) {
  useEffect(() => {
    writeUrlState({
      preset,
      mode,
      view,
      isDark,
      stationId,
      atRiskOnly,
      interchangesOnly,
      selectedArea,
      journeyFromId,
      journeyToId,
    });
  }, [
    preset,
    mode,
    view,
    isDark,
    stationId,
    atRiskOnly,
    interchangesOnly,
    selectedArea,
    journeyFromId,
    journeyToId,
  ]);
}
