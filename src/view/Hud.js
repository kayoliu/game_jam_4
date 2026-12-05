// 上方 HUD、場景裡的訊息列、老闆期待值、壓力瓶
import { Container, Graphics, Sprite } from 'pixi.js';
import { W, LAYOUT, DAYS, BAL } from '../config.js';
import { iconTex } from '../pixel.js';
import { txt } from '../ui.js';

const ST = LAYOUT.sceneTop;

export class Hud extends Container {
  constructor(app) {
    super();
    this.time = 0;

    // 左上：考績、薪水
    const heart = new Sprite(iconTex('heart'));
    heart.position.set(46, 18);
    heart.width = heart.height = 30;
    const coin = new Sprite(iconTex('coin'));
    coin.position.set(46, 62);
    coin.width = coin.height = 30;
    this.hp = txt('30', 26, 0xf0e6dc, { num: true });
    this.hp.position.set(92, 20);
    this.gold = txt('0', 26, 0xf0e6dc, { num: true });
    this.gold.position.set(92, 64);
    this.relics = new Container();
    this.relics.position.set(260, 24);
    this.addChild(heart, coin, this.hp, this.gold, this.relics);

    // 中間：週一～週五進度、天數
    this.track = new Container();
    this.track.position.set(W / 2, 14);
    this.dayT = txt('第 1/5 天', 30, 0xeadccb, { anchor: [0.5, 0] });
    this.dayT.position.set(W / 2, 56);
    this.addChild(this.track, this.dayT);

    // 右上：統計
    this.stats = {};
    ['天', '時間', '回合', '連擊', '完成數'].forEach((k, i) => {
      const l = txt(k, 17, 0xb8a8b8, { anchor: [1, 0] });
      l.position.set(1196, 8 + i * 19);
      const v = txt('0', 12, 0xeadccb, { num: true });
      v.position.set(1208, 11 + i * 19);
      this.stats[k] = v;
      this.addChild(l, v);
    });

    // 場景上方的訊息列
    this.logBg = new Graphics();
    this.log = txt('', 18, 0xeadccb, { anchor: 0.5 });
    this.log.position.set(W / 2, ST + 30);
    this.addChild(this.logBg, this.log);

    // 老闆期待值
    const el = txt('老闆期待值', 15, 0xd8c0d8);
    el.position.set(150, ST + 12);
    this.exp = txt('0', 12, 0xeadccb, { num: true });
    this.exp.position.set(240, ST + 15);
    this.expBar = new Graphics();
    this.expBar.position.set(150, ST + 36);
    this.addChild(el, this.exp, this.expBar);

    // 壓力瓶
    this.bottle = new Container();
    this.bottle.position.set(30, ST + 268);
    const bl = txt('壓力', 15, 0xd8c0d8, { anchor: [0.5, 0] });
    bl.position.set(31, 0);
    this.liq = new Graphics();
    const glass = new Graphics();
    glass.rect(18, 24, 26, 20).fill(0x6a4a3a).stroke({ width: 4, color: 0xb8b0c8 });
    glass.roundRect(0, 42, 62, 132, 12).stroke({ width: 4, color: 0xb8b0c8 });
    glass.rect(9, 52, 6, 60).fill({ color: 0xffffff, alpha: 0.2 });
    const back = new Graphics().roundRect(0, 42, 62, 132, 12).fill({ color: 0x1a1220, alpha: 0.7 });
    this.stv = txt('0', 12, 0xeadccb, { num: true, anchor: [0.5, 0] });
    this.stv.position.set(31, 184);
    this.bottle.addChild(bl, back, this.liq, glass, this.stv);
    this.bottle.eventMode = 'static';
    this.addChild(this.bottle);

    app.ticker.add((tk) => {
      this.time += tk.deltaMS;
      if (this.danger) this.liq.alpha = 0.7 + 0.3 * Math.sin(this.time / 90);
      else this.liq.alpha = 1;
    });
  }

  setLog(text) {
    this.log.text = text;
    const w = Math.min(780, this.log.width + 40);
    this.logBg.clear().roundRect(W / 2 - w / 2, ST + 12, w, 36, 6).fill({ color: 0x0a060c, alpha: 0.85 }).stroke({ width: 2, color: 0x3a2440 });
  }

  update(S) {
    this.hp.text = Math.max(0, S.hp);
    this.gold.text = S.gold;
    this.dayT.text = `第 ${S.day}/5 天`;

    this.track.removeChildren().forEach((c) => c.destroy());
    const parts = [];
    for (let d = 1; d <= 5; d++) {
      const label = d === 5 ? '大老闆' : '週' + DAYS[d - 1];
      const col = d === 5 ? 0xe0503a : d < S.day ? 0x4a3a50 : d === S.day ? 0xffffff : 0x8a7a90;
      parts.push({ t: txt(label, 15, col, { anchor: [0, 0.5] }), cur: d === S.day });
      if (d < 5) parts.push({ t: txt('···', 15, 0x5a4a60, { anchor: [0, 0.5] }) });
    }
    const total = parts.reduce((s, p) => s + p.t.width + 10, -10);
    let x = -total / 2;
    for (const p of parts) {
      p.t.position.set(x, 16);
      this.track.addChild(p.t);
      if (p.cur) this.track.addChild(new Graphics().rect(x - 6, 1, p.t.width + 12, 30).stroke({ width: 2, color: 0xe8d8c8 }));
      x += p.t.width + 10;
    }

    this.stats['天'].text = S.day;
    this.stats['時間'].text = String(S.hour).padStart(2, '0') + ':00';
    this.stats['回合'].text = S.turns;
    this.stats['連擊'].text = S.combo;
    this.stats['完成數'].text = S.doneAll;

    this.exp.text = S.E;
    this.expBar.clear().rect(0, 0, 180, 12).fill(0x140a18).stroke({ width: 2, color: 0x000000 });
    this.expBar.rect(0, 0, Math.min(180, S.E * 12.6), 12).fill(S.E >= BAL.extraTaskAtExp ? 0xe0402a : 0xc87a3a);

    const pct = Math.min(100, S.stress) / 100;
    const col = S.stress >= 85 ? 0xe0562e : S.stress >= BAL.rageAt ? 0xf0c050 : 0x6ac04a;
    this.danger = S.stress >= 85;
    const lh = 124 * pct;
    this.liq.clear();
    if (lh > 0) this.liq.roundRect(4, 170 - lh, 54, lh, 8).fill(col);
    this.stv.text = S.stress;

    this.relics.removeChildren().forEach((c) => c.destroy());
    [['code', S.reels - BAL.startReels], ['phones', S.phones], ['gym', S.gym]]
      .filter(([, n]) => n > 0)
      .forEach(([k, n], i) => {
        const c = new Container();
        c.x = i * 56;
        c.addChild(new Graphics().roundRect(0, 0, 46, 46, 6).fill(0x140d18).stroke({ width: 2, color: 0x3a2a40 }));
        const s = new Sprite(iconTex(k));
        s.position.set(5, 5);
        s.width = s.height = 36;
        const t = txt(n, 9, 0xf0c060, { num: true });
        t.position.set(38, 38);
        c.addChild(s, t);
        this.relics.addChild(c);
      });
  }
}
