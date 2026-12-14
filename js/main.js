// UMBRAL — capítulo 1 (demo). 3D world, painted 2D characters.
import * as THREE from 'three';
import { toon, stylize, addHull, inkResize } from './toon.js';
import * as V from './voice.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { upgradeMaterials } from './pbr.js';
import { initProps, furnish, loadVehicles, parkCars } from './props.js';
import { warpScene } from './warp.js';
import { P3, initPeople, makePerson, makeDog, play as play3, setProp } from './people3d.js';
import * as X from './tex.js';
import * as FX from './fx.js';
import * as CT from './city.js';
import { paintChar, paintDog, paintBike, CW, CH, DW, DH, BW } from './chars.js';
import * as S from './story.js';
import * as A from './art.js';
import { openLing, closeLing, lingAvail, lingDone } from './ling.js';
import { portrait, preloadOverrides, moodOf } from './portraits.js';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
const fwd = y => [Math.sin(y), Math.cos(y)];

/* ================= RENDERER ================= */
const cv = $('c');
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' });
const PR = Math.min(devicePixelRatio || 1, 1.5), PR0 = Math.min(PR, 1);
renderer.setPixelRatio(PR0);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
const scene = new THREE.Scene();
const FOG = new THREE.FogExp2(0x0d1424, .0021); scene.fog = FOG; scene.background = new THREE.Color(0x05070c);
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, .1, 1100);

const rt = new THREE.WebGLRenderTarget(innerWidth * PR0, innerHeight * PR0, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, rt);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), .6, .5, .92); composer.addPass(bloom);
const GRADE = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, day: { value: 0 }, t: { value: 0 }, vig: { value: .9 }, hurt: { value: 0 }, sat: { value: 1 }, ca: { value: .0012 }, cyan: { value: 0 } },
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse;uniform float t,vig,hurt,sat,ca,cyan,day;varying vec2 vUv;
  float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+t*7.)*43758.5453);}
  void main(){vec2 d=vUv-.5;float r=dot(d,d);vec2 o=d*(ca+hurt*.006+cyan*.004)*r*8.;
  vec3 c=vec3(texture2D(tDiffuse,vUv+o).r,texture2D(tDiffuse,vUv).g,texture2D(tDiffuse,vUv-o).b);
  float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,sat);
  c=mix(c,c*vec3(.92,1.0,1.12),.5*(1.-day));float lw=smoothstep(.35,1.,l),ls=1.-smoothstep(0.,.38,l);c=mix(c,mix(vec3(l),c,1.18),day);c*=mix(vec3(1.),mix(vec3(1.),vec3(1.07,1.02,.9),lw),day);c+=vec3(.035,.045,.085)*ls*day;c=mix(c,c*.88+.06,.35*day);c+=vec3(.012,.008,0.)*(1.-l*4.)*(1.-day);
  c=mix(c,vec3(l*.6,l*1.2,l*1.15),cyan*.45);
  c*=1.-r*vig;c=mix(c,c*vec3(1.6,.4,.35),hurt*smoothstep(.05,.45,r));
  c+=(h(vUv*vec2(1920.,1080.))-.5)*mix(.028,.01,day);gl_FragColor=vec4(c,1.);}`
});
// painterly pass: 4-sector Kuwahara (flattens texture noise into brush-like patches) + soft ink where colour changes sharply
const PAINT = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, px: { value: new THREE.Vector2(1 / 1280, 1 / 720) }, amt: { value: .8 }, ink: { value: 1 }, rad: { value: .55 } },
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse;uniform vec2 px;uniform float amt,ink,rad;varying vec2 vUv;
  vec3 S(vec2 o){return texture2D(tDiffuse,vUv+o*px).rgb;}
  void main(){vec3 c0=S(vec2(0.));if(amt<.01){gl_FragColor=vec4(c0,1.);return;}
    vec3 m[4];vec3 v[4];
    for(int k=0;k<4;k++){m[k]=vec3(0.);v[k]=vec3(0.);}
    for(int j=0;j<=2;j++)for(int i=0;i<=2;i++){
      vec2 q=vec2(float(i),float(j))*rad;
      vec3 a=S(-q),b=S(vec2(q.x,-q.y)),c=S(q),d=S(vec2(-q.x,q.y));
      m[0]+=a;v[0]+=a*a;m[1]+=b;v[1]+=b*b;m[2]+=c;v[2]+=c*c;m[3]+=d;v[3]+=d*d;}
    vec3 best=c0;float bv=1e9;
    for(int k=0;k<4;k++){vec3 mu=m[k]/9.;vec3 va=abs(v[k]/9.-mu*mu);float s=va.r+va.g+va.b;if(s<bv){bv=s;best=mu;}}
    vec3 col=mix(c0,best,amt);
    // cel bands: brightness snaps softly to a few tones, hue kept — the flat look of hand-painted animation
    float L=max(dot(col,vec3(.3,.59,.11)),1e-3),q=L*5.,Lq=(floor(q)+smoothstep(.35,.65,fract(q)))/5.;
    col=mix(col,col*(Lq/L),.55*amt);
    float mx=max(col.r,max(col.g,col.b)),mn=min(col.r,min(col.g,col.b));col=mix(vec3(L),col,1.+.22*amt*step(.04,mx-mn));
    // ink: luminance gradient of the neighbourhood
    float lx=dot(S(vec2(1.,0.))-S(vec2(-1.,0.)),vec3(.3,.59,.11)),ly=dot(S(vec2(0.,1.))-S(vec2(0.,-1.)),vec3(.3,.59,.11));
    float e=smoothstep(.06,.18,length(vec2(lx,ly)));
    col=mix(col,col*vec3(.3,.25,.3),e*ink*.75);
    gl_FragColor=vec4(col,1.);}`
});
composer.addPass(PAINT); composer.addPass(GRADE); composer.addPass(new OutputPass());
// wind: leaves and eucalyptus bits drifting past the camera, gusting now and then
const WIND = (() => { const N = 140, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), ph = new Float32Array(N), C = new THREE.Color();
  const pal = [0x7da34a, 0xa8b84a, 0xd9a83a, 0x6a8a3a, 0xc8783a, 0xe8e0c0];
  for (let i = 0; i < N; i++) { pos.set([(Math.random() - .5) * 40, Math.random() * 9, (Math.random() - .5) * 40], i * 3); C.setHex(pal[i % pal.length]); col.set([C.r, C.g, C.b], i * 3); ph[i] = Math.random() * 6.28; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: .16, map: X.mkTex(X.leafTex()), vertexColors: true, transparent: true, alphaTest: .4, depthWrite: false, sizeAttenuation: true }));
  pts.frustumCulled = false; scene.add(pts); return { pts, pos, ph, N, t: 0, gust: 0 }; })();
function updWind(dt, cx, cy, cz) { const W = WIND; W.t += dt; W.gust = .6 + .4 * Math.sin(W.t * .23) + .35 * Math.max(0, Math.sin(W.t * .71)); const wx = 2.2 * W.gust, wz = 1.1 * W.gust, p = W.pos;
  for (let i = 0; i < W.N; i++) { const k = i * 3, f = W.ph[i]; p[k] += (wx + Math.sin(W.t * 1.7 + f) * .9) * dt; p[k + 2] += (wz + Math.cos(W.t * 1.3 + f) * .9) * dt; p[k + 1] += (Math.sin(W.t * 2.1 + f * 2) * .6 - .25) * dt;
    if (p[k] - cx > 20) p[k] -= 40; else if (p[k] - cx < -20) p[k] += 40; if (p[k + 2] - cz > 20) p[k + 2] -= 40; else if (p[k + 2] - cz < -20) p[k + 2] += 40; if (p[k + 1] < cy - 4) p[k + 1] += 10; else if (p[k + 1] > cy + 6) p[k + 1] -= 10; }
  W.pts.geometry.attributes.position.needsUpdate = true; }
function sizePaint() { const v = new THREE.Vector2(); renderer.getDrawingBufferSize(v); PAINT.uniforms.px.value.set(1 / v.x, 1 / v.y); }
sizePaint(); addEventListener('resize', () => setTimeout(sizePaint, 50));

/* ================= SKY / MOUNTAINS ================= */
const NIGHT = { fx: [] }, MOUNT = [], TREEMATS = [];
{
  const SKY = new THREE.Group(); scene.add(SKY); window.__SKY = SKY;
  const sk = new THREE.Mesh(new THREE.SphereGeometry(1000, 48, 24), new THREE.MeshBasicMaterial({ map: X.mkTex(X.sky()), side: THREE.BackSide, fog: false, depthWrite: false }));
  sk.position.set(0, -60, 0); sk.renderOrder = -10; SKY.add(sk); NIGHT.fx.push(sk);
  const mo = new THREE.Sprite(new THREE.SpriteMaterial({ map: X.mkTex(X.moon()), fog: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, color: 0xd8e2ff }));
  mo.scale.set(150, 150, 1); mo.position.set(-560, 440, -440); mo.renderOrder = -9; SKY.add(mo); NIGHT.fx.push(mo);
  for (const [far, r, h, y, c] of [[1, 960, 400, -70, 0x434c66], [0, 900, 215, -52, 0x262b36]]) {
    const t = X.mkTex(X.mountains(!!far)); t.wrapS = THREE.RepeatWrapping; t.repeat.x = 2;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 96, 1, true), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, transparent: true, fog: false, depthWrite: false, color: c }));
    m.position.set(0, y + h / 2, 0); m.renderOrder = -8 + (far ? 0 : 1); SKY.add(m); MOUNT.push([m, c, t, far]);
  }
  // painted cumulus clouds: soft puffs with a lit top and a cool belly, drifting slowly across the sky
  const CL = new THREE.Group(); CL.renderOrder = -9; SKY.add(CL); window.__CLOUDS = CL; const ctex = [];
  for (let v = 0; v < 4; v++) { const c = X.cv(512, 256), g = c.getContext('2d'); let r = v * 7 + 3; const rn = () => (r = (r * 9301 + 49297) % 233280) / 233280;
    const puffs = []; for (let i = 0; i < 14; i++) { const t = i / 13, x = 70 + t * 372 + (rn() - .5) * 30, rad = (28 + Math.sin(t * Math.PI) * 62) * (.75 + rn() * .45); puffs.push([x, 180 - rad * .75 - rn() * 18, rad]); }
    for (const [x, y, rad] of puffs) { const gr = g.createRadialGradient(x, y + rad * .35, rad * .2, x, y, rad); gr.addColorStop(0, 'rgba(176,186,214,.95)'); gr.addColorStop(1, 'rgba(176,186,214,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill(); }
    for (const [x, y, rad] of puffs) { const gr = g.createRadialGradient(x - rad * .2, y - rad * .35, rad * .1, x, y - rad * .1, rad * .85); gr.addColorStop(0, 'rgba(255,252,244,1)'); gr.addColorStop(.6, 'rgba(250,244,236,.85)'); gr.addColorStop(1, 'rgba(250,244,236,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y - rad * .1, rad * .85, 0, 7); g.fill(); }
    ctex.push(X.mkTex(c)); }
  for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2 + Math.sin(i * 7.3) * .12, d = 520 + (i * 137 % 320), sc = 170 + (i * 53 % 200);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ctex[i % 4], transparent: true, fog: false, depthWrite: false, opacity: .95 }));
    s.scale.set(sc * 2, sc, 1); s.position.set(Math.cos(a) * d, 110 + (i * 71 % 170), Math.sin(a) * d); s.renderOrder = -9; CL.add(s); }
}
/* ================= LIGHTS ================= */
const hemi = new THREE.HemisphereLight(0x5068a0, 0x2a2018, .75); scene.add(hemi);
const moonL = new THREE.DirectionalLight(0x9fb4e8, .85); moonL.castShadow = true;
moonL.shadow.mapSize.set(2048, 2048); const SC = moonL.shadow.camera; SC.left = SC.bottom = -55; SC.right = SC.top = 55; SC.near = 10; SC.far = 500; moonL.shadow.bias = -.0004; moonL.shadow.normalBias = .04;
scene.add(moonL, moonL.target);
const MOONDIR = new THREE.Vector3(-.55, .62, -.45).normalize();
const NPL = 8, PL = [];
for (let i = 0; i < NPL; i++) { const l = new THREE.PointLight(0xffc080, 0, 24, 2); scene.add(l); PL.push(l); }
const flash = new THREE.SpotLight(0xfff2dc, 0, 40, .42, .5, 1.6); scene.add(flash, flash.target); let flashOn = false;

let PBR_OK = false; const PARKED_MOTOS = [];
/* ================= CITY ================= */
const city = CT.buildCity(scene, renderer);
const PROPS = initProps(scene, CT); window.__PROPS = PROPS;
let PEOPLE_FAIL = false; initPeople().catch(e => { PEOPLE_FAIL = true; console.warn('people3d', e); });
// don't let the game start with the old painted figures: wait for the 3D people (and the textures) to finish loading
{ const b = document.getElementById('start'), t0 = performance.now(); b.disabled = true; b.textContent = 'Cargando personajes…';
  const iv = setInterval(() => { const done = P3.ready && PBR_OK, late = performance.now() - t0 > 90000;
    if (done || PEOPLE_FAIL || late) { clearInterval(iv); b.disabled = false; b.textContent = 'Empezar'; } }, 250); }
upgradeMaterials(CT.M, renderer).then(() => { PBR_OK = true; }).catch(e => { PBR_OK = true; console.warn('pbr', e); });
const { lamps, pools, tanks, trees, shrubs, fires, parked, benches, spots } = CT;

// lamps: poles, heads, glow, cones, pools
{
  const n = lamps.length, poleG = new THREE.CylinderGeometry(.07, .11, 1, 6).translate(0, .5, 0), poleM = new THREE.MeshStandardMaterial({ color: 0x1f3026, roughness: .5, metalness: .5 }); // painted cast iron, dark green as on the Cusco centre's colonial lamp posts
  const poles = new THREE.InstancedMesh(poleG, poleM, n), heads = new THREE.InstancedMesh(new THREE.BoxGeometry(.34, .42, .34), CT.M.lampHead, n), arm = new THREE.InstancedMesh(new THREE.BoxGeometry(1.4, .08, .08).translate(.7, 0, 0), poleM, n);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3();
  let k = 0, ka = 0;
  for (const L of lamps) {
    const gy = CT.hgt(L.x, L.z) > .3 ? CT.hgt(L.x, L.z) : .15; L.gy = gy;
    const hy = L.type === 2 || L.type === 4 ? L.y : gy + L.y - (L.y > 6 ? 0 : 0); L.hy = L.type === 1 && !L.work ? gy + L.y : L.type === 1 ? L.y : L.type === 3 ? gy + .5 : L.type === 0 ? gy + L.y : L.y;
    if (L.type === 0 || L.type === 1) { m4.compose(p.set(L.x, gy, L.z), q.identity(), sc.set(1, L.hy - gy, 1)); poles.setMatrixAt(k, m4); }
    else { m4.compose(p.set(L.x, -50, L.z), q.identity(), sc.set(1, 1, 1)); poles.setMatrixAt(k, m4); }
    if (L.type === 1) { const a = Math.random() * 6.28; q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), a); L.x += Math.cos(a) * 1.3; L.z -= Math.sin(a) * 1.3; m4.compose(p.set(L.x - Math.cos(a) * 1.3, L.hy, L.z + Math.sin(a) * 1.3), q, sc.set(1, 1, 1)); arm.setMatrixAt(ka++, m4); }
    m4.compose(p.set(L.x, L.hy - .1, L.z), q.identity(), sc.set(1, L.type === 1 ? .35 : 1, 1)); heads.setMatrixAt(k, m4); k++;
  }
  arm.count = ka; [poles, heads, arm].forEach(m => { m.instanceMatrix.needsUpdate = true; m.castShadow = m !== heads; scene.add(m); });
  // colonial lanterns (type 0): a pyramid cap and finial over the glass, and a fluted foot at the base of the post
  { const L0 = lamps.filter(L => L.type === 0), capG = new THREE.ConeGeometry(.3, .26, 4, 1).rotateY(Math.PI / 4).translate(0, .13, 0), footG = new THREE.CylinderGeometry(.13, .2, .6, 8).translate(0, .3, 0);
    const caps = new THREE.InstancedMesh(capG, poleM, L0.length), feet = new THREE.InstancedMesh(footG, poleM, L0.length);
    L0.forEach((L, i) => { m4.compose(p.set(L.x, L.hy + .11, L.z), q.identity(), sc.set(1, 1, 1)); caps.setMatrixAt(i, m4); m4.compose(p.set(L.x, L.gy, L.z), q.identity(), sc.set(1, 1, 1)); feet.setMatrixAt(i, m4); });
    for (const m of [caps, feet]) { m.instanceMatrix.needsUpdate = true; m.castShadow = true; scene.add(m); } }
  // glow points
  const gp = new Float32Array(n * 3), gc = new Float32Array(n * 3), col = new THREE.Color();
  lamps.forEach((L, i) => { gp.set([L.x, L.hy - .1, L.z], i * 3); col.set(L.c); gc.set([col.r, col.g, col.b], i * 3); });
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(gp, 3)); gg.setAttribute('color', new THREE.BufferAttribute(gc, 3));
  const glowT = X.mkTex(X.radial([[0, 'rgba(255,255,255,1)'], [.12, 'rgba(255,240,210,.8)'], [.35, 'rgba(255,200,140,.18)'], [1, 'rgba(255,180,120,0)']]));
  NIGHT.fx.push(scene.add(new THREE.Points(gg, new THREE.PointsMaterial({ size: 3.2, map: glowT, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: false }))).children.at(-1));
  // cones
  const coneG = new THREE.CylinderGeometry(.2, 3.2, 1, 16, 1, true).translate(0, -.5, 0), coneM = new THREE.MeshBasicMaterial({ map: X.mkTex(X.coneTex()), transparent: true, opacity: .055, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffd6a0, side: THREE.DoubleSide });
  const cones = new THREE.InstancedMesh(coneG, coneM, n); let kc = 0;
  for (const L of lamps) { if (L.type > 1 && L.type !== 4) continue; m4.compose(p.set(L.x, L.hy - .2, L.z), q.identity(), sc.set(L.type === 1 ? 1.1 : .8, L.hy - L.gy - .2, L.type === 1 ? 1.1 : .8)); cones.setMatrixAt(kc++, m4); }
  cones.count = kc; scene.add(cones); NIGHT.fx.push(cones);
  // ground pools
  const poolT = X.mkTex(X.radial([[0, 'rgba(255,255,255,.9)'], [.4, 'rgba(255,255,255,.35)'], [1, 'rgba(255,255,255,0)']]));
  const all = [...lamps.map(L => ({ x: L.x, z: L.z, y: L.gy, r: L.type === 1 ? 9 : L.type === 3 ? 12 : 6, c: L.c, a: L.type === 2 ? .35 : .55 })), ...pools.map(P => ({ ...P, y: .16 }))];
  const pm = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: poolT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2 }), all.length);
  all.forEach((P, i) => { m4.compose(p.set(P.x, (P.y ?? .16) + .04, P.z), q.identity(), sc.set(P.r * 2, 1, P.r * 2)); pm.setMatrixAt(i, m4); col.set(P.c).multiplyScalar(P.a * .55); pm.setColorAt(i, col); });
  pm.instanceColor.needsUpdate = true; scene.add(pm); NIGHT.fx.push(pm);
}
/* ================= TIME OF DAY ================= */
let LAMPK = 1, DAY = 0, skyTex = null, envTex = null;
const SUNDIR = new THREE.Vector3(.467, .815, .344).normalize(), NIGHTDIR = MOONDIR.clone();
const TOD_N = { exp: 1.15, fog: 0x0d1424, fd: .0021, bg: 0x05070c, hs: 0x5068a0, hg: 0x2a2018, hi: .75, lc: 0x9fb4e8, li: .85, bl: .6, bt: .92, wall: .85, lh: 3 };
const TOD_D = { exp: .92, fog: 0xb4c2d2, fd: .0007, bg: 0x9fb8d4, hs: 0xcfe0f4, hg: 0x7a6a52, hi: 1.05, lc: 0xfff0d8, li: 3.1, bl: .18, bt: .98, wall: .05, lh: .25 };
function loadDayAssets() {
  if (skyTex) return Promise.resolve();
  const tl = new THREE.TextureLoader();
  const p1 = new Promise(r => tl.load('assets/tex/sky_day.jpg', t => { t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; skyTex = t; r(); }, undefined, () => r()));
  return p1.then(() => { if (skyTex) { const pm = new THREE.PMREMGenerator(renderer); envTex = pm.fromEquirectangular(skyTex).texture; pm.dispose(); } });
}
function applyTOD(day) {
  DAY = day ? 1 : 0; const T = day ? TOD_D : TOD_N;
  renderer.toneMappingExposure = T.exp; FOG.color.setHex(T.fog); FOG.density = T.fd;
  if (day && !window.__gsky) { const t = X.mkTex(X.ghibliSky()); t.mapping = THREE.EquirectangularReflectionMapping; window.__gsky = t; }
  scene.background = day ? (window.__gsky || skyTex) : new THREE.Color(T.bg);
  scene.environment = day ? envTex : null; scene.environmentIntensity = .55;
  hemi.color.setHex(T.hs); hemi.groundColor.setHex(T.hg); hemi.intensity = T.hi;
  moonL.color.setHex(T.lc); moonL.intensity = T.li; MOONDIR.copy(day ? SUNDIR : NIGHTDIR);
  bloom.strength = T.bl; bloom.threshold = T.bt; GRADE.uniforms.day.value = DAY;
  if (window.__CLOUDS) for (const c of window.__CLOUDS.children) { c.material.color.setHex(day ? 0xffffff : 0x2a3348); c.material.opacity = day ? .95 : .55; }
  for (const o of NIGHT.fx) o.visible = !day; for (const m of TREEMATS) { m.color.setHex(day ? 0xffffff : 0x9aa0a8); m.emissive.setHex(day ? 0x4a4a4a : 0); m.emissiveMap = day ? m.map : null; m.needsUpdate = true; }
  for (const M_ of MOUNT) { const [m, c, tn, far] = M_; if (day && !M_[4]) { const t = X.mkTex(X.mountains(!!far, true)); t.wrapS = THREE.RepeatWrapping; t.repeat.x = 2; M_[4] = t; } m.material.map = day ? M_[4] : tn; m.material.color.setHex(day ? 0xffffff : c); m.material.needsUpdate = true; }
  const M = CT.M; if (M.wall) M.wall.emissiveIntensity = T.wall; if (M.lampHead) M.lampHead.emissiveIntensity = T.lh;
  LAMPK = day ? 0 : 1;
  try { localStorage.setItem('umbral_tod', day ? 'd' : 'n'); } catch (e) { }
}
window.__TOD = applyTOD;
{ let d = true; try { d = localStorage.getItem('umbral_tod') !== 'n'; } catch (e) { } if (d) loadDayAssets().then(() => applyTOD(true)); }

// trees: crossed billboards (instanced)
function crossGeo(w, h) { const a = new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), b = a.clone().rotateY(Math.PI / 2); const g = new THREE.BufferGeometry(); const pa = [...a.attributes.position.array, ...b.attributes.position.array], na = [...a.attributes.normal.array, ...b.attributes.normal.array], ua = [...a.attributes.uv.array, ...b.attributes.uv.array]; const ia = [...a.index.array, ...[...b.index.array].map(i => i + 4)]; g.setAttribute('position', new THREE.Float32BufferAttribute(pa, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(na.map((v, i) => i % 3 === 1 ? .6 : v * .8), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(ua, 2)); g.setIndex(ia); return g; }
{
  const kinds = [['euc', 9, 18], ['molle', 8, 9], ['cipres', 3.6, 9]], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  kinds.forEach(([kind, w, h], ki) => {
    const list = trees.filter(t => t.k === ki); if (!list.length) return;
    const t = X.mkTex(X.treeTex(kind)); const mat = new THREE.MeshStandardMaterial({ map: t, alphaTest: .45, side: THREE.DoubleSide, roughness: 1, color: 0x9aa0a8 }); TREEMATS.push(mat);
    const im = new THREE.InstancedMesh(crossGeo(w, h), mat, list.length);
    im.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: t, alphaTest: .45 });
    list.forEach((tr, i) => { const y = Math.max(CT.hgt(tr.x, tr.z), .15); q.setFromAxisAngle(up, Math.random() * 3); m4.compose(p.set(tr.x, y - .2, tr.z), q, sc.setScalar(tr.s)); im.setMatrixAt(i, m4); });
    im.castShadow = true; im.receiveShadow = false; scene.add(im);
  });
  const st = X.mkTex(X.shrubTex()), sm = new THREE.MeshStandardMaterial({ map: st, alphaTest: .4, side: THREE.DoubleSide, roughness: 1, color: 0x8a8f80 }); TREEMATS.push(sm);
  const si = new THREE.InstancedMesh(crossGeo(2, 1.6), sm, shrubs.length);
  shrubs.forEach((s, i) => { q.setFromAxisAngle(up, Math.random() * 3); m4.compose(p.set(s.x, CT.hgt(s.x, s.z) - .1, s.z), q, sc.setScalar(s.s)); si.setMatrixAt(i, m4); }); scene.add(si);
  // water tanks
  const tk = new THREE.InstancedMesh(new THREE.CylinderGeometry(.6, .6, 1.3, 14).translate(0, .65, 0), CT.M.tank, tanks.length);
  tanks.forEach((t, i) => { m4.compose(p.set(t.x, t.y, t.z), q.identity(), sc.setScalar(1)); tk.setMatrixAt(i, m4); }); tk.castShadow = true; scene.add(tk);
  // parked cars
  const carG = new THREE.BoxGeometry(1.75, .75, 4.1).translate(0, .55, 0), cabG = new THREE.BoxGeometry(1.55, .6, 2.1).translate(0, 1.2, -.2);
  const carM = new THREE.MeshStandardMaterial({ roughness: .3, metalness: .5 }), glassM = new THREE.MeshStandardMaterial({ color: 0x0a0e14, roughness: .05, metalness: .9 });
  const cb = new THREE.InstancedMesh(carG, carM, parked.length), cc = new THREE.InstancedMesh(cabG, glassM, parked.length), cols = [0xb02a1e, 0xe8e4dc, 0x2a3a5a, 0x1a1a1a, 0x7a7a78, 0xd8b02a, 0x3a5a3a, 0x9a9a9a];
  parked.forEach((c, i) => { c.flip = Math.random() < .5 ? 1 : 0; q.setFromAxisAngle(up, c.r + c.flip * Math.PI); m4.compose(p.set(c.x, .02, c.z), q, sc.setScalar(1)); cb.setMatrixAt(i, m4); cc.setMatrixAt(i, m4); cb.setColorAt(i, new THREE.Color(pick(cols))); });
  cb.castShadow = cc.castShadow = true; cb.receiveShadow = true; scene.add(cb, cc);
  setTimeout(() => parkCars(scene, parked, CT, { motos: c => PARKED_MOTOS.push(c) }).then(() => { cb.visible = cc.visible = false; }).catch(e => console.warn('parked', e)), 0);
  // benches
  // proper park bench: cast-iron side frames + wooden slats (seat and reclined back)
  const BX = (w, h, d, x, y, z, rx = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); return g.translate(x, y, z); };
  const woodG = [], ironG = [];
  for (let k = 0; k < 4; k++) woodG.push(BX(1.9, .035, .095, 0, .44, -.19 + k * .115));             // seat slats
  for (let k = 0; k < 3; k++) woodG.push(BX(1.9, .09, .03, 0, .58 + k * .12, .25 + k * .03, -.22));   // back slats
  for (const sx of [-.82, .82]) {
    ironG.push(BX(.05, .42, .05, sx, .21, -.2), BX(.05, .42, .05, sx, .21, .2));                    // legs
    ironG.push(BX(.05, .05, .48, sx, .41, 0));                                                        // seat rail
    ironG.push(BX(.05, .5, .05, sx, .66, .27, -.22));                                                 // back post
    ironG.push(BX(.05, .04, .44, sx, .64, .02), BX(.045, .2, .045, sx, .54, -.19));                    // armrest + support
    ironG.push(BX(.045, .045, .42, sx, .08, 0));                                                      // foot bar
  }
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e2422, roughness: .45, metalness: .7 });
  const bmW = new THREE.InstancedMesh(mergeGeometries(woodG), CT.M.wood, benches.length), bmI = new THREE.InstancedMesh(mergeGeometries(ironG), ironMat, benches.length);
  benches.forEach((b, i) => { q.setFromAxisAngle(up, b.r + Math.PI / 2); m4.compose(p.set(b.x, CT.hgt(b.x, b.z), b.z), q, sc.set(1, 1, 1)); bmW.setMatrixAt(i, m4); bmI.setMatrixAt(i, m4); CT.addB({ x0: b.x - .4, z0: b.z - 1.05, x1: b.x + .4, z1: b.z + 1.05, h: .5, low: true }); });
  for (const bm of [bmW, bmI]) { bm.castShadow = bm.receiveShadow = true; scene.add(bm); }
  PROPS.ready.then(g => { if (g.some(G => G.k === 'bench')) bmW.visible = bmI.visible = false; });
}
const extraFlood = [];
// plaza fountain + monolith
const glyphT = X.mkTex(X.glyphTex()); glyphT.wrapT = THREE.RepeatWrapping;
function monolith(x, z, y) {
  const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.BoxGeometry(1.5, 7.2, 1.1).translate(0, 3.6, 0), new THREE.MeshStandardMaterial({ color: 0x050608, roughness: .12, metalness: .7, emissive: 0x46f0d2, emissiveMap: glyphT, emissiveIntensity: 1.2 }));
  m.castShadow = true; g.add(m); g.position.set(x, y, z); g.userData.m = m; scene.add(g); return g;
}
{
  const f = spots.fountain, st = CT.M.stone, g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.7, .9, 24), st); base.position.y = .6; const wat = new THREE.Mesh(new THREE.CircleGeometry(4.1, 24).rotateX(-Math.PI / 2), CT.M.water); wat.position.y = .95;
  const col = new THREE.Mesh(new THREE.CylinderGeometry(.5, .7, 3, 12), st); col.position.y = 2; const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.6, .6, .5, 16), st); bowl.position.y = 3.4;
  g.add(base, wat, col, bowl); g.position.set(f.x, 0, f.z); g.traverse(o => { o.castShadow = o.receiveShadow = true; }); scene.add(g);
}
// cathedral dressing: painted baroque facade + towers
{
  const K = spots.cathedral, fz = K.z, w = K.x1 - K.x0, Hc = K.H + 7;
  const ft = X.mkTex(X.cathedralFacade()); const fm = new THREE.MeshStandardMaterial({ map: ft, transparent: true, alphaTest: .5, roughness: .9, emissive: 0xffd8a8, emissiveMap: ft, emissiveIntensity: .22 });
  const f = new THREE.Mesh(new THREE.PlaneGeometry(w, Hc), fm); f.position.set((K.x0 + K.x1) / 2, Hc / 2, fz + .06); scene.add(f);
  const tt = X.mkTex(X.towerFace(false)), bt = X.mkTex(X.towerFace(true));
  const tm = new THREE.MeshStandardMaterial({ map: tt, roughness: .9, emissive: 0xffd8a8, emissiveMap: tt, emissiveIntensity: .18 }), bm = new THREE.MeshStandardMaterial({ map: bt, roughness: .9, emissive: 0xffd8a8, emissiveMap: bt, emissiveIntensity: .15 });
  for (const tx of [K.x0 - 6, K.x1 - 5]) {
    for (const [nx, nz, cx, cz, ry] of [[0, 1, tx + 5.5, fz + 1.06, 0], [-1, 0, tx - .06, fz - 5, -Math.PI / 2], [1, 0, tx + 11.06, fz - 5, Math.PI / 2]]) {
      const a = new THREE.Mesh(new THREE.PlaneGeometry(nz ? 11 : 12, 30), tm); a.position.set(cx, 15, cz); a.rotation.y = ry; scene.add(a);
      const b = new THREE.Mesh(new THREE.PlaneGeometry(9, 7), bm); b.position.set(nz ? tx + 5.5 : (nx < 0 ? tx + .94 : tx + 10.06), 33.5, nz ? fz + .06 : fz - 5); b.rotation.y = ry; scene.add(b);
    }
    // dome cap + cross
    const d = new THREE.Mesh(new THREE.SphereGeometry(3.6, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), CT.M.tile); d.position.set(tx + 5.5, 37.6, fz - 5); d.castShadow = true; scene.add(d);
    const cr = new THREE.Mesh(new THREE.BoxGeometry(.18, 2.2, .18), CT.M.dark); cr.position.set(tx + 5.5, 42, fz - 5); const cr2 = new THREE.Mesh(new THREE.BoxGeometry(1.1, .16, .16), CT.M.dark); cr2.position.set(tx + 5.5, 42.4, fz - 5); scene.add(cr, cr2);
  }
  extraFlood.push({ x: (K.x0 + K.x1) / 2, z: fz + 10, y: 6, c: 0xffd8a0, i: 160, dist: 45 });
}
const mono1 = monolith(spots.mono1.x, spots.mono1.z, .16);
CT.addB({ x0: spots.mono1.x - .8, z0: spots.mono1.z - .6, x1: spots.mono1.x + .8, z1: spots.mono1.z + .6, h: 7 });
const mono2 = monolith(spots.mono2.x, spots.mono2.z, spots.mirador.y - 7.4); mono2.userData.grow = 0;
extraFlood.push({ x: spots.mirador.x - 4, z: spots.mirador.z - 4, y: spots.mirador.y + 9, c: 0xa8c4ff, i: 110, dist: 50 });
const monoLights = [{ x: spots.mono1.x, z: spots.mono1.z, y: 3, c: 0x46f0d2, pri: 3, i: 60 }, { x: spots.mono2.x, z: spots.mono2.z, y: spots.mirador.y + 3, c: 0x46f0d2, pri: 3, i: 0 }];

// fires (barricades)
const fireT = X.mkTex(X.radial([[0, 'rgba(255,250,220,1)'], [.25, 'rgba(255,190,80,.9)'], [.6, 'rgba(220,80,20,.35)'], [1, 'rgba(120,20,0,0)']]));
const smokeT = X.mkTex(X.smokeTex());
const fireFX = [];
{
  const tireG = new THREE.TorusGeometry(.42, .17, 6, 14).rotateX(Math.PI / 2), tm = new THREE.MeshStandardMaterial({ color: 0x0b0b0b, roughness: .8 });
  for (const f of fires) {
    const g = new THREE.Group(); for (let i = 0; i < 9; i++) { const t = new THREE.Mesh(tireG, tm); t.position.set(rnd(-.9, .9), .15 + (i % 3) * .3, rnd(-.9, .9)); t.rotation.z = rnd(-.4, .4); t.castShadow = true; g.add(t); }
    // debris: stones, planks
    for (let i = 0; i < 10; i++) { const s = new THREE.Mesh(new THREE.DodecahedronGeometry(rnd(.15, .35)), CT.M.stone); s.position.set(rnd(-4, 4), .2, rnd(-2.5, 2.5)); g.add(s); }
    g.position.set(f.x, .02, f.z); scene.add(g);
    const fl = []; for (let i = 0; i < 5; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: fireT, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, color: 0xffa040 })); s.position.set(f.x + rnd(-.5, .5), 1.2, f.z + rnd(-.5, .5)); scene.add(s); fl.push(s); }
    const sm = []; for (let i = 0; i < 8; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeT, depthWrite: false, transparent: true, color: 0x2a2624, opacity: .5 })); s.userData.t = i / 8; scene.add(s); sm.push(s); }
    fireFX.push({ f, fl, sm });
  }
}

/* ================= INTERIORS ================= */
const interiors = []; // {x0,z0,x1,z1, roof: Object3D[], lights:[] }
const IW = (z, b) => { const t = X.mkTex(X.interiorWall(z, b), { rep: true }); return new THREE.MeshStandardMaterial({ map: t, roughness: .95 }); };
const MI = { wall: IW('#2f5a86', '#e6dcc6'), wall2: IW('#7a3424', '#e2c78e'), floor: new THREE.MeshStandardMaterial({ map: X.mkTex(X.floorTiles(), { rep: true }), roughness: .55 }), ceil: new THREE.MeshStandardMaterial({ map: X.mkTex(X.ceilingBeams(), { rep: true }), roughness: 1 }), wood: CT.M.wood, books: new THREE.MeshStandardMaterial({ map: X.mkTex(X.books(), { rep: true }), roughness: .9 }) };
function boxMesh(x0, y0, z0, x1, y1, z1, mat, s = 3.4, cast = true) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); const uv = g.attributes.uv, p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < uv.count; i++) { const x = p.getX(i) + (x0 + x1) / 2, y = p.getY(i) + (y0 + y1) / 2, z = p.getZ(i) + (z0 + z1) / 2, nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)); if (ny > .5) uv.setXY(i, x / s, z / s); else if (nx > .5) uv.setXY(i, z / s, y / s); else uv.setXY(i, x / s, y / s); }
  const m = new THREE.Mesh(g, mat); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.castShadow = cast; m.receiveShadow = true; scene.add(m); return m;
}
// generic room builder: walls as segments [x0,z0,x1,z1] in local coords with door gaps already split
function wallSeg(ox, oz, a, mat, H) { const [x0, z0, x1, z1] = a; boxMesh(ox + x0, .15, oz + z0, ox + x1, .15 + H, oz + z1, mat); CT.addB({ x0: ox + x0, z0: oz + z0, x1: ox + x1, z1: oz + z1, h: H }); }
const casa = spots.casa, CX = casa.x0, CZ = casa.z0, CH_ = 3.4, th = .3;
const casaInt = { x0: CX, z0: CZ, x1: CX + 20, z1: CZ + 17, roof: [], H: CH_ };
{
  const W = MI.wall;
  // exterior (north wall has door 8.6-10.4)
  for (const s of [[0, 0, 8.6, th], [10.4, 0, 20, th], [0, 17 - th, 20, 17], [0, 0, th, 17], [20 - th, 0, 20, 17]]) wallSeg(CX, CZ, s, W, CH_);
  // front door: lintel above the opening and a wooden door hinged on the left jamb; it swings in when someone comes close
  boxMesh(CX + 8.6, 2.35, CZ, CX + 10.4, CH_ + .15, CZ + th, W);
  { const dm = new THREE.MeshStandardMaterial({ color: 0x6a3f22, roughness: .7 }), fr = new THREE.MeshStandardMaterial({ color: 0x3a2414, roughness: .8 }), mt = new THREE.MeshStandardMaterial({ color: 0xb8a070, metalness: .8, roughness: .35 });
    const piv = new THREE.Group(); piv.position.set(CX + 8.62, .16, CZ + th * .5); scene.add(piv);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.74, 2.17, .07), dm); leaf.position.set(.87, 1.085, 0); leaf.castShadow = true; leaf.receiveShadow = true; piv.add(leaf);
    for (const [y, h] of [[.55, .8], [1.55, .8]]) for (const sz of [-.045, .045]) { const pn = new THREE.Mesh(new THREE.BoxGeometry(1.3, h * .82, .02), fr); pn.position.set(.87, y, sz); piv.add(pn); }
    for (const sz of [-.06, .06]) { const kn = new THREE.Mesh(new THREE.SphereGeometry(.035, 10, 8), mt); kn.position.set(1.58, 1.02, sz); piv.add(kn); }
    for (const [x0, x1, y1] of [[8.5, 8.62, 2.35], [10.38, 10.5, 2.35]]) boxMesh(CX + x0, .16, CZ - .03, CX + x1, y1, CZ + th + .03, fr);
    boxMesh(CX + 8.5, 2.33, CZ - .03, CX + 10.5, 2.45, CZ + th + .03, fr);
    stylize(piv);
    casaInt.door = { piv, a: 0, x: CX + 9.5, z: CZ + th * .5, open: false, col: CT.addB({ x0: CX + 8.6, z0: CZ - .02, x1: CX + 10.4, z1: CZ + th + .02, h: 2.3, door: 1 }) || null }; }
  // interior partitions
  for (const s of [[8.5, th, 8.5 + .2, 7], [10.3, th, 10.5, 7], // zaguán
    [th, 7, 5, 7.2], [6.4, 7, 8.7, 7.2], [10.3, 7, 13, 7.2], [14.4, 7, 20 - th, 7.2], // sala / dormitorio south walls
    [th, 11, 4, 11.2], [5.4, 11, 14, 11.2], [15.4, 11, 20 - th, 11.2], [10, 11.2, 10.2, 17 - th]]) wallSeg(CX, CZ, s, W, CH_);
  // floor
  const fl = boxMesh(CX, 0, CZ, CX + 20, .16, CZ + 17, MI.floor, 2.5, false);
  // ceilings (rooms only, patio open)
  for (const [x0, z0, x1, z1] of [[0, 0, 20, 7.2], [0, 11, 20, 17]]) casaInt.roof.push(boxMesh(CX + x0, CH_ + .15, CZ + z0, CX + x1, CH_ + .3, CZ + z1, MI.ceil, 3));
  // tile roof over it
  const rt = new THREE.Group(); const tileM = CT.M.tile;
  for (const [z0, z1, dir] of [[-.8, 7.4, -1], [10.8, 17.8, 1]]) { const w = 21.6, d = z1 - z0, rh = 1.6, gq = new THREE.PlaneGeometry(w, Math.hypot(d, rh)); const uv = gq.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 1.7, uv.getY(i) * Math.hypot(d, rh) / 1.7); const m = new THREE.Mesh(gq, tileM); m.rotation.x = -Math.PI / 2 + Math.atan2(rh, d) * (dir < 0 ? -1 : 1); m.position.set(CX + 10, CH_ + .3 + rh / 2, CZ + (z0 + z1) / 2); m.castShadow = true; rt.add(m); }
  scene.add(rt); casaInt.roof.push(rt);
  // exterior facade overlay (colonial door frame + windows) using painted planes
  const fac = document.createElement('canvas'); fac.width = 1024; fac.height = 180; const g = fac.getContext('2d');
  g.fillStyle = '#d9cdb0'; g.fillRect(0, 0, 1024, 180); X.blotch(g, 0, 0, 1024, 180, 40, 10, 60, .08); g.fillStyle = '#2f5a86'; g.fillRect(0, 130, 1024, 50);
  for (const wx of [140, 300, 690, 850]) { g.fillStyle = '#1a2a36'; g.fillRect(wx, 30, 70, 84); g.strokeStyle = '#2f5a3a'; g.lineWidth = 8; g.strokeRect(wx - 4, 26, 78, 92); g.strokeStyle = '#111'; g.lineWidth = 3; for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(wx + i * 12, 30); g.lineTo(wx + i * 12, 114); g.stroke(); } g.fillStyle = 'rgba(255,190,110,.55)'; g.fillRect(wx + 3, 34, 64, 76); }
  g.fillStyle = '#6a4426'; g.fillRect(440, 8, 144, 4); g.strokeStyle = '#ece4d2'; g.lineWidth = 10; g.strokeRect(436, 6, 152, 178);
  const fm = new THREE.Mesh(new THREE.PlaneGeometry(20, CH_), new THREE.MeshStandardMaterial({ map: X.mkTex(fac), transparent: true, roughness: .9 }));
  fm.material.map.colorSpace = THREE.SRGBColorSpace; fm.rotation.y = Math.PI; fm.position.set(CX + 10, .15 + CH_ / 2, CZ - .01); scene.add(fm);
  // holes: make door region transparent
  g.clearRect(443, 12, 138, 168); fm.material.map.needsUpdate = true;
  // furniture: sala (west front room) TV, sofa; dormitorio ropero + bed; cocina table, stove; study desk + photos; patio plant
  const FW = (x0, z0, x1, z1, h, mat = MI.wood, y0 = .16, model = null) => { const bm = boxMesh(CX + x0, y0, CZ + z0, CX + x1, y0 + h, CZ + z1, mat, 1, true); if (model) furnish(scene, model.id, { x: CX + (x0 + x1) / 2, z: CZ + (z0 + z1) / 2, y: y0, ry: model.ry || 0, fit: model.fit === false ? null : [x1 - x0, z1 - z0] }, () => { bm.visible = false; }); CT.addB({ x0: CX + x0, z0: CZ + z0, x1: CX + x1, z1: CZ + z1, h: h + y0, low: h < 1.2 }); };
  const darkM = new THREE.MeshStandardMaterial({ color: 0x6a645a, roughness: .45, metalness: .35 }), sofaM = new THREE.MeshStandardMaterial({ color: 0x6a2a24, roughness: .95 }), bedM = new THREE.MeshStandardMaterial({ map: X.mkTex(X.stripes('#b8322a', '#2c5f8a', 10), { rep: true }), roughness: 1 });
  FW(.4, 1.2, 1.2, 4.4, .7); FW(.5, 2, 1.0, 3.4, .55, darkM, .86); // TV table + TV
  const tvS = new THREE.Mesh(new THREE.PlaneGeometry(1.2, .45), new THREE.MeshBasicMaterial({ color: 0x5a9aaa })); tvS.rotation.y = Math.PI / 2; tvS.position.set(CX + 1.01, 1.12, CZ + 2.7); scene.add(tvS); casaInt.tv = tvS;
  FW(4.6, 1.2, 6.2, 4.6, .8, sofaM, .16, { id: 'Sofa_01', ry: -Math.PI / 2 }); FW(2.4, 5.4, 4.6, 6.6, .45, MI.wood, .16, { id: 'small_wooden_table_01' }); // sofa, coffee table
  FW(17.6, .6, 19.6, 2.4, 2.4, MI.wood, .16, { id: 'painted_wooden_cabinet', ry: -Math.PI / 2 }); // ropero
  FW(12, 3.6, 15, 6.6, .55, bedM); FW(11, .6, 12, 1.4, .7);
  FW(.5, 12, 3.2, 13.2, .9, darkM, .16, { id: 'electric_stove', ry: Math.PI / 2 }); { const cc = X.cv(256, 128), g = cc.getContext('2d'); g.fillStyle = '#e9dcc0'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#5a8a7a'; g.fillRect(0, 0, 256, 16); g.strokeStyle = '#8a7458'; g.lineWidth = 4; g.strokeRect(14, 26, 104, 92); g.strokeRect(138, 26, 104, 92); g.fillStyle = '#6a5a44'; g.fillRect(104, 66, 6, 18); g.fillRect(146, 66, 6, 18);
    FW(.5, 15, 1.6, 16.6, .9, new THREE.MeshStandardMaterial({ map: X.mkTex(cc), roughness: .8 })); } FW(4, 13.4, 7, 15, .78, MI.wood, .16, { id: 'WoodenTable_01' }); // stove, counter, table
  for (const [cx, cz, r] of [[4.9, 13, 0], [6.1, 13, 0], [4.9, 15.4, Math.PI], [6.1, 15.4, Math.PI]]) furnish(scene, 'plastic_monobloc_chair_01', { ct: CT, x: CX + cx, z: CZ + cz, y: .16, ry: r, fit: [.55, .55] });
  furnish(scene, 'pot_enamel_01', { x: CX + 1.4, z: CZ + 12.4, y: 1.06, scale: 1 });
  FW(16, 15.6, 19.6, 16.6, .78, MI.wood, .16, { id: 'WoodenTable_02', ry: Math.PI }); FW(11, 11.6, 11.6, 16.4, 2.2, MI.books, .16, { id: 'wooden_bookshelf_worn', ry: Math.PI / 2 }); // desk, bookshelf
  furnish(scene, 'plastic_monobloc_chair_01', { ct: CT, x: CX + 17.8, z: CZ + 15, y: .16, ry: Math.PI, fit: [.55, .55] });
  // patio: pot plant + small lights
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(.5, .35, .7, 12), new THREE.MeshStandardMaterial({ color: 0x8a4a2a })); pot.position.set(CX + 15, .5, CZ + 9); scene.add(pot); furnish(scene, 'planter_pot_clay', { x: CX + 15, z: CZ + 9, y: .16, fit: [1.1, 1.1] }, () => { pot.visible = false; });
  trees.push({ x: CX + 15, z: CZ + 9, s: .25, k: 1 });
  CT.addB({ x0: CX + 14.5, z0: CZ + 8.5, x1: CX + 15.5, z1: CZ + 9.5, h: .9, low: true });
  casaInt.lights = [{ x: CX + 4, z: CZ + 3.5, y: 3, c: 0xffb070, i: 6 }, { x: CX + 15, z: CZ + 3.5, y: 3, c: 0xffb070, i: 5 }, { x: CX + 4, z: CZ + 14, y: 3, c: 0xffe4c4, i: 4.5 }, { x: CX + 15, z: CZ + 14, y: 3, c: 0xffb070, i: 7 }, { x: CX + 9.5, z: CZ + 9, y: 3, c: 0xffc080, i: 5 }];
  interiors.push(casaInt);
}
// professor's office (faculty building)
const fac = spots.faculty, FX0 = fac.x0, FZ0 = fac.z0, FH = 3.6;
const facInt = { x0: FX0, z0: FZ0, x1: fac.x1, z1: fac.z1, roof: [], H: FH };
{
  const W = MI.wall2, w = fac.x1 - fac.x0, d = fac.z1 - fac.z0;
  for (const s of [[0, 0, w, th], [0, 0, th, d], [w - th, 0, w, d], [0, d - th, w / 2 - 1, d], [w / 2 + 1, d - th, w, d], [10, th, 10.2, d - 4], [10, d - 2.6, 10.2, d - th]]) wallSeg(FX0, FZ0, s, W, FH);
  boxMesh(FX0, 0, FZ0, fac.x1, .16, fac.z1, MI.floor, 2.5, false);
  facInt.roof.push(boxMesh(FX0, FH + .15, FZ0, fac.x1, FH + .5, fac.z1, MI.ceil, 3));
  const up = boxMesh(FX0, FH + .5, FZ0, fac.x1, FH * 2.2, fac.z1, CT.M.conc, 4); facInt.roof.push(up);
  const FW = (x0, z0, x1, z1, h, mat = MI.wood, model = null) => { const bm = boxMesh(FX0 + x0, .16, FZ0 + z0, FX0 + x1, .16 + h, FZ0 + z1, mat, 1); if (model) furnish(scene, model.id, { x: FX0 + (x0 + x1) / 2, z: FZ0 + (z0 + z1) / 2, y: .16, ry: model.ry || 0, fit: [x1 - x0, z1 - z0] }, () => { bm.visible = false; }); CT.addB({ x0: FX0 + x0, z0: FZ0 + z0, x1: FX0 + x1, z1: FZ0 + z1, h, low: h < 1.2 }); };
  FW(th, th, 9.8, .9, 2.6, MI.books); FW(th, 1, .9, 8, 2.6, MI.books); FW(3, 4, 6.5, 5.4, .8, MI.wood, { id: 'WoodenTable_02' }); furnish(scene, 'plastic_monobloc_chair_01', { ct: CT, x: FX0 + 4.8, z: FZ0 + 3.5, y: .16, ry: 0, fit: [.55, .55] }); FW(10.4, th, w - th, .9, 2.6, MI.books);
  facInt.lights = [{ x: FX0 + 5, z: FZ0 + 6, y: 3.2, c: 0xffd8a0, i: 10 }, { x: FX0 + 17, z: FZ0 + 6, y: 3.2, c: 0xe8f0ff, i: 6 }];
  spots.profDesk = { x: FX0 + 4.8, z: FZ0 + 3.4 }; spots.facDoor = { x: FX0 + w / 2, z: fac.z1 + 1 };
  interiors.push(facInt);
}
// kiosk + posters near plaza
const plaza = spots.plaza;
{
  const k = new THREE.Group(), km = new THREE.MeshStandardMaterial({ color: 0x2a4a3a, roughness: .6 });
  const b = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.2, 1.6), km); b.position.y = 1.25; const r = new THREE.Mesh(new THREE.BoxGeometry(3, .12, 2.2), km); r.position.y = 2.45;
  const pc = document.createElement('canvas'); pc.width = 256; pc.height = 128; const g = pc.getContext('2d'); g.fillStyle = '#e8e2d2'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#111'; g.font = 'bold 22px serif'; g.fillText('EL CORREO ANDINO', 18, 28); g.font = 'bold 16px sans-serif'; g.fillText('PERIODISTA REAPARECE', 18, 54); g.fillText('TRAS 48 HORAS', 18, 74); g.fillStyle = '#6a6a6a'; g.fillRect(170, 40, 70, 70); for (let i = 0; i < 6; i++) g.fillRect(18, 86 + i * 6, 140, 2);
  const np = new THREE.Mesh(new THREE.PlaneGeometry(1.6, .8), new THREE.MeshStandardMaterial({ map: X.mkTex(pc), emissive: 0xffffff, emissiveMap: X.mkTex(pc), emissiveIntensity: .25 })); np.position.set(0, 1.4, .81);
  k.add(b, r, np); k.position.set(plaza.x1 - 6, .16, plaza.z1 - 6); k.rotation.y = Math.PI; k.traverse(o => o.castShadow = true); scene.add(k); spots.kiosk = { x: plaza.x1 - 6, z: plaza.z1 - 7.4 };
  CT.addB({ x0: plaza.x1 - 7.3, z0: plaza.z1 - 6.9, x1: plaza.x1 - 4.7, z1: plaza.z1 - 5.1, h: 2.4 });
  lampsExtra(plaza.x1 - 6, plaza.z1 - 7.5, 2.3, 0xfff0d0);
  // posters wall
  const po = document.createElement('canvas'); po.width = 512; po.height = 256; const q = po.getContext('2d'); q.fillStyle = '#00000000'; q.clearRect(0, 0, 512, 256);
  const posters = [['¡PARO REGIONAL\nINDEFINIDO!', '#d8c03a'], ['PREFECTO:\n¿DÓNDE ESTÁN\nLOS DESAPARECIDOS?', '#e8e2d2'], ['¡PARO!', '#c83a2a'], ['¿QUIÉN ES?', '#f0ece0']];
  posters.forEach(([t, c], i) => { q.save(); q.translate(20 + i * 122, 30 + (i % 2) * 18); q.rotate((i - 1.5) * .04); q.fillStyle = c; q.fillRect(0, 0, 110, 150); q.fillStyle = '#111'; q.font = 'bold 15px Impact, sans-serif'; t.split('\n').forEach((l, j) => q.fillText(l, 6, 28 + j * 20, 98)); if (i === 3) { q.font = '11px serif'; ['El prefecto volvió', 'de Lima hace un mes.', 'No come, no duerme,', 'no se equivoca.'].forEach((l, j) => q.fillText(l, 6, 56 + j * 15)); } q.restore(); });
  const pm = new THREE.Mesh(new THREE.PlaneGeometry(5, 2.5), new THREE.MeshStandardMaterial({ map: X.mkTex(po), transparent: true, roughness: .9, polygonOffset: true, polygonOffsetFactor: -4 }));
  // find a wall: first building facing plaza on west side → place on the portal block, on its wall facing east at plaza.x0 - 10 approx; fallback freestanding board
  const wx = plaza.x0 - 1.0, wz = plaza.cz + 26;
  const board = new THREE.Mesh(new THREE.BoxGeometry(.2, 2.8, 5.4), new THREE.MeshStandardMaterial({ color: 0x5a5048, roughness: .9 })); board.position.set(wx - .15, 1.6, wz); board.castShadow = true; scene.add(board);
  pm.position.set(wx - .03, 1.7, wz); pm.rotation.y = Math.PI / 2; scene.add(pm); spots.posters = { x: wx + 1, z: wz };
  CT.addB({ x0: wx - .3, z0: wz - 2.7, x1: wx, z1: wz + 2.7, h: 3 });
  // emoliente cart
  const cart = new THREE.Group(); const cb = new THREE.Mesh(new THREE.BoxGeometry(1.8, .9, 1), new THREE.MeshStandardMaterial({ color: 0x2a6a9a, roughness: .5 })); cb.position.y = .9; const um = new THREE.Mesh(new THREE.ConeGeometry(1.4, .5, 12, 1, true), new THREE.MeshStandardMaterial({ map: X.mkTex(X.stripes('#c8322a', '#e8e2d2', 12), { rep: true }), side: THREE.DoubleSide })); um.position.y = 2.6;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 2.4), CT.M.dark); pole.position.y = 1.4; cart.add(cb, um, pole); cart.position.set(plaza.x0 + 10, .16, plaza.z1 - 5); cart.traverse(o => o.castShadow = true); scene.add(cart);
  spots.cart = { x: plaza.x0 + 10, z: plaza.z1 - 6.3 }; CT.addB({ x0: plaza.x0 + 9.1, z0: plaza.z1 - 5.5, x1: plaza.x0 + 10.9, z1: plaza.z1 - 4.5, h: 1.4 });
  lampsExtra(plaza.x0 + 10, plaza.z1 - 5, 2.2, 0xffd890);
  // uni notice board
  const bb = spots.board, nb = document.createElement('canvas'); nb.width = 256; nb.height = 160; const n = nb.getContext('2d'); n.fillStyle = '#6a4a2a'; n.fillRect(0, 0, 256, 160); n.fillStyle = '#b89a6a'; n.fillRect(8, 8, 240, 144);
  for (let i = 0; i < 7; i++) { n.save(); n.translate(14 + (i % 4) * 58, 14 + Math.floor(i / 4) * 68); n.rotate(rnd(-.08, .08)); n.fillStyle = pick(['#f0ece0', '#e8d890', '#e0e8f0']); n.fillRect(0, 0, 52, 60); n.fillStyle = '#333'; for (let j = 0; j < 6; j++) n.fillRect(5, 8 + j * 8, 40, 2); n.restore(); }
  n.fillStyle = '#b01010'; n.font = 'bold 10px sans-serif'; n.fillText('NO ES EL DR. SALAS', 140, 140);
  const nbm = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.6, .12), [CT.M.wood, CT.M.wood, CT.M.wood, CT.M.wood, new THREE.MeshStandardMaterial({ map: X.mkTex(nb) }), CT.M.wood]); nbm.position.set(bb.x, 1.6, bb.z); nbm.castShadow = true; scene.add(nbm);
  lampsExtra(bb.x, bb.z + 1.5, 2.8, 0xe8f0ff);
  // market stalls (simple)
  const mk = spots.mercado, stallM = [0xc83a2a, 0x2a6a9a, 0xd8a02a, 0x3a7a4a].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: .8 }));
  const prod = [0xd8c050, 0x8a3a2a, 0x5a8a3a, 0xe8e2d2, 0xa06a3a];
  for (const k of Object.keys(spots).filter(k => k.startsWith('stall'))) { const s = spots[k], g2 = new THREE.Group(); const t = new THREE.Mesh(new THREE.BoxGeometry(4.2, .9, 2.2), MI.wood); t.position.y = .6; g2.add(t); const roof = new THREE.Mesh(new THREE.BoxGeometry(4.6, .06, 2.8), pick(stallM)); roof.position.y = 2.4; g2.add(roof);
    for (let i = 0; i < 6; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(rnd(.2, .35), 6, 5), new THREE.MeshStandardMaterial({ color: pick(prod), roughness: .9 })); p.position.set(-1.6 + i * .64, 1.15, rnd(-.5, .5)); p.scale.y = .7; g2.add(p); }
    for (const sx of [-2.1, 2.1]) for (const sz of [-1.2, 1.2]) { const pp = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 2.3), CT.M.dark); pp.position.set(sx, 1.25, sz); g2.add(pp); }
    g2.position.set(s.x, .16, s.z); g2.traverse(o => { o.castShadow = true; o.receiveShadow = true; }); scene.add(g2); }
}

/* ================= DRESSING: wall art, furniture, street props, cables, moths ================= */
const FONT_ART = [];
document.fonts && Promise.all(['40px Caveat', '20px "Old Standard TT"', '20px VT323', '20px "Special Elite"'].map(f => document.fonts.load(f))).then(() => { for (const [t, gen] of FONT_ART) { t.image = gen(); t.needsUpdate = true; } for (const k in ART) delete ART[k]; }).catch(() => { });
function artPlane(cnv, w, h, x, y, z, ry, frame = 0x3a2614, glow = .18) {
  const gen = typeof cnv === 'function' ? cnv : null; if (gen) cnv = gen(); const t = X.mkTex(cnv); if (gen) FONT_ART.push([t, gen]); t.anisotropy = 4; const grp = new THREE.Group();
  if (frame !== null) { const fr = new THREE.Mesh(new THREE.BoxGeometry(w + .1, h + .1, .05), new THREE.MeshStandardMaterial({ color: frame, roughness: .5, metalness: .2 })); fr.position.z = -.02; grp.add(fr); }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: .8, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: glow })); m.position.z = .01; grp.add(m);
  grp.position.set(x, y, z); grp.rotation.y = ry; scene.add(grp); return grp;
}
{
  // casa
  const FW2 = (x0, z0, x1, z1, h, mat = MI.wood, y0 = .16) => { boxMesh(CX + x0, y0, CZ + z0, CX + x1, y0 + h, CZ + z1, mat, 1, true); CT.addB({ x0: CX + x0, z0: CZ + z0, x1: CX + x1, z1: CZ + z1, h: h + y0, low: h < 1.2 }); };
  artPlane(A.virgen, .9, 1.2, CX + 2.6, 1.95, CZ + 6.97, Math.PI, 0xb08a30, .25);
  artPlane(A.tapiz, 2.2, 1.1, CX + 13.5, 1.95, CZ + .33, 0, null, .15);
  artPlane(A.fotoTatarabuelo, .5, .65, CX + 17.2, 1.75, CZ + 16.67, Math.PI, 0x2a1a0e, .2);
  artPlane(() => A.vhsFrame(0), .5, .38, CX + 18.5, 1.6, CZ + 16.67, Math.PI, 0xd8c8a8, .2);
  artPlane(A.calendario, .45, .66, CX + .33, 1.75, CZ + 14, Math.PI / 2, null, .2);
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.8), new THREE.MeshStandardMaterial({ map: X.mkTex(A.tapiz()), roughness: 1 })); rug.rotation.x = -Math.PI / 2; rug.position.set(CX + 3.5, .172, CZ + 4.2); rug.receiveShadow = true; scene.add(rug);
  const sofaM = new THREE.MeshStandardMaterial({ color: 0x6a2a24, roughness: .95 }), potM = new THREE.MeshStandardMaterial({ color: 0x3a3a3e, roughness: .4, metalness: .6 }), clayM = new THREE.MeshStandardMaterial({ color: 0x9a4a2a, roughness: .9 });
  for (const [x, z] of [[4.2, 12.75], [6.2, 12.75], [4.2, 15.1], [6.2, 15.1]]) FW2(x, z, x + .55, z + .55, .48, MI.wood);
  FW2(7.4, 11.25, 9.6, 11.85, 1.95, MI.wood); FW2(6.6, 5.0, 7.6, 6.0, .75, sofaM);
  for (const [x, z, r, m] of [[1.2, 12.5, .22, potM], [2.3, 12.6, .18, potM], [7.9, 11.55, .12, clayM], [8.4, 11.55, .14, clayM], [9.0, 11.55, .1, clayM], [5.5, 14.2, .16, clayM]]) { const top = z < 12 ? 2.11 : z > 14 ? .94 : 1.06; const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r * .85, r * 1.3, 12), m); c.position.set(CX + x, top + r * .65, CZ + z); c.castShadow = true; scene.add(c); }
  // professor's office
  const d = fac.z1 - fac.z0;
  artPlane(A.pizarra, 3.4, 1.7, FX0 + 9.97, 1.85, FZ0 + (d - 4) / 2, -Math.PI / 2, 0x4a3a2a, .3);
  const globe = new THREE.Mesh(new THREE.SphereGeometry(.2, 16, 12), new THREE.MeshStandardMaterial({ map: X.mkTex(A.tapiz()), roughness: .5 })); globe.position.set(FX0 + 3.4, 1.32, FZ0 + 4.5); globe.rotation.z = .4; scene.add(globe);
  const lampM = new THREE.Mesh(new THREE.ConeGeometry(.16, .2, 12, 1, true), new THREE.MeshStandardMaterial({ color: 0x2a5a3a, emissive: 0xffd8a0, emissiveIntensity: .6, side: THREE.DoubleSide })); lampM.position.set(FX0 + 6.1, 1.3, FZ0 + 4.4); scene.add(lampM);
  for (let i = 0; i < 5; i++) { const pp = new THREE.Mesh(new THREE.PlaneGeometry(.3, .4), new THREE.MeshStandardMaterial({ color: 0xe8e2d2, roughness: 1 })); pp.rotation.set(-Math.PI / 2, 0, rnd(-.6, .6)); pp.position.set(FX0 + rnd(3.6, 5.8), .965 + i * .002, FZ0 + rnd(4.2, 5.2)); scene.add(pp); }
  // street: police barriers around Monolito I (gap on the south side)
  const m1 = spots.mono1, vt = X.mkTex(A.vallaTex()), vM = new THREE.MeshStandardMaterial({ map: vt, alphaTest: .5, side: THREE.DoubleSide, roughness: .6, metalness: .4 }), vG = new THREE.PlaneGeometry(2.2, 1.1);
  const HS = 5.4;
  for (const [ax, sgn] of [['x', -1], ['x', 1], ['z', -1], ['z', 1]]) for (let i = 0; i < 5; i++) {
    const t = -HS + 1.1 + i * 2.15; if (ax === 'z' && sgn === 1 && (i === 2)) continue;
    const x = ax === 'x' ? m1.x + sgn * HS : m1.x + t, z = ax === 'z' ? m1.z + sgn * HS : m1.z + t, y = groundY0(x, z);
    const b = new THREE.Mesh(vG, vM); b.position.set(x, y + .58, z); b.rotation.y = ax === 'x' ? Math.PI / 2 : 0; b.castShadow = true; scene.add(b);
    CT.addB(ax === 'x' ? { x0: x - .12, z0: z - 1.08, x1: x + .12, z1: z + 1.08, h: y + 1.05, low: true } : { x0: x - 1.08, z0: z - .12, x1: x + 1.08, z1: z + .12, h: y + 1.05, low: true });
  }
  // beer-crate stacks by the market stalls (climbable / vaultable)
  const crM = new THREE.MeshStandardMaterial({ map: X.mkTex(A.crateTex()), roughness: .7 });
  for (const k of Object.keys(spots).filter(k => k.startsWith('stall'))) { const s0 = spots[k]; for (const [dx, dz, hh] of [[2.9, .3, .9], [2.9, -.6, .45]]) { const x = s0.x + dx, z = s0.z + dz, y = groundY0(x, z); const c = new THREE.Mesh(new THREE.BoxGeometry(.8, hh, .7), crM); c.position.set(x, y + hh / 2, z); c.castShadow = c.receiveShadow = true; scene.add(c); CT.addB({ x0: x - .4, z0: z - .35, x1: x + .4, z1: z + .35, h: y + hh, low: true }); } }
  // concrete barricades by the tyre fires
  const conc = CT.M.conc || new THREE.MeshStandardMaterial({ color: 0x8a8a84 });
  for (const f of CT.fires) for (const sx of [-3.4, 3.4]) { const x = f.x + sx, z = f.z + 2.6, y = groundY0(x, z); const c = new THREE.Mesh(new THREE.BoxGeometry(2, .8, .6), conc); c.position.set(x, y + .4, z); c.castShadow = c.receiveShadow = true; scene.add(c); CT.addB({ x0: x - 1, z0: z - .3, x1: x + 1, z1: z + .3, h: y + .8, low: true }); }
  // sagging power/phone cables between street lamps
  const PZ = spots.plaza, LS = CT.lamps.filter(l => (l.type === 0 || l.type === 1) && !(PZ && l.x > PZ.x0 - 6 && l.x < PZ.x1 + 6 && l.z > PZ.z0 - 6 && l.z < PZ.z1 + 6)), pos = []; // no wires strung across the Plaza de Armas
  for (let i = 0; i < LS.length; i++) { const a = LS[i]; let best = null, bd = 1e9; for (let j = i + 1; j < LS.length; j++) { const b = LS[j], dd = Math.hypot(b.x - a.x, b.z - a.z); if (dd > 22 && dd < 42 && dd < bd && (Math.abs(b.x - a.x) < 1.5 || Math.abs(b.z - a.z) < 1.5)) { bd = dd; best = b; } /* only along the same street: never strung diagonally over the roofs */ } if (!best) continue;
    for (const off of [.2, .55]) { const ya = groundY0(a.x, a.z) + a.y + off, yb = groundY0(best.x, best.z) + best.y + off, sag = .6 + bd * .02 + off; let px = a.x, py = ya, pz = a.z; for (let k = 1; k <= 12; k++) { const t = k / 12, x = lerp(a.x, best.x, t), z = lerp(a.z, best.z, t), y = lerp(ya, yb, t) - Math.sin(t * Math.PI) * sag; pos.push(px, py, pz, x, y, z); px = x; py = y; pz = z; } } }
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); scene.add(new THREE.LineSegments(cg, new THREE.LineBasicMaterial({ color: 0x0a0a0c, transparent: true, opacity: .8 })));
}
// moths around the nearest lamps
const MOTHS = 54, mothPos = new Float32Array(MOTHS * 3), mothGeo = new THREE.BufferGeometry(); mothGeo.setAttribute('position', new THREE.BufferAttribute(mothPos, 3));
const moths = new THREE.Points(mothGeo, new THREE.PointsMaterial({ size: .05, color: 0xfff0c8, transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false })); moths.frustumCulled = false; scene.add(moths);
let mothLamps = [], mothT = 0;
function updProps(dt) {
  mothT -= dt; if (mothT <= 0) { mothT = .7; mothLamps = CT.lamps.filter(l => l.type <= 1).map(l => [l, Math.abs(l.x - P.x) + Math.abs(l.z - P.z)]).filter(v => v[1] < 60).sort((a, b) => a[1] - b[1]).slice(0, 6).map(v => v[0]); }
  for (let i = 0; i < MOTHS; i++) { const l = mothLamps[i % Math.max(1, mothLamps.length)]; if (!l) { mothPos[i * 3 + 1] = -99; continue; } const t = now * (1.5 + (i % 7) * .3) + i * 1.7, r = .35 + (i % 5) * .12; mothPos[i * 3] = l.x + Math.sin(t) * r + Math.sin(t * 3.1) * .1; mothPos[i * 3 + 1] = groundY(l.x, l.z) + l.y - .2 + Math.sin(t * 1.7) * .3; mothPos[i * 3 + 2] = l.z + Math.cos(t * 1.13) * r; }
  mothGeo.attributes.position.needsUpdate = true;
}
function lampsExtra(x, z, y, c) { CT.lamps.push({ x, z, y, hy: y, gy: .16, c, type: 5, small: true }); }
/* ---- bodegas: painted sign, lit doorway, crates on the sidewalk ---- */
const BODEGAS = ['Bodega Doña Rosa', 'Bodeguita El Paisa', 'Abarrotes San Martín', 'Bodega Los Andes', 'Bodega Mi Chabuca', 'Tienda Don Lucho', 'Bodega La Sureñita', 'Abarrotes Virgen de Cocharcas', 'Bodega El Huanca', 'Tiendita Santa Rosa', 'Bodega Tres Hermanos', 'Abarrotes Doña Marce'];
function bodegaSign(name, k) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
  const bg = ['#1d4a7a', '#8a2a22', '#e8d8b0', '#2a5a3a', '#d8a020', '#f0ece0'][k % 6], dark = bg === '#e8d8b0' || bg === '#d8a020' || bg === '#f0ece0';
  g.fillStyle = bg; g.fillRect(0, 0, 512, 128); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${dark ? '60,40,20' : '255,255,255'},${Math.random() * .05})`; g.fillRect(Math.random() * 512, Math.random() * 128, Math.random() * 6, 1); }
  g.strokeStyle = dark ? '#7a2a1a' : '#f0e0b0'; g.lineWidth = 5; g.strokeRect(8, 8, 496, 112);
  g.fillStyle = dark ? '#7a1a14' : '#fff4dc'; g.font = 'bold 50px "Barlow Condensed", Impact, sans-serif'; g.textAlign = 'center'; g.fillText(name.toUpperCase(), 256, 64, 470);
  g.font = '24px "Barlow Condensed", sans-serif'; g.fillStyle = dark ? '#3a2a1a' : '#f0d8a0'; g.fillText(['ABARROTES · GASEOSAS · PAN', 'GASEOSAS HELADAS · RECARGAS', 'PAN DEL DÍA · VERDURAS · GAS', 'LICORES · ABARROTES · CHIFLES'][k % 4], 256, 100);
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * .08})`; g.fillRect(Math.random() * 512, Math.random() * 128, 2, 2); }
  return c;
}
{
  const doorM = new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffc070, emissiveIntensity: 1.1, roughness: 1 }), gateM = new THREE.MeshStandardMaterial({ color: 0x4a4a4e, roughness: .5, metalness: .7 });
  const crM2 = new THREE.MeshStandardMaterial({ map: X.mkTex(A.crateTex()), roughness: .7 });
  for (const b of CT.bodegas) {
    const ry = Math.atan2(b.nx, b.nz), ox = b.x + b.nx * .06, oz = b.z + b.nz * .06, gy = .15, tx = -b.nz, tz = b.nx;
    const d = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.2), doorM); d.position.set(ox, gy + 1.1, oz); d.rotation.y = ry; scene.add(d);
    const gate = new THREE.Mesh(new THREE.BoxGeometry(1.9, .5, .06), gateM); gate.position.set(ox + b.nx * .03, gy + 2.45, oz + b.nz * .03); gate.rotation.y = ry; scene.add(gate);
    artPlane(bodegaSign(BODEGAS[b.k % BODEGAS.length], b.k), 3.2, .8, ox + b.nx * .05, gy + 3.1, oz + b.nz * .05, ry, 0x2a2420, .35);
    for (const [dt, dn, hh] of [[1.5, .55, .9], [1.5, .55, .45], [-1.4, .5, .45]]) { const x = b.x + tx * dt + b.nx * dn, z = b.z + tz * dt + b.nz * dn; const c = new THREE.Mesh(new THREE.BoxGeometry(.8, .45, .7), crM2); c.position.set(x, gy + hh - .22, z); c.rotation.y = ry + rnd(-.2, .2); c.castShadow = c.receiveShadow = true; scene.add(c); }
    CT.addB({ x0: b.x + tx * 1.5 + b.nx * .55 - .45, z0: b.z + tz * 1.5 + b.nz * .55 - .45, x1: b.x + tx * 1.5 + b.nx * .55 + .45, z1: b.z + tz * 1.5 + b.nz * .55 + .45, h: gy + .9, low: true });
    lampsExtra(b.x + b.nx * 1.2, b.z + b.nz * 1.2, 2.4, 0xffc27a);
  }
  // cueva: petroglyphs on the back wall, teal glow, and something written in the old tongue
  const cv = spots.cave, pg = document.createElement('canvas'); pg.width = 512; pg.height = 256; { const g = pg.getContext('2d'); g.fillStyle = '#2e2822'; g.fillRect(0, 0, 512, 256); for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '120,110,90'},${Math.random() * .2})`; g.fillRect(Math.random() * 512, Math.random() * 256, 3, 3); }
    g.strokeStyle = '#6ff0d8'; g.lineWidth = 5; g.lineCap = 'round'; g.shadowColor = '#46f0d2'; g.shadowBlur = 14;
    const sp = (x, y, r) => { g.beginPath(); for (let a = 0; a < 12; a += .2) g.lineTo(x + Math.cos(a) * r * a / 12, y + Math.sin(a) * r * a / 12); g.stroke(); };
    sp(110, 120, 60); sp(400, 120, 50); g.beginPath(); g.moveTo(256, 30); g.lineTo(226, 220); g.lineTo(286, 220); g.closePath(); g.stroke(); g.beginPath(); g.moveTo(240, 110); g.lineTo(272, 110); g.moveTo(244, 150); g.lineTo(268, 150); g.stroke();
    for (let i = 0; i < 9; i++) { const x = 40 + i * 52, y = 236; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 12, y - 14); g.lineTo(x + 24, y); g.stroke(); }
    g.beginPath(); g.arc(256, 70, 10, 0, 7); g.stroke(); }
  artPlane(pg, 5.2, 2.6, cv.wall.x + .25, 2, cv.wall.z, Math.PI / 2, null, .5);
  CT.lamps.push({ x: cv.wall.x + 2.5, z: cv.z, y: 2.6, hy: 2.6, gy: 0, c: 0x46f0d2, type: 5, small: true });
  CT.lamps.push({ x: cv.mouth.x - 4, z: cv.z, y: 2.4, hy: 2.4, gy: 0, c: 0xff9a50, type: 5, small: true });
}
// story lights from interiors
const extraLights = [...casaInt.lights, ...facInt.lights];

/* ================= MAP IMAGE ================= */
const MAPC = document.createElement('canvas'); MAPC.width = MAPC.height = 2048;
{
  const g = MAPC.getContext('2d'), k = 2048 / 2000; g.fillStyle = '#1c2026'; g.fillRect(0, 0, 2048, 2048);
  for (let y = 0; y < 2048; y += 4) for (let x = 0; x < 2048; x += 4) { const h = CT.hgt(x / k, y / k); if (h > .5) { g.fillStyle = `rgba(60,70,50,${Math.min(.9, h / 40)})`; g.fillRect(x, y, 4, 4); } }
  g.fillStyle = '#3a3f48'; for (const b of CT.blocks) { if (CT.hgt(b.cx, b.cz) > .4) continue; g.fillRect(b.x0 * k, b.z0 * k, (b.x1 - b.x0) * k, (b.z1 - b.z0) * k); }
  g.fillStyle = '#4a515c'; for (const b of CT.B) { if (b.inv || b.low || b.h < 2 || b.car) continue; g.fillRect(b.x0 * k, b.z0 * k, Math.max(1, (b.x1 - b.x0) * k), Math.max(1, (b.z1 - b.z0) * k)); }
  g.fillStyle = '#5a6a4a'; g.fillRect(plaza.x0 * k, plaza.z0 * k, (plaza.x1 - plaza.x0) * k, (plaza.z1 - plaza.z0) * k);
  g.strokeStyle = '#1e3a56'; g.lineWidth = CT.RW * 2 * k; g.beginPath(); for (let x = 0; x <= 2000; x += 10) { const z = CT.riverZ(x); x ? g.lineTo(x * k, z * k) : g.moveTo(x * k, z * k); } g.stroke();
  // laguna, cueva, iglesias, bodegas
  g.fillStyle = '#1e3a56'; g.beginPath(); for (let a = 0; a <= Math.PI * 2 + .01; a += .05) { const e = (1 + .09 * Math.sin(a * 3 + 1) + .05 * Math.sin(a * 5)) * .92, x = CT.LAG.x + Math.cos(a) * CT.LAG.rx * e, z = CT.LAG.z + Math.sin(a) * CT.LAG.rz * e; a ? g.lineTo(x * k, z * k) : g.moveTo(x * k, z * k); } g.fill();
  g.fillStyle = '#5b5248'; g.beginPath(); g.ellipse(CT.CAVE.x * k - 6, CT.CAVE.z * k, 22, 20, 0, 0, 7); g.fill(); g.fillStyle = '#111'; g.fillRect((CT.CAVE.x - 10) * k, (CT.CAVE.z - 2) * k, 19 * k, 4 * k);
  for (const q of spots.iglesias) { g.fillStyle = '#5a6a4a'; g.fillRect((q.b.x0 + 1) * k, (q.b.cz + 2) * k, (q.b.x1 - q.b.x0 - 2) * k, (q.b.z1 - q.b.cz - 3) * k); g.fillStyle = '#9a8a70'; g.fillRect((q.x - 6.5) * k, (q.z - 33) * k, 13 * k, 30 * k); }
  g.strokeStyle = '#8a7a5a'; g.lineWidth = 2; g.beginPath(); spots.trail.forEach((p, i) => i ? g.lineTo(p.x * k, p.z * k) : g.moveTo(p.x * k, p.z * k)); g.stroke();
}
const MAPLABELS = [['LAGUNA', CT.LAG.x, CT.LAG.z + 4], ['CUEVA', CT.CAVE.x - 8, CT.CAVE.z - 26], ...spots.iglesias.map(q => [q.name.toUpperCase(), q.x, q.z + 14, 1]), ['PLAZA DE ARMAS', plaza.cx, plaza.z0 - 6], ['CATEDRAL', spots.cathedral.x, spots.cathedral.z - 40], ['MERCADO', spots.mercado.cx, spots.mercado.cz], ['UNIVERSIDAD', spots.uni.cx, spots.uni.cz], ['CASA', casa.x0 + 10, casa.z0 - 8], ['MIRADOR', spots.mirador.x, spots.mirador.z - 34], ['RÍO', 300, CT.riverZ(300) + 26]];

/* ================= ACTORS ================= */
const charGeo = (h) => { const w = h * CW / CH, g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2 - h * (CH - 376) / CH, 0); return g; };
const GEO_H = charGeo(1.86), GEO_D = (() => { const h = .95, w = h * DW / DH, g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2 - h * (DH - 122 * 1.5) / DH, 0); return g; })();
{ const t0 = performance.now(); warpScene(scene, CT.warp, new Set([window.__SKY])); console.log('warp ms', Math.round(performance.now() - t0)); }
const actors = [];
const LOOKS = {
  player: { skin: '#c68a5e', hair: 'mop', hairC: '#17110d', top: 'jacket', topC: '#8a6a3a', top2: '#2b2b2b', bot: 'pants', botC: '#2d3a55', shoe: '#2a211b' },
  mom: { f: 1, skin: '#c08560', hair: 'bun', hairC: '#1a1512', top: 'chompa', topC: '#7a3a4a', pat: '#e8d0a0', bot: 'skirt', botC: '#3a2f2a', sock: '#2a2220', shoe: '#1a1410' },
  killa: { f: 1, skin: '#b97c55', hair: 'long', hairC: '#110c0a', top: 'chompa', topC: '#2f6f68', pat: '#e0c070', bot: 'pants', botC: '#25262e', shoe: '#ddd' },
  abuela: { f: 1, skin: '#9a6242', hair: 'braids', hairC: '#1a1512', top: 'blouse', topC: '#b23a2a', bot: 'pollera', botC: '#2c5f8a', hat: 'som', hatC: '#ece4d0', lliclla: '#c0392b' },
  prof: { skin: '#c99a74', hair: 'gray', hairC: '#b5b0a8', top: 'suit', topC: '#5b4a3a', bot: 'pants', botC: '#3a332c', glasses: 1, beard: '#9a948b', shirt: '#e8e4da' },
  police: () => ({ skin: pick(['#b07a50', '#a06a44', '#c08a60']), hair: 'short', hairC: '#111', top: 'uniform', topC: '#56633b', bot: 'pants', botC: '#3e4730', hat: 'cap', hatC: '#3a4428', mus: Math.random() < .5 ? '#1a1210' : null, shoe: '#111' }),
  suit: () => ({ skin: pick(['#c99a74', '#b07a50']), hair: pick(['short', 'gray']), hairC: '#1a1a1a', top: 'suit', topC: pick(['#2a2a30', '#3a3a44', '#2a3040']), bot: 'pants', botC: '#22222a', shirt: '#e8e4da', tie: '#6a1a1a', shoe: '#111', glasses: Math.random() < .3 }),
  prefect: { skin: '#b6aa98', hair: 'short', hairC: '#222', top: 'suit', topC: '#1e1e26', bot: 'pants', botC: '#1a1a20', shirt: '#e8e4da', tie: '#2a6a7a', sash: '#c8322a', shoe: '#111', big: 1 },
};
function civLook() {
  const f = Math.random() < .5, skin = pick(['#b97c55', '#a06a44', '#c68a5e', '#8a5a3a', '#c99a74', '#9a6242']);
  if (f && Math.random() < .35) return { f: 1, skin, hair: 'braids', hairC: '#1a1512', top: 'blouse', topC: pick(['#b23a2a', '#2a6a5a', '#d8a02a', '#7a3a6a']), bot: 'pollera', botC: pick(['#2c5f8a', '#8a2a3a', '#3a6a3a', '#d06a2a']), hat: pick(['som', 'som', null]), hatC: pick(['#ece4d0', '#3a2a1a', '#5a5a5a']), lliclla: pick(['#c0392b', '#2a5a8a', '#d8a02a']) };
  const top = pick(['jacket', 'chompa', 'chompa', 'jacket', 'suit']);
  return { f: f ? 1 : 0, small: Math.random() < .2, skin, hair: f ? pick(['long', 'bun', 'long']) : pick(['short', 'short', 'gray']), hairC: pick(['#110c0a', '#1a1512', '#2a1c12']), top, topC: pick(['#2f5f8f', '#9a3328', '#2a7a62', '#d29a2a', '#5a3a7a', '#b8562a', '#3d6b2e', '#c23a5a', '#6a8aa8', '#e0c9a0', '#a0284a', '#2a8a9a', '#7a2a2a', '#d06a3a']), pat: pick(['#e0c070', '#e8e2d2', '#c83a2a']), shirt: '#e8e4da', bot: f && Math.random() < .3 ? 'skirt' : 'pants', botC: pick(['#25262e', '#3b5a8a', '#6a5a40', '#4a4038', '#2e4a3a', '#5a5f66', '#7a2f2f', '#a08a60', '#1f2f4f']), sock: '#2a2220', shoe: pick(['#221a14', '#ddd', '#3a2a1a']), hat: Math.random() < .2 ? pick(['chullo', 'cap']) : null, hatC: pick(['#a8323e', '#2a4a7a', '#d8a02a', '#333']), backpack: Math.random() < .15 ? pick(['#2f4a4a', '#5a2a2a']) : null, beard: !f && Math.random() < .15 ? '#2a2018' : null, glasses: Math.random() < .12 };
}

// ink outline + light cel banding for painted billboards
function inkOutline(m, w, h) {
  m.defines = { OUTPX: `vec2(${(1.7 / w).toFixed(5)}, ${(1.7 / h).toFixed(5)})` };
  m.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
      vec4 sampledDiffuseColor = texture2D( map, vMapUv );
      if ( sampledDiffuseColor.a < .5 ) {
        float o = 0.;
        o = max(o, texture2D(map, vMapUv + vec2(OUTPX.x, 0.)).a); o = max(o, texture2D(map, vMapUv - vec2(OUTPX.x, 0.)).a);
        o = max(o, texture2D(map, vMapUv + vec2(0., OUTPX.y)).a); o = max(o, texture2D(map, vMapUv - vec2(0., OUTPX.y)).a);
        o = max(o, texture2D(map, vMapUv + OUTPX * .7).a); o = max(o, texture2D(map, vMapUv - OUTPX * .7).a);
        o = max(o, texture2D(map, vMapUv + vec2(OUTPX.x, -OUTPX.y) * .7).a); o = max(o, texture2D(map, vMapUv + vec2(-OUTPX.x, OUTPX.y) * .7).a);
        if ( o > .5 ) sampledDiffuseColor = vec4( .09, .055, .045, 1. );
      }
      diffuseColor *= sampledDiffuseColor;`);
  };
  m.customProgramCacheKey = () => 'ink' + w + 'x' + h;
}
function mkActor(o) {
  const dog = o.kind === 'dog';
  const c = document.createElement('canvas'); c.width = dog ? DW : CW; c.height = dog ? DH : CH; const g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: .5, side: THREE.DoubleSide, roughness: .85, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .06 }); inkOutline(mat, dog ? DW : CW, dog ? DH : CH);
  const mesh = new THREE.Mesh(dog ? GEO_D : GEO_H, mat); scene.add(mesh);
  const smat = new THREE.MeshBasicMaterial({ map: tex, alphaTest: .5, colorWrite: false, depthWrite: false, side: THREE.DoubleSide });
  const sm = new THREE.Mesh(dog ? GEO_D : GEO_H, smat); sm.castShadow = true; sm.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: .5, side: THREE.DoubleSide }); scene.add(sm);
  const a = Object.assign({ x: 0, z: 0, y: 0, vx: 0, vz: 0, face: 0, ph: 0, mv: 0, run: 0, act: 'idle', actT: 0, hp: 100, maxhp: 100, r: dog ? .4 : .38, c, g, tex, mesh, sm, key: '', drawT: 0, kind: 'civ', t: Math.random() * 10, alive: true, stun: 0, hurtT: 0, look: null, wep: null, rev: 0, hostile: false, alien: false, revealed: false, say: null, sayT: 0, fall: 0, dead: false, home: null, speed: 1.3 }, o);
  a.blob = new THREE.Mesh(blobG, blobM); a.blob.renderOrder = 1; scene.add(a.blob);
  a.maxhp = a.hp; actors.push(a); return a;
}
function removeActor(a) { if (a.m3) { scene.remove(a.m3.root); a.m3.mixer.stopAllAction(); for (const m of a.m3.mats) m.dispose(); } scene.remove(a.mesh, a.sm, a.blob); a.tex.dispose(); a.mesh.material.dispose(); a.sm.material.dispose(); a.sm.customDepthMaterial.dispose(); const i = actors.indexOf(a); if (i >= 0) actors.splice(i, 1); if (a.bubble) a.bubble.remove(); if (a.tele) { scene.remove(a.tele); } }
// pose/billboard update
const _v = new THREE.Vector3(); let paintBudget = 6;
const blobT = X.mkTex(X.radial([[0, 'rgba(0,0,0,.55)'], [.55, 'rgba(0,0,0,.28)'], [1, 'rgba(0,0,0,0)']], 64)), blobG = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const blobM = new THREE.MeshBasicMaterial({ map: blobT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
/* ---------- 3D people ---------- */
function kindFor(a) {
  if (a.kind === 'dog') return 'dog'; const L = a.look || {};
  if (a === P) return 'fls'; if (L === LOOKS.prof || L === LOOKS.prefect) return 'vip';
  if (a.kind === 'police' || L.top === 'uniform') return 'civ_c'; // police: a civilian body in an olive uniform and cap (the soldier model looked like a SWAT trooper)
  if (L.f) return L.model || (L.model = L.bot === 'pollera' || Math.random() < .55 ? 'civ_a' : 'civ_b');
  // the protagonist's model is his alone: other men use the other two bodies
  return L.model || (L.model = L.top === 'suit' || Math.random() < .55 ? 'vip' : 'civ_c');
}
const D3 = { walk: 1.25, f_walk: 1.2, civ_walk: 1.3, u_Walk_Loop: 1.45, run: 3.6, f_run: 3.4, civ_run: 3.6, u_Jog_Fwd_Loop: 3.4, u_Sprint_Loop: 6.2, p_walk: 1.4, p_run: 3.6 };
const AIM_CP = new THREE.Vector3(), AIM_CD = new THREE.Vector3(0, 0, 1);
// two-handed aim: both arms solved with two-bone IK toward the crosshair, the gun level and pointing where the camera looks
const _av = [...Array(8)].map(() => new THREE.Vector3()), _aq = new THREE.Quaternion(), _aq2 = new THREE.Quaternion();
function boneAimY(b, dir) { b.updateWorldMatrix(true, false); b.getWorldQuaternion(_aq); const ax = _av[6].set(0, 1, 0).applyQuaternion(_aq); _aq2.setFromUnitVectors(ax, dir).multiply(_aq); b.parent.getWorldQuaternion(_aq).invert(); b.quaternion.copy(_aq.multiply(_aq2)); b.updateWorldMatrix(false, true); }
function twoBone(arm, fore, hand, T, pole) { const S = arm.getWorldPosition(_av[0]), E0 = fore.getWorldPosition(_av[1]), H0 = hand.getWorldPosition(_av[2]);
  const L1 = S.distanceTo(E0), L2 = E0.distanceTo(H0), st = _av[3].subVectors(T, S), D = Math.min(st.length(), (L1 + L2) * .995); st.normalize();
  const a = (L1 * L1 - L2 * L2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, L1 * L1 - a * a)), pp = _av[4].copy(pole).addScaledVector(st, -pole.dot(st)).normalize();
  const E = _av[5].copy(S).addScaledVector(st, a).addScaledVector(pp, h); boneAimY(arm, _av[7].subVectors(E, S).normalize()); const E1 = fore.getWorldPosition(_av[1]); boneAimY(fore, _av[7].subVectors(T, E1).normalize()); }
function aimIK(I, a) { I.root.updateWorldMatrix(true, true); const B = I.bones;
  const aimPt = AIM_CP.clone().addScaledVector(AIM_CD, 40);
  const rS = B.mixamorigRightArm.getWorldPosition(new THREE.Vector3()), lS = B.mixamorigLeftArm.getWorldPosition(new THREE.Vector3()), mid = rS.clone().lerp(lS, .5);
  const d = aimPt.clone().sub(mid).normalize(), kick = (a.aimKick || 0); d.y += kick * .35; d.normalize();
  const right = new THREE.Vector3().crossVectors(d, new THREE.Vector3(0, 1, 0)).normalize();
  const gripPt = mid.clone().addScaledVector(d, .52 - kick * .08).addScaledVector(right, .03).add(new THREE.Vector3(0, .07, 0)); // hands meet in front of the chest centre, at eye height of the sights
  const down = new THREE.Vector3(0, -1, 0);
  twoBone(B.mixamorigRightArm, B.mixamorigRightForeArm, B.mixamorigRightHand, gripPt, down.clone().addScaledVector(right, .6));
  twoBone(B.mixamorigLeftArm, B.mixamorigLeftForeArm, B.mixamorigLeftHand, gripPt.clone().addScaledVector(right, -.05).add(new THREE.Vector3(0, -.025, 0)), down.clone().addScaledVector(right, -.6));
  // right hand: fingers (and so the barrel) along the aim, gun top up
  const hd = B.mixamorigRightHand; boneAimY(hd, d); hd.getWorldQuaternion(_aq); const up = new THREE.Vector3(0, 0, -1).applyQuaternion(_aq), want = new THREE.Vector3(0, 1, 0).addScaledVector(d, -d.y).normalize();
  const ang = Math.atan2(new THREE.Vector3().crossVectors(up, want).dot(d), up.dot(want)); _aq2.setFromAxisAngle(d, ang).multiply(_aq); hd.parent.getWorldQuaternion(_aq).invert(); hd.quaternion.copy(_aq.multiply(_aq2)); hd.updateWorldMatrix(false, true);
  const lh = B.mixamorigLeftHand; boneAimY(lh, d);
  if (a.aimKick) a.aimKick = Math.max(0, a.aimKick - .06); }
const GROUND_J = [['Hips', .1], ['Spine1', .1], ['Spine2', .1], ['Head', .09], ['Neck', .06], ['LeftShoulder', .06], ['RightShoulder', .06], ['LeftArm', .05], ['RightArm', .05], ['LeftForeArm', .04], ['RightForeArm', .04], ['LeftHand', .03], ['RightHand', .03], ['LeftUpLeg', .08], ['RightUpLeg', .08], ['LeftLeg', .05], ['RightLeg', .05], ['LeftFoot', .04], ['RightFoot', .04]], _gj = new THREE.Vector3();
const _fv = new THREE.Vector3();
// footsteps from the animation itself: a foot that comes down (low and almost still) plays one step, so sound and dust match the feet
function footFall(a, I, dist) {
  const fd = a._fd || (a._fd = [true, true]), by = I.root.position.y;
  ['mixamorigLeftFoot', 'mixamorigRightFoot'].forEach((n, i) => {
    I.bones[n].getWorldPosition(_fv); const h = _fv.y - by; a._fmin = Math.min(h, (a._fmin ?? h) + .0004); const down = h < a._fmin + (fd[i] ? .055 : .022);
    if (down && !fd[i]) { const inn = inInterior(a.x, a.z), v = a === P ? (a.run ? 1 : .75) : .45 * (1 - dist / 14);
      if (v > .04) S.sfx(inn ? 'stepin' : 'step', v); if (!inn && (a.run || a === P && Math.hypot(P.vx, P.vz) > 3.2) && dist < 25) FX.footDust(_fv.x, a.y, _fv.z, .7); }
    fd[i] = down; });
}
function draw3D(a, dt, camPos) {
  if (!a.m3) { a.m3 = a.kind === 'dog' ? makeDog() : makePerson(kindFor(a), a.look); a.m3.fem = /civ_[ab]/.test(kindFor(a)) && a.kind !== 'dog'; scene.add(a.m3.root); if (a.kind === 'dog') a.m3.root.scale.setScalar(1.05); }
  if (!a.yInit) { a.yInit = 1; if (!a.y) a.y = groundY(a.x, a.z); }
  const I = a.m3, W = a.bike ? null : a.wep, gun = W === 'rev' || W === 'pistol', sp = Math.hypot(a.vx || 0, a.vz || 0), dist = Math.hypot(camPos.x - a.x, camPos.z - a.z);
  a.mesh.visible = false; I.root.visible = true;
  let yaw = a.face, y = a.y, name, o = {};
  if (a.kind === 'dog') { name = sp > .25 ? 'walk' : 'idle'; o.ts = sp > .25 ? clamp(sp / 1.4, .7, 2.6) : 1; }
  else if (a.dissolve != null) { name = I.curName; o.ts = .35; }
  else if (a.dead || (a === P && !P.alive)) { name = a.dclip ||= pick(['u_Death01', 'death_back', 'death_front', 'fall_back']); o.once = 1; o.fade = .12; if (a.deadYaw != null) yaw = a.deadYaw + Math.PI; }
  else if (a.downT > 0) { const up = a.downT < 1.25; name = up ? 'getup' : (a.kclip ||= pick(['knock', 'fly_back', 'shoulder_fall'])); o.once = 1; if (up) o.ts = 1.25 / Math.max(.4, a.downT); if (a.deadYaw != null) yaw = a.deadYaw + Math.PI; }
  else if (a === P && P.roll > 0) { name = 'u_Roll'; o.once = 1; o.ts = 2.6; }
  else if (a === P && P.vault) { name = 'vault'; o.once = 1; o.ts = 1.6; }
  else if (a === P && P.air) name = 'u_Jump_Loop';
  else if (a.act === 'atk' || a.act === 'kick') { const k = a.act === 'kick' ? 'u_Kick' : (W === 'knife' || W === 'machete') ? 'u_Sword_Attack' : ((a.atkId || a.combo || 0) % 2 ? 'u_Punch_Cross' : 'u_Punch_Jab'); name = k; o.once = 1; const len = a.atkLen || .45, c = P3.clips.get(k); o.ts = c ? clamp(c.duration * (k === 'u_Kick' ? 1 : .8) / len, .8, 3.2) : 1; o.restart = I.atkKey !== (a.atkId ?? '') + a.act + (I.lastAct === a.act ? '' : '*'); I.atkKey = (a.atkId ?? '') + a.act; }
  else if (a.act === 'guard' || a.guarding) name = 'guard';
  else if (a.act === 'hurt' || a.act === 'stag' || a.stag > 0) { name = a.hitHead ? 'u_Hit_Head' : 'u_Hit_Chest'; o.once = 1; o.restart = I.lastAct !== a.act; o.ts = 1.5; }
  else if (a.act === 'cover') name = 'terrified';
  else if (a.act === 'aim' && gun) { if (a.shotId !== I.shotSeen) { I.shotSeen = a.shotId; name = 'p_shoot'; o.once = 1; o.restart = 1; o.ts = 1.6; o.fade = .05; } else if (I.curName === 'p_shoot' && I.cur && I.cur.isRunning()) name = 'p_shoot'; else name = sp > .6 ? 'p_walk' : 'p_idle'; if (name === 'p_walk') o.ts = clamp(sp / D3.p_walk, .6, 1.8); }
  else if (sp > .3 && a.mv > .05) { const run = a === P ? sp > 3.2 : (a.run || sp > 2.4); name = a === P ? (sp > 5.2 ? (gun ? 'p_run' : 'u_Sprint_Loop') : run ? (gun ? 'p_run' : 'u_Jog_Fwd_Loop') : 'm_walk') : I.fem ? (run ? 'f_run' : 'f_walk') : (run ? 'm_run' : 'm_walk'); if (!P3.clips.has(name)) name = run ? 'civ_run' : 'civ_walk'; const ns = (P3.spd && P3.spd[name] > .4 && P3.spd[name] < 9) ? P3.spd[name] : (D3[name] || 1.3); o.ts = /walk/.test(name) ? clamp(.55 + .55 * sp / ns, 1, 1.5) : clamp(sp / ns, .85, 1.6); } // walking: a brisk natural cadence (~2 steps/s) at any speed, shorter steps when slow
  else name = a.sayT > 0 && a !== P ? 'talk' : a === P || a.hostile ? (gun && a.aimHold > 0 ? 'p_idle' : 'u_Idle_Loop') : I.fem ? 'f_idle' : 'civ_idle';
  play3(I, name, o); I.lastAct = a.act;
  // update cadence by distance; LOD swap
  const every = dist < 30 ? 1 : dist < 60 ? 2 : 4; I.acc = (I.acc || 0) + dt; I.tick = ((I.tick || 0) + 1) % every; if (I.tick === 0) { I.mixer.update(I.acc); I.acc = 0; }
  if (I.skirt && dist < 40) { const k = Math.min(1, a.mv || 0), tgt = k * (a.run ? .16 : .08) + Math.sin((a.t || now) * (a.run ? 9 : 5.5)) * .025 * k; I.skirt.rotation.x += (tgt - I.skirt.rotation.x) * Math.min(1, dt * 6); I.skirt.rotation.z = Math.sin((a.t || now) * (a.run ? 4.5 : 2.75)) * .03 * k; }
  if (dist < 14 && a.mv > .05 && !a.bike && !a.air && !a.dead && a.alive && I.bones && I.bones.mixamorigLeftFoot) footFall(a, I, dist);
  const lod = dist > 26 ? 1 : 0; if (lod !== I.lod && I.far.length) { I.lod = lod; for (const m of I.near) m.visible = !lod; for (const m of I.far) m.visible = !!lod; if (I.hulls) for (const h of I.hulls) h.visible = !lod; }
  if (a.kind !== 'dog') setProp(I, a.bike ? null : W && W !== 'fists' ? W : null);
  I.root.position.set(a.x, y, a.z); I.root.rotation.set(0, yaw, 0);
  if (a.fall > 0 && !(a.downT > 0) && !a.dead) I.root.rotateX(-a.fall * .3);
  if (a === P && a.act === 'aim' && gun && !a.bike && !a.dead && I.bones.mixamorigRightArm) aimIK(I, a);
  // bodies on the ground: animations were made for another floor height, so lift the root until no joint is below the pavement
  if ((a.dead || a.downT > 0) && a.kind !== 'dog' && I.bones) {
    I.root.updateMatrixWorld(true); const gy = groundY(a.x, a.z); let need = -1e9;
    for (const [n, pad] of GROUND_J) { const b = I.bones['mixamorig' + n]; if (!b) continue; b.getWorldPosition(_gj); need = Math.max(need, gy + pad - _gj.y); }
    const want = clamp(need, 0, .9); I.lift = (I.lift || 0) + (want - (I.lift || 0)) * Math.min(1, dt * 14); I.root.position.y += I.lift;
  } else if (I.lift) I.lift = 0;
  // tint
  const fl = a.hitFlash > 0 ? a.hitFlash : 0; if (fl) a.hitFlash -= dt * 4;
  const em = fl ? [1, .3, .25, fl * .45] : a.parryFlash > 0 ? [1, 1, 1, a.parryFlash * .6] : null; if (a.parryFlash > 0) a.parryFlash -= dt * 3;
  // revealed doubles turn into a dark alien shadow; killed ones crumble into glowing dust
  if (a.kind !== 'dog') {
    const tsh = a.alien && a.rev ? 1 : 0; I.shade = (I.shade || 0) + (tsh - (I.shade || 0)) * Math.min(1, dt * 3);
    const dis = a.dissolve != null ? clamp(1 - a.dissolve / 1.2, 0, 1) : 0, sh = I.shade;
    for (const m of I.mats) { const u = m.userData.u; if (u) { u.uShade.value = sh; u.uDis.value = dis; u.uT.value = a.t || now; u.uFlash.value = Math.max(0, a.flashT || 0) * 5.5; } }
    I.root.scale.set(1 - .05 * sh, 1 + .07 * sh, 1 - .05 * sh);
    if (I.eyes) I.eyes.visible = sh > .5 && dis < .5;
    if (I.gear) for (const g of I.gear) if (g.userData.hadVis === undefined) g.userData.hadVis = g.visible;
    if (I.gear) for (const g of I.gear) g.visible = g.userData.hadVis && sh < .5;
    if (I.hulls) for (const h of I.hulls) if (dis > 0) h.visible = false;
  }
  for (const m of I.mats) { if (em) { m.emissive.setRGB(em[0], em[1], em[2]); m.emissiveIntensity = em[3]; } else if (m.emissiveIntensity) m.emissiveIntensity = 0; }
  // contact shadow blob
  a.blob.position.set(a.x, groundY(a.x, a.z) + .025, a.z); a.blob.scale.set(a.kind === 'dog' ? .8 : 1, 1, a.kind === 'dog' ? 1 : .8); a.blob.rotation.y = yaw; a.blob.visible = !a.dead && !(a.downT > 0);
  // doubles: the painted shadow caster keeps the out-of-sync shadow (their 3D body casts none)
  const alienSh = a.alien && !a.dead && a.kind !== 'dog';
  for (const m of I.near.concat(I.far)) m.castShadow = !alienSh;
  if (alienSh) {
    if (a.key !== 'sh') { a.key = 'sh'; paintChar(a.g, a.look, { view: 'f', ph: 0, mv: 0, run: 0, act: 'idle', t: 0, wep: null, rev: 0 }); a.tex.needsUpdate = true; }
    const sy = Math.atan2(MOONDIR.x, MOONDIR.z), k = Math.sin(a.t * 2.3) * Math.sin(a.t * 7.1);
    a.sm.visible = Math.sin(a.t * 13) > -.85; a.sm.position.set(a.x + k * .35, y, a.z + Math.cos(a.t * 3.1) * .25); a.sm.rotation.set(0, sy + Math.sin(a.t * 1.7) * .9, 0); a.sm.scale.set(1, 1 + Math.max(0, Math.sin(a.t * 5)) * .25, 1);
  } else a.sm.visible = false;
  return true;
}
function drawActor(a, dt, camPos, force) {
  if (a.bike || a.away) { a.mesh.visible = false; a.sm.visible = false; a.blob.visible = false; a.key = ''; if (a.m3 && !a.bike) a.m3.root.visible = false; return; }
  if (P3.ready && draw3D(a, dt, camPos)) return; else if (a === P && !a.dead && P.alive && !a.mesh.visible) { a.mesh.visible = true; a.sm.visible = true; }
  const tcx = camPos.x - a.x, tcz = camPos.z - a.z, tl = Math.hypot(tcx, tcz) || 1, ux = tcx / tl, uz = tcz / tl;
  const [fx, fz] = fwd(a.face), d = fx * ux + fz * uz;
  const pv = a.view || 's', hyst = .1;
  let view = d > .42 + (pv === 'f' ? -hyst : hyst) ? 'f' : d < -.42 - (pv === 'b' ? -hyst : hyst) ? 'b' : 's'; a.view = view;
  const rx = uz, rz = -ux, sd = fx * rx + fz * rz; if (view !== 's' || Math.abs(sd) > .12 || a.mir === undefined) a.mir = sd < 0; const mirror = view === 's' && a.mir;
  // billboard yaw
  const yaw = Math.atan2(ux, uz);
  let y = a.y; const fall = a.fall;
  // bodies on the ground: stop billboarding, fall backwards in world space and lie flat, face up (stable from any camera angle)
  if ((a.dead || (a === P && !P.alive) || a.downT > 0) && a.dissolve == null && a.kind !== 'dog') {
    if (a.deadYaw == null) { a.deadYaw = a.face; a.key = ''; }
    // the body is a profile drawing that keeps facing the camera, toppled about the feet and foreshortened along its length (never a flat sheet on the floor)
    const k = Math.min(1, fall || 0), e = k < 1 ? k * k * (3 - 2 * k) : 1;
    const gy = groundY(a.x, a.z), hdx = -Math.sin(a.deadYaw), hdz = -Math.cos(a.deadYaw);
    let vx = a.x - camPos.x, vz = a.z - camPos.z; const vl = Math.hypot(vx, vz) || 1; vx /= vl; vz /= vl;
    const along = hdx * vx + hdz * vz, side = hdx * vz - hdz * vx; // side > 0: head lies to the screen-left
    if (a.lieSide == null || Math.abs(side) > .25) a.lieSide = side > 0 ? 1 : -1;
    const fsh = Math.max(.42, Math.sqrt(Math.max(0, 1 - along * along)));
    a.mesh.position.set(a.x, Math.max(y, gy) + .11 * e, a.z); a.mesh.rotation.set(0, Math.atan2(-vx, -vz), 0);
    const tilt = Math.atan2(camPos.y - (gy + .3), vl); a.mesh.rotateX(-clamp(tilt, 0, 1.2) * .55 * e);
    a.mesh.rotateZ(a.lieSide * e * Math.PI / 2); a.mesh.scale.set(a.lieSide > 0 ? 1 : -1, lerp(1, fsh, e), 1);
    a.sm.visible = k < .5; a.sm.position.copy(a.mesh.position); a.sm.rotation.copy(a.mesh.rotation);
    a.blob.position.set(a.x + hdx * .8 * e * fsh, gy + .025, a.z + hdz * .8 * e * fsh); a.blob.scale.set(1.1 + e * .2, 1, .9 + e * 1.1); a.blob.rotation.y = a.deadYaw; a.blob.visible = true;
    if (a.key !== 'dead') { a.key = 'dead'; paintChar(a.g, a.look, { view: 's', ph: 0, mv: 0, run: 0, act: 'limp', t: 0, wep: null, rev: a.rev ? 1 : 0 }); a.tex.needsUpdate = true; }
    const m = a.mesh.material; if (a.hitFlash > 0) { m.emissive.setRGB(1, .3, .25); m.emissiveIntensity = a.hitFlash * 2; a.hitFlash -= dt * 4; } else { m.emissive.setRGB(1, 1, 1); m.emissiveIntensity = .06; }
    return;
  }
  a.mesh.position.set(a.x, y, a.z); a.mesh.rotation.set(0, yaw, 0);
  if (a.bike) { const [bfx, bfz] = fwd(a.bike.h); a.mesh.position.x -= bfx * .13; a.mesh.position.z -= bfz * .13; a.mesh.position.y += .1; }
  // life: step bounce / squash, lean into motion, landing squash, tilt toward the camera so they never read as flat cards
  const mvk = Math.min(1, a.mv || 0), bob = a.fall > 0 ? 0 : Math.abs(Math.sin(a.ph || 0)) * mvk;
  let sqy = 1 + 0 * bob;
  if (a.landT > 0) { sqy -= a.landT * .07; a.landT -= dt * 4; }
  const sqx = 1 + (1 - sqy) * .6;
  a.mesh.scale.set((mirror ? -1 : 1) * sqx, sqy, 1);
  { const W = a.bike ? null : a.wep, sh = view !== 's' ? 0 : a.act === 'kick' ? 44 : (a.act === 'aim' && W && W !== 'knife' && W !== 'machete') ? 45 : 0; if (sh) a.mesh.translateX((mirror ? -1 : 1) * sh * .00484); }
  if (fall <= 0) {
    const vlat = (a.vx || 0) * uz - (a.vz || 0) * ux; const alat = dt > 0 ? (vlat - (a.pvlat ?? vlat)) / dt : 0; a.pvlat = vlat; a.alatS = lerp(a.alatS || 0, alat, Math.min(1, dt * 6)); a.leanS = lerp(a.leanS || 0, clamp(-vlat * .012 - a.alatS * .016, -.12, .12), Math.min(1, dt * 7));
    if (a.bike) { const [bfx, bfz] = fwd(a.bike.h); a.leanS = a.bike.lean * (bfx * ux + bfz * uz) * -1; }
    a.mesh.rotateZ(a.leanS);
    const tilt = Math.atan2(camPos.y - (y + 1.1), tl); a.mesh.rotateX(-clamp(tilt, 0, 1) * .38);
  }
  a.blob.position.set(a.x, y + .025, a.z); const bs = (a.kind === 'dog' ? .9 : 1.05) * (1 - Math.min(.5, Math.max(0, (y - groundY(a.x, a.z)) * .4))); a.blob.scale.set(bs, 1, bs * .8); a.blob.visible = a.mesh.visible !== false && !a.dead; a.blob.rotation.y = 0;
  if (fall > 0) { a.mesh.rotateOnAxis(new THREE.Vector3(1, 0, 0), -fall * 1.45); }
  // shadow caster faces moon
  const sy = Math.atan2(MOONDIR.x, MOONDIR.z);
  let sx = a.x, sz = a.z, syaw = sy, ss = 1;
  if (a.alien && !a.dead) { const k = Math.sin(a.t * 2.3) * Math.sin(a.t * 7.1); sx += k * .35; sz += Math.cos(a.t * 3.1) * .25; syaw += Math.sin(a.t * 1.7) * .9; ss = 1 + Math.max(0, Math.sin(a.t * 5)) * .25; a.sm.visible = Math.sin(a.t * 13) > -.85; } else a.sm.visible = true;
  a.sm.position.set(sx, y, sz); a.sm.rotation.set(0, syaw, 0); a.sm.scale.set(1, ss, 1); if (fall > 0) a.sm.rotateOnAxis(new THREE.Vector3(1, 0, 0), -fall * 1.45);
  // repaint?
  const dist = tl, fps = a === P ? 30 : dist < 15 ? 20 : dist < 40 ? 9 : 3;
  a.drawT -= dt;
  const phq = Math.floor((a.ph % (Math.PI * 2)) / (Math.PI * 2) * (dist < 15 ? 20 : 10));
  const atq = a.act === 'atk' || a.act === 'kick' ? Math.floor(a.actT * 14) : 0;
  const key = (a.bike ? 'k' + Math.floor((((a.bike.crank % 6.2832) + 6.2832) % 6.2832) / 6.2832 * 16) : '') + view + a.act + phq + (a.mv > .1 ? 1 : 0) + a.run + atq + a.wep + (a.rev ? 1 : 0) + (a.bark ? 1 : 0) + (a.happy ? 1 : 0);
  if (force || (key !== a.key && a.drawT <= 0 && (a === P || paintBudget > 0))) {
    if (a !== P) paintBudget--; a.key = key; a.drawT = 1 / fps;
    if (a.kind === 'dog') paintDog(a.g, a.look, { view, ph: a.ph, mv: a.mv > .1 ? 1 : 0, t: a.t, happy: a.happy, bark: a.bark });
    else paintChar(a.g, a.look, { view, ph: a.ph, mv: a.mv > .1 ? Math.min(1, a.mv) : 0, run: a.run, act: a.act, t: a.act === 'atk' || a.act === 'kick' ? a.actT : a.t, wep: a.bike ? null : a.wep, rev: a.rev ? 1 : 0, amp: a.mv > .1 ? a.amp : 0, crank: a.bike ? a.bike.crank : 0 });
    a.tex.needsUpdate = true;
  }
  // tint
  const m = a.mesh.material;
  if (a.hitFlash > 0) { m.emissive.setRGB(1, .3, .25); m.emissiveIntensity = a.hitFlash * 2; a.hitFlash -= dt * 4; }
  else if (a.rev && a.alien) { m.emissive.setRGB(.27, .94, .82); m.emissiveIntensity = .25 + Math.sin(a.t * 6) * .12; }
  else if (a.parryFlash > 0) { m.emissive.setRGB(1, 1, 1); m.emissiveIntensity = a.parryFlash; a.parryFlash -= dt * 3; }
  else { m.emissive.setRGB(1, 1, 1); m.emissiveIntensity = .06; }
}

/* ================= PLAYER ================= */
const WEP = {
  fists: { name: 'Puños', melee: 1, dmg: 14, range: 1.7, heavy: 30, cost: 8, paint: null },
  knife: { name: 'Cuchillo', melee: 1, dmg: 26, range: 1.9, heavy: 50, cost: 9, paint: 'knife' },
  machete: { name: 'Machete', melee: 1, dmg: 36, range: 2.4, heavy: 75, cost: 12, paint: 'machete' },
  rev: { name: 'Revólver .38', gun: 1, dmg: 55, mag: 6, rof: .42, spread: .010, reload: 2.1, paint: 'rev', snd: 'shot', recoil: .055 },
  pistol: { name: 'Pistola 9 mm', gun: 1, dmg: 30, mag: 15, rof: .15, spread: .02, reload: 1.4, paint: 'pistol', snd: 'shot9', recoil: .028 },
};
const P = mkActor({ kind: 'player', look: LOOKS.player, hp: 100, x: casa.x0 + 9.5, z: casa.z0 + 2, face: Math.PI, speed: 0 });
Object.assign(P, { weps: ['fists'], wi: 0, ammo: { rev: 0, pistol: 0 }, mag: { rev: 0, pistol: 0 }, stam: 100, guard: false, guardT: 0, aim: false, aimK: 0, cd: 0, combo: 0, comboT: 0, roll: 0, rollDir: [0, 0], iframe: 0, reloadT: 0, lastHit: 99, illa: false, obsCd: 0, lunge: null, heavyT: 0 });
const curW = () => WEP[P.weps[P.wi]];
const curWid = () => P.weps[P.wi];

/* ================= INPUT ================= */
const keys = {}; const mouse = { l: false, r: false, dx: 0, dy: 0 }; let locked = false;
addEventListener('keydown', e => { if (e.ctrlKey && state === 'play') e.preventDefault(); if (e.repeat) { if (['Space', 'Tab'].includes(e.code)) e.preventDefault(); return; } keys[e.code] = true; onKey(e.code); if (['Space', 'Tab', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); });
addEventListener('keyup', e => { keys[e.code] = false; });
cv.addEventListener('mousedown', e => { S.initAudio(); if (state === 'play' && !locked && cv.requestPointerLock) { try { const r = cv.requestPointerLock(); if (r && r.catch) r.catch(noLock); } catch (_) { noLock(); } } if (e.button === 0) { mouse.l = true; onClick(); } if (e.button === 2) { mouse.r = true; onRight(true); } });
addEventListener('mouseup', e => { if (e.button === 0) mouse.l = false; if (e.button === 2) { mouse.r = false; onRight(false); } });
addEventListener('contextmenu', e => e.preventDefault());
function noLock() { if (!freeLook) { freeLook = true; toast('Mueve el ratón para mirar · flechas ← → también giran la cámara'); } }
document.addEventListener('pointerlockerror', noLock);
document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === cv; if (!locked && state === 'play') setPause(true); });
let lastMouseT = 0;
addEventListener('mousemove', e => { if (state === 'play') { if (Math.abs(e.movementX || 0) > 1) lastMouseT = now; const k = locked ? 1 : 1.6; mouse.dx += (e.movementX || 0) * k; mouse.dy += (e.movementY || 0) * k; } });
let freeLook = false;
addEventListener('wheel', e => { if (state === 'play') cycleWep(e.deltaY > 0 ? 1 : -1); }, { passive: true });
inkResize(innerWidth, innerHeight);
addEventListener('resize', () => { inkResize(innerWidth, innerHeight); renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });

/* ================= STATE / UI ================= */
let state = 'title', step = 0; const clues = {}; const stats = { time: 0, kills: 0, inoc: 0, parries: 0, heads: 0 };
let timeScale = 1, slowT = 0, hitStop = 0, shakeA = 0, now = 0;
function gainFx(t, col) { const d = document.createElement('div'); d.className = 'gain'; d.textContent = t; d.style.color = col; document.body.appendChild(d); setTimeout(() => d.remove(), 1100); const a = $('ammo'); if (a) { a.style.animation = 'none'; void a.offsetWidth; a.style.animation = 'amp .45s'; } }
function toast(t, cl) { const d = document.createElement('div'); d.className = 'toast' + (cl ? ' cl' : ''); d.textContent = t; $('toasts').appendChild(d); setTimeout(() => d.remove(), cl ? 4200 : 3400); while ($('toasts').children.length > 3) $('toasts').firstChild.remove(); }
function addClue(id) { if (clues[id]) return; clues[id] = 1; S.sfx('clue'); setTimeout(lingCheck, 0); toast('Nueva pista · ' + S.CL[id][0], 1); $('pn').textContent = Object.keys(clues).filter(k => k[0] !== '_').length; }
function setObj(t, target) { $('objt').textContent = t; objTarget = target || null; $('obj').classList.remove('flash'); void $('obj').offsetWidth; $('obj').classList.add('flash'); }
let objTarget = null;
let D = null, dlgCam = null;
const POR = { L: null, R: null, act: null, talkT: 0, blinkT: 2, fr: 'base', mood: 'n' };
function porDraw(side) { const id = POR[side]; const c = $(side === 'L' ? 'porL' : 'porR'); if (!id) { c.classList.remove('in', 'act'); return; } const act = POR.act === side; const im = portrait(id, act ? POR.mood : 'n', act ? POR.fr : 'base'); if (im) { const g = c.getContext('2d'); g.clearRect(0, 0, 600, 760); g.drawImage(im, 0, 0, 600, 760); } c.classList.add('in'); c.classList.toggle('act', act); }
function porSet(who, text) { if (!who || who === 'Nar' || !portrait(who)) { POR.act = null; porDraw('L'); porDraw('R'); return; } const side = who === 'Yo' ? 'L' : 'R'; POR[side] = who; POR.act = side; POR.mood = moodOf(text || ''); POR.fr = 'base'; porDraw('L'); porDraw('R'); }
function porClear() { POR.L = POR.R = POR.act = null; porDraw('L'); porDraw('R'); }
function updPor(dt) { if (!POR.act) return; let fr = 'base'; if (D && D.c < D.full.length) { POR.talkT += dt; fr = Math.floor(POR.talkT * 9) % 2 ? 'talk' : 'base'; } POR.blinkT -= dt; if (POR.blinkT < 0) { fr = 'blink'; if (POR.blinkT < -.12) POR.blinkT = 2 + Math.random() * 3; } if (fr !== POR.fr) { POR.fr = fr; porDraw(POR.act); } }
function say(lines, onEnd, focus) {
  D = { lines, i: -1, onEnd, c: 0, full: '' }; dlgCam = focus || null; state = 'dlg'; mouse.l = false; P.guard = false; P.aim = false;
  document.body.classList.add('cine'); $('dlg').classList.remove('hide'); nextLine();
}
function nextLine() {
  if (!D) return; if (D.c < D.full.length) { D.c = D.full.length; return; }
  if (D.song) { S.stopSong(); D.song = false; }
  D.i++; if (D.i >= D.lines.length) { V.stop(); const f = D.onEnd; D = null; dlgCam = null; porClear(); $('dlg').classList.add('hide'); document.body.classList.remove('cine'); state = 'play'; f && f(); return; }
  const L = D.lines[D.i];
  if (L[0] === 'fn') { L[1](); nextLine(); return; }
  const dl = $('dlg'), who = dl.querySelector('.who'), tx = dl.querySelector('.txt');
  if (L[0] === 'song') { V.stop(); S.initAudio(); const dur = S.playSong(); D.song = true; D.songStart = performance.now() / 1000; D.songDur = dur + .3; D.full = ''; D.c = 0; dl.classList.remove('nar'); who.textContent = 'Cinta VHS · «Para mi wawa» (1999)'; who.style.color = '#46f0d2'; tx.innerHTML = S.LYR.map((l, i) => `<div class="ly" data-i="${i}">${l}</div>`).join(''); return; }
  porSet(L[0], L[1]); const nar = L[0] === 'Nar'; dl.classList.toggle('nar', nar); who.textContent = nar ? '' : L[0]; who.style.color = S.WHO[L[0]] || '#ece4d2'; D.full = L[1]; D.c = 0; D.t0 = performance.now(); tx.textContent = ''; S.sfx('blip');
  if (L[2]) dlgCam = L[2];
}
function updDlg(dt) {
  updPor(dt); if (!D) return; const tx = $('dlg').querySelector('.txt');
  if (D.song) { const el = performance.now() / 1000 - D.songStart, li = S.songLine(el); tx.querySelectorAll('.ly').forEach((e, i) => { e.classList.toggle('on', i === li); e.classList.toggle('hum', li < 0); }); if (el > D.songDur) { D.song = false; nextLine(); } return; }
  if (D.c < D.full.length) { D.c = Math.min(D.full.length, D.c + dt * 55); tx.textContent = D.full.slice(0, D.c | 0); }
}
let docCb = null;
const ART = {};
const ARTGEN = { foto: A.fotoTatarabuelo, diario: A.diario, vhs: A.vhsClue, periodico: A.periodico, orden: A.orden, tablero: A.tablero, carteles: A.carteles, abuela: () => framed(portrait('Mama Justina')), mono1: () => snapMono() };
function framed(src) { const c = document.createElement('canvas'); c.width = 640; c.height = 800; const g = c.getContext('2d'); g.fillStyle = '#f2ede2'; g.fillRect(0, 0, 640, 800); g.drawImage(src, 20, 20, 600, 760); g.fillStyle = 'rgba(255,240,210,.08)'; g.fillRect(20, 20, 600, 760); return c; }
function clueArt(id) { if (!ARTGEN[id]) return null; if (!ART[id]) { try { ART[id] = ARTGEN[id](); } catch (e) { console.warn(e); return null; } } const c = document.createElement('canvas'); c.width = ART[id].width; c.height = ART[id].height; c.getContext('2d').drawImage(ART[id], 0, 0); return c; }
// phone photo of the monolith, rendered from the real scene
function snapMono() {
  const cam = new THREE.PerspectiveCamera(50, 4 / 3, .1, 600), m = spots.mono1; { const mw = CT.warp(m.x, m.z); cam.position.set(m.x + 4.5, mw + 1.6, m.z - 7); cam.lookAt(m.x, mw + 2.6, m.z); }
  const w = 800, h = 600, rtS = new THREE.WebGLRenderTarget(w, h); renderer.setRenderTarget(rtS); renderer.render(scene, cam); const px = new Uint8Array(w * h * 4); renderer.readRenderTargetPixels(rtS, 0, 0, w, h, px); renderer.setRenderTarget(null); rtS.dispose();
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), id = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = ((h - 1 - y) * w + x) * 4, o = (y * w + x) * 4; for (let k = 0; k < 3; k++) { let v = px[i + k] / 255; v = v / (v + .55) * 1.55; v = Math.pow(Math.min(1, v), 1 / 2.2); id.data[o + k] = v * 255 + (Math.random() - .5) * 22; } id.data[o + 3] = 255; }
  g.putImageData(id, 0, 0);
  const gl = g.createRadialGradient(w * .5, h * .45, 10, w * .5, h * .45, w * .5); gl.addColorStop(0, 'rgba(70,240,210,.25)'); gl.addColorStop(1, 'rgba(70,240,210,0)'); g.globalCompositeOperation = 'screen'; g.fillStyle = gl; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over';
  const vg = g.createRadialGradient(w / 2, h / 2, h * .3, w / 2, h / 2, w * .7); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.6)'); g.fillStyle = vg; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,.85)'; g.font = '600 20px "Barlow Condensed", sans-serif'; g.fillText('IMG_4471.JPG · 23:48 · Plaza de Armas', 18, h - 18); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2; g.strokeRect(w / 2 - 40, h / 2 - 40, 80, 80);
  return c;
}
function showDoc(id, cb) { const art = clueArt(id), box = $('docart'); box.innerHTML = ''; if (art) box.appendChild(art); $('doc').querySelector('.paper').classList.toggle('noart', !art); $('doct').textContent = S.CL[id][0]; $('docx').textContent = S.CL[id][1]; $('doc').classList.remove('hide'); state = 'doc'; docCb = cb; S.sfx('blip'); exitLock(); }
function closeDoc() { $('doc').classList.add('hide'); state = 'play'; const f = docCb; docCb = null; f && f(); }
$('docc').onclick = closeDoc;
function exitLock() { if (document.pointerLockElement) { suppressPause = true; document.exitPointerLock(); } }
let suppressPause = false;
function openJournal() { const l = $('jl'); l.innerHTML = ''; for (const id of S.CL_ORDER) { const e = document.createElement('div'); e.className = 'ent'; const et = document.createElement('div'); et.className = 'et'; const h = document.createElement('h4'), p = document.createElement('p'); if (clues[id]) { h.textContent = S.CL[id][0]; p.textContent = S.CL[id][1]; const a = clueArt(id); if (a) e.appendChild(a); } else { h.textContent = '¿?'; h.className = 'miss'; p.textContent = 'Pista sin descubrir.'; p.className = 'miss'; } et.append(h, p); e.appendChild(et); l.appendChild(e); } $('journal').classList.remove('hide'); state = 'journal'; exitLock(); }
function openLingUI() { if (step < 3) return; if (!clues.vhs) { toast('Aún no tienes nada que analizar.'); return; } state = 'ling'; exitLock(); openLing({ clues, step, toast, sfx: n => S.sfx(n), song: () => S.playSong(), close: () => { closeLing(); state = 'play'; lingCheck(); } }); }
let lingSeen = [0, 0, 0];
function lingCheck() { $('kHint').classList.toggle('hide', step < 3); const av = lingAvail(clues, step); const msg = ['Nuevo: «Análisis de la canción» — pulsa K. ¿Es quechua de verdad?', 'Análisis · Etapa II desbloqueada (K): los apuntes del profesor Aranda.', 'Análisis · Etapa III desbloqueada (K): los petroglifos de la cueva.']; for (let i = 0; i < 3; i++) if (av[i] && !lingSeen[i]) { lingSeen[i] = 1; setTimeout(() => toast(msg[i], 1), 1800); } }
function closeOv(id) { $(id).classList.add('hide'); state = 'play'; }
$('jc').onclick = () => closeOv('journal');
function setPause(on) { if (suppressPause) { suppressPause = false; return; } if (on && state === 'play') { $('pause').classList.remove('hide'); state = 'pause'; S.suspendAll(true); } else if (!on && state === 'pause') { $('pause').classList.add('hide'); state = 'play'; S.suspendAll(false); } }
$('resume').onclick = () => { setPause(false); try { cv.requestPointerLock(); } catch (_) { } };
function openMap() { state = 'map'; exitLock(); $('mapov').classList.remove('hide'); MV.x = P.x; MV.y = P.z; MV.z = Math.max(MV.z, 1.8); drawBigMap(); }
$('mapov').onclick = e => { if (e.target.id === 'mapov') closeOv('mapov'); };

function onKey(c) {
  if (state === 'title') return;
  if (c === 'KeyT' && (state === 'play' || state === 'pause')) { const d = !DAY; loadDayAssets().then(() => { applyTOD(d); toast(d ? 'Hora: tarde' : 'Hora: noche'); }); return; }
  if (state === 'dlg') { if (c === 'KeyE' || c === 'Space' || c === 'Enter') dlgAdvance(); return; }
  if (state === 'doc') { if (c === 'KeyE' || c === 'Escape' || c === 'Enter' || c === 'Space') closeDoc(); return; }
  if (state === 'ling') { if (c === 'KeyK' || c === 'Escape') { closeLing(); state = 'play'; lingCheck(); } return; }
  if (state === 'journal') { if (c === 'KeyJ' || c === 'Escape' || c === 'Tab') closeOv('journal'); return; }
  if (state === 'map') { if (c === 'KeyM' || c === 'Escape') closeOv('mapov'); else if (c === 'Equal' || c === 'NumpadAdd') mapZoom(1.4); else if (c === 'Minus' || c === 'NumpadSubtract') mapZoom(1 / 1.4); else if (c === 'KeyC') { MV.x = P.x; MV.y = P.z; drawBigMap(); } else if (c.startsWith('Arrow') || 'KeyWKeyAKeySKeyD'.includes(c)) { const d = 120 / MV.z; if (c === 'ArrowLeft' || c === 'KeyA') MV.x -= d; if (c === 'ArrowRight' || c === 'KeyD') MV.x += d; if (c === 'ArrowUp' || c === 'KeyW') MV.y -= d; if (c === 'ArrowDown' || c === 'KeyS') MV.y += d; drawBigMap(); } return; }
  if (state === 'pause') { if (c === 'Escape') setPause(false); return; }
  if (state !== 'play') return;
  if (c === 'Escape') { setPause(true); return; }
  if (c === 'KeyE') { if (P.bike) dismountBike(false); else if (curInt && curInt.hold) { holdIt = curInt; holdT = 0; } else interact(); }
  if (c === 'KeyJ' || c === 'Tab') openJournal();
  if (c === 'KeyK') openLingUI();
  if (c === 'KeyM') openMap();
  if (c === 'KeyV') observe();
  if (c === 'KeyR') reload();
  if (c === 'KeyL') { flashOn = !flashOn; S.sfx('click'); }
  if (P.bike) return;
  if (c === 'Space') { if (P.aim || P.guard || P.roll > 0) dodge(); else jump(); }
  if (c === 'KeyC' || c === 'AltLeft' || c === 'ControlLeft' || c === 'ControlRight') dodge();
  if (c === 'KeyQ') kickAttack();
  if (c === 'KeyF') heavyAttack();
  if (c.startsWith('Digit')) { const n = +c.slice(5) - 1; if (n >= 0 && n < P.weps.length && n !== P.wi) { P.wi = n; wepChanged(); } }
}
let dlgTap = 0;
function dlgAdvance() { const t = performance.now(); if (t - dlgTap < 160) return; dlgTap = t; nextLine(); }
addEventListener('pointerdown', e => { if (state === 'dlg' && e.button === 0) { S.initAudio(); dlgAdvance(); } }, true);
function onClick() {
  if (state === 'title') return;
  if (state === 'dlg') return;
  if (state !== 'play' || P.downT > 0) return;
  const w = curW();
  if (P.bike) { if (w.gun) fire(); return; }
  if (w.gun) { fire(); } else lightAttack();
}
function onRight(down) { if (state !== 'play' || P.downT > 0) return; if (P.bike) { if (down && curW().gun) startAim(); return; } const w = curW(); if (w.gun) { if (down) startAim(); } else { if (down) { P.guardT = now; } } }
function cycleWep(d) { if (P.weps.length < 2) return; P.wi = (P.wi + d + P.weps.length) % P.weps.length; wepChanged(); }
function wepChanged() { S.sfx('click'); P.reloadT = 0; P.wep = curW().paint; updHud(); const n = $('wepn'); n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop'); }
function giveWep(id, amm) { if (!P.weps.includes(id)) P.weps.push(id); P.wi = P.weps.indexOf(id); if (WEP[id].gun) { P.mag[id] = WEP[id].mag; P.ammo[id] += amm || 0; } wepChanged(); }

/* ================= INTERACTION ================= */
const ints = [];
function addInt(o) { o.r ??= 1.8; o.y ??= 1; ints.push(o); return o; }
let curInt = null, START = null;
function findInt() {
  curInt = null; let best = 1e9; const [fx, fz] = fwd(camYaw);
  for (const it of ints) { if (it.when && !it.when()) continue; const x = it.actor ? it.actor.x : it.x, z = it.actor ? it.actor.z : it.z; const dx = x - P.x, dz = z - P.z, d = Math.hypot(dx, dz); if (d > it.r) continue; const sc = d - (dx * fx + dz * fz) / (d || 1) * .6; if (sc < best) { best = sc; curInt = it; } }
  const el = $('prompt'); if (curInt && state === 'play') { el.querySelector('span').textContent = curInt.label; el.classList.remove('hide'); } else el.classList.add('hide');
}
let holdIt = null, holdT = 0;
function updHold(dt) {
  const ring = $('holdRing');
  if (holdIt && (holdIt !== curInt || !keys.KeyE || state !== 'play')) holdIt = null;
  if (holdIt) { holdT += dt; if (holdT >= holdIt.hold) { const it = holdIt; holdIt = null; holdT = 0; S.sfx('pick'); interact(it); } }
  const f = holdIt ? Math.min(1, holdT / holdIt.hold) : 0;
  ring.style.strokeDashoffset = (94.25 * (1 - f)).toFixed(2);
  $('prompt').classList.toggle('holding', !!holdIt);
  $('prompt').querySelector('small').textContent = curInt && curInt.hold ? 'mantén' : '';
}
function interact(force) { const it = force || curInt; if (it) { if (it.actor) { faceTo(it.actor, P.x, P.z); faceTo(P, it.actor.x, it.actor.z); } it.on(); } }
function faceTo(a, x, z) { a.face = Math.atan2(x - a.x, z - a.z); }

/* ================= WORLD QUERIES ================= */
function onDock(x, z) { const d = spots.muelle; return !!d && x > d.x0 - .1 && x < d.x1 + .1 && z > d.z0 && z < d.z1 + .5; }
function groundY(x, z) { return groundY0(x, z) + CT.warp(x, z); }
function groundY0(x, z) { if (onDock(x, z)) return -.55; const h = CT.hgt(x, z); if (h > .2) return h; for (const b of CT.bridges) if (x > b[0] && x < b[1] && Math.abs(z - CT.riverZ(x)) < CT.RW + 2.5) return .15; if (h < -1) return h; return CT.blockAt(x, z) ? .15 : 0; }
function collide(a, r, fy) {
  const wl = CT.warp(a.x, a.z); collideL(a, r, fy === undefined ? undefined : fy - wl, (a.y ?? 0) - wl);
}
const HG = new Map(); for (const H of CT.holes) for (let i = Math.floor(H.x0 / 16); i <= Math.floor(H.x1 / 16); i++) for (let j = Math.floor(H.z0 / 16); j <= Math.floor(H.z1 / 16); j++) { const k = i * 4096 + j; if (!HG.has(k)) HG.set(k, []); HG.get(k).push(H); }
function inHole(x, z, inner) { const L = HG.get(Math.floor(x / 16) * 4096 + Math.floor(z / 16)); if (!L) return null; for (const H of L) if (inner ? (x > H.ix0 && x < H.ix1 && z > H.iz0 && z < H.iz1) : (x > H.x0 && x < H.x1 && z > H.z0 && z < H.z1)) return H; return null; }
function collideL(a, r, fy, ayL) {
  const hole = inHole(a.x, a.z);
  for (let it = 0; it < 3; it++) for (const b of CT.near(a.x, a.z)) {
    if (b.low && a.kind === 'dog') continue;
    if (b.door && casaInt.door && (casaInt.door.open || casaInt.door.a > .55)) continue;
    if (hole && b.bld) continue;
    if ((b.y0 || 0) > (fy ?? ayL) + 1.95) continue;
    if (fy !== undefined && b.h < 2.2 && (b.y0 || 0) + b.h <= fy + .42) continue;
    const cx = clamp(a.x, b.x0, b.x1), cz = clamp(a.z, b.z0, b.z1), dx = a.x - cx, dz = a.z - cz, d2 = dx * dx + dz * dz;
    if (d2 < r * r) { if (d2 > 1e-6) { const d = Math.sqrt(d2), k = (r - d) / d; a.x += dx * k; a.z += dz * k; } else { const l = a.x - b.x0, rr2 = b.x1 - a.x, t = a.z - b.z0, bo = b.z1 - a.z, m = Math.min(l, rr2, t, bo); if (m === l) a.x = b.x0 - r; else if (m === rr2) a.x = b.x1 + r; else if (m === t) a.z = b.z0 - r; else a.z = b.z1 + r; } }
  }
  if (CT.inRiver(a.x, a.z)) { const rz = CT.riverZ(a.x); a.z = a.z < rz ? rz - CT.RW - .9 : rz + CT.RW + .9; }
  if (CT.inLagoon(a.x, a.z) && !onDock(a.x, a.z)) { for (let i = 0; i < 40 && CT.inLagoon(a.x, a.z); i++) { const dx = a.x - CT.LAG.x, dz = a.z - CT.LAG.z, l = Math.hypot(dx, dz) || 1; a.x += dx / l * .4; a.z += dz / l * .4; } if (a === P && !P._lagHint) { P._lagHint = 1; toast('El agua de la laguna está helada. Mejor por el muelle.'); } }
  a.x = clamp(a.x, 2, 1998); a.z = clamp(a.z, 2, 1998);
}
function solidAt(x, y, z) { y -= CT.warp(x, z); if (y < CT.hgt(x, z) - .05 && !onDock(x, z)) return true; const hl = inHole(x, z, true); for (const b of CT.near(x, z)) if (!(hl && b.bld && y < hl.h) && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && y > (b.y0 || 0) - .05 && y < (b.y0 || 0) + b.h + (b.h > 3 && !b.roof ? 2.6 : 0) && !b.inv) return true; for (const I of interiors) if (x > I.x0 && x < I.x1 && z > I.z0 && z < I.z1 && y > I.H) return true; return false; }
function inInterior(x, z) { for (const I of interiors) if (x > I.x0 + .2 && x < I.x1 - .2 && z > I.z0 + .2 && z < I.z1 - .2) return I; return null; }
function rayWorld(o, d, maxD) { // returns distance to first solid
  const step = .35; for (let t = .3; t < maxD; t += step) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; if (solidAt(x, y, z)) return t; } return maxD;
}
function los(a, b) { const o = { x: a.x, y: a.y + 1.5, z: a.z }, dx = b.x - a.x, dy = (b.y + 1.4) - (a.y + 1.5), dz = b.z - a.z, L = Math.hypot(dx, dy, dz); const d = { x: dx / L, y: dy / L, z: dz / L }; return rayWorld(o, d, L - .5) >= L - .5; }

/* ================= FX ================= */
const fxs = []; FX.initFx(scene, { groundY: (x, z) => groundY(x, z), solidAt: (x, y, z) => solidAt(x, y, z) }); let fovKick = 0;
const sparkT = X.mkTex(X.radial([[0, 'rgba(255,255,255,1)'], [.3, 'rgba(255,255,255,.6)'], [1, 'rgba(255,255,255,0)']], 64));
const partGeo = new THREE.BufferGeometry(), PMAX = 1500, pPos = new Float32Array(PMAX * 3), pCol = new Float32Array(PMAX * 3), parts = [];
partGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); partGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
const pPoints = new THREE.Points(partGeo, new THREE.PointsMaterial({ size: .13, map: sparkT, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); pPoints.frustumCulled = false; scene.add(pPoints);
function burst(x, y, z, n, col, sp = 3, life = .5, grav = -9) { const c = new THREE.Color(col); for (let i = 0; i < n && parts.length < PMAX; i++) parts.push({ x, y, z, vx: rnd(-1, 1) * sp, vy: rnd(-.3, 1) * sp, vz: rnd(-1, 1) * sp, l: life * rnd(.5, 1), L: life, r: c.r, g: c.g, b: c.b, grav }); }
function updParts(dt) { let n = 0; for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.l -= dt; if (p.l <= 0) { parts.splice(i, 1); continue; } p.vy += p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0) { p.y = 0; p.vy *= -.3; p.vx *= .5; p.vz *= .5; } } for (const p of parts) { const k = p.l / p.L; pPos[n * 3] = p.x; pPos[n * 3 + 1] = p.y; pPos[n * 3 + 2] = p.z; pCol[n * 3] = p.r * k; pCol[n * 3 + 1] = p.g * k; pCol[n * 3 + 2] = p.b * k; n++; } partGeo.setDrawRange(0, n); partGeo.attributes.position.needsUpdate = true; partGeo.attributes.color.needsUpdate = true; }
const tracerM = new THREE.LineBasicMaterial({ color: 0xffe0a0, transparent: true, blending: THREE.AdditiveBlending });
function tracer(a, b, col) { const g = new THREE.BufferGeometry().setFromPoints([a, b]); const l = new THREE.Line(g, col ? new THREE.LineBasicMaterial({ color: col, transparent: true, blending: THREE.AdditiveBlending }) : tracerM.clone()); scene.add(l); fxs.push({ o: l, t: .07, T: .07, kind: 'line' }); }
const flashT = X.mkTex(X.radial([[0, 'rgba(255,255,240,1)'], [.2, 'rgba(255,220,140,.9)'], [.5, 'rgba(255,150,60,.3)'], [1, 'rgba(255,100,0,0)']]));
const tempLights = [];
function muzzle(x, y, z, col = 0xffc070, s = .9) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashT, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, color: col })); sp.scale.setScalar(s); sp.position.set(x, y, z); scene.add(sp); fxs.push({ o: sp, t: .06, T: .06, kind: 'spr' }); tempLights.push({ ref: {}, x, y, z, c: col, i: 60, t: .07 }); }
const arcT = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 256, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.8, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,.9)'); g.fillStyle = gr; g.fillRect(0, 20, 256, 24); return X.mkTex(c); })();
function swoosh(a, col = 0xffffff, heavy) { const g = new THREE.RingGeometry(1.1, heavy ? 1.9 : 1.6, 24, 1, -1.2, 2.4); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: arcT, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, color: col, opacity: .8 })); m.rotation.x = -Math.PI / 2 + (heavy ? 0 : .3); const grp = new THREE.Group(); grp.add(m); grp.position.set(a.x, a.y + 1.15, a.z); grp.rotation.y = a.face - Math.PI / 2; scene.add(grp); fxs.push({ o: grp, t: .16, T: .16, kind: 'arc', m }); }
function updFx(dt) { for (let i = fxs.length - 1; i >= 0; i--) { const f = fxs[i]; f.t -= dt; const k = Math.max(0, f.t / f.T); if (f.kind === 'line') f.o.material.opacity = k; else if (f.kind === 'spr') f.o.material.opacity = k; else if (f.kind === 'arc') { f.m.material.opacity = k * .8; f.o.rotation.y += dt * 9; } else if (f.kind === 'ring') { f.o.scale.setScalar(1 + (1 - k) * f.s); f.o.material.opacity = k * .7; } if (f.t <= 0) { scene.remove(f.o); f.o.traverse?.(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); fxs.splice(i, 1); } } }
function ringFx(x, y, z, s, col) { const m = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: col, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.position.set(x, y, z); scene.add(m); fxs.push({ o: m, t: .7, T: .7, kind: 'ring', s }); }
function shake(a) { shakeA = Math.max(shakeA, a); }
// ---- combat feedback: enemy bars, damage numbers, kill feed, crosshair kick ----
const ebars = new Map(), dnums = []; let crossK = 0, killStreak = 0, killStreakT = 0;
function dmgNum(a, dmg, crit, kill) {
  const d = document.createElement('div'); d.className = 'dnum' + (kill ? ' kill' : crit ? ' crit' : '') + (a.alien && a.rev && !kill ? ' al' : '');
  d.textContent = kill ? '✕' : Math.max(1, Math.round(dmg)); $('fxl').appendChild(d);
  dnums.push({ d, x: a.x + rnd(-.35, .35), y: a.y + 1.85 + rnd(0, .25), z: a.z + rnd(-.35, .35), t: 0, vx: rnd(-.5, .5), big: kill ? 1.6 : crit ? 1.3 : 1 });
}
function killFeed(a) {
  killStreak = killStreakT > 0 ? killStreak + 1 : 1; killStreakT = 4;
  const d = document.createElement('div'); d.className = a.alien ? 'al' : '';
  d.innerHTML = (a.kind === 'boss' ? 'PREFECTO · DOBLE DESTRUIDO' : a.alien ? 'DOBLE ELIMINADO' : 'NEUTRALIZADO') + (killStreak > 1 ? `<em>×${killStreak}</em>` : '');
  $('kfeed').appendChild(d); setTimeout(() => d.remove(), 2700); while ($('kfeed').children.length > 4) $('kfeed').firstChild.remove();
}
function updCombatFx(dt) {
  killStreakT -= dt; crossK = Math.max(0, crossK - dt * 5); $('cross').style.setProperty('--s', (14 + crossK * 14).toFixed(1) + 'px');
  P.hpG = P.hpG ?? P.hp; if (P.hp > P.hpG) P.hpG = P.hp; else if (now - (P.lastHitT || 0) > .45) P.hpG = Math.max(P.hp, P.hpG - dt * 40); $('hpg').style.width = P.hpG + '%';
  const seen = new Set();
  for (const a of actors) {
    if (a === P || !a.alive || a.kind === 'dog' || a.away) continue;
    const recent = now - (a.lastHitT || -99) < 4, d = Math.hypot(a.x - P.x, a.z - P.z);
    if (!(recent || (a.hostile && (a.revealed || !a.alien || a.kind === 'boss') && d < 26)) || d > 45 || a.kind === 'boss') continue;
    const sp = project(a.x, a.y + 2.12, a.z); if (!sp.vis) continue;
    let e = ebars.get(a); if (!e) { e = document.createElement('div'); e.className = 'ebar'; e.innerHTML = '<b></b><div><i class="g"></i><i class="f"></i></div>'; $('fxl').appendChild(e); ebars.set(a, e); }
    seen.add(a); a.hpMax = a.hpMax || Math.max(1, a.hp); const fr = clamp(a.hp / a.hpMax, 0, 1);
    a.hpG = a.hpG ?? fr; if (fr > a.hpG) a.hpG = fr; else if (now - (a.lastHitT || 0) > .4) a.hpG = Math.max(fr, a.hpG - dt * .9);
    e.classList.toggle('al', !!(a.alien && a.rev)); e.firstChild.textContent = a.alien && a.rev ? 'doble' : a.kind === 'police' ? 'policía' : a.brawler ? 'peleador' : '';
    e.querySelector('.f').style.width = fr * 100 + '%'; e.querySelector('.g').style.width = a.hpG * 100 + '%';
    const sc = clamp(9 / Math.max(3, d), .55, 1.25); e.style.transform = `translate(${sp.x.toFixed(1)}px,${sp.y.toFixed(1)}px) translateY(-100%) scale(${sc.toFixed(3)})`; e.style.left = '0'; e.style.top = '0'; e.style.opacity = '1';
  }
  for (const [a, e] of ebars) if (!seen.has(a)) { if (!a.alive || !actors.includes(a)) { e.remove(); ebars.delete(a); } else e.style.opacity = '0'; }
  for (let i = dnums.length - 1; i >= 0; i--) { const n = dnums[i]; n.t += dt; if (n.t > .95) { n.d.remove(); dnums.splice(i, 1); continue; }
    n.y += dt * (1.6 - n.t * 1.4); n.x += n.vx * dt; const sp = project(n.x, n.y, n.z); if (!sp.vis) { n.d.style.opacity = 0; continue; }
    const pop = n.t < .12 ? 1 + (1 - n.t / .12) * .8 : 1; n.d.style.transform = `translate(${sp.x.toFixed(1)}px,${sp.y.toFixed(1)}px) translate(-50%,-50%) scale(${(pop * n.big).toFixed(2)})`; n.d.style.left = '0'; n.d.style.top = '0';
    n.d.style.opacity = n.t > .6 ? (1 - (n.t - .6) / .35).toFixed(2) : '1'; }
}
function hitmarker(kill) { const h = $('hitm'); h.classList.remove('on', 'kill'); void h.offsetWidth; h.classList.add('on'); if (kill) h.classList.add('kill'); }

/* ================= BUBBLES (speech) ================= */
function bubble(a, text, dur = 2.6) { if (a.dead || a.alive === false) return; if (!a.bubble) { a.bubble = document.createElement('div'); a.bubble.className = 'bub'; $('bubs').appendChild(a.bubble); } a.bubble.textContent = text; a.sayT = dur; a.bubble.style.display = 'block'; }

/* ================= COMBAT: PLAYER ================= */
let camYaw = Math.PI, camPitch = .12, camDist = 3.4;
function meleeTarget(range) {
  let best = null, bs = 1e9; const [fx, fz] = fwd(P.moveYaw ?? camYaw);
  for (const a of actors) { if (a === P || !a.alive || a.kind === 'dog') continue; const dx = a.x - P.x, dz = a.z - P.z, d = Math.hypot(dx, dz); if (d > range + 2.2) continue; const ang = (dx * fx + dz * fz) / (d || 1); if (ang < .1 && d > 1.2) continue; const pri = (a.hostile ? 0 : 6) + d - ang * 1.5; if (pri < bs) { bs = pri; best = a; } }
  return best;
}
function lightAttack() {
  if (P.roll > 0 || P.cd > 0 || P.stun > 0) return; const w = curW();
  if (P.stam < 4) { toast('Sin aliento'); return; }
  const t = meleeTarget(w.range);
  // counter-kill
  if (t && t.stag > 0 && t.hostile) { execute(t); return; }
  P.combo = P.comboT > 0 ? (P.combo + 1) % 3 : 0; P.comboT = .75; P.cd = .34 + (P.combo === 2 ? .12 : 0);
  P.act = 'atk'; P.actT = 0; P.atkLen = .3; P.atkId = (P.atkId || 0) + 1; P.stam -= w.cost * .5; S.sfx('whoosh');
  if (t) { faceTo(P, t.x, t.z); const d = Math.hypot(t.x - P.x, t.z - P.z); if (d > w.range * .8) P.lunge = { t: .14, k: Math.min(d - w.range * .6, 3.2) / .14 }; }
  else P.face = camYaw;
  swoosh(P, 0xffffff, false);
  P.pend = { t: .11, f: () => meleeHit(w, P.combo === 2 ? 1.35 : 1, false) };
}
function heavyAttack() {
  if (state !== 'play' || P.roll > 0 || P.cd > 0 || P.stun > 0) return; const w = curW(); if (w.gun) { return; }
  if (P.stam < 15) { toast('Sin aliento'); return; }
  const t = meleeTarget(w.range); if (t && t.stag > 0 && t.hostile) { execute(t); return; }
  P.cd = .75; P.act = 'atk'; P.actT = 0; P.atkLen = .55; P.atkId = (P.atkId || 0) + 1; P.stam -= 22; S.sfx('heavy');
  if (t) { faceTo(P, t.x, t.z); const d = Math.hypot(t.x - P.x, t.z - P.z); if (d > w.range * .8) P.lunge = { t: .2, k: Math.min(d - w.range * .6, 4) / .2 }; } else P.face = camYaw;
  P.pend = { t: .26, f: () => { swoosh(P, 0xffd0a0, true); meleeHit(w, w.heavy / w.dmg, true); } };
}
function meleeHit(w, mult, heavy) {
  if (!P.alive) return; let hits = 0; const [fx, fz] = fwd(P.face);
  for (const a of [...actors]) { if (a === P || !a.alive || a.kind === 'dog') continue; const dx = a.x - P.x, dz = a.z - P.z, d = Math.hypot(dx, dz); if (d > w.range + .7) continue; if ((dx * fx + dz * fz) / (d || 1) < .2 && d > .9) continue;
    if (a.guarding && !heavy && a.hostile && ((a.x - P.x) * Math.sin(a.face) + (a.z - P.z) * Math.cos(a.face)) < 0) { S.sfx('block'); burst(a.x, a.y + 1.3, a.z, 10, 0xfff0c0, 4, .25); a.guardHits = (a.guardHits || 0) + 1; push(a, dx / d, dz / d, 2); hits++; continue; }
    damage(a, w.dmg * mult, { dir: [dx / (d || 1), dz / (d || 1)], kb: heavy ? 8 : 4.5, melee: true, heavy }); if (heavy && a.alive && Math.random() < .35) knockDown(a, rnd(1.6, 2.2), dx / (d || 1), dz / (d || 1), 4.5); hits++; }
  if (hits) { hitStop = heavy ? .09 : .05; shake(heavy ? .35 : .18); }
}
function execute(t) {
  P.cd = .6; P.act = 'atk'; P.actT = 0; P.atkLen = .4; faceTo(P, t.x, t.z); const d = Math.hypot(t.x - P.x, t.z - P.z); if (d > 1.4) P.lunge = { t: .12, k: (d - 1.2) / .12 };
  slow(.22, .55); S.sfx('heavy'); P.pend = { t: .1, f: () => { swoosh(P, 0x46f0d2, true); damage(t, 999, { dir: [Math.sin(P.face), Math.cos(P.face)], kb: 6, melee: true, exec: true }); shake(.5); hitStop = .12; } };
  flashUI('exec');
}
function slow(scale, dur) { timeScale = scale; slowT = dur; }
function push(a, dx, dz, k) { a.vx += dx * k; a.vz += dz * k; }
/* jump / vault / climb */
// true if a tall solid (wall, shop counter, car) occupies this point
function blockedAt(x, z) { for (const b of CT.near(x, z)) if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && !b.inv && (b.h || 0) > .9) return true; return false; }
function topAt(x, z, fy, maxStep) { const wl = CT.warp(x, z); fy -= wl; let t = groundY0(x, z); for (const b of CT.near(x, z)) if (x > b.x0 - .05 && x < b.x1 + .05 && z > b.z0 - .05 && z < b.z1 + .05 && !b.inv) { const top = (b.y0 || 0) + b.h; if (top <= fy + maxStep && top > t) t = top; } return t + wl; }
function jump() {
  if (P.air || P.vault || P.stun > 0 || !P.alive || P.stam < 8) return;
  let dx = P.vx, dz = P.vz, sp = Math.hypot(dx, dz); if (sp < .5) { [dx, dz] = fwd(P.face); sp = 0; } else { dx /= sp; dz /= sp; }
  // probe ahead for an obstacle
  for (let d = .45; d <= 1.9; d += .15) {
    const x = P.x + dx * d, z = P.z + dz * d;
    for (const b of CT.near(x, z)) { if (b.inv || !(x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1)) continue; const top = (b.y0 || 0) + b.h, rise = top - P.y; if (rise < .3 || rise > 1.75) continue;
      // thickness along direction: march until out
      let e = d; while (e < d + 2.6) { const ex = P.x + dx * e, ez = P.z + dz * e; if (!(ex > b.x0 && ex < b.x1 && ez > b.z0 && ez < b.z1)) break; e += .1; }
      const thick = e - d, lx = P.x + dx * (e + .55), lz = P.z + dz * (e + .55);
      if (thick < 1.0 && !solidAt(lx, P.y + 1.7, lz)) { P.vault = { t: 0, T: rise < .8 ? .42 : .6, x0: P.x, z0: P.z, y0: P.y, x1: lx, z1: lz, top }; P.stam -= 8; S.sfx('whoosh', .6); P.face = Math.atan2(dx, dz); return; }
      // climb onto it
      P.air = true; P.vy = Math.sqrt(2 * 20 * (rise + .35)); P.jvx = dx * Math.max(2.2, sp * .6); P.jvz = dz * Math.max(2.2, sp * .6); P.stam -= 8; S.sfx('roll', .5); return; }
  }
  P.air = true; P.vy = 6.2; P.jvx = P.vx; P.jvz = P.vz; P.stam -= 6; S.sfx('roll', .4);
}
function dodge() {
  if (P.roll > 0 || P.stam < 20 || P.stun > 0) return; P.stam -= 20; P.roll = .5; P.iframe = .38; S.sfx('roll');
  let mx = 0, mz = 0; const [fx, fz] = fwd(camYaw); if (keys.KeyW) { mx += fx; mz += fz; } if (keys.KeyS) { mx -= fx; mz -= fz; } if (keys.KeyA) { mx += fz; mz -= fx; } if (keys.KeyD) { mx -= fz; mz += fx; }
  const l = Math.hypot(mx, mz); if (l < .1) { mx = -fx; mz = -fz; } else { mx /= l; mz /= l; } P.rollDir = [mx, mz]; if (!P.aim) P.face = Math.atan2(mx, mz);
}
function reload() { const id = curWid(), w = WEP[id]; if (!w.gun || P.reloadT > 0) return; if (P.mag[id] >= w.mag) return; if (P.ammo[id] <= 0) { toast('Sin munición'); return; } P.reloadT = w.reload; S.sfx('reload'); if (id === 'rev') { const [fx, fz] = fwd(P.face), n = w.mag - P.mag[id]; for (let i = 0; i < n; i++) FX.casing(P.x + fx * .3, P.y + 1.1, P.z + fz * .3, rnd(-.4, .4), rnd(-.4, .4), -fx * .3, -fz * .3); } }
let aimSnap = null;
function startAim() { // GTA-style soft lock on aim start
  let best = null, bs = .45; const [fx, fz] = fwd(camYaw);
  for (const a of actors) { if (!a.alive || !a.hostile || a === P) continue; const dx = a.x - P.x, dz = a.z - P.z, d = Math.hypot(dx, dz); if (d > 35) continue; const ang = Math.acos(clamp((dx * fx + dz * fz) / d, -1, 1)); if (ang < bs && los(P, a)) { bs = ang; best = a; } }
  if (best) { const c = camera.position, dx = best.x - c.x, dz = best.z - c.z, d = Math.hypot(dx, dz); aimSnap = { yaw: Math.atan2(dx, dz), pitch: -Math.atan2((best.y + 1.3) - c.y, d), t: .18 }; }
}
const ray = new THREE.Raycaster();
function fire() {
  const id = curWid(), w = WEP[id];
  if (P.cd > 0 || P.reloadT > 0 || P.roll > 0 || P.stun > 0) return;
  if (P.mag[id] <= 0) { S.sfx('empty'); P.cd = .25; if (P.ammo[id] > 0) reload(); else toast('Sin munición'); return; }
  P.mag[id]--; P.shotId = (P.shotId || 0) + 1; P.aimKick = 1; P.cd = w.rof; if (!P.bike) { P.face = camYaw; P.act = 'aim'; } P.aimHold = .6; S.sfx(w.snd); shake(.12); crossK = 1; { const am = $('ammo'); am.classList.remove('pulse'); void am.offsetWidth; am.classList.add('pulse'); }
  // ray from camera through crosshair with spread
  const spr = (P.aim ? w.spread : w.spread * 3.5) * (1 + P.bloom * 6) + (P.mv > .5 && !P.bike ? .012 : 0) + (P.bike ? .012 + P.bike.v * .0016 : 0);
  ray.setFromCamera(new THREE.Vector2(rnd(-spr, spr), rnd(-spr, spr) * 1.2), camera);
  const o = ray.ray.origin, d = ray.ray.direction;
  let best = null, bt = 160;
  const wt = rayWorld({ x: o.x + d.x * camDistNow, y: o.y + d.y * camDistNow, z: o.z + d.z * camDistNow }, d, 160) + camDistNow; bt = wt;
  for (const a of actors) { if (a === P || !a.alive) continue; // ray vs vertical capsule
    const ox = o.x - a.x, oz = o.z - a.z, A = d.x * d.x + d.z * d.z, B = 2 * (ox * d.x + oz * d.z), r = a.kind === 'dog' ? .35 : .32, Cc = ox * ox + oz * oz - r * r, disc = B * B - 4 * A * Cc; if (disc < 0) continue;
    const t = (-B - Math.sqrt(disc)) / (2 * A); if (t < camDistNow || t > bt) continue; const hy = o.y + d.y * t - a.y; const top = a.kind === 'dog' ? .7 : (a.fall > .5 ? .5 : 1.78); if (hy < 0 || hy > top) continue; bt = t; best = { a, hy }; }
  let carHit = null; for (const c of cars) { if (!c.active || !c.g.visible || c.x == null || c.wreck > 0) continue; const h = carHit; const r = rayCar(c, o, d, bt); if (r && r.t < bt && r.t > camDistNow) { bt = r.t; carHit = r; best = null; } else carHit = h; }
  const hp = new THREE.Vector3(o.x + d.x * bt, o.y + d.y * bt, o.z + d.z * bt);
  if (carHit) { const [fx0, fz0] = fwd(P.bike ? camYaw : P.face), mz0 = new THREE.Vector3(P.x + fx0 * .55 + fz0 * .18, P.y + (P.bike ? 1.62 : 1.42), P.z + fz0 * .55 - fx0 * .18); muzzle(mz0.x, mz0.y, mz0.z); tracer(mz0, hp); FX.muzzleSmoke(mz0.x, mz0.y, mz0.z, fx0, fz0); P.bloom = Math.min(1, P.bloom + .35); camPitch -= w.recoil; alertShots(P.x, P.z);
    if (carHit.rider) shootRider(carHit.c, w.dmg * (carHit.head ? 2.6 : 1), d, carHit.head); else { FX.impact(hp.x, hp.y, hp.z, d.x, d.y, d.z, 'metal'); burst(hp.x, hp.y, hp.z, 16, 0xffe0a0, 5, .25); S.sfx('ricochet', .8); const c = carHit.c; c.honk = Math.max(c.honk || 0, 1); if (c.speed > 2) c.speed = Math.min(14, c.speed * 1.25); }
    return; }
  const [fx, fz] = fwd(P.bike ? camYaw : P.face), mz = new THREE.Vector3(P.x + fx * .55 + fz * .18, P.y + (P.bike ? 1.62 : 1.42), P.z + fz * .55 - fx * .18);
  muzzle(mz.x, mz.y, mz.z); tracer(mz, hp); FX.muzzleSmoke(mz.x, mz.y, mz.z, fx, fz); fovKick = Math.max(fovKick, w.recoil * 40 + 1.2);
  if (id !== 'rev') FX.casing(mz.x - fx * .3, mz.y - .05, mz.z - fz * .3, fz, -fx, fx, fz);
  P.bloom = Math.min(1, P.bloom + .35); camPitch -= w.recoil; camYaw += rnd(-.012, .012);
  alertShots(P.x, P.z);
  if (best) { const a = best.a, head = best.hy > 1.5 && a.kind !== 'dog'; damage(a, w.dmg * (head ? 2.6 : 1), { dir: [d.x, d.z], kb: 2.5, head, gun: true }); S.sfx(a.alien && a.rev ? 'hitalien' : 'hitflesh', head ? 1.2 : .9); if (head) stats.heads++; burst(hp.x, hp.y, hp.z, 14, a.alien ? 0x46f0d2 : 0x8a1010, 3, .5); }
  else if (bt < 159) { const onG = hp.y - groundY(hp.x, hp.z) < .18, car = !onG && cars.some(c => Math.hypot(c.x - hp.x, c.z - hp.z) < 2.6), kind = onG ? 'ground' : car ? 'metal' : 'wall';
    FX.impact(hp.x, hp.y, hp.z, d.x, d.y, d.z, kind); const dv = Math.min(1, 14 / (bt + 4)); if (kind === 'metal') { burst(hp.x, hp.y, hp.z, 16, 0xffe0a0, 5, .25); S.sfx('ricochet', dv); } else { burst(hp.x, hp.y, hp.z, 6, 0xfff0d0, 3, .18); S.sfx('thud', dv * (kind === 'ground' ? .7 : 1)); if (Math.random() < .25) S.sfx('ricochet', dv * .5); } }
}
function damage(a, dmg, o = {}) {
  if (!a.alive) return;
  if (a === P) { playerHurt(dmg, o); return; }
  a.flashT = .12;
  if (a.kind === 'boss' && o.exec) dmg = 220;
  a.hpMax = a.hpMax || Math.max(1, a.hp); a.lastHitT = now; const hpBefore = a.hp;
  a.hp -= dmg; a.hitFlash = 1; a.hurtT = .35; a.act = 'hurt';
  if (o.dir) push(a, o.dir[0], o.dir[1], o.kb || 2);
  if (a.kind !== 'dog') a.stag = 0;
  if (a.alien) { a.rev = 1; a.revealed = true; makeHostile(a); }
  else if (a.kind === 'civ' && !a.hostile) { if (!a.hurtCounted) { a.hurtCounted = 1; stats.inoc++; toast('Herido: una persona real. Los dobles no sangran rojo.'); }
    const r = a.temper ?? (a.temper = Math.random()), fighter = !a.npc && !a.vendor && r < (a.look && a.look.f ? .18 : .4) && (o.melee || Math.random() < .3);
    if (fighter) { a.hostile = true; a.brawler = true; a.calmT = 16; a.ai = 'melee'; a.wep = null; a.speed = 3.3; a.cd = .4; a.flee = 0; bubble(a, pick(['¡Ahora sí, oe! ¡Ven!', '¿¡Qué te pasa, causa!? ¡Ven pues!', '¡Te voy a sacar la mugre!']), 2); S.sfx('scream', .4);
      for (const b of actors) if (b !== a && b.kind === 'civ' && b.alive && !b.hostile && !b.npc && !b.alien && Math.hypot(b.x - a.x, b.z - a.z) < 9 && Math.random() < .25 && !(b.look && b.look.f)) { b.hostile = true; b.brawler = true; b.calmT = 14; b.ai = 'melee'; b.wep = null; b.speed = 3.2; b.cd = 1.2; bubble(b, '¡Oe, déjalo! ¡Abusivo!', 2); break; } }
    else if (r < .62 && !a.npc) { a.guardT = 1.1; a.guarding = true; a.flee = 0; a.backT = 1.2; bubble(a, pick(['¡Ya, ya! ¡Tranquilo!', '¡Oye, qué haces!', '¡No me pegues!']), 1.8); }
    else { a.flee = 8; bubble(a, '¡Aaay! ¿¡Qué te pasa!?'); S.sfx('scream', .8); }
    for (const b of actors) if (b !== a && !b.hostile && b.kind === 'civ' && b.alive && !b.npc && Math.hypot(b.x - a.x, b.z - a.z) < 14 && Math.random() < .7) { b.flee = rnd(4, 8); b.fx = P.x; b.fz = P.z; if (!b.sayT && Math.random() < .4) bubble(b, pick(['¡Policía!', '¡Lo está matando!', '¡Auxilio!', '¡Llamen a alguien!']), 1.8); } }
  if (a.hostile && a.alive && o.melee && a.kind !== 'boss') { a.comboN = (now - (a.comboLast || 0) < 1.3 ? (a.comboN || 0) : 0) + 1; a.comboLast = now; if (a.comboN >= 3) { a.comboN = 0; a.stag = .9; a.act = 'stag'; a.atk = null; releaseToken(a); if (a.tele) a.tele.visible = false; } }
  hitmarker(a.hp <= 0); dmgNum(a, Math.min(dmg, hpBefore), o.heavy || o.exec || o.head || dmg >= 40, a.hp <= 0);
  { const e = ebars.get(a); if (e) { e.classList.remove('hit'); void e.offsetWidth; e.classList.add('hit'); } }
  if (a.hp <= 0 && (a.hostile || a.alien)) killFeed(a);
  if (o.melee) burst(a.x, a.y + 1.2, a.z, o.heavy ? 22 : 12, a.alien ? 0x46f0d2 : 0x9a1010, 3.5, .45);
  if (o.melee) S.sfx(o.heavy ? 'heavy' : 'hit');
  if (a.hp <= 0) kill(a, o);
  else if (a.hostile && a.kind !== 'boss' && !a.stag && Math.random() < .4) a.guardT = rnd(.6, 1.6);
}
function kill(a, o) {
  a.alive = false; a.hp = 0; a.dead = true; a.act = 'hurt'; if (a.bubble) a.bubble.style.display = 'none'; a.sayT = 9e9; S.sfx(a.alien ? 'die' : 'hurt');
  if (a.alien) { stats.kills++; S.sfx('kill'); a.dissolve = 1.2; FX.ashPuff(a.x, a.y, a.z); if (o && (o.gun || o.melee) && !o.exec) slow(.3, .28); burst(a.x, a.y + 1, a.z, 22, 0x46f0d2, 1.6, 1.1, 1.5); a.onDie && a.onDie(a); if (a.drop) dropItem(a.x, a.z, a.drop); else if (Math.random() < .75) dropItem(a.x + .4, a.z + .3, Math.random() < .2 ? 'heal' : 'ammo', 6 + (Math.random() * 3 | 0) * 3); }
  else { a.fallT = 0; a.onDie && a.onDie(a); }
  if (a.token) { a.token = false; }
}
function playerHurt(dmg, o) {
  if (P.iframe > 0 || !P.alive || state !== 'play') return false;
  P.lastHitT = now; { const w = $('hpw'); w.classList.remove('hit'); void w.offsetWidth; w.classList.add('hit'); }
  P.hp -= dmg; P.lastHit = 0; P.hitFlash = 1; S.sfx('hurt'); shake(.3); $('dmg').style.opacity = 1; GRADE.uniforms.hurt.value = Math.min(1, GRADE.uniforms.hurt.value + .5);
  if (o.dir) { const d = $('dmgdir'); d.style.setProperty('--a', (Math.atan2(o.dir[0], o.dir[1]) - camYaw) + 'rad'); d.classList.remove('on'); void d.offsetWidth; d.classList.add('on'); }
  if (o.kb && o.dir) push(P, o.dir[0], o.dir[1], o.kb);
  if (P.hp <= 0) { P.hp = 0; P.alive = false; P.fallT = 0; setTimeout(() => { state = 'dead'; exitLock(); $('dead').classList.remove('hide'); }, 1600); }
  return true;
}
function flashUI(k) { const e = $('flash'); e.className = ''; void e.offsetWidth; e.className = k; }

/* ================= OBSERVE ================= */
function observe() {
  if (P.obsCd > 0) return; P.obsCd = P.illa ? 6 : 9; S.sfx('obs'); const R = P.illa ? 36 : 20;
  ringFx(P.x, P.y + .3, P.z, R, 0x46f0d2); GRADE.uniforms.cyan.value = 1; let n = 0;
  for (const a of actors) { if (!a.alien || !a.alive) continue; const d = Math.hypot(a.x - P.x, a.z - P.z); if (d > R) continue; setTimeout(() => { if (!a.alive) return; a.rev = 1; a.revealed = true; S.sfx('reveal', .6); burst(a.x, a.y + 1.6, a.z, 20, 0x46f0d2, 1.5, .8, 1); if (P.illa) { a.stun = 2.2; } makeHostile(a); }, d * 22); n++; }
  if (!n) setTimeout(() => toast(P.illa ? 'Nadie distinto aquí.' : 'Nada… por ahora.'), 300); else if (!clues._obs) { clues._obs = 1; setTimeout(() => toast('Lo que no es, se delata.', 1), 400); }
}
function kickAttack() {
  if (state !== 'play' || P.bike || P.downT > 0 || P.roll > 0 || P.cd > 0 || P.stun > 0 || P.air || P.vault) return;
  if (P.stam < 10) { toast('Sin aliento'); return; }
  const t = meleeTarget(2.0); if (t && t.stag > 0 && t.hostile) { execute(t); return; }
  P.cd = .62; P.act = 'kick'; P.actT = 0; P.atkLen = .58; P.stam -= 16; P.atkId = (P.atkId || 0) + 1; S.sfx('whoosh', .9);
  if (t) { faceTo(P, t.x, t.z); const d = Math.hypot(t.x - P.x, t.z - P.z); if (d > 1.7) P.lunge = { t: .12, k: Math.min(d - 1.4, 2.4) / .12 }; } else P.face = camYaw;
  P.pend = { t: .21, f: kickHit };
}
function kickHit() {
  if (!P.alive) return; let hits = 0; const [fx, fz] = fwd(P.face);
  for (const a of [...actors]) { if (a === P || !a.alive || a.kind === 'dog') continue; const dx = a.x - P.x, dz = a.z - P.z, d = Math.hypot(dx, dz); if (d > 2.15) continue; if ((dx * fx + dz * fz) / (d || 1) < .35 && d > .9) continue;
    const ux = dx / (d || 1), uz = dz / (d || 1);
    if (a.guarding && a.kind !== 'boss') { // a kick breaks the guard: the counter-kill window opens
      a.guardT = 0; a.guarding = false; a.stag = 1.1; a.act = 'stag'; a.atk = null; releaseToken(a); push(a, ux, uz, 7); S.sfx('block'); S.sfx('heavy', .7); burst(a.x, a.y + 1.1, a.z, 16, 0xfff0c0, 4, .3); toast('¡Guardia rota! — clic para rematar'); hits++; continue; }
    damage(a, 14, { dir: [ux, uz], kb: 9, melee: true, heavy: true });
    if (a.alive && a.kind !== 'boss' && (Math.random() < .55 || a.hp < 30)) knockDown(a, rnd(1.8, 2.6), ux, uz, 5.5);
    hits++; }
  if (hits) { hitStop = .08; shake(.3); }
}
// knocked down: body lies on the ground in world space (same as a corpse), slides with the impact, gets up after a while
function knockDown(a, T, ux, uz, v, up) {
  if (!a.alive || a.kind === 'dog' || a.kind === 'boss') return;
  a.downT = T; a.downMax = T; a.atk = null; a.guardT = 0; a.guarding = false; if (a.token) releaseToken(a); if (a.tele) a.tele.visible = false;
  a.deadYaw = Math.atan2(-ux, -uz); a.key = ''; a.fall = 0; if (a !== P) v = Math.min(v, 7.5); a.vx = ux * v; a.vz = uz * v; a.vy = up || 0; a.act = 'hurt';
  if (!a.alien && !a.sayT) bubble(a, pick(['¡Aaagh!', '¡Ay, mi espalda!', '¡Uff…!']), 1.4);
}
function updDown(a, dt) {
  a.downT -= dt; const el = a.downMax - a.downT;
  { const ox = a.x, oz = a.z; a.x += a.vx * dt; a.z += a.vz * dt; if (blockedAt(a.x, a.z)) { a.x = ox; a.z = oz; a.vx *= -.25; a.vz *= -.25; } } const gy = groundY(a.x, a.z);
  if (a.y > gy + .01 || a.vy > 0) { a.vy -= 20 * dt; a.y += a.vy * dt; if (a.y <= gy) { a.y = gy; if (a.vy < -4) { a.vy = -a.vy * .22; shake(a === P ? .25 : .06); S.sfx('step', 1.5); burst(a.x, gy + .1, a.z, 8, 0x8a8478, 1.5, .5); } else a.vy = 0; } }
  else { const f = Math.pow(.015, dt); a.vx *= f; a.vz *= f; a.y = gy; }
  collide(a, a.r || .35, a.y);
  a.fall = a.downT < .55 ? Math.max(0, a.downT / .55) : Math.min(1, el * 3.2); a.mv = 0;
  if (a.downT <= 0) { a.downT = 0; a.fall = 0; a.deadYaw = null; a.key = ''; a.blob.rotation.y = 0; a.vx = a.vz = 0; if (a !== P) { a.stag = .25; } else { P.iframe = .5; P.act = 'idle'; } }
}
function launchPlayer(ux, uz, v, up, dmg) {
  if (!P.alive || P.downT > 0) return;
  if (P.bike) { const B = P.bike; P.bike = null; B.ridden = false; S.engine(false); B.fallen = true; B.lean = (Math.random() < .5 ? -1 : 1) * 1.42; B.v = 0; B.x += ux * .8; B.z += uz * .8; }
  P.aim = P.guard = false; P.roll = 0; P.air = false; P.vault = null; P.pend = null; P.act = 'hurt';
  P.downT = 2.8; P.downMax = 2.8; P.deadYaw = Math.atan2(-ux, -uz); P.key = ''; P.vx = ux * v; P.vz = uz * v; P.vy = up; P.y += .15; P.fall = 0;
  P.iframe = 0; playerHurt(dmg, { dir: [ux, uz] }); P.iframe = 2.8; hitStop = .08; shake(.6); S.sfx('heavy'); S.sfx('crash', 1); burst(P.x, P.y + 1, P.z, 22, 0x9a1010, 3.5, .5);
}
function makeHostile(a) { if (a.hostile) return; a.hostile = true; a.wep = a.wep || (a.kind === 'police' ? 'pistol' : pick(['knife', 'machete', null])); if (a.kind === 'civ') a.kind = 'melee'; a.ai = a.ai || (a.wep === 'pistol' ? 'shoot' : 'melee'); a.speed = 3.4; }

/* ================= SPAWN HELPERS ================= */
function enemy(x, z, ai, o = {}) {
  const police = ai === 'shoot';
  const a = mkActor(Object.assign({ x, z, kind: police ? 'police' : 'melee', ai, look: o.look || (police ? LOOKS.police() : civLook()), hp: police ? 75 : 95, alien: true, hostile: !o.latent, rev: o.latent ? 0 : 1, revealed: !o.latent, wep: police ? 'pistol' : pick(['knife', 'machete', null]), speed: 3.2, persist: true, drop: police ? 'pistol' : (Math.random() < .3 ? 'heal' : null) }, o));
  a.face = Math.random() * 6; return a;
}
function spawnCiv(x, z, o = {}) { const latent = o.latent ?? (step >= 2 && Math.random() < .07); const a = mkActor(Object.assign({ x, z, kind: 'civ', look: civLook(), hp: 60, speed: rnd(1.1, 1.5), alien: latent, ai: 'wander' }, o)); a.face = Math.random() * 6; return a; }
function spawnDog(x, z) { const a = mkActor({ x, z, kind: 'dog', look: { c: pick(['#a8743f', '#3a2a1a', '#cdb48c', '#6a5240', '#1e1a18', '#8a5a30']), c2: Math.random() < .6 ? pick(['#ece4d4', '#d8c09a']) : null, spot: Math.random() < .25 ? pick(['#2a1e16', '#ece4d4']) : null, collar: Math.random() < .3 ? pick(['#a8323e', '#2a5a9a']) : null }, hp: 30, speed: 1.6, ai: 'dog', r: .35 }); return a; }
// pickups
const pickups = [];
const pickTex = { ammo: X.mkTex(X.iconTex('ammo')), heal: X.mkTex(X.iconTex('heal')), pistol: X.mkTex(X.iconTex('pistol')), knife: X.mkTex(X.iconTex('knife')), machete: X.mkTex(X.iconTex('knife')) };
function dropItem(x, z, type, amt) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: pickTex[type] || pickTex.ammo, transparent: true, depthWrite: false })); s.scale.setScalar(.7); s.position.set(x, groundY(x, z) + .5, z); scene.add(s);
  const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkT, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, color: type === 'heal' ? 0x80ff90 : 0xffd080, opacity: .5 })); g.scale.setScalar(1.6); s.add(g);
  const p = { x, z, type, amt, s }; pickups.push(p); return p;
}
// ammo boxes left around the city: on the sidewalk outside some shops and plazas
function seedAmmo() { let n = 0; for (const sh of CT.SHOPS) { if ((sh.k * 29 + 7) % 11) continue; const x = sh.ox - sh.nx * 1.3, z = sh.oz - sh.nz * 1.3; if (CT.near(x, z).some(b => !b.inv && x > b.x0 - .5 && x < b.x1 + .5 && z > b.z0 - .5 && z < b.z1 + .5)) continue; dropItem(x, z, (sh.k % 5) ? 'ammo' : 'heal', 6 + (sh.k % 3) * 3); if (++n > 40) break; } console.log('ammo boxes', n); }

/* ================= STORY ================= */
const mom = mkActor({ kind: 'npc', look: LOOKS.mom, x: casa.x0 + 3.8, z: casa.z0 + 14.4, face: 0, alien: true, hp: 9999, name: 'Mamá' });
const killa = mkActor({ kind: 'npc', look: LOOKS.killa, x: spots.killa.x, z: spots.killa.z, face: 0, hp: 9999, name: 'Killa' });
const abuela = mkActor({ kind: 'npc', look: LOOKS.abuela, x: spots.stall2_1.x, z: spots.stall2_1.z + 1.8, face: Math.PI, hp: 9999, name: 'Mama Justina' });
const prof = mkActor({ kind: 'npc', look: LOOKS.prof, x: spots.profDesk.x, z: spots.profDesk.z, face: 0, hp: 9999, name: 'Aranda' });
const dogFriend = spawnDog(casa.x0 + 12, casa.z0 - 2); dogFriend.persist = true; dogFriend.friend = true;
for (const n of [mom, killa, abuela, prof]) { n.persist = true; n.npc = true; }
function hurtable(a) { return !a.npc; }
// house interactables
const C0 = { x: casa.x0, z: casa.z0 };
addInt({ actor: mom, label: 'Hablar con mamá', r: 2.4, when: () => step === 0, on: talkMom });
addInt({ x: spots.cave.wall.x + 1.4, z: spots.cave.z, r: 2.6, label: 'Examinar los petroglifos', on: () => say([['Nar', 'Espirales, un triángulo con dos rayas, una fila de picos como cerros. Las líneas brillan un poco, igual que el monolito de la plaza.'], ['Nar', 'Alguien raspó encima, hace mucho, con otra mano y otro cincel: una cruz, y debajo, en letra vieja, «UMBRAL — no cantar aquí».'], ['Nar', 'Tu madre te cantaba esa canción. Aquí dentro, el silencio se siente como si alguien estuviera esperando que la cantes.'], ['Nar', 'Debajo de cada dibujo hay letras casi borradas. Las calcas en tu cuaderno.'], ['fn', () => { clues._cave = 1; lingCheck(); }]], null, { x: spots.cave.wall.x, z: spots.cave.z }) });
addInt({ get x() { return casaInt.door.x; }, get z() { return casaInt.door.z; }, r: 2.2, label: 'Abrir la puerta', hold: .6, when: () => casaInt.door && !casaInt.door.open && casaInt.door.a < .3, on: () => { casaInt.door.open = true; } });
addInt({ x: C0.x + 1.6, z: C0.z + 2.7, label: 'Revisar los VHS bajo el televisor', hold: 0.9, when: () => step >= 1 && !clues.vhs, on: () => say([['fn', () => vhsOn(true)], ...VHS_L, ['fn', () => vhsOn(false)]], () => { vhsOn(false); addClue('vhs'); houseClue(); }, { x: C0.x + 1, z: C0.z + 2.7 }) });
addInt({ x: C0.x + 16.8, z: C0.z + 15.2, label: 'Mirar las fotos del escritorio', hold: 0.7, when: () => step >= 1 && !clues.foto, on: () => showDoc('foto', () => { addClue('foto'); houseClue(); }) });
addInt({ x: C0.x + 17, z: C0.z + 2.9, label: 'Registrar el ropero', hold: 1.2, when: () => step >= 1 && !clues.diario, on: () => showDoc('diario', () => { addClue('diario'); giveWep('rev', 12); toast('Revólver .38 del bisabuelo · clic derecho apuntar · R recargar', 1); houseClue(); }) });
addInt({ x: C0.x + 2, z: C0.z + 12.6, label: 'Tomar el machete de la cocina', hold: 0.8, when: () => !P.weps.includes('machete'), on: () => { giveWep('machete'); S.sfx('pick'); toast('Machete · clic: golpe · F: golpe fuerte · clic derecho: bloquear', 1); } });
addInt({ x: spots.mono1.x, z: spots.mono1.z - 1.2, r: 3, label: 'Examinar el monolito', when: () => !clues.mono1, on: () => showDoc('mono1', () => addClue('mono1')) });
addInt({ x: spots.posters.x, z: spots.posters.z, r: 2.6, label: 'Leer los carteles', when: () => !clues.carteles, on: () => showDoc('carteles', () => addClue('carteles')) });
addInt({ x: spots.kiosk.x, z: spots.kiosk.z, r: 2.4, label: 'Leer el diario del quiosco', when: () => !clues.periodico, on: () => showDoc('periodico', () => addClue('periodico')) });
addInt({ x: spots.board.x, z: spots.board.z + 1, r: 2.4, label: 'Leer el tablero de la facultad', when: () => !clues.tablero, on: () => showDoc('tablero', () => addClue('tablero')) });
addInt({ x: spots.cart.x, z: spots.cart.z, r: 2.4, label: 'Tomar un emoliente (cura)', hold: 0.9, when: () => P.hp < 100, on: () => { P.hp = Math.min(100, P.hp + 45); S.sfx('pick'); toast('Emoliente calientito. +45 salud'); bubble(cartLady, '¡Cuídate, joven!'); } });
addInt({ actor: killa, label: 'Hablar con Killa', r: 2.6, on: talkKilla });
addInt({ actor: abuela, label: 'Hablar con Mama Justina', r: 2.6, on: talkAbuela });
addInt({ actor: prof, label: 'Hablar con el profesor Aranda', r: 2.8, on: talkProf });
const cartLady = mkActor({ kind: 'npc', look: { f: 1, skin: '#9a6242', hair: 'braids', hairC: '#1a1512', top: 'blouse', topC: '#3a6a5a', bot: 'pollera', botC: '#8a2a3a', hat: 'som', hatC: '#3a2a1a' }, x: spots.cart.x + 1.4, z: spots.cart.z + 1.1, face: Math.PI, hp: 9999 }); cartLady.persist = cartLady.npc = true;
// vendors at stalls, protesters at fires
for (const k of Object.keys(spots).filter(k => k.startsWith('stall'))) { if (k === 'stall2_1' || Math.random() < .3) continue; const s = spots[k]; const v = mkActor({ kind: 'npc', look: civLook(), x: s.x + rnd(-1, 1), z: s.z + 1.7, face: Math.PI, hp: 60, vendor: true }); v.persist = true; v.npc = true; }
for (const f of fires) for (let i = 0; i < 4; i++) { const a = rnd(0, 6.28); const p = mkActor({ kind: 'npc', look: civLook(), x: f.x + Math.cos(a) * rnd(2.6, 4), z: f.z + Math.sin(a) * rnd(2.6, 4), hp: 60, protest: true }); faceTo(p, f.x, f.z); p.persist = p.npc = true; }

const VHS_L = [['Nar', 'Debajo del televisor, entre novelas grabadas, una cinta con la letra de tu madre: «Para mi wawa — 1999».'], ['Nar', 'La pones. La imagen tiembla. Tu madre, joven, te mece en brazos y canta.'], ['song'], ['Yo', 'Me la cantaba todas las noches. Siempre pensé que era quechua…'], ['Yo', '…pero ahora que la escucho bien, casi no entiendo nada.'], ['Nar', 'Grabas la pantalla con tu celular, por si acaso.']];
let VHS = null;
function vhsOn(on) {
  const ins = $('ins'), tv = casaInt.tv;
  if (on) { if (!VHS) { VHS = { frames: [0, .4, .8, 1.2].map(t => A.vhsFrame(t)), i: 0, t: 0 }; VHS.tex = VHS.frames.map(f => X.mkTex(f)); VHS.tex.forEach(t => t.colorSpace = THREE.SRGBColorSpace); } VHS.on = true; tv.material.map = VHS.tex[0]; tv.material.color.set(0xffffff); tv.material.needsUpdate = true; ins.classList.add('on'); }
  else if (VHS) { VHS.on = false; tv.material.map = null; tv.material.needsUpdate = true; ins.classList.remove('on'); }
}
function updVhs(dt) { if (!VHS || !VHS.on) return; VHS.t -= dt; if (VHS.t > 0) return; VHS.t = .16; VHS.i = (VHS.i + 1) % 4; casaInt.tv.material.map = VHS.tex[VHS.i]; const g = $('ins').getContext('2d'); g.drawImage(VHS.frames[VHS.i], 0, 0); }
function houseCount() { return ['vhs', 'foto', 'diario'].filter(k => clues[k]).length; }
function houseClue() { const n = houseCount(); setObj(`Busca pruebas en la casa (${n}/3)`); if (n === 3) setTimeout(houseClue2, 900); }
function houseClue2() {
  if (step !== 1) return; if (state !== 'play') { setTimeout(houseClue2, 600); return; }
  say([['Nar', 'Tu celular vibra.'], ['Mensaje de Killa', 'Estoy en la plaza, junto al monolito. Trae lo que encontraste. Y ten cuidado: hay gente rara en la calle, como si estuvieran esperando algo.']], () => {
    step = 2; setObj('Ve a la Plaza de Armas: Killa te espera junto al monolito', spots.killa);
    const d = spots.casaDoor; enemy(d.x - 14, d.z - 5, 'melee', { latent: true, stalk: true }); enemy(d.x + 18, d.z - 6, 'melee', { latent: true, stalk: true });
    setTimeout(() => toast('V: observar. A los dobles los delata su sombra.', 1), 1500);
  });
}
function talkMom() {
  say([['Mamá', 'Hijo. Llegaste.'], ['Yo', '¡Mamá! ¿Dónde estuviste? Tres días sin contestar. Fui a la comisaría, a los hospitales…'], ['Mamá', 'Estuve aquí. Siempre estuve aquí.'], ['Yo', '…No. No estabas.'], ['Mamá', '¿Te acuerdas de la canción, hijo? La que te cantaba de wawa. ¿Cómo era?'], ['Yo', '¿La canción? ¿Por qué me preguntas eso ahora?'], ['Mamá', 'Por nada. Tengo que salir. No me esperes.'],
    ['fn', () => { mom.path = [[casa.x0 + 4.7, casa.z0 + 10.4], [casa.x0 + 9.5, casa.z0 + 9], [casa.x0 + 9.5, casa.z0 + 1], [casa.x0 + 9.5, casa.z0 - 3], [casa.x0 + 40, casa.z0 - 4]]; mom.onPath = a => { a.gone = true; }; mom.rev = 0; }],
    ['Nar', 'No parpadeó ni una sola vez. Y cuando pasó bajo la luz, su sombra se movió tarde, como si no fuera suya.'], ['Yo', 'Esa no es mi mamá. Tengo que encontrar algo en esta casa… lo que sea.']],
    () => { step = 1; setObj('Busca pruebas en la casa (0/3)'); toast('Revisa la sala, el dormitorio y el estudio. Acércate y pulsa E.'); }, { a: mom });
}
function talkKilla() {
  if (step < 2) { say([['Killa', '¿Y? ¿Encontraste algo en tu casa? Busca bien, después me cuentas.']], null, { a: killa }); return; }
  if (step > 2) { say([['Killa', step === 3 ? 'El profe está en su oficina, en la facultad. Apúrate.' : 'Ve al cerro. Yo cuido al profe; ese edificio está lleno de gente rara.']], null, { a: killa }); return; }
  say([['Killa', '¡Por fin! ¿Escuchas? El monolito zumba más fuerte desde ayer. Y los policías de allá no se mueven… ni pestañean.'], ['Yo', 'Mi mamá volvió, Killa. Pero no es ella. Encontré esto en la casa.'], ['Nar', 'Le muestras el video que grabaste de la cinta.'], ['song'],
    ['Killa', '…Espera. «Wawa», «sunqu», «illa»… eso sí es quechua.'], ['Killa', 'Pero lo demás no. Eso no es runasimi. Mi abuela lo habla desde que nació; está en el mercado, pregúntale si quieres. Pero ya te digo.'], ['Yo', 'Entonces, ¿qué idioma es?'],
    ['Killa', 'El profe Aranda, de filología. Es el único de la universidad que no se ha vuelto… raro.'], ['Killa', 'Ve tú por la avenida. Yo me voy por detrás del mercado; la policía está cerrando calles. Te veo en su oficina.'], ['Yo', 'Killa… ¿tú también has notado que la gente no es la misma?'], ['Killa', 'Todo el mundo lo nota. Nadie lo dice.']],
    () => {
      step = 3; $('kHint').classList.remove('hide'); setTimeout(lingCheck, 600); setObj('Ve a la universidad: oficina del profesor Aranda', spots.facDoor); killa.path = [[killa.x - 30, killa.z]]; killa.onPath = a => { a.x = prof.x + 2.5; a.z = prof.z + 3; a.path = null; };
      const gt = spots.uniGate; const g1 = enemy(gt.x - 4, gt.z + 8, 'shoot'); g1.onDie = a => { if (!clues.orden) addInt({ x: a.x, z: a.z, label: 'Recoger el papel', hold: 0.7, when: () => !clues.orden, on: () => showDoc('orden', () => addClue('orden')) }); };
      enemy(gt.x + 5, gt.z + 7, 'shoot'); enemy(gt.x, gt.z + 14, 'shoot'); enemy(gt.x - 8, gt.z + 3, 'melee', { look: LOOKS.suit(), hp: 120, wep: 'machete' });
      toast('La policía bloquea la entrada de la universidad.');
    }, { a: killa });
}
function talkProf() {
  if (step < 3) { say([['Aranda', 'Las clases están suspendidas, joven. Vaya a su casa, que la noche está fea.']], null, { a: prof }); return; }
  if (step > 3) { say([['Aranda', 'Vayan. Y que los apus los acompañen.']], null, { a: prof }); return; }
  say([['Aranda', 'Pasa, pasa. Cierra la puerta. Killa me contó lo de tu mamá. Lo siento mucho, muchacho.'], ['Aranda', 'A ver esa grabación.'], ['song'],
    ['Aranda', '«Wawa»: niño. «Sunqu»: corazón. «Illa»: luz… también amuleto. «Tukuy»: todo. «Inti», «mana»… Son vocablos quechuas, sin duda.'],
    ['Aranda', 'Pero el resto… la estructura no es aglutinante como la del quechua. Hay sonidos que no existen en ninguna lengua andina. Ni en ninguna que yo conozca.'],
    ['Aranda', 'Es como si alguien hubiera aprendido quechua encima de otra lengua. Una mucho, mucho más antigua.'], ['Aranda', 'No me crean a mí: compruébenlo. Les dejo mis apuntes de lenguas andinas; comparen rasgo por rasgo.'], ['Killa', 'Profe, enséñele el diario de su bisabuelo.', { a: killa }],
    ['Aranda', '«Si algún día aparece una tercera piedra, ya no habrá vuelta atrás»… Agosto de 1957.', { a: prof }],
    ['Aranda', 'Mi maestro, en los setenta, me habló de una hermandad. Sacerdotes que desde antes de los incas guardaban algo que llamaban «el umbral». Yo creí que era folclor.'],
    ['Aranda', 'Él me dio esto antes de morir. Dijo que «muestra lo que no es». Llévatela.'],
    ['fn', () => { P.illa = true; S.sfx('clue'); }], ['Nar', 'Una piedrita verde, tallada en forma de llama, tibia al tacto. Una illa.'],
    ['fn', () => { S.sfx('tremor'); shake(1.2); mono2.userData.grow = .1; }], ['Killa', '¿Sintieron eso?', { a: killa }], ['Aranda', 'Viene del cerro. Del mirador.', { a: prof }], ['Yo', 'El diario dice que la última vez lo detuvieron ahí. En el mirador.'], ['Killa', 'Entonces vamos.', { a: killa }], ['Aranda', 'Ustedes no van a ningún… ay, Dios mío. Ve tú. Killa, tú te quedas conmigo a llamar a quien todavía sea de confianza.', { a: prof }]],
    () => {
      step = 4; lingCheck(); setObj('Sube al mirador del cerro (sigue el sendero iluminado)', spots.trailStart); toast('Illa: V llega más lejos y aturde a los dobles', 1);
      const tr = spots.trail; [[8, 'melee'], [14, 'shoot'], [20, 'melee'], [26, 'shoot'], [30, 'melee'], [33, 'melee']].forEach(([i, k]) => { const p = tr[i]; enemy(p.x + rnd(-4, 4), p.z + rnd(-4, 4), k, { latent: k === 'melee' && Math.random() < .5 }); });
    }, { a: prof });
}
function talkAbuela() {
  if (clues.abuela) { say([['Mama Justina', 'Cuídate, wawa. Y cuida a mi Killa.']], null, { a: abuela }); return; }
  if (!clues.vhs) { say([['Mama Justina', 'Cómprame mi papita, joven. Dicen que salen piedras negras de la tierra… Mal agüero, pues.']], null, { a: abuela }); return; }
  say([['Yo', 'Mama Justina, soy amigo de Killa. ¿Puede escuchar esto?'], ['Mama Justina', 'A ver, hazme escuchar, hijito.'], ['song'], ['Mama Justina', 'Mmm… «wawallay», «sunqu»… eso sí, hijito. Pero lo otro… mana runasimichu. No es quechua eso.'], ['Mama Justina', 'Mi mamá decía que en el cerro, antes, así se cantaba. Para llamar a algo. Y para cerrarlo también.']], () => addClue('abuela'), { a: abuela });
}
let bossA = null;
function startBoss() {
  say([['Nar', 'En el mirador, la tierra está abierta. Algo negro y liso empuja desde abajo.'], ['Prefecto', 'Joven. Esta zona está restringida por orden de la prefectura.'], ['Yo', 'Usted no es el prefecto.'], ['Prefecto', 'El prefecto está… ocupado. Yo hago su trabajo. Lo hago mejor.'], ['Prefecto', 'Tienes los ojos de ella, ¿sabes? Ella también nos va a cantar.'], ['Yo', '¿Qué le hicieron a mi mamá?']],
    () => {
      step = 5; setObj('Detén al prefecto'); bossA.hostile = true; bossA.rev = 1; bossA.revealed = true; $('boss').classList.remove('hide');
      const m = spots.mirador; enemy(m.x - 12, m.z + 8, 'shoot'); enemy(m.x + 10, m.z - 12, 'shoot');
      toast('Sus golpes rojos no se pueden bloquear: esquiva con Espacio.', 1);
    }, { a: bossA });
}
function bossDead() {
  $('boss').classList.add('hide');
  setTimeout(() => say([['Prefecto', 'Tarde… la segunda piedra ya respira…'], ['Prefecto', 'y la voz… la voz de tu madre… abrirá el…'], ['Nar', 'El cuerpo se deshace como estática. A tus espaldas, el segundo monolito termina de alzarse, frío, perfecto.'], ['fn', () => { mono2.userData.grow = 2; document.querySelectorAll('#monos span')[1].classList.add('on'); S.sfx('tremor'); shake(1); }], ['Yo', '«La voz de tu madre». Está viva. Tiene que estar viva.'], ['Nar', 'Dos monolitos. El diario del bisabuelo era claro: nunca debe aparecer un tercero.']], showEnd, { x: spots.mono2.x, z: spots.mono2.z, far: 1 }), 1400);
}
function showEnd() {
  step = 6; setObj('Fin de la demo. Puedes seguir explorando.'); const m = Math.floor(stats.time / 60), s = Math.floor(stats.time % 60);
  const rows = [['Tiempo', `${m}:${String(s).padStart(2, '0')}`], ['Pistas', `${Object.keys(clues).filter(k => k[0] !== '_').length} / 9`], ['Dobles eliminados', stats.kills], ['Disparos a la cabeza', stats.heads], ['Contraataques', stats.parries], ['Inocentes heridos', stats.inoc]];
  $('stats').innerHTML = ''; for (const [a, b] of rows) { const x = document.createElement('span'), y = document.createElement('b'); x.textContent = a; y.textContent = b; $('stats').append(x, y); }
  $('end').classList.remove('hide'); state = 'end'; exitLock();
}
$('roam').onclick = () => { $('end').classList.add('hide'); state = 'play'; };
$('again').onclick = () => location.reload();
$('retry').onclick = () => { $('dead').classList.add('hide'); P.alive = true; P.hp = 100; P.fall = 0; P.fallT = null; P.deadYaw = null; P.key = ''; P.blob.rotation.y = 0; P.stam = 100; const cp = checkpoint(); P.x = cp.x; P.z = cp.z; for (const a of actors) if (a.hostile && a.alive && Math.hypot(a.x - P.x, a.z - P.z) < 25) { a.x += (a.x - P.x) * 1.5; a.z += (a.z - P.z) * 1.5; } state = 'play'; if (bossA && bossA.alive) { bossA.hp = Math.max(bossA.hp, bossA.maxhp * .6); } };
function checkpoint() { if (step >= 4) return { x: spots.trailStart.x, z: spots.trailStart.z }; if (step === 3) return { x: plaza.x1 + 6, z: plaza.cz }; if (step === 2) return { x: spots.casaDoor.x, z: spots.casaDoor.z - 2 }; return { x: casa.x0 + 9.5, z: casa.z0 + 4 }; }

/* ================= AI ================= */
let tokens = 0;
// the player's own dog: stays behind while you ride; when you get off it turns up nearby (out of shot) and runs to you
function petDog(a, dt) {
  const dP = Math.hypot(a.x - P.x, a.z - P.z);
  if (P.bike) { if (!a.away && dP > 40) { a.away = 1; a.key = ''; } return a.away; }
  if (!a.away && !(dP > 32)) return false;
  if (state !== 'play' || (P.bikeOffT && now - P.bikeOffT < .6)) return a.away;
  const [cfx, cfz] = fwd(camYaw); let ok = null;
  for (let k = 0; k < 24 && !ok; k++) { const ang = camYaw + Math.PI + rnd(-1.3, 1.3), r = rnd(11, 18), x = P.x + Math.sin(ang) * r, z = P.z + Math.cos(ang) * r;
    if (((x - P.x) * cfx + (z - P.z) * cfz) / r > -.2) continue; const gy = groundY(x, z);
    if (Math.abs(gy - P.y) > 1.5 || solidAt(x, gy + .4, z) || CT.inRiver(x, z) || CT.inLagoon(x, z) || CT.hgt(x, z) > .3) continue; ok = [x, z]; }
  if (!ok) { const [px, pz] = fwd(P.face); ok = [P.x - px * 5, P.z - pz * 5]; }
  a.x = ok[0]; a.z = ok[1]; a.y = groundY(a.x, a.z); a.vx = a.vz = 0; a.away = 0; a.key = ''; a.mesh.visible = a.sm.visible = true;
  a.bT = now; S.sfx('bark', .55); return false;
}
// bodies don't overlap: people push each other apart (the player is heavier than a passer-by); a fast moto knocks them over
function separateActors(dt) {
  const near = []; for (const a of actors) if (a.alive && !a.dead && !(a.downT > 0) && !a.gone && Math.abs(a.x - P.x) < 45 && Math.abs(a.z - P.z) < 45) near.push(a);
  for (let i = 0; i < near.length; i++) for (let j = i + 1; j < near.length; j++) {
    const a = near[i], b = near[j]; let dx = b.x - a.x, dz = b.z - a.z; const rr = (a.r || .35) + (b.r || .35) + (a === P && P.bike || b === P && P.bike ? .35 : 0), d2 = dx * dx + dz * dz;
    if (d2 >= rr * rr || Math.abs((a.y || 0) - (b.y || 0)) > 1.2) continue;
    let d = Math.sqrt(d2); if (d < 1e-4) { dx = Math.random() - .5; dz = Math.random() - .5; d = Math.hypot(dx, dz); } const nx = dx / d, nz = dz / d, pen = rr - d;
    const o = a === P ? b : b === P ? a : null;
    if (o && P.bike && Math.abs(P.bike.v) > 4 && o.kind !== 'dog') { const v = Math.abs(P.bike.v), sx = o === b ? nx : -nx, sz = o === b ? nz : -nz; knockDown(o, 1.8, sx, sz, Math.min(7, v * .55), 2 + v * .1); damage(o, Math.round(8 + v * 1.5), { src: P }); P.bike.v *= .55; shake(.25); continue; }
    const wa = a === P ? .15 : b === P ? .85 : .5, wb = 1 - wa;
    a.x -= nx * pen * wa; a.z -= nz * pen * wa; b.x += nx * pen * wb; b.z += nz * pen * wb;
    if (a !== P) collide(a, a.r || .35); if (b !== P) collide(b, b.r || .35);
    if (o && !o.hostile && o.kind !== 'dog' && !o.sayT && Math.hypot(P.vx || 0, P.vz || 0) > 2.5 && Math.random() < .25) bubble(o, pick(['¡Oye, no empujes!', '¡Cuidado, joven!', '¡Ay, qué te pasa!', 'Permiso, pe…']), 1.4);
  }
  if (P.bike) { P.bike.x = P.x; P.bike.z = P.z; }
}
function updAI(a, dt) {
  if (a === dogFriend && petDog(a, dt)) return;
  a.t += dt; if (a.sayT > 0) { a.sayT -= dt; if (a.sayT <= 0 && a.bubble) a.bubble.style.display = 'none'; }
  if (a.dead) { if (a.dissolve != null) { a.dissolve -= dt; a.mesh.material.opacity = 1; a.mesh.scale.y = Math.max(.01, a.dissolve / 1.2); a.mesh.material.emissive.setRGB(.27, .94, .82); a.mesh.material.emissiveIntensity = 2; if (Math.random() < .35) burst(a.x + rnd(-.3, .3), a.y + rnd(.2, 1.8), a.z + rnd(-.3, .3), 1, 0x2fb8a0, .5, .9, 1.2); if (a.dissolve <= 0) removeActor(a); } else { a.fallT = (a.fallT || 0) + dt; a.fall = Math.min(1, a.fallT * 3); } return; }
  if (a.downT > 0) { updDown(a, dt); return; }
  if (a.stun > 0) { a.stun -= dt; a.mv = 0; a.act = 'stag'; return; }
  if (a.hurtT > 0) { a.hurtT -= dt; if (a.hurtT <= 0 && a.act === 'hurt') a.act = 'idle'; }
  if (a.stag > 0) { a.stag -= dt; a.act = 'stag'; a.mv = 0; return; }
  let tx = 0, tz = 0, spd = 0, wantFace = null;
  const dxp = P.x - a.x, dzp = P.z - a.z, dP = Math.hypot(dxp, dzp);
  if (a.path) { const p = a.path[0]; const dx = p[0] - a.x, dz = p[1] - a.z, d = Math.hypot(dx, dz);
    if (d < .45) { a.path.shift(); a.pBest = 1e9; a.pStuck = 0; a.ghost = false; if (!a.path.length) { a.path = null; a.onPath && a.onPath(a); } }
    else {
      tx = dx / d; tz = dz / d; spd = a === killa ? 3 : 1.5;
      // never get stuck on a scripted walk: sidestep, then slip past furniture, then (out of sight) just arrive
      if (d < (a.pBest ?? 1e9) - .15) { a.pBest = d; a.pStuck = 0; } else a.pStuck = (a.pStuck || 0) + dt;
      if (a.pStuck > .7 && a.pStuck < 1.5) { const sd = a.pSide || (a.pSide = Math.random() < .5 ? 1 : -1); const nx = tx * .5 + tz * sd, nz = tz * .5 - tx * sd, l = Math.hypot(nx, nz); tx = nx / l; tz = nz / l; }
      if (a.pStuck > 1.5) a.ghost = true;
      if (a.pStuck > 4 && dP > 6) { a.x = p[0]; a.z = p[1]; a.pStuck = 0; }
    } }
  else if (a.npc) { // idle npc: face player if near, else idle anims
    if (dP < 5 && !a.protest) wantFace = Math.atan2(dxp, dzp);
    if (a.protest) { if (Math.random() < dt * .05 && dP < 30) bubble(a, pick(S.PROTEST), 2.2); if (Math.random() < dt * .3) a.face += rnd(-.3, .3); }
    else if (dP < 4 && Math.random() < dt * .25 && !a.sayT && !D) { if (a.vendor) bubble(a, pick(a.shop ? ['¿Qué va a llevar, joven?', 'Pase, pase, caserito.', 'Hay gaseosa heladita.', '¿Algo más, joven?', 'Ya no hay pan, se acabó.'] : ['¿Papita, joven?', 'Lleve su choclo, caserito.', 'Barato, barato.']), 2); }
  }
  else if (a.kind === 'dog') {
    // bark at nearby latent aliens
    let al = null; for (const b of actors) if (b.alien && b.alive && !b.revealed && Math.hypot(b.x - a.x, b.z - a.z) < 8) { al = b; break; }
    a.bark = 0;
    if (al) { wantFace = Math.atan2(al.x - a.x, al.z - a.z); if (Math.sin(a.t * 6) > .6) { a.bark = 1; if (!a.bT || now - a.bT > .45) { a.bT = now; if (dP < 30) S.sfx('bark', clamp(1 - dP / 30, 0, 1) * .8); } } if (!a.hintShown && dP < 15) { a.hintShown = 1; if (!clues._dog) { clues._dog = 1; toast(S.DOGHINT, 1); } } }
    else if (!P.bike && (a.friend || (dP < 12 && Math.random() < .3))) { a.friend = a.friend || dP < 10; if (dP > 3.5) { tx = dxp / dP; tz = dzp / dP; spd = dP > 8 ? 5.5 : 2.4; a.run = dP > 8 ? 1 : 0; } a.happy = dP < 4; }
    else { a.wT = (a.wT || 0) - dt; if (a.wT <= 0) { a.wT = rnd(2, 6); a.wd = Math.random() < .4 ? null : rnd(0, 6.28); } if (a.wd != null) { tx = Math.sin(a.wd); tz = Math.cos(a.wd); spd = 1.4; } }
  }
  else if (!a.hostile) { // civilians
    if (!(a.dodgeT > 0) && !a.alien) { // look out for the moto and cars coming at them
      const thr = [];
      if (P.bike && P.bike.v > 3) { const [bx, bz] = fwd(P.bike.h); thr.push([P.x, P.z, bx * P.bike.v, bz * P.bike.v]); }
      for (const c of cars) if (c.active && c.x != null && (c.v || 0) > 2) { const ah = c.vert ? [0, c.dir] : [c.dir, 0]; thr.push([c.x, c.z, ah[0] * c.v, ah[1] * c.v]); }
      for (const [vx0, vz0, vvx, vvz] of thr) {
        const sp = Math.hypot(vvx, vvz), ux = vvx / sp, uz = vvz / sp, rx = a.x - vx0, rz = a.z - vz0, along = rx * ux + rz * uz, lat = rx * uz - rz * ux;
        // someone about to walk INTO the path stops at the edge and waits for it to pass (looks both ways, like real people)
        if (along > -1 && along < sp * 2.6 + 6 && Math.abs(lat) >= 1.8 && Math.abs(lat) < 6 && a.mv > .2) { const [hx, hz] = fwd(a.face); if ((hx * uz - hz * ux) * Math.sign(lat) < -.25) { a.pause = Math.max(a.pause || 0, along / sp + .9); a.wait = 1; wantFace = Math.atan2(-rx, -rz); continue; } }
        if (along > -.5 && along < sp * 2 + 5 && Math.abs(lat) < 2.6) { // in the path, under ~2 s away
          let s = Math.sign(lat) || (Math.random() < .5 ? -1 : 1); const ox = uz * s, oz = -ux * s;
          if (blockedAt(a.x + ox * 1.6, a.z + oz * 1.6)) s = -s;
          a.dodgeX = uz * s; a.dodgeZ = -ux * s; a.dodgeT = .9; a.dodgeSlow = 0; a.pause = 0;
          if (!a.sayT && Math.random() < .2) bubble(a, pick(['¡Uy!', '¡Ay, mamita!', 'Pasa, pasa…', '¡Despacio, pe!']), 1.4);
          break;
        }
      }
    }
    if (a.dodgeT > 0) { a.dodgeT -= dt; tx = a.dodgeX; tz = a.dodgeZ; spd = a.dodgeSlow ? 1.3 : 5.2; a.run = a.dodgeSlow ? 0 : 1; a.act = 'idle'; wantFace = Math.atan2(tx, tz); if (a.dodgeT <= 0) { a.run = 0; a.dodgeSlow = 0; if (Math.random() < .4) a.pause = rnd(.8, 2); } }
    else if (a.backT > 0) { a.backT -= dt; a.guardT = (a.guardT || 0) - dt; a.guarding = a.guardT > 0; a.act = a.guarding ? 'guard' : 'idle'; wantFace = Math.atan2(dxp, dzp); tx = -dxp / (dP || 1); tz = -dzp / (dP || 1); spd = 1.4; if (a.backT <= 0) { a.flee = 5; a.act = 'idle'; } }
    else if (a.flee > 0) { a.flee -= dt; const ex = a.x - (a.fx ?? P.x), ez = a.z - (a.fz ?? P.z), l = Math.hypot(ex, ez) || 1; tx = ex / l; tz = ez / l; spd = 4.6; a.run = 1; }
    else if (P.aim && dP < 14 && aimingAt(a)) { a.mv = 0; a.act = 'cover'; wantFace = Math.atan2(dxp, dzp); if (!a.sayT) bubble(a, pick(S.HANDS), 1.8); if (Math.random() < dt * .5) { a.flee = 5; } spd = 0; }
    else {
      a.run = 0; if (a.act === 'cover') a.act = 'idle';
      if (a.alien && a.stalk && step >= 2 && dP < 22) { wantFace = Math.atan2(dxp, dzp); tx = dxp / dP; tz = dzp / dP; spd = dP > 3 ? 1.6 : 0; if (dP < 3.2 && !a.sayT) { bubble(a, pick(['Tu madre te manda saludos.', '¿Te sabes la canción?', 'Ven con nosotros, wawa.']), 2.5); a.revealT = (a.revealT || 0) + dt; if (a.revealT > 1.5) { a.rev = 1; a.revealed = true; makeHostile(a); S.sfx('reveal'); } } }
      else if (a.lane) { // walk around block perimeter
        const L = a.lane, tgt = L.pts[L.i]; const dx = tgt[0] - a.x, dz = tgt[1] - a.z, d = Math.hypot(dx, dz); if (d < .6) { L.i = (L.i + L.dir + L.pts.length) % L.pts.length; if (Math.random() < .15) a.pause = rnd(1.5, 5); } else { tx = dx / d; tz = dz / d; spd = a.speed; }
        if (a.pause > 0) { a.pause -= dt; spd = 0; }
      } else { a.wT = (a.wT || 0) - dt; if (a.wT <= 0) { a.wT = rnd(3, 8); a.wd = Math.random() < .35 ? null : rnd(0, 6.28); } if (a.wd != null) { tx = Math.sin(a.wd); tz = Math.cos(a.wd); spd = a.speed; } if (a.pause > 0) { a.pause -= dt; spd = 0; } }
      if (dP < .95 && P.mv > .5 && !P.bike && !a.sayT) { bubble(a, pick(S.BUMP), 1.6); push(a, -dxp / dP, -dzp / dP, 2); }
      else if (dP < 3 && !a.sayT && Math.random() < dt * .08) bubble(a, pick(S.CHAT[0]), 3.2);
    }
  }
  else hostileAI(a, dt, dxp, dzp, dP, o => { tx = o[0]; tz = o[1]; spd = o[2]; if (o[3] != null) wantFace = o[3]; });
  // obstacle steer: probe ahead
  if (spd > 0 && !a.path) {
    const px = a.x + tx * 1.1, pz = a.z + tz * 1.1; let blocked = false; for (const b of CT.near(px, pz)) if (px > b.x0 - .3 && px < b.x1 + .3 && pz > b.z0 - .3 && pz < b.z1 + .3) { blocked = true; break; }
    if (blocked) { const s = a.steer ?? (a.steer = Math.random() < .5 ? 1 : -1); const nx = tx * Math.cos(1.2 * s) - tz * Math.sin(1.2 * s), nz = tx * Math.sin(1.2 * s) + tz * Math.cos(1.2 * s); tx = nx; tz = nz; } else if (Math.random() < .01) a.steer = null;
  }
  const ax = tx * spd, az = tz * spd; a.vx = lerp(a.vx, ax, Math.min(1, dt * 8)); a.vz = lerp(a.vz, az, Math.min(1, dt * 8));
  const ox = a.x, oz = a.z; a.x += a.vx * dt; a.z += a.vz * dt; const sp = Math.hypot(a.vx, a.vz); a.mv = Math.min(1.2, sp / 1.4); gait(a, sp, dt);
  if (wantFace != null) a.face += angDiff(a.face, wantFace) * Math.min(1, dt * 8); else if (sp > .3) a.face += angDiff(a.face, Math.atan2(a.vx, a.vz)) * Math.min(1, dt * 10);
  if (a.run && sp < 3) a.run = 0;
  const bx = a.x, bz = a.z; if (!a.ghost) collide(a, a.r); a.y = lerp(a.y, groundY(a.x, a.z), Math.min(1, dt * 15));
  // stuck against a wall or a prop: step back from it, then carry on the other way round the block
  if (a.kind !== 'dog' && !a.hostile && !a.path && spd > .3) {
    const moved = Math.hypot(a.x - ox, a.z - oz); a.stuckT = moved < spd * dt * .35 ? (a.stuckT || 0) + dt : Math.max(0, (a.stuckT || 0) - dt * 2);
    if (a.stuckT > .6) { a.stuckT = 0; let nx = a.x - bx, nz = a.z - bz, l = Math.hypot(nx, nz); if (l < 1e-4) { nx = -tx; nz = -tz; l = Math.hypot(nx, nz) || 1; } nx /= l; nz /= l;
      const r = rnd(-.6, .6), c = Math.cos(r), sn = Math.sin(r); a.dodgeX = nx * c - nz * sn; a.dodgeZ = nx * sn + nz * c; a.dodgeT = .8; a.dodgeSlow = 1; a.steer = -(a.steer || 1);
      if (a.lane) { const L = a.lane; L.dir *= -1; L.i = (L.i + L.dir + L.pts.length) % L.pts.length; } }
  }
}
function aimingAt(a) { const [fx, fz] = fwd(camYaw); const dx = a.x - P.x, dz = a.z - P.z, d = Math.hypot(dx, dz); return (dx * fx + dz * fz) / d > .97; }
function alertShots(x, z) { for (const a of actors) { if (a.hostile || a.npc && !a.protest && !a.vendor || a.kind === 'dog' || a === P) continue; const d = Math.hypot(a.x - x, a.z - z); if (d < 45) { a.flee = rnd(6, 10); a.fx = x; a.fz = z; if (Math.random() < .3) { bubble(a, pick(S.FLEE), 1.8); S.sfx('scream', .25); } } } }
// hostile AI
function hostileAI(a, dt, dx, dz, d, out) {
  const ux = dx / (d || 1), uz = dz / (d || 1), faceP = Math.atan2(dx, dz);
  a.cd = (a.cd || 0) - dt; a.guardT = (a.guardT || 0) - dt; a.guarding = a.guardT > 0;
  if (!P.alive) { out([0, 0, 0]); return; }
  if (a.kind === 'boss') { bossAI(a, dt, ux, uz, d, faceP, out); return; }
  if (a.brawler) { a.calmT -= dt; if (a.calmT <= 0 || d > 22) { a.hostile = false; a.brawler = false; a.atk = null; releaseToken(a); if (a.tele) a.tele.visible = false; a.flee = 4; a.act = 'idle'; bubble(a, pick(['Ya, ya… loco de mierda.', 'Ándate nomás.', 'Bah… no vale la pena.']), 2); out([0, 0, 0]); return; } }
  if (!a.atk && d < 3.2 && (P.act === 'atk' || P.act === 'kick') && P.actT < .35 && a.seenAtk !== P.atkId) { a.seenAtk = P.atkId; const r = Math.random();
    if (r < (a.brawler ? .22 : .3)) { a.guardT = .7; a.guarding = true; } else if (r < .45 && P.act !== 'kick') { push(a, -ux, -uz, 6.5); a.cd = Math.max(a.cd, .3); } }
  if (a.guarding && !a.atk && a.act !== 'hurt') a.act = 'guard'; else if (!a.guarding && a.act === 'guard' && !a.atk) a.act = 'idle';
  if (a.alien && a.rev && a.ai !== 'shoot') {
    a.boltCd = (a.boltCd ?? rnd(.8, 2)) - dt;
    if (a.boltT > 0) { a.boltT -= dt; if (Math.random() < .3) burst(a.x + Math.sin(faceP) * .45, a.y + 1.35, a.z + Math.cos(faceP) * .45, 1, 0x7affea, .4, .2, 0); if (a.boltT <= 0) fireBolt(a); out([0, 0, 0, faceP]); return; }
    if (a.boltCd <= 0 && d > 4.5 && d < 24 && !a.atk && los(a, P)) { a.boltCd = rnd(2.4, 3.8); a.boltT = .45; a.act = 'aim'; S.sfx('tele', .5); out([0, 0, 0, faceP]); return; }
  }
  if (a.ai === 'shoot') {
    a.wep = 'pistol'; const ideal = 11; let mx = 0, mz = 0, sp = 0;
    if (d > 26) { mx = ux; mz = uz; sp = 3.4; }
    else { a.strafe = a.strafe ?? (Math.random() < .5 ? 1 : -1); if (Math.random() < dt * .3) a.strafe *= -1; mx = -uz * a.strafe + (d > ideal + 4 ? ux : d < ideal - 4 ? -ux : 0); mz = ux * a.strafe + (d > ideal + 4 ? uz : d < ideal - 4 ? -uz : 0); sp = 1.8; }
    if (a.aimT > 0) { a.aimT -= dt; a.act = 'aim'; sp *= .2; if (a.aimT <= 0) { if (a.alien && a.rev) fireBolt(a); else enemyShoot(a, d); a.cd = rnd(1.2, 2.2); a.act = 'idle'; } }
    else if (a.cd <= 0 && d < 30) { if (los(a, P)) { a.aimT = .55; S.sfx('tele', .5); } else { a.cd = .6; mx = ux; mz = uz; sp = 3; } }
    out([mx, mz, sp, faceP]); return;
  }
  // melee
  const atkR = a.wep === 'machete' ? 2.3 : 1.8;
  if (a.atk) { // winding / striking
    a.atk.t += dt; const W = a.atk; a.act = W.t > W.wind ? 'atk' : 'guard'; a.actT = clamp((W.t - W.wind) / .3, 0, 1);
    if (!W.done && W.t >= W.wind) { W.done = true; S.sfx('whoosh'); swoosh(a, W.red ? 0xff4040 : 0xffffff); enemyStrike(a, W); }
    if (W.t > W.wind + .45) { a.atk = null; a.act = 'idle'; a.cd = rnd(.9, 1.8); releaseToken(a); if (a.tele) a.tele.visible = false; }
    out([ux * (W.t < W.wind ? .3 : 1.5), uz * (W.t < W.wind ? .3 : 1.5), W.t > W.wind && W.t < W.wind + .15 ? 4 : .2, faceP]); return;
  }
  if (d > 6) { out([ux, uz, 3.6, faceP]); a.run = 1; return; }
  a.run = 0;
  // circle at ~2.8m, take token to attack
  a.strafe = a.strafe ?? (Math.random() < .5 ? 1 : -1); if (Math.random() < dt * .4) a.strafe *= -1;
  const want = a.token ? atkR * .8 : 3.2; const rad = d > want + .4 ? 1 : d < want - .4 ? -1 : 0;
  if (a.cd <= 0 && !a.token && tokens < 2 && Math.random() < dt * 2.5) { a.token = true; tokens++; }
  if (a.token && d < atkR + .6 && a.cd <= 0) { const red = Math.random() < (a.wep === 'machete' ? .22 : .12); a.atk = { t: 0, wind: red ? .7 : .5, red, done: false }; telegraph(a, red); out([0, 0, 0, faceP]); return; }
  out([ux * rad - uz * a.strafe * .7, uz * rad + ux * a.strafe * .7, a.token ? 3 : 1.6, faceP]);
}
function releaseToken(a) { if (a.token) { a.token = false; tokens = Math.max(0, tokens - 1); } }
const teleTex = { w: (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.translate(32, 32); g.rotate(Math.PI / 4); g.fillStyle = '#fff'; g.fillRect(-12, -12, 24, 24); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 3; g.strokeRect(-18, -18, 36, 36); return X.mkTex(c); })() };
function telegraph(a, red) {
  if (!a.tele) { a.tele = new THREE.Sprite(new THREE.SpriteMaterial({ map: teleTex.w, transparent: true, depthTest: false, blending: THREE.AdditiveBlending })); a.tele.scale.setScalar(.38); scene.add(a.tele); }
  a.tele.material.color.set(red ? 0xff3030 : 0xffffff); a.tele.visible = true; a.tele.userData.t = 0; S.sfx(red ? 'telered' : 'tele', .7); a.parryFlash = red ? 0 : .6;
}
function enemyStrike(a, W) {
  const dx = P.x - a.x, dz = P.z - a.z, d = Math.hypot(dx, dz), range = (a.wep === 'machete' ? 2.5 : a.kind === 'boss' ? 3 : 2.1);
  if (d > range || !P.alive) return; const [fx, fz] = fwd(a.face); if ((dx * fx + dz * fz) / d < .3) return;
  if (P.iframe > 0) { return; }
  const dmg = (a.kind === 'boss' ? 20 : a.wep === 'machete' ? 13 : a.wep === 'knife' ? 11 : 8) * (W.red ? 1.4 : 1);
  const [pfx, pfz] = fwd(P.face), facing = (-dx * pfx + -dz * pfz) / d > -.2;
  if (!W.red && P.guard && facing && !curW().gun) {
    if (now - P.guardT < .3) { // parry
      stats.parries++; S.sfx('parry'); slow(.25, .45); a.stag = 1.6; a.act = 'stag'; releaseToken(a); a.atk = null; push(a, dx / -d, dz / -d, 4); burst(a.x + dx * .4, a.y + 1.3, a.z + dz * .4, 30, 0xffffff, 5, .35); flashUI('parry'); shake(.25); toast('¡Contra! — clic para rematar'); P.stam = Math.min(100, P.stam + 15); if (a.tele) a.tele.visible = false; return;
    }
    if (P.stam > 10) { S.sfx('block'); P.stam -= 14; burst(P.x + dx / d * -.6, P.y + 1.3, P.z + dz / d * -.6, 14, 0xfff0c0, 4, .25); push(P, -dx / d, -dz / d, 3); shake(.12); hitStop = .04; return; }
    else { P.stun = .8; toast('Guardia rota'); }
  }
  playerHurt(dmg, { dir: [dx / d, dz / d], kb: W.red ? 8 : 4 }); hitStop = .05;
  burst(P.x, P.y + 1.2, P.z, 14, 0x9a1010, 3, .4);
}
function enemyShoot(a, d) {
  const [fx, fz] = fwd(a.face); const mx = a.x + fx * .5, mz = a.z + fz * .5; muzzle(mx, a.y + 1.42, mz, 0xffb060, .7); const pan = clamp(Math.sin(Math.atan2(a.x - P.x, a.z - P.z) - camYaw) * -1, -1, 1); S.sfx('eshot', clamp(1.2 - d / 40, .2, 1), pan);
  alertShots(a.x, a.z);
  let hit = Math.random() < clamp(.62 - d / 50 - (P.mv > 1.2 ? .25 : 0) - (P.roll > 0 ? 1 : 0), .06, .65);
  if (!los(a, P)) hit = false;
  const end = new THREE.Vector3(P.x + (hit ? 0 : rnd(-1.5, 1.5)), P.y + rnd(.8, 1.6), P.z + (hit ? 0 : rnd(-1.5, 1.5)));
  tracer(new THREE.Vector3(mx, a.y + 1.42, mz), end, 0xffc080);
  if (hit) playerHurt(a.kind === 'boss' ? 12 : 8, { dir: [fx, fz], kb: 1 });
}
// boss
function bossAI(a, dt, ux, uz, d, faceP, out) {
  a.phaseT = (a.phaseT || 0) + dt; a.wep = 'orb';
  const enr = a.hp < a.maxhp * .5;
  if (a.atk) { const W = a.atk; W.t += dt; a.act = W.t > W.wind ? 'atk' : 'guard'; a.actT = clamp((W.t - W.wind) / .3, 0, 1); if (!W.done && W.t >= W.wind) { W.done = true; S.sfx('heavy'); swoosh(a, 0xff4040, true); enemyStrike(a, W); } if (W.t > W.wind + .5) { a.atk = null; a.cd = enr ? .8 : 1.4; if (a.tele) a.tele.visible = false; } out([ux * (W.t > W.wind ? 1 : .2), uz * (W.t > W.wind ? 1 : .2), W.t > W.wind && W.t < W.wind + .2 ? 9 : 0, faceP]); return; }
  if (a.orbT > 0) { a.orbT -= dt; a.act = 'aim'; if (a.orbT <= 0) { for (let i = -2; i <= 2; i++) orb(a, faceP + i * (enr ? .16 : .22)); a.cd = enr ? 1.1 : 1.7; } out([0, 0, 0, faceP]); return; }
  a.sumCd = (a.sumCd ?? 8) - dt;
  if (a.sumCd <= 0) { a.sumCd = enr ? 12 : 16; ringFx(a.x, a.y + .2, a.z, 10, 0x46f0d2); S.sfx('reveal'); for (let i = 0; i < 2; i++) { const e = enemy(a.x + rnd(-6, 6), a.z + rnd(-6, 6), 'melee', { hp: 60 }); e.y = groundY(e.x, e.z); } }
  if (a.cd <= 0) {
    if (d < 3.5) { const red = Math.random() < .55; a.atk = { t: 0, wind: red ? .65 : .45, red, done: false }; telegraph(a, red); out([0, 0, 0, faceP]); return; }
    if (d < 25 && Math.random() < .6) { a.orbT = .7; S.sfx('tele'); out([0, 0, 0, faceP]); return; }
    // dash in
    a.dash = .35; a.cd = .4;
  }
  if (a.dash > 0) { a.dash -= dt; out([ux, uz, 14, faceP]); return; }
  a.strafe = a.strafe ?? 1; if (Math.random() < dt * .4) a.strafe *= -1;
  out([ux * (d > 6 ? 1 : 0) - uz * a.strafe * .8, uz * (d > 6 ? 1 : 0) + ux * a.strafe * .8, 2.6, faceP]);
}
const orbs = [];
const orbT = X.mkTex(X.radial([[0, 'rgba(255,255,255,1)'], [.3, 'rgba(120,255,230,.8)'], [1, 'rgba(70,240,210,0)']]));
function orb(a, yaw) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: orbT, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); s.scale.setScalar(.9); const [fx, fz] = fwd(yaw); s.position.set(a.x + fx, a.y + 1.4, a.z + fz); scene.add(s); orbs.push({ s, vx: fx * 13, vz: fz * 13, t: 3 }); S.sfx('orbshot'); }
// alien energy bolts: slow enough to see coming, dodged with a roll (Ctrl / C)
const bolts = [], boltG = new THREE.CapsuleGeometry(.07, .55, 4, 8).rotateX(Math.PI / 2), boltM = new THREE.MeshBasicMaterial({ color: 0x7affea, toneMapped: false }),
  boltHalo = new THREE.MeshBasicMaterial({ color: 0x1fd8b8, transparent: true, opacity: .35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), boltHG = new THREE.CapsuleGeometry(.17, .7, 4, 8).rotateX(Math.PI / 2);
function fireBolt(a) {
  const [fx, fz] = fwd(a.face), sx = a.x + fx * .55, sy = a.y + 1.35, sz = a.z + fz * .55;
  const lead = .25, tx = P.x + (P.vx || 0) * lead, tz = P.z + (P.vz || 0) * lead, ty = P.y + 1.1, dx = tx - sx, dy = ty - sy, dz = tz - sz, l = Math.hypot(dx, dy, dz) || 1, v = 17;
  const g = new THREE.Group(); g.add(new THREE.Mesh(boltG, boltM), new THREE.Mesh(boltHG, boltHalo)); g.position.set(sx, sy, sz); g.lookAt(sx + dx, sy + dy, sz + dz); scene.add(g);
  bolts.push({ g, x: sx, y: sy, z: sz, vx: dx / l * v, vy: dy / l * v, vz: dz / l * v, t: 2.2, src: a });
  muzzle(sx, sy, sz, 0x46f0d2, .8); S.sfx('reveal', .35); alertShots(a.x, a.z);
}
function updBolts(dt) {
  for (let i = bolts.length - 1; i >= 0; i--) { const b = bolts[i]; b.t -= dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.g.position.set(b.x, b.y, b.z); b.g.rotation.z += dt * 9;
    if (Math.random() < .25) burst(b.x, b.y, b.z, 1, 0x46f0d2, .2, .2, 0);
    let end = b.t <= 0;
    const blk = CT.blockAt(b.x, b.z); if (blk && b.y - CT.warp(b.x, b.z) < (blk.h || 3)) end = true;
    if (!end && P.alive && Math.hypot(b.x - P.x, b.z - P.z) < .5 && b.y > P.y + .1 && b.y < P.y + 1.95) {
      if (P.iframe > 0 || P.roll > 0) { if (!b.dodged) { b.dodged = 1; slowT = .25; timeScale = .45; toast('¡Esquivado!'); } }
      else { playerHurt(11, { dir: [b.vx / 17, b.vz / 17], kb: 1 }); end = true; }
    }
    if (end) { burst(b.x, b.y, b.z, 14, 0x46f0d2, 2.2, .4, -3); scene.remove(b.g); bolts.splice(i, 1); }
  }
}
function updOrbs(dt) { for (let i = orbs.length - 1; i >= 0; i--) { const o = orbs[i]; o.t -= dt; o.s.position.x += o.vx * dt; o.s.position.z += o.vz * dt; const p = o.s.position; tempLights.push({ ref: o, x: p.x, y: p.y, z: p.z, c: 0x46f0d2, i: 25, t: 0 }); let dead = o.t <= 0 || solidAt(p.x, p.y, p.z); if (!dead && Math.hypot(p.x - P.x, p.z - P.z) < .7) { if (playerHurt(12, { dir: [o.vx / 13, o.vz / 13], kb: 3 })) burst(p.x, p.y, p.z, 20, 0x46f0d2, 3, .4); dead = true; } if (dead) { burst(p.x, p.y, p.z, 12, 0x46f0d2, 2, .4); scene.remove(o.s); orbs.splice(i, 1); } } }

/* ================= POPULATION ================= */
function laneFor(b) { const m = .9; return [[b.x0 + m, b.z0 + m], [b.x1 - m, b.z0 + m], [b.x1 - m, b.z1 - m], [b.x0 + m, b.z1 - m]]; }
let popT = 0;
function population(dt) {
  popT -= dt; if (popT > 0) return; popT = .5;
  const civs = actors.filter(a => a.kind === 'civ' || (a.kind === 'dog' && !a.persist) || (a.alien && !a.persist && !a.hostile));
  for (const a of civs) if (Math.hypot(a.x - P.x, a.z - P.z) > 120) removeActor(a);
  for (const a of actors.filter(a => a.dead && !a.alien && a.fallT > 12)) removeActor(a);
  const n = actors.filter(a => a.kind === 'civ').length, inInt = inInterior(P.x, P.z);
  if (inInt) return;
  const target = step === 5 ? 0 : (CT.zoneOf(P.x, P.z) === 0 ? 34 : CT.zoneOf(P.x, P.z) === 1 ? 24 : 14);
  for (let k = 0; k < 3 && n + k < target; k++) {
    const ang = Math.random() * 6.28, r = n < target * .5 ? rnd(12, 60) : rnd(35, 90), x = P.x + Math.cos(ang) * r, z = P.z + Math.sin(ang) * r;
    if (CT.hgt(x, z) > 2) continue;
    const b = CT.blockAt(x, z);
    if (b && b === plaza) { spawnCiv(x, z); continue; }
    if (!b) continue; const pts = laneFor(b); const i = Math.floor(Math.random() * 4), p = pts[i], q = pts[(i + 1) % 4], t = Math.random();
    const a = spawnCiv(lerp(p[0], q[0], t), lerp(p[1], q[1], t)); a.lane = { pts, i: (i + 1) % 4, dir: 1 };
    if (Math.random() < .2) a.lane.dir = -1, a.lane.i = i;
  }
  if (actors.filter(a => a.kind === 'dog').length < 5 && Math.random() < .3) { const ang = Math.random() * 6.28, r = rnd(30, 70), x = P.x + Math.cos(ang) * r, z = P.z + Math.sin(ang) * r; if (CT.hgt(x, z) < 3 && !CT.near(x, z).some(b => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1)) spawnDog(x, z); }
}
// vehicles (combis)
const cars = [];
{
  const ct = document.createElement('canvas'); ct.width = 512; ct.height = 128; const g = ct.getContext('2d'); g.fillStyle = '#e8e4dc'; g.fillRect(0, 0, 512, 128); g.fillStyle = '#1a2230'; for (let i = 0; i < 5; i++) g.fillRect(40 + i * 86, 14, 70, 44); g.fillStyle = '#c8322a'; g.fillRect(0, 70, 512, 10); g.fillStyle = '#2a5a9a'; g.fillRect(0, 84, 512, 6); g.fillStyle = '#111'; g.font = 'bold 18px sans-serif'; g.fillText('PLAZA · MERCADO · UNIVERSIDAD', 90, 112);
  const sideM = new THREE.MeshStandardMaterial({ map: X.mkTex(ct), roughness: .4, metalness: .2 }), plain = new THREE.MeshStandardMaterial({ color: 0xe8e4dc, roughness: .4 }), glass = new THREE.MeshStandardMaterial({ color: 0x0a0e14, roughness: .1, metalness: .8 });
  const hlT = X.mkTex(X.radial([[0, 'rgba(255,255,255,1)'], [.2, 'rgba(255,245,220,.6)'], [1, 'rgba(255,240,200,0)']]));
  const KINDS = ['van', 'tuktuk', 'beetle', 'nagoya', 'micra', 'ussr', 'tuktuk', 'honda', 'honda'], PAINT = [0xe8e4dc, 0x2a6a9a, 0xb02a1e, 0xd8c8a0, 0xd8b02a, 0x3a5a3a, 0x8a1a1a, 0x1a1a1a, 0x9a1e1e];
  for (let i = 0; i < KINDS.length; i++) {
    const g2 = new THREE.Group(); const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.9, 4.6), [sideM, sideM, plain, plain, glass, plain]); body.position.y = 1.25; body.castShadow = true; g2.add(body);
    for (const sx of [-.75, .75]) { const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: hlT, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); h.scale.setScalar(1.4); h.position.set(sx, .8, 2.35); g2.add(h); NIGHT.fx.push(h); const t = new THREE.Sprite(new THREE.SpriteMaterial({ map: hlT, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, color: 0xff2020 })); t.scale.setScalar(.6); t.position.set(sx, .9, -2.32); g2.add(t); }
    for (const sx of [-.85, .85]) for (const sz of [-1.5, 1.5]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.36, .36, .25, 12).rotateZ(Math.PI / 2), CT.M.dark); w.position.set(sx, .36, sz); g2.add(w); }
    scene.add(g2); const car = { g: g2, active: false, speed: 0, kind: KINDS[i] }; cars.push(car);
    if (car.kind === 'honda' || car.kind === 'tuktuk') addInt({ get x() { return car.x ?? -999; }, get z() { return car.z ?? -999; }, r: 2.6, get label() { return car.kind === 'honda' ? 'Quitarle la moto' : 'Quitarle la mototaxi'; }, hold: .5, when: () => car.kind === 'honda' && car.active && car.g.visible && !P.bike && P.alive, on: () => takeMoto(car) });
    loadVehicles().then(V => { const v = V[car.kind]; if (!v) return; const m = v.root.clone(true); m.position.set(0, -v.box.min.y, 0);
      m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; if (/-body$/.test(o.material.name)) { o.material = o.material.clone(); o.material.color.setHex(PAINT[i]); } } }); stylize(m);
      for (const ch of [...g2.children]) if (!ch.isSprite) ch.visible = false; else ch.position.z = v.box.max.z - .1;
      if (car.kind === 'honda') { m.rotation.y = Math.PI; for (const ch of g2.children) if (ch.isSprite) ch.position.z = -v.box.min.z - .1; } // the moto model's nose points to -z
      g2.add(m); car.half = (v.box.max.z - v.box.min.z) / 2; car.vh = v.box.max.y - v.box.min.y; car.vbox = v.box; if (car.kind === 'tuktuk') car.speed = 6; }).catch(e => console.warn('veh', e));
  }
}
// motos and mototaxis carry a rider; take a moto from its rider with E
function carRider(c, dt) {
  if (c.kind !== 'honda' && c.kind !== 'tuktuk') return;
  if (!c.rider && P3.ready && c.vh) { const look = civLook(); look.f = 0; const I = makePerson(Math.random() < .5 ? 'vip' : 'civ_c', look); c.riderLook = look; play3(I, 'u_Driving_Loop', { fade: 0 });
    const sy = c.kind === 'honda' ? c.vh * .55 - .46 : c.vh * .36 - .46, sz = c.kind === 'honda' ? -.12 : (c.vbox.max.z * .38);
    I.root.position.set(0, sy, sz); c.g.add(I.root); c.rider = I; c.rsy = sy; c.rsz = sz; }
  if (c.rider && c.g.visible && Math.hypot(c.x - P.x, c.z - P.z) < 70) c.rider.mixer.update(dt);
}
// ray vs a traffic vehicle in its own frame (yaw only): body box, and the rider standing out above it
function rayCar(c, o, d, maxT) {
  const yaw = c.g.rotation.y, cs = Math.cos(-yaw), sn = Math.sin(-yaw), oy0 = c.g.position.y;
  const lx = (o.x - c.x) * cs + (o.z - c.z) * sn, lz = -(o.x - c.x) * sn + (o.z - c.z) * cs, ly = o.y - oy0, dx = d.x * cs + d.z * sn, dz = -d.x * sn + d.z * cs, dy = d.y;
  const slab = (x0, y0, z0, x1, y1, z1) => { let t0 = 0, t1 = maxT; for (const [oo, dd, a, b] of [[lx, dx, x0, x1], [ly, dy, y0, y1], [lz, dz, z0, z1]]) { if (Math.abs(dd) < 1e-6) { if (oo < a || oo > b) return null; continue; } let ta = (a - oo) / dd, tb = (b - oo) / dd; if (ta > tb) [ta, tb] = [tb, ta]; t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) return null; } return t0; };
  let best = null;
  if (c.rider && c.rsy != null) { const t = slab(-.3, c.rsy + .35, c.rsz - .38, .3, c.rsy + 1.75, c.rsz + .38); if (t != null) best = { t, c, rider: true, head: ly + dy * t > c.rsy + 1.45 }; }
  const vb = c.vbox, hx = vb ? Math.max(-vb.min.x, vb.max.x) * (c.kind === 'honda' ? .5 : .95) : .95, hz = c.half || 2.3, top = c.vh ? c.vh * (c.kind === 'honda' ? .6 : .95) : 2.1;
  const tb = slab(-hx, .15, -hz, hx, top, hz); if (tb != null && (!best || tb < best.t)) best = { t: tb, c };
  return best;
}
// a shot rider is thrown off: the moto tips over and slides, the rider flies forward with the speed they had
function shootRider(c, dmg, d, head) {
  const h = c.g.rotation.y, [fx, fz] = fwd(h), v = c.v || c.speed || 6, wp = new THREE.Vector3(); c.rider.root.getWorldPosition(wp);
  c.g.remove(c.rider.root); c.rider.root.traverse(o => o.geometry?.dispose?.()); c.rider = null;
  const o = spawnCiv(wp.x, wp.z, c.riderLook ? { latent: false, look: c.riderLook } : { latent: false }); if (o) { o.y = wp.y + .4; o.face = h; knockDown(o, rnd(3, 4.5), fx, fz, v * .75, 2.2 + v * .12); damage(o, dmg, { dir: [d.x, d.z], kb: 0, gun: true, head, src: P }); S.sfx('hitflesh', 1.1); burst(wp.x, wp.y + 1.2, wp.z, 14, 0x8a1010, 3, .5); }
  if (c.kind === 'honda') { const slide = Math.min(6, v * .45), B = makeBike(c.x + fx * slide, c.z + fz * slide, h, {}); B.fallen = true; B.lean = (Math.random() < .5 ? -1 : 1) * 1.42; S.sfx('crash', .7); burst(B.x, B.y + .3, B.z, 14, 0xfff0c0, 4, .3); FX.footDust(B.x, B.y, B.z, 2); c.active = false; c.g.visible = false; }
  else { c.wreck = 40; S.sfx('crash', .5); } // the mototaxi rolls on driverless and stops
  shake(.15);
}
function takeMoto(c) {
  c.active = false; c.g.visible = false; const h = c.vert ? (c.dir > 0 ? 0 : Math.PI) : (c.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
  const B = makeBike(c.x, c.z, h, {}); mountBike(B); B.v = Math.min(6, c.v || 0);
  const [fx, fz] = fwd(h), o = spawnCiv(c.x + fz * 1.4, c.z - fx * 1.4); if (o) { o.flee = 6; o.fx = P.x; o.fz = P.z; bubble(o, pick(['¡Oe, mi moto!', '¡Ratero, devuélvemela!', '¡Auxilio, me la robaron!']), 2.2); }
  S.sfx('click');
}
function updCars(dt) {
  for (const c of cars) {
    if (c.wreck > 0) { c.wreck -= dt; c.v = Math.max(0, (c.v || 0) - 5 * dt); if (c.v > 0) { c.pos += c.dir * c.v * dt; c.x = c.vert ? c.lane : c.pos; c.z = c.vert ? c.pos : c.lane; c.g.position.set(c.x, CT.warp(c.x, c.z), c.z); } if (c.wreck <= 0 && Math.hypot(c.x - P.x, c.z - P.z) > 60) { c.active = false; c.g.visible = false; } else if (c.wreck <= 0) c.wreck = 5; continue; }
    carRider(c, dt);
    if (!c.active || Math.hypot(c.x - P.x, c.z - P.z) > 220) { // respawn on a street near player
      const vert = Math.random() < .5, Ls = vert ? CT.XL : CT.ZL; const cands = Ls.filter(L => Math.abs(L.c - (vert ? P.x : P.z)) < 160 && L.w >= 8); if (!cands.length) { c.g.visible = false; continue; }
      const L = pick(cands), dir = Math.random() < .5 ? 1 : -1, along = (vert ? P.z : P.x) + rnd(-150, 150);
      c.vert = vert; c.dir = dir; c.lane = L.c + dir * (vert ? -1.6 : 1.6) * (vert ? 1 : 1); c.pos = along; c.active = true; c.speed = c.kind === 'tuktuk' ? rnd(5, 7) : c.kind === 'nagoya' ? rnd(5.5, 8) : rnd(7, 11); c.g.visible = true; c.honk = 0;
    }
    let sp = c.speed; const [cx, cz] = c.vert ? [c.lane, c.pos] : [c.pos, c.lane]; const ahead = c.vert ? [0, c.dir] : [c.dir, 0];
    const rx = P.x - cx, rz = P.z - cz, fwdD = rx * ahead[0] + rz * ahead[1], lat = Math.abs(rx * ahead[1] - rz * ahead[0]);
    // drivers react late and brake at ~8 m/s2, so a bike that cuts in front can still get hit
    if (fwdD > 0 && fwdD < 16 && lat < 2) { c.seen = (c.seen || 0) + dt; if (c.seen > .45) sp = fwdD < 6 ? 0 : sp * .35; if (!c.honk || now - c.honk > 3) { c.honk = now; if (fwdD < 12) S.sfx('honk', clamp(1 - fwdD / 16, .2, .8)); } } else c.seen = 0;
    if (c.stopT > 0) { c.stopT -= dt; sp = 0; }
    c.v = c.v ?? c.speed; c.v += clamp(sp - c.v, -8 * dt, 2.5 * dt); sp = c.v;
    for (const f of fires) { const fx = f.x - cx, fz = f.z - cz, fd = fx * ahead[0] + fz * ahead[1], fl = Math.abs(fx * ahead[1] - fz * ahead[0]); if (fd > 0 && fd < 14 && fl < 4) { c.dir *= -1; c.lane = (c.vert ? c.lane : c.lane); break; } }
    c.pos += c.dir * sp * dt; const x = c.vert ? c.lane : c.pos, z = c.vert ? c.pos : c.lane;
    if (CT.hgt(x, z) > .3 || CT.hgt(x, z) < -.3 || CT.inRiver(x, z) || CT.blockAt(x, z)) { c.active = false; c.g.visible = false; continue; }
    c.x = x; c.z = z; const cw = CT.warp(x, z); c.g.position.set(x, cw, z); c.g.rotation.order = 'YXZ'; c.g.rotation.y = c.vert ? (c.dir > 0 ? 0 : Math.PI) : (c.dir > 0 ? Math.PI / 2 : -Math.PI / 2); { const hx = c.vert ? 0 : 1, hz = c.vert ? 1 : 0, sg = c.dir; c.g.rotation.x = -Math.atan((CT.warp(x + hx * sg * 1.8, z + hz * sg * 1.8) - CT.warp(x - hx * sg * 1.8, z - hz * sg * 1.8)) / 3.6); }
    // push player/civs
    for (const a of actors) { if (a.dead || !a.alive) continue; const ax = a.x - x, az = a.z - z, la = Math.abs(ax * ahead[1] - az * ahead[0]), fa = ax * ahead[0] + az * ahead[1]; if (la < 1.25 && Math.abs(fa) < 2.6) {
        const s = Math.sign(ax * ahead[1] - az * ahead[0]) || 1, vx = c.dir * 0, cvx = ahead[0] * c.dir * 0 + ahead[0] * sp, cvz = ahead[1] * sp;
        const rvx = cvx - (a.vx || 0), rvz = cvz - (a.vz || 0), rel = (fa > 1.9 ? rvx * ahead[0] + rvz * ahead[1] : Math.hypot(rvx, rvz)) * (fa > 1.9 ? 1 : .8);
        if (rel > 3.2 && !(a.downT > 0) && (a !== P || P.iframe <= 0)) { // struck: thrown along the car's path, a little to the side
          const kx = ahead[0] * .85 + ahead[1] * s * .5, kz = ahead[1] * .85 - ahead[0] * s * .5, kl = Math.hypot(kx, kz), v = Math.min(14, rel * .75 + 1.5), up = 2.5 + rel * .32;
          if (a === P) launchPlayer(kx / kl, kz / kl, v, up, Math.round(10 + rel * 3.2));
          else if (a.kind !== 'dog' && a.kind !== 'boss') { damage(a, 10 + rel * 4, { dir: [kx / kl, kz / kl] }); if (a.alive) knockDown(a, rnd(2.6, 3.6), kx / kl, kz / kl, v, up); else { a.vx = kx / kl * v; a.vz = kz / kl * v; } S.sfx('crash', clamp(1 - Math.hypot(ax + x - P.x, az + z - P.z) / 40, .1, .9)); }
          c.v *= .45; c.stopT = 2.5; c.honk = now; burst(a.x, a.y + 1, a.z, 10, 0xd8dde4, 4, .35); }
        else { a.x += ahead[1] * s * .2; a.z -= ahead[0] * s * .2; } } }
  }
}

/* ================= CAMERA / PLAYER UPDATE ================= */
let camDistNow = 3.4; const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(); let curFov = 62;
// gait: cadence (steps/s) grows with speed, stride fills the rest; returns true on each heel strike
function gait(a, sp, dt) {
  if (a.kind === 'dog') { if (sp > .2) a.ph += dt * sp * 4.6; return false; }
  const run = sp > 3.4, cad = sp < .25 ? 0 : run ? 2.5 + (sp - 3.4) * .2 : 1.4 + sp * .5;
  a.ph += dt * Math.PI * cad;
  const stride = cad ? sp / cad : 0, amp = run ? .6 : Math.min(.5, Math.asin(Math.min(.9, stride / 1.56)) * .9);
  a.amp = lerp(a.amp || 0, amp, Math.min(1, dt * 6));
  const k = Math.floor((a.ph + Math.PI / 2) / Math.PI); if (k !== a.stepK) { const fresh = a.stepK != null && sp > .4; a.stepK = k; return fresh; } return false;
}
function updPlayer(dt) {
  const w = curW();
  P.t += dt; P.cd -= dt; P.comboT -= dt; P.obsCd = Math.max(0, P.obsCd - dt); P.iframe -= dt; P.lastHit += dt; P.bloom = Math.max(0, (P.bloom || 0) - dt * 2.5); P.aimHold = (P.aimHold || 0) - dt;
  if (!P.alive && P.bike) dismountBike(true);
  if (!P.alive) { P.fallT = (P.fallT || 0) + dt; if (P.downT > 0) { P.downT = Math.max(.6, P.downT - dt); updDown(P, 0); P.x += P.vx * dt; P.z += P.vz * dt; P.vx *= Math.pow(.05, dt); P.vz *= Math.pow(.05, dt); } else P.fall = Math.min(1, P.fallT * 2.5); P.mv = 0; return; }
  if (P.downT > 0) { updDown(P, dt); P.aim = P.guard = false; P.aimK = lerp(P.aimK, 0, Math.min(1, dt * 12)); return; }
  if (P.stun > 0) P.stun -= dt;
  if (P.pend) { P.pend.t -= dt; if (P.pend.t <= 0) { const f = P.pend.f; P.pend = null; f(); } }
  if (P.reloadT > 0) { P.reloadT -= dt; if (P.reloadT <= 0) { const id = curWid(), need = WEP[id].mag - P.mag[id], n = Math.min(need, P.ammo[id]); P.mag[id] += n; P.ammo[id] -= n; } }
  if (P.bike) { P.guard = false; P.aim = state === 'play' && mouse.r && !!w.gun; P.aimK = lerp(P.aimK, P.aim ? 1 : 0, Math.min(1, dt * 12)); rideBike(dt); return; }
  // aim / guard
  P.aim = state === 'play' && mouse.r && !!w.gun && P.roll <= 0;
  P.guard = state === 'play' && mouse.r && !w.gun && P.roll <= 0 && P.stun <= 0;
  P.aimK = lerp(P.aimK, P.aim ? 1 : 0, Math.min(1, dt * 12));
  // movement
  let mx = 0, mz = 0; const [fx, fz] = fwd(camYaw);
  if (state === 'play' && P.stun <= 0) { if (keys.KeyW || keys.ArrowUp) { mx += fx; mz += fz; } if (keys.KeyS || keys.ArrowDown) { mx -= fx; mz -= fz; } if (keys.KeyA) { mx += fz; mz -= fx; } if (keys.KeyD) { mx -= fz; mz += fx; } }
  const ml = Math.hypot(mx, mz); if (ml > 0) { mx /= ml; mz /= ml; P.moveYaw = Math.atan2(mx, mz); }
  const sprint = keys.ShiftLeft || keys.ShiftRight;
  let spd = P.aim ? 2.0 : P.guard ? 1.6 : sprint ? (P.stam > 1 && !P.winded ? 6.8 : 4.4) : 1.85;
  if (P.act === 'atk' || P.act === 'kick') spd *= .25;
  if (sprint && ml > 0 && !P.aim && !P.guard && !P.winded) P.stam -= dt * 9; else P.stam = Math.min(100, P.stam + dt * (P.guard ? 8 : sprint ? 10 : 22));
  if (P.stam <= 1) P.winded = true; else if (P.stam > 30) P.winded = false;
  P.stam = Math.max(0, P.stam);
  let vx = mx * spd, vz = mz * spd;
  if (P.roll > 0) { P.roll -= dt; const k = 7.5 * (P.roll / .5 + .3); vx = P.rollDir[0] * k; vz = P.rollDir[1] * k; }
  if (P.lunge) { P.lunge.t -= dt; const [lx, lz] = fwd(P.face); vx = lx * P.lunge.k; vz = lz * P.lunge.k; if (P.lunge.t <= 0) P.lunge = null; }
  if (P.roll > 0 || P.lunge) { P.vx = lerp(P.vx, vx, Math.min(1, dt * 12)); P.vz = lerp(P.vz, vz, Math.min(1, dt * 12)); }
  else if (!P.air && !P.vault) {
    // weight: build up speed, carry it, lean through turns, skid on hard reversals
    const want = ml > 0 ? spd : 0, hd = ml > 0 ? Math.atan2(mx, mz) : 0; let cs = Math.hypot(P.vx, P.vz), h = cs > .05 ? Math.atan2(P.vx, P.vz) : hd;
    const agile = P.aim || P.guard;
    if (ml > 0) {
      const d = angDiff(h, hd);
      if (cs < .7 || agile) h = hd;
      else if (Math.abs(d) > 2.3) { cs = Math.max(0, cs - 18 * dt); if (cs > 4 && !P.skidT) { P.skidT = .5; S.sfx('step', .9); } if (cs < .8) h = hd; }
      else { const tr = cs > 5 ? 4.2 : cs > 3 ? 7 : 11; h += clamp(d, -tr * dt, tr * dt); cs -= Math.abs(d) * cs * dt * .8; }
    }
    const acc = agile ? 16 : want > 5 ? 6.5 : want > 3.5 ? 8 : 9, dec = ml > 0 ? 7 : cs > 4.5 ? 11 : 14;
    cs = cs < want ? Math.min(want, cs + acc * dt) : Math.max(want, cs - dec * dt);
    P.vx = Math.sin(h) * cs; P.vz = Math.cos(h) * cs;
  }
  if (P.skidT) P.skidT = Math.max(0, P.skidT - dt) || 0;
  if (P.vault) { const V = P.vault; V.t += dt; const k = Math.min(1, V.t / V.T), e = k * k * (3 - 2 * k); P.x = lerp(V.x0, V.x1, e); P.z = lerp(V.z0, V.z1, e); const gy = groundY(P.x, P.z); P.y = lerp(V.y0, gy, e) + Math.sin(k * Math.PI) * (V.top - Math.min(V.y0, gy) + .25); P.vx = (V.x1 - V.x0) / V.T * .5; P.vz = (V.z1 - V.z0) / V.T * .5; P.mv = 0; if (k >= 1) { P.vault = null; P.y = topAt(P.x, P.z, P.y, .45); S.sfx('step', 1); } }
  else {
    if (P.air) { P.vx = lerp(P.jvx, P.vx, .25); P.vz = lerp(P.jvz, P.vz, .25); }
    P.x += P.vx * dt; P.z += P.vz * dt; collide(P, P.r, P.y);
    const gy = topAt(P.x, P.z, P.y, .45);
    if (P.air) { P.vy -= 20 * dt; P.y += P.vy * dt; if (P.y <= gy && P.vy <= 0) { const v = P.vy, hard = v < -11; P.y = gy; P.air = false; P.vy = 0; S.sfx('step', hard ? 1.6 : 1.1); P.landT = hard ? 1 : .7; if (hard) { shake(.15); playerHurt(Math.round((-v - 11) * 4), { fall: 1 }); } } }
    else if (gy < P.y - .35) { P.air = true; P.vy = 0; P.jvx = P.vx; P.jvz = P.vz; }
    else P.y = lerp(P.y, gy, Math.min(1, dt * 18));
  }
  const sp = Math.hypot(P.vx, P.vz); P.mv = P.roll > 0 ? 0 : (P.air || P.vault) ? 1 : Math.min(1.3, sp / 2.2); P.run = sp > 3.6 && P.roll <= 0 ? 1 : 0;
  if (P.roll <= 0 && !P.air && !P.vault) { if (gait(P, sp, dt) && !P.m3) S.sfx('step', P.run ? .95 : .6); }
  { const A = P.air || P.vault || P.roll > 0 ? 0 : Math.min(1, sp / 2.6) * (P.run ? .045 : .022); P.bobY = lerp(P.bobY || 0, (Math.abs(Math.cos(P.ph)) - .5) * A, Math.min(1, dt * 20)); }
  // face
  if (P.aim || P.guard || P.aimHold > 0) P.face += angDiff(P.face, camYaw) * Math.min(1, dt * 20);
  else if (ml > 0 && P.act !== 'atk' && P.act !== 'kick' && !P.lunge) P.face += angDiff(P.face, Math.atan2(mx, mz)) * Math.min(1, dt * 12);
  // act
  if (P.act === 'atk' || P.act === 'kick') { P.actT += dt / (P.atkLen || .3); if (P.actT >= 1) { P.act = 'idle'; P.actT = 0; } }
  else P.act = P.roll > 0 ? 'stag' : P.aim || P.aimHold > 0 ? 'aim' : P.guard ? 'guard' : P.stun > 0 ? 'stag' : P.hitFlash > .5 ? 'hurt' : 'idle';
  P.wep = w.paint;
  // regen
  if (P.lastHit > 6 && P.hp < 60) P.hp = Math.min(60, P.hp + dt * 4);
  // pickups
  for (let i = pickups.length - 1; i >= 0; i--) { const p = pickups[i]; p.s.position.y = groundY(p.x, p.z) + .55 + Math.sin(now * 3 + i) * .08; if (Math.hypot(p.x - P.x, p.z - P.z) < 1.3) { scene.remove(p.s); pickups.splice(i, 1); S.sfx('pick');
    if (p.type === 'heal') { P.hp = Math.min(100, P.hp + 35); toast('+35 salud'); } else if (p.type === 'pistol') { if (!P.weps.includes('pistol')) { giveWep('pistol', 15); toast('Pistola 9 mm de un policía doble', 1); } else { P.ammo.pistol += 15; toast('+15 balas 9 mm'); } } else if (p.type === 'ammo') { const id = P.weps.includes('pistol') && Math.random() < .5 ? 'pistol' : 'rev'; P.ammo[id] += p.amt || 6; toast(`+${p.amt || 6} balas ${id === 'rev' ? '.38' : '9 mm'}`); gainFx('+' + (p.amt || 6), '#ffd23a'); } if (p.type === 'heal') gainFx('+35', '#7dff9a'); burst(p.x, groundY(p.x, p.z) + .6, p.z, 10, p.type === 'heal' ? 0x80ff90 : 0xffd060, .8, .5, .6); updHud(); } }
  // story triggers
  if (step === 2 && Math.hypot(P.x - killa.x, P.z - killa.z) < 30 && !P._plazaHint) { P._plazaHint = 1; toast('Killa está junto al monolito.'); }
  if (step === 3 && inInterior(P.x, P.z) === facInt && Math.hypot(P.x - prof.x, P.z - prof.z) < 4 && !P._profAuto) { P._profAuto = 1; talkProf(); }
  if (step === 4 && Math.hypot(P.x - spots.mirador.x, P.z - spots.mirador.z) < 30) { step = 4.5; bossA = mkActor({ kind: 'boss', look: LOOKS.prefect, x: spots.mirador.x + 4, z: spots.mirador.z - 6, hp: 900, alien: true, hostile: false, rev: 0, persist: true, ai: 'boss', wep: 'orb', name: 'Prefecto' }); bossA.y = spots.mirador.y; bossA.onDie = bossDead; faceTo(bossA, P.x, P.z); mono2.userData.grow = .25; S.sfx('tremor'); shake(.8); setTimeout(startBoss, 400); }
}
function updCamera(dt) {
  const sens = .0023 * (P.aim ? .55 : 1);
  camYaw -= mouse.dx * sens; camPitch += mouse.dy * sens; mouse.dx = mouse.dy = 0;
  if (keys.ArrowLeft) camYaw += dt * 2.2; if (keys.ArrowRight) camYaw -= dt * 2.2;
  if (aimSnap) { aimSnap.t -= dt; camYaw += angDiff(camYaw, aimSnap.yaw) * Math.min(1, dt * 18); camPitch = lerp(camPitch, aimSnap.pitch, Math.min(1, dt * 18)); if (aimSnap.t <= 0) aimSnap = null; }
  camPitch = clamp(camPitch, -.55, .9);
  const I = inInterior(P.x, P.z);
  let dist = lerp(3.6, 2.0, P.aimK) * (I ? .82 : 1), shoulder = lerp(.6, .72, P.aimK), height = lerp(1.62, 1.6, P.aimK) + (P.bobY || 0);
  if (P.run) dist += .4;
  if (P.bike) { dist = lerp(4.4 + P.bike.v * .07, 3.3, P.aimK); height = lerp(1.95, 2.15, P.aimK); shoulder = lerp(.6, .5, P.aimK); if (!P.aim && P.bike.v > 1.5 && now - lastMouseT > .5) camYaw += angDiff(camYaw, P.bike.h) * Math.min(1, dt * 3.2); }
  if (P.downT > 0) { dist = 4.8; height = 1.15; shoulder = 0; camPitch = lerp(camPitch, .42, Math.min(1, dt * 2.5)); }
  const [fx, fz] = fwd(camYaw); const rx = -fz, rz = fx; // right vector
  // pivot
  const pv = new THREE.Vector3(P.x + rx * shoulder, P.y + height, P.z + rz * shoulder);
  // note: right = (-fz, fx)?? compute so shoulder is over right shoulder
  const cp = Math.cos(camPitch), dir = new THREE.Vector3(fx * cp, -Math.sin(camPitch), fz * cp);
  // collision
  const base = new THREE.Vector3(P.x, P.y + height, P.z); const toPv = pv.clone().sub(base); const lpv = toPv.length(); toPv.normalize();
  let pvD = lpv; for (let t = .1; t < lpv; t += .1) { const q = base.clone().addScaledVector(toPv, t); if (solidAt(q.x, q.y, q.z)) { pvD = Math.max(0, t - .25); break; } }
  pv.copy(base).addScaledVector(toPv, pvD);
  let dd = dist; for (let t = .2; t < dist; t += .07) { const q = pv.clone().addScaledVector(dir, -t); if (solidAt(q.x, q.y, q.z) || q.y < groundY(q.x, q.z) + .2) { dd = Math.max(.35, t - .3); break; } }
  camDistNow = dd < camDistNow ? dd : lerp(camDistNow, dd, Math.min(1, dt * 5)); // pull in at once (never a frame inside a wall), ease back out
  let tgt = pv.clone().addScaledVector(dir, -camDistNow); let look = pv.clone().addScaledVector(dir, 10);
  // dialogue camera
  if (state === 'dlg' && dlgCam) {
    const a = dlgCam.a; let fxp, fzp, cx2, cz2;
    if (a) { cx2 = (a.x + P.x) / 2; cz2 = (a.z + P.z) / 2; const vx = a.x - P.x, vz = a.z - P.z, l = Math.hypot(vx, vz) || 1; const nx = -vz / l, nz = vx / l; const side = ((camPos.x - cx2) * nx + (camPos.z - cz2) * nz) > 0 ? 1 : -1; tgt = new THREE.Vector3(cx2 + nx * side * 2.6 - vx / l * 1.4, P.y + 1.6, cz2 + nz * side * 2.6 - vz / l * 1.4); look = new THREE.Vector3(a.x * .65 + P.x * .35, a.y + 1.45, a.z * .65 + P.z * .35); }
    else if (dlgCam.far) { tgt = new THREE.Vector3(P.x - fx * 9, P.y + 4, P.z - fz * 9); look = new THREE.Vector3(dlgCam.x, spots.mirador.y + 4, dlgCam.z); }
    else { tgt = new THREE.Vector3(P.x - fx * 1.8 + rx * .4, P.y + 1.7, P.z - fz * 1.8 + rz * .4); look = new THREE.Vector3(dlgCam.x, P.y + 1, dlgCam.z); }
    // keep inside interior walls
    for (let k = 0; k < 10 && solidAt(tgt.x, tgt.y, tgt.z); k++) tgt.lerp(look, .15);
    camPos.lerp(tgt, Math.min(1, dt * 3)); camLook.lerp(look, Math.min(1, dt * 4));
  } else if (state === 'title') {
    const t = now * .04; tgt = new THREE.Vector3(plaza.cx + Math.cos(t) * 70, 22 + Math.sin(t * .7) * 6, plaza.cz + Math.sin(t) * 70); camPos.lerp(tgt, .05); camLook.set(plaza.cx, 6, plaza.cz - 10);
  } else { camPos.copy(tgt); camLook.copy(look); }
  if (shakeA > 0) { camPos.x += rnd(-1, 1) * shakeA * .12; camPos.y += rnd(-1, 1) * shakeA * .12; shakeA = Math.max(0, shakeA - dt * 2.2); }
  { const CI = I || inInterior(camPos.x, camPos.z); if (CI) { const cw = CT.warp(camPos.x, camPos.z); if (camPos.y > cw + CI.H - .25) camPos.y = cw + CI.H - .25; } }
  camera.position.copy(camPos); camera.lookAt(camLook); AIM_CP.copy(camera.position); camera.getWorldDirection(AIM_CD);
  if (window.__camOv) { const o = window.__camOv; camera.position.set(P.x + o[0], P.y + o[1], P.z + o[2]); camera.lookAt(P.x, P.y + o[3], P.z); } window.__SKY.position.set(camPos.x, Math.min(camPos.y, 60) * .6, camPos.z); if (window.__CLOUDS) window.__CLOUDS.rotation.y += dt * .004; if (!inInterior(P.x, P.z)) { WIND.pts.visible = true; updWind(dt, camPos.x, camPos.y, camPos.z); } else WIND.pts.visible = false;
  curFov = lerp(curFov, (P.aim ? 46 : P.bike ? 62 + Math.min(12, P.bike.v * .75) : P.run ? 68 : 62), Math.min(1, dt * 8)); camera.fov = curFov + fovKick; camera.updateProjectionMatrix();
}

/* ================= BICYCLES ================= */
// painted 2D bicycles (same billboard style as people); the rider is painted onto the bike's own card so they always line up
const bikes = [];
const BGEO = (() => { const s = 1.86 / CH, w = BW * s, g = new THREE.PlaneGeometry(w, 1.86); g.translate(0, .93 - 1.86 * (CH - 376) / CH, 0); return g; })();
const BLOBG = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
function makeBike(x, z, h, o = {}) {
  const cols = ['#9a1e1e', '#1c3a8a', '#262626', '#b8b4aa', '#1c6a6a', '#c46a14', '#5a2a6a'];
  const c = document.createElement('canvas'); c.width = BW; c.height = CH; const g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: .5, side: THREE.DoubleSide, roughness: .8, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .06 }); inkOutline(mat, BW, CH);
  const mesh = new THREE.Mesh(BGEO, mat); mesh.castShadow = true; scene.add(mesh);
  const blob = new THREE.Mesh(BLOBG, blobM); blob.renderOrder = 1; scene.add(blob);
  const B = { x, z, y: groundY(x, z), h, v: 0, steer: 0, lean: 0, roll: 0, crank: 0, vy: 0, air: false, own: !!o.own, fallen: false, ridden: false, keep: !!o.keep, t: Math.random() * 9,
    col: o.col ?? pick(cols), step: o.step ?? Math.random() < .4, basket: o.basket ?? Math.random() < .45, c, g, tex, mesh, blob, key: '', view: 's', mir: false };
  bikes.push(B);
  addInt({ actor: B, r: 1.8, get label() { return B.fallen ? 'Levantar la moto' : B.own ? 'Subir a tu moto' : 'Subir a la moto'; }, when: () => !P.bike && !B.ridden && P.alive, on: () => mountBike(B) });
  return B;
}
let MOTO = null; loadVehicles().then(V => { const v = V.motorbike; if (!v) return; const L = v.box.max.z - v.box.min.z; MOTO = { ...v, k: 2.05 / L }; }).catch(() => {});
function drawMoto3D(B, dt, tl) {
  if (!B.m3) { const g = MOTO.root.clone(true), w = new THREE.Group(), fl = new THREE.Group(); fl.rotation.y = Math.PI; fl.add(g); w.add(fl); // the model's nose points to -z: turn it to face the way it rides g.scale.setScalar(MOTO.k); g.position.set(-(MOTO.box.min.x + MOTO.box.max.x) / 2 * MOTO.k, -MOTO.box.min.y * MOTO.k, -(MOTO.box.min.z + MOTO.box.max.z) / 2 * MOTO.k);
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; if (/-body$/.test(o.material.name)) { o.material = o.material.clone(); o.material.color.set(B.col); } } }); stylize(g); B.m3 = w; B.mH = (MOTO.box.max.y - MOTO.box.min.y) * MOTO.k; scene.add(w); }
  const w = B.m3; B.mesh.visible = false; w.visible = tl < 160; B.blob.visible = w.visible && !B.fallen; if (!w.visible) return;
  w.rotation.order = 'YXZ';
  if (B.fallen) { w.position.set(B.x, B.y + .32, B.z); w.rotation.set(0, B.h, (B.lean > 0 ? 1 : -1) * 1.35); return; }
  w.position.set(B.x, B.y, B.z); w.rotation.set(0, B.h, -B.lean * .85);
  B.blob.position.set(B.x, B.y + .03, B.z); B.blob.rotation.set(0, B.h, 0); B.blob.scale.set(.6, 1, 2.1);
  const I = P.m3; if (B.ridden && I) {
    I.root.visible = true; play3(I, 'u_Driving_Loop', { fade: .2 }); I.mixer.update(dt); setProp(I, P.aim || P.aimHold > 0 ? (curW().gun ? curWid() : null) : null);
    I.root.position.set(0, 0, 0); I.root.rotation.set(0, 0, 0); I.root.updateMatrix();
    const seat = new THREE.Vector3(0, B.mH * .55 - .46, -.12).applyEuler(w.rotation); I.root.position.set(B.x + seat.x, B.y + seat.y, B.z + seat.z); I.root.rotation.set(w.rotation.x, w.rotation.y, w.rotation.z, 'YXZ');
    for (const m of I.mats) { const f = P.hitFlash > 0; m.emissive.setRGB(1, .3, .25); m.emissiveIntensity = f ? P.hitFlash * .9 : 0; }
  }
}
function drawBike(B, dt, camPos) {
  const tcx = camPos.x - B.x, tcz = camPos.z - B.z, tl = Math.hypot(tcx, tcz) || 1, ux = tcx / tl, uz = tcz / tl, [fx, fz] = fwd(B.h), d = fx * ux + fz * uz;
  if (MOTO && P3.ready) { drawMoto3D(B, dt, tl); return; }
  const m = B.mesh; m.visible = tl < 150; B.blob.visible = m.visible; if (!m.visible) return;
  if (B.fallen) {
    // lying on its side: flat on the ground, along its heading
    m.position.set(B.x, B.y + .05, B.z); m.rotation.order = 'YXZ'; m.rotation.set(-Math.PI / 2, B.h - Math.PI / 2, 0); m.scale.set(1, 1, 1);
    B.blob.visible = false; if (B.key !== 'fallen') { B.key = 'fallen'; paintBike(B.g, { view: 's', roll: B.roll, crank: B.crank, col: B.col, step: B.step, basket: B.basket, fallen: true }); B.tex.needsUpdate = true; } return;
  }
  const pv = B.view, hy = .1; const view = d > .5 + (pv === 'f' ? -hy : hy) ? 'f' : d < -.5 - (pv === 'b' ? -hy : hy) ? 'b' : 's'; B.view = view;
  const rx = uz, rz = -ux, sd = fx * rx + fz * rz; if (view !== 's' || Math.abs(sd) > .12) B.mir = sd < 0;
  m.rotation.order = 'XYZ'; m.position.set(B.x, B.y, B.z); m.rotation.set(0, Math.atan2(ux, uz), 0);
  const fore = view === 's' ? .62 + .38 * Math.min(1, Math.abs(sd) * 1.15) : 1; // foreshorten when seen at an angle
  m.scale.set((view === 's' && B.mir ? -1 : 1) * fore, 1, 1);
  if (view !== 's') m.rotateZ(B.lean * (view === 'f' ? 1 : -1)); else m.rotateZ(0);
  const tilt = Math.atan2(camPos.y - (B.y + 1), tl); m.rotateX(-clamp(tilt, 0, 1) * .38);
  B.blob.position.set(B.x, B.y + .03, B.z); B.blob.rotation.set(0, B.h, 0); B.blob.scale.set(.55, 1, 1.9);
  const q = v => Math.floor((((v % 6.2832) + 6.2832) % 6.2832) / 6.2832 * 12);
  const rider = B.ridden ? P : null, key = view + q(B.roll) + (rider ? 'r' + q(B.crank) + (rider.rev ? 1 : 0) + (rider.hitFlash > 0 ? 'h' : '') + (P.aim || P.aimHold > 0 ? 'A' + curW().paint : '') : '') + (view !== 's' ? Math.round(B.steer * 6) : '');
  if (key !== B.key) { B.key = key; paintBike(B.g, { view, roll: B.roll, crank: B.crank, steer: B.steer, col: B.col, step: B.step, basket: B.basket, rider: rider ? { L: LOOKS.player, st: { view, ph: 0, mv: 0, run: 0, act: 'ride', t: P.t, crank: B.crank, wep: null, rev: 0, aim: P.aim || P.aimHold > 0, aimW: curW().paint } } : null }); B.tex.needsUpdate = true; }
  const mt = m.material; if (rider && P.hitFlash > 0) { mt.emissive.setRGB(1, .3, .25); mt.emissiveIntensity = P.hitFlash * 2; } else { mt.emissive.setRGB(1, 1, 1); mt.emissiveIntensity = .06; }
}
function removeBike(B) { if (B.m3) scene.remove(B.m3); scene.remove(B.mesh); scene.remove(B.blob); bikes.splice(bikes.indexOf(B), 1); const i = ints.findIndex(it => it.actor === B); if (i >= 0) ints.splice(i, 1); }
function mountBike(B) {
  if (B.fallen) { B.fallen = false; B.lean = 0; B.key = ''; S.sfx('click'); return; }
  P.bike = B; B.ridden = true; B.v = 0; S.sfx('click'); B.lean = 0; P.x = B.x; P.z = B.z; P.face = B.h; P.act = 'ride'; P.aim = P.guard = false; P.roll = 0; P.key = '';
  S.sfx('step', .8); if (!P._bikeHint) { P._bikeHint = 1; toast('W acelerar · S frenar · A/D girar · Shift a fondo · Espacio freno fuerte · E bajarte', 1); }
}
function dismountBike(crash) {
  const B = P.bike; if (!B) return; const [fx, fz] = fwd(B.h);
  P.bike = null; B.ridden = false; P.act = 'idle'; P.key = ''; S.engine(false); B.thr = 0; P.bikeOffT = now;
  if (crash || B.v > 4.5) { B.fallen = true; B.lean = (Math.random() < .5 ? -1 : 1) * 1.42; P.x += fx * 1.1; P.z += fz * 1.1; P.vx = fx * Math.min(5, B.v); P.vz = fz * Math.min(5, B.v); P.stun = .7; P.act = 'hurt'; shake(.35); S.sfx('hurt'); if (B.v > 6) playerHurt(Math.round((B.v - 6) * 6 + 4), { fall: 1 }); B.v = 0; }
  else { B.v = 0; B.lean = 0; P.x = B.x + fz * .75; P.z = B.z - fx * .75; P.vx = P.vz = 0; }
  collide(P, P.r);
}
function rideBike(dt) {
  const B = P.bike, play = state === 'play' && P.alive;
  const kW = play && (keys.KeyW || keys.ArrowUp), kS = play && (keys.KeyS || keys.ArrowDown), kA = play && keys.KeyA, kD = play && keys.KeyD, sprint = play && (keys.ShiftLeft || keys.ShiftRight) && P.stam > 1 && kW;
  const [fx, fz] = fwd(B.h);
  // steering: the faster you go, the less you can turn the bars (counter-steer is implicit in the lean model)
  const av = Math.abs(B.v), maxSt = lerp(.62, .075, clamp(av / 24, 0, 1)), tgt = (kA ? 1 : 0) - (kD ? 1 : 0), rate = tgt ? 3.6 : 6.5;
  B.steer += clamp(tgt * maxSt - B.steer, -dt * rate, dt * rate);
  // longitudinal: 125cc single, 5 gears; torque falls off toward top speed, slope, rolling + air drag, engine braking, brakes
  const th = CT.gy(B.x, B.z), th2 = CT.gy(B.x + fx * 2, B.z + fz * 2), slope = clamp((th2 - th) / 2, -.5, .5);
  const rough = CT.hgt(B.x, B.z) > .3 || CT.hgt(B.x, B.z) < -.3 ? .9 : (CT.zoneOf(B.x, B.z) === 2 ? .22 : .1);
  const kB = play && keys.Space, vmax = sprint ? 25 : 18.5, thr = kW && !B.air && B.v >= -.05 ? 1 : 0;
  let a = thr * 7.4 * Math.max(0, 1 - Math.pow(Math.max(0, B.v) / vmax, 2.2));
  a -= 9.8 * slope / Math.sqrt(1 + slope * slope); if (Math.abs(B.v) > .05) a -= Math.sign(B.v) * (rough + .0024 * B.v * B.v + (thr ? 0 : .9));
  if (kS || kB) { if (B.v > .15) a -= kB ? 13 : 9; else if (kS && !kW) a -= 1.6; } if (kW && B.v < 0) a += 6;
  B.thr = lerp(B.thr || 0, thr, Math.min(1, dt * 8));
  B.v = clamp(B.v + a * dt, -1.6, 26); if (Math.abs(B.v) < .04 && !kW && !kS && Math.abs(slope) < .02) B.v = 0;
  P.stam = Math.min(100, P.stam + dt * 16);
  { const gear = Math.min(4, Math.floor(Math.max(0, B.v) / 5.6)), rpm = clamp(.18 + (Math.max(0, B.v) - gear * 5.6) / 5.6 * .8 + B.thr * .12 + (gear === 4 ? (B.v - 22.4) / 8 : 0), .15, 1.25); S.engine(play, rpm, B.thr); }
  // yaw from the bicycle model (wheelbase 1.04); at a standstill you can shuffle it around a little
  B.h += B.v * Math.tan(B.steer) / 1.34 * dt; if (Math.abs(B.v) < .8 && tgt) B.h += tgt * dt * 1.7 * (B.v < 0 ? -1 : 1);
  // lean into the turn (balance: tan(lean) = v^2 * curvature / g); a little wobble when slow
  const lt = Math.atan(B.v * B.v * Math.tan(B.steer) / 1.34 / 9.8), wob = B.v > .3 && B.v < 2.2 ? Math.sin(B.t * 3.1) * .05 * (1 - B.v / 2.2) : 0;
  B.lean = lerp(B.lean, clamp(-lt, -.72, .72) + wob * .5, Math.min(1, dt * 6)); B.t += dt;
  // move + collide (front probe for head-on hits)
  const ox = B.x, oz = B.z; P.x = B.x + fx * B.v * dt; P.z = B.z + fz * B.v * dt;
  const fy = P.y; collide(P, .42, fy);
  const fpX = P.x + fx * .72, fpZ = P.z + fz * .72, headOn = solidAt(fpX, fy + .45, fpZ) && !(groundY(fpX, fpZ) <= fy + .3 && !solidAt(fpX, fy + .9, fpZ));
  const moved = ((P.x - ox) * fx + (P.z - oz) * fz) / Math.max(dt, 1e-4);
  if (headOn || moved < B.v - 1.2) { const impact = B.v - Math.max(0, moved); if (headOn && B.v > 7) { const v = B.v; B.x = ox; B.z = oz; P.x = ox; P.z = oz; launchPlayer(fx, fz, v * .35, 3 + v * .25, Math.round((v - 6) * 5 + 8)); P.vx = -fx * 1.5; P.vz = -fz * 1.5; return; } if (headOn) { P.x = ox - fx * .05; P.z = oz - fz * .05; B.v = 0; } else B.v = Math.max(0, Math.min(B.v, moved + .3)); if (impact > 2.2) { shake(.12); S.sfx('step', 1.2); } }
  B.x = P.x; B.z = P.z;
  // vertical: curbs, small hops
  const gy = topAt(B.x, B.z, P.y, .45);
  if (B.air) { B.vy -= 20 * dt; P.y += B.vy * dt; if (P.y <= gy) { P.y = gy; B.air = false; if (B.vy < -3) { shake(.08); S.sfx('step', 1); } B.vy = 0; } }
  else if (gy < P.y - .35) { B.air = true; B.vy = 0; }
  else { if (gy > P.y + .08 && B.v > 3) shake(.04); P.y = lerp(P.y, gy, Math.min(1, dt * 22)); }
  B.y = P.y;
  // people in the way stumble aside
  if (B.v > 2.5) for (const o of actors) { if (o === P || !o.alive || o.dead) continue; const d = Math.hypot(o.x - (B.x + fx * .5), o.z - (B.z + fz * .5)); if (d < .8 && B.v > 7.5 && o.kind !== 'boss') { const v = B.v; damage(o, 12 + v * 2, { dir: [fx, fz] }); if (o.alive && o.kind !== 'dog') knockDown(o, rnd(2.4, 3.4), fx, fz, v * .5, 2 + v * .12); B.v *= .6; shake(.2); S.sfx('hurt', .8); continue; } if (d < .75) { o.stag = .6; o.flee = 4; o.fx = B.x; o.fz = B.z; if (!o.sayT && !o.alien && Math.random() < .5) { const [hx, hz] = fwd(o.face), theirFault = o.mv > .2 && (hx * (B.x - o.x) + hz * (B.z - o.z)) > 0; bubble(o, theirFault ? pick(['¡Ay, perdón, joven!', 'Disculpa, no te vi…', '¡Uy, perdón!']) : pick(['¡Oye, cuidado!', '¡Despacio, pe!']), 1.6); } B.v *= .45; shake(.08); } }
  // wheels and cranks
  B.roll += B.v * dt / .3;
  P.face = B.h; P.act = 'ride'; P.mv = 0; P.run = 0; P.vx = fx * B.v; P.vz = fz * B.v;
}
function jumpBike() { const B = P.bike; if (B && !B.air) { B.air = true; B.vy = 3.4 + Math.min(1, B.v / 8); S.sfx('step', .7); } }
// shopkeepers: someone behind the counter of every open shop near you
let shopT = 0; const keepers = new Map();
function updShops(dt) {
  shopT -= dt; if (shopT > 0) return; shopT = .8;
  for (const [sh, a] of keepers) if (!a.alive || Math.hypot(sh.x - P.x, sh.z - P.z) > 70) { if (a.alive) removeActor(a); keepers.delete(sh); }
  if (keepers.size >= 8) return;
  for (const sh of CT.SHOPS) { if (keepers.has(sh) || Math.abs(sh.x - P.x) > 45 || Math.abs(sh.z - P.z) > 45 || Math.hypot(sh.x - P.x, sh.z - P.z) > 45) continue;
    const x = sh.ox + sh.nx * sh.D * .72, z = sh.oz + sh.nz * sh.D * .72;
    const a = mkActor({ kind: 'npc', look: civLook(), x, z, y: groundY(x, z), face: Math.atan2(-sh.nx, -sh.nz), hp: 60, vendor: true, shop: true }); a.persist = true; a.npc = true; keepers.set(sh, a); if (keepers.size >= 8) break; }
}
let bikeSpawnT = 0;
function updBikes(dt) {
  for (const B of bikes) {
    if (!B.ridden && !B.fallen) B.lean = lerp(B.lean, 0, Math.min(1, dt * 4));
    if (!B.ridden) B.y = lerp(B.y, groundY(B.x, B.z), Math.min(1, dt * 10));
    drawBike(B, dt, camPos);
  }
  updShops(dt);
  // keep a couple of free bikes within a sensible radius: leaned on lamp posts out of view, despawn far strays
  while (PARKED_MOTOS.length) { const c = PARKED_MOTOS.pop(); makeBike(c.x, c.z, c.r + (c.flip || 0) * Math.PI, { keep: true }); }
  bikeSpawnT -= dt; if (bikeSpawnT > 0 || state !== 'play') return; bikeSpawnT = 2.5;
  for (const B of [...bikes]) if (!B.own && !B.keep && !B.ridden && Math.hypot(B.x - P.x, B.z - P.z) > 260) removeBike(B);
  const free = bikes.filter(B => !B.ridden && Math.hypot(B.x - P.x, B.z - P.z) < 110).length; if (free >= (P.bike ? 1 : 2) || bikes.length > 26) return;
  const [cfx, cfz] = fwd(camYaw), cand = CT.lamps.filter(l => (l.type === 0 || l.type === 1) && Math.abs(l.x - P.x) + Math.abs(l.z - P.z) < 120);
  for (let k = 0; k < 12; k++) { const l = pick(cand); if (!l) return; const dx = l.x - P.x, dz = l.z - P.z, d = Math.hypot(dx, dz); if (d < 30 || d > 95 || (dx * cfx + dz * cfz) / d > .25) continue;
    let bestX = 1e9, bestZ = 1e9; for (const L of CT.XL) bestX = Math.min(bestX, Math.abs(L.c - l.x)); for (const L of CT.ZL) bestZ = Math.min(bestZ, Math.abs(L.c - l.z)); const vert = bestX < bestZ;
    const h = vert ? (Math.random() < .5 ? 0 : Math.PI) : (Math.random() < .5 ? Math.PI / 2 : -Math.PI / 2), x = l.x + (vert ? 0 : .7), z = l.z + (vert ? .7 : 0);
    if (solidAt(x, groundY(x, z) + .5, z) || CT.hgt(x, z) > .3 || CT.inRiver(x, z) || CT.inLagoon(x, z) || bikes.some(b => Math.hypot(b.x - x, b.z - z) < 4)) continue;
    makeBike(x, z, h); return; }
}
function initBikes() {
  const cd = spots.casaDoor; START = (() => { // a free spot on the street 45-55 m from the front door, facing it
    for (let k = 0; k < 400; k++) { const ang = (k * 2.399) % (Math.PI * 2), d = 45 + (k % 11); const x = cd.x + Math.sin(ang) * d, z = cd.z - 1 + Math.cos(ang) * d;
      if (CT.blockAt(x, z) || blockedAt(x, z) || CT.inRiver(x, z) || Math.abs(CT.hgt(x, z)) > .4) continue; let clear = true; for (const [ox, oz] of [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]]) if (blockedAt(x + ox, z + oz)) clear = false; if (!clear) continue;
      return { x, z, yaw: Math.atan2(cd.x - x, cd.z - 1 - z) }; }
    return { x: cd.x + 2, z: cd.z - 4, yaw: Math.PI }; })();
  makeBike(START.x + Math.cos(START.yaw) * 1.6, START.z - Math.sin(START.yaw) * 1.6, START.yaw, { own: true, col: '#1c6a6a', step: false, basket: false });
  // a few around town from the start
  const ls = CT.lamps.filter(l => (l.type === 0) && Math.hypot(l.x - 1000, l.z - 1000) < 420); for (let k = 0; k < 10; k++) { const l = ls[(k * 37 + 11) % ls.length]; if (!l || solidAt(l.x + .7, groundY(l.x + .7, l.z) + .5, l.z)) continue; makeBike(l.x + .7, l.z, Math.random() * 6.28); }
}
initBikes();
/* ================= LIGHT POOL ================= */
const lightCands = []; let shadowTick = 0;
function updLights(dt) {
  lightCands.length = 0; const px = P.x, pz = P.z;
  const L = CT.lamps; for (let i = 0; i < L.length; i++) { const l = L[i], d = Math.abs(l.x - px) + Math.abs(l.z - pz); if (d < 70) lightCands.push({ ref: l, x: l.x, y: l.hy - .3, z: l.z, c: l.c, i: LAMPK * (l.type === 1 ? 55 : l.type === 3 ? 90 : l.small ? 14 : 30), d, dist: l.type === 3 ? 34 : 22 }); }
  for (const l of extraFlood) { const d = Math.abs(l.x - px) + Math.abs(l.z - pz) - 40; if (d < 120) lightCands.push({ ...l, d }); }
  for (const l of extraLights) { const d = Math.abs(l.x - px) + Math.abs(l.z - pz) - 10; if (d < 60) lightCands.push({ ...l, y: Math.min(l.y, 2.3), i: l.i * 1.4, d, dist: 11 }); }
  for (const f of fireFX) { const d = Math.abs(f.f.x - px) + Math.abs(f.f.z - pz) - 30; lightCands.push({ x: f.f.x, y: 1.6, z: f.f.z, c: 0xff8a30, i: (70 + Math.sin(now * 23 + f.f.x) * 15 + Math.sin(now * 7) * 10), d, dist: 26 }); }
  for (const m of monoLights) { const d = Math.abs(m.x - px) + Math.abs(m.z - pz) - 60; if (m.i > 0) lightCands.push({ ...m, i: m.i * (1 + Math.sin(now * 2) * .2), d, dist: 30 }); }
  for (let i = tempLights.length - 1; i >= 0; i--) { const t = tempLights[i]; lightCands.push({ ...t, d: -100, dist: 14 }); t.t -= dt; if (t.t <= 0) tempLights.splice(i, 1); }
  lightCands.sort((a, b) => a.d - b.d);
  const top = lightCands.slice(0, NPL), keyOf = c => c.ref || (c.x.toFixed(1) + ',' + c.z.toFixed(1));
  const want = new Map(); for (const c of top) want.set(keyOf(c), c);
  for (const l of PL) { const st = l.userData; const c = st.key ? want.get(st.key) : null; if (c) { st.c = c; want.delete(st.key); } else st.c = null; }
  for (const [k, c] of want) { let best = null; for (const l of PL) { const st = l.userData; if (!st.c && (st.cur || 0) < .02 && (!best || (st.cur || 0) < (best.userData.cur || 0))) best = l; } if (!best && c.d === -100) best = PL.reduce((a, b) => ((a.userData.c ? 1e9 : a.userData.cur) <= (b.userData.c ? 1e9 : b.userData.cur) ? a : b)); if (best) { const st = best.userData; st.key = k; st.c = c; st.cur = c.d === -100 ? c.i : 0; best.color.set(c.c); best.distance = c.dist; best.position.set(c.x, c.y, c.z); } }
  for (const l of PL) { const st = l.userData, c = st.c; let target = 0; if (c) { l.position.set(c.x, c.y + (c.wy ??= CT.warp(c.x, c.z)), c.z); l.distance = c.dist; target = c.i * clamp(1 - (c.d - 50) / 20, 0, 1); } const rate = c && c.d === -100 ? 60 : 5; st.cur = lerp(st.cur || 0, target, Math.min(1, dt * rate)); if (!c && st.cur < .02) { st.cur = 0; st.key = null; } l.intensity = st.cur; }
  // flashlight
  const [fx, fz] = fwd(P.face); flash.intensity = flashOn ? 60 : 0; flash.position.set(P.x + fx * .3, P.y + 1.4, P.z + fz * .3); flash.target.position.set(P.x + Math.sin(camYaw) * 10, P.y + 1 - camPitch * 6, P.z + Math.cos(camYaw) * 10);
  // moon shadow follows player
  { const sn = 110 / 2048, qx = Math.round(P.x / sn) * sn, qz = Math.round(P.z / sn) * sn; moonL.position.set(qx + MOONDIR.x * 200, MOONDIR.y * 200, qz + MOONDIR.z * 200); moonL.target.position.set(qx, 0, qz); }
  PROPS.update(dt, camPos.x, camPos.z);
}

/* ================= HUD ================= */
const mini = $('mini'), mg = mini.getContext('2d');
function updHud() {
  $('hpb').style.width = P.hp + '%'; $('stb').style.width = P.stam + '%'; $('hpw').classList.toggle('low', P.hp < 30);
  const id = curWid(), w = WEP[id]; $('wepn').textContent = w.name;
  if (P.bike && !(P.aim || P.aimHold > 0)) { $('wepn').textContent = 'Moto'; $('ammo').innerHTML = `<b>${Math.round(Math.abs(P.bike.v) * 3.6)}</b><span>km/h</span>`; }
  else $('ammo').innerHTML = w.gun ? `<b>${P.mag[id]}</b><span>/ ${P.ammo[id]}</span>` : '<span>' + (w.melee ? 'cuerpo a cuerpo' : '') + '</span>';
  $('reload').style.display = P.reloadT > 0 ? 'block' : 'none';
  $('obsk').classList.toggle('cd', P.obsCd > 0); $('obsk').style.setProperty('--p', P.obsCd > 0 ? (1 - P.obsCd / (P.illa ? 6 : 9)) : 1);
  $('wslots').innerHTML = P.weps.map((k, i) => `<i class="${i === P.wi ? 'on' : ''}">${i + 1}</i>`).join('');
}
function updCross() {
  const w = curW(), cr = $('cross'); const show = state === 'play' && (w.gun ? true : false);
  cr.style.display = show ? 'block' : 'none'; if (!show) return;
  const s = (P.aim ? 6 : 16) + P.bloom * 22 + (P.mv > .5 ? 6 : 0); cr.style.setProperty('--s', s + 'px'); cr.classList.toggle('aim', P.aim);
  // target highlight
  let onEnemy = false; if (P.aim) { ray.setFromCamera(new THREE.Vector2(0, 0), camera); const o = ray.ray.origin, d = ray.ray.direction; for (const a of actors) { if (!a.alive || a === P || a.npc) continue; const v = new THREE.Vector3(a.x - o.x, a.y + 1 - o.y, a.z - o.z); const t = v.dot(d); if (t < 0) continue; const perp = v.sub(d.clone().multiplyScalar(t)); if (Math.hypot(perp.x, perp.z) < .4 && Math.abs(perp.y) < .9) { onEnemy = a.hostile || (a.alien && a.revealed) ? 'h' : 'c'; break; } } }
  cr.dataset.t = onEnemy || '';
}
function drawMini() {
  const W = mini.width, H = mini.height, g = mg, k = 1024 / 2000, zoom = inInterior(P.x, P.z) ? 9 : 2.4;
  g.save(); g.clearRect(0, 0, W, H); g.beginPath(); g.arc(W / 2, H / 2, W / 2 - 2, 0, 7); g.clip(); g.fillStyle = '#0d1016'; g.fillRect(0, 0, W, H);
  g.translate(W / 2, H / 2); g.rotate(camYaw + Math.PI); g.scale(zoom, zoom); g.translate(-P.x * k, -P.z * k); g.globalAlpha = .9; g.drawImage(MAPC, 0, 0); g.globalAlpha = 1;
  const dot = (x, z, c, r = 3) => { g.fillStyle = c; g.beginPath(); g.arc(x * k, z * k, r / zoom, 0, 7); g.fill(); };
  for (const a of actors) { if (a === P || !a.alive) continue; if (a.hostile && (a.revealed || a.kind === 'boss')) dot(a.x, a.z, '#ff4a4a', 3.4); else if (a.npc && [killa, abuela, prof, mom].includes(a)) dot(a.x, a.z, '#8fd3a0', 3.4); }
  dot(spots.mono1.x, spots.mono1.z, '#46f0d2', 4); if (step >= 4) dot(spots.mono2.x, spots.mono2.z, '#46f0d2', 4);
  for (const p of pickups) dot(p.x, p.z, '#ffd080', 2.4);
  g.restore();
  // objective edge marker
  if (objTarget) { const dx = objTarget.x - P.x, dz = objTarget.z - P.z, ang = Math.atan2(dx, dz) - camYaw, d = Math.hypot(dx, dz) * k * zoom; const r = Math.min(d, W / 2 - 10); const sx = W / 2 - Math.sin(ang) * r, sy = H / 2 - Math.cos(ang) * r; g.fillStyle = '#d39b34'; g.beginPath(); g.arc(sx, sy, 6, 0, 7); g.fill(); g.strokeStyle = '#000'; g.lineWidth = 2; g.stroke(); }
  // player arrow
  g.save(); g.translate(W / 2, H / 2); g.rotate(-(P.face - camYaw)); g.fillStyle = '#ece4d2'; g.beginPath(); g.moveTo(0, -8); g.lineTo(6, 6); g.lineTo(0, 3); g.lineTo(-6, 6); g.closePath(); g.fill(); g.restore();
  g.strokeStyle = '#ffffff40'; g.lineWidth = 2; g.beginPath(); g.arc(W / 2, H / 2, W / 2 - 2, 0, 7); g.stroke();
  g.fillStyle = '#ece4d2'; g.font = 'bold 13px "Barlow Condensed"'; g.textAlign = 'center'; g.fillText('N', W / 2 - Math.sin(-camYaw + Math.PI) * (W / 2 - 12), H / 2 - Math.cos(-camYaw + Math.PI) * (H / 2 - 12) + 4);
}
const MV = { z: 1, x: 1000, y: 1000, drag: null };
function mapFit() { const c = $('mapc'), dpr = Math.min(2, devicePixelRatio || 1), w = Math.round(innerWidth * .92), h = Math.round(innerHeight * .84); if (c.width !== w * dpr || c.height !== h * dpr) { c.width = w * dpr; c.height = h * dpr; c.style.width = w + 'px'; c.style.height = h + 'px'; } return dpr; }
function drawBigMap() {
  const dpr = mapFit(), c = $('mapc'), g = c.getContext('2d'), W = c.width, H = c.height, base = Math.min(W, H) / 2000, k = base * MV.z;
  MV.x = clamp(MV.x, 0, 2000); MV.y = clamp(MV.y, 0, 2000);
  const X_ = x => (x - MV.x) * k + W / 2, Y_ = z => (z - MV.y) * k + H / 2;
  g.fillStyle = '#14171c'; g.fillRect(0, 0, W, H); g.imageSmoothingEnabled = MV.z < 3; g.drawImage(MAPC, X_(0), Y_(0), 2000 * k, 2000 * k);
  const fs = n => `${n * dpr}px "Barlow Condensed",sans-serif`;
  const dot = (x, z, col, r, lab) => { r *= dpr; g.fillStyle = col; g.beginPath(); g.arc(X_(x), Y_(z), r, 0, 7); g.fill(); if (lab) { g.font = '600 ' + fs(14); g.fillStyle = col; g.textAlign = 'left'; g.fillText(lab, X_(x) + r + 4 * dpr, Y_(z) + 4 * dpr); } };
  if (MV.z > 2.5) { g.font = '600 ' + fs(11); g.textAlign = 'center'; for (const b of CT.bodegas) { g.fillStyle = '#e8b04a'; g.fillRect(X_(b.x) - 2 * dpr, Y_(b.z) - 2 * dpr, 4 * dpr, 4 * dpr); if (MV.z > 5) { g.fillStyle = '#e8c98a'; g.fillText(BODEGAS[b.k % BODEGAS.length], X_(b.x), Y_(b.z) - 6 * dpr); } } }
  for (const bk of bikes) { if (bk.ridden) continue; g.fillStyle = '#7fd0ff'; g.fillRect(X_(bk.x) - 2.5 * dpr, Y_(bk.z) - 2.5 * dpr, 5 * dpr, 5 * dpr); }
  g.textAlign = 'center'; for (const [t, x, z, small] of MAPLABELS) { if (small && MV.z < 1.6) continue; g.font = 'bold ' + fs(small ? 13 : 16); g.fillStyle = '#000a'; g.fillText(t, X_(x) + dpr, Y_(z) + dpr); g.fillStyle = small ? '#e0d2b4' : '#d8cfbb'; g.fillText(t, X_(x), Y_(z)); }
  dot(spots.mono1.x, spots.mono1.z, '#46f0d2', 6, 'Monolito I'); if (step >= 4) dot(spots.mono2.x, spots.mono2.z, '#46f0d2', 6, 'Monolito II');
  if (objTarget) dot(objTarget.x, objTarget.z, '#d39b34', 7, 'Objetivo');
  g.save(); g.translate(X_(P.x), Y_(P.z)); g.scale(dpr, dpr); g.rotate(-(P.bike ? P.bike.h : P.face) + Math.PI); g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, -10); g.lineTo(7, 8); g.lineTo(-7, 8); g.closePath(); g.fill(); g.stroke(); g.restore();
  g.fillStyle = '#000a'; g.fillRect(0, H - 30 * dpr, W, 30 * dpr); g.fillStyle = '#d8cfbb'; g.font = fs(14); g.textAlign = 'left'; g.fillText('Rueda / + − : zoom   ·   arrastrar: mover   ·   C: centrar en ti   ·   M o Esc: cerrar   ·   ' + MV.z.toFixed(1) + '×', 12 * dpr, H - 10 * dpr);
  // scale bar
  const m = MV.z > 4 ? 50 : MV.z > 1.6 ? 100 : 250; g.fillStyle = '#d8cfbb'; g.fillRect(W - 20 * dpr - m * k, H - 18 * dpr, m * k, 3 * dpr); g.textAlign = 'right'; g.fillText(m + ' m', W - 20 * dpr, H - 22 * dpr);
}
function mapZoom(f, sx, sy) { const c = $('mapc'), r = c.getBoundingClientRect(), dpr = c.width / r.width, W = c.width, H = c.height, k = Math.min(W, H) / 2000 * MV.z; const px = sx == null ? W / 2 : (sx - r.left) * dpr, py = sy == null ? H / 2 : (sy - r.top) * dpr; const wx = (px - W / 2) / k + MV.x, wz = (py - H / 2) / k + MV.y; MV.z = clamp(MV.z * f, 1, 10); const k2 = Math.min(W, H) / 2000 * MV.z; MV.x = wx - (px - W / 2) / k2; MV.y = wz - (py - H / 2) / k2; drawBigMap(); }
$('mapc').addEventListener('wheel', e => { e.preventDefault(); mapZoom(e.deltaY < 0 ? 1.25 : 1 / 1.25, e.clientX, e.clientY); }, { passive: false });
$('mapc').addEventListener('pointerdown', e => { MV.drag = { x: e.clientX, y: e.clientY, mx: MV.x, my: MV.y }; $('mapc').setPointerCapture(e.pointerId); });
$('mapc').addEventListener('pointermove', e => { if (!MV.drag) return; const c = $('mapc'), r = c.getBoundingClientRect(), k = Math.min(c.width, c.height) / 2000 * MV.z * (r.width / c.width); MV.x = MV.drag.mx - (e.clientX - MV.drag.x) / k; MV.y = MV.drag.my - (e.clientY - MV.drag.y) / k; drawBigMap(); });
$('mapc').addEventListener('pointerup', () => { MV.drag = null; });
// world-space markers (objective, bubbles, prompts)
const _p = new THREE.Vector3();
function project(x, y, z) { _p.set(x, y, z).project(camera); return { x: (_p.x * .5 + .5) * innerWidth, y: (-_p.y * .5 + .5) * innerHeight, vis: _p.z < 1 && _p.z > -1 }; }
function updMarkers() {
  const om = $('objm');
  if (objTarget && state === 'play') { const y = groundY(objTarget.x, objTarget.z) + 2.4; const p = project(objTarget.x, y, objTarget.z); const d = Math.hypot(objTarget.x - P.x, objTarget.z - P.z); let x = p.x, yy = p.y; if (!p.vis) { x = innerWidth - x; yy = innerHeight - 40; } x = clamp(x, 40, innerWidth - 40); yy = clamp(yy, 60, innerHeight - 120); om.style.transform = `translate(${x}px,${yy}px)`; om.querySelector('span').textContent = d < 10 ? '' : Math.round(d) + ' m'; om.style.display = d < 4 ? 'none' : 'block'; om.style.opacity = P.aim || P.aimHold > 0 ? .25 : 1; }
  else om.style.display = 'none';
  for (const a of actors) { if (!a.bubble || a.bubble.style.display === 'none') continue; const d = Math.hypot(a.x - P.x, a.z - P.z); const p = project(a.x, a.y + 2.15, a.z); if (!p.vis || d > 25) { a.bubble.style.opacity = 0; continue; } a.bubble.style.opacity = clamp(1.4 - d / 18, 0, 1); a.bubble.style.transform = `translate(${p.x}px,${p.y}px) translate(-50%,-100%)`; }
  if (bossA && bossA.alive && step === 5) $('bossb').style.width = (bossA.hp / bossA.maxhp * 100) + '%';
  // telegraph sprites
  for (const a of actors) if (a.tele && a.tele.visible) { a.tele.position.set(a.x, a.y + 2.25, a.z); a.tele.userData.t += .016; a.tele.scale.setScalar(.38 + Math.sin(a.tele.userData.t * 30) * .05); }
}

/* ================= MAIN LOOP ================= */
let lowN = 0, hiN = 0; let last = performance.now(), frame = 0, perfAcc = 0, perfN = 0, curPR = PR0;
function loop() {
  requestAnimationFrame(loop);
  const t = performance.now(); let rdt = Math.min(.05, (t - last) / 1000); last = t; now += rdt;
  if (slowT > 0) { slowT -= rdt; if (slowT <= 0) timeScale = 1; }
  let dt = rdt * timeScale; if (hitStop > 0) { hitStop -= rdt; dt *= .05; }
  const playing = state === 'play' || state === 'dlg';
  if (state === 'play') stats.time += rdt;
  if (playing) {
    if (state === 'play') updPlayer(dt); else { P.mv = 0; P.act = 'idle'; P.vx = P.vz = 0; }
    tokens = actors.filter(a => a.token && a.alive).length;
    for (let i = actors.length - 1; i >= 0; i--) { const a = actors[i]; if (a.flashT > 0) a.flashT -= rdt; if (a === P) continue; if (a.gone) { removeActor(a); continue; } if (state === 'dlg' && a.hostile) { a.t += dt; continue; } updAI(a, dt); }
    separateActors(dt); population(dt); updCars(dt); updOrbs(dt); updBolts(dt);
    if (state === 'play') findInt(); else $('prompt').classList.add('hide');
    updHold(rdt); updCombatFx(rdt);
  }
  const _t1 = performance.now();
  updCamera(rdt);
  paintBudget = 6; for (const a of actors) { if (a.mesh.parent) drawActor(a, dt, camPos, false); }
  // monoliths
  mono1.userData.m.material.emissiveIntensity = 1 + Math.sin(now * 1.7) * .35 + Math.sin(now * 13) * .05; glyphT.offset.y = (now * .02) % 1;
  if (mono2.userData.grow > 0) { const g = mono2.userData.grow, target = spots.mirador.y - 7.4 + Math.min(1, g) * 7.4; mono2.position.y = lerp(mono2.position.y, target, rdt * .6); if (g < 1 && step >= 4.5) mono2.userData.grow = Math.min(.9, g + rdt * .02); monoLights[1].i = 40 * Math.min(1, g * 2); mono2.userData.m.material.emissiveIntensity = mono1.userData.m.material.emissiveIntensity; if (step === 5 && Math.random() < rdt * 3) burst(mono2.position.x + rnd(-1, 1), spots.mirador.y + .2, mono2.position.z + rnd(-1, 1), 3, 0x8a7a6a, 2, .8); }
  const hum = S.getHum(), ac = S.actx(); if (hum && ac) { const d = Math.min(Math.hypot(P.x - spots.mono1.x, P.z - spots.mono1.z), step >= 4 ? Math.hypot(P.x - spots.mono2.x, P.z - spots.mono2.z) : 1e9); hum.gain.setTargetAtTime(clamp(.22 - d / 200, 0, .22), ac.currentTime, .3); }
  // fires
  for (const F of fireFX) { const d = Math.hypot(F.f.x - P.x, F.f.z - P.z); if (d > 160) continue; F.fl.forEach((s, i) => { const k = .8 + Math.sin(now * (9 + i * 3) + i) * .25 + Math.random() * .15; s.scale.set(1.6 * k, 2.4 * k, 1); s.position.y = (F.wy ??= CT.warp(F.f.x, F.f.z)) + 1.1 + Math.sin(now * 5 + i) * .15; }); F.sm.forEach(s => { s.userData.t = (s.userData.t + rdt * .12) % 1; const u = s.userData.t; s.position.set(F.f.x + Math.sin(u * 9 + s.id) * u * 2, (F.wy ?? 0) + 1.5 + u * 9, F.f.z + Math.cos(u * 7) * u * 1.5); s.scale.setScalar(1 + u * 5); s.material.opacity = (1 - u) * .45; }); if (Math.random() < rdt * 6) burst(F.f.x + rnd(-.5, .5), (F.wy ?? 0) + 1.2, F.f.z + rnd(-.5, .5), 1, 0xffa040, 1, 1.2, 1.5); }
  updParts(dt); updFx(rdt); FX.updateFx(dt); fovKick = Math.max(0, fovKick - rdt * 18); updLights(rdt);
  // tv flicker
  if (casaInt.door) { const D = casaInt.door; if (D.open && Math.hypot(P.x - D.x, P.z - D.z) > 9) D.open = false; let near = D.open; if (!near) for (const a2 of actors) if (a2.path && !a2.dead && Math.hypot(a2.x - D.x, a2.z - D.z) < 2.4) { near = true; break; }
    if (!D.entered && P.x > casa.x0 && P.x < casa.x0 + 20 && P.z > casa.z0 + .6 && P.z < casa.z0 + 17) { D.entered = true; if (step === 0) setObj('Habla con tu madre (cocina, al fondo de la casa)', { x: mom.x, z: mom.z }); } const tg = near ? 1.5 : 0; const old = D.a; D.a += clamp(tg - D.a, -rdt * 2.6, rdt * 2.6); D.piv.rotation.y = -D.a; if (old < .05 && D.a >= .05) S.sfx('door'); }
  if (casaInt.tv) { if (VHS && VHS.on) { updVhs(rdt); casaInt.tv.material.color.setScalar(.92 + Math.sin(now * 9) * .04); } else casaInt.tv.material.color.setHSL(.53, .3, .38 + Math.sin(now * 3.1) * .03 + Math.sin(now * 7.3) * .02); }
  updProps(rdt); updBikes(rdt);
  GRADE.uniforms.t.value = now; GRADE.uniforms.hurt.value = Math.max(0, GRADE.uniforms.hurt.value - rdt * .8) + (P.hp < 30 ? .25 + Math.sin(now * 4) * .1 : 0) * .5; GRADE.uniforms.cyan.value = Math.max(0, GRADE.uniforms.cyan.value - rdt * 1.2); GRADE.uniforms.sat.value = lerp(GRADE.uniforms.sat.value, timeScale < 1 ? .35 : P.alive ? .92 : 0, rdt * 6);
  const _t2 = performance.now(); composer.render(); const _t3 = performance.now(); const PF = window.__PERF || (window.__PERF = { logic: 0, pre: 0, render: 0, n: 0 }); PF.logic += _t1 - t; PF.pre += _t2 - _t1; PF.render += _t3 - _t2; PF.n++;
  if (state === 'play') { perfAcc += rdt; perfN++; if (perfAcc > 2.5) { const fps = perfN / perfAcc; perfAcc = 0; perfN = 0; let np = curPR; if (fps < 40) { lowN = (lowN || 0) + 1; hiN = 0; } else if (fps > 58) { hiN = (hiN || 0) + 1; lowN = 0; } else { lowN = hiN = 0; } if (lowN >= 2 && curPR > .7) { np = Math.max(.7, curPR - .1); lowN = 0; } else if (hiN >= 4 && curPR < PR) { np = Math.min(PR, curPR + .1); hiN = 0; } if (np !== curPR) { curPR = np; renderer.setPixelRatio(np); composer.setPixelRatio(np); renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); sizePaint(); } if (lowN >= 2 && curPR <= .7) { PAINT.uniforms.amt.value = 0; lowN = 0; } } }
  if (state !== 'title') { updMarkers(); updCross(); if (++frame % 2 === 0) { updHud(); drawMini(); } $('dmg').style.opacity = Math.max(0, +($('dmg').style.opacity || 0) - rdt * 1.5); }
  updDlg(rdt);
}

/* ================= START ================= */
camPos.set(plaza.cx + 70, 22, plaza.cz); camLook.set(plaza.cx, 6, plaza.cz);
preloadOverrides();
$('start').onclick = () => { if (!window.__ammoSeeded) { window.__ammoSeeded = 1; seedAmmo(); }
  S.initAudio(); $('title').classList.add('hide'); document.body.classList.add('ingame');
  P.x = START.x; P.z = START.z; P.y = groundY(P.x, P.z); P.face = START.yaw; state = 'play'; camYaw = START.yaw; camPos.set(P.x - Math.sin(START.yaw) * 3.4, P.y + 2, P.z - Math.cos(START.yaw) * 3.4);
  setObj('Vuelve a casa: la puerta de madera', { x: spots.casaDoor.x, z: spots.casaDoor.z - 1 });
  try { cv.requestPointerLock(); } catch (_) { }
  say([['Nar', 'Tres días sin noticias de tu madre. Esta noche, desde la esquina, ves la luz de la cocina prendida.'], ['Nar', 'Alguien está en casa.']], () => toast('WASD moverte · ratón mirar · mantén E para abrir la puerta'));
};
P.y = groundY(P.x, P.z); for (const a of actors) a.y = groundY(a.x, a.z);
window.__U = { ints, get curInt() { return curInt; }, get hold() { return [holdIt && holdIt.label, holdT, !!keys.KeyE]; }, collide, topAt, spawnCiv, damage, kickAttack, knockDown, launchPlayer, cars, clues, composer, bloom, GRADE, PAINT, frustum: c => new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)), inter: (f, o) => { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); const s = o.geometry.boundingSphere.clone().applyMatrix4(o.matrixWorld); return f.intersectsSphere(s); }, P, actors, spots, CT, setStep: s => step = s, get step() { return step; }, get state() { return state; }, enemy, say, talkProf, startBoss: () => { P.x = spots.mirador.x - 20; P.z = spots.mirador.z + 10; step = 4; }, camera, scene, renderer, clues, giveWep, fire, setYaw: (y, p) => { camYaw = y; camPitch = p ?? camPitch; }, keys, mouse };
window.__U.giveWep = giveWep; window.__U.fire = fire; window.__U.camPitch = v => { camPitch = v; }; window.__U.aimAt = (x, y, z) => { const c = camera.position, dx = x - c.x, dz = z - c.z; camYaw = Math.atan2(dx, dz); camPitch = -Math.atan2(y - c.y, Math.hypot(dx, dz)); }; window.__U.FX = FX; window.__U.CT = CT; window.__U.keepers = () => [...keepers.values()].length; window.__U.dog = dogFriend; window.__U.keys = keys; window.__U.pickups = pickups; window.__U.P = P; window.__U.mom = mom; window.__TOD = d => loadDayAssets().then(() => applyTOD(d)); window.__groundY = groundY; window.__U.bikes = bikes; window.__U.mountBike = mountBike;
loop();
$('loading').classList.add('hide');
