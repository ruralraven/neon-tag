// Arenas: layouts, collision, ray casts, the bot path grid and the 3D look of each arena.
import * as THREE from '../vendor/three.module.min.js';
import { rockTextures, addGlowShader, bakeGlow, buildCrystals, buildGlows, buildCliffs, rockGeo, buildBasePad, mergeGeos } from './look.js?v=35';

export const ARENA = { minX: -40, maxX: 40, minZ: -30, maxZ: 30 };
export const boxes = [], ramps = [], jumpPads = [], lifts = [], PADS = [], PATROL = [], COVER = [], HILLS = [];
export const SPAWNS = {
  blue: [[36, -6], [36, -2], [36, 2], [36, 6]],
  red: [[-36, -6], [-36, -2], [-36, 2], [-36, 6]],
  ffa: [[36, 0], [-36, 0], [20, -27], [-20, 27], [-20, -27], [20, 27]],
};
export let CUR = null;

// ---------- Textures ----------
const tex = (c, rx, ry) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (rx) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; } return t; };
const cnv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
function cityFloor() {
  const [c, g] = cnv(128, 128);
  g.fillStyle = '#080b1c'; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#173a75'; g.lineWidth = 3; g.strokeRect(0, 0, 128, 128);
  g.strokeStyle = '#10264f'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(64, 0); g.lineTo(64, 128); g.moveTo(0, 64); g.lineTo(128, 64); g.stroke();
  return tex(c, 20, 15);
}
function spaceFloor() {
  const [c, g] = cnv(128, 128);
  g.fillStyle = '#1b2236'; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#222b44'; g.fillRect(6, 6, 116, 116);
  g.strokeStyle = '#3b4b70'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, 125, 125);
  g.strokeStyle = '#2c3858'; g.lineWidth = 1; for (let i = 22; i < 120; i += 16) { g.beginPath(); g.moveTo(14, i); g.lineTo(114, i); g.stroke(); }
  g.fillStyle = '#6e80b0'; for (const [x, y] of [[10, 10], [118, 10], [10, 118], [118, 118]]) { g.beginPath(); g.arc(x, y, 2.5, 0, 7); g.fill(); }
  g.fillStyle = 'rgba(34,230,255,0.35)'; g.fillRect(60, 6, 8, 116);
  return tex(c, 20, 15);
}
function caveFloor() {
  const [c, g] = cnv(256, 256);
  g.fillStyle = '#251842'; g.fillRect(0, 0, 256, 256);
  seed = 11;
  for (let i = 0; i < 70; i++) { g.fillStyle = rnd() < 0.5 ? '#2e1e4a' : '#1a1030'; g.beginPath(); g.arc(rnd() * 256, rnd() * 256, 6 + rnd() * 22, 0, 7); g.fill(); }
  for (const col of ['rgba(42,255,213,0.55)', 'rgba(255,79,216,0.45)', 'rgba(164,92,255,0.5)']) {
    g.strokeStyle = col; g.lineWidth = 2; g.shadowColor = col; g.shadowBlur = 6;
    for (let k = 0; k < 2; k++) { let x = rnd() * 256, y = rnd() * 256; g.beginPath(); g.moveTo(x, y); for (let s = 0; s < 9; s++) { x += (rnd() - 0.5) * 60; y += (rnd() - 0.5) * 60; g.lineTo(x, y); } g.stroke(); }
  }
  g.shadowBlur = 0;
  return tex(c, 10, 7.5);
}
function citySky() {
  const W = 1024, H = 512, [c, g] = cnv(W, H), hz = H / 2;
  const gr = g.createLinearGradient(0, 0, 0, hz);
  gr.addColorStop(0, '#05010f'); gr.addColorStop(0.5, '#150a42'); gr.addColorStop(0.82, '#4b1473'); gr.addColorStop(1, '#d42b9d');
  g.fillStyle = gr; g.fillRect(0, 0, W, hz); g.fillStyle = '#04020c'; g.fillRect(0, hz, W, hz);
  seed = 7;
  for (let i = 0; i < 320; i++) { g.globalAlpha = 0.25 + rnd() * 0.75; g.fillStyle = rnd() < 0.2 ? '#9ff6ff' : '#ffffff'; const s = rnd() < 0.1 ? 2 : 1; g.fillRect(rnd() * W, rnd() * hz * 0.85, s, s); }
  g.globalAlpha = 1;
  for (const sx of [W * 0.25, W * 0.75]) {
    g.save(); g.beginPath(); g.arc(sx, hz - 62, 58, 0, 7); g.clip();
    const sg = g.createLinearGradient(0, hz - 120, 0, hz); sg.addColorStop(0, '#ffe66a'); sg.addColorStop(1, '#ff2bd6'); g.fillStyle = sg; g.fillRect(sx - 60, hz - 122, 120, 122);
    g.fillStyle = '#4b1473'; for (let k = 0; k < 7; k++) g.fillRect(sx - 60, hz - 62 + k * 9, 120, 1.5 + k * 0.9);
    g.restore();
  }
  const cols = ['#22e6ff', '#ff2bd6', '#ffd23f', '#39ff88'];
  for (let x = 0; x < W;) {
    const w = 14 + rnd() * 34, h = 18 + rnd() * 78; g.fillStyle = '#080419'; g.fillRect(x, hz - h, w, h);
    g.fillStyle = cols[(rnd() * 4) | 0]; g.globalAlpha = 0.9; g.fillRect(x, hz - h, w, 2); g.globalAlpha = 1;
    for (let wy = hz - h + 6; wy < hz - 4; wy += 7) for (let wx = x + 3; wx < x + w - 3; wx += 6) if (rnd() < 0.3) { g.fillStyle = cols[(rnd() * 4) | 0]; g.globalAlpha = 0.7; g.fillRect(wx, wy, 2.5, 3); g.globalAlpha = 1; }
    x += w + 2 + rnd() * 6;
  }
  const hg = g.createLinearGradient(0, hz - 30, 0, hz); hg.addColorStop(0, 'rgba(255,43,214,0)'); hg.addColorStop(1, 'rgba(255,43,214,0.45)'); g.fillStyle = hg; g.fillRect(0, hz - 30, W, 30);
  const t = tex(c); t.wrapS = THREE.RepeatWrapping; return t;
}
function spaceSky() {
  const W = 1024, H = 512, [c, g] = cnv(W, H), hz = H / 2;
  g.fillStyle = '#02030b'; g.fillRect(0, 0, W, H);
  seed = 23;
  for (const col of ['rgba(130,40,220,0.32)', 'rgba(30,110,255,0.28)', 'rgba(255,60,170,0.22)', 'rgba(40,220,255,0.18)']) {
    for (let k = 0; k < 3; k++) { const x = rnd() * W, y = 60 + rnd() * (hz - 40), r = 80 + rnd() * 140; const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, col); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2); }
  }
  for (let i = 0; i < 700; i++) { g.globalAlpha = 0.3 + rnd() * 0.7; g.fillStyle = rnd() < 0.15 ? '#ffe7a8' : rnd() < 0.3 ? '#9fd8ff' : '#ffffff'; const s = rnd() < 0.08 ? 2 : 1; g.fillRect(rnd() * W, rnd() * H * 0.9, s, s); }
  g.globalAlpha = 1;
  const px = W * 0.3, py = hz * 0.62, pr = 62;
  const pg = g.createRadialGradient(px - 20, py - 20, 5, px, py, pr); pg.addColorStop(0, '#ffd27a'); pg.addColorStop(0.6, '#ff6a3d'); pg.addColorStop(1, '#5a1a6a');
  g.fillStyle = pg; g.beginPath(); g.arc(px, py, pr, 0, 7); g.fill();
  g.strokeStyle = 'rgba(255,220,170,0.8)'; g.lineWidth = 5; g.beginPath(); g.ellipse(px, py, pr * 1.8, pr * 0.38, -0.25, 0, 7); g.stroke();
  const mg = g.createRadialGradient(W * 0.72 - 6, hz * 0.4 - 6, 2, W * 0.72, hz * 0.4, 20); mg.addColorStop(0, '#e6efff'); mg.addColorStop(1, '#5a6a9a');
  g.fillStyle = mg; g.beginPath(); g.arc(W * 0.72, hz * 0.4, 20, 0, 7); g.fill();
  const hg = g.createLinearGradient(0, hz - 40, 0, hz + 10); hg.addColorStop(0, 'rgba(34,230,255,0)'); hg.addColorStop(1, 'rgba(34,230,255,0.25)'); g.fillStyle = hg; g.fillRect(0, hz - 40, W, 50);
  g.fillStyle = '#03040c'; g.fillRect(0, hz + 10, W, H);
  const t = tex(c); t.wrapS = THREE.RepeatWrapping; return t;
}
function caveSky() {
  const W = 1024, H = 512, [c, g] = cnv(W, H), hz = H / 2;
  const gr = g.createLinearGradient(0, 0, 0, hz); gr.addColorStop(0, '#010103'); gr.addColorStop(0.6, '#05060c'); gr.addColorStop(1, '#0d0f1c');
  g.fillStyle = gr; g.fillRect(0, 0, W, hz); g.fillStyle = '#05060a'; g.fillRect(0, hz, W, hz);
  seed = 31;
  for (const col of ['rgba(40,230,255,0.10)', 'rgba(255,43,214,0.09)', 'rgba(160,75,255,0.08)']) for (let k = 0; k < 3; k++) { const x = rnd() * W, y = hz * (0.5 + rnd() * 0.5), r = 90 + rnd() * 160; const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, col); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2); }
  for (let i = 0; i < 90; i++) { g.globalAlpha = 0.15 + rnd() * 0.35; g.fillStyle = '#9fb4ff'; g.fillRect(rnd() * W, rnd() * hz * 0.5, 1, 1); }
  g.globalAlpha = 1;
  const t = tex(c); t.wrapS = THREE.RepeatWrapping; return t;
}
function signTexture(text, color) {
  const [c, g] = cnv(1024, 160);
  g.font = 'bold 110px Arial Black, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = color; g.shadowBlur = 30; g.fillStyle = color; g.fillText(text, 512, 84);
  g.shadowBlur = 0; g.fillStyle = '#ffffff'; g.globalAlpha = 0.7; g.fillText(text, 512, 84);
  return tex(c);
}

// ---------- Arena definitions ----------
export const ARENAS = [
  { id: 'city', name: 'Neon City', icon: '🌆', tag: 'Classic', desc: 'Glowing rooftop arena with ramps, platforms and 2 jump pads.', gravity: 22, jump: 7.4,
    pads: [[0, -20], [0, 20], [-21, 0], [21, 0]], hills: [[0, -20], [21, 0], [0, 20], [-21, 0]],
    layout(L) {
      L.add(0, 0, 3, 3, 3, 'tall'); L.mir(8, 0, 1.6, 6, 2.4, 'tall'); L.quad(4, 8, 3, 1, 1, 'low'); L.quad(16, 10, 2, 2, 2.4, 'tall'); L.mir(18, 0, 1, 4, 1, 'low');
      L.quad(24, 18, 4, 2, 2.4, 'tall'); L.quad(26, 6, 2, 2, 2.4, 'tall'); L.quad(14, 26.5, 4, 1, 1, 'low'); L.quad(31, 21, 2, 2, 2.4, 'tall'); L.quad(31, 10, 1, 4, 1.2, 'low');
      L.add(0, -20, 14, 6, 1.6, 'plat'); L.add(0, 20, 14, 6, 1.6, 'plat');
      for (const zc of [-20, 20]) { L.ramp(-11, -7, zc - 3, zc + 3, 1, 1.6); L.ramp(7, 11, zc - 3, zc + 3, -1, 1.6); }
      L.quad(12, 14, 1.2, 1.2, 5, 'pillar');
      L.mir(12, 4, 1.6, 1.6, 1.2, 'crate'); L.mir(12, -4, 1.6, 1.6, 1.2, 'crate'); L.mir(13.2, 5.2, 1, 1, 0.9, 'crate'); L.mir(13.2, -5.2, 1, 1, 0.9, 'crate');
      L.quad(35, 12, 2, 2, 1.2, 'crate'); L.quad(20, 23, 1.6, 1.6, 1.2, 'crate'); L.quad(33, 25, 3, 1.2, 2, 'tall'); L.quad(5, 26, 1, 1, 1.2, 'crate');
      L.pad(0, 12.6, 11, 0, 20); L.pad(0, -12.6, 11, 0, -20);
    },
    theme: { bg: 0x090a1c, fog: [0x0b0a22, 0.016], hemi: [0x7a84d8, 0x0c0c1a], hemiI: [0.6, 1.25], sunI: [0.35, 0.6], skyTint: 0x8d86a6, sky: citySky, floor: cityFloor, tex: 'panel', lights: 4, crystals: cityCrystals, mirror: true, strip: 0x22e6ff,
      blocks: { _: [0x2a3060, 0x0a0c22] }, trims: { wall: 0x22e6ff, tall: 0x22e6ff, low: 0xffd23f, plat: 0x39ff88, pillar: 0xff2bd6, crate: 0xff8a2a },
      wallTrim: [0xff2bd6, 0x22e6ff, 0x22e6ff], panels: [0x22e6ff, 0xff2bd6], ramp: [0x1a3a3a, 0x062018, 0x39ff88], sign: ['NEON TAG ARENA', '#ff2bd6'], pad: 0x39ff88, decor: cityDecor } },
  { id: 'space', name: 'Space Station', icon: '🚀', tag: 'Low gravity', desc: 'Float in low gravity! Jump pads launch you up to the sky decks.', gravity: 9, jump: 6.2,
    pads: [[16, 12], [-16, -12], [0, -20], [0, 20]], hills: [[0, -19], [-22, 8], [0, 19], [22, -8]],
    layout(L) {
      L.add(0, 0, 4, 4, 4.2, 'core'); L.mir(9, 0, 1, 8, 2.4, 'tall');
      L.quad(16, 12, 8, 6, 3.4, 'plat');
      for (const sx of [1, -1]) for (const sz of [1, -1]) L.pad(16 * sx, 5.2 * sz, 10, 16 * sx, 11.5 * sz);
      L.quad(27, 8, 1.2, 5, 2.4, 'tall'); L.quad(25, 22, 5, 1.2, 2, 'tall'); L.add(0, 12, 6, 1, 1.1, 'low'); L.add(0, -12, 6, 1, 1.1, 'low');
      L.quad(6, 20, 3, 1, 1.1, 'low'); L.quad(5, 26, 1.6, 1.6, 1.2, 'crate'); L.quad(32, 15, 2, 2, 1.2, 'crate'); L.quad(12, 25, 2, 3, 2.4, 'tall');
      L.mir(22, 0, 1.6, 1.6, 1.2, 'crate'); L.quad(33, 25, 3, 1.2, 2, 'tall');
    },
    theme: { bg: 0x050816, fog: [0x060a1a, 0.013], hemi: [0x9ab4ff, 0x10121e], hemiI: [0.6, 1.25], sunI: [0.4, 0.65], skyTint: 0xb0b0c0, sky: spaceSky, floor: spaceFloor, tex: 'metal', lights: 4, crystals: spaceCrystals, mirror: true, strip: 0x22e6ff,
      blocks: { _: [0x5a6688, 0x0c1020], core: [0x2a3350, 0x06202e], plat: [0x4a5576, 0x0c1020] }, trims: { wall: 0x22e6ff, tall: 0xff8a2a, low: 0xffd23f, plat: 0x22e6ff, crate: 0xff8a2a, core: 0x22e6ff },
      wallTrim: [0x22e6ff, 0xff8a2a, 0x22e6ff], panels: [0xffffff, 0x22e6ff], ramp: [0x3a4466, 0x0a1020, 0x22e6ff], sign: ['STATION OMEGA-7', '#22e6ff'], pad: 0x22e6ff, decor: spaceDecor } },
  { id: 'cave', name: 'Crystal Cave', icon: '💎', tag: 'Moving lifts', desc: 'A glowing crystal cave with bouncy pads and lifts that go up and down.', gravity: 22, jump: 7.4,
    pads: [[0, -27], [0, 27], [-26, -12], [26, 12]], hills: [[0, -11], [-25, -8], [0, 11], [25, 8]],
    layout(L) {
      L.add(0, 0, 5, 5, 2, 'rock'); L.quad(10, 8, 3, 3, 3.2, 'rock'); L.quad(22, 14, 4, 3, 2.4, 'rock'); L.mir(20, 0, 2, 6, 1.2, 'gem');
      L.quad(31, 21, 4, 4, 3, 'rock'); L.quad(7, 21, 6, 2, 2.4, 'rock'); L.quad(31, 9, 2, 2, 1.2, 'gem'); L.mir(14, 0, 1.4, 1.4, 1.2, 'gem');
      L.add(0, -27, 16, 6, 3, 'plat'); L.add(0, 27, 16, 6, 3, 'plat');
      for (const sx of [1, -1]) for (const sz of [1, -1]) L.lift(9.5 * sx, 27 * sz, 3, 3, 0.15, 3, 7, sx * sz > 0 ? 0 : 0.5);
      L.pad(0, 16.5, 13, 0, 26.5); L.pad(0, -16.5, 13, 0, -26.5); L.pad(26, 0, 12); L.pad(-26, 0, 12);
    },
    theme: { bg: 0x0a0d18, fog: [0x0a0d18, 0.019], hemi: [0x8a9ac0, 0x16121f], hemiI: [0.7, 1.5], sunI: [0.2, 0.4], skyTint: 0xffffff, sky: caveSky, floor: caveFloor, rockFloor: true, cliffs: true, rock: true, lights: 6, crystals: caveCrystals, mirror: false, strip: 0xff2bd6,
      blocks: { _: [0x9aa0b0, 0x020306], gem: [0x9aa0b0, 0x020306], plat: [0x9aa0b0, 0x020306] }, trims: { wall: 0xa45cff, gem: 0x2affd5, plat: 0xff4fd8, rock: null },
      wallTrim: [0xa45cff, null, 0x2affd5], panels: null, ramp: [0x3a2a52, 0x140a22, 0x2affd5], sign: ['CRYSTAL CAVE', '#2affd5'], pad: 0xff4fd8, decor: caveDecor } },
];
export const arenaById = id => ARENAS.find(a => a.id === id) || ARENAS[0];

function helpers() {
  const add = (x, z, w, d, h, kind) => { const b = { minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, maxY: h, kind }; boxes.push(b); return b; };
  const mir = (x, z, w, d, h, k) => { add(x, z, w, d, h, k); add(-x, z, w, d, h, k); };
  const quad = (x, z, w, d, h, k) => { mir(x, z, w, d, h, k); mir(x, -z, w, d, h, k); };
  const ramp = (minX, maxX, minZ, maxZ, dir, h) => ramps.push({ minX, maxX, minZ, maxZ, dir, h });
  const pad = (x, z, vy, tx = null, tz = null) => jumpPads.push({ x, z, vy, tx, tz, r: 1.1 });
  const lift = (x, z, w, d, lo, hi, period, phase) => { const b = add(x, z, w, d, lo, 'lift'); lifts.push({ b, lo, hi, period, phase }); };
  return { add, mir, quad, ramp, pad, lift };
}
export function loadLayout(id) {
  const def = arenaById(id); CUR = def;
  for (const a of [boxes, ramps, jumpPads, lifts, PADS, PATROL, COVER, HILLS]) a.length = 0;
  const L = helpers();
  L.add(0, -30.5, 83, 1, 6.4, 'wall'); L.add(0, 30.5, 83, 1, 6.4, 'wall'); L.add(-40.5, 0, 1, 60, 6.4, 'wall'); L.add(40.5, 0, 1, 60, 6.4, 'wall');
  def.layout(L);
  for (const p of def.pads) PADS.push(p);
  for (const h of def.hills) HILLS.push(h);
  buildGrid();
  return def;
}
// Moving lifts: smooth up, wait, down, wait.
export function updateLifts(time) {
  for (const l of lifts) {
    const u = ((time / l.period + l.phase) % 1 + 1) % 1;
    let k = u < 0.35 ? u / 0.35 : u < 0.5 ? 1 : u < 0.85 ? 1 - (u - 0.5) / 0.35 : 0;
    k = k * k * (3 - 2 * k);
    l.b.maxY = l.lo + (l.hi - l.lo) * k;
  }
}

// ---------- Collision helpers ----------
function inside(o, x, z) { return x >= o.minX && x <= o.maxX && z >= o.minZ && z <= o.maxZ; }
export function rampH(r, x, z) { let t = (x - r.minX) / (r.maxX - r.minX); if (r.dir < 0) t = 1 - t; return Math.max(0, Math.min(1, t)) * r.h; }
export function groundHeight(x, z, y) {
  let g = 0;
  for (const b of boxes) if (b.maxY > g && b.maxY <= y + 0.6 && inside(b, x, z)) g = b.maxY;
  for (const r of ramps) if (inside(r, x, z)) { const h = rampH(r, x, z); if (h > g && h <= y + 0.6) g = h; }
  return g;
}
export function topAt(x, z) {
  let g = 0;
  for (const b of boxes) if (b.maxY > g && inside(b, x, z)) g = b.maxY;
  for (const r of ramps) if (inside(r, x, z)) g = Math.max(g, rampH(r, x, z));
  return g;
}
export function rampBlocks(x, z, y) { for (const r of ramps) if (inside(r, x, z) && rampH(r, x, z) > y + 0.6) return true; return false; }
export function collide(p, rad, y) {
  for (const b of boxes) {
    if (b.maxY <= y + 0.55) continue;
    const cx = Math.max(b.minX, Math.min(p.x, b.maxX)), cz = Math.max(b.minZ, Math.min(p.z, b.maxZ));
    const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
    if (d2 >= rad * rad) continue;
    if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (rad - d) / d; p.x += dx * k; p.z += dz * k; }
    else {
      const l = p.x - b.minX, r = b.maxX - p.x, n = p.z - b.minZ, f = b.maxZ - p.z, m = Math.min(l, r, n, f);
      if (m === l) p.x = b.minX - rad; else if (m === r) p.x = b.maxX + rad; else if (m === n) p.z = b.minZ - rad; else p.z = b.maxZ + rad;
    }
  }
}
// Distance along a ray to the first box or the floor. If out is given, it also gets the surface normal.
export function rayWorld(ox, oy, oz, dx, dy, dz, maxT, out) {
  let best = maxT, ax = -1, sg = 0;
  if (dy < -1e-6) { const t = -oy / dy; if (t >= 0 && t < best) { best = t; ax = 1; sg = 1; } }
  for (const b of boxes) {
    let t0 = 0, t1 = best, a0 = -1, s0 = 0;
    if (Math.abs(dx) < 1e-9) { if (ox < b.minX || ox > b.maxX) continue; }
    else { let a = (b.minX - ox) / dx, c = (b.maxX - ox) / dx, s = -1; if (a > c) { [a, c] = [c, a]; s = 1; } if (a > t0) { t0 = a; a0 = 0; s0 = s; } t1 = Math.min(t1, c); if (t0 > t1) continue; }
    if (Math.abs(dy) < 1e-9) { if (oy < 0 || oy > b.maxY) continue; }
    else { let a = (0 - oy) / dy, c = (b.maxY - oy) / dy, s = -1; if (a > c) { [a, c] = [c, a]; s = 1; } if (a > t0) { t0 = a; a0 = 1; s0 = s; } t1 = Math.min(t1, c); if (t0 > t1) continue; }
    if (Math.abs(dz) < 1e-9) { if (oz < b.minZ || oz > b.maxZ) continue; }
    else { let a = (b.minZ - oz) / dz, c = (b.maxZ - oz) / dz, s = -1; if (a > c) { [a, c] = [c, a]; s = 1; } if (a > t0) { t0 = a; a0 = 2; s0 = s; } t1 = Math.min(t1, c); if (t0 > t1) continue; }
    if (t0 < best) { best = t0; ax = a0; sg = s0; }
  }
  if (out) { out.x = ax === 0 ? sg : 0; out.y = ax === 1 ? sg : 0; out.z = ax === 2 ? sg : 0; out.hit = ax >= 0; }
  return best;
}
export function losClear(x1, y1, z1, x2, y2, z2) {
  const dx = x2 - x1, dy = y2 - y1, dz = z2 - z1, d = Math.hypot(dx, dy, dz);
  if (d < 1e-4) return true;
  return rayWorld(x1, y1, z1, dx / d, dy / d, dz / d, d) >= d - 0.05;
}

// ---------- Path grid (1 unit cells) ----------
const GW = 80, GH = 60, N = GW * GH;
const cellH = new Float32Array(N), cellOk = new Uint8Array(N);
const cellOf = (x, z) => { const i = Math.max(0, Math.min(GW - 1, Math.floor(x + 40))), j = Math.max(0, Math.min(GH - 1, Math.floor(z + 30))); return j * GW + i; };
function buildGrid() {
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const x = -39.5 + i, z = -29.5 + j, k = j * GW + i;
    const h = topAt(x, z); cellH[k] = h;
    let ok = h < 2;
    if (ok) for (const b of boxes) {
      const near = x >= b.minX - 0.55 && x <= b.maxX + 0.55 && z >= b.minZ - 0.55 && z <= b.maxZ + 0.55;
      if (near && (b.kind === 'lift' || b.maxY > h + 0.6)) { ok = false; break; }
    }
    if (ok) for (const r of ramps) {
      if (x >= r.minX - 0.55 && x <= r.maxX + 0.55 && z >= r.minZ - 0.55 && z <= r.maxZ + 0.55) {
        const cx = Math.max(r.minX, Math.min(x, r.maxX)), cz = Math.max(r.minZ, Math.min(z, r.maxZ));
        if (rampH(r, cx, cz) > h + 0.6) { ok = false; break; }
      }
    }
    if (ok) for (const p of jumpPads) if (Math.hypot(x - p.x, z - p.z) < p.r + 0.5) { ok = false; break; }
    cellOk[k] = ok ? 1 : 0;
  }
  for (let x = -35; x <= 35; x += 5) for (let z = -25; z <= 25; z += 5) { const k = cellOf(x, z); if (cellOk[k] && cellH[k] === 0) PATROL.push([x, z]); }
  for (const p of PADS) if (cellOk[cellOf(p[0], p[1])]) PATROL.push([p[0], p[1]]);
  for (const b of boxes) {
    if (b.kind === 'wall' || b.kind === 'plat' || b.kind === 'lift' || b.kind === 'pillar') continue;
    const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
    for (const [x, z] of [[b.minX - 0.9, cz], [b.maxX + 0.9, cz], [cx, b.minZ - 0.9], [cx, b.maxZ + 0.9]]) {
      if (Math.abs(x) < 39 && Math.abs(z) < 29 && cellOk[cellOf(x, z)] && cellH[cellOf(x, z)] === 0) COVER.push({ x, z, h: b.maxY });
    }
  }
}
function nearestOk(c) {
  if (cellOk[c]) return c;
  const ci = c % GW, cj = (c / GW) | 0;
  for (let r = 1; r <= 6; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
    if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
    const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= GW || j >= GH) continue;
    const k = j * GW + i; if (cellOk[k]) return k;
  }
  return -1;
}
export const isWalkable = (x, z) => !!cellOk[cellOf(x, z)];
const gS = new Float32Array(N), from = new Int32Array(N), stamp = new Uint32Array(N), shut = new Uint32Array(N);
let gen = 0;
const heap = [], heapF = [];
function hpush(k, f) { heap.push(k); heapF.push(f); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heapF[p] <= heapF[i]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; [heapF[p], heapF[i]] = [heapF[i], heapF[p]]; i = p; } }
function hpop() { const top = heap[0], lk = heap.pop(), lf = heapF.pop(); if (heap.length) { heap[0] = lk; heapF[0] = lf; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heapF[l] < heapF[m]) m = l; if (r < heap.length && heapF[r] < heapF[m]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; [heapF[m], heapF[i]] = [heapF[i], heapF[m]]; i = m; } } return top; }
const can = (a, b) => cellOk[b] && cellH[b] - cellH[a] <= 0.65;
const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
export function findPath(sx, sz, gx, gz) {
  const s = nearestOk(cellOf(sx, sz)), g = nearestOk(cellOf(gx, gz));
  if (s < 0 || g < 0) return null;
  if (s === g) return [[gx, gz]];
  gen++; heap.length = 0; heapF.length = 0;
  const gi = g % GW, gj = (g / GW) | 0;
  const hfun = k => { const di = Math.abs(k % GW - gi), dj = Math.abs(((k / GW) | 0) - gj); return Math.max(di, dj) + 0.414 * Math.min(di, dj); };
  stamp[s] = gen; gS[s] = 0; from[s] = -1; hpush(s, hfun(s));
  let found = false, iter = 0;
  while (heap.length && iter++ < 6000) {
    const k = hpop();
    if (shut[k] === gen) continue; shut[k] = gen;
    if (k === g) { found = true; break; }
    const ki = k % GW, kj = (k / GW) | 0;
    for (const [di, dj, c] of DIRS) {
      const i = ki + di, j = kj + dj; if (i < 0 || j < 0 || i >= GW || j >= GH) continue;
      const n = j * GW + i;
      if (!can(k, n)) continue;
      if (di && dj && (!can(k, kj * GW + i) || !can(k, j * GW + ki))) continue;
      const ng = gS[k] + c;
      if (stamp[n] !== gen || ng < gS[n]) { stamp[n] = gen; gS[n] = ng; from[n] = k; hpush(n, ng + hfun(n)); }
    }
  }
  if (!found) return null;
  const cells = []; for (let k = g; k !== -1; k = from[k]) cells.push(k);
  cells.reverse();
  const pts = []; let pdx = 99, pdz = 99;
  for (let i = 1; i < cells.length; i++) {
    const a = cells[i - 1], b = cells[i];
    const dx = (b % GW) - (a % GW), dz = ((b / GW) | 0) - ((a / GW) | 0);
    if (dx !== pdx || dz !== pdz) { if (i > 1) pts.push([-39.5 + a % GW, -29.5 + ((a / GW) | 0)]); pdx = dx; pdz = dz; }
  }
  pts.push(cellOk[cellOf(gx, gz)] ? [gx, gz] : [-39.5 + g % GW, -29.5 + ((g / GW) | 0)]);
  return pts;
}
loadLayout('city');

// ---------- Decorations ----------
// ---------- Crystal placement (v3.5) ----------
const CY = 0x19f0ff, MG = 0xff2bd6, PU = 0xa04bff;
function wallCorners(list, size) {
  for (const [x, z] of [[-40, -30], [40, -30], [-40, 30], [40, 30]]) list.push({ x: x * 0.985, y: 6.4, z: z * 0.98, nx: -x * 0.01, ny: 1, nz: -z * 0.01, size, color: (x * z > 0) ? CY : MG, light: 1 });
  for (const z of [-30, 30]) list.push({ x: 0, y: 6.4, z: z * 1.01, nx: 0, ny: 1, nz: -z * 0.02, size: size * 0.75, color: PU, light: 1 });
}
function cityCrystals() {
  const L = []; let i = 0;
  for (const b of boxes) {
    const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
    if (b.kind === 'pillar') L.push({ x: cx, y: b.maxY, z: cz, nx: 0, ny: 1, nz: 0, size: 0.75, color: i++ % 2 ? CY : MG, count: 4 });
    else if (b.kind === 'tall') L.push({ x: b.maxX - 0.3, y: b.maxY, z: b.maxZ - 0.3, nx: 0.2, ny: 1, nz: 0.2, size: 0.5, color: i++ % 2 ? MG : CY, count: 3 });
  }
  wallCorners(L, 2.2);
  return L;
}
function spaceCrystals() {
  const L = [{ x: 0, y: 4.2, z: 0, nx: 0, ny: 1, nz: 0, size: 1.5, color: CY, count: 8, light: 1.4 }];
  let i = 0;
  for (const b of boxes) if (b.kind === 'plat') L.push({ x: b.minX < 0 ? b.minX + 0.6 : b.maxX - 0.6, y: b.maxY, z: b.minZ < 0 ? b.minZ + 0.6 : b.maxZ - 0.6, nx: 0, ny: 1, nz: 0, size: 0.8, color: i++ % 2 ? MG : PU, count: 4, light: 0.6 });
  wallCorners(L, 2);
  return L;
}
function caveCrystals() {
  const L = []; seed = 77;
  const col = () => { const r = rnd(); return r < 0.42 ? CY : r < 0.82 ? MG : PU; };
  // huge clusters growing out of the gorge walls
  for (let x = -36; x <= 36; x += 10 + rnd() * 4) for (const z of [-30, 30]) { const big = rnd() < 0.45; L.push({ x: x + rnd() * 3, y: big ? 3 + rnd() * 9 : 1 + rnd() * 4, z: z * 1.04, nx: (rnd() - 0.5) * 0.6, ny: 0.55 + rnd() * 0.5, nz: -Math.sign(z), size: big ? 3.2 + rnd() * 2.6 : 1.6 + rnd() * 1.2, color: col(), light: big ? 1.2 : 0.8 }); }
  for (let z = -22; z <= 22; z += 11 + rnd() * 3) for (const x of [-40, 40]) { const big = rnd() < 0.5; L.push({ x: x * 1.03, y: big ? 3 + rnd() * 8 : 1 + rnd() * 3, z: z + rnd() * 3, nx: -Math.sign(x), ny: 0.5 + rnd() * 0.5, nz: (rnd() - 0.5) * 0.6, size: big ? 3 + rnd() * 2.4 : 1.5 + rnd(), color: col(), light: big ? 1.2 : 0.8 }); }
  // floor clusters along the walls
  for (let x = -34; x <= 34; x += 7 + rnd() * 5) for (const z of [-30, 30]) if (rnd() < 0.7) L.push({ x, y: 0, z: z * 0.995, nx: 0, ny: 1, nz: -Math.sign(z) * 0.5, size: 0.9 + rnd() * 0.9, color: col(), light: 0.5 });
  // on rocks and gems inside the arena (cover stays the same size for the game)
  for (const b of boxes) {
    if (b.kind === 'wall' || b.kind === 'lift') continue;
    const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2, w = b.maxX - b.minX, d = b.maxZ - b.minZ;
    if (b.kind === 'gem') L.push({ x: cx, y: b.maxY, z: cz, nx: 0, ny: 1, nz: 0, size: Math.min(w, d) * 0.55 + 0.3, color: col(), count: 5, light: 0.7 });
    else if (b.kind === 'rock') L.push({ x: b.minX + 0.3 + rnd() * (w - 0.6), y: b.maxY, z: b.minZ + 0.3 + rnd() * (d - 0.6), nx: rnd() - 0.5, ny: 1.2, nz: rnd() - 0.5, size: 0.5 + rnd() * 0.5, color: col(), light: 0.5 });
  }
  L.push({ x: 0, y: 2, z: 0, nx: 0, ny: 1, nz: 0, size: 2.2, color: MG, count: 9, light: 1.5 });
  return L;
}
function cityDecor(root, ctx) {
  [0x22e6ff, 0xff2bd6, 0xffd23f].forEach((c, i) => {
    const t = new THREE.Mesh(new THREE.TorusGeometry(2.4 + i * 0.7, 0.07, 6, ctx.lite ? 32 : 48), new THREE.MeshBasicMaterial({ color: c, toneMapped: false }));
    t.position.set(0, 6.5 + i * 0.5, 0); root.add(t); ctx.rings.push(t);
  });
}
function spaceDecor(root, ctx) {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(78, 1.8, 6, ctx.lite ? 64 : 120), new THREE.MeshBasicMaterial({ color: 0x3a4a8a, fog: false }));
  ring.position.set(0, 48, -20); ring.rotation.x = Math.PI / 2.4; root.add(ring);
  const glow = new THREE.Mesh(new THREE.TorusGeometry(78, 0.35, 4, ctx.lite ? 64 : 120), new THREE.MeshBasicMaterial({ color: 0x22e6ff, toneMapped: false, fog: false }));
  ring.add(glow); glow.position.z = 1.6;
  const col = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 7, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0x22e6ff, transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide }));
  col.position.set(0, 4.2 + 3.5, 0); root.add(col);
  [0x22e6ff, 0xff8a2a].forEach((c, i) => { const t = new THREE.Mesh(new THREE.TorusGeometry(2.2 + i * 0.6, 0.08, 6, 40), new THREE.MeshBasicMaterial({ color: c, toneMapped: false })); t.position.set(0, 6 + i * 1.4, 0); root.add(t); ctx.rings.push(t); });
  const crateMat = new ctx.Mat({ color: 0x8a96b8, emissive: 0x141a30 }), crates = [];
  for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(ctx.unit, crateMat); const a = i / 8 * Math.PI * 2; m.position.set(Math.cos(a) * 30, 10 + (i % 3) * 2, Math.sin(a) * 22); m.scale.setScalar(1.2 + (i % 2) * 0.6); root.add(m); crates.push(m); }
  return (dt, t) => { ring.rotation.z += dt * 0.03; col.material.opacity = 0.25 + Math.sin(t * 3) * 0.08; crates.forEach((m, i) => { m.rotation.x += dt * 0.3; m.rotation.y += dt * 0.2; m.position.y = 10 + (i % 3) * 2 + Math.sin(t * 0.7 + i) * 0.6; }); };
}
function caveDecor(root, ctx) {
  const shards = [], oct = new THREE.OctahedronGeometry(0.6, 0), cols = [CY, MG, PU];
  for (let i = 0; i < 5; i++) { const sh = new THREE.Mesh(oct, new THREE.MeshBasicMaterial({ color: cols[i % 3], toneMapped: false })); sh.scale.set(0.6, 1.4, 0.6); root.add(sh); shards.push(sh); }
  return (dt, t) => shards.forEach((sh, i) => { const a = t * 0.4 + i / 5 * Math.PI * 2; sh.position.set(Math.cos(a) * 3.6, 6.5 + Math.sin(t * 1.3 + i) * 0.5, Math.sin(a) * 3.6); sh.rotation.y += dt * 1.5; });
}

// ---------- Meshes ----------
const UNIT = new THREE.BoxGeometry(1, 1, 1);
function wedge(r) {
  const xl = r.dir > 0 ? r.minX : r.maxX, xh = r.dir > 0 ? r.maxX : r.minX, z0 = r.minZ, z1 = r.maxZ, h = r.h;
  const A = [xl, 0, z0], B = [xl, 0, z1], C = [xh, 0, z0], D = [xh, 0, z1], E = [xh, h, z0], F = [xh, h, z1];
  const tris = [A, B, F, A, F, E, C, E, F, C, F, D, A, E, C, B, D, F, A, C, D, A, D, B];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(), 3)); g.computeVertexNormals();
  return g;
}
export function buildArena(scene, lite, fancy) {
  const def = CUR, T = def.theme, root = new THREE.Group(); scene.add(root);
  const Mat = lite ? THREE.MeshLambertMaterial : THREE.MeshStandardMaterial;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3();
  scene.background = new THREE.Color(T.bg); scene.fog = new THREE.FogExp2(T.fog[0], T.fog[1]);
  const crystals = T.crystals ? T.crystals() : [];
  const sky = new THREE.Mesh(new THREE.SphereGeometry(180, 32, 16), new THREE.MeshBasicMaterial({ map: T.sky(), color: T.skyTint || 0xffffff, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false }));
  sky.renderOrder = -100; sky.frustumCulled = false; root.add(sky);
  const mirror = fancy && T.mirror !== false;
  let floorMat;
  if (T.rockFloor) { const rt = rockTextures('rock', 9, 7); floorMat = new Mat({ map: rt.map, color: 0x80848f }); if (!lite) { floorMat.bumpMap = rt.bump; floorMat.bumpScale = 3; floorMat.roughness = 0.88; floorMat.metalness = 0; } else rt.bump.dispose(); }
  else { floorMat = new Mat({ map: T.floor(), color: 0xb0b0c0, transparent: mirror, opacity: mirror ? 0.8 : 1 }); if (!lite) { floorMat.roughness = 0.3; floorMat.metalness = 0.2; } }
  addGlowShader(floorMat, T.rockFloor ? 0.6 : 0.55);
  const fgeo = new THREE.PlaneGeometry(80, 60, lite ? 32 : 48, lite ? 24 : 36); bakeGlow(fgeo, crystals, v => v.set(v.x, 0, -v.y));
  const floor = new THREE.Mesh(fgeo, floorMat); floor.rotation.x = -Math.PI / 2; floor.renderOrder = -10; root.add(floor);
  // Blocks, grouped by colour
  const groups = new Map();
  for (const b of boxes) { if (b.kind === 'lift' || (T.cliffs && b.kind === 'wall')) continue; const key = T.blocks[b.kind] ? b.kind : '_'; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(b); }
  if (T.rock) {
    // Cave: every rock is one merged, jagged mesh with crystal light baked onto it
    const parts = []; const mm = new THREE.Matrix4();
    for (const list of groups.values()) for (const b of list) { const g = rockGeo().clone(); mm.compose(v.set((b.minX + b.maxX) / 2, b.maxY / 2, (b.minZ + b.maxZ) / 2), q, s.set(b.maxX - b.minX, b.maxY, b.maxZ - b.minZ)); g.applyMatrix4(mm); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(1, (b.maxX - b.minX + b.maxZ - b.minZ) / 4), uv.getY(i) * Math.max(1, b.maxY / 2)); parts.push(g); }
    const geo = mergeGeos(parts); parts.forEach(g => g.dispose()); bakeGlow(geo, crystals);
    const tt = rockTextures('rock', 1, 1), mat = new Mat({ map: tt.map, color: 0xa8aebc, emissive: lite ? 0x0c0d12 : 0x030406, flatShading: true });
    if (!lite) { mat.bumpMap = tt.bump; mat.bumpScale = 3; mat.roughness = 0.92; mat.metalness = 0; } else tt.bump.dispose();
    addGlowShader(mat, 1.5); root.add(new THREE.Mesh(geo, mat)); groups.clear();
  }
  for (const [key, list] of groups) {
    const [c, em] = T.blocks[key];
    const mat = new Mat({ color: c, emissive: em }); if (!lite) { mat.roughness = T.rock ? 0.92 : 0.45; mat.metalness = T.rock ? 0 : 0.15; }
    const tk = T.rock ? 'rock' : T.tex;
    if (tk) { const tt = rockTextures(tk, 1, 1); mat.map = tt.map; if (!lite) { mat.bumpMap = tt.bump; mat.bumpScale = T.rock ? 3 : 1.2; } else tt.bump.dispose(); }
    if (T.rock) mat.flatShading = true;
    const inst = new THREE.InstancedMesh(T.rock ? rockGeo() : UNIT, mat, list.length);
    const instM = mirror ? new THREE.InstancedMesh(UNIT, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(0.35) }), list.length) : null;
    list.forEach((b, i) => {
      s.set(b.maxX - b.minX, b.maxY, b.maxZ - b.minZ); v.set((b.minX + b.maxX) / 2, b.maxY / 2, (b.minZ + b.maxZ) / 2); m.compose(v, q, s); inst.setMatrixAt(i, m);
      if (instM) { v.y = -b.maxY / 2; m.compose(v, q, s); instM.setMatrixAt(i, m); }
    });
    root.add(inst); if (instM) root.add(instM);
  }
  // Glowing trims
  const list = [], S = 0.09;
  const edge = (b, y, c) => { if (c == null) return; const w = b.maxX - b.minX, d = b.maxZ - b.minZ, cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
    list.push([cx, y, b.minZ, w + S, S, S, c], [cx, y, b.maxZ, w + S, S, S, c], [b.minX, y, cz, S, S, d + S, c], [b.maxX, y, cz, S, S, d + S, c]); };
  for (const b of boxes) {
    if (b.kind === 'lift') continue;
    const c = T.trims[b.kind] === undefined ? 0x22e6ff : T.trims[b.kind], h = b.maxY;
    if (b.kind === 'wall') { if (T.cliffs) continue; edge(b, h, T.wallTrim[0]); edge(b, 3.2, T.wallTrim[1]); edge(b, 1.0, T.wallTrim[2]); continue; }
    if (c == null) continue;
    edge(b, h, c);
    if (b.kind === 'crate') edge(b, h / 2, 0xffd23f);
    if (b.kind === 'tall' || b.kind === 'pillar' || b.kind === 'core') edge(b, h * 0.5, c === 0x22e6ff ? 0xff2bd6 : 0x22e6ff);
    for (const [x, z] of [[b.minX, b.minZ], [b.maxX, b.minZ], [b.minX, b.maxZ], [b.maxX, b.maxZ]]) list.push([x, h / 2, z, S, h, S, c]);
  }
  if (T.panels) {
    for (let x = -36; x <= 36; x += 6) for (const z of [-29.93, 29.93]) list.push([x, 4.8, z, 3, 0.16, 0.06, (x / 6) % 2 ? T.panels[0] : T.panels[1]]);
    for (let z = -24; z <= 24; z += 6) for (const x of [-39.93, 39.93]) list.push([x, 4.8, z, 0.06, 0.16, 3, (z / 6) % 2 ? T.panels[0] : T.panels[1]]);
  }
  const n0 = list.length;
  if (mirror) for (let i = 0; i < n0; i++) { const it = list[i]; list.push([it[0], -it[1], it[2], it[3], it[4], it[5], it[6]]); }
  const byColor = new Map();
  for (const it of list) { if (!byColor.has(it[6])) byColor.set(it[6], []); byColor.get(it[6]).push(it); }
  for (const [c, items] of byColor) {
    const im = new THREE.InstancedMesh(UNIT, new THREE.MeshBasicMaterial({ color: c, toneMapped: false }), items.length);
    items.forEach((it, i) => { v.set(it[0], it[1], it[2]); s.set(it[3], it[4], it[5]); m.compose(v, q, s); im.setMatrixAt(i, m); });
    root.add(im);
  }
  // Ramps
  const rampMat = new Mat({ color: T.ramp[0], emissive: T.ramp[1], side: THREE.DoubleSide }), rampEdge = new THREE.MeshBasicMaterial({ color: T.ramp[2], toneMapped: false });
  for (const r of ramps) {
    root.add(new THREE.Mesh(wedge(r), rampMat));
    const len = Math.hypot(r.maxX - r.minX, r.h), ang = Math.atan2(r.h, r.maxX - r.minX) * (r.dir > 0 ? 1 : -1);
    for (const z of [r.minZ, r.maxZ]) { const e = new THREE.Mesh(UNIT, rampEdge); e.scale.set(len, S, S); e.position.set((r.minX + r.maxX) / 2, r.h / 2, z); e.rotation.z = ang; root.add(e); }
  }
  // Floor markings
  const lineMat = c => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false });
  const flat = (geom, c, x, z) => { const o = new THREE.Mesh(geom, lineMat(c)); o.rotation.x = -Math.PI / 2; o.position.set(x, 0.015, z); o.renderOrder = -9; root.add(o); return o; };
  if (def.id === 'city') {
    flat(new THREE.RingGeometry(5.4, 5.7, 48), 0x22e6ff, 0, 0); flat(new THREE.RingGeometry(9.9, 10.05, 64), 0xff2bd6, 0, 0);
    flat(new THREE.PlaneGeometry(0.2, 60), 0x22e6ff, 0, 0); for (const x of [-26, 26]) flat(new THREE.PlaneGeometry(0.2, 60), 0x39ff88, x, 0);
    flat(new THREE.PlaneGeometry(80, 0.2), 0x22e6ff, 0, 0);
  } else if (def.id === 'space') {
    flat(new THREE.RingGeometry(3.4, 3.9, 40), 0xff8a2a, 0, 0); flat(new THREE.RingGeometry(6, 6.15, 48), 0x22e6ff, 0, 0);
    for (const x of [-30, 30]) flat(new THREE.PlaneGeometry(0.25, 60), 0xff8a2a, x, 0);
  } else {
    flat(new THREE.RingGeometry(4.2, 4.5, 40), 0x2affd5, 0, 0); flat(new THREE.RingGeometry(7.5, 7.65, 48), 0xff4fd8, 0, 0);
  }
  // Laser-tag boundary strip just inside the walls
  for (const z of [-29.85, 29.85]) flat(new THREE.PlaneGeometry(79.6, 0.16), T.strip, 0, z);
  for (const x of [-39.85, 39.85]) flat(new THREE.PlaneGeometry(0.16, 59.6), T.strip, x, 0);
  // Base glow
  const basePads = [1, -1].map(sx => buildBasePad(root, sx * 36, 0, 7, 16, lite));
  // Signs
  for (const [z, ry] of [[-29.94, 0], [29.94, Math.PI]]) {
    const mat = new THREE.MeshBasicMaterial({ map: signTexture(T.sign[0], T.sign[1]), transparent: true, toneMapped: false, side: THREE.DoubleSide });
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(16, 2.5), mat); sg.position.set(0, def.id === 'cave' ? 4.6 : 2.1, z); sg.rotation.y = ry; root.add(sg);
  }
  // Jump pads: a glowing disc with rings that float up
  const padFx = [];
  for (const p of jumpPads) {
    const g = new THREE.Group(); g.position.set(p.x, topAt(p.x, p.z), p.z); root.add(g);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(p.r, p.r * 1.1, 0.12, 24), new THREE.MeshBasicMaterial({ color: T.pad, toneMapped: false })); disc.position.y = 0.06; g.add(disc);
    const inner = new THREE.Mesh(new THREE.CircleGeometry(p.r * 0.7, 24), new THREE.MeshBasicMaterial({ color: 0x0a0c22 })); inner.rotation.x = -Math.PI / 2; inner.position.y = 0.125; g.add(inner);
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.5, 3), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })); arrow.position.y = 0.6; g.add(arrow);
    const rs = [];
    for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(p.r * 0.85, 0.04, 4, 24), new THREE.MeshBasicMaterial({ color: T.pad, transparent: true, depthWrite: false, toneMapped: false })); r.rotation.x = Math.PI / 2; g.add(r); rs.push(r); }
    padFx.push({ rs, arrow });
  }
  // Lifts
  const liftFx = [];
  const liftMat = new Mat({ color: T.rock ? 0x4a4e5c : 0x4a3a6a, emissive: T.rock ? 0x05060a : 0x1a1030 }), liftGlow = new THREE.MeshBasicMaterial({ color: 0x2affd5, toneMapped: false });
  for (const l of lifts) {
    const b = l.b, w = b.maxX - b.minX, d = b.maxZ - b.minZ;
    const body = new THREE.Mesh(UNIT, liftMat); body.position.set((b.minX + b.maxX) / 2, 0, (b.minZ + b.maxZ) / 2); root.add(body);
    const top = new THREE.Group(); top.position.copy(body.position); root.add(top);
    for (const [x, z, sx, sz] of [[0, -d / 2, w, S], [0, d / 2, w, S], [-w / 2, 0, S, d], [w / 2, 0, S, d]]) { const e = new THREE.Mesh(UNIT, liftGlow); e.scale.set(sx + S, S * 1.5, sz + S); e.position.set(x, 0, z); top.add(e); }
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.4, 4), liftGlow); arrow.position.y = 0.3; top.add(arrow);
    liftFx.push({ l, body, top, arrow, w, d });
  }
  // Decorations and lights
  const rings = [];
  const decoUpdate = T.decor(root, { lite, Mat, unit: UNIT, rings }) || null;
  root.add(new THREE.HemisphereLight(T.hemi[0], T.hemi[1], lite ? T.hemiI[1] : T.hemiI[0]));
  const sun = new THREE.DirectionalLight(0xc8d4ff, lite ? T.sunI[1] : T.sunI[0]); sun.position.set(12, 30, 18); root.add(sun);
  // Crystals, their fake glow, gorge cliffs and coloured lights
  const cr = buildCrystals(root, crystals, lite);
  for (const im of cr.meshes) im.geometry.userData.keep = true;
  const glowPts = buildGlows(root, crystals.map(c => { const l = Math.hypot(c.nx, c.ny, c.nz) || 1; return { x: c.x + c.nx / l * c.size * 0.9, y: c.y + c.ny / l * c.size * 0.9, z: c.z + c.nz / l * c.size * 0.9, color: c.color, size: c.size * (lite ? 2.6 : 3.4), k: lite ? 1.4 : 0.55 }; }), T.fog[1], lite ? 260 : 700);
  if (T.cliffs) {
    const rt = rockTextures('rock', 1, 1);
    const cliffMat = new Mat({ map: rt.map, color: 0x9aa0b0, side: THREE.DoubleSide, flatShading: true });
    if (!lite) { cliffMat.bumpMap = rt.bump; cliffMat.bumpScale = 4; cliffMat.roughness = 0.95; cliffMat.metalness = 0; } else rt.bump.dispose();
    addGlowShader(cliffMat, 1.6);
    buildCliffs(root, cliffMat, { lite, clusters: crystals });
  }
  const crystalLights = [];
  if (!lite) crystals.filter(c => c.light).sort((a, b) => b.size * b.light - a.size * a.light).slice(0, T.lights || 0).forEach(c => {
    const l = Math.hypot(c.nx, c.ny, c.nz) || 1, L = new THREE.PointLight(c.color, 26 * c.size * c.light, 14 + c.size * 5, 1.4);
    L.position.set(Math.max(-38, Math.min(38, c.x + c.nx / l * 2.5)), c.y + c.size * 1.2, Math.max(-28, Math.min(28, c.z + c.nz / l * 2.5))); root.add(L); crystalLights.push(L);
  });
  const baseLights = [];
  if (!lite) for (const sx of [1, -1]) { const L = new THREE.PointLight(0xffffff, 14, 24, 1.6); L.position.set(sx * 36, 6, 0); root.add(L); baseLights.push(L); }
  return {
    root, rings, sky, def, info: { crystals: cr.count, clusters: crystals.length, lights: crystalLights.length + baseLights.length, cliffs: !!T.cliffs, fog: scene.fog.isFogExp2 ? 'exp2' : 'linear', basePads: basePads.length },
    setLights(on) { for (const L of crystalLights) L.visible = on; this.info.lightsOn = on; },
    setBaseColors(team) {
      basePads[0].setColor(team ? 0x2ea8ff : 0xb45cff); basePads[1].setColor(team ? 0xff3b5c : 0xb45cff);
      if (baseLights.length) { baseLights[0].color.set(team ? 0x2ea8ff : 0xb45cff); baseLights[1].color.set(team ? 0xff3b5c : 0xb45cff); }
    },
    update(dt, t) {
      for (const r of rings) { r.rotation.x += dt * 0.3; r.rotation.y += dt * (0.2 + r.position.y * 0.02); }
      for (const p of padFx) { p.rs.forEach((r, i) => { const k = (t * 0.9 + i / 3) % 1; r.position.y = 0.15 + k * 1.6; r.material.opacity = (1 - k) * 0.9; r.scale.setScalar(1 - k * 0.3); }); p.arrow.position.y = 0.6 + Math.sin(t * 5) * 0.12; }
      for (const f of liftFx) { const h = f.l.b.maxY; f.body.scale.set(f.w, Math.max(0.02, h), f.d); f.body.position.y = h / 2; f.top.position.y = h; f.arrow.rotation.y += dt * 2; }
      if (decoUpdate) decoUpdate(dt, t);
      if (glowPts) glowPts.material.uniforms.uT.value = t;
    },
    dispose() {
      scene.remove(root);
      root.traverse(o => {
        if (o.geometry && o.geometry !== UNIT && !o.geometry.userData.keep) o.geometry.dispose();
        if (o.material) for (const mm of [].concat(o.material)) { if (mm.map) mm.map.dispose(); mm.dispose(); }
      });
    },
  };
}
