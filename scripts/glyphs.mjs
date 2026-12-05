// 掃描 src 裡用到的中文字，寫進 src/glyphs.js。
// 遊戲開始前會先載入這些字的字型，避免 Pixi 文字先用預設字型畫出來。
// 新增中文文字後執行：npm run glyphs（npm run build 會自動執行）
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');
const chars = new Set();
const walk = (dir) => {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (p.endsWith('.js') && !p.endsWith('glyphs.js')) {
      for (const ch of readFileSync(p, 'utf8')) if (ch.charCodeAt(0) > 0x2000) chars.add(ch);
    }
  }
};
walk(root);
const text = [...chars].sort().join('');
writeFileSync(join(root, 'glyphs.js'), `// 自動產生：npm run glyphs\nexport const GLYPHS = ${JSON.stringify(text)};\n`);
console.log(`glyphs.js: ${chars.size} 個字`);
