// 3D 版入口：規則在 game3d.js（2D 版仍用 game.js），畫面是 View3D，F1 開調參面板。
import { Game } from './game3d.js';
import { View3D } from './view3d.js';
import { unlockAudio } from './sfx.js';
import { createTouchControls } from './touch.js';

const game = new Game();
const view = new View3D(game);
view.init(document.getElementById('stage'));
// 調參面板從 CDN 載入 lil-gui；載不到也不影響遊戲
import('./tunepanel3d.js').then((m) => m.initTunePanel(game)).catch((err) => console.warn('調參面板載入失敗', err));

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
      else game.continueSlot();
      break;
    case 'lose': game.newRun(); break;
  }
}
view.onSpace = () => { unlockAudio(); onSpace(); };
view.onChoose = (i) => { unlockAudio(); game.chooseCard(i); };

window.addEventListener('keydown', (e) => {
  if (e.target.closest?.('.lil-gui')) return; // 在調參面板裡打字，不要動到遊戲
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'F1', 'F3', 'F4'].includes(e.code)) e.preventDefault();
  unlockAudio();
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'KeyC') view.toggleCamera();
  if (e.code === 'KeyP') view.togglePixel();
  if (e.code === 'KeyR') { game.newRun(); view.shownMode = null; return; } // R 一律從第 1 週週一重來
  // 測試工具：F3 直接下班，F4 完成手上所有任務
  if (e.code === 'F3') { e.preventDefault(); game.debugFinishDay(); return; }
  if (e.code === 'F4') { e.preventDefault(); game.debugCompleteAll(); return; }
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
  buttons: BUTTONS,
  isPlaying: () => game.mode === 'play',
  canTap: () => ['intro', 'map', 'daySlot', 'weekSlot', 'lose'].includes(game.mode),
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

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const tc = readTouch();
  const clamp1 = (v) => Math.max(-1, Math.min(1, v));
  const dx = clamp1((keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + tc.dx);
  const dy = clamp1((keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) + tc.dy);
  const work = WORK_KEYS.some((k) => keys.has(k)) || tc.held.has('work');
  if (view.hitstop > 0) view.hitstop -= dt;
  else {
    game.update(dt, { dx, dy, work, workPressed });
    workPressed = false;
  }
  view.play(game.drainEvents());
  // 畫面跟著遊戲階段切換（地圖 / 拉霸 / 上班 / 抽卡 / 送醫院）
  if (game.mode !== view.shownMode) view.showStage();
  view.update(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__game = game;
window.__view = view;
