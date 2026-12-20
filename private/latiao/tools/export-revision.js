import {spawn} from 'node:child_process';
import {once} from 'node:events';
import fs from 'node:fs';
import path from 'node:path';
import {buildBundles} from './build.js';
import {launchHeadlessBrowser,openLocalPage,FFMPEG_BIN} from './headless.js';
import {totalDuration} from '../src/beat/timeline.js';

const audio=process.argv[2];
if(!audio || !fs.existsSync(audio)) throw Error('请提供原片路径以保留 AAC 音轨');
const dest=process.argv[3]||'out/revision.mp4';
if(fs.existsSync(dest)) throw Error('输出文件已存在，请换一个新路径');
fs.mkdirSync(path.dirname(dest),{recursive:true});
await buildBundles();
const browser=await launchHeadlessBrowser();
try {
  const page=await openLocalPage(browser);
  const fps=30, count=Math.round(totalDuration()*fps);
  const ff=spawn(FFMPEG_BIN,[
    '-n','-loglevel','error','-framerate',String(fps),'-f','image2pipe','-vcodec','mjpeg','-i','-',
    '-i',audio,'-map','0:v','-map','1:a:0','-c:a','copy',
    '-vf','scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709',
    '-pix_fmt','yuv420p','-c:v','libx264','-preset','veryfast','-crf','15',
    '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-movflags','+faststart',dest
  ],{stdio:['pipe','inherit','inherit']});
  const done=once(ff,'exit');
  try {
    for(let f=0;f<count;f++){
      const data=await page.evaluate(t=>{
        window.__renderAt(t);
        return window.__director.canvas.toDataURL('image/jpeg',.98).split(',')[1];
      },f/fps);
      if(!ff.stdin.write(Buffer.from(data,'base64'))) await once(ff.stdin,'drain');
      if(f%300===0) console.log(f, count, new Date());
    }
  } finally { ff.stdin.end(); }
  if((await done)[0]) throw Error('FFmpeg 编码失败');
} finally { await browser.close(); }
