// 以成片帧率按秒采样。前四行对应指定的 16 个时间点。
import fs from 'node:fs';
import { launchHeadlessBrowser, openLocalPage } from './headless.js';
import { buildBundles } from './build.js';
import { totalDuration } from '../src/beat/timeline.js';

const times = [
  2,7,12,19, 24,51,58,83, 98,104,122,133, 155,157,163,171,
  10,54,70,81, 102,109,128,136, 161,162.5,44,45,
  8,59.7,62,71, 90,103.5,115.2,117.2, 120.5,154,162.8,164
];
if (totalDuration() !== 180) throw Error('时间轴已改变');
await buildBundles();
const browser = await launchHeadlessBrowser();
try {
  const page = await openLocalPage(browser);
  const data = await page.evaluate(times => {
    const sheet = document.createElement('canvas');
    const w = 640, h = 360;
    sheet.width = 4*w;
    sheet.height = Math.ceil(times.length/4)*h;
    const pen = sheet.getContext('2d');
    pen.imageSmoothingQuality='high';
    // 顺序预烘焙，减少重复跳转。
    for (const t of [...times].sort((a,b)=>a-b)) {
      const i = times.indexOf(t), x = i%4*w, y = Math.floor(i/4)*h;
      window.__renderAt(t);
      const frame = window.__director.canvas;
      if(frame.width!==1920 || frame.height!==1080) throw Error('画幅不符');
      pen.drawImage(frame,x,y,w,h);
      pen.fillStyle='rgba(12,16,23,.8)';
      pen.fillRect(x,y,103,29);
      pen.fillStyle='#fff';
      pen.font='18px monospace';
      const m = String(Math.floor(t/60)).padStart(2,'0');
      const s = (t%60).toFixed(1).padStart(4,'0');
      pen.fillText(m+':'+s,x+7,y+21);
    }
    return sheet.toDataURL('image/jpeg',.95).split(',')[1];
  },times);
  fs.mkdirSync('out/review',{recursive:true});
  fs.writeFileSync('out/review/修订检查.jpg',Buffer.from(data,'base64'));
  const sheet = await openLocalPage(browser,'character-sheet.html','__sheetReady');
  await sheet.evaluate(()=>window.__renderSheetAt(1.6));
  console.log('40 帧及角色页渲染成功');
} finally {
  await browser.close();
}
