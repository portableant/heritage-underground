import React, { useEffect, useRef, useState } from 'react';
import { X, Download, Image as ImageIcon, Sliders } from 'lucide-react';
import { useFocusTrap } from '../hooks/useFocusTrap.js';
import { CHROME_SURFACE_SOLID, FORM_LABEL, PANEL_INPUT } from './ui/chromeStyles.js';
import { SelectDropdown } from './ui/SelectDropdown.jsx';

const PAPER_OPTIONS = [
  { value: 'auto', label: 'Auto Fit', description: 'Tight bounding box around current network' },
  { value: 'a3-landscape', label: 'A3 Landscape (420 × 297 mm)', description: 'Wide editorial poster ratio' },
  { value: 'a2-portrait', label: 'A2 Portrait (420 × 594 mm)', description: 'Tall wall-print poster ratio' },
];

const PNG_SCALE_OPTIONS = [
  { value: 2, label: '2× High-Res (Standard Print)' },
  { value: 3, label: '3× Ultra-Res (Large Poster)' },
];

/**
 * Print-ready Harry Beck Poster Export customizer dialog.
 * Lets users configure poster title, paper aspect ratio, grid/legend inclusion, and resolution.
 */
export function PosterExportModal({
  isOpen,
  defaultTitle,
  showGrid,
  onClose,
  onExportSvg,
  onExportPng,
}) {
  const dialogRef = useRef(null);
  const [title, setTitle] = useState(defaultTitle || 'NHLE Heritage Underground');
  const [paperFormat, setPaperFormat] = useState('auto');
  const [pngScale, setPngScale] = useState(2);
  const [includeLegend, setIncludeLegend] = useState(true);
  const [includeGrid, setIncludeGrid] = useState(showGrid);

  useFocusTrap(dialogRef, isOpen);

  useEffect(() => {
    if (isOpen) {
      setTitle(defaultTitle || 'NHLE Heritage Underground');
      setIncludeGrid(showGrid);
    }
  }, [isOpen, defaultTitle, showGrid]);

  if (!isOpen) return null;

  const options = {
    customTitle: title,
    paperFormat,
    pngScale,
    includeLegend,
    includeGrid,
    filenameBase: title || 'nhle-heritage-underground-poster',
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Customize Beck Poster Export"
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md p-5 ${CHROME_SURFACE_SOLID}`}
      >
        <div className="flex items-center justify-between border-b border-slate-200/80 pb-3 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-blue-700 dark:text-sky-400" />
            <h2 className="font-display text-base font-bold tracking-tight text-tube-ink dark:text-white">
              Poster Export Studio
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close poster studio"
            className="focus-ring rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3.5">
          <div>
            <label htmlFor="poster-title-input" className={FORM_LABEL}>
              Poster Cartouche Title
            </label>
            <input
              id="poster-title-input"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="NHLE Heritage Underground"
              className={PANEL_INPUT}
            />
          </div>

          <div>
            <label htmlFor="poster-paper-select" className={FORM_LABEL}>
              Paper Proportion
            </label>
            <SelectDropdown
              id="poster-paper-select"
              value={paperFormat}
              options={PAPER_OPTIONS}
              onChange={setPaperFormat}
              variant="panel"
            />
          </div>

          <div>
            <label htmlFor="poster-scale-select" className={FORM_LABEL}>
              PNG Resolution Scale
            </label>
            <SelectDropdown
              id="poster-scale-select"
              value={pngScale}
              options={PNG_SCALE_OPTIONS}
              onChange={(v) => setPngScale(Number(v))}
              variant="panel"
            />
          </div>

          <div className="flex flex-wrap gap-4 pt-1 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={includeLegend}
                onChange={(e) => setIncludeLegend(e.target.checked)}
                className="h-3.5 w-3.5 rounded accent-tube-ink dark:accent-sky-400"
              />
              Include Map Key &amp; Legend
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={includeGrid}
                onChange={(e) => setIncludeGrid(e.target.checked)}
                className="h-3.5 w-3.5 rounded accent-tube-ink dark:accent-sky-400"
              />
              Include Drafting Grid
            </label>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2 border-t border-slate-200/80 pt-4 dark:border-slate-800">
          <button
            type="button"
            onClick={() => {
              onExportSvg?.(options);
              onClose();
            }}
            className="focus-ring flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-tube-ink transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            Download SVG
          </button>
          <button
            type="button"
            onClick={() => {
              onExportPng?.(options);
              onClose();
            }}
            className="focus-ring flex items-center justify-center gap-1.5 rounded-xl bg-tube-ink px-3 py-2 text-xs font-bold text-white transition hover:bg-slate-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
          >
            <ImageIcon className="h-3.5 w-3.5" />
            Download {pngScale}× PNG
          </button>
        </div>
      </div>
    </div>
  );
}
