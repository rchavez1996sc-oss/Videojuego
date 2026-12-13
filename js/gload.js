// glTF loader for this artifact: the model JSON carries its binary as base64 ("__b64"); we build a GLB in memory and parse it.
// No data: URLs and no WebAssembly, which a strict page policy can block.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
function b64(s) { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
export async function loadGL(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); const J = await r.json();
  const base = url.slice(0, url.lastIndexOf('/') + 1);
  const L = new GLTFLoader();
  if (!J.__b64) return new Promise((res, rej) => L.parse(JSON.stringify(J), base, res, rej));
  const bin = b64(J.__b64); delete J.__b64; J.buffers = [{ byteLength: bin.length }];
  const enc = new TextEncoder().encode(JSON.stringify(J)), jl = (enc.length + 3) & ~3, bl = (bin.length + 3) & ~3;
  const glb = new Uint8Array(12 + 8 + jl + 8 + bl), dv = new DataView(glb.buffer);
  dv.setUint32(0, 0x46546C67, true); dv.setUint32(4, 2, true); dv.setUint32(8, glb.length, true);
  dv.setUint32(12, jl, true); dv.setUint32(16, 0x4E4F534A, true); glb.set(enc, 20); for (let i = enc.length; i < jl; i++) glb[20 + i] = 0x20;
  const o = 20 + jl; dv.setUint32(o, bl, true); dv.setUint32(o + 4, 0x004E4942, true); glb.set(bin, o + 8);
  return new Promise((res, rej) => L.parse(glb.buffer, base, res, rej));
}
