// «Para mi wawa» — the lullaby, sung. A small formant singer (source + three vowel resonances + consonant noise)
// a cappella, recorded "on a VHS" (wow, hiss, low-pass, room).
// The words stay exactly as in the clue (the linguistic puzzle depends on them).

export const LYR = ['Wawallay, wawallay, thäl-kuri sunqu', 'illa vhe\'enna, oraq-ni tukuy', 'inti mana rikunan, kesh\'tal yruun', 'wawallay… vhaal nüra, vhaal nüra'];

const U = .34; // one eighth, lullaby tempo
const N = n => { const m = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 }, q = n.match(/^([A-G]#?)(\d)$/); return 440 * Math.pow(2, ((+q[2] + 1) * 12 + m[q[1]] - 69) / 12); };
// [syllable, note, eighths]; '' syllable = rest
const L1 = [['wa', 'E5', 1], ['wal', 'E5', 1], ['lay', 'G5', 2], ['wa', 'E5', 1], ['wal', 'D5', 1], ['lay', 'C5', 2], ['thäl', 'D5', 1], ['ku', 'E5', 1], ['ri', 'D5', 1], ['sun', 'C5', 1.5], ['qu', 'A4', 3.5]];
const L2 = [['il', 'C5', 1], ['la', 'D5', 1], ['vhe', 'E5', 1], ['en', 'G5', 1], ['na', 'E5', 2], ['o', 'D5', 1], ['raq', 'C5', 1], ['ni', 'D5', 2], ['tu', 'E5', 1], ['kuy', 'A4', 4]];
const L3 = [['in', 'A5', 1], ['ti', 'G5', 1], ['ma', 'E5', 1], ['na', 'G5', 1], ['ri', 'A5', 1], ['ku', 'G5', 1], ['nan', 'E5', 2], ['kesh', 'D5', 1], ['tal', 'E5', 1], ['y', 'C5', 1], ['ruun', 'D5', 4]];
const L4 = [['wa', 'E5', 1], ['wal', 'D5', 1], ['lay', 'C5', 3], ['vhaal', 'A4', 2], ['nü', 'C5', 1], ['ra', 'D5', 2], ['vhaal', 'C5', 2], ['nü', 'B4', 1], ['ra', 'A4', 5]];
const HUM = ln => ln.map(([s, n, d]) => ['m' + (s.match(/[aeiouäü]/) || ['u'])[0], n, d]);
// song form: intro (quena), verse, interlude, verse (hummed first line), last line twice, ritardando
const FORM = [
  { v: HUM(L1), line: -1, soft: 1 },
  { v: L1, line: 0 }, { v: L2, line: 1 }, { v: L3, line: 2 }, { v: L4, line: 3 },
  { v: HUM(L3), line: -1, soft: 1 },
  { v: HUM(L1), line: 0, soft: 1 }, { v: L2, line: 1 }, { v: L4, line: 3 }, { v: L4, line: 3, soft: 1, slow: 1.18 },
];

// soprano vowel formants [F1,F2,F3] and gains; ä/ü are the "foreign" vowels
const VOW = { a: [[800, 1150, 2900], [1, .5, .25]], e: [[400, 1900, 2800], [1, .45, .25]], i: [[300, 2200, 3000], [1, .3, .25]], o: [[480, 850, 2800], [1, .4, .15]], u: [[330, 720, 2700], [1, .25, .1]],
  'ä': [[690, 1650, 2700], [1, .5, .25]], 'ü': [[320, 1650, 2500], [1, .35, .2]], m: [[260, 1100, 2600], [1, .08, .03]] };
function parse(s) {
  const m = s.match(/^([^aeiouäü]*)([aeiouäü]+)(.*)$/) || ['', '', 'u', s];
  let v = m[2][0]; if (m[1] === 'm' && s.length <= 2 && false) v = 'm';
  return { on: m[1], v, coda: m[3] };
}

let out = null, live = [], timeline = [];
export function songLine(t) { let li = -1; for (const e of timeline) if (t >= e.t) li = e.line; return li; }
export function stopSong(AC) { if (out && AC) { out.gain.setTargetAtTime(0, AC.currentTime, .08); const o = out; setTimeout(() => { try { o.disconnect(); } catch (e) { } }, 900); out = null; } for (const s of live) try { s.stop(); } catch (e) { } live = []; }

export function playSong(AC, MG, NB) {
  // timeline (also used without audio so the lyrics still advance)
  let t = .6; timeline = [];
  for (const sec of FORM) { const ln = sec.v || sec.inst, k = sec.slow || 1; timeline.push({ t, line: sec.line }); t += ln.reduce((a, x) => a + x[2], 0) * U * k + U * 2 * k; }
  const total = t + 1.2;
  if (!AC) return total;
  stopSong(AC);
  const t0 = AC.currentTime + .1, S = (x) => { live.push(x); return x; };
  out = AC.createGain(); out.gain.value = .0001; out.gain.exponentialRampToValueAtTime(.55, t0 + .4);
  // VHS chain: wow (shared detune LFO), low-pass, gentle room
  const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200; lp.Q.value = .4;
  const hp = AC.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 110;
  const dry = AC.createGain(); dry.gain.value = .8; const wet = AC.createGain(); wet.gain.value = .38;
  const conv = AC.createConvolver(); { const n = AC.sampleRate * 2.4, b = AC.createBuffer(2, n, AC.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2) * (i < 200 ? i / 200 : 1); } conv.buffer = b; }
  out.connect(hp).connect(lp); lp.connect(dry).connect(MG); lp.connect(conv).connect(wet).connect(MG);
  const wow = S(AC.createOscillator()); wow.frequency.value = .55; const wowG = AC.createGain(); wowG.gain.value = 7; wow.connect(wowG); wow.start(t0);
  const flut = S(AC.createOscillator()); flut.frequency.value = 7.5; const flG = AC.createGain(); flG.gain.value = 2.5; flut.connect(flG); flut.start(t0);
  const hiss = S(AC.createBufferSource()); hiss.buffer = NB; hiss.loop = true; const hf = AC.createBiquadFilter(); hf.type = 'highpass'; hf.frequency.value = 3500; const hg = AC.createGain(); hg.gain.value = .018; hiss.connect(hf).connect(hg).connect(out); hiss.start(t0);

  // ---------- singer ----------
  const src = S(AC.createOscillator()); src.type = 'sawtooth'; const src2 = S(AC.createOscillator()); src2.type = 'sawtooth'; src2.detune.value = 6;
  const vib = S(AC.createOscillator()); vib.frequency.value = 5.4; const vibG = AC.createGain(); vibG.gain.value = 0; vib.connect(vibG);
  for (const o of [src, src2]) { vibG.connect(o.detune); wowG.connect(o.detune); flG.connect(o.detune); }
  const vAmp = AC.createGain(); vAmp.gain.value = 0; const srcMix = AC.createGain(); srcMix.gain.value = .5;
  src.connect(srcMix); src2.connect(srcMix);
  const breath = S(AC.createBufferSource()); breath.buffer = NB; breath.loop = true; const brG = AC.createGain(); brG.gain.value = .22; breath.connect(brG);
  const glot = AC.createBiquadFilter(); glot.type = 'lowpass'; glot.frequency.value = 3200; srcMix.connect(glot); brG.connect(glot);
  glot.connect(vAmp);
  const F = [0, 1, 2].map(i => { const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = [6, 9, 12][i]; const g = AC.createGain(); vAmp.connect(f).connect(g); g.connect(out); return { f, g }; });
  const body = AC.createBiquadFilter(); body.type = 'lowpass'; body.frequency.value = 900; const bodyG = AC.createGain(); bodyG.gain.value = .25; vAmp.connect(body).connect(bodyG).connect(out);
  src.start(t0); src2.start(t0); vib.start(t0); breath.start(t0);
  const setV = (v, at, tc = .035) => { const [fr, gn] = VOW[v] || VOW.a; F.forEach((x, i) => { x.f.frequency.setTargetAtTime(fr[i], at, tc); x.g.gain.setTargetAtTime(gn[i] * 2.4, at, tc); }); };
  const cons = (c, at, soft) => { // consonant noise / gestures
    const k = soft ? .5 : 1, burst = (dur, f, q, v, ty = 'bandpass') => { const s = AC.createBufferSource(); s.buffer = NB; const bf = AC.createBiquadFilter(); bf.type = ty; bf.frequency.value = f; bf.Q.value = q; const g = AC.createGain(); g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(v * k, at + .012); g.gain.exponentialRampToValueAtTime(.0001, at + dur); s.connect(bf).connect(g).connect(out); s.start(at, Math.random()); s.stop(at + dur + .05); };
    for (const ch of c.replace('sh', 'S').replace('th', 'T').replace("'", '')) {
      if (ch === 's') burst(.11, 6200, 2, .12); else if (ch === 'S') burst(.12, 3400, 2, .12); else if (ch === 'T') burst(.07, 5000, 1, .06);
      else if (ch === 'k' || ch === 'q') burst(.045, ch === 'q' ? 1500 : 2400, 3, .16); else if (ch === 't') burst(.03, 4200, 2, .12);
      else if (ch === 'h' || ch === 'j') burst(.08, 1600, .7, .07); else if (ch === 'v') burst(.07, 3800, 1, .05);
    }
  };
  // ---------- schedule ----------
  let tt = t0 + .6, f0 = null;
  for (const sec of FORM) {
    const ln = sec.v || sec.inst, k = sec.slow || 1, u = U * k;
    // voice
    let a = tt; const lvl = sec.soft ? .55 : .9;
    for (let i = 0; i < ln.length; i++) {
      const [syl, n, d] = ln[i], p = parse(syl), dur = d * u, f = N(n);
      const on = p.on.replace("'", ''), hum = syl[0] === 'm' && sec.soft;
      // pitch: small scoop into the note, portamento from the previous one
      for (const o of [src, src2]) { if (f0 == null) o.frequency.setValueAtTime(f, a); else { o.frequency.setTargetAtTime(f * .985, a, .02); o.frequency.setTargetAtTime(f, a + .05, .03); } }
      f0 = f;
      // consonant onset: dip the voice, add noise
      const voiced = /^[mnlwyrv]*$/.test(on);
      if (on) { vAmp.gain.setTargetAtTime(voiced ? lvl * .35 : .0001, a, .012); cons(on, a, sec.soft); if (/[nm]/.test(on)) setV('m', a, .01); }
      const vs = a + (on ? (voiced ? .05 : .07) : 0);
      setV(hum ? 'm' : p.v, vs, on ? .02 : .04);
      vAmp.gain.setTargetAtTime(lvl, vs, .03);
      // vibrato only on long notes, after the onset
      vibG.gain.setTargetAtTime(0, a, .02); if (dur > .5) vibG.gain.setTargetAtTime(22, a + .28, .15);
      // coda consonant near the end of the note
      if (p.coda) { const ce = a + dur - Math.min(.12, dur * .3); if (/[nm]/.test(p.coda)) setV('m', ce, .02); else if (/[l]/.test(p.coda)) setV('i', ce, .03); else if (/[qk]/.test(p.coda)) { vAmp.gain.setTargetAtTime(.0001, ce, .01); cons(p.coda, ce + .03, sec.soft); } else if (/[y]/.test(p.coda)) setV('i', ce, .03); }
      // breath between phrases (commas) and at the end
      const rest = i === ln.length - 1 || /lay$|qu$|na$|kuy$|nan$/.test(syl) && i !== 0 && ln[i + 1] && ln[i + 1][0] !== syl;
      if (i === ln.length - 1) vAmp.gain.setTargetAtTime(.0001, a + dur * .85, .08);
      a += dur;
    }
    tt = a + 2 * u;
  }
  const end = tt + .8; out.gain.setTargetAtTime(.0001, end, .3);
  for (const x of [src, src2, vib, breath, wow, flut, hiss]) x.stop(end + 2);
  return total;
}
