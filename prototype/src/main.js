import { Game } from './game.js';
import { View } from './view.js';

const game = new Game();
const view = new View(game);
await view.init(document.getElementById('app'));

let busy = false;

function refresh() {
  view.setButtons(!busy && !game.over, !busy && !game.over && game.queue.length > 0);
}

async function guard(fn) {
  if (busy || game.over) return;
  busy = true;
  view.selectedSlot = -1;
  refresh();
  try {
    await fn();
  } finally {
    busy = false;
    view.sync();
    refresh();
    if (game.over) view.showGameOver();
  }
}

view.handlers.spin = () => guard(async () => {
  const { symbols, events } = game.spin();
  await view.spinReels(symbols);
  view.renderQueue();
  await view.play(events);
});

view.handlers.execute = () => guard(async () => {
  if (game.queue.length === 0) return;
  while (game.queue.length > 0 && !game.over) {
    const events = game.execStep();
    view.renderQueue();
    await view.play(events);
    view.sync();
  }
  const events = game.endRound();
  await view.play(events);
});

view.handlers.slot = (i) => {
  if (busy || game.over) return;
  if (view.selectedSlot === -1) {
    view.selectedSlot = i;
  } else {
    game.swap(view.selectedSlot, i);
    view.selectedSlot = -1;
  }
  view.renderQueue();
};

view.handlers.restart = () => {
  if (busy) return;
  game.reset();
  view.hideGameOver();
  view.sync();
  refresh();
};

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') { e.preventDefault(); view.handlers.spin(); }
  else if (e.code === 'Enter') { e.preventDefault(); view.handlers.execute(); }
  else if (e.code === 'KeyR') view.handlers.restart();
});

refresh();
window.__game = game; // 方便除錯
