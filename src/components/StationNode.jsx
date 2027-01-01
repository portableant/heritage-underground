import React from 'react';
import { getLineColor, RISK_COLORS } from '../utils/colours.js';
import { SVG_FONT_STACK, getSchematicPalette } from './map/svgTheme.js';

/**
 * Two-pass SVG station label (halo stroke underneath + unstroked foreground fill)
 * preventing variable-font & paint-order breakdown across browsers.
 */
function StationLabel({ label, isInterchange, isEmphasised, palette }) {
  const style = {
    fontFamily: SVG_FONT_STACK,
    fontSize: isInterchange ? '12.5px' : '11.5px',
    fontWeight: isInterchange || isEmphasised ? 700 : 600,
    userSelect: 'none',
  };

  const renderSpans = () =>
    label.lines.map((lineText, idx) => (
      <tspan key={idx} x={label.x} dy={idx === 0 ? 0 : 14}>
        {lineText}
      </tspan>
    ));

  return (
    <g textRendering="geometricPrecision">
      <text
        x={label.x}
        y={label.y}
        textAnchor={label.anchor}
        fill="none"
        stroke={palette.casing}
        strokeWidth={3.8}
        strokeLinejoin="round"
        strokeLinecap="round"
        strokeMiterlimit={2}
        aria-hidden="true"
        style={style}
      >
        {renderSpans()}
      </text>
      <text
        x={label.x}
        y={label.y}
        textAnchor={label.anchor}
        fill={palette.labelFill}
        stroke="none"
        style={style}
      >
        {renderSpans()}
      </text>
    </g>
  );
}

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
  const palette = getSchematicPalette(isDark);
  const isEmphasised = isHovered || isSelected;

  const morphDx = morphProgress > 0 ? ((station.geoX ?? station.x) - station.x) * morphProgress : 0;
  const morphDy = morphProgress > 0 ? ((station.geoY ?? station.y) - station.y) * morphProgress : 0;

  const opacity = !isVisible ? 0.12 : isDimmed ? 0.22 : 1;
  const tickLen = 11.5;
  const tickX2 = station.x + (station.tickNormal?.x ?? 0) * tickLen;
  const tickY2 = station.y + (station.tickNormal?.y ?? -1) * tickLen;
  const riskSize = station.isInterchange ? 23 : 18;
  const visitedOffset = station.isInterchange ? 9 : 7;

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
      className="group cursor-pointer outline-none focus-visible:outline-none"
      style={{ opacity, transition: 'opacity 180ms ease' }}
      onPointerDown={(e) => {
        if (e.button === 0) e.stopPropagation();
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

      {isSelected && (
        <circle
          cx={station.x}
          cy={station.y}
          r={station.isInterchange ? 17 : 14}
          fill="none"
          stroke={palette.selectionStroke}
          strokeWidth={2.5}
          strokeDasharray="4 3"
        />
      )}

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
            x={station.x - riskSize / 2}
            y={station.y - riskSize / 2}
            width={riskSize}
            height={riskSize}
            rx={2.5}
            fill="none"
            stroke={riskPalette.accent}
            strokeWidth={2.1}
            transform={`rotate(45 ${station.x} ${station.y})`}
          />
        </g>
      )}

      {isHovered && !isSelected && (
        <circle
          cx={station.x}
          cy={station.y}
          r={station.isInterchange ? 14.5 : 11.5}
          fill={palette.hoverFill}
          pointerEvents="none"
        />
      )}

      {station.isInterchange ? (
        <g>
          <circle
            cx={station.x}
            cy={station.y}
            r={isEmphasised ? 9.6 : 8.5}
            fill={palette.ringFill}
            stroke={palette.ringStroke}
            strokeWidth={3.1}
          />
          <circle cx={station.x} cy={station.y} r={2.8} fill={primaryColor} />
        </g>
      ) : (
        <g>
          <line
            x1={station.x}
            y1={station.y}
            x2={tickX2}
            y2={tickY2}
            stroke={primaryColor}
            strokeWidth={isEmphasised ? 5.2 : 4.4}
            strokeLinecap="round"
          />
          <circle
            cx={station.x}
            cy={station.y}
            r={isEmphasised ? 5.4 : 4.5}
            fill={palette.ringFill}
            stroke={primaryColor}
            strokeWidth={2.7}
          />
        </g>
      )}

      {isVisited && isVisible && (
        <g
          transform={`translate(${station.x + visitedOffset}, ${station.y - visitedOffset})`}
          pointerEvents="none"
        >
          <circle cx="0" cy="0" r="5.5" fill="#10B981" stroke={palette.casing} strokeWidth="1.8" />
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

      <circle cx={station.x} cy={station.y} r={16} fill="transparent" />

      {showLabels && station.label && (
        <StationLabel
          label={station.label}
          isInterchange={station.isInterchange}
          isEmphasised={isEmphasised}
          palette={palette}
        />
      )}
    </g>
  );
}
