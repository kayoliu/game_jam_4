// 多人甩鍋的按鈕（kayo）：
//   1. 「🎯 甩鍋」鈕：按住往外拖 = 瞄準。角色身上拉出一條拋物線、地上出現落點圈圈，
//      圈圈罩到其他玩家（看他的人現在站哪，不是座位）就亮起來；放開 = 甩給他。
//      圈圈裡沒人時放開不會丟出去、也不進冷卻。拖得越遠丟得越遠，拖回按鈕上放開 = 取消。
//   2. 別人甩過來時，畫面中間跳出「↩ 彈回」鈕（圈圈對齊時按才彈得回去）
// 都掛在 body 上（固定在螢幕、不跟舞台縮放），這樣手機上夠大，也不會被左半邊的搖桿區蓋住。
// const passUi = createPassUi(game, view);  每格呼叫 passUi.update()
import { TASK_TYPES, TUNE, URGENCY, W, H } from './game3d.js';

const AIM_DEAD = 14;    // 拖不到這麼遠（螢幕像素）= 還沒開始瞄準，放開算取消
const AIM_DRAG = 110;   // 拖這麼遠 = 丟到最遠
const AIM_RANGE = 1000; // 最遠丟多遠（遊戲座標；辦公室寬約 1300）
const AIM_HIT = 80;     // 落點圈圈的半徑：人在圈圈裡就算中
const SVGNS = 'http://www.w3.org/2000/svg';

const CSS = `
#passFab, #bounceBtn { position: fixed; z-index: 60; font-family: "PingFang TC", "Microsoft JhengHei", "Noto Sans TC", sans-serif; font-weight: 700;
  -webkit-user-select: none; user-select: none; touch-action: none; }
#passFab { right: 20px; top: 56%; padding: 10px 18px; border-radius: 14px; font-size: 20px; color: #fff; cursor: grab;
  background: rgba(142,36,170,.9); border: 3px solid #e1bee7; box-shadow: 0 4px 0 rgba(0,0,0,.45); }
#passFab small { display: block; font-size: 12px; font-weight: 400; opacity: .85; }
#passFab.off { background: rgba(60,62,80,.85); border-color: #9e9e9e; color: #cfd0d8; }
#passFab.aim { cursor: grabbing; border-color: #fff; box-shadow: 0 0 18px #ce93d8, 0 4px 0 rgba(0,0,0,.45); }
#passFab.aim.hit { background: #ffb300; color: #3e2723; border-color: #fff; box-shadow: 0 0 22px #ffd54f, 0 4px 0 rgba(0,0,0,.45); }
/* 冷卻中：變灰，紫色進度從左到右（觸控圓鈕改成從 12 點順時針的扇形）；--p 由 update() 每格設定 0–100 */
#passFab.cool { background-color: rgba(60,62,80,.85); background-image: linear-gradient(90deg, rgba(142,36,170,.9) calc(var(--p, 0) * 1%), transparent 0); border-color: #9e9e9e; color: #e0e0e6; }
#passFab .cd { display: block; font-size: 30px; line-height: 1.1; }
html.touch #passFab:not([hidden]) { top: auto; right: calc(240px + env(safe-area-inset-right)); bottom: calc(26px + env(safe-area-inset-bottom)); width: 76px; height: 76px; padding: 0;
  border-radius: 50%; font-size: 18px; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; line-height: 1.15; }
html.touch #passFab small { display: none; }
html.touch #passFab.cool { background-image: conic-gradient(rgba(142,36,170,.9) calc(var(--p, 0) * 1%), transparent 0); }
html.touch #passFab .cd { font-size: 24px; }
/* 冷卻結束：閃三下提醒「可以再甩了」 */
@keyframes passReady { 0%, 100% { box-shadow: 0 4px 0 rgba(0,0,0,.45); } 50% { box-shadow: 0 0 26px 10px #ffd54f; } }
#passFab.flash { animation: passReady .45s ease-in-out 3; }
/* 瞄準線：全螢幕、不擋點擊 */
#passAim { position: fixed; inset: 0; width: 100%; height: 100%; z-index: 59; pointer-events: none; overflow: visible; }
#passAim .arc { fill: none; stroke: #fff; stroke-width: 5; stroke-linecap: round; stroke-dasharray: 2 12; opacity: .9; filter: drop-shadow(0 2px 2px rgba(0,0,0,.6)); }
#passAim .ring { fill: rgba(255,255,255,.22); stroke: #fff; stroke-width: 3; }
#passAim.hit .arc { stroke: #ffd54f; }
#passAim.hit .ring { fill: rgba(255,213,79,.38); stroke: #ffd54f; stroke-width: 4; }
#passAim.warn .arc { stroke: #ff8a80; }
#passAim.warn .ring { fill: rgba(255,82,82,.3); stroke: #ff5252; }
#passAim .knob { fill: rgba(255,255,255,.9); stroke: #6a1b9a; stroke-width: 3; }
#passAim .stick { stroke: rgba(255,255,255,.55); stroke-width: 4; stroke-linecap: round; }
#passAim text { font: 700 20px "PingFang TC", "Microsoft JhengHei", "Noto Sans TC", sans-serif; fill: #fff; paint-order: stroke fill; stroke: #311b92; stroke-width: 5px; text-anchor: middle; }
html.touch #passAim text { font-size: 16px; }
#passAim.hit text { stroke: #6d4c00; }
#passAim.warn text { stroke: #8b0000; }
#bounceBtn { left: 50%; bottom: 24%; transform: translateX(-50%); min-width: 190px; padding: 16px 26px; border-radius: 40px; font-size: 26px; text-align: center; color: #fff; cursor: pointer;
  background: rgba(230,81,0,.92); border: 4px solid #ffcc80; box-shadow: 0 6px 0 rgba(0,0,0,.45); }
#bounceBtn small { display: block; font-size: 14px; font-weight: 400; }
#bounceBtn.good { background: #ffd54f; color: #3e2723; border-color: #fff; box-shadow: 0 0 26px #ffd54f, 0 6px 0 rgba(0,0,0,.45); transform: translateX(-50%) scale(1.12); }
#bounceBtn.used { opacity: .5; }
`;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function createPassUi(game, view) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const mk = (id) => { const e = document.createElement('div'); e.id = id; e.hidden = true; document.body.appendChild(e); return e; };
  const fab = mk('passFab'), bounce = mk('bounceBtn');
  // 瞄準線（SVG）：拋物線、落點圈圈、目標名字、按鈕上的拖曳把手
  const svg = document.createElementNS(SVGNS, 'svg');
  svg.id = 'passAim';
  svg.style.display = 'none';
  const sv = (tag, cls) => { const e = document.createElementNS(SVGNS, tag); e.setAttribute('class', cls); svg.appendChild(e); return e; };
  const stickEl = sv('line', 'stick'), ringEl = sv('polygon', 'ring'), arcEl = sv('polyline', 'arc'), labelEl = sv('text', 'label'), knobEl = sv('circle', 'knob');
  knobEl.setAttribute('r', 16);
  document.body.appendChild(svg);

  let lastFab = '', lastBounce = '', lastCool = false;
  let aim = null; // 瞄準中：{ id（pointerId）, ox, oy（按下的位置）, dx, dy（拖了多少）, target（圈圈罩到的同事）, point（落點） }

  // 可以甩的對象：其他玩家（出局、住院中的不算）
  const seats = () => game.coworkers.filter((c) => c.remote && !c.remote.out && !c.remote.hosp);
  const jobs = () => game.candidatesAt('coworker');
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
    if (len < AIM_DEAD) return;
    const p = game.player;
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
    if (!aim) return;
    // 按鈕上的把手
    const kx = aim.ox + aim.dx, ky = aim.oy + aim.dy;
    stickEl.setAttribute('x1', aim.ox); stickEl.setAttribute('y1', aim.oy); stickEl.setAttribute('x2', kx); stickEl.setAttribute('y2', ky);
    knobEl.setAttribute('cx', kx); knobEl.setAttribute('cy', ky);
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
    labelEl.textContent = !hit ? '圈圈裡沒有人' : warn ? `⚠ 老闆在看！甩給 ${t.remote.name} 會被抓` : `放開 → 甩給 ${t.remote.name}${job ? `　${taskText(job)}` : ''}`;
  }

  const stop = (e) => { e.preventDefault(); e.stopPropagation(); };
  function endAim(e, fire) {
    if (!aim || (e && e.pointerId !== aim.id)) return;
    const a = aim;
    aim = null;
    try { fab.releasePointerCapture(a.id); } catch { /* 已經放開了 */ }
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
    const r = fab.getBoundingClientRect();
    aim = { id: e.pointerId, ox: r.left + r.width / 2, oy: r.top + r.height / 2, dx: 0, dy: 0, target: null, point: null };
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
  fab.addEventListener('animationend', () => fab.classList.remove('flash')); // 閃完就收起來
  bounce.addEventListener('pointerdown', (e) => { stop(e); game.bounceTap = true; });
  for (const t of ['pointerup', 'click']) bounce.addEventListener(t, stop);
  // 鍵盤：瞄準中按 Esc 取消（名單選人拿掉了，E 不再有作用）
  function handleKey(e) {
    if (aim && e.code === 'Escape') { endAim(null, false); e.preventDefault(); return true; }
    return false;
  }

  function update() {
    const can = usable();
    if (!can && aim) endAim(null, false);
    // ---- 甩鍋鈕 ----
    fab.hidden = !can;
    // 冷卻剛結束（從有倒數變成 0）：閃一下提醒可以再甩
    const cool = game.passCool > 0;
    if (lastCool && !cool) fab.classList.add('flash');
    lastCool = cool;
    if (can) {
      const w = game.passBlockReason(curTask(), true);
      if (aim) solve();
      let html;
      if (cool) {
        // 大字倒數 ＋ 進度（已過的冷卻比例，填滿 = 可以甩了）
        fab.style.setProperty('--p', Math.max(0, Math.min(100, (1 - game.passCool / TUNE.remotePassCool) * 100)).toFixed(1));
        html = `<span class="cd">⏳ ${Math.ceil(game.passCool)}</span><small>甩鍋冷卻中</small>`;
      } else if (aim) html = `🎯 ${aim.target ? '放開！' : '瞄準'}<small>${aim.target ? `甩給 ${esc(aim.target.remote.name)}` : aim.point ? '把圈圈拖到人身上' : '往外拖'}</small>`;
      else html = `🎯 甩鍋<small>${esc(w || game.passWarning || '按住拖曳瞄準，放開甩出去')}</small>`;
      if (html !== lastFab) fab.innerHTML = lastFab = html;
      fab.classList.toggle('cool', cool);
      fab.classList.toggle('off', !!w && !aim);
      fab.classList.toggle('aim', !!aim);
      fab.classList.toggle('hit', !!aim?.target);
    }
    drawAim();
    // ---- 彈回鈕 ----
    const inc = game.mode === 'play' && !view.tutorOpen ? game.incoming?.[0] : null;
    bounce.hidden = !inc;
    if (inc) {
      const f = inc.t / TUNE.bounceWindow;
      const good = Math.abs(f - TUNE.bounceAt) <= TUNE.bounceTol;
      const html = good ? `↩ 現在！彈回去<small>彈回給 ${esc(inc.fromName)}</small>` : `↩ 彈回<small>${esc(inc.fromName)} 甩過來了，圈圈對齊再按</small>`;
      if (html !== lastBounce) bounce.innerHTML = lastBounce = html;
      bounce.classList.toggle('good', good);
      bounce.classList.toggle('used', !!inc.tried);
    }
  }
  return { update, handleKey, get aiming() { return !!aim; }, get open() { return false; } };
}
