/**
 * Shared SVG typography and Light/Dark Harry Beck schematic colour palette
 * used across TubeMapCanvas, NetworkLayer, StationNode, GeoMapCanvas, HeaderBar, and LegendPanel.
 */

export const SVG_FONT_STACK =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

export function getSchematicPalette(isDark) {
  return isDark
    ? {
        bg: '#0B1220',
        casing: '#0B1220',
        ringFill: '#0B1220',
        ringStroke: '#F8FAFC',
        labelFill: '#F1F5F9',
        selectionStroke: '#38BDF8',
        hoverFill: 'rgba(56, 189, 248, 0.18)',
        gridStroke: 'rgba(148, 163, 184, 0.07)',
        riverStroke: '#173654',
        riverLabelFill: '#4B7AA6',
      }
    : {
        bg: '#FAF8F3',
        casing: '#FAF8F3',
        ringFill: '#FFFFFF',
        ringStroke: '#122036',
        labelFill: '#122036',
        selectionStroke: '#003688',
        hoverFill: 'rgba(0, 54, 136, 0.14)',
        gridStroke: 'rgba(18, 32, 54, 0.055)',
        riverStroke: '#CBE6F5',
        riverLabelFill: '#5395BA',
      };
}
