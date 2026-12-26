import * as THREE from 'three';

/**
 * First-person "Driver's View" (司機視角) controller for CUHK Shuttle Buses & Paid Minibuses.
 *
 * Features:
 * - 0.8s smooth ease-in-out transitions for both entering and exiting the driver's seat.
 * - Eye point: coach = worldPos + forward * 3.2m + up 2.3m; minibus = forward * 1.8m + up 1.9m.
 * - Look target: 10m ahead along route (via sampleBusAhead) + up 1.8m.
 * - Exponential smoothing: height & pitch tau=0.25s, yaw tau=0.12s (wrapping +-180 deg cleanly).
 * - Look-around drag (horizontal +-100 deg, vertical +-30 deg) with 1.5s auto-recenter.
 * - Vertical gradient sky dome (#e4ebf1 horizon -> #9fc3e6 zenith) following camera.
 * - Dynamic +-160m vehicle-following shadow frustum (refreshed every 0.5s or >20m travel).
 * - Atomic state snapshot & 100% faithful restoration on exit.
 */

const TRANSITION_SEC = 0.8;
const MAX_LOOK_YAW = (100 * Math.PI) / 180;
const MAX_LOOK_PITCH = (30 * Math.PI) / 180;
const RECENTER_DELAY_SEC = 1.5;

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function wrapAngleDiff(fromRad, toRad) {
  return Math.atan2(Math.sin(toRad - fromRad), Math.cos(toRad - fromRad));
}

function getDriverFov() {
  return window.innerHeight > window.innerWidth && window.innerWidth <= 680 ? 75 : 68;
}

function createSkyDome() {
  const geo = new THREE.SphereGeometry(2200, 32, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uHorizonColor: { value: new THREE.Color('#e4ebf1') },
      uZenithColor: { value: new THREE.Color('#9fc3e6') },
      uSunDir: { value: new THREE.Vector3(0.54, 0.74, 0.40).normalize() },
      uSunGlowColor: { value: new THREE.Color('#fff6e8') },
      uSunGlowStrength: { value: 0.16 },
    },
    vertexShader: `
      varying vec3 vLocalDir;
      void main() {
        vLocalDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uHorizonColor;
      uniform vec3 uZenithColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunGlowColor;
      uniform float uSunGlowStrength;
      varying vec3 vLocalDir;
      void main() {
        vec3 dir = normalize(vLocalDir);
        float t = smoothstep(0.0, 0.58, max(0.0, dir.y));
        vec3 col = mix(uHorizonColor, uZenithColor, t);
        float sunCos = max(0.0, dot(dir, normalize(uSunDir)));
        float halo = pow(sunCos, 10.0) * 0.45 + pow(sunCos, 96.0) * 0.9;
        col += uSunGlowColor * halo * uSunGlowStrength * smoothstep(-0.08, 0.08, dir.y);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'DriverSkyDome';
  mesh.visible = false;
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}

export function createDriverView({
  scene,
  camera,
  renderer,
  sunLight,
  mapCtrl,
  terrain,
  shuttle,
  getCurrentExag,
  applyExaggeration,
  setLabelsSuppressed,
  getLightingState,
  onRestoreLighting,
  onHudUpdate,
  onModeChange,
}) {
  const skyDome = createSkyDome();
  scene.add(skyDome);

  // Mode: 'off' | 'entering' | 'active' | 'exiting'
  let mode = 'off';
  let activeBus = null;
  let transTime = 0;

  // Saved pre-driver world & camera state for 100% exact restoration
  let savedState = null;

  // Transition start pose
  const startPos = new THREE.Vector3();
  const startQuat = new THREE.Quaternion();
  let startFov = 42;

  // Smoothed driver camera state
  let smoothEyeY = 0;
  let smoothYaw = 0;
  let smoothPitch = 0;
  let poseInitialized = false;

  // Free look-around state
  let lookYaw = 0;
  let lookPitch = 0;
  let lookDragging = false;
  let lookLastPtr = { x: 0, y: 0 };
  let lookIdleTimer = 0;

  // Dynamic shadow tracking state
  const sunDirOffset = new THREE.Vector3();
  const lastShadowPos = new THREE.Vector3();
  let shadowTimer = 0;

  // Scratch vectors & objects
  const tmpEye = new THREE.Vector3();
  const tmpAhead = new THREE.Vector3();
  const tmpLookMat = new THREE.Matrix4();
  const tmpDriverQuat = new THREE.Quaternion();
  const tmpUp = new THREE.Vector3(0, 1, 0);
  const tmpDir = new THREE.Vector3();

  // Bind look-around drag directly on canvas (active only during driver mode)
  const domEl = renderer.domElement;
  domEl.addEventListener('pointerdown', (e) => {
    if (mode !== 'active' && mode !== 'entering') return;
    if (e.pointerType !== 'touch' && e.button !== 0) return;
    lookDragging = true;
    lookIdleTimer = 0;
    lookLastPtr = { x: e.clientX, y: e.clientY };
  });

  window.addEventListener('pointermove', (e) => {
    if (!lookDragging || (mode !== 'active' && mode !== 'entering')) return;
    const dx = e.clientX - lookLastPtr.x;
    const dy = e.clientY - lookLastPtr.y;
    lookLastPtr = { x: e.clientX, y: e.clientY };
    lookYaw = Math.max(-MAX_LOOK_YAW, Math.min(MAX_LOOK_YAW, lookYaw - dx * 0.0045));
    lookPitch = Math.max(-MAX_LOOK_PITCH, Math.min(MAX_LOOK_PITCH, lookPitch - dy * 0.0038));
    lookIdleTimer = 0;
  });

  const endLookDrag = () => {
    lookDragging = false;
  };
  window.addEventListener('pointerup', endLookDrag);
  window.addEventListener('pointercancel', endLookDrag);

  function computeDriverPose(entry, dt, immediate = false) {
    const isMinibus = entry.route.vehicle === 'minibus';
    const fwdOff = isMinibus ? 1.8 : 3.2;
    const upOff = isMinibus ? 1.9 : 2.3;

    const rawEyeX = entry.worldPos.x + entry.forward.x * fwdOff;
    const rawEyeY = entry.worldPos.y + upOff;
    const rawEyeZ = entry.worldPos.z + entry.forward.z * fwdOff;

    shuttle.sampleBusAhead(entry, 10.0, tmpAhead);
    tmpAhead.y += 1.8;

    const dx = tmpAhead.x - rawEyeX;
    const dy = tmpAhead.y - rawEyeY;
    const dz = tmpAhead.z - rawEyeZ;
    const horiz = Math.max(0.1, Math.hypot(dx, dz));
    const targetYaw = Math.atan2(dx, dz);
    const targetPitch = Math.max(-0.42, Math.min(0.42, Math.atan2(dy, horiz)));

    if (!poseInitialized || immediate) {
      smoothEyeY = rawEyeY;
      smoothYaw = targetYaw;
      smoothPitch = targetPitch;
      poseInitialized = true;
    } else {
      const safeDt = Math.min(0.05, Math.max(0.001, dt));
      const kHeightPitch = 1.0 - Math.exp(-safeDt / 0.25);
      const kYaw = 1.0 - Math.exp(-safeDt / 0.12);

      smoothEyeY += (rawEyeY - smoothEyeY) * kHeightPitch;
      smoothPitch += (targetPitch - smoothPitch) * kHeightPitch;
      smoothYaw += wrapAngleDiff(smoothYaw, targetYaw) * kYaw;
    }

    // Auto-recenter look-around 1.5s after release
    if (!lookDragging && (Math.abs(lookYaw) > 1e-4 || Math.abs(lookPitch) > 1e-4)) {
      lookIdleTimer += dt;
      if (lookIdleTimer >= RECENTER_DELAY_SEC) {
        const kRec = 1.0 - Math.exp(-Math.min(0.05, Math.max(0.001, dt)) / 0.28);
        lookYaw *= 1.0 - kRec;
        lookPitch *= 1.0 - kRec;
        if (Math.abs(lookYaw) < 0.002) lookYaw = 0;
        if (Math.abs(lookPitch) < 0.002) lookPitch = 0;
      }
    }

    const finalYaw = smoothYaw + lookYaw;
    const finalPitch = Math.max(-0.65, Math.min(0.65, smoothPitch + lookPitch));

    tmpEye.set(rawEyeX, smoothEyeY, rawEyeZ);
    const cosP = Math.cos(finalPitch);
    tmpDir.set(Math.sin(finalYaw) * cosP, Math.sin(finalPitch), Math.cos(finalYaw) * cosP);
    tmpLookMat.lookAt(tmpEye, tmpAhead.copy(tmpEye).add(tmpDir), tmpUp);
    tmpDriverQuat.setFromRotationMatrix(tmpLookMat);
    return { pos: tmpEye, quat: tmpDriverQuat };
  }

  function updateVehicleShadow(pos, dt, force = false) {
    shadowTimer += dt;
    const moved = pos.distanceTo(lastShadowPos);
    if (!force && (moved < 1e-5 || (shadowTimer < 0.5 && moved < 20.0))) return;

    shadowTimer = 0;
    lastShadowPos.copy(pos);
    sunLight.target.position.copy(pos);
    sunLight.position.copy(pos).add(sunDirOffset);
    sunLight.target.updateMatrixWorld();
    sunLight.shadow.camera.updateProjectionMatrix();
    renderer.shadowMap.needsUpdate = true;
  }

  function syncLighting(state) {
    if (!state) return;
    const u = skyDome.material.uniforms;
    u.uHorizonColor.value.set(state.skyHorizon || '#e4ebf1');
    u.uZenithColor.value.set(state.skyZenith || '#9fc3e6');
    if (state.sunDir) u.uSunDir.value.set(state.sunDir[0], state.sunDir[1], state.sunDir[2]).normalize();
    u.uSunGlowColor.value.set(state.sunGlowColor || state.sunColor || '#fff6e8');
    u.uSunGlowStrength.value = state.sunGlowStrength ?? 0.16;

    const dir = state.shadowDir || state.sunDir;
    if (dir) {
      sunDirOffset.set(dir[0], dir[1], dir[2]).normalize().multiplyScalar(650);
      if (mode !== 'off' && activeBus) {
        sunLight.target.position.copy(lastShadowPos);
        sunLight.position.copy(lastShadowPos).add(sunDirOffset);
        sunLight.target.updateMatrixWorld();
        if (renderer.shadowMap.enabled) renderer.shadowMap.needsUpdate = true;
      }
    }
  }

  function enter(busEntry) {
    if (!busEntry) return;
    if (mode === 'active' || mode === 'entering') {
      activeBus = busEntry;
      shuttle.setHiddenBus(busEntry);
      poseInitialized = false;
      lookYaw = 0;
      lookPitch = 0;
      return;
    }

    // Snapshot every rendering/camera parameter for exact restore on exit
    savedState = {
      fov: camera.fov,
      near: camera.near,
      far: camera.far,
      pos: camera.position.clone(),
      quat: camera.quaternion.clone(),
      fogDensity: scene.fog ? scene.fog.density : 0.00018,
      exag: getCurrentExag(),
      sunPos: sunLight.position.clone(),
      sunTargetPos: sunLight.target.position.clone(),
      shadowAutoUpdate: renderer.shadowMap.autoUpdate,
      shadowBounds: {
        left: sunLight.shadow.camera.left,
        right: sunLight.shadow.camera.right,
        top: sunLight.shadow.camera.top,
        bottom: sunLight.shadow.camera.bottom,
        near: sunLight.shadow.camera.near,
        far: sunLight.shadow.camera.far,
      },
    };

    // Sync sky dome and sun/moon offset to current solar lighting state
    const curLight = getLightingState?.();
    if (curLight) {
      syncLighting(curLight);
    } else {
      sunDirOffset
        .copy(sunLight.position)
        .sub(sunLight.target.position)
        .normalize()
        .multiplyScalar(650);
    }

    startPos.copy(camera.position);
    startQuat.copy(camera.quaternion);
    startFov = camera.fov;

    activeBus = busEntry;
    mode = 'entering';
    transTime = 0;
    poseInitialized = false;
    lookYaw = 0;
    lookPitch = 0;
    lookIdleTimer = 0;
    lookDragging = false;

    // Apply driver-mode rendering parameters (clear any sidebar view offset so windshield is centered)
    mapCtrl.setEnabled(false);
    applyExaggeration(1.0);
    camera.clearViewOffset();
    camera.near = 0.3;
    camera.far = 2500;
    camera.updateProjectionMatrix();

    if (scene.fog) scene.fog.density = 0.0012;
    terrain.setPlinthVisible(false);
    skyDome.visible = true;
    setLabelsSuppressed(true);
    shuttle.setHiddenBus(activeBus);

    // Narrow shadow frustum to +-160m around vehicle
    sunLight.shadow.camera.left = -160;
    sunLight.shadow.camera.right = 160;
    sunLight.shadow.camera.top = 160;
    sunLight.shadow.camera.bottom = -160;
    sunLight.shadow.camera.near = 50;
    sunLight.shadow.camera.far = 1400;
    renderer.shadowMap.autoUpdate = false;
    updateVehicleShadow(activeBus.worldPos, 0, true);

    if (onModeChange) onModeChange(true, activeBus);
  }

  function finishExitRestore() {
    mode = 'off';
    activeBus = null;
    poseInitialized = false;
    lookYaw = 0;
    lookPitch = 0;
    lookDragging = false;

    shuttle.setHiddenBus(null);
    skyDome.visible = false;
    terrain.setPlinthVisible(true);
    setLabelsSuppressed(false);

    if (savedState) {
      camera.fov = savedState.fov;
      camera.near = savedState.near;
      camera.far = savedState.far;
      camera.position.copy(savedState.pos);
      camera.quaternion.copy(savedState.quat);
      camera.updateProjectionMatrix();

      if (scene.fog) scene.fog.density = savedState.fogDensity;
      applyExaggeration(savedState.exag);

      sunLight.target.position.set(0, 0, 0);
      sunLight.target.updateMatrixWorld();
      const sb = savedState.shadowBounds;
      sunLight.shadow.camera.left = sb.left;
      sunLight.shadow.camera.right = sb.right;
      sunLight.shadow.camera.top = sb.top;
      sunLight.shadow.camera.bottom = sb.bottom;
      sunLight.shadow.camera.near = sb.near;
      sunLight.shadow.camera.far = sb.far;
      sunLight.shadow.camera.updateProjectionMatrix();
      renderer.shadowMap.autoUpdate = savedState.shadowAutoUpdate;
      if (onRestoreLighting) {
        onRestoreLighting();
      } else {
        sunLight.position.copy(savedState.sunPos);
        renderer.shadowMap.needsUpdate = renderer.shadowMap.enabled;
      }
      savedState = null;
    }

    mapCtrl.setEnabled(true);
    if (onModeChange) onModeChange(false, null);
  }

  function exit(immediate = false) {
    if (mode === 'off') return;
    if (immediate || !savedState) {
      finishExitRestore();
      return;
    }
    if (mode === 'exiting') return;

    startPos.copy(camera.position);
    startQuat.copy(camera.quaternion);
    startFov = camera.fov;
    mode = 'exiting';
    transTime = 0;
    lookDragging = false;
    shuttle.setHiddenBus(null);
  }

  function update(dt) {
    if (mode === 'off') return false;
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    const driverFov = getDriverFov();

    if (mode === 'entering' && activeBus) {
      transTime += safeDt;
      const t = Math.min(1.0, transTime / TRANSITION_SEC);
      const e = easeInOutCubic(t);
      const target = computeDriverPose(activeBus, safeDt, !poseInitialized);

      camera.position.lerpVectors(startPos, target.pos, e);
      camera.quaternion.slerpQuaternions(startQuat, target.quat, e);
      camera.fov = startFov + (driverFov - startFov) * e;
      camera.updateProjectionMatrix();

      skyDome.position.copy(camera.position);
      updateVehicleShadow(activeBus.worldPos, safeDt, false);
      if (onHudUpdate) onHudUpdate(activeBus);

      if (t >= 1.0) {
        mode = 'active';
      }
      return true;
    }

    if (mode === 'active' && activeBus) {
      const target = computeDriverPose(activeBus, safeDt, false);
      camera.position.copy(target.pos);
      camera.quaternion.copy(target.quat);
      if (Math.abs(camera.fov - driverFov) > 0.1) {
        camera.fov = driverFov;
        camera.updateProjectionMatrix();
      }
      skyDome.position.copy(camera.position);
      updateVehicleShadow(activeBus.worldPos, safeDt, false);
      if (onHudUpdate) onHudUpdate(activeBus);
      return true;
    }

    if (mode === 'exiting' && savedState) {
      transTime += safeDt;
      const t = Math.min(1.0, transTime / TRANSITION_SEC);
      const e = easeInOutCubic(t);

      camera.position.lerpVectors(startPos, savedState.pos, e);
      camera.quaternion.slerpQuaternions(startQuat, savedState.quat, e);
      camera.fov = startFov + (savedState.fov - startFov) * e;
      camera.updateProjectionMatrix();
      skyDome.position.copy(camera.position);

      if (t >= 1.0) {
        finishExitRestore();
      }
      return true;
    }

    return false;
  }

  return {
    enter,
    exit,
    update,
    syncLighting,
    isActive: () => mode !== 'off',
    getMode: () => mode,
    getActiveBus: () => activeBus,
  };
}
