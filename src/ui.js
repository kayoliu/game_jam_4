// 共用的小工具：文字、按鈕、補間動畫
import { Container, Graphics, Text } from 'pixi.js';
import { FONT_ZH, FONT_NUM } from './config.js';

/** 建立文字。opt: { num, anchor, wrap, align, stroke, lh } */
export function txt(text, size = 18, fill = 0xeadccb, opt = {}) {
  const style = {
    fontFamily: opt.num ? FONT_NUM : FONT_ZH,
    fontSize: size,
    fill,
    align: opt.align || 'left',
  };
  if (opt.wrap) {
    style.wordWrap = true;
    style.wordWrapWidth = opt.wrap;
    style.breakWords = true;
  }
  if (opt.lh) style.lineHeight = opt.lh;
  if (opt.stroke) style.stroke = { color: 0x000000, width: opt.stroke, join: 'round' };
  const t = new Text({ text: String(text), style });
  t.resolution = 2;
  if (opt.anchor != null) {
    const a = [].concat(opt.anchor);
    t.anchor.set(a[0], a[1] ?? a[0]);
  }
  return t;
}

const ease = {
  out: (p) => 1 - (1 - p) ** 3,
  in: (p) => p * p,
  linear: (p) => p,
};

/** 補間：tween(app, sprite, { x: 100, alpha: 0 }, 300) → Promise */
export function tween(app, obj, to, ms = 300, kind = 'out') {
  return new Promise((resolve) => {
    const from = {};
    for (const k in to) from[k] = obj[k];
    let t = 0;
    const fn = (tk) => {
      if (obj.destroyed) {
        app.ticker.remove(fn);
        return resolve();
      }
      t += tk.deltaMS;
      const p = Math.min(1, t / ms);
      const e = ease[kind](p);
      for (const k in to) obj[k] = from[k] + (to[k] - from[k]) * e;
      if (p >= 1) {
        app.ticker.remove(fn);
        resolve();
      }
    };
    app.ticker.add(fn);
  });
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** 木頭／金屬風格的按鈕 */
export class Button extends Container {
  constructor({ w, h, label, sub, size = 26, theme = 'wood', onTap }) {
    super();
    this.w = w;
    this.h = h;
    this.theme = theme;
    this.active = false;
    this.enabled = true;
    this.bg = new Graphics();
    this.addChild(this.bg);
    this.label = txt(label, size, 0xfff0dc, { anchor: 0.5 });
    this.label.position.set(w / 2, sub ? h / 2 - 11 : h / 2);
    this.addChild(this.label);
    if (sub) {
      this.sub = txt(sub, 13, 0xc8b8c8, { anchor: 0.5 });
      this.sub.position.set(w / 2, h / 2 + 15);
      this.addChild(this.sub);
    }
    this.eventMode = 'static';
    this.cursor = 'pointer';
    this.on('pointertap', () => this.enabled && onTap && onTap());
    this.on('pointerdown', () => this.enabled && (this.pivot.y = -3));
    this.on('pointerup', () => (this.pivot.y = 0));
    this.on('pointerupoutside', () => (this.pivot.y = 0));
    this.on('pointerover', () => this.enabled && (this.bg.tint = 0xffe8d0));
    this.on('pointerout', () => (this.bg.tint = 0xffffff));
    this.draw();
  }

  draw() {
    const { w, h } = this;
    const pal = {
      wood: [0xa8542a, 0x8a4220, 0x3a2010, 0xe0885a],
      metal: [0x4a3a4e, 0x2e2234, 0x140c18, 0x8a7a9a],
      hot: [0xa8302a, 0x7a1810, 0x2a0806, 0xff8a70],
      gold: [0x8a7022, 0x5a4812, 0x2a2008, 0xe0c070],
    }[this.active ? 'hot' : this.theme];
    const g = this.bg.clear();
    g.roundRect(0, 5, w, h, 10).fill(0x000000);
    g.roundRect(0, 0, w, h, 10).fill(pal[1]).stroke({ width: 4, color: pal[2] });
    g.roundRect(4, 4, w - 8, h / 2 - 4, 7).fill(pal[0]);
    g.rect(10, 6, w - 20, 3).fill({ color: pal[3], alpha: 0.5 });
  }

  setActive(v) {
    this.active = v;
    this.draw();
  }

  setEnabled(v) {
    this.enabled = v;
    this.alpha = v ? 1 : 0.45;
    this.cursor = v ? 'pointer' : 'default';
    if (!v) this.bg.tint = 0xffffff;
  }

  setLabel(s) {
    this.label.text = s;
  }
}
