// Dialogue portraits: semi-realistic graphic-novel busts (ink line + cel shading + rim light).
// If a hand-made image exists at assets/portraits/<id>.png it is used instead (see README in chat).
const W = 600, H = 760, HX = 300, HY = 270, U = 104;
const INK = '#1b100d';
const cv = (w = W, h = H) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const hex = c => { c = c.replace('#', ''); if (c.length === 3) c = c.split('').map(x => x + x).join(''); const n = parseInt(c, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const rgb = (a) => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => { const A = hex(a), B = hex(b); return rgb(A.map((v, i) => v + (B[i] - v) * t)); };
const toHex = s => { const m = s.match(/\d+/g); return '#' + m.slice(0, 3).map(v => (+v).toString(16).padStart(2, '0')).join(''); };
const M = (x, y) => [HX + x * U, HY + y * U];

// smooth closed/open path through points (Catmull-Rom). Points: [x,y] in head units, or [x,y,'c'] for a sharp corner.
function path(g, pts, closed = true, t = .5) {
  const P = pts.map(p => [...M(p[0], p[1]), p[2]]); const n = P.length; g.beginPath(); g.moveTo(P[0][0], P[0][1]);
  const N = closed ? n : n - 1;
  for (let i = 0; i < N; i++) {
    const p0 = P[(i - 1 + n) % n], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[(i + 2) % n];
    const a = (!closed && i === 0) || p1[2] ? p1 : p0, d = (!closed && i === n - 2) || p2[2] ? p2 : p3;
    const c1 = p1[2] ? p1 : [p1[0] + (p2[0] - a[0]) * t / 3, p1[1] + (p2[1] - a[1]) * t / 3];
    const c2 = p2[2] ? p2 : [p2[0] - (d[0] - p1[0]) * t / 3, p2[1] - (d[1] - p1[1]) * t / 3];
    g.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], p2[0], p2[1]);
  }
  if (closed) g.closePath();
}
function fill(g, pts, col, ink = 0, closed = true) { path(g, pts, closed); if (col) { g.fillStyle = col; g.fill(); } if (ink) { g.strokeStyle = INK; g.lineWidth = ink; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); } }
function line(g, pts, w = 2, col = INK, closed = false) { path(g, pts, closed); g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(); }
function clip(g, pts, fn) { g.save(); path(g, pts); g.clip(); fn(); g.restore(); }
// rim light crescent on the side opposite to (dx,dy)
function rim(g, pts, col, dx = -6, dy = 2, a = .8, excl) {
  const c = cv(), q = c.getContext('2d'); path(q, pts); q.fillStyle = col; q.fill();
  q.globalCompositeOperation = 'destination-out'; q.save(); q.translate(dx, dy); path(q, pts); q.fill(); q.restore();
  if (excl) { path(q, excl); q.fill(); }
  g.save(); g.globalAlpha = a; g.drawImage(c, 0, 0); g.restore();
}
function hatch(g, pts, col, step = 7, ang = -.9, w = 1.2) { // hatching inside a region
  clip(g, pts, () => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); const s = Math.sin(ang), c0 = Math.cos(ang); for (let k = -900; k < 900; k += step) { g.moveTo(HX + k * c0 - 900 * s, HY + k * s + 900 * c0); g.lineTo(HX + k * c0 + 900 * s, HY + k * s - 900 * c0); } g.stroke(); });
}
// tapered strand (for hair locks)
function strand(g, root, tip, w, bend, col, ink = 2) {
  const [rx, ry] = M(...root), [tx, ty] = M(...tip), dx = tx - rx, dy = ty - ry, L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
  const mx = (rx + tx) / 2 + nx * bend * U, my = (ry + ty) / 2 + ny * bend * U, ww = w * U / 2;
  g.beginPath(); g.moveTo(rx + nx * ww, ry + ny * ww); g.quadraticCurveTo(mx + nx * ww * .7, my + ny * ww * .7, tx, ty); g.quadraticCurveTo(mx - nx * ww * .7, my - ny * ww * .7, rx - nx * ww, ry - ny * ww); g.closePath();
  g.fillStyle = col; g.fill(); if (ink) { g.strokeStyle = INK; g.lineWidth = ink; g.stroke(); }
}
const mirror = pts => pts.map(p => [-p[0], p[1], p[2]]).reverse();
const sym = half => [...half, ...mirror(half).filter(p => p[0] !== 0)];

/* ---------------- characters ---------------- */
export const PORTRAITS = {
  Yo: { f: 0, age: 22, skin: '#c68a5e', hair: 'messy', hairC: '#17110d', iris: '#3a2214', top: 'jacket', topC: '#8a6a3a', under: '#2b2b2b', strap: '#2f4a4a', rim: '#f0b450', bg: ['#3a2a14', '#120c08'] },
  Killa: { f: 1, age: 21, skin: '#b97c55', hair: 'long', hairC: '#110c0a', iris: '#2a160c', top: 'chompa', topC: '#2f6f68', pat: '#e0c070', hat: 'chullo', hatC: '#a8323e', hatC2: '#efe6cf', rim: '#8fd3a0', bg: ['#123a34', '#081210'], lips: '#9a4a44' },
  Aranda: { f: 0, age: 64, skin: '#c99a74', hair: 'recede', hairC: '#b8b2aa', iris: '#4a3020', top: 'suit', topC: '#5b4a3a', shirt: '#e8e4da', tie: '#5a2a2a', vest: '#7a6a52', glasses: 1, beard: '#a8a29a', rim: '#e8d0a0', bg: ['#3a3020', '#100c08'] },
  'Mama Justina': { f: 1, age: 82, skin: '#9a6242', hair: 'braids', hairC: '#1d1714', iris: '#1f120a', top: 'blouse', topC: '#b23a2a', lliclla: '#c0392b', hat: 'som', hatC: '#ece4d0', hatBand: '#1a1a1a', rim: '#f09a6a', bg: ['#4a1e14', '#140806'], lips: '#7a3a30' },
  Mamá: { f: 1, age: 46, skin: '#c08560', hair: 'bun', hairC: '#1a1512', iris: '#2a160c', top: 'chompa', topC: '#7a3a4a', pat: '#e8d0a0', rim: '#a8c8d8', bg: ['#2a2430', '#0c0a10'], lips: '#8a4a48', cold: 1 },
  Prefecto: { f: 0, age: 52, skin: '#b6aa98', hair: 'slick', hairC: '#1e1e22', iris: '#2a5a58', top: 'suit', topC: '#1e1e26', shirt: '#e8e4da', tie: '#2a6a7a', sash: 1, rim: '#46f0d2', bg: ['#0c2a2a', '#040a0c'], alien: 1 },
};
PORTRAITS['Mensaje de Killa'] = PORTRAITS.Killa;

/* ---------------- painting ---------------- */
function background(g, C) {
  const gr = g.createLinearGradient(0, 0, W * .3, H); gr.addColorStop(0, C.bg[0]); gr.addColorStop(1, C.bg[1]); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // big soft key light glow upper-left
  const gl = g.createRadialGradient(W * .25, H * .2, 10, W * .25, H * .2, W * .9); gl.addColorStop(0, 'rgba(255,230,190,.22)'); gl.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gl; g.fillRect(0, 0, W, H);
  // halftone dots in rim color, falling off
  g.fillStyle = C.rim; for (let y = 0; y < H; y += 14) for (let x = (y / 14 % 2) * 7; x < W; x += 14) { const k = Math.max(0, (x / W) * 1.2 - .25) * (1 - y / H * .5); const r = k * 4.2; if (r > .3) { g.globalAlpha = .22; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } } g.globalAlpha = 1;
  // stepped Andean motif (escalonado) bands
  g.save(); g.globalAlpha = .1; g.fillStyle = C.rim; g.translate(W * .78, H * .05); g.rotate(.18);
  for (let i = 0; i < 9; i++) { const s = 22; g.fillRect(i * s, i * s, s * (9 - i) * .6, s); g.fillRect(-i * s - s * (9 - i) * .6, i * s, s * (9 - i) * .6, s); } g.restore();
  // brush slash
  g.save(); g.globalAlpha = .18; g.fillStyle = '#000'; g.beginPath(); g.moveTo(0, H * .62); g.lineTo(W, H * .38); g.lineTo(W, H * .5); g.lineTo(0, H * .8); g.fill(); g.restore();
}

function headPts(C) {
  const f = C.f, j = f ? .78 : .86, ch = f ? 1.12 : 1.2;
  return sym([[0, ch], [-.28, ch - .04], [-.56, 1.0], [-j, .72], [-.97, .2], [-1.0, -.15], [-.95, -.7], [-.62, -1.18], [0, -1.3]]);
}
function shoulderPts(C) { const wide = C.f ? 2.45 : 2.75; return sym([[0, 1.5], [-.55, 1.5], [-1.5, 1.85], [-wide + .2, 2.3], [-wide, 3.2], [-wide - .1, 5.4, 'c']].reverse()); }

function body(g, C, m) {
  const top = C.top, col = C.topC, shad = mix(col, '#140c18', .45), hl = mix(col, '#fff4e0', .18);
  const S = shoulderPts(C);
  // neck
  const neck = [[-.5, .7], [-.52, 1.25], [-.62, 1.75], [.62, 1.75], [.52, 1.25], [.5, .7]];
  fill(g, neck, C.skinC, 3);
  clip(g, neck, () => { fill(g, [[-1, .6], [1, .6], [1, 1.25], [.3, 1.45], [-.4, 1.2], [-1, 1.1]], C.skinS); fill(g, [[.18, 1.0], [.6, .9], [.7, 1.9], [.3, 1.9]], C.skinS); });
  line(g, [[-.12, 1.42], [-.2, 1.62]], 1.6, 'rgba(27,16,13,.6)'); line(g, [[.18, 1.42], [.26, 1.62]], 1.6, 'rgba(27,16,13,.6)');
  // garment
  if (top === 'suit') {
    fill(g, [[-.62, 1.55], [0, 2.6], [.62, 1.55], [.5, 5.4, 'c'], [-.5, 5.4, 'c']], C.shirt, 2.5);
    fill(g, [[-.16, 1.78], [.16, 1.78], [.24, 3.6], [0, 3.9], [-.24, 3.6]], C.tie, 2.5);
    fill(g, [[-.2, 1.62], [.2, 1.62], [.16, 1.82], [-.16, 1.82]], mix(C.tie, '#000', .2), 2);
    if (C.vest) fill(g, [[-.95, 2.2], [-.3, 3.2], [0, 4.3], [.3, 3.2], [.95, 2.2], [1.2, 5.4, 'c'], [-1.2, 5.4, 'c']], C.vest, 2.5);
  } else if (top === 'jacket') {
    fill(g, [[-.7, 1.6], [0, 1.9], [.7, 1.6], [.9, 5.4, 'c'], [-.9, 5.4, 'c']], C.under, 2.5);
  } else if (top === 'blouse') {
    fill(g, [[-.66, 1.6], [0, 2.3], [.66, 1.6], [.9, 5.4, 'c'], [-.9, 5.4, 'c']], mix(C.topC, '#fff', .1), 2.5);
  }
  // main shell
  let shell = S;
  if (top === 'suit' || top === 'jacket') {
    const open = top === 'suit' ? .55 : .62;
    const L = [[-.62, 1.5], [-1.5, 1.85], [-2.55, 2.3], [-2.75, 3.2], [-2.85, 5.4, 'c'], [-open, 5.4, 'c'], [-open + .05, 3.4], [-.55, 2.2]];
    const R = L.map(p => [-p[0], p[1], p[2]]);
    for (const half of [L, R]) { fill(g, half, col, 3.4); }
    rim(g, R, C.rim, -6, 1, .55);
    // cel shadow on right side & under arm
    clip(g, R, () => { fill(g, [[.4, 1.5], [1.9, 1.9], [2.2, 3], [3, 5.6], [1, 5.6]], shad); });
    clip(g, L, () => { fill(g, [[-2.1, 2.5], [-2.9, 2.8], [-3, 5.6], [-2.2, 5.6]], shad); hatch(g, [[-2.4, 3], [-3, 3], [-3, 5.6], [-2.3, 5.6]], 'rgba(0,0,0,.25)'); });
    // lapels
    const lap = top === 'suit' ? [[-.6, 1.52], [-.95, 2.05], [-.72, 2.15], [-.95, 2.4], [-open + .02, 3.45]] : [[-.62, 1.5], [-1.05, 1.75], [-.95, 2.5], [-open + .02, 3.0]];
    for (const s of [1, -1]) { const lp = lap.map(p => [p[0] * s, p[1]]); fill(g, [...lp, [s * -.55, 2.2]], s > 0 ? mix(col, '#fff', .08) : shad, 2.6); }
    if (top === 'jacket') { line(g, [[.6, 3.2], [.6, 5.4]], 2, 'rgba(27,16,13,.5)'); fill(g, [[-1.05, 1.62], [-1.4, 1.95], [-1.0, 2.15], [-.7, 1.7]], mix(col, '#fff', .12), 2.5); fill(g, [[1.05, 1.62], [1.4, 1.95], [1.0, 2.15], [.7, 1.7]], shad, 2.5); }
    if (C.strap) { fill(g, [[-1.75, 1.9], [-1.35, 1.95], [-1.3, 5.4, 'c'], [-1.72, 5.4, 'c']], C.strap, 2.6); fill(g, [[-1.65, 3.2], [-1.38, 3.2], [-1.38, 3.42], [-1.65, 3.42]], '#9aa0a0', 1.8); }
    if (C.sash) { // presidential-style red/white band
      const b1 = [[-1.9, 2.0], [-1.45, 1.9], [1.3, 5.4, 'c'], [.7, 5.4, 'c']]; fill(g, b1, '#c8322a', 2.6);
      clip(g, b1, () => { fill(g, [[-1.75, 1.9], [-1.6, 1.9], [1.05, 5.5], [.92, 5.5]], '#f0ece4'); });
      g.fillStyle = '#d8b050'; const [kx, ky] = M(.35, 4.3); g.beginPath(); g.arc(kx, ky, 18, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke();
    }
    // fold lines
    line(g, [[-2.0, 2.6], [-1.85, 3.3], [-2.0, 4.0]], 1.6, 'rgba(27,16,13,.45)'); line(g, [[2.0, 2.7], [1.8, 3.6]], 1.6, 'rgba(27,16,13,.45)');
    if (top === 'suit') { for (const y of [3.9, 4.6]) { g.fillStyle = INK; const [bx, by] = M(-.62, y); g.beginPath(); g.arc(bx, by, 5, 0, 7); g.fill(); } g.fillStyle = mix(col, '#fff', .3); const [px, py] = M(-1.7, 2.9); g.fillRect(px, py, 44, 4); }
  } else {
    // knit sweater (chompa) or blouse
    const sh = [[-.7, 1.5], [-1.5, 1.82], [-2.4, 2.25], [-2.6, 3.2], [-2.7, 5.4, 'c'], [2.7, 5.4, 'c'], [2.6, 3.2], [2.4, 2.25], [1.5, 1.82], [.7, 1.5], [0, top === 'blouse' ? 2.2 : 1.85]];
    fill(g, sh, col, 3.4); rim(g, sh, C.rim, -6, 1, .55);
    clip(g, sh, () => {
      fill(g, [[.35, 1.6], [1.8, 1.9], [2.2, 3], [3, 5.6], [.8, 5.6]], shad);
      if (C.pat) { // Andean knit bands
        for (const by of [3.0]) { g.fillStyle = C.pat; const [x0, y0] = M(-3, by); g.fillRect(x0, y0, 6 * U, .34 * U); g.fillStyle = col; for (let i = -14; i < 14; i++) { const [dx, dy] = M(i * .22, by + .17); g.beginPath(); g.moveTo(dx - 9, dy); g.lineTo(dx, dy - 9); g.lineTo(dx + 9, dy); g.lineTo(dx, dy + 9); g.fill(); } g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x0, y0 + .34 * U - 3, 6 * U, 3); }
        g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 1.4; for (let i = -30; i < 30; i++) { const [x, y] = M(i * .1, 1.6); g.beginPath(); g.moveTo(x, y); g.lineTo(x + 8, H); g.stroke(); }
      }
    });
    // ribbed collar
    if (top === 'chompa') { const col2 = mix(col, '#000', .15); fill(g, [[-.72, 1.48], [0, 1.82], [.72, 1.48], [.8, 1.62], [0, 2.02], [-.8, 1.62]], col2, 2.6); }
    line(g, [[-1.9, 2.7], [-1.75, 3.5], [-1.95, 4.3]], 1.6, 'rgba(27,16,13,.4)');
    if (C.lliclla) { // carrying cloth over shoulders, knotted in front
      const lc = C.lliclla, Lp = [[-2.5, 2.2], [-1.5, 1.85], [-.65, 1.9], [-.2, 3.2], [-.45, 3.5], [-1.4, 3.4], [-2.6, 3.4]];
      for (const s of [1, -1]) { const pts = s > 0 ? Lp : mirror(Lp); fill(g, pts, lc, 3); clip(g, pts, () => { for (let i = 0; i < 7; i++) { g.fillStyle = ['#e8b030', '#1f6f5f', '#efe6cf', '#2a3a7a'][i % 4]; const [x, y] = M(-3, 2.0 + i * .22); g.save(); g.translate(x, y); g.rotate(-.12 * s); g.fillRect(0, 0, 6 * U, 5); g.restore(); } if (s < 0) fill(g, [[0, 1.8], [3, 1.8], [3, 3.6], [0, 3.6]], 'rgba(30,10,20,.35)'); }); }
      fill(g, [[-.32, 3.1], [.32, 3.1], [.38, 3.62], [0, 3.8], [-.38, 3.62]], mix(lc, '#000', .2), 3); line(g, [[-.12, 3.3], [.12, 3.55]], 2);
    }
  }
}

function face(g, C, m, fr) {
  const HP = headPts(C), f = C.f, sk = C.skinC, ss = C.skinS, sd = C.skinD, hl = C.skinH;
  // ears
  for (const s of [-1, 1]) { const ear = [[s * .92, -.05], [s * 1.12, -.12], [s * 1.18, .2], [s * 1.08, .52], [s * .9, .58]]; fill(g, ear, s > 0 ? ss : sk, 3); line(g, [[s * 1.0, .02], [s * 1.08, .2], [s * 1.0, .42]], 1.6, 'rgba(27,16,13,.55)'); }
  fill(g, HP, sk, 0);
  clip(g, HP, () => {
    // cel shadow: right side of face, eye sockets, under nose/lip, jaw
    fill(g, [[.5, -1.5], [.66, -.8], [.76, -.2], [.74, .4], [.6, .82], [.34, 1.08], [.2, 1.4], [1.6, 1.4, 'c'], [1.6, -1.5, 'c']], mix(sk, ss, .8));
    fill(g, [[-.62, -.06], [-.38, -.16], [-.14, -.04], [-.12, .2], [-.4, .24], [-.64, .14]], mix(sk, ss, .45));
    fill(g, [[.14, -.04], [.38, -.16], [.62, -.06], [.64, .14], [.4, .24], [.12, .2]], mix(sk, ss, .62));
    fill(g, [[.02, .12], [.15, .58], [.06, .66], [-.02, .58]], ss); // nose side
    fill(g, [[-.14, .66], [.18, .64], [.12, .72], [-.1, .73]], sd); // under nose
    fill(g, [[-.16, .97], [.16, .97], [.1, 1.05], [-.12, 1.05]], ss); // under lip
    // highlights
    g.globalAlpha = .32; fill(g, [[-.6, .28], [-.38, .3], [-.32, .5], [-.55, .56], [-.7, .45]], hl); g.globalAlpha = .55; fill(g, [[-.06, .1], [0, .1], [.0, .5], [-.07, .5]], hl); fill(g, [[-.5, -.85], [-.1, -.95], [-.2, -.65], [-.55, -.62]], hl); g.globalAlpha = 1;
    // blush
    for (const s of [-1, 1]) { const [bx, by] = M(s * .55, .55); const gr = g.createRadialGradient(bx, by, 2, bx, by, .32 * U); gr.addColorStop(0, f ? 'rgba(200,70,70,.28)' : 'rgba(180,70,60,.14)'); gr.addColorStop(1, 'rgba(200,70,70,0)'); g.fillStyle = gr; g.fillRect(bx - U, by - U, 2 * U, 2 * U); }
    if (C.age > 55) { // wrinkles
      const wc = 'rgba(40,20,14,.42)'; line(g, [[-.24, .62], [-.4, .82], [-.42, .98]], 1.8, wc); line(g, [[.24, .62], [.4, .82], [.42, .98]], 1.8, wc);
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) line(g, [[s * .64, .08 + i * .08], [s * .76, .04 + i * .12]], 1.4, wc);
      for (let i = 0; i < 3; i++) line(g, [[-.42, -.62 - i * .12], [0, -.66 - i * .12], [.42, -.62 - i * .12]], 1.4, 'rgba(40,20,14,.3)');
      line(g, [[-.55, .3], [-.36, .36], [-.2, .3]], 1.3, wc); line(g, [[.55, .3], [.36, .36], [.2, .3]], 1.3, wc);
      if (C.age > 75) { line(g, [[-.62, .7], [-.5, 1.02]], 1.4, wc); line(g, [[.62, .7], [.5, 1.02]], 1.4, wc); line(g, [[-.2, 1.1], [0, 1.14], [.2, 1.1]], 1.3, wc); }
    }
    if (C.stubble) { g.fillStyle = 'rgba(30,20,20,.1)'; fill(g, [[-.8, .6], [-.3, .75], [0, .8], [.3, .75], [.8, .6], [.6, 1.2], [-.6, 1.2]], 'rgba(30,20,20,.12)'); }
    if (C.beard) { const bc = C.beard; const bd = [[-.92, .35], [-.82, .78], [-.5, 1.1], [0, 1.28], [.5, 1.1], [.82, .78], [.92, .35], [.62, .72], [.3, .86], [.24, .72], [0, .7], [-.24, .72], [-.3, .86], [-.62, .72]]; fill(g, bd, bc, 0); clip(g, bd, () => { fill(g, [[.2, .3], [1.2, .3], [1.2, 1.5], [.1, 1.5]], mix(bc, '#000', .3)); g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 1.2; for (let i = 0; i < 40; i++) { const x = -.8 + i * .04, y = .8 + Math.sin(i * 7) * .15; line(g, [[x, y], [x + .02, y + .14]], 1, 'rgba(255,255,255,.22)'); } }); fill(g, [[-.28, .76], [0, .72], [.28, .76], [.32, .86], [0, .82], [-.32, .86]], mix(bc, '#000', .15), 1.4); }
    if (C.alien) { g.globalAlpha = .9; line(g, [[.62, -.4], [.7, -.1], [.62, .1], [.75, .3]], 1.2, 'rgba(70,240,210,.35)'); g.globalAlpha = 1; }
  });
  rim(g, HP, C.rim, -8, 2, .75);
  path(g, HP); g.strokeStyle = INK; g.lineWidth = 3.4; g.stroke();
  // jaw / chin accents
  line(g, [[-.12, 1.13], [.12, 1.13]], 1.6, 'rgba(27,16,13,.4)');

  // features: frontal and centred on the head, mirrored left/right
  g.save();
  // eyes
  const blink = fr === 'blink', mood = m;
  for (const s of [-1, 1]) {
    const ex = s * .38, ey = .1, ew = f ? .21 : .2, eh = f ? .1 : .085;
    const up = [[ex - ew, ey + .01], [ex - ew * .3, ey - eh * 1.15], [ex + ew * .45, ey - eh * 1.0], [ex + ew, ey]].map(p => s < 0 ? p : [ex * 2 - p[0], p[1]]);
    const lo = [[ex + ew, ey], [ex + ew * .2, ey + eh * .8], [ex - ew * .6, ey + eh * .6], [ex - ew, ey + .01]].map(p => s < 0 ? p : [ex * 2 - p[0], p[1]]);
    if (!blink) {
      const eye = [...up, ...lo.slice(1, -1)];
      fill(g, eye, mix('#f4ece0', C.skinC, .25));
      clip(g, eye, () => {
        const look = 0, ix = ex + look, iy = ey + .005;
        const [cx, cy] = M(ix, iy), r = .085 * U; const gr = g.createRadialGradient(cx, cy - r * .3, r * .1, cx, cy, r); gr.addColorStop(0, mix(C.iris, '#c89060', .45)); gr.addColorStop(.7, C.iris); gr.addColorStop(1, INK); g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
        g.fillStyle = INK; g.beginPath(); g.arc(cx, cy, r * .42, 0, 7); g.fill();
        if (C.alien) { g.globalAlpha = .5; g.fillStyle = '#46f0d2'; g.beginPath(); g.arc(cx, cy, r * .75, 0, 7); g.fill(); g.globalAlpha = 1; }
        fill(g, [[ex - ew, ey - .2], [ex + ew, ey - .2], [ex + ew, ey - eh * .45], [ex - ew, ey - eh * .25]], 'rgba(60,30,30,.28)'); // lid shadow
        g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(cx - r * .35, cy - r * .38, r * .24, 0, 7); g.fill(); g.beginPath(); g.arc(cx + r * .35, cy + r * .3, r * .1, 0, 7); g.fill();
      });
      line(g, up, f ? 4.2 : 3.6); line(g, lo, 1.4, 'rgba(27,16,13,.6)');
      if (f) { const [tx, ty] = up[0]; line(g, [[tx, ty], [tx + s * .06, ty - .045]], 2.6); }
    } else {
      line(g, [[ex - ew, ey + .02], [ex, ey + .05], [ex + ew, ey + .02]].map(p => [p[0], p[1]]), 3.4);
    }
    // lid crease
    line(g, [[ex + s * ew * .88, ey - eh * 1.7], [ex, ey - eh * 2.1], [ex - s * ew * .8, ey - eh * 1.6]], 1.4, 'rgba(27,16,13,.45)');
    if (C.age > 40) line(g, [[ex + s * ew * .6, ey + eh * 1.6], [ex - s * ew * .5, ey + eh * 1.7]], 1.2, 'rgba(27,16,13,.3)');
    // brows
    const by = -.16, raise = mood === 'q' ? -.05 : 0, furrow = mood === 'x' ? .05 : 0, bw = C.f ? .045 : .065, bc = C.hair === 'recede' ? mix(C.hairC, '#000', .25) : C.hairC;
    const bin = [s * .12, by + furrow + raise * .5], bmid = [s * .32, by - .06 + raise], bout = [s * .56, by + .01 + raise * .2];
    path(g, [[bin[0], bin[1] - bw / 2], [bmid[0], bmid[1] - bw * .6], [bout[0], bout[1]], [bmid[0], bmid[1] + bw * .5], [bin[0], bin[1] + bw / 2]]); g.fillStyle = bc; g.fill();
  }
  // nose
  line(g, [[.05, .04], [.07, .32], [.1, .5]], 1.6, 'rgba(27,16,13,.3)');
  line(g, [[-.2, .56], [-.18, .63], [-.08, .66]], 2.4); line(g, [[.2, .55], [.18, .63], [.08, .66]], 2.4); line(g, [[-.06, .67], [0, .68], [.06, .67]], 2);
  g.fillStyle = 'rgba(27,16,13,.75)'; for (const s of [-1, 1]) { const [nx, ny] = M(s * .1, .64); g.beginPath(); g.ellipse(nx, ny, 5, 3, s * .3, 0, 7); g.fill(); }
  // mouth
  const talk = fr === 'talk', open = talk ? .06 : 0, mw = f ? .27 : .28, my = .86, lip = C.lips || mix(C.skinC, '#6a2a2a', .3);
  const smile = mood === 'x' ? -.01 : mood === 'q' ? .015 : 0;
  if (open) { fill(g, [[-mw * .8, my], [0, my - .02], [mw * .8, my], [mw * .4, my + open * 1.3], [-mw * .4, my + open * 1.3]], '#3a0e0c', 2); fill(g, [[-mw * .5, my + .005], [mw * .5, my + .005], [mw * .4, my + .03], [-mw * .4, my + .03]], '#e8e0d4'); }
  fill(g, [[-mw, my + smile], [-mw * .4, my - .055], [0, my - .035], [mw * .4, my - .055], [mw, my + smile], [mw * .4, my - .005], [-mw * .4, my - .005]], f ? lip : mix(lip, C.skinC, .5)); // upper lip
  fill(g, [[-mw * .8, my + open + .01], [0, my + open + .01], [mw * .8, my + open + .01], [mw * .4, my + open + .1], [-mw * .4, my + open + .1]], f ? mix(lip, '#fff', .08) : mix(lip, C.skinC, .6));
  g.globalAlpha = .45; fill(g, [[-mw * .3, my + open + .05], [mw * .1, my + open + .045], [0, my + open + .075]], '#fff'); g.globalAlpha = 1;
  line(g, [[-mw - .02, my + smile + .01], [-mw * .4, my + .01], [0, my + .02], [mw * .4, my + .01], [mw + .02, my + smile + .01]], 2.6);
  if (C.mus) fill(g, [[-.3, .82], [0, .74], [.3, .82], [.2, .76], [-.2, .76]], C.mus, 1.4);
  // glasses
  if (C.glasses) { g.save(); for (const s of [-1, 1]) { path(g, [[s * .14, -.04], [s * .62, -.06], [s * .64, .2], [s * .4, .3], [s * .16, .24]]); g.fillStyle = 'rgba(200,230,255,.08)'; g.fill(); g.strokeStyle = '#2a2420'; g.lineWidth = 4; g.stroke(); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2; g.beginPath(); const [a, b] = M(s * .5 - .05, -.0); g.moveTo(a, b); g.lineTo(a + 14, b + 18); g.stroke(); } line(g, [[-.14, 0], [0, -.04], [.14, 0]], 3.6, '#2a2420'); line(g, [[-.62, -.04], [-.95, -.02]], 3.6, '#2a2420'); line(g, [[.62, -.04], [.95, -.02]], 3.6, '#2a2420'); g.restore(); }
  g.restore();
}

function hairBack(g, C) {
  const c = C.hairC, s = mix(c, '#000', .4);
  if (C.hair === 'long') { const pts = [[-1.05, -.6], [-1.28, .6], [-1.42, 2.0], [-1.6, 3.4], [-.9, 3.3], [.9, 3.3], [1.6, 3.4], [1.42, 2.0], [1.28, .6], [1.05, -.6], [0, -1.4]]; fill(g, pts, c, 3); clip(g, pts, () => fill(g, [[.3, -2], [2, -2], [2, 4], [.6, 4]], s)); rim(g, pts, C.rim, -8, 0, .5); }
  if (C.hair === 'bun') { fill(g, [[.55, -1.35], [.95, -1.55], [1.25, -1.2], [1.1, -.8], [.7, -.95]], c, 3); line(g, [[.75, -1.4], [1.05, -1.05]], 1.4, 'rgba(255,255,255,.2)'); }
}
function hairFront(g, C) {
  const c = C.hairC, sh = mix(c, '#000', .45), hl = mix(c, '#c8d8f0', .28);
  if (C.hair === 'messy') {
    const cap = [[-1.04, .1], [-1.12, -.45], [-.95, -1.05], [-.45, -1.45], [.2, -1.5], [.75, -1.3], [1.08, -.85], [1.1, -.2], [1.02, .1], [.92, -.4], [.6, -.62], [.0, -.66], [-.6, -.62], [-.92, -.38]];
    fill(g, cap, c, 3.4); clip(g, cap, () => { fill(g, [[.25, -1.8], [1.4, -1.8], [1.4, .3], [.6, .3]], sh); line(g, [[-.6, -1.2], [-.2, -1.32], [.2, -1.3]], 6, hl); line(g, [[-.75, -1.05], [-.4, -1.2]], 3, hl); });
    const L = [[[-.7, -.95], [-.85, -.25], .02, .32], [[-.35, -1.0], [-.5, -.32], .05, .34], [[.0, -1.05], [-.08, -.38], .06, .34], [[.3, -1.0], [.35, -.4], -.03, .3], [[.62, -.95], [.82, -.32], -.06, .32], [[.9, -.7], [1.04, .05], -.05, .25], [[-.92, -.7], [-1.02, .08], .04, .24]];
    for (const [r, t, b, w] of L) strand(g, r, t, w, b, c, 2.6);
    for (const [r, t, b, w] of L.slice(1, 4)) strand(g, [r[0] + .05, r[1] + .1], [t[0] + .03, t[1] - .15], w * .25, b, hl, 0);
    rim(g, cap, C.rim, -7, 2, .6, headPts(C));
  } else if (C.hair === 'long') {
    const top = [[-1.08, .2], [-1.1, -.5], [-.85, -1.12], [-.2, -1.42], [.5, -1.36], [1.0, -1.0], [1.12, -.4], [1.1, .3], [.96, -.25], [.55, -.72], [.1, -.85], [-.05, -.7], [-.5, -.66], [-.9, -.3]];
    fill(g, top, c, 3.4); clip(g, top, () => { fill(g, [[.2, -1.8], [1.4, -1.8], [1.4, .4], [.5, .4]], sh); line(g, [[-.7, -1.05], [-.2, -1.25], [.3, -1.22]], 5, hl); });
    // locks falling in front of shoulders
    for (const s of [-1, 1]) { const lock = [[s * .92, -.3], [s * 1.12, .5], [s * 1.18, 1.4], [s * 1.35, 2.6], [s * 1.05, 2.9], [s * .98, 1.9], [s * .9, .9]]; fill(g, lock, s > 0 ? sh : c, 3); line(g, [[s * 1.0, .2], [s * 1.08, 1.4], [s * 1.18, 2.5]], 1.4, s > 0 ? 'rgba(255,255,255,.08)' : hl); }
    rim(g, top, C.rim, -7, 2, .55, headPts(C));
  } else if (C.hair === 'bun') {
    const cap = [[-1.02, .05], [-1.06, -.55], [-.8, -1.12], [-.2, -1.38], [.5, -1.32], [.98, -.95], [1.08, -.4], [1.0, .05], [.9, -.42], [.5, -.78], [.05, -.88], [-.4, -.8], [-.85, -.45]];
    fill(g, cap, c, 3.4); clip(g, cap, () => { fill(g, [[.25, -1.8], [1.4, -1.8], [1.4, .3], [.55, .3]], sh); for (let i = 0; i < 7; i++) line(g, [[.05, -.88], [-.2 + i * .04 - .5, -1.2 + i * .02], [-.95, -.4 + i * .04]], 1.2, 'rgba(255,255,255,.14)'); line(g, [[-.6, -1.1], [-.2, -1.25]], 4, hl); });
    line(g, [[.05, -.88], [.12, -1.35]], 1.6, 'rgba(0,0,0,.6)'); strand(g, [-.85, -.3], [-.95, .45], .07, .05, c, 1.6); strand(g, [.88, -.3], [.98, .3], .05, -.05, c, 1.6);
    rim(g, cap, C.rim, -7, 2, .55, headPts(C));
  } else if (C.hair === 'braids') {
    const cap = [[-1.0, .15], [-1.05, -.5], [-.8, -1.1], [0, -1.32], [.8, -1.1], [1.05, -.5], [1.0, .15], [.86, -.38], [.4, -.74], [0, -.84], [-.4, -.74], [-.86, -.38]];
    fill(g, cap, c, 3.2); clip(g, cap, () => { fill(g, [[0, -1.6], [1.3, -1.6], [1.3, .4], [.4, .4]], sh); for (let i = 0; i < 8; i++) { line(g, [[0, -.84], [-.2 - i * .1, -1.0], [-.9, -.3 + i * .05]], 1.1, 'rgba(255,255,255,.12)'); line(g, [[0, -.84], [.2 + i * .1, -1.0], [.9, -.3 + i * .05]], 1.1, 'rgba(255,255,255,.08)'); } });
    line(g, [[0, -.84], [0, -1.3]], 1.6, 'rgba(0,0,0,.7)');
    for (const s of [-1, 1]) { for (let i = 0; i < 9; i++) { const x = s * (1.0 + i * .03), y = .5 + i * .3; path(g, [[x - .14, y], [x, y - .16], [x + .14, y], [x, y + .2]]); g.fillStyle = i % 2 ? c : mix(c, '#5a5a70', .18); g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke(); } const ty = .5 + 9 * .3; fill(g, [[s * 1.12, ty - .05], [s * 1.38, ty + .1], [s * 1.3, ty + .45], [s * 1.18, ty + .5], [s * 1.06, ty + .2]], '#c0392b', 2.2); for (let k = 0; k < 4; k++) line(g, [[s * (1.14 + k * .05), ty + .3], [s * (1.12 + k * .06), ty + .7]], 2.5, ['#e8b030', '#1f6f5f', '#c0392b', '#efe6cf'][k]); }
  } else if (C.hair === 'recede') {
    for (const s of [-1, 1]) { const side = [[s * .82, -.82], [s * 1.08, -.5], [s * 1.1, .15], [s * .98, .25], [s * .9, -.2], [s * .76, -.55]]; fill(g, side, s > 0 ? sh : c, 3); for (let i = 0; i < 4; i++) line(g, [[s * (.86 + i * .04), -.65], [s * (.96 + i * .03), .05]], 1, 'rgba(255,255,255,.25)'); }
    const top = [[-.82, -.82], [-.5, -1.2], [0, -1.33], [.5, -1.2], [.82, -.82], [.5, -1.05], [0, -1.12], [-.5, -1.05]]; fill(g, top, mix(c, C.skinC, .35), 2.2);
  } else if (C.hair === 'slick') {
    const cap = [[-1.02, .0], [-1.08, -.6], [-.82, -1.18], [-.2, -1.44], [.5, -1.38], [.98, -1.0], [1.08, -.5], [1.02, .0], [.92, -.5], [.6, -.82], [.1, -.9], [-.4, -.86], [-.88, -.5]];
    fill(g, cap, c, 3.4); clip(g, cap, () => { fill(g, [[.25, -1.8], [1.4, -1.8], [1.4, .3], [.6, .3]], sh); for (let i = 0; i < 9; i++) line(g, [[-.85 + i * .2, -.86], [-.6 + i * .18, -1.25], [-.2 + i * .14, -1.45]], 1.4, 'rgba(255,255,255,.12)'); line(g, [[-.6, -1.0], [-.15, -1.28], [.35, -1.3]], 7, 'rgba(200,230,240,.35)'); });
    rim(g, cap, C.rim, -7, 2, .7, headPts(C));
  }
}
function hat(g, C) {
  if (C.hat === 'chullo') {
    const c = C.hatC, c2 = C.hatC2, sh = mix(c, '#000', .35);
    const cap = [[-1.12, -.1], [-1.15, -.7], [-.85, -1.35], [0, -1.62], [.85, -1.35], [1.15, -.7], [1.12, -.1], [.6, -.5], [0, -.58], [-.6, -.5]];
    for (const s of [-1, 1]) { const flap = [[s * 1.12, -.25], [s * 1.18, .5], [s * 1.0, .72], [s * .86, .3], [s * .9, -.2]]; fill(g, flap, s > 0 ? sh : c, 3); const [tx, ty] = M(s * 1.04, .72); g.strokeStyle = c2; g.lineWidth = 5; g.beginPath(); g.moveTo(tx, ty); g.lineTo(tx + s * 4, ty + 80); g.stroke(); g.fillStyle = c; g.beginPath(); g.arc(tx + s * 4, ty + 88, 13, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = 2.4; g.stroke(); }
    fill(g, cap, c, 3.4);
    clip(g, cap, () => {
      fill(g, [[.3, -2], [1.5, -2], [1.5, .2], [.5, .2]], sh);
      for (const [y0, ccol] of [[-.95, c2], [-.62, '#1f6f5f'], [-1.25, '#e8b030']]) { const [x0, yy] = M(-1.3, y0); g.fillStyle = ccol; g.fillRect(x0, yy, 2.6 * U, .14 * U); g.fillStyle = c; for (let i = 0; i < 20; i++) { const [dx, dy] = M(-1.3 + i * .14, y0 + .07); g.beginPath(); g.moveTo(dx - 6, dy); g.lineTo(dx, dy - 6); g.lineTo(dx + 6, dy); g.lineTo(dx, dy + 6); g.fill(); } }
      g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 1.2; for (let i = 0; i < 40; i++) { const [x, y] = M(-1.3 + i * .065, -1.7); g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 1.7 * U); g.stroke(); }
    });
    line(g, [[-1.1, -.12], [-.6, -.5], [0, -.58], [.6, -.5], [1.1, -.12]], 5, mix(c, '#000', .25));
    const [px, py] = M(0, -1.66); g.fillStyle = c2; g.beginPath(); g.arc(px, py, 18, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = 2.6; g.stroke();
    rim(g, cap, C.rim, -8, 2, .6, headPts(C));
  } else if (C.hat === 'som') {
    const c = C.hatC, sh = mix(c, '#5a4a3a', .45);
    const brim = [[-1.9, -.5], [-1.2, -.82], [0, -.92], [1.2, -.82], [1.9, -.5], [1.4, -.36], [0, -.42], [-1.4, -.36]];
    const crown = [[-.82, -.66], [-.8, -1.5], [-.5, -1.95], [0, -2.0], [.5, -1.95], [.8, -1.5], [.82, -.66], [0, -.6]];
    fill(g, brim, sh, 3.2); fill(g, crown, c, 3.4);
    clip(g, crown, () => { fill(g, [[.25, -2.2], [1, -2.2], [1, -.5], [.3, -.5]], sh); fill(g, [[-1, -1.02], [1, -1.02], [1, -.8], [-1, -.8]], C.hatBand); g.strokeStyle = '#c0392b'; g.lineWidth = 3; const [a, b] = M(-1, -.92); g.beginPath(); g.moveTo(a, b); g.lineTo(a + 2 * U, b); g.stroke(); });
    path(g, [[-.82, -.66], [0, -.58], [.82, -.66]], false); g.strokeStyle = INK; g.lineWidth = 3; g.stroke();
    rim(g, crown, C.rim, -7, 1, .55);
  }
}

function render(C, mood, fr, noBg) {
  const c = cv(), g = c.getContext('2d');
  // derived skin tones
  C.skinC = C.cold ? mix(C.skin, '#a8b0b8', .12) : C.skin; C.skinS = mix(C.skinC, '#3a1a3a', .32); C.skinD = mix(C.skinC, '#1a0810', .55); C.skinH = mix(C.skinC, '#fff1dc', .35);
  if (!noBg) background(g, C);
  // drop shadow behind figure
  g.save(); g.translate(14, 8); g.globalAlpha = .35; g.filter = 'blur(8px)'; path(g, shoulderPts(C)); g.fillStyle = '#000'; g.fill(); path(g, headPts(C)); g.fill(); g.restore();
  hairBack(g, C); body(g, C, mood); face(g, C, mood, fr); hairFront(g, C); hat(g, C);
  if (noBg) return c;
  // grade: subtle paper grain + top light falloff
  const vg = g.createLinearGradient(0, 0, 0, H); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(.75, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
  const d = g.getImageData(0, 0, W, H), p = d.data; for (let i = 0; i < p.length; i += 4) { const n = (Math.random() - .5) * 10; p[i] += n; p[i + 1] += n; p[i + 2] += n; } g.putImageData(d, 0, 0);
  return c;
}

/* ---------------- cache / overrides ---------------- */
const cache = {}, override = {};
export function preloadOverrides(base = 'assets/portraits/') {
  fetch(base + 'list.json').then(r => r.ok ? r.json() : []).then(list => { for (const id of list) { const im = new Image(); im.onload = () => { override[id] = im; }; im.src = base + id + '.png'; } }).catch(() => { });
  return; for (const id of Object.keys(PORTRAITS)) { const im = new Image(); im.onload = () => { override[id] = im; }; im.onerror = () => { }; im.src = base + encodeURIComponent(id.toLowerCase().replace(/\s+/g, '_').normalize('NFD').replace(/[̀-ͯ]/g, '')) + '.png'; }
}
export function portrait(id, mood = 'n', fr = 'base') {
  if (!PORTRAITS[id]) return null; if (override[id]) return override[id];
  const k = id + mood + fr; if (!cache[k]) cache[k] = render(Object.assign({}, PORTRAITS[id]), mood, fr); return cache[k];
}
export function figureOf(id, over = {}, fr = 'base') { return render(Object.assign({}, PORTRAITS[id], over), 'n', fr, true); }
export const moodOf = t => /!|¡/.test(t) ? 'x' : /\?|¿|…/.test(t) ? 'q' : 'n';
