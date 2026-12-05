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
    this.error = '';
    this.connected = false;
    this.handlers = {};
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    this.ws = new WebSocket(`${proto}//${location.host}/ws`);
    this.ws.onopen = () => { this.connected = true; this.send('hello', { room, name }); };
    this.ws.onclose = () => {
      this.connected = false;
      if (!this.error) this.error = '和伺服器斷線了（重新整理頁面再加入）';
      this.fire('change');
    };
    this.ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.t === 'welcome') { this.id = m.id; this.lan = m.lan; }
      if (m.t === 'roster') { this.players = m.players; this.started = m.started; }
      if (m.t === 'status') this.status[m.from] = m.s;
      if (m.t === 'error') { this.error = m.msg; this.errorCode = m.code; }
      this.fire(m.t, m);
      if (m.t === 'roster' || m.t === 'welcome' || m.t === 'error') this.fire('change');
    };
  }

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
