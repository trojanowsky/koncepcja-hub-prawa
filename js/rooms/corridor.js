// Ściana w głębi holu (koniec korytarza między salą konferencyjną a pracownią AI, x −4..4, z ≈ −42):
// lamele z orzecha, duży ekran z planszami Centrum, rośliny, ławka i ludzie, którzy się zatrzymują.
export function build(ctx) {
  const { THREE, inside, Parts, M, mobile, walnut, canvasTex, drawScales, place, addPlantIn, stand, animate, sit, seated, blob, randomLook, RI } = ctx;
  const Z = -41.97, W = 7.8, H = 6.6;
  try {
    const P = new Parts();
    const felt = new THREE.MeshStandardMaterial({ color: 0x1c1a18, roughness: 1 });
    P.box(felt, W, H, 0.04, 0, H / 2, Z + 0.02);
    const n = mobile ? 34 : 58;
    for (let i = 0; i < n; i++) { const x = -W / 2 + 0.07 + (i * (W - 0.14)) / (n - 1); P.box(walnut, 0.07, H - 0.25, 0.06, x, H / 2, Z + 0.07); }
    P.box(M.gold, W, 0.03, 0.08, 0, 0.13, Z + 0.11); P.box(M.gold, W, 0.03, 0.08, 0, H - 0.1, Z + 0.11);
    // rama ekranu
    const SW = 5.0, SH = 2.82, SY = 3.35, SZ = Z + 0.16;
    P.box(M.woodDark, SW + 0.24, SH + 0.24, 0.08, 0, SY, SZ - 0.03);
    P.box(M.gold, SW + 0.3, 0.025, 0.1, 0, SY + SH / 2 + 0.13, SZ); P.box(M.gold, SW + 0.3, 0.025, 0.1, 0, SY - SH / 2 - 0.13, SZ);
    P.build(inside, { cast: false });
    // linie światła podświetlające lamele od dołu
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.2, 0.05), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.25, 0.8), toneMapped: false }));
    glow.position.set(0, 0.2, Z + 0.12); inside.add(glow);
    const wash = new THREE.PointLight(0xffd6a0, mobile ? 6 : 10, 7, 2); wash.position.set(0, 1.0, Z + 1.2); inside.add(wash);

    // ekran z planszami (przenikanie co kilka sekund, rysowane tylko przy zmianie)
    const slides = [
      g => { title(g, 'CENTRUM PRAWA NOWYCH TECHNOLOGII', 'Prawo. Technologia. Przyszłość.', 'Wydział Prawa i Administracji · Uniwersytet Warszawski'); },
      g => { stats(g); },
      g => { title(g, 'NAJBLIŻSZE WYDARZENIE · 12.02.2027', 'AI Act w praktyce', 'Seminarium dla działów prawnych, compliance i zespołów produktowych'); },
      g => { title(g, 'PARTNER TECHNOLOGICZNY', 'Code & Pepper', 'Od ponad 16 lat oprogramowanie dla finansów i ochrony zdrowia'); },
    ];
    const tex = canvasTex(1280, 720, () => {});
    const c = tex.image, g = c.getContext('2d');
    function bg(g) { const gr = g.createLinearGradient(0, 0, 1280, 720); gr.addColorStop(0, '#0d3866'); gr.addColorStop(1, '#061f3d'); g.fillStyle = gr; g.fillRect(0, 0, 1280, 720); g.strokeStyle = 'rgba(214,168,78,.5)'; g.lineWidth = 3; g.strokeRect(34, 34, 1212, 652); }
    function title(g, kick, big, sub) {
      bg(g); drawScales(g, 640, 190, 150, '#d6a84e'); g.textAlign = 'center';
      g.fillStyle = '#d6a84e'; g.font = '600 26px Inter, sans-serif'; g.letterSpacing = '6px'; g.fillText(kick, 643, 340); g.letterSpacing = '0px';
      g.fillStyle = '#ffffff'; g.font = '500 78px "Playfair Display", Georgia, serif'; g.fillText(big, 640, 450);
      g.fillStyle = '#c9d6e8'; g.font = 'italic 500 32px "Playfair Display", Georgia, serif'; g.fillText(sub, 640, 520);
    }
    function stats(g) {
      bg(g); g.textAlign = 'center'; g.fillStyle = '#d6a84e'; g.font = '600 26px Inter, sans-serif'; g.letterSpacing = '6px'; g.fillText('CENTRUM W LICZBACH', 643, 150); g.letterSpacing = '0px';
      [['150+', 'publikacji kierownika'], ['20+', 'ekspertów'], ['16+', 'lat partnera'], ['3', 'obszary działalności']].forEach(([v, l], i) => {
        const x = 220 + i * 280; g.fillStyle = '#ffffff'; g.font = '500 96px "Playfair Display", Georgia, serif'; g.fillText(v, x, 380);
        g.fillStyle = '#c9d6e8'; g.font = '400 26px Inter, sans-serif'; g.fillText(l, x, 440);
      });
      g.fillStyle = 'rgba(214,168,78,.8)'; g.fillRect(560, 520, 160, 3);
    }
    tex.userData.draw = (gg) => slides[0](gg);
    slides[0](g); tex.needsUpdate = true;
    if (document.fonts) document.fonts.ready.then(() => { slides[cur](g); tex.needsUpdate = true; });
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: new THREE.Color(0.92, 0.92, 0.92) }));
    scr.position.set(0, SY, SZ + 0.02); inside.add(scr);
    let cur = 0, last = 0;
    ctx.onTick((t, dt, st) => {
      if (!st.inside || t - last < 7) return;
      last = t; cur = (cur + 1) % slides.length; slides[cur](g); tex.userData.draw = gg => slides[cur](gg); tex.needsUpdate = true;
    });
  } catch (e) { console.warn('corridor: ściana', e); }

  // rośliny, ławka, ludzie
  try {
    addPlantIn('tree', -3.25, -41.1, 1.05); addPlantIn('tree', 3.25, -41.1, 1.0);
    if (!mobile) addPlantIn('leafy', -2.2, -41.35, 0.8);
    place(inside, 'modular_street_seating', { x: 0, z: -39.0, ry: Math.PI, hide: /^(seat_bench|suspended_support_02|connector_.*)$/, center: true, shadow: !mobile }).catch(() => {});
    blob(inside, 0, -39.0, 1.4);
    seated.push(sit(-0.55, -38.95, Math.PI, randomLook(RI, { bag: null }), -0.05));
    if (!mobile) seated.push(sit(0.6, -38.95, Math.PI, randomLook(RI, { bag: null }), -0.05));
    const viewers = [stand(-2.0, -38.2, Math.PI + 0.15), stand(2.1, -38.6, Math.PI - 0.2)];
    viewers.forEach((q, i) => animate(q, 20 + i));
    ctx.onTick((t, dt, st) => { if (st.inside) viewers.forEach((q, i) => (i ? q.talk(t, 40) : q.stand())); });
  } catch (e) { console.warn('corridor: wyposażenie', e); }
}
