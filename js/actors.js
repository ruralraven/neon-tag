// Cartoon laser-tag robots: silver body, glowing vest, team-coloured visor and a toy light blaster.
import * as THREE from '../vendor/three.module.min.js';

const G = {};
function geo() {
  if (G.leg) return G;
  G.leg = new THREE.CapsuleGeometry(0.12, 0.36, 4, 8);
  G.boot = new THREE.BoxGeometry(0.2, 0.12, 0.32);
  G.torso = new THREE.CapsuleGeometry(0.25, 0.36, 4, 12);
  G.band = new THREE.CylinderGeometry(0.3, 0.3, 0.1, 18);
  G.core = new THREE.CircleGeometry(0.09, 16);
  G.shoulder = new THREE.SphereGeometry(0.13, 12, 10);
  G.shRing = new THREE.TorusGeometry(0.12, 0.022, 6, 16);
  G.head = new THREE.CapsuleGeometry(0.15, 0.17, 4, 14);
  G.visor = new THREE.BoxGeometry(0.4, 0.11, 0.05);
  G.ear = new THREE.CylinderGeometry(0.085, 0.085, 0.06, 14);
  G.ant = new THREE.CylinderGeometry(0.015, 0.015, 0.2, 5);
  G.antTip = new THREE.SphereGeometry(0.05, 8, 6);
  G.pack = new THREE.BoxGeometry(0.34, 0.4, 0.14);
  G.packStrip = new THREE.BoxGeometry(0.26, 0.04, 0.02);
  G.arm = new THREE.CapsuleGeometry(0.08, 0.28, 4, 8);
  G.gun = new THREE.CapsuleGeometry(0.1, 0.3, 4, 10);
  G.gunTip = new THREE.SphereGeometry(0.085, 10, 8);
  G.ring = new THREE.TorusGeometry(0.11, 0.025, 6, 14);
  G.grip = new THREE.BoxGeometry(0.07, 0.17, 0.09);
  G.shadow = new THREE.CircleGeometry(0.5, 16);
  G.vest = new THREE.BoxGeometry(0.6, 0.46, 0.48);
  G.sensor = new THREE.SphereGeometry(0.08, 12, 8);
  G.strap = new THREE.BoxGeometry(0.05, 0.42, 0.02);
  G.bubble = new THREE.SphereGeometry(1.05, 18, 12);
  return G;
}
let taggedTex = null;
function taggedTexture() {
  if (taggedTex) return taggedTex;
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(10,10,30,0.75)'; g.beginPath(); g.roundRect(4, 4, 248, 56, 28); g.fill();
  g.font = 'bold 36px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffe14d'; g.fillText('TAGGED!', 128, 34);
  taggedTex = new THREE.CanvasTexture(c); taggedTex.colorSpace = THREE.SRGBColorSpace; return taggedTex;
}
const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false });

export function makeCharacter(color, lite) {
  geo();
  const M = lite ? THREE.MeshLambertMaterial : THREE.MeshStandardMaterial;
  const joint = new M({ color: 0x2a3050 });
  const metal = new M({ color: 0xd5dbf5 });
  const glow = new THREE.MeshBasicMaterial({ color, toneMapped: false });
  const vestMat = new THREE.MeshBasicMaterial({ color, toneMapped: false });
  const visorMat = new THREE.MeshBasicMaterial({ color, toneMapped: false });
  const vestShell = new M({ color: 0x141828 });
  const g = new THREE.Group();
  const mk = (geom, mat, x, y, z) => { const m = new THREE.Mesh(geom, mat); m.position.set(x, y, z); g.add(m); return m; };
  const legs = [];
  for (const sx of [-0.14, 0.14]) {
    const hip = new THREE.Group(); hip.position.set(sx, 0.62, 0);
    const l = new THREE.Mesh(G.leg, metal); l.position.set(0, -0.27, 0); hip.add(l);
    const b = new THREE.Mesh(G.boot, joint); b.position.set(0, -0.56, -0.04); hip.add(b);
    const st = new THREE.Mesh(G.packStrip, glow); st.scale.set(0.5, 1, 1); st.position.set(0, -0.5, -0.2); hip.add(st);
    g.add(hip); legs.push(hip);
  }
  const torso = mk(G.torso, metal, 0, 1.08, 0); torso.scale.set(1.05, 1, 0.85);
  mk(G.band, vestMat, 0, 0.9, 0).scale.set(1, 1, 0.82);
  // laser-tag vest with glowing hit sensors (chest, back, both shoulders)
  mk(G.vest, vestShell, 0, 1.13, 0);
  mk(G.sensor, vestMat, 0, 1.2, -0.245).scale.set(1.5, 1.5, 0.6);
  for (const sx of [-0.17, 0.17]) { const st = mk(G.strap, vestMat, sx, 1.13, -0.245); st.rotation.z = sx > 0 ? -0.25 : 0.25; }
  mk(G.sensor, vestMat, 0, 1.15, 0.285).scale.set(1.3, 1.3, 0.6);
  mk(G.sensor, vestMat, -0.33, 1.42, 0).scale.set(1.2, 0.6, 1.2); mk(G.sensor, vestMat, 0.33, 1.42, 0).scale.set(1.2, 0.6, 1.2);
  mk(G.shoulder, joint, -0.33, 1.3, 0); mk(G.shoulder, joint, 0.33, 1.3, 0);
  const r1 = mk(G.shRing, vestMat, -0.33, 1.3, 0); r1.rotation.y = Math.PI / 2; const r2 = mk(G.shRing, vestMat, 0.33, 1.3, 0); r2.rotation.y = Math.PI / 2;
  mk(G.pack, joint, 0, 1.15, 0.2); mk(G.packStrip, vestMat, 0, 1.25, 0.275); mk(G.packStrip, vestMat, 0, 1.05, 0.275);
  const head = mk(G.head, metal, 0, 1.62, 0); head.rotation.z = Math.PI / 2;
  mk(G.visor, visorMat, 0, 1.63, -0.14);
  const e1 = mk(G.ear, glow, -0.265, 1.62, 0); e1.rotation.z = Math.PI / 2; const e2 = mk(G.ear, glow, 0.265, 1.62, 0); e2.rotation.z = Math.PI / 2;
  mk(G.ant, joint, 0.1, 1.9, 0.04); mk(G.antTip, glow, 0.1, 2.02, 0.04);
  const aim = new THREE.Group(); aim.position.set(0, 1.28, 0); g.add(aim);
  const am = (geom, mat, x, y, z) => { const m = new THREE.Mesh(geom, mat); m.position.set(x, y, z); aim.add(m); return m; };
  const ra = am(G.arm, metal, 0.3, -0.05, -0.22); ra.rotation.x = Math.PI / 2;
  const la = am(G.arm, metal, -0.05, -0.08, -0.3); la.rotation.x = Math.PI / 2; la.rotation.y = -0.7;
  const gun = new THREE.Group(); gun.position.set(0.3, -0.03, -0.5); aim.add(gun);
  const gm = (geom, mat, x, y, z) => { const m = new THREE.Mesh(geom, mat); m.position.set(x, y, z); gun.add(m); return m; };
  gm(G.gun, metal, 0, 0, 0).rotation.x = Math.PI / 2;
  gm(G.gunTip, glow, 0, 0, -0.27); gm(G.ring, glow, 0, 0, -0.08);
  const grip = gm(G.grip, joint, 0, -0.12, 0.06); grip.rotation.x = 0.3;
  const sh = mk(G.shadow, shadowMat, 0, 0.03, 0); sh.rotation.x = -Math.PI / 2;
  const bubbleMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const bubble = mk(G.bubble, bubbleMat, 0, 1.0, 0); bubble.visible = false;
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: taggedTexture(), depthTest: false, transparent: true }));
  tag.scale.set(1.6, 0.4, 1); tag.position.set(0, 2.45, 0); tag.visible = false; tag.renderOrder = 5; g.add(tag);
  const base = new THREE.Color(color);
  return {
    group: g, legs, aim, vestMat, sensors: 4, visorMat, bubble, bubbleMat, tag, base, phase: Math.random() * 6,
    dispose() { for (const m of [joint, metal, glow, vestMat, visorMat, bubbleMat, tag.material, vestShell]) m.dispose(); },
  };
}

const WHITE = new THREE.Color(0xffffff), DIM = new THREE.Color(0x202020);
export function animateCharacter(c, a, dt, time) {
  const g = c.group;
  if (a.isPlayer) { g.visible = false; return; } // first person: you never see your own body
  g.visible = true;
  g.position.copy(a.pos); g.rotation.y = a.yaw;
  c.aim.rotation.x = a.pitch;
  const spd = Math.hypot(a.vel.x, a.vel.z);
  c.phase += dt * spd * 2.4;
  const swing = Math.sin(c.phase) * 0.7 * Math.min(1, spd / 4);
  c.legs[0].rotation.x = swing; c.legs[1].rotation.x = -swing;
  g.position.y += Math.abs(Math.sin(c.phase)) * 0.04 * Math.min(1, spd / 4);
  if (a.state === 'out') {
    const f = Math.floor(time * 10) % 2 ? WHITE : DIM;
    c.vestMat.color.copy(f); c.visorMat.color.copy(f);
    c.tag.visible = true; c.bubble.visible = false;
    c.legs[0].rotation.x = c.legs[1].rotation.x = 0;
  } else {
    c.tag.visible = false;
    c.vestMat.color.copy(c.base); c.visorMat.color.copy(c.base);
    const sh = a.power.shield > 0 || a.spawnShield > 0;
    c.bubble.visible = sh && (a.power.shield > 0 ? (a.power.shield > 1.5 || Math.floor(time * 8) % 2 === 0) : Math.floor(time * 6) % 2 === 0);
    if (c.bubble.visible) { c.bubble.rotation.y += dt; c.bubbleMat.opacity = a.power.shield > 0 ? 0.28 : 0.15; }
  }
}
