// AI 玩家（簡單）：在伺服器上跑一份自己的 Game，跟真人一樣收發甩鍋、準備、出局。
// 不畫畫面，所以走路不算碰撞，直接朝目標點移動（速度打折當作繞路）。
// 「簡單」= 反應慢、按計時條手很歪、常挑錯工作、很少甩鍋給真人。

import { Game, COWORKERS, STATIONS, TASK_TYPES, METERS, TUNE } from '../office/src/game.js';
import { LEGACY_TASK_FOR } from '../office/src/work-minigames.js';

const EASY = {
  think: [0.6, 1.2],     // 每隔幾秒重新決定要做什麼
  walkMul: 0.65,         // 走路速度（繞路 + 慢吞吞）
  aimSigma: 0.18,        // 按計時條的誤差（計時條全長 = 1）
  pressGap: 0.35,        // 按完一下至少等幾秒
  wrongPick: 0.35,       // 不挑最急的、隨便做一份的機率
  passMess: 0.5,         // 有爛攤子時去甩掉的機率
  passToPlayer: 0.3,     // 甩鍋時選真人 / 其他 AI 的機率（其餘甩給 NPC 同事）
  dumpAt: 6,             // 手上幾份以上會想甩普通工作
  dumpChance: 0.25,
};

const rand = (a, b) => a + Math.random() * (b - a);
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 0.5;

export class Bot {
  // send(type, data)：AI 要送給伺服器的訊息（ready / out / pass / status）
  constructor(name, send) {
    this.name = name;
    this.send = send;
    this.game = new Game();
    this.cfg = EASY;
    this.target = null;      // { x, y, kind: 'station' | 'coworker', id, hold }
    this.thinkT = 0;
    this.pressT = 0;
    this.aim = gauss() * this.cfg.aimSigma;
    this.flowT = 0;          // 上班前 / 下班後的等待
    this.readySent = false;
    this.outSent = false;
    this.statusT = 0;
  }

  // ---------- 伺服器轉來的訊息 ----------
  onMsg(m) {
    const g = this.game;
    if (m.t === 'go' && g.mode === 'slot') g.started = true;
    if (m.t === 'pass' && m.task) {
      const type = LEGACY_TASK_FOR[m.task.type] ?? m.task.type;
      if (Object.hasOwn(TASK_TYPES, type)) g.receiveTask({ ...m.task, type }, m.fromName);
    }
    if (m.t === 'reset') { g.newRun(); this.readySent = false; this.outSent = false; this.target = null; this.flowT = rand(1, 2); }
  }

  // 其他玩家（真人和 AI）依座位坐進同事的位置，跟前端 main3d.js 的 syncSeats 一樣
  setOthers(others) {
    const map = {};
    others.sort((a, b) => a.seat - b.seat).slice(0, COWORKERS.length)
      .forEach((p, i) => { map[COWORKERS[i].id] = { id: p.id, name: p.name, out: p.out }; });
    this.game.setRemoteSeats(map);
  }

  status() {
    const g = this.game;
    return {
      stress: Math.round(g.stress), stressMax: g.stressMax, stamina: Math.round(g.stamina), staminaMax: g.staminaMax,
      perf: Math.round(g.perf), tasks: g.tasks.length, mode: g.mode, day: g.dayName, week: g.week,
      money: g.over === 'win' ? g.totalMoney : g.totalMoney + g.money,
      kpi: this.kpi ?? 0,
    };
  }

  // ---------- 每一格 ----------
  tick(dt) {
    const g = this.game;
    this.statusT -= dt;
    if (this.statusT <= 0) { this.statusT = 1; this.send('status', { s: this.status() }); }

    switch (g.mode) {
      case 'intro': // 上班前：等一下再拉霸
        this.flowT -= dt;
        if (this.flowT <= 0) { g.spinSlot(); this.readySent = false; this.flowT = rand(1.5, 3); }
        break;
      case 'slot': // 拉完霸：看一下結果再按準備
        this.flowT -= dt;
        if (this.flowT <= 0 && !this.readySent) { this.readySent = true; this.send('ready'); }
        break;
      case 'shop': // 下班：週五隨便挑一個升級，其他天直接回家
        this.flowT -= dt;
        if (this.flowT <= 0) {
          if (g.offer.length) g.chooseUpgrade(Math.floor(Math.random() * 3)); else g.nextDay();
          this.target = null;
          this.flowT = rand(1, 2);
        }
        break;
      case 'lose':
        if (!this.outSent) { this.outSent = true; this.send('out'); this.send('status', { s: this.status() }); }
        break;
      case 'play':
        this.play(dt);
        break;
    }
  }

  play(dt) {
    const g = this.game;
    this.thinkT -= dt;
    if (this.thinkT <= 0) { this.thinkT = rand(...this.cfg.think); this.decide(); }

    const input = { dx: 0, dy: 0, work: false, workPressed: false, refusePressed: false };
    const t = this.target;
    if (t) {
      const p = g.player;
      const dx = t.x - p.x, dy = t.y - p.y, d = Math.hypot(dx, dy);
      if (d > 4) { // 走過去（不算碰撞）
        const speed = (g.stamina < 25 ? 210 : 300) * g.mod.speed * (1 + g.buff.speed) * this.cfg.walkMul;
        const step = Math.min(d, speed * dt);
        p.x += (dx / d) * step; p.y += (dy / d) * step;
        p.facing = dx >= 0 ? 1 : -1;
        g.stamina -= TUNE.drainWalk * dt + TUNE.regenIdle * dt; // 抵掉 update 裡站著不動的回體力
      } else if (t.hold) {
        input.work = true; // 摸魚：按住
      } else if (t.kind === 'coworker') {
        input.workPressed = true; // 甩鍋：按一下就走
        this.target = null;
        this.thinkT = Math.min(this.thinkT, 0.3);
      } else if (g.meter) {
        input.workPressed = this.timing(dt);
      }
    }
    if (this.pressT > 0) this.pressT -= dt;

    g.update(dt, input);
    for (const e of g.drainEvents()) {
      if (e.type === 'passRemote') this.send('pass', { to: e.to, task: e.job });
      if (e.type === 'taskDone') this.kpi = (this.kpi ?? 0) + 10; // 3D 版排名用 KPI；AI 跑的是 game.js，用完成份數換算
    }
  }

  // 計時條：瞄準綠區中間 + 誤差，指針經過瞄準點就按
  timing(dt) {
    const g = this.game, m = g.meter;
    if (this.pressT > 0 || m.lock > 0) return false;
    const { z0, z1 } = g.meterZones(m);
    const aimAt = (z0 + z1) / 2 + this.aim;
    if (Math.abs(m.pos - aimAt) > METERS[m.station].speed * dt) return false;
    this.pressT = this.cfg.pressGap;
    this.aim = gauss() * this.cfg.aimSigma;
    return true;
  }

  // 決定下一步去哪裡
  decide() {
    const g = this.game, c = this.cfg;
    const boss = g.boss;
    const bossAway = boss.state === 'inside' && (g.phase === 'lunch' || boss.timer > TUNE.bossWarn + 1);

    // 正在摸魚：老闆要出來了 / 休息夠了就走
    if (this.target?.hold) {
      const rested = g.stamina > g.staminaMax * 0.6 && g.stress < g.stressMax * 0.35;
      if (!bossAway || rested || g.tasks.length >= 5) this.target = null;
      else return;
    }

    // 爛攤子：去甩掉
    if (g.messes.length && Math.random() < c.passMess) {
      const cw = this.pickCoworker();
      if (cw) { this.target = { x: cw.x, y: cw.y, kind: 'coworker', id: cw.id }; return; }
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
      if (cw) { this.target = { x: cw.x, y: cw.y, kind: 'coworker', id: cw.id }; return; }
    }

    if (!todo.length) { this.target = null; return; }
    // 繼續做手上這份（已經在計時條上就別換）
    if (g.meter && this.target?.id === g.meter.station) return;
    todo.sort((a, b) => b.urgency - a.urgency || a.timeLeft - b.timeLeft);
    const t = Math.random() < c.wrongPick ? todo[Math.floor(Math.random() * todo.length)] : todo[0];
    const id = TASK_TYPES[t.type].steps[t.step];
    const s = STATIONS[id];
    this.target = { x: s.x, y: s.y, kind: 'station', id };
    g.focusId = t.id;
  }

  // 甩給誰：大多甩給 NPC 同事，偶爾甩給玩家
  pickCoworker() {
    const g = this.game;
    const ok = g.coworkers.filter((cw) => cw.out <= 0 && !(cw.remote && cw.remote.out));
    const players = ok.filter((cw) => cw.remote && g.passCool <= 0);
    const npcs = ok.filter((cw) => !cw.remote);
    const pool = players.length && (Math.random() < this.cfg.passToPlayer || !npcs.length) ? players : npcs;
    return pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
  }
}
