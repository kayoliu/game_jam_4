import { TUNE } from './game3d.js';
import { POCKET_ITEMS } from './progress3d.js';

// Presentation only: all values and input remain owned by the current 3D game.
export function createGameSkin(game, view, stage, { work, releaseWork, cycle, camera }) {
  const load = document.createElement('div');
  load.id = 'loadBox';
  load.innerHTML = '<span>工作負荷</span><div class="bar"><div class="fill"></div></div><small></small>';
  document.getElementById('hud').append(load);
  const heading = document.createElement('div');
  heading.id = 'queueHeading';
  stage.append(heading);
  const queue = document.getElementById('tickets');
  queue.tabIndex = 0;
  queue.setAttribute('aria-label', '工作序列，可左右捲動查看');
  queue.addEventListener('wheel', e => {
    if (queue.scrollWidth <= queue.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    queue.scrollLeft += e.deltaY;
    e.preventDefault();
  }, { passive: false });
  const queueRail = document.createElement('div');
  queueRail.id = 'queueRail';
  stage.insertBefore(queueRail, document.getElementById('worldUi'));
  const actions = document.createElement('div');
  actions.id = 'gameActions';
  stage.append(actions);
  let pointer = null;
  const release = () => { pointer = null; actions.querySelector('.held')?.classList.remove('held'); };
  for (const [label, icon, fn] of [['工作 / 長按休息', 'play', work], ['換一份 Q', 'switch', cycle], ['鏡頭 C', 'computer', camera]]) {
    const b = document.createElement('button');
    b.type = 'button';
    const comicIcon = { play: 'work', switch: 'switch', computer: 'camera' }[icon];
    b.innerHTML = `<img alt="" src="assets/ui/comic/icon-${comicIcon}.svg"><span>${label}</span>`;
    actions.append(b);
    if (fn === work) {
      b.addEventListener('pointerdown', e => {
        if (game.mode !== 'play' || pointer !== null || e.button !== 0) return;
        e.preventDefault();
        b.setPointerCapture(e.pointerId);
        pointer = e.pointerId;
        b.classList.add('held');
        fn();
      });
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(type, (e) => {
        if (pointer !== e.pointerId) return;
        release();
        if (type === 'pointerup') releaseWork();
      });
      b.addEventListener('click', e => { if (e.detail === 0 && !e.pointerType && game.mode === 'play') fn(); });
    } else b.addEventListener('click', () => { if (game.mode === 'play') fn(); });
  }
  window.addEventListener('blur', release);
  const pocket = document.createElement('button');
  pocket.type = 'button';
  pocket.id = 'pocketButton';
  pocket.hidden = true;
  pocket.innerHTML = '<b aria-hidden="true"><img width="28" height="28" alt=""></b><span></span>';
  const pocketIcon = pocket.querySelector('img');
  const touch = document.getElementById('touch');
  (touch || stage).append(pocket);
  const pocketSources = new Set();
  function holdPocket(source) {
    if (game.mode === 'play' && game.pocket && !view.tutorOpen) pocketSources.add(source);
  }
  function releasePocket(source) {
    pocketSources.delete(source);
    if (!pocketSources.size) game.hidePocket();
  }
  function clearPocket() {
    pocketSources.clear();
    game.hidePocket();
  }
  pocket.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    e.preventDefault();
    pocket.setPointerCapture(e.pointerId);
    holdPocket(e.pointerId);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    pocket.addEventListener(type, e => releasePocket(e.pointerId));
  }
  window.addEventListener('blur', clearPocket);
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearPocket(); });
  return {
    holdPocket, releasePocket,
    get pocketHeld() { return pocketSources.size > 0; },
    get held() { return pointer !== null; },
    update() {
      const playing = game.mode === 'play';
      const item = POCKET_ITEMS[game.pocket];
      pocket.hidden = !playing || !item || view.tutorOpen;
      if (pocket.hidden) {
        if (pocketSources.size) clearPocket();
      } else {
        const fraction = Math.min(1, game.pocketUsed / item.seconds);
        const progress = game.pocket === 'ball' ? 1 - fraction : fraction;
        pocket.style.setProperty('--pocket-ring', `${progress * 360}deg`);
        const label = game.pocketActive ? '放開藏起' : touch ? '按住使用' : '按住 F';
        const caption = `${item.name} · ${label}`;
        if (pocket.lastChild.textContent !== caption) pocket.lastChild.textContent = caption;
        const src = `assets/ui/shop/${game.pocket}.svg`;
        if (pocketIcon.getAttribute('src') !== src) pocketIcon.setAttribute('src', src);
      }
      stage.classList.toggle('playing-layout', playing);
      queueRail.hidden = !playing;
      queue.hidden = !playing;
      actions.hidden = !playing; heading.hidden = !playing;
      if (!playing) release();
      load.querySelector('.fill').style.width = `${Math.min(100, game.load * 100)}%`;
      load.querySelector('small').textContent = `${game.tasks.length}/${TUNE.taskCap} 份${game.tasks.length >= TUNE.taskCap ? ' · 滿了！' : game.tooMuch ? ' · 過量' : ''}`;
      load.classList.toggle('danger', game.tooMuch);
      heading.textContent = game.tasks.length ? `工作 ${game.tasks.length}/${TUNE.taskCap}${queue.scrollWidth > queue.clientWidth ? '　↔ 捲動' : ''}` : '暫無工作';
      actions.children[1].disabled = game.candidatesAt(game.here()).length < 2;
      // 工作鈕的字跟著情境換：工作飛過來 = 彈回、站在同事 / 玩家旁邊 = 甩鍋
      const workLabel = game.incoming?.length ? '↩ 彈回去' : !game.minigame && game.here() === 'coworker' ? '甩鍋' : '工作 / 長按休息';
      const span = actions.children[0].lastElementChild;
      if (span.textContent !== workLabel) span.textContent = workLabel;
    },
  };
}
