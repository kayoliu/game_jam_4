// 底部木頭托盤上的拉霸轉輪
import { Container, Graphics, Sprite } from 'pixi.js';
import { W, LAYOUT } from '../config.js';
import { iconTex } from '../pixel.js';
import { makeStrip, rnd } from '../state.js';
import { txt, tween } from '../ui.js';

const S = 60; // 每格高度
const RW = 60; // 轉輪寬度
const GAP = 8;

export class Reels extends Container {
  constructor(app) {
    super();
    this.app = app;
    this.tray = new Graphics();
    this.addChild(this.tray);
    this.list = [];
    app.ticker.add((tk) => this.tick(Math.min(0.05, tk.deltaMS / 1000)));
  }

  /** 重建 n 個轉輪；index >= base 的是「多開一個視窗」的臨時轉輪 */
  build(n, bag, base) {
    this.list.forEach((r) => r.c.destroy({ children: true }));
    this.list = [];
    const tw = n * RW + (n - 1) * GAP + 56;
    const x0 = W / 2 - tw / 2;
    const y = LAYOUT.bottomTop + 6;
    const t = this.tray.clear();
    t.roundRect(x0, y + 4, tw, 98, 12).fill(0x000000);
    t.roundRect(x0, y, tw, 98, 12).fill(0xb07440).stroke({ width: 4, color: 0x3a2010 });
    t.rect(x0 + 4, y + 4, tw - 8, 44).fill(0xc68a52);
    for (let k = 1; k < 4; k++) t.rect(x0 + 4, y + k * 24, tw - 8, 2).fill({ color: 0x7a4a22, alpha: 0.45 });
    t.poly([x0 + 8, y + 40, x0 + 18, y + 49, x0 + 8, y + 58]).fill(0xe8402a);
    t.poly([x0 + tw - 8, y + 40, x0 + tw - 18, y + 49, x0 + tw - 8, y + 58]).fill(0xe8402a);

    for (let i = 0; i < n; i++) {
      const st = makeStrip(bag);
      const c = new Container();
      c.position.set(x0 + 28 + i * (RW + GAP), y + 4);
      const bg = new Graphics()
        .roundRect(-3, -3, RW + 6, 96, 7).fill(0x0a0a0e)
        .roundRect(0, 0, RW, 90, 5).fill(0x1b1d24)
        .roundRect(1, 1, RW - 2, 88, 5).stroke({ width: 2, color: i >= base ? 0xe8402a : 0x3a3f4a });
      const strip = new Container();
      const all = [st[st.length - 1], ...st, ...st, st[0], st[1]];
      all.forEach((k, j) => {
        const s = new Sprite(iconTex(k));
        s.width = s.height = 38;
        s.position.set(11, j * S + 11);
        strip.addChild(s);
      });
      const mask = new Graphics().roundRect(0, 0, RW, 90, 5).fill(0xffffff);
      strip.mask = mask;
      const shade = new Graphics();
      [[0, 0.75], [9, 0.45], [18, 0.2]].forEach(([yy, a]) => {
        shade.rect(0, yy, RW, 9).fill({ color: 0x000000, alpha: a });
        shade.rect(0, 81 - yy, RW, 9).fill({ color: 0x000000, alpha: a });
      });
      const frame = new Graphics().roundRect(-4, -4, RW + 8, 98, 8).stroke({ width: 3, color: 0xf0c060 });
      frame.visible = false;
      c.addChild(bg, strip, mask, shade, frame);
      this.addChild(c);
      const r = { c, strip, frame, st, off: rnd(st.length) * S, state: 'stop', v: 0, target: 0, res: null };
      r.res = st[Math.round(r.off / S) % st.length];
      this.paint(r);
      this.list.push(r);
    }
  }

  paint(r) {
    r.strip.y = -(r.off % (r.st.length * S)) - S * 0.75;
  }

  tick(dt) {
    for (const r of this.list) {
      if (r.state === 'spin') r.off += r.v * dt;
      else if (r.state === 'snap') {
        const d = r.target - r.off;
        r.off += Math.min(d, Math.max(S * 5 * dt, d * 0.4));
        if (r.target - r.off < 0.5) {
          r.off = r.target;
          r.state = 'stop';
        }
      } else continue;
      this.paint(r);
    }
  }

  spin() {
    this.list.forEach((r, i) => {
      r.state = 'spin';
      r.v = S * (6.5 + i * 0.6);
    });
  }

  /** 停下下一個還在轉的轉輪；回傳它的 index，沒有就回傳 -1 */
  stopNext() {
    const i = this.list.findIndex((r) => r.state === 'spin');
    if (i < 0) return -1;
    const r = this.list[i];
    r.target = (Math.floor(r.off / S) + 1) * S;
    r.state = 'snap';
    r.res = r.st[Math.round(r.target / S) % r.st.length];
    return i;
  }

  get spinning() {
    return this.list.some((r) => r.state === 'spin');
  }

  waitStopped() {
    return new Promise((res) => {
      const check = () => (this.list.every((r) => r.state === 'stop') ? res() : setTimeout(check, 40));
      check();
    });
  }

  results() {
    return this.list.map((r) => r.res);
  }

  highlight(i, on) {
    if (this.list[i]) this.list[i].frame.visible = on;
  }

  pop(i, text) {
    const r = this.list[i];
    if (!r) return;
    const t = txt(text, 14, 0xfff3c8, { anchor: 0.5, stroke: 4 });
    t.position.set(RW / 2, -4);
    r.c.addChild(t);
    tween(this.app, t, { y: -40, alpha: 0 }, 1300, 'in').then(() => t.destroy());
  }
}
