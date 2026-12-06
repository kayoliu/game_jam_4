// 冒煙測試：合併之後、推上去之前跑一次，幾秒鐘就知道有沒有把東西弄壞。
//   node server/smoke.mjs
// 做三件事（第 3 件：另開一個測試用的伺服器，走一遍進房 / 開工 / 斷線重連 / 離開）：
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
  }, { passTest: i > 0 }); // 第 1 個是一般 AI（會認真做工作），另外兩個是狂甩鍋的測試 AI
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

// ---------- 3. 連線流程（真的起一個伺服器，用 WebSocket 連進去） ----------
// 進房 → 一起開工 → 舊連線還沒斷就重連 → 斷線期間錯過開工、被甩鍋 → 連回來要補上 → 主動離開
if (typeof WebSocket === 'function') {
  const { spawn } = await import('node:child_process');
  const port = 5600 + Math.floor(Math.random() * 300);
  const srv = spawn(process.execPath, [join(root, 'server/server.mjs')], { env: { ...process.env, PORT: String(port) }, stdio: 'ignore' });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const client = (token, rejoin = false) => new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    const c = { ws, got: [], closed: false, last: (t) => c.got.filter((m) => m.t === t).pop(), send: (t, d = {}) => ws.send(JSON.stringify({ t, ...d })) };
    ws.onmessage = (e) => c.got.push(JSON.parse(e.data));
    ws.onclose = () => { c.closed = true; };
    ws.onerror = () => reject(new Error('連不上測試伺服器'));
    ws.onopen = () => { c.send('hello', { room: 'smoke', name: token, token, rejoin }); resolve(c); };
  });
  const check = (ok, msg) => { if (!ok) fail('連線流程：' + msg); };
  try {
    await sleep(500);
    const a = await client('aaa'), b = await client('bbb');
    await sleep(150);
    const idA = a.last('welcome')?.id, idB = b.last('welcome')?.id;
    check(idA && idB, '兩個人都要拿到 welcome');
    // 房間視窗：只有房主（先進房的 a）能開始，而且要 b 先按準備
    check(a.last('roster')?.players.find((p) => p.id === idA)?.host === true, '先進房的人要是房主');
    b.send('start'); a.send('start');
    await sleep(150);
    check(!a.last('enter') && !b.last('enter'), '有人還沒準備時，誰按開始都不能進辦公室');
    b.send('lobbyReady', { on: true });
    await sleep(100);
    b.send('start');
    await sleep(100);
    check(!b.last('enter'), '不是房主不能開始');
    a.send('start');
    await sleep(150);
    check(a.last('enter') && b.last('enter') && b.last('roster')?.entered === true, '大家都準備好、房主按開始 → 所有人收到 enter');
    { const seats = b.last('roster').players.map((p) => p.seat); check(new Set(seats).size === seats.length, '隨機分配座位後，座位不能重複'); }
    a.send('ready'); b.send('ready');
    await sleep(150);
    check(a.last('go') && b.last('go'), '兩人都準備 → 都要收到 go');
    // 舊連線還開著就用同一個 token 重連（手機換網路）：要接回同一個 id，不能回「位子收掉了」
    const a2 = await client('aaa', true);
    await sleep(200);
    check(a2.last('welcome')?.id === idA && a2.last('welcome')?.rejoin, '舊連線沒斷就重連，要接回原本的 id');
    check(!a2.last('error'), '重連不該收到錯誤');
    check(a.closed, '舊連線要被伺服器關掉');
    // 沒說再見就斷線：座位保留、名單標離線
    a2.ws.close();
    await sleep(200);
    check(b.last('roster')?.players.find((p) => p.id === idA)?.offline === true, '斷線的人在名單上要標 offline');
    // 斷線期間被甩鍋、其他人開工
    b.send('pass', { to: idA, task: { type: 'email', urgency: 1 } });
    b.got.length = 0;
    b.send('ready');
    await sleep(150);
    check(b.last('go'), '有人斷線時，其他人準備好就要能開工（不能卡住）');
    const a3 = await client('aaa', true);
    await sleep(200);
    check(a3.last('welcome')?.missedGo === true, '連回來要被告知錯過了開工（missedGo）');
    check(a3.last('pass')?.task?.type === 'email', '斷線期間被甩的工作，連回來要補送');
    // 主動離開（代碼 1000）：馬上讓出座位
    a3.ws.close(1000, 'leave');
    await sleep(200);
    check(!b.last('roster')?.players.some((p) => p.id === idA), '主動離開的人要馬上從名單消失');
    // 靜態檔有壓縮
    const r = await fetch(`http://127.0.0.1:${port}/src/view3d.js`, { headers: { 'Accept-Encoding': 'gzip' } });
    check(r.headers.get('content-encoding') === 'gzip', 'JS 檔要用 gzip 送');
    check((await r.text()).includes('export class'), '壓縮後的內容要正確');
    b.ws.close(1000);
    console.log('連線流程：進房、房主開始、開工、重連、補訊息、離開、壓縮');
  } catch (e) { fail(`連線流程測試出錯：${e.stack}`); }
  srv.kill();
} else console.log('（這版 Node 沒有內建 WebSocket，略過連線流程測試）');

console.log(failed ? `\n失敗 ${failed} 項` : '\n全部通過');
process.exit(failed ? 1 : 0);
