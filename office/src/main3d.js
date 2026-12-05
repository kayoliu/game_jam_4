// 3D 版入口：規則同 main.js（共用 game.js / sfx.js），畫面換成 Three.js 的 View3D。
import { Game } from './game.js';
import { View3D } from './view3d.js';
import { unlockAudio } from './sfx.js';

const game = new Game();
const view = new View3D(game);
view.init(document.getElementById('stage'));

const keys = new Set();
let workPressed = false;
let refusePressed = false;
const WORK_KEYS = ['Space', 'KeyE', 'KeyJ'];

// 上班前 → 開始；輸了 → 從週一重來；下班 → 要先選升級
function onSpace() {
  if (game.mode === 'intro') { game.started = true; view.hideOverlay(); }
  else if (game.mode === 'lose') { game.newRun(); view.showIntro(); }
}

function choose(i) {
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

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const dx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
  const dy = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);
  const work = WORK_KEYS.some((k) => keys.has(k));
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
