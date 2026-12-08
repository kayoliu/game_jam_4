// 多人連線（前端）：連到 server/server.mjs 的 /ws。網址帶 ?room=房號 才會啟用，可加 &name=名字。
// 只負責收發訊息；遊戲規則在 game.js，畫面在 view3d.js，接線在 main3d.js。

const STALE = 12000;   // 這麼久沒收到任何訊息 = 連線死了
const MAX_TRIES = 40;  // 重連最多試幾次（約 150 秒，跟伺服器保留座位的時間一樣）

export class Net {
  constructor(room, name) {
    this.room = room;
    this.name = name;
    this.id = null;
    this.players = [];      // [{ id, name, seat, ready, out }]
    this.started = false;
    this.entered = false;   // 房主已經帶大家進辦公室了
    this.status = {};       // 其他玩家的狀態：id → s
    this.pos = {};          // 其他玩家的即時位置：id → { x, y, m, w, at（收到的時間 ms）, vx, vy（估計速度 px/秒） }
    this.error = '';
    this.connected = false;
    this.handlers = {};
    // 斷線重連用的記號：這次開頁面隨機產生，伺服器用它認出「是同一個人回來了」
    this.token = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
    this.tries = 0;
    // 離開頁面（上一頁、關分頁、重新整理）時主動斷線，伺服器才會馬上把你移出房間
    addEventListener('pagehide', () => this.close());
    // 從上一頁的快取回來：連線已經斷了，重新載入再進房
    addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });
    // 連線存活偵測：伺服器每 5 秒送一則 hb。超過 STALE 毫秒什麼都沒收到 = 連線其實已經死了
    // （手機休眠回來、換網路時，瀏覽器常常很久才通知 onclose）→ 不等了，直接丟掉重連
    this.lastMsg = Date.now();
    setInterval(() => this.checkAlive(), 2000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.checkAlive(); });
    addEventListener('online', () => this.checkAlive());
    this.connect();
  }

  checkAlive() {
    if (this.leaving || this.fatal || this.id === null || !this.started || this.reconnecting) return;
    if (this.ws.readyState === 1 && Date.now() - this.lastMsg < STALE) return;
    this.drop();
  }

  // 丟掉目前這條連線，走跟「斷線」一樣的重連流程（第一次馬上連）
  drop() {
    const ws = this.ws;
    ws.onopen = ws.onmessage = ws.onclose = null;
    try { ws.close(); } catch {}
    this.connected = false;
    this.lost(0);
  }

  // 斷線了：還在保留時間內就重連，不然顯示錯誤
  lost(delay) {
    if (this.leaving) return;
    if (this.id !== null && this.started && !this.fatal && this.tries < MAX_TRIES) {
      this.reconnecting = true;
      this.error = '連線中斷，重新連線中…';
      this.fire('change');
      this.tries++;
      setTimeout(() => { if (!this.leaving) this.connect(); }, delay);
      return;
    }
    this.reconnecting = false;
    if (!this.error || this.error.startsWith('連線中斷')) this.error = '和伺服器斷線了（重新整理頁面再加入）';
    this.fire('change');
  }

  // 遊戲進行中斷線（手機鎖螢幕、切 App、Wi-Fi 抖一下）：伺服器保留座位 150 秒，這裡每隔 1、2、4、4… 秒重連一次。
  // 還沒進過房（沒拿到 id）或伺服器回錯誤（房滿、名字重複、位子已收掉）就不重連
  connect() {
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const rejoin = this.id !== null;
    this.ws = new WebSocket(`${proto}//${location.host}/ws`);
    this.ws.onopen = () => { this.connected = true; this.send('hello', { room: this.room, name: this.name, token: this.token, rejoin }); };
    const ws = this.ws;
    this.lastMsg = Date.now();
    ws.onclose = () => {
      if (ws !== this.ws) return; // 已經換成新連線了
      this.connected = false;
      this.lost(Math.min(4000, 1000 * 2 ** this.tries));
    };
    this.ws.onmessage = (ev) => {
      this.lastMsg = Date.now();
      const m = JSON.parse(ev.data);
      if (m.t === 'hb') return; // 只是報平安
      if (m.t === 'welcome') {
        this.id = m.id; this.lan = m.lan;
        if (m.rejoin) { this.reconnecting = false; this.tries = 0; this.error = ''; }
      }
      if (m.t === 'roster') { this.players = m.players; this.started = m.started; this.entered = !!m.entered; }
      if (m.t === 'enter') this.entered = true;   // 房主按了「進入辦公室」
      if (m.t === 'reset') { this.entered = false; this.status = {}; }
      if (m.t === 'status') this.status[m.from] = m.s;
      if (m.t === 'pos' && m.p) {
        // 跟上一筆比，估計移動速度（畫面在兩筆之間往前推一點，走起來比較順）
        const o = this.pos[m.from], now = performance.now();
        const dt = o ? (now - o.at) / 1000 : 0;
        const ok = dt > 0.02 && dt < 0.5;
        this.pos[m.from] = { ...m.p, at: now, vx: ok ? (m.p.x - o.x) / dt : 0, vy: ok ? (m.p.y - o.y) / dt : 0 };
        return; // 很頻繁，不觸發任何 handler
      }
      if (m.t === 'error') { this.error = m.msg; this.errorCode = m.code; this.fatal = true; this.reconnecting = false; }
      this.fire(m.t, m);
      if (m.t === 'roster' || m.t === 'welcome' || m.t === 'error') this.fire('change');
    };
  }

  close() { this.leaving = true; try { this.ws.close(1000, 'leave'); } catch {} }

  on(t, fn) { (this.handlers[t] ??= []).push(fn); }
  fire(t, m) { for (const fn of this.handlers[t] ?? []) fn(m); }
  send(t, data = {}) { if (this.ws.readyState === 1) this.ws.send(JSON.stringify({ t, ...data })); }

  get me() { return this.players.find((p) => p.id === this.id); }
  get isHost() { return !!this.me?.host; }
  // 房間視窗：還沒按準備的其他真人（房主要等他們）
  get notReady() { return this.players.filter((p) => !p.bot && !p.host && !p.lobby); }
  get others() { return this.players.filter((p) => p.id !== this.id); }
  get alive() { return this.players.filter((p) => !p.out && !p.offline); } // 斷線中的不算在「要等的人」裡
}

// 從網址讀房號：沒有 ?room= 就是單人
export function netFromUrl() {
  const q = new URLSearchParams(location.search);
  const room = q.get('room');
  if (!room) return null;
  return new Net(room, q.get('name') || '');
}
