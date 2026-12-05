// 多人甩鍋的按鈕（kayo）：
//   1. 右邊的「🎯 甩鍋」鈕 → 跳出名單，點要甩給哪個玩家（不用走到他的位子）
//   2. 別人甩過來時，畫面中間跳出「↩ 彈回」鈕（圈圈對齊時按才彈得回去）
// 都掛在 body 上（固定在螢幕、不跟舞台縮放），這樣手機上夠大，也不會被左半邊的搖桿區蓋住。
// const passUi = createPassUi(game, view);  每格呼叫 passUi.update()
import { TASK_TYPES, TUNE, URGENCY } from './game3d.js';

const CSS = `
#passFab, #passPick, #bounceBtn { position: fixed; z-index: 60; font-family: "PingFang TC", "Microsoft JhengHei", "Noto Sans TC", sans-serif; font-weight: 700;
  -webkit-user-select: none; user-select: none; touch-action: none; }
#passFab { right: 20px; top: 56%; padding: 10px 18px; border-radius: 14px; font-size: 20px; color: #fff; cursor: pointer;
  background: rgba(142,36,170,.9); border: 3px solid #e1bee7; box-shadow: 0 4px 0 rgba(0,0,0,.45); }
#passFab small { display: block; font-size: 12px; font-weight: 400; opacity: .85; }
#passFab.off { background: rgba(60,62,80,.85); border-color: #9e9e9e; color: #cfd0d8; }
/* 冷卻中：變灰，紫色進度從左到右（觸控圓鈕改成從 12 點順時針的扇形）；--p 由 update() 每格設定 0–100 */
#passFab.cool { background-color: rgba(60,62,80,.85); background-image: linear-gradient(90deg, rgba(142,36,170,.9) calc(var(--p, 0) * 1%), transparent 0); border-color: #9e9e9e; color: #e0e0e6; }
#passFab .cd { display: block; font-size: 30px; line-height: 1.1; }
html.touch #passFab { top: auto; right: calc(240px + env(safe-area-inset-right)); bottom: calc(26px + env(safe-area-inset-bottom)); width: 76px; height: 76px; padding: 0;
  border-radius: 50%; font-size: 18px; display: flex; align-items: center; justify-content: center; text-align: center; line-height: 1.15; }
html.touch #passFab small { display: none; }
html.touch #passFab.cool { background-image: conic-gradient(rgba(142,36,170,.9) calc(var(--p, 0) * 1%), transparent 0); }
html.touch #passFab .cd { font-size: 24px; }
/* 冷卻結束：閃三下提醒「可以再甩了」 */
@keyframes passReady { 0%, 100% { box-shadow: 0 4px 0 rgba(0,0,0,.45); } 50% { box-shadow: 0 0 26px 10px #ffd54f; } }
#passFab.flash { animation: passReady .45s ease-in-out 3; }
#passPick { left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(430px, 88vw); max-height: 92vh; overflow: auto; padding: 14px 16px; border-radius: 16px;
  background: rgba(20,22,34,.96); border: 3px solid #ce93d8; color: #fff; box-shadow: 0 12px 40px rgba(0,0,0,.6); }
#passPick .pp-title { font-size: 20px; text-align: center; }
#passPick .pp-task { margin: 8px 0; padding: 8px 10px; border-radius: 10px; background: #2a2d42; font-size: 18px; display: flex; align-items: center; gap: 8px; }
#passPick .pp-task span { flex: 1; }
#passPick .pp-why { margin: 6px 0; padding: 6px 10px; border-radius: 8px; background: #5d1f1f; color: #ffcdd2; font-size: 16px; text-align: center; }
#passPick button { font: inherit; color: #fff; cursor: pointer; border-radius: 12px; border: 2px solid #5c6080; background: #33374f; padding: 6px 12px; font-size: 16px; }
#passPick button.pp-who { display: flex; width: 100%; margin-top: 8px; padding: 12px 14px; font-size: 20px; align-items: center; gap: 10px; text-align: left;
  background: #6a1b9a; border-color: #e1bee7; }
#passPick button.pp-who b { flex: 1; font-weight: 700; }
#passPick button.pp-who small { font-size: 15px; font-weight: 400; padding: 2px 8px; border-radius: 8px; background: #2e7d32; }
#passPick button.pp-who small.mid { background: #f9a825; color: #3e2723; }
#passPick button.pp-who small.hot { background: #c62828; }
#passPick button.pp-who kbd { font: inherit; font-size: 13px; opacity: .7; }
#passPick button:disabled { opacity: .45; cursor: default; }
#passPick .pp-close { display: block; margin: 12px auto 0; }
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
  const fab = mk('passFab'), pick = mk('passPick'), bounce = mk('bounceBtn');
  let open = false, taskId = null, lastHtml = '', lastFab = '', lastBounce = '', lastCool = false;

  const seats = () => game.coworkers.filter((c) => c.remote && !c.remote.out && !c.remote.hosp); // 出局、住院中的不列
  const jobs = () => game.candidatesAt('coworker');
  const curTask = () => { const c = jobs(); return c.find((t) => t.id === taskId) ?? c[0] ?? null; };
  // 現在不能甩的原因（null = 可以甩）
  const why = (t) => !t ? '手上沒有工作可以甩'
    : t.locked ? '🔒 這份是甩鍋券丟來的，甩不掉（換一份試試）'
    : game.passCool > 0 ? `⏳ 甩太快了，${Math.ceil(game.passCool)} 秒後才能再甩`
    : game.boss.state !== 'inside' && !(game.buff.pass > 0) ? '⚠ 老闆在外面看！等老闆回辦公室再甩' : null;
  const taskText = (t) => t.mess ? `🔥 爛攤子・${TASK_TYPES[t.type].name}` : `${URGENCY[t.urgency].icon}${TASK_TYPES[t.type].icon} ${TASK_TYPES[t.type].name}`;
  const usable = () => game.mode === 'play' && !game.over && !view.tutorOpen && seats().length > 0;

  function passTo(i) {
    const c = seats()[i], t = curTask();
    if (!c || why(t)) return;
    game.passTask(c, t);
    open = false;
  }
  function cycle() {
    const c = jobs();
    if (c.length < 2) return;
    taskId = c[(c.indexOf(curTask()) + 1) % c.length].id;
  }

  const stop = (e) => { e.preventDefault(); e.stopPropagation(); };
  fab.addEventListener('pointerdown', (e) => { stop(e); if (usable()) open = !open; });
  fab.addEventListener('animationend', () => fab.classList.remove('flash')); // 閃完就收起來
  pick.addEventListener('pointerdown', (e) => {
    stop(e);
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    if (b.dataset.who != null) passTo(+b.dataset.who);
    else if (b.dataset.act === 'cycle') cycle();
    else if (b.dataset.act === 'close') open = false;
  });
  bounce.addEventListener('pointerdown', (e) => { stop(e); game.bounceTap = true; });
  for (const el of [fab, pick, bounce]) for (const t of ['pointerup', 'click']) el.addEventListener(t, stop);
  // 鍵盤：E 開關名單，1–3 選人，Esc 關
  window.addEventListener('keydown', (e) => {
    if (e.repeat || !usable()) return;
    if (e.code === 'KeyE') { open = !open; e.preventDefault(); }
    else if (open && e.code === 'Escape') open = false;
    else if (open && e.code === 'Tab') { cycle(); e.preventDefault(); }
    else if (open && /^Digit[1-3]$/.test(e.code)) passTo(+e.code.slice(5) - 1);
  });

  function update() {
    const can = usable();
    if (!can) open = false;
    // ---- 甩鍋鈕 ----
    fab.hidden = !can;
    // 冷卻剛結束（從有倒數變成 0）：閃一下提醒可以再甩
    const cool = game.passCool > 0;
    if (lastCool && !cool) fab.classList.add('flash');
    lastCool = cool;
    if (can) {
      const t = curTask(), w = why(t);
      let html;
      if (cool) {
        // 大字倒數 ＋ 進度（已過的冷卻比例，填滿 = 可以甩了）
        fab.style.setProperty('--p', Math.max(0, Math.min(100, (1 - game.passCool / TUNE.remotePassCool) * 100)).toFixed(1));
        html = `<span class="cd">⏳ ${Math.ceil(game.passCool)}</span><small>甩鍋冷卻中</small>`;
      } else html = `🎯 甩鍋<small>${w ? esc(w.replace(/（.*）/, '')) : '點我選要甩給誰（E）'}</small>`;
      if (html !== lastFab) fab.innerHTML = lastFab = html;
      fab.classList.toggle('cool', cool);
      fab.classList.toggle('off', !!w);
    }
    // ---- 名單 ----
    pick.hidden = !open;
    if (open) {
      const t = curTask(), w = why(t), n = jobs().length;
      const rows = seats().map((c, i) => {
        const st = view.net?.status[c.remote.id];
        const load = st?.tasks ?? 0;
        const cls = load >= TUNE.tooMuchAt ? 'hot' : load >= 3 ? 'mid' : '';
        return `<button class="pp-who" data-who="${i}"${w ? ' disabled' : ''}>${c.remote.bot ? '🤖' : '🎮'}<b>${esc(c.remote.name)}</b>`
          + `<small class="${cls}">📄 ${load} 份${st ? `｜壓力 ${Math.round(st.stress / st.stressMax * 100)}%` : ''}</small><kbd>${i + 1}</kbd></button>`;
      }).join('');
      const html = `<div class="pp-title">🎯 要把這份甩給誰？</div>`
        + (t ? `<div class="pp-task"><span>${taskText(t)}　剩 ${Math.max(0, t.mess ? t.messLeft ?? t.timeLeft : t.timeLeft).toFixed(0)} 秒</span>`
          + `<button data-act="cycle"${n < 2 ? ' disabled' : ''}>換一份（${n}）</button></div>` : '')
        + (w ? `<div class="pp-why">${esc(w)}</div>` : '')
        + rows + '<button class="pp-close" data-act="close">取消</button>';
      if (html !== lastHtml) pick.innerHTML = lastHtml = html;
    } else lastHtml = '';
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
  return { update, get open() { return open; } };
}
