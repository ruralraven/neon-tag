// The six toy laser guns: stats, upgrades, colours and first-person models.
import * as THREE from '../vendor/three.module.min.js';
import { S } from './save.js?v=35';

export const GUNS = [
  { id: 'starter', name: 'Starter Blaster', color: 0x22e6ff, price: 0, clip: 5, cool: 0.19, rech: 1.3, range: 60, spread: 0, pellets: 1, fan: 0, zoom: 1, charge: 0, kick: 1,
    rate: 3, rng: 3, ammo: 3, desc: 'Steady and friendly. 5 quick shots, then a short recharge.' },
  { id: 'zapper', name: 'Rapid Zapper', color: 0xffd23f, price: 150, clip: 12, cool: 0.085, rech: 1.5, range: 22, spread: 0.035, pellets: 1, fan: 0, zoom: 1, charge: 0, kick: 0.6,
    rate: 5, rng: 1, ammo: 5, desc: 'Super fast zaps and 12 shots in a row, but short range.' },
  { id: 'beam', name: 'Long-Range Beam', color: 0x39ff88, price: 250, clip: 3, cool: 0.8, rech: 1.8, range: 130, spread: 0, pellets: 1, fan: 0, zoom: 2.2, charge: 0, kick: 1.5,
    rate: 1, rng: 5, ammo: 2, desc: 'Slow but reaches the whole arena. Zooms in so you can aim far away.' },
  { id: 'spread', name: 'Spread Shot', color: 0xff8a2a, price: 300, clip: 4, cool: 0.55, rech: 1.5, range: 30, spread: 0.01, pellets: 3, fan: 0.085, zoom: 1, charge: 0, kick: 1.3,
    rate: 2, rng: 2, ammo: 2, desc: 'Fires 3 beams at once in a fan. Great up close.' },
  { id: 'bounce', name: 'Bounce Laser', color: 0x00ffc8, price: 400, clip: 4, cool: 0.32, rech: 1.5, range: 45, spread: 0, pellets: 1, fan: 0, zoom: 1, charge: 0, kick: 1.1, bounces: 2,
    rate: 3, rng: 3, ammo: 3, desc: 'Bounces off walls up to 2 times. Tag players hiding around corners!' },
  { id: 'cannon', name: 'Charge Cannon', color: 0xb45cff, price: 500, clip: 3, cool: 0.25, rech: 1.8, range: 60, spread: 0, pellets: 1, fan: 0, zoom: 1, charge: 0.9, kick: 1.8,
    rate: 1, rng: 4, ammo: 2, desc: 'Hold to charge, let go to fire. A full charge is a giant beam that goes through everyone.' },
];
export const BOT_GUN = { id: 'bot', name: 'Bot Blaster', color: 0xffffff, clip: 5, cool: 0.19, rech: 1.3, range: 60, spread: 0, pellets: 1, fan: 0, zoom: 1, charge: 0, kick: 1 };
export const gunById = id => GUNS.find(g => g.id === id) || GUNS[0];
export const gunIndex = id => GUNS.findIndex(g => g.id === id);
// Upgrades bought in the shop: +1 shot (Zapper +3) and faster recharge, 2 levels each.
export const UPG_COST = [80, 160], UPG_MAX = 2;
export const upgOf = id => S.upg[id] || { clip: 0, rech: 0 };
const effCache = {};
export function effGun(def) {
  const u = upgOf(def.id), key = def.id + ':' + u.clip + ':' + u.rech;
  if (effCache[def.id] && effCache[def.id].key === key) return effCache[def.id].g;
  const g = Object.assign({}, def, { clip: def.clip + u.clip * (def.id === 'zapper' ? 3 : 1), rech: +(def.rech * (1 - 0.18 * u.rech)).toFixed(3), base: def });
  effCache[def.id] = { key, g }; return g;
}
// Suit colours (your glove in first person, and your robot in Free-for-All) and laser colours.
export const SUITS = [
  { id: 'neon', name: 'Neon Blue', color: 0x22e6ff, price: 0, level: 1 },
  { id: 'pink', name: 'Hot Pink', color: 0xff4fd8, price: 100, level: 1 },
  { id: 'lime', name: 'Lime Zap', color: 0x7dff3a, price: 100, level: 1 },
  { id: 'sunset', name: 'Sunset Orange', color: 0xff8a2a, price: 150, level: 2 },
  { id: 'ice', name: 'Ice Crystal', color: 0xbff4ff, price: 200, level: 3 },
  { id: 'gold', name: 'Golden Hero', color: 0xffd23f, price: 400, level: 5 },
  { id: 'rainbow', name: 'Rainbow', color: -1, price: 600, level: 8 },
];
export const LASERS = [
  { id: 'gun', name: 'Gun Colour', color: 0, price: 0, level: 1 },
  { id: 'pink', name: 'Pink Pop', color: 0xff4fd8, price: 80, level: 1 },
  { id: 'green', name: 'Toxic Green', color: 0x5dff3a, price: 80, level: 1 },
  { id: 'white', name: 'Star White', color: 0xffffff, price: 120, level: 2 },
  { id: 'gold', name: 'Gold Rush', color: 0xffc400, price: 250, level: 4 },
  { id: 'rainbow', name: 'Rainbow Beam', color: -1, price: 400, level: 6 },
];
const rb = new THREE.Color();
export function rainbow(t) { return rb.setHSL((t * 0.25) % 1, 1, 0.55).getHex(); }
export const suitColor = (t = performance.now() / 1000) => { const s = SUITS.find(x => x.id === S.suit) || SUITS[0]; return s.color < 0 ? rainbow(t) : s.color; };
export const laserColor = (gun, t = performance.now() / 1000) => { const l = LASERS.find(x => x.id === S.laser) || LASERS[0]; return l.color < 0 ? rainbow(t * 3) : l.color || gun.color; };
export const hex = c => '#' + c.toString(16).padStart(6, '0');

let dotTex = null;
function dot() {
  if (dotTex) return dotTex;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); dotTex = new THREE.CanvasTexture(c); return dotTex;
}

function buildModel(def, lite) {
  const Mat = lite ? THREE.MeshLambertMaterial : THREE.MeshStandardMaterial;
  const mk = (color) => { const m = new Mat({ color }); if (!lite) { m.roughness = 0.42; m.metalness = 0.15; } return m; };
  const white = mk(0xeef1ff), dark = mk(0x2a3050), accent = mk(def.color);
  const glow = new THREE.MeshBasicMaterial({ color: def.color, toneMapped: false });
  const g = new THREE.Group();
  const place = (mesh, x, y, z) => { mesh.position.set(x, y, z); g.add(mesh); return mesh; };
  const cap = (r, l, m, x, y, z) => { const o = place(new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 4, 14), m), x, y, z); o.rotation.x = Math.PI / 2; return o; };
  const cyl = (rt, rb, l, m, x, y, z) => { const o = place(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, l, 18), m), x, y, z); o.rotation.x = Math.PI / 2; return o; };
  const box = (w, h, d, m, x, y, z) => place(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m), x, y, z);
  const sph = (r, m, x, y, z) => place(new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), m), x, y, z);
  const tor = (r, t, m, x, y, z) => place(new THREE.Mesh(new THREE.TorusGeometry(r, t, 8, 24), m), x, y, z);
  const grip = (x = 0, z = -0.02, h = 0.17) => { const o = box(0.07, h, 0.085, dark, x, -0.12, z); o.rotation.x = 0.28; return o; };
  const out = { group: g, glow: [glow], base: [def.color], tip: new THREE.Vector3(0, 0, -0.5), orb: null, spin: [] };
  if (def.id === 'starter') {
    cap(0.07, 0.26, white, 0, 0, -0.2); sph(0.062, glow, 0, 0, -0.43); tor(0.078, 0.014, glow, 0, 0, -0.3);
    box(0.022, 0.022, 0.24, glow, 0, 0.075, -0.2); cap(0.045, 0.1, accent, 0, 0.02, 0.05); grip(); out.tip.set(0, 0, -0.47);
  } else if (def.id === 'zapper') {
    cap(0.1, 0.2, accent, 0, 0, -0.16); box(0.2, 0.05, 0.22, dark, 0, 0.1, -0.18);
    for (const [x, y] of [[0, 0.035], [-0.05, -0.03], [0.05, -0.03]]) { cyl(0.026, 0.026, 0.22, white, x, y, -0.4); sph(0.03, glow, x, y, -0.52); }
    tor(0.085, 0.014, glow, 0, 0, -0.3); box(0.03, 0.03, 0.2, glow, 0.11, 0, -0.15); box(0.03, 0.03, 0.2, glow, -0.11, 0, -0.15); grip(0, 0, 0.18); out.tip.set(0, 0.0, -0.55);
  } else if (def.id === 'beam') {
    cyl(0.034, 0.046, 0.74, white, 0, 0, -0.38); cap(0.06, 0.16, white, 0, -0.01, -0.02);
    cyl(0.042, 0.042, 0.3, dark, 0, 0.09, -0.24); sph(0.036, glow, 0, 0.09, -0.4); sph(0.03, glow, 0, 0.09, -0.08);
    tor(0.05, 0.01, glow, 0, 0, -0.62); tor(0.05, 0.01, glow, 0, 0, -0.34); sph(0.04, glow, 0, 0, -0.76);
    const fin = box(0.2, 0.012, 0.12, accent, 0, 0, -0.2); box(0.012, 0.16, 0.12, accent, 0, 0, -0.2); grip(); out.tip.set(0, 0, -0.79);
    void fin;
  } else if (def.id === 'spread') {
    cap(0.09, 0.18, accent, 0, 0, -0.12); sph(0.075, glow, 0, 0, -0.3);
    for (const a of [-0.2, 0, 0.2]) { const p = cyl(0.03, 0.022, 0.24, white, Math.sin(a) * 0.3, 0, -0.42); p.rotation.y = a; sph(0.034, glow, Math.sin(a) * 0.43, 0, -0.55); }
    tor(0.1, 0.012, glow, 0, 0, -0.22); box(0.04, 0.04, 0.2, white, 0, 0.1, -0.14); grip(0, 0, 0.18); out.tip.set(0, 0, -0.56);
  } else if (def.id === 'bounce') {
    cap(0.075, 0.22, white, 0, 0, -0.16); box(0.16, 0.05, 0.2, accent, 0, 0.08, -0.16);
    for (const a of [-1, 1]) { const p = box(0.03, 0.03, 0.26, glow, a * 0.07, 0, -0.42); p.rotation.y = -a * 0.25; sph(0.032, glow, a * 0.1, 0, -0.55); }
    const c1 = tor(0.06, 0.012, glow, 0, 0, -0.3), c2 = tor(0.06, 0.012, glow, 0, 0, -0.36), c3 = tor(0.06, 0.012, glow, 0, 0, -0.24); out.spin.push(c1, c2, c3);
    sph(0.05, glow, 0, 0, -0.5); grip(); out.tip.set(0, 0, -0.52);
  } else {
    cap(0.1, 0.22, white, 0, 0, -0.12); cyl(0.14, 0.11, 0.2, accent, 0, 0, -0.36);
    const r1 = tor(0.15, 0.016, glow, 0, 0, -0.32), r2 = tor(0.12, 0.014, glow, 0, 0, -0.43);
    r1.rotation.x = 0.0; out.spin.push(r1, r2);
    out.orb = sph(0.09, glow, 0, 0, -0.52); box(0.03, 0.03, 0.26, glow, 0.12, 0.02, -0.1); box(0.03, 0.03, 0.26, glow, -0.12, 0.02, -0.1); grip(0, 0, 0.19); out.tip.set(0, 0, -0.6);
  }
  return out;
}

export function createViewGun(lite) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, 2, 0.02, 10);
  scene.add(new THREE.HemisphereLight(0xb0baff, 0x20204a, 2.0));
  const dl = new THREE.DirectionalLight(0xffffff, 2.0); dl.position.set(0.6, 1, 1); scene.add(dl);
  const holder = new THREE.Group(); holder.scale.setScalar(0.62); scene.add(holder);
  const models = {};
  for (const d of GUNS) { const m = buildModel(d, lite); m.group.visible = false; holder.add(m.group); models[d.id] = m; }
  // Your glove and sleeve (suit colour)
  const Mat = lite ? THREE.MeshLambertMaterial : THREE.MeshStandardMaterial;
  const gloveMat = new Mat({ color: 0x22e6ff }), cuffMat = new THREE.MeshBasicMaterial({ color: 0x22e6ff, toneMapped: false }), sleeveMat = new Mat({ color: 0x2a3050 });
  const hand = new THREE.Group(); holder.add(hand);
  const glove = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10), gloveMat); glove.scale.set(1, 0.9, 1.25); glove.position.set(0.005, -0.15, 0.01); hand.add(glove);
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.06, 4, 8), gloveMat); thumb.position.set(-0.05, -0.1, -0.03); thumb.rotation.set(1.2, 0, 0.4); hand.add(thumb);
  const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.018, 6, 18), cuffMat); cuff.position.set(0.02, -0.22, 0.08); cuff.rotation.x = 1.1; hand.add(cuff);
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.5, 14), sleeveMat); sleeve.position.set(0.05, -0.36, 0.3); sleeve.rotation.x = 1.1; hand.add(sleeve);
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot(), color: 0xffffff, blending: THREE.AdditiveBlending, transparent: true, depthTest: false, depthWrite: false, opacity: 0 }));
  flash.scale.set(0.3, 0.3, 1); flash.renderOrder = 10; holder.add(flash);
  let cur = null, recoil = 0, glowK = 0, sw = 1, time = 0, charge = 0, aspect = 2, bx = 0.25, by = -0.24, bz = -0.46, bob = 0, speed = 0;
  const white = new THREE.Color(1, 1, 1), tmp = new THREE.Color();
  const api = {
    touch: false, scene, camera, get gun() { return cur; },
    setGun(def) { if (cur) models[cur.id].group.visible = false; cur = def; models[def.id].group.visible = true; flash.position.copy(models[def.id].tip); flash.material.color.set(def.color); sw = 0; charge = 0; },
    kick(k = 1) { recoil = Math.min(1.6, recoil + k); glowK = 1; },
    setCharge(c) { charge = c; },
    setSuit(c) { gloveMat.color.setHex(c); cuffMat.color.setHex(c); },
    setFlash(c) { flash.material.color.setHex(c); },
    setSpeed(s) { speed = s; },
    resize(w, h) {
      aspect = w / h; camera.aspect = aspect;
      if (aspect < 1) { camera.fov = Math.min(110, 2 * Math.atan(Math.tan(0.62) / aspect) * 180 / Math.PI); bx = 0.06; by = -0.42; bz = -0.5; }
      else { camera.fov = 58; bx = api.touch ? 0.1 : 0.23; by = api.touch ? -0.13 : -0.18; bz = -0.5; }
      camera.updateProjectionMatrix();
    },
    update(dt) {
      time += dt; recoil *= Math.exp(-dt * 13); glowK *= Math.exp(-dt * 8); sw = Math.min(1, sw + dt * 5);
      bob += dt * speed * 1.6;
      const drop = (1 - sw) * (1 - sw) * 0.4;
      holder.position.set(bx + Math.sin(bob) * 0.008 * Math.min(1, speed / 3), by + Math.abs(Math.cos(bob)) * 0.01 * Math.min(1, speed / 3) - drop + Math.sin(time * 1.7) * 0.003, bz + recoil * 0.07);
      holder.rotation.set(recoil * 0.14 + (1 - sw) * 0.5, 0.1, recoil * 0.03);
      if (!cur) return;
      const m = models[cur.id];
      m.glow.forEach((gm, i) => { tmp.set(m.base[i]); tmp.lerp(white, Math.min(1, glowK * 0.7 + charge * 0.4)).multiplyScalar(1 + glowK * 0.8 + charge * 0.8); gm.color.copy(tmp); });
      flash.material.opacity = Math.min(1, glowK * 1.2); const fs = 0.18 + glowK * 0.3; flash.scale.set(fs, fs, 1);
      if (m.orb) { const s = 1 + charge * 1.0 + Math.sin(time * 6) * 0.05; m.orb.scale.set(s, s, s); }
      for (const r of m.spin) r.rotation.z += dt * (2 + charge * 14);
    },
    tipNDC(v) { holder.updateMatrixWorld(true); const m = models[cur.id]; v.copy(m.tip).applyMatrix4(m.group.matrixWorld); v.project(camera); return v; },
  };
  return api;
}
