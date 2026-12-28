/**
 * Registry of built-in and pre-generated Regional & Thematic NHLE Preset Packs.
 * Preset JSON files live in `public/presets/` (compiled to `docs/presets/` for GitHub Pages).
 */

export const REGIONAL_PRESETS = [
  {
    id: 'national-highlights',
    group: 'National & Spotlight',
    name: 'England Highlights',
    subtitle: '64 national icons across all 7 lines',
    path: null, // Uses instant bundled SAMPLE_NHLE_DATA
  },
  {
    id: 'heritage-at-risk',
    group: 'National & Spotlight',
    name: 'Heritage at Risk Spotlight',
    subtitle: '24 vulnerable castles, piers, parks & wrecks',
    path: './presets/heritage-at-risk.json',
  },
  {
    id: 'unesco-world-heritage',
    group: 'Thematic Corridors',
    name: 'UNESCO World Heritage Sites',
    subtitle: '20 Outstanding Universal Value sites',
    path: './presets/unesco-world-heritage.json',
  },
  {
    id: 'prehistoric-roman-britain',
    group: 'Thematic Corridors',
    name: 'Prehistoric & Roman Britain',
    subtitle: '20 henges, hillforts, walls & Saxon Shore forts',
    path: './presets/prehistoric-roman-britain.json',
  },
  {
    id: 'maritime-battlefields',
    group: 'Thematic Corridors',
    name: 'Battlefields, Castles & Wrecks',
    subtitle: '35 historic clashes, forts & shipwrecks',
    path: './presets/maritime-battlefields.json',
  },
  {
    id: 'london-thames',
    group: 'Regional Networks',
    name: 'London & Thames Corridor',
    subtitle: '22 royal palaces, bridges, parks & docks',
    path: './presets/london-thames.json',
  },
  {
    id: 'south-west-wessex',
    group: 'Regional Networks',
    name: 'South West & Wessex',
    subtitle: '20 prehistoric circles, cathedrals & wrecks',
    path: './presets/south-west-wessex.json',
  },
  {
    id: 'midlands-east-anglia',
    group: 'Regional Networks',
    name: 'Midlands & East Anglia',
    subtitle: '25 cathedrals, industrial mills & prodigy houses',
    path: './presets/midlands-east-anglia.json',
  },
  {
    id: 'northern-england',
    group: 'Regional Networks',
    name: 'Northern England & Frontiers',
    subtitle: '22 Roman walls, abbeys, mills & coast',
    path: './presets/northern-england.json',
  },
];
