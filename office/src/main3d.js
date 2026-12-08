// 3D 版入口：規則在 game3d.js（2D 版仍用 game.js），畫面是 View3D，F1 開調參面板。
import { Game, COWORKERS, TUNE } from './game3d.js';
import { View3D } from './view3d.js';
import { unlockAudio } from './sfx.js';
import { createTouchControls } from './touch.js';
import { netFromUrl } from './net.js';
import { createMenu } from './menu.js';
import { createGameSkin } from './ui-skin.js';
import { createPassUi } from './pass-ui.js';
import { createLoading } from './loading.js';
import { preloadDailyIcons } from './slot-ui.js';
import { preloadUpgradeIcons } from './upgrade-icons.js';
import { quality } from './quality.js';
import { PROBATION_TASKS, STAFF_TASKS, SENIOR_TASKS, LEAD_TASKS, availableWorkTasks } from './work-minigames.js';
import { RANKS } from './progress3d.js';

// 手機：連點 / 雙指不要放大頁面（iOS Safari 不理 viewport 的 user-scalable=no，要自己擋）
// 只擋瀏覽器預設的縮放；遊戲用的是 pointer 事件，不受影響
for (const t of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(t, (e) => e.preventDefault(), { passive: false });
let lastTouchEnd = 0;
document.addEventListener('touchend', (e) => {
  const now = performance.now();
  if (now - lastTouchEnd < 350 && !e.target.closest?.('input, #rankControls button, .management-pickable')) e.preventDefault(); // 第二下太快 = 雙擊放大
  lastTouchEnd = now;
}, { passive: false });
document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });

// 手機第一次點畫面就切全螢幕、鎖橫向（Android Chrome 支援；iPhone 不支援，要用「加入主畫面」）
// 橫向鎖定只在全螢幕期間有效：一離開全螢幕（輸入名字 / 房號時收鍵盤、按返回鍵、系統通知）鎖就解開，
// 畫面會轉回直式。所以不能只做一次 → 之後每次點畫面，只要不在全螢幕就再進一次、再鎖一次。
// 正在打字（點輸入框、鍵盤開著）時不動，不然畫面會在打字途中轉來轉去。
if (matchMedia('(pointer: coarse)').matches && document.documentElement.requestFullscreen) {
  const typing = (el) => !!el?.closest?.('input, textarea, select, [contenteditable]');
  let asking = false;
  addEventListener('pointerup', (e) => {
    if (asking || document.fullscreenElement || typing(e.target) || typing(document.activeElement)) return;
    asking = true;
    document.documentElement.requestFullscreen({ navigationUI: 'hide' })
      .then(() => screen.orientation?.lock?.('landscape'))
      .catch(() => {})
      .finally(() => { asking = false; });
  });
}

const practiceParams = new URLSearchParams(location.hash.slice(1));
const rankPractice = practiceParams.get('practice') === 'ranks';
const preset = new Map([
  ['meeting', [3, LEAD_TASKS]], ['lead', [3, LEAD_TASKS]], ['all', [3, availableWorkTasks(3)]],
  ['assign', [4, ['assignWork']]], ['supervisor', [4, [...availableWorkTasks(3), 'assignWork']]],
  ['conference', [5, ['bossConference']]], ['delegate', [5, ['email', 'printData', 'filing']]],
  ['manager', [5, [...availableWorkTasks(3), 'assignWork', 'bossConference']]],
]).get(practiceParams.get('work'));
const game = new Game({ practiceRank: rankPractice ? (preset?.[0] ?? 0) : null });
const params = new URLSearchParams(location.search);
const crewPreview = !rankPractice && params.get('preview') === 'crew' && !params.has('room') && !params.has('multi');
if (crewPreview) {
  game.coworkers = [
    ['admin', '行政', 575], ['it', 'IT', 710],
    ['project', '專案', 845], ['rookie', '菜鳥', 980],
  ].map(([id, name, x]) => ({
    id, name, x, y: 385, r: 45, grudge: 0, cool: 0, shirt: 0x728396, hair: 0x33261e,
    restHeading: 0,
    pile: [], out: 0,
    modelSpec: { file: `coworkers/${id}_mixamo.glb` },
  }));
  Object.assign(game.player, { x: 775, y: 495 });
  Object.assign(game.boss, { x: 975, y: 285, state: 'drop' });
  game.stage = 'play';
  document.documentElement.classList.add('crew-preview');
}
// 預覽用：同事輪流「往前走一段 → 停下來工作 → 走回來 → 講電話」，看得到每個動畫
function updateCrewPatrol(dt) {
  for (const [i, c] of game.coworkers.entries()) {
    c.home ??= { x: c.x, y: c.y };
    c.patrolT = (c.patrolT ?? i * 2.2) + dt;
    const t = c.patrolT % 18;
    const walkOut = t < 1, work = t < 4, runBack = t >= 4 && t < 4.5, phone = t >= 6 && t < 9;
    // 必須跟主角走路速度一樣：動畫播放速度是依移速換算的，速度不同，
    // 腳步和（固定頻率的）身體彈跳就對不上，看起來會抖
    const sp = 230; // 像素 / 秒 = TUNE.walkSpeed
    if (walkOut) c.y = c.home.y + t * sp;
    else if (work) c.y = c.home.y + sp;
    else if (runBack) c.y = c.home.y + (1 - (t - 4) * 2) * sp;
    else c.y = c.home.y;
    c.running = runBack;
    c.moving = walkOut || runBack;
    c.working = c.moving ? null : work ? 'typing' : phone ? 'phone' : t >= 10 && t < 10 + 214 / 30 ? 'pet' : null;
    c.restHeading = 0;
    if (!c.moving) c.y = Math.round(c.y);
  }
}
const view = new View3D(game);
if (crewPreview) view.pixel = false;
view.init(document.getElementById('stage'));
// 開場載入畫面：3D 模型 + 進遊戲馬上會用到的介面圖都載完才收起來
const loading = createLoading();
loading.wait(view.modelsReady);
loading.wait(preloadUpgradeIcons()); // 週五升級卡片的圖示
loading.wait(preloadDailyIcons()); // 拉霸圖示：載好並畫進 canvas，之後顯示不用再等
loading.images([
  'assets/ui/comic/mode-selection-office.jpg', 'assets/ui/comic/loss-fired.jpg', 'assets/ui/comic/loss-hospital.jpg',
  'assets/ui/calendar/hero-portrait.webp',
  ...['ball', 'bento', 'breath', 'chocolate', 'coupon', 'drink', 'proud', 'skill', 'slides', 'sofa', 'tea', 'timebox', 'todo', 'walk'].map((n) => `assets/ui/shop/${n}.svg`),
]);
if (crewPreview) {
  const hint = document.getElementById('camHint');
  hint.textContent = '角色載入中…';
  view.modelsReady.then(() => {
    const missing = game.coworkers.filter(c => !view.coworkerViews[c.id].model).map(c => c.name);
    if (!view.player.model) missing.push('主角');
    hint.textContent = missing.length ? `模型載入失敗：${missing.join('、')}` : 'WASD 或方向鍵移動　・　按住 Shift 跑步　・　按住 G 甩鍋　・　P 切換像素效果';
  });
}
// 調參面板（F1）：手機用不到就不載（網址加 ?tune=1 可強制載入）；載不到也不影響遊戲
// 正式上架版（itch.io 打包時 html 會加 window.TOO_MUCH_RELEASE）：不載調參面板、關掉 F3 / F4 測試鍵
const RELEASE = !!window.TOO_MUCH_RELEASE;
if (!RELEASE && (!matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('tune'))) import('./tunepanel3d.js').then((m) => m.initTunePanel(game)).catch((err) => console.warn('調參面板載入失敗', err));

// ---------- 多人（網址有 ?room= 才啟用） ----------
// 其他玩家依座位順序坐進同事的位置（阿明 → 小美 → 小陳），站過去按工作鍵 = 甩鍋給他
const net = rankPractice ? null : netFromUrl();
if (net && (params.get('room') ?? '').startsWith('甩鍋測試')) game.drainScale = TUNE.passTestDrain; // 測試房：體力掉慢一點，才練得到彈回
game.multi = !!net; // 多人：送醫院 = 住院觀戰一天，隔天回來上班（被開除才真的出局）
view.net = net;
view.netWaiting = false;
game.noTips = rankPractice || !!net || localStorage.getItem('office.skipTips') === '1'; // 新手教學只在未跳過教學的正式單人模式出現

// 開頭視窗：沒有房號 → 單人 / 多人選單；有房號 → 房間視窗（＋AI / －AI）
const menu = createMenu({
  net,
  onSolo: () => { view.shownMode = null; },
  onEnter: () => { view.shownMode = null; },
});
if (crewPreview || rankPractice) menu.close();
else menu.open(net ? 'room' : params.has('multi') ? 'join' : 'main');

let missedGo = false; // 斷線期間錯過「大家一起上班」：下次該按準備時直接上班
function syncSeats() {
  const map = {};
  // 座位號碼 0–3 扣掉自己那一格，剩下三格依序對到三張同事桌：別人坐哪張桌子跟著伺服器抽到的座位走
  // （原本是「依座位排序後從第一張桌子開始坐」，兩個人玩時對方永遠坐同一張）
  const mySeat = net.me?.seat ?? 0;
  net.others.map((p) => [p, p.seat < mySeat ? p.seat : p.seat - 1]).filter(([, i]) => COWORKERS[i])
    .forEach(([p, i]) => { map[COWORKERS[i].id] = { id: p.id, name: p.name, out: p.out, bot: p.bot, off: !!p.offline }; }); // off = 斷線中，不能甩給他
  game.setRemoteSeats(map);
}

// 即時位置（上班中每 0.1 秒送一次）：x, y、m = 0 站 / 1 走 / 2 跑、w = 正在哪個工作站（沒有 = 0）
function netPos() {
  const p = game.player;
  return { x: Math.round(p.x), y: Math.round(p.y), m: p.running ? 2 : p.moving ? 1 : 0, w: p.working || 0 };
}

function netStatus() {
  return {
    ...game.lastShiftStatus,
    stress: Math.round(game.stress), stressMax: game.stressMax, stamina: Math.round(game.stamina), staminaMax: game.staminaMax,
    kpi: game.kpi, passTotal: game.passTotal, bounceTotal: game.bounceTotal, wallet: game.wallet, kpiDay: game.kpiDay, quota: game.quota, strikes: game.strikes, rank: game.rankName, tasks: game.tasks.length, mode: game.mode, day: game.dayName, week: game.week,
  };
}

if (net) {
  // 房主帶大家進辦公室（enter），或進房時大家已經進去了（名單的 entered）：關掉房間視窗
  const enterOffice = () => { if (net.entered && menu.screen === 'room') { menu.close(); view.shownMode = null; } };
  net.on('change', () => { syncSeats(); view.updateNet(); menu.update(); enterOffice(); });
  net.on('enter', enterOffice);
  // 大家都準備好 → 一起上班
  net.on('go', () => {
    if (game.mode !== 'daySlot' || !view.netWaiting) return;
    view.netWaiting = false;
    game.continueSlot();
  });
  // 斷線重連之後對帳：斷線期間沒收到 / 沒送出去的訊息在這裡補
  net.on('welcome', (m) => {
    if (!m.rejoin) return;
    if (game.mode === 'lose') net.send('out');           // 斷線時被開除：伺服器還不知道
    if (m.missedGo) missedGo = true;                      // 大家已經開工了
    if (view.netWaiting) {
      if (missedGo) { missedGo = false; view.netWaiting = false; if (game.mode === 'daySlot') game.continueSlot(); }
      else if (!m.ready) net.send('ready');               // 「準備」沒送到，再送一次
    }
    net.send('status', { s: netStatus() });
    view.updateNet();
  });
  net.on('pass', (m) => game.receiveTask(m.task, m.fromName, m.from)); // 先飛過來，可以彈回去；住院中不收
  net.on('status', (m) => {
    game.setRemoteStatus(m.from, m.s);
    if (game.mode === 'bill') view.updateOfficeReport();
  });
  // 全員出局 → 整間房從週一重來
  // 回到房間視窗，可以重新調整 AI
  net.on('reset', () => { view.netWaiting = false; game.newRun(); view.shownMode = null; menu.open('room'); });
  setInterval(() => net.send('status', { s: netStatus() }), 1000);
  setInterval(() => { if (game.mode === 'play') net.send('pos', { p: netPos() }); }, 100);
}

const keys = new Set();
let workPressCount = 0;
let tutorialWorkLatch = false;
let workReleased = false;
let touchWorkHeld = false;
const WORK_KEYS = ['Enter', 'NumpadEnter', 'Space', 'KeyJ'];
if (!net) WORK_KEYS.push('KeyE');
const keyboardWorkHeld = () => WORK_KEYS.some((k) => keys.has(k));

// 非上班畫面的空白鍵：地圖 → 拉霸（轉動中再按 = 直接停）→ 上班；商店 → 下班回家；
// 週五升級拉霸轉動中 → 直接停；輸了 → 重來
function onSpace() {
  switch (game.mode) {
    case 'map': game.toDaySlot(); game.spinSlot(); break; // 畫面切到拉霸時會播動畫
    case 'bell': game.skipBell(); break;
    case 'bill': if (!view.billDone) view.skipBill(); else game.leaveBill(); break; // 帳單還在滾 → 先全部停下，再按一次才進商店
    case 'shop': game.leaveShop(); break;
    case 'daySlot':
      if (!view.slotDone) view.skipSlot();
      else if (net) { // 多人：按準備，等大家一起上班
        if (missedGo) { missedGo = false; game.continueSlot(); } // 斷線時大家已經開工：不用等，直接上班
        else if (!view.netWaiting && net.connected) { view.netWaiting = true; net.send('ready'); view.updateNet(); }
      }
      else game.continueSlot();
      break;
    case 'reward': if (!view.rewardDone) view.skipReward(); break;
    case 'lose': if (!net) restartRun(); else view.toggleLoseOverlay(); break; // 多人：被開除後觀戰，空白鍵收起 / 打開結算
  }
}

// 商店 / 週五升級：拉霸還在轉就先停下來看結果，不直接選
function choose(i) {
  if (game.mode === 'shiftChoice' && i < 2) game.chooseShift(i === 1);
  else if (game.mode === 'shop') game.buy(i);
  else if (game.mode === 'reward') {
    if (!view.rewardDone) view.skipReward();
    else game.chooseUpgrade(i);
  }
}
view.onSpace = () => { unlockAudio(); onSpace(); };
view.onChoose = (i) => { unlockAudio(); choose(i); };
view.onReroll = () => { unlockAudio(); game.reroll(); };

window.addEventListener('keydown', (e) => {
  if (e.target.closest?.('.lil-gui')) return; // 在調參面板裡打字，不要動到遊戲
  if (e.target.closest?.('#rankControls button') && ['Enter', 'NumpadEnter', 'Space', 'Tab'].includes(e.code)) return;
  if ((game.mode === 'play' && WORK_KEYS.includes(e.code))
      || ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'F1', 'F3', 'F4'].includes(e.code)) e.preventDefault();
  unlockAudio();
  if (e.repeat) return;
  if (menu.isOpen) { // 開頭視窗：只有房間裡的 B / N 加減 AI
    if (menu.screen === 'room' && (e.code === 'KeyB' || e.code === 'KeyN')) net.send(e.code === 'KeyB' ? 'addBot' : 'removeBot');
    return;
  }
  if (passUi.handleKey(e)) return; // 甩鍋：按住 G 瞄準、Esc 取消（單人、多人都一樣）
  const workWasHeld = keyboardWorkHeld() || touchWorkHeld || skin.held;
  keys.add(e.code);
  if (e.code === 'KeyP') view.togglePixel();
  if (crewPreview) return;
  if (e.code === 'KeyR' && !net) { restartRun(); return; } // R 一律從第 1 週週一重來；多人不能自己重來
  // 多人、還沒開始：B 加入 AI 玩家、N 移除
  if (net && !net.started && (e.code === 'KeyB' || e.code === 'KeyN')) net.send(e.code === 'KeyB' ? 'addBot' : 'removeBot');
  // 測試工具：F3 直接下班，F4 完成手上所有任務（多人時關掉）
  if (e.code === 'F3' && !net && !RELEASE) { e.preventDefault(); game.debugFinishDay(); return; }
  if (e.code === 'F4' && !net && !RELEASE) { e.preventDefault(); game.debugCompleteAll(); return; }
  // 教學提示顯示中（遊戲暫停）：空白鍵 / Enter / 工作鍵關掉提示，其他按鍵不動到遊戲
  if (view.tutorOpen) { // 上班、商店、週五升級都一樣：提示開著時按鍵只拿來關提示，不會誤買 / 直接離開商店
    if (WORK_KEYS.includes(e.code) || e.code === 'Space' || e.code === 'Enter') {
      if (game.mode === 'play' && WORK_KEYS.includes(e.code)) tutorialWorkLatch = true; // 關提示那一下不算按了工作鍵
      view.dismissTutor();
    }
    return;
  }
  if (game.mode !== 'play') {
    if (e.code === 'Space') { onSpace(); keys.delete('Space'); }
    const n = e.code.match(/^(?:Digit|Numpad)([1-9])$/);
    if (n) choose(+n[1] - 1);
    if (e.code === 'Digit0' && game.mode === 'shop') game.reroll();
    return;
  }
  if (e.code === 'F2') view.debug = !view.debug;
  if (e.code === 'KeyF') skin.holdPocket('keyboard');
  if (e.code === 'KeyQ' || e.code === 'Tab') game.cycleFocus();
  if (WORK_KEYS.includes(e.code) && !workWasHeld) workPressCount++;
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'KeyF') skin.releasePocket('keyboard');
  if (keys.delete(e.code) && WORK_KEYS.includes(e.code) && !keyboardWorkHeld() && !touchWorkHeld && !skin.held) {
    workReleased = true;
  }
});
window.addEventListener('blur', () => {
  keys.clear();
  workPressCount = 0;
  workReleased = false;
});

// 手機觸控（kayo）：左半邊虛擬搖桿，右下按鈕；非上班畫面點一下 = 空白鍵（商店 / 升級要點卡片）
// 只剩「工作」一顆大按鈕。「跑」（改成搖桿推到底）、「換一份」拿掉了（鍵盤 Shift / Q 還在）；
// 鏡頭遠近切換整個取消（按鈕和 C 鍵都沒有了）。角色預覽頁（?preview=crew）沒有按鈕
const BUTTONS = [{ key: 'work', label: '工作' }];
const touch = createTouchControls({
  buttons: crewPreview ? [] : BUTTONS,
  isPlaying: () => game.mode === 'play',
  canTap: () => !menu.isOpen && (['map', 'daySlot', 'lose', 'bell', 'bill'].includes(game.mode) || (game.mode === 'reward' && !view.rewardDone)),
  onTap: () => { unlockAudio(); onSpace(); },
});
function readTouch() {
  const tc = touch.poll();
  // 工作鈕的字跟著情境換：工作飛過來 = 彈回（甩鍋一律用搖桿）
  if (game.mode === 'play') {
    if (game.incoming?.length) touch.setLabel('work', '↩彈回', 'bounce');
    else touch.setLabel('work', game.management.action || '工作');
  }
  touchWorkHeld = tc.held.has('work');
  if (tc.pressed.size) unlockAudio();
  if (view.tutorOpen && tc.pressed.has('work')) {
    tutorialWorkLatch = true;
    view.dismissTutor();
  } else if (!view.tutorOpen && game.mode === 'play') {
    if (!keyboardWorkHeld() && !skin.held) {
      workPressCount += tc.pressCount.get('work') ?? 0;
      workReleased ||= tc.released.has('work') && !touchWorkHeld;
    }
  }
  return tc;
}

const passUi = createPassUi(game, view);
const skin = createGameSkin(game, view, document.getElementById('stage'), {
  work: () => {
    unlockAudio();
    if (view.tutorOpen) {
      tutorialWorkLatch = true;
      view.dismissTutor();
    } else if (!keyboardWorkHeld() && !touchWorkHeld) workPressCount++;
  },
  releaseWork: () => { if (!keyboardWorkHeld() && !touchWorkHeld) workReleased = true; },
  cycle: () => game.cycleFocus(),
});

const practiceCards = [PROBATION_TASKS, STAFF_TASKS, SENIOR_TASKS, LEAD_TASKS,
  ['assignWork'], ['assignWork', 'email', 'printData', 'bossConference']];
let selectedPracticeCards = preset?.[1];

function fitWorkTouchZone() {
  if (!touch.enabled) return;
  const tickets = document.getElementById('tickets');
  const top = game.management.canDelegate ? tickets.getBoundingClientRect().bottom : 0;
  document.getElementById('touch').style.setProperty('--touch-zone-top', `${Math.max(0, top)}px`);
}

function restartRun() {
  game.newRun();
  view.shownMode = null;
  if (!rankPractice) return;

  keys.clear();
  touch.poll();
  workPressCount = 0;
  workReleased = false;
  view.resetRankPractice();
  // 照正式流程套用上班加成，並先派一組所選職級的工作卡。
  game.toDaySlot();
  game.spinSlot();
  game.continueSlot();
  for (const type of selectedPracticeCards ?? practiceCards[game.practiceRank]) game.addTask(type, { urgency: 0 });
  requestAnimationFrame(fitWorkTouchZone);
}

if (rankPractice) {
  const controls = document.createElement('div');
  controls.id = 'rankControls';
  controls.setAttribute('role', 'group');
  controls.setAttribute('aria-label', '切換試玩職位');
  practiceCards.forEach((_, rank) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = RANKS[rank].name;
    button.setAttribute('aria-pressed', String(rank === game.practiceRank));
    button.addEventListener('click', () => {
      unlockAudio();
      button.blur();
      game.practiceRank = rank;
      selectedPracticeCards = null;
      restartRun();
      for (const [index, item] of [...controls.children].entries()) {
        item.setAttribute('aria-pressed', String(index === rank));
      }
    });
    controls.appendChild(button);
  });
  document.body.appendChild(controls);
  addEventListener('resize', () => requestAnimationFrame(fitWorkTouchZone));
  restartRun();
}
if (!rankPractice) addEventListener('resize', () => requestAnimationFrame(fitWorkTouchZone));
let canTapWorkCards = false;
let last = performance.now();
// 手機降到 30 fps：沒到間隔的 rAF 整幀跳過（遊戲更新 + 繪製都不做），last 只在真的處理時才更新，
// 所以 dt 仍是「距離上次處理」的真實時間（一樣上限 0.05），遊戲速度不變。
// 按鈕按下次數由 touch.poll / 事件累計到下次處理時才讀，不會掉。
const frameMs = quality.fps ? 1000 / quality.fps : 0;
// 分頁切到背景 / 回前景：回來時重設計時，避免第一幀拿到很大的 dt
document.addEventListener('visibilitychange', () => { last = performance.now(); });
function frame(now) {
  // 背景分頁：不更新、不繪製，只維持 rAF 排程（多數瀏覽器本來就會暫停 rAF）
  if (document.hidden) { requestAnimationFrame(frame); return; }
  // 提早 4ms 放行：60Hz 的 16.7ms 節拍才不會因為抖動剛好差一點而掉到 20 fps
  if (frameMs && now - last < frameMs - 4) { requestAnimationFrame(frame); return; }
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (canTapWorkCards !== game.management.canDelegate) {
    canTapWorkCards = game.management.canDelegate;
    requestAnimationFrame(fitWorkTouchZone);
  }
  const wasTutorial = !!view.tutorOpen;
  const tc = readTouch();
  const clamp1 = (v) => Math.max(-1, Math.min(1, v));
  const dx = clamp1((keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + tc.dx);
  const dy = clamp1((keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) + tc.dy);
  const held = keyboardWorkHeld() || tc.held.has('work') || skin.held;
  const work = held && !tutorialWorkLatch;
  if (tutorialWorkLatch) {
    if (!held) tutorialWorkLatch = false;
    workPressCount = 0;
    workReleased = false;
  }
  if ((view.tutorOpen || wasTutorial) && game.mode === 'play') {
    // 教學提示顯示中：遊戲暫停，這段時間按的工作鍵不算
    workPressCount = 0;
    workReleased = false;
  } else if (view.hitstop > 0) view.hitstop -= dt;
  else {
    // 跑步：按住 Shift；手機把移動搖桿推到底就自動跑（「跑」按鈕拿掉了），輕推 = 走路
    const run = keys.has('ShiftLeft') || keys.has('ShiftRight') || tc.run;
    game.update(dt, { dx, dy, work: !crewPreview && work, workPressed: workPressCount > 0,
      workPressCount, workReleased, run, pocket: skin.pocketHeld, exploreOnly: crewPreview });
    if (crewPreview) updateCrewPatrol(dt);
    workPressCount = 0;
    workReleased = false;
  }
  const events = game.drainEvents();
  if (net) {
    for (const e of events) {
      if (e.type === 'passRemote' || e.type === 'bounced') net.send('pass', { to: e.to, task: e.job });
      if (e.type === 'hospital') net.send('status', { s: netStatus() }); // 住院：馬上讓大家知道（不送 out，明天照常上班）
      if (e.type === 'gameOver' && game.over !== 'win') { net.send('out'); net.send('status', { s: netStatus() }); }
    }
  }
  view.play(events);
  // 畫面跟著遊戲階段切換（地圖 / 拉霸 / 上班 / 商店 / 週五升級 / 送醫院・開除）
  if (game.mode !== view.shownMode) view.showStage();
  view.menuCovers = menu.isOpen && menu.screen === 'main'; // 主選單是整張不透明的圖：底下的 3D 不用畫
  view.update(dt);
  skin.update(events, dt);
  passUi.update();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__game = game;
window.__view = view;
