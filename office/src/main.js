import { Game } from './game.js';
import { View } from './view.js';
import { unlockAudio } from './sfx.js';

const game = new Game();
const view = new View(game);
await view.init(document.getElementById('app'));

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

window.addEventListener('keydown', (e) => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  unlockAudio();
  if (e.repeat) return;
  keys.add(e.code);
  if (game.mode !== 'play') {
    if (e.code === 'Space') { onSpace(); keys.delete('Space'); }
    const n = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
    if (n >= 0 && game.mode === 'shop') choose(n);
    if (e.code === 'KeyR') { game.newRun(); view.showIntro(); }
    return;
  }
  if (e.code === 'KeyR') { game.newRun(); view.showIntro(); return; }
  if (e.code === 'F2') view.debug = !view.debug;
  if ((e.code === 'KeyQ' || e.code === 'Tab') && game.started && !game.over) { e.preventDefault(); game.cycleFocus(); }
  if (WORK_KEYS.includes(e.code)) workPressed = true;
  if (e.code === 'KeyX') refusePressed = true;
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
    game.update(dt, { dx, dy, work, workPressed, refusePressed });
    workPressed = false;
    refusePressed = false;
  }
  const events = game.drainEvents();
  view.play(events);
  if (events.some((e) => e.type === 'gameOver')) view.showGameOver(game.over);
  view.update(dt);
});

window.__game = game; // 方便除錯
window.__view = view;
