// Modele CC0 z Poly Haven (assets/models/props, licencje w assets/CREDITS.md i assets/credits/).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
const cache = new Map();
const BASE = new URL('../assets/models/props/', import.meta.url);

const texLoader = new THREE.TextureLoader();
const NO_ALPHA_FILE = new Set(['potted_plant_02_leaves']);   // te liście mają przezroczystość w samej geometrii
// Rośliny Poly Haven mają kolor w JPG (bez kanału alfa): maskę dokładamy z textures/<materiał>_alpha_1k.png
function fixAlpha(scene, slug) {
  const done = new Set(), jobs = [];
  scene.traverse(m => {
    if (!m.isMesh || done.has(m.material) || !(m.material.alphaTest > 0) || (m.material.map && m.material.map.userData.mimeType !== 'image/jpeg') || NO_ALPHA_FILE.has(m.material.name)) return;
    const mat = m.material; done.add(mat);
    jobs.push(texLoader.loadAsync(new URL(`${slug}/textures/${mat.name}_alpha_1k.png`, BASE).href).then(t => {
      t.flipY = false; mat.alphaMap = t; mat.alphaTest = 0.5; mat.transparent = false; mat.side = THREE.DoubleSide; mat.needsUpdate = true;
    }, () => {}));
  });
  return Promise.all(jobs);
}
function get(slug) {
  if (!cache.has(slug)) cache.set(slug, loader.loadAsync(new URL(`${slug}/${slug}_1k.gltf`, BASE).href).then(g => { slim(g.scene); return fixAlpha(g.scene, slug).then(() => g.scene); }));
  return cache.get(slug);
}

// Wiele kopii jednego modelu jako InstancedMesh (np. kępy trawy, krzewy): jedna siatka na materiał.
// pick: wyrażenie dla nazw węzłów, które biorą udział; list: [{x, y, z, ry, s}]
export async function instances(parent, slug, list, { pick = null, shadow = false } = {}) {
  const src = await get(slug); src.updateMatrixWorld(true);
  const byMat = new Map();
  src.traverse(m => {
    if (!m.isMesh || (pick && !pick.test(m.name) && !pick.test(m.parent?.name || ''))) return;
    const g = m.geometry.clone().applyMatrix4(m.matrixWorld);
    if (!byMat.has(m.material)) byMat.set(m.material, []); byMat.get(m.material).push(g);
  });
  const { mergeGeometries } = await import('three/addons/utils/BufferGeometryUtils.js');
  const dummy = new THREE.Object3D(), out = [];
  for (const [mat, geos] of byMat) {
    const im = new THREE.InstancedMesh(mergeGeometries(geos), mat, list.length);
    list.forEach((p, i) => { dummy.position.set(p.x, p.y || 0, p.z); dummy.rotation.set(0, p.ry || 0, 0); dummy.scale.setScalar(p.s || 1); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
    im.castShadow = shadow; im.receiveShadow = true; im.frustumCulled = false; parent.add(im); out.push(im);
  }
  return out;
}

// Ustawia model. Domyślnie podstawa na wysokości y (albo górna krawędź na `top` dla lamp wiszących).
// hide: wyrażenie dla nazw węzłów do usunięcia, center: wyśrodkuj w x/z, raw: użyj punktu zaczepienia modelu, fix(o): poprawki materiałów.
// Na telefonach wczytujemy tylko modele potrzebne do sensu sceny (reszta to dekoracje, oszczędzamy transfer).
let lite = null, saver = false;
export function setLite(allowed) { lite = new Set(allowed); }
// tryb oszczędny (Safari, słabsze urządzenia): bez map reliefu/chropowatości w modelach — mniej pamięci
export function setSaver(v) { saver = !!v; }
function slim(scene) {
  if (!saver) return;
  const done = new Set();
  scene.traverse(m => { if (!m.isMesh) return; for (const mat of [].concat(m.material)) { if (done.has(mat)) continue; done.add(mat);
    for (const k of ['normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) { const t = mat[k]; if (t) { mat[k] = null; t.dispose(); } }
    if (mat.metalness !== undefined && mat.metalnessMap === null) mat.metalness = /metal|lamp|gold|brass|chrome|steel/i.test(mat.name) ? 0.6 : 0;
    if (mat.roughness !== undefined) mat.roughness = Math.max(mat.roughness, 0.55);
    mat.needsUpdate = true; } });
}

export async function place(parent, slug, { x, y = 0, z, ry = 0, s = 1, top = null, shadow = true, hide = null, center = false, raw = false, fix = null }) {
  if (lite && !lite.has(slug)) return new Promise(() => {});
  const o = (await get(slug)).clone(true);
  if (hide) { const rm = []; o.traverse(c => { if (c !== o && hide.test(c.name)) rm.push(c); }); rm.forEach(c => c.parent && c.parent.remove(c)); }
  const g = new THREE.Group(); g.add(o);
  o.scale.setScalar(s); g.rotation.y = ry;
  if (center) { const b0 = new THREE.Box3().setFromObject(o); o.position.x -= (b0.min.x + b0.max.x) / 2; o.position.z -= (b0.min.z + b0.max.z) / 2; }
  if (raw) g.position.set(x, y, z);
  else { const box = new THREE.Box3().setFromObject(g); g.position.set(x, top !== null ? top - box.max.y : y - box.min.y, z); }
  g.traverse(m => { if (m.isMesh) { m.castShadow = shadow; m.receiveShadow = true; } });
  if (fix) fix(g);
  parent.add(g);
  return g;
}

// Świecące żarówki w latarniach Poly Haven (materiał *_bulb, szkło lekko podświetlone).
export function glowBulbs(o, color = 0xffd28a) {
  o.traverse(m => {
    if (!m.isMesh) return;
    const n = m.material.name || '';
    if (/_bulb$/.test(n)) { m.material = m.material.clone(); m.material.emissive = new THREE.Color(color); m.material.emissiveIntensity = 2.2; m.castShadow = false; }
    else if (/_glass$/.test(n)) { m.material = m.material.clone(); m.material.emissive = new THREE.Color(color); m.material.emissiveIntensity = 0.45; m.castShadow = false; }
  });
}
