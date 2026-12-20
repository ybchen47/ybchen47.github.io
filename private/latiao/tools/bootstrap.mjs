import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(root);

const nodeBinDir = path.dirname(process.execPath);
process.env.PATH = `${nodeBinDir}:${process.env.PATH || ''}`;

const npmCli = path.resolve(nodeBinDir, '../lib/node_modules/npm/bin/npm-cli.js');
console.log('[1/3] Installing npm dependencies (including ffmpeg-static & puppeteer browser)...');
execFileSync(process.execPath, [npmCli, 'install'], {
  cwd: root,
  stdio: 'inherit',
  env: process.env,
});

const fonts = [
  {
    name: 'NotoSerifSC-Regular.otf',
    url: 'https://raw.githubusercontent.com/notofonts/noto-cjk/main/Serif/SubsetOTF/SC/NotoSerifSC-Regular.otf',
  },
  {
    name: 'NotoSerifSC-Bold.otf',
    url: 'https://raw.githubusercontent.com/notofonts/noto-cjk/main/Serif/SubsetOTF/SC/NotoSerifSC-Bold.otf',
  },
  {
    name: 'NotoSerifJP-Regular.otf',
    url: 'https://raw.githubusercontent.com/notofonts/noto-cjk/main/Serif/SubsetOTF/JP/NotoSerifJP-Regular.otf',
  },
  {
    name: 'JetBrainsMono-Regular.ttf',
    url: 'https://raw.githubusercontent.com/JetBrains/JetBrainsMono/master/fonts/ttf/JetBrainsMono-Regular.ttf',
  },
];

console.log('[2/3] Ensuring local OFL fonts in assets/fonts/...');
const fontDir = path.join(root, 'assets', 'fonts');
fs.mkdirSync(fontDir, { recursive: true });

for (const font of fonts) {
  const target = path.join(fontDir, font.name);
  if (fs.existsSync(target) && fs.statSync(target).size > 50_000) {
    console.log(`  - Cached: ${font.name} (${(fs.statSync(target).size / 1048576).toFixed(2)} MiB)`);
    continue;
  }
  console.log(`  - Downloading ${font.name}...`);
  const res = await fetch(font.url);
  if (!res.ok) {
    throw new Error(`Failed to fetch ${font.url}: ${res.status} ${res.statusText}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(target, buf);
  console.log(`    Saved ${font.name} (${(buf.length / 1048576).toFixed(2)} MiB)`);
}

console.log('[3/3] Verifying binaries...');
const { default: ffmpegPath } = await import('ffmpeg-static');
const { default: ffprobePkg } = await import('ffprobe-static');
const puppeteer = await import('puppeteer');
console.log('  - ffmpeg:', ffmpegPath, fs.existsSync(ffmpegPath));
console.log('  - ffprobe:', ffprobePkg.path, fs.existsSync(ffprobePkg.path));
console.log('  - chrome:', puppeteer.executablePath(), fs.existsSync(puppeteer.executablePath()));
console.log('Bootstrap complete!');
