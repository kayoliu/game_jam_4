import { TASK_TYPES, TUNE } from './game3d.js';
import { POCKET_ITEMS } from './progress3d.js';

// Presentation only: all values and input remain owned by the current 3D game.
export function createGameSkin(game, view, stage, { work, releaseWork, cycle }) {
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
  const news = document.createElement('div');
  news.id = 'officeNews';
  news.setAttribute('role', 'status');
  stage.append(news);
  const chatter = [
    '同事：「印表機今天一次就印好了。先別稱讚它。」',
    '同事：「茶水間那杯寫著『明天喝』的，到底是哪個明天？」',
    '同事：「誰把會議改成『討論怎麼減少會議』了？」',
  ];
  let chatterIndex = 0;
  let idleTime = 2;
  let newsTime = 0;
  let reportingTask = false;
  function updateNews(events, dt) {
    if (game.mode !== 'play' || view.tutorOpen) {
      news.classList.remove('visible');
      news.textContent = '';
      newsTime = 0;
      idleTime = 2;
      return;
    }
    newsTime = Math.max(0, newsTime - dt);
    idleTime -= dt;
    const done = events.find(e => e.type === 'taskDone');
    let line = '';
    if (done) {
      line = `你完成了「${TASK_TYPES[done.task.type].name}」，KPI +${done.kpi}。`;
      if (events.some(e => e.type === 'quotaMet')) line += ' 今日目標達成！';
    } else if (!reportingTask || !newsTime) {
      if (events.some(e => e.type === 'coffee') && idleTime <= 0) {
        line = '同事：「聞到咖啡香了，幫我留一口！」';
      } else if (idleTime <= 0 && !game.minigame) {
        line = game.player.running ? '同事：「跑這麼快，你也聽到微波爐叮了？」' : chatter[chatterIndex++ % chatter.length];
      }
    }
    if (line) {
      news.textContent = line;
      reportingTask = Boolean(done);
      newsTime = 4;
      idleTime = 18;
    }
    news.classList.toggle('visible', newsTime > 0);
  }
  let pointer = null;
  const release = () => { pointer = null; actions.querySelector('.held')?.classList.remove('held'); };
  // 「換一份」按鈕拿掉了（鍵盤 Q 照舊）；鏡頭切換整個取消
  for (const [label, icon, fn] of [['工作 / 長按休息', 'play', work]]) {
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
    update(events, dt) {
      updateNews(events, dt);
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
      (load._fill ??= load.querySelector('.fill')).style.width = `${Math.min(100, game.load * 100)}%`;
      (load._small ??= load.querySelector('small')).textContent = `${game.tasks.length}/${TUNE.taskCap} 份${game.tasks.length >= TUNE.taskCap ? ' · 滿了！' : game.tooMuch ? ' · 過量' : ''}`;
      load.classList.toggle('danger', game.tooMuch);
      // 「能不能捲」只在工作數量變了才重量一次（量寬度會強迫瀏覽器重排版面）
      if (queue._n !== game.tasks.length) { queue._n = game.tasks.length; queue._scroll = null; }
      else queue._scroll ??= queue.scrollWidth > queue.clientWidth;
      const guide = playing ? game.management.guide : '';
      heading.classList.toggle('management-guide', !!guide);
      heading.textContent = guide || (game.tasks.length ? `工作 ${game.tasks.length}/${TUNE.taskCap}${queue._scroll ? '　↔ 捲動' : ''}` : '暫無工作');
      // 工作鈕的字跟著情境換：工作飛過來 = 彈回、站在同事 / 玩家旁邊 = 甩鍋
      const workLabel = game.incoming?.length ? '↩ 彈回去' : game.management.action || '工作 / 長按休息';
      const span = actions.children[0].lastElementChild;
      if (span.textContent !== workLabel) span.textContent = workLabel;
    },
  };
}
