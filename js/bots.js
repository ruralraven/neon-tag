// Bot brains: patrol, chase, strafe, jump, take cover, grab power-ups, hold the hill, and miss sometimes.
export const DIFF = {
  easy: { react: 0.95, err: 0.09, gap: 0.65, range: 26, speed: 3.6, turn: 3.2, fov: 1.5, cover: 0.4, jumpy: 0, guns: ['starter'] },
  normal: { react: 0.55, err: 0.058, gap: 0.33, range: 32, speed: 4.2, turn: 5, fov: 1.9, cover: 0.7, jumpy: 0.12, guns: ['starter', 'starter', 'zapper', 'spread', 'beam'] },
  hard: { react: 0.3, err: 0.034, gap: 0.17, range: 38, speed: 4.7, turn: 8, fov: 2.2, cover: 0.85, jumpy: 0.3, guns: ['starter', 'zapper', 'spread', 'beam', 'bounce', 'cannon'] },
};
const TAU = Math.PI * 2;
export const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export function createBrain() {
  return { target: null, vis: false, thinkT: Math.random() * 0.3, reactT: 0, path: null, pi: 0, mode: 'patrol', repathT: 0,
    strafeDir: 1, strafeT: 0, adv: 0, gapT: 0, stuckT: 1, sx: 0, sz: 0, nudgeT: 0, nx: 0, nz: 0, wasEmpty: false, goalPad: null };
}
function follow(a, b) {
  while (b.path && b.pi < b.path.length) {
    const [x, z] = b.path[b.pi]; const dx = x - a.pos.x, dz = z - a.pos.z, d = Math.hypot(dx, dz);
    if (d < 0.6) { b.pi++; continue; }
    return [dx / d, dz / d];
  }
  return null;
}
function goTo(a, b, W, x, z) { b.path = W.findPath(a.pos.x, a.pos.z, x, z); b.pi = 0; }

export function updateBot(a, dt, W) {
  const b = a.bot, D = W.diff, G = W.G, gunRange = Math.min(D.range, (a.gun.range || 60) + 2), obj = W.objective ? W.objective(a) : null;
  if (a.state !== 'alive') { b.path = null; b.target = null; b.mode = 'patrol'; a.vel.x = a.vel.z = 0; return; }
  // --- look around
  b.thinkT -= dt;
  if (b.thinkT <= 0) {
    b.thinkT = 0.2 + Math.random() * 0.1;
    const scan = a.power.scanner > 0;
    let best = null, bs = 1e9, bv = false;
    for (const e of W.enemiesOf(a)) {
      if (e.state !== 'alive') continue;
      const dx = e.pos.x - a.pos.x, dz = e.pos.z - a.pos.z, d = Math.hypot(dx, dz);
      if (d > D.range && !scan) continue;
      const vis = d <= D.range + 6 && W.los(a, e);
      if (!vis && !scan) continue;
      const ang = Math.abs(angDiff(Math.atan2(-dx, -dz), a.yaw));
      const heard = G.time - e.lastFired < 1 && d < 22;
      if (vis && !scan && ang > D.fov && d > 7 && !heard && b.target !== e) continue;
      const s = d + (vis ? 0 : 20) + (e.spawnShield > 0 ? 12 : 0);
      if (s < bs) { bs = s; best = e; bv = vis; }
    }
    if (best !== b.target && best && bv) b.reactT = D.react * (0.7 + Math.random() * 0.6);
    if (best && bv && !b.vis && best === b.target) b.reactT = Math.max(b.reactT, D.react * 0.5);
    b.target = best; b.vis = bv;
  }
  const t = b.target;
  let want = null, speed = D.speed, face = null;
  // --- recharge: maybe duck behind cover
  if (a.recharging > 0 && !b.wasEmpty) {
    b.wasEmpty = true;
    if (t && b.vis && Math.random() < D.cover) {
      let best = null, bd = 14;
      for (const c of W.cover) {
        const d = Math.hypot(c.x - a.pos.x, c.z - a.pos.z);
        if (d < bd && !W.losPoint(t.pos.x, t.pos.y + 1.5, t.pos.z, c.x, 1.0, c.z)) { bd = d; best = c; }
      }
      if (best) { b.mode = 'cover'; goTo(a, b, W, best.x, best.z); }
    }
  }
  if (a.recharging <= 0) b.wasEmpty = false;
  if (b.mode === 'cover') {
    want = follow(a, b);
    if (!want && a.recharging <= 0) { b.mode = 'patrol'; b.path = null; }
    if (t) { face = Math.atan2(-(t.pos.x - a.pos.x), -(t.pos.z - a.pos.z)); }
  } else if (t) {
    b.mode = 'fight';
    const dx = t.pos.x - a.pos.x, dz = t.pos.z - a.pos.z, d = Math.hypot(dx, dz) || 1;
    const close = Math.min(11, gunRange * 0.5);
    if (!b.vis && obj) {
      b.repathT -= dt;
      if (b.repathT <= 0 || !b.path) { goTo(a, b, W, obj[0], obj[1]); b.repathT = 1.2; }
      want = follow(a, b);
    } else if (!b.vis || d > Math.max(16, gunRange * 0.75)) {
      b.repathT -= dt;
      if (b.repathT <= 0 || !b.path) { goTo(a, b, W, t.pos.x, t.pos.z); b.repathT = 0.9 + Math.random() * 0.4; }
      want = follow(a, b);
    } else {
      b.path = null;
      b.strafeT -= dt;
      if (b.strafeT <= 0) { b.strafeT = 0.6 + Math.random() * 1.1; b.strafeDir = Math.random() < 0.5 ? -1 : 1; b.adv = d > close ? 1 : d < 6 ? -1 : 0; if (obj && Math.hypot(obj[0] - a.pos.x, obj[1] - a.pos.z) > 3.5) b.adv = 0.6; }
      const ux = dx / d, uz = dz / d;
      want = [-uz * b.strafeDir + ux * b.adv * 0.7, ux * b.strafeDir + uz * b.adv * 0.7];
      const l = Math.hypot(want[0], want[1]) || 1; want = [want[0] / l, want[1] / l];
      if (!W.walkable(a.pos.x + want[0] * 1.2, a.pos.z + want[1] * 1.2)) { b.strafeDir *= -1; b.strafeT = 0.5; want = null; }
      if (obj && b.adv === 0.6 && want) { const ox = obj[0] - a.pos.x, oz = obj[1] - a.pos.z, ol = Math.hypot(ox, oz) || 1; want = [want[0] * 0.5 + ox / ol * 0.8, want[1] * 0.5 + oz / ol * 0.8]; const l2 = Math.hypot(want[0], want[1]) || 1; want = [want[0] / l2, want[1] / l2]; }
      if (D.jumpy && Math.random() < D.jumpy * dt * 3) W.jump(a);
      speed *= 0.72;
    }
    if (b.vis) face = Math.atan2(-dx, -dz);
    b.reactT -= dt; b.gapT -= dt;
    if (b.vis && b.reactT <= 0 && b.gapT <= 0 && face !== null && Math.abs(angDiff(face, a.yaw)) < 0.3 && d < gunRange + 2) {
      if (W.botFire(a, t)) b.gapT = D.gap * (0.6 + Math.random() * 0.8) * (a.gun.id === 'zapper' ? 0.45 : a.gun.id === 'beam' || a.gun.charge ? 2 : 1);
    }
  } else {
    b.mode = 'patrol';
    want = follow(a, b);
    if (!want && obj && Math.random() < 0.85) { goTo(a, b, W, obj[0] + (Math.random() - 0.5) * 4, obj[1] + (Math.random() - 0.5) * 4); want = follow(a, b); }
    if (!want) {
      const pads = W.pads().filter(p => p.avail && Math.hypot(p.x - a.pos.x, p.z - a.pos.z) < 20);
      if (pads.length && Math.random() < 0.6) { const p = pads[(Math.random() * pads.length) | 0]; goTo(a, b, W, p.x, p.z); }
      else {
        let pts = W.patrol;
        if (G.mode === 'team') { const side = a.team === 'blue' ? -1 : 1; const f = pts.filter(p => p[0] * side > -5); if (Math.random() < 0.7) pts = f; }
        const p = pts[(Math.random() * pts.length) | 0]; goTo(a, b, W, p[0] + (Math.random() - 0.5) * 2, p[1] + (Math.random() - 0.5) * 2);
      }
      want = follow(a, b);
    }
    speed *= 0.85;
  }
  // --- unstick
  b.stuckT -= dt;
  if (b.stuckT <= 0) {
    const moved = Math.hypot(a.pos.x - b.sx, a.pos.z - b.sz);
    if (want && moved < 0.5) { b.path = null; b.repathT = 0; b.nudgeT = 0.5; const ang = Math.random() * TAU; b.nx = Math.cos(ang); b.nz = Math.sin(ang); }
    b.sx = a.pos.x; b.sz = a.pos.z; b.stuckT = 1;
  }
  if (b.nudgeT > 0) { b.nudgeT -= dt; want = [b.nx, b.nz]; }
  // --- turn and move
  const tx = want ? want[0] * speed : 0, tz = want ? want[1] * speed : 0;
  const k = Math.min(1, dt * 8);
  a.vel.x += (tx - a.vel.x) * k; a.vel.z += (tz - a.vel.z) * k;
  if (face === null && want) face = Math.atan2(-want[0], -want[1]);
  if (face !== null) { const dd = angDiff(face, a.yaw), mx = D.turn * dt; a.yaw += Math.max(-mx, Math.min(mx, dd)); }
  let pitch = 0;
  if (t && b.vis) { const dy = (t.pos.y + 1.1) - (a.pos.y + 1.25), dh = Math.hypot(t.pos.x - a.pos.x, t.pos.z - a.pos.z); pitch = Math.atan2(dy, dh); }
  a.pitch += (pitch - a.pitch) * Math.min(1, dt * 6);
}
