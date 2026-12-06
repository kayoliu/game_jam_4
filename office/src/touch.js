// 手機觸控操作：左半邊浮動虛擬搖桿 + 右下角按鈕。只在觸控裝置出現，2D / 3D 共用。
//
// const touch = createTouchControls({ buttons, isPlaying, canTap, onTap });
// 每幀 touch.poll() → { dx, dy, held, pressed }（held / pressed 是按鈕 key 的 Set）
// 不在遊戲中（上班前、輸了）時控制項會藏起來，canTap() 為真時點一下畫面就呼叫 onTap()。

const CSS = `
html.touch, html.touch body { overscroll-behavior: none; touch-action: manipulation;
  -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; }
#touch { position: fixed; inset: 0; z-index: 50; pointer-events: none;
  font-family: "PingFang TC", "Microsoft JhengHei", "Noto Sans TC", sans-serif; font-weight: 700; }
 #touch .zone { position: absolute; left: 0; top: var(--touch-zone-top, 0px); bottom: 0; width: 50%; touch-action: none; display: none; }
#touch.playing .zone { pointer-events: auto; display: block; }
#touch .base { position: absolute; width: 128px; height: 128px; margin: -64px 0 0 -64px; border-radius: 50%;
  background: rgba(255,255,255,.12); border: 3px solid rgba(255,255,255,.45); display: none; }
#touch .knob { position: absolute; left: 50%; top: 50%; width: 58px; height: 58px; margin: -29px 0 0 -29px; border-radius: 50%;
  background: rgba(255,255,255,.55); border: 3px solid rgba(0,0,0,.35); }
#touch .base.run { border-color: rgba(255,235,59,.85); }
#touch .base.run .knob { background: rgba(255,235,59,.8); }
#touch .zone.idle::after { content: '拖曳移動'; position: absolute; left: calc(24px + env(safe-area-inset-left)); bottom: calc(28px + env(safe-area-inset-bottom));
  width: 110px; height: 110px; line-height: 110px; text-align: center; border-radius: 50%; color: rgba(255,255,255,.55);
  font-size: 16px; border: 3px dashed rgba(255,255,255,.3); }
#touch .btn { position: absolute; display: none; align-items: center; justify-content: center; border-radius: 50%;
  touch-action: none; color: #fff; font-size: 17px; text-shadow: 0 2px 0 rgba(0,0,0,.6);
  background: rgba(30,34,48,.6); border: 3px solid rgba(255,255,255,.55); box-sizing: border-box; }
#touch.playing .btn { display: flex; pointer-events: auto; }
#touch .btn.big { font-size: 24px; background: rgba(67,160,71,.7); }
#touch .btn.big[data-mode=pass] { background: rgba(142,36,170,.8); }
#touch .btn.big[data-mode=bounce] { background: rgba(255,179,0,.85); color: #222; text-shadow: none; }
#touch .btn.on { transform: scale(.92); background: rgba(255,235,59,.75); color: #222; text-shadow: none; }
#touch .hint { position: absolute; left: 50%; top: calc(44px + env(safe-area-inset-top)); transform: translateX(-50%); padding: 8px 18px; border-radius: 20px;
  background: rgba(0,0,0,.6); color: #ffeb3b; font-size: 18px; white-space: nowrap; display: none; }
#touch.tap .hint { display: block; }
#touch .rotate { position: absolute; inset: 0; display: none; align-items: center; justify-content: center; text-align: center;
  background: #0b0c12; color: #fff; font-size: 22px; line-height: 1.8; pointer-events: auto; z-index: 5; }
@media (orientation: portrait) { #touch .rotate { display: flex; } }
`;

// 右下角按鈕的位置（距離右邊、下面幾 px），第一個是大按鈕
// 觸控本來就會黏在按下的元素上；capture 只是保險，失敗也沒關係
const capture = (el, id) => { try { el.setPointerCapture(id); } catch { /* 沒有這個 pointer */ } };

const SLOTS = [
  { r: 26, b: 26, s: 112 },
  { r: 156, b: 26, s: 72 },
  { r: 36, b: 156, s: 72 },
  { r: 146, b: 126, s: 64 },
];

export function createTouchControls({ buttons, isPlaying, canTap = () => false, onTap = () => {} }) {
  const isTouch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
  if (!isTouch) return { enabled: false, setLabel: () => {}, poll: () => ({
    dx: 0, dy: 0, run: false, held: new Set(), pressed: new Set(), pressCount: new Map(), released: new Set(),
  }) };

  document.documentElement.classList.add('touch');
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  const root = document.createElement('div');
  root.id = 'touch';
  root.innerHTML = '<div class="zone idle"><div class="base"><div class="knob"></div></div></div>'
    + '<div class="hint">點一下畫面繼續</div>'
    + '<div class="rotate">📱↻<br>請把手機橫過來玩</div>';
  document.body.appendChild(root);
  root.addEventListener('contextmenu', (e) => e.preventDefault());

  const zone = root.querySelector('.zone');
  const base = root.querySelector('.base');
  const knob = root.querySelector('.knob');

  // ---------- 搖桿：手指按下的位置就是中心，拖太遠時中心跟著走 ----------
  // 推到底（超過 RUN_AT）= 跑步，圓鈕變黃；輕推 = 走路。「跑」按鈕拿掉了
  const R = 56, DEAD = 0.2, RUN_AT = 0.92;
  let joyId = null, ox = 0, oy = 0, dx = 0, dy = 0, run = false;
  function moveJoy(e) {
    let vx = e.clientX - ox, vy = e.clientY - oy;
    const d = Math.hypot(vx, vy);
    if (d > R) {
      ox += vx * (1 - R / d); oy += vy * (1 - R / d);
      vx *= R / d; vy *= R / d;
      base.style.left = `${ox}px`; base.style.top = `${oy}px`;
    }
    knob.style.transform = `translate(${vx}px, ${vy}px)`;
    const m = Math.min(d, R) / R;
    dx = m > DEAD ? vx / R : 0;
    dy = m > DEAD ? vy / R : 0;
    run = m >= RUN_AT;
    base.classList.toggle('run', run);
  }
  function endJoy() {
    joyId = null; dx = 0; dy = 0; run = false;
    base.classList.remove('run');
    base.style.display = 'none';
    knob.style.transform = '';
  }
  zone.addEventListener('pointerdown', (e) => {
    if (joyId !== null) return;
    e.preventDefault();
    joyId = e.pointerId;
    capture(zone, e.pointerId);
    zone.classList.remove('idle');
    ox = e.clientX; oy = e.clientY;
    base.style.left = `${ox}px`; base.style.top = `${oy}px`;
    base.style.display = 'block';
    moveJoy(e);
  });
  zone.addEventListener('pointermove', (e) => { if (e.pointerId === joyId) moveJoy(e); });
  for (const t of ['pointerup', 'pointercancel']) zone.addEventListener(t, (e) => { if (e.pointerId === joyId) endJoy(); });

  // ---------- 按鈕 ----------
  const held = new Set();
  let pressed = new Set();
  let pressCount = new Map();
  let released = new Set();
  const btnEls = buttons.map((b, i) => {
    const el = document.createElement('div');
    const slot = SLOTS[b.slot ?? i]; // slot：指定用哪個位置（沒給就照順序）
    el.className = `btn${i === 0 ? ' big' : ''}`;
    el.textContent = b.label;
    Object.assign(el.style, {
      right: `calc(${slot.r}px + env(safe-area-inset-right))`, bottom: `calc(${slot.b}px + env(safe-area-inset-bottom))`,
      width: `${slot.s}px`, height: `${slot.s}px`,
    });
    const ids = new Set();
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      capture(el, e.pointerId);
      if (!ids.size) {
        held.add(b.key);
        pressed.add(b.key);
        pressCount.set(b.key, (pressCount.get(b.key) ?? 0) + 1);
        navigator.vibrate?.(8);
      }
      ids.add(e.pointerId);
      el.classList.add('on');
    });
    const up = (e) => {
      if (!ids.delete(e.pointerId) || ids.size) return;
      held.delete(b.key);
      if (e.type === 'pointerup') released.add(b.key);
      el.classList.remove('on');
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('lostpointercapture', up);
    el._release = () => { ids.clear(); held.delete(b.key); el.classList.remove('on'); };
    root.appendChild(el);
    return el;
  });

  // ---------- 不在遊戲中：點畫面 = 空白鍵（按下時就要是可點的狀態，避免選完升級那一下直接開工） ----------
  let tapArmed = false;
  addEventListener('pointerdown', () => {
    tapArmed = !isPlaying() && canTap();
  }, true);
  addEventListener('pointerup', () => {
    if (tapArmed && !isPlaying() && canTap()) onTap();
    tapArmed = false;
  });

  let wasPlaying = false;
  function poll() {
    const playing = isPlaying();
    if (playing !== wasPlaying) {
      root.classList.toggle('playing', playing);
      if (!playing) {
        endJoy();
        btnEls.forEach((el) => el._release());
        pressed.clear();
        pressCount.clear();
        released.clear();
      }
      wasPlaying = playing;
    }
    root.classList.toggle('tap', !playing && canTap());
    const out = { dx, dy, run, held: new Set(held), pressed, pressCount, released };
    pressed = new Set();
    pressCount = new Map();
    released = new Set();
    return out;
  }

  // 換按鈕上的字（例如站在同事旁邊時「工作」→「甩鍋」）
  const setLabel = (key, text, mode = '') => {
    const el = btnEls[buttons.findIndex((b) => b.key === key)];
    if (!el) return;
    if (el.textContent !== text) el.textContent = text;
    if (el.dataset.mode !== mode) el.dataset.mode = mode;
  };
  return { enabled: true, poll, setLabel };
}
