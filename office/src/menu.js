// 開頭視窗：單人 / 多人。多人先填房號和名字，進房後是房間視窗（玩家列表、＋AI / －AI、進入辦公室）。
// 進房 = 帶 ?room=&name= 重新載入頁面（Net 在載入時連線）；離開房間 = 回到沒有參數的 3d.html。

const NAME_KEY = 'tooMuch.name';
// 打包時 html 加 window.TOO_MUCH_SOLO 就永遠只有單人（目前的打包都不加，改成下面自動偵測）
const SOLO_ONLY = !!window.TOO_MUCH_SOLO;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// 放在 body（不在會整個縮放的 #stage 裡），手機上字和按鈕才會是正常大小
export function createMenu({ net, onSolo, onEnter }) {
  const el = document.createElement('div');
  el.id = 'menu';
  document.body.appendChild(el);
  let screen = null;
  // 多人要有房間伺服器（server/server.mjs）。itch.io 這類靜態網頁沒有：先問一次 /api/rooms，問得到才顯示多人和甩鍋練習
  let mpOk = !SOLO_ONLY && !!net; // 已經在房間裡 = 一定有伺服器
  if (!SOLO_ONLY && !mpOk && location.protocol.startsWith('http')) {
    fetch('/api/rooms', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((j) => {
      if (!Array.isArray(j?.rooms)) return;
      mpOk = true;
      if (screen === 'main') render();
    }).catch(() => {});
  }
  let html = '';

  function render() {
    let h = '';
    if (screen === 'main') {
      h = `<section class="mode-sheet" aria-labelledby="mode-title" tabindex="-1">
        <h1 id="mode-title" aria-label="TOO MUCH 社畜的一天">
          <span class="mode-logo" aria-hidden="true"><b>TOO</b><b>MUCH</b></span>
          <span class="mode-ribbon">社畜的一天</span>
        </h1>
        <div class="mode-choices" role="group" aria-label="選擇遊戲模式">
          <button class="mode-ticket" data-act="solo">
            <span class="mode-stub" aria-hidden="true">1P</span>
            <span class="mode-label"><strong>單人模式</strong><small>自己撐過一週</small></span>
          </button>
          ${!mpOk ? '' : `<button class="mode-ticket" data-act="multi">
            <span class="mode-stub" aria-hidden="true">MP</span>
            <span class="mode-label"><strong>多人模式</strong><small>最多 4 人，可加入 AI 同事</small></span>
          </button>`}
        </div>
        <div class="mode-practice">
          ${!mpOk ? '' : '<button data-act="passTest" title="和 AI 練習彈回工作">甩鍋練習</button>'}
          <a href="./3d.html#practice=ranks">職位切換試玩</a>
        </div>
      </section>`;
    } else if (screen === 'join') {
      h = `<div class="mbox wide lobby-sheet">
        <div class="mhead"><button class="mback" data-act="back" aria-label="返回模式選擇"><span class="ui-direction" aria-hidden="true">◀</span></button><div class="mtitle">揪團上班</div><div class="msub">多人辦公室 · 最多 4 人</div></div>
        <div class="mcols">
          <div class="mcol lobby-create">
            <h2 class="lobby-heading">你的員工證</h2>
            <label class="mlabel" for="mName">同事怎麼稱呼你？</label>
            <input id="mName" maxlength="12" placeholder="社畜" enterkeyhint="done" value="${esc(localStorage.getItem(NAME_KEY) || '')}">
            <label class="mlabel" for="mRoom">房間名稱 / 房號</label>
            <input id="mRoom" maxlength="24" placeholder="例如：今天不加班" enterkeyhint="go" value="${esc(localStorage.getItem('tooMuch.room') || '')}">
            <button class="mbtn go full" data-act="join">建立 / 加入房間 <span class="ui-direction" aria-hidden="true">▶</span></button>
            <div class="lobby-note">輸入新名稱開房；同名則加入現有房間。</div><div id="mErr" class="merr" role="alert"></div>
          </div>
          <div class="mcol">
            <div class="lobby-list-head"><h2 class="lobby-heading">選一間辦公室</h2><span>自動更新</span></div>
            <div id="mRooms" class="mrooms"><div class="mempty">讀取中…</div></div>
          </div>
        </div>
      </div>`;
    } else if (screen === 'room') {
      h = roomHtml();
    }
    if (h !== html) {
      // 重畫前記住輸入框的內容和焦點
      const focus = document.activeElement?.id;
      el.innerHTML = h;
      html = h;
      if (focus) document.getElementById(focus)?.focus();
    }
  }

  function roomHtml() {
    const n = net;
    const test = String(n.room).startsWith('甩鍋測試');
    const rows = [];
    for (let seat = 0; seat < 4; seat++) {
      const p = n.players.find((x) => x.seat === seat);
      if (!p) { rows.push('<div class="mslot empty">（空位）</div>'); continue; }
      const me = p.id === n.id;
      // 房主 👑；其他真人顯示有沒有按準備（AI 不用準備）
      const tag = p.bot ? `<small>${test ? '狂甩鍋' : '簡單'}</small>` : p.host ? '<small class="host">房主</small>' : p.lobby ? '<small class="ok">✅ 準備好了</small>' : '<small class="wait">還沒準備</small>';
      rows.push(`<div class="mslot${me ? ' me' : ''}">${p.host ? '👑' : me ? '⭐' : p.bot ? '🤖' : '🎮'} ${esc(p.name)}${tag}</div>`);
    }
    const full = n.players.length >= 4, hasBot = n.players.some((p) => p.bot);
    const lan = n.lan ? `${location.protocol}//${n.lan}:${location.port}` : location.origin;
    const body = n.error
      ? `<div class="merr">⚠️ ${esc(n.error)}</div>`
      : !n.id ? '<div class="msub">連線中…</div>'
      : `<div class="mslots">${rows.join('')}</div>
        <div class="mrow">
          <button class="mbtn" data-act="addBot"${full ? ' disabled' : ''}>＋ AI 玩家</button>
          <button class="mbtn" data-act="removeBot"${hasBot ? '' : ' disabled'}>－ AI 玩家</button>
        </div>
        ${test ? '<div class="mhint">🔁 甩鍋測試房：AI 一拿到工作就甩給你，也會把你甩的彈回來。工作飛過來、圈圈對齊時按工作鍵 = 已讀不回</div>' : ''}
        <div class="mhint">朋友用同一個網路開：${esc(lan)}/3d.html?room=${esc(n.room)}（或開 3d.html <span class="ui-direction" aria-hidden="true">▶</span> 多人 <span class="ui-direction" aria-hidden="true">▶</span> 點房間）</div>`;
    // 右下的大按鈕：房主 = 進入辦公室（其他真人都準備好才能按）；其他人 = 準備好了 / 取消準備
    const wait = n.notReady.length;
    const goBtn = n.isHost
      ? `<button class="mbtn go" data-act="enter"${wait ? ' disabled' : ''}>${wait ? `等 ${wait} 人準備…` : '進入辦公室 <span class="ui-direction" aria-hidden="true">▶</span>'}</button>`
      : n.me?.lobby ? '<button class="mbtn" data-act="lobbyReady">取消準備（等房主開始…）</button>'
      : '<button class="mbtn go" data-act="lobbyReady">✅ 準備好了</button>';
    return `<div class="mbox">
      <div class="mtitle">🌐 房間「${esc(n.room)}」</div>
      ${body}
      <div class="mrow">
        <button class="mbtn" data-act="leave"><span class="ui-direction" aria-hidden="true">◀</span> 離開房間</button>
        ${n.errorCode === 'name' ? '<button class="mbtn go" data-act="leave">換個名字 <span class="ui-direction" aria-hidden="true">▶</span></button>' : n.error || !n.id ? '' : goBtn}
      </div>
    </div>`;
  }

  // ---------- 已建立的房間：每 2 秒更新一次 ----------
  let roomsTimer = null, roomsHtml = '';
  async function refreshRooms() {
    const box = document.getElementById('mRooms');
    if (!box) return;
    let h;
    try {
      const r = await fetch('/api/rooms', { cache: 'no-store' });
      const { rooms, max } = await r.json();
      h = rooms.length ? rooms.map((rm) => {
        const full = rm.players.length >= max;
        const why = rm.started ? '進行中' : full ? '滿了' : '';
        const names = rm.players.map((p) => `${p.bot ? '🤖' : '🎮'}${esc(p.name)}`).join('　');
        return `<button class="mroom" data-act="pick" data-room="${esc(rm.name)}"${why ? ' disabled' : ''}>
          <b>🌐 ${esc(rm.name)}</b><span class="mcount">${rm.players.length}/${max}</span><span class="mtag">${why || '加入 <span class="ui-direction" aria-hidden="true">▶</span>'}</span>
          <div class="mnames">${names}</div></button>`;
      }).join('') : '<div class="mempty">還沒有人開房，自己建一間吧</div>';
    } catch {
      h = '<div class="mempty">暫時無法取得房間，正在重試…</div>';
    }
    if (screen !== 'join') return;
    if (h !== roomsHtml) { document.getElementById('mRooms').innerHTML = h; roomsHtml = h; }
  }

  // 進房前先看房間列表：名字跟房裡的人重複就提示（伺服器也會再擋一次）
  async function join(roomName) {
    const room = (roomName ?? document.getElementById('mRoom').value).trim() || '1';
    const nameEl = document.getElementById('mName');
    const name = nameEl.value.trim();
    const err = document.getElementById('mErr');
    try {
      const { rooms } = await (await fetch('/api/rooms', { cache: 'no-store' })).json();
      const rm = rooms.find((r) => r.name === room);
      if (name && rm?.players.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
        err.textContent = `⚠️ 房間「${room}」已經有人叫「${name}」，請換一個名字`;
        nameEl.classList.add('bad');
        nameEl.focus();
        return;
      }
    } catch { /* 讀不到列表就交給伺服器判斷 */ }
    localStorage.setItem('tooMuch.room', room);
    localStorage.setItem(NAME_KEY, name);
    const q = new URLSearchParams({ room });
    if (name) q.set('name', name);
    location.search = q.toString();
  }

  // 用 pointerup 並擋住冒泡：不要被觸控的「點畫面 = 空白鍵」接到
  function activate(e) {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    e.stopPropagation();
    const act = b.dataset.act;
    if (act === 'solo') { close(); onSolo(); }
    if (act === 'multi') open('join');
    if (act === 'passTest') {
      const q = new URLSearchParams({ room: `甩鍋測試-${Math.floor(Math.random() * 900 + 100)}` });
      const name = localStorage.getItem(NAME_KEY);
      if (name) q.set('name', name);
      location.search = q.toString();
    }
    if (act === 'back') open('main');
    if (act === 'join') join();
    if (act === 'pick') join(b.dataset.room);
    if (act === 'addBot' || act === 'removeBot') net.send(act);
    if (act === 'leave') { net?.close(); location.href = `${location.pathname}?multi=1`; } // 回到多人畫面（房間列表）
    // 房主：大家都準備好才送得出去（伺服器也會再檢查），收到 enter 後所有人一起進辦公室（main3d.js）
    if (act === 'enter') net.send('start');
    if (act === 'lobbyReady') net.send('lobbyReady', { on: !net.me?.lobby });
  }
  el.addEventListener('pointerup', activate);
  // 鍵盤與輔助工具使用原生按鈕 click；滑鼠和觸控已在 pointerup 處理。
  el.addEventListener('click', (e) => { if (e.detail === 0) activate(e); });
  el.addEventListener('input', (e) => {
    if (e.target.id === 'mName') { e.target.classList.remove('bad'); const err = document.getElementById('mErr'); if (err) err.textContent = ''; }
  });
  el.addEventListener('keydown', (e) => {
    e.stopPropagation(); // 打字時不要觸發遊戲按鍵
    if (e.key === 'Enter' && screen === 'join' && e.target.matches('input') && !e.isComposing) join();
  });

  function open(s) {
    screen = s;
    el.dataset.screen = s;
    el.style.display = 'flex';
    render();
    if (s === 'main') el.querySelector('.mode-sheet').focus({ preventScroll: true });
    clearInterval(roomsTimer);
    if (s === 'join') {
      if (!matchMedia('(pointer: coarse)').matches) document.getElementById('mName')?.focus(); // 手機不自動跳鍵盤
      roomsHtml = '';
      refreshRooms();
      roomsTimer = setInterval(refreshRooms, 2000);
    }
  }
  function close() { clearInterval(roomsTimer); screen = null; el.style.display = 'none'; el.innerHTML = ''; html = ''; }

  return {
    open,
    close,
    get isOpen() { return screen !== null; },
    get screen() { return screen; },
    update() { if (screen === 'room') render(); },
  };
}
