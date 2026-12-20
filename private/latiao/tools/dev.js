import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { buildBundles, ROOT } from './build.js';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.otf': 'font/otf',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
};

await buildBundles();

// 监听 src/ 与 audio/ 修改，保存 subtitles.js 等文件后自动毫秒级重打包
fs.watch(path.join(ROOT, 'src'), { recursive: true }, async () => {
  try {
    await buildBundles();
    console.log('[dev] Rebuilt bundles after source change');
  } catch (err) {
    console.error('[dev] Build error:', err.message);
  }
});

const port = Number(process.env.PORT || 5178);
const server = http.createServer((req, res) => {
  const cleanUrl = decodeURIComponent((req.url || '/').split('?')[0]);
  const rel = cleanUrl === '/' ? 'index.html' : cleanUrl.replace(/^\/+/, '');
  const filePath = path.resolve(ROOT, rel);

  if (!filePath.startsWith(ROOT) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(req.method === 'HEAD' ? 404 : 404);
    res.end();
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const stat = fs.statSync(filePath);
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Content-Length': stat.size,
    'Cache-Control': 'no-cache',
  });
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  fs.createReadStream(filePath).pipe(res);
});

server.listen(port, '127.0.0.1', () => {
  console.log(`\n《致辣条：穿过世界的每一扇窗》本地预览服务已启动：`);
  console.log(`  - 18 幕全片放映室:     http://127.0.0.1:${port}/index.html`);
  console.log(`  - 角色定妆与四季穿搭表: http://127.0.0.1:${port}/character-sheet.html\n`);
});
