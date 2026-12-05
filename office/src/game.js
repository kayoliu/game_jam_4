// 純規則：不依賴 PixiJS。座標單位 = 背景圖像素（1376x768），y 是角色腳底。

export const W = 1376;
export const H = 768;

// 所有平衡數值集中在這裡
export const TUNE = {
  daySeconds: 150,          // 09:00 → 18:00 的實際秒數
  staminaStart: 70,
  staminaIdleMax: 80,       // 體力 ≥ 這個值 = 太閒，完成工作沒有薪水
  drainWork: 1.8,           // 工作中每秒扣體力
  drainWalk: 0.6,           // 走路每秒扣體力
  drainOverload: 0.2,      // 手上工作超過 overloadFrom 份後，每多一份每秒再扣
  overloadFrom: 3,
  tooMuchAt: 6,             // 工作單 ≥ 這個數量進入 TOO MUCH 狀態
  regenIdle: 1.2,           // 沒在工作時每秒回體力
  regenSlack: 14,           // 摸魚每秒回體力
  slackExpectDrop: 3,       // 摸魚每秒降老闆期待
  coffeeSpeed: 2,
  coffeeTime: 10,
  coffeeDrainMul: 1.6,      // 咖啡期間工作扣體力倍率
  // 壓力：工作堆著會漲，完成工作會降
  stressPerTask: 0.3,       // 手上每份工作每秒加壓力（超過 stressFrom 份才開始算）
  stressFrom: 3,
  stressTooMuch: 1.5,       // TOO MUCH 狀態每秒額外加壓力
  stressDone: { code: 12, report: 18, call: 9 }, // 完成工作降壓力
  stressFail: 10,
  stressCaught: 8,
  stressSlack: 4,           // 摸魚每秒降壓力
  stressCoffee: 6,
  failPerf: 10,
  caughtPerf: 8,
  expectPerTask: 5,
  bossFirst: 2,
  bossInterval: [16, 7],    // 期待 0% → 100% 時老闆派工間隔
  phoneFirst: 6,
  phoneInterval: [20, 9],
  deadlineMul: [1, 0.55],
};

export const STATIONS = {
  pc:      { name: '你的電腦', icon: '💻', x: 385,  y: 312, r: 50, color: 0x4fc3f7 },
  printer: { name: '印表機',   icon: '🖨️', x: 290,  y: 570, r: 55, color: 0xffb74d },
  phone:   { name: '電話',     icon: '📞', x: 955,  y: 615, r: 55, color: 0x81c784 },
  boss:    { name: '交給老闆', icon: '🚪', x: 985,  y: 300, r: 50, color: 0xe57373 },
  cooler:  { name: '摸魚',     icon: '💧', x: 1005, y: 425, r: 42, color: 0x90caf9 },
  coffee:  { name: '咖啡',     icon: '☕', x: 1225, y: 500, r: 45, color: 0xa1887f },
};

export const TASK_TYPES = {
  code:   { name: '寫程式', icon: '💻', steps: ['pc'],                    work: [3],          pay: 300, deadline: 32 },
  report: { name: '做報告', icon: '📄', steps: ['pc', 'printer', 'boss'], work: [1.5, 1.5, 0.5], pay: 500, deadline: 45 },
  call:   { name: '回電話', icon: '📞', steps: ['phone'],                 work: [2],          pay: 200, deadline: 15 },
};

// 緊急層級：越急截止越短，但薪水、降壓力、逾期懲罰都越大
export const URGENCY = [
  { name: '普通', icon: '',   color: 0x3b3326, deadline: 1,   pay: 1,   stress: 1,   fail: 1 },
  { name: '急',   icon: '⚡', color: 0xff9800, deadline: 0.8, pay: 1.5, stress: 1.5, fail: 1.3 },
  { name: '超急', icon: '🔥', color: 0xe53935, deadline: 0.65, pay: 2,  stress: 2,   fail: 1.6 },
];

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

const BOSS_DOOR = { x: 985, y: 290 };
const BOSS_DROP = { x: 470, y: 312 };

const LINES_NORMAL = ['這個今天要！', '順便幫我弄一下', '客戶在催了', '很簡單吧？', '下班前給我'];
const LINES_HIGH = ['你這麼快，再多做點', '既然你有空…', '這些也交給你', '年輕人要多磨練', '我相信你可以的'];
const LINES_TOO_MUCH = ['還沒好？', '效率呢？', '別人都做得完', '這不是加班，是熱情'];

const lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

export class Game {
  constructor() { this.reset(); }

  reset() {
    this.started = false;
    this.over = null;           // null | 'win' | 'fired' | 'hospital' | 'breakdown'
    this.time = 0;
    this.player = { x: 690, y: 420, facing: 1, moving: false, working: null };
    this.perf = 100;            // 考績
    this.stamina = TUNE.staminaStart; // 體力
    this.stress = 0;            // 壓力
    this.expect = 10;           // 老闆期待值
    this.money = 0;
    this.doneCount = 0;
    this.unpaidCount = 0;       // 太閒時完成、沒拿到薪水的工作
    this.peakTasks = 0;
    this.tasks = [];
    this.nextId = 1;
    this.focusId = null;
    this.coffeeBuff = 0;
    this.coffeeProgress = 0;
    this.phoneTimer = TUNE.phoneFirst;
    this.boss = { state: 'inside', x: BOSS_DOOR.x, y: BOSS_DOOR.y, timer: TUNE.bossFirst, wait: 0, caughtThisTrip: false, facing: -1 };
    this.events = [];
  }

  get idle() { return this.stamina >= TUNE.staminaIdleMax; }
  get tooMuch() { return this.tasks.length >= TUNE.tooMuchAt; }
  get load() { return this.tasks.length / TUNE.tooMuchAt; } // 0 → 1+，給畫面做壓迫感

  clock() {
    const m = 9 * 60 + Math.floor((this.time / TUNE.daySeconds) * 540);
    return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  }

  emit(type, data = {}) { this.events.push({ type, ...data }); }
  drainEvents() { const e = this.events; this.events = []; return e; }

  stationAt(x, y) {
    for (const [id, s] of Object.entries(STATIONS)) {
      if (Math.hypot(x - s.x, y - s.y) <= s.r) return id;
    }
    return null;
  }

  // 每個工作站目前有幾份工作卡在這一步
  pendingAt(stationId) {
    return this.tasks.filter((t) => TASK_TYPES[t.type].steps[t.step] === stationId).length;
  }

  rollUrgency() {
    const r = Math.random(), e = this.expect / 100;
    if (r < 0.03 + 0.15 * e) return 2;
    if (r < 0.25 + 0.25 * e) return 1;
    return 0;
  }

  // 工作站上的候選工作：先比緊急層級，再比剩餘時間
  candidatesAt(stationId) {
    return this.tasks
      .filter((t) => TASK_TYPES[t.type].steps[t.step] === stationId)
      .sort((a, b) => b.urgency - a.urgency || a.timeLeft - b.timeLeft);
  }

  // 現在站的工作站會做哪一份（玩家可用 cycleFocus 換）
  focusTask() {
    const here = this.stationAt(this.player.x, this.player.y);
    if (!here) return null;
    const c = this.candidatesAt(here);
    return c.find((t) => t.id === this.focusId) ?? c[0] ?? null;
  }

  cycleFocus() {
    const here = this.stationAt(this.player.x, this.player.y);
    const c = here ? this.candidatesAt(here) : [];
    if (c.length < 2) return;
    const cur = this.focusTask();
    this.focusId = c[(c.indexOf(cur) + 1) % c.length].id;
    this.emit('focus');
  }

  addTask(type) {
    const def = TASK_TYPES[type];
    const urgency = this.rollUrgency();
    const deadline = def.deadline * URGENCY[urgency].deadline * lerp(TUNE.deadlineMul[0], TUNE.deadlineMul[1], this.expect / 100);
    const t = { id: this.nextId++, type, urgency, step: 0, progress: 0, deadline, timeLeft: deadline };
    this.tasks.push(t);
    this.peakTasks = Math.max(this.peakTasks, this.tasks.length);
    this.emit('taskAdded', { task: t });
    if (this.tasks.length === TUNE.tooMuchAt) this.emit('tooMuch');
  }

  blocked(x, y) {
    if (x < BOUNDS.x0 || x > BOUNDS.x1 || y < BOUNDS.y0 || y > BOUNDS.y1) return true;
    const l = x - FOOT_W / 2, r = x + FOOT_W / 2, t = y - FOOT_H, b = y;
    for (const [ox, oy, ow, oh] of OBSTACLES) {
      if (r > ox && l < ox + ow && b > oy && t < oy + oh) return true;
    }
    return false;
  }

  update(dt, input) {
    if (!this.started || this.over) return;
    this.time += dt;
    const p = this.player;

    // 移動（體力低時變慢）
    let { dx, dy } = input;
    const len = Math.hypot(dx, dy);
    p.moving = len > 0 && !input.work;
    if (p.moving) {
      const speed = this.stamina < 25 ? 200 : 290;
      dx = (dx / len) * speed * dt; dy = (dy / len) * speed * dt;
      if (!this.blocked(p.x + dx, p.y)) p.x += dx;
      if (!this.blocked(p.x, p.y + dy)) p.y += dy;
      if (dx !== 0) p.facing = dx > 0 ? 1 : -1;
      this.stamina -= TUNE.drainWalk * dt;
    }

    // 工作
    p.working = null;
    const here = this.stationAt(p.x, p.y);
    if (input.work && here) this.doWork(here, dt);
    else if (input.workPressed && !here) this.emit('hint', { text: '要站到工作站上' });

    if (p.working !== 'coffee') this.coffeeProgress = 0;
    if (!p.working && !p.moving) this.stamina += TUNE.regenIdle * dt;

    // 工作堆太多，光看就累
    const over = Math.max(0, this.tasks.length - TUNE.overloadFrom);
    this.stamina -= over * TUNE.drainOverload * dt;
    this.stress += Math.max(0, this.tasks.length - TUNE.stressFrom) * TUNE.stressPerTask * dt;
    if (this.tooMuch) this.stress += TUNE.stressTooMuch * dt;
    if (this.coffeeBuff > 0) this.coffeeBuff -= dt;

    // 截止時間
    for (const t of [...this.tasks]) {
      t.timeLeft -= dt;
      if (t.timeLeft <= 0) {
        this.tasks.splice(this.tasks.indexOf(t), 1);
        const u = URGENCY[t.urgency];
        this.perf -= Math.round(TUNE.failPerf * u.fail);
        this.stress += TUNE.stressFail * u.fail;
        this.emit('taskFailed', { task: t });
      }
    }

    this.updateBoss(dt);
    this.updatePhone(dt);

    this.stamina = clamp(this.stamina, 0, 100);
    this.stress = clamp(this.stress, 0, 100);
    this.expect = clamp(this.expect, 0, 100);
    this.perf = clamp(this.perf, 0, 100);

    if (this.perf <= 0) this.end('fired');
    else if (this.stamina <= 0) this.end('hospital');
    else if (this.stress >= 100) this.end('breakdown');
    else if (this.time >= TUNE.daySeconds) this.end('win');
  }

  doWork(stationId, dt) {
    const p = this.player;
    if (stationId === 'cooler') {
      p.working = 'cooler';
      this.stamina += TUNE.regenSlack * dt;
      this.stress -= TUNE.stressSlack * dt;
      this.expect -= TUNE.slackExpectDrop * dt;
      return;
    }
    if (stationId === 'coffee') {
      p.working = 'coffee';
      this.coffeeProgress += dt;
      if (this.coffeeProgress >= 0.8) {
        this.coffeeProgress = 0;
        this.coffeeBuff = TUNE.coffeeTime;
        this.stress += TUNE.stressCoffee;
        this.emit('coffee');
      }
      return;
    }
    const t = this.focusTask();
    if (!t) { this.emit('hint', { text: '這裡沒事做' }); return; }
    this.focusId = t.id; // 開始做了就鎖定這份，直到做完或換掉

    p.working = stationId;
    p.workTask = t.id;
    const def = TASK_TYPES[t.type];
    const buffed = this.coffeeBuff > 0;
    t.progress += dt * (buffed ? TUNE.coffeeSpeed : 1);
    this.stamina -= TUNE.drainWork * (buffed ? TUNE.coffeeDrainMul : 1) * dt;
    if (t.progress >= def.work[t.step]) {
      t.step++;
      t.progress = 0;
      if (t.step >= def.steps.length) {
        this.tasks.splice(this.tasks.indexOf(t), 1);
        this.doneCount++;
        this.expect += TUNE.expectPerTask;
        const u = URGENCY[t.urgency];
        this.stress -= TUNE.stressDone[t.type] * u.stress;
        // 太閒（體力太高）完成的工作沒有獎勵
        const pay = this.idle ? 0 : Math.round(def.pay * u.pay);
        if (pay === 0) this.unpaidCount++;
        this.money += pay;
        this.emit('taskDone', { task: t, pay });
      } else {
        this.emit('stepDone', { task: t });
      }
    }
  }

  updateBoss(dt) {
    const b = this.boss;
    const visible = b.state !== 'inside';

    // 老闆在外面時摸魚會被抓
    if (visible && !b.caughtThisTrip && this.player.working === 'cooler') {
      b.caughtThisTrip = true;
      this.perf -= TUNE.caughtPerf;
      this.stress += TUNE.stressCaught;
      this.expect += 5;
      this.emit('caught');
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
      if (b.timer <= 0) {
        b.state = 'out';
        b.caughtThisTrip = false;
        this.emit('bossOut');
      }
    } else if (b.state === 'out') {
      if (walk(BOSS_DROP, 240)) {
        const n = 1 + Math.floor(this.expect / 40) + (Math.random() < 0.25 ? 1 : 0);
        for (let i = 0; i < n; i++) this.addTask(Math.random() < 0.5 ? 'code' : 'report');
        const lines = this.tooMuch ? LINES_TOO_MUCH : this.expect > 40 ? LINES_HIGH : LINES_NORMAL;
        this.emit('bossSay', { text: pick(lines), count: n });
        b.state = 'drop';
        b.wait = 0.9;
      }
    } else if (b.state === 'drop') {
      b.wait -= dt;
      if (b.wait <= 0) b.state = 'back';
    } else if (b.state === 'back') {
      if (walk(BOSS_DOOR, 260)) {
        b.state = 'inside';
        b.timer = lerp(TUNE.bossInterval[0], TUNE.bossInterval[1], this.expect / 100) * (0.85 + Math.random() * 0.3);
      }
    }
  }

  updatePhone(dt) {
    this.phoneTimer -= dt;
    if (this.phoneTimer <= 0) {
      this.addTask('call');
      this.emit('phoneRing');
      this.phoneTimer = lerp(TUNE.phoneInterval[0], TUNE.phoneInterval[1], this.expect / 100) * (0.8 + Math.random() * 0.4);
    }
  }

  end(result) {
    this.over = result;
    this.emit('gameOver', { result });
  }
}
