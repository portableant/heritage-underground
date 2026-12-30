---
name: nhle-heritage-underground
description: Build and maintain an interactive, zero-backend Harry Beck–style London Underground schematic transit map and MapLibre geographic viewer for Historic England's National Heritage List for England (NHLE) and Heritage at Risk Register, statically deployed to GitHub Pages (`docs/`).
---

# Task: Build an Interactive Harry Beck–Style NHLE Heritage Schematic Map

Build a full-screen, zero-backend, open-source web application that transforms **Historic England National Heritage List for England (NHLE)** and **Heritage at Risk (HAR)** records into an authentic **Harry Beck–style London Underground schematic transit map**, paired with a lazy-loaded **MapLibre GL JS** geographic mode.

Render the schematic using crisp, scalable **inline SVG graphics** with Tailwind CSS UI chrome, smooth pan/zoom, interactive filtering, a TfL-style Heritage Journey Planner, historical timeline scrubbing, offline Heritage Passport tracking, station inspection drawers with Wikimedia photography and statutory polygon footprints, offline PWA caching, social graph previews, and static deployment to `docs/` for GitHub Pages (`base: './'`).

---

## 1. Repository & Build Structure

Use Vite + React (JSX) + Tailwind CSS + MapLibre GL JS (lazy-loaded), compiling cleanly to `docs/` for GitHub Pages:

```text
nhle-tube-map/
├── src/
│   ├── components/
│   │   ├── TubeMapCanvas.jsx     # Full-screen interactive SVG schematic (pan/zoom, rivers, morph, drag-drop)
│   │   ├── GeoMapCanvas.jsx      # Lazy-loaded MapLibre GL JS geographic view + "Search This Map View"
│   │   ├── NetworkLayer.jsx      # Octilinear (0°, 45°, 90°) lines, terminus pills, colorblind patterns
│   │   ├── StationNode.jsx       # Ticks, interchange rings, HAR diamonds, visited checkmarks, 2-pass labels
│   │   ├── FilterRail.jsx        # Collapsible rail: search, modes, lines, presets, postcode/live API, passport
│   │   ├── JourneyPlanner.jsx    # TfL-style minimum-transfer origin-to-destination route planner
│   │   ├── TimelineScrubber.jsx  # Chronological Play/Pause era scrubber (active in By Period mode)
│   │   ├── StationDrawer.jsx     # Slide-over NHLE inspector, Wikimedia photo, MapLibre polygon inset, links
│   │   ├── StationMiniMap.jsx    # Lazy-loaded MapLibre drawer locator with live statutory polygon overlay
│   │   ├── LegendPanel.jsx       # Compact collapsible schematic key (lines, patterns, symbols)
│   │   ├── MapControls.jsx       # Zoom, fit-to-screen, poster SVG/PNG export, colorblind, grid, theme, help
│   │   └── HeaderBar.jsx         # Floating NHLE roundel title, Beck/MapLibre toggle, stats, search, share
│   ├── hooks/
│   │   ├── useNhleData.js        # Sample boot, preset loader, live NHLE/HAR API, UK postcode, file drop
│   │   ├── useSchematicLayout.js # Memoised geographic-to-octilinear Beck layout & routing
│   │   ├── usePanZoom.js         # Smooth mouse/touch/wheel SVG viewBox pan/zoom + sidebar-aware auto-fit
│   │   ├── useVisitedSites.js    # localStorage Heritage Passport visited tracker + JSON export
│   │   └── useUrlState.js        # Shareable hash deep-link synchronisation (#preset=&station=&view=...)
│   ├── utils/
│   │   ├── beckRouter.js         # 8-direction (0°/45°/90°) routing, fillets, parallel lanes, linear geo morph
│   │   ├── nhleSchema.js         # Normalise NHLE JSON/GeoJSON/ArcGIS/CSV + OSGB36 Easting/Northing -> WGS84
│   │   ├── historicEnglandApi.js # Live NHLE v02 + HAR 2026 FeatureServer queries, spatial merging & polygons
│   │   ├── postcodesApi.js       # UK postcode/outcode/town geocoder via api.postcodes.io (+ Nominatim)
│   │   ├── wikidataMedia.js      # Wikidata (P1216) & Wikimedia Commons site photo resolver
│   │   ├── journeyPlanner.js     # Transfer-minimising Dijkstra pathfinder across active heritage lines
│   │   ├── posterExport.js       # Print-ready SVG & 2× PNG poster generator (cartouche, compass, legend, OGL)
│   │   ├── maplibreSetup.js      # MapLibre GL JS v6 Vite `?url` worker configuration (dev + GitHub Pages)
│   │   ├── regionalPresets.js    # Manifest of curated national, Heritage at Risk, thematic & regional packs
│   │   ├── colours.js            # Accessible Underground-inspired light/dark line palettes & dash patterns
│   │   └── sampleNhleData.js     # Live-verified English NHLE core dataset for instant offline load
│   ├── styles/
│   │   └── tailwind.css          # Tailwind CSS with crisp light/dark transit styling & animations
│   ├── App.jsx                   # Full-screen orchestration, URL sync, Beck<->Geo morph, keyboard shortcuts
│   └── main.jsx                  # React entry + production PWA service worker registration
├── public/
│   ├── CNAME                     # Custom domain (e.g. `heritage-underground.museologi.st`), copied to `docs/`
│   ├── presets/                  # Pre-generated regional & thematic NHLE JSON packs (copied to `docs/presets/`)
│   ├── og-image.png              # 1200×630 Open Graph / Twitter Card preview image
│   ├── og-image.svg              # Vector source of the 1200×630 social preview card
│   ├── manifest.webmanifest      # Offline PWA web app manifest (relative `./` paths)
│   ├── icon.svg                  # NHLE roundel app icon
│   └── sw.js                     # Offline service worker caching app shell & preset packs
├── scripts/
│   ├── prepare-nhle.js           # Offline CLI to convert raw NHLE CSV/GeoJSON exports into compact JSON
│   ├── build-presets.js          # Reproducible generator for `public/presets/*.json`
│   ├── generate-og-image.js      # Generates `public/og-image.svg` from live Beck layout & dataset
│   └── verify-nhle.js            # Live NHLE ID, coordinate distance & octilinearity verification CLI
├── .github/workflows/
│   └── verify-nhle.yml           # CI & weekly scheduled live verification + `docs/` build check
├── docs/                         # GitHub Pages build output (`npm run build:docs`)
│   ├── CNAME
│   ├── index.html
│   ├── og-image.png
│   ├── presets/
│   └── assets/
├── vite.config.js                # `base: './'`, `outDir: 'docs'`, `optimizeDeps: { exclude: ['maplibre-gl'] }`
├── tailwind.config.js            # `darkMode: 'class'`, Plus Jakarta Sans display/UI + IBM Plex Mono technical
├── package.json                  # MIT license, `browserslist: ["defaults"]`, build/preset/og/verify scripts
└── README.md                     # Docs, data prep guide, live APIs, presets, shortcuts, AI-dev disclosure
```

---

## 2. Visual Design: Authentic Harry Beck Schematic Aesthetic

* **Octilinear Geometry (`beckRouter.js`)**:
  * Snap connecting lines strictly to horizontal, vertical, and **45° diagonal** segments with clean rounded corner fillets and crisp background line casings at intersections.
  * Use a hybrid linear-geographic + quantile Beck projection with integer grid collision relaxation so dense clusters (e.g., London) expand cleanly while preserving England’s overall topology.
  * Render stylized flat geometric river ribbons (**River Thames**, **Severn Estuary**, **River Humber**) projected through the same Beck transform.
  * Apply parallel-track lane offsets when multiple lines share a corridor and compute pure linear `(geoX, geoY)` coordinates per station to power smooth **Beck ↔ Geographic** morph transitions.
  * Render TfL-style coloured **terminus line-code pills** (`GI`, `GII*`, `SM`, `RPG`, `RB`, `PW`, `WHS`, etc.) at the ends of active corridors.

* **Lines = Heritage Categories or Periods** (live toggle between *By Designation* and *By Period*):
  * **By Designation** (default):
    * *Grade I Listed Buildings* (Crimson / Central-style, `GI`)
    * *Grade II\* Listed Buildings* (Cobalt / Piccadilly-style, `GII*`)
    * *Scheduled Monuments* (Forest Green / District-style, `SM`)
    * *Registered Parks & Gardens* (Emerald / Waterloo-style, `RPG`)
    * *Registered Battlefields* (Ochre / Circle-style, `RB`)
    * *Protected Wrecks* (Teal / Jubilee-style, `PW`)
    * *World Heritage Sites* (Purple / Elizabeth-style, `WHS`)
  * **By Period** (alternate view): *Prehistoric*, *Roman*, *Medieval*, *Tudor & Stuart*, *Georgian*, *Victorian & Modern*.
  * Support an accessible **Colorblind-Safe Line Patterns** toggle overlaying distinct geometric dash/dot patterns along each corridor and legend swatch.

* **Stations, Interchanges, Risk & Passport Indicators**:
  * Standard single-line stations: crisp perpendicular **tick marks** oriented normal to the corridor + small white-cored discs matching the line colour.
  * Multi-line / overlapping heritage sites: classic black-bordered **white interchange roundel rings** with a primary-line core dot.
  * **Heritage at Risk** indicator: amber/red pulsing halo + rotated hazard diamond ring.
  * **Heritage Passport Visited** indicator: subtle emerald checkmark badge on visited sites.

* **Typography & SVG Rendering Integrity**:
  * **UI Chrome & Headings**: Clean geometric sans-serif (**Plus Jakarta Sans** loaded from Google Fonts with `Inter` / system sans fallbacks — avoid macOS Gill Sans or quirky monospace headings).
  * **Technical Data**: **IBM Plex Mono** strictly for NHLE List Entry Numbers, National Grid References (NGR), keyboard shortcut badges, and zoom readouts.
  * **Bulletproof SVG Station Labels (`StationNode.jsx`)**: Never apply CSS `paint-order: stroke` directly onto a variable webfont in SVG (which causes internal overlapping glyph contours to notch/break down on GitHub Pages). Render SVG labels as a **two-pass stack** — a rounded background halo `<text fill="none" strokeWidth={3.8} strokeMiterlimit={2}>` beneath a clean **unstroked foreground `<text stroke="none">`** — using native non-variable system sans-serif and `textRendering="geometricPrecision"`.
  * High-contrast **Classic Cream/White Map Mode** (light) and **Night Tube Slate Mode** (dark).

---

## 3. Core Interactive Features

### A. Full-Screen Dynamic Viewport & Dual Projection Modes

* `100vw × 100vh` edge-to-edge canvas with no page scrollbars.
* Smooth wheel/pinch zoom, click-and-drag pan, double-click zoom-to-station, and animated **Sidebar-Aware Fit to Network** (accounting for open desktop `FilterRail` / `StationDrawer` widths so England centers cleanly in the unobstructed canvas).
* **Dual Mode Toggle (*Beck* ↔ *MapLibre*)**:
  * Lazy-load `maplibre-gl` in its own code-split chunk with explicit Vite `?url` worker wiring (`src/utils/maplibreSetup.js` + `optimizeDeps.exclude`) so the worker never fails with a MIME error in dev or GitHub Pages builds.
  * Play a smooth **Beck ↔ Geographic coordinate morph** when switching modes.
  * Sync vector basemaps (Positron light / Dark Matter dark), filtered corridors, interchange roundels, Heritage at Risk markers, active journeys, tooltips, and a floating **Search NHLE in This Map View** button.
* **Poster-Grade Export (`posterExport.js`)**: One-click download of the filtered Beck schematic as a print-ready standalone **SVG** or **2× PNG** complete with NHLE roundel title cartouche, live stats subtitle, North compass arrow, embedded active line & symbol legend, and Historic England OGL v3.0 attribution.

### B. Filtering, Journey Planning, Timeline & Passport

* Floating collapsible `FilterRail` with:
  * **Station Jump** autocomplete (by site name, NHLE List Entry Number, county, district, or parish; selecting flies & zooms to the station and opens its drawer).
  * **Layout Mode Toggle**: switch live between *By Designation* and *By Period*.
  * **Line Toggles**: check/uncheck individual lines (dim inactive lines to ~12% context or hide completely), *All/None*, and hover *Only* solo mode.
  * **Heritage at Risk Only** and **Interchanges Only** toggles.
  * **Region / County / Local Authority** grouped dropdown filter.
  * **Heritage Journey Planner (`JourneyPlanner.jsx`)**: TfL-style minimum-transfer Dijkstra pathfinder between any two stations, showing leg-by-leg line changes and highlighting the route with `A`/`B` badges on both Beck and MapLibre views.
  * **Curated & Regional Preset Packs**: Grouped switcher (*National & Spotlight*, *Thematic Corridors*, *Regional Networks*) loading instant offline JSON packs from `./presets/*.json` — including a dedicated **Heritage at Risk Spotlight** pack.
  * **Local Postcode & Live Historic England API**: UK postcode/town "My Local Tube Map" generator (`postcodes.io`, `2–20 km` radius), regional bounding-box selector, optional keyword filter, layer toggles, **Fetch Live NHLE Data**, and **Fetch Live HAR 2026 Register**.
  * **Heritage Passport**: Collapsible `localStorage` visited tracker showing visited counts, per-line progress bars, and JSON export.
* **Historical Timeline Scrubber (`TimelineScrubber.jsx`)**: Appears in *By Period* mode with Play/Pause animation to build the network chronologically from *Prehistoric (3000 BC)* through *Victorian & Modern*.
* Hovering a line highlights the entire corridor and dims unrelated lines; hovering a station highlights its connecting routes and shows a crisp tooltip.
* **Shareable Deep-Link URLs (`useUrlState.js`)**: Synchronise preset, mode, view, theme, filters, selected NHLE `#`, and journey endpoints to the URL hash with one-click share copy buttons.

### C. Slide-Over Station Inspector (`StationDrawer`)

* Opens cleanly on station click (right panel on desktop, bottom sheet on mobile) without breaking the full-screen map:
  * NHLE List Entry Number with direct links to `https://historicengland.org.uk/listing/the-list/list-entry/{id}` and Official List / Heritage at Risk Register entry.
  * Authentic **Wikimedia Commons / Wikidata (`P1216`) site photograph** with Wikipedia/Wikidata attribution links.
  * Site name, designation badges, Grade, Period, County/District, Parish, Date, and National Grid Reference.
  * **Heritage at Risk** status alert & conservation note (if applicable).
  * Interactive **MapLibre Geographic Locator (`StationMiniMap.jsx`)** displaying the site’s true coordinates and fetching Historic England’s live **official statutory polygon footprint** across NHLE polygon layers `3`, `6`–`10`.
  * Collapsible long-form summary (>300 characters auto-collapsed with "Show more" toggle).
  * **Mark Visited** (Heritage Passport) and **Plan Journey** action buttons, plus **Connected Stations** quick-jump links grouped by corridor.

### D. Zero-Backend Data Ingestion & Real NHLE Integrity

* **100% Real, Live-Verified NHLE Data**: Every site in `sampleNhleData.js` and all pre-generated packs in `public/presets/` must be a real English heritage asset with a **live-verified numeric Historic England NHLE List Entry Number**, accurate National Grid Reference, and coordinates verified against Historic England’s official FeatureServer (zero invented IDs, zero swapped IDs, zero non-English sites).
* **Live FeatureServer Queries**:
  * NHLE v02: `https://services-eu1.arcgis.com/ZOdPfBS3aqqDYPUQ/arcgis/rest/services/National_Heritage_List_for_England_NHLE_v02_VIEW/FeatureServer` (always request `outFields=*`, since non-listed layers `6`, `8`, `9`, `10` do not have a `Grade` column).
  * HAR 2026: `https://services-eu1.arcgis.com/ZOdPfBS3aqqDYPUQ/arcgis/rest/services/Historic%20England%20Heritage%20at%20Risk%20Register%202026%20points/FeatureServer/0` (with 2025 fallback).
  * Spatially merge overlapping live polygon layers into multi-designation interchanges and cross-reference live 2026 HAR flags.
* **Local File Drop / Picker**: Supports user-dropped JSON, GeoJSON, ArcGIS FeatureServer JSON, or CSV exports (converting OSGB36 Easting/Northing to WGS84 automatically client-side).

---

## 4. Accessibility, Keyboard Shortcuts, Social Graph, PWA & Custom Domain

* Semantic SVG `<title>` / `<desc>` and ARIA roles on stations and controls.
* Full keyboard navigation:
  * `/` or `Cmd/Ctrl+K`: Focus station search
  * `+` / `-`: Zoom in / out
  * `0` or `R`: Fit network to screen
  * `F`: Toggle Filter Rail
  * `Esc`: Close drawer / clear active highlight
* Clear focus-visible rings on all buttons, toggles, and interactive nodes, plus colorblind-safe dash/dot line patterns.
* **Social Graph & Custom Domain (`public/CNAME`)**:
  * Include complete Open Graph (`og:*`), Twitter/X (`summary_large_image`), canonical URL, light/dark `theme-color`, and JSON-LD `WebApplication` tags in `index.html`.
  * Generate a crisp `1200×630` Harry Beck preview image (`public/og-image.svg` rasterised to `public/og-image.png`) that accurately depicts the live schematic and dataset.
  * Store any custom GitHub Pages domain in `public/CNAME` (e.g., `heritage-underground.museologi.st`) so Vite automatically preserves `docs/CNAME` across builds; whenever `public/CNAME` is present, ensure all canonical, `og:url`, `og:image`, `twitter:url`, `twitter:image`, and JSON-LD URLs point to `https://<CNAME-domain>/`.
* **Offline PWA**: Include `public/manifest.webmanifest`, `public/icon.svg`, and `public/sw.js` (registered in production builds only) to cache the app shell and all preset packs with relative `./` paths.

---

## 5. Build, Verify & Document

1. Run `npm run build:presets`, `npm run build:og` (and rasterise `public/og-image.png` at `1200×630`), and `npm run build:docs`, confirming `docs/index.html`, `docs/CNAME`, `docs/og-image.png`, `docs/manifest.webmanifest`, `docs/sw.js`, `docs/presets/`, and `docs/assets/` (including the code-split `maplibre-gl-worker-*.mjs`) build cleanly with relative paths (`base: './'`).
2. Run `npm run verify:nhle` (and configure `.github/workflows/verify-nhle.yml`) to assert:
   * 100% of NHLE List Entry Numbers exist on Historic England’s live FeatureServer and match their site’s official name & geographic coordinates (0 mismatches).
   * 100% of schematic line segments across all preset packs are strictly octilinear (0°/45°/90°).
3. Verify responsive full-screen behaviour on desktop and mobile viewports (confirming sidebar-aware framing, clean two-pass SVG typography with zero glyph breakdown, collapsed mobile drawers, and working MapLibre worker loading).
4. Maintain a clear `README.md` covering:
   * Overview, feature list, live NHLE/HAR APIs, UK postcode generator, regional preset packs, and keyboard shortcuts.
   * How to prepare real NHLE GeoJSON/CSV exports with `scripts/prepare-nhle.js` and regenerate presets with `scripts/build-presets.js`.
   * How to deploy `docs/` (with persistent `public/CNAME`) to GitHub Pages.
   * Explicit **AI-Assisted Development Disclosure** acknowledging AI coding assistance alongside human specification, review, and curation.
5. Provide a concise summary of generated/updated files, build & verification commands, and live verification results.
