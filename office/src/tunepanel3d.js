// F1 調參面板：直接讀 game3d.js / progress3d.js 的數值表自動產生，邊玩邊改。
// - 表裡新增的數字會自動出現在面板上，不用改這個檔案
// - 想要中文名稱或滑桿範圍：在下面的 LABELS 加一行 '路徑': ['名稱', 最小, 最大, 間隔]
// - 調過的數值存在瀏覽器（localStorage），重新整理還在；「匯出」會複製成 JSON
import GUI from 'https://cdn.jsdelivr.net/npm/lil-gui@0.20/+esm';
import { TUNE, METERS, TASK_TYPES, URGENCY, TRAITS } from './game3d.js';
import { RANKS, SLOT_SYMBOLS, CARDS, CARD_TIERS } from './progress3d.js';

const STORE_KEY = 'toomuch3d.tune.v1';

// 面板上的分組：[資料夾名稱, 路徑前綴, 物件]
const SECTIONS = [
  ['基本數值', 'TUNE', TUNE],
  ['計時條', 'METERS', METERS],
  ['任務種類', 'TASK_TYPES', TASK_TYPES],
  ['緊急層級', 'URGENCY', URGENCY],
  ['職級 KPI 門檻', 'RANKS', RANKS],
  ['同事個性', 'TRAITS', TRAITS],
  ['上班前拉霸（每個 / 三同大獎）', 'SLOT_SYMBOLS', SLOT_SYMBOLS],
  ['下班商店', 'CARDS', CARDS],
  ['卡片稀有度', 'CARD_TIERS', CARD_TIERS],
];

// 中文名稱與滑桿範圍（沒列到的就顯示原本的名字、用數字輸入框）
const LABELS = {
  'TUNE.daySeconds': ['一天秒數', 30, 600, 5],
  'TUNE.stressCarry': ['壓力留到隔天比例', 0, 1, 0.05],
  'TUNE.stressTick': ['壓力扣體力：每幾秒', 0.5, 10, 0.5],
  'TUNE.stressDrainMax': ['壓力 100 時每次扣體力', 0, 30, 0.5],
  'TUNE.stressFrom': ['超過幾份開始漲壓力', 0, 10, 1],
  'TUNE.stressRamp': ['傍晚壓力上升速度倍率（早上 ×1）', 1, 8, 0.1],
  'TUNE.drainRamp': ['傍晚壓力扣體力倍率（早上 ×1）', 1, 8, 0.1],
  'TUNE.stressPerTask': ['每多一份每秒漲壓力', 0, 3, 0.05],
  'TUNE.tooMuchAt': ['TOO MUCH 份數', 2, 15, 1],
  'TUNE.stressTooMuch': ['TOO MUCH 每秒多漲', 0, 5, 0.1],
  'TUNE.stressMiss': ['按歪 壓力', 0, 10, 0.5],
  'TUNE.stressFail': ['搞砸 壓力', 0, 40, 1],
  'TUNE.stressCaught': ['被抓 壓力', 0, 30, 1],
  'TUNE.missLock': ['按歪鎖住秒數', 0, 1.5, 0.05],
  'TUNE.kpiDone': ['完成 KPI'],
  'TUNE.stressDone': ['完成 減壓'],
  'TUNE.comboTiers': ['連擊門檻 [連擊數, 倍率]'],
  'TUNE.slackRegen': ['摸魚每秒回體力', 0, 40, 0.5],
  'TUNE.slackStress': ['摸魚每秒降壓力', 0, 20, 0.5],
  'TUNE.coffeeHold': ['咖啡按住秒數', 0.1, 3, 0.1],
  'TUNE.coffeeHeal': ['咖啡回體力', 0, 100, 1],
  'TUNE.coffeeCooldown': ['咖啡冷卻秒數', 0, 60, 1],
  'TUNE.refillDelay': ['清空後幾秒加碼', 0, 10, 0.1],
  'TUNE.refillExtra': ['加碼多幾份', 0, 10, 1],
  'TUNE.diffDays': ['幾天難度到頂', 1, 60, 1],
  'TUNE.bossFirst': ['第一波秒數', 0, 30, 0.5],
  'TUNE.bossWarn': ['老闆預告秒數', 0, 5, 0.1],
  'TUNE.bossInterval': ['波次間隔 [第1天, 到頂]'],
  'TUNE.waveBase': ['每波基本份數', 0, 10, 1],
  'TUNE.waveGrow': ['到頂時每波多幾份', 0, 10, 1],
  'TUNE.fridayExtra': ['週五每波多幾份', 0, 5, 1],
  'TUNE.phoneFirst': ['第一通電話秒數', 0, 60, 1],
  'TUNE.phoneInterval': ['電話間隔 [第1天, 到頂]'],
  'TUNE.deadlineMul': ['時限倍率 [第1天, 到頂]'],
  'TUNE.urgentChance': ['⚡急 機率 [第1天, 到頂]'],
  'TUNE.grudgeCool': ['怨氣消退秒數', 1, 60, 1],
  'TUNE.grudgeReturn': ['怨氣爆發丟回份數', 0, 6, 1],
  'TUNE.messTime': ['爛攤子冒煙秒數', 0, 15, 0.5],
  'TUNE.messGrudge': ['甩爛攤子怨氣', 0, 5, 1],
  'TUNE.messCaughtMul': ['甩爛攤子被抓倍率', 1, 5, 0.5],
  'TUNE.snitchStress': ['被告狀 壓力', 0, 30, 1],
  'TUNE.rewardJackpot': ['週五升級拉霸大獎機率', 0, 1, 0.01],
  'TUNE.cardBase': ['商店基本上架數', 1, 6, 1],
  'TUNE.cardMoreDone': ['完成幾份多上架一個'],
  'TUNE.cardRareCombo': ['稀有貨需要連擊', 1, 30, 1],
  'TUNE.cardEpicCombo': ['史詩貨需要連擊', 1, 40, 1],
  'TUNE.shopPrice': ['永久加成基本價', 0, 300, 5],
  'TUNE.shopPriceStep': ['每買一個漲價', 0, 100, 5],
  'TUNE.shopTierPrice': ['價格倍率 [普通, 稀有, 史詩]'],
  'TUNE.shopItemPrice': ['明天道具價格', 0, 200, 5],
  'TUNE.shopReroll': ['重新進貨價格', 0, 200, 5],
  'TUNE.quota': ['每日業績目標（依職級）'],
  'TUNE.quotaWeekAdd': ['每週目標增加比例', 0, 1, 0.05],
  'TUNE.strikesMax': ['幾次沒達標開除', 1, 10, 1],
};

const SKIP_KEYS = new Set(['color']); // 顏色不放進面板

// 走訪所有數字欄位：cb(path, obj, key)
function walk(obj, path, cb) {
  for (const [k, v] of Object.entries(obj)) {
    if (SKIP_KEYS.has(k)) continue;
    const p = `${path}.${k}`;
    if (typeof v === 'number') { if (Number.isFinite(v)) cb(p, obj, k); }
    else if (v && typeof v === 'object') walk(v, p, cb);
  }
}

function snapshot() {
  const out = {};
  for (const [, prefix, obj] of SECTIONS) walk(obj, prefix, (p, o, k) => { out[p] = o[k]; });
  return out;
}

const DEFAULTS = snapshot();

// 存起來的值套回去（路徑不存在或型別不對就略過，所以改名、刪欄位都不會壞）
function applySaved() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE_KEY) || '{}'); } catch { saved = {}; }
  for (const [, prefix, obj] of SECTIONS) {
    walk(obj, prefix, (p, o, k) => { if (typeof saved[p] === 'number' && Number.isFinite(saved[p])) o[k] = saved[p]; });
  }
}

function changed() {
  const now = snapshot(), out = {};
  for (const [p, v] of Object.entries(now)) if (DEFAULTS[p] !== v) out[p] = v;
  return out;
}

function save() { localStorage.setItem(STORE_KEY, JSON.stringify(changed())); }

// 資料夾名稱：有中文名的物件（拉霸、卡片）用它的 icon + name
function folderName(path, key, v) {
  if (LABELS[path]) return LABELS[path][0];
  if (v && v.name) return `${v.icon ?? ''} ${v.name}`.trim();
  return key;
}

export function initTunePanel(game) {
  applySaved();
  game.refreshMods?.();

  const gui = new GUI({ title: '調參面板（F1 開關）', width: 340 });
  gui.domElement.style.zIndex = 1000;
  const onChange = () => { save(); game.refreshMods?.(); };

  const build = (folder, obj, path) => {
    for (const [k, v] of Object.entries(obj)) {
      if (SKIP_KEYS.has(k)) continue;
      const p = `${path}.${k}`;
      if (typeof v === 'number') {
        if (!Number.isFinite(v)) continue; // 新人的怨氣上限是無限大，不放進面板
        const [name, min, max, step] = LABELS[p] ?? [k];
        const c = min != null ? folder.add(obj, k, min, max, step) : folder.add(obj, k);
        c.name(name).onChange(onChange);
      } else if (v && typeof v === 'object') {
        let hasNum = false;
        walk(v, p, () => { hasNum = true; });
        if (!hasNum) continue;
        const sub = folder.addFolder(folderName(p, k, v));
        sub.close();
        build(sub, v, p);
      }
    }
  };

  for (const [title, prefix, obj] of SECTIONS) {
    const f = gui.addFolder(title);
    if (prefix !== 'TUNE') f.close();
    build(f, obj, prefix);
  }

  // 測試工具放最上面
  const debug = gui.addFolder('🧪 測試工具');
  const tools = {
    finishDay() { game.debugFinishDay(); },
    completeAll() { game.debugCompleteAll(); },
  };
  debug.add(tools, 'finishDay').name('⏭️ 直接下班（F3）');
  debug.add(tools, 'completeAll').name('✅ 完成手上所有任務（F4）');
  gui.domElement.querySelector('.children').prepend(debug.domElement);

  const actions = {
    export() {
      const json = JSON.stringify(changed(), null, 2);
      console.log('[調參面板] 和預設不同的數值：\n' + json);
      navigator.clipboard?.writeText(json).then(
        () => alert('已複製到剪貼簿（也印在主控台）。貼給 Claude 就能寫回程式當成新的預設值。'),
        () => alert('無法寫入剪貼簿，請到主控台複製：\n' + json),
      );
    },
    reset() {
      if (!confirm('把所有數值恢復成程式裡的預設值？')) return;
      localStorage.removeItem(STORE_KEY);
      location.reload();
    },
  };
  gui.add(actions, 'export').name('📋 匯出改過的數值');
  gui.add(actions, 'reset').name('↩️ 全部恢復預設（會重新整理）');

  const hasSaved = Object.keys(changed()).length > 0;
  gui.show(false);
  if (hasSaved) console.info('[調參面板] 已套用瀏覽器裡存的數值，按 F1 查看');

  window.addEventListener('keydown', (e) => {
    if (e.code === 'F1' || e.code === 'Backquote') {
      e.preventDefault();
      gui.show(gui._hidden);
    }
  });
  return gui;
}
