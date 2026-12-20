import assert from 'node:assert/strict';
import {launchHeadlessBrowser,openLocalPage} from './headless.js';
import {totalDuration,totalFrames,resolveClock} from '../src/beat/timeline.js';
import {captions, getBirthdayHeadline} from '../src/data/subtitles.js';
import {solveCharacterPose} from '../src/rig/pose.js';

assert.equal(totalDuration(),180);
assert.equal(totalFrames(),5400);
for(let i=0;i<5400;i++){
  const t=i/30;
  const c=resolveClock(t);
  assert.ok(c.localBar>=0 && c.localBar<c.spanBars);
  for(const who of ['latiao','shiwu']){
    for(const action of ['walk','walk_phone','run_kite']){
      const pose=solveCharacterPose(who,{action,t,facing:who==='shiwu'?1:-1});
      for(const leg of [pose.leftLeg,pose.rightLeg]){
        assert.ok(Number.isFinite(leg.ex+leg.ey));
        assert.ok(Math.abs(Math.atan2(leg.mx-leg.ox,leg.my-leg.oy))<.32);
      }
    }
  }
}
const browser=await launchHeadlessBrowser();
try{
  const p=await openLocalPage(browser);
  const samples=await p.evaluate(()=>{
    const ctx=window.__director.ctx;
    const draw=ctx.fillText;
    let calls=[];
    ctx.fillText=function(text,...args){
      calls.push([text,this.globalAlpha]);
      return draw.call(this,text,...args);
    };
    const out={};
    const times=[8,43,44,51,62,90,115,122,136,154,155,157,168];
    for(let f=160*30;f<165*30;f++) times.push(f/30);
    for(const t of times.sort((a,b)=>a-b)){
      calls=[];
      window.__renderAt(t);
      out[t]=calls.filter(([,alpha])=>alpha>0).map(([text])=>text);
    }
    ctx.fillText=draw;
    return out;
  });
  for(const [t,date] of Object.entries({8:'2024.08',43:'2024.08',44:'2025.08',51:'2025.08',62:'2026.03',90:'2026.05',115:'2026.07',122:'2026.07',136:'2026.10',168:'2023.08'})){
    assert.equal(samples[t].at(-1),date);
  }
  const lines=captions.shekouNarrativeLines;
  const title=getBirthdayHeadline();
  let last=-1, first=Infinity;
  for(const [t,text] of Object.entries(samples)){
    if(text.some(s=>lines.includes(s))) last=Math.max(last,Math.round(t*30));
    if(text.includes(title)) first=Math.min(first,Math.round(t*30));
  }
  assert.ok(last>0 && Number.isFinite(first) && first-last-1>=9);
  console.log({lastNarrativeFrame:last,firstTitleFrame:first,blankFrames:first-last-1});
} finally {await browser.close();}
