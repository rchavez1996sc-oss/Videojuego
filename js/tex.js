// Procedural painted textures for Umbral
import * as THREE from 'three';

let s = 1337;
export const reseed = v => { s = v; };
export const R = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const rr = (a, b) => a + R() * (b - a);
export const ri = (a, b) => Math.floor(rr(a, b + 1));
export const pk = a => a[Math.floor(R() * a.length)];
export const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export function sh(hex, k) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = n >> 8 & 255, b = n & 255;
  if (k < 0) { r *= 1 + k; g *= 1 + k; b *= 1 + k; } else { r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}
export function mkTex(c, o = {}) {
  const t = new THREE.CanvasTexture(c);
  if (o.srgb !== false) t.colorSpace = THREE.SRGBColorSpace;
  if (o.rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = o.aniso ?? 8;
  return t;
}
// normal map from luminance (height) of a canvas
export function normalMap(c, str = 3, wrap = true) {
  const w = c.width, h = c.height, d = c.getContext('2d').getImageData(0, 0, w, h).data;
  const L = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) L[i] = (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) / 255;
  const o = cv(w, h), oc = o.getContext('2d'), od = oc.createImageData(w, h), q = od.data;
  const at = (x, y) => { if (wrap) { x = (x + w) % w; y = (y + h) % h; } else { x = Math.max(0, Math.min(w - 1, x)); y = Math.max(0, Math.min(h - 1, y)); } return L[y * w + x]; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = at(x + 1, y) - at(x - 1, y), dy = at(x, y + 1) - at(x, y - 1);
    let nx = -dx * str, ny = dy * str, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const i = (y * w + x) * 4; q[i] = (nx * .5 + .5) * 255; q[i + 1] = (ny * .5 + .5) * 255; q[i + 2] = (nz * .5 + .5) * 255; q[i + 3] = 255;
  }
  oc.putImageData(od, 0, 0);
  return o;
}
export function speckle(g, x, y, w, h, n, dk = .18, lt = .07, sz = 2) {
  for (let i = 0; i < n; i++) { const z = .6 + R() * sz; g.fillStyle = R() < .55 ? `rgba(0,0,0,${R() * dk})` : `rgba(255,250,235,${R() * lt})`; g.fillRect(x + R() * w, y + R() * h, z, z); }
}
export function blotch(g, x, y, w, h, n, r0, r1, a) {
  for (let i = 0; i < n; i++) {
    const cx = x + R() * w, cy = y + R() * h, r = rr(r0, r1), gr = g.createRadialGradient(cx, cy, 0, cx, cy, r), dark = R() < .6;
    gr.addColorStop(0, dark ? `rgba(30,22,15,${a})` : `rgba(255,250,235,${a * .7})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
}
function clip(g, x, y, w, h, f) { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); f(); g.restore(); }

/* ---------------- FACADE ATLAS ---------------- */
export const T = 192, ACOLS = 10;
// columns: 0 G_win 1 G_winLit 2 G_door 3 G_shop 4 G_shopLit 5 G_blank 6 U_win 7 U_winLit 8 U_blank 9 G_graffiti
export const ROWS = [
  { st: 'col', c: '#ebe5d6', z: '#2f5a86', fr: '#2f5a3a' },
  { st: 'col', c: '#e2c78e', z: '#7a3424', fr: '#2b4a6e' },
  { st: 'col', c: '#cf9f7c', z: '#3e2f28', fr: '#e8e0cc' },
  { st: 'col', c: '#b7ccd3', z: '#24506a', fr: '#5a3a22' },
  { st: 'col', c: '#d9b0a2', z: '#5a2a2a', fr: '#2f5a3a' },
  { st: 'ado', c: '#b98e66', z: '#6a4a30', fr: '#4a3220' },
  { st: 'ado', c: '#cdb08a', z: '#3a5a6a', fr: '#3a5a6a' },
  { st: 'raw', c: '#9c7552', z: '#5a3e28', fr: '#3a2a1a' },
  { st: 'brk', c: '#b5562f', z: '#777', fr: '#8a8f96' },
  { st: 'brkp', c: '#2f8a7e', z: '#1f5a52', fr: '#8a8f96' },
  { st: 'brkp', c: '#d9b23a', z: '#8a5a1a', fr: '#8a8f96' },
];
const SIGNS = ['BODEGA', 'ABARROTES', 'POLLERÍA', 'FERRETERÍA', 'LIBRERÍA', 'BOTICA', 'PANADERÍA', 'CALDO DE GALLINA', 'FOTOCOPIAS', 'CABINAS', 'JUGUERÍA', 'MENÚ S/ 8', 'CHIFA', 'CEVICHERÍA', 'RECARGAS', 'AGENTE', 'SALCHIPAPAS', 'PICANTERÍA', 'LICORERÍA', 'ANTICUCHOS', 'MERCERÍA', 'BAZAR'];
const GRAF = ['PARO', '¡FUERA!', '¿DÓNDE ESTÁN?', 'NO NOS CALLARÁN', 'PARO REGIONAL', 'VERDAD', 'EL PUEBLO NO OLVIDA'];

function adobeBricks(g, x, y, w, h) { g.fillStyle = '#6a4c34'; g.fillRect(x, y, w, h); for (let yy = y, r = 0; yy < y + h; yy += 15, r++) for (let xx = x - (r % 2) * 22; xx < x + w; xx += 44) { g.fillStyle = sh('#957050', rr(-.18, .1)); g.fillRect(xx + 2, yy + 2, 40, 11.5); } speckle(g, x, y, w, h, w * h / 40, .25, .05, 2); }
function bricks(g, x, y, w, h, base) { g.fillStyle = '#7d7468'; g.fillRect(x, y, w, h); for (let yy = y, r = 0; yy < y + h; yy += 7, r++) for (let xx = x - (r % 2) * 9; xx < x + w; xx += 18) { g.fillStyle = sh(base, rr(-.24, .12)); g.fillRect(xx + 1, yy + 1, 16.5, 5.4); } speckle(g, x, y, w, h, w * h / 60, .2, .05, 1.5); }

function wall(g, x, y, row, ground) {
  const r = ROWS[row], st = r.st;
  if (st === 'brk' || st === 'brkp') {
    bricks(g, x, y, T, T, '#b5562f');
    if (st === 'brkp') { // painted front, peeling
      clip(g, x, y + (ground ? T * .05 : 0), T, T, () => { g.fillStyle = r.c; g.fillRect(x, y, T, T); blotch(g, x, y, T, T, 18, 6, 30, .08); for (let i = 0; i < 10; i++) { g.save(); g.globalCompositeOperation = 'destination-out'; g.restore(); } });
      for (let i = 0; i < 9; i++) { const px = x + rr(0, T - 30), py = y + rr(0, T - 20); clip(g, px, py, rr(10, 34), rr(6, 22), () => bricks(g, x, y, T, T, '#b5562f')); }
    }
    // concrete frame
    g.fillStyle = '#8d8a84'; g.fillRect(x, y, 11, T); g.fillRect(x + T - 11, y, 11, T); g.fillRect(x, y, T, 13);
    blotch(g, x, y, 11, T, 3, 4, 10, .15); blotch(g, x + T - 11, y, 11, T, 3, 4, 10, .15);
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, y + 13, T, 3);
    return;
  }
  if (st === 'raw') { adobeBricks(g, x, y, T, T); g.fillStyle = 'rgba(70,50,35,.25)'; g.fillRect(x, y, T, T); }
  else {
    g.fillStyle = r.c; g.fillRect(x, y, T, T);
    blotch(g, x, y, T, T, 30, 8, 46, st === 'ado' ? .09 : .06);
    speckle(g, x, y, T, T, 700, .12, .06, 1.6);
    if (st === 'ado') for (let i = 0; i < 2; i++) { const pw = rr(30, 70), ph = rr(18, 44); rr(6, T - pw - 6); rr(20, T - ph - 30); rr(-.3, .3); adobeBricks(cv(1, 1).getContext('2d'), 0, 0, pw + 40, ph + 20); } // exposed-adobe patches no longer drawn (the same tile repeats on every bay, so they read as rows of dark ovals); the draws stay so the city's random sequence is unchanged
  }
  for (let i = 0; i < 6; i++) { const sx = x + R() * T, len = rr(18, T * .75), gr = g.createLinearGradient(0, y, 0, y + len); gr.addColorStop(0, 'rgba(45,38,30,.07)'); gr.addColorStop(1, 'rgba(45,38,30,0)'); g.fillStyle = gr; g.fillRect(sx, y, rr(2, 8), len); }
  // cracks
  g.strokeStyle = 'rgba(40,30,22,.35)'; g.lineWidth = 1; for (let i = 0; i < 2; i++) { let cx = x + R() * T, cy = y + R() * T; g.beginPath(); g.moveTo(cx, cy); for (let k = 0; k < 5; k++) { cx += rr(-8, 8); cy += rr(4, 12); g.lineTo(cx, cy); } g.stroke(); }
  if (ground) { // zocalo
    const zy = y + T * .8; g.fillStyle = r.z; g.fillRect(x, zy, T, T * .2);
    blotch(g, x, zy, T, T * .2, 8, 4, 16, .14);
    g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x, zy, T, 2);
    for (let i = 0; i < 6; i++) { g.fillStyle = r.c; g.beginPath(); g.ellipse(x + R() * T, zy + rr(0, 6), rr(3, 9), rr(2, 5), 0, 0, 7); g.fill(); }
    const gr = g.createLinearGradient(0, y + T - 18, 0, y + T); gr.addColorStop(0, 'rgba(30,22,14,0)'); gr.addColorStop(1, 'rgba(30,22,14,.55)'); g.fillStyle = gr; g.fillRect(x, y + T - 18, T, 18);
  } else { // cornice
    g.fillStyle = sh(r.c, .12); g.fillRect(x, y, T, 7); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x, y + 7, T, 4);
  }
}
function win(g, e, x, y, w, h, o) {
  const st = o.st;
  g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(x - 5, y - 5, w + 10, h + 10);
  if (o.lit) {
    const warm = o.cool ? ['#e8f0ff', '#9ab0d0'] : ['#ffd894', '#d4843a'];
    for (const c of [g, e]) { const gr = c.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, warm[0]); gr.addColorStop(1, warm[1]); c.fillStyle = gr; c.fillRect(x, y, w, h); }
    // curtains / silhouettes
    for (const [c, k] of [[g, 1], [e, .55]]) {
      c.fillStyle = o.cool ? `rgba(40,50,70,${.5 * k})` : `rgba(110,40,25,${.6 * k})`;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + w * .32, y); c.quadraticCurveTo(x + w * .18, y + h * .6, x + w * .26, y + h); c.lineTo(x, y + h); c.fill();
      c.beginPath(); c.moveTo(x + w, y); c.lineTo(x + w * .7, y); c.quadraticCurveTo(x + w * .84, y + h * .6, x + w * .76, y + h); c.lineTo(x + w, y + h); c.fill();
      if (R() < .3) { c.fillStyle = `rgba(30,20,15,${.7 * k})`; c.beginPath(); c.arc(x + w * .5, y + h * .55, w * .1, 0, 7); c.fill(); c.fillRect(x + w * .38, y + h * .66, w * .24, h * .4); }
    }
  } else {
    const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#26344a'); gr.addColorStop(1, '#0b1018'); g.fillStyle = gr; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(160,190,230,.12)'; g.beginPath(); g.moveTo(x + w * .2, y); g.lineTo(x + w * .45, y); g.lineTo(x + w * .1, y + h); g.lineTo(x, y + h * .8); g.fill();
  }
  g.strokeStyle = o.fr; g.lineWidth = st === 'brk' ? 3 : 5; g.strokeRect(x, y, w, h);
  g.lineWidth = st === 'brk' ? 2 : 3; g.beginPath(); g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h); g.moveTo(x, y + h * .38); g.lineTo(x + w, y + h * .38); g.stroke();
  e.fillStyle = '#000'; e.fillRect(x + w / 2 - 1.5, y, 3, h); e.fillRect(x, y + h * .38 - 1.5, w, 3);
  if (o.reja) { for (const c of [g, e]) { c.strokeStyle = c === g ? '#151515' : '#000'; c.lineWidth = 2.2; c.beginPath(); for (let i = 1; i < 6; i++) { c.moveTo(x + i * w / 6, y - 2); c.lineTo(x + i * w / 6, y + h + 2); } c.moveTo(x - 2, y + h * .3); c.lineTo(x + w + 2, y + h * .3); c.moveTo(x - 2, y + h * .75); c.lineTo(x + w + 2, y + h * .75); c.stroke(); } }
  if (o.shut) { g.fillStyle = o.fr; g.fillRect(x - w * .42, y, w * .36, h); g.fillRect(x + w * 1.06, y, w * .36, h); g.fillStyle = 'rgba(0,0,0,.25)'; for (const sx of [x - w * .42, x + w * 1.06]) { for (let k = 0; k < 4; k++) g.fillRect(sx + 3, y + 4 + k * h / 4, w * .3, 2); } }
  // sill
  g.fillStyle = st === 'brk' || st === 'brkp' ? '#9a9790' : '#d8d0c0'; g.fillRect(x - 8, y + h + 3, w + 16, 6); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x - 8, y + h + 9, w + 16, 4);
  const gr2 = g.createLinearGradient(0, y + h + 12, 0, y + h + 50); gr2.addColorStop(0, 'rgba(40,32,24,.2)'); gr2.addColorStop(1, 'rgba(40,32,24,0)'); g.fillStyle = gr2; g.fillRect(x + w * .3, y + h + 12, w * .4, 38);
}
function door(g, e, x, y, row) {
  const r = ROWS[row], st = r.st, dw = T * .46, dh = T * .74, dx = x + (T - dw) / 2, dy = y + T - dh;
  if (st === 'col') { // stone portal
    g.fillStyle = '#a39a8a'; g.fillRect(dx - 14, dy - 22, dw + 28, dh + 22); speckle(g, dx - 14, dy - 22, dw + 28, dh + 22, 300, .2, .1, 2);
    g.fillStyle = 'rgba(0,0,0,.25)'; for (let i = 0; i < 6; i++) g.fillRect(dx - 14, dy - 22 + i * dh / 5, 14, 2), g.fillRect(dx + dw, dy - 22 + i * dh / 5, 14, 2);
    g.fillStyle = '#8f8676'; g.beginPath(); g.moveTo(dx - 16, dy - 22); g.lineTo(dx + dw / 2, dy - 40); g.lineTo(dx + dw + 16, dy - 22); g.fill();
  }
  g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(dx - 3, dy - 3, dw + 6, dh + 3);
  const wood = st === 'brk' || st === 'brkp' ? pk(['#3a5a7a', '#6a2a2a', '#2f4a3a', '#555']) : pk(['#4a2c18', '#5a3620', '#2d4a6a', '#3a5a3a']);
  g.fillStyle = wood; g.fillRect(dx, dy, dw, dh);
  if (st === 'brk' || st === 'brkp') { g.fillStyle = 'rgba(255,255,255,.08)'; for (let i = 0; i < 6; i++) g.fillRect(dx + 4, dy + 8 + i * 10, dw - 8, 3); g.strokeStyle = 'rgba(0,0,0,.4)'; g.strokeRect(dx + 4, dy + dh * .45, dw - 8, dh * .5); }
  else {
    for (let i = 0; i < dw; i += 6) { g.fillStyle = `rgba(0,0,0,${rr(.05, .2)})`; g.fillRect(dx + i, dy, 1.5, dh); }
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(dx + dw / 2 - 1.5, dy, 3, dh);
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2; for (const ox of [dx + 6, dx + dw / 2 + 5]) { g.strokeRect(ox, dy + 10, dw / 2 - 11, dh * .38); g.strokeRect(ox, dy + 18 + dh * .4, dw / 2 - 11, dh * .45); }
    g.fillStyle = '#c9a24a'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(dx + 9 + i * (dw - 18) / 4, dy + dh * .45, 1.6, 0, 7); g.fill(); }
  }
  g.fillStyle = '#c9a24a'; g.fillRect(dx + dw / 2 + 4, dy + dh * .5, 3, 8);
  g.fillStyle = '#7f7a72'; g.fillRect(dx - 10, y + T - 6, dw + 20, 6);
}
function shop(g, e, x, y, row, lit) {
  const r = ROWS[row], sw = T * .84, sx = x + (T - sw) / 2, sy = y + T * .3, shh = T * .7;
  // sign band
  g.fillStyle = pk(['#c9302c', '#1f5fa0', '#e0b030', '#2f8a4a', '#efe6cf']); g.fillRect(sx, y + T * .1, sw, T * .16);
  const txt = pk(SIGNS); g.font = 'bold 22px Impact, "Arial Narrow", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = g.fillStyle === '#efe6cf' ? '#a51d1d' : '#fff8e6'; g.fillText(txt, x + T / 2, y + T * .18, sw - 8);
  if (lit) { e.fillStyle = 'rgba(255,230,180,.35)'; e.fillRect(sx, y + T * .1, sw, T * .16); }
  if (lit) {
    for (const c of [g, e]) { const gr = c.createLinearGradient(0, sy, 0, sy + shh); gr.addColorStop(0, '#fff2c8'); gr.addColorStop(1, '#d9a050'); c.fillStyle = gr; c.fillRect(sx, sy, sw, shh); }
    // shelves with goods
    for (let k = 0; k < 4; k++) {
      const yy = sy + 10 + k * 26; g.fillStyle = '#6a4a2a'; g.fillRect(sx + 6, yy + 18, sw - 12, 3); e.fillStyle = 'rgba(60,40,20,1)'; e.fillRect(sx + 6, yy + 18, sw - 12, 3);
      for (let i = sx + 8; i < sx + sw - 12; i += rr(5, 9)) { const c2 = pk(['#c0392b', '#f1c40f', '#27ae60', '#2980b9', '#e67e22', '#ecf0f1', '#8e44ad']), hh = rr(8, 17); g.fillStyle = c2; g.fillRect(i, yy + 18 - hh, 4, hh); e.fillStyle = sh(c2, -.45); e.fillRect(i, yy + 18 - hh, 4, hh); }
    }
    g.fillStyle = 'rgba(40,25,15,.85)'; g.fillRect(sx + sw * .3, sy + shh * .62, sw * .4, shh * .38); e.fillStyle = '#100a06'; e.fillRect(sx + sw * .3, sy + shh * .62, sw * .4, shh * .38);
  } else if (r.st === 'brk' || r.st === 'brkp') {
    g.fillStyle = '#7d8086'; g.fillRect(sx, sy, sw, shh); for (let i = 0; i < shh; i += 5) { g.fillStyle = i % 10 ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.25)'; g.fillRect(sx, sy + i, sw, 2); }
    blotch(g, sx, sy, sw, shh, 6, 5, 20, .15);
    g.fillStyle = pk(['#d33', '#222', '#36c', '#2a2']); g.font = 'italic bold 18px Impact, sans-serif'; g.save(); g.translate(sx + sw / 2, sy + shh * .5); g.rotate(rr(-.2, .1)); g.fillText(pk(['JHK', 'PARO', 'ZK', 'LOS DEL CERRO', 'R&M']), 0, 0); g.restore();
  } else {
    g.fillStyle = '#4a2c18'; g.fillRect(sx + 10, sy, sw - 20, shh); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(sx + sw / 2 - 1, sy, 2, shh); for (let i = 0; i < sw - 20; i += 7) { g.fillStyle = `rgba(0,0,0,${rr(.05, .2)})`; g.fillRect(sx + 10 + i, sy, 1.5, shh); }
  }
  g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(sx - 3, sy - 3, sw + 6, 3);
}
function graffiti(g, x, y) {
  for (let i = 0; i < ri(1, 3); i++) { // posters
    const px = x + rr(8, T - 60), py = y + rr(30, T * .55), pw = rr(36, 54), ph = rr(46, 66);
    g.fillStyle = pk(['#efe6cf', '#f2d24a', '#e8e8e8', '#e05a3a']); g.fillRect(px, py, pw, ph);
    g.fillStyle = '#222'; for (let k = 0; k < 5; k++) g.fillRect(px + 4, py + 8 + k * 9, pw * rr(.5, .9), 3);
    g.fillStyle = '#b3261e'; g.fillRect(px + 4, py + 3, pw - 8, 5);
    g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.moveTo(px + pw, py + ph); g.lineTo(px + pw - 12, py + ph); g.lineTo(px + pw, py + ph - 14); g.fill();
  }
  const t = pk(GRAF); g.font = 'bold 30px Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.save(); g.translate(x + T / 2, y + T * .6); g.rotate(rr(-.15, .1)); g.fillStyle = pk(['#b3161e', '#111', '#c22']); g.fillText(t, 0, 0, T - 12);
  g.fillRect(-20, 12, 2, rr(6, 18)); g.fillRect(14, 12, 2, rr(6, 18)); g.restore();
}
export function buildAtlas() {
  const AW = T * ACOLS, AH = T * ROWS.length, a = cv(AW, AH), e = cv(AW, AH), g = a.getContext('2d'), ge = e.getContext('2d');
  ge.fillStyle = '#000'; ge.fillRect(0, 0, AW, AH);
  for (let row = 0; row < ROWS.length; row++) {
    const r = ROWS[row], st = r.st, brick = st === 'brk' || st === 'brkp';
    for (let col = 0; col < ACOLS; col++) {
      const x = col * T, y = row * T, ground = [0, 1, 2, 3, 4, 5, 9].includes(col);
      clip(g, x, y, T, T, () => clip(ge, x, y, T, T, () => {
        wall(g, x, y, row, ground);
        const ww = brick ? T * .5 : st === 'col' ? T * .36 : T * .3, wh = brick ? T * .4 : st === 'col' ? T * .46 : T * .34;
        const o = { st, fr: r.fr, reja: ground && !brick, shut: st === 'col' && R() < .6, cool: brick && R() < .5 };
        if (col === 0 || col === 1) win(g, ge, x + (T - ww) / 2, y + T * .2, ww, wh, { ...o, lit: col === 1 });
        else if (col === 2) door(g, ge, x, y, row);
        else if (col === 3 || col === 4) shop(g, ge, x, y, row, col === 4);
        else if (col === 6 || col === 7) win(g, ge, x + (T - ww) / 2, y + T * .26, ww, wh * (st === 'col' ? 1.15 : 1), { ...o, reja: false, lit: col === 7 });
        else if (col === 9) graffiti(g, x, y);
        else if (col === 5 && R() < .5) { /* (meter box removed: repeated on every bay) */ }
        if (col === 8 && brick && R() < .5) { g.fillStyle = '#0d0f14'; g.fillRect(x + 14, y + 18, T - 28, T - 24); g.strokeStyle = '#6a4a3a'; g.lineWidth = 2; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(x + 20 + i * 30, y + 18); g.lineTo(x + 20 + i * 30, y - 2); g.stroke(); } }
        // cables
        if (R() < .35) { g.strokeStyle = 'rgba(10,10,10,.7)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y + rr(10, 40)); g.quadraticCurveTo(x + T / 2, y + rr(40, 70), x + T, y + rr(10, 40)); g.stroke(); }
      }));
    }
  }
  return { a, e, AW, AH };
}

/* ---------------- TILEABLE MATERIAL TEXTURES ---------------- */
export function roofTiles() {
  const c = cv(512, 512), g = c.getContext('2d'); g.fillStyle = '#4a1e12'; g.fillRect(0, 0, 512, 512);
  const tw = 46, th = 74;
  for (let r = 0; r < 512 / th + 1; r++) for (let i = -1; i < 512 / tw + 1; i++) {
    const x = i * tw + (r % 2) * tw / 2 + rr(-2, 2), y = r * th - 10, base = pk(['#9e4a2c', '#a8552f', '#8f3f26', '#b25e36', '#94442a', '#7d3a22']);
    const gr = g.createLinearGradient(x, 0, x + tw, 0); gr.addColorStop(0, sh(base, -.45)); gr.addColorStop(.35, sh(base, .15)); gr.addColorStop(.6, base); gr.addColorStop(1, sh(base, -.5));
    g.fillStyle = gr; g.beginPath(); g.moveTo(x + 2, y); g.lineTo(x + tw - 2, y); g.lineTo(x + tw - 1, y + th); g.quadraticCurveTo(x + tw / 2, y + th + 8, x + 1, y + th); g.fill();
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + 1, y + th - 2, tw - 2, 4);
  }
  for (let r = 0; r < 512 / th + 1; r++) for (let x = 0; x < 512; x += 512 / 11) { if (R() < .5) continue; }
  speckle(g, 0, 0, 512, 512, 2500, .25, .05, 2);
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${200 + R() * 40},${150 + R() * 40},40,${rr(.15, .4)})`; g.beginPath(); g.arc(R() * 512, R() * 512, rr(1, 5), 0, 7); g.fill(); }
  blotch(g, 0, 0, 512, 512, 20, 20, 80, .12);
  return c;
}
export function calamina() {
  const c = cv(256, 256), g = c.getContext('2d');
  for (let x = 0; x < 256; x++) { const k = Math.sin(x / 256 * Math.PI * 2 * 12); const v = 120 + k * 40; g.fillStyle = `rgb(${v},${v + 4},${v + 8})`; g.fillRect(x, 0, 1, 256); }
  for (let i = 0; i < 18; i++) { const x = R() * 256, y = R() * 256, r = rr(8, 40), gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(140,60,20,.55)'); gr.addColorStop(1, 'rgba(140,60,20,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
  speckle(g, 0, 0, 256, 256, 800, .2, .08, 1.5);
  g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(0, 126, 256, 3);
  return c;
}
export function concrete(base = '#8a867e', n = 512) {
  const c = cv(n, n), g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, n, n);
  blotch(g, 0, 0, n, n, 40, 20, 90, .1); speckle(g, 0, 0, n, n, n * n / 60, .2, .08, 2);
  g.strokeStyle = 'rgba(30,25,20,.35)'; g.lineWidth = 1; for (let i = 0; i < 8; i++) { let x = R() * n, y = R() * n; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += rr(-20, 20); y += rr(-20, 20); g.lineTo(x, y); } g.stroke(); }
  return c;
}
export function cobble() { // river-stone paving
  const n = 512, c = cv(n, n), g = c.getContext('2d'); g.fillStyle = '#2a2622'; g.fillRect(0, 0, n, n);
  const cell = 26;
  for (let y = 0; y < n + cell; y += cell * .8) for (let x = 0; x < n + cell; x += cell) {
    const cx = x + rr(-5, 5) + ((y / (cell * .8)) % 2) * cell / 2, cy = y + rr(-4, 4), rx = rr(9, 14), ry = rr(7, 11), base = pk(['#6e665c', '#7a7064', '#5e584f', '#837a6c', '#6a6255', '#73695a']);
    for (const ox of [0, -n, n]) for (const oy of [0, -n, n]) {
      const gr = g.createRadialGradient(cx + ox - rx * .3, cy + oy - ry * .4, 1, cx + ox, cy + oy, rx * 1.1); gr.addColorStop(0, sh(base, .25)); gr.addColorStop(.7, base); gr.addColorStop(1, sh(base, -.45));
      g.fillStyle = gr; g.beginPath(); g.ellipse(cx + ox, cy + oy, rx, ry, rr(-.5, .5), 0, 7); g.fill();
    }
  }
  speckle(g, 0, 0, n, n, 3000, .2, .05, 1.5);
  return c;
}
export function laja() { // plaza flagstones
  const n = 512, c = cv(n, n), g = c.getContext('2d'); g.fillStyle = '#3a3530'; g.fillRect(0, 0, n, n);
  for (let y = 0, r = 0; y < n; y += 64, r++) for (let x = -(r % 2) * 48; x < n; x += 96) { const base = pk(['#8a8174', '#7e766a', '#958b7c', '#857c6f']); g.fillStyle = base; g.fillRect(x + 2, y + 2, 92, 60); blotch(g, x, y, 96, 64, 4, 6, 24, .12); }
  speckle(g, 0, 0, n, n, 4000, .2, .07, 1.5); return c;
}
export function asphalt() {
  const n = 512, c = cv(n, n), g = c.getContext('2d'); g.fillStyle = '#2c2b2d'; g.fillRect(0, 0, n, n);
  speckle(g, 0, 0, n, n, 26000, .3, .09, 1.5); blotch(g, 0, 0, n, n, 25, 20, 80, .1);
  for (let i = 0; i < 4; i++) { g.fillStyle = sh('#2c2b2d', rr(-.25, .15)); g.fillRect(R() * n, R() * n, rr(30, 90), rr(20, 70)); }
  g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 1.2; for (let i = 0; i < 10; i++) { let x = R() * n, y = R() * n; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 10; k++) { x += rr(-14, 14); y += rr(-14, 14); g.lineTo(x, y); } g.stroke(); }
  return c;
}
export function vereda() {
  const n = 512, c = concrete('#8e897f', n), g = c.getContext('2d'); g.fillStyle = 'rgba(0,0,0,.35)'; for (let i = 0; i <= n; i += 128) { g.fillRect(i - 1, 0, 2, n); g.fillRect(0, i - 1, n, 2); } return c;
}
export function dirt() {
  const n = 512, c = cv(n, n), g = c.getContext('2d'); g.fillStyle = '#5b4a36'; g.fillRect(0, 0, n, n); blotch(g, 0, 0, n, n, 50, 20, 70, .12); speckle(g, 0, 0, n, n, 20000, .28, .1, 2);
  for (let i = 0; i < 300; i++) { const x = R() * n, y = R() * n, r = rr(1.5, 4); g.fillStyle = pk(['#7a6a58', '#6a5c4c', '#8a7a66']); g.beginPath(); g.ellipse(x, y, r, r * .7, 0, 0, 7); g.fill(); }
  return c;
}
export function grass() {
  const n = 512, c = cv(n, n), g = c.getContext('2d'); g.fillStyle = '#4a4a2c'; g.fillRect(0, 0, n, n); blotch(g, 0, 0, n, n, 60, 20, 80, .12);
  for (let i = 0; i < 9000; i++) { const x = R() * n, y = R() * n, l = rr(4, 12); g.strokeStyle = pk(['#7a7440', '#8a8448', '#5a5a30', '#6a7038', '#a09a5a', '#4a5228']); g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + rr(-3, 3), y - l); g.stroke(); }
  return c;
}
export function stoneBlocks() { // cathedral ashlar
  const n = 512, c = cv(n, n), g = c.getContext('2d'); g.fillStyle = '#4a4440'; g.fillRect(0, 0, n, n);
  for (let y = 0, r = 0; y < n; y += 42, r++) for (let x = -(r % 2) * 40; x < n; x += 80) { const b = pk(['#8d8476', '#968d7e', '#82796c', '#9a9182', '#8a8070']); const gr = g.createLinearGradient(0, y, 0, y + 40); gr.addColorStop(0, sh(b, .12)); gr.addColorStop(1, sh(b, -.15)); g.fillStyle = gr; g.fillRect(x + 2, y + 2, 76, 38); blotch(g, x, y, 80, 42, 3, 5, 20, .1); }
  speckle(g, 0, 0, n, n, 6000, .25, .08, 1.5); return c;
}
export function wood(base = '#5a3a22') {
  const n = 256, c = cv(n, n), g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 160; i++) { g.strokeStyle = `rgba(0,0,0,${rr(.04, .18)})`; g.lineWidth = rr(.5, 2); g.beginPath(); const y = R() * n; g.moveTo(0, y); g.bezierCurveTo(n * .3, y + rr(-6, 6), n * .7, y + rr(-6, 6), n, y); g.stroke(); }
  for (let y = 0; y < n; y += 32) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, y, n, 2); }
  return c;
}
export function balcon() { // enclosed wooden balcony front (cajón)
  const c = cv(512, 256), g = c.getContext('2d'), w = 512, h = 256, base = pk(['#4a2a16', '#3a2414', '#2c3a2a', '#5a3018']);
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < w; i += 4) { g.fillStyle = `rgba(0,0,0,${rr(0, .12)})`; g.fillRect(i, 0, 2, h); }
  g.fillStyle = sh(base, .15); g.fillRect(0, 0, w, 14); g.fillRect(0, h - 26, w, 26); g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(0, 14, w, 4);
  const n = 4, pw = w / n;
  for (let i = 0; i < n; i++) {
    const x = i * pw + 10, y = 26, ww = pw - 20, hh = h * .52;
    g.fillStyle = '#0d1016'; g.fillRect(x, y, ww, hh);
    g.strokeStyle = sh(base, .2); g.lineWidth = 2; for (let k = -hh; k < ww; k += 9) { g.beginPath(); g.moveTo(x + k, y); g.lineTo(x + k + hh, y + hh); g.moveTo(x + k + hh, y); g.lineTo(x + k, y + hh); g.stroke(); }
    g.strokeStyle = sh(base, -.3); g.lineWidth = 6; g.strokeRect(x, y, ww, hh);
    g.fillStyle = sh(base, .1); g.fillRect(x, y + hh + 10, ww, h - hh - 46); g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 2; g.strokeRect(x + 6, y + hh + 16, ww - 12, h - hh - 58);
  }
  speckle(g, 0, 0, w, h, 2000, .2, .05, 1.5); return c;
}
export function ceilingBeams() {
  const c = cv(256, 256), g = c.getContext('2d'); g.fillStyle = '#c9b99a'; g.fillRect(0, 0, 256, 256); blotch(g, 0, 0, 256, 256, 12, 10, 40, .08);
  for (let x = 0; x < 256; x += 64) { const gr = g.createLinearGradient(x, 0, x + 22, 0); gr.addColorStop(0, '#3a2414'); gr.addColorStop(.5, '#6a4426'); gr.addColorStop(1, '#2a180c'); g.fillStyle = gr; g.fillRect(x, 0, 22, 256); }
  return c;
}
export function interiorWall(z = '#2f5a86', base = '#e6dcc6') {
  const c = cv(256, 256), g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 256, 256); blotch(g, 0, 0, 256, 256, 18, 10, 50, .06); speckle(g, 0, 0, 256, 256, 1500, .1, .05, 1.5);
  g.globalAlpha = .88; g.fillStyle = base; g.fillRect(0, 0, 256, 256); g.globalAlpha = 1; // painted plaster: the grime above is only a faint breath now
  const lg = g.createLinearGradient(0, 0, 0, 190); lg.addColorStop(0, 'rgba(255,250,235,.25)'); lg.addColorStop(1, 'rgba(120,90,60,.08)'); g.fillStyle = lg; g.fillRect(0, 0, 256, 190);
  g.fillStyle = z; g.fillRect(0, 190, 256, 66); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, 190, 256, 4); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, 252, 256, 4); return c;
}
export function floorTiles() {
  const c = cv(256, 256), g = c.getContext('2d'); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#8a3a2a' : '#c9b9a0'; g.fillRect(x * 32, y * 32, 31, 31); } speckle(g, 0, 0, 256, 256, 2000, .2, .08, 1.5); blotch(g, 0, 0, 256, 256, 10, 10, 40, .1); return c;
}
export function stripes(a, b, n = 8) { const c = cv(256, 64), g = c.getContext('2d'); for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? a : b; g.fillRect(i * 256 / n, 0, 256 / n, 64); } speckle(g, 0, 0, 256, 64, 300, .15, .05, 1); return c; }
export function books() { const c = cv(256, 256), g = c.getContext('2d'); g.fillStyle = '#2a1a10'; g.fillRect(0, 0, 256, 256); for (let r = 0; r < 5; r++) { let x = 4; while (x < 250) { const w = rr(5, 12), h = rr(30, 44); g.fillStyle = pk(['#7a2f2f', '#2c5f8a', '#c8a050', '#3f6a3a', '#8a7a6a', '#5a3a6a', '#d8d0c0']); g.fillRect(x, r * 51 + 48 - h, w - 1, h); x += w; } g.fillStyle = '#4a3220'; g.fillRect(0, r * 51 + 48, 256, 3); } return c; }

/* ---------------- SKY / MOUNTAINS ---------------- */
export function sky() {
  const w = 2048, h = 1024, c = cv(w, h), g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, '#02040c'); gr.addColorStop(.38, '#081028'); gr.addColorStop(.5, '#1a2a4c'); gr.addColorStop(.52, '#121a30'); gr.addColorStop(1, '#05070c');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  // milky way
  g.save(); g.translate(w * .5, h * .25); g.rotate(-.35);
  for (let i = 0; i < 2200; i++) { const x = rr(-w * .7, w * .7), y = (R() + R() + R() - 1.5) * 70; g.fillStyle = `rgba(${170 + R() * 60},${170 + R() * 60},255,${R() * .05})`; g.beginPath(); g.arc(x, y, rr(4, 20), 0, 7); g.fill(); }
  g.restore();
  for (let i = 0; i < 5000; i++) { const y = Math.pow(R(), 1.6) * h * .5, x = R() * w, a = R() * .9 * (1 - y / (h * .5)); g.fillStyle = `rgba(255,255,${220 + R() * 35},${a})`; const z = R() < .97 ? .7 : 1.6; g.fillRect(x, y, z, z); }
  // thin clouds near horizon
  for (let i = 0; i < 60; i++) { const x = R() * w, y = h * rr(.36, .48), rx = rr(60, 220), ry = rr(5, 16), gr2 = g.createRadialGradient(x, y, 0, x, y, rx); gr2.addColorStop(0, 'rgba(110,130,170,.13)'); gr2.addColorStop(1, 'rgba(110,130,170,0)'); g.fillStyle = gr2; g.save(); g.translate(x, y); g.scale(1, ry / rx); g.beginPath(); g.arc(0, 0, rx, 0, 7); g.fill(); g.restore(); }
  return c;
}
export function moon() {
  const n = 256, c = cv(n, n), g = c.getContext('2d'), gr = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  gr.addColorStop(0, 'rgba(220,230,255,.9)'); gr.addColorStop(.18, 'rgba(220,230,255,.85)'); gr.addColorStop(.2, 'rgba(160,180,230,.25)'); gr.addColorStop(1, 'rgba(120,140,200,0)'); g.fillStyle = gr; g.fillRect(0, 0, n, n);
  g.fillStyle = '#eef2ff'; g.beginPath(); g.arc(n / 2, n / 2, n * .17, 0, 7); g.fill();
  for (let i = 0; i < 14; i++) { const a = R() * 7, r = R() * n * .13; g.fillStyle = `rgba(150,160,190,${rr(.15, .4)})`; g.beginPath(); g.arc(n / 2 + Math.cos(a) * r, n / 2 + Math.sin(a) * r, rr(2, 9), 0, 7); g.fill(); }
  return c;
}
export function mountains(far, day) {
  const w = 4096, h = 1024, c = cv(w, h), g = c.getContext('2d');
  const ph = Array.from({ length: 6 }, () => R() * 7), f = [3, 7, 13, 29, 61, 127], a = [.3, .18, .1, .05, .025, .012];
  const H = x => { let v = .45; for (let i = 0; i < 6; i++) v += a[i] * Math.sin(x / w * Math.PI * 2 * f[i] + ph[i]); return v; };
  const top = day ? (far ? '#9aa8bd' : '#6f7a62') : far ? '#4a5a7c' : '#1a2234', bot = day ? (far ? '#a9b4c3' : '#59654d') : far ? '#1c2438' : '#0a0e16';
  g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 4) g.lineTo(x, h - H(x) * h * (far ? .95 : .7)); g.lineTo(w, h); g.closePath();
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, top); gr.addColorStop(1, bot); g.fillStyle = gr; g.fill();
  g.save(); g.clip();
  for (let i = 0; i < 1400; i++) { const x = R() * w, y0 = h - H(x) * h * (far ? .95 : .7), y = y0 + R() * (h - y0), l = rr(10, 70); g.strokeStyle = day ? `rgba(${far ? 70 : 40},${far ? 80 : 45},${far ? 100 : 30},${R() * .14})` : `rgba(${far ? 160 : 60},${far ? 180 : 80},${far ? 220 : 110},${R() * .12})`; g.lineWidth = rr(1, 3); g.beginPath(); g.moveTo(x, y); g.lineTo(x + rr(-20, 20), y + l); g.stroke(); }
  if (far) { // snow caps
    for (let x = 0; x <= w; x += 2) { const v = H(x); if (v > .62) { const y0 = h - v * h * .95, d = (v - .62) * h * .9; const gr2 = g.createLinearGradient(0, y0, 0, y0 + d); gr2.addColorStop(0, 'rgba(225,235,255,.95)'); gr2.addColorStop(1, 'rgba(200,215,250,0)'); g.fillStyle = gr2; g.fillRect(x, y0, 2.5, d * (0.6 + R() * .6)); } }
  }
  g.restore();
  return c;
}

/* ---------------- TREES / FX ---------------- */
export function treeTex(kind) {
  const w = 512, h = 1024, c = cv(w, h), g = c.getContext('2d'), cx = w / 2;
  const trunk = (x0, y0, x1, y1, w0, w1, col) => { const gr = g.createLinearGradient(x0 - w0, 0, x0 + w0, 0); gr.addColorStop(0, sh(col, .2)); gr.addColorStop(.6, col); gr.addColorStop(1, sh(col, -.5)); g.fillStyle = gr; g.beginPath(); g.moveTo(x0 - w0, y0); g.quadraticCurveTo((x0 + x1) / 2 - w0 * .5 + rr(-10, 10), (y0 + y1) / 2, x1 - w1, y1); g.lineTo(x1 + w1, y1); g.quadraticCurveTo((x0 + x1) / 2 + w0 * .5, (y0 + y1) / 2, x0 + w0, y0); g.fill(); };
  const leaves = (x, y, rx, ry, cols, n, len, droop) => { for (let i = 0; i < n; i++) { const a = R() * 7, r = Math.sqrt(R()), px = x + Math.cos(a) * rx * r, py = y + Math.sin(a) * ry * r, shade = (px - x) / rx * .5 + (py - y) / ry * .5; const col = cols[Math.min(cols.length - 1, Math.max(0, Math.floor((shade + 1) / 2 * cols.length)))]; g.strokeStyle = col; g.lineWidth = rr(1.5, 3.5); g.beginPath(); g.moveTo(px, py); const an = droop ? Math.PI / 2 + rr(-.5, .5) : rr(0, 7); g.lineTo(px + Math.cos(an) * len * rr(.5, 1.2), py + Math.sin(an) * len * rr(.5, 1.2)); g.stroke(); } };
  if (kind === 'euc') {
    trunk(cx, h, cx + rr(-20, 20), h * .2, 22, 6, '#b8aa94');
    for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(90,70,50,${rr(.2, .5)})`; g.fillRect(cx + rr(-16, 12), h * rr(.4, .98), rr(3, 9), rr(10, 40)); }
    for (let i = 0; i < 5; i++) { const by = h * rr(.3, .55); g.strokeStyle = '#8a7a64'; g.lineWidth = 6; g.beginPath(); g.moveTo(cx, by); g.lineTo(cx + rr(-120, 120), by - rr(60, 160)); g.stroke(); }
    for (const [x, y, rx, ry] of [[cx, h * .2, 150, 160], [cx - 90, h * .38, 110, 110], [cx + 100, h * .35, 110, 120], [cx, h * .05 + 80, 90, 90], [cx + 30, h * .5, 120, 80]]) leaves(x, y, rx, ry, ['#7a9a8a', '#5a7a6a', '#3e5a50', '#2a4038', '#1c2c26'], 1500, 18, true);
  } else if (kind === 'molle') {
    trunk(cx, h, cx - 30, h * .55, 30, 14, '#5a4a3a'); trunk(cx - 25, h * .6, cx + 80, h * .42, 12, 6, '#5a4a3a'); trunk(cx - 25, h * .6, cx - 120, h * .45, 12, 6, '#5a4a3a');
    for (const [x, y, rx, ry] of [[cx, h * .45, 230, 170], [cx - 120, h * .55, 130, 120], [cx + 130, h * .55, 130, 120], [cx, h * .32, 160, 110]]) leaves(x, y, rx, ry, ['#7a9a4a', '#5a7a3a', '#40602e', '#2c4422', '#1a2a16'], 2600, 22, true);
  } else { // cipres
    trunk(cx, h, cx, h * .85, 14, 10, '#4a3a2a');
    for (let i = 0; i < 26; i++) { const t = i / 26, y = h * (.1 + t * .78), rx = 40 + Math.sin(t * Math.PI) * 90; leaves(cx, y, rx, 40, ['#3a5a3a', '#2a4a2e', '#1e3622', '#142618', '#0c180e'], 220, 14, false); }
  }
  return c;
}
export function shrubTex() { const w = 256, h = 256, c = cv(w, h), g = c.getContext('2d'); for (let i = 0; i < 700; i++) { const x = w / 2 + rr(-1, 1) * 60 * Math.sqrt(R()), y = h; const a = -Math.PI / 2 + rr(-.9, .9), l = rr(60, 200); g.strokeStyle = pk(['#a89a5a', '#8a804a', '#c0b070', '#6a6438']); g.lineWidth = rr(1, 2.2); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * .5, y + Math.sin(a) * l * .5, x + Math.cos(a) * l + rr(-20, 20), y + Math.sin(a) * l); g.stroke(); } return c; }
export function radial(stops, n = 128) { const c = cv(n, n), g = c.getContext('2d'), gr = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); for (const [o, col] of stops) gr.addColorStop(o, col); g.fillStyle = gr; g.fillRect(0, 0, n, n); return c; }
export function coneTex() { const c = cv(64, 256), g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 256); const g2 = g.createLinearGradient(0, 0, 64, 0); g2.addColorStop(0, 'rgba(0,0,0,1)'); g2.addColorStop(.5, 'rgba(0,0,0,0)'); g2.addColorStop(1, 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = g2; g.fillRect(0, 0, 64, 256); return c; }
export function smokeTex() { const n = 128, c = cv(n, n), g = c.getContext('2d'); for (let i = 0; i < 30; i++) { const x = n / 2 + rr(-25, 25), y = n / 2 + rr(-25, 25), r = rr(14, 34), gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, n, n); } return c; }
export function glyphTex() {
  const c = cv(128, 1024), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 128, 1024); g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = 5; g.lineCap = 'round';
  for (let i = 0; i < 16; i++) { const y = 50 + i * 60, x = 64, p = ri(0, 5); g.beginPath();
    if (p === 0) { g.moveTo(x - 22, y); g.lineTo(x + 22, y); g.moveTo(x, y - 18); g.lineTo(x, y + 18); }
    else if (p === 1) { g.arc(x, y, 16, 0, 7); g.moveTo(x, y - 6); g.arc(x, y, 6, 0, 7); }
    else if (p === 2) { g.moveTo(x - 20, y - 16); g.lineTo(x - 20, y + 16); g.lineTo(x + 20, y + 16); g.moveTo(x + 4, y - 16); g.lineTo(x + 20, y - 4); }
    else if (p === 3) { g.moveTo(x - 20, y + 14); g.lineTo(x, y - 16); g.lineTo(x + 20, y + 14); g.moveTo(x - 8, y + 4); g.lineTo(x + 8, y + 4); }
    else if (p === 4) { g.moveTo(x - 18, y - 14); g.lineTo(x + 18, y - 14); g.lineTo(x - 18, y + 14); g.lineTo(x + 18, y + 14); }
    else { g.rect(x - 14, y - 14, 28, 28); g.moveTo(x - 24, y); g.lineTo(x + 24, y); }
    g.stroke(); }
  return c;
}
export function iconTex(type) {
  const c = cv(128, 128), g = c.getContext('2d');
  if (type === 'ammo') { g.fillStyle = '#3a3a2a'; g.fillRect(24, 56, 80, 48); g.fillStyle = '#5a5a40'; g.fillRect(24, 56, 80, 10); for (let i = 0; i < 6; i++) { const x = 32 + i * 12; const gr = g.createLinearGradient(x, 0, x + 8, 0); gr.addColorStop(0, '#f0d070'); gr.addColorStop(1, '#a07820'); g.fillStyle = gr; g.fillRect(x, 32, 8, 26); g.fillStyle = '#c08a40'; g.beginPath(); g.arc(x + 4, 32, 4, Math.PI, 0); g.fill(); } }
  else if (type === 'heal') { g.fillStyle = '#e8e2d4'; g.beginPath(); g.moveTo(36, 40); g.lineTo(92, 40); g.lineTo(84, 104); g.lineTo(44, 104); g.fill(); g.fillStyle = '#6aa04a'; g.fillRect(40, 44, 48, 16); g.strokeStyle = '#e8e2d4'; g.lineWidth = 6; g.beginPath(); g.arc(94, 66, 12, -1.2, 1.2); g.stroke(); g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.ellipse(64, 22, 10, 16, 0, 0, 7); g.fill(); }
  else if (type === 'pistol') { g.fillStyle = '#1e1e22'; g.fillRect(20, 44, 80, 18); g.fillRect(60, 60, 20, 40); g.fillStyle = '#444'; g.fillRect(20, 44, 80, 4); }
  else if (type === 'knife') { g.strokeStyle = '#cfd3d8'; g.lineWidth = 8; g.beginPath(); g.moveTo(30, 96); g.lineTo(100, 26); g.stroke(); g.strokeStyle = '#3a2a1a'; g.lineWidth = 12; g.beginPath(); g.moveTo(18, 108); g.lineTo(36, 90); g.stroke(); }
  return c;
}

/* ---------------- CATHEDRAL (Andean baroque) ---------------- */
function ashlar(g, x, y, w, h, base) { g.fillStyle = base; g.fillRect(x, y, w, h); for (let yy = y, r = 0; yy < y + h; yy += 18, r++) for (let xx = x - (r % 2) * 22; xx < x + w; xx += 44) { g.fillStyle = sh(base, rr(-.12, .08)); g.fillRect(xx + 1, yy + 1, 42, 16); } speckle(g, x, y, w, h, w * h / 60, .2, .06, 1.6); blotch(g, x, y, w, h, Math.max(4, w * h / 9000), 10, 50, .12); }
function salomonic(g, x, y, h, w, col) { for (let i = 0; i < h; i += 4) { const k = Math.sin(i / 9) * w * .25; const gr = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0); gr.addColorStop(0, sh(col, -.4)); gr.addColorStop(.5 + Math.sin(i / 9) * .3, sh(col, .25)); gr.addColorStop(1, sh(col, -.5)); g.fillStyle = gr; g.fillRect(x - w / 2 + k * .3, y + i, w, 5); } g.fillStyle = sh(col, .1); g.fillRect(x - w * .8, y - 10, w * 1.6, 10); g.fillRect(x - w * .8, y + h, w * 1.6, 10); }
function niche(g, x, y, w, h, col) { g.fillStyle = sh(col, -.55); g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + w / 2); g.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); g.lineTo(x + w, y + h); g.fill(); // saint silhouette
  g.fillStyle = sh(col, -.25); g.beginPath(); g.ellipse(x + w / 2, y + w * .55, w * .13, w * .15, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(x + w * .3, y + h - 4); g.quadraticCurveTo(x + w * .28, y + w * .7, x + w / 2, y + w * .68); g.quadraticCurveTo(x + w * .72, y + w * .7, x + w * .7, y + h - 4); g.fill();
  g.strokeStyle = sh(col, .2); g.lineWidth = 3; g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + w / 2); g.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); g.lineTo(x + w, y + h); g.stroke(); }
export function cathedralFacade() {
  const W = 1024, H = 724, c = cv(W, H), g = c.getContext('2d'), base = '#b9a283', H17 = H * 17 / 24, gy = H - H17;
  g.save(); g.beginPath(); g.moveTo(0, H); g.lineTo(0, gy); g.lineTo(W / 2, 0); g.lineTo(W, gy); g.lineTo(W, H); g.closePath(); g.clip();
  ashlar(g, 0, 0, W, H, base);
  // cornices
  const corn = (y, d = 14) => { const gr = g.createLinearGradient(0, y, 0, y + d); gr.addColorStop(0, sh(base, .3)); gr.addColorStop(.4, sh(base, .1)); gr.addColorStop(1, sh(base, -.5)); g.fillStyle = gr; g.fillRect(0, y, W, d); };
  corn(gy - 6, 16); corn(gy + H17 * .48, 14);
  // gable edges + oculus
  g.strokeStyle = sh(base, .25); g.lineWidth = 12; g.beginPath(); g.moveTo(0, gy); g.lineTo(W / 2, 4); g.lineTo(W, gy); g.stroke();
  const ox = W / 2, oy = gy * .62; g.fillStyle = sh(base, -.35); g.beginPath(); g.arc(ox, oy, 46, 0, 7); g.fill(); g.fillStyle = '#1a2a3a'; g.beginPath(); g.arc(ox, oy, 34, 0, 7); g.fill(); g.strokeStyle = '#d8b060'; g.lineWidth = 3; for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(ox, oy); g.lineTo(ox + Math.cos(i * .785) * 34, oy + Math.sin(i * .785) * 34); g.stroke(); }
  // retablo frame (central portal zone)
  const rx = W * .27, rw = W * .46, ry = gy + 8; g.fillStyle = sh(base, .08); g.fillRect(rx, ry, rw, H - ry);
  // columns 2 levels
  for (const lv of [0, 1]) { const y0 = lv ? ry + 20 : gy + H17 * .5 + 16, h = lv ? H17 * .48 - 46 : H - y0 - 16; for (const fx of [.05, .22, .78, .95]) salomonic(g, rx + rw * fx, y0, h, 22, base); }
  // niches
  for (const fx of [.135, .865]) { niche(g, rx + rw * fx - 34, gy + H17 * .5 + 60, 68, 150, base); niche(g, rx + rw * fx - 30, ry + 50, 60, 120, base); }
  // portal
  const pw = rw * .36, ph = H17 * .42, px = W / 2 - pw / 2, py = H - ph;
  g.fillStyle = sh(base, -.3); g.beginPath(); g.moveTo(px - 16, H); g.lineTo(px - 16, py + pw / 2); g.arc(W / 2, py + pw / 2, pw / 2 + 16, Math.PI, 0); g.lineTo(px + pw + 16, H); g.fill();
  g.fillStyle = '#2a1a10'; g.beginPath(); g.moveTo(px, H); g.lineTo(px, py + pw / 2); g.arc(W / 2, py + pw / 2, pw / 2, Math.PI, 0); g.lineTo(px + pw, H); g.fill();
  g.strokeStyle = '#4a3020'; g.lineWidth = 4; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(px + pw * i / 4, py + pw * .3); g.lineTo(px + pw * i / 4, H); g.stroke(); } for (let j = 0; j < 6; j++) { g.beginPath(); g.moveTo(px, py + pw * .5 + j * 30); g.lineTo(px + pw, py + pw * .5 + j * 30); g.stroke(); }
  // keystone + coat
  g.fillStyle = sh(base, .2); g.fillRect(W / 2 - 18, py - 30, 36, 34);
  // choir window
  g.fillStyle = sh(base, -.35); g.fillRect(W / 2 - 46, ry + 60, 92, 130); g.fillStyle = '#e8b060'; g.globalAlpha = .55; g.fillRect(W / 2 - 34, ry + 72, 68, 108); g.globalAlpha = 1; g.strokeStyle = '#2a1a10'; g.lineWidth = 3; g.strokeRect(W / 2 - 34, ry + 72, 68, 108); g.beginPath(); g.moveTo(W / 2, ry + 72); g.lineTo(W / 2, ry + 180); g.moveTo(W / 2 - 34, ry + 126); g.lineTo(W / 2 + 34, ry + 126); g.stroke();
  // carved ornament (scrolls, flowers — mestizo baroque motifs)
  g.strokeStyle = sh(base, .3); g.lineWidth = 3;
  for (let i = 0; i < 60; i++) { const x = rx + rr(10, rw - 10), y = rr(ry + 10, H - 10); if (Math.abs(x - W / 2) < pw / 2 + 30 && y > py - 40) continue; const r = rr(5, 12); g.beginPath(); g.arc(x, y, r, rr(0, 3), rr(3.5, 6)); g.stroke(); }
  // dirt streaks + age
  for (let i = 0; i < 40; i++) { const x = rr(0, W), y = rr(gy, H * .7); const gr = g.createLinearGradient(0, y, 0, y + rr(60, 200)); gr.addColorStop(0, 'rgba(30,25,20,.25)'); gr.addColorStop(1, 'rgba(30,25,20,0)'); g.fillStyle = gr; g.fillRect(x, y, rr(4, 14), 200); }
  g.restore();
  return c;
}
export function towerFace(belfry) {
  const W = 256, H = belfry ? 192 : 768, c = cv(W, H), g = c.getContext('2d'), base = '#b9a283';
  ashlar(g, 0, 0, W, H, base);
  if (belfry) {
    for (const x of [W * .5]) { g.fillStyle = sh(base, -.4); g.beginPath(); g.moveTo(x - 62, H - 14); g.lineTo(x - 62, 70); g.arc(x, 70, 62, Math.PI, 0); g.lineTo(x + 62, H - 14); g.fill(); g.fillStyle = '#0a0c12'; g.beginPath(); g.moveTo(x - 50, H - 14); g.lineTo(x - 50, 72); g.arc(x, 72, 50, Math.PI, 0); g.lineTo(x + 50, H - 14); g.fill();
      g.fillStyle = '#6a5030'; g.beginPath(); g.moveTo(x - 22, 140); g.quadraticCurveTo(x - 20, 92, x, 90); g.quadraticCurveTo(x + 20, 92, x + 22, 140); g.closePath(); g.fill(); g.fillStyle = '#8a7040'; g.fillRect(x - 3, 82, 6, 10); }
    salomonic(g, 22, 24, H - 50, 18, base); salomonic(g, W - 22, 24, H - 50, 18, base);
  } else {
    const corn = y => { g.fillStyle = sh(base, .25); g.fillRect(0, y, W, 10); g.fillStyle = sh(base, -.45); g.fillRect(0, y + 10, W, 5); };
    corn(4); corn(H * .45); corn(H - 30);
    g.fillStyle = sh(base, -.45); g.fillRect(W / 2 - 16, H * .2, 32, 54); g.fillRect(W / 2 - 16, H * .6, 32, 54); g.fillStyle = '#e0a860'; g.globalAlpha = .4; g.fillRect(W / 2 - 10, H * .6 + 6, 20, 42); g.globalAlpha = 1;
    for (let i = 0; i < 20; i++) { const x = rr(0, W), y = rr(0, H * .8); const gr = g.createLinearGradient(0, y, 0, y + 160); gr.addColorStop(0, 'rgba(30,25,20,.25)'); gr.addColorStop(1, 'rgba(30,25,20,0)'); g.fillStyle = gr; g.fillRect(x, y, rr(3, 10), 160); }
  }
  return c;
}

/* ---------- shop sign boards ----------
   Real Peruvian brands (names and brand colours; the marks are simplified shapes drawn here, no logo files) where the user asked for them:
   banks' agents, pharmacies, convenience stores and phone companies go in the centre (core), chicken chains and the neighbourhood trades
   everywhere, and bodegas keep their own names with a drinks sponsor strip, as they do on Peruvian streets. */
export const BRANDS = [
  { t: 'BCP', s: 'AGENTE BCP', bg: '#002a8d', fg: '#ffffff', ac: '#ff7800', mark: 'chev', core: 1 },
  { t: 'Interbank', s: 'AGENTE INTERBANK', bg: '#05be50', fg: '#ffffff', ac: '#0039a6', mark: 'ring', core: 1 },
  { t: 'BBVA', s: 'AGENTE BBVA', bg: '#004481', fg: '#ffffff', ac: '#2dcccd', mark: 'none', core: 1 },
  { t: 'Scotiabank', s: 'AGENTE', bg: '#ec111a', fg: '#ffffff', ac: '#ffffff', mark: 'sc', core: 1 },
  { t: 'Banco de la Nación', s: 'AGENTE MULTIRED', bg: '#ffffff', fg: '#c8102e', ac: '#c8102e', mark: 'coin', core: 1 },
  { t: 'Western Union', s: 'ENVÍOS DE DINERO', bg: '#ffdd00', fg: '#000000', ac: '#000000', mark: 'none', core: 1 },
  { t: 'Inkafarma', s: 'BOTICA · 24 HORAS', bg: '#0a4ea2', fg: '#ffffff', ac: '#e30613', mark: 'cross', core: 1 },
  { t: 'Mifarma', s: 'BOTICA', bg: '#00a650', fg: '#ffffff', ac: '#ffffff', mark: 'cross', core: 1 },
  { t: 'Tambo+', s: 'ABIERTO 24 HORAS', bg: '#5b2c83', fg: '#ffd200', ac: '#ffd200', mark: 'plus', core: 1 },
  { t: 'OXXO', s: '', bg: '#e30613', fg: '#ffffff', ac: '#ffd200', mark: 'oxxo', core: 1 },
  { t: 'movistar', s: 'TIENDA', bg: '#019df4', fg: '#ffffff', ac: '#5bc500', mark: 'mv', core: 1 },
  { t: 'Claro', s: 'TIENDA', bg: '#da291c', fg: '#ffffff', ac: '#ffffff', mark: 'rays', core: 1 },
  { t: 'entel', s: 'TIENDA', bg: '#0154a0', fg: '#ffffff', ac: '#ff7900', mark: 'dot', core: 1 },
  { t: 'Mass', s: 'PRECIOS BAJOS', bg: '#ffd200', fg: '#e30613', ac: '#e30613', mark: 'none', core: 1 },
  { t: 'KasNet', s: 'AGENTE KASNET', bg: '#4b4bbc', fg: '#ffffff', ac: '#4c4c4c', mark: 'kas', core: 1 },
  { t: 'bitel', s: 'TIENDA', bg: '#fff200', fg: '#03558b', ac: '#29bdbc', mark: 'dot', core: 1 },
  { t: "Norky's", s: 'POLLOS Y PARRILLAS', bg: '#d71920', fg: '#ffd200', ac: '#ffd200', mark: 'flame', menu: 'POLLERÍA' },
  { t: 'Rokys', s: 'POLLOS · PARRILLAS', bg: '#c8102e', fg: '#ffffff', ac: '#ffd200', mark: 'flame', menu: 'POLLERÍA' },
  { t: 'Pardos', s: 'CHICKEN', bg: '#ed3237', fg: '#ffffff', ac: '#00a859', mark: 'flame', menu: 'POLLERÍA', sbg: '#ffffff', sc: '#00a859' },
  { t: 'KasNet', s: 'AGENTE KASNET', bg: '#4b4bbc', fg: '#ffffff', ac: '#4c4c4c', mark: 'kas' },
  { t: 'POLLERÍA', s: 'EL REY DEL CARBÓN', bg: '#b3261e', fg: '#ffe08a', ac: '#ffffff', mark: 'flame' },
  { t: 'CHIFA', s: 'LUNG WAH', bg: '#9e1b1b', fg: '#f6c445', ac: '#f6c445', mark: 'circle' },
  { t: 'CEVICHERÍA', s: 'EL MUELLE', bg: '#0f6fa8', fg: '#ffffff', ac: '#ffd23f', mark: 'fish' },
  { t: 'PICANTERÍA', s: 'DOÑA JUSTA', bg: '#e8d7b0', fg: '#7a2a12', ac: '#c0392b', mark: 'flame' },
  { t: 'RECARGAS', s: 'PAGO DE SERVICIOS', bg: '#ffd400', fg: '#1a1a1a', ac: '#e3001b', mark: 'phone' },
  { t: 'PANADERÍA', s: 'LA ESPIGA', bg: '#f3e1b6', fg: '#6a3b12', ac: '#c98a2c', mark: 'leaf' },
  { t: 'SALCHIPAPAS', s: '& HAMBURGUESAS', bg: '#ffb703', fg: '#8a1c1c', ac: '#ffffff', mark: 'circle' },
  { t: 'JUGUERÍA', s: 'FRUTOS DEL VALLE', bg: '#2e9e4a', fg: '#fff6d0', ac: '#ff8c1a', mark: 'leaf' },
  { t: 'FERRETERÍA', s: 'EL CONSTRUCTOR', bg: '#1f2a44', fg: '#ffcc00', ac: '#ffcc00', mark: 'ring' },
  { t: 'INTERNET', s: 'IMPRESIONES · S/ 1', bg: '#13a6c9', fg: '#ffffff', ac: '#0b3b5a', mark: 'phone' },
  { t: 'LICORERÍA', s: 'EL CHATO', bg: '#2b1b12', fg: '#f1c27d', ac: '#c0392b', mark: 'circle' },
  { t: 'BODEGA', s: 'DOÑA ROSA', bg: '#ffffff', fg: '#c0141c', ac: '#1d4fa8', mark: 'circle', bod: 1, sp: 'inca' },
  { t: 'BODEGA', s: 'EL CHINITO', bg: '#ffd400', fg: '#c0141c', ac: '#c0141c', mark: 'coin', bod: 1, sp: 'cris' },
  { t: 'MINIMARKET', s: 'SAN JUAN', bg: '#0b4fa0', fg: '#ffffff', ac: '#ffd400', mark: 'leaf', bod: 1, sp: 'cusq' },
  { t: 'BODEGA', s: 'LUCHITO', bg: '#ffffff', fg: '#c0141c', ac: '#1d4fa8', mark: 'circle', bod: 1, sp: 'pils' },
  { t: 'BODEGA', s: 'SANTA ROSITA', bg: '#f28c00', fg: '#ffffff', ac: '#6a1b0a', mark: 'coin', bod: 1, sp: 'inca' },
  { t: 'BODEGA', s: 'MI CAUSA', bg: '#2a8a3a', fg: '#ffffff', ac: '#ffd400', mark: 'leaf', bod: 1, sp: 'cusq' },
  { t: 'BODEGA', s: 'DON PEPE', bg: '#1d4fa8', fg: '#ffffff', ac: '#ffd400', mark: 'circle', bod: 1, sp: 'glor' },
];
// drinks sponsors painted on the right of bodega signs
const SPONSORS = { inca: { t: 'Inca Kola', bg: '#ffd400', fg: '#1d3f8f', ac: '#e30613' }, cusq: { t: 'Cusqueña', bg: '#14110c', fg: '#d4ab52', ac: '#d4ab52' }, cris: { t: 'Cristal', bg: '#e30613', fg: '#ffffff', ac: '#1d3f8f' }, pils: { t: 'Pilsen Callao', bg: '#00703c', fg: '#ffffff', ac: '#e30613' }, glor: { t: 'Gloria', bg: '#fdf6e3', fg: '#1b3f8f', ac: '#d7262e' } };
// big stores: a wide sign over the front of a building facing an avenue
export const BIGS = [
  { t: 'plazaVea', s: 'SUPERMERCADO', bg: '#e30613', fg: '#ffffff', ac: '#ffd200' },
  { t: 'Tottus', s: 'HIPERMERCADO', bg: '#3aaa35', fg: '#ffffff', ac: '#ffffff' },
  { t: 'Promart', s: 'HOMECENTER', bg: '#f47920', fg: '#ffffff', ac: '#ffffff' },
  { t: 'SODIMAC', s: '', bg: '#e31e24', fg: '#ffffff', ac: '#0083c8', band: 'HOMECENTER' },
  { t: 'Mass', s: 'PRECIOS BAJOS TODOS LOS DÍAS', bg: '#ffd200', fg: '#e30613', ac: '#e30613' },
];
export function bigSignCanvas(b) {
  const c = cv(1024, 192), g = c.getContext('2d'); g.fillStyle = b.bg; g.fillRect(0, 0, 1024, 192); g.fillStyle = b.ac; g.fillRect(0, 176, 1024, 16);
  g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 8; g.strokeRect(4, 4, 1016, 184);
  g.fillStyle = b.fg; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = '900 104px "Arial Black", Impact, sans-serif'; g.fillText(b.t, 512, 118, 960);
  if (b.band) { g.fillStyle = b.ac; g.fillRect(0, 132, 1024, 60); g.fillStyle = '#ffffff'; g.font = 'bold 40px Arial, sans-serif'; g.fillText(b.band, 512, 177, 900); return c; }
  g.font = 'bold 34px Arial, sans-serif'; g.fillText(b.s, 512, 162, 900); return c;
}
// chalk menus for the sidewalk A-frames in front of eateries (sierra food)
export const MENUS = {
  menu: { t: 'MENÚ', sub: 'Entrada + segundo + refresco  S/ 9', l: [['Caldo de gallina'], ['Sopa de quinua'], ['Chicharrón con mote'], ['Trucha frita'], ['Adobo arequipeño'], ['Rocoto relleno', 'S/ 12'], ['Chicha de jora']] },
  POLLERÍA: { t: 'POLLO A LA BRASA', sub: 'Con papas y ensalada', l: [['1/4 pollo', 'S/ 14'], ['1/2 pollo', 'S/ 28'], ['Pollo entero', 'S/ 52'], ['Mollejitas', 'S/ 10'], ['Chaufa', 'S/ 12'], ['Gaseosa 1,5 L', 'S/ 7']] },
  CHIFA: { t: 'CHIFA', sub: 'Hoy recomendamos', l: [['Arroz chaufa', 'S/ 13'], ['Tallarín saltado', 'S/ 14'], ['Aeropuerto', 'S/ 15'], ['Wantán frito', 'S/ 8'], ['Sopa wantán', 'S/ 10'], ['Kam lu wantán', 'S/ 18']] },
  CEVICHERÍA: { t: 'CEVICHE', sub: 'Trucha y pescado del día', l: [['Ceviche de trucha', 'S/ 16'], ['Leche de tigre', 'S/ 9'], ['Chicharrón de trucha', 'S/ 18'], ['Jalea', 'S/ 22'], ['Arroz con mariscos', 'S/ 20']] },
  PICANTERÍA: { t: 'PICANTERÍA', sub: 'Solo domingos: cuy', l: [['Cuy chactado', 'S/ 35'], ['Chiriuchu', 'S/ 25'], ['Lechón', 'S/ 18'], ['Chairo', 'S/ 10'], ['Choclo con queso', 'S/ 6'], ['Chicha y frutillada', 'S/ 3']] },
  SALCHIPAPAS: { t: 'AL PASO', sub: 'Toda la noche', l: [['Salchipapa', 'S/ 7'], ['Choripapa', 'S/ 9'], ['Hamburguesa', 'S/ 8'], ['Anticuchos', 'S/ 10'], ['Papa rellena', 'S/ 4']] },
  JUGUERÍA: { t: 'JUGOS', sub: 'Desayunos desde las 6', l: [['Jugo surtido', 'S/ 6'], ['Papaya', 'S/ 5'], ['Emoliente', 'S/ 1.50'], ['Quinua con manzana', 'S/ 2'], ['Pan con queso', 'S/ 3'], ['Tamal', 'S/ 4']] },
  PANADERÍA: { t: 'HAY PAN', sub: 'Calientito', l: [['Pan chuta', 'S/ 0.50'], ['Pan de yema', 'S/ 0.30'], ['Wawas', 'S/ 3'], ['Empanadas', 'S/ 2.50'], ['Café pasado', 'S/ 2']] },
};
export function menuCanvas(m, k) {
  const c = cv(256, 384), g = c.getContext('2d'); const INK = ['#f2f0e8', '#f5d76e', '#9fd8a8', '#f4a6a0', '#a8c8f0'][k % 5];
  g.fillStyle = '#6b4424'; g.fillRect(0, 0, 256, 384); g.fillStyle = '#26322c'; g.fillRect(12, 12, 232, 360);
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(230,236,226,${Math.random() * .05})`; g.fillRect(12 + Math.random() * 232, 12 + Math.random() * 360, 6 + Math.random() * 30, 2 + Math.random() * 6); }
  const tx = (t, x, y, sz, col, al = 'center', mx = 220) => { g.font = `bold ${sz}px "Comic Sans MS", "Segoe Print", cursive`; g.textAlign = al; g.textBaseline = 'middle'; g.fillStyle = col; g.globalAlpha = .92; g.fillText(t, x, y, mx); g.globalAlpha = .2; g.fillText(t, x + 1, y + 1, mx); g.globalAlpha = 1; };
  tx(m.t, 128, 44, 32, INK); tx(m.sub, 128, 76, 13, '#f2f0e8');
  g.strokeStyle = 'rgba(240,240,232,.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(44, 92); g.lineTo(212, 92); g.stroke();
  const st = 250 / m.l.length; m.l.forEach(([d, p], i) => { const y = 112 + i * st; tx('· ' + d, 26, y, 15, '#f2f0e8', 'left', p ? 150 : 205); if (p) tx(p, 232, y, 15, INK, 'right', 60); });
  g.fillStyle = INK; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(40 + i * 58, 356, 4, 0, 7); g.fill(); }
  return c;
}
export function signCanvas(b) {
  const c = cv(512, 112), g = c.getContext('2d');
  g.fillStyle = b.bg; g.fillRect(0, 0, 512, 112);
  g.fillStyle = b.ac; g.fillRect(0, 100, 512, 12);
  g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 6; g.strokeRect(3, 3, 506, 106);
  // emblem
  const ex = 58, ey = 52; g.save(); g.translate(ex, ey); g.fillStyle = b.ac; g.strokeStyle = b.ac; g.lineWidth = 7;
  if (b.mark === 'arrows') { for (const d of [-1, 1]) { g.beginPath(); g.moveTo(-26 * d, -14 * d); g.lineTo(14 * d, -14 * d); g.lineTo(14 * d, -26 * d); g.lineTo(30 * d, -4 * d); g.lineTo(-26 * d, -4 * d); g.closePath(); g.fill(); } }
  else if (b.mark === 'ring') { g.beginPath(); g.arc(0, 0, 26, 0, 7); g.stroke(); g.beginPath(); g.arc(0, 0, 11, 0, 7); g.fill(); }
  else if (b.mark === 'coin') { g.beginPath(); g.arc(0, 0, 28, 0, 7); g.fill(); g.fillStyle = b.bg; g.font = 'bold 34px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('S/', 0, 2); }
  else if (b.mark === 'leaf') { g.beginPath(); g.ellipse(0, 0, 16, 30, .6, 0, 7); g.fill(); g.strokeStyle = b.bg; g.lineWidth = 3; g.beginPath(); g.moveTo(-14, 20); g.lineTo(14, -20); g.stroke(); }
  else if (b.mark === 'flame') { g.beginPath(); g.moveTo(0, -32); g.bezierCurveTo(26, -6, 22, 26, 0, 30); g.bezierCurveTo(-22, 26, -26, -2, -6, -12); g.bezierCurveTo(-4, 0, 4, 4, 0, -32); g.fill(); }
  else if (b.mark === 'cross') { g.fillRect(-10, -30, 20, 60); g.fillRect(-30, -10, 60, 20); }
  else if (b.mark === 'fish') { g.beginPath(); g.ellipse(-4, 0, 24, 14, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(16, 0); g.lineTo(32, -14); g.lineTo(32, 14); g.closePath(); g.fill(); }
  else if (b.mark === 'chev') { g.beginPath(); g.moveTo(-22, -28); g.lineTo(10, 0); g.lineTo(-22, 28); g.lineTo(-6, 28); g.lineTo(26, 0); g.lineTo(-6, -28); g.closePath(); g.fill(); }
  else if (b.mark === 'sc') { g.beginPath(); g.arc(0, 0, 28, 0, 7); g.fill(); g.fillStyle = b.bg; g.font = 'bold 40px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('S', 0, 3); }
  else if (b.mark === 'plus') { g.fillRect(-9, -28, 18, 56); g.fillRect(-28, -9, 56, 18); }
  else if (b.mark === 'oxxo') { g.fillRect(-58, -44, 512, 12); g.fillRect(-58, 34, 512, 12); }
  else if (b.mark === 'mv') { g.lineWidth = 10; g.lineJoin = 'round'; g.beginPath(); g.moveTo(-28, 20); g.quadraticCurveTo(-24, -24, -12, -6); g.quadraticCurveTo(0, 18, 12, -6); g.quadraticCurveTo(24, -24, 28, 20); g.stroke(); }
  else if (b.mark === 'rays') { for (let k = 0; k < 3; k++) { g.save(); g.rotate(-.5 + k * .5); g.fillRect(-4, -34, 8, 18); g.restore(); } g.beginPath(); g.arc(0, 8, 12, 0, 7); g.fill(); }
  else if (b.mark === 'dot') { g.beginPath(); g.arc(0, 0, 18, 0, 7); g.fill(); }
  else if (b.mark === 'none') { }
  else if (b.mark === 'kas') { g.beginPath(); g.arc(0, 0, 28, 0, 7); g.fill(); g.fillStyle = '#ffffff'; g.font = 'bold 36px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('K', 0, 2); }
  else if (b.mark === 'phone') { g.fillRect(-15, -30, 30, 60); g.fillStyle = b.bg; g.fillRect(-10, -22, 20, 36); }
  else { g.beginPath(); g.arc(0, 0, 26, 0, 7); g.fill(); }
  g.restore();
  const sp = b.sp && SPONSORS[b.sp], tw = sp ? 260 : 392, tx = b.mark === 'none' ? 24 : b.mark === 'oxxo' ? 170 : 104;
  if (sp) { g.fillStyle = sp.bg; g.fillRect(384, 8, 120, 92); g.fillStyle = sp.ac; g.fillRect(384, 84, 120, 8); g.fillStyle = sp.fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'italic 900 24px "Arial Black", Arial, sans-serif'; if (b.sp === 'glor') { g.fillStyle = sp.ac; for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283; g.beginPath(); g.ellipse(444 + Math.cos(a) * 9, 32 + Math.sin(a) * 9, 7, 5, a, 0, 7); g.fill(); } g.fillStyle = sp.fg; g.font = 'italic 900 26px Georgia, serif'; g.fillText(sp.t, 444, 72, 112); } else { const w = sp.t.split(' '); w.length > 1 ? (g.fillText(w[0], 444, 36, 112), g.fillText(w.slice(1).join(' '), 444, 64, 112)) : g.fillText(sp.t, 444, 50, 112); } }
  g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = b.fg;
  g.font = (b.core || b.menu ? '900 54px "Arial Black", Arial, sans-serif' : '900 50px Impact, "Arial Black", sans-serif'); g.fillText(b.t, tx, 58, tw + (104 - tx));
  g.font = 'bold 26px "Arial Narrow", Arial, sans-serif'; g.fillStyle = b.ac === b.bg ? b.fg : (b.bg === '#ffffff' || b.bg.startsWith('#f') ? b.fg : '#ffffffd0'); if (b.sbg) { g.fillStyle = b.sbg; g.fillRect(tx - 2, 66, Math.min(tw + (104 - tx), g.measureText(b.s).width + 14), 32); g.fillStyle = b.sc; } else if (b.sc) g.fillStyle = b.sc; g.fillText(b.s, tx + 4, 90, tw + (104 - tx));
  return c;
}

// painted daytime sky (equirectangular): deep cerulean overhead to a pale, warm haze on the horizon, with soft painted cloud banks
export function ghibliSky() {
  const w = 2048, h = 1024, c = cv(w, h), g = c.getContext('2d'); let r = 11; const rn = () => (r = (r * 9301 + 49297) % 233280) / 233280;
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1d5fb8'); gr.addColorStop(.25, '#3b86d6'); gr.addColorStop(.42, '#7fb6e8'); gr.addColorStop(.49, '#d6e9f0'); gr.addColorStop(.5, '#f1ead8'); gr.addColorStop(.56, '#9fb8a8'); gr.addColorStop(1, '#5a7a5a');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const puff = (x, y, rad) => { let q = g.createRadialGradient(x, y + rad * .3, rad * .1, x, y, rad); q.addColorStop(0, 'rgba(160,178,210,.9)'); q.addColorStop(1, 'rgba(160,178,210,0)'); g.fillStyle = q; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
    q = g.createRadialGradient(x - rad * .15, y - rad * .35, rad * .05, x, y - rad * .12, rad * .82); q.addColorStop(0, 'rgba(255,253,246,1)'); q.addColorStop(.65, 'rgba(250,246,238,.8)'); q.addColorStop(1, 'rgba(250,246,238,0)'); g.fillStyle = q; g.beginPath(); g.arc(x, y - rad * .12, rad * .82, 0, 7); g.fill(); };
  for (let k = 0; k < 9; k++) { const cx = rn() * w, cy = h * (.3 + rn() * .14), n = 8 + (rn() * 8 | 0), span = 160 + rn() * 260;
    for (let i = 0; i < n; i++) { const t = i / (n - 1); puff(cx + (t - .5) * span + (rn() - .5) * 30, cy - Math.sin(t * Math.PI) * span * .22 + rn() * 14, (22 + Math.sin(t * Math.PI) * 48) * (.7 + rn() * .5)); } }
  for (let i = 0; i < 26; i++) { const x = rn() * w, y = h * (.12 + rn() * .2); g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.ellipse(x, y, 90 + rn() * 160, 6 + rn() * 9, 0, 0, 7); g.fill(); } // high wisps
  return c;
}
export function leafTex() { const c = cv(32, 32), g = c.getContext('2d'); g.translate(16, 16); g.rotate(.6); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, 0, 11, 5, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-10, 0); g.lineTo(10, 0); g.stroke(); return c; }

/* ---------------- CUSCO CENTRE (painted, from Street View of Triunfo, Hatunrumiyoc, Plateros, Procuradores) ---------------- */
// own RNG so the city's random sequence (street grid, lots) is untouched
const hrng = seed => { let t = seed >>> 0; return () => { t = t + 0x6D2B79F5 | 0; let x = Math.imul(t ^ t >>> 15, 1 | t); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; }; };
// Inca polygonal andesite base: pillowed stones with flat painted tones, a cool shadow side and thin warm-dark joints
export function incaWall(seed = 7) {
  const n = 512, c = cv(n, n), g = c.getContext('2d'), Rn = hrng(seed), img = g.createImageData(n, n), d = img.data;
  const pal = [[128, 110, 92], [142, 124, 102], [116, 102, 88], [150, 132, 108], [124, 112, 100], [136, 118, 96], [108, 98, 88], [120, 116, 104]];
  // jittered rows of seeds: courses get a little smaller toward the top, as in the real walls
  const P = []; let y = 0;
  while (y < n - 30) { const hRow = 52 + Rn() * 30; let x = Rn() * 40; while (x < n) { const w = 56 + Rn() * 52; P.push([((x + w / 2 + (Rn() - .5) * 14) % n + n) % n, ((y + hRow / 2 + (Rn() - .5) * 18) % n + n) % n, pal[Math.floor(Rn() * pal.length)], .9 + Rn() * .2]); x += w; } y += hRow; }
  const cell = 64, G = new Map(); P.forEach((p, i) => { const k = Math.floor(p[0] / cell) + ',' + Math.floor(p[1] / cell); (G.get(k) || G.set(k, []).get(k)).push(i); });
  for (let py = 0; py < n; py++) for (let px = 0; px < n; px++) {
    let d1 = 1e9, d2 = 1e9, i1 = 0, i1x = 0, i1y = 0; const cx = Math.floor(px / cell), cy = Math.floor(py / cell);
    for (let oy = -2; oy <= 2; oy++) for (let ox = -2; ox <= 2; ox++) { const gx = ((cx + ox) % 8 + 8) % 8, gy = ((cy + oy) % 8 + 8) % 8, wx = (cx + ox - gx) * cell, wy = (cy + oy - gy) * cell, L = G.get(gx + ',' + gy); if (!L) continue;
      for (const i of L) { const q = P[i], dx = (q[0] + wx - px) * q[3], dy = (q[1] + wy - py) * 1.25, dd = Math.hypot(dx, dy); if (dd < d1) { d2 = d1; d1 = dd; i1 = i; i1x = q[0] + wx; i1y = q[1] + wy; } else if (dd < d2) d2 = dd; } }
    const edge = d2 - d1, q = P[i1], col = q[2];
    // pillowed stone in three flat tones: base face, a lit bevel on the upper edge, a cool shadow bevel on the lower one
    const below = (py - i1y) * .8 + (px - i1x) * .25 > 0, bev = edge < 10;
    const band = bev ? (below ? .78 : 1.14) : 1, cool = bev && below;
    let r = col[0] * band, gg = col[1] * band, b = col[2] * band; if (cool) { r *= .93; gg *= .97; b *= 1.12; }
    if (edge < 3) { const k = edge < 1.5 ? .5 : .3; r = r * (1 - k) + 70 * k; gg = gg * (1 - k) + 54 * k; b = b * (1 - k) + 52 * k; }
    const o = (py * n + px) * 4; d[o] = r; d[o + 1] = gg; d[o + 2] = b; d[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  // painterly grain: a few soft lichen/soot patches and brush flecks
  for (let i = 0; i < 40; i++) { const x = Rn() * n, y2 = Rn() * n, r = 8 + Rn() * 26; g.fillStyle = Rn() < .5 ? 'rgba(96,104,80,.08)' : 'rgba(60,44,34,.07)'; g.beginPath(); g.ellipse(x, y2, r, r * .6, Rn() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 1600; i++) { g.fillStyle = Rn() < .5 ? 'rgba(255,246,226,.06)' : 'rgba(50,36,28,.07)'; g.fillRect(Rn() * n, Rn() * n, 1 + Rn() * 3, 1 + Rn()); }
  return c;
}
// narrow centre street: flagstone strips either side of a river-cobble channel (u = across the street, v = along)
export function cuscoStreet(seed = 11) {
  const W = 512, H = 512, c = cv(W, H), g = c.getContext('2d'), Rn = hrng(seed);
  g.fillStyle = '#5d554b'; g.fillRect(0, 0, W, H);
  const cobbles = (x0, x1) => { for (let y = -10; y < H + 10; y += 13) for (let x = x0 + 4 + (y % 26 ? 6 : 0); x < x1 - 4; x += 12 + Rn() * 3) { const v = pk2(Rn, ['#8a8072', '#7b7266', '#958a7a', '#6f675c', '#a09381']); g.fillStyle = v; g.beginPath(); g.ellipse(x, y + (Rn() - .5) * 3, 5 + Rn() * 2, 4.5 + Rn() * 1.5, Rn() * 3, 0, 7); g.fill(); g.fillStyle = 'rgba(255,248,230,.16)'; g.beginPath(); g.ellipse(x - 1.5, y - 1.8, 2.6, 1.6, 0, 0, 7); g.fill(); } };
  const flags = (x0, x1) => { for (let y = 0; y < H; ) { const h = 34 + Rn() * 30; let x = x0; while (x < x1 - 2) { const w = Math.min(x1 - x, 40 + Rn() * 46); const v = pk2(Rn, ['#9c9384', '#8f8778', '#a8a090', '#958a7a', '#867e70']); g.fillStyle = v; g.fillRect(x + 1.5, y + 1.5, w - 3, h - 3); g.fillStyle = 'rgba(255,250,236,.12)'; g.fillRect(x + 1.5, y + 1.5, w - 3, 3); g.fillStyle = 'rgba(60,52,64,.14)'; g.fillRect(x + 1.5, y + h - 5, w - 3, 3.5); x += w; } y += h; } };
  cobbles(0, 36); flags(36, 196); cobbles(196, 316); flags(316, 476); cobbles(476, W);
  // the channel is worn darker and a touch damp
  g.fillStyle = 'rgba(40,36,44,.16)'; g.fillRect(206, 0, 100, H);
  for (let i = 0; i < 2200; i++) { g.fillStyle = Rn() < .5 ? 'rgba(255,248,230,.05)' : 'rgba(30,24,20,.08)'; g.fillRect(Rn() * W, Rn() * H, 1 + Rn() * 2, 1 + Rn() * 2); }
  return c;
}
const pk2 = (Rn, a) => a[Math.floor(Rn() * a.length)];
// open balcony rail: turned balusters between a top rail and a bottom board (white, tinted by the material colour)
export function balusters() {
  const W = 256, H = 128, c = cv(W, H), g = c.getContext('2d');
  g.clearRect(0, 0, W, H); const lit = '#f4f0e6', mid = '#d8d2c4', dk = '#aaa49a';
  g.fillStyle = lit; g.fillRect(0, 0, W, 14); g.fillStyle = dk; g.fillRect(0, 12, W, 4);
  g.fillStyle = mid; g.fillRect(0, H - 22, W, 22); g.fillStyle = lit; g.fillRect(0, H - 22, W, 4);
  for (let x = 8; x < W; x += 16) { // a turned baluster: neck, bulb, foot
    g.fillStyle = mid; g.fillRect(x - 2, 16, 4, H - 38);
    g.fillStyle = lit; g.beginPath(); g.ellipse(x, 62, 5.5, 18, 0, 0, 7); g.fill(); g.fillStyle = mid; g.beginPath(); g.ellipse(x + 1.6, 66, 3, 14, 0, 0, 7); g.fill();
    g.fillStyle = lit; g.fillRect(x - 4.5, 26, 9, 4); g.fillRect(x - 4.5, 92, 9, 5);
  }
  return c;
}
// plaza lawn: a watered, vivid green, painted in a few flat tones with brushed tufts
export function lawn(seed = 5) {
  const n = 256, c = cv(n, n), g = c.getContext('2d'), Rn = hrng(seed); g.fillStyle = '#4c7f36'; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 30; i++) { const x = Rn() * n, y = Rn() * n, r = 18 + Rn() * 44; g.fillStyle = Rn() < .5 ? 'rgba(118,160,70,.45)' : 'rgba(46,92,44,.45)'; for (const ox of [0, -n, n]) for (const oy of [0, -n, n]) { g.beginPath(); g.ellipse(x + ox, y + oy, r, r * .7, Rn() * 3, 0, 7); g.fill(); } }
  for (let i = 0; i < 2600; i++) { const x = Rn() * n, y = Rn() * n, l = 3 + Rn() * 5; g.strokeStyle = pk2(Rn, ['#6fa64a', '#46803a', '#86b45a', '#548c3c', '#38703a']); g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Rn() - .5) * 3, y - l); g.stroke(); }
  return c;
}

/* ---------------- PAINTED SET (animation-background look: flat tones, lit edge, cool coloured shadow, no photo grain) ---------------- */
const wrapDraw = (n, f) => { for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) f(ox, oy); };
// barrel (Spanish) tiles in rows: terracotta in three values, cool violet shadow in the channels, sun-bleached crowns, a little moss
export function pTiles(seed = 21) {
  // bigger courses so they survive the painted (flattened) mip: each row is a band of rounded tiles over a deep violet-brown shadow line
  const n = 256, c = cv(n, n), g = c.getContext('2d'), Rn = hrng(seed); g.fillStyle = '#6e3f44'; g.fillRect(0, 0, n, n);
  const rowH = 43, colW = 32;
  for (let r = 0; r < Math.ceil(n / rowH) + 1; r++) for (let k = -1; k < n / colW + 1; k++) {
    const x = k * colW + (r % 2) * colW / 2, y = r * rowH * (n / (rowH * Math.round(n / rowH))), base = pk2(Rn, ['#b8684a', '#ae5f44', '#c0724f', '#a85a42', '#b46a4c', '#9f5a46']);
    wrapDraw(n, (ox, oy) => { const X0 = x + ox, Y0 = y + oy;
      g.fillStyle = base; g.beginPath(); g.moveTo(X0 + 2, Y0 + rowH); g.lineTo(X0 + 2, Y0 + 9); g.quadraticCurveTo(X0 + colW / 2, Y0 - 3, X0 + colW - 2, Y0 + 9); g.lineTo(X0 + colW - 2, Y0 + rowH); g.fill();
      g.fillStyle = 'rgba(255,224,178,.38)'; g.fillRect(X0 + colW * .3, Y0 + 7, colW * .24, rowH - 12);
      g.fillStyle = 'rgba(90,46,64,.35)'; g.fillRect(X0 + colW - 8, Y0 + 10, 6, rowH - 12);
      if (Rn() < .06) { g.fillStyle = 'rgba(112,128,72,.6)'; g.beginPath(); g.ellipse(X0 + colW / 2, Y0 + rowH - 8, 8, 5, 0, 0, 7); g.fill(); } });
  }
  for (let r = 0; r <= Math.round(n / rowH); r++) { const y = Math.round(r * n / Math.round(n / rowH)); g.fillStyle = 'rgba(64,34,46,.75)'; g.fillRect(0, y - 3, n, 6); } // the shadow under each course
  return c;
}
// river cobbles: rounded stones in two values each, warm joints
export function pCobble(seed = 23) {
  const n = 256, c = cv(n, n), g = c.getContext('2d'), Rn = hrng(seed); g.fillStyle = '#6d6259'; g.fillRect(0, 0, n, n);
  for (let y = 0; y < n; y += 14) for (let x = (y / 14 % 2) * 8; x < n; x += 16) { const cx = x + (Rn() - .5) * 4, cy = y + (Rn() - .5) * 4, rx = 6 + Rn() * 2, ry = 5 + Rn() * 1.5, b = pk2(Rn, ['#a39684', '#998b7a', '#ad9f8b', '#8f8473', '#b2a58f']), a = (Rn() - .5) * .8;
    wrapDraw(n, (ox, oy) => { g.fillStyle = '#7d7182'; g.beginPath(); g.ellipse(cx + ox + .8, cy + oy + 1.2, rx, ry, a, 0, 7); g.fill(); g.fillStyle = b; g.beginPath(); g.ellipse(cx + ox, cy + oy, rx, ry, a, 0, 7); g.fill(); g.fillStyle = 'rgba(255,246,222,.3)'; g.beginPath(); g.ellipse(cx + ox - 1.5, cy + oy - 1.6, rx * .5, ry * .4, a, 0, 7); g.fill(); }); }
  return c;
}
// cut-stone courses (cathedral, portada, columns): rosy andesite blocks, lit top edge, violet-grey bottom edge
export function pAshlar(seed = 29) {
  const n = 256, c = cv(n, n), g = c.getContext('2d'), Rn = hrng(seed); g.fillStyle = '#6e5e5c'; g.fillRect(0, 0, n, n);
  for (let y = 0, r = 0; y < n; y += 32, r++) for (let x = -(r % 2) * 30; x < n; x += 60) { const b = pk2(Rn, ['#a88f80', '#b19886', '#9c8676', '#b8a08c', '#a48a7c']);
    g.fillStyle = b; g.fillRect(x + 1.5, y + 1.5, 57, 29); g.fillStyle = 'rgba(255,240,215,.28)'; g.fillRect(x + 1.5, y + 1.5, 57, 3); g.fillStyle = 'rgba(80,66,96,.25)'; g.fillRect(x + 1.5, y + 26, 57, 4.5);
    if (Rn() < .3) { g.fillStyle = 'rgba(80,66,70,.12)'; g.beginPath(); g.ellipse(x + 10 + Rn() * 40, y + 8 + Rn() * 14, 8 + Rn() * 10, 4 + Rn() * 4, 0, 0, 7); g.fill(); } }
  return c;
}
// sidewalk flags: large pale stones, gently varied, thin warm joints
export function pFlags(seed = 31) {
  const n = 256, c = cv(n, n), g = c.getContext('2d'), Rn = hrng(seed); g.fillStyle = '#7d756c'; g.fillRect(0, 0, n, n);
  for (let y = 0, r = 0; y < n; y += 64, r++) for (let x = -(r % 2) * 40; x < n; x += 80) { g.fillStyle = pk2(Rn, ['#b6ad9e', '#aea596', '#bdb4a4', '#a99f90']); g.fillRect(x + 1.5, y + 1.5, 77, 61); g.fillStyle = 'rgba(255,248,232,.22)'; g.fillRect(x + 1.5, y + 1.5, 77, 3); g.fillStyle = 'rgba(90,80,100,.16)'; g.fillRect(x + 1.5, y + 58, 77, 4.5); }
  return c;
}
// highland grass: olive-to-fresh greens in soft patches with a few brushed tufts (no noise)
export function pGrass(seed = 37) {
  const n = 256, c = cv(n, n), g = c.getContext('2d'), Rn = hrng(seed); g.fillStyle = '#6c8648'; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 34; i++) { const x = Rn() * n, y = Rn() * n, r = 18 + Rn() * 46, col = pk2(Rn, ['rgba(140,160,80,.4)', 'rgba(84,118,60,.4)', 'rgba(160,150,84,.3)', 'rgba(96,132,66,.35)']), rot = Rn() * 3; wrapDraw(n, (ox, oy) => { g.fillStyle = col; g.beginPath(); g.ellipse(x + ox, y + oy, r, r * .6, rot, 0, 7); g.fill(); }); }
  for (let i = 0; i < 700; i++) { const x = Rn() * n, y = Rn() * n, l = 4 + Rn() * 6; g.strokeStyle = pk2(Rn, ['#8ea85a', '#5f8244', '#a4b46a', '#4f7040']); g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 1, y - l * .6, x + (Rn() - .5) * 4, y - l); g.stroke(); }
  return c;
}
// earth path: warm ochre, a few flat pebbles
export function pDirt(seed = 41) {
  const n = 256, c = cv(n, n), g = c.getContext('2d'), Rn = hrng(seed); g.fillStyle = '#8f7556'; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 26; i++) { const x = Rn() * n, y = Rn() * n, r = 16 + Rn() * 40, col = Rn() < .5 ? 'rgba(170,140,100,.35)' : 'rgba(110,88,74,.3)', rot = Rn() * 3; wrapDraw(n, (ox, oy) => { g.fillStyle = col; g.beginPath(); g.ellipse(x + ox, y + oy, r, r * .6, rot, 0, 7); g.fill(); }); }
  for (let i = 0; i < 120; i++) { const x = Rn() * n, y = Rn() * n, r = 1.5 + Rn() * 3; g.fillStyle = '#7a6658'; g.beginPath(); g.ellipse(x + .6, y + .8, r, r * .7, 0, 0, 7); g.fill(); g.fillStyle = pk2(Rn, ['#b8a284', '#a89276', '#c4ae90']); g.beginPath(); g.ellipse(x, y, r, r * .7, 0, 0, 7); g.fill(); }
  return c;
}
// painted planks: two values per board, a dark seam, a lit edge
export function pWood(base = '#6a4428', seed = 43) {
  const n = 256, c = cv(n, n), g = c.getContext('2d'), Rn = hrng(seed);
  for (let y = 0; y < n; y += 32) { g.fillStyle = sh(base, (Rn() - .5) * .25); g.fillRect(0, y, n, 32); g.fillStyle = 'rgba(255,230,190,.14)'; g.fillRect(0, y + 2, n, 3); g.fillStyle = 'rgba(50,30,36,.5)'; g.fillRect(0, y + 29, n, 3);
    for (let k = 0; k < 3; k++) { g.strokeStyle = 'rgba(60,36,30,.18)'; g.lineWidth = 1.5; const yy = y + 8 + Rn() * 16; g.beginPath(); g.moveTo(0, yy); g.bezierCurveTo(n * .3, yy + (Rn() - .5) * 5, n * .7, yy + (Rn() - .5) * 5, n, yy); g.stroke(); } }
  return c;
}

// corrugated iron, painted: crisp light/shadow ridges down the slope, a few panels in other greys and rust
export function pCalamina(seed = 47) {
  // painted, not physical: wide ridges and whole sheets in different greys and rust so the roof still reads from the street
  const n = 256, c = cv(n, n), g = c.getContext('2d'), Rn = hrng(seed);
  for (const px of [0, 128]) { const base = pk2(Rn, ['#98a2a8', '#a9aca4', '#8c959c', '#a3876c']); g.fillStyle = base; g.fillRect(px, 0, 128, n);
    for (let x = px; x < px + 128; x += 21.33) { g.fillStyle = 'rgba(255,252,238,.36)'; g.fillRect(x + 2, 0, 5, n); g.fillStyle = 'rgba(64,64,92,.32)'; g.fillRect(x + 13, 0, 7, n); }
    for (let k = 0; k < 2; k++) { const y0 = Rn() * n, h = 40 + Rn() * 80, cx = px + 20 + Rn() * 88; g.fillStyle = 'rgba(158,84,42,.42)'; g.beginPath(); g.ellipse(cx, y0, 16 + Rn() * 16, h / 2, 0, 0, 7); g.fill(); } }
  g.fillStyle = 'rgba(56,54,70,.5)'; g.fillRect(0, 0, 3, n); g.fillRect(128, 0, 3, n); g.fillRect(0, 126, n, 3); // sheet overlaps
  return c;
}

// painted wall ads, faded by sun and rain (Inca Kola, Gloria, Cusqueña): one 512×576 atlas, three bands
export function wallAds() {
  const c = cv(512, 576), g = c.getContext('2d'), Rn = hrng(61);
  const ad = (y, bg, f) => { g.save(); g.beginPath(); g.rect(0, y, 512, 192); g.clip(); g.fillStyle = bg; g.fillRect(0, y, 512, 192); f(y); // weathering: chalky bloom and a few peeled spots
    g.fillStyle = 'rgba(240,232,214,.14)'; g.fillRect(0, y, 512, 192); for (let i = 0; i < 10; i++) { g.fillStyle = 'rgba(240,232,214,' + (.04 + Rn() * .08) + ')'; g.beginPath(); g.ellipse(Rn() * 512, y + Rn() * 192, 30 + Rn() * 60, 14 + Rn() * 26, Rn() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 3; i++) { g.fillStyle = 'rgba(214,200,176,.8)'; g.beginPath(); g.ellipse(Rn() * 512, y + Rn() * 192, 4 + Rn() * 12, 3 + Rn() * 8, Rn() * 3, 0, 7); g.fill(); }
    g.restore(); };
  g.textAlign = 'center'; g.textBaseline = 'middle';
  ad(0, '#ffd400', y => { g.fillStyle = '#1d3f8f'; g.fillRect(0, y, 512, 14); g.fillRect(0, y + 178, 512, 14); g.font = 'italic 900 92px "Arial Black", Arial, sans-serif'; g.fillText('Inca Kola', 256, y + 92, 480); g.fillStyle = '#e30613'; g.font = 'bold 26px Arial'; g.fillText('BIEN HELADITA', 256, y + 152); });
  ad(192, '#fdf6e3', y => { g.fillStyle = '#d7262e'; for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; g.beginPath(); g.ellipse(80 + Math.cos(a) * 22, y + 96 + Math.sin(a) * 22, 18, 12, a, 0, 7); g.fill(); } g.fillStyle = '#ffd400'; g.beginPath(); g.arc(80, y + 96, 12, 0, 7); g.fill(); g.fillStyle = '#1b3f8f'; g.font = 'italic 900 96px Georgia, serif'; g.fillText('Gloria', 300, y + 90, 360); g.font = 'bold 26px Arial'; g.fillText('LECHE EVAPORADA', 300, y + 152); });
  ad(384, '#14110c', y => { g.strokeStyle = '#d4ab52'; g.lineWidth = 6; g.strokeRect(14, y + 14, 484, 164); g.fillStyle = '#d4ab52'; g.font = 'italic 900 86px Georgia, serif'; g.fillText('Cusqueña', 256, y + 88, 460); g.font = 'bold 24px Arial'; g.fillText('CERVEZA', 256, y + 148); });
  return c;
}
