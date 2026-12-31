# CUHK 3D Campus Map (`cuhk-map`)

Interactive 3D topographic campus map of The Chinese University of Hong Kong built on HKSAR Lands Department 5m DTM terrain, OSM campus geometry, CUHK Transport Office shuttle/minibus schedules, MTR East Rail live arrivals, and campus dining/building code search.

## Map modules

`js/main.js` loads the campus data, connects the UI and controllers, and schedules deferred layers. The `campus` object holds the initial Three.js scene and geometry. The `layers` getters expose the current state of optional features. Read them inside event handlers or frame callbacks so newly loaded layers are visible.

| Module in `js/` | Responsibility |
| --- | --- |
| `campusScene.js` | Renderer, geometry worker, main-thread fallback and power settings |
| `openingFlight.js` | Temporary regional terrain, camera approach, staged campus reveal and interruption |
| `renderLoop.js` | Frame pacing, camera updates, redraw flags and first-frame callback |
| `ui/startup.js` | Loading progress, first-frame reveal and one-time layer animations |
| `mapLayout.js` | Panel measurements, mobile camera offset and label placement |
| `mapPicking.js` | Raycasting, hover, clicks and touch route selection |
| `lightingController.js` | Solar settings, shadows, night lighting and time links |
| `locationUI.js` | Location controls, permissions and lazy loading of `locate.js` |
| `routeController.js` | Route framing and lazy loading of walking and transit planners |
| `mapPerformance.js` | Performance marks and the first-render report |

## Performance Budgets

To prevent regressions as new features (routing, floor slicing, indoor connectors) are added, `cuhk-map` enforces the following performance budgets:

| Metric | Budget | Enforcement |
| --- | --- | --- |
| Initial screen total download (gzip) | **≤ 650 KB** | `node cuhk-map/scripts/check-budget.mjs` + GitHub Actions |
| Core `data/features.json` (gzip) | **≤ 320 KB** | `node cuhk-map/scripts/check-budget.mjs` + GitHub Actions |
| Each deferred / on-demand feature pack (gzip) | **≤ 100 KB** | `node cuhk-map/scripts/check-budget.mjs` + GitHub Actions |
| Mobile simulated (4G) first render | **≤ 2.5 s** | Verified via `?debug=1` `performance.mark/measure` & Chrome DevTools |

### Loading Architecture

1. **Initial screen (critical path only)**:
   - Preloaded in `<head>`: `vendor/three/three.module.min.js`, `data/terrain.json`, `data/features.json`, `data/buildingMeta.json`.
   - Off-main-thread Web Worker (`js/geoWorker.js`) runs `gradeRoadCorridors`, 5m `upsampleTerrain`, `benchRoadCarriageways`, terrain mesh generation, and ground road triangulation in parallel with main-thread campus building (`205` buildings), landmark, and UI shell initialization.
2. **Deferred after first WebGL frame** (batched via `requestIdleCallback`, layer toggles show `載入中`):
   - Campus dining map badges (`createDiningLabels`)
   - Surrounding 552 context buildings (`data/context.json`)
   - Shuttle bus & minibus system (`data/shuttle.json` + dynamic `import('./buses.js')`)
   - Sports facility metadata and labels (`data/sports.json`)
3. **On-demand dynamic `import()`** (routed through `index.html` `importmap` so all lazy imports inherit `?v=` cache-busting):
   - Driver's view (`js/driverView.js`) — loaded when clicking 「司機視角」
   - MTR East Rail 3D trains & live arrivals (`js/eastRail.js`, `js/arrivals.js`) — loaded when opening the University Station panel or enabling Live Mode
   - Official U-shaped route diagram (`js/ui/routeDiagram.js`) & bus stop sign renderer (`js/stopSign.js`) — loaded on first route / stop detail view
   - Walking routes (`js/routing.js`, `data/walkGraph.json`) and transit planning (`js/transitPlanner.js`) load when the route panel opens, including through a shared route link.

### Opening flight

The opening flight shares the map's renderer and frame loop. It approaches the campus from Tolo Harbour and returns to the controller's initial north-up view. The camera takes about 3 seconds, or 2.35 seconds in power-saving mode. Drag or zoom to take control, press Escape to land, or append `?intro=0` to skip the flight. Reduced motion, search links and shared routes bypass it automatically.

The optional `data/approach.bin` loads alongside campus data. If it is unavailable when the map is ready, the camera starts closer to campus. The file contains two 129 × 129 byte grids for smoothed heights and shoreline coverage. The shader samples the shoreline separately so its shape stays smooth on a coarse mesh. The stylized relief blends [Copernicus DEM GLO-30](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM) with the local campus DTM. See the [data notice](./data/approach.txt). To rebuild it, download the [N22 E114 tile](https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N22_00_E114_00_DEM/Copernicus_DSM_COG_10_N22_00_E114_00_DEM.tif) and run the following from the map directory with Python 3 and Pillow.

```bash
python3 scripts/build-approach.py Copernicus_DSM_COG_10_N22_00_E114_00_DEM.tif
```

## Scripts & Diagnostics

Run from the parent repository directory with Node.js 20.1+.

- **Link all browser modules** to catch missing exports without executing WebGL or DOM code. Node.js 22 requires `--experimental-vm-modules` for `vm.SourceTextModule`. The checker automatically relaunches with this flag when needed. Node may print an `ExperimentalWarning` on a successful run.
  ```bash
  # From the repository root, pass the flag explicitly to avoid a relaunch
  node --experimental-vm-modules cuhk-map/scripts/check-modules.mjs

  # Alternatively, from inside cuhk-map/
  node scripts/check-modules.mjs
  ```
- **Check budgets, holiday hours and transit planning**
  ```bash
  node cuhk-map/scripts/test-holidays.mjs
  node cuhk-map/scripts/test-transit-planner.mjs
  node cuhk-map/scripts/check-budget.mjs
  ```
- **Refresh Hong Kong public holidays**. Update `holidays` in `data/academicCalendar.json` from the [government calendar](https://www.gov.hk/en/about/abouthk/holiday/). Include substitute holidays and keep ordinary Sundays on the weekly schedule. Run the following commands to refresh and verify the dates used by dining, sports and live shuttle services without rebuilding geometry. Refresh the features preload and main script cache versions when publishing.
  ```bash
  python3 cuhk-map/scripts/compress-features.py --sync-holidays
  node cuhk-map/scripts/test-holidays.mjs
  ```
- **Re-compress geometry data**:
  ```bash
  python3 cuhk-map/scripts/compress-features.py --input <raw-features.json> --out-dir cuhk-map/data --eps 0.035
  ```
- **Runtime timing telemetry**: append `?debug=1` to the map URL to print `performance.measure` stages (`cuhk:download`, `cuhk:jsonParse`, `cuhk:workerTerrain`, `cuhk:buildTerrain`, `cuhk:buildBuildings`, `cuhk:buildRoads`, `cuhk:firstWebGLRender`, etc.), resource gzip sizes, and triangle counts to the DevTools console (`window.__cuhkPerf`).

## Changelog

See [CHANGELOG.md](./CHANGELOG.md) for the release history (`v0.1`+) and release notes.
