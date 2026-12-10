// AI 玩家（簡單）：在伺服器上跑一份自己的 3D 版規則（game3d.js），跟真人一樣收發甩鍋、準備、出局。
// 不畫畫面，所以走路不算碰撞，直接朝目標點移動（速度打折當作繞路）。
// 小遊戲不模擬手指操作：站上工作站開始做，過一段「手慢」的時間後，用機率決定 MISS / GOOD / PERFECT，
// 結算一樣走 game3d 的 finishMinigame（KPI、連擊、壓力、業績目標、開除都照正式規則）。
// 「簡單」= 反應慢、常失手、常挑錯工作、很少甩鍋給真人、商店亂買。

import { Game, COWORKERS, STATIONS, TASK_TYPES, TUNE } from '../office/src/game3d.js';
import { SENIOR_MINIGAMES, WORK_MINIGAMES } from '../office/src/work-minigames.js';

const EASY = {
  think: [0.8, 1.6],     // 每隔幾秒重新決定要做什麼
  walkMul: 0.55,         // 走路速度（繞路 + 慢吞吞）
  workTime: [0.6, 0.95], // 小遊戲花掉全長的幾成時間才出手
  grade: { miss: 0.5, perfect: 0.06 }, // 其餘是 GOOD
  wrongPick: 0.35,       // 不挑最急的、隨便做一份的機率
  passMess: 0.5,         // 有爛攤子時去甩掉的機率
  passToPlayer: 0.3,     // 甩鍋時選真人 / 其他 AI 的機率（其餘甩給 NPC 同事）
  dumpAt: 6,             // 手上幾份以上會想甩普通工作
  dumpChance: 0.25,
  shopBuys: 1,           // 下班最多買幾樣（買得起才買）
  bounceTry: 0.3,        // 別人甩鍋過來時，試著彈回去的機率
  bounceSigma: 0.14,     // 彈回去按的時機誤差（飛行進度的比例）
};

// 甩鍋測試房：一拿到工作就甩，優先甩給真人，也很會彈回去
const PASS_TEST = {
  ...EASY,
  think: [0.3, 0.6],
  walkMul: 1,
  passMess: 1,
  passToPlayer: 1,
  dumpAt: 1,
  dumpChance: 1,
  bounceTry: 0.6,
  bounceSigma: 0.08,
  preferHuman: true,
  feedEvery: 2.5,          // 每幾秒自己多一份工作（手上少於 4 份時），確保一直有鍋可甩
};

const rand = (a, b) => a + Math.random() * (b - a);
const pickOne = (arr) => arr[Math.floor(Math.random() * arr.length)];

export class Bot {
  // send(type, data)：AI 要送給伺服器的訊息（ready / out / pass / status）
  constructor(name, send, opts = {}) {
    this.name = name;
    this.send = send;
    this.game = new Game();
    this.game.multi = true;  // 多人規則：送醫院 = 住院一天，隔天回來
    this.cfg = opts.passTest ? PASS_TEST : EASY;
    if (opts.passTest) this.game.drainScale = TUNE.passTestDrain; // 測試房：AI 也別太快住院，不然沒人甩鍋
    this.target = null;      // { x, y, kind: 'station' | 'coworker', id, hold }
    this.thinkT = 0;
    this.workT = 0;          // 小遊戲還要多久出手
    this.flowT = rand(1, 2); // 上班前 / 下班後的等待
    this.readySent = false;
    this.outSent = false;
    this.statusT = 0;
    this.posT = 0;
    this.walking = false;    // 這一格有沒有在走路（位置訊息用）
  }

  // ---------- 伺服器轉來的訊息 ----------
  onMsg(m) {
    const g = this.game;
    if (m.t === 'go' && g.mode === 'daySlot' && g.slot) g.continueSlot();
    if (m.t === 'pass' && m.task) g.receiveTask(m.task, m.fromName, m.from); // 先飛過來（可以彈回去）；舊名稱 / 沒解鎖的工作會換成可做的；住院中不收
    if (m.t === 'status') g.setRemoteStatus(m.from, m.s); // 誰住院中 → 不甩給他
    if (m.t === 'reset') { g.newRun(); this.readySent = false; this.outSent = false; this.target = null; this.flowT = rand(1, 2); }
  }

  // 其他玩家（真人和 AI）依座位坐進同事的位置，跟前端 main3d.js 的 syncSeats 一樣
  setOthers(others, mySeat = 0) {
    const map = {};
    // 座位號碼 0–3 扣掉自己那一格，剩下三格依序對到三張同事桌（跟前端同一套算法）
    others.map((p) => [p, p.seat < mySeat ? p.seat : p.seat - 1]).filter(([, i]) => COWORKERS[i])
      .forEach(([p, i]) => { map[COWORKERS[i].id] = { id: p.id, name: p.name, out: p.out, bot: p.bot, off: !!p.offline }; });
    this.game.setRemoteSeats(map);
  }

  // 跟前端 main3d.js 的 netPos 同一組欄位：位置、走路 / 跑步、正在哪個工作站
  pos() {
    const p = this.game.player;
    return { x: Math.round(p.x), y: Math.round(p.y), m: this.walking ? 1 : 0, w: p.working || 0 };
  }

  // 跟前端 main3d.js 的 netStatus 同一組欄位
  status() {
    const g = this.game;
    return {
      ...g.lastShiftStatus,
      stress: Math.round(g.stress), stressMax: g.stressMax, stamina: Math.round(g.stamina), staminaMax: g.staminaMax,
      kpi: g.kpi, passTotal: g.passTotal, bounceTotal: g.bounceTotal, wallet: g.wallet, kpiDay: g.kpiDay, quota: g.quota, strikes: g.strikes, rank: g.rankName,
      tasks: g.tasks.length, mode: g.mode, day: g.dayName, week: g.week,
    };
  }

  // ---------- 每一格 ----------
  tick(dt) {
    const g = this.game;
    this.statusT -= dt;
    if (this.statusT <= 0) { this.statusT = 1; this.send('status', { s: this.status() }); }
    // 上班中每 0.1 秒送一次位置，讓大家看到 AI 走來走去
    this.posT -= dt;
    if (this.posT <= 0 && g.mode === 'play') { this.posT = 0.1; this.send('pos', { p: this.pos() }); }

    switch (g.mode) {
      case 'map': // 行事曆：等一下再拉霸
        this.flowT -= dt;
        if (this.flowT <= 0) { g.toDaySlot(); g.spinSlot(); this.readySent = false; this.flowT = rand(1.5, 3); }
        break;
      case 'daySlot': // 拉完霸：看一下結果再按準備，等伺服器說大家一起上班（go）
        this.flowT -= dt;
        if (this.flowT <= 0 && !this.readySent) { this.readySent = true; this.send('ready'); }
        break;
      case 'shiftChoice':
        g.chooseShift(false);
        break;
      case 'bell': // 18:00 鐘響：畫面凍結幾秒，時間到 game3d 自己進帳單
        g.update(dt, { dx: 0, dy: 0, work: false, workPressed: false, workPressCount: 0, workReleased: false, run: false });
        g.drainEvents();
        this.flowT = rand(1, 2);
        break;
      case 'bill': // 今日帳單：看一下就去商店
        this.flowT -= dt;
        if (this.flowT <= 0) { g.leaveBill(); this.flowT = rand(1, 2); }
        break;
      case 'shop': // 下班商店：隨便買買得起的，然後回家
        this.flowT -= dt;
        if (this.flowT <= 0) { this.shop(); this.flowT = rand(1, 2); }
        break;
      case 'reward': // 週五升級拉霸：隨便挑一個
        this.flowT -= dt;
        if (this.flowT <= 0) { g.chooseUpgrade(Math.floor(Math.random() * 3)); this.flowT = rand(1, 2); }
        break;
      case 'lose':
        if (!this.outSent) { this.outSent = true; this.send('out'); this.send('status', { s: this.status() }); }
        break;
      case 'play':
        this.play(dt);
        break;
      case 'hospital': // 多人住院中：什麼都不能做，等下班（時鐘在 game3d 裡照走）
        this.target = null;
        this.walking = false;
        g.update(dt, { dx: 0, dy: 0, work: false, workPressed: false, workPressCount: 0, workReleased: false, run: false });
        g.drainEvents();
        break;
    }
  }

  shop() {
    const g = this.game;
    for (let n = 0; n < this.cfg.shopBuys; n++) {
      const ok = g.offer.map((o, i) => ({ o, i })).filter(({ o }) => !o.sold && g.wallet >= g.priceOf(o));
      if (!ok.length) break;
      g.buy(pickOne(ok).i);
    }
    g.drainEvents();
    this.target = null;
    g.leaveShop();
  }

  play(dt) {
    const g = this.game;
    if (this.cfg.feedEvery) {
      this.feedT = (this.feedT ?? 0) - dt;
      if (this.feedT <= 0) {
        this.feedT = this.cfg.feedEvery;
        if (g.tasks.length < 4 && g.availableTasks?.length) g.addTask(pickOne(g.availableTasks));
      }
    }
    this.thinkT -= dt;
    if (this.thinkT <= 0 && !g.minigame) { this.thinkT = rand(...this.cfg.think); this.decide(); }

    const input = { dx: 0, dy: 0, work: false, workPressed: false, workPressCount: 0, workReleased: false, run: false };
    // 別人甩鍋飛過來：偶爾試著彈回去（時機很歪）
    const inc = g.incoming[0];
    if (inc && !inc.plan) inc.plan = Math.random() < this.cfg.bounceTry ? TUNE.bounceAt + (Math.random() + Math.random() + Math.random() - 1.5) / 0.5 * this.cfg.bounceSigma : Infinity;
    if (inc && inc.t / TUNE.bounceWindow >= inc.plan) { input.workPressed = true; input.workPressCount = 1; }
    const t = this.target;
    this.walking = false;
    const usePocket = !g.minigame && (g.pocket === 'chocolate'
      ? g.boss.state === 'inside' && g.staminaRatio < 0.55
      : g.pocket === 'ball' && g.stress > g.stressMax * 0.4);
    if (usePocket) input.pocket = true;
    else if (g.minigame) {
      // 做小遊戲中：手慢，時間到才出手（不按 = 讓 game3d 自己倒數）
      this.workT -= dt;
      if (this.workT <= 0) this.resolveMinigame();
    } else if (t) {
      const p = g.player;
      const dx = t.x - p.x, dy = t.y - p.y, d = Math.hypot(dx, dy);
      if (d > 4) { // 走過去（不算碰撞）
        const speed = TUNE.walkSpeed * g.mod.speed * (1 + g.buff.speed) * this.cfg.walkMul;
        const step = Math.min(d, speed * dt);
        p.x += (dx / d) * step; p.y += (dy / d) * step;
        p.facing = dx >= 0 ? 1 : -1;
        this.walking = true;
      } else if (t.hold) {
        input.work = true; // 摸魚：按住
      } else if (t.kind === 'coworker') {
        // 甩鍋：玩家改用搖桿後，工作鍵在座位旁不再甩鍋 → AI 走到桌旁直接呼叫 passTask()（甩給站著的那一桌）
        if (!g.minigame && !g.meter) g.passTask();
        this.target = null;
        this.thinkT = Math.min(this.thinkT, 0.3);
      } else if (g.focusTask()) {
        input.workPressed = true; input.workPressCount = 1; // 開始做小遊戲
      } else {
        this.target = null; // 這站沒事了
        this.thinkT = 0;
      }
    }

    g.update(dt, input);
    if (g.minigame && this.workT <= 0) {
      const cfg = WORK_MINIGAMES[g.minigame.task.type];
      const total = cfg.mash ? SENIOR_MINIGAMES.duration : cfg.duration ?? WORK_MINIGAMES.duration;
      this.workT = total * rand(...this.cfg.workTime);
    }
    for (const e of g.drainEvents()) {
      if (e.type === 'passRemote' || e.type === 'bounced') this.send('pass', { to: e.to, task: e.job });
      if (e.type === 'gameOver' && e.result !== 'win') this.send('status', { s: this.status() });
      if (e.type === 'hospital') { this.target = null; this.send('status', { s: this.status() }); } // 馬上讓大家知道我住院了
    }
  }

  // 小遊戲出手：用機率決定結果，結算交給 game3d
  resolveMinigame() {
    const g = this.game, m = g.minigame;
    if (!m) return;
    const r = Math.random(), { miss, perfect } = this.cfg.grade;
    const grade = r < miss ? 'miss' : r < miss + perfect ? 'perfect' : 'good';
    g.finishMinigame(m, grade);
    this.workT = 0;
    if (grade !== 'miss') { this.target = null; this.thinkT = Math.min(this.thinkT, 0.2); }
  }

  // 決定下一步去哪裡
  decide() {
    const g = this.game, c = this.cfg;
    const boss = g.boss;
    const bossAway = boss.state === 'inside' && boss.timer > TUNE.bossWarn + 1;

    // 正在摸魚：老闆要出來了 / 休息夠了就走
    if (this.target?.hold) {
      const rested = g.stamina > g.staminaMax * 0.6 && g.stress < g.stressMax * 0.35;
      if (!bossAway || rested || g.tasks.length >= 5) this.target = null;
      else return;
    }

    // 爛攤子：去甩掉
    if (g.messes.length && Math.random() < c.passMess) {
      const cw = this.pickCoworker();
      if (cw) { this.target = { x: cw.hx ?? cw.x, y: cw.hy ?? cw.y, kind: 'coworker', id: cw.id }; return; }
    }

    // 太累 / 壓力太大，老闆不在 → 摸魚
    if ((g.stamina < g.staminaMax * 0.28 || g.stress > g.stressMax * 0.6) && bossAway) {
      const s = STATIONS.cooler;
      this.target = { x: s.x, y: s.y, kind: 'station', id: 'cooler', hold: true };
      return;
    }

    const todo = g.tasks.filter((t) => !t.mess);
    // 手上太多：偶爾甩一份普通工作
    if (todo.length >= c.dumpAt && Math.random() < c.dumpChance) {
      const cw = this.pickCoworker();
      if (cw) { this.target = { x: cw.hx ?? cw.x, y: cw.hy ?? cw.y, kind: 'coworker', id: cw.id }; return; }
    }

    if (!todo.length) { this.target = null; return; }
    todo.sort((a, b) => b.urgency - a.urgency || a.timeLeft - b.timeLeft);
    const t = Math.random() < c.wrongPick ? pickOne(todo) : todo[0];
    const id = TASK_TYPES[t.type].steps[t.step];
    const s = STATIONS[id];
    this.target = { x: s.x, y: s.y, kind: 'station', id };
    g.focusId = t.id;
  }

  // 甩給誰：大多甩給 NPC 同事，偶爾甩給玩家
  pickCoworker() {
    const g = this.game;
    const ok = g.coworkers.filter((cw) => !(cw.out > 0) && !cw.trip && !(cw.remote && (cw.remote.out || cw.remote.hosp)));
    const players = ok.filter((cw) => cw.remote && g.passCool <= 0);
    const npcs = ok.filter((cw) => !cw.remote);
    const humans = players.filter((cw) => !cw.remote.bot);
    if (this.cfg.preferHuman && humans.length && Math.random() < 0.75) return pickOne(humans);
    const pool = players.length && (Math.random() < this.cfg.passToPlayer || !npcs.length) ? players : npcs;
    return pool.length ? pickOne(pool) : null;
  }
}
