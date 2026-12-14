// Arena layout, collision, ray casts and the bot path grid.
import * as THREE from '../vendor/three.module.min.js';

export const ARENA = { minX: -40, maxX: 40, minZ: -30, maxZ: 30 };
export const boxes = [];
export const ramps = [];

const add = (x, z, w, d, h, kind) => boxes.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, maxY: h, kind });
const mir = (x, z, w, d, h, k) => { add(x, z, w, d, h, k); add(-x, z, w, d, h, k); };
const quad = (x, z, w, d, h, k) => { mir(x, z, w, d, h, k); mir(x, -z, w, d, h, k); };

// Outer walls
add(0, -30.5, 83, 1, 3.2, 'wall'); add(0, 30.5, 83, 1, 3.2, 'wall');
add(-40.5, 0, 1, 60, 3.2, 'wall'); add(40.5, 0, 1, 60, 3.2, 'wall');
// Cover (tall = hide behind, low = jump over / crouch behind)
add(0, 0, 3, 3, 3, 'tall');
mir(8, 0, 1.6, 6, 2.4, 'tall');
quad(4, 8, 3, 1, 1, 'low');
quad(16, 10, 2, 2, 2.4, 'tall');
mir(18, 0, 1, 4, 1, 'low');
quad(24, 18, 4, 2, 2.4, 'tall');
quad(26, 6, 2, 2, 2.4, 'tall');
quad(14, 26.5, 4, 1, 1, 'low');
quad(31, 21, 2, 2, 2.4, 'tall');
quad(31, 10, 1, 4, 1.2, 'low');
// Raised platforms with ramps
add(0, -20, 14, 6, 1.6, 'plat'); add(0, 20, 14, 6, 1.6, 'plat');
for (const zc of [-20, 20]) {
  ramps.push({ minX: -11, maxX: -7, minZ: zc - 3, maxZ: zc + 3, dir: 1, h: 1.6 });
  ramps.push({ minX: 7, maxX: 11, minZ: zc - 3, maxZ: zc + 3, dir: -1, h: 1.6 });
}

export const SPAWNS = {
  blue: [[36, -6], [36, -2], [36, 2], [36, 6]],
  red: [[-36, -6], [-36, -2], [-36, 2], [-36, 6]],
  ffa: [[36, 0], [-36, 0], [20, -27], [-20, 27], [-20, -27], [20, 27]],
};
export const PADS = [[0, -20], [0, 20], [-21, 0], [21, 0]];
export const PATROL = [[0, -20], [0, 20], [-21, 0], [21, 0], [0, -11], [0, 11], [-12, 0], [12, 0], [-28, 0], [28, 0],
  [-20, -14], [20, -14], [-20, 14], [20, 14], [-10, -26], [10, -26], [-10, 26], [10, 26], [0, -26], [0, 26], [-30, -15], [30, 15], [-30, 15], [30, -15]];

function inside(o, x, z) { return x >= o.minX && x <= o.maxX && z >= o.minZ && z <= o.maxZ; }
export function rampH(r, x, z) {
  let t = (x - r.minX) / (r.maxX - r.minX);
  if (r.dir < 0) t = 1 - t;
  return Math.max(0, Math.min(1, t)) * r.h;
}

// Height of the floor under (x,z) for something whose feet are at y.
export function groundHeight(x, z, y) {
  let g = 0;
  for (const b of boxes) if (b.maxY > g && b.maxY <= y + 0.6 && inside(b, x, z)) g = b.maxY;
  for (const r of ramps) if (inside(r, x, z)) { const h = rampH(r, x, z); if (h > g && h <= y + 0.6) g = h; }
  return g;
}
// Highest top under (x,z) (used for pads and the path grid).
export function topAt(x, z) {
  let g = 0;
  for (const b of boxes) if (b.maxY > g && inside(b, x, z)) g = b.maxY;
  for (const r of ramps) if (inside(r, x, z)) g = Math.max(g, rampH(r, x, z));
  return g;
}
export function rampBlocks(x, z, y) {
  for (const r of ramps) if (inside(r, x, z) && rampH(r, x, z) > y + 0.6) return true;
  return false;
}
// Push a circle (radius rad, feet at y) out of boxes it cannot step onto.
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
// Distance along a ray to the first box or the floor (maxT if nothing).
export function rayWorld(ox, oy, oz, dx, dy, dz, maxT) {
  let best = maxT;
  if (dy < -1e-6) { const t = -oy / dy; if (t >= 0 && t < best) best = t; }
  for (const b of boxes) {
    let t0 = 0, t1 = best;
    if (Math.abs(dx) < 1e-9) { if (ox < b.minX || ox > b.maxX) continue; }
    else { let a = (b.minX - ox) / dx, c = (b.maxX - ox) / dx; if (a > c) [a, c] = [c, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 > t1) continue; }
    if (Math.abs(dy) < 1e-9) { if (oy < 0 || oy > b.maxY) continue; }
    else { let a = (0 - oy) / dy, c = (b.maxY - oy) / dy; if (a > c) [a, c] = [c, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 > t1) continue; }
    if (Math.abs(dz) < 1e-9) { if (oz < b.minZ || oz > b.maxZ) continue; }
    else { let a = (b.minZ - oz) / dz, c = (b.maxZ - oz) / dz; if (a > c) [a, c] = [c, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 > t1) continue; }
    if (t0 < best) best = t0;
  }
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
for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
  const x = -39.5 + i, z = -29.5 + j, k = j * GW + i;
  const h = topAt(x, z); cellH[k] = h;
  let ok = h < 2;
  if (ok) for (const b of boxes) {
    if (b.maxY > h + 0.6 && x >= b.minX - 0.55 && x <= b.maxX + 0.55 && z >= b.minZ - 0.55 && z <= b.maxZ + 0.55) { ok = false; break; }
  }
  if (ok) for (const r of ramps) {
    if (x >= r.minX - 0.55 && x <= r.maxX + 0.55 && z >= r.minZ - 0.55 && z <= r.maxZ + 0.55) {
      const cx = Math.max(r.minX, Math.min(x, r.maxX)), cz = Math.max(r.minZ, Math.min(z, r.maxZ));
      if (rampH(r, cx, cz) > h + 0.6) { ok = false; break; }
    }
  }
  cellOk[k] = ok ? 1 : 0;
}
const cellOf = (x, z) => { const i = Math.max(0, Math.min(GW - 1, Math.floor(x + 40))), j = Math.max(0, Math.min(GH - 1, Math.floor(z + 30))); return j * GW + i; };
function nearestOk(c) {
  if (cellOk[c]) return c;
  const ci = c % GW, cj = (c / GW) | 0;
  for (let r = 1; r <= 5; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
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
// Spots right next to cover blocks.
export const COVER = [];
for (const b of boxes) {
  if (b.kind !== 'tall' && b.kind !== 'low') continue;
  const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
  for (const [x, z] of [[b.minX - 0.9, cz], [b.maxX + 0.9, cz], [cx, b.minZ - 0.9], [cx, b.maxZ + 0.9]]) {
    if (Math.abs(x) < 39 && Math.abs(z) < 29 && cellOk[cellOf(x, z)] && cellH[cellOf(x, z)] === 0) COVER.push({ x, z, h: b.maxY });
  }
}

// ---------- Meshes ----------
function gridTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#080b1c'; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#173a75'; g.lineWidth = 3; g.strokeRect(0, 0, 128, 128);
  g.strokeStyle = '#10264f'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(64, 0); g.lineTo(64, 128); g.moveTo(0, 64); g.lineTo(128, 64); g.stroke();
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(20, 15); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function signTexture(text, color) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 160;
  const g = c.getContext('2d');
  g.font = 'bold 110px Arial Black, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = color; g.shadowBlur = 30; g.fillStyle = color; g.fillText(text, 512, 84);
  g.shadowBlur = 0; g.fillStyle = '#ffffff'; g.globalAlpha = 0.7; g.fillText(text, 512, 84);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function wedge(r) {
  const xl = r.dir > 0 ? r.minX : r.maxX, xh = r.dir > 0 ? r.maxX : r.minX, z0 = r.minZ, z1 = r.maxZ, h = r.h;
  const A = [xl, 0, z0], B = [xl, 0, z1], C = [xh, 0, z0], D = [xh, 0, z1], E = [xh, h, z0], F = [xh, h, z1];
  const tris = [A, B, F, A, F, E, C, E, F, C, F, D, A, E, C, B, D, F, A, C, D, A, D, B];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(), 3)); g.computeVertexNormals();
  return g;
}
export function buildArena(scene, lite) {
  const Mat = lite ? THREE.MeshLambertMaterial : THREE.MeshStandardMaterial;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 60), new Mat({ map: gridTexture(), color: 0xffffff }));
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const blockMat = new Mat({ color: 0x262e64, emissive: 0x10143c });
  if (!lite) { blockMat.roughness = 0.45; blockMat.metalness = 0.15; }
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const inst = new THREE.InstancedMesh(unit, blockMat, boxes.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3();
  boxes.forEach((b, i) => { v.set((b.minX + b.maxX) / 2, b.maxY / 2, (b.minZ + b.maxZ) / 2); s.set(b.maxX - b.minX, b.maxY, b.maxZ - b.minZ); m.compose(v, q, s); inst.setMatrixAt(i, m); });
  scene.add(inst);
  // Glowing edge strips, one instanced mesh per colour.
  const COL = { wall: 0xff2bd6, tall: 0x22e6ff, low: 0xffd23f, plat: 0x39ff88 };
  const list = [];
  const S = 0.09;
  for (const b of boxes) {
    const c = COL[b.kind], w = b.maxX - b.minX, d = b.maxZ - b.minZ, h = b.maxY, cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
    const ys = b.kind === 'wall' ? [h, 1.2] : [h];
    for (const y of ys) list.push([cx, y, b.minZ, w + S, S, S, c], [cx, y, b.maxZ, w + S, S, S, c], [b.minX, y, cz, S, S, d + S, c], [b.maxX, y, cz, S, S, d + S, b.kind === 'wall' && y === 1.2 ? 0x22e6ff : c]);
    if (b.kind === 'wall') { const last = list.length; for (let k = last - 4; k < last; k++) list[k][6] = 0x22e6ff; }
    if (b.kind !== 'wall') for (const [x, z] of [[b.minX, b.minZ], [b.maxX, b.minZ], [b.minX, b.maxZ], [b.maxX, b.maxZ]]) list.push([x, h / 2, z, S, h, S, c]);
  }
  const byColor = new Map();
  for (const it of list) { if (!byColor.has(it[6])) byColor.set(it[6], []); byColor.get(it[6]).push(it); }
  for (const [c, items] of byColor) {
    const im = new THREE.InstancedMesh(unit, new THREE.MeshBasicMaterial({ color: c, toneMapped: false }), items.length);
    items.forEach((it, i) => { v.set(it[0], it[1], it[2]); s.set(it[3], it[4], it[5]); m.compose(v, q, s); im.setMatrixAt(i, m); });
    scene.add(im);
  }
  // Ramps
  const rampMat = new Mat({ color: 0x1a3a3a, emissive: 0x062018, side: THREE.DoubleSide });
  const rampEdge = new THREE.MeshBasicMaterial({ color: 0x39ff88, toneMapped: false });
  for (const r of ramps) {
    scene.add(new THREE.Mesh(wedge(r), rampMat));
    const len = Math.hypot(r.maxX - r.minX, r.h), ang = Math.atan2(r.h, r.maxX - r.minX) * (r.dir > 0 ? 1 : -1);
    for (const z of [r.minZ, r.maxZ]) {
      const e = new THREE.Mesh(unit, rampEdge); e.scale.set(len, S, S);
      e.position.set((r.minX + r.maxX) / 2, r.h / 2, z); e.rotation.z = ang; scene.add(e);
    }
  }
  // Base floor glow
  const basePlanes = [];
  for (const sx of [1, -1]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(7, 16), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.16, depthWrite: false, toneMapped: false }));
    p.rotation.x = -Math.PI / 2; p.position.set(sx * 36, 0.02, 0); scene.add(p); basePlanes.push(p);
  }
  // Signs
  for (const [z, ry] of [[-29.94, 0], [29.94, Math.PI]]) {
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(16, 2.5), new THREE.MeshBasicMaterial({ map: signTexture('NEON TAG ARENA', '#ff2bd6'), transparent: true, toneMapped: false }));
    sg.position.set(0, 2.1, z); sg.rotation.y = ry; scene.add(sg);
  }
  // Floating rings over the middle
  const rings = [];
  const ringCols = [0x22e6ff, 0xff2bd6, 0xffd23f];
  ringCols.forEach((c, i) => {
    const t = new THREE.Mesh(new THREE.TorusGeometry(2.4 + i * 0.7, 0.07, 6, lite ? 32 : 48), new THREE.MeshBasicMaterial({ color: c, toneMapped: false }));
    t.position.set(0, 6.5 + i * 0.5, 0); scene.add(t); rings.push(t);
  });
  // Lights
  scene.add(new THREE.HemisphereLight(0x8a96ff, 0x141428, lite ? 1.6 : 1.2));
  const sun = new THREE.DirectionalLight(0xffffff, lite ? 1.1 : 1.0); sun.position.set(12, 30, 18); scene.add(sun);
  const baseLights = [];
  if (!lite) for (const sx of [1, -1]) { const L = new THREE.PointLight(0xffffff, 80, 40, 1.6); L.position.set(sx * 34, 5, 0); scene.add(L); baseLights.push(L); }
  return {
    rings,
    setBaseColors(team) {
      basePlanes[0].material.color.set(team ? 0x2ea8ff : 0xb45cff); basePlanes[1].material.color.set(team ? 0xff3b5c : 0xb45cff);
      if (baseLights.length) { baseLights[0].color.set(team ? 0x2ea8ff : 0xb45cff); baseLights[1].color.set(team ? 0xff3b5c : 0xb45cff); }
    },
  };
}
