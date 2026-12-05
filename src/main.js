import { Application } from 'pixi.js';
import { W, H } from './config.js';
import { Game } from './Game.js';
import { GLYPHS } from './glyphs.js';

/** 等網頁字型載入完，Pixi 的文字才不會先用預設字型畫出來 */
async function loadFonts() {
  if (!document.fonts) return;
  const wait = Promise.all([
    document.fonts.load('20px DotGothic16', GLYPHS),
    document.fonts.load('20px "Press Start 2P"', '0123456789$+-×!:/'),
  ]);
  const timeout = new Promise((r) => setTimeout(r, 4000));
  await Promise.race([wait, timeout]).catch(() => {});
}

async function boot() {
  await loadFonts();
  const app = new Application();
  await app.init({
    width: W,
    height: H,
    background: 0x08050b,
    antialias: false,
    roundPixels: true,
    resolution: Math.min(2, window.devicePixelRatio || 1),
    autoDensity: true,
  });
  document.getElementById('app').appendChild(app.canvas);

  // 等比縮放到視窗大小
  const fit = () => {
    const s = Math.min(window.innerWidth / W, window.innerHeight / H);
    app.canvas.style.width = `${Math.floor(W * s)}px`;
    app.canvas.style.height = `${Math.floor(H * s)}px`;
  };
  window.addEventListener('resize', fit);
  fit();

  const game = new Game(app);
  window.__game = game; // 方便在 console 除錯：__game.S
  game.start();
}

boot();
