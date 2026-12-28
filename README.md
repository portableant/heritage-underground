# NHLE Heritage Underground — Harry Beck Schematic Map

An interactive, full-screen, zero-backend web application that transforms **Historic England’s National Heritage List for England (NHLE)** records into an authentic **Harry Beck–style London Underground schematic transit map**.

Built with **Vite + React + Tailwind CSS** and rendered entirely with crisp, scalable **inline SVG graphics**, ready for static hosting on GitHub Pages (`docs/`).

---

## Key Features

- **Authentic Harry Beck Octilinear Geometry (`src/utils/beckRouter.js`)**:
  - Hybrid geographic + quantile projection expands dense heritage clusters (like London and the South East) while preserving England’s recognizable topology.
  - Strict **0°, 45°, and 90°** octilinear line routing with rounded corner fillets, crisp line casings at intersections, and parallel-track lane offsets when multiple heritage lines share a corridor.
  - Stylized octilinear **River Thames**, **Severn Estuary**, and **River Humber** geographic context ribbons.
  - Collision-avoided humanist sans-serif labels paired with perpendicular station **tick marks** for single-line sites, classic black-bordered **white interchange roundel rings** for multi-designation hubs, and pulsing **Heritage at Risk** hazard diamond rings.
- **Dual Schematic Modes**:
  - **By Designation** *(default)*: *Grade I Listed Buildings* (Central Crimson), *Grade II\* Listed Buildings* (Piccadilly Cobalt), *Scheduled Monuments* (District Green), *Registered Parks & Gardens* (Waterloo Emerald), *Registered Battlefields* (Circle Ochre), *Protected Wrecks* (Jubilee Teal), and *World Heritage Sites* (Elizabeth Purple).
  - **By Period**: *Prehistoric*, *Roman*, *Medieval*, *Tudor & Stuart*, *Georgian*, and *Victorian & Modern*.
- **UK Postcode / Town Local Tube Map & MapLibre Viewport Search**:
  - Enter any UK postcode (`YO1 7HH`, `SW1A`) or town via `postcodes.io` to build a custom Harry Beck schematic of your local heritage sites (2–20 km radius).
  - Pan anywhere in **MapLibre** mode and click **Search NHLE in This Map View** to fetch live Historic England sites inside the exact viewport, with automatic spatial point-in-polygon **interchange merging** when listed buildings fall inside Parks, Battlefields, or World Heritage polygons.
- **Dual Projection Modes (*Beck Schematic* ↔ *MapLibre Geographic*) with Animated Morph**:
  - Toggle seamlessly in the header with a smooth Beck ↔ Geographic coordinate morph into a lazy-loaded **MapLibre GL JS Geographic View** synced to Classic Cream light and Night Tube dark themes.
- **Cartographic & Accessibility Polish**:
  - Sidebar-aware **Fit to Network** framing, TfL-style line terminus pills (`GI`, `WHS`, `SM`, etc.), and one-click **Colorblind-Safe Line Patterns** (distinct dash/dot overlays in both SVG and Legend).
- **Historical Timeline Scrubber & Offline Heritage Passport**:
  - In *By Period* mode, scrub or play England’s heritage network chronologically from *Prehistoric (3000 BC)* through *Victorian & Modern*.
  - Stamp sites as **Visited** in `StationDrawer` to track per-line completion in your local `localStorage` **Heritage Passport** (with JSON export).
- **Offline PWA & Automated CI Verification**:
  - Includes [manifest.webmanifest](public/manifest.webmanifest) and [sw.js](public/sw.js) caching the app shell and all 9 preset packs for offline visits, plus `npm run verify:nhle` and a weekly GitHub Actions workflow (`.github/workflows/verify-nhle.yml`) validating all NHLE IDs, coordinates, and octilinear geometry.
- **Full-Screen Interactive SVG Viewport & Poster Export**:
  - Edge-to-edge `100vw × 100vh` canvas with smooth mouse drag pan, cursor-anchored wheel zoom, touch pinch-zoom, double-click zoom-to-station, and animated **Fit to Network**.
  - One-click **Print-Ready Poster Export** (standalone **SVG** or **2× PNG**) complete with Harry Beck title cartouche, North compass rose, embedded active line & symbol key, and Historic England OGL v3.0 attribution.
  - **Classic Cream/White Map Mode** (light) and **Night Tube Slate Mode** (dark).
- **Filtering, Heritage Journey Planner, Deep Links & Rich Record Inspector**:
  - Collapsible `FilterRail` with individual line toggles (dim to 12% context or hide), *Solo* mode, *Heritage at Risk Only*, *Interchanges Only*, and *Region / County / Local Authority* dropdown filtering.
  - **TfL-Style Heritage Journey Planner**: Compute minimum-transfer routes between any two NHLE stations across shared lines and interchanges, highlighted on both Beck and MapLibre views.
  - **Shareable Deep-Link URLs**: Active preset, layout mode, Beck/MapLibre view, theme, filters, selected NHLE `#`, and planned journey sync automatically to the URL hash (`#preset=...&station=...`).
  - Slide-over `StationDrawer` featuring **Wikimedia Commons / Wikidata (`P1216`) site photography**, an interactive **MapLibre Geographic Locator** displaying Historic England’s live **official statutory polygon footprint**, official NHLE List & HAR Register links, collapsible long-form summaries (> 300 characters), and corridor **Connected Stations** quick-jumps.
- **Verified Real NHLE Identifiers, Regional Presets & Live NHLE + HAR 2026 APIs**:
  - All 111 unique sites across the curated dataset (`src/utils/sampleNhleData.js`) and 8 regional/thematic packs (`public/presets/` → `docs/presets/`) use **100% live-verified Historic England NHLE List Entry Numbers** and National Grid References.
  - Switch instantly between 9 **Curated & Regional Preset Packs**: *England Highlights*, *Heritage at Risk Spotlight* (24 at-risk entries), *UNESCO World Heritage Sites*, *Prehistoric & Roman Britain*, *Battlefields, Castles & Wrecks*, *London & Thames Corridor*, *South West & Wessex*, *Midlands & East Anglia*, and *Northern England & Frontiers*.
  - Query **Historic England’s live NHLE ArcGIS FeatureServer** *and* **2026 Heritage at Risk Register FeatureServer** directly from the browser by bounding box, designation layers (`0`, `6`–`10`), and optional site-name keyword.
  - Drag and drop (or pick) your own NHLE **JSON**, **GeoJSON**, or **CSV** export directly onto the map — automatically normalising designations, periods, and British National Grid (OSGB36 Easting/Northing) coordinates in the browser.
- **Clean Geometric Transit Typography**:
  - Uses **Plus Jakarta Sans** across headers, UI chrome, and schematic station labels, paired with **IBM Plex Mono** strictly for NHLE List Entry numbers, National Grid References, and keyboard shortcuts.

---

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `/` or `Cmd/Ctrl + K` | Focus station search |
| `+` / `-` | Zoom in / Zoom out |
| `0` or `R` | Fit full network to screen |
| `F` | Toggle Filter Rail |
| `Esc` | Close station drawer / clear active highlight |

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Start local development server
npm run dev

# 3. Build static site into docs/ for GitHub Pages
npm run build:docs

# 4. Preview the production docs/ build locally
npm run preview
```

---

## Preparing Real NHLE Exports (`scripts/prepare-nhle.js`)

Historic England publishes open spatial downloads (GeoJSON, Shapefile, CSV) via the [Historic England Open Data Hub](https://opendata-historicengland.hub.arcgis.com/).

You can drop a GeoJSON or CSV export straight onto the running web app, **or** pre-process large county/national exports offline using the included Node.js helper:

```bash
# Convert a Historic England GeoJSON or CSV export into compact schematic JSON
node scripts/prepare-nhle.js \
  --input ./downloads/Listed_Buildings_Grade_I.geojson \
  --output ./public/my-county-nhle.json \
  --county "North Yorkshire" \
  --limit 80
```

Available flags:

- `-i, --input <path>` — Source `.geojson`, `.csv`, or `.json` file (supports WGS84 lat/lng and OSGB36 Easting/Northing).
- `-o, --output <path>` — Output compact JSON path (defaults to stdout).
- `-l, --limit <n>` — Cap the number of stations (prioritises multi-designation interchanges, World Heritage Sites, Grade I, and Heritage at Risk entries; 40–120 stations is ideal for schematic legibility).
- `-c, --county <name>` — Filter by County / Unitary Authority.
- `-r, --region <name>` — Filter by English Region.
- `--at-risk` — Keep only Heritage at Risk entries.

---

## Deploying `docs/` to GitHub Pages

`vite.config.js` is pre-configured with `base: './'` and `build.outDir: 'docs'` so all asset references stay cleanly relative:

1. Run `npm run build:docs`.
2. Commit and push the generated `docs/` directory to your GitHub repository.
3. In your repository on GitHub, open **Settings → Pages**.
4. Under **Build and deployment → Source**, choose **Deploy from a branch**, select your default branch (`main`), and set the folder to **`/docs`**.
5. Save — your interactive NHLE schematic map will be live within a minute.

---

## Live Historic England FeatureServer & Regional Presets

- **Live NHLE API (`src/utils/historicEnglandApi.js`)**: Queries Historic England’s public ArcGIS REST service (`National_Heritage_List_for_England_NHLE_v02_VIEW/FeatureServer`, Open Government Licence v3.0) across Layers `0` (Grade I / II\* Listed Buildings), `6` (Scheduled Monuments), `7` (Parks & Gardens), `8` (Battlefields), `9` (Protected Wrecks), and `10` (World Heritage Sites) using WGS84 bounding-box queries (`outSR=4326&f=geojson`).
- **Regenerating Regional Presets**: Run `npm run build:presets` (`scripts/build-presets.js`) to regenerate compact JSON packs in `public/presets/`, which Vite copies into `docs/presets/` during `npm run build:docs`.

---

## AI-Assisted Development Disclosure

This project was developed with AI-assisted software engineering (code generation, octilinear schematic routing implementation, Tailwind CSS styling, and documentation drafting) alongside human specification, review, and curation. Curated sample NHLE descriptions and metadata are provided for demonstration and educational use; always consult the official [Historic England National Heritage List for England](https://historicengland.org.uk/listing/the-list/) for authoritative statutory records.

## License

MIT License — see [LICENSE](LICENSE).
