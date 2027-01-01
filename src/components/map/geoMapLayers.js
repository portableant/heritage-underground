import { getLineColor } from '../../utils/colours.js';
import { getSchematicPalette } from './svgTheme.js';

const EMPTY_FC = { type: 'FeatureCollection', features: [] };

export function buildLinesGeoJson(layout, enabledLines, hideInactiveLines, isDark, activeJourney) {
  const features = [];
  const hasJourney = Boolean(activeJourney && activeJourney.legs?.length > 0);
  const stationById = new Map(layout.stations.map((s) => [s.id, s]));

  layout.lines.forEach((line) => {
    const isEnabled = enabledLines.has(line.id);
    if (!isEnabled && hideInactiveLines) return;
    const coords = (line.stationIds || [])
      .map((sid) => stationById.get(sid))
      .filter(Boolean)
      .map((s) => [s.lng, s.lat]);
    if (coords.length < 2) return;

    const inJourney = hasJourney && activeJourney.lineIds.has(line.id);
    features.push({
      type: 'Feature',
      properties: {
        id: line.id,
        name: line.name,
        color: getLineColor(line.id, isDark),
        opacity: !isEnabled ? 0.14 : hasJourney ? (inJourney ? 0.95 : 0.18) : 0.88,
        width: inJourney ? 5.5 : 3.8,
      },
      geometry: { type: 'LineString', coordinates: coords },
    });
  });

  if (hasJourney) {
    activeJourney.legPolylines.forEach((leg, idx) => {
      if (leg.stations.length < 2) return;
      features.push({
        type: 'Feature',
        properties: {
          id: `journey-${idx}`,
          name: 'Planned Journey',
          color: getLineColor(leg.lineId, isDark),
          opacity: 1,
          width: 7,
          isJourney: true,
        },
        geometry: {
          type: 'LineString',
          coordinates: leg.stations.map((s) => [s.lng, s.lat]),
        },
      });
    });
  }

  return { type: 'FeatureCollection', features };
}

export function buildStationsGeoJson(
  layout,
  visibleStationIds,
  hideInactiveLines,
  selectedStation,
  isDark,
  activeJourney
) {
  const hasJourney = Boolean(activeJourney && activeJourney.stationIds?.size > 0);
  const features = [];

  layout.stations.forEach((s) => {
    const isVisible = visibleStationIds.has(s.id);
    if (!isVisible && hideInactiveLines) return;
    const inJourney = hasJourney && activeJourney.stationIds.has(s.id);

    features.push({
      type: 'Feature',
      properties: {
        id: s.id,
        name: s.shortName || s.name,
        listEntry: s.listEntry,
        color: getLineColor(s.primaryLineId, isDark),
        isInterchange: s.isInterchange ? 1 : 0,
        atRisk: s.atRisk && isVisible ? 1 : 0,
        isSelected: selectedStation?.id === s.id ? 1 : 0,
        inJourney: inJourney ? 1 : 0,
        opacity: !isVisible ? 0.18 : hasJourney && !inJourney ? 0.28 : 1,
      },
      geometry: { type: 'Point', coordinates: [s.lng, s.lat] },
    });
  });

  return { type: 'FeatureCollection', features };
}

/**
 * Registers the NHLE GeoJSON sources and MapLibre vector layers for lines,
 * Heritage at Risk halos, selection rings, station roundels, and labels.
 */
export function setupNhleMapLayers(map, isDark) {
  const palette = getSchematicPalette(isDark);

  for (const id of ['nhle-lines', 'nhle-stations']) {
    if (!map.getSource(id)) {
      map.addSource(id, { type: 'geojson', data: EMPTY_FC });
    }
  }

  const layers = [
    {
      id: 'nhle-lines-casing',
      type: 'line',
      source: 'nhle-lines',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': palette.casing,
        'line-width': ['+', ['get', 'width'], 3],
        'line-opacity': ['get', 'opacity'],
      },
    },
    {
      id: 'nhle-lines-stroke',
      type: 'line',
      source: 'nhle-lines',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': ['get', 'color'],
        'line-width': ['get', 'width'],
        'line-opacity': ['get', 'opacity'],
      },
    },
    {
      id: 'nhle-stations-risk',
      type: 'circle',
      source: 'nhle-stations',
      filter: ['==', ['get', 'atRisk'], 1],
      paint: {
        'circle-radius': ['case', ['==', ['get', 'isInterchange'], 1], 14, 11],
        'circle-color': 'rgba(239, 68, 68, 0.22)',
        'circle-stroke-color': '#DC2626',
        'circle-stroke-width': 2,
      },
    },
    {
      id: 'nhle-stations-selected',
      type: 'circle',
      source: 'nhle-stations',
      filter: ['==', ['get', 'isSelected'], 1],
      paint: {
        'circle-radius': 16,
        'circle-color': 'rgba(14, 165, 233, 0.16)',
        'circle-stroke-color': palette.selectionStroke,
        'circle-stroke-width': 2.5,
      },
    },
    {
      id: 'nhle-stations-dots',
      type: 'circle',
      source: 'nhle-stations',
      paint: {
        'circle-radius': ['case', ['==', ['get', 'isInterchange'], 1], 7.5, 5.5],
        'circle-color': palette.ringFill,
        'circle-stroke-color': [
          'case',
          ['==', ['get', 'isInterchange'], 1],
          palette.ringStroke,
          ['get', 'color'],
        ],
        'circle-stroke-width': ['case', ['==', ['get', 'isInterchange'], 1], 3, 2.8],
        'circle-opacity': ['get', 'opacity'],
        'circle-stroke-opacity': ['get', 'opacity'],
      },
    },
    {
      id: 'nhle-stations-core',
      type: 'circle',
      source: 'nhle-stations',
      filter: ['==', ['get', 'isInterchange'], 1],
      paint: {
        'circle-radius': 2.6,
        'circle-color': ['get', 'color'],
        'circle-opacity': ['get', 'opacity'],
      },
    },
    {
      id: 'nhle-stations-labels',
      type: 'symbol',
      source: 'nhle-stations',
      layout: {
        'text-field': ['get', 'name'],
        'text-size': 11.5,
        'text-offset': [0, 1.35],
        'text-anchor': 'top',
        'text-max-width': 12,
      },
      paint: {
        'text-color': palette.labelFill,
        'text-halo-color': palette.casing,
        'text-halo-width': 2,
        'text-opacity': ['get', 'opacity'],
      },
    },
  ];

  layers.forEach((layer) => {
    if (!map.getLayer(layer.id)) {
      map.addLayer(layer);
    }
  });
}
