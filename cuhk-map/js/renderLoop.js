import * as THREE from 'three';
import { formatMinutesHHMM } from './lighting.js';
import { perfMark, perfMeasure } from './mapPerformance.js';

export function createRenderLoop() {
  // Keep DOM changes separate from WebGL scene changes.
  let sceneDirty = true, labelsDirty = true, panelsDirty = true;
  function invalidateScene() { sceneDirty = true; }
  function invalidateLayers() { labelsDirty = sceneDirty = true; }
  function invalidateLayout() { panelsDirty = labelsDirty = true; }
  let nextFrame = 0;
  let opening = null;
  function approaching() { return opening?.active && !opening.ready; }

  function start({
    campus, layers, mapCtrl, ui, shuttlePref, layout, lighting, flushHover, onFirstFrame, debugMode,
    opening: flight, onArrive, experiences,
  }) {
    opening = flight;
    const { scene, camera, renderer } = campus;
    const { measurePanels, positionSheet, layoutLabels } = layout;
    let lastMode, lastPitch, lastAzimuth;
    function syncControls() {
      const is3D = mapCtrl.is3D();
      const pitchDeg = THREE.MathUtils.radToDeg(mapCtrl.current.pitch);
      const azimuth = mapCtrl.getAzimuth();
      if (lastMode === is3D && Math.abs(pitchDeg - lastPitch) <= .1 &&
          Math.abs(azimuth - lastAzimuth) <= THREE.MathUtils.degToRad(.1)) return;
      ui.updateCameraControls({ is3D, pitchDeg: Math.round(pitchDeg), azimuth });
      lastMode = is3D;
      lastPitch = pitchDeg;
      lastAzimuth = azimuth;
    }

    const world = new THREE.Matrix4(), projection = new THREE.Matrix4();
    let lastTime = performance.now(), lastDraw = lastTime;
    let details, bldgDetails, sportsDetails, loadingDetails = false;
    let firstFrameDone = false, arrived = false;
    const SHOW_STATS = debugMode && new URLSearchParams(window.location.search).get('stats') === '1';
    let statsEl = null;
    let frameTimeAcc = 0, frameTimeCount = 0, avgFrameMs = 0, lastStatsPaint = 0;
    if (SHOW_STATS) {
      statsEl = document.createElement('div');
      statsEl.id = 'debug-stats-badge';
      statsEl.className = 'debug-stats-badge';
      document.body.appendChild(statsEl);
    }

    function animate(now) {
      requestAnimationFrame(animate);
      const { driverView, followedBus, shuttle, rail, walkRouting, locate } = layers;
      const driving = Boolean(driverView?.isActive());
      const {tour,vegetation} = experiences;
      if (driving && tour?.active) tour.exit(true);
      let touring = tour?.active;
      flushHover(driving || approaching() || touring);
      if (now < nextFrame - .75) return;
      const interval = 1000 / (campus.saving ? 30 : 60);
      nextFrame = (now - nextFrame >= interval ? now : nextFrame) + interval;

      const dt = (now - lastTime) * .001;
      lastTime = now;
      const tracking = !touring && (driving || !!followedBus);
      if (opening && !opening.active) opening = null;
      if (opening) {
        opening.update(now);
        // The edge blend continues briefly after the camera settles.
        sceneDirty = true;
      } else if (touring) {
        tour.update(now);
        touring = tour.active;
      } else if (tracking) {
        shuttle?.update(dt);
        if (driving) driverView.update(dt);
        else if (followedBus) {
          mapCtrl.followVehicle(followedBus.worldPos, followedBus.forward, dt);
          ui.updateFollowHud(followedBus);
          if (locate?.isActive() && locate.update(dt, camera, innerHeight)) sceneDirty = true;
        }
      } else {
        mapCtrl.update(now, dt);
        if (locate?.isActive() && locate.update(dt, camera, innerHeight)) {
          sceneDirty = true;
        }
      }

      if (!arrived && !approaching()) {
        arrived = true;
        onArrive();
      }
      if (!driving) {
        if (panelsDirty) {
          panelsDirty = false;
          measurePanels();
        }
        positionSheet(dt,touring ? tour.offset : undefined);
      }
      camera.updateMatrixWorld();
      // Arrival precedes the end of the terrain fade. Wait for both the
      // first render and the complete flight, including manual takeover.
      if (!loadingDetails && firstFrameDone && !opening?.active) {
        loadingDetails = true;
        experiences.ready();
        import('./landmarks/manager.js').then(({ createDetails }) => {
          details = createDetails(campus, invalidateScene, lighting.requestShadowUpdate);
          invalidateScene();
        }).catch(err => console.warn('Using base campus geometry', err));
        import('./buildingDetails.js').then(({ createBuildingDetails }) => {
          bldgDetails = createBuildingDetails(campus, invalidateScene, lighting.requestShadowUpdate);
          campus.bldgs.attachDetails(bldgDetails);
          invalidateScene();
        }).catch(err => console.warn('Using base campus building extrusions', err));
        import('./sportsDetails.js').then(({ createSportsDetails }) => {
          sportsDetails = createSportsDetails(campus, invalidateScene, lighting.requestShadowUpdate);
          invalidateScene();
        }).catch(err => console.warn('Using base sports pitch slabs', err));
      }
      const moved = !world.equals(camera.matrixWorld) || !projection.equals(camera.projectionMatrix);
      if (moved || tracking || sceneDirty || shuttle?.isAnimating() || Boolean(rail && !shuttlePref.paused) || walkRouting?.renderer.hasRoute()) {
        const elapsed = (now - lastDraw) * .001;
        lastDraw = now;
        if (!tracking && arrived) shuttle?.update(elapsed);
        rail?.update(elapsed);
        walkRouting?.renderer.update(elapsed);
        if (arrived && (moved || labelsDirty)) shuttle?.orientSigns(camera, driving);
        const pendingFleet = arrived && shuttle?.updateBatches(camera, moved || labelsDirty);
        // Skip paving samples when the joints become subpixel at map scale.
        campus.roads.setPathDetail(driving || mapCtrl.current.distance < innerHeight * (campus.saving ? .4 : .65));
        campus.terraces?.update(mapCtrl.current.distance, campus.saving);
        details?.update(camera, campus.saving || (touring && tour.moving), lighting.current.nightFactor);
        const pendingBldgDetails = bldgDetails?.update(camera, campus.saving || (touring && tour.moving), lighting.current.nightFactor, elapsed);
        sportsDetails?.update(camera, campus.saving || (touring && tour.moving), lighting.current.nightFactor, layers.exaggeration);
        vegetation?.update(camera,campus.saving,lighting.current.nightFactor,layers.exaggeration);
        campus.water.update(elapsed, campus.saving);
        if (!firstFrameDone) perfMark('cuhk:firstRender:start');
        const tRender0 = SHOW_STATS ? performance.now() : 0;
        renderer.render(scene, camera);
        if (SHOW_STATS) {
          frameTimeAcc += performance.now() - tRender0;
          frameTimeCount++;
          if (now - lastStatsPaint >= 350 && statsEl) {
            avgFrameMs = frameTimeAcc / Math.max(1, frameTimeCount);
            frameTimeAcc = 0;
            frameTimeCount = 0;
            lastStatsPaint = now;
            const progN = renderer.info.programs ? renderer.info.programs.length : 0;
            const calls = renderer.info.render.calls;
            const tris = renderer.info.render.triangles;
            const firstMs = Math.round(performance.getEntriesByName('cuhk:firstRender:end')[0]?.startTime || 0);
            const aoBake = campus.workerTimings?.aoBakeMs ?? 0;
            const aoInfo = campus.ao?.getStats?.();
            const bdInfo = bldgDetails?.getStats?.();
            const rwInfo = campus.terraces?.getStats?.();
            const spInfo = sportsDetails?.getStats?.();
            const currentLighting = lighting.current;
            statsEl.textContent =
              `mode=${currentLighting.mode} time=${formatMinutesHHMM(currentLighting.minutesHKT)} alt=${currentLighting.altDeg}° night=${currentLighting.nightFactor.toFixed(2)}\n` +
              `programs=${progN} calls=${calls} tris=${tris} shadowUpd=${lighting.shadowRecomputes} renderMs=${avgFrameMs.toFixed(2)}\n` +
              `firstMs=${firstMs} aoBakeMs=${aoBake} ao=${aoInfo ? (aoInfo.enabled ? `${aoInfo.texSize}/${aoInfo.vramKB}KB` : 'off') : 'n/a'} bd=${bdInfo ? `L1:${bdInfo.lod1Vis}/L2:${bdInfo.lod2Vis}/${bdInfo.tris}t` : 'lazy'} rw=${rwInfo ? `${rwInfo.macroTris}+${rwInfo.detailTris}t/${rwInfo.calls}c` : 'n/a'} sp=${spInfo ? `${spInfo.tris}t/${spInfo.calls}c${spInfo.equipVis ? '/eq' : ''}` : 'base'}`;
          }
        }
        if (!firstFrameDone) {
          firstFrameDone = true;
          perfMark('cuhk:firstRender:end');
          perfMeasure('cuhk:firstWebGLRender', 'cuhk:firstRender:start', 'cuhk:firstRender:end');
          perfMeasure('cuhk:totalToFirstRender', 'cuhk:boot:start', 'cuhk:firstRender:end');
          onFirstFrame();
        }
        world.copy(camera.matrixWorld);
        projection.copy(camera.projectionMatrix);
        sceneDirty = Boolean(pendingFleet || pendingBldgDetails);
      }
      if (!arrived) return;
      if (!touring && !layers.labelsSuppressed && (moved || labelsDirty)) {
        layoutLabels();
        labelsDirty = false;
      }
      if (!driving && (moved || lastMode !== mapCtrl.is3D())) syncControls();
    }

    requestAnimationFrame(animate);
  }

  return {
    start, invalidateScene, invalidateLayers, invalidateLayout,
    approaching,
    get buildingShadowsPending() { return !!opening?.buildingShadowsPending; },
    takeOverOpening() { opening?.takeOver(); },
    invalidateLabels() { labelsDirty = true; },
    resetFrameTime() { nextFrame = 0; },
  };
}
