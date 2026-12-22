// MTR Next Train, https://data.gov.hk/tc-data/dataset/mtr-data2-nexttrain-data
const URL = 'https://rt.data.gov.hk/v1/transport/mtr/getSchedule.php?line=EAL&sta=UNI&lang=TC';
const names = {
  ADM:'金鐘', EXC:'會展', HUH:'紅磡', MKK:'旺角東', KOT:'九龍塘', TAW:'大圍',
  SHT:'沙田', FOT:'火炭', RAC:'馬場', UNI:'大學', TAP:'大埔墟', TWO:'太和',
  FAN:'粉嶺', SHS:'上水', LOW:'羅湖', LMC:'落馬洲',
};
const hkTime = value => Date.parse(String(value).replace(' ','T') + '+08:00');

/**
 * Parse raw MTR Next Train payload into arrival timestamps (ms) for 3D train sync.
 */
export function parseLiveTrains(payload, now = Date.now()) {
  const station = payload.data?.['EAL-UNI'];
  if (Number(payload.status) !== 1 || !station) {
    return { error: (Number(payload.status) === 0 && payload.message) || '暫時未能取得班次' };
  }
  const stamp = station.curr_time || payload.curr_time;
  const updated = hkTime(stamp);
  if (!Number.isFinite(updated) || Math.abs(now - updated) > 120000) {
    return { error: '班次資料未更新' };
  }
  const parseDir = (key) =>
    (station[key] || [])
      .filter((item) => Number.isFinite(hkTime(item.time)))
      .sort((a, b) => Number(a.seq) - Number(b.seq))
      .slice(0, 4)
      .map((row) => ({
        etaMs: hkTime(row.time),
        isDeparture: (row.timeType || row.timetype) === 'D',
        dest: names[row.dest] || row.dest,
        plat: row.plat || '',
      }));
  return {
    up: parseDir('UP'),
    down: parseDir('DOWN'),
    updatedMs: updated,
    stamp: stamp.slice(11, 19),
    delayed: payload.isdelay === 'Y',
  };
}

/**
 * Background poller for live MTR East Rail University Station (EAL-UNI) arrivals.
 */
export function createMtrLiveFeed(onUpdate) {
  let enabled = false;
  let timer = null;
  let request = null;

  function stopRequest() {
    clearTimeout(timer);
    timer = null;
    request?.abort();
    request = null;
  }

  async function poll() {
    if (!enabled || document.hidden || request) return;
    clearTimeout(timer);
    const current = (request = new AbortController());
    const timeout = setTimeout(() => current.abort(), 8000);
    try {
      const res = await fetch(URL, { signal: current.signal, cache: 'no-store', referrerPolicy: 'no-referrer' });
      if (!res.ok) throw new Error('MTR API error');
      const payload = await res.json();
      if (request === current) onUpdate(parseLiveTrains(payload));
    } catch {
      if (request === current) onUpdate({ error: '未能連接港鐵實時數據' });
    } finally {
      clearTimeout(timeout);
      if (request === current) {
        request = null;
        if (enabled && !document.hidden) timer = setTimeout(poll, 15000);
      }
    }
  }

  function setEnabled(v) {
    enabled = Boolean(v);
    if (enabled) poll();
    else stopRequest();
  }

  document.addEventListener('visibilitychange', () => {
    if (!enabled) return;
    if (document.hidden) stopRequest();
    else poll();
  });

  return { setEnabled, refresh: poll };
}

export function schedule(payload, now=Date.now()) {
  const station = payload.data?.['EAL-UNI'];
  if (Number(payload.status)!==1 || !station) {
    return {error: Number(payload.status)===0 && payload.message || '暫時未能取得班次'};
  }
  const stamp = station.curr_time || payload.curr_time;
  const updated = hkTime(stamp);
  if (!Number.isFinite(updated) || Math.abs(now-updated)>90000) {
    return {error:'班次資料未更新，請參閱站內顯示'};
  }
  const directions = ['UP','DOWN'].map(key=>{
    const rows=(station[key] || []).filter(item=>Number.isFinite(hkTime(item.time)))
      .sort((a,b)=>Number(a.seq)-Number(b.seq)).slice(0,4);
    const platform = rows[0]?.plat;
    const shared = platform && rows.every(row=>row.plat===platform);
    return {
      heading: (key==='UP'?'北行':'南行') + (shared ? ' · '+platform+' 號月台' : ''),
      trains: rows.map(row=>{
        const departure = (row.timeType || row.timetype)==='D';
        const mins = Math.max(0,Math.round((hkTime(row.time)-updated)/60000));
        const dest = names[row.dest] || row.dest;
        return {
          dest, time:row.time.slice(11,16),
          eta: mins ? mins+' 分' : (departure?'即開':'即到'),
          note:[!shared && row.plat && row.plat+' 號月台', row.route==='RAC' && '經馬場',
            departure && '開出'].filter(Boolean).join(' · '),
        };
      }),
    };
  });
  return {directions, stamp:stamp.slice(11,19), delayed:payload.isdelay==='Y'};
}

export function arrivalsBoard(panel) {
  const list=panel.querySelector('.rail-times');
  const status=panel.querySelector('.rail-status');
  const retry=panel.querySelector('.rail-retry');
  let timer, request;
  const active = () => !panel.classList.contains('hidden') && !document.hidden;
  function element(tag,text) {
    const el=document.createElement(tag);
    el.textContent=text;
    return el;
  }
  function render(data) {
    list.replaceChildren();
    retry.hidden=!data.error;
    status.classList.toggle('alert',Boolean(data.error || data.delayed));
    if (data.error) {
      status.textContent=data.error;
      return;
    }
    status.textContent=(data.delayed?'列車服務延誤 · ':'')+'香港時間 '+data.stamp+' 更新';
    for(const {heading,trains} of data.directions) {
      const col=element('section','');
      col.append(element('h3',heading));
      if (!trains.length) col.append(element('p','暫無班次'));
      for (const row of trains) {
        const item=element('div','');
        const destination=element('b',row.dest);
        if (row.note) destination.append(element('small',row.note));
        item.append(destination,element('time',row.time),element('strong',row.eta));
        col.append(item);
      }
      list.append(col);
    }
  }
  function stop() {
    clearTimeout(timer);
    request?.abort();
    request=null;
  }
  async function refresh() {
    if (!active() || request) return;
    clearTimeout(timer);
    retry.hidden=true;
    const current = request = new AbortController();
    const timeout=setTimeout(()=>current.abort(),8000);
    try {
      const response=await fetch(URL,{signal:current.signal,cache:'no-store',referrerPolicy:'no-referrer'});
      if (!response.ok) throw new Error('Schedule unavailable');
      const payload=await response.json();
      if (request===current) render(schedule(payload));
    } catch {
      if (request===current) render({error:'未能連接港鐵，稍後會自動重試'});
    } finally {
      clearTimeout(timeout);
      if (request===current) {
        request=null;
        if (active()) timer=setTimeout(refresh,10000);
      }
    }
  }
  function show() {
    panel.classList.remove('hidden');
    if (request) return;
    list.replaceChildren();
    status.classList.remove('alert');
    status.textContent='正在讀取港鐵班次…';
    refresh();
  }
  function hide() {
    panel.classList.add('hidden');
    stop();
  }
  panel.querySelector('.rail-close').addEventListener('click',hide);
  retry.addEventListener('click',refresh);
  document.addEventListener('visibilitychange',()=>active()?show():stop());
  window.addEventListener('pagehide',stop);
  window.addEventListener('pageshow',e=>{if(e.persisted && active()) show();});
  return {show,hide};
}
