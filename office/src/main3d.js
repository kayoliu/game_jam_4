// 3D 版入口：規則同 main.js（共用 game.js / sfx.js），畫面換成 Three.js 的 View3D。
import { Game } from './game.js';
import { View3D } from './view3d.js';
import { unlockAudio } from './sfx.js';

const game = new Game();
const view = new View3D(game);
view.init(document.getElementById('stage'));

const keys = new Set();
let workPressed = false;
const WORK_KEYS = ['Space', 'KeyE', 'KeyJ'];

function startOrRestart() {
  if (game.over) game.reset();
  if (!game.started) {
    game.started = true;
    view.hideOverlay();
  }
}

window.addEventListener('keydown', (e) => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
  unlockAudio();
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'Space' && (!game.started || game.over)) { startOrRestart(); keys.delete('Space'); return; }
  if (e.code === 'KeyR') { game.reset(); view.showStart(); return; }
  if (e.code === 'F2') view.debug = !view.debug;
  if (e.code === 'KeyC') view.toggleCamera();
  if (e.code === 'KeyP') view.togglePixel();
  if ((e.code === 'KeyQ' || e.code === 'Tab') && game.started && !game.over) game.cycleFocus();
  if (WORK_KEYS.includes(e.code)) workPressed = true;
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  // 3D 鏡頭從前上方看，所以畫面「上」= 遊戲的 -y，方向鍵直接對應即可
  const dx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
  const dy = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);
  const work = WORK_KEYS.some((k) => keys.has(k));
  if (view.hitstop > 0) view.hitstop -= dt;
  else {
    game.update(dt, { dx, dy, work, workPressed });
    workPressed = false;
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
