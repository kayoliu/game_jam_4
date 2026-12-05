// 8-bit 音效：用 WebAudio 即時合成，不需要音檔。
// 之後要換成正式音效，把 sfx 裡的函式改成播放音檔即可。
let ctx = null;
export const audio = { on: true };

export function beep(freq, dur = 0.08, type = 'square', vol = 0.05, slideTo = 0) {
  if (!audio.on) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const t = ctx.currentTime;
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + dur);
  } catch {
    /* 瀏覽器不支援就靜音 */
  }
}

export const arp = (freqs) => freqs.forEach((f, i) => setTimeout(() => beep(f, 0.1), i * 70));

export const sfx = {
  spin: () => beep(220, 0.15, 'sawtooth', 0.04, 660),
  stop: (i) => beep(520 + i * 80, 0.06),
  tick: (i) => beep(620 + i * 110, 0.07, 'square', 0.04),
  hit: (d) => beep(300 + d * 40, 0.06),
  done: () => { beep(880, 0.08); beep(1320, 0.1); },
  hurt: () => beep(110, 0.2, 'sawtooth', 0.06, 60),
  burn: () => beep(90, 0.5, 'sawtooth', 0.07, 40),
  assign: () => beep(160, 0.2, 'triangle', 0.06),
  rush: () => { beep(400, 0.08); setTimeout(() => beep(400, 0.08), 120); },
  meeting: () => beep(150, 0.3, 'triangle', 0.05),
  select: () => beep(700, 0.04),
  buy: () => arp([880, 1175]),
  combo: () => arp([523, 659, 784, 1047]),
  win: () => arp([392, 523, 659, 784]),
  start: () => arp([523, 659, 784]),
};
