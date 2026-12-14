// Animation-style shading: banded light, warm rim light and ink outlines (inverted hull).
// The chunk patch runs on import, before any material compiles; only materials with the TOON define use it.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const C = THREE.ShaderChunk;
{
  const a = 'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );';
  const i = C.lights_physical_pars_fragment.indexOf(a);
  if (i >= 0) C.lights_physical_pars_fragment = C.lights_physical_pars_fragment.slice(0, i + a.length) +
    '\n\t#ifdef TOON\n\t#ifdef CHAR\n\tdotNL = smoothstep( 0.03, 0.16, dotNL );\n\t#else\n\tdotNL = smoothstep( 0.0, 0.07, dotNL ) * ( 0.58 + 0.42 * smoothstep( 0.3, 0.42, dotNL ) );\n\t#endif\n\t#endif\n' +
    C.lights_physical_pars_fragment.slice(i + a.length);
  C.map_fragment = C.map_fragment.replace('vec4 sampledDiffuseColor = texture2D( map, vMapUv );', `#if defined( TOON ) && !defined( CHAR ) && !defined( CRISP )
	vec4 sampledDiffuseColor = mix( texture2D( map, vMapUv, 6.0 ), mix( texture2D( map, vMapUv, 1.6 ), texture2D( map, vMapUv ), 0.35 ), 0.62 ); // painted: large-scale stains and grain flattened toward the surface's own colour
	#else
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#endif`);
  C.lights_fragment_end += `
#ifdef TOON
{ float fr = 1.0 - saturate( dot( geometryNormal, geometryViewDir ) );
  reflectedLight.indirectDiffuse += material.diffuseColor * irradiance * 0.55 * smoothstep( 0.5, 0.8, fr );
  #ifdef CHAR
  reflectedLight.indirectDiffuse = max( reflectedLight.indirectDiffuse, material.diffuseColor * vec3( .26, .23, .32 ) ); // shadows stay a coloured mid-tone, never black
  #endif
  }
#endif
`;
}

// characters: soft, painted light (no hard bands on faces), matte skin, fine texture detail smoothed away
export function charToon(mat) {
  toon(mat); mat.defines.CHAR = ''; mat.roughness = Math.max(mat.roughness ?? 1, .82); mat.metalness = 0; mat.envMapIntensity = .3;
  if (mat.roughnessMap) mat.roughnessMap = null; if (mat.metalnessMap) mat.metalnessMap = null; mat.normalScale?.setScalar?.(.35); mat.needsUpdate = true; return mat;
}
export function toon(mat) {
  if (!mat || mat.isShaderMaterial || mat.userData.toon) return mat;
  mat.defines = { ...(mat.defines || {}), TOON: '' }; mat.userData.toon = 1; mat.needsUpdate = true; return mat;
}

// ink line: back faces pushed out along the normal in screen space, so the width stays ~constant in pixels
export const INK = { w: { value: .0032 }, asp: { value: 1 } };
const hullMats = new Map();
function hullMat(color = 0x1c1412, cut = null) {
  const key = color + (cut ? ':' + cut.map(v => v.toFixed(3)).join(',') : '');
  if (hullMats.has(key)) return hullMats.get(key);
  // pushed back in depth so eye sockets, mouths and other inner parts never show the ink through the front surface
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide, fog: true, polygonOffset: true, polygonOffsetFactor: 3, polygonOffsetUnits: 8 });
  m.onBeforeCompile = sh => {
    sh.uniforms.uW = INK.w; sh.uniforms.uAsp = INK.asp; sh.uniforms.uCut = { value: new THREE.Vector2(...(cut || [0, 1e9])) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uW, uAsp; uniform vec2 uCut;')
      .replace('#include <project_vertex>', `#include <project_vertex>
      #ifdef USE_SKINNING
        vec3 inN = objectNormal;
      #else
        vec3 inN = normal;
      #endif
      #ifdef USE_INSTANCING
        inN = mat3( instanceMatrix ) * inN;
      #endif
      vec4 nc = projectionMatrix * vec4( normalize( normalMatrix * inN ), 0.0 );
      vec2 nd = nc.xy; float nl = length( nd ); if ( nl > 1e-5 ) nd /= nl;
      // on the head (above the cut) the ink only draws the silhouette: front-facing parts of a face never get ink through eye sockets or lips
      vec3 vN = normalize( normalMatrix * inN );
      float hk = 1.0 - smoothstep( 0.8, 0.845, ( position.y - uCut.x ) / uCut.y ) * smoothstep( 0.05, 0.35, vN.z );
      gl_Position.xy += hk * nd * vec2( 1.0, uAsp ) * uW * gl_Position.w * clamp( 16.0 / gl_Position.w, 0.3, 1.0 );
      // push the ink shell back along the view ray (more with distance), so at range it never shows through faces, folds or lips
      { float dpush = .025 + .012 * gl_Position.w; float w0 = gl_Position.w; gl_Position.z -= projectionMatrix[2][2] * dpush; gl_Position.w += dpush; gl_Position.xy *= gl_Position.w / w0; }`);
  };
  m.customProgramCacheKey = () => 'ink3';
  hullMats.set(key, m); return m;
}

// smooth-normal copy of a geometry so the hull has no gaps at hard edges
const smoothCache = new WeakMap();
export function smoothGeo(geo) {
  if (smoothCache.has(geo)) return smoothCache.get(geo);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', geo.attributes.position);
  for (const k of ['skinIndex', 'skinWeight']) if (geo.attributes[k]) g.setAttribute(k, geo.attributes[k]);
  if (geo.index) g.setIndex(geo.index);
  let out; try { out = mergeVertices(g, 1e-4); out.computeVertexNormals(); } catch (e) { out = geo; }
  smoothCache.set(geo, out); return out;
}

// add an outline to one mesh (skinned, instanced or plain); returns the hull
export function addHull(mesh, color, cut) {
  if (!mesh || mesh.userData.hull || !mesh.geometry) return null;
  const skinned = mesh.isSkinnedMesh, geo = skinned ? mesh.geometry : smoothGeo(mesh.geometry);
  let h;
  if (skinned) { h = new THREE.SkinnedMesh(geo, hullMat(color, cut)); h.bind(mesh.skeleton, mesh.bindMatrix); }
  else if (mesh.isInstancedMesh) { h = new THREE.InstancedMesh(geo, hullMat(color), mesh.count); h.instanceMatrix = mesh.instanceMatrix; }
  else h = new THREE.Mesh(geo, hullMat(color));
  h.castShadow = false; h.receiveShadow = false; h.frustumCulled = mesh.frustumCulled; h.userData.isHull = 1; h.raycast = () => {};
  mesh.userData.hull = h;
  if (mesh.isInstancedMesh) { mesh.parent && mesh.parent.add(h); }
  else { h.position.copy(mesh.position); h.quaternion.copy(mesh.quaternion); h.scale.copy(mesh.scale); mesh.parent && mesh.parent.add(h); }
  return h;
}

// toon + ink for every mesh under a root (skips hulls and sprites)
export function stylize(root, { ink = true, color } = {}) {
  const ms = []; root.traverse(o => { if (o.isMesh && !o.userData.isHull) ms.push(o); });
  for (const o of ms) {
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m && m.isMeshStandardMaterial) toon(m);
    if (ink && !(o.material && o.material.transparent)) addHull(o, color);
  }
  return root;
}
export function inkResize(w, h) { INK.asp.value = w / h; INK.w.value = 2 * 1.5 / h * (h / 900) ** .25; }
