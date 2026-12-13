// Umbral — combat effects: brass casings, painted dust & smoke puffs, bullet marks, sparks.
// Everything is pooled (fixed-size instanced meshes / sprite pool) so firing never allocates or adds draw calls.
import * as THREE from 'three';

let scene, groundY, solidAt;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _e = new THREE.Euler(), _n = new THREE.Vector3();
const rnd = (a, b) => a + Math.random() * (b - a);

function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

// soft painted puff: a few overlapping blobs with a lit top edge, like a cel-painted cloud of dust
const puffTex = () => canvasTex(128, 128, (g, w) => {
  const blob = (x, y, r, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(.62, `rgba(255,255,255,${a * .85})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  blob(64, 70, 40, .9); blob(44, 60, 26, .8); blob(84, 58, 28, .8); blob(62, 46, 24, .75);
  g.globalCompositeOperation = 'source-atop'; const sh = g.createLinearGradient(0, 30, 0, 110); sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(120,110,140,.45)'); g.fillStyle = sh; g.fillRect(0, 0, w, w);
});
// bullet mark: dark chipped hole with a pale crushed rim (plaster / stone)
const holeTex = () => canvasTex(64, 64, g => {
  g.fillStyle = 'rgba(235,225,205,.55)'; g.beginPath(); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283, r = 17 + Math.random() * 7; g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); } g.fill();
  g.fillStyle = 'rgba(70,58,52,.9)'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283, r = 7 + Math.random() * 3; g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); } g.fill();
  g.fillStyle = 'rgba(25,20,22,1)'; g.beginPath(); g.arc(32, 32, 3.6, 0, 7); g.fill();
});

// ---------- pools ----------
const CMAX = 48, casings = []; let casMesh, casI = 0;
const DMAX = 80; let decMesh, decI = 0; const decAge = new Float32Array(DMAX);
const PMAX = 90, puffs = []; let puffMat, puffPool = [];

export function initFx(sc, deps) {
  scene = sc; groundY = deps.groundY; solidAt = deps.solidAt;
  // brass casings: tiny cylinders, instanced (one draw call)
  const cg = new THREE.CylinderGeometry(.0075, .0075, .03, 7).rotateZ(Math.PI / 2);
  casMesh = new THREE.InstancedMesh(cg, new THREE.MeshBasicMaterial({ color: 0xd9a441 }), CMAX); casMesh.frustumCulled = false; casMesh.count = CMAX;
  _m.makeScale(0, 0, 0); for (let i = 0; i < CMAX; i++) casMesh.setMatrixAt(i, _m); scene.add(casMesh);
  // bullet marks: instanced quads with polygon offset so they sit on walls without z-fighting
  const dg = new THREE.PlaneGeometry(.16, .16);
  decMesh = new THREE.InstancedMesh(dg, new THREE.MeshBasicMaterial({ map: holeTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), DMAX); decMesh.frustumCulled = false; decMesh.count = DMAX;
  for (let i = 0; i < DMAX; i++) decMesh.setMatrixAt(i, _m); scene.add(decMesh);
  // puff sprites (normal blending: dust and smoke are matter, not light)
  const pt = puffTex(); puffMat = new THREE.SpriteMaterial({ map: pt, transparent: true, depthWrite: false, fog: true });
  for (let i = 0; i < PMAX; i++) { const s = new THREE.Sprite(puffMat.clone()); s.visible = false; scene.add(s); puffPool.push(s); }
}

function puff(x, y, z, o) {
  const s = puffPool.find(s => !s.visible); if (!s) return;
  s.visible = true; s.position.set(x, y, z); s.material.color.set(o.col); s.material.opacity = o.a ?? .8; s.material.rotation = rnd(0, 6.28);
  puffs.push({ s, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, t: 0, T: o.life || .8, r0: o.r0 || .2, r1: o.r1 || .8, a: o.a ?? .8, drag: o.drag ?? 2.5, rise: o.rise ?? .3 });
}

// shell ejected to the shooter's right, spinning, bounces twice on the ground and rests a while
export function casing(x, y, z, rx, rz, fx, fz) {
  const c = casings[casI % CMAX] || (casings[casI % CMAX] = {}); Object.assign(c, { i: casI % CMAX, x, y, z, vx: rx * rnd(1.6, 2.4) - fx * rnd(.2, .6), vy: rnd(1.8, 2.6), vz: rz * rnd(1.6, 2.4) - fz * rnd(.2, .6), rx: rnd(0, 6), ry: rnd(0, 6), wx: rnd(15, 30), wy: rnd(8, 20), bounces: 0, rest: 0, life: 7 }); casI++;
}

// material from what the ray hit: 'ground' | 'wall' | 'metal' | 'wood'
export function impact(x, y, z, dx, dy, dz, kind) {
  // surface normal: probe around the hit point and point back to free space
  let nx = 0, ny = 0, nz = 0;
  if (kind === 'ground') ny = 1;
  else if (solidAt) {
    const e = .22, fx = !solidAt(x - e, y, z), bx = !solidAt(x + e, y, z), fz = !solidAt(x, y, z - e), bz = !solidAt(x, y, z + e);
    if (fx !== bx) nx = fx ? -1 : 1; if (fz !== bz) nz = fz ? -1 : 1;
    if (nx && nz) { if (Math.abs(dx) > Math.abs(dz)) nz = 0; else nx = 0; }
    if (!nx && !nz) { if (Math.abs(dx) > Math.abs(dz)) nx = -Math.sign(dx); else nz = -Math.sign(dz); }
  }
  _n.set(nx, ny, nz);
  // painted debris puff off the surface, tinted by material
  const col = kind === 'ground' ? 0xb7a58a : kind === 'metal' ? 0xd8d8e0 : kind === 'wood' ? 0xa07850 : 0xe6dcc8;
  const ox = x + nx * .06, oy = y + ny * .06, oz = z + nz * .06;
  for (let i = 0; i < (kind === 'metal' ? 1 : 3); i++) puff(ox, oy, oz, { col, vx: nx * rnd(.8, 1.8) + rnd(-.4, .4), vy: ny * rnd(.6, 1.4) + rnd(.1, .6), vz: nz * rnd(.8, 1.8) + rnd(-.4, .4), r0: .08, r1: rnd(.35, .6), life: rnd(.5, .9), a: .85 });
  // mark (not on metal: cars move)
  if (kind !== 'metal') {
    const i = decI++ % DMAX; decAge[i] = 0;
    _p.set(x + nx * .012, y + ny * .012, z + nz * .012);
    _q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), _n); _e.set(0, 0, rnd(0, 6.28)); const qz = new THREE.Quaternion().setFromEuler(_e); _q.multiply(qz);
    const s = rnd(.8, 1.25); _s.set(s, s, s); _m.compose(_p, _q, _s); decMesh.setMatrixAt(i, _m); decMesh.instanceMatrix.needsUpdate = true;
  }
  return _n;
}

// small kicked-up dust at a footfall (skipped indoors by the caller)
export function footDust(x, y, z, k = 1) { puff(x + rnd(-.1, .1), y + .05, z + rnd(-.1, .1), { col: 0xcdbb9c, vx: rnd(-.3, .3), vy: rnd(.15, .4), vz: rnd(-.3, .3), r0: .07, r1: .32 * k, life: .55, a: .45 * k, drag: 3, rise: .1 }); }
// gun smoke curling from the muzzle
export function muzzleSmoke(x, y, z, fx, fz) { for (let i = 0; i < 2; i++) puff(x + fx * .1, y, z + fz * .1, { col: 0xdcd6d0, vx: fx * rnd(.4, .9), vy: rnd(.25, .5), vz: fz * rnd(.4, .9), r0: .06, r1: rnd(.28, .45), life: rnd(.7, 1.1), a: .5, drag: 2, rise: .5 }); }
// alien turns to ash: dark motes drifting upward
export function ashPuff(x, y, z) { for (let i = 0; i < 6; i++) puff(x + rnd(-.3, .3), y + rnd(.3, 1.6), z + rnd(-.3, .3), { col: 0x2a3438, vx: rnd(-.3, .3), vy: rnd(.3, .9), vz: rnd(-.3, .3), r0: .15, r1: rnd(.5, .9), life: rnd(1, 1.6), a: .6, drag: 1, rise: .6 }); }

export function updateFx(dt) {
  // casings
  let dirty = false;
  for (const c of casings) { if (!c || c.life <= 0) continue; dirty = true; c.life -= dt;
    if (!c.rest) { c.vy -= 14 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.rx += c.wx * dt; c.ry += c.wy * dt;
      const gy = groundY(c.x, c.z) + .008; if (c.y < gy) { c.y = gy; if (++c.bounces > 2 || Math.abs(c.vy) < .6) { c.rest = 1; c.rx = Math.PI / 2 * (Math.random() < .5 ? 0 : 2); } else { c.vy = -c.vy * .35; c.vx *= .45; c.vz *= .45; c.wx *= .5; } } }
    const s = c.life < .5 ? c.life * 2 : 1; _e.set(c.rx, c.ry, 0); _q.setFromEuler(_e); _p.set(c.x, c.y, c.z); _s.set(s, s, s); _m.compose(_p, _q, _s); casMesh.setMatrixAt(c.i, _m);
    if (c.life <= 0) { _m.makeScale(0, 0, 0); casMesh.setMatrixAt(c.i, _m); } }
  if (dirty) casMesh.instanceMatrix.needsUpdate = true;
  // puffs: grow fast then slow, drift, fade
  for (let i = puffs.length - 1; i >= 0; i--) { const p = puffs[i]; p.t += dt; const k = p.t / p.T; if (k >= 1) { p.s.visible = false; puffs.splice(i, 1); continue; }
    const dr = Math.exp(-p.drag * dt); p.vx *= dr; p.vz *= dr; p.vy = p.vy * dr + p.rise * dt;
    p.s.position.x += p.vx * dt; p.s.position.y += p.vy * dt; p.s.position.z += p.vz * dt;
    const g = 1 - (1 - k) * (1 - k); p.s.scale.setScalar(p.r0 + (p.r1 - p.r0) * g); p.s.material.opacity = p.a * (1 - k) * Math.min(1, k * 8 + .3); }
  // bullet marks fade after ~40 s
  let dd = false; for (let i = 0; i < DMAX; i++) { if (decAge[i] < 0) continue; decAge[i] += dt; if (decAge[i] > 40) { decAge[i] = -1; _m.makeScale(0, 0, 0); decMesh.setMatrixAt(i, _m); dd = true; } } if (dd) decMesh.instanceMatrix.needsUpdate = true;
}
decAge.fill(-1);
