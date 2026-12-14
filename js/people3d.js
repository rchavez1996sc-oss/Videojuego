// 3D people: Mixamo characters (from the previous game) + Mixamo clips + Quaternius UAL clips retargeted onto the Mixamo rig.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SU from 'three/addons/utils/SkeletonUtils.js';
import { toon, charToon, addHull } from './toon.js';
import { loadGL } from './gload.js';
import { toonBody } from './toonfolk.js';
const FOLK = !/[?&]real\b/.test(location.search); // simple drawn bodies (default); ?real shows the old scanned models

const KINDS = ['fls', 'civ_a', 'civ_b', 'civ_c', 'vip', 'pnp'];
export const P3 = { ready: false, clips: new Map(), protos: new Map(), dog: null }; window.__P3 = P3;

function still(clip, name, time) {
  return new THREE.AnimationClip(name, 1, clip.tracks.map(t => { const T = t.constructor; return new T(t.name, [0], Array.from(t.createInterpolant().evaluate(time))); }));
}
// in-place: drop horizontal hips drift so the game's own movement drives position
function inPlace(clip) {
  for (const t of clip.tracks) if (t.name.endsWith('Hips.position')) { const v = t.values, x0 = v[0], z0 = v[2], n = v.length; clip.userData = { rawSpd: Math.hypot(v[n - 3] - x0, v[n - 1] - z0) / Math.max(.1, t.times[t.times.length - 1] - t.times[0]) }; for (let i = 0; i < v.length; i += 3) { v[i] = x0; v[i + 2] = z0; } }
  return clip;
}

// clothing recolour: texels marked as clothing (atlas mask, or dark low-saturation cloth on models without one) take the
// outfit colours from the painted looks: top colour above the waist, bottom colour below, shoes and head untouched.
function dress(mat, mask, look, geo, dark, bbox) {
  const m = mat.clone(); geo.computeBoundingBox();
  if (m.map && !m.map.userData.mip) { m.map.userData.mip = 1; m.map.minFilter = THREE.LinearMipmapLinearFilter; m.map.generateMipmaps = true; m.map.needsUpdate = true; } const bb = bbox || geo.boundingBox;
  const C = c => new THREE.Color(c || '#777');
  m.userData.u = { uMask: { value: mask || null }, uMode: { value: mask ? 1 : dark ? 2 : 0 }, uTop: { value: C(look?.topC) }, uBot: { value: C(look?.bot === 'pollera' || look?.bot === 'skirt' ? (look?.sock || '#6e4c3c') : look?.botC) },
    uY: { value: new THREE.Vector4(bb.min.y, bb.max.y - bb.min.y, 0, 0) }, uTone: { value: look?.tone ?? .8 }, uShade: { value: 0 }, uDis: { value: 0 }, uFlash: { value: 0 }, uT: { value: 0 }, uSkin: { value: C(look?.skin || '#b07a52') }, uSkinRef: { value: look?.skinRef || .3 }, uHair: { value: new THREE.Vector4() }, uHair2: { value: new THREE.Vector4() }, uHairC: { value: C(look?.hairC || '#17110d') }, uIsHair: { value: /hair/i.test(mat.name || '') ? 1 : 0 }, uFace: { value: new THREE.Vector4() }, uFace2: { value: new THREE.Vector4() }, uEyeC: { value: C(look?.eyeC || '#2a1810') } };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, m.userData.u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vBY; varying vec3 vWP; varying vec3 vHP; uniform vec4 uY; uniform float uShade, uT;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBY = (position.y - uY.x) / uY.y; vHP = position;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying float vBY; varying vec3 vWP; varying vec3 vHP;
      float p3ln(float d, float w, float aa) { float ww = max(w, aa * .75); return 1. - smoothstep(ww - aa, ww + aa, d); } /* strokes keep at least ~1.5 px instead of fading to a grey smear */
      uniform vec4 uHair, uHair2; uniform vec3 uHairC; uniform float uIsHair; uniform vec4 uFace, uFace2; uniform vec3 uEyeC; uniform sampler2D uMask; uniform float uMode, uTone, uShade, uDis, uT, uFlash; uniform vec3 uTop, uBot, uSkin; uniform float uSkinRef;
      float p3h(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      float p3n(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
        return mix(mix(mix(p3h(i), p3h(i+vec3(1,0,0)), f.x), mix(p3h(i+vec3(0,1,0)), p3h(i+vec3(1,1,0)), f.x), f.y),
                   mix(mix(p3h(i+vec3(0,0,1)), p3h(i+vec3(1,0,1)), f.x), mix(p3h(i+vec3(0,1,1)), p3h(i+vec3(1,1,1)), f.x), f.y), f.z); }
      vec3 p3hsv(vec3 c){vec4 K=vec4(0.,-1./3.,2./3.,-1.);vec4 p=mix(vec4(c.bg,K.wz),vec4(c.gb,K.xy),step(c.b,c.g));vec4 q=mix(vec4(p.xyw,c.r),vec4(c.r,p.yzx),step(p.x,c.r));float d=q.x-min(q.w,q.y);return vec3(abs(q.z+(q.w-q.y)/(6.*d+1e-10)),d/(q.x+1e-10),q.x);}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      #ifdef USE_MAP
      { vec3 sharp = diffuseColor.rgb, soft = texture2D( map, vMapUv, 2.6 ).rgb * diffuse, flt = texture2D( map, vMapUv, 5.0 ).rgb * diffuse;
        vec3 body = mix( sharp, soft, .62 );
        // face: one plain skin colour, with only the strongest dark features (eyes, brows, lips) kept as drawn lines
        float dl = dot( sharp - flt, vec3( .3, .59, .11 ) ) / max( dot( flt, vec3( .3, .59, .11 ) ), .02 );
        vec3 face = mix( flt, soft, .15 ) + 0. * dl; /* the scan's own eyes/brows/lips are dropped: they doubled the drawn features */
        diffuseColor.rgb = mix( body, face, smoothstep( .84, .875, vBY ) ); }
      #endif
      #ifdef USE_MAP
#define P3M texture2D(uMask, vMapUv).r
#define P3MB max(texture2D(uMask, vMapUv, 3.5).r, texture2D(uMask, vMapUv).r)
#else
#define P3M 0.
#define P3MB 0.
#endif
float p3FG = 0.; vec3 p3FC = vec3(0.);
{ vec3 src = pow(diffuseColor.rgb, vec3(1./2.2)), h = p3hsv(src); float l = dot(src, vec3(.3, .59, .11));
        float cl = uMode > 1.5 ? (1. - smoothstep(.3, .45, h.z)) * (1. - smoothstep(.45, .6, h.y)) : uMode > .5 ? step(.32, P3MB) : 0.;
        cl *= step(vBY, .855) * step(.065, vBY);
        if (uMode < 1.5) cl = max(cl, smoothstep(.07, .085, vBY) * (1. - smoothstep(.47, .5, vBY))); // legs always covered: trousers, or stockings under a skirt (no shorts in the cold sierra)
        vec3 tgt = vBY > .53 ? uTop : uBot;
        vec3 cloth = tgt * mix(1., clamp(.55 + l * 1.25, .45, 1.35), .08); // flat cel colour, as in hand-painted animation // nearly flat colour: folds come from the cel shadow, not the photo texture
        // Andean / mestizo skin: every model takes its look's warm brown tone, keeping the painted shading; dark parts (hair, brows) stay dark
        float sl = dot(diffuseColor.rgb, vec3(.3, .59, .11)), ref = dot(uSkin, vec3(.3, .59, .11));
        vec3 tinted = uSkin * .94 * mix(1., clamp(sl / uSkinRef, .45, 1.18), .2);
        vec3 skin = mix(diffuseColor.rgb * vec3(.55, .45, .38), tinted, smoothstep(uSkinRef * .22, uSkinRef * .5, sl));
        skin = mix(tinted, skin, max(smoothstep(.925, .95, vBY) * (1. - smoothstep(uSkinRef * .3, uSkinRef * .45, sl)), smoothstep(.74, .77, vBY) * (1. - smoothstep(.865, .88, vBY)) * (1. - smoothstep(uSkinRef * .5, uSkinRef * .7, sl)))); // whole body and face one flat painted skin tone; only dark hair on the scalp survives
        diffuseColor.rgb = mix(skin, cloth, cl);
        if (uHair2.z > .5) { // painted short haircut: hair down the sides and back, hairline over the forehead
          vec2 hd = vec2(vHP.x - uHair.x, (vHP.z - uHair.z) * uHair2.y) / uHair.w; float fz = hd.y / max(length(hd), 1e-3);
          float yr = (vHP.y - uHair.y) / (uHair2.x - uHair.y), line = fz < 0. ? mix(.24, -.3, smoothstep(0., .9, -fz)) : mix(.24, .58, smoothstep(0., .6, fz));
          float hm = smoothstep(line, line + .05, yr) * (1. - smoothstep(1.25, 1.4, length(hd)));
          vec3 hcol = uHairC * (.85 + .5 * p3n(vHP * (12. / uHair.w)));
          diffuseColor.rgb = mix(diffuseColor.rgb, hcol, hm); }
        if (uFace.w > 0. && uIsHair < .5) { // hand-drawn animation face: eyes with a catch-light, soft brows, a small mouth, a touch of blush
          vec3 fd = vHP - uFace.xyz; float fx = fd.x / uFace.w, fy = fd.y / uFace.w, fz = fd.z * uFace2.x / uFace.w;
          float gate = smoothstep(.15, .45, fz) * (1. - cl) * (1. - smoothstep(1.05, 1.25, length(vec2(fx * .85, fy * .62 + .12))));
          if (gate > 0.) {
            vec3 base = uSkin * .95; float ex = abs(fx) - uFace2.y;
            // drawn eye: a dark oval under a bold upper lid stroke that flicks out at the outer corner; one small catch-light
            // normal drawn eyes: almond with white, coloured iris + pupil + catch-light, bold upper lid, soft lower lid
            float aa = max(fwidth(fy) * .75, .002), far = smoothstep(.024, .05, aa); // pixel size in face units: thin strokes fade instead of aliasing
            float W = .15, q = clamp(1. - (ex / W) * (ex / W), 0., 1.), ey = fy + .005;
            float yU = .072 * pow(q, .8), yL = -.046 * pow(q, .9), inE = step(abs(ex), W) * smoothstep(-aa, aa, yU - ey) * smoothstep(-aa, aa, ey - yL) * (1. - far);
            float ir = length(vec2(ex + .004, ey - .004)), iris = (1. - smoothstep(.05 - aa, .05 + aa, ir)) * inE, pup = (1. - smoothstep(.022 - aa, .022 + aa, ir)) * inE; float dot0 = (1. - smoothstep(.045, .075, length(vec2(ex * .8, ey)))) * far;
            float hl = (1. - smoothstep(.011 - aa * .5, .011 + aa * .5, length(vec2(ex - .014, ey - .02)))) * inE * (1. - smoothstep(.006, .012, aa));
            float lid = (p3ln(abs(ey - yU - .004), .012, aa) * step(abs(ex), W + .025) * step(-W - .005, ex) + p3ln(length(vec2(ex - W - .02, ey - .01)), .013, aa)) * (1. - far);
            float low = p3ln(abs(ey - yL), .006, aa) * step(abs(ex), W * .85) * .45;
            float brow = p3ln(abs(fy - .2 + 1.6 * ex * ex - .05 * ex), .018, aa) * (1. - smoothstep(.15, .17, abs(ex + .01)));
            // nose: one side stroke down the bridge and a clear curved base with nostrils
            float nb = fy + .4 - 2.4 * fx * fx; float nose = (p3ln(abs(nb), .017, aa) * (1. - smoothstep(.07, .085, abs(fx)))
              + p3ln(abs(fx - .065 + (fy + .24) * .2), .014, aa) * smoothstep(-.37, -.33, fy) * (1. - smoothstep(-.2, -.16, fy))
              + p3ln(length(vec2((abs(fx) - .05) * 1.3, fy + .385)), .015, aa) * .8) * (1. - far * .8);
            // mouth: a clean dark line with slightly lifted corners, and a short stroke for the lower lip
            float my = fy + uFace2.z, mouth = p3ln(abs(my - .8 * fx * fx + 4. * pow(abs(fx), 3.)), .017, aa) * (1. - smoothstep(.15, .17, abs(fx)));
            float lip = p3ln(abs(my + .045 - .5 * fx * fx), .01, aa) * (1. - smoothstep(.035, .055, abs(fx))) * .6 * (1. - far);
            float blush = (1. - smoothstep(0., .2, length(vec2((abs(fx) - .48) * .8, fy + .32)))) * .14;
            vec3 fc = mix(base, vec3(.92, .52, .48) * base * 1.25, blush);
            vec3 ink = vec3(.09, .055, .045);
            fc = mix(fc, ink, clamp(nose, 0., 1.));
            fc = mix(fc, mix(uHairC, ink, .4), brow);
            fc = mix(fc, vec3(.96, .94, .9), inE); fc = mix(fc, uEyeC * 1.15 + .04, iris); fc = mix(fc, vec3(.02), pup); fc = mix(fc, vec3(1.), hl);
            fc = mix(fc, ink, clamp(lid, 0., 1.)); fc = mix(fc, ink, low); fc = mix(fc, mix(uEyeC, ink, .5), dot0);
            fc = mix(fc, ink, lip); fc = mix(fc, ink, mouth * (1. - far * .6));
            diffuseColor.rgb = mix(diffuseColor.rgb, fc, gate); p3FG = gate; p3FC = fc; } }
        if (uIsHair > .5 && uFace.w > 0.) { vec3 fd = vHP - uFace.xyz; float fx = fd.x / uFace.w, fy = fd.y / uFace.w, fz = fd.z * uFace2.x / uFace.w; if (fz > .2 && fy < .32 && abs(fx) < .75) discard; } // the model's own lash and brow cards: the drawn face has its own
        if (uIsHair > .5) { float hl = .4;
        #ifdef USE_MAP
        hl = dot(texture2D(map, vMapUv, 3.).rgb, vec3(.3, .59, .11));
        #endif
        diffuseColor.rgb = uHairC * (.9 + .25 * smoothstep(.2, .7, hl)); }
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.01, .006, .018), uShade); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float hd = smoothstep(.83, .87, vBY); if (hd > 0.) { vec3 fn = nonPerturbedNormal * .28 + vec3(0., 0., .72); fn = fn / max(length(fn), .05); normal = normalize(mix(normal, fn, hd * .96) + vec3(0., 0., 1e-3)); /* the face takes one even light, like a drawn character: no hard terminator across it */ } }`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
      if (p3FG > 0.) gl_FragColor.rgb = mix(gl_FragColor.rgb, max(gl_FragColor.rgb, p3FC * clamp(irradiance, 0., 1.4) * .62), p3FG); /* faces never sink into a dark smudge: a floor from the sky light keeps the drawn features legible, darker and bluer at night */
      if (uFlash > .001) gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1., .96, .9), uFlash);
      if (uDis > 0.) { float n = p3n(vWP * 9.) * .75 + p3n(vWP * 23.) * .25; float k = uDis * 1.15 - (vWP.y - floor(vWP.y)) * .0;
        if (n < k) discard; gl_FragColor.rgb += vec3(.3, 1., .85) * 3. * (1. - smoothstep(0., .07, n - k)); }
      if (uShade > .001) { float fr = 1. - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0., 1.);
        float sw = .55 + .45 * sin(vWP.y * 11. - uT * 4.) * sin(vWP.x * 7. + uT * 2.3);
        gl_FragColor.rgb += uShade * vec3(.12, .9, .78) * pow(fr, 2.2) * (.6 + .8 * sw) * 1.6; }`);
  };
  m.customProgramCacheKey = () => 'p3dress21';
  m.envMapIntensity = .55;
  return m;
}

// Andean garments and accessories, attached to bones (sizes in metres; each holder cancels the armature's scale)
const GM = {};
function gmat(c, o = {}) { const k = c + JSON.stringify(o); return GM[k] ||= new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? .9, side: THREE.DoubleSide, map: o.map || null }); }
function stripeTex(cols, n = 8, rot = false) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); for (let i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; if (rot) g.fillRect(0, i * 64 / n, 64, 64 / n); else g.fillRect(i * 64 / n, 0, 64 / n, 64); } for (let i = 0; i < 64; i += 8) { g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, i, 64, 1.5); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
let ROOTQ = new THREE.Quaternion();
function attach(bone, obj, x, y, z) { if (!bone) return; const ws = bone.getWorldScale(new THREE.Vector3()).x || 1, h = new THREE.Group(); const q = bone.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(ROOTQ); h.quaternion.copy(q); h.scale.setScalar(1 / ws); h.position.copy(new THREE.Vector3(x, y, z).applyQuaternion(q).multiplyScalar(1 / ws)); h.add(obj); obj.traverse(o => { if (o.isMesh) o.castShadow = true; }); bone.add(h); return h; }
function outfit(I, look, kind) {
  if (!look) return; const b = I.bones, B = n => b['mixamorig' + n];
  I.model.updateMatrixWorld(true); I.model.getWorldQuaternion(ROOTQ);
  // pollera: wide, pleated skirt hanging from the waist (several layers read as volume)
  if (look.bot === 'pollera' || look.bot === 'skirt') {
    const pol = look.bot === 'pollera', g = new THREE.Group(), col = look.botC || '#2c5f8a';
    // bell-shaped with soft gathered pleats that deepen toward the hem; a pollera reaches mid-calf
    const L = pol ? .8 : .6, rT = pol ? .165 : .155, rB = pol ? .42 : .3;
    const geo = new THREE.CylinderGeometry(rT, rB, L, 56, 8, true); const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i), a = Math.atan2(z, x), k = (L / 2 - y) / L;
      const bell = 1 + (pol ? .22 : .08) * Math.sin(k * Math.PI * .5) - (pol ? .12 : .04) * k, pleat = 1 + (pol ? .085 : .035) * k * (Math.sin(a * 16) * .75 + Math.sin(a * 7 + 1.3) * .25);
      const r = bell * pleat * (1 - .04 * Math.max(0, Math.sin(a)) * k); p.setX(i, x * r); p.setZ(i, z * r); }
    geo.computeVertexNormals(); const m = new THREE.Mesh(geo, gmat(col, { r: .95 })); m.position.y = -L / 2 + .06; g.add(m);
    const hem = (y, r0, h, c) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(r0, r0 * 1.02, h, 56, 1, true), gmat(c)); b.position.y = y; const bp = b.geometry.attributes.position; for (let i = 0; i < bp.count; i++) { const x = bp.getX(i), z = bp.getZ(i), a = Math.atan2(z, x), q = 1 + .085 * (Math.sin(a * 16) * .75 + Math.sin(a * 7 + 1.3) * .25) * .98; bp.setX(i, x * q); bp.setZ(i, z * q); } b.geometry.computeVertexNormals(); g.add(b); };
    if (pol) { const rk = k => rB * (1 + .22 * Math.sin(k * Math.PI * .5) - .12 * k); hem(-L + .1, rk(.95) + .004, .045, '#e8d080'); hem(-L + .2, rk(.83) + .004, .028, look.lliclla || '#c0392b'); }
    m.userData.sway = 1;
    attach(B('Hips'), g, 0, .1, 0); I.skirt = g;
  }
  // lliclla (striped shawl) across the back, knotted at the chest
  if (look.lliclla) { const t = stripeTex([look.lliclla, '#e8d080', look.lliclla, '#2a2a2a', '#3a7a4a'], 10, true); const g = new THREE.Group();
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(.2, .25, .4, 18, 1, true, Math.PI * .55, Math.PI * .9), gmat('#fff', { map: t })); g.add(sh);
    const knot = new THREE.Mesh(new THREE.SphereGeometry(.045, 8, 6), gmat(look.lliclla)); knot.position.set(0, .12, .17); g.add(knot); attach(B('Spine2'), g, 0, .02, -.01); }
  // hats
  const head = B('Head'), hatC = look.hatC || '#ece4d0';
  if (look.hat === 'som') { const g = new THREE.Group(); const crown = new THREE.Mesh(new THREE.CylinderGeometry(.085, .1, .15, 20), gmat(hatC, { r: .8 })); crown.position.y = .075; g.add(crown);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, .012, 24), gmat(hatC, { r: .8 })); g.add(brim); const rib = new THREE.Mesh(new THREE.CylinderGeometry(.101, .101, .03, 20, 1, true), gmat('#1a1a1a')); rib.position.y = .02; g.add(rib); attach(head, g, 0, .17, .01); }
  if (false && look.hat === 'chullo') { const t = stripeTex([hatC, '#e8e0cc', '#2a2a2a', hatC, '#d8a02a'], 8, true); const g = new THREE.Group();
    const cap = new THREE.Mesh(new THREE.SphereGeometry(.112, 18, 12, 0, Math.PI * 2, 0, Math.PI * .58), gmat('#fff', { map: t })); cap.scale.set(1, 1.15, 1.05); g.add(cap);
    for (const s of [-1, 1]) { const fl = new THREE.Mesh(new THREE.BoxGeometry(.02, .12, .07), gmat(hatC)); fl.position.set(s * .105, -.07, -.005); g.add(fl); const cord = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, .14), gmat('#e8e0cc')); cord.position.set(s * .105, -.19, 0); g.add(cord); }
    const pom = new THREE.Mesh(new THREE.SphereGeometry(.03, 8, 6), gmat('#e8e0cc')); pom.position.y = .13; g.add(pom); attach(head, g, 0, .1, -.005); }
  if (look.hat === 'cap') { const g = new THREE.Group(); const c = new THREE.Mesh(new THREE.SphereGeometry(.118, 16, 8, 0, Math.PI * 2, 0, Math.PI * .5), gmat(hatC)); c.scale.y = .8; g.add(c); const v = new THREE.Mesh(new THREE.BoxGeometry(.16, .01, .09), gmat(hatC)); v.position.set(0, .005, .13); v.rotation.x = -.12; g.add(v); attach(head, g, 0, .175, .01); }
  // hair volume for men without a hat (the base models are almost shaved, the forehead read as bald)
  if (false) { const hc = look.hairC || (look.hair === 'gray' ? '#8a8680' : '#1c1612');
    const g = new THREE.Group(), cap = new THREE.Mesh(new THREE.SphereGeometry(.096, 20, 10, 0, Math.PI * 2, 0, Math.PI * .5), gmat(hc, { r: .7 })); cap.scale.set(1, .7, 1.06); g.add(cap);
    attach(head, g, 0, .095, .004); }
  // protagonist: soft, slightly long mop of hair (fringe over the forehead, covers the ears' tops), drawn as a few rounded clumps
  if (false && look.hair === 'mop') { const hc = look.hairC || '#1c1410', m = gmat(hc, { r: .75 }), g = new THREE.Group();
    const blob = (r, sx, sy, sz, x, y, z, rx = 0, rz = 0, ry = 0) => { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 12), m); b.scale.set(sx, sy, sz); b.position.set(x, y, z); b.rotation.set(rx, ry, rz); b.castShadow = true; g.add(b); };
    blob(.1, 1.02, .6, 1.05, 0, .115, -.012);                         // top, close to the skull
    blob(.088, 1.1, .78, .78, 0, .07, -.05, -.15);                       // back, tapered above the nape
    blob(.05, .7, .7, 1.25, -.082, .078, -.015, 0, .2); blob(.05, .7, .7, 1.25, .082, .078, -.015, 0, -.2); // short sides
    blob(.06, 1.45, .38, .7, .01, .132, .062, .55, -.12);               // short fringe, swept to one side
    attach(head, g, 0, .035, .03); I.hairMop = g; }
  // braids down the back
  if (look.hair === 'braids') for (const s of [-1, 1]) { const br = new THREE.Mesh(new THREE.CylinderGeometry(.018, .012, .42, 6), gmat(look.hairC || '#1a1512', { r: .6 })); br.position.set(s * .05, -.2, -.07); br.rotation.x = .12; attach(head, br, 0, 0, 0); }
  // backpack
  if (false && look.backpack) { const g = new THREE.Group(); const bp = new THREE.Mesh(new THREE.BoxGeometry(.3, .38, .14), gmat(look.backpack, { r: .85 })); g.add(bp); const pk = new THREE.Mesh(new THREE.BoxGeometry(.22, .16, .06), gmat(look.backpack)); pk.position.set(0, -.08, -.09); g.add(pk);
    attach(B('Spine2'), g, 0, -.05, -.2); }
}

export async function initPeople() {
  const get = u => loadGL(`assets/chars/${u}.json`);
  const TL = new THREE.TextureLoader();
  const [anims, ual, dog, ...models] = await Promise.all([get('anims'), fetch('assets/chars/ual_mx.json').then(r => r.json()), get('dog'), ...KINDS.flatMap(k => [get(k), get(k + '.lod')])]);
  for (const c of anims.animations) P3.clips.set(c.name, inPlace(c));
  for (const j of ual) { const c = THREE.AnimationClip.parse(j); P3.clips.set(c.name, inPlace(c)); }
  const C = P3.clips;
  C.set('guard', still(C.get('u_Punch_Cross'), 'guard', 0));
  C.set('hands_up', still(C.get('terrified'), 'hands_up', 1.2));
  const masks = {};
  await Promise.all(['civ_a', 'civ_b', 'civ_c'].map(k => TL.loadAsync(`assets/chars/${k}.mask.png`).then(t => { t.flipY = false; masks[k] = t; }, () => {})));
  KINDS.forEach((k, i) => {
    const near = models[i * 2].scene, far = models[i * 2 + 1].scene;
    near.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    P3.protos.set(k, { near, far, mask: masks[k] });
  });
  // natural speed of each locomotion clip, from how far a foot travels in one cycle (the clips are in place)
  { const m = SU.clone(P3.protos.get('fls').near), mx = new THREE.AnimationMixer(m); let foot = null, hips = null; m.traverse(o => { if (o.isBone && /LeftFoot$/.test(o.name)) foot = o; if (o.isBone && /Hips$/.test(o.name)) hips = o; });
    P3.spd = {}; const v = new THREE.Vector3(), h = new THREE.Vector3();
    for (const n of ['m_walk', 'm_run', 'sprint', 'u_Sprint_Loop', 'u_Jog_Fwd_Loop', 'p_run', 'f_walk', 'f_run', 'civ_walk', 'civ_run', 'p_walk', 'walk', 'run']) { const c = C.get(n); if (!c || !foot) continue;
      const a = mx.clipAction(c); a.play(); let lo = 1e9, hi = -1e9; for (let k = 0; k <= 32; k++) { mx.setTime(c.duration * k / 32); m.updateMatrixWorld(true); foot.getWorldPosition(v); hips.getWorldPosition(h); const z = v.z - h.z; lo = Math.min(lo, z); hi = Math.max(hi, z); }
      a.stop(); mx.uncacheAction(c); P3.spd[n] = 2 * (hi - lo) / c.duration; } }
  dog.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
  P3.dog = { scene: dog.scene, clips: Object.fromEntries(dog.animations.map(c => [c.name, c])) };
  P3.ready = true;
}

// one animated instance; `look` tints civilian clothes
const FACE_EY = { fls: .42, vip: .42, civ_a: .42, civ_b: .42, civ_c: .42, pnp: .42 };
const SKREF = { fls: .1, vip: .32, civ_a: .34, civ_b: .38, civ_c: .32, pnp: .3 };
export function makePerson(kind, look) {
  if (!P3.protos.has(kind)) kind = 'civ_c'; const pr = P3.protos.get(kind);
  const root = new THREE.Group(), model = SU.clone(pr.near); root.add(model);
  const near = [], mats = [], bones = {};
  const tone = look && look.skin ? Math.max(.25, Math.min(1, (new THREE.Color(look.skin).getHSL({}).l - .25) / .4)) : .8;
  const dark = kind === 'fls' || kind === 'vip';
  const ubb = (root3) => { const b = new THREE.Box3(); root3.traverse(o => { if (o.isSkinnedMesh) { o.geometry.computeBoundingBox(); b.union(o.geometry.boundingBox); } }); return b; };
  const nbb = ubb(model), fbb = ubb(pr.far);
  model.traverse(o => { if (o.isBone) bones[o.name] = o; if (o.isSkinnedMesh) { near.push(o); o.material = dress(o.material, pr.mask, { ...look, tone, skinRef: SKREF[kind] || .3 }, o.geometry, dark, nbb); mats.push(o.material); } });
  // low-poly copy bound to the same bones (far away)
  const far = [];
  pr.far.traverse(src => { if (!src.isSkinnedMesh) return;
    // the low-poly file ships without textures: borrow the near model's, so clothes and skin keep the same colours at any distance
    let fm = src.material; if (!fm.map) { const twin = near.find(n => n.material.name === fm.name) || near[0]; fm = fm.clone(); fm.map = twin.material.map; fm.color.set(0xffffff); }
    const m = new THREE.SkinnedMesh(src.geometry, dress(fm, pr.mask, { ...look, tone, skinRef: SKREF[kind] || .3 }, src.geometry, dark, fbb)); mats.push(m.material);
    const skel = new THREE.Skeleton(src.skeleton.bones.map(b => bones[b.name] || model.getObjectByName(b.name)), src.skeleton.boneInverses);
    near[0].parent.add(m); m.bind(skel, near[0].bindMatrix); m.visible = false; m.frustumCulled = false; m.castShadow = true; far.push(m); });
  // protagonist: a normal short haircut painted on the scalp (the model's own crop is shaved at the sides)
  if (kind === 'fls' && look && look.hair === 'mop') { const hm = near.find(m => /hair/i.test(m.material.name || '')), body = near.find(m => m !== hm);
    if (hm && body) { const hb = (hm.geometry.computeBoundingBox(), hm.geometry.boundingBox), cx = (hb.min.x + hb.max.x) / 2, cz = (hb.min.z + hb.max.z) / 2, R = (hb.max.x - hb.min.x) / 2;
      const P = body.geometry.attributes.position; let mx = -1e9, mn = 1e9; for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y > hb.min.y - R * 1.1 && y < hb.min.y - R * .2 && Math.abs(P.getX(i) - cx) < R * .25) { const z = P.getZ(i); if (z > mx) mx = z; if (z < mn) mn = z; } }
      const sg = (mx - cz) > (cz - mn) ? -1 : 1; const u = body.material.userData.u; u.uHair.value.set(cx, hb.min.y, cz, R); u.uHair2.value.set(hb.max.y, sg, 1, 0); } }
  // face frame (model space) for the painted animation face: eye line from the head bones, front side from the nose
  { const body = near.find(m => /head/i.test(m.material.name || '') && !/hair/i.test(m.material.name || '')) || near.find(m => !/hair/i.test(m.material.name || ''));
    const sk = body && body.skeleton, bi = n => sk ? sk.bones.findIndex(b => b.name === n) : -1, hp = bi('mixamorigHead'), tp = bi('mixamorigHeadTop_End');
    if (hp >= 0 && tp >= 0) { const bp = i => new THREE.Vector3().setFromMatrixPosition(sk.boneInverses[i].clone().invert()); const H = bp(hp), T = bp(tp), hh = T.y - H.y, ey = H.y + hh * (FACE_EY[kind] ?? .42);
      const P = body.geometry.attributes.position; let mx = -1e9, mn = 1e9, w = 0;
      for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (Math.abs(y - ey) < hh * .08) { const x = P.getX(i), z = P.getZ(i); if (Math.abs(x - T.x) < hh * .06) { if (z > mx) mx = z; if (z < mn) mn = z; } w = Math.max(w, Math.abs(x - T.x)); } }
      const cz = (mx + mn) / 2, sg = (mx - H.z) > (H.z - mn) ? 1 : -1, Rr = Math.min(w, hh * .55);
      window.__faceDbg = (window.__faceDbg || []).concat([[kind, +hh.toFixed(3), +ey.toFixed(3), +cz.toFixed(3), sg, +Rr.toFixed(3), +mx.toFixed(3), +mn.toFixed(3)]]);
      for (const mt of mats) { const u = mt.userData.u; if (!u) continue; u.uFace.value.set(T.x, ey, cz, Rr); u.uFace2.value.set(sg, .36, .74, 0); } } }
  const mixer = new THREE.AnimationMixer(model);
  const I = { root, model, near, far, mats, bones, mixer, cur: null, curName: '', acts: {}, lod: 0, hand: bones.mixamorigRightHand, prop: null };
  outfit(I, look, kind);
  if (FOLK) { // replace the scanned meshes with a clean drawn body on the same skeleton
    const body = near.reduce((a, b) => b.skeleton.bones.length > a.skeleton.bones.length ? b : a);
    const tm = toonBody(body, look || {}, kind); body.parent.add(tm);
    for (const m of near) m.removeFromParent(); for (const m of far) m.removeFromParent();
    near.length = 0; near.push(tm); far.length = 0; mats.length = 0; mats.push(tm.material);
  }
  for (const m of mats) charToon(m);
  I.hulls = near.map(m => addHull(m, undefined, FOLK ? undefined : [nbb.min.y, nbb.max.y - nbb.min.y])).filter(Boolean); // ink contour all round, face included, like a drawn character
  const gear = []; model.traverse(o => { if (o.isMesh && !o.isSkinnedMesh && !o.userData.isHull) gear.push(o); });
  for (const o of gear) { toon(o.material); if (!o.material.transparent) addHull(o); }
  I.gear = gear;
  { const head = bones.mixamorigHead, g = new THREE.Group(), em = new THREE.MeshBasicMaterial({ color: 0x9ffff0, toneMapped: false });
    for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.013, 8, 6), em); e.scale.set(1.5, .7, .5); e.position.set(sx * .033, 0, 0); g.add(e); }
    attach(head, g, 0, .072, .125); g.visible = false; I.eyes = g; }
  return I;
}

export function makeDog() {
  const root = new THREE.Group(), model = SU.clone(P3.dog.scene); root.add(model);
  const mats = []; model.traverse(o => { if (o.isMesh) { o.material = toon(o.material.clone()); mats.push(o.material); } });
  const hulls = []; model.traverse(o => { if (o.isMesh && !o.userData.isHull) { const h = addHull(o); if (h) hulls.push(h); } });
  const mixer = new THREE.AnimationMixer(model);
  return { root, model, near: [], far: [], hulls, mats, mixer, cur: null, curName: '', acts: {}, dog: true };
}

// crossfade to a clip; once-clips clamp at the end. opts: { once, ts, fade, restart, at }
export function play(I, name, o = {}) {
  const clip = I.dog ? P3.dog.clips[name] : P3.clips.get(name); if (!clip) return;
  let a = I.acts[name]; if (!a) { a = I.acts[name] = I.mixer.clipAction(clip); }
  a.timeScale = o.ts ?? 1;
  if (I.curName === name && !o.restart) return;
  a.reset(); a.setLoop(o.once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = !!o.once;
  if (o.at) a.time = o.at * clip.duration;
  a.enabled = true; a.setEffectiveWeight(1); a.play();
  if (I.cur && I.cur !== a) I.cur.crossFadeTo(a, o.fade ?? .16, false);
  I.cur = a; I.curName = name;
}

// hand props (weapons), built once and shared
const PROPMAT = { metal: new THREE.MeshStandardMaterial({ color: 0x2a2b30, metalness: .8, roughness: .35 }), steel: new THREE.MeshStandardMaterial({ color: 0xc8ccd2, metalness: .9, roughness: .25 }), wood: new THREE.MeshStandardMaterial({ color: 0x4a2e1c, roughness: .7 }), grip: new THREE.MeshStandardMaterial({ color: 0x15130f, roughness: .8 }) };
function box(w, h, d, m, x = 0, y = 0, z = 0) { const g = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); g.position.set(x, y, z); g.castShadow = true; return g; }
const PROPS = {
  rev: () => { const g = new THREE.Group(), cyl = (r, l, m, x, y, z, seg = 14) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, seg), m); c.rotation.x = Math.PI / 2; c.position.set(x, y, z); g.add(c); return c; };
    cyl(.0085, .11, PROPMAT.metal, 0, .028, .095); g.add(box(.012, .012, .1, PROPMAT.metal, 0, .04, .09)); // barrel + rib
    g.add(box(.004, .008, .01, PROPMAT.metal, 0, .049, .14)); // front sight
    cyl(.021, .042, PROPMAT.metal, 0, .02, .02, 6); g.add(box(.02, .04, .07, PROPMAT.metal, 0, .018, .015)); // fluted cylinder + frame
    g.add(box(.008, .014, .016, PROPMAT.metal, 0, .045, -.022)); // hammer
    const tg = new THREE.Mesh(new THREE.TorusGeometry(.016, .0035, 6, 12, Math.PI), PROPMAT.metal); tg.rotation.y = Math.PI / 2; tg.rotation.z = Math.PI; tg.position.set(0, -.004, .01); g.add(tg); // trigger guard
    const gr = box(.024, .085, .034, PROPMAT.wood, 0, -.035, -.03); gr.rotation.x = .32; g.add(gr); return g; },
  pistol: () => { const g = new THREE.Group(); g.add(box(.026, .03, .17, PROPMAT.metal, 0, .03, .065)); g.add(box(.022, .018, .15, PROPMAT.grip, 0, .008, .06)); g.add(box(.004, .007, .01, PROPMAT.metal, 0, .048, .14));
    const tg = new THREE.Mesh(new THREE.TorusGeometry(.015, .0035, 6, 12, Math.PI), PROPMAT.grip); tg.rotation.y = Math.PI / 2; tg.rotation.z = Math.PI; tg.position.set(0, -.002, .03); g.add(tg);
    const gr = box(.026, .09, .036, PROPMAT.grip, 0, -.035, -.01); gr.rotation.x = .25; g.add(gr); return g; },
  knife: () => { const g = new THREE.Group(); g.add(box(.022, .03, .1, PROPMAT.grip, 0, 0, 0)); g.add(box(.004, .028, .14, PROPMAT.steel, 0, .004, .12)); return g; },
  machete: () => { const g = new THREE.Group(); g.add(box(.025, .032, .12, PROPMAT.wood, 0, 0, 0)); g.add(box(.004, .055, .45, PROPMAT.steel, 0, .01, .29)); return g; },
};
export function setProp(I, id) {
  if (I.propId === id) return; I.propId = id;
  if (I.prop) { I.prop.parent?.remove(I.prop); I.prop = null; }
  if (!id || !PROPS[id] || !I.hand) return;
  const g = PROPS[id](); const holder = new THREE.Group(); holder.add(g);
  // Mixamo hand: +Y runs along the fingers; the grip sits in the palm, the barrel/blade points along the fingers' forward bend
  const ws = I.hand.getWorldScale(new THREE.Vector3()).x / (I.root.getWorldScale(new THREE.Vector3()).x || 1) || .01;
  holder.scale.setScalar(1.5 / ws); holder.position.set(0, .085 / ws, .03 / ws); holder.rotation.set(-Math.PI / 2, 0, 0);
  g.traverse(o => { if (o.isMesh) { toon(o.material); addHull(o); } });
  I.hand.add(holder); I.prop = holder;
}
