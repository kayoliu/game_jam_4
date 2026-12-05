// 遊戲流程：轉動 → 結算 → 工作前進 → 老闆行動 → 下一小時 → 下班商店
import { Container } from 'pixi.js';
import { BAL, TOK, TYPES, BEAM, DAYS, QUIPS, RULES, LAYOUT, TX, W, H } from './config.js';
import { newState, mkTask, nextIntent, target, offerSymbols, pick } from './state.js';
import { Background } from './view/Background.js';
import { Lane } from './view/Lane.js';
import { Hud } from './view/Hud.js';
import { Fx } from './view/Fx.js';
import { Reels } from './view/Reels.js';
import { Overlay } from './view/Overlay.js';
import { Button, sleep } from './ui.js';
import { sfx, audio } from './audio.js';

const GY = LAYOUT.groundY;

export class Game {
  constructor(app) {
    this.app = app;
    this.phase = 'idle'; // idle | spin | busy | over
    this.bg = new Background();
    this.lane = new Lane(app);
    this.hud = new Hud(app);
    this.fx = new Fx(app);
    this.reels = new Reels(app);
    this.overlay = new Overlay();

    const bottom = new Container();
    this.odBtn = new Button({ w: 190, h: 82, label: '多開一個視窗', sub: '多 1 轉輪 · 壓力 +10', size: 18, theme: 'metal', onTap: () => this.toggleOverdrive() });
    this.odBtn.position.set(150, LAYOUT.bottomTop + 14);
    this.bigBtn = new Button({ w: 190, h: 82, label: '工作', size: 28, onTap: () => this.press() });
    this.bigBtn.position.set(930, LAYOUT.bottomTop + 14);
    this.helpBtn = new Button({ w: 52, h: 52, label: '?', size: 22, onTap: () => this.help() });
    this.helpBtn.position.set(1140, LAYOUT.bottomTop + 28);
    this.sndBtn = new Button({ w: 52, h: 52, label: '開', size: 16, onTap: () => { audio.on = !audio.on; this.sndBtn.setLabel(audio.on ? '開' : '關'); } });
    this.sndBtn.position.set(1204, LAYOUT.bottomTop + 28);
    bottom.addChild(this.odBtn, this.bigBtn, this.helpBtn, this.sndBtn);

    app.stage.addChild(this.bg, this.lane, this.hud, this.fx, this.reels, bottom, this.overlay);

    window.addEventListener('keydown', (e) => {
      if (e.code !== 'Space' && e.code !== 'Enter') return;
      e.preventDefault();
      if (this.overlay.open) this.overlay.onConfirm?.();
      else this.press();
    });
  }

  async start() {
    this.newGame();
    await this.overlay.card({
      title: 'TOO MUCH\n社畜拉霸',
      body: '老闆不斷派工作給你，你只有到下班前的時間。\n但你做得越快，老闆就給你越多。',
      rules: RULES,
      btn: '打卡上班',
    });
    sfx.start();
  }

  help() {
    if (this.overlay.open || this.phase !== 'idle') return;
    this.overlay.card({ title: '玩法說明', rules: RULES, btn: '回到工作' });
  }

  newGame() {
    this.S = newState();
    this.lane.clearAll();
    this.startDay();
  }

  startDay() {
    const S = this.S;
    S.hour = BAL.startHour;
    S.doneDay = 0;
    S.od = false;
    this.phase = 'idle';
    if (S.day === 5) S.E += BAL.day5Exp;
    S.tasks.forEach((t) => (t.p = Math.min(BAL.spawnP, t.p + BAL.carryPushBack)));
    const n = 2 + Math.floor(S.day / 2);
    for (let i = 0; i < n; i++) S.tasks.push(mkTask(S, false, BAL.spawnP - (i % 3)));
    S.intent = ['assign', 1];
    this.lane.setBoss(S.day === 5);
    this.reels.build(S.reels, S.bag, S.reels);
    this.refresh();
    this.hud.setLog(S.day === 5 ? '週五：大老闆親自來視察了。' : `週${DAYS[S.day - 1]} 09:00，工作已經排隊走過來了。`);
  }

  refresh() {
    const S = this.S;
    this.hud.update(S);
    this.lane.setIntent(S.intent);
    this.lane.sync(S.tasks);
    this.bg.setHour(S.hour);
    this.bigBtn.setLabel(this.phase === 'spin' ? '停止' : '工作');
    this.bigBtn.setEnabled(this.phase === 'idle' || this.phase === 'spin');
    this.odBtn.setActive(S.od);
    this.odBtn.setEnabled(this.phase === 'idle');
  }

  toggleOverdrive() {
    if (this.phase !== 'idle') return;
    this.S.od = !this.S.od;
    this.reels.build(this.S.reels + (this.S.od ? 1 : 0), this.S.bag, this.S.reels);
    this.refresh();
  }

  press() {
    if (this.overlay.open) return;
    if (this.phase === 'idle') this.spin();
    else if (this.phase === 'spin') this.stopNext();
  }

  spin() {
    const S = this.S;
    this.phase = 'spin';
    this.reels.build(S.reels + (S.od ? 1 : 0), S.bag, S.reels);
    this.reels.spin();
    sfx.spin();
    this.hud.setLog('工作中！按「停止」由左到右停下轉輪。');
    this.refresh();
    clearTimeout(this.auto);
    this.auto = setTimeout(() => { while (this.phase === 'spin') this.stopNext(); }, 8000);
  }

  async stopNext() {
    const i = this.reels.stopNext();
    if (i < 0) return;
    sfx.stop(i);
    if (this.reels.spinning) return;
    clearTimeout(this.auto);
    this.phase = 'busy';
    this.refresh();
    await this.reels.waitStopped();
    await this.resolve();
  }

  /** 結算這一轉 */
  async resolve() {
    const S = this.S;
    const toks = this.reels.results();
    const cnt = {};
    toks.forEach((k) => { if (k !== 'intern') cnt[k] = (cnt[k] || 0) + 1; });
    const best = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0];
    const wild = best ? best[0] : 'code';
    const fin = toks.map((k) => (k === 'intern' ? wild : k));
    const c2 = {};
    fin.forEach((k) => (c2[k] = (c2[k] || 0) + 1));
    const n = fin.length;
    S.turns++;

    const add = Math.max(0, BAL.stressPerReel - S.phones) * n + (S.od ? BAL.overdriveStress : 0) + fin.reduce((s, k) => s + TOK[k].s, 0);
    S.stress = Math.max(0, S.stress + add);
    S.slacked = fin.includes('slack');
    this.refresh();

    // Too much：爆肝
    if (S.stress >= BAL.burnAt) {
      this.fx.banner('爆肝了！');
      sfx.burn();
      S.hp -= BAL.burnDmg;
      S.stress = BAL.burnResetStress;
      S.combo = 0;
      this.lane.playerHurt();
      this.fx.float(TX(0), GY - 150, `考績 -${BAL.burnDmg}`, 0xff6a4a, true);
      this.hud.setLog('Too much！你爆肝趴在桌上，這小時什麼都沒做。');
      this.refresh();
      await sleep(1100);
      return this.afterHour();
    }

    let mult = 1;
    fin.forEach((k) => { if (k === 'coffee') mult *= 1.5; if (k === 'ot') mult *= 2; });
    if (S.stress >= BAL.rageAt) mult *= BAL.rageMult;

    const counts = Object.values(c2);
    if (counts.some((c) => c >= 3)) {
      const all = counts.some((c) => c === n && n >= 3);
      this.fx.banner(all ? '全力衝刺 ×3' : 'COMBO!');
      sfx.combo();
      await sleep(500);
    }

    let worked = 0;
    for (let i = 0; i < n; i++) {
      const k = fin[i];
      const c = c2[k];
      const m = c === n && n >= 3 ? 3 : c >= 3 ? 2 : 1;
      this.reels.highlight(i, true);
      let label = '';
      if (TYPES[k] || k === 'mail') {
        let left = Math.round((k === 'mail' ? BAL.mailWork : BAL.baseWork) * m * mult);
        let hit = 0;
        while (left > 0) {
          const tg = target(S, TYPES[k] ? k : 'any');
          if (!tg) break;
          const d = Math.min(left, tg.need - tg.done);
          tg.done += d;
          left -= d;
          worked += d;
          hit += d;
          const x = this.lane.xOf(tg);
          this.fx.beam(x, BEAM[k]);
          this.lane.hit(tg);
          this.fx.float(x, GY - 170 - (tg.p % 2) * 20, '-' + d);
          sfx.hit(d);
          this.lane.sync(S.tasks);
        }
        label = hit ? `+${hit}` : TYPES[k] ? `沒有${TYPES[k]}` : '空信箱';
      } else if (k === 'coffee') label = '×1.5';
      else if (k === 'ot') label = '加班 ×2';
      else if (k === 'slack') { S.E = Math.max(0, S.E - m); label = '摸魚～'; }
      else if (k === 'blame') {
        const tg = target(S, 'any');
        if (tg) {
          this.fx.float(this.lane.xOf(tg), GY - 200, '甩給同事', 0x8ac8f0, true);
          S.tasks = S.tasks.filter((x) => x !== tg);
          label = '甩鍋';
        } else label = '沒鍋可甩';
      }
      if (toks[i] === 'intern') label = '實習生 ' + label;
      this.reels.pop(i, label);
      sfx.tick(i);
      this.refresh();
      await sleep(260);
    }
    await sleep(250);
    this.reels.list.forEach((_, i) => this.reels.highlight(i, false));

    // 完成的工作：老闆期待值上升，可能當場追加
    const finished = S.tasks.filter((t) => t.done >= t.need);
    S.combo = finished.length ? S.combo + 1 : 0;
    for (const t of finished) {
      this.fx.float(this.lane.xOf(t), GY - 200, '完成！', 0x8ae07a, true);
      S.tasks = S.tasks.filter((x) => x !== t);
      S.E++;
      S.doneAll++;
      S.doneDay++;
      S.gold += BAL.goldPerTask;
      this.refresh();
      this.lane.say(pick(QUIPS));
      sfx.done();
      await sleep(650);
      if (S.E >= BAL.extraTaskAtExp && Math.random() < BAL.extraTaskChance) {
        S.tasks.push(mkTask(S));
        this.lane.say('那這個也交給你');
        sfx.assign();
        this.refresh();
        await sleep(600);
      }
    }
    this.hud.setLog(`這小時推進了 ${worked} 點工作${finished.length ? `，完成 ${finished.length} 份（老闆期待值上升）` : ''}${S.stress >= BAL.rageAt ? '，拚命模式中' : ''}。`);
    await this.afterHour();
  }

  /** 工作往前走一格、逾期扣分、老闆行動、時間 +1 */
  async afterHour() {
    const S = this.S;
    this.refresh();
    await sleep(250);
    S.tasks.forEach((t) => t.p--);
    this.refresh();
    await sleep(480);
    const late = S.tasks.filter((t) => t.p <= 0);
    for (const t of late) {
      S.tasks = S.tasks.filter((x) => x !== t);
      S.hp -= BAL.missDmg;
      this.lane.playerHurt();
      this.fx.float(TX(0), GY - 150, `逾期 -${BAL.missDmg}`, 0xff6a4a, true);
      sfx.hurt();
      this.refresh();
      await sleep(450);
    }

    const [type, v] = S.intent;
    await this.lane.bossAct();
    if (type === 'assign') {
      for (let i = 0; i < v; i++) S.tasks.push(mkTask(S));
      this.lane.say(v > 1 ? `這 ${v} 份也麻煩你` : '這份麻煩你');
      sfx.assign();
    } else if (type === 'rush') {
      S.tasks.push(mkTask(S, true));
      this.lane.say('這個很急！');
      sfx.rush();
    } else if (type === 'meeting') {
      S.stress += BAL.meetingStress;
      this.lane.say('來開個會');
      sfx.meeting();
    } else if (type === 'patrol') {
      if (S.slacked) {
        S.hp -= BAL.patrolDmg;
        this.lane.say('你在摸魚？');
        this.lane.playerHurt();
        this.fx.float(TX(0), GY - 150, `考績 -${BAL.patrolDmg}`, 0xff6a4a, true);
        sfx.hurt();
      } else this.lane.say('嗯，還算認真');
    } else this.lane.say('（滑手機中）');
    this.refresh();
    await sleep(800);

    if (S.hp <= 0) return this.over(false);
    S.hour++;
    S.intent = nextIntent(S);
    S.od = false;
    S.slacked = false;
    if (S.stress >= BAL.burnAt) S.stress = BAL.burnAt - 1;
    if (S.hour >= BAL.startHour + BAL.hoursPerDay) return this.endDay();
    this.phase = 'idle';
    this.refresh();
    if (late.length) this.hud.setLog(`有 ${late.length} 份工作逾期，考績被扣了。`);
  }

  async endDay() {
    const S = this.S;
    const pay = BAL.payBase + BAL.payPerTask * S.doneDay;
    S.gold += pay;
    this.phase = 'over';
    this.fx.banner('下班！', 0xffd070);
    sfx.win();
    this.refresh();
    await sleep(1200);
    if (S.day >= 5) return this.over(true);
    S.stress = Math.max(0, S.stress - BAL.nightRelief - 15 * S.gym);
    S.E = Math.max(0, S.E - BAL.nightExpDrop);
    await this.overlay.card({
      title: `週${DAYS[S.day - 1]}下班`,
      body: `今天完成 ${S.doneDay} 份，領到薪水 ${pay}$。\n還有 ${S.tasks.length} 份工作會留到明天。`,
      btn: '去商店',
    });
    const items = offerSymbols(S).map((k) => ({ k, sold: false }));
    await this.overlay.shop(S, items, () => this.refresh());
    S.day++;
    this.startDay();
  }

  async over(win) {
    const S = this.S;
    this.phase = 'over';
    this.refresh();
    if (win) {
      await this.overlay.card({
        title: '你撐過了這一週！',
        body: `這週完成 ${S.doneAll} 份工作，老闆期待值 ${S.E}。\n老闆很滿意，所以下週的工作會更多。\n下週一見。`,
        btn: '再來一週',
      });
    } else {
      await this.overlay.card({
        title: '你被開除了',
        body: `週${DAYS[S.day - 1]} ${S.hour}:00，考績歸零。\n這週完成了 ${S.doneAll} 份工作，路上還有 ${S.tasks.length} 份正走過來。`,
        btn: '重新投履歷',
      });
    }
    this.newGame();
  }
}
