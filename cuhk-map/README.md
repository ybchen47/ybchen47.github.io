# CUHK 3D Campus Map (`cuhk-map`)

Interactive 3D topographic campus map of The Chinese University of Hong Kong built on HKSAR Lands Department 5m DTM terrain, OSM campus geometry, CUHK Transport Office shuttle/minibus schedules, MTR East Rail live arrivals, and campus dining/building code search.

## Map modules

`js/main.js` loads the campus data, connects the UI and controllers, and schedules deferred layers. The `campus` object holds the initial Three.js scene and geometry. The `layers` getters expose the current state of optional features. Read them inside event handlers or frame callbacks so newly loaded layers are visible.

| Module in `js/` | Responsibility |
| --- | --- |
| `campusScene.js` | Renderer, geometry worker, main-thread fallback and power settings |
| `waterGrid.js`, `waterSurface.js`, `water.js` | Level water beds, shoreline geometry, static bank fields and lighting |
| `openingFlight.js` | Temporary regional terrain, camera approach, staged campus reveal and interruption |
| `experiences.js` | Sidebar bindings, shared-link handling and deferred loading |
| `tour/` | Route data and sources, camera paths, playback controller and controls |
| `vegetation/scene.js`, `vegetation/distant.js` | Seasonal ground cover, tree instances and visibility |
| `landmarks.js`, `landmarks/` | Water, sports surfaces, map labels and on-demand architectural models |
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

### Campus tours

Open 「校園導覽」 in the map drawer, choose a theme and starting point, then press 「開始導覽」. The drawer closes on start. The bilingual title fades in on arrival and fades out at departure. Only the glass exit button remains during the flight. Arrow keys change stops. Space pauses or resumes playback while the tour is focused. Playback stops on the final view with the title and exit button visible. Escape or 「退出」 flies back to the saved view. Reduced motion restores it immediately. Tapping the map takes over at the current camera position without selecting a feature. The drawer stays collapsed in both cases. Playback time freezes in background tabs and continues on return. Reduced motion uses still views and power saving uses the map's lower frame limit.

Use the share button beside the start selector before playback to copy a link. For example, `?tour=campus&stop=lake` preselects Lake Ad Excellentiam after the opening flight and waits for the user to start. Search and route hashes take priority. The other themes are `colleges`, `landmarks` and `freshmen`. See [routes.js](./js/tour/routes.js) for stop IDs, camera settings and a source for each caption, including the [CUHK colleges](https://www.cuhk.edu.hk/tc/college/system.html), [campus landmarks](https://www.conferencecentre.cuhk.edu.hk/tc/planner-resources/guide-for-foreign-visitors/explore-cuhk/landmarks/) and [New Asia campus](https://www.na.cuhk.edu.hk/college-life/campus-environment/?lang=zh-hant). The freshman tour is an orientation sequence. Use route planning for walking directions.

### Vegetation and seasons

The map drawer remembers vegetation visibility and the selected season locally. Automatic seasons follow the Hong Kong calendar, changing in March, June, September and December. Trees keep their positions throughout the year. The landscape approximates planting patterns from [CUHK aerial photography](https://www.iso.cuhk.edu.hk/english/publications/newsletter/article.aspx?articleid=61436), the [walking map](https://www.scu.cuhk.edu.hk/wp-content/uploads/useful-information/Campus-Map-Walking-Routes-Aug-2025.pdf), [Chung Chi's lake guide](https://www.ccc.cuhk.edu.hk/tc/content.php?wid=401) and [University Mall photographs](https://commons.wikimedia.org/wiki/Category:The_University_Mall,_CUHK). Individual trees are procedurally placed.

After changing footprints, water, sports grounds or roads, run `node scripts/build-trees.mjs` from this directory and increment the tree data version in `js/vegetation/scene.js`. Run `node scripts/build-trees.mjs --check` to verify clearance checks and reproducibility. The fixed seed produces 5,766 eight-byte records. The pavilion banyan uses its own terrace anchor. Run `node scripts/test-landmarks.mjs` to check camera continuity, terrain and roof clearance for all four tours, and Hong Kong season boundaries.

With vegetation enabled, the module and planting data load after the first render and opening flight. The `cuhk:vegetation` performance measure covers import through instance setup, excluding the first GPU upload. The camera frustum, projected crown height and distance select three levels. Overview views combine seasonal terrain colors with one point batch at roughly 30% density. Mid-range views use instanced icosahedra at about 65% density. Near views use detailed crowns, shrubs and trunks. The subsets overlap by design, with priority trees retained and extra plants scaled in gradually. Power saving halves the non-priority density and lowers the detail thresholds. Use `?debug=1&stats=1&cam=210,-127,414,.72,.74` for a repeatable high-density view.

### Landmark models

After the first frame and the end of the opening flight, `js/landmarks/manager.js` adds low-resolution silhouettes for the mall, entrance and New Asia ridge. Five district modules load independently as their bounding spheres enter view. Distance is measured to the sphere surface. The normal thresholds are 1,040 m and 340 m, reduced to 750 m and 240 m in power-saving mode. A 100 m or 50 m margin on exit prevents repeated switching. The original buildings remain available throughout loading and if a module fails.

- `kit.js` batches colored primitives into indexed meshes. Buildings retain their original Three.js objects, IDs, selection outline, night uniform and route metadata. In facade geometry, a positive floor count on a box or bar encodes floor position in `aRoofGap`. Solid trim stays dark.
- The road worker and synchronous fallback subtract the two plaza rectangles in `js/mallPaving.js` from ground-level footpaths, stairs and their edges before sampling height. Both overview and detailed models share those bounds. Navigation and bridges are independent.
- `central.js` and `east.js` follow the current footprint vertices, including the separately selectable library portico and bookstore podium. Recheck the indexed edges if regenerating the footprints.
- `lake.js` places the railings along the mapped paths across the level lake. `overview.js` shares the crescent pool between all New Asia levels and `newAsia.js` adds its shelter. `entrance.js` places the granite markers on opposite verges. Positions and detailed elevations are map-scale approximations.

The [CUHK walking map](https://www.scu.cuhk.edu.hk/wp-content/uploads/useful-information/Campus-Map-Walking-Routes-Aug-2025.pdf) locates the sites. [A Guide to Public Art at CUHK](https://cu-macm.org/wp-content/uploads/2023/06/ebook_A-Guide-to-Public-Art-at-CUHK_2nd.pdf) illustrates the main gate, bronze sculpture and crescent pool. Additional references include the [New Asia College campus](https://www.na.cuhk.edu.hk/college-life/campus-environment/?lang=zh-hant), [School of Architecture facilities](https://www.arch.cuhk.edu.hk/school/facilities/), [YIA approach photos](https://www.phy.cuhk.edu.hk/events/QFsummit/documents/YIA%20Direction%20Map.pdf) and [CUHK landmarks](https://www.conferencecentre.cuhk.edu.hk/tc/planner-resources/guide-for-foreign-visitors/explore-cuhk/landmarks/).

For the geometry regression test, run `node scripts/test-landmarks.mjs` in the map directory using Node 22.15+ or 24+. For visual checks, append `?debug=1&stats=1&cam=-170,46,110,1.57,1.05` to the map URL. The camera fields are x, z, distance, azimuth and pitch in radians. Add `#time=21:30` for night lighting.

### Water and shoreline checks

`waterGrid.js` runs on the 5 m display mesh in both the worker and synchronous fallback. It levels triangles under the mapped basins, blends the terrain around Lake Ad Excellentiam, and protects grid cells supporting vehicle and railway lines. The road, footpath, bridge and route renderers sample this same grid. The original elevations, building IDs and route graph stay intact. The western pool has a small modeled light well in the combined WS Pavilion footprint. Check that cut-out and the basin elevations if the survey changes.

`waterSurface.js` builds a horizontal harbour strip and small single-channel bank distance fields once per basin. The harbour follows the easternmost 0.65 m crossing in each row of this survey. The water stops at the existing model boundary. The opening relief and campus share offshore waves, time and lighting uniforms. Reflections are procedural approximations without offscreen rendering. Fine ripples blend into longer waves and softened highlights from 250 to 680 m. The distant wave pattern stays anchored in world coordinates at all zoom levels.

Use `?water=static` for still water. Power saving and reduced motion also disable ripple animation. Water advances only on frames requested by existing map activity. To compare, pause shuttle traffic, close active routes and use `?debug=1&stats=1&cam=267,451,208,0.30,0.67` or `?debug=1&stats=1&cam=802,-28,197,-0.68,0.88`. Append `#time=17:28,winter` or `#time=21:30,winter` to check sunset and night. Omit the camera parameter to see the full approach. Run `node scripts/test-landmarks.mjs` for regression checks including shore clearance, unchanged carriageway and rail samples, materials, picking and power saving.

### Opening flight

The opening flight shares the map's renderer and frame loop. It reveals the detailed terrain and harbour together from the campus centre outward and returns to the controller's initial north-up view. The camera takes about 3 seconds, or 2.35 seconds in power-saving mode. Drag or zoom to take control, press Escape to land, or append `?intro=0` to skip the flight. Reduced motion, search links and shared routes bypass it automatically.

During a flight, the geometry worker orders terrain and road triangles into concentric bands. Each frame expands the visible index range ahead of the existing oval reveal. The full range returns before the outer fade, or immediately on takeover. Displays above 1.5× use a temporary 1.5× pixel ratio until the roofs settle. Browsers with parallel shader compilation can prepare the common materials during the initial distant view.

Context building and shuttle setup yield between chunks with a 4 ms target. If context setup lasts over 120 ms, its chunks can grow to 8 ms. The first overview draws stops and vehicles on successive frames. Vehicle parts and stop signs use instanced draws with separate picking targets. A worker prepares the initial vegetation tint after landing, with local computation as a fallback. Deferred timing measures include time spent waiting between chunks.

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
