import { Game } from './game.js';
import { View } from './view.js';
import { unlockAudio } from './sfx.js';

const game = new Game();
const view = new View(game);
await view.init(document.getElementById('app'));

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
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  unlockAudio();
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'Space' && (!game.started || game.over)) { startOrRestart(); keys.delete('Space'); return; }
  if (e.code === 'KeyR') { game.reset(); view.showStart(); return; }
  if (e.code === 'F2') view.debug = !view.debug;
  if ((e.code === 'KeyQ' || e.code === 'Tab') && game.started && !game.over) { e.preventDefault(); game.cycleFocus(); }
  if (WORK_KEYS.includes(e.code)) workPressed = true;
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());

view.app.ticker.add((t) => {
  const dt = Math.min(0.05, t.deltaMS / 1000);
  const dx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
  const dy = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);
  const work = WORK_KEYS.some((k) => keys.has(k));
  // 頓幀：PERFECT / 完成時讓遊戲停一下下，畫面照常更新
  if (view.hitstop > 0) view.hitstop -= dt;
  else {
    game.update(dt, { dx, dy, work, workPressed });
    workPressed = false;
  }
  const events = game.drainEvents();
  view.play(events);
  if (events.some((e) => e.type === 'gameOver')) view.showGameOver(game.over);
  view.update(dt);
});

window.__game = game; // 方便除錯
window.__view = view;
