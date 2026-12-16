// Animowane postacie CC0 (Quaternius, assets/models/people). Podmieniają proceduralne figurki
// dopiero po wczytaniu modeli, więc scena nigdy nie jest pusta.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const BASE = new URL('../assets/models/people/', import.meta.url);
const ALL = [
  ['man_casual_a', 0.36], ['woman_casual', 0.365], ['man_casual_b', 0.36], ['woman_jacket', 0.365], ['man_longsleeves', 0.36],
  ['woman_tanktop', 0.365], ['businessman_modular', 0.95], ['woman_dress', 0.365], ['man_suit_grey', 0.355],
];
const MOBILE = ['man_casual_a', 'woman_casual', 'woman_jacket', 'man_suit_grey'];
let lib = null;

export function loadCrowd(mobile) {
  const loader = new GLTFLoader();
  const list = mobile ? ALL.filter(([n]) => MOBILE.includes(n)) : ALL;
  lib = Promise.all(list.map(([n, s]) => loader.loadAsync(new URL(`${n}.glb`, BASE).href).then(g => {
    g.scene.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; o.frustumCulled = false; } });
    const clip = re => g.animations.find(a => re.test(a.name));
    return { scene: g.scene, s, walk: clip(/[|_]Walk$/), idle: clip(/[|_]Idle$/) };
  }).catch(e => { console.warn('postać CC0:', n, e); return null; }))).then(ms => ms.filter(m => m && m.walk && m.idle));
  return lib;
}

const TAU = Math.PI * 2, now = () => performance.now() / 1000;

// q: figurka z people.js ({ root, body, walk, stand, talk }); i wybiera wygląd.
export function animate(q, i) {
  if (!lib) return q;
  lib.then(models => {
    if (!models.length) return;
    const m = models[i % models.length];
    const o = SkeletonUtils.clone(m.scene); o.scale.setScalar(m.s);
    q.body.traverse(c => { if (c.isMesh) c.visible = false; });
    q.body.position.set(0, 0, 0); q.body.rotation.set(0, 0, 0);
    q.body.add(o);
    const mixer = new THREE.AnimationMixer(o);
    const wa = mixer.clipAction(m.walk).play(), ia = mixer.clipAction(m.idle).play();
    ia.time = (i * 0.77) % m.idle.duration;
    let last = now();
    const idle = () => { const t = now(); wa.setEffectiveWeight(0); ia.setEffectiveWeight(1); mixer.update(Math.min(0.1, t - last)); last = t; };
    q.walk = ph => { last = now(); wa.setEffectiveWeight(1); ia.setEffectiveWeight(0); wa.time = (((ph / TAU) % 1) + 1) % 1 * m.walk.duration; mixer.update(0); };
    q.stand = idle;
    q.talk = (t, k = 0) => { idle(); q.body.rotation.y = Math.sin(t * 0.6 + k) * 0.18; };
    q.animated = true;
  });
  return q;
}
