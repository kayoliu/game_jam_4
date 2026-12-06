// 冒煙測試：合併之後、推上去之前跑一次，幾秒鐘就知道有沒有把東西弄壞。
//   node server/smoke.mjs
// 做兩件事：
//   1. office/src 和 server 底下每個 JS 檔做語法檢查（node --check）
//   2. 開 3 個 AI 互相連起來（不開網路），用遊戲規則 game3d.js 跑大約 20 分鐘的遊戲時間，
//      中途丟例外、或 AI 從頭到尾沒上過班 / 沒完成任何工作就算失敗
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Bot } from './bot.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let failed = 0;
const fail = (msg) => { failed++; console.error('✗ ' + msg); };

// ---------- 1. 語法 ----------
const files = [
  ...readdirSync(join(root, 'office/src')).filter((f) => f.endsWith('.js')).map((f) => join(root, 'office/src', f)),
  ...readdirSync(join(root, 'server')).filter((f) => f.endsWith('.mjs')).map((f) => join(root, 'server', f)),
];
for (const f of files) {
  try { execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' }); }
  catch (e) { fail(`語法錯誤：${f}\n${e.stderr}`); }
}
console.log(`語法檢查 ${files.length} 個檔案`);

// ---------- 2. AI 對打 ----------
const TICKS = 24000, DT = 0.05; // 24000 格 × 0.05 秒 = 20 分鐘
const stat = { pass: 0, days: 0, maxKpi: 0, modes: new Set() };
const players = [];
for (let i = 0; i < 3; i++) {
  const p = { id: i + 1, name: `AI${i + 1}`, seat: i, ready: false, out: false };
  p.bot = new Bot(p.name, (t, data = {}) => {
    if (t === 'ready') {
      p.ready = true;
      if (players.every((q) => q.ready || q.out)) {
        players.forEach((q) => { q.ready = false; });
        stat.days++;
        players.forEach((q) => q.bot.onMsg({ t: 'go' }));
      }
    }
    if (t === 'out') p.out = true;
    if (t === 'status') players.forEach((q) => q !== p && q.bot.onMsg({ t: 'status', from: p.id, s: data.s }));
    if (t === 'pass') {
      stat.pass++;
      players.find((q) => q.id === data.to)?.bot.onMsg({ t: 'pass', task: data.task, from: p.id, fromName: p.name });
    }
  }, { passTest: true });
  players.push(p);
}
const others = (p) => players.filter((q) => q !== p).map((q) => ({ id: q.id, name: q.name, seat: q.seat, out: q.out, bot: true }));
players.forEach((p) => p.bot.setOthers(others(p)));

try {
  for (let i = 0; i < TICKS; i++) {
    for (const p of players) {
      p.bot.tick(DT);
      const g = p.bot.game;
      stat.modes.add(g.mode);
      stat.maxKpi = Math.max(stat.maxKpi, g.kpi);
      for (const k of ['stress', 'stamina', 'kpi', 'time']) if (!Number.isFinite(g[k])) throw new Error(`${p.name} 的 ${k} 變成 ${g[k]}`);
    }
    if (i % 200 === 0) players.forEach((p) => p.bot.setOthers(others(p)));
  }
} catch (e) { fail(`AI 跑到一半出錯：${e.stack}`); }

if (!stat.modes.has('play')) fail('AI 從頭到尾沒進到上班（play）');
if (stat.days < 1) fail('沒有任何一天開工（ready → go 沒走通）');
if (stat.maxKpi <= 0) fail('AI 沒完成任何工作（KPI 一直是 0）');
if (stat.pass <= 0) fail('AI 沒甩過任何一次鍋');
console.log(`AI 對打：開工 ${stat.days} 天、甩鍋 ${stat.pass} 次、最高 KPI ${stat.maxKpi}、經過的畫面 ${[...stat.modes].join(' / ')}`);

console.log(failed ? `\n失敗 ${failed} 項` : '\n全部通過');
process.exit(failed ? 1 : 0);
