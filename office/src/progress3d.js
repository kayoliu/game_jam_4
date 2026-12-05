// 3D 版的局外成長：職級、拉霸加成、下班商店（用 KPI 買）。
// 每個加成都是「在某個能力值上加多少」，能力值在 STATS 定義，computeMods 把它們換算成遊戲用的倍率。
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

// 能力值。unit 只用來顯示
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

// 每天上班前的拉霸：只對當天有效
export const DAY_BUFFS = {
  hands:  { icon: '⚡', name: '手感發燙',   stat: 'zone',     value: 30 },
  zen:    { icon: '🧘', name: '心如止水',   stat: 'calm',     value: 30 },
  client: { icon: '⏳', name: '客戶去度假', stat: 'deadline', value: 25 },
  meal:   { icon: '🍙', name: '元氣早餐',   stat: 'staminaMax', value: 30 },
  mood:   { icon: '📈', name: '老闆心情好', stat: 'kpi',      value: 30 },
  shoes:  { icon: '👟', name: '新球鞋',     stat: 'speed',    value: 25 },
};

// 每週五下班後的拉霸：永久加成
export const WEEK_BUFFS = {
  monitor: { icon: '🖥️', name: '雙螢幕',   stat: 'zone',       value: 10 },
  phones:  { icon: '🎧', name: '降噪耳機', stat: 'calm',       value: 10 },
  planner: { icon: '📅', name: '行事曆',   stat: 'deadline',   value: 8 },
  gym:     { icon: '🏋️', name: '健身房',   stat: 'staminaMax', value: 15 },
  bonus:   { icon: '🏆', name: '績效獎金', stat: 'kpi',        value: 10 },
  chair:   { icon: '🛞', name: '滑輪椅',   stat: 'speed',      value: 8 },
};

// 下班商店的永久加成：用 KPI 買，越買越貴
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

// 貨的稀有度：當天最高連擊越高，抽到的卡越好（數值 × mult）
export const CARD_TIERS = [
  { name: '普通', mult: 1,   color: 0x3b3326 },
  { name: '稀有', mult: 1.5, color: 0x1e88e5 },
  { name: '史詩', mult: 2,   color: 0x8e24aa },
];

// 加成清單 → 遊戲用的倍率
export function computeMods(effects) {
  const s = Object.fromEntries(Object.keys(STATS).map((k) => [k, 0]));
  for (const e of effects) s[e.stat] += e.value;
  return {
    zone: 1 + s.zone / 100,
    stressGain: Math.max(0.2, 1 - s.calm / 100),
    deadline: 1 + s.deadline / 100,
    staminaMax: 100 + s.staminaMax,
    kpi: 1 + s.kpi / 100,
    speed: 1 + s.speed / 100,
    slack: 1 + s.slack / 100,
    relief: 1 + s.relief / 100,
  };
}

// 「計時條綠區 +30%」這種顯示用文字
export function effectText(stat, value) {
  const st = STATS[stat];
  return `${st.name} +${Math.round(value * 10) / 10}${st.unit}`;
}
