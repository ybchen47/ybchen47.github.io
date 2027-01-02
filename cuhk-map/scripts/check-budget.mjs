#!/usr/bin/env node
/**
 * Performance budget checker for CUHK 3D Campus Map.
 *
 * Enforces:
 *   1. Initial screen total download <= 650 KB (gzip)
 *   2. data/features.json            <= 320 KB (gzip)
 *   3. Each deferred / on-demand pack <= 100 KB (gzip)
 *
 * Usage: node cuhk-map/scripts/check-budget.mjs
 * Exits with code 0 on pass, 1 when any budget is exceeded.
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MAP_ROOT = path.resolve(__dirname, '..');

const BUDGETS_KB = {
  initialTotal: 650,
  featuresJson: 320,
  featurePack: 100,
};

function stripQuery(p) {
  return String(p || '').split('?')[0].split('#')[0];
}

function measureFile(relPath) {
  const full = path.join(MAP_ROOT, relPath);
  if (!fs.existsSync(full)) return null;
  const raw = fs.readFileSync(full);
  const gz = zlib.gzipSync(raw, { level: 9 });
  return { relPath, rawBytes: raw.length, gzBytes: gz.length };
}

function parseImportMap(html) {
  const m = html.match(/<script\s+type="importmap"[^>]*>([\s\S]*?)<\/script>/i);
  if (!m) return {};
  try {
    return JSON.parse(m[1]).imports || {};
  } catch {
    return {};
  }
}

function resolveSpecifier(spec, fromRel, importMap) {
  const clean = stripQuery(spec);
  if (!clean) return null;
  if (importMap[clean]) {
    return path.posix.normalize(stripQuery(importMap[clean]).replace(/^\.\//, ''));
  }
  for (const [k, v] of Object.entries(importMap)) {
    if (k.endsWith('/') && clean.startsWith(k)) {
      const mapped = stripQuery(v).replace(/^\.\//, '') + clean.slice(k.length);
      return path.posix.normalize(mapped);
    }
  }
  if (clean.startsWith('.')) {
    const dir = path.posix.dirname(fromRel);
    return path.posix.normalize(path.posix.join(dir, clean));
  }
  return null;
}

// Extract ONLY static ES module imports (import ... from '...' / export ... from '...'),
// intentionally ignoring dynamic import('...') calls.
function extractStaticImports(source) {
  const specs = [];
  const cleaned = source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '');
  const re = /(?:^|[;\n])\s*(?:import|export)\s+(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]/g;
  let m;
  while ((m = re.exec(cleaned)) !== null) {
    specs.push(m[1]);
  }
  return specs;
}

function collectStaticClosure(entryRelPaths, importMap, excludeSet = new Set()) {
  const visited = new Set();
  const queue = [...entryRelPaths];
  while (queue.length) {
    const rel = path.posix.normalize(queue.shift());
    if (!rel || visited.has(rel) || excludeSet.has(rel)) continue;
    const full = path.join(MAP_ROOT, rel);
    if (!fs.existsSync(full)) continue;
    visited.add(rel);
    if (rel.endsWith('.js') || rel.endsWith('.mjs')) {
      const src = fs.readFileSync(full, 'utf8');
      for (const spec of extractStaticImports(src)) {
        const resolved = resolveSpecifier(spec, rel, importMap);
        if (resolved && !visited.has(resolved) && !excludeSet.has(resolved)) {
          queue.push(resolved);
        }
      }
    }
  }
  return [...visited].sort();
}

function extractAllImports(source) {
  const specs = [];
  const cleaned = source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '');
  const staticRe = /(?:^|[;\n])\s*(?:import|export)\s+(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]/g;
  const dynRe = /import\(\s*['"]([^'"]+)['"]\s*\)/g;
  let m;
  while ((m = staticRe.exec(cleaned)) !== null) specs.push(m[1]);
  while ((m = dynRe.exec(cleaned)) !== null) specs.push(m[1]);
  return specs;
}

function listJsFiles(dirRel) {
  const out = [];
  const full = path.join(MAP_ROOT, dirRel);
  if (!fs.existsSync(full)) return out;
  for (const ent of fs.readdirSync(full, { withFileTypes: true })) {
    const rel = path.posix.join(dirRel, ent.name);
    if (ent.isDirectory()) out.push(...listJsFiles(rel));
    else if (ent.name.endsWith('.js')) out.push(rel);
  }
  return out.sort();
}

function checkImportUniqueness(importMap) {
  const errors = [];
  const resolvedByBase = new Map();
  for (const rel of listJsFiles('js')) {
    const src = fs.readFileSync(path.join(MAP_ROOT, rel), 'utf8');
    for (const sp of extractAllImports(src)) {
      if (sp.includes('?')) {
        errors.push(`${rel}: inline query string in import '${sp}' (must rely on importmap)`);
      }
      if (!sp.startsWith('.')) continue;
      const base = './' + path.posix.normalize(path.posix.join(path.posix.dirname(rel), stripQuery(sp)));
      const mapped = importMap[base];
      if (!mapped) {
        errors.push(`${rel}: '${sp}' -> '${base}' missing from index.html importmap`);
      }
      const finalUrl = mapped || base;
      if (!resolvedByBase.has(base)) resolvedByBase.set(base, new Set());
      resolvedByBase.get(base).add(finalUrl);
    }
  }
  for (const [base, urls] of resolvedByBase.entries()) {
    if (urls.size > 1) errors.push(`Duplicate module URLs for ${base}: ${[...urls].join(', ')}`);
  }
  return errors;
}

function kb(bytes) {
  return (bytes / 1024).toFixed(1);
}

function main() {
  const html = fs.readFileSync(path.join(MAP_ROOT, 'index.html'), 'utf8');
  const importMap = parseImportMap(html);

  // 1. Discover initial screen static assets
  const initialSeeds = new Set(['index.html', 'css/style.css', 'css/tour.css', 'assets/map-icon.png']);
  const entryMatch = html.match(/<script\s+type="module"\s+src="([^"]+)"/i);
  const mainEntry = entryMatch
    ? path.posix.normalize(stripQuery(entryMatch[1]).replace(/^\.\//, ''))
    : 'js/main.js';

  // Include initial preloaded / eagerly fetched data & worker
  for (const rel of ['data/terrain.json', 'data/features.json', 'data/buildingMeta.json', 'data/approach.bin', 'js/geoWorker.js', 'js/openingBands.js']) {
    if (fs.existsSync(path.join(MAP_ROOT, rel))) initialSeeds.add(rel);
  }

  const initialJs = collectStaticClosure([mainEntry], importMap);
  for (const f of initialJs) initialSeeds.add(f);

  const initialFiles = [...initialSeeds]
    .map(measureFile)
    .filter(Boolean)
    .sort((a, b) => b.gzBytes - a.gzBytes);

  const initialGz = initialFiles.reduce((s, f) => s + f.gzBytes, 0);
  const initialRaw = initialFiles.reduce((s, f) => s + f.rawBytes, 0);
  const initialSet = new Set(initialFiles.map((f) => f.relPath));

  const featuresStat = measureFile('data/features.json');

  // 2. Define deferred & on-demand feature packs (including future optional packs)
  const packDefs = [
    { name: 'campus-tour', entries: listJsFiles('js/tour'), required: true },
    { name: 'vegetation', entries: [...listJsFiles('js/vegetation'),'data/trees.bin'], required: true },
    { name: 'campus-landmarks', entries: listJsFiles('js/landmarks'), required: true },
    { name: 'campus-building-details', entries: ['js/buildingDetails.js', 'js/buildingRoofKit.js'], required: true },
    { name: 'campus-sports-details', entries: ['js/sportsDetails.js', 'js/sportsTextures.js'], required: true },
    { name: 'context-buildings', entries: ['data/context.json'], required: true },
    { name: 'shuttle-system', entries: ['data/shuttle.json', 'js/buses.js', 'js/ui/routeDiagram.js'], required: true },
    { name: 'east-rail-arrivals', entries: ['js/eastRail.js', 'js/arrivals.js'], required: true },
    { name: 'driver-view', entries: ['js/driverView.js'], required: true },
    // Future optional feature packs (checked automatically once added)
    { name: 'routing', entries: ['data/walkGraph.json', 'js/routing.js', 'js/routeRenderer.js', 'js/ui/routePanel.js'], required: false },
    { name: 'transit', entries: ['js/transitPlanner.js', 'js/ui/transitPanel.js', 'data/academicCalendar.json'], required: false },
    { name: 'sports', entries: ['data/sports.json', 'js/ui/sportsPanel.js'], required: false },
    { name: 'locate', entries: ['js/locate.js', 'js/geo.js'], required: false },
    { name: 'floors', entries: ['js/floors.js'], required: false },
    { name: 'connector-tool', entries: ['js/connectorTool.js'], required: false },
  ];

  let failed = false;

  console.log('\n=== CUHK 3D Campus Map — Performance Budget Report ===\n');
  console.log(`Initial screen assets (${initialFiles.length} files):`);
  for (const f of initialFiles) {
    console.log(`  ${kb(f.gzBytes).padStart(7)} KB gz | ${kb(f.rawBytes).padStart(7)} KB raw | ${f.relPath}`);
  }
  console.log('');

  const initialPass = initialGz <= BUDGETS_KB.initialTotal * 1024;
  if (!initialPass) failed = true;
  console.log(
    `[${initialPass ? 'PASS' : 'FAIL'}] Initial download: ${kb(initialGz)} KB gz ` +
      `(${kb(initialRaw)} KB raw) / budget <= ${BUDGETS_KB.initialTotal} KB gz`
  );

  const featuresPass = Boolean(featuresStat) && featuresStat.gzBytes <= BUDGETS_KB.featuresJson * 1024;
  if (!featuresPass) failed = true;
  console.log(
    `[${featuresPass ? 'PASS' : 'FAIL'}] data/features.json: ${featuresStat ? kb(featuresStat.gzBytes) : 'MISSING'} KB gz ` +
      `/ budget <= ${BUDGETS_KB.featuresJson} KB gz`
  );

  // Verify deferred/on-demand modules did NOT leak into initial static graph
  const forbiddenInitial = [...listJsFiles('js/tour'), ...listJsFiles('js/vegetation'), ...listJsFiles('js/landmarks'), 'js/sportsDetails.js', 'js/sportsTextures.js', 'js/driverView.js', 'js/eastRail.js', 'js/arrivals.js', 'js/buses.js', 'js/routeSurface.js', 'js/ui/routeDiagram.js', 'js/locate.js', 'js/geo.js', 'js/transitPlanner.js', 'js/ui/transitPanel.js', 'js/ui/sportsPanel.js', 'js/liveSchedule.js'];
  const leaked = forbiddenInitial.filter((f) => initialSet.has(f));
  if (leaked.length) {
    failed = true;
    console.log(`[FAIL] Lazy/deferred modules leaked into initial static imports: ${leaked.join(', ')}`);
  } else {
    console.log('[PASS] Static import isolation: no deferred/on-demand modules in initial graph');
  }

  const importErrors = checkImportUniqueness(importMap);
  if (importErrors.length) {
    failed = true;
    console.log('[FAIL] Duplicate / unmapped module imports detected:');
    for (const e of importErrors) console.log(`  - ${e}`);
  } else {
    console.log('[PASS] Module URL uniqueness: every static/dynamic import resolves cleanly via importmap');
  }

  console.log('\nDeferred & on-demand feature packs (budget <= 100 KB gz each):');
  for (const pack of packDefs) {
    const existingEntries = pack.entries.filter((e) => fs.existsSync(path.join(MAP_ROOT, e)));
    if (!existingEntries.length) {
      if (pack.required) {
        failed = true;
        console.log(`  [FAIL] ${pack.name}: missing required files (${pack.entries.join(', ')})`);
      }
      continue;
    }
    const files = collectStaticClosure(existingEntries, importMap, initialSet)
      .map(measureFile)
      .filter(Boolean);
    const packGz = files.reduce((s, f) => s + f.gzBytes, 0);
    const packRaw = files.reduce((s, f) => s + f.rawBytes, 0);
    const ok = packGz <= BUDGETS_KB.featurePack * 1024;
    if (!ok) failed = true;
    console.log(
      `  [${ok ? 'PASS' : 'FAIL'}] ${pack.name.padEnd(20)} ${kb(packGz).padStart(6)} KB gz ` +
        `(${kb(packRaw).padStart(6)} KB raw) [${files.map((f) => path.posix.basename(f.relPath)).join(', ')}]`
    );
  }

  console.log('');
  if (failed) {
    console.error('Budget check FAILED. Reduce payload sizes or split modules before merging.');
    process.exit(1);
  }
  console.log('All CUHK 3D Campus Map performance budgets PASSED.');
}

main();
