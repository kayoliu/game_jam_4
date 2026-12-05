// 特效：飄字、攻擊光束、大字橫幅
import { Container, Graphics } from 'pixi.js';
import { TX, LAYOUT, W } from '../config.js';
import { txt, tween } from '../ui.js';

export class Fx extends Container {
  constructor(app) {
    super();
    this.app = app;
  }

  /** 飄字；zh = true 用中文字型 */
  float(x, y, text, color = 0xffffff, zh = false) {
    const t = txt(text, zh ? 22 : 18, color, { num: !zh, anchor: 0.5, stroke: 5 });
    t.position.set(x, y);
    this.addChild(t);
    tween(this.app, t, { y: y - 50, alpha: 0 }, 1200, 'in').then(() => t.destroy());
  }

  /** 從玩家射向 x2 的光束 */
  async beam(x2, color) {
    const x1 = TX(0) + 34;
    const y = LAYOUT.groundY - 60;
    const g = new Graphics();
    g.rect(0, -5, Math.max(10, x2 - x1), 10).fill({ color, alpha: 0.25 });
    g.rect(0, -2, Math.max(10, x2 - x1), 4).fill(color);
    g.position.set(x1, y);
    g.scale.x = 0;
    this.addChild(g);
    await tween(this.app, g.scale, { x: 1 }, 120);
    await tween(this.app, g, { alpha: 0 }, 160);
    g.destroy();
  }

  async banner(text, color = 0xff5a3a) {
    const t = txt(text, 56, color, { anchor: 0.5, stroke: 8 });
    t.position.set(W / 2, LAYOUT.sceneTop + 180);
    t.scale.set(0.3);
    this.addChild(t);
    await tween(this.app, t.scale, { x: 1.1, y: 1.1 }, 220);
    await tween(this.app, t.scale, { x: 1, y: 1 }, 120);
    await new Promise((r) => setTimeout(r, 650));
    await tween(this.app, t, { alpha: 0 }, 250);
    t.destroy();
  }
}
