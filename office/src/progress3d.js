// 3D 版的局外成長：職級、上班前拉霸、下班商店（用 KPI 買）、週五升級拉霸。
// 拉霸（上班前 1×3、週五下班升級拉霸）沿用 kayo 的設計，效果換算成 3D 版目前的規則。
// 這裡的數字都可以在遊戲裡按 F1 用調參面板改。

// 職級：累積「賺到的」KPI 到門檻就升職（在商店花掉不會扣）。正職起每天有業績目標（TUNE.quota）
export const RANKS = [
  { name: '試用期',   kpi: 0 },
  { name: '正職員工', kpi: 150 },
  { name: '資深專員', kpi: 400 },
  { name: '組長',     kpi: 800 },
  { name: '經理',     kpi: 1400 },
  { name: '資深主管', kpi: 2200 },
];

// 能力值（下班抽卡用）。unit 只用來顯示
export const STATS = {
  zone:       { name: '計時條綠區',   unit: '%' },
  calm:       { name: '壓力上升減少', unit: '%' },
  deadline:   { name: '任務時限',     unit: '%' },
  staminaMax: { name: '體力上限',     unit: '' },
  kpi:        { name: 'KPI 獲得',     unit: '%' },
  speed:      { name: '移動速度',     unit: '%' },
  slack:      { name: '摸魚回體力',   unit: '%' },
  relief:     { name: '完成減壓',     unit: '%' },
};

// ---------- 上班前拉霸（kayo）：1×3 盤面，每個符號給一層當天有效的 buff；三個一樣 = 大獎 ----------
// per = 每出現一個給多少，jackpot = 三個一樣時直接給多少
export const SLOT_SYMBOLS = {
  speed:   { icon: '👟', name: '跑得快', per: 0.10, jackpot: 0.50, text: (v) => `移動速度 +${Math.round(v * 100)}%` },
  stress:  { icon: '🧘', name: '抗壓',   per: 15,   jackpot: 60,   text: (v) => `壓力上限 +${v}（同樣的壓力扣比較少體力）` },
  stamina: { icon: '🔋', name: '體力',   per: 15,   jackpot: 60,   text: (v) => `體力上限 +${v}` },
  pass:    { icon: '🎫', name: '甩鍋券', per: 1,    jackpot: 4,    text: (v) => `甩鍋券 ×${v}（甩給同事不加怨氣、不會被抓、不會被告狀）` },
};

// 盤面 → 每種符號的效果值
export function slotBuff(reels) {
  const out = {};
  const jackpot = reels.every((r) => r === reels[0]) ? reels[0] : null;
  if (jackpot) out[jackpot] = SLOT_SYMBOLS[jackpot].jackpot;
  else for (const r of reels) out[r] = (out[r] ?? 0) + SLOT_SYMBOLS[r].per;
  return { values: out, jackpot };
}

// ---------- 週五下班升級拉霸（kayo）：轉出三個再挑一個，永久有效 ----------
// 每個都有好處（apply）和代價（cost）；三個轉出同一個 = 大獎，這個升級免代價。
// 「難度 +N 天」= 老闆更期待你，之後每天都照 N 天後的難度出題（原本的「老闆期待每天 +10」）
export const UPGRADES = {
  monitor:    { icon: '🖥️', name: '第二台螢幕', good: '電腦計時條綠區 +40%',       bad: '難度 +2 天',
    apply: (m) => { m.zoneSt.pc *= 1.4; },                           cost: (m) => { m.extraDays += 2; } },
  chair:      { icon: '🛞', name: '滑輪椅',     good: '移動速度 +25%',             bad: '難度 +1 天',
    apply: (m) => { m.speed *= 1.25; },                              cost: (m) => { m.extraDays += 1; } },
  headphones: { icon: '🎧', name: '降噪耳機',   good: '壓力上升 -30%',             bad: '老闆來襲預告只剩 0.8 秒',
    apply: (m) => { m.stressGain *= 0.7; },                          cost: (m) => { m.warn = 0.8; } },
  printer:    { icon: '🖨️', name: '新印表機',   good: '印表機少按 1 下、綠區 +30%', bad: '難度 +2 天',
    apply: (m) => { m.printerHits -= 1; m.zoneSt.printer *= 1.3; },   cost: (m) => { m.extraDays += 2; } },
  energy:     { icon: '🥤', name: '能量飲料',   good: '每杯咖啡減壓 ×1.5',         bad: '喝咖啡被老闆看到時額外加 12 點壓力',
    apply: (m) => { m.coffeeRelief *= 1.5; },                        cost: (m) => { m.coffeeCaughtStress += 12; } },
  postit:     { icon: '📝', name: '便利貼牆',   good: '所有任務時限 +15%',         bad: '難度 +2 天',
    apply: (m) => { m.deadline *= 1.15; },                           cost: (m) => { m.extraDays += 2; } },
  ergo:       { icon: '💺', name: '人體工學椅', good: '壓力扣體力 -25%',           bad: '摸魚回體力 -30%',
    apply: (m) => { m.drain *= 0.75; },                              cost: (m) => { m.slack *= 0.7; } },
  scapegoat:  { icon: '🐐', name: '甩鍋話術',   good: '爛攤子冒煙時間 +3 秒',      bad: '搞砸時壓力 ×1.5',
    apply: (m) => { m.messTime += 3; },                              cost: (m) => { m.failStress *= 1.5; } },
  timemgmt:   { icon: '⏱️', name: '時間管理課', good: '完成任務 KPI +20%',         bad: '每波多 1 份',
    apply: (m) => { m.kpi *= 1.2; },                                 cost: (m) => { m.waveExtra += 1; } },
  sofa:       { icon: '🛋️', name: '茶水間沙發', good: '摸魚回體力 +50%',           bad: '摸魚被抓壓力 ×2',
    apply: (m) => { m.slack *= 1.5; },                               cost: (m) => { m.caughtStress *= 2; } },
};

// ---------- 下班商店的永久加成：用 KPI 買，越買越貴 ----------
export const CARDS = {
  skill:   { icon: '✋', name: '熟能生巧', stat: 'zone',       value: 8 },
  breath:  { icon: '😮‍💨', name: '深呼吸',   stat: 'calm',       value: 8 },
  timebox: { icon: '⏰', name: '時間管理', stat: 'deadline',   value: 6 },
  bento:   { icon: '🍱', name: '加大便當', stat: 'staminaMax', value: 10 },
  slides:  { icon: '📊', name: '簡報技巧', stat: 'kpi',        value: 8 },
  walk:    { icon: '🚶', name: '快走',     stat: 'speed',      value: 6 },
  sofa:    { icon: '🛋️', name: '茶水間沙發', stat: 'slack',    value: 20 },
  proud:   { icon: '😌', name: '成就感',   stat: 'relief',     value: 15 },
};

// 明天限定道具：下班商店買，只在隔天有效
export const SHOP_ITEMS = {
  drink:  { icon: '🥤', name: '能量飲料',   stat: 'staminaMax', value: 40 },
  tea:    { icon: '🧋', name: '下午茶外送', stat: 'calm',       value: 25 },
  todo:   { icon: '📝', name: '待辦清單',   stat: 'deadline',   value: 20 },
  coupon: { icon: '🎟️', name: '業績加倍券', stat: 'kpi',        value: 30 },
};

export const POCKET_ITEMS = {
  chocolate: { icon: '🍫', name: '巧克力棒', seconds: 1, stamina: 15, caughtStress: 3,
    description: '拆包 1 秒回 15 體力，被老闆看到會加壓力' },
  ball: { icon: '🟡', name: '紓壓球', seconds: 4, relief: 3,
    description: '每秒降 3 壓力，可分次捏，共 4 秒' },
};

// 貨的稀有度：當天最高連擊越高，抽到的卡越好（數值 × mult）
export const CARD_TIERS = [
  { name: '普通', mult: 1,   color: 0x3b3326 },
  { name: '稀有', mult: 1.5, color: 0x1e88e5 },
  { name: '史詩', mult: 2,   color: 0x8e24aa },
];

// 抽卡加成 + 週五升級（free = 大獎拿到、免代價的升級 id，可重複）→ 遊戲用的倍率
export function computeMods(effects, upgrades = [], free = []) {
  const s = Object.fromEntries(Object.keys(STATS).map((k) => [k, 0]));
  for (const e of effects) s[e.stat] += e.value;
  const m = {
    zone: 1 + s.zone / 100,
    zoneSt: { pc: 1, printer: 1, phone: 1, boss: 1 },
    stressGain: Math.max(0.2, 1 - s.calm / 100),
    deadline: 1 + s.deadline / 100,
    staminaMax: 100 + s.staminaMax,
    kpi: 1 + s.kpi / 100,
    speed: 1 + s.speed / 100,
    slack: 1 + s.slack / 100,
    relief: 1 + s.relief / 100,
    printerHits: 0, warn: null, coffeeRelief: 1, coffeeCaughtStress: 0, drain: 1,
    messTime: 0, failStress: 1, caughtStress: 1, extraDays: 0, waveExtra: 0,
  };
  const waived = [...free];
  for (const id of upgrades) {
    const u = UPGRADES[id];
    if (!u) continue;
    u.apply(m);
    const k = waived.indexOf(id);
    if (k >= 0) waived.splice(k, 1);
    else u.cost(m);
  }
  return m;
}

// 「計時條綠區 +30%」這種顯示用文字
export function effectText(stat, value) {
  const st = STATS[stat];
  return `${st.name} +${Math.round(value * 10) / 10}${st.unit}`;
}
