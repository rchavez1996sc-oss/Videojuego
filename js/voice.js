// Spoken dialogue with the browser's own voices. Prefers Peruvian Spanish (es-PE, e.g. Edge's "Camila"/"Alex"),
// then other Latin American Spanish, then any Spanish. Each character gets its own voice, pitch and pace.
const SS = typeof speechSynthesis !== 'undefined' ? speechSynthesis : null;
let voices = [], on = true;
const RANK = ['es-PE', 'es-419', 'es-BO', 'es-EC', 'es-CO', 'es-US', 'es-MX', 'es-CL', 'es-AR', 'es-VE', 'es-ES', 'es'];
const FEM = /camila|paulina|sabina|helena|laura|elvira|dalia|m[oó]nica|paloma|luc[ií]a|elena|salom[eé]|ximena|sof[ií]a|isabel|marisol|larissa|valentina|catalina|andrea|female|mujer|google español de estados unidos/i;
const MAL = /alex|jorge|ra[uú]l|pablo|diego|juan|gerardo|[aá]lvaro|tom[aá]s|gonzalo|jos[eé]|carlos|enrique|andr[eé]s|emilio|male|hombre|google español$/i;
function load() { if (!SS) return; voices = SS.getVoices().filter(v => /^es\b|^es[-_]/i.test(v.lang)); }
if (SS) { load(); SS.onvoiceschanged = load; }
const rank = v => { const l = v.lang.replace('_', '-'); let i = RANK.findIndex(r => l.toLowerCase().startsWith(r.toLowerCase())); if (i < 0) i = 20; return i * 10 + (/natural|online|neural/i.test(v.name) ? 0 : 3) + (v.localService ? 1 : 0); };
function pickVoice(fem, salt = 0) {
  if (!voices.length) load(); if (!voices.length) return null;
  const pool = voices.filter(v => fem ? FEM.test(v.name) : MAL.test(v.name) && !FEM.test(v.name));
  const list = (pool.length ? pool : voices).slice().sort((a, b) => rank(a) - rank(b));
  const best = rank(list[0]), same = list.filter(v => rank(v) <= best + 3);
  return same[salt % same.length];
}
// who → [female, pitch, rate, salt]
const CAST = { Yo: [0, 1.0, 1.06, 0], 'Mamá': [1, 1.05, .98, 0], Killa: [1, 1.18, 1.1, 1], Aranda: [0, .82, .94, 1], 'Mama Justina': [1, .82, .86, 2], Prefecto: [0, .7, .9, 2],
  Nar: [0, .95, 1.0, 3], 'Mensaje de Killa': [1, 1.18, 1.1, 1] };
const FEM_NAMES = /señora|doña|vendedora|mujer|madre|mamá|abuela|killa|justina|chica|seño/i;
export function speak(who, text, opts = {}) {
  if (!SS || !on || !text) return;
  stop();
  const c = CAST[who] || [FEM_NAMES.test(who) ? 1 : 0, .9 + (who.length % 5) * .05, 1, who.length];
  const u = new SpeechSynthesisUtterance(clean(text));
  const v = pickVoice(c[0], c[3]); if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'es-PE';
  u.pitch = c[1]; u.rate = c[2] * (opts.rate || 1); u.volume = opts.vol ?? 1;
  try { SS.speak(u); } catch (e) { }
}
export function stop() { if (SS) try { SS.cancel(); } catch (e) { } }
export function setOn(v) { on = v; if (!v) stop(); }
export const isOn = () => on;
// read the line as a person would: no stage marks, ellipses as pauses, «quotes» dropped
function clean(t) { return t.replace(/[«»"“”]/g, '').replace(/…/g, ', ').replace(/\*/g, '').replace(/—/g, ', ').replace(/\s+/g, ' ').trim(); }
