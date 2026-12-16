// moduł greenery — zieleń wnętrza (hol / atrium):
//  • żywa ściana nad atrium: karty z fotograficznych liści (ambientCG LeafSet022/024/004, CC0) + wystające liście 3D + paprocie (Poly Haven fern_02)
//  • wiszące donice na wspornikach przy krawędzi stropu z prawdziwymi spadającymi pnączami (liście LeafSet004 w kształcie serca, jak epipremnum),
//    kołyszą się w shaderze (jeden draw call na wszystkie liście)
//  • podłużne donice z włóknocementu z paprociami zamiast pudełek z „trawą”
//  • na telefonach: zamienniki kulkowych roślin w holu z kart liści
// Wszystko w try/catch — błąd tutaj nie psuje sceny. Stare obiekty (kulki) ukrywamy dopiero, gdy nowe są gotowe.
export function build(ctx) {
  const { THREE, inside, mobile } = ctx;
  if (!THREE || !inside) return;
  const R = ctx.rng ? ctx.rng(9071) : Math.random;
  const warn = e => console.warn('greenery:', e);
  const safe = (name, fn) => { try { return fn(); } catch (e) { console.warn('greenery/' + name + ':', e); return null; } };
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const UP = V(0, 1, 0), XA = V(1, 0, 0), DOWN = V(0, -1, 0);
  const near = (a, b, e = 0.02) => Math.abs(a - b) < e;
  const merge = ctx.mergeGeometries;
  const K = mobile ? 0.5 : 1;   // gęstość

  /* ---------------- bufor geometrii (liście, łodygi, karty) ---------------- */
  class Buf {
    constructor(color = true, sway = true) { this.p = []; this.n = []; this.uv = []; this.c = []; this.s = []; this.i = []; this.vc = 0; this.color = color; this.sway = sway; }
    v(p, n, u, v, c, s) {
      this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.uv.push(u, v);
      if (this.color) this.c.push(c[0], c[1], c[2]);
      if (this.sway) this.s.push(s ? s[0] : 0, s ? s[1] : 0, s ? s[2] : 0);
      return this.vc++;
    }
    tri(a, b, c) { this.i.push(a, b, c); }
    geo() {
      if (!this.vc) return null;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
      if (this.color) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
      if (this.sway) g.setAttribute('aSw', new THREE.Float32BufferAttribute(this.s, 3));
      g.setIndex(this.i); g.computeBoundingSphere();
      return g;
    }
    get tris() { return this.i.length / 3; }
  }

  /* ---------------- materiały ---------------- */
  const SW = { value: 0 };   // czas dla kołysania
  const addSway = (mat, key) => {
    mat.onBeforeCompile = sh => {
      sh.uniforms.uSwT = SW;
      sh.vertexShader = 'attribute vec3 aSw;\nuniform float uSwT;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float swT = uSwT * 0.75 + aSw.y;
        transformed.x += aSw.x * (sin(swT) + 0.35 * sin(swT * 2.3 + 1.7));
        transformed.z += aSw.x * 0.75 * cos(swT * 0.81 + 0.6);
        transformed += objectNormal * aSw.z * sin(uSwT * 2.7 + aSw.y * 7.0 + position.y * 3.0);`);
    };
    mat.customProgramCacheKey = () => key;
  };
  const vineMat = new THREE.MeshStandardMaterial({ color: 0xbccaa9, roughness: 0.5, metalness: 0, side: THREE.DoubleSide, alphaTest: 0.5, vertexColors: true });
  addSway(vineMat, 'greenery-vine');
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x4a6634, roughness: 0.8, side: THREE.DoubleSide });
  addSway(stemMat, 'greenery-stem');
  const clusterMat = new THREE.MeshStandardMaterial({ color: 0xc9d4bd, roughness: 0.72, side: THREE.DoubleSide, alphaTest: 0.5, vertexColors: true });
  const potMat = new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0.0, vertexColors: true });
  const hwMat = new THREE.MeshStandardMaterial({ color: 0x2b2926, roughness: 0.45, metalness: 0.55 });
  const planterMat = new THREE.MeshStandardMaterial({ color: 0x5d6064, roughness: 0.88, metalness: 0 });
  const soilMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
  const mossMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });

  // liście z przezroczystością renderowane przez GTAO jako pełne prostokąty — wyłączamy je z przebiegu normalnych AO
  const noAO = m => {
    m.onBeforeRender = (r, s, c, g, mat) => { if (g && g.drawRange) g.drawRange.count = mat && mat.isMeshNormalMaterial ? 0 : Infinity; };
    m.onAfterRender = (r, s, c, g) => { if (g && g.drawRange) g.drawRange.count = Infinity; };
    return m;
  };

  /* ---------------- tekstury ---------------- */
  const texURL = (slug, file) => new URL(`${slug}/${file}`, ctx.TB).href;
  const load = (slug, file, srgb) => ctx.TL.loadAsync(texURL(slug, file)).then(t => { if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; });
  const tex = (w, h, draw, rep) => {
    const t = ctx.canvasTex(w, h, draw);
    if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
    return t;
  };
  const speckle = (base, cols, n, rmax) => (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) {
      g.fillStyle = cols[Math.floor(R() * cols.length)]; g.globalAlpha = 0.35 + R() * 0.5;
      g.beginPath(); g.ellipse(R() * w, R() * h, 1 + R() * rmax, 1 + R() * rmax * 0.7, R() * 3, 0, 7); g.fill();
    }
    g.globalAlpha = 1;
  };
  safe('moss', () => { mossMat.map = tex(256, 256, speckle('#18210f', ['#223018', '#2b3c1e', '#141a0c', '#33472a', '#2a2317', '#1f2c14'], 2600, 5), [16, 6]); });
  safe('soil', () => { soilMat.map = tex(128, 128, speckle('#2a2019', ['#3a2d22', '#1c1611', '#4a3a2c', '#5a4a3a', '#2f3a22'], 900, 2.5), [3, 1]); });
  safe('planter', () => {
    planterMat.userData.worldUV = 1.2;
    if (ctx.pbrTex) ctx.pbrTex(planterMat, 'painted_plaster_wall', { color: 0x7b7e82, rough: 0.9, normal: 0.7 });
  });

  // kępa liści na płótnie: kolor (nieprzezroczysty, tło ciemnozielone — bez czarnych obwódek) + osobna maska alfa
  const makeCluster = () => {
    const sets = [['LeafSet022', 3, 2, 0.35], ['LeafSet024', 3, 3, 0.35], ['LeafSet004', 3, 2, 0.3]];
    return Promise.all(sets.map(([s]) => Promise.all([load(s, `${s}_diff.jpg`), load(s, `${s}_opacity.png`)]))).then(imgs => {
      const A = 512, SZ = mobile ? 512 : 1024, F = SZ / 1024;
      const atl = imgs.map(([d, o]) => {
        const c = document.createElement('canvas'); c.width = c.height = A; const g = c.getContext('2d', { willReadFrequently: true });
        g.drawImage(o.image, 0, 0, A, A); const op = g.getImageData(0, 0, A, A);
        g.drawImage(d.image, 0, 0, A, A); const px = g.getImageData(0, 0, A, A);
        const mk = g.createImageData(A, A);
        for (let i = 0; i < px.data.length; i += 4) { px.data[i + 3] = op.data[i]; mk.data[i] = mk.data[i + 1] = mk.data[i + 2] = 255; mk.data[i + 3] = op.data[i]; }
        g.putImageData(px, 0, 0);
        const m = document.createElement('canvas'); m.width = m.height = A; m.getContext('2d').putImageData(mk, 0, 0);
        const shade = rgba => { const s = document.createElement('canvas'); s.width = s.height = A; const q = s.getContext('2d'); q.drawImage(c, 0, 0); q.globalCompositeOperation = 'source-atop'; q.fillStyle = rgba; q.fillRect(0, 0, A, A); return s; };
        return { tones: [shade('rgba(8,22,6,0.58)'), shade('rgba(10,26,8,0.32)'), shade('rgba(20,40,10,0.08)')], mask: m };
      });
      const col = document.createElement('canvas'); col.width = col.height = SZ; const gc = col.getContext('2d');
      const msk = document.createElement('canvas'); msk.width = msk.height = SZ; const gm = msk.getContext('2d');
      gc.fillStyle = '#1b2914'; gc.fillRect(0, 0, SZ, SZ); gm.fillStyle = '#000'; gm.fillRect(0, 0, SZ, SZ);
      const N = mobile ? 300 : 420;
      for (let i = 0; i < N; i++) {
        const tone = i < N * 0.4 ? 0 : i < N * 0.75 ? 1 : 2;
        let si = 0; const pick = R(); si = pick < sets[0][3] ? 0 : pick < sets[0][3] + sets[1][3] ? 1 : 2;
        const [, cols, rows] = sets[si], cw = A / cols, ch = A / rows;
        const cx = Math.floor(R() * cols), cy = Math.floor(R() * rows);
        const dw = (130 + R() * 100) * F, dh = dw * (ch / cw), half = 0.5 * Math.hypot(dw, dh);
        const rmax = Math.max(10, SZ / 2 - half - 4), ang = R() * 6.283, rr = rmax * Math.sqrt(R());
        const x = SZ / 2 + Math.cos(ang) * rr, y = SZ / 2 + Math.sin(ang) * rr, rot = R() * 6.283;
        for (const [g, src] of [[gc, atl[si].tones[tone]], [gm, atl[si].mask]]) {
          g.save(); g.translate(x, y); g.rotate(rot); g.drawImage(src, cx * cw, cy * ch, cw, ch, -dw / 2, -dh / 2, dw, dh); g.restore();
        }
      }
      const tc = new THREE.CanvasTexture(col); tc.colorSpace = THREE.SRGBColorSpace; tc.anisotropy = 8;
      const tm = new THREE.CanvasTexture(msk); tm.anisotropy = 8;
      return [tc, tm];
    });
  };

  /* ---------------- pomocnicze bryły ---------------- */
  const colorGeo = (g, hex) => {
    const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
  };
  const rodGeo = (a, b, r, seg = 5) => {
    const d = b.clone().sub(a), L = d.length(); const g = new THREE.CylinderGeometry(r, r, L, seg, 1, true);
    g.translate(0, L / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())); g.translate(a.x, a.y, a.z); return g;
  };
  // donica toczona (promień 1, wysokość 1, skalowana); kolejność profilu jak potGeo w world.js (normalne na zewnątrz)
  const POT_PROFILE = [[0, 0], [0.6, 0], [0.68, 0.02], [0.84, 0.16], [0.95, 0.46], [0.99, 0.82], [1.01, 0.96], [1.04, 1.0], [0.96, 1.0], [0.94, 0.9], [0, 0.9]];
  const potUnit = new THREE.LatheGeometry(POT_PROFILE.map(([r, h]) => new THREE.Vector2(r, h)), mobile ? 14 : 22);
  const potGeos = [], hwHang = [], hwWall = [], planterGeos = [], soilGeos = [];
  const POT_COLS = [0xe6e0d4, 0xcfc7b8, 0x34373b, 0xb4643f, 0x8e9a86, 0xe6e0d4];
  const addPot = (x, y, z, r, h, hex) => {
    const g = potUnit.clone(); g.scale(r, h, r); g.translate(x, y, z); potGeos.push(colorGeo(g, hex));
    const s = new THREE.CircleGeometry(r * 0.95, mobile ? 12 : 18); s.rotateX(-Math.PI / 2); s.translate(x, y + h * 0.92, z); potGeos.push(colorGeo(s, 0x2a2018));
    return y + h;   // wysokość krawędzi
  };

  /* ---------------- liście i pnącza ---------------- */
  const leaves = new Buf(true, true), stems = new Buf(false, true), cards = new Buf(true, false);
  const tintC = (k = 1) => { const b = (0.66 + R() * 0.4) * k; return [b * (0.9 + R() * 0.14), b, b * (0.84 + R() * 0.14)]; };
  // liść z atlasu LeafSet004 (3×2, ogonek na dole komórki): siatka 3×3, złożony wzdłuż nerwu i podwinięty na końcu
  const leaf = (buf, base, dir, face, w, h, { fold = 0.3, curl = -0.1, sw = 0, ph = 0, fl = 0.01, tint = null, cell = -1 } = {}) => {
    const d = dir.clone().normalize(), r = new THREE.Vector3().crossVectors(d, face);
    if (r.lengthSq() < 1e-6) r.crossVectors(d, Math.abs(d.y) < 0.9 ? UP : XA);
    r.normalize(); const n = new THREE.Vector3().crossVectors(r, d).normalize();
    const cl = cell >= 0 ? cell : Math.floor(R() * 6), c = cl % 3, rw = Math.floor(cl / 3) % 2;
    const u0 = c / 3 + 0.006, u1 = (c + 1) / 3 - 0.006, v0 = 1 - (rw + 1) / 2 + 0.006, v1 = 1 - rw / 2 - 0.006;
    const t = tint || tintC(), i0 = buf.vc, p = V(), nn = V();
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
      const u = i / 2, v = j / 2, e = Math.abs(u - 0.5) * 2;
      p.copy(base).addScaledVector(d, v * h).addScaledVector(r, (u - 0.5) * w).addScaledVector(n, fold * e * w * 0.22 + curl * v * v * h);
      nn.copy(n).addScaledVector(r, (0.5 - u) * fold * 1.2).addScaledVector(d, -curl * v * 1.5).normalize();
      buf.v(p, nn, u0 + (u1 - u0) * u, v0 + (v1 - v0) * v, t, [sw, ph, fl * v]);
    }
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const a = i0 + j * 3 + i; buf.tri(a, a + 1, a + 4); buf.tri(a, a + 4, a + 3); }
  };
  const frame = (T, ref) => {
    const N = new THREE.Vector3().crossVectors(T, ref);
    if (N.lengthSq() < 1e-4) N.crossVectors(T, Math.abs(T.y) < 0.9 ? UP : XA);
    N.normalize(); return [N, new THREE.Vector3().crossVectors(T, N).normalize()];
  };
  // łodyga: rurka o 3 ściankach
  const tube = (buf, pts, r0, r1, swOf, ph, ref) => {
    const n = pts.length, base = buf.vc;
    for (let i = 0; i < n; i++) {
      const T = (i < n - 1 ? pts[i + 1].clone().sub(pts[i]) : pts[i].clone().sub(pts[i - 1])).normalize();
      const [N, B] = frame(T, ref), r = r0 + (r1 - r0) * i / (n - 1), w = swOf(pts[i]);
      for (let k = 0; k < 3; k++) { const a = k * 2.0944, d = N.clone().multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a)); buf.v(pts[i].clone().addScaledVector(d, r), d, 0, 0, null, [w, ph, 0]); }
    }
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < 3; k++) { const a = base + i * 3 + k, b = base + i * 3 + (k + 1) % 3; buf.tri(a, b, b + 3); buf.tri(a, b + 3, a + 3); }
  };
  // spadające pnącze: przewiesza się przez krawędź donicy i opada; liście naprzemiennie, mniejsze ku końcowi
  const strand = (start, out, L, ph, rimY, o = {}) => {
    const reach = o.reach ?? 0.05, leafW = o.leafW ?? 0.17, step = o.leafStep ?? (mobile ? 0.12 : 0.095), swK = o.swK ?? 1;
    const lat = new THREE.Vector3().crossVectors(UP, out).normalize();
    const p1 = R() * 6.28, p2 = R() * 6.28, drift = (R() - 0.5) * 0.1;
    const pts = [start.clone(), start.clone().addScaledVector(out, 0.05).addScaledVector(UP, 0.035), start.clone().addScaledVector(out, 0.11).addScaledVector(UP, -0.03)];
    const n = Math.max(3, Math.ceil(L / 0.25));
    for (let k = 1; k <= n; k++) {
      const d = 0.06 + (k / n) * L;
      pts.push(start.clone().addScaledVector(out, 0.12 + reach * Math.sqrt(d) + 0.025 * Math.sin(d * 2.3 + p1))
        .addScaledVector(lat, drift * d + 0.035 * Math.sin(d * 1.7 + p2)).addScaledVector(UP, -d));
    }
    const cur = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), len = cur.getLength();
    const sw = q => Math.min(0.11, 0.0095 * Math.max(0, rimY - q.y) ** 2) * swK;
    tube(stems, cur.getSpacedPoints(Math.max(4, Math.round(len / (mobile ? 0.22 : 0.14)))), 0.0055, 0.003, sw, ph, out);
    let th = R() * 6.28;
    for (let s = 0.06 + R() * 0.04; s < len - 0.01; s += step * (0.8 + R() * 0.4)) {
      const u = s / len, P = cur.getPointAt(u), T = cur.getTangentAt(u);
      const [N, B] = frame(T, out); th += 2.2 + R() * 0.5;
      const side = N.clone().multiplyScalar(Math.cos(th)).addScaledVector(B, Math.sin(th)).addScaledVector(out, 0.8);
      side.addScaledVector(T, -side.dot(T)); if (side.lengthSq() < 1e-6) side.copy(out); side.normalize();
      const dir = side.clone().multiplyScalar(0.55).add(DOWN).add(V(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(0.4)).normalize();
      const face = side.clone().addScaledVector(UP, 0.25).addScaledVector(out, 0.3);
      const f = 1 - 0.45 * u ** 1.6, w = leafW * (0.8 + R() * 0.4) * f;
      leaf(leaves, P.clone().addScaledVector(side, 0.01), dir, face, w, w * 1.5, { sw: sw(P), ph, fl: 0.012, tint: tintC(0.86 + 0.26 * u), curl: -0.05 - R() * 0.15, fold: 0.2 + R() * 0.3 });
    }
  };
  // kępa liści z ziemi w donicy (przewiesza się przez brzeg)
  const potTop = (cx, rimY, cz, r, n, sz = 1) => {
    for (let k = 0; k < n; k++) {
      const a = R() * 6.283, rr = Math.sqrt(R()) * r * 0.7, rad = V(Math.cos(a), 0, Math.sin(a));
      const base = V(cx + rad.x * rr, rimY - 0.03, cz + rad.z * rr);
      const dir = rad.clone().multiplyScalar(0.45 + R() * 0.8).addScaledVector(UP, 0.3 + R() * 0.8).normalize();
      const face = UP.clone().addScaledVector(dir, -dir.y).add(rad.clone().multiplyScalar(0.15));
      const w = (0.15 + R() * 0.08) * sz;
      leaf(leaves, base, dir, face, w, w * 1.5, { curl: -0.18 - R() * 0.2, fold: 0.3, fl: 0.01, ph: R() * 6 });
    }
  };

  /* ---------------- grupy ---------------- */
  const G = new THREE.Group(); G.name = 'greenery'; G.visible = false; inside.add(G);           // pnącza, donice wiszące (czekają na teksturę liści)
  const W = new THREE.Group(); W.name = 'greenery-wall'; W.visible = false; inside.add(W);      // żywa ściana (czeka na teksturę kęp)
  const P = new THREE.Group(); P.name = 'greenery-planters'; inside.add(P);                     // donice podłużne (od razu)
  const fernList = [];

  /* ---------------- stare obiekty do ukrycia ---------------- */
  const HANG = [];
  for (const sg of [-1, 1]) for (const z of [-3, -5.6, -8.2, -10.8, -13.4, -16]) HANG.push({ x: sg * 9.7, z, mount: V(sg * 10.22, 7.39, z) });
  for (const x of [-7.5, -5, -2.5, 2.5, 5, 7.5]) HANG.push({ x, z: -17.7, mount: V(x, 7.39, -18.05) });
  const GRASS = [[-15.6, -14.4, 0.8], [18, -41.4, 1.2], [3.6, -19.4, 0.8]];
  const kids = inside.children.slice();
  const isPlant = o => o.isMesh && !o.isInstancedMesh && o.material === ctx.PLANT_MAT;
  const oldWall = kids.filter(o => o.isInstancedMesh && o.geometry && o.geometry.type === 'IcosahedronGeometry' && o.count >= 500);
  const oldHang = kids.filter(o => isPlant(o) && near(o.position.y, 7.25) && HANG.some(h => near(o.position.x, h.x) && near(o.position.z, h.z)));
  const oldGrass = kids.filter(o => isPlant(o) && near(o.position.y, 0) && GRASS.some(([x, z]) => near(o.position.x, x) && near(o.position.z, z)));
  // telefony: rośliny holu to kulki z plantGeo (modele Poly Haven są tam pomijane) — zastępujemy je kartami liści
  const oldLobby = mobile ? kids.filter(o => isPlant(o) && near(o.position.y, 0) && Math.abs(o.position.x) < 12.5 && o.position.z < 0.5 && o.position.z > -20.6 && !oldGrass.includes(o)) : [];

  /* ---------------- 1. wiszące donice z pnączami ---------------- */
  safe('hanging', () => {
    HANG.forEach((h, i) => {
      const potR = 0.19 + R() * 0.04, potH = 0.24 + R() * 0.03, rimY = 6.96 + (R() - 0.5) * 0.08;
      addPot(h.x, rimY - potH, h.z, potR, potH, POT_COLS[i % POT_COLS.length]);
      // wspornik od krawędzi stropu, ogniwo i 3 linki do brzegu donicy
      const tip = V(h.x, h.mount.y, h.z), hook = V(h.x, 7.31, h.z);
      hwHang.push(rodGeo(h.mount, tip, 0.012, 6), rodGeo(tip, hook, 0.007, 5));
      const plate = new THREE.BoxGeometry(0.1, 0.012, 0.1); plate.translate(h.mount.x, 7.394, h.mount.z); hwHang.push(plate);
      const a0 = R() * 6.28;
      for (let k = 0; k < 3; k++) { const a = a0 + k * 2.094; hwHang.push(rodGeo(hook, V(h.x + Math.cos(a) * potR * 1.0, rimY - 0.015, h.z + Math.sin(a) * potR * 1.0), 0.0035, 4)); }
      // pnącza: 1–3 m (najniżej ~3.9 m nad posadzką)
      const nS = mobile ? 6 : 11, ph = i * 1.37;
      for (let k = 0; k < nS; k++) {
        const a = ((k + R() * 0.7) / nS) * 6.283, out = V(Math.cos(a), 0, Math.sin(a));
        const L = Math.min(3.05, (0.7 + 2.3 * R() ** 1.3) * (h.z < -17 ? 1.1 : 1));
        strand(V(h.x + out.x * potR * 0.9, rimY - 0.005, h.z + out.z * potR * 0.9), out, L, ph + R() * 0.7, rimY);
      }
      potTop(h.x, rimY, h.z, potR, mobile ? 18 : 34);
    });
  });

  /* ---------------- 2. żywa ściana nad atrium (ściana z = −18.0, x −9.8..9.8, y 7.75..14.55) ---------------- */
  const WZ = -17.99, WX = 9.8, WY0 = 7.75, WY1 = 14.55;
  safe('wall', () => {
    // podkład (mech/filc) i rama z brązowanej stali, rynna u dołu
    const back = new THREE.Mesh(new THREE.PlaneGeometry(WX * 2, WY1 - WY0), mossMat); back.position.set(0, (WY0 + WY1) / 2, WZ + 0.005); W.add(back);
    const bx = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); hwWall.push(g); };
    bx(WX * 2 + 0.16, 0.14, 0.3, 0, WY0 - 0.05, WZ + 0.15); bx(WX * 2 + 0.16, 0.06, 0.14, 0, WY1 + 0.03, WZ + 0.07);
    for (const s of [-1, 1]) bx(0.06, WY1 - WY0 + 0.1, 0.14, s * (WX + 0.05), (WY0 + WY1) / 2, WZ + 0.07);
    // karty z kępami liści: dwie warstwy na siatce z rozrzutem
    const st = mobile ? 0.5 : 0.36, sz = Math.sqrt(st / 0.36);
    for (let x = -WX + st / 2; x < WX; x += st) for (let y = WY0 + st / 2; y < WY1; y += st) {
      for (let layer = 0; layer < 2; layer++) {
        const c = V(x + (R() - 0.5) * st * 0.9, y + (R() - 0.5) * st * 0.9, WZ + (layer ? 0.11 + R() * 0.16 : 0.03 + R() * 0.06));
        const s = (layer ? 0.5 + R() * 0.3 : 0.65 + R() * 0.3) * sz, th = R() * 6.283, m = s * 0.42;
        c.x = Math.max(-WX + m, Math.min(WX - m, c.x)); c.y = Math.max(WY0 + m * 0.7, Math.min(WY1 - m * 0.5, c.y));   // nie przebijać szklanych ścian galerii ani nie wisieć pod stropem
        const e = new THREE.Euler(layer ? -0.15 + R() * 0.7 : (R() - 0.5) * 0.3, (R() - 0.5) * 0.5, 0);
        const rU = V(Math.cos(th), Math.sin(th), 0).applyEuler(e), rV = V(-Math.sin(th), Math.cos(th), 0).applyEuler(e);
        const nn = new THREE.Vector3().crossVectors(rU, rV).normalize().add(V(0, 0.15, 0.9)).normalize();
        const t = tintC(layer ? 1.05 : 0.8), i0 = cards.vc;
        for (const [a, b] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) cards.v(c.clone().addScaledVector(rU, a * s).addScaledVector(rV, b * s), nn, a + 0.5, b + 0.5, t, null);
        cards.tri(i0, i0 + 1, i0 + 2); cards.tri(i0, i0 + 2, i0 + 3);
      }
    }
    // pojedyncze liście 3D wystające ze ściany (lekko drgają)
    const nL = Math.round(1500 * K);
    for (let i = 0; i < nL; i++) {
      const base = V((R() * 2 - 1) * (WX - 0.05), WY0 + 0.05 + R() * (WY1 - WY0 - 0.1), WZ + 0.08 + R() * 0.2);
      const droop = R() < 0.25;
      const dir = V((R() - 0.5) * 0.9, droop ? -0.3 - R() * 0.6 : 0.15 + R() * 0.9, 0.45 + R() * 0.8).normalize();
      const face = V((R() - 0.5) * 0.4, 0.4, 1);
      const w = 0.12 + R() * 0.1;
      leaf(leaves, base, dir, face, w, w * 1.5, { fold: 0.25 + R() * 0.3, curl: -0.08 - R() * 0.15, fl: 0.006, ph: R() * 6, tint: tintC(0.8 + R() * 0.3) });
    }
    // pnącza zwisające z rynny pod ścianą (omijają wiszące donice)
    const nT = Math.round(28 * K);
    for (let i = 0; i < nT; i++) {
      const x = -WX + 0.3 + ((i + R() * 0.8) / nT) * (WX * 2 - 0.6);
      if (HANG.some(h => h.z < -17 && Math.abs(h.x - x) < 0.45)) continue;
      strand(V(x, WY0 + 0.03, WZ + 0.27), V((R() - 0.5) * 0.2, 0, 1).normalize(), 0.4 + R() * 1.1, R() * 6, WY0 + 0.03, { reach: 0.03, leafW: 0.15 });
    }
    // paprocie na ścianie (Poly Haven fern_02, wariant „a”), wyrastają w przód i lekko w górę
    if (!mobile) for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) {
      const out = V((R() - 0.5) * 0.3, 0.35 + R() * 0.3, 1).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(UP, out).multiply(new THREE.Quaternion().setFromAxisAngle(UP, R() * 6.283));
      fernList.push({ x: -8.9 + (i + 0.5) * (17.8 / 8) + (R() - 0.5) * 0.6, y: WY0 + 0.6 + (j + 0.5) * ((WY1 - WY0 - 1.0) / 3) + (R() - 0.5) * 0.6, z: WZ + 0.12, ry: 0, s: 1.05 + R() * 0.35, q });
    }
  });

  /* ---------------- 3. donice podłużne (zamiast pudełek „grass”) ---------------- */
  const rrect = (L, D, r) => {
    const s = new THREE.Shape(), x0 = -L / 2, y0 = -D / 2, x1 = L / 2, y1 = D / 2;
    s.moveTo(x0 + r, y0); s.lineTo(x1 - r, y0); s.quadraticCurveTo(x1, y0, x1, y0 + r); s.lineTo(x1, y1 - r); s.quadraticCurveTo(x1, y1, x1 - r, y1);
    s.lineTo(x0 + r, y1); s.quadraticCurveTo(x0, y1, x0, y1 - r); s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0); return s;
  };
  safe('planters', () => {
    for (const [x, z0, sc] of GRASS) {
      const L = 0.9 + 0.5 * sc, D = 0.44, H = 0.5 + 0.25 * (sc - 0.8), z = Math.max(z0, -42 + D / 2 + 0.06), y0 = 0.05;
      const body = new THREE.ExtrudeGeometry(rrect(L, D, 0.07), { depth: H - 0.03, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2, curveSegments: 5 });
      body.rotateX(-Math.PI / 2); body.translate(0, y0 + 0.015, 0);
      const pa = body.attributes.position;
      for (let i = 0; i < pa.count; i++) { const k = 0.9 + 0.1 * Math.min(1, Math.max(0, (pa.getY(i) - y0) / H)); pa.setXYZ(i, pa.getX(i) * k, pa.getY(i), pa.getZ(i) * k); }
      body.translate(x, 0, z); planterGeos.push(body);
      const plinth = new THREE.ExtrudeGeometry(rrect(L * 0.86, D * 0.8, 0.05), { depth: y0 + 0.01, bevelEnabled: false, curveSegments: 4 });
      plinth.rotateX(-Math.PI / 2); plinth.translate(x, 0, z); planterGeos.push(plinth);
      const top = y0 + H + 0.003;
      const soil = new THREE.PlaneGeometry(L * 0.98 - 0.06, D * 0.98 - 0.06); soil.rotateX(-Math.PI / 2); soil.translate(x, top, z); soilGeos.push(soil);
      // paprocie (desktop) albo kępa liści (telefon), do tego liście przewieszone przez krawędzie
      const nF = L > 1.4 ? 3 : 2;
      if (!mobile) for (let k = 0; k < nF; k++) fernList.push({ x: x + (k - (nF - 1) / 2) * (L / nF) * 1.05, y: top - 0.02, z, ry: R() * 6.283, s: 1.4 + R() * 0.25 });
      else for (let k = 0; k < 40; k++) {
        const bx = x + (R() - 0.5) * (L - 0.2), bz = z + (R() - 0.5) * (D - 0.15), rad = V(R() - 0.5, 0, R() - 0.5).normalize();
        const dir = rad.clone().multiplyScalar(0.3 + R() * 0.6).addScaledVector(UP, 0.5 + R() * 0.8).normalize(), w = 0.17 + R() * 0.08;
        leaf(leaves, V(bx, top, bz), dir, UP.clone().addScaledVector(dir, -dir.y), w, w * 1.5, { curl: -0.2 - R() * 0.2, fold: 0.3 });
      }
      for (let k = 0; k < (mobile ? 8 : 16); k++) {
        const sd = R() < 0.5 ? -1 : 1, out = V(0, 0, sd);
        const bx = x + (R() - 0.5) * (L - 0.15), base = V(bx, top - 0.01, z + sd * (D / 2 - 0.05));
        const dir = out.clone().multiplyScalar(0.8).addScaledVector(DOWN, 0.2 + R() * 0.6).add(V((R() - 0.5) * 0.4, 0, 0)).normalize();
        const w = 0.14 + R() * 0.06;
        leaf(leaves, base, dir, out.clone().addScaledVector(UP, 0.6), w, w * 1.5, { curl: -0.15, fold: 0.3, fl: 0.006 });
      }
    }
  });

  /* ---------------- 4. telefony: rośliny holu z kart liści zamiast kulek ---------------- */
  safe('mobileLobby', () => {
    for (const o of oldLobby) {
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      const s = o.scale.y || 1, hgt = o.geometry.boundingBox.max.y * s, x = o.position.x, z = o.position.z;
      if (hgt > 2.2) {   // drzewko w donicy
        const potH = 0.62 * s, rim = addPot(x, 0, z, 0.46 * s, potH, 0x3a3f47);
        const tr = rodGeo(V(x, rim - 0.06, z), V(x, rim + 1.5 * s, z), 0.035 * s, 6); potGeos.push(colorGeo(tr, 0x5a4330));
        const C = V(x, rim + 1.7 * s, z);
        for (let k = 0; k < 110; k++) {
          const u = R() * 6.283, v = Math.acos(2 * R() - 1), r = Math.cbrt(R());
          const off = V(Math.sin(v) * Math.cos(u) * 0.6, Math.cos(v) * 0.5, Math.sin(v) * Math.sin(u) * 0.6).multiplyScalar(r * s);
          const rad = off.clone().add(V(0, 0.15, 0)).normalize();
          const dir = rad.clone().add(V(R() - 0.5, R() - 0.3, R() - 0.5).multiplyScalar(0.5)).normalize(), w = (0.2 + R() * 0.1) * s;
          leaf(leaves, C.clone().add(off), dir, rad.clone().multiplyScalar(0.4).add(UP), w, w * 1.5, { curl: -0.15, fold: 0.35 });
        }
      } else {             // roślina liściasta w donicy
        const potH = 0.45 * s, rim = addPot(x, 0, z, 0.3 * s, potH, 0xe6e0d4);
        for (let k = 0; k < 46; k++) {
          const a = k * 2.4 + R() * 0.3, e = 0.4 + R() * 0.8, len = (0.2 + R() * 0.45) * s;
          const S = V(x + (R() - 0.5) * 0.1 * s, rim - 0.03, z + (R() - 0.5) * 0.1 * s), rad = V(Math.cos(a), 0, Math.sin(a));
          const Q = S.clone().add(V(rad.x * Math.cos(e), Math.sin(e), rad.z * Math.cos(e)).multiplyScalar(len));
          tube(stems, [S, Q], 0.006 * s, 0.004 * s, () => 0, 0, rad);
          const dir = rad.clone().multiplyScalar(0.9).addScaledVector(UP, 0.6 - 0.8 * R()).normalize(), w = (0.2 + R() * 0.1) * s;
          leaf(leaves, Q, dir, UP.clone().addScaledVector(dir, -dir.y), w, w * 1.5, { curl: -0.2, fold: 0.35 });
        }
      }
    }
  });

  /* ---------------- siatki ---------------- */
  const meshOf = (geos, mat, parent, { ao = true, cast = false } = {}) => {
    if (!geos.length) return null;
    const g = geos.length === 1 ? geos[0] : merge(geos); if (!g) return null;
    if (mat.userData.worldUV && ctx.worldUV) ctx.worldUV(g, mat.userData.worldUV);
    const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true; if (!ao) noAO(m); parent.add(m); return m;
  };
  const leafMesh = safe('leafMesh', () => { const g = leaves.geo(); if (!g) return null; const m = noAO(new THREE.Mesh(g, vineMat)); m.receiveShadow = true; G.add(m); return m; });
  safe('stemMesh', () => { const g = stems.geo(); if (g) { const m = new THREE.Mesh(g, stemMat); G.add(m); } });
  safe('potMesh', () => meshOf(potGeos, potMat, G, { cast: !mobile }));
  safe('hwMesh', () => { meshOf(hwHang, hwMat, G); meshOf(hwWall, hwMat, W); });
  safe('cardMesh', () => { const g = cards.geo(); if (g) W.add(noAO(new THREE.Mesh(g, clusterMat))); });
  safe('planterMesh', () => {
    meshOf(planterGeos, planterMat, P, { cast: !mobile }); meshOf(soilGeos, soilMat, P);
    if (P.children.length) oldGrass.forEach(o => { o.visible = false; });
  });

  /* ---------------- ładowanie tekstur i pokazanie ---------------- */
  Promise.all([load('LeafSet004', 'LeafSet004_diff.jpg', true), load('LeafSet004', 'LeafSet004_opacity.png', false)]).then(([d, o]) => {
    vineMat.map = d; vineMat.alphaMap = o; vineMat.needsUpdate = true;
    G.visible = true;
    oldHang.forEach(q => { q.visible = false; }); oldLobby.forEach(q => { q.visible = false; });
    if (!mobile) load('LeafSet004', 'LeafSet004_nor_gl.jpg', false).then(n => { vineMat.normalMap = n; vineMat.normalScale.set(0.7, 0.7); vineMat.needsUpdate = true; }, warn);
  }).catch(warn);
  makeCluster().then(([c, m]) => {
    clusterMat.map = c; clusterMat.alphaMap = m; clusterMat.needsUpdate = true;
    W.visible = true; oldWall.forEach(q => { q.visible = false; });
  }).catch(warn);
  if (fernList.length && ctx.instances) {
    ctx.instances(inside, 'fern_02', fernList.map(f => ({ x: f.x, y: f.y, z: f.z, ry: f.ry, s: f.s })), { pick: /fern_02_a$/ }).then(ims => {
      const m4 = new THREE.Matrix4();
      for (const im of ims || []) {
        im.geometry.computeBoundingBox(); const b = im.geometry.boundingBox;
        im.geometry.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
        fernList.forEach((f, i) => { m4.compose(V(f.x, f.y, f.z), f.q || new THREE.Quaternion().setFromAxisAngle(UP, f.ry), V(f.s, f.s, f.s)); im.setMatrixAt(i, m4); });
        im.instanceMatrix.needsUpdate = true; im.castShadow = false; im.geometry.computeBoundingSphere(); noAO(im);
      }
    }).catch(warn);
  }

  /* ---------------- dodatkowe rośliny w holu (desktop: modele Poly Haven w donicach) ---------------- */
  if (!mobile && ctx.addPlantIn) safe('extra', () => {
    for (const [x, z, s] of [[-11.1, -12.7, 1.05], [11.1, -12.7, 1.05], [-11.1, -4.9, 0.95]]) ctx.addPlantIn('leafy', x, z, s);
  });

  /* ---------------- kołysanie ---------------- */
  if (ctx.onTick) ctx.onTick((t, dt, vis) => { if (vis && vis.inside === false) return; SW.value = t; });
}
