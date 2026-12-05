// PixiJS 畫面：讀 Game 的狀態來畫，並把 events 播成演出。
import { Application, Assets, Container, Graphics, Sprite, Text } from 'https://cdn.jsdelivr.net/npm/pixi.js@8/dist/pixi.min.mjs';
import { W, H, STATIONS, TASK_TYPES, OBSTACLES, TUNE, URGENCY } from './game.js';

const FONT = '"Microsoft JhengHei", "PingFang TC", "Noto Sans TC", sans-serif';
const txt = (text, size, fill = 0xffffff, extra = {}) =>
  new Text({ text, style: { fontFamily: FONT, fontSize: size, fill, fontWeight: '700', ...extra } });

// ---------- 像素角色 ----------
const PLAYER_ROWS = [
  '...oooooo...',
  '..ohhhhhhho.',
  '.ohhhhhhhhho',
  '.ohhsssshhho',
  '.ohsesssesho',
  '..osssssso..',
  '...osssso...',
  '..owwwtwwo..',
  '.owwwwtwwwo.',
  '.owwwwtwwwo.',
  '.owwwwtwwwo.',
  '.swwwwwwwws.',
  '..opppppppo.',
  '..opppoppo..',
  '..oppo.oppo.',
  '..oppo.oppo.',
  '..obbo.obbo.',
  '..oooo.oooo.',
];
const PLAYER_PAL = { o: 0x1b1b22, h: 0x5a3a22, s: 0xf1c7a0, e: 0x222222, w: 0xeef0f4, t: 0xb03a3a, p: 0x2b2f3a, b: 0x111111 };

const BOSS_ROWS = [
  '....oooooo....',
  '...osssssso...',
  '..osssssssso..',
  '..osesssseso..',
  '..osssssssso..',
  '..osshhhhsso..',
  '...osssssso...',
  '.onnnnwrwnnnno',
  'onnnnnwrwnnnno',
  'onnnnnnrnnnnno',
  'onnnnnnrnnnnno',
  'onnnnnnrnnnnno',
  'onnnnnnnnnnnno',
  'sonnnnnnnnnnos',
  '.onnnnnnnnnno.',
  '..onnno.onnno.',
  '..onnno.onnno.',
  '..obbbo.obbbo.',
  '..ooooo.ooooo.',
];
const BOSS_PAL = { o: 0x15151c, s: 0xe8b48f, e: 0x1a1a1a, h: 0x3a2a20, n: 0x2d3447, w: 0xf2f2f2, r: 0xc62828, b: 0x0d0d0d };

function pixelArt(rows, pal, px) {
  const g = new Graphics();
  rows.forEach((row, y) => {
    [...row].forEach((c, x) => {
      if (c !== '.') g.rect(x * px, y * px, px, px).fill(pal[c]);
    });
  });
  g.x = -(rows[0].length * px) / 2;
  g.y = -rows.length * px;
  return g;
}

function makeCharacter(rows, pal, px) {
  const c = new Container();
  const shadow = new Graphics().ellipse(0, 0, rows[0].length * px * 0.45, 8).fill({ color: 0x000000, alpha: 0.28 });
  const body = new Container();
  body.addChild(pixelArt(rows, pal, px));
  c.addChild(shadow, body);
  c.body = body;
  c.artH = rows.length * px;
  return c;
}

// ---------- 對話泡泡 / 飄字 ----------
function makeBubble(text, color = 0xffffff, textColor = 0x111111) {
  const c = new Container();
  const t = txt(text, 20, textColor);
  const pad = 10;
  const g = new Graphics()
    .roundRect(-t.width / 2 - pad, -t.height - pad * 2, t.width + pad * 2, t.height + pad * 1.4, 8)
    .fill(color).stroke({ width: 3, color: 0x111111 });
  g.moveTo(-8, -pad * 0.6).lineTo(0, 8).lineTo(8, -pad * 0.6).fill(color);
  t.anchor.set(0.5, 1);
  t.y = -pad * 0.9;
  c.addChild(g, t);
  return c;
}

export class View {
  constructor(game) {
    this.game = game;
    this.tickets = new Map();
    this.fx = [];
    this.debug = false;
    this.walkT = 0;
  }

  async init(el) {
    this.app = new Application();
    await this.app.init({ width: W, height: H, background: '#0b0c12', antialias: false });
    el.appendChild(this.app.canvas);

    const tex = await Assets.load('./assets/office_bg_clean.png');
    tex.source.scaleMode = 'nearest';
    const stage = this.app.stage;

    this.world = new Container();
    stage.addChild(this.world);
    this.world.addChild(new Sprite(tex));

    // 工作站地面標記
    this.stationLayer = new Container();
    this.world.addChild(this.stationLayer);
    this.stationViews = {};
    for (const [id, s] of Object.entries(STATIONS)) {
      const ring = new Graphics();
      const label = txt(`${s.icon} ${s.name}`, 17, 0xffffff, { stroke: { color: 0x111111, width: 4 } });
      // 標籤放在地面標記下方，玩家站上去時才不會擋住
      label.anchor.set(0.5, 0);
      label.position.set(s.x, s.y + s.r * 0.45);
      const badge = txt('', 20, 0xffeb3b, { stroke: { color: 0x111111, width: 4 } });
      badge.anchor.set(0, 0);
      badge.position.set(s.x + label.width / 2 + 4, s.y + s.r * 0.45 - 2);
      this.stationLayer.addChild(ring, label, badge);
      this.stationViews[id] = { ring, label, badge };
    }

    this.debugLayer = new Graphics();
    this.world.addChild(this.debugLayer);

    // 角色
    this.chars = new Container();
    this.chars.sortableChildren = true;
    this.world.addChild(this.chars);
    this.playerView = makeCharacter(PLAYER_ROWS, PLAYER_PAL, 5);
    this.bossView = makeCharacter(BOSS_ROWS, BOSS_PAL, 6);
    this.chars.addChild(this.playerView, this.bossView);

    // 工作進度條（頭上）
    this.workBar = new Graphics();
    this.fxLayer = new Container();
    this.qHint = txt('Q 換一份', 16, 0xffffff, { stroke: { color: 0x111111, width: 4 } });
    this.qHint.anchor.set(0.5, 0);
    this.world.addChild(this.workBar, this.qHint, this.fxLayer);

    this.buildHud();
    this.buildOverlay();
  }

  // ---------- HUD ----------
  buildHud() {
    // 超負荷演出：邊緣暗角（紅 = 壓力 / 工作太多，黑 = 體力快沒了）與 TOO MUCH 字樣
    const vignette = (color) => {
      const g = new Graphics();
      for (let i = 0; i < 14; i++) {
        const d = i * 9;
        g.rect(d, d, W - d * 2, H - d * 2).stroke({ width: 9, color, alpha: 0.55 * (1 - i / 14) ** 2 });
      }
      g.alpha = 0;
      this.app.stage.addChild(g);
      return g;
    };
    this.redVignette = vignette(0xd50000);
    this.darkVignette = vignette(0x000000);

    this.tooMuchText = txt('TOO MUCH!', 84, 0xff1744, { stroke: { color: 0x1a0000, width: 10 }, fontStyle: 'italic' });
    this.tooMuchText.anchor.set(0.5);
    this.tooMuchText.position.set(W / 2, H / 2 + 40);
    this.tooMuchText.alpha = 0;
    this.app.stage.addChild(this.tooMuchText);

    const hud = new Container();
    this.app.stage.addChild(hud);
    hud.addChild(new Graphics().rect(0, 0, W, 58).fill(0x14161f).rect(0, 56, W, 3).fill(0x2f3346));

    this.clockText = txt('09:00', 30, 0xffffff);
    this.clockText.position.set(18, 11);
    hud.addChild(this.clockText);

    const meter = (x, label, color) => {
      const l = txt(label, 18, 0xc9cbd6);
      l.position.set(x, 17);
      const g = new Graphics();
      g.position.set(x + l.width + 8, 18);
      hud.addChild(l, g);
      return { g, color, label: l };
    };
    this.meters = {
      perf: meter(150, '考績', 0x66bb6a),
      stamina: meter(375, '體力', 0x4fc3f7),
      stress: meter(600, '壓力', 0xef5350),
      expect: meter(825, '老闆期待', 0xffa726),
    };
    this.moneyText = txt('$0', 26, 0x9ccc65);
    this.moneyText.anchor.set(1, 0);
    this.moneyText.position.set(W - 18, 13);
    this.buffText = txt('', 17, 0xffcc80);
    this.buffText.position.set(1100, 6);
    this.idleText = txt('', 17, 0x90caf9);
    this.idleText.position.set(1100, 30);
    hud.addChild(this.moneyText, this.buffText, this.idleText);

    this.ticketLayer = new Container();
    this.ticketLayer.position.set(8, 66);
    this.app.stage.addChild(this.ticketLayer);
  }

  drawMeter(m, value, opts = {}) {
    const w = 150, h = 22;
    const blink = opts.danger && Math.floor(performance.now() / 160) % 2;
    m.g.clear().rect(0, 0, w, h).fill(0x0b0c12);
    if (opts.zoneFrom != null) m.g.rect(2 + (w - 4) * opts.zoneFrom / 100, 2, (w - 4) * (1 - opts.zoneFrom / 100), h - 4).fill(0x1d2a3a);
    m.g.rect(2, 2, (w - 4) * (value / 100), h - 4).fill(blink ? 0xffffff : (opts.color ?? m.color));
    if (opts.zoneFrom != null) m.g.rect(2 + (w - 4) * opts.zoneFrom / 100, 0, 2, h).fill(0xffffff);
    m.g.rect(0, 0, w, h).stroke({ width: 2, color: blink ? 0xff5252 : 0x3a3e52 });
  }

  // ---------- 工作單 ----------
  makeTicket(task) {
    const def = TASK_TYPES[task.type];
    const u = URGENCY[task.urgency];
    const c = new Container();
    const bg = new Graphics().roundRect(0, 0, 172, 78, 6).fill(task.urgency === 2 ? 0xffe0dc : task.urgency === 1 ? 0xfff0d0 : 0xf5ecd2)
      .stroke({ width: task.urgency ? 5 : 3, color: u.color });
    const title = txt(`${def.icon} ${def.name}`, 18, 0x2a2318);
    title.position.set(10, 6);
    if (task.urgency) {
      const tag = txt(`${u.icon}${u.name}`, 16, 0xffffff, { stroke: { color: u.color, width: 5 } });
      tag.anchor.set(1, 0);
      tag.position.set(166, 7);
      c.addChild(tag);
    }
    const focus = new Graphics().roundRect(-5, -5, 182, 88, 9).stroke({ width: 4, color: 0x29b6f6 });
    focus.visible = false;
    const pause = txt('⏸', 18, 0x1565c0);
    pause.anchor.set(1, 0);
    pause.position.set(166, 32);
    pause.visible = false;
    c.focus = focus;
    c.pause = pause;
    const steps = new Container();
    steps.position.set(10, 32);
    const stepTexts = def.steps.map((sid, i) => {
      const t = txt(STATIONS[sid].icon, 18);
      t.x = i * 42;
      steps.addChild(t);
      if (i < def.steps.length - 1) {
        const a = txt('›', 18, 0x6b5f4a);
        a.x = i * 42 + 26;
        steps.addChild(a);
      }
      return t;
    });
    const bar = new Graphics();
    bar.position.set(8, 62);
    c.addChildAt(bg, 0);
    c.addChild(title, steps, bar, pause, focus);
    c.stepTexts = stepTexts;
    c.bar = bar;
    c.bg = bg;
    c.alpha = 0;
    this.ticketLayer.addChild(c);
    return c;
  }

  syncTickets(dt) {
    const g = this.game;
    const alive = new Set(g.tasks.map((t) => t.id));
    for (const [id, c] of this.tickets) {
      if (!alive.has(id)) {
        c.removing = (c.removing ?? 0) + dt;
        c.alpha = Math.max(0, 1 - c.removing * 4);
        if (c.alpha <= 0) { c.destroy({ children: true }); this.tickets.delete(id); }
      }
    }
    let i = 0;
    const focus = g.focusTask();
    const ordered = [...g.tasks].sort((a, b) => b.urgency - a.urgency || a.timeLeft - b.timeLeft);
    for (const t of ordered) {
      let c = this.tickets.get(t.id);
      if (!c) { c = this.makeTicket(t); this.tickets.set(t.id, c); }
      c.alpha = Math.min(1, c.alpha + dt * 5);
      const tx = (i % 7) * 180, ty = Math.floor(i / 7) * 86;
      c.x += (tx - c.x) * Math.min(1, dt * 12);
      c.y += (ty - c.y) * Math.min(1, dt * 12);
      i++;
      const def = TASK_TYPES[t.type];
      c.stepTexts.forEach((st, k) => {
        st.alpha = k < t.step ? 0.25 : k === t.step ? 1 : 0.55;
        st.scale.set(k === t.step ? 1.15 : 1);
      });
      const ratio = Math.max(0, t.timeLeft / t.deadline);
      const col = ratio > 0.5 ? 0x66bb6a : ratio > 0.25 ? 0xffca28 : 0xef5350;
      const prog = def.work[t.step] ? t.progress / def.work[t.step] : 0;
      c.bar.clear()
        .rect(0, 0, 156, 9).fill(0x3b3326)
        .rect(1, 1, 154 * ratio, 7).fill(col)
        .rect(0, -5, 156 * prog, 3).fill(0x2196f3);
      const isFocus = focus && focus.id === t.id;
      c.focus.visible = !!isFocus;
      c.pause.visible = !isFocus && (t.progress > 0 || t.step > 0);
      c.bg.tint = ratio < 0.25 && Math.floor(performance.now() / 200) % 2 ? 0xffb0b0 : 0xffffff;
    }
  }

  // ---------- 開始 / 結束畫面 ----------
  buildOverlay() {
    const o = new Container();
    o.addChild(new Graphics().rect(0, 0, W, H).fill({ color: 0x000000, alpha: 0.72 }));
    this.overTitle = txt('', 56, 0xffffff);
    this.overTitle.anchor.set(0.5);
    this.overTitle.position.set(W / 2, 220);
    this.overBody = txt('', 24, 0xe0e0e0, { align: 'center', lineHeight: 40 });
    this.overBody.anchor.set(0.5, 0);
    this.overBody.position.set(W / 2, 290);
    o.addChild(this.overTitle, this.overBody);
    this.overlay = o;
    this.app.stage.addChild(o);
    this.showStart();
  }

  showStart() {
    this.overlay.visible = true;
    this.overTitle.text = 'Too Much：社畜的一天';
    this.overBody.text = [
      '方向鍵 / WASD 移動　　按住 空白鍵 在工作站上工作　　Q 換一份做（進度會保留）',
      '工作有 普通 / ⚡急 / 🔥超急：越急截止越短，但薪水越高、越能降壓力，逾期也罰越重',
      '💻 寫程式　📄 報告 = 電腦 › 印表機 › 交給老闆　📞 接電話',
      '工作堆著壓力會漲，完成工作壓力會降。壓力 100 → 精神崩潰',
      '工作會消耗體力，💧 摸魚可以回體力。體力 0 → 送醫院；體力太高 = 太閒，做完沒薪水',
      '☕ 咖啡：速度 ×2，但更耗體力　　做得越快，老闆丟得越多。摸魚被老闆看到扣考績',
      '撐到 18:00 下班！',
      '',
      '按 空白鍵 開始上班',
    ].join('\n');
  }

  showGameOver(result) {
    const g = this.game;
    this.overlay.visible = true;
    const titles = { win: '🎉 18:00 下班了！', fired: '📦 你被開除了', hospital: '🚑 體力耗盡，被送進醫院', breakdown: '🤯 壓力爆表，精神崩潰' };
    this.overTitle.text = titles[result];
    this.overBody.text = [
      `完成工作：${g.doneCount} 份（太閒沒薪水 ${g.unpaidCount} 份）　　薪水：$${g.money}　　最多同時 ${g.peakTasks} 份工作`,
      `考績：${Math.round(g.perf)}　　體力：${Math.round(g.stamina)}　　壓力：${Math.round(g.stress)}　　老闆期待：${Math.round(g.expect)}%`,
      result === 'win' ? (g.expect > 60 ? '老闆很滿意，明天會給你更多工作。' : '低調做事，明天應該還活得下去。') : '',
      '',
      '按 空白鍵 或 R 再來一次',
    ].join('\n');
  }

  hideOverlay() { this.overlay.visible = false; }

  // ---------- 演出 ----------
  floatText(x, y, text, color) {
    const t = txt(text, 24, color, { stroke: { color: 0x111111, width: 5 } });
    t.anchor.set(0.5);
    t.position.set(x, y);
    this.fxLayer.addChild(t);
    this.fx.push({ obj: t, life: 1.2, vy: -50 });
  }

  say(who, text, color, textColor) {
    const view = who === 'boss' ? this.bossView : this.playerView;
    if (view.bubble) { view.bubble.destroy({ children: true }); }
    const b = makeBubble(text, color, textColor);
    b.y = -view.artH - 8;
    view.addChild(b);
    view.bubble = b;
    view.bubbleLife = 2.2;
  }

  play(events) {
    const g = this.game, p = g.player;
    for (const e of events) {
      switch (e.type) {
        case 'taskDone':
          if (e.pay > 0) this.floatText(p.x, p.y - 110, `+$${e.pay}  壓力↓`, 0x9ccc65);
          else this.floatText(p.x, p.y - 110, '😴 太閒了，沒有獎勵', 0x90caf9);
          break;
        case 'stepDone': this.floatText(p.x, p.y - 110, '✔', 0x4fc3f7); break;
        case 'taskFailed':
          this.floatText(W / 2, 200, `${TASK_TYPES[e.task.type].icon} 逾期！考績 -15`, 0xef5350);
          this.shake = 0.3;
          break;
        case 'bossSay':
          this.say('boss', e.text, 0xffffff, 0x111111);
          this.floatText(g.boss.x, g.boss.y - 140, `+${e.count} 份工作`, 0xffa726);
          this.shake = Math.max(this.shake ?? 0, 0.12);
          break;
        case 'focus': {
          const t = g.focusTask();
          if (t) this.say('player', `先做 ${URGENCY[t.urgency].icon}${TASK_TYPES[t.type].name}`, 0xe3f2fd, 0x0d47a1);
          break;
        }
        case 'tooMuch': this.tooMuchPop = 0.6; this.shake = 0.35; break;
        case 'bossOut': this.say('boss', '喂！', 0xffffff, 0x111111); break;
        case 'caught':
          this.say('boss', '又在摸魚？', 0xffcdd2, 0x8b0000);
          this.floatText(p.x, p.y - 110, '考績 -8', 0xef5350);
          break;
        case 'coffee': this.floatText(p.x, p.y - 110, '☕ 速度 ×2', 0xffcc80); break;
        case 'phoneRing': this.floatText(STATIONS.phone.x, STATIONS.phone.y - 70, '📞 鈴鈴鈴！', 0x81c784); break;
        case 'hint':
          if (!this.hintCool || this.hintCool <= 0) { this.say('player', e.text, 0xffffff, 0x333333); this.hintCool = 1.2; }
          break;
      }
    }
  }

  updatePressure(dt) {
    const g = this.game;
    const now = performance.now() / 1000;
    // 工作越多、壓力越高，紅框越重、心跳越快
    const heat = Math.max(Math.max(0, g.load - 0.4) * 0.9, Math.max(0, g.stress - 50) / 50);
    const beat = 0.75 + 0.25 * Math.sin(now * (4 + heat * 8));
    this.redVignette.alpha = Math.min(1, heat) * beat;
    const tired = Math.max(0, (35 - g.stamina) / 35);
    this.darkVignette.alpha = tired * (0.7 + 0.3 * Math.sin(now * 3));

    // TOO MUCH 字樣：剛進入時放大彈出，之後持續跳動
    if (g.tooMuch && g.started && !g.over) {
      this.tooMuchPop = Math.max(0, (this.tooMuchPop ?? 0) - dt);
      const pop = this.tooMuchPop;
      this.tooMuchText.alpha = 0.35 + 0.25 * Math.sin(now * 10) + pop;
      this.tooMuchText.scale.set(1 + pop * 1.2 + 0.04 * Math.sin(now * 14));
      this.tooMuchText.rotation = Math.sin(now * 7) * 0.04;
      // 工作單抖動
      this.ticketLayer.position.set(8 + (Math.random() - 0.5) * 4, 66 + (Math.random() - 0.5) * 4);
    } else {
      this.tooMuchText.alpha = Math.max(0, this.tooMuchText.alpha - dt * 3);
      this.ticketLayer.position.set(8, 66);
    }
  }

  // ---------- 每幀 ----------
  update(dt) {
    const g = this.game, p = g.player, b = g.boss;
    this.hintCool = (this.hintCool ?? 0) - dt;

    // 玩家
    const pv = this.playerView;
    pv.position.set(p.x, p.y);
    pv.zIndex = p.y;
    pv.body.scale.x = p.facing;
    this.walkT += dt * (p.moving ? 14 : 0);
    pv.body.y = p.moving ? -Math.abs(Math.sin(this.walkT)) * 6 : 0;
    if (p.working && p.working !== 'cooler') pv.body.y = Math.sin(performance.now() / 50) * 2;
    const flash = Math.floor(performance.now() / 250) % 2;
    pv.body.tint = g.stamina < 25 ? (flash ? 0xa0a0c0 : 0xffffff) : g.stress > 75 ? (flash ? 0xffb0b0 : 0xffffff) : 0xffffff;
    if (g.stress > 75 && !p.working) pv.body.x = (Math.random() - 0.5) * 3; else pv.body.x = 0;

    // 老闆
    const bv = this.bossView;
    bv.visible = b.state !== 'inside';
    bv.position.set(b.x, b.y);
    bv.zIndex = b.y;
    bv.body.scale.x = b.facing;
    bv.body.y = b.state === 'out' || b.state === 'back' ? -Math.abs(Math.sin(performance.now() / 90)) * 5 : 0;

    for (const v of [pv, bv]) {
      if (v.bubble) {
        v.bubbleLife -= dt;
        if (v.bubbleLife <= 0) { v.bubble.destroy({ children: true }); v.bubble = null; }
      }
    }

    // 工作進度條
    this.workBar.clear();
    let prog = null;
    if (p.working === 'coffee') prog = g.coffeeProgress;
    else if (p.working && p.working !== 'cooler') {
      const t = g.tasks.find((x) => x.id === p.workTask);
      if (t) prog = t.progress / TASK_TYPES[t.type].work[t.step];
    }
    if (prog !== null) {
      this.workBar.rect(p.x - 40, p.y - 112, 80, 12).fill(0x111111)
        .rect(p.x - 38, p.y - 110, 76 * Math.min(1, prog), 8).fill(g.coffeeBuff > 0 ? 0xffcc80 : 0x4fc3f7);
    }
    if (p.working === 'cooler') {
      this.workBar.rect(p.x - 40, p.y - 112, 80, 12).fill(0x111111).rect(p.x - 38, p.y - 110, 76, 8).fill(0x90caf9);
    }

    // 工作站
    const here = g.stationAt(p.x, p.y);
    this.qHint.visible = !!here && g.candidatesAt(here).length > 1;
    this.qHint.position.set(p.x, p.y - 138);
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 250);
    for (const [id, s] of Object.entries(STATIONS)) {
      const v = this.stationViews[id];
      const n = g.pendingAt(id);
      const active = here === id;
      v.ring.clear()
        .ellipse(s.x, s.y - 4, s.r * 0.9, s.r * 0.45)
        .fill({ color: s.color, alpha: active ? 0.45 : n > 0 ? 0.18 + 0.2 * pulse : 0.12 })
        .stroke({ width: active ? 4 : 2, color: s.color, alpha: active ? 1 : 0.7 });
      v.badge.text = n > 0 ? `×${n}` : '';
    }

    // HUD
    this.clockText.text = `🕘 ${g.clock()}`;
    this.drawMeter(this.meters.perf, g.perf, { danger: g.perf <= 30 });
    this.drawMeter(this.meters.stamina, g.stamina, {
      zoneFrom: TUNE.staminaIdleMax,
      danger: g.stamina <= 25,
      color: g.idle ? 0x90caf9 : g.stamina <= 25 ? 0xef5350 : 0x4fc3f7,
    });
    this.drawMeter(this.meters.stress, g.stress, { danger: g.stress >= 75 });
    this.drawMeter(this.meters.expect, g.expect);
    this.moneyText.text = `$${g.money}`;
    this.buffText.text = g.coffeeBuff > 0 ? `☕ 速度×2 ${Math.ceil(g.coffeeBuff)}s` : '';
    this.idleText.text = g.idle ? '😴 太閒：沒薪水' : g.stamina <= 25 ? '🚑 體力快沒了' : '';

    this.updatePressure(dt);

    this.syncTickets(dt);

    // 飄字
    for (const f of [...this.fx]) {
      f.life -= dt;
      f.obj.y += f.vy * dt;
      f.obj.alpha = Math.min(1, f.life * 2);
      if (f.life <= 0) { f.obj.destroy(); this.fx.splice(this.fx.indexOf(f), 1); }
    }

    // 畫面震動
    if (this.shake > 0) {
      this.shake -= dt;
      this.world.position.set((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10);
    } else this.world.position.set(0, 0);

    // 除錯：碰撞框
    this.debugLayer.clear();
    if (this.debug) {
      for (const [x, y, w, h] of OBSTACLES) this.debugLayer.rect(x, y, w, h).stroke({ width: 2, color: 0xff00ff });
      this.debugLayer.rect(p.x - 12, p.y - 12, 24, 12).stroke({ width: 2, color: 0x00ff00 });
    }
  }
}
