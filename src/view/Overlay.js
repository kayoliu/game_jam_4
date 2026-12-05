// 蓋在畫面上的視窗：開場、說明、下班、結局、商店
import { Container, Graphics, Sprite } from 'pixi.js';
import { W, H, TOK, RARITY, PRICE, RARITY_COLOR, UPGRADES, BAL, DAYS } from '../config.js';
import { iconTex } from '../pixel.js';
import { txt, Button } from '../ui.js';
import { sfx } from '../audio.js';

const PANEL = 0x16101c;
const ORANGE = 0xc8582a;

export class Overlay extends Container {
  constructor() {
    super();
    this.dim = new Graphics().rect(0, 0, W, H).fill({ color: 0x000000, alpha: 0.8 });
    this.dim.eventMode = 'static';
    this.body = new Container();
    this.addChild(this.dim, this.body);
    this.visible = false;
  }

  get open() {
    return this.visible;
  }

  clear() {
    this.body.removeChildren().forEach((c) => c.destroy({ children: true }));
  }

  close() {
    this.clear();
    this.visible = false;
  }

  /** 一般訊息卡：{ title, body, rules, btn } → Promise */
  card({ title, body, rules, btn }) {
    return new Promise((resolve) => {
      this.clear();
      this.visible = true;
      const pw = 600, pad = 36, inner = pw - pad * 2;
      const c = new Container();
      let y = pad;
      const tt = txt(title, 36, 0xffb070, { anchor: [0.5, 0], align: 'center', wrap: inner, lh: 46 });
      tt.position.set(pw / 2, y);
      c.addChild(tt);
      y += tt.height + 16;
      if (body) {
        const bt = txt(body, 19, 0xd8c8d0, { anchor: [0.5, 0], align: 'center', wrap: inner, lh: 30 });
        bt.position.set(pw / 2, y);
        c.addChild(bt);
        y += bt.height + 18;
      }
      for (const line of rules || []) {
        const dot = txt('•', 16, 0xc8582a);
        dot.position.set(pad, y);
        const lt = txt(line, 16, 0xd8c8d0, { wrap: inner - 22, lh: 25 });
        lt.position.set(pad + 20, y);
        c.addChild(dot, lt);
        y += lt.height + 6;
      }
      y += 10;
      const b = new Button({ w: 220, h: 56, label: btn, size: 22, onTap: () => { this.close(); resolve(); } });
      b.position.set(pw / 2 - 110, y);
      c.addChild(b);
      y += 56 + pad;
      const bg = new Graphics()
        .roundRect(-3, -3, pw + 6, y + 6, 14).fill(0x000000)
        .roundRect(0, 0, pw, y, 12).fill(PANEL).stroke({ width: 5, color: ORANGE });
      c.addChildAt(bg, 0);
      c.position.set(W / 2 - pw / 2, Math.max(10, H / 2 - y / 2));
      this.body.addChild(c);
      this.onConfirm = () => b.emit('pointertap');
    });
  }

  /** 下班商店。直接修改 S，並在每次變動後呼叫 onChange */
  shop(S, items, onChange) {
    return new Promise((resolve) => {
      this.visible = true;
      let sel = null;
      const ups = () => UPGRADES.map((u) => {
        if (u.id === 'reel') return { ...u, p: S.reelCost, ok: S.reels < BAL.maxReels };
        if (u.id === 'phones') return { ...u, ok: S.phones < u.max };
        if (u.id === 'gym') return { ...u, ok: S.gym < u.max };
        return { ...u, ok: true };
      });
      const info = () => {
        if (!sel) return { t: '點一下物品看說明', d: '符號商店：買新符號放進轉輪。\n升級商店：強化你的工位。\n符號倉庫：點一下可以花 5$ 丟掉。' };
        if (sel.type === 'sym') {
          const it = items[sel.i], T = TOK[it.k];
          return { t: T.n, d: `${RARITY[T.r]} · 壓力 ${T.s > 0 ? '+' : ''}${T.s}\n${T.d}`, btn: it.sold ? '已售出' : `購買 ${PRICE[T.r]}$`, ok: !it.sold && S.gold >= PRICE[T.r] };
        }
        if (sel.type === 'up') {
          const u = ups()[sel.i];
          return { t: u.n, d: u.d, btn: u.ok ? `購買 ${u.p}$` : '已達上限', ok: u.ok && S.gold >= u.p };
        }
        const k = S.bag[sel.i];
        return k ? { t: TOK[k].n, d: TOK[k].d, btn: `丟掉 ${BAL.removeCost}$`, ok: S.gold >= BAL.removeCost && S.bag.length > 3 } : { t: '', d: '' };
      };
      const act = () => {
        if (sel.type === 'sym') {
          const it = items[sel.i];
          S.gold -= PRICE[TOK[it.k].r];
          it.sold = true;
          S.bag.push(it.k);
        } else if (sel.type === 'up') {
          const u = ups()[sel.i];
          S.gold -= u.p;
          if (u.id === 'reel') { S.reels++; S.reelCost += BAL.reelCostStep; }
          else if (u.id === 'phones') S.phones++;
          else if (u.id === 'gym') S.gym++;
          else { S.E = Math.max(0, S.E - 3); S.hp = Math.min(S.max, S.hp + 6); }
        } else {
          S.gold -= BAL.removeCost;
          S.bag.splice(sel.i, 1);
          sel = null;
        }
        sfx.buy();
        onChange();
        draw();
      };

      const cell = (iconKey, border, price, type, i, dim) => {
        const c = new Container();
        const on = sel && sel.type === type && sel.i === i;
        const g = new Graphics();
        if (on) g.roundRect(-6, -6, 88, 88, 10).stroke({ width: 4, color: 0xffffff });
        g.roundRect(-2, -2, 80, 80, 9).fill(0x000000);
        g.roundRect(0, 0, 76, 76, 8).fill(0x1b1d24).stroke({ width: 4, color: border });
        const s = new Sprite(iconTex(iconKey));
        s.position.set(13, 13);
        s.width = s.height = 50;
        c.addChild(g, s);
        if (price != null) {
          const b = new Graphics().roundRect(52, -12, 36, 26, 13).fill(0xf2c860).stroke({ width: 2, color: 0x000000 });
          const t = txt(price, 10, 0x2a1408, { num: true, anchor: 0.5 });
          t.position.set(70, 1);
          c.addChild(b, t);
        }
        c.alpha = dim ? 0.3 : 1;
        c.eventMode = 'static';
        c.cursor = 'pointer';
        c.on('pointertap', () => { sel = { type, i }; sfx.select(); draw(); });
        return c;
      };

      const section = (title, x, y, w, cells) => {
        const c = new Container();
        c.position.set(x, y);
        const perRow = Math.floor((w - 24) / 90);
        const rows = Math.max(1, Math.ceil(cells.length / perRow));
        const h = 56 + rows * 92;
        c.addChild(new Graphics().roundRect(0, 0, w, h, 10).fill(PANEL).stroke({ width: 4, color: 0x3a2a44 }));
        const t = txt(title, 20, 0xffb070);
        t.position.set(18, 12);
        c.addChild(t);
        cells.forEach((cl, i) => {
          cl.position.set(20 + (i % perRow) * 90, 52 + Math.floor(i / perRow) * 92);
          c.addChild(cl);
        });
        this.body.addChild(c);
        return h;
      };

      const draw = () => {
        this.clear();
        const lx = 80, lw = 780, rx = 880, rw = 320;
        let y = 40;
        y += section('符號倉庫', lx, y, lw, S.bag.map((k, i) => cell(k, ORANGE, null, 'inv', i))) + 14;
        y += section('符號商店', lx, y, lw, items.map((it, i) => cell(it.k, RARITY_COLOR[TOK[it.k].r], PRICE[TOK[it.k].r], 'sym', i, it.sold))) + 14;
        section('升級商店', lx, y, lw, ups().map((u, i) => cell(u.icon, ORANGE, u.p, 'up', i, !u.ok)));

        const I = info();
        const r = new Container();
        r.position.set(rx, 40);
        r.addChild(new Graphics().roundRect(0, 0, rw, 620, 10).fill(PANEL).stroke({ width: 4, color: ORANGE }));
        const wal = txt(`${S.gold} $`, 26, 0xf2c860, { num: true, anchor: [0.5, 0] });
        wal.position.set(rw / 2, 22);
        const st = txt(`考績 ${S.hp}/${S.max} · 壓力 ${S.stress} · 期待 ${S.E}`, 15, 0xb8a8b8, { anchor: [0.5, 0] });
        st.position.set(rw / 2, 66);
        r.addChild(wal, st);
        r.addChild(new Graphics().roundRect(16, 100, rw - 32, 330, 8).fill(0x0c0810).stroke({ width: 3, color: 0x2a2030 }));
        const dt = txt(I.t, 22, 0xfff0dc, { wrap: rw - 64 });
        dt.position.set(32, 116);
        const dd = txt(I.d, 17, 0xd8c8d0, { wrap: rw - 64, lh: 26 });
        dd.position.set(32, 152);
        r.addChild(dt, dd);
        if (I.btn) {
          const ab = new Button({ w: rw - 32, h: 54, label: I.btn, size: 20, onTap: act });
          ab.position.set(16, 452);
          ab.setEnabled(!!I.ok);
          r.addChild(ab);
        }
        const go = new Button({ w: rw - 32, h: 58, label: `週${DAYS[S.day]}上班 ▶`, size: 21, theme: 'gold', onTap: () => { this.close(); resolve(); } });
        go.position.set(16, 540);
        r.addChild(go);
        this.body.addChild(r);
        this.onConfirm = () => go.emit('pointertap');
      };
      draw();
    });
  }
}
