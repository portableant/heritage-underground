import { useCallback } from 'react';
import { buildPosterSvg } from '../utils/posterExport.js';

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Encapsulates standalone print-ready SVG and 2× PNG poster exports.
 */
export function usePosterExport({
  svgRef,
  viewMode,
  layout,
  mode,
  enabledLines,
  sourceLabel,
  stats,
  isDark,
  showToast,
}) {
  const exportPoster = useCallback(
    (format = 'svg', customOptions = {}) => {
      if (viewMode !== 'beck' || !svgRef.current) {
        showToast?.(`Switch to Beck Schematic view to export a print poster ${format.toUpperCase()}`);
        return false;
      }

      const res = buildPosterSvg({
        svgEl: svgRef.current,
        layout,
        mode,
        enabledLines,
        sourceLabel,
        stats,
        isDark,
        ...customOptions,
      });
      if (!res) return false;

      const safeBase = (customOptions.filenameBase || `nhle-heritage-underground-poster-${mode}`)
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-|-$/g, '');

      if (format === 'svg') {
        const blob = new Blob([res.markup], { type: 'image/svg+xml;charset=utf-8' });
        triggerDownload(blob, `${safeBase}.svg`);
        showToast?.('Exported print-ready Beck poster SVG');
        return true;
      }

      const scale = customOptions.pngScale || 2;
      const svgBlob = new Blob([res.markup], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(svgBlob);
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = res.width * scale;
        canvas.height = res.height * scale;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = res.bgColor;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.scale(scale, scale);
        ctx.drawImage(img, 0, 0, res.width, res.height);
        URL.revokeObjectURL(url);

        canvas.toBlob((pngBlob) => {
          if (!pngBlob) return;
          triggerDownload(pngBlob, `${safeBase}.png`);
          showToast?.(`Exported ${scale}× print-ready poster PNG`);
        }, 'image/png');
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        showToast?.('PNG export failed — try SVG export');
      };
      img.src = url;
      return true;
    },
    [svgRef, viewMode, layout, mode, enabledLines, sourceLabel, stats, isDark, showToast]
  );

  const exportSvg = useCallback((opts) => exportPoster('svg', opts), [exportPoster]);
  const exportPng = useCallback((opts) => exportPoster('png', opts), [exportPoster]);

  return { exportPoster, exportSvg, exportPng };
}
