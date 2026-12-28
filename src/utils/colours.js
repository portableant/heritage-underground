/**
 * London Underground–inspired accessible line palettes for NHLE heritage lines.
 * Includes distinct colours tuned for both Classic Cream/White (light) and Night Tube Slate (dark).
 */

export const DESIGNATION_LINES = [
  {
    id: 'grade-i',
    name: 'Grade I Listed Buildings',
    shortName: 'Grade I',
    code: 'GI',
    tubeStyle: 'Central',
    color: '#DC241F',
    darkColor: '#F04438',
    textColor: '#FFFFFF',
    description: 'Buildings of exceptional architectural or historic interest (~2.5% of listed buildings).',
  },
  {
    id: 'grade-ii-star',
    name: 'Grade II* Listed Buildings',
    shortName: 'Grade II*',
    code: 'GII*',
    tubeStyle: 'Piccadilly',
    color: '#003688',
    darkColor: '#4F8BFF',
    textColor: '#FFFFFF',
    description: 'Particularly important buildings of more than special interest (~5.8% of listed buildings).',
  },
  {
    id: 'scheduled-monument',
    name: 'Scheduled Monuments',
    shortName: 'Scheduled',
    code: 'SM',
    tubeStyle: 'District',
    color: '#00782A',
    darkColor: '#22C55E',
    textColor: '#FFFFFF',
    description: 'Nationally important archaeological sites, earthworks, ruins, and ancient monuments.',
  },
  {
    id: 'park-garden',
    name: 'Registered Parks & Gardens',
    shortName: 'Parks & Gardens',
    code: 'RPG',
    tubeStyle: 'Waterloo & City',
    color: '#009B8D',
    darkColor: '#2DD4BF',
    textColor: '#FFFFFF',
    description: 'Designed landscapes of special historic interest across England.',
  },
  {
    id: 'battlefield',
    name: 'Registered Battlefields',
    shortName: 'Battlefields',
    code: 'RB',
    tubeStyle: 'Circle',
    color: '#D49200',
    darkColor: '#F5B700',
    textColor: '#122036',
    description: 'Historic English battlefields recognised for their national significance.',
  },
  {
    id: 'protected-wreck',
    name: 'Protected Wrecks',
    shortName: 'Wrecks',
    code: 'PW',
    tubeStyle: 'Jubilee Teal',
    color: '#0E7490',
    darkColor: '#38BDF8',
    textColor: '#FFFFFF',
    description: 'Designated historic shipwreck sites protected under the Protection of Wrecks Act.',
  },
  {
    id: 'world-heritage',
    name: 'World Heritage Sites',
    shortName: 'World Heritage',
    code: 'WHS',
    tubeStyle: 'Elizabeth',
    color: '#751056',
    darkColor: '#C084FC',
    textColor: '#FFFFFF',
    description: 'UNESCO World Heritage Sites of Outstanding Universal Value in England.',
  },
];

export const PERIOD_LINES = [
  {
    id: 'prehistoric',
    name: 'Prehistoric',
    shortName: 'Prehistoric',
    code: 'PRE',
    tubeStyle: 'District',
    color: '#00782A',
    darkColor: '#22C55E',
    textColor: '#FFFFFF',
    description: 'Neolithic, Bronze Age, and Iron Age monuments before AD 43.',
  },
  {
    id: 'roman',
    name: 'Roman',
    shortName: 'Roman',
    code: 'ROM',
    tubeStyle: 'Central',
    color: '#DC241F',
    darkColor: '#F04438',
    textColor: '#FFFFFF',
    description: 'Romano-British frontiers, forts, towns, villas, and bathhouses (AD 43–410).',
  },
  {
    id: 'medieval',
    name: 'Medieval',
    shortName: 'Medieval',
    code: 'MED',
    tubeStyle: 'Piccadilly',
    color: '#003688',
    darkColor: '#4F8BFF',
    textColor: '#FFFFFF',
    description: 'Anglo-Saxon, Norman, Gothic cathedrals, abbeys, castles, and battlefields (410–1485).',
  },
  {
    id: 'tudor-stuart',
    name: 'Tudor & Stuart',
    shortName: 'Tudor & Stuart',
    code: 'TUD',
    tubeStyle: 'Metropolitan',
    color: '#9B0056',
    darkColor: '#E879F9',
    textColor: '#FFFFFF',
    description: 'Tudor palaces, Elizabethan prodigy houses, maritime wrecks, and Baroque landmarks (1485–1714).',
  },
  {
    id: 'georgian',
    name: 'Georgian',
    shortName: 'Georgian',
    code: 'GEO',
    tubeStyle: 'Bakerloo',
    color: '#B36305',
    darkColor: '#F59E0B',
    textColor: '#FFFFFF',
    description: 'Landscape parks, Palladian estates, canals, and Industrial Revolution pioneers (1714–1837).',
  },
  {
    id: 'victorian-modern',
    name: 'Victorian & Modern',
    shortName: 'Victorian & Modern',
    code: 'VIC',
    tubeStyle: 'Victoria',
    color: '#0098D4',
    darkColor: '#38BDF8',
    textColor: '#FFFFFF',
    description: 'Victorian engineering triumphs, model villages, Art Deco, and 20th-century icons (1837–present).',
  },
];

export const LINE_LOOKUP = Object.fromEntries(
  [...DESIGNATION_LINES, ...PERIOD_LINES].map((line) => [line.id, line])
);

export function getLinesForMode(mode) {
  return mode === 'period' ? PERIOD_LINES : DESIGNATION_LINES;
}

export function getLineColor(lineId, isDark = false) {
  const line = LINE_LOOKUP[lineId];
  if (!line) return isDark ? '#94A3B8' : '#475569';
  return isDark ? line.darkColor : line.color;
}

export const LINE_PATTERNS = {
  'grade-i': '',
  'grade-ii-star': '14 7',
  'scheduled-monument': '4 6',
  'park-garden': '14 5 3 5',
  battlefield: '8 5',
  'protected-wreck': '18 6 4 6',
  'world-heritage': '2 5',
  prehistoric: '4 6',
  roman: '',
  medieval: '14 7',
  'tudor-stuart': '14 5 3 5',
  georgian: '8 5',
  'victorian-modern': '2 5',
};

export function getLinePattern(lineId) {
  return LINE_PATTERNS[lineId] || '';
}

export const RISK_COLORS = {
  light: {
    stroke: '#D97706',
    accent: '#DC2626',
    halo: 'rgba(239, 68, 68, 0.28)',
    fill: '#FEF3C7',
  },
  dark: {
    stroke: '#FBBF24',
    accent: '#F87171',
    halo: 'rgba(248, 113, 113, 0.32)',
    fill: '#451A03',
  },
};
