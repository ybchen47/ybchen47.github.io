# CUHK 3D Campus Map (`cuhk-map`)

Interactive 3D topographic campus map of The Chinese University of Hong Kong built on HKSAR Lands Department 5m DTM terrain, OSM campus geometry, CUHK Transport Office shuttle/minibus schedules, MTR East Rail live arrivals, and campus dining/building code search.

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
3. **On-demand dynamic `import()`** (routed through `index.html` `importmap` so all lazy imports inherit `?v=` cache-busting):
   - Driver's view (`js/driverView.js`) — loaded when clicking 「司機視角」
   - MTR East Rail 3D trains & live arrivals (`js/eastRail.js`, `js/arrivals.js`) — loaded when opening the University Station panel or enabling Live Mode
   - Official U-shaped route diagram (`js/ui/routeDiagram.js`) & bus stop sign renderer (`js/stopSign.js`) — loaded on first route / stop detail view
   - Future feature packs (`js/routing.js` + `data/walkGraph.json`, `js/floors.js`, `js/connectorTool.js`) must also load via versioned `importmap` dynamic `import()` and stay within the **≤ 100 KB (gzip)** per-pack budget.

## Scripts & Diagnostics

- **Check budgets locally**:
  ```bash
  node cuhk-map/scripts/check-budget.mjs
  ```
- **Re-compress geometry data**:
  ```bash
  python3 cuhk-map/scripts/compress-features.py --input <raw-features.json> --out-dir cuhk-map/data --eps 0.035
  ```
- **Runtime timing telemetry**: append `?debug=1` to the map URL to print `performance.measure` stages (`cuhk:download`, `cuhk:jsonParse`, `cuhk:workerTerrain`, `cuhk:buildTerrain`, `cuhk:buildBuildings`, `cuhk:buildRoads`, `cuhk:firstWebGLRender`, etc.), resource gzip sizes, and triangle counts to the DevTools console (`window.__cuhkPerf`).
