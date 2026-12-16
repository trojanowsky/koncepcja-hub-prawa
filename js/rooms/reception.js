// moduł reception — recepcja CPNT w holu parteru (prawa strona wejścia, x 4..12, z 0..-8.5)
// Łukowa lada (marmurowy blat, ryflowany orzech, mosiądz, ukryte LED), ściana z lamelami i mosiężnymi literami 3D,
// ekran z wydarzeniami, kącik oczekiwania (sofa, fotele, stolik, dywan, lampa, rośliny), witryna z publikacjami, stojak z broszurami,
// recepcjonistki (pisanie, telefon), gość wpisujący się do księgi, goście czekający.
// Każdy fragment w osobnym try — błąd nigdy nie psuje sceny.

const DESK_C = { x: 12.6, z: -4.2 };       // środek łuku lady
const A0 = -0.8727, A1 = 0.8727;            // ±50°
const WALL_X = 11.6;                        // lico filcu ściany za ladą (lamele do 11.55, panel z literami do 11.53)
const WALL_Z0 = -0.02, WALL_Z1 = -7.38;     // zasięg ściany wzdłuż z
const INSET = { zc: -3.85, w: 4.7, y0: 1.95, y1: 4.55 };

export function build(ctx) {
  const { THREE, inside, mobile } = ctx;
  const warn = (what, e) => console.warn('recepcja:', what, e);
  const safe = (what, fn) => { try { return fn(); } catch (e) { warn(what, e); return null; } };
  const R = ctx.rng(4711);
  const ticks = [];

  /* ---------- pomocnicze: łuk lady ---------- */
  const Pd = (r, a) => ({ x: DESK_C.x - r * Math.cos(a), z: DESK_C.z + r * Math.sin(a) });
  const faceOut = a => Math.atan2(-Math.cos(a), Math.sin(a));   // twarzą od środka łuku (do gości)
  const faceIn = a => Math.atan2(Math.cos(a), -Math.sin(a));    // twarzą do środka łuku (do recepcjonistek)
  const at = (r, a, y = 0, ry = faceOut(a)) => { const g = new THREE.Group(); const p = Pd(r, a); g.position.set(p.x, y, p.z); g.rotation.y = ry; inside.add(g); return g; };

  // bryła łukowa (pierścień wycinka) z normalnymi i UV w metrach
  function arcGeo(r0, r1, y0, y1, a0, a1, seg, uvs = 1) {
    const pos = [], nor = [], uv = [];
    const P = (r, a, y) => [DESK_C.x - r * Math.cos(a), y, DESK_C.z + r * Math.sin(a)];
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const quad = (v, n, t) => {   // v: 4 wierzchołki dookoła, n: 4 normalne, t: 4 UV
      const nn = [n[0][0] + n[2][0], n[0][1] + n[2][1], n[0][2] + n[2][2]];
      const flip = dot(cross(sub(v[1], v[0]), sub(v[3], v[0])), nn) < 0;
      const tri = flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
      for (const k of tri) { pos.push(...v[k]); nor.push(...n[k]); uv.push(...t[k]); }
    };
    const out = a => [-Math.cos(a), 0, Math.sin(a)], inn = a => [Math.cos(a), 0, -Math.sin(a)];
    for (let i = 0; i < seg; i++) {
      const a = a0 + (a1 - a0) * i / seg, b = a0 + (a1 - a0) * (i + 1) / seg;
      quad([P(r1, a, y0), P(r1, b, y0), P(r1, b, y1), P(r1, a, y1)], [out(a), out(b), out(b), out(a)],
        [[r1 * a / uvs, y0 / uvs], [r1 * b / uvs, y0 / uvs], [r1 * b / uvs, y1 / uvs], [r1 * a / uvs, y1 / uvs]]);
      quad([P(r0, a, y0), P(r0, b, y0), P(r0, b, y1), P(r0, a, y1)], [inn(a), inn(b), inn(b), inn(a)],
        [[r0 * a / uvs, y0 / uvs], [r0 * b / uvs, y0 / uvs], [r0 * b / uvs, y1 / uvs], [r0 * a / uvs, y1 / uvs]]);
      for (const [y, n] of [[y1, [0, 1, 0]], [y0, [0, -1, 0]]]) {
        const v = [P(r0, a, y), P(r1, a, y), P(r1, b, y), P(r0, b, y)];
        quad(v, [n, n, n, n], v.map(p => [p[0] / uvs, p[2] / uvs]));
      }
    }
    for (const [a, s] of [[a0, -1], [a1, 1]]) {
      const n = [s * Math.sin(a), 0, s * Math.cos(a)];
      quad([P(r0, a, y0), P(r1, a, y0), P(r1, a, y1), P(r0, a, y1)], [n, n, n, n],
        [[r0 / uvs, y0 / uvs], [r1 / uvs, y0 / uvs], [r1 / uvs, y1 / uvs], [r0 / uvs, y1 / uvs]]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    return g;
  }
  // powierzchnia łuku (pas) — do poświaty LED; v = 0 na dole, 1 u góry
  function arcBand(r, y0, y1, a0, a1, seg) {
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= seg; i++) {
      const a = a0 + (a1 - a0) * i / seg, x = DESK_C.x - r * Math.cos(a), z = DESK_C.z + r * Math.sin(a);
      pos.push(x, y0, z, x, y1, z); uv.push(i / seg, 0, i / seg, 1);
      if (i < seg) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    }
    const g = new THREE.BufferGeometry(); g.setIndex(idx);
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    return g;
  }
  // płaski pierścień na posadzce — v = 1 przy r0, 0 przy r1
  function arcFlat(r0, r1, y, a0, a1, seg) {
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= seg; i++) {
      const a = a0 + (a1 - a0) * i / seg, c = Math.cos(a), s = Math.sin(a);
      pos.push(DESK_C.x - r0 * c, y, DESK_C.z + r0 * s, DESK_C.x - r1 * c, y, DESK_C.z + r1 * s); uv.push(i / seg, 1, i / seg, 0);
      if (i < seg) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setIndex(idx);
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    return g;
  }
  // ryflowany front (pionowe półwałki) — UV: u wzdłuż wysokości (słoje pionowo), v wzdłuż łuku
  function flutedGeo(r, depth, pitch, y0, y1, a0, a1) {
    const nF = Math.max(8, Math.round(r * (a1 - a0) / pitch)), SUB = mobile ? 3 : 6, N = nF * SUB;
    const pos = [], uv = [], idx = [];
    for (let j = 0; j <= N; j++) {
      const a = a0 + (a1 - a0) * j / N, u = (j % SUB) / SUB, rr = r + depth * Math.sqrt(Math.max(0, Math.sin(Math.PI * u)));
      const x = DESK_C.x - rr * Math.cos(a), z = DESK_C.z + rr * Math.sin(a), s = r * (a - a0);
      pos.push(x, y0, z, x, y1, z); uv.push(y0 / 1.1, s / 1.1, y1 / 1.1, s / 1.1);
    }
    // kolejność trójkątów: normalna ma wskazywać na zewnątrz łuku
    const v = k => new THREE.Vector3(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]);
    const n0 = new THREE.Vector3().subVectors(v(2), v(0)).cross(new THREE.Vector3().subVectors(v(1), v(0)));
    const outward = n0.x * -Math.cos(a0) + n0.z * Math.sin(a0) > 0;
    for (let j = 0; j < N; j++) { const k = j * 2; if (outward) idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); else idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    const g = new THREE.BufferGeometry(); g.setIndex(idx);
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    return g;
  }
  const mesh = (geo, mat, { cast = !mobile, receive = true } = {}) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast && !mat.transparent; m.receiveShadow = receive; inside.add(m); return m; };
  const nonIdx = g => (g.index ? g.toNonIndexed() : g);
  const mergeNI = list => ctx.mergeGeometries(list.map(g => { g = nonIdx(g); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; }));

  /* ---------- materiały ---------- */
  const STD = (o) => new THREE.MeshStandardMaterial(o);
  const mat = {
    walnut: STD({ color: 0x8c6a50, roughness: 0.62 }),        // ryflowany front, korpus
    slat: STD({ color: 0x9b7656, roughness: 0.7 }),           // lamele ściany
    marble: STD({ color: 0xf3efe9, roughness: 0.3 }),
    brass: STD({ color: 0xd3a95c, metalness: 1, roughness: 0.3 }),
    brassLetter: STD({ color: 0xdcb46a, metalness: 1, roughness: 0.24 }),
    felt: STD({ color: 0x1c1a18, roughness: 1 }),
    navy: STD({ color: 0x10294a, roughness: 0.55 }),
    plinth: STD({ color: 0x141210, roughness: 0.55 }),
    work: STD({ color: 0xece6dc, roughness: 0.45 }),
    black: STD({ color: 0x17191d, roughness: 0.42, metalness: 0.15 }),
    chrome: STD({ color: 0xc9ced4, roughness: 0.22, metalness: 1 }),
    chairFab: STD({ color: 0x232a35, roughness: 0.9 }),
    paper: STD({ color: 0xf7f4ec, roughness: 0.9 }),
    sofaFab: STD({ color: 0x8b8378, roughness: 0.95 }),
    glass: new THREE.MeshStandardMaterial({ color: 0xdfeaf2, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }),
    acrylic: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.05, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide }),
    wall: ctx.M && ctx.M.wall ? ctx.M.wall : STD({ color: 0xf3eee5, roughness: 0.9 }),
  };
  mat.slat.userData.worldUV = 1.4;
  const led = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.95, 1.25), toneMapped: false });
  const ledSoft = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.2, 0.85), toneMapped: false });

  // tekstury PBR (CC0, assets/textures) — tylko na komputerach; ładują się w tle
  if (!mobile) safe('tekstury', () => {
    const ld = (slug, suf, srgb) => ctx.TL.loadAsync(new URL(`${slug}/${slug}_${suf}.jpg`, ctx.TB).href).then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; });
    const set = (slug) => Promise.all([ld(slug, 'diff', true), ld(slug, 'nor_gl', false), ld(slug, 'rough', false)]);
    const apply = (m, [d, n, r], { rot = 0, rx = 1, ry = 1, normal = 1, color = null, rough = null, maps = 3 } = {}) => {
      const cl = t => { const c = t.clone(); c.rotation = rot; c.center.set(0.5, 0.5); c.repeat.set(rx, ry); c.needsUpdate = true; return c; };
      if (maps > 2) m.map = cl(d); m.normalMap = cl(n); m.normalScale.set(normal, normal); m.roughnessMap = cl(r);
      if (color !== null) m.color.set(color); if (rough !== null) m.roughness = rough; m.needsUpdate = true;
    };
    set('smoked_walnut_veneer').then(T => {
      apply(mat.walnut, T, { color: 0xa47a5a, rough: 0.85, normal: 0.6 });
      apply(mat.slat, T, { rot: Math.PI / 2, color: 0xb08665, rough: 0.9, normal: 0.5 });
    }, e => warn('orzech', e));
    set('Marble012').then(T => apply(mat.marble, T, { color: 0xfbf8f4, rough: 0.55, normal: 0.35 }), e => warn('marmur', e));
    set('white_stucco').then(T => apply(mat.navy, T, { rx: 3, ry: 1.7, color: 0x0f2a4c, rough: 0.75, normal: 0.35 }), e => warn('tynk', e));
  });

  /* ---------- 1. zastąpienie starej recepcji z world.js (tylko jeśli dokładnie pasuje) ---------- */
  safe('stara recepcja', () => {
    const near = (o, x, y, z, e = 0.02) => Math.abs(o.position.x - x) < e && Math.abs(o.position.y - y) < e && Math.abs(o.position.z - z) < e;
    for (const o of inside.children) {
      if (!o.isMesh && (near(o, 9.25, 0, -4.5) || near(o, 7.3, 0, -3.7))) o.visible = false;                        // dawne postacie recepcji
      if (o.isMesh && o.geometry && o.geometry.type === 'PlaneGeometry' && near(o, 9.63, 2.1, -4.5)) o.visible = false; // dawny panel z logo
    }
    // dawna lada, złoty blat i granatowy panel są w scalonej siatce: zwijamy dokładnie ich 24 wierzchołki
    const cut = (m0, b) => {
      if (!m0) return;
      for (const o of inside.children) {
        if (!o.isMesh || o.material !== m0 || !o.geometry.attributes.position) continue;
        const p = o.geometry.attributes.position, hit = [];
        for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (x > b[0] && x < b[3] && y > b[1] && y < b[4] && z > b[2] && z < b[5]) hit.push(i); }
        if (hit.length !== 24) continue;
        const cx = (b[0] + b[3]) / 2, cy = (b[1] + b[4]) / 2, cz = (b[2] + b[5]) / 2;
        for (const i of hit) p.setXYZ(i, cx, cy, cz);
        p.needsUpdate = true; o.geometry.computeBoundingSphere(); o.geometry.computeBoundingBox();
        return;
      }
    };
    const M = ctx.M || {};
    cut(M.stone, [7.89, -0.01, -6.61, 8.71, 1.11, -2.39]);
    cut(M.gold, [7.84, 1.1, -6.66, 8.76, 1.16, -2.34]);
    cut(M.navy, [9.64, -0.01, -7.21, 9.86, 3.81, -1.79]);
    // zegar ścienny ładuje się asynchronicznie — chowamy go, gdy się pojawi
    let left = 90, acc = 0;
    ticks.push((t, dt) => {
      if (left <= 0) return; acc += dt; if (acc < 1) return; left -= acc; acc = 0;
      for (const o of inside.children) if (!o.isMesh && near(o, 9.6, 4.7, -4.5)) { o.visible = false; left = 0; }
    });
  });

  /* ---------- 2. lada recepcji ---------- */
  safe('lada', () => {
    const SEG = mobile ? 28 : 64;
    mesh(arcGeo(3.05, 3.30, 0, 0.09, A0, A1, SEG), mat.plinth);                     // cofnięty cokół
    mesh(arcGeo(3.05, 3.40, 0.09, 1.06, A0, A1, SEG, 1.1), mat.walnut);              // korpus
    mesh(flutedGeo(3.40, 0.012, 0.045, 0.09, 1.03, A0, A1), mat.walnut);             // ryflowany front
    mesh(arcGeo(3.03, 3.50, 1.06, 1.10, A0 - 0.012, A1 + 0.012, SEG, 1.4), mat.marble); // marmurowy blat-półka dla gości
    mesh(arcGeo(2.60, 3.05, 0.71, 0.74, A0 + 0.01, A1 - 0.01, SEG, 1.4), mat.work);    // blat roboczy
    const brass = [arcGeo(3.395, 3.425, 1.03, 1.046, A0, A1, SEG), arcGeo(3.29, 3.415, 0.085, 0.095, A0, A1, SEG)];
    for (const a of [-0.44, 0, 0.44]) brass.push(arcGeo(3.40, 3.42, 0.095, 1.03, a - 0.0025, a + 0.0025, 1));   // pionowe intarsje
    for (const a of [A0, A1]) brass.push(arcGeo(2.6, 3.03, 0.74, 0.748, a - 0.004, a + 0.004, 1));
    mesh(mergeNI(brass), mat.brass);
    // boki pod blatem roboczym i szafka z szufladami pośrodku
    const sides = [];
    for (const a of [A0 + 0.005, A1 - 0.03]) sides.push(arcGeo(2.6, 3.05, 0, 0.71, a, a + 0.025, 1, 1.1));
    sides.push(arcGeo(2.64, 3.05, 0, 0.705, -0.09, 0.09, 6, 1.1));
    mesh(mergeNI(sides), mat.walnut);
    { const h = []; for (const y of [0.16, 0.38, 0.6]) h.push(arcGeo(2.63, 2.64, y, y + 0.012, -0.05, 0.05, 3)); mesh(mergeNI(h), mat.brass, { cast: false }); }
    // LED: listwa pod nawisem blatu, poświata na ryflowaniu i na posadzce
    mesh(arcGeo(3.43, 3.46, 1.052, 1.06, A0, A1, SEG), led, { cast: false });
    const grad = ctx.canvasTex(8, 256, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, 'rgba(255,214,150,1)'); gr.addColorStop(0.18, 'rgba(255,196,128,0.55)'); gr.addColorStop(0.5, 'rgba(255,180,110,0.16)'); gr.addColorStop(1, 'rgba(255,170,100,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
    const glowMat = o => new THREE.MeshBasicMaterial({ map: grad, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide, ...o });
    const wash = mesh(arcBand(3.418, 0.42, 1.03, A0 + 0.004, A1 - 0.004, SEG * 2), glowMat({ opacity: 0.42 }), { cast: false, receive: false }); wash.renderOrder = 2;
    const floorGlow = mesh(arcFlat(3.30, 3.95, 0.004, A0 + 0.01, A1 - 0.01, SEG * 2), glowMat({ opacity: 0.38 }), { cast: false, receive: false }); floorGlow.renderOrder = 2;
    mesh(arcGeo(3.27, 3.30, 0.0, 0.012, A0, A1, SEG), ledSoft, { cast: false });
  });

  /* ---------- 3. ściana z lamelami, mosiężne litery, godło, ekran ---------- */
  const wallG = new THREE.Group(); wallG.position.set(WALL_X - 0.07, 0, INSET.zc); wallG.rotation.y = -Math.PI / 2; inside.add(wallG);
  // w wallG: x lokalne = z świata − zc (w prawo dla patrzącego), y w górę, z lokalne = w stronę holu (−x świata); z = 0 to lico panelu
  safe('ściana', () => {
    const P = new ctx.Parts(), H = 7.38;
    P.box(mat.felt, 0.03, H, WALL_Z0 - WALL_Z1, WALL_X + 0.015, H / 2, (WALL_Z0 + WALL_Z1) / 2);
    P.box(mat.wall, 0.32, H, WALL_Z0 - WALL_Z1, WALL_X + 0.19, H / 2, (WALL_Z0 + WALL_Z1) / 2);
    P.box(mat.slat, 0.36, H, 0.04, WALL_X + 0.15, H / 2, WALL_Z1 - 0.02);                  // zamknięcie końca ściany
    const iz0 = INSET.zc - INSET.w / 2 - 0.03, iz1 = INSET.zc + INSET.w / 2 + 0.03;
    for (let z = WALL_Z0 - 0.04; z > WALL_Z1 + 0.02; z -= 0.085) {
      if (z > iz0 && z < iz1) { P.box(mat.slat, 0.05, INSET.y0 - 0.02, 0.045, WALL_X - 0.025, (INSET.y0 - 0.02) / 2, z); P.box(mat.slat, 0.05, H - INSET.y1 - 0.02, 0.045, WALL_X - 0.025, (H + INSET.y1 + 0.02) / 2, z); }
      else P.box(mat.slat, 0.05, H, 0.045, WALL_X - 0.025, H / 2, z);
    }
    P.box(mat.plinth, 0.06, 0.08, WALL_Z0 - WALL_Z1, WALL_X - 0.03, 0.04, (WALL_Z0 + WALL_Z1) / 2);   // cokół
    P.build(inside, { cast: !mobile, receive: true });
    // panel (wenecki tynk w kolorze granatu) z mosiężną ramą
    const ip = new THREE.Mesh(new THREE.BoxGeometry(INSET.w, INSET.y1 - INSET.y0, 0.05), mat.navy); ip.position.set(0, (INSET.y0 + INSET.y1) / 2, -0.025); ip.receiveShadow = true; wallG.add(ip);
    const fr = [], fw = INSET.w + 0.03, fh = INSET.y1 - INSET.y0 + 0.03;
    for (const s of [-1, 1]) { fr.push(new THREE.BoxGeometry(fw, 0.014, 0.012).translate(0, (INSET.y0 + INSET.y1) / 2 + s * fh / 2, 0.006)); fr.push(new THREE.BoxGeometry(0.014, fh, 0.012).translate(s * fw / 2, (INSET.y0 + INSET.y1) / 2, 0.006)); }
    fr.push(new THREE.BoxGeometry(1.1, 0.006, 0.006).translate(0, 2.47, 0.004));   // linia pod napisem
    const frm = new THREE.Mesh(mergeNI(fr), mat.brass); wallG.add(frm);
    // oprawy w suficie nad ścianą (wall-washery)
    const dl = []; for (let z = -0.55; z > -7.2; z -= 0.92) dl.push(new THREE.CircleGeometry(0.065, 20).rotateX(Math.PI / 2).translate(11.05, 7.392, z));
    const dlm = new THREE.Mesh(mergeNI(dl), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.0, 1.7), toneMapped: false })); inside.add(dlm);
    const rings = []; for (let z = -0.55; z > -7.2; z -= 0.92) rings.push(new THREE.TorusGeometry(0.075, 0.008, 6, 24).rotateX(Math.PI / 2).translate(11.05, 7.392, z));
    inside.add(new THREE.Mesh(mergeNI(rings), mat.chrome));
  });

  // godło CPNT (waga) w mosiądzu, relief na panelu
  safe('godło', () => {
    const g = [], Y = 3.84, Z = 0.022;
    const rod = (ax, ay, bx, by, r, z = Z) => { const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy); const c = new THREE.CylinderGeometry(r, r, L, 6); c.rotateZ(-Math.atan2(dx, dy)); c.translate((ax + bx) / 2, Y + (ay + by) / 2, z); g.push(c); };
    g.push(new THREE.TorusGeometry(0.42, 0.011, 8, mobile ? 48 : 96).translate(0, Y, 0.012));
    g.push(new THREE.TorusGeometry(0.385, 0.0045, 6, mobile ? 48 : 96).translate(0, Y, 0.008));
    g.push(new THREE.BoxGeometry(0.03, 0.56, 0.022).translate(0, Y - 0.03, Z));
    g.push(new THREE.SphereGeometry(0.03, 14, 10).translate(0, Y + 0.28, Z));
    g.push(new THREE.BoxGeometry(0.5, 0.024, 0.022).translate(0, Y + 0.19, Z + 0.004));
    for (const s of [-1, 1]) {
      g.push(new THREE.SphereGeometry(0.019, 10, 8).translate(s * 0.25, Y + 0.19, Z + 0.004));
      rod(s * 0.25, 0.19, s * 0.25 - 0.1, -0.03, 0.0045); rod(s * 0.25, 0.19, s * 0.25 + 0.1, -0.03, 0.0045);
      const sh = new THREE.Shape(); sh.moveTo(-0.112, 0); sh.absarc(0, 0, 0.112, Math.PI, Math.PI * 2, false); sh.lineTo(-0.112, 0);
      g.push(new THREE.ExtrudeGeometry(sh, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1, curveSegments: 16 }).translate(s * 0.25, Y - 0.035, Z - 0.008));
    }
    const base = new THREE.Shape(); base.moveTo(-0.14, -0.33); base.lineTo(0.14, -0.33); base.lineTo(0.07, -0.285); base.lineTo(-0.07, -0.285); base.lineTo(-0.14, -0.33);
    g.push(new THREE.ExtrudeGeometry(base, { depth: 0.016, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1 }).translate(0, Y, Z - 0.008));
    g.push(new THREE.BoxGeometry(0.32, 0.018, 0.024).translate(0, Y - 0.34, Z));
    const em = new THREE.Mesh(mergeNI(g), mat.brassLetter); em.castShadow = !mobile; wallG.add(em);
    // ciepła poświata za godłem
    const halo = ctx.canvasTex(256, 256, (c, w, h) => { const gr = c.createRadialGradient(w / 2, h / 2, w * 0.18, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,196,120,0.0)'); gr.addColorStop(0.55, 'rgba(255,190,110,0.55)'); gr.addColorStop(0.75, 'rgba(255,180,100,0.18)'); gr.addColorStop(1, 'rgba(255,170,90,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
    const hm = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.25), new THREE.MeshBasicMaterial({ map: halo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0.55 }));
    hm.position.set(0, Y, 0.002); hm.renderOrder = 2; wallG.add(hm);
  });

  // napis: mosiężne litery 3D (font Optimer z three.js) z podświetleniem; zanim font się wczyta (i na telefonach) — litery z canvasa
  safe('napis', () => {
    const LINES = [['CENTRUM PRAWA', 2.93], ['NOWYCH TECHNOLOGII', 2.56]], CAP = 0.2;
    const SUBLINE = 'WYDZIAŁ PRAWA I ADMINISTRACJI  ·  UNIWERSYTET WARSZAWSKI';
    const serif = '"Optima", "Candara", "Playfair Display", Georgia, serif';
    // podpis drobnym mosiądzem (canvas, przezroczyste tło)
    const subTex = ctx.canvasTex(2048, 64, (g, w, h) => {
      g.clearRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 36px Inter, sans-serif`; g.letterSpacing = '8px';
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#f2d79a'); gr.addColorStop(0.5, '#c89b4f'); gr.addColorStop(1, '#8a6428');
      g.fillStyle = gr; g.fillText(SUBLINE, w / 2, h / 2 + 2); g.letterSpacing = '0px';
    });
    const sub = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.1), new THREE.MeshStandardMaterial({ map: subTex, transparent: true, alphaTest: 0.25, metalness: 0.6, roughness: 0.35, emissive: 0xffffff, emissiveMap: subTex, emissiveIntensity: 0.15 }));
    sub.position.set(0, 2.34, 0.004); wallG.add(sub);

    // litery z canvasa (zapas): pas 4.4 × 0.72 m
    const flatTex = ctx.canvasTex(2048, 336, (g, w, h) => {
      g.clearRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#f6dea4'); gr.addColorStop(0.45, '#d1a65c'); gr.addColorStop(0.55, '#b8893f'); gr.addColorStop(1, '#e8c47e');
      g.fillStyle = gr; g.font = `600 128px ${serif}`; g.letterSpacing = '6px';
      // y linii w canvasie: górna krawędź pasa to y = 3.25 m, 1 m = 465 px
      for (const [txt, y] of LINES) g.fillText(txt, w / 2, (3.25 - y) * 465);
      g.letterSpacing = '0px';
    });
    const flat = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 0.72), new THREE.MeshStandardMaterial({ map: flatTex, transparent: true, alphaTest: 0.35, metalness: 0.85, roughness: 0.3 }));
    flat.position.set(0, 3.25 - 0.36, 0.012); wallG.add(flat);

    // podświetlenie (halo) — rysowane cieniem tekstu, rozciągniętym do szerokości linii 3D
    const haloFor = (widths) => ctx.canvasTex(2048, 512, (g, w, h) => {
      g.clearRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = `600 96px ${serif}`;
      const px = w / 4.6;   // halo 4.6 × 1.15 m, środek w y = 2.80
      LINES.forEach(([txt, y], i) => {
        const tw = g.measureText(txt).width || 1, target = (widths[i] || tw / px) * px;
        g.save(); g.translate(w / 2, h / 2 + (2.80 - y) * px); g.scale(target / tw, CAP * px / 70);
        g.shadowColor = 'rgba(255,190,110,0.95)'; g.shadowBlur = 26; g.shadowOffsetX = 20000; g.fillStyle = '#000';
        g.fillText(txt, -20000 * (tw / target), 0); g.fillText(txt, -20000 * (tw / target), 0);
        g.restore();
      });
    });
    const haloMat = new THREE.MeshBasicMaterial({ map: haloFor([2.3, 3.15]), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0.75 });
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.15), haloMat); halo.position.set(0, 2.80, 0.003); halo.renderOrder = 2; wallG.add(halo);
    if (mobile) return;

    const fontUrl = (() => { try { return new URL('../../fonts/optimer_bold.typeface.json', import.meta.resolve('three/addons/loaders/FontLoader.js')).href; } catch (e) { return 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/fonts/optimer_bold.typeface.json'; } })();
    Promise.all([import('three/addons/loaders/FontLoader.js'), import('three/addons/geometries/TextGeometry.js')]).then(([{ FontLoader }, { TextGeometry }]) =>
      new FontLoader().loadAsync(fontUrl).then(font => {
        const geos = [], widths = [];
        for (const [txt, y] of LINES) {
          const tg = new TextGeometry(txt, { font, size: CAP, depth: 0.022, curveSegments: 3, bevelEnabled: true, bevelThickness: 0.0025, bevelSize: 0.0022, bevelOffset: 0, bevelSegments: 1 });
          tg.computeBoundingBox(); const bb = tg.boundingBox;
          let s = 1; const wd = bb.max.x - bb.min.x; if (wd > 3.9) s = 3.9 / wd;
          tg.translate(-(bb.min.x + bb.max.x) / 2, 0, 0); tg.scale(s, s, 1); tg.translate(0, y, 0.026);
          geos.push(tg); widths.push(wd * s);
        }
        const letters = new THREE.Mesh(mergeNI(geos), mat.brassLetter); letters.castShadow = true; wallG.add(letters);
        flat.visible = false;
        const old = haloMat.map; haloMat.map = haloFor(widths); haloMat.needsUpdate = true; if (old) old.dispose();
      })).catch(e => warn('font 3D — zostają litery z canvasa', e));
  });

  // smukły ekran z najbliższymi wydarzeniami (na ścianie, z prawej)
  safe('ekran', () => {
    const tex = ctx.canvasTex(540, 960, (g, w, h) => {
      const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#0d3560'); bg.addColorStop(1, '#071d38'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
      ctx.drawScales(g, 70, 82, 52, '#d6a84e');
      g.fillStyle = '#d6a84e'; g.font = '600 19px Inter, sans-serif'; g.letterSpacing = '4px'; g.fillText('CPNT · WPiA UW', 118, 76); g.letterSpacing = '0px';
      g.fillStyle = '#c3d1e3'; g.font = '400 17px Inter, sans-serif'; g.fillText('Centrum Prawa Nowych Technologii', 118, 102);
      g.fillStyle = '#ffffff'; g.font = '500 50px "Playfair Display", Georgia, serif'; g.fillText('Najbliższe', 40, 200); g.fillText('wydarzenia', 40, 254);
      g.fillStyle = '#d6a84e'; g.fillRect(40, 282, 64, 3);
      const ev = [['12', 'LUT', 'Seminarium', 'AI Act w praktyce', '10:00 · Sala konferencyjna'], ['19', 'LUT', 'Wykład otwarty', 'Odpowiedzialność za AI', '17:00 · Aula A'],
        ['26', 'LUT', 'Warsztaty', 'RODO w projektach B+R', '09:30 · Pracownia AI'], ['05', 'MAR', 'Symulacja rozprawy', 'Smart kontrakty przed sądem', '16:00 · Sala rozpraw, I p.']];
      ev.forEach(([d, m, kind, title, where], i) => {
        const y = 330 + i * 140;
        g.fillStyle = i === 0 ? '#d6a84e' : 'rgba(255,255,255,0.08)'; g.fillRect(40, y, 92, 104);
        g.textAlign = 'center'; g.fillStyle = i === 0 ? '#0b305a' : '#ffffff'; g.font = '600 44px Inter, sans-serif'; g.fillText(d, 86, y + 56);
        g.font = '600 18px Inter, sans-serif'; g.fillStyle = i === 0 ? '#0b305a' : '#d6a84e'; g.fillText(m, 86, y + 86); g.textAlign = 'left';
        g.fillStyle = '#d6a84e'; g.font = '600 16px Inter, sans-serif'; g.letterSpacing = '3px'; g.fillText(kind.toUpperCase(), 156, y + 24); g.letterSpacing = '0px';
        g.fillStyle = '#ffffff'; g.font = '500 27px "Playfair Display", Georgia, serif'; g.fillText(title, 156, y + 60);
        g.fillStyle = '#9fb3cc'; g.font = '400 18px Inter, sans-serif'; g.fillText(where, 156, y + 92);
      });
      g.fillStyle = 'rgba(255,255,255,0.1)'; g.fillRect(40, 880, w - 80, 1);
      g.fillStyle = '#c3d1e3'; g.font = '400 18px Inter, sans-serif'; g.fillText('Recepcja czynna pn–pt 8:00–18:00', 40, 918);
    });
    const zc = -6.8, yc = 2.45;
    const bz = new THREE.Mesh(new THREE.BoxGeometry(0.035, 1.47, 0.85), mat.black); bz.position.set(WALL_X - 0.068, yc, zc); bz.castShadow = !mobile; inside.add(bz);
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.42), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: 0xe8e8e8 }));
    sc.position.set(WALL_X - 0.087, yc, zc); sc.rotation.y = -Math.PI / 2; inside.add(sc);
  });

  /* ---------- 4. stanowiska recepcjonistek: monitory, klawiatury, telefon, czytnik, księga gości ---------- */
  const uiTex = safe('ekran monitora', () => ctx.canvasTex(512, 300, (g, w, h) => {
    g.fillStyle = '#f4f6f9'; g.fillRect(0, 0, w, h); g.fillStyle = '#0b305a'; g.fillRect(0, 0, 92, h); g.fillRect(0, 0, w, 34);
    g.fillStyle = '#d6a84e'; g.fillRect(14, 50, 64, 6); g.fillStyle = 'rgba(255,255,255,0.35)'; for (let i = 0; i < 6; i++) g.fillRect(14, 76 + i * 26, 60, 8);
    g.fillStyle = '#ffffff'; g.font = '600 16px Inter, sans-serif'; g.fillText('Rejestr gości · CPNT', 104, 23);
    g.fillStyle = '#0b305a'; g.font = '600 15px Inter, sans-serif'; g.fillText('Dziś, 14 lutego', 108, 62);
    const rows = [['09:30', 'Seminarium AI Act — goście', 'potw.'], ['10:15', 'Mec. A. Nowak — konsultacja', 'potw.'], ['11:00', 'Grupa studentów (12 os.)', 'oczek.'], ['12:30', 'Dr K. Wiśniewska', 'potw.'], ['14:00', 'Delegacja — Pracownia AI', 'nowe'], ['15:45', 'Kurier — dokumenty', '']];
    rows.forEach(([t, n, s], i) => { const y = 92 + i * 32; g.fillStyle = i % 2 ? '#ffffff' : '#eaeef4'; g.fillRect(104, y - 20, w - 116, 30); g.fillStyle = '#334'; g.font = '500 14px Inter, sans-serif'; g.fillText(t, 112, y); g.fillText(n, 166, y); if (s) { g.fillStyle = s === 'nowe' ? '#c0563b' : s === 'oczek.' ? '#a66900' : '#4e7f7a'; g.fillText(s, w - 70, y); } });
  }));
  safe('stanowiska', () => {
    const blackG = [], paperG = [], brassG = [];
    const put = (list, geo, grp) => { grp.updateMatrixWorld(true); list.push(geo.applyMatrix4(grp.matrixWorld)); };
    const tmp = (r, a, y, ry) => { const g = new THREE.Group(); const p = Pd(r, a); g.position.set(p.x, y, p.z); g.rotation.y = ry; return g; };
    for (const a of [-0.42, 0.42]) {
      // monitor (ekran do recepcjonistki)
      const m = tmp(2.93, a, 0.74, faceIn(a));
      put(blackG, new THREE.BoxGeometry(0.24, 0.012, 0.17).translate(0, 0.006, 0), m);
      put(blackG, new THREE.BoxGeometry(0.05, 0.3, 0.022).translate(0, 0.16, -0.045), m);
      put(blackG, new THREE.BoxGeometry(0.58, 0.35, 0.028).translate(0, 0.35, -0.02), m);
      if (uiTex) { const sm = new THREE.Mesh(new THREE.PlaneGeometry(0.555, 0.32), new THREE.MeshBasicMaterial({ map: uiTex, toneMapped: false, color: 0xdddddd })); sm.position.set(0, 0.35, -0.0055); m.add(sm); inside.add(m); }
      // klawiatura, mysz
      const k = tmp(2.70, a, 0.74, faceOut(a));
      put(blackG, new THREE.BoxGeometry(0.44, 0.018, 0.14).translate(0, 0.009, 0), k);
      put(blackG, new THREE.BoxGeometry(0.06, 0.022, 0.1).translate(0.32, 0.011, 0.02), k);
      // dokumenty
      const d = tmp(2.78, a + (a < 0 ? -0.2 : -0.16), 0.74, faceOut(a) + 0.2);
      put(paperG, new THREE.BoxGeometry(0.22, 0.014, 0.3).translate(0, 0.007, 0), d);
    }
    // telefon stacjonarny (recepcjonistka B rozmawia)
    { const p = tmp(2.84, 0.62, 0.74, faceOut(0.62) + 0.3); put(blackG, new THREE.BoxGeometry(0.2, 0.05, 0.18).translate(0, 0.025, 0), p); put(blackG, new THREE.BoxGeometry(0.15, 0.02, 0.07).translate(0, 0.06, 0.03).rotateX(-0.25), p); }
    // tacka na dokumenty i kubek
    { const p = tmp(2.85, 0.0, 0.74, faceOut(0)); for (let i = 0; i < 2; i++) put(blackG, new THREE.BoxGeometry(0.26, 0.006, 0.34).translate(0, 0.004 + i * 0.07, 0), p); put(paperG, new THREE.BoxGeometry(0.21, 0.03, 0.29).translate(0, 0.022, 0), p); }
    // czytnik kart na półce dla gości
    { const p = tmp(3.28, 0.07, 1.10, faceOut(0.07) + 0.15); put(blackG, new THREE.BoxGeometry(0.085, 0.022, 0.17).translate(0, 0.011, 0), p); put(blackG, new THREE.BoxGeometry(0.075, 0.012, 0.11).rotateX(0.35).translate(0, 0.04, -0.01), p);
      const s = new THREE.Mesh(new THREE.PlaneGeometry(0.055, 0.045), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 0.75, 1.1), toneMapped: false })); s.rotation.x = -Math.PI / 2 + 0.35; s.position.set(0, 0.0475, -0.008); p.add(s); inside.add(p); }
    // księga gości z długopisem
    const book = ctx.canvasTex(512, 340, (g, w, h) => {
      g.fillStyle = '#fbf8f1'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(w / 2 - 2, 0, 4, h);
      g.strokeStyle = 'rgba(40,70,120,0.25)'; g.lineWidth = 1; for (let y = 40; y < h; y += 22) { g.beginPath(); g.moveTo(16, y); g.lineTo(w / 2 - 16, y); g.moveTo(w / 2 + 16, y); g.lineTo(w - 16, y); g.stroke(); }
      g.strokeStyle = 'rgba(20,40,90,0.75)'; g.lineWidth = 1.6;
      for (let i = 0; i < 20; i++) { const x0 = (i < 12 ? 24 : w / 2 + 24), y = 36 + (i % 12) * 22; let x = x0; g.beginPath(); g.moveTo(x, y); const L = 90 + R() * 110; while (x < x0 + L) { x += 4 + R() * 5; g.lineTo(x, y - 2 - R() * 7); } g.stroke(); }
    });
    { const p = tmp(3.27, -0.24, 1.10, faceOut(-0.24)); put(blackG, new THREE.BoxGeometry(0.44, 0.012, 0.3).translate(0, 0.006, 0), p);
      const pg = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.012, 0.28), [mat.paper, mat.paper, new THREE.MeshStandardMaterial({ map: book, roughness: 0.9 }), mat.paper, mat.paper, mat.paper]); pg.position.y = 0.018; p.add(pg);
      const pen = new THREE.CylinderGeometry(0.0045, 0.0045, 0.14, 8).rotateZ(Math.PI / 2).rotateY(0.6).translate(0.12, 0.03, 0.04); put(brassG, pen, p); inside.add(p); }
    // tabliczka „INFORMACJA”
    const sign = ctx.canvasTex(512, 128, (g, w, h) => { g.fillStyle = '#0b305a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#d6a84e'; g.lineWidth = 4; g.strokeRect(8, 8, w - 16, h - 16); g.fillStyle = '#e3bf73'; g.textAlign = 'center'; g.font = '600 44px Inter, sans-serif'; g.letterSpacing = '12px'; g.fillText('INFORMACJA', w / 2 + 6, 80); g.letterSpacing = '0px'; });
    { const p = tmp(3.3, -0.03, 1.10, faceOut(-0.03)); put(brassG, new THREE.BoxGeometry(0.34, 0.012, 0.07).translate(0, 0.006, 0), p);
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.08), new THREE.MeshStandardMaterial({ map: sign, roughness: 0.4, emissive: 0xffffff, emissiveMap: sign, emissiveIntensity: 0.15 })); pl.position.set(0, 0.05, 0.008); pl.rotation.x = -0.35; p.add(pl);
      put(brassG, new THREE.BoxGeometry(0.33, 0.09, 0.008).rotateX(-0.35).translate(0, 0.05, 0.0), p); inside.add(p); }
    mesh(mergeNI(blackG), mat.black); mesh(mergeNI(paperG), mat.paper, { cast: false }); if (brassG.length) mesh(mergeNI(brassG), mat.brass, { cast: false });
    // kubek, mała roślina na półce
    const cup = Pd(2.76, -0.62); ctx.thing(ctx.CUP, cup.x, 0.74, cup.z);
    const pl = Pd(3.25, 0.66); ctx.addPlantIn('leafy', pl.x, pl.z, 0.3, 1.10);
  });

  // stojak na broszury na ladzie (akryl) + wspólny atlas okładek
  const covers = safe('okładki', () => ctx.canvasTex(768, 704, (g) => {
    const defs = [['AI ACT', 'Przewodnik po obowiązkach', '#0b305a', '#ffffff', '#d6a84e'], ['RODO', 'Dane w projektach B+R', '#f3ede2', '#0b305a', '#a66900'], ['SZKOLENIA', 'Oferta 2027', '#d6a84e', '#0b305a', '#0b305a'],
      ['PRAWO', 'nowych technologii · kwartalnik', '#2f4a3a', '#f3ede2', '#d6a84e'], ['FORUM', 'Konferencja CPNT 2027', '#7a1f2b', '#ffffff', '#e8c47e'], ['ETYKA AI', 'Raport Centrum', '#f8f6f1', '#7a1f2b', '#0b305a']];
    defs.forEach(([t, s, bg, fg, ac], i) => {
      const x = (i % 3) * 256, y = Math.floor(i / 3) * 352; g.fillStyle = bg; g.fillRect(x, y, 256, 352);
      g.fillStyle = ac; g.fillRect(x + 22, y + 30, 46, 4); g.fillRect(x, y + 316, 256, 36);
      ctx.drawScales(g, x + 210, y + 54, 34, ac);
      g.fillStyle = fg; g.font = `600 ${t.length > 7 ? 34 : 46}px "Playfair Display", Georgia, serif`; g.fillText(t, x + 22, y + 120);
      g.font = '400 17px Inter, sans-serif'; const words = s.split(' '); let line = '', ly = y + 160;
      for (const wd of words) { if (g.measureText(line + wd).width > 200) { g.fillText(line, x + 22, ly); line = ''; ly += 24; } line += wd + ' '; } g.fillText(line, x + 22, ly);
      g.fillStyle = 'rgba(255,255,255,0.12)'; for (let k = 0; k < 5; k++) g.fillRect(x + 22, y + 230 + k * 14, 150 - k * 18, 5);
      g.fillStyle = bg === '#d6a84e' ? '#0b305a' : '#ffffff'; g.font = '600 13px Inter, sans-serif'; g.fillText('CPNT · WPiA UW', x + 22, y + 340);
    });
  }));
  const coverMat = covers ? new THREE.MeshStandardMaterial({ map: covers, roughness: 0.55 }) : mat.paper;
  const coverGeo = (w, h, k) => { const g = new THREE.PlaneGeometry(w, h); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, ((k % 3) + uv.getX(i)) / 3, (1 - (Math.floor(k / 3) + 1) / 2) + uv.getY(i) / 2); return g; };
  safe('broszury na ladzie', () => {
    const p = at(3.26, 0.3, 1.10); const acr = [], cov = [];
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 0.105;
      acr.push(new THREE.BoxGeometry(0.1, 0.12, 0.004).rotateX(-0.28).translate(x, 0.06, -0.03));
      acr.push(new THREE.BoxGeometry(0.1, 0.03, 0.004).translate(x, 0.015, 0.0));
      cov.push(coverGeo(0.09, 0.124, [0, 2, 3][i]).rotateX(-0.28).translate(x, 0.075, -0.024));
    }
    acr.push(new THREE.BoxGeometry(0.33, 0.006, 0.08).translate(0, 0.003, -0.015));
    const a = new THREE.Mesh(mergeNI(acr), mat.acrylic); p.add(a); const c = new THREE.Mesh(mergeNI(cov), coverMat); p.add(c);
  });

  /* ---------- 5. krzesła recepcjonistek i ludzie przy ladzie ---------- */
  const chair = safe('krzesło', () => {
    const f = [], m = [];
    f.push(new THREE.BoxGeometry(0.48, 0.07, 0.46).translate(0, 0.45, 0.02));
    f.push(new THREE.BoxGeometry(0.45, 0.5, 0.06).rotateX(-0.12).translate(0, 0.8, -0.24));
    m.push(new THREE.CylinderGeometry(0.025, 0.025, 0.32, 10).translate(0, 0.27, 0));
    m.push(new THREE.BoxGeometry(0.03, 0.03, 0.3).translate(0, 0.6, -0.2));
    for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; m.push(new THREE.BoxGeometry(0.035, 0.03, 0.3).translate(0, 0.07, 0.15).rotateY(a)); m.push(new THREE.SphereGeometry(0.025, 8, 6).translate(Math.sin(a) * 0.29, 0.025, Math.cos(a) * 0.29)); }
    for (const s of [-1, 1]) { m.push(new THREE.BoxGeometry(0.025, 0.2, 0.025).translate(s * 0.25, 0.55, 0)); f.push(new THREE.BoxGeometry(0.05, 0.025, 0.24).translate(s * 0.25, 0.66, 0.02)); }
    return { f: mergeNI(f), m: mergeNI(m) };
  });
  const officeChair = (x, z, ry) => { if (!chair) return; const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; const a = new THREE.Mesh(chair.f, mat.chairFab), b = new THREE.Mesh(chair.m, mat.chrome); a.castShadow = b.castShadow = !mobile; g.add(a, b); inside.add(g); ctx.blob(inside, x, z, 0.4); };

  const people = {};
  safe('recepcjonistki', () => {
    // A: pisze na klawiaturze, zerka na gościa
    const aA = -0.42, pA = Pd(2.15, aA);
    officeChair(pA.x, pA.z, faceOut(aA));
    people.A = ctx.stand(pA.x, pA.z, faceOut(aA), ctx.randomLook(R, { shirt: 0xf1ece2, suit: 0x0b305a, long: true, bag: null, sleeves: true, hair: 0x5a3a22 }));
    people.A.sit();
    // B: rozmawia przez telefon (słuchawka w prawej dłoni)
    const aB = 0.42, pB = Pd(2.15, aB);
    officeChair(pB.x, pB.z, faceOut(aB));
    people.B = ctx.stand(pB.x, pB.z, faceOut(aB), ctx.randomLook(R, { shirt: 0x0b305a, long: false, bag: null, sleeves: true, hair: 0x2b1d14 }));
    people.B.sit();
    const hs = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.2, 0.035).translate(0, -0.27, 0.035), mat.black); people.B.elbows[1].add(hs);
  });
  safe('goście przy ladzie', () => {
    // gość wpisuje się do księgi gości
    const aS = -0.24, pS = Pd(3.86, aS);
    people.S = ctx.stand(pS.x, pS.z, faceIn(aS), ctx.randomLook(R, { shirt: 0x7aa6c2, pants: 0x2b3445, bag: 0x1f2430, long: false }));
    // gość czeka przy ladzie (animowana postać CC0)
    if (!mobile) {
      const aW = 0.26, pW = Pd(4.25, aW);
      people.W = ctx.stand(pW.x, pW.z, faceIn(aW) - 0.35, ctx.randomLook(R, { bag: 0x9a4f6e }));
      try { ctx.animate(people.W, 27); } catch (e) { warn('animacja gościa', e); }
    }
  });

  /* ---------- 6. kącik oczekiwania ---------- */
  const LX = 6.4, LZ = -2.0;
  safe('dywan', () => {
    const rugTex = ctx.canvasTex(1024, 752, (g, w, h) => {
      g.fillStyle = '#d6cab2'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 26000; i++) { g.fillStyle = R() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(90,70,40,0.06)'; g.fillRect(R() * w, R() * h, 2, 2); }
      g.strokeStyle = '#13335a'; g.lineWidth = 34; g.strokeRect(46, 46, w - 92, h - 92);
      g.strokeStyle = '#c49a4e'; g.lineWidth = 4; g.strokeRect(84, 84, w - 168, h - 168);
      g.strokeStyle = 'rgba(19,51,90,0.35)'; g.lineWidth = 2; g.strokeRect(100, 100, w - 200, h - 200);
    });
    const rm = new THREE.MeshStandardMaterial({ map: rugTex, roughness: 1 });
    if (!mobile) ctx.TL.loadAsync(new URL('Carpet012/Carpet012_nor_gl.jpg', ctx.TB).href).then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3.4, 2.5); rm.normalMap = t; rm.normalScale.set(0.7, 0.7); rm.needsUpdate = true; }, e => warn('dywan', e));
    const rug = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.012, 2.5), [mat.sofaFab, mat.sofaFab, rm, mat.sofaFab, mat.sofaFab, mat.sofaFab]); rug.position.set(LX, 0.006, LZ); rug.receiveShadow = true; inside.add(rug);
  });
  safe('meble kącika', () => {
    // zastępcze bryły (widoczne do wczytania modeli Poly Haven; na telefonach zostają)
    const fb = (build, x, z, ry) => { const g = new THREE.Group(); g.position.set(x, 0.012, z); g.rotation.y = ry; const P = new ctx.Parts(); build(P); P.build(g, { cast: !mobile }); inside.add(g); return g; };
    const sofaFB = fb(P => { P.box(mat.sofaFab, 1.95, 0.4, 0.82, 0, 0.2, 0); P.box(mat.sofaFab, 1.95, 0.42, 0.18, 0, 0.6, -0.32); for (const s of [-1, 1]) P.box(mat.sofaFab, 0.16, 0.6, 0.82, s * 0.9, 0.3, 0); for (const s of [-1, 1]) P.box(mat.sofaFab, 0.86, 0.1, 0.6, s * 0.43, 0.45, 0.06); }, LX, -0.86, Math.PI);
    const chairFB = (x, z, ry) => fb(P => { P.box(mat.sofaFab, 0.78, 0.4, 0.78, 0, 0.2, 0); P.box(mat.sofaFab, 0.78, 0.5, 0.16, 0, 0.62, -0.31); for (const s of [-1, 1]) P.box(mat.sofaFab, 0.12, 0.6, 0.78, s * 0.39, 0.3, 0); }, x, z, ry);
    const cL = chairFB(4.95, LZ, Math.PI / 2), cR = chairFB(7.85, LZ - 0.05, -Math.PI / 2);
    const tableFB = fb(P => { P.box(mat.walnut, 1.2, 0.04, 0.6, 0, 0.37, 0); for (const sx of [-0.55, 0.55]) for (const sz of [-0.25, 0.25]) P.box(mat.black, 0.04, 0.35, 0.04, sx, 0.175, sz); }, LX, LZ, 0);
    const sh = !mobile, swap = fbm => () => { fbm.visible = false; };
    ctx.place(inside, 'Sofa_01', { x: LX, y: 0.012, z: -0.86, ry: Math.PI, s: 1.25, center: true, shadow: sh }).then(swap(sofaFB), e => warn('Sofa_01', e));
    ctx.place(inside, 'modern_arm_chair_01', { x: 4.95, y: 0.012, z: LZ, ry: Math.PI / 2, center: true, shadow: sh }).then(swap(cL), e => warn('fotel', e));
    ctx.place(inside, 'modern_arm_chair_01', { x: 7.85, y: 0.012, z: LZ - 0.05, ry: -Math.PI / 2, center: true, shadow: sh }).then(swap(cR), e => warn('fotel', e));
    ctx.place(inside, 'modern_coffee_table_01', { x: LX, y: 0.012, z: LZ, ry: Math.PI / 2, center: true, shadow: sh }).then(swap(tableFB), e => warn('stolik', e));
    { const v = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.05, 0.005], [0.065, 0.06], [0.05, 0.15], [0.03, 0.2], [0.034, 0.215], [0.028, 0.215]].map(([a, b]) => new THREE.Vector2(a, b)), 24), STD({ color: 0x1d3a5c, roughness: 0.25, metalness: 0.1 }));
      v.position.set(LX + 0.38, 0.402, LZ + 0.05); v.castShadow = !mobile; inside.add(v);
      for (let k = 0; k < 5; k++) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.3, 4), STD({ color: 0x5b7a3e, roughness: 0.8 })); st.position.set(LX + 0.38 + (k - 2) * 0.012, 0.402 + 0.33, LZ + 0.05 + ((k * 7) % 3 - 1) * 0.01); st.rotation.z = (k - 2) * 0.12; inside.add(st);
        const bl = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), STD({ color: [0xf3efe6, 0xe8d9b5, 0xf6f1e7][k % 3], roughness: 0.9 })); bl.position.set(st.position.x - Math.sin(st.rotation.z) * 0.15, 0.402 + 0.48, st.position.z); inside.add(bl); } }
    for (const [x, z, r] of [[LX, -0.95, 1.1], [4.95, LZ, 0.55], [7.85, LZ, 0.55], [LX, LZ, 0.7]]) ctx.blob(inside, x, z, r, 0.016);
    // czasopisma na stoliku
    const mg = [];
    [[-0.3, 0.02, 0.25, 0], [-0.2, -0.06, -0.15, 3], [0.05, 0.08, 0.4, 4]].forEach(([dx, dz, r, k], i) => mg.push(coverGeo(0.21, 0.28, k).rotateX(-Math.PI / 2).rotateY(r).translate(LX + dx, 0.4078 + i * 0.007, LZ + dz)));
    const mgm = new THREE.Mesh(mergeNI(mg), coverMat); inside.add(mgm);
    const pages = []; [[-0.3, 0.02, 0.25], [-0.2, -0.06, -0.15], [0.05, 0.08, 0.4]].forEach(([dx, dz, r], i) => pages.push(new THREE.BoxGeometry(0.21, 0.005, 0.28).rotateY(r).translate(LX + dx, 0.405 + i * 0.007, LZ + dz)));
    mesh(mergeNI(pages), mat.paper, { cast: false });
  });
  safe('ludzie w kąciku', () => {
    const s1 = ctx.sit(LX - 0.5, -1.06, Math.PI, ctx.randomLook(R, { bag: null, shirt: 0x6f8f5e }), -0.05);
    const s2 = ctx.sit(LX + 0.5, -1.06, Math.PI - 0.15, ctx.randomLook(R, { bag: null, shirt: 0xf1ece2, long: true }), -0.05);
    if (ctx.seated) ctx.seated.push(s1, s2);
    if (!mobile) {
      // czytelnik w fotelu z czasopismem w dłoniach
      const s3 = ctx.sit(7.85, LZ - 0.05, -Math.PI / 2, ctx.randomLook(R, { bag: null, shirt: 0x3b3f4a, hair: 0xb9b6b0 }), -0.05);
      const mag = new THREE.Group(); mag.position.set(0, 0.7, 0.36); mag.rotation.x = 0.55;
      for (const s of [-1, 1]) { const pg = new THREE.Mesh(coverGeo(0.2, 0.27, s < 0 ? 1 : 5).translate(s * 0.1, 0, 0), coverMat); pg.rotation.y = s * 0.25; pg.material = coverMat; mag.add(pg); const bk = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.27).translate(s * 0.1, 0, 0), mat.paper); bk.rotation.y = s * 0.25 + Math.PI; mag.add(bk); }
      s3.add(mag);
      if (ctx.seated) ctx.seated.push(s3);
    }
  });
  // lampa stojąca, roślina, wieszak
  safe('lampa', () => {
    const x = 5.0, z = -0.6, P = new ctx.Parts();
    for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2 + 0.4; const g = new THREE.CylinderGeometry(0.014, 0.011, 1.42, 8); g.translate(0, -0.71, 0); g.rotateX(-Math.sin(a) * 0.13); g.rotateZ(Math.cos(a) * 0.13); g.translate(x, 1.42, z); P.add(mat.walnut, g); }
    P.cyl(mat.brass, 0.018, 0.018, 0.12, x, 1.4, z, 10);
    P.build(inside, { cast: !mobile });
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.23, 0.32, 32, 1, true), new THREE.MeshStandardMaterial({ color: 0xf2ead8, roughness: 0.9, side: THREE.DoubleSide, emissive: 0xffd49a, emissiveIntensity: 0.75 }));
    shade.position.set(x, 1.6, z); inside.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.0, 1.4), toneMapped: false })); bulb.position.set(x, 1.52, z); inside.add(bulb);
    ctx.blob(inside, x, z, 0.3, 0.017);
    if (!mobile) { const l = new THREE.PointLight(0xffcf8f, 3.2, 4.5, 2); l.position.set(x, 1.45, z - 0.05); inside.add(l); }
  });
  safe('rośliny', () => { ctx.addPlantIn('tree', 4.3, -1.0, 0.85); });
  if (!mobile) safe('wieszak', () => {
    const x = 11.15, z = -0.5, P = new ctx.Parts();
    P.cyl(mat.walnut, 0.018, 0.022, 1.78, x, 0.89, z, 10); P.cyl(mat.walnut, 0.16, 0.18, 0.03, x, 0.015, z, 24); P.sph(mat.brass, 0.028, x, 1.8, z);
    for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI * 2; const g = new THREE.CylinderGeometry(0.008, 0.008, 0.16, 6); g.rotateX(0.9); g.rotateY(a); g.translate(x + Math.sin(a) * 0.06, 1.72, z + Math.cos(a) * 0.06); P.add(mat.brass, g); }
    // płaszcz i szal
    const coat = new THREE.CylinderGeometry(0.11, 0.2, 0.95, 14, 1, true); coat.translate(x + 0.07, 1.22, z - 0.06); P.add(STD({ color: 0x2b3445, roughness: 0.95, side: THREE.DoubleSide }), coat);
    const scarf = new THREE.BoxGeometry(0.07, 0.55, 0.02); scarf.translate(x - 0.07, 1.42, z + 0.05); P.add(STD({ color: 0x8a1f2b, roughness: 0.95 }), scarf);
    P.build(inside, { cast: true }); ctx.blob(inside, x, z, 0.32);
  });

  /* ---------- 7. witryna z publikacjami i stojak z broszurami (przy drzwiach do sali zespołu) ---------- */
  if (!mobile) safe('witryna', () => {
    const x = 9.0, z = -7.85, L = 0.95, D = 0.48, P = new ctx.Parts();
    P.box(mat.walnut, D, 0.82, L, x, 0.41, z); P.box(mat.plinth, D - 0.06, 0.05, L - 0.06, x, 0.025, z);
    P.box(mat.brass, D + 0.01, 0.012, L + 0.01, x, 0.826, z); P.box(mat.brass, D + 0.01, 0.012, L + 0.01, x, 1.426, z);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.box(mat.brass, 0.012, 0.6, 0.012, x + sx * D / 2, 1.126, z + sz * L / 2);
    P.box(mat.glass, D, 0.6, L, x, 1.126, z);
    P.box(mat.paper, D - 0.06, 0.012, L - 0.06, x, 0.838, z);
    P.build(inside, { cast: true });
    const top = new THREE.Mesh(new THREE.BoxGeometry(D - 0.04, 0.008, L - 0.04), led); top.position.set(x, 1.418, z); inside.add(top);
    // książki CPNT na podpórkach, okładkami do holu (−x)
    const bk = [], cv = [], P2 = new ctx.Parts();
    [[-0.3, 0], [0, 3], [0.3, 5]].forEach(([dz, k]) => {
      const zz = z + dz, tilt = -0.2;
      P2.add(mat.paper, new THREE.BoxGeometry(0.03, 0.26, 0.18).rotateZ(tilt).translate(x + 0.02, 0.98, zz));
      cv.push(coverGeo(0.18, 0.26, k).rotateY(-Math.PI / 2).translate(-0.0158, 0, 0).rotateZ(tilt).translate(x + 0.02, 0.98, zz));
      P2.add(mat.brass, new THREE.BoxGeometry(0.1, 0.006, 0.12).translate(x + 0.05, 0.847, zz));
    });
    P2.build(inside, { cast: false });
    inside.add(new THREE.Mesh(mergeNI(cv), coverMat));
    ctx.blob(inside, x, z, 0.62);
    const lab = ctx.canvasTex(512, 96, (g, w, h) => { g.fillStyle = '#0b305a'; g.fillRect(0, 0, w, h); g.fillStyle = '#e3bf73'; g.textAlign = 'center'; g.font = '600 30px Inter, sans-serif'; g.letterSpacing = '6px'; g.fillText('PUBLIKACJE CPNT', w / 2, 60); g.letterSpacing = '0px'; });
    const lm = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.08), new THREE.MeshStandardMaterial({ map: lab, roughness: 0.5 })); lm.position.set(x - D / 2 - 0.002, 0.68, z); lm.rotation.y = -Math.PI / 2; inside.add(lm);
  });
  if (!mobile) safe('stojak na broszury', () => {
    const x = 8.95, z = -6.75, g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = -Math.PI / 2 - 0.2; inside.add(g);
    const P = new ctx.Parts();
    for (const s of [-1, 1]) P.box(mat.brass, 0.02, 1.5, 0.02, s * 0.26, 0.75, -0.08);
    P.box(mat.walnut, 0.56, 0.03, 0.34, 0, 0.015, 0);
    P.box(mat.walnut, 0.54, 1.25, 0.02, 0, 0.85, -0.1);
    const cv = [];
    for (let r = 0; r < 3; r++) {
      const y = 0.5 + r * 0.38;
      P.box(mat.acrylic, 0.52, 0.1, 0.006, 0, y + 0.02, 0.0);
      P.box(mat.acrylic, 0.52, 0.006, 0.08, 0, y - 0.03, -0.04);
      for (let c = 0; c < 3; c++) cv.push(coverGeo(0.15, 0.21, (r * 3 + c) % 6).rotateX(-0.18).translate((c - 1) * 0.17, y + 0.08, -0.05));
    }
    P.build(g, { cast: true });
    g.add(new THREE.Mesh(mergeNI(cv), coverMat));
    ctx.blob(inside, x, z, 0.38);
  });

  /* ---------- 8. światło: reflektor na ścianę z napisem ---------- */
  if (!mobile) safe('światło', () => {
    const sp = new THREE.SpotLight(0xffe2b8, 42, 14, 0.56, 0.9, 2);
    sp.position.set(10.25, 7.25, -3.9); sp.target.position.set(11.6, 1.6, -3.9);
    inside.add(sp, sp.target);
  });

  /* ---------- 9. animacje ---------- */
  ctx.onTick((t, dt, st) => {
    if (st && st.inside === false) return;
    for (const f of ticks) f(t, dt);
    const { A, B, S, W } = people;
    if (A) { A.sit(); A.type(t, 1.3); const lk = Math.max(0, Math.sin(t * 0.23)); A.body.rotation.y = 0.32 * lk * lk * lk + Math.sin(t * 0.4) * 0.04; }
    if (B) {
      B.sit();
      B.arms[1].rotation.set(-1.55 + Math.sin(t * 0.7) * 0.03, -0.45, 0.05); B.elbows[1].rotation.x = -2.5;
      B.arms[0].rotation.set(-0.62 + Math.sin(t * 1.9) * 0.12, 0, -0.07); B.elbows[0].rotation.x = -1.05 + Math.sin(t * 1.4) * 0.2;
      B.body.rotation.y = Math.sin(t * 0.35) * 0.18;
    }
    if (S) {
      S.stand(); S.body.rotation.x = 0.05;
      S.arms[1].rotation.set(-0.95 + Math.sin(t * 5.5) * 0.02, 0, 0.1 + Math.sin(t * 2.7) * 0.05); S.elbows[1].rotation.x = -0.4 + Math.sin(t * 5.5 + 1) * 0.04;
      S.arms[0].rotation.set(-0.7, 0, -0.12); S.elbows[0].rotation.x = -0.5;
    }
    if (W) { if (W.animated) W.talk(t, 3); else W.stand(); }
  });
}
