// Link the entry point and lazy packs without executing browser or WebGL code.
// Run with node --experimental-vm-modules scripts/check-modules.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { SourceTextModule } from 'node:vm';

const root = new URL('../', import.meta.url);
const html = readFileSync(new URL('index.html', root), 'utf8');
const { imports } = JSON.parse(html.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]);
const modules = new Map();

function load(url) {
  const id = url.href;
  if (!modules.has(id)) {
    modules.set(id, new SourceTextModule(readFileSync(url, 'utf8'), { identifier: id }));
  }
  return modules.get(id);
}

function resolve(specifier, parent) {
  if (specifier.startsWith('.')) {
    const url = new URL(specifier, parent.identifier);
    const key = './' + url.href.slice(root.href.length);
    return load(imports[key] ? new URL(imports[key], root) : url);
  }
  // Bare imports use the exact Three.js entry or the addons prefix.
  if (imports[specifier]) return load(new URL(imports[specifier], root));
  const prefix = Object.keys(imports).find(k => k.endsWith('/') && specifier.startsWith(k));
  if (!prefix) throw new Error(`Unknown import ${specifier} in ${parent.identifier}`);
  return load(new URL(imports[prefix] + specifier.slice(prefix.length), root));
}

// Dynamic imports are only resolved on execution, so link each file as a root too.
const files = readdirSync(new URL('js/', root), { recursive: true }).filter(f => f.endsWith('.js'));
for (const file of files) {
  const key = './js/' + file.replaceAll('\\', '/');
  const entry = load(new URL(imports[key] || key, root));
  if (entry.status === 'unlinked') await entry.link(resolve);
}
console.log(`Linked ${files.length} map modules including lazy packs.`);
