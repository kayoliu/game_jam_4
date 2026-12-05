// 背景：紫色黃昏的辦公室，牆上的時鐘會跟著遊戲時間走
import { Container, Graphics } from 'pixi.js';
import { W, H, LAYOUT } from '../config.js';

const lerp = (a, b, t) => {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  return (Math.round(ar + (br - ar) * t) << 16) | (Math.round(ag + (bg - ag) * t) << 8) | Math.round(ab + (bb - ab) * t);
};

export class Background extends Container {
  constructor() {
    super();
    const top = LAYOUT.sceneTop;
    const sh = LAYOUT.sceneH;
    const g = new Graphics();
    this.addChild(g);

    // 天空：用色帶做出像素感漸層
    const stops = [[0, 0x2a0f34], [0.55, 0x6a2a6a], [1, 0x9a4a80]];
    const bands = 32;
    for (let i = 0; i < bands; i++) {
      const t = i / (bands - 1);
      const k = t < stops[1][0] ? 0 : 1;
      const lt = (t - stops[k][0]) / (stops[k + 1][0] - stops[k][0]);
      g.rect(0, top + (i * sh) / bands, W, sh / bands + 1).fill(lerp(stops[k][1], stops[k + 1][1], lt));
    }

    // 遠方大樓與亮著的窗
    const blds = [[60, 150, 120, 1], [200, 210, 90, 0], [330, 120, 140, 1], [520, 190, 100, 0], [700, 140, 130, 1], [880, 200, 110, 0], [1030, 110, 150, 1]];
    let seed = 7;
    const rand = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    for (const [x, y, w, lit] of blds) {
      g.rect(x, top + y, w, sh - y).fill(0x4a1e52);
      if (!lit) continue;
      for (let wy = top + y + 6; wy < top + sh - 40; wy += 26)
        for (let wx = x + 4; wx < x + w - 10; wx += 22)
          g.rect(wx, wy, 10, 12).fill({ color: 0xc86aa8, alpha: rand() < 0.25 ? 0.75 : 0.3 });
    }

    // 牆上時鐘
    this.clockX = 640;
    this.clockY = top + 150;
    g.circle(this.clockX, this.clockY, 52).stroke({ width: 7, color: 0xc88ad0, alpha: 0.85 });
    this.hand = new Graphics();
    this.hand.position.set(this.clockX, this.clockY);
    this.hand.rect(-3, -34, 6, 34).fill({ color: 0xc88ad0, alpha: 0.85 });
    this.addChild(this.hand);

    const f = new Graphics();
    this.addChild(f);
    // 天花板、柱子、吊燈
    f.rect(0, top, W, 34).fill(0x2c1034);
    f.rect(0, top, 54, sh).fill(0x2c1034);
    f.rect(W - 54, top, 54, sh).fill(0x2c1034);
    f.rect(300, top, 24, sh).fill(0x2c1034);
    f.rect(956, top, 24, sh).fill(0x2c1034);
    for (const lx of [195, 1105]) {
      f.rect(lx - 2, top + 34, 4, 40).fill(0x1c0a22);
      f.poly([lx - 30, top + 74, lx + 30, top + 74, lx + 15, top + 94, lx - 15, top + 94]).fill(0x1c0a22);
      f.ellipse(lx, top + 98, 18, 5).fill({ color: 0xffd6a0, alpha: 0.5 });
    }
    // 前景：桌子、盆栽剪影
    f.poly([0, top + 500, 0, top + 380, 70, top + 380, 70, top + 340, 150, top + 340, 150, top + 380, 190, top + 380, 190, top + 500]).fill(0x1a0a20);
    f.poly([1090, top + 500, 1090, top + 370, 1150, top + 370, 1150, top + 320, 1240, top + 320, 1240, top + 380, 1280, top + 380, 1280, top + 500]).fill(0x1a0a20);
    f.poly([120, top + 340, 106, top + 294, 120, top + 304, 132, top + 272, 142, top + 306, 158, top + 292, 148, top + 340]).fill(0x1a0a20);
    f.poly([1180, top + 320, 1168, top + 280, 1182, top + 288, 1192, top + 258, 1202, top + 290, 1218, top + 280, 1206, top + 320]).fill(0x1a0a20);
    f.rect(0, top + 470, W, 30).fill(0x120616);

    // 上下黑色 UI 區
    f.rect(0, 0, W, LAYOUT.hudH).fill(0x08050b);
    f.rect(0, LAYOUT.bottomTop, W, H - LAYOUT.bottomTop).fill(0x08050b);
  }

  /** 時鐘指針跟著遊戲時間走 */
  setHour(hour) {
    this.hand.rotation = ((hour % 12) / 12) * Math.PI * 2;
  }
}
