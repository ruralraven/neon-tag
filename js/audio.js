// Sound effects and background music made on the fly with WebAudio (no sound files).
let ctx = null, master = null, musicBus = null, noiseBuf = null;
let muted = false, vol = 0.8, musicVol = 0.5, musicWanted = false, musicMode = 'title';
try { muted = localStorage.getItem('neontag.muted') === '1'; } catch (e) { /* private mode */ }
export const isMuted = () => muted;
const masterLevel = () => (muted ? 0 : 0.6 * vol);
export function initAudio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      ctx = new AC(); master = ctx.createGain(); master.gain.value = masterLevel(); master.connect(ctx.destination);
      musicBus = ctx.createGain(); musicBus.gain.value = 0.32 * musicVol; musicBus.connect(master);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    if (musicWanted && !timer) startTimer();
  } catch (e) { ctx = null; }
}
export function setMuted(m) {
  muted = m;
  try { localStorage.setItem('neontag.muted', m ? '1' : '0'); } catch (e) { /* ignore */ }
  if (master) master.gain.value = masterLevel();
}
export function setVolume(v) { vol = Math.max(0, Math.min(1, v)); if (master) master.gain.value = masterLevel(); }
export function setMusicVolume(v) { musicVol = Math.max(0, Math.min(1, v)); if (musicBus) musicBus.gain.value = 0.32 * musicVol; }
function tone({ type = 'sine', f0, f1 = f0, dur = 0.15, vol: v = 0.3, delay = 0, attack = 0.005, at = 0, bus = null }) {
  if (!ctx || muted || v < 0.004) return;
  const t = (at || ctx.currentTime) + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + dur);
  o.connect(g); g.connect(bus || master); o.start(t); o.stop(t + attack + dur + 0.05);
}
function noise({ dur = 0.05, vol: v = 0.1, freq = 6000, q = 0.8, type = 'highpass', at = 0, bus = null, delay = 0 }) {
  if (!ctx || muted || !noiseBuf) return;
  const t = (at || ctx.currentTime) + delay, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f); f.connect(g); g.connect(bus || master); src.start(t, Math.random() * 0.3); src.stop(t + dur + 0.02);
}
const seq = (notes, type, v, step, dur) => notes.forEach((f, i) => tone({ type, f0: f, dur, vol: v, delay: i * step }));
// Each gun has its own sound. v = loudness (bots far away are quieter).
const GUN_SFX = {
  starter(v) { tone({ type: 'square', f0: 1500, f1: 280, dur: 0.12, vol: 0.09 * v }); tone({ type: 'sine', f0: 2400, f1: 700, dur: 0.1, vol: 0.07 * v }); },
  zapper(v) { tone({ type: 'square', f0: 2300, f1: 900, dur: 0.05, vol: 0.07 * v }); tone({ type: 'triangle', f0: 3200, f1: 1800, dur: 0.04, vol: 0.05 * v }); },
  beam(v) { tone({ type: 'sawtooth', f0: 900, f1: 160, dur: 0.38, vol: 0.08 * v }); tone({ type: 'sine', f0: 2600, f1: 400, dur: 0.3, vol: 0.07 * v }); },
  spread(v) { for (let i = 0; i < 3; i++) tone({ type: 'triangle', f0: 1300 + i * 260, f1: 380, dur: 0.1, vol: 0.07 * v, delay: i * 0.018 }); },
  bounce(v) { tone({ type: 'sine', f0: 500, f1: 1400, dur: 0.08, vol: 0.12 * v }); tone({ type: 'sine', f0: 1400, f1: 600, dur: 0.12, vol: 0.09 * v, delay: 0.08 }); tone({ type: 'square', f0: 2000, f1: 900, dur: 0.06, vol: 0.04 * v }); },
  cannon(v, p = 1) { tone({ type: 'sawtooth', f0: 500, f1: 70, dur: 0.35 + p * 0.25, vol: 0.14 * v }); tone({ type: 'sine', f0: 1800, f1: 200, dur: 0.3, vol: 0.1 * v }); noise({ dur: 0.3, vol: 0.08 * v * p, freq: 900, type: 'lowpass' }); },
};
export const sfx = {
  gun(id, v = 1, p = 1) { (GUN_SFX[id] || GUN_SFX.starter)(v, p); },
  laser(v = 1) { GUN_SFX.starter(v); },
  boom(p = 1) { GUN_SFX.cannon(1, p); },
  coin() { seq([988, 1319], 'square', 0.1, 0.07, 0.12); },
  charge() { tone({ type: 'sine', f0: 300, f1: 900, dur: 0.12, vol: 0.05 }); },
  hit() { tone({ type: 'triangle', f0: 1300, dur: 0.05, vol: 0.2 }); },
  tag() { seq([880, 1175, 1568], 'square', 0.1, 0.06, 0.09); },
  tagged() { tone({ type: 'sawtooth', f0: 650, f1: 110, dur: 0.55, vol: 0.14 }); },
  block() { tone({ type: 'sine', f0: 420, f1: 1000, dur: 0.12, vol: 0.16 }); },
  power() { seq([523, 659, 784, 1047], 'triangle', 0.18, 0.07, 0.1); },
  pickup() { seq([784, 1047, 1319, 1568], 'sine', 0.16, 0.05, 0.09); noise({ dur: 0.2, vol: 0.04, freq: 8000 }); },
  empty() { tone({ type: 'square', f0: 200, dur: 0.05, vol: 0.06 }); },
  recharge() { tone({ type: 'sine', f0: 280, f1: 1200, dur: 1.1, vol: 0.06 }); },
  jump() { tone({ type: 'sine', f0: 320, f1: 640, dur: 0.12, vol: 0.1 }); },
  boing() { tone({ type: 'sine', f0: 180, f1: 900, dur: 0.3, vol: 0.18 }); tone({ type: 'triangle', f0: 360, f1: 1200, dur: 0.25, vol: 0.06, delay: 0.05 }); },
  land() { noise({ dur: 0.08, vol: 0.1, freq: 500, type: 'lowpass' }); },
  step(kind = 'city', v = 1) {
    const f = kind === 'space' ? 2600 : kind === 'cave' ? 700 : 1400;
    noise({ dur: 0.05, vol: 0.05 * v, freq: f, type: 'bandpass', q: 1.2 }); tone({ type: 'sine', f0: kind === 'space' ? 180 : 110, f1: 60, dur: 0.05, vol: 0.05 * v });
  },
  whizz() { tone({ type: 'sine', f0: 1800, f1: 500, dur: 0.18, vol: 0.06 }); noise({ dur: 0.15, vol: 0.04, freq: 4000, type: 'bandpass' }); },
  hill() { tone({ type: 'triangle', f0: 1046, dur: 0.06, vol: 0.06 }); },
  beep(hi) { tone({ type: 'square', f0: hi ? 1320 : 660, dur: hi ? 0.35 : 0.14, vol: 0.12 }); },
  respawn() { tone({ type: 'triangle', f0: 400, f1: 1600, dur: 0.3, vol: 0.12 }); },
  click() { tone({ type: 'triangle', f0: 900, dur: 0.04, vol: 0.1 }); },
  win() { seq([523, 659, 784, 1047, 1319], 'triangle', 0.18, 0.11, 0.18); },
  lose() { seq([523, 440, 392, 330], 'triangle', 0.15, 0.15, 0.2); },
  levelup() { seq([523, 784, 1047, 1319, 1568, 2093], 'square', 0.09, 0.08, 0.16); },
  ach() { seq([1047, 1319, 1568], 'triangle', 0.16, 0.09, 0.2); tone({ type: 'sine', f0: 2093, dur: 0.5, vol: 0.06, delay: 0.27 }); },
  streak() { seq([660, 880, 1320], 'sawtooth', 0.07, 0.05, 0.1); },
};

// ---------- Background music: a little synthwave loop ----------
const BPM = 116, STEP = 60 / BPM / 4;
const PROG = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]; // Am F C G
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
let timer = 0, nextT = 0, stepI = 0;
function playStep(i, t) {
  const bar = Math.floor(i / 16) % 4, s = i % 16, ch = PROG[bar], game = musicMode === 'game';
  const B = musicBus;
  if (s % 2 === 0) tone({ type: 'triangle', f0: mtof(ch[0] - 12 + (s % 8 === 6 ? 12 : 0)), dur: STEP * 1.5, vol: 0.32, at: t, bus: B });
  const arp = [0, 1, 2, 1][s % 4], oct = s >= 8 ? 24 : 12;
  if (game || s % 2 === 0) tone({ type: game ? 'square' : 'sine', f0: mtof(ch[arp] + oct), dur: STEP * 0.8, vol: game ? 0.05 : 0.08, at: t, bus: B });
  if (s === 0) for (const n of ch) tone({ type: 'sine', f0: mtof(n), dur: STEP * 14, vol: 0.05, attack: 0.3, at: t, bus: B });
  if (game) {
    if (s % 4 === 0) tone({ type: 'sine', f0: 150, f1: 42, dur: 0.18, vol: 0.55, at: t, bus: B });
    if (s % 4 === 2) noise({ dur: 0.04, vol: 0.12, freq: 7000, at: t, bus: B });
    if (s === 4 || s === 12) noise({ dur: 0.12, vol: 0.14, freq: 1800, type: 'bandpass', at: t, bus: B });
  }
}
function tick() {
  if (!ctx || !musicWanted) return;
  if (nextT < ctx.currentTime - 0.1) nextT = ctx.currentTime + 0.05;
  while (nextT < ctx.currentTime + 0.25) { if (!muted && musicVol > 0) playStep(stepI, nextT); nextT += STEP; stepI = (stepI + 1) % 64; }
}
function startTimer() { if (timer) return; nextT = ctx ? ctx.currentTime + 0.1 : 0; timer = setInterval(tick, 60); }
export function startMusic(mode = 'title') { musicMode = mode; musicWanted = true; if (ctx) startTimer(); }
export function stopMusic() { musicWanted = false; if (timer) { clearInterval(timer); timer = 0; } }
export const musicState = () => ({ on: musicWanted && !!timer, mode: musicMode, ctx: ctx ? ctx.state : 'none' });
