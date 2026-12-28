import React from 'react';
import { getLineColor, RISK_COLORS } from '../utils/colours.js';

/**
 * Individual Harry Beck schematic station node:
 * - Single-line sites: crisp perpendicular tick mark + clean white-cored disc
 * - Multi-designation / overlapping sites: classic black-bordered white interchange roundel ring
 * - Heritage at Risk: pulsing amber/red halo + distinct hazard diamond outline
 */
export function StationNode({
  station,
  isVisible,
  isDimmed,
  isHovered,
  isSelected,
  isVisited,
  morphProgress = 0,
  isDark,
  showLabels,
  onHover,
  onLeave,
  onSelect,
  onDoubleClick,
}) {
  const primaryColor = getLineColor(station.primaryLineId, isDark);
  const riskPalette = isDark ? RISK_COLORS.dark : RISK_COLORS.light;
  const ringStroke = isDark ? '#F8FAFC' : '#122036';
  const ringFill = isDark ? '#0B1220' : '#FFFFFF';
  const labelFill = isDark ? '#F1F5F9' : '#122036';
  const haloStroke = isDark ? '#0B1220' : '#FAF8F3';

  // Interpolate smoothly between Harry Beck schematic (x, y) and linear geographic (geoX, geoY) during view morph
  const morphDx = morphProgress > 0 ? ((station.geoX ?? station.x) - station.x) * morphProgress : 0;
  const morphDy = morphProgress > 0 ? ((station.geoY ?? station.y) - station.y) * morphProgress : 0;

  const labelStyle = {
    fontFamily:
      '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
    fontSize: station.isInterchange ? '12.5px' : '11.5px',
    fontWeight: station.isInterchange || isHovered || isSelected ? 700 : 600,
    userSelect: 'none',
  };

  const opacity = !isVisible ? 0.12 : isDimmed ? 0.22 : 1;
  const tickLen = 11.5;
  const tickX2 = station.x + (station.tickNormal?.x ?? 0) * tickLen;
  const tickY2 = station.y + (station.tickNormal?.y ?? -1) * tickLen;

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.stopPropagation();
      onSelect?.(station);
    }
  };

  return (
    <g
      role="button"
      tabIndex={isVisible ? 0 : -1}
      aria-label={`${station.name}, NHLE ${station.listEntry}, Grade ${station.grade}${station.atRisk ? ', Heritage at Risk' : ''}`}
      data-station-id={station.id}
      transform={
        morphProgress > 0 ? `translate(${morphDx.toFixed(1)} ${morphDy.toFixed(1)})` : undefined
      }
      className="cursor-pointer outline-none focus-visible:outline-none group"
      style={{
        opacity,
        transition: 'opacity 180ms ease',
      }}
      onPointerDown={(e) => {
        // Prevent canvas drag from swallowing intentional clicks while still allowing quick tap
        if (e.button === 0) {
          e.stopPropagation();
        }
      }}
      onMouseEnter={(e) => isVisible && onHover?.(station, e)}
      onMouseLeave={() => onLeave?.()}
      onFocus={(e) => isVisible && onHover?.(station, e)}
      onBlur={() => onLeave?.()}
      onClick={(e) => {
        e.stopPropagation();
        if (isVisible) onSelect?.(station);
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        if (isVisible) onDoubleClick?.(station);
      }}
      onKeyDown={handleKeyDown}
    >
      <title>
        {`${station.name} (NHLE ${station.listEntry}) — ${station.grade}${station.atRisk ? ' · Heritage at Risk' : ''}`}
      </title>

      {/* Selected active station beacon ring */}
      {isSelected && (
        <circle
          cx={station.x}
          cy={station.y}
          r={station.isInterchange ? 17 : 14}
          fill="none"
          stroke={isDark ? '#38BDF8' : '#003688'}
          strokeWidth={2.5}
          strokeDasharray="4 3"
        />
      )}

      {/* Heritage at Risk: pulsing translucent halo + rotated hazard diamond ring */}
      {station.atRisk && isVisible && (
        <g pointerEvents="none">
          <circle
            cx={station.x}
            cy={station.y}
            r={station.isInterchange ? 15.5 : 12.5}
            fill={riskPalette.halo}
            className="risk-halo-pulse"
          />
          <rect
            x={station.x - (station.isInterchange ? 11.5 : 9)}
            y={station.y - (station.isInterchange ? 11.5 : 9)}
            width={station.isInterchange ? 23 : 18}
            height={station.isInterchange ? 23 : 18}
            rx={2.5}
            fill="none"
            stroke={riskPalette.accent}
            strokeWidth={2.1}
            transform={`rotate(45 ${station.x} ${station.y})`}
          />
        </g>
      )}

      {/* Hover highlight ring */}
      {isHovered && !isSelected && (
        <circle
          cx={station.x}
          cy={station.y}
          r={station.isInterchange ? 14.5 : 11.5}
          fill={isDark ? 'rgba(56, 189, 248, 0.18)' : 'rgba(0, 54, 136, 0.14)'}
          pointerEvents="none"
        />
      )}

      {/* Station geometry: Interchange roundel vs single-line Beck tick */}
      {station.isInterchange ? (
        <g>
          {/* Classic London Underground interchange roundel ring */}
          <circle
            cx={station.x}
            cy={station.y}
            r={isHovered || isSelected ? 9.6 : 8.5}
            fill={ringFill}
            stroke={ringStroke}
            strokeWidth={3.1}
          />
          {/* Subtle inner colour core dot showing primary designation */}
          <circle
            cx={station.x}
            cy={station.y}
            r={2.8}
            fill={primaryColor}
          />
        </g>
      ) : (
        <g>
          {/* Authentic Harry Beck perpendicular station tick mark */}
          <line
            x1={station.x}
            y1={station.y}
            x2={tickX2}
            y2={tickY2}
            stroke={primaryColor}
            strokeWidth={isHovered || isSelected ? 5.2 : 4.4}
            strokeLinecap="round"
          />
          {/* Crisp white-cored node disc */}
          <circle
            cx={station.x}
            cy={station.y}
            r={isHovered || isSelected ? 5.4 : 4.5}
            fill={ringFill}
            stroke={primaryColor}
            strokeWidth={2.7}
          />
        </g>
      )}

      {/* Heritage Passport Visited Checkmark Badge */}
      {isVisited && isVisible && (
        <g
          transform={`translate(${station.x + (station.isInterchange ? 9 : 7)}, ${station.y - (station.isInterchange ? 9 : 7)})`}
          pointerEvents="none"
        >
          <circle cx="0" cy="0" r="5.5" fill="#10B981" stroke={haloStroke} strokeWidth="1.8" />
          <path
            d="M -2.4 0.2 L -0.7 1.9 L 2.5 -1.6"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}

      {/* Expanded invisible hit target for easy touch & mouse clicking */}
      <circle cx={station.x} cy={station.y} r={16} fill="transparent" />

      {/* Station label: two-pass SVG halo + unstroked foreground prevents variable-font & paint-order breakdown */}
      {showLabels && station.label && (
        <g textRendering="geometricPrecision">
          <text
            x={station.label.x}
            y={station.label.y}
            textAnchor={station.label.anchor}
            fill="none"
            stroke={haloStroke}
            strokeWidth={3.8}
            strokeLinejoin="round"
            strokeLinecap="round"
            strokeMiterlimit={2}
            aria-hidden="true"
            style={labelStyle}
          >
            {station.label.lines.map((lineText, idx) => (
              <tspan key={idx} x={station.label.x} dy={idx === 0 ? 0 : 14}>
                {lineText}
              </tspan>
            ))}
          </text>
          <text
            x={station.label.x}
            y={station.label.y}
            textAnchor={station.label.anchor}
            fill={labelFill}
            stroke="none"
            style={labelStyle}
          >
            {station.label.lines.map((lineText, idx) => (
              <tspan key={idx} x={station.label.x} dy={idx === 0 ? 0 : 14}>
                {lineText}
              </tspan>
            ))}
          </text>
        </g>
      )}
    </g>
  );
}
