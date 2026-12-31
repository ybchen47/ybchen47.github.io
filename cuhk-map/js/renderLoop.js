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
    opening: flight, onArrive,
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
      flushHover(driving || approaching());
      if (now < nextFrame - .75) return;
      const interval = 1000 / (campus.saving ? 30 : 60);
      nextFrame = (now - nextFrame >= interval ? now : nextFrame) + interval;

      const dt = (now - lastTime) * .001;
      lastTime = now;
      const tracking = driving || !!followedBus;
      if (opening && !opening.active) opening = null;
      if (opening) {
        opening.update(now);
        // The edge blend continues briefly after the camera settles.
        sceneDirty = true;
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
        positionSheet(dt);
      }
      camera.updateMatrixWorld();
      const moved = !world.equals(camera.matrixWorld) || !projection.equals(camera.projectionMatrix);
      if (moved || tracking || sceneDirty || shuttle?.isAnimating() || Boolean(rail && !shuttlePref.paused) || walkRouting?.renderer.hasRoute()) {
        const elapsed = (now - lastDraw) * .001;
        lastDraw = now;
        if (!tracking && arrived) shuttle?.update(elapsed);
        rail?.update(elapsed);
        walkRouting?.renderer.update(elapsed);
        if (arrived && (moved || labelsDirty)) shuttle?.orientSigns(camera, driving);
        // Skip paving samples when the joints become subpixel at map scale.
        campus.roads.setPathDetail(driving || mapCtrl.current.distance < innerHeight * (campus.saving ? .4 : .65));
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
            const currentLighting = lighting.current;
            statsEl.textContent =
              `mode=${currentLighting.mode} time=${formatMinutesHHMM(currentLighting.minutesHKT)} alt=${currentLighting.altDeg}° night=${currentLighting.nightFactor.toFixed(2)}\n` +
              `programs=${progN} calls=${calls} shadowUpd=${lighting.shadowRecomputes} lamps=${lighting.lampCount} renderMs=${avgFrameMs.toFixed(2)}`;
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
        sceneDirty = false;
      }
      if (!arrived) return;
      if (!layers.labelsSuppressed && (moved || labelsDirty)) {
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
    takeOverOpening() { opening?.takeOver(); },
    invalidateLabels() { labelsDirty = true; },
    resetFrameTime() { nextFrame = 0; },
  };
}
