// v3.5 "crystal cave" look: procedural rock textures, faceted glowing crystals, fake glow sprites,
// baked crystal light on rock, gorge cliffs and laser-tag base pads. No image files: everything is drawn in code.
import * as THREE from '../vendor/three.module.min.js';

// ---------- Noise ----------
function hash(x, y, s) { let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function vnoise(x, y, s, P) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const w = n => P ? ((n % P) + P) % P : n;
  const a = hash(w(xi), w(yi), s), b = hash(w(xi + 1), w(yi), s), c = hash(w(xi), w(yi + 1), s), d = hash(w(xi + 1), w(yi + 1), s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y, s = 1, oct = 4, P = 0) { let t = 0, amp = 0.5, f = 1; for (let i = 0; i < oct; i++) { t += vnoise(x * f, y * f, s + i * 17, P ? P * f : 0) * amp; f *= 2; amp *= 0.5; } return t / (1 - Math.pow(0.5, oct)); }
const n3 = (x, y, z, s) => fbm(x * 1.7 + z * 0.9, y * 1.7 - z * 1.3, s, 2);

// ---------- Textures (canvases are cached; GPU textures are rebuilt per arena) ----------
const canvases = {};
function rockCanvas(kind) {
  if (canvases[kind]) return canvases[kind];
  const S = 256, P = 8;
  const pal = { rock: [[16, 18, 24], [118, 124, 140]], panel: [[14, 16, 30], [44, 50, 80]], metal: [[22, 26, 40], [70, 78, 104]] }[kind];
  const col = document.createElement('canvas'); col.width = col.height = S; const bump = document.createElement('canvas'); bump.width = bump.height = S;
  const cg = col.getContext('2d'), bg = bump.getContext('2d'), ci = cg.createImageData(S, S), bi = bg.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S * P, v = y / S * P;
    let h = fbm(u, v, kind.length, 5, P);
    if (kind === 'rock') { const r = 1 - Math.abs(fbm(u * 0.7 + 3, v * 0.7, 9, 3, P * 0.7 | 0 || P) * 2 - 1); h = h * 0.95 - Math.pow(r, 10) * 0.4; } // dark cracks in rough rock
    if (kind === 'panel') { const gx = (x % 64), gy = (y % 64); if (gx < 2 || gy < 2) h *= 0.35; h = h * 0.5 + 0.35; }
    if (kind === 'metal') { const gy = (y % 32); h = h * 0.35 + 0.5 - (gy < 2 ? 0.3 : 0); }
    h = Math.max(0, Math.min(1, h));
    const i = (y * S + x) * 4, [d, l] = pal, k = Math.pow(h, 1.4);
    ci.data[i] = d[0] + (l[0] - d[0]) * k; ci.data[i + 1] = d[1] + (l[1] - d[1]) * k; ci.data[i + 2] = d[2] + (l[2] - d[2]) * k; ci.data[i + 3] = 255;
    bi.data[i] = bi.data[i + 1] = bi.data[i + 2] = h * 255; bi.data[i + 3] = 255;
  }
  cg.putImageData(ci, 0, 0); bg.putImageData(bi, 0, 0);
  return (canvases[kind] = { col, bump });
}
export function rockTextures(kind, rx = 1, ry = 1) {
  const c = rockCanvas(kind);
  const mk = (cv, srgb) => { const t = new THREE.CanvasTexture(cv); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; return t; };
  return { map: mk(c.col, true), bump: mk(c.bump, false) };
}
let glowCanvas = null;
function glowTex() {
  if (!glowCanvas) { glowCanvas = document.createElement('canvas'); glowCanvas.width = glowCanvas.height = 128; const g = glowCanvas.getContext('2d'); const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,0.45)'); r.addColorStop(0.6, 'rgba(255,255,255,0.1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }
  return new THREE.CanvasTexture(glowCanvas);
}

// ---------- Baked crystal light: a 'glow' vertex attribute added to the emissive light ----------
export function addGlowShader(mat, strength = 1) {
  mat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 glow;\nvarying vec3 vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGlow;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vGlow * (0.12 + diffuseColor.rgb * 3.0) * ' + strength.toFixed(2) + ';');
  };
  mat.customProgramCacheKey = () => 'glow' + strength;
  return mat;
}
export function bakeGlow(geom, clusters, toWorld) {
  const p = geom.attributes.position, out = new Float32Array(p.count * 3), v = new THREE.Vector3(), col = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); if (toWorld) toWorld(v);
    let r = 0, g = 0, b = 0;
    for (const c of clusters) {
      const dx = v.x - c.x, dy = v.y - c.y, dz = v.z - c.z, d2 = dx * dx + dy * dy + dz * dz, s2 = c.size * c.size;
      if (d2 > s2 * 120) continue;
      const k = (c.light || 1) * s2 * 0.55 / (d2 + s2 * 0.6);
      col.set(c.color); r += col.r * k; g += col.g * k; b += col.b * k;
    }
    out[i * 3] = Math.min(1.4, r); out[i * 3 + 1] = Math.min(1.4, g); out[i * 3 + 2] = Math.min(1.4, b);
  }
  geom.setAttribute('glow', new THREE.BufferAttribute(out, 3));
}

// ---------- Crystals ----------
let CRYSTAL = null;
function crystalGeo() {
  if (CRYSTAL) return CRYSTAL;
  const body = new THREE.CylinderGeometry(0.36, 0.5, 1, 6, 1, true); body.translate(0, 0.5, 0);
  const tip = new THREE.ConeGeometry(0.36, 0.6, 6, 1, true); tip.translate(0, 1.3, 0);
  const a = body.toNonIndexed(), b = tip.toNonIndexed();
  const pos = new Float32Array(a.attributes.position.array.length + b.attributes.position.array.length);
  pos.set(a.attributes.position.array, 0); pos.set(b.attributes.position.array, a.attributes.position.array.length);
  CRYSTAL = new THREE.BufferGeometry(); CRYSTAL.setAttribute('position', new THREE.BufferAttribute(pos, 3)); CRYSTAL.computeVertexNormals();
  body.dispose(); tip.dispose(); a.dispose(); b.dispose();
  return CRYSTAL;
}
// clusters: [{x,y,z,nx,ny,nz,size,color,light?}] -> crystals that grow out of a surface along (nx,ny,nz)
export function buildCrystals(root, clusters, lite, seed = 3) {
  let sd = seed; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  const geo = crystalGeo(), byColor = new Map();
  const up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3(), axis = new THREE.Vector3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), m = new THREE.Matrix4(), v = new THREE.Vector3(), s = new THREE.Vector3();
  let count = 0;
  for (const c of clusters) {
    if (!byColor.has(c.color)) byColor.set(c.color, []);
    const list = byColor.get(c.color);
    n.set(c.nx, c.ny, c.nz).normalize();
    const k = c.count || (c.size > 2 ? 6 : c.size > 1 ? 4 : 3);
    for (let i = 0; i < k; i++) {
      const main = i === 0, tilt = main ? rnd() * 0.25 : 0.35 + rnd() * 0.6, spin = rnd() * Math.PI * 2;
      // direction: around n, tilted outward
      const t = new THREE.Vector3(Math.cos(spin), 0, Math.sin(spin)); t.sub(n.clone().multiplyScalar(t.dot(n))).normalize();
      const dir = n.clone().multiplyScalar(Math.cos(tilt)).add(t.multiplyScalar(Math.sin(tilt))).normalize();
      q.setFromUnitVectors(up, dir); q2.setFromAxisAngle(up, rnd() * 6); q.multiply(q2);
      const sc = c.size * (main ? 1 : 0.4 + rnd() * 0.4), r = sc * (0.42 + rnd() * 0.16), h = sc * (main ? 1.7 : 1.0 + rnd() * 0.6);
      const off = main ? 0 : c.size * 0.35;
      v.set(c.x + Math.cos(spin) * off * 0.8 - n.x * 0.15 * c.size, c.y + (Math.abs(n.y) > 0.9 ? 0 : (rnd() - 0.5) * off) - n.y * 0.1 * c.size, c.z + Math.sin(spin) * off * 0.8 - n.z * 0.15 * c.size);
      s.set(r, h / 1.6, r); m.compose(v, q, s); list.push(m.clone()); count++;
    }
  }
  const meshes = [];
  for (const [color, list] of byColor) {
    const c = new THREE.Color(color);
    const mat = lite
      ? new THREE.MeshLambertMaterial({ color: c.clone().multiplyScalar(0.6), emissive: c.clone().multiplyScalar(1.0), flatShading: true })
      : new THREE.MeshStandardMaterial({ color: c.clone().multiplyScalar(0.5), emissive: c, emissiveIntensity: 1.15, roughness: 0.12, metalness: 0.0, flatShading: true });
    const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((mm, i) => im.setMatrixAt(i, mm)); root.add(im); meshes.push(im);
    if (lite) continue;
    // soft additive halo shell (fake glow) around each crystal
    const halo = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: lite ? 0.22 : 0.14, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide, toneMapped: false }), list.length);
    const big = new THREE.Matrix4().makeScale(1.35, 1.08, 1.35);
    list.forEach((mm, i) => halo.setMatrixAt(i, mm.clone().multiply(big))); halo.renderOrder = 2; root.add(halo); meshes.push(halo);
  }
  return { count, meshes };
}

// ---------- Glow sprites: one draw call of soft additive points with per-point size ----------
export function buildGlows(root, items, dens, maxPx) {
  if (!items.length) return null;
  const pos = new Float32Array(items.length * 3), col = new Float32Array(items.length * 3), size = new Float32Array(items.length), c = new THREE.Color();
  items.forEach((it, i) => { pos.set([it.x, it.y, it.z], i * 3); c.set(it.color).multiplyScalar(it.k || 1); col.set([c.r, c.g, c.b], i * 3); size[i] = it.size; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uH: { value: 800 }, uDens: { value: dens }, uT: { value: 0 }, uMax: { value: maxPx || 700 } },
    vertexShader: 'attribute float size; attribute vec3 color; uniform float uMax; uniform float uH; uniform float uDens; uniform float uT; varying vec3 vC; varying float vF; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); float d = -mv.z; vF = exp(-pow(uDens * d, 2.0)); vC = color * (0.85 + 0.15 * sin(uT * 2.0 + position.x * 0.7 + position.z)); gl_PointSize = clamp(size * projectionMatrix[1][1] * uH * 0.5 / max(d, 0.5), 1.0, uMax); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform sampler2D map; varying vec3 vC; varying float vF; void main(){ vec2 p = gl_PointCoord - 0.5; float r = length(p) * 2.0; float a = max(0.0, 1.0 - r); a = a * a * a; gl_FragColor = vec4(vC * a * vF, 1.0); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; pts.renderOrder = 3;
  pts.onBeforeRender = (renderer) => { const sz = renderer.getDrawingBufferSize(TMP2); mat.uniforms.uH.value = sz.y; };
  root.add(pts);
  return pts;
}
const TMP2 = new THREE.Vector2();

// Additive light pools on the floor under glowing things
export function lightPool(root, x, y, z, color, r, opacity = 0.35) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: glowTex(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, y + 0.03, z); m.renderOrder = -8; root.add(m); return m;
}

// ---------- Gorge cliffs around the arena (visual only; the real walls stay invisible boxes) ----------
export function buildCliffs(root, mat, opts) {
  const { H = 34, lite, clusters = [], seed = 4 } = opts;
  const sides = [
    { o: [0, -30], t: [1, 0], n: [0, 1], len: 112 }, { o: [0, 30], t: [-1, 0], n: [0, -1], len: 112 },
    { o: [-40, 0], t: [0, -1], n: [1, 0], len: 92 }, { o: [40, 0], t: [0, 1], n: [-1, 0], len: 92 },
  ];
  const geoms = [];
  sides.forEach((sd, k) => {
    const sx = lite ? 30 : 64, sy = lite ? 10 : 18;
    const g = new THREE.PlaneGeometry(sd.len, H, sx, sy), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i), y = p.getY(i) + H / 2;
      const hy = y / H, big = fbm(u * 0.045 + k * 7, y * 0.05, seed + k, 3), fine = fbm(u * 0.22, y * 0.22, seed + 9 + k, 2);
      let out = 0.3 + big * 7 + fine * 1.4 + Math.pow(hy, 1.5) * 10 * (0.6 + big);
      if (y < 0.01) out = 0.6 + big * 2.5; // the bottom edge hugs the arena edge
      const wy = y + (fine - 0.5) * 1.2 * Math.min(1, y);
      p.setXYZ(i, sd.o[0] + sd.t[0] * u - sd.n[0] * out, Math.max(0, wy), sd.o[1] + sd.t[1] * u - sd.n[1] * out);
      uv.setXY(i, u / 9, y / 9);
    }
    g.computeVertexNormals();
    bakeGlow(g, clusters);
    const mesh = new THREE.Mesh(g, mat); root.add(mesh); geoms.push(g);
  });
  // a jagged rim against the sky
  return geoms;
}

// Jagged rock box (unit size, instanced with each block's size)
let ROCKG = null;
export function rockGeo() {
  if (ROCKG) return ROCKG;
  const g = new THREE.BoxGeometry(1, 1, 1, 4, 3, 4), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (y < -0.49) continue;
    const d = n3(x * 3 + 5, y * 3, z * 3, 21) - 0.5;
    const side = 1 + d * 0.38 * (y > 0.49 ? 0.5 : 1);
    p.setXYZ(i, x * side, y > 0.49 ? y - Math.abs(d) * 0.12 : y + d * 0.1, z * side);
  }
  g.computeVertexNormals(); g.userData.keep = true;
  return (ROCKG = g);
}

// ---------- Laser-tag base pads ----------
export function buildBasePad(root, x, z, w, d, lite) {
  const g = new THREE.Group(); g.position.set(x, 0, z); root.add(g);
  const fillMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, depthWrite: false, toneMapped: false });
  const edgeMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const fill = new THREE.Mesh(new THREE.PlaneGeometry(w, d), fillMat); fill.rotation.x = -Math.PI / 2; fill.position.y = 0.02; fill.renderOrder = -9; g.add(fill);
  const E = 0.14, box = new THREE.BoxGeometry(1, 1, 1);
  for (const [ex, ez, sw, sd] of [[0, -d / 2, w, E], [0, d / 2, w, E], [-w / 2, 0, E, d], [w / 2, 0, E, d]]) { const e = new THREE.Mesh(box, edgeMat); e.scale.set(sw + E, 0.05, sd + E); e.position.set(ex, 0.03, ez); g.add(e); }
  // chevrons pointing into the arena and corner light beams
  for (let i = -2; i <= 2; i++) { const c = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.75, 3, 1), fillMat); c.rotation.x = -Math.PI / 2; c.rotation.z = x > 0 ? Math.PI : 0; c.position.set(0, 0.025, i * 2.6); c.renderOrder = -9; g.add(c); }
  const beams = [];
  if (!lite) for (const [bx, bz] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2]]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 9, 8, 1, true), beamMat); b.position.set(bx, 4.5, bz); g.add(b); beams.push(b); }
  return { group: g, fillMat, edgeMat, beamMat, setColor(c) { fillMat.color.set(c); edgeMat.color.set(c); beamMat.color.set(c); } };
}

// Merge several (indexed) geometries into one so baked glow works per rock and it is one draw call.
export function mergeGeos(list) {
  let nv = 0, ni = 0; for (const g of list) { nv += g.attributes.position.count; ni += g.index.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = new Uint32Array(ni);
  let ov = 0, oi = 0;
  for (const g of list) {
    pos.set(g.attributes.position.array, ov * 3); nor.set(g.attributes.normal.array, ov * 3); uv.set(g.attributes.uv.array, ov * 2);
    const ix = g.index.array; for (let i = 0; i < ix.length; i++) idx[oi + i] = ix[i] + ov;
    ov += g.attributes.position.count; oi += ix.length;
  }
  const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); m.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); m.setIndex(new THREE.BufferAttribute(idx, 1));
  return m;
}
