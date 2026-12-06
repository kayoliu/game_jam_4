// 多人連線房間伺服器：同時提供 office/ 的網頁和 /ws 的 WebSocket，不需要任何套件。
//   node server/server.mjs            → http://<電腦IP>:5180/3d.html?room=1
//   PORT=6000 node server/server.mjs  → 換埠
//
// 伺服器只轉送訊息：每個玩家的瀏覽器各自跑一份 Game。
// 例外是 AI 玩家（bot.mjs）：在伺服器上跑自己的 Game，訊息走同一套流程。
//   房間視窗：lobbyReady {on}（我準備好了）/ start（房主：大家都準備好才有效）→ server 廣播 enter，所有人一起進辦公室
//   client → server：hello {room, name} / ready / out / pass {to, task} / status {s} / pos {p} / addBot / removeBot
//   server → client：welcome {id} / roster {players, started} / go / pass {from, fromName, task} / status {from, s} / pos {from, p} / reset / error {msg}
//   pos = 上班中每 0.1 秒的位置 {x, y, m（0 站 / 1 走 / 2 跑）, w（正在哪個工作站，沒有 = 0）}，只轉送給真人（AI 用不到）
//   多人送醫院不送 out（住院一天，隔天照常 ready），只有被開除才 out

import http from 'node:http';
import zlib from 'node:zlib';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { Bot } from './bot.mjs';

const PORT = Number(process.env.PORT) || 5180;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../office');
const MAX_PLAYERS = 4;
const BOT_NAMES = ['AI 阿呆', 'AI 阿呆二號', 'AI 阿呆三號'];
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.svg': 'image/svg+xml',
};

// ---------- 靜態檔案 ----------
// 任何沒接到的例外都只記下來，不讓整台伺服器（所有房間）跟著結束
process.on('uncaughtException', (e) => console.error('uncaughtException', e));
process.on('unhandledRejection', (e) => console.error('unhandledRejection', e));

const server = http.createServer((req, res) => {
  try { serve(req, res); } catch (e) { // 壞網址（%E0、%00、//…）：回 400，不能讓例外冒出去
    console.warn('bad request', req.url, e.message);
    try { res.writeHead(400); res.end('bad request'); } catch {}
  }
});
// 文字類和沒壓過的模型 / 動畫檔用 gzip 送（首次載入約 21MB → 12MB）；壓好的結果放記憶體，檔案改了（ETag 變）才重壓
const GZIP_EXT = new Set(['.js', '.mjs', '.css', '.html', '.json', '.svg', '.fbx', '.glb']);
const gzCache = new Map(); // 檔案路徑 → { etag, gz（壓縮後；null = 不值得壓）, raw }
function sendGz(res, head, entry) {
  if (entry.gz) { res.writeHead(200, { ...head, 'Content-Encoding': 'gzip' }); res.end(entry.gz); return; }
  res.writeHead(200, head); res.end(entry.raw);
}
function serve(req, res) {
  const url = new URL(req.url, 'http://x');
  let p = decodeURIComponent(url.pathname);
  if (p.includes('\0')) { res.writeHead(400); res.end('bad request'); return; }
  // 已建立的房間：多人選單列出來讓人點
  if (p === '/api/rooms') {
    const list = [...rooms.entries()].map(([name, room]) => ({
      name,
      players: [...room.players.values()].sort((a, b) => a.seat - b.seat).map((pl) => ({ name: pl.name, bot: !!pl.bot })),
      started: room.started,
    }));
    res.writeHead(200, { 'Content-Type': MIME['.json'], 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ rooms: list, max: MAX_PLAYERS }));
    return;
  }
  if (p === '/') p = '/index.html';
  const file = path.join(ROOT, p);
  if (!file.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
  // no-cache = 每次都先問伺服器「有沒有變」；附上 ETag（大小＋修改時間），沒變就回 304 不重傳，
  // 改過的檔案照樣馬上生效。原本沒有 ETag，手機上每張圖、每個模型每次都整個重新下載
  fs.stat(file, (serr, st) => {
    if (serr || !st.isFile()) { res.writeHead(404); res.end('not found'); return; }
    const etag = `"${st.size.toString(16)}-${Math.floor(st.mtimeMs).toString(16)}"`;
    const ext = path.extname(file);
    // vendor/ 裡是固定版本的函式庫，不會改 → 讓瀏覽器直接用快取，不用每次來問
    const cache = p.includes('/vendor/') ? 'public, max-age=31536000, immutable' : 'no-cache';
    const head = { 'Content-Type': MIME[ext] ?? 'application/octet-stream', 'Cache-Control': cache, ETag: etag };
    const zip = GZIP_EXT.has(ext) && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '');
    if (GZIP_EXT.has(ext)) head.Vary = 'Accept-Encoding';
    if (req.headers['if-none-match'] === etag) { res.writeHead(304, head); res.end(); return; }
    const hit = zip ? gzCache.get(file) : null;
    if (hit && hit.etag === etag) { sendGz(res, head, hit); return; }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); res.end('not found'); return; }
      if (!zip) { res.writeHead(200, head); res.end(data); return; }
      zlib.gzip(data, { level: 6 }, (zerr, gz) => {
        // 壓完沒有小一成以上（已經壓過的貼圖模型）就記「不用壓」，以後直接送原檔
        const entry = { etag, gz: !zerr && gz.length < data.length * 0.9 ? gz : null, raw: null };
        if (!entry.gz) entry.raw = data;
        gzCache.set(file, entry);
        if (entry.gz) sendGz(res, head, entry); else { res.writeHead(200, head); res.end(data); }
      });
    });
  });
}

// ---------- 最小 WebSocket（只用文字訊息） ----------
function wsSend(sock, obj) {
  if (!sock || sock.destroyed) return; // sock 是 null = 斷線中、等他重連
  const data = Buffer.from(JSON.stringify(obj));
  const n = data.length;
  const head = n < 126 ? Buffer.from([0x81, n])
    : n < 65536 ? Buffer.from([0x81, 126, n >> 8, n & 255])
    : Buffer.concat([Buffer.from([0x81, 127, 0, 0, 0, 0]), Buffer.from([n >>> 24, (n >> 16) & 255, (n >> 8) & 255, n & 255])]);
  sock.write(Buffer.concat([head, data]));
}

// 解出完整的 frame；回傳 [frames, 剩下沒收完的 buffer]
function wsParse(buf) {
  const frames = [];
  while (buf.length >= 2) {
    const op = buf[0] & 0x0f;
    const masked = buf[1] & 0x80;
    let len = buf[1] & 0x7f, off = 2;
    if (len === 126) { if (buf.length < 4) break; len = buf.readUInt16BE(2); off = 4; }
    else if (len === 127) { if (buf.length < 10) break; len = Number(buf.readBigUInt64BE(2)); off = 10; }
    const maskOff = off;
    if (masked) off += 4;
    if (buf.length < off + len) break;
    const payload = Buffer.from(buf.subarray(off, off + len));
    if (masked) for (let i = 0; i < len; i++) payload[i] ^= buf[maskOff + (i & 3)];
    frames.push({ op, payload });
    buf = buf.subarray(off + len);
  }
  return [frames, buf];
}

// ---------- 房間 ----------
const rooms = new Map(); // room → { players: Map<id, player>, started }
let nextId = 1;

// 房主 = 最早進房、還在的真人（他離開就換下一位）。只有房主能按「進入辦公室」，而且要其他真人都按了準備（lobby）
const hostOf = (room) => [...room.players.values()].filter((p) => !p.bot).sort((a, b) => a.id - b.id)[0] ?? null;
const roster = (room) => { const host = hostOf(room); return [...room.players.values()].map((p) => ({ id: p.id, name: p.name, seat: p.seat, ready: p.ready, out: p.out, bot: !!p.bot, offline: !!p.offline, host: p === host, lobby: !!p.lobby })); };
// 送給一位玩家：真人走 WebSocket，AI 直接呼叫
const deliver = (p, obj) => { if (p.bot) p.bot.onMsg(obj); else wsSend(p.sock, obj); };
const broadcast = (room, obj, except) => { for (const p of room.players.values()) if (p !== except) deliver(p, obj); };
function sendRoster(room) {
  const list = roster(room);
  broadcast(room, { t: 'roster', players: list, started: room.started, entered: !!room.entered });
  for (const p of room.players.values()) if (p.bot) p.bot.setOthers(list.filter((o) => o.id !== p.id), p.seat);
}
const humans = (room) => [...room.players.values()].filter((p) => !p.bot);
const freeSeat = (room) => {
  const taken = new Set([...room.players.values()].map((p) => p.seat));
  let seat = 0;
  while (taken.has(seat)) seat++;
  return seat;
};

// ---------- AI 玩家 ----------
// 房名「甩鍋測試」開頭 = 測試房：AI 狂甩鍋給真人、也很會彈回去；第一個人進來自動補 2 個 AI
const isPassTest = (key) => String(key).startsWith('甩鍋測試');
function addBot(room, key) {
  if (room.started || room.players.size >= MAX_PLAYERS) return;
  const used = new Set([...room.players.values()].map((p) => p.name));
  const name = BOT_NAMES.find((n) => !used.has(n)) ?? `AI ${nextId}`;
  const p = { id: nextId++, name, seat: freeSeat(room), ready: false, out: false, sock: null };
  p.bot = new Bot(name, (t, data = {}) => handle(room, p, { t, ...data }), { passTest: isPassTest(key) });
  room.players.set(p.id, p);
  sendRoster(room);
  console.log(`[${key}] ${name} 加入（AI，${room.players.size}/${MAX_PLAYERS}）`);
}

function removeBot(room, key) {
  if (room.started) return;
  const bots = [...room.players.values()].filter((p) => p.bot);
  const p = bots[bots.length - 1];
  if (!p) return;
  room.players.delete(p.id);
  sendRoster(room);
  console.log(`[${key}] ${p.name} 離開（AI）`);
  checkGo(room);
}

// AI 的遊戲在這裡跑：每 50ms 一格
// 某隻 AI 出例外（遊戲規則合併出 bug）：只移除那一隻，其他房間照常
setInterval(() => {
  for (const room of rooms.values()) for (const p of [...room.players.values()]) {
    if (!p.bot) continue;
    try { p.bot.tick(0.05); } catch (e) {
      console.error(`AI ${p.name} 出錯，移除`, e);
      room.players.delete(p.id);
      try { sendRoster(room); checkGo(room); } catch {}
    }
  }
}, 50);

// 別人送來的資料只留簡單的欄位：有限的數字、短字串、布林（擋掉 HTML、NaN、超大物件）
function clean(o) {
  const out = {};
  if (!o || typeof o !== 'object') return out;
  for (const k of Object.keys(o).slice(0, 32)) {
    const v = o[k];
    if (typeof v === 'number') { if (Number.isFinite(v)) out[k] = v; }
    else if (typeof v === 'boolean') out[k] = v;
    else if (typeof v === 'string') out[k] = v.slice(0, 24).replace(/[<>&"']/g, '');
  }
  return out;
}

// 還沒出局的人都按了準備 → 一起上班
function checkGo(room) {
  const alive = [...room.players.values()].filter((p) => !p.out);
  // 斷線中（座位保留著）的人不擋大家開工：記一筆 missedGo，他連回來時補上
  const here = alive.filter((p) => !p.offline);
  if (here.some((p) => !p.bot) && here.every((p) => p.ready)) {
    room.started = true;
    for (const p of alive) { p.ready = false; if (p.offline) p.missedGo = true; }
    broadcast(room, { t: 'go' });
    sendRoster(room);
  }
}

// 真人全部出局 → 等幾秒讓大家看完結算，整間房重新開始（重新開放加入）。AI 還活著也一起重來
const allOut = (room) => humans(room).length > 0 && humans(room).every((p) => p.out);
function checkReset(room) {
  if (!allOut(room) || room.resetTimer) return;
  room.resetTimer = setTimeout(() => {
    room.resetTimer = null;
    if (!allOut(room)) return;
    const ps = [...room.players.values()];
    room.started = false;
    room.entered = false; // 回到房間視窗：大家重新按準備、房主重新開始
    for (const p of ps) { p.out = false; p.ready = false; p.lobby = false; }
    broadcast(room, { t: 'reset' });
    sendRoster(room);
  }, 6000);
}

function onMessage(conn, msg) {
  if (msg.t === 'hello') {
    if (conn.room) return;
    const key = String(msg.room || 'lobby').slice(0, 24);
    const token = typeof msg.token === 'string' ? msg.token.slice(0, 40) : '';
    let room = rooms.get(key);
    // 斷線重連：同一個 token 在保留時間內回來 → 接回原本的 id 和座位（房間已經開始也可以）
    // 不看伺服器這邊「知不知道他斷了」：手機換網路時，新連線常常比舊連線被判定斷線還早到（心跳要 20 秒才發現），
    // 這時直接把舊連線換掉
    const back = token && room ? [...room.players.values()].find((pl) => !pl.bot && pl.token === token) : null;
    if (back) {
      clearTimeout(back.graceTimer);
      const old = back.sock;
      back.offline = false; back.sock = conn.sock;
      if (old && old !== conn.sock) old.destroy(); // onClose 看到 sock 已經換人就不會動座位
      conn.room = room; conn.player = back; conn.key = key;
      // missedGo：斷線期間大家已經開工了；ready：伺服器這邊有沒有收到他的「準備」（前端據此補送）
      wsSend(conn.sock, { t: 'welcome', id: back.id, seat: back.seat, lan: lanIps()[0], rejoin: true, missedGo: !!back.missedGo, ready: !!back.ready });
      back.missedGo = false;
      sendRoster(room);
      // 斷線期間別人甩來的工作：現在補送
      for (const m of back.pending ?? []) wsSend(conn.sock, m);
      back.pending = [];
      checkGo(room);
      console.log(`[${key}] ${back.name} 重新連上`);
      return;
    }
    if (msg.rejoin) { wsSend(conn.sock, { t: 'error', code: 'gone', msg: '斷線太久，位子已經收掉了（重新整理頁面再加入）' }); return; }
    if (!room) rooms.set(key, room = { players: new Map(), started: false });
    if (room.started) { wsSend(conn.sock, { t: 'error', msg: '這間房已經開始了，換個房號或等他們全員出局' }); return; }
    if (room.players.size >= MAX_PLAYERS) { wsSend(conn.sock, { t: 'error', msg: `這間房滿了（最多 ${MAX_PLAYERS} 人）` }); return; }
    const seat = freeSeat(room);
    // 同一間房不能有相同名字（真人和 AI 都算，不分大小寫）；沒填名字就給一個沒人用的「玩家N」
    const taken = new Set([...room.players.values()].map((pl) => pl.name.toLowerCase()));
    let name = String(msg.name || '').trim().slice(0, 12);
    if (name && taken.has(name.toLowerCase())) {
      wsSend(conn.sock, { t: 'error', code: 'name', msg: `「${name}」這個名字房間裡已經有人用了，請換一個` });
      if (!room.players.size) rooms.delete(key);
      return;
    }
    if (!name) { let k = seat + 1; while (taken.has(`玩家${k}`)) k++; name = `玩家${k}`; }
    const p = { id: nextId++, name, seat, ready: false, out: false, sock: conn.sock, token };
    room.players.set(p.id, p);
    conn.room = room; conn.player = p; conn.key = key;
    wsSend(conn.sock, { t: 'welcome', id: p.id, seat, lan: lanIps()[0] });
    sendRoster(room);
    console.log(`[${key}] ${p.name} 加入（${room.players.size}/${MAX_PLAYERS}）`);
    if (isPassTest(key) && room.players.size === 1) { addBot(room, key); addBot(room, key); }
    return;
  }
  if (conn.room) handle(conn.room, conn.player, msg, conn.key);
}

// 真人和 AI 的訊息都走這裡
function handle(room, me, msg, key) {
  switch (msg.t) {
    // 房間視窗裡的「準備好了 / 取消準備」（房主不用按）
    case 'lobbyReady': if (!room.entered) { me.lobby = !!msg.on; sendRoster(room); } break;
    // 房主按「進入辦公室」：其他真人都準備好了才算數 → 所有人一起進辦公室
    case 'start': {
      if (room.entered || me !== hostOf(room)) break;
      if (humans(room).some((p) => p !== me && !p.lobby)) break;
      room.entered = true;
      // 隨機分配座位：把大家（真人和 AI）現有的座位號碼洗牌重發，每一局坐的位子都不一樣
      {
        // 從全部 4 個位子裡抽（不是只在已經坐人的號碼裡換）：兩個人玩，對方也可能坐到任何一張桌子
        const ps = [...room.players.values()], seats = Array.from({ length: MAX_PLAYERS }, (_, i) => i);
        for (let i = seats.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [seats[i], seats[j]] = [seats[j], seats[i]]; }
        ps.forEach((p, i) => { p.seat = seats[i]; });
      }
      broadcast(room, { t: 'enter' });
      sendRoster(room);
      break;
    }
    case 'addBot': addBot(room, key); break;
    case 'removeBot': removeBot(room, key); break;
    case 'ready': me.ready = true; sendRoster(room); checkGo(room); break;
    case 'out': me.out = true; me.ready = false; sendRoster(room); checkReset(room); checkGo(room); break;
    case 'status': broadcast(room, { t: 'status', from: me.id, s: clean(msg.s) }, me); break;
    case 'pos': { // 位置訊息很頻繁：只送給真人
      const out = { t: 'pos', from: me.id, p: clean(msg.p) };
      for (const p of room.players.values()) if (p !== me && !p.bot) wsSend(p.sock, out);
      break;
    }
    case 'pass': {
      const to = room.players.get(msg.to);
      if (!to || to.out) break;
      const m = { t: 'pass', from: me.id, fromName: me.name, task: clean(msg.task) };
      // 對方斷線中：先存起來（最多 5 份），他連回來再給，工作不會憑空消失
      if (to.offline) { if ((to.pending ??= []).length < 5) to.pending.push(m); }
      else deliver(to, m);
      break;
    }
  }
}

// 遊戲進行中斷線（手機鎖螢幕、切 App、Wi-Fi 抖一下）：座位保留 GRACE 毫秒等他重連，逾時才真的離開。
// 還在房間視窗（沒開始）或主動離開（close frame）就馬上離開
const GRACE = 150000; // 一天 120 秒：住院觀戰、等人時手機鎖螢幕，回來還有位子。離線的人不擋別人開工（checkGo）
function onClose(conn) {
  const { room, player: me } = conn;
  if (!room || !room.players.has(me.id) || me.sock !== conn.sock) return; // 已經用新連線接回去了
  if (room.started && !me.out && !conn.left && me.token) {
    me.offline = true; me.sock = null;
    console.log(`[${conn.key}] ${me.name} 斷線，保留座位 ${GRACE / 1000} 秒`);
    me.graceTimer = setTimeout(() => { if (me.offline) leave(room, me, conn.key); }, GRACE);
    sendRoster(room); // 名單上標「斷線」，其他人不能甩給他
    checkGo(room);    // 大家在等他準備的話，不用再等
    return;
  }
  leave(room, me, conn.key);
}
function leave(room, me, key) {
  if (!room.players.has(me.id)) return;
  const conn = { key };
  room.players.delete(me.id);
  console.log(`[${conn.key}] ${me.name} 離開（${room.players.size}/${MAX_PLAYERS}）`);
  if (!humans(room).length) { // 只剩 AI：整間房收掉
    clearTimeout(room.resetTimer);
    rooms.delete(conn.key);
    return;
  }
  sendRoster(room);
  checkReset(room);
  checkGo(room);
}

// 心跳：每 5 秒 ping 一次，20 秒都沒回應就當作掉線（手機鎖螢幕、切 App、斷網、分頁卡住）
const conns = new Set();
const HEARTBEAT = 5000, TIMEOUT = 20000;
setInterval(() => {
  const now = Date.now();
  for (const c of conns) {
    if (now - c.seen > TIMEOUT) { console.log(`[${c.key ?? '-'}] ${c.player?.name ?? '連線'} 沒有回應，斷線`); c.sock.destroy(); continue; }
    if (!c.sock.destroyed) { c.sock.write(Buffer.from([0x89, 0])); if (c.player) wsSend(c.sock, { t: 'hb' }); } // ping；hb 是給前端 JS 看的（ping 它看不到）
  }
}, HEARTBEAT);

server.on('upgrade', (req, sock) => {
  if (!req.url.startsWith('/ws') || req.headers.upgrade?.toLowerCase() !== 'websocket') { sock.destroy(); return; }
  const accept = crypto.createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  sock.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
  sock.setNoDelay(true);
  const conn = { sock, room: null, player: null, seen: Date.now() };
  conns.add(conn);
  let buf = Buffer.alloc(0);
  sock.on('data', (chunk) => {
    conn.seen = Date.now(); // 收到任何東西（含 pong）= 還活著
    let frames;
    [frames, buf] = wsParse(Buffer.concat([buf, chunk]));
    if (buf.length > 65536) { sock.destroy(); return; } // 我們的訊息都很小；塞超大 frame 的直接斷
    for (const f of frames) {
      if (f.op === 0x8) {
        // close：只有前端自己按離開 / 關頁面（代碼 1000）才馬上讓出座位；其他關閉（瀏覽器把連線收掉、網路層中斷）照樣保留座位等重連
        conn.left = f.payload.length >= 2 && f.payload.readUInt16BE(0) === 1000;
        try { sock.write(Buffer.from([0x88, 0])); } catch {}
        sock.destroy(); return;
      }
      if (f.op === 0x9) { if (f.payload.length > 125) continue; sock.write(Buffer.concat([Buffer.from([0x8a, f.payload.length]), f.payload])); continue; } // ping → pong
      if (f.op !== 0x1) continue;
      try { onMessage(conn, JSON.parse(f.payload.toString())); } catch (e) { console.warn('bad message', e.message); }
    }
  });
  sock.on('close', () => { conns.delete(conn); onClose(conn); });
  sock.on('error', () => sock.destroy());
});

// 區網 IP（排除 169.254 這種自動配的）：房間視窗顯示給朋友連的網址
const lanIps = () => Object.values(os.networkInterfaces()).flat()
  .filter((i) => i && i.family === 'IPv4' && !i.internal && !i.address.startsWith('169.254.')).map((i) => i.address);

server.listen(PORT, () => {
  const ips = lanIps();
  console.log(`Too Much 多人伺服器：http://localhost:${PORT}/3d.html?room=1`);
  for (const ip of ips) console.log(`  同網路的手機 / 電腦：http://${ip}:${PORT}/3d.html?room=1`);
});
