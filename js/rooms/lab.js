// Pracownia AI (parter: x 4..31.9, z −20..−42) — gęsto zastawiona, „tętniąca pracą” sala:
// rzędy stanowisk z monitorami (żywe ekrany: kod, wykresy straty, logi, dashboardy), ludzie przy pracy,
// klaster GPU z chłodnym światłem, tablica z diagramem i stand-up, kapsuła spotkań, budka telefoniczna,
// kącik robotyki, korytka kablowe, baffle akustyczne, linie światła.
// Statyka łączona w kilka siatek (jedna na materiał), powtarzalne postacie jako InstancedMesh.
// Każda część w osobnym try/catch — błąd jednej nie psuje sceny.
// Omija: rdzeń AI (18, −31) z panelami (r 4.4–4.9) i spacerowiczami (r 3.2), stół z hologramem (24.2, −32.5),
// szafy (x 21–23.7, z −41.3), ekran ryzyka (26.5, 4.4, −41.9), osoby labStand (12.6, −34.5) i (25.5, −39.2).

export function build(ctx) {
  const { THREE, inside } = ctx;
  if (!THREE || !inside) return;
  const mobile = !!ctx.mobile, M = ctx.M || {}, PI = Math.PI;
  const R = ctx.rng ? ctx.rng(4242) : Math.random;
  const pick = a => a[Math.floor(R() * a.length)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const merge = ctx.mergeGeometries;
  const warn = (n, e) => console.warn('lab:', n, e);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const lab = new THREE.Group(); lab.name = 'pracownia-ai'; inside.add(lab);
  const ticks = [];
  const cam = ctx.camera;
  // kamera w pracowni albo na podejściu do niej — tylko wtedy odświeżamy ekrany i animacje
  const near = () => !cam || (cam.position.x > -3 && cam.position.z < -13 && cam.position.y < 9.5);

  /* ---------------- geometria ---------------- */
  const tmpC = new THREE.Color();
  const ATTR = ['position', 'normal', 'uv', 'color'];
  function col(g, c, k = 1) {
    if (g.index) g = g.toNonIndexed();
    let rgb; if (Array.isArray(c)) rgb = c; else { tmpC.setHex(c); rgb = [tmpC.r * k, tmpC.g * k, tmpC.b * k]; }
    const n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = rgb[0]; a[i * 3 + 1] = rgb[1]; a[i * 3 + 2] = rgb[2]; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return g;
  }
  function prep(g) {
    if (g.index) g = g.toNonIndexed();
    for (const k of Object.keys(g.attributes)) if (!ATTR.includes(k)) g.deleteAttribute(k);
    const n = g.attributes.position.count;
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    if (!g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    g.morphAttributes = {}; g.clearGroups();
    return g;
  }
  const frame = (x, z, ry = 0, y = 0) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
  const sub = (F, x, z, ry = 0, y = 0) => F.clone().multiply(frame(x, z, ry, y));

  class Kit {
    constructor() { this.map = new Map(); }
    put(mat, g, x = 0, y = 0, z = 0, F = null, o = {}) {
      if (!mat || !g) return null;
      if (o.c !== undefined) g = col(g, o.c, o.k);
      if (o.rx) g.rotateX(o.rx); if (o.rz) g.rotateZ(o.rz); if (o.ry) g.rotateY(o.ry);
      g.translate(x, y, z); if (F) g.applyMatrix4(F);
      g = prep(g);
      if (!this.map.has(mat)) this.map.set(mat, []);
      this.map.get(mat).push(g); return g;
    }
    box(mat, w, h, d, x, y, z, F, o) { return this.put(mat, new THREE.BoxGeometry(w, h, d), x, y, z, F, o); }
    cyl(mat, rt, rb, h, x, y, z, F, o = {}) { return this.put(mat, new THREE.CylinderGeometry(rt, rb, h, o.seg || 12), x, y, z, F, o); }
    rod(mat, a, b, r, F, o = {}) {
      const d = new THREE.Vector3().subVectors(b, a), L = d.length(); if (L < 1e-4) return null;
      const g = new THREE.BoxGeometry(r, L, r); d.normalize();
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d));
      const m = a.clone().addScaledVector(d, L / 2);
      return this.put(mat, g, m.x, m.y, m.z, F, o);
    }
    absorb(k) { for (const [m, l] of k.map) { if (!this.map.has(m)) this.map.set(m, []); const t = this.map.get(m); for (const g of l) t.push(g); } k.map.clear(); }
    build(parent) {
      for (const [mat, list] of this.map) {
        if (!list.length) continue;
        let g = null; try { g = merge(list, false); } catch (e) { warn('merge', e); }
        if (!g) continue;
        g.computeBoundingSphere();
        const m = new THREE.Mesh(g, mat);
        m.castShadow = !mobile && !mat.transparent && !mat.isMeshBasicMaterial;
        m.receiveShadow = !mat.isMeshBasicMaterial;
        parent.add(m);
      }
      this.map.clear();
    }
  }
  const K = new Kit();
  const section = (name, fn) => { const k = new Kit(); try { fn(k); K.absorb(k); } catch (e) { warn(name, e); } };
  const safe = (name, fn) => { try { return fn(); } catch (e) { warn(name, e); return null; } };

  /* ---------------- tekstury z canvasa ---------------- */
  const SC = mobile ? 0.7 : 1;
  function surf(w, h, scale = true) {
    const c = document.createElement('canvas'); c.width = Math.round(w * (scale ? SC : 1)); c.height = Math.round(h * (scale ? SC : 1));
    const g = c.getContext('2d'); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return { c, g, t, w: c.width, h: c.height };
  }
  const still = (w, h, draw, scale = false) => { const s = surf(w, h, scale); try { draw(s.g, s.w, s.h); } catch (e) { warn('canvas', e); } s.t.needsUpdate = true; return s.t; };
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  const clip = (g, x, y, w, h) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); };
  const pad2 = n => String(n).padStart(2, '0');

  const oakTex = still(512, 256, (g, w, h) => {
    const r = ctx.rng ? ctx.rng(5) : Math.random;
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#c9a073'); gr.addColorStop(0.5, '#d4ad80'); gr.addColorStop(1, '#c29767');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 170; i++) {
      const y0 = r() * h, a = 1 + r() * 3, f = 0.004 + r() * 0.01, ph = r() * 6;
      g.strokeStyle = `rgba(${90 + r() * 30},${58 + r() * 20},${28 + r() * 15},${0.05 + r() * 0.14})`; g.lineWidth = 0.6 + r() * 1.8;
      g.beginPath(); for (let x = 0; x <= w; x += 8) { const yy = y0 + Math.sin(x * f + ph) * a; x ? g.lineTo(x, yy) : g.moveTo(x, yy); } g.stroke();
    }
    for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(60,35,15,${r() * 0.06})`; g.fillRect(r() * w, r() * h, 2 + r() * 6, 1); }
  });
  oakTex.wrapS = oakTex.wrapT = THREE.RepeatWrapping;
  const meshTex = still(64, 64, (g, w, h) => {
    g.fillStyle = '#1c2026'; g.fillRect(0, 0, w, h); g.strokeStyle = '#3b424d'; g.lineWidth = 1.2;
    for (let i = -w; i < w * 2; i += 6) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke(); g.beginPath(); g.moveTo(i, h); g.lineTo(i + h, 0); g.stroke(); }
  });
  meshTex.wrapS = meshTex.wrapT = THREE.RepeatWrapping; meshTex.repeat.set(7, 7);
  const blobTex = still(128, 128, (g, w) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,0.5)'); gr.addColorStop(0.5, 'rgba(0,0,0,0.24)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });

  /* ---------------- materiały ---------------- */
  const std = o => new THREE.MeshStandardMaterial(o);
  const mat = {
    vc: std({ vertexColors: true, roughness: 0.5, metalness: 0.05 }),
    metal: std({ vertexColors: true, roughness: 0.3, metalness: 0.85 }),
    felt: std({ vertexColors: true, roughness: 1 }),
    oak: std({ map: oakTex, roughness: 0.5 }),
    walnut: std({ color: 0x6b4a33, roughness: 0.42 }),
    white: std({ color: 0xf0efea, roughness: 0.3 }),
    fabric: std({ color: 0x2b3039, roughness: 0.95 }),
    mesh: std({ map: meshTex, roughness: 0.8 }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    rack: std({ color: 0x111925, roughness: 0.4, metalness: 0.6 }),
    tint: std({ color: 0x0a1424, roughness: 0.05, metalness: 0.5, transparent: true, opacity: 0.3, depthWrite: false }),
    frost: std({ color: 0xf2f5f8, roughness: 0.6, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }),
    glass: M.glass || std({ color: 0xcfe0ee, roughness: 0.05, metalness: 0.25, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide }),
    carpet: std({ color: 0x3b4658, roughness: 1 }),
    booth: std({ color: 0x7a5640, roughness: 0.6 }),
    board: null,
    plant: ctx.PLANT_MAT || std({ vertexColors: true, roughness: 0.9, flatShading: true }),
  };
  if (!mobile && ctx.pbrTex) safe('pbr', () => {
    ctx.pbrTex(mat.walnut, 'smoked_walnut_veneer', { rx: 1.4, ry: 1, color: 0xe6cdb8, rough: 0.8, normal: 0.4 });
    ctx.pbrTex(mat.booth, 'smoked_walnut_veneer', { rx: 1, ry: 2, color: 0xd8bca6, rough: 0.8, normal: 0.5 });
    ctx.pbrTex(mat.carpet, 'Carpet012', { rx: 3, ry: 3.5, color: 0x8794aa, rough: 1 });
  });
  // kolory HDR (> 1) dla świecących elementów — łapie je bloom
  const HDR = { blue: [0.35, 1.0, 3.0], cyan: [0.4, 2.0, 2.6], green: [0.3, 2.4, 0.8], amber: [2.6, 1.6, 0.3], off: [0.05, 0.06, 0.08], warm: [2.0, 1.85, 1.55], cool: [1.5, 1.7, 2.1], lamp: [2.3, 2.0, 1.5] };

  /* ---------------- żywe ekrany ---------------- */
  const MONO = 'Menlo, Consolas, "DejaVu Sans Mono", "Courier New", monospace';
  const SANS = 'Inter, "Helvetica Neue", Arial, sans-serif';
  const CODE = [
    'import torch', 'import torch.nn.functional as F', 'from transformers import AutoModel, AutoTokenizer', 'from cpnt.data import AIActCorpus, RiskLabels', '',
    '# Art. 6 ust. 2 — systemy wysokiego ryzyka (Załącznik III)', 'RISK = {"unacceptable": 0, "high": 1, "limited": 2, "minimal": 3}', '',
    'class RiskClassifier(torch.nn.Module):', '    def __init__(self, base="herbert-large", n_cls=4):', '        super().__init__()',
    '        self.enc = AutoModel.from_pretrained(base)', '        self.drop = torch.nn.Dropout(0.1)', '        self.head = torch.nn.Linear(self.enc.config.hidden_size, n_cls)', '',
    '    def forward(self, ids, mask):', '        h = self.enc(ids, attention_mask=mask).last_hidden_state', '        return self.head(self.drop(h[:, 0]))', '',
    'def train_epoch(model, loader, opt, sched, log):', '    model.train(); total = 0.0', '    for step, batch in enumerate(loader):',
    '        logits = model(batch["ids"], batch["mask"])', '        loss = F.cross_entropy(logits, batch["label"], weight=W)', '        loss.backward()',
    '        torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)', '        opt.step(); sched.step(); opt.zero_grad()', '        total += loss.item()',
    '        if step % 50 == 0:', '            log.info(f"step {step} loss {loss.item():.4f}")', '    return total / len(loader)', '',
    '@torch.no_grad()', 'def evaluate(model, loader):', '    preds, gold = [], []', '    for batch in loader:', '        out = model(batch["ids"], batch["mask"]).argmax(-1)',
    '        preds += out.tolist(); gold += batch["label"].tolist()', '    return f1_score(gold, preds, average="macro")', '',
    'def bias_report(model, groups):', '    # równość szans między grupami (art. 10 ust. 2 lit. f)', '    rates = {g: tpr(model, d) for g, d in groups.items()}',
    '    gap = max(rates.values()) - min(rates.values())', '    assert gap < 0.05, f"bias gap {gap:.3f}"', '    return rates', '',
  ];
  const DIFF = [
    [' ', 'def test_bias_gender(model, eval_set):'], [' ', '    groups = split_by(eval_set, "gender")'], ['-', '    assert gap(model, groups) < 0.1'],
    ['+', '    rates = bias_report(model, groups)'], ['+', '    assert max_gap(rates) < 0.05'], ['+', '    log_to_registry("bias", rates)'], [' ', ''],
    [' ', 'def test_logging_art12(model):'], ['+', '    ev = model.predict(sample, trace=True)'], ['+', '    assert ev.audit_id is not None'], ['+', '    assert ev.timestamp and ev.model_version'],
    [' ', ''], [' ', 'def test_human_oversight(app):'], ['-', '    app.auto_decide = True'], ['+', '    app.auto_decide = False  # art. 14'], ['+', '    assert app.requires_review(risk="high")'], [' ', ''],
  ];
  const FILES = ['▾ cpnt-lab', '  ▸ data', '  ▸ configs', '  train.py', '  eval.py', '  risk_head.py', '  bias_tests.py', '  model_card.md', '  README.md'];
  const KW = new Set(['import', 'from', 'as', 'class', 'def', 'return', 'for', 'in', 'if', 'else', 'elif', 'with', 'not', 'and', 'or', 'None', 'True', 'False', 'self', 'lambda', 'assert', 'while', 'pass', 'is']);
  const TH = {
    dark: { bg: '#1e1f24', side: '#18191d', gut: '#5b6070', txt: '#d4d4d4', kw: '#c586c0', str: '#ce9178', num: '#b5cea8', com: '#6a9955', fn: '#dcdcaa', cls: '#4ec9b0', bar: '#2b2d33', sel: 'rgba(90,130,210,0.22)', status: '#007acc' },
    light: { bg: '#ffffff', side: '#f3f3f3', gut: '#9aa0aa', txt: '#1f1f1f', kw: '#0000ff', str: '#a31515', num: '#098658', com: '#008000', fn: '#795e26', cls: '#267f99', bar: '#e8e8e8', sel: 'rgba(0,90,200,0.10)', status: '#2c6fd1' },
  };
  const TOK = /(#.*$|"[^"]*"?|'[^']*'?|\b\d[\d_.e-]*\b|[A-Za-z_]\w*|\s+|.)/g;
  function codeLine(g, s, x, y, cw, T) {
    TOK.lastIndex = 0; let m;
    while ((m = TOK.exec(s)) !== null) {
      const tk = m[0]; if (!tk.length) { TOK.lastIndex++; continue; }
      let c = T.txt;
      if (tk[0] === '#') c = T.com; else if (tk[0] === '"' || tk[0] === "'") c = T.str; else if (/^\d/.test(tk)) c = T.num;
      else if (KW.has(tk)) c = T.kw; else if (/^[A-Z]/.test(tk)) c = T.cls; else if (/^[a-z_]/i.test(tk) && s[TOK.lastIndex] === '(') c = T.fn;
      if (tk.trim()) { g.fillStyle = c; g.fillText(tk, x, y); }
      x += tk.length * cw;
    }
  }
  function drawCode(g, x, y, w, h, st, theme) {
    const T = TH[theme]; clip(g, x, y, w, h);
    g.fillStyle = T.bg; g.fillRect(x, y, w, h);
    const fs = Math.max(6, Math.round(h / 25)), lh = Math.round(fs * 1.4), sfs = Math.max(6, fs - 1);
    g.textBaseline = 'top';
    const side = Math.round(w * 0.17), tabH = Math.round(lh * 1.5), stH = Math.round(lh * 1.1);
    g.fillStyle = T.side; g.fillRect(x, y, side, h);
    g.font = `${sfs}px ${SANS}`;
    FILES.forEach((f, i) => {
      const yy = y + tabH + i * lh; if (yy > y + h - stH - lh) return;
      if (i === st.file) { g.fillStyle = T.sel; g.fillRect(x, yy - 2, side, lh); }
      g.fillStyle = i === st.file ? T.txt : T.gut; g.fillText(f, x + 4, yy);
    });
    g.fillStyle = T.bar; g.fillRect(x + side, y, w - side, tabH);
    g.fillStyle = T.bg; g.fillRect(x + side, y, Math.min(w * 0.3, fs * 13), tabH);
    g.fillStyle = T.txt; g.fillText(FILES[st.file].trim(), x + side + 8, y + (tabH - sfs) / 2);
    g.font = `${fs}px ${MONO}`;
    const cw = g.measureText('M').width || fs * 0.6;
    const gx = x + side + 4, tx = gx + cw * 4.5, rows = Math.max(3, Math.floor((h - tabH - stH - 6) / lh)); st.rows = rows;
    for (let r = 0; r < rows; r++) {
      const li = st.off + r, s = CODE[li % CODE.length], yy = y + tabH + 4 + r * lh;
      if (r === st.row) { g.fillStyle = T.sel; g.fillRect(x + side, yy - 1, w - side, lh); }
      g.fillStyle = T.gut; g.fillText(String((li % 900) + 1).padStart(3, ' '), gx, yy);
      const vis = r === st.row ? s.slice(0, st.col) : s;
      codeLine(g, vis, tx, yy, cw, T);
      if (r === st.row && st.blink) { g.fillStyle = T.txt; g.fillRect(tx + vis.length * cw + 1, yy, Math.max(1, cw * 0.18), fs + 1); }
    }
    const mw = Math.round(w * 0.06), mmx = x + w - mw;
    g.fillStyle = 'rgba(128,128,128,0.08)'; g.fillRect(mmx, y + tabH, mw, h - tabH - stH);
    for (let r = 0; r < 70; r++) {
      const s = CODE[(st.off + r) % CODE.length], ind = s.length - s.trimStart().length;
      g.fillStyle = s.trim().startsWith('#') ? T.com : T.gut; g.fillRect(mmx + 3 + ind * 0.5, y + tabH + 3 + r * (h / 140), Math.min(mw - 6, s.trim().length * 0.5), Math.max(1, h / 280));
    }
    g.fillStyle = T.status; g.fillRect(x, y + h - stH, w, stH);
    g.fillStyle = '#ffffff'; g.font = `${sfs}px ${SANS}`;
    g.fillText(`⎇ main   ✓ 0  ⚠ 2      Ln ${st.off + st.row + 1}, Col ${st.col + 1}      Python 3.11      UTF-8`, x + 6, y + h - stH + (stH - sfs) / 2);
    g.restore();
  }
  function stepCode(st) {
    st.blink = !st.blink;
    if (R() < 0.15) return;
    const s = CODE[(st.off + st.row) % CODE.length];
    st.col += 1 + Math.floor(R() * 4);
    if (st.col >= s.length) { st.col = 0; st.row++; if (st.row > (st.rows || 16) - 4) { st.row--; st.off++; } }
    if (R() < 0.01) st.file = 3 + Math.floor(R() * 5);
  }
  const codeState = () => ({ off: Math.floor(R() * CODE.length), row: 3 + Math.floor(R() * 6), col: 0, file: 3 + Math.floor(R() * 4), blink: true });

  function drawLoss(g, x, y, w, h, st, opt = {}) {
    clip(g, x, y, w, h);
    g.fillStyle = opt.bg || '#101318'; g.fillRect(x, y, w, h);
    const fs = Math.max(6, Math.round(Math.min(h / 18, w / 26)));
    g.textBaseline = 'top';
    g.font = `600 ${fs}px ${SANS}`; g.fillStyle = '#e6e9ef'; g.fillText(opt.title || `run: lex-herbert-ft-${pad2(st.run)}`, x + fs, y + fs * 0.6);
    g.font = `${Math.round(fs * 0.85)}px ${SANS}`;
    g.fillStyle = '#4ea1ff'; g.fillRect(x + fs, y + fs * 2.25, fs * 0.9, fs * 0.25); g.fillStyle = '#8b93a3'; g.fillText('train', x + fs * 2.2, y + fs * 1.9);
    g.fillStyle = '#ffa94d'; g.fillRect(x + fs * 5.2, y + fs * 2.25, fs * 0.9, fs * 0.25); g.fillStyle = '#8b93a3'; g.fillText('val', x + fs * 6.4, y + fs * 1.9);
    const px = x + fs * 3.2, py = y + fs * 3.6, pw = w - fs * 4.4, ph = h - fs * 6.4;
    g.strokeStyle = 'rgba(255,255,255,0.07)'; g.lineWidth = 1;
    for (let i = 0; i <= 4; i++) { const yy = py + (ph * i) / 4; g.beginPath(); g.moveTo(px, yy); g.lineTo(px + pw, yy); g.stroke(); g.fillStyle = '#6c7486'; g.fillText((3 - i * 0.75).toFixed(2), x + fs * 0.4, yy - fs * 0.45); }
    for (let i = 0; i <= 6; i++) { const xx = px + (pw * i) / 6; g.beginPath(); g.moveTo(xx, py); g.lineTo(xx, py + ph); g.stroke(); }
    const plot = (arr, color, lw, every = 1) => {
      if (arr.length < 2) return; g.strokeStyle = color; g.lineWidth = lw; g.beginPath();
      arr.forEach((v, i) => { const xx = px + (pw * i * every) / (st.max - 1), yy = py + ph * (1 - clamp(v, 0, 3) / 3); i ? g.lineTo(xx, yy) : g.moveTo(xx, yy); }); g.stroke();
    };
    plot(st.tr, 'rgba(78,161,255,0.45)', Math.max(1, h / 260));
    const sm = []; let a = st.tr[0] || 0; st.tr.forEach(v => { a = a * 0.8 + v * 0.2; sm.push(a); }); plot(sm, '#4ea1ff', Math.max(1.2, h / 170));
    plot(st.va, '#ffa94d', Math.max(1.2, h / 170), 4);
    if (st.tr.length) { const i = st.tr.length - 1, xx = px + (pw * i) / (st.max - 1), yy = py + ph * (1 - clamp(sm[i], 0, 3) / 3); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(xx, yy, Math.max(2, fs * 0.25), 0, 6.3); g.fill(); }
    const last = sm.length ? sm[sm.length - 1] : 0, lv = st.va.length ? st.va[st.va.length - 1] : 0;
    g.font = `${Math.round(fs * 0.9)}px ${MONO}`; g.fillStyle = '#aab2c0';
    g.fillText(`step ${st.step}  loss ${last.toFixed(4)}  val ${lv.toFixed(4)}  lr 2.0e-5`, x + fs, y + h - fs * 1.8);
    g.restore();
  }
  function stepLoss(st) {
    const i = st.tr.length; st.step += 25 + Math.floor(R() * 10);
    const base = 0.28 + 2.35 * Math.exp(-i / 34);
    st.tr.push(base + (R() - 0.5) * 0.18 * (0.4 + base));
    if (i % 4 === 0) st.va.push(base + 0.07 + (R() - 0.5) * 0.05);
    if (st.tr.length >= st.max) { st.tr = []; st.va = []; st.run++; st.step = 0; }
  }
  const lossState = (n = 60) => { const st = { tr: [], va: [], step: 0, run: 3 + Math.floor(R() * 9), max: 170 }; for (let i = 0; i < n; i++) stepLoss(st); return st; };

  function termLine(st) {
    st.step += 50; if (st.step >= 4000) { st.step = 0; st.ep++; }
    const s = st.clock, ts = `${pad2(14 + (Math.floor(s / 3600) % 8))}:${pad2(Math.floor(s / 60) % 60)}:${pad2(s % 60)}`;
    const r = R(), grey = '#6b7280', W = '#d0d6e0', T = [`[${ts}] `, grey];
    if (r < 0.5) return [T, ['train ', '#7dcfff'], [`ep ${st.ep}/20 step ${st.step}/4000 `, W], [`loss ${(0.3 + R() * 0.25).toFixed(4)} `, '#e0af68'], [`${1650 + Math.floor(R() * 300)} tok/s`, grey]];
    if (r < 0.66) { const p = st.step / 4000, n = 18, f = Math.round(p * n); return [T, ['█'.repeat(f), '#5fd38d'], ['░'.repeat(n - f), '#2f3542'], [` ${Math.round(p * 100)}%  ${st.step}/4000`, W]]; }
    if (r < 0.8) return [T, ['INFO ', '#7aa2f7'], [`eval/f1_macro=${(0.9 + R() * 0.06).toFixed(3)} eval/acc=${(0.92 + R() * 0.05).toFixed(3)}`, W]];
    if (r < 0.88) return [T, ['WARN ', '#e0af68'], [`grad_norm=${(1 + R()).toFixed(2)} (clipped to 1.0)`, W]];
    if (r < 0.95) return [T, ['CKPT ', '#bb9af7'], [`saved ckpt/ep${st.ep}_step${st.step}.pt (1.3 GB)`, W]];
    return [T, ['GPU  ', '#5fd38d'], [`util ${88 + Math.floor(R() * 11)}%  mem 71.2/80 GB  ${62 + Math.floor(R() * 9)}°C`, W]];
  }
  function drawTerm(g, x, y, w, h, st) {
    clip(g, x, y, w, h);
    g.fillStyle = '#0b0d10'; g.fillRect(x, y, w, h);
    const fs = Math.max(6, Math.round(h / 24)), lh = Math.round(fs * 1.35), bar = Math.round(lh * 1.3);
    g.fillStyle = '#1c1f26'; g.fillRect(x, y, w, bar);
    ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(x + fs * (1 + i * 1.2), y + bar / 2, fs * 0.35, 0, 6.3); g.fill(); });
    g.textBaseline = 'top'; g.fillStyle = '#9aa3b2'; g.font = `${fs}px ${SANS}`; g.fillText(st.title, x + fs * 4.6, y + (bar - fs) / 2);
    g.font = `${fs}px ${MONO}`; const cw = g.measureText('M').width || fs * 0.6;
    const rows = Math.max(2, Math.floor((h - bar - 4) / lh));
    const L = st.lines.slice(Math.max(0, st.lines.length - (rows - 1)));
    L.forEach((segs, r) => { let xx = x + 6; const yy = y + bar + 3 + r * lh; for (const [t, c] of segs) { g.fillStyle = c; g.fillText(t, xx, yy); xx += t.length * cw; } });
    const yy = y + bar + 3 + L.length * lh;
    g.fillStyle = '#5fd38d'; g.fillText('lab@gpu-03', x + 6, yy); g.fillStyle = '#7aa2f7'; g.fillText(':~/cpnt-lab$', x + 6 + 10 * cw, yy);
    if (st.blink) { g.fillStyle = '#d0d6e0'; g.fillRect(x + 6 + 23 * cw, yy, cw, fs); }
    g.restore();
  }
  function stepTerm(st) { st.blink = !st.blink; st.clock += 1 + Math.floor(R() * 3); if (R() < 0.75) { st.lines.push(termLine(st)); if (st.lines.length > 80) st.lines.splice(0, 30); } }
  const termState = title => { const st = { lines: [], step: Math.floor(R() * 60) * 50, ep: 3 + Math.floor(R() * 8), clock: Math.floor(R() * 20000), blink: true, title }; for (let i = 0; i < 30; i++) st.lines.push(termLine(st)); return st; };

  function gauge(g, cx, cy, r, v, max, color, label, fs) {
    g.lineWidth = r * 0.22; g.lineCap = 'round';
    g.strokeStyle = 'rgba(255,255,255,0.08)'; g.beginPath(); g.arc(cx, cy, r, PI * 0.75, PI * 2.25); g.stroke();
    g.strokeStyle = color; g.beginPath(); g.arc(cx, cy, r, PI * 0.75, PI * 0.75 + PI * 1.5 * clamp(v / max, 0, 1)); g.stroke();
    g.textAlign = 'center'; g.fillStyle = '#ffffff'; g.font = `600 ${Math.round(fs * 1.25)}px ${SANS}`; g.fillText(label, cx, cy - fs * 0.6); g.textAlign = 'left'; g.lineCap = 'butt';
  }
  function spark(g, x, y, w, h, arr, lo, hi, color, lw) {
    if (arr.length < 2) return; g.strokeStyle = color; g.lineWidth = lw; g.beginPath();
    arr.forEach((v, i) => { const xx = x + (w * i) / (arr.length - 1), yy = y + h * (1 - clamp((v - lo) / (hi - lo), 0, 1)); i ? g.lineTo(xx, yy) : g.moveTo(xx, yy); }); g.stroke();
  }
  function drawDash(g, x, y, w, h, st) {
    clip(g, x, y, w, h);
    g.fillStyle = '#0e1116'; g.fillRect(x, y, w, h);
    const fs = Math.max(6, Math.round(Math.min(h / 22, w / 34)));
    g.textBaseline = 'top'; g.font = `600 ${fs}px ${SANS}`; g.fillStyle = '#e6e9ef'; g.fillText('Monitoring · klaster lab-gpu', x + fs, y + fs * 0.7);
    g.fillStyle = st.blink ? '#3ddc84' : '#1f6b45'; g.beginPath(); g.arc(x + w - fs * 5.6, y + fs * 1.25, fs * 0.32, 0, 6.3); g.fill();
    g.font = `${fs}px ${SANS}`; g.fillStyle = '#9aa3b2'; g.fillText('na żywo', x + w - fs * 5, y + fs * 0.7);
    const top = y + fs * 2.4, cw = (w - fs * 1.5) / 3, ch = (h - fs * 3) / 2;
    const tile = (i, title) => { const tx = x + fs * 0.5 + (i % 3) * cw, ty = top + Math.floor(i / 3) * ch; g.fillStyle = '#161a21'; rr(g, tx + 2, ty + 2, cw - 4, ch - 4, fs * 0.4); g.fill(); g.fillStyle = '#8b93a3'; g.font = `${Math.round(fs * 0.8)}px ${SANS}`; g.fillText(title, tx + fs * 0.6, ty + fs * 0.5); return [tx, ty]; };
    let [tx, ty] = tile(0, 'GPU util');
    gauge(g, tx + cw / 2, ty + ch * 0.6, Math.min(cw, ch) * 0.28, st.util, 100, '#4ea1ff', `${Math.round(st.util)}%`, fs);
    [tx, ty] = tile(1, 'Temperatura');
    gauge(g, tx + cw / 2, ty + ch * 0.6, Math.min(cw, ch) * 0.28, st.temp, 90, st.temp > 72 ? '#ffa94d' : '#3ddc84', `${Math.round(st.temp)}°C`, fs);
    [tx, ty] = tile(2, 'Tokeny / s');
    g.fillStyle = '#ffffff'; g.font = `600 ${Math.round(fs * 1.4)}px ${SANS}`; g.fillText(`${st.tps[st.tps.length - 1].toFixed(2)} M`, tx + fs * 0.6, ty + fs * 1.6);
    spark(g, tx + fs * 0.6, ty + ch * 0.55, cw - fs * 1.4, ch * 0.35, st.tps, 1.4, 2.1, '#3ddc84', Math.max(1, fs / 7));
    [tx, ty] = tile(3, 'Pamięć GPU (8×)');
    st.vram.forEach((v, i) => { const bw = (cw - fs * 1.6) / 8, bh = (ch - fs * 2.6) * v / 100, bx = tx + fs * 0.6 + i * bw, by = ty + ch - fs * 0.8 - bh; g.fillStyle = v > 90 ? '#ffa94d' : '#7aa2f7'; g.fillRect(bx, by, bw * 0.7, bh); });
    [tx, ty] = tile(4, 'Kolejka zadań');
    const jobs = [['ft-ryzyko-07', 'RUN', '#3ddc84'], ['eval-bias-v3', 'RUN', '#3ddc84'], ['dpia-gen-2', 'WAIT', '#8b93a3'], ['red-team-14', 'DONE', '#4ea1ff']];
    g.font = `${Math.round(fs * 0.8)}px ${MONO}`;
    jobs.forEach(([n, s, c], i) => { const yy = ty + fs * 1.7 + i * fs * 1.15; if (yy > ty + ch - fs) return; g.fillStyle = '#c9d1dc'; g.fillText(n, tx + fs * 0.6, yy); g.fillStyle = c; g.fillText(s, tx + cw - fs * 3.2, yy); });
    [tx, ty] = tile(5, 'F1 (walidacja)');
    g.fillStyle = '#ffffff'; g.font = `600 ${Math.round(fs * 1.4)}px ${SANS}`; g.fillText(st.f1[st.f1.length - 1].toFixed(3), tx + fs * 0.6, ty + fs * 1.6);
    spark(g, tx + fs * 0.6, ty + ch * 0.55, cw - fs * 1.4, ch * 0.35, st.f1, 0.8, 0.97, '#ffa94d', Math.max(1, fs / 7));
    g.restore();
  }
  function stepDash(st) {
    st.blink = !st.blink; st.util = clamp(st.util + (R() - 0.5) * 5, 78, 99); st.temp = clamp(st.temp + (R() - 0.5) * 1.6, 58, 76);
    st.tps.push(clamp(st.tps[st.tps.length - 1] + (R() - 0.5) * 0.12, 1.45, 2.05)); if (st.tps.length > 40) st.tps.shift();
    if (R() < 0.3) { st.f1.push(clamp(st.f1[st.f1.length - 1] + (R() - 0.35) * 0.008, 0.82, 0.96)); if (st.f1.length > 30) st.f1.shift(); }
    st.vram = st.vram.map(v => clamp(v + (R() - 0.5) * 4, 55, 97));
  }
  const dashState = () => { const st = { util: 92, temp: 66, tps: [1.8], f1: [0.86], vram: Array.from({ length: 8 }, () => 70 + R() * 20), blink: true }; for (let i = 0; i < 40; i++) stepDash(st); return st; };

  function drawNotebook(g, x, y, w, h, st) {
    clip(g, x, y, w, h);
    g.fillStyle = '#ffffff'; g.fillRect(x, y, w, h);
    const fs = Math.max(6, Math.round(h / 24)), lh = Math.round(fs * 1.35);
    g.textBaseline = 'top'; g.fillStyle = '#f5f5f5'; g.fillRect(x, y, w, lh * 1.6);
    g.fillStyle = '#f37626'; g.font = `600 ${fs}px ${SANS}`; g.fillText('jupyter', x + fs * 0.6, y + lh * 0.3); g.fillStyle = '#333'; g.font = `${fs}px ${SANS}`; g.fillText('ewaluacja_ryzyka.ipynb', x + fs * 5, y + lh * 0.3);
    const cell = (cy, n, lines, active) => {
      g.fillStyle = '#303f9f'; g.font = `${Math.round(fs * 0.85)}px ${MONO}`; g.fillText(`In [${n}]:`, x + fs * 0.4, cy + 3);
      const bx = x + fs * 4.6, bw = w - fs * 5.2, bh = lines.length * lh + 6;
      g.fillStyle = '#f7f7f7'; g.fillRect(bx, cy, bw, bh); g.strokeStyle = active ? '#42a5f5' : '#e0e0e0'; g.lineWidth = active ? 2 : 1; g.strokeRect(bx, cy, bw, bh);
      g.font = `${Math.round(fs * 0.9)}px ${MONO}`; const cw = g.measureText('M').width || fs * 0.55;
      lines.forEach((l, i) => codeLine(g, l, bx + 5, cy + 3 + i * lh, cw, TH.light)); return cy + bh;
    };
    let cy = cell(y + lh * 2, 14, ['cm = confusion_matrix(gold, preds)', 'plot_heatmap(cm, labels=RISK)', 'per_class_f1(gold, preds)'], false) + lh * 0.5;
    const cls = ['Niedop.', 'Wysokie', 'Ogranicz.', 'Minim.'], hx = x + fs * 9.5, hs = Math.min((h - (cy - y) - lh * 4) / 4, (w * 0.42) / 4);
    g.font = `${Math.round(fs * 0.75)}px ${SANS}`;
    for (let i = 0; i < 4; i++) {
      g.fillStyle = '#555'; g.fillText(cls[i], x + fs * 4.6, cy + i * hs + hs * 0.35);
      for (let j = 0; j < 4; j++) { const v = st.cm[i][j]; g.fillStyle = `rgba(30,90,180,${0.08 + v * 0.9})`; g.fillRect(hx + j * hs, cy + i * hs, hs - 1, hs - 1); g.fillStyle = v > 0.5 ? '#fff' : '#234'; g.fillText(Math.round(v * 100), hx + j * hs + hs * 0.25, cy + i * hs + hs * 0.35); }
    }
    const bx0 = hx + hs * 4 + fs * 2, bw = (x + w - fs) - bx0;
    st.f1.forEach((v, i) => { const by = cy + i * hs + hs * 0.2; g.fillStyle = '#eceff4'; g.fillRect(bx0, by, bw, hs * 0.55); g.fillStyle = ['#c0563b', '#d6a84e', '#7aa6c2', '#6f8f5e'][i]; g.fillRect(bx0, by, bw * v, hs * 0.55); });
    cy += hs * 4 + lh * 0.6;
    const line = 'report = compliance_check(model, annex="III")';
    cell(cy, 15, [line.slice(0, st.col) + (st.blink ? '▍' : '')], true);
    g.restore();
  }
  function stepNotebook(st) {
    st.blink = !st.blink; st.col = (st.col + 1 + Math.floor(R() * 3)) % 60;
    if (R() < 0.3) { const i = Math.floor(R() * 4), j = Math.floor(R() * 4); st.cm[i][j] = clamp(st.cm[i][j] + (R() - 0.5) * 0.05, 0, 1); }
    st.f1 = st.f1.map(v => clamp(v + (R() - 0.5) * 0.01, 0.7, 0.98));
  }
  const nbState = () => ({ col: 10, blink: true, cm: [[0.92, 0.06, 0.02, 0], [0.04, 0.88, 0.07, 0.01], [0.01, 0.09, 0.84, 0.06], [0, 0.02, 0.08, 0.9]], f1: [0.91, 0.86, 0.83, 0.93] });

  function drawDiff(g, x, y, w, h, st) {
    clip(g, x, y, w, h);
    g.fillStyle = '#ffffff'; g.fillRect(x, y, w, h);
    const fs = Math.max(6, Math.round(h / 25)), lh = Math.round(fs * 1.4);
    g.textBaseline = 'top'; g.fillStyle = '#f6f8fa'; g.fillRect(x, y, w, lh * 2.6);
    g.fillStyle = '#1f2328'; g.font = `600 ${fs}px ${SANS}`; g.fillText('PR #482 · Testy stronniczości i logowania (art. 12)', x + fs * 0.6, y + lh * 0.25);
    g.fillStyle = '#1f883d'; rr(g, x + fs * 0.6, y + lh * 1.3, fs * 3.6, lh * 1.05, fs * 0.5); g.fill(); g.fillStyle = '#fff'; g.font = `${Math.round(fs * 0.85)}px ${SANS}`; g.fillText('Open', x + fs * 1.3, y + lh * 1.4);
    g.fillStyle = '#59636e'; g.fillText('3 recenzentów · 2 zatwierdzenia · CI ✓', x + fs * 5, y + lh * 1.4);
    let yy = y + lh * 2.8;
    g.fillStyle = '#f6f8fa'; g.fillRect(x, yy, w, lh * 1.2); g.fillStyle = '#1f2328'; g.font = `600 ${Math.round(fs * 0.9)}px ${MONO}`; g.fillText('tests/test_compliance.py', x + fs * 0.6, yy + 2);
    g.fillStyle = '#1f883d'; g.fillText('+38', x + w - fs * 6, yy + 2); g.fillStyle = '#cf222e'; g.fillText('−6', x + w - fs * 3, yy + 2);
    yy += lh * 1.3; g.font = `${Math.round(fs * 0.9)}px ${MONO}`; const cw = g.measureText('M').width || fs * 0.55;
    const rows = Math.floor((y + h - yy) / lh);
    for (let r = 0; r < rows; r++) {
      const [k, s] = DIFF[(st.off + r) % DIFF.length], ly = yy + r * lh;
      g.fillStyle = k === '+' ? '#e6ffec' : k === '-' ? '#ffebe9' : '#ffffff'; g.fillRect(x, ly, w, lh);
      g.fillStyle = '#8c959f'; g.fillText(String(40 + ((st.off + r) % 200)).padStart(3, ' '), x + 2, ly + 2);
      g.fillStyle = k === '+' ? '#1f883d' : k === '-' ? '#cf222e' : '#8c959f'; g.fillText(k, x + cw * 4.2, ly + 2);
      codeLine(g, s, x + cw * 5.6, ly + 2, cw, TH.light);
    }
    g.restore();
  }
  function stepDiff(st) { if (R() < 0.12) st.off = (st.off + 1) % DIFF.length; }

  // tekstury monitorów: 0 kod (ciemny), 1 strata, 2 terminal, 3 dashboard, 4 notatnik, 5 przegląd PR, 6 ultrawide IDE, 7 ultrawide metryki
  const live = [];
  const addLive = (w, h, draw, step, every) => { const s = surf(w, h); const L = { s, draw: () => draw(s.g, s.w, s.h), step, every: every * (mobile ? 1.8 : 1), acc: R() * every }; safe('ekran', () => { L.draw(); s.t.needsUpdate = true; }); live.push(L); return s.t; };
  const SCR = [];
  safe('tekstury ekranów', () => {
    const c0 = codeState(), l1 = lossState(), t2 = termState('ssh gpu-node-03 — python train.py'), d3 = dashState(), n4 = nbState(), p5 = { off: 0 };
    const c6 = codeState(), t6 = termState('zsh — eval.py --suite ai-act'), l7 = lossState(90), d7 = dashState();
    SCR[0] = addLive(512, 320, (g, w, h) => drawCode(g, 0, 0, w, h, c0, 'dark'), () => stepCode(c0), 0.22);
    SCR[1] = addLive(512, 320, (g, w, h) => drawLoss(g, 0, 0, w, h, l1), () => stepLoss(l1), 0.28);
    SCR[2] = addLive(512, 320, (g, w, h) => drawTerm(g, 0, 0, w, h, t2), () => stepTerm(t2), 0.2);
    SCR[3] = addLive(512, 320, (g, w, h) => drawDash(g, 0, 0, w, h, d3), () => stepDash(d3), 0.3);
    SCR[4] = addLive(512, 320, (g, w, h) => drawNotebook(g, 0, 0, w, h, n4), () => stepNotebook(n4), 0.26);
    SCR[5] = addLive(512, 320, (g, w, h) => drawDiff(g, 0, 0, w, h, p5), () => stepDiff(p5), 0.4);
    SCR[6] = addLive(768, 320, (g, w, h) => { drawCode(g, 0, 0, Math.round(w * 0.6), h, c6, 'dark'); drawTerm(g, Math.round(w * 0.6), 0, w - Math.round(w * 0.6), h, t6); }, () => { stepCode(c6); stepTerm(t6); }, 0.22);
    SCR[7] = addLive(768, 320, (g, w, h) => { drawLoss(g, 0, 0, Math.round(w * 0.5), h, l7); drawDash(g, Math.round(w * 0.5), 0, w - Math.round(w * 0.5), h, d7); }, () => { stepLoss(l7); stepDash(d7); }, 0.3);
  });
  const scrMat = SCR.map(t => new THREE.MeshBasicMaterial({ map: t, toneMapped: false, color: 0xe2e2e2 }));
  const scrM = i => scrMat[i] || scrMat[0] || mat.glow;

  /* ---------------- elementy wyposażenia ---------------- */
  function screenPlane(k, tex, w, h, x, y, z, G, crop) {
    const g = new THREE.PlaneGeometry(w, h);
    if (crop) { const uv = g.attributes.uv, ox = R() < 0.5 ? 0 : 0.14, oy = R() < 0.5 ? 0 : 0.12; for (let i = 0; i < uv.count; i++) uv.setXY(i, ox + uv.getX(i) * 0.86, oy + uv.getY(i) * 0.88); }
    k.put(scrM(tex), g, x, y, z, G);
  }
  // monitor w ramie biurka F (osoba w (0,0) patrzy w +z); ekran zwrócony do osoby
  function monitor(k, F, mx, mz, yc, w, h, tex, stand) {
    const yaw = Math.atan2(-mx, 0.1 - mz), G = sub(F, mx, mz, yaw);
    k.box(mat.vc, w + 0.018, h + 0.018, 0.02, 0, yc, -0.01, G, { c: 0x141518 });
    k.box(mat.vc, w * 0.55, h * 0.55, 0.035, 0, yc, -0.036, G, { c: 0x1b1d21 });
    if (stand) {
      const nh = yc - h * 0.3 - 0.755;
      k.box(mat.metal, 0.05, nh, 0.025, 0, 0.755 + nh / 2, -0.07, G, { c: 0xb9bdc4 });
      k.box(mat.metal, 0.24, 0.012, 0.17, 0, 0.761, -0.06, G, { c: 0xb9bdc4 });
    }
    screenPlane(k, tex, w, h, 0, yc, 0.0015, G, true);
  }
  function laptop(k, F, lx, lz, tex, y = 0.755) {
    if (!ctx.LAPTOP) return;
    const G = sub(F, lx, lz, Math.atan2(-lx, -lz), y);
    k.put(mat.vc, ctx.LAPTOP.clone(), 0, 0, 0, G);
    const p = new THREE.PlaneGeometry(0.31, 0.19); p.translate(0, 0.11, 0.0068); p.rotateX(-0.3); p.translate(0, 0.012, -0.12);
    k.put(scrM(tex), p, 0, 0, 0, G);
  }
  const headGeo = safe('słuchawki', () => {
    const L = [col(new THREE.TorusGeometry(0.075, 0.01, 6, 14, PI), 0x1c1e22)];
    for (const s of [-1, 1]) L.push(col(new THREE.CylinderGeometry(0.038, 0.038, 0.028, 12).rotateZ(PI / 2).translate(s * 0.075, 0, 0), 0x2a2d33));
    const g = merge(L.map(prep)); g.rotateX(-PI / 2 + 0.2); return g;
  });
  const leafCols = [0x4f7a4a, 0x5f8f55, 0x3f6b45, 0x77a065, 0x2f5a3a];
  function deskPlant(k, F, x, z, y = 0.755) {
    k.cyl(mat.vc, 0.058, 0.046, 0.1, x, y + 0.05, z, F, { c: pick([0xf2efe8, 0xb46e4b, 0x3a3f47]), seg: 12 });
    k.cyl(mat.vc, 0.052, 0.052, 0.01, x, y + 0.095, z, F, { c: 0x3a2a1c, seg: 10 });
    for (let i = 0; i < 5; i++) { const a = i * 1.3 + R(), d = 0.02 + R() * 0.03; k.put(mat.plant, new THREE.IcosahedronGeometry(0.04 + R() * 0.025, 0), x + Math.cos(a) * d, y + 0.13 + R() * 0.07, z + Math.sin(a) * d, F, { c: pick(leafCols) }); }
  }
  function deskLamp(k, F, x, z) {
    const base = V(x, 0.765, z), p1 = V(x, 1.17, z - 0.1), p2 = V(x - 0.04, 1.2, z - 0.42);
    k.cyl(mat.metal, 0.06, 0.065, 0.02, x, 0.765, z, F, { c: 0x2a2d33, seg: 14 });
    k.rod(mat.metal, base, p1, 0.016, F, { c: 0x2a2d33 }); k.rod(mat.metal, p1, p2, 0.014, F, { c: 0x2a2d33 });
    k.box(mat.vc, 0.22, 0.022, 0.055, p2.x, p2.y, p2.z, F, { c: 0x1c1e22 });
    k.box(mat.glow, 0.2, 0.004, 0.035, p2.x, p2.y - 0.013, p2.z, F, { c: HDR.lamp });
  }
  const cupCols = [0xffffff, 0x0b305a, 0xd6a84e, 0x2f4a3a, 0xe9e2d4, 0x9a4f6e];
  function cup(k, F, x, z, y = 0.755) {
    if (!ctx.CUP) return;
    k.put(mat.vc, ctx.CUP.clone(), x, y, z, F, { c: pick(cupCols) });
    if (R() < 0.6) k.cyl(mat.vc, 0.036, 0.036, 0.003, x, y + 0.092, z, F, { c: 0x3b2414, seg: 10 });
  }

  // krzesło biurowe: pięcioramienna podstawa na kółkach, podnośnik gazowy, siatkowe oparcie, podłokietniki
  function chair(k, x, z, ry, o = {}) {
    const F = frame(x, z, ry), baseC = o.alu ? 0xb7bcc4 : 0x23262b, blk = 0x1b1d21;
    for (let i = 0; i < 5; i++) {
      const a = i * 1.2566 + 0.3, sx = Math.sin(a), cz = Math.cos(a);
      k.box(mat.metal, 0.045, 0.03, 0.3, sx * 0.15, 0.085, cz * 0.15, F, { ry: a, c: baseC });
      k.cyl(mat.vc, 0.025, 0.025, 0.032, sx * 0.3, 0.03, cz * 0.3, F, { rz: PI / 2, ry: a, seg: 6, c: 0x111214 });
    }
    k.cyl(mat.metal, 0.05, 0.06, 0.06, 0, 0.1, 0, F, { seg: 10, c: baseC });
    k.cyl(mat.vc, 0.034, 0.034, 0.13, 0, 0.19, 0, F, { seg: 8, c: 0x15161a });
    k.cyl(mat.metal, 0.022, 0.022, 0.2, 0, 0.33, 0, F, { seg: 8, c: 0xb7bcc4 });
    k.box(mat.vc, 0.22, 0.05, 0.24, 0, 0.42, 0, F, { c: blk });
    k.box(mat.fabric, 0.5, 0.075, 0.48, 0, 0.46, 0.01, F);
    k.box(mat.vc, 0.06, 0.34, 0.03, 0, 0.53, -0.26, F, { rx: -0.1, c: blk });
    const BT = -0.12;
    k.box(mat.mesh, 0.44, 0.5, 0.012, 0, 0.85, -0.29, F, { rx: BT });
    k.box(mat.vc, 0.48, 0.03, 0.03, 0, 1.11, -0.325, F, { rx: BT, c: blk });
    for (const s of [-1, 1]) k.box(mat.vc, 0.03, 0.55, 0.03, s * 0.235, 0.85, -0.29, F, { rx: BT, c: blk });
    k.box(mat.vc, 0.42, 0.045, 0.02, 0, 0.68, -0.27, F, { rx: BT, c: 0x2b2f36 });
    if (o.head) { k.box(mat.mesh, 0.28, 0.12, 0.03, 0, 1.22, -0.35, F, { rx: BT }); k.box(mat.vc, 0.03, 0.1, 0.02, 0, 1.14, -0.34, F, { c: blk }); }
    for (const s of [-1, 1]) {
      k.box(mat.vc, 0.03, 0.2, 0.04, s * 0.27, 0.57, -0.03, F, { c: blk });
      k.box(mat.vc, 0.07, 0.025, 0.24, s * 0.27, 0.68, 0.0, F, { c: 0x15161a });
    }
  }

  /* ---------------- stanowiska ---------------- */
  const blobs = [];            // [x, z, sx, sz, ry]
  const seatedList = [];       // {x, z, ry}
  const typerSeats = [];
  const desks = [];
  const zr = (z0, n, step = 1.5) => Array.from({ length: n }, (_, i) => +(z0 - i * step).toFixed(2));
  const row = (x, zs, ry, opt) => zs.forEach(z => desks.push({ x, z, ry, ...opt }));
  // przy ścianie x = 31.9 (osoby patrzą w ścianę, monitory widać z kamery)
  row(30.6, mobile ? zr(-27.3, 8) : zr(-22.8, 12), PI / 2, { grp: 'W', top: mat.white });
  // wyspy dwustronne (ławki) z przegrodami z filcu
  if (!mobile) { row(26.3, zr(-23.4, 4), PI / 2, { grp: 'I2', div: 0x2d3a4f, top: mat.oak }); row(28.5, zr(-23.4, 4), -PI / 2, { grp: 'I2', top: mat.oak }); }
  row(26.3, zr(-35.7, 3), PI / 2, { grp: 'I1', div: 0x9c7a3c, top: mat.white }); row(28.5, zr(-35.7, 3), -PI / 2, { grp: 'I1', top: mat.white });
  if (!mobile) { row(6.2, zr(-25.6, 4), PI / 2, { grp: 'L1', div: 0x4a5260, top: mat.walnut }); row(8.4, zr(-25.6, 4), -PI / 2, { grp: 'L1', top: mat.walnut }); }
  row(10.4, zr(-25.6, 4), PI / 2, { grp: 'L2', div: 0x2f4f55, top: mat.oak }); row(12.6, zr(-25.6, 4), -PI / 2, { grp: 'L2', top: mat.oak });
  const TYPERS = mobile ? [[30.6, -33.3]] : [[30.6, -33.3], [26.3, -35.7], [12.6, -27.1]];
  const FORCE = [[30.6, -30.3]];   // przy nim stoi kierownik zespołu
  const same = (d, [x, z]) => Math.abs(d.x - x) < 0.01 && Math.abs(d.z - z) < 0.01;

  section('stanowiska', k => {
    for (const d of desks) {
      const F = frame(d.x, d.z, d.ry), Wd = 1.5, dark = 0x1f2228;
      const typer = TYPERS.some(p => same(d, p)), occ = typer || FORCE.some(p => same(d, p)) || R() < (mobile ? 0.55 : 0.62);
      d.kind = d.grp === 'W' ? (Math.abs(Math.round((d.z + 22.8) / 1.5)) % 3 === 1 ? 'ultra' : 'dual') : pick(['dual', 'dual', 'dual', 'ultra', 'single']);
      k.box(d.top, Wd - 0.02, 0.028, 0.78, 0, 0.741, 0.7, F);
      for (const s of [-1, 1]) {
        const lx = s * (Wd / 2 - 0.09);
        k.box(mat.metal, 0.05, 0.03, 0.72, lx, 0.015, 0.7, F, { c: dark });
        k.box(mat.metal, 0.05, 0.69, 0.05, lx, 0.375, 0.7, F, { c: dark });
        k.box(mat.metal, 0.04, 0.03, 0.66, lx, 0.712, 0.7, F, { c: dark });
      }
      k.box(mat.metal, Wd - 0.24, 0.05, 0.035, 0, 0.69, 0.98, F, { c: dark });
      k.box(mat.vc, Wd - 0.4, 0.06, 0.13, 0, 0.62, 0.99, F, { c: 0x2a2d33 });
      if (d.div) k.box(mat.felt, Wd - 0.03, 0.42, 0.03, 0, 0.965, 1.093, F, { c: d.div });
      blobs.push([d.x + Math.sin(d.ry) * 0.7, d.z + Math.cos(d.ry) * 0.7, 1.7, 1.1, d.ry]);
      // monitory
      if (d.kind === 'dual') {
        k.cyl(mat.metal, 0.016, 0.016, 0.56, 0, 1.03, 1.02, F, { c: 0xb9bdc4, seg: 10 });
        k.box(mat.metal, 0.1, 0.012, 0.1, 0, 0.761, 1.02, F, { c: 0xb9bdc4 });
        const tA = pick([0, 0, 4, 5, 2]), tB = pick([1, 1, 2, 3, 3]);
        for (const s of [-1, 1]) { k.box(mat.metal, 0.26, 0.025, 0.025, s * 0.13, 1.1, 1.0, F, { c: 0xb9bdc4 }); monitor(k, F, s * 0.285, 0.935, 1.1, 0.54, 0.31, s < 0 ? tA : tB, false); }
      } else if (d.kind === 'ultra') {
        monitor(k, F, 0, 0.96, 1.06, 0.82, 0.35, pick([6, 7]), true);
        laptop(k, F, 0.56, 0.66, pick([1, 2, 3, 4]));
      } else {
        monitor(k, F, 0.12, 0.95, 1.08, 0.6, 0.34, pick([0, 1, 3, 4, 5]), true);
        laptop(k, F, -0.6, 0.8, pick([0, 2, 5]));
      }
      // klawiatura, mysz, drobiazgi (prawa ręka osoby to −x w ramie biurka)
      const light = d.top === mat.white, kb = light ? [0xe4e6ea, 0xf6f7f9] : [0x2a2d33, 0x3b3f47];
      k.box(mat.vc, 0.44, 0.016, 0.14, 0.04, 0.763, 0.5, F, { c: kb[0] });
      k.box(mat.vc, 0.42, 0.006, 0.12, 0.04, 0.774, 0.5, F, { c: kb[1] });
      k.box(mat.vc, 0.26, 0.003, 0.22, -0.34, 0.7565, 0.52, F, { c: 0x1a1c20 });
      k.put(mat.vc, new THREE.SphereGeometry(0.03, 7, 4).scale(0.62, 0.36, 1), -0.34, 0.765, 0.53, F, { c: light ? 0xe9ebee : 0x23262b });
      k.put(mat.vc, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0.04, 0.766, 0.575), V(0.07, 0.758, 0.78), V(0.0, 0.758, 0.97), V(-0.03, 0.7, 1.085)]), 10, 0.0035, 4), 0, 0, 0, F, { c: 0x2a2c30 });
      const cupRight = d.kind === 'ultra' ? true : d.kind === 'single' ? false : R() < 0.5;
      if (R() < 0.75) cup(k, F, cupRight ? -0.6 : 0.5, cupRight ? 0.66 : 0.48);
      if (d.kind === 'dual' && R() < 0.55) {
        k.box(mat.vc, 0.18, 0.014, 0.25, 0.42, 0.762, 0.74, F, { ry: 0.2, c: pick([0x0b305a, 0x8a1f2b, 0x2f4a3a, 0x1f2430, 0xd6a84e]) });
        k.put(mat.vc, new THREE.CylinderGeometry(0.005, 0.005, 0.14, 5), 0.44, 0.773, 0.7, F, { rz: PI / 2, ry: 0.6, c: 0x0b305a });
      } else if (R() < 0.4) for (let p = 0; p < 3; p++) k.box(mat.vc, 0.21, 0.003, 0.297, 0.42 + p * 0.01, 0.758 + p * 0.004, 0.76, F, { ry: (R() - 0.5) * 0.4, c: 0xfbfaf6 });
      if (headGeo && R() < 0.35) k.put(mat.vc, headGeo.clone(), cupRight ? 0.6 : -0.56, 0.79, 0.86, F, { ry: R() * 0.8 });
      if (R() < 0.3) deskLamp(k, F, 0.64, 1.0); else if (R() < 0.4) deskPlant(k, F, 0.64, 1.0);
      if (R() < 0.25) deskPlant(k, F, -0.64, 1.0);
      if (!cupRight && d.kind === 'dual' && R() < 0.2) { k.cyl(mat.metal, 0.032, 0.032, 0.22, -0.6, 0.865, 0.62, F, { c: 0x9fb4c8, seg: 12 }); k.cyl(mat.vc, 0.022, 0.022, 0.03, -0.6, 0.99, 0.62, F, { c: 0x1c1e22, seg: 10 }); }
      if (R() < 0.35) { k.box(mat.vc, 0.2, 0.44, 0.44, 0.47, 0.24, 0.72, F, { c: 0x1a1c21 }); k.box(mat.glow, 0.008, 0.34, 0.006, 0.4, 0.26, 0.497, F, { c: pick([HDR.blue, HDR.cyan]) }); }
      // krzesło (zajęte: przysunięte; wolne: odsunięte i obrócone)
      const off = occ ? 0.06 : -0.2 - R() * 0.15, jit = occ ? (R() - 0.5) * 0.1 : (R() - 0.5) * 1.0;
      const cx = d.x + Math.sin(d.ry) * off, cz = d.z + Math.cos(d.ry) * off;
      chair(k, cx, cz, d.ry + jit, { alu: R() < 0.35, head: R() < 0.3 });
      blobs.push([cx, cz, 0.85, 0.85, 0]);
      if (occ) (typer ? typerSeats : seatedList).push({ x: d.x, z: d.z, ry: d.ry + (R() - 0.5) * 0.1 });
    }
  });

  /* ---------------- instalacje pod sufitem, światło, kable ---------------- */
  section('instalacje', k => {
    // korytka kablowe (drabinkowe) na wysokości 6.5 m, z wieszakami do stropu
    const tray = (x0, z0, x1, z1, y = 6.5) => {
      const alongZ = Math.abs(z1 - z0) > Math.abs(x1 - x0), L = alongZ ? Math.abs(z1 - z0) : Math.abs(x1 - x0);
      const F = frame((x0 + x1) / 2, (z0 + z1) / 2, alongZ ? 0 : PI / 2, y);
      for (const s of [-1, 1]) k.box(mat.metal, 0.02, 0.07, L, s * 0.15, 0, 0, F, { c: 0x9aa1aa });
      for (let t = -L / 2 + 0.15; t < L / 2; t += 0.3) k.box(mat.metal, 0.3, 0.012, 0.025, 0, -0.03, t, F, { c: 0x8d949d });
      k.box(mat.vc, 0.2, 0.035, L, -0.03, -0.008, 0, F, { c: 0x23262b });
      k.box(mat.vc, 0.06, 0.03, L, 0.09, 0.005, 0, F, { c: 0x2f6fb0 });
      k.box(mat.vc, 0.05, 0.028, L, -0.1, 0.012, 0, F, { c: 0xd8b13a });
      for (let t = -L / 2 + 0.4; t < L / 2; t += 2.0) {
        for (const s of [-1, 1]) k.box(mat.metal, 0.008, 7.4 - y + 0.05, 0.008, s * 0.17, (7.4 - y) / 2 - 0.02, t, F, { c: 0x6f7680 });
        k.box(mat.metal, 0.38, 0.015, 0.03, 0, -0.045, t, F, { c: 0x6f7680 });
      }
    };
    tray(27.4, -22.4, 27.4, -41.2); tray(11.5, -23.6, 11.5, -41.2); tray(4.6, -41.35, 31.6, -41.35);
    if (!mobile) { tray(31.1, -21.8, 31.1, -41.2); tray(7.3, -23.6, 7.3, -41.2); }
    // pionowe wiązki kabli do szaf (poza ekranem ryzyka x 23.5..29.5)
    for (const [x, y0] of [[20.8, 2.1], [29.62, 2.2]]) { k.box(mat.vc, 0.12, 6.47 - y0, 0.08, x, (6.47 + y0) / 2, -41.35, null, { c: 0x1f2228 }); k.box(mat.vc, 0.04, 6.47 - y0, 0.085, x + 0.03, (6.47 + y0) / 2, -41.35, null, { c: 0x2f6fb0 }); }
    // słupki zasilające nad wyspami (od przegrody do korytka)
    const islands = [[27.4, -37.2], [11.5, -30.6]]; if (!mobile) islands.push([27.4, -25.65], [7.3, -30.6]);   // przy wyspach L słupek na dalszym końcu (poza kadrem kamery)
    for (const [x, z] of islands) { k.box(mat.metal, 0.07, 6.47 - 1.175, 0.05, x, (6.47 + 1.175) / 2, z, null, { c: 0xb9bdc4 }); k.box(mat.vc, 0.075, 0.12, 0.055, x, 1.3, z, null, { c: 0x1c1e22 }); }
    // liniowe lampy wiszące nad rzędami
    const pendant = (x, z, L) => {
      k.box(mat.vc, 0.09, 0.045, L, x, 2.68, z, null, { c: 0x2b2e34 });
      k.box(mat.glow, 0.07, 0.006, L - 0.04, x, 2.655, z, null, { c: HDR.warm });
      for (const s of [-1, 1]) k.box(mat.vc, 0.004, 7.4 - 2.7, 0.004, x, (7.4 + 2.7) / 2, z + s * (L / 2 - 0.15), null, { c: 0x3a3d44 });
    };
    for (let i = 0; i < 5; i++) { const z = -23.6 - i * 3.0; if (!mobile || (z < -26 && z > -38)) pendant(31.05, z, 2.7); }
    for (const z of [-35.9, -38.5]) pendant(27.4, z, 1.9);
    for (const z of [-26.2, -29.5]) pendant(11.5, z, 2.5);
    if (!mobile) { for (const z of [-24.0, -27.3]) pendant(27.4, z, 2.5); for (const z of [-26.2, -29.5]) pendant(7.3, z, 2.5); }
    // listwy LED pod sufitem wzdłuż ścian
    k.box(mat.glow, 0.035, 0.03, 21.8, 31.96, 7.33, -31.0, null, { c: HDR.cool });
    k.box(mat.glow, 27.7, 0.03, 0.035, 18.05, 7.33, -41.97, null, { c: HDR.cool });
    // osłony kabli na podłodze (guma z żółtymi brzegami)
    const cover = (x, z0, z1) => {
      const L = Math.abs(z1 - z0), z = (z0 + z1) / 2;
      k.box(mat.vc, 0.16, 0.014, L, x, 0.019, z, null, { c: 0x16181c });
      for (const s of [-1, 1]) k.box(mat.vc, 0.012, 0.015, L, x + s * 0.075, 0.019, z, null, { c: 0xd9b23a });
    };
    cover(24.2, -33.45, -40.8); cover(18, -32.6, -40.6); cover(11.5, -31.0, -36.3);
  });

  // baffle akustyczne (filc) — instancje, kolory z akcentami w złocie CPNT
  safe('baffle', () => {
    const pos = [];
    for (const x of [26.2, 26.8, 28.0, 28.6, 29.2, 29.8, 30.4]) for (const z of [-23.6, -27.0, -30.4, -33.8, -37.2]) pos.push([x, z]);
    for (const x of [5.3, 5.9, 6.5, 8.1, 8.7, 9.3, 9.9, 10.5, 12.3, 12.9]) for (const z of [-24.4, -27.8, -31.2]) if (!mobile || x > 9.5) pos.push([x, z]);
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.04, 0.9, 2.8), std({ color: 0xffffff, roughness: 1 }), pos.length);
    const d = new THREE.Object3D(), cc = new THREE.Color(), FC = [0x2d3a4f, 0x3b4352, 0x5a6270, 0x23324a, 0x2d3a4f, 0xb8893a];
    pos.forEach(([x, z], i) => { d.position.set(x, 6.45, z); d.updateMatrix(); im.setMatrixAt(i, d.matrix); im.setColorAt(i, cc.setHex(FC[Math.floor(R() * FC.length)])); });
    im.castShadow = false; im.receiveShadow = true; lab.add(im);
  });

  /* ---------------- klaster GPU (6 szaf z przeszklonymi drzwiami i chłodnym światłem) ---------------- */
  const GX = [24.85, 25.75, 26.65, 27.55, 28.45, 29.35], GZ = -41.35, GH = 2.2;
  section('klaster GPU', k => {
    const front = still(256, 640, (g, w, h) => {
      g.fillStyle = '#07090d'; g.fillRect(0, 0, w, h);
      for (let u = 0; u < 16; u++) {
        const y = 8 + u * 39, gr = g.createLinearGradient(0, y, 0, y + 34); gr.addColorStop(0, '#222934'); gr.addColorStop(1, '#151a22');
        g.fillStyle = gr; g.fillRect(10, y, w - 20, 34);
        g.fillStyle = '#0a0d12'; for (let vx = 60; vx < w - 30; vx += 7) for (let vy = y + 6; vy < y + 30; vy += 7) g.fillRect(vx, vy, 4, 4);
        g.fillStyle = u % 4 === 0 ? 'rgba(90,170,255,0.9)' : 'rgba(70,140,255,0.55)'; g.fillRect(14, y + 15, w - 28, 2);
        g.fillStyle = '#c9d1dc'; g.fillRect(16, y + 6, 30, 7);
        g.fillStyle = ['#4ea1ff', '#3ddc84', '#4ea1ff'][u % 3]; g.fillRect(20, y + 22, 5, 4); g.fillRect(30, y + 22, 5, 4);
      }
    });
    const frontMat = std({ map: front, emissiveMap: front, emissive: 0xffffff, emissiveIntensity: 0.75, roughness: 0.5 });
    for (const x of GX) {
      k.box(mat.rack, 0.86, GH, 0.9, x, GH / 2, GZ);
      k.put(frontMat, new THREE.PlaneGeometry(0.76, 2.02), x, 1.08, GZ + 0.452);
      k.put(mat.tint, new THREE.PlaneGeometry(0.8, 2.08), x, 1.1, GZ + 0.47);
      for (const s of [-1, 1]) k.box(mat.vc, 0.03, 2.12, 0.03, x + s * 0.41, 1.1, GZ + 0.465, null, { c: 0x0d1118 });
      for (const y of [0.05, 2.15]) k.box(mat.vc, 0.86, 0.04, 0.03, x, y, GZ + 0.465, null, { c: 0x0d1118 });
      k.box(mat.metal, 0.02, 0.26, 0.03, x + 0.33, 1.15, GZ + 0.49, null, { c: 0xb9bdc4 });
      for (const s of [-1, 1]) k.box(mat.glow, 0.012, 2.0, 0.012, x + s * 0.385, 1.1, GZ + 0.478, null, { c: HDR.blue });
      k.box(mat.glow, 0.8, 0.012, 0.012, x, 0.035, GZ + 0.478, null, { c: [0.25, 0.7, 2.4] });
      k.box(mat.vc, 0.7, 0.012, 0.6, x, GH + 0.006, GZ, null, { c: 0x0a0d12 });
    }
    const sign = still(1024, 64, (g, w, h) => {
      g.fillStyle = '#0b305a'; g.fillRect(0, 0, w, h); g.fillStyle = '#d6a84e'; g.fillRect(0, h - 4, w, 4);
      g.fillStyle = '#e8c27a'; g.font = `600 30px ${SANS}`; g.textBaseline = 'middle'; g.textAlign = 'center';
      g.fillText('KLASTER GPU  ·  6 WĘZŁÓW  ·  48 GPU  ·  CHŁODZENIE CIECZĄ', w / 2, h / 2);
    });
    k.put(new THREE.MeshBasicMaterial({ map: sign, toneMapped: false }), new THREE.PlaneGeometry(5.0, 0.31), 27.1, 2.46, -41.965);
  });
  // migające diody za szybą
  safe('diody GPU', () => {
    const n = GX.length * 16 * 3, im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.022, 0.009, 0.004), new THREE.MeshBasicMaterial({ toneMapped: false }), n);
    const LC = [HDR.blue, HDR.cyan, HDR.green, HDR.amber, HDR.off].map(c => new THREE.Color(c[0], c[1], c[2]));
    const d = new THREE.Object3D(); let i = 0;
    for (const x of GX) for (let u = 0; u < 16; u++) for (let c = 0; c < 3; c++) { d.position.set(x + 0.27 - c * 0.035, 2.09 - (8 + u * 39 + 24) / 640 * 2.02, GZ + 0.456); d.updateMatrix(); im.setMatrixAt(i, d.matrix); im.setColorAt(i, LC[Math.floor(R() * LC.length)]); i++; }
    lab.add(im);
    ticks.push((t, dt, nr) => { if (!nr) return; for (let q = 0; q < 10; q++) im.setColorAt(Math.floor(Math.random() * n), LC[Math.floor(Math.random() * LC.length)]); im.instanceColor.needsUpdate = true; });
  });

  /* ---------------- duże ekrany na ścianie z metrykami na żywo ---------------- */
  section('ekrany ścienne', k => {
    const wl = lossState(110), gpu = Array.from({ length: 48 }, () => 80 + R() * 18), ev = { feed: [], blink: true, t: 0 };
    const S1 = { blink: true };
    const t1 = addLive(1024, 576, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#071a33'); gr.addColorStop(1, '#0b2442'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      const s = w / 1024; g.save(); g.scale(s, s); const W = 1024, H = 576;
      g.textBaseline = 'top'; g.fillStyle = '#d6a84e'; g.font = `600 20px ${SANS}`; g.fillText('KLASTER GPU  ·  TRENING NA ŻYWO', 36, 26);
      g.fillStyle = '#ffffff'; g.font = '500 34px "Playfair Display", Georgia, serif'; g.fillText('lex-herbert-xl — klasyfikator ryzyka AI Act', 36, 54);
      g.fillStyle = S1.blink ? '#ff4d4d' : '#7a2020'; g.beginPath(); g.arc(W - 150, 40, 8, 0, 6.3); g.fill(); g.fillStyle = '#ffffff'; g.font = `600 18px ${SANS}`; g.fillText('NA ŻYWO', W - 134, 30);
      drawLoss(g, 36, 112, 600, 330, wl, { bg: 'rgba(3,10,22,0.75)', title: 'Strata (loss) — trening i walidacja' });
      g.fillStyle = 'rgba(3,10,22,0.75)'; g.fillRect(660, 112, 328, 330);
      g.fillStyle = '#e6e9ef'; g.font = `600 18px ${SANS}`; g.fillText('Obciążenie GPU (48)', 676, 124);
      gpu.forEach((v, i) => { const cx = 676 + (i % 8) * 38, cy = 160 + Math.floor(i / 8) * 44, q = clamp((v - 70) / 30, 0, 1); g.fillStyle = `rgb(${Math.round(40 + q * 200)},${Math.round(120 + q * 60)},${Math.round(255 - q * 180)})`; g.fillRect(cx, cy, 32, 36); g.fillStyle = 'rgba(0,0,0,0.55)'; g.font = `11px ${SANS}`; g.fillText(Math.round(v), cx + 7, cy + 12); });
      const stats = [['Krok', String(wl.step + 48000)], ['Strata', (wl.tr[wl.tr.length - 1] || 0).toFixed(3)], ['Tokeny/s', `${(1.7 + R() * 0.2).toFixed(2)} M`], ['Moc', `${(30 + R() * 3).toFixed(1)} kW`], ['ETA', '3 h 12 min']];
      stats.forEach(([a, b], i) => { const x = 36 + i * 192; g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(x, 462, 180, 84); g.fillStyle = '#8fa3bf'; g.font = `16px ${SANS}`; g.fillText(a, x + 14, 474); g.fillStyle = '#ffffff'; g.font = `600 28px ${SANS}`; g.fillText(b, x + 14, 500); });
      g.restore();
    }, () => { S1.blink = !S1.blink; stepLoss(wl); for (let q = 0; q < 6; q++) { const i = Math.floor(R() * 48); gpu[i] = clamp(gpu[i] + (R() - 0.5) * 12, 70, 100); } }, 0.45);
    const tests = [['Dokładność klasyfikacji', 0.94, '✓'], ['Odporność (adversarial)', 0.81, '✓'], ['Stronniczość — równość szans', 0.72, '⚠'], ['Karta modelu (art. 13)', 0.9, '✓'], ['Nadzór człowieka (art. 14)', 0.66, '⚠'], ['Rejestr zdarzeń (art. 12)', 0.97, '✓']];
    const FEED = ['eval: bias/gender gap 0.031', 'eval: robustness 0.81 (+0.02)', 'audyt: log 18 442 zdarzeń', 'test: prompt injection — 0 / 120', 'eval: F1 makro 0.903', 'DPIA: sekcja 4 zaktualizowana', 'red-team: 14 scenariuszy OK', 'model card v3 → przegląd prawny'];
    for (let i = 0; i < 8; i++) ev.feed.push(FEED[i]);
    const t2 = addLive(1024, 576, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#0a1d36'); gr.addColorStop(1, '#0f2a4c'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      const s = w / 1024; g.save(); g.scale(s, s);
      g.textBaseline = 'top'; g.fillStyle = '#d6a84e'; g.font = `600 20px ${SANS}`; g.fillText('EWALUACJA  ·  ZGODNOŚĆ Z AI ACT', 36, 26);
      g.fillStyle = '#ffffff'; g.font = '500 34px "Playfair Display", Georgia, serif'; g.fillText('System wysokiego ryzyka — testy przed wdrożeniem', 36, 54);
      tests.forEach(([n, v, st], i) => {
        const y = 124 + i * 62, vv = clamp(v + Math.sin(ev.t * 0.7 + i) * 0.01, 0, 1);
        g.fillStyle = '#c3d1e3'; g.font = `20px ${SANS}`; g.fillText(n, 36, y);
        g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(36, y + 28, 470, 14); g.fillStyle = st === '✓' ? '#6f8f5e' : '#d6a84e'; g.fillRect(36, y + 28, 470 * vv, 14);
        g.fillStyle = '#ffffff'; g.font = `600 20px ${SANS}`; g.fillText(`${Math.round(vv * 100)}%  ${st}`, 520, y + 18);
      });
      g.fillStyle = 'rgba(3,10,22,0.6)'; g.fillRect(640, 116, 348, 400);
      g.fillStyle = '#e6e9ef'; g.font = `600 18px ${SANS}`; g.fillText('Zdarzenia na żywo', 656, 128);
      g.font = `15px ${MONO}`; ev.feed.slice(-12).forEach((l, i) => { g.fillStyle = i === Math.min(11, ev.feed.length - 1) ? '#ffffff' : '#9fb0c6'; g.fillText(`› ${l}`, 656, 162 + i * 28); });
      g.fillStyle = '#d6a84e'; g.font = `600 22px ${SANS}`; g.fillText('Raport zgodności: 78%  ·  przegląd prawny w toku', 36, 520);
      g.restore();
    }, () => { ev.t += 1; if (R() < 0.35) { ev.feed.push(FEED[Math.floor(R() * FEED.length)]); if (ev.feed.length > 40) ev.feed.splice(0, 20); } }, 0.6);
    for (const [z, t] of [[-35.4, t1], [-26.6, t2]]) {
      k.box(mat.vc, 0.05, 1.8, 3.12, 31.955, 3.85, z, null, { c: 0x111316 });
      k.put(new THREE.MeshBasicMaterial({ map: t, toneMapped: false, color: 0xe8e8e8 }), new THREE.PlaneGeometry(3.0, 1.69), 31.925, 3.85, z, null, { ry: -PI / 2 });
    }
  });

  /* ---------------- tablica z diagramem + stand-up ---------------- */
  section('tablica', k => {
    const board = still(1536, 544, (g, w, h) => {
      const rnd = ctx.rng ? ctx.rng(77) : Math.random;
      const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#fbfcfc'); gr.addColorStop(1, '#edf1f2'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      const FONT = '"Marker Felt", "Comic Sans MS", "Segoe Print", "Chalkboard SE", cursive';
      const hand = (pts, c, lw) => { g.strokeStyle = c; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); pts.forEach(([px, py], i) => { const jx = px + (rnd() - 0.5) * 2.5, jy = py + (rnd() - 0.5) * 2.5; i ? g.lineTo(jx, jy) : g.moveTo(jx, jy); }); g.stroke(); };
      const box = (x, y, bw, bh, c) => hand([[x, y], [x + bw, y + 1], [x + bw - 1, y + bh], [x + 1, y + bh - 1], [x, y]], c, 4);
      const arrow = (x1, y1, x2, y2, c) => { hand([[x1, y1], [(x1 + x2) / 2, (y1 + y2) / 2 + 2], [x2, y2]], c, 4); const a = Math.atan2(y2 - y1, x2 - x1); hand([[x2 - 16 * Math.cos(a - 0.45), y2 - 16 * Math.sin(a - 0.45)], [x2, y2], [x2 - 16 * Math.cos(a + 0.45), y2 - 16 * Math.sin(a + 0.45)]], c, 4); };
      const txt = (s, x, y, size, c, rot = 0) => { g.save(); g.translate(x, y); g.rotate(rot); g.fillStyle = c; g.font = `${size}px ${FONT}`; g.fillText(s, 0, 0); g.restore(); };
      const BLUE = '#1f4fa0', RED = '#c0392b', BLK = '#22262b', GRN = '#1e7d4f';
      g.textBaseline = 'alphabetic';
      txt('Pipeline: klasyfikacja ryzyka (AI Act)', 40, 62, 40, BLK, -0.01); hand([[40, 76], [690, 80]], RED, 3);
      ['Korpus prawny', 'Tokenizacja', 'Encoder (HerBERT)', 'Głowica ryzyka', 'Raport + audyt'].forEach((s, i) => { const bx = 40 + i * 205, by = 112; box(bx, by, 178, 78, BLUE); txt(s, bx + 10, by + 48, 21, BLUE); if (i < 4) arrow(bx + 180, by + 39, bx + 203, by + 39, BLK); });
      const L = [[70, 3], [140, 4], [210, 4], [280, 2]], ny = (n, j) => 300 + (j - (n - 1) / 2) * 44;
      for (let l = 0; l < 3; l++) for (let a = 0; a < L[l][1]; a++) for (let b = 0; b < L[l + 1][1]; b++) hand([[L[l][0], ny(L[l][1], a)], [L[l + 1][0], ny(L[l + 1][1], b)]], 'rgba(34,38,43,0.45)', 1.5);
      L.forEach(([x, n]) => { for (let j = 0; j < n; j++) { g.strokeStyle = BLK; g.lineWidth = 3; g.beginPath(); g.arc(x, ny(n, j), 12, 0, 6.3); g.stroke(); } });
      txt('attention ×12', 110, 420, 24, BLK, 0.02);
      txt('L = −Σ y · log ŷ + λ‖θ‖²', 360, 262, 32, BLK);
      hand([[380, 470], [380, 300]], BLK, 3); hand([[380, 470], [700, 470]], BLK, 3);
      const cv = []; for (let i = 0; i <= 30; i++) { const x = 385 + i * 10; cv.push([x, 470 - 20 - 130 * Math.exp(-i / 7)]); } hand(cv, RED, 4);
      const cv2 = []; for (let i = 0; i <= 30; i++) { const x = 385 + i * 10; cv2.push([x, 470 - 34 - 120 * Math.exp(-i / 8) - (i > 18 ? -(i - 18) * 1.6 : 0)]); } hand(cv2, BLUE, 3);
      txt('val ↑ po ep. 18 → early stop', 520, 350, 22, RED, -0.04);
      const px = 760, py = 270; hand([[px + 150, py], [px + 300, py + 230], [px, py + 230], [px + 150, py]], BLK, 4);
      [['Niedopuszczalne', RED], ['Wysokie', '#a66900'], ['Ograniczone', BLUE], ['Minimalne', GRN]].forEach(([s, c], i) => { const yy = py + 50 + i * 52; hand([[px + 150 - (yy - py) * 0.652, yy + 6], [px + 150 + (yy - py) * 0.652, yy + 6]], 'rgba(34,38,43,0.5)', 2); txt(s, px + 312 - i * 10, yy, 22, c); });
      txt('art. 5 / 6 / 50', px + 40, py - 16, 22, BLK);
      [['#ffe66d', 'bias test', 'kobiety/mężczyźni'], ['#ff9fb2', 'RODO art. 22?', 'decyzje autom.'], ['#9ad0f5', 'eval v3 ✓', 'F1 0.90'], ['#b6e3a8', 'red-team', 'czw. 14:00'], ['#ffe66d', 'dataset v5', '+12k orzeczeń'], ['#ffc078', 'karta modelu', '(art. 13)']].forEach(([c, a, b], i) => {
        const nx = 1110 + (i % 3) * 140, nyy = 110 + Math.floor(i / 3) * 150, rot = (rnd() - 0.5) * 0.14;
        g.save(); g.translate(nx + 60, nyy + 60); g.rotate(rot); g.fillStyle = 'rgba(0,0,0,0.1)'; g.fillRect(-56, -52, 124, 120); g.fillStyle = c; g.fillRect(-60, -58, 120, 118);
        g.fillStyle = BLK; g.font = `19px ${FONT}`; g.fillText(a, -50, -22); g.font = `16px ${FONT}`; g.fillText(b, -50, 6); g.restore();
      });
      txt('Sprint 14 — audyt do 31.01', 1110, 470, 26, GRN, -0.02);
    });
    const bm = std({ map: board, roughness: 0.16, metalness: 0 });
    k.put(bm, new THREE.PlaneGeometry(4.4, 1.56), 14.85, 1.72, -41.95);
    k.box(mat.vc, 4.44, 1.6, 0.012, 14.85, 1.72, -41.962, null, { c: 0xdfe6e8 });
    for (const [dx, dy] of [[-2.1, 0.7], [2.1, 0.7], [-2.1, -0.7], [2.1, -0.7]]) k.cyl(mat.metal, 0.016, 0.016, 0.03, 14.85 + dx, 1.72 + dy, -41.94, null, { rx: PI / 2, c: 0xc9ccd1, seg: 10 });
    k.box(mat.metal, 1.2, 0.025, 0.07, 14.1, 0.92, -41.93, null, { c: 0xc9ccd1 });
    [0x1f4fa0, 0xc0392b, 0x22262b, 0x1e7d4f].forEach((c, i) => k.put(mat.vc, new THREE.CylinderGeometry(0.01, 0.01, 0.13, 6), 13.7 + i * 0.18, 0.945, -41.92, null, { rz: PI / 2, c }));
  });

  /* ---------------- kapsuła spotkań (szklana) i budka telefoniczna ---------------- */
  const podSeats = [];
  section('kapsuła', k => {
    const x0 = 4.35, x1 = 8.5, z0 = -37.0, z1 = -41.85, H = 2.6, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, fr = 0x1d2026;
    for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1], [(x0 + x1) / 2, z0], [7.5, z0], [x1, cz], [x0, cz]]) k.box(mat.vc, 0.05, H, 0.05, x, H / 2, z, null, { c: fr });
    for (const y of [0.03, H]) { k.box(mat.vc, x1 - x0, 0.06, 0.06, cx, y, z0, null, { c: fr }); for (const x of [x0, x1]) k.box(mat.vc, 0.06, 0.06, z0 - z1, x, y, cz, null, { c: fr }); }
    k.put(mat.glass, new THREE.PlaneGeometry(x1 - x0, H - 0.06), cx, H / 2, z0);
    for (const x of [x0, x1]) k.put(mat.glass, new THREE.PlaneGeometry(z0 - z1, H - 0.06), x, H / 2, cz, null, { ry: PI / 2 });
    k.put(mat.frost, new THREE.PlaneGeometry(x1 - x0, 0.3), cx, 1.15, z0 + 0.004);
    for (const x of [x0, x1]) k.put(mat.frost, new THREE.PlaneGeometry(z0 - z1, 0.3), x + (x === x0 ? -0.004 : 0.004), 1.15, cz, null, { ry: PI / 2 });
    k.box(mat.metal, 0.02, 0.5, 0.03, 7.4, 1.05, z0 + 0.03, null, { c: 0xc9ccd1 });
    k.box(mat.felt, x1 - x0 + 0.1, 0.1, z0 - z1 + 0.1, cx, H + 0.05, cz, null, { c: 0x2d3a4f });
    k.box(mat.glow, 2.4, 0.01, 1.2, 6.6, H - 0.04, -39.4, null, { c: [1.5, 1.45, 1.35] });
    k.box(mat.carpet, x1 - x0 - 0.06, 0.01, z0 - z1 - 0.06, cx, 0.017, cz);
    // stół i krzesła
    k.box(mat.oak, 1.8, 0.04, 0.9, 6.6, 0.74, -39.4);
    for (const s of [-1, 1]) { k.box(mat.metal, 0.06, 0.7, 0.06, 6.6 + s * 0.7, 0.37, -39.4, null, { c: 0x1f2228 }); k.box(mat.metal, 0.06, 0.03, 0.7, 6.6 + s * 0.7, 0.015, -39.4, null, { c: 0x1f2228 }); }
    blobs.push([6.6, -39.4, 2.2, 1.3, 0]);
    for (const [x, z, ry, occ] of [[6.0, -38.6, PI, true], [7.2, -38.6, PI, !mobile], [6.0, -40.2, 0, !mobile], [7.2, -40.2, 0.3, false]]) {
      const off = occ ? 0.06 : -0.15; chair(k, x + Math.sin(ry) * off, z + Math.cos(ry) * off, ry, { alu: true });
      blobs.push([x, z, 0.85, 0.85, 0]);
      if (occ) { podSeats.push({ x, z, ry }); laptop(k, frame(x, z, ry), 0, 0.55, pick([0, 1, 4, 5]), 0.76); }
      else cup(k, frame(x, z, ry), 0.15, 0.5, 0.76);
    }
    // ekran z wideorozmową
    const call = still(512, 288, (g, w, h) => {
      g.fillStyle = '#0d1117'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#c9d1d9'; g.font = `13px ${SANS}`; g.textBaseline = 'top'; g.fillText('Przegląd modelu z zespołem prawnym  ·  00:23:14', 10, 7);
      const P = [['#2b4a6f', 0xf1c9a5, '#2b1d14', '#c0563b', 'Anna · Kraków'], ['#3d3a52', 0xc68b62, '#111111', '#f1ece2', 'Marek · Bruksela'], ['#2f4a3a', 0xe6b48f, '#a0703f', '#0b305a', 'Ola · WPiA UW'], ['#4a3a2f', 0x8d5a3c, '#111111', '#6f8f5e', 'Tomasz · zespół ML']];
      P.forEach(([bg, skin, hair, shirt, name], i) => {
        const tx = 8 + (i % 2) * 250, ty = 28 + Math.floor(i / 2) * 124, tw = 246, th = 120;
        g.fillStyle = bg; g.fillRect(tx, ty, tw, th);
        g.fillStyle = shirt; g.beginPath(); g.ellipse(tx + tw / 2, ty + th + 10, 62, 48, 0, 0, 6.3); g.fill();
        g.fillStyle = '#' + skin.toString(16).padStart(6, '0'); g.beginPath(); g.arc(tx + tw / 2, ty + 55, 24, 0, 6.3); g.fill();
        g.fillStyle = hair; g.beginPath(); g.arc(tx + tw / 2, ty + 50, 25, PI, 0); g.fill();
        g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(tx + 6, ty + th - 22, 118, 16); g.fillStyle = '#fff'; g.font = `11px ${SANS}`; g.fillText(name, tx + 10, ty + th - 20);
        if (i === 1) { g.strokeStyle = '#d6a84e'; g.lineWidth = 3; g.strokeRect(tx + 1.5, ty + 1.5, tw - 3, th - 3); }
      });
      [['#3a3f47', 210], ['#3a3f47', 245], ['#e5484d', 280]].forEach(([c, x]) => { g.fillStyle = c; g.beginPath(); g.arc(x, h - 9, 7, 0, 6.3); g.fill(); });
    });
    k.box(mat.vc, 1.36, 0.8, 0.04, 6.6, 1.45, -41.83, null, { c: 0x111316 });
    k.put(new THREE.MeshBasicMaterial({ map: call, toneMapped: false, color: 0xe0e0e0 }), new THREE.PlaneGeometry(1.3, 0.73), 6.6, 1.45, -41.806);
  });
  section('budka', k => {
    const bx = 9.6, bz = -41.25;
    for (const s of [-1, 1]) k.box(mat.booth, 0.06, 2.3, 1.2, bx + s * 0.57, 1.15, bz);
    k.box(mat.felt, 1.08, 2.2, 0.04, bx, 1.12, -41.83, null, { c: 0x23324a });
    k.box(mat.booth, 1.22, 0.08, 1.22, bx, 2.34, bz);
    k.box(mat.glow, 0.6, 0.01, 0.6, bx, 2.29, bz, null, { c: [1.6, 1.5, 1.35] });
    k.put(mat.glass, new THREE.PlaneGeometry(1.08, 2.2), bx, 1.15, -40.65);
    for (const s of [-1, 1]) k.box(mat.vc, 0.04, 2.3, 0.05, bx + s * 0.54, 1.15, -40.65, null, { c: 0x1d2026 });
    k.box(mat.vc, 1.12, 0.05, 0.05, bx, 2.28, -40.65, null, { c: 0x1d2026 });
    k.box(mat.metal, 0.02, 0.4, 0.03, bx + 0.42, 1.1, -40.62, null, { c: 0xc9ccd1 });
    k.box(mat.oak, 0.7, 0.03, 0.3, bx, 1.02, -41.6);
    k.box(mat.felt, 1.1, 0.012, 1.1, bx, 0.018, bz, null, { c: 0x2a3446 });
  });

  /* ---------------- kącik robotyki ---------------- */
  let robot = null;
  section('robotyka', k => {
    const Ft = frame(11.5, -35.95, PI);   // ramię stołu: inżynier w (11.5, −35.95) patrzy w −z
    k.box(mat.vc, 1.8, 0.035, 0.85, 0.6, 0.742, 0.85, Ft, { c: 0xd7dbe0 });
    for (const [lx, lz] of [[-0.25, 0.47], [1.45, 0.47], [-0.25, 1.23], [1.45, 1.23]]) k.box(mat.metal, 0.045, 0.72, 0.045, lx, 0.36, lz, Ft, { c: 0xb7bcc4 });
    for (const lz of [0.47, 1.23]) k.box(mat.metal, 1.7, 0.04, 0.04, 0.6, 0.12, lz, Ft, { c: 0xb7bcc4 });
    blobs.push([10.9, -36.8, 2.0, 1.1, 0]);
    // taśma bezpieczeństwa na podłodze
    for (const [w, d, lx, lz] of [[2.4, 0.05, 0.6, 0.2], [2.4, 0.05, 0.6, 1.5], [0.05, 1.3, -0.6, 0.85], [0.05, 1.3, 1.8, 0.85]]) k.box(mat.vc, w, 0.004, d, lx, 0.015, lz, Ft, { c: 0xe8c23a });
    monitor(k, Ft, -0.05, 1.12, 1.1, 0.54, 0.31, 3, true);
    // drukarka 3D
    const P = V(1.38, 0.76, 1.08);
    k.box(mat.vc, 0.36, 0.04, 0.36, P.x, P.y + 0.02, P.z, Ft, { c: 0x1c1e22 });
    for (const [dx, dz] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) k.box(mat.vc, 0.025, 0.42, 0.025, P.x + dx, P.y + 0.23, P.z + dz, Ft, { c: 0x1c1e22 });
    k.box(mat.vc, 0.37, 0.03, 0.37, P.x, P.y + 0.45, P.z, Ft, { c: 0x1c1e22 });
    k.box(mat.glow, 0.05, 0.03, 0.05, P.x, P.y + 0.12, P.z, Ft, { c: [2.4, 1.1, 0.3] });
    k.box(mat.vc, 0.12, 0.06, 0.12, P.x, P.y + 0.07, P.z, Ft, { c: 0xe8742c });
    k.cyl(mat.vc, 0.09, 0.09, 0.06, P.x, P.y + 0.52, P.z + 0.05, Ft, { rx: PI / 2, c: 0x2f6fb0, seg: 16 });
    // klocki do chwytania i tablet
    [[0.45, 0.62, 0xc0563b], [0.6, 0.66, 0x2f6fb0], [0.98, 0.6, 0xd6a84e], [1.05, 0.72, 0x6f8f5e]].forEach(([lx, lz, c]) => k.box(mat.vc, 0.05, 0.05, 0.05, lx, 0.785, lz, Ft, { ry: R(), c }));
    k.box(mat.vc, 0.24, 0.01, 0.17, 0.2, 0.765, 0.58, Ft, { ry: 0.2, c: 0x1c1e22 });
    const rp = V(0.75, 0.76, 0.85).applyMatrix4(Ft);
    robot = rp;
  });
  safe('ramię robota', () => {
    if (!robot) return;
    const C = (rt, rb, h, x, y, z, c, o = {}) => { const g = col(new THREE.CylinderGeometry(rt, rb, h, 16), c); if (o.rz) g.rotateZ(o.rz); g.translate(x, y, z); return g; };
    const B = (w, h, d, x, y, z, c) => col(new THREE.BoxGeometry(w, h, d), c).translate(x, y, z);
    const link = (parent, geos, x, y, z) => { const grp = new THREE.Group(); grp.position.set(x, y, z); parent.add(grp); const m = new THREE.Mesh(merge(geos.map(prep)), mat.vc); m.castShadow = !mobile; grp.add(m); return grp; };
    const W = 0xeef0f2, O = 0xe8742c, D = 0x2a2d33;
    const root = new THREE.Group(); root.position.copy(robot); root.rotation.y = PI; lab.add(root);
    const base = link(root, [C(0.13, 0.14, 0.05, 0, 0.025, 0, D), C(0.1, 0.11, 0.05, 0, 0.075, 0, O)], 0, 0, 0);
    const turret = link(base, [C(0.085, 0.09, 0.12, 0, 0.06, 0, W), C(0.065, 0.065, 0.17, 0, 0.15, 0, D, { rz: PI / 2 })], 0, 0.1, 0);
    const shoulder = link(turret, [B(0.08, 0.34, 0.08, 0, 0.17, 0, W), B(0.086, 0.08, 0.086, 0, 0.06, 0, O), C(0.05, 0.05, 0.12, 0, 0.34, 0, D, { rz: PI / 2 })], 0, 0.15, 0);
    const elbow = link(shoulder, [B(0.065, 0.28, 0.065, 0, 0.14, 0, W), C(0.035, 0.035, 0.09, 0, 0.28, 0, D, { rz: PI / 2 })], 0, 0.34, 0);
    const wrist = link(elbow, [C(0.03, 0.03, 0.07, 0, 0.035, 0, D), B(0.1, 0.02, 0.04, 0, 0.075, 0, D)], 0, 0.28, 0);
    const fingers = [-1, 1].map(s => link(wrist, [B(0.012, 0.06, 0.03, 0, 0.03, 0, O)], s * 0.03, 0.085, 0));
    ticks.push((t, dt, nr) => {
      if (!nr) return;
      const c = t * 0.55;
      turret.rotation.y = Math.sin(c) * 1.0;
      shoulder.rotation.x = 0.55 + Math.sin(c * 2) * 0.25;
      elbow.rotation.x = 1.35 + Math.sin(c * 2 + 0.9) * 0.25;
      wrist.rotation.x = 1.0 - Math.sin(c * 2) * 0.2;
      const open = 0.022 + 0.014 * clamp(Math.sin(c * 2 + 0.4) * 3, -1, 1);
      fingers[0].position.x = -open; fingers[1].position.x = open;
    });
  });

  /* ---------------- stolik wysoki (kawa) ---------------- */
  section('stolik', k => {
    k.cyl(mat.white, 0.42, 0.42, 0.035, 6.4, 1.06, -34.0, null, { seg: 28 });
    k.cyl(mat.metal, 0.035, 0.035, 1.04, 6.4, 0.53, -34.0, null, { c: 0x2a2d33, seg: 10 });
    k.cyl(mat.metal, 0.28, 0.3, 0.02, 6.4, 0.015, -34.0, null, { c: 0x2a2d33, seg: 24 });
    blobs.push([6.4, -34.0, 0.9, 0.9, 0]);
    const F = frame(6.4, -34.0, 0); cup(k, F, -0.18, 0.05, 1.078); cup(k, F, 0.16, -0.1, 1.078);
    if (!mobile) cup(k, F, 0.05, 0.2, 1.078);
  });

  /* ---------------- zbuduj statykę ---------------- */
  safe('budowa', () => K.build(lab));

  // miękkie cienie kontaktowe (instancje)
  safe('cienie', () => {
    if (!blobs.length) return;
    const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-PI / 2);
    const im = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, toneMapped: false }), blobs.length);
    const d = new THREE.Object3D();
    blobs.forEach(([x, z, sx, sz, ry], i) => { d.position.set(x, 0.025, z); d.rotation.set(0, ry, 0); d.scale.set(sx, 1, sz); d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
    im.renderOrder = 1; im.castShadow = false; im.receiveShadow = false; lab.add(im);
  });

  /* ---------------- ludzie ---------------- */
  // siedzący przy biurkach i w kapsule: zapieczone pozy, instancje (kilka wariantów wyglądu)
  safe('siedzący', () => {
    const list = seatedList.concat(podSeats);
    if (!list.length || !ctx.bakePerson || !ctx.randomLook || !ctx.PERSON_MAT) return;
    const NV = mobile ? 3 : 6;
    const poses = [q => { q.sit(); q.type(0, 0); }, q => { q.sit(); q.arms[0].rotation.x = -0.78; q.elbows[0].rotation.x = -0.75; }, q => q.sit(), q => q.sitRelax()];
    const shirts = [0x2f5d8a, 0xf1ece2, 0x3b3f4a, 0x6f8f5e, 0x9a4f6e, 0x0b305a, 0xd98c5f, 0x7aa6c2, 0x4e7f7a];
    const groups = [], d = new THREE.Object3D();
    for (let v = 0; v < NV; v++) {
      const subl = list.filter((_, i) => i % NV === v); if (!subl.length) continue;
      const geo = ctx.bakePerson(ctx.randomLook(R, { bag: null, shirt: shirts[(v * 4) % shirts.length] }), poses[v % poses.length]);
      const im = new THREE.InstancedMesh(geo, ctx.PERSON_MAT, subl.length); im.castShadow = !mobile;
      const set = (i, p, yaw) => { d.position.set(p.x, 0.03, p.z); d.rotation.set(0, yaw, 0); d.updateMatrix(); im.setMatrixAt(i, d.matrix); };
      subl.forEach((p, i) => set(i, p, p.ry));
      lab.add(im); groups.push({ im, subl, set });
    }
    let acc = 0;
    ticks.push((t, dt, nr) => {
      if (!nr || (acc += dt) < 0.12) return; acc = 0;
      groups.forEach(({ im, subl, set }, v) => { subl.forEach((p, i) => set(i, p, p.ry + Math.sin(t * 0.45 + i * 1.7 + v) * 0.06)); im.instanceMatrix.needsUpdate = true; });
    });
  });
  // piszący (animowane ręce): figurki z przegubami usadzone przy biurkach
  safe('piszący', () => {
    if (!ctx.stand) return;
    const q = typerSeats.map(p => { const o = ctx.stand(p.x, p.z, p.ry, ctx.randomLook(R, { bag: null })); o.sit(); o.root.position.y = 0.03; return o; });
    ticks.push((t, dt, nr) => { if (nr) q.forEach((o, i) => o.type(t, i * 2.3)); });
  });
  // stojący: stand-up przy tablicy, kierownik przy stanowisku, robotyk, rozmowa przy kawie, serwisant, budka
  safe('stojący', () => {
    if (!ctx.stand) return;
    const actors = [];
    const who = (x, z, ry, extra, anim, act) => {
      const q = ctx.stand(x, z, ry, ctx.randomLook(R, { bag: null, ...extra }));
      if (anim !== null && ctx.animate) ctx.animate(q, anim);
      actors.push([q, act]); return q;
    };
    who(16.3, -41.0, -0.81, { shirt: 0xf1ece2, suit: 0x0b305a }, null, (q, t) => q.present(t));
    who(13.5, -39.3, 2.11, {}, 3, (q, t) => q.stand());
    who(14.7, -38.8, 2.51, {}, 6, (q, t) => q.talk(t, 4));
    if (!mobile) who(15.8, -39.0, 2.9, {}, 1, (q, t) => q.stand());
    who(11.5, -35.95, PI, {}, 7, (q, t) => q.stand());
    who(5.75, -34.0, PI / 2, {}, 5, (q, t) => q.talk(t, 2));
    if (!mobile) {
      who(29.8, -31.0, 1.13, { shirt: 0x0b305a }, 4, (q, t) => q.talk(t, 6));
      who(7.05, -34.0, -PI / 2, {}, 8, (q, t) => q.stand());
      who(28.6, -40.2, PI, { shirt: 0x3b3f4a }, 0, (q, t) => q.stand());
      who(9.6, -41.15, 0.15, {}, 2, (q, t) => q.talk(t, 9));
    }
    ticks.push((t, dt, nr) => { if (nr) for (const [q, act] of actors) act(q, t); });
  });
  // przechodzący przez pracownię (z laptopem / kubkiem): trasa wchodzi drzwiami z holu i wraca
  safe('przechodzący', () => {
    if (!ctx.stand || !ctx.makePath || !ctx.crowdIn) return;
    const pts = [[10.0, 0, -18.6], [10.0, 0, -23.4], [14.0, 0, -24.3], [22.6, 0, -25.0], [25.2, 0, -29.9], [28.4, 0, -32.1], [25.8, 0, -34.4], [21.6, 0, -35.9],
      [14.6, 0, -35.4], [14.1, 0, -32.6], [14.1, 0, -25.6], [11.3, 0, -23.6], [10.4, 0, -18.6], [10.0, 0, -18.6]];
    const path = ctx.makePath(pts), n = mobile ? 1 : 2;
    for (let i = 0; i < n; i++) {
      const q = ctx.stand(10, -18.6, PI, ctx.randomLook(R, { bag: null }));
      const item = i === 0
        ? new THREE.Mesh(col(new THREE.BoxGeometry(0.32, 0.02, 0.23), 0xc9ccd2), mat.vc)
        : new THREE.Mesh(ctx.CUP ? ctx.CUP.clone() : col(new THREE.CylinderGeometry(0.04, 0.035, 0.1, 12), 0xffffff), mat.vc);
      if (i === 0) { item.position.set(0.2, 1.0, 0.04); item.rotation.set(0, 0, 1.4); } else item.position.set(-0.24, 0.98, 0.16);
      q.root.add(item);
      ctx.crowdIn.push({ who: q, kind: 'path', p: path, v: 1.0 + i * 0.1, s: i * path.L * 0.5, hide: Infinity, ph: i * 2 });
      if (ctx.animate) ctx.animate(q, 10 + i);
    }
  });
  // rośliny w wolnych kątach
  safe('rośliny', () => {
    if (!ctx.addPlantIn) return;
    if (!mobile) ctx.addPlantIn('tree', 4.75, -32.3, 0.85);
    ctx.addPlantIn('leafy', 11.4, -41.3, 0.9);
  });

  /* ---------------- światła (bez cieni) ---------------- */
  safe('światła', () => {
    const blue = new THREE.PointLight(0x5c9dff, mobile ? 8 : 12, 7, 2); blue.position.set(27.1, 1.3, -39.4); lab.add(blue);
    if (!mobile) { const fill = new THREE.PointLight(0xfff0dc, 20, 12, 2); fill.position.set(28.6, 3.4, -31.5); lab.add(fill); }
  });

  /* ---------------- stare stanowiska z world.js w tym miejscu (zastąpione) ---------------- */
  // 4 kamienne biurka z granatowymi monitorami są w scalonych siatkach world.js — zwijamy tylko ich trójkąty;
  // krzesła i siedzące osoby przy nich (oraz ich modele dociągane asynchronicznie) ukrywamy po pozycji.
  safe('stare biurka', () => {
    const MATS = [M.stone, M.navy, M.screenOn].filter(Boolean);
    const boxes = [[6.8, 8.3, -37.95, -24.6], [28.25, 29.75, -37.95, -24.6]];
    const inBox = (x, y, z) => y < 1.6 && boxes.some(([a, b, c, d]) => x > a && x < b && z > c && z < d);
    for (const o of inside.children) {
      if (!o.isMesh || !MATS.includes(o.material) || !o.geometry || o.position.lengthSq() > 1e-8) continue;
      const g = o.geometry, p = g.attributes.position; if (!p) continue;
      const v = i => inBox(p.getX(i), p.getY(i), p.getZ(i));
      let n = 0;
      if (g.index) {
        const a = g.index.array;
        for (let i = 0; i + 2 < a.length; i += 3) if (v(a[i]) && v(a[i + 1]) && v(a[i + 2])) { a[i + 1] = a[i]; a[i + 2] = a[i]; n++; }
        if (n) g.index.needsUpdate = true;
      } else {
        for (let i = 0; i + 2 < p.count; i += 3) if (v(i) && v(i + 1) && v(i + 2)) { for (const j of [i + 1, i + 2]) p.setXYZ(j, p.getX(i), p.getY(i), p.getZ(i)); n++; }
        if (n) p.needsUpdate = true;
      }
    }
  });
  const OLD = [[6.7, -36.5], [6.7, -26], [29.8, -36.5], [29.8, -26]];
  const sweepOld = () => { for (const o of inside.children) { if (o === lab || !o.visible) continue; const p = o.position; if (OLD.some(([x, z]) => Math.abs(p.x - x) < 0.003 && Math.abs(p.z - z) < 0.003)) o.visible = false; } };
  safe('stare krzesła', sweepOld);
  { let acc = 0, total = 0; ticks.push((t, dt) => { if (total > 45) return; acc += dt; total += dt; if (acc > 1) { acc = 0; sweepOld(); } }); }

  /* ---------------- animacje ---------------- */
  ticks.push((t, dt, nr) => {
    if (!nr) return;
    for (const L of live) { L.acc += dt; if (L.acc >= L.every) { L.acc = 0; L.step(); L.draw(); L.s.t.needsUpdate = true; } }
  });
  if (ctx.onTick) ctx.onTick((t, dt, st) => {
    if (st && st.inside === false) return;
    const nr = near();
    for (const f of ticks) { try { f(t, dt, nr); } catch (e) { if (!f.err) { f.err = 1; warn('tick', e); } } }
  });
}
