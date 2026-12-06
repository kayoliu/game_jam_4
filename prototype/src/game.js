// 純遊戲邏輯，不依賴 PixiJS。所有動作回傳 events 陣列，交給 view 播放動畫。

export const GRID = 9;

export const CMDS = {
  slash:  { icon: '⚔️', name: '斬擊', desc: '攻擊前方 1 格，傷害 2' },
  thrust: { icon: '🗡️', name: '突刺', desc: '攻擊前方 2 格，各傷害 2' },
  heavy:  { icon: '🔨', name: '重擊', desc: '前方 1 格傷害 3，並擊退 1 格' },
  step:   { icon: '👣', name: '前進', desc: '前進 1 格，被敵人擋住就停' },
  dash:   { icon: '💨', name: '衝刺', desc: '前進 2 格，撞到敵人造成 1 傷害' },
  turn:   { icon: '↩️', name: '轉身', desc: '反轉朝向' },
};

const CMD_WEIGHTS = { slash: 4, thrust: 3, heavy: 2, step: 3, dash: 2, turn: 2 };

export const ENEMY_TYPES = {
  grunt:  { name: '足輕', icon: '👺', hp: 2, range: 1, dmg: 1, color: 0xc0392b },
  archer: { name: '弓手', icon: '🏹', hp: 1, range: 3, dmg: 1, color: 0xd68910 },
  brute:  { name: '力士', icon: '👹', hp: 4, range: 1, dmg: 2, color: 0x7d3c98, slow: true },
};

export const REEL_COUNT = 3;

function weightedPick(weights, rng) {
  const entries = Object.entries(weights);
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = rng() * total;
  for (const [k, w] of entries) {
    if ((r -= w) < 0) return k;
  }
  return entries[entries.length - 1][0];
}

export class Game {
  constructor(rng = Math.random) {
    this.rng = rng;
    this.reset();
  }

  reset() {
    this.player = { x: 4, dir: 1, hp: 5, maxHp: 5 };
    this.enemies = [];
    this.wave = 0;
    this.queue = [];
    this.spins = 0;
    this.over = false;
    this.overReason = '';
    this.nextId = 1;
    this.stats = { kills: 0, wasted: 0, overkill: 0, maxQueue: 0 };
    this.spawnWave();
  }

  enemyAt(x) {
    return this.enemies.find((e) => e.x === x);
  }

  // ---------- 波次 ----------
  spawnWave() {
    const events = [];
    this.wave++;
    const count = Math.min(1 + this.wave, 6);
    const pool = this.wave === 1 ? { grunt: 1 }
      : this.wave < 4 ? { grunt: 3, archer: 2 }
      : { grunt: 3, archer: 2, brute: 2 };
    const free = [];
    for (let x = 0; x < GRID; x++) {
      if (Math.abs(x - this.player.x) >= 2 && !this.enemyAt(x)) free.push(x);
    }
    for (let i = 0; i < count && free.length; i++) {
      const idx = Math.floor(this.rng() * free.length);
      const x = free.splice(idx, 1)[0];
      const type = weightedPick(pool, this.rng);
      const t = ENEMY_TYPES[type];
      const e = { id: this.nextId++, type, x, hp: t.hp, maxHp: t.hp, dir: Math.sign(this.player.x - x), tired: false };
      this.enemies.push(e);
      events.push({ t: 'spawn', id: e.id });
    }
    return events;
  }

  // ---------- 玩家操作 ----------
  /** 轉一次滾輪：取得 3 個指令。第 2 次起，每轉一次敵人就行動一次。 */
  spin() {
    const symbols = [];
    for (let i = 0; i < REEL_COUNT; i++) symbols.push(weightedPick(CMD_WEIGHTS, this.rng));
    const events = [];
    if (this.spins > 0) {
      events.push({ t: 'text', msg: '敵人逼近！', target: 'center', color: 0xff6b6b });
      events.push(...this.enemyTurn());
    }
    this.spins++;
    this.queue.push(...symbols);
    this.stats.maxQueue = Math.max(this.stats.maxQueue, this.queue.length);
    return { symbols, events };
  }

  swap(i, j) {
    const q = this.queue;
    if (i < 0 || j < 0 || i >= q.length || j >= q.length) return;
    [q[i], q[j]] = [q[j], q[i]];
  }

  /** 執行佇列最前面的一個指令。 */
  execStep() {
    const cmd = this.queue.shift();
    const events = [{ t: 'cmd', cmd }];
    if (this.enemies.length === 0) {
      this.stats.wasted++;
      events.push({ t: 'text', msg: '多餘的一招！', target: 'player', color: 0xffd166 });
    }
    const p = this.player;
    const d = p.dir;
    switch (cmd) {
      case 'slash':
        this.attack([p.x + d], 2, events);
        break;
      case 'thrust':
        this.attack([p.x + d, p.x + 2 * d], 2, events);
        break;
      case 'heavy': {
        const target = this.enemyAt(p.x + d);
        this.attack([p.x + d], 3, events);
        if (target && target.hp > 0) this.knockback(target, d, events);
        break;
      }
      case 'step':
        this.moveBy(1, false, events);
        break;
      case 'dash':
        this.moveBy(2, true, events);
        break;
      case 'turn':
        p.dir = -p.dir;
        events.push({ t: 'pturn', dir: p.dir });
        break;
    }
    return events;
  }

  /** 佇列執行完：敵人行動，或進入下一波。 */
  endRound() {
    const events = [];
    if (!this.over) {
      if (this.enemies.length === 0) {
        events.push({ t: 'waveclear', wave: this.wave });
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 1);
        events.push(...this.spawnWave());
      } else {
        events.push(...this.enemyTurn());
      }
    }
    this.queue = [];
    this.spins = 0;
    return events;
  }

  // ---------- 內部 ----------
  attack(cells, dmg, events) {
    events.push({ t: 'attack', cells: cells.filter((c) => c >= 0 && c < GRID) });
    let hitAny = false;
    for (const c of cells) {
      const e = this.enemyAt(c);
      if (!e) continue;
      hitAny = true;
      this.damageEnemy(e, dmg, events);
    }
    if (!hitAny && this.enemies.length > 0) {
      this.stats.wasted++;
      events.push({ t: 'text', msg: '揮空', target: 'player', color: 0xaaaaaa });
    }
  }

  damageEnemy(e, dmg, events) {
    e.hp -= dmg;
    events.push({ t: 'hit', id: e.id, dmg });
    if (e.hp <= 0) {
      if (e.hp < 0) {
        this.stats.overkill += -e.hp;
        events.push({ t: 'text', msg: `OVERKILL +${-e.hp}`, target: 'enemy', id: e.id, color: 0xff9f1c });
      }
      this.killEnemy(e, events, 'die');
    }
  }

  killEnemy(e, events, how) {
    this.enemies = this.enemies.filter((o) => o !== e);
    this.stats.kills++;
    events.push({ t: how, id: e.id });
  }

  knockback(e, d, events) {
    const to = e.x + d;
    if (to < 0 || to >= GRID) {
      events.push({ t: 'knock', id: e.id, to });
      this.killEnemy(e, events, 'efall');
      events.push({ t: 'text', msg: '掉下去了！', target: 'center', color: 0x6ec6ff });
      return;
    }
    const other = this.enemyAt(to);
    if (other) {
      events.push({ t: 'text', msg: '碰撞！', target: 'enemy', id: e.id, color: 0xffffff });
      this.damageEnemy(e, 1, events);
      if (this.enemies.includes(other)) this.damageEnemy(other, 1, events);
      return;
    }
    e.x = to;
    events.push({ t: 'knock', id: e.id, to });
  }

  moveBy(n, bump, events) {
    const p = this.player;
    for (let i = 0; i < n; i++) {
      const to = p.x + p.dir;
      if (to < 0 || to >= GRID) {
        events.push({ t: 'pfall', to });
        this.gameOver('衝出橋外，掉下懸崖');
        return;
      }
      const e = this.enemyAt(to);
      if (e) {
        if (bump) {
          events.push({ t: 'bump', id: e.id });
          this.damageEnemy(e, 1, events);
        } else {
          this.stats.wasted++;
          events.push({ t: 'text', msg: '被擋住', target: 'player', color: 0xaaaaaa });
        }
        return;
      }
      p.x = to;
      events.push({ t: 'pmove', to });
    }
  }

  /** 敵人目前的意圖，用來在畫面上預告。 */
  intentOf(e) {
    const t = ENEMY_TYPES[e.type];
    const dist = Math.abs(e.x - this.player.x);
    if (dist <= t.range) return { kind: 'attack', dmg: t.dmg };
    if (t.slow && e.tired) return { kind: 'wait' };
    return { kind: 'move', dir: Math.sign(this.player.x - e.x) };
  }

  enemyTurn() {
    const events = [];
    const p = this.player;
    const order = [...this.enemies].sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x));
    for (const e of order) {
      if (this.over || !this.enemies.includes(e)) continue;
      const t = ENEMY_TYPES[e.type];
      const intent = this.intentOf(e);
      e.dir = Math.sign(p.x - e.x) || e.dir;
      if (intent.kind === 'attack') {
        p.hp -= t.dmg;
        events.push({ t: 'eattack', id: e.id, dmg: t.dmg, ranged: t.range > 1 });
        if (p.hp <= 0) {
          p.hp = 0;
          events.push({ t: 'pdie' });
          this.gameOver('被敵人擊倒');
        }
      } else if (intent.kind === 'move') {
        const to = e.x + intent.dir;
        if (to !== p.x && !this.enemyAt(to) && to >= 0 && to < GRID) {
          e.x = to;
          events.push({ t: 'emove', id: e.id, to });
        }
      }
      if (t.slow) e.tired = intent.kind === 'move' ? true : false;
    }
    return events;
  }

  gameOver(reason) {
    this.over = true;
    this.overReason = reason;
  }
}
