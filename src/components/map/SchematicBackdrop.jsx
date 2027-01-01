import React, { memo } from 'react';
import { UploadCloud } from 'lucide-react';
import { SVG_FONT_STACK } from './svgTheme.js';

/**
 * SVG drafting grid, backdrop fill, and stylized rivers (Thames, Severn, Humber)
 * for the Harry Beck schematic canvas.
 */
export const SchematicBackdrop = memo(function SchematicBackdrop({ layout, showGrid, palette }) {
  return (
    <>
      <defs>
        <pattern id="beck-grid-pattern" width="76" height="76" patternUnits="userSpaceOnUse">
          <path d="M 76 0 L 0 0 0 76" fill="none" stroke={palette.gridStroke} strokeWidth="2" />
        </pattern>
      </defs>

      {/* Full-bleed background rect (ensures standalone exported SVG/PNG has crisp backdrop) */}
      <rect
        x={-2000}
        y={-2000}
        width={layout.width + 4000}
        height={layout.height + 4000}
        fill={palette.bg}
      />

      {showGrid && (
        <rect
          x={-1200}
          y={-1200}
          width={layout.width + 2400}
          height={layout.height + 2400}
          fill="url(#beck-grid-pattern)"
          pointerEvents="none"
        />
      )}

      <g id="nhle-geography-layer" aria-label="Schematic rivers" pointerEvents="none">
        {layout.rivers.map((river) => (
          <g key={river.id}>
            <path
              d={river.path}
              fill="none"
              stroke={palette.riverStroke}
              strokeWidth={river.strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {river.labelPos && (
              <text
                x={river.labelPos.x}
                y={river.labelPos.y}
                fill={palette.riverLabelFill}
                textRendering="geometricPrecision"
                style={{
                  fontFamily: SVG_FONT_STACK,
                  fontSize: '10px',
                  fontWeight: 700,
                  letterSpacing: '0.16em',
                  fontStyle: 'italic',
                  userSelect: 'none',
                }}
              >
                {river.name}
              </text>
            )}
          </g>
        ))}
      </g>
    </>
  );
});

/**
 * Origin (A) and Destination (B) route pin badges on the schematic canvas.
 */
export const JourneyEndpointPins = memo(function JourneyEndpointPins({ activeJourney }) {
  if (!activeJourney) return null;

  const pins = [
    { st: activeJourney.from, tag: 'A', fill: '#059669' },
    { st: activeJourney.to, tag: 'B', fill: '#DC2626' },
  ];

  return (
    <g id="nhle-journey-overlay" pointerEvents="none">
      {pins.map(({ st, tag, fill }) =>
        st ? (
          <g key={tag} transform={`translate(${st.x}, ${st.y - 24})`}>
            <circle cx="0" cy="0" r="10.5" fill={fill} stroke="#FFFFFF" strokeWidth="2.2" />
            <text
              x="0"
              y="3.8"
              textAnchor="middle"
              fill="#FFFFFF"
              style={{ fontSize: '10px', fontWeight: 800 }}
            >
              {tag}
            </text>
          </g>
        ) : null
      )}
    </g>
  );
});

/**
 * Full-screen dropzone overlay shown when dragging an NHLE JSON/GeoJSON/CSV file onto the canvas.
 */
export function FileDropOverlay({ visible }) {
  if (!visible) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-tube-ink/60 backdrop-blur-sm">
      <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-sky-400 bg-white/95 px-10 py-8 text-center shadow-2xl dark:bg-tube-panel/95">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-sky-100 text-sky-700 dark:bg-sky-900/50 dark:text-sky-300">
          <UploadCloud className="h-7 w-7" />
        </div>
        <h2 className="font-display text-xl font-bold text-tube-ink dark:text-white">
          Drop NHLE JSON, GeoJSON, or CSV
        </h2>
        <p className="max-w-xs text-xs text-slate-600 dark:text-slate-300">
          Runs entirely in your browser through the Harry Beck octilinear router — zero backend required.
        </p>
      </div>
    </div>
  );
}
