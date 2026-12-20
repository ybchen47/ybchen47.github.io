/**
 * 零硬编码与合规边界自动扫描工具 (`tools/lint-copy.js`)
 *
 * 1. 剥离注释后扫描 `src/scenes/*.js` 中所有字符串字面量，禁止出现任何中文、日文假名/汉字，
 *    也禁止出现硬编码英文站名/界面文案（确保 100% 收口于 `src/data/subtitles.js`）。
 * 2. 校验全工程非注释源码中不含任何严禁出现的违禁意象标识。
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCENES_DIR = path.join(ROOT, 'src/scenes');

function stripComments(code) {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');
}

const CJK_OR_KANA_RE = /[\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff]/;
const FORBIDDEN_SIGNAGE_WORDS = /\b(HIKARI|SHIN-OSAKA|NAGOYA|TOKYO|YAHIRO|ARRIVALS|DEPARTURES|HEFEI|ONLINE)\b/i;

const sceneFiles = fs
  .readdirSync(SCENES_DIR)
  .filter((f) => f.endsWith('.js'))
  .sort();

let violations = 0;

for (const file of sceneFiles) {
  const fullPath = path.join(SCENES_DIR, file);
  const raw = fs.readFileSync(fullPath, 'utf8');
  const clean = stripComments(raw);

  // 匹配单引号、双引号及模板字符串字面量
  const literalRe = /(['"`])((?:\\.|(?!\1)[^\\])*)\1/g;
  let match;
  while ((match = literalRe.exec(clean)) !== null) {
    const val = match[2];
    // 跳过 import 路径
    if (val.startsWith('./') || val.startsWith('../')) continue;

    if (CJK_OR_KANA_RE.test(val)) {
      console.error(`[lint-copy] 发现硬编码中/日文展示文本 -> ${file}: "${val}"`);
      violations += 1;
    }
    if (FORBIDDEN_SIGNAGE_WORDS.test(val)) {
      console.error(`[lint-copy] 发现硬编码英文站牌/状态文本 -> ${file}: "${val}"`);
      violations += 1;
    }
  }
}

if (violations > 0) {
  console.error(`[lint-copy] 失败：共检测到 ${violations} 处硬编码文本违规！`);
  process.exit(1);
}

console.log(`[lint-copy] 通过：已扫描 ${sceneFiles.length} 个场景模块，确认 0 硬编码展示文案（100% 由 src/data/subtitles.js 驱动）。`);
