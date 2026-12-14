// Simple drawn people: a clean cartoon body built from soft shapes and skinned onto the Mixamo skeleton,
// so every animation (walk, aim, fall...) keeps working, but nothing tries to look like a scanned human.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const C = c => new THREE.Color(c);

// ---------- geometry builder: every part is rigidly skinned to one bone, then all merged into one mesh ----------
class Builder {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.uv = []; this.si = []; this.sw = []; this.idx = []; this.fl = []; this.face = 0; }
  add(geo, mat4, color, bone, uvFn, bone2 = -1, w2fn = null) {
    geo = geo.index ? geo : geo; const g = geo.clone(); g.applyMatrix4(mat4);
    const P = g.attributes.position, N = g.attributes.normal, base = this.pos.length / 3, c = C(color);
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i); this.pos.push(x, y, z); this.nor.push(N.getX(i), N.getY(i), N.getZ(i));
      this.col.push(c.r, c.g, c.b); this.fl.push(this.face);
      const uv = uvFn ? uvFn(x, y, z) : [.01, .01]; this.uv.push(uv[0], uv[1]);
      const w2 = bone2 >= 0 && w2fn ? Math.max(0, Math.min(1, w2fn(x, y, z))) : 0;
      this.si.push(bone, bone2 >= 0 ? bone2 : 0, 0, 0); this.sw.push(1 - w2, w2, 0, 0);
    }
    const I = g.index; if (I) for (let i = 0; i < I.count; i++) this.idx.push(base + I.getX(i)); else for (let i = 0; i < P.count; i++) this.idx.push(base + i);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('aFace', new THREE.Float32BufferAttribute(this.fl, 1));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4));
    g.setIndex(this.idx); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
}

// matrix that maps a unit primitive (along +Y, centred at origin) onto segment a->b
const UP = V(0, 1, 0);
function segMat(a, b, sx = 1, sz = 1) {
  const d = b.clone().sub(a), len = d.length(), q = new THREE.Quaternion().setFromUnitVectors(UP, d.normalize());
  return new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(.5), q, V(sx, len, sz));
}
// tapered capsule along +Y of length 1 between y=-.5 and .5, radii r0 (bottom) r1 (top), absolute units (after len scaling we rebuild)
function capsule(a, b, r0, r1, seg = 14) {
  // built directly in world (bind) space: lathe profile along a->b
  const d = b.clone().sub(a), len = d.length(), pts = [];
  const n = 5;
  for (let i = n; i >= 0; i--) { const t = i / n * Math.PI / 2; pts.push(new THREE.Vector2(Math.cos(t) * r0, -Math.sin(t) * r0)); }
  for (let i = 0; i <= n; i++) { const t = i / n * Math.PI / 2; pts.push(new THREE.Vector2(Math.cos(t) * r1, len + Math.sin(t) * r1)); }
  pts[0].x = 0.0001; pts[pts.length - 1].x = 0.0001;
  const g = new THREE.LatheGeometry(pts, seg); g.computeVertexNormals();
  const q = new THREE.Quaternion().setFromUnitVectors(UP, d.normalize());
  return { g, m: new THREE.Matrix4().compose(a, q, V(1, 1, 1)) };
}
function ellipsoid(c, rx, ry, rz, ws = 20, hs = 14, shape) {
  const g = new THREE.SphereGeometry(1, ws, hs);
  if (shape) { const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const v = shape(P.getX(i), P.getY(i), P.getZ(i)); P.setXYZ(i, v[0], v[1], v[2]); } g.computeVertexNormals(); }
  return { g, m: new THREE.Matrix4().compose(c, new THREE.Quaternion(), V(rx, ry, rz)) };
}
// torso: elliptical rings at given centres, lofted, each ring skinned to its bone
function loft(B, rings, color, fwd) {
  // rings: [{c, rx, rz, bone}]
  const seg = 20, pos = [], idx = [], bonesOf = [];
  for (const r of rings) for (let j = 0; j <= seg; j++) { const t = j / seg * Math.PI * 2; pos.push(r.c.x + Math.sin(t) * r.rx, r.c.y, r.c.z + Math.cos(t) * r.rz * fwd + (r.off || 0) * fwd); bonesOf.push(r.bone); }
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  // caps
  const capB = pos.length / 3; { const r = rings[0]; pos.push(r.c.x, r.c.y, r.c.z + (r.off || 0) * fwd); bonesOf.push(r.bone); for (let j = 0; j < seg; j++) idx.push(capB, j + 1, j); }
  const capT = pos.length / 3, L = rings.length - 1; { const r = rings[L]; pos.push(r.c.x, r.c.y, r.c.z + (r.off || 0) * fwd); bonesOf.push(r.bone); for (let j = 0; j < seg; j++) idx.push(capT, L * (seg + 1) + j, L * (seg + 1) + j + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  if (fwd > 0) { const I = g.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } }
  g.computeVertexNormals();
  const base = B.pos.length / 3, P = g.attributes.position, N = g.attributes.normal, cc = C(color);
  for (let i = 0; i < P.count; i++) { B.pos.push(P.getX(i), P.getY(i), P.getZ(i)); B.nor.push(N.getX(i), N.getY(i), N.getZ(i)); B.col.push(cc.r, cc.g, cc.b); B.fl.push(0); B.uv.push(.01, .01); B.si.push(bonesOf[i], 0, 0, 0); B.sw.push(1, 0, 0, 0); }
  for (const i of g.index.array) B.idx.push(base + i);
}

// ---------- the face: drawn on a small canvas, projected on the front of the head ----------
function faceTex(look, kind) {
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d');
  g.clearRect(0, 0, S, S); g.lineCap = 'round'; g.lineJoin = 'round';
  const ink = '#2a1a14', f = !!look.f, old = look.hair === 'gray' || kind === 'prof', hairC = look.hairC || '#1a1512';
  const X = u => u * S, Y = v => (1 - v) * S; // uv -> px (v up)
  // cheeks
  g.fillStyle = 'rgba(200,80,70,.16)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(X(.5 + s * .21), Y(.36), S * .06, S * .035, 0, 0, 7); g.fill(); }
  // eyes: white almond, dark iris, highlight, upper lid line
  for (const s of [-1, 1]) {
    const cx = X(.5 + s * .16), cy = Y(.5), w = S * .068, h = S * .042;
    g.fillStyle = '#f4efe6'; g.beginPath(); g.ellipse(cx, cy, w, h, 0, 0, 7); g.fill();
    g.fillStyle = look.eye || '#3a2418'; g.beginPath(); g.arc(cx + s * -S * .004, cy + S * .002, h * .95, 0, 7); g.fill();
    g.fillStyle = '#0d0806'; g.beginPath(); g.arc(cx + s * -S * .004, cy + S * .002, h * .45, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(cx - S * .008, cy - S * .01, S * .008, 0, 7); g.fill();
    // re-clip iris to the almond by repainting skin-coloured? keep simple: draw lid on top
    g.strokeStyle = ink; g.lineWidth = S * .014; g.beginPath(); g.ellipse(cx, cy + S * .004, w * 1.05, h * 1.15, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
    if (f) { g.lineWidth = S * .01; g.beginPath(); g.moveTo(cx + s * w * .95, cy - h * .4); g.lineTo(cx + s * w * 1.3, cy - h * .9); g.stroke(); }
    g.lineWidth = S * .006; g.globalAlpha = .55; g.beginPath(); g.ellipse(cx, cy - S * .002, w * .9, h * 1.05, 0, Math.PI * .15, Math.PI * .85); g.stroke(); g.globalAlpha = 1;
    // brow
    g.strokeStyle = old ? '#8a847a' : hairC; g.lineWidth = S * (f ? .014 : .022);
    g.beginPath(); g.moveTo(cx - s * w * .9, cy - S * .07); g.quadraticCurveTo(cx, cy - S * .1, cx + s * w * 1.1, cy - S * .065); g.stroke();
    if (old) { g.strokeStyle = 'rgba(90,50,35,.5)'; g.lineWidth = S * .006; g.beginPath(); g.moveTo(cx + s * w * 1.25, cy - S * .005); g.lineTo(cx + s * w * 1.55, cy + S * .01); g.stroke(); }
  }
  // nose: a soft hook and nostril
  g.strokeStyle = ink; g.lineWidth = S * .017; g.beginPath(); g.moveTo(X(.515), Y(.44)); g.quadraticCurveTo(X(.545), Y(.33), X(.5), Y(.315)); g.stroke();
  g.lineWidth = S * .009; g.beginPath(); g.moveTo(X(.455), Y(.325)); g.quadraticCurveTo(X(.47), Y(.31), X(.485), Y(.318)); g.stroke();
  // mouth: a calm line with corners, lower-lip tick
  g.strokeStyle = '#5a2a22'; g.lineWidth = S * .015; g.beginPath(); g.moveTo(X(.42), Y(.215)); g.quadraticCurveTo(X(.5), Y(.2), X(.58), Y(.215)); g.stroke();
  if (f) { g.fillStyle = 'rgba(150,50,50,.35)'; g.beginPath(); g.ellipse(X(.5), Y(.2), S * .05, S * .014, 0, 0, Math.PI); g.fill(); }
  g.strokeStyle = 'rgba(70,35,28,.5)'; g.lineWidth = S * .008; g.beginPath(); g.moveTo(X(.475), Y(.17)); g.lineTo(X(.525), Y(.17)); g.stroke();
  if (old) { g.strokeStyle = 'rgba(90,50,35,.45)'; g.lineWidth = S * .006; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(X(.5 + s * .1), Y(.3)); g.quadraticCurveTo(X(.5 + s * .13), Y(.24), X(.5 + s * .11), Y(.19)); g.stroke(); } }
  if (look.mus) { g.fillStyle = look.mus; g.beginPath(); g.ellipse(X(.5), Y(.25), S * .085, S * .025, 0, Math.PI, 0); g.fill(); }
  if (look.beard) { g.fillStyle = look.beard; g.globalAlpha = .9; g.beginPath(); g.ellipse(X(.5), Y(.12), S * .2, S * .14, 0, 0, Math.PI); g.fill(); g.beginPath(); g.ellipse(X(.5), Y(.25), S * .09, S * .025, 0, Math.PI, 0); g.fill(); g.globalAlpha = 1;
    g.strokeStyle = '#5a2a22'; g.lineWidth = S * .013; g.beginPath(); g.moveTo(X(.44), Y(.21)); g.quadraticCurveTo(X(.5), Y(.2), X(.56), Y(.21)); g.stroke(); }
  if (look.glasses) { g.strokeStyle = '#1a1412'; g.lineWidth = S * .012; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(X(.5 + s * .155), Y(.5), S * .075, S * .055, 0, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(X(.43), Y(.51)); g.lineTo(X(.57), Y(.51)); g.stroke(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; return t;
}

// ---------- material: vertex colours + face decal, banded toon light handled by toon.js (CHAR) ----------
function folkMat(tex) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, map: tex, roughness: .9, metalness: 0 });
  m.userData.u = { uShade: { value: 0 }, uDis: { value: 0 }, uFlash: { value: 0 }, uT: { value: 0 } };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, m.userData.u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; attribute float aFace; varying float vFace;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.)).xyz; vFace = aFace;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWP; varying float vFace; uniform float uShade, uDis, uT, uFlash;
      float tfH(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      float tfN(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(mix(tfH(i), tfH(i + vec3(1,0,0)), f.x), mix(tfH(i + vec3(0,1,0)), tfH(i + vec3(1,1,0)), f.x), f.y), mix(mix(tfH(i + vec3(0,0,1)), tfH(i + vec3(1,0,1)), f.x), mix(tfH(i + vec3(0,1,1)), tfH(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <map_fragment>', 'vec4 tfDecal = texture2D( map, vMapUv );')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize( mix( normal, normalize( normal * .28 + vec3( 0., 0., .72 ) ), vFace * .96 ) );')
      .replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb = mix( diffuseColor.rgb, tfDecal.rgb, tfDecal.a );
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3(.01, .006, .018), uShade );`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
      if (vFace > .5) gl_FragColor.rgb = max(gl_FragColor.rgb, diffuseColor.rgb * clamp(irradiance, 0., 1.4) * .62);
      if (uFlash > .001) gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1., .96, .9), uFlash);
      if (uDis > 0.) { float n = tfN(vWP * 9.) * .75 + tfN(vWP * 23.) * .25; if (n < uDis * 1.15 - .1) discard; if (n < uDis * 1.15) gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.5, 1., .9), .8); }
      if (uShade > .001) { float fr = 1. - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0., 1.);
        float sw = .55 + .45 * sin(vWP.y * 11. - uT * 4.) * sin(vWP.x * 7. + uT * 2.3);
        gl_FragColor.rgb += uShade * vec3(.12, .9, .78) * pow(fr, 2.2) * (.6 + .8 * sw) * 1.6; }`);
  };
  m.customProgramCacheKey = () => 'toonfolk2';
  return m;
}

// ---------- body ----------
export function toonBody(skinned, look = {}, kind = '') {
  const sk = skinned.skeleton, names = sk.bones.map(b => b.name), bi = n => names.indexOf('mixamorig' + n);
  const bp = n => { const i = bi(n); return i < 0 ? null : new THREE.Vector3().setFromMatrixPosition(sk.boneInverses[i].clone().invert()); };
  const J = {}; for (const n of ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'HeadTop_End', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'LeftHandMiddle1', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'RightHandMiddle1',
    'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'LeftToe_End', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase', 'RightToe_End']) J[n] = bp(n);
  const foot = Math.min(J.LeftFoot.y, J.RightFoot.y), H = J.HeadTop_End.y - foot + (J.HeadTop_End.y - J.Head.y) * .0, u = H / 1.0; // u: body height in model units
  const fwd = J.LeftToeBase && J.LeftToeBase.z < J.LeftFoot.z ? -1 : 1;
  const f = !!look.f, skin = look.skin || '#b07a52', topC = look.topC || '#556', botC = look.botC || '#2a2a33', shoe = look.shoe || '#221a14';
  const top = look.top || 'chompa', longSl = top !== 'tee' && top !== 'blouse', skirtish = look.bot === 'pollera' || look.bot === 'skirt';
  const legC = skirtish ? (look.sock || '#6e4c3c') : botC, shirtC = look.shirt || topC;
  const B = new Builder(), add = (p, col, bone, uvFn, b2, w2) => B.add(p.g, p.m, col, bi(bone), uvFn, b2 ? bi(b2) : -1, w2);
  const k = f ? .93 : 1; // slimmer frame for women
  // ---- torso (loft from pelvis to neck) ----
  const sh = J.LeftArm.distanceTo(J.RightArm), hipW = J.LeftUpLeg.distanceTo(J.RightUpLeg);
  const mid = (a, b, t) => a.clone().lerp(b, t);
  const torsoC = top === 'suit' || top === 'uniform' ? topC : topC;
  const rings = [
    { c: mid(J.Hips, J.Hips, 0).setY(J.Hips.y - .035 * u), rx: hipW * .95 * (f ? 1.05 : 1), rz: .085 * u, bone: bi('Hips') },
    { c: J.Hips.clone().setY(J.Hips.y + .01 * u), rx: hipW * 1.0 * (f ? 1.04 : 1), rz: .088 * u, bone: bi('Hips') },
    { c: J.Spine.clone(), rx: hipW * .9 * k, rz: .082 * u, bone: bi('Spine') },
    { c: J.Spine1.clone(), rx: sh * .43 * k, rz: .088 * u, bone: bi('Spine1'), off: .004 * u },
    { c: J.Spine2.clone(), rx: sh * .5 * k, rz: .092 * u, bone: bi('Spine2'), off: .006 * u },
    { c: mid(J.Spine2, J.Neck, .65), rx: sh * .48 * k, rz: .078 * u, bone: bi('Spine2') },
    { c: mid(J.Spine2, J.Neck, .97), rx: sh * .2, rz: .05 * u, bone: bi('Neck') },
  ];
  // shirt below the belt in trouser colour
  const nb0 = B.pos.length;
  loft(B, rings.slice(0, 2), botC === legC ? botC : (skirtish ? botC : botC), fwd);
  loft(B, rings.slice(1), torsoC, fwd);
  // neck + head
  add(capsule(mid(J.Spine2, J.Neck, .7), J.Head.clone().add(V(0, .015 * u, 0)), .034 * u * k, .031 * u * k, 12), skin, 'Neck');
  const hh = J.HeadTop_End.y - J.Head.y, hc = J.Head.clone().add(V(0, hh * .48, .012 * u * fwd));
  const hrx = .062 * u * k, hry = hh * .56, hrz = .072 * u;
  // head: egg with a narrower chin
  const headShape = (x, y, z) => { const t = Math.max(0, -y); const s = 1 - .28 * t * t; return [x * s, y * (y < 0 ? 1.04 : 1), z * (1 - .12 * t * t) + (fwd * z > 0 ? .0 : 0)]; };
  const faceUV = (x, y, z) => { const lx = (x - hc.x) / hrx, ly = (y - hc.y) / hry, lz = (z - hc.z) * fwd / hrz; return lz > .05 ? [.5 + lx * .5 * .92, .5 + ly * .5 * .95] : [.01, .01]; };
  B.face = 1;
  add(ellipsoid(hc, hrx, hry, hrz, 28, 20, headShape), skin, 'Head', (x, y, z) => { const r = faceUV(x, y, z); return [fwd > 0 ? r[0] : 1 - r[0], r[1]]; });
  // nose bump and ears
  add(ellipsoid(hc.clone().add(V(0, -hry * .2, hrz * .9 * fwd)), .009 * u, .016 * u, .009 * u, 10, 8), skin, 'Head');
  for (const s of [-1, 1]) add(ellipsoid(hc.clone().add(V(s * hrx * .97, -hry * .05, -.006 * u * fwd)), .01 * u, .024 * u, .016 * u, 10, 8), skin, 'Head');
  B.face = 0;
  // ---- hair ----
  const hairC = look.hairC || '#1a1512', hair = look.hair || (f ? 'long' : 'short');
  if (hair !== 'bald') {
    // cap: a dome over the top and back, tilted so the forehead stays bare; a second shell covers the back of the skull
    { const g = new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI * .56); g.rotateX(-.42 * fwd);
      add({ g, m: new THREE.Matrix4().compose(hc.clone().add(V(0, hry * .05, -hrz * .05 * fwd)), new THREE.Quaternion(), V(hrx * 1.07, hry * 1.04, hrz * 1.07)) }, hairC, 'Head');
      add(ellipsoid(hc.clone().add(V(0, -hry * .05, -hrz * .3 * fwd)), hrx * 1.0, hry * .85, hrz * .8, 22, 14), hairC, 'Head'); }
    if (hair === 'mop' || hair === 'short' || hair === 'gray') // fringe over the forehead, swept to one side
      add(ellipsoid(hc.clone().add(V(-hrx * .22, hry * .66, hrz * .45 * fwd)), hrx * .62, hry * .12, hrz * .45, 16, 10), hairC, 'Head');
    if (hair === 'long') { add(capsule(hc.clone().add(V(0, -hry * 1.25, -hrz * .55 * fwd)), hc.clone().add(V(0, hry * .3, -hrz * .55 * fwd)), hrx * .9, hrx * .95, 16), hairC, 'Head', null, 'Spine2', (x, y) => (hc.y - hry * .2 - y) / (hry * 1.1));
      for (const s of [-1, 1]) add(capsule(hc.clone().add(V(s * hrx * .82, -hry * .9, -hrz * .05 * fwd)), hc.clone().add(V(s * hrx * .85, hry * .3, -hrz * .1 * fwd)), hrx * .25, hrx * .3, 10), hairC, 'Head'); }
    if (hair === 'bun') add(ellipsoid(hc.clone().add(V(0, hry * .15, -hrz * 1.05 * fwd)), hrx * .45, hry * .38, hrz * .4, 14, 10), hairC, 'Head');
  }
  // ---- arms ----
  for (const s of ['Left', 'Right']) {
    const sl = J[s + 'Arm'], el = J[s + 'ForeArm'], wr = J[s + 'Hand'], hm = J[s + 'HandMiddle1'] || wr.clone().add(wr.clone().sub(el).setLength(.05 * u));
    add(capsule(mid(sl, J[s + 'Shoulder'] || sl, .12), el, .036 * u * k, .03 * u * k), topC, s + 'Arm');
    add(capsule(el, wr, .03 * u * k, .025 * u * k), longSl ? topC : skin, s + 'ForeArm');
    if (!longSl) add(capsule(el, mid(el, wr, .1), .032 * u * k, .031 * u * k), topC, s + 'ForeArm');
    if (longSl) add(capsule(mid(el, wr, .88), wr, .028 * u * k, .028 * u * k), top === 'suit' ? (look.shirt || '#e8e4da') : topC, s + 'ForeArm');
    // hand: a mitten with a thumb
    const hd = mid(wr, hm, .55); add(ellipsoid(hd, .026 * u * k, .04 * u * k, .018 * u * k, 12, 10), skin, s + 'Hand');
    const side = s === 'Left' ? 1 : -1; add(ellipsoid(mid(wr, hm, .3).add(V(0, 0, .018 * u * fwd)), .012 * u, .022 * u, .012 * u, 8, 6), skin, s + 'Hand');
  }
  // ---- legs ----
  for (const s of ['Left', 'Right']) {
    const hp = J[s + 'UpLeg'], kn = J[s + 'Leg'], an = J[s + 'Foot'], toe = J[s + 'ToeBase'] || an.clone().add(V(0, -.05 * u, .1 * u * fwd)), te = J[s + 'Toe_End'] || toe.clone().add(V(0, 0, .05 * u * fwd));
    add(capsule(hp.clone().add(V(0, .03 * u, 0)), kn, .058 * u * k, .043 * u * k), legC, s + 'UpLeg');
    add(capsule(kn, an.clone().add(V(0, .02 * u, 0)), .04 * u * k, .03 * u * k), legC, s + 'Leg');
    // shoe: rounded slab from heel to toe tip
    const heel = an.clone().setY(foot + .016 * u).add(V(0, 0, -.02 * u * fwd)), tip = mid(toe, te, .6).setY(foot + .015 * u);
    add(capsule(heel, tip, .021 * u, .019 * u, 12), shoe, s + 'Foot', null, s + 'ToeBase', (x, y, z) => ((z - toe.z) * fwd) / (.03 * u) + .5);
  }
  // ---- clothes details ----
  if (top === 'suit' || top === 'uniform') { // lapels / collar and shirt front
    const ch = J.Spine2.clone().add(V(0, .02 * u, .088 * u * fwd));
    add(ellipsoid(ch, .032 * u, .07 * u, .01 * u, 10, 8), look.shirt || '#e8e4da', 'Spine2');
    if (look.tie) add(ellipsoid(ch.clone().add(V(0, -.02 * u, .006 * u * fwd)), .011 * u, .06 * u, .006 * u, 8, 6), look.tie, 'Spine2');
  }
  if (top === 'jacket') add(ellipsoid(mid(J.Spine2, J.Neck, .9).add(V(0, 0, -.01 * u * fwd)), sh * .3, .03 * u, .08 * u, 14, 8), look.top2 || topC, 'Spine2');
  if (top === 'chompa' && look.pat) { // a knitted band across the chest
    const r = rings[4]; add(capsule(r.c.clone().add(V(-r.rx * .98, .025 * u, r.off * fwd)), r.c.clone().add(V(r.rx * .98, .025 * u, r.off * fwd)), .016 * u, .016 * u, 8), look.pat, 'Spine2');
  }
  const geo = B.build(); // joints come out in the same space as the original geometry, so no bind transform is needed
  const mat = folkMat(faceTex(look, kind));
  const mesh = new THREE.SkinnedMesh(geo, mat);
  mesh.bind(sk, skinned.bindMatrix); mesh.frustumCulled = false; mesh.castShadow = true;
  mesh.userData.toonfolk = 1;
  return mesh;
}
