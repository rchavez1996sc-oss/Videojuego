// Illustrations for documents, wall art and props (procedurally painted)
import { paintChar, CW, CH } from './chars.js';
import { figureOf, portrait } from './portraits.js';

const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
let seed = 777; const R = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const rr = (a, b) => a + R() * (b - a), pk = a => a[Math.floor(R() * a.length)];
const HAND = '"Caveat", "Segoe Print", cursive', TYPE = '"Special Elite", "Courier New", monospace', SERIF = '"Old Standard TT", Georgia, serif';

function figure(L, st, h) { // painted character scaled to height h (px)
  const c = cv(CW, CH); paintChar(c.getContext('2d'), L, Object.assign({ view: 'f', t: 1 }, st)); const o = cv(Math.round(h * CW / CH), h); o.getContext('2d').drawImage(c, 0, 0, o.width, o.height); return o;
}
function grain(g, w, h, amt, mono = true) { const d = g.getImageData(0, 0, w, h), p = d.data; for (let i = 0; i < p.length; i += 4) { const n = (Math.random() - .5) * amt; if (mono) { p[i] += n; p[i + 1] += n; p[i + 2] += n; } else { p[i] += (Math.random() - .5) * amt; p[i + 1] += (Math.random() - .5) * amt; p[i + 2] += (Math.random() - .5) * amt; } } g.putImageData(d, 0, 0); }
function toneMap(g, w, h, f) { const d = g.getImageData(0, 0, w, h), p = d.data; for (let i = 0; i < p.length; i += 4) { const o = f(p[i], p[i + 1], p[i + 2], (i / 4) % w, Math.floor(i / 4 / w)); p[i] = o[0]; p[i + 1] = o[1]; p[i + 2] = o[2]; } g.putImageData(d, 0, 0); }
function vignette(g, w, h, a, col = '0,0,0') { const gr = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .3, w / 2, h / 2, Math.max(w, h) * .72); gr.addColorStop(0, `rgba(${col},0)`); gr.addColorStop(1, `rgba(${col},${a})`); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
function stains(g, w, h, n, col, a) { for (let i = 0; i < n; i++) { const x = rr(0, w), y = rr(0, h), r = rr(6, 60), gr = g.createRadialGradient(x, y, r * .2, x, y, r); gr.addColorStop(0, `rgba(${col},0)`); gr.addColorStop(.85, `rgba(${col},${a * rr(.3, 1)})`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } }
function scratches(g, w, h, n, col) { g.strokeStyle = col; for (let i = 0; i < n; i++) { g.lineWidth = rr(.4, 1.4); g.globalAlpha = rr(.15, .6); g.beginPath(); const x = rr(0, w), y = rr(0, h); g.moveTo(x, y); g.quadraticCurveTo(x + rr(-30, 30), y + rr(-30, 30), x + rr(-90, 90), y + rr(-120, 120)); g.stroke(); } g.globalAlpha = 1; }
function hand(g, text, x, y, size, col = '#1d2a4a', lh = 1.25, maxW = 9999, rot = 0) { g.save(); g.translate(x, y); g.rotate(rot); g.fillStyle = col; g.font = `${size}px ${HAND}`; let yy = 0; for (const para of text.split('\n')) { let line = ''; for (const w of para.split(' ')) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > maxW && line) { g.fillText(line, rr(-1, 1), yy); yy += size * lh; line = w; } else line = t; } g.fillText(line, 0, yy); yy += size * lh; } g.restore(); return yy; }
function ridge(g, w, base, amp, f, col, ph = 0) { g.fillStyle = col; g.beginPath(); g.moveTo(0, base + 200); for (let x = 0; x <= w; x += 4) g.lineTo(x, base - amp * (Math.sin(x * f + ph) * .5 + Math.sin(x * f * 2.7 + ph * 2) * .25 + Math.sin(x * f * 6.1) * .1 + .5)); g.lineTo(w, base + 400); g.closePath(); g.fill(); }

/* ---------- 1899 cabinet card: the great-great-grandfather ---------- */
export const TATA = { skin: '#b07a50', hair: 'short', hairC: '#1a1410', top: 'jacket', topC: '#5a4030', top2: '#2a2018', bot: 'pants', botC: '#3a3028', shoe: '#1a1410', hat: 'som', hatC: '#2a2420', mus: '#1a1210', lliclla: '#7a5a40', big: 1 };
export function fotoTatarabuelo() {
  seed = 1899; const W = 720, H = 940, c = cv(W, H), g = c.getContext('2d');
  // cardboard mount
  const mg = g.createLinearGradient(0, 0, W, H); mg.addColorStop(0, '#5a4128'); mg.addColorStop(1, '#3e2c1a'); g.fillStyle = mg; g.fillRect(0, 0, W, H);
  stains(g, W, H, 12, '20,12,4', .18); g.strokeStyle = '#c9a86a'; g.lineWidth = 3; g.strokeRect(26, 26, W - 52, H - 52); g.lineWidth = 1; g.strokeRect(34, 34, W - 68, H - 68);
  // photograph
  const pw = W - 120, ph = H - 230, p = cv(pw, ph), q = p.getContext('2d');
  const sky = q.createLinearGradient(0, 0, 0, ph); sky.addColorStop(0, '#d8dde2'); sky.addColorStop(.55, '#c2c4c0'); sky.addColorStop(1, '#8a8070'); q.fillStyle = sky; q.fillRect(0, 0, pw, ph);
  ridge(q, pw, ph * .42, 120, .012, '#9aa0a4', 1); ridge(q, pw, ph * .5, 90, .02, '#7e8078', 3);
  // hill slope + grass
  q.fillStyle = '#6a6250'; q.beginPath(); q.moveTo(0, ph * .66); q.quadraticCurveTo(pw * .5, ph * .55, pw, ph * .62); q.lineTo(pw, ph); q.lineTo(0, ph); q.fill();
  for (let i = 0; i < 1800; i++) { const x = rr(0, pw), y = rr(ph * .6, ph); q.strokeStyle = `rgba(${rr(40, 90)},${rr(40, 80)},${rr(30, 60)},.5)`; q.lineWidth = 1; q.beginPath(); q.moveTo(x, y); q.lineTo(x + rr(-3, 3), y - rr(4, 14)); q.stroke(); }
  // the black stone (monolith) — tall, glossy, with faint glyphs
  const mx = pw * .76, mw = 96, mt = ph * .17, mb = ph * .8;
  const mgr = q.createLinearGradient(mx - mw / 2, 0, mx + mw / 2, 0); mgr.addColorStop(0, '#1a1a1a'); mgr.addColorStop(.3, '#3a3a3a'); mgr.addColorStop(.45, '#101010'); mgr.addColorStop(1, '#050505'); q.fillStyle = mgr;
  q.beginPath(); q.moveTo(mx - mw / 2 + 6, mt); q.lineTo(mx + mw / 2 - 4, mt + 4); q.lineTo(mx + mw / 2, mb); q.lineTo(mx - mw / 2, mb + 4); q.closePath(); q.fill();
  q.strokeStyle = 'rgba(220,220,220,.25)'; q.lineWidth = 2; for (let i = 0; i < 9; i++) { const y = mt + 40 + i * 42; q.beginPath(); q.arc(mx, y, 8, 0, 7); q.moveTo(mx - 14, y + 16); q.lineTo(mx + 14, y + 16); q.stroke(); }
  q.fillStyle = 'rgba(255,255,255,.12)'; q.fillRect(mx - mw / 2 + 18, mt + 10, 8, mb - mt - 20);
  // the man
  // the man: three-quarter length, wide-brimmed hat, dark suit, moustache; posed stiffly as in an 1899 exposure
  const fig = figureOf('Yo', { age: 34, hair: 'slick', hairC: '#120c08', hat: 'som', hatC: '#2a2018', hatBand: '#0c0806', top: 'suit', topC: '#2a2420', shirt: '#e0dccf', tie: '#141010', vest: '#3a3028', beard: '#1a120c', rim: '#f0e6d0', iris: '#2a1a10' });
  const fh = ph * .8, fw = fh * fig.width / fig.height; q.drawImage(fig, -pw * .1, ph - fh + 6, fw, fh);
  q.fillStyle = 'rgba(20,15,10,.3)'; q.beginPath(); q.ellipse(pw * .32, ph - 6, 170, 16, 0, 0, 7); q.fill();
  // hand-written ink on the print itself (faded)
  q.save(); q.translate(pw * .52, ph * .95); q.rotate(-.04); q.font = `italic 22px ${SERIF}`; q.fillStyle = 'rgba(40,24,12,.55)'; q.fillText('Mirador · ag. 1899', 0, 0); q.restore();
  // sepia + soft focus + vignette + damage
  q.filter = 'blur(.7px)'; q.drawImage(p, 0, 0); q.filter = 'none';
  toneMap(q, pw, ph, (r, gg, b) => { let l = (r * .3 + gg * .59 + b * .11) / 255; l = Math.pow(l, .9) * 1.05; l = l * l * (3 - 2 * l); return [Math.min(255, l * 238 + 18), Math.min(255, l * 205 + 14), Math.min(255, l * 150 + 8)]; });
  grain(q, pw, ph, 26); vignette(q, pw, ph, .7, '40,25,10'); stains(q, pw, ph, 14, '120,80,30', .25); scratches(q, pw, ph, 40, 'rgba(255,245,220,1)');
  // silver mirroring at edges
  const sm = q.createRadialGradient(pw / 2, ph / 2, pw * .45, pw / 2, ph / 2, pw * .8); sm.addColorStop(0, 'rgba(120,140,160,0)'); sm.addColorStop(1, 'rgba(120,140,160,.35)'); q.fillStyle = sm; q.fillRect(0, 0, pw, ph);
  g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 8; g.drawImage(p, 60, 62); g.restore();
  // studio imprint
  g.fillStyle = '#d8bb80'; g.textAlign = 'center'; g.font = `600 30px ${SERIF}`; g.fillText('FOTO ANDINA', W / 2, H - 112); g.font = `italic 19px ${SERIF}`; g.fillText('Retratos · Vistas · Ampliaciones', W / 2, H - 84); g.font = `16px ${SERIF}`; g.fillText('— 1899 —', W / 2, H - 58);
  // corner wear
  g.fillStyle = '#1e140a'; for (const [x, y] of [[0, 0], [W, 0], [0, H], [W, H]]) { g.beginPath(); g.arc(x, y, 22, 0, 7); g.fill(); }
  return c;
}

/* ---------- 1957 diary spread ---------- */
export function diario() {
  seed = 1957; const W = 1100, H = 760, c = cv(W, H), g = c.getContext('2d');
  g.fillStyle = '#2a1c12'; g.fillRect(0, 0, W, H);
  for (const [x0, flip] of [[30, 0], [W / 2, 1]]) {
    const pw = W / 2 - 30, pg = g.createLinearGradient(x0, 0, x0 + pw, 0); pg.addColorStop(0, flip ? '#c7b48c' : '#e6d6b0'); pg.addColorStop(flip ? .12 : .88, '#e8d9b4'); pg.addColorStop(1, flip ? '#e6d6b0' : '#c2ae86'); g.fillStyle = pg; g.fillRect(x0, 26, pw, H - 52);
    g.strokeStyle = 'rgba(80,110,150,.35)'; g.lineWidth = 1; for (let y = 90; y < H - 40; y += 30) { g.beginPath(); g.moveTo(x0 + 20, y); g.lineTo(x0 + pw - 20, y); g.stroke(); }
    g.strokeStyle = 'rgba(180,60,60,.4)'; g.beginPath(); g.moveTo(x0 + 70, 26); g.lineTo(x0 + 70, H - 26); g.stroke();
  }
  stains(g, W, H, 10, '110,70,30', .1);
  // coffee ring
  g.strokeStyle = 'rgba(90,55,25,.35)'; g.lineWidth = 9; g.beginPath(); g.arc(860, 610, 62, .3, 5.6); g.stroke();
  hand(g, '14 de agosto de 1957', 110, 82, 34, '#2a2040');
  hand(g, 'Lo detuvimos en el cerro, en el mirador. Éramos cinco; volvimos tres. Dos piedras negras brotaron en la ciudad y ninguna autoridad dijo nada. Las llamaron monumentos.', 110, 142, 28, '#1d2a4a', 1.07, 400);
  hand(g, 'Si algún día aparece una TERCERA piedra, ya no habrá vuelta atrás.', 110, 452, 31, '#5a1a1a', 1.0, 400, -.01);
  g.strokeStyle = '#5a1a1a'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(110, 520); g.quadraticCurveTo(300, 512, 500, 524); g.stroke();
  hand(g, 'Los que vuelven no son los que se fueron. Fíjate en su sombra.\nQue mi sangre no lo olvide.', 110, 580, 27, '#1d2a4a', 1.07, 400);
  // right page: pencil sketch of cerro + stones + map
  const x0 = W / 2 + 60; g.strokeStyle = 'rgba(40,40,50,.75)'; g.lineWidth = 1.6; g.lineCap = 'round';
  const pencil = (pts, n = 2) => { for (let k = 0; k < n; k++) { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x + rr(-1.5, 1.5), y + rr(-1.5, 1.5)) : g.moveTo(x, y)); g.stroke(); } };
  pencil([[x0, 330], [x0 + 80, 260], [x0 + 150, 200], [x0 + 210, 170], [x0 + 280, 190], [x0 + 360, 260], [x0 + 450, 330]]);
  for (let i = 0; i < 4; i++) pencil([[x0 + 100 + i * 10, 250 + i * 20], [x0 + 380 - i * 14, 270 + i * 18]], 1);
  // stones
  for (const [sx, sy, s] of [[x0 + 230, 168, 1], [x0 + 80, 420, .7]]) { g.fillStyle = 'rgba(30,30,40,.8)'; g.beginPath(); g.moveTo(sx - 9 * s, sy); g.lineTo(sx - 7 * s, sy - 60 * s); g.lineTo(sx + 8 * s, sy - 60 * s); g.lineTo(sx + 10 * s, sy); g.fill(); for (let k = 0; k < 30; k++) { g.beginPath(); g.moveTo(sx + rr(-14, 14) * s, sy - rr(0, 66) * s); g.lineTo(sx + rr(-14, 14) * s, sy - rr(0, 66) * s); g.stroke(); } }
  hand(g, 'mirador ✕', x0 + 250, 150, 24, '#3a3a4a');
  // third stone: dashed, question mark
  g.setLineDash([6, 6]); g.strokeStyle = 'rgba(120,20,20,.8)'; g.strokeRect(x0 + 330, 360, 22, 66); g.setLineDash([]);
  hand(g, '¿3ª?  NUNCA', x0 + 300, 470, 30, '#7a1a1a');
  // shadow figure sketch
  g.strokeStyle = 'rgba(40,40,50,.7)'; pencil([[x0 + 120, 640], [x0 + 120, 560]]); g.beginPath(); g.arc(x0 + 120, 548, 12, 0, 7); g.stroke();
  g.fillStyle = 'rgba(30,30,40,.4)'; g.beginPath(); g.moveTo(x0 + 120, 640); g.lineTo(x0 + 230, 662); g.lineTo(x0 + 236, 650); g.lineTo(x0 + 130, 632); g.fill();
  hand(g, 'su sombra llega tarde', x0 + 160, 600, 24, '#3a3a4a');
  hand(g, 'Plaza · Cerro · ¿?', x0 + 10, 80, 26, '#3a3a4a');
  // gutter shadow
  const gs = g.createLinearGradient(W / 2 - 40, 0, W / 2 + 40, 0); gs.addColorStop(0, 'rgba(0,0,0,0)'); gs.addColorStop(.5, 'rgba(0,0,0,.35)'); gs.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gs; g.fillRect(W / 2 - 40, 26, 80, H - 52);
  grain(g, W, H, 14);
  return c;
}

/* ---------- VHS still frame ---------- */
export function vhsFrame(t = 0) {
  seed = 1999 + Math.floor(t * 3); const W = 800, H = 600, c = cv(W, H), g = c.getContext('2d');
  // room
  const wall = g.createLinearGradient(0, 0, 0, H); wall.addColorStop(0, '#c9a77a'); wall.addColorStop(1, '#8a6a48'); g.fillStyle = wall; g.fillRect(0, 0, W, H);
  g.fillStyle = '#2f5a86'; g.fillRect(0, H * .7, W, H * .3);
  // picture frame on wall + lamp glow
  g.fillStyle = '#5a3a1a'; g.fillRect(560, 90, 150, 190); g.fillStyle = '#d8c090'; g.fillRect(574, 104, 122, 162); g.fillStyle = '#9a6a3a'; g.beginPath(); g.ellipse(635, 185, 36, 60, 0, 0, 7); g.fill();
  const lg = g.createRadialGradient(140, 120, 10, 140, 120, 360); lg.addColorStop(0, 'rgba(255,220,150,.6)'); lg.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = lg; g.fillRect(0, 0, W, H);
  // young mother, singing, baby in lliclla
  const fig = figureOf('Mamá', { age: 27, hair: 'long', cold: 0, skin: '#c99068', topC: '#8a3a4a', rim: '#ffd8a0' }, Math.floor(t * 5) % 2 ? 'talk' : 'base'); g.drawImage(fig, 70, 30, 600, 760);
  // living room details: curtain, sofa back, shelf with a radio and a plant
  // baby bundle: a striped lliclla wrapped around a sleeping baby, mother's hand over it
  g.save(); g.translate(400, 505); g.rotate(-.22);
  const bw = g.createLinearGradient(0, -80, 0, 80); bw.addColorStop(0, '#d0402e'); bw.addColorStop(1, '#7a1a14'); g.fillStyle = bw; g.beginPath(); g.ellipse(0, 0, 135, 78, 0, 0, 7); g.fill();
  g.save(); g.beginPath(); g.ellipse(0, 0, 135, 78, 0, 0, 7); g.clip();
  for (let i = -6; i < 7; i++) { const y = i * 13; g.strokeStyle = ['#e8b030', '#1f6f5f', '#efe6cf', '#2a3a7a'][(i + 8) % 4]; g.lineWidth = i % 2 ? 3 : 5; g.beginPath(); g.moveTo(-150, y + 10); g.quadraticCurveTo(0, y - 18, 150, y + 6); g.stroke();
    if (i % 3 === 0) { g.fillStyle = '#efe6cf'; for (let x = -120; x < 130; x += 22) { g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x + 6, y); g.lineTo(x, y + 6); g.lineTo(x - 6, y); g.fill(); } } }
  g.fillStyle = 'rgba(0,0,0,.25)'; for (const fx of [-60, 10, 70]) { g.beginPath(); g.ellipse(fx, 10, 8, 70, .15, 0, 7); g.fill(); }
  g.restore(); g.restore();
  // baby face (asleep), knit cap
  g.save(); g.translate(318, 468); const bf = g.createRadialGradient(-6, -6, 4, 0, 0, 40); bf.addColorStop(0, '#f0c8a0'); bf.addColorStop(1, '#c08a62'); g.fillStyle = bf; g.beginPath(); g.ellipse(0, 4, 34, 32, -.2, 0, 7); g.fill();
  g.fillStyle = '#e8dcc8'; g.beginPath(); g.ellipse(-4, -14, 38, 24, -.2, Math.PI, 0); g.fill(); g.strokeStyle = '#c0392b'; g.lineWidth = 4; g.beginPath(); g.ellipse(-4, -12, 37, 10, -.2, Math.PI + .2, -.2); g.stroke();
  g.strokeStyle = '#3a2014'; g.lineWidth = 2.2; g.lineCap = 'round'; for (const ex of [-12, 10]) { g.beginPath(); g.arc(ex, 4, 6, .3, Math.PI - .3); g.stroke(); }
  g.fillStyle = 'rgba(220,110,100,.45)'; g.beginPath(); g.arc(-18, 14, 7, 0, 7); g.arc(18, 12, 7, 0, 7); g.fill(); g.strokeStyle = '#8a4a3a'; g.lineWidth = 2; g.beginPath(); g.arc(0, 20, 4, .2, Math.PI - .2); g.stroke();
  g.restore();
  // the mother's hand resting on the bundle
  g.save(); g.translate(470, 470); g.rotate(-.5); const hgd = g.createLinearGradient(0, -20, 0, 20); hgd.addColorStop(0, '#e0a47a'); hgd.addColorStop(1, '#a86a46'); g.fillStyle = hgd; g.beginPath(); g.ellipse(0, 0, 34, 18, 0, 0, 7); g.fill(); for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(30 + k * 2, -12 + k * 8, 14, 6, .2, 0, 7); g.fill(); } g.restore();
  // arms around baby
  // camcorder look: soft, warm, chroma bleed
  const o = cv(W, H), og = o.getContext('2d'); og.filter = 'blur(1.6px) saturate(1.3) contrast(.9)'; og.drawImage(c, 0, 0); g.clearRect(0, 0, W, H);
  g.globalCompositeOperation = 'source-over'; g.drawImage(o, 0, 0); g.globalCompositeOperation = 'screen'; g.globalAlpha = .25; g.drawImage(o, 5, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  // scanlines + noise band + tracking
  g.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1);
  const by = (H * .8 + t * 140) % H; g.fillStyle = 'rgba(255,255,255,.12)'; for (let i = 0; i < 300; i++) g.fillRect(rr(0, W), by + rr(-10, 10), rr(4, 40), 1);
  g.drawImage(c, 0, by - 8, W, 16, rr(-12, 12), by - 8, W, 16);
  grain(g, W, H, 30, false);
  g.font = 'bold 34px "VT323", "Courier New", monospace'; g.fillStyle = '#f0f0f0'; g.shadowColor = '#000'; g.shadowBlur = 3; g.fillText('PLAY ►', 40, 60); g.fillText('AGO 14 1999', W - 270, H - 70); g.fillText(`21:07:${String(12 + Math.floor(t)).padStart(2, '0')}`, W - 270, H - 34); g.shadowBlur = 0;
  vignette(g, W, H, .55);
  return c;
}
export function vhsClue() { // cassette + still
  seed = 42; const W = 1000, H = 680, c = cv(W, H), g = c.getContext('2d'); g.fillStyle = '#1b1612'; g.fillRect(0, 0, W, H);
  const f = vhsFrame(0); g.save(); g.translate(40, 30); g.rotate(-.02); g.fillStyle = '#0a0a0a'; g.fillRect(-14, -14, 628, 478); g.drawImage(f, 0, 0, 600, 450); g.restore();
  // cassette
  g.save(); g.translate(560, 420); g.rotate(.06); g.fillStyle = '#121214'; g.fillRect(0, 0, 400, 220); g.fillStyle = '#26262a'; g.fillRect(14, 14, 372, 192);
  g.fillStyle = '#efe9da'; g.fillRect(40, 26, 320, 70); hand(g, 'Para mi wawa — 1999', 54, 72, 38, '#1d2a6a');
  g.fillStyle = '#0a0a0a'; g.fillRect(90, 120, 220, 64); for (const x of [140, 260]) { g.fillStyle = '#3a3a3e'; g.beginPath(); g.arc(x, 152, 26, 0, 7); g.fill(); g.fillStyle = '#0a0a0a'; g.beginPath(); g.arc(x, 152, 10, 0, 7); g.fill(); }
  g.fillStyle = '#5a3a26'; g.fillRect(150, 138, 100, 30); g.restore();
  grain(g, W, H, 10); return c;
}

/* ---------- newspaper ---------- */
const WORDS = 'la de en el que y los del se las por un para con no una su al lo como más pero sus le ya o fue este ha sí porque esta son entre cuando muy sin sobre también me hasta hay donde quien desde todo nos durante todos uno les ni contra otros ese eso ante ellos región paro prefecto dirigentes ciudad gobierno vecinos mercado calles policía diálogo carretera obras mirador jornada comunicado autoridades provincia'.split(' ');
function lorem(g, x, y, w, h, size, lh = 1.3) { g.font = `${size}px ${SERIF}`; let yy = y; while (yy < y + h) { let line = '', tw = 0; while (true) { const word = pk(WORDS); const t = line ? line + ' ' + word : word; if (g.measureText(t).width > w) break; line = t; } g.fillText(line, x, yy); yy += size * lh; } }
function halftone(src, w, h, dot = 4) { const c = cv(w, h), g = c.getContext('2d'); g.fillStyle = '#e9e2d0'; g.fillRect(0, 0, w, h); const t = cv(w, h), tg = t.getContext('2d'); tg.drawImage(src, 0, 0, w, h); const d = tg.getImageData(0, 0, w, h).data; g.fillStyle = '#1a1814'; for (let y = 0; y < h; y += dot) for (let x = (y / dot % 2) * dot / 2; x < w; x += dot) { const i = (y * w + Math.floor(x)) * 4, l = (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 255; const r = (1 - l) * dot * .62; if (r > .2) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } } return c; }
export function periodico() {
  seed = 4; const W = 860, H = 1100, c = cv(W, H), g = c.getContext('2d');
  g.fillStyle = '#e9e2d0'; g.fillRect(0, 0, W, H); stains(g, W, H, 10, '150,120,70', .15);
  g.fillStyle = '#141210'; g.textAlign = 'center'; g.font = `700 78px ${SERIF}`; g.fillText('El Correo Andino', W / 2, 96);
  g.font = `16px ${SERIF}`; g.fillText('DIARIO REGIONAL · AÑO LXXII · N.º 24 813 · SÁBADO 12 DE DICIEMBRE · S/ 1.00', W / 2, 128);
  g.fillRect(40, 140, W - 80, 3); g.fillRect(40, 146, W - 80, 1);
  g.font = `800 54px ${SERIF}`; g.fillText('PERIODISTA REAPARECE', W / 2, 214); g.fillText('TRAS 48 HORAS', W / 2, 270);
  g.font = `italic 22px ${SERIF}`; g.fillText('«Siempre estuve aquí», declaró el conductor de Radio Cordillera', W / 2, 308);
  // photo: man in suit, eyes catching the flash
  const ph = cv(400, 360), pg = ph.getContext('2d'); const bg = pg.createLinearGradient(0, 0, 0, 360); bg.addColorStop(0, '#3a3a3a'); bg.addColorStop(1, '#9a9a9a'); pg.fillStyle = bg; pg.fillRect(0, 0, 400, 360);
  pg.fillStyle = '#ddd'; pg.fillRect(20, 40, 70, 120); // studio mic stand / window
  const man = figure({ skin: '#c99a74', hair: 'short', hairC: '#1a1a1a', top: 'suit', topC: '#2a2a30', bot: 'pants', botC: '#22222a', shirt: '#e8e4da', tie: '#6a1a1a', glasses: 0 }, { view: 'f', rev: 1, t: 3 }, 760);
  pg.drawImage(man, 70, -10);
  const hp = halftone(ph, 400, 360, 4); const hg = hp.getContext('2d'); hg.fillStyle = 'rgba(255,255,255,.95)'; for (const ex of [258, 284]) { hg.beginPath(); hg.arc(ex - 7, 106, 4.5, 0, 7); hg.fill(); }
  g.drawImage(hp, 40, 330); g.textAlign = 'left'; g.font = `italic 15px ${SERIF}`; g.fillText('En la conferencia de ayer, sus ojos devolvieron el flash.', 40, 710);
  g.font = `17px ${SERIF}`; lorem(g, 460, 350, 360, 350, 17);
  g.fillRect(40, 730, W - 80, 2);
  g.font = `700 30px ${SERIF}`; g.fillText('Gobierno regional anuncia obras en el mirador', 40, 774); g.font = `italic 18px ${SERIF}`; g.fillText('Acceso restringido «hasta nuevo aviso». Página 4', 40, 802);
  g.font = `16px ${SERIF}`; for (let col = 0; col < 3; col++) lorem(g, 40 + col * 266, 836, 246, 220, 15);
  g.save(); g.translate(600, 990); g.rotate(-.08); g.strokeStyle = '#a01818'; g.lineWidth = 4; g.beginPath(); g.ellipse(0, 0, 190, 44, 0, 0, 7); g.stroke(); g.restore();
  toneMap(g, W, H, (r, gg, b) => [r * .98, gg * .96, b * .9]); grain(g, W, H, 14);
  return c;
}

/* ---------- police order ---------- */
function signature(g, x, y, s = 1) { g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = '#13235a'; g.lineWidth = 2.4; g.lineJoin = 'round'; g.beginPath(); g.moveTo(0, 10); g.bezierCurveTo(10, -30, 30, 30, 40, -5); g.bezierCurveTo(50, -30, 55, 20, 70, 0); g.bezierCurveTo(85, -20, 90, 15, 110, 5); g.bezierCurveTo(130, -5, 140, 10, 175, -8); g.moveTo(-6, 18); g.quadraticCurveTo(90, 8, 186, 18); g.stroke(); g.restore(); }
function stamp(g, x, y, r, t1, t2, col = 'rgba(120,30,140,.75)') { g.save(); g.translate(x, y); g.rotate(rr(-.3, .3)); g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, r - 9, 0, 7); g.stroke(); g.font = `bold ${r * .19}px ${SERIF}`; g.textAlign = 'center'; for (let i = 0; i < t1.length; i++) { g.save(); g.rotate(-Math.PI * .8 + i * (Math.PI * 1.6 / (t1.length - 1))); g.fillText(t1[i], 0, -r + 18); g.restore(); } g.font = `bold ${r * .22}px ${SERIF}`; g.fillText(t2, 0, 6); g.restore(); }
export function orden() {
  seed = 99; const W = 820, H = 1060, c = cv(W, H), g = c.getContext('2d');
  g.fillStyle = '#efeadd'; g.fillRect(0, 0, W, H); stains(g, W, H, 6, '140,110,60', .12);
  g.fillStyle = '#1a1a1a'; g.textAlign = 'center'; g.font = `700 22px ${SERIF}`; g.fillText('GOBIERNO REGIONAL', W / 2, 80); g.font = `600 18px ${SERIF}`; g.fillText('PREFECTURA REGIONAL — DESPACHO', W / 2, 108); g.fillRect(120, 124, W - 240, 1.5);
  g.textAlign = 'left'; g.font = `20px ${TYPE}`; g.fillText('OFICIO N.º 0447-2026-PREF/D', 90, 180); g.fillText('ASUNTO: Despeje del acceso al mirador', 90, 214);
  const body = ['Por disposición superior, se ordena al personal', 'policial destacado:', '', '1. Despejar el acceso al mirador del cerro.', '2. Nadie sube esta noche.', '3. Proceder con firmeza ante cualquier civil.', '', 'La presente orden tiene carácter reservado y', 'no admite reclamo.'];
  body.forEach((l, i) => g.fillText(l, 90, 290 + i * 34));
  g.fillText('Atentamente,', 90, 640);
  for (let i = 0; i < 3; i++) { signature(g, 110 + i * 220, 760); g.font = `14px ${TYPE}`; g.fillStyle = '#1a1a1a'; g.fillText('El Prefecto Regional', 105 + i * 220, 800); }
  stamp(g, 640, 600, 78, 'PREFECTURA·REGIONAL·', 'DESPACHO'); stamp(g, 300, 900, 60, 'RESERVADO·RESERVADO·', 'R', 'rgba(170,30,30,.65)');
  hand(g, '¿las tres firmas son iguales?', 430, 980, 30, '#7a1a1a', 1.2, 400, -.05);
  // fold lines
  for (const y of [H / 3, H * 2 / 3]) { const fg = g.createLinearGradient(0, y - 6, 0, y + 6); fg.addColorStop(0, 'rgba(0,0,0,0)'); fg.addColorStop(.5, 'rgba(0,0,0,.12)'); fg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = fg; g.fillRect(0, y - 6, W, 12); }
  g.fillStyle = 'rgba(100,20,20,.25)'; for (let i = 0; i < 18; i++) { g.beginPath(); g.arc(rr(500, 760), rr(40, 200), rr(1, 6), 0, 7); g.fill(); } // spatter
  grain(g, W, H, 10); return c;
}

/* ---------- notice board ---------- */
export function tablero() {
  seed = 5; const W = 1000, H = 700, c = cv(W, H), g = c.getContext('2d');
  g.fillStyle = '#5a3a1e'; g.fillRect(0, 0, W, H); g.fillStyle = '#b8935e'; g.fillRect(30, 30, W - 60, H - 60);
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${pk(['90,60,30', '200,170,120', '120,80,40'])},${rr(.2, .5)})`; g.fillRect(rr(30, W - 30), rr(30, H - 30), 2, 2); }
  const paper = (x, y, w, h, rot, col, f) => { g.save(); g.translate(x, y); g.rotate(rot); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 8; g.shadowOffsetY = 3; g.fillStyle = col; g.fillRect(0, 0, w, h); g.shadowColor = 'transparent'; f && f(w, h); g.fillStyle = '#c82a2a'; g.beginPath(); g.arc(w / 2, 12, 7, 0, 7); g.fill(); g.restore(); };
  paper(80, 70, 180, 230, -.05, '#e8d890', (w) => { g.fillStyle = '#333'; g.font = `bold 20px ${SERIF}`; g.fillText('SE ALQUILA', 22, 60); for (let i = 0; i < 7; i++) g.fillRect(20, 80 + i * 16, w - 40, 3); });
  paper(320, 60, 380, 330, .02, '#f3efe4', (w) => { g.fillStyle = '#1a1a1a'; g.font = `bold 22px ${SERIF}`; g.fillText('COMUNICADO', 120, 52); g.font = `16px ${TYPE}`; ['Se suspenden las clases', 'presenciales mientras dure', 'el paro regional.', '', 'La Decanatura.'].forEach((l, i) => g.fillText(l, 40, 100 + i * 28)); hand(g, 'El doctor Salas no es el doctor Salas.\nRevisen su sombra.', 34, 252, 27, '#b01818', 1.05, 320, -.03); });
  paper(760, 90, 170, 200, .08, '#d8e4ec', (w) => { g.fillStyle = '#2a4a6a'; g.font = `bold 18px ${SERIF}`; g.fillText('CLASES DE', 24, 50); g.fillText('QUECHUA', 30, 74); for (let i = 0; i < 6; i++) { g.save(); g.translate(18 + i * 24, 160); g.rotate(-1.57); g.font = `11px ${SERIF}`; g.fillText('987 654 321', 0, 0); g.restore(); } });
  paper(110, 380, 240, 200, .06, '#f0d6d6', () => { g.fillStyle = '#6a1a1a'; g.font = `bold 21px ${SERIF}`; g.fillText('¿LO HAS VISTO?', 30, 50); g.fillStyle = '#888'; g.fillRect(70, 66, 100, 100); g.fillStyle = '#333'; g.font = `13px ${SERIF}`; g.fillText('Desaparecido desde el lunes', 30, 186); });
  paper(420, 440, 300, 180, -.04, '#f3efe4', () => { g.fillStyle = '#1a1a1a'; g.font = `bold 18px ${SERIF}`; g.fillText('ASAMBLEA ESTUDIANTIL', 30, 44); g.font = `15px ${TYPE}`; g.fillText('Viernes 6 p.m. · Auditorio', 30, 80); });
  paper(770, 380, 160, 240, .1, '#e8e2c8', () => { hand(g, 'NO OLVIDAMOS', 20, 60, 28, '#1a1a1a', 1, 140); });
  vignette(g, W, H, .5); grain(g, W, H, 10); return c;
}

/* ---------- posters wall (carteles) ---------- */
export function carteles() {
  seed = 8; const W = 1000, H = 640, c = cv(W, H), g = c.getContext('2d');
  g.fillStyle = '#b8a888'; g.fillRect(0, 0, W, H); for (let i = 0; i < 6000; i++) { g.fillStyle = `rgba(${pk(['60,50,40', '230,220,200'])},${rr(.05, .2)})`; g.fillRect(rr(0, W), rr(0, H), rr(1, 4), rr(1, 4)); }
  const post = (x, y, w, h, rot, bg, f) => { g.save(); g.translate(x, y); g.rotate(rot); g.fillStyle = bg; g.fillRect(0, 0, w, h); f(w, h); g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(0, 0, w, 6); g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 2; g.beginPath(); g.moveTo(w * .7, 0); g.lineTo(w, h * .25); g.stroke(); g.restore(); };
  post(40, 40, 300, 420, -.03, '#e0c23a', (w) => { g.fillStyle = '#111'; g.font = '900 62px Impact, sans-serif'; g.fillText('¡PARO', 20, 100); g.fillText('REGIONAL', 20, 168); g.font = '900 44px Impact, sans-serif'; g.fillText('INDEFINIDO!', 20, 226); g.fillStyle = '#c8322a'; g.fillRect(20, 260, w - 40, 12); g.fillStyle = '#111'; g.font = '22px Impact, sans-serif'; g.fillText('DESDE EL LUNES · TODOS', 20, 320); g.fillText('A LA PLAZA DE ARMAS', 20, 350); });
  post(370, 60, 300, 380, .02, '#f0ece0', (w) => { g.fillStyle = '#c8322a'; g.fillRect(0, 0, w, 90); g.fillStyle = '#fff'; g.font = '900 52px Impact, sans-serif'; g.fillText('PREFECTO:', 24, 66); g.fillStyle = '#111'; g.font = '900 40px Impact, sans-serif'; g.fillText('¿DÓNDE ESTÁN', 20, 150); g.fillText('LOS', 20, 196); g.fillText('DESAPARECIDOS?', 20, 242); for (let i = 0; i < 4; i++) { g.fillStyle = '#777'; g.fillRect(22 + i * 66, 270, 56, 70); } });
  post(700, 30, 260, 300, .05, '#f8f6ee', () => { hand(g, 'El prefecto volvió de Lima hace un mes. Desde entonces no come, no duerme y no se equivoca.', 22, 50, 30, '#1a1a1a', 1.05, 220); hand(g, '¿Quién es?', 60, 270, 44, '#b01818'); });
  post(690, 360, 280, 240, -.06, '#c8322a', () => { g.fillStyle = '#fff'; g.font = '900 90px Impact, sans-serif'; g.fillText('PARO', 30, 130); g.font = '24px Impact, sans-serif'; g.fillText('EL PUEBLO NO OLVIDA', 34, 190); });
  // torn layered scraps
  for (let i = 0; i < 6; i++) { g.save(); g.translate(rr(0, W), rr(H * .65, H)); g.rotate(rr(-.3, .3)); g.fillStyle = pk(['#e8e2d2', '#d8c03a', '#7aa0c8']); g.beginPath(); g.moveTo(0, 0); for (let k = 0; k < 8; k++) g.lineTo(k * 22, rr(-8, 8)); g.lineTo(160, 120); g.lineTo(0, 110); g.fill(); g.restore(); }
  g.fillStyle = 'rgba(20,20,20,.85)'; g.font = '900 70px Impact, sans-serif'; g.save(); g.translate(120, 590); g.rotate(-.05); g.fillText('¡FUERA!', 0, 0); g.restore();
  vignette(g, W, H, .45); grain(g, W, H, 12); return c;
}

/* ---------- portraits ---------- */
export function retratoAbuela(L) { // phone photo taken at her stall: warm bulb light, produce, shallow focus
  seed = 3; const W = 640, H = 760, c = cv(W, H), g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#4a2c16'); bg.addColorStop(1, '#140a06'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.filter = 'blur(7px)'; for (let i = 0; i < 70; i++) { g.fillStyle = pk(['#c83a2a', '#d8a02a', '#3a7a4a', '#7a3a8a', '#e8e2d2', '#c87a2a']); g.globalAlpha = rr(.35, .8); g.beginPath(); g.arc(rr(0, W), rr(H * .35, H * .9), rr(12, 34), 0, 7); g.fill(); }
  for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(255,220,150,.8)'; g.beginPath(); g.arc(rr(0, W), rr(20, 160), rr(10, 24), 0, 7); g.fill(); } g.filter = 'none'; g.globalAlpha = 1;
  const lg = g.createRadialGradient(180, 120, 10, 180, 120, 520); lg.addColorStop(0, 'rgba(255,210,140,.45)'); lg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = lg; g.fillRect(0, 0, W, H);
  const f = portrait('Mama Justina'); g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip(); const s = H * 1.02 / f.height; g.globalCompositeOperation = 'source-over';
  const tmp = cv(f.width, f.height), tg = tmp.getContext('2d'); tg.drawImage(f, 0, 0); g.drawImage(tmp, (W - f.width * s) / 2, H - f.height * s, f.width * s, f.height * s); g.restore();
  const o = cv(W, H); o.getContext('2d').drawImage(c, 0, 0); g.filter = 'blur(.6px) contrast(1.06) saturate(1.1)'; g.drawImage(o, 0, 0); g.filter = 'none';
  toneMap(g, W, H, (r, gg, b) => [Math.min(255, r * 1.04 + 6), gg * .98 + 2, b * .9]);
  vignette(g, W, H, .6); grain(g, W, H, 14);
  g.font = '600 20px sans-serif'; g.fillStyle = 'rgba(255,255,255,.85)'; g.fillText('Mercado central · 19:42', 18, H - 18);
  return c;
}

/* ---------- wall art ---------- */
export function virgen() { // Cusco school: triangular mantle with gold brocade (brocateado), crown, Child, crescent moon, roses, carved gilt frame
  seed = 1650; const W = 420, H = 560, c = cv(W, H), g = c.getContext('2d'), cx = W / 2;
  // carved gilt frame
  const gold = g.createLinearGradient(0, 0, W, H); gold.addColorStop(0, '#f0d070'); gold.addColorStop(.3, '#8a6418'); gold.addColorStop(.55, '#e8c45a'); gold.addColorStop(.8, '#6a4a10'); gold.addColorStop(1, '#d8b04a'); g.fillStyle = gold; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(60,35,5,.55)'; g.lineWidth = 2; for (let k = 0; k < 2; k++) for (let i = 0; i < 46; i++) { const t = i / 46; for (const [x, y] of [[t * W, 13], [t * W, H - 13], [13, t * H], [W - 13, t * H]]) { g.beginPath(); g.arc(x, y, 5 + k * 2, 0, Math.PI * (1 + k * .5)); g.stroke(); } }
  g.fillStyle = '#5a3a0a'; g.fillRect(28, 28, W - 56, H - 56);
  // canvas: dark umber field, warm halo
  const P = 34, iw = W - 2 * P, ih = H - 2 * P; g.fillStyle = '#2a1810'; g.fillRect(P, P, iw, ih);
  const halo = g.createRadialGradient(cx, 150, 8, cx, 150, 210); halo.addColorStop(0, 'rgba(255,214,140,.85)'); halo.addColorStop(.45, 'rgba(200,140,60,.35)'); halo.addColorStop(1, 'rgba(60,30,10,0)'); g.fillStyle = halo; g.fillRect(P, P, iw, ih);
  g.strokeStyle = 'rgba(255,220,150,.35)'; g.lineWidth = 1.2; for (let i = 0; i < 48; i++) { const a = i / 48 * 6.283; g.beginPath(); g.moveTo(cx + Math.cos(a) * 34, 120 + Math.sin(a) * 34); g.lineTo(cx + Math.cos(a) * (90 + (i % 2) * 30), 120 + Math.sin(a) * (90 + (i % 2) * 30)); g.stroke(); }
  // curtains drawn aside
  for (const s of [-1, 1]) { const cg = g.createLinearGradient(cx + s * 180, 0, cx + s * 120, 0); cg.addColorStop(0, '#5a0c14'); cg.addColorStop(1, '#2a0408'); g.fillStyle = cg; g.beginPath(); g.moveTo(cx + s * (iw / 2), P); g.lineTo(cx + s * 110, P); g.quadraticCurveTo(cx + s * 150, 170, cx + s * (iw / 2), 230); g.closePath(); g.fill(); g.strokeStyle = '#d8b04a'; g.lineWidth = 2; g.stroke(); }
  // mantle (triangle with curved sides) + brocade
  const top = 118, bot = H - 92, hw = 132; const mant = () => { g.beginPath(); g.moveTo(cx, top); g.quadraticCurveTo(cx + 60, 220, cx + hw, bot); g.quadraticCurveTo(cx, bot + 14, cx - hw, bot); g.quadraticCurveTo(cx - 60, 220, cx, top); g.closePath(); };
  const mg = g.createLinearGradient(cx - hw, 0, cx + hw, 0); mg.addColorStop(0, '#5a0a1a'); mg.addColorStop(.5, '#a01c30'); mg.addColorStop(1, '#4a0814'); g.fillStyle = mg; mant(); g.fill();
  g.save(); mant(); g.clip(); g.strokeStyle = '#e2bc58'; g.fillStyle = '#e2bc58'; g.lineWidth = 1.3;
  for (let y = top + 30; y < bot; y += 26) for (let x = cx - hw; x < cx + hw; x += 26) { const ox = ((y / 26) % 2) * 13; g.save(); g.translate(x + ox, y); for (let k = 0; k < 4; k++) { g.rotate(Math.PI / 2); g.beginPath(); g.ellipse(0, -5, 2.4, 5, 0, 0, 7); g.stroke(); } g.beginPath(); g.arc(0, 0, 1.6, 0, 7); g.fill(); g.restore(); }
  for (let i = 0; i < 160; i++) { g.globalAlpha = rr(.4, 1); g.beginPath(); g.arc(rr(cx - hw, cx + hw), rr(top, bot), rr(.6, 1.6), 0, 7); g.fill(); } g.globalAlpha = 1;
  g.restore();
  g.strokeStyle = '#f2d98a'; g.lineWidth = 6; mant(); g.stroke(); g.strokeStyle = '#efe8d8'; g.setLineDash([2, 3]); g.lineWidth = 3; mant(); g.stroke(); g.setLineDash([]);
  // central opening: white lace dress
  g.fillStyle = '#efe6d2'; g.beginPath(); g.moveTo(cx, 168); g.lineTo(cx + 26, bot - 4); g.lineTo(cx - 26, bot - 4); g.closePath(); g.fill(); g.strokeStyle = 'rgba(120,100,70,.45)'; g.lineWidth = 1; for (let y = 180; y < bot; y += 9) { g.beginPath(); g.moveTo(cx - (y - 168) * .15, y); g.lineTo(cx + (y - 168) * .15, y); g.stroke(); }
  // hands folded + the Child
  g.fillStyle = '#e2b892'; g.beginPath(); g.ellipse(cx, 214, 11, 8, 0, 0, 7); g.fill();
  // face: oval, downcast eyes, rosy cheeks, veil
  g.fillStyle = '#f2eadc'; g.beginPath(); g.ellipse(cx, 126, 30, 36, 0, 0, 7); g.fill();
  const fg = g.createRadialGradient(cx - 5, 122, 2, cx, 128, 24); fg.addColorStop(0, '#f2d0b0'); fg.addColorStop(1, '#c8946c'); g.fillStyle = fg; g.beginPath(); g.ellipse(cx, 128, 17, 22, 0, 0, 7); g.fill();
  g.fillStyle = 'rgba(210,90,90,.35)'; g.beginPath(); g.arc(cx - 9, 136, 5, 0, 7); g.arc(cx + 9, 136, 5, 0, 7); g.fill();
  g.strokeStyle = '#3a2014'; g.lineWidth = 1.6; for (const s of [-1, 1]) { g.beginPath(); g.arc(cx + s * 7, 124, 4, .2, Math.PI - .2); g.stroke(); g.beginPath(); g.moveTo(cx + s * 3, 117); g.quadraticCurveTo(cx + s * 7, 114, cx + s * 12, 117); g.stroke(); }
  g.beginPath(); g.moveTo(cx, 126); g.lineTo(cx - 2, 135); g.lineTo(cx + 1, 136); g.stroke(); g.fillStyle = '#9a3a34'; g.beginPath(); g.ellipse(cx, 142, 4.5, 2, 0, 0, 7); g.fill();
  // crown with pearls
  g.fillStyle = '#f0d070'; g.beginPath(); g.moveTo(cx - 30, 96); for (let i = 0; i <= 8; i++) g.lineTo(cx - 30 + i * 7.5, i % 2 ? 62 : 84); g.lineTo(cx + 30, 100); g.quadraticCurveTo(cx, 106, cx - 30, 100); g.closePath(); g.fill(); g.strokeStyle = '#7a5410'; g.lineWidth = 1.5; g.stroke();
  for (let i = 0; i <= 8; i += 2) { g.fillStyle = '#fff6e0'; g.beginPath(); g.arc(cx - 30 + i * 7.5 + 3.7, 60, 3, 0, 7); g.fill(); } g.fillStyle = '#c0283a'; g.beginPath(); g.arc(cx, 92, 4, 0, 7); g.fill(); g.fillStyle = '#2a7a5a'; for (const s of [-1, 1]) { g.beginPath(); g.arc(cx + s * 16, 94, 3, 0, 7); g.fill(); }
  // crescent moon at her feet, angel heads, roses
  g.fillStyle = '#e8d8a0'; g.beginPath(); g.arc(cx, bot + 8, 60, .15 * Math.PI, .85 * Math.PI); g.arc(cx, bot - 10, 60, .8 * Math.PI, .2 * Math.PI, true); g.fill();
  for (const s of [-1, 1]) { const ax = cx + s * 150, ay = bot - 20; g.fillStyle = '#e8c09a'; g.beginPath(); g.arc(ax, ay, 12, 0, 7); g.fill(); g.fillStyle = '#c8a050'; g.beginPath(); g.ellipse(ax - s * 14, ay - 4, 14, 6, s * .5, 0, 7); g.ellipse(ax + s * 10, ay - 8, 12, 5, -s * .6, 0, 7); g.fill(); }
  for (let i = 0; i < 26; i++) { const a = -Math.PI / 2 + (i / 25 - .5) * 3.3, x = cx + Math.cos(a) * 172, y = 270 + Math.sin(a) * 236; if (y < P + 10 || y > H - P - 6) continue; g.fillStyle = '#2a4a1a'; g.beginPath(); g.ellipse(x + 6, y + 4, 6, 3, a, 0, 7); g.fill(); g.fillStyle = pk(['#b8283a', '#e8dcc0', '#d8a84a']); g.beginPath(); g.arc(x, y, 5.5, 0, 7); g.fill(); g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = .8; g.beginPath(); g.arc(x, y, 2.6, 0, 5); g.stroke(); }
  // old varnish + craquelure + candle soot
  toneMap(g, W, H, (r, gg, b) => [r * .92 + 6, gg * .84 + 3, b * .66]);
  g.strokeStyle = 'rgba(20,10,4,.28)'; g.lineWidth = .7; for (let i = 0; i < 260; i++) { let x = rr(P, W - P), y = rr(P, H - P); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 3; k++) { x += rr(-12, 12); y += rr(-12, 12); g.lineTo(x, y); } g.stroke(); }
  const soot = g.createLinearGradient(0, P, 0, P + 120); soot.addColorStop(0, 'rgba(10,6,2,.45)'); soot.addColorStop(1, 'rgba(10,6,2,0)'); g.fillStyle = soot; g.fillRect(P, P, iw, 120);
  grain(g, W, H, 14); vignette(g, W, H, .45); return c;
}
export function calendario() {
  seed = 12; const W = 300, H = 440, c = cv(W, H), g = c.getContext('2d'); g.fillStyle = '#f2eee2'; g.fillRect(0, 0, W, H);
  const sky = g.createLinearGradient(0, 0, 0, 200); sky.addColorStop(0, '#5a8ac8'); sky.addColorStop(1, '#c8d8e8'); g.fillStyle = sky; g.fillRect(10, 10, W - 20, 200); ridge(g, W, 150, 80, .03, '#eef2f8', 2); ridge(g, W, 190, 50, .05, '#4a6a3a', 5);
  g.fillStyle = '#c83a2a'; g.fillRect(10, 210, W - 20, 40); g.fillStyle = '#fff'; g.font = `bold 22px ${SERIF}`; g.fillText('BODEGA DON LUCHO', 30, 238);
  g.fillStyle = '#222'; g.font = `bold 20px ${SERIF}`; g.fillText('DICIEMBRE', 90, 278); g.font = `14px ${SERIF}`; for (let d = 1; d <= 31; d++) { const k = d + 1, x = 24 + (k % 7) * 38, y = 306 + Math.floor(k / 7) * 26; g.fillStyle = k % 7 === 0 ? '#c82a2a' : '#222'; g.fillText(String(d), x, y); }
  g.strokeStyle = '#c82a2a'; g.lineWidth = 2; g.beginPath(); g.arc(24 + (10 % 7) * 38 + 8, 306 + Math.floor(10 / 7) * 26 - 5, 13, 0, 7); g.stroke();
  grain(g, W, H, 8); return c;
}
export function tapiz() {
  seed = 21; const W = 512, H = 256, c = cv(W, H), g = c.getContext('2d'); const cols = ['#b8322a', '#e8b030', '#1f6f5f', '#efe6cf', '#2a3a7a', '#7a2a5a'];
  for (let y = 0; y < H; y += 16) { const band = Math.floor(y / 16) % 6; g.fillStyle = cols[band]; g.fillRect(0, y, W, 16); if (band % 2) for (let x = 0; x < W; x += 32) { g.fillStyle = cols[(band + 2) % 6]; g.beginPath(); g.moveTo(x, y + 8); g.lineTo(x + 8, y); g.lineTo(x + 16, y + 8); g.lineTo(x + 8, y + 16); g.fill(); } }
  for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(0,0,0,${rr(0, .15)})`; g.fillRect(rr(0, W), rr(0, H), 1, 3); } return c;
}
export function pizarra() { // professor's blackboard
  seed = 31; const W = 1024, H = 512, c = cv(W, H), g = c.getContext('2d'); g.fillStyle = '#1e2a22'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(220,230,220,${rr(.02, .06)})`; g.beginPath(); g.ellipse(rr(0, W), rr(0, H), rr(40, 200), rr(10, 40), rr(0, 3), 0, 7); g.fill(); }
  const ch = (t, x, y, s, rot = 0) => hand(g, t, x, y, s, 'rgba(235,240,230,.88)', 1.15, 9999, rot);
  ch('wawa = niño   sunqu = corazón   illa = luz / amuleto', 40, 70, 34);
  ch('thäl-kuri ?   vhe\'enna ?   kesh\'tal ?   vhaal nüra ?', 40, 140, 34);
  ch('¿sustrato NO aglutinante?', 40, 210, 38, -.02);
  g.strokeStyle = 'rgba(235,240,230,.8)'; g.lineWidth = 3; g.beginPath(); g.moveTo(520, 196); g.lineTo(640, 250); g.stroke();
  ch('lengua anterior al quechua', 600, 290, 34);
  ch('1899 → 1957 → ¿hoy?', 60, 330, 40);
  // glyph copies
  g.lineWidth = 4; for (let i = 0; i < 6; i++) { const x = 120 + i * 70, y = 430; g.beginPath(); if (i % 3 === 0) { g.arc(x, y, 18, 0, 7); g.moveTo(x - 24, y + 30); g.lineTo(x + 24, y + 30); } else if (i % 3 === 1) { g.moveTo(x - 20, y + 20); g.lineTo(x, y - 20); g.lineTo(x + 20, y + 20); } else { g.rect(x - 16, y - 16, 32, 32); g.moveTo(x - 26, y); g.lineTo(x + 26, y); } g.stroke(); }
  ch('«muestra lo que no es»', 640, 440, 36, .02);
  g.fillStyle = '#3a2a1a'; g.fillRect(0, H - 14, W, 14); return c;
}
export function crateTex() { // stacked beer crates side
  const W = 256, H = 256, c = cv(W, H), g = c.getContext('2d');
  for (let r = 0; r < 2; r++) { const col = r ? '#d8a020' : '#b8282a'; g.fillStyle = col; g.fillRect(0, r * 128, W, 128); g.fillStyle = 'rgba(0,0,0,.35)'; for (let i = 0; i < 5; i++) g.fillRect(14 + i * 48, r * 128 + 30, 30, 60); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, r * 128, W, 8); g.fillStyle = '#fff'; g.font = 'bold 22px sans-serif'; g.fillText(r ? 'CUSQUEÑITA' : 'CERVEZA', 50, r * 128 + 116); g.fillStyle = '#4a3010'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(24 + i * 42, r * 128 + 18, 9, 0, 7); g.fill(); } }
  return c;
}
export function vallaTex() { // police barrier with bars (alpha)
  const W = 256, H = 128, c = cv(W, H), g = c.getContext('2d'); g.clearRect(0, 0, W, H); g.fillStyle = '#9aa0a8'; g.fillRect(0, 6, W, 10); g.fillRect(0, 100, W, 10); g.fillRect(4, 0, 10, H); g.fillRect(W - 14, 0, 10, H);
  for (let x = 24; x < W - 20; x += 14) g.fillRect(x, 16, 4, 84); g.fillStyle = '#e8e0c0'; g.fillRect(60, 40, 136, 34); g.fillStyle = '#1a3a7a'; g.font = 'bold 22px sans-serif'; g.fillText('POLICÍA', 82, 66); return c;
}
export function tapeTex() { const c = cv(256, 32), g = c.getContext('2d'); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#111' : '#f0d020'; g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32 + 32, 0); g.lineTo(i * 32 + 16, 32); g.lineTo(i * 32 - 16, 32); g.fill(); } g.fillStyle = '#111'; g.font = 'bold 16px sans-serif'; return c; }
