// Real street props (Poly Haven, CC0) scattered along building fronts.
// Each model is merged per material into one geometry, drawn with InstancedMesh; only the instances
// near the camera are uploaded (refreshed a few times per second), so thousands of props cost little.
import * as THREE from 'three';
import { toon, addHull, stylize } from './toon.js';
import { loadGL } from './gload.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const LIST = {
  bench: 'painted_wooden_bench', chair: 'plastic_monobloc_chair_01', crate: 'plastic_crate_01', gas: 'propane_tank',
  ac: 'exterior_aircon_unit', pot: 'planter_pot_clay', can: 'metal_trash_can', tyre: 'old_tyre', wcrate: 'wooden_crate_01',
  box: 'cardboard_box_01', bag: 'trashbag', ubox: 'utility_box_01',
};
// caps keep the triangle budget small: heavy models (crates, A/C units, boxes) are drawn only close by
const CAP = { bench: 40, chair: 40, crate: 28, gas: 40, ac: 18, pot: 60, can: 10, tyre: 24, wcrate: 20, box: 12, bag: 40, ubox: 36 };
const RANGEK = { crate: 55, ac: 70, box: 45, can: 55, wcrate: 60 }, RANGE = 95;

function loadModel(loader, id) {
  return new Promise((res, rej) => loadGL(`assets/models/${id}/${id}.json`).then(g => {
    g.scene.updateMatrixWorld(true);
    const byMat = new Map(); const box = new THREE.Box3();
    g.scene.traverse(o => {
      if (!o.isMesh) return;
      const geo = toFloat(o.geometry.clone()).applyMatrix4(o.matrixWorld);
      for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k);
      if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
      if (geo.index === null) geo.setIndex([...Array(geo.attributes.position.count).keys()]);
      box.expandByObject(o);
      const m = o.material; if (!byMat.has(m)) byMat.set(m, []); byMat.get(m).push(geo);
    });
    const parts = [...byMat].map(([m, gs]) => { m.envMapIntensity = .8; return { mat: m, geo: gs.length > 1 ? mergeGeometries(gs) : gs[0] }; });
    res({ parts, box });
  }).catch(rej));
}

let WF = null;
export function initProps(scene, CT, seed = 7) {
  WF = CT.warp;
  let s = seed; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const I = {}; for (const k in LIST) I[k] = [];
  const at = (k, x, z, ry, y = null, sc = 1) => I[k].push({ x, z, ry, y: (y ?? CT.hgt(x, z)) + CT.warp(x, z), sc });
  // ---- placement along building fronts ----
  for (const F of CT.fronts) {
    if (F.portal || F.sp === 'casa') continue;
    const dx = F.B[0] - F.A[0], dz = F.B[1] - F.A[1], L = Math.hypot(dx, dz); if (L < 4) continue;
    const ux = dx / L, uz = dz / L, nx = F.nx, nz = F.nz, ry = Math.atan2(nx, nz);
    const P = (t, off) => [F.A[0] + dx * t + nx * off, F.A[1] + dz * t + nz * off];
    const zn = F.zone;
    // on the wall
    if (F.brick && R() < .55) { const [x, z] = P(.2 + R() * .6, .3); at('ac', x, z, ry, CT.hgt(x, z) + F.fh0 + .6); }
    if (R() < .35) { const [x, z] = P(R() < .5 ? .08 : .92, .12); at('ubox', x, z, ry, CT.hgt(x, z) + 1.25); }
    // at the foot of the wall
    if (zn >= 1 && R() < .28) { const [x, z] = P(.1 + R() * .8, .45); at('gas', x, z, R() * 6); if (R() < .4) at('gas', x + ux * .45, z + uz * .45, R() * 6); }
    if (R() < (zn === 0 ? .3 : .16)) { const [x, z] = P(.15 + R() * .7, .55); const n = 1 + Math.floor(R() * 3); for (let i = 0; i < n; i++) at('crate', x, z, ry + (R() - .5) * .3, CT.hgt(x, z) + i * .29); if (R() < .5) at('crate', x + ux * .62, z + uz * .62, ry + (R() - .5) * .3); }
    if (R() < .22) { const [x, z] = P(.15 + R() * .7, .7); at('chair', x, z, ry + (R() - .5) * 1.2); if (R() < .35) at('chair', x + ux * .7, z + uz * .7, ry + (R() - .5) * 1.4); }
    if (zn <= 1 && R() < .38) { const t = .15 + R() * .7; for (const sg of [-1, 1]) { const [x, z] = P(t + sg * .9 / L, .35); at('pot', x, z, R() * 6, null, .9 + R() * .3); } }
    if (R() < .14) { const [x, z] = P(.1 + R() * .8, 1.4); const n = 1 + Math.floor(R() * 3); for (let i = 0; i < n; i++) at('bag', x + (R() - .5) * .8, z + (R() - .5) * .6, R() * 6); }
    if (R() < .07) { const [x, z] = P(.1 + R() * .8, .6); at('can', x, z, R() * 6); }
    if (zn === 2 && R() < .16) { const [x, z] = P(.1 + R() * .8, .5); at('tyre', x, z, R() * 6, CT.hgt(x, z) + .0); }
    if (R() < .09) { const [x, z] = P(.1 + R() * .8, .55); at(R() < .5 ? 'wcrate' : 'box', x, z, ry + (R() - .5) * .6); }
  }
  for (const b of CT.benches) at('bench', b.x, b.z, b.r + Math.PI / 2);
  // ---- collision for the solid ones (people and bikes walk around them) ----
  const solid = { gas: .22, crate: .3, can: .3, wcrate: .4, box: .3, bench: 0 };
  for (const k in solid) if (solid[k]) for (const p of I[k]) CT.addB({ x0: p.x - solid[k], z0: p.z - solid[k], x1: p.x + solid[k], z1: p.z + solid[k], h: k === 'gas' ? .9 : .6, low: true });
  // oriented ones: footprint turned with the prop (benches are long, the rest roughly square)
  window.__PI = I;
  const OR = { bench: [.9, .32, .5], chair: [.28, .28, .85], pot: [.3, .3, .6], ubox: [.32, .25, 1.1], tyre: [.38, .38, .3], bag: [.25, .25, .35] };
  for (const k in OR) for (const p of I[k] || []) { const [a, b, h] = OR[k], c = Math.abs(Math.cos(p.ry || 0)), sn = Math.abs(Math.sin(p.ry || 0)), hx = a * c + b * sn, hz = a * sn + b * c;
    CT.addB({ x0: p.x - hx, z0: p.z - hz, x1: p.x + hx, z1: p.z + hz, h, low: h < .7 }); }

  // ---- load and build instanced meshes ----
  const loader = new GLTFLoader(), groups = [];
  const ready = Promise.allSettled(Object.entries(LIST).map(([k, id]) => loadModel(loader, id).then(M => {
    const cap = Math.min(CAP[k], I[k].length); if (!cap) return;
    const meshes = M.parts.map(p => { const im = new THREE.InstancedMesh(p.geo, p.mat, cap); im.count = 0; im.castShadow = k !== 'bag'; im.receiveShadow = true; im.frustumCulled = false; toon(p.mat); scene.add(im); return im; });
    groups.push({ k, meshes, list: I[k], cap, y0: -M.box.min.y });
  }))).then(r => { const bad = r.filter(x => x.status === 'rejected'); if (bad.length) console.warn('props failed', bad.length); return groups; });

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sv = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  let acc = 1, lx = 1e9, lz = 1e9;
  function update(dt, cx, cz) {
    acc += dt; if (acc < .25 && Math.abs(cx - lx) + Math.abs(cz - lz) < 6) return; acc = 0; lx = cx; lz = cz;
    for (const G of groups) {
      let n = 0; const RG = RANGEK[G.k] || RANGE, r2 = RG * RG, near = [];
      for (const p of G.list) { const ddx = p.x - cx, ddz = p.z - cz, d2 = ddx * ddx + ddz * ddz; if (d2 < r2) { p.d2 = d2; near.push(p); } }
      if (near.length > G.cap) near.sort((a, b) => a.d2 - b.d2);
      for (const p of near) {
        q.setFromAxisAngle(up, p.ry); m4.compose(v.set(p.x, p.y + G.y0 * p.sc, p.z), q, sv.setScalar(p.sc));
        for (const im of G.meshes) im.setMatrixAt(n, m4);
        if (++n >= G.cap) break;
      }
      for (const im of G.meshes) { im.count = n; im.instanceMatrix.needsUpdate = true; }
    }
  }
  return { ready, update, counts: Object.fromEntries(Object.entries(I).map(([k, a]) => [k, a.length])) };
}

// Single furniture piece: loads a model, puts its footprint centre at (x, z) standing on y, turned by ry,
// scaled uniformly to fit a target footprint [w, d] (world axes, after rotation). Calls done(group) when in place.
const FCACHE = {};
export function furnish(scene, id, o, done) {
  if (o.ct && /chair/.test(id)) o.ct.addB({ x0: o.x - .27, z0: o.z - .27, x1: o.x + .27, z1: o.z + .27, h: (o.y || 0) + .85, low: false });
  const L = FCACHE[id] ||= loadGL(`assets/models/${id}/${id}.json`).then(g => g.scene);
  L.then(src => {
    const g = src.clone(true), wrap = new THREE.Group(); wrap.add(g);
    g.rotation.y = o.ry || 0; g.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(g), sz = b.getSize(new THREE.Vector3());
    let s = o.scale || 1; if (o.fit) s = Math.max(.55, Math.min(1.7, Math.min(o.fit[0] / sz.x, o.fit[1] / sz.z)));
    g.position.set(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
    wrap.scale.setScalar(s); wrap.position.set(o.x, (o.y || 0) + (WF ? WF(o.x, o.z) : 0), o.z);
    g.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; if (m.material) m.material.envMapIntensity = .7; } });
    stylize(g); scene.add(wrap); if (done) done(wrap, sz.y * s);
  }).catch(e => console.warn('furnish', id, e));
}

// ---- vehicles from the previous game (vehicles.json: van, tuktuk, beetle, camry, micra, ...; +Z is the front) ----
function toFloat(g) {
  for (const k of Object.keys(g.attributes)) {
    const a = g.attributes[k]; if (a.array instanceof Float32Array && !a.isInterleavedBufferAttribute) continue;
    const n = a.count, s = a.itemSize, f = new Float32Array(n * s);
    for (let i = 0; i < n; i++) { f[i * s] = a.getX(i); if (s > 1) f[i * s + 1] = a.getY(i); if (s > 2) f[i * s + 2] = a.getZ(i); if (s > 3) f[i * s + 3] = a.getW(i); }
    g.setAttribute(k, new THREE.BufferAttribute(f, s));
  }
  return g;
}
let VEH = null;
export function loadVehicles() {
  return VEH ||= new Promise((res, rej) => { loadGL('assets/models/vehicles.json').then(g => {
    const out = {};
    for (const root of g.scene.children) {
      root.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), box = new THREE.Box3().setFromObject(root);
      const byMat = new Map();
      root.traverse(o => { if (!o.isMesh) return; const geo = toFloat(o.geometry.clone()); geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
        for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k);
        if (!geo.attributes.normal) geo.computeVertexNormals(); if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
        if (!geo.index) geo.setIndex([...Array(geo.attributes.position.count).keys()]);
        if (!byMat.has(o.material)) byMat.set(o.material, []); byMat.get(o.material).push(geo); });
      const lb = box.clone().applyMatrix4(inv);
      out[root.name] = { root, box: lb, parts: [...byMat].map(([m, gs]) => ({ mat: m, geo: gs.length > 1 ? mergeGeometries(gs) : gs[0], body: /-body$/.test(m.name) })) };
    }
    res(out);
  }).catch(rej); });
}
// Static parked cars: one InstancedMesh per part and kind; the paint colour goes to the body part per instance.
export function parkCars(scene, list, CT, opts) {
  const kinds = ['beetle', 'micra', 'camry', 'van', 'tuktuk', 'ussr', 'honda', 'beetle', 'micra'], cols = [0xb02a1e, 0xe8e4dc, 0x2a3a5a, 0x1a1a1a, 0x8a8a88, 0xd8b02a, 0x3a5a3a, 0x5a2a1a, 0xe0d8c0, 0x2a6a9a];
  return loadVehicles().then(V => {
    const by = {}; list.forEach((c, i) => { const k = kinds[i % kinds.length]; (by[k] ||= []).push(c); });
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), col = new THREE.Color();
    for (const k in by) {
      if (k === 'honda' && opts && opts.motos) { for (const c of by[k]) opts.motos(c); continue; } // parked motos become rideable
      const v = V[k]; if (!v) continue; const arr = by[k];
      for (const p of v.parts) {
        const im = new THREE.InstancedMesh(p.geo, p.mat, arr.length); im.castShadow = true; im.receiveShadow = true;
        arr.forEach((c, i) => {
          const ry = c.r + c.flip * Math.PI, fx = Math.sin(ry), fz = Math.cos(ry), L = (v.box.max.z - v.box.min.z) / 2;
          const pitch = -Math.atan((CT.gy(c.x + fx * L, c.z + fz * L) - CT.gy(c.x - fx * L, c.z - fz * L)) / (2 * L));
          e.set(pitch, ry, 0); q.setFromEuler(e); m4.compose(new THREE.Vector3(c.x, CT.gy(c.x, c.z) + .02 - v.box.min.y, c.z), q, new THREE.Vector3(1, 1, 1));
          im.setMatrixAt(i, m4); im.setColorAt(i, col.setHex(p.body ? cols[(i * 7 + k.length) % cols.length] : 0xffffff));
        });
        scene.add(im); toon(p.mat); addHull(im);
      }
    }
  });
}
