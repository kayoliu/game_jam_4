// 3D 版入口：規則同 main.js（共用 game.js / sfx.js），畫面換成 Three.js 的 View3D。
import { Game } from './game.js';
import { View3D } from './view3d.js';
import { unlockAudio } from './sfx.js';
import { createTouchControls } from './touch.js';

const game = new Game();
const view = new View3D(game);
view.init(document.getElementById('stage'));

const keys = new Set();
let workPressed = false;
let refusePressed = false;
const WORK_KEYS = ['Space', 'KeyE', 'KeyJ'];

// 上班前 → 拉霸；拉霸轉動中 → 直接停；拉完 → 上班；輸了 → 從週一重來；下班 → 要先選升級
function onSpace() {
  if (game.mode === 'intro') { if (game.spinSlot()) view.showSlot(); }
  else if (game.mode === 'slot') {
    if (!view.slotDone) view.skipSlot();
    else { game.started = true; view.hideOverlay(); }
  }
  else if (game.mode === 'shop') {
    if (!view.rewardDone) view.skipReward();
    else if (game.nextDay()) view.showIntro(); // 週一到週四：直接回家
  }
  else if (game.mode === 'lose') { game.newRun(); view.showIntro(); }
}

// 獎勵拉霸還在轉：先停下來看結果，不直接選
function choose(i) {
  if (game.mode === 'shop' && !view.rewardDone) { view.skipReward(); return; }
  if (game.chooseUpgrade(i)) view.showIntro();
}
view.onChoose = (i) => { unlockAudio(); choose(i); };

// R 一律從第 1 週週一重來（考績、升級都清掉；只用 reset() 會留著考績 0，一開工就又被開除）
function restartRun() { game.newRun(); view.showIntro(); }

window.addEventListener('keydown', (e) => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
  unlockAudio();
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'KeyC') view.toggleCamera();
  if (e.code === 'KeyP') view.togglePixel();
  if (e.code === 'KeyR') { restartRun(); return; }
  if (game.mode !== 'play') {
    if (e.code === 'Space') { onSpace(); keys.delete('Space'); }
    const n = ['Digit1', 'Digit2', 'Digit3', 'Numpad1', 'Numpad2', 'Numpad3'].indexOf(e.code);
    if (n >= 0 && game.mode === 'shop') choose(n % 3);
    return;
  }
  if (e.code === 'F2') view.debug = !view.debug;
  if (e.code === 'KeyQ' || e.code === 'Tab') game.cycleFocus();
  if (WORK_KEYS.includes(e.code)) workPressed = true;
  if (e.code === 'KeyX') refusePressed = true;
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());

const BUTTONS = [{ key: 'work', label: '工作' }, { key: 'cycle', label: '換一份' }, { key: 'refuse', label: '推掉' }, { key: 'cam', label: '鏡頭' }];
// 手機觸控：左半邊虛擬搖桿，右下按鈕；上班前 / 輸了點一下畫面 = 空白鍵
const touch = createTouchControls({
  buttons: BUTTONS,
  isPlaying: () => game.mode === 'play',
  canTap: () => ['intro', 'slot', 'lose'].includes(game.mode) || (game.mode === 'shop' && !game.offer.length),
  onTap: () => { unlockAudio(); onSpace(); },
});
function readTouch() {
  const tc = touch.poll();
  if (tc.pressed.size) unlockAudio();
  if (game.mode === 'play') {
    if (tc.pressed.has('work')) workPressed = true;
    if (tc.pressed.has('refuse')) refusePressed = true;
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
    game.update(dt, { dx, dy, work, workPressed, refusePressed });
    workPressed = false;
    refusePressed = false;
  }
  const events = game.drainEvents();
  view.play(events);
  if (events.some((e) => e.type === 'gameOver')) view.showGameOver(game.over);
  view.update(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__game = game;
window.__view = view;
