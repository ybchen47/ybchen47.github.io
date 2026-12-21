import * as THREE from 'three';

/**
 * Apple Maps-style Camera & Input Controller for Three.js.
 *
 * Interaction model (matching macOS Apple Maps):
 * - Default view: 2D Top-Down orthographic-feel overhead map (pitch ≈ 0°, North Up)
 * - Left-click + Drag: Pan horizontally across the campus ground plane (XZ)
 * - Multi-directional Wheel / Trackpad 2-Finger Scroll (deltaX, deltaY): Pan smoothly in all directions
 * - Trackpad Pinch-to-Zoom (wheel + ctrlKey, or Safari gesturechange scale) / Cmd+Wheel / +/- buttons: Zoom
 * - Trackpad 2-Finger Rotate (Safari/WebKit gesturechange rotation) / 2-Finger Touch Rotate /
 *   Right-Click Drag / Option(Alt)+Drag / Shift+Drag / Compass Dial Drag: Rotate heading (azimuth) & adjust 3D pitch
 * - 3D Button & Pitch Slider: Smoothly toggle between 2D (0°) and 3D (e.g. 52°) or dial any tilt 0°–72°
 */

const MIN_PITCH = 0.0005;           // ~0° pure 2D top-down (avoids lookAt gimbal singularity)
const MAX_PITCH = (72 * Math.PI) / 180; // 72° low-altitude 3D perspective
const DEFAULT_3D_PITCH = (52 * Math.PI) / 180;
const MIN_DIST = 110;
const MAX_DIST = 4600; // Room for long routes on portrait screens
const BOUND_X = 1040;
const BOUND_Z = 1120;

export class AppleMapController {
  constructor(camera, domElement, sampler, options = {}) {
    this.camera = camera;
    this.domElement = domElement;
    this.sampler = sampler;
    this.cameraFloor = options.cameraFloor;
    this.exaggeration = 1.0;

    this.onChange = options.onChange || (() => {});
    this.onUserInteract = options.onUserInteract || (() => {});

    // Target (desired) camera state — default: 2D Top-Down centered on CUHK campus
    const initX = 40;
    const initZ = 40;
    const initY = sampler ? sampler.sampleRaw(initX, initZ) : 40;

    this.target = {
      x: initX,
      y: initY,
      z: initZ,
      distance: 2150,
      azimuth: 0.0,        // 0 = North Up
      pitch: MIN_PITCH,    // Start in 2D map view!
    };

    // Smoothed current state
    this.current = { ...this.target };

    // Flight animation state
    this._anim = null;

    // Pointer / gesture tracking
    this._dragMode = null; // 'pan' | 'orbit'
    this._lastPtr = { x: 0, y: 0 };
    this._activeTouches = new Map();
    this._prevTouchState = null;
    this._gestureBase = null;
    this._lastNotified3D = false;

    this._bindEvents();
    this._applyCamera();
  }

  setExaggeration(exag) {
    this.exaggeration = exag;
  }

  is3D() {
    return this.target.pitch > 0.12;
  }

  getPitchDeg() {
    return Math.round((this.current.pitch * 180) / Math.PI);
  }

  getTargetPitchDeg() {
    return Math.round((this.target.pitch * 180) / Math.PI);
  }

  getAzimuth() {
    return this.current.azimuth;
  }

  getFocusPoint() {
    return new THREE.Vector3(this.current.x, this.current.y, this.current.z);
  }

  cancelFlight() {
    this._anim = null;
  }

  /**
   * Toggle smoothly between 2D overhead (0°) and 3D perspective (52°).
   */
  toggle3D() {
    this.cancelFlight();
    if (this.is3D()) {
      this.setPitchDeg(0);
    } else {
      this.setPitchDeg(52);
      // Slight subtle zoom-in when entering 3D from very high 2D overview so relief pops immediately
      if (this.target.distance > 1650) {
        this.target.distance = 1380;
      }
    }
    this._emitChange();
  }

  setPitchDeg(deg) {
    this.cancelFlight();
    const rad = Math.max(MIN_PITCH, Math.min(MAX_PITCH, (deg * Math.PI) / 180));
    this.target.pitch = rad;
    this._emitChange();
  }

  nudgePitchDeg(deltaDeg) {
    const curDeg = (this.target.pitch * 180) / Math.PI;
    this.setPitchDeg(curDeg + deltaDeg);
  }

  rotateByRad(deltaRad) {
    this.cancelFlight();
    this.target.azimuth += deltaRad;
    this._emitChange();
  }

  resetNorth() {
    this.cancelFlight();
    // Shortest angular path to 0 (North Up)
    const cur = this.target.azimuth;
    const wrapped = Math.atan2(Math.sin(cur), Math.cos(cur));
    this.current.azimuth = Math.atan2(Math.sin(this.current.azimuth), Math.cos(this.current.azimuth));
    this.target.azimuth = 0;
    if (Math.abs(wrapped) > 0.001) {
      this._emitChange();
    }
  }

  zoomByFactor(factor) {
    this.cancelFlight();
    this.target.distance = Math.max(MIN_DIST, Math.min(MAX_DIST, this.target.distance * factor));
    this._emitChange();
  }

  /**
   * Smoothly fly to a campus focus point, preserving 2D/3D mode unless pitchRad is explicitly given.
   */
  flyTo({ x, y, z, distance, azimuth = null, pitchRad = null, durationMs = 780 }) {
    const groundY =
      y !== undefined
        ? y
        : this.sampler
          ? this.sampler.sample(x, z, this.exaggeration)
          : this.current.y;

    const toAzimuth = azimuth !== null ? this._shortestAngleTarget(this.current.azimuth, azimuth) : this.target.azimuth;
    const toPitch =
      pitchRad !== null
        ? Math.max(MIN_PITCH, Math.min(MAX_PITCH, pitchRad))
        : this.target.pitch;
    const toDist = Math.max(MIN_DIST, Math.min(MAX_DIST, distance ?? this.target.distance));

    this._anim = {
      startTime: performance.now(),
      duration: durationMs,
      from: { ...this.current },
      to: {
        x: Math.max(-BOUND_X, Math.min(BOUND_X, x)),
        y: groundY,
        z: Math.max(-BOUND_Z, Math.min(BOUND_Z, z)),
        distance: toDist,
        azimuth: toAzimuth,
        pitch: toPitch,
      },
    };
    this.target = { ...this._anim.to };
    this._emitChange();
  }

  /**
   * Smoothly track a moving 3D vehicle (automatically enters 3D chase angle).
   */
  followVehicle(worldPos, forwardVec, dt) {
    this.cancelFlight();
    const desiredAzimuth = Math.atan2(-forwardVec.x, -forwardVec.z) + 0.32;
    const targetAz = this._shortestAngleTarget(this.current.azimuth, desiredAzimuth);
    const alpha = 1 - Math.exp(-3.4 * Math.min(dt, 0.05));

    this.target.x = worldPos.x + forwardVec.x * 18;
    this.target.y = worldPos.y + 8;
    this.target.z = worldPos.z + forwardVec.z * 18;
    this.target.distance = 175;
    this.target.pitch = Math.max((48 * Math.PI) / 180, this.target.pitch);
    this.target.azimuth = targetAz;

    this.current.x += (this.target.x - this.current.x) * alpha;
    this.current.y += (this.target.y - this.current.y) * alpha;
    this.current.z += (this.target.z - this.current.z) * alpha;
    this.current.distance += (this.target.distance - this.current.distance) * alpha;
    this.current.pitch += (this.target.pitch - this.current.pitch) * alpha;
    this.current.azimuth += (this.target.azimuth - this.current.azimuth) * alpha;

    this._applyCamera();
    this._emitChange();
  }

  /**
   * Pan the ground focus point by screen pixels (dxPx, dyPx).
   * Matches Apple Maps ground-glued panning in both 2D and 3D modes.
   */
  panByPixels(dxPx, dyPx) {
    const h = Math.max(1, this.domElement.clientHeight);
    const fovRad = (this.camera.fov * Math.PI) / 180;
    const metersPerPx = (2.0 * this.current.distance * Math.tan(fovRad * 0.5)) / h;

    // Gentle foreshortening compensation when tilted in 3D
    const tiltFactor = 1.0 / Math.max(0.38, Math.cos(this.current.pitch));
    const az = this.current.azimuth;

    // Ground right vector (+X when az=0), ground up vector (-Z North when az=0)
    const rx = Math.cos(az);
    const rz = -Math.sin(az);
    const ux = -Math.sin(az);
    const uz = -Math.cos(az);

    const moveRight = -dxPx * metersPerPx;
    const moveUp = dyPx * metersPerPx * tiltFactor;

    this.target.x = Math.max(-BOUND_X, Math.min(BOUND_X, this.target.x + rx * moveRight + ux * moveUp));
    this.target.z = Math.max(-BOUND_Z, Math.min(BOUND_Z, this.target.z + rz * moveRight + uz * moveUp));
    if (this.sampler) {
      this.target.y = this.sampler.sample(this.target.x, this.target.z, this.exaggeration);
    }
  }

  update(now, dt) {
    if (this._anim) {
      const t = Math.min(1, (now - this._anim.startTime) / this._anim.duration);
      const ease = 1 - Math.pow(1 - t, 3);
      const { from, to } = this._anim;
      this.current.x = from.x + (to.x - from.x) * ease;
      this.current.y = from.y + (to.y - from.y) * ease;
      this.current.z = from.z + (to.z - from.z) * ease;
      this.current.distance = from.distance + (to.distance - from.distance) * ease;
      this.current.azimuth = from.azimuth + (to.azimuth - from.azimuth) * ease;
      this.current.pitch = from.pitch + (to.pitch - from.pitch) * ease;
      if (t >= 1) this._anim = null;
    } else {
      // Silky Apple Maps exponential inertia damping
      const safeDt = Math.min(0.05, Math.max(0.001, dt));
      const k = 1 - Math.exp(-12.5 * safeDt);
      const kY = 1 - Math.exp(-6.5 * safeDt);

      // Keep focus height gently tracking terrain relief beneath focus point
      if (this.sampler) {
        this.target.y = this.sampler.sample(this.target.x, this.target.z, this.exaggeration);
      }

      this.current.x += (this.target.x - this.current.x) * k;
      this.current.y += (this.target.y - this.current.y) * kY;
      this.current.z += (this.target.z - this.current.z) * k;
      this.current.distance += (this.target.distance - this.current.distance) * k;
      this.current.azimuth += (this.target.azimuth - this.current.azimuth) * k;
      this.current.pitch += (this.target.pitch - this.current.pitch) * k;
    }

    this._applyCamera();

    const now3D = this.is3D();
    if (now3D !== this._lastNotified3D) {
      this._lastNotified3D = now3D;
      this._emitChange();
    }
  }

  _applyCamera() {
    const { x, y, z, distance, azimuth, pitch } = this.current;
    const horiz = distance * Math.sin(pitch);
    const vert = distance * Math.cos(pitch);

    this.camera.position.set(
      x + horiz * Math.sin(azimuth),
      y + vert,
      z + horiz * Math.cos(azimuth)
    );
    // Apply the same clearance on flights, manual pans and vehicle tracking.
    // Keep the near plane close during inspection and preserve depth precision
    // for sub-metre road markings when looking down from the overview.
    const eye = this.camera.position;
    const near = Math.max(2, Math.min(50, distance * 0.02));
    if (this.camera.near !== near) {
      this.camera.near = near;
      this.camera.updateProjectionMatrix();
    }
    if (this.sampler) {
      const ground = this.sampler.sample(eye.x, eye.z, this.exaggeration);
      const roof = this.cameraFloor?.(eye.x, eye.z, this.exaggeration) ?? 0;
      eye.y = Math.max(eye.y, ground + 14 + near, roof + near);
    }
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(x, y, z);
  }

  _shortestAngleTarget(fromRad, toRad) {
    const diff = Math.atan2(Math.sin(toRad - fromRad), Math.cos(toRad - fromRad));
    return fromRad + diff;
  }

  _emitChange() {
    this.onChange({
      is3D: this.is3D(),
      pitchDeg: this.getTargetPitchDeg(),
      azimuth: this.current.azimuth,
    });
  }

  _bindEvents() {
    const el = this.domElement;

    // Map badges are real buttons above the canvas. A pinch or scroll can
    // start on any of them and move to another element before it ends.
    const map = el.closest?.('#map-stage') || el;
    const capture = { capture: true, passive: false };

    // Suppress context menu on canvas so Right-Drag cleanly orbits/tilts
    map.addEventListener('contextmenu', (e) => e.preventDefault());

    // --- Mouse & Single-Pointer Events ---
    map.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch' && e.target !== el) return;
      if (e.pointerType === 'touch') {
        this._activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (this._activeTouches.size === 2) {
          this._gestureBase = null;
          this._dragMode = null;
          this._prevTouchState = this._computeTwoTouchState();
        } else if (this._activeTouches.size === 1) {
          this._dragMode = 'pan';
          this._lastPtr = { x: e.clientX, y: e.clientY };
        }
        return;
      }

      // Desktop mouse / trackpad press:
      // Left-drag = PAN (Apple Maps default)
      // Right-drag OR Option/Alt+Left-drag OR Shift+Left-drag = ROTATE + 3D PITCH
      if (e.button === 2 || (e.button === 0 && (e.altKey || e.shiftKey))) {
        this._dragMode = 'orbit';
      } else if (e.button === 0) {
        this._dragMode = 'pan';
      } else {
        return;
      }
      this._lastPtr = { x: e.clientX, y: e.clientY };
      if (e.target === el) el.setPointerCapture?.(e.pointerId);
    });

    map.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') {
        if (!this._activeTouches.has(e.pointerId)) return;
        this._activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });

        if (this._activeTouches.size === 2) {
          const cur = this._computeTwoTouchState();
          if (this._prevTouchState) {
            this.onUserInteract();
            this.cancelFlight();
            // 2-finger pan
            this.panByPixels(cur.cx - this._prevTouchState.cx, cur.cy - this._prevTouchState.cy);
            // 2-finger pinch zoom
            if (cur.dist > 10 && this._prevTouchState.dist > 10) {
              const scale = this._prevTouchState.dist / cur.dist;
              this.target.distance = Math.max(MIN_DIST, Math.min(MAX_DIST, this.target.distance * scale));
            }
            // 2-finger rotate
            const dAng = Math.atan2(
              Math.sin(cur.angle - this._prevTouchState.angle),
              Math.cos(cur.angle - this._prevTouchState.angle)
            );
            this.target.azimuth += dAng;
            this._emitChange();
          }
          this._prevTouchState = cur;
          return;
        }
      }

      if (!this._dragMode) return;
      const dx = e.clientX - this._lastPtr.x;
      const dy = e.clientY - this._lastPtr.y;
      this._lastPtr = { x: e.clientX, y: e.clientY };

      if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
        this.onUserInteract();
        this.cancelFlight();
      }

      if (this._dragMode === 'pan') {
        this.panByPixels(dx, dy);
      } else if (this._dragMode === 'orbit') {
        // Horizontal drag rotates heading; vertical drag adjusts 3D pitch
        this.target.azimuth -= dx * 0.0065;
        this.target.pitch = Math.max(MIN_PITCH, Math.min(MAX_PITCH, this.target.pitch - dy * 0.0055));
        this._emitChange();
      }
    });

    const endPointer = (e) => {
      if (e.pointerType === 'touch') {
        this._activeTouches.delete(e.pointerId);
        this._prevTouchState = null;
        if (this._activeTouches.size === 1) {
          this._lastPtr = this._activeTouches.values().next().value;
          this._dragMode = 'pan';
        } else {
          this._dragMode = null;
        }
        return;
      }
      this._dragMode = null;
      if (el.hasPointerCapture?.(e.pointerId)) {
        el.releasePointerCapture(e.pointerId);
      }
    };
    map.addEventListener('pointerup', endPointer);
    map.addEventListener('pointercancel', endPointer);

    // Double-click gently zooms in (Apple Maps behavior)
    map.addEventListener('dblclick', (e) => {
      if (e.target !== el) return;
      e.preventDefault();
      this.onUserInteract();
      this.zoomByFactor(0.68);
    });

    // --- Wheel Event: Multi-Directional Scroll = PAN, Trackpad Pinch (ctrlKey) / Cmd+Wheel = ZOOM ---
    window.addEventListener(
      'wheel',
      (e) => {
        const zoom = e.ctrlKey || e.metaKey;
        if (!zoom && !map.contains(e.target)) return; // normal panel scrolling
        e.preventDefault();
        if (this._gestureBase || this._activeTouches.size >= 2) return;
        this.onUserInteract();
        this.cancelFlight();

        // Normalize deltaMode (line vs pixel)
        let dx = e.deltaX;
        let dy = e.deltaY;
        if (e.deltaMode === 1) {
          dx *= 24;
          dy *= 24;
        } else if (e.deltaMode === 2) {
          dx *= 240;
          dy *= 240;
        }

        if (zoom) {
          // Trackpad two-finger pinch-to-zoom (macOS browsers fire wheel with ctrlKey=true)
          const zoomSpeed = e.ctrlKey ? 0.0085 : 0.0025;
          const factor = Math.exp(dy * zoomSpeed);
          this.target.distance = Math.max(MIN_DIST, Math.min(MAX_DIST, this.target.distance * factor));
          this._emitChange();
        } else if (e.altKey) {
          // Bonus macOS convenience: Option + two-finger horizontal/vertical scroll rotates & tilts!
          this.target.azimuth -= dx * 0.0045;
          this.target.pitch = Math.max(MIN_PITCH, Math.min(MAX_PITCH, this.target.pitch + dy * 0.0035));
          this._emitChange();
        } else {
          // Apple Maps standard: multi-directional scroll / trackpad 2-finger swipe PANS the map!
          // Natural scrolling: positive deltaX moves camera East (+right), positive deltaY moves camera South (-up)
          this.panByPixels(-dx * 1.15, -dy * 1.15);
        }
      },
      capture
    );

    // Safari can target the document, a label or a control rather than
    // the canvas. Claim the full pinch sequence in the capture phase.
    // On touchscreens Pointer Events already supply pan, zoom and twist.
    window.addEventListener('gesturestart', (e) => {
      e.preventDefault();
      if (this._activeTouches.size >= 2) return;
      this.onUserInteract();
      this.cancelFlight();
      this._gestureBase = { azimuth: this.target.azimuth, distance: this.target.distance };
    }, capture);

    window.addEventListener('gesturechange', (e) => {
      e.preventDefault();
      const base = this._gestureBase;
      if (!base || this._activeTouches.size >= 2) return;
      if (Number.isFinite(e.rotation)) {
        this.target.azimuth = base.azimuth + e.rotation * Math.PI / 180;
      }
      if (Number.isFinite(e.scale) && e.scale > 0) {
        this.target.distance = THREE.MathUtils.clamp(base.distance / e.scale, MIN_DIST, MAX_DIST);
      }
      this._emitChange();
    }, capture);

    window.addEventListener('gestureend', (e) => {
      e.preventDefault();
      this._gestureBase = null;
    }, capture);

    map.addEventListener('touchmove', (e) => {
      if (e.touches.length > 1 && e.cancelable) e.preventDefault();
    }, capture);

    window.addEventListener('blur', () => {
      this._gestureBase = this._dragMode = this._prevTouchState = null;
      this._activeTouches.clear();
    });

    // --- Keyboard Shortcuts (+ / - zoom, Q / E rotate, R reset north) ---
    window.addEventListener('keydown', (e) => {
      // Leave browser shortcuts such as Cmd +/- and Cmd R alone.
      if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (e.key === '=' || e.key === '+') {
        this.zoomByFactor(0.8);
      } else if (e.key === '-' || e.key === '_') {
        this.zoomByFactor(1.25);
      } else if (e.key === 'q' || e.key === 'Q') {
        this.rotateByRad(-0.18);
      } else if (e.key === 'e' || e.key === 'E') {
        this.rotateByRad(0.18);
      }
    });
  }

  _computeTwoTouchState() {
    const pts = Array.from(this._activeTouches.values());
    const a = pts[0], b = pts[1];
    return {
      cx: (a.x + b.x) * 0.5,
      cy: (a.y + b.y) * 0.5,
      dist: Math.hypot(b.x - a.x, b.y - a.y),
      angle: Math.atan2(b.y - a.y, b.x - a.x),
    };
  }
}
