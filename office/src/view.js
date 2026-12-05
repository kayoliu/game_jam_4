// PixiJS 畫面：讀 Game 的狀態來畫，並把 events 播成演出。
import { Application, Assets, Container, Graphics, Sprite, Text } from 'https://cdn.jsdelivr.net/npm/pixi.js@8/dist/pixi.min.mjs';
import { W, H, STATIONS, TASK_TYPES, OBSTACLES, TUNE, URGENCY, BOSS_DOOR, UPGRADES, COWORKERS, TRAITS } from './game.js';
import { sfx } from './sfx.js';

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

    // 同事：可以甩鍋的對象，頭上顯示怨氣
    this.coworkerViews = {};
    for (const c of COWORKERS) {
      const pal = { ...PLAYER_PAL, h: c.hair, w: c.shirt, t: c.shirt };
      const v = makeCharacter(PLAYER_ROWS, pal, 5);
      v.position.set(c.x, c.y);
      v.zIndex = c.y;
      const ring = new Graphics().ellipse(0, 0, c.r, c.r * 0.45).stroke({ width: 3, color: 0xce93d8, alpha: 0.6 });
      v.addChildAt(ring, 0);
      const tr = TRAITS[c.trait];
      const name = txt(`${tr.icon} ${c.name}・${tr.label}`, 16, 0xffffff, { stroke: { color: 0x111111, width: 4 } });
      name.anchor.set(0.5, 0);
      name.y = 8;
      const grudge = txt('', 20, 0xffffff, { stroke: { color: 0x111111, width: 4 } });
      grudge.anchor.set(0.5, 0);
      grudge.y = 30;              // 名字下面：頭上會被對話泡泡擋住
      v.addChild(name, grudge);
      v.grudge = grudge;
      v.ring = ring;
      this.chars.addChild(v);
      this.coworkerViews[c.id] = v;
    }

    // 工作進度條（頭上）
    this.workBar = new Graphics();
    this.fxLayer = new Container();
    this.qHint = txt('Q 換一份', 16, 0xffffff, { stroke: { color: 0x111111, width: 4 } });
    this.qHint.anchor.set(0.5, 0);
    this.particleLayer = new Graphics();
    this.particles = [];
    this.doorWarn = txt('❗', 64, 0xff1744, { stroke: { color: 0xffffff, width: 6 } });
    this.doorWarn.anchor.set(0.5);
    this.doorWarn.visible = false;
    this.passHint = txt('', 17, 0xf3e5f5, { stroke: { color: 0x4a148c, width: 5 } });
    this.passHint.anchor.set(0.5, 1);
    this.passHint.visible = false;
    this.world.addChild(this.workBar, this.qHint, this.passHint, this.particleLayer, this.doorWarn, this.fxLayer);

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

    this.clockText = txt('週一 09:00', 24, 0xffffff);
    this.clockText.position.set(14, 15);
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

    // 連擊（右側）
    this.comboBox = new Container();
    this.comboBox.position.set(W - 20, 250);
    this.comboText = txt('', 46, 0xffeb3b, { stroke: { color: 0x3e1b00, width: 8 }, fontStyle: 'italic' });
    this.comboText.anchor.set(1, 0.5);
    this.comboSub = txt('', 20, 0xffffff, { stroke: { color: 0x111111, width: 5 } });
    this.comboSub.anchor.set(1, 0);
    this.comboSub.y = 30;
    this.comboBar = new Graphics();
    this.comboBox.addChild(this.comboText, this.comboSub, this.comboBar);
    this.app.stage.addChild(this.comboBox);

    // 時段橫幅（午休 / 下午衝刺 / 波次）
    this.banner = txt('', 52, 0xffffff, { stroke: { color: 0x111111, width: 9 } });
    this.banner.anchor.set(0.5);
    this.banner.position.set(W / 2, 250);
    this.banner.alpha = 0;
    this.app.stage.addChild(this.banner);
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
    const refuse = txt('X 推掉', 15, 0xffffff, { stroke: { color: 0x8e24aa, width: 5 } });
    refuse.anchor.set(1, 0);
    refuse.position.set(166, 32);
    refuse.visible = false;
    c.refuse = refuse;
    if (task.from) {
      const back = txt('😠 被丟回', 14, 0x8e24aa);
      back.position.set(96, 34);
      c.addChild(back);
    }
    c.focus = focus;
    c.pause = pause;
    // 爛攤子：逾期後冒煙倒數，只能拿去甩鍋
    const mess = txt('', 16, 0xffffff, { stroke: { color: 0xb71c1c, width: 5 } });
    mess.position.set(10, 33);
    mess.visible = false;
    c.mess = mess;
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
    c.addChild(title, steps, bar, pause, refuse, mess, focus);
    c.stepTexts = stepTexts;
    c.steps = steps;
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
    const refusable = new Set(g.refusable.map((t) => t.id));
    const ordered = [...g.tasks].sort((a, b) => (b.mess ? 1 : 0) - (a.mess ? 1 : 0) || b.urgency - a.urgency || a.timeLeft - b.timeLeft);
    const blink = Math.floor(performance.now() / 200) % 2;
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
      const prog = t.progress / g.needHits(t);
      c.bar.clear()
        .rect(0, 0, 156, 9).fill(0x3b3326)
        .rect(1, 1, 154 * ratio, 7).fill(col)
        .rect(0, -5, 156 * prog, 3).fill(0x2196f3);
      const isFocus = focus && focus.id === t.id;
      c.focus.visible = !!isFocus;
      c.pause.visible = !isFocus && (t.progress > 0 || t.step > 0);
      c.refuse.visible = refusable.has(t.id);
      if (c.refuse.visible) c.refuse.scale.set(1 + 0.08 * Math.sin(performance.now() / 70));
      c.bg.tint = ratio < 0.25 && blink ? 0xffb0b0 : 0xffffff;
      c.steps.visible = !t.mess;
      c.mess.visible = !!t.mess;
      if (t.mess) {
        const left = Math.max(0, t.messLeft);
        c.mess.text = `🔥 爛攤子 ${left.toFixed(1)}s 快甩鍋！`;
        c.bar.clear()
          .rect(0, 0, 156, 9).fill(0x3b3326)
          .rect(1, 1, 154 * (left / TUNE.messTime), 7).fill(blink ? 0xff6d00 : 0xd50000);
        c.bg.tint = blink ? 0xff8a80 : 0xbcaaa4;
        c.pause.visible = false;
        c.refuse.visible = false;
        c.x += (Math.random() - 0.5) * 2;
      }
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
    this.cards = new Container();
    o.addChild(this.overTitle, this.overBody, this.cards);
    this.overlay = o;
    this.app.stage.addChild(o);
    this.onChoose = null; // main.js 設定：點卡片時呼叫
    this.showIntro();
  }

  setOverlay(title, lines, bodyY = 290, lineHeight = 40) {
    this.overlay.visible = true;
    this.bannerLife = 0;
    this.banner.alpha = 0;
    this.tooMuchText.alpha = 0;
    this.cards.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.overTitle.text = title;
    this.overTitle.y = bodyY - 70;
    this.overBody.style.lineHeight = lineHeight;
    this.overBody.text = lines.join('\n');
    this.overBody.y = bodyY;
  }

  upgradeIcons() {
    const g = this.game;
    return g.upgrades.length ? g.upgrades.map((id) => UPGRADES[id].icon).join(' ') : '（還沒有）';
  }

  // 上班前：第一次顯示完整說明，之後顯示今天的狀況
  showIntro() {
    const g = this.game;
    const first = g.week === 1 && g.day === 1;
    const title = `${g.week > 1 ? `第 ${g.week} 週　` : ''}${g.dayName}${g.friday ? '：大老闆視察日' : ''}`;
    const lines = first ? [
      '方向鍵 / WASD 移動　　在工作站上看準時機按 空白鍵：綠區 = 1 下，金區 PERFECT = 2 下',
      'Q 換一份做（進度保留）　　工作有 普通 / ⚡急 / 🔥超急，越急薪水越高、逾期罰越重',
      '🙅 老闆剛丟完、還沒回辦公室時按 X 當面推掉（越推扣越多考績，但老闆期待會降）',
      '🙋 站到同事旁邊按 空白鍵 甩鍋（Q 選哪份）：怨氣滿了他會丟回 ⚡急件，老闆在外面看到會被抓',
      `🔥 逾期的工作會變成爛攤子冒煙 ${TUNE.messTime} 秒，這時甩給同事就由他背鍋（怨氣 +${TUNE.messGrudge}），不然扣你考績`,
      ...COWORKERS.map((c) => `${TRAITS[c.trait].icon} ${c.name}・${TRAITS[c.trait].label}：${TRAITS[c.trait].desc}`),
      '💻 寫程式　📄 報告 = 電腦 › 印表機 › 交給老闆　📞 接電話',
      '老闆門上出現 ❗ = 下一波要來了。兩波之間是摸魚時機（按住 💧），被看到扣考績',
      '連續完成 = COMBO：薪水 ×1.5 / ×2 / ×3，但老闆期待也一起漲',
      '壓力 100 → 崩潰　體力 0 → 送醫院　體力太高 = 太閒沒薪水　☕ 咖啡：每下算兩下',
      '撐過週一到週五，週五下班挑一個升級（永久有效）。考績整週累計。',
      '',
      '按 空白鍵 開始上班',
    ] : [
      g.week > 1 && g.day === 1 ? '週末過完了。又是週一，而且老闆記得你上週有多能幹。' : '',
      g.friday ? '😈 大老闆來視察：沒有午休，12:00 起就是衝刺，每波更多、截止更短'
        : g.diff.waveExtra > 0 ? `😓 今天每波多 ${g.diff.waveExtra} 份，老闆出現得更頻繁` : '😓 比昨天更忙一點：老闆出現得更頻繁、截止更短',
      `老闆期待起始 ${Math.round(g.expect)}%　　考績 ${Math.round(g.perf)}　　體力 ${Math.round(g.stamina)}　　壓力 ${Math.round(g.stress)}`,
      `你的裝備：${this.upgradeIcons()}`,
      '',
      '按 空白鍵 上班',
    ];
    this.setOverlay(title, lines, first ? 140 : 320, first ? 34 : 40);
  }

  // 下班：結算 + 三選一
  showShop() {
    const g = this.game;
    const weekDone = g.friday;
    this.setOverlay(weekDone ? `🎉 撐過一整週了！` : `🎉 ${g.dayName} 18:00 下班！`, [
      `今天薪水 $${g.money}　（累計 $${g.totalMoney}）　　完成 ${g.doneCount} 份　最高連擊 ${g.maxCombo}　PERFECT ${g.perfects}`,
      `考績 ${Math.round(g.perf)}　　老闆期待 ${Math.round(g.expect)}%${g.expect > 60 ? '（老闆很滿意，明天會更多）' : ''}`,
      weekDone ? '週末到了……但下週一還是會來。' : '',
      g.offer.length ? '挑一個帶到明天（按 1 / 2 / 3 或點卡片）' : `升級在週五下班才有（還有 ${5 - g.day} 天）　　按 空白鍵 回家睡覺`,
    ], 150);
    g.offer.forEach((id, i) => {
      const u = UPGRADES[id];
      const c = new Container();
      const cw = 330, ch = 300;
      c.position.set(W / 2 + (i - 1) * (cw + 30) - cw / 2, 360);
      const bg = new Graphics().roundRect(0, 0, cw, ch, 14).fill(0xf5ecd2).stroke({ width: 5, color: 0x3b3326 });
      const key = txt(`${i + 1}`, 26, 0xffffff, { stroke: { color: 0x3b3326, width: 6 } });
      key.position.set(16, 10);
      const icon = txt(u.icon, 64);
      icon.anchor.set(0.5, 0);
      icon.position.set(cw / 2, 26);
      const name = txt(u.name, 30, 0x2a2318);
      name.anchor.set(0.5, 0);
      name.position.set(cw / 2, 116);
      const good = txt(`✔ ${u.good}`, 20, 0x2e7d32, { wordWrap: true, wordWrapWidth: cw - 36, align: 'center', breakWords: true });
      good.anchor.set(0.5, 0);
      good.position.set(cw / 2, 170);
      const bad = txt(g.offerJackpot ? '🎉 大獎：免代價！' : `✘ ${u.bad}`, 20, 0xc62828, { wordWrap: true, wordWrapWidth: cw - 36, align: 'center', breakWords: true });
      bad.anchor.set(0.5, 0);
      bad.position.set(cw / 2, 232);
      c.addChild(bg, key, icon, name, good, bad);
      c.eventMode = 'static';
      c.cursor = 'pointer';
      c.on('pointerover', () => { bg.tint = 0xfff3b0; c.y = 350; });
      c.on('pointerout', () => { bg.tint = 0xffffff; c.y = 360; });
      c.on('pointertap', () => this.onChoose?.(i));
      this.cards.addChild(c);
    });
  }

  // 輸了：整輪結束
  showLose(result) {
    const g = this.game;
    const titles = { fired: '📦 你被開除了', hospital: '🚑 體力耗盡，被送進醫院', breakdown: '🤯 壓力爆表，精神崩潰' };
    const survived = g.level;
    this.setOverlay(titles[result], [
      `倒在第 ${g.week} 週 ${g.dayName} ${g.clock()}　　總共撐過 ${survived} 天`,
      `累計薪水 $${g.totalMoney + g.money}　　今天完成 ${g.doneCount} 份　最高連擊 ${g.maxCombo}`,
      `考績 ${Math.round(g.perf)}　　體力 ${Math.round(g.stamina)}　　壓力 ${Math.round(g.stress)}　　老闆期待 ${Math.round(g.expect)}%`,
      `裝備：${this.upgradeIcons()}`,
      '',
      '按 空白鍵 從週一重新開始',
    ]);
  }

  showStart() { this.showIntro(); }

  showGameOver(result) {
    if (result === 'win') this.showShop();
    else this.showLose(result);
  }

  hideOverlay() {
    this.overlay.visible = false;
    this.cards.removeChildren().forEach((c) => c.destroy({ children: true }));
  }

  // 同事頭上的狀態：怨氣格、手上的工作、崩潰倒數
  coworkerStatus(c) {
    if (c.out > 0) return `💥 崩潰中 ${Math.ceil(c.out)}s`;
    const grudge = c.grudgeMax === Infinity ? '' : (c.grudge > 0 ? '😠'.repeat(c.grudge) + '·'.repeat(c.grudgeMax - c.grudge) : '');
    const pile = c.pile.length ? `📄${c.pile.length}${c.tr.breakAt ? `/${c.tr.breakAt}` : ''}` : '';
    return [grudge, pile].filter(Boolean).join(' ');
  }

  // ---------- 演出 ----------
  floatText(x, y, text, color) {
    const t = txt(text, 24, color, { stroke: { color: 0x111111, width: 5 } });
    t.anchor.set(0.5);
    t.position.set(x, y);
    this.fxLayer.addChild(t);
    this.fx.push({ obj: t, life: 1.2, vy: -50 });
  }

  say(who, text, color, textColor) {
    const view = who === 'boss' ? this.bossView : who === 'player' ? this.playerView : this.coworkerViews[who];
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
        case 'hit': {
          const s = STATIONS[e.station];
          if (e.grade === 'perfect') {
            sfx.perfect();
            this.floatText(p.x, p.y - 160, 'PERFECT!', 0xffd54f);
            this.burst(p.x, p.y - 130, 0xffd54f, 8, 200);
            this.hitstop = 0.05;
          } else if (e.grade === 'good') {
            sfx.good();
            this.burst(p.x, p.y - 130, s.color, 4, 140);
          } else {
            sfx.miss();
            this.floatText(p.x, p.y - 160, 'MISS', 0xef5350);
            this.shake = Math.max(this.shake ?? 0, 0.1);
          }
          break;
        }
        case 'taskDone':
          sfx.done(e.mult);
          this.burst(p.x, p.y - 60, 0xffffff, 16, 320);
          this.hitstop = 0.08;
          if (e.pay > 0) this.floatText(p.x, p.y - 190, `+$${e.pay}${e.mult > 1 ? ` (×${e.mult})` : ''}  壓力↓`, 0x9ccc65);
          else this.floatText(p.x, p.y - 190, '😴 太閒了，沒有獎勵', 0x90caf9);
          if (e.combo >= 2) this.comboPop = 0.25;
          break;
        case 'stepDone': sfx.step(); this.floatText(p.x, p.y - 160, '✔ 下一步', 0x4fc3f7); break;
        case 'taskFailed':
          sfx.fail();
          this.floatText(W / 2, 200, `${TASK_TYPES[e.task.type].icon} 逾期！考績 -${Math.round(TUNE.failPerf * URGENCY[e.task.urgency].fail)}`, 0xef5350);
          this.shake = 0.3;
          break;
        case 'comboTier':
          sfx.combo();
          this.showBanner(e.mult >= 2 ? `🔥 HOT STREAK ×${e.mult}` : `COMBO ×${e.mult}`, 0xffa726, 1.4);
          break;
        case 'comboBreak':
          sfx.comboBreak();
          this.floatText(W - 140, 320, `${e.combo} COMBO 中斷`, 0x90a4ae);
          break;
        case 'bossWarn': sfx.warn(); break;
        case 'phase':
          sfx.phase();
          if (e.phase === 'lunch') this.showBanner('🍱 12:00 午休：老闆出去吃飯了', 0x81c784, 2.2);
          if (e.phase === 'afternoon') this.showBanner('😤 13:00 老闆回來了', 0xffffff, 1.8);
          if (e.phase === 'rush') this.showBanner('😈 15:00 下午衝刺！每波更多', 0xff5252, 2.2);
          break;
        case 'bossSay':
          sfx.bossDrop();
          this.say('boss', e.text, 0xffffff, 0x111111);
          this.floatText(g.boss.x, g.boss.y - 140, `第 ${e.wave} 波 +${e.count} 份`, 0xffa726);
          this.burst(g.boss.x, g.boss.y - 80, 0xf5ecd2, 6 + e.count * 3, 300);
          this.shake = Math.max(this.shake ?? 0, 0.18);
          break;
        case 'focus': {
          const t = g.focusTask();
          if (t) this.say('player', `先做 ${URGENCY[t.urgency].icon}${TASK_TYPES[t.type].name}`, 0xe3f2fd, 0x0d47a1);
          break;
        }
        case 'tooMuch': sfx.tooMuch(); this.tooMuchPop = 0.6; this.shake = 0.35; break;
        case 'bossOut': this.say('boss', '喂！', 0xffffff, 0x111111); break;
        case 'refused':
          sfx.comboBreak();
          this.say('player', '這個我做不了', 0xf3e5f5, 0x4a148c);
          this.say('boss', e.text, 0xffffff, 0x111111);
          this.floatText(g.boss.x, g.boss.y - 170, `推掉 ${TASK_TYPES[e.task.type].icon}  考績 -${e.perf}  期待↓`, 0xce93d8);
          break;
        case 'passed': {
          const cv = this.coworkerViews[e.coworker.id];
          sfx.step();
          this.burst(cv.x, cv.y - 60, e.mess ? 0x616161 : 0xf5ecd2, e.mess ? 14 : 8, 220);
          if (e.text) this.say(e.coworker.id, e.text, e.mess ? 0xffcdd2 : 0xffffff, e.mess ? 0x8b0000 : 0x333333);
          this.floatText(cv.x, cv.y - 150, e.mess ? `🔥 爛攤子 → ${e.coworker.name} 背鍋` : `甩鍋 ${TASK_TYPES[e.task.type].icon} → ${e.coworker.name}`, e.mess ? 0xff8a65 : 0xce93d8);
          break;
        }
        case 'snitch': {
          const cv = this.coworkerViews[e.coworker.id];
          sfx.caught();
          this.say(e.coworker.id, e.text, 0xfff9c4, 0x6d4c41);
          this.floatText(cv.x, cv.y - 175, `🤭 被告狀！考績 -${e.perf}  老闆期待↑`, 0xffb74d);
          break;
        }
        case 'coworkerBreak': {
          const cv = this.coworkerViews[e.coworker.id];
          sfx.tooMuch();
          this.say(e.coworker.id, e.text, 0xffcdd2, 0x8b0000);
          this.burst(cv.x, cv.y - 60, 0xf5ecd2, 24, 420);
          this.showBanner(`💥 ${e.coworker.name} 崩潰了！丟回 ${e.count} 份 ⚡急件`, 0xff8a65, 2);
          this.shake = 0.4;
          break;
        }
        case 'rookieFail': {
          const cv = this.coworkerViews[e.coworker.id];
          sfx.warn();
          this.say(e.coworker.id, e.text, 0xffffff, 0x333333);
          this.burst(cv.x, cv.y - 60, 0x616161, 12, 240);
          this.floatText(cv.x, cv.y - 175, `🐣 ${e.coworker.name} 搞砸了：🔥爛攤子飛回來`, 0xff7043);
          break;
        }
        case 'messStart':
          sfx.warn();
          this.floatText(p.x, p.y - 170, `🔥 ${TASK_TYPES[e.task.type].name} 搞砸了！${TUNE.messTime} 秒內甩給同事`, 0xff7043);
          this.shake = Math.max(this.shake ?? 0, 0.15);
          break;
        case 'grudgeBurst': {
          const cv = this.coworkerViews[e.coworker.id];
          sfx.tooMuch();
          this.say(e.coworker.id, e.text, 0xffcdd2, 0x8b0000);
          this.burst(cv.x, cv.y - 60, 0xf5ecd2, 20, 380);
          this.showBanner(`😠 ${e.coworker.name} 丟回 ${e.count} 份 ⚡急件！`, 0xce93d8, 1.8);
          this.shake = 0.35;
          break;
        }
        case 'passCaught':
          sfx.caught();
          this.say('boss', '自己的工作自己做！', 0xffcdd2, 0x8b0000);
          this.floatText(p.x, p.y - 150, `甩鍋被抓 考績 -${e.perf ?? TUNE.passCaughtPerf}`, 0xef5350);
          this.shake = 0.25;
          break;
        case 'caught':
          sfx.caught();
          this.say('boss', '又在摸魚？', 0xffcdd2, 0x8b0000);
          this.floatText(p.x, p.y - 110, '考績 -8', 0xef5350);
          break;
        case 'coffee': sfx.coffee(); this.floatText(p.x, p.y - 110, '☕ 每下算兩下！', 0xffcc80); break;
        case 'phoneRing': sfx.phone(); this.floatText(STATIONS.phone.x, STATIONS.phone.y - 70, '📞 鈴鈴鈴！', 0x81c784); break;
        case 'gameOver': (e.result === 'win' ? sfx.win : sfx.lose)(); break;
        case 'hint':
          if (!this.hintCool || this.hintCool <= 0) { this.say('player', e.text, 0xffffff, 0x333333); this.hintCool = 1.2; }
          break;
      }
    }
  }

  showBanner(text, color = 0xffffff, life = 1.6) {
    this.banner.text = text;
    this.banner.style.fill = color;
    this.bannerLife = life;
  }

  burst(x, y, color, n = 12, speed = 260) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.8);
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 160, life: 0.6 + Math.random() * 0.4, color, size: 6 + Math.random() * 6 });
    }
  }

  updateParticles(dt) {
    const g = this.particleLayer;
    g.clear();
    for (const q of [...this.particles]) {
      q.life -= dt;
      if (q.life <= 0) { this.particles.splice(this.particles.indexOf(q), 1); continue; }
      q.vy += 700 * dt;
      q.x += q.vx * dt; q.y += q.vy * dt;
      g.rect(q.x, q.y, q.size, q.size * 1.3).fill({ color: q.color, alpha: Math.min(1, q.life * 2) });
    }
    // 橫幅
    if (this.bannerLife > 0) {
      this.bannerLife -= dt;
      this.banner.alpha = Math.min(1, this.bannerLife * 2);
      this.banner.scale.set(1 + Math.max(0, this.bannerLife - 1.3) * 1.5);
    } else this.banner.alpha = 0;
  }

  updateCombo(dt) {
    const g = this.game;
    const show = g.combo >= 2;
    this.comboBox.visible = show;
    if (!show) return;
    const mult = g.comboMult;
    this.comboText.text = `${g.combo} COMBO`;
    this.comboText.style.fill = mult >= 3 ? 0xff5252 : mult >= 2 ? 0xffa726 : mult > 1 ? 0xffeb3b : 0xffffff;
    this.comboSub.text = mult > 1 ? `${mult >= 2 ? '🔥 HOT STREAK ' : ''}薪水 ×${mult}　老闆期待 ×${mult}` : '再 1 份 → 薪水 ×1.5';
    this.comboPop = Math.max(0, (this.comboPop ?? 0) - dt);
    this.comboText.scale.set(1 + this.comboPop * 1.5);
    const ratio = Math.max(0, g.comboTimer / TUNE.comboKeep);
    this.comboBar.clear().rect(-220, 58, 220, 8).fill(0x111111).rect(-220, 58, 220 * ratio, 8).fill(ratio < 0.3 ? 0xef5350 : 0xffeb3b);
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

    // 同事：怨氣、甩鍋提示
    const near = g.coworkerAt(p.x, p.y);
    for (const c of g.coworkers) {
      const v = this.coworkerViews[c.id];
      v.grudge.text = this.coworkerStatus(c);
      const full = c.out <= 0 && (c.grudge >= c.grudgeMax - 1 || (c.tr.breakAt && c.pile.length >= c.tr.breakAt - 1));
      v.grudge.scale.set(full ? 1 + 0.12 * Math.sin(performance.now() / 60) : 1);
      v.body.x = full || c.out > 0 ? (Math.random() - 0.5) * (c.out > 0 ? 4 : 2) : 0;
      v.body.alpha = c.out > 0 ? 0.55 : 1;
      v.ring.alpha = near && near.id === c.id ? 1 : 0.35;
    }

    for (const v of [pv, bv, ...Object.values(this.coworkerViews)]) {
      if (v.bubble) {
        v.bubbleLife -= dt;
        if (v.bubbleLife <= 0) { v.bubble.destroy({ children: true }); v.bubble = null; }
      }
    }

    // 頭上：計時條（工作站）或進度條（咖啡 / 摸魚）
    this.workBar.clear();
    const m = g.meter;
    if (m) {
      const t = g.tasks.find((x) => x.id === m.taskId);
      const bw = 150, bh = 20, bx = p.x - bw / 2, by = p.y - 132;
      const { z0, z1, p0, p1 } = g.meterZones(m);
      const locked = m.lock > 0;
      this.workBar
        .rect(bx - 3, by - 3, bw + 6, bh + 6).fill(0x111111)
        .rect(bx, by, bw, bh).fill(locked ? 0x5d1f1f : 0x2b2f3a)
        .rect(bx + z0 * bw, by, (z1 - z0) * bw, bh).fill(0x43a047)
        .rect(bx + p0 * bw, by, (p1 - p0) * bw, bh).fill(0xffd54f)
        .rect(bx + m.pos * bw - 2, by - 6, 4, bh + 12).fill(0xffffff);
      // 這一步還要幾下
      if (t) {
        const need = g.needHits(t);
        for (let i = 0; i < need; i++) {
          this.workBar.circle(p.x - (need - 1) * 9 + i * 18, by + bh + 14, 6)
            .fill(i < t.progress ? 0x4fc3f7 : 0x111111).stroke({ width: 2, color: 0xffffff });
        }
      }
    } else if (p.working === 'coffee' || p.working === 'cooler') {
      const prog = p.working === 'coffee' ? g.coffeeProgress / 0.8 : 1;
      this.workBar.rect(p.x - 40, p.y - 112, 80, 12).fill(0x111111)
        .rect(p.x - 38, p.y - 110, 76 * Math.min(1, prog), 8).fill(p.working === 'coffee' ? 0xffcc80 : 0x90caf9);
    }
    this.qHint.position.set(p.x, p.y - (m ? 160 : 138));
    this.passHint.visible = false;
    if (near && g.started && !g.over) {
      const ft = g.focusTask();
      this.passHint.visible = true;
      this.passHint.text = near.out > 0 ? `💥 ${near.name}崩潰中，不收` : !ft ? '手上沒工作' : g.boss.state !== 'inside' ? '⚠ 老闆在看！'
        : ft.mess ? `空白鍵 甩爛攤子 🔥${TASK_TYPES[ft.type].name}（怨氣 +${TUNE.messGrudge}）` : `空白鍵 甩鍋 ${URGENCY[ft.urgency].icon}${TASK_TYPES[ft.type].name}`;
      this.passHint.position.set(p.x, p.y - 142);
    }

    // 老闆門預告
    const warn = b.state === 'inside' && b.warned;
    this.doorWarn.visible = warn;
    if (warn) {
      const k = performance.now() / 1000;
      this.doorWarn.position.set(BOSS_DOOR.x + Math.sin(k * 60) * 4, 120 + Math.sin(k * 8) * 6);
      this.doorWarn.scale.set(1 + 0.15 * Math.sin(k * 16));
    }

    // 手上有爛攤子：頭上冒黑煙
    this.smokeT = (this.smokeT ?? 0) - dt;
    if (g.started && !g.over && this.smokeT <= 0 && g.tasks.some((t) => t.mess)) {
      this.smokeT = 0.12;
      this.particles.push({ x: p.x + (Math.random() - 0.5) * 30, y: p.y - 110, vx: (Math.random() - 0.5) * 40, vy: -260, life: 0.7, color: Math.random() < 0.3 ? 0xff7043 : 0x555555, size: 8 + Math.random() * 6 });
    }

    this.updateCombo(dt);
    this.updateParticles(dt);

    // 工作站
    const here = g.here();
    this.qHint.visible = !!here && g.candidatesAt(here).length > 1;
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
    this.clockText.text = `${g.dayName} ${g.clock()}`;
    this.drawMeter(this.meters.perf, g.perf, { danger: g.perf <= 30 });
    this.drawMeter(this.meters.stamina, g.stamina, {
      zoneFrom: TUNE.staminaIdleMax + g.mod.idleMax,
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
