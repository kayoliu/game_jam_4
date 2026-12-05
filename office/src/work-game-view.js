// 共用 3D 工作小遊戲介面。
import { MINIGAME_TASKS, WORK_MINIGAMES, SENIOR_MINIGAMES, filingOffset } from './work-minigames.js';

const CSS = `
    #workGameUi { z-index: 1; }
    #workGame {
      width: 240px; min-height: 74px; box-sizing: border-box; padding: 8px 12px;
      background: #171923; border: 3px solid #090a0e; box-shadow: 3px 3px #0008;
      text-align: center; font-size: 22px; line-height: 24px;
    }
    #workGame[hidden], #workGame [hidden], #workGrade[hidden] { display: none; }
    .work-timing { display: flex; align-items: center; gap: 6px; margin-top: 8px; }
    .work-track { flex: 1; position: relative; height: 22px; background: #333640; border: 2px solid #090a0e; }
    .work-email .work-track { background: linear-gradient(90deg, #dc3a3c 0%, #ffcf42 55%, #51c866 100%); }
    .work-zone, .work-perfect { position: absolute; top: 0; bottom: 0; }
    .work-zone { background: #4caf56; }
    .work-perfect { background: #ffda46; }
    .work-needle {
      position: absolute; top: -5px; bottom: -5px; width: 5px; background: #fff;
      outline: 2px solid #111; transform: translateX(-50%);
    }
    .work-files {
      --sheet-width: 60px; --stack-top: 52px;
      position: relative; height: 76px; margin-top: 5px; overflow: hidden;
    }
    .work-files::before {
      content: ''; position: absolute; top: 22px; left: 50%;
      width: var(--sheet-width); height: calc(var(--stack-top) - 22px);
      box-sizing: border-box; transform: translateX(-50%);
      border-inline: 3px dashed #9ada91; pointer-events: none;
    }
    .work-sheet {
      position: absolute; left: 50%; width: var(--sheet-width); height: 22px; box-sizing: border-box;
      border: 2px solid #564737; background: repeating-linear-gradient(#f8edd2 0 5px, #c2b290 5px 7px);
      box-shadow: 2px 2px #0008;
    }
    .work-stack { top: var(--stack-top); transform: translateX(-50%); box-shadow: 0 4px #b4a183, 0 7px #564737; }
    .work-loose-sheet { top: 0; transform: translate(calc(-50% + var(--paper-offset, 0%)), var(--paper-fall, 0px)); }
    .staff-work { margin-top: 4px; }
    .staff-meter { display: grid; grid-template-columns: 28px 1fr; gap: 6px; align-items: center; font-size: 19px; }
    .staff-meter-track { height: 13px; border: 2px solid #090a0e; background: #333640; }
    .staff-meter-track > div { width: 0; height: 100%; background: #61c873; }
    .staff-meter-track.overheat { outline: 2px solid #ff574f; animation: heat-alert 0.45s steps(2, end) infinite; }
    @keyframes heat-alert { 50% { outline-color: transparent; } }
    @media (prefers-reduced-motion: reduce) { .staff-meter-track.overheat { animation: none; } }
    .staff-instruction { font-size: 16px; line-height: 20px; color: #fbe2a1; }
    #staffTarget { font-size: 18px; line-height: 22px; }
    #staffPapers { min-height: 22px; line-height: 22px; font-size: 18px; color: #f8e7b6; }
    #staffValue { font-variant-numeric: tabular-nums; }
    .work-expense #staffValue {
      margin: 2px 10px; padding: 2px 6px; border: 2px solid #57695d;
      background: #101f18; color: #a8f0b1; font-family: monospace; letter-spacing: 0.12em;
    }
    .senior-work { margin-top: 5px; }
    .senior-status { display: flex; justify-content: space-between; font-size: 19px; font-variant-numeric: tabular-nums; }
    .senior-progress { margin-top: 4px; }
    .senior-progress > div.receding { background: #f06a64; }
    .senior-progress > div.reviewing { background: #e9ba43; }
    .senior-icons { height: 27px; display: flex; gap: 7px; justify-content: center; align-items: center; }
    #workGame .senior-icons[hidden] { display: none; }
    .senior-target { padding: 0 5px; border: 1px solid currentColor; font-size: 17px; }
    .senior-bug { color: #ffb0a6; }
    .senior-program { color: #9cdcff; }
    .senior-file {
      display: inline-grid; place-items: center; width: 28px; height: 22px;
      background: #ebe3cc; border: 2px solid #84795d; color: #247037; font-size: 13px; line-height: 1;
    }
    .senior-file span { border: 1px solid currentColor; padding: 1px; transform: rotate(-10deg); }
    .senior-file.fresh { transform: scale(1.15); }
    .senior-notice { min-height: 20px; font-size: 18px; line-height: 20px; color: #b7edac; }
    .senior-notice.is-stop { color: #ffdc77; font-weight: 800; }
    .senior-notice.is-alert { color: #ff9e97; }
    #workGame.senior-alert { border-color: #d75850; animation: senior-alert 0.35s steps(2, end); }
    @keyframes senior-alert { 50% { border-color: #ffd1cb; } }
    @media (prefers-reduced-motion: reduce) {
      .senior-file.fresh { transform: none; }
      #workGame.senior-alert { animation: none; }
    }
    #workGrade { width: 160px; text-align: center; font-size: 30px; }
`;

const MARKUP = `
    <div id="workGameUi" class="layer">
      <div id="workGame" class="wui" hidden>
        <div id="workGameTitle"></div>
        <div class="work-timing">
          <span class="work-face" aria-label="生氣">😠</span>
          <div class="work-track">
            <div class="work-zone" hidden></div><div class="work-perfect" hidden></div>
            <div class="work-needle"></div>
          </div>
          <span class="work-face" aria-label="開心">😊</span>
        </div>
        <div class="work-files" hidden aria-hidden="true">
          <div class="work-sheet work-stack"></div>
          <div class="work-sheet work-loose-sheet"></div>
        </div>
        <div class="staff-work" hidden>
          <div id="staffReport" hidden>
            <div class="staff-meter"><span aria-label="報告進度">📄</span><div class="staff-meter-track"><div id="reportProgress"></div></div></div>
            <div class="staff-meter"><span aria-label="電腦溫度">🌡️</span><div class="staff-meter-track"><div id="reportHeat"></div></div></div>
          </div>
          <div id="staffCounter" hidden>
            <div id="staffTarget"></div>
            <div id="staffPapers" aria-hidden="true"></div>
            <div id="staffValue"></div>
          </div>
          <div class="staff-instruction"></div>
        </div>
        <div class="senior-work" hidden>
          <div class="senior-status"><span id="seniorValue"></span><span id="seniorTime"></span></div>
          <div id="seniorProgress" class="staff-meter-track senior-progress" hidden><div></div></div>
          <div id="seniorIcons" class="senior-icons" hidden></div>
          <div id="seniorNotice" class="senior-notice"></div>
        </div>
      </div>
      <div id="workGrade" class="wui float" aria-live="polite" hidden></div>
    </div>
`;

export class WorkGameView {
  constructor(view, stage) {
    this.view = view;
    this.game = view.game;
    this.feedback = null;
    this.w = stage.clientWidth;
    this.h = stage.clientHeight;
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);
    stage.insertAdjacentHTML('beforeend', MARKUP);
    const root = stage.querySelector('#workGameUi');
    const $ = (id) => root.querySelector('#' + id);
    this.workGame = $('workGame');
    this.workGameTitle = $('workGameTitle');
    this.workTiming = this.workGame.querySelector('.work-timing');
    this.workNeedle = this.workGame.querySelector('.work-needle');
    this.workFaces = this.workGame.querySelectorAll('.work-face');
    this.workZone = this.workGame.querySelector('.work-zone');
    this.workPerfect = this.workGame.querySelector('.work-perfect');
    this.workFiles = this.workGame.querySelector('.work-files');
    this.workSheet = this.workGame.querySelector('.work-loose-sheet');
    this.staffWork = this.workGame.querySelector('.staff-work');
    this.staffInstruction = this.staffWork.querySelector('.staff-instruction');
    this.staffReport = $('staffReport');
    this.reportProgress = $('reportProgress');
    this.reportHeat = $('reportHeat');
    this.staffCounter = $('staffCounter');
    this.staffTarget = $('staffTarget');
    this.staffPapers = $('staffPapers');
    this.staffValue = $('staffValue');
    this.seniorWork = this.workGame.querySelector('.senior-work');
    this.seniorValue = $('seniorValue');
    this.seniorTime = $('seniorTime');
    this.seniorProgress = $('seniorProgress');
    this.seniorIcons = $('seniorIcons');
    this.seniorNotice = $('seniorNotice');
    this.workGrade = $('workGrade');
  }

  noteHit(e) { if (e.minigame) this.feedback = { ...e, age: 0 }; }

  reset() {
    this.feedback = null;
    this.workGame.hidden = this.workGrade.hidden = true;
  }

  drawStaffWork(m) {
    const type = m.task.type;
    const report = type === 'documentReport';
    this.staffReport.hidden = !report;
    this.staffCounter.hidden = report;
    this.staffInstruction.textContent = !m.ready ? '放開工作鍵後再長按'
      : report ? '長按製作，放開散熱' : '長按增加，放開確認';
    if (report) {
      this.reportProgress.style.width = `${m.progress * 100}%`;
      this.reportHeat.style.width = `${m.heat * 100}%`;
      this.reportHeat.style.background = `hsl(${115 * (1 - m.heat)} 78% 56%)`;
      this.reportHeat.parentElement.classList.toggle('overheat', m.heat >= WORK_MINIGAMES.documentReport.warningHeat);
    } else {
      const printing = type === 'printData';
      this.staffPapers.hidden = !printing;
      this.staffTarget.textContent = printing ? `目標 ${m.task.target} 張` : `目標 $${m.task.target}`;
      this.staffValue.textContent = printing ? `${m.value}/${m.task.target}` : `$${m.value}`;
      if (printing) {
        const rows = WORK_MINIGAMES.printData.targetRange[1];
        this.staffPapers.textContent = '▤'.repeat(Math.min(m.value, rows)) + (m.value > rows ? '…' : '');
      }
    }
  }

  drawSeniorWork(m) {
    const type = m.task.type;
    const isRevision = type === 'reviseAgain';
    const isBugs = type === 'clearBugs';
    const stopped = m.stopUntil > 0;
    const notice = m.elapsed < m.noticeUntil ? m.notice : '';
    const recentPress = m.elapsed - m.lastPress < SENIOR_MINIGAMES.tapFeedbackTime;
    const limit = SENIOR_MINIGAMES.iconLimit;
    const stopLabel = isBugs ? '正常程式' : isRevision ? '老闆確認中' : 'OK，等下一份';
    const goLabel = isBugs ? '連打清除 BUG' : isRevision ? '繼續修改' : '按指定次數蓋章';
    this.workGame.classList.toggle('senior-alert', !!notice);
    this.seniorNotice.classList.toggle('is-stop', stopped);
    this.seniorNotice.classList.toggle('is-alert', !!notice);
    this.seniorNotice.textContent = stopped ? `STOP｜${notice || stopLabel}`
      : notice || (isRevision && m.elapsed >= m.goUntil ? '修改中' : `GO｜${goLabel}`);
    this.seniorTime.textContent = `${(Math.ceil((SENIOR_MINIGAMES.duration - m.elapsed) * 10) / 10).toFixed(1)} 秒`;
    this.seniorProgress.hidden = !isRevision;
    this.seniorIcons.hidden = isRevision;
    if (isRevision) {
      this.seniorValue.textContent = `${Math.floor(m.value)}%`;
      const bar = this.seniorProgress.firstElementChild;
      bar.style.width = `${m.value}%`;
      bar.classList.toggle('receding', !!notice);
      bar.classList.toggle('reviewing', stopped && !notice);
    } else if (isBugs) {
      this.seniorValue.textContent = `剩餘 ${m.value} 隻`;
      const icons = stopped
        ? '<span class="senior-target senior-program">💾 正常程式</span>'
        : '<span class="senior-target senior-bug">🐛 BUG</span>' + '🐛'.repeat(Math.min(limit - 1, m.value - 1));
      if (this.seniorIcons.innerHTML !== icons) this.seniorIcons.innerHTML = icons;
    } else {
      this.seniorValue.textContent = `文件 ${m.value}/${m.target}`;
      const status = stopped ? '<span>OK</span>' : '📄';
      const icons = `<span class="senior-file${recentPress ? ' fresh' : ''}">${status}</span>`
        + `<span>蓋章 ${m.stamps}/${m.stampTargets[m.value]} 次</span>`;
      if (this.seniorIcons.innerHTML !== icons) this.seniorIcons.innerHTML = icons;
    }
  }

  drawWorkGame(dt, head) {
    const m = this.game.minigame;
    const feedback = this.feedback;
    if (feedback) {
      feedback.age += dt;
      if (feedback.age >= 0.9) this.feedback = null;
    }
    const result = m ? null : this.feedback;
    const filingResult = result?.minigame === 'filing' ? result : null;
    const showBoard = m || filingResult;
    const showGrade = result && (!filingResult || filingResult.age >= 0.26);
    this.workGame.hidden = !showBoard;
    this.workGrade.hidden = !showGrade;
    if (!m && !result) return;

    const [x, y] = this.view.project(head);
    const filing = m?.task.type === 'filing' || !!filingResult;
    const staff = !!(m && WORK_MINIGAMES[m.task.type].hold);
    const senior = !!(m && WORK_MINIGAMES[m.task.type].mash);
    const tall = filing || staff || senior;
    const cardBottom = Math.min(410, 66 + Math.ceil(this.game.tasks.length / 7) * 86);
    const left = Math.max(132, Math.min(this.w - 132, x));
    const top = Math.max(cardBottom + (filing ? 34 : 8), Math.min(this.h - (tall ? 296 : 242), y - (tall ? 138 : 94)));
    const position = (el, offset = 0) => {
      el.style.transform = `translate(${left}px, ${top + offset}px) translateX(-50%)`;
    };
    if (showBoard) {
      const type = m?.task.type ?? filingResult.minigame;
      const task = MINIGAME_TASKS[type];
      const filing = type === 'filing';
      this.workGame.className = `wui work-${type}`;
      this.workGameTitle.textContent = `${task.icon} ${task.name}`;
      this.workTiming.hidden = filing || staff || senior;
      this.workFiles.hidden = !filing;
      this.staffWork.hidden = !staff;
      this.seniorWork.hidden = !senior;
      if (senior) {
        this.drawSeniorWork(m);
      } else if (staff) {
        this.drawStaffWork(m);
      } else if (filing) {
        const fall = filingResult ? Math.min(1, filingResult.age / 0.26) : 0;
        const align = filingResult && filingResult.grade !== 'miss' ? Math.max(0, 1 - (filingResult.age - 0.26) / 0.12) : 1;
        const offset = filingOffset(m?.pos ?? filingResult.pos) * Math.min(1, align);
        this.workSheet.style.setProperty('--paper-offset', `${offset * 100}%`);
        this.workSheet.style.setProperty('--paper-fall', `${47 * fall ** 2}px`);
      } else {
        const phone = type === 'client';
        for (const face of this.workFaces) face.hidden = phone;
        this.workZone.hidden = this.workPerfect.hidden = !phone;
        if (phone) {
          const { z0, z1, p0, p1 } = this.game.workGames.minigameZones(m);
          this.workZone.style.left = `${z0 * 100}%`;
          this.workZone.style.width = `${(z1 - z0) * 100}%`;
          this.workPerfect.style.left = `${p0 * 100}%`;
          this.workPerfect.style.width = `${(p1 - p0) * 100}%`;
        }
        this.workNeedle.style.left = `${m.pos * 100}%`;
      }
      position(this.workGame);
    }
    if (showGrade) {
      this.workGrade.textContent = result.reason === 'overheat' ? 'MISS 過熱' : result.grade.toUpperCase();
      this.workGrade.style.color = { perfect: '#ffd54f', good: '#97e88b', miss: '#ff6868' }[result.grade];
      position(this.workGrade, filingResult ? -30 : 12);
    }
  }
}
