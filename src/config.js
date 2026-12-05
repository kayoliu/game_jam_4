// ─────────────────────────────────────────────
// 遊戲設定：數值、符號、工作名稱都在這裡。
// 企劃調平衡只需要改這個檔案。
// ─────────────────────────────────────────────

/** 畫面固定 1280×720，會等比縮放到視窗大小 */
export const W = 1280;
export const H = 720;

/** 版面：上方 HUD、場景、下方托盤的 y 座標 */
export const LAYOUT = {
  hudH: 110,
  sceneTop: 110,
  sceneH: 500,
  groundY: 560, // 地格上緣
  bottomTop: 610,
};

/** 地格：8 格，第 0 格是玩家，第 7 格是老闆 */
export const TILES = 8;
export const TILE_W = 118;
export const TILE_GAP = 6;
export const TILE_X0 = 150;
/** 第 i 格的中心 x */
export const TX = (i) => TILE_X0 + i * (TILE_W + TILE_GAP) + TILE_W / 2;

/** 平衡數值 */
export const BAL = {
  hpMax: 30, // 考績上限
  startReels: 3,
  maxReels: 6,
  reelCost: 20, // 第二台螢幕起始價格
  reelCostStep: 15,
  hoursPerDay: 9, // 09:00 → 18:00
  startHour: 9,
  spawnP: 6, // 一般工作出現在第幾格（離玩家幾小時）
  rushP: 3, // 急件出現在第幾格
  missDmg: 6, // 工作逾期扣考績
  burnDmg: 8, // 爆肝扣考績
  burnResetStress: 50,
  patrolDmg: 6, // 巡視抓到摸魚扣考績
  meetingStress: 12,
  overdriveStress: 10, // 多開一個視窗
  stressPerReel: 2, // 每個轉輪每轉帶來的壓力
  rageAt: 60, // 壓力達到多少進入拚命模式
  rageMult: 1.5,
  burnAt: 100,
  nightRelief: 35, // 每晚消除壓力
  nightExpDrop: 2, // 每晚老闆期待值下降
  carryPushBack: 2, // 留到隔天的工作往後推幾格
  payBase: 10,
  payPerTask: 3,
  goldPerTask: 1,
  extraTaskAtExp: 4, // 期待值到多少後，完成工作可能被追加
  extraTaskChance: 0.5,
  day5Exp: 3, // 週五大老闆額外期待值
  baseWork: 3, // 一般工作符號的進度
  mailWork: 2,
  removeCost: 5, // 商店丟掉符號
};

/** 初始轉輪符號 */
export const START_BAG = ['code', 'doc', 'call', 'mail', 'coffee', 'slack'];

/** 工作類型 */
export const TYPES = { code: '程式', doc: '報告', call: '客戶' };

/** 轉輪符號：n 名稱、d 說明、s 壓力、r 稀有度（0 普通、1 稀有、2 傳說） */
export const TOK = {
  code: { n: '鍵盤', d: '對最近的「程式」工作推進 3 點', s: 0, r: 0 },
  doc: { n: '文件', d: '對最近的「報告」工作推進 3 點', s: 0, r: 0 },
  call: { n: '電話', d: '對最近的「客戶」工作推進 3 點', s: 0, r: 0 },
  mail: { n: '郵件', d: '對最靠近你的任何工作推進 2 點', s: 0, r: 0 },
  coffee: { n: '咖啡', d: '這小時工作量 ×1.5', s: 12, r: 0 },
  slack: { n: '摸魚', d: '壓力 -20，老闆期待 -1（巡視時會被抓）', s: -20, r: 0 },
  blame: { n: '甩鍋', d: '把最靠近你的一份工作丟給同事', s: 5, r: 1 },
  ot: { n: '加班', d: '這小時工作量 ×2', s: 20, r: 1 },
  intern: { n: '實習生', d: '百搭：變成停線上最多的符號', s: 0, r: 2 },
};

export const RARITY = ['普通', '稀有', '傳說'];
export const PRICE = [4, 8, 12];
export const RARITY_COLOR = [0xc8582a, 0x5a8ac0, 0xb060d0];
export const DAYS = '一二三四五';

/** 攻擊光束顏色 */
export const BEAM = { code: 0x7ae05a, doc: 0xf0e0c0, call: 0xff7a6a, mail: 0xf0c860 };

export const NAMES = {
  code: ['修 bug', '新功能', '改需求', '上線部署', '寫測試', '緊急修正'],
  doc: ['週報', '簡報', '企劃書', '會議紀錄', '預算表', '年度報告'],
  call: ['客戶電話', '回覆客訴', '視訊會議', '廠商協調', '客戶提案', '需求訪談'],
};

export const QUIPS = ['這麼快？再給你一份', '效率不錯嘛', '能者多勞', '那這個也交給你', '很好，下週也靠你'];

/** 老闆行動：圖示、卡片上的字、說明 */
export const INTENTS = {
  assign: { icon: 'doc', label: '派工', tip: (v) => `派 ${v} 份工作` },
  rush: { icon: 'blame', label: '急件', tip: () => '丟急件，直接出現在離你 3 格的地方' },
  meeting: { icon: 'call', label: '開會', tip: () => '臨時開會，壓力 +12' },
  patrol: { icon: 'eye', label: '巡視', tip: () => '巡視：這小時摸魚會被抓' },
  idle: { icon: 'slack', label: '滑手機', tip: () => '在滑手機，什麼都不做' },
};

/** 商店升級 */
export const UPGRADES = [
  { id: 'reel', icon: 'code', n: '第二台螢幕', d: '+1 個轉輪：每小時多一個符號、多一次組合機會。最多 6 個。' },
  { id: 'phones', icon: 'phones', n: '降噪耳機', d: '每個轉輪帶來的壓力 -1。最多 2 副。', p: 15, max: 2 },
  { id: 'gym', icon: 'gym', n: '健身房會員', d: '每晚多消除 15 壓力。最多 2 張。', p: 12, max: 2 },
  { id: 'pto', icon: 'palm', n: '請特休半天', d: '老闆期待值 -3，考績 +6。', p: 10 },
];

export const RULES = [
  '工作會從老闆腳邊冒出來，每小時往你走一格。走到你面前還沒做完，就是逾期：考績 -6。',
  '按「工作」轉動，再按「停止」（或空白鍵）由左到右停下。鍵盤打程式小蟲、文件打報告怪、電話打客戶電話，郵件打最近的任何一隻。',
  '三個一樣 ×2，全部一樣 ×3。',
  'Too Much：每完成一份，老闆期待值 +1，之後派得更多、更急、更大份。摸魚能讓期待值下降，但老闆頭上顯示「巡視」時被抓到，考績 -6。',
  '左下的瓶子是壓力：60 以上拚命模式（工作量 ×1.5），到 100 爆肝。',
  '18:00 下班領薪水、逛商店。撐過週五就贏。',
];

/** 字型 */
export const FONT_ZH = 'DotGothic16, "Noto Sans TC", "PingFang TC", sans-serif';
export const FONT_NUM = '"Press Start 2P", monospace';
