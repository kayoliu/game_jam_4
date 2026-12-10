// 共用 3D 工作小遊戲介面。
import { MINIGAME_TASKS, WORK_MINIGAMES, SENIOR_MINIGAMES, FILE_CATEGORIES,
  expenseNearTarget, filingOffset } from './work-minigames.js';

const PANEL_GAP = 8;
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

const CSS = `
    #workGameUi { z-index: 1; }
    #workGame {
      width: 216px; height: 184px; box-sizing: border-box; padding: 8px 10px;
      display: grid; grid-template-rows: 35px 1fr; align-items: center; pointer-events: none;
      background: #171923; border: 3px solid #090a0e; box-shadow: 3px 3px #0008;
      text-align: center; font-size: 22px; line-height: 24px;
    }
    #workGame[hidden], #workGame [hidden], #workGrade[hidden] { display: none; }
    #workGameTitle { display:flex; align-items:center; justify-content:center; gap:7px; font-size:19px; }
    .work-symbol { font-size: 26px; line-height: 28px; }
    .work-face { font-size: 32px; line-height: 36px; }
    .staff-meter > span { font-size:25px; line-height:28px; }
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
    .senior-target { padding: 0 5px; font-size: 24px; }
    .senior-bug { color: #ffb0a6; }
    .senior-program { color: #9cdcff; }
    .senior-notice { min-height: 20px; font-size: 18px; line-height: 20px; color: #b7edac; }
    .senior-notice.is-stop { color: #ffdc77; font-weight: 800; }
    .senior-notice.is-alert { color: #ff9e97; }
    #workGame.senior-alert { border-color: #d75850; animation: senior-alert 0.35s steps(2, end); }
    @keyframes senior-alert { 50% { border-color: #ffd1cb; } }
    @media (prefers-reduced-motion: reduce) {
      #workGame.senior-alert { animation: none; }
    }
    .work-expense #staffTarget { font-size: 20px; line-height: 24px; }
    .work-expense #staffValue { font-size: 26px; line-height: 30px; }
    .work-expense #staffValue.near-target { outline: 2px solid #e8ce77; color: #fff2b1; }
    .work-clearBugs .senior-status, .work-reviseAgain .senior-status,
    .work-stampFiles .senior-status { font-size: 20px; }
    .work-clearBugs .senior-notice { font-size: 22px; line-height: 26px; }
    .work-stampFiles .senior-notice { font-size: 15px; }
    .work-stampFiles .senior-work { margin-top: 0; }
    #workGame .senior-icons.file-sorting-row { height: auto; }
    .file-sorting { width: 100%; }
    .file-current { font-size: 32px; line-height: 34px; }
    .file-options { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; }
    .file-option { border: 2px solid #485069; padding: 2px; font-size: 14px; line-height: 16px; }
    .file-option span { display: block; font-size: 25px; line-height: 27px; }
    .file-option[aria-checked="true"] { border-color: #ffd968; background: #39373d; }
    .file-option[data-filed] { box-shadow: inset 0 0 0 3px #55e6a2; }
    @media (prefers-reduced-motion:no-preference) {
      .file-option[data-filed] span { animation:file-confirm .22s ease-out; }
    }
    @keyframes file-confirm { 35% { transform:scale(.82); } 70% { transform:scale(1.12); } }
    .ticket .t-steps .delivery-status { font-size: 14px; }
    .ticket .t-steps .delivery-done { opacity: 1; }
    .ticket .t-steps .delivery-done::after { content: '✓'; margin-left: 2px; color: #75db9e; }
    .bug-touch-cue {
      position: fixed; z-index: 60; pointer-events: none; transform: translateX(-50%);
      color: #e0ffd3; background: #202134; padding: 0 6px; line-height: 24px;
      font-size: 22px; font-weight: 700; white-space: nowrap;
    }
    .bug-touch-cue.is-stop { color: #ffe177; }
    #workGrade { width: 160px; text-align: center; font-size: 30px; }
`;

const MARKUP = `
    <div id="workGameUi" class="layer">
      <div id="workGame" class="wui" hidden>
        <div id="workGameTitle"><span class="work-symbol" aria-hidden="true"></span><span class="work-name"></span></div>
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
    this.stage = stage;
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);
    stage.insertAdjacentHTML('beforeend', MARKUP);
    const root = stage.querySelector('#workGameUi');
    const $ = (id) => root.querySelector('#' + id);
    this.workGame = $('workGame');
    this.workSymbol = root.querySelector('.work-symbol');
    this.workName = root.querySelector('.work-name');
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
    this.bugCue = document.createElement('div');
    this.bugCue.className = 'bug-touch-cue';
    this.bugCue.hidden = true;
    this.bugCue.setAttribute('aria-hidden', 'true');
    document.body.append(this.bugCue);
  }

  noteHit(e) { if (e.minigame) this.feedback = { ...e, age: 0 }; }

  reset() {
    this.feedback = null;
    this.bugCue.hidden = true;
    this.workGame.hidden = this.workGrade.hidden = true;
  }

  drawStaffWork(m) {
    const type = m.task.type;
    const report = type === 'documentReport';
    this.staffReport.hidden = !report;
    this.staffCounter.hidden = report;
    this.staffInstruction.textContent = !m.ready ? '先放開，再長按'
      : report ? '按住製作，鬆手散熱' : '按住增加，鬆手確認';
    if (report) {
      this.reportProgress.style.width = `${m.progress * 100}%`;
      this.reportHeat.style.width = `${m.heat * 100}%`;
      this.reportHeat.style.background = `hsl(${115 * (1 - m.heat)} 78% 56%)`;
      this.reportHeat.parentElement.classList.toggle('overheat', m.heat >= WORK_MINIGAMES.documentReport.warningHeat);
    } else {
      const printing = type === 'printData';
      this.staffPapers.hidden = !printing;
      this.staffTarget.hidden = printing;
      this.staffTarget.textContent = printing ? `目標 ${m.task.target} 張` : `目標 $${m.task.target}`;
      this.staffValue.textContent = printing ? `${m.value}/${m.task.target} 張` : `$${m.value}`;
      this.staffValue.classList.toggle('near-target', !printing && expenseNearTarget(m.value, m.task.target));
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
    const limit = SENIOR_MINIGAMES.iconLimit;
    const filed = type === 'stampFiles' && !!notice && notice.startsWith('✓');
    this.workGame.classList.toggle('senior-alert', !!notice && !filed);
    this.seniorNotice.classList.toggle('is-stop', stopped);
    this.seniorNotice.classList.toggle('is-alert', !!notice && !filed);
    this.seniorNotice.textContent = stopped ? `⛔ 停手`
      : isBugs ? '連按除錯' : isRevision ? '連按修改' : notice || '← → 分類 · 工作鍵確認';
    const duration = WORK_MINIGAMES[type].duration ?? SENIOR_MINIGAMES.duration;
    const remaining = Math.max(0, Math.min(duration - m.elapsed, m.task.timeLeft));
    this.seniorTime.textContent = `${(Math.ceil(remaining * 10) / 10).toFixed(1)} 秒`;
    this.seniorProgress.hidden = !isRevision;
    this.seniorIcons.hidden = isRevision;
    if (isRevision) {
      this.seniorValue.textContent = `${Math.floor(m.value)}%`;
      const bar = this.seniorProgress.firstElementChild;
      bar.style.width = `${m.value}%`;
      bar.classList.toggle('receding', !m.stopUntil && m.elapsed - m.lastPress > SENIOR_MINIGAMES.tapFeedbackTime);
    } else if (isBugs) {
      this.seniorValue.textContent = `剩 ${m.value} 隻`;
      const icons = stopped
        ? '<span class="senior-target senior-program">💾 正常程式</span>'
        : '<span class="senior-target senior-bug">🐛</span>' + '🐛'.repeat(Math.min(limit - 1, m.value - 1));
      if (this.seniorIcons.innerHTML !== icons) this.seniorIcons.innerHTML = icons;
    } else {
      this.seniorValue.textContent = `已分類 ${m.value}/${m.target}`;
      const document = FILE_CATEGORIES[m.documents[m.value]];
      const choices = FILE_CATEGORIES.map(({ name, icon }, i) =>
        `<div class="file-option" role="radio" aria-checked="${m.selected === i}"${filed && m.documents[m.value - 1] === i ? ` data-filed="${m.value}"` : ''}><span>${icon}</span>${name}</div>`).join('');
      const icons = `<div class="file-sorting"><div class="file-current" aria-label="${document.name}文件">${document.icon}</div>`
        + `<div class="file-options" role="radiogroup" aria-label="文件分類">${choices}</div></div>`;
      if (this.seniorIcons.innerHTML !== icons) this.seniorIcons.innerHTML = icons;
    }
    this.seniorIcons.classList.toggle('file-sorting-row', type === 'stampFiles');
  }

  touchButton() {
    const button = document.querySelector('#touch.playing .btn.big, #touchControls:not([hidden]) #touchWork');
    return button?.getBoundingClientRect();
  }

  drawBugCue(m, button) {
    this.bugCue.hidden = !button?.width || m?.task.type !== 'clearBugs';
    if (this.bugCue.hidden) return;
    const stopped = m.stopUntil > 0;
    this.bugCue.textContent = stopped ? '⛔ STOP' : '▶ GO';
    this.bugCue.classList.toggle('is-stop', stopped);
    this.bugCue.style.left = `${button.left + button.width / 2}px`;
    this.bugCue.style.top = `${Math.min(innerHeight - 24, button.bottom + 1)}px`;
  }

  controlBounds() {
    const obstacles = [...document.querySelectorAll('#touch.playing .btn, #touch .base, #touch .knob, #touchControls:not([hidden]) #touchWork, #touchControls:not([hidden]) #touchStick, #rankControls')]
      .map((el) => el.getBoundingClientRect()).filter((rect) => rect.width > 0);
    const idleZone = document.querySelector('#touch.playing .zone.idle');
    if (idleZone) {
      const zone = idleZone.getBoundingClientRect();
      const hint = getComputedStyle(idleZone, '::after');
      const left = zone.left + parseFloat(hint.left);
      const bottom = zone.bottom - parseFloat(hint.bottom);
      obstacles.push({ left, bottom, right: left + parseFloat(hint.width) + parseFloat(hint.borderLeftWidth) + parseFloat(hint.borderRightWidth),
        top: bottom - parseFloat(hint.height) - parseFloat(hint.borderTopWidth) - parseFloat(hint.borderBottomWidth) });
    }
    return obstacles;
  }

  placePanel(x, y, cardBottom, touch) {
    const bounds = this.stage.getBoundingClientRect();
    const scale = bounds.height / this.stage.clientHeight;
    const panel = this.workGame;
    // 抵消場景縮放，讓九款面板在桌機和手機維持相同的 CSS px 尺寸。
    const width = panel.offsetWidth;
    const height = panel.offsetHeight;
    const left = Math.max(0, bounds.left) + PANEL_GAP;
    const right = Math.max(left, Math.min(innerWidth, bounds.right) - width - PANEL_GAP);
    const top = Math.max(0, bounds.top) + PANEL_GAP;
    const bottom = Math.max(top, Math.min(innerHeight, bounds.bottom) - height - PANEL_GAP);
    const belowCards = clamp(bounds.top + cardBottom * scale + PANEL_GAP, top, bottom);
    const preferredX = clamp(bounds.left + x * scale - width / 2, left, right);
    const preferredY = clamp(bounds.top + y * scale - height - 12, belowCards, bottom);
    const obstacles = touch ? this.controlBounds() : [];
    const xs = [preferredX, left, right];
    const ys = [preferredY, belowCards, top, bottom];
    for (const rect of obstacles) {
      xs.push(clamp(rect.left - width - PANEL_GAP, left, right), clamp(rect.right + PANEL_GAP, left, right));
      ys.push(clamp(rect.top - height - PANEL_GAP, top, bottom), clamp(rect.bottom + PANEL_GAP, top, bottom));
    }
    let posX = preferredX, posY = preferredY, best = Infinity;
    for (const px of xs) for (const py of ys) {
      if (obstacles.some((r) => px < r.right + PANEL_GAP && px + width > r.left - PANEL_GAP && py < r.bottom + PANEL_GAP && py + height > r.top - PANEL_GAP)) continue;
      const distance = Math.hypot(px - preferredX, py - preferredY) + 3 * Math.max(0, belowCards - py);
      if (distance < best) { best = distance; posX = px; posY = py; }
    }
    panel.style.transformOrigin = 'top left';
    panel.style.transform = `translate(${(posX - bounds.left) / scale}px, ${(posY - bounds.top) / scale}px) scale(${1 / scale})`;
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
    const button = showBoard ? this.touchButton() : null;
    this.drawBugCue(m, button);
    if (!m && !result) return;

    const [x, y] = this.view.project(head);
    const filing = m?.task.type === 'filing' || !!filingResult;
    const staff = !!(m && WORK_MINIGAMES[m.task.type].hold);
    const senior = !!(m && (WORK_MINIGAMES[m.task.type].mash || WORK_MINIGAMES[m.task.type].sort));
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
      this.workSymbol.textContent = task.icon;
      this.workName.textContent = task.name;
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
      this.placePanel(x, y, cardBottom, !!button?.width);
    }
    if (showGrade) {
      this.workGrade.textContent = result.reason === 'overheat' ? 'MISS 過熱' : result.grade.toUpperCase();
      this.workGrade.style.color = { perfect: '#ffd54f', good: '#97e88b', miss: '#ff6868' }[result.grade];
      position(this.workGrade, filingResult ? -30 : 12);
    }
  }
}
