// Sound effects made on the fly with WebAudio (no sound files).
let ctx = null, master = null;
let muted = false;
try { muted = localStorage.getItem('neontag.muted') === '1'; } catch (e) { /* private mode */ }
export const isMuted = () => muted;
export function initAudio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      ctx = new AC(); master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
  } catch (e) { ctx = null; }
}
export function setMuted(m) {
  muted = m;
  try { localStorage.setItem('neontag.muted', m ? '1' : '0'); } catch (e) { /* ignore */ }
  if (master) master.gain.value = m ? 0 : 0.5;
}
function tone({ type = 'sine', f0, f1 = f0, dur = 0.15, vol = 0.3, delay = 0, attack = 0.005 }) {
  if (!ctx || muted || vol < 0.004) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + attack + dur + 0.05);
}
const seq = (notes, type, vol, step, dur) => notes.forEach((f, i) => tone({ type, f0: f, dur, vol, delay: i * step }));
export const sfx = {
  laser(v = 1, k = 1) { tone({ type: 'square', f0: 1500 * k, f1: 280 * k, dur: 0.12, vol: 0.09 * v }); tone({ type: 'sine', f0: 2400 * k, f1: 700 * k, dur: 0.1, vol: 0.07 * v }); },
  boom(p = 1) { tone({ type: 'sawtooth', f0: 500, f1: 70, dur: 0.35 + p * 0.25, vol: 0.14 }); tone({ type: 'sine', f0: 1800, f1: 200, dur: 0.3, vol: 0.1 }); },
  coin() { seq([988, 1319], 'square', 0.1, 0.07, 0.12); },
  charge() { tone({ type: 'sine', f0: 300, f1: 900, dur: 0.12, vol: 0.05 }); },
  hit() { tone({ type: 'triangle', f0: 1300, dur: 0.05, vol: 0.2 }); },
  tag() { seq([880, 1175, 1568], 'square', 0.1, 0.06, 0.09); },
  tagged() { tone({ type: 'sawtooth', f0: 650, f1: 110, dur: 0.55, vol: 0.14 }); },
  block() { tone({ type: 'sine', f0: 420, f1: 1000, dur: 0.12, vol: 0.16 }); },
  power() { seq([523, 659, 784, 1047], 'triangle', 0.18, 0.07, 0.1); },
  empty() { tone({ type: 'square', f0: 200, dur: 0.05, vol: 0.06 }); },
  recharge() { tone({ type: 'sine', f0: 280, f1: 1200, dur: 1.1, vol: 0.06 }); },
  jump() { tone({ type: 'sine', f0: 320, f1: 640, dur: 0.12, vol: 0.1 }); },
  beep(hi) { tone({ type: 'square', f0: hi ? 1320 : 660, dur: hi ? 0.35 : 0.14, vol: 0.12 }); },
  respawn() { tone({ type: 'triangle', f0: 400, f1: 1600, dur: 0.3, vol: 0.12 }); },
  click() { tone({ type: 'triangle', f0: 900, dur: 0.04, vol: 0.1 }); },
  win() { seq([523, 659, 784, 1047, 1319], 'triangle', 0.18, 0.11, 0.18); },
  lose() { seq([523, 440, 392, 330], 'triangle', 0.15, 0.15, 0.2); },
};
