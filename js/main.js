// Neon Tag Arena: main game (setup, input, rules, HUD, camera, loop).
import * as THREE from '../vendor/three.module.min.js';
import * as A from './arena.js';
import { makeCharacter, animateCharacter } from './actors.js';
import { sfx, initAudio, setMuted, isMuted } from './audio.js';
import { createBrain, updateBot, DIFF, angDiff } from './bots.js';

const $ = id => document.getElementById(id);
const qs = new URLSearchParams(location.search);
const finePointer = matchMedia('(any-pointer: fine)').matches;
let isTouch = matchMedia('(pointer: coarse)').matches || ('ontouchstart' in window && !finePointer);
const lite = qs.has('lite') ? qs.get('lite') !== '0' : isTouch;

const TEAM_COLORS = { blue: 0x2ea8ff, red: 0xff3b5c };
const FFA_COLORS = [0x2ea8ff, 0xff3b5c, 0x39ff88, 0xffd23f, 0xb45cff, 0xff8a2a];
const BOT_NAMES = ['Zap', 'Bolt', 'Nova', 'Pixel', 'Turbo', 'Comet', 'Blink', 'Echo', 'Sparky', 'Glitch', 'Rocket', 'Flash'];
const POWER = {
  rapid: { icon: '⚡', name: 'Rapid Fire', color: '#ffd23f', hex: 0xffd23f, dur: 8 },
  shield: { icon: '🛡️', name: 'Shield', color: '#22e6ff', hex: 0x22e6ff, dur: 8 },
  speed: { icon: '👟', name: 'Speed Boots', color: '#39ff88', hex: 0x39ff88, dur: 8 },
  scanner: { icon: '📡', name: 'Scanner', color: '#ff2bd6', hex: 0xff2bd6, dur: 10 },
};
const PTYPES = Object.keys(POWER);
const MAX_CHARGE = 5, RECHARGE = 1.3, OUT_TIME = 3, SPAWN_SHIELD = 2, MATCH_TIME = 180, FFA_GOAL = 15, FFA_TIME = 300, PAD_RESPAWN = 12;

// ---------- Renderer & scene ----------
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lite, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lite ? 1.35 : 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x05060f);
scene.fog = new THREE.Fog(0x05060f, 45, 120);
const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 200);
const arena = A.buildArena(scene, lite);

const G = {
  mode: 'team', diff: 'normal', state: 'title', prevState: 'play', actors: [], player: null, time: 0, clock: MATCH_TIME, cd: 0,
  score: { blue: 0, red: 0 }, pads: [], lite, camDist: 4, fps: 60, frames: 0, stats: { shots: 0, beams: 0 },
  input: { joyX: 0, joyY: 0, joyMag: 0, mouseFire: false, touchFire: false, jumpPressed: false },
  best: loadBest(), newBest: false, locked: false, wasLocked: false,
};
function loadBest() { try { return Object.assign({ team: 0, ffa: 0 }, JSON.parse(localStorage.getItem('neontag.best') || '{}')); } catch (e) { return { team: 0, ffa: 0 }; } }
function saveBest() { try { localStorage.setItem('neontag.best', JSON.stringify(G.best)); } catch (e) { /* ignore */ } }

// ---------- Particles ----------
function dotTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d');
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c);
}
const PCOUNT = lite ? 160 : 400;
const pPos = new Float32Array(PCOUNT * 3), pCol = new Float32Array(PCOUNT * 3), pVel = new Float32Array(PCOUNT * 3), pLife = new Float32Array(PCOUNT);
for (let i = 0; i < PCOUNT; i++) pPos[i * 3 + 1] = -100;
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
const points = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: lite ? 0.4 : 0.3, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: dotTexture(), toneMapped: false }));
points.frustumCulled = false; scene.add(points);
let pNext = 0;
const tmpC = new THREE.Color();
function emit(x, y, z, color, n, spd = 4) {
  if (lite) n = Math.ceil(n * 0.5);
  tmpC.set(color);
  for (let k = 0; k < n; k++) {
    const i = pNext; pNext = (pNext + 1) % PCOUNT;
    pPos[i * 3] = x; pPos[i * 3 + 1] = y; pPos[i * 3 + 2] = z;
    const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u), s = spd * (0.4 + Math.random() * 0.8);
    pVel[i * 3] = r * Math.cos(th) * s; pVel[i * 3 + 1] = Math.abs(u) * s + 1; pVel[i * 3 + 2] = r * Math.sin(th) * s;
    pCol[i * 3] = tmpC.r; pCol[i * 3 + 1] = tmpC.g; pCol[i * 3 + 2] = tmpC.b; pLife[i] = 0.45 + Math.random() * 0.4;
  }
}
function updateParticles(dt) {
  const fade = Math.max(0, 1 - dt * 2.2);
  for (let i = 0; i < PCOUNT; i++) {
    if (pLife[i] <= 0) continue;
    pLife[i] -= dt;
    if (pLife[i] <= 0) { pPos[i * 3 + 1] = -100; continue; }
    pVel[i * 3 + 1] -= 7 * dt;
    pPos[i * 3] += pVel[i * 3] * dt; pPos[i * 3 + 1] += pVel[i * 3 + 1] * dt; pPos[i * 3 + 2] += pVel[i * 3 + 2] * dt;
    pCol[i * 3] *= fade; pCol[i * 3 + 1] *= fade; pCol[i * 3 + 2] *= fade;
  }
  pGeo.attributes.position.needsUpdate = true; pGeo.attributes.color.needsUpdate = true;
}

// ---------- Laser beams ----------
const coreGeo = new THREE.CylinderGeometry(0.035, 0.035, 1, 6, 1, true), glowGeo = new THREE.CylinderGeometry(0.11, 0.11, 1, 8, 1, true);
const beams = [];
for (let i = 0; i < 24; i++) {
  const g = new THREE.Group();
  const cm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const gm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  g.add(new THREE.Mesh(coreGeo, cm), new THREE.Mesh(glowGeo, gm)); g.visible = false; scene.add(g);
  beams.push({ g, cm, gm, life: 0 });
}
let beamNext = 0;
const UP = new THREE.Vector3(0, 1, 0), tv = new THREE.Vector3();
function spawnBeam(M, P, color) {
  const b = beams[beamNext]; beamNext = (beamNext + 1) % beams.length;
  tv.subVectors(P, M); const len = tv.length(); if (len < 0.05) return;
  b.g.position.addVectors(M, P).multiplyScalar(0.5);
  b.g.quaternion.setFromUnitVectors(UP, tv.normalize());
  b.g.scale.set(1, len, 1); b.cm.color.set(0xffffff).lerp(tmpC.set(color), 0.35); b.gm.color.set(color);
  b.cm.opacity = 1; b.gm.opacity = 0.4; b.life = 0.14; b.g.visible = true; G.stats.beams++;
}
function updateBeams(dt) {
  for (const b of beams) if (b.life > 0) {
    b.life -= dt; const k = Math.max(0, b.life / 0.14);
    b.cm.opacity = k; b.gm.opacity = 0.4 * k; b.g.scale.x = b.g.scale.z = 0.5 + k * 0.5;
    if (b.life <= 0) b.g.visible = false;
  }
}

// ---------- Power-up pads ----------
function padTexture(type) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const P = POWER[type];
  const gr = g.createRadialGradient(64, 64, 10, 64, 64, 62); gr.addColorStop(0, P.color); gr.addColorStop(0.55, P.color + '88'); gr.addColorStop(1, P.color + '00');
  g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill();
  g.fillStyle = 'rgba(8,10,30,0.85)'; g.beginPath(); g.arc(64, 64, 40, 0, 7); g.fill();
  g.font = '50px "Noto Color Emoji", "Apple Color Emoji", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(P.icon, 64, 68);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const padTex = {}; for (const t of PTYPES) padTex[t] = padTexture(t);
const ringGeo = new THREE.RingGeometry(0.85, 1.15, 32);
G.pads = A.PADS.map(([x, z], i) => {
  const y = A.topAt(x, z);
  const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, side: THREE.DoubleSide, toneMapped: false, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(x, y + 0.04, z); scene.add(ring);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: padTex[PTYPES[i % 4]], transparent: true, depthWrite: false }));
  sprite.scale.set(1.3, 1.3, 1); sprite.position.set(x, y + 1.2, z); scene.add(sprite);
  return { x, z, y, type: PTYPES[i % 4], avail: true, t: 0, ring, sprite, phase: i };
});
function setPad(p, type) { p.type = type; p.sprite.material.map = padTex[type]; p.ring.material.color.set(POWER[type].hex); p.avail = true; p.sprite.visible = true; p.ring.material.opacity = 0.9; }
function resetPads() { G.pads.forEach((p, i) => setPad(p, PTYPES[i % 4])); }
function givePower(a, p) {
  a.power[p.type] = POWER[p.type].dur;
  p.avail = false; p.t = PAD_RESPAWN; p.sprite.visible = false; p.ring.material.opacity = 0.2;
  emit(p.x, p.y + 1, p.z, POWER[p.type].hex, 20, 3);
  if (a.isPlayer) { sfx.power(); popup('powerpop', POWER[p.type].icon + ' ' + POWER[p.type].name + '!'); }
}
function updatePads(dt) {
  for (const p of G.pads) {
    p.phase += dt;
    if (p.avail) {
      p.sprite.position.y = p.y + 1.2 + Math.sin(p.phase * 2.5) * 0.15;
      if (G.state === 'play') for (const a of G.actors) {
        if (a.state === 'alive' && Math.abs(a.pos.x - p.x) < 1.2 && Math.abs(a.pos.z - p.z) < 1.2 && Math.abs(a.pos.y - p.y) < 1.2) { givePower(a, p); break; }
      }
    } else if (G.state === 'play') { p.t -= dt; if (p.t <= 0) setPad(p, PTYPES[(Math.random() * 4) | 0]); }
  }
}

// ---------- Actors ----------
function makeActor(o) {
  const model = makeCharacter(o.color, lite); scene.add(model.group);
  return Object.assign({ pos: new THREE.Vector3(), vel: new THREE.Vector3(), vy: 0, onGround: true, yaw: 0, pitch: 0, state: 'alive', outT: 0, spawnShield: 0,
    power: { rapid: 0, shield: 0, speed: 0, scanner: 0 }, charge: MAX_CHARGE, recharging: 0, cool: 0, regenT: 0, tags: 0, outs: 0, lastFired: -99, model, bot: null, isPlayer: false }, o);
}
const isEnemy = (a, b) => a !== b && (G.mode === 'ffa' || a.team !== b.team);
function spawnList(a) { return G.mode === 'team' ? A.SPAWNS[a.team] : A.SPAWNS.ffa; }
function placeAt(a, x, z) {
  a.pos.set(x, A.topAt(x, z), z); a.vel.set(0, 0, 0); a.vy = 0; a.onGround = true;
  a.yaw = Math.atan2(x, z); a.pitch = 0; // face the middle
}
function respawn(a, first) {
  const list = spawnList(a);
  let best = list[0], bs = -1;
  for (const s of list) {
    let near = 1e9; for (const e of G.actors) if (e !== a && isEnemy(a, e) && e.state === 'alive') near = Math.min(near, Math.hypot(e.pos.x - s[0], e.pos.z - s[1]));
    for (const e of G.actors) if (e !== a && e.state === 'alive' && Math.hypot(e.pos.x - s[0], e.pos.z - s[1]) < 0.8) near -= 50;
    near += Math.random() * 4;
    if (near > bs) { bs = near; best = s; }
  }
  placeAt(a, best[0], best[1]);
  a.state = 'alive'; a.spawnShield = first ? 0 : SPAWN_SHIELD; a.charge = MAX_CHARGE; a.recharging = 0; a.cool = 0;
  if (!first) { emit(a.pos.x, a.pos.y + 1, a.pos.z, a.color, 24, 3); if (a.isPlayer) { sfx.respawn(); $('outmsg').classList.add('hidden'); } }
}
function setupMatch() {
  for (const a of G.actors) { scene.remove(a.model.group); a.model.dispose(); }
  G.actors = [];
  const names = BOT_NAMES.slice().sort(() => Math.random() - 0.5);
  if (G.mode === 'team') {
    G.player = makeActor({ name: 'You', team: 'blue', color: TEAM_COLORS.blue, isPlayer: true });
    G.actors.push(G.player);
    for (let i = 0; i < 3; i++) G.actors.push(makeActor({ name: names.pop(), team: 'blue', color: TEAM_COLORS.blue }));
    for (let i = 0; i < 4; i++) G.actors.push(makeActor({ name: names.pop(), team: 'red', color: TEAM_COLORS.red }));
  } else {
    G.player = makeActor({ name: 'You', team: 'p0', color: FFA_COLORS[0], isPlayer: true });
    G.actors.push(G.player);
    for (let i = 1; i < 6; i++) G.actors.push(makeActor({ name: names.pop(), team: 'p' + i, color: FFA_COLORS[i] }));
  }
  for (const a of G.actors) if (!a.isPlayer) a.bot = createBrain();
  // starting spots: each actor gets its own
  const used = { blue: 0, red: 0, ffa: 0 };
  for (const a of G.actors) {
    const key = G.mode === 'team' ? a.team : 'ffa', s = A.SPAWNS[key][used[key]++ % A.SPAWNS[key].length];
    placeAt(a, s[0], s[1]);
  }
  G.score = { blue: 0, red: 0 }; G.time = 0; G.clock = G.mode === 'team' ? MATCH_TIME : FFA_TIME; G.newBest = false;
  G.stats = { shots: 0, beams: 0 };
  resetPads(); arena.setBaseColors(G.mode === 'team');
  $('feed').innerHTML = '';
  G.state = 'countdown'; G.cd = 3.4; G.lastCd = -1;
}

// ---------- Movement ----------
function moveActor(a, dt) {
  const ox = a.pos.x, oz = a.pos.z, y = a.pos.y;
  let nx = ox + a.vel.x * dt; if (A.rampBlocks(nx, oz, y)) nx = ox;
  let nz = oz + a.vel.z * dt; if (A.rampBlocks(nx, nz, y)) nz = oz;
  a.pos.x = nx; a.pos.z = nz;
  A.collide(a.pos, 0.38, y);
  a.pos.x = Math.max(-39.55, Math.min(39.55, a.pos.x)); a.pos.z = Math.max(-29.55, Math.min(29.55, a.pos.z));
  a.vy -= 22 * dt; a.pos.y += a.vy * dt;
  const g = A.groundHeight(a.pos.x, a.pos.z, Math.max(y, a.pos.y));
  if (a.pos.y <= g) { a.pos.y = g; a.vy = 0; a.onGround = true; }
  else if (a.onGround && a.vy <= 0 && a.pos.y - g < 0.45) { a.pos.y = g; a.vy = 0; }
  else a.onGround = false;
}
function separate() {
  const L = G.actors;
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
    const a = L[i], b = L[j]; if (a.state !== 'alive' || b.state !== 'alive' || Math.abs(a.pos.y - b.pos.y) > 1.5) continue;
    const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz);
    if (d < 0.75 && d > 1e-4) { const k = (0.75 - d) / d * 0.5; a.pos.x -= dx * k; a.pos.z -= dz * k; b.pos.x += dx * k; b.pos.z += dz * k; }
  }
}

// ---------- Shooting ----------
const SPH = [[0.55, 0.42], [1.1, 0.46], [1.62, 0.32]];
function rayActor(o, d, a) {
  const shielded = a.power.shield > 0 || a.spawnShield > 0;
  const list = shielded ? [[1.0, 1.05]] : SPH;
  let best = Infinity;
  for (const [h, r] of list) {
    const cx = a.pos.x - o.x, cy = a.pos.y + h - o.y, cz = a.pos.z - o.z;
    const tca = cx * d.x + cy * d.y + cz * d.z; if (tca < 0) continue;
    const d2 = cx * cx + cy * cy + cz * cz - tca * tca; if (d2 > r * r) continue;
    const t = tca - Math.sqrt(r * r - d2); if (t < best) best = t;
  }
  return best;
}
function castRay(o, d, maxT, shooter, minT = 0) {
  let best = A.rayWorld(o.x, o.y, o.z, d.x, d.y, d.z, maxT), hit = null;
  for (const b of G.actors) {
    if (b === shooter || b.state !== 'alive' || !isEnemy(shooter, b)) continue;
    const t = rayActor(o, d, b); if (t > minT && t < best) { best = t; hit = b; }
  }
  return { t: best, actor: hit, point: new THREE.Vector3(o.x + d.x * best, o.y + d.y * best, o.z + d.z * best) };
}
function muzzle(a) {
  const cp = Math.cos(a.pitch), sp = Math.sin(a.pitch), fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw), rx = Math.cos(a.yaw), rz = -Math.sin(a.yaw);
  return new THREE.Vector3(a.pos.x + rx * 0.3 + fx * cp * 0.8, a.pos.y + 1.25 + sp * 0.8, a.pos.z + rz * 0.3 + fz * cp * 0.8);
}
const chest = a => new THREE.Vector3(a.pos.x, a.pos.y + 1.1, a.pos.z);
function canFire(a) { return a.state === 'alive' && a.cool <= 0 && a.recharging <= 0 && (a.power.rapid > 0 || a.charge > 0); }
function useCharge(a) {
  const rapid = a.power.rapid > 0;
  if (!rapid) { a.charge--; if (a.charge <= 0) { a.charge = 0; a.recharging = RECHARGE; if (a.isPlayer) sfx.recharge(); } }
  a.cool = rapid ? 0.09 : 0.19; a.regenT = 0.6; a.lastFired = G.time; a.spawnShield = 0;
}
let soundBudget = 0;
function fireSound(a) {
  if (a.isPlayer) { sfx.laser(1); return; }
  if (soundBudget > 4) return; soundBudget++;
  const d = a.pos.distanceTo(G.player.pos); sfx.laser(Math.max(0, 0.7 / (1 + d / 8)));
}
function tag(shooter, target) {
  if (target.state !== 'alive') return false;
  const c = chest(target);
  if (target.power.shield > 0 || target.spawnShield > 0) {
    emit(c.x, c.y, c.z, 0x22e6ff, 10, 2.5);
    if (shooter.isPlayer || target.isPlayer) sfx.block();
    return false;
  }
  target.state = 'out'; target.outT = OUT_TIME; target.outs++; shooter.tags++;
  target.power = { rapid: 0, shield: 0, speed: 0, scanner: 0 }; target.vel.set(0, 0, 0);
  if (G.mode === 'team') G.score[shooter.team]++;
  emit(c.x, c.y, c.z, target.color, 34, 5);
  feed(shooter, target);
  if (shooter.isPlayer) { sfx.tag(); popup('popup', '+1 Tag!'); hitMarker(); }
  if (target.isPlayer) { sfx.tagged(); $('outmsg').classList.remove('hidden'); G.input.mouseFire = false; }
  if (G.mode === 'ffa' && shooter.tags >= FFA_GOAL) setTimeout(() => endMatch(), 400);
  return true;
}
let assistTarget = null;
function findAssist() {
  const camF = camForward(G.player), cp = camera.position, M = muzzle(G.player);
  let best = null, ba = 0.11;
  for (const e of G.actors) {
    if (e.state !== 'alive' || !isEnemy(G.player, e)) continue;
    const c = chest(e), vx = c.x - cp.x, vy = c.y - cp.y, vz = c.z - cp.z, d = Math.hypot(vx, vy, vz);
    if (d > 45) continue;
    const ang = Math.acos(Math.max(-1, Math.min(1, (vx * camF.x + vy * camF.y + vz * camF.z) / d)));
    if (ang < ba && A.losClear(M.x, M.y, M.z, c.x, c.y, c.z)) { ba = ang; best = e; }
  }
  return best;
}
function playerFire() {
  const p = G.player;
  if (!canFire(p)) { if (p.recharging > 0 && G.time - (G.lastEmpty || 0) > 0.5) { G.lastEmpty = G.time; sfx.empty(); } return; }
  const d = camForward(p), cp = camera.position;
  let P;
  const as = isTouch ? findAssist() : null;
  if (as) P = chest(as);
  else {
    const o = new THREE.Vector3(cp.x + d.x * G.camDist, cp.y + d.y * G.camDist, cp.z + d.z * G.camDist);
    P = castRay(o, d, 90, p, 0).point;
  }
  const M = muzzle(p), dir = new THREE.Vector3().subVectors(P, M); const len = dir.length(); dir.normalize();
  const res = castRay(M, dir, len + 0.6, p, 0);
  useCharge(p); G.stats.shots++;
  spawnBeam(M, res.point, p.color); fireSound(p);
  emit(res.point.x, res.point.y, res.point.z, p.color, 4, 1.5);
  if (res.actor) { if (!tag(p, res.actor)) hitMarker(); }
}
function botFire(a, t) {
  if (!canFire(a)) return false;
  const M = muzzle(a), C = chest(t), dist = M.distanceTo(C);
  let err = DIFF[G.diff].err * (Math.hypot(t.vel.x, t.vel.z) > 3 ? 1.35 : 1);
  const g = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;
  C.x += g() * dist * err; C.y += g() * dist * err * 0.7; C.z += g() * dist * err;
  const dir = new THREE.Vector3().subVectors(C, M).normalize();
  const res = castRay(M, dir, dist + 6, a, 0);
  useCharge(a); spawnBeam(M, res.point, a.color); fireSound(a);
  emit(res.point.x, res.point.y, res.point.z, a.color, 3, 1.5);
  if (res.actor) tag(a, res.actor);
  return true;
}
const W = {
  G, get diff() { return DIFF[G.diff]; },
  enemiesOf: a => G.actors.filter(b => isEnemy(a, b)),
  los: (a, b) => A.losClear(a.pos.x, a.pos.y + 1.5, a.pos.z, b.pos.x, b.pos.y + 1.1, b.pos.z),
  losPoint: A.losClear, findPath: A.findPath, walkable: A.isWalkable, cover: A.COVER, patrol: A.PATROL, pads: () => G.pads, botFire,
};

// ---------- Input ----------
const keys = {};
addEventListener('keydown', e => {
  if (e.repeat) { if (e.code === 'Space') e.preventDefault(); return; }
  keys[e.code] = true;
  if (e.code === 'Space') { G.input.jumpPressed = true; e.preventDefault(); }
  if (e.code === 'KeyN') toggleMute();
  if (e.code === 'Escape' || e.code === 'KeyP') { if (G.state === 'play' || G.state === 'countdown') pauseGame(); else if (G.state === 'paused' && e.code === 'KeyP') resumeGame(); }
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; G.input.mouseFire = false; G.input.touchFire = false; });
function requestLock() { try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* not supported */ } }
canvas.addEventListener('mousedown', e => {
  if (isTouch || (G.state !== 'play' && G.state !== 'countdown')) return;
  if (!G.locked) { requestLock(); return; }
  if (e.button === 0) G.input.mouseFire = true;
});
addEventListener('mouseup', e => { if (e.button === 0) G.input.mouseFire = false; });
addEventListener('mousemove', e => {
  if (!G.locked || !G.player) return;
  aimBy(e.movementX * 0.0024, e.movementY * 0.0024);
});
document.addEventListener('pointerlockchange', () => {
  G.locked = document.pointerLockElement === canvas;
  if (G.locked) G.wasLocked = true;
  else { G.input.mouseFire = false; if (G.wasLocked && (G.state === 'play' || G.state === 'countdown')) pauseGame(); G.wasLocked = false; }
});
function aimBy(dx, dy) { const p = G.player; p.yaw -= dx; p.pitch = Math.max(-0.6, Math.min(0.75, p.pitch - dy)); }

// Touch: left side = joystick, right side = aim drag, plus Fire and Jump buttons.
const joy = { id: null, ox: 0, oy: 0 }, aimT = { id: null, x: 0, y: 0 };
const touchLayer = $('touch');
touchLayer.addEventListener('touchstart', e => {
  e.preventDefault();
  for (const t of e.changedTouches) {
    if (t.clientX < innerWidth * 0.42 && joy.id === null) {
      joy.id = t.identifier; joy.ox = t.clientX; joy.oy = t.clientY;
      const j = $('joy'); j.style.left = t.clientX + 'px'; j.style.top = t.clientY + 'px'; j.classList.remove('hidden'); $('joyhint').classList.add('hidden');
      $('joy-knob').style.transform = '';
    } else if (aimT.id === null) { aimT.id = t.identifier; aimT.x = t.clientX; aimT.y = t.clientY; }
  }
}, { passive: false });
touchLayer.addEventListener('touchmove', e => {
  e.preventDefault();
  for (const t of e.changedTouches) {
    if (t.identifier === joy.id) {
      let dx = t.clientX - joy.ox, dy = t.clientY - joy.oy; const l = Math.hypot(dx, dy), R = 50;
      if (l > R) { dx *= R / l; dy *= R / l; }
      const mag = Math.min(1, l / R);
      G.input.joyX = l > 6 ? dx / R : 0; G.input.joyY = l > 6 ? -dy / R : 0; G.input.joyMag = mag;
      $('joy-knob').style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    } else if (t.identifier === aimT.id && G.player && (G.state === 'play' || G.state === 'countdown')) {
      aimBy((t.clientX - aimT.x) * 0.0062, (t.clientY - aimT.y) * 0.0062); aimT.x = t.clientX; aimT.y = t.clientY;
    }
  }
}, { passive: false });
function touchEnd(e) {
  for (const t of e.changedTouches) {
    if (t.identifier === joy.id) { joy.id = null; G.input.joyX = G.input.joyY = G.input.joyMag = 0; $('joy').classList.add('hidden'); }
    if (t.identifier === aimT.id) aimT.id = null;
  }
}
touchLayer.addEventListener('touchend', touchEnd); touchLayer.addEventListener('touchcancel', touchEnd);
function holdButton(el, down, up) {
  el.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); el.classList.add('down'); down(); }, { passive: false });
  const end = e => { e.preventDefault(); e.stopPropagation(); el.classList.remove('down'); if (up) up(); };
  el.addEventListener('touchend', end, { passive: false }); el.addEventListener('touchcancel', end, { passive: false });
  el.addEventListener('mousedown', e => { e.stopPropagation(); el.classList.add('down'); down(); });
  el.addEventListener('mouseup', e => { e.stopPropagation(); el.classList.remove('down'); if (up) up(); });
  el.addEventListener('mouseleave', () => { if (el.classList.contains('down')) { el.classList.remove('down'); if (up) up(); } });
}
holdButton($('b-fire'), () => { G.input.touchFire = true; }, () => { G.input.touchFire = false; });
holdButton($('b-jump'), () => { G.input.jumpPressed = true; });
addEventListener('touchstart', () => { if (!isTouch) { isTouch = true; applyInputMode(); } }, { passive: true });
function applyInputMode() {
  $('touch').classList.toggle('hidden', !isTouch);
  $('keyhint').classList.add('hidden');
  buildHow();
}

// ---------- Camera ----------
function camForward(a) { const cp = Math.cos(a.pitch); return new THREE.Vector3(-Math.sin(a.yaw) * cp, Math.sin(a.pitch), -Math.cos(a.yaw) * cp); }
function updateCamera() {
  const p = G.player; if (!p) return;
  const rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
  const side = innerWidth < innerHeight ? 0.6 : 0.85;
  const T = new THREE.Vector3(p.pos.x + rx * side, p.pos.y + 1.75, p.pos.z + rz * side);
  const d = camForward(p);
  const want = innerWidth < innerHeight ? 4.8 : 4.3;
  const t = A.rayWorld(T.x, T.y, T.z, -d.x, -d.y, -d.z, want + 0.3);
  const dist = Math.max(0.6, Math.min(want, t - 0.3));
  camera.position.set(T.x - d.x * dist, Math.max(0.35, T.y - d.y * dist), T.z - d.z * dist);
  camera.lookAt(T.x + d.x * 10, T.y + d.y * 10, T.z + d.z * 10);
  G.camDist = camera.position.distanceTo(T) + 0.25;
}
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h); camera.aspect = w / h; camera.fov = w < h ? 82 : 70; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

// ---------- Rules / update ----------
function updatePlayer(dt) {
  const p = G.player, inp = G.input;
  if (p.state === 'alive') {
    let mx = 0, mz = 0;
    if (keys.KeyW || keys.ArrowUp) mz += 1; if (keys.KeyS || keys.ArrowDown) mz -= 1;
    if (keys.KeyA || keys.ArrowLeft) mx -= 1; if (keys.KeyD || keys.ArrowRight) mx += 1;
    mx += inp.joyX; mz += inp.joyY;
    const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }
    const sprint = keys.ShiftLeft || keys.ShiftRight || inp.joyMag > 0.95;
    const sp = (sprint ? 6.4 : 4.5) * (p.power.speed > 0 ? 1.45 : 1);
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
    const tx = (fx * mz + rx * mx) * sp, tz = (fz * mz + rz * mx) * sp, k = Math.min(1, dt * 12);
    p.vel.x += (tx - p.vel.x) * k; p.vel.z += (tz - p.vel.z) * k;
    if (inp.jumpPressed && p.onGround) { p.vy = 7.4; p.onGround = false; sfx.jump(); }
    const firing = inp.mouseFire || inp.touchFire;
    if (isTouch && firing) { // light aim assist: ease toward a target near the crosshair
      assistTarget = findAssist();
      if (assistTarget) { const dx = assistTarget.pos.x - p.pos.x, dz = assistTarget.pos.z - p.pos.z; p.yaw += angDiff(Math.atan2(-dx, -dz), p.yaw) * Math.min(1, dt * 2.5); }
    }
    if (firing) playerFire();
  } else { p.vel.x = p.vel.z = 0; }
  inp.jumpPressed = false;
  moveActor(p, dt);
}
function updateTimers(a, dt) {
  a.cool = Math.max(0, a.cool - dt);
  if (a.recharging > 0) { a.recharging -= dt; if (a.recharging <= 0) { a.recharging = 0; a.charge = MAX_CHARGE; } }
  else if (a.charge < MAX_CHARGE) { a.regenT -= dt; if (a.regenT <= 0) { a.charge++; a.regenT = 0.4; } }
  for (const k of PTYPES) if (a.power[k] > 0) a.power[k] = Math.max(0, a.power[k] - dt);
  if (a.spawnShield > 0) a.spawnShield = Math.max(0, a.spawnShield - dt);
  if (a.state === 'out') { a.outT -= dt; if (a.outT <= 0) respawn(a, false); }
}
function step(dt) {
  soundBudget = Math.max(0, soundBudget - dt * 30);
  if (G.state === 'countdown') {
    G.cd -= dt;
    const n = Math.ceil(G.cd - 0.4);
    if (n !== G.lastCd) {
      G.lastCd = n; const el = $('countdown'); el.classList.remove('hidden');
      if (n > 0) { el.textContent = n; sfx.beep(false); } else { el.textContent = 'GO!'; sfx.beep(true); }
    }
    if (G.cd <= 0) { G.state = 'play'; setTimeout(() => { if (G.state !== 'countdown') $('countdown').classList.add('hidden'); }, 600); }
  } else if (G.state === 'play') {
    G.time += dt; G.clock -= dt;
    updatePlayer(dt);
    for (const a of G.actors) if (a.bot) { updateBot(a, dt, W); moveActor(a, dt); }
    separate();
    for (const a of G.actors) updateTimers(a, dt);
    if (G.clock <= 0) { G.clock = 0; endMatch(); }
  }
  if (G.state !== 'title') updatePads(dt);
  for (const r of arena.rings) r.rotation.x += dt * 0.3, r.rotation.y += dt * (0.2 + r.position.y * 0.02);
  updateBeams(dt); updateParticles(dt);
  for (const a of G.actors) animateCharacter(a.model, a, dt, performance.now() / 1000);
  if (G.player) updateCamera(); else { const t = performance.now() / 6000; camera.position.set(Math.sin(t) * 34, 16, Math.cos(t) * 26); camera.lookAt(0, 0, 0); }
  if (G.state !== 'title') { updateHUD(); drawMap(); }
}

// ---------- HUD ----------
const setHTML = (el, s) => { if (el._s !== s) { el._s = s; el.innerHTML = s; } };
const fmt = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const pips = [...document.querySelectorAll('#charge i')];
function updateHUD() {
  const p = G.player;
  setHTML($('sb-time'), fmt(G.clock));
  if (G.mode === 'team') {
    setHTML($('sb-left'), '<span class="blue">BLUE ' + G.score.blue + '</span>');
    setHTML($('sb-right'), '<span class="red">' + G.score.red + ' RED</span>');
  } else {
    let lead = null; for (const a of G.actors) if (!a.isPlayer && (!lead || a.tags > lead.tags)) lead = a;
    setHTML($('sb-left'), '<span class="blue">You ' + p.tags + '</span>');
    setHTML($('sb-right'), '<span class="gold">' + lead.name + ' ' + lead.tags + '</span> <span style="opacity:.7;font-size:.8em">/' + FFA_GOAL + '</span>');
  }
  const rapid = p.power.rapid > 0;
  $('charge').classList.toggle('rapid', rapid);
  pips.forEach((el, i) => el.classList.toggle('off', !rapid && (p.recharging > 0 || i >= p.charge)));
  $('recharge').classList.toggle('hidden', !(p.recharging > 0));
  if (p.recharging > 0) $('recharge-fill').style.width = Math.round((1 - p.recharging / RECHARGE) * 100) + '%';
  let pw = '';
  for (const k of PTYPES) if (p.power[k] > 0) pw += '<span class="pw" style="color:' + POWER[k].color + '">' + POWER[k].icon + ' ' + Math.ceil(p.power[k]) + '</span>';
  if (p.spawnShield > 0) pw += '<span class="pw" style="color:#9aa6d8">🛡️ safe</span>';
  setHTML($('powers'), pw);
  if (p.state === 'out') setHTML($('out-n'), String(Math.max(1, Math.ceil(p.outT))));
  $('cross').classList.toggle('out', p.state === 'out');
  $('lockhint').classList.toggle('hidden', isTouch || G.locked || G.state !== 'play' || qs.has('test'));
}
function popup(id, text) { const el = $(id); el.textContent = text; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
let hitT = 0;
function hitMarker() { const c = $('cross'); c.classList.add('hit'); clearTimeout(hitT); hitT = setTimeout(() => c.classList.remove('hit'), 160); sfx.hit(); }
function feed(s, t) {
  const f = $('feed'), d = document.createElement('div');
  const col = a => '#' + a.color.toString(16).padStart(6, '0');
  d.innerHTML = '<b style="color:' + col(s) + '">' + s.name + '</b> tagged <b style="color:' + col(t) + '">' + t.name + '</b>';
  f.prepend(d); while (f.children.length > 3) f.lastChild.remove();
  setTimeout(() => d.remove(), 4000);
}
// Mini-map
const mm = $('minimap'), mctx = mm.getContext('2d');
const mapBg = document.createElement('canvas'); mapBg.width = 160; mapBg.height = 120;
(() => {
  const g = mapBg.getContext('2d'); g.fillStyle = 'rgba(8,10,30,0.2)'; g.fillRect(0, 0, 160, 120);
  for (const b of A.boxes) {
    if (b.kind === 'wall') continue;
    g.fillStyle = b.kind === 'plat' ? 'rgba(57,255,136,0.35)' : b.kind === 'low' ? 'rgba(255,210,63,0.55)' : 'rgba(34,230,255,0.6)';
    g.fillRect((b.minX + 40) * 2, (b.minZ + 30) * 2, (b.maxX - b.minX) * 2, (b.maxZ - b.minZ) * 2);
  }
  g.fillStyle = 'rgba(57,255,136,0.25)'; for (const r of A.ramps) g.fillRect((r.minX + 40) * 2, (r.minZ + 30) * 2, (r.maxX - r.minX) * 2, (r.maxZ - r.minZ) * 2);
})();
let mapFrame = 0;
function drawMap() {
  if (lite && (mapFrame++ & 1)) return;
  const p = G.player, g = mctx, X = x => (x + 40) * 2, Z = z => (z + 30) * 2;
  g.clearRect(0, 0, 160, 120);
  if (G.mode === 'team') { g.fillStyle = 'rgba(46,168,255,0.18)'; g.fillRect(X(32.5), Z(-8), 14, 32); g.fillStyle = 'rgba(255,59,92,0.18)'; g.fillRect(X(-39.5), Z(-8), 14, 32); }
  g.drawImage(mapBg, 0, 0);
  for (const pd of G.pads) if (pd.avail) { g.fillStyle = POWER[pd.type].color; g.fillRect(X(pd.x) - 3, Z(pd.z) - 3, 6, 6); }
  const scan = p.power.scanner > 0, pulse = 0.6 + 0.4 * Math.sin(performance.now() / 120);
  for (const a of G.actors) {
    if (a === p || a.state !== 'alive') continue;
    const col = '#' + a.color.toString(16).padStart(6, '0');
    if (!isEnemy(p, a)) { g.fillStyle = col; g.beginPath(); g.arc(X(a.pos.x), Z(a.pos.z), 3.2, 0, 7); g.fill(); continue; }
    const recent = G.time - a.lastFired < 0.8 && a.pos.distanceTo(p.pos) < 25;
    if (scan) { g.fillStyle = col; g.beginPath(); g.arc(X(a.pos.x), Z(a.pos.z), 3.6, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,43,214,' + pulse + ')'; g.lineWidth = 1.5; g.beginPath(); g.arc(X(a.pos.x), Z(a.pos.z), 6, 0, 7); g.stroke(); }
    else if (recent) { g.globalAlpha = 0.6; g.fillStyle = col; g.beginPath(); g.arc(X(a.pos.x), Z(a.pos.z), 2.6, 0, 7); g.fill(); g.globalAlpha = 1; }
  }
  g.save(); g.translate(X(p.pos.x), Z(p.pos.z)); g.rotate(-p.yaw);
  g.fillStyle = '#ffffff'; g.strokeStyle = '#000'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -6); g.lineTo(4.5, 4.5); g.lineTo(0, 2); g.lineTo(-4.5, 4.5); g.closePath(); g.fill(); g.stroke();
  g.restore();
  if (scan) { g.fillStyle = '#ff2bd6'; g.font = 'bold 11px sans-serif'; g.fillText('SCANNER', 4, 116); }
}

// ---------- Screens ----------
const plural = n => n + (n === 1 ? ' tag' : ' tags');
function show(id) { for (const s of ['title', 'pause', 'end']) $(s).classList.toggle('hidden', s !== id); }
const MODE_INFO = { team: 'Red vs Blue, 4 against 4. You are on Blue. Most tags in 3 minutes wins!', ffa: 'You against 5 bots. First to 15 tags wins!' };
function selectSeg(id, v) { for (const b of $(id).querySelectorAll('button')) b.classList.toggle('on', b.dataset.v === v); }
$('seg-mode').addEventListener('click', e => { const v = e.target.closest('button')?.dataset.v; if (!v) return; G.mode = v; selectSeg('seg-mode', v); $('mode-info').textContent = MODE_INFO[v]; sfx.click(); saveChoices(); });
$('seg-diff').addEventListener('click', e => { const v = e.target.closest('button')?.dataset.v; if (!v) return; G.diff = v; selectSeg('seg-diff', v); sfx.click(); saveChoices(); });
function saveChoices() { try { localStorage.setItem('neontag.choices', JSON.stringify({ mode: G.mode, diff: G.diff })); } catch (e) { /* ignore */ } }
try { const c = JSON.parse(localStorage.getItem('neontag.choices') || '{}'); if (c.mode in MODE_INFO) G.mode = c.mode; if (c.diff in DIFF) G.diff = c.diff; } catch (e) { /* ignore */ }
selectSeg('seg-mode', G.mode); selectSeg('seg-diff', G.diff); $('mode-info').textContent = MODE_INFO[G.mode];
function showBest() { $('best').textContent = '🏆 Best: Team Battle ' + plural(G.best.team) + ' · Free-for-All ' + plural(G.best.ffa); }
function buildHow() {
  const ctl = isTouch
    ? '<ul><li>Left side of the screen: put your thumb down and slide to move. Push all the way to run.</li><li>Right side: drag to aim.</li><li>FIRE button: shoot your laser (hold it down to keep firing).</li><li>JUMP button: jump.</li><li>⏸ button: pause.</li></ul>'
    : '<ul><li>W A S D: move</li><li>Mouse: aim (click the game first)</li><li>Left click: fire</li><li>Shift: sprint</li><li>Space: jump</li><li>Esc: pause · N: sound on or off</li></ul>';
  $('how-body').innerHTML = '<h3>Goal</h3><p style="margin:0">Hit players on the other team with your laser to tag them. Each tag is 1 point.</p>' +
    '<h3>Getting tagged</h3><p style="margin:0">Your vest flashes and you sit out for 3 seconds. Then you come back at your base, safe for 2 seconds.</p>' +
    '<h3>Blaster</h3><p style="margin:0">You get 5 quick shots. Then the blaster recharges for a moment.</p>' +
    '<h3>Power-ups</h3><ul><li>⚡ Rapid Fire: super fast shots</li><li>🛡️ Shield: a bubble blocks lasers</li><li>👟 Speed Boots: run faster</li><li>📡 Scanner: see enemies on the mini-map for 10 seconds</li></ul>' +
    '<h3>Controls</h3>' + ctl;
}
$('b-how').onclick = () => { sfx.click(); $('how').classList.remove('hidden'); $('title').querySelector('.main').classList.add('hidden'); };
$('b-howclose').onclick = () => { sfx.click(); $('how').classList.add('hidden'); $('title').querySelector('.main').classList.remove('hidden'); };
function syncMute() { const m = isMuted(); $('b-mute').textContent = m ? '🔇' : '🔊'; $('b-tmute').textContent = m ? '🔇 Sound off' : '🔊 Sound on'; }
function toggleMute() { initAudio(); setMuted(!isMuted()); syncMute(); }
$('b-mute').onclick = toggleMute; $('b-tmute').onclick = toggleMute;
$('b-pause').onclick = () => pauseGame();
$('b-play').onclick = () => startGame();
$('b-resume').onclick = () => resumeGame();
$('b-restart').onclick = () => startGame();
$('b-menu').onclick = () => toTitle();
$('b-again').onclick = () => startGame();
$('b-endmenu').onclick = () => toTitle();
let keyHintT = 0;
function startGame() {
  initAudio(); sfx.click();
  show(null); $('hud').classList.remove('hidden'); $('outmsg').classList.add('hidden');
  setupMatch(); applyInputMode();
  if (!isTouch && !qs.has('test')) { requestLock(); $('keyhint').classList.remove('hidden'); clearTimeout(keyHintT); keyHintT = setTimeout(() => $('keyhint').classList.add('hidden'), 9000); }
  const rot = $('rotate'); rot.classList.add('hidden');
  if (isTouch && innerHeight > innerWidth) { void rot.offsetWidth; rot.classList.remove('hidden'); setTimeout(() => rot.classList.add('hidden'), 4000); }
}
function toTitle() {
  G.state = 'title'; for (const a of G.actors) { scene.remove(a.model.group); a.model.dispose(); } G.actors = []; G.player = null;
  $('hud').classList.add('hidden'); show('title'); showBest(); if (document.pointerLockElement) document.exitPointerLock();
}
function pauseGame() {
  if (G.state !== 'play' && G.state !== 'countdown') return;
  G.prevState = G.state; G.state = 'paused'; G.input.mouseFire = G.input.touchFire = false;
  for (const k in keys) keys[k] = false;
  show('pause'); if (document.pointerLockElement) document.exitPointerLock();
}
function resumeGame() {
  if (G.state !== 'paused') return;
  G.state = G.prevState; show(null);
  if (!isTouch && !qs.has('test')) requestLock();
}
function endMatch() {
  if (G.state === 'end' || G.state === 'title') return;
  G.state = 'end'; G.input.mouseFire = G.input.touchFire = false;
  if (document.pointerLockElement) document.exitPointerLock();
  const p = G.player; let title, sub, win;
  const sorted = G.actors.slice().sort((a, b) => G.mode === 'team' && a.team !== b.team ? (a.team === 'blue' ? -1 : 1) : b.tags - a.tags || a.outs - b.outs);
  if (G.mode === 'team') {
    const b = G.score.blue, r = G.score.red; win = b > r;
    title = b > r ? 'Blue Team Wins! 🏆' : r > b ? 'Red Team Wins!' : "It's a Tie!";
    sub = '<span class="blue">Blue ' + b + '</span> – <span class="red">' + r + ' Red</span> · You tagged ' + p.tags;
  } else {
    const rank = G.actors.slice().sort((a, b) => b.tags - a.tags).indexOf(p) + 1, top = G.actors.slice().sort((a, b) => b.tags - a.tags)[0];
    win = top === p || top.tags === p.tags; title = win ? 'You Win! 🏆' : top.name + ' Wins!';
    sub = 'You got ' + plural(p.tags) + ' and finished #' + rank + ' of ' + G.actors.length;
  }
  const col = a => '#' + a.color.toString(16).padStart(6, '0');
  let rows = '<tr><th>Player</th>' + (G.mode === 'team' ? '<th>Team</th>' : '') + '<th>Tags</th><th>Tagged out</th></tr>';
  for (const a of sorted) rows += '<tr class="' + (a.isPlayer ? 'me' : '') + '"><td><span class="dot" style="background:' + col(a) + '"></span>' + a.name + '</td>' + (G.mode === 'team' ? '<td class="' + a.team + '">' + (a.team === 'blue' ? 'Blue' : 'Red') + '</td>' : '') + '<td>' + a.tags + '</td><td>' + a.outs + '</td></tr>';
  $('end-title').textContent = title; $('end-sub').innerHTML = sub; $('end-table').innerHTML = rows;
  G.newBest = p.tags > G.best[G.mode];
  if (G.newBest) { G.best[G.mode] = p.tags; saveBest(); }
  $('end-best').textContent = G.newBest ? '⭐ New best score: ' + plural(p.tags) + '!' : 'Your best: ' + plural(G.best[G.mode]);
  $('outmsg').classList.add('hidden'); $('countdown').classList.add('hidden');
  show('end'); (win ? sfx.win : sfx.lose)();
}

// ---------- Loop ----------
let last = performance.now(), fpsAcc = 0, fpsN = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - last) / 1000; last = now;
  fpsAcc += raw; fpsN++; if (fpsAcc > 1) { G.fps = Math.round(fpsN / fpsAcc); fpsAcc = 0; fpsN = 0; }
  const dt = Math.min(0.05, Math.max(0, raw));
  if (G.state !== 'paused') step(dt); else if (G.player) updateCamera();
  renderer.render(scene, camera); G.frames++;
}
$('loading').classList.add('hidden'); show('title'); showBest(); syncMute(); buildHow();
requestAnimationFrame(frame);

// Hooks for automated tests.
window.NT = { G, A, THREE, resetPads, camera, renderer, castRay, tag, givePower, endMatch, pauseGame, resumeGame, startGame, playerFire, findAssist, muzzle, chest,
  start(mode = 'team', diff = 'normal') { G.mode = mode; G.diff = diff; selectSeg('seg-mode', mode); selectSeg('seg-diff', diff); startGame(); },
  skipCountdown() { if (G.state === 'countdown') G.cd = 0.01; }, get isTouch() { return isTouch; }, lite };
