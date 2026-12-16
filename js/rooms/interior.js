// moduł interior — architektura wnętrza: tynk, boazerie, listwy, gzymsy, kasetony, oświetlenie wpuszczane,
// atrium (pilastry, gzyms, obramienie stropu, świetlik z nocnym niebem), galeria tylna ze schodami kręconymi,
// drzwi w ściankach szklanych, oznakowanie (tabliczki, totem, kierunkowskazy, wyjścia ewakuacyjne).
// Nie dotyka mebli: recepcja (x 5.5..11.8, z −0.3..−8.5), pracownia AI (x 4..31.9, z −20..−42), zieleń holu.
export function build(ctx) {
  const { THREE, inside, M, Parts, mobile } = ctx;
  const PI = Math.PI, FL = 7.45, C1 = 7.4, C2 = 14.6, deg = THREE.MathUtils.degToRad;
  const root = new THREE.Group(); root.name = 'interior-shell'; inside.add(root);
  const ok = (name, fn) => { try { fn(); } catch (e) { console.warn('interior:', name, e); } };

  // łączenie brył (jak Parts.build, ale pomija grupę, której nie da się scalić — nigdy nie psuje sceny)
  const bake = (P, { cast = false, receive = true, order = 0 } = {}) => {
    for (const [mat, geos] of P.map) {
      try {
        const g = ctx.mergeGeometries(geos); if (!g) { console.warn('interior: pominięto grupę', mat.name || mat.type); continue; }
        if (mat.userData.worldUV) ctx.worldUV(g, mat.userData.worldUV);
        const m = new THREE.Mesh(g, mat); m.castShadow = cast && !mat.transparent; m.receiveShadow = receive && !mat.transparent;
        if (order) m.renderOrder = order; root.add(m);
      } catch (e) { console.warn('interior: scalanie', e); }
    }
    P.map.clear();
  };

  /* ---------------- materiały i tekstury ---------------- */
  const std = o => new THREE.MeshStandardMaterial(o);
  const plaster = std({ color: 0xf4efe6, roughness: 0.92 }); plaster.userData.worldUV = 2.2;
  const flute = std({ color: 0xddd5c8, roughness: 0.95 });
  const marble = std({ color: 0xece7dd, roughness: 0.32 }); marble.userData.worldUV = 1.6;
  const tread = std({ color: 0xe6e0d4, roughness: 0.3 }); tread.userData.worldUV = 1.2;
  const veneer = std({ color: 0x6e4c35, roughness: 0.5 }); veneer.userData.worldUV = 1.3;
  const walnutD = std({ color: 0x3a281c, roughness: 0.42 }); walnutD.userData.worldUV = 1.3;
  const bronze = std({ color: 0x3b3129, metalness: 0.85, roughness: 0.36 });
  const bronzeDS = bronze.clone(); bronzeDS.side = THREE.DoubleSide;
  const reveal = std({ color: 0x17130f, roughness: 1 });
  const led = std({ color: 0xffffff, emissive: 0xfff0d8, emissiveIntensity: 1.9 });
  const dl = std({ color: 0xffffff, emissive: 0xfff2e0, emissiveIntensity: 2.4 });
  const dlTrim = std({ color: 0xcfc9bf, metalness: 0.6, roughness: 0.32 });
  const doorGlass = std({ color: 0xd8e6ee, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide });
  const roofGlass = std({ color: 0x9fb8cf, roughness: 0.04, metalness: 0.45, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
  const glass = M.glass, gold = M.gold;

  const texCache = new Map();
  const tex = (slug, suf, srgb) => {
    const k = slug + '_' + suf; if (texCache.has(k)) return texCache.get(k);
    const p = ctx.TL.loadAsync(new URL(`${slug}/${slug}_${suf}.jpg`, ctx.TB).href).then(t => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
    });
    texCache.set(k, p); return p;
  };
  // tint > 1 rozjaśnia ciemne tekstury (mnożnik koloru w przestrzeni liniowej)
  const pbr = (mats, slug, { diff = true, nor = 1, rough = true, tint = null, roughness = null } = {}) =>
    Promise.all([diff ? tex(slug, 'diff', true) : null, nor ? tex(slug, 'nor_gl', false) : null, rough ? tex(slug, 'rough', false) : null]).then(([d, n, r]) => {
      for (const m of [].concat(mats)) {
        if (d) m.map = d; if (n) { m.normalMap = n; m.normalScale.set(nor, nor); } if (r) m.roughnessMap = r;
        if (tint) m.color.setRGB(tint[0], tint[1], tint[2]); if (roughness !== null) m.roughness = roughness; m.needsUpdate = true;
      }
      return [d, n, r];
    }).catch(e => { console.warn('interior tekstura:', slug, e); return []; });

  if (!mobile) {
    pbr(marble, 'Marble012', { nor: 0.35, tint: [1.85, 1.8, 1.62], roughness: 0.55 });
    pbr(tread, 'Marble012', { nor: 0.5, tint: [1.75, 1.7, 1.52], roughness: 0.6 });
    pbr(veneer, 'smoked_walnut_veneer', { nor: 0.45, tint: [0.9, 0.86, 0.84], roughness: 0.7 });
    pbr(walnutD, 'smoked_walnut_veneer', { nor: 0.35, tint: [0.42, 0.4, 0.4], roughness: 0.6 });
    pbr(plaster, 'plastered_wall', { diff: false, rough: false, nor: 0.3 });
    // tynk malowany na wszystkich ścianach M.wall (subtelny); world.js ładuje własną teksturę — pilnujemy przez chwilę, by wygrała nasza
    pbr([], 'painted_plaster_wall').then(([d, n, r]) => {
      if (!d) return;
      const W = M.wall, apply = () => {
        if (W.map === d) return;
        W.map = d; if (n) { W.normalMap = n; W.normalScale.set(0.35, 0.35); } if (r) W.roughnessMap = r;
        W.roughness = 1; W.color.setRGB(1.52, 1.62, 1.6); W.needsUpdate = true;
      };
      apply(); let k = 0; ctx.onTick(() => { if (k < 1200) { k++; apply(); } });
    });
  }

  /* ---------------- pomocnicze bryły ---------------- */
  const indexed = (pos, idx, uv) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv || new Array((pos.length / 3) * 2).fill(0), 2));
    g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  // klin (stopień kręcony) wokół osi Y w (0,0): promienie r0..r1, kąty a0<a1 (x = cos·r, z = sin·r), wysokość y0..y1
  const wedge = (r0, r1, a0, a1, y0, y1, seg = 3) => {
    const pos = [], idx = [], P = (r, a, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
    const quad = (A, B, C, D) => { const b = pos.length / 3; pos.push(...A, ...B, ...C, ...D); idx.push(b, b + 1, b + 2, b, b + 2, b + 3); };
    for (let i = 0; i < seg; i++) {
      const u0 = a0 + ((a1 - a0) * i) / seg, u1 = a0 + ((a1 - a0) * (i + 1)) / seg;
      quad(P(r0, u0, y1), P(r0, u1, y1), P(r1, u1, y1), P(r1, u0, y1));   // góra
      quad(P(r0, u0, y0), P(r1, u0, y0), P(r1, u1, y0), P(r0, u1, y0));   // spód
      quad(P(r1, u0, y0), P(r1, u0, y1), P(r1, u1, y1), P(r1, u1, y0));   // zewnątrz
      quad(P(r0, u0, y0), P(r0, u1, y0), P(r0, u1, y1), P(r0, u0, y1));   // wewnątrz
    }
    quad(P(r0, a0, y0), P(r0, a0, y1), P(r1, a0, y1), P(r1, a0, y0));
    quad(P(r0, a1, y0), P(r1, a1, y0), P(r1, a1, y1), P(r0, a1, y1));
    return indexed(pos, idx);
  };
  const downlight = (P, x, y, z, r = 0.1) => {
    const d = new THREE.CircleGeometry(r, mobile ? 12 : 18); d.rotateX(PI / 2); d.translate(x, y - 0.004, z); P.add(dl, d);
    const t = new THREE.RingGeometry(r, r + 0.035, mobile ? 12 : 18); t.rotateX(PI / 2); t.translate(x, y - 0.006, z); P.add(dlTrim, t);
  };
  // liniowa szczelina LED w suficie
  const slot = (P, axis, a, b, c, y = C1) => {
    const L = b - a, m = (a + b) / 2;
    if (axis === 'x') { P.box(reveal, L, 0.03, 0.11, m, y, c); P.box(led, L - 0.04, 0.01, 0.05, m, y - 0.012, c); }
    else { P.box(reveal, 0.11, 0.03, L, c, y, m); P.box(led, 0.05, 0.01, L - 0.04, c, y - 0.012, m); }
  };
  // bryła przy ścianie: axis 'x' = ściana wzdłuż x na z=c, 'z' = wzdłuż z na x=c; n = zwrot do wnętrza; off = odsunięcie środka od lica
  const onWall = (P, axis, c, n) => (mat, len, h, dep, t, y, off) =>
    axis === 'x' ? P.box(mat, len, h, dep, t, y, c + n * off) : P.box(mat, dep, h, len, c + n * off, y, t);
  const wainscot = (P, axis, c, n, a, b, y0 = 0) => {
    const B = onWall(P, axis, c, n), L = b - a, m = (a + b) / 2;
    B(walnutD, L, 0.18, 0.075, m, y0 + 0.09, 0.0375);                  // cokół (przykrywa granatową listwę z world.js)
    B(veneer, L, 0.9, 0.02, m, y0 + 0.63, 0.01);                       // płyciny forniru
    const n2 = Math.max(1, Math.round(L / 1.2));
    for (let i = 0; i <= n2; i++) B(walnutD, 0.06, 0.9, 0.032, a + (L * i) / n2, y0 + 0.63, 0.016);
    B(walnutD, L, 0.055, 0.05, m, y0 + 1.1, 0.025);                    // listwa przypodokienna
    if (!mobile) B(gold, L, 0.01, 0.052, m, y0 + 1.068, 0.026);         // mosiężna intarsja
    B(reveal, L, 0.012, 0.004, m, y0 + 1.134, 0.002);                  // szczelina cienia
  };
  const cornice = (P, axis, c, n, a, b, yt, k = 1, mat = plaster) => {
    const B = onWall(P, axis, c, n), L = b - a, m = (a + b) / 2;
    B(mat, L, 0.24 * k, 0.02 * k, m, yt - 0.12 * k, 0.01 * k);          // fryz
    B(mat, L, 0.13 * k, 0.07 * k, m, yt - 0.065 * k, 0.035 * k);
    B(mat, L, 0.07 * k, 0.12 * k, m, yt - 0.035 * k, 0.06 * k);
    B(mat, L, 0.035 * k, 0.17 * k, m, yt - 0.0175 * k, 0.085 * k);
    B(mat, L, 0.03 * k, 0.045 * k, m, yt - 0.255 * k, 0.0225 * k);       // wałek
    B(reveal, L, 0.01, 0.003, m, yt - 0.28 * k, 0.0015);                 // cień pod gzymsem
  };
  const coffers = (P, x0, x1, z0, z1, nx, nz, yc, dep, bw, { step = true, light = true, skip = null, r = 0.1 } = {}) => {
    const W = x1 - x0, Dz = z0 - z1, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, sx = W / nx, sz = Dz / nz;
    for (let i = 0; i <= nx; i++) P.box(plaster, bw, dep, Dz, x0 + i * sx, yc - dep / 2, cz);
    for (let j = 0; j <= nz; j++) P.box(plaster, W, dep, bw, cx, yc - dep / 2, z0 - j * sz);
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const x = x0 + (i + 0.5) * sx, z = z0 - (j + 0.5) * sz, ix = sx - bw, iz = sz - bw, sd = dep * 0.32;
      if (step && !mobile) {   // schodkowy profil kasetonu
        P.box(plaster, ix, sd, 0.07, x, yc - sd / 2, z - iz / 2 + 0.035); P.box(plaster, ix, sd, 0.07, x, yc - sd / 2, z + iz / 2 - 0.035);
        P.box(plaster, 0.07, sd, iz - 0.14, x - ix / 2 + 0.035, yc - sd / 2, z); P.box(plaster, 0.07, sd, iz - 0.14, x + ix / 2 - 0.035, yc - sd / 2, z);
      }
      if (light && !(skip && skip(x, z))) downlight(P, x, yc, z, r);
    }
  };
  const hRod = (P, mat, r, x1, y1, z1, x2, y2, z2, seg = 8) => {   // pręt między dwoma punktami
    const a = new THREE.Vector3(x1, y1, z1), b = new THREE.Vector3(x2, y2, z2), d = b.clone().sub(a), L = d.length();
    const g = new THREE.CylinderGeometry(r, r, L, seg);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    g.translate((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2); P.add(mat, g);
  };

  /* ======================= ŚCIANY: boazeria, listwy, gzymsy, obramienia ======================= */
  ok('ściany', () => {
    const P = new Parts();
    // parter — lica ścian zewnętrznych (bez pracowni AI i bez ściany recepcji)
    const ground = [
      ['x', 0.0, -1, -32.0, -2.05], ['x', 0.0, -1, 2.05, 5.4], ['x', 0.0, -1, 11.9, 32.0],
      ['z', -32.0, 1, -42.0, 0.0], ['x', -42.0, 1, -32.0, 4.0], ['z', 32.0, -1, -20.0, 0.0],
    ];
    for (const [ax, c, n, a, b] of ground) wainscot(P, ax, c, n, a, b, 0);
    // gzymsy parteru (nad atrium front zasłania belka stropu)
    for (const [ax, c, n, a, b] of [['x', 0.0, -1, -32.0, -10.3], ['x', 0.0, -1, 10.3, 32.0], ['z', -32.0, 1, -42.0, 0.0], ['x', -42.0, 1, -32.0, 4.0], ['z', 32.0, -1, -20.0, 0.0]])
      cornice(P, ax, c, n, a, b, C1, 1);
    // ościeża okien parteru od środka
    for (const x of [-5.5, -10.1, -14.7, -19.3, -23.9, -28.5, 14.7, 19.3, 23.9, 28.5]) for (const dx of [-1.01, 1.01]) P.box(M.trim, 0.12, 4.5, 0.07, x + dx, 3.5, -0.035);
    // kamienne obramienie wejścia głównego (od środka)
    for (const s of [-1, 1]) {
      P.box(marble, 0.42, 5.0, 0.14, s * 1.81, 2.5, -0.07);
      P.box(marble, 0.52, 0.36, 0.19, s * 1.81, 0.18, -0.095);
      P.box(reveal, 0.012, 4.6, 0.004, s * 1.62, 2.65, -0.142);
    }
    P.box(marble, 4.04, 0.5, 0.16, 0, 5.25, -0.08);
    P.box(marble, 4.36, 0.1, 0.26, 0, 5.55, -0.13);
    P.box(marble, 0.46, 0.62, 0.21, 0, 5.22, -0.105);
    P.box(gold, 4.04, 0.012, 0.165, 0, 5.006, -0.083);
    // piętro: boazeria frontowa, gzymsy biblioteki i sali rozpraw
    for (const [a, b] of [[-32.0, -10.4], [10.4, 32.0]]) wainscot(P, 'x', 0.0, -1, a, b, FL);
    for (const [ax, c, n, a, b] of [
      ['x', 0.0, -1, -32.0, -10.15], ['z', -32.0, 1, -18.3, 0.0], ['x', -18.3, 1, -32.0, -10.15],
      ['x', 0.0, -1, 10.15, 32.0], ['z', 32.0, -1, -18.3, 0.0], ['x', -18.3, 1, 10.15, 32.0],
    ]) cornice(P, ax, c, n, a, b, C2, 1.15);
    bake(P, { cast: false });
  });

  /* ======================= SUFITY parteru i piętra ======================= */
  ok('sufity', () => {
    const P = new Parts();
    // gabinet i sala zespołu: kasetony z oprawami wpuszczanymi
    coffers(P, -31.9, -12.0, -2.0, -15.0, 8, 5, C1, 0.3, 0.18);
    coffers(P, 12.0, 31.9, -2.0, -15.0, 8, 5, C1, 0.3, 0.18);
    // sala konferencyjna: akustyczny sufit z listew orzechowych na ciemnym filcu
    {
      const x0 = -31.5, x1 = -4.4, z0 = -20.4, z1 = -41.6, sp = mobile ? 0.24 : 0.14, L = x1 - x0, cx = (x0 + x1) / 2;
      P.plane(reveal, L + 0.1, z0 - z1 + 0.1, cx, C1 - 0.006, (z0 + z1) / 2, PI / 2);
      for (let z = z0 - 0.05; z > z1; z -= sp) P.box(veneer, L, 0.09, 0.045, cx, C1 - 0.055, z);
      for (const x of [-27.5, -22.0, -16.5, -11.0, -6.6]) for (const z of [-23.5, -28.5, -33.5, -38.5]) downlight(P, x, C1 - 0.1, z, 0.09);
    }
    // korytarze: szczeliny LED i oprawy punktowe
    slot(P, 'x', -31.6, -12.4, -1.0); slot(P, 'x', 12.4, 31.6, -1.0);
    slot(P, 'x', -31.6, -10.6, -17.5); slot(P, 'x', 10.6, 31.6, -17.5);
    slot(P, 'x', -9.8, 9.8, -19.05);
    slot(P, 'z', -41.6, -20.4, 0);
    slot(P, 'z', -14.6, -0.6, -11.1); slot(P, 'z', -14.6, -9.0, 11.1);
    for (let x = -30; x <= -12; x += 3) for (const z of [-16.0, -19.0]) downlight(P, x, C1, z, 0.08);
    for (let x = 12; x <= 30; x += 3) for (const z of [-16.0, -19.0]) downlight(P, x, C1, z, 0.08);
    for (let z = -22; z >= -40; z -= 3) for (const x of [-2.2, 2.2]) downlight(P, x, C1, z, 0.08);
    // piętro: głębokie kasetony biblioteki i sali rozpraw (oprawy omijają żyrandole/lampy)
    const near = pts => (x, z) => pts.some(([px, pz]) => Math.hypot(x - px, z - pz) < 0.9);
    coffers(P, -32.0, -10.15, 0.0, -18.3, 7, 6, C2, 0.42, 0.26, { skip: near([[-19.6, -4.6], [-19.6, -9.2], [-19.6, -13.8]]), r: 0.09 });
    coffers(P, 10.15, 32.0, 0.0, -18.3, 7, 6, C2, 0.42, 0.26, { skip: near([[15.7, -6.8], [21.2, -6.8], [26.7, -6.8], [15.7, -12.2], [21.2, -12.2], [26.7, -12.2]]), r: 0.09 });
    bake(P, { cast: false });
  });

  /* ======================= ATRIUM: obramienie stropu, pilastry, gzyms ======================= */
  ok('atrium', () => {
    const P = new Parts();
    // kamienne lica stropu nad atrium (boki do galerii, przód pod ścianą atrium)
    for (const s of [-1, 1]) {
      P.box(marble, 0.32, 0.5, 16.0, s * 10.14, 7.2, -8.0);
      P.box(gold, 0.014, 0.012, 16.0, s * 9.975, 6.956, -8.0);
    }
    P.box(marble, 20.6, 0.5, 1.32, 0, 7.2, -0.64);
    P.box(gold, 20.0, 0.012, 0.014, 0, 6.956, -1.303);
    // pilastry na ścianie frontowej atrium (lico z = −1.0)
    for (const x of [-7.5, -2.5, 2.5, 7.5]) {
      P.box(marble, 0.8, 0.36, 0.24, x, FL + 0.18, -1.12);
      P.box(plaster, 0.6, 6.6, 0.14, x, FL + 0.36 + 3.3, -1.07);
      if (!mobile) for (let k = -2; k <= 2; k++) P.box(flute, 0.035, 6.1, 0.006, x + k * 0.1, FL + 0.36 + 3.3, -1.142);
      P.box(plaster, 0.72, 0.22, 0.2, x, 14.52, -1.1);
      P.box(plaster, 0.82, 0.08, 0.25, x, 14.67, -1.125);
    }
    // wieńczący gzyms atrium pod świetlikiem
    cornice(P, 'x', -1.0, -1, -10.0, 10.0, 15.2, 1.6);
    cornice(P, 'x', -18.0, 1, -10.0, 10.0, 15.2, 1.6);
    for (const s of [-1, 1]) cornice(P, 'z', s * 10.0, -s, -18.0, -1.0, 15.2, 1.6);
    bake(P, { cast: false });
  });

  /* ======================= ŚWIETLIK: stalowa konstrukcja, szkło, nocne niebo ======================= */
  ok('świetlik', () => {
    const P = new Parts(), yE = 15.7, yR = 17.3, zF = -0.85, zB = -18.15, zR = -9.5, X = 10.15;
    const run = zF - zR, al = Math.atan2(yR - yE, run), len = Math.hypot(run, yR - yE);
    // wieniec
    P.box(bronze, 20.6, 0.5, 0.3, 0, 15.45, zF); P.box(bronze, 20.6, 0.5, 0.3, 0, 15.45, zB);
    for (const s of [-1, 1]) P.box(bronze, 0.3, 0.5, 17.6, s * X, 15.45, -9.5);
    // szkło dwuspadowe (kalenica wzdłuż x — z dala od toru kamery przy x≈−0.5, z≈−8.5)
    for (const [sg, zc] of [[1, (zF + zR) / 2], [-1, (zR + zB) / 2]]) {
      const g = new THREE.PlaneGeometry(2 * X, len); g.rotateX(-PI / 2 + sg * al); g.translate(0, (yE + yR) / 2, zc); P.add(roofGlass, g);
      // krokwie (teowniki) i pręty ściągów
      for (const x of [-X + 0.06, -8.5, -5.1, -1.7, 1.7, 5.1, 8.5, X - 0.06]) {
        const r = new THREE.BoxGeometry(0.07, 0.2, len); r.rotateX(sg * al); r.translate(x, (yE + yR) / 2 - 0.12, zc); P.add(bronze, r);
      }
      // szprosy poziome
      for (const f of [0.25, 0.5, 0.75]) {
        const z = sg > 0 ? zF - run * f : zR - (zR - zB) * f, y = sg > 0 ? yE + (yR - yE) * f : yR - (yR - yE) * f;
        P.box(bronze, 2 * X, 0.06, 0.05, 0, y - 0.05, z);
      }
    }
    for (const s of [-1, 1]) {   // szklane trójkąty szczytów
      const pos = [s * X, yE, zF, s * X, yE, zB, s * X, yR, zR];
      P.add(roofGlass, indexed(pos, s > 0 ? [0, 1, 2] : [0, 2, 1]));
    }
    P.box(bronze, 2 * X, 0.26, 0.16, 0, yR - 0.15, zR);   // kalenica
    // kratownice łukowe (ściąg + słupki) pod krokwiami
    for (const x of [-8.5, -5.1, -1.7, 1.7, 5.1, 8.5]) {
      hRod(P, bronze, 0.022, x, yE + 0.02, zF, x, yE + 0.02, zB, 8);
      for (const z of [-5.175, zR, -13.825]) { const top = z === zR ? yR - 0.22 : (yE + yR) / 2 - 0.2; hRod(P, bronze, 0.016, x, yE + 0.02, z, x, top, z, 6); }
      hRod(P, bronze, 0.012, x, yE + 0.02, zF, x, (yE + yR) / 2 - 0.2, -5.175, 6); hRod(P, bronze, 0.012, x, yE + 0.02, zB, x, (yE + yR) / 2 - 0.2, -13.825, 6);
    }
    bake(P, { cast: false, order: 1 });
    // nocne niebo nad szkłem (jednostronne, skierowane w dół — z góry niewidoczne)
    const S = mobile ? 512 : 1024;
    const skyTex = ctx.canvasTex(S, S, (g, w, h) => {
      const gr = g.createRadialGradient(w * 0.58, h * 0.42, 0, w / 2, h / 2, w * 0.75);
      gr.addColorStop(0, '#1c3459'); gr.addColorStop(0.45, '#0f2140'); gr.addColorStop(1, '#060d1d');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      const r = ctx.rng(77);
      for (let i = 0; i < 16; i++) { g.fillStyle = `rgba(150,170,210,${(0.02 + r() * 0.035).toFixed(3)})`; g.beginPath(); g.ellipse(r() * w, r() * h, w * (0.06 + r() * 0.18), h * (0.012 + r() * 0.03), r() * 3, 0, 6.3); g.fill(); }
      const n = mobile ? 300 : 650, k = w / 1024;
      for (let i = 0; i < n; i++) {
        const s = r(), sz = (s > 0.94 ? 2.4 : s > 0.75 ? 1.6 : 1.1) * k;
        g.fillStyle = `rgba(255,${(232 + r() * 23) | 0},${(205 + r() * 50) | 0},${(0.35 + s * 0.65).toFixed(2)})`; g.fillRect(r() * w, r() * h, sz, sz);
      }
    });
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(90, 80), new THREE.MeshBasicMaterial({ map: skyTex, fog: false }));
    sky.rotation.x = PI / 2; sky.position.set(0, 23, -9.5); sky.name = 'interior-night-sky'; root.add(sky);
    // niewidoczna przesłona cienia: noc — „słońce” wnętrza nie wpada przez świetlik nawet bez starej płyty M.glow
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(20.6, 17.6), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }));
    shade.rotation.x = -PI / 2; shade.position.set(0, 15.75, -9.5); shade.castShadow = !mobile; shade.receiveShadow = false; shade.name = 'interior-skylight-shadow'; root.add(shade);
  });

  /* ======================= GALERIA TYLNA (y 7.45) i SCHODY KRĘCONE ======================= */
  const SC = { x: 8.6, z: -14.7 }, R1 = 1.1, R0 = 0.15;
  ok('galeria', () => {
    const P = new Parts(), zf = -16.0, zb = -18.0, zm = (zf + zb) / 2, X = 10.15, gapA = SC.x - 0.6, gapB = SC.x + 0.6;
    P.box(plaster, 2 * X, 0.3, zf - zb, 0, FL - 0.15, zm);                       // płyta (spód tynkowany)
    P.plane(marble, 2 * X, zf - zb, 0, FL + 0.002, zm, -PI / 2);                 // posadzka marmurowa
    P.box(marble, 2 * X + 0.04, 0.6, 0.07, 0, FL - 0.27, zf + 0.015);             // lico stropu
    P.box(gold, 2 * X + 0.04, 0.014, 0.075, 0, FL - 0.556, zf + 0.015);
    for (const x of [-8.75, -6.25, -3.75, -1.25, 1.25, 3.75, 6.25]) downlight(P, x, FL - 0.3, -16.8, 0.08);
    // szklana balustrada z mosiężnym pochwytem (przerwa na wejście ze schodów)
    const zg = zf - 0.1;
    for (const [a, b] of [[-X + 0.05, gapA], [gapB, X - 0.05]]) {
      const L = b - a, n = Math.max(1, Math.round(L / 1.5)), w = L / n;
      for (let i = 0; i < n; i++) P.plane(glass, w - 0.025, 0.98, a + (i + 0.5) * w, FL + 0.56, zg);
      P.box(bronze, L, 0.09, 0.07, (a + b) / 2, FL + 0.045, zg);
      hRod(P, gold, 0.026, a, FL + 1.07, zg, b, FL + 1.07, zg, 10);
      for (const x of [a + 0.03, b - 0.03]) P.cyl(gold, 0.022, 0.022, 1.07, x, FL + 0.535, zg, 10);
    }
    bake(P, { cast: !mobile });
  });

  ok('schody', () => {
    const P = new Parts(), N = 40, RISE = FL / N, D = deg(22.5), TH0 = deg(97.5);
    const th = s => TH0 - s * D, yL = s => RISE * (s + 0.5), cx = SC.x, cz = SC.z, put = g => g.translate(cx, 0, cz);
    // 39 kamiennych stopni wspornikowych + spocznik
    for (let k = 0; k < N - 1; k++) {
      const top = RISE * (k + 1);
      P.add(tread, put(wedge(R0, R1, th(k + 1) - 0.05, th(k), top - 0.07, top, 3)));
      if (!mobile) P.add(bronze, put(wedge(R0 + 0.04, R1 - 0.04, th(k + 1) - 0.03, th(k) - 0.02, top - 0.085, top - 0.07, 2)));
    }
    const aE = th(N - 1), aS = aE - deg(60);
    P.add(tread, put(wedge(R0, R1, aS, aE, FL - 0.2, FL, 6)));
    P.box(tread, 1.2, 0.2, 0.56, cx, FL - 0.1, -15.78);                              // kładka do galerii
    for (const s of [-1, 1]) P.plane(glass, 0.5, 0.98, cx + s * 0.6, FL + 0.55, -15.78, 0, PI / 2);
    // słup centralny
    P.cyl(bronze, 0.12, 0.12, FL + 1.0, cx, (FL + 1.0) / 2, cz, 20);
    P.cyl(gold, 0.2, 0.23, 0.06, cx, 0.03, cz, 24); P.sph(gold, 0.085, cx, FL + 1.04, cz);
    // policzek zewnętrzny (taśma śrubowa), szkło i pochwyt
    const ribbon = (r, s0, s1, n, yb, yt) => {
      const pos = [], idx = [], uv = [];
      for (let i = 0; i <= n; i++) {
        const s = s0 + ((s1 - s0) * i) / n, a = th(s), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
        pos.push(x, yb(s), z, x, yt(s), z); uv.push(i / n, 0, i / n, 1);
        if (i < n) { const b = i * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
      }
      return indexed(pos, idx, uv);
    };
    const segs = mobile ? 160 : 320;
    P.add(bronzeDS, ribbon(R1 + 0.012, 0, N - 1, segs, s => Math.max(0, yL(s) - 0.3), s => yL(s) + 0.04));
    P.add(glass, ribbon(R1 - 0.02, 0.12, N - 1, segs, s => yL(s) + 0.06, s => yL(s) + 0.96));
    const pts = []; for (let s = 0; s <= N - 1 + 1e-6; s += 0.25) { const a = th(s); pts.push(new THREE.Vector3(cx + Math.cos(a) * (R1 - 0.02), yL(s) + 0.99, cz + Math.sin(a) * (R1 - 0.02))); }
    P.add(gold, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), mobile ? 180 : 420, 0.026, mobile ? 6 : 8, false));
    for (const s of [0, N - 1]) { const a = th(s); P.cyl(gold, 0.022, 0.022, 1.0, cx + Math.cos(a) * (R1 - 0.02), yL(s) + 0.49, cz + Math.sin(a) * (R1 - 0.02), 10); }
    // szkło i pochwyt na krawędzi spocznika od strony biegu poniżej
    {
      const rm = (R0 + R1) / 2, g = new THREE.PlaneGeometry(R1 - R0, 0.98); g.rotateY(-aS); g.translate(cx + Math.cos(aS) * rm, FL + 0.55, cz + Math.sin(aS) * rm); P.add(glass, g);
      hRod(P, gold, 0.026, cx + Math.cos(aS) * R0, FL + 1.0, cz + Math.sin(aS) * R0, cx + Math.cos(aS) * R1, FL + 1.0, cz + Math.sin(aS) * R1, 10);
    }
    bake(P, { cast: !mobile });
  });

  /* ======================= DRZWI w ściankach szklanych ======================= */
  ok('drzwi', () => {
    const P = new Parts();
    // axis 'z': ściana wzdłuż z na x=c, otwór z a..b; 'x': wzdłuż x na z=c
    const door = (axis, c, a, b, { y0 = 0, transom = true, leaves = true } = {}) => {
      const B = (mat, len, h, dep, t, y, off = 0) => axis === 'x' ? P.box(mat, len, h, dep, t, y0 + y, c + off) : P.box(mat, dep, h, len, c + off, y0 + y, t);
      const W = b - a, m = (a + b) / 2, H = 2.9;
      B(bronze, 0.08, H, 0.14, a + 0.04, H / 2); B(bronze, 0.08, H, 0.14, b - 0.04, H / 2);
      B(bronze, W, 0.12, 0.14, m, H + 0.06);
      if (transom && y0 === 0) {
        const h = C1 - (H + 0.12), y = H + 0.12 + h / 2;
        if (axis === 'x') P.plane(glass, W - 0.1, h, m, y, c); else P.plane(glass, W - 0.1, h, c, y, m, 0, PI / 2);
      }
      if (y0 === 0) B(marble, W - 0.16, 0.02, 0.3, m, 0.01);
      const lw = (W - 0.16) / 2 - 0.006;
      for (const s of [-1, 1]) {
        const lc = m + s * (lw / 2 + 0.006);
        if (leaves) B(doorGlass, lw, H - 0.06, 0.014, lc, (H - 0.06) / 2 + 0.02);
        B(bronze, lw, 0.09, 0.034, lc, 0.065); B(bronze, lw, 0.07, 0.034, lc, H - 0.08);
        const hx = m + s * 0.13;   // pochwyty po obu stronach skrzydła
        for (const o of [-0.065, 0.065]) {
          if (axis === 'x') P.cyl(gold, 0.016, 0.016, 1.1, hx, y0 + 1.1, c + o, 10); else P.cyl(gold, 0.016, 0.016, 1.1, c + o, y0 + 1.1, hx, 10);
          for (const yy of [0.66, 1.54]) B(gold, 0.025, 0.025, 0.05, hx, yy, o * 0.6);
        }
      }
    };
    door('z', -12.0, -9.0, -7.0, { transom: false });   // gabinet kierownika (kamera przecina nadproże)
    door('x', -20.0, -11.0, -9.0, { transom: false });  // sala konferencyjna (j.w.)
    door('z', -4.0, -24.0, -21.0);                      // sala konferencyjna, drugie wejście
    door('x', -20.0, 9.0, 11.0);                        // pracownia AI
    door('z', 4.0, -24.0, -21.0);                       // pracownia AI, drugie wejście
    door('z', 12.0, -9.5, -7.5);                        // sala zespołu
    door('z', -10.15, -17.85, -16.35, { y0: FL, leaves: false });   // galeria → biblioteka
    door('z', 10.15, -17.85, -16.35, { y0: FL, leaves: false });    // galeria → sala rozpraw
    bake(P, { cast: false });
  });

  /* ======================= OZNAKOWANIE ======================= */
  ok('oznakowanie', () => {
    const P = new Parts();
    const NAVY = '#0b305a', GOLD = '#d6a84e';
    const arrow = (g, x, y, s, dir) => {   // dir: 'up' | 'left' | 'right'
      g.save(); g.translate(x, y); g.rotate({ up: 0, right: PI / 2, left: -PI / 2 }[dir] || 0);
      g.beginPath(); g.moveTo(0, -s * 0.5); g.lineTo(s * 0.42, -s * 0.05); g.lineTo(s * 0.14, -s * 0.05); g.lineTo(s * 0.14, s * 0.5);
      g.lineTo(-s * 0.14, s * 0.5); g.lineTo(-s * 0.14, -s * 0.05); g.lineTo(-s * 0.42, -s * 0.05); g.closePath(); g.fill(); g.restore();
    };
    const signMat = (t, k = 1) => new THREE.MeshStandardMaterial({ map: t, roughness: 0.45, metalness: 0.1, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.18 * k });
    const panel = (mat, w, h, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = ry; root.add(m); return m; };
    // tabliczki przy drzwiach
    const plaqueTex = (num, name) => ctx.canvasTex(512, 184, (g, w, h) => {
      g.fillStyle = NAVY; g.fillRect(0, 0, w, h);
      g.strokeStyle = GOLD; g.lineWidth = 4; g.strokeRect(10, 10, w - 20, h - 20);
      g.fillStyle = GOLD; g.font = '600 64px Inter, sans-serif'; g.textBaseline = 'middle'; g.fillText(num, 34, h / 2 + 2);
      g.fillRect(186, 40, 3, h - 80);
      g.fillStyle = '#ffffff'; g.font = '500 38px "Playfair Display", Georgia, serif';
      const words = name.split(' '); if (words.length > 1 && g.measureText(name).width > 290) { g.fillText(words[0], 210, h / 2 - 22); g.fillText(words.slice(1).join(' '), 210, h / 2 + 24); } else g.fillText(name, 210, h / 2 + 2);
    });
    const plaques = [
      ['0.01', 'Gabinet kierownika', -12.0 + 0.03, 1.55, -9.65, PI / 2, 'x'],
      ['0.12', 'Sala konferencyjna', -11.65, 1.55, -20.0 + 0.03, 0, 'z'],
      ['0.12', 'Sala konferencyjna', -4.0 + 0.03, 1.55, -24.65, PI / 2, 'x'],
      ['0.14', 'Pracownia AI', 8.35, 1.55, -20.0 + 0.03, 0, 'z'],
      ['0.14', 'Pracownia AI', 4.0 - 0.03, 1.55, -24.65, -PI / 2, 'x'],
      ['0.05', 'Sala zespołu', 12.0 - 0.03, 1.55, -10.15, -PI / 2, 'x'],
      ['1.01', 'Biblioteka', -10.15 + 0.03, FL + 3.3, -17.1, PI / 2, 'x'],
      ['1.02', 'Sala rozpraw', 10.15 - 0.03, FL + 3.3, -17.1, -PI / 2, 'x'],
    ];
    const texCacheP = new Map();
    for (const [num, name, x, y, z, ry, ax] of plaques) {
      const key = num + name; if (!texCacheP.has(key)) texCacheP.set(key, signMat(plaqueTex(num, name)));
      panel(texCacheP.get(key), 0.56, 0.2, x, y, z, ry);
      const back = ax === 'x' ? [x - Math.sign(Math.sin(ry)) * 0.012, z] : [x, z - 0.012];
      if (ax === 'x') P.box(bronze, 0.016, 0.22, 0.58, back[0], y, back[1]); else P.box(bronze, 0.58, 0.22, 0.016, back[0], y, back[1]);
    }
    // totem informacyjny u stóp schodów
    {
      const tx = 9.5, tz = -12.55, ry = Math.atan2(0 - tx, -2.6 - tz);   // zwrócony ku wejściu
      const t = ctx.canvasTex(512, 1400, (g, w, h) => {
        g.fillStyle = NAVY; g.fillRect(0, 0, w, h);
        g.strokeStyle = 'rgba(214,168,78,.6)'; g.lineWidth = 3; g.strokeRect(22, 22, w - 44, h - 44);
        if (ctx.drawScales) ctx.drawScales(g, w / 2, 150, 110, GOLD);
        g.textAlign = 'center'; g.fillStyle = GOLD; g.font = '600 30px Inter, sans-serif'; g.fillText('INFORMACJA', w / 2, 290);
        g.fillStyle = '#ffffff'; g.font = '500 44px "Playfair Display", Georgia, serif'; g.fillText('Centrum Prawa', w / 2, 352); g.fillText('Nowych Technologii', w / 2, 404);
        g.fillStyle = 'rgba(214,168,78,.45)'; g.fillRect(60, 450, w - 120, 2);
        const rows = [['Biblioteka', 'up', '1.01'], ['Sala rozpraw', 'up', '1.02'], ['Sala konferencyjna', 'left', '0.12'], ['Gabinet kierownika', 'left', '0.01'], ['Pracownia AI', 'right', '0.14'], ['Sala zespołu', 'right', '0.05']];
        g.textAlign = 'left';
        rows.forEach(([name, dir, num], i) => {
          const y = 540 + i * 130;
          g.fillStyle = GOLD; arrow(g, 92, y - 12, 54, dir);
          g.font = '500 40px "Playfair Display", Georgia, serif'; g.fillStyle = '#ffffff'; g.fillText(name, 140, y - 4);
          g.font = '400 24px Inter, sans-serif'; g.fillStyle = '#c3d1e3'; g.fillText(dir === 'up' ? `piętro · ${num}` : `parter · ${num}`, 140, y + 32);
          if (i < rows.length - 1) { g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(60, y + 66, w - 120, 2); }
        });
      });
      const grp = new THREE.Group(); grp.position.set(tx, 0, tz); grp.rotation.y = ry; root.add(grp);
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.72, 2.1, 0.14), bronze); body.position.y = 1.15; body.castShadow = !mobile; grp.add(body);
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.1, 0.36), marble); base.position.y = 0.05; grp.add(base);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 1.7), signMat(t, 1.3)); face.position.set(0, 1.2, 0.072); grp.add(face);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.03, 0.18), gold); cap.position.y = 2.215; grp.add(cap);
      if (ctx.blob) ctx.blob(root, tx, tz, 0.5, 0.02);
    }
    // kierunkowskazy podwieszane (dwustronne) przy przejściu z atrium do sal
    const bladeTex = (text, dir) => ctx.canvasTex(1024, 256, (g, w, h) => {
      g.fillStyle = NAVY; g.fillRect(0, 0, w, h); g.fillStyle = GOLD; g.fillRect(0, h - 10, w, 10);
      const left = dir === 'left'; g.fillStyle = GOLD; arrow(g, left ? 100 : w - 100, h / 2 - 4, 110, dir);
      g.fillStyle = '#ffffff'; g.font = '500 76px "Playfair Display", Georgia, serif'; g.textBaseline = 'middle'; g.textAlign = left ? 'left' : 'right';
      g.fillText(text, left ? 190 : w - 190, h / 2 - 2);
    });
    for (const [x, name, dirF] of [[-7.0, 'Sala konferencyjna', 'left'], [7.0, 'Pracownia AI', 'right']]) {
      const y = 3.3, z = -19.2, dirB = dirF === 'left' ? 'right' : 'left';
      panel(signMat(bladeTex(name, dirF)), 1.3, 0.325, x, y, z + 0.022, 0);
      panel(signMat(bladeTex(name, dirB)), 1.3, 0.325, x, y, z - 0.022, PI);
      P.box(bronze, 1.34, 0.36, 0.04, x, y, z);
      for (const dx of [-0.5, 0.5]) P.cyl(bronze, 0.008, 0.008, C1 - y - 0.18, x + dx, (C1 + y + 0.18) / 2, z, 6);
    }
    // znaki wyjść ewakuacyjnych (podświetlane)
    const exitTex = ctx.canvasTex(512, 256, (g, w, h) => {
      g.fillStyle = '#0a8f45'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; g.strokeStyle = '#ffffff';
      g.lineWidth = 10; g.strokeRect(300, 40, 150, 176); g.fillStyle = '#0a8f45'; g.fillRect(292, 120, 20, 96); g.fillStyle = '#ffffff';
      g.beginPath(); g.arc(205, 66, 20, 0, 7); g.fill();   // biegnąca postać
      g.lineCap = 'round'; g.lineWidth = 22;
      g.beginPath(); g.moveTo(195, 100); g.lineTo(170, 160); g.stroke();
      g.beginPath(); g.moveTo(170, 160); g.lineTo(215, 185); g.lineTo(200, 228); g.stroke();
      g.beginPath(); g.moveTo(170, 160); g.lineTo(128, 196); g.lineTo(92, 192); g.stroke();
      g.beginPath(); g.moveTo(195, 104); g.lineTo(240, 128); g.lineTo(262, 108); g.stroke();
      g.beginPath(); g.moveTo(190, 112); g.lineTo(150, 118); g.lineTo(132, 146); g.stroke();
      arrow(g, 70, 90, 70, 'right');
    });
    const exitMat = new THREE.MeshBasicMaterial({ map: exitTex, color: new THREE.Color(1.25, 1.25, 1.25) });
    for (const [x, y, z, ry] of [[0, 5.95, -0.03, PI], [-31.97, 2.9, -17.5, PI / 2], [31.97, 2.9, -17.5, -PI / 2], [0, 6.35, -41.78, 0], [-11.0, FL + 3.0, -0.03, PI], [11.0, FL + 3.0, -0.03, PI]]) {
      panel(exitMat, 0.5, 0.25, x, y, z, ry);
      const dx = Math.sin(ry) * -0.02, dz = Math.cos(ry) * -0.02;
      P.box(M.trim, Math.abs(Math.cos(ry)) * 0.52 + 0.03, 0.27, Math.abs(Math.sin(ry)) * 0.52 + 0.03, x + dx, y, z + dz);
    }
    bake(P, { cast: false });
  });
}
