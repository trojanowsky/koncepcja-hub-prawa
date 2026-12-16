// Modele CC0 z Poly Haven (assets/models/props, licencje w assets/CREDITS.md i assets/credits/).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
const cache = new Map();
const BASE = new URL('../assets/models/props/', import.meta.url);

function get(slug) {
  if (!cache.has(slug)) cache.set(slug, loader.loadAsync(new URL(`${slug}/${slug}_1k.gltf`, BASE).href).then(g => g.scene));
  return cache.get(slug);
}

// Ustawia model. Domyślnie podstawa na wysokości y (albo górna krawędź na `top` dla lamp wiszących).
// hide: wyrażenie dla nazw węzłów do usunięcia, center: wyśrodkuj w x/z, raw: użyj punktu zaczepienia modelu, fix(o): poprawki materiałów.
// Na telefonach wczytujemy tylko modele potrzebne do sensu sceny (reszta to dekoracje, oszczędzamy transfer).
let lite = null;
export function setLite(allowed) { lite = new Set(allowed); }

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
    if (/_bulb$/.test(n)) { m.material = m.material.clone(); m.material.emissive = new THREE.Color(color); m.material.emissiveIntensity = 4; m.castShadow = false; }
    else if (/_glass$/.test(n)) { m.material = m.material.clone(); m.material.emissive = new THREE.Color(color); m.material.emissiveIntensity = 0.9; m.castShadow = false; }
  });
}
