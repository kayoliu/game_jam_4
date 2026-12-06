export const MANAGEMENT = {
  assignment: { deadline: 72, kpi: 20, relief: 32 },
  conference: {
    deadline: 72, kpi: 20, relief: 32, seconds: 5, ideaChance: 0.5,
    ideaAt: [2, 4], extension: [2, 4], diceSides: 6, rollSeconds: 0.65, feedbackSeconds: 1.25,
    walkSpeed: 205, officePath: [[985, 302], [985, 224], [1070, 224]],
  },
  npc: {
    initial: { aming: 20, mei: 50, chen: 80 }, added: 25, recoveryPerSecond: 0.4,
    bands: [
      { max: 30, text: '有空', seconds: 5, color: '#81c784' },
      { max: 70, text: '工作中', seconds: 10, color: '#ffd54f' },
      { max: 100, text: '忙碌中', seconds: 15, color: '#ff8a80' },
    ],
  },
  delegationKpi: 0.7,
};

const BOSS_LINES = [
  '這個我們再討論一下。', '大家還有沒有其他想法？', '我簡單補充兩點。',
  '最後再講一件事情。', '這個會後再開個會討論。',
];
const DELEGABLE = new Set(['email', 'filing', 'client', 'documentReport', 'printData', 'expense', 'clearBugs', 'stampFiles']);
export const isManagementCard = task => task?.type === 'assignWork' || task?.type === 'bossConference';

export class ManagementPractice {
  constructor(game, random = Math.random) {
    this.game = game;
    this.random = random;
    this.load = { ...MANAGEMENT.npc.initial };
    this.meeting = null;
    this.exit = null;
    this.rollId = 0;
    this.feedback = null;
  }

  get enabled() { return !this.game.multi && this.game.rank >= 4; }
  get officeOccupied() { return !!(this.meeting || this.exit); }
  get canDelegate() { return this.enabled && this.game.rank >= 5; }

  coworkerAtPlayer() {
    if (!this.enabled || this.officeOccupied || this.game.leadWork.meeting) return null;
    const { player, coworkers } = this.game;
    return coworkers.filter(c => !c.remote && c.out <= 0 && !this.game.leadWork.walkers.has(c)).find(c => {
      const x = c.trip ? c.x : c.hx, y = c.trip ? c.y : c.hy;
      return Math.hypot(player.x - x, player.y - y) <= c.r;
    }) ?? null;
  }

  busy(coworker) {
    const value = Math.ceil(this.load[coworker.id] ?? 0);
    return { value, ...MANAGEMENT.npc.bands.find(band => value <= band.max) };
  }

  jobFor(coworker) {
    return this.game.tasks.find(t => !t.mess && t.background?.coworker === coworker.id);
  }

  canSelect(task) {
    return !task.mess && !task.background && !task.started && task.step === 0 && task.progress === 0 &&
      this.canDelegate && DELEGABLE.has(task.type);
  }

  canPick(task) {
    return this.canDelegate && (this.canSelect(task) ||
      task.type === 'assignWork' && !task.mess && !task.background && task.step === 0);
  }

  get action() {
    if (!this.enabled) return '';
    if (this.meeting?.phase === 'dice') return '擲骰';
    if (this.game.workLocked || this.game.minigame) return '';
    const here = this.game.here();
    const task = this.game.focusTask();
    if (here === 'boss') {
      if (task?.type === 'assignWork') return '回報老闆';
      if (task?.type === 'bossConference' && this.game.boss.state === 'inside') return '開始會議';
    }
    if (here !== 'coworker' || !task) return '';
    if (task.background) return '領取成果';
    if (task.type === 'assignWork') return '指派';
    return this.game.focusId === task.id ? '委派' : '';
  }

  get guide() {
    const { game } = this;
    if (!this.enabled || game.workLocked || game.stage !== 'play') return '';
    const assignment = task => task.type === 'assignWork' && !task.mess;
    const ready = game.tasks.find(t => assignment(t) && t.background?.remaining === 0);
    const selected = game.tasks.find(t => t.id === game.focusId && this.canPick(t));
    if (selected) return selected.type === 'assignWork'
      ? '已選指派工作 → 到同事身邊按工作鍵'
      : '已選委派卡 → 到同事身邊按工作鍵';
    if (ready) {
      const coworker = game.coworkers.find(c => c.id === ready.background.coworker);
      return `成果已完成 → 找 ${coworker.name} 領取`;
    }
    if (game.tasks.some(t => assignment(t) && t.step === 1)) return '已領取成果 → 到老闆辦公室門口回報';
    const canAssign = game.tasks.some(t => assignment(t) && !t.background);
    const canDelegate = game.tasks.some(t => this.canSelect(t));
    if (canAssign && canDelegate) return '指派工作 → 直接找同事　｜　委派自己的卡 → 先點卡';
    if (canAssign) return '指派工作 → 找同事，靠近後按工作鍵';
    if (canDelegate) return '委派工作 → 先點選一張卡，再找同事';
    if (game.tasks.some(t => !t.mess && t.background)) return '同事執行中，可以先去做其他工作';
    if (game.tasks.some(t => !t.mess && t.type === 'bossConference')) return '跟老闆會議 → 到老闆辦公室門口按工作鍵';
    return '';
  }

  candidates(coworker) {
    const job = this.jobFor(coworker);
    if (job) return job.type === 'assignWork' && job.background.remaining <= 0 ? [job] : [];
    return this.game.tasks.filter(t => !t.mess && (t.type === 'assignWork' && t.step === 0 && !t.background || this.canSelect(t)));
  }

  act(coworker, task, dt) {
    const game = this.game;
    if (!task || task.timeLeft <= dt || !this.candidates(coworker).includes(task)) return;
    if (task.background) {
      delete task.background;
      game.advance(task, game.needHits(task));
      return;
    }
    if (task.type !== 'assignWork' && game.focusId !== task.id) {
      game.emit('hint', { text: '先點選要委派的工作卡' });
      return;
    }
    const { seconds } = this.busy(coworker);
    task.background = { coworker: coworker.id, duration: seconds, remaining: seconds };
    this.load[coworker.id] = Math.min(100, this.load[coworker.id] + MANAGEMENT.npc.added);
    game.focusId = null;
  }

  taskStatus(task) {
    if (task.mess || !this.enabled) return null;
    const job = task.background;
    if (job) {
      const name = this.game.coworkers.find(c => c.id === job.coworker)?.name ?? '';
      return {
        text: job.remaining <= 0 ? `${name}待領` : `${name}執行中`,
        detail: job.remaining <= 0 ? `到${name}身邊領取成果` : `${name}執行中・剩 ${Math.ceil(job.remaining)} 秒`,
        progress: 1 - job.remaining / job.duration,
      };
    }
    if (task.type === 'assignWork') return { text: task.step ? '待回報' : '找同事指派', progress: task.step };
    if (task.type === 'bossConference') {
      const m = this.meeting;
      return m?.task === task ? {
        text: m.phase === 'entering' ? '進辦公室' : m.phase === 'meeting' ? '會議中' : '骰子對決',
        progress: m.segment ? 1 - m.remaining / m.segment : 0,
      } : { text: '找老闆', progress: 0 };
    }
    if (this.canSelect(task)) {
      return { text: this.game.focusId === task.id ? '已選・找同事' : '點卡選擇委派', progress: 0 };
    }
    return null;
  }

  planSegment(meeting) {
    const cfg = MANAGEMENT.conference;
    const [min, max] = cfg.ideaAt;
    meeting.phase = 'meeting';
    meeting.segment = meeting.remaining;
    meeting.ideaAt = this.random() < cfg.ideaChance
      ? meeting.remaining - (min + this.random() * (Math.min(max, meeting.remaining - 0.1) - min)) : null;
  }

  start(task) {
    this.feedback = null;
    this.meeting = { task, phase: 'entering', remaining: MANAGEMENT.conference.seconds, lastLine: null,
      path: MANAGEMENT.conference.officePath, index: 0 };
  }

  show(line, title, dice = null) {
    this.feedback = { line, title, dice, remaining: MANAGEMENT.conference.feedbackSeconds };
  }

  finish(line, title, dice) {
    const { task } = this.meeting;
    this.leaveOffice();
    this.show(line, title, dice);
    this.game.advance(task, this.game.needHits(task));
  }

  walk(route, dt) {
    const p = this.game.player;
    let step = dt * MANAGEMENT.conference.walkSpeed;
    p.moving = false;
    while (step > 0 && route.index < route.path.length) {
      const [x, y] = route.path[route.index];
      const dx = x - p.x, dy = y - p.y;
      const distance = Math.hypot(dx, dy);
      if (distance <= step) {
        p.x = x;
        p.y = y;
        step -= distance;
        route.index++;
        p.moving ||= distance > 0;
      } else {
        p.x += dx * step / distance;
        p.y += dy * step / distance;
        p.moving = true;
        step = 0;
      }
    }
    return route.index === route.path.length;
  }

  leaveOffice() {
    const m = this.meeting;
    if (!m) return;
    const reached = m.phase === 'entering' ? m.index : m.path.length;
    this.meeting = null;
    if (reached > 0) this.exit = { path: m.path.slice(0, reached).reverse(), index: 0 };
  }

  clear() {
    if (this.officeOccupied) {
      const [x, y] = MANAGEMENT.conference.officePath[0];
      Object.assign(this.game.player, { x, y, moving: false });
    }
    this.meeting = this.exit = this.feedback = null;
  }

  rollDie() {
    return 1 + Math.floor(this.random() * MANAGEMENT.conference.diceSides);
  }

  update(dt, pressed) {
    if (!this.enabled) return;
    if (this.feedback) {
      this.feedback.remaining -= dt;
      if (this.feedback.remaining <= 0) this.feedback = null;
    }
    for (const [id, value] of Object.entries(this.load)) {
      this.load[id] = Math.max(0, value - MANAGEMENT.npc.recoveryPerSecond * dt);
    }
    for (const task of [...this.game.tasks]) {
      const job = task.background;
      if (!job || task.mess || task.timeLeft <= dt) continue;
      job.remaining = Math.max(0, job.remaining - dt);
      if (job.remaining === 0 && task.type !== 'assignWork') {
        this.game.advance(task, this.game.needHits(task), 0, true);
      }
    }

    if (this.exit && this.walk(this.exit, dt)) this.exit = null;
    const m = this.meeting;
    if (!m) return;
    if (m.task.mess || m.task.timeLeft <= dt || !this.game.tasks.includes(m.task)) {
      this.feedback = null;
      this.leaveOffice();
      return;
    }
    if (m.phase === 'entering') {
      if (this.walk(m, dt)) this.planSegment(m);
      return;
    }
    const cfg = MANAGEMENT.conference;
    if (m.phase === 'meeting') {
      m.remaining = Math.max(0, m.remaining - dt);
      if (m.ideaAt !== null && m.remaining <= m.ideaAt) {
        m.phase = 'dice';
        m.bossDie = this.rollDie();
        m.dice = null;
        this.feedback = null;
      } else if (m.remaining === 0) this.finish('好，散會！', '會議結束');
      return;
    }
    if (m.phase === 'dice') {
      if (!pressed) return;
      m.dice = [m.bossDie, this.rollDie()];
      m.rollId = ++this.rollId;
      m.phase = 'rolling';
      m.rollLeft = cfg.rollSeconds;
      this.feedback = null;
      return;
    }

    m.rollLeft -= dt;
    if (m.rollLeft > 0) return;
    const [boss, player] = m.dice;
    if (player > boss) { this.finish('好，那今天先到這邊。', '玩家獲勝！', m.dice); return; }
    if (player === boss) {
      m.phase = 'dice';
      this.show('我有一個想法！', '平手！重新擲骰', m.dice);
      return;
    }

    const [min, max] = cfg.extension;
    const extra = min + Math.floor(this.random() * (max - min + 1));
    const lines = BOSS_LINES.filter(line => line !== m.lastLine);
    m.lastLine = lines[Math.floor(this.random() * lines.length)];
    m.remaining += extra;
    this.show(m.lastLine, `老闆獲勝！會議延長 +${extra} 秒`, m.dice);
    this.planSegment(m);
  }

  get presentation() {
    const m = this.meeting;
    const f = this.feedback;
    if (!m) return f;
    if (m.phase === 'entering') return null;
    if (m.phase === 'rolling') return { line: '我有一個想法！', title: '擲骰中…', dice: m.dice, rollId: m.rollId };
    if (m.phase === 'dice') return {
      line: '我有一個想法！', title: f?.title ?? (m.dice ? '平手！重新擲骰' : '按工作鍵擲骰'),
      dice: m.dice ?? [m.bossDie, null],
    };
    return { ...f, title: f?.title ?? `跟老闆會議中 ${Math.ceil(m.remaining)}s`, progress: 1 - m.remaining / m.segment };
  }
}
