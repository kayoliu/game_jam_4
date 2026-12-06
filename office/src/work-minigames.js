// 試玩與正式 3D 共用小遊戲規則。工作卡結算交回各自的遊戲。
export const MINIGAME_TASKS = {
  email:  { name: '回覆 Email', icon: '✉️', steps: ['pc'], hits: [1], pay: 300, deadline: 30 },
  filing: { name: '整理資料', icon: '📁', steps: ['cabinet'], hits: [1], pay: 500, deadline: 40 },
  client: { name: '聯絡客戶', icon: '📞', steps: ['phone'], hits: [1], pay: 200, deadline: 18 },
  documentReport: { name: '製作報告', icon: '📄', steps: ['pc'], hits: [1], pay: 500, deadline: 40 },
  printData: { name: '列印資料', icon: '🖨️', steps: ['printer'], hits: [1], pay: 200, deadline: 30 },
  expense: { name: '核銷費用', icon: '🧾', steps: ['pc'], hits: [1], pay: 300, deadline: 30 },
  clearBugs: { name: '清除 BUG', icon: '🐛', steps: ['pc'], hits: [1], pay: 300, deadline: 35 },
  reviseAgain: { name: '再改一版', icon: '↻', steps: ['pc', 'boss'], hits: [1, 1], pay: 500, deadline: 35 },
  stampFiles: { name: '處理文件', icon: '📑', steps: ['cabinet'], hits: [1], pay: 300, deadline: 35 },
};

export const LEAD_TASKS = ['standup'];

export const OFFICE_TASK_TYPES = { code: 'email', report: 'filing', call: 'client' };
export const PROBATION_TASKS = Object.values(OFFICE_TASK_TYPES);

export const SENIOR_MINIGAMES = {
  duration: 6,
  perfectTime: 4,
  reactionGrace: 0.18,
  restartQuiet: 0.45,
  feedbackTime: 0.45,
  resumeTime: 0.25,
  tapFeedbackTime: 0.18,
  iconLimit: 5,
  clearBugs: {
    mash: true, initial: [8, 10], stressExtra: 2, programs: [1, 2], stressPrograms: 1,
    programHold: [0.6, 0.8], wrongProgramBugs: 2,
  },
  reviseAgain: {
    mash: true, perPress: 12, decay: 5, stressDecay: 0.6,
  },
  stampFiles: {
    sort: true, initial: [4, 5], stressExtra: 1, duration: 6, perfectTime: 4,
    directionThreshold: 0.55, neutralThreshold: 0.25,
  },
};
export const SENIOR_TASKS = ['clearBugs', 'reviseAgain', 'stampFiles'];
export const FILE_CATEGORIES = [
  { name: '人事', icon: '👤' },
  { name: '財務', icon: '💰' },
  { name: '行政', icon: '📋' },
];

export const WORK_MINIGAMES = {
  duration: 3,
  kpi: { base: 1, multiplier: { good: 1, perfect: 2 } },
  email: { speed: 2.6, stressSpeed: 0.8, goodWidth: 0.62, perfectWidth: 0.2 },
  filing: { speed: 0.75, stressSpeed: 0.9, sweepWidths: 1.2, goodOverlap: 0.48, perfectOverlap: 0.88 },
  client: { speed: 0.85, stressSpeed: 0, goodWidth: 0.32, perfectWidth: 0.1, stressZoneScale: 0.55 },
  documentReport: {
    hold: true, duration: 5, perfectTime: 3.4, progressSpeed: 0.56,
    heatSpeed: 0.78, coolingSpeed: 0.85, stressHeat: 0.55, warningHeat: 0.8,
  },
  printData: { hold: true, duration: 5, speed: 2.25, stressSpeed: 0.55, targetRange: [3, 8], increment: 1, tolerance: 1 },
  expense: {
    hold: true, duration: 5, speed: 18, stressSpeed: 0.55, targetRange: [280, 620],
    increment: 10, tolerance: 20, slowRange: 40, slowStepSeconds: 0.18,
  },
  clearBugs: SENIOR_MINIGAMES.clearBugs,
  reviseAgain: SENIOR_MINIGAMES.reviseAgain,
  stampFiles: SENIOR_MINIGAMES.stampFiles,
};
export const STAFF_TASKS = ['documentReport', 'printData', 'expense'];

export function filingOffset(pos) {
  return (pos * 2 - 1) * WORK_MINIGAMES.filing.sweepWidths;
}

export function expenseNearTarget(value, target) {
  return Math.abs(value - target) <= WORK_MINIGAMES.expense.slowRange;
}

export function isWorkDelivery(task) {
  return task?.type === 'reviseAgain' && task.step === 1;
}

const lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const randomInt = ([min, max]) => min + Math.floor(Math.random() * (max - min + 1));
const randomTime = ([min, max]) => lerp(min, max, Math.random());


export const LEGACY_TASK_FOR = {
  email: 'code', filing: 'report', client: 'call', documentReport: 'report', printData: 'report',
  expense: 'code', clearBugs: 'code', reviseAgain: 'report', stampFiles: 'report',
};

export function availableWorkTasks(rank, management = false) {
  if (rank >= 4 && management) return [...availableWorkTasks(3), 'assignWork', ...(rank >= 5 ? ['bossConference'] : [])];
  if (rank >= 3) return [...PROBATION_TASKS, ...STAFF_TASKS, ...SENIOR_TASKS, ...LEAD_TASKS];
  if (rank >= 2) return [...PROBATION_TASKS, ...STAFF_TASKS, ...SENIOR_TASKS];
  if (rank === 1) return [...PROBATION_TASKS, ...STAFF_TASKS];
  return PROBATION_TASKS;
}

export function workTarget(type) {
  const cfg = WORK_MINIGAMES[type];
  if (!cfg?.targetRange) return {};
  const [min, max] = cfg.targetRange;
  const first = Math.ceil(min / cfg.increment);
  const last = Math.floor(max / cfg.increment);
  return { target: randomInt([first, last]) * cfg.increment };
}

export class WorkMinigames {
  constructor(game) { this.game = game; }

  startMinigame(task, station, work = true, direction = 0) {
    const difficulty = clamp(this.game.stress / (this.game.stressMax ?? 100), 0, 1);
    this.game.focusId = task.id;
    this.game.minigame = { task, station, difficulty, elapsed: 0, pos: 0 };
    const cfg = WORK_MINIGAMES[task.type];
    if (cfg.mash) {
      this.startSeniorMinigame(this.game.minigame, cfg);
    } else if (cfg.sort) {
      const target = randomInt(cfg.initial) + Math.round(cfg.stressExtra * difficulty);
      const documents = Array.from({ length: target }, () => randomInt([0, FILE_CATEGORIES.length - 1]));
      Object.assign(this.game.minigame, {
        target, documents, value: 0, mistakes: 0, selected: 1,
        directionArmed: Math.abs(direction) <= cfg.neutralThreshold, noticeUntil: 0,
      });
    } else if (cfg.hold) {
      Object.assign(this.game.minigame, { ready: !work, charging: false, progress: 0, heat: 0, units: 0, value: 0 });
    }
  }

  startSeniorMinigame(m, cfg) {
    const type = m.task.type;
    const target = cfg.initial ? randomInt(cfg.initial) + Math.round(cfg.stressExtra * m.difficulty) : 100;
    Object.assign(m, {
      target, value: 0, mistakes: 0, stopUntil: 0, graceUntil: 0,
      goUntil: 0, noticeUntil: 0, lastPress: -Infinity,
    });
    if (type === 'clearBugs') {
      m.value = target;
      m.removed = 0;
      const count = Math.min(target - 1, randomInt(cfg.programs) + Math.round(cfg.stressPrograms * m.difficulty));
      // 每區段抽一個位置，讓正常程式分散在不同 BUG 之間。
      m.programs = Array.from({ length: count }, (_, i) => randomInt([
        1 + Math.floor(i * (target - 1) / count), Math.floor((i + 1) * (target - 1) / count),
      ]));
    }
  }

  minigameZones(m) {
    const cfg = WORK_MINIGAMES[m.task.type];
    if (m.task.type === 'client') {
      const scale = 1 - cfg.stressZoneScale * m.difficulty;
      const goodHalf = clamp(cfg.goodWidth * scale / 2, 0, 0.5);
      const perfectHalf = clamp(cfg.perfectWidth * scale / 2, 0, goodHalf);
      return { z0: 0.5 - goodHalf, z1: 0.5 + goodHalf, p0: 0.5 - perfectHalf, p1: 0.5 + perfectHalf };
    }
    const perfectWidth = Math.min(1, cfg.perfectWidth);
    const zone = this.game.mod.zone;
    const goodWidth = clamp(cfg.goodWidth * (typeof zone === 'number' ? zone : zone.pc), perfectWidth, 1);
    return { z0: 1 - goodWidth, z1: 1, p0: 1 - perfectWidth, p1: 1 };
  }

  minigameGrade(m) {
    if (m.task.type === 'filing') {
      const cfg = WORK_MINIGAMES.filing;
      const overlap = Math.max(0, 1 - Math.abs(filingOffset(m.pos)));
      return overlap >= cfg.perfectOverlap ? 'perfect' : overlap >= cfg.goodOverlap ? 'good' : 'miss';
    }
    const { z0, z1, p0, p1 } = this.minigameZones(m);
    return m.pos >= p0 && m.pos <= p1 ? 'perfect' : m.pos >= z0 && m.pos <= z1 ? 'good' : 'miss';
  }

  updateMinigame(dt, input) {
    const m = this.game.minigame;
    const { task } = m;
    // 工作卡先逾期時，由原本的爛攤子流程接手。
    if (!this.game.tasks.includes(task) || task.mess || task.timeLeft <= dt) {
      this.game.minigame = null;
      return;
    }
    const cfg = WORK_MINIGAMES[task.type];
    m.elapsed += dt;
    const duration = cfg.mash ? SENIOR_MINIGAMES.duration : cfg.duration ?? WORK_MINIGAMES.duration;
    if (m.elapsed >= duration) {
      this.game.finishMinigame(m, 'miss');
    } else if (cfg.mash) {
      this.updateMashMinigame(m, cfg, dt, input.workPressCount ?? Number(!!input.workPressed));
    } else if (cfg.sort) {
      this.updateFileSorting(m, cfg, input);
    } else if (cfg.hold) {
      this.updateHeldMinigame(m, cfg, dt, input);
    } else if (input.workPressed) {
      this.game.finishMinigame(m, this.minigameGrade(m));
    } else {
      const phase = m.elapsed * cfg.speed * (1 + cfg.stressSpeed * m.difficulty);
      m.pos = 1 - Math.abs(1 - phase % 2);
    }
  }

  updateMashMinigame(m, cfg, dt, presses) {
    const type = m.task.type;
    if (m.stopUntil) this.updateBugStop(m, cfg, dt, presses);
    else if (type === 'clearBugs') this.updateBugTargets(m, cfg, presses);
    else this.updateRevision(m, cfg, dt, presses);
  }

  stopSeniorWork(m, duration) {
    m.stopUntil = m.elapsed + duration;
    m.graceUntil = m.elapsed + SENIOR_MINIGAMES.reactionGrace;
    m.stopMistake = false;
    m.noticeUntil = 0;
  }

  showSeniorNotice(m, text) {
    m.notice = text;
    m.noticeUntil = m.elapsed + SENIOR_MINIGAMES.feedbackTime;
  }

  completeSeniorWork(m) {
    const grade = m.mistakes === 0 && m.elapsed <= SENIOR_MINIGAMES.perfectTime ? 'perfect' : 'good';
    this.game.finishMinigame(m, grade);
  }

  updateBugTargets(m, cfg, presses) {
    for (let i = 0; i < presses; i++) {
      m.lastPress = m.elapsed;
      m.value--;
      m.removed++;
      if (m.value === 0) {
        this.completeSeniorWork(m);
        return;
      }
      if (m.removed === m.programs[0]) {
        m.programs.shift();
        this.stopSeniorWork(m, randomTime(cfg.programHold));
        return;
      }
    }
  }

  updateRevision(m, cfg, dt, presses) {
    m.value = Math.max(0, m.value - cfg.decay * (1 + cfg.stressDecay * m.difficulty) * dt);
    if (presses > 0) {
      m.lastPress = m.elapsed;
      m.value = Math.min(m.target, m.value + cfg.perPress * presses);
      if (m.value >= m.target) this.completeSeniorWork(m);
    }
  }

  updateFileSorting(m, cfg, input) {
    const dx = input.dx ?? 0;
    if (Math.abs(dx) <= cfg.neutralThreshold) m.directionArmed = true;
    else if (m.directionArmed && Math.abs(dx) >= cfg.directionThreshold) {
      m.selected = clamp(m.selected + Math.sign(dx), 0, FILE_CATEGORIES.length - 1);
      m.directionArmed = false;
    }
    if (!input.workPressed) return;
    if (m.selected !== m.documents[m.value]) {
      m.mistakes++;
      this.showSeniorNotice(m, '分類錯誤，再試一次');
      return;
    }
    m.value++;
    this.showSeniorNotice(m, '✓ 已歸入' + FILE_CATEGORIES[m.selected].name);
    if (m.value === m.target) {
      const grade = m.mistakes === 0 && m.elapsed <= cfg.perfectTime ? 'perfect' : 'good';
      this.game.finishMinigame(m, grade);
    }
  }

  updateBugStop(m, cfg, dt, presses) {
    // 輸入是在前一張畫面顯示期間收集的，依當時的 STOP／緩衝判定。
    if (presses > 0 && m.elapsed - dt >= m.graceUntil && !m.stopMistake) {
      m.stopMistake = true;
      m.mistakes++;
      m.value += cfg.wrongProgramBugs;
      this.showSeniorNotice(m, `誤刪 +BUG ×${cfg.wrongProgramBugs}`);
    }
    if (m.elapsed < m.stopUntil) return;

    m.stopUntil = 0;
    m.goUntil = m.elapsed + SENIOR_MINIGAMES.resumeTime;
  }

  updateHeldMinigame(m, cfg, dt, input) {
    if (!m.ready) {
      if (!input.work || input.workReleased) m.ready = true;
      if (!m.ready || !input.workPressed || !input.work) return;
    }
    if (input.workPressed && input.work) m.charging = true;
    if (m.task.type === 'documentReport') {
      if (!m.charging || !input.work) {
        m.charging = false;
        m.heat = Math.max(0, m.heat - cfg.coolingSpeed * dt);
        return;
      }
      const heatRate = cfg.heatSpeed * (1 + cfg.stressHeat * m.difficulty);
      const toCrash = (1 - m.heat) / heatRate;
      const toFinish = (1 - m.progress) / cfg.progressSpeed;
      if (toCrash <= dt && toCrash <= toFinish) this.game.finishMinigame(m, 'miss', 'overheat');
      else if (toFinish <= dt) this.game.finishMinigame(m, m.elapsed - dt + toFinish <= cfg.perfectTime ? 'perfect' : 'good');
      else {
        m.heat += heatRate * dt;
        m.progress += cfg.progressSpeed * dt;
      }
      return;
    }
    if (!m.charging) return;
    if (input.workReleased && (m.value > 0 || m.task.type === 'expense')) {
      const error = Math.abs(m.value - m.task.target);
      this.game.finishMinigame(m, error === 0 ? 'perfect' : error <= cfg.tolerance ? 'good' : 'miss');
    } else if (input.work && m.task.type === 'expense') {
      this.updateExpense(m, cfg, dt);
    } else if (input.work) {
      m.units += dt * cfg.speed * (1 + cfg.stressSpeed * m.difficulty);
      m.value = Math.floor(m.units) * cfg.increment;
    } else {
      m.charging = false;
      m.units = 0;
      m.value = 0;
    }
  }

  updateExpense(m, cfg, dt) {
    const fullInterval = 1 / (cfg.speed * (1 + cfg.stressSpeed * m.difficulty));
    let remaining = dt;
    while (remaining > 0) {
      const interval = expenseNearTarget(m.value, m.task.target)
        ? Math.max(fullInterval, cfg.slowStepSeconds) : fullInterval;
      const toNext = (1 - m.units) * interval;
      if (remaining < toNext) {
        m.units += remaining / interval;
        return;
      }
      remaining -= toNext;
      m.units = 0;
      m.value += cfg.increment;
    }
  }
}
