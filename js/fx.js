// Visual effects: sparks, shockwave rings, laser beams, and optional bloom glow (desktop only).
import * as THREE from '../vendor/three.module.min.js';

function dotTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d');
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c);
}
export function createFX(scene, camera, lite) {
  const tmpC = new THREE.Color();
  // Sparks
  const PCOUNT = lite ? 220 : 600;
  const pPos = new Float32Array(PCOUNT * 3), pCol = new Float32Array(PCOUNT * 3), pVel = new Float32Array(PCOUNT * 3), pLife = new Float32Array(PCOUNT), pGrav = new Float32Array(PCOUNT);
  for (let i = 0; i < PCOUNT; i++) pPos[i * 3 + 1] = -100;
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  const points = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: lite ? 0.4 : 0.3, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: dotTexture(), toneMapped: false }));
  points.frustumCulled = false; scene.add(points);
  let pNext = 0;
  function emit(x, y, z, color, n, spd = 4, grav = 7) {
    if (lite) n = Math.ceil(n * 0.5);
    tmpC.set(color);
    for (let k = 0; k < n; k++) {
      const i = pNext; pNext = (pNext + 1) % PCOUNT;
      pPos[i * 3] = x; pPos[i * 3 + 1] = y; pPos[i * 3 + 2] = z;
      const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u), s = spd * (0.4 + Math.random() * 0.8);
      pVel[i * 3] = r * Math.cos(th) * s; pVel[i * 3 + 1] = Math.abs(u) * s + 1; pVel[i * 3 + 2] = r * Math.sin(th) * s;
      pCol[i * 3] = tmpC.r; pCol[i * 3 + 1] = tmpC.g; pCol[i * 3 + 2] = tmpC.b; pLife[i] = 0.45 + Math.random() * 0.4; pGrav[i] = grav;
    }
  }
  // Hit sparks: a quick cone of sparks bouncing off a surface
  function sparks(x, y, z, nx, ny, nz, color, n = 8) {
    if (lite) n = Math.ceil(n * 0.5);
    tmpC.set(color);
    for (let k = 0; k < n; k++) {
      const i = pNext; pNext = (pNext + 1) % PCOUNT;
      pPos[i * 3] = x; pPos[i * 3 + 1] = y; pPos[i * 3 + 2] = z;
      const s = 3 + Math.random() * 4;
      pVel[i * 3] = (nx + (Math.random() - 0.5) * 1.4) * s; pVel[i * 3 + 1] = (ny + (Math.random() - 0.3) * 1.4) * s; pVel[i * 3 + 2] = (nz + (Math.random() - 0.5) * 1.4) * s;
      const w = Math.random() < 0.4; pCol[i * 3] = w ? 1 : tmpC.r; pCol[i * 3 + 1] = w ? 1 : tmpC.g; pCol[i * 3 + 2] = w ? 1 : tmpC.b; pLife[i] = 0.2 + Math.random() * 0.25; pGrav[i] = 14;
    }
  }
  function updateParticles(dt) {
    const fade = Math.max(0, 1 - dt * 2.2);
    for (let i = 0; i < PCOUNT; i++) {
      if (pLife[i] <= 0) continue;
      pLife[i] -= dt;
      if (pLife[i] <= 0) { pPos[i * 3 + 1] = -100; continue; }
      pVel[i * 3 + 1] -= pGrav[i] * dt;
      pPos[i * 3] += pVel[i * 3] * dt; pPos[i * 3 + 1] += pVel[i * 3 + 1] * dt; pPos[i * 3 + 2] += pVel[i * 3 + 2] * dt;
      if (pPos[i * 3 + 1] < 0.02) { pPos[i * 3 + 1] = 0.02; pVel[i * 3 + 1] *= -0.4; }
      pCol[i * 3] *= fade; pCol[i * 3 + 1] *= fade; pCol[i * 3 + 2] *= fade;
    }
    pGeo.attributes.position.needsUpdate = true; pGeo.attributes.color.needsUpdate = true;
  }
  // Shockwave rings
  const shocks = [], shockGeo = new THREE.RingGeometry(0.6, 0.8, 28);
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(shockGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false }));
    m.visible = false; scene.add(m); shocks.push({ m, t: 0 });
  }
  let shockNext = 0;
  function shockwave(x, y, z, color) { const s = shocks[shockNext++ % shocks.length]; s.t = 0.5; s.m.position.set(x, y, z); s.m.material.color.set(color); s.m.visible = true; }
  function updateShocks(dt) {
    for (const s of shocks) if (s.t > 0) {
      s.t -= dt; const k = 1 - Math.max(0, s.t) / 0.5;
      s.m.scale.setScalar(0.5 + k * 4); s.m.material.opacity = (1 - k) * 0.85; s.m.quaternion.copy(camera.quaternion);
      if (s.t <= 0) s.m.visible = false;
    }
  }
  // Laser beams
  const coreGeo = new THREE.CylinderGeometry(0.035, 0.035, 1, 6, 1, true), glowGeo = new THREE.CylinderGeometry(0.11, 0.11, 1, 8, 1, true);
  const beams = [];
  for (let i = 0; i < 36; i++) {
    const g = new THREE.Group();
    const cm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const gm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    g.add(new THREE.Mesh(coreGeo, cm), new THREE.Mesh(glowGeo, gm)); g.visible = false; scene.add(g);
    beams.push({ g, cm, gm, life: 0, w: 1, ml: 0.14 });
  }
  let beamNext = 0;
  const UP = new THREE.Vector3(0, 1, 0), tv = new THREE.Vector3();
  const api = { emit, sparks, shockwave, beams: 0 };
  api.beam = function (M, P, color, width = 1) {
    const b = beams[beamNext]; beamNext = (beamNext + 1) % beams.length;
    tv.subVectors(P, M); const len = tv.length(); if (len < 0.05) return;
    b.g.position.addVectors(M, P).multiplyScalar(0.5);
    b.g.quaternion.setFromUnitVectors(UP, tv.normalize());
    b.w = width; b.ml = width > 1.5 ? 0.22 : 0.14;
    b.g.scale.set(width, len, width); b.cm.color.set(0xffffff).lerp(tmpC.set(color), 0.35); b.gm.color.set(color);
    b.cm.opacity = 1; b.gm.opacity = 0.4; b.life = b.ml; b.g.visible = true; api.beams++;
  };
  function updateBeams(dt) {
    for (const b of beams) if (b.life > 0) {
      b.life -= dt; const k = Math.max(0, b.life / b.ml);
      b.cm.opacity = k; b.gm.opacity = 0.4 * k; b.g.scale.x = b.g.scale.z = b.w * (0.5 + k * 0.5);
      if (b.life <= 0) b.g.visible = false;
    }
  }
  api.update = dt => { updateParticles(dt); updateShocks(dt); updateBeams(dt); };
  return api;
}

// Bloom glow: loaded only when needed (desktop, High quality). Returns null if it cannot load.
export async function createBloom(renderer, scene, camera) {
  try {
    const base = '../vendor/addons/postprocessing/';
    const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }] = await Promise.all([
      import(base + 'EffectComposer.js'), import(base + 'RenderPass.js'), import(base + 'UnrealBloomPass.js'), import(base + 'OutputPass.js')]);
    const size = renderer.getSize(new THREE.Vector2());
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.75, 0.45, 0.62);
    composer.addPass(bloom); composer.addPass(new OutputPass());
    return {
      composer, bloom,
      setSize(w, h, pr) { composer.setPixelRatio(pr); composer.setSize(w, h); bloom.setSize(w * pr / 2, h * pr / 2); },
      render() { composer.render(); },
    };
  } catch (e) { console.warn('bloom unavailable', e); return null; }
}
