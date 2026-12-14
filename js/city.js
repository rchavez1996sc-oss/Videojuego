// Procedural Andean city, 2 km x 2 km
import * as THREE from 'three';
import * as X from './tex.js';
import { toon } from './toon.js';
const { R, rr, ri, pk } = X;

export const C = 1000, SIZE = 2000;
export const CER = { x: 1520, z: 520 };
export const riverZ = x => 1455 + 34 * Math.sin(x / 170) + 16 * Math.sin(x / 61 + 1);
export const RW = 9;
// laguna (NW outskirts) and the cave on its western shore
export const LAG = { x: 268, z: 262, rx: 82, rz: 60 };
export const lagE = (x, z) => { const dx = (x - LAG.x) / LAG.rx, dz = (z - LAG.z) / LAG.rz, a = Math.atan2(dz, dx); return Math.hypot(dx, dz) / (1 + .09 * Math.sin(a * 3 + 1) + .05 * Math.sin(a * 5)); };
export const inLagoon = (x, z) => lagE(x, z) < .9;
export const CAVE = { x: 160, z: 262 };
export function hgt(x, z) {
  let h = 0;
  const d = Math.max(Math.abs(x - C), Math.abs(z - C));
  if (d > 860) h += Math.pow((d - 860) / 140, 2) * 16;
  if (d > 1000) h += (d - 1000) * .42 + 70 * (1 + Math.sin(x * .0031 + 1) * Math.cos(z * .0027)) * Math.min(1, (d - 1000) / 600);
  const cd = Math.hypot(x - CER.x, z - CER.z);
  let hill = 46 * Math.exp(-(cd * cd) / (2 * 100 * 100)); if (cd < 26) hill = 46 * Math.exp(-(26 * 26) / (2 * 100 * 100));
  h += hill;
  { const e = lagE(x, z); if (e < 1.12) { const k = Math.min(1, Math.max(0, (1.12 - e) / .3)); h = Math.min(h, -2.6 * k * k * (3 - 2 * k)); } }
  if (x > -50 && x < 2050) { const rd = Math.abs(z - riverZ(x)); if (rd < RW + 1) h = Math.min(h, -2.8); }
  return h;
}

/* ---------- city relief: the town climbs the valley side, with steep cuestas and dips (Cusco-like) ---------- */
// warp(x, z) is added on top of hgt() inside the town: every static mesh is displaced by it after the city is built,
// and every physics query adds it, so streets, houses and people all sit on the same slopes.
export const FLAT = []; // rectangles kept level (plaza, house, faculty, market): {x0,z0,x1,z1,w}
const sstep = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
function warpRaw(x, z) {
  const d = Math.max(Math.abs(x - C), Math.abs(z - C)); const m = 1 - sstep((d - 600) / 220); if (m <= 0) return 0;
  const cd = Math.hypot(x - CER.x, z - CER.z), mh = sstep((cd - 150) / 170);
  const w = (x - C) * -.010 + (z - C) * .016
    + 5.4 * Math.sin(x * .0105 + .7) * Math.cos(z * .0082 + 1.3)
    + 2.6 * Math.sin(x * .019 + z * .015 + 2.1)
    + .8 * Math.sin(x * .043 - z * .037);
  return w * m * mh;
}
export function warp(x, z) {
  let w = warpRaw(x, z);
  for (const r of FLAT) { const dx = Math.max(r.x0 - x, 0, x - r.x1), dz = Math.max(r.z0 - z, 0, z - r.z1), dd = Math.hypot(dx, dz); if (dd < r.f) { const k = 1 - sstep(dd / r.f); w += (r.w - w) * k; } }
  return w;
}
export const gy = (x, z) => hgt(x, z) + warp(x, z);
function addFlat(x0, z0, x1, z1, f = 28) { FLAT.push({ x0, z0, x1, z1, f, w: 0 }); const r = FLAT[FLAT.length - 1]; r.w = warpRaw((x0 + x1) / 2, (z0 + z1) / 2); }

/* ---------- geometry accumulator ---------- */
class Acc {
  constructor() { this.p = []; this.n = []; this.u = []; this.i = []; this.v = 0; }
  quad(a, b, c, d, n, uv) { if (!n[0] && !n[1] && !n[2]) n = [0, 1, 0]; this.p.push(...a, ...b, ...c, ...d); for (let k = 0; k < 4; k++) this.n.push(...n); this.u.push(...uv); const v = this.v; this.i.push(v, v + 1, v + 2, v, v + 2, v + 3); this.v += 4; }
  tri(a, b, c, n, uv) { this.p.push(...a, ...b, ...c); for (let k = 0; k < 3; k++) this.n.push(...n); this.u.push(...uv); const v = this.v; this.i.push(v, v + 1, v + 2); this.v += 3; }
  box(x0, y0, z0, x1, y1, z1, s = 1, skipBottom = true) {
    const U = (a, b) => [a / s, b / s];
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], [...U(x0, y0), ...U(x1, y0), ...U(x1, y1), ...U(x0, y1)]);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], [...U(x1, y0), ...U(x0, y0), ...U(x0, y1), ...U(x1, y1)]);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], [...U(z1, y0), ...U(z0, y0), ...U(z0, y1), ...U(z1, y1)]);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], [...U(z0, y0), ...U(z1, y0), ...U(z1, y1), ...U(z0, y1)]);
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], [...U(x0, z1), ...U(x1, z1), ...U(x1, z0), ...U(x0, z0)]);
    if (!skipBottom) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], [...U(x0, z0), ...U(x1, z0), ...U(x1, z1), ...U(x0, z1)]);
  }
  geo() { if (!this.v) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setIndex(this.i); g.computeBoundingSphere(); return g; }
}

/* ---------- collision ---------- */
export const B = []; const GS = 16, GRID = new Map(), EMPTY = [];
export function addB(o) { o.h ??= 3; o.y0 ??= 0; B.push(o); const i0 = Math.floor((o.x0 - 1) / GS), i1 = Math.floor((o.x1 + 1) / GS), j0 = Math.floor((o.z0 - 1) / GS), j1 = Math.floor((o.z1 + 1) / GS); for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = i + j * 1000; let c = GRID.get(k); if (!c) GRID.set(k, c = []); c.push(o); } return o; }
export const near = (x, z) => GRID.get(Math.floor(x / GS) + Math.floor(z / GS) * 1000) || EMPTY;
export const bridges = [];
export function inRiver(x, z) { if (x < -50 || x > 2050) return false; const rd = Math.abs(z - riverZ(x)); if (rd > RW + .8) return false; for (const b of bridges) if (x > b[0] + .6 && x < b[1] - .6) return false; return true; }

/* ---------- street lines ---------- */
function makeLines(axis) {
  const PB = 98, L = [{ c: C - PB / 2 - 5, w: 10 }, { c: C + PB / 2 + 5, w: 10 }];
  for (const dir of [-1, 1]) { let p = dir < 0 ? L[0].c - 5 : L[L.length - 1].c + 5, i = 1;
    while (true) { const dc = Math.abs(p - C);
      // compact colonial blocks near the centre, looser towards the edge; a few blocks keep room for the big buildings
      let blk = dc < 420 ? rr(54, 72) : dc < 700 ? rr(60, 86) : rr(78, 118);
      if (axis === 'x' && dir > 0 && i === 6) blk = 96; // universidad
      if (axis === 'z' && dir < 0 && i === 1) blk = 92; // catedral
      const w = i % 4 === 0 ? 14 : dc < 420 ? (R() < .3 ? 6.5 : 8) : 10, c = p + dir * (blk + w / 2); if (c < 30 || c > 1970) break; if (dir < 0) L.unshift({ c, w }); else L.push({ c, w }); p = c + dir * w / 2; i++; } }
  return L;
}
export let XL, ZL, blocks = [], plazaB;
export const SHOPS = [], holes = [];
export const fronts = [], bodegas = [], lamps = [], pools = [], tanks = [], trees = [], shrubs = [], fires = [], parked = [], benches = [], spots = {}, glints = [];
export const zoneOf = (x, z) => { const d = Math.max(Math.abs(x - C), Math.abs(z - C)); return d < 330 ? 0 : d < 640 ? 1 : 2; };
// the colonial core around the Plaza de Armas (≈3 blocks each way), built after the streets around the real plaza in Cusco
export const inCore = (x, z) => Math.max(Math.abs(x - C), Math.abs(z - C)) < 250;
const hR = (x, z, k = 0) => { const h = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453; return h - Math.floor(h); }; // positional hash: keeps the city's own random sequence untouched
export function onBlock(x, z) { // sidewalk/block test
  return !!blockAt(x, z);
}
export function blockAt(x, z) {
  let i = -1; for (let k = 0; k < XL.length - 1; k++) if (x > XL[k].c + XL[k].w / 2 && x < XL[k + 1].c - XL[k + 1].w / 2) { i = k; break; }
  if (i < 0) return null; let j = -1; for (let k = 0; k < ZL.length - 1; k++) if (z > ZL[k].c + ZL[k].w / 2 && z < ZL[k + 1].c - ZL[k + 1].w / 2) { j = k; break; }
  if (j < 0) return null; return blocks[j * (XL.length - 1) + i];
}

/* ---------- materials ---------- */
export const M = {};
function mats(renderer) {
  const an = renderer.capabilities.getMaxAnisotropy();
  const atlas = X.buildAtlas(); M.atlasInfo = atlas;
  const at = X.mkTex(atlas.a, { aniso: an }), ae = X.mkTex(atlas.e, { aniso: an }), an2 = X.mkTex(X.normalMap(atlas.a, 2.2, false), { srgb: false, aniso: an });
  M.wall = new THREE.MeshStandardMaterial({ map: at, emissiveMap: ae, emissive: 0xffffff, emissiveIntensity: .85, normalMap: an2, roughness: .92, side: THREE.DoubleSide });
  const T = (c, o = {}) => { const t = X.mkTex(c, { rep: true, aniso: an, ...o }); return t; };
  const std = (c, o = {}) => { const m = new THREE.MeshStandardMaterial({ map: T(c), roughness: o.r ?? .9, metalness: o.m ?? 0, side: THREE.DoubleSide }); if (o.nm) { m.normalMap = T(X.normalMap(c, o.nm), { srgb: false }); } if (o.color) m.color.set(o.color); return m; };
  M.tile = std((X.roofTiles(), X.pTiles()), { nm: 1.2, r: .8 }); M.cal = std((X.calamina(), X.pCalamina()), { nm: .8, r: .6, m: .1 }); M.flat = std(X.concrete('#7d7a73'), { nm: 1.5 });
  M.bal = std(X.balcon(), { nm: 1.5, r: .8 }); M.wood = std((X.wood('#4a2e1a'), X.pWood('#5a3a24')), { nm: .6 });
  M.rebar = new THREE.MeshStandardMaterial({ color: 0x6a3a22, roughness: .7, metalness: .5 });
  const cob = (X.cobble(), X.pCobble()), asp = X.asphalt(), ver = (X.vereda(), X.pFlags()); // old generators still run: they advance the shared random sequence the street grid depends on
  M.cob = std(cob, { nm: 1.4, r: .6 }); M.asp = std(asp, { nm: 1.2, r: .5 }); M.ver = std(ver, { nm: .6, r: .8 }); M.laja = std(X.laja(), { nm: 2, r: .5 });
  M.dirt = std((X.dirt(), X.pDirt()), { nm: .8, r: .95 }); M.grass = std((X.grass(), X.pGrass()), { nm: .6, r: .95 }); M.stone = std((X.stoneBlocks(), X.pAshlar()), { nm: 1, r: .85 });
  M.conc = std(X.concrete('#9a958b'), { nm: 1.2 }); M.white = std(X.concrete('#d8d2c4'), { nm: 1 });
  // Cusco centre: painted Inca andesite base, flagstone + river-cobble streets, open balconies with turned balusters
  M.inca = std(X.incaWall(), { nm: 1.6, r: .92 }); { const t = X.mkTex(X.wallAds(), { aniso: an }); M.ads = new THREE.MeshStandardMaterial({ map: t, roughness: .95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }); } M.lawn = std(X.lawn(), { nm: .8, r: .95 }); M.lawn.polygonOffset = true; M.lawn.polygonOffsetFactor = -2; M.lawn.polygonOffsetUnits = -4; /* patios lie 2 cm over the slab: keep them on top at any distance */ M.cus = std(X.cuscoStreet(), { nm: 1.2, r: .75 });
  { const src = X.balusters(), c = X.cv(256, 384), g = c.getContext('2d'); // one atlas, three paints (green, blue, wood): a single material for every balcony rail
    ['#3f7f5a', '#3a5cb4', '#8f5430'].forEach((col, k) => { const t = X.cv(256, 128), tg = t.getContext('2d'); tg.drawImage(src, 0, 0); tg.globalCompositeOperation = 'multiply'; tg.fillStyle = col; tg.fillRect(0, 0, 256, 128); tg.globalCompositeOperation = 'destination-in'; tg.drawImage(src, 0, 0); g.drawImage(t, 0, k * 128); });
    const bt = T(c); M.rail = new THREE.MeshStandardMaterial({ map: bt, alphaTest: .5, roughness: .75, side: THREE.DoubleSide }); }
  M.water = new THREE.MeshStandardMaterial({ color: 0x0b1620, roughness: .08, metalness: .6 });
  M.terrain = new THREE.MeshStandardMaterial({ map: T((X.grass(), X.pGrass())), vertexColors: true, roughness: .95 });
  M.dark = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: .6, metalness: .3 });
  M.lampHead = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xffc070, emissiveIntensity: 3 });
  M.tank = new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: .5 });
  // open shops: warm lit interiors (the light is baked into a mild emissive so they read as lit by day and night)
  M.shopIn = new THREE.MeshStandardMaterial({ color: 0xe9dcc0, emissive: 0xffe2b0, emissiveIntensity: .32, roughness: .9, side: THREE.DoubleSide });
  { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#e8e0d0' : '#a8322a'; g.fillRect(i * 32, j * 32, 32, 32); } g.strokeStyle = 'rgba(0,0,0,.25)'; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, 128); g.moveTo(0, i * 32); g.lineTo(128, i * 32); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = an;
    M.shopFloor = new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .12, roughness: .35, side: THREE.DoubleSide }); }
  M.shopCeil = new THREE.MeshStandardMaterial({ color: 0xd8d2c4, emissive: 0xfff0d0, emissiveIntensity: .25, roughness: .95, side: THREE.DoubleSide });
}

/* ---------- build ---------- */
export function buildCity(scene, renderer) {
  X.reseed(9001);
  mats(renderer); for (const k in M) if (M[k] && M[k].isMeshStandardMaterial) toon(M[k]);
  for (const k of ['cal', 'inca', 'ads']) { M[k].defines.CRISP = ''; M[k].needsUpdate = true; } // their pattern is the point (corrugations, stone joints): skip the painted flattening
  XL = makeLines('x'); ZL = makeLines('z');
  const { AW, AH } = M.atlasInfo, Tt = X.T;
  const tileUV = (col, row) => { const u0 = (col * Tt + 3) / AW, u1 = ((col + 1) * Tt - 3) / AW, vt = 1 - (row * Tt + 3) / AH, vb = 1 - ((row + 1) * Tt - 3) / AH; return [u0, vb, u1, vb, u1, vt, u0, vt]; };
  const CH = 125, NC = 16, chunks = [];
  const ch = (x, z) => { const i = Math.max(0, Math.min(NC - 1, Math.floor(x / CH))), j = Math.max(0, Math.min(NC - 1, Math.floor(z / CH))), k = j * NC + i; return chunks[k] ??= {}; };
  const acc = (x, z, name) => { const c = ch(x, z); return c[name] ??= new Acc(); };

  // blocks
  for (let j = 0; j < ZL.length - 1; j++) for (let i = 0; i < XL.length - 1; i++) {
    const b = { i, j, x0: XL[i].c + XL[i].w / 2, x1: XL[i + 1].c - XL[i + 1].w / 2, z0: ZL[j].c + ZL[j].w / 2, z1: ZL[j + 1].c - ZL[j + 1].w / 2 };
    b.cx = (b.x0 + b.x1) / 2; b.cz = (b.z0 + b.z1) / 2; b.zone = zoneOf(b.cx, b.cz); blocks.push(b);
    if (b.x0 < C && b.x1 > C && b.z0 < C && b.z1 > C) plazaB = b;
  }
  const blk = (di, dj) => blocks[(plazaB.j + dj) * (XL.length - 1) + plazaB.i + di];
  const special = new Map();
  special.set(plazaB, 'plaza'); special.set(blk(0, -1), 'cathedral'); special.set(blk(1, 0), 'portalW'); special.set(blk(-1, 0), 'portalE'); special.set(blk(0, 1), 'portalN');
  special.set(blk(-3, 1), 'mercado'); special.set(blk(6, 0), 'uni'); special.set(blk(-6, 3), 'casa');
  // parish churches on their own little plazas, scattered through the barrios
  spots.iglesias = [];
  { const names = ['San Sebastián', 'San Blas', 'Santa Ana', 'La Merced', 'San Pedro', 'Santo Domingo', 'Belén'];
    const cand = blocks.filter(b => !special.has(b) && b.zone < 2 && Math.hypot(b.cx - C, b.cz - C) > 160 && Math.abs(b.cz - riverZ(b.cx)) > 90 && hgt(b.cx, b.cz) < .3 && lagE(b.cx, b.cz) > 1.3 && (b.x1 - b.x0) > 50 && (b.z1 - b.z0) > 50);
    for (let k = 0; k < 400 && spots.iglesias.length < names.length; k++) { const b = pk(cand); if (special.has(b) || spots.iglesias.some(q => Math.hypot(q.b.cx - b.cx, q.b.cz - b.cz) < 260)) continue; special.set(b, 'iglesia'); spots.iglesias.push({ b, name: names[spots.iglesias.length] }); } }

  const flatAt = (x, z) => hgt(x, z) < .35;
  const riverNear = (x0, z0, x1, z1, m) => { for (let x = x0; x <= x1; x += 4) { const rz = riverZ(x); if (rz + RW + m > z0 && rz - RW - m < z1) return true; } return false; };

  /* --- closed street segments: some blocks fuse into long irregular manzanas --- */
  const closed = new Set(), fuseLots = [];
  { const bIdx = (i, j) => (i < 0 || j < 0 || i >= XL.length - 1 || j >= ZL.length - 1) ? null : blocks[j * (XL.length - 1) + i];
    const avoid = new Set(); for (const [di, dj] of [[0, -2], [2, 0], [-2, -1], [1, 2], [-3, 0], [3, -2]]) { const bb = blk(di, dj); if (bb) avoid.add('v' + bb.i + '_' + bb.j); }
    const ok = b => b && !special.has(b) && hgt(b.cx, b.cz) < .3 && lagE(b.cx, b.cz) > 1.5 && !riverNear(b.x0, b.z0, b.x1, b.z1, 6);
    for (let i = 1; i < XL.length - 1; i++) for (let k = 0; k < ZL.length - 1; k++) { const a = bIdx(i - 1, k), b = bIdx(i, k); if (!ok(a) || !ok(b) || avoid.has('v' + i + '_' + k) || Math.abs(XL[i].c - C) < 60) continue; if (R() < (a.zone === 0 ? .05 : .13)) closed.add('v' + i + '_' + k); }
    for (let j = 1; j < ZL.length - 1; j++) for (let k = 0; k < XL.length - 1; k++) { const a = bIdx(k, j - 1), b = bIdx(k, j); if (!ok(a) || !ok(b) || Math.abs(ZL[j].c - C) < 60) continue; if (closed.has('v' + k + '_' + (j - 1)) || closed.has('v' + (k + 1) + '_' + (j - 1)) || closed.has('v' + k + '_' + j) || closed.has('v' + (k + 1) + '_' + j)) continue; if (R() < (a.zone === 0 ? .04 : .1)) closed.add('h' + j + '_' + k); }
    for (const key of closed) { const vert = key[0] === 'v', [n, k] = key.slice(1).split('_').map(Number), L = (vert ? XL : ZL)[n], Os = vert ? ZL : XL, a0 = Os[k].c + Os[k].w / 2, a1 = Os[k + 1].c - Os[k + 1].w / 2, m = 1.8, zone = zoneOf(vert ? L.c : (a0 + a1) / 2, vert ? (a0 + a1) / 2 : L.c);
      const c0 = L.c - L.w / 2 - m, c1 = L.c + L.w / 2 + m; let p = a0 + m;
      while (p < a1 - m - 5) { let lw = rr(8, 15); if (a1 - m - (p + lw) < 6) lw = a1 - m - p; const q = Math.min(a1 - m, p + lw), first = p === a0 + m, last = q >= a1 - m - .01;
        fuseLots.push(vert ? { x0: c0, z0: p, x1: c1, z1: q, f: first ? 'n' : last ? 's' : 'e', zone, sp: null } : { x0: p, z0: c0, x1: q, z1: c1, f: first ? 'w' : last ? 'e' : 'n', zone, sp: null }); p = q; }
      const acS = acc(vert ? L.c : (a0 + a1) / 2, vert ? (a0 + a1) / 2 : L.c, 'ver'); if (vert) acS.box(L.c - L.w / 2, 0, a0, L.c + L.w / 2, .15, a1, 3); else acS.box(a0, 0, L.c - L.w / 2, a1, .15, L.c + L.w / 2, 3); }
    spots.closed = closed; }

  /* --- roads --- */
  const roadMat = (x, z) => { const d = Math.max(Math.abs(x - C), Math.abs(z - C)); return d < 420 ? 'cob' : d < 760 ? 'asp' : 'dirtR'; };
  const roadQuad = (x0, z0, x1, z1, y, kind, vert) => { const a = acc((x0 + x1) / 2, (z0 + z1) / 2, kind), s = kind === 'cob' ? 2.6 : kind === 'asp' ? 6 : 6;
    if (kind === 'cus') { const w = vert ? x1 - x0 : z1 - z0, L = w * 1.1; if (vert) a.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0], [0, z1 / L, 1, z1 / L, 1, z0 / L, 0, z0 / L]); else a.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0], [1, x0 / L, 1, x1 / L, 0, x1 / L, 0, x0 / L]); return; }
    a.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0], [x0 / s, z1 / s, x1 / s, z1 / s, x1 / s, z0 / s, x0 / s, z0 / s]); };
  for (const [Ls, Os, vert] of [[XL, ZL, true], [ZL, XL, false]]) for (const L of Ls) {
    for (let k = 0; k < Os.length - 1; k++) {
      if (closed.has((vert ? 'v' : 'h') + Ls.indexOf(L) + '_' + k)) continue;
      const a = Os[k].c - Os[k].w / 2, b = Os[k + 1].c + Os[k + 1].w / 2, mid = (a + b) / 2;
      const [x, z] = vert ? [L.c, mid] : [mid, L.c];
      if (!flatAt(x, z) || !flatAt(vert ? L.c : a, vert ? a : L.c) || !flatAt(vert ? L.c : b, vert ? b : L.c)) continue;
      if (!vert && riverNear(a, L.c - L.w / 2, b, L.c + L.w / 2, 1)) continue;
      const ring = Math.abs(L.c - C) < 60, kind = !ring && L.w < 12 && inCore(x, z) ? 'cus' : roadMat(x, z);
      if (vert) roadQuad(L.c - L.w / 2, a, L.c + L.w / 2, b, .02, kind, true); else roadQuad(a, L.c - L.w / 2, b, L.c + L.w / 2, .03, kind, false);
      // lamps
      for (let s = vert ? a : a; s < b; s += 31) {
        const side = ((s / 31 | 0) % 2) ? 1 : -1, off = L.w / 2 - .5;
        const [lx, lz] = vert ? [L.c + side * off, s + 15] : [s + 15, L.c + side * off];
        if (!flatAt(lx, lz) || inRiverBand(lx, lz, 3)) continue;
        const z0n = zoneOf(lx, lz);
        lamps.push({ x: lx, z: lz, y: z0n === 0 ? 3.7 : 6.6, type: z0n === 0 ? 0 : 1, c: z0n === 2 ? 0xffa850 : 0xffc78a });
      }
    }
  }
  function fusedAt(x, z) { for (const L of fuseLots) if (x > L.x0 - 1 && x < L.x1 + 1 && z > L.z0 - 1 && z < L.z1 + 1) return true; return false; }
  function inRiverBand(x, z, m) { const rd = Math.abs(z - riverZ(x)); return rd < RW + m; }

  /* --- blocks: sidewalks + lots --- */
  const lots = []; let nAds = 0;
  for (const b of blocks) {
    const sp = special.get(b);
    const okBlock = lagE(b.cx, b.cz) > 1.5 && Math.hypot(b.cx - CAVE.x, b.cz - CAVE.z) > 60 && flatAt(b.x0, b.z0) && flatAt(b.x1, b.z1) && flatAt(b.x0, b.z1) && flatAt(b.x1, b.z0) && flatAt(b.cx, b.cz);
    if (!okBlock) { if (hgt(b.cx, b.cz) < 4) { for (let k = 0; k < 6; k++) { const x = rr(b.x0, b.x1), z = rr(b.z0, b.z1); if (lagE(x, z) > 1.15 && Math.hypot(x - CAVE.x, z - CAVE.z) > 30) trees.push({ x, z, s: rr(.9, 1.4), k: 0 }); } } continue; }
    const rv = riverNear(b.x0, b.z0, b.x1, b.z1, 4);
    // sidewalk slab
    if (!rv || true) {
      const a = acc(b.cx, b.cz, 'ver');
      if (!rv) a.box(b.x0, 0, b.z0, b.x1, .15, b.z1, 3);
      else { // split around river
        for (let x = b.x0; x < b.x1; x += 4) { const x2 = Math.min(b.x1, x + 4), rz = riverZ(x + 2); if (rz - RW - 2 > b.z0) a.box(x, 0, b.z0, x2, .15, Math.min(b.z1, rz - RW - 2), 3); if (rz + RW + 2 < b.z1) a.box(x, 0, Math.max(b.z0, rz + RW + 2), x2, .15, b.z1, 3); }
      }
    }
    if (sp === 'plaza') { buildPlaza(b); continue; }
    if (sp === 'cathedral') { buildCathedral(b); continue; }
    if (sp === 'mercado') { buildMercado(b); continue; }
    if (sp === 'uni') { buildUni(b); continue; }
    if (sp === 'iglesia') { buildIglesia(b); continue; }
    fillLots(b, sp, rv);
  }
  function fillLots(b, sp, rv) {
    const z = b.zone, w = b.x1 - b.x0, d = b.z1 - b.z0, m = 1.8;
    const dN = Math.min(rr(11, 18), d / 2 - 2), dS = Math.min(rr(11, 18), d / 2 - 2), dW = Math.min(rr(11, 17), w / 2 - 2), dE = Math.min(rr(11, 17), w / 2 - 2);
    const casaLot = sp === 'casa';
    { // the inner patio of the manzana: a painted lawn (and often a molle) instead of bare slab, as seen from the hills and rooftops
      const px0 = b.x0 + m + dW + .3, px1 = b.x1 - m - dE - .3, pz0 = b.z0 + m + dN + .3, pz1 = b.z1 - m - dS - .3;
      if (z <= 1 && !casaLot && px1 - px0 > 6 && pz1 - pz0 > 6) { const L = acc((px0 + px1) / 2, (pz0 + pz1) / 2, 'lawn'), s = 4; L.quad([px0, .17, pz1], [px1, .17, pz1], [px1, .17, pz0], [px0, .17, pz0], [0, 1, 0], [px0 / s, pz1 / s, px1 / s, pz1 / s, px1 / s, pz0 / s, px0 / s, pz0 / s]);
        const h = hR(px0, pz0, 11); if (h < .6) { const tx = px0 + (px1 - px0) * (.3 + .4 * hR(px0, pz0, 12)), tz = pz0 + (pz1 - pz0) * (.3 + .4 * hR(px0, pz0, 13)); trees.push({ x: tx, z: tz, s: .6 + .3 * h, k: h < .45 ? 1 : 0 }); addB({ x0: tx - .3, z0: tz - .3, x1: tx + .3, z1: tz + .3, h: 3 }); } } }
    const split = (a0, a1, cb) => { let a = a0; while (a < a1 - 5) { let lw = z === 0 ? rr(10, 17) : rr(7, 14); if (a1 - (a + lw) < 6) lw = a1 - a; cb(a, Math.min(a1, a + lw)); a += lw; } };
    // facades don't sit on one ruler-straight line: small setbacks, the odd gap (pasaje / callejón)
    const jit = () => z === 0 ? (R() < .25 ? rr(0, .7) : 0) : (R() < .45 ? rr(0, 1.8) : 0);
    const push = L => { if (z > 0 && !casaLot && R() < .07) return; lots.push(L); };
    split(b.x0 + m, b.x1 - m, (a, c) => { push({ x0: a, z0: b.z0 + m + jit(), x1: c, z1: b.z0 + m + dN, f: 'n', zone: z, sp, bx0: b.x0 + m, bx1: b.x1 - m }); push({ x0: a, z0: b.z1 - m - dS, x1: c, z1: b.z1 - m - jit(), f: 's', zone: z, sp, bx0: b.x0 + m, bx1: b.x1 - m }); });
    split(b.z0 + m + dN, b.z1 - m - dS, (a, c) => { push({ x0: b.x0 + m + jit(), z0: a, x1: b.x0 + m + dW, z1: c, f: 'w', zone: z, sp }); push({ x0: b.x1 - m - dE, z0: a, x1: b.x1 - m - jit(), z1: c, f: 'e', zone: z, sp }); });
    if (casaLot) { spots.casaBlock = b; }
  }
  // casa: reserve
  lots.push(...fuseLots);
  const cb = blk(-6, 3); const CASA = { x0: cb.cx - 10, z0: cb.z0 + 1.8, x1: cb.cx + 10, z1: cb.z0 + 1.8 + 17 }; spots.casa = CASA;
  for (const L of lots) {
    if (L.sp === 'casa' && L.x1 > CASA.x0 - 1 && L.x0 < CASA.x1 + 1 && L.z0 < CASA.z1 + 1) continue;
    if (riverNear(L.x0, L.z0, L.x1, L.z1, 3)) continue;
    if (!flatAt((L.x0 + L.x1) / 2, (L.z0 + L.z1) / 2)) continue;
    building(L);
  }
  buildCasa(CASA);

  function brickRow(r) { return X.ROWS[r].st === 'brk' || X.ROWS[r].st === 'brkp'; }
  function pickRow(zone) { if (zone === 0) return ri(0, 4); if (zone === 1) return R() < .5 ? ri(0, 4) : ri(5, 7); return R() < .6 ? ri(8, 10) : ri(5, 7); }
  function building(L) {
    const zone = L.zone, portal = (L.sp === 'portalW' && L.f === 'w') || (L.sp === 'portalE' && L.f === 'e') || (L.sp === 'portalN' && L.f === 'n');
    let row = portal ? ri(0, 4) : pickRow(zone); const mx = (L.x0 + L.x1) / 2, mz = (L.z0 + L.z1) / 2, core = inCore(mx, mz);
    if (core && !brickRow(row)) { const h = hR(mx, mz, 3); row = h < .62 ? 0 : h < .8 ? 1 : row; } // the centre is mostly whitewash with a grey-blue or ochre zócalo
    const st = X.ROWS[row].st, brick = st === 'brk' || st === 'brkp';
    // Inca andesite base course under the casona (about half the fronts in the core), as on Triunfo, Hatunrumiyoc and Loreto
    L.inca = core && !brick && !portal && L.sp !== 'casa' && hR(mx, mz, 5) < .66 ? 1 + hR(mx, mz, 6) * .28 : 0;
    L.balc = hR(mx, mz, 7); L.core = core;
    if (zone === 2 && !brick && R() < .12) { // empty lot with fence wall
      const a = acc(L.x0, L.z0, 'wall'); const h = 2.4; facade(a, L, L.f, h, h, 1, row, 'fence'); addB({ x0: L.x0, z0: L.z0, x1: L.x1, z1: L.z1, h }); return;
    }
    const floors = brick ? ri(2, 4) : zone === 0 || portal ? 2 : R() < .55 ? 1 : 2;
    const fh0 = brick ? 3 : st === 'col' ? 3.9 : 3.3, fh1 = brick ? 2.9 : st === 'col' ? 3.4 : 3;
    const H = fh0 + (floors - 1) * fh1;
    const a = acc(L.x0, L.z0, 'wall');
    for (const f of ['n', 's', 'e', 'w']) facade(a, L, f, fh0, fh1, floors, row, f === L.f ? (portal ? 'portal' : 'front') : 'side');
    { const e = L.inca ? .1 : 0; addB({ x0: L.x0 - (L.f === 'w' ? e : 0), z0: L.z0 - (L.f === 'n' ? e : 0), x1: L.x1 + (L.f === 'e' ? e : 0), z1: L.z1 + (L.f === 's' ? e : 0), h: H, bld: 1 }); }
    { const F = faceDef(L, L.f); fronts.push({ A: F.A, B: F.B, nx: F.N[0], nz: F.N[2], zone, H, brick, fh0, portal, sp: L.sp }); }
    if (!portal && L.zone < 2 && L.sp !== 'casa' && R() < .11 && L.x1 - L.x0 > 6 && L.z1 - L.z0 > 6) { const F = faceDef(L, L.f); bodegas.push({ x: (F.A[0] + F.B[0]) / 2, z: (F.A[1] + F.B[1]) / 2, nx: F.N[0], nz: F.N[2], k: bodegas.length }); }
    // roof
    if (brick) { flatRoof(L, H); }
    else if (st === 'ado' && R() < .3) calRoof(L, H);
    else gableRoof(L, H);
    if (portal) portalCols(L, fh0);
    // painted wall ad on the blank side wall of a corner house in the barrios (merged per chunk: one material for all)
    if (L.bx0 !== undefined && !core && zone >= 1 && !brick && H >= 3 && nAds < 40 && hR(mx, mz, 17) < .35) { const side = Math.abs(L.x0 - L.bx0) < .05 ? 'w' : Math.abs(L.x1 - L.bx1) < .05 ? 'e' : null;
      if (side) { const F = faceDef(L, side), len = Math.hypot(F.B[0] - F.A[0], F.B[1] - F.A[1]), w = Math.min(len * .8, 6.2), h = w * 192 / 512, y0 = Math.min(1.1, H - h - .3), k = Math.floor(hR(mx, mz, 18) * 3);
        if (y0 > .5) { const t0 = (len - w) / 2 / len, t1 = 1 - t0, P = t => [F.A[0] + (F.B[0] - F.A[0]) * t + F.N[0] * .04, F.A[1] + (F.B[1] - F.A[1]) * t + F.N[2] * .04], p0 = P(t0), p1 = P(t1), v0 = 1 - (k + 1) / 3, v1 = 1 - k / 3;
          acc(mx, mz, 'ads').quad([p0[0], y0, p0[1]], [p1[0], y0, p1[1]], [p1[0], y0 + h, p1[1]], [p0[0], y0 + h, p0[1]], F.N, [0, v0, 1, v0, 1, v1, 0, v1]); nAds++; } } }
  }
  function faceDef(L, f) { const { x0, z0, x1, z1 } = L; return { n: { A: [x1, z0], B: [x0, z0], N: [0, 0, -1] }, s: { A: [x0, z1], B: [x1, z1], N: [0, 0, 1] }, e: { A: [x1, z1], B: [x1, z0], N: [1, 0, 0] }, w: { A: [x0, z0], B: [x0, z1], N: [-1, 0, 0] } }[f]; }
  function facade(a, L, f, fh0, fh1, floors, row, kind) {
    const F = faceDef(L, f), len = Math.hypot(F.B[0] - F.A[0], F.B[1] - F.A[1]), bays = Math.max(1, Math.round(len / 2.7)), st = X.ROWS[row].st, brick = st === 'brk' || st === 'brkp';
    let off = [0, 0]; if (kind === 'portal') off = [-F.N[0] * 3.6, -F.N[2] * 3.6];
    const doorBay = ri(0, bays - 1); let y = 0;
    for (let fl = 0; fl < floors; fl++) {
      const h = fl === 0 ? fh0 : fh1, ground = fl === 0;
      for (let i = 0; i < bays; i++) {
        let col;
        if (kind === 'fence') col = R() < .3 ? 9 : 5;
        else if (kind === 'side') col = ground ? 5 : (R() < .15 ? 6 : 8);
        else if (ground) { if (i === doorBay) col = 2; else { const r = R(); col = (brick || L.zone > 0) ? (r < .3 ? 3 : r < .5 ? 4 : r < .65 ? 1 : r < .85 ? 0 : 9) : (kind === 'portal' ? (r < .5 ? 4 : r < .8 ? 3 : 1) : (r < .3 ? 1 : r < .7 ? 0 : r < .85 ? 9 : 5)); } }
        else { const r = R(); col = brick && fl === floors - 1 && R() < .35 ? 8 : r < .38 ? 7 : r < .9 ? 6 : 8; }
        const t0 = i / bays, t1 = (i + 1) / bays, o = ground ? off : [0, 0];
        const ax = F.A[0] + (F.B[0] - F.A[0]) * t0 + o[0], az = F.A[1] + (F.B[1] - F.A[1]) * t0 + o[1], bx = F.A[0] + (F.B[0] - F.A[0]) * t1 + o[0], bz = F.A[1] + (F.B[1] - F.A[1]) * t1 + o[1];
        const deep = Math.abs(F.N[0]) > .5 ? L.x1 - L.x0 : L.z1 - L.z0;
        if (ground && col === 4 && (kind === 'front' || kind === 'portal')) { if (deep > 5.2 && L.zone < 2 && R() < .42) { openShop(a, ax, az, bx, bz, y, h, F.N, tileUV(col, row), L); continue; } col = 3; }
        a.quad([ax, y, az], [bx, y, bz], [bx, y + h, bz], [ax, y + h, az], F.N, tileUV(col, row));
        if (ground && kind === 'front' && L.inca && col !== 2) incaBase(ax, az, bx, bz, F.N, L.inca);
        if (kind !== 'side' && kind !== 'fence' && (col === 1 || col === 4 || col === 7)) { const mx = (ax + bx) / 2 + F.N[0] * 1.6, mz = (az + bz) / 2 + F.N[2] * 1.6; pools.push({ x: mx, z: mz, r: col === 4 ? 4.2 : 2.6, c: X.ROWS[row].st.startsWith('brk') && col === 7 ? 0x9ab4ff : 0xffb060, a: col === 4 ? .5 : .28 }); }
        if (!ground && (kind === 'front' || kind === 'portal') && st === 'col' && (col === 6 || col === 7) && R() < .55 && kind !== 'portal') { if (L.core && hR(ax, az, 9) < .7) openBalcony(ax, az, bx, bz, F.N, y, L.balc < .45 ? 0 : L.balc < .8 ? 1 : 2, .08, .7); else balcony(ax, az, bx, bz, F.N, y); }
      }
      if (kind === 'portal' && fl === 1) openBalcony(F.A[0], F.A[1], F.B[0], F.B[1], F.N, y, 2, .01, .95); // the long wooden balcony that runs over the portales
      y += h;
    }
    if (kind === 'portal') { // upper slab over arcade
      const N = F.N, A = F.A, Bp = F.B, s = M.conc; const p = (x, z, yy) => [x, yy, z];
      a.quad(p(A[0] - N[0] * 3.6, A[1] - N[2] * 3.6, fh0), p(Bp[0] - N[0] * 3.6, Bp[1] - N[2] * 3.6, fh0), p(Bp[0], Bp[1], fh0), p(A[0], A[1], fh0), [0, -1, 0], tileUV(5, row));
    }
  }
  // a real, walk-in shop: the painted storefront keeps its sign band and side pillars; the opening leads into a lit room
  function openShop(a, ax, az, bx, bz, y, h, N, uv, L) {
    const sub = (s0, s1, t0, t1) => { const u0 = uv[0], u1 = uv[2], vb = uv[1], vt = uv[5], U = s => u0 + (u1 - u0) * s, V = t => vb + (vt - vb) * t; return [U(s0), V(t0), U(s1), V(t0), U(s1), V(t1), U(s0), V(t1)]; };
    const P = (s, yy) => [ax + (bx - ax) * s, yy, az + (bz - az) * s], oh = h * .7, s0 = .08, s1 = .92;
    a.quad(P(0, y + oh), P(1, y + oh), P(1, y + h), P(0, y + h), N, sub(0, 1, .7, 1));
    a.quad(P(0, y), P(s0, y), P(s0, y + oh), P(0, y + oh), N, sub(0, s0, 0, .7));
    a.quad(P(s1, y), P(1, y), P(1, y + oh), P(s1, y + oh), N, sub(s1, 1, 0, .7));
    const D = 3.4, nx = -N[0], nz = -N[2], q = (s, d, yy) => { const p = P(s, yy); return [p[0] + nx * d, yy, p[2] + nz * d]; };
    const w = Math.hypot(bx - ax, bz - az) * (s1 - s0), fy = y + .02, cy = y + oh;
    const ac = acc(ax, az, 'shopIn'), af = acc(ax, az, 'shopFloor'), ae = acc(ax, az, 'shopCeil');
    af.quad(q(s0, 0, fy), q(s1, 0, fy), q(s1, D, fy), q(s0, D, fy), [0, 1, 0], [0, 0, w / 1.2, 0, w / 1.2, D / 1.2, 0, D / 1.2]);
    ae.quad(q(s0, D, cy), q(s1, D, cy), q(s1, 0, cy), q(s0, 0, cy), [0, -1, 0], [0, 0, 1, 0, 1, 1, 0, 1]);
    ac.quad(q(s1, D, y), q(s0, D, y), q(s0, D, cy), q(s1, D, cy), [-nx, 0, -nz], [0, 0, 1, 0, 1, 1, 0, 1]);
    const ux = (bx - ax) / (Math.hypot(bx - ax, bz - az) || 1), uz = (bz - az) / (Math.hypot(bx - ax, bz - az) || 1);
    ac.quad(q(s0, D, y), q(s0, 0, y), q(s0, 0, cy), q(s0, D, cy), [ux, 0, uz], [0, 0, 1, 0, 1, 1, 0, 1]);
    ac.quad(q(s1, 0, y), q(s1, D, y), q(s1, D, cy), q(s1, 0, cy), [-ux, 0, -uz], [0, 0, 1, 0, 1, 1, 0, 1]);
    const c0 = q(s0, 0, y), c1 = q(s1, D, y);
    SHOPS.push({ x: (c0[0] + c1[0]) / 2, z: (c0[2] + c1[2]) / 2, ox: (P(.5, 0)[0]), oz: (P(.5, 0)[2]), nx, nz, ux, uz, w, D, oh, y, k: SHOPS.length });
    // collision: the lot box is skipped inside the hole (and just in front of it); thin inner walls keep you in the room
    const xs = [c0[0], c1[0], c0[0] - nx * .7], zs = [c0[2], c1[2], c0[2] - nz * .7];
    holes.push({ x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs), h: oh, ix0: Math.min(c0[0], c1[0]), ix1: Math.max(c0[0], c1[0]), iz0: Math.min(c0[2], c1[2]), iz1: Math.max(c0[2], c1[2]) });
    const wall = (p0, p1, t = .12) => addB({ x0: Math.min(p0[0], p1[0]) - t, x1: Math.max(p0[0], p1[0]) + t, z0: Math.min(p0[2], p1[2]) - t, z1: Math.max(p0[2], p1[2]) + t, h: oh + .3, inner: 1 });
    wall(q(s0, .02, 0), q(s0, D, 0)); wall(q(s1, .02, 0), q(s1, D, 0)); wall(q(s0, D + .1, 0), q(s1, D + .1, 0));
  }
  function balcony(ax, az, bx, bz, N, y) {
    const a = acc(ax, az, 'bal'), ins = .08, px = (bx - ax), pz = (bz - az);
    const x0 = ax + px * ins, z0 = az + pz * ins, x1 = bx - px * ins, z1 = bz - pz * ins, d = 1, y0 = y + .4, y1 = y + 2.6;
    const fx0 = x0 + N[0] * d, fz0 = z0 + N[2] * d, fx1 = x1 + N[0] * d, fz1 = z1 + N[2] * d;
    a.quad([fx0, y0, fz0], [fx1, y0, fz1], [fx1, y1, fz1], [fx0, y1, fz0], N, [0, 0, 1, 0, 1, 1, 0, 1]);
    const dl = Math.hypot(px, pz) || 1, dx = px / dl, dz = pz / dl;
    const side = (sx, sz, ex, ez, n) => a.quad([sx, y0, sz], [ex, y0, ez], [ex, y1, ez], [sx, y1, sz], n, [0, 0, .1, 0, .1, 1, 0, 1]);
    side(x0, z0, fx0, fz0, [-dx, 0, -dz]); side(fx1, fz1, x1, z1, [dx, 0, dz]);
    a.quad([x0, y1 + .12, z0], [x1, y1 + .12, z1], [fx1, y1 + .12, fz1], [fx0, y1 + .12, fz0], [0, 1, 0], [0, 0, 1, 0, 1, .06, 0, .06]);
    a.quad([x0, y0, z0], [x1, y0, z1], [fx1, y0, fz1], [fx0, y0, fz0], [0, -1, 0], [0, 0, 1, 0, 1, .06, 0, .06]);
  }
  // painted Inca base: a stone course standing 10 cm proud of the wall (the lot collider is widened to match)
  function incaBase(ax, az, bx, bz, N, hb) {
    const a = acc(ax, az, 'inca'), e = .1, xs = [ax, bx, ax + N[0] * e, bx + N[0] * e], zs = [az, bz, az + N[2] * e, bz + N[2] * e];
    a.box(Math.min(...xs) - (N[0] ? 0 : .002), 0, Math.min(...zs) - (N[2] ? 0 : .002), Math.max(...xs), hb, Math.max(...zs), 3.4);
  }
  // open colonial balcony: plank floor on corbels and a turned-baluster rail (green, blue or wood) on three sides
  function openBalcony(ax, az, bx, bz, N, y, paint, ins, d) {
    const w = acc(ax, az, 'wood'), r = acc(ax, az, 'rail'), v1 = 1 - paint / 3 - .004, v0 = 1 - (paint + 1) / 3 + .004, px = bx - ax, pz = bz - az, len = Math.hypot(px, pz) || 1, ux = px / len, uz = pz / len;
    const x0 = ax + px * ins, z0 = az + pz * ins, x1 = bx - px * ins, z1 = bz - pz * ins, fy = y + .05, ry = fy + .1, rh = .95;
    const F = (x, z, k) => [x + N[0] * k, z + N[2] * k], f0 = F(x0, z0, d), f1 = F(x1, z1, d);
    { const xs = [x0, x1, f0[0], f1[0]], zs = [z0, z1, f0[1], f1[1]]; w.box(Math.min(...xs), fy - .1, Math.min(...zs), Math.max(...xs), fy + .02, Math.max(...zs), 1); }
    const L2 = Math.hypot(x1 - x0, z1 - z0);
    for (let t = .3; t < L2 - .1; t += Math.max(.9, (L2 - .6) / Math.max(1, Math.round((L2 - .6) / 1.2)))) { const cx = x0 + ux * t, cz = z0 + uz * t, ex = cx + N[0] * d * .8, ez = cz + N[2] * d * .8;
      if (N[2]) w.box(cx - .06, fy - .42, Math.min(cz, ez), cx + .06, fy - .1, Math.max(cz, ez), 1); else w.box(Math.min(cx, ex), fy - .42, cz - .06, Math.max(cx, ex), fy - .1, cz + .06, 1); }
    const U = L2 / 2, D = d / 2;
    r.quad([f0[0], ry, f0[1]], [f1[0], ry, f1[1]], [f1[0], ry + rh, f1[1]], [f0[0], ry + rh, f0[1]], N, [0, v0, U, v0, U, v1, 0, v1]);
    r.quad([x0, ry, z0], [f0[0], ry, f0[1]], [f0[0], ry + rh, f0[1]], [x0, ry + rh, z0], [-ux, 0, -uz], [0, v0, D, v0, D, v1, 0, v1]);
    r.quad([f1[0], ry, f1[1]], [x1, ry, z1], [x1, ry + rh, z1], [f1[0], ry + rh, f1[1]], [ux, 0, uz], [0, v0, D, v0, D, v1, 0, v1]);
  }
  // round stone arches between the portal columns (front and back faces plus the soffit), as on the plaza's portales
  function portalArches(F, n, fh0) {
    const a = acc(F.A[0], F.A[1], 'stone'), ux = (F.B[0] - F.A[0]), uz = (F.B[1] - F.A[1]), len = Math.hypot(ux, uz), tx = ux / len, tz = uz / len, NS = 10, dep = .7;
    const pt = (s, yy, k) => [F.A[0] + tx * s - F.N[0] * k, yy, F.A[1] + tz * s - F.N[2] * k], uv = (s, yy) => [s / 1.5, yy / 1.5];
    for (let i = 0; i < n; i++) {
      const s0 = len * i / n + .3, s1 = len * (i + 1) / n - .3, r = (s1 - s0) / 2, m = (s0 + s1) / 2, ys = fh0 - .38 - r;
      for (let k = 0; k < NS; k++) {
        const a0 = Math.PI * k / NS, a1 = Math.PI * (k + 1) / NS, sA = m - Math.cos(a0) * r, sB = m - Math.cos(a1) * r, yA = ys + Math.sin(a0) * r, yB = ys + Math.sin(a1) * r;
        for (const [kk, nn] of [[-.005, F.N], [dep, [-F.N[0], 0, -F.N[2]]]]) {
          const q = [pt(sA, yA, kk), pt(sB, yB, kk), pt(sB, fh0, kk), pt(sA, fh0, kk)], u = [...uv(sA, yA), ...uv(sB, yB), ...uv(sB, fh0), ...uv(sA, fh0)];
          if (kk > 0) a.quad(q[1], q[0], q[3], q[2], nn, [u[2], u[3], u[0], u[1], u[6], u[7], u[4], u[5]]); else a.quad(q[0], q[1], q[2], q[3], nn, u);
        }
        const am = (a0 + a1) / 2, nIn = [tx * Math.cos(am), -Math.sin(am), tz * Math.cos(am)];
        a.quad(pt(sB, yB, -.005), pt(sA, yA, -.005), pt(sA, yA, dep), pt(sB, yB, dep), nIn, [sB / 1.5, 0, sA / 1.5, 0, sA / 1.5, dep / 1.5, sB / 1.5, dep / 1.5]);
      }
    }
    // capitals and bases on every column
    for (let i = 0; i <= n; i++) { const s0 = len * i / n, r = (len / n - .6) / 2, ys = fh0 - .38 - r, c = pt(s0, 0, .35); a.box(c[0] - .4, ys - .22, c[2] - .4, c[0] + .4, ys, c[2] + .4, 1.5); a.box(c[0] - .4, .15, c[2] - .4, c[0] + .4, .45, c[2] + .4, 1.5); }
  }
  function gableRoof(L, H) {
    const a = acc(L.x0, L.z0, 'tile'), w = acc(L.x0, L.z0, 'wood'), alongX = L.f === 'n' || L.f === 's', s = 1.7;
    const o = .15, core = inCore((L.x0 + L.x1) / 2, (L.z0 + L.z1) / 2), of = core ? 1.15 : .8;
    if (alongX) {
      const zN = L.z0 - (L.f === 'n' ? of : .3), zS = L.z1 + (L.f === 's' ? of : .3), zm = (L.z0 + L.z1) / 2, rh = Math.min(2.4, (L.z1 - L.z0) * .2), xa = L.x0 - o, xb = L.x1 + o;
      const sl = Math.hypot(zS - zm, rh) / s;
      a.quad([xa, H, zS], [xb, H, zS], [xb, H + rh, zm], [xa, H + rh, zm], [0, 1, .3], [xa / s, 0, xb / s, 0, xb / s, sl, xa / s, sl]);
      a.quad([xb, H, zN], [xa, H, zN], [xa, H + rh, zm], [xb, H + rh, zm], [0, 1, -.3], [xb / s, 0, xa / s, 0, xa / s, sl, xb / s, sl]);
      const wa = acc(L.x0, L.z0, 'wall'), tu = tileUV(8, 0); wa.tri([L.x0, H, L.z0], [L.x0, H, L.z1], [L.x0, H + rh, zm], [-1, 0, 0], [tu[0], tu[1], tu[2], tu[3], (tu[0] + tu[2]) / 2, tu[5]]); wa.tri([L.x1, H, L.z1], [L.x1, H, L.z0], [L.x1, H + rh, zm], [1, 0, 0], [tu[0], tu[1], tu[2], tu[3], (tu[0] + tu[2]) / 2, tu[5]]);
      const fz = L.f === 'n' ? L.z0 : L.z1, ez = L.f === 'n' ? zN : zS; w.quad([xa, H - .02, fz], [xb, H - .02, fz], [xb, H - .02, ez], [xa, H - .02, ez], [0, -1, 0], [0, 0, (xb - xa) / 2, 0, (xb - xa) / 2, .5, 0, .5]);
      if (core) for (let x = xa + .25; x < xb - .1; x += .6) w.box(x - .05, H - .17, Math.min(fz, ez) + (L.f === 'n' ? .03 : 0), x + .05, H - .03, Math.max(fz, ez) - (L.f === 's' ? .03 : 0), 1); // canes: the rafter ends under the eave
    } else {
      const xW = L.x0 - (L.f === 'w' ? of : .3), xE = L.x1 + (L.f === 'e' ? of : .3), xm = (L.x0 + L.x1) / 2, rh = Math.min(2.4, (L.x1 - L.x0) * .2), za = L.z0 - o, zb = L.z1 + o;
      const sl = Math.hypot(xE - xm, rh) / s;
      a.quad([xE, H, zb], [xE, H, za], [xm, H + rh, za], [xm, H + rh, zb], [.3, 1, 0], [zb / s, 0, za / s, 0, za / s, sl, zb / s, sl]);
      a.quad([xW, H, za], [xW, H, zb], [xm, H + rh, zb], [xm, H + rh, za], [-.3, 1, 0], [za / s, 0, zb / s, 0, zb / s, sl, za / s, sl]);
      const wa = acc(L.x0, L.z0, 'wall'), tu = tileUV(8, 0); wa.tri([L.x1, H, L.z0], [L.x0, H, L.z0], [xm, H + rh, L.z0], [0, 0, -1], [tu[0], tu[1], tu[2], tu[3], (tu[0] + tu[2]) / 2, tu[5]]); wa.tri([L.x0, H, L.z1], [L.x1, H, L.z1], [xm, H + rh, L.z1], [0, 0, 1], [tu[0], tu[1], tu[2], tu[3], (tu[0] + tu[2]) / 2, tu[5]]);
      const fx = L.f === 'w' ? L.x0 : L.x1, ex = L.f === 'w' ? xW : xE; w.quad([fx, H - .02, za], [ex, H - .02, za], [ex, H - .02, zb], [fx, H - .02, zb], [0, -1, 0], [0, 0, .5, 0, .5, (zb - za) / 2, 0, (zb - za) / 2]);
      if (core) for (let z = za + .25; z < zb - .1; z += .6) w.box(Math.min(fx, ex) + (L.f === 'w' ? .03 : 0), H - .17, z - .05, Math.max(fx, ex) - (L.f === 'e' ? .03 : 0), H - .03, z + .05, 1);
    }
  }
  function flatRoof(L, H) {
    const a = acc(L.x0, L.z0, 'flat'); a.box(L.x0, H, L.z0, L.x1, H + .5, L.z1, 4);
    const r = acc(L.x0, L.z0, 'rebar');
    for (const [x, z] of [[L.x0 + .3, L.z0 + .3], [L.x1 - .3, L.z0 + .3], [L.x0 + .3, L.z1 - .3], [L.x1 - .3, L.z1 - .3], [(L.x0 + L.x1) / 2, L.z0 + .3]]) if (R() < .6) { r.box(x - .03, H + .5, z - .03, x + .03, H + .5 + rr(.7, 1.3), z + .03); r.box(x + .09, H + .5, z + .09, x + .14, H + .5 + rr(.6, 1.1), z + .14); }
    if (R() < .55) tanks.push({ x: rr(L.x0 + 1.2, L.x1 - 1.2), z: rr(L.z0 + 1.2, L.z1 - 1.2), y: H + .5 });
  }
  function calRoof(L, H) {
    const a = acc(L.x0, L.z0, 'cal'), s = 2.5; const lift = .9;
    if (L.f === 'n' || L.f === 's') { const zf = L.f === 'n' ? L.z0 - .6 : L.z1 + .6, zb = L.f === 'n' ? L.z1 + .2 : L.z0 - .2; a.quad([L.x0 - .2, H + lift, zf], [L.x1 + .2, H + lift, zf], [L.x1 + .2, H, zb], [L.x0 - .2, H, zb], [0, 1, 0], [L.x0 / s, 0, L.x1 / s, 0, L.x1 / s, 4, L.x0 / s, 4]); }
    else { const xf = L.f === 'w' ? L.x0 - .6 : L.x1 + .6, xb = L.f === 'w' ? L.x1 + .2 : L.x0 - .2; a.quad([xf, H + lift, L.z0 - .2], [xf, H + lift, L.z1 + .2], [xb, H, L.z1 + .2], [xb, H, L.z0 - .2], [0, 1, 0], [L.z0 / s, 0, L.z1 / s, 0, L.z1 / s, 4, L.z0 / s, 4]); }
    const wa = acc(L.x0, L.z0, 'wall'); wa.box(L.x0, H, L.z0, L.x1, H + .02, L.z1, 100);
  }
  function portalCols(L, fh0) {
    const F = faceDef(L, L.f), len = Math.hypot(F.B[0] - F.A[0], F.B[1] - F.A[1]), n = Math.max(2, Math.round(len / 3.4)), a = acc(L.x0, L.z0, 'stone');
    portalArches(F, n, fh0);
    for (let i = 0; i <= n; i++) { const t = i / n, x = F.A[0] + (F.B[0] - F.A[0]) * t - F.N[0] * .35, z = F.A[1] + (F.B[1] - F.A[1]) * t - F.N[2] * .35; a.box(x - .3, .15, z - .3, x + .3, fh0, z + .3, 1.5); addB({ x0: x - .3, z0: z - .3, x1: x + .3, z1: z + .3, h: fh0 }); }
    // shrink collision of lot to exclude arcade
    const b = B[B.length - n - 2]; if (b) { if (L.f === 'w') b.x0 += 3.6; if (L.f === 'e') b.x1 -= 3.6; if (L.f === 'n') b.z0 += 3.6; if (L.f === 's') b.z1 -= 3.6; }
    for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = F.A[0] + (F.B[0] - F.A[0]) * t - F.N[0] * 1.8, z = F.A[1] + (F.B[1] - F.A[1]) * t - F.N[2] * 1.8; lamps.push({ x, z, y: fh0 - .3, type: 2, c: 0xffc070, small: true }); }
  }

  /* --- PLAZA --- */
  function buildPlaza(b) {
    const a = acc(b.cx, b.cz, 'laja'), s = 4; a.quad([b.x0, .16, b.z1], [b.x1, .16, b.z1], [b.x1, .16, b.z0], [b.x0, .16, b.z0], [0, 1, 0], [b.x0 / s, b.z1 / s, b.x1 / s, b.z1 / s, b.x1 / s, b.z0 / s, b.x0 / s, b.z0 / s]);
    const g = acc(b.cx, b.cz, 'lawn'), st = acc(b.cx, b.cz, 'stone');
    const beds = [[-40, -40, -8, -8], [8, -40, 40, -8], [-40, 8, -8, 40], [8, 8, 40, 40]];
    for (const [x0, z0, x1, z1] of beds) { st.box(b.cx + x0, .16, b.cz + z0, b.cx + x1, .5, b.cz + z1, 1.5); g.box(b.cx + x0 + .3, .5, b.cz + z0 + .3, b.cx + x1 - .3, .52, b.cz + z1 - .3, 4);
      addB({ x0: b.cx + x0, z0: b.cz + z0, x1: b.cx + x1, z1: b.cz + z1, h: .5, low: true });
      for (let k = 0; k < 3; k++) trees.push({ x: b.cx + rr(x0 + 4, x1 - 4), z: b.cz + rr(z0 + 4, z1 - 4), s: rr(.75, 1), k: R() < .5 ? 1 : 2 }); }
    // fountain (pileta)
    const fx = b.cx, fz = b.cz - 0; spots.fountain = { x: fx, z: fz };
    addB({ x0: fx - 4.5, z0: fz - 4.5, x1: fx + 4.5, z1: fz + 4.5, h: 1, low: true });
    for (let i = 0; i < 4; i++) for (const sgn of [-1, 1]) benches.push({ x: b.cx + sgn * 24 + (i - 1.5) * .1, z: b.cz + (i - 1.5) * 18, r: sgn > 0 ? -Math.PI / 2 : Math.PI / 2 });
    for (const [x, z] of [[-46, -46], [46, -46], [-46, 46], [46, 46], [0, -46], [0, 46], [-46, 0], [46, 0], [-20, -20], [20, -20], [-20, 20], [20, 20]]) lamps.push({ x: b.cx + x, z: b.cz + z, y: 3.7, type: 0, c: 0xffc78a });
    spots.mono1 = { x: b.cx, z: b.cz + 16 }; spots.killa = { x: b.cx - 3, z: b.cz + 21 };
    spots.plaza = b;
  }
  /* --- CATHEDRAL --- */
  function buildCathedral(b) {
    const fz = b.z1 - 14, w = 34, x0 = b.cx - w / 2, x1 = b.cx + w / 2, z0 = fz - 66, H = 17;
    const a = acc(b.cx, b.cz, 'stone');
    a.box(x0, 0, z0, x1, H, fz, 3); addB({ x0, z0, x1, z1: fz, h: H });
    // gable roof
    const t = acc(b.cx, b.cz, 'tile'), s = 1.7, rh = 7; t.quad([x0 - .5, H, z0], [b.cx, H + rh, z0], [b.cx, H + rh, fz + .5], [x0 - .5, H, fz + .5], [-.5, 1, 0], [z0 / s, 0, z0 / s, 6, fz / s, 6, fz / s, 0]); t.quad([x1 + .5, H, fz + .5], [b.cx, H + rh, fz + .5], [b.cx, H + rh, z0], [x1 + .5, H, z0], [.5, 1, 0], [fz / s, 0, fz / s, 6, z0 / s, 6, z0 / s, 0]);
    a.tri([x0, H, fz], [x1, H, fz], [b.cx, H + rh, fz], [0, 0, 1], [x0 / 3, H / 3, x1 / 3, H / 3, b.cx / 3, (H + rh) / 3]);
    // towers
    for (const tx of [x0 - 6, x1 - 5]) { a.box(tx, 0, fz - 11, tx + 11, 30, fz + 1, 3); addB({ x0: tx, z0: fz - 11, x1: tx + 11, z1: fz + 1, h: 30 }); a.box(tx + 1, 30, fz - 10, tx + 10, 37, fz, 3); a.box(tx + .5, 37, fz - 10.5, tx + 10.5, 37.6, fz + .5, 3); spots['tower' + (tx < b.cx ? 'W' : 'E')] = { x: tx + 5.5, z: fz - 5, y: 37.6 }; }
    spots.cathedral = { x: b.cx, z: fz, x0, x1, H };
    // atrium wall
    const wa = acc(b.cx, b.cz, 'stone'); for (const [ax0, ax1] of [[b.x0 + 2, b.cx - 6], [b.cx + 6, b.x1 - 2]]) { wa.box(ax0, 0, b.z1 - 2.6, ax1, 1.3, b.z1 - 2, 1.5); addB({ x0: ax0, z0: b.z1 - 2.6, x1: ax1, z1: b.z1 - 2, h: 1.3 }); }
    lamps.push({ x: b.cx - 10, z: b.z1 - 5, y: 1, type: 3, c: 0xffd8a0, flood: true }, { x: b.cx + 10, z: b.z1 - 5, y: 1, type: 3, c: 0xffd8a0, flood: true });
    // rest of block: lots on north half
    fillLots({ ...b, z1: z0 - 4, zone: 0 }, null, false);
  }
  /* --- MERCADO --- */
  function buildMercado(b) {
    const x0 = b.x0 + 4, x1 = b.x1 - 4, z0 = b.z0 + 4, z1 = b.z1 - 4, H = 7.5, a = acc(b.cx, b.cz, 'conc');
    for (let x = x0; x <= x1 + .1; x += (x1 - x0) / 8) for (let z = z0; z <= z1 + .1; z += (z1 - z0) / 8) { a.box(x - .25, .15, z - .25, x + .25, H, z + .25, 2); addB({ x0: x - .25, z0: z - .25, x1: x + .25, z1: z + .25, h: H }); }
    const c = acc(b.cx, b.cz, 'cal'), s = 2.5, mz = (z0 + z1) / 2;
    c.quad([x0 - 1, H, z0 - 1], [x1 + 1, H, z0 - 1], [x1 + 1, H + 2.5, mz], [x0 - 1, H + 2.5, mz], [0, 1, -.3], [x0 / s, 0, x1 / s, 0, x1 / s, 16, x0 / s, 16]);
    c.quad([x0 - 1, H, z1 + 1], [x1 + 1, H, z1 + 1], [x1 + 1, H + 2.5, mz], [x0 - 1, H + 2.5, mz], [0, 1, .3], [x0 / s, 0, x1 / s, 0, x1 / s, 16, x0 / s, 16]);
    const fl = acc(b.cx, b.cz, 'conc'); fl.quad([x0, .17, z1], [x1, .17, z1], [x1, .17, z0], [x0, .17, z0], [0, 1, 0], [x0 / 4, z1 / 4, x1 / 4, z1 / 4, x1 / 4, z0 / 4, x0 / 4, z0 / 4]);
    spots.mercado = { x0, z0, x1, z1, cx: b.cx, cz: b.cz };
    // low perimeter walls w/ gaps
    const wa = acc(b.cx, b.cz, 'wall'), tu = tileUV(5, 8);
    for (const [ax0, az0, ax1, az1] of [[x0, z0, b.cx - 4, z0 + .3], [b.cx + 4, z0, x1, z0 + .3], [x0, z1 - .3, b.cx - 4, z1], [b.cx + 4, z1 - .3, x1, z1]]) { wa.box(ax0, 0, az0, ax1, 1.4, az1, 100); addB({ x0: ax0, z0: az0, x1: ax1, z1: az1, h: 1.4 }); }
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { const sx = x0 + 10 + i * ((x1 - x0 - 20) / 5), sz = z0 + 12 + j * ((z1 - z0 - 24) / 3); spots['stall' + i + '_' + j] = { x: sx, z: sz }; addB({ x0: sx - 2.2, z0: sz - 1.2, x1: sx + 2.2, z1: sz + 1.2, h: 1 }); }
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) lamps.push({ x: x0 + 15 + i * (x1 - x0 - 30) / 3, z: z0 + 15 + j * (z1 - z0 - 30) / 2, y: 5.5, type: 4, c: 0xffd090 });
  }
  /* --- UNIVERSIDAD --- */
  function buildUni(b) {
    const wa = acc(b.cx, b.cz, 'wall'), m = 2.2, H = 2.6, row = 6;
    const segs = [[b.x0 + m, b.z0 + m, b.x1 - m, b.z0 + m + .4], [b.x0 + m, b.z0 + m, b.x0 + m + .4, b.z1 - m], [b.x1 - m - .4, b.z0 + m, b.x1 - m, b.z1 - m], [b.x0 + m, b.z1 - m - .4, b.cx - 6, b.z1 - m], [b.cx + 6, b.z1 - m - .4, b.x1 - m, b.z1 - m]];
    for (const [x0, z0, x1, z1] of segs) { const L = { x0, z0, x1, z1 }; for (const f of ['n', 's', 'e', 'w']) facade(wa, L, f, H, H, 1, row, 'fence'); addB({ x0, z0, x1, z1, h: H }); }
    const g = acc(b.cx, b.cz, 'grassB'); g.quad([b.x0 + m, .17, b.z1 - m], [b.x1 - m, .17, b.z1 - m], [b.x1 - m, .17, b.z0 + m], [b.x0 + m, .17, b.z0 + m], [0, 1, 0], [0, 0, 20, 0, 20, 20, 0, 20]);
    // buildings
    for (const [x0, z0, x1, z1, fl] of [[b.x0 + 8, b.z0 + 8, b.x0 + 40, b.z0 + 24, 3], [b.x1 - 40, b.z0 + 8, b.x1 - 8, b.z0 + 24, 3], [b.x0 + 8, b.z0 + 32, b.x0 + 22, b.z1 - 30, 2]]) {
      const L = { x0, z0, x1, z1, f: 's', zone: 2 }; for (const f of ['n', 's', 'e', 'w']) facade(wa, L, f, 3.2, 3.1, fl, 8, f === 's' ? 'front' : 'side'); addB({ x0, z0, x1, z1, h: 3.2 + 3.1 * (fl - 1) }); flatRoof(L, 3.2 + 3.1 * (fl - 1));
    }
    spots.uniGate = { x: b.cx, z: b.z1 - m }; spots.uni = b;
    spots.faculty = { x0: b.cx - 6, z0: b.z0 + 34, x1: b.cx + 20, z1: b.z0 + 48 };
    spots.board = { x: b.cx - 9, z: b.z1 - 5 };
    for (const [x, z] of [[b.cx - 8, b.z1 - 10], [b.cx + 8, b.z1 - 10], [b.cx - 8, b.z0 + 60], [b.cx + 8, b.z0 + 60], [b.x0 + 30, b.cz], [b.x1 - 30, b.cz]]) lamps.push({ x, z, y: 4.5, type: 1, c: 0xe8f0ff });
    for (let k = 0; k < 8; k++) trees.push({ x: rr(b.x0 + 26, b.x1 - 8), z: rr(b.cz, b.z1 - 14), s: rr(.8, 1.1), k: 2 });
  }
  /* --- CASA (enterable) --- */
  function buildCasa(Cs) {
    // exterior & interior walls are built by main (interior) — here: roof + collision handled in main
    spots.casaDoor = { x: Cs.x0 + 9, z: Cs.z0 - 1 };
  }

  /* --- IGLESIA de barrio + plazuela --- */
  function buildIglesia(b) {
    const q = spots.iglesias.find(v => v.b === b), w = 13, x0 = b.cx - w / 2, x1 = b.cx + w / 2, fz = b.cz + 2, z0 = Math.max(b.z0 + 4, fz - 30), H = 10, rh = 4.5;
    const a = acc(b.cx, b.cz, 'wall'), st = acc(b.cx, b.cz, 'stone'), t = acc(b.cx, b.cz, 'tile'), lj = acc(b.cx, b.cz, 'laja'), s = 1.7;
    a.box(x0, 0, z0, x1, H, fz, 3); addB({ x0, z0, x1, z1: fz, h: H });
    st.box(x0 - .4, 0, fz - .3, x1 + .4, 1.1, fz + .4, 1.5); // zócalo de piedra
    st.box(b.cx - 2.2, 0, fz, b.cx + 2.2, 5.4, fz + .5, 1.5); // portada
    st.box(b.cx - 1.3, 0, fz + .5, b.cx + 1.3, 3.6, fz + .55, 1.2);
    t.quad([x0 - .5, H, z0], [b.cx, H + rh, z0], [b.cx, H + rh, fz + .5], [x0 - .5, H, fz + .5], [-.5, 1, 0], [z0 / s, 0, z0 / s, 4, fz / s, 4, fz / s, 0]);
    t.quad([x1 + .5, H, fz + .5], [b.cx, H + rh, fz + .5], [b.cx, H + rh, z0], [x1 + .5, H, z0], [.5, 1, 0], [fz / s, 0, fz / s, 4, z0 / s, 4, z0 / s, 0]);
    a.tri([x0, H, fz], [x1, H, fz], [b.cx, H + rh, fz], [0, 0, 1], [x0 / 3, H / 3, x1 / 3, H / 3, b.cx / 3, (H + rh) / 3]);
    // espadaña / torre
    const tx = x1 - 1, tz = fz - 6; a.box(tx, 0, tz, tx + 6, 17, fz, 3); addB({ x0: tx, z0: tz, x1: tx + 6, z1: fz, h: 17 });
    st.box(tx - .2, 17, tz - .2, tx + 6.2, 17.5, fz + .2, 1.5); a.box(tx + .4, 17.5, tz + .4, tx + 5.6, 21, fz - .4, 3); st.box(tx + .1, 21, tz + .1, tx + 5.9, 21.4, fz - .1, 1.5);
    const cu = acc(b.cx, b.cz, 'tile'); cu.tri([tx + .1, 21.4, fz - .1], [tx + 5.9, 21.4, fz - .1], [tx + 3, 24, tz + 3], [0, .5, 1], [0, 0, 1, 0, .5, 1]); cu.tri([tx + 5.9, 21.4, tz + .1], [tx + .1, 21.4, tz + .1], [tx + 3, 24, tz + 3], [0, .5, -1], [0, 0, 1, 0, .5, 1]); cu.tri([tx + .1, 21.4, tz + .1], [tx + .1, 21.4, fz - .1], [tx + 3, 24, tz + 3], [-1, .5, 0], [0, 0, 1, 0, .5, 1]); cu.tri([tx + 5.9, 21.4, fz - .1], [tx + 5.9, 21.4, tz + .1], [tx + 3, 24, tz + 3], [1, .5, 0], [0, 0, 1, 0, .5, 1]);
    const cr = acc(b.cx, b.cz, 'stone'); cr.box(b.cx - .15, H + rh, fz + .1, b.cx + .15, H + rh + 2.2, fz + .4, 1); cr.box(b.cx - .7, H + rh + 1.3, fz + .1, b.cx + .7, H + rh + 1.6, fz + .4, 1);
    // plazuela delante
    const pz0 = fz + .6, pz1 = b.z1 - 1; lj.quad([b.x0 + 1, .17, pz1], [b.x1 - 1, .17, pz1], [b.x1 - 1, .17, pz0], [b.x0 + 1, .17, pz0], [0, 1, 0], [0, 0, (b.x1 - b.x0) / 4, 0, (b.x1 - b.x0) / 4, (pz1 - pz0) / 4, 0, (pz1 - pz0) / 4]);
    const pcx = b.cx, pcz = (pz0 + pz1) / 2 + 2;
    st.box(pcx - 1.2, .17, pcz - 1.2, pcx + 1.2, .8, pcz + 1.2, 1); st.box(pcx - .2, .8, pcz - .2, pcx + .2, 4.2, pcz + .2, 1); st.box(pcx - 1.1, 3.2, pcz - .18, pcx + 1.1, 3.55, pcz + .18, 1); addB({ x0: pcx - 1.2, z0: pcz - 1.2, x1: pcx + 1.2, z1: pcz + 1.2, h: .8, low: true });
    for (const sx of [-1, 1]) { for (let k = 0; k < 2; k++) trees.push({ x: pcx + sx * rr(10, (b.x1 - b.x0) / 2 - 5), z: rr(pz0 + 5, pz1 - 4), s: rr(.7, .95), k: R() < .5 ? 1 : 2 }); benches.push({ x: pcx + sx * 6, z: pcz, r: sx > 0 ? -Math.PI / 2 : Math.PI / 2 }); lamps.push({ x: pcx + sx * 9, z: pz0 + 3, y: 3.7, type: 0, c: 0xffc78a }); }
    lamps.push({ x: b.cx - 4, z: fz + 4, y: 1, type: 3, c: 0xffd8a0, flood: true });
    q.x = b.cx; q.z = fz + 3; q.door = { x: b.cx, z: fz + .6 };
    // the rest of the block behind the church
    if (z0 - b.z0 > 26) fillLots({ ...b, z1: z0 - 2 }, null, false);
  }

  /* --- LAGUNA --- */
  {
    const wt = new THREE.Mesh(new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2), M.water); wt.scale.set(LAG.rx * 1.02, 1, LAG.rz * 1.02); wt.position.set(LAG.x, -.95, LAG.z); scene.add(wt);
    // shore stones and totora reeds
    const rk = new Acc(); for (let a = 0; a < Math.PI * 2; a += .045) { const e = 1 + .09 * Math.sin(a * 3 + 1) + .05 * Math.sin(a * 5), x = LAG.x + Math.cos(a) * LAG.rx * e * .93, z = LAG.z + Math.sin(a) * LAG.rz * e * .93, r = rr(.4, 1.1); if (R() < .5) rk.box(x - r, -1.2, z - r * .8, x + r, -1.2 + r * rr(.8, 1.4), z + r * .8, 1.3);
      if (R() < .55) for (let k = 0; k < 3; k++) shrubs.push({ x: LAG.x + Math.cos(a + rr(-.03, .03)) * LAG.rx * e * rr(.86, .97), z: LAG.z + Math.sin(a + rr(-.03, .03)) * LAG.rz * e * rr(.86, .97), s: rr(.7, 1.2), reed: true }); }
    const rm = new THREE.Mesh(rk.geo(), M.stone); rm.receiveShadow = true; scene.add(rm);
    // muelle de madera + balsa de totora
    const mu = new Acc(), mx = LAG.x + LAG.rx * .55, mz = LAG.z + LAG.rz * .78; mu.box(mx - 1.2, -.75, mz - 16, mx + 1.2, -.55, mz, 1.2); for (let z = mz - 16; z <= mz; z += 4) for (const sx of [-1.1, 1.1]) mu.box(mx + sx - .12, -2.5, z - .12, mx + sx + .12, -.4, z + .12, 1);
    const mm = new THREE.Mesh(mu.geo(), M.wood); mm.castShadow = mm.receiveShadow = true; scene.add(mm); spots.muelle = { x: mx, z: mz - 16, x0: mx - 1.2, x1: mx + 1.2, z0: mz - 16, z1: mz };
    const bal = new THREE.Mesh(new THREE.CapsuleGeometry(.6, 4.2, 4, 10).rotateZ(Math.PI / 2).scale(1, .5, 1), new THREE.MeshStandardMaterial({ color: 0xb8a060, roughness: .95 })); bal.position.set(mx + 3, -.85, mz - 12); bal.rotation.y = .4; scene.add(bal);
    spots.laguna = { x: LAG.x, z: LAG.z };
    lamps.push({ x: mx + 1.6, z: mz + .5, y: 3.2, type: 0, c: 0xffb070 });
  }
  /* --- CUEVA --- */
  {
    const cx = CAVE.x, cz = CAVE.z, rockM = new THREE.MeshStandardMaterial({ color: 0x6a5e52, roughness: .96, flatShading: true });
    M.rock = rockM;
    const rock = (x, y, z, sx, sy, sz, seed) => { const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i), n = 1 + .16 * Math.sin(vx * 4.1 + seed) * Math.cos(vz * 3.7 + seed * 2) + .09 * Math.sin(vy * 7 + seed * 3); p.setXYZ(i, vx * n, vy * n, vz * n); } g.computeVertexNormals(); const m = new THREE.Mesh(g, rockM); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
    // tunnel runs west from the mouth (x = cx + 9) to a chamber at cx - 8; 4 m wide
    rock(cx, 2, cz - 9, 16, 11, 7.5, 1); rock(cx, 2, cz + 9, 16, 12, 7.5, 2); rock(cx - 3, 9, cz, 14, 5, 9, 3); rock(cx - 15, 3, cz, 8, 12, 15, 4); rock(cx + 8, 7.5, cz, 4, 3.4, 6, 5);
    rock(cx + 12, .3, cz - 6, 2.5, 1.6, 2, 6); rock(cx + 13, .2, cz + 6.5, 2, 1.3, 2.4, 7);
    const ib = new Acc(); // interior: dark walls, ceiling, chamber
    ib.box(cx - 10, 0, cz - 2.4, cx + 9, 4.2, cz - 2, 2, false); ib.box(cx - 10, 0, cz + 2, cx + 9, 4.2, cz + 2.4, 2, false); ib.box(cx - 10, 3.9, cz - 6, cx + 9, 4.4, cz + 6, 2, false);
    ib.box(cx - 10, 0, cz - 6, cx - 9.6, 4.2, cz + 6, 2, false); ib.box(cx - 10, 0, cz - 6, cx - 2, 4.2, cz - 5.6, 2, false); ib.box(cx - 10, 0, cz + 5.6, cx - 2, 4.2, cz + 6, 2, false);
    ib.quad([cx - 10, .05, cz + 6], [cx + 9, .05, cz + 6], [cx + 9, .05, cz - 6], [cx - 10, .05, cz - 6], [0, 1, 0], [0, 0, 6, 0, 6, 4, 0, 4]);
    const im = new THREE.Mesh(ib.geo(), new THREE.MeshStandardMaterial({ color: 0x3a332c, roughness: 1, side: THREE.DoubleSide })); im.receiveShadow = true; scene.add(im);
    addB({ x0: cx - 30, z0: cz - 22, x1: cx + 8, z1: cz - 2.4, h: 14 }); addB({ x0: cx - 30, z0: cz + 2.4, x1: cx + 8, z1: cz + 22, h: 14 });
    addB({ x0: cx - 30, z0: cz - 22, x1: cx - 9.6, z1: cz + 22, h: 14 }); addB({ x0: cx - 10, z0: cz - 2.4, x1: cx + 9, z1: cz + 2.4, h: 10, y0: 4.0, roof: true });
    // chamber widens: open the side boxes inside it
    for (const bx of B.slice(-4)) if (bx.x1 === cx + 8) { bx.x0 = cx - 2; }
    addB({ x0: cx - 30, z0: cz - 22, x1: cx - 2, z1: cz - 5.6, h: 14 }); addB({ x0: cx - 30, z0: cz + 5.6, x1: cx - 2, z1: cz + 22, h: 14 });
    for (const [rx, rz, rr2] of [[cx + 12, cz - 6, 2.2], [cx + 13, cz + 6.5, 2]]) addB({ x0: rx - rr2, z0: rz - rr2, x1: rx + rr2, z1: rz + rr2, h: 1.4 });
    spots.cave = { x: cx, z: cz, mouth: { x: cx + 11, z: cz }, wall: { x: cx - 9.5, z: cz }, x0: cx - 10, x1: cx + 9, z0: cz - 6, z1: cz + 6 };
    // path from the city to the cave mouth
    const tr = acc(cx + 40, cz, 'dirtR'); let best = 1e9; for (const L of XL) if (L.c > cx + 30 && L.c < best && hgt(L.c, cz) < .3) best = L.c; if (best < 1e8) { tr.quad([cx + 10, .04, cz + 1.6], [best, .04, cz + 1.6], [best, .04, cz - 1.6], [cx + 10, .04, cz - 1.6], [0, 1, 0], [0, 0, (best - cx) / 4, 0, (best - cx) / 4, 1, 0, 1]); }
  }

  /* --- river --- */
  {
    const wl = new Acc(), wt = new Acc();
    for (let x = -60; x < 2060; x += 5) {
      const z0 = riverZ(x), z1 = riverZ(x + 5);
      for (const s of [-1, 1]) { const a = [x, .3, z0 + s * RW], b2 = [x + 5, .3, z1 + s * RW]; wl.quad([a[0], -3, a[2]], [b2[0], -3, b2[2]], [b2[0], .3, b2[2]], [a[0], .3, a[2]], [0, 0, -s], [x / 2, -1.5, (x + 5) / 2, -1.5, (x + 5) / 2, .15, x / 2, .15]);
        wl.box(x, .3, z0 + s * RW - .15, x + 5, .95, z0 + s * RW + .15, 1.5); }
      wt.quad([x, -2.2, z0 + RW], [x + 5, -2.2, z1 + RW], [x + 5, -2.2, z1 - RW], [x, -2.2, z0 - RW], [0, 1, 0], [0, 0, 1, 0, 1, 1, 0, 1]);
    }
    const m1 = new THREE.Mesh(wl.geo(), M.stone); m1.receiveShadow = true; scene.add(m1);
    const m2 = new THREE.Mesh(wt.geo(), M.water); scene.add(m2);
    // bridges at vertical streets
    const bb = new Acc();
    for (const L of XL) { const rz = riverZ(L.c); if (hgt(L.c, rz - 20) > 1) continue; const x0 = L.c - L.w / 2, x1 = L.c + L.w / 2; bridges.push([x0, x1]);
      bb.box(x0, -.6, rz - RW - 2, x1, .15, rz + RW + 2, 2); bb.box(x0, .15, rz - RW - 2, x0 + .4, 1.1, rz + RW + 2, 1.5); bb.box(x1 - .4, .15, rz - RW - 2, x1, 1.1, rz + RW + 2, 1.5);
      addB({ x0: x0 - .1, z0: rz - RW - 2, x1: x0 + .4, z1: rz + RW + 2, h: 1.1 }); addB({ x0: x1 - .4, z0: rz - RW - 2, x1: x1 + .1, z1: rz + RW + 2, h: 1.1 });
      lamps.push({ x: L.c, z: rz - RW - 1, y: 4, type: 0, c: 0xffc78a }, { x: L.c, z: rz + RW + 1, y: 4, type: 0, c: 0xffc78a }); }
    const m3 = new THREE.Mesh(bb.geo(), M.stone); m3.castShadow = m3.receiveShadow = true; scene.add(m3);
    spots.river = true;
  }

  /* --- cerro: trail, terraces, mirador --- */
  {
    const st = new Acc(), tr = new Acc();
    // trail from nearest street west of cerro
    const start = { x: CER.x - 260, z: CER.z + 40 }; let best = 1e9; for (const L of XL) if (Math.abs(L.c - start.x) < Math.abs(best - start.x)) best = L.c; start.x = best;
    const pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40, ang = -Math.PI * .9 + t * Math.PI * 1.25, r = 250 * (1 - t) + 18 * t; pts.push({ x: CER.x + Math.cos(ang) * r * (1 - t * .1) + (1 - t) * (start.x - (CER.x + Math.cos(-Math.PI * .9) * 250)), z: CER.z + Math.sin(ang) * r }); }
    spots.trail = pts; spots.trailStart = pts[0];
    for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz), nx = -dz / l * 2.2, nz = dx / l * 2.2; const ya = hgt(a.x, a.z) + .06, yb = hgt(b.x, b.z) + .06;
      tr.quad([a.x + nx, ya, a.z + nz], [a.x - nx, ya, a.z - nz], [b.x - nx, yb, b.z - nz], [b.x + nx, yb, b.z + nz], [0, 1, 0], [0, i * l / 4, 1, i * l / 4, 1, (i + 1) * l / 4, 0, (i + 1) * l / 4]);
      if (i % 3 === 0) lamps.push({ x: a.x + nx * 1.5, z: a.z + nz * 1.5, y: hgt(a.x, a.z) + 4.5, type: 1, c: 0xfff0d0, work: true }); }
    // terraces (andenes)
    for (const hh of [8, 16, 24, 32]) { const r = Math.sqrt(-2 * 100 * 100 * Math.log(hh / 46)); for (let a = 0; a < Math.PI * 2; a += .05) { if (Math.sin(a * 3 + hh) < -.3) continue; const x0 = CER.x + Math.cos(a) * r, z0 = CER.z + Math.sin(a) * r, x1 = CER.x + Math.cos(a + .05) * r, z1 = CER.z + Math.sin(a + .05) * r, y0 = hgt(x0, z0) - .2, y1 = hgt(x1, z1) - .2; st.quad([x0, y0 - 1, z0], [x1, y1 - 1, z1], [x1, y1 + .9, z1], [x0, y0 + .9, z0], [Math.cos(a), 0, Math.sin(a)], [a * r / 2, 0, (a + .05) * r / 2, 0, (a + .05) * r / 2, 1, a * r / 2, 1]); } }
    // mirador platform
    const top = hgt(CER.x, CER.z); spots.mirador = { x: CER.x, z: CER.z, y: top };
    for (let a = 0; a < Math.PI * 2; a += .1) { if (a > 2.3 && a < 2.9) continue; const r = 24, x0 = CER.x + Math.cos(a) * r, z0 = CER.z + Math.sin(a) * r, x1 = CER.x + Math.cos(a + .1) * r, z1 = CER.z + Math.sin(a + .1) * r; st.quad([x0, top, z0], [x1, top, z1], [x1, top + 1, z1], [x0, top + 1, z0], [Math.cos(a), 0, Math.sin(a)], [a * 4, 0, a * 4 + .4, 0, a * 4 + .4, .5, a * 4, .5]); }
    const pl = new THREE.Mesh(new THREE.CircleGeometry(24, 48).rotateX(-Math.PI / 2), M.laja); pl.position.set(CER.x, top + .05, CER.z); pl.receiveShadow = true; scene.add(pl);
    // cross
    const cr = new Acc(); const cx = CER.x - 8, cz = CER.z - 10; cr.box(cx - .4, top, cz - .4, cx + .4, top + 12, cz + .4, 2); cr.box(cx - 3, top + 8, cz - .35, cx + 3, top + 8.8, cz + .35, 2);
    const crm = new THREE.Mesh(cr.geo(), M.white); crm.castShadow = true; scene.add(crm);
    lamps.push({ x: cx + 3, z: cz + 3, y: top + .5, type: 3, c: 0xe8f0ff, flood: true });
    spots.mono2 = { x: CER.x + 6, z: CER.z + 4 };
    const m1 = new THREE.Mesh(st.geo(), M.stone); m1.receiveShadow = true; m1.castShadow = true; scene.add(m1);
    const m2 = new THREE.Mesh(tr.geo(), M.dirt); m2.receiveShadow = true; scene.add(m2);
    for (let k = 0; k < 140; k++) { const a = R() * 7, r = rr(30, 300), x = CER.x + Math.cos(a) * r, z = CER.z + Math.sin(a) * r; let ok = true; for (const p of pts) if (Math.hypot(p.x - x, p.z - z) < 7) { ok = false; break; } if (ok && hgt(x, z) > 1.5) trees.push({ x, z, s: rr(1, 1.6), k: 0 }); }
  }
  // periphery trees & shrubs
  for (let k = 0; k < 900; k++) { const x = rr(-200, 2200), z = rr(-200, 2200), h = hgt(x, z); if (h < 1.2 || Math.hypot(x - CER.x, z - CER.z) < 40) continue; if (R() < .35) trees.push({ x, z, s: rr(1, 1.7), k: 0 }); else shrubs.push({ x, z, s: rr(.6, 1.3) }); }
  for (let k = 0; k < 3000; k++) { const x = rr(-300, 2300), z = rr(-300, 2300); if (hgt(x, z) < .8) continue; shrubs.push({ x, z, s: rr(.5, 1.1) }); }
  // barricades of the paro (burning tyres)
  for (const [di, dj] of [[0, -2], [2, 0], [-2, -1], [1, 2], [-3, 0], [3, -2]]) { const bb = blk(di, dj); if (!bb) continue; const L = XL[bb.i], z = bb.cz; fires.push({ x: L.c, z: z + rr(-10, 10) }); }
  for (const f of fires) { addB({ x0: f.x - 1.4, z0: f.z - 1.4, x1: f.x + 1.4, z1: f.z + 1.4, h: 1 }); }
  // parked cars
  for (let k = 0; k < 48; k++) { const vert = R() < .5, Ls = vert ? XL : ZL, L = pk(Ls), along = rr(60, 1940), side = R() < .5 ? -1 : 1; const x = vert ? L.c + side * (L.w / 2 - 1.6) : along, z = vert ? along : L.c + side * (L.w / 2 - 1.6); if (fusedAt(x, z) || !flatAt(x, z) || inRiverBand(x, z, 4) || blockAt(x, z)) continue; parked.push({ x, z, r: vert ? 0 : Math.PI / 2 }); }
  for (const p of parked) { const hw = p.r ? 2.1 : .9, hd = p.r ? .9 : 2.1; addB({ x0: p.x - hw, z0: p.z - hd, x1: p.x + hw, z1: p.z + hd, h: 1.5, car: true }); }

  /* --- meshes from chunks --- */
  const matOf = { ads: M.ads, lawn: M.lawn, inca: M.inca, cus: M.cus, rail: M.rail, wall: M.wall, tile: M.tile, flat: M.flat, cal: M.cal, bal: M.bal, wood: M.wood, rebar: M.rebar, ver: M.ver, cob: M.cob, asp: M.asp, dirtR: M.dirt, laja: M.laja, grassB: M.grass, stone: M.stone, conc: M.conc, shopIn: M.shopIn, shopFloor: M.shopFloor, shopCeil: M.shopCeil };
  const meshes = [];
  for (const c of chunks) if (c) for (const k in c) { const g = c[k].geo(); if (!g) continue; const m = new THREE.Mesh(g, matOf[k]); m.castShadow = !['ads', 'rail', 'lawn', 'cus', 'ver', 'cob', 'asp', 'dirtR', 'laja', 'grassB', 'shopIn', 'shopFloor', 'shopCeil'].includes(k); m.receiveShadow = true; scene.add(m); meshes.push(m); }

  // shop furniture: shelves full of goods, a counter, a fluorescent tube (all instanced)
  if (SHOPS.length) {
    const bars = [], snack = [], scol = [], frz = [], gas = [], board = [], prod = [], plank = [], cnt = [], tube = [], col = [], m4 = new THREE.Matrix4(), bas = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), Pv = new THREE.Vector3();
    const PAL = [0xc0392b, 0xf1c40f, 0x27ae60, 0x2980b9, 0xe67e22, 0xecf0f1, 0x8e44ad, 0xd35400, 0x16a085, 0xf39c12, 0xb71c1c, 0x1565c0, 0xfafafa];
    for (const sh of SHOPS) {
      const ux = sh.ux, uz = sh.uz, nx = sh.nx, nz = sh.nz; bas.makeBasis(new THREE.Vector3(ux, 0, uz), new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx, 0, nz)); Q.setFromRotationMatrix(bas);
      const at = (s, d, y) => Pv.set(sh.ox + ux * s + nx * d, sh.y + y, sh.oz + uz * s + nz * d);
      const put = (arr, s, d, y, w, h, dd) => { S.set(w, h, dd); m4.compose(at(s, d, y).clone(), Q, S); arr.push(m4.clone()); };
      const W = sh.w, D = sh.D, kind = X.R() < .5;
      // back wall shelves
      for (let lv = 0; lv < 4; lv++) { const y = .45 + lv * .46; put(plank, 0, D - .22, y, W - .2, .03, .36);
        for (let s = -W / 2 + .16; s < W / 2 - .14;) { const w = .07 + X.R() * .1, h = .1 + X.R() * (lv === 3 ? .16 : .3); put(prod, s + w / 2, D - .24 + (X.R() - .5) * .08, y + .015 + h / 2, w, h, .1 + X.R() * .12); col.push(PAL[(X.R() * PAL.length) | 0]); s += w + .015 + X.R() * .03; } }
      // side shelf (one side)
      const sd = kind ? -1 : 1, sx = sd * (W / 2 - .2);
      for (let lv = 0; lv < 3; lv++) { const y = .5 + lv * .5; put(plank, sx, D * .45, y, .34, .03, D * .62);
        for (let d = D * .16; d < D * .74;) { const w = .07 + X.R() * .09, h = .12 + X.R() * .26; put(prod, sx + (X.R() - .5) * .1, d + w / 2, y + .015 + h / 2, .12 + X.R() * .08, h, w); col.push(PAL[(X.R() * PAL.length) | 0]); d += w + .02 + X.R() * .03; } }
      // counter across the room (leaves a gap to walk in)
      put(cnt, -sd * .25, 1.35, .48, W * .52, .96, .5); put(cnt, -sd * .25, 1.35, .975, W * .56, .04, .58);
      { const box2 = (s, d, hu, hn, h) => { const c = at(s, d, 0), ex = Math.abs(ux) * hu + Math.abs(nx) * hn, ez = Math.abs(uz) * hu + Math.abs(nz) * hn; addB({ x0: c.x - ex, x1: c.x + ex, z0: c.z - ez, z1: c.z + ez, h, inner: 1, low: 1 }); }; box2(-sd * .25, 1.35, W * .28, .29, 1); box2(sx, D * .45, .17, D * .31, 1.6); }
      for (let i = 0; i < 5; i++) { const h = .12 + X.R() * .14, w = .08 + X.R() * .06; put(prod, -sd * .25 + (X.R() - .5) * W * .45, 1.3 + (X.R() - .5) * .25, 1.0 + h / 2, w, h, w); col.push(PAL[(X.R() * PAL.length) | 0]); }
      put(tube, 0, D * .5, sh.oh - .06, Math.min(1.2, W * .5), .05, .08);
      // classic Peruvian bodega: an iron grille across the front with a selling window, snacks clipped to the bars, a freezer, a gas cylinder outside
      sh.reja = (sh.k * 37 + 11) % 100 < 55;
      if (sh.reja) { const top = sh.oh - .02, win0 = .95, win1 = 1.75, ww = Math.min(1.3, W * .45);
        for (let s = -W / 2 + .05; s <= W / 2 - .04; s += .13) { const inWin = Math.abs(s) < ww / 2; if (inWin) { put(bars, s, .05, win0 / 2, .025, win0, .025); put(bars, s, .05, (win1 + top) / 2, .025, top - win1, .025); } else put(bars, s, .05, top / 2, .025, top, .025); }
        for (const y of [.08, win0, win1, top - .03]) put(bars, 0, .05, y, W - .06, .04, .04);
        put(cnt, 0, .3, win0 - .02, ww + .2, .05, .42); // window sill
        for (let k = 0; k < 7; k++) { const s = -W / 2 + .3 + k * (W - .6) / 6; if (Math.abs(s) < ww / 2 + .05) continue; for (let j = 0; j < 6; j++) { put(snack, s, .1, top - .25 - j * .17, .13, .14, .03); scol.push(PAL[(sh.k * 5 + k * 3 + j) % PAL.length]); } }
        const fs = (sh.k % 2 ? 1 : -1) * (W / 2 - .55); put(frz, fs, .75, .42, .85, .84, .62);
        const c = at(0, .05, 0), ex = Math.abs(ux) * W / 2 + Math.abs(nx) * .08, ez = Math.abs(uz) * W / 2 + Math.abs(nz) * .08; addB({ x0: c.x - ex, x1: c.x + ex, z0: c.z - ez, z1: c.z + ez, h: top, inner: 1 }); }
      if (sh.k % 3 === 0) put(gas, (sh.k % 2 ? -1 : 1) * (W / 2 + .25), -.35, .32, .32, .64, .32);
      if (sh.k % 4 === 1) { put(board, (sh.k % 2 ? 1 : -1) * (W / 2 + .3), -.55, .45, .55, .8, .06); sh.board = 1; }
    }
    const box = new THREE.BoxGeometry(1, 1, 1);
    const mk = (arr, mat, colors) => { const im = new THREE.InstancedMesh(box, mat, arr.length); arr.forEach((m, i) => im.setMatrixAt(i, m)); if (colors) { const c = new THREE.Color(); colors.forEach((h, i) => im.setColorAt(i, c.setHex(h))); } im.receiveShadow = true; im.frustumCulled = false; scene.add(im); return im; };
    mk(prod, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .55, emissive: 0x332a1c, emissiveIntensity: 1 }), col);
    mk(plank, M.wood); mk(cnt, new THREE.MeshStandardMaterial({ color: 0x6a4a2e, roughness: .6, emissive: 0x2a1a0a, emissiveIntensity: .6 }));
    mk(tube, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf4fbff, emissiveIntensity: 4 }));
    if (bars.length) mk(bars, new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: .5, metalness: .6 }));
    if (snack.length) mk(snack, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .35, emissive: 0x2a2010, emissiveIntensity: .8 }), scol);
    if (frz.length) { const fc = X.cv(256, 256), g = fc.getContext('2d'); g.fillStyle = '#f4f6f8'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#d0202a'; g.fillRect(0, 70, 256, 70); g.fillStyle = '#fff'; g.font = '900 48px Impact, sans-serif'; g.textAlign = 'center'; g.fillText('HELADOS', 128, 122); g.fillStyle = '#1e5fb0'; g.fillRect(0, 150, 256, 18);
      mk(frz, new THREE.MeshStandardMaterial({ map: X.mkTex(fc), roughness: .35 })); }
    if (gas.length) mk(gas, new THREE.MeshStandardMaterial({ color: 0x1f5fbf, roughness: .4, metalness: .3 }));
    if (board.length) { const bc = X.cv(256, 384), g = bc.getContext('2d'); g.fillStyle = '#5a3a1e'; g.fillRect(0, 0, 256, 384); g.fillStyle = '#20302a'; g.fillRect(14, 14, 228, 356); g.fillStyle = '#f4f0e0'; g.textAlign = 'center'; g.font = 'bold 46px "Comic Sans MS", cursive';
      g.fillText('HAY', 128, 80); g.fillText('PAN', 128, 130); g.fillStyle = '#ffd24a'; g.fillText('HAY', 128, 210); g.fillText('GAS', 128, 260); g.fillStyle = '#9fe0a0'; g.font = 'bold 34px "Comic Sans MS", cursive'; g.fillText('Recargas', 128, 330);
      mk(board, new THREE.MeshStandardMaterial({ map: X.mkTex(bc), roughness: .9 })); }
    // a proper sign board over every walk-in shop: agents, a 24 h market, pollería, chifa, botica…
    const SM = X.BRANDS.map(b => new THREE.MeshStandardMaterial({ map: X.mkTex(X.signCanvas(b)), roughness: .6, emissive: 0xffffff, emissiveIntensity: .12, emissiveMap: null }));
    for (const m of SM) m.emissiveMap = m.map;
    const sg = new THREE.PlaneGeometry(1, 1);
    const BI = X.BRANDS.map((b, i) => i), BOD = BI.filter(i => X.BRANDS[i].bod), CORP = BI.filter(i => X.BRANDS[i].core), LOC = BI.filter(i => !X.BRANDS[i].bod && !X.BRANDS[i].core); let nCorp = 0, nLoc = 0; // running counters: every brand comes round in turn
    SHOPS.forEach((sh, i) => { const corp = !sh.reja && (inCore(sh.ox, sh.oz) ? i % 4 !== 3 : zoneOf(sh.ox, sh.oz) === 0 ? i % 3 === 0 : i % 7 === 0), bi = sh.reja ? BOD[(i * 5 + 1) % BOD.length] : corp ? CORP[(nCorp++ * 5 + 1) % CORP.length] : LOC[(nLoc++ * 5 + 2) % LOC.length]; /* banks, pharmacies, phone shops in the centre; local trades in the barrios */ const m = new THREE.Mesh(sg, SM[bi]); const w = Math.min(3.4, sh.w * .95);
      m.scale.set(w, w * 112 / 512, 1); m.position.set(sh.ox - sh.nx * .07, sh.y + sh.oh + w * 112 / 1024 + .06, sh.oz - sh.nz * .07);
      m.lookAt(m.position.x - sh.nx, m.position.y, m.position.z - sh.nz); scene.add(m); sh.brand = X.BRANDS[bi]; });
    // big stores (supermarkets, home centres): one wide sign over the ground floor of a long front facing an avenue, spread out over the city
    { const BG = X.BIGS.map(b => new THREE.MeshStandardMaterial({ map: X.mkTex(X.bigSignCanvas(b)), roughness: .6, emissive: 0xffffff, emissiveIntensity: .1 })), used = [], sg2 = new THREE.PlaneGeometry(1, 1);
      const avenue = (x, z) => XL.some(L => L.w >= 14 && Math.abs(x - L.c) < L.w / 2) || ZL.some(L => L.w >= 14 && Math.abs(z - L.c) < L.w / 2);
      for (const F of fronts) { if (used.length >= 8) break; const mx = (F.A[0] + F.B[0]) / 2, mz = (F.A[1] + F.B[1]) / 2, len = Math.hypot(F.B[0] - F.A[0], F.B[1] - F.A[1]);
        if (len < 9 || F.portal || F.zone > 1 || F.brick || inCore(mx, mz) || !avenue(mx + F.nx * 4, mz + F.nz * 4)) continue;
        if (used.some(u => Math.hypot(u[0] - mx, u[1] - mz) < 170) || SHOPS.some(q => Math.hypot(q.ox - mx, q.oz - mz) < len / 2 + 1)) continue;
        const w = Math.min(7, len * .8), h = w * 192 / 1024, m = new THREE.Mesh(sg2, BG[used.length % BG.length]); m.scale.set(w, h, 1);
        m.position.set(mx + F.nx * .07, F.fh0 - h / 2 - .05, mz + F.nz * .07); m.lookAt(m.position.x + F.nx, m.position.y, m.position.z + F.nz); scene.add(m); used.push([mx, mz]); }
      spots.bigStores = used; }
    // sidewalk A-frame chalkboards with the day's menu in front of eateries (and some other shops: "hay menú")
    const MK = Object.keys(X.MENUS), MM = MK.map((k, j) => new THREE.MeshStandardMaterial({ map: X.mkTex(X.menuCanvas(X.MENUS[k], j)), roughness: .95 })), wood = new THREE.MeshStandardMaterial({ color: 0x5a3a1e, roughness: .9 });
    const pg = new THREE.BoxGeometry(.62, .95, .03), lg = new THREE.BoxGeometry(.04, .98, .04); let nb = 0;
    SHOPS.forEach(sh => { const k = MK.includes(sh.brand.menu || sh.brand.t) ? (sh.brand.menu || sh.brand.t) : ((sh.k * 13 + 5) % 4 === 0 && !sh.reja ? 'menu' : null); if (!k) return;
      const off = ((sh.k % 2) ? 1 : -1) * Math.min(1.6, sh.w * .5 + .1), x = sh.ox - sh.nx * 1.15 + sh.ux * off, z = sh.oz - sh.nz * 1.15 + sh.uz * off, y = sh.y;
      const G = new THREE.Group(); G.position.set(x, y, z); G.rotation.y = Math.atan2(-sh.nx, -sh.nz) + ((sh.k % 3) - 1) * .25; const mat = [wood, wood, wood, wood, MM[MK.indexOf(k)], wood];
      for (const sd of [1, -1]) { const p = new THREE.Mesh(pg, mat); p.position.set(0, .46, sd * .17); p.rotation.x = sd * .19; if (sd < 0) p.rotation.y = Math.PI; p.castShadow = true; G.add(p);
        for (const lx of [-.31, .31]) { const l = new THREE.Mesh(lg, wood); l.position.set(lx, .47, sd * .18); l.rotation.x = sd * .19; G.add(l); } }
      scene.add(G); addB({ x0: x - .38, x1: x + .38, z0: z - .38, z1: z + .38, h: 1, low: 1 }); nb++; });
    console.log('menu boards', nb);
  }
  // terrain: detailed core + coarse apron
  for (const [S, N, cx, drop] of [[2300, 230, C, 0], [7000, 150, C, .6]]) {
    const g = new THREE.PlaneGeometry(S, S, N, N); g.rotateX(-Math.PI / 2); g.translate(cx, 0, cx);
    const p = g.attributes.position, col = []; const uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), h = hgt(x, z); p.setY(i, h - (h < .2 ? .05 : 0) - drop); const k = Math.min(1, Math.max(0, h / 60)); const rock = Math.min(1, Math.max(0, (h - 80) / 120)); col.push(.55 + k * .25 - rock * .2, .5 + k * .2 - rock * .15, .38 + k * .1); uv.setXY(i, x / 8, z / 8); }
    g.computeVertexNormals();
    { // painted hillsides: fresh grass on the flats, dry ichu-yellow on the shoulders, warm grey rock on the steep faces (sharp bands, like a painted background)
      const nm = g.attributes.normal, ss = (a, b, t) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), ny = nm.getY(i), h = p.getY(i) + drop, wob = .05 * Math.sin(x * .07 + z * .05) + .04 * Math.sin(x * .023 - z * .031);
        const blob = Math.sin(x * .011 + 1.3) * Math.sin(z * .013 - .7) + .5 * Math.sin(x * .029 - z * .021), dry = ss(.15, .45, blob) * ss(5, 16, h), rk = ss(.84, .78, ny + wob * .5) * ss(5, 14, h), j = i * 3;
        const r0 = col[j], g0 = col[j + 1], b0 = col[j + 2];
        col[j] = r0 + (1.05 - r0) * dry; col[j + 1] = g0 + (.86 - g0) * dry; col[j + 2] = b0 + (.62 - b0) * dry; // ichu
        col[j] += (1.28 - col[j]) * rk; col[j + 1] += (.98 - col[j + 1]) * rk; col[j + 2] += (1.55 - col[j + 2]) * rk; } } // rock (grass texture × this ≈ warm grey)
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const m = new THREE.Mesh(g, M.terrain); m.receiveShadow = !drop; m.userData.terrain = true; scene.add(m);
  }
  // world bounds
  for (const [x0, z0, x1, z1] of [[-20, -20, 0, 2020], [2000, -20, 2020, 2020], [-20, -20, 2020, 0], [-20, 2000, 2020, 2020]]) addB({ x0, z0, x1, z1, h: 50, inv: true });
  { const P = spots.plaza, Cs = spots.casa, F = spots.faculty, Mk = spots.mercado, m1 = spots.mono1;
    if (P) addFlat(P.x0, P.z0, P.x1, P.z1, 40); if (Cs) addFlat(Cs.x0 - 4, Cs.z0 - 7, Cs.x1 + 4, Cs.z1 + 2, 30);
    if (F) addFlat(F.x0 - 3, F.z0 - 3, F.x1 + 3, F.z1 + 4, 30); if (Mk) addFlat(Mk.x0, Mk.z0, Mk.x1, Mk.z1, 30);
    if (m1) addFlat(m1.x - 8, m1.z - 8, m1.x + 8, m1.z + 8, 20); }
  return { meshes };
}
