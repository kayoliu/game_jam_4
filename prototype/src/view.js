// PixiJS 畫面層：只負責畫出 Game 的狀態、播放 events 動畫，不改遊戲規則。
import { Application, Container, Graphics, Text } from 'https://cdn.jsdelivr.net/npm/pixi.js@8/dist/pixi.min.mjs';
import { GRID, CMDS, ENEMY_TYPES, REEL_COUNT } from './game.js';

export const W = 1280;
export const H = 720;
const TILE = 110;
const X0 = (W - GRID * TILE) / 2;
const FLOOR_Y = 330;
const QUEUE_Y = 455;
const SLOT = 54;
const SLOT_GAP = 60;
const FONT = '"Noto Sans TC", "Microsoft JhengHei", "Segoe UI Emoji", sans-serif';

const cellX = (x) => X0 + x * TILE + TILE / 2;

function txt(text, size, fill = 0xffffff, extra = {}) {
  const t = new Text({ text, style: { fontFamily: FONT, fontSize: size, fill, fontWeight: 'bold', align: 'center', ...extra } });
  t.anchor.set(0.5);
  return t;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class View {
  constructor(game) {
    this.game = game;
    this.app = new Application();
    this.enemySprites = new Map();
    this.selectedSlot = -1;
    this.handlers = {};
  }

  async init(parent) {
    await this.app.init({ width: W, height: H, background: 0x14161f, antialias: true });
    parent.appendChild(this.app.canvas);
    this.stage = this.app.stage;

    this.world = new Container();
    this.stage.addChild(this.world);
    this.buildBackground();
    this.chars = new Container();
    this.world.addChild(this.chars);
    this.fx = new Container();
    this.world.addChild(this.fx);

    this.buildPlayer();
    this.buildHud();
    this.buildQueue();
    this.buildReels();
    this.buildButtons();
    this.buildLegend();
    this.buildOverlay();
    this.sync();
  }

  tween(dur, fn) {
    return new Promise((res) => {
      let t = 0;
      const f = (ticker) => {
        t += ticker.deltaMS;
        const k = Math.min(1, t / dur);
        fn(k);
        if (k >= 1) { this.app.ticker.remove(f); res(); }
      };
      this.app.ticker.add(f);
    });
  }

  // ---------- 建構 ----------
  buildBackground() {
    const g = new Graphics();
    // 天空漸層（以條紋模擬）
    for (let i = 0; i < 12; i++) {
      g.rect(0, i * 30, W, 30).fill({ color: 0x1b1f2e + i * 0x010102 });
    }
    // 深淵
    g.rect(0, FLOOR_Y + 70, W, 60).fill({ color: 0x0b0c12 });
    // 懸崖警告格
    g.rect(X0 - TILE, FLOOR_Y, TILE, 70).fill({ color: 0x3a0f14, alpha: 0.6 });
    g.rect(X0 + GRID * TILE, FLOOR_Y, TILE, 70).fill({ color: 0x3a0f14, alpha: 0.6 });
    // 橋
    for (let x = 0; x < GRID; x++) {
      g.roundRect(X0 + x * TILE + 4, FLOOR_Y, TILE - 8, 40, 6).fill({ color: x % 2 ? 0x8a5a32 : 0x9b6a3c });
      g.rect(X0 + x * TILE + 4, FLOOR_Y + 40, TILE - 8, 10).fill({ color: 0x5c3a1e });
    }
    g.rect(X0, FLOOR_Y - 4, GRID * TILE, 4).fill({ color: 0x5c3a1e });
    this.world.addChild(g);
    const l = txt('懸崖', 18, 0xff6b6b); l.position.set(X0 - TILE / 2, FLOOR_Y + 30);
    const r = txt('懸崖', 18, 0xff6b6b); r.position.set(X0 + GRID * TILE + TILE / 2, FLOOR_Y + 30);
    this.world.addChild(l, r);
    for (let x = 0; x < GRID; x++) {
      const n = txt(String(x + 1), 14, 0x3b2512); n.position.set(cellX(x), FLOOR_Y + 22);
      this.world.addChild(n);
    }
  }

  makeCharacter(color, icon) {
    const c = new Container();
    const body = new Container();
    const g = new Graphics();
    g.ellipse(0, 0, 34, 8).fill({ color: 0x000000, alpha: 0.35 });
    g.roundRect(-28, -88, 56, 84, 14).fill({ color });
    g.roundRect(-28, -88, 56, 84, 14).stroke({ width: 3, color: 0x000000, alpha: 0.4 });
    body.addChild(g);
    const face = txt(icon, 38); face.position.set(0, -50);
    body.addChild(face);
    // 朝向箭頭
    const arrow = new Graphics();
    arrow.poly([30, -54, 46, -46, 30, -38]).fill({ color: 0xffffff });
    body.addChild(arrow);
    c.addChild(body);
    c.body = body;
    return c;
  }

  buildPlayer() {
    this.playerSprite = this.makeCharacter(0xecf0f1, '🐰');
    const p = this.game.player;
    this.playerSprite.position.set(cellX(p.x), FLOOR_Y);
    this.chars.addChild(this.playerSprite);
  }

  buildHud() {
    const title = txt('ONE SPIN TOO MANY', 34, 0xffd166);
    title.anchor.set(0, 0.5); title.position.set(30, 36);
    const sub = txt('原型 v0.1：轉越多，招式越多，也越容易失控', 16, 0x9aa0b4, { fontWeight: 'normal' });
    sub.anchor.set(0, 0.5); sub.position.set(32, 68);
    this.hudRight = txt('', 20, 0xffffff, { align: 'right' });
    this.hudRight.anchor.set(1, 0.5); this.hudRight.position.set(W - 30, 36);
    this.hpBar = new Graphics();
    this.hpBar.position.set(W - 30, 66);
    this.spinInfo = txt('', 20, 0xff9f1c);
    this.spinInfo.position.set(W / 2, 120);
    this.stage.addChild(title, sub, this.hudRight, this.hpBar, this.spinInfo);
  }

  buildQueue() {
    const label = txt('指令佇列（點兩格交換順序；EXECUTE 後不能中斷）', 16, 0x9aa0b4, { fontWeight: 'normal' });
    label.anchor.set(0, 0.5); label.position.set(40, QUEUE_Y - 16);
    this.queueBox = new Container();
    this.queueBox.position.set(40, QUEUE_Y);
    this.stage.addChild(label, this.queueBox);
  }

  buildReels() {
    this.reels = [];
    const bx = 40, by = 560;
    const frame = new Graphics();
    frame.roundRect(bx - 10, by - 10, REEL_COUNT * 110 + 10, 120, 14).fill({ color: 0x2b2f42 }).stroke({ width: 3, color: 0xffd166 });
    this.stage.addChild(frame);
    for (let i = 0; i < REEL_COUNT; i++) {
      const c = new Container();
      c.position.set(bx + i * 110, by);
      const g = new Graphics();
      g.roundRect(0, 0, 100, 100, 10).fill({ color: 0xf4ecd8 });
      const icon = txt('❔', 48); icon.position.set(50, 44);
      const name = txt('', 14, 0x333333); name.position.set(50, 86);
      c.addChild(g, icon, name);
      c.icon = icon; c.label = name;
      this.stage.addChild(c);
      this.reels.push(c);
    }
  }

  makeButton(label, color, x, y, w, h, onTap) {
    const b = new Container();
    const g = new Graphics();
    g.roundRect(0, 0, w, h, 14).fill({ color }).stroke({ width: 3, color: 0x000000, alpha: 0.4 });
    const t = txt(label, 26, 0x14161f); t.position.set(w / 2, h / 2);
    b.addChild(g, t);
    b.position.set(x, y);
    b.eventMode = 'static';
    b.cursor = 'pointer';
    b.on('pointertap', () => { if (b.enabled !== false) onTap(); });
    b.label = t;
    this.stage.addChild(b);
    return b;
  }

  buildButtons() {
    this.spinBtn = this.makeButton('SPIN 🎰', 0xffd166, 400, 556, 200, 56, () => this.handlers.spin?.());
    this.execBtn = this.makeButton('EXECUTE ⚡', 0xff6b6b, 400, 624, 200, 56, () => this.handlers.execute?.());
    const keys = txt('空白鍵 SPIN｜Enter EXECUTE｜R 重來', 14, 0x6c7088, { fontWeight: 'normal' });
    keys.position.set(500, 700);
    this.stage.addChild(keys);
  }

  buildLegend() {
    const c = new Container();
    c.position.set(640, 548);
    const g = new Graphics();
    g.roundRect(0, 0, 610, 150, 12).fill({ color: 0x1f2333 });
    c.addChild(g);
    Object.entries(CMDS).forEach(([, cmd], i) => {
      const col = i % 2, row = Math.floor(i / 2);
      const t = new Text({ text: `${cmd.icon} ${cmd.name}：${cmd.desc}`, style: { fontFamily: FONT, fontSize: 16, fill: 0xd6d9e6 } });
      t.position.set(16 + col * 300, 14 + row * 30);
      c.addChild(t);
    });
    const e = new Text({
      text: '第 2 次 SPIN 起，每轉一次敵人就行動一次。清空一波回復 1 HP。',
      style: { fontFamily: FONT, fontSize: 15, fill: 0xff9f1c },
    });
    e.position.set(16, 112);
    c.addChild(e);
    this.stage.addChild(c);
  }

  buildOverlay() {
    this.overlay = new Container();
    const g = new Graphics();
    g.rect(0, 0, W, H).fill({ color: 0x000000, alpha: 0.75 });
    g.eventMode = 'static';
    this.overlay.addChild(g);
    this.overTitle = txt('TOO MUCH!', 72, 0xff6b6b); this.overTitle.position.set(W / 2, 220);
    this.overText = txt('', 24, 0xffffff, { fontWeight: 'normal', lineHeight: 40 }); this.overText.position.set(W / 2, 360);
    this.overlay.addChild(this.overTitle, this.overText);
    this.stage.addChild(this.overlay);
    this.restartBtn = this.makeButton('再來一次', 0xffd166, W / 2 - 110, 480, 220, 60, () => this.handlers.restart?.());
    this.overlay.addChild(this.restartBtn);
    this.overlay.visible = false;
  }

  // ---------- 同步狀態 ----------
  makeEnemySprite(e) {
    const t = ENEMY_TYPES[e.type];
    const s = this.makeCharacter(t.color, t.icon);
    s.hpPips = new Graphics();
    s.hpPips.position.set(0, 18);
    s.intent = txt('', 22, 0xffffff);
    s.intent.position.set(0, -112);
    s.addChild(s.hpPips, s.intent);
    s.position.set(cellX(e.x), FLOOR_Y);
    this.chars.addChild(s);
    this.enemySprites.set(e.id, s);
    return s;
  }

  sync() {
    const g = this.game;
    const p = g.player;
    this.playerSprite.position.set(cellX(p.x), FLOOR_Y);
    this.playerSprite.body.scale.x = p.dir;
    this.playerSprite.alpha = 1;

    const alive = new Set(g.enemies.map((e) => e.id));
    for (const [id, s] of this.enemySprites) {
      if (!alive.has(id)) { s.destroy({ children: true }); this.enemySprites.delete(id); }
    }
    for (const e of g.enemies) {
      const s = this.enemySprites.get(e.id) || this.makeEnemySprite(e);
      s.position.set(cellX(e.x), FLOOR_Y);
      s.alpha = 1;
      s.body.scale.x = e.dir || -1;
      s.hpPips.clear();
      const total = e.maxHp * 14;
      for (let i = 0; i < e.maxHp; i++) {
        s.hpPips.rect(-total / 2 + i * 14, 0, 11, 8).fill({ color: i < e.hp ? 0x2ecc71 : 0x444444 });
      }
      const it = g.intentOf(e);
      s.intent.text = it.kind === 'attack' ? `⚔️${it.dmg}` : it.kind === 'wait' ? '💤' : it.dir > 0 ? '→' : '←';
      s.intent.style.fill = it.kind === 'attack' ? 0xff6b6b : 0xcccccc;
    }

    this.hudRight.text = `第 ${g.wave} 波   擊殺 ${g.stats.kills}   多餘招式 ${g.stats.wasted}   OVERKILL ${g.stats.overkill}`;
    this.hpBar.clear();
    for (let i = 0; i < p.maxHp; i++) {
      this.hpBar.roundRect(-(p.maxHp - i) * 30, -8, 24, 16, 4).fill({ color: i < p.hp ? 0xff4d6d : 0x3a3d4d });
    }
    this.spinInfo.text = g.spins === 0 ? '先 SPIN 取得指令'
      : `已轉 ${g.spins} 次・佇列 ${g.queue.length} 招${g.spins >= 3 ? '　⚠️ TOO MUCH?' : ''}`;
    this.renderQueue();
  }

  renderQueue() {
    const q = this.game.queue;
    this.queueBox.removeChildren().forEach((c) => c.destroy({ children: true }));
    const maxShow = Math.floor((W - 80) / SLOT_GAP);
    q.slice(0, maxShow).forEach((cmd, i) => {
      const c = new Container();
      c.position.set(i * SLOT_GAP, 0);
      const g = new Graphics();
      const sel = i === this.selectedSlot;
      g.roundRect(0, 0, SLOT, SLOT, 8).fill({ color: sel ? 0xffd166 : 0x2b2f42 }).stroke({ width: 2, color: i % 3 === 0 && i > 0 ? 0xff9f1c : 0x4a4f66 });
      const icon = txt(CMDS[cmd].icon, 28); icon.position.set(SLOT / 2, SLOT / 2 - 4);
      const n = txt(String(i + 1), 11, sel ? 0x14161f : 0x8a8fa8); n.position.set(SLOT / 2, SLOT - 8);
      c.addChild(g, icon, n);
      c.eventMode = 'static';
      c.cursor = 'pointer';
      c.on('pointertap', () => this.handlers.slot?.(i));
      this.queueBox.addChild(c);
    });
    if (q.length > maxShow) {
      const more = txt(`+${q.length - maxShow}`, 20, 0xff9f1c);
      more.position.set(maxShow * SLOT_GAP + 20, SLOT / 2);
      this.queueBox.addChild(more);
    }
  }

  setButtons(spin, exec) {
    this.spinBtn.enabled = spin; this.spinBtn.alpha = spin ? 1 : 0.35;
    this.execBtn.enabled = exec; this.execBtn.alpha = exec ? 1 : 0.35;
  }

  showGameOver() {
    const g = this.game;
    this.overText.text = `${g.overReason}\n撐到第 ${g.wave} 波・擊殺 ${g.stats.kills}・多餘招式 ${g.stats.wasted}\n最長佇列 ${g.stats.maxQueue} 招・OVERKILL 溢出傷害 ${g.stats.overkill}`;
    this.overlay.visible = true;
    this.stage.addChild(this.overlay);
  }

  hideGameOver() { this.overlay.visible = false; }

  // ---------- 動畫 ----------
  async spinReels(symbols) {
    const keys = Object.keys(CMDS);
    await Promise.all(this.reels.map(async (r, i) => {
      const end = 350 + i * 220;
      let t = 0;
      while (t < end) {
        const k = keys[Math.floor(Math.random() * keys.length)];
        r.icon.text = CMDS[k].icon;
        r.label.text = '';
        r.icon.y = 34;
        await this.tween(50, (u) => { r.icon.y = 34 + u * 10; });
        t += 50;
      }
      r.icon.text = CMDS[symbols[i]].icon;
      r.label.text = CMDS[symbols[i]].name;
      await this.tween(120, (u) => { r.icon.y = 54 - u * 10; r.scale.set(1 + Math.sin(u * Math.PI) * 0.08); });
    }));
  }

  floatText(msg, x, y, color = 0xffffff, size = 26) {
    const t = txt(msg, size, color, { stroke: { color: 0x000000, width: 4 } });
    t.position.set(x, y);
    this.fx.addChild(t);
    this.tween(900, (k) => { t.y = y - k * 50; t.alpha = 1 - k * k; }).then(() => t.destroy());
  }

  async shake(amount = 8, dur = 200) {
    await this.tween(dur, (k) => {
      const a = amount * (1 - k);
      this.world.position.set((Math.random() - 0.5) * a, (Math.random() - 0.5) * a);
    });
    this.world.position.set(0, 0);
  }

  async flashCells(cells, color = 0xffffff) {
    const g = new Graphics();
    for (const c of cells) g.roundRect(X0 + c * TILE + 6, FLOOR_Y - 100, TILE - 12, 100, 10).fill({ color, alpha: 0.5 });
    this.fx.addChild(g);
    await this.tween(160, (k) => { g.alpha = 1 - k; });
    g.destroy();
  }

  async hitFlash(sprite) {
    const x = sprite.x;
    await this.tween(180, (k) => {
      sprite.x = x + Math.sin(k * Math.PI * 6) * 6 * (1 - k);
      sprite.body.alpha = k < 0.5 ? 0.4 : 1;
    });
    sprite.x = x; sprite.body.alpha = 1;
  }

  async moveSprite(sprite, toX, dur = 160, hop = 14) {
    const fromX = sprite.x;
    await this.tween(dur, (k) => {
      sprite.x = fromX + (toX - fromX) * k;
      sprite.y = FLOOR_Y - Math.sin(k * Math.PI) * hop;
    });
    sprite.y = FLOOR_Y;
  }

  async fall(sprite) {
    const y0 = sprite.y;
    await this.tween(500, (k) => {
      sprite.y = y0 + k * k * 300;
      sprite.rotation = k * 1.5;
      sprite.alpha = 1 - k;
    });
    sprite.rotation = 0;
  }

  async lunge(sprite, dir, dist = 20) {
    const x = sprite.x;
    await this.tween(120, (k) => { sprite.x = x + Math.sin(k * Math.PI) * dist * dir; });
    sprite.x = x;
  }

  async play(events) {
    const ps = this.playerSprite;
    for (const ev of events) {
      const es = ev.id ? this.enemySprites.get(ev.id) : null;
      switch (ev.t) {
        case 'cmd':
          this.floatText(CMDS[ev.cmd].icon, ps.x, FLOOR_Y - 120, 0xffffff, 30);
          break;
        case 'pmove': await this.moveSprite(ps, cellX(ev.to)); break;
        case 'pturn':
          await this.tween(120, (k) => { ps.body.scale.x = -ev.dir + 2 * ev.dir * k; });
          ps.body.scale.x = ev.dir;
          break;
        case 'pfall':
          await this.moveSprite(ps, cellX(ev.to), 160, 20);
          this.floatText('TOO MUCH!', ps.x, FLOOR_Y - 140, 0xff6b6b, 40);
          await this.fall(ps);
          break;
        case 'attack':
          this.lunge(ps, this.game.player.dir);
          await this.flashCells(ev.cells);
          break;
        case 'bump':
          if (es) await this.lunge(ps, this.game.player.dir, 30);
          break;
        case 'hit':
          if (es) {
            this.floatText(`-${ev.dmg}`, es.x, FLOOR_Y - 110, 0xff4d6d);
            await this.hitFlash(es);
          }
          break;
        case 'die':
          if (es) await this.tween(200, (k) => { es.alpha = 1 - k; es.scale.set(1 + k * 0.3); });
          break;
        case 'knock': if (es) await this.moveSprite(es, cellX(ev.to), 140, 30); break;
        case 'efall': if (es) await this.fall(es); break;
        case 'emove': if (es) await this.moveSprite(es, cellX(ev.to), 140, 10); break;
        case 'eattack':
          if (es) {
            await this.lunge(es, Math.sign(ps.x - es.x), ev.ranged ? 6 : 26);
            if (ev.ranged) await this.arrow(es.x, ps.x);
            this.floatText(`-${ev.dmg}`, ps.x, FLOOR_Y - 110, 0xff4d6d);
            this.shake(10);
            await this.hitFlash(ps);
          }
          break;
        case 'pdie':
          await this.tween(400, (k) => { ps.alpha = 1 - k * 0.7; ps.rotation = k * -1.4 * this.game.player.dir; });
          ps.rotation = 0;
          break;
        case 'spawn': {
          const e = this.game.enemies.find((o) => o.id === ev.id);
          if (e && !this.enemySprites.has(e.id)) {
            const s = this.makeEnemySprite(e);
            s.alpha = 0;
            this.tween(250, (k) => { s.alpha = k; s.y = FLOOR_Y - (1 - k) * 60; });
          }
          break;
        }
        case 'waveclear':
          await this.banner(`第 ${ev.wave} 波 清除！ HP +1`);
          break;
        case 'text': {
          let x = ps.x;
          if (ev.target === 'center') x = W / 2;
          if (ev.target === 'enemy' && es) x = es.x;
          this.floatText(ev.msg, x, ev.target === 'center' ? 170 : FLOOR_Y - 150, ev.color);
          await sleep(120);
          break;
        }
      }
    }
    await sleep(250);
  }

  async arrow(fromX, toX) {
    const g = new Graphics();
    g.rect(-14, -2, 28, 4).fill({ color: 0xffffff });
    g.position.set(fromX, FLOOR_Y - 50);
    this.fx.addChild(g);
    await this.tween(160, (k) => { g.x = fromX + (toX - fromX) * k; });
    g.destroy();
  }

  async banner(msg) {
    const t = txt(msg, 48, 0xffd166, { stroke: { color: 0x000000, width: 6 } });
    t.position.set(W / 2, 200);
    this.fx.addChild(t);
    await this.tween(250, (k) => t.scale.set(0.5 + k * 0.5));
    await sleep(600);
    await this.tween(250, (k) => { t.alpha = 1 - k; });
    t.destroy();
  }
}
