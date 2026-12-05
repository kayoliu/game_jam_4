// 3D 版入口：規則同 main.js（共用 game.js / sfx.js），畫面換成 Three.js 的 View3D。
import { Game, SENIOR_TASKS, STAFF_TASKS, TASK_TYPES, TUNE } from './game.js';
import { View3D } from './view3d.js';
import { unlockAudio } from './sfx.js';

const practiceFromHash = () => new URLSearchParams(location.hash.slice(1)).get('practice');
const practice = practiceFromHash();
const seniorTasks = practice === 'senior' ? SENIOR_TASKS : SENIOR_TASKS.filter((type) => type === practice);
const practiceTasks = seniorTasks.length ? seniorTasks : practice === 'staff' ? STAFF_TASKS : STAFF_TASKS.filter((type) => type === practice);
const game = new Game({ officeTasks: true, seniorPractice: seniorTasks.length ? seniorTasks : null });
window.addEventListener('hashchange', () => { if (practiceFromHash() !== practice) location.reload(); });
const view = new View3D(game);
view.init(document.getElementById('stage'));

const keys = new Set();
let workPressed = false;
let workPressCount = 0;
let workReleased = false;
let refusePressed = false;
const WORK_KEYS = ['Enter', 'NumpadEnter', 'Space', 'KeyE', 'KeyJ'];
const touchControls = document.getElementById('touchControls');
const touchStick = document.getElementById('touchStick');
const touchKnob = document.getElementById('touchKnob');
const touchWork = document.getElementById('touchWork');
const stick = { pointer: null, x: 0, y: 0 };
let workPointer = null;

function onStart() {
  if (game.mode === 'intro') {
    if (practiceTasks.length) {
      const station = game.stations[TASK_TYPES[practiceTasks[0]].steps[0]];
      Object.assign(game.player, { x: station.x, y: station.y });
      game.boss.timer = game.phoneTimer = TUNE.daySeconds + 1;
      for (const type of practiceTasks) game.addTask(type, { urgency: 0 });
      game.focusId = game.tasks[0].id;
    }
    game.started = true;
    view.hideOverlay();
  }
  else if (game.mode === 'lose') restartRun();
}

function choose(i) {
  if (!game.chooseUpgrade(i)) return;
  if (practiceTasks.length) onStart();
  else view.showIntro();
}
view.onChoose = (i) => { unlockAudio(); choose(i); };

function restartRun() {
  clearInput();
  game.newRun();
  if (practiceTasks.length) onStart();
  else view.showIntro();
}

if (practiceTasks.length) onStart();

function workHeld() { return workPointer !== null || WORK_KEYS.some((k) => keys.has(k)); }

function queueWorkPress() {
  workPressed = true;
  workPressCount++;
}

function clearStick() {
  stick.pointer = null;
  stick.x = stick.y = 0;
  touchKnob.style.transform = '';
}

function clearInput() {
  keys.clear();
  workPointer = null;
  workPressed = false;
  workPressCount = 0;
  workReleased = false;
  refusePressed = false;
  clearStick();
}

function moveStick(e) {
  const rect = touchStick.getBoundingClientRect();
  const radius = rect.width * 0.36;
  const x = (e.clientX - rect.left - rect.width / 2) / radius;
  const y = (e.clientY - rect.top - rect.height / 2) / radius;
  const length = Math.hypot(x, y);
  const scale = length < 0.15 ? 0 : Math.max(1, length);
  stick.x = scale ? x / scale : 0;
  stick.y = scale ? y / scale : 0;
  touchKnob.style.transform = `translate(-50%, -50%) translate(${stick.x * 45}px, ${stick.y * 45}px)`;
}

touchStick.addEventListener('pointerdown', (e) => {
  if (game.mode !== 'play' || stick.pointer !== null) return;
  stick.pointer = e.pointerId;
  touchStick.setPointerCapture(e.pointerId);
  moveStick(e);
});
touchStick.addEventListener('pointermove', (e) => { if (e.pointerId === stick.pointer) moveStick(e); });
touchWork.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || workPointer !== null) return;
  e.preventDefault();
  unlockAudio();
  if (game.mode !== 'play') {
    onStart();
    return;
  }
  const held = workHeld();
  workPointer = e.pointerId;
  touchWork.setPointerCapture(e.pointerId);
  if (!held) queueWorkPress();
});
touchWork.addEventListener('click', (e) => {
  // 鍵盤或輔助技術觸發 click 時沒有 pointerdown。
  if (e.detail !== 0 || e.pointerType) return;
  unlockAudio();
  if (game.mode === 'play') {
    if (!workHeld()) queueWorkPress();
  } else onStart();
});
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  touchStick.addEventListener(event, (e) => { if (e.pointerId === stick.pointer) clearStick(); });
  touchWork.addEventListener(event, (e) => {
    if (e.pointerId !== workPointer) return;
    workPointer = null;
    if (event === 'pointerup' && !workHeld()) workReleased = true;
  });
}

window.addEventListener('keydown', (e) => {
  if ((e.code === 'Enter' || e.code === 'NumpadEnter') && e.target?.matches?.('.practice-link')) return;
  if (WORK_KEYS.includes(e.code) || ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) || (e.code === 'Tab' && game.mode === 'play')) e.preventDefault();
  unlockAudio();
  if (e.repeat) return;
  const held = workHeld();
  keys.add(e.code);
  if (e.code === 'KeyC') view.toggleCamera();
  if (e.code === 'KeyP') view.togglePixel();
  if (e.code === 'KeyR') { restartRun(); return; }
  if (game.mode !== 'play') {
    if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') { onStart(); keys.delete(e.code); }
    const n = ['Digit1', 'Digit2', 'Digit3', 'Numpad1', 'Numpad2', 'Numpad3'].indexOf(e.code);
    if (n >= 0 && game.mode === 'shop') choose(n % 3);
    return;
  }
  if (e.code === 'F2') view.debug = !view.debug;
  if (e.code === 'KeyQ' || e.code === 'Tab') game.cycleFocus();
  if (WORK_KEYS.includes(e.code) && !held) queueWorkPress();
  if (e.code === 'KeyX') refusePressed = true;
});
window.addEventListener('keyup', (e) => {
  if (keys.delete(e.code) && WORK_KEYS.includes(e.code) && !workHeld()) workReleased = true;
});
window.addEventListener('blur', clearInput);
document.addEventListener('visibilitychange', () => { if (document.hidden) clearInput(); });

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const dx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + stick.x;
  const dy = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) + stick.y;
  const work = workHeld();
  if (view.hitstop > 0) view.hitstop -= dt;
  else {
    game.update(dt, { dx, dy, work, workPressed, workPressCount, workReleased, refusePressed });
    workPressed = false;
    workPressCount = 0;
    workReleased = false;
    refusePressed = false;
  }
  const events = game.drainEvents();
  view.play(events);
  if (events.some((e) => e.type === 'gameOver')) {
    clearInput();
    view.showGameOver(game.over);
  }
  const mode = game.mode;
  const label = mode === 'play' ? '工作' : mode === 'lose' ? '重來' : '開始';
  touchControls.hidden = mode === 'shop';
  touchStick.hidden = mode !== 'play';
  if (touchWork.textContent !== label) touchWork.textContent = label;
  view.update(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__game = game;
window.__view = view;
