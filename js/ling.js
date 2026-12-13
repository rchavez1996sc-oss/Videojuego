// Linguistic mystery: is the lullaby Quechua? Solved in three stages, each one with progressive hints (Killa first, then professor Aranda).
// Stage I  — sort the words: Quechua / not Quechua / doubtful (phonology of Southern Quechua).
// Stage II — compare the song's features with known languages (Aranda's notes): does any language fit?
// Stage III — read the cave petroglyphs: match glyphs to words, then translate the last line.
const WORDS = [['wawallay', 'q'], ['thäl-kuri', 'n'], ['sunqu', 'q'], ['illa', 'q'], ["vhe'enna", 'n'], ['oraq-ni', 'd'], ['tukuy', 'q'], ['inti', 'q'], ['mana', 'q'], ['rikunan', 'q'], ["kesh'tal", 'n'], ['yruun', 'n'], ['vhaal', 'n'], ['nüra', 'n']];
const H1 = [
  'Killa: «Mi abuela me hacía repetir esto: wawa = bebé · -llay = cariñito · sunqu = corazón · illa = luz, amuleto · tukuy = todo · inti = sol · mana = no · rikuy = ver (rikunan = lo que ha de ver).»',
  'Killa: «En el quechua de acá solo hay tres vocales: a, i, u. La e y la o aparecen únicamente pegadas a una q, como en qori u oraq. Si ves una e o una o lejos de una q… sospecha.»',
  'Killa: «Tampoco hay b, d, f, g ni v en palabras propias, ni letras con diéresis (ä, ü). Y fíjate en las que no sabes si entran: una puede tener la o junto a la q y aun así sonar rara.»'];
const FEAT = [['e', 'Vocales e / o lejos de una q', 1], ['u', 'Vocales con diéresis (ä, ü)', 1], ['v', 'Sonido «v»', 1], ['p', 'Un mismo comienzo vh- que se repite delante de raíces distintas (un prefijo)', 1], ['s', 'Sufijos quechuas como -kuna, -manta, -pi', 0], ['a', 'Artículos como «el», «la»', 0]];
const LANGS = [['quechua', 'Quechua', 'Vocales a, i, u · solo sufijos, nunca prefijos · sin «v» · sin diéresis'], ['aimara', 'Aimara', 'Vocales a, i, u · solo sufijos · sin «v» · sin diéresis · vecina y pariente cultural del quechua'],
  ['mochica', 'Mochica', 'Costa norte, extinta en el siglo XX · tenía una sexta vocal extraña que los curas escribían «æ» · gramática de sufijos · sin «v»'], ['espanol', 'Español', 'Cinco vocales · tiene «v» · prefijos como re-, des- · sin diéresis en esas vocales · sin sonidos «th» ni «sh\'»'], ['ninguna', 'Ninguna lengua conocida', 'Si ninguna fila cumple todos los rasgos de la canción.']];
const H2 = [
  'Aranda: «Primero los rasgos. Mira solo las palabras que en la etapa anterior descartaste como quechua y anota lo que tienen… y lo que no.»',
  'Aranda: «Una lengua candidata debe explicar TODOS los rasgos, no uno solo. Una vocal rara no basta para declarar parentesco.»',
  'Aranda: «El mochica explicaría una vocal rara, sí. Pero ninguna lengua andina que conozcamos pone prefijos de ese modo. Ninguna.»'];
const GLY = [['espiral', 'n_ra'], ['triangulo', 'vh__l'], ['picos', "ke__'tal"]];
const H3 = [
  'Aranda: «Alguien escribió debajo de cada dibujo, con letras latinas, lo que se leía. Está borrado, pero quedan letras sueltas. Compáralas con la canción.»',
  'Aranda: «Junto al triángulo con dos rayas alguien raspó UMBRAL. Ese dibujo es una puerta. Y la espiral se abre hacia afuera…»',
  'Aranda: «Mama Justina dijo que así se cantaba "para llamar a algo". Lo último que canta una madre es lo que más quiere que pase.»'];
const LS = { st: [0, 0, 0], h: [0, 0, 0], tries: [0, 0, 0], a1: {}, f: {}, lang: null, g: {}, m: null, tr: null };
export const lingDone = i => LS.st[i] === 2;
export function lingAvail(c, step) { return [!!c.vhs && step >= 3, LS.st[0] === 2 && step >= 4, LS.st[1] === 2 && !!c._cave]; }

function glyphArt(sel) {
  const c = document.createElement('canvas'); c.width = 560; c.height = 230; const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, 230); bg.addColorStop(0, '#3b3a35'); bg.addColorStop(1, '#24231f'); g.fillStyle = bg; g.fillRect(0, 0, 560, 230);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '255,255,255' : '0,0,0'},${Math.random() * .08})`; g.fillRect(Math.random() * 560, Math.random() * 230, 2 + Math.random() * 3, 1 + Math.random() * 2); }
  g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1.5; for (let i = 0; i < 7; i++) { g.beginPath(); let x = Math.random() * 560, y = Math.random() * 230; g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (Math.random() - .5) * 90; y += (Math.random() - .3) * 40; g.lineTo(x, y); } g.stroke(); }
  const glow = (f) => { g.save(); g.shadowColor = 'rgba(70,240,210,.75)'; g.shadowBlur = 12; g.strokeStyle = '#8ff2df'; g.lineWidth = 5; g.lineCap = 'round'; f(); g.restore(); };
  glow(() => { g.beginPath(); for (let a = 0; a < 15; a += .1) { const r = 3 + a * 3.4, x = 95 + Math.cos(a) * r, y = 92 + Math.sin(a) * r; a ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); });
  glow(() => { g.beginPath(); g.moveTo(230, 140); g.lineTo(280, 40); g.lineTo(330, 140); g.closePath(); g.stroke(); g.beginPath(); g.moveTo(268, 140); g.lineTo(268, 92); g.moveTo(292, 140); g.lineTo(292, 92); g.stroke(); });
  glow(() => { g.beginPath(); g.moveTo(400, 140); for (let i = 0; i < 4; i++) { g.lineTo(420 + i * 32, 70 + (i % 2) * 22); g.lineTo(436 + i * 32, 140); } g.stroke(); });
  g.font = 'italic 22px Georgia, serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(232,222,196,.75)';
  GLY.forEach(([id, frag], i) => { const x = [95, 280, 470][i]; g.fillText(sel && sel[id] ? sel[id] : frag, x, 186); });
  g.save(); g.translate(330, 60); g.rotate(-.18); g.font = 'bold 18px monospace'; g.fillStyle = 'rgba(210,200,180,.55)'; g.fillText('UMBRAL', 0, 0); g.restore();
  g.font = '13px sans-serif'; g.fillStyle = 'rgba(255,255,255,.45)'; g.textAlign = 'left'; g.fillText('Calco de los petroglifos · cueva de la laguna', 12, 220);
  return c;
}

export function openLing(api) {
  const { clues, step, toast, sfx, close, song } = api, av = lingAvail(clues, step);
  let root = document.getElementById('ling');
  if (!root) { root = document.createElement('div'); root.id = 'ling'; root.className = 'ov'; document.body.appendChild(root); }
  root.classList.remove('hide');
  let tab = av[2] ? 2 : av[1] ? 1 : 0; if (LS.st[tab] === 2 && av[tab + 1]) tab++;
  const el = (t, cls, txt) => { const e = document.createElement(t); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const render = () => {
    root.innerHTML = ''; const pap = el('div', 'paper lingp'); root.appendChild(pap);
    pap.appendChild(el('h3', null, 'Análisis de la canción'));
    const tabs = el('div', 'ltabs'); ['I · ¿Es quechua?', 'II · ¿Qué lengua es?', 'III · ¿Qué dice?'].forEach((n, i) => { const b = el('button', 'g' + (i === tab ? ' on' : '') + (LS.st[i] === 2 ? ' done' : ''), (LS.st[i] === 2 ? '✓ ' : av[i] ? '' : '🔒 ') + n); b.disabled = !av[i]; b.onclick = () => { tab = i; render(); }; tabs.appendChild(b); }); pap.appendChild(tabs);
    const body = el('div', 'lbody'); pap.appendChild(body);
    const lyr = el('div', 'llyr'); lyr.innerHTML = '<b>Transcripción de la cinta</b><br><i>Wawallay, wawallay, thäl-kuri sunqu<br>illa vhe\'enna, oraq-ni tukuy<br>inti mana rikunan, kesh\'tal yruun<br>wawallay… vhaal nüra, vhaal nüra</i>';
    const play = el('button', 'g small', '▶ Escuchar la cinta'); play.onclick = () => song && song(); lyr.appendChild(document.createElement('br')); lyr.appendChild(play);
    body.appendChild(lyr);
    const hints = (H, i, who) => { const box = el('div', 'lhint'); for (let k = 0; k < LS.h[i]; k++) box.appendChild(el('p', null, H[k])); if (LS.h[i] < H.length && LS.st[i] !== 2) { const b = el('button', 'g small', LS.h[i] ? 'Otra pista de ' + who : 'Pedir una pista a ' + who); b.onclick = () => { LS.h[i]++; sfx('blip'); render(); }; box.appendChild(b); } return box; };
    const result = el('p', 'lres');
    const fail = (i, n, tot) => { LS.tries[i]++; sfx('click'); result.textContent = `Tienes ${n} de ${tot} bien. Revisa con calma.` + (LS.tries[i] >= 2 && LS.h[i] < 3 ? ' (Te dejé otra pista abajo.)' : ''); if (LS.tries[i] >= 2 && LS.h[i] < 3) { LS.h[i]++; setTimeout(render, 1400); } };
    const win = (i, msg, next) => { LS.st[i] = 2; sfx('clue'); toast(msg, 1); if (next) toast(next); render(); };
    if (tab === 0) {
      body.appendChild(el('p', 'lq', 'Killa jura que es quechua solo a medias. Clasifica cada palabra de la canción. Si una palabra podría serlo pero algo no te cuadra, márcala como dudosa.'));
      const grid = el('div', 'lgrid');
      for (const [w] of WORDS) { const row = el('div', 'lrow'); row.appendChild(el('span', 'lw', w)); for (const [v, n] of [['q', 'Quechua'], ['n', 'No es quechua'], ['d', 'Dudosa']]) { const b = el('button', 'g opt' + (LS.a1[w] === v ? ' on' : ''), n); b.disabled = LS.st[0] === 2; b.onclick = () => { LS.a1[w] = v; sfx('blip'); render(); }; row.appendChild(b); } grid.appendChild(row); }
      body.appendChild(grid);
      if (LS.st[0] === 2) body.appendChild(el('p', 'lwin', 'Resuelto. Siete palabras son quechua (wawa, sunqu, illa, tukuy, inti, mana, rikuy): justo las más fáciles de imitar. Seis no pueden serlo: tienen e, v, ä, ü o grupos como «yr-». Y «oraq-ni» engaña: la o junto a la q es legal en quechua, pero ese «-ni» pegado con guion no se comporta como ningún sufijo. Conclusión: el quechua es solo la capa de encima.'));
      else { const chk = el('button', null, 'Comprobar'); chk.onclick = () => { const n = WORDS.filter(([w, v]) => LS.a1[w] === v).length; if (n === WORDS.length) win(0, 'Etapa I resuelta: no es quechua (o no del todo).', 'Lleva tus notas al profesor Aranda para la etapa II.'); else fail(0, n, WORDS.length); }; body.appendChild(chk); body.appendChild(result); }
      body.appendChild(hints(H1, 0, 'Killa'));
    } else if (tab === 1) {
      body.appendChild(el('p', 'lq', 'Apuntes del profesor Aranda. Paso 1: marca qué rasgos tienen las palabras de la canción que NO son quechua. Paso 2: decide qué lengua los explica todos.'));
      const fl = el('div', 'lfeat'); for (const [id, txt] of FEAT) { const lab = el('label'); const cb = el('input'); cb.type = 'checkbox'; cb.checked = !!LS.f[id]; cb.disabled = LS.st[1] === 2; cb.onchange = () => { LS.f[id] = cb.checked; sfx('blip'); }; lab.appendChild(cb); lab.appendChild(document.createTextNode(' ' + txt)); fl.appendChild(lab); } body.appendChild(fl);
      const tb = el('div', 'llang'); for (const [id, n, d] of LANGS) { const b = el('button', 'g lopt' + (LS.lang === id ? ' on' : '')); b.disabled = LS.st[1] === 2; b.innerHTML = `<b>${n}</b><span>${d}</span>`; b.onclick = () => { LS.lang = id; sfx('blip'); render(); }; tb.appendChild(b); } body.appendChild(tb);
      if (LS.st[1] === 2) body.appendChild(el('p', 'lwin', 'Resuelto. Ninguna lengua documentada encaja: vocales que el quechua no tiene, una «v», diéresis y, sobre todo, un prefijo vh- que ninguna lengua andina usaría. Aranda, en voz baja: «No es un dialecto. Es otra lengua, y el quechua se le pegó encima como musgo a una piedra. Una lengua que alguien aprendió antes que nosotros.»'));
      else { const chk = el('button', null, 'Comprobar'); chk.onclick = () => { const nf = FEAT.filter(([id, , v]) => !!LS.f[id] === !!v).length, ok = LS.lang === 'ninguna'; if (nf === FEAT.length && ok) win(1, 'Etapa II resuelta: ninguna lengua conocida.', 'Aranda: «Si hay petroglifos con esas palabras, quiero verlos.» La cueva de la laguna…'); else { fail(1, nf + (ok ? 1 : 0), FEAT.length + 1); } }; body.appendChild(chk); body.appendChild(result); }
      body.appendChild(hints(H2, 1, 'Aranda'));
    } else {
      body.appendChild(el('p', 'lq', 'En la cueva de la laguna calcaste tres glifos. Debajo de cada uno, alguien escribió lo que se leía, pero el tiempo borró letras. Asigna una palabra de la canción a cada glifo y traduce el último verso.'));
      const art = glyphArt(LS.st[2] === 2 ? { espiral: 'nüra', triangulo: 'vhaal', picos: "kesh'tal" } : null); art.className = 'lart'; body.appendChild(art);
      const opts = ['nüra', 'vhaal', "kesh'tal", 'yruun', "vhe'enna"];
      const gr = el('div', 'lgrid'); for (const [id, frag] of GLY) { const row = el('div', 'lrow'); row.appendChild(el('span', 'lw', { espiral: 'Espiral', triangulo: 'Triángulo con dos rayas', picos: 'Fila de picos' }[id] + ' (' + frag + ')')); const s = el('select'); s.disabled = LS.st[2] === 2; s.appendChild(el('option', null, '—')); for (const o of opts) { const op = el('option', null, o); if (LS.g[id] === o) op.selected = true; s.appendChild(op); } s.onchange = () => { LS.g[id] = s.value; sfx('blip'); }; row.appendChild(s); gr.appendChild(row); } body.appendChild(gr);
      const q2 = el('div', 'lfeat'); q2.appendChild(el('b', null, '¿Qué significa «vhaal»?')); for (const o of ['casa', 'umbral, puerta', 'montaña', 'madre']) { const b = el('button', 'g opt' + (LS.m === o ? ' on' : ''), o); b.disabled = LS.st[2] === 2; b.onclick = () => { LS.m = o; sfx('blip'); render(); }; q2.appendChild(b); } body.appendChild(q2);
      const q3 = el('div', 'lfeat'); q3.appendChild(el('b', null, 'Traduce el último verso: «vhaal nüra, vhaal nüra»')); for (const o of ['duerme, niño, duerme', 'ábrete, umbral; ábrete, umbral', 'ciérrate, puerta', 'ven, madre, ven']) { const b = el('button', 'g opt' + (LS.tr === o ? ' on' : ''), o); b.disabled = LS.st[2] === 2; b.onclick = () => { LS.tr = o; sfx('blip'); render(); }; q3.appendChild(b); } body.appendChild(q3);
      if (LS.st[2] === 2) body.appendChild(el('p', 'lwin', 'Resuelto. La canción de cuna que tu madre te cantaba de niño termina diciendo: «Ábrete, umbral. Ábrete, umbral.» Aranda tarda en hablar: «Mama Justina dijo que también servía para cerrarlo. Ninguna puerta se abre con una sola palabra, muchacho. Hay que encontrar la otra mitad.»'));
      else { const chk = el('button', null, 'Comprobar'); chk.onclick = () => { const ans = { espiral: 'nüra', triangulo: 'vhaal', picos: "kesh'tal" }; const n = GLY.filter(([id]) => LS.g[id] === ans[id]).length + (LS.m === 'umbral, puerta') + (LS.tr === 'ábrete, umbral; ábrete, umbral'); if (n === 5) win(2, 'Etapa III resuelta: «vhaal nüra» = «ábrete, umbral».'); else fail(2, n, 5); }; body.appendChild(chk); body.appendChild(result); }
      body.appendChild(hints(H3, 2, 'Aranda'));
    }
    const row = el('div', 'btnrow'); row.style.justifyContent = 'flex-end'; const cb = el('button', null, 'Cerrar (K)'); cb.onclick = () => close(); row.appendChild(cb); pap.appendChild(row);
  };
  render();
}
export function closeLing() { const r = document.getElementById('ling'); if (r) r.classList.add('hide'); }
