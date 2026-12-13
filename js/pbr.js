// Real PBR surfaces (Poly Haven, CC0) projected in world space (triplanar), so they never stretch whatever the mesh UVs are.
// Materials keep their procedural look until every texture has loaded, then switch in one go (no black flash).
import * as THREE from 'three';
const BASE = 'assets/tex/';
const SETS = {
  cob: 'cobblestone_floor_04', asp: 'asphalt_02', ver: 'brushed_concrete', laja: 'precast_stone_paving', dirt: 'stony_dirt_path', grass: 'sparse_grass',
  stone: 'rustic_stone_wall', tile: 'clay_roof_tiles_02', wood: 'dark_wooden_planks', conc: 'concrete', plaster: 'clay_plaster', rock: 'coast_land_rocks_01',
};
function loadSet(loader, id, aniso) {
  const one = (suf, srgb) => new Promise((res, rej) => loader.load(`${BASE}${id}_${suf}.jpg`, t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; res(t); }, undefined, rej));
  return Promise.all([one('diff', true), one('nor', false), one('rough', false)]).then(([a, n, r]) => ({ a, n, r }));
}
const TP_V = `varying vec3 vTP; varying vec3 vTN;`;
const TP_COMMON = `
varying vec3 vTP; varying vec3 vTN;
uniform sampler2D tpA, tpN, tpR; uniform float tpS, tpAmt, tpNs;
#ifdef TP_TERRAIN
uniform sampler2D tpA2, tpN2, tpR2; uniform float tpS2;
#endif
vec3 tpW(vec3 n){ vec3 w = pow(abs(n), vec3(4.)); return w / (w.x + w.y + w.z); }
vec4 tpS3(sampler2D t, vec3 p, vec3 w, float s){ return texture2D(t, p.zy * s) * w.x + texture2D(t, p.xz * s) * w.y + texture2D(t, p.xy * s) * w.z; }
vec3 tpNrm(sampler2D t, vec3 p, vec3 wn, vec3 w, float s, float k){
  vec3 nX = texture2D(t, p.zy * s).xyz * 2. - 1., nY = texture2D(t, p.xz * s).xyz * 2. - 1., nZ = texture2D(t, p.xy * s).xyz * 2. - 1.;
  nX.xy *= k; nY.xy *= k; nZ.xy *= k;
  nX = vec3(nX.xy + wn.zy, abs(nX.z) * wn.x); nY = vec3(nY.xy + wn.xz, abs(nY.z) * wn.y); nZ = vec3(nZ.xy + wn.xy, abs(nZ.z) * wn.z);
  return normalize(nX.zyx * w.x + nY.xzy * w.y + nZ.xyz * w.z);
}`;
// mode: 'full' replaces albedo, 'detail' modulates an existing painted map (keeps windows/doors), 'terrain' blends grass on flats with rock on slopes
export function triplanar(mat, S, o = {}) {
  const mode = o.mode || 'full';
  mat.userData.tp = true;
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { tpA: { value: S.a }, tpN: { value: S.n }, tpR: { value: S.r }, tpS: { value: 1 / (o.size || 2) }, tpAmt: { value: o.amt ?? .85 }, tpNs: { value: o.ns ?? 1 } });
    if (mode === 'terrain') Object.assign(sh.uniforms, { tpA2: { value: o.S2.a }, tpN2: { value: o.S2.n }, tpR2: { value: o.S2.r }, tpS2: { value: 1 / (o.size2 || 6) } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + TP_V)
      .replace('#include <project_vertex>', '#include <project_vertex>\n vec4 tpP = vec4(transformed, 1.); vec3 tpNo = objectNormal;\n #ifdef USE_INSTANCING\n tpP = instanceMatrix * tpP; tpNo = mat3(instanceMatrix) * tpNo;\n #endif\n vTP = (modelMatrix * tpP).xyz; vTN = normalize(mat3(modelMatrix) * tpNo);');
    sh.fragmentShader = (mode === 'terrain' ? '#define TP_TERRAIN\n' : '') + sh.fragmentShader.replace('#include <common>', '#include <common>\n' + TP_COMMON);
    let mapPart;
    if (mode === 'full') mapPart = `vec3 tpWN = normalize(vTN), tpw = tpW(tpWN); vec4 tpCol = tpS3(tpA, vTP, tpw, tpS); tpCol = mix(tpCol, tpS3(tpA, vTP, tpw, tpS * .137), .35); diffuseColor.rgb *= tpCol.rgb * ${(o.tint || [1, 1, 1]).map(v => v.toFixed(3)).join(',').replace(/^(.*)$/, 'vec3($1)')};`;
    else if (mode === 'detail') mapPart = `#include <map_fragment>\n vec3 tpWN = normalize(vTN), tpw = tpW(tpWN); vec4 tpCol = tpS3(tpA, vTP, tpw, tpS); float tpL = dot(tpCol.rgb, vec3(.299,.587,.114)) / ${(o.avg || .45).toFixed(3)}; diffuseColor.rgb *= mix(1., tpL, tpAmt);`;
    else mapPart = `vec3 tpWN = normalize(vTN), tpw = tpW(tpWN); float tpG = smoothstep(.72, .9, tpWN.y);
      vec4 tpC1 = texture2D(tpA, vTP.xz * tpS); tpC1 = mix(tpC1, texture2D(tpA, vTP.xz * tpS * .11), .45);
      vec4 tpC2 = tpS3(tpA2, vTP, tpw, tpS2); diffuseColor.rgb *= mix(tpC2.rgb, tpC1.rgb, tpG) * 1.15;`;
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', mapPart)
      .replace('#include <roughnessmap_fragment>', mode === 'terrain'
        ? 'float roughnessFactor = roughness * mix(tpS3(tpR2, vTP, tpw, tpS2).g, texture2D(tpR, vTP.xz * tpS).g, tpG);'
        : 'float roughnessFactor = roughness * mix(1., tpS3(tpR, vTP, tpw, tpS).g * 1.25, ' + (mode === 'detail' ? '.6' : '1.') + ');')
      .replace('#include <normal_fragment_maps>', mode === 'terrain'
        ? '#include <normal_fragment_maps>\n { vec3 wN = normalize(mix(tpNrm(tpN2, vTP, tpWN, tpw, tpS2, tpNs), tpNrm(tpN, vTP, tpWN, vec3(0.,1.,0.), tpS, tpNs), tpG)); normal = normalize((viewMatrix * vec4(wN, 0.)).xyz); }'
        : '#include <normal_fragment_maps>\n { vec3 wN = tpNrm(tpN, vTP, tpWN, tpw, tpS, tpNs); normal = normalize((viewMatrix * vec4(wN, 0.)).xyz); }');
  };
  mat.customProgramCacheKey = () => 'tp-' + mode + (o.size || 2);
  if (mode !== 'detail') { mat.map = null; mat.normalMap = null; }
  else mat.normalMap = null;
  if (o.rough != null) mat.roughness = o.rough;
  mat.needsUpdate = true;
}

export function upgradeMaterials(M, renderer) {
  // painted look: the photo sets are off by default (they read as photographs, not painted backgrounds); ?pbr turns them back on to compare
  if (!/[?&]pbr\b/.test(location.search)) return Promise.resolve({});
  const loader = new THREE.TextureLoader(), an = Math.min(8, renderer.capabilities.getMaxAnisotropy()), S = {};
  return Promise.all(Object.entries(SETS).map(([k, id]) => loadSet(loader, id, an).then(s => { S[k] = s; }))).then(() => {
    const W = (m) => { m.color && m.color.set(0xffffff); };
    W(M.cob); triplanar(M.cob, S.cob, { size: 2.4, rough: .95 });
    W(M.asp); triplanar(M.asp, S.asp, { size: 5, rough: .95 });
    W(M.ver); triplanar(M.ver, S.ver, { size: 2.6, rough: .95, tint: [1.05, 1.02, .98] });
    W(M.laja); triplanar(M.laja, S.laja, { size: 2.8, rough: .95 });
    W(M.dirt); triplanar(M.dirt, S.dirt, { size: 3.2, rough: 1 });
    W(M.grass); triplanar(M.grass, S.grass, { size: 3, rough: 1 });
    W(M.stone); triplanar(M.stone, S.stone, { size: 2.6, rough: .95 });
    W(M.tile); triplanar(M.tile, S.tile, { size: 2.2, rough: .9 });
    W(M.wood); triplanar(M.wood, S.wood, { size: 2.2, rough: .85 });
    W(M.conc); triplanar(M.conc, S.ver, { size: 3, rough: .95 });
    W(M.flat); triplanar(M.flat, S.conc, { size: 3.5, rough: .95, tint: [.85, .84, .82] });
    triplanar(M.wall, S.plaster, { mode: 'detail', size: 1.8, amt: .75, avg: .42, ns: .8 });
    M.terrain.map = null; triplanar(M.terrain, S.grass, { mode: 'terrain', size: 4, S2: S.rock, size2: 7, rough: 1 });
    return S;
  });
}
