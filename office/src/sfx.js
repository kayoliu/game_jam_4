// 音效：assets/audio/ 有音檔就播音檔，沒有或載入失敗就退回 WebAudio 即時合成的佔位音。
// 上班 BGM（assets/audio/bgm_work.mp3）：遊戲在上班中（game.mode === 'play'）淡入，其他畫面淡出。
let ctx = null;
let master = null;   // 合成音
let sfxBus = null;   // 音檔音效
let musicBus = null; // BGM

// 音量（0～1）。合成音本身很大聲，所以三條分開調
const VOLUME = { synth: 0.35, sfx: 0.8, music: 0.3 };

// sfx 名稱 → 音檔。沒列在這裡的照舊用合成音
const SFX_FILES = {
  good: 'good.mp3',
  perfect: 'perfect.mp3',
  bossDrop: 'bossDrop.mp3',
  miss: 'miss.mp3',
  step: 'step.mp3',
  stamp: 'stamp.mp3',
  done: 'done.mp3',
  fail: 'fail.mp3',
  warn: 'warn.mp3',
  phone: 'phone.mp3',
  coffee: 'coffee.mp3',
  combo: 'combo.mp3',
  comboBreak: 'comboBreak.mp3',
  tooMuch: 'tooMuch.mp3',
  caught: 'caught.mp3',
  phase: 'phase.mp3',
  win: 'win.mp3',
  lose: 'lose.mp3',
};
const MUSIC_FILE = 'bgm_work.mp3';

const buffers = {}; // 名稱 → AudioBuffer（載入成功才有）
const audioUrl = (file) => new URL(`../assets/audio/${file}`, import.meta.url).href;

async function loadBuffer(name, file) {
  try {
    const res = await fetch(audioUrl(file));
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    buffers[name] = await ctx.decodeAudioData(await res.arrayBuffer());
  } catch (err) {
    console.warn(`[sfx] ${file} 載入失敗，改用合成音`, err);
  }
}

export function unlockAudio() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = VOLUME.synth;
    master.connect(ctx.destination);
    sfxBus = ctx.createGain();
    sfxBus.gain.value = VOLUME.sfx;
    sfxBus.connect(ctx.destination);
    musicBus = ctx.createGain();
    musicBus.gain.value = 0; // 上班時才淡入
    musicBus.connect(ctx.destination);
    for (const [name, file] of Object.entries(SFX_FILES)) loadBuffer(name, file);
    loadBuffer('_music', MUSIC_FILE);
    for (const [who, v] of Object.entries(VOICE)) loadBuffer('_vo_' + who, v.file);
    for (const [key, file] of Object.entries(VOICE_OVERRIDE)) loadBuffer('_vox_' + key, file);
    setInterval(updateMusic, 250);
  }
  if (ctx.state !== 'running') ctx.resume(); // iOS 鎖螢幕 / 來電 / 切 App 之後是 'interrupted'，不是 'suspended'
}
// iOS 只在「真的手指事件」裡才准恢復聲音：直接掛在 pointerdown / keydown 上（遊戲迴圈裡呼叫的不算）。
// 還沒開過聲音（ctx 還沒建）就不動，維持「第一次操作才開聲音」
if (typeof addEventListener === 'function') {
  const wake = () => { if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {}); };
  addEventListener('pointerdown', wake, { capture: true, passive: true });
  addEventListener('keydown', wake, { capture: true, passive: true });
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
}

// 播音檔；沒有這個音檔就回傳 false，讓呼叫的地方改用合成音
function playFile(name, vol = 1, rate = 1) {
  const buf = buffers[name];
  if (!ctx || !buf) return false;
  const s = ctx.createBufferSource();
  const g = ctx.createGain();
  g.gain.value = vol;
  s.buffer = buf;
  s.playbackRate.value = rate;
  s.connect(g).connect(sfxBus);
  s.start();
  return true;
}

// ---------- 角色配音（fal ElevenLabs，每個角色一個檔，用時間區段切出短語） ----------
// [開始秒, 結束秒]，由靜音偵測量出來
const VOICE = {
  boss:  { file: 'vo_boss.mp3',  vol: 1, clips: { drop: [0, 0.57], refill: [1.65, 2.33], tooMuch: [3.42, 3.93], out: [5.22, 5.42], caught: [6.47, 7.06], pass: [8.11, 8.86] } },
  aming: { file: 'vo_aming.mp3', vol: 1, clips: { ok: [0.14, 0.63], sure: [1.71, 2.2], angry: [3.39, 3.7], break: [4.79, 5.8] } },
  mei:   { file: 'vo_mei.mp3',   vol: 1, clips: { ok: [0.04, 0.31], angry: [1.35, 1.66], plan: [2.64, 3.1], snitch: [4.08, 4.6], stop: [5.62, 6.27] } },
  chen:  { file: 'vo_chen.mp3',  vol: 1, clips: { ok: [0.07, 1.05], fail: [2.1, 2.75], angry: [3.8, 4.08] } },
  player:    { file: 'vo_player.mp3',    vol: 1, clips: { focus: [0.04, 0.8], grudge: [1.9, 2.73], bounce: [3.8, 4.58], done: [5.08, 5.29], caught: [6.26, 6.71], tooMuch: [9.29, 9.87], tired: [10.91, 11.34], promote: [12.4, 13.74] } },
  // 系統旁白：key 直接用橫幅文字
  announcer: { file: 'vo_announcer.mp3', vol: 0.9, clips: { '再撐一小時！': [0.13, 1.28], '最後 30 分鐘！': [2.41, 3.58], '下班了！': [4.63, 5.41], '送醫院！': [6.53, 7.39], '升職！': [8.51, 9.11], '業績達標！': [10.2, 11.14], '老闆加碼！': [12.26, 13.33], '被告狀了！': [14.55, 15.48], '快攔住她！': [16.72, 17.75], '同事崩潰！': [18.81, 19.76], '急件退回！': [20.88, 21.83], '壓力過高！': [22.89, 24.01] } },
};
// 單句真人錄音：'角色.句子' → 整個檔播完。載入失敗就退回上面 VOICE 的原本那句
const VOICE_OVERRIDE = {
  'mei.ok': 'vo_mei_pass.wav',                    // 小美被甩鍋
  'announcer.老闆加碼！': 'vo_refill_female.wav', // 老闆加碼橫幅（女聲）
};
const voicePlaying = {}; // 角色 → 正在講的 source（同一人講新的一句就切掉舊的）

// 播某個角色的一句（delay 秒後）；角色或那句沒有配音就不出聲。rate 稍微隨機，重複聽比較不膩
function voice(who, kind, delay = 0) {
  const v = VOICE[who];
  const own = buffers['_vox_' + who + '.' + kind];
  const seg = own ? [0, own.duration] : v?.clips[kind];
  const buf = own || buffers['_vo_' + who];
  if (!ctx || !seg || !buf) return false;
  try { voicePlaying[who]?.stop(); } catch { /* 已經播完 */ }
  const s = ctx.createBufferSource();
  const g = ctx.createGain();
  g.gain.value = v.vol;
  s.buffer = buf;
  s.playbackRate.value = 0.96 + Math.random() * 0.08;
  s.connect(g).connect(sfxBus);
  s.start(ctx.currentTime + delay, seg[0], seg[1] - seg[0]);
  voicePlaying[who] = s;
  s.onended = () => { if (voicePlaying[who] === s) delete voicePlaying[who]; };
  return true;
}

// ---------- BGM ----------
let musicSource = null;
let musicOn = false;

function wantMusic() {
  const game = window.__game; // main.js / main3d.js / practice-main3d.js 都有設
  if (!game || document.hidden) return false;
  if (document.documentElement.classList.contains('crew-preview')) return false;
  return game.mode === 'play';
}

function updateMusic() {
  if (!ctx || !buffers._music) return;
  const want = wantMusic();
  if (want === musicOn) return;
  musicOn = want;
  if (want && !musicSource) {
    // 一直循環播放；離開上班畫面只把音量降到 0，回來時接著播
    musicSource = ctx.createBufferSource();
    musicSource.buffer = buffers._music;
    musicSource.loop = true;
    musicSource.connect(musicBus);
    musicSource.start();
  }
  const t = ctx.currentTime;
  musicBus.gain.cancelScheduledValues(t);
  musicBus.gain.setValueAtTime(musicBus.gain.value, t);
  musicBus.gain.linearRampToValueAtTime(want ? VOLUME.music : 0, t + (want ? 1.2 : 0.6));
}

export function setMusicVolume(v) {
  VOLUME.music = Math.max(0, Math.min(1, v));
  if (musicBus && musicOn) musicBus.gain.setTargetAtTime(VOLUME.music, ctx.currentTime, 0.1);
}

export function setSfxVolume(v) {
  VOLUME.sfx = Math.max(0, Math.min(1, v));
  if (sfxBus) sfxBus.gain.setTargetAtTime(VOLUME.sfx, ctx.currentTime, 0.05);
}

// ---------- 合成音 ----------
function tone(freq, dur, { type = 'square', vol = 0.5, slide = 0, delay = 0 } = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g).connect(master);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

function noise(dur, vol = 0.3, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const s = ctx.createBufferSource();
  const g = ctx.createGain();
  g.gain.value = vol;
  s.buffer = buf;
  s.connect(g).connect(master);
  s.start(t0);
}

export const sfx = {
  voice,
  good: () => playFile('good') || tone(660, 0.07, { vol: 0.25 }),
  perfect: () => playFile('perfect') || (tone(880, 0.06, { vol: 0.3 }), tone(1320, 0.12, { vol: 0.25, delay: 0.05 })),
  miss: () => playFile('miss') || tone(160, 0.15, { type: 'sawtooth', vol: 0.3, slide: -60 }),
  step: () => playFile('step') || tone(520, 0.08, { type: 'triangle', vol: 0.4, slide: 200 }),
  stamp: () => playFile('stamp') || (noise(0.035, 0.15), tone(145, 0.05, { type: 'triangle', vol: 0.22, slide: -65 })),
  done: (mult = 1) => {
    // 倍率越高音調越高（跟原本合成音一樣的算法）
    if (playFile('done', 1, 1 + (mult - 1) * 0.25)) return;
    const base = 520 * (1 + (mult - 1) * 0.25);
    [0, 4, 7, 12].forEach((s, i) => tone(base * 2 ** (s / 12), 0.1, { type: 'triangle', vol: 0.35, delay: i * 0.05 }));
  },
  fail: () => { if (playFile('fail')) return; tone(300, 0.25, { type: 'sawtooth', vol: 0.35, slide: -200 }); noise(0.2, 0.15); },
  warn: () => { if (playFile('warn')) return; tone(740, 0.12, { vol: 0.3 }); tone(740, 0.12, { vol: 0.3, delay: 0.2 }); },
  bossDrop: () => playFile('bossDrop') || (noise(0.25, 0.35), tone(110, 0.25, { type: 'square', vol: 0.4, slide: -40 })),
  phone: () => { if (playFile('phone')) return; for (let i = 0; i < 4; i++) tone(i % 2 ? 1100 : 1300, 0.06, { vol: 0.2, delay: i * 0.07 }); },
  coffee: () => playFile('coffee') || tone(300, 0.3, { type: 'sine', vol: 0.4, slide: 500 }),
  combo: () => { if (playFile('combo')) return; [0, 7, 12, 19].forEach((s, i) => tone(660 * 2 ** (s / 12), 0.09, { vol: 0.3, delay: i * 0.06 })); },
  comboBreak: () => playFile('comboBreak') || tone(400, 0.3, { type: 'triangle', vol: 0.3, slide: -300 }),
  tooMuch: () => { if (playFile('tooMuch')) return; tone(90, 0.5, { type: 'sawtooth', vol: 0.5, slide: 40 }); noise(0.4, 0.25); },
  caught: () => { if (playFile('caught')) return; tone(500, 0.1, { vol: 0.4 }); tone(350, 0.25, { vol: 0.4, delay: 0.1 }); },
  phase: () => { if (playFile('phase')) return; [0, 4, 7].forEach((s, i) => tone(440 * 2 ** (s / 12), 0.15, { type: 'triangle', vol: 0.3, delay: i * 0.1 })); },
  // 18:00 下班鐘：叮—咚，尾巴拖長
  bell: () => {
    if (playFile('bell')) return;
    tone(988, 0.9, { type: 'sine', vol: 0.45 }); tone(1976, 0.5, { type: 'sine', vol: 0.15 });
    tone(740, 1.4, { type: 'sine', vol: 0.45, delay: 0.45 }); tone(1480, 0.7, { type: 'sine', vol: 0.15, delay: 0.45 });
  },
  // 今日帳單每一列停下來的「叮」，一列比一列高
  ding: (i = 0) => { if (playFile('ding', 1, 1 + i * 0.12)) return; tone(880 * 2 ** (i * 2 / 12), 0.18, { type: 'triangle', vol: 0.4 }); },
  tick: () => tone(1200, 0.025, { type: 'square', vol: 0.06 }),
  win: () => { if (playFile('win')) return; [0, 4, 7, 12, 16].forEach((s, i) => tone(523 * 2 ** (s / 12), 0.18, { type: 'triangle', vol: 0.35, delay: i * 0.09 })); },
  lose: () => { if (playFile('lose')) return; [0, -3, -7, -12].forEach((s, i) => tone(330 * 2 ** (s / 12), 0.25, { type: 'sawtooth', vol: 0.3, delay: i * 0.15 })); },
};

// 除錯：在 Console 打 __audio.setMusicVolume(0.5)
window.__audio = { sfx, setMusicVolume, setSfxVolume, buffers };
