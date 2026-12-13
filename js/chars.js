// Painted 2D character rig (front / back / side views) for billboards
import { sh } from './tex.js';
export const CW = 192, CH = 384;
const PI = Math.PI;

function grad(g, x1, x2, col, kl = .14, kr = -.32) { const gr = g.createLinearGradient(x1, 0, x2, 0); gr.addColorStop(0, sh(col, .16)); gr.addColorStop(.3, col); gr.addColorStop(.62, col); gr.addColorStop(.86, sh(col, -.24)); gr.addColorStop(1, sh(col, -.34)); return gr; }
// cartoon palette: punchier saturation
const satCache = new Map();
function sat(hex) { if (typeof hex !== 'string' || hex[0] !== '#') return hex; let v = satCache.get(hex); if (v) return v; const n = parseInt(hex.slice(1).padEnd(6, '0').slice(0, 6), 16); let r = (n >> 16 & 255) / 255, gg = (n >> 8 & 255) / 255, b = (n & 255) / 255; const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), l = (mx + mn) / 2; let h = 0, s2 = 0; if (mx !== mn) { const d = mx - mn; s2 = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (gg - b) / d + (gg < b ? 6 : 0) : mx === gg ? (b - r) / d + 2 : (r - gg) / d + 4; h /= 6; } s2 = Math.min(1, s2 * 1.18 + .02); const l2 = Math.min(.92, l * 1.03 + .01); const q = l2 < .5 ? l2 * (1 + s2) : l2 + s2 - l2 * s2, p2 = 2 * l2 - q; const f = t => { t = (t + 1) % 1; return t < 1 / 6 ? p2 + (q - p2) * 6 * t : t < .5 ? q : t < 2 / 3 ? p2 + (q - p2) * (2 / 3 - t) * 6 : p2; }; v = '#' + [f(h + 1 / 3), f(h), f(h - 1 / 3)].map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join(''); satCache.set(hex, v); return v; }
const lookCache = new WeakMap();
function cartoon(L) { let C = lookCache.get(L); if (C) return C; C = {}; for (const k in L) C[k] = sat(L[k]); lookCache.set(L, C); return C; }
const OUT = 'rgba(40,20,16,.5)';
function limb(g, x1, y1, x2, y2, w1, w2, col, k = 0) {
  if (k) col = sh(col, k);
  const dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1; let nx = -dy / l, ny = dx / l; if (nx > 0) { nx = -nx; ny = -ny; }
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, w = Math.max(w1, w2) / 2;
  const gr = g.createLinearGradient(mx + nx * w, my + ny * w, mx - nx * w, my - ny * w); gr.addColorStop(0, sh(col, .18)); gr.addColorStop(.32, col); gr.addColorStop(.6, col); gr.addColorStop(.88, sh(col, -.26)); gr.addColorStop(1, sh(col, -.36));
  // single capsule outline (cartoon line)
  const a = Math.atan2(ny, nx);
  g.beginPath(); g.moveTo(x1 + nx * w1 / 2, y1 + ny * w1 / 2); g.lineTo(x2 + nx * w2 / 2, y2 + ny * w2 / 2); g.arc(x2, y2, w2 / 2, a, a + PI, dx * ny - dy * nx > 0); g.lineTo(x1 - nx * w1 / 2, y1 - ny * w1 / 2); g.arc(x1, y1, w1 / 2, a + PI, a, dx * ny - dy * nx > 0); g.closePath();
  g.fillStyle = gr; g.fill(); g.strokeStyle = OUT; g.lineWidth = 1.3; g.stroke();
}
function ell(g, x, y, rx, ry, col, rot = 0) { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, 7); g.fill(); }
const lerpN = (a, b, t) => a + (b - a) * t;
const rot = (x, y, a, l) => [x + Math.sin(a) * l, y + Math.cos(a) * l]; // angle from vertical down, + = forward(+x)

/* ---------- weapons ---------- */
function weapon(g, w, x, y, ang, scale = 1) { // ang: direction of barrel/blade (radians, canvas)
  if (!w) return;
  g.save(); g.translate(x, y); g.rotate(ang); g.scale(scale, scale);
  if (w === 'rev' || w === 'pistol') {
    g.lineJoin = 'round'; const ol = () => { g.strokeStyle = 'rgba(0,0,0,.7)'; g.lineWidth = 1.3; g.stroke(); };
    if (w === 'rev') {
      // grip (wood), frame, cylinder, barrel with top rib and front sight
      g.save(); g.translate(-2, 3); g.rotate(1.12); g.beginPath(); g.moveTo(0, -5); g.lineTo(22, -6); g.quadraticCurveTo(27, 0, 22, 6); g.lineTo(0, 5); g.closePath(); const wg = g.createLinearGradient(0, -6, 0, 6); wg.addColorStop(0, '#7a4a26'); wg.addColorStop(1, '#3e2210'); g.fillStyle = wg; g.fill(); ol(); g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 1; for (let k = 5; k < 20; k += 4) { g.beginPath(); g.moveTo(k, -4); g.lineTo(k + 2, 4); g.stroke(); } g.restore();
      g.beginPath(); g.moveTo(-6, -5); g.lineTo(18, -5); g.lineTo(18, 6); g.lineTo(4, 7); g.lineTo(-6, 4); g.closePath(); g.fillStyle = '#2a2b30'; g.fill(); ol();
      g.beginPath(); g.arc(6, 11, 5, 0, PI); g.strokeStyle = '#1c1c20'; g.lineWidth = 2; g.stroke(); g.fillStyle = '#111'; g.fillRect(5, 6, 2, 5);
      const cg = g.createLinearGradient(0, -7, 0, 7); cg.addColorStop(0, '#6a6c74'); cg.addColorStop(.45, '#33343a'); cg.addColorStop(1, '#18181c'); g.fillStyle = cg; g.beginPath(); g.roundRect(0, -7, 16, 13, 3); g.fill(); ol(); g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 1; for (const yy of [-3, 1]) { g.beginPath(); g.moveTo(2, yy); g.lineTo(14, yy); g.stroke(); }
      const bg = g.createLinearGradient(0, -6, 0, 0); bg.addColorStop(0, '#70727a'); bg.addColorStop(1, '#202126'); g.fillStyle = bg; g.beginPath(); g.rect(16, -6, 32, 6); g.fill(); ol(); g.fillStyle = '#26272c'; g.fillRect(16, 0, 24, 3); g.fillStyle = '#111'; g.fillRect(44, -9, 3, 3); g.fillStyle = '#18181c'; g.fillRect(-9, -8, 5, 4);
      g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(18, -5.5, 28, 1.2);
    } else {
      g.save(); g.translate(0, 3); g.rotate(1.25); g.beginPath(); g.roundRect(0, -6, 22, 12, 3); g.fillStyle = '#141416'; g.fill(); ol(); g.strokeStyle = 'rgba(255,255,255,.08)'; for (let k = 4; k < 20; k += 3) { g.beginPath(); g.moveTo(k, -5); g.lineTo(k, 5); g.stroke(); } g.restore();
      g.beginPath(); g.arc(8, 9, 5, 0, PI); g.strokeStyle = '#161618'; g.lineWidth = 2.2; g.stroke(); g.fillStyle = '#0a0a0a'; g.fillRect(7, 5, 2, 5);
      g.beginPath(); g.rect(-6, 0, 34, 6); g.fillStyle = '#1c1c20'; g.fill(); ol();
      const sg = g.createLinearGradient(0, -8, 0, 1); sg.addColorStop(0, '#5a5c64'); sg.addColorStop(1, '#1e1f24'); g.fillStyle = sg; g.beginPath(); g.roundRect(-8, -8, 44, 9, 2); g.fill(); ol();
      g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 1; for (let k = -6; k < 2; k += 2) { g.beginPath(); g.moveTo(k, -7); g.lineTo(k, 0); g.stroke(); }
      g.fillStyle = '#0a0a0a'; g.fillRect(33, -10, 3, 2.5); g.fillRect(-7, -10, 4, 2.5); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(-6, -7.5, 40, 1.1); g.fillStyle = '#000'; g.beginPath(); g.arc(36, -3.5, 1.6, 0, 7); g.fill();
    }
  } else if (w === 'knife') {
    g.fillStyle = '#2a1a10'; g.fillRect(-6, -3, 12, 6); const gr = g.createLinearGradient(0, -3, 0, 3); gr.addColorStop(0, '#f0f2f5'); gr.addColorStop(1, '#8a9098'); g.fillStyle = gr; g.beginPath(); g.moveTo(6, -3); g.lineTo(32, -1); g.lineTo(6, 3); g.fill();
  } else if (w === 'machete') {
    g.fillStyle = '#3a2414'; g.fillRect(-8, -3.5, 16, 7); const gr = g.createLinearGradient(0, -6, 0, 6); gr.addColorStop(0, '#e8ecf0'); gr.addColorStop(.5, '#a8aeb6'); gr.addColorStop(1, '#6a7078'); g.fillStyle = gr;
    g.beginPath(); g.moveTo(8, -4); g.lineTo(70, -7); g.quadraticCurveTo(80, -2, 74, 5); g.lineTo(8, 4); g.fill(); g.fillStyle = 'rgba(120,70,40,.35)'; g.fillRect(30, -3, 14, 5);
  } else if (w === 'orb') {
    const gr = g.createRadialGradient(6, 0, 0, 6, 0, 16); gr.addColorStop(0, 'rgba(220,255,250,1)'); gr.addColorStop(.3, 'rgba(70,240,210,.8)'); gr.addColorStop(1, 'rgba(70,240,210,0)'); g.fillStyle = gr; g.fillRect(-12, -18, 36, 36);
  }
  g.restore();
}

/* ---------- heads ---------- */
function hairBack(g, L, hx, hy) { // long hair mass behind head (front view)
  if (L.hair === 'long') { g.fillStyle = grad(g, hx - 26, hx + 26, L.hairC); g.beginPath(); g.moveTo(hx - 21, hy - 10); g.quadraticCurveTo(hx - 30, hy + 40, hx - 24, hy + 64); g.lineTo(hx + 24, hy + 64); g.quadraticCurveTo(hx + 30, hy + 40, hx + 21, hy - 10); g.fill(); }
}
function headFront(g, L, hx, hy, st) {
  const sk = st.rev ? '#a3aaa2' : L.skin;
  limb(g, hx, hy + 18, hx, hy + 40, 17, 18, sk, -.15);
  g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(hx, hy + 26, 10, 5, 0, 0, 7); g.fill();
  ell(g, hx - 19, hy + 3, 4, 7, sh(sk, -.1)); ell(g, hx + 19, hy + 3, 4, 7, sh(sk, -.3));
  g.fillStyle = grad(g, hx - 19, hx + 19, sk, .16, -.28); g.beginPath();
  g.moveTo(hx - 18, hy - 4); g.bezierCurveTo(hx - 19, hy - 31, hx + 19, hy - 31, hx + 18, hy - 4); g.bezierCurveTo(hx + 18, hy + 13, hx + 9, hy + 25, hx, hy + 26); g.bezierCurveTo(hx - 9, hy + 25, hx - 18, hy + 13, hx - 18, hy - 4); g.fill();
  // cheek shadow / highlight
  g.fillStyle = 'rgba(80,30,20,.12)'; g.beginPath(); g.ellipse(hx + 10, hy + 9, 6, 8, 0, 0, 7); g.fill();
  g.fillStyle = 'rgba(255,230,200,.12)'; g.beginPath(); g.ellipse(hx - 10, hy + 4, 5, 6, 0, 0, 7); g.fill();
  // brows
  g.strokeStyle = L.hair === 'gray' ? '#8a847c' : sh(L.hairC, .05); g.lineWidth = L.f ? 1.6 : 2.6; g.lineCap = 'round';
  g.beginPath(); g.moveTo(hx - 3, hy - 5); g.quadraticCurveTo(hx - 8, hy - 8, hx - 13, hy - 5); g.moveTo(hx + 3, hy - 5); g.quadraticCurveTo(hx + 8, hy - 8, hx + 13, hy - 5); g.stroke();
  // eyes
  for (const s of [-1, 1]) {
    const ex = hx + s * 7.5, ey = hy + 2;
    if (st.rev) { const gr = g.createRadialGradient(ex, ey, 0, ex, ey, 7); gr.addColorStop(0, '#e8fffa'); gr.addColorStop(.35, '#46f0d2'); gr.addColorStop(1, 'rgba(70,240,210,0)'); g.fillStyle = gr; g.fillRect(ex - 8, ey - 8, 16, 16); g.fillStyle = '#021'; g.fillRect(ex - .6, ey - 2, 1.2, 4); continue; }
    ell(g, ex, ey, 4.6, 2.7, '#ece4d8'); ell(g, ex + .4, ey + .1, 2.3, 2.4, '#2a1810'); ell(g, ex + 1, ey - .7, .8, .8, 'rgba(255,255,255,.85)');
    g.strokeStyle = '#1a100a'; g.lineWidth = 1.7; g.beginPath(); g.moveTo(ex - 5, ey + .3); g.quadraticCurveTo(ex, ey - 4, ex + 5, ey - .3); g.stroke();
    if (L.f) { g.lineWidth = 1; g.beginPath(); g.moveTo(ex + s * 4.2, ey - 1); g.lineTo(ex + s * 6, ey - 2.4); g.stroke(); }
  }
  // nose
  g.strokeStyle = 'rgba(60,25,15,.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(hx + 2, hy + 2); g.quadraticCurveTo(hx + 4, hy + 9, hx + 2, hy + 12); g.stroke();
  ell(g, hx - 3, hy + 12.5, 1.6, 1, 'rgba(40,15,10,.5)'); ell(g, hx + 3, hy + 12.5, 1.6, 1, 'rgba(40,15,10,.5)'); ell(g, hx - .5, hy + 9.5, 2.4, 2, 'rgba(255,230,210,.15)');
  // mouth
  const lip = L.f ? '#9a4a44' : sh(sk, -.3);
  g.strokeStyle = lip; g.lineWidth = L.f ? 3 : 2; g.beginPath(); g.moveTo(hx - 6, hy + 17.5); g.quadraticCurveTo(hx, hy + (st.shout ? 21 : 18.5), hx + 6, hy + 17.5); g.stroke();
  if (st.shout) ell(g, hx, hy + 19, 4, 3, '#2a0a08');
  if (L.mus) { g.fillStyle = L.mus; g.beginPath(); g.moveTo(hx - 8, hy + 16); g.quadraticCurveTo(hx, hy + 12, hx + 8, hy + 16); g.quadraticCurveTo(hx, hy + 15, hx - 8, hy + 16); g.fill(); }
  if (L.beard) { g.fillStyle = L.beard; g.globalAlpha = .55; g.beginPath(); g.moveTo(hx - 17, hy + 4); g.bezierCurveTo(hx - 16, hy + 22, hx - 6, hy + 28, hx, hy + 28); g.bezierCurveTo(hx + 6, hy + 28, hx + 16, hy + 22, hx + 17, hy + 4); g.lineTo(hx + 13, hy + 14); g.quadraticCurveTo(hx, hy + 12, hx - 13, hy + 14); g.fill(); g.globalAlpha = 1; }
  if (L.glasses) { g.strokeStyle = '#2a2420'; g.lineWidth = 1.4; g.strokeRect(hx - 13, hy - 2, 10, 8); g.strokeRect(hx + 3, hy - 2, 10, 8); g.beginPath(); g.moveTo(hx - 3, hy + 1); g.lineTo(hx + 3, hy + 1); g.stroke(); }
  if (st.rev) { g.strokeStyle = 'rgba(70,240,210,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(hx - 16, hy - 8); g.lineTo(hx - 12, hy - 2); g.lineTo(hx - 14, hy + 6); g.moveTo(hx + 16, hy - 6); g.lineTo(hx + 13, hy + 2); g.stroke(); }
  hairFront(g, L, hx, hy);
}
function hairFront(g, L, hx, hy) {
  const c = L.hairC;
  if (L.hair === 'bun') {
    g.fillStyle = grad(g, hx - 21, hx + 21, c, .22, -.32); g.beginPath(); g.moveTo(hx - 20, hy + 4); g.bezierCurveTo(hx - 24, hy - 32, hx + 24, hy - 32, hx + 20, hy + 4);
    g.lineTo(hx + 18, hy - 5); g.quadraticCurveTo(hx + 10, hy - 16, hx + 1, hy - 15); g.quadraticCurveTo(hx - 10, hy - 16, hx - 18, hy - 5); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(hx + 1, hy - 15); g.lineTo(hx + 1, hy - 26); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.12)'; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(hx + 1, hy - 25); g.quadraticCurveTo(hx - 8 - i * 2, hy - 20, hx - 16, hy - 6 + i); g.stroke(); }
    ell(g, hx + 13, hy - 24, 8, 7, sh(c, .06));
  } else if (L.hair === 'short' || L.hair === 'gray') {
    g.fillStyle = grad(g, hx - 20, hx + 20, c, .2, -.3); g.beginPath(); g.moveTo(hx - 19, hy + 2); g.bezierCurveTo(hx - 23, hy - 30, hx + 23, hy - 30, hx + 19, hy + 2);
    { g.lineTo(hx + 17, hy - 9); g.quadraticCurveTo(hx + 8, hy - 15, hx - 3, hy - 13); g.quadraticCurveTo(hx - 12, hy - 15, hx - 17, hy - 6); }
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.1)'; g.lineWidth = 1; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(hx - 12 + i * 4, hy - 24); g.quadraticCurveTo(hx - 8 + i * 4, hy - 18, hx - 10 + i * 4, hy - 13); g.stroke(); }
  } else if (L.hair === 'long' || L.hair === 'braids') {
    g.fillStyle = grad(g, hx - 21, hx + 21, c, .25, -.3); g.beginPath(); g.moveTo(hx - 20, hy + 8); g.bezierCurveTo(hx - 24, hy - 32, hx + 24, hy - 32, hx + 20, hy + 8); g.lineTo(hx + 17, hy - 4); g.quadraticCurveTo(hx + 10, hy - 18, hx + .5, hy - 20); g.quadraticCurveTo(hx - 10, hy - 18, hx - 17, hy - 4); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1; g.beginPath(); g.moveTo(hx, hy - 24); g.lineTo(hx, hy - 20); g.stroke();
    if (L.hair === 'braids') for (const s of [-1, 1]) { for (let i = 0; i < 9; i++) { const by = hy + 14 + i * 10, bx = hx + s * (22 + i * .6); ell(g, bx, by, 5.2 - i * .2, 6, i % 2 ? sh(c, .12) : c, s * .3); } ell(g, hx + s * 27, hy + 108, 5, 6, L.tie || '#c0392b'); ell(g, hx + s * 27, hy + 116, 4, 5, L.tie2 || '#e8b030'); }
  }
}
function headBack(g, L, hx, hy, st) {
  const sk = st.rev ? '#a3aaa2' : L.skin;
  limb(g, hx, hy + 18, hx, hy + 40, 17, 18, sk, -.2);
  ell(g, hx - 19, hy + 3, 4, 7, sh(sk, -.15)); ell(g, hx + 19, hy + 3, 4, 7, sh(sk, -.35));
  const c = L.hairC;
  g.fillStyle = grad(g, hx - 20, hx + 20, c, .18, -.35); g.beginPath();
  if (L.hair === 'long') { g.moveTo(hx - 21, hy - 6); g.bezierCurveTo(hx - 24, hy - 32, hx + 24, hy - 32, hx + 21, hy - 6); g.quadraticCurveTo(hx + 29, hy + 40, hx + 24, hy + 66); g.lineTo(hx - 24, hy + 66); g.quadraticCurveTo(hx - 29, hy + 40, hx - 21, hy - 6); }
  else { g.moveTo(hx - 19, hy + 8); g.bezierCurveTo(hx - 23, hy - 31, hx + 23, hy - 31, hx + 19, hy + 8); g.quadraticCurveTo(hx + 12, hy + (L.hair === 'braids' ? 16 : 20), hx, hy + (L.hair === 'braids' ? 14 : 20)); g.quadraticCurveTo(hx - 12, hy + 18, hx - 19, hy + 8); }
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 1; for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(hx - 14 + i * 4, hy - 22); g.quadraticCurveTo(hx - 15 + i * 4.2, hy, hx - 13 + i * 3.8, hy + 14); g.stroke(); }
  if (L.hair === 'braids') for (const s of [-1, 1]) { for (let i = 0; i < 11; i++) ell(g, hx + s * 7, hy + 18 + i * 9, 5.2 - i * .15, 5.5, i % 2 ? sh(c, .12) : c, s * .2); ell(g, hx + s * 7, hy + 120, 5, 6, L.tie || '#c0392b'); }
  if (L.hair === 'bun') ell(g, hx, hy - 6, 10, 9, sh(c, .05));
}
function headSide(g, L, hx, hy, st) { // facing right
  const sk = st.rev ? '#a3aaa2' : L.skin;
  limb(g, hx + 1, hy + 18, hx - 1, hy + 40, 16, 18, sk, -.2);
  g.fillStyle = grad(g, hx - 18, hx + 22, sk, .1, -.15); g.beginPath();
  g.moveTo(hx - 17, hy + 4); g.bezierCurveTo(hx - 20, hy - 28, hx + 14, hy - 33, hx + 17, hy - 10); g.lineTo(hx + 19, hy - 3); g.lineTo(hx + 18, hy + 1); g.lineTo(hx + 24, hy + 10); g.lineTo(hx + 19, hy + 12); g.quadraticCurveTo(hx + 20, hy + 16, hx + 18, hy + 18); g.lineTo(hx + 19, hy + 21);
  g.quadraticCurveTo(hx + 16, hy + 27, hx + 8, hy + 27); g.quadraticCurveTo(hx - 4, hy + 26, hx - 9, hy + 18); g.quadraticCurveTo(hx - 17, hy + 14, hx - 17, hy + 4); g.fill();
  ell(g, hx - 3, hy + 4, 4.5, 7, sh(sk, -.18));
  if (st.rev) { const gr = g.createRadialGradient(hx + 12, hy + 1, 0, hx + 12, hy + 1, 7); gr.addColorStop(0, '#e8fffa'); gr.addColorStop(.4, '#46f0d2'); gr.addColorStop(1, 'rgba(70,240,210,0)'); g.fillStyle = gr; g.fillRect(hx + 4, hy - 7, 16, 16); }
  else { ell(g, hx + 13, hy + 1, 2.6, 2, '#ddd3c6'); ell(g, hx + 14, hy + 1, 1.6, 1.8, '#2a1810'); g.strokeStyle = '#1a100a'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(hx + 10, hy - .5); g.lineTo(hx + 16, hy - .5); g.stroke(); }
  g.strokeStyle = L.hairC; g.lineWidth = 2.4; g.beginPath(); g.moveTo(hx + 9, hy - 5); g.lineTo(hx + 17, hy - 5); g.stroke();
  g.strokeStyle = L.f ? '#9a4a44' : sh(sk, -.3); g.lineWidth = 2; g.beginPath(); g.moveTo(hx + 18, hy + 17); g.lineTo(hx + 13, hy + 17); g.stroke();
  if (L.mus) { g.fillStyle = L.mus; g.fillRect(hx + 12, hy + 13, 8, 3); }
  if (L.beard) { g.fillStyle = L.beard; g.globalAlpha = .55; g.beginPath(); g.moveTo(hx - 6, hy + 8); g.quadraticCurveTo(hx - 4, hy + 26, hx + 8, hy + 28); g.quadraticCurveTo(hx + 18, hy + 26, hx + 19, hy + 19); g.lineTo(hx + 10, hy + 15); g.fill(); g.globalAlpha = 1; }
  if (L.glasses) { g.strokeStyle = '#2a2420'; g.lineWidth = 1.4; g.strokeRect(hx + 8, hy - 3, 10, 8); g.beginPath(); g.moveTo(hx + 8, hy); g.lineTo(hx - 3, hy - 1); g.stroke(); }
  const c = L.hairC; g.fillStyle = grad(g, hx - 20, hx + 18, c, .2, -.3); g.beginPath();
  if (L.hair === 'long') { g.moveTo(hx + 14, hy - 12); g.bezierCurveTo(hx + 10, hy - 34, hx - 24, hy - 32, hx - 21, hy + 2); g.quadraticCurveTo(hx - 26, hy + 40, hx - 16, hy + 64); g.lineTo(hx - 4, hy + 62); g.quadraticCurveTo(hx - 8, hy + 30, hx - 4, hy + 10); g.quadraticCurveTo(hx + 2, hy - 8, hx + 14, hy - 12); }
  else { g.moveTo(hx + 15, hy - 11); g.bezierCurveTo(hx + 10, hy - 34, hx - 24, hy - 32, hx - 20, hy + 8); g.quadraticCurveTo(hx - 14, hy + 16, hx - 7, hy + 16); g.quadraticCurveTo(hx - 9, hy + 4, hx - 7, hy - 4); g.quadraticCurveTo(hx + 2, hy - 10, hx + 15, hy - 11); }
  g.fill();
  if (L.hair === 'braids') { for (let i = 0; i < 10; i++) ell(g, hx - 14 - i * .5, hy + 16 + i * 9, 5, 5.5, i % 2 ? sh(c, .12) : c); ell(g, hx - 19, hy + 108, 5, 6, L.tie || '#c0392b'); }
  if (L.hair === 'bun') ell(g, hx - 16, hy - 8, 9, 9, c);
}
function hat(g, L, hx, hy, view) {
  if (!L.hat) return;
  const c = L.hatC;
  if (L.hat === 'cap') {
    g.fillStyle = grad(g, hx - 20, hx + 20, c); g.beginPath(); g.moveTo(hx - 20, hy - 12); g.quadraticCurveTo(hx - 18, hy - 32, hx, hy - 33); g.quadraticCurveTo(hx + 18, hy - 32, hx + 20, hy - 12); g.closePath(); g.fill();
    g.fillStyle = sh(c, -.4); g.fillRect(hx - 21, hy - 14, 42, 5);
    if (view === 'f') { g.fillStyle = '#111'; g.beginPath(); g.ellipse(hx, hy - 10, 20, 5, 0, 0, PI); g.fill(); ell(g, hx, hy - 22, 4, 4, '#c9a24a'); }
    if (view === 's') { g.fillStyle = '#111'; g.beginPath(); g.moveTo(hx + 10, hy - 12); g.lineTo(hx + 30, hy - 9); g.lineTo(hx + 10, hy - 8); g.fill(); }
  } else if (L.hat === 'chullo') {
    g.fillStyle = grad(g, hx - 21, hx + 21, c); g.beginPath(); g.moveTo(hx - 21, hy - 2); g.bezierCurveTo(hx - 23, hy - 38, hx + 23, hy - 38, hx + 21, hy - 2); g.closePath(); g.fill();
    for (const s of view === 's' ? [-1] : [-1, 1]) { g.fillStyle = c; g.beginPath(); g.moveTo(hx + s * 21, hy - 6); g.lineTo(hx + s * 21, hy + 16); g.lineTo(hx + s * 14, hy + 10); g.lineTo(hx + s * 14, hy - 6); g.fill(); g.strokeStyle = L.hatC2 || '#e8d070'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(hx + s * 18, hy + 14); g.lineTo(hx + s * 18, hy + 34); g.stroke(); ell(g, hx + s * 18, hy + 36, 3, 4, L.hatC2 || '#e8d070'); }
    g.strokeStyle = L.hatC2 || '#efe6cf'; g.lineWidth = 3; g.beginPath(); for (let x = -20; x <= 20; x += 6) { g.lineTo(hx + x, hy - 10 - (x / 6 % 2 ? 5 : 0)); } g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 2; g.beginPath(); g.moveTo(hx - 19, hy - 20); g.lineTo(hx + 19, hy - 20); g.stroke();
    ell(g, hx, hy - 33, 6, 6, L.hatC2 || '#efe6cf');
  } else if (L.hat === 'som') {
    g.fillStyle = sh(c, -.3); g.beginPath(); g.ellipse(hx, hy - 16, view === 's' ? 30 : 32, 6, 0, 0, 7); g.fill();
    g.fillStyle = grad(g, hx - 16, hx + 16, c, .1, -.3); g.beginPath(); g.moveTo(hx - 15, hy - 17); g.lineTo(hx - 13, hy - 54); g.quadraticCurveTo(hx, hy - 58, hx + 13, hy - 54); g.lineTo(hx + 15, hy - 17); g.fill();
    g.fillStyle = L.hatC2 || '#2a2420'; g.fillRect(hx - 15, hy - 27, 30, 6);
  }
}

/* ---------- torso ---------- */
function torsoFront(g, L, cx, b, sw, hw, back) {
  const hem = L.top === 'blouse' ? 196 : 214, y0 = 98 + b, col = L.topC;
  g.fillStyle = grad(g, cx - sw, cx + sw, col); g.beginPath();
  g.moveTo(cx - 10, y0); g.quadraticCurveTo(cx - sw + 5, y0 + 2, cx - sw, y0 + 16); g.lineTo(cx - sw + 3, y0 + 46); g.quadraticCurveTo(cx - hw - 3, y0 + 80, cx - hw - 2, hem + b);
  g.lineTo(cx + hw + 2, hem + b); g.quadraticCurveTo(cx + hw + 3, y0 + 80, cx + sw - 3, y0 + 46); g.lineTo(cx + sw, y0 + 16); g.quadraticCurveTo(cx + sw - 5, y0 + 2, cx + 10, y0); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx - sw + 8, y0 + 40); g.quadraticCurveTo(cx - sw + 14, y0 + 56, cx - sw + 10, y0 + 72); g.moveTo(cx + sw - 8, y0 + 40); g.quadraticCurveTo(cx + sw - 14, y0 + 56, cx + sw - 10, y0 + 72); g.stroke();
  if (back) {
    if (L.top === 'jacket') { g.fillStyle = sh(col, -.15); g.beginPath(); g.ellipse(cx, y0 + 6, 18, 9, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.moveTo(cx, y0 + 14); g.lineTo(cx, hem + b - 8); g.stroke(); }
    if (L.top === 'uniform') { g.fillStyle = '#151515'; g.fillRect(cx - hw - 2, 182 + b, (hw + 2) * 2, 8); }
    g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(cx - hw - 2, hem + b - 7, (hw + 2) * 2, 7);
    if (L.lliclla) { const lc = L.lliclla; g.fillStyle = lc; g.beginPath(); g.moveTo(cx - sw - 2, y0 + 10); g.lineTo(cx + sw + 2, y0 + 10); g.lineTo(cx + sw - 2, y0 + 88); g.quadraticCurveTo(cx, y0 + 100, cx - sw + 2, y0 + 88); g.fill(); for (let i = 0; i < 7; i++) { g.fillStyle = ['#e8b030', '#1f6f5f', '#efe6cf', '#2a2a6a'][i % 4]; g.fillRect(cx - sw + 2, y0 + 18 + i * 11, (sw - 2) * 2, 3); } g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(cx + 4, y0 + 10, sw - 4, 80); }
    return;
  }
  if (L.top === 'jacket') {
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx + 1, y0 + 6); g.lineTo(cx + 1, hem + b); g.stroke();
    g.fillStyle = sh(col, -.25); g.beginPath(); g.moveTo(cx - 10, y0); g.lineTo(cx - 2, y0 + 22); g.lineTo(cx - 14, y0 + 8); g.fill(); g.beginPath(); g.moveTo(cx + 10, y0); g.lineTo(cx + 3, y0 + 22); g.lineTo(cx + 14, y0 + 8); g.fill();
    if (L.top2) { g.fillStyle = L.top2; g.beginPath(); g.moveTo(cx - 6, y0 + 2); g.lineTo(cx, y0 + 18); g.lineTo(cx + 6, y0 + 2); g.fill(); }
    g.strokeStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.moveTo(cx - hw + 2, 182 + b); g.lineTo(cx - hw + 10, 196 + b); g.moveTo(cx + hw - 2, 182 + b); g.lineTo(cx + hw - 10, 196 + b); g.stroke();
    g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(cx - hw - 2, hem + b - 7, (hw + 2) * 2, 7);
  } else if (L.top === 'chompa') {
    for (let i = -sw + 4; i < sw - 4; i += 8) { g.fillStyle = L.pat || '#e0c070'; g.beginPath(); g.moveTo(cx + i, y0 + 34); g.lineTo(cx + i + 4, y0 + 28); g.lineTo(cx + i + 8, y0 + 34); g.lineTo(cx + i + 4, y0 + 40); g.fill(); }
    g.fillStyle = L.pat2 || '#efe6cf'; g.fillRect(cx - sw + 4, y0 + 24, (sw - 4) * 2, 2); g.fillRect(cx - sw + 4, y0 + 43, (sw - 4) * 2, 2);
    g.fillStyle = sh(col, -.2); g.beginPath(); g.ellipse(cx, y0 + 2, 11, 5, 0, 0, PI); g.fill();
    g.fillStyle = 'rgba(0,0,0,.18)'; for (let x = cx - hw; x < cx + hw; x += 3) g.fillRect(x, hem + b - 8, 1.5, 8);
  } else if (L.top === 'uniform') {
    for (const s of [-1, 1]) { g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1.5; g.strokeRect(cx + s * 13 - 8, y0 + 22, 16, 18); g.fillStyle = sh(col, -.15); g.fillRect(cx + s * 13 - 8, y0 + 22, 16, 5); g.fillStyle = sh(col, -.2); g.fillRect(cx + s * (sw - 10) - 6, y0 + 8, 12, 5); }
    g.fillStyle = '#c9a24a'; g.beginPath(); g.moveTo(cx - 14, y0 + 14); g.lineTo(cx - 10, y0 + 22); g.lineTo(cx - 18, y0 + 22); g.fill();
    g.fillStyle = '#2a2a22'; g.beginPath(); g.moveTo(cx - 4, y0 + 2); g.lineTo(cx + 4, y0 + 2); g.lineTo(cx + 2, y0 + 40); g.lineTo(cx, y0 + 44); g.lineTo(cx - 2, y0 + 40); g.fill();
    g.fillStyle = '#151515'; g.fillRect(cx - hw - 2, 182 + b, (hw + 2) * 2, 8); g.fillStyle = '#b8a060'; g.fillRect(cx - 5, 182 + b, 10, 8);
  } else if (L.top === 'suit') {
    g.fillStyle = L.shirt || '#e8e4da'; g.beginPath(); g.moveTo(cx - 9, y0); g.lineTo(cx + 9, y0); g.lineTo(cx + 3, y0 + 62); g.lineTo(cx - 3, y0 + 62); g.fill();
    g.fillStyle = L.tie || '#7a1c1c'; g.beginPath(); g.moveTo(cx - 3, y0 + 3); g.lineTo(cx + 3, y0 + 3); g.lineTo(cx + 4, y0 + 50); g.lineTo(cx, y0 + 56); g.lineTo(cx - 4, y0 + 50); g.fill();
    g.fillStyle = sh(col, -.2); g.beginPath(); g.moveTo(cx - 10, y0); g.lineTo(cx - 3, y0 + 62); g.lineTo(cx - 16, y0 + 30); g.fill(); g.beginPath(); g.moveTo(cx + 10, y0); g.lineTo(cx + 3, y0 + 62); g.lineTo(cx + 16, y0 + 30); g.fill();
    ell(g, cx, y0 + 76, 2, 2, '#111'); ell(g, cx, y0 + 92, 2, 2, '#111');
    if (L.sash) { g.strokeStyle = '#c0282e'; g.lineWidth = 9; g.beginPath(); g.moveTo(cx - sw + 6, y0 + 10); g.lineTo(cx + hw, y0 + 96); g.stroke(); g.strokeStyle = '#eee'; g.lineWidth = 3; g.stroke(); }
  } else if (L.top === 'blouse') {
    if (L.lliclla) { g.fillStyle = L.lliclla; g.beginPath(); g.moveTo(cx - sw - 1, y0 + 12); g.quadraticCurveTo(cx - 6, y0 + 30, cx - 4, y0 + 46); g.lineTo(cx + 4, y0 + 46); g.quadraticCurveTo(cx + 6, y0 + 30, cx + sw + 1, y0 + 12); g.lineTo(cx + sw - 4, y0 + 2); g.quadraticCurveTo(cx, y0 + 26, cx - sw + 4, y0 + 2); g.fill(); for (let i = 0; i < 3; i++) { g.strokeStyle = ['#e8b030', '#1f6f5f', '#efe6cf'][i]; g.lineWidth = 2; g.beginPath(); g.moveTo(cx - sw + 2, y0 + 8 + i * 4); g.quadraticCurveTo(cx, y0 + 32 + i * 4, cx + sw - 2, y0 + 8 + i * 4); g.stroke(); } ell(g, cx, y0 + 48, 7, 6, sh(L.lliclla, -.2)); ell(g, cx, y0 + 48, 3, 3, '#c9a24a'); }
  }
  if (L.vest) { g.fillStyle = L.vest; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx + s * 8, y0 + 4); g.lineTo(cx + s * (sw - 6), y0 + 12); g.lineTo(cx + s * (hw + 1), hem + b - 4); g.lineTo(cx + s * 6, hem + b - 4); g.fill(); } }
}
function bottomFront(g, L, cx, b, hw, ph, mv, view) {
  if (L.bot === 'pollera') {
    const sway = Math.sin(ph) * 5 * mv, c = L.botC;
    g.fillStyle = '#efe6cf'; g.beginPath(); g.moveTo(cx - 54 + sway, 306); for (let x = -54; x <= 54; x += 6) g.lineTo(cx + x + sway, 310 + (x / 6 % 2 ? 3 : 0)); g.lineTo(cx + 52, 296); g.lineTo(cx - 52, 296); g.fill();
    g.fillStyle = grad(g, cx - 56, cx + 56, c, .15, -.35); g.beginPath(); g.moveTo(cx - hw - 4, 176 + b); g.quadraticCurveTo(cx - 40, 220, cx - 54 + sway, 304); g.quadraticCurveTo(cx, 312, cx + 54 + sway, 304); g.quadraticCurveTo(cx + 40, 220, cx + hw + 4, 176 + b); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = 2; for (let x = -40; x <= 40; x += 10) { g.beginPath(); g.moveTo(cx + x * .3, 196 + b); g.quadraticCurveTo(cx + x * .8, 250, cx + x * 1.2 + sway, 304); g.stroke(); }
    for (const [yy, col] of [[280, L.bot2 || '#e0b040'], [292, L.bot3 || '#c0392b']]) { g.strokeStyle = col; g.lineWidth = 4; g.beginPath(); g.moveTo(cx - 49 + sway, yy); g.quadraticCurveTo(cx, yy + 8, cx + 49 + sway, yy); g.stroke(); }
    return true;
  }
  if (L.bot === 'skirt') { g.fillStyle = grad(g, cx - 34, cx + 34, L.botC); g.beginPath(); g.moveTo(cx - hw - 3, 176 + b); g.lineTo(cx - 34, 274); g.quadraticCurveTo(cx, 280, cx + 34, 274); g.lineTo(cx + hw + 3, 176 + b); g.fill(); return true; }
  return false;
}
function backpack(g, L, cx, b, view) {
  if (!L.backpack) return;
  const c = L.backpack;
  if (view === 'b') { g.fillStyle = grad(g, cx - 26, cx + 26, c); g.beginPath(); g.roundRect(cx - 25, 112 + b, 50, 72, 12); g.fill(); g.fillStyle = sh(c, -.2); g.beginPath(); g.roundRect(cx - 18, 148 + b, 36, 30, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx - 16, 150 + b); g.lineTo(cx + 16, 150 + b); g.stroke(); g.strokeStyle = '#111'; g.beginPath(); g.moveTo(cx - 12, 118 + b); g.lineTo(cx + 12, 118 + b); g.stroke(); ell(g, cx + 14, 162 + b, 2, 4, '#c9a24a'); }
  else if (view === 'f') { g.fillStyle = sh(c, -.2); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx + s * 12, 100 + b); g.lineTo(cx + s * 18, 100 + b); g.lineTo(cx + s * 22, 170 + b); g.lineTo(cx + s * 16, 170 + b); g.fill(); } }
  else { g.fillStyle = grad(g, cx - 44, cx - 14, c); g.beginPath(); g.roundRect(cx - 42, 112 + b, 28, 70, 10); g.fill(); g.fillStyle = sh(c, -.3); g.fillRect(cx - 10, 104 + b, 5, 60); }
}

/* ---------- main painter ---------- */
// st: {view:'f'|'b'|'s', ph, mv, run, act, t, wep, rev, shout}
function bigHead(g, hx, hy, fn) { g.save(); g.translate(hx, hy + 34); g.translate(-hx, -(hy + 34)); fn(); g.restore(); }
function gunFront(g, w, x, y) {
  g.save(); g.translate(x, y);
  if (w === 'rev') { g.fillStyle = '#26272c'; g.beginPath(); g.arc(0, 9, 10, 0, 7); g.fill(); g.strokeStyle = 'rgba(0,0,0,.7)'; g.lineWidth = 1.3; g.stroke(); g.fillStyle = '#0c0c0e'; for (let k = 0; k < 6; k++) { const a = k / 6 * PI * 2; g.beginPath(); g.arc(Math.cos(a) * 5.5, 9 + Math.sin(a) * 5.5, 1.8, 0, 7); g.fill(); }
    g.fillStyle = '#3a3b42'; g.beginPath(); g.arc(0, -3, 5.5, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#000'; g.beginPath(); g.arc(0, -3, 2.6, 0, 7); g.fill(); g.fillStyle = '#111'; g.fillRect(-1.2, -11, 2.4, 3); }
  else { g.fillStyle = '#1e1f24'; g.beginPath(); g.roundRect(-8, -9, 16, 13, 2.5); g.fill(); g.strokeStyle = 'rgba(0,0,0,.7)'; g.lineWidth = 1.3; g.stroke(); g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(-7, -8.5, 14, 1.2); g.fillStyle = '#000'; g.beginPath(); g.arc(0, -3, 2.7, 0, 7); g.fill(); g.fillStyle = '#0a0a0a'; g.fillRect(-1.3, -12, 2.6, 3); g.fillStyle = '#141416'; g.fillRect(-6, 4, 12, 8); }
  g.restore();
}
export function paintChar(g, L0, st) {
  g.clearRect(0, 0, CW, CH);
  const L = cartoon(L0);
  g.save();
  const cx = 96, view = st.view, mv = st.mv || 0, ph = st.ph || 0, run = st.run ? 1.5 : 1, act = st.act || 'idle', t = st.t || 0;
  if (L.f || L.small) { g.translate(cx, 376); g.scale(L.small ? .9 : .95, L.small ? .9 : .95); g.translate(-cx, -376); }
  if (L.big) { g.translate(cx, 376); g.scale(1.08, 1.08); g.translate(-cx, -376); }
  const kick = act === 'kick', kt = st.t || 0, pe0 = x => x * x * (3 - 2 * x), kl = kick ? (kt < .28 ? pe0(kt / .28) : kt < .7 ? 1 : 1 - pe0((kt - .7) / .3)) : 0, ke = kick ? (kt < .22 ? 0 : kt < .4 ? pe0((kt - .22) / .18) : kt < .58 ? 1 : Math.max(0, 1 - pe0((kt - .58) / .25))) : 0;
  const fist = (act === 'atk' && !st.wep) || kick, pe = x => x * x * (3 - 2 * x), tt = st.t || 0, ext = !fist || kick ? 0 : tt < .18 ? 0 : tt < .38 ? pe((tt - .18) / .2) : 1 - pe(Math.min(1, (tt - .38) / .62));
  let lean = 0; if (act === 'hurt') lean = -.12; if (fist && view === 's') lean = ext * .03; if (kick) lean = view === 's' ? -.11 * kl : 0; if (act === 'stag') lean = Math.sin(t * 20) * .08; if (st.run && view === 's') lean = .12;
  if (lean) { g.translate(cx, 376); g.rotate(view === 'f' ? -lean * .5 : view === 'b' ? lean * .5 : lean); g.translate(-cx, -376); }
  const breath = Math.sin(t * 2) * .8 * (1 - mv);
  let b = -mv * Math.abs(Math.sin(ph)) * 3.2 * run + breath; const sw = L.f ? 28 : 33, hw = L.f ? 25 : 21; let hy = 60 + b;
  const amp = st.amp != null ? st.amp : .42 * mv * run, flexK = st.run ? 1.35 : .72;
  // weight shift over the stance leg (front/back views)
  if (view !== 's' && mv > 0 && act !== 'aim') g.translate(-Math.sin(ph) * 2.6 * mv * (view === 'b' ? -1 : 1), 0);
  const skin = st.rev ? '#a3aaa2' : L.skin, armC = L.top === 'blouse' && L.lliclla ? L.topC : L.topC;
  const W = st.wep;

if (act === 'ride' && view !== 's') {
    // seated on a bike, seen from the front or the back: knees rise and fall with the pedals, hands forward on the bars
    const back = view === 'b', crank = st.crank || 0, pol = L.bot === 'pollera', legC = pol || L.bot === 'skirt' ? (L.sock || '#3a2a24') : L.botC;
    b = breath * .5; hy = 60 + b;
    if (!back) bigHead(g, cx, hy, () => hairBack(g, L, cx, hy));
    const aimR = !!st.aim, aimFB = () => { if (!aimR) return; const sx = cx + sw - 4, sy = 116 + b; if (back) { limb(g, sx, sy, cx + 10, 122 + b, 19, 15, L.topC, -.15); g.fillStyle = '#16171b'; g.fillRect(cx + 7, 106 + b, 4, 10); } else { limb(g, sx, sy, cx + 12, 134 + b, 19, 15, L.topC, -.15); ell(g, cx + 12, 134 + b, 7.5, 7, skin); g.save(); g.translate(cx + 12, 121 + b); g.scale(1.3, 1.3); gunFront(g, st.aimW || 'rev', 0, 0); g.restore(); } };
    const armsFB = () => { for (const s of [-1, 1]) { if (aimR && s === 1) continue; const sx = cx + s * (sw - 4), sy = 116 + b, ex = cx + s * (sw + 7), ey = 152 + b, hx = cx + s * 30, hy2 = back ? 150 + b : 176 + b; limb(g, sx, sy, ex, ey, 19, 16, L.topC, s > 0 ? -.15 : 0); limb(g, ex, ey, hx, hy2, 16, 12, L.topC, s > 0 ? -.15 : 0); if (!back) ell(g, hx, hy2 + 3, 6.5, 7, skin); } };
    for (const s of [-1, 1]) { const p = st.moto ? 0 : Math.sin(crank + (s > 0 ? 0 : PI)), kx = cx + s * (st.moto ? 34 : 17), ky = st.moto ? 248 : 262 - p * 12, ax = cx + s * (st.moto ? 36 : 15), ay = st.moto ? 316 : 326 - p * 20;
      limb(g, cx + s * 11, 200 + b, kx, ky, pol ? 15 : 30, pol ? 13 : 22, legC, s > 0 ? -.12 : 0); limb(g, kx, ky, ax, ay, pol ? 13 : 21, pol ? 10 : 14, legC, s > 0 ? -.12 : 0);
      ell(g, ax, ay + 8, 10, 7, sh(L.shoe || '#221a14', back ? .3 : 0)); }
    if (!pol && L.bot !== 'skirt') { g.fillStyle = grad(g, cx - hw, cx + hw, L.botC); g.beginPath(); g.moveTo(cx - hw - 1, 190 + b); g.lineTo(cx + hw + 1, 190 + b); g.lineTo(cx + 5, 228 + b); g.lineTo(cx - 5, 228 + b); g.fill(); }
    bottomFront(g, L, cx, b, hw, 0, 0, view);
    if (back) { armsFB(); backpack(g, L, cx, b, 'x'); }
    torsoFront(g, L, cx, b, sw, hw, back);
    if (back) backpack(g, L, cx, b, 'b'); else { backpack(g, L, cx, b, 'f'); armsFB(); }
    bigHead(g, cx, hy, () => { if (back) headBack(g, L, cx, hy, st); else headFront(g, L, cx, hy, st); hat(g, L, cx, hy, view); });
    aimFB();
  } else if (view === 'f' || view === 'b') {
    const back = view === 'b';
    if (!back) bigHead(g, cx, hy, () => hairBack(g, L, cx, hy));
    // legs
    const pol = L.bot === 'pollera', legC = pol || L.bot === 'skirt' ? (L.sock || '#3a2a24') : L.botC;
    for (const s of [-1, 1]) {
      const lift = mv * Math.max(0, Math.sin(ph + (s > 0 ? 0 : PI))) * run;
      let kx = cx + s * 12, ky = 284 - lift * 10, ax = cx + s * 12, ay = 360 - lift * 22;
      if (kick && s === 1) { kx = cx + s * 15; ky = 284 - kl * 48; ax = cx + s * 12; ay = back ? 340 - kl * 64 - ke * 34 : 348 - kl * 44 - ke * 74; }
      limb(g, cx + s * 11, 200 + b, kx, ky, pol ? 15 : 30, pol ? 13 : 22, legC, s > 0 ? -.12 : 0);
      limb(g, kx, ky, ax, ay, pol ? 13 : 21, pol ? 10 : 14, legC, s > 0 ? -.12 : 0);
      const shoe = L.shoe || '#221a14';
      if (kick && s === 1 && !back && kl > .05) { const z = 1 + ke * .55; g.fillStyle = '#2a1e16'; g.beginPath(); g.ellipse(ax, ay + 4, 10 * z, 13 * z, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1.2; for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(ax - 7 * z, ay + 4 + k * 4 * z); g.lineTo(ax + 7 * z, ay + 4 + k * 4 * z); g.stroke(); } }
      else if (back && lift > .2) { ell(g, ax, ay + 10, 10, 7, sh(shoe, .35)); } else { g.fillStyle = grad(g, ax - 11, ax + 11, shoe); g.beginPath(); g.ellipse(ax, ay + 10, 11, 8, 0, PI, 0); g.lineTo(ax + 11, ay + 14); g.lineTo(ax - 11, ay + 14); g.fill(); g.fillStyle = 'rgba(255,255,255,.15)'; g.fillRect(ax - 8, ay + 5, 5, 2); }
    }
    if (!pol && L.bot !== 'skirt') { g.fillStyle = grad(g, cx - hw, cx + hw, L.botC); g.beginPath(); g.moveTo(cx - hw - 1, 190 + b); g.lineTo(cx + hw + 1, 190 + b); g.lineTo(cx + 3, 226 + b); g.lineTo(cx - 3, 226 + b); g.fill(); }
    bottomFront(g, L, cx, b, hw, ph, mv, view);
    // arms
    const armPose = s => { // returns [sx,sy,ex,ey,wx,wy]
      const sx = cx + s * (sw - 4), sy = 116 + b;
      if ((act === 'aim' && (W === 'rev' || W === 'pistol' || W === 'orb')) || act === 'guard') {
        if (back) return [sx, sy, cx + s * (sw + 6), 132 + b, cx + s * 8, 122 + b];
        return [sx, sy, cx + s * (sw - 2), 150 + b, cx + s * 5, act === 'guard' ? 92 + b : 138 + b];
      }
      if (fist) { // boxing guard: fists at the chin; the right hand drives straight out toward the target
        const g0 = [sx, sy, cx + s * (sw + 1), 160 + b, cx + s * 11, 98 + b];
        if (s !== 1) return g0;
        if (back) return [sx, sy - ext * 4, lerpN(cx + s * (sw + 1), cx + s * (sw + 7), ext), lerpN(160, 126, ext) + b, lerpN(cx + s * 11, cx + s * 6, ext), lerpN(98, 108, ext) + b];
        return [sx, sy - ext * 3, lerpN(cx + s * (sw + 1), cx + s * (sw - 5), ext), lerpN(160, 132, ext) + b, lerpN(cx + s * 11, cx + s * 6, ext), lerpN(98, 118, ext) + b];
      }
      if (act === 'atk' && s === 1) { // swing / punch with right arm (screen right in back view)
        const k = t; if (W === 'knife' || W === 'machete') { const a = back ? (-2.6 + 3.4 * k) : (2.6 - 3.4 * k); const [ex, ey] = rot(sx, sy, a, 46); const [wx, wy] = rot(ex, ey, a + (back ? .3 : -.3), 42); return [sx, sy, ex, ey, wx, wy]; }
        const ext = Math.sin(Math.min(1, k * 1.6) * PI); return [sx, sy, cx + s * (sw - 6 - ext * 10), 150 + b - ext * 16, cx + s * (10 - ext * 6), 160 + b - ext * 40];
      }
      if (act === 'cover' && s === -1 && !back) return [sx, sy, cx - sw + 2, 140 + b, cx - 4, 64 + b];
      const sg = mv * Math.sin(ph) * s * (st.run ? 1.4 : 1), ah = act === 'stag' ? 10 : 0;
      return [sx, sy, cx + s * (sw + 2), 166 + b + ah, cx + s * (sw - sg * 3), 214 + b - Math.abs(sg) * 10 + ah];
    };
    const drawArm = s => { const [sx, sy, ex, ey, wx, wy] = armPose(s); limb(g, sx, sy, ex, ey, 19, 16, armC, s > 0 ? -.15 : 0); if (fist) { const big = s === 1 && !back ? 1 + ext * .6 : 1; limb(g, ex, ey, wx, wy, 16, 14 * big, armC, s > 0 ? -.15 : 0); ell(g, wx, wy, 8 * big, 8.5 * big, skin); g.strokeStyle = 'rgba(60,30,20,.45)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(wx - 5 * big, wy - 2 * big); g.lineTo(wx + 5 * big, wy - 2 * big); g.stroke(); return [wx, wy]; } limb(g, ex, ey, wx, wy, 16, 12, armC, s > 0 ? -.15 : 0); ell(g, wx, wy + 4, 6.5, 8, skin); return [wx, wy]; };
    const aimArms = ((act === 'aim' || act === 'guard') || fist) && back;
    if (aimArms) { drawArm(-1); drawArm(1); }
    if (back) backpack(g, L, cx, b, 'x');
    torsoFront(g, L, cx, b, sw, hw, back);
    if (back) backpack(g, L, cx, b, 'b'); else backpack(g, L, cx, b, 'f');
    let hand = null;
    if (!aimArms) { drawArm(-1); hand = drawArm(1); }
    bigHead(g, cx, hy, () => { if (back) headBack(g, L, cx, hy, st); else headFront(g, L, cx, hy, st); hat(g, L, cx, hy, view); });
    // weapons
    if (W) {
      if ((act === 'aim' && W !== 'knife' && W !== 'machete')) { if (!back) { limb(g, cx - sw + 4, 116 + b, cx - 9, 132 + b, 18, 14, armC); limb(g, cx + sw - 4, 116 + b, cx + 9, 133 + b, 18, 14, armC, -.15); ell(g, cx - 6, 131 + b, 7.5, 7, skin); ell(g, cx + 6, 132 + b, 7.5, 7, skin); g.save(); g.translate(cx, 118 + b); g.scale(1.35, 1.35); gunFront(g, W, 0, 0); g.restore(); ell(g, cx - 4, 133 + b, 6, 5, sh(skin, -.08)); ell(g, cx + 4, 134 + b, 6, 5, sh(skin, -.08)); } else { limb(g, cx - sw + 3, 114 + b, cx - 8, 122 + b, 19, 15, armC); limb(g, cx + sw - 3, 114 + b, cx + 8, 122 + b, 19, 15, armC, -.15); g.fillStyle = '#16171b'; g.fillRect(cx - 2, 106 + b, 4, 9); } }
      else if (hand) { const [wx, wy] = hand; if (act === 'atk' && (W === 'knife' || W === 'machete')) { const a = back ? (-2.6 + 3.4 * t) : (2.6 - 3.4 * t); weapon(g, W, wx, wy + 3, PI / 2 - a + (back ? .3 : -.3), 1); g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 14; g.beginPath(); g.arc(cx + 20, 140 + b, 70, back ? -2.2 : -.9, back ? -.2 + t * 2 : 1.2, false); g.stroke(); } else weapon(g, W, wx, wy + 4, W === 'machete' || W === 'knife' ? PI / 2 + .25 : PI / 2 + .1, 1); }
    }
  } else if (act === 'ride') { // side view on a bike, facing right: legs follow the pedals (2-bone IK), torso leans to the bars
    const pol = L.bot === 'pollera', legC = pol || L.bot === 'skirt' ? (L.sock || '#3a2a24') : L.botC, crank = st.crank || 0, lean = .55;
    g.translate(-40, 0); b = breath * .5; hy = 60 + b;
    const ik = (sx, sy, tx, ty, l1, l2, sgn) => { const dx = tx - sx, dy = ty - sy, d = Math.min(l1 + l2 - .5, Math.max(Math.abs(l1 - l2) + 1, Math.hypot(dx, dy))), ph = Math.atan2(dx, dy), a = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)))); const j = rot(sx, sy, ph + sgn * a, l1); return [j, rot(j[0], j[1], Math.atan2(tx - j[0], ty - j[1]), l2)]; };
    const legR = n => { const a = crank + (n ? 0 : PI), px = st.moto ? cx + 74 + (n ? 0 : -6) : cx + 58 + Math.cos(a) * 30, py = st.moto ? 316 : 322 + Math.sin(a) * 30, k = n ? 0 : -.22; const [[kx, ky], [ax, ay]] = ik(cx, 200 + b, px, py, 86, 76, 1);
      limb(g, cx, 200 + b, kx, ky, pol ? 14 : 28, pol ? 12 : 21, legC, k); limb(g, kx, ky, ax, ay, pol ? 12 : 20, pol ? 10 : 14, legC, k);
      g.fillStyle = sh(L.shoe || '#221a14', k); g.beginPath(); g.moveTo(ax - 9, ay - 3); g.lineTo(ax + 15, ay + 1); g.quadraticCurveTo(ax + 20, ay + 8, ax + 13, ay + 10); g.lineTo(ax - 9, ay + 10); g.closePath(); g.fill(); };
    const toT = (x, y) => { const dx = x - cx, dy = y - (200 + b), c = Math.cos(-lean), s2 = Math.sin(-lean); return [cx + dx * c - dy * s2, 200 + b + dx * s2 + dy * c]; };
    const [bx, by] = toT(cx + 124, 190);
    const armR = n => { const k = n ? 0 : -.25, sx = cx + 1, sy = 116 + b; const [[ex, ey], [wx, wy]] = ik(sx, sy, bx, by, 50, 46, -1); limb(g, sx, sy, ex, ey, 18, 15, L.topC, k); limb(g, ex, ey, wx, wy, 15, 11, L.topC, k); ell(g, wx, wy, 6.5, 7, sh(skin, k)); };
    const inT = f => { g.save(); g.translate(cx, 200 + b); g.rotate(lean); g.translate(-cx, -(200 + b)); f(); g.restore(); };
    inT(() => { backpack(g, L, cx, b, 's'); armR(0); });
    legR(0);
    inT(() => {
      const hem = L.top === 'blouse' ? 196 : 214, col = L.topC;
      g.fillStyle = grad(g, cx - 16, cx + 18, col, .1, -.25); g.beginPath(); g.moveTo(cx - 6, 98 + b); g.quadraticCurveTo(cx - 16, 104 + b, cx - 15, 124 + b); g.quadraticCurveTo(cx - 12, 170 + b, cx - 13, hem + b); g.lineTo(cx + 15, hem + b); g.quadraticCurveTo(cx + 16, 170 + b, cx + 17, 134 + b); g.quadraticCurveTo(cx + 18, 108 + b, cx + 8, 99 + b); g.closePath(); g.fill();
      if (L.top === 'uniform') { g.fillStyle = '#151515'; g.fillRect(cx - 13, 182 + b, 28, 8); }
      if (L.backpack) { g.fillStyle = sh(L.backpack, -.3); g.fillRect(cx - 9, 104 + b, 5, 56); }
      g.save(); g.translate(cx + 3, 98 + b); g.rotate(-lean * .75); g.translate(-(cx + 3), -(98 + b)); bigHead(g, cx, hy, () => { headSide(g, L, cx + 1, hy, st); hat(g, L, cx + 1, hy, 's'); }); g.restore();
    });
    legR(1);
    if (st.aim) { const c = Math.cos(lean), s2 = Math.sin(lean), dx = 1, dy = 116 + b - (200 + b), sx = cx + dx * c - dy * s2, sy = 200 + b + dx * s2 + dy * c; limb(g, sx, sy, sx + 46, sy + 3, 18, 15, L.topC); limb(g, sx + 46, sy + 3, sx + 88, sy + 4, 15, 11, L.topC); ell(g, sx + 88, sy + 5, 6.5, 7, skin); weapon(g, st.aimW || 'rev', sx + 89, sy + 4, 0, 1.05); }
    else inT(() => armR(1));
  } else { // side view facing right
    const pol = L.bot === 'pollera', legC = pol || L.bot === 'skirt' ? (L.sock || '#3a2a24') : L.botC;
    // legs as a real two-segment chain; the body rides on whichever foot is planted (no floating, no sinking)
    const legA = p => { const ta = Math.sin(p) * amp + (st.run ? .08 * mv : 0), flex = mv * Math.max(0, Math.sin(p - 1.3)) * flexK + .05 * mv; return [ta, flex]; };
    if (kick) g.translate(-44, 0); else if (act === 'aim' && W && W !== 'knife' && W !== 'machete') g.translate(-45, 0);
    { let lo = 0; for (const n of [0, 1]) { const [ta, fl] = legA(ph + (n ? 0 : PI)); lo = Math.max(lo, Math.cos(ta) * 86 + Math.cos(ta - fl) * 76); } if (kick) lo = 160.8;
      b = 162 - lo + breath - (st.run ? mv * Math.max(0, Math.sin(ph * 2 - .6)) * 5 : 0); hy = 60 + b; }
    const leg = (n) => {
      const p = ph + (n ? 0 : PI), k = n ? 0 : -.22;
      let [ta, flex] = legA(p); if (act === 'limp') { ta = n ? .1 : -.02; flex = n ? .32 : .06; } if (kick) { if (n) { ta = .05 + kl * .78 + ke * .1; flex = (1 - ke) * kl * 1.75; } else { ta = -.05; flex = .12; } }
      const [kx, ky] = rot(cx, 200 + b, ta, 86), [ax, ay] = rot(kx, ky, ta - flex, 76);
      limb(g, cx, 200 + b, kx, ky, pol ? 14 : 28, pol ? 12 : 21, legC, k); limb(g, kx, ky, ax, ay, pol ? 12 : 20, pol ? 10 : 14, legC, k);
      const shoe = sh(L.shoe || '#221a14', k); g.save(); g.translate(ax, ay); g.rotate(-(ta - flex) * .55); g.translate(-ax, -ay); g.fillStyle = shoe; g.beginPath(); g.moveTo(ax - 8, ay - 2); g.lineTo(ax + 16, ay + 4); g.quadraticCurveTo(ax + 22, ay + 12, ax + 14, ay + 14); g.lineTo(ax - 9, ay + 14); g.closePath(); g.fill(); g.restore();
    };
    const arm = (n) => {
      const k = n ? 0 : -.25, sx = cx + 1, sy = 116 + b;
      let a1 = -Math.sin(ph + (n ? 0 : PI)) * .45 * mv * run, a2 = a1 - .25 - mv * .25;
      if ((act === 'aim' && W !== 'knife' && W !== 'machete') || (act === 'aim' && !W)) { a1 = 1.32; a2 = 1.58; }
      if (act === 'limp') { a1 = n ? -.08 : -2.3; a2 = n ? -.22 : -2.75; }
      if (act === 'guard') { a1 = .5; a2 = PI - .3; }
      if (fist) { const e = n ? ext : 0; a1 = lerpN(.22, 1.15, e); a2 = lerpN(2.8, 1.25, e); }
      else if (act === 'atk' && n) { if (W === 'knife' || W === 'machete') { a1 = PI - .6 - t * 3.4 + 1.2; a2 = a1 - .2; } else { const e = Math.sin(Math.min(1, t * 1.6) * PI); a1 = .4 + e * 1.1; a2 = a1 + .4 - e * .4; } }
      if (act === 'cover' && n) { a1 = .9; a2 = PI - .1; }
      const [ex, ey] = rot(sx, sy, a1, 50), [wx, wy] = rot(ex, ey, a2, 46);
      limb(g, sx, sy, ex, ey, 18, 15, armC, k); limb(g, ex, ey, wx, wy, 15, fist ? 13 : 11, armC, k); if (fist) { ell(g, wx, wy, 7, 7, sh(skin, k)); g.strokeStyle = 'rgba(60,30,20,.45)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(wx + 3, wy - 5); g.lineTo(wx + 3, wy + 5); g.stroke(); } else ell(g, wx, wy, 6.5, 7, sh(skin, k));
      return [wx, wy, a2];
    };
    backpack(g, L, cx, b, 's');
    arm(0); leg(0);
    if (!pol && L.bot !== 'skirt') leg(1);
    if (pol) { const sway = Math.sin(ph) * 6 * mv; g.fillStyle = grad(g, cx - 40, cx + 40, L.botC, .1, -.3); g.beginPath(); g.moveTo(cx - 18, 176 + b); g.quadraticCurveTo(cx - 40, 240, cx - 44 + sway, 304); g.lineTo(cx + 42 + sway, 304); g.quadraticCurveTo(cx + 36, 240, cx + 18, 176 + b); g.fill(); for (const [yy, col] of [[280, L.bot2 || '#e0b040'], [292, L.bot3 || '#c0392b']]) { g.strokeStyle = col; g.lineWidth = 4; g.beginPath(); g.moveTo(cx - 42 + sway, yy); g.lineTo(cx + 40 + sway, yy); g.stroke(); } leg(1); }
    else if (L.bot === 'skirt') { g.fillStyle = grad(g, cx - 26, cx + 26, L.botC); g.beginPath(); g.moveTo(cx - 16, 176 + b); g.lineTo(cx - 26, 274); g.lineTo(cx + 26, 274); g.lineTo(cx + 18, 176 + b); g.fill(); leg(1); }
    // torso side
    const hem = L.top === 'blouse' ? 196 : 214, col = L.topC;
    g.fillStyle = grad(g, cx - 16, cx + 18, col, .1, -.25); g.beginPath();
    g.moveTo(cx - 6, 98 + b); g.quadraticCurveTo(cx - 16, 104 + b, cx - 15, 124 + b); g.quadraticCurveTo(cx - 12, 170 + b, cx - 13, hem + b); g.lineTo(cx + 15, hem + b); g.quadraticCurveTo(cx + 16, 170 + b, cx + 17, 134 + b); g.quadraticCurveTo(cx + 18, 108 + b, cx + 8, 99 + b); g.closePath(); g.fill();
    if (L.top === 'uniform') { g.fillStyle = '#151515'; g.fillRect(cx - 13, 182 + b, 28, 8); }
    if (L.top === 'jacket') { g.fillStyle = sh(col, -.15); g.beginPath(); g.ellipse(cx - 9, 104 + b, 8, 8, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(cx - 13, hem + b - 7, 28, 7); }
    if (L.top === 'chompa') { g.fillStyle = L.pat || '#e0c070'; for (let i = -14; i < 16; i += 8) { g.beginPath(); g.moveTo(cx + i, 132 + b); g.lineTo(cx + i + 4, 126 + b); g.lineTo(cx + i + 8, 132 + b); g.lineTo(cx + i + 4, 138 + b); g.fill(); } }
    if (L.top === 'suit') { g.fillStyle = L.shirt || '#e8e4da'; g.beginPath(); g.moveTo(cx + 8, 100 + b); g.lineTo(cx + 16, 120 + b); g.lineTo(cx + 13, 104 + b); g.fill(); }
    if (L.lliclla) { g.fillStyle = L.lliclla; g.beginPath(); g.moveTo(cx - 12, 104 + b); g.lineTo(cx - 34, 120 + b); g.lineTo(cx - 32, 188 + b); g.lineTo(cx - 12, 194 + b); g.fill(); for (let i = 0; i < 6; i++) { g.fillStyle = ['#e8b030', '#1f6f5f', '#efe6cf'][i % 3]; g.fillRect(cx - 33, 126 + b + i * 11, 21, 3); } }
    if (L.backpack) { g.fillStyle = sh(L.backpack, -.3); g.fillRect(cx - 9, 104 + b, 5, 56); }
    bigHead(g, cx, hy, () => { headSide(g, L, cx + 1, hy, st); hat(g, L, cx + 1, hy, 's'); });
    const [wx, wy, a2] = arm(1);
    if (W) { if (act === 'aim' && W !== 'knife' && W !== 'machete') weapon(g, W, wx + 1, wy - 1, 0, 1.05); else if (act === 'atk' && (W === 'knife' || W === 'machete')) { weapon(g, W, wx, wy, PI / 2 - a2, 1); g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 14; g.beginPath(); g.arc(cx + 6, 150 + b, 80, -1.6, -1.6 + t * 2.6); g.stroke(); } else weapon(g, W, wx, wy + 2, W === 'machete' || W === 'knife' ? PI / 2 - a2 + .2 : PI / 2 - a2 - .1, 1); }
  }
  g.restore();
}

/* ---------- dog ---------- */
export const DW = 288, DH = 192; const DS = 1.5; // painted at 1.5x: same layout coordinates (192 x 128, ground at y 122)
// street dog ("chusco"): illustrated anatomy (deep chest, tucked belly, angled hocks), soft fur shading, rim light, walk cycle
export function paintDog(g, D, st) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, DW, DH); g.setTransform(DS, 0, 0, DS, 0, 0); g.lineJoin = g.lineCap = 'round';
  const view = st.view, ph = st.ph || 0, mv = st.mv || 0, tt = st.t || 0, wag = Math.sin(tt * (st.happy ? 20 : 7)) * (st.happy ? .55 : .22), c = D.c, c2 = D.c2 || sh(D.c, .35);
  const ground = 122, br = Math.sin(tt * 2.4) * .8 * (1 - mv), bob = mv ? Math.abs(Math.sin(ph)) * 2 : 0;
  const fur = (x0, y0, x1, y1, n, col) => { g.strokeStyle = col; g.lineWidth = 1; for (let k = 0; k < n; k++) { const t = k / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t + Math.sin(k * 7.3) * 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 3, y + 5 + Math.sin(k) * 1.5); g.stroke(); } };
  const paw = (x, y, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(x - 5, y - 3); g.quadraticCurveTo(x - 6, y + 3, x - 2, y + 3.5); g.lineTo(x + 7, y + 3.5); g.quadraticCurveTo(x + 9, y + 1, x + 5, y - 3); g.closePath(); g.fill(); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = .8; g.beginPath(); g.moveTo(x + 1, y + 1); g.lineTo(x + 1, y + 3.4); g.moveTo(x + 4, y + 1); g.lineTo(x + 4, y + 3.4); g.stroke(); };
  if (view === 's') {
    g.translate(0, -bob + br * .3);
    const front = (x, n, far) => { const a = Math.sin(ph + n) * .55 * mv, lift = mv * Math.max(0, Math.cos(ph + n)), col = c;
      const [ex, ey] = rot(x, 72, a * .8, 22), [kx, ky] = rot(ex, ey, a * .4 - lift * .9, 20), [px, py] = rot(kx, ky, -lift * .4, 9);
      const k = far ? -.3 : 0; limb(g, x, 70, ex, ey, 15, 9, col, k); limb(g, ex, ey, kx, Math.min(ky, ground - 10), 8.5, 6.5, col, k); limb(g, kx, Math.min(ky, ground - 10), px, Math.min(py, ground - 3), 6.5, 6, col, k); paw(px + 2, Math.min(py, ground - 3), sh(col, k - .12)); };
    const hind = (x, n, far) => { const a = Math.sin(ph + n) * .5 * mv, lift = mv * Math.max(0, Math.cos(ph + n)), col = c;
      const [sx, sy] = rot(x, 64, a + .55, 24), [hx2, hy2] = rot(sx, sy, a - .7 - lift * .5, 22), [px, py] = rot(hx2, hy2, a * .2 + .08 + lift * .5, 18);
      const k = far ? -.3 : 0; g.fillStyle = grad(g, x - 16, x + 16, col, .1 + k, -.25 + k); g.beginPath(); g.ellipse(x + 4, 70, 17, 19, .3, 0, 7); g.fill();
      limb(g, sx, sy, hx2, hy2, 11, 7, col, k); limb(g, hx2, hy2, px, Math.min(py, ground - 3), 6.5, 6, col, k); paw(px + 2, Math.min(py, ground - 3), sh(col, k - .12)); };
    front(128, PI, 1); hind(64, 0, 1);
    // tail: curved, carried up, wags
    g.save(); g.translate(52, 56); g.rotate(-.35 + wag); g.strokeStyle = c; g.lineWidth = 7; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-14, -6, -20, -22, -10, -34); g.stroke(); g.strokeStyle = sh(c, .25); g.lineWidth = 2; g.beginPath(); g.moveTo(-3, -2); g.bezierCurveTo(-14, -8, -18, -20, -11, -31); g.stroke(); g.restore();
    // body: withers, back, croup, thigh, tucked belly, deep chest
    const bg = g.createLinearGradient(0, 46, 0, 90); bg.addColorStop(0, sh(c, .22)); bg.addColorStop(.45, c); bg.addColorStop(1, sh(c, -.35));
    g.fillStyle = bg; g.beginPath(); g.moveTo(138, 50 + br * .3); g.quadraticCurveTo(100, 46, 64, 50); g.quadraticCurveTo(48, 52, 49, 66); g.quadraticCurveTo(50, 82, 66, 84); g.quadraticCurveTo(82, 80, 92, 76); g.quadraticCurveTo(110, 90 + br * .4, 128, 90); g.quadraticCurveTo(146, 86, 148, 66); g.quadraticCurveTo(147, 54, 138, 50 + br * .3); g.closePath(); g.fill();
    g.fillStyle = c2; g.globalAlpha = .9; g.beginPath(); g.moveTo(96, 78); g.quadraticCurveTo(112, 90, 130, 89); g.quadraticCurveTo(144, 84, 146, 70); g.quadraticCurveTo(128, 82, 96, 78); g.fill(); g.globalAlpha = 1;
    g.strokeStyle = 'rgba(255,240,215,.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(136, 51); g.quadraticCurveTo(100, 47, 64, 51); g.stroke();
    fur(70, 54, 132, 52, 12, 'rgba(0,0,0,.12)'); g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(108, 62); g.quadraticCurveTo(114, 72, 110, 82); g.moveTo(118, 60); g.quadraticCurveTo(124, 70, 120, 84); g.stroke();
    if (D.spot) { g.fillStyle = D.spot; g.beginPath(); g.ellipse(86, 58, 16, 10, -.1, 0, 7); g.fill(); }
    hind(70, PI, 0); front(134, 0, 0);
    // neck + head (snout to the right)
    const lift = st.bark ? -3 : 0, hx = 160, hy = 34 + lift + br * .4;
    g.fillStyle = grad(g, 128, 160, c, .15, -.2); g.beginPath(); g.moveTo(130, 54); g.quadraticCurveTo(140, 34, hx - 8, hy - 6); g.lineTo(hx + 4, hy + 12); g.quadraticCurveTo(150, 58, 146, 74); g.closePath(); g.fill();
    if (D.collar) { g.strokeStyle = D.collar; g.lineWidth = 4; g.beginPath(); g.moveTo(140, 44); g.quadraticCurveTo(146, 56, 152, 58); g.stroke(); }
    const hg = g.createRadialGradient(hx - 4, hy - 6, 2, hx, hy, 18); hg.addColorStop(0, sh(c, .25)); hg.addColorStop(1, sh(c, -.15)); g.fillStyle = hg; g.beginPath(); g.ellipse(hx, hy, 15, 13, -.1, 0, 7); g.fill();
    // muzzle (+ open jaw when barking)
    const jaw = st.bark ? 6 : 0; g.fillStyle = sh(c, .05); g.beginPath(); g.moveTo(hx + 6, hy - 6); g.quadraticCurveTo(hx + 24, hy - 4, hx + 30, hy + 2); g.quadraticCurveTo(hx + 32, hy + 6, hx + 28, hy + 8); g.lineTo(hx + 6, hy + 9); g.closePath(); g.fill();
    g.fillStyle = sh(c2, -.05); g.beginPath(); g.moveTo(hx + 4, hy + 8); g.lineTo(hx + 26, hy + 8 + jaw * .4); g.quadraticCurveTo(hx + 24, hy + 13 + jaw, hx + 14, hy + 13 + jaw * .8); g.quadraticCurveTo(hx + 6, hy + 13, hx + 4, hy + 8); g.fill();
    if (st.bark) { g.fillStyle = '#4a0f0c'; g.beginPath(); g.moveTo(hx + 10, hy + 8.5); g.lineTo(hx + 27, hy + 8.5); g.lineTo(hx + 24, hy + 8 + jaw); g.quadraticCurveTo(hx + 16, hy + 10 + jaw, hx + 10, hy + 8.5); g.fill(); g.fillStyle = '#f2eee4'; g.fillRect(hx + 23, hy + 7.5, 1.6, 2.4); }
    else { g.strokeStyle = 'rgba(30,15,10,.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(hx + 12, hy + 8.5); g.quadraticCurveTo(hx + 20, hy + 9.5, hx + 27, hy + 7.5); g.stroke(); }
    g.fillStyle = '#141010'; g.beginPath(); g.ellipse(hx + 30, hy + 2, 3.6, 3, .2, 0, 7); g.fill(); ell(g, hx + 29, hy + .8, 1.1, .7, 'rgba(255,255,255,.55)');
    // eye with lid and catchlight
    g.fillStyle = '#2a1a0e'; g.beginPath(); g.ellipse(hx + 7, hy - 4, 3.2, 2.6, -.2, 0, 7); g.fill(); ell(g, hx + 7.5, hy - 4, 1.7, 1.7, '#0a0605'); ell(g, hx + 8.2, hy - 5, .8, .8, 'rgba(255,255,255,.85)');
    g.strokeStyle = sh(c, -.4); g.lineWidth = 1.2; g.beginPath(); g.moveTo(hx + 3, hy - 6.5); g.quadraticCurveTo(hx + 7, hy - 8.5, hx + 11, hy - 6); g.stroke();
    // semi-floppy ear (perks up when happy or barking)
    const up = st.happy || st.bark ? 1 : .4; g.fillStyle = sh(c, -.28); g.beginPath(); g.moveTo(hx - 9, hy - 8); g.quadraticCurveTo(hx - 10, hy - 22 * up - 6, hx - 2, hy - 20 * up - 6); g.quadraticCurveTo(hx + 4, hy - 12, hx + 1, hy - 8); g.closePath(); g.fill(); g.fillStyle = 'rgba(200,120,110,.35)'; g.beginPath(); g.moveTo(hx - 6, hy - 9); g.quadraticCurveTo(hx - 6, hy - 16 * up - 4, hx - 2, hy - 16 * up - 4); g.lineTo(hx - 1, hy - 9); g.fill();
    fur(hx - 12, hy - 8, hx - 4, hy + 10, 4, 'rgba(0,0,0,.12)');
  } else {
    const back = view === 'b'; g.translate(0, -bob + br * .3);
    for (const s of [-1, 1]) { const lift = mv * Math.max(0, Math.sin(ph + (s > 0 ? 0 : PI))), x = 96 + s * 13, col = c, k = s > 0 ? -.14 : 0;
      limb(g, x, 72, x + s * 1, ground - 30 - lift * 6, 15, 10, col, k); limb(g, x + s, ground - 30 - lift * 6, x + s * 2, ground - 5 - lift * 9, 9, 7, col, k); paw(x + s * 2 - 1, ground - 4 - lift * 9, sh(col, k - .12)); }
    const bg = g.createRadialGradient(90, 56, 4, 96, 66, 34); bg.addColorStop(0, sh(c, .2)); bg.addColorStop(1, sh(c, -.3)); g.fillStyle = bg;
    if (back) {
      g.beginPath(); g.moveTo(74, 52); g.quadraticCurveTo(96, 40, 118, 52); g.quadraticCurveTo(124, 74, 112, 86); g.lineTo(80, 86); g.quadraticCurveTo(68, 74, 74, 52); g.fill();
      for (const s of [-1, 1]) { g.fillStyle = grad(g, 96 + s * 4, 96 + s * 22, c, s > 0 ? -.05 : .12, -.25); g.beginPath(); g.ellipse(96 + s * 12, 74, 12, 16, s * .15, 0, 7); g.fill(); }
      g.save(); g.translate(96, 52); g.rotate(wag); g.strokeStyle = c; g.lineWidth = 7; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-2, -14, 8, -26, 2, -36); g.stroke(); g.restore();
      for (const s of [-1, 1]) { g.fillStyle = sh(c, -.28); g.beginPath(); g.moveTo(96 + s * 6, 28); g.quadraticCurveTo(96 + s * 18, 12, 96 + s * 14, 34); g.fill(); }
      g.fillStyle = grad(g, 80, 112, c, .15, -.25); g.beginPath(); g.ellipse(96, 36, 15, 13, 0, 0, 7); g.fill();
    } else {
      g.beginPath(); g.moveTo(76, 50); g.quadraticCurveTo(96, 42, 116, 50); g.quadraticCurveTo(122, 72, 108, 88); g.lineTo(84, 88); g.quadraticCurveTo(70, 72, 76, 50); g.fill();
      g.fillStyle = c2; g.beginPath(); g.moveTo(88, 54); g.quadraticCurveTo(96, 50, 104, 54); g.quadraticCurveTo(108, 72, 96, 86); g.quadraticCurveTo(84, 72, 88, 54); g.fill();
      if (D.collar) { g.strokeStyle = D.collar; g.lineWidth = 4; g.beginPath(); g.moveTo(82, 50); g.quadraticCurveTo(96, 58, 110, 50); g.stroke(); }
      const hy = 32 + (st.bark ? -2 : 0) + br * .4, up = st.happy || st.bark ? 1 : .45;
      for (const s of [-1, 1]) { g.fillStyle = sh(c, -.28); g.beginPath(); g.moveTo(96 + s * 8, hy - 8); g.quadraticCurveTo(96 + s * 22, hy - 14 - 10 * up, 96 + s * (16 + 6 * (1 - up)), hy + 2 - 8 * up); g.quadraticCurveTo(96 + s * 14, hy - 2, 96 + s * 12, hy - 4); g.closePath(); g.fill(); }
      const hg = g.createRadialGradient(92, hy - 5, 2, 96, hy, 18); hg.addColorStop(0, sh(c, .25)); hg.addColorStop(1, sh(c, -.15)); g.fillStyle = hg; g.beginPath(); g.ellipse(96, hy, 15, 14, 0, 0, 7); g.fill();
      g.fillStyle = sh(c2, .05); g.beginPath(); g.ellipse(96, hy + 9, 9, 7.5, 0, 0, 7); g.fill();
      g.fillStyle = '#141010'; g.beginPath(); g.ellipse(96, hy + 5, 4.2, 3.2, 0, 0, 7); g.fill(); ell(g, 95, hy + 4, 1.2, .7, 'rgba(255,255,255,.5)');
      if (st.bark) { g.fillStyle = '#4a0f0c'; g.beginPath(); g.ellipse(96, hy + 13, 5, 3.4, 0, 0, 7); g.fill(); } else { g.strokeStyle = 'rgba(30,15,10,.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(96, hy + 8); g.lineTo(96, hy + 11); g.moveTo(92, hy + 12); g.quadraticCurveTo(96, hy + 13.5, 100, hy + 12); g.stroke(); }
      for (const s of [-1, 1]) { g.fillStyle = '#2a1a0e'; g.beginPath(); g.ellipse(96 + s * 6.5, hy - 3, 2.8, 2.4, 0, 0, 7); g.fill(); ell(g, 96 + s * 6.5, hy - 3, 1.5, 1.5, '#0a0605'); ell(g, 96 + s * 6.5 + .7, hy - 3.8, .7, .7, 'rgba(255,255,255,.85)'); }
    }
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
}
export const BW = 448;
const RC = document.createElement('canvas'); RC.width = CW; RC.height = CH; const RG = RC.getContext('2d');
export function paintBike(g, st) {
  // motorcycle (~125cc street bike). st: { view 'f'|'b'|'s', roll, steer, col, fallen, rider: { L, st } | null }
  g.clearRect(0, 0, BW, CH);
  const col = st.col || '#9a1e1e', dark = sh(col, -.45), lite = sh(col, .4), metal = '#b4b6bc', chrome = '#d8dade', tire = '#141414', cx = 224, ink = 'rgba(20,12,10,.6)';
  const tube = (x1, y1, x2, y2, w, c = col) => { g.lineCap = 'round'; g.strokeStyle = ink; g.lineWidth = w + 2.4; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.strokeStyle = c; g.lineWidth = w; g.stroke(); g.strokeStyle = sh(c, .45); g.lineWidth = Math.max(1, w * .26); g.beginPath(); g.moveTo(x1, y1 - w * .22); g.lineTo(x2, y2 - w * .22); g.stroke(); };
  const poly = (pts, fill, stroke = ink, lw = 2.2) => { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let k = 1; k < pts.length; k++) { const q = pts[k]; if (q.length === 4) g.quadraticCurveTo(q[0], q[1], q[2], q[3]); else g.lineTo(q[0], q[1]); } g.closePath(); g.fillStyle = fill; g.fill(); if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); } };
  const lg = (x0, y0, x1, y1, a, b) => { const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, a); q.addColorStop(1, b); return q; };
  let riderImg = null;
  if (st.rider) { paintChar(RG, st.rider.L, { ...st.rider.st, moto: 1 }); riderImg = RC; }
  if (st.view === 's') {
    const ry = 314, rX = 98, fX = 360, R = 60;
    const wheel = (x, rot, front) => {
      g.save(); g.translate(x, ry);
      ell(g, 0, 0, R + 3, R + 3, ink); g.strokeStyle = tire; g.lineWidth = 17; g.beginPath(); g.arc(0, 0, R - 8, 0, 7); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.10)'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, R - 3, -2.5, -1.3); g.stroke();
      g.strokeStyle = '#2b2b2e'; g.lineWidth = 1.5; for (let k = 0; k < 28; k++) { const a = rot * .5 + k / 28 * PI * 2; g.beginPath(); g.moveTo(Math.cos(a) * (R - 1), Math.sin(a) * (R - 1)); g.lineTo(Math.cos(a) * (R - 5), Math.sin(a) * (R - 5)); g.stroke(); } // tread
      ell(g, 0, 0, R - 16, R - 16, '#3a3b40'); ell(g, 0, 0, R - 19, R - 19, '#1c1c20');
      for (let k = 0; k < 5; k++) { const a = rot + k / 5 * PI * 2; g.strokeStyle = '#4a4c52'; g.lineWidth = 7; g.beginPath(); g.moveTo(Math.cos(a) * 9, Math.sin(a) * 9); g.lineTo(Math.cos(a + .25) * (R - 18), Math.sin(a + .25) * (R - 18)); g.stroke(); g.strokeStyle = '#6a6c72'; g.lineWidth = 2; g.stroke(); }
      if (front) { g.strokeStyle = '#9a9ca2'; g.lineWidth = 6; g.beginPath(); g.arc(0, 0, 26, 0, 7); g.stroke(); g.fillStyle = '#5a5c62'; for (let k = 0; k < 10; k++) { const a = rot + k / 10 * PI * 2; g.beginPath(); g.arc(Math.cos(a) * 26, Math.sin(a) * 26, 1.4, 0, 7); g.fill(); } g.fillStyle = '#26272b'; g.fillRect(14, -30, 14, 18); }
      ell(g, 0, 0, 9, 9, '#8a8c92'); ell(g, 0, 0, 4, 4, '#2a2a2e'); g.restore();
    };
    // far-side footpeg + rear swingarm + chain
    wheel(rX, st.roll || 0, false);
    poly([[rX, ry - 6], [212, 288], [216, 300], [rX, ry + 6]], lg(0, 280, 0, 320, '#4a4c52', '#232428'));
    g.strokeStyle = '#2e2e30'; g.lineWidth = 3; g.beginPath(); g.moveTo(rX, ry - 14); g.lineTo(210, 280); g.moveTo(rX, ry + 12); g.lineTo(212, 306); g.stroke(); ell(g, rX, ry, 15, 15, '#3a3a3e'); ell(g, 212, 294, 13, 13, '#555'); // sprockets
    // shock absorber
    tube(rX + 34, ry - 22, 160, 214, 7, '#2a2a2e'); g.strokeStyle = '#c8a030'; g.lineWidth = 3; for (let k = 0; k < 7; k++) { const t = k / 7, x = lerpN(rX + 36, 158, t), y = lerpN(ry - 26, 220, t); g.beginPath(); g.moveTo(x - 6, y + 1); g.lineTo(x + 6, y - 3); g.stroke(); }
    // rear fender + tail light + plate
    poly([[60, 232], [150, 214], [160, 226], [70, 246]], dark); ell(g, 62, 236, 9, 6, '#d02a1a'); ell(g, 60, 234, 4, 2.5, '#ff9a80');
    poly([[58, 248], [80, 244], [84, 272], [62, 276]], '#e6e4da', ink, 1.6); g.fillStyle = '#2a2a2a'; g.fillRect(64, 254, 14, 3); g.fillRect(65, 262, 12, 3);
    // engine: crankcase + finned cylinder
    poly([[186, 252], [272, 244], [286, 268], [280, 314], [236, 330], [196, 322], [180, 290]], lg(0, 244, 0, 330, '#8e9096', '#3c3e44'));
    ell(g, 216, 300, 17, 17, '#a6a8ae'); ell(g, 216, 300, 11, 11, '#6e7076'); ell(g, 214, 297, 4, 4, '#dfe1e6');
    g.save(); g.translate(262, 252); g.rotate(-.42); for (let k = 0; k < 6; k++) { g.fillStyle = k % 2 ? '#585a60' : '#9a9ca2'; g.fillRect(-26, -6 - k * 7, 52, 6); } g.strokeStyle = ink; g.lineWidth = 1.6; g.strokeRect(-26, -44, 52, 44); g.restore();
    // exhaust: header under the engine, muffler along the rear
    g.lineCap = 'round'; g.strokeStyle = ink; g.lineWidth = 12; g.beginPath(); g.moveTo(284, 262); g.quadraticCurveTo(300, 318, 240, 334); g.lineTo(160, 318); g.stroke(); g.strokeStyle = '#7a6e66'; g.lineWidth = 9; g.stroke();
    poly([[176, 304], [92, 286], [84, 296], [92, 312], [176, 324]], lg(0, 286, 0, 324, chrome, '#6a6c72')); g.fillStyle = '#222'; g.beginPath(); g.ellipse(88, 299, 4, 7, 0, 0, 7); g.fill();
    // frame: backbone from steering head down under the tank to the pivot, subframe to the tail
    tube(318, 176, 226, 236, 9, '#26272b'); tube(226, 236, 210, 290, 9, '#26272b'); tube(214, 228, 120, 216, 6, '#26272b');
    // side panel + seat
    poly([[150, 214], [214, 206], [226, 246], [176, 254]], lg(0, 206, 0, 254, col, dark)); g.fillStyle = lite; g.fillRect(170, 222, 34, 4);
    poly([[84, 216], [112, 198], [180, 194], [236, 190], [240, 204], [176, 212], [100, 224]], lg(0, 190, 0, 224, '#2b2826', '#0f0e0d'));
    g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 2; g.beginPath(); g.moveTo(112, 201); g.lineTo(230, 193); g.stroke();
    // fuel tank
    poly([[228, 192], [252, 168], [300, 164], [320, 178], [314, 206], [268, 214], [232, 210]], lg(0, 164, 0, 214, lite, dark));
    g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(274, 176, 26, 5, -.08, 0, 7); g.fill();
    g.fillStyle = '#e8e4d6'; g.font = 'italic bold 13px Georgia'; g.fillText('CONDOR', 252, 198); ell(g, 268, 166, 6, 3, '#555');
    // front: forks, fender, headlight, bars, mirror
    const sk = (st.steer || 0) * 4;
    tube(322, 164, fX + sk, ry, 9, chrome); tube(318, 166, 342, 236, 12, '#2a2a2e');
    poly([[fX - 56, ry - 52], [fX - 10, ry - 72], [fX + 44, ry - 50], [fX + 48, ry - 40], [fX - 8, ry - 60], [fX - 52, ry - 42]], col);
    ell(g, 340, 160, 21, 22, ink); ell(g, 340, 160, 18, 19, lg(0, 140, 0, 180, chrome, '#5a5c62')); ell(g, 346, 160, 11, 15, '#fff6d8'); ell(g, 348, 156, 5, 6, '#fff');
        ell(g, 330, 178, 5, 4, '#e8a020'); // indicator
    tube(316, 160, 300, 140, 4, metal); tube(300, 140, 284, 150, 7, '#1a1a1a'); tube(306, 140, 318, 112, 2.5, metal); ell(g, 320, 108, 9, 6, '#222'); ell(g, 321, 107, 5, 3, '#8a9aa8');
    if (!st.rider && !st.fallen) tube(200, 314, 172, 374, 4, '#3a3a3e'); // kickstand
    if (riderImg) g.drawImage(riderImg, 92, -22);
    wheel(fX, st.roll || 0, true);
    // near-side footpeg drawn above everything
    tube(206, 304, 232, 306, 6, '#1c1c1e');
  } else {
    const back = st.view === 'b', sx = (st.steer || 0) * 30 * (back ? -1 : 1);
    const wheelE = (x, y, w, h = 60) => { ell(g, x, y, w + 3, h + 3, ink); g.fillStyle = lg(x - w, 0, x + w, 0, '#2a2a2c', '#0e0e10'); g.beginPath(); g.ellipse(x, y, w, h, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.09)'; g.fillRect(x - 2, y - h + 6, 4, h * 2 - 12); };
    const frontPart = () => {
      wheelE(cx + sx * .5, 314, 15); poly([[cx - 22 + sx * .5, 262], [cx + 22 + sx * .5, 262], [cx + 18 + sx * .5, 250], [cx - 18 + sx * .5, 250]], col); // fender
      for (const s of [-1, 1]) { tube(cx + sx * .5 + s * 14, 300, cx + sx * .3 + s * 15, 236, 7, chrome); tube(cx + sx * .3 + s * 15, 236, cx + sx * .2 + s * 16, 168, 10, '#2a2a2e'); }
      tube(cx - 70 + sx, 150, cx + 70 + sx, 150, 5, metal); for (const s of [-1, 1]) { tube(cx + s * 70 + sx, 150, cx + s * 84 + sx, 152, 9, '#1a1a1a'); tube(cx + s * 56 + sx, 148, cx + s * 66 + sx, 112, 2.5, metal); ell(g, cx + s * 68 + sx, 108, 10, 7, '#222'); }
      if (!back) { ell(g, cx + sx * .3, 168, 25, 25, ink); ell(g, cx + sx * .3, 168, 22, 22, lg(0, 146, 0, 190, chrome, '#55575c')); ell(g, cx + sx * .3, 168, 15, 15, '#fff6d8'); ell(g, cx - 3 + sx * .3, 164, 6, 6, '#fff'); g.fillStyle = 'rgba(255,244,210,.3)'; g.beginPath(); g.arc(cx + sx * .3, 168, 34, 0, 7); g.fill(); for (const s of [-1, 1]) ell(g, cx + s * 40 + sx * .4, 174, 6, 4, '#e8a020'); }
      else { ell(g, cx + sx * .3, 168, 20, 16, '#26272b'); }
    };
    const rearPart = () => { wheelE(cx, 314, 18); poly([[cx - 30, 230], [cx + 30, 230], [cx + 24, 262], [cx - 24, 262]], dark);
      if (back) { poly([[cx - 22, 236], [cx + 22, 236], [cx + 20, 252], [cx - 20, 252]], '#c41e12'); ell(g, cx, 243, 12, 4, '#ff8a70'); poly([[cx - 24, 258], [cx + 24, 258], [cx + 24, 284], [cx - 24, 284]], '#ece9de', ink, 1.6); g.fillStyle = '#222'; g.font = 'bold 12px Arial'; g.fillText('4521-A', cx - 20, 276); for (const s of [-1, 1]) ell(g, cx + s * 40, 238, 6, 4, '#e8a020'); }
      poly([[cx + 26, 290], [cx + 58, 280], [cx + 62, 300], [cx + 30, 308]], lg(0, 280, 0, 308, chrome, '#6a6c72')); ell(g, cx + 60, 290, 5, 9, '#222'); };
    const body = () => {
      poly([[cx - 36, 248], [cx + 36, 248], [cx + 40, 300], [cx + 20, 330], [cx - 20, 330], [cx - 40, 300]], lg(cx - 40, 0, cx + 40, 0, '#4a4c52', '#8e9096')); // engine
      for (let k = 0; k < 4; k++) { g.fillStyle = '#5a5c62'; g.fillRect(cx - 34, 258 + k * 9, 68, 3); }
      for (const s of [-1, 1]) tube(cx + s * 30, 300, cx + s * 58, 302, 7, '#1c1c1e'); // footpegs
      poly([[cx - 44, 190], [cx + 44, 190], [cx + 38, 236], [cx - 38, 236]], lg(cx - 44, 0, cx + 44, 0, dark, lite)); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(cx - 6, 194, 12, 36); // tank
      if (!riderImg) poly([[cx - 26, 182], [cx + 26, 182], [cx + 22, 198], [cx - 22, 198]], '#141210');
    };
    if (back) frontPart(); else rearPart();
    body();
    if (riderImg) g.drawImage(riderImg, cx - 96, -22);
    if (back) rearPart(); else frontPart();
  }
}
