// 甩鍋的按鈕（kayo）：單人（甩給 AI 同事）、多人（甩給其他玩家或 AI 同事）共用
//   1. 「🎯 甩鍋」搖桿（外圈 ＋ 中間圓鈕，手機、電腦同一個樣子）：按住往外拖 = 瞄準，圓鈕跟著手指在外圈裡移動。角色身上拉出一條拋物線、地上出現落點圈圈，
//      圈圈罩到其他玩家（看他的人現在站哪，不是座位）就亮起來；放開 = 甩給他。
//      圈圈裡沒人時放開不會丟出去、也不進冷卻。拖得越遠丟得越遠，拖回按鈕上放開 = 取消。
//      電腦（沒有觸控）不顯示搖桿：按住 G = 瞄準（落點跟著滑鼠游標），放開 G = 甩出去，Esc 取消。
//      滑鼠還沒動過就瞄最近的人。右下角只留一個小小的「G 甩鍋」提示（顯示冷卻秒數，不能按）。
//   2. 別人甩過來時，畫面中間跳出「↩ 彈回」鈕（圈圈對齊時按才彈得回去）
// 都掛在 body 上（固定在螢幕、不跟舞台縮放），這樣手機上夠大，也不會被左半邊的搖桿區蓋住。
// const passUi = createPassUi(game, view);  每格呼叫 passUi.update()
import { TASK_TYPES, TUNE, URGENCY, W, H } from './game3d.js';

const AIM_DEAD = 14;    // 拖不到這麼遠（螢幕像素）= 還沒開始瞄準，放開算取消
const AIM_DRAG = 100;   // 拖這麼遠 = 丟到最遠（手指可以拖出外圈，圓鈕停在圈邊）
const KNOB_R = 34;      // 圓鈕在外圈裡最多移動多遠（螢幕像素；外圈 140px 時的值，外圈縮小就等比例縮）
const AIM_RANGE = 1000; // 最遠丟多遠（遊戲座標；辦公室寬約 1300）
const AIM_HIT = 80;     // 落點圈圈的半徑：人在圈圈裡就算中
const SVGNS = 'http://www.w3.org/2000/svg';

const CSS = `
#passFab, #bounceBtn { position: fixed; z-index: 60; font-family: "PingFang TC", "Microsoft JhengHei", "Noto Sans TC", sans-serif; font-weight: 700;
  -webkit-user-select: none; user-select: none; touch-action: none; }
/* 甩鍋搖桿：外圈（#passFab）＋ 中間的圓鈕（.k）。按住圓鈕往外拖，圓鈕跟著手指在外圈裡移動，放開彈回中間。手機、電腦同一個樣子 */
#passFab { right: 34px; bottom: 96px; width: 140px; height: 140px; border-radius: 50%; box-sizing: border-box; cursor: grab;
  background: rgba(255,255,255,.1); border: 3px solid rgba(255,255,255,.4); }
/* 手機：縮成原本的 70%（外圈 98、圓鈕 54），貼著「工作」鈕左邊 */
html.touch #passFab { width: 98px; height: 98px; right: calc(144px + env(safe-area-inset-right)); bottom: calc(8px + env(safe-area-inset-bottom)); }
html.touch #passFab .k { width: 54px; height: 54px; margin: -27px 0 0 -27px; font-size: 16px; border-width: 2px; }
html.touch #passFab .cd { font-size: 18px; }
#passFab .k { position: absolute; left: 50%; top: 50%; width: 76px; height: 76px; margin: -38px 0 0 -38px; border-radius: 50%; box-sizing: border-box;
  display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; line-height: 1.15; font-size: 22px; color: #fff;
  background: rgba(142,36,170,.9); border: 3px solid #e1bee7; box-shadow: 0 4px 0 rgba(0,0,0,.45);
  transform: translate(var(--kx, 0px), var(--ky, 0px)); transition: transform .12s ease-out; pointer-events: none; }
#passFab.aim { cursor: grabbing; border-color: rgba(255,255,255,.8); background: rgba(255,255,255,.16); }
#passFab.aim .k { transition: none; border-color: #fff; box-shadow: 0 0 18px #ce93d8, 0 4px 0 rgba(0,0,0,.45); }
#passFab.aim.hit .k { background: #ffb300; color: #3e2723; box-shadow: 0 0 22px #ffd54f, 0 4px 0 rgba(0,0,0,.45); }
#passFab.off .k { background: rgba(60,62,80,.85); border-color: #9e9e9e; color: #cfd0d8; }
/* 冷卻中：圓鈕變灰，紫色扇形從 12 點順時針填滿；--p 由 update() 每格設定 0–100 */
#passFab.cool .k { background-color: rgba(60,62,80,.85); background-image: conic-gradient(rgba(142,36,170,.9) calc(var(--p, 0) * 1%), transparent 0); border-color: #9e9e9e; color: #e0e0e6; }
#passFab .cd { display: block; font-size: 24px; line-height: 1.1; }
/* 冷卻結束：閃三下提醒「可以再甩了」 */
@keyframes passReady { 0%, 100% { box-shadow: 0 4px 0 rgba(0,0,0,.45); } 50% { box-shadow: 0 0 26px 10px #ffd54f; } }
#passFab.flash .k { animation: passReady .45s ease-in-out 3; }
/* 瞄準線：全螢幕、不擋點擊 */
#passAim { position: fixed; inset: 0; width: 100%; height: 100%; z-index: 59; pointer-events: none; overflow: visible; }
#passAim .arc { fill: none; stroke: #fff; stroke-width: 5; stroke-linecap: round; stroke-dasharray: 2 12; opacity: .9; filter: drop-shadow(0 2px 2px rgba(0,0,0,.6)); }
#passAim .ring { fill: rgba(255,255,255,.22); stroke: #fff; stroke-width: 3; }
#passAim.hit .arc { stroke: #ffd54f; }
#passAim.hit .ring { fill: rgba(255,213,79,.38); stroke: #ffd54f; stroke-width: 4; }
#passAim.warn .arc { stroke: #ff8a80; }
#passAim.warn .ring { fill: rgba(255,82,82,.3); stroke: #ff5252; }
#passAim text { font: 700 20px "PingFang TC", "Microsoft JhengHei", "Noto Sans TC", sans-serif; fill: #fff; paint-order: stroke fill; stroke: #311b92; stroke-width: 5px; text-anchor: middle; }
html.touch #passAim text { font-size: 16px; }
#passAim.hit text { stroke: #6d4c00; }
#passAim.warn text { stroke: #8b0000; }
/* 電腦版：不能按的小提示，顯示按鍵和冷卻 */
#passKey { position: fixed; z-index: 60; right: 34px; bottom: 96px; padding: 10px 18px; border-radius: 12px; pointer-events: none;
  font: 700 20px "PingFang TC", "Microsoft JhengHei", "Noto Sans TC", sans-serif; color: #fff; background: rgba(40,28,48,.85); border: 2px solid rgba(225,190,231,.85);
  box-shadow: 0 4px 0 rgba(0,0,0,.4); }
#passKey b { display: inline-block; min-width: 30px; margin-right: 8px; padding: 2px 8px; border-radius: 6px; text-align: center; background: #8e24aa;
  border: 2px solid #e1bee7; box-shadow: 0 3px 0 #4a148c; font-size: 22px; }
#passKey small { display: block; margin-top: 2px; font-size: 13px; font-weight: 400; color: #e1bee7; }
#passKey.off { opacity: .55; }
/* 冷卻中：放大、顯示剩幾秒，底下一條進度條（--p 0–100，填滿 = 可以再甩） */
#passKey.cool { opacity: 1; padding: 8px 14px 12px; font-size: 17px; border-color: #9e9e9e; background: rgba(40,42,56,.9); }
#passKey.cool b { background: #616161; }
#passKey .cd { margin-left: 8px; font-size: 24px; color: #ffd54f; vertical-align: -2px; }
#passKey.cool::after { content: ""; position: absolute; left: 8px; right: 8px; bottom: 5px; height: 4px; border-radius: 2px;
  background: linear-gradient(90deg, #ce93d8 calc(var(--p, 0) * 1%), rgba(255,255,255,.2) 0); }
#passKey.flash { animation: passKeyReady .45s ease-in-out 3; }
@keyframes passKeyReady { 50% { box-shadow: 0 0 22px 8px #ffd54f; border-color: #ffd54f; } }
#passKey.aim { border-color: #ffd54f; }
#bounceBtn { left: 50%; bottom: 24%; transform: translateX(-50%); min-width: 190px; padding: 16px 26px; border-radius: 40px; font-size: 26px; text-align: center; color: #fff; cursor: pointer;
  background: rgba(230,81,0,.92); border: 4px solid #ffcc80; box-shadow: 0 6px 0 rgba(0,0,0,.45); }
#bounceBtn small { display: block; font-size: 14px; font-weight: 400; }
#bounceBtn.good { background: #ffd54f; color: #3e2723; border-color: #fff; box-shadow: 0 0 26px #ffd54f, 0 6px 0 rgba(0,0,0,.45); transform: translateX(-50%) scale(1.12); }
#bounceBtn.used { opacity: .5; }
html.touch #bounceBtn {
  min-width:0; min-height:48px; max-width:85vw; box-sizing:border-box;
  padding:3px 10px; line-height:1.15; overflow-wrap:anywhere;
  background:transparent; border:2px solid #ffcc80; border-radius:14px;
  box-shadow:none; text-shadow:-1px -1px 1px #28171c,1px -1px 1px #28171c,-1px 1px 1px #28171c,1px 2px 1px #28171c;
}
html.touch #bounceBtn.good {
  color:#ffd54f; border-color:#ffd54f; box-shadow:0 0 7px #ffd54f;
  transform:translateX(-50%);
}
`;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function createPassUi(game, view) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const mk = (id) => { const e = document.createElement('div'); e.id = id; e.hidden = true; document.body.appendChild(e); return e; };
  const fab = mk('passFab'), bounce = mk('bounceBtn'), keyTip = mk('passKey');
  // 電腦（沒有觸控操作）= 用 G 鍵；touch.js 會在觸控裝置的 <html> 加上 touch
  const desktop = () => !document.documentElement.classList.contains('touch');
  let mouse = null; // 滑鼠游標最後的位置（按 G 瞄準用）
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') mouse = { x: e.clientX, y: e.clientY }; }, { passive: true });
  // 瞄準線（SVG）：拋物線、落點圈圈、目標名字、按鈕上的拖曳把手
  const svg = document.createElementNS(SVGNS, 'svg');
  svg.id = 'passAim';
  svg.style.display = 'none';
  const sv = (tag, cls) => { const e = document.createElementNS(SVGNS, tag); e.setAttribute('class', cls); svg.appendChild(e); return e; };
  const ringEl = sv('polygon', 'ring'), arcEl = sv('polyline', 'arc'), labelEl = sv('text', 'label');
  fab.innerHTML = '<div class="k"></div>';
  const knob = fab.firstChild;
  document.body.appendChild(svg);

  let lastFab = '', lastBounce = '', lastCool = false, lastTip = '', keyTipT = -1;
  let aim = null; // 瞄準中：{ id（pointerId）, ox, oy（按下的位置）, dx, dy（拖了多少）, target（圈圈罩到的同事）, point（落點） }

  // 可以甩的對象：其他玩家（出局、住院中的不算）和 AI 同事。單人、多人都用同一個搖桿
  const seats = () => game.coworkers.filter((c) => c.remote ? !c.remote.out && !c.remote.hosp : !c.leftOffice && c.trip?.kind !== 'leave');
  const nameOf = (c) => c.remote?.name ?? c.name;
  const jobs = () => game.passCandidates();
  // 要甩哪一份：工作列選中的那份（鍵盤 Q 切換）；它被鎖住（甩鍋券丟來的）或不能甩，就自動拿第一份能甩的
  // ——手機沒有「換一份」按鈕，不能卡在一份甩不掉的工作上
  const curTask = () => {
    const c = jobs(), f = game.focusTask();
    return (f && c.includes(f) && !f.locked ? f : c.find((t) => !t.locked) ?? c[0]) ?? null;
  };
  const taskText = (t) => t.mess ? `🔥${TASK_TYPES[t.type].name}` : `${URGENCY[t.urgency].icon}${TASK_TYPES[t.type].icon}${TASK_TYPES[t.type].name}`;
  const usable = () => game.mode === 'play' && !game.over && !view.tutorOpen && seats().length > 0;
  // 這個人現在站在哪（上班中的玩家看他送來的位置，其他情況 = 座位）
  const posOf = (c) => view.coworkerViews[c.id]?.live ?? { x: c.x, y: c.y };

  // 依拖曳量算落點：方向 = 螢幕上拖的方向換到地板上，距離 = 拖多遠
  function solve() {
    const len = Math.hypot(aim.dx, aim.dy);
    aim.target = null;
    aim.point = null;
    const p = game.player;
    if (aim.key) {
      // G 鍵瞄準：落點 = 滑鼠指的地板（太遠就停在最遠距離）；滑鼠沒動過 = 直接瞄最近的人
      let g = mouse ? view.groundAt(mouse.x, mouse.y) : null;
      if (!g) {
        let best = Infinity;
        for (const c of seats()) { const q = posOf(c), d = Math.hypot(q.x - p.x, q.y - p.y); if (d < best) { best = d; g = { x: q.x, y: q.y }; } }
        if (!g) return;
      }
      const d = Math.hypot(g.x - p.x, g.y - p.y) || 1, k = Math.min(1, AIM_RANGE / d);
      aim.point = { x: Math.max(40, Math.min(W - 40, p.x + (g.x - p.x) * k)), y: Math.max(110, Math.min(H - 40, p.y + (g.y - p.y) * k)) };
      let best = AIM_HIT;
      for (const c of seats()) {
        const q = posOf(c), dd = Math.hypot(q.x - aim.point.x, q.y - aim.point.y);
        if (dd <= best) { best = dd; aim.target = c; }
      }
      return;
    }
    if (len < AIM_DEAD) return;
    const ps = view.screenOf(p.x, p.y, 0);
    const g = view.groundAt(ps.x + aim.dx / len * 120, ps.y + aim.dy / len * 120);
    if (!g) return;
    const gl = Math.hypot(g.x - p.x, g.y - p.y) || 1;
    const dist = Math.min(1, (len - AIM_DEAD) / (AIM_DRAG - AIM_DEAD)) * AIM_RANGE;
    // 落點不出辦公室（瞄太遠就停在牆邊）
    aim.point = { x: Math.max(40, Math.min(W - 40, p.x + (g.x - p.x) / gl * dist)), y: Math.max(110, Math.min(H - 40, p.y + (g.y - p.y) / gl * dist)) };
    let best = AIM_HIT;
    for (const c of seats()) {
      const q = posOf(c), d = Math.hypot(q.x - aim.point.x, q.y - aim.point.y);
      if (d <= best) { best = d; aim.target = c; }
    }
  }

  function drawAim() {
    const on = !!aim?.point;
    svg.style.display = aim ? '' : 'none';
    // 圓鈕跟著手指走，最遠到外圈邊；放開（aim = null）彈回中間
    const kl = aim ? Math.hypot(aim.dx, aim.dy) : 0, kr = KNOB_R * (aim?.w || 140) / 140, kk = kl > kr ? kr / kl : 1;
    fab.style.setProperty('--kx', `${aim ? (aim.dx * kk).toFixed(1) : 0}px`);
    fab.style.setProperty('--ky', `${aim ? (aim.dy * kk).toFixed(1) : 0}px`);
    if (!aim) return;
    for (const e of [ringEl, arcEl, labelEl]) e.style.display = on ? '' : 'none';
    if (!on) return;
    const p = game.player, t = aim.target, hit = !!t;
    // 罩到人：圈圈吸到他腳下，看得出來「會中」
    const end = hit ? posOf(t) : aim.point;
    const warn = hit && !!game.bossWillCatchPass;
    svg.setAttribute('class', warn ? 'warn' : hit ? 'hit' : '');
    const ring = [];
    for (let i = 0; i < 28; i++) {
      const a = i / 28 * Math.PI * 2, s = view.screenOf(end.x + Math.cos(a) * AIM_HIT, end.y + Math.sin(a) * AIM_HIT, 0.03);
      ring.push(`${s.x.toFixed(1)},${s.y.toFixed(1)}`);
    }
    ringEl.setAttribute('points', ring.join(' '));
    const dist = Math.hypot(end.x - p.x, end.y - p.y), peak = 1.2 + dist / 260, arc = [];
    for (let i = 0; i <= 22; i++) {
      const k = i / 22, s = view.screenOf(p.x + (end.x - p.x) * k, p.y + (end.y - p.y) * k, 1.6 * (1 - k) + 4 * peak * k * (1 - k));
      arc.push(`${s.x.toFixed(1)},${s.y.toFixed(1)}`);
    }
    arcEl.setAttribute('points', arc.join(' '));
    const ls = view.screenOf(end.x, end.y, 0);
    // 字不要跑出螢幕左右邊
    labelEl.setAttribute('x', Math.max(150, Math.min(innerWidth - 150, ls.x))); labelEl.setAttribute('y', ls.y + 44);
    const job = curTask();
    labelEl.textContent = !hit ? '圈圈裡沒有人' : warn ? `⚠ 老闆在看！甩給 ${nameOf(t)} 會被抓` : `${aim.key ? '放開 G' : '放開'} → 甩給 ${nameOf(t)}${job ? `　${taskText(job)}` : ''}`;
  }

  const stop = (e) => { e.preventDefault(); e.stopPropagation(); };
  function endAim(e, fire) {
    if (!aim || (e && e.pointerId !== aim.id)) return;
    const a = aim;
    aim = null;
    if (!a.key) try { fab.releasePointerCapture(a.id); } catch { /* 已經放開了 */ }
    if (!fire || !usable()) return;
    if (!a.point) return; // 沒拖出去就放開 = 取消
    const t = curTask();
    if (!a.target) { game.emit('hint', { text: '圈圈裡沒有人，沒丟出去' }); return; } // 丟空：不丟、不進冷卻
    game.passTask(a.target, t); // 冷卻、鎖住、老闆在看…照 passTask 的規則（會自己跳提示）
  }
  fab.addEventListener('pointerdown', (e) => {
    stop(e);
    if (!usable() || aim) return;
    const w = game.passBlockReason(curTask(), true);
    if (w) { game.emit('hint', { text: w }); return; }
    // 按下的位置當搖桿中心（按在圓鈕邊邊也不會一按就偏一邊）
    aim = { id: e.pointerId, ox: e.clientX, oy: e.clientY, dx: 0, dy: 0, target: null, point: null, w: fab.offsetWidth }; // w：外圈現在多大（手機比較小），圓鈕移動範圍跟著縮
    try { fab.setPointerCapture(e.pointerId); } catch { /* 合成事件沒有真的指標 */ }
  });
  fab.addEventListener('pointermove', (e) => {
    if (!aim || e.pointerId !== aim.id) return;
    stop(e);
    aim.dx = e.clientX - aim.ox;
    aim.dy = e.clientY - aim.oy;
  });
  fab.addEventListener('pointerup', (e) => { stop(e); endAim(e, true); });
  fab.addEventListener('pointercancel', (e) => endAim(e, false));
  fab.addEventListener('click', stop);
  knob.addEventListener('animationend', () => fab.classList.remove('flash')); // 閃完就收起來
  keyTip.addEventListener('animationend', () => keyTip.classList.remove('flash'));
  bounce.addEventListener('pointerdown', (e) => { stop(e); game.bounceTap = true; });
  for (const t of ['pointerup', 'click']) bounce.addEventListener(t, stop);
  // 鍵盤：瞄準中按 Esc 取消（名單選人拿掉了，E 不再有作用）
  function handleKey(e) {
    if (aim && e.code === 'Escape') { endAim(null, false); e.preventDefault(); return true; }
    // 電腦：按住 G 開始瞄準（放開在下面的 keyup）
    if (e.code === 'KeyG' && desktop() && usable()) {
      if (!e.repeat && !aim) {
        const w = game.passBlockReason(curTask(), true);
        if (w) game.emit('hint', { text: w });
        else aim = { id: 'key', key: true, dx: 0, dy: 0, target: null, point: null };
      }
      e.preventDefault();
      return true;
    }
    return false;
  }
  addEventListener('keyup', (e) => { if (e.code === 'KeyG' && aim?.key) endAim(null, true); });
  addEventListener('blur', () => { if (aim?.key) endAim(null, false); }); // 切到別的視窗：取消，不要卡在瞄準

  function update() {
    const can = usable();
    if (!can && aim) endAim(null, false);
    // ---- 甩鍋鈕 ----
    const pc = desktop();
    fab.hidden = !can || pc;
    // 教學提示開著（遊戲暫停）時也留著，甩鍋教學才圈得到它
    keyTip.hidden = !pc || !(can || (lastTip && view.tutorOpen && game.mode === 'play' && !game.over)); // lastTip：還沒填過字的空框不要露出來
    if (!can && !keyTip.hidden) keyTip.classList.remove('off', 'aim'); // 教學圈著它時要亮著，不要半透明
    // 冷卻剛結束（從有倒數變成 0）：閃一下提醒可以再甩
    const cool = game.passCool > 0;
    if (lastCool && !cool) { fab.classList.add('flash'); keyTip.classList.add('flash'); }
    lastCool = cool;
    if (can) {
      const w = game.passBlockReason(curTask(), true);
      if (aim) solve();
      let html;
      if (cool) {
        // 大字倒數 ＋ 進度（已過的冷卻比例，填滿 = 可以甩了）
        fab.style.setProperty('--p', Math.max(0, Math.min(100, (1 - game.passCool / TUNE.remotePassCool) * 100)).toFixed(1));
        html = `<span class="cd">${Math.ceil(game.passCool)}</span>`;
      } else if (aim) html = aim.target ? '放開！' : '瞄準';
      else html = '甩鍋';
      if (html !== lastFab) knob.innerHTML = lastFab = html;
      fab.title = w || game.passWarning || '按住往外拖瞄準，放開甩出去';
      fab.classList.toggle('cool', cool);
      fab.classList.toggle('off', !!w && !aim);
      fab.classList.toggle('aim', !!aim);
      fab.classList.toggle('hit', !!aim?.target);
      if (pc) {
        // 貼在「工作」鈕正上方（工作鈕在舞台裡、會跟著縮放），每半秒左右對一次位置，不要每格量版面
        if (!(keyTipT = (keyTipT + 1) % 30)) {
          const b = document.querySelector('#gameActions button')?.getBoundingClientRect();
          if (b?.width) { keyTip.style.right = `${Math.round(innerWidth - b.right)}px`; keyTip.style.bottom = `${Math.round(innerHeight - b.top + 10)}px`; }
        }
        const tip = cool ? `<b>G</b>甩鍋冷卻<span class="cd">${Math.ceil(game.passCool)}s</span>` : aim ? (aim.target ? '<b>G</b>放開甩出去' : '<b>G</b>用滑鼠瞄準') : '<b>G</b>按住甩鍋<small>滑鼠指向同事，放開 G 甩出去</small>';
        if (tip !== lastTip) keyTip.innerHTML = lastTip = tip;
        keyTip.classList.toggle('cool', cool);
        if (cool) keyTip.style.setProperty('--p', Math.max(0, Math.min(100, (1 - game.passCool / TUNE.remotePassCool) * 100)).toFixed(1));
        keyTip.classList.toggle('off', !cool && !!w && !aim);
        keyTip.classList.toggle('aim', !!aim);
      }
    }
    drawAim();
    // ---- 彈回鈕 ----
    const inc = game.mode === 'play' && !view.tutorOpen ? game.incoming?.[0] : null;
    bounce.hidden = !inc;
    if (inc) {
      const f = inc.t / TUNE.bounceWindow;
      const good = Math.abs(f - TUNE.bounceAt) <= TUNE.bounceTol;
      const hint = desktop() ? '甩過來了，圈圈對齊再按' : '來件・對圈再按';
      const html = good ? `↩ 現在！彈回去<small>彈回給 ${esc(inc.fromName)}</small>` : `↩ 彈回<small>${esc(inc.fromName)} ${hint}</small>`;
      if (html !== lastBounce) bounce.innerHTML = lastBounce = html;
      bounce.classList.toggle('good', good);
      bounce.classList.toggle('used', !!inc.tried);
    }
  }
  return { update, handleKey, get aiming() { return !!aim; }, get open() { return false; } };
}
