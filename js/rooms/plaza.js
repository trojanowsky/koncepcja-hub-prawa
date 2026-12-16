// moduł plaza — nocne oświetlenie placu i ulicy:
//  • plamy światła pod latarniami i poświata witryn/okien na nawierzchni — zapieczone w jedną „mapę oświetlenia”
//    w układzie świata (XZ) i doliczane w shaderze nawierzchni (mnożone przez albedo, z odbiciem GGX na mokrych płytach),
//  • kilka prawdziwych PointLight przy latarniach placu (oświetlają ludzi, ławki, drzewa; bez cieni),
//  • mokre kałuże i makro-zmienność koloru (tani szum w świecie), tekstura terenu poza placem (granit),
//  • detale ulicy: przejście dla pieszych, słupki, kosze, stojaki rowerowe, studzienki.
// Wszystko defensywnie: błąd w którejkolwiek części nie psuje sceny (a błąd kompilacji shadera cofa łatkę).
export function build(ctx) {
  const { THREE, outside, inside, M, mobile } = ctx;
  const warn = (what, e) => { try { console.warn('plaza:', what, e); } catch (_) { /* nic */ } };
  const safe = (what, fn) => { try { return fn(); } catch (e) { warn(what, e); return null; } };

  /* ---------------- latarnie (pozycje jak w world.js) ---------------- */
  const LAMP_H = 3.74;                       // żarówka street_lamp_01: 3.26 m × skala 1.15
  const LAMP_I = 75;                         // kandele (fizyczne jednostki three r155+)
  const LAMP_R = 20;                         // zasięg (płynne wygaszenie jak w three)
  const LAMP_COL = new THREE.Color(0xffd2a0); // ciepłe LED ~3000 K
  const plazaLamps = [[-12, 11], [12, 11], [-24, 11], [24, 11], [-6, 26], [6, 26]];
  const streetLamps = [];
  for (let x = -88; x <= 88; x += 16) streetLamps.push([x, 39.6], [x + 8, 49.6]);
  // prawdziwe światła tylko przy latarniach placu (≤ 6 na komputerze, 2 na telefonie)
  const realLamps = mobile ? [[-12, 11], [12, 11]] : plazaLamps;
  const isReal = (x, z) => realLamps.some(([a, b]) => a === x && b === z);

  safe('światła latarni', () => {
    for (const [x, z] of realLamps) {
      const pl = new THREE.PointLight(LAMP_COL, LAMP_I, LAMP_R + 2, 2);
      pl.position.set(x, LAMP_H, z); pl.castShadow = false; pl.name = 'plaza-lamp-light';
      outside.add(pl);
    }
  });

  /* ---------------- bilans światła na zewnątrz ---------------- */
  safe('bilans światła', () => {
    // odbite od ciepło oświetlonej nawierzchni światło z dołu (zamiast granatu) — mniej „pustki” pod obiektami
    const hemi = outside.children.find(o => o.isHemisphereLight);
    if (hemi) hemi.groundColor.set(0x1c1a16);
  });

  /* ---------------- teren poza placem: drobniejsza siatka + granit ---------------- */
  safe('teren', () => {
    const ground = outside.children.find(o => o.isMesh && o.material === M.ground);
    if (ground && ground.geometry && ground.geometry.parameters && ground.geometry.parameters.width === 800) {
      // ogromne 2 trójkąty → siatka 40×40 (te same UV); mniej problemów z precyzją interpolacji na niektórych GPU
      const g = new THREE.PlaneGeometry(800, 800, 40, 40);
      ground.geometry.dispose(); ground.geometry = g;
    }
    const tile = 2.4, size = 800 * (ground ? ground.scale.x : 2.5);
    const p = ctx.pbrTex(M.ground, 'granite_tile_03', { rx: size / tile, ry: size / tile, color: 0xe8ecf4, rough: 1, normal: 0.6 });
    if (p && p.catch) p.catch(e => warn('tekstura terenu', e));
  });

  /* ---------------- tani szum w świecie: kałuże (R) i makro-zmienność (G) ---------------- */
  const noiseTex = safe('szum', () => {
    const n = 256, R = new Float32Array(n * n), G = new Float32Array(n * n).fill(0.5), rnd = ctx.rng(913);
    const blob = (arr, cx, cy, sig, amp, sx = 1) => {
      const rad = Math.ceil(sig * 3 * Math.max(1, sx)), ix = Math.floor(cx), iy = Math.floor(cy), k = 1 / (2 * sig * sig);
      for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
        const fx = (ix + dx - cx) / sx, fy = iy + dy - cy, w = Math.exp(-(fx * fx + fy * fy) * k);
        if (w < 0.004) continue;
        const x = ((ix + dx) % n + n) % n, y = ((iy + dy) % n + n) % n;
        arr[y * n + x] += amp * w;
      }
    };
    for (let i = 0; i < 70; i++) blob(R, rnd() * n, rnd() * n, 3 + rnd() * 9, 0.3 + rnd() * 0.5, 1 + rnd() * 1.6);
    for (let i = 0; i < 500; i++) blob(R, rnd() * n, rnd() * n, 0.8 + rnd() * 2.2, (rnd() - 0.5) * 0.35);
    for (let i = 0; i < 46; i++) blob(G, rnd() * n, rnd() * n, 9 + rnd() * 24, (rnd() - 0.5) * 0.45);
    for (let i = 0; i < 300; i++) blob(G, rnd() * n, rnd() * n, 1.5 + rnd() * 4, (rnd() - 0.5) * 0.12);
    const d = new Uint8Array(n * n * 4), c = v => Math.max(0, Math.min(255, Math.round(v * 255)));
    for (let i = 0; i < n * n; i++) { d[i * 4] = c(R[i]); d[i * 4 + 1] = c(G[i]); d[i * 4 + 2] = 0; d[i * 4 + 3] = 255; }
    const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat, THREE.UnsignedByteType);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
    return t;
  });

  /* ---------------- mapa oświetlenia w świecie (latarnie + witryny + okna + drzwi) ---------------- */
  const LM = { x0: -136, z0: -48, sx: 272, sz: 128, nx: 1024, nz: 512, scale: 8 };
  const ENC_N = 16384, ENC = new Uint8Array(ENC_N + 1);   // liniowe → sRGB 8 bit (tablica, szybciej niż pow)
  for (let i = 0; i <= ENC_N; i++) { const v = i / ENC_N; ENC[i] = Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055)); }
  const enc = v => ENC[v <= 0 ? 0 : v >= 1 ? ENC_N : (v * ENC_N + 0.5) | 0];
  const lmData = new Uint8Array(LM.nx * LM.nz * 4), dirData = new Uint8Array(LM.nx * LM.nz * 4);
  const lmTex = new THREE.DataTexture(lmData, LM.nx, LM.nz, THREE.RGBAFormat, THREE.UnsignedByteType);
  const dirTex = new THREE.DataTexture(dirData, LM.nx, LM.nz, THREE.RGBAFormat, THREE.UnsignedByteType);
  for (const t of [lmTex, dirTex]) {
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true; t.anisotropy = 4;
  }
  lmTex.colorSpace = THREE.SRGBColorSpace;   // lepsza precyzja w ciemnych tonach (dekodowane sprzętowo do liniowego)

  // okna/witryny świecące przy ziemi: płaskie czworokąty materiałów emisyjnych (dowolny moduł), środek 0.4–4.8 m
  const findWindows = () => {
    const out = [], v = new THREE.Vector3(), nrm = new THREE.Vector3(), nm = new THREE.Matrix3();
    outside.updateMatrixWorld(true);
    outside.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh || !o.visible) return;
      const m = o.material; if (!m || Array.isArray(m)) return;
      let Le = null;
      if (m.isMeshStandardMaterial && !m.emissiveMap && m.emissiveIntensity > 0 && m.emissive) {
        const e = m.emissive.clone().multiplyScalar(m.emissiveIntensity);
        if (Math.max(e.r, e.g, e.b) > 0.25) Le = e;
      } else if (m === M.glow) Le = m.color.clone();
      if (!Le) return;
      const g = o.geometry, pos = g && g.attributes.position, nor = g && g.attributes.normal, idx = g && g.index;
      if (!pos || !nor || !idx || pos.count % 4 || idx.count !== pos.count * 1.5 || pos.count > 20000) return;
      nm.getNormalMatrix(o.matrixWorld);
      for (let q = 0; q < pos.count; q += 4) {
        nrm.fromBufferAttribute(nor, q).applyMatrix3(nm).normalize();
        if (Math.abs(nrm.y) > 0.2) continue;
        let same = true;
        for (let k = 1; k < 4; k++) { v.fromBufferAttribute(nor, q + k).applyMatrix3(nm).normalize(); if (v.dot(nrm) < 0.98) same = false; }
        if (!same) continue;
        const n = new THREE.Vector3(nrm.x, 0, nrm.z).normalize(), t = new THREE.Vector3(-n.z, 0, n.x);
        const P = [0, 1, 2, 3].map(k => new THREE.Vector3().fromBufferAttribute(pos, q + k).applyMatrix4(o.matrixWorld));
        const c = P.reduce((a, b) => a.add(b), new THREE.Vector3()).multiplyScalar(0.25);
        let y0 = Infinity, y1 = -Infinity, hw = 0;
        for (const p of P) { y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); hw = Math.max(hw, Math.abs(v.copy(p).sub(c).dot(t))); }
        if (c.y < 0.4 || c.y > 4.8 || y1 - y0 < 0.5 || hw < 0.2) continue;
        if (c.x < LM.x0 - 10 || c.x > LM.x0 + LM.sx + 10 || c.z < LM.z0 - 10 || c.z > LM.z0 + LM.sz + 10) continue;
        if (out.length < 400) out.push({ c, n, t, w: hw * 2, y0, y1, Le });
      }
    });
    return out;
  };
  const winSig = ws => ws.length + ':' + ws.reduce((s, w) => s + w.c.x * 0.37 + w.c.z * 0.71 + w.Le.r, 0).toFixed(2);

  let lastSig = '';
  const rebuildLM = (wins) => {
    const { x0, z0, sx, sz, nx, nz } = LM, N = nx * nz;
    const E = new Float32Array(N * 3), D = new Float32Array(N * 3);
    const dx_ = sx / nx, dz_ = sz / nz;
    const iRange = (a, b) => [Math.max(1, Math.floor((a - x0) / dx_)), Math.min(nx - 2, Math.ceil((b - x0) / dx_))];
    const jRange = (a, b) => [Math.max(1, Math.floor((a - z0) / dz_)), Math.min(nz - 2, Math.ceil((b - z0) / dz_))];
    // punktowe źródło nad ziemią: E = I·cosθ / d² z wygaszeniem jak w three (decay 2, distance R)
    const addLamp = (px, py, pz, I, col, R) => {
      const [i0, i1] = iRange(px - R, px + R), [j0, j1] = jRange(pz - R, pz + R), R2 = R * R;
      for (let j = j0; j <= j1; j++) {
        const z = z0 + (j + 0.5) * dz_, dz = pz - z;
        for (let i = i0; i <= i1; i++) {
          const x = x0 + (i + 0.5) * dx_, dx = px - x, r2 = dx * dx + dz * dz;
          if (r2 >= R2) continue;
          const q = r2 / R2, win = (1 - q * q) * (1 - q * q), d2 = r2 + py * py, d = Math.sqrt(d2);
          const e = I * py / (d2 * d) * win, k = (j * nx + i) * 3;
          E[k] += e * col.r; E[k + 1] += e * col.g; E[k + 2] += e * col.b;
          D[k] += e * dx / d; D[k + 1] += e * py / d; D[k + 2] += e * dz / d;
        }
      }
    };
    // świecący prostokąt (okno/witryna) jako lambertowski emiter: 4×3 próbki
    const addWindow = (W, boost) => {
      const reach = 9, nu = 4, nv = 3, dA = W.w * (W.y1 - W.y0) / (nu * nv), S = [];
      for (let a = 0; a < nu; a++) for (let b = 0; b < nv; b++) {
        const u = (-0.5 + (a + 0.5) / nu) * W.w, y = W.y0 + (b + 0.5) / nv * (W.y1 - W.y0);
        S.push([W.c.x + W.t.x * u, y, W.c.z + W.t.z * u]);
      }
      const lat = W.w / 2 + reach * 0.9;
      const xs = [], zs = [];
      for (const s of [0, reach]) for (const l of [-lat, lat]) { xs.push(W.c.x + W.n.x * s + W.t.x * l); zs.push(W.c.z + W.n.z * s + W.t.z * l); }
      const [i0, i1] = iRange(Math.min(...xs), Math.max(...xs)), [j0, j1] = jRange(Math.min(...zs), Math.max(...zs));
      for (let j = j0; j <= j1; j++) {
        const z = z0 + (j + 0.5) * dz_;
        for (let i = i0; i <= i1; i++) {
          const x = x0 + (i + 0.5) * dx_, s = (x - W.c.x) * W.n.x + (z - W.c.z) * W.n.z;
          if (s <= 0.03 || s > reach) continue;
          let e = 0, ddx = 0, ddy = 0, ddz = 0;
          for (const [qx, qy, qz] of S) {
            const vx = qx - x, vy = qy, vz = qz - z, d2 = vx * vx + vy * vy + vz * vz, d = Math.sqrt(d2);
            const ce = -(vx * W.n.x + vz * W.n.z) / d; if (ce <= 0) continue;
            const de = dA * ce * (vy / d) / d2; e += de; ddx += de * vx / d; ddy += de * vy / d; ddz += de * vz / d;
          }
          const f = (1 - Math.min(1, Math.max(0, (s - reach * 0.65) / (reach * 0.35)))) * boost, k = (j * nx + i) * 3;
          E[k] += e * f * W.Le.r; E[k + 1] += e * f * W.Le.g; E[k + 2] += e * f * W.Le.b;
          const lum = e * f * (W.Le.r + W.Le.g + W.Le.b) / 3; D[k] += lum * ddx / Math.max(e, 1e-9); D[k + 1] += lum * ddy / Math.max(e, 1e-9); D[k + 2] += lum * ddz / Math.max(e, 1e-9);
        }
      }
    };
    for (const [x, z] of plazaLamps.concat(streetLamps)) if (!isReal(x, z)) addLamp(x, LAMP_H, z, LAMP_I, LAMP_COL, LAMP_R);
    for (const W of wins) addWindow(W, 3.2);   // wnętrze jest jaśniejsze niż sama tafla szyby
    for (let i = 0; i < N; i++) {
      const k = i * 3, o = i * 4;
      lmData[o] = enc(E[k] / LM.scale); lmData[o + 1] = enc(E[k + 1] / LM.scale); lmData[o + 2] = enc(E[k + 2] / LM.scale); lmData[o + 3] = 255;
      let a = D[k], b = D[k + 1], c = D[k + 2]; const l = Math.hypot(a, b, c);
      if (l > 1e-6) { a /= l; b /= l; c /= l; } else { a = 0; b = 1; c = 0; }
      dirData[o] = Math.round((a * 0.5 + 0.5) * 255); dirData[o + 1] = Math.round((b * 0.5 + 0.5) * 255); dirData[o + 2] = Math.round((c * 0.5 + 0.5) * 255); dirData[o + 3] = 255;
    }
    lmTex.needsUpdate = true; dirTex.needsUpdate = true;
  };
  safe('mapa oświetlenia', () => { const ws = findWindows(); lastSig = winSig(ws); rebuildLM(ws); });

  /* ---------------- łatka shadera nawierzchni ---------------- */
  const LM_KEY = 'plazaLM-v1';
  const U = {
    plzLM: { value: lmTex }, plzDir: { value: dirTex }, plzNoise: { value: noiseTex },
    plzRect: { value: new THREE.Vector4(LM.x0, LM.z0, 1 / LM.sx, 1 / LM.sz) }, plzGain: { value: LM.scale },
  };
  const VERT_BODY = `
	{
		vec4 plzP = vec4( transformed, 1.0 );
		#ifdef USE_BATCHING
			plzP = batchingMatrix * plzP;
		#endif
		#ifdef USE_INSTANCING
			plzP = instanceMatrix * plzP;
		#endif
		vPlzW = ( modelMatrix * plzP ).xyz;
	}`;
  const FRAG_DECL = `varying vec3 vPlzW;
uniform sampler2D plzLM;
uniform sampler2D plzDir;
uniform sampler2D plzNoise;
uniform vec4 plzRect;
uniform float plzGain;
uniform float plzWetAmt;
uniform float plzMacro;
uniform float plzUpMin;
uniform float plzHgt;
`;
  const FRAG_MAP = `
	vec3 plzUpV = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
	#ifdef FLAT_SHADED
		float plzUpK = 1.0;
	#else
		float plzUpK = max( saturate( dot( normalize( vNormal ), plzUpV ) ), plzUpMin );
	#endif
	float plzH = saturate( 1.0 - ( vPlzW.y - plzHgt ) * 2.0 );
	float plzPud = texture2D( plzNoise, vPlzW.xz * 0.043 ).r;
	float plzMac = texture2D( plzNoise, vPlzW.xz * 0.0091 + vec2( 0.37, 0.61 ) ).g;
	float plzWetK = smoothstep( 0.45, 0.95, plzPud ) * plzWetAmt * plzUpK * plzH;
	diffuseColor.rgb *= mix( 1.0, 0.78 + 0.44 * plzMac, plzMacro ) * ( 1.0 - 0.35 * plzWetK );`;
  const FRAG_ROUGH = `
	roughnessFactor = mix( roughnessFactor, 0.55, plzWetK );   // matowo-wilgotne zamiast lustra: lustrzane kałuże migotały przy ruchu kamery`;
  const FRAG_NORMAL = `
	{
		vec3 plzNm = mix( normal, nonPerturbedNormal, plzWetK );
		normal = dot( plzNm, plzNm ) > 1e-6 ? normalize( plzNm ) : nonPerturbedNormal;
	}`;
  const FRAG_LIGHT = `
	{
		vec2 plzUV = ( vPlzW.xz - plzRect.xy ) * plzRect.zw;
		float plzIn = step( 0.0, plzUV.x ) * step( plzUV.x, 1.0 ) * step( 0.0, plzUV.y ) * step( plzUV.y, 1.0 );
		vec3 plzE = texture2D( plzLM, plzUV ).rgb * ( plzGain * plzIn * plzH );
		vec3 plzLw = texture2D( plzDir, plzUV ).xyz * 2.0 - 1.0;
		plzLw.y = max( plzLw.y, 0.08 );
		plzLw = normalize( plzLw );
		vec3 plzL = normalize( ( viewMatrix * vec4( plzLw, 0.0 ) ).xyz );
		float plzNL = saturate( dot( geometryNormal, plzL ) );
		vec3 plzIrr = mix( plzE * min( plzNL / max( plzLw.y, 0.2 ), 2.5 ), plzE, plzUpMin );
		reflectedLight.directDiffuse += plzIrr * BRDF_Lambert( material.diffuseColor );
		reflectedLight.directSpecular += plzIrr * BRDF_GGX( plzL, geometryViewDir, geometryNormal, material ) * ( 1.0 - plzUpMin );
	}`;
  const ANCH = {
    vMain: 'void main() {', vEnd: '#include <fog_vertex>', fMain: 'void main() {', fMap: '#include <map_fragment>',
    fRough: '#include <roughnessmap_fragment>', fNorm: '#include <normal_fragment_maps>', fLight: '#include <lights_fragment_end>',
  };
  const inject = (sh, mu) => {
    const vs = sh.vertexShader, fs = sh.fragmentShader;
    if (typeof vs !== 'string' || typeof fs !== 'string') return;
    if (vs.indexOf(ANCH.vMain) < 0 || vs.indexOf(ANCH.vEnd) < 0) return;
    for (const k of ['fMain', 'fMap', 'fRough', 'fNorm', 'fLight']) if (fs.indexOf(ANCH[k]) < 0) return;
    if (fs.indexOf('plzLM') >= 0) return;   // już wstrzyknięte
    Object.assign(sh.uniforms, U, { plzWetAmt: mu.wet, plzMacro: mu.macro, plzUpMin: mu.up, plzHgt: mu.hgt });
    sh.vertexShader = vs.replace(ANCH.vMain, 'varying vec3 vPlzW;\n' + ANCH.vMain).replace(ANCH.vEnd, ANCH.vEnd + VERT_BODY);
    sh.fragmentShader = fs.replace(ANCH.fMain, FRAG_DECL + ANCH.fMain)
      .replace(ANCH.fMap, ANCH.fMap + FRAG_MAP).replace(ANCH.fRough, ANCH.fRough + FRAG_ROUGH)
      .replace(ANCH.fNorm, ANCH.fNorm + FRAG_NORMAL).replace(ANCH.fLight, ANCH.fLight + FRAG_LIGHT);
  };
  const patched = new Set();
  let failed = false;
  const patch = (mat, { wet = 0.5, macro = 0.4, up = 0, hgt = 0.3, fixed = false } = {}) => {
    if (failed || !mat || !mat.isMeshStandardMaterial || patched.has(mat) || (mat.userData && mat.userData.plzPatch)) return;
    const mu = { wet: { value: wet }, macro: { value: macro }, up: { value: up }, hgt: { value: hgt }, fixed };
    const prevOBC = mat.onBeforeCompile;
    const ownKey = Object.prototype.hasOwnProperty.call(mat, 'customProgramCacheKey') ? mat.customProgramCacheKey : null;
    const prevKeyStr = String(prevOBC);
    const mine = function (sh, r) {
      if (typeof prevOBC === 'function') prevOBC.call(this, sh, r);
      try { inject(sh, mu); } catch (e) { warn('shader', e); }
    };
    mat.onBeforeCompile = mine;
    mat.customProgramCacheKey = function () {
      if (this.onBeforeCompile !== mine) return String(this.onBeforeCompile);   // ktoś podmienił — nie udajemy naszego klucza
      return (ownKey ? ownKey.call(this) : prevKeyStr) + '|' + LM_KEY;
    };
    mat.userData.plzPatch = { prevOBC, ownKey, mine, mu };
    mat.needsUpdate = true; patched.add(mat);
  };
  const unpatchAll = () => {
    for (const mat of patched) {
      const p = mat.userData.plzPatch; if (!p) continue;
      if (mat.onBeforeCompile === p.mine) {
        mat.onBeforeCompile = p.prevOBC;
        if (p.ownKey) mat.customProgramCacheKey = p.ownKey; else delete mat.customProgramCacheKey;
        mat.needsUpdate = true;
      }
      delete mat.userData.plzPatch;
    }
    patched.clear();
  };

  // kategorie nawierzchni po teksturze (tekstury wczytują się asynchronicznie — uzupełniamy później)
  const slugOf = m => { const im = m && m.map && m.map.image; return (im && (im.currentSrc || im.src)) || ''; };
  const CAT = [[/PavingStones/i, { wet: 0.5, macro: 0.5 }], [/asphalt/i, { wet: 0.5, macro: 0.7 }],
    [/granite/i, { wet: 0.3, macro: 0.55 }], [/Grass/i, { wet: 0.0, macro: 0.8 }]];
  const categorize = mat => {
    const p = mat.userData.plzPatch; if (!p || p.mu.fixed) return;
    const s = slugOf(mat); if (!s) return;
    for (const [re, v] of CAT) if (re.test(s)) { p.mu.wet.value = v.wet; p.mu.macro.value = v.macro; return; }
  };

  // nawierzchnie: materiały używane WYŁĄCZNIE przez płaskie siatki przy ziemi na zewnątrz (nie ruszamy elewacji)
  const box = new THREE.Box3();
  const scanGround = () => {
    if (failed) return;
    const bad = new Set(), flat = new Set(), grass = new Set();
    inside.traverse(o => { if (o.material) [].concat(o.material).forEach(m => bad.add(m)); });
    outside.updateMatrixWorld(true);
    outside.traverse(o => {
      if (!o.isMesh || !o.material) return;
      const mats = [].concat(o.material), g = o.geometry;
      if (mats.length !== 1 || !g || !g.attributes || !g.attributes.position) { mats.forEach(m => bad.add(m)); return; }
      const m = mats[0];
      if (!g.boundingBox) g.computeBoundingBox();
      if (o.isInstancedMesh) {
        const h = g.boundingBox.max.y - g.boundingBox.min.y;
        if (h < 1.5 && o.count > 30 && m.isMeshStandardMaterial) grass.add(m); else bad.add(m);
        return;
      }
      box.copy(g.boundingBox).applyMatrix4(o.matrixWorld);
      const area = (box.max.x - box.min.x) * (box.max.z - box.min.z);
      if (box.max.y < 0.3 && box.min.y > -0.5 && area > 1.0) flat.add(m); else bad.add(m);
    });
    for (const m of flat) if (!bad.has(m) && !grass.has(m)) {
      if (m === M.ground) patch(m, { wet: 0.35, macro: 1.0, fixed: true }); else patch(m, { wet: 0.3 });
      categorize(m);
    }
    for (const m of grass) if (!bad.has(m) && !flat.has(m)) patch(m, { wet: 0, macro: 0, up: 1, hgt: 0.9, fixed: true });
  };

  /* ---------------- detale ulicy ---------------- */
  const details = safe('detale', () => {
    const P = new ctx.Parts(), F = new ctx.Parts(), own = [];   // F: płaskie (bez rzucania cieni), P: bryły
    const mk = (o) => { const m = new THREE.MeshStandardMaterial(o); own.push(m); return m; };
    const paintTex = ctx.canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#ecebe4'; g.fillRect(0, 0, w, h);
      const r = ctx.rng(77);
      for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '70,72,76' : '150,150,146'},${0.08 + r() * 0.25})`; const s = 1 + r() * 4; g.fillRect(r() * w, r() * h, s, s * (0.5 + r())); }
      for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(60,62,66,${0.15 + r() * 0.3})`; g.beginPath(); g.ellipse(r() * w, r() * h, 4 + r() * 14, 2 + r() * 6, r() * 3, 0, 6.3); g.fill(); }
    });
    const paint = mk({ color: 0xdedfd8, roughness: 0.7, map: paintTex }); paint.userData.worldUV = 2;
    const coverTex = ctx.canvasTex(256, 256, (g, w) => {
      const c = w / 2; g.fillStyle = '#2b2927'; g.fillRect(0, 0, w, w);
      g.save(); g.beginPath(); g.arc(c, c, c * 0.86, 0, 6.3); g.clip();
      g.fillStyle = '#353230'; g.fillRect(0, 0, w, w);
      for (let y = 0; y < w; y += 14) for (let x = (y / 14) % 2 ? 7 : 0; x < w; x += 14) { g.fillStyle = 'rgba(95,90,84,.55)'; g.fillRect(x + 2, y + 2, 8, 4); }
      g.restore();
      g.strokeStyle = 'rgba(120,112,102,.8)'; g.lineWidth = 6; g.beginPath(); g.arc(c, c, c * 0.86, 0, 6.3); g.stroke();
      g.strokeStyle = 'rgba(20,18,16,.9)'; g.lineWidth = 4; g.beginPath(); g.arc(c, c, c * 0.62, 0, 6.3); g.stroke();
      g.fillStyle = 'rgba(120,112,102,.7)'; g.font = '600 22px sans-serif'; g.textAlign = 'center'; g.fillText('KANAŁ', c, c + 8);
    });
    const coverMat = mk({ color: 0xb8b2aa, map: coverTex, metalness: 0.7, roughness: 0.55 });
    const steel = mk({ color: 0x2a2d32, metalness: 0.6, roughness: 0.42 });
    const band = mk({ color: 0xd8dade, metalness: 0.2, roughness: 0.3 });
    const binMat = mk({ color: 0x2c3a33, metalness: 0.45, roughness: 0.5 });
    const binIn = mk({ color: 0x050505, roughness: 1 });
    const rack = mk({ color: 0xa9afb6, metalness: 0.9, roughness: 0.32 });

    // przejście dla pieszych przed placem (pasy 4 × 0.5 m co 1 m; pas na osi jezdni zakrywa przerywaną linię)
    for (let k = 0; k < 9; k++) F.box(paint, 4.0, 0.014, 0.5, 0, 0.049, 40.6 + k);
    // studzienki: na placu (y 0.012) i na jezdni (y 0.04)
    for (const [x, z, y] of [[-16, 30.5, 0.012], [17.5, 15.6, 0.012], [-21, 42.7, 0.04], [13, 46.7, 0.04], [47, 42.5, 0.04]]) F.cyl(coverMat, 0.34, 0.34, 0.014, x, y + 0.007, z, 32);
    // słupki przy przejściu (obie strony jezdni)
    for (const z of [39.72, 49.48]) for (const x of [-5.2, -3.9, -2.6, 2.6, 3.9, 5.2]) {
      P.cyl(steel, 0.085, 0.095, 0.86, x, 0.06 + 0.43, z, 14); P.sph(steel, 0.087, x, 0.06 + 0.86, z, 0.55);
      P.cyl(band, 0.098, 0.098, 0.05, x, 0.06 + 0.72, z, 14);
    }
    // kosze na śmieci przy ławkach i na chodniku
    for (const [x, z, y] of [[-23.3, 9.3, 0.012], [23.3, 9.3, 0.012], [-23.3, 28.2, 0.012], [23.3, 28.2, 0.012], [-22.8, 39.7, 0.06], [25.2, 39.7, 0.06]]) {
      P.cyl(binMat, 0.27, 0.24, 0.82, x, y + 0.41, z, 20); P.cyl(binMat, 0.29, 0.29, 0.05, x, y + 0.845, z, 20);
      P.cyl(binIn, 0.2, 0.2, 0.012, x, y + 0.872, z, 16);
      ctx.blob(outside, x, z, 0.45, y + 0.008);
    }
    // stojaki rowerowe (odwrócone U) w rogach placu
    const U1 = (() => {
      const parts = [new THREE.TorusGeometry(0.32, 0.024, 8, 18, Math.PI).translate(0, 0.55, 0)];
      for (const s of [-1, 1]) parts.push(new THREE.CylinderGeometry(0.024, 0.024, 0.55, 8).translate(s * 0.32, 0.275, 0));
      const g = ctx.mergeGeometries(parts.map(p => p.index ? p.toNonIndexed() : p)); g.rotateY(Math.PI / 2); return g;
    })();
    for (const sg of [-1, 1]) for (let k = 0; k < 5; k++) P.add(rack, U1.clone().translate(sg * (30.4 + k), 0.012, 33.4));
    F.build(outside, { cast: false, receive: true });
    P.build(outside, { cast: !mobile, receive: true });
    // nawierzchniowe detale dostają światło latarni jak nawierzchnia
    patch(paint, { wet: 0.5, macro: 0.3, fixed: true }); patch(coverMat, { wet: 0.3, macro: 0, fixed: true });
    return own;
  });

  safe('łatka nawierzchni', () => {
    if (!noiseTex) throw new Error('brak szumu');
    patch(M.plaza, { wet: 0.5, macro: 0.5, fixed: true });
    patch(M.ground, { wet: 0.35, macro: 1.0, fixed: true });
    scanGround();
  });

  /* ---------------- materiały nawierzchni po wczytaniu tekstur (tylko gdy nikt ich nie zmienił) ---------------- */
  const TWEAKS = [
    // [wzorzec tekstury, kolor ustawiany przez world.js, nowy kolor] — jaśniejsze albedo, żeby nocą nawierzchnia była czytelna
    [/PavingStones133/i, 0x7d8594, 0xaab2c0],
    [/Grass001/i, 0x58785a, 0xa8bca0],
    [/asphalt_02/i, 0x8a909c, 0xb4b9c2],
    [/granite_tile_03/i, 0x9aa1ad, 0xc9ced6],
  ];
  const tweaked = new Set();
  const tweakMaterials = () => {
    const seen = new Set();
    outside.traverse(o => {
      if (!o.isMesh || !o.material || Array.isArray(o.material)) return;
      const m = o.material; if (seen.has(m) || tweaked.has(m) || !m.isMeshStandardMaterial) return; seen.add(m);
      const s = slugOf(m); if (!s) return;
      for (const [re, from, to] of TWEAKS) if (re.test(s) && m.color.getHex() === from) { m.color.set(to); tweaked.add(m); }
    });
  };

  /* ---------------- awaryjnie: gdy łatka shadera nie skompiluje się, cofamy ją i kładziemy addytywną kalkomanię ---------------- */
  const fallback = () => {
    failed = true; unpatchAll();
    safe('kalkomania', () => {
      const g = new THREE.PlaneGeometry(LM.sx, LM.sz, 1, 1).rotateX(-Math.PI / 2), p = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / LM.sx + 0.5, p.getZ(i) / LM.sz + 0.5);
      const mat = new THREE.MeshBasicMaterial({ map: lmTex, color: new THREE.Color(0.42, 0.42, 0.42), transparent: true, depthWrite: false,
        blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      const d = new THREE.Mesh(g, mat); d.position.set(LM.x0 + LM.sx / 2, 0.07, LM.z0 + LM.sz / 2); d.renderOrder = 2; d.name = 'plaza-light-decal';
      outside.add(d);
    });
  };
  const checkPrograms = () => {
    const progs = ctx.renderer && ctx.renderer.info && ctx.renderer.info.programs;
    if (!progs || failed) return;
    for (const pr of progs) if (pr && typeof pr.cacheKey === 'string' && pr.cacheKey.indexOf(LM_KEY) >= 0 && pr.diagnostics && pr.diagnostics.runnable === false) { warn('shader nawierzchni nie skompilował się — tryb awaryjny', pr.diagnostics.programLog); fallback(); return; }
  };

  /* ---------------- przez pierwsze 45 s: dołączamy późno wczytane rzeczy (trawa, tekstury, moduły) ---------------- */
  let n = 0, rebuilds = 0;
  const timer = setInterval(() => {
    n++;
    safe('skan', scanGround);
    safe('kategorie', () => patched.forEach(categorize));
    safe('kolory', tweakMaterials);
    safe('programy', checkPrograms);
    if (rebuilds < 3 && n % 3 === 0) safe('okna', () => { const ws = findWindows(), s = winSig(ws); if (s !== lastSig) { lastSig = s; rebuilds++; rebuildLM(ws); } });
    if (n >= 38) clearInterval(timer);
  }, 1200);

  // podgląd/regulacja w konsoli: CPNT_PLAZA.U.plzGain.value = 8 (domyślnie), CPNT_PLAZA.rebuild()
  try { window.CPNT_PLAZA = { U, LM, patched, rebuild: () => { const ws = findWindows(); lastSig = winSig(ws); rebuildLM(ws); }, details }; } catch (_) { /* nic */ }
}
