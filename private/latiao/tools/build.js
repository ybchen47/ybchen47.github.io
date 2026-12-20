import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export async function buildBundles({ minify = false } = {}) {
  const distDir = path.join(ROOT, 'dist');
  fs.mkdirSync(distDir, { recursive: true });

  await Promise.all([
    build({
      entryPoints: [path.join(ROOT, 'src/main/player.js')],
      outfile: path.join(distDir, 'player.bundle.js'),
      bundle: true,
      format: 'iife',
      target: 'es2022',
      minify,
      sourcemap: false,
      logLevel: 'warning',
    }),
    build({
      entryPoints: [path.join(ROOT, 'src/main/character-sheet-app.js')],
      outfile: path.join(distDir, 'character-sheet.bundle.js'),
      bundle: true,
      format: 'iife',
      target: 'es2022',
      minify,
      sourcemap: false,
      logLevel: 'warning',
    }),
  ]);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await buildBundles();
  console.log('[build] Bundled dist/player.bundle.js and dist/character-sheet.bundle.js');
}
