// Ludzie (postacie z rękami i nogami) i rośliny — geometrie z kolorami wierzchołków, jeden materiał.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const tmp = new THREE.Color();
export function tint(g, hex) {
  if (g.index) g = g.toNonIndexed();
  tmp.setHex(hex);
  const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = tmp.r; a[i * 3 + 1] = tmp.g; a[i * 3 + 2] = tmp.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
const at = (g, x, y, z) => { g.translate(x, y, z); return g; };
export const merge = list => mergeGeometries(list);

export const PERSON_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 });
export const PLANT_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true });

const PAL = {
  shirt: [0x2f5d8a, 0xc0563b, 0x6f8f5e, 0xe0b04c, 0xf1ece2, 0x3b3f4a, 0x9a4f6e, 0x7aa6c2, 0x0b305a, 0xd98c5f, 0x4e7f7a],
  pants: [0x2b3445, 0x4a5568, 0x1f2430, 0xb9a98a, 0x3d4f6b, 0x5b4a3a],
  skin:  [0xf1c9a5, 0xe6b48f, 0xc68b62, 0x8d5a3c, 0xf5d3b8, 0xa86f4c],
  hair:  [0x2b1d14, 0x5a3a22, 0xa0703f, 0xd8b56d, 0x111111, 0x6b4a2f],
  bag:   [0x1f2430, 0x9a4f6e, 0x2f5d8a, 0x6f8f5e, 0xc0563b],
  shoes: [0xf2f2f2, 0x1f1f1f, 0x6b4f37],
};
export function randomLook(r, extra = {}) {
  const p = k => PAL[k][Math.floor(r() * PAL[k].length)];
  return { shirt: p('shirt'), pants: p('pants'), skin: p('skin'), hair: p('hair'), shoes: p('shoes'), bag: r() < 0.55 ? p('bag') : null, long: r() < 0.42, sleeves: r() < 0.65, ...extra };
}

/* ---------- postać z przegubami (twarzą do +z) ---------- */
export function makePerson(look, { shadows = true } = {}) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const up = [];
  up.push(tint(at(new THREE.BoxGeometry(0.3, 0.17, 0.19), 0, 0.95, 0), look.pants));
  const torso = new THREE.CapsuleGeometry(0.145, 0.27, 4, 12); torso.scale(1.22, 1, 0.78); up.push(tint(at(torso, 0, 1.24, 0), look.shirt));
  up.push(tint(at(new THREE.CylinderGeometry(0.045, 0.05, 0.09, 10), 0, 1.5, 0), look.skin));
  const head = new THREE.SphereGeometry(0.107, 18, 14); head.scale(1, 1.1, 1.02); up.push(tint(at(head, 0, 1.625, 0.005), look.skin));
  for (const sx of [-1, 1]) {
    up.push(tint(at(new THREE.SphereGeometry(0.013, 8, 6), sx * 0.037, 1.643, 0.1), 0x1d1712));
    up.push(tint(at(new THREE.BoxGeometry(0.03, 0.006, 0.006), sx * 0.037, 1.668, 0.1), look.hair));
    const ear = new THREE.SphereGeometry(0.024, 8, 6); ear.scale(0.55, 1, 1); up.push(tint(at(ear, sx * 0.106, 1.625, 0), look.skin));
  }
  const nose = new THREE.SphereGeometry(0.016, 8, 6); nose.scale(0.9, 1.1, 1.2); up.push(tint(at(nose, 0, 1.615, 0.11), look.skin));
  up.push(tint(at(new THREE.BoxGeometry(0.034, 0.005, 0.006), 0, 1.583, 0.101), 0x9a5a4a));
  const hair = new THREE.SphereGeometry(0.116, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.52); hair.scale(1, 1.08, 1.05); up.push(tint(at(hair, 0, 1.64, -0.008), look.hair));
  if (look.long) up.push(tint(at(new THREE.BoxGeometry(0.2, 0.26, 0.07), 0, 1.53, -0.085), look.hair));
  if (look.bag) up.push(tint(at(new THREE.BoxGeometry(0.26, 0.32, 0.13), 0, 1.22, -0.17), look.bag));
  if (look.suit) up.push(tint(at(new THREE.BoxGeometry(0.05, 0.22, 0.02), 0, 1.34, 0.112), look.suit));
  const upper = new THREE.Mesh(merge(up), PERSON_MAT); body.add(upper);

  const legs = [], knees = [], arms = [], elbows = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(s * 0.095, 0.9, 0); body.add(hip);
    hip.add(new THREE.Mesh(tint(at(new THREE.CapsuleGeometry(0.068, 0.32, 4, 10), 0, -0.22, 0), look.pants), PERSON_MAT));
    const knee = new THREE.Group(); knee.position.y = -0.44; hip.add(knee);
    knee.add(new THREE.Mesh(merge([tint(at(new THREE.CapsuleGeometry(0.058, 0.32, 4, 10), 0, -0.2, 0), look.pants), tint(at(new THREE.BoxGeometry(0.11, 0.07, 0.25), 0, -0.425, 0.05), look.shoes)]), PERSON_MAT));
    legs.push(hip); knees.push(knee);

    const sh = new THREE.Group(); sh.position.set(s * 0.215, 1.42, 0); sh.rotation.z = s * 0.07; body.add(sh);
    sh.add(new THREE.Mesh(tint(at(new THREE.CapsuleGeometry(0.047, 0.22, 4, 8), 0, -0.155, 0), look.shirt), PERSON_MAT));
    const el = new THREE.Group(); el.position.y = -0.3; sh.add(el);
    el.add(new THREE.Mesh(merge([tint(at(new THREE.CapsuleGeometry(0.041, 0.2, 4, 8), 0, -0.13, 0), look.sleeves ? look.shirt : look.skin), tint(at(new THREE.SphereGeometry(0.047, 10, 8), 0, -0.28, 0.005), look.skin)]), PERSON_MAT));
    arms.push(sh); elbows.push(el);
  }
  root.traverse(o => { if (o.isMesh) { o.castShadow = shadows; o.receiveShadow = false; } });

  const P = { root, body, legs, knees, arms, elbows };
  P.walk = ph => {
    const s = Math.sin(ph), c = Math.cos(ph);
    legs[0].rotation.x = -s * 0.5; legs[1].rotation.x = s * 0.5;
    knees[0].rotation.x = Math.max(0, c) * 0.75; knees[1].rotation.x = Math.max(0, -c) * 0.75;
    arms[0].rotation.x = s * 0.42; arms[1].rotation.x = -s * 0.42;
    elbows[0].rotation.x = -0.28 - Math.max(0, -s) * 0.25; elbows[1].rotation.x = -0.28 - Math.max(0, s) * 0.25;
    body.position.y = Math.abs(c) * 0.03; body.rotation.y = s * 0.06;
  };
  P.stand = () => { body.position.y = 0; legs.forEach(l => { l.rotation.x = 0; }); knees.forEach(k => { k.rotation.x = 0; }); arms.forEach(a => { a.rotation.x = 0.03; }); elbows.forEach(e => { e.rotation.x = -0.14; }); };
  P.sit = () => { body.position.y = -0.41; legs.forEach(l => { l.rotation.x = -Math.PI / 2; }); knees.forEach(k => { k.rotation.x = Math.PI / 2; }); arms.forEach(a => { a.rotation.x = -0.6; }); elbows.forEach(e => { e.rotation.x = -1.0; }); };
  P.sitRelax = () => { P.sit(); arms[0].rotation.set(-0.35, 0, 0.15); arms[1].rotation.set(-0.35, 0, -0.15); elbows.forEach(e => { e.rotation.x = -0.75; }); };
  P.talk = (t, k = 0) => { arms[1].rotation.x = -0.55 + Math.sin(t * 2.1 + k) * 0.3; elbows[1].rotation.x = -0.95 + Math.sin(t * 1.7 + k) * 0.3; arms[0].rotation.x = 0.05 + Math.sin(t * 0.9 + k) * 0.05; body.rotation.y = Math.sin(t * 0.6 + k) * 0.12; };
  P.type = (t, k = 0) => { elbows[0].rotation.x = -1.0 + Math.sin(t * 9 + k) * 0.05; elbows[1].rotation.x = -1.0 + Math.sin(t * 9 + k + 1.7) * 0.05; body.rotation.y = Math.sin(t * 0.4 + k) * 0.08; };
  P.present = (t) => { arms[0].rotation.x = -1.2 + Math.sin(t * 0.8) * 0.3; arms[0].rotation.z = -0.35; elbows[0].rotation.x = -0.3; arms[1].rotation.x = -0.3; elbows[1].rotation.x = -1.1; };
  P.stand();
  return P;
}

/* Statyczna postać zapieczona do jednej geometrii (np. widownia, osoby przy biurkach). */
export function bakePerson(look, pose) {
  const p = makePerson(look); (pose || (q => q.stand()))(p);
  p.root.updateMatrixWorld(true);
  const list = [];
  p.root.traverse(o => { if (o.isMesh) list.push(o.geometry.clone().applyMatrix4(o.matrixWorld)); });
  return merge(list);
}

/* ---------- rośliny ---------- */
const GREENS = [0x4f7a4a, 0x5f8f55, 0x3f6b45, 0x77a065, 0x2f5a3a, 0x6c9a5b];
const GREENS_OUT = [0x3d5f3e, 0x4c7448, 0x2f4e33, 0x5e8a52, 0x456b40];
const POTS = [0xe6dfd2, 0x3a3f47, 0xb46e4b, 0xd9cfbf];

export function plantGeo(kind, r) {
  const L = [], g = (list = GREENS) => list[Math.floor(r() * list.length)], pot = POTS[Math.floor(r() * POTS.length)];
  const ico = (rad, x, y, z, list) => { const q = new THREE.IcosahedronGeometry(rad, 1); q.scale(1, 0.9 + r() * 0.3, 1); L.push(tint(at(q, x, y, z), g(list))); };
  if (kind === 'tree') {
    L.push(tint(at(new THREE.CylinderGeometry(0.5, 0.42, 0.7, 24), 0, 0.35, 0), pot));
    L.push(tint(at(new THREE.CylinderGeometry(0.46, 0.46, 0.04, 24), 0, 0.69, 0), 0x4a3a2a));
    L.push(tint(at(new THREE.CylinderGeometry(0.05, 0.07, 1.6, 8), 0, 1.45, 0), 0x6b4f37));
    for (let i = 0; i < 10; i++) { const a = r() * 6.28, d = 0.15 + r() * 0.45; ico(0.32 + r() * 0.26, Math.cos(a) * d, 2.05 + r() * 0.9, Math.sin(a) * d); }
  } else if (kind === 'leafy') {
    L.push(tint(at(new THREE.CylinderGeometry(0.3, 0.24, 0.45, 20), 0, 0.225, 0), pot));
    L.push(tint(at(new THREE.CylinderGeometry(0.27, 0.27, 0.03, 20), 0, 0.44, 0), 0x4a3a2a));
    for (let i = 0; i < 11; i++) {
      const leaf = new THREE.SphereGeometry(0.24, 10, 6); leaf.scale(1, 0.09, 0.58); leaf.translate(0.24, 0, 0);
      leaf.rotateZ(0.25 + r() * 0.65); leaf.rotateY((i / 11) * Math.PI * 2 + r() * 0.4);
      L.push(tint(at(leaf, 0, 0.55 + r() * 0.55, 0), g()));
      const st = new THREE.CylinderGeometry(0.012, 0.012, 0.5, 5); st.rotateZ(0.3); st.rotateY((i / 11) * Math.PI * 2); L.push(tint(at(st, 0, 0.66, 0), 0x557a46));
    }
  } else if (kind === 'grass') {
    L.push(tint(at(new THREE.BoxGeometry(1.0, 0.4, 0.38), 0, 0.2, 0), pot));
    for (let i = 0; i < 16; i++) { const c = new THREE.ConeGeometry(0.035, 0.5 + r() * 0.4, 5); c.rotateZ((r() - 0.5) * 0.6); c.rotateX((r() - 0.5) * 0.5); L.push(tint(at(c, (r() - 0.5) * 0.85, 0.6 + r() * 0.15, (r() - 0.5) * 0.28), g())); }
  } else if (kind === 'hanging') {
    L.push(tint(at(new THREE.CylinderGeometry(0.17, 0.12, 0.2, 16), 0, 0, 0), pot));
    for (let v = 0; v < 7; v++) { const a = (v / 7) * Math.PI * 2, len = 3 + Math.floor(r() * 5); for (let k = 0; k < len; k++) ico(0.075, Math.cos(a) * (0.16 + k * 0.012), -0.05 - k * 0.13, Math.sin(a) * (0.16 + k * 0.012)); }
    for (let k = 0; k < 5; k++) ico(0.1, (r() - 0.5) * 0.2, 0.12, (r() - 0.5) * 0.2);
  } else if (kind === 'treeOut') {
    L.push(tint(at(new THREE.CylinderGeometry(0.14, 0.22, 2.8, 8), 0, 1.4, 0), 0x5a4330));
    for (let i = 0; i < 11; i++) { const a = r() * 6.28, d = 0.3 + r() * 1.1; ico(0.85 + r() * 0.65, Math.cos(a) * d, 3.5 + r() * 1.7, Math.sin(a) * d, GREENS_OUT); }
  } else if (kind === 'hedge') {
    for (let x = -0.5; x <= 0.5; x += 0.25) ico(0.48 + r() * 0.12, x * 2, 0.45, (r() - 0.5) * 0.15, GREENS_OUT);
  } else if (kind === 'flowers') {
    for (let i = 0; i < 14; i++) { const a = r() * 6.28, d = r() * 0.9; ico(0.2, Math.cos(a) * d, 0.18, Math.sin(a) * d, GREENS_OUT); }
    for (let i = 0; i < 18; i++) { const a = r() * 6.28, d = r() * 0.95; L.push(tint(at(new THREE.SphereGeometry(0.06, 6, 5), Math.cos(a) * d, 0.36 + r() * 0.08, Math.sin(a) * d), [0xf2e6a0, 0xffffff, 0xe8a6b8, 0xd6a84e][i % 4])); }
  }
  return merge(L);
}

/* Meble pomocnicze z kolorami wierzchołków (stolik, stołek, laptop). */
export function furnitureGeo(kind) {
  const L = [];
  if (kind === 'roundTable') {
    L.push(tint(at(new THREE.CylinderGeometry(0.5, 0.5, 0.04, 28), 0, 0.74, 0), 0xf4efe6));
    L.push(tint(at(new THREE.CylinderGeometry(0.04, 0.05, 0.72, 10), 0, 0.37, 0), 0xd6a84e));
    L.push(tint(at(new THREE.CylinderGeometry(0.26, 0.3, 0.03, 20), 0, 0.015, 0), 0xd6a84e));
  } else if (kind === 'stool') {
    L.push(tint(at(new THREE.CylinderGeometry(0.21, 0.21, 0.06, 18), 0, 0.46, 0), 0x15365f));
    L.push(tint(at(new THREE.CylinderGeometry(0.03, 0.03, 0.44, 8), 0, 0.22, 0), 0xd6a84e));
    L.push(tint(at(new THREE.CylinderGeometry(0.17, 0.19, 0.02, 16), 0, 0.01, 0), 0xd6a84e));
  } else if (kind === 'laptop') {
    L.push(tint(at(new THREE.BoxGeometry(0.34, 0.015, 0.24), 0, 0.0075, 0), 0xc9ccd2));
    const s = new THREE.BoxGeometry(0.34, 0.22, 0.012); s.translate(0, 0.11, 0); s.rotateX(-0.3); L.push(tint(at(s, 0, 0.012, -0.12), 0x2b2f36));
  } else if (kind === 'cup') {
    L.push(tint(at(new THREE.CylinderGeometry(0.04, 0.035, 0.1, 12), 0, 0.05, 0), 0xffffff));
  } else if (kind === 'kiosk') {
    L.push(tint(at(new THREE.BoxGeometry(1.3, 2.3, 0.12), 0, 1.25, 0), 0x0b305a));
    L.push(tint(at(new THREE.BoxGeometry(0.9, 0.08, 0.5), 0, 0.04, 0), 0xd6a84e));
    L.push(tint(at(new THREE.BoxGeometry(1.36, 0.05, 0.16), 0, 2.42, 0), 0xd6a84e));
  }
  return merge(L);
}
