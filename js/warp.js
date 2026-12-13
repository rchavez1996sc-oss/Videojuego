// Bends the finished (static) city onto the relief W(x, z).
// - small top-level objects (stalls, kiosks, furniture, fountains): moved up rigidly by W at their centre
// - large meshes (street/house chunks, terrain, water, glow points): every vertex moved by W at its world x,z;
//   long horizontal triangles are split first so slopes don't cut straight through them
// - instanced meshes (trees, lamps, benches...): each instance moved by W at its own position
import * as THREE from 'three';

const MAXE = 10.5;
function subdivide(g) {
  const src = g.index ? g.toNonIndexed() : g, P = src.attributes.position, n = P.count / 3;
  let need = false;
  for (let t = 0; t < n && !need; t++) for (let e = 0; e < 3; e++) { const a = t * 3 + e, b = t * 3 + (e + 1) % 3; if (Math.hypot(P.getX(a) - P.getX(b), P.getZ(a) - P.getZ(b)) > MAXE) { need = true; break; } }
  if (!need) return null;
  const names = Object.keys(src.attributes), A = names.map(k => src.attributes[k]), sizes = A.map(a => a.itemSize);
  const groups = src.groups.length ? src.groups : [{ start: 0, count: P.count, materialIndex: 0 }];
  const out = names.map(() => []), newGroups = [];
  const vert = i => A.map(a => { const v = []; for (let c = 0; c < a.itemSize; c++) v.push(a.array[i * a.itemSize + c]); return v; });
  const mid = (u, v) => u.map((au, k) => au.map((x, c) => (x + v[k][c]) / 2));
  const xzLen = (u, v) => Math.hypot(u[0][0] - v[0][0], u[0][2] - v[0][2]);
  let count = 0;
  const emit = (a, b, c, depth) => {
    const l0 = xzLen(a, b), l1 = xzLen(b, c), l2 = xzLen(c, a), L = Math.max(l0, l1, l2);
    if (L > MAXE && depth < 12) {
      if (L === l0) { const m = mid(a, b); emit(a, m, c, depth + 1); emit(m, b, c, depth + 1); }
      else if (L === l1) { const m = mid(b, c); emit(a, b, m, depth + 1); emit(a, m, c, depth + 1); }
      else { const m = mid(c, a); emit(a, b, m, depth + 1); emit(m, b, c, depth + 1); }
      return;
    }
    for (const v of [a, b, c]) v.forEach((x, k) => out[k].push(...x)); count += 3;
  };
  for (const G of groups) { const s0 = count; for (let i = G.start; i < G.start + G.count; i += 3) emit(vert(i), vert(i + 1), vert(i + 2), 0); newGroups.push({ start: s0, count: count - s0, materialIndex: G.materialIndex }); }
  const ng = new THREE.BufferGeometry();
  names.forEach((k, i) => ng.setAttribute(k, new THREE.Float32BufferAttribute(out[i], sizes[i])));
  if (src.groups.length) for (const G of newGroups) ng.addGroup(G.start, G.count, G.materialIndex);
  return ng;
}

export function warpScene(scene, W, skip) {
  const v = new THREE.Vector3(), inv = new THREE.Matrix4(), m4 = new THREE.Matrix4(), box = new THREE.Box3(), usage = new Map();
  scene.updateMatrixWorld(true);
  scene.traverse(o => { if (o.geometry) usage.set(o.geometry, (usage.get(o.geometry) || 0) + 1); });
  const vertexWarp = (o) => {
    if (o.isInstancedMesh) {
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); v.setFromMatrixPosition(m4).applyMatrix4(o.matrixWorld); const d = W(v.x, v.z); m4.elements[13] += d; o.setMatrixAt(i, m4); }
      o.instanceMatrix.needsUpdate = true; o.computeBoundingSphere?.(); o.frustumCulled = false; return;
    }
    if (!o.geometry || !o.geometry.attributes.position) return;
    let g = o.geometry; const isTerrain = o.userData.terrain;
    if (!isTerrain && (o.isMesh)) { const s = subdivide(g); if (s) { g = s; o.geometry = s; } else if (usage.get(g) > 1) { g = g.clone(); o.geometry = g; } }
    else if (usage.get(g) > 1) { g = g.clone(); o.geometry = g; }
    const P = g.attributes.position; inv.copy(o.matrixWorld).invert();
    const up = new THREE.Vector3(0, 1, 0).transformDirection(inv), sc = 1 / new THREE.Vector3(0, 1, 0).transformDirection(o.matrixWorld).length();
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); const d = W(v.x, v.z) * sc; P.setXYZ(i, P.getX(i) + up.x * d, P.getY(i) + up.y * d, P.getZ(i) + up.z * d); }
    P.needsUpdate = true; if (o.isMesh && (isTerrain || !g.index)) g.computeVertexNormals(); g.computeBoundingSphere(); g.computeBoundingBox();
  };
  for (const top of [...scene.children]) {
    if (skip.has(top) || top.isLight || top.isCamera) continue;
    if (top.isInstancedMesh || top.isPoints) { vertexWarp(top); continue; }
    box.setFromObject(top); if (box.isEmpty()) { if (top.position) top.position.y += W(top.position.x, top.position.z); continue; }
    const ex = Math.max(box.max.x - box.min.x, box.max.z - box.min.z);
    if (ex < 14 || top.isSprite) { top.position.y += W((box.min.x + box.max.x) / 2, (box.min.z + box.max.z) / 2); continue; }
    top.traverse(o => { if (o.isMesh || o.isPoints || o.isLine) vertexWarp(o); });
  }
}
