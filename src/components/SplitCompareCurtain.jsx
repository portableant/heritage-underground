import React, { useState } from 'react';
import { GripVertical } from 'lucide-react';

/**
 * Interactive side-by-side Curtain Compare view layering the Harry Beck Schematic
 * on the left over the live MapLibre Geographic view on the right with a draggable divider.
 */
export function SplitCompareCurtain({ leftPane, rightPane }) {
  const [splitPct, setSplitPct] = useState(50);
  const [dragging, setDragging] = useState(false);

  const updateFromClientX = (clientX) => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
    const pct = Math.max(12, Math.min(88, (clientX / vw) * 100));
    setSplitPct(pct);
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden">
      {/* Right Full-Viewport Layer: MapLibre Geographic */}
      <div className="absolute inset-0">{rightPane}</div>

      {/* Left Clipped Layer: Harry Beck Octilinear Schematic */}
      <div
        className="absolute inset-0"
        style={{ clipPath: `inset(0 ${(100 - splitPct).toFixed(2)}% 0 0)` }}
      >
        {leftPane}
      </div>

      {/* Draggable Vertical Curtain Divider */}
      <div
        role="slider"
        tabIndex={0}
        aria-label="Compare Beck schematic and geographic map"
        aria-valuemin={12}
        aria-valuemax={88}
        aria-valuenow={Math.round(splitPct)}
        style={{ left: `${splitPct}%` }}
        onPointerDown={(e) => {
          e.stopPropagation();
          setDragging(true);
          e.currentTarget.setPointerCapture?.(e.pointerId);
          updateFromClientX(e.clientX);
        }}
        onPointerMove={(e) => {
          if (!dragging) return;
          e.stopPropagation();
          updateFromClientX(e.clientX);
        }}
        onPointerUp={(e) => {
          setDragging(false);
          e.currentTarget.releasePointerCapture?.(e.pointerId);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') setSplitPct((p) => Math.max(12, p - 4));
          else if (e.key === 'ArrowRight') setSplitPct((p) => Math.min(88, p + 4));
        }}
        className="focus-ring fixed bottom-0 top-0 z-20 -ml-3 flex w-6 cursor-ew-resize touch-none items-center justify-center"
      >
        <div className="h-full w-0.5 bg-tube-ink/80 shadow-md dark:bg-sky-400/90" />
        <div className="absolute flex h-10 w-6 items-center justify-center rounded-full border border-slate-300 bg-white text-tube-ink shadow-chrome dark:border-slate-600 dark:bg-tube-panel dark:text-sky-300 dark:shadow-chromeDark">
          <GripVertical className="h-4 w-4" />
        </div>
      </div>

      {/* Subtle Corner View Labels */}
      <div className="pointer-events-none fixed left-1/2 top-[72px] z-10 flex -translate-x-1/2 items-center gap-2 rounded-full border border-slate-200/80 bg-white/85 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-600 shadow-sm backdrop-blur-md dark:border-slate-700/80 dark:bg-tube-panel/85 dark:text-slate-300">
        <span>Beck Schematic</span>
        <span className="text-slate-300 dark:text-slate-600">|</span>
        <span>MapLibre Geo</span>
      </div>
    </div>
  );
}
