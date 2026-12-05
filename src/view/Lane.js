// 中間的格子路線：玩家、老闆、工作小怪與頭上的卡片
import { Container, Graphics, Sprite } from 'pixi.js';
import { TILES, TILE_W, TILE_X0, TILE_GAP, TX, LAYOUT, INTENTS } from '../config.js';
import { iconTex, spriteTex } from '../pixel.js';
import { txt, tween, sleep } from '../ui.js';

const GY = LAYOUT.groundY;
const ORANGE = 0xc8582a;
const RED = 0xe83a2a;

/** 頭上的卡片。原點在卡片下方箭頭的尖端 */
export class Card extends Container {
  constructor(w = 96, boss = false) {
    super();
    this.cw = w;
    this.boss = boss;
    this.bh = boss ? 82 : 88;
    this.glow = new Graphics();
    this.bg = new Graphics();
    this.num = txt('', 22, 0xf4eadc, { num: true, anchor: [1, 0.5] });
    this.icon = new Sprite();
    this.icon.width = this.icon.height = 30;
    this.label = txt('', boss ? 16 : 13, boss ? 0xf4d8c8 : 0xcbbcc8, { anchor: [0.5, 0] });
    this.pips = new Graphics();
    this.badge = new Container();
    this.addChild(this.glow, this.bg, this.num, this.icon, this.label, this.pips, this.badge);
    this.urgent = false;
  }

  set({ num = '', icon, label = '', pips = 0, urgent = false, more = 0 }) {
    const w = this.cw, bh = this.bh, y0 = -12 - bh;
    const border = urgent ? RED : ORANGE;
    this.urgent = urgent;
    this.glow.clear().roundRect(-w / 2 - 8, y0 - 8, w + 16, bh + 16, 12).fill({ color: RED, alpha: 0.35 });
    this.glow.visible = urgent;
    this.bg.clear();
    this.bg.roundRect(-w / 2 - 3, y0 - 3, w + 6, bh + 6, 9).fill(0x000000);
    this.bg.roundRect(-w / 2, y0, w, bh, 7).fill(this.boss ? 0x2a1418 : 0x1b1d24).stroke({ width: 4, color: border });
    this.bg.poly([-9, -12, 9, -12, 0, -1]).fill(border);
    this.num.text = String(num);
    this.num.visible = num !== '';
    this.num.position.set(-2, y0 + 25);
    this.icon.texture = iconTex(icon);
    this.icon.position.set(this.num.visible ? 4 : -15, y0 + 10);
    this.label.text = label;
    this.label.position.set(0, y0 + 44);
    this.label.scale.set(1);
    const lw = this.label.width;
    if (lw > w - 10) this.label.scale.set((w - 10) / lw);
    this.pips.clear();
    const pw = pips * 11 - 3;
    for (let i = 0; i < pips; i++) this.pips.rect(-pw / 2 + i * 11, y0 + 72, 8, 6).fill(urgent ? 0xff5a3a : 0xd8b060);
    this.badge.removeChildren().forEach((c) => c.destroy());
    if (more > 0) {
      const b = new Graphics().roundRect(w / 2 - 22, y0 - 14, 40, 24, 12).fill(RED).stroke({ width: 2, color: 0x000000 });
      const t = txt('+' + more, 10, 0xffffff, { num: true, anchor: 0.5 });
      t.position.set(w / 2 - 2, y0 - 2);
      this.badge.addChild(b, t);
    }
  }
}

/** 一份工作 = 一隻小怪 + 頭上卡片 */
class TaskUnit extends Container {
  constructor(task) {
    super();
    this.spr = new Sprite(spriteTex(task.type));
    this.spr.anchor.set(0.5, 1);
    this.spr.width = 72;
    this.spr.height = 54;
    this.card = new Card();
    this.addChild(this.spr, this.card);
  }

  update(t, idx, count) {
    this.card.visible = idx < 3;
    this.card.y = -62 - idx * 104;
    this.card.set({
      num: t.need - t.done,
      icon: t.type,
      label: (t.rush ? '急！' : '') + t.name,
      pips: Math.max(0, t.p),
      urgent: t.p <= 2,
      more: idx === 2 && count > 3 ? count - 3 : 0,
    });
  }
}

export class Lane extends Container {
  constructor(app) {
    super();
    this.app = app;
    this.units = new Map();
    this.time = 0;

    this.tiles = [];
    for (let i = 0; i < TILES; i++) {
      const g = new Graphics();
      g.x = TILE_X0 + i * (TILE_W + TILE_GAP);
      g.y = GY;
      this.tiles.push(g);
      this.addChild(g);
    }

    this.player = new Sprite(spriteTex('player'));
    this.player.anchor.set(0.5, 1);
    this.player.width = 84;
    this.player.height = 105;
    this.player.position.set(TX(0), GY);
    this.addChild(this.player);

    this.boss = new Container();
    this.boss.position.set(TX(7), GY);
    this.bossSpr = new Sprite(spriteTex('boss'));
    this.bossSpr.anchor.set(0.5, 1);
    this.bossCard = new Card(112, true);
    this.boss.addChild(this.bossSpr, this.bossCard);
    this.addChild(this.boss);

    this.unitLayer = new Container();
    this.unitLayer.sortableChildren = true;
    this.addChild(this.unitLayer);

    // 老闆的對話框
    this.bubble = new Container();
    this.bubbleBg = new Graphics();
    this.bubbleTxt = txt('', 17, 0x1e0e14, { anchor: 0.5 });
    this.bubble.addChild(this.bubbleBg, this.bubbleTxt);
    this.bubble.alpha = 0;
    this.addChild(this.bubble);
    this.setBoss(false);

    this.drawTiles(new Set());
    app.ticker.add((tk) => this.tick(tk.deltaMS));
  }

  tick(ms) {
    this.time += ms;
    const a = 0.2 + 0.25 * (0.5 + 0.5 * Math.sin(this.time / 160));
    for (const u of this.units.values()) if (u.card.urgent) u.card.glow.alpha = a;
  }

  drawTiles(occupied) {
    this.tiles.forEach((g, i) => {
      const pl = i === 0;
      const on = i === 7 || occupied.has(i);
      const [face, top, shadow] = pl ? [0x3a5a8a, 0x6a9ad0, 0x0a1a30] : on ? [0xa8401c, 0xe8763a, 0x3a1006] : [0x2c2a30, 0x44424a, 0x111111];
      g.clear();
      g.rect(0, 5, TILE_W, 25).fill(shadow);
      g.rect(0, 0, TILE_W, 22).fill(face);
      g.rect(0, 0, TILE_W, 5).fill(top);
      g.rect(0, 19, TILE_W, 3).fill({ color: 0x000000, alpha: 0.3 });
    });
  }

  setBoss(big) {
    this.bossSpr.texture = spriteTex(big ? 'big' : 'boss');
    this.bossSpr.width = big ? 150 : 126;
    this.bossSpr.height = big ? 174 : 139;
    this.bossCard.y = -this.bossSpr.height - 10;
    this.bubble.position.set(TX(7) - 70, GY - this.bossSpr.height - 130);
  }

  setIntent([type, v]) {
    const m = INTENTS[type];
    const num = type === 'assign' ? `×${v}` : type === 'rush' ? '!' : type === 'meeting' ? `+${v}` : '';
    this.bossCard.set({ num, icon: m.icon, label: m.label });
  }

  /** 讓畫面上的小怪對齊目前的工作列表 */
  sync(tasks) {
    const groups = {};
    for (const t of tasks) (groups[t.p] ||= []).push(t);
    const alive = new Set();
    for (const [p, ts] of Object.entries(groups)) {
      ts.sort((a, b) => a.id - b.id);
      ts.forEach((t, i) => {
        alive.add(t.id);
        let u = this.units.get(t.id);
        if (!u) {
          u = new TaskUnit(t);
          u.position.set(TX(Math.min(7, +p + 1)), GY);
          u.alpha = 0;
          this.unitLayer.addChild(u);
          this.units.set(t.id, u);
        }
        u.zIndex = 10 + i;
        u.targetX = TX(Math.max(0, +p)) + (ts.length > 1 ? ((i % 3) - 1) * 20 : 0);
        tween(this.app, u, { x: u.targetX, alpha: 1 }, 450);
        u.update(t, i, ts.length);
      });
    }
    for (const [id, u] of this.units) {
      if (alive.has(id)) continue;
      this.units.delete(id);
      tween(this.app, u, { alpha: 0 }, 400).then(() => u.destroy({ children: true }));
    }
    this.drawTiles(new Set(tasks.map((t) => t.p)));
  }

  xOf(task) {
    const u = this.units.get(task.id);
    return u ? u.targetX ?? u.x : TX(task.p);
  }

  async hit(task) {
    const u = this.units.get(task.id);
    if (!u) return;
    const s = u.spr;
    for (const [dx, a] of [[8, 0.3], [-6, 1], [3, 0.5], [0, 1]]) {
      s.x = dx;
      s.alpha = a;
      await sleep(45);
      if (s.destroyed) return;
    }
  }

  async playerHurt() {
    const p = this.player;
    p.tint = 0xff6a5a;
    for (const dx of [-10, 8, -5, 0]) {
      p.x = TX(0) + dx;
      await sleep(55);
    }
    p.tint = 0xffffff;
  }

  async bossAct() {
    await tween(this.app, this.bossSpr.scale, { x: this.bossSpr.scale.x * 1.1, y: this.bossSpr.scale.y * 1.1 }, 120);
    await tween(this.app, this.bossSpr.scale, { x: this.bossSpr.scale.x / 1.1, y: this.bossSpr.scale.y / 1.1 }, 160);
  }

  say(text) {
    this.bubbleTxt.text = text;
    const w = this.bubbleTxt.width + 26, h = 36;
    this.bubbleBg.clear();
    this.bubbleBg.roundRect(-w / 2, -h / 2 + 3, w, h, 8).fill(0x000000);
    this.bubbleBg.roundRect(-w / 2, -h / 2, w, h, 8).fill(0xf2e6d8);
    this.bubbleBg.poly([w / 2 - 34, h / 2 - 1, w / 2 - 14, h / 2 - 1, w / 2 - 8, h / 2 + 12]).fill(0xf2e6d8);
    this.bubble.alpha = 1;
    clearTimeout(this._say);
    this._say = setTimeout(() => tween(this.app, this.bubble, { alpha: 0 }, 200), 1500);
  }

  clearAll() {
    for (const u of this.units.values()) u.destroy({ children: true });
    this.units.clear();
  }
}
