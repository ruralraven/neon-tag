// Neon Tag Arena v3: first-person laser tag (setup, input, rules, HUD, menus, loop).
import * as THREE from '../vendor/three.module.min.js';
import * as A from './arena.js?v=35';
import { makeCharacter, animateCharacter } from './actors.js?v=35';
import { sfx, initAudio, setMuted, isMuted, setVolume, setMusicVolume, startMusic, stopMusic, musicState } from './audio.js?v=35';
import { createBrain, updateBot, DIFF, angDiff } from './bots.js?v=35';
import { GUNS, gunById, gunIndex, effGun, hex, createViewGun, suitColor, laserColor, SUITS, LASERS } from './guns.js?v=35';
import { S, save, coinsFor, COIN_PRIZES, COIN_PLAY, TEAM_WIN_BONUS, isNewPlayer, DEFAULT_SETTINGS } from './save.js?v=35';
import { initShop, renderShop, setTab, robotSVG } from './shop.js?v=35';
import { levelInfo, rankFor, RANKS, matchXP, ACH, ACH_REWARD, checkAch, dailyStatus, claimDaily, DAILY } from './progress.js?v=35';
import { createFX, createBloom } from './fx.js?v=35';

const VERSION = '3.5';
const $ = id => document.getElementById(id);
const qs = new URLSearchParams(location.search);
const TEST = qs.has('test');
const finePointer = matchMedia('(any-pointer: fine)').matches;
let isTouch = matchMedia('(pointer: coarse)').matches || ('ontouchstart' in window && !finePointer);
const lite = qs.has('lite') ? qs.get('lite') !== '0' : isTouch;
if (qs.get('quality')) S.settings.quality = qs.get('quality');

const TEAM_COLORS = { blue: 0x2ea8ff, red: 0xff3b5c };
const FFA_COLORS = [0x2ea8ff, 0xff3b5c, 0x39ff88, 0xffd23f, 0xb45cff, 0xff8a2a];
const BOT_NAMES = ['Sir Zaps-a-Lot', 'Captain Pixel', 'Turbo Taco', 'Glow Worm', 'Beep Boop', 'Disco Dan', 'Laser Llama', 'Robo Rascal', 'Noodle Bot', 'Sparkle Fox',
  'Zippy', 'Mega Muffin', 'Professor Pew', 'Bolt Bunny', 'Waffle-Tron', 'Comet Cat'];
const POWER = {
  rapid: { icon: '⚡', name: 'Rapid Fire', color: '#ffd23f', hex: 0xffd23f, dur: 8 },
  shield: { icon: '🛡️', name: 'Shield', color: '#22e6ff', hex: 0x22e6ff, dur: 8 },
  speed: { icon: '👟', name: 'Speed Boots', color: '#39ff88', hex: 0x39ff88, dur: 8 },
  scanner: { icon: '📡', name: 'Scanner', color: '#ff2bd6', hex: 0xff2bd6, dur: 10 },
  jump: { icon: '🦘', name: 'Super Jump', color: '#ff8a2a', hex: 0xff8a2a, dur: 10 },
  coin: { icon: '🪙', name: 'Coin Bubble', color: '#ffd23f', hex: 0xffd23f, dur: 0 },
};
const PTYPES = ['rapid', 'shield', 'speed', 'scanner', 'jump'];
const MODES = {
  team: { name: 'Team Tag', icon: '🔵🔴', info: () => 'Red vs Blue, 4 against 4. You are on Blue. The team with the most tags after ' + S.settings.matchLen + ' minutes wins!' },
  ffa: { name: 'Free-for-All', icon: '🎯', info: () => 'You against 5 bots. First to ' + FFA_GOAL + ' tags wins!' },
  koth: { name: 'King of the Hill', icon: '👑', info: () => 'Stand in the glowing hill to score 1 point every second. The hill moves! First to ' + kothGoal() + ' points wins.' },
};
const EYE = 1.62, OUT_TIME = 3, SPAWN_SHIELD = 2, FFA_GOAL = 15, PAD_RESPAWN = 12, BOOST_DUR = 12, HILL_R = 4.5, HILL_MOVE = 40, COIN_BUBBLE = 5;
const matchTime = () => S.settings.matchLen * 60, ffaTime = () => S.settings.matchLen * 100, kothGoal = () => S.settings.matchLen * 20;
const MEDAL = ['🥇', '🥈', '🥉'], ORD = ['1st', '2nd', '3rd'];
const ordinal = n => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');

// ---------- Renderer & scene ----------
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lite, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
renderer.autoClear = false;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 400);
camera.rotation.order = 'YXZ';
const view = createViewGun(lite); view.touch = isTouch;
const fx = createFX(scene, camera, lite);

const G = {
  mode: 'team', diff: 'normal', arena: 'city', state: 'title', prevState: 'play', actors: [], player: null, time: 0, animT: 0, clock: 180, cd: 0,
  score: { blue: 0, red: 0 }, pads: [], floaters: [], lite, zoom: 1, fps: 60, frames: 0, stats: { shots: 0, beams: 0 }, ms: null, shake: 0,
  input: { joyX: 0, joyY: 0, joyMag: 0, mouseFire: false, touchFire: false, jumpPressed: false },
  best: loadBest(), newBest: false, locked: false, wasLocked: false, lastResult: null, hill: { i: 0, x: 0, z: 0, y: 0, moveT: HILL_MOVE }, goal: 0, floatT: 10, bonusCoins: 0,
};
function loadBest() { try { return Object.assign({ team: 0, ffa: 0, koth: 0 }, JSON.parse(localStorage.getItem('neontag.best') || '{}')); } catch (e) { return { team: 0, ffa: 0, koth: 0 }; } }
function saveBest() { try { localStorage.setItem('neontag.best', JSON.stringify(G.best)); } catch (e) { /* ignore */ } }
{ const c = S.choices; if (c.mode in MODES) G.mode = c.mode; if (c.diff in DIFF) G.diff = c.diff; if (A.ARENAS.some(a => a.id === c.arena)) G.arena = c.arena; }

// ---------- Quality, bloom ----------
const Q = { bloom: null, wantBloom: false, loading: false, autoDrop: 0, lowT: 0 };
function applyQuality() {
  const q = S.settings.quality, dpr = window.devicePixelRatio || 1;
  let pr = lite ? (q === 'low' ? 1 : q === 'high' ? Math.min(dpr, 1.6) : Math.min(dpr, 1.35)) : (q === 'low' ? 1 : q === 'medium' ? Math.min(dpr, 1.5) : Math.min(dpr, 2));
  if (q === 'auto' && Q.autoDrop >= 2) pr = Math.min(pr, 1);
  renderer.setPixelRatio(pr);
  Q.wantBloom = !lite && (q === 'high' || (q === 'auto' && Q.autoDrop === 0));
  if (Q.wantBloom && !Q.bloom && !Q.loading) { Q.loading = true; createBloom(renderer, scene, camera).then(b => { Q.bloom = b; Q.loading = false; resize(); }); }
  if (arena) arena.setLights(crystalLightsOn());
  resize();
}
// Coloured crystal lights switch off on Low, or when Auto finds the computer is slow.
function crystalLightsOn() { const q = S.settings.quality; return !(q === 'low' || (q === 'auto' && Q.autoDrop >= 2)); }

// ---------- Arena ----------
let arena = null, arenaKey = '';
function loadArena(id) {
  const fancy = !lite && S.settings.quality !== 'low', key = id + ':' + fancy;
  if (arena && arenaKey === key) return;
  if (arena) arena.dispose();
  A.loadLayout(id); arena = A.buildArena(scene, lite, fancy); arenaKey = key; arena.setLights(crystalLightsOn());
  buildPads(); buildMapBg();
}

// ---------- Power-up pads and floating pickups ----------
function padTexture(type) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const P = POWER[type];
  const gr = g.createRadialGradient(64, 64, 10, 64, 64, 62); gr.addColorStop(0, P.color); gr.addColorStop(0.55, P.color + '88'); gr.addColorStop(1, P.color + '00');
  g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill();
  g.fillStyle = 'rgba(8,10,30,0.85)'; g.beginPath(); g.arc(64, 64, 40, 0, 7); g.fill();
  g.font = '50px "Noto Color Emoji", "Apple Color Emoji", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(P.icon, 64, 68);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const padTex = {}; for (const t of Object.keys(POWER)) padTex[t] = padTexture(t);
const ringGeo = new THREE.RingGeometry(0.85, 1.15, 32), beaconGeo = new THREE.CylinderGeometry(0.12, 0.12, 14, 6, 1, true);
let padGroup = null;
function makePad(x, z, type, parent, floater) {
  const y = A.topAt(x, z);
  const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: POWER[type].hex, transparent: true, opacity: 0.9, side: THREE.DoubleSide, toneMapped: false, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(x, y + 0.04, z); parent.add(ring);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: padTex[type], transparent: true, depthWrite: false }));
  sprite.scale.set(1.3, 1.3, 1); sprite.position.set(x, y + 1.2, z); parent.add(sprite);
  const p = { x, z, y, type, avail: true, t: 0, ring, sprite, phase: Math.random() * 6, floater, life: 0, beacon: null };
  if (floater) {
    p.beacon = new THREE.Mesh(beaconGeo, new THREE.MeshBasicMaterial({ color: POWER[type].hex, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    p.beacon.position.set(x, y + 7, z); parent.add(p.beacon); sprite.scale.set(1.6, 1.6, 1);
  }
  return p;
}
function buildPads() {
  if (padGroup) { scene.remove(padGroup); padGroup.traverse(o => { if (o.material) o.material.dispose(); }); }
  padGroup = new THREE.Group(); scene.add(padGroup);
  G.pads = A.PADS.map(([x, z], i) => makePad(x, z, PTYPES[i % 4], padGroup, false));
  G.floaters = [0, 1].map(() => { const f = makePad(0, 0, 'coin', padGroup, true); hideFloater(f); return f; });
}
function setPad(p, type) {
  p.type = type; p.sprite.material.map = padTex[type]; p.ring.material.color.set(POWER[type].hex); p.avail = true; p.sprite.visible = true; p.ring.visible = true; p.ring.material.opacity = 0.9;
  if (p.beacon) { p.beacon.material.color.set(POWER[type].hex); p.beacon.visible = true; }
}
function hideFloater(f) { f.avail = false; f.sprite.visible = false; f.ring.visible = false; if (f.beacon) f.beacon.visible = false; }
function resetPads() { G.pads.forEach((p, i) => setPad(p, PTYPES[i % 4])); for (const f of G.floaters) hideFloater(f); G.floatT = 10; }
function spawnFloater(type) {
  const f = G.floaters.find(x => !x.avail); if (!f) return null;
  const pts = A.PATROL.filter(([x, z]) => G.actors.every(a => Math.hypot(a.pos.x - x, a.pos.z - z) > 6) && G.pads.every(p => Math.hypot(p.x - x, p.z - z) > 3));
  if (!pts.length) return null;
  const [x, z] = pts[(Math.random() * pts.length) | 0];
  f.x = x; f.z = z; f.y = A.topAt(x, z); f.ring.position.set(x, f.y + 0.04, z); f.sprite.position.set(x, f.y + 1.3, z); f.beacon.position.set(x, f.y + 7, z);
  setPad(f, type || (Math.random() < 0.35 ? 'coin' : PTYPES[(Math.random() * PTYPES.length) | 0])); f.life = 18;
  if (G.player && G.state === 'play') popup('powerpop', (f.type === 'coin' ? '🪙 A coin bubble appeared!' : POWER[f.type].icon + ' A power-up appeared!'));
  return f;
}
function givePower(a, p) {
  if (p.type === 'coin') {
    if (!a.isPlayer) return;
    S.coins += COIN_BUBBLE; G.bonusCoins += COIN_BUBBLE; save(); sfx.coin(); popup('powerpop', '🪙 +' + COIN_BUBBLE + ' coins!');
  } else {
    a.power[p.type] = POWER[p.type].dur;
    if (a.isPlayer) { sfx.pickup(); popup('powerpop', POWER[p.type].icon + ' ' + POWER[p.type].name + '!'); G.ms.powerups++; }
  }
  fx.emit(p.x, p.y + 1, p.z, POWER[p.type].hex, 22, 3); fx.shockwave(p.x, p.y + 1, p.z, POWER[p.type].hex);
  if (p.floater) hideFloater(p);
  else { p.avail = false; p.t = PAD_RESPAWN; p.sprite.visible = false; p.ring.material.opacity = 0.2; }
}
function updatePads(dt) {
  for (const p of G.pads.concat(G.floaters)) {
    p.phase += dt;
    if (p.avail) {
      p.sprite.position.y = p.y + (p.floater ? 1.3 : 1.2) + Math.sin(p.phase * 2.5) * 0.15;
      if (p.floater) { p.beacon.material.opacity = 0.25 + Math.sin(p.phase * 4) * 0.1; if (G.state === 'play') { p.life -= dt; if (p.life <= 0) { hideFloater(p); continue; } } }
      if (G.state === 'play') for (const a of G.actors) {
        if (a.state === 'alive' && Math.abs(a.pos.x - p.x) < 1.2 && Math.abs(a.pos.z - p.z) < 1.2 && Math.abs(a.pos.y - p.y) < 1.2 && (p.type !== 'coin' || a.isPlayer)) { givePower(a, p); break; }
      }
    } else if (!p.floater && G.state === 'play') { p.t -= dt; if (p.t <= 0) setPad(p, PTYPES[(Math.random() * PTYPES.length) | 0]); }
  }
  if (G.state === 'play') { G.floatT -= dt; if (G.floatT <= 0) { spawnFloater(); G.floatT = 14 + Math.random() * 8; } }
}

// ---------- King of the Hill marker ----------
const hillMesh = new THREE.Group(); hillMesh.visible = false; scene.add(hillMesh);
{
  const col = new THREE.Mesh(new THREE.CylinderGeometry(HILL_R, HILL_R, 6, 40, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false }));
  col.position.y = 3; hillMesh.add(col);
  const ring = new THREE.Mesh(new THREE.RingGeometry(HILL_R - 0.25, HILL_R, 48), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; hillMesh.add(ring);
  const crown = new THREE.Sprite(new THREE.SpriteMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.font = '96px "Noto Color Emoji", "Apple Color Emoji", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('👑', 64, 72); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })(), transparent: true, depthWrite: false }));
  crown.scale.set(2, 2, 1); crown.position.y = 6.8; hillMesh.add(crown); hillMesh.userData = { col, ring, crown };
}
function placeHill(i) {
  const h = A.HILLS[i % A.HILLS.length]; G.hill.i = i; G.hill.x = h[0]; G.hill.z = h[1]; G.hill.y = A.topAt(h[0], h[1]); G.hill.moveT = HILL_MOVE;
  hillMesh.position.set(h[0], G.hill.y, h[1]);
}

// ---------- Actors ----------
function makeActor(o) {
  const model = makeCharacter(o.color, lite); scene.add(model.group);
  const gun = o.gun || GUNS[0];
  return Object.assign({ pos: new THREE.Vector3(), vel: new THREE.Vector3(), vy: 0, onGround: true, yaw: 0, pitch: 0, state: 'alive', outT: 0, spawnShield: 0, gun, chargeT: 0, launchT: 0, stepT: 0,
    power: { rapid: 0, shield: 0, speed: 0, scanner: 0, jump: 0 }, charge: gun.clip, recharging: 0, cool: 0, regenT: 0, tags: 0, outs: 0, pts: 0, streak: 0, inHill: false, lastFired: -99, model, bot: null, isPlayer: false }, o);
}
const isEnemy = (a, b) => a !== b && (G.mode !== 'team' || a.team !== b.team);
function spawnList(a) { return G.mode === 'team' ? A.SPAWNS[a.team] : A.SPAWNS.ffa; }
function placeAt(a, x, z) { a.pos.set(x, A.topAt(x, z), z); a.vel.set(0, 0, 0); a.vy = 0; a.onGround = true; a.launchT = 0; a.yaw = Math.atan2(x, z); a.pitch = 0; }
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
  a.state = 'alive'; a.spawnShield = first ? 0 : SPAWN_SHIELD; a.charge = a.gun.clip; a.recharging = 0; a.cool = 0; a.chargeT = 0;
  if (!first) { fx.emit(a.pos.x, a.pos.y + 1, a.pos.z, a.color, 24, 3); if (a.isPlayer) { sfx.respawn(); $('outmsg').classList.add('hidden'); } }
}
function playerColor() { const c = suitColor(); return G.mode === 'team' ? TEAM_COLORS.blue : (SUITS.find(s => s.id === S.suit) || SUITS[0]).color < 0 ? 0xff4fd8 : c; }
function setupMatch() {
  loadArena(G.arena);
  for (const a of G.actors) { scene.remove(a.model.group); a.model.dispose(); }
  G.actors = [];
  const names = BOT_NAMES.slice().sort(() => Math.random() - 0.5), D = DIFF[G.diff];
  const botGun = () => gunById(D.guns[(Math.random() * D.guns.length) | 0]);
  if (G.mode === 'team') {
    G.player = makeActor({ name: 'You', team: 'blue', color: TEAM_COLORS.blue, isPlayer: true });
    G.actors.push(G.player);
    for (let i = 0; i < 3; i++) G.actors.push(makeActor({ name: names.pop(), team: 'blue', color: TEAM_COLORS.blue, gun: botGun() }));
    for (let i = 0; i < 4; i++) G.actors.push(makeActor({ name: names.pop(), team: 'red', color: TEAM_COLORS.red, gun: botGun() }));
  } else {
    G.player = makeActor({ name: 'You', team: 'p0', color: playerColor(), isPlayer: true });
    G.actors.push(G.player);
    for (let i = 1; i < 6; i++) G.actors.push(makeActor({ name: names.pop(), team: 'p' + i, color: FFA_COLORS[i], gun: botGun() }));
  }
  for (const a of G.actors) if (!a.isPlayer) a.bot = createBrain();
  const used = { blue: 0, red: 0, ffa: 0 };
  for (const a of G.actors) { const key = G.mode === 'team' ? a.team : 'ffa', s = A.SPAWNS[key][used[key]++ % A.SPAWNS[key].length]; placeAt(a, s[0], s[1]); }
  setGun(gunById(S.equipped), true);
  G.score = { blue: 0, red: 0 }; G.time = 0; G.newBest = false; G.zoom = 1; G.shake = 0; G.bonusCoins = 0;
  G.clock = G.mode === 'ffa' ? ffaTime() : matchTime(); G.goal = G.mode === 'ffa' ? FFA_GOAL : G.mode === 'koth' ? kothGoal() : 0;
  G.stats = { shots: 0, beams: 0 }; G.ms = { shots: 0, hits: 0, powerups: 0, bestStreak: 0 }; G.boostsUsed = false;
  hillMesh.visible = G.mode === 'koth'; if (G.mode === 'koth') placeHill(Math.floor(Math.random() * A.HILLS.length));
  resetPads(); arena.setBaseColors(G.mode === 'team');
  $('feed').innerHTML = ''; G.lastSb = '';
  G.state = 'countdown'; G.cd = 3.4; G.lastCd = -1;
}

// ---------- Guns ----------
let pips = [];
function rebuildPips(gun) {
  const el = $('charge'); el.innerHTML = '';
  for (let i = 0; i < gun.clip; i++) el.appendChild(document.createElement('i'));
  pips = [...el.children]; el.style.setProperty('--c', hex(gun.color));
}
function setGun(base, quiet) {
  const p = G.player; if (!p) return;
  const def = effGun(base), old = p.gun; p.gun = def; p.chargeT = 0;
  if (p.recharging <= 0) p.charge = quiet || !old ? def.clip : Math.max(1, Math.min(def.clip, Math.ceil(p.charge / old.clip * def.clip)));
  p.cool = Math.max(p.cool, 0.2);
  view.setGun(base); view.setFlash(laserColor(def)); rebuildPips(def);
  $('gun-name').textContent = def.name; $('gun-name').style.color = hex(def.color);
  $('b-gun').style.setProperty('--gc', hex(def.color));
  $('gun-ic').textContent = String(gunIndex(def.id) + 1);
  if (!quiet) { S.equipped = def.id; save(); sfx.click(); popup('powerpop', def.name); }
}
function selectGun(i) {
  if (!G.player || (G.state !== 'play' && G.state !== 'countdown')) return;
  const d = GUNS[i]; if (!d || d.id === G.player.gun.id) return;
  if (!S.owned.includes(d.id)) { sfx.empty(); popup('powerpop', '🔒 ' + d.name + ': buy it in the Shop (🪙 ' + d.price + ')'); return; }
  setGun(d, false);
}
function cycleGun(dir) {
  if (!G.player || (G.state !== 'play' && G.state !== 'countdown')) return;
  const owned = GUNS.filter(g => S.owned.includes(g.id)); if (owned.length < 2) { sfx.empty(); popup('powerpop', 'Buy more guns in the Shop!'); return; }
  const i = owned.findIndex(g => g.id === G.player.gun.id); setGun(owned[(i + dir + owned.length) % owned.length], false);
}

// ---------- Movement ----------
function jump(a) {
  if (!a.onGround || a.state !== 'alive') return false;
  a.vy = A.CUR.jump * (a.power.jump > 0 ? 1.45 : 1); a.onGround = false;
  return true;
}
function launch(a, p) {
  const g = A.CUR.gravity; a.vy = p.vy; a.onGround = false;
  if (p.tx != null) {
    const h = A.topAt(p.tx, p.tz) - a.pos.y, disc = p.vy * p.vy - 2 * g * h, t = disc > 0 ? (p.vy + Math.sqrt(disc)) / g : 2 * p.vy / g;
    a.vel.x = (p.tx - a.pos.x) / t; a.vel.z = (p.tz - a.pos.z) / t; a.launchT = t;
  } else a.launchT = 0.25;
  fx.emit(a.pos.x, a.pos.y + 0.3, a.pos.z, A.CUR.theme.pad, 16, 4);
  if (a.isPlayer) { sfx.boing(); addShake(0.12); } else if (G.player && a.pos.distanceTo(G.player.pos) < 14) sfx.boing();
}
function moveActor(a, dt) {
  const ox = a.pos.x, oz = a.pos.z, y = a.pos.y;
  let nx = ox + a.vel.x * dt; if (A.rampBlocks(nx, oz, y)) nx = ox;
  let nz = oz + a.vel.z * dt; if (A.rampBlocks(nx, nz, y)) nz = oz;
  a.pos.x = nx; a.pos.z = nz;
  A.collide(a.pos, 0.38, y);
  a.pos.x = Math.max(-39.55, Math.min(39.55, a.pos.x)); a.pos.z = Math.max(-29.55, Math.min(29.55, a.pos.z));
  const wasAir = !a.onGround, vy0 = a.vy;
  a.vy -= A.CUR.gravity * dt; a.pos.y += a.vy * dt;
  const g = A.groundHeight(a.pos.x, a.pos.z, Math.max(y, a.pos.y));
  if (a.pos.y <= g) { if (wasAir && vy0 < -7 && a.isPlayer) { sfx.land(); addShake(0.05); } a.pos.y = g; a.vy = 0; a.onGround = true; a.launchT = 0; }
  else if (a.onGround && a.vy <= 0 && a.pos.y - g < 0.45) { a.pos.y = g; a.vy = 0; }
  else a.onGround = false;
  if (a.launchT > 0) a.launchT -= dt;
  if (a.onGround && a.state === 'alive') for (const p of A.jumpPads) {
    if (Math.abs(a.pos.x - p.x) < p.r && Math.abs(a.pos.z - p.z) < p.r && Math.hypot(a.pos.x - p.x, a.pos.z - p.z) < p.r && Math.abs(a.pos.y - A.topAt(p.x, p.z)) < 0.3) { launch(a, p); break; }
  }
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
function rayActor(o, d, a, fat = 0) {
  const shielded = a.power.shield > 0 || a.spawnShield > 0;
  const list = shielded ? [[1.0, 1.05]] : SPH;
  let best = Infinity;
  for (const [h, r0] of list) {
    const r = r0 + fat;
    const cx = a.pos.x - o.x, cy = a.pos.y + h - o.y, cz = a.pos.z - o.z;
    const tca = cx * d.x + cy * d.y + cz * d.z; if (tca < 0) continue;
    const d2 = cx * cx + cy * cy + cz * cz - tca * tca; if (d2 > r * r) continue;
    const t = tca - Math.sqrt(r * r - d2); if (t < best) best = t;
  }
  return best;
}
const NRM = { x: 0, y: 0, z: 0, hit: false };
function castRay(o, d, maxT, shooter, minT = 0, fat = 0, pierce = false) {
  const wall = A.rayWorld(o.x, o.y, o.z, d.x, d.y, d.z, maxT, NRM);
  const hits = [];
  for (const b of G.actors) {
    if (b === shooter || b.state !== 'alive' || !isEnemy(shooter, b)) continue;
    const t = rayActor(o, d, b, fat); if (t > minT && t < wall) hits.push([t, b]);
  }
  hits.sort((x, y) => x[0] - y[0]);
  let best = wall, list = [];
  if (hits.length) { if (pierce) list = hits.map(h => h[1]); else { best = hits[0][0]; list = [hits[0][1]]; } }
  return { t: best, actor: list[0] || null, hits: list, hitWall: !list.length && NRM.hit && wall < maxT, n: { x: NRM.x, y: NRM.y, z: NRM.z }, point: new THREE.Vector3(o.x + d.x * best, o.y + d.y * best, o.z + d.z * best) };
}
function muzzle(a) {
  const cp = Math.cos(a.pitch), sp = Math.sin(a.pitch), fx0 = -Math.sin(a.yaw), fz = -Math.cos(a.yaw), rx = Math.cos(a.yaw), rz = -Math.sin(a.yaw);
  return new THREE.Vector3(a.pos.x + rx * 0.3 + fx0 * cp * 0.8, a.pos.y + 1.25 + sp * 0.8, a.pos.z + rz * 0.3 + fz * cp * 0.8);
}
const chest = a => new THREE.Vector3(a.pos.x, a.pos.y + 1.1, a.pos.z);
const eyeOf = a => new THREE.Vector3(a.pos.x, a.pos.y + EYE, a.pos.z);
const ndc = new THREE.Vector3();
function muzzleWorld() {
  camera.updateMatrixWorld(); view.tipNDC(ndc);
  const v = new THREE.Vector3(ndc.x, ndc.y, 0.5).unproject(camera).sub(camera.position).normalize();
  return camera.position.clone().addScaledVector(v, 0.8);
}
function canFire(a) { return a.state === 'alive' && a.cool <= 0 && a.recharging <= 0 && (a.power.rapid > 0 || a.charge > 0); }
function useCharge(a) {
  const rapid = a.power.rapid > 0, g = a.gun;
  if (!rapid) { a.charge--; if (a.charge <= 0) { a.charge = 0; a.recharging = g.rech; if (a.isPlayer) sfx.recharge(); } }
  a.cool = Math.max(0.07, g.cool * (rapid ? 0.45 : 1)); a.regenT = 0.6; a.lastFired = G.time; a.spawnShield = 0;
}
let soundBudget = 0;
function fireSound(a, power = 1) {
  if (a.isPlayer) { sfx.gun(a.gun.id, 1, power); return; }
  if (soundBudget > 4 || !G.player) return; soundBudget++;
  const d = a.pos.distanceTo(G.player.pos); sfx.gun(a.gun.id, Math.max(0, 0.7 / (1 + d / 8)), 0.7);
}
function addShake(k) { if (S.settings.shake) G.shake = Math.min(1, G.shake + k); }
function tag(shooter, target) {
  if (target.state !== 'alive') return false;
  const c = chest(target);
  if (target.power.shield > 0 || target.spawnShield > 0) {
    fx.emit(c.x, c.y, c.z, 0x22e6ff, 10, 2.5);
    if (shooter.isPlayer || target.isPlayer) sfx.block();
    if (target.isPlayer) { dmgDir(shooter, true); addShake(0.1); }
    return false;
  }
  target.state = 'out'; target.outT = OUT_TIME; target.outs++; shooter.tags++; target.chargeT = 0; target.streak = 0;
  target.power = { rapid: 0, shield: 0, speed: 0, scanner: 0, jump: 0 }; target.vel.set(0, 0, 0);
  shooter.streak++;
  if (G.mode === 'team') G.score[shooter.team]++;
  fx.emit(c.x, c.y, c.z, target.color, 40, 5.5); fx.emit(c.x, c.y, c.z, 0xffffff, 14, 7); fx.emit(c.x, c.y + 0.5, c.z, 0xffd23f, 10, 3, 2); fx.shockwave(c.x, c.y, c.z, target.color);
  feed(shooter, target);
  if (shooter.isPlayer) {
    sfx.tag(); popup('popup', '+1 Tag!'); hitMarker(true); addShake(0.08);
    G.ms.bestStreak = Math.max(G.ms.bestStreak, shooter.streak);
    const st = { 3: '🎩 Hat Trick!', 5: '🔥 Unstoppable!', 8: '👑 Legendary!' }[shooter.streak];
    if (st) { setTimeout(() => { popup('streakpop', st); sfx.streak(); }, 250); }
    toastAch(checkAch(null, { tags: S.stats.tags + shooter.tags, bestStreak: Math.max(S.stats.bestStreak, G.ms.bestStreak) }));
  }
  if (target.isPlayer) { sfx.tagged(); $('outmsg').classList.remove('hidden'); G.input.mouseFire = false; dmgDir(shooter, false); addShake(0.55); }
  if (G.mode === 'ffa' && shooter.tags >= FFA_GOAL) setTimeout(() => endMatch(), 400);
  return true;
}
function findAssist() {
  const p = G.player, f = camForward(p), eye = eyeOf(p);
  let best = null, ba = 0.11 / Math.max(1, G.zoom);
  for (const e of G.actors) {
    if (e.state !== 'alive' || !isEnemy(p, e)) continue;
    const c = chest(e), vx = c.x - eye.x, vy = c.y - eye.y, vz = c.z - eye.z, d = Math.hypot(vx, vy, vz);
    if (d > 70) continue;
    const ang = Math.acos(Math.max(-1, Math.min(1, (vx * f.x + vy * f.y + vz * f.z) / d)));
    if (ang < ba && A.losClear(eye.x, eye.y, eye.z, c.x, c.y, c.z)) { ba = ang; best = e; }
  }
  return best;
}
// Bounce Laser: follow the beam off walls, up to gun.bounces times.
function traceShot(shooter, o, dir, range, fat, pierce, color, width, start, bounces) {
  const hits = []; let origin = o, d = dir.clone(), from = start, left = range;
  for (let k = 0; k <= bounces; k++) {
    const res = castRay(origin, d, left, shooter, 0, fat, pierce);
    fx.beam(from, res.point, color, width);
    for (const h of res.hits) hits.push(h);
    if (res.hits.length && !pierce) break;
    if (!res.hitWall) { fx.emit(res.point.x, res.point.y, res.point.z, color, 3, 1.5); break; }
    fx.sparks(res.point.x, res.point.y, res.point.z, res.n.x, res.n.y, res.n.z, color, k < bounces ? 10 : 7);
    if (k === bounces) break;
    const dot = d.x * res.n.x + d.y * res.n.y + d.z * res.n.z;
    d.set(d.x - 2 * dot * res.n.x, d.y - 2 * dot * res.n.y, d.z - 2 * dot * res.n.z);
    origin = res.point.clone().add(new THREE.Vector3(res.n.x, res.n.y, res.n.z).multiplyScalar(0.03)); from = origin; left = Math.max(5, left - res.t);
    G.stats.bounces = (G.stats.bounces || 0) + 1;
  }
  return hits;
}
function playerShoot(power = 1) {
  const p = G.player, gun = p.gun;
  if (!canFire(p)) { if (p.recharging > 0 && G.time - (G.lastEmpty || 0) > 0.5) { G.lastEmpty = G.time; sfx.empty(); } return false; }
  const eye = eyeOf(p);
  let yaw = p.yaw, pitch = p.pitch;
  const as = isTouch ? findAssist() : null;
  if (as) { const c = chest(as), dx = c.x - eye.x, dy = c.y - eye.y, dz = c.z - eye.z, l = Math.hypot(dx, dy, dz); yaw = Math.atan2(-dx, -dz); pitch = Math.asin(dy / l); }
  const n = gun.pellets || 1, color = laserColor(gun);
  let range = gun.range, fat = 0, pierce = false, width = 1;
  if (gun.charge) { range = 40 + 70 * power; fat = 0.12 + 0.55 * power; pierce = power >= 0.98; width = 1.4 + 2.6 * power; }
  const M = muzzleWorld();
  let any = false;
  for (let i = 0; i < n; i++) {
    const off = (i - (n - 1) / 2) * gun.fan, sy = yaw + off + (Math.random() - 0.5) * 2 * gun.spread, sp = pitch + (Math.random() - 0.5) * 2 * gun.spread, cp = Math.cos(sp);
    const dir = new THREE.Vector3(-Math.sin(sy) * cp, Math.sin(sp), -Math.cos(sy) * cp);
    const hits = traceShot(p, eye, dir, range, fat, pierce, color, width, M, gun.bounces || 0);
    for (const h of hits) { any = true; if (!tag(p, h)) hitMarker(false); }
  }
  p.lastPower = power; useCharge(p); G.stats.shots++; G.ms.shots++; if (any) G.ms.hits++;
  fireSound(p, power); view.kick(gun.kick * (gun.charge ? 0.6 + power : 1)); view.setFlash(color);
  if (gun.charge) addShake(0.1 + power * 0.25);
  return true;
}
let whizzT = 0;
function nearMiss(a, M, dir, t) {
  const p = G.player; if (!p || p.state !== 'alive' || !isEnemy(a, p)) return;
  const e = eyeOf(p), vx = e.x - M.x, vy = e.y - 0.4 - M.y, vz = e.z - M.z, s = vx * dir.x + vy * dir.y + vz * dir.z;
  if (s < 0 || s > t + 1) return;
  const d = Math.hypot(vx - dir.x * s, vy - dir.y * s, vz - dir.z * s);
  if (d < 1.4) { dmgDir(a, true); if (G.time - whizzT > 0.4) { whizzT = G.time; sfx.whizz(); } }
}
function botFire(a, t) {
  if (!canFire(a)) return false;
  const g = a.gun, M = muzzle(a), C = chest(t), dist = M.distanceTo(C);
  const err = DIFF[G.diff].err * (Math.hypot(t.vel.x, t.vel.z) > 3 ? 1.35 : 1) * (g.id === 'zapper' ? 1.3 : g.id === 'beam' ? 0.75 : 1);
  const jit = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;
  C.x += jit() * dist * err; C.y += jit() * dist * err * 0.7; C.z += jit() * dist * err;
  const base = new THREE.Vector3().subVectors(C, M).normalize(), yaw0 = Math.atan2(-base.x, -base.z), pit = Math.asin(Math.max(-1, Math.min(1, base.y)));
  const n = g.pellets || 1; let fat = 0, width = 1;
  if (g.charge) { fat = 0.5; width = 3.2; }
  for (let i = 0; i < n; i++) {
    const sy = yaw0 + (i - (n - 1) / 2) * (g.fan || 0), cp = Math.cos(pit);
    const dir = new THREE.Vector3(-Math.sin(sy) * cp, Math.sin(pit), -Math.cos(sy) * cp);
    const res = castRay(M, dir, Math.min(g.range || 60, dist + 6), a, 0, fat);
    fx.beam(M, res.point, a.color, width);
    if (res.actor) tag(a, res.actor);
    else { if (res.hitWall) fx.sparks(res.point.x, res.point.y, res.point.z, res.n.x, res.n.y, res.n.z, a.color, 4); nearMiss(a, M, dir, res.t); }
  }
  useCharge(a); if (g.charge) a.cool = Math.max(a.cool, 1.1);
  fireSound(a);
  return true;
}
const W = {
  G, get diff() { return DIFF[G.diff]; },
  enemiesOf: a => G.actors.filter(b => isEnemy(a, b)),
  los: (a, b) => A.losClear(a.pos.x, a.pos.y + 1.5, a.pos.z, b.pos.x, b.pos.y + 1.1, b.pos.z),
  losPoint: A.losClear, findPath: A.findPath, walkable: A.isWalkable, get cover() { return A.COVER; }, get patrol() { return A.PATROL; },
  pads: () => G.pads.concat(G.floaters.filter(f => f.avail && f.type !== 'coin')), botFire, jump,
  objective: a => (G.mode === 'koth' ? [G.hill.x, G.hill.z] : null),
};

// ---------- Input ----------
const keys = {};
addEventListener('keydown', e => {
  if (e.repeat) { if (e.code === 'Space') e.preventDefault(); return; }
  keys[e.code] = true;
  if (e.code === 'Space') { G.input.jumpPressed = true; e.preventDefault(); }
  if (e.code === 'KeyN') toggleMute();
  const m = /^(?:Digit|Numpad)([1-6])$/.exec(e.code); if (m) selectGun(+m[1] - 1);
  if (e.code === 'KeyQ') cycleGun(-1);
  if (e.code === 'Escape' || e.code === 'KeyP') { if (G.state === 'play' || G.state === 'countdown') pauseGame(); else if (G.state === 'paused' && e.code === 'KeyP') resumeGame(); }
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; G.input.mouseFire = false; G.input.touchFire = false; });
addEventListener('wheel', e => { if (isTouch || Math.abs(e.deltaY) < 1) return; cycleGun(e.deltaY > 0 ? 1 : -1); }, { passive: true });
function requestLock() { try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* not supported */ } }
canvas.addEventListener('mousedown', e => {
  if (isTouch || (G.state !== 'play' && G.state !== 'countdown')) return;
  if (!G.locked) { requestLock(); return; }
  if (e.button === 0) G.input.mouseFire = true;
});
addEventListener('mouseup', e => { if (e.button === 0) G.input.mouseFire = false; });
addEventListener('mousemove', e => { if (!G.locked || !G.player) return; const k = 0.0024 * S.settings.sens; aimBy(e.movementX * k, e.movementY * k); });
document.addEventListener('pointerlockchange', () => {
  G.locked = document.pointerLockElement === canvas;
  if (G.locked) G.wasLocked = true;
  else { G.input.mouseFire = false; if (G.wasLocked && (G.state === 'play' || G.state === 'countdown')) pauseGame(); G.wasLocked = false; }
});
function aimBy(dx, dy) { const p = G.player, k = 1 / Math.max(1, G.zoom); p.yaw -= dx * k; p.pitch = Math.max(-1.3, Math.min(1.3, p.pitch - dy * k)); }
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
      G.input.joyX = l > 6 ? dx / R : 0; G.input.joyY = l > 6 ? -dy / R : 0; G.input.joyMag = Math.min(1, l / R);
      $('joy-knob').style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    } else if (t.identifier === aimT.id && G.player && (G.state === 'play' || G.state === 'countdown')) {
      const k = 0.0062 * S.settings.touchSens;
      aimBy((t.clientX - aimT.x) * k, (t.clientY - aimT.y) * k); aimT.x = t.clientX; aimT.y = t.clientY;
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
holdButton($('b-gun'), () => cycleGun(1));
addEventListener('touchstart', () => { if (!isTouch) { isTouch = true; applyInputMode(); } }, { passive: true });
function applyInputMode() { view.touch = isTouch; view.resize(innerWidth, innerHeight); $('touch').classList.toggle('hidden', !isTouch); $('keyhint').classList.add('hidden'); }

// ---------- Camera (first person) ----------
function camForward(a) { const cp = Math.cos(a.pitch); return new THREE.Vector3(-Math.sin(a.yaw) * cp, Math.sin(a.pitch), -Math.cos(a.yaw) * cp); }
const baseFov = () => { const asp = innerWidth / innerHeight; return Math.max(60, Math.min(100, 2 * Math.atan(Math.tan(52 * Math.PI / 360 * 2) / asp) * 180 / Math.PI)); };
function updateCamera(dt) {
  const p = G.player;
  if (!p) {
    const t = performance.now() / 16000 + 0.6; camera.position.set(Math.sin(t) * 21, 3.4 + Math.sin(t * 1.3) * 0.9, Math.cos(t) * 15); camera.lookAt(0, 3.6, 0); // slow, low, cinematic menu camera
    if (arena) arena.sky.position.copy(camera.position); return;
  }
  const out = p.state === 'out';
  G.shake *= Math.exp(-dt * 5); const sh = S.settings.shake ? G.shake * G.shake : 0, r = () => Math.random() - 0.5;
  camera.position.set(p.pos.x + r() * sh * 0.2, p.pos.y + (out ? 0.8 : EYE) + r() * sh * 0.2, p.pos.z + r() * sh * 0.2);
  camera.rotation.set((out ? p.pitch * 0.3 - 0.2 : p.pitch) + r() * sh * 0.07, p.yaw + r() * sh * 0.07, (out ? Math.sin(performance.now() / 160) * 0.05 : 0) + r() * sh * 0.05);
  const wantZoom = !out && p.gun.zoom > 1 && (G.state === 'play' || G.state === 'countdown') ? p.gun.zoom : 1;
  G.zoom += (wantZoom - G.zoom) * Math.min(1, dt * 12);
  const fov = 2 * Math.atan(Math.tan(baseFov() * Math.PI / 360) / G.zoom) * 180 / Math.PI;
  if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
  arena.sky.position.copy(camera.position);
}
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h); camera.aspect = w / h; camera.fov = baseFov(); camera.updateProjectionMatrix(); view.resize(w, h);
  if (Q.bloom) Q.bloom.setSize(w, h, renderer.getPixelRatio());
}
addEventListener('resize', resize);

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
    const fx0 = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
    const tx = (fx0 * mz + rx * mx) * sp, tz = (fz * mz + rz * mx) * sp, k = Math.min(1, dt * (p.launchT > 0 ? 0.8 : p.onGround ? 12 : 5));
    p.vel.x += (tx - p.vel.x) * k; p.vel.z += (tz - p.vel.z) * k;
    if (inp.jumpPressed && jump(p)) sfx.jump();
    const spd = Math.hypot(p.vel.x, p.vel.z);
    if (p.onGround && spd > 1) { p.stepT -= dt * spd / 4.5; if (p.stepT <= 0) { p.stepT = 0.36; sfx.step(A.CUR.id, Math.min(1, spd / 5)); } }
    const firing = inp.mouseFire || inp.touchFire, gun = p.gun;
    if (isTouch && firing) {
      const as = findAssist();
      if (as) { const dx = as.pos.x - p.pos.x, dz = as.pos.z - p.pos.z; p.yaw += angDiff(Math.atan2(-dx, -dz), p.yaw) * Math.min(1, dt * 2.5); }
    }
    if (gun.charge) {
      const full = gun.charge * (p.power.rapid > 0 ? 0.5 : 1);
      if (firing && canFire(p)) { const was = p.chargeT; p.chargeT = Math.min(full, p.chargeT + dt); if (Math.floor(was * 8) !== Math.floor(p.chargeT * 8) && p.chargeT < full) sfx.charge(); }
      else if (!firing && p.chargeT > 0) { if (p.chargeT >= full * 0.3 && canFire(p)) playerShoot(p.chargeT / full); p.chargeT = 0; }
      else if (!firing) p.chargeT = 0;
    } else if (firing) playerShoot(1);
  } else { p.vel.x = p.vel.z = 0; p.chargeT = 0; }
  inp.jumpPressed = false;
  moveActor(p, dt);
}
function updateTimers(a, dt) {
  a.cool = Math.max(0, a.cool - dt);
  if (a.recharging > 0) { a.recharging -= dt; if (a.recharging <= 0) { a.recharging = 0; a.charge = a.gun.clip; } }
  else if (a.charge < a.gun.clip) { a.regenT -= dt; if (a.regenT <= 0) { a.charge++; a.regenT = 2 / a.gun.clip; } }
  for (const k of PTYPES) if (a.power[k] > 0) a.power[k] = Math.max(0, a.power[k] - dt);
  if (a.spawnShield > 0) a.spawnShield = Math.max(0, a.spawnShield - dt);
  if (a.state === 'out') { a.outT -= dt; if (a.outT <= 0) respawn(a, false); }
}
function updateHill(dt) {
  G.hill.moveT -= dt;
  if (G.hill.moveT <= 0) { placeHill(G.hill.i + 1); popup('streakpop', '👑 The hill moved!'); sfx.beep(true); }
  for (const a of G.actors) {
    a.inHill = a.state === 'alive' && Math.hypot(a.pos.x - G.hill.x, a.pos.z - G.hill.z) < HILL_R && Math.abs(a.pos.y - G.hill.y) < 3;
    if (a.inHill) { const before = Math.floor(a.pts); a.pts += dt; if (a.isPlayer && Math.floor(a.pts) !== before) sfx.hill(); if (a.pts >= G.goal) { endMatch(); return; } }
  }
}
function applyBoosts() {
  const p = G.player; const used = [];
  for (const k of PTYPES) if (S.boosts[k] > 0) { S.boosts[k]--; p.power[k] = BOOST_DUR; used.push(POWER[k].icon); }
  if (used.length) { save(); sfx.power(); popup('powerpop', used.join(' ') + ' Start boosts on!'); }
  G.boostsUsed = used.length;
}
function step(dt) {
  soundBudget = Math.max(0, soundBudget - dt * 30);
  G.animT += dt; A.updateLifts(G.animT);
  if (G.state === 'countdown') {
    G.cd -= dt;
    const n = Math.ceil(G.cd - 0.4);
    if (n !== G.lastCd) {
      G.lastCd = n; const el = $('countdown'); el.classList.remove('hidden');
      if (n > 0) { el.textContent = n; sfx.beep(false); } else { el.textContent = 'GO!'; sfx.beep(true); }
      el.classList.remove('cdpop'); void el.offsetWidth; el.classList.add('cdpop');
    }
    if (G.cd <= 0) { G.state = 'play'; applyBoosts(); setTimeout(() => { if (G.state !== 'countdown') $('countdown').classList.add('hidden'); }, 600); }
  } else if (G.state === 'play') {
    G.time += dt; G.clock -= dt;
    updatePlayer(dt);
    for (const a of G.actors) if (a.bot) { const vx = a.vel.x, vz = a.vel.z; if (!G.freeze) updateBot(a, dt, W); else if (a.launchT <= 0) a.vel.set(0, 0, 0); if (a.launchT > 0) { a.vel.x = vx; a.vel.z = vz; } moveActor(a, dt); } // G.freeze: test-only
    separate();
    for (const a of G.actors) updateTimers(a, dt);
    if (G.mode === 'koth') updateHill(dt);
    if (G.clock <= 0 && G.state === 'play') { G.clock = 0; endMatch(); }
  }
  if (G.state !== 'title') updatePads(dt);
  arena.update(dt, G.animT);
  if (hillMesh.visible) { const u = hillMesh.userData; u.crown.position.y = 6.8 + Math.sin(G.animT * 2) * 0.3; u.col.material.opacity = 0.1 + Math.sin(G.animT * 3) * 0.04; u.ring.rotation.z += dt * 0.5; }
  fx.update(dt);
  const now = performance.now() / 1000;
  for (const a of G.actors) animateCharacter(a.model, a, dt, now);
  updateCamera(dt);
  if (G.player) {
    const p = G.player, full = p.gun.charge ? p.gun.charge * (p.power.rapid > 0 ? 0.5 : 1) : 1;
    view.setCharge(p.gun.charge ? Math.min(1, p.chargeT / full) : 0); view.setSpeed(p.state === 'alive' && p.onGround ? Math.hypot(p.vel.x, p.vel.z) : 0);
    view.setSuit(suitColor(now)); view.update(dt);
  }
  if (G.state !== 'title') { updateHUD(); drawMap(); }
}

// ---------- HUD ----------
const setHTML = (el, s) => { if (el._s !== s) { el._s = s; el.innerHTML = s; return true; } return false; };
const fmt = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const bump = el => { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); };
function leaderBot(val) { let lead = null; for (const a of G.actors) if (!a.isPlayer && (!lead || val(a) > val(lead))) lead = a; return lead; }
function updateHUD() {
  const p = G.player;
  setHTML($('sb-time'), fmt(G.clock));
  $('sb-time').classList.toggle('low', G.clock < 15 && G.state === 'play');
  let l, r;
  if (G.mode === 'team') { l = '<span class="blue">BLUE ' + G.score.blue + '</span>'; r = '<span class="red">' + G.score.red + ' RED</span>'; }
  else if (G.mode === 'ffa') { const lead = leaderBot(a => a.tags); l = '<span class="blue">You ' + p.tags + '</span>'; r = '<span class="gold">' + lead.name + ' ' + lead.tags + '</span> <span class="goal">/' + FFA_GOAL + '</span>'; }
  else { const lead = leaderBot(a => a.pts); l = '<span class="blue">👑 You ' + Math.floor(p.pts) + '</span>'; r = '<span class="gold">' + lead.name + ' ' + Math.floor(lead.pts) + '</span> <span class="goal">/' + G.goal + '</span>'; }
  if (setHTML($('sb-left'), l)) bump($('sb-left'));
  if (setHTML($('sb-right'), r)) bump($('sb-right'));
  const rapid = p.power.rapid > 0;
  $('charge').classList.toggle('rapid', rapid);
  pips.forEach((el, i) => el.classList.toggle('off', !rapid && (p.recharging > 0 || i >= p.charge)));
  $('recharge').classList.toggle('hidden', !(p.recharging > 0));
  if (p.recharging > 0) $('recharge-fill').style.width = Math.round((1 - p.recharging / p.gun.rech) * 100) + '%';
  let sl = '';
  GUNS.forEach((g, i) => { const own = S.owned.includes(g.id); sl += '<span class="' + (g.id === p.gun.id ? 'cur' : own ? 'own' : 'lock') + '" style="--c:' + hex(g.color) + '">' + (isTouch ? '' : i + 1) + '</span>'; });
  setHTML($('slots'), sl);
  let pw = '';
  for (const k of PTYPES) if (p.power[k] > 0) pw += '<span class="pw" style="color:' + POWER[k].color + '">' + POWER[k].icon + ' ' + Math.ceil(p.power[k]) + '</span>';
  if (p.spawnShield > 0) pw += '<span class="pw" style="color:#9aa6d8">🛡️ safe</span>';
  setHTML($('powers'), pw);
  if (p.state === 'out') setHTML($('out-n'), String(Math.max(1, Math.ceil(p.outT))));
  $('cross').classList.toggle('out', p.state === 'out');
  const cb = $('chgbar'), show = p.gun.charge && p.chargeT > 0.02;
  cb.classList.toggle('hidden', !show); if (show) { const full = p.gun.charge * (p.power.rapid > 0 ? 0.5 : 1); cb.firstChild.style.width = Math.round(p.chargeT / full * 100) + '%'; cb.style.borderColor = p.chargeT >= full ? '#fff' : '#b45cff'; }
  $('scope').classList.toggle('hidden', G.zoom < 1.5 || p.state !== 'alive');
  $('lockhint').classList.toggle('hidden', isTouch || G.locked || G.state !== 'play' || TEST);
  const koth = G.mode === 'koth' && G.state === 'play' && p.state === 'alive';
  $('hillmsg').classList.toggle('hidden', !koth);
  if (koth) {
    setHTML($('hillmsg'), p.inHill ? '👑 In the hill! +1 point every second' : 'Get to the 👑 hill! It moves in ' + Math.ceil(G.hill.moveT) + 's');
    $('hillmsg').classList.toggle('in', p.inHill);
    const dx = G.hill.x - p.pos.x, dz = G.hill.z - p.pos.z, rel = angDiff(Math.atan2(-dx, -dz), p.yaw);
    $('hillarrow').classList.toggle('hidden', p.inHill);
    $('hillarrow').style.transform = 'translateX(-50%) rotate(' + (-rel) + 'rad)';
  } else $('hillarrow').classList.add('hidden');
}
function popup(id, text) { const el = $(id); el.textContent = text; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
let hitT = 0;
function hitMarker(tagged) {
  const h = $('hitmark'); h.classList.remove('show', 'tag'); void h.offsetWidth; h.classList.add('show'); if (tagged) h.classList.add('tag');
  const c = $('cross'); c.classList.add('hit'); clearTimeout(hitT); hitT = setTimeout(() => c.classList.remove('hit'), 160); sfx.hit();
  G.hitMarkers = (G.hitMarkers || 0) + 1;
}
let dmgNext = 0;
function dmgDir(src, weak) {
  const p = G.player; if (!p || !src) return;
  const dx = src.pos.x - p.pos.x, dz = src.pos.z - p.pos.z, rel = angDiff(Math.atan2(-dx, -dz), p.yaw);
  const el = $('dmgwrap').children[dmgNext++ % 3];
  el.style.transform = 'rotate(' + (-rel) + 'rad)'; el.classList.remove('show', 'weak'); void el.offsetWidth; el.classList.add('show'); if (weak) el.classList.add('weak');
  G.dmgShown = (G.dmgShown || 0) + 1; G.lastDmgAngle = rel;
}
function feed(s, t) {
  const f = $('feed'), d = document.createElement('div');
  d.innerHTML = '<b style="color:' + hex(s.color) + '">' + s.name + '</b> <i class="fd" style="background:' + hex(s.isPlayer ? laserColor(s.gun) : s.gun.color) + '"></i> <b style="color:' + hex(t.color) + '">' + t.name + '</b>';
  if (s.isPlayer || t.isPlayer) d.className = 'me';
  f.prepend(d); while (f.children.length > 4) f.lastChild.remove();
  setTimeout(() => d.remove(), 4500);
}
const mm = $('minimap'), mctx = mm.getContext('2d');
const mapBg = document.createElement('canvas'); mapBg.width = 160; mapBg.height = 120;
function buildMapBg() {
  const g = mapBg.getContext('2d'), T = A.CUR.theme; g.clearRect(0, 0, 160, 120); g.fillStyle = 'rgba(8,10,30,0.2)'; g.fillRect(0, 0, 160, 120);
  for (const b of A.boxes) {
    if (b.kind === 'wall') continue;
    const c = b.kind === 'plat' ? 'rgba(57,255,136,0.35)' : b.kind === 'lift' ? 'rgba(42,255,213,0.8)' : hex(T.trims[b.kind] || 0x22e6ff) + 'aa';
    g.fillStyle = c; g.fillRect((b.minX + 40) * 2, (b.minZ + 30) * 2, (b.maxX - b.minX) * 2, (b.maxZ - b.minZ) * 2);
  }
  g.fillStyle = 'rgba(57,255,136,0.25)'; for (const r of A.ramps) g.fillRect((r.minX + 40) * 2, (r.minZ + 30) * 2, (r.maxX - r.minX) * 2, (r.maxZ - r.minZ) * 2);
  g.strokeStyle = hex(T.pad); g.lineWidth = 1.5; for (const p of A.jumpPads) { g.beginPath(); g.arc((p.x + 40) * 2, (p.z + 30) * 2, 2.6, 0, 7); g.stroke(); }
}
let mapFrame = 0;
function drawMap() {
  if (lite && (mapFrame++ & 1)) return;
  const p = G.player, g = mctx, X = x => (x + 40) * 2, Z = z => (z + 30) * 2;
  g.clearRect(0, 0, 160, 120);
  if (G.mode === 'team') { g.fillStyle = 'rgba(46,168,255,0.18)'; g.fillRect(X(32.5), Z(-8), 14, 32); g.fillStyle = 'rgba(255,59,92,0.18)'; g.fillRect(X(-39.5), Z(-8), 14, 32); }
  g.drawImage(mapBg, 0, 0);
  if (G.mode === 'koth') { g.fillStyle = 'rgba(255,210,63,' + (0.25 + 0.15 * Math.sin(G.animT * 4)) + ')'; g.beginPath(); g.arc(X(G.hill.x), Z(G.hill.z), HILL_R * 2, 0, 7); g.fill(); g.strokeStyle = '#ffd23f'; g.lineWidth = 1.5; g.stroke(); }
  for (const pd of G.pads.concat(G.floaters)) if (pd.avail) { g.fillStyle = POWER[pd.type].color; const s = pd.floater ? 8 : 6; g.fillRect(X(pd.x) - s / 2, Z(pd.z) - s / 2, s, s); }
  const scan = p.power.scanner > 0, pulse = 0.6 + 0.4 * Math.sin(performance.now() / 120);
  for (const a of G.actors) {
    if (a === p || a.state !== 'alive') continue;
    const col = hex(a.color);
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
function toastAch(list) {
  list.forEach((a, i) => setTimeout(() => {
    const t = document.createElement('div'); t.className = 'toast';
    t.innerHTML = '<span class="ti">' + a.icon + '</span><div><small>Achievement unlocked!</small><b>' + a.name + '</b></div><span class="tc">+' + ACH_REWARD + ' 🪙</span>';
    $('toasts').appendChild(t); sfx.ach(); setTimeout(() => t.remove(), 3800);
  }, i * 900));
}

// ---------- Screens ----------
const SCREENS = ['title', 'setup', 'shop', 'stats', 'settings', 'how', 'pause', 'end'];
function show(id) { for (const s of SCREENS) $(s).classList.toggle('hidden', s !== id); }
const plural = n => n + (n === 1 ? ' tag' : ' tags');
function selectSeg(id, v) { for (const b of $(id).querySelectorAll('button')) b.classList.toggle('on', b.dataset.v === String(v)); }
function saveChoices() { S.choices = { mode: G.mode, diff: G.diff, arena: G.arena }; save(); }
function refreshTitle() {
  const li = levelInfo(), rk = rankFor(li.lvl);
  $('rankchip').innerHTML = '<span class="badge">' + rk.icon + '</span><div class="rk"><b>Level ' + li.lvl + ' · ' + rk.name + '</b><div class="xpbar"><s style="width:' + Math.round(li.into / li.need * 100) + '%"></s></div><small>' + li.into + ' / ' + li.need + ' XP to Level ' + (li.lvl + 1) + '</small></div>';
  $('coinchip').textContent = '🪙 ' + S.coins + ' coins · ' + gunById(S.equipped).name;
  $('best').textContent = '🏆 Best: Team ' + G.best.team + ' · Free-for-All ' + G.best.ffa + ' · Hill ' + G.best.koth;
  const d = dailyStatus(); $('b-daily').classList.toggle('hidden', !d.ready);
  syncMute();
}
// Match setup
$('arenas').innerHTML = A.ARENAS.map(a => '<button type="button" class="arena a-' + a.id + '" data-v="' + a.id + '"><span class="ai">' + a.icon + '</span><b>' + a.name + '</b><small>' + a.tag + '</small></button>').join('');
function refreshSetup() {
  selectSeg('seg-mode', G.mode); selectSeg('seg-diff', G.diff); selectSeg('arenas', G.arena);
  $('mode-info').textContent = MODES[G.mode].info(); $('arena-info').textContent = A.arenaById(G.arena).desc;
}
$('seg-mode').addEventListener('click', e => { const v = e.target.closest('button')?.dataset.v; if (!v) return; G.mode = v; sfx.click(); saveChoices(); refreshSetup(); });
$('seg-diff').addEventListener('click', e => { const v = e.target.closest('button')?.dataset.v; if (!v) return; G.diff = v; sfx.click(); saveChoices(); refreshSetup(); });
$('arenas').addEventListener('click', e => { const v = e.target.closest('button')?.dataset.v; if (!v) return; G.arena = v; sfx.click(); saveChoices(); refreshSetup(); loadArena(v); });
// Tutorial
function howPages() {
  const ctl = isTouch
    ? '<ul><li><b>Left side:</b> put your thumb down and slide to move. Push all the way to run.</li><li><b>Right side:</b> drag to aim.</li><li><b>FIRE:</b> shoot. Hold it to keep firing or to charge the Charge Cannon.</li><li><b>JUMP:</b> jump.</li><li><b>GUN:</b> switch to your next gun.</li><li><b>⏸:</b> pause.</li></ul>'
    : '<ul><li><b>W A S D:</b> move · <b>Shift:</b> run · <b>Space:</b> jump</li><li><b>Mouse:</b> aim (click the game first)</li><li><b>Left click:</b> fire (hold to charge the Charge Cannon)</li><li><b>1 to 6</b> or <b>mouse wheel:</b> switch guns · <b>Q:</b> previous gun</li><li><b>Esc:</b> pause · <b>N:</b> sound on or off</li></ul>';
  return [
    ['🎯', 'The goal', '<p>Hit other players with your toy laser to <b>tag</b> them. Every tag is 1 point.</p><p>If you get tagged, you sit out for 3 seconds. Then you come back at your base, safe for 2 seconds.</p><p>Red arrows around the middle of the screen show where lasers are coming from.</p>'],
    ['🎮', 'Controls', ctl],
    ['🏁', 'Game modes', '<ul><li><b>🔵🔴 Team Tag:</b> Blue vs Red, 4 against 4. Most team tags wins.</li><li><b>🎯 Free-for-All:</b> everyone for themselves. First to 15 tags wins.</li><li><b>👑 King of the Hill:</b> stand in the glowing circle to get 1 point every second. The hill moves, so follow the arrow!</li></ul>'],
    ['🗺️', 'Arenas and power-ups', '<ul><li><b>🌆 Neon City:</b> ramps, platforms and jump pads.</li><li><b>🚀 Space Station:</b> low gravity! Jump pads shoot you up to the sky decks.</li><li><b>💎 Crystal Cave:</b> lifts move up and down, bouncy pads launch you onto ledges.</li></ul><p>Grab power-ups: ⚡ Rapid Fire, 🛡️ Shield, 👟 Speed Boots, 📡 Scanner, 🦘 Super Jump. Glowing beams show new pickups. 🪙 Coin bubbles give you 5 coins!</p>'],
    ['🪙', 'Coins, XP and the Shop', '<p>The top 3 stand on the podium. <b>1st wins 🪙 100, 2nd 🪙 60, 3rd 🪙 30</b>, everyone else gets 🪙 10. Winning Team Tag gives 🪙 20 extra.</p><p>Every match also gives <b>XP</b>. Level up to get new rank badges and unlock cool suit and laser colours.</p><p>Spend coins in the Shop on guns, gun upgrades, power-ups and colours. Come back every day for a 🎁 daily reward, and unlock 12 achievements for 🪙 50 each!</p>'],
  ];
}
let howI = 0, howFrom = 'title';
function renderHow() {
  const P = howPages(), [ic, h, body] = P[howI];
  $('how-body').innerHTML = '<div class="howic">' + ic + '</div><h3>' + h + '</h3>' + body;
  $('how-dots').innerHTML = P.map((_, i) => '<i class="' + (i === howI ? 'on' : '') + '"></i>').join('');
  $('b-howback').disabled = howI === 0; $('b-hownext').textContent = howI === P.length - 1 ? "Let's play! ✔" : 'Next ▶';
}
function openHow(from) { howI = 0; howFrom = from; renderHow(); show('how'); }
$('b-howback').onclick = () => { sfx.click(); if (howI > 0) { howI--; renderHow(); } };
$('b-hownext').onclick = () => { sfx.click(); if (howI < howPages().length - 1) { howI++; renderHow(); } else { S.tutorialSeen = true; save(); show(howFrom); if (howFrom === 'title') refreshTitle(); } };
$('b-how').onclick = () => { initAudio(); sfx.click(); openHow('title'); };
// Stats
function renderStats() {
  const st = S.stats, li = levelInfo(), rk = rankFor(li.lvl), next = RANKS.find(r => r.lvl > li.lvl);
  const acc = st.shots ? Math.round(st.hits / st.shots * 100) + '%' : '–';
  const mins = Math.round(st.time / 60);
  $('stats-rank').innerHTML = '<span class="badge big">' + rk.icon + '</span><div class="rk"><b>Level ' + li.lvl + ' · ' + rk.name + '</b><div class="xpbar"><s style="width:' + Math.round(li.into / li.need * 100) + '%"></s></div><small>' + li.into + ' / ' + li.need + ' XP' + (next ? ' · Next rank: ' + next.icon + ' ' + next.name + ' at Level ' + next.lvl : ' · Top rank!') + '</small></div>';
  const cells = [['🎮', 'Matches', st.matches], ['🥇', '1st places', st.wins], ['🏅', 'Podiums', st.podiums], ['🎯', 'Tags', st.tags], ['💥', 'Times tagged', st.outs], ['🔭', 'Accuracy', acc], ['🔥', 'Best streak', st.bestStreak], ['⚡', 'Power-ups', st.powerups], ['⏱️', 'Time played', mins + ' min']];
  $('stats-grid').innerHTML = cells.map(c => '<div class="stat"><span>' + c[0] + '</span><b>' + c[2] + '</b><small>' + c[1] + '</small></div>').join('');
  const n = ACH.filter(a => S.ach[a.id]).length;
  $('ach-count').textContent = n + ' / ' + ACH.length;
  $('ach-grid').innerHTML = ACH.map(a => '<div class="ach' + (S.ach[a.id] ? ' got' : '') + '"><span>' + (S.ach[a.id] ? a.icon : '🔒') + '</span><div><b>' + a.name + '</b><small>' + a.desc + '</small></div></div>').join('');
}
$('b-stats').onclick = () => { initAudio(); sfx.click(); renderStats(); show('stats'); $('stats').querySelector('.scroll').scrollTop = 0; };
$('b-statsclose').onclick = () => { sfx.click(); show('title'); refreshTitle(); };
// Settings
function renderSettings() {
  const s = S.settings;
  $('set-sens').value = s.sens; $('val-sens').textContent = s.sens.toFixed(1) + '×';
  $('set-tsens').value = s.touchSens; $('val-tsens').textContent = s.touchSens.toFixed(1) + '×';
  $('set-vol').value = Math.round(s.vol * 100); $('val-vol').textContent = Math.round(s.vol * 100) + '%';
  $('set-music').value = Math.round(s.music * 100); $('val-music').textContent = s.musicOn ? Math.round(s.music * 100) + '%' : 'off';
  selectSeg('seg-q', s.quality); selectSeg('seg-len', s.matchLen); selectSeg('seg-shake', s.shake ? 'on' : 'off'); selectSeg('seg-musicon', s.musicOn ? 'on' : 'off');
  $('q-info').textContent = lite ? 'Phone mode: extra glow is off so the game stays smooth.' : s.quality === 'auto' ? 'Auto starts with glow on and turns it down if the game gets slow.' : s.quality === 'high' ? 'High: bloom glow on, sharpest picture.' : s.quality === 'medium' ? 'Medium: no bloom glow, reflections on.' : 'Low: fastest. No glow or reflections.';
}
function applySettings() { setVolume(S.settings.vol); setMusicVolume(S.settings.music); if (S.settings.musicOn) startMusic(G.state === 'play' || G.state === 'countdown' ? 'game' : 'title'); else stopMusic(); }
const slider = (id, key, f) => $(id).addEventListener('input', e => { S.settings[key] = f(+e.target.value); save(); applySettings(); renderSettings(); });
slider('set-sens', 'sens', v => v); slider('set-tsens', 'touchSens', v => v); slider('set-vol', 'vol', v => v / 100); slider('set-music', 'music', v => v / 100);
const segSet = (id, f) => $(id).addEventListener('click', e => { const v = e.target.closest('button')?.dataset.v; if (!v) return; f(v); sfx.click(); save(); applySettings(); renderSettings(); });
segSet('seg-q', v => { S.settings.quality = v; Q.autoDrop = 0; applyQuality(); if (G.state === 'title') loadArena(arena ? arena.def.id : 'cave'); });
segSet('seg-len', v => { S.settings.matchLen = +v; });
segSet('seg-shake', v => { S.settings.shake = v === 'on'; });
segSet('seg-musicon', v => { S.settings.musicOn = v === 'on'; });
$('b-settings').onclick = () => { initAudio(); sfx.click(); renderSettings(); show('settings'); };
$('b-setclose').onclick = () => { sfx.click(); show('title'); refreshTitle(); };
$('b-setreset').onclick = () => { sfx.click(); S.settings = Object.assign({}, DEFAULT_SETTINGS); save(); applySettings(); applyQuality(); renderSettings(); };
// Daily reward
function renderDaily() {
  const d = dailyStatus(); if (!d.ready) return false;
  $('daily-row').innerHTML = DAILY.map((c, i) => '<div class="dd' + (i + 1 === d.day ? ' today' : i + 1 < d.day ? ' past' : '') + '"><small>Day ' + (i + 1) + '</small><b>🪙 ' + c + '</b></div>').join('');
  $('daily-msg').textContent = d.streak > 1 ? 'You came back ' + d.streak + ' days in a row! 🔥' : 'Come back every day for bigger rewards!';
  $('b-claim').textContent = 'Claim 🪙 ' + d.amount; return true;
}
function openDaily() { if (renderDaily()) { $('daily').classList.remove('hidden'); $('title').querySelector('.main').classList.add('hidden'); } }
$('b-daily').onclick = () => { initAudio(); sfx.click(); openDaily(); };
$('b-claim').onclick = () => { initAudio(); const n = claimDaily(); sfx.coin(); setTimeout(() => sfx.power(), 150); popup('powerpop', '🪙 +' + n + ' coins!'); $('daily').classList.add('hidden'); $('title').querySelector('.main').classList.remove('hidden'); refreshTitle(); };
function syncMute() { const m = isMuted(); $('b-mute').textContent = m ? '🔇' : '🔊'; $('b-tmute').textContent = m ? '🔇 Sound off' : '🔊 Sound on'; }
function toggleMute() { initAudio(); setMuted(!isMuted()); syncMute(); }
$('b-mute').onclick = toggleMute; $('b-tmute').onclick = toggleMute;
$('b-pause').onclick = () => pauseGame();
$('b-play').onclick = () => { initAudio(); sfx.click(); if (S.settings.musicOn) startMusic('title'); if (!S.tutorialSeen && !TEST) { loadArena(G.arena); openHow('setup'); refreshSetup(); return; } refreshSetup(); loadArena(G.arena); show('setup'); };
$('b-setupback').onclick = () => { sfx.click(); loadArena('cave'); show('title'); refreshTitle(); };
$('b-start').onclick = () => startGame();
$('b-resume').onclick = () => resumeGame();
$('b-restart').onclick = () => startGame();
$('b-menu').onclick = () => toTitle();
$('b-again').onclick = () => startGame();
$('b-endmenu').onclick = () => toTitle();
// Shop
let shopFrom = 'title';
initShop({ equip: d => { if (d && G.player && (G.state === 'play' || G.state === 'countdown')) setGun(d, true); }, changed: () => { toastAch(checkAch(null)); refreshTitle(); } });
function openShop(from) { initAudio(); sfx.click(); shopFrom = from; $('shop-note').textContent = 'Earn coins by playing. Guns are yours forever!'; renderShop(); setTab('guns'); show('shop'); }
$('b-shop').onclick = () => openShop('title');
$('b-endshop').onclick = () => openShop('end');
$('b-shopclose').onclick = () => { sfx.click(); show(shopFrom); if (shopFrom === 'title') refreshTitle(); else renderEndCoins(); };
let keyHintT = 0;
function startGame() {
  initAudio(); sfx.click();
  show(null); $('hud').classList.remove('hidden'); $('outmsg').classList.add('hidden'); $('countdown').classList.add('hidden');
  setupMatch(); applyInputMode();
  if (S.settings.musicOn) startMusic('game');
  if (!isTouch && !TEST) { requestLock(); $('keyhint').classList.remove('hidden'); clearTimeout(keyHintT); keyHintT = setTimeout(() => $('keyhint').classList.add('hidden'), 9000); }
  const rot = $('rotate'); rot.classList.add('hidden');
  if (isTouch && innerHeight > innerWidth) { void rot.offsetWidth; rot.classList.remove('hidden'); setTimeout(() => rot.classList.add('hidden'), 4000); }
}
function toTitle() {
  G.state = 'title'; for (const a of G.actors) { scene.remove(a.model.group); a.model.dispose(); } G.actors = []; G.player = null; hillMesh.visible = false;
  for (const f of G.floaters) hideFloater(f);
  $('hud').classList.add('hidden'); $('scope').classList.add('hidden'); loadArena('cave'); show('title'); refreshTitle(); if (document.pointerLockElement) document.exitPointerLock();
  if (S.settings.musicOn) startMusic('title');
}
function pauseGame() {
  if (G.state !== 'play' && G.state !== 'countdown') return;
  G.prevState = G.state; G.state = 'paused'; G.input.mouseFire = G.input.touchFire = false; if (G.player) G.player.chargeT = 0;
  for (const k in keys) keys[k] = false;
  show('pause'); if (document.pointerLockElement) document.exitPointerLock();
}
function resumeGame() { if (G.state !== 'paused') return; G.state = G.prevState; show(null); if (!isTouch && !TEST) requestLock(); }
function rankActors() {
  const v = G.mode === 'koth' ? a => Math.floor(a.pts) * 1000 + a.tags : a => a.tags;
  const pf = a => (a.isPlayer ? (v(a) > 0 ? 1 : -1) : 0); // on a tie you win only if you scored something
  return G.actors.slice().sort((a, b) => v(b) - v(a) || a.outs - b.outs || pf(b) - pf(a));
}
function renderEndCoins() {
  const r = G.lastResult; if (!r) return;
  $('end-coins').innerHTML = '+' + r.coins + ' 🪙 coins earned' + (r.bonus ? '<small>includes 🪙 ' + TEAM_WIN_BONUS + ' team win bonus</small>' : '') + (r.bubbles ? '<small>plus 🪙 ' + r.bubbles + ' from coin bubbles</small>' : '') + '<small>You now have 🪙 ' + S.coins + '</small>';
}
function endMatch() {
  if (G.state === 'end' || G.state === 'title') return;
  G.state = 'end'; G.input.mouseFire = G.input.touchFire = false; G.player.chargeT = 0;
  if (document.pointerLockElement) document.exitPointerLock();
  const p = G.player, ranked = rankActors(), place = ranked.indexOf(p), koth = G.mode === 'koth';
  let coins = coinsFor(place), title, sub, pod = ranked, win = place === 0, bonus = false;
  if (G.mode === 'team') {
    const b = G.score.blue, r = G.score.red, winner = b > r ? 'blue' : r > b ? 'red' : null;
    win = winner === 'blue'; if (win) { coins += TEAM_WIN_BONUS; bonus = true; }
    if (winner) pod = ranked.filter(a => a.team === winner);
    title = winner === 'blue' ? 'Blue Team Wins! 🏆' : winner === 'red' ? 'Red Team Wins!' : "It's a Tie!";
    sub = '<span class="blue">Blue ' + b + '</span> – <span class="red">' + r + ' Red</span>' + (winner ? ' · ' + (winner === 'blue' ? 'Blue' : 'Red') + ' team stars' : '');
  } else if (koth) {
    title = place === 0 ? 'You are the King of the Hill! 👑' : ranked[0].name + ' Wins!';
    sub = 'First to ' + G.goal + ' points · you got ' + Math.floor(p.pts) + ' points';
  } else {
    title = place === 0 ? 'You Win! 🏆' : ranked[0].name + ' Wins!';
    sub = 'First to ' + FFA_GOAL + ' tags · you got ' + plural(p.tags);
  }
  const val = a => (koth ? Math.floor(a.pts) + ' pts' : plural(a.tags));
  const podHTML = i => {
    const a = pod[i]; if (!a) return '';
    const team = G.mode === 'team' ? ' <span class="' + a.team + '" style="font-size:11px">' + (a.team === 'blue' ? 'Blue' : 'Red') + '</span>' : '';
    return '<div class="pod p' + (i + 1) + (a.isPlayer ? ' me' : '') + '"><div class="medal">' + MEDAL[i] + '</div><div class="nm"><span class="dot" style="background:' + hex(a.color) + '"></span>' + (a.isPlayer ? 'You' : a.name) + '</div><div class="tg">' + val(a) + team + '</div><div class="blk">' + ORD[i] + '</div></div>';
  };
  $('podium').innerHTML = podHTML(1) + podHTML(0) + podHTML(2);
  const total = G.actors.length;
  $('end-place').textContent = place < 3 ? (place === 0 ? '🎉 You got 1st place' : 'You got ' + ORD[place] + ' place') + (G.mode === 'team' ? ' out of ' + total + ' players!' : '!') : 'You came ' + ordinal(place + 1) + ' out of ' + total + " players. You didn't place this time — try again!";
  $('end-place').style.color = place < 3 ? '#ffd23f' : '#c9d0f0';
  // stats, XP, coins, achievements
  const st = S.stats, ms = G.ms;
  st.matches++; if (place === 0) st.wins++; if (place < 3) st.podiums++; st.tags += p.tags; st.outs += p.outs; st.shots += ms.shots; st.hits += ms.hits; st.powerups += ms.powerups;
  st.bestStreak = Math.max(st.bestStreak, ms.bestStreak); st.time += Math.round(G.time); st.arenas[G.arena] = (st.arenas[G.arena] || 0) + 1; st.modes[G.mode] = (st.modes[G.mode] || 0) + 1;
  if (koth && place === 0) st.kothWins++; if (G.mode === 'team' && win) st.teamWins++;
  const before = levelInfo(), xp = matchXP({ tags: p.tags, place, win, pts: koth ? p.pts : 0 });
  S.xp += xp; S.coins += coins; S.plays++;
  const after = levelInfo(); save();
  const got = checkAch(ms);
  const rk = rankFor(after.lvl), lvUp = after.lvl > before.lvl;
  const unlocked = lvUp ? SUITS.concat(LASERS).filter(x => x.level > before.lvl && x.level <= after.lvl).map(x => x.name) : [];
  $('end-xp').innerHTML = '<div class="xprow"><b>+' + xp + ' XP</b><span>Level ' + after.lvl + ' · ' + rk.icon + ' ' + rk.name + '</span></div><div class="xpbar"><s style="width:' + Math.round(after.into / after.need * 100) + '%"></s></div>' +
    (lvUp ? '<div class="lvup">⬆️ LEVEL UP! You reached Level ' + after.lvl + '!' + (unlocked.length ? ' New in the shop: ' + unlocked.join(', ') : '') + '</div>' : '');
  $('end-ach').innerHTML = got.map(a => '<span class="achp">' + a.icon + ' ' + a.name + ' <b>+' + ACH_REWARD + ' 🪙</b></span>').join('');
  G.lastResult = { place, coins, tags: p.tags, pts: Math.floor(p.pts), xp, levelUp: lvUp, ach: got.map(a => a.id), bonus, bubbles: G.bonusCoins, win, podium: pod.slice(0, 3).map(a => a.name), ranked: ranked.map(a => a.name + ':' + (koth ? Math.floor(a.pts) : a.tags)) };
  $('end-title').textContent = title; $('end-sub').innerHTML = sub; renderEndCoins();
  const score = koth ? Math.floor(p.pts) : p.tags;
  G.newBest = score > G.best[G.mode]; if (G.newBest) { G.best[G.mode] = score; saveBest(); }
  const unit = koth ? ' points' : ' tags';
  $('end-best').textContent = G.newBest ? '⭐ New best score: ' + score + unit + '!' : 'Your best: ' + G.best[G.mode] + unit;
  $('outmsg').classList.add('hidden'); $('countdown').classList.add('hidden'); $('hillmsg').classList.add('hidden'); $('hillarrow').classList.add('hidden');
  show('end'); (place < 3 ? sfx.win : sfx.lose)(); setTimeout(() => { if (G.state === 'end') sfx.coin(); }, 700);
  if (lvUp) setTimeout(() => sfx.levelup(), 1200);
  setTimeout(() => toastAch(got), 1400);
}

// ---------- Loop ----------
let last = performance.now(), fpsAcc = 0, fpsN = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - last) / 1000; last = now;
  fpsAcc += raw; fpsN++; if (fpsAcc > 1) { G.fps = Math.round(fpsN / fpsAcc); fpsAcc = 0; fpsN = 0; }
  const dt = Math.min(0.05, Math.max(0, raw));
  if (G.state !== 'paused') step(dt); else updateCamera(dt);
  // Auto quality: turn bloom off (desktop) or lower the resolution if the game gets slow.
  if (S.settings.quality === 'auto' && G.state === 'play' && Q.autoDrop < 2) {
    const want = lite ? 24 : 38;
    Q.lowT = G.fps < want ? Q.lowT + raw : Math.max(0, Q.lowT - raw);
    if (Q.lowT > 3) { Q.lowT = 0; Q.autoDrop = lite ? 2 : Q.autoDrop + 1; applyQuality(); }
  }
  if (Q.wantBloom && Q.bloom) Q.bloom.render(); else { renderer.clear(); renderer.render(scene, camera); }
  if (G.player && G.state !== 'title') { renderer.clearDepth(); if (G.player.state === 'alive') renderer.render(view.scene, view.camera); }
  G.frames++;
}
loadArena('cave'); applyQuality(); applySettings(); applyInputMode(); $('touch').classList.add('hidden'); // menus show the crystal cave
$('loading').classList.add('hidden'); show('title'); refreshTitle(); $('ver').textContent = 'v' + VERSION;
if (!TEST) { if (isNewPlayer && !S.tutorialSeen) openHow('title'); else if (dailyStatus().ready) openDaily(); }
requestAnimationFrame(frame);

// Hooks for automated tests.
window.NT = { arenaInfo: () => arena && Object.assign({ id: arena.def.id }, arena.info), G, A, S, GUNS, THREE, Q, fx, resetPads, camera, renderer, view, castRay, tag, givePower, endMatch, pauseGame, resumeGame, startGame, playerShoot, findAssist, muzzle, chest, selectGun, cycleGun, rankActors,
  COIN_PRIZES, COIN_PLAY, TEAM_WIN_BONUS, spawnFloater, placeHill, loadArena, levelInfo, checkAch, dailyStatus, claimDaily, openDaily, musicState, applyQuality, save, VERSION,
  start(mode = 'team', diff = 'normal', arenaId) { G.mode = mode; G.diff = diff; if (arenaId) G.arena = arenaId; startGame(); },
  skipCountdown() { if (G.state === 'countdown') G.cd = 0.01; }, get isTouch() { return isTouch; }, lite };
