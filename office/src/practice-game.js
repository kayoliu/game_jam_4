// 純規則：不依賴 PixiJS。座標單位 = 背景圖像素（1376x768），y 是角色腳底。

export const W = 1376;
export const H = 768;

// 所有平衡數值集中在這裡
export const TUNE = {
  daySeconds: 120,          // 09:00 → 18:00 的實際秒數
  staminaStart: 70,
  staminaIdleMax: 80,       // 體力 ≥ 這個值 = 太閒，完成工作沒有薪水
  drainHit: 1.4,            // 每次成功操作扣體力
  drainMiss: 1.5,           // 按歪扣體力
  drainWalk: 0.6,           // 走路每秒扣體力
  drainOverload: 0.2,       // 手上工作超過 overloadFrom 份後，每多一份每秒再扣
  overloadFrom: 3,
  tooMuchAt: 6,             // 工作單 ≥ 這個數量進入 TOO MUCH 狀態
  regenIdle: 1.2,           // 沒在工作時每秒回體力
  regenSlack: 14,           // 摸魚每秒回體力
  slackExpectDrop: 3,       // 摸魚每秒降老闆期待
  coffeeTime: 10,           // 咖啡期間每次操作算兩下
  coffeeDrainMul: 1.5,
  missLock: 0.3,            // 按歪後鎖住的秒數（防亂按）
  // 壓力：工作堆著會漲，完成工作會降
  stressPerTask: 0.18,
  stressFrom: 3,
  stressTooMuch: 1.0,
  stressDone: { code: 12, report: 18, call: 9, email: 12, filing: 18, client: 9, documentReport: 18, printData: 9, expense: 12,
    clearBugs: 12, reviseAgain: 18, stampFiles: 12 },
  stressFail: 10,
  stressCaught: 8,
  stressSlack: 4,
  stressCoffee: 6,
  stressMiss: 2,
  failPerf: 8,
  perfOvernight: 50,       // 每晚考績回復
  caughtPerf: 8,
  expectPerTask: 2.5,        // 會再乘上連擊倍率
  // 波次
  bossFirst: 3,
  bossWarn: 2,              // 老闆出門前幾秒開始預告
  bossInterval: [16, 9],    // 期待 0% → 100% 時兩波之間的間隔
  waveBase: 2,
  wavePerExpect: 45,        // 期待每多這麼多 %，一波多 1 份
  phoneFirst: 7,
  phoneInterval: [18, 10],
  deadlineMul: [1, 0.6],
  lunch: [180, 240],        // 12:00–13:00（09:00 起算的分鐘）：老闆出去吃飯
  rushFrom: 360,            // 15:00 起下午衝刺：每波多 1 份
  // 連擊
  comboKeep: 9,             // 這麼多秒內沒推進任何工作，連擊就斷
  comboTiers: [[10, 3], [6, 2], [3, 1.5]],
  // 拒絕：老闆剛丟下來、人還在外面時，可以當面推掉這一波的工作
  refusePerf: 3,            // 第 n 次推掉扣 n × 這個值的考績（越推越難看）
  refuseExpect: 6,          // 推掉一份，老闆期待降這麼多
  refuseStress: 2,          // 當面拒絕有點尷尬
  // 甩鍋：站到同事旁邊把工作丟給他（怨氣上限依個性，見 TRAITS）
  grudgeCool: 22,           // 每過這麼多秒，怨氣消 1
  grudgeReturn: 2,          // 怨氣爆發時丟回幾份（都是 ⚡急）
  passCaughtPerf: 6,        // 甩鍋被老闆看到扣考績
  passCaughtExpect: 5,
  // 爛攤子：逾期的工作先冒煙一陣子才真的扣分，這段時間可以甩給同事
  messTime: 4,              // 冒煙幾秒
  messGrudge: 2,            // 甩爛攤子一次加幾格怨氣（普通工作是 1）
  messCaughtMul: 2,         // 甩爛攤子被老闆抓到，懲罰倍率
  // 抓耙子告狀
  snitchPerf: 4,            // 告一次扣考績（爛攤子 ×2）
  snitchExpect: 6,          // 老闆期待上升
};

// 同事個性：每種都有規則上的差異，讓「甩給誰」變成要想的事
// grudgeMax = 怨氣上限（滿了丟回急件）；workEvery = 幾秒消化掉自己工作堆裡的一份
export const TRAITS = {
  pushover: { label: '老好人', icon: '😇', desc: '很能忍（怨氣 6 格），但自己手上堆到 4 份會崩潰，全部變急件丟回給你',
    grudgeMax: 6, workEvery: 9, breakAt: 4, breakOut: 15 },
  snitch:   { label: '抓耙子', icon: '🤭', desc: '收得下，但常去跟老闆告狀（甩爛攤子更容易被告）',
    grudgeMax: 4, workEvery: 6, snitch: 0.35, snitchMess: 0.7 },
  rookie:   { label: '新人',   icon: '🐣', desc: '什麼都收、不會生氣，但常搞砸，做壞的會變爛攤子飛回來',
    grudgeMax: Infinity, workEvery: 8, fail: 0.45, failMess: 0.8 },
};

// 同事：可以甩鍋的對象。x, y = 站的位置（腳底）
export const COWORKERS = [
  { id: 'aming', name: '阿明', trait: 'pushover', x: 200, y: 322, r: 55, shirt: 0x6d8b74, hair: 0x2a1d14 },
  { id: 'mei',   name: '小美', trait: 'snitch',   x: 600, y: 322, r: 55, shirt: 0xc77d9b, hair: 0x6b3b22 },
  { id: 'chen',  name: '小陳', trait: 'rookie',   x: 440, y: 586, r: 50, shirt: 0xe8c547, hair: 0x1d1a17 },
];
const LINES_PASS = ['蛤…好啦', '我也很忙欸', '又是我？', '這次就算了', '你欠我一次'];
const LINES_RETURN = ['這些還你！', '我不是你的垃圾桶', '自己的工作自己做！', '老闆，這是他的'];
const LINES_REFUSE = ['蛤？你說什麼？', '…好吧，我找別人', '年輕人不要挑工作', '你很有個性嘛'];
const LINES_MESS = ['這都燒起來了吧？！', '為什麼是我背鍋…', '你是不是故意的', '我記住了喔'];
const LINES_PUSHOVER = ['好啊，沒問題', '放著吧，我來', '應該…還做得完', '你也辛苦了'];
const LINES_SNITCH = ['老闆～他又丟工作給我', '老闆，這不是我的耶', '我只是說實話喔', '老闆你要不要看一下'];
const LINES_ROOKIE = ['好的前輩！', '我會努力的！', '這個要怎麼做…？', '交給我吧！（大概）'];
const LINES_ROOKIE_FAIL = ['前輩…我好像搞砸了', '對不起！這個壞掉了', '它自己燒起來的…', '我不知道怎麼辦…'];
const LINES_BREAK = ['我受夠了！！！', '全部還給你！', '我也是人啊！', '今天我不幹了'];

export const STATIONS = {
  pc:      { name: '你的電腦', icon: '💻', x: 385,  y: 312, r: 50, color: 0x4fc3f7 },
  printer: { name: '印表機',   icon: '🖨️', x: 290,  y: 570, r: 55, color: 0xffb74d },
  phone:   { name: '電話',     icon: '📞', x: 955,  y: 615, r: 55, color: 0x81c784 },
  boss:    { name: '交給老闆', icon: '🚪', x: 985,  y: 300, r: 50, color: 0xe57373 },
  cooler:  { name: '摸魚',     icon: '💧', x: 1005, y: 425, r: 42, color: 0x90caf9 },
  coffee:  { name: '咖啡',     icon: '☕', x: 1225, y: 500, r: 45, color: 0xa1887f },
};

const OFFICE_STATIONS = {
  ...STATIONS,
  pc: { ...STATIONS.pc, name: '電腦', icon: '✉️' },
  cabinet: { name: '檔案櫃', icon: '📁', x: 790, y: 240, r: 35, color: 0xffca72 },
};

// 每個工作站的節奏：speed = 指針每秒掃過幾趟，zone = 綠區寬，perfect = 金區寬
export const METERS = {
  pc:      { speed: 1.5,  zone: 0.26, perfect: 0.07 },
  printer: { speed: 1.0,  zone: 0.32, perfect: 0.09 },
  phone:   { speed: 1.25, zone: 0.28, perfect: 0.08 },
  boss:    { speed: 0.8,  zone: 0.40, perfect: 0.12 },
};

// hits = 每一步要成功幾下（Perfect 算兩下）
export const TASK_TYPES = {
  code:   { name: '寫程式', icon: '💻', steps: ['pc'],                    hits: [4],       pay: 300, deadline: 30 },
  report: { name: '做報告', icon: '📄', steps: ['pc', 'printer', 'boss'], hits: [2, 2, 1], pay: 500, deadline: 40 },
  call:   { name: '回電話', icon: '📞', steps: ['phone'],                 hits: [3],       pay: 200, deadline: 15 },
  email:  { name: '回覆 Email', icon: OFFICE_STATIONS.pc.icon, steps: ['pc'], hits: [1], pay: 300, deadline: 30 },
  filing: { name: '整理資料', icon: OFFICE_STATIONS.cabinet.icon, steps: ['cabinet'], hits: [1], pay: 500, deadline: 40 },
  client: { name: '聯絡客戶', icon: OFFICE_STATIONS.phone.icon, steps: ['phone'], hits: [1], pay: 200, deadline: 15 },
  documentReport: { name: '製作報告', icon: '📄', steps: ['pc'], hits: [1], pay: 500, deadline: 40 },
  printData: { name: '列印資料', icon: OFFICE_STATIONS.printer.icon, steps: ['printer'], hits: [1], pay: 200, deadline: 30 },
  expense: { name: '核銷費用', icon: '🧾', steps: ['pc'], hits: [1], pay: 300, deadline: 30 },
  clearBugs: { name: '清除 BUG', icon: '🐛', steps: ['pc'], hits: [1], pay: 300, deadline: 35 },
  reviseAgain: { name: '再改一版', icon: '↻', steps: ['pc'], hits: [1], pay: 500, deadline: 35 },
  stampFiles: { name: '處理文件', icon: '📑', steps: ['cabinet'], hits: [1], pay: 300, deadline: 35 },
};
const OFFICE_TASK_TYPES = { code: 'email', report: 'filing', call: 'client' };
export const PROBATION_TASKS = Object.values(OFFICE_TASK_TYPES);

export const SENIOR_MINIGAMES = {
  duration: 6,
  perfectTime: 4,
  reactionGrace: 0.18,
  restartQuiet: 0.45,
  eventWindow: [0.9, 3.4],
  feedbackTime: 0.45,
  resumeTime: 0.25,
  tapFeedbackTime: 0.18,
  iconLimit: 5,
  clearBugs: {
    mash: true, initial: [8, 10], stressExtra: 2, programs: [1, 2], stressPrograms: 1,
    programHold: [0.6, 0.8], wrongProgramBugs: 2,
    eventChance: 0.18, stressEventChance: 0.22, addedBugs: [1, 2],
  },
  reviseAgain: {
    mash: true, perPress: 12, decay: 5, stressDecay: 0.6,
    eventChance: 0.3, stressEventChance: 0.35, setback: 15,
    firstReviewWindow: [0.65, 1.1], firstReviewProgress: 50, reviewHold: 0.8,
    wrongReviewProgress: 5, stressExtraReviewChance: 0.7, extraReviewGap: [0.65, 1.05],
  },
  stampFiles: {
    mash: true, initial: [4, 5], stressExtra: 1, stampRange: [1, 3],
    stressExtraStampChance: 0.45, maxTotalStamps: 15, fileHold: [0.4, 0.5],
  },
};
export const SENIOR_TASKS = ['clearBugs', 'reviseAgain', 'stampFiles'];

export const WORK_MINIGAMES = {
  duration: 3,
  kpi: { base: 1, multiplier: { good: 1, perfect: 2 } },
  email: { speed: 2.6, stressSpeed: 0.8, goodWidth: 0.62, perfectWidth: 0.2 },
  filing: { speed: 0.75, stressSpeed: 0.9, sweepWidths: 1.2, goodOverlap: 0.48, perfectOverlap: 0.88 },
  client: { speed: 0.85, stressSpeed: 0, goodWidth: 0.32, perfectWidth: 0.1, stressZoneScale: 0.55 },
  documentReport: {
    hold: true, duration: 5, perfectTime: 3.4, progressSpeed: 0.56,
    heatSpeed: 0.78, coolingSpeed: 0.85, stressHeat: 0.55, warningHeat: 0.8,
  },
  printData: { hold: true, duration: 5, speed: 2.25, stressSpeed: 0.55, targetRange: [3, 8], increment: 1, tolerance: 1 },
  expense: { hold: true, duration: 5, speed: 18, stressSpeed: 0.55, targetRange: [280, 620], increment: 10, tolerance: 20 },
  clearBugs: SENIOR_MINIGAMES.clearBugs,
  reviseAgain: SENIOR_MINIGAMES.reviseAgain,
  stampFiles: SENIOR_MINIGAMES.stampFiles,
};
export const STAFF_TASKS = ['documentReport', 'printData', 'expense'];

export function filingOffset(pos) {
  return (pos * 2 - 1) * WORK_MINIGAMES.filing.sweepWidths;
}

// 緊急層級：越急截止越短，但薪水、降壓力、逾期懲罰都越大
export const URGENCY = [
  { name: '普通', icon: '',   color: 0x3b3326, deadline: 1,    pay: 1,   stress: 1,   fail: 1 },
  { name: '急',   icon: '⚡', color: 0xff9800, deadline: 0.8,  pay: 1.5, stress: 1.5, fail: 1.3 },
  { name: '超急', icon: '🔥', color: 0xe53935, deadline: 0.65, pay: 2,   stress: 2,   fail: 1.6 },
];

export const DAY_NAMES = ['週一', '週二', '週三', '週四', '週五'];

// 下班後三選一的升級：每個都有好處，也都有代價（讓老闆更期待，或別的副作用）
export const UPGRADES = {
  monitor:    { icon: '🖥️', name: '第二台螢幕', good: '電腦計時條綠區 +40%',     bad: '老闆期待每天 +10',        apply: (m) => { m.zone.pc *= 1.4; m.expectStart += 10; } },
  chair:      { icon: '🛞', name: '滑輪椅',     good: '移動速度 +25%',           bad: '老闆期待每天 +5',         apply: (m) => { m.speed *= 1.25; m.expectStart += 5; } },
  headphones: { icon: '🎧', name: '降噪耳機',   good: '壓力上升 -30%',           bad: '老闆來襲預告只剩 0.8 秒',  apply: (m) => { m.stressGain *= 0.7; m.warn = 0.8; } },
  printer:    { icon: '🖨️', name: '新印表機',   good: '印表機少按 1 下、綠區 +30%', bad: '老闆期待每天 +8',       apply: (m) => { m.printerHits -= 1; m.zone.printer *= 1.3; m.expectStart += 8; } },
  energy:     { icon: '🥤', name: '能量飲料',   good: '咖啡效果時間 ×2',         bad: '每杯咖啡壓力再 +8',       apply: (m) => { m.coffeeTime *= 2; m.coffeeStress += 8; } },
  postit:     { icon: '📝', name: '便利貼牆',   good: '所有截止時間 +15%',       bad: '老闆期待每天 +10',        apply: (m) => { m.deadline *= 1.15; m.expectStart += 10; } },
  ergo:       { icon: '💺', name: '人體工學椅', good: '每下操作體力消耗 -35%',   bad: '體力 ≥ 70 就算太閒',      apply: (m) => { m.drainHit *= 0.65; m.idleMax -= 10; } },
  scapegoat:  { icon: '🐐', name: '甩鍋話術',   good: '逾期扣考績減半',          bad: '逾期壓力 ×1.5',           apply: (m) => { m.failPerf *= 0.5; m.failStress *= 1.5; } },
  timemgmt:   { icon: '⏱️', name: '時間管理課', good: '連擊多撐 4 秒',           bad: '每完成一份，老闆期待再 +1', apply: (m) => { m.comboKeep += 4; m.expectPerTask += 1; } },
  sofa:       { icon: '🛋️', name: '茶水間沙發', good: '摸魚回體力 +50%',         bad: '摸魚被抓扣考績 ×2',       apply: (m) => { m.slackRegen *= 1.5; m.caughtPerf *= 2; } },
};

function computeMods(ids) {
  const m = {
    zone: { pc: 1, printer: 1, phone: 1, boss: 1 }, speed: 1, stressGain: 1, printerHits: 0,
    coffeeTime: 1, coffeeStress: 0, deadline: 1, drainHit: 1, idleMax: 0, failPerf: 1, failStress: 1,
    comboKeep: 0, expectPerTask: 0, warn: null, expectStart: 0, slackRegen: 1, caughtPerf: 1,
  };
  for (const id of ids) UPGRADES[id].apply(m);
  return m;
}

// 家具碰撞框 [x, y, w, h]
export const OBSTACLES = [
  [62, 60, 628, 232],    // 上排辦公桌
  [72, 282, 56, 60],     // 左上垃圾桶
  [62, 345, 425, 205],   // 中排辦公桌
  [490, 418, 52, 62],    // 中間垃圾桶
  [695, 140, 55, 62],    // 上方垃圾桶
  [755, 60, 138, 150],   // 檔案櫃
  [830, 210, 62, 88],    // 盆栽
  [893, 60, 420, 210],   // 老闆辦公室牆
  [1240, 210, 70, 95],   // 盆栽
  [1035, 300, 68, 170],  // 飲水機
  [1108, 405, 55, 62],   // 垃圾桶
  [1165, 310, 148, 165], // 咖啡櫃
  [1255, 458, 58, 82],   // 盆栽
  [995, 522, 210, 180],  // 電話桌
  [1240, 615, 72, 105],  // 盆栽
  [165, 582, 182, 140],  // 印表機
  [345, 618, 205, 105],  // 下方層架
  [555, 660, 60, 62],    // 下方垃圾桶
  [62, 615, 75, 105],    // 左下盆栽
];
const BOUNDS = { x0: 70, x1: 1312, y0: 140, y1: 712 };
const FOOT_W = 24, FOOT_H = 12;

export const BOSS_DOOR = { x: 985, y: 290 };
const BOSS_DROP = { x: 470, y: 312 };

const LINES_NORMAL = ['這個今天要！', '順便幫我弄一下', '客戶在催了', '很簡單吧？', '下班前給我'];
const LINES_HIGH = ['你這麼快，再多做點', '既然你有空…', '這些也交給你', '年輕人要多磨練', '我相信你可以的'];
const LINES_TOO_MUCH = ['還沒好？', '效率呢？', '別人都做得完', '這不是加班，是熱情'];
const LINES_RUSH = ['下班前全部要！', '客戶突然要改', '明天一早要用', '今天大家辛苦一下'];

const lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const randomInt = ([min, max]) => min + Math.floor(Math.random() * (max - min + 1));
const randomTime = ([min, max]) => lerp(min, max, Math.random());

export class Game {
  constructor({ officeTasks = false, practicePool = null } = {}) {
    this.officeTasks = officeTasks;
    this.practicePool = practicePool;
    this.stations = officeTasks ? OFFICE_STATIONS : STATIONS;
    this.newRun();
  }

  // 新的一輪：從第 1 週週一開始
  newRun() {
    this.week = 1;
    this.day = 1;               // 1 = 週一 … 5 = 週五
    this.perf = 100;            // 考績整週累計
    this.totalMoney = 0;
    this.upgrades = [];
    this.carry = { stamina: TUNE.staminaStart, stress: 0, expect: 10 };
    this.reset();
  }

  get level() { return (this.week - 1) * 5 + (this.day - 1); } // 第幾天（0 起算），難度用
  get friday() { return this.day === 5; }
  get dayName() { return DAY_NAMES[this.day - 1]; }
  // 目前畫面該顯示什麼：intro = 上班前、play、shop = 下班選升級、lose
  get mode() { return !this.started ? 'intro' : !this.over ? 'play' : this.over === 'win' ? 'shop' : 'lose'; }

  // 重置當天狀態（考績、升級、週數保留）
  reset() {
    this.started = false;
    this.over = null;           // null | 'win' | 'fired' | 'hospital' | 'breakdown'
    this.time = 0;
    this.mod = computeMods(this.upgrades);
    this.player = { x: 690, y: 420, facing: 1, moving: false, working: null };
    this.stamina = this.carry.stamina; // 體力
    this.stress = this.carry.stress;   // 壓力
    this.expect = clamp(this.carry.expect + this.mod.expectStart, 0, 95); // 老闆期待值
    this.expectStartToday = this.expect;
    this.offer = [];
    this.money = 0;
    this.doneCount = 0;
    this.unpaidCount = 0;
    this.peakTasks = 0;
    this.perfects = 0;
    this.tasks = [];
    this.nextId = 1;
    this.focusId = null;
    this.coffeeBuff = 0;
    this.coffeeProgress = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboTimer = 0;
    this.meter = null;          // 計時條：{ station, taskId, pos, dir, zoneStart, lock }
    this.minigame = null;
    this.workRetryLock = 0;
    this.seniorQuiet = 0;
    this.phase = 'morning';     // morning | lunch | afternoon | rush
    this.wave = 0;
    this.phoneTimer = TUNE.phoneFirst;
    this.boss = { state: 'inside', x: BOSS_DOOR.x, y: BOSS_DOOR.y, timer: TUNE.bossFirst, wait: 0, warned: false, caughtThisTrip: false, facing: -1 };
    this.refused = 0;           // 今天推掉幾份
    this.passed = 0;            // 今天甩鍋幾份
    this.dumped = 0;            // 今天甩掉幾個爛攤子
    // pile = 同事自己手上的工作（被你甩過去的），會慢慢消化；out = 崩潰中，暫時不收工作
    this.coworkers = COWORKERS.map((c) => {
      const tr = TRAITS[c.trait];
      return { ...c, tr, grudgeMax: tr.grudgeMax, grudge: 0, cool: 0, pile: [], workT: tr.workEvery, out: 0 };
    });
    this.events = [];
  }

  // 下班後：三選一
  rollOffer() {
    const pool = Object.keys(UPGRADES).filter((id) => !this.upgrades.includes(id));
    const src = pool.length >= 3 ? pool : Object.keys(UPGRADES);
    const out = [];
    while (out.length < 3) {
      const id = pick(src);
      if (!out.includes(id)) out.push(id);
    }
    this.offer = out;
  }

  chooseUpgrade(i) {
    if (this.mode !== 'shop' || !this.offer[i]) return false;
    this.upgrades.push(this.offer[i]);
    // 睡一覺：體力回一些、壓力消一些，老闆期待留一部分到明天
    this.carry = {
      stamina: clamp(this.stamina + 45, 50, 75),
      stress: this.stress * 0.15,
      expect: 5 + this.expect * 0.2 + this.level * 3,
    };
    this.perf = Math.min(100, this.perf + TUNE.perfOvernight); // 睡一覺，考績回一點
    this.day++;
    if (this.day > 5) { this.day = 1; this.week++; }
    this.reset();
    return true;
  }

  // 每週越來越難；週五大老闆視察
  get diff() {
    const L = this.level;
    return {
      deadline: Math.max(0.75, 1.1 - 0.03 * L) * (this.friday ? 0.9 : 1),
      interval: Math.max(0.7, 1.1 - 0.04 * L),
      waveExtra: Math.floor(L / 4) + (this.friday ? 1 : 0),
    };
  }

  addStress(v) { this.stress += v > 0 ? v * this.mod.stressGain : v; }
  needHits(t) {
    const base = TASK_TYPES[t.type].hits[t.step];
    return TASK_TYPES[t.type].steps[t.step] === 'printer' ? Math.max(1, base + this.mod.printerHits) : base;
  }

  get idle() { return this.stamina >= TUNE.staminaIdleMax + this.mod.idleMax; }
  get tooMuch() { return this.tasks.length >= TUNE.tooMuchAt; }
  get load() { return this.tasks.length / TUNE.tooMuchAt; }
  get minutes() { return (this.time / TUNE.daySeconds) * 540; }
  get comboMult() {
    for (const [n, m] of TUNE.comboTiers) if (this.combo >= n) return m;
    return 1;
  }

  clock() {
    const m = 9 * 60 + Math.floor(this.minutes);
    return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  }

  emit(type, data = {}) { this.events.push({ type, ...data }); }
  drainEvents() { const e = this.events; this.events = []; return e; }

  stationAt(x, y) {
    for (const [id, s] of Object.entries(this.stations)) {
      if (Math.hypot(x - s.x, y - s.y) <= s.r) return id;
    }
    return null;
  }

  coworkerAt(x, y) {
    return this.coworkers.find((c) => Math.hypot(x - c.x, y - c.y) <= c.r) ?? null;
  }

  pendingAt(stationId) {
    return this.tasks.filter((t) => !t.mess && TASK_TYPES[t.type].steps[t.step] === stationId).length;
  }

  rollUrgency() {
    const r = Math.random(), e = this.expect / 100;
    if (r < 0.03 + 0.15 * e) return 2;
    if (r < 0.25 + 0.25 * e) return 1;
    return 0;
  }

  // 工作站上的候選工作：先比緊急層級，再比剩餘時間
  // 爛攤子不能再做，只能在同事旁邊甩掉（排最前面）
  candidatesAt(stationId) {
    const atCoworker = stationId === 'coworker';
    return this.tasks
      .filter((t) => atCoworker || (!t.mess && TASK_TYPES[t.type].steps[t.step] === stationId))
      .sort((a, b) => (atCoworker ? (b.mess ? 1 : 0) - (a.mess ? 1 : 0) : 0) || b.urgency - a.urgency || a.timeLeft - b.timeLeft);
  }

  get messes() { return this.tasks.filter((t) => t.mess); }

  // 現在站的地方：工作站 id，或站在同事旁邊時是 'coworker'
  here() {
    const p = this.player;
    return this.stationAt(p.x, p.y) ?? (this.coworkerAt(p.x, p.y) ? 'coworker' : null);
  }

  focusTask() {
    const here = this.here();
    if (!here) return null;
    const c = this.candidatesAt(here);
    return c.find((t) => t.id === this.focusId) ?? c[0] ?? null;
  }

  cycleFocus() {
    const here = this.here();
    const c = here ? this.candidatesAt(here) : [];
    if (c.length < 2) return;
    const cur = this.focusTask();
    this.focusId = c[(c.indexOf(cur) + 1) % c.length].id;
    this.minigame = null;
    this.emit('focus');
  }

  addTask(type, opts = {}) {
    const def = TASK_TYPES[type];
    const urgency = opts.urgency ?? this.rollUrgency();
    const deadline = def.deadline * URGENCY[urgency].deadline * lerp(TUNE.deadlineMul[0], TUNE.deadlineMul[1], this.expect / 100) * this.diff.deadline * this.mod.deadline;
    const t = { id: this.nextId++, type, urgency, step: 0, progress: 0, deadline, timeLeft: deadline, wave: opts.wave ?? 0, from: opts.from ?? null };
    const cfg = WORK_MINIGAMES[type];
    if (cfg?.targetRange) {
      const [min, max] = cfg.targetRange;
      const first = Math.ceil(min / cfg.increment);
      const last = Math.floor(max / cfg.increment);
      t.target = (first + Math.floor(Math.random() * (last - first + 1))) * cfg.increment;
    }
    this.tasks.push(t);
    this.peakTasks = Math.max(this.peakTasks, this.tasks.length);
    this.emit('taskAdded', { task: t });
    if (this.tasks.length === TUNE.tooMuchAt) this.emit('tooMuch');
    return t;
  }

  assignTask(type, opts) {
    const assigned = this.officeTasks ? OFFICE_TASK_TYPES[type] ?? type : type;
    if (this.practicePool && !this.practicePool.includes(assigned)) return;
    return this.addTask(assigned, opts);
  }

  loadPracticeCards(types) {
    const station = this.stations[TASK_TYPES[types[0]].steps[0]];
    Object.assign(this.player, { x: station.x, y: station.y, moving: false, working: null });
    this.tasks.length = 0;
    this.meter = this.minigame = null;
    this.workRetryLock = this.seniorQuiet = 0;
    for (const type of types) this.addTask(type, { urgency: 0 });
    this.focusId = this.tasks[0].id;
  }

  blocked(x, y) {
    if (x < BOUNDS.x0 || x > BOUNDS.x1 || y < BOUNDS.y0 || y > BOUNDS.y1) return true;
    const l = x - FOOT_W / 2, r = x + FOOT_W / 2, t = y - FOOT_H, b = y;
    for (const [ox, oy, ow, oh] of OBSTACLES) {
      if (r > ox && l < ox + ow && b > oy && t < oy + oh) return true;
    }
    return false;
  }

  // ---------- 計時條 ----------
  startMinigame(task, station, work = true) {
    const difficulty = clamp(this.stress / 100, 0, 1);
    this.focusId = task.id;
    this.minigame = { task, station, difficulty, elapsed: 0, pos: 0 };
    const cfg = WORK_MINIGAMES[task.type];
    if (cfg.mash) {
      this.startSeniorMinigame(this.minigame, cfg);
    } else if (cfg.hold) {
      Object.assign(this.minigame, { ready: !work, charging: false, progress: 0, heat: 0, units: 0, value: 0 });
    }
  }

  startSeniorMinigame(m, cfg) {
    const type = m.task.type;
    const target = cfg.initial ? randomInt(cfg.initial) + Math.round(cfg.stressExtra * m.difficulty) : 100;
    Object.assign(m, {
      target, value: 0, mistakes: 0, stopUntil: 0, graceUntil: 0,
      goUntil: 0, noticeUntil: 0, lastPress: -Infinity,
      eventAt: cfg.eventChance && Math.random() < cfg.eventChance + cfg.stressEventChance * m.difficulty
        ? randomTime(SENIOR_MINIGAMES.eventWindow) : Infinity,
    });
    if (type === 'clearBugs') {
      m.value = target;
      m.removed = 0;
      const count = Math.min(target - 1, randomInt(cfg.programs) + Math.round(cfg.stressPrograms * m.difficulty));
      // 每區段抽一個位置，讓正常程式分散在不同 BUG 之間。
      m.programs = Array.from({ length: count }, (_, i) => randomInt([
        1 + Math.floor(i * (target - 1) / count), Math.floor((i + 1) * (target - 1) / count),
      ]));
    } else if (type === 'reviseAgain') {
      m.reviewAt = randomTime(cfg.firstReviewWindow);
      m.reviews = 0;
      m.extraReview = Math.random() < cfg.stressExtraReviewChance * m.difficulty;
    } else {
      const [minStamps, maxStamps] = cfg.stampRange;
      let stampBudget = Math.max(cfg.maxTotalStamps, target * minStamps);
      m.stampTargets = Array.from({ length: target }, (_, i) => {
        const stamps = randomInt(cfg.stampRange);
        const reserve = (target - 1 - i) * minStamps;
        const required = Math.min(maxStamps, stampBudget - reserve,
          stamps + Number(Math.random() < cfg.stressExtraStampChance * m.difficulty));
        stampBudget -= required;
        return required;
      });
      m.stamps = 0;
    }
  }

  minigameZones(m) {
    const cfg = WORK_MINIGAMES[m.task.type];
    if (m.task.type === 'client') {
      const scale = 1 - cfg.stressZoneScale * m.difficulty;
      const goodHalf = clamp(cfg.goodWidth * scale / 2, 0, 0.5);
      const perfectHalf = clamp(cfg.perfectWidth * scale / 2, 0, goodHalf);
      return { z0: 0.5 - goodHalf, z1: 0.5 + goodHalf, p0: 0.5 - perfectHalf, p1: 0.5 + perfectHalf };
    }
    const perfectWidth = Math.min(1, cfg.perfectWidth);
    const goodWidth = clamp(cfg.goodWidth * this.mod.zone.pc, perfectWidth, 1);
    return { z0: 1 - goodWidth, z1: 1, p0: 1 - perfectWidth, p1: 1 };
  }

  minigameGrade(m) {
    if (m.task.type === 'filing') {
      const cfg = WORK_MINIGAMES.filing;
      const overlap = Math.max(0, 1 - Math.abs(filingOffset(m.pos)));
      return overlap >= cfg.perfectOverlap ? 'perfect' : overlap >= cfg.goodOverlap ? 'good' : 'miss';
    }
    const { z0, z1, p0, p1 } = this.minigameZones(m);
    return m.pos >= p0 && m.pos <= p1 ? 'perfect' : m.pos >= z0 && m.pos <= z1 ? 'good' : 'miss';
  }

  updateMinigame(dt, input) {
    const m = this.minigame;
    const { task } = m;
    // 工作卡先逾期時，由原本的爛攤子流程接手。
    if (!this.tasks.includes(task) || task.mess || task.timeLeft <= dt) {
      this.minigame = null;
      return;
    }
    const cfg = WORK_MINIGAMES[task.type];
    m.elapsed += dt;
    const duration = cfg.mash ? SENIOR_MINIGAMES.duration : cfg.duration ?? WORK_MINIGAMES.duration;
    if (m.elapsed >= duration) {
      this.finishMinigame(m, 'miss');
    } else if (cfg.mash) {
      this.updateMashMinigame(m, cfg, dt, input.workPressCount ?? Number(!!input.workPressed));
    } else if (cfg.hold) {
      this.updateHeldMinigame(m, cfg, dt, input);
    } else if (input.workPressed) {
      this.finishMinigame(m, this.minigameGrade(m));
    } else {
      const phase = m.elapsed * cfg.speed * (1 + cfg.stressSpeed * m.difficulty);
      m.pos = 1 - Math.abs(1 - phase % 2);
    }
  }

  updateMashMinigame(m, cfg, dt, presses) {
    const type = m.task.type;
    if (m.stopUntil) this.updateSeniorStop(m, cfg, dt, presses);
    else if (type === 'clearBugs') this.updateBugTargets(m, cfg, presses);
    else if (type === 'reviseAgain') this.updateRevision(m, cfg, dt, presses);
    else this.updateDocumentStamps(m, cfg, presses);
  }

  stopSeniorWork(m, duration) {
    m.stopUntil = m.elapsed + duration;
    m.graceUntil = m.elapsed + SENIOR_MINIGAMES.reactionGrace;
    m.stopMistake = false;
    m.noticeUntil = 0;
  }

  showSeniorNotice(m, text) {
    m.notice = text;
    m.noticeUntil = m.elapsed + SENIOR_MINIGAMES.feedbackTime;
  }

  completeSeniorWork(m) {
    const grade = m.mistakes === 0 && m.elapsed <= SENIOR_MINIGAMES.perfectTime ? 'perfect' : 'good';
    this.finishMinigame(m, grade);
  }

  updateBugTargets(m, cfg, presses) {
    for (let i = 0; i < presses; i++) {
      m.lastPress = m.elapsed;
      m.value--;
      m.removed++;
      if (m.value === 0) {
        this.completeSeniorWork(m);
        return;
      }
      if (m.removed === m.programs[0]) {
        m.programs.shift();
        this.stopSeniorWork(m, randomTime(cfg.programHold));
        return;
      }
    }
    if (m.mistakes === 0 && m.elapsed >= Math.max(m.eventAt, m.goUntil)) {
      m.eventAt = Infinity;
      const added = randomInt(cfg.addedBugs);
      m.value += added;
      this.showSeniorNotice(m, `+BUG ×${added}`);
    }
  }

  updateRevision(m, cfg, dt, presses) {
    m.value = Math.max(0, m.value - cfg.decay * (1 + cfg.stressDecay * m.difficulty) * dt);
    for (let i = 0; i <= presses; i++) {
      if (m.elapsed >= m.reviewAt || (m.reviews === 0 && m.value >= cfg.firstReviewProgress)) {
        m.reviews++;
        m.reviewAt = Infinity;
        this.stopSeniorWork(m, cfg.reviewHold);
        return;
      }
      if (i === presses) break;
      m.lastPress = m.elapsed;
      m.value = Math.min(m.target, m.value + cfg.perPress);
      if (m.value >= m.target && m.reviews > 0) {
        this.completeSeniorWork(m);
        return;
      }
    }
    if (m.elapsed >= Math.max(m.eventAt, m.goUntil)) {
      m.eventAt = Infinity;
      m.value = Math.max(0, m.value - cfg.setback);
      this.showSeniorNotice(m, '再改一版！');
    }
  }

  updateDocumentStamps(m, cfg, presses) {
    for (let i = 0; i < presses; i++) {
      m.lastPress = m.elapsed;
      m.stamps++;
      this.emit('documentStamp');
      if (m.stamps === m.stampTargets[m.value]) {
        this.stopSeniorWork(m, randomTime(cfg.fileHold));
        return;
      }
    }
  }

  updateSeniorStop(m, cfg, dt, presses) {
    const type = m.task.type;
    // 輸入是在前一張畫面顯示期間收集的，依當時的 STOP／緩衝判定。
    if (presses > 0 && m.elapsed - dt >= m.graceUntil) {
      if (type === 'clearBugs') {
        if (!m.stopMistake) {
          m.stopMistake = true;
          m.mistakes++;
          m.value += cfg.wrongProgramBugs;
          this.showSeniorNotice(m, `誤刪 +BUG ×${cfg.wrongProgramBugs}`);
        }
      } else if (type === 'reviseAgain') {
        m.mistakes += presses;
        m.value = Math.max(0, m.value - presses * cfg.wrongReviewProgress);
        this.showSeniorNotice(m, `確認中勿按 −${presses * cfg.wrongReviewProgress}%`);
      } else {
        m.mistakes++;
        m.stamps = 0;
        m.stopUntil = 0;
        this.showSeniorNotice(m, '蓋太多！這份重來');
        return;
      }
    }
    if (m.elapsed < m.stopUntil) return;

    m.stopUntil = 0;
    m.goUntil = m.elapsed + SENIOR_MINIGAMES.resumeTime;
    if (type === 'reviseAgain' && m.reviews === 1 && m.extraReview) {
      m.reviewAt = m.elapsed + randomTime(cfg.extraReviewGap);
    } else if (type === 'stampFiles') {
      m.value++;
      m.stamps = 0;
      if (m.value === m.target) this.completeSeniorWork(m);
    }
  }

  updateHeldMinigame(m, cfg, dt, input) {
    if (!m.ready) {
      if (!input.work || input.workReleased) m.ready = true;
      if (!m.ready || !input.workPressed || !input.work) return;
    }
    if (input.workPressed && input.work) m.charging = true;
    if (m.task.type === 'documentReport') {
      if (!m.charging || !input.work) {
        m.charging = false;
        m.heat = Math.max(0, m.heat - cfg.coolingSpeed * dt);
        return;
      }
      const heatRate = cfg.heatSpeed * (1 + cfg.stressHeat * m.difficulty);
      const toCrash = (1 - m.heat) / heatRate;
      const toFinish = (1 - m.progress) / cfg.progressSpeed;
      if (toCrash <= dt && toCrash <= toFinish) this.finishMinigame(m, 'miss', 'overheat');
      else if (toFinish <= dt) this.finishMinigame(m, m.elapsed - dt + toFinish <= cfg.perfectTime ? 'perfect' : 'good');
      else {
        m.heat += heatRate * dt;
        m.progress += cfg.progressSpeed * dt;
      }
      return;
    }
    if (!m.charging) return;
    if (input.workReleased && m.value > 0) {
      const error = Math.abs(m.value - m.task.target);
      this.finishMinigame(m, error === 0 ? 'perfect' : error <= cfg.tolerance ? 'good' : 'miss');
    } else if (input.work) {
      m.units += dt * cfg.speed * (1 + cfg.stressSpeed * m.difficulty);
      m.value = Math.floor(m.units) * cfg.increment;
    } else {
      m.charging = false;
      m.units = 0;
      m.value = 0;
    }
  }

  finishMinigame(m, grade, reason) {
    this.minigame = null;
    if (WORK_MINIGAMES[m.task.type].mash) this.seniorQuiet = SENIOR_MINIGAMES.restartQuiet;
    this.emit('hit', { grade, station: m.station, minigame: m.task.type, pos: m.pos, reason });
    if (grade === 'miss') {
      this.workRetryLock = TUNE.missLock;
      this.stamina -= TUNE.drainMiss;
      this.addStress(TUNE.stressMiss);
      this.breakCombo('miss');
      return;
    }
    if (grade === 'perfect') this.perfects++;
    const buffed = this.coffeeBuff > 0;
    this.stamina -= TUNE.drainHit * this.mod.drainHit * (buffed ? TUNE.coffeeDrainMul : 1);
    const { kpi } = WORK_MINIGAMES;
    this.perf += kpi.base * kpi.multiplier[grade];
    this.advance(m.task, this.needHits(m.task));
    if (this.practicePool) {
      const next = this.candidatesAt(m.station).find((task) => task.type !== m.task.type);
      if (next) this.focusId = next.id;
    }
  }

  newZone(m) {
    m.zoneStart = 0.08 + Math.random() * (0.84 - this.zoneWidth(m.station));
  }

  zoneWidth(station) { return Math.min(0.7, METERS[station].zone * this.mod.zone[station]); }

  meterZones(m = this.meter) {
    const cfg = METERS[m.station];
    const w = this.zoneWidth(m.station);
    const z0 = m.zoneStart, z1 = z0 + w;
    const pc = z0 + w / 2;
    return { z0, z1, p0: pc - cfg.perfect / 2, p1: pc + cfg.perfect / 2 };
  }

  updateMeter(dt, here) {
    const candidate = here && METERS[here] ? this.focusTask() : null;
    const t = candidate && !WORK_MINIGAMES[candidate.type] ? candidate : null;
    if (!t) { this.meter = null; return; }
    let m = this.meter;
    if (!m || m.station !== here || m.taskId !== t.id) {
      m = this.meter = { station: here, taskId: t.id, pos: 0, dir: 1, zoneStart: 0, lock: 0 };
      this.newZone(m);
    }
    m.lock = Math.max(0, m.lock - dt);
    m.pos += m.dir * METERS[here].speed * dt;
    if (m.pos >= 1) { m.pos = 2 - m.pos; m.dir = -1; }
    if (m.pos <= 0) { m.pos = -m.pos; m.dir = 1; }
  }

  hit() {
    const m = this.meter;
    if (!m || m.lock > 0) return;
    const t = this.tasks.find((x) => x.id === m.taskId);
    if (!t) return;
    this.focusId = t.id;
    const { z0, z1, p0, p1 } = this.meterZones(m);
    const buffed = this.coffeeBuff > 0;
    let gain, grade;
    if (m.pos >= p0 && m.pos <= p1) { gain = 2; grade = 'perfect'; this.perfects++; }
    else if (m.pos >= z0 && m.pos <= z1) { gain = 1; grade = 'good'; }
    else { gain = 0; grade = 'miss'; }

    if (grade === 'miss') {
      m.lock = TUNE.missLock;
      this.stamina -= TUNE.drainMiss;
      this.addStress(TUNE.stressMiss);
      this.emit('hit', { grade, station: m.station });
      return;
    }
    if (buffed) gain *= 2;
    this.stamina -= TUNE.drainHit * this.mod.drainHit * (buffed ? TUNE.coffeeDrainMul : 1);
    this.newZone(m);
    this.emit('hit', { grade, station: m.station });
    this.advance(t, gain);
  }

  advance(t, gain) {
    const def = TASK_TYPES[t.type];
    t.progress += gain;
    this.comboTimer = TUNE.comboKeep + this.mod.comboKeep;
    if (t.progress < this.needHits(t)) return;
    t.step++;
    t.progress = 0;
    this.meter = null;
    if (t.step < def.steps.length) { this.emit('stepDone', { task: t }); return; }

    // 完成
    this.tasks.splice(this.tasks.indexOf(t), 1);
    this.doneCount++;
    const prevMult = this.comboMult;
    this.combo++;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    const mult = this.comboMult;
    if (mult > prevMult) this.emit('comboTier', { mult, combo: this.combo });
    // 越順，老闆期待漲得越快
    this.expect += (TUNE.expectPerTask + this.mod.expectPerTask) * (1 + (mult - 1) * 0.6);
    const u = URGENCY[t.urgency];
    this.stress -= TUNE.stressDone[t.type] * u.stress;
    const pay = this.idle ? 0 : Math.round(def.pay * u.pay * mult);
    if (pay === 0) this.unpaidCount++;
    this.money += pay;
    this.emit('taskDone', { task: t, pay, combo: this.combo, mult });
  }

  // ---------- 拒絕 / 甩鍋 ----------
  // 這一波還能當面推掉的工作：老闆剛丟下、人還沒回辦公室
  get refusable() {
    const b = this.boss;
    if (b.state !== 'drop' && b.state !== 'back') return [];
    return this.tasks.filter((t) => !t.mess && t.wave === this.wave && t.step === 0 && t.progress === 0);
  }

  refuse() {
    const list = this.refusable;
    if (!list.length) {
      this.emit('hint', { text: this.boss.state === 'inside' ? '老闆不在，推不掉' : '這波沒得推了' });
      return;
    }
    // 先推掉最麻煩的：報告 > 程式，越急越先
    const order = { report: 2, filing: 2, code: 1, email: 1, call: 0, client: 0 };
    const t = list.sort((a, b) => order[b.type] - order[a.type] || b.urgency - a.urgency)[0];
    this.tasks.splice(this.tasks.indexOf(t), 1);
    if (this.minigame?.task === t) this.minigame = null;
    this.refused++;
    const perf = TUNE.refusePerf * this.refused;
    this.perf -= perf;
    this.expect -= TUNE.refuseExpect;
    this.addStress(TUNE.refuseStress);
    if (this.focusId === t.id) this.focusId = null;
    this.emit('refused', { task: t, perf, count: this.refused, text: pick(LINES_REFUSE) });
  }

  passTask() {
    const c = this.coworkerAt(this.player.x, this.player.y);
    const t = this.focusTask();
    if (c && c.out > 0) { this.emit('hint', { text: `${c.name}崩潰中，不收` }); return; }
    if (!c || !t) { this.emit('hint', { text: '手上沒工作可以丟' }); return; }
    this.tasks.splice(this.tasks.indexOf(t), 1);
    if (this.focusId === t.id) this.focusId = null;
    if (this.meter && this.meter.taskId === t.id) this.meter = null;
    this.passed++;

    // 老闆在外面看到：當場抓包，工作還給你（爛攤子照樣繼續冒煙）
    if (this.boss.state !== 'inside') {
      const mul = t.mess ? TUNE.messCaughtMul : 1;
      this.tasks.push(t);
      this.perf -= TUNE.passCaughtPerf * mul;
      this.expect += TUNE.passCaughtExpect * mul;
      this.addStress(TUNE.stressCaught * mul);
      this.breakCombo('caught');
      this.emit('passCaught', { coworker: c, task: t, perf: TUNE.passCaughtPerf * mul });
      return;
    }

    // 爛攤子丟出去 = 考績由同事扛，但他會更火大（新人不會生氣）
    const mess = !!t.mess;
    if (c.grudgeMax !== Infinity) c.grudge = Math.min(c.grudgeMax, c.grudge + (mess ? TUNE.messGrudge : 1));
    c.cool = TUNE.grudgeCool;
    if (mess) this.dumped++;

    // 抓耙子：有機率去跟老闆告狀
    if (c.tr.snitch && Math.random() < (mess ? c.tr.snitchMess : c.tr.snitch)) {
      const perf = TUNE.snitchPerf * (mess ? 2 : 1);
      this.perf -= perf;
      this.expect += TUNE.snitchExpect;
      this.breakCombo('snitch');
      this.emit('snitch', { coworker: c, task: t, mess, perf, text: pick(LINES_SNITCH) });
    }

    if (c.grudge < c.grudgeMax) {
      c.pile.push({ type: t.type, mess });
      const lines = mess ? LINES_MESS : c.trait === 'pushover' ? LINES_PUSHOVER : c.trait === 'rookie' ? LINES_ROOKIE : LINES_PASS;
      this.emit('passed', { coworker: c, task: t, mess, text: pick(lines) });
      // 老好人：堆太多就崩潰，全部丟回來
      if (c.tr.breakAt && c.pile.length >= c.tr.breakAt) this.coworkerBreak(c);
      return;
    }
    // 怨氣爆了：連本帶利丟回來
    c.grudge = 0;
    this.emit('passed', { coworker: c, task: t, mess, text: '' });
    for (let i = 0; i < TUNE.grudgeReturn; i++) {
      this.assignTask(i === 0 ? t.type : (Math.random() < 0.5 ? 'code' : 'report'), { urgency: 1, from: c.id });
    }
    this.addStress(TUNE.stressCaught);
    this.emit('grudgeBurst', { coworker: c, count: TUNE.grudgeReturn, text: pick(LINES_RETURN) });
  }

  // 老好人崩潰：手上的全部變急件丟回給你，之後一陣子不收工作
  coworkerBreak(c) {
    const back = c.pile.splice(0);
    for (const job of back) {
      const type = job.type === 'call' || job.type === 'client' ? 'code' : job.type;
      this.assignTask(type, { urgency: 1, from: c.id });
    }
    c.grudge = 0;
    c.out = c.tr.breakOut;
    this.addStress(TUNE.stressCaught);
    this.emit('coworkerBreak', { coworker: c, count: back.length, text: pick(LINES_BREAK) });
  }

  updateCoworkers(dt) {
    for (const c of this.coworkers) {
      if (c.out > 0) c.out -= dt;
      if (c.grudge > 0) {
        c.cool -= dt;
        if (c.cool <= 0) { c.grudge--; c.cool = TUNE.grudgeCool; }
      }
      // 消化自己手上的工作
      if (!c.pile.length) { c.workT = c.tr.workEvery; continue; }
      c.workT -= dt;
      if (c.workT > 0) continue;
      c.workT = c.tr.workEvery;
      const job = c.pile.shift();
      // 新人：常搞砸，做壞的變成爛攤子飛回你手上
      if (c.tr.fail && Math.random() < (job.mess ? c.tr.failMess : c.tr.fail)) {
        const t = this.assignTask(job.type, { urgency: 1, from: c.id });
        if (!t) continue;
        t.mess = true;
        t.messLeft = TUNE.messTime;
        t.timeLeft = 0;
        this.emit('rookieFail', { coworker: c, task: t, text: pick(LINES_ROOKIE_FAIL) });
      }
    }
  }

  breakCombo(reason) {
    if (this.combo >= 2) this.emit('comboBreak', { combo: this.combo, reason });
    this.combo = 0;
    this.comboTimer = 0;
  }

  // ---------- 主迴圈 ----------
  update(dt, input) {
    if (!this.started || this.over) return;
    if (!this.practicePool) this.time += dt;
    const p = this.player;
    this.updatePhase();
    this.workRetryLock = Math.max(0, this.workRetryLock - dt);
    if (this.seniorQuiet > 0) {
      this.seniorQuiet = input.work || input.workPressed ? SENIOR_MINIGAMES.restartQuiet : Math.max(0, this.seniorQuiet - dt);
    }

    // 移動（體力低時變慢）
    let { dx, dy } = input;
    const len = Math.hypot(dx, dy);
    p.moving = len > 0 && !input.work && !this.minigame && (!this.officeTasks || !input.workPressed);
    if (p.moving) {
      const speed = (this.stamina < 25 ? 210 : 300) * this.mod.speed;
      dx = (dx / len) * speed * dt; dy = (dy / len) * speed * dt;
      if (!this.blocked(p.x + dx, p.y)) p.x += dx;
      if (!this.blocked(p.x, p.y + dy)) p.y += dy;
      if (dx !== 0) p.facing = dx > 0 ? 1 : -1;
      this.stamina -= TUNE.drainWalk * dt;
    }

    const here = this.here();
    this.updateMeter(dt, here);
    p.working = null;

    // 摸魚 / 咖啡：按住；工作：看準時機按
    if (this.minigame) this.updateMinigame(dt, input);
    else if (input.work && (here === 'cooler' || here === 'coffee')) this.doHold(here, dt);
    else if (input.workPressed) {
      const task = here && here !== 'coworker' ? this.focusTask() : null;
      if (task && WORK_MINIGAMES[task.type]) {
        const locked = WORK_MINIGAMES[task.type].mash && this.seniorQuiet > 0;
        if (!locked && this.workRetryLock === 0 && task.timeLeft > dt) {
          this.startMinigame(task, here, input.work);
          if (WORK_MINIGAMES[task.type].mash && input.workPressCount > 1) {
            this.updateMashMinigame(this.minigame, WORK_MINIGAMES[task.type], 0, input.workPressCount - 1);
          }
        }
      } else if (this.meter) this.hit();
      else if (here === 'coworker') this.passTask();
      else if (!here) this.emit('hint', { text: '要站到工作站上' });
      else if (here !== 'cooler' && here !== 'coffee') this.emit('hint', { text: '這裡沒事做' });
    }
    if (this.minigame) p.working = this.minigame.station;
    else if (this.meter) p.working = this.meter.station;

    if (p.working !== 'coffee') this.coffeeProgress = 0;
    if (!p.working && !p.moving) this.stamina += TUNE.regenIdle * dt;

    const over = Math.max(0, this.tasks.length - TUNE.overloadFrom);
    this.stamina -= over * TUNE.drainOverload * dt;
    this.addStress(Math.max(0, this.tasks.length - TUNE.stressFrom) * TUNE.stressPerTask * dt);
    if (this.tooMuch) this.addStress(TUNE.stressTooMuch * dt);
    if (this.coffeeBuff > 0) this.coffeeBuff -= dt;

    if (this.combo > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.breakCombo('timeout');
    }

    for (const t of [...this.tasks]) {
      if (!this.practicePool) t.timeLeft -= dt;
      if (t.timeLeft <= 0 && !t.mess) {
        t.mess = true;
        t.messLeft = TUNE.messTime;
        if (this.focusId === t.id) this.focusId = null;
        if (this.meter && this.meter.taskId === t.id) this.meter = null;
        this.emit('messStart', { task: t });
      }
      if (t.mess) t.messLeft -= dt;
      if (t.mess && t.messLeft <= 0) {
        this.tasks.splice(this.tasks.indexOf(t), 1);
        const u = URGENCY[t.urgency];
        this.perf -= Math.round(TUNE.failPerf * u.fail * this.mod.failPerf);
        this.addStress(TUNE.stressFail * u.fail * this.mod.failStress);
        this.emit('taskFailed', { task: t });
        this.breakCombo('fail');
      }
    }

    if (input.refusePressed) this.refuse();
    if (this.practicePool) {
      for (const type of this.practicePool) if (!this.tasks.some((task) => task.type === type && !task.mess)) this.addTask(type, { urgency: 0 });
    } else {
      this.updateBoss(dt);
      this.updatePhone(dt);
    }
    this.updateCoworkers(dt);

    this.stamina = clamp(this.stamina, 0, 100);
    this.stress = clamp(this.stress, 0, 100);
    this.expect = clamp(this.expect, 0, 100);
    this.perf = clamp(this.perf, 0, 100);

    if (this.perf <= 0) this.end('fired');
    else if (this.stamina <= 0) this.end('hospital');
    else if (this.stress >= 100) this.end('breakdown');
    else if (this.time >= TUNE.daySeconds) { this.totalMoney += this.money; this.rollOffer(); this.end('win'); }
  }

  doHold(stationId, dt) {
    const p = this.player;
    if (stationId === 'cooler') {
      p.working = 'cooler';
      this.stamina += TUNE.regenSlack * this.mod.slackRegen * dt;
      this.stress -= TUNE.stressSlack * dt;
      this.expect -= TUNE.slackExpectDrop * dt;
      return;
    }
    p.working = 'coffee';
    this.coffeeProgress += dt;
    if (this.coffeeProgress >= 0.8) {
      this.coffeeProgress = 0;
      this.coffeeBuff = TUNE.coffeeTime * this.mod.coffeeTime;
      this.addStress(TUNE.stressCoffee + this.mod.coffeeStress);
      this.emit('coffee');
    }
  }

  updatePhase() {
    const m = this.minutes;
    // 週五大老闆視察：沒有午休，中午就開始衝刺
    const rushFrom = this.friday ? TUNE.lunch[0] : TUNE.rushFrom;
    const next = m >= rushFrom ? 'rush' : m >= TUNE.lunch[1] ? 'afternoon' : m >= TUNE.lunch[0] ? 'lunch' : 'morning';
    if (next !== this.phase) {
      this.phase = next;
      this.emit('phase', { phase: next });
    }
  }

  updateBoss(dt) {
    const b = this.boss;
    const visible = b.state !== 'inside';

    if (visible && !b.caughtThisTrip && this.player.working === 'cooler') {
      b.caughtThisTrip = true;
      this.perf -= TUNE.caughtPerf * this.mod.caughtPerf;
      this.addStress(TUNE.stressCaught);
      this.expect += 5;
      this.emit('caught');
      this.breakCombo('caught');
    }

    const walk = (target, speed) => {
      const dx = target.x - b.x, dy = target.y - b.y;
      const d = Math.hypot(dx, dy);
      if (d < speed * dt) { b.x = target.x; b.y = target.y; return true; }
      b.x += (dx / d) * speed * dt; b.y += (dy / d) * speed * dt;
      b.facing = dx >= 0 ? 1 : -1;
      return false;
    };

    if (b.state === 'inside') {
      if (this.phase === 'lunch') return; // 老闆出去吃飯
      b.timer -= dt;
      if (b.timer <= (this.mod.warn ?? TUNE.bossWarn) && !b.warned) {
        b.warned = true;
        this.emit('bossWarn');
      }
      if (b.timer <= 0) {
        b.state = 'out';
        b.caughtThisTrip = false;
        this.emit('bossOut');
      }
    } else if (b.state === 'out') {
      if (walk(BOSS_DROP, 260)) {
        this.wave++;
        const n = TUNE.waveBase + Math.floor(this.expect / TUNE.wavePerExpect) + (this.phase === 'rush' ? 1 : 0) + this.diff.waveExtra;
        for (let i = 0; i < n; i++) this.assignTask(Math.random() < 0.5 ? 'code' : 'report', { wave: this.wave });
        const lines = this.phase === 'rush' ? LINES_RUSH : this.tooMuch ? LINES_TOO_MUCH : this.expect > 40 ? LINES_HIGH : LINES_NORMAL;
        this.emit('bossSay', { text: pick(lines), count: n, wave: this.wave });
        b.state = 'drop';
        b.wait = 1.4;               // 停一下：這段時間可以當面推掉
      }
    } else if (b.state === 'drop') {
      b.wait -= dt;
      if (b.wait <= 0) b.state = 'back';
    } else if (b.state === 'back') {
      if (walk(BOSS_DOOR, 280)) {
        b.state = 'inside';
        b.warned = false;
        b.timer = lerp(TUNE.bossInterval[0], TUNE.bossInterval[1], this.expect / 100) * this.diff.interval * (0.9 + Math.random() * 0.2);
      }
    }
  }

  updatePhone(dt) {
    this.phoneTimer -= dt;
    if (this.phoneTimer <= 0) {
      this.assignTask('call');
      this.emit('phoneRing');
      this.phoneTimer = lerp(TUNE.phoneInterval[0], TUNE.phoneInterval[1], this.expect / 100) * (0.8 + Math.random() * 0.4);
    }
  }

  end(result) {
    this.minigame = null;
    this.over = result;
    this.emit('gameOver', { result });
  }
}
