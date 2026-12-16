// moduł facade — klasycystyczna fasada gmachu przy Krakowskim Przedmieściu, noc.
// Buduje od nowa cały detal kamieniarski (cokół, boniowany parter, gzymsy z kostkowaniem, belkowanie,
// joński portyk loggii, naczółki okien, attykę z balustradą, dach czterospadowy z kominami, tympanon z reliefem,
// portal z płycinowymi drzwiami) oraz okna z „pokojami w głębi” (interior mapping w shaderze).
// Stare, uproszczone bryły z world.js (wspólna siatka M.trim, okna M.lit/M.dim/M.glassDark/M.mullion, dach M.roof,
// tympanon) są ukrywane dopiero wtedy, gdy nowa wersja zbuduje się bez błędu.

export function build(ctx) {
  try { buildFacade(ctx); } catch (e) { console.warn('facade:', e); }
}

function buildFacade(ctx) {
  const { THREE, M, outside, mobile, worldUV, mergeGeometries, pbrTex } = ctx;
  const PI = Math.PI;
  const FD = 22, RZ = 1.6, XW = 28;
  const rand = ctx.rng(1907);
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const V2 = (x, y) => new THREE.Vector2(x, y);

  /* ------------------------------------------------------------------ materiały */
  const mk = (o, tile) => { const m = new THREE.MeshStandardMaterial(o); if (tile) m.userData.worldUV = tile; return m; };
  const PL = mk({ color: 0xf5e6cc, roughness: 0.95 }, 2.4);         // tynk ścian (kremowy)
  const TR = mk({ color: 0xf7f1e6, roughness: 0.9 }, 1.7);          // detal: gzymsy, kolumny, opaski (jasny stiuk/wapień)
  const RS = mk({ color: 0xeee2cc, roughness: 0.95 }, 1.5);         // boniowanie parteru i narożniki (piaskowiec)
  const GR = mk({ color: 0xbdb8ae, roughness: 0.8 }, 1.4);          // granit: cokół, schody
  const SA = mk({ color: 0xe4ddd0, roughness: 0.45 });              // malowana stolarka okienna
  const WD = mk({ color: 0x5e3f2a, roughness: 0.55 });              // dębowe drzwi
  const TC = mk({ color: 0x8c4f36, roughness: 0.85 });              // ceramiczne nasady kominowe
  const DG = new THREE.MeshStandardMaterial({ color: 0x0c0a08, emissive: 0xffc985, emissiveIntensity: 1.0, roughness: 0.08, metalness: 0.2 });
  const tex = (m, slug, o) => { try { const p = pbrTex(m, slug, o); if (p && p.catch) p.catch(() => {}); return p; } catch (e) { return null; } };
  tex(PL, 'painted_plaster_wall', { color: 0xf8ead2, rough: 1, normal: 1.1 });
  tex(TR, 'white_stucco', { color: 0xf8f2e7, rough: 0.95, normal: 0.55 });
  tex(RS, 'stadium_limestone_gravel_floor', { color: 0xf2eadc, rough: 1, normal: 0.8 });
  tex(GR, 'granite_tile_03', { color: 0xc4beb4, rough: 0.85, normal: 1 });
  const wp = tex(WD, 'smoked_walnut_veneer', { color: 0x6a4630, rough: 0.6, normal: 0.6 });
  if (wp && wp.then) wp.then(() => { for (const t of [WD.map, WD.normalMap, WD.roughnessMap]) if (t) { t.center.set(0.5, 0.5); t.rotation = PI / 2; } }).catch(() => {});

  // patyna: brud przy ziemi, zacieki, niejednorodność tynku (pozycja w świecie, bez dodatkowych tekstur)
  const NOISE = `
    float fhA(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float fvn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(fhA(i), fhA(i + vec2(1.0, 0.0)), f.x), mix(fhA(i + vec2(0.0, 1.0)), fhA(i + vec2(1.0, 1.0)), f.x), f.y); }`;
  const age = (mat, key, ground, streak, vary) => {
    mat.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vAgeP;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvAgeP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vAgeP;\n' + NOISE)
        .replace('#include <map_fragment>', `#include <map_fragment>
        {
          vec3 P = vAgeP; float hor = P.x + P.z;
          float n1 = fvn(vec2(hor * 0.32, P.y * 0.32)), n2 = fvn(vec2(hor * 1.6, P.y * 1.6));
          float g = 1.0 - ${ground.toFixed(3)} * (1.0 - smoothstep(0.0, 1.7, P.y));
          float st = fvn(vec2(hor * 2.2, P.y * 0.1)) * fvn(vec2(hor * 0.7 + 3.1, P.y * 0.05));
          float s = 1.0 - ${streak.toFixed(3)} * smoothstep(0.25, 0.7, st);
          diffuseColor.rgb *= g * s * (1.0 - ${vary.toFixed(3)} + ${(2 * vary).toFixed(3)} * (0.6 * n1 + 0.4 * n2));
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.9, 0.93, 0.86), (1.0 - smoothstep(0.0, 1.0, P.y)) * 0.6);
        }`);
    };
    mat.customProgramCacheKey = () => 'cpnt-age-' + key;
  };
  age(PL, 'pl', 0.22, 0.12, 0.07);
  age(RS, 'rs', 0.25, 0.08, 0.06);
  age(TR, 'tr', 0.15, 0.06, 0.04);

  /* ------------------------------------------------------------------ narzędzia geometrii */
  class Bag {
    constructor() { this.m = new Map(); }
    add(mat, g, keepUV = false) { g.userData.keepUV = keepUV; if (!this.m.has(mat)) this.m.set(mat, []); this.m.get(mat).push(g); return g; }
    build(group, { cast = true, receive = true } = {}) {
      const out = [];
      for (const [mat, list] of this.m) {
        const gs = [];
        for (const g of list) {
          try {
            for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
            if (!g.attributes.normal) g.computeVertexNormals();
            if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
            if (mat.userData.worldUV && !g.userData.keepUV) worldUV(g, mat.userData.worldUV);
            if (!g.index) { const n = g.attributes.position.count, ix = new Uint32Array(n); for (let i = 0; i < n; i++) ix[i] = i; g.setIndex(new THREE.BufferAttribute(ix, 1)); }
            g.morphAttributes = {}; g.clearGroups();
            gs.push(g);
          } catch (e) { console.warn('facade geo:', e); }
        }
        if (!gs.length) continue;
        const merged = mergeGeometries(gs, false);
        if (!merged) { console.warn('facade: nie udało się połączyć geometrii'); continue; }
        merged.computeBoundingSphere();
        const mesh = new THREE.Mesh(merged, mat);
        mesh.castShadow = cast; mesh.receiveShadow = receive; group.add(mesh); out.push(mesh);
      }
      this.m.clear();
      return out;
    }
  }
  const B = new Bag();
  const box = (mat, w, h, d, x, y, z, ry = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); g.translate(x, y, z); return B.add(mat, g); };
  const luv = (g, su, sv) => { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * su, a.getY(i) * sv); return g; };
  const lathe = (pts, seg) => new THREE.LatheGeometry(pts.map(([r, y]) => V2(Math.max(r, 0.0005), y)), seg);

  // układy lokalne ścian: u — w prawo wzdłuż ściany, v — wysokość, d — na zewnątrz od lica
  const FR = {
    front: { ox: 0, oz: 0, ry: 0 }, ris: { ox: 0, oz: RZ, ry: 0 },
    left: { ox: -XW, oz: 0, ry: -PI / 2 }, right: { ox: XW, oz: 0, ry: PI / 2 },
  };
  const W3 = (f, u, v, d) => { const c = Math.cos(f.ry), s = Math.sin(f.ry); return [f.ox + u * c + d * s, v, f.oz - u * s + d * c]; };
  const put = (g, f, u, v, d) => { if (f.ry) g.rotateY(f.ry); const p = W3(f, u, v, d); g.translate(p[0], p[1], p[2]); return g; };
  const fbox = (mat, f, w, h, dp, u, v, d, rz = 0) => { const g = new THREE.BoxGeometry(w, h, dp); if (rz) g.rotateZ(rz); return B.add(mat, put(g, f, u, v, d)); };

  // profil przeciągnięty wzdłuż łamanej (gzymsy) z ucięciem pod kątem w narożnikach.
  // profile: [a, b] — a: na zewnątrz (U = kierunek × V), b: wzdłuż V; kolejność: dół → zewnątrz → góra → do środka
  function sweep(profile, path, { closed = false, up = V3(0, 1, 0), ups = null, startN = null, endN = null, caps = true } = {}) {
    const n = path.length, segs = closed ? n : n - 1;
    const D = [], U = [], VV = [];
    for (let i = 0; i < segs; i++) {
      const d = path[(i + 1) % n].clone().sub(path[i]).normalize();
      const v = (ups ? ups[i] : up).clone().normalize();
      D.push(d); VV.push(v); U.push(new THREE.Vector3().crossVectors(d, v).normalize());
    }
    const PN = path.map((_, i) => {
      if (!closed && i === 0) return (startN || D[0]).clone().normalize();
      if (!closed && i === n - 1) return (endN || D[segs - 1]).clone().normalize();
      return D[(i - 1 + segs) % segs].clone().add(D[i % segs]).normalize();
    });
    const tmp = new THREE.Vector3(), off = new THREE.Vector3();
    const pt = (s, j, end) => {
      const vi = end ? (s + 1) % n : s, P0 = path[s];
      off.copy(U[s]).multiplyScalar(profile[j][0]).addScaledVector(VV[s], profile[j][1]);
      tmp.copy(path[vi]).sub(P0).sub(off);
      const t = PN[vi].dot(tmp) / PN[vi].dot(D[s]);
      return P0.clone().add(off).addScaledVector(D[s], t);
    };
    const pos = [];
    const tri = (a, b, c) => pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    let capTris = null;
    for (let s = 0; s < segs; s++) {
      const A = profile.map((_, j) => pt(s, j, false)), Bq = profile.map((_, j) => pt(s, j, true));
      for (let j = 0; j < profile.length - 1; j++) { tri(A[j], Bq[j], Bq[j + 1]); tri(A[j], Bq[j + 1], A[j + 1]); }
      if (!closed && caps && (s === 0 || s === segs - 1)) {
        if (!capTris) {
          const c2 = profile.map(p => V2(p[0], p[1]));
          capTris = THREE.ShapeUtils.triangulateShape(c2.slice(), []).map(([i0, i1, i2]) => {
            const ar = (c2[i1].x - c2[i0].x) * (c2[i2].y - c2[i0].y) - (c2[i2].x - c2[i0].x) * (c2[i1].y - c2[i0].y);
            return ar > 0 ? [i0, i1, i2] : [i0, i2, i1];
          });
        }
        for (const [i0, i1, i2] of capTris) {
          if (s === 0) tri(A[i0], A[i1], A[i2]);
          if (s === segs - 1) tri(Bq[i0], Bq[i2], Bq[i1]);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return g;
  }
  // czworoboki (dach) — kolejność wierzchołków po obwodzie, `want` = przybliżony kierunek na zewnątrz
  function quads(list) {
    const pos = [], e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
    for (const [[a, b, c, d], want] of list) {
      const flip = e1.subVectors(b, a).cross(e2.subVectors(c, a)).dot(want) < 0;
      for (const p of (flip ? [a, c, b, a, d, c] : [a, b, c, a, c, d])) pos.push(p.x, p.y, p.z);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
  }

  /* ------------------------------------------------------------------ odszukanie starych brył z world.js */
  const old = { trim: null, roof: null, wins: [], mull: [], ped: null, tym: null, body: [] };
  try {
    const bb = new THREE.Box3(), sz = new THREE.Vector3();
    for (const o of outside.children.slice()) {
      if (!o.isMesh || !o.geometry) continue;
      bb.setFromObject(o); bb.getSize(sz);
      if (!(bb.min.x > -31 && bb.max.x < 31 && bb.min.z > -25 && bb.max.z < 4.5)) continue;
      const t = o.geometry.type;
      if (o.material === M.trim && t === 'ExtrudeGeometry' && bb.min.y > 15) old.ped = o;
      else if (o.material === M.trim && sz.x > 50 && sz.y > 14) old.trim = o;
      else if (o.material === M.facade && t === 'ShapeGeometry') old.tym = o;
      else if (o.material === M.facade) old.body.push(o);
      else if (o.material === M.roof && sz.x > 40) old.roof = o;
      else if (o.material === M.mullion) old.mull.push(o);
      else if ((o.material === M.lit || o.material === M.dim || o.material === M.glassDark) && sz.x > 10) old.wins.push(o);
    }
  } catch (e) { console.warn('facade: wyszukiwanie starych brył', e); }

  const ok = {};
  const phase = (name, fn) => { try { fn(); ok[name] = true; } catch (e) { console.warn('facade/' + name, e); } };

  /* ------------------------------------------------------------------ cokół i boniowany parter */
  const Y = { pl: 0.65, beltB: 5.72, beltT: 6.2, arch: 14.35, top: 15.66 };
  const gfPath = [V3(1.95, 0, RZ), V3(9, 0, RZ), V3(9, 0, 0), V3(XW, 0, 0), V3(XW, 0, -FD), V3(-XW, 0, -FD), V3(-XW, 0, 0), V3(-9, 0, 0), V3(-9, 0, RZ), V3(-1.95, 0, RZ)];
  phase('base', () => {
    B.add(GR, sweep([[-0.25, 0], [0.2, 0], [0.2, 0.5], [0.15, 0.56], [0.06, 0.62], [0.0, 0.65], [-0.25, 0.65]], gfPath));
    const nC = 7, ch = (Y.beltB - Y.pl) / nC;
    for (let k = 0; k < nC; k++) {
      const y0 = Y.pl + k * ch, y1 = y0 + ch;
      B.add(RS, sweep([[-0.03, y0], [0.035, y0], [0.07, y0 + 0.04], [0.07, y1 - 0.04], [0.035, y1], [-0.03, y1]], gfPath));
    }
  });

  /* ------------------------------------------------------------------ gzyms kordonowy z balkonem loggii */
  phase('belt', () => {
    const path = [V3(-XW, 0, -FD), V3(-XW, 0, 0), V3(-9.2, 0, 0), V3(-9.2, 0, 2.85), V3(9.2, 0, 2.85), V3(9.2, 0, 0), V3(XW, 0, 0), V3(XW, 0, -FD)];
    B.add(TR, sweep([[-0.3, 5.72], [0.04, 5.72], [0.04, 5.78], [0.08, 5.8], [0.12, 5.84], [0.15, 5.9], [0.16, 5.92], [0.16, 6.08], [0.2, 6.1], [0.22, 6.13], [0.24, 6.17], [0.25, 6.2], [-0.3, 6.2]], path, { closed: true }));
    box(TR, 18.4, 0.48, 0.95, 0, 5.96, 2.075);                       // spód balkonu
    // wsporniki pod balkonem
    const sh = new THREE.Shape([V2(0, 0), V2(0.16, 0), V2(0.3, 0.22), V2(0.5, 0.5), V2(0.95, 0.68), V2(0.95, 0.77), V2(0, 0.77)]);
    for (const x of [-7.6, -4.75, 4.75, 7.6]) {
      const g = new THREE.ExtrudeGeometry(sh, { depth: 0.4, bevelEnabled: false, curveSegments: 1 });
      g.rotateY(-PI / 2); g.translate(x + 0.2, 4.95, RZ); B.add(TR, g);
    }
  });

  /* ------------------------------------------------------------------ narożniki (boniowane) */
  phase('quoins', () => {
    for (const sx of [-1, 1]) for (const back of [false, true]) {
      const zc = back ? -FD : 0, sz = back ? -1 : 1;
      let k = 0;
      for (let y = 6.27; y + 0.5 <= 14.3; y += 0.56, k++) {
        const lf = k % 2 ? 0.62 : 1.0, ls = k % 2 ? 1.0 : 0.62, cy = y + 0.25;
        box(RS, lf + 0.06, 0.5, 0.06, sx * (XW - lf / 2 + 0.03), cy, zc + sz * 0.03);
        box(RS, 0.06, 0.5, ls, sx * (XW + 0.03), cy, zc - sz * ls / 2);
      }
    }
  });

  /* ------------------------------------------------------------------ belkowanie i gzyms wieńczący */
  const TAN = 2.9 / 9.3, COS = Math.cos(Math.atan(TAN));
  phase('entab', () => {
    const path = [V3(-XW, 0, -FD), V3(-XW, 0, 0), V3(-9.3, 0, 0), V3(-9.3, 0, 2.8), V3(9.3, 0, 2.8), V3(9.3, 0, 0), V3(XW, 0, 0), V3(XW, 0, -FD)];
    const prof = [[-0.4, 14.35], [0.0, 14.35], [0.0, 14.5], [0.03, 14.51], [0.03, 14.63], [0.06, 14.64], [0.06, 14.74], [0.1, 14.76], [0.1, 14.79],
      [0.04, 14.8], [0.04, 14.99], [0.07, 15.0], [0.1, 15.02], [0.12, 15.05], [0.12, 15.19], [0.6, 15.21], [0.6, 15.24], [0.64, 15.24], [0.64, 15.44],
      [0.7, 15.46], [0.7, 15.49], [0.74, 15.51], [0.78, 15.54], [0.82, 15.58], [0.86, 15.62], [0.86, 15.66], [-0.6, 15.66]];
    B.add(TR, sweep(prof, path, { closed: true }));
    box(TR, 18.6, 1.31, 0.8, 0, 15.005, 2.0);                         // belka nad loggią (od ściany ryzalitu)
    // kostkowanie (ząbki) pod koroną gzymsu
    const dent = (x0, z0, x1, z1, nx, nz) => {
      const L = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(-(z1 - z0), x1 - x0), m = 0.4, n = Math.floor((L - 2 * m) / 0.2);
      // ciągły pas zamiast setek drobnych klocków: z dystansu wygląda tak samo, a nie migocze (aliasing)
      if (n > 0) { const ta = m / L, tb = (m + n * 0.2) / L, cx = x0 + (x1 - x0) * (ta + tb) / 2, cz = z0 + (z1 - z0) * (ta + tb) / 2; box(TR, (tb - ta) * L + 0.1, 0.14, 0.13, cx + nx * 0.185, 15.12, cz + nz * 0.185, ry); }
    };
    dent(-XW, 0, -9.3, 0, 0, 1); dent(9.3, 0, XW, 0, 0, 1); dent(-9.3, 2.8, 9.3, 2.8, 0, 1);
    dent(-9.3, 0, -9.3, 2.8, -1, 0); dent(9.3, 2.8, 9.3, 0, 1, 0);
    if (!mobile) { dent(-XW, -FD, -XW, 0, -1, 0); dent(XW, 0, XW, -FD, 1, 0); }
  });

  /* ------------------------------------------------------------------ portyk: kolumny jońskie, pilastry, balustrada loggii */
  const COLS = [-7.5, -4.5, -1.5, 1.5, 4.5, 7.5], CZ = 2.35;
  const BAL = lathe([[0.001, 0], [0.08, 0], [0.08, 0.05], [0.06, 0.07], [0.1, 0.2], [0.09, 0.3], [0.05, 0.44], [0.05, 0.5], [0.078, 0.54], [0.078, 0.63], [0.001, 0.63]], 6);
  luv(BAL, 0.35, 0.4);
  const baluster = (x, y, z) => B.add(TR, BAL.clone().translate(x, y, z), true);
  phase('portico', () => {
    const fl = mobile ? 16 : 20, sub = mobile ? 4 : 5;
    const shaft = (r0, r1, h) => {
      const segs = fl * sub, ts = [0, 0.012, 0.035];
      for (let k = 1; k <= 7; k++) ts.push(0.035 + 0.93 * k / 8);
      ts.push(0.965, 0.988, 1);
      const pos = [], uv = [], idx = [], ff = 1 / sub;
      for (const t of ts) {
        const y = t * h, R = t < 0.33 ? r0 : r0 - (r0 - r1) * Math.pow((t - 0.33) / 0.67, 1.15);
        const fd = Math.sqrt(Math.min(1, t / 0.035) * Math.min(1, (1 - t) / 0.035));
        for (let i = 0; i <= segs; i++) {
          const a = (i / segs) * PI * 2, q = (i % sub) / sub, x = (q - ff) / (1 - ff);
          const dep = q < ff + 1e-6 ? 0 : Math.sqrt(Math.max(0, 1 - (2 * x - 1) ** 2));
          const r = R - 0.04 * dep * fd;
          pos.push(Math.sin(a) * r, y, Math.cos(a) * r); uv.push((i / segs) * (2 * PI * r0) / 1.7, y / 1.7);
        }
      }
      const row = segs + 1;
      for (let j = 0; j < ts.length - 1; j++) for (let i = 0; i < segs; i++) { const a = j * row + i, b = a + 1, c = a + row, d = c + 1; idx.push(a, b, d, a, d, c); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx); g.computeVertexNormals(); return g;
    };
    const SH = shaft(0.45, 0.39, 13.93 - 6.62);
    const BASE = luv(lathe([[0.001, 0], [0.52, 0], [0.535, 0.02], [0.545, 0.05], [0.535, 0.08], [0.5, 0.1], [0.47, 0.11], [0.46, 0.12], [0.44, 0.15], [0.45, 0.18],
      [0.47, 0.19], [0.49, 0.21], [0.495, 0.23], [0.485, 0.25], [0.46, 0.265], [0.45, 0.28], [0.001, 0.28]], 24), 1.8, 0.2);
    const ECH = luv(lathe([[0.001, 0], [0.4, 0], [0.43, 0.03], [0.46, 0.07], [0.48, 0.12], [0.48, 0.15], [0.001, 0.15]], 24), 1.8, 0.1);
    const BOL = luv(lathe([[0.001, -0.46], [0.15, -0.46], [0.17, -0.44], [0.17, -0.36], [0.13, -0.12], [0.12, 0], [0.13, 0.12], [0.17, 0.36], [0.17, 0.44], [0.15, 0.46], [0.001, 0.46]], 16), 0.6, 0.5);
    BOL.rotateX(PI / 2);
    const AST = luv(new THREE.TorusGeometry(0.405, 0.03, 6, 24).rotateX(PI / 2), 1.5, 0.1);
    const spiral = (cx, cy, z, dir) => {
      const pts = [], N = 36;
      for (let i = 0; i <= N; i++) { const t = i / N, a = PI / 2 + dir * t * 2.3 * 2 * PI, r = 0.155 - 0.12 * t; pts.push(V3(cx + Math.cos(a) * r, cy + Math.sin(a) * r, z)); }
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.02, 4, false);
    };
    for (const x of COLS) {
      box(TR, 1.06, 0.14, 1.06, x, 6.27, CZ);                                  // plinta
      B.add(TR, BASE.clone().translate(x, 6.34, CZ), true);                   // baza attycka
      B.add(TR, SH.clone().translate(x, 6.62, CZ), true);                     // trzon żłobkowany z entazą
      B.add(TR, AST.clone().translate(x, 13.93, CZ), true);                   // astragal
      B.add(TR, ECH.clone().translate(x, 13.96, CZ), true);                   // echinus
      box(TR, 0.86, 0.14, 0.94, x, 14.18, CZ);                                // kanał wolut
      for (const s of [-1, 1]) {
        B.add(TR, BOL.clone().translate(x + s * 0.43, 14.08, CZ), true);      // poduszki wolut
        if (!mobile) for (const zf of [1, -1]) {
          B.add(TR, spiral(x + s * 0.43, 14.08, CZ + zf * 0.475, -s));
          B.add(TR, new THREE.SphereGeometry(0.035, 8, 6).translate(x + s * 0.43, 14.08, CZ + zf * 0.47));
        }
      }
      box(TR, 1.0, 0.1, 1.0, x, 14.3, CZ);                                    // abakus
    }
    // pilastry (anty) na narożach ryzalitu
    for (const s of [-1, 1]) {
      const u = s * 8.5;
      fbox(TR, FR.ris, 0.94, 0.3, 0.2, u, 6.35, 0.1);
      fbox(TR, FR.ris, 0.78, 13.95 - 6.5, 0.12, u, (6.5 + 13.95) / 2, 0.06);
      for (const k of [-0.24, -0.12, 0, 0.12, 0.24]) fbox(TR, FR.ris, 0.05, 13.95 - 6.75, 0.02, u + k, (6.75 + 13.7) / 2, 0.13);   // żłobki-listwy
      fbox(TR, FR.ris, 0.88, 0.3, 0.17, u, 14.1, 0.085);
      fbox(TR, FR.ris, 0.98, 0.1, 0.22, u, 14.3, 0.11);
    }
    // balustrada loggii między kolumnami
    for (let k = 0; k < COLS.length - 1; k++) {
      const xa = COLS[k] + 0.56, xb = COLS[k + 1] - 0.56, L = xb - xa, cx = (xa + xb) / 2;
      box(TR, L, 0.12, 0.3, cx, 6.26, CZ);
      box(TR, L, 0.1, 0.32, cx, 7.0, CZ); box(TR, L + 0.04, 0.05, 0.36, cx, 7.075, CZ);
      const n = Math.max(2, Math.round(L / 0.26));
      for (let i = 0; i < n; i++) baluster(xa + (i + 0.5) * L / n, 6.32, CZ);
    }
  });

  /* ------------------------------------------------------------------ okna */
  const GL = { pos: [], nor: [], uvw: [], win: [] };
  const addGlass = (f, u, v, w, h, d, seed, mode) => {
    const c = Math.cos(f.ry), s = Math.sin(f.ry), nx = s, nz = c;
    const P = (uu, vv) => W3(f, uu, vv, d);
    const q = [[P(u - w / 2, v - h / 2), 0, 0], [P(u + w / 2, v - h / 2), 1, 0], [P(u + w / 2, v + h / 2), 1, 1], [P(u - w / 2, v + h / 2), 0, 1]];
    for (const k of [0, 1, 2, 0, 2, 3]) {
      const [p, a, b] = q[k];
      GL.pos.push(p[0], p[1], p[2]); GL.nor.push(nx, 0, nz); GL.uvw.push(a, b); GL.win.push(w, h, seed, mode);
    }
  };
  const windowAt = (f, u, v, w, h, style) => {
    const base = style === 'gf' ? 0.07 : 0.0, gz = base + 0.014;
    const r = rand(), lp = style === 'fr' ? 0.8 : style === 'gf' ? 0.5 : 0.42;
    const mode = r < lp ? 2 : r < lp + 0.17 ? 1 : 0;
    addGlass(f, u, v, w, h, gz, Math.floor(rand() * 997) + 1, mode);
    // stolarka: ościeżnica, słupek, ślemię z naświetlem, szczebliny
    const sf = 0.075, sd = 0.06, sc = gz + sd / 2;
    fbox(SA, f, sf, h, sd, u - w / 2 + sf / 2, v, sc); fbox(SA, f, sf, h, sd, u + w / 2 - sf / 2, v, sc);
    fbox(SA, f, w - 2 * sf, sf, sd, u, v - h / 2 + sf / 2, sc); fbox(SA, f, w - 2 * sf, sf, sd, u, v + h / 2 - sf / 2, sc);
    const fan = h >= 2.0 ? h * (style === 'fr' ? 0.2 : 0.27) : 0, vt = v + h / 2 - fan;
    if (fan) fbox(SA, f, w - 2 * sf, 0.075, sd, u, vt, sc);
    const yb = v - h / 2 + sf, yt = fan ? vt - 0.0375 : v + h / 2 - sf, H = yt - yb;
    fbox(SA, f, 0.07, H, sd, u, (yt + yb) / 2, sc);
    const nb = H > 2.8 ? 4 : H > 2.0 ? 3 : H > 1.1 ? 2 : 1;
    for (let k = 1; k < nb; k++) fbox(SA, f, w - 2 * sf, 0.03, 0.035, u, yb + H * k / nb, gz + 0.0175);
    if (fan) fbox(SA, f, 0.035, fan - 0.0375 - sf, 0.035, u, (vt + 0.0375 + v + h / 2 - sf) / 2, gz + 0.0175);
    if (style === 'fr') fbox(SA, f, w - 2 * sf, 0.45, sd + 0.01, u, yb + 0.225, gz + (sd + 0.01) / 2);   // płycina dolna drzwi balkonowych
    // opaska (architraw) z ościeżem
    const aw = style === 'gf' ? 0.16 : 0.19, ad = 0.13, ab = base + ad / 2, lw = 0.05, ld = ad + 0.03;
    fbox(TR, f, aw, h, ad, u - w / 2 - aw / 2, v, ab); fbox(TR, f, aw, h, ad, u + w / 2 + aw / 2, v, ab);
    fbox(TR, f, w + 2 * aw, aw, ad, u, v + h / 2 + aw / 2, ab);
    if (style !== 'gf') {
      fbox(TR, f, lw, h + aw, ld, u - w / 2 - aw - lw / 2, v + aw / 2, base + ld / 2);
      fbox(TR, f, lw, h + aw, ld, u + w / 2 + aw + lw / 2, v + aw / 2, base + ld / 2);
      fbox(TR, f, w + 2 * aw + 2 * lw, lw, ld, u, v + h / 2 + aw + lw / 2, base + ld / 2);
    }
    if (style === 'pn' || style === 'top') for (const s of [-1, 1])   // uszaki
      fbox(TR, f, 0.12, 0.2, ld, u + s * (w / 2 + aw + lw + 0.06), v + h / 2 + aw + lw - 0.1, base + ld / 2);
    // parapet z konsolkami
    if (style !== 'fr') {
      const sw = w + 2 * aw + (style === 'gf' ? 0.16 : 0.3), sdp = ad + 0.14;
      fbox(TR, f, sw, 0.11, sdp, u, v - h / 2 - 0.055, base + sdp / 2);
      if (style !== 'gf') for (const s of [-1, 1]) fbox(TR, f, 0.13, 0.22, sdp - 0.06, u + s * (w / 2 + aw / 2), v - h / 2 - 0.22, base + (sdp - 0.06) / 2);
    } else fbox(TR, f, w + 2 * aw, 0.06, 0.3, u, v - h / 2 - 0.03, 0.15);
    // zwornik parteru
    if (style === 'gf') {
      const ks = new THREE.Shape([V2(-0.14, 0), V2(0.14, 0), V2(0.19, 0.5), V2(-0.19, 0.5)]);
      B.add(TR, put(new THREE.ExtrudeGeometry(ks, { depth: ad + 0.06, bevelEnabled: false }), f, u, v + h / 2 - 0.03, base));
    }
    // nadokienniki: fryz + gzyms (+ trójkątny naczółek na piano nobile)
    if (style === 'pn' || style === 'fr') {
      const y0 = v + h / 2 + aw + lw, hw = w + 2 * aw + 2 * lw;
      fbox(TR, f, hw, 0.24, 0.07, u, y0 + 0.12, base + 0.035);
      fbox(TR, f, hw + 0.16, 0.08, ad + 0.12, u, y0 + 0.28, base + (ad + 0.12) / 2);
      fbox(TR, f, hw + 0.3, 0.1, ad + 0.2, u, y0 + 0.37, base + (ad + 0.2) / 2);
      if (style === 'pn') {
        const y1 = y0 + 0.42, pw = hw + 0.3, ph = 0.4, ang = Math.atan2(ph, pw / 2), L = Math.hypot(pw / 2, ph);
        const tsh = new THREE.Shape([V2(-pw / 2 + 0.12, 0), V2(pw / 2 - 0.12, 0), V2(0, ph - 0.05)]);
        B.add(TR, put(new THREE.ExtrudeGeometry(tsh, { depth: 0.08, bevelEnabled: false }), f, u, y1, base));
        for (const s of [-1, 1]) fbox(TR, f, L + 0.06, 0.1, ad + 0.2, u + s * pw / 4, y1 + ph / 2 + 0.03, base + (ad + 0.2) / 2, -s * ang);
      }
    }
    // płycina podokienna (piano nobile)
    if (style === 'pn') {
      const pw2 = w + 0.1, a0 = 6.4, a1 = 6.94, t = 0.05, c = (a0 + a1) / 2;
      fbox(TR, f, pw2, t, 0.04, u, a0 + t / 2, 0.02); fbox(TR, f, pw2, t, 0.04, u, a1 - t / 2, 0.02);
      fbox(TR, f, t, a1 - a0 - 2 * t, 0.04, u - pw2 / 2 + t / 2, c, 0.02); fbox(TR, f, t, a1 - a0 - 2 * t, 0.04, u + pw2 / 2 - t / 2, c, 0.02);
    }
  };
  phase('windows', () => {
    for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) {
      const x = sx * (11.2 + i * 2.85);
      windowAt(FR.front, x, 3.3, 1.4, 2.5, 'gf'); windowAt(FR.front, x, 8.85, 1.5, 3.0, 'pn'); windowAt(FR.front, x, 12.75, 1.4, 2.0, 'top');
    }
    for (const x of [-6, -3.5, 3.5, 6]) windowAt(FR.ris, x, 3.3, Math.abs(x) < 4 ? 1.05 : 1.3, 2.5, 'gf');
    for (const x of [-6, -3, 0, 3, 6]) { windowAt(FR.ris, x, 8.3, 1.5, 4.1, 'fr'); windowAt(FR.ris, x, 12.75, 1.4, 2.0, 'top'); }
    for (const [f, sg] of [[FR.left, 1], [FR.right, -1]]) for (let i = 0; i < 6; i++) {
      const u = sg * (-2.9 - i * 3.25);
      windowAt(f, u, 3.3, 1.4, 2.5, 'gf'); windowAt(f, u, 8.85, 1.5, 3.0, 'pn'); windowAt(f, u, 12.75, 1.4, 2.0, 'top');
    }
  });

  // szkło z „pokojem w głębi”: promień z kamery trafia w ściany/sufit/podłogę wirtualnego pokoju za szybą
  const ROOM = `
  varying vec4 vWin; varying vec3 vWP; varying vec3 vWN; varying vec2 vWUv;
  uniform float uRoomGain;
  float rh(float n) { return fract(sin(n * 78.233 + 1.7) * 43758.5453); }
  vec3 roomCol() {
    float W = vWin.x; float Hh = vWin.y; float sd = floor(vWin.z + 0.5); float mode = floor(vWin.w + 0.5);
    float mpp = max(length(fwidth(vWUv * vec2(W, Hh))), 1e-4);          // metry na piksel — wygaszanie drobnego detalu (bez migotania)
    float det = 1.0 - smoothstep(0.012, 0.035, mpp), det2 = 1.0 - smoothstep(0.03, 0.09, mpp);
    vec3 n = normalize(vWN);
    vec3 r = normalize(cross(vec3(0.0, 1.0, 0.0), n));
    vec3 vd = normalize(vWP - cameraPosition);
    vec3 d = vec3(dot(vd, r), vd.y, dot(vd, n));
    d.z = min(d.z, -0.03);
    if (abs(d.x) < 1e-4) d.x = 1e-4;
    if (abs(d.y) < 1e-4) d.y = 1e-4;
    float rw = W * 0.5 + 0.8 + rh(sd + 1.0) * 1.8;
    float yb = Hh * 0.5 + 0.9;
    float yt = Hh * 0.5 + 0.45 + rh(sd + 2.0) * 0.6;
    float D = 3.5 + rh(sd + 3.0) * 4.0;
    vec3 o = vec3((vWUv.x - 0.5) * W, (vWUv.y - 0.5) * Hh, 0.0);
    float tx = ((d.x > 0.0 ? rw : -rw) - o.x) / d.x;
    float ty = ((d.y > 0.0 ? yt : -yb) - o.y) / d.y;
    float tz = (-D - o.z) / d.z;
    float t = min(min(tx, ty), tz);
    vec3 p = o + d * t;
    vec3 wallC = mix(vec3(0.80, 0.72, 0.60), vec3(0.66, 0.70, 0.70), step(0.72, rh(sd + 5.0)));
    wallC = mix(wallC, vec3(0.55, 0.40, 0.28), step(0.9, rh(sd + 5.5)));
    vec3 c = wallC; vec3 nr = vec3(0.0, 0.0, 1.0);
    if (t == tz) {
      float k = rh(sd + 6.0);
      if (k < 0.45) {
        float cx = (rh(sd + 7.0) - 0.5) * rw * 0.5; float hw = rw * (0.35 + 0.3 * rh(sd + 7.5));
        if (abs(p.x - cx) < hw && p.y < yt - 0.3) {
          float rowf = (p.y + yb) / 0.38; float row = floor(rowf); float fy = fract(rowf);
          float bk = floor(p.x / 0.055) + row * 17.0;
          vec3 bc = mix(vec3(0.42, 0.14, 0.10), vec3(0.14, 0.20, 0.34), rh(bk));
          bc = mix(bc, vec3(0.62, 0.52, 0.36), step(0.68, rh(bk + 3.0)));
          float hg = 0.6 + 0.32 * rh(bk + 1.0);
          vec3 cd = fy < 0.07 ? vec3(0.30, 0.20, 0.12) : ((fy - 0.07) < hg * 0.93 ? bc : vec3(0.10, 0.07, 0.05));
          c = mix(vec3(0.27, 0.17, 0.12), cd, det);
        }
      } else if (k < 0.75) {
        vec2 pc = vec2((rh(sd + 8.0) - 0.5) * rw * 0.7, 0.25 + rh(sd + 8.5) * 0.4);
        vec2 q = abs(p.xy - pc);
        vec2 hs = vec2(0.45 + 0.3 * rh(sd + 9.0), 0.35 + 0.15 * rh(sd + 9.5));
        if (q.x < hs.x && q.y < hs.y) c = (q.x > hs.x - 0.06 || q.y > hs.y - 0.06) ? vec3(0.50, 0.38, 0.18) : mix(vec3(0.20, 0.26, 0.20), vec3(0.55, 0.40, 0.28), rh(sd + 10.0));
      }
      if (p.y < -yb + 0.1) c *= 0.55;
    } else if (t == ty) {
      if (d.y > 0.0) { c = vec3(0.92, 0.90, 0.86); nr = vec3(0.0, -1.0, 0.0); }
      else {
        nr = vec3(0.0, 1.0, 0.0);
        float pl = floor(p.x * 5.0);
        c = rh(sd + 11.0) < 0.65 ? vec3(0.40, 0.25, 0.14) * (0.9 + det2 * (0.3 * rh(pl + floor(p.z * 1.3 + rh(pl) * 3.0) * 7.0) - 0.15)) : vec3(0.30, 0.10, 0.09);
      }
    } else {
      c = wallC * 0.95; nr = vec3(d.x > 0.0 ? -1.0 : 1.0, 0.0, 0.0);
    }
    float lit = mode > 1.5 ? 1.0 : (mode > 0.5 ? 0.3 : 0.0);
    vec3 warm = mix(vec3(1.0, 0.62, 0.30), vec3(0.85, 0.9, 1.0), step(0.88, rh(sd + 12.0)));
    vec3 lp = vec3((rh(sd + 4.0) - 0.5) * rw * 0.5, yt - 0.55, -D * (0.35 + 0.2 * rh(sd + 4.5)));
    vec3 L = lp - p; float dl = max(length(L), 1e-3);
    float lam = max(dot(nr, L / dl), 0.0);
    float att = 1.0 / (1.0 + 0.3 * dl * dl);
    vec3 col = c * (warm * (lam * att * 2.6 + 0.07) * lit + vec3(0.012, 0.016, 0.028));
    if (lit > 0.0) {
      vec3 oc = o - lp; float b = dot(oc, d); float cc = dot(oc, oc) - 0.045; float h2 = b * b - cc;
      if (h2 > 0.0) { float ts = -b - sqrt(h2); if (ts > 0.0 && ts < t) col = warm * 2.6 * lit; }
    }
    vec2 w2 = vWUv; float cm = rh(sd + 13.0);
    float fold = 0.8 + det2 * 0.2 * sin(w2.x * W * 26.0 + sin(w2.y * 4.0 + sd) * 0.8);
    vec3 fab = mix(vec3(0.92, 0.80, 0.62), vec3(0.62, 0.16, 0.12), step(0.65, rh(sd + 14.0)));
    fab = mix(fab, vec3(0.30, 0.38, 0.30), step(0.86, rh(sd + 14.5)));
    if (cm < 0.6) {
      float cw = 0.14 + 0.14 * rh(sd + 15.0);
      float e = min(w2.x, 1.0 - w2.x);
      float inC = 1.0 - smoothstep(cw - 0.015, cw + 0.015, e);
      col = mix(col, fab * warm * (0.03 + 0.75 * lit) * fold, inC);
      if (rh(sd + 16.0) < 0.5) col = mix(col, vec3(0.95, 0.88, 0.76) * warm * (0.02 + 0.5 * lit), 0.22 * (1.0 - inC));
    } else if (cm < 0.8) {
      float bl = 0.25 + 0.6 * rh(sd + 17.0);
      float sl = mix(0.7, smoothstep(0.3, 0.55, fract(w2.y * Hh / 0.05)), det);
      float inB = step(1.0 - bl, w2.y);
      col = mix(col, vec3(0.88, 0.84, 0.76) * warm * (0.03 + 0.7 * lit) * (0.6 + 0.4 * sl), inB * 0.92);
    }
    return col * uRoomGain;
  }`;
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x07090c, roughness: 0.05, metalness: 0.1, envMapIntensity: 1.5 });
  glassMat.onBeforeCompile = sh => {
    sh.uniforms.uRoomGain = { value: 0.9 };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aWin;\nattribute vec2 aUVw;\nvarying vec4 vWin; varying vec3 vWP; varying vec3 vWN; varying vec2 vWUv;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWin = aWin; vWUv = aUVw; vWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + ROOM)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance = roomCol();');
  };
  glassMat.customProgramCacheKey = () => 'cpnt-room-glass';

  /* ------------------------------------------------------------------ attyka z balustradą */
  phase('balustrade', () => {
    const y0 = Y.top;
    const pedestal = (x, z) => { box(TR, 0.52, 0.12, 0.52, x, y0 + 0.06, z); box(TR, 0.46, 0.94, 0.46, x, y0 + 0.47, z); box(TR, 0.56, 0.07, 0.56, x, y0 + 0.975, z); };
    const run = pts => {
      for (const [x, z] of pts) pedestal(x, z);
      for (let k = 0; k < pts.length - 1; k++) {
        const [xa, za] = pts[k], [xb, zb] = pts[k + 1], dx = xb - xa, dz = zb - za, L = Math.hypot(dx, dz), len = L - 0.46;
        if (len < 0.3) continue;
        const ry = Math.atan2(-dz, dx), cx = (xa + xb) / 2, cz = (za + zb) / 2;
        box(TR, len, 0.14, 0.4, cx, y0 + 0.07, cz, ry);
        box(TR, len, 0.1, 0.36, cx, y0 + 0.82, cz, ry); box(TR, len, 0.05, 0.42, cx, y0 + 0.895, cz, ry);
        const n = Math.max(2, Math.round(len / 0.26));
        for (let i = 0; i < n; i++) { const t = (0.23 + (i + 0.5) * len / n) / L; baluster(xa + dx * t, y0 + 0.14, za + dz * t); }
      }
    };
    const fx = [10.75, 12.625, 15.475, 18.325, 21.175, 24.025, 28.25];
    const sideZ = [0.25, -4.525, -7.775, -11.025, -14.275, -17.525, -22.25];
    for (const s of [-1, 1]) {
      run(fx.map(x => [s * x, 0.25]));
      if (!mobile) run(sideZ.map(z => [s * 28.25, z]));
    }
  });

  /* ------------------------------------------------------------------ dach czterospadowy, kominy, świetlik */
  phase('roof', () => {
    const e = [V3(-27.7, Y.top, -0.3), V3(27.7, Y.top, -0.3), V3(27.7, Y.top, -21.7), V3(-27.7, Y.top, -21.7)];
    const t = [V3(-24.7, 17.4, -3.3), V3(24.7, 17.4, -3.3), V3(24.7, 17.4, -18.7), V3(-24.7, 17.4, -18.7)];
    B.add(M.roof, quads([[[e[0], e[1], t[1], t[0]], V3(0, 1, 1)], [[e[1], e[2], t[2], t[1]], V3(1, 1, 0)], [[e[2], e[3], t[3], t[2]], V3(0, 1, -1)],
      [[e[3], e[0], t[0], t[3]], V3(-1, 1, 0)], [[t[0], t[1], t[2], t[3]], V3(0, 1, 0)]]));
    // rynny na okapie
    for (const s of [-1, 1]) { box(M.mullion, 55.4, 0.08, 0.1, 0, Y.top + 0.04, s < 0 ? -0.25 : -21.75); box(M.mullion, 0.1, 0.08, 21.4, s * 27.65, Y.top + 0.04, -11); }
    for (const [x, z] of [[-18, -5.2], [18, -5.2], [-13, -16.5], [13, -16.5], [-22.5, -12], [22.5, -12]]) {
      box(PL, 0.75, 1.9, 1.15, x, 18.25, z);
      box(TR, 0.85, 0.08, 1.25, x, 18.9, z);
      box(TR, 0.95, 0.12, 1.35, x, 19.26, z);
      for (const k of [-0.3, 0.3]) B.add(TC, new THREE.CylinderGeometry(0.1, 0.12, 0.34, 10).translate(x, 19.49, z + k));
    }
    if (old.mull.length || !old.trim) for (let x = -6; x <= 6; x += 1.5) box(M.mullion, 0.06, 0.74, 9.02, x, 17.75, -9.5);
  });

  /* ------------------------------------------------------------------ tympanon, gzyms naczółka, dach dwuspadowy */
  phase('pediment', () => {
    const ry = x => Y.top + (9.3 - Math.abs(x)) * TAN, yTop = x => ry(x) + 0.64 / COS, sn = TAN * COS;
    const A = V3(-10.0, ry(-10.0), 2.8), Bp = V3(0, ry(0), 2.8), C = V3(10.0, ry(10.0), 2.8);
    const rake = [[-0.5, 0], [0.06, 0], [0.06, 0.06], [0.1, 0.09], [0.13, 0.13], [0.13, 0.16], [0.6, 0.18], [0.6, 0.21], [0.64, 0.21], [0.64, 0.42],
      [0.7, 0.44], [0.7, 0.47], [0.74, 0.49], [0.78, 0.52], [0.82, 0.56], [0.86, 0.6], [0.86, 0.64], [-0.5, 0.64]];
    B.add(TR, sweep(rake, [A, Bp, C], { ups: [V3(-sn, COS, 0), V3(sn, COS, 0)], startN: V3(1, 0, 0), endN: V3(1, 0, 0) }));
    const tym = new THREE.ExtrudeGeometry(new THREE.Shape([V2(-9.3, 0), V2(9.3, 0), V2(0, 2.9)]), { depth: 0.5, bevelEnabled: false });
    B.add(PL, tym.translate(0, Y.top, 2.3));
    const blk = new THREE.ExtrudeGeometry(new THREE.Shape([V2(-9.6, 15.0), V2(9.6, 15.0), V2(9.6, yTop(9.6) - 0.015), V2(0, yTop(0) - 0.015), V2(-9.6, yTop(9.6) - 0.015)]), { depth: 6.3, bevelEnabled: false });
    B.add(PL, blk.translate(0, 0, -4));
    for (const s of [-1, 1]) {
      const xc = s * 5.15, g = new THREE.BoxGeometry(10.3 / COS, 0.06, 6.4);
      g.rotateZ(-s * Math.atan(TAN)); g.translate(xc, yTop(xc) + 0.03 / COS, -0.9); B.add(M.roof, g);
    }
    box(M.roof, 0.3, 0.1, 6.45, 0, yTop(0) + 0.07, -0.9);
    // akroterion na szczycie
    box(TR, 0.7, 0.45, 0.6, 0, yTop(0) + 0.15, 3.0); box(TR, 0.82, 0.07, 0.72, 0, yTop(0) + 0.4, 3.0);
    // relief w tympanonie: kamienny medalion z wagą Temidy i brązowe gałązki laurowe wokół złotego pierścienia
    B.add(TR, new THREE.CylinderGeometry(0.62, 0.62, 0.1, 32).rotateX(PI / 2).translate(0, 16.85, 2.85));
    const leaf = new THREE.SphereGeometry(1, 6, 4);
    for (const s of [-1, 1]) for (let i = 0; i < 13; i++) {
      const a = -PI / 2 + s * (0.25 + i * 0.16), rr = 0.86 + (i % 2 ? 0.07 : -0.03);
      const g = leaf.clone().scale(0.14, 0.05, 0.03).rotateZ(a + PI / 2 + (i % 2 ? 0.45 : -0.45) * s).translate(Math.cos(a) * rr, 16.85 + Math.sin(a) * rr, 2.93);
      B.add(M.gold, g, true);
    }
    B.add(M.gold, new THREE.TorusGeometry(0.16, 0.025, 6, 16).translate(0, 16.85 - 0.95, 2.93), true);
  });

  /* ------------------------------------------------------------------ portal i schody */
  phase('portal', () => {
    const f = FR.ris;
    for (const s of [-1, 1]) {
      fbox(TR, f, 0.35, 4.3, 0.26, s * 1.775, 2.83, 0.13);
      fbox(TR, f, 0.06, 4.65, 0.3, s * 1.98, 0.68 + 2.325, 0.15);
      fbox(TR, f, 0.22, 0.75, 0.36, s * 2.13, 5.015, 0.18);
      fbox(TR, f, 0.16, 0.2, 0.42, s * 2.13, 4.58, 0.21);
    }
    fbox(TR, f, 3.9, 0.35, 0.26, 0, 5.155, 0.13);
    fbox(TR, f, 4.02, 0.06, 0.3, 0, 5.36, 0.15);
    fbox(TR, f, 4.7, 0.1, 0.5, 0, 5.44, 0.25);
    fbox(TR, f, 4.85, 0.12, 0.58, 0, 5.55, 0.29);
    for (let i = 0; i < 4; i++) {
      const d = 0.45 * (4 - i), w = 8.4 - i * 0.5;
      box(GR, w, 0.17, d, 0, 0.085 + i * 0.17, RZ + d / 2);
      box(GR, w + 0.04, 0.035, 0.04, 0, (i + 1) * 0.17 - 0.0175, RZ + d + 0.02);
    }
    for (const s of [-1, 1]) { box(GR, 0.5, 0.86, 1.9, s * 4.45, 0.43, RZ + 0.95); box(GR, 0.6, 0.08, 2.0, s * 4.45, 0.9, RZ + 1.0); }
  });

  /* ------------------------------------------------------------------ budowa i podmiana starych brył */
  const fac = new THREE.Group(); fac.name = 'facade-detail';
  let meshes = [];
  try { meshes = B.build(fac, { cast: !mobile, receive: true }); outside.add(fac); } catch (e) { console.warn('facade: budowa', e); }
  let glassOK = false;
  try {
    if (GL.pos.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(GL.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(GL.nor, 3));
      g.setAttribute('aUVw', new THREE.Float32BufferAttribute(GL.uvw, 2));
      g.setAttribute('aWin', new THREE.Float32BufferAttribute(GL.win, 4));
      g.computeBoundingSphere();
      const gm = new THREE.Mesh(g, glassMat); gm.name = 'facade-windows'; gm.receiveShadow = false; gm.castShadow = false;
      fac.add(gm); glassOK = true;
    }
  } catch (e) { console.warn('facade: szyby', e); }

  const built = meshes.length > 0;
  const core = built && ok.base && ok.belt && ok.entab && ok.portico && ok.windows && ok.portal;
  if (core) {
    if (old.trim) old.trim.visible = false;
    for (const o of old.mull) o.visible = false;
    if (glassOK) for (const o of old.wins) o.visible = false;
    for (const o of old.body) o.material = PL;
  }
  if (built && ok.roof && old.roof) old.roof.visible = false;
  if (built && ok.pediment) { if (old.ped) old.ped.visible = false; if (old.tym) old.tym.visible = false; }
  if (!core) console.warn('facade: część detalu nie powstała — stare bryły zostają', ok);

  // waga Temidy w medalionie tympanonu (płaski relief z kanwy)
  try {
    if (ctx.canvasTex && ctx.drawScales) {
      const t = ctx.canvasTex(256, 256, (g, w) => { g.clearRect(0, 0, w, w); ctx.drawScales(g, w / 2, w / 2 + 6, 150, '#ffffff'); });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), new THREE.MeshStandardMaterial({ map: t, color: 0xd6a84e, metalness: 1, roughness: 0.32, alphaTest: 0.5 }));
      m.position.set(0, 16.85, 2.915); fac.add(m);
    }
  } catch (e) { console.warn('facade: relief', e); }

  /* ------------------------------------------------------------------ drzwi: dębowe skrzydła z płycinami i przeszkleniem */
  try {
    const pivots = outside.children.filter(o => o.isGroup && o.children.some(c => c.isMesh && c.material === M.door));
    for (const pv of pivots) {
      const leaf = pv.children.find(c => c.isMesh && c.material === M.door);
      leaf.material = WD;
      const LB = new Bag();
      const lb = (mat, w, h, d, x, y, z) => LB.add(mat, new THREE.BoxGeometry(w, h, d).translate(x, y, z));
      for (const s of [1, -1]) {
        const z = s * 0.06;
        lb(WD, 1.0, 1.25, 0.03, 0, -1.25, z + s * 0.015);                               // dolna płycina (fazowana)
        lb(WD, 0.84, 1.09, 0.03, 0, -1.25, z + s * 0.045);
        for (const [w, h, x, y] of [[1.0, 0.06, 0, -0.595], [1.0, 0.06, 0, -1.905], [0.06, 1.37, -0.53, -1.25], [0.06, 1.37, 0.53, -1.25],
          [1.0, 0.06, 0, 1.83], [1.0, 0.06, 0, -0.33], [0.06, 2.22, -0.53, 0.75], [0.06, 2.22, 0.53, 0.75]]) lb(WD, w, h, 0.04, x, y, z + s * 0.02);
        const gp = new THREE.PlaneGeometry(1.0, 2.1); if (s < 0) gp.rotateY(PI); gp.translate(0, 0.75, z + s * 0.004); LB.add(DG, gp);
        lb(WD, 0.035, 2.1, 0.03, 0, 0.75, z + s * 0.015);
        for (const y of [0.05, 0.75, 1.45]) lb(WD, 1.0, 0.035, 0.03, 0, y, z + s * 0.015);
      }
      LB.build(leaf, { cast: false, receive: true });
    }
  } catch (e) { console.warn('facade: drzwi', e); }

  try {
    let tris = 0; fac.traverse(o => { if (o.isMesh) tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
    console.info(`facade: ${Math.round(tris / 1000)}k trójkątów, ${fac.children.length} siatek`);
  } catch (e) { /* tylko statystyka */ }
}
