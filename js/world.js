// Makieta 3D: klasycystyczna fasada (prawo) i nowoczesne wnętrze (technologia).
import * as THREE from 'three';
import { place, glowBulbs, setLite, instances } from './props.js?v=7';
import { loadCrowd, animate } from './crowd.js?v=1';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { makePerson, bakePerson, randomLook, plantGeo, furnitureGeo, tint as tintGeo, PERSON_MAT, PLANT_MAT } from './people.js?v=13';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

/* ---------- Trasa kamery: punkty (sekcje i punkty pośrednie) ---------- */
export const KEYS = [
  { id: 'fasada',     pos: [36, 7.5, 46],    tgt: [0, 8.5, 0] },
  { id: 'o-nas',      pos: [-17, 4.2, 21],   tgt: [2, 8, 0] },
  { via: true,        pos: [0, 2.8, 8.5],    tgt: [0, 2.7, 0] },
  { id: 'hol',        pos: [0, 3.3, -2.6],   tgt: [1.3, 3.2, -11], m: { pos: [0, 3.5, -1.9], tgt: [0, 3.0, -11] } },
  { id: 'gabinet',    pos: [-13.4, 3.5, -3.4], tgt: [-23.8, 1.3, -10.4], m: { pos: [-11.0, 4.2, -6.5], tgt: [-25.5, 1.2, -10.0] } },
  { via: true,        pos: [-10, 3.2, -14],  tgt: [-15, 2.6, -28] },
  { id: 'wydarzenia', pos: [-10, 3.7, -22.6], tgt: [-17, 2.6, -36] },
  { via: true,        pos: [0, 3.4, -17.5],  tgt: [9, 2.9, -27] },
  { id: 'pracownia',  pos: [10, 3.7, -22.6], tgt: [18, 2.5, -31] },
  { id: 'zespol',     pos: [14.4, 4.3, -14.1], tgt: [25.2, 0.8, -5.6], m: { pos: [15.5, 6.5, -14.5], tgt: [23.9, 0.8, -7.9] } },
  { id: 'wspolpraca', pos: [0.6, 2.5, -8.5], tgt: [8.6, 1.5, -4.4] },
  { via: true,        pos: [-3, 6.5, -9.5],  tgt: [-16, 9.2, -9] },
  { id: 'biblioteka', pos: [-12.0, 10.5, -2.2], tgt: [-24.5, 8.3, -11.2], m: { pos: [-11.4, 11.3, -4.2], tgt: [-25.5, 8.2, -11.0] } },
  { via: true,        pos: [0, 10.4, -9.6],  tgt: [14, 9.4, -10] },
  { id: 'rozprawy',   pos: [13.4, 11.0, -1.2], tgt: [23.2, 8.4, -14.2], m: { pos: [21.2, 11.8, -0.9], tgt: [21.2, 8.4, -14.5] } },
  { via: true,        pos: [0, 11, -9.5],    tgt: [0, 18, -11] },
  { via: true,        pos: [0, 24, -4],      tgt: [0, 25, -32] },
  { id: 'kontakt',    pos: [-28, 30, 48],    tgt: [0, 5, -8] },
];
const BG_ROT = (window.CPNT_BGROT ?? -2.95);
export const KEY_INDEX = Object.fromEntries(KEYS.map((k, i) => [k.id, i]).filter(([id]) => id));

/* ---------- Punkty do kliknięcia ---------- */
export const HOTSPOTS = [
  { id: 'drzwi',     key: 0.5, pos: [0, 3.0, 1.8],      label: 'Wejdź do środka',          inside: false },
  { id: 'studenci',  key: 3,   pos: [5.0, 2.75, -19.2],   label: 'Dla studentów',            inside: true },
  { id: 'publikacje', key: 4,  pos: [-31.2, 3.4, -11.6], label: 'Publikacje i ekspertyzy',  inside: true },
  { id: 'bosiacki',  key: 4,   pos: [-28.35, 1.95, -9],  label: 'Prof. Adam Bosiacki',      inside: true },
  { id: 'kalendarz', key: 6,   pos: [-22.4, 6.0, -41.6],  label: 'Kalendarz wydarzeń',       inside: true },
  { id: 'szkolenia', key: 6,   pos: [-23, 1.9, -38.6],  label: 'Oferta szkoleń',           inside: true },
  { id: 'asystent',  key: 8,   pos: [18, 4.5, -31],     label: 'Asystent AI Act',          inside: true },
  { id: 'wilinska',  key: 9,   pos: [24.2, 1.75, -7.0], label: 'Dr Małgorzata Wilińska',   inside: true },
  { id: 'manka',     key: 9,   pos: [20.2, 1.75, -10],  label: 'Dr Dariusz Mańka',         inside: true },
  { id: 'gajos',     key: 9,   pos: [22.2, 1.75, -7.0], label: 'Karol Gajos',              inside: true },
  { id: 'wandel',    key: 9,   pos: [24.2, 1.75, -10],  label: 'Dariusz Wandel',           inside: true },
  { id: 'recepcja',  key: 10,  pos: [9.25, 2.0, -4.5],   label: 'Napisz do nas',            inside: true },
  { id: 'ksiegozbior', key: 12, pos: [-31.3, 10.6, -11.5], label: 'Publikacje i ekspertyzy', inside: true },
  { id: 'czytelnia', key: 12,  pos: [-19.6, 8.9, -9.2],  label: 'Zarezerwuj miejsce',        inside: true },
  { id: 'moot',      key: 14,  pos: [21.2, 9.9, -14.6],  label: 'Symulacje rozpraw',         inside: true },
];

/* ---------- Pomocnicze ---------- */
// UV z położenia w świecie (mapowanie pudełkowe): tekstura ma tę samą skalę na każdej ścianie, `tile` = metry na powtórzenie
function worldUV(g, tile) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)), x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const [u, v] = ay >= ax && ay >= az ? [x, z] : ax >= az ? [z, y] : [x, y];
    uv[i * 2] = u / tile; uv[i * 2 + 1] = v / tile;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

class Parts {
  constructor() { this.map = new Map(); }
  add(mat, g) { if (!this.map.has(mat)) this.map.set(mat, []); this.map.get(mat).push(g); return g; }
  box(mat, w, h, d, x, y, z, ry = 0) { const g = new THREE.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); g.translate(x, y, z); return this.add(mat, g); }
  cyl(mat, rt, rb, h, x, y, z, seg = 18) { const g = new THREE.CylinderGeometry(rt, rb, h, seg); g.translate(x, y, z); return this.add(mat, g); }
  sph(mat, r, x, y, z, sy = 1) { const g = new THREE.SphereGeometry(r, 20, 14); g.scale(1, sy, 1); g.translate(x, y, z); return this.add(mat, g); }
  plane(mat, w, h, x, y, z, rx = 0, ry = 0) { const g = new THREE.PlaneGeometry(w, h); if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); g.translate(x, y, z); return this.add(mat, g); }
  build(group, { cast = true, receive = true } = {}) {
    for (const [mat, geos] of this.map) {
      const g = mergeGeometries(geos); if (mat.userData.worldUV) worldUV(g, mat.userData.worldUV);
      const m = new THREE.Mesh(g, mat);
      m.castShadow = cast && !mat.transparent; m.receiveShadow = receive; group.add(m);
    }
    this.map.clear();
  }
}

// Teksty na ekranach rysujemy fontami strony. Jeśli przeglądarka jeszcze ich nie pobrała
// (Safari nie ładuje fontów dla canvasa), rysujemy ponownie, gdy już są.
const SCREEN_FONTS = ['600 84px "Playfair Display"', '500 70px "Playfair Display"', 'italic 500 70px "Playfair Display"', '400 32px Inter', '500 32px Inter', '600 32px Inter'];
function paint(t) {
  const c = t.image, g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height); g.textAlign = 'left'; g.letterSpacing = '0px';
  t.userData.draw(g, c.width, c.height); t.needsUpdate = true;
}
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (g.font !== '10px sans-serif') { t.userData.draw = draw; fontsReady.then(() => paint(t)); }
  return t;
}
const fontsReady = document.fonts ? Promise.all(SCREEN_FONTS.map(f => document.fonts.load(f, 'ąęśćżź AaBb'))).catch(() => {}) : Promise.resolve();
export const loadScreenFonts = () => fontsReady;

function drawScales(g, cx, cy, s, color) {
  g.save(); g.strokeStyle = color; g.fillStyle = color; g.lineWidth = s * 0.05; g.lineCap = 'round';
  g.beginPath(); g.moveTo(cx, cy - s * 0.55); g.lineTo(cx, cy + s * 0.5); g.stroke();
  g.beginPath(); g.moveTo(cx - s * 0.6, cy - s * 0.38); g.lineTo(cx + s * 0.6, cy - s * 0.38); g.stroke();
  for (const sx of [-1, 1]) {
    const px = cx + sx * s * 0.6;
    g.beginPath(); g.moveTo(px, cy - s * 0.38); g.lineTo(px - s * 0.22, cy + s * 0.05); g.moveTo(px, cy - s * 0.38); g.lineTo(px + s * 0.22, cy + s * 0.05); g.stroke();
    g.beginPath(); g.arc(px, cy + s * 0.05, s * 0.24, 0, Math.PI); g.fill();
  }
  g.fillRect(cx - s * 0.3, cy + s * 0.48, s * 0.6, s * 0.07);
  g.restore();
}

function figureGeo(seated) {
  const parts = [];
  if (seated) {
    const torso = new THREE.CapsuleGeometry(0.19, 0.3, 4, 10); torso.scale(1.15, 1, 0.75); torso.translate(0, 0.88, -0.06); parts.push(torso);
    const head = new THREE.SphereGeometry(0.12, 16, 12); head.scale(1, 1.12, 1); head.translate(0, 1.36, -0.04); parts.push(head);
    const thighs = new THREE.BoxGeometry(0.36, 0.15, 0.46); thighs.translate(0, 0.55, 0.16); parts.push(thighs);
    const shins = new THREE.BoxGeometry(0.3, 0.5, 0.14); shins.translate(0, 0.25, 0.38); parts.push(shins);
  } else {
    const legs = new THREE.CylinderGeometry(0.15, 0.1, 0.82, 10); legs.translate(0, 0.41, 0); parts.push(legs);
    const torso = new THREE.CapsuleGeometry(0.19, 0.42, 4, 10); torso.scale(1.15, 1, 0.75); torso.translate(0, 1.08, 0); parts.push(torso);
    const neck = new THREE.CylinderGeometry(0.05, 0.06, 0.1, 8); neck.translate(0, 1.43, 0); parts.push(neck);
    const head = new THREE.SphereGeometry(0.12, 16, 12); head.scale(1, 1.12, 1); head.translate(0, 1.58, 0); parts.push(head);
  }
  return mergeGeometries(parts);
}

function chairGeo() {
  const p = [];
  const seat = new THREE.BoxGeometry(0.5, 0.07, 0.48); seat.translate(0, 0.46, 0); p.push(seat);
  const back = new THREE.BoxGeometry(0.5, 0.5, 0.06); back.translate(0, 0.74, -0.22); p.push(back);
  for (const [x, z] of [[-0.21, -0.2], [0.21, -0.2], [-0.21, 0.2], [0.21, 0.2]]) {
    const l = new THREE.CylinderGeometry(0.02, 0.02, 0.44, 6); l.translate(x, 0.22, z); p.push(l);
  }
  return mergeGeometries(p);
}

function makePath(pts) {
  const P = pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)); const seg = []; let L = 0;
  for (let i = 0; i < P.length - 1; i++) { const l = P[i].distanceTo(P[i + 1]); seg.push([L, l]); L += l; }
  return { P, seg, L };
}
function walk(w, dt) {
  const o = w.who.root; let v;
  if (w.kind === 'ell') {
    w.a += w.sp * dt; v = Math.abs(w.sp) * (w.rx + w.rz) / 2;
    const c = Math.cos(w.a), s = Math.sin(w.a), dir = Math.sign(w.sp);
    o.position.set(w.cx + w.rx * c, 0, w.cz + w.rz * s);
    o.rotation.y = Math.atan2(-w.rx * s * dir, w.rz * c * dir);
  } else {
    v = w.v; w.s = (w.s + w.v * dt) % w.p.L;
    let i = w.p.seg.findIndex(([a, l]) => w.s < a + l); if (i < 0) i = w.p.seg.length - 1;
    const [a, l] = w.p.seg[i], f = (w.s - a) / l, A = w.p.P[i], B = w.p.P[i + 1];
    o.position.set(A.x + (B.x - A.x) * f, A.y + (B.y - A.y) * f, A.z + (B.z - A.z) * f);
    o.rotation.y = Math.atan2(B.x - A.x, B.z - A.z);
    o.visible = w.s < w.hide;
  }
  w.phase = (w.phase ?? w.ph) + v * 4.5 * dt;
  w.who.walk(w.phase);
}

/* ======================================================================= */
export async function createWorld(canvas, { mobile = false, onHotspots, onState } = {}) {
  loadCrowd(mobile);
  if (mobile) setLite(['street_lamp_01', 'GreenChair_01', 'WoodenChair_01']);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, mobile ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = !mobile;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(mobile ? 52 : 38, 1, 0.1, 600);
  const pmrem = new THREE.PMREMGenerator(renderer);
  let envIn = pmrem.fromScene(new RoomEnvironment(), 0.04).texture, envOut = null;
  scene.environment = envIn;
  new RGBELoader().loadAsync(new URL('../assets/hdri/zwinger_night_1k.hdr', import.meta.url).href).then(h => {
    envOut = pmrem.fromEquirectangular(h).texture; h.dispose();
    if (!mobile) new RGBELoader().loadAsync(new URL('../assets/hdri/church_meeting_room_1k.hdr', import.meta.url).href).then(h2 => { envIn = pmrem.fromEquirectangular(h2).texture; h2.dispose(); try { if (isInside) scene.environment = envIn; } catch (e) { /* jeszcze się buduje */ } }, e => console.warn('HDRI CC0:', e)); try { if (isInside === false) { scene.environment = envOut; scene.environmentIntensity = 0.6; } } catch (e) { /* scena jeszcze się buduje */ }
  }, e => console.warn('HDRI CC0:', e));

  try { await document.fonts.ready; } catch (_) {}

  /* --------- Materiały --------- */
  const M = {
    facade: new THREE.MeshStandardMaterial({ color: 0xece3d1, roughness: 0.88 }),
    trim:   new THREE.MeshStandardMaterial({ color: 0xf7f2e8, roughness: 0.75 }),
    roof:   new THREE.MeshStandardMaterial({ color: 0x6f7b8a, roughness: 0.9 }),
    lit:    new THREE.MeshStandardMaterial({ color: 0x1a1206, emissive: 0xffbf66, emissiveIntensity: 1.7, roughness: 0.4 }),
    dim:    new THREE.MeshStandardMaterial({ color: 0x1a1206, emissive: 0xffa94a, emissiveIntensity: 0.55, roughness: 0.4 }),
    glassDark: new THREE.MeshStandardMaterial({ color: 0x10223a, roughness: 0.12, metalness: 0.7 }),
    mullion: new THREE.MeshStandardMaterial({ color: 0x2b3442, roughness: 0.6 }),
    door:   new THREE.MeshStandardMaterial({ color: 0x0c2443, roughness: 0.45, metalness: 0.2 }),
    gold:   new THREE.MeshStandardMaterial({ color: 0xd6a84e, metalness: 1, roughness: 0.28 }),
    ground: new THREE.MeshStandardMaterial({ color: 0x0c1a2d, roughness: 0.95 }),
    plaza:  new THREE.MeshStandardMaterial({ color: 0x172a43, roughness: 0.8 }),
    tree:   new THREE.MeshStandardMaterial({ color: 0xe6e0d4, roughness: 1 }),
    pole:   new THREE.MeshStandardMaterial({ color: 0x1b2433, roughness: 0.5, metalness: 0.4 }),
    lamp:   new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffd28a, emissiveIntensity: 3 }),
    glow:   new THREE.MeshBasicMaterial({ color: 0xfff1d6 }),
    personOut: new THREE.MeshStandardMaterial({ color: 0xf1ece2, roughness: 0.9 }),
    // wnętrze
    floor:  new THREE.MeshStandardMaterial({ color: 0xe6dfd1, roughness: 0.32 }),
    wall:   new THREE.MeshStandardMaterial({ color: 0xf3eee5, roughness: 0.9 }),
    ceil:   new THREE.MeshStandardMaterial({ color: 0xf8f5ef, roughness: 1 }),
    strip:  new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff7ea, emissiveIntensity: 1.4 }),
    glass:  new THREE.MeshStandardMaterial({ color: 0xcfe0ee, roughness: 0.05, metalness: 0.25, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide }),
    wood:   new THREE.MeshStandardMaterial({ color: 0xc9a576, roughness: 0.55 }),
    woodDark: new THREE.MeshStandardMaterial({ color: 0x5a4330, roughness: 0.6 }),
    stone:  new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.35 }),
    navy:   new THREE.MeshStandardMaterial({ color: 0x0b305a, roughness: 0.7 }),
    fabric: new THREE.MeshStandardMaterial({ color: 0x15365f, roughness: 0.85 }),
    labFloor: new THREE.MeshStandardMaterial({ color: 0x0e2340, roughness: 0.22, metalness: 0.35 }),
    nightWin: new THREE.MeshStandardMaterial({ color: 0x0b1a30, emissive: 0x10264a, emissiveIntensity: 0.6, roughness: 0.1, metalness: 0.5 }),
    rug:    new THREE.MeshStandardMaterial({ color: 0xd8c8a2, roughness: 1 }),
    screenOn: new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0x9cc0ff, emissiveIntensity: 0.8 }),
    people: [0x1f3f68, 0x56687f, 0xb39a6c, 0x2c2f3a].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 })),
  };
  const CHAIR = chairGeo();
  // tekstury CC0 na fasadzie, gzymsach i ścianach (UV w metrach, patrz worldUV)
  const TL = new THREE.TextureLoader(), TB = new URL('../assets/textures/', import.meta.url);
  const pbrTex = (mats, slug, { rx = 1, ry = 1, color = 0xffffff, rough = null, normal = 1, maps = ['diff', 'nor_gl', 'rough'] } = {}) => {
    const ld = (suf, srgb) => TL.loadAsync(new URL(`${slug}/${slug}_${suf}.jpg`, TB).href).then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; });
    return Promise.all(maps.map(m => ld(m, m === 'diff'))).then(([map, nor, rgh]) => {
      for (const m of [].concat(mats)) {
        if (map) m.map = map; if (nor) { m.normalMap = nor; m.normalScale.set(normal, normal); } if (rgh) m.roughnessMap = rgh;
        if (color !== null) m.color.set(color); if (rough !== null) m.roughness = rough; m.needsUpdate = true;
      }
    }, e => console.warn('tekstura CC0:', slug, e));
  };
  M.facade.userData.worldUV = 2.4; M.trim.userData.worldUV = 1.8; M.wall.userData.worldUV = 2.6;
  pbrTex(M.facade, 'white_stucco', { color: 0xe6d8bf, rough: 1, normal: 0.9 });
  pbrTex(M.trim, 'white_stucco', { color: 0xf5eee1, rough: 1, normal: 0.6 });
  if (!mobile) pbrTex(M.wall, 'white_stucco', { color: 0xf4efe6, rough: 1, normal: 0.25 });

  /* --------- Cienie kontaktowe i tekstury podłóg --------- */
  const blobTex = canvasTex(128, 128, (g, w) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,0.45)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
  const blobMat = new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, toneMapped: false });
  const blobGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const blob = (parent, x, z, r, y = 0.02) => { const b = new THREE.Mesh(blobGeo, blobMat); b.scale.set(r * 2, 1, r * 2); b.position.set(x, y, z); b.renderOrder = 1; parent.add(b); return b; };
  const tiled = (t, rx, ry) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t; };
  const rnd = Math.random;
  const terrazzo = canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#ece6da'; g.fillRect(0, 0, w, h);
    for (let ty = 0; ty < 2; ty++) for (let tx = 0; tx < 2; tx++) { g.fillStyle = (tx ^ ty) ? 'rgba(255,255,255,0.06)' : 'rgba(190,175,150,0.06)'; g.fillRect(tx * 512, ty * 512, 512, 512); }
    const cols = ['#d6ccba', '#c5baa6', '#b8ad98', '#f7f3eb', '#a39985', '#d6a84e', '#8d93a0', '#e2d6c0'];
    for (let i = 0; i < 16000; i++) { g.globalAlpha = 0.3 + rnd() * 0.55; g.fillStyle = cols[Math.floor(rnd() * cols.length)]; const r = 0.6 + rnd() * 2.6; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, r, r * (0.55 + rnd() * 0.6), rnd() * 3, 0, 6.3); g.fill(); }
    g.globalAlpha = 1; g.fillStyle = 'rgba(140,128,108,0.6)'; for (const q of [0, 511]) { g.fillRect(q, 0, 3, h); g.fillRect(0, q, w, 3); }
  });
  M.floor.map = tiled(terrazzo, 64 / 2.4, 44 / 2.4); M.floor.color.set(0xffffff); M.floor.roughness = 0.38;
  const planks = canvasTex(1024, 1024, (g, w, h) => {
    const oak = ['#b58a5a', '#c19566', '#a97f51', '#bd9360', '#b08556', '#c59c6c'];
    g.fillStyle = '#6b4f37'; g.fillRect(0, 0, w, h);
    for (let r = 0; r < 16; r++) {
      let x = -rnd() * 300;
      while (x < w) {
        const len = 220 + rnd() * 260, c = oak[Math.floor(rnd() * oak.length)];
        for (const off of [0, w]) {
          g.fillStyle = c; g.fillRect(x - off, r * 64 + 1, len - 3, 61);
          g.strokeStyle = 'rgba(70,45,20,0.10)'; g.lineWidth = 1;
          for (let k = 0; k < 5; k++) { const yy = r * 64 + 6 + rnd() * 52; g.beginPath(); g.moveTo(x - off + 4, yy); g.bezierCurveTo(x - off + len * 0.3, yy + (rnd() - 0.5) * 6, x - off + len * 0.7, yy + (rnd() - 0.5) * 6, x - off + len - 6, yy); g.stroke(); }
        }
        x += len;
      }
    }
  });
  const carpet = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#15335a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.10)'; g.fillRect(rnd() * w, rnd() * h, 1.5, 1.5); }
    g.fillStyle = 'rgba(214,168,78,0.22)';
    for (let y = 32; y < h; y += 64) for (let x = 32; x < w; x += 64) { g.beginPath(); g.moveTo(x, y - 5); g.lineTo(x + 5, y); g.lineTo(x, y + 5); g.lineTo(x - 5, y); g.fill(); }
  });
  const labLines = (glow) => canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = glow ? '#000000' : '#0c2038'; g.fillRect(0, 0, w, h);
    if (!glow) for (let i = 0; i < 6000; i++) { g.fillStyle = 'rgba(255,255,255,0.025)'; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
    g.fillStyle = glow ? 'rgba(110,170,255,0.55)' : 'rgba(110,170,255,0.3)'; for (let q = 0; q < w; q += 128) { g.fillRect(q, 0, 2, h); g.fillRect(0, q, w, 2); }
    g.fillStyle = glow ? 'rgba(230,180,90,0.9)' : 'rgba(214,168,78,0.5)'; for (const q of [0, 512]) { g.fillRect(q, 0, 3, h); g.fillRect(0, q, w, 3); }
  });
  M.labFloor.map = tiled(labLines(false), 27.9 / 3.2, 22 / 3.2); M.labFloor.emissiveMap = tiled(labLines(true), 27.9 / 3.2, 22 / 3.2);
  M.labFloor.color.set(0xffffff); M.labFloor.emissive.set(0xffffff); M.labFloor.emissiveIntensity = 0.55;
  const plazaTex = canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#22344d'; g.fillRect(0, 0, w, h);
    for (let ty = 0; ty < 2; ty++) for (let tx = 0; tx < 2; tx++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '0,0,0'},${0.03 + rnd() * 0.05})`; g.fillRect(tx * 512, ty * 512, 512, 512); }
    for (let i = 0; i < 9000; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.12)'; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
    g.fillStyle = 'rgba(8,16,30,0.75)'; for (const q of [0, 509]) { g.fillRect(q, 0, 5, h); g.fillRect(0, q, w, 5); }
  });
  M.plaza.map = tiled(plazaTex, 80 / 3, 34 / 3); M.plaza.color.set(0xffffff);

  /* ======================= NA ZEWNĄTRZ ======================= */
  const outside = new THREE.Group(); scene.add(outside);
  const P = new Parts();
  const FW = 56, FD = 22, H = 15, RW = 18, RZ = 1.6;
  const R = rng(7);

  // bryła główna z otworem drzwi w ryzalicie
  P.box(M.facade, FW, H, FD, 0, H / 2, -FD / 2);
  P.box(M.trim, FW + 0.6, 0.6, FD + 0.6, 0, 0.3, -FD / 2);
  P.box(M.facade, RW, H - 5, RZ, 0, 5 + (H - 5) / 2, RZ / 2);            // ryzalit nad parterem
  P.box(M.facade, RW / 2 - 1.6, 5, RZ, -(1.6 + (RW / 2 - 1.6) / 2), 2.5, RZ / 2);
  P.box(M.facade, RW / 2 - 1.6, 5, RZ, (1.6 + (RW / 2 - 1.6) / 2), 2.5, RZ / 2);
  // boniowanie parteru
  for (let y = 1.3; y < 5.2; y += 0.72) {
    for (const s of [-1, 1]) P.box(M.trim, FW / 2 - RW / 2, 0.07, 0.1, s * (RW / 2 + (FW / 2 - RW / 2) / 2), y, 0.04);
    for (const s of [-1, 1]) P.box(M.trim, RW / 2 - 1.6, 0.07, 0.1, s * (1.6 + (RW / 2 - 1.6) / 2), y, RZ + 0.04);
  }
  // gzyms międzykondygnacyjny + loggia z kolumnami
  for (const s of [-1, 1]) P.box(M.trim, FW / 2 - RW / 2 + 0.2, 0.35, 0.38, s * (RW / 2 + (FW / 2 - RW / 2) / 2), 6, 0.14);
  P.box(M.trim, RW + 0.6, 0.38, 1.5, 0, 6, RZ + 0.6);
  // gzyms wieńczący
  P.box(M.trim, FW + 1.2, 0.5, FD + 1.2, 0, 15.15, -FD / 2);
  P.box(M.trim, FW + 1.7, 0.22, FD + 1.7, 0, 15.5, -FD / 2);
  P.box(M.trim, RW + 1.2, 0.5, 2.95, 0, 15.15, 1.47);
  P.box(M.trim, RW + 1.7, 0.22, 3.3, 0, 15.5, 1.5);
  // dach i świetlik
  P.box(M.roof, FW - 1, 1.8, FD - 1, 0, 16.5, -FD / 2);
  { const sky = new THREE.MeshStandardMaterial({ color: 0x1b2533, roughness: 0.08, metalness: 0.6, emissive: 0xffd9a0, emissiveIntensity: 0.22 });
    P.box(sky, 12, 0.7, 9, 0, 17.75, -9.5); for (let x = -6; x <= 6; x += 1.5) P.box(M.mullion, 0.06, 0.74, 9.02, x, 17.75, -9.5); }
  // kolumny
  for (const x of [-7.5, -4.5, -1.5, 1.5, 4.5, 7.5]) {
    const z = 2.35;
    P.box(M.trim, 1.1, 0.35, 1.1, x, 6.36, z);
    P.cyl(M.trim, 0.41, 0.47, 7.9, x, 10.48, z, 24);
    P.box(M.trim, 1.02, 0.34, 1.02, x, 14.6, z);
    P.box(M.trim, 1.15, 0.12, 1.15, x, 14.83, z);
  }
  // okna
  const windowAt = (x, y, w, h, z, hood) => {
    const lit = R(); const mat = lit < 0.5 ? M.lit : lit < 0.72 ? M.dim : M.glassDark;
    P.plane(mat, w, h, x, y, z + 0.01);
    P.box(M.mullion, 0.05, h, 0.04, x, y, z + 0.03);
    P.box(M.mullion, w, 0.05, 0.04, x, y + h * 0.2, z + 0.03);
    P.box(M.trim, w + 0.36, 0.16, 0.16, x, y + h / 2 + 0.08, z + 0.08);
    P.box(M.trim, 0.16, h, 0.16, x - w / 2 - 0.08, y, z + 0.08);
    P.box(M.trim, 0.16, h, 0.16, x + w / 2 + 0.08, y, z + 0.08);
    P.box(M.trim, w + 0.5, 0.14, 0.3, x, y - h / 2 - 0.07, z + 0.13);
    if (hood) { P.box(M.trim, w + 0.7, 0.18, 0.4, x, y + h / 2 + 0.42, z + 0.18); P.box(M.trim, w + 0.36, 0.1, 0.28, x, y + h / 2 + 0.56, z + 0.13); }
  };
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
    const x = s * (11.4 + i * 2.95);
    windowAt(x, 3.35, 1.45, 2.5, 0, false);
    windowAt(x, 9.0, 1.55, 3.1, 0, true);
    windowAt(x, 12.9, 1.45, 2.2, 0, false);
  }
  for (const x of [-6.4, -3.6, 3.6, 6.4]) windowAt(x, 3.1, 1.35, 2.4, RZ, false);
  for (const x of [-6, -3, 0, 3, 6]) { windowAt(x, 9.0, 1.5, 3.1, RZ, true); windowAt(x, 12.9, 1.4, 2.2, RZ, false); }
  // portal drzwi
  P.box(M.trim, 0.45, 5.0, 0.42, -2.05, 2.5, RZ + 0.2);
  P.box(M.trim, 0.45, 5.0, 0.42, 2.05, 2.5, RZ + 0.2);
  P.box(M.trim, 4.9, 0.45, 0.5, 0, 5.2, RZ + 0.24);
  // schody
  for (let i = 0; i < 4; i++) { const d = 0.45 * (4 - i); P.box(M.trim, 8.4 - i * 0.5, 0.17, d, 0, 0.085 + i * 0.17, RZ + d / 2); }
  // plac, drzewa, latarnie
  P.plane(M.plaza, 80, 34, 0, 0.012, 18, -Math.PI / 2);
  const trees = [[-34, 8], [-38, -5], [-36, -17], [34, 8], [38, -5], [36, -17], [-31, 27], [-15, 31], [-46, 18], [44, 2], [-24, 38]];
  P.build(outside);

  // ziemia, poświata w drzwiach, złota ramka placu
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), M.ground);
  ground.scale.setScalar(2.5); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; outside.add(ground);
  const doorGlow = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 4.4), M.glow); doorGlow.position.set(0, 2.8, 0.03); outside.add(doorGlow);
  const plazaFrame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(80, 0.01, 34)), new THREE.LineBasicMaterial({ color: 0xc9a24a, transparent: true, opacity: 0.55 }));
  plazaFrame.position.set(0, 0.03, 18); outside.add(plazaFrame);

  // banery między kolumnami loggii: cztery obszary działalności Centrum
  const bannerDefs = [['NAUKA', 'Badania i publikacje z zakresu prawa nowych technologii'], ['EDUKACJA', 'Szkolenia i podnoszenie kwalifikacji specjalistów'], ['PROJEKTY', 'Granty krajowe i współpraca z podmiotami rynkowymi'], ['WSPÓŁPRACA', 'Konferencje, seminaria i spotkania branżowe']];
  const banners = [];
  const bannerGeo = (() => {
    const gm = new THREE.PlaneGeometry(1.84, 5.5, 1, 30); gm.translate(0, -2.75, 0);
    const pa = gm.attributes.position;
    for (let k = 0; k < pa.count; k++) { const y = pa.getY(k), x = pa.getX(k); pa.setZ(k, Math.sin(-y * 1.15) * 0.05 + Math.sin(-y * 0.6 + x) * 0.025); }
    gm.computeVertexNormals(); return gm;
  })();
  [-6, -3, 3, 6].forEach((x, i) => {
    const [word, desc] = bannerDefs[i];
    const tex = canvasTex(420, 1256, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0d3866'); gr.addColorStop(1, '#082648');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(214,168,78,.9)'; g.lineWidth = 3; g.strokeRect(20, 20, w - 40, h - 40);
      g.strokeStyle = 'rgba(214,168,78,.35)'; g.lineWidth = 1.5; g.strokeRect(30, 30, w - 60, h - 60);
      g.textAlign = 'center';
      g.fillStyle = '#d6a84e'; g.font = '600 21px Inter, sans-serif'; g.letterSpacing = '5px'; g.fillText('CPNT · WPiA UW', w / 2 + 2, 96); g.letterSpacing = '0px';
      drawScales(g, w / 2, 250, 112, '#d6a84e');
      let fs = 86; g.font = `500 ${fs}px "Playfair Display", Georgia, serif`;
      while (g.measureText(word).width > w - 70 && fs > 40) { fs -= 2; g.font = `500 ${fs}px "Playfair Display", Georgia, serif`; }
      g.fillStyle = '#ffffff'; g.fillText(word, w / 2, 470);
      g.fillStyle = '#d6a84e'; g.fillRect(w / 2 - 34, 512, 68, 3);
      g.fillStyle = '#d5deea'; g.font = '400 30px Inter, sans-serif';
      const words = desc.split(' '), lines = []; let ln = '';
      for (const wd of words) { const tst = ln ? ln + ' ' + wd : wd; if (g.measureText(tst).width > w - 100 && ln) { lines.push(ln); ln = wd; } else ln = tst; }
      lines.push(ln); lines.forEach((l, k) => g.fillText(l, w / 2, 590 + k * 46));
      g.fillStyle = '#d6a84e'; g.font = 'italic 500 44px "Playfair Display", Georgia, serif'; g.fillText(`0${i + 1} / 04`, w / 2, 1140);
    });
    const piv = new THREE.Group(); piv.position.set(x, 14.12, 2.35); outside.add(piv);
    const cloth = new THREE.Mesh(bannerGeo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.88, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.32 }));
    cloth.castShadow = true; piv.add(cloth);
    const rodTop = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.12, 10), M.gold); rodTop.rotation.z = Math.PI / 2; rodTop.position.y = 0.02; piv.add(rodTop);
    const rodBot = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.98, 10), M.gold); rodBot.rotation.z = Math.PI / 2; rodBot.position.set(0, -5.5, Math.sin(5.5 * 1.15) * 0.05 + Math.sin(5.5 * 0.6) * 0.025); piv.add(rodBot);
    for (const e of [-1, 1]) { const cap = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), M.gold); cap.position.set(e * 1.0, -5.5, rodBot.position.z); piv.add(cap); }
    banners.push(piv);
  });
  const leaves = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(s * 1.6, 0.68, RZ + 0.02);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.6, 4.3, 0.12), M.door); leaf.position.set(-s * 0.8, 2.15, 0); leaf.castShadow = true;
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), M.gold); knob.position.set(-s * 1.4, 2.0, 0.09);
    pivot.add(leaf, knob); outside.add(pivot); leaves.push({ pivot, s });
  }
  // tympanon i medalion
  const tri = (w, h) => { const sh = new THREE.Shape(); sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(0, h); sh.closePath(); return sh; };
  const ped = new THREE.Mesh(new THREE.ExtrudeGeometry(tri(RW + 1.4, 3.6), { depth: 0.8, bevelEnabled: false }), M.trim);
  ped.position.set(0, 15.6, 2.15); ped.castShadow = true; outside.add(ped);
  const tym = new THREE.Mesh(new THREE.ShapeGeometry(tri(RW - 2.4, 2.6)), M.facade); tym.position.set(0, 15.95, 2.96); outside.add(tym);
  const medal = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.07, 12, 48), M.gold); medal.position.set(0, 16.85, 3.0); outside.add(medal);

  // zieleń przed budynkiem: drzewa, żywopłoty, trawniki, rabaty
  const RP = rng(21);
  const addPlant = (group, kind, x, z, sc = 1, ry = 0) => { const m = new THREE.Mesh(plantGeo(kind, RP), PLANT_MAT); m.position.set(x, 0, z); m.scale.setScalar(sc); m.rotation.y = ry; m.castShadow = true; m.receiveShadow = true; group.add(m); blob(group, x, z, ({ treeOut: 2.4, hedge: 1.3, flowers: 1.3 }[kind] || 1) * sc); return m; };
  for (const [x, z] of [[-16, 9], [16, 9]]) addPlant(outside, 'flowers', x, z, 1.3);
  /* --------- teren: ulica, chodniki, trawniki, drzewa, ławki, latarnie, pomnik --------- */
  const lawnMat = new THREE.MeshStandardMaterial({ color: 0x2c4a2a, roughness: 1 }); lawnMat.userData.worldUV = 1.6;
  const asphaltMat = new THREE.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.9 }); asphaltMat.userData.worldUV = 3;
  const walkMat = new THREE.MeshStandardMaterial({ color: 0x5d6470, roughness: 0.85 }); walkMat.userData.worldUV = 1.8;
  const kerbMat = new THREE.MeshStandardMaterial({ color: 0x737a86, roughness: 0.7 }); kerbMat.userData.worldUV = 1.8;
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xcfc6b4, roughness: 0.9 }); stoneMat.userData.worldUV = 2;
  pbrTex(lawnMat, 'Grass001', { color: 0x58785a, rough: 1 });
  pbrTex(asphaltMat, 'asphalt_02', { color: 0x8a909c, rough: 0.95 });
  pbrTex([walkMat, kerbMat], 'granite_tile_03', { color: 0x9aa1ad, rough: 0.9 });
  pbrTex(stoneMat, 'white_sandstone_blocks_02', { color: 0xe2d8c4, rough: 1 });
  M.roof.userData.worldUV = 5; pbrTex(M.roof, 'grey_roof_01', { color: 0x9aa3b0, rough: 0.9 });
  const T = new Parts();
  // Krakowskie Przedmieście: chodnik, krawężniki, jezdnia z linią przerywaną, chodnik po drugiej stronie
  T.box(walkMat, 220, 0.06, 5.2, 0, 0.03, 37.6); T.box(kerbMat, 220, 0.16, 0.3, 0, 0.08, 40.2);
  T.box(asphaltMat, 220, 0.04, 8.6, 0, 0.02, 44.6);
  for (let x = -108; x < 108; x += 6) T.box(M.trim, 3, 0.01, 0.14, x, 0.045, 44.6);
  T.box(kerbMat, 220, 0.16, 0.3, 0, 0.08, 49.0); T.box(walkMat, 220, 0.06, 5.2, 0, 0.03, 51.6);
  // trawniki po obu stronach placu (zastępują ciemne pasy) i obrzeża
  for (const sg of [-1, 1]) {
    T.box(lawnMat, 15, 0.06, 26, sg * 31.5, 0.03, 19);
    T.box(lawnMat, 26, 0.06, 23, sg * 53, 0.03, 6);
    T.box(kerbMat, 15.2, 0.1, 0.18, sg * 31.5, 0.05, 32.1); T.box(kerbMat, 15.2, 0.1, 0.18, sg * 31.5, 0.05, 5.9); T.box(kerbMat, 0.18, 0.1, 26.2, sg * 23.9, 0.05, 19);
  }
  T.build(outside);
  // cokół pomnika
  const plinth = new Parts(); plinth.box(stoneMat, 1.7, 0.25, 1.7, 0, 0.125, 19); plinth.box(stoneMat, 1.3, 1.25, 1.3, 0, 0.875, 19); plinth.box(stoneMat, 1.5, 0.12, 1.5, 0, 1.56, 19); plinth.build(outside);
  blob(outside, 0, 19, 1.3);

  // drzewa: pień z gałęziami i korona z kart liści (alpha) — wygląda jak prawdziwe listowie
  const leafTex = canvasTex(512, 512, (g, w) => {
    g.clearRect(0, 0, w, w);
    const greens = ['#2d4a28', '#3b5f32', '#486f3b', '#57824a', '#28401f', '#678f51', '#3f6a2e'];
    for (let i = 0; i < 1100; i++) {
      const a = rnd() * 6.28, r = 235 * Math.sqrt(rnd()), x = w / 2 + Math.cos(a) * r, y = w / 2 + Math.sin(a) * r, l = 9 + rnd() * 15;
      g.save(); g.translate(x, y); g.rotate(rnd() * 6.28); g.fillStyle = greens[Math.floor(rnd() * greens.length)];
      g.beginPath(); g.ellipse(0, 0, l, l * 0.42, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(15,30,12,.35)'; g.lineWidth = 1; g.stroke(); g.restore();
    }
  });
  const leafMat = new THREE.MeshStandardMaterial({ map: leafTex, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85 });
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x3e3228, roughness: 0.95 });
  const hedgeMat = leafMat.clone();
  pbrTex(barkMat, 'Bark001', { ry: 3, color: 0x9a8e84, rough: 1 });
  const RT = rng(23);
  // fotograficzne liście (ambientCG LeafSet, CC0): z atlasu pojedynczych liści składamy na płótnie gęste kępy z przezroczystością
  const leafCluster = (slug, cols, rows, n, leafPx) => Promise.all([
    TL.loadAsync(new URL(`${slug}/${slug}_diff.jpg`, TB).href), TL.loadAsync(new URL(`${slug}/${slug}_opacity.png`, TB).href),
  ]).then(([d, o]) => {
    const W2 = d.image.width, H2 = d.image.height, a = document.createElement('canvas'); a.width = W2; a.height = H2;
    const ga = a.getContext('2d'); ga.drawImage(o.image, 0, 0, W2, H2); const op = ga.getImageData(0, 0, W2, H2);
    ga.drawImage(d.image, 0, 0, W2, H2); const px = ga.getImageData(0, 0, W2, H2);
    for (let i = 0; i < px.data.length; i += 4) px.data[i + 3] = op.data[i];
    ga.putImageData(px, 0, 0);
    const cw = W2 / cols, ch = H2 / rows, out = document.createElement('canvas'); out.width = out.height = 512; const g = out.getContext('2d');
    for (let i = 0; i < n; i++) {
      const ang = RT() * 6.28, r = 235 * Math.sqrt(RT()), x = 256 + Math.cos(ang) * r, y = 256 + Math.sin(ang) * r, sz = leafPx * (0.7 + RT() * 0.6);
      const c = Math.floor(RT() * cols), rr = Math.floor(RT() * rows);
      g.save(); g.translate(x, y); g.rotate(RT() * 6.28); g.globalAlpha = 1; g.filter = `brightness(${0.7 + RT() * 0.45})`;
      g.drawImage(a, c * cw, rr * ch, cw, ch, -sz / 2, -sz * (ch / cw) / 2, sz, sz * (ch / cw)); g.restore();
    }
    const t = new THREE.CanvasTexture(out); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  });
  const crownGeo = (n, rx, ry, cy, card) => {
    const cards = [];
    for (let i = 0; i < n; i++) {
      const p = new THREE.PlaneGeometry(card, card); p.rotateX(RT() * Math.PI); p.rotateY(RT() * Math.PI); p.rotateZ(RT() * Math.PI);
      const u = RT() * 6.28, v = Math.acos(2 * RT() - 1), r = Math.cbrt(RT());
      p.translate(Math.sin(v) * Math.cos(u) * rx * r, cy + Math.cos(v) * ry * r, Math.sin(v) * Math.sin(u) * rx * r); cards.push(p);
    }
    const g = mergeGeometries(cards), pp = g.attributes.position, nn = g.attributes.normal, t = new THREE.Vector3();
    for (let i = 0; i < pp.count; i++) { t.set(pp.getX(i), (pp.getY(i) - cy) * 0.7, pp.getZ(i)).normalize(); nn.setXYZ(i, t.x, t.y, t.z); }
    return g;
  };
  const TREE_VARIANTS = [0, 1, 2].map(k => {
    const wood = [], h = 3.4 + k * 0.5;
    const tr = new THREE.CylinderGeometry(0.15, 0.28, h, 10); tr.translate(0, h / 2, 0); wood.push(tr);
    for (let i = 0; i < 6; i++) { const b = new THREE.CylinderGeometry(0.035, 0.09, 1.9, 6); b.translate(0, 0.95, 0); b.rotateZ(0.55 + RT() * 0.5); b.rotateY(i * 1.05 + RT()); b.translate(0, h - 0.9 + RT() * 0.9, 0); wood.push(b); }
    return { wood: mergeGeometries(wood), crown: crownGeo(mobile ? 55 : 85, 2.3 + k * 0.25, 1.9 + k * 0.2, h + 1.2, 1.6) };
  });
  const realTree = (x, z, s = 1) => {
    const v = TREE_VARIANTS[Math.floor(RT() * 3)], g = new THREE.Group();
    g.position.set(x, 0, z); g.scale.setScalar(s); g.rotation.y = RT() * 6.28;
    const w = new THREE.Mesh(v.wood, barkMat); w.castShadow = !mobile; g.add(w);
    const c = new THREE.Mesh(v.crown, leafMat); c.castShadow = !mobile; c.receiveShadow = true; g.add(c);
    outside.add(g); blob(outside, x, z, 2.4 * s);
  };
  const hedgeReal = (x, z, len, h = 0.95, d = 0.9) => {
    const base = new THREE.Mesh(new THREE.BoxGeometry(len - 0.3, h - 0.25, d - 0.3), new THREE.MeshStandardMaterial({ color: 0x1f3519, roughness: 1 }));
    base.position.set(x, (h - 0.25) / 2, z); outside.add(base);
    const cards = [];
    for (let i = 0; i < len * 9; i++) { const p = new THREE.PlaneGeometry(0.7, 0.7); p.rotateX(RT() * Math.PI); p.rotateY(RT() * Math.PI); p.translate((RT() - 0.5) * len, 0.15 + RT() * (h - 0.25), (RT() - 0.5) * d); cards.push(p); }
    const m = new THREE.Mesh(mergeGeometries(cards), hedgeMat); m.position.set(x, 0, z); m.castShadow = !mobile; outside.add(m); blob(outside, x, z, len * 0.4);
  };
  for (const sg of [-1, 1]) {
    for (const [x, z] of [[28, 10], [35, 15], [28.5, 22], [35, 28.5]]) realTree(sg * x, z, 0.95 + RT() * 0.3);
    for (const [x, z] of [[46, 2], [52, 12], [58, -2], [62, 10]]) realTree(sg * x, z, 1.05 + RT() * 0.3);
    for (let x = 14; x < 100; x += 13) if (!(sg > 0 && x < 30)) realTree(sg * x, 36.2, 0.9 + RT() * 0.25);
    for (let x = 6; x < 100; x += 14) realTree(sg * x, 53.4, 0.95 + RT() * 0.25);
    hedgeReal(sg * 19.2, 1.2, 17.0);
    for (const z of [14, 24]) hedgeReal(sg * 38.9, z, 6.5, 0.8, 0.7);
  }
  for (const [x, z] of [[-31, -8], [31, -8], [-36, -17], [36, -17]]) realTree(x, z, 1.2);
  leafCluster('LeafSet004', 3, 2, mobile ? 160 : 260, 62).then(t => { leafMat.map = t; leafMat.color.set(0xd8e0cc); leafMat.needsUpdate = true; }, e => console.warn('liście CC0:', e));
  leafCluster('LeafSet002', 3, 2, mobile ? 160 : 280, 70).then(t => { hedgeMat.map = t; hedgeMat.color.set(0xcfd8c2); hedgeMat.needsUpdate = true; }, e => console.warn('liście CC0:', e));
  if (!mobile) {   // kępy trawy na trawnikach (Poly Haven grass_bermuda_01, instancje)
    const tufts = [];
    for (const sg of [-1, 1]) {
      for (let i = 0; i < 700; i++) tufts.push({ x: sg * (24.3 + RT() * 14.4), y: 0.06, z: 6.3 + RT() * 25.4, ry: RT() * 6.28, s: 1.6 + RT() * 1.4 });
      for (let i = 0; i < 900; i++) tufts.push({ x: sg * (40.3 + RT() * 25.4), y: 0.06, z: -5.2 + RT() * 22.4, ry: RT() * 6.28, s: 1.6 + RT() * 1.4 });
    }
    instances(outside, 'grass_bermuda_01', tufts, { pick: /medium_(a|c|e)$/ }).catch(e => console.warn('model CC0:', e));
  }

  // latarnie, ławki, pomnik (modele CC0 z Poly Haven)
  {
    const warn = e => console.warn('model CC0:', e), sh = !mobile;
    const lamp = (x, z, ry = 0) => place(outside, 'street_lamp_01', { x, z, ry, s: 1.15, shadow: sh, fix: glowBulbs }).catch(warn);
    for (const [x, z] of [[-12, 11], [12, 11], [-24, 11], [24, 11], [-6, 26], [6, 26]]) lamp(x, z);
    for (let x = -88; x <= 88; x += 16) { lamp(x, 39.6, Math.PI); lamp(x + 8, 49.6, 0); }
    for (const sx of [-3.35, 3.35]) place(outside, 'street_lamp_02', { x: sx, y: 3.0, z: RZ, raw: true, s: 1.1, shadow: false, fix: glowBulbs }).catch(warn);
    place(outside, 'gothic_statue', { x: 0, y: 1.62, z: 19, s: 1.25, center: true, shadow: sh }).catch(warn);
    const BENCH_HIDE = /^(seat_bench|suspended_support_02|connector_.*)$/;
    const RLb = rng(61);
    for (const sg of [-1, 1]) for (const z of [12.5, 19, 25.5]) {
      if (z === 19 && sg < 0) continue;
      const bx = sg * 23.3, ry = sg > 0 ? -Math.PI / 2 : Math.PI / 2;
      place(outside, 'modular_street_seating', { x: bx, z, ry, s: 1, hide: BENCH_HIDE, center: true, shadow: sh }).catch(warn);
      blob(outside, bx, z, 1.3);
      for (const off of [-0.6, 0.65]) if (RLb() < 0.6) {
        const m = new THREE.Mesh(bakePerson(randomLook(RLb, { bag: null }), q => q.sitRelax()), PERSON_MAT);
        m.position.set(bx - sg * 0.08, 0.02, z + off * (sg > 0 ? 1 : -1)); m.rotation.y = ry; m.castShadow = sh; outside.add(m);
      }
    }
  }

  /* --------- otoczenie: kamienice i gmachy wokół placu (żeby nie było pustki) --------- */
  const CITY = { mats: new Map() };
  const plasterTints = [0xe8dcc4, 0xd9c7a5, 0xcdb79a, 0xe3d3b8, 0xc9c2b4, 0xd8c3a8, 0xbfae95, 0xe6e0d2, 0xd4b896, 0xc8b9a2];
  const tintMat = hex => { if (!CITY.mats.has(hex)) { const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(hex).multiplyScalar(0.62), roughness: 0.95 }); m.userData.worldUV = 2.6; CITY.mats.set(hex, m); } return CITY.mats.get(hex); };
  const shopMat = new THREE.MeshStandardMaterial({ color: 0x18120a, emissive: 0xffd9a8, emissiveIntensity: 1.25, roughness: 0.3 });
  const warmWin = new THREE.MeshStandardMaterial({ color: 0x1a1206, emissive: 0xffc27a, emissiveIntensity: 1.35, roughness: 0.35 });
  const coolWin = new THREE.MeshStandardMaterial({ color: 0x0f1622, emissive: 0xbcd2ff, emissiveIntensity: 0.55, roughness: 0.3 });
  const RC2 = rng(404);
  // kamienica w lokalnym układzie: front w z = 0 skierowany na +z, szerokość w wzdłuż x
  const tenement = (C, w, h, d, ox, oz, rot) => {
    const tint = tintMat(plasterTints[Math.floor(RC2() * plasterTints.length)]);
    const P2 = new Parts(), floors = Math.max(3, Math.floor((h - 1.2) / 3.4)), cols = Math.max(2, Math.floor(w / 2.7));
    P2.box(tint, w, h, d, 0, h / 2, -d / 2);
    P2.box(M.trim, w + 0.3, 0.45, 0.5, 0, h - 0.3, 0.12); P2.box(M.trim, w + 0.1, 0.18, 0.3, 0, 4.25, 0.08);
    P2.box(M.roof, w, 1.6, d - 1.4, 0, h + 0.8, -d / 2);
    const cw = w / cols;
    for (let c = 0; c < cols; c++) {
      const x = -w / 2 + cw * (c + 0.5);
      // parter: witryny sklepów albo brama
      if (RC2() < 0.72) { P2.plane(RC2() < 0.65 ? shopMat : M.glassDark, cw * 0.78, 2.6, x, 1.65, 0.02); P2.box(M.trim, cw * 0.86, 0.12, 0.14, x, 3.02, 0.06); }
      for (let f = 1; f < floors; f++) {
        const y = 1.2 + f * 3.4 + 1.1, r = RC2();
        P2.plane(r < 0.38 ? warmWin : r < 0.48 ? coolWin : M.glassDark, 1.15, 1.85, x, y, 0.02);
        P2.box(M.trim, 1.4, 0.12, 0.2, x, y + 1.02, 0.08); P2.box(M.trim, 1.45, 0.08, 0.28, x, y - 0.98, 0.1);
        P2.box(M.mullion, 0.05, 1.85, 0.04, x, y, 0.04);
      }
    }
    const g = new THREE.Group(); g.position.set(ox, 0, oz); g.rotation.y = rot; C.add(g);
    P2.build(g, { cast: false, receive: !mobile });
  };
  const row = (x0, x1, z, rot, seed, hMin = 15, hMax = 22, d = 12) => {
    for (let x = x0; x < x1;) { const w = 13 + RC2() * 10, h = hMin + RC2() * (hMax - hMin); const cx = x + w / 2;
      if (rot === 0) tenement(outside, w, h, d, cx, z, Math.PI); else tenement(outside, w, h, d, z, cx, rot);
      x += w + 0.05; }
  };
  row(-150, 150, 55.2, 0);                       // naprzeciwko, po drugiej stronie ulicy (fronty na -z)
  row(-60, 34, 68.5, -Math.PI / 2, 2, 17, 24);   // prawa pierzeja (fronty na -x)
  row(-60, 34, -68.5, Math.PI / 2, 3, 17, 24);   // lewa pierzeja (fronty na +x)
  for (const sg of [-1, 1]) tenement(outside, 40, 19, 30, sg * 50, -48, 0);   // gmachy kampusu za budynkiem
  tenement(outside, 52, 21, 26, 0, -66, 0);
  pbrTex([...CITY.mats.values()], 'plastered_wall', { rough: 1, normal: 0.8, color: null });

  // ludzie na placu — dwie współśrodkowe elipsy (bez przecięć) i studenci wchodzący do budynku
  const RL = rng(5);
  const person = (group, extra) => { const q = makePerson(randomLook(RL, extra), { shadows: !mobile }); group.add(q.root); blob(q.root, 0, 0, 0.42); return q; };
  const crowdOut = [], talkOut = [];
  const nA = mobile ? 4 : 7, nB = mobile ? 3 : 5;
  for (let i = 0; i < nA; i++) crowdOut.push({ who: person(outside), kind: 'ell', cx: 0, cz: 19, rx: 20, rz: 6, a: (i / nA) * Math.PI * 2, sp: 0.055, ph: i });
  for (let i = 0; i < nB; i++) crowdOut.push({ who: person(outside), kind: 'ell', cx: 0, cz: 19, rx: 15.5, rz: 3.8, a: (i / nB) * Math.PI * 2, sp: -0.07, ph: i + 3 });
  const entryA = makePath([[3, 0, 36], [0.9, 0, 6], [0.6, 0, 3.45], [0.5, 0.68, 1.75], [0.4, 0.68, 0.6]]);
  const entryB = makePath([[-24, 0, 31], [-1.2, 0, 6.5], [-0.6, 0, 3.45], [-0.5, 0.68, 1.75], [-0.4, 0.68, 0.6]]);
  for (let i = 0; i < (mobile ? 2 : 3); i++) crowdOut.push({ who: person(outside, { bag: 0x1f2430 }), kind: 'path', p: entryA, s: i * entryA.L / 3, v: 1.15, ph: i, hide: entryA.L - 1.4 });
  for (let i = 0; i < (mobile ? 1 : 2); i++) crowdOut.push({ who: person(outside), kind: 'path', p: entryB, s: i * entryB.L / 2 + 5, v: 1.05, ph: i + 7, hide: entryB.L - 1.4 });
  const group = (n, x, z, rot) => { for (let i = 0; i < n; i++) { const q = person(outside); const a = rot + (i / n) * Math.PI * 2; q.root.position.set(x + Math.cos(a) * 0.62, 0, z + Math.sin(a) * 0.62); q.root.rotation.y = Math.atan2(x - q.root.position.x, z - q.root.position.z); talkOut.push(q); } };
  group(3, -9, 8, 0.3); group(2, 10, 6.5, 2); group(2, 3.5, 4.6, 3);
  const walkE = makePath([[-95, 0, 37.0], [95, 0, 37.0]]), walkW = makePath([[95, 0, 38.5], [-95, 0, 38.5]]);
  for (let i = 0; i < (mobile ? 3 : 6); i++) crowdOut.push({ who: person(outside), kind: 'path', p: i % 2 ? walkW : walkE, s: (i * 61) % 190, v: 1.2 + (i % 3) * 0.12, ph: i * 2, hide: 1e9 });
  crowdOut.forEach((w, i) => animate(w.who, i)); talkOut.forEach((q, i) => animate(q, i + 3));
  // gwiazdy i niebo
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x040c1a) }, mid: { value: new THREE.Color(0x0d2443) }, bot: { value: new THREE.Color(0x1a3456) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying vec3 vP; void main(){ float h = vP.y; vec3 c = h > 0.0 ? mix(mid, top, smoothstep(0.0, 0.55, h)) : mix(mid, bot, smoothstep(0.0, -0.15, h)); gl_FragColor = vec4(c, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
  }));
  outside.add(sky);
  const starPos = new Float32Array(900);
  for (let i = 0; i < 300; i++) { const th = R() * Math.PI * 2, ph = 0.08 + R() * 1.3; starPos.set([Math.cos(th) * Math.cos(ph) * 380, Math.sin(ph) * 380, Math.sin(th) * Math.cos(ph) * 380], i * 3); }
  const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(starPos, 3)), new THREE.PointsMaterial({ color: 0xcfdaee, size: 1.4, sizeAttenuation: false, transparent: true, opacity: 0.75, fog: false }));
  outside.add(stars);
  // fotograficzne tło: nocne niebo nad miastem i zabudowa na horyzoncie (Poly Haven „Zwinger Night”, CC0)
  let bgOut = null;
  TL.loadAsync(new URL(`../assets/hdri/zwinger_night_${mobile ? 4 : 8}k_tonemapped.jpg`, import.meta.url).href).then(t => {
    t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; bgOut = t;
    sky.visible = false; stars.visible = false;
    try { if (isInside === false) { scene.background = bgOut; scene.fog.color.copy(BG_FOG); } } catch (e) { /* scena jeszcze się buduje */ }
  }, e => console.warn('tło CC0:', e));

  // światła zewnętrzne: księżyc, niebo, iluminacja fasady
  outside.add(new THREE.HemisphereLight(0x2b4a78, 0x0a1424, 0.7));
  const moon = new THREE.DirectionalLight(0xa9c0e4, 0.7); moon.position.set(-40, 60, 50);
  moon.castShadow = !mobile; moon.shadow.mapSize.set(2048, 2048);
  Object.assign(moon.shadow.camera, { left: -50, right: 50, top: 40, bottom: -30, near: 10, far: 200 }); moon.shadow.bias = -0.0005;
  outside.add(moon, moon.target);
  for (const x of [-20, -8, 8, 20, 0]) {
    const sp = new THREE.SpotLight(0xffd7a0, x === 0 ? 320 : 230, 70, 0.6, 0.9, 2);
    sp.position.set(x, 0.3, x === 0 ? 13 : 10); sp.target.position.set(x, x === 0 ? 14 : 11, 0);
    outside.add(sp, sp.target);
  }
  for (const s of [-1, 1]) { const pl = new THREE.PointLight(0xffc98a, 18, 12, 2); pl.position.set(s * 3, 3.4, 4.5); outside.add(pl); }

  /* ======================= WNĘTRZE ======================= */
  const inside = new THREE.Group(); inside.visible = false; scene.add(inside);
  const Q = new Parts();
  // podłoga, ściany, okna nocne
  Q.plane(M.floor, 64, 44, 0, 0, -20, -Math.PI / 2);
  Q.box(M.wall, 64, 7.4, 0.4, 0, 3.7, -42.2);
  for (const s of [-1, 1]) Q.box(M.wall, 0.4, 7.4, 44.4, s * 32.2, 3.7, -20);
  for (const s of [-1, 1]) Q.box(M.wall, 30.4, 7.4, 0.4, s * 16.8, 3.7, 0.2);
  Q.box(M.wall, 3.2, 2.4, 0.4, 0, 6.2, 0.2);
  for (const s of [-1, 1]) for (let x = 5.5; x < 31; x += 4.6) {
    Q.plane(M.nightWin, 1.9, 4.3, s * x, 3.5, -0.01, 0, Math.PI);
    Q.box(M.trim, 2.2, 0.12, 0.2, s * x, 5.7, -0.08); Q.box(M.trim, 2.3, 0.1, 0.3, s * x, 1.3, -0.12);
  }
  // sufit z otworem atrium, pasy światła
  Q.plane(M.ceil, 22, 44.4, -21.2, 7.4, -20, Math.PI / 2);
  Q.plane(M.ceil, 22, 44.4, 21.2, 7.4, -20, Math.PI / 2);
  Q.plane(M.ceil, 20.4, 24, 0, 7.4, -30, Math.PI / 2);
  for (const x of [-25, -15, 15, 25]) Q.box(M.strip, 0.22, 0.04, 40, x, 7.36, -21);
  for (const z of [-24, -30, -36]) Q.box(M.strip, 18, 0.04, 0.22, 0, 7.36, z);
  // atrium do góry + świetlik
  Q.box(M.wall, 20.4, 7.8, 0.3, 0, 11.3, -18.15);
  for (const s of [-1, 1]) {   // szklane ściany galerii piętra
    Q.plane(M.glass, 17.4, 7.2, s * 10.15, 11.0, -9.5, 0, Math.PI / 2);
    for (let z = -18.2; z <= -0.75; z += 2.175) Q.box(M.gold, 0.06, 7.2, 0.06, s * 10.15, 11.0, z);
    Q.box(M.wall, 0.3, 0.6, 17.4, s * 10.15, 14.9, -9.5); Q.box(M.gold, 0.09, 0.05, 17.4, s * 10.15, 8.45, -9.5);
  }
  Q.box(M.wall, 20.4, 7.8, 0.3, 0, 11.3, -0.85);
  Q.box(M.gold, 20.2, 0.05, 0.05, 0, 7.45, -17.95);
  for (const s of [-1, 1]) Q.box(M.gold, 0.05, 0.05, 17, s * 9.95, 7.45, -9.5);
  Q.plane(M.glow, 20, 17, 0, 15.2, -9.5, Math.PI / 2);
  for (let x = -10; x <= 10; x += 2.5) Q.box(M.gold, 0.06, 0.08, 17.2, x, 15.1, -9.5);
  for (let z = -18; z <= -1; z += 2.125) Q.box(M.gold, 20.2, 0.08, 0.06, 0, 15.1, z);

  // ściany szklane z ramami
  const glassWall = (x1, z1, x2, z2, gaps = [], h = 7.4) => {
    const alongX = z1 === z2, L = alongX ? x2 - x1 : z2 - z1;
    const at = (t, y, w, hh, d) => alongX ? Q.box(M.gold, w, hh, d, x1 + t, y, z1) : Q.box(M.gold, d, hh, w, x1, y, z1 + t);
    const segs = []; let cur = 0;
    for (const [a, b] of gaps) { segs.push([cur, a]); cur = b; }
    segs.push([cur, L]);
    for (const [a, b] of segs) {
      if (b - a < 0.05) continue;
      const mid = (a + b) / 2, w = b - a;
      if (alongX) Q.plane(M.glass, w, h, x1 + mid, h / 2, z1); else Q.plane(M.glass, w, h, x1, h / 2, z1 + mid, 0, Math.PI / 2);
      for (let t = a; t <= b + 0.01; t += Math.max(1, (b - a) / Math.max(1, Math.round((b - a) / 2.4)))) at(t, h / 2, 0.05, h, 0.06);
    }
    at(L / 2, 0.04, Math.abs(L), 0.08, 0.08);
    at(L / 2, h - 0.04, Math.abs(L), 0.08, 0.08);
  };
  // gabinet
  glassWall(-12, -15, -12, -2, [[6, 8]]);
  glassWall(-31.9, -15, -12, -15);
  glassWall(-31.9, -2, -12, -2);
  // sala konferencyjna
  glassWall(-31.9, -20, -4, -20, [[20.9, 22.9]]);
  glassWall(-4, -42, -4, -20, [[18, 21]]);
  // pracownia AI
  glassWall(4, -20, 31.9, -20, [[5, 7]]);
  glassWall(4, -42, 4, -20, [[18, 21]]);
  // sala zespołu
  glassWall(12, -15, 12, -2, [[5.5, 7.5]]);
  glassWall(12, -15, 31.9, -15);
  glassWall(12, -2, 31.9, -2);

  // --- gabinet kierownika ---
  // biurko gabinetowe z szafkami, wstawką ze skóry i złotym obrzeżem
  const walnut = new THREE.MeshStandardMaterial({ color: 0x5b3d27, roughness: 0.42 });
  const greenLeather = new THREE.MeshStandardMaterial({ color: 0x2f4a3a, roughness: 0.55 });
  Q.plane(M.rug, 5.2, 6.2, -27.0, 0.01, -9, -Math.PI / 2);
  Q.box(walnut, 1.15, 0.07, 2.5, -27.2, 0.78, -9);
  Q.box(greenLeather, 0.8, 0.008, 1.7, -27.25, 0.818, -9);
  Q.box(M.gold, 1.17, 0.02, 0.02, -27.2, 0.815, -10.25); Q.box(M.gold, 1.17, 0.02, 0.02, -27.2, 0.815, -7.75); Q.box(M.gold, 0.02, 0.02, 2.52, -26.62, 0.815, -9);
  for (const dz of [-0.92, 0.92]) { Q.box(walnut, 1.05, 0.74, 0.62, -27.2, 0.37, -9 + dz); for (const dy of [0.2, 0.45, 0.66]) Q.box(M.gold, 0.02, 0.02, 0.14, -26.66, dy, -9 + dz); }
  Q.box(walnut, 0.05, 0.62, 1.3, -26.72, 0.45, -9);
  // biblioteczna drabinka i zwieńczenie regałów
  Q.box(M.gold, 0.5, 0.08, 10.2, -31.45, 4.63, -8.5);
  for (const dz of [-0.24, 0.24]) Q.box(M.woodDark, 0.05, 3.6, 0.05, -30.95, 1.8, -12.4 + dz);
  for (let y = 0.3; y < 3.5; y += 0.32) Q.box(M.gold, 0.04, 0.03, 0.5, -30.95, y, -12.4);
  Q.box(M.woodDark, 0.5, 4.6, 10, -31.5, 2.3, -8.5);
  const RB = rng(3);
  for (let sy = 0; sy < 5; sy++) {
    const y = 0.45 + sy * 0.9;
    Q.box(M.wood, 0.5, 0.05, 9.8, -31.4, y - 0.03, -8.5);
    for (let z = -13.2; z < -3.9;) {
      const t = 0.08 + RB() * 0.1, hgt = 0.5 + RB() * 0.25, c = RB();
      const mat = c < 0.45 ? M.navy : c < 0.7 ? M.trim : c < 0.85 ? M.gold : M.woodDark;
      Q.box(mat, 0.34, hgt, t, -31.35, y + hgt / 2, z + t / 2); z += t + 0.01;
      if (RB() < 0.05) z += 0.5;
    }
  }

  // --- sala konferencyjna ---
  Q.box(M.stone, 15, 0.45, 4, -18, 0.225, -39.8);
  Q.box(M.wood, 0.7, 1.1, 0.5, -23, 0.45 + 0.55, -38.6); Q.box(M.gold, 0.74, 0.04, 0.54, -23, 1.57, -38.6);
  Q.box(M.navy, 10.6, 5, 0.1, -18, 3.9, -41.9);

  // --- pracownia AI ---
  Q.plane(M.labFloor, 27.9, 22, 17.95, 0.012, -31, -Math.PI / 2);
  Q.cyl(M.stone, 1.3, 1.5, 0.7, 18, 0.35, -31, 40);
  for (const [x, z, r] of [[7.5, -36.5, 0], [7.5, -26, 0], [29, -36.5, Math.PI], [29, -26, Math.PI]]) {
    Q.box(M.stone, 1.2, 0.07, 2.6, x, 0.76, z);
    Q.box(M.stone, 1.1, 0.74, 0.08, x, 0.37, z - 1.2); Q.box(M.stone, 1.1, 0.74, 0.08, x, 0.37, z + 1.2);
    const mx = x + (r ? -0.35 : 0.35);
    Q.box(M.navy, 0.05, 0.62, 1.1, mx, 1.15, z); Q.plane(M.screenOn, 1.0, 0.54, mx + (r ? -0.03 : 0.03), 1.15, z, 0, r ? -Math.PI / 2 : Math.PI / 2);
  }

  // --- sala zespołu ---
  Q.box(M.wood, 7.6, 0.07, 2.4, 21.2, 0.76, -8.5);
  for (const dx of [-3.3, 3.3]) Q.box(M.gold, 0.08, 0.72, 1.6, 21.2 + dx, 0.37, -8.5);
  Q.box(M.navy, 0.1, 3, 5.4, 31.75, 2.6, -8.5);

  // --- recepcja ---
  Q.box(M.stone, 0.8, 1.1, 4.2, 8.3, 0.55, -4.5);
  Q.box(M.gold, 0.9, 0.05, 4.3, 8.3, 1.13, -4.5);
  Q.box(M.navy, 0.2, 3.8, 5.4, 9.75, 1.9, -4.5);

  // --- atrium ---
  Q.cyl(M.stone, 1.25, 1.35, 0.9, 0, 0.45, -10, 48);
  for (const a of [0.8, 2.37]) Q.box(M.stone, 2.2, 0.42, 0.6, Math.cos(a) * 5.4, 0.21, -10 + Math.sin(a) * 5.4, -a + Math.PI / 2);
  Q.box(M.navy, 64, 0.14, 0.05, 0, 0.07, -41.97);
  for (const sg of [-1, 1]) { Q.box(M.navy, 0.05, 0.14, 44, sg * 31.97, 0.07, -20); Q.box(M.navy, 30.4, 0.14, 0.05, sg * 16.8, 0.07, -0.03); }
  Q.build(inside);

  // złote okręgi w posadzce
  for (const [r1, r2] of [[2.9, 3.0], [4.4, 4.45]]) { const ring = new THREE.Mesh(new THREE.RingGeometry(r1, r2, 96), M.gold); ring.rotation.x = -Math.PI / 2; ring.position.set(0, 0.015, -10); inside.add(ring); }
  for (let k = 0; k < 16; k++) { const ray = new THREE.Mesh(new THREE.PlaneGeometry(k % 2 ? 0.03 : 0.06, 1.4), M.gold); ray.rotation.x = -Math.PI / 2; ray.rotation.z = (k / 16) * Math.PI * 2; const a = (k / 16) * Math.PI * 2; ray.position.set(Math.sin(a) * 3.72, 0.016, -10 - Math.cos(a) * 3.72); ray.rotation.order = 'YXZ'; ray.rotation.set(-Math.PI / 2, 0, 0); ray.rotateZ(-a); inside.add(ray); }
  const roomFloor = (tex, w, d, x, z, rx, ry, rough) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: tiled(tex.clone(), rx, ry), roughness: rough })); m.material.map.needsUpdate = true; m.rotation.x = -Math.PI / 2; m.position.set(x, 0.006, z); m.receiveShadow = true; inside.add(m); return m; };
  const gabFloor = roomFloor(planks, 19.9, 13, -21.95, -8.5, 19.9 / 4, 13 / 4, 0.55);
  const teamFloor = roomFloor(planks, 19.9, 13, 21.95, -8.5, 19.9 / 4, 13 / 4, 0.55);
  const confFloor = roomFloor(carpet, 27.9, 22, -17.95, -31, 27.9 / 2, 22 / 2, 0.95);
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 5.6), M.gold); strip.rotation.x = -Math.PI / 2; strip.position.set(0, 0.015, -2.5); inside.add(strip);

  // waga (rzeźba w atrium) — nawiązanie do logo CPNT; każdy element połączony z sąsiednim
  const scales = new THREE.Group(); scales.position.set(0, 0.9, -10); inside.add(scales);
  const goldDS = M.gold.clone(); goldDS.side = THREE.DoubleSide;
  const UP = new THREE.Vector3(0, 1, 0);
  const part = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; };
  const rod = (a, b, r) => { const d = new THREE.Vector3().subVectors(b, a); const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 6), M.gold); m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(UP, d.normalize()); return m; };
  const PIV = 3.32;
  scales.add(part(new THREE.CylinderGeometry(0.5, 0.58, 0.12, 40), M.gold, 0, 0.06, 0));
  scales.add(part(new THREE.CylinderGeometry(0.2, 0.32, 0.24, 32), M.gold, 0, 0.24, 0));
  scales.add(part(new THREE.CylinderGeometry(0.065, 0.095, PIV - 0.3, 20), M.gold, 0, 0.3 + (PIV - 0.3) / 2, 0));
  const hub = part(new THREE.CylinderGeometry(0.1, 0.1, 0.26, 20), M.gold, 0, PIV, 0); hub.rotation.x = Math.PI / 2; scales.add(hub);
  scales.add(part(new THREE.ConeGeometry(0.075, 0.26, 16), M.gold, 0, PIV + 0.2, 0));
  scales.add(part(new THREE.SphereGeometry(0.075, 16, 12), M.gold, 0, PIV + 0.36, 0));
  const beam = new THREE.Group(); beam.position.y = PIV; scales.add(beam);
  beam.add(part(new THREE.BoxGeometry(3.3, 0.07, 0.07), M.gold, 0, 0, 0));
  const pans = [];
  for (const s of [-1, 1]) {
    beam.add(part(new THREE.SphereGeometry(0.06, 12, 10), M.gold, s * 1.65, 0, 0));
    const hang = new THREE.Group(); hang.position.x = s * 1.6; beam.add(hang);
    hang.add(part(new THREE.TorusGeometry(0.05, 0.013, 8, 20), M.gold, 0, -0.08, 0));
    const A = new THREE.Vector3(0, -0.13, 0);
    for (const a of [0, 2.094, 4.189]) hang.add(rod(A, new THREE.Vector3(Math.cos(a) * 0.49, -1.285, Math.sin(a) * 0.49), 0.011));
    const bowl = new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(0.25, 0.01), new THREE.Vector2(0.42, 0.045), new THREE.Vector2(0.5, 0.1)], 40);
    hang.add(part(bowl, goldDS, 0, -1.385, 0));
    const lip = part(new THREE.TorusGeometry(0.5, 0.014, 8, 48), M.gold, 0, -1.285, 0); lip.rotation.x = Math.PI / 2; hang.add(lip);
    pans.push(hang);
  }
  scales.traverse(o => { if (o.isMesh) o.castShadow = true; });
  const pCount = mobile ? 140 : 280, pPos = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) { const a = R() * Math.PI * 2, r = 1.6 + R() * 2; pPos.set([Math.cos(a) * r, 1 + R() * 4.6, Math.sin(a) * r], i * 3); }
  const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pPos, 3)), new THREE.PointsMaterial({ color: 0xf2c56c, size: 0.06, transparent: true, opacity: 0.85 }));
  dust.position.set(0, 0, -10); inside.add(dust);

  // ekrany z treścią
  const screenTex = canvasTex(1600, 760, (g, w, h) => {
    g.fillStyle = '#0b305a'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(201,162,74,.35)'; g.lineWidth = 2; g.strokeRect(40, 40, w - 80, h - 80);
    drawScales(g, 170, 190, 120, '#d6a84e');
    g.fillStyle = '#d6a84e'; g.font = '600 30px Inter, sans-serif'; g.letterSpacing = '6px'; g.fillText('SEMINARIUM  ·  12.02.2027', 290, 170); g.letterSpacing = '0px';
    g.fillStyle = '#ffffff'; g.font = '500 96px "Playfair Display", Georgia, serif'; g.fillText('AI Act w praktyce', 290, 280);
    g.fillStyle = '#c3d1e3'; g.font = 'italic 500 40px "Playfair Display", Georgia, serif'; g.fillText('Obowiązki dostawców systemów wysokiego ryzyka', 290, 350);
    g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(290, 450, 1180, 2);
    g.fillStyle = '#ffffff'; g.font = '500 32px Inter, sans-serif';
    ['10:00   Otwarcie — Centrum Prawa Nowych Technologii', '10:30   Klasyfikacja systemów AI', '12:00   Dokumentacja i nadzór człowieka', '13:30   Dyskusja z praktykami'].forEach((t, i) => g.fillText(t, 290, 520 + i * 52));
  });
  const slide = (tag, title, sub, lines) => canvasTex(1600, 760, (g, w, h) => {
    g.fillStyle = '#0b305a'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(201,162,74,.35)'; g.lineWidth = 2; g.strokeRect(40, 40, w - 80, h - 80);
    drawScales(g, 170, 190, 120, '#d6a84e');
    g.fillStyle = '#d6a84e'; g.font = '600 30px Inter, sans-serif'; g.letterSpacing = '6px'; g.fillText(tag, 290, 170); g.letterSpacing = '0px';
    g.fillStyle = '#ffffff'; g.font = '500 88px "Playfair Display", Georgia, serif'; g.fillText(title, 290, 275);
    g.fillStyle = '#c3d1e3'; g.font = 'italic 500 40px "Playfair Display", Georgia, serif'; g.fillText(sub, 290, 345);
    g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(290, 450, 1180, 2);
    g.font = '400 33px Inter, sans-serif'; lines.forEach((t, i) => { g.fillStyle = '#d6a84e'; g.fillRect(290, 509 + i * 56, 18, 3); g.fillStyle = '#ffffff'; g.fillText(t, 326, 520 + i * 56); });
  });
  const slides = [screenTex,
    slide('KLASYFIKACJA  ·  ART. 6', 'Kiedy system AI jest', 'wysokiego ryzyka? Załącznik III i produkty regulowane', ['Biometria · infrastruktura krytyczna · edukacja', 'Zatrudnienie · dostęp do usług · wymiar sprawiedliwości', 'Wyjątek z art. 6 ust. 3 — wąskie zadania proceduralne']),
    slide('DYSKUSJA  ·  13:30', 'Pytania z sali', 'Prawnicy, inżynierowie i studenci przy jednym stole', ['Jak dokumentować dane treningowe?', 'Kto odpowiada za nadzór człowieka?', 'Jak przygotować organizację na audyt?'])];
  const confScreen = new THREE.Mesh(new THREE.PlaneGeometry(10, 4.75), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }));
  confScreen.position.set(-18, 3.9, -41.84); inside.add(confScreen);

  const brandTex = canvasTex(1200, 840, (g, w, h) => {
    g.fillStyle = '#0b305a'; g.fillRect(0, 0, w, h);
    drawScales(g, w / 2, 260, 200, '#d6a84e');
    g.textAlign = 'center'; g.fillStyle = '#ffffff'; g.font = '500 70px "Playfair Display", Georgia, serif';
    g.fillText('Centrum Prawa', w / 2, 520); g.fillText('Nowych Technologii', w / 2, 600);
    g.fillStyle = '#d6a84e'; g.font = '600 28px Inter, sans-serif'; g.fillText('WYDZIAŁ PRAWA I ADMINISTRACJI  ·  UW', w / 2, 690);
  });
  const brand = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.22), new THREE.MeshStandardMaterial({ map: brandTex, roughness: 0.6, emissive: 0xffffff, emissiveMap: brandTex, emissiveIntensity: 0.25 }));
  brand.position.set(9.63, 2.1, -4.5); brand.rotation.y = -Math.PI / 2; inside.add(brand);

  const teamTex = canvasTex(1200, 660, (g, w, h) => {
    g.fillStyle = '#0b305a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d6a84e'; g.font = '600 30px Inter, sans-serif'; g.fillText('ZESPÓŁ CPNT', 80, 120);
    g.fillStyle = '#ffffff'; g.font = '500 76px "Playfair Display", Georgia, serif'; g.fillText('prawo × technologia', 80, 230);
    const names = ['Prof. dr hab. Adam Bosiacki', 'Dr Małgorzata Wilińska', 'Dr Dariusz Mańka', 'Karol Gajos', 'Dariusz Wandel'];
    g.font = '400 34px Inter, sans-serif'; g.fillStyle = '#c3d1e3'; names.forEach((n, i) => g.fillText(n, 80, 330 + i * 56));
  });
  const teamScreen = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 2.86), new THREE.MeshBasicMaterial({ map: teamTex, toneMapped: false }));
  teamScreen.position.set(31.68, 2.6, -8.5); teamScreen.rotation.y = -Math.PI / 2; inside.add(teamScreen);

  // pracownia AI: rdzeń, pierścienie, panele
  const core = new THREE.Group(); core.position.set(18, 2.9, -31); inside.add(core);
  core.add(new THREE.Mesh(new THREE.SphereGeometry(0.62, 32, 24), new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xbad4ff, emissiveIntensity: 2.4 })));
  const ico = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1.45, 1)), new THREE.LineBasicMaterial({ color: 0xe2b65e })); core.add(ico);
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.03, 8, 120), M.gold); ring1.rotation.x = Math.PI / 2; core.add(ring1);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.02, 8, 120), M.gold); ring2.rotation.set(1.1, 0.4, 0); core.add(ring2);
  const panelDefs = [
    ['AI ACT', 'Art. 6 · Klasyfikacja', 'bars'], ['RYZYKO', 'System wysokiego ryzyka?', 'gauge'], ['RODO', 'Ocena skutków · DPIA', 'lines'],
    ['B+R', 'Komercjalizacja wyników', 'bars'], ['NADZÓR', 'Człowiek w pętli decyzji', 'lines'], ['DANE', 'Jakość i źródła danych', 'gauge'],
  ];
  const BRAIN = new THREE.Vector3(18, 2.9, -31);
  const panels = panelDefs.map(([tag, title, kind], i) => {
    const tex = canvasTex(640, 400, (g, w, h) => {
      g.fillStyle = 'rgba(11,48,90,0.9)'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(214,168,78,.85)'; g.lineWidth = 3; g.strokeRect(6, 6, w - 12, h - 12);
      g.fillStyle = '#d6a84e'; g.font = '600 26px Inter, sans-serif'; g.fillText(tag, 34, 58);
      g.fillStyle = '#ffffff'; g.font = '500 36px "Playfair Display", Georgia, serif'; g.fillText(title, 34, 112);
      g.fillStyle = 'rgba(214,168,78,.85)';
      if (kind === 'bars') for (let b = 0; b < 8; b++) { const hh = 40 + ((b * 37) % 140); g.fillRect(40 + b * 68, 360 - hh, 40, hh); }
      if (kind === 'lines') for (let l = 0; l < 7; l++) { g.fillStyle = l % 3 ? 'rgba(195,209,227,.55)' : 'rgba(214,168,78,.85)'; g.fillRect(40, 170 + l * 28, 120 + ((l * 97) % 400), 10); }
      if (kind === 'gauge') { g.lineWidth = 18; g.strokeStyle = 'rgba(195,209,227,.25)'; g.beginPath(); g.arc(w / 2, 330, 130, Math.PI, 0); g.stroke(); g.strokeStyle = '#d6a84e'; g.beginPath(); g.arc(w / 2, 330, 130, Math.PI, Math.PI * 1.72); g.stroke(); }
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.5), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.95, toneMapped: false, depthWrite: false }));
    m.userData = { a0: (i / panelDefs.length) * Math.PI * 2, y0: 2.5 + (i % 3) * 0.75, r: 4.4 + (i % 2) * 0.5 };
    inside.add(m); return m;
  });
  // połączenia rdzeń–ekrany i ekran–ekran, impulsy, neurony
  const nP = panels.length;
  const linkPos = new Float32Array(nP * 4 * 3);
  const links = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(linkPos, 3)), new THREE.LineBasicMaterial({ color: 0xe2b65e, transparent: true, opacity: 0.6 }));
  links.frustumCulled = false; inside.add(links);
  const pulseMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.0, 1.2), toneMapped: false });
  const pulses = [];
  for (let i = 0; i < nP * 2; i++) { const q = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), pulseMat); inside.add(q); pulses.push(q); }
  const nN = mobile ? 220 : 520, nPos = new Float32Array(nN * 3), nCol = new Float32Array(nN * 3), cA = new THREE.Color(0x9cc0ff), cB = new THREE.Color(0xf2c56c);
  for (let i = 0; i < nN; i++) {
    const u = R() * 2 - 1, th = R() * Math.PI * 2, rr = 1.7 + R() * 2.1, q = Math.sqrt(1 - u * u);
    nPos.set([Math.cos(th) * q * rr, u * rr * 0.75, Math.sin(th) * q * rr], i * 3);
    const c = R() < 0.65 ? cA : cB; nCol.set([c.r, c.g, c.b], i * 3);
  }
  const neurons = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(nPos, 3)).setAttribute('color', new THREE.BufferAttribute(nCol, 3)), new THREE.PointsMaterial({ size: 0.055, vertexColors: true, transparent: true, opacity: 0.9 }));
  neurons.position.copy(BRAIN); inside.add(neurons);
  const tmpV = new THREE.Vector3();

  // ludzie, krzesła, rośliny i drobiazgi we wnętrzu
  const RI = rng(17);
  const addChair = (x, z, ry, slug = 'dining_chair_02', y = 0) => { const m = new THREE.Mesh(CHAIR, M.fabric); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true; inside.add(m);
    place(inside, slug, { x, y, z, ry, center: true, shadow: !mobile }).then(() => { m.visible = false; }, e => console.warn('model CC0:', e)); };
  const sit = (x, z, ry, look, y = 0) => { const m = new THREE.Mesh(bakePerson(look || randomLook(RI), q => (y < 0 ? q.sitRelax() : q.sit())), PERSON_MAT); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = !mobile; inside.add(m); blob(inside, x, z, 0.5, Math.max(0, y) + 0.02); return m; };
  const stand = (x, z, ry, look) => { const q = makePerson(look || randomLook(RI), { shadows: !mobile }); q.root.position.set(x, 0, z); q.root.rotation.y = ry; inside.add(q.root); blob(q.root, 0, 0, 0.42); return q; };
  const potMat = new THREE.MeshStandardMaterial({ color: 0x2c3038, roughness: 0.35, metalness: 0.1 });
  const potGeo = new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(0.24, 0), new THREE.Vector2(0.3, 0.06), new THREE.Vector2(0.33, 0.55), new THREE.Vector2(0.35, 0.58), new THREE.Vector2(0.31, 0.58), new THREE.Vector2(0.3, 0.52), new THREE.Vector2(0, 0.52)], 32);
  const PLANT_VAR = { tree: ['pachira_aquatica_01', ['a', 'b', 'c', 'd'], 1.0], leafy: ['calathea_orbifolia_01', ['a', 'b', 'c', 'd', 'e'], 1.9] };
  const addPlantIn = (kind, x, z, sc = 1, y = 0) => {
    if (PLANT_VAR[kind] && !mobile) {
      const [slug, vars, ps] = PLANT_VAR[kind], v = vars[Math.floor(RI() * vars.length)], ph = (kind === 'tree' ? 0.58 : 0.4) * sc;
      const pot = new THREE.Mesh(potGeo, potMat); pot.position.set(x, y, z); pot.scale.set(sc * (kind === 'tree' ? 1 : 0.75), ph / 0.58, sc * (kind === 'tree' ? 1 : 0.75)); pot.castShadow = true; inside.add(pot);
      if (y === 0) blob(inside, x, z, 0.5 * sc);
      const hide = new RegExp(`_(${vars.filter(q => q !== v).join('|')})$`);
      place(inside, slug, { x, y: y + ph - 0.04, z, ry: RI() * 6.28, s: ps * sc, hide, center: true, shadow: !mobile }).catch(e => console.warn('model CC0:', e));
      return pot;
    } const m = new THREE.Mesh(plantGeo(kind, RI), PLANT_MAT); m.position.set(x, y, z); m.scale.setScalar(sc); m.rotation.y = RI() * 6; m.castShadow = !mobile && kind !== 'hanging'; inside.add(m); if (kind !== 'hanging') blob(inside, x, z, ({ tree: 0.85, leafy: 0.55, grass: 0.75 }[kind] || 0.6) * sc * 1.25, y + 0.02); return m; };
  const LAPTOP = furnitureGeo('laptop'), CUP = furnitureGeo('cup');
  const Q2 = new Parts();
  const thing = (geo, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, PERSON_MAT); m.position.set(x, y, z); m.rotation.y = ry; inside.add(m); return m; };
  const seated = [];

  // gabinet: fotel kierownika, profesor, goście, biblioteka, kącik rozmów
  const leather = new THREE.MeshStandardMaterial({ color: 0x4a2a1c, roughness: 0.4 });
  const marble = new THREE.MeshStandardMaterial({ color: 0xf2efe8, roughness: 0.28 });
  {
    const ch = new THREE.Group(); ch.position.set(-28.35, 0, -9); ch.rotation.y = Math.PI / 2; inside.add(ch);
    const cp = new Parts();
    cp.box(leather, 0.64, 0.13, 0.6, 0, 0.5, 0); cp.box(leather, 0.66, 0.95, 0.14, 0, 1.02, -0.3); cp.box(leather, 0.58, 0.18, 0.16, 0, 1.55, -0.32);
    for (const sx of [-0.36, 0.36]) { cp.box(leather, 0.1, 0.22, 0.56, sx, 0.66, 0); cp.box(M.gold, 0.04, 0.2, 0.04, sx, 0.47, 0.18); }
    cp.cyl(M.gold, 0.05, 0.05, 0.36, 0, 0.27, 0, 10);
    for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; cp.box(M.gold, 0.06, 0.04, 0.34, Math.sin(a) * 0.17, 0.06, Math.cos(a) * 0.17, a); }
    cp.build(ch); blob(inside, -28.35, -9, 0.6);
  }
  seated.push(sit(-28.32, -9, Math.PI / 2, randomLook(RI, { hair: 0xb9b6b0, shirt: 0x0b305a, pants: 0x1f2430, suit: 0x8a1f2b, bag: null, long: false, sleeves: true }), 0.05));
  addChair(-25.85, -9.6, -Math.PI / 2, 'GreenChair_01'); addChair(-25.85, -8.4, -Math.PI / 2, 'GreenChair_01');
  seated.push(sit(-25.85, -8.4, -Math.PI / 2, randomLook(RI, { bag: null })));
  const gabAssistant = stand(-25.6, -11.4, -2.2, randomLook(RI, { bag: null, shirt: 0xf1ece2, suit: 0x0b305a }));
  // na biurku: lampka bankierska, książki, dokumenty, przybornik, wizytownik, laptop, kubki
  const deskSet = [];
  const dg = (g, x, y, z, hex, ry = 0) => { g.rotateY(ry); g.translate(x, y, z); deskSet.push(tintGeo(g, hex)); };
  dg(new THREE.CylinderGeometry(0.08, 0.1, 0.03, 16), -27.55, 0.835, -10.0, 0xd6a84e); dg(new THREE.CylinderGeometry(0.012, 0.012, 0.32, 8), -27.55, 0.99, -10.0, 0xd6a84e);
  const shade = new THREE.CylinderGeometry(0.11, 0.11, 0.3, 16, 1, false, 0, Math.PI); shade.rotateZ(Math.PI / 2); dg(shade, -27.5, 1.15, -10.0, 0x1f5a3a, Math.PI / 2);
  [[0x0b305a, 0.06], [0x8a1f2b, 0.05], [0xd9cfbf, 0.055], [0x2f4a3a, 0.045]].forEach(([c, h], i) => dg(new THREE.BoxGeometry(0.24, h, 0.34), -27.0, 0.82 + 0.03 + i * 0.055, -7.95, c, (i % 2 ? 0.1 : -0.08)));
  dg(new THREE.BoxGeometry(0.34, 0.02, 0.48), -27.3, 0.83, -8.55, 0xfaf7f0, 0.08); dg(new THREE.BoxGeometry(0.005, 0.022, 0.46), -27.3, 0.835, -8.55, 0x8a6b4a, 0.08);
  for (let k = 0; k < 3; k++) dg(new THREE.BoxGeometry(0.22, 0.003, 0.3), -26.95, 0.825 + k * 0.004, -9.55, 0xffffff, 0.05 * k);
  dg(new THREE.CylinderGeometry(0.04, 0.04, 0.1, 12), -26.85, 0.87, -10.15, 0x2b2f36);
  for (let k = 0; k < 3; k++) dg(new THREE.CylinderGeometry(0.005, 0.005, 0.14, 5), -26.85 + (k - 1) * 0.012, 0.94, -10.15, [0xd6a84e, 0x0b305a, 0x111111][k]);
  dg(new THREE.BoxGeometry(0.04, 0.07, 0.34), -26.7, 0.855, -9.0, 0x0b305a); dg(new THREE.BoxGeometry(0.045, 0.012, 0.35), -26.69, 0.895, -9.0, 0xd6a84e);
  inside.add(new THREE.Mesh(mergeGeometries(deskSet), PERSON_MAT));
  thing(LAPTOP, -27.55, 0.82, -9.3, -Math.PI / 2); thing(CUP, -27.0, 0.82, -10.05); thing(CUP, -26.85, 0.82, -8.2);
  const deskLamp = new THREE.PointLight(0xffd59a, 6, 4, 2); deskLamp.position.set(-27.5, 1.05, -10.0); inside.add(deskLamp);
  // mosiężna lampa wisząca nad biurkiem
  { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 4.4, 5), M.gold); c.position.set(-27.2, 5.2, -9); inside.add(c);
    const sh = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.34, 28, 1, true), goldDS); sh.position.set(-27.2, 2.85, -9); inside.add(sh);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.9, 1.4), toneMapped: false })); b.position.set(-27.2, 2.72, -9); inside.add(b);
    const pl = new THREE.PointLight(0xffd9a0, 14, 7, 2); pl.position.set(-27.2, 2.5, -9); inside.add(pl); }
  // flagi Polski i UE
  const euTex = canvasTex(300, 200, (g, w, h) => { g.fillStyle = '#003399'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffcc00'; for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; const x = w / 2 + Math.cos(a) * 62, y = h / 2 + Math.sin(a) * 62; g.beginPath(); for (let q = 0; q < 10; q++) { const r = q % 2 ? 4 : 10, b = -Math.PI / 2 + q * Math.PI / 5; g.lineTo(x + Math.cos(b) * r, y + Math.sin(b) * r); } g.fill(); } });
  const plTex = canvasTex(300, 200, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h / 2); g.fillStyle = '#dc143c'; g.fillRect(0, h / 2, w, h / 2); });
  [[-30.95, -14.35, plTex], [-30.25, -14.55, euTex]].forEach(([x, z, tex], i) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 2.7, 8), M.gold); pole.position.set(x, 1.35, z); inside.add(pole);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), M.gold); tip.position.set(x, 2.74, z); inside.add(tip);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.06, 16), M.gold); base.position.set(x, 0.03, z); inside.add(base);
    const fg = new THREE.PlaneGeometry(0.9, 0.6, 10, 1); const pos = fg.attributes.position; for (let k = 0; k < pos.count; k++) pos.setZ(k, Math.sin(pos.getX(k) * 9 + i) * 0.035); fg.computeVertexNormals();
    const flag = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.8 }));
    flag.position.set(x + 0.46, 2.38, z + 0.02); flag.rotation.set(0, i ? 0.35 : 0.55, 0); inside.add(flag);
  });
  // globus na stojaku
  { const gl = new THREE.Group(); gl.position.set(-24.6, 0, -13.7); inside.add(gl);
    const gt = canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#2c5674'; g.fillRect(0, 0, w, h); g.fillStyle = '#d2bc86'; for (let k = 0; k < 26; k++) { g.beginPath(); g.ellipse(Math.random() * w, 40 + Math.random() * 170, 14 + Math.random() * 40, 8 + Math.random() * 26, Math.random() * 3, 0, 6.3); g.fill(); } g.strokeStyle = 'rgba(255,255,255,.25)'; for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } });
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.3, 32, 20), new THREE.MeshStandardMaterial({ map: gt, roughness: 0.4 })); globe.position.y = 1.02; globe.rotation.z = 0.41; gl.add(globe); gl.userData.globe = globe;
    const mer = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.012, 8, 48), M.gold); mer.position.y = 1.02; mer.rotation.z = 0.41; gl.add(mer);
    for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2; const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.78, 6), walnut); leg.position.set(Math.cos(a) * 0.14, 0.38, Math.sin(a) * 0.14); leg.rotation.set(Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2); gl.add(leg); }
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.05, 0.08, 12), M.gold); cup.position.y = 0.74; gl.add(cup);
    blob(inside, -24.6, -13.7, 0.4); var globeRef = globe; }
  // kredens przy tylnej ścianie i popiersie na postumencie
  { const kp = new Parts(); kp.box(walnut, 4.6, 0.8, 0.48, -20.6, 0.4, -14.62); kp.box(M.gold, 4.62, 0.02, 0.5, -20.6, 0.81, -14.62);
    for (const dx of [-1.6, 0, 1.6]) kp.box(M.gold, 0.02, 0.2, 0.02, -20.6 + dx + 0.2, 0.45, -14.37);
    const RK = rng(41); for (let x = -22.6; x < -21.2;) { const w = 0.07 + RK() * 0.05, h = 0.24 + RK() * 0.1; kp.box(RK() < 0.5 ? M.navy : RK() < 0.5 ? M.trim : M.woodDark, w, h, 0.2, x, 0.82 + h / 2, -14.62); x += w + 0.01; }
    kp.cyl(marble, 0.26, 0.3, 1.1, -17.4, 0.55, -14.1, 24); kp.box(marble, 0.62, 0.06, 0.62, -17.4, 1.13, -14.1);
    kp.build(inside); blob(inside, -20.6, -14.5, 1.2); blob(inside, -17.4, -14.1, 0.5); }
  { const bust = []; const sh = new THREE.CapsuleGeometry(0.16, 0.18, 4, 12); sh.rotateZ(Math.PI / 2); sh.scale(1, 0.85, 0.6); sh.translate(0, 1.32, 0); bust.push(sh);
    bust.push(new THREE.CylinderGeometry(0.06, 0.07, 0.12, 12).translate(0, 1.45, 0)); bust.push(new THREE.SphereGeometry(0.12, 20, 16).scale(1, 1.12, 1.05).translate(0, 1.6, 0.01));
    bust.push(new THREE.CylinderGeometry(0.12, 0.15, 0.1, 16).translate(0, 1.2, 0));
    const b = new THREE.Mesh(mergeGeometries(bust.map(g => g.index ? g.toNonIndexed() : g)), marble); b.position.set(-17.4, 0, -14.1); b.rotation.y = 0.5; b.castShadow = true; inside.add(b); var bustProc = b; }
  const vase = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(0.09, 0.02), new THREE.Vector2(0.12, 0.18), new THREE.Vector2(0.06, 0.34), new THREE.Vector2(0.08, 0.4)], 24), new THREE.MeshStandardMaterial({ color: 0x0b305a, roughness: 0.25, metalness: 0.2 })); vase.position.set(-19.2, 0.82, -14.6); inside.add(vase);
  // tekstury PBR CC0 (Poly Haven, ambientCG): podmieniają tekstury z canvasa dopiero po wczytaniu
  {
    const TL = new THREE.TextureLoader(), TB = new URL('../assets/textures/', import.meta.url);
    const pbr = (mats, slug, rx, ry, { color = 0xffffff, rough = null, normal = 1 } = {}) => {
      const ld = (suf, srgb) => TL.loadAsync(new URL(`${slug}/${slug}_${suf}.jpg`, TB).href).then(t => { tiled(t, rx, ry); if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; });
      Promise.all([ld('diff', true), ld('nor_gl'), ld('rough')]).then(([map, nor, rgh]) => {
        for (const m of [].concat(mats)) {
          m.map = map; m.normalMap = nor; m.normalScale.set(normal, normal); m.roughnessMap = rgh; m.color.set(color);
          if (rough !== null) m.roughness = rough; m.needsUpdate = true;
        }
      }, e => console.warn('tekstura CC0:', slug, e));
    };
    pbr(M.floor, 'Terrazzo019L', 64 / 1.3, 44 / 1.3, { rough: 0.9, normal: 0.5 });
    pbr(M.plaza, 'PavingStones133', 80 / 2.2, 34 / 2.2, { color: 0x7d8594, rough: 1 });
    pbr([gabFloor.material, teamFloor.material], 'herringbone_parquet', 19.9 / 3.0, 13 / 3.0, { rough: 0.85, normal: 0.6 });
    pbr(confFloor.material, 'Carpet012', 27.9 / 1.6, 22 / 1.6, { rough: 1 });
    if (!mobile) {
      pbr(walnut, 'smoked_walnut_veneer', 1, 1, { color: 0x7a5038, rough: 0.9, normal: 0.5 });
      pbr(leather, 'brown_leather', 1.5, 1.5, { color: 0xb08a78, rough: 1, normal: 0.7 });
      pbr(marble, 'Marble012', 1, 1, { rough: 1, normal: 0.4 });
    }
  }
  // modele CC0 z Poly Haven: ładują się w tle, proceduralne zamienniki znikają dopiero po wczytaniu
  {
    const sh = !mobile, warn = e => console.warn('model CC0:', e);
    place(inside, 'marble_bust_01', { x: -17.4, y: 1.16, z: -14.1, ry: 0.35, s: 1.25, shadow: sh }).then(() => { bustProc.visible = false; }, warn);
    place(inside, 'ceramic_vase_01', { x: -19.2, y: 0.82, z: -14.6, s: 1.0, shadow: sh }).then(() => { vase.visible = false; }, warn);
    place(inside, 'potted_plant_04', { x: -20.4, y: 0.82, z: -14.6, s: 1.3, shadow: sh }).catch(warn);
    place(inside, 'standing_picture_frame_01', { x: -27.7, y: 0.82, z: -10.35, ry: Math.PI + 0.5, s: 1.1, shadow: sh }).catch(warn);
    place(inside, 'Chandelier_02', { x: -20.2, z: -5.5, top: 6.4, s: 1.5, shadow: false }).then(() => {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.0, 6), M.gold); rod.position.set(-20.2, 6.9, -5.5); inside.add(rod);
    }, warn);
    place(inside, 'mid_century_lounge_chair', { x: -30.1, z: -5.4, ry: Math.PI / 2 + 0.5, s: 1.0, shadow: sh }).catch(warn);
    place(inside, 'side_table_01', { x: -30.45, z: -6.55, s: 1.0, shadow: sh }).catch(warn);
    place(inside, 'potted_plant_02', { x: -23.3, z: -14.25, s: 1.55, shadow: sh }).catch(warn);
    if (!mobile) place(inside, 'potted_plant_02', { x: 29.9, z: -1.9, ry: 1.2, s: 1.45, shadow: sh }).catch(warn);
  }
  // kącik rozmów: sofa, fotele, stolik, lampa stojąca
  { const lp = new Parts();
    lp.plane(M.rug, 4.8, 3.9, -20.2, 0.011, -5.7, -Math.PI / 2);
    lp.box(leather, 2.3, 0.42, 0.9, -20.2, 0.21, -4.55); lp.box(leather, 2.3, 0.5, 0.22, -20.2, 0.67, -4.12); for (const dx of [-1.2, 1.2]) lp.box(leather, 0.22, 0.6, 0.9, -20.2 + dx, 0.3, -4.55);
    lp.cyl(walnut, 0.5, 0.5, 0.05, -20.2, 0.44, -6.3, 28); lp.cyl(M.gold, 0.04, 0.05, 0.42, -20.2, 0.21, -6.3, 8);
    lp.cyl(M.gold, 0.015, 0.02, 1.6, -22.0, 0.8, -4.3, 8); lp.cyl(M.gold, 0.18, 0.18, 0.02, -22.0, 0.01, -4.3, 16);
    lp.build(inside);
    const fl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.3, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0xf4ead4, emissive: 0xffd9a0, emissiveIntensity: 0.6, side: THREE.DoubleSide })); fl.position.set(-22.0, 1.68, -4.3); inside.add(fl);
    for (const [x, ry] of [[-22.0, Math.PI / 2], [-18.4, -Math.PI / 2]]) { const a = new THREE.Group(); a.position.set(x, 0, -6.3); a.rotation.y = ry; inside.add(a); const ap = new Parts(); ap.box(leather, 0.82, 0.42, 0.8, 0, 0.21, 0); ap.box(leather, 0.82, 0.55, 0.18, 0, 0.7, -0.33); ap.box(leather, 0.14, 0.58, 0.8, -0.41, 0.29, 0); ap.box(leather, 0.14, 0.58, 0.8, 0.41, 0.29, 0); ap.build(a); blob(inside, x, -6.3, 0.6); }
    blob(inside, -20.2, -4.55, 1.3); blob(inside, -20.2, -6.3, 0.6);
    seated.push(sit(-18.4, -6.3, -Math.PI / 2, randomLook(RI, { bag: null }), -0.05)); seated.push(sit(-20.6, -4.55, Math.PI, null, -0.05));
    thing(CUP, -20.0, 0.47, -6.2); thing(CUP, -20.4, 0.47, -6.45);
  }

  // konferencja: krzesła i publiczność (instancje zapieczonych postaci)
  const seats = [];
  for (const bx of [-27.6, -15.6]) for (let r = 0; r < 5; r++) for (let c = 0; c < 7; c++) seats.push([bx + c * 1.2, -34 + r * 2.4]);
  const chairI = new THREE.InstancedMesh(CHAIR, M.fabric, seats.length); chairI.castShadow = true;
  const RS = rng(11), dummy = new THREE.Object3D(); const audience = [];
  seats.forEach(([x, z], i) => { dummy.position.set(x, 0, z); dummy.rotation.set(0, Math.PI, 0); dummy.updateMatrix(); chairI.setMatrixAt(i, dummy.matrix); if (RS() < 0.62) audience.push([x, z]); });
  inside.add(chairI);
  instances(inside, 'SchoolChair_01', seats.map(([x, z]) => ({ x, z, ry: Math.PI })), { shadow: !mobile }).then(() => { chairI.visible = false; }, e => console.warn('model CC0:', e));
  const VAR = mobile ? 3 : 6;
  for (let k = 0; k < VAR; k++) {
    const list = audience.filter((_, i) => i % VAR === k);
    const im = new THREE.InstancedMesh(bakePerson(randomLook(RS), q => q.sit()), PERSON_MAT, list.length); im.castShadow = !mobile;
    list.forEach(([x, z], i) => { dummy.position.set(x, 0, z); dummy.rotation.set(0, Math.PI + (RS() - 0.5) * 0.3, 0); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
    inside.add(im);
  }
  // pulpity audytoryjne przed każdym rzędem (blat + ścianka czołowa) i rzeczy na pulpitach
  for (const bx of [-27.6, -15.6]) for (let r = 0; r < 5; r++) {
    const z = -34 + r * 2.4, cx = bx + 3.6;
    Q2.box(M.wood, 8.6, 0.04, 0.42, cx, 0.74, z - 0.55);
    Q2.box(M.fabric, 8.6, 0.5, 0.03, cx, 0.47, z - 0.77);
    for (const ex of [-4.25, 4.25]) Q2.box(M.wood, 0.04, 0.72, 0.42, cx + ex, 0.36, z - 0.55);
  }
  Q2.build(inside);
  const deskItems = [], NOTE = (() => { const g = []; const b = new THREE.BoxGeometry(0.3, 0.012, 0.22); b.translate(0, 0.006, 0); g.push(b); return g; })();
  audience.forEach(([x, z], i) => {
    const k = i % 3;
    const geo = k === 2 ? furnitureGeo('cup') : k === 1 ? furnitureGeo('laptop') : null;
    if (geo) { geo.translate(x + (k === 2 ? 0.25 : 0), 0.76, z - 0.52); deskItems.push(geo); }
    if (k !== 1) {
      const n = new THREE.BoxGeometry(0.28, 0.012, 0.2); n.translate(x - 0.05, 0.766, z - 0.5); deskItems.push(tintGeo(n, 0xfaf7f0));
      const pen = new THREE.CylinderGeometry(0.006, 0.006, 0.14, 5); pen.rotateZ(Math.PI / 2); pen.rotateY(0.5); pen.translate(x + 0.08, 0.775, z - 0.48); deskItems.push(tintGeo(pen, 0x0b305a));
    }
  });
  inside.add(new THREE.Mesh(mergeGeometries(deskItems), PERSON_MAT));
  const speaker = stand(-22.1, -38.9, 0.3, randomLook(RI, { shirt: 0xf1ece2, pants: 0x1f2430, suit: 0x0b305a, bag: null })); speaker.root.position.y = 0.45;

  // pracownia: stanowiska
  for (const [x, z, r] of [[6.7, -36.5, Math.PI / 2], [6.7, -26, Math.PI / 2], [29.8, -36.5, -Math.PI / 2], [29.8, -26, -Math.PI / 2]]) { addChair(x, z, r); seated.push(sit(x, z, r)); }
  const labStand = [stand(12.6, -34.5, 2.4), stand(25.5, -39.2, -0.6)];
  // szafy serwerowe z migającymi diodami
  const rackMat = new THREE.MeshStandardMaterial({ color: 0x14243a, roughness: 0.45, metalness: 0.45 });
  const RACKS = [21.0, 21.9, 22.8, 23.7];
  for (const x of RACKS) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.84, 2.1, 0.9), rackMat); r.position.set(x, 1.05, -41.3); r.castShadow = true; inside.add(r); blob(inside, x, -41.0, 0.7); }
  const ledN = RACKS.length * 16 * 3, leds = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.025, 0.01), new THREE.MeshBasicMaterial({ toneMapped: false }), ledN);
  const ledCol = [new THREE.Color(0.4, 1.3, 2.6), new THREE.Color(0.3, 2.2, 0.7), new THREE.Color(2.4, 1.6, 0.4), new THREE.Color(0.06, 0.07, 0.1)];
  { const d = new THREE.Object3D(); let li = 0; for (const x of RACKS) for (let row = 0; row < 16; row++) for (let c = 0; c < 3; c++) { d.position.set(x - 0.22 + c * 0.22, 0.35 + row * 0.1, -40.84); d.updateMatrix(); leds.setMatrixAt(li, d.matrix); leds.setColorAt(li, ledCol[Math.floor(RI() * 4)]); li++; } }
  inside.add(leds);
  // stół z hologramem i rozmawiająca grupa
  const holo = new THREE.Group(); holo.position.set(24.2, 0, -32.5); inside.add(holo);
  const hb = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.95, 0.85, 40), rackMat); hb.position.y = 0.425; hb.castShadow = true; holo.add(hb);
  const ht = new THREE.Mesh(new THREE.CylinderGeometry(0.83, 0.83, 0.04, 40), new THREE.MeshStandardMaterial({ color: 0x0a1a30, emissive: 0x6fb2ff, emissiveIntensity: 1.3 })); ht.position.y = 0.87; holo.add(ht);
  const beamCone = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.75, 0.9, 32, 1, true), new THREE.MeshBasicMaterial({ color: 0x6fb2ff, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); beamCone.position.y = 1.35; holo.add(beamCone);
  const holoObj = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(0.36, 1)), new THREE.LineBasicMaterial({ color: new THREE.Color(0.6, 1.4, 2.6), toneMapped: false })); holoObj.position.y = 1.55; holo.add(holoObj);
  const holoRing = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.012, 8, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.6, 0.6), toneMapped: false })); holoRing.position.y = 1.55; holoRing.rotation.x = Math.PI / 2; holo.add(holoRing);
  blob(inside, 24.2, -32.5, 1.1);
  const holoPeople = [0, 1.15, -1.15].map(a => { const x = 24.2 + Math.cos(a) * 1.3, z = -32.5 + Math.sin(a) * 1.3; return stand(x, z, Math.atan2(24.2 - x, -32.5 - z)); });
  // duży ekran z modelem ryzyka na ścianie
  const riskTex = canvasTex(1400, 700, (g, w, h) => {
    g.fillStyle = '#0b1f38'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d6a84e'; g.font = '600 32px Inter, sans-serif'; g.fillText('MODEL RYZYKA  ·  AI ACT', 60, 80);
    g.fillStyle = '#ffffff'; g.font = '500 64px "Playfair Display", Georgia, serif'; g.fillText('Klasyfikacja systemów', 60, 160);
    const lv = [['Niedopuszczalne', 0.12, '#c0563b'], ['Wysokie', 0.46, '#d6a84e'], ['Ograniczone', 0.7, '#7aa6c2'], ['Minimalne', 0.92, '#6f8f5e']];
    lv.forEach(([t, v, c], i) => { const y = 250 + i * 95; g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(380, y - 34, 880, 44); g.fillStyle = c; g.fillRect(380, y - 34, 880 * v, 44); g.fillStyle = '#c3d1e3'; g.font = '400 32px Inter, sans-serif'; g.fillText(t, 60, y); });
  });
  const riskScreen = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), new THREE.MeshBasicMaterial({ map: riskTex, toneMapped: false }));
  riskScreen.position.set(26.5, 4.4, -41.9); inside.add(riskScreen);

  // sala zespołu: cztery osoby z punktami, laptopy i kubki na stole
  for (const [x, z, r] of [[24.2, -7.0, Math.PI], [20.2, -10, 0], [22.2, -7.0, Math.PI], [24.2, -10, 0]]) { addChair(x, z, r); seated.push(sit(x, z, r, randomLook(RI, { bag: null }))); thing(LAPTOP, x, 0.795, z + (r ? -0.55 : 0.55), r ? 0 : Math.PI); }
  // wolne krzesła tylko wzdłuż stołu + fotele u szczytów
  for (const [x, z, r] of [[18.2, -10, 0], [20.2, -7.0, Math.PI], [22.2, -10, 0], [18.2, -7.0, Math.PI]]) {
    addChair(x, z, r);
    const nz = z + (r ? -0.5 : 0.5);
    thing(tintGeo(new THREE.BoxGeometry(0.28, 0.012, 0.2), 0xfaf7f0), x - 0.05, 0.8, nz, 0.15);
    thing(tintGeo(new THREE.CylinderGeometry(0.006, 0.006, 0.14, 5).rotateZ(Math.PI / 2), 0x0b305a), x + 0.12, 0.81, nz, 0.5);
  }
  addChair(25.75, -8.5, -Math.PI / 2, 'modern_arm_chair_01'); addChair(16.65, -8.5, Math.PI / 2, 'modern_arm_chair_01');
  thing(CUP, 19.4, 0.795, -8.2); thing(CUP, 23.1, 0.795, -8.9); thing(CUP, 25.0, 0.795, -8.3); thing(CUP, 20.9, 0.795, -8.95);
  addPlantIn('leafy', 21.2, -8.5, 0.32, 0.795);
  thing(tintGeo(new THREE.CylinderGeometry(0.07, 0.08, 0.28, 16), 0xcfe0ee), 22.6, 0.935, -8.4);

  // wyposażenie sali zespołu
  const Q3 = new Parts();
  Q3.plane(M.rug, 10.5, 5.8, 21.2, 0.011, -8.5, -Math.PI / 2);
  // lampy wiszące nad stołem
  for (const x of [18.6, 21.2, 23.8]) {
    Q3.cyl(M.gold, 0.008, 0.008, 4.8, x, 5.0, -8.5, 5);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.3, 28, 1, true), goldDS); shade.position.set(x, 2.45, -8.5); inside.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.9, 1.4), toneMapped: false })); bulb.position.set(x, 2.32, -8.5); inside.add(bulb);
  }
  const teamLamp = new THREE.PointLight(0xffd9a0, 18, 9, 2); teamLamp.position.set(21.2, 2.2, -8.5); inside.add(teamLamp);
  // kącik wypoczynkowy: sofa, fotele, stolik
  place(inside, 'Sofa_01', { x: 27.6, z: -2.75, ry: Math.PI, s: 1.25, center: true, shadow: !mobile }).catch(e => console.warn('model CC0:', e));
  place(inside, 'modern_coffee_table_01', { x: 27.6, z: -4.45, ry: Math.PI / 2, center: true, shadow: !mobile }).catch(e => console.warn('model CC0:', e));
  place(inside, 'modern_arm_chair_01', { x: 25.75, z: -4.45, ry: Math.PI / 2, center: true, shadow: !mobile }).catch(e => console.warn('model CC0:', e));
  place(inside, 'modern_arm_chair_01', { x: 29.45, z: -4.45, ry: -Math.PI / 2, center: true, shadow: !mobile }).catch(e => console.warn('model CC0:', e));
  place(inside, 'brass_vase_01', { x: 24.6, y: 0.8, z: -14.5, s: 0.7, shadow: !mobile }).catch(e => console.warn('model CC0:', e));
  place(inside, 'wall_clock', { x: 9.6, y: 4.7, z: -4.5, ry: -Math.PI / 2, s: 1.6, raw: true, shadow: false }).catch(e => console.warn('model CC0:', e));
  // komoda z książkami przy tylnej ścianie i ekspres do kawy
  Q3.box(M.wood, 7, 0.8, 0.45, 22.2, 0.4, -14.5);
  const RC = rng(29);
  for (let x = 19.0; x < 21.6;) { const w = 0.06 + RC() * 0.06, h = 0.22 + RC() * 0.1; Q3.box(RC() < 0.5 ? M.navy : RC() < 0.5 ? M.trim : M.woodDark, w, h, 0.18, x, 0.8 + h / 2, -14.5); x += w + 0.01; }
  Q3.cyl(M.gold, 0.06, 0.09, 0.3, 24.6, 0.95, -14.5, 12); Q3.sph(M.gold, 0.08, 24.6, 1.16, -14.5);
  place(inside, 'CoffeeCart_01', { x: 14.7, z: -14.35, s: 1.0, center: true, shadow: !mobile }).catch(e => console.warn('model CC0:', e));
  Q3.build(inside);
  addPlantIn('leafy', 23.4, -14.5, 0.45, 0.8); addPlantIn('leafy', 25.6, -14.5, 0.4, 0.8);
  // flipchart z planem projektu
  const flipTex = canvasTex(600, 760, (g, w, h) => {
    g.fillStyle = '#fbf9f4'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#0b305a'; g.font = '600 40px "Playfair Display", Georgia, serif'; g.fillText('Plan projektu', 40, 80);
    g.strokeStyle = '#0b305a'; g.lineWidth = 4; g.fillStyle = '#a66900'; g.font = '500 26px Inter, sans-serif';
    [['Analiza AI Act', 140], ['Ocena ryzyka', 300], ['Wdrożenie', 460], ['Audyt', 620]].forEach(([t, y], i) => {
      g.strokeRect(60, y - 50, 300, 80); g.fillText(t, 80, y);
      if (i < 3) { g.beginPath(); g.moveTo(210, y + 30); g.lineTo(210, y + 110); g.stroke(); }
    });
    g.strokeStyle = '#a66900'; g.lineWidth = 5; g.beginPath(); g.arc(470, 300, 60, 0, Math.PI * 1.6); g.stroke();
    g.fillStyle = '#0b305a'; g.fillText('72%', 435, 310);
  });
  const flip = new THREE.Group(); flip.position.set(29.6, 0, -12.2); flip.rotation.y = -1.24; inside.add(flip);
  const fp = new Parts(); for (const dx of [-0.42, 0.42]) fp.cyl(M.gold, 0.02, 0.02, 1.9, dx, 0.95, 0.12, 6); fp.cyl(M.gold, 0.02, 0.02, 1.9, 0, 0.95, -0.35, 6); fp.build(flip);
  const fb = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.2), new THREE.MeshStandardMaterial({ map: flipTex, roughness: 0.9 })); fb.position.set(0, 1.4, 0.15); flip.add(fb);
  // obrazy po obu stronach ekranu
  for (const [z, hue] of [[-4.4, 0], [-12.6, 1]]) {
    const art = canvasTex(400, 520, (g, w, h) => {
      g.fillStyle = hue ? '#0b305a' : '#f4f0e8'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#d6a84e'; g.lineWidth = 6;
      for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(w / 2, h / 2, 40 + i * 26, i * 0.6, i * 0.6 + Math.PI * 1.1); g.stroke(); }
    });
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.56), new THREE.MeshStandardMaterial({ map: art, roughness: 0.7 }));
    pic.position.set(31.93, 2.5, z); pic.rotation.y = -Math.PI / 2; inside.add(pic);
    const fr = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.66, 1.3), M.gold); fr.position.set(31.97, 2.5, z); inside.add(fr);
  }
  // ludzie w kąciku i prezentujący przy ekranie
  seated.push(sit(27.1, -2.95, Math.PI, null, -0.05)); seated.push(sit(28.1, -2.95, Math.PI, null, -0.05)); seated.push(sit(29.4, -4.45, -Math.PI / 2, null, -0.05));
  thing(CUP, 27.4, 0.45, -4.4); thing(LAPTOP, 27.8, 0.45, -4.55, Math.PI);
  const teamPresenter = stand(30.3, -8.5, -Math.PI / 2, randomLook(RI, { bag: null, shirt: 0xf1ece2, suit: 0x0b305a }));

  // recepcja
  const reception = [stand(9.25, -4.5, -Math.PI / 2, randomLook(RI, { bag: null, shirt: 0x0b305a })), stand(7.3, -3.7, Math.PI / 2, randomLook(RI, { bag: 0x9a4f6e }))];

  // atrium: stoliki z pracującymi studentami (poza trasami spacerów)
  const TABLE = furnitureGeo('roundTable'), STOOL = furnitureGeo('stool');
  for (const sg of [-1, 1]) {
    const T = new THREE.Vector3(sg * 4.39, 0, -14.38);
    { const tb = thing(TABLE, T.x, 0, T.z); place(inside, 'round_wooden_table_02', { x: T.x, z: T.z, center: true, shadow: !mobile }).then(() => { tb.visible = false; }, e => console.warn('model CC0:', e)); }
    const inward = new THREE.Vector3(-T.x, 0, -10 - T.z).normalize(), tang = new THREE.Vector3(inward.z, 0, -inward.x).multiplyScalar(-sg);
    for (const d of [inward, tang]) {
      const sp = T.clone().addScaledVector(d, 0.82); { const st = thing(STOOL, sp.x, 0, sp.z); place(inside, 'metal_stool_02', { x: sp.x, z: sp.z, center: true, shadow: !mobile }).then(() => { st.visible = false; }, e => console.warn('model CC0:', e)); }
      const face = Math.atan2(T.x - sp.x, T.z - sp.z);
      seated.push(sit(sp.x, sp.z, face));
      const lp = T.clone().addScaledVector(d, 0.25); thing(LAPTOP, lp.x, 0.76, lp.z, face + Math.PI);
    }
    thing(CUP, T.x - d0(sg), 0.76, T.z + 0.1);
  }
  function d0(sg) { return sg * 0.15; }
  // ławki z czytającymi
  for (const a of [0.8, 2.37]) { const bx = Math.cos(a) * 5.4, bz = -10 + Math.sin(a) * 5.4; seated.push(sit(bx, bz, Math.atan2(-bx, -10 - bz), null, -0.05)); }

  // kiosk „Dla studentów”
  const kioskTex = canvasTex(520, 900, (g, w, h) => {
    g.fillStyle = '#0b305a'; g.fillRect(0, 0, w, h);
    drawScales(g, w / 2, 130, 90, '#d6a84e');
    g.textAlign = 'center'; g.fillStyle = '#d6a84e'; g.font = '600 26px Inter, sans-serif'; g.fillText('DLA STUDENTÓW', w / 2, 250);
    g.fillStyle = '#ffffff'; g.font = '500 50px "Playfair Display", Georgia, serif'; g.fillText('Dołącz', w / 2, 330); g.fillText('do Centrum', w / 2, 392);
    g.textAlign = 'left'; g.font = '400 27px Inter, sans-serif'; g.fillStyle = '#c3d1e3';
    ['• koło naukowe', '• praktyki i staże', '• wolontariat przy', '   konferencjach', '• tematy prac', '   dyplomowych'].forEach((t, i) => g.fillText(t, 70, 480 + i * 46));
    g.fillStyle = '#d6a84e'; g.fillRect(70, 790, w - 140, 4);
  });
  const kiosk = new THREE.Group(); kiosk.position.set(5.0, 0, -19.35); kiosk.rotation.y = Math.atan2(-5.0, 16.75); inside.add(kiosk);
  const kb = new THREE.Mesh(furnitureGeo('kiosk'), PERSON_MAT); kb.castShadow = true; kiosk.add(kb);
  const ks = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 2.0), new THREE.MeshBasicMaterial({ map: kioskTex, toneMapped: false })); ks.position.set(0, 1.3, 0.065); kiosk.add(ks);

  // rośliny w salach i holu
  for (const [k, x, z, sc] of [['tree', -8, -2.8, 1], ['tree', -8, -16.4, 1], ['tree', 8, -16.4, 1],
    ['leafy', -13.2, -14, 1], ['leafy', -13.2, -3, 1], ['tree', -30.8, -2.8, 1.0], ['leafy', -23.6, -14.4, 0.8], ['grass', -15.6, -14.4, 0.8],
    ['leafy', 13.2, -14, 1], ['leafy', 30.8, -3.0, 1], ['tree', 30.8, -14.2, 0.9],
    ['tree', -27.8, -40.8, 1], ['tree', -8.2, -40.8, 1], ['leafy', -30.8, -21.2, 1.1],
    ['leafy', 5.0, -40.8, 1.1], ['tree', 30.8, -40.8, 1], ['leafy', 30.8, -21.2, 1.1], ['grass', 18, -41.4, 1.2],
    ['leafy', 9.3, -1.0, 0.9], ['leafy', 6.3, -19.5, 0.8], ['grass', 3.6, -19.4, 0.8]]) addPlantIn(k, x, z, sc);
  for (const x of [-26.2, -21.6, -17, -12.4, -7.8, 7.8, 12.4, 17, 21.6, 26.2]) addPlantIn('leafy', x, -0.55, 0.75);
  if (!mobile || true) {
    for (const sg of [-1, 1]) for (const z of [-3, -5.6, -8.2, -10.8, -13.4, -16]) addPlantIn('hanging', sg * 9.7, z, 1.1, 7.25);
    for (const x of [-7.5, -5, -2.5, 2.5, 5, 7.5]) addPlantIn('hanging', x, -17.7, 1.1, 7.25);
  }
  // zielona ściana nad atrium
  const nLeaf = mobile ? 600 : 1500, leafGeo = new THREE.IcosahedronGeometry(0.17, 0);
  const wallGreen = new THREE.InstancedMesh(leafGeo, new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), nLeaf);
  const GW = [0x4f7a4a, 0x5f8f55, 0x3f6b45, 0x77a065, 0x2f5a3a, 0x6c9a5b, 0x87ad6e], cc = new THREE.Color();
  for (let i = 0; i < nLeaf; i++) {
    dummy.position.set(-9.7 + RI() * 19.4, 7.7 + RI() * 6.9, -17.93 + RI() * 0.22);
    dummy.rotation.set(RI() * 3, RI() * 3, RI() * 3); dummy.scale.setScalar(0.7 + RI() * 0.8); dummy.updateMatrix();
    wallGreen.setMatrixAt(i, dummy.matrix);
    wallGreen.setColorAt(i, cc.setHex(RI() < 0.04 ? 0xf2e6a0 : GW[Math.floor(RI() * GW.length)]));
  }
  inside.add(wallGreen);

  // rozmawiające pary (poza trasami spacerów)
  const talkers = [];
  for (const [x, z, r] of [[-6.3, -17.6, 1.2], [-5.4, -17.1, -1.95], [7.0, -18.3, 1.4], [7.8, -18.8, -1.75]]) talkers.push(stand(x, z, r));
  // spacerujący: pierścień wokół rzeźby, elipsa holu i obchód rdzenia AI (każda trasa w jednym kierunku)
  const crowdIn = [];
  const nRing = mobile ? 2 : 3, nEll = mobile ? 3 : 5;
  for (let i = 0; i < nRing; i++) crowdIn.push({ who: stand(0, 0, 0), kind: 'ell', cx: 0, cz: -10, rx: 3.4, rz: 3.4, a: (i / nRing) * Math.PI * 2, sp: 0.2, ph: i });
  for (let i = 0; i < nEll; i++) crowdIn.push({ who: stand(0, 0, 0), kind: 'ell', cx: 0, cz: -10.5, rx: 7.6, rz: 6.6, a: (i / nEll) * Math.PI * 2 + 0.3, sp: -0.12, ph: i + 4 });
  crowdIn.push({ who: stand(0, 0, 0), kind: 'ell', cx: 18, cz: -31, rx: 3.2, rz: 3.2, a: 0, sp: 0.22, ph: 9 });
  crowdIn.push({ who: stand(0, 0, 0), kind: 'ell', cx: 21.2, cz: -8.5, rx: 5.6, rz: 3.0, a: 1.2, sp: 0.16, ph: 11 });
  for (let i = 0; i < 2; i++) crowdIn.push({ who: stand(0, 0, 0), kind: 'ell', cx: 18, cz: -31, rx: 3.2, rz: 3.2, a: (i + 1) * 2.094, sp: 0.22, ph: 13 + i });
  crowdIn.forEach((w, i) => animate(w.who, i + 5)); talkers.forEach((q, i) => animate(q, i + 1));

  /* ======================= PIĘTRO: biblioteka (lewe skrzydło) i sala rozpraw (prawe) ======================= */
  const FL = 7.45, C2 = 14.6, MIDY = (7.4 + C2) / 2, HW = C2 - 7.4 + 0.2;
  const U = new Parts(), RU = rng(91), bookGeos = [], upDeco = [];
  const BOOKC = [0x0b305a, 0x7a1f2b, 0x2f4a3a, 0xd9cfbf, 0x5a4330, 0x1d2a3a, 0xa66900, 0x3d3d45, 0xe8e0cf, 0x6b4a2a];
  const panelWood = new THREE.MeshStandardMaterial({ color: 0x3f2a1d, roughness: 0.5 }); panelWood.userData.worldUV = 2.4;
  pbrTex(panelWood, 'dark_paneled_wood', { color: 0xffffff, rough: 0.7 });
  for (const s of [-1, 1]) {
    const cx = s * 21.2;
    const f = new THREE.Mesh(new THREE.PlaneGeometry(21.7, 18.6), gabFloor.material); f.rotation.x = -Math.PI / 2; f.position.set(cx, FL, -9.2); f.receiveShadow = true; inside.add(f);
    U.plane(M.ceil, 21.7, 18.6, cx, C2, -9.2, Math.PI / 2);
    U.box(M.wall, 0.4, HW, 18.6, s * 32.2, MIDY, -9.2);
    U.box(M.wall, 21.9, HW, 0.4, cx, MIDY, 0.2);
    U.box(M.wall, 21.9, HW, 0.3, cx, MIDY, -18.45);
    for (let i = 0; i < 6; i++) { const x = s * (12.9 + i * 3.3); U.plane(M.nightWin, 1.7, 3.6, x, 10.9, -0.01, 0, Math.PI); U.box(M.trim, 2.0, 0.12, 0.22, x, 12.76, -0.09); U.box(M.trim, 2.1, 0.1, 0.32, x, 9.06, -0.13); U.box(M.trim, 0.1, 3.6, 0.16, x - 0.9, 10.9, -0.06); U.box(M.trim, 0.1, 3.6, 0.16, x + 0.9, 10.9, -0.06); }
    for (const dx of [-5.2, 5.2]) U.box(M.strip, 0.2, 0.04, 15, cx + dx, C2 - 0.03, -9.2);
    U.box(M.woodDark, 21.6, 0.14, 0.05, cx, FL + 0.07, -0.02); U.box(M.woodDark, 0.05, 0.14, 18.4, s * 31.98, FL + 0.07, -9.2);
  }

  // regał z książkami: wzdłuż osi z (alongZ) albo x; face = strona otwarta (+1/-1)
  const bookcase = (x, z, len, alongZ, face, h = 5.0, rows = 6, d = 0.46) => {
    // B(długość wzdłuż, wysokość, głębokość, położenie wzdłuż, y, położenie w poprzek)
    const B = (len2, hh, dep, al, y, ac, mat) => (alongZ ? U.box(mat, dep, hh, len2, ac, y, al) : U.box(mat, len2, hh, dep, al, y, ac));
    const a = alongZ ? z : x, b = alongZ ? x : z;
    B(len, h, 0.04, a, FL + h / 2, b - face * (d / 2 - 0.02), walnut);
    for (const e of [-1, 1]) B(0.06, h, d, a + e * (len / 2 - 0.03), FL + h / 2, b, walnut);
    B(len + 0.1, 0.12, d + 0.06, a, FL + h + 0.06, b, walnut);
    const n = Math.max(2, Math.round(len / 1.1));
    for (let k = 1; k < n; k++) B(0.04, h - 0.1, d - 0.04, a - len / 2 + (k * len) / n, FL + h / 2, b, walnut);
    for (let r = 0; r < rows; r++) {
      const y = FL + 0.12 + (r * (h - 0.25)) / rows;
      B(len - 0.1, 0.035, d - 0.04, a, y, b, M.woodDark);
      for (let t = -len / 2 + 0.08; t < len / 2 - 0.1;) {
        const w = 0.035 + RU() * 0.05, bh = Math.min((h - 0.25) / rows - 0.08, 0.24 + RU() * 0.16), lean = RU() < 0.04 ? 0.25 : 0;
        const g = new THREE.BoxGeometry(alongZ ? 0.24 + RU() * 0.05 : w, bh, alongZ ? w : 0.24 + RU() * 0.05);
        if (lean) g.rotateX(alongZ ? lean : 0), g.rotateZ(alongZ ? 0 : lean);
        const pa = a + t + w / 2, pb = b - face * 0.06;
        g.translate(alongZ ? pb : pa, y + 0.02 + bh / 2, alongZ ? pa : pb);
        bookGeos.push(tintGeo(g, BOOKC[Math.floor(RU() * BOOKC.length)]));
        t += w + 0.003 + (RU() < 0.05 ? 0.12 + RU() * 0.2 : 0);
      }
    }
  };

  /* ---- biblioteka: x -31.9..-10.4, z -0.2..-18.2 ---- */
  bookcase(-31.7, -9.3, 17.6, true, 1);
  bookcase(-21.2, -17.95, 20.6, false, 1);
  bookcase(-28.65, -7.0, 4.4, true, -1, 2.3, 3); bookcase(-28.17, -7.0, 4.4, true, 1, 2.3, 3);
  // drabina na szynie
  U.box(M.gold, 0.04, 0.04, 17.4, -31.25, FL + 4.6, -9.3);
  for (const dz of [-0.24, 0.24]) U.box(M.woodDark, 0.05, 4.7, 0.05, -30.95, FL + 2.35, -12.6 + dz);
  for (let y = 0.3; y < 4.6; y += 0.33) U.box(M.gold, 0.035, 0.03, 0.5, -30.95, FL + y, -12.6);
  // stoły czytelni z lampkami bankierskimi
  const greenShade = new THREE.MeshStandardMaterial({ color: 0x1f5a3a, roughness: 0.35, emissive: 0x2a6a40, emissiveIntensity: 0.35, side: THREE.DoubleSide });
  const bulbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.9, 1.4), toneMapped: false });
  const libTables = [-4.6, -9.2, -13.8];
  libTables.forEach(tz => {
    U.box(walnut, 5.6, 0.07, 1.4, -19.6, FL + 0.76, tz);
    for (const ex of [-2.5, 2.5]) U.box(walnut, 0.12, 0.72, 1.1, -19.6 + ex, FL + 0.37, tz);
    U.box(walnut, 5.0, 0.08, 0.08, -19.6, FL + 0.2, tz);
    U.box(greenLeather, 5.3, 0.006, 1.0, -19.6, FL + 0.797, tz);
    for (let k = 0; k < 4; k++) {
      const lx = -21.7 + k * 1.4;
      U.cyl(M.gold, 0.07, 0.09, 0.03, lx, FL + 0.81, tz, 14); U.cyl(M.gold, 0.012, 0.012, 0.3, lx, FL + 0.96, tz, 6);
      const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.32, 16, 1, true, 0, Math.PI), greenShade); sh.rotation.set(Math.PI / 2, 0, Math.PI / 2); sh.position.set(lx, FL + 1.12, tz); inside.add(sh);
      const bl = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), bulbMat); bl.position.set(lx, FL + 1.08, tz); inside.add(bl);
    }
    for (const side of [-1, 1]) for (let k = 0; k < 4; k++) {
      const x = -21.7 + k * 1.4, z = tz + side * 0.98;
      place(inside, 'GreenChair_01', { x, y: FL, z: z + side * 0.08, ry: side < 0 ? 0 : Math.PI, s: 0.95, shadow: !mobile }).catch(e => console.warn('model CC0:', e));
      if (RU() < 0.55) {
        seated.push(sit(x, z, side < 0 ? 0 : Math.PI, randomLook(RI, { bag: null }), FL));
        const bz = tz + side * 0.42;
        if (RU() < 0.6) { const bk = tintGeo(new THREE.BoxGeometry(0.34, 0.03, 0.24), 0xf3ecdd); bk.translate(x, FL + 0.815, bz); bookGeos.push(bk); const cv = tintGeo(new THREE.BoxGeometry(0.36, 0.02, 0.26), BOOKC[k % BOOKC.length]); cv.translate(x, FL + 0.8, bz); bookGeos.push(cv); }
        else thing(LAPTOP, x, FL + 0.8, bz, side < 0 ? Math.PI : 0);
      }
    }
    // stosy książek na stole
    for (let k = 0; k < 3; k++) { const h0 = FL + 0.8 + k * 0.05; const g = tintGeo(new THREE.BoxGeometry(0.22, 0.045, 0.3), BOOKC[(k * 3) % BOOKC.length]); g.rotateY(RU() * 0.4); g.translate(-17.3, h0 + 0.02, tz + 0.15); bookGeos.push(g); }
  });
  U.plane(M.rug, 7.2, 13.6, -19.6, FL + 0.01, -9.2, -Math.PI / 2);
  // lada bibliotekarki
  U.box(walnut, 2.6, 1.05, 0.7, -13.6, FL + 0.525, -15.2); U.box(M.stone, 2.7, 0.05, 0.8, -13.6, FL + 1.08, -15.2);
  thing(LAPTOP, -13.3, FL + 1.1, -15.2, Math.PI); thing(CUP, -14.4, FL + 1.1, -15.3);
  const librarian = stand(-13.6, -15.95, 0, randomLook(RI, { bag: null, shirt: 0x7a1f2b })); librarian.root.position.y = FL;
  const libLight = new THREE.PointLight(0xffd9a0, 26, 13, 2); libLight.position.set(-19.6, FL + 3.4, -9.2); inside.add(libLight);

  /* ---- sala rozpraw symulowanych: x 10.4..31.9 ---- */
  const RX = 21.2;
  U.box(panelWood, 0.08, 2.4, 18.2, 31.94, FL + 1.2, -9.2);
  U.box(panelWood, 13.6, HW - 0.4, 0.08, RX, MIDY - 0.2, -18.25);
  for (let x = RX - 6.4; x <= RX + 6.4; x += 1.6) U.box(M.gold, 0.03, HW - 0.4, 0.03, x, MIDY - 0.2, -18.2);
  U.box(walnut, 13.2, 0.45, 4.1, RX, FL + 0.225, -16.15);
  U.box(walnut, 9.4, 0.8, 0.9, RX, FL + 0.45 + 0.4, -14.6); U.box(M.gold, 9.45, 0.03, 0.95, RX, FL + 1.265, -14.6);
  for (const dx of [-2.3, 2.3]) place(inside, 'WoodenChair_01', { x: RX + dx, y: FL + 0.45, z: -15.75, s: 0.85, shadow: !mobile }).catch(e => console.warn('model CC0:', e));
  place(inside, 'WoodenChair_01', { x: RX, y: FL + 0.45, z: -15.75, s: 1.0, shadow: !mobile }).catch(e => console.warn('model CC0:', e));
  const judge = { bag: null, suit: 0x15161b, pants: 0x15161b, shirt: 0x5a2a6e, sleeves: true };
  for (const dx of [-2.3, 0, 2.3]) seated.push(sit(RX + dx, -15.65, 0, randomLook(RI, { ...judge, long: RU() < 0.5 }), FL + 0.45));
  const emblemTex = canvasTex(900, 900, (g, w) => {
    g.fillStyle = '#0b305a'; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 8, 0, 7); g.fill();
    g.strokeStyle = '#d6a84e'; g.lineWidth = 14; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 22, 0, 7); g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 50, 0, 7); g.stroke();
    drawScales(g, w / 2, w / 2 - 50, 300, '#d6a84e');
    g.textAlign = 'center'; g.fillStyle = '#d6a84e'; g.font = '600 46px Inter, sans-serif'; g.letterSpacing = '8px'; g.fillText('SALA ROZPRAW', w / 2 + 4, w / 2 + 230); g.letterSpacing = '0px';
  });
  const emblem = new THREE.Mesh(new THREE.CircleGeometry(1.35, 64), new THREE.MeshStandardMaterial({ map: emblemTex, roughness: 0.5, metalness: 0.2 })); emblem.position.set(RX, FL + 4.3, -18.18); inside.add(emblem);
  const frontTex = canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#0b305a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#d6a84e'; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20); drawScales(g, w / 2, h / 2 + 6, 120, '#d6a84e'); });
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.55), new THREE.MeshStandardMaterial({ map: frontTex, roughness: 0.5 })); plaque.position.set(RX, FL + 0.86, -14.14); inside.add(plaque);
  [[RX - 5.4, plTex], [RX + 5.4, euTex]].forEach(([x, tex], i) => {
    U.cyl(M.gold, 0.02, 0.024, 3.0, x, FL + 0.45 + 1.5, -17.4, 8); U.sph(M.gold, 0.055, x, FL + 0.45 + 3.04, -17.4); U.cyl(M.gold, 0.18, 0.22, 0.06, x, FL + 0.48, -17.4, 16);
    const fg = new THREE.PlaneGeometry(1.0, 0.66, 10, 1); const pp = fg.attributes.position; for (let k = 0; k < pp.count; k++) pp.setZ(k, Math.sin(pp.getX(k) * 8 + i) * 0.04); fg.computeVertexNormals();
    const fl = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.8 })); fl.position.set(x + (i ? -0.51 : 0.51), FL + 0.45 + 2.62, -17.38); inside.add(fl);
  });
  // stoły stron, mównica, protokolant, miejsce dla świadka
  for (const tx of [RX - 5.0, RX + 5.0]) {
    U.box(walnut, 3.4, 0.07, 0.9, tx, FL + 0.76, -10.6); U.box(walnut, 3.3, 0.7, 0.05, tx, FL + 0.4, -11.02);
    for (const ex of [-1.6, 1.6]) U.box(walnut, 0.08, 0.72, 0.85, tx + ex, FL + 0.37, -10.6);
    for (const dx of [-0.9, 0.9]) {
      addChair(tx + dx, -9.65, Math.PI, 'dining_chair_02', FL);
      seated.push(sit(tx + dx, -9.65, Math.PI, randomLook(RI, { bag: null, suit: 0x15161b, shirt: tx < RX ? 0x2f6a4a : 0x8a1f2b, sleeves: true }), FL));
      thing(LAPTOP, tx + dx, FL + 0.8, -10.55, 0);
      const pp = tintGeo(new THREE.BoxGeometry(0.22, 0.01, 0.3), 0xfaf7f0); pp.translate(tx + dx + 0.4, FL + 0.805, -10.5); bookGeos.push(pp);
    }
  }
  U.box(walnut, 0.75, 1.12, 0.5, RX, FL + 0.56, -12.2); U.box(walnut, 0.85, 0.06, 0.6, RX, FL + 1.15, -12.25);
  const counsel = stand(RX, -11.55, Math.PI, randomLook(RI, { bag: null, suit: 0x15161b, shirt: 0x2f6a4a, sleeves: true })); counsel.root.position.y = FL;
  U.box(walnut, 1.6, 0.8, 0.7, 13.3, FL + 0.4, -13.4); thing(LAPTOP, 13.3, FL + 0.82, -13.4, -Math.PI / 2);
  seated.push(sit(12.5, -13.4, Math.PI / 2, randomLook(RI, { bag: null }), FL));
  U.box(walnut, 1.3, 1.0, 0.08, 29.3, FL + 0.5, -12.1); U.box(walnut, 0.08, 1.0, 1.3, 28.65, FL + 0.5, -12.75); U.box(walnut, 1.4, 0.25, 1.4, 29.3, FL + 0.125, -12.75);
  // barierka i ławy publiczności
  for (const [a, b] of [[10.6, 20.2], [22.2, 31.8]]) { U.box(walnut, b - a, 0.06, 0.1, (a + b) / 2, FL + 0.95, -7.6); for (let x = a + 0.1; x < b; x += 0.32) U.box(walnut, 0.04, 0.9, 0.04, x, FL + 0.45, -7.6); }
  for (const z of [-5.7, -3.8, -1.9]) for (const [a, b] of [[11.4, 19.6], [22.8, 31.0]]) {
    const L = b - a, mx = (a + b) / 2;
    U.box(walnut, L, 0.07, 0.48, mx, FL + 0.45, z); U.box(walnut, L, 0.55, 0.06, mx, FL + 0.8, z + 0.24);
    for (let x = a + 0.2; x < b; x += 2.0) U.box(walnut, 0.06, 0.45, 0.42, x, FL + 0.22, z);
    for (let x = a + 0.5; x < b - 0.2; x += 0.85) if (RU() < 0.5) seated.push(sit(x, z, Math.PI, randomLook(RI, { bag: null }), FL));
  }
  const courtLight = new THREE.PointLight(0xffe2b8, 28, 15, 2); courtLight.position.set(RX, FL + 3.6, -10); inside.add(courtLight);

  U.build(inside);
  inside.add(new THREE.Mesh(mergeGeometries(bookGeos), PERSON_MAT));
  // lampy CC0 z Poly Haven na piętrze
  {
    const warn = e => console.warn('model CC0:', e), rod = (x, z, y0) => { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, C2 - y0, 6), M.gold); r.position.set(x, (C2 + y0) / 2, z); inside.add(r); };
    for (const tz of libTables) place(inside, 'Chandelier_02', { x: -19.6, z: tz, top: C2 - 2.6, s: 1.25, shadow: false }).then(() => rod(-19.6, tz, C2 - 2.6), warn);
    for (const x of [RX - 5.5, RX, RX + 5.5]) for (const z of [-6.8, -12.2]) place(inside, 'modern_ceiling_lamp_01', { x, z, top: C2 - 2.8, s: 1.2, shadow: false }).then(() => rod(x, z, C2 - 2.8), warn);
    place(inside, 'potted_plant_02', { x: -11.2, y: FL, z: -1.1, s: 1.5, shadow: !mobile }).catch(warn);
    place(inside, 'vintage_wooden_drawer_01', { x: -11.25, y: FL, z: -11.8, ry: -Math.PI / 2, s: 1.0, shadow: !mobile, fix: o => o.traverse(c => { if (/drawer/i.test(c.name) && !c.isMesh) c.position.z = 0; }) }).catch(warn);
    place(inside, 'ArmChair_01', { x: -14.2, y: FL, z: -2.0, ry: Math.PI + 0.6, s: 1.0, shadow: !mobile }).catch(warn);
    place(inside, 'ArmChair_01', { x: -16.0, y: FL, z: -1.6, ry: Math.PI - 0.4, s: 1.0, shadow: !mobile }).catch(warn);
    for (const z of [-4.2, -9.0, -13.8]) place(inside, 'fancy_picture_frame_01', { x: 31.86, y: FL + 3.4, z, ry: -Math.PI / 2, s: 2.0, raw: true, shadow: false }).catch(warn);
    place(inside, 'vintage_grandfather_clock_01', { x: -24.45, y: FL, z: -0.5, ry: Math.PI, center: true, shadow: !mobile }).catch(warn);
    for (const tz of libTables) place(inside, 'book_encyclopedia_set_01', { x: -21.9, y: FL + 0.8, z: tz - 0.35, ry: 0.15, s: 0.9, shadow: false }).catch(warn);
    for (const tx of [RX - 5.0, RX + 5.0]) place(inside, 'binder_notebook', { x: tx - 0.4, y: FL + 0.8, z: -10.75, ry: Math.PI, center: true, shadow: false }).catch(warn);
    place(inside, 'ClassicConsole_01', { x: 10.95, y: FL, z: -6.0, ry: Math.PI / 2, s: 1.0, shadow: !mobile }).catch(warn);
    place(inside, 'potted_plant_02', { x: 11.3, y: FL, z: -17.3, ry: 2, s: 1.5, shadow: !mobile }).catch(warn);
  }

  // światła wnętrza
  inside.add(new THREE.HemisphereLight(0xfffaf0, 0xcfc4b0, 1.05));
  const sun = new THREE.DirectionalLight(0xfff0d8, 1.6); sun.position.set(16, 40, 8); sun.target.position.set(0, 0, -20);
  sun.castShadow = !mobile; sun.shadow.mapSize.set(4096, 4096); sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 30, bottom: -30, near: 5, far: 120 }); sun.shadow.bias = -0.0004;
  inside.add(sun, sun.target);
  const labLight = new THREE.PointLight(0x8fb8ff, 45, 16, 2); labLight.position.set(18, 4.2, -31); inside.add(labLight);
  const stageLight = new THREE.PointLight(0xffe2b0, 40, 16, 2); stageLight.position.set(-18, 5.5, -35); inside.add(stageLight);

  /* --------- Post-processing --------- */
  let composer = null, bloom = null, ao = null, qT = 0, qN = 0;
  if (!mobile) {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    ao = new GTAOPass(scene, camera, 1024, 1024);
    ao.updateGtaoMaterial({ radius: 0.55, distanceExponent: 1.2, thickness: 1.2, scale: 1 });
    ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
    ao.blendIntensity = 0.85; composer.addPass(ao);
    // Safari: pojedyncze piksele NaN/Inf (np. z bardzo jasnych żarówek) rozmazują się w poświacie w czarne pasy — czyścimy je przed bloomem
    composer.addPass(new ShaderPass({
      uniforms: { tDiffuse: { value: null } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); bool bad = !(c.r == c.r) || !(c.g == c.g) || !(c.b == c.b) || !(c.a == c.a) || c.r > 6e4 || c.g > 6e4 || c.b > 6e4; if (bad) c = vec4(0.0, 0.0, 0.0, 1.0); gl_FragColor = vec4(clamp(c.rgb, 0.0, 40.0), c.a); }',
    })); if (/[?&]ao=0/.test(location.search)) ao.enabled = false;
    bloom = new UnrealBloomPass(new THREE.Vector2(1024, 1024), 0.6, 0.55, 0.85);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }

  /* --------- Kamera i stan --------- */
  const kp = k => (mobile && k.m ? k.m : k);
  const curPos = new THREE.CatmullRomCurve3(KEYS.map(k => new THREE.Vector3(...kp(k).pos)), false, 'centripetal');
  const curTgt = new THREE.CatmullRomCurve3(KEYS.map(k => new THREE.Vector3(...kp(k).tgt)), false, 'centripetal');
  const N = KEYS.length - 1;
  let uTarget = 0, uCur = 0, ptrX = 0, ptrY = 0, pX = 0, pY = 0, shift = { x: 0, y: 0 }, W = 1, Hh = 1;
  let isInside = null, running = true, still = false;
  const tmpP = new THREE.Vector3(), tmpT = new THREE.Vector3(), proj = new THREE.Vector3();
  const OUT_BG = new THREE.Color(0x0a1d36), IN_BG = new THREE.Color(0xefe9dd), BG_FOG = new THREE.Color(0x2c251e);
  scene.backgroundRotation.set(0, BG_ROT, 0); scene.backgroundIntensity = 0.55;
  scene.fog = new THREE.Fog(OUT_BG.clone(), 70, 330);

  function setInside(v) {
    if (v === isInside) return; isInside = v;
    inside.visible = v; outside.visible = !v;
    scene.background = v ? IN_BG : bgOut;
    scene.fog.color.copy(v ? IN_BG : bgOut ? BG_FOG : OUT_BG); scene.fog.near = v ? 30 : 90; scene.fog.far = v ? 110 : 420;
    scene.environment = v ? envIn : (envOut || envIn);
    scene.environmentIntensity = v ? 0.55 : (envOut ? 0.6 : 0.25);
    renderer.toneMappingExposure = v ? 0.88 : 1.05;
    if (bloom) { bloom.strength = v ? 0.2 : 0.42; bloom.threshold = v ? 1.25 : 0.92; }
    onState && onState({ inside: v });
  }

  function resize() {
    W = canvas.clientWidth || window.innerWidth; Hh = canvas.clientHeight || window.innerHeight;
    renderer.setSize(W, Hh, false); composer && composer.setSize(W, Hh);
    camera.aspect = W / Hh; camera.updateProjectionMatrix(); applyShift();
  }
  function applyShift() { camera.setViewOffset(W, Hh, -shift.x, shift.y, W, Hh); }

  const clock = new THREE.Clock();
  let flashEl = null;
  function frame() {
    if (!running) return;
    requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
    uCur += (uTarget - uCur) * Math.min(1, dt * (still ? 60 : 3.0));
    pX += (ptrX - pX) * Math.min(1, dt * 2); pY += (ptrY - pY) * Math.min(1, dt * 2);
    const u = clamp(uCur / N, 0, 1);
    curPos.getPoint(u, tmpP); curTgt.getPoint(u, tmpT);
    tmpP.x += pX * 0.5; tmpP.y += pY * 0.3;
    camera.position.copy(tmpP); camera.lookAt(tmpT);

    const z = tmpP.z, y = tmpP.y, ax = Math.abs(tmpP.x);
    setInside(z < 0.5 && y < 15.4 && ax < 31.5);
    const fDoor = ax < 4 && y < 7 ? 1 - Math.abs(z - 0.6) / 2.2 : 0;
    const fRoof = ax < 10.5 && z < 0 && z > -19 ? 1 - Math.abs(y - 15.6) / 2.4 : 0;
    const flash = Math.pow(clamp(Math.max(fDoor, fRoof)), 1.4);
    if (flashEl) flashEl.style.opacity = flash.toFixed(3);

    const open = smooth(0.6, 2.1, uCur);
    leaves.forEach(({ pivot, s }) => { pivot.rotation.y = s * -1.45 * open; });
    banners.forEach((b, i) => { b.rotation.x = Math.sin(t * 0.7 + i * 1.7) * 0.012; b.rotation.z = Math.sin(t * 0.45 + i) * 0.004; });

    if (!still) {
      if (outside.visible) { crowdOut.forEach(w => walk(w, dt)); talkOut.forEach((q, i) => (i % 3 === 0 ? q.talk(t, i) : q.stand())); }
      if (inside.visible) {
        beam.rotation.z = Math.sin(t * 0.6) * 0.07; pans.forEach(p => { p.rotation.z = -beam.rotation.z; });
        dust.rotation.y = t * 0.05; core.rotation.y = t * 0.25; ico.rotation.x = t * 0.15; ring2.rotation.z = t * 0.4;
        panels.forEach((p, i) => {
          const d = p.userData, a = d.a0 + t * 0.12;
          p.position.set(BRAIN.x + Math.cos(a) * d.r, d.y0 + Math.sin(t * 0.7 + i) * 0.18, BRAIN.z + Math.sin(a) * d.r);
          p.quaternion.copy(camera.quaternion);
        });
        panels.forEach((p, i) => {
          const q = panels[(i + 1) % nP].position;
          linkPos.set([BRAIN.x, BRAIN.y, BRAIN.z, p.position.x, p.position.y, p.position.z, p.position.x, p.position.y, p.position.z, q.x, q.y, q.z], i * 12);
          const f1 = (t * 0.45 + i / nP) % 1, f2 = (t * 0.32 + i / nP + 0.5) % 1;
          pulses[i * 2].position.lerpVectors(BRAIN, p.position, f1);
          pulses[i * 2 + 1].position.lerpVectors(p.position, q, f2);
        });
        links.geometry.attributes.position.needsUpdate = true;
        neurons.rotation.y = t * 0.08; neurons.rotation.x = Math.sin(t * 0.2) * 0.2;
        const pulse = 1 + Math.sin(t * 2.2) * 0.06; core.children[0].scale.setScalar(pulse);
        crowdIn.forEach(w => walk(w, dt));
        seated.forEach((m, i) => { m.userData.r ??= m.rotation.y; m.rotation.y = m.userData.r + Math.sin(t * 0.5 + i * 1.7) * 0.12; });
        talkers.forEach((q, i) => (i % 2 === 0 ? q.talk(t, i) : (q.stand(), q.body.rotation.y = Math.sin(t * 0.7 + i) * 0.1)));
        speaker.present(t); speaker.root.rotation.y = 0.3 + Math.sin(t * 0.45) * 0.55;
        labStand.forEach((q, i) => q.talk(t, i + 3)); teamPresenter.present(t + 2); gabAssistant.talk(t, 31); globeRef.rotation.y = t * 0.15;
        holoPeople.forEach((q, i) => (i === 1 ? q.talk(t, 20) : (q.stand(), q.body.rotation.y = Math.sin(t * 0.8 + i) * 0.12)));
        holoObj.rotation.y = t * 0.8; holoObj.rotation.x = t * 0.3; holoRing.rotation.z = -t * 0.6; holoRing.position.y = 1.55 + Math.sin(t * 1.6) * 0.06;
        for (let k = 0; k < 6; k++) leds.setColorAt(Math.floor(Math.random() * ledN), ledCol[Math.floor(Math.random() * 4)]); leds.instanceColor.needsUpdate = true; reception.forEach((q, i) => (i ? q.talk(t, 7) : q.stand()));
        const si = Math.floor(t / 6.5) % slides.length; if (confScreen.material.map !== slides[si]) { confScreen.material.map = slides[si]; confScreen.material.needsUpdate = true; }
      }
    }

    if (onHotspots) {
      const list = HOTSPOTS.map(h => {
        const near = Math.abs(uCur - h.key) < 0.42 && h.inside === isInside && flash < 0.3;
        if (!near) return { id: h.id, visible: false };
        proj.set(...h.pos).project(camera);
        const vis = proj.z < 1 && Math.abs(proj.x) < 1.05 && Math.abs(proj.y) < 1.05;
        return { id: h.id, visible: vis, x: (proj.x * 0.5 + 0.5) * W, y: (-proj.y * 0.5 + 0.5) * Hh, label: h.label };
      });
      onHotspots(list);
    }
    composer ? composer.render() : renderer.render(scene, camera);
    // automatyczna jakość: gdy przez 3 s średnio < 40 kl./s, wyłączamy AO, a potem obniżamy rozdzielczość
    if (ao && !still && t > 6) { qT += dt; qN++; if (qT > 3) { const fps = qN / qT; qT = 0; qN = 0;
      if (fps < 40 && ao.enabled) ao.enabled = false;
      else if (fps < 34 && renderer.getPixelRatio() > 1) { renderer.setPixelRatio(1); renderer.setSize(W, Hh, false); composer.setSize(W, Hh); } } }
  }

  resize();
  setInside(false);
  renderer.compile(scene, camera);
  frame();

  return {
    setProgress(u) { uTarget = clamp(u, 0, N); },
    jump(u) { uTarget = uCur = clamp(u, 0, N); },
    setPointer(x, y) { ptrX = x; ptrY = y; },
    setShift(x, y) { shift = { x, y }; applyShift(); },
    setStill(v) { still = v; },
    setFlashEl(el) { flashEl = el; },
    resize,
    pause() { running = false; },
    resume() { if (!running) { running = true; clock.getDelta(); frame(); } },
  };
}
