import React, { useState } from 'react';
import { Radio, Loader2, Navigation, AlertTriangle, LocateFixed } from 'lucide-react';
import { getLineColor } from '../../utils/colours.js';
import { NHLE_LIVE_BBOXES, NHLE_LIVE_LAYERS } from '../../utils/historicEnglandApi.js';
import { CollapsibleSection } from '../ui/CollapsibleSection.jsx';
import { FORM_LABEL, PANEL_INPUT } from '../ui/chromeStyles.js';
import { SelectDropdown } from '../ui/SelectDropdown.jsx';

const DEFAULT_LIVE_LAYERS = ['grade-i', 'scheduled-monument', 'park-garden', 'world-heritage'];
const RADIUS_OPTIONS = [2, 5, 10, 20].map((km) => ({ value: km, label: `${km} km` }));
const BBOX_OPTIONS = NHLE_LIVE_BBOXES.map((b) => ({ value: b.id, label: b.label }));

/**
 * Collapsible panel for UK Postcode/Town local tube maps and direct Historic England
 * NHLE & 2026 Heritage at Risk ArcGIS FeatureServer queries.
 */
export function LiveNhlePanel({
  isDark,
  isLoadingData,
  onFetchLiveNhle,
  onFetchLiveHar,
  onFetchByPostcode,
  onFetchNearMe,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [postcodeQuery, setPostcodeQuery] = useState('');
  const [postcodeRadiusKm, setPostcodeRadiusKm] = useState(5);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState(null);
  const [liveBboxId, setLiveBboxId] = useState('central-london');
  const [liveKeyword, setLiveKeyword] = useState('');
  const [liveLayerIds, setLiveLayerIds] = useState(() => new Set(DEFAULT_LIVE_LAYERS));

  const handleUseMyLocation = () => {
    setGeoError(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoError('Geolocation is not supported by this browser.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        onFetchNearMe?.({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          radiusKm: postcodeRadiusKm,
          layerIds: Array.from(liveLayerIds),
        });
      },
      (err) => {
        setLocating(false);
        setGeoError(
          err.code === 1
            ? 'Location permission denied. Enter a UK postcode instead.'
            : 'Could not determine your location. Try entering a UK postcode.'
        );
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
    );
  };

  const toggleLiveLayer = (id) => {
    setLiveLayerIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        if (next.size > 1) next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handlePostcodeSubmit = (e) => {
    e.preventDefault();
    if (!postcodeQuery.trim()) return;
    onFetchByPostcode?.({
      query: postcodeQuery.trim(),
      radiusKm: postcodeRadiusKm,
      layerIds: Array.from(liveLayerIds),
    });
  };

  const handleLiveSubmit = (e) => {
    e.preventDefault();
    onFetchLiveNhle?.({
      bboxId: liveBboxId,
      layerIds: Array.from(liveLayerIds),
      keyword: liveKeyword,
      maxTotal: 65,
    });
  };

  return (
    <CollapsibleSection
      isOpen={isOpen}
      onToggle={() => setIsOpen((v) => !v)}
      icon={Radio}
      title="Local Postcode & Live NHLE API"
      tone="emerald"
      bodyClassName="space-y-3"
    >
      {/* UK Postcode / Town -> Instant Local Tube Map */}
      <form
        onSubmit={handlePostcodeSubmit}
        className="space-y-2 border-b border-slate-200/80 pb-3 dark:border-slate-800"
      >
        <label
          htmlFor="postcode-local-input"
          className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300"
        >
          <Navigation className="h-3 w-3" />
          My Local Tube Map (UK Postcode / Town)
        </label>
        <div className="flex gap-1.5">
          <input
            id="postcode-local-input"
            type="text"
            value={postcodeQuery}
            onChange={(e) => setPostcodeQuery(e.target.value)}
            placeholder="e.g. YO1 7HH, Bath, SW1A…"
            className={`${PANEL_INPUT} min-w-0 flex-1`}
          />
          <SelectDropdown
            ariaLabel="Search radius"
            value={postcodeRadiusKm}
            options={RADIUS_OPTIONS}
            onChange={(val) => setPostcodeRadiusKm(Number(val))}
            variant="compact"
            minMenuWidth={92}
            className="shrink-0"
          />
        </div>
        <div className="grid grid-cols-1 gap-1.5">
          <button
            type="submit"
            disabled={isLoadingData || !postcodeQuery.trim()}
            className="focus-ring flex w-full items-center justify-center gap-1.5 rounded-lg bg-tube-ink px-3 py-1.5 text-xs font-bold text-white transition hover:bg-slate-800 disabled:opacity-50 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
          >
            {isLoadingData ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Building Local Map…
              </>
            ) : (
              <>
                <Navigation className="h-3.5 w-3.5" />
                Generate Local Tube Map
              </>
            )}
          </button>

          {onFetchNearMe && (
            <button
              type="button"
              disabled={isLoadingData || locating}
              onClick={handleUseMyLocation}
              className="focus-ring flex w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-300/90 bg-white px-3 py-1.5 text-xs font-bold text-emerald-800 transition hover:bg-emerald-50 disabled:opacity-50 dark:border-emerald-700/70 dark:bg-slate-900 dark:text-emerald-300 dark:hover:bg-emerald-950/60"
            >
              {locating ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Locating…
                </>
              ) : (
                <>
                  <LocateFixed className="h-3.5 w-3.5" />
                  Use My Location ({postcodeRadiusKm} km)
                </>
              )}
            </button>
          )}

          {geoError && (
            <p className="text-[10.5px] font-medium text-rose-600 dark:text-rose-400">
              {geoError}
            </p>
          )}
        </div>
      </form>

      {/* Preset Bounding Box + Live FeatureServer Form */}
      <form onSubmit={handleLiveSubmit} className="space-y-2.5">
        <p className="text-[10px] leading-relaxed text-slate-500 dark:text-slate-400">
          Queries Historic England’s public NHLE &amp; 2026 HAR ArcGIS FeatureServers directly (OGL
          v3.0).
        </p>

        <div>
          <label htmlFor="live-bbox-select" className={FORM_LABEL}>
            Area Bounding Box
          </label>
          <SelectDropdown
            id="live-bbox-select"
            value={liveBboxId}
            options={BBOX_OPTIONS}
            onChange={setLiveBboxId}
            variant="panel"
          />
        </div>

        <div>
          <label htmlFor="live-keyword-input" className={FORM_LABEL}>
            Optional Name Keyword
          </label>
          <input
            id="live-keyword-input"
            type="text"
            value={liveKeyword}
            onChange={(e) => setLiveKeyword(e.target.value)}
            placeholder="e.g. Castle, Abbey, Bridge, Roman…"
            className={PANEL_INPUT}
          />
        </div>

        <div>
          <span className={FORM_LABEL}>FeatureServer Layers</span>
          <div className="flex flex-wrap gap-1">
            {NHLE_LIVE_LAYERS.map((layer) => {
              const active = liveLayerIds.has(layer.id);
              const col = getLineColor(layer.id, isDark);
              return (
                <button
                  key={layer.id}
                  type="button"
                  onClick={() => toggleLiveLayer(layer.id)}
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-bold transition ${
                    active
                      ? 'border-transparent text-white shadow-sm'
                      : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400'
                  }`}
                  style={active ? { backgroundColor: col } : undefined}
                >
                  {layer.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-1.5">
          <button
            type="submit"
            disabled={isLoadingData}
            className="focus-ring flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white transition hover:bg-emerald-800 disabled:opacity-60 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
          >
            {isLoadingData ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Querying Historic England…
              </>
            ) : (
              <>
                <Radio className="h-3.5 w-3.5" />
                Fetch Live NHLE Data
              </>
            )}
          </button>

          <button
            type="button"
            disabled={isLoadingData}
            onClick={() =>
              onFetchLiveHar?.({
                bboxId: liveBboxId,
                keyword: liveKeyword,
                maxTotal: 55,
              })
            }
            className="focus-ring flex w-full items-center justify-center gap-1.5 rounded-lg border border-amber-400/90 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900 transition hover:bg-amber-100 disabled:opacity-60 dark:border-amber-500/60 dark:bg-amber-950/60 dark:text-amber-200 dark:hover:bg-amber-950"
          >
            <AlertTriangle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
            Fetch Live HAR 2026 Register
          </button>
        </div>
      </form>
    </CollapsibleSection>
  );
}
