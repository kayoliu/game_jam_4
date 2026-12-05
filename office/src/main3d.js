// 3D 版入口：規則在 game3d.js（2D 版仍用 game.js），畫面是 View3D，F1 開調參面板。
import { Game, COWORKERS } from './game3d.js';
import { View3D } from './view3d.js';
import { unlockAudio } from './sfx.js';
import { createTouchControls } from './touch.js';
import { netFromUrl } from './net.js';
import { createMenu } from './menu.js';
import { createGameSkin } from './ui-skin.js';

// 手機：連點 / 雙指不要放大頁面（iOS Safari 不理 viewport 的 user-scalable=no，要自己擋）
// 只擋瀏覽器預設的縮放；遊戲用的是 pointer 事件，不受影響
for (const t of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(t, (e) => e.preventDefault(), { passive: false });
let lastTouchEnd = 0;
document.addEventListener('touchend', (e) => {
  const now = performance.now();
  if (now - lastTouchEnd < 350 && !e.target.closest?.('input')) e.preventDefault(); // 第二下太快 = 雙擊放大
  lastTouchEnd = now;
}, { passive: false });
document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });

// 手機第一次點畫面就切全螢幕、鎖橫向（Android Chrome 支援；iPhone 不支援，要用「加入主畫面」）
if (matchMedia('(pointer: coarse)').matches && document.documentElement.requestFullscreen) {
  addEventListener('pointerup', function goFull() {
    removeEventListener('pointerup', goFull);
    document.documentElement.requestFullscreen({ navigationUI: 'hide' })
      .then(() => screen.orientation?.lock?.('landscape'))
      .catch(() => {});
  });
}

const game = new Game();
const params = new URLSearchParams(location.search);
const crewPreview = params.get('preview') === 'crew' && !params.has('room') && !params.has('multi');
if (crewPreview) {
  game.coworkers = [
    ['admin', '行政', 575], ['it', 'IT', 710],
    ['project', '專案', 845], ['rookie', '菜鳥', 980],
  ].map(([id, name, x]) => ({
    id, name, x, y: 385, r: 45, grudge: 0, cool: 0, shirt: 0x728396, hair: 0x33261e,
    restHeading: 0,
    // _rig.glb = 用 Blender 綁上主角 Mixamo 骨架的版本，主角的動畫檔可以直接共用
    modelSpec: {
      file: `coworkers/${id}_rig.glb`,
      anims: { idle: 'Idle', run: 'Run' },
      animFiles: { walk: 'anims/walking.fbx', work: 'anims/piano_playing.fbx', phone: 'anims/phone_call.fbx' },
    },
  }));
  Object.assign(game.player, { x: 775, y: 495 });
  Object.assign(game.boss, { x: 975, y: 285, state: 'drop' });
  game.stage = 'play';
  document.documentElement.classList.add('crew-preview');
}
// 預覽用：同事輪流「往前走一段 → 停下來工作 → 走回來 → 講電話」，看得到每個動畫
function updateCrewPatrol(dt) {
  for (const [i, c] of game.coworkers.entries()) {
    c.home ??= { x: c.x, y: c.y };
    c.patrolT = (c.patrolT ?? i * 2.2) + dt;
    const t = c.patrolT % 11;
    const walkOut = t < 1, work = t < 4, walkBack = t >= 4 && t < 5, phone = t >= 6 && t < 9;
    // 必須跟主角走路速度一樣：動畫播放速度是依移速換算的，速度不同，
    // 腳步和（固定頻率的）身體彈跳就對不上，看起來會抖
    const sp = 230; // 像素 / 秒 = TUNE.walkSpeed
    if (walkOut) c.y = c.home.y + t * sp;
    else if (walkBack) c.y = c.home.y + (1 - (t - 4)) * sp;    c.moving = walkOut || walkBack;
    c.working = c.moving ? null : work ? 'typing' : phone ? 'phone' : null;
    c.restHeading = 0;
    if (!c.moving) c.y = Math.round(c.y);
  }
}
const view = new View3D(game);
if (crewPreview) view.pixel = false;
view.init(document.getElementById('stage'));
if (crewPreview) {
  const hint = document.getElementById('camHint');
  hint.textContent = '角色載入中…';
  view.modelsReady.then(() => {
    const missing = game.coworkers.filter(c => !view.coworkerViews[c.id].model).map(c => c.name);
    if (!view.player.model) missing.push('主角');
    hint.textContent = missing.length ? `模型載入失敗：${missing.join('、')}` : 'WASD 或方向鍵移動　・　按住 Shift 跑步　・　C 切換遠近　・　P 切換像素效果';
  });
}
// 調參面板從 CDN 載入 lil-gui；載不到也不影響遊戲
import('./tunepanel3d.js').then((m) => m.initTunePanel(game)).catch((err) => console.warn('調參面板載入失敗', err));

// ---------- 多人（網址有 ?room= 才啟用） ----------
// 其他玩家依座位順序坐進同事的位置（阿明 → 小美 → 小陳），站過去按工作鍵 = 甩鍋給他
const net = netFromUrl();
view.net = net;
view.netWaiting = false;

// 開頭視窗：沒有房號 → 單人 / 多人選單；有房號 → 房間視窗（＋AI / －AI）
const menu = createMenu({
  net,
  onSolo: () => { view.shownMode = null; },
  onEnter: () => { view.shownMode = null; },
});
if (crewPreview) menu.close();
else menu.open(net ? 'room' : params.has('multi') ? 'join' : 'main');

function syncSeats() {
  const map = {};
  net.others.sort((a, b) => a.seat - b.seat).slice(0, COWORKERS.length)
    .forEach((p, i) => { map[COWORKERS[i].id] = { id: p.id, name: p.name, out: p.out, bot: p.bot }; });
  game.setRemoteSeats(map);
}

function netStatus() {
  return {
    stress: Math.round(game.stress), stressMax: 100, stamina: Math.round(game.stamina), staminaMax: game.mod.staminaMax,
    kpi: game.kpi, rank: game.rankName, tasks: game.tasks.length, mode: game.mode, day: game.dayName, week: game.week,
  };
}

if (net) {
  net.on('change', () => { syncSeats(); view.updateNet(); menu.update(); });
  // 大家都準備好 → 一起上班
  net.on('go', () => {
    if (game.mode !== 'daySlot' || !view.netWaiting) return;
    view.netWaiting = false;
    game.continueSlot();
  });
  net.on('pass', (m) => game.receiveTask(m.task, m.fromName));
  // 全員出局 → 整間房從週一重來
  // 回到房間視窗，可以重新調整 AI
  net.on('reset', () => { view.netWaiting = false; game.newRun(); view.shownMode = null; menu.open('room'); });
  setInterval(() => net.send('status', { s: netStatus() }), 1000);
}

const keys = new Set();
let workPressed = false;
const WORK_KEYS = ['Space', 'KeyE', 'KeyJ'];

// 非上班畫面的空白鍵：說明 → 地圖 → 拉霸 → 拉下去 → 看結果 → 上班；輸了 → 重來
function onSpace() {
  switch (game.mode) {
    case 'intro': game.toMap(); break;
    case 'map': game.toDaySlot(); break;
    case 'daySlot':
    case 'weekSlot':
      if (!game.slot) { game.spinSlot(); view.spinSlot(); }
      else if (view.slotSpinning) view.finishSlot();
      else if (net && game.mode === 'daySlot') { // 多人：按準備，等大家一起上班
        if (!view.netWaiting && net.connected) { view.netWaiting = true; net.send('ready'); view.updateNet(); }
      }
      else game.continueSlot();
      break;
    case 'lose': if (!net) game.newRun(); break; // 多人：出局後觀戰
  }
}
view.onSpace = () => { unlockAudio(); onSpace(); };
view.onChoose = (i) => { unlockAudio(); game.chooseCard(i); };

window.addEventListener('keydown', (e) => {
  if (e.target.closest?.('.lil-gui')) return; // 在調參面板裡打字，不要動到遊戲
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'F1', 'F3', 'F4'].includes(e.code)) e.preventDefault();
  unlockAudio();
  if (e.repeat) return;
  if (menu.isOpen) { // 開頭視窗：只有房間裡的 B / N 加減 AI
    if (menu.screen === 'room' && (e.code === 'KeyB' || e.code === 'KeyN')) net.send(e.code === 'KeyB' ? 'addBot' : 'removeBot');
    return;
  }
  keys.add(e.code);
  if (e.code === 'KeyC') view.toggleCamera();
  if (e.code === 'KeyP') view.togglePixel();
  if (crewPreview) return;
  if (e.code === 'KeyR' && !net) { game.newRun(); view.shownMode = null; return; } // R 一律從第 1 週週一重來；多人不能自己重來
  // 多人、還沒開始：B 加入 AI 玩家、N 移除
  if (net && !net.started && (e.code === 'KeyB' || e.code === 'KeyN')) net.send(e.code === 'KeyB' ? 'addBot' : 'removeBot');
  // 測試工具：F3 直接下班，F4 完成手上所有任務（多人時關掉）
  if (e.code === 'F3' && !net) { e.preventDefault(); game.debugFinishDay(); return; }
  if (e.code === 'F4' && !net) { e.preventDefault(); game.debugCompleteAll(); return; }
  if (game.mode !== 'play') {
    if (e.code === 'Space') { onSpace(); keys.delete('Space'); }
    const n = e.code.match(/^(?:Digit|Numpad)([1-9])$/);
    if (n && game.mode === 'cards') game.chooseCard(+n[1] - 1);
    return;
  }
  if (e.code === 'F2') view.debug = !view.debug;
  if (e.code === 'KeyQ' || e.code === 'Tab') game.cycleFocus();
  if (WORK_KEYS.includes(e.code)) workPressed = true;
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());

const BUTTONS = [{ key: 'work', label: '工作' }, { key: 'cycle', label: '換一份' }, { key: 'cam', label: '鏡頭' }]; // 3D 規則沒有當面推掉
// 手機觸控：左半邊虛擬搖桿，右下按鈕；說明 / 地圖 / 拉霸 / 送醫院 點一下畫面 = 空白鍵；抽卡直接點卡片
const touch = createTouchControls({
  buttons: crewPreview ? BUTTONS.filter(b => b.key === 'cam') : BUTTONS,
  isPlaying: () => game.mode === 'play',
  canTap: () => !menu.isOpen && ['intro', 'map', 'daySlot', 'weekSlot', 'lose'].includes(game.mode),
  onTap: () => { unlockAudio(); onSpace(); },
});
function readTouch() {
  const tc = touch.poll();
  if (tc.pressed.size) unlockAudio();
  if (game.mode === 'play') {
    if (tc.pressed.has('work')) workPressed = true;
    if (tc.pressed.has('cycle')) game.cycleFocus();
  }
  if (tc.pressed.has('cam')) view.toggleCamera();
  return tc;
}

const skin = createGameSkin(game, view, document.getElementById('stage'), {
  work: () => { unlockAudio(); workPressed = true; },
  cycle: () => game.cycleFocus(),
  camera: () => view.toggleCamera(),
});
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const tc = readTouch();
  const clamp1 = (v) => Math.max(-1, Math.min(1, v));
  const dx = clamp1((keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + tc.dx);
  const dy = clamp1((keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) + tc.dy);
  const work = WORK_KEYS.some((k) => keys.has(k)) || tc.held.has('work') || skin.held;
  if (view.hitstop > 0) view.hitstop -= dt;
  else {
    // 跑步：按住 Shift；手機把搖桿推到底
    const run = keys.has('ShiftLeft') || keys.has('ShiftRight') || Math.hypot(tc.dx, tc.dy) >= 0.95;
    game.update(dt, { dx, dy, work: !crewPreview && work, workPressed, run, exploreOnly: crewPreview });
    if (crewPreview) updateCrewPatrol(dt);
    workPressed = false;
  }
  const events = game.drainEvents();
  if (net) {
    for (const e of events) {
      if (e.type === 'passRemote') net.send('pass', { to: e.to, task: e.job });
      if (e.type === 'gameOver' && game.over !== 'win') { net.send('out'); net.send('status', { s: netStatus() }); }
    }
  }
  view.play(events);
  // 畫面跟著遊戲階段切換（地圖 / 拉霸 / 上班 / 抽卡 / 送醫院）
  if (game.mode !== view.shownMode) view.showStage();
  view.update(dt);
  skin.update();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__game = game;
window.__view = view;
