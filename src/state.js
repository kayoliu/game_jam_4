// 遊戲狀態與純規則（不碰畫面）
import { BAL, START_BAG, TYPES, NAMES, TOK } from './config.js';

export const rnd = (n) => Math.floor(Math.random() * n);
export const pick = (a) => a[rnd(a.length)];
export const shuffle = (a) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = rnd(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

let uid = 0;

export function newState() {
  return {
    hp: BAL.hpMax,
    max: BAL.hpMax,
    gold: 0,
    stress: 0,
    E: 0, // 老闆期待值
    day: 1,
    hour: BAL.startHour,
    turns: 0,
    combo: 0,
    bag: [...START_BAG],
    reels: BAL.startReels,
    reelCost: BAL.reelCost,
    od: false, // 多開一個視窗
    phones: 0,
    gym: 0,
    tasks: [],
    doneAll: 0,
    doneDay: 0,
    slacked: false,
    intent: ['assign', 1],
  };
}

/** 產生一份工作；p 是離玩家幾格（也就是剩幾小時） */
export function mkTask(S, rush = false, p) {
  const type = pick(Object.keys(TYPES));
  return {
    id: ++uid,
    type,
    name: pick(NAMES[type]),
    need: (rush ? 3 : 4) + Math.floor(S.E * 0.8) + S.day,
    done: 0,
    p: p ?? (rush ? BAL.rushP : BAL.spawnP),
    rush,
  };
}

/** 老闆下一步：期待值越高越常派工、丟急件 */
export function nextIntent(S) {
  const E = S.E;
  const opts = [
    ['assign', 1 + Math.floor(E / 4), 5],
    ['rush', 1, 1 + E / 3],
    ['meeting', BAL.meetingStress, 2],
    ['patrol', BAL.patrolDmg, 2 + (S.day === 5 ? 2 : 0)],
    ['idle', 0, Math.max(0, 3 - E / 2)],
  ];
  let x = Math.random() * opts.reduce((s, o) => s + o[2], 0);
  for (const o of opts) {
    x -= o[2];
    if (x <= 0) return [o[0], o[1]];
  }
  return ['assign', 1];
}

/** 找最靠近玩家、還沒做完的工作；type 為 'any' 時不分類型 */
export function target(S, type) {
  return S.tasks
    .filter((t) => t.done < t.need && (type === 'any' || t.type === type))
    .sort((a, b) => a.p - b.p || a.id - b.id)[0];
}

/** 商店上架的 5 個符號，天數越後面稀有的越多 */
export function offerSymbols(S) {
  const w = [Math.max(25, 60 - 6 * S.day), 30 + 3 * S.day, 8 + 5 * S.day];
  const keys = Object.keys(TOK);
  const res = [];
  while (res.length < 5) {
    const x = Math.random() * (w[0] + w[1] + w[2]);
    const r = x < w[0] ? 0 : x < w[0] + w[1] ? 1 : 2;
    res.push(pick(keys.filter((k) => TOK[k].r === r)));
  }
  return res;
}

/** 轉輪帶：符號洗牌，太少就重複 */
export function makeStrip(bag) {
  let s = shuffle([...bag]);
  while (s.length < 6) s = s.concat(shuffle([...bag]));
  return s;
}
