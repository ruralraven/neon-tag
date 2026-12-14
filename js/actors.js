// Cartoon laser-tag players: suit, glowing vest, helmet and a toy light blaster.
import * as THREE from '../vendor/three.module.min.js';

const G = {};
function geo() {
  if (G.leg) return G;
  G.leg = new THREE.CapsuleGeometry(0.13, 0.4, 4, 8);
  G.torso = new THREE.CapsuleGeometry(0.27, 0.4, 4, 10);
  G.vest = new THREE.CylinderGeometry(0.315, 0.3, 0.5, 14);
  G.band = new THREE.CylinderGeometry(0.322, 0.322, 0.07, 14);
  G.pad = new THREE.SphereGeometry(0.12, 10, 8);
  G.head = new THREE.SphereGeometry(0.24, 16, 12);
  G.visor = new THREE.BoxGeometry(0.34, 0.1, 0.14);
  G.ant = new THREE.CylinderGeometry(0.015, 0.015, 0.22, 5);
  G.antTip = new THREE.SphereGeometry(0.05, 8, 6);
  G.arm = new THREE.CapsuleGeometry(0.085, 0.3, 4, 8);
  G.gun = new THREE.CapsuleGeometry(0.1, 0.3, 4, 10);
  G.gunTip = new THREE.SphereGeometry(0.085, 10, 8);
  G.ring = new THREE.TorusGeometry(0.11, 0.025, 6, 14);
  G.grip = new THREE.BoxGeometry(0.07, 0.17, 0.09);
  G.shadow = new THREE.CircleGeometry(0.5, 16);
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
  const suit = new M({ color: 0x2a3050 });
  const helmet = new M({ color: 0xeef1ff });
  const toy = new M({ color: 0xf4f6ff });
  const glow = new THREE.MeshBasicMaterial({ color, toneMapped: false });
  const vestMat = new THREE.MeshBasicMaterial({ color, toneMapped: false });
  const g = new THREE.Group();
  const mk = (geom, mat, x, y, z) => { const m = new THREE.Mesh(geom, mat); m.position.set(x, y, z); return m; };
  const legs = [];
  for (const sx of [-0.14, 0.14]) {
    const hip = new THREE.Group(); hip.position.set(sx, 0.62, 0);
    hip.add(mk(G.leg, suit, 0, -0.3, 0)); g.add(hip); legs.push(hip);
  }
  g.add(mk(G.torso, suit, 0, 1.08, 0));
  g.add(mk(G.vest, vestMat, 0, 1.12, 0));
  g.add(mk(G.band, suit, 0, 1.1, 0));
  g.add(mk(G.pad, vestMat, -0.31, 1.33, 0)); g.add(mk(G.pad, vestMat, 0.31, 1.33, 0));
  g.add(mk(G.head, helmet, 0, 1.62, 0));
  g.add(mk(G.visor, glow, 0, 1.63, -0.17));
  g.add(mk(G.ant, suit, 0.1, 1.9, 0.05)); g.add(mk(G.antTip, glow, 0.1, 2.02, 0.05));
  // Aim group: arms + blaster tilt up and down together.
  const aim = new THREE.Group(); aim.position.set(0, 1.28, 0); g.add(aim);
  const ra = mk(G.arm, suit, 0.3, -0.05, -0.22); ra.rotation.x = Math.PI / 2; aim.add(ra);
  const la = mk(G.arm, suit, -0.05, -0.08, -0.3); la.rotation.x = Math.PI / 2; la.rotation.y = -0.7; aim.add(la);
  const gun = new THREE.Group(); gun.position.set(0.3, -0.03, -0.5); aim.add(gun);
  const body = mk(G.gun, toy, 0, 0, 0); body.rotation.x = Math.PI / 2; gun.add(body);
  gun.add(mk(G.gunTip, glow, 0, 0, -0.27));
  const ring = mk(G.ring, glow, 0, 0, -0.08); gun.add(ring);
  const grip = mk(G.grip, suit, 0, -0.12, 0.06); grip.rotation.x = 0.3; gun.add(grip);
  const sh = mk(G.shadow, shadowMat, 0, 0.03, 0); sh.rotation.x = -Math.PI / 2; g.add(sh);
  const bubbleMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const bubble = mk(G.bubble, bubbleMat, 0, 1.0, 0); bubble.visible = false; g.add(bubble);
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: taggedTexture(), depthTest: false, transparent: true }));
  tag.scale.set(1.6, 0.4, 1); tag.position.set(0, 2.45, 0); tag.visible = false; tag.renderOrder = 5; g.add(tag);
  const base = new THREE.Color(color);
  return {
    group: g, legs, aim, vestMat, bubble, bubbleMat, tag, base, phase: Math.random() * 6,
    dispose() { for (const m of [suit, helmet, toy, glow, vestMat, bubbleMat, tag.material]) m.dispose(); },
  };
}

const WHITE = new THREE.Color(0xffffff), DIM = new THREE.Color(0x202020);
export function animateCharacter(c, a, dt, time) {
  const g = c.group;
  g.position.copy(a.pos); g.rotation.y = a.yaw;
  c.aim.rotation.x = a.pitch;
  const spd = Math.hypot(a.vel.x, a.vel.z);
  c.phase += dt * spd * 2.4;
  const swing = Math.sin(c.phase) * 0.7 * Math.min(1, spd / 4);
  c.legs[0].rotation.x = swing; c.legs[1].rotation.x = -swing;
  if (a.state === 'out') {
    c.vestMat.color.copy(Math.floor(time * 10) % 2 ? WHITE : DIM);
    c.tag.visible = true; c.bubble.visible = false;
    c.legs[0].rotation.x = c.legs[1].rotation.x = 0;
  } else {
    c.tag.visible = false;
    c.vestMat.color.copy(c.base);
    const sh = a.power.shield > 0 || a.spawnShield > 0;
    c.bubble.visible = sh && (a.power.shield > 0 ? (a.power.shield > 1.5 || Math.floor(time * 8) % 2 === 0) : Math.floor(time * 6) % 2 === 0);
    if (c.bubble.visible) { c.bubble.rotation.y += dt; c.bubbleMat.opacity = a.power.shield > 0 ? 0.28 : 0.15; }
  }
}
