// 職位試玩使用自己的畫面與樣式，和主遊戲選單共用 3d.html 入口。
export function mountPracticePage() {
  document.title = '職位試玩 — 社畜的一天';
  document.querySelector('style').textContent = `
    html, body { margin: 0; height: 100%; background: #0b0c12; overflow: hidden; }
    body { font-family: "Microsoft JhengHei", "PingFang TC", "Noto Sans TC", sans-serif; font-weight: 700; color: #fff; }
    #gameViewport { position: fixed; inset: 0; overflow: hidden; }
    #stage { position: absolute; left: 50%; top: 50%; width: 1376px; height: 768px; transform-origin: 0 0; overflow: hidden; }
    #stage canvas { position: absolute; inset: 0; width: 1376px !important; height: 768px !important; display: block; }
    #stage canvas.pixel { image-rendering: pixelated; }
    .layer { position: absolute; inset: 0; pointer-events: none; }
    .stroke { paint-order: stroke fill; -webkit-text-stroke: 5px #111; }

    /* 世界座標上的 UI（投影到畫面） */
    .wui { position: absolute; left: 0; top: 0; white-space: nowrap; will-change: transform; }
    .slabel { font-size: 17px; paint-order: stroke fill; -webkit-text-stroke: 4px #111; }
    .slabel b { color: #ffeb3b; margin-left: 4px; font-size: 20px; }
    .slabel small { display: block; text-align: center; color: #fff1ab; font-size: 17px; }
    .float { font-size: 24px; paint-order: stroke fill; -webkit-text-stroke: 5px #111; }
    .bubble { background: var(--bg); color: var(--fg); border: 3px solid #111; border-radius: 8px; padding: 6px 10px; font-size: 20px; }
    .bubble::before { content: ''; position: absolute; left: 50%; bottom: -12px; margin-left: -9px; border: 9px solid transparent; border-top-color: #111; border-bottom: 0; }
    .bubble::after { content: ''; position: absolute; left: 50%; bottom: -7px; margin-left: -6px; border: 6px solid transparent; border-top-color: var(--bg); border-bottom: 0; }
    #meter .m-bg { position: relative; width: 150px; height: 20px; background: #2b2f3a; outline: 3px solid #111; }
    #meter .m-bg.locked { background: #5d1f1f; }
    #meter .m-zone, #meter .m-perf, #meter .m-needle { position: absolute; top: 0; height: 100%; }
    #meter .m-zone { background: #43a047; }
    #meter .m-perf { background: #ffd54f; }
    #meter .m-needle { width: 4px; margin-left: -2px; top: -6px; height: 32px; background: #fff; }
    #meter .m-pips { display: flex; gap: 6px; justify-content: center; margin-top: 8px; }
    #meter .m-pips span { width: 12px; height: 12px; border-radius: 50%; background: #111; border: 2px solid #fff; }
    #meter .m-pips span.on { background: #4fc3f7; }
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
    #overlay { z-index: 2; }
    #touchControls { display: none; z-index: 3; }
    @media (any-pointer: coarse) {
      #touchControls:not([hidden]) { display: block; }
    }
    #touchStick, #touchWork {
      position: absolute; bottom: 26px; pointer-events: auto; touch-action: none; user-select: none;
      background: #171923d9; border: 4px solid #c7cbe1; border-radius: 50%; color: #fff;
    }
    #touchStick { left: 26px; width: 128px; height: 128px; }
    #touchKnob {
      position: absolute; left: 50%; top: 50%; width: 58px; height: 58px; border-radius: 50%;
      background: #9ba7d4; border: 3px solid #10121a; transform: translate(-50%, -50%);
      pointer-events: none;
    }
    #touchWork { right: 26px; width: 128px; height: 128px; font: inherit; font-size: 30px; }
    #touchWork:active { background: #4a5480; }
    #touchStick[hidden] { display: none; }
    #hold { width: 80px; height: 12px; background: #111; padding: 2px; box-sizing: border-box; }
    #hold div { height: 100%; }
    #doorWarn { font-size: 64px; }
    #qHint { font-size: 16px; paint-order: stroke fill; -webkit-text-stroke: 4px #111; }

    /* HUD */
    #hud { position: absolute; left: 0; top: 0; width: 100%; height: 56px; background: #14161f; border-bottom: 3px solid #2f3346; display: flex; align-items: center; padding: 0 18px; box-sizing: content-box; gap: 0; }
    #clock { font-size: 28px; width: 176px; white-space: nowrap; }
    .hm { display: flex; align-items: center; gap: 8px; width: 215px; color: #c9cbd6; font-size: 18px; }
    .hm .bar { position: relative; width: 150px; height: 22px; background: #0b0c12; border: 2px solid #3a3e52; box-sizing: border-box; }
    .hm .bar .fill { position: absolute; left: 2px; top: 2px; bottom: 2px; }
    .hm .bar .zone { position: absolute; top: 2px; bottom: 2px; background: #1d2a3a; }
    .hm .bar .tick { position: absolute; top: -2px; bottom: -2px; width: 2px; background: #fff; }
    #buffs { font-size: 17px; line-height: 24px; margin-left: 50px; }
    #buff { color: #ffcc80; } #idle { color: #90caf9; }
    #money { font-size: 26px; color: #9ccc65; margin-left: auto; }

    #tickets { position: absolute; left: 8px; top: 66px; }
    .ticket { position: absolute; left: 0; top: 0; width: 172px; height: 78px; box-sizing: border-box; border-radius: 6px; border: 3px solid #3b3326; background: #f5ecd2; color: #2a2318; }
    .ticket.u1 { background: #fff0d0; border-width: 5px; } .ticket.u2 { background: #ffe0dc; border-width: 5px; }
    .ticket.blink { background: #ffb0b0; }
    .ticket .t-title { position: absolute; left: 8px; top: 4px; font-size: 18px; }
    .ticket .t-tag { position: absolute; right: 5px; top: 5px; font-size: 14px; color: #fff; padding: 0 5px; border-radius: 4px; }
    .ticket .t-steps { position: absolute; left: 8px; top: 30px; font-size: 18px; display: flex; gap: 6px; align-items: center; }
    .ticket .t-steps .ar { color: #6b5f4a; }
    .ticket .t-steps .st.done { opacity: .25; } .ticket .t-steps .st.next { opacity: .55; }
    .ticket .t-steps .st.cur { transform: scale(1.15); }
    .ticket .t-pause { position: absolute; right: 6px; top: 30px; color: #1565c0; font-size: 18px; display: none; }
    .ticket .t-prog { position: absolute; left: 6px; top: 55px; height: 3px; background: #2196f3; }
    .ticket .t-time { position: absolute; left: 6px; right: 6px; top: 60px; height: 9px; background: #3b3326; }
    .ticket .t-time i { position: absolute; left: 1px; top: 1px; bottom: 1px; }
    .ticket.focus { box-shadow: 0 0 0 4px #29b6f6; }

    #combo { position: absolute; right: 20px; top: 220px; text-align: right; display: none; }
    #comboText { font-size: 46px; font-style: italic; paint-order: stroke fill; -webkit-text-stroke: 8px #3e1b00; transform-origin: 100% 50%; }
    #comboSub { font-size: 20px; paint-order: stroke fill; -webkit-text-stroke: 5px #111; }
    #comboBar { width: 220px; height: 8px; background: #111; margin: 6px 0 0 auto; }
    #comboBar div { height: 100%; margin-left: auto; }

    .vignette { position: absolute; inset: 0; opacity: 0; }
    #redV { box-shadow: inset 0 0 120px 40px rgba(213,0,0,.75); }
    #darkV { box-shadow: inset 0 0 140px 60px rgba(0,0,0,.9); }
    #tooMuch { position: absolute; left: 50%; top: 55%; font-size: 84px; font-style: italic; color: #ff1744; paint-order: stroke fill; -webkit-text-stroke: 10px #1a0000; opacity: 0; transform: translate(-50%, -50%); }
    #banner { position: absolute; left: 50%; top: 250px; font-size: 52px; paint-order: stroke fill; -webkit-text-stroke: 9px #111; opacity: 0; transform: translate(-50%, -50%); white-space: nowrap; }
    #camHint { position: absolute; right: 12px; bottom: 8px; font-size: 14px; color: #c9cbd6; paint-order: stroke fill; -webkit-text-stroke: 3px #111; }

    #overlay { position: absolute; inset: 0; background: rgba(0,0,0,.72); text-align: center; pointer-events: auto; }
    #overTitle { font-size: 56px; }
    #overBody { margin-top: 24px; font-size: 24px; line-height: 40px; color: #e0e0e0; white-space: pre-line; }
    .practice-link { color: #ffe47d; text-underline-offset: 4px; }
    #rankControls {
      position: absolute; z-index: 3; top: 68px; right: 14px; display: flex; gap: 5px;
      padding: 4px; background: #171923; border: 2px solid #3b4257;
    }
    #rankControls[hidden] { display: none; }
    #rankControls button {
      min-height: 60px; padding: 0 12px; border: 2px solid transparent;
      color: #e8ebf7; background: #292e41; font: inherit; font-size: 22px;
      cursor: pointer; touch-action: manipulation;
    }
    #rankControls button[aria-pressed="true"] { color: #fff3bd; background: #3c3551; border-color: #ffe47d; }
    #rankControls button:focus-visible { outline: 3px solid #88d9ff; }
    #cards { display: flex; justify-content: center; gap: 30px; margin-top: 26px; }
    .card { position: relative; width: 330px; height: 300px; box-sizing: border-box; padding: 24px 18px 0; border-radius: 14px; background: #f5ecd2; border: 5px solid #3b3326; color: #2a2318; cursor: pointer; transition: transform .08s; }
    .card:hover { background: #fff3b0; transform: translateY(-10px); }
    .card .key { position: absolute; left: 14px; top: 8px; font-size: 26px; color: #fff; paint-order: stroke fill; -webkit-text-stroke: 6px #3b3326; }
    .card .icon { font-size: 64px; line-height: 80px; }
    .card .name { font-size: 30px; margin-top: 8px; }
    .card .good { font-size: 20px; color: #2e7d32; margin-top: 16px; }
    .card .bad { font-size: 20px; color: #c62828; margin-top: 12px; }

    /* 同事 */
    .cwname { font-size: 16px; text-align: center; paint-order: stroke fill; -webkit-text-stroke: 4px #111; }
    .cwname .grudge { display: block; font-size: 20px; }
    #passHint { font-size: 16px; color: #fff; paint-order: stroke fill; -webkit-text-stroke: 4px #6a1b9a; }
    .ticket .t-mess { position: absolute; left: 8px; top: 31px; font-size: 15px; color: #fff; paint-order: stroke fill; -webkit-text-stroke: 4px #b71c1c; display: none; }
    .ticket.mess { background: #bcaaa4; border-color: #b71c1c !important; }
    .ticket.mess.blink { background: #ff8a80; }
    .ticket .t-refuse { position: absolute; right: 6px; top: 31px; font-size: 14px; color: #fff; background: #8e24aa; padding: 0 5px; border-radius: 4px; display: none; }
`;

  document.body.innerHTML = `
  <div id="gameViewport">
  <div id="stage">
    <div id="worldUi" class="layer"></div>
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
    <div class="layer">
      <div id="redV" class="vignette"></div>
      <div id="darkV" class="vignette"></div>
      <div id="tooMuch">TOO MUCH!</div>
      <div id="hud">
        <div id="clock">09:00</div>
        <div class="hm">考績<div class="bar" id="m-perf"><div class="fill"></div></div></div>
        <div class="hm">體力<div class="bar" id="m-stamina"><div class="zone"></div><div class="fill"></div><div class="tick"></div></div></div>
        <div class="hm">壓力<div class="bar" id="m-stress"><div class="fill"></div></div></div>
        <div class="hm" style="width:260px">老闆期待<div class="bar" id="m-expect"><div class="fill"></div></div></div>
        <div id="buffs"><div id="buff"></div><div id="idle"></div></div>
        <div id="money">$0</div>
      </div>
      <div id="tickets"></div>
      <div id="combo"><div id="comboText"></div><div id="comboSub"></div><div id="comboBar"><div></div></div></div>
      <div id="banner"></div>
      <div id="camHint">C 切換鏡頭　P 像素濾鏡</div>
      <div id="overlay"><div id="overTitle"></div><div id="overBody"></div><div id="cards"></div></div>
    </div>
    <div id="touchControls" class="layer" hidden>
      <div id="touchStick" aria-label="移動搖桿" hidden><div id="touchKnob"></div></div>
      <button id="touchWork" type="button">開始</button>
    </div>
    <div id="rankControls" role="group" aria-label="測試職位" hidden></div>
  </div>
  </div>
`;
}
