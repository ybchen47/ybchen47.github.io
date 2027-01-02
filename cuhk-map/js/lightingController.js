import * as THREE from 'three';
import {
  CLASSIC_LIGHTING,
  evaluateLighting,
  formatMinutesHHMM,
  verifySolarPositions,
  createStreetLampLayer,
} from './lighting.js';

export function createLightingController({
  campus, featuresData, layers, ui, shuttlePref, applyTransitLiveMode, invalidateScene, debugMode,
}) {
  const { scene, renderer, hemiLight, sunLight, fillLight, terrain, roads, landmarks, bldgs, sampler } = campus;
  let streetLamps = null;
  let currentLighting = { ...CLASSIC_LIGHTING };
  let shadowRecomputeCount = 1;
  const lastShadowDir = new THREE.Vector3(...CLASSIC_LIGHTING.shadowDir);

  function requestShadowUpdate() {
    if (campus.saving) return;
    if (!renderer.shadowMap.needsUpdate) shadowRecomputeCount++;
    renderer.shadowMap.needsUpdate = true;
  }

  // --- Real Solar Lighting & Night Mode Controller ---
  const LIGHTING_KEY = 'cuhk.lighting';
  const SHADOW_ANGLE_COS = Math.cos((0.4 * Math.PI) / 180);
  const lightingPref = { mode: 'classic', minutes: 12 * 60 + 30, season: 'today' };

  try {
    const saved = JSON.parse(localStorage.getItem(LIGHTING_KEY) || 'null');
    if (saved && ['classic', 'live', 'custom'].includes(saved.mode)) {
      lightingPref.mode = saved.mode;
      if (Number.isFinite(saved.minutes)) lightingPref.minutes = Math.max(0, Math.min(1440, saved.minutes));
      if (['today', 'summer', 'winter'].includes(saved.season)) lightingPref.season = saved.season;
    }
  } catch { /* ignore storage restrictions */ }

  function parseTimeSpec(raw) {
    const val = String(raw || '').trim().toLowerCase();
    if (!val) return null;
    if (val === 'live') return { mode: 'live' };
    if (val === 'classic' || val === 'day') return { mode: 'classic' };
    const [timePart, seasonPart] = val.split(',');
    const m = /^(\d{1,2}):(\d{2})$/.exec(timePart || '');
    if (!m) return null;
    const hh = parseInt(m[1], 10);
    const mm = parseInt(m[2], 10);
    if (hh < 0 || hh > 24 || mm < 0 || mm > 59) return null;
    const out = { mode: 'custom', minutes: Math.min(1440, hh * 60 + mm) };
    if (seasonPart === 'summer' || seasonPart === 'winter' || seasonPart === 'today') {
      out.season = seasonPart;
    }
    return out;
  }

  function applyTimeHashOrQuery() {
    const hash = String(window.location.hash || '');
    let spec = null;
    const hm = /[#&]time=([^&]+)/i.exec(hash);
    if (hm) spec = parseTimeSpec(decodeURIComponent(hm[1]));
    if (!spec) {
      const qp = new URLSearchParams(window.location.search).get('time');
      if (qp) spec = parseTimeSpec(qp);
    }
    if (!spec) return false;
    lightingPref.mode = spec.mode;
    if (Number.isFinite(spec.minutes)) lightingPref.minutes = spec.minutes;
    if (spec.season) lightingPref.season = spec.season;
    return true;
  }

  function persistLightingPref() {
    try { localStorage.setItem(LIGHTING_KEY, JSON.stringify(lightingPref)); } catch { /* ignore */ }
  }

  function syncTimeHash() {
    const curHash = String(window.location.hash || '');
    // Do not overwrite an active #q= or #route= share hash unless already #time=
    if (curHash && !curHash.startsWith('#time=')) return;
    let next = '';
    if (lightingPref.mode === 'live') next = '#time=live';
    else if (lightingPref.mode === 'custom') {
      const hhmm = formatMinutesHHMM(lightingPref.minutes);
      next = lightingPref.season !== 'today' ? `#time=${hhmm},${lightingPref.season}` : `#time=${hhmm}`;
    }
    try {
      const url = window.location.pathname + window.location.search + next;
      history.replaceState(null, '', url);
    } catch { /* ignore */ }
  }

  const globalLiveBtn = document.getElementById('btn-global-live');
  const lpAstro = document.getElementById('lp-astro');
  const lpLiveInfo = document.getElementById('lp-live-info');
  const lpLiveTimeVal = document.getElementById('lp-live-time-val');
  const lpLiveSunTimes = document.getElementById('lp-live-sun-times');
  const lpCustomPanel = document.getElementById('lp-custom-panel');
  const lpTimeVal = document.getElementById('lp-time-val');
  const lpSunTimes = document.getElementById('lp-sun-times');
  const lpSlider = document.getElementById('lp-time-slider');
  const lpModeBtns = document.querySelectorAll('.lp-mode-btn');
  const lpPresetBtns = document.querySelectorAll('.lp-preset-btn');
  const lpSeasonBtns = document.querySelectorAll('.lp-season-btn');

  let prevLightingBeforeGlobalLive = null;

  function syncGlobalLiveButton() {
    if (!globalLiveBtn) return;
    const transitLive = Boolean(shuttlePref.liveMode);
    const solarLive = lightingPref.mode === 'live';
    const allLive = transitLive && solarLive;
    const partial = !allLive && (transitLive || solarLive);
    globalLiveBtn.classList.toggle('active', allLive);
    globalLiveBtn.classList.toggle('is-partial', partial);
    globalLiveBtn.setAttribute('aria-pressed', String(allLive));
    globalLiveBtn.title = allLive
      ? '全局實時已開啟（校巴 · 港鐵 · 日照）· 點擊恢復演示與日間模式'
      : partial
        ? '部分項目已開啟實時 · 點擊一鍵切換全局實時（校巴 · 港鐵 · 日照）'
        : '一鍵切換全局實時（校巴 · 港鐵 · 日照）';
  }

  function azCompassZh(az) {
    const dirs = ['北', '東北', '東', '東南', '南', '西南', '西', '西北'];
    return dirs[Math.round((((az % 360) + 360) % 360) / 45) % 8];
  }

  function buildDaylightTrackGradient(sunriseMin, sunsetMin) {
    const clampPct = (v) => Math.max(0, Math.min(100, v)).toFixed(2);
    const sr = (sunriseMin / 1440) * 100;
    const ss = (sunsetMin / 1440) * 100;
    const noon = (sr + ss) * 0.5;
    return `linear-gradient(90deg, #132038 0%, #1b2d4e ${clampPct(sr - 4.8)}%, #3c4f7c ${clampPct(sr - 2.0)}%, #ec9a62 ${clampPct(sr)}%, #7bb9e8 ${clampPct(sr + 3.4)}%, #5ea9e6 ${clampPct(noon)}%, #7bb9e8 ${clampPct(ss - 3.4)}%, #ec9a62 ${clampPct(ss)}%, #384874 ${clampPct(ss + 2.0)}%, #1b2d4e ${clampPct(ss + 4.8)}%, #132038 100%)`;
  }

  function syncLightingUI(s) {
    const isCustom = lightingPref.mode === 'custom';
    const isLive = lightingPref.mode === 'live';
    if (lpAstro) {
      if (s.isClassic) {
        lpAstro.textContent = '經典沙盤固定光影';
      } else if (s.isMoon) {
        lpAstro.textContent = `月光夜景 · 仰角 ${s.altDeg.toFixed(1)}°`;
      } else {
        lpAstro.textContent = `仰角 ${s.altDeg.toFixed(1)}° · ${azCompassZh(s.azDeg)} (${Math.round(s.azDeg)}°)`;
      }
    }
    const sunSummary = `日出 ${formatMinutesHHMM(s.sunriseMin)} · 日落 ${formatMinutesHHMM(s.sunsetMin)}`;
    const clockText = `${formatMinutesHHMM(s.minutesHKT)} HKT`;
    lpLiveInfo?.classList.toggle('hidden', !isLive);
    if (lpLiveTimeVal) lpLiveTimeVal.textContent = clockText;
    if (lpLiveSunTimes) lpLiveSunTimes.textContent = sunSummary;
    lpCustomPanel?.classList.toggle('hidden', !isCustom);
    if (lpTimeVal) lpTimeVal.textContent = clockText;
    if (lpSunTimes) lpSunTimes.textContent = sunSummary;
    if (lpSlider) {
      lpSlider.style.setProperty('--lp-track-bg', buildDaylightTrackGradient(s.sunriseMin, s.sunsetMin));
      if (document.activeElement !== lpSlider) {
        lpSlider.value = String(Math.round(s.minutesHKT / 5) * 5);
      }
    }
    lpModeBtns.forEach((btn) => {
      const active = btn.dataset.lmode === lightingPref.mode;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    lpSeasonBtns.forEach((btn) => {
      const active = btn.dataset.season === lightingPref.season;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    // Highlight preset only when custom mode matches preset target closely
    const round5 = (m) => Math.max(0, Math.min(1440, Math.round(m / 5) * 5));
    const presetTargets = {
      dawn: round5(s.sunriseMin + 15),
      noon: 750,
      dusk: round5(s.sunsetMin - 15),
      night: 1260,
    };
    lpPresetBtns.forEach((btn) => {
      const tgt = presetTargets[btn.dataset.preset];
      btn.classList.toggle('active', isCustom && Math.abs(lightingPref.minutes - tgt) <= 10);
    });
    syncGlobalLiveButton();
  }

  const tmpShadowDir = new THREE.Vector3();

  function applyLighting({ forceShadow = false, save = false, updateHash = false } = {}) {
    const { shuttle, rail, driverView, locate, exaggeration } = layers;
    const s = evaluateLighting({
      mode: lightingPref.mode,
      season: lightingPref.season,
      minutesHKT: lightingPref.minutes,
    });
    currentLighting = s;

    hemiLight.color.set(s.hemiSky);
    hemiLight.groundColor.set(s.hemiGround);
    hemiLight.intensity = s.hemiIntensity;

    sunLight.color.set(s.sunColor);
    sunLight.intensity = s.sunIntensity;

    if (!driverView?.isActive()) {
      sunLight.position.set(s.sunPos[0], s.sunPos[1], s.sunPos[2]);
      tmpShadowDir.set(s.shadowDir[0], s.shadowDir[1], s.shadowDir[2]).normalize();
      if (forceShadow || lastShadowDir.dot(tmpShadowDir) < SHADOW_ANGLE_COS) {
        lastShadowDir.copy(tmpShadowDir);
        requestShadowUpdate();
      }
    }

    fillLight.color.set(s.fillColor);
    fillLight.intensity = s.fillIntensity;

    scene.background.set(s.bgColor);
    if (scene.fog) scene.fog.color.set(s.fogColor);
    renderer.toneMappingExposure = s.exposure;

    terrain.setLighting(s);
    campus.ao?.setNightFactor(s.nightFactor);
    roads.setNightFactor(s.nightFactor);
    campus.terraces?.setNightFactor(s.nightFactor);
    landmarks.setNightFactor(s.nightFactor);
    bldgs.setNightFactor(s.nightFactor);
    shuttle?.setNightFactor(s.nightFactor);
    rail?.setNightFactor(s.nightFactor);
    locate?.setNightFactor(s.nightFactor);
    driverView?.syncLighting(s);

    // Lazy-initialize single-draw-call streetlamps only when nightFactor > 0.05
    if (s.nightFactor > 0.05 && !streetLamps) {
      streetLamps = createStreetLampLayer(THREE, featuresData.roads, sampler, featuresData.buildings, roads.sampleBridgeY);
      if (exaggeration !== 1.0) streetLamps.setExaggeration(exaggeration);
      scene.add(streetLamps.points);
    }
    streetLamps?.setNightFactor(s.nightFactor);

    document.documentElement.dataset.theme = s.nightFactor > 0.55 ? 'night' : 'day';
    syncLightingUI(s);
    if (save) persistLightingPref();
    if (updateHash) syncTimeHash();
    invalidateScene();
  }

  globalLiveBtn?.addEventListener('click', () => {
    const allLive = Boolean(shuttlePref.liveMode) && lightingPref.mode === 'live';
    if (!allLive) {
      if (lightingPref.mode !== 'live') {
        prevLightingBeforeGlobalLive = { ...lightingPref };
      }
      ui.setLiveMode(true, { notify: false });
      applyTransitLiveMode(true);
      lightingPref.mode = 'live';
      applyLighting({ forceShadow: true, save: true, updateHash: true });
    } else {
      ui.setLiveMode(false, { notify: false });
      applyTransitLiveMode(false);
      if (prevLightingBeforeGlobalLive && prevLightingBeforeGlobalLive.mode !== 'live') {
        Object.assign(lightingPref, prevLightingBeforeGlobalLive);
      } else {
        lightingPref.mode = 'classic';
      }
      prevLightingBeforeGlobalLive = null;
      applyLighting({ forceShadow: true, save: true, updateHash: true });
    }
  });

  lpModeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      lightingPref.mode = btn.dataset.lmode;
      applyLighting({ forceShadow: true, save: true, updateHash: true });
    });
  });

  lpSlider?.addEventListener('input', () => {
    lightingPref.mode = 'custom';
    lightingPref.minutes = Number(lpSlider.value);
    applyLighting({ forceShadow: true, save: true, updateHash: true });
  });

  lpPresetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      lightingPref.mode = 'custom';
      const ref = evaluateLighting({ mode: 'custom', season: lightingPref.season, minutesHKT: 720 });
      const round5 = (m) => Math.max(0, Math.min(1440, Math.round(m / 5) * 5));
      const p = btn.dataset.preset;
      if (p === 'dawn') lightingPref.minutes = round5(ref.sunriseMin + 15);
      else if (p === 'noon') lightingPref.minutes = 750;
      else if (p === 'dusk') lightingPref.minutes = round5(ref.sunsetMin - 15);
      else if (p === 'night') lightingPref.minutes = 1260;
      applyLighting({ forceShadow: true, save: true, updateHash: true });
    });
  });

  lpSeasonBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      lightingPref.mode = 'custom';
      lightingPref.season = btn.dataset.season;
      applyLighting({ forceShadow: true, save: true, updateHash: true });
    });
  });

  // Live solar mode ticks once per 60 seconds (never recomputes shadows every frame)
  setInterval(() => {
    if (!document.hidden && lightingPref.mode === 'live') {
      applyLighting({ forceShadow: false });
    }
  }, 60000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && lightingPref.mode === 'live') {
      applyLighting({ forceShadow: false });
    }
  });

  if (debugMode) {
    const solarCheck = verifySolarPositions();
    console.group('[CUHK Solar Self-Check]');
    console.table(solarCheck.rows);
    console.log('Solar assertion passed:', solarCheck.ok);
    console.groupEnd();

    window.__cuhkAoDebug = {
      setEnabled(v) {
        campus.ao?.setEnabled(v);
        invalidateScene();
        return campus.ao?.getStats() || null;
      },
      setStrength(v) {
        campus.ao?.setStrength(v);
        invalidateScene();
        return campus.ao?.getStats() || null;
      },
      isEnabled: () => Boolean(campus.ao?.isEnabled()),
      getStats: () => campus.ao?.getStats() || null,
    };

    window.__cuhkLightingDebug = {
      solarCheck,
      getState: () => currentLighting,
      setLighting(opts = {}) {
        if (opts.mode) lightingPref.mode = opts.mode;
        if (Number.isFinite(opts.minutes)) lightingPref.minutes = opts.minutes;
        if (opts.season) lightingPref.season = opts.season;
        applyLighting({ forceShadow: true });
        return currentLighting;
      },
      getStats: () => ({
        programs: renderer.info.programs ? renderer.info.programs.length : 0,
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        shadowRecomputes: shadowRecomputeCount,
        streetLampsCount: streetLamps ? streetLamps.count : 0,
        nightFactor: +currentLighting.nightFactor.toFixed(3),
        mode: currentLighting.mode,
        theme: document.documentElement.dataset.theme || 'day',
        ao: campus.ao?.getStats() || null,
      }),
    };
  }

  return {
    initialize() {
      applyTimeHashOrQuery();
      applyLighting({ forceShadow: false });
    },
    get current() { return currentLighting; },
    get shadowRecomputes() { return shadowRecomputeCount; },
    get lampCount() { return streetLamps?.count ?? 0; },
    setExaggeration(exag) { streetLamps?.setExaggeration(exag); },
    restore() { applyLighting({ forceShadow: true }); },
    syncFromUrl() {
      if (applyTimeHashOrQuery()) applyLighting({ forceShadow: true });
    },
    requestShadowUpdate, syncGlobalLiveButton,
  };
}
