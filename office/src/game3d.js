// 3D 版規則：一局 = 一天。從 game.js 分出來，2D 版仍用 game.js，兩邊互不影響。
// 純規則，不碰畫面。座標單位 = 背景圖像素（1376x768），y 是角色腳底。
//
// 一天的流程：地圖（星期）→ 上班前拉霸（當天 buff）→ 上班 → 下班結算 + 抽卡 →（週五再拉升級拉霸，永久）→ 下一天
// 影響值：體力、壓力、單項任務時限、KPI。體力歸零 = 送醫院（整輪重來）。
// 拉霸和同事個性來自 kayo 的 office-prototype（原本寫在 game.js），這裡換算成 3D 版的規則。
import { RANKS, CARDS, CARD_TIERS, SLOT_SYMBOLS, UPGRADES, SHOP_ITEMS, POCKET_ITEMS, slotBuff, computeMods } from './progress3d.js';
import { MINIGAME_TASKS, LEGACY_TASK_FOR, OFFICE_TASK_TYPES, SENIOR_MINIGAMES,
  WORK_MINIGAMES, WorkMinigames, availableWorkTasks, isWorkDelivery, workTarget } from './work-minigames.js';

export const W = 1376;
export const H = 768;

// 所有平衡數值集中在這裡（遊戲中按 F1 可以即時調）
import { LEAD_WORK, MEETING_AREA, isLeadWork, LeadWork } from './lead-work.js';
import { MANAGEMENT, isManagementCard, ManagementPractice } from './management-practice.js';

export const TUNE = {
  overtimeSeconds: 20,
  overtimeKpi: 2,
  bellSeconds: 2.8,         // 18:00 鐘響後畫面凍結幾秒才進今日帳單
  daySeconds: 120,        // 09:00 → 18:00 的實際秒數
  stressCarry: 0.2,         // 壓力留到隔天的比例（體力每天回滿）
  // 壓力 → 體力：每隔一段時間結算一次，壓力越高扣越多
  stressRamp: 1.2,            // 一天結束時壓力上升速度是早上的幾倍（線性漸增，1 = 不變）
  drainRamp: 1.2,             // 一天結束時壓力扣體力的力道是早上的幾倍（1 = 不變）
  stressTick: 4,          // 幾秒結算一次
  passTestDrain: 0.25,      // 甩鍋測試房的體力消耗倍率（被狂甩壓力一直滿，照正常扣會馬上住院）
  baseDrain: 2,             // 每次結算的基本體力消耗
  stressDrainMax: 3,        // 早上滿壓力時每次額外扣的體力，隨時間放大
  // 壓力回饋：壓力低跑得快一點，壓力高就變慢（比例 = 壓力 / 壓力上限）
  stressLowAt: 0.3, stressLowSpeed: 1.08,
  stressHighAt: 0.7, stressHighSpeed: 0.8,
  // 壓力上升：手上任務越多漲越快
  stressFrom: 2,            // 手上超過這麼多份才開始漲
  stressPerTask: 1,     // 每多一份，每秒漲多少
  taskCap: 10,              // 工作序列上限：老闆 / 客戶電話塞不進來的份數會變成壓力
  stressOverflow: 18,        // 每份塞不進來的工作加多少壓力
  tooMuchAt: 5,           // 任務 ≥ 這個數量 = TOO MUCH
  stressTooMuch: 6,       // TOO MUCH 時每秒再多漲
  stressMiss: 4,         // 計時條按歪
  stressFail: 20,           // 爛攤子沒處理掉
  stressCaught: 16,         // 摸魚 / 甩鍋被老闆看到
  missLock: 0.3,            // 按歪後鎖住的秒數（防亂按）
  // 完成任務：加 KPI、減壓力（都會乘上連擊倍率）
  kpiDone: { code: 10, report: 20, call: 6, email: 10, filing: 20, client: 6,
    documentReport: 20, printData: 10, expense: 10, clearBugs: 10, reviseAgain: 20, stampFiles: 20, standup: LEAD_WORK.standup.kpi,
    assignWork: MANAGEMENT.assignment.kpi, bossConference: MANAGEMENT.conference.kpi },
  stressDone: { code: 20, report: 32, call: 14, email: 20, filing: 32, client: 14,
    documentReport: 32, printData: 20, expense: 20, clearBugs: 20, reviseAgain: 32, stampFiles: 32, standup: LEAD_WORK.standup.relief,
    assignWork: MANAGEMENT.assignment.relief, bossConference: MANAGEMENT.conference.relief },
  // 連擊：每份都在時限內完成就一直接下去，有任務逾期就斷
  comboTiers: [[10, 2.5], [6, 2], [3, 1.5]], // [連擊數, 倍率]
  // 回體力（茶水間）
  slackRegen: 8,            // 摸魚每秒回體力
  slackStress: 8,           // 摸魚每秒降壓力
  coffeeRelief: 20,         // 一杯咖啡降低多少壓力
  // 走路 / 跑步（像素/秒）：預設走路不花體力；按住 Shift（手機：搖桿推到底）跑步
  walkSpeed: 230,           // 走路
  runSpeed: 340,            // 跑步
  runStamina: 3,            // 跑步每秒扣多少體力
  runMinRatio: 0.15,        // 體力低於這個比例就跑不動，自動變走路（跑步本身不會把你送醫院）
  tiredSpeedMul: 0.75,      // 體力低於 25% 時走路 / 跑步都再慢一點
  // 任務欄全空 → 老闆馬上加碼
  refillDelay: 1.2,         // 清空後幾秒老闆出門
  refillExtra: 2,           // 加碼那波多幾份
  // 波次（難度隨天數上升，diffDays 天後到頂）
  diffDays: 15,
  bossFirst: 3,             // 上班後幾秒第一波
  bossWarn: 3,              // 老闆出門前幾秒預告
  bossInterval: [18, 15],    // 兩波之間幾秒：第 1 天 → 難度到頂
  waveBase: 2,              // 每波基本份數
  waveGrow: 3,              // 難度到頂時每波多幾份
  fridayExtra: 1,           // 週五每波再多幾份
  phoneFirst: 8,
  phoneInterval: [18, 11],
  deadlineMul: [0.6, 0.5],    // 任務時限倍率：第 1 天 → 難度到頂
  urgentChance: [0.1, 0.3],
  // 甩鍋：站到同事旁邊把工作丟給他（沒有 KPI，不會斷連擊；怨氣上限依個性，見 TRAITS）
  grudgeCool: 12,           // 每過這麼多秒，怨氣消 1
  grudgeReturn: 1,          // 怨氣爆發時丟回幾份（都是 ⚡急）
  messTime: 3,              // 逾期的工作冒煙幾秒才算搞砸，這段時間可以甩給同事
  messGrudge: 2,            // 甩爛攤子一次加幾格怨氣
  messCaughtMul: 1.5,         // 甩爛攤子被老闆抓到，懲罰倍率
  remotePassCool: 5,        // 多人：甩給玩家後幾秒內不能再甩（避免狂丟）；甩鍋鈕上有倒數條與秒數，彈回不會觸發
  // 多人：別人甩來的工作會先飛過來，落地那一刻按工作鍵 = 彈回去（「已讀不回」）
  bounceWindow: 1.2,        // 飛過來要幾秒
  bounceAt: 0.82,           // 落點時機（飛行進度的比例）
  bounceTol: 0.13,          // 前後多少比例內按都算準
  bounceMissDeadline: 0.6,  // 按歪了：吃下來，時限只剩這個比例
  bounceMissStress: 15,    // 按歪了：壓力再加
  snitchStress: 12,          // 抓耙子告狀一次加多少壓力（爛攤子 ×2），也會斷連擊
  snitchDelay: [4, 7],      // 抓耙子決定告狀後，過幾秒才起身走去老闆辦公室
  snitchWalk: 110,          // 她走去告狀的速度（像素/秒）：比你走路慢，衝過去碰到她就攔下來
  snitchCatch: 50,          // 離她多近算攔到
  catSpeed: 12,             // 橘丸散步速度（像素/秒）；走路動畫播放速度跟著它算，腳掌不滑步
  // 同事離座：手上沒工作時偶爾去裝水、印東西、接電話；不在座位上就不能甩給他
  cwWalk: 130,              // 同事走路速度
  cwIdle: [9, 18],          // 沒工作時，隔幾秒起身一次
  cwUse: [3, 5],            // 在工作站待幾秒
  shoveGrudge: 1,           // 把占著工作站的同事推開：怨氣 +幾格（新人不會生氣）
  shoveAngry: 4,            // 被推開後頭上冒 💢 幾秒
  // 拉霸 / 抽卡
  rewardJackpot: 0.12,      // 週五升級拉霸三個轉出同一個（大獎，免代價）的機率
  cardBase: 3,              // 下班商店基本上架數
  cardMoreDone: [8, 15],   // 當天完成數到這些門檻，各多上架 1 個
  cardRareCombo: 5,         // 最高連擊到這裡 → 稀有貨
  cardEpicCombo: 10,        // 最高連擊到這裡 → 史詩貨
  // KPI 是錢：下班在商店花掉；升職看「累積賺到的」，花掉不會掉職級
  shopPrice: 50,            // 永久加成的基本價
  shopPriceStep: 15,        // 每買過 1 個永久加成，之後都再貴這麼多
  shopTierPrice: [1, 1.4, 1.8], // 稀有 / 史詩的價格倍率
  shopItemPrice: 30,        // 明天限定道具的價格（不漲價）
  shopReroll: 20,           // 重新進貨
  // 業績目標：試用期沒有，正職起每天要達標
  quota: [0, 80, 120, 170, 230, 300], // 依職級（RANKS 的順序）
  quotaWeekAdd: 0.1,        // 每多一週，目標再 +10%
  strikesMax: 3,            // 沒達標的警告，一週累積到這個數字 → 開除（週一歸零）
  // 多人：送醫院不算出局，當天剩下的時間住院觀戰，隔天回來上班
  hospitalStamina: 0.7,     // 出院那天體力只回到上限的幾成
  hospitalStress: 0.4,      // 出院那天壓力最多剩上限的幾成（住院有休息到）
};

// 同事個性（kayo）：每種都有規則上的差異，讓「甩給誰」變成要想的事
// grudgeMax = 怨氣上限（滿了丟回急件）；workEvery = 幾秒消化掉自己工作堆裡的一份
export const TRAITS = {
  pushover: { label: '老好人', icon: '😇', desc: '很能忍（怨氣 6 格），但自己手上堆到 4 份會崩潰，全部變急件丟回給你',
    grudgeMax: 6, workEvery: 9, breakAt: 4, breakOut: 15 },
  snitch:   { label: '抓耙子', icon: '🤭', desc: '收得下，但常去跟老闆告狀：壓力上升、連擊中斷（甩爛攤子更容易被告）',
    grudgeMax: 4, workEvery: 6, snitch: 0.35, snitchMess: 0.7 },
  rookie:   { label: '新人',   icon: '🐣', desc: '什麼都收、不會生氣，但常搞砸，做壞的會變爛攤子飛回來',
    grudgeMax: Infinity, workEvery: 8, fail: 0.45, failMess: 0.8 },
};

// x, y 是桌前可互動的走道，seat 是面對鍵盤的座位。
export const COWORKERS = [
  { id: 'aming', name: '阿明', trait: 'pushover', x: 200, y: 322, seat: [169, 235], r: 55, shirt: 0x6d8b74, hair: 0x2a1d14 },
  { id: 'mei',   name: '小美', trait: 'snitch',   x: 600, y: 322, seat: [585, 235], r: 55, shirt: 0xc77d9b, hair: 0x6b3b22 },
  { id: 'chen',  name: '小陳', trait: 'rookie',   x: 440, y: 586, seat: [377, 501], r: 50, shirt: 0xe8c547, hair: 0x1d1a17 },
];
const LINES_PASS = ['蛤…好啦', '我也很忙欸', '又是我？', '這次就算了', '你欠我一次'];
const LINES_RETURN = ['這些還你！', '我不是你的垃圾桶', '自己的工作自己做！', '老闆，這是他的'];
const LINES_MESS = ['這都燒起來了吧？！', '為什麼是我背鍋…', '你是不是故意的', '我記住了喔'];
const LINES_PUSHOVER = ['好啊，沒問題', '放著吧，我來', '應該…還做得完', '你也辛苦了'];
const LINES_SNITCH = ['老闆～他又丟工作給我', '老闆，這不是我的耶', '我只是說實話喔', '老闆你要不要看一下'];
const LINES_ROOKIE = ['好的前輩！', '我會努力的！', '這個要怎麼做…？', '交給我吧！（大概）'];
const LINES_ROOKIE_FAIL = ['前輩…我好像搞砸了', '對不起！這個壞掉了', '它自己燒起來的…', '我不知道怎麼辦…'];
const LINES_SHOVE = ['欸！我在用耶', '推什麼推', '你很急喔？', '……記住你了'];
const LINES_SNITCH_PLAN = ['嘿嘿…', '這個要讓老闆知道', '我記下來了喔'];
const LINES_SNITCH_STOP = ['好啦不說就是了…', '你、你幹嘛擋我', '我只是要去倒水啦'];

// 同事離座的路線（折線避開桌子；最後一點 = 站的位置）。回程照原路走回座位
const CW_ERRANDS = {
  aming: { cooler: [[650, 322], [760, 425], [1005, 425]], coffee: [[650, 322], [760, 425], [990, 495], [1215, 498]], cabinet: [[650, 322], [790, 240]] },
  mei:   { cabinet: [[700, 330], [790, 240]], cooler: [[700, 360], [1005, 425]], phone: [[700, 380], [955, 615]] },
  chen:  { printer: [[290, 570]], cooler: [[600, 590], [700, 450], [1005, 425]], phone: [[600, 590], [955, 615]] },
};
const SNITCH_ROUTE = { mei: [[700, 320], [985, 315], [985, 295]] };
// 同事在工作站上的動作（view 用）
export const CW_STATION_ANIM = { cooler: 'drink', coffee: 'drink', phone: 'phone', printer: 'stand', cabinet: 'stand' };
const rand = ([a, b]) => a + Math.random() * (b - a);
const LINES_BREAK =['我受夠了！！！', '全部還給你！', '我也是人啊！', '今天我不幹了'];

export const STATIONS = {
  meeting: { name: '站立會議區', icon: '💬', color: 0xb39ddb, ...MEETING_AREA },
  pc:      { name: '你的電腦', icon: '✉️', x: 385,  y: 312, r: 50, color: 0x4fc3f7 },
  cabinet: { name: '檔案櫃', icon: '📁', x: 790, y: 240, r: 35, color: 0xffca72 },
  printer: { name: '印表機',   icon: '🖨️', x: 290,  y: 570, r: 55, color: 0xffb74d },
  phone:   { name: '電話',     icon: '📞', x: 955,  y: 615, r: 55, color: 0x81c784 },
  boss:    { name: '交給老闆', icon: '🚪', x: 985,  y: 300, r: 50, color: 0xe57373 },
  cooler:  { name: '摸魚',     icon: '💧', x: 1005, y: 425, r: 42, color: 0x90caf9 },
  coffee:  { name: '咖啡',     icon: '☕', x: 1225, y: 500, r: 45, color: 0xa1887f },
};

// 每個工作站的節奏：speed = 指針每秒掃過幾趟，zone = 綠區寬，perfect = 金區寬
export const METERS = {
  pc:      { speed: 1.5,  zone: 0.26, perfect: 0.07 },
  printer: { speed: 1.0,  zone: 0.32, perfect: 0.09 },
  phone:   { speed: 1.25, zone: 0.28, perfect: 0.08 },
  boss:    { speed: 0.8,  zone: 0.40, perfect: 0.12 },
};

// hits = 每一步要成功幾下（Perfect 算兩下），deadline = 基本時限秒數
export const TASK_TYPES = {
  code:   { name: '寫程式', icon: '💻', steps: ['pc'],                    hits: [4],       deadline: 30 },
  report: { name: '做報告', icon: '📄', steps: ['pc', 'printer', 'boss'], hits: [2, 2, 1], deadline: 40 },
  call:   { name: '回電話', icon: '📞', steps: ['phone'],                 hits: [3],       deadline: 20 },
  ...MINIGAME_TASKS,
  standup: { name: '站立會議', icon: '💬', steps: ['meeting'], hits: [1], deadline: LEAD_WORK.standup.deadline },
  assignWork: { name: '指派工作', icon: '📋', steps: ['coworker', 'boss'], hits: [1, 1], deadline: MANAGEMENT.assignment.deadline },
  bossConference: { name: '跟老闆會議', icon: '🎲', steps: ['boss'], hits: [1], deadline: MANAGEMENT.conference.deadline },
};

// 緊急層級：越急時限越短，但 KPI、降壓力、逾期懲罰都越大
export const URGENCY = [
  { name: '普通', icon: '',   color: 0x3b3326, deadline: 1,    kpi: 1,   stress: 1,   fail: 1 },
  { name: '急',   icon: '⚡', color: 0xff9800, deadline: 0.8,  kpi: 1.5, stress: 1.5, fail: 1.3 },
];

export const DAY_NAMES = ['週一', '週二', '週三', '週四', '週五'];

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
const BOSS_DROP = { x: 1000, y: 325 }; // 門扇向走道左側打開，右側留給老闆派工
const DOOR_OPEN_SECONDS = 0.5;
const WORK_FLIGHT = 0.55;
const BOSS_IN = { x: 985, y: 232 };   // 門內側
// 老闆辦公室裡閒晃的停留點（避開辦公桌 1090–1250 × 120–180 與左側櫃子）
const BOSS_SPOTS = [{ x: 1000, y: 215 }, { x: 1075, y: 225 }, { x: 1150, y: 212 }, { x: 1240, y: 225 }, { x: 1285, y: 190 }, { x: 1060, y: 160 }, { x: 975, y: 170 }];

const LINES_NORMAL = ['這個今天要！', '順便幫我弄一下', '客戶在催了', '很簡單吧？', '下班前給我'];
const LINES_REFILL = ['這麼快？那再多做點', '既然你有空…', '這些也交給你', '年輕人要多磨練', '我就知道你可以'];
const LINES_OVERTIME = [
  '嗯，算你懂事。', '這才像話。', '行，沒白帶你。', '還知道留下來啊。',
  '不錯，省得我開口。', '這態度，明天也要有。', '總算有點上進心了。', '很好，這疊也歸你。',
];
const LINES_TOO_MUCH = ['還沒好？', '效率呢？', '別人都做得完', '這不是加班，是熱情'];

const lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// 看過的教學提示存在 sessionStorage：同一個分頁重玩 / 重新整理都不會再跳，關掉瀏覽器再開才會重新教
// （server/bot.mjs 也會用到 Game，Node 裡沒有 sessionStorage，所以都包 try）
const TIPS_KEY = 'office.tipsSeen';
function loadTipsSeen() {
  try { return new Set(JSON.parse(globalThis.sessionStorage?.getItem(TIPS_KEY) || '[]')); } catch { return new Set(); }
}
function saveTipsSeen(seen) {
  try { globalThis.sessionStorage?.setItem(TIPS_KEY, JSON.stringify([...seen])); } catch {}
}

export class Game {
  constructor({ practiceRank = null } = {}) {
    this.practiceRank = practiceRank;
    this.noTips = practiceRank !== null;
    this.practiceTipsSeen = new Set();
    this.skipPracticeTips = false;
    this.workGames = new WorkMinigames(this);
    this.remoteSeats = {};      // 多人：同事位置 id → { id, name, out, hosp }（其他玩家坐在這個位置）
    this.remoteHosp = {};       // 多人：其他玩家 id → 是否住院中（從 status 來）
    this.drainScale = 1;        // 體力消耗倍率：甩鍋測試房調低（TUNE.passTestDrain），不然撐不到一分鐘就送醫院
    this.multi = false;         // 多人模式：送醫院改成「住院一天、隔天回來」（main3d.js / bot.mjs 設定）
    this.newRun();
  }

  // ---------- 整輪（局外） ----------
  // 新的一輪：第 1 週週一、試用期、沒有任何加成
  newRun() {
    this.overtimeLines = [];
    this.week = 1;
    this.day = 1;               // 1 = 週一 … 5 = 週五
    this.kpi = 0;               // 累積賺到的 KPI（跨關卡，只會增加，用來升職）
    this.wallet = 0;            // KPI 錢包：下班在商店花
    this.bought = 0;            // 買過幾個永久加成（越買越貴）
    this.strikes = 0;           // 本週沒達標的警告次數
    this.tomorrow = [];         // 商店買的明天限定道具
    this.today = [];            // 今天生效的道具
    this.nextPocket = null;
    this.tipsSeen = loadTipsSeen(); // 教學提示看過的不再出現：死掉重玩、重新整理都記得，關掉瀏覽器才重來
    this.passTotal = 0;         // 整輪甩出去幾份（含彈回去的），結算「年度甩鍋王」
    this.bounceTotal = 0;       // 整輪彈回去幾次
    this.rank = this.practiceRank ?? 0; // RANKS 的 index
    this.perma = [];            // 下班抽卡拿到的永久加成 { icon, name, stat, value, from }
    this.upgrades = [];         // 週五升級拉霸拿到的升級 id
    this.freeUpgrades = [];     // 大獎拿到的（免代價）
    this.stress = 0;
    this.history = [];          // 每天下班的成績 { week, day, kpi, done, maxCombo, promotions }
    this.discharged = false;    // 多人：今天是出院後第一天（體力沒回滿）
    this.stage = 'map';         // map | daySlot | play | shop | reward | lose（說明改成第一天邊玩邊教）
    this.resetDay();
  }

  // 舊的說明畫面已拿掉，保留這個給測試工具呼叫
  toMap() {
    if (this.stage === 'intro') this.stage = 'map';
  }

  // 今天的業績目標：試用期 0；正職起依職級、週數往上
  get quotaToday() {
    const base = TUNE.quota[Math.min(this.rank, TUNE.quota.length - 1)] ?? 0;
    return Math.round(base * (1 + TUNE.quotaWeekAdd * (this.week - 1)) / 5) * 5;
  }

  // 第一天邊玩邊教：同一個提示一輪只出現一次
  tip(id, extra) {
    if (this.level !== 0) return;
    this.tipOnce(id, extra);
  }

  // 同事個性的提示：不限第一天（甩鍋常常第二天後才用到），一樣一輪只出現一次
  tipOnce(id, extra = {}) {
    if (this.noTips || this.tipsSeen.has(id)) return; // 多人模式不出教學
    this.tipsSeen.add(id);
    saveTipsSeen(this.tipsSeen);
    this.emit('tip', { id, ...extra });
  }

  tipNewWork(id, extra = {}) {
    if (this.multi) return false;
    if (this.practiceRank !== null) {
      if (this.skipPracticeTips || this.practiceTipsSeen.has(id)) return false;
      this.practiceTipsSeen.add(id);
      this.emit('tip', { id, ...extra });
      return true;
    }
    if (this.noTips || this.tipsSeen.has(id)) return false;
    this.tipOnce(id, extra);
    return true;
  }

  newWorkTips() {
    if (this.multi || (this.practiceRank === null ? this.noTips : this.skipPracticeTips)) return false;
    const eligible = type => this.tasks.find(task => task.type === type && !task.mess);
    const assignment = eligible('assignWork');
    if (this.management.meeting?.phase === 'dice' && this.tipNewWork('workDice')) return true;
    if (this.workLocked || this.minigame) return false;
    const ready = this.tasks.find(task => !task.mess && task.type === 'assignWork' && task.background?.remaining === 0);
    if (ready) {
      const coworker = this.coworkers.find(c => c.id === ready.background.coworker);
      if (this.tipNewWork('workPickup', { name: coworker.name })) return true;
    }
    if (eligible('standup') && this.tipNewWork('workStandup')) return true;
    if (assignment && this.tipNewWork('workAssign')) return true;
    if (eligible('bossConference') && this.tipNewWork('workConference')) return true;
    return this.management.canDelegate && this.tasks.some(task => this.management.canSelect(task)) && this.tipNewWork('workDelegate');
  }

  get level() { return (this.week - 1) * 5 + (this.day - 1); } // 第幾天（0 起算）
  get friday() { return this.day === 5; }
  get dayName() { return DAY_NAMES[this.day - 1]; }
  get lastShiftStatus() {
    const last = this.history.at(-1);
    return last ? { settledWeek: last.week, settledDay: last.day, settledKpi: last.kpi } : {};
  }
  // 多人住院中：stage 還是 play（時間照走、畫面照畫），但對外是 'hospital'，所有「上班中才能做」的判斷自動關掉
  get mode() { return this.stage === 'play' && this.over === 'hospital' ? 'hospital' : this.stage; }
  get diffT() { return clamp((this.level + this.mod.extraDays) / TUNE.diffDays, 0, 1); }
  get staminaMax() { return this.mod.staminaMax + this.buff.stamina; }
  get startStamina() { return Math.round(this.staminaMax * (this.discharged ? TUNE.hospitalStamina : 1)); }
  get stressMax() { return 60 + this.buff.stress; }
  get rankName() { return RANKS[this.rank].name; }
  get nextRank() { return RANKS[this.rank + 1] ?? null; }
  get availableTasks() { return availableWorkTasks(this.rank, this.management.enabled); }
  get workLocked() { return !!(this.leadWork.meeting || this.management.officeOccupied); }

  // 重置當天狀態（KPI、職級、永久加成保留）
  resetDay() {
    this.started = false;
    this.over = null;           // null | 'win' | 'hospital'
    this.time = 0;
    this.overtime = false;
    this.slot = null;           // 上班前的拉霸結果：{ reels, jackpot, values }
    this.buff = { speed: 0, stress: 0, stamina: 0, pass: 0 }; // 拉霸給的當天 buff
    this.offer = [];
    this.pocket = this.nextPocket;
    this.nextPocket = null;
    this.pocketUsed = 0;
    this.pocketActive = false;
    this.upgradeOffer = [];     // 週五升級拉霸轉出的三個升級 id
    this.offerJackpot = null;   // 三個一樣：這個升級免代價
    this.quota = this.quotaToday; // 上班前就定好，今天中途升職不會加碼
    this.verdict = null;        // 下班結算：{ quota, met, strikes, fired }
    this.hospitalDay = false;   // 多人：今天被送醫院（住院觀戰到下班）
    this.refreshMods();
    this.stamina = this.startStamina; // 體力每天回滿（出院那天只回一部分）
    this.player = { x: 690, y: 420, facing: 1, moving: false, running: false, winded: false, working: null };
    this.cat = { x: 735, y: 445, angle: Math.PI, state: 'rest', wait: 4, target: null };
    this.kpiDay = 0;
    this.shiftRank = this.rank;
    this.previousBest = null;
    this.doneCount = 0;
    this.passed = 0;
    this.failed = 0;
    this.peakTasks = 0;
    this.perfects = 0;
    this.promotions = [];       // 今天升到的職級
    this.tasks = [];
    this.leadWork = new LeadWork(this);
    this.management = new ManagementPractice(this);
    this.nextId = 1;
    this.focusId = null;
    this.combo = 0;
    this.stressHigh = false;
    this.lastType = null;     // 上一份完成的任務種類（連擊要換種類才加）
    this.maxCombo = 0;
    this.stressClock = 0;
    this.lastDrain = 0;
    this.meter = null;          // 計時條：{ station, taskId, pos, dir, zoneStart, lock }
    this.minigame = null;
    this.workRetryLock = 0;
    this.seniorQuiet = 0;
    this.wave = 0;
    this.refillPending = false;
    this.refills = 0;
    this.phoneTimer = TUNE.phoneFirst;
    this.boss = { state: 'inside', x: 1150, y: 212, goal: null, pause: 1, moving: false, timer: TUNE.bossFirst, wait: 0, react: 0, warned: false, doorProgress: 0, caughtThisTrip: false, facing: -1 };
    // pile = 同事自己手上的工作（被你甩過去的），會慢慢消化；out = 崩潰中，暫時不收工作
    this.coworkers = COWORKERS.map((c) => {
      const tr = TRAITS[c.trait];
      // hx, hy = 座位（甩鍋要站的地方）；x, y = 人現在在哪（離座時會走動）
      // trip = 離座中 { kind: 'errand' | 'snitch', station, path, i, phase: 'go' | 'use' | 'back', t }
      return { ...c, tr, grudgeMax: tr.grudgeMax, grudge: 0, cool: 0, pile: [], workT: tr.workEvery, out: 0, remote: this.remoteSeats[c.id] ?? null,
        hx: c.x, hy: c.y, x: this.remoteSeats[c.id] ? c.x : c.seat[0], y: this.remoteSeats[c.id] ? c.y : c.seat[1],
        bossJobs: 0, doneToday: 0, trip: null, idleT: rand(TUNE.cwIdle), angry: 0, snitchPending: null, moving: false, working: undefined };
    });
    this.passCool = 0;
    this.incoming = [];         // 多人：正在飛過來的工作 { job, fromName, fromId, t, tried }
    this.bounceTap = false;
    this.events = [];
  }

  refreshMods() {
    // 永久加成 + 今天生效的商店道具
    this.mod = computeMods([...this.perma, ...(this.today ?? [])], this.upgrades, this.freeUpgrades);
    if (this.stamina != null && this.buff) this.stamina = Math.min(this.stamina, this.staminaMax);
  }

  // 地圖 → 拉霸
  toDaySlot() {
    if (this.stage !== 'map') return;
    this.stage = 'daySlot';
    this.slot = null;
  }

  // 上班前拉一次霸（kayo）：1×3 盤面，每個符號給一層當天 buff，三個一樣 = 大獎
  spinSlot() {
    if (this.stage !== 'daySlot' || this.slot) return null;
    const keys = Object.keys(SLOT_SYMBOLS);
    const reels = [0, 1, 2].map(() => pick(keys));
    const { values, jackpot } = slotBuff(reels);
    this.slot = { reels, jackpot, values };
    this.buff = { speed: 0, stress: 0, stamina: 0, pass: 0, ...values };
    this.stamina = this.startStamina; // 體力上限變高也一起補滿
    this.emit('slotSpin', { slot: this.slot });
    return this.slot;
  }

  // 拉霸看完結果 → 上班
  continueSlot() {
    if (this.stage !== 'daySlot' || !this.slot) return;
    this.stage = 'play';
    this.started = true;
  }

  // 週五升級拉霸（kayo）：轉出三個升級再挑一個；有 rewardJackpot 的機率三個一樣 = 大獎（免代價）
  rollUpgrades() {
    const pool = Object.keys(UPGRADES).filter((id) => !this.upgrades.includes(id));
    const src = pool.length >= 3 ? pool : Object.keys(UPGRADES);
    if (Math.random() < TUNE.rewardJackpot) {
      const id = pick(src);
      this.upgradeOffer = [id, id, id];
      this.offerJackpot = id;
      return;
    }
    const out = [];
    while (out.length < 3) {
      const id = pick(src);
      if (!out.includes(id)) out.push(id);
    }
    this.upgradeOffer = out;
    this.offerJackpot = null;
  }

  chooseUpgrade(i) {
    if (this.stage !== 'reward' || !this.upgradeOffer[i]) return false;
    const id = this.upgradeOffer[i];
    this.upgrades.push(id);
    if (this.offerJackpot === id) this.freeUpgrades.push(id);
    this.nextDay();
    return true;
  }

  // 下班商店：永久加成（完成越多上架越多，最高連擊越高貨越好）＋ 1 個明天限定道具
  rollShop() {
    const n = TUNE.cardBase + TUNE.cardMoreDone.filter((d) => this.doneCount >= d).length;
    const tier = this.maxCombo >= TUNE.cardEpicCombo ? 2 : this.maxCombo >= TUNE.cardRareCombo ? 1 : 0;
    const ids = Object.keys(CARDS).sort(() => Math.random() - 0.5);
    this.offer = ids.slice(0, Math.min(n, ids.length)).map((id) => ({ id, tier, kind: 'perma', sold: false }));
    this.offer.push({ id: pick(Object.keys(SHOP_ITEMS)), tier: 0, kind: 'item', sold: false });
    for (const id of Object.keys(POCKET_ITEMS)) {
      this.offer.push({ id, tier: 0, kind: 'pocket', sold: id === this.nextPocket });
    }
  }

  priceOf(o) {
    if (o.kind !== 'perma') return TUNE.shopItemPrice;
    return Math.round((TUNE.shopPrice + TUNE.shopPriceStep * this.bought) * TUNE.shopTierPrice[o.tier] / 5) * 5;
  }

  cardEffect(o) {
    if (o.kind === 'pocket') return POCKET_ITEMS[o.id];
    if (o.kind === 'item') { const it = SHOP_ITEMS[o.id]; return { ...it, from: 'item' }; }
    const c = CARDS[o.id];
    return { icon: c.icon, name: c.name, stat: c.stat, value: Math.round(c.value * CARD_TIERS[o.tier].mult * 10) / 10, from: 'card' };
  }

  buy(i) {
    const o = this.offer[i];
    if (this.stage !== 'shop' || !o || o.sold) return false;
    if (o.kind === 'pocket' && this.nextPocket) return false;
    const price = this.priceOf(o);
    if (this.wallet < price) { this.emit('hint', { text: `KPI 不夠（還差 ${price - this.wallet}）` }); return false; }
    this.wallet -= price;
    o.sold = true;
    const e = this.cardEffect(o);
    if (o.kind === 'pocket') this.nextPocket = o.id;
    else if (o.kind === 'item') this.tomorrow.push(e);
    else { this.perma.push(e); this.bought++; this.refreshMods(); }
    this.emit('bought', { effect: e, price });
    return true;
  }

  reroll() {
    if (this.stage !== 'shop' || this.wallet < TUNE.shopReroll) return false;
    this.wallet -= TUNE.shopReroll;
    this.rollShop();
    this.emit('reroll');
    return true;
  }

  // 離開商店 → 週五升級拉霸 / 下一天
  // 單人：今天送醫院 → 明天住院一天（跳過），後天回來上班
  get skipTomorrow() { return this.hospitalDay && !this.multi; }
  // 今天下班後會不會有升級拉霸：週五，或單人週四送醫（週五在醫院，週末照樣拉）
  get rewardNext() { return this.friday || (this.skipTomorrow && this.day === 4); }
  // 單人送醫：哪天回來上班（{ week, day, name }）
  get backDay() {
    let day = this.day + 1 + (this.skipTomorrow ? 1 : 0), week = this.week;
    if (day > 5) { day -= 5; week++; }
    return { week, day, name: (week > this.week ? '下' : '') + DAY_NAMES[day - 1] };
  }
  get tomorrowName() { return this.day === 5 ? '下週一' : DAY_NAMES[this.day]; }

  leaveShop() {
    if (this.stage !== 'shop') return;
    if (this.rewardNext) { this.rollUpgrades(); this.stage = 'reward'; this.tipOnce('reward'); } // 週五 → 升級拉霸
    else this.nextDay();
  }

  // 舊介面：選第 i 個 = 買下它
  chooseCard(i) { return this.buy(i); }

  nextDay() {
    this.stress *= TUNE.stressCarry;
    const skip = this.skipTomorrow;
    // 昨天住院 → 今天出院，壓力降下來；多人只住半天，體力只回一部分（單人住滿一天，體力回滿）
    this.discharged = this.hospitalDay && this.multi;
    if (this.hospitalDay) this.stress = Math.min(this.stress, this.stressMax * TUNE.hospitalStress);
    this.advanceDay();
    // 單人送醫：隔天整天在醫院（行事曆蓋「住院」章），再隔天才回來上班
    if (skip) {
      this.history.push({ week: this.week, day: this.day, kpi: 0, quota: 0, met: null, done: 0, maxCombo: 0, promotions: [], absent: true });
      this.advanceDay();
    }
    this.today = this.tomorrow;
    this.tomorrow = [];
    this.stage = 'map';
    this.resetDay();
  }

  advanceDay() {
    this.day++;
    if (this.day > 5) { this.day = 1; this.week++; this.strikes = 0; } // 新的一週，警告歸零
  }

  // ---------- 一天之內 ----------
  get tooMuch() { return this.tasks.length >= TUNE.tooMuchAt; }
  get load() { return this.tasks.length / TUNE.tooMuchAt; }
  get minutes() { return (this.time / TUNE.daySeconds) * 540; }
  get staminaRatio() { return this.stamina / this.staminaMax; }
  get stressRatio() { return this.stress / this.stressMax; }
  // 壓力低 = 跑得快；壓力高 = 腳步沉重
  get stressSpeedMul() {
    const r = this.stressRatio;
    return r >= TUNE.stressHighAt ? TUNE.stressHighSpeed : r <= TUNE.stressLowAt ? TUNE.stressLowSpeed : 1;
  }
  get comboMult() {
    for (const [n, m] of TUNE.comboTiers) if (this.combo >= n) return m;
    return 1;
  }
  // 下一個連擊門檻（顯示用），已經最高就回傳 null
  get nextComboTier() {
    const tiers = [...TUNE.comboTiers].sort((a, b) => a[0] - b[0]);
    return tiers.find(([n]) => this.combo < n) ?? null;
  }
  // 現在每次結算會扣多少體力
  // 壓力是相對壓力上限算的：拉霸拿到「抗壓」時，同樣的壓力扣比較少體力
  get drainPerTick() { return (TUNE.baseDrain + this.stressRatio * TUNE.stressDrainMax * this.mod.drain * this.dayRamp(TUNE.drainRamp)) * this.drainScale; }
  // 隨一天時間過去，壓力上升 / 體力扣點越來越兇：09:00 = ×1，18:00 = ×max（線性）
  dayRamp(max) { return 1 + (max - 1) * clamp(this.time / TUNE.daySeconds, 0, 1); }

  // 難度（隨天數上升，週五更多）
  get diff() { return this.diffAt(this.level, this.friday); }

  // 任一天的難度（地圖預告用）；升級的「難度 +N 天」「每波多 1 份」也算進來
  diffAt(level, friday) {
    const t = clamp((level + this.mod.extraDays) / TUNE.diffDays, 0, 1);
    return {
      interval: lerp(TUNE.bossInterval[0], TUNE.bossInterval[1], t),
      wave: TUNE.waveBase + Math.round(TUNE.waveGrow * t) + (friday ? TUNE.fridayExtra : 0) + this.mod.waveExtra,
      deadline: lerp(TUNE.deadlineMul[0], TUNE.deadlineMul[1], t),
      phone: lerp(TUNE.phoneInterval[0], TUNE.phoneInterval[1], t),
    };
  }

  clock() {
    const m = 9 * 60 + Math.floor(this.minutes);
    return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  }

  emit(type, data = {}) { this.events.push({ type, ...data }); }
  drainEvents() { const e = this.events; this.events = []; return e; }

  changeStat(stat, delta) {
    if (!delta) return 0;
    const max = stat === 'stamina' ? this.staminaMax : this.stressMax;
    const before = clamp(this[stat], 0, max);
    this[stat] += delta;
    return clamp(this[stat], 0, max) - before;
  }

  recoverStat(stat, delta, continuous = false) {
    const amount = this.changeStat(stat, delta);
    if (stat === 'stamina' ? amount > 0 : amount < 0) this.emit('recovery', { stat, amount, continuous });
  }

  addStress(v) {
    return this.changeStat('stress', v > 0 ? v * this.mod.stressGain : v);
  }
  needHits(t) {
    const base = TASK_TYPES[t.type].hits[t.step];
    return TASK_TYPES[t.type].steps[t.step] === 'printer' ? Math.max(1, base + this.mod.printerHits) : base;
  }

  stationAt(x, y) {
    for (const [id, s] of Object.entries(STATIONS)) {
      if (id === 'meeting' && this.pendingAt(id) === 0) continue;
      if (Math.hypot(x - s.x, y - s.y) <= s.r) return id;
    }
    return null;
  }

  // 看的是座位：人離座時站過去也算「在他位子旁邊」，只是甩不了
  coworkerAt(x, y) {
    return this.coworkers.find((c) => !c.leftOffice && c.trip?.kind !== 'leave' && Math.hypot(x - (c.hx ?? c.x), y - (c.hy ?? c.y)) <= c.r) ?? null;
  }

  // 正在用這個工作站的同事（你要用就得推開他）
  hogAt(stationId) {
    return this.coworkers.find((c) => !this.leadWork.walkers.has(c) && c.trip?.phase === 'use' && c.trip.station === stationId) ?? null;
  }

  pendingAt(stationId) {
    return this.tasks.filter((t) => !t.mess && TASK_TYPES[t.type].steps[t.step] === stationId).length;
  }

  rollUrgency() {
    if (Math.random() < lerp(TUNE.urgentChance[0], TUNE.urgentChance[1], this.diffT)) return 1;
    return 0;
  }

  // 工作站上的候選工作：先比緊急層級，再比剩餘時間
  // 爛攤子不能再做，只能在同事旁邊甩掉（排最前面）
  candidatesAt(stationId) {
    if (stationId === 'coworker' && this.management.enabled) {
      const coworker = this.management.coworkerAtPlayer();
      return coworker ? this.management.candidates(coworker) : [];
    }
    if (stationId === 'coworker') return this.passCandidates();
    return this.tasks
      .filter(t => !t.mess && !t.background && TASK_TYPES[t.type].steps[t.step] === stationId)
      .sort((a, b) => b.urgency - a.urgency || a.timeLeft - b.timeLeft);
  }

  passCandidates() {
    return this.tasks.filter(t => !t.background && (!isManagementCard(t) || t.mess))
      .sort((a, b) => Number(!!b.mess) - Number(!!a.mess) || b.urgency - a.urgency || a.timeLeft - b.timeLeft);
  }

  get messes() { return this.tasks.filter((t) => t.mess); }

  // 現在站的地方：工作站 id，或站在同事旁邊時是 'coworker'
  here() {
    const p = this.player;
    return this.stationAt(p.x, p.y) ?? ((this.management.enabled ? this.management.coworkerAtPlayer() : this.coworkerAt(p.x, p.y)) ? 'coworker' : null);
  }

  focusTask() {
    const here = this.here();
    if (!here) return null;
    const c = this.candidatesAt(here);
    return c.find((t) => t.id === this.focusId) ?? c[0] ?? null;
  }

  cycleFocus() {
    if (this.workLocked) return;
    const here = this.here();
    const c = here ? this.candidatesAt(here) : [];
    if (c.length === 1 && here === 'coworker' && this.management.canSelect(c[0])) this.focusId = c[0].id;
    if (c.length < 2) return;
    const cur = this.focusTask();
    this.focusId = c[(c.indexOf(cur) + 1) % c.length].id;
    this.minigame = null;
    this.emit('focus');
  }

  addTask(type, opts = {}) {
    const def = TASK_TYPES[type];
    const urgency = opts.urgency ?? this.rollUrgency();
    const deadline = def.deadline * URGENCY[urgency].deadline * this.diff.deadline * this.mod.deadline;
    const t = { id: this.nextId++, type, urgency, step: 0, progress: 0, deadline, timeLeft: deadline, wave: opts.wave ?? 0, from: opts.from ?? null };
    Object.assign(t, workTarget(type));
    this.tasks.push(t);
    this.peakTasks = Math.max(this.peakTasks, this.tasks.length);
    this.emit('taskAdded', { task: t });
    if (this.tasks.length === TUNE.tooMuchAt) this.emit('tooMuch');
    return t;
  }

  removeTask(t) {
    this.tasks.splice(this.tasks.indexOf(t), 1);
    if (this.leadWork.meeting?.task === t) this.leadWork.stopMeeting();
    if (this.focusId === t.id) this.focusId = null;
    if (this.meter && this.meter.taskId === t.id) this.meter = null;
    if (this.minigame?.task === t) this.minigame = null;
  }

  blocked(x, y) {
    if (x < BOUNDS.x0 || x > BOUNDS.x1 || y < BOUNDS.y0 || y > BOUNDS.y1) return true;
    const l = x - FOOT_W / 2, r = x + FOOT_W / 2, t = y - FOOT_H, b = y;
    for (const [ox, oy, ow, oh] of OBSTACLES) {
      if (r > ox && l < ox + ow && b > oy && t < oy + oh) return true;
    }
    return false;
  }

  canPetCat() {
    return this.stage === 'play' && !this.over && !this.minigame && !this.here()
      && Math.hypot(this.player.x - this.cat.x, this.player.y - this.cat.y) <= 62;
  }

  updateCat(dt, petting) {
    const c = this.cat;
    const petter = petting ? this.player : this.coworkers.find(actor => actor.working === 'pet' && !actor.remote && !actor.out);
    if (petter) {
      c.state = 'pet';
      c.target = null;
      c.wait = 3;
      c.angle = Math.atan2(petter.x - c.x, petter.y - c.y);
      if (petting) this.recoverStat('stress', -3 * dt, true);
      return;
    }
    if (!c.target) {
      c.state = 'rest';
      c.wait -= dt;
      if (c.wait > 0) return;
      // 這塊中央走道內的任兩點之間都沒有家具。
      c.target = { x: rand([635, 855]), y: rand([380, 550]) };
    }
    const dx = c.target.x - c.x, dy = c.target.y - c.y;
    const distance = Math.hypot(dx, dy), step = TUNE.catSpeed * dt;
    if (distance <= step) {
      Object.assign(c, c.target);
      c.target = null;
      c.state = 'rest';
      c.wait = rand([3, 8]);
      return;
    }
    c.state = 'walk';
    c.angle = Math.atan2(dx, dy);
    c.x += dx / distance * step;
    c.y += dy / distance * step;
  }

  // ---------- 計時條 ----------
  newZone(m) {
    m.zoneStart = 0.08 + Math.random() * (0.84 - this.zoneWidth(m.station));
  }

  zoneWidth(station) { return Math.min(0.7, METERS[station].zone * this.mod.zone * this.mod.zoneSt[station]); }

  meterZones(m = this.meter) {
    const cfg = METERS[m.station];
    const w = this.zoneWidth(m.station);
    const z0 = m.zoneStart, z1 = z0 + w;
    const pc = z0 + w / 2;
    return { z0, z1, p0: pc - cfg.perfect / 2, p1: pc + cfg.perfect / 2 };
  }

  updateMeter(dt, here) {
    const t = here && METERS[here] ? this.focusTask() : null;
    if (!t || isLeadWork(t) || isManagementCard(t) || WORK_MINIGAMES[t.type]) { this.meter = null; return; }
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
    let gain, grade;
    if (m.pos >= p0 && m.pos <= p1) { gain = 2; grade = 'perfect'; this.perfects++; }
    else if (m.pos >= z0 && m.pos <= z1) { gain = 1; grade = 'good'; }
    else { gain = 0; grade = 'miss'; }

    if (grade === 'miss') {
      m.lock = TUNE.missLock;
      this.addStress(TUNE.stressMiss);
      this.emit('hit', { grade, station: m.station });
      return;
    }
    this.newZone(m);
    this.emit('hit', { grade, station: m.station });
    this.advance(t, gain);
  }

  finishMinigame(m, grade, reason) {
    this.minigame = null;
    const cfg = WORK_MINIGAMES[m.task.type];
    if (cfg.mash || cfg.sort) this.seniorQuiet = SENIOR_MINIGAMES.restartQuiet;
    if (grade !== 'miss' && m.task.type === 'reviseAgain' && m.task.step === 0) {
      m.task.deliveryGrade = grade;
      this.advance(m.task, this.needHits(m.task));
      return;
    }
    this.emit('hit', { grade, station: m.station, minigame: m.task.type, pos: m.pos, reason });
    if (grade === 'miss') {
      this.workRetryLock = TUNE.missLock;
      this.addStress(TUNE.stressMiss);
      this.breakCombo('miss');
      return;
    }
    if (grade === 'perfect') this.perfects++;
    const { kpi } = WORK_MINIGAMES;
    const bonus = kpi.base * (kpi.multiplier[grade] - kpi.multiplier.good);
    this.advance(m.task, this.needHits(m.task), bonus);
  }

  advance(t, gain, kpiBonus = 0, delegated = false) {
    const def = TASK_TYPES[t.type];
    t.progress += gain;
    if (t.progress < this.needHits(t)) return;
    t.step++;
    t.progress = 0;
    this.meter = null;
    if (t.step < def.steps.length) { this.emit('stepDone', { task: t }); return; }

    // 完成：在時限內做完 = 連擊 +1，KPI 和減壓都乘連擊倍率
    this.removeTask(t);
    this.doneCount++;
    const prevMult = this.comboMult;
    // 連擊只在「換種類」時 +1；連續做同一種不加、但也不會斷
    const same = this.lastType === t.type;
    if (!delegated) {
      if (!same) this.combo++;
      this.lastType = t.type;
    }
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    const mult = this.comboMult;
    if (mult > prevMult) this.emit('comboTier', { mult, combo: this.combo });
    const u = URGENCY[t.urgency];
    const kpi = Math.round((TUNE.kpiDone[t.type] + kpiBonus) * u.kpi * mult * this.mod.kpi * (delegated ? MANAGEMENT.delegationKpi : 1)) * (this.overtime ? TUNE.overtimeKpi : 1);
    this.addKpi(kpi);
    const reduction = TUNE.stressDone[t.type] * u.stress * mult * this.mod.relief;
    const relief = delegated ? 0 : -this.addStress(-reduction);
    this.emit('taskDone', { task: t, kpi, combo: this.combo, mult, same, relief, delegated });
  }

  addKpi(v) {
    this.kpi += v;
    this.kpiDay += v;
    this.wallet += v;
    if (this.quota && this.kpiDay >= this.quota && this.kpiDay - v < this.quota) this.emit('quotaMet');
    // KPI 達標就升職（可以一次跳好幾階）
    while (this.practiceRank === null && this.nextRank && this.kpi >= this.nextRank.kpi) {
      this.rank++;
      this.promotions.push(this.rankName);
      this.emit('promote', { rank: this.rankName });
    }
  }

  // ---------- 甩鍋 ----------
  // ---------- 多人 ----------
  // 設定哪些同事位置坐的是其他玩家：{ aming: { id, name, out }, ... }
  setRemoteSeats(map) {
    this.remoteSeats = map;
    for (const c of this.coworkers) {
      if (c.remote && !map[c.id]) [c.x, c.y] = c.seat;
      c.remote = map[c.id] ?? null;
      if (c.remote) {
        c.remote.hosp = !!this.remoteHosp[c.remote.id] || !!c.remote.off; // 斷線中（off）比照住院：不收甩鍋
        // 換成真人玩家坐：NPC 不再走動，人回到座位
        Object.assign(c, { leftOffice: false, trip: null, snitchPending: null, moving: false, working: undefined, x: c.hx ?? c.x, y: c.hy ?? c.y });
      }
    }
  }

  // 其他玩家甩過來的工作：先飛過來（可以彈回去），甩鍋券丟的、已經被彈過一次的直接落地
  receiveTask(job, fromName, fromId = null) {
    if (this.mode !== 'play' || !Object.hasOwn(TASK_TYPES, job?.type)) return false;
    if (fromId == null || job.locked || job.bounced) return !!this.acceptTask(job, fromName, fromId, true);
    this.incoming.push({ job, fromName, fromId, t: 0, tried: false });
    this.tipOnce('mp_bounce');
    if (this.incoming.length === 1) this.emit('incoming', { ...this.incoming[0] });
    return true;
  }

  // 飛行中的工作：落地那一刻按工作鍵 = 彈回去；按歪了吃下來而且更急；沒按就照常收下
  // 回傳 true = 這一格的工作鍵被拿來彈了
  updateIncoming(dt, input) {
    const inc = this.incoming[0];
    if (!inc) return false;
    inc.t += dt;
    const f = inc.t / TUNE.bounceWindow;
    let used = false;
    let done = false;
    const tap = this.bounceTap; // 畫面上的「彈回」按鈕
    this.bounceTap = false;
    if ((input.workPressed || tap) && !inc.tried) {
      inc.tried = used = done = true;
      if (Math.abs(f - TUNE.bounceAt) <= TUNE.bounceTol) {
        this.passTotal++;
        this.bounceTotal++;
        this.emit('bounced', { to: inc.fromId, toName: inc.fromName, job: { ...inc.job, bounced: true } });
      } else {
        const t = this.acceptTask(inc.job, inc.fromName);
        if (!t.mess) t.timeLeft = t.deadline = t.deadline * TUNE.bounceMissDeadline;
        this.addStress(TUNE.bounceMissStress);
        this.emit('bounceMiss', { fromName: inc.fromName });
      }
    } else if (f >= TUNE.bounceAt + TUNE.bounceTol) {
      done = true;
      this.acceptTask(inc.job, inc.fromName);
    }
    if (done) {
      this.incoming.shift();
      if (this.incoming[0]) { this.incoming[0].t = 0; this.emit('incoming', { ...this.incoming[0] }); }
    }
    return used;
  }

  // 收下：至少是 ⚡急件，截止時間重算；爛攤子照樣冒煙。回傳新的工作
  acceptTask(job, fromName, fromId = null, direct = false) {
    const type = this.availableTasks.includes(job.type) ? job.type : OFFICE_TASK_TYPES[LEGACY_TASK_FOR[job.type] ?? job.type];
    const urgency = Number.isInteger(job.urgency) ? clamp(job.urgency, 1, URGENCY.length - 1) : 1;
    const t = this.addTask(type, { urgency, from: 'remote' });
    t.fromName = fromName;
    t.locked = !!job.locked;
    if (job.mess) { t.mess = true; t.messLeft = t.messMax = TUNE.messTime + this.mod.messTime; t.timeLeft = 0; }
    this.emit('received', { task: t, fromName, fromId, direct, bounced: !!job.bounced, mess: !!job.mess, locked: t.locked });
    return t;
  }

  // target / task：「甩鍋」搖桿直接指定甩給誰、哪一份（不用走到位子旁邊）。remote = 用搖桿甩（要等冷卻）
  passBlockReason(t, toPlayer) {
    if (!t) return '手上沒工作可以甩';
    if (t.background || (isManagementCard(t) && !t.mess)) return '這份工作目前不能甩鍋';
    if (t.locked) return '🔒 這份是甩鍋券丟來的，換一份再甩';
    if (toPlayer && this.passCool > 0) return `⏳ ${Math.ceil(this.passCool)} 秒後才能再甩`;
    return null;
  }

  get bossWillCatchPass() {
    return this.boss.state !== 'inside' && this.buff.pass <= 0;
  }

  get passWarning() {
    return this.bossWillCatchPass ? '⚠ 老闆在看，現在甩會被抓' : '';
  }

  passTask(target = null, task = null) {
    if (this.workLocked) return;
    if (this.practiceRank !== null) return;
    const c = target ?? this.coworkerAt(this.player.x, this.player.y);
    const t = task ?? (target || this.management.enabled ? this.passCandidates()[0] ?? null : this.focusTask());
    if (c?.leftOffice || c?.trip?.kind === 'leave') { this.emit('hint', { text: c.name + '下班了' }); return; }
    if (c && c.out > 0) { this.emit('hint', { text: `${c.name}崩潰中，不收` }); return; }
    if (c && c.trip) { this.emit('hint', { text: `${c.name}${this.tripText(c)}，等他回座位` }); return; }
    if (!c) { this.emit('hint', { text: '要站到同事桌旁' }); return; }
    if (c.remote && c.remote.out) { this.emit('hint', { text: `${c.remote.name} 已經出局了` }); return; }
    if (c.remote && c.remote.off) { this.emit('hint', { text: `📴 ${c.remote.name} 斷線中，不收` }); return; }
    if (c.remote && c.remote.hosp) { this.emit('hint', { text: `🏥 ${c.remote.name} 住院中，今天不收` }); return; }
    const blocked = this.passBlockReason(t, !!c.remote || !!target);
    if (blocked) { this.emit('hint', { text: blocked }); return; }
    if (this.bossWillCatchPass) {
      const stress = TUNE.stressCaught * (t.mess ? TUNE.messCaughtMul : 1);
      this.addStress(stress);
      this.boss.react = 1.1;
      this.emit('passCaught', { coworker: c, task: t, stress: Math.round(stress * this.mod.stressGain) });
      return;
    }
    this.removeTask(t);
    this.passed++;
    this.passTotal++;
    if (target) this.passCool = TUNE.remotePassCool; // 搖桿甩出去（給玩家或 AI 同事）都要冷卻

    // 拉霸拿到的甩鍋券：這份由同事乾淨收下（不加怨氣、不會被抓、不告狀、不會做壞丟回來）
    if (this.buff.pass > 0) {
      this.buff.pass--;
      // 用券甩給其他玩家：對方甩不掉這份（locked）
      if (c.remote) {
        this.passCool = TUNE.remotePassCool;
        this.emit('passRemote', { coworker: c, to: c.remote.id, task: t, ticket: true, left: this.buff.pass, job: { type: t.type, urgency: t.urgency, mess: !!t.mess, locked: true } });
        return;
      }
      this.emit('passFree', { coworker: c, task: t, mess: !!t.mess, left: this.buff.pass, text: pick(LINES_PUSHOVER) });
      return;
    }

    // 甩給其他玩家：沒有怨氣，直接丟到他手上
    if (c.remote) {
      this.passCool = TUNE.remotePassCool;
      this.emit('passRemote', { coworker: c, to: c.remote.id, task: t, job: { type: t.type, urgency: t.urgency, mess: !!t.mess } });
      return;
    }

    // 爛攤子丟出去 = 同事背鍋，但他會更火大（新人不會生氣）
    const mess = !!t.mess;
    if (c.grudgeMax !== Infinity) c.grudge = Math.min(c.grudgeMax, c.grudge + (mess ? TUNE.messGrudge : 1));
    c.cool = TUNE.grudgeCool;

    // 抓耙子：有機率記下來，過幾秒走去老闆辦公室告狀（走到門口才算數，半路攔下來就沒事）
    if (c.tr.snitch && Math.random() < (mess ? c.tr.snitchMess : c.tr.snitch)) {
      const stress = TUNE.snitchStress * (mess ? 2 : 1);
      const sp = c.snitchPending;
      c.snitchPending = { stress: (sp?.stress ?? 0) + stress, mess: mess || !!sp?.mess, t: sp?.t ?? rand(TUNE.snitchDelay) };
      if (!sp) this.emit('snitchPlan', { coworker: c, text: pick(LINES_SNITCH_PLAN) });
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
      this.addTask(i === 0 ? t.type : pick(this.availableTasks), { urgency: 1, from: c.id });
    }
    this.addStress(TUNE.stressCaught);
    this.emit('grudgeBurst', { coworker: c, count: TUNE.grudgeReturn, text: pick(LINES_RETURN) });
  }

  // 老好人崩潰：手上的全部變急件丟回給你，之後一陣子不收工作
  coworkerBreak(c) {
    const back = c.pile.splice(0);
    for (const job of back) {
      const type = job.type === 'client' || job.type === 'call' ? 'email' : job.type;
      this.addTask(type, { urgency: 1, from: c.id });
    }
    c.grudge = 0;
    c.out = c.tr.breakOut;
    this.addStress(TUNE.stressCaught);
    this.tipOnce('ev_break', { name: c.name });
    this.emit('coworkerBreak', { coworker: c, count: back.length, text: pick(LINES_BREAK) });
  }

  updateCoworkers(dt) {
    if (this.passCool > 0) this.passCool -= dt;
    for (const c of this.coworkers) {
      if (c.remote || c.leftOffice || this.leadWork.walkers.has(c)) continue; // 其他玩家：他自己的遊戲在跑；下班的、去開會的不動
      if (c.out > 0) c.out -= dt;
      this.updateCwTrip(c, dt);
      if (c.grudge > 0) {
        c.cool -= dt;
        if (c.cool <= 0) { c.grudge--; c.cool = TUNE.grudgeCool; }
      }
      // 消化自己手上的工作
      if (!c.pile.length && !c.bossJobs) { c.workT = c.tr.workEvery; continue; }
      if (c.trip || c.out > 0) continue;
      c.workT -= dt;
      if (c.workT > 0) continue;
      c.workT = c.tr.workEvery;
      if (!c.pile.length) {
        c.bossJobs--;
        c.doneToday++;
        continue;
      }
      const job = c.pile.shift();
      // 新人：常搞砸，做壞的變成爛攤子飛回你手上
      if (c.tr.fail && Math.random() < (job.mess ? c.tr.failMess : c.tr.fail)) {
        this.addTask(job.type, { urgency: 1, from: c.id });
        const t = this.tasks[this.tasks.length - 1];
        t.mess = true;
        t.messLeft = t.messMax = TUNE.messTime + this.mod.messTime;
        t.timeLeft = 0;
        this.tipOnce('ev_rookie', { name: c.name });
        this.emit('rookieFail', { coworker: c, task: t, text: pick(LINES_ROOKIE_FAIL) });
      } else c.doneToday++;
    }
  }

  // ---------- 同事走動 ----------
  tripText(c) {
    const tr = c.trip;
    if (!tr) return '';
    if (tr.kind === 'snitch') return tr.phase === 'go' ? '去找老闆告狀' : '告完狀正在走回來';
    return tr.phase === 'back' ? '正在走回座位' : `去${STATIONS[tr.station].name}那邊了`;
  }

  updateCwTrip(c, dt) {
    if (c.angry > 0) c.angry -= dt;
    c.moving = false;
    c.working = undefined;
    const tr = c.trip;
    if (!tr) {
      if (c.out > 0) return;
      if (c.snitchPending) {
        c.snitchPending.t -= dt;
        if (c.snitchPending.t <= 0) this.startSnitch(c);
      } else if (!c.pile.length && !c.bossJobs && this.boss.state === 'inside') {
        c.idleT -= dt;
        if (c.idleT <= 0) this.startErrand(c);
      }
      return;
    }
    if (tr.phase === 'use') {
      c.working = CW_STATION_ANIM[tr.station] ?? 'stand';
      tr.t -= dt;
      if (tr.t <= 0) this.cwReturn(c);
      return;
    }
    // 告狀途中：被你碰到就攔下來
    const p = this.player;
    if (tr.kind === 'snitch' && tr.phase === 'go' && Math.hypot(p.x - c.x, p.y - c.y) <= TUNE.snitchCatch) {
      c.snitchPending = null;
      this.cwReturn(c);
      this.emit('snitchStopped', { coworker: c, text: pick(LINES_SNITCH_STOP) });
      return;
    }
    // 一趟差事最多停一次，摸完沿原路繼續走。
    if (tr.kind === 'errand' && !c.out && !c.snitchPending && Math.hypot(this.cat.x - c.x, this.cat.y - c.y) <= 40) {
      tr.petTime ??= 214 / 30;
      if (tr.petTime > 0) {
        tr.petTime -= dt;
        c.working = 'pet';
        return;
      }
    }
    const speed = tr.kind === 'snitch' && tr.phase === 'go' ? TUNE.snitchWalk : TUNE.cwWalk;
    let step = speed * dt;
    while (step > 0 && tr.i < tr.path.length) {
      const [tx, ty] = tr.path[tr.i];
      const dx = tx - c.x, dy = ty - c.y, d = Math.hypot(dx, dy);
      if (d <= step) { c.x = tx; c.y = ty; step -= d; tr.i++; continue; }
      c.x += (dx / d) * step; c.y += (dy / d) * step;
      step = 0;
    }
    c.moving = tr.i < tr.path.length;
    if (!c.moving && tr.kind === 'leave') {
      c.leftOffice = true;
      c.trip = null;
    } else if (!c.moving) this.cwArrive(c);
  }

  startErrand(c) {
    const routes = CW_ERRANDS[c.id];
    const here = this.here();
    const free = routes ? Object.keys(routes).filter((s) => s !== here && !this.hogAt(s) && !this.coworkers.some((o) => o.trip?.station === s)) : [];
    c.idleT = rand(TUNE.cwIdle);
    if (!free.length) return;
    const station = pick(free);
    c.trip = { kind: 'errand', station, path: [[c.hx, c.hy], ...routes[station]], i: 0, phase: 'go', t: 0 };
  }

  startSnitch(c) {
    const path = SNITCH_ROUTE[c.id] ?? [[BOSS_DOOR.x, BOSS_DOOR.y]];
    c.trip = { kind: 'snitch', station: 'boss', path: [[c.hx, c.hy], ...path], i: 0, phase: 'go', t: 0 };
    this.tipOnce('ev_snitch', { name: c.name });
    this.emit('snitchGo', { coworker: c });
  }

  cwArrive(c) {
    const tr = c.trip;
    if (tr.phase === 'back') {
      c.trip = null;
      [c.x, c.y] = c.seat;
      c.idleT = rand(TUNE.cwIdle);
      return;
    }
    if (tr.kind === 'snitch') {
      const sp = c.snitchPending;
      c.snitchPending = null;
      if (sp) {
        this.addStress(sp.stress);
        this.breakCombo('snitch');
        this.emit('snitch', { coworker: c, mess: sp.mess, stress: Math.round(sp.stress * this.mod.stressGain), text: pick(LINES_SNITCH) });
      }
      this.cwReturn(c);
      return;
    }
    // 到了工作站：你正站在那裡（或別人在用）→ 算了，走回去
    if (this.here() === tr.station || this.coworkers.some((o) => o !== c && o.trip?.phase === 'use' && o.trip.station === tr.station)) {
      this.cwReturn(c);
      return;
    }
    tr.phase = 'use';
    tr.t = rand(TUNE.cwUse);
  }

  // 照原路走回座位（從現在走到的地方倒著走）
  cwReturn(c) {
    const tr = c.trip;
    const back = tr.path.slice(0, Math.min(tr.i, tr.path.length - 1)).reverse();
    back.push(c.seat);
    c.trip = { ...tr, phase: 'back', path: back, i: 0 };
  }

  // 推開占著工作站的同事：他走回座位、頭上冒 💢、怨氣 +1（新人不會生氣）
  shove(c) {
    const station = c.trip.station;
    c.angry = TUNE.shoveAngry;
    if (c.grudgeMax !== Infinity && TUNE.shoveGrudge) {
      c.grudge = Math.min(c.grudgeMax, c.grudge + TUNE.shoveGrudge);
      c.cool = TUNE.grudgeCool;
    }
    this.cwReturn(c);
    this.tipOnce('ev_shove', { name: c.name });
    this.emit('shove', { coworker: c, station, text: pick(LINES_SHOVE) });
  }

  breakCombo(reason) {
    if (this.combo >= 2) this.emit('comboBreak', { combo: this.combo, reason });
    this.combo = 0;
    this.lastType = null;
  }

  // ---------- 主迴圈 ----------
  // 第一天：看當下狀況，一次跳一個提示（view 決定文字）
  tutorTips() {
    const t = this.time;
    if (t > 0.3) this.tip('move');
    if (this.minigame) this.tip('workGame');
    if (this.meter) this.tip('meter');
    if (this.doneCount >= 1) this.tip('done');
    if (this.tasks.some((k) => k.type === 'filing')) this.tip('filing');
    if (this.tasks.length >= 3) this.tip('many');
    if (this.combo >= 2) this.tip('combo');
    if (this.staminaRatio < 0.65) this.tip('slack');
    if (t > 15 && this.tasks.length >= 3) this.tip('pass'); // 第一天早點教甩鍋（做得快的人也看得到）
  }

  hidePocket() {
    this.pocketActive = false;
    if (this.pocket === 'chocolate') this.pocketUsed = 0;
  }

  usePocket(dt) {
    const item = POCKET_ITEMS[this.pocket];
    this.pocketActive = true;
    const used = Math.min(dt, item.seconds - this.pocketUsed);
    this.pocketUsed += used;
    if (this.pocket === 'ball') this.recoverStat('stress', -item.relief * used, true);
    else if (this.boss.state !== 'inside' && !this.boss.sawChocolate) {
      this.boss.sawChocolate = true;
      this.boss.react = 1.1;
      this.addStress(item.caughtStress);
      this.emit('caught', { snack: true });
    }
    if (this.pocketUsed >= item.seconds - 1e-9) {
      if (item.stamina) this.recoverStat('stamina', Math.min(item.stamina, this.staminaMax - this.stamina));
      this.emit('pocketDone', { name: item.name });
      this.pocket = null;
      this.pocketActive = false;
    }
  }

  update(dt, input) {
    if (this.stage === 'shiftChoice' || this.stage === 'bell') {
      for (const c of this.coworkers) if (c.trip?.kind === 'leave') this.updateCwTrip(c, dt);
      if (this.stage === 'bell') {
        this.bellT += dt;
        if (this.bellT >= TUNE.bellSeconds) this.toBill();
      }
      return;
    }
    if (this.stage === 'play' && this.over === 'hospital') { this.updateHospital(dt); return; }
    if (this.stage !== 'play' || this.over) return;
    const practice = this.practiceRank !== null;
    if (!input.exploreOnly && !practice) this.time += dt;
    const p = this.player;
    const wasConference = !!this.management.meeting;
    const usingPocket = this.pocket && input.pocket && !input.exploreOnly && !this.workLocked;
    if (usingPocket) {
      this.usePocket(dt);
      input = { ...input, dx: 0, dy: 0, work: false, workPressed: false, workPressCount: 0, workReleased: false };
    } else this.hidePocket();
    this.workRetryLock = Math.max(0, this.workRetryLock - dt);
    if (this.seniorQuiet > 0) {
      this.seniorQuiet = input.work || input.workPressed ? SENIOR_MINIGAMES.restartQuiet : Math.max(0, this.seniorQuiet - dt);
    }

    // 移動（體力低時變慢）
    let { dx, dy } = input;
    const len = Math.hypot(dx, dy);
    p.moving = len > 0 && !input.work && !input.workPressed && !this.minigame && !this.workLocked;
    // 跑步：按住才跑，體力太低跑不動
    const wantRun = p.moving && !!input.run;
    const canRun = this.staminaRatio > TUNE.runMinRatio;
    if (wantRun && !canRun && !p.winded) this.emit('hint', { text: '😮‍💨 喘不過氣，跑不動了' });
    p.winded = wantRun && !canRun;
    p.running = wantRun && canRun;
    if (p.running && !input.exploreOnly) this.changeStat('stamina', -TUNE.runStamina * dt);
    if (p.moving) {
      const speed = (p.running ? TUNE.runSpeed : TUNE.walkSpeed) * (this.staminaRatio < 0.25 ? TUNE.tiredSpeedMul : 1) * this.stressSpeedMul * this.mod.speed * (1 + this.buff.speed);
      dx = (dx / len) * speed * dt; dy = (dy / len) * speed * dt;
      if (!this.blocked(p.x + dx, p.y)) p.x += dx;
      if (!this.blocked(p.x, p.y + dy)) p.y += dy;
      if (dx !== 0) p.facing = dx > 0 ? 1 : -1;
    }
    if (input.exploreOnly) return;
    if (this.newWorkTips()) return;
    if (this.level === 0) this.tutorTips();
    // 第一次走到某個同事旁邊：介紹他的個性（坐著真人玩家的位置不算）
    const cw = this.coworkerAt(p.x, p.y);
    if (cw && !cw.remote && cw.tr) this.tipOnce(`cw_${cw.trait}`, { name: cw.name });
    // 多人：一開始就說明怎麼甩給其他玩家；第一次走到玩家的位子再提醒一次
    if (this.time > 1 && this.coworkers.some((c) => c.remote && !c.remote.out)) this.tipOnce('mp_pass');

    const here = this.here();
    // 同事占著這個工作站：要先按工作鍵把他推開，才能做事
    const hog = here && !this.minigame && !this.workLocked ? this.hogAt(here) : null;
    this.updateMeter(dt, hog || usingPocket ? null : here);
    p.working = null;

    // 多人：有工作飛過來時，工作鍵先拿來彈回去
    const bounced = this.updateIncoming(dt, this.workLocked ? { ...input, workPressed: false } : input);
    if (bounced) input = { ...input, workPressed: false, workPressCount: 0 };
    const petting = !bounced && !usingPocket && !this.workLocked && (input.work || input.workPressed) && this.canPetCat();
    this.updateCat(dt, petting);
    if (hog) {
      if (input.workPressed) this.shove(hog);
      input = { ...input, work: false, workPressed: false, workPressCount: 0 };
    }

    // 飲水機按住休息，咖啡機每按一下喝一杯
    if (this.workLocked) {
      p.moving = false;
    } else if (petting) {
      p.working = 'pet';
    } else if (this.minigame) {
      if (!usingPocket) this.workGames.updateMinigame(dt, input);
    }
    else if (here === 'cooler' && input.work) {
      p.working = 'cooler';
      const regen = TUNE.slackRegen * this.mod.slack * dt;
      const relief = TUNE.slackStress * dt;
      this.recoverStat('stamina', regen, true);
      this.recoverStat('stress', -relief, true);
    } else if (here === 'coffee' && input.workPressed) this.drinkCoffee();
    else if (input.workPressed) {
      const task = here && (here !== 'coworker' || this.management.enabled) ? this.focusTask() : null;
      const cfg = task && WORK_MINIGAMES[task.type];
      if (here === 'coworker' && this.management.enabled) {
        const colleague = this.management.coworkerAtPlayer();
        if (colleague) this.management.act(colleague, task, dt);
      } else if (this.management.enabled && isManagementCard(task)) {
        if (task.timeLeft > dt) {
          if (task.type === 'bossConference') {
            if (this.boss.state === 'inside') this.management.start(task);
            else this.emit('hint', { text: '等老闆回辦公室再開會' });
          } else this.advance(task, this.needHits(task));
        }
      } else if (isLeadWork(task)) {
        if (task.timeLeft > dt) this.leadWork.interact(task);
      } else if (isWorkDelivery(task)) {
        if (!this.seniorQuiet && task.deliveryGrade && task.timeLeft > dt) {
          this.finishMinigame({ task, station: here }, task.deliveryGrade);
        }
      } else if (cfg) {
        if (!this.workRetryLock && !((cfg.mash || cfg.sort) && this.seniorQuiet > 0) && task.timeLeft > dt) {
          if (this.management.enabled) task.started = true;
          this.workGames.startMinigame(task, here, input.work, input.dx);
          // 升職後解鎖的新小遊戲（按住 / 連按 / 分類）：第一次玩各教一次怎麼操作
          if (cfg.hold || cfg.mash || cfg.sort) this.tipOnce(`mg_${task.type}`);
          if (cfg.mash && input.workPressCount > 1) {
            this.workGames.updateMashMinigame(this.minigame, cfg, 0, input.workPressCount - 1);
          }
        }
      } else if (this.meter) this.hit();
      else if (here === 'coworker') { // 甩鍋不用工作鍵：在同事旁邊按的人多半是想甩，提醒正確按法
        this.emit('hint', { text: '甩鍋：電腦按住 G 用滑鼠瞄準，手機用「甩鍋」搖桿' });
      }
      else if (!here) this.emit('hint', { text: '要站到工作站上' });
      else if (here !== 'cooler' && here !== 'coffee') this.emit('hint', { text: '這裡沒事做' });
    }
    if (this.minigame && !usingPocket) p.working = this.minigame.station;
    else if (this.meter) p.working = this.meter.station;

    this.leadWork.update(dt);
    this.management.update(dt, wasConference && input.workPressed);
    if (practice) {
      this.updateTaskDeadlines(dt, true);
      return;
    }

    // 壓力：手上任務越多漲越快
    const ramp = this.dayRamp(TUNE.stressRamp);
    this.addStress(Math.max(0, this.tasks.length - TUNE.stressFrom) * TUNE.stressPerTask * dt * ramp);
    if (this.tooMuch) this.addStress(TUNE.stressTooMuch * dt * ramp);
    this.stress = clamp(this.stress, 0, this.stressMax);

    // 壓力跨過高壓線：提醒一次（再降下來才會重新提醒）
    const hiNow = this.stressRatio >= TUNE.stressHighAt;
    if (hiNow && !this.stressHigh) this.emit('stressHigh');
    this.stressHigh = hiNow;

    // 壓力 → 每隔一段時間扣體力，壓力越高扣越多
    this.stressClock += dt;
    if (this.stressClock >= TUNE.stressTick) {
      this.stressClock -= TUNE.stressTick;
      const d = this.drainPerTick;
      if (d > 0.05) {
        this.changeStat('stamina', -d);
        this.lastDrain = d;
        this.emit('stressTick', { amount: d });
      }
    }

    this.updateTaskDeadlines(dt, false);
    if (!this.management.officeOccupied) this.updateBoss(dt);
    this.updatePhone(dt);
    this.updateCoworkers(dt);

    this.stamina = clamp(this.stamina, 0, this.staminaMax);
    this.stress = clamp(this.stress, 0, this.stressMax);

    if (this.stamina <= 0) this.end('hospital');
    else if (this.overtime && this.time >= TUNE.daySeconds + TUNE.overtimeSeconds) this.end('win');
    else if (!this.overtime && this.time >= TUNE.daySeconds) {
      this.time = TUNE.daySeconds;
      this.stage = 'shiftChoice';
      this.hidePocket();
      this.startDepartures();
    }
  }

  updateTaskDeadlines(dt, practice) {
    // 任務時限：逾期先變爛攤子（冒煙，可以甩鍋），冒完才算搞砸
    for (const t of [...this.tasks]) {
      if (practice && !isLeadWork(t) && !isManagementCard(t) && !t.background) continue;
      t.timeLeft -= dt;
      if (t.timeLeft <= 0 && !t.mess) {
        t.mess = true;
        delete t.background;
        t.messLeft = t.messMax = TUNE.messTime + this.mod.messTime;
        if (this.focusId === t.id) this.focusId = null;
        if (this.meter && this.meter.taskId === t.id) this.meter = null;
        if (this.minigame?.task === t) this.minigame = null;
        this.emit('messStart', { task: t });
        this.breakCombo('late'); // 沒在時限內完成 → 連擊中斷
      }
      if (t.mess) t.messLeft -= dt;
      if (t.mess && t.messLeft <= 0) {
        this.removeTask(t);
        this.failed++;
        const stress = TUNE.stressFail * URGENCY[t.urgency].fail * this.mod.failStress;
        this.addStress(stress);
        this.emit('taskFailed', { task: t, stress: Math.round(stress * this.mod.stressGain) });
      }
    }
  }

  startDepartures() {
    for (const c of this.coworkers) {
      if (c.remote || c.out > 0 || Math.random() >= 0.65) continue;
      // 先沿原路回座位前走道，再穿過前牆中央的紅地毯。
      const tr = c.trip;
      let path = [];
      if (tr?.phase === 'back') path = tr.path.slice(tr.i, -1);
      else if (tr) path = tr.path.slice(0, tr.i).reverse();
      path.push([c.hx, c.hy], [690, c.hy], [690, 716], [690, 765]);
      c.snitchPending = null;
      c.trip = { kind: 'leave', phase: 'go', path, i: 0 };
    }
  }

  chooseShift(stay) {
    if (this.stage !== 'shiftChoice') return;
    if (!stay) { this.end('win'); return; }
    this.stage = 'play';
    this.overtime = true;
    if (!this.tasks.length) this.addTask(pick(this.availableTasks));
    if (!this.overtimeLines.length) this.overtimeLines = [...LINES_OVERTIME];
    const line = pick(this.overtimeLines.filter(text => text !== this.lastOvertimeLine));
    this.overtimeLines.splice(this.overtimeLines.indexOf(line), 1);
    this.lastOvertimeLine = line;
    this.emit('overtime', { text: line });
  }

  drinkCoffee() {
    this.player.working = 'coffee';
    const relief = Math.min(this.stress, Math.round(TUNE.coffeeRelief * this.mod.coffeeRelief));
    this.recoverStat('stress', -relief);
    this.emit('coffee', { relief });
  }

  throwBossWork() {
    this.wave++;
    const refill = this.refillPending;
    if (refill) { this.refillPending = false; this.refills++; }
    const want = this.diff.wave + (refill ? TUNE.refillExtra : 0);
    const count = Math.max(0, Math.min(want, TUNE.taskCap - this.tasks.length));
    const pool = this.availableTasks.filter(type => type !== 'client');
    const playerJobs = Array.from({ length: count }, () => pick(pool));
    const staff = this.coworkers.filter(c => !c.leftOffice && c.trip?.kind !== 'leave' && c.out <= 0 && !c.remote?.out && !c.remote?.hosp)
      .map(c => ({ coworker: c, type: pick(pool), remote: c.remote?.id }));
    const delivery = { elapsed: 0, duration: WORK_FLIGHT, playerJobs, staff, want };
    this.boss.delivery = delivery;
    const lines = refill ? LINES_REFILL : this.tasks.length + count >= TUNE.tooMuchAt ? LINES_TOO_MUCH : LINES_NORMAL;
    this.emit('bossSay', { text: pick(lines), count, wave: this.wave, refill, tooMuch: lines === LINES_TOO_MUCH, delivery });
  }

  landBossWork(delivery) {
    this.emit('bossWorkLanded', { delivery });
    const jobs = delivery.playerJobs.slice(0, Math.max(0, TUNE.taskCap - this.tasks.length));
    for (const type of jobs) this.addTask(type, { wave: this.wave });
    const overflow = delivery.want - jobs.length;
    if (overflow > 0) {
      this.addStress(overflow * TUNE.stressOverflow);
      this.emit('overflow', { count: overflow });
    }
    for (const { coworker: c, remote } of delivery.staff) {
      if (remote != null || c.remote || c.out > 0 || c.leftOffice || c.trip?.kind === 'leave') continue;
      c.bossJobs++;
      if (!this.leadWork.walkers.has(c) && c.trip?.kind === 'errand' && c.trip.phase !== 'back') this.cwReturn(c);
    }
  }

  updateBoss(dt) {
    const b = this.boss;
    if (b.delivery) {
      b.delivery.elapsed += dt;
      if (b.delivery.elapsed >= b.delivery.duration) {
        this.landBossWork(b.delivery);
        b.delivery = null;
      }
    }
    const visible = b.state !== 'inside';

    // 在茶水間被老闆看到：壓力上升、連擊中斷
    const slacking = this.player.working === 'cooler' || this.player.working === 'coffee';
    if (visible && !b.caughtThisTrip && slacking) {
      b.caughtThisTrip = true;
      b.react = 1.1;
      const coffeePenalty = this.player.working === 'coffee' ? this.mod.coffeeCaughtStress : 0;
      const stress = TUNE.stressCaught * this.mod.caughtStress + coffeePenalty;
      this.addStress(stress);
      this.emit('caught', { stress: Math.round(stress * this.mod.stressGain) });
      this.breakCombo('caught');
    }

    // 任務欄全空 → 老闆馬上加碼（第一波之後才算）
    if (this.wave > 0 && this.tasks.length === 0 && !this.refillPending && b.state === 'inside') {
      this.refillPending = true;
      b.timer = Math.min(b.timer, TUNE.refillDelay);
      this.emit('refill');
    }

    // 抓包時停步指向玩家，避免角色邊走邊滑行。
    if (b.react > 0) {
      b.react = Math.max(0, b.react - dt);
      b.moving = false;
      return;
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
      b.timer -= dt;
      const warnAt = this.mod.warn ?? TUNE.bossWarn;
      // 倒推出發時間，走到門後就能接著推門。
      const toDoor = b.timer <= DOOR_OPEN_SECONDS + Math.hypot(BOSS_IN.x - b.x, BOSS_IN.y - b.y) / 170;
      b.moving = false;
      if (toDoor) {
        b.moving = !walk(BOSS_IN, 170);
        b.facing = 1;
        if (!b.moving && b.timer <= DOOR_OPEN_SECONDS) {
          b.doorProgress = Math.min(1, b.doorProgress + dt / DOOR_OPEN_SECONDS);
        }
      } else {
        if (b.pause > 0) b.pause -= dt;
        else if (!b.goal) b.goal = pick(BOSS_SPOTS.filter((s) => Math.hypot(s.x - b.x, s.y - b.y) > 30));
        else if (walk(b.goal, 60)) { b.goal = null; b.pause = 1 + Math.random() * 2.5; }
        else b.moving = true;
      }
      if (b.timer <= warnAt && !b.warned) {
        b.warned = true;
        this.emit('bossWarn');
        this.tip('boss');
      }
      if (b.timer <= 0 && b.doorProgress === 1) {
        b.state = 'out';
        b.goal = null;
        b.caughtThisTrip = false;
        b.sawChocolate = false;
        this.emit('bossOut');
      }
    } else if (b.state === 'out') {
      if (b.y < BOSS_DOOR.y - 2) { walk(BOSS_DOOR, 280); }
      else if (walk(BOSS_DROP, 260)) {
        b.state = 'drop';
        b.wait = 1.35;
        b.thrown = false;
      }
    } else if (b.state === 'drop') {
      b.wait -= dt;
      if (!b.thrown && b.wait <= 1.1) {
        b.thrown = true;
        this.throwBossWork();
      }
      if (b.wait <= 0) b.state = 'back';
    } else if (b.state === 'back') {
      if (!b.atDoor) { if (walk(BOSS_DOOR, 280)) b.atDoor = true; }
      else if (walk(BOSS_IN, 200)) {
        b.atDoor = false;
        b.state = 'inside';
        b.doorProgress = 0;
        b.goal = null;
        b.pause = 1;
        b.warned = false;
        b.timer = this.diff.interval * (0.9 + Math.random() * 0.2);
      }
    }
  }

  updatePhone(dt) {
    this.phoneTimer -= dt;
    if (this.phoneTimer <= 0) {
      if (this.tasks.length >= TUNE.taskCap) {
        this.addStress(TUNE.stressOverflow);
        this.emit('overflow', { count: 1, phone: true });
        this.phoneTimer = this.diff.phone * (0.8 + Math.random() * 0.4);
        return;
      }
      this.addTask('client');
      this.emit('phoneRing');
      this.tip('phone');
      this.phoneTimer = this.diff.phone * (0.8 + Math.random() * 0.4);
    }
  }

  // ---------- 測試工具（F3 / F4，調參面板也有按鈕） ----------
  // 直接下班：在地圖或拉霸畫面按也行，會自動拉霸再下班，停在抽卡畫面
  debugFinishDay() {
    this.toMap();
    if (this.stage === 'map') this.toDaySlot();
    if (this.stage === 'daySlot') { if (!this.slot) this.spinSlot(); this.continueSlot(); }
    if (this.stage !== 'play') return false;
    this.time = TUNE.daySeconds;
    this.end('win');
    return true;
  }

  // 手上所有任務立刻完成（照正常規則算 KPI、連擊、減壓；爛攤子不算）
  debugCompleteAll() {
    if (this.stage !== 'play') return 0;
    let n = 0;
    for (const t of [...this.tasks]) {
      if (t.mess) continue;
      t.step = TASK_TYPES[t.type].steps.length - 1;
      t.progress = 0;
      this.advance(t, this.needHits(t));
      n++;
    }
    return n;
  }

  // 送醫院 → 今天剩下的工作全部作廢。多人：住院觀戰到下班；單人：直接收工結算（見 end）
  hospitalize(solo = false) {
    this.leadWork.stopMeeting();
    this.management.clear();
    this.minigame = null;
    this.meter = null;
    this.tasks = [];
    this.incoming = [];
    this.focusId = null;
    this.combo = 0;
    this.refillPending = false;
    Object.assign(this.player, { moving: false, running: false, winded: false, working: null });
    this.hospitalDay = true;
    if (solo) return;
    this.over = 'hospital';
    this.emit('hospital', {});
  }

  // 住院中：時鐘照走（跟大家同時下班），體力 / 壓力慢慢恢復；下班照常考核業績、進商店
  updateHospital(dt) {
    this.time += dt;
    const k = Math.min(1, dt / 20), calm = this.stressMax * TUNE.hospitalStress;
    this.stamina += (this.staminaMax * TUNE.hospitalStamina - this.stamina) * k;
    if (this.stress > calm) this.stress += (calm - this.stress) * k;
    if (this.time >= TUNE.daySeconds) {
      this.over = null;
      this.end('win'); // 業績照算住院前賺到的；沒達標記警告，一週滿 3 次一樣開除
    }
  }

  // 多人：其他玩家的狀態（目前只看是不是住院中；住院的人不收甩鍋）
  setRemoteStatus(id, s) {
    const hosp = s?.mode === 'hospital';
    this.remoteHosp[id] = hosp;
    for (const c of this.coworkers) if (c.remote?.id === id) c.remote.hosp = hosp || !!c.remote.off;
  }

  end(result) {
    this.leadWork.stopMeeting();
    this.management.clear();
    this.hidePocket();
    if (result === 'hospital') {
      if (this.multi) { this.hospitalize(); return; }
      // 單人：送醫不再 Game Over。今天提早收工（已賺的 KPI 照算），明天住院，後天回來上班
      this.hospitalize(true);
      result = 'win';
    }
    this.minigame = null;
    if (result === 'win') {
      // 業績考核：正職起要達標，沒達標記一次警告，一週累積 strikesMax 次 → 開除
      // 單人送醫那天不記警告（少賺的 KPI 跟少上的一天就是代價）
      const met = !this.quota || this.kpiDay >= this.quota;
      const excused = this.skipTomorrow;
      if (!met && !excused) this.strikes++;
      const fired = !met && !excused && this.strikes >= TUNE.strikesMax;
      this.verdict = { quota: this.quota, met, strikes: this.strikes, fired, excused };
      if (this.practiceRank === null && typeof window !== 'undefined') {
        const key = `office.shiftBest.v1.${this.multi ? 'multi' : 'solo'}.${this.shiftRank}`;
        const score = this.multi ? this.kpiDay : this.doneCount;
        try {
          const stored = localStorage.getItem(key);
          if (stored !== null && /^\d+$/.test(stored)) this.previousBest = Number(stored);
          if (this.previousBest === null || score > this.previousBest) localStorage.setItem(key, String(score));
        } catch { /* 瀏覽器停用儲存時仍照常結算。 */ }
      }
      this.history.push({ week: this.week, day: this.day, kpi: this.kpiDay, quota: this.quota, met, done: this.doneCount, maxCombo: this.maxCombo, promotions: [...this.promotions], hospital: this.hospitalDay });
      if (fired) result = 'fired';
    }
    this.over = result;
    if (result === 'win') {
      // 下班收尾：鐘響（畫面凍結）→ 今日帳單 → 商店
      this.rollShop();
      this.stage = 'bell';
      this.bellT = 0;
      this.emit('bell', { left: this.tasks.length, hospital: this.hospitalDay });
      return;
    }
    this.stage = 'lose';
    this.emit('gameOver', { result });
  }

  // 鐘響結束 → 今日帳單（沒做完的工作就這樣放著，不再結算）
  toBill() {
    if (this.stage !== 'bell') return;
    this.stage = 'bill';
    this.emit('gameOver', { result: 'win' });
  }

  skipBell() { if (this.stage === 'bell') this.toBill(); }

  leaveBill() {
    if (this.stage !== 'bill') return;
    this.stage = 'shop';
    this.tipOnce('shop'); // 第一次進商店：說明花錢不會扣升職用的累積 KPI
  }
}
