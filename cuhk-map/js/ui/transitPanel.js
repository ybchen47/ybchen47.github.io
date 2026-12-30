import { escapeHtml } from './dom.js';
import { getHKTime, getNowMs, parseHKDateTimeMs } from '../liveSchedule.js';
import { BOARD_BUFFER_SEC, formatClockHHMM } from '../transitPlanner.js';

const WHO_KEY = 'cuhk.routeWho';

function loadWhoPref() {
  try {
    const v = localStorage.getItem(WHO_KEY);
    if (v === 'cuhk' || v === 'visitor') return v;
  } catch { /* ignore */ }
  return 'cuhk';
}

function saveWhoPref(v) {
  try { localStorage.setItem(WHO_KEY, v); } catch { /* ignore */ }
}

function formatMins(sec) {
  return `約 ${Math.max(1, Math.round(sec / 60))} 分鐘`;
}

function formatDist(m) {
  return m >= 1000 ? `${(m / 1000).toFixed(2)} km` : `${Math.round(m)} m`;
}

export function initTransitPanel({
  doc,
  planner,
  getMtrFeed,
  ensureMtrPolling,
  canFollowBusTrip,
  onSelectPlan,
  onClearPlan,
  onFocusPos,
  onFollowBusTrip,
  onHashDirty,
}) {
  const controlsEl = doc.getElementById('transit-controls');
  const wrapEl = doc.getElementById('transit-wrap');
  const noticeEl = doc.getElementById('transit-notice');
  const missedAlertEl = doc.getElementById('transit-missed-alert');
  const missedTextEl = doc.getElementById('transit-missed-text');
  const missedReplanBtn = doc.getElementById('transit-missed-replan');
  const plansListEl = doc.getElementById('transit-plans-list');
  const whoBtns = doc.querySelectorAll('.tp-who-btn');
  const timeModeSel = doc.getElementById('tp-time-mode');
  const timeCustomRow = doc.getElementById('tp-time-custom');
  const daySel = doc.getElementById('tp-day-sel');
  const timeInput = doc.getElementById('tp-time-input');
  const railEndRow = doc.getElementById('tp-rail-end-row');
  const railEndBtns = doc.querySelectorAll('.tp-rail-dir-btn');
  const railStartRow = doc.getElementById('tp-rail-start-row');
  const railStartSel = doc.getElementById('tp-rail-start-select');

  let who = loadWhoPref();
  let timeMode = 'now'; // 'now' | 'depart_at' | 'arrive_by'
  let dayOffset = 0; // 0 = today, 1 = tomorrow
  let pinnedDateStr = null; // Exact YYYY-MM-DD when opened from #route=...,t:YYYY-MM-DDTHH:MM
  let customHHMM = '';
  let railEndDir = 'none'; // 'none' | 'down' | 'up'
  let selectedStartTrainIdx = -1; // -1 = just arrived
  let startTrainChoices = [];

  let active = true;
  let lastFrom = null;
  let lastTo = null;
  let lastWalkMode = 'fastest';
  let lastResult = null;
  let selectedPlanIdx = 0;
  let expandedMissed = false;
  let liveCheckTimer = null;

  function initClockInput() {
    if (!customHHMM) {
      const hk = getHKTime();
      customHHMM = `${String(hk.hh).padStart(2, '0')}:${String(hk.mm).padStart(2, '0')}`;
    }
    if (timeInput && !timeInput.value) timeInput.value = customHHMM;
  }

  function syncControlUI() {
    whoBtns.forEach((b) => {
      const on = b.dataset.who === who;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    if (timeModeSel) timeModeSel.value = timeMode;
    timeCustomRow?.classList.toggle('hidden', timeMode === 'now');
    if (daySel) daySel.value = String(dayOffset);
    initClockInput();
    if (timeInput && customHHMM) timeInput.value = customHHMM;

    const showRailEnd = Boolean(lastTo?.kind === 'rail');
    railEndRow?.classList.toggle('hidden', !showRailEnd);
    railEndBtns.forEach((b) => {
      const on = b.dataset.dir === railEndDir;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });

    const showRailStart = Boolean(lastFrom?.kind === 'rail');
    railStartRow?.classList.toggle('hidden', !showRailStart);
    if (showRailStart) populateRailStartSelect();

    const needsMtr = active && (showRailStart || (showRailEnd && railEndDir !== 'none'));
    ensureMtrPolling?.(needsMtr);
  }

  function populateRailStartSelect() {
    if (!railStartSel) return;
    const feed = getMtrFeed?.();
    const list = [];
    if (feed && !feed.error) {
      for (const dir of ['down', 'up']) {
        for (const tr of feed[dir] || []) {
          if (Number.isFinite(tr.etaMs)) list.push({ ...tr, dir });
        }
      }
      list.sort((a, b) => a.etaMs - b.etaMs);
    }
    startTrainChoices = list.slice(0, 6);
    const prevVal = railStartSel.value;
    railStartSel.innerHTML = '<option value="-1">我剛到站（立即出發）</option>';
    startTrainChoices.forEach((tr, idx) => {
      const hk = getHKTime(tr.etaMs);
      const hm = `${String(hk.hh).padStart(2, '0')}:${String(hk.mm).padStart(2, '0')}`;
      const opt = doc.createElement('option');
      opt.value = String(idx);
      opt.textContent = `乘 ${hm} 往 ${tr.dest}${tr.plat ? `（${tr.plat}號月台）` : ''}`;
      railStartSel.appendChild(opt);
    });
    if (selectedStartTrainIdx >= 0 && selectedStartTrainIdx < startTrainChoices.length) {
      railStartSel.value = String(selectedStartTrainIdx);
    } else if (prevVal && Number(prevVal) >= 0 && Number(prevVal) < startTrainChoices.length) {
      selectedStartTrainIdx = Number(prevVal);
      railStartSel.value = prevVal;
    } else {
      selectedStartTrainIdx = -1;
      railStartSel.value = '-1';
    }
  }

  function computeTargetMs() {
    if (timeMode === 'now') return getNowMs();
    const dateStr = pinnedDateStr || getHKTime(getNowMs() + dayOffset * 86400000).dateStr;
    const hhmm = (timeInput?.value || customHHMM || '10:00').trim();
    const ms = parseHKDateTimeMs(`${dateStr}T${hhmm}`);
    return Number.isFinite(ms) ? ms : getNowMs();
  }

  function buildSegmentBarHtml(plan) {
    const segs = [];
    if (plan.kind === 'walk_only') {
      if (plan.railStartInfo?.trainLabel) {
        segs.push({ kind: 'rail', flex: Math.max(120, 180), bg: '#53b7e8', dark: false, label: '東鐵' });
      }
      segs.push({ kind: 'walk', flex: Math.max(60, plan.walkTimeSec || 60), bg: '#94a3b8', dark: false, label: '' });
      if (plan.railEnd) {
        segs.push({ kind: 'rail', flex: Math.max(120, plan.railEnd.waitSec || 120), bg: '#53b7e8', dark: false, label: '東鐵' });
      }
      if (segs.length === 1) segs[0].label = '步行';
      return `<div class="tp-seg-bar">${segs
        .map(
          (s) =>
            `<span class="tp-seg ${s.dark ? 'is-dark' : ''}" style="flex:${s.flex};background:${escapeHtml(s.bg)}">${escapeHtml(s.label)}</span>`
        )
        .join('')}</div>`;
    }
    for (const st of plan.steps || []) {
      if (st.kind === 'alight') continue;
      if (st.kind === 'rail' && !st.durationSec && !st.live && st.title === '於東鐵大學站出發') continue;
      const dur = Math.max(60, st.durationSec || 60);
      if (st.kind === 'walk') {
        const prev = segs[segs.length - 1];
        if (prev && prev.kind === 'walk') {
          prev.flex += dur;
        } else {
          segs.push({ kind: 'walk', flex: dur, bg: '#94a3b8', dark: false, label: '' });
        }
      } else if (st.kind === 'bus') {
        const lbl = st.isPaidMinibus ? `收費${st.routeCode || ''}` : (st.routeCode || '巴');
        segs.push({ kind: 'bus', flex: Math.max(120, dur), bg: st.color || '#6b3fa0', dark: Boolean(st.textDark), label: lbl });
      } else if (st.kind === 'rail') {
        segs.push({ kind: 'rail', flex: Math.max(120, dur), bg: '#53b7e8', dark: false, label: '東鐵' });
      }
    }
    if (!segs.length) segs.push({ kind: 'walk', flex: 1, bg: '#94a3b8', dark: false, label: '步行' });
    if (segs.length === 1 && segs[0].kind === 'walk') segs[0].label = '步行';
    return `<div class="tp-seg-bar">${segs
      .map(
        (s) =>
          `<span class="tp-seg ${s.dark ? 'is-dark' : ''}" style="flex:${s.flex};background:${escapeHtml(s.bg)}">${escapeHtml(s.label)}</span>`
      )
      .join('')}</div>`;
  }

  function renderMissedBusHtml(plan) {
    const mb = plan.missedBus;
    if (!mb) return '';
    const rName = mb.routeName || `${mb.routeCode} 號線`;
    const nextLine = mb.hasNext
      ? `同站下一班 <strong>${escapeHtml(rName)}</strong>：預計 <strong>${escapeHtml(mb.nextBoardLabel)}</strong> 到站（多等約 ${mb.extraWaitMin} 分鐘，預計 ${escapeHtml(mb.nextArrivalLabel)} 到達）`
      : escapeHtml(mb.note || '今日此線暫無下一班車');
    const walkLine = mb.walkOnlyArrLabel
      ? `改用純步行：約 ${mb.walkOnlyMin} 分鐘，預計 <strong>${escapeHtml(mb.walkOnlyArrLabel)}</strong> 到達`
      : '';
    return `
      <div class="tp-missed-box ${expandedMissed ? '' : 'hidden'}">
        <div class="tp-missed-row">${nextLine}</div>
        ${walkLine ? `<div class="tp-missed-row">${walkLine}</div>` : ''}
      </div>
    `;
  }

  function renderPlans({ frame = true } = {}) {
    if (!plansListEl) return;
    // Before wiping plansListEl, detach reusable walk-extras node so it is not destroyed
    const walkExtrasEl = doc.getElementById('route-walk-extras');
    const tabRouteEl = doc.getElementById('tab-route');
    if (walkExtrasEl && walkExtrasEl.parentElement && walkExtrasEl.parentElement !== tabRouteEl && tabRouteEl) {
      walkExtrasEl.classList.add('hidden');
      tabRouteEl.appendChild(walkExtrasEl);
    }
    plansListEl.innerHTML = '';
    missedAlertEl?.classList.add('hidden');

    if (!lastResult || !lastResult.ok || !lastResult.plans?.length) {
      noticeEl?.classList.add('hidden');
      onClearPlan?.();
      return;
    }

    if (lastResult.notice && noticeEl) {
      noticeEl.textContent = lastResult.notice;
      noticeEl.classList.remove('hidden');
    } else {
      noticeEl?.classList.add('hidden');
    }

    const plans = lastResult.plans;
    if (selectedPlanIdx >= plans.length) selectedPlanIdx = 0;

    plans.forEach((plan, idx) => {
      const isSelected = idx === selectedPlanIdx;
      const card = doc.createElement('div');
      card.className = `tp-card ${isSelected ? 'is-selected' : ''}`;

      const transferText =
        plan.kind === 'walk_only'
          ? (plan.hasSteps ? `約 ${plan.approxStepsCount} 級樓梯` : '全程無樓梯')
          : plan.transfers === 0
            ? '直達'
            : `轉乘 ${plan.transfers} 次`;

      const tagsHtml = (plan.tags || [])
        .map((t) => {
          const cls =
            t === '收費' ? 'is-paid' :
            t === '實時' ? 'is-live' :
            t.includes('教學日') ? 'is-teach' :
            t === '步行差不多' ? 'is-hint' : '';
          return `<span class="tp-tag ${cls}">${escapeHtml(t)}</span>`;
        })
        .join('');

      const fareHtml = plan.fare
        ? `<div class="tp-fare">收費小巴車費：${escapeHtml(plan.fare)}</div>`
        : '';

      const headBtn = doc.createElement('button');
      headBtn.type = 'button';
      headBtn.className = 'tp-card-head';
      headBtn.innerHTML = `
        <div class="tp-head-top">
          <span class="tp-role ${plan.kind === 'walk_only' ? 'is-walk' : ''}">${escapeHtml(plan.label || '建議方案')}</span>
          <span class="tp-time-main"><strong>${formatMins(plan.totalSec)}</strong> · 預計 ${escapeHtml(plan.arrivalLabel)} 到達</span>
        </div>
        ${buildSegmentBarHtml(plan)}
        <div class="tp-meta-row">
          <span>步行 ${formatDist(plan.walkDistM)} · ↑${plan.walkUpM} m · ${transferText}</span>
        </div>
        <div class="tp-tags-row">${tagsHtml}</div>
        ${fareHtml}
      `;
      headBtn.addEventListener('click', () => {
        if (selectedPlanIdx === idx) return;
        selectedPlanIdx = idx;
        expandedMissed = false;
        renderPlans({ frame: true });
      });
      card.appendChild(headBtn);

      if (isSelected) {
        const detail = doc.createElement('div');
        detail.className = 'tp-detail';

        const walkExtrasEl = doc.getElementById('route-walk-extras');
        if (plan.kind === 'walk_only' && walkExtrasEl) {
          detail.appendChild(walkExtrasEl);
        }

        if ((plan.steps || []).length > 0) {
          const stepsWrap = doc.createElement('div');
          stepsWrap.className = 'tp-steps';
          for (const st of plan.steps) {
            const row = doc.createElement('div');
            row.className = `tp-step is-${st.kind}`;
            const btn = doc.createElement('button');
            btn.type = 'button';
            btn.className = 'tp-step-btn';
            const dotLabel =
              st.kind === 'bus' ? st.routeCode :
              st.kind === 'rail' ? '鐵' :
              st.kind === 'alight' ? '下' : '步';
            btn.innerHTML = `
              <span class="tp-step-dot ${st.textDark ? 'is-dark' : ''}" style="background:${escapeHtml(st.color || '#64748b')}">${escapeHtml(dotLabel)}</span>
              <span class="tp-step-body">
                <strong>${escapeHtml(st.title)}</strong>
                ${st.sub ? `<small>${escapeHtml(st.sub)}</small>` : ''}
              </span>
            `;
            btn.addEventListener('click', () => {
              if (st.focusPos) onFocusPos?.(st.focusPos);
            });
            row.appendChild(btn);

            if (st.kind === 'bus' && st.routeCode && st.depLabel && canFollowBusTrip?.(st.routeCode, st.depLabel)) {
              const followBtn = doc.createElement('button');
              followBtn.type = 'button';
              followBtn.className = 'tp-follow-bus-btn';
              followBtn.textContent = '查看這班車';
              followBtn.addEventListener('click', (ev) => {
                ev.stopPropagation();
                onFollowBusTrip?.(st.routeCode, st.depLabel);
              });
              row.appendChild(followBtn);
            }
            stepsWrap.appendChild(row);
          }
          detail.appendChild(stepsWrap);
        }

        if (plan.missedBus) {
          const tools = doc.createElement('div');
          tools.className = 'tp-detail-tools';
          const mBtn = doc.createElement('button');
          mBtn.type = 'button';
          mBtn.className = 'tp-missed-btn';
          mBtn.textContent = expandedMissed ? '收起「錯過這班？」' : '錯過這班？';
          mBtn.addEventListener('click', () => {
            expandedMissed = !expandedMissed;
            renderPlans({ frame: false });
          });
          tools.appendChild(mBtn);
          detail.appendChild(tools);
          detail.insertAdjacentHTML('beforeend', renderMissedBusHtml(plan));
        }

        card.appendChild(detail);
      }

      plansListEl.appendChild(card);
    });

    onSelectPlan?.(plans[selectedPlanIdx], { frame });
    checkLiveMissed();
  }

  function checkLiveMissed() {
    if (!active || timeMode !== 'now' || !lastResult?.ok) {
      missedAlertEl?.classList.add('hidden');
      return;
    }
    const plan = lastResult.plans?.[selectedPlanIdx];
    const firstLeg = plan?.transitLegs?.[0];
    if (!firstLeg) {
      missedAlertEl?.classList.add('hidden');
      return;
    }
    const hk = getHKTime();
    const earliestReachStopSec = hk.secsOfDay + (plan.firstWalkSec || 0) + BOARD_BUFFER_SEC;
    if (earliestReachStopSec > firstLeg.boardArrSec + 15) {
      if (missedTextEl) {
        const rName = firstLeg.route?.category === 'paid_minibus' ? `收費小巴 ${firstLeg.routeCode}` : `${firstLeg.routeCode} 號線`;
        missedTextEl.textContent = `已趕不上 ${firstLeg.boardTimeLabel} 的 ${rName}`;
      }
      missedAlertEl?.classList.remove('hidden');
    } else {
      missedAlertEl?.classList.add('hidden');
    }
  }

  function startLiveTimer() {
    stopLiveTimer();
    liveCheckTimer = setInterval(() => {
      if (!active || doc.hidden) return;
      const tab = doc.getElementById('tab-route');
      if (!tab || tab.classList.contains('hidden')) return;
      checkLiveMissed();
    }, 30000);
  }

  function stopLiveTimer() {
    if (liveCheckTimer) {
      clearInterval(liveCheckTimer);
      liveCheckTimer = null;
    }
  }

  function compute(fromEp, toEp, { walkMode = 'fastest', frame = true, preserveSelection = false } = {}) {
    lastFrom = fromEp;
    lastTo = toEp;
    lastWalkMode = walkMode;
    syncControlUI();

    if (!active || !fromEp || !toEp) {
      lastResult = null;
      plansListEl && (plansListEl.innerHTML = '');
      noticeEl?.classList.add('hidden');
      missedAlertEl?.classList.add('hidden');
      return null;
    }

    const railStartTrain =
      fromEp.kind === 'rail' && selectedStartTrainIdx >= 0
        ? startTrainChoices[selectedStartTrainIdx] || null
        : null;

    const targetMs = computeTargetMs();
    lastResult = planner.planTrip(fromEp, toEp, {
      walkMode,
      who,
      timeMode,
      targetMs,
      railEndDir: toEp.kind === 'rail' ? railEndDir : 'none',
      railStartTrain,
      mtrFeed: getMtrFeed?.() || null,
    });
    if (!preserveSelection) {
      selectedPlanIdx = 0;
      expandedMissed = false;
    }
    renderPlans({ frame });
    return lastResult;
  }

  function setActive(on) {
    active = Boolean(on);
    controlsEl?.classList.toggle('hidden', !active);
    wrapEl?.classList.toggle('hidden', !active);
    if (active) {
      syncControlUI();
      startLiveTimer();
    } else {
      stopLiveTimer();
      ensureMtrPolling?.(false);
      missedAlertEl?.classList.add('hidden');
    }
  }

  function clear() {
    lastFrom = null;
    lastTo = null;
    lastResult = null;
    selectedPlanIdx = 0;
    expandedMissed = false;
    if (plansListEl) plansListEl.innerHTML = '';
    noticeEl?.classList.add('hidden');
    missedAlertEl?.classList.add('hidden');
    syncControlUI();
  }

  // Bind control events
  whoBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.who;
      if (next !== 'cuhk' && next !== 'visitor') return;
      who = next;
      saveWhoPref(who);
      syncControlUI();
      onHashDirty?.();
      if (lastFrom && lastTo) compute(lastFrom, lastTo, { walkMode: lastWalkMode, frame: false });
    });
  });

  timeModeSel?.addEventListener('change', () => {
    timeMode = timeModeSel.value || 'now';
    syncControlUI();
    onHashDirty?.();
    if (lastFrom && lastTo) compute(lastFrom, lastTo, { walkMode: lastWalkMode, frame: false });
  });

  daySel?.addEventListener('change', () => {
    pinnedDateStr = null;
    dayOffset = Number(daySel.value) === 1 ? 1 : 0;
    onHashDirty?.();
    if (lastFrom && lastTo) compute(lastFrom, lastTo, { walkMode: lastWalkMode, frame: false });
  });

  timeInput?.addEventListener('change', () => {
    customHHMM = timeInput.value || customHHMM;
    onHashDirty?.();
    if (lastFrom && lastTo) compute(lastFrom, lastTo, { walkMode: lastWalkMode, frame: false });
  });

  railEndBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      railEndDir = btn.dataset.dir || 'none';
      syncControlUI();
      onHashDirty?.();
      if (lastFrom && lastTo) compute(lastFrom, lastTo, { walkMode: lastWalkMode, frame: false });
    });
  });

  railStartSel?.addEventListener('change', () => {
    selectedStartTrainIdx = Number(railStartSel.value);
    if (lastFrom && lastTo) compute(lastFrom, lastTo, { walkMode: lastWalkMode, frame: false });
  });

  missedReplanBtn?.addEventListener('click', () => {
    if (lastFrom && lastTo) compute(lastFrom, lastTo, { walkMode: lastWalkMode, frame: false });
  });

  function onMtrFeedUpdated() {
    if (!active) return;
    if (lastFrom?.kind === 'rail') populateRailStartSelect();
    if (lastFrom && lastTo && (lastTo.kind === 'rail' && railEndDir !== 'none')) {
      compute(lastFrom, lastTo, { walkMode: lastWalkMode, frame: false, preserveSelection: true });
    }
  }

  function getHashParams() {
    let t = 'now';
    if (timeMode !== 'now') {
      const targetMs = computeTargetMs();
      const hk = getHKTime(targetMs);
      t = `${hk.dateStr}T${String(hk.hh).padStart(2, '0')}:${String(hk.mm).padStart(2, '0')}`;
    }
    return { t, timeMode, who, railEndDir };
  }

  function applyHashParams({ t, who: hashWho, railDir, timeMode: hashTm } = {}) {
    if (hashWho === 'cuhk' || hashWho === 'visitor') {
      who = hashWho;
      saveWhoPref(who);
    }
    if (railDir === 'down' || railDir === 'up' || railDir === 'none') {
      railEndDir = railDir;
    }
    if (!t || t === 'now') {
      timeMode = 'now';
      pinnedDateStr = null;
    } else {
      const ms = parseHKDateTimeMs(t);
      if (Number.isFinite(ms)) {
        timeMode = hashTm === 'arrive_by' ? 'arrive_by' : 'depart_at';
        const targetHk = getHKTime(ms);
        const todayHk = getHKTime();
        pinnedDateStr = targetHk.dateStr;
        dayOffset = targetHk.dateStr > todayHk.dateStr ? 1 : 0;
        customHHMM = `${String(targetHk.hh).padStart(2, '0')}:${String(targetHk.mm).padStart(2, '0')}`;
      }
    }
    syncControlUI();
  }

  syncControlUI();
  startLiveTimer();

  return {
    setActive,
    compute,
    clear,
    refreshView: () => { if (active && lastResult?.ok) renderPlans({ frame: false }); },
    onMtrFeedUpdated,
    checkLiveMissed,
    getHashParams,
    applyHashParams,
    hasPlan: () => Boolean(lastResult?.ok),
    getSelectedPlan: () => lastResult?.plans?.[selectedPlanIdx] || null,
    getLastResult: () => lastResult,
  };
}
