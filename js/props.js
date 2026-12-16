// Modele CC0 z Poly Haven (assets/models/props, licencje w assets/CREDITS.md).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
const cache = new Map();
const BASE = new URL('../assets/models/props/', import.meta.url);

function get(slug) {
  if (!cache.has(slug)) cache.set(slug, loader.loadAsync(new URL(`${slug}/${slug}_1k.gltf`, BASE).href).then(g => g.scene));
  return cache.get(slug);
}

// Ustawia model: x/z na podłodze (y = wysokość podstawy) albo `top` = wysokość górnej krawędzi (lampy wiszące).
export async function place(parent, slug, { x, y = 0, z, ry = 0, s = 1, top = null, shadow = true }) {
  const o = (await get(slug)).clone(true);
  o.scale.setScalar(s); o.rotation.y = ry;
  const box = new THREE.Box3().setFromObject(o);
  o.position.set(x, top !== null ? top - box.max.y : y - box.min.y, z);
  o.traverse(m => { if (m.isMesh) { m.castShadow = shadow; m.receiveShadow = true; } });
  parent.add(o);
  return o;
}
