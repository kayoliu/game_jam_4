// 多人連線（前端）：連到 server/server.mjs 的 /ws。網址帶 ?room=房號 才會啟用，可加 &name=名字。
// 只負責收發訊息；遊戲規則在 game.js，畫面在 view3d.js，接線在 main3d.js。

export class Net {
  constructor(room, name) {
    this.room = room;
    this.name = name;
    this.id = null;
    this.players = [];      // [{ id, name, seat, ready, out }]
    this.started = false;
    this.status = {};       // 其他玩家的狀態：id → s
    this.pos = {};          // 其他玩家的即時位置：id → { x, y, m, w, at（收到的時間 ms）, vx, vy（估計速度 px/秒） }
    this.error = '';
    this.connected = false;
    this.handlers = {};
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    this.ws = new WebSocket(`${proto}//${location.host}/ws`);
    this.ws.onopen = () => { this.connected = true; this.send('hello', { room, name }); };
    // 離開頁面（上一頁、關分頁、重新整理）時主動斷線，伺服器才會馬上把你移出房間
    addEventListener('pagehide', () => this.close());
    // 從上一頁的快取回來：連線已經斷了，重新載入再進房
    addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });
    this.ws.onclose = () => {
      this.connected = false;
      if (this.leaving) return;
      if (!this.error) this.error = '和伺服器斷線了（重新整理頁面再加入）';
      this.fire('change');
    };
    this.ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.t === 'welcome') { this.id = m.id; this.lan = m.lan; }
      if (m.t === 'roster') { this.players = m.players; this.started = m.started; }
      if (m.t === 'status') this.status[m.from] = m.s;
      if (m.t === 'pos' && m.p) {
        // 跟上一筆比，估計移動速度（畫面在兩筆之間往前推一點，走起來比較順）
        const o = this.pos[m.from], now = performance.now();
        const dt = o ? (now - o.at) / 1000 : 0;
        const ok = dt > 0.02 && dt < 0.5;
        this.pos[m.from] = { ...m.p, at: now, vx: ok ? (m.p.x - o.x) / dt : 0, vy: ok ? (m.p.y - o.y) / dt : 0 };
        return; // 很頻繁，不觸發任何 handler
      }
      if (m.t === 'error') { this.error = m.msg; this.errorCode = m.code; }
      this.fire(m.t, m);
      if (m.t === 'roster' || m.t === 'welcome' || m.t === 'error') this.fire('change');
    };
  }

  close() { this.leaving = true; try { this.ws.close(1000, 'leave'); } catch {} }

  on(t, fn) { (this.handlers[t] ??= []).push(fn); }
  fire(t, m) { for (const fn of this.handlers[t] ?? []) fn(m); }
  send(t, data = {}) { if (this.ws.readyState === 1) this.ws.send(JSON.stringify({ t, ...data })); }

  get me() { return this.players.find((p) => p.id === this.id); }
  get others() { return this.players.filter((p) => p.id !== this.id); }
  get alive() { return this.players.filter((p) => !p.out); }
}

// 從網址讀房號：沒有 ?room= 就是單人
export function netFromUrl() {
  const q = new URLSearchParams(location.search);
  const room = q.get('room');
  if (!room) return null;
  return new Net(room, q.get('name') || '');
}
