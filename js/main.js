// Sterowanie stroną: przewijanie → kamera, panele, punkty, okna, asystent AI Act, dostępność.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const store = { get: k => { try { return localStorage.getItem(k); } catch (_) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} } };

const body = document.body;
const sections = $$('.scene');
const panels = sections.map(s => $('.panel', s));
const roomLinks = $$('.rooms a');
const mqMobile = matchMedia('(max-width: 820px)');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- ustawienia dostępności ---------- */
const prefs = { large: store.get('cpnt-large') === '1', hc: store.get('cpnt-hc') === '1', flat: store.get('cpnt-flat') === '1' };
document.documentElement.classList.toggle('large', prefs.large);
body.classList.toggle('hc', prefs.hc);
const a11yBtn = $('#a11y-btn'), a11yPanel = $('#a11y-panel');
a11yBtn.addEventListener('click', () => { const open = a11yPanel.hidden; a11yPanel.hidden = !open; a11yBtn.setAttribute('aria-expanded', open); });
document.addEventListener('click', e => { if (!a11yPanel.hidden && !a11yPanel.contains(e.target) && !a11yBtn.contains(e.target)) { a11yPanel.hidden = true; a11yBtn.setAttribute('aria-expanded', false); } });
$$('.a11y-opt').forEach(b => {
  const k = b.dataset.a11y; b.setAttribute('aria-pressed', prefs[k]);
  b.addEventListener('click', () => {
    prefs[k] = !prefs[k]; b.setAttribute('aria-pressed', prefs[k]); store.set('cpnt-' + k, prefs[k] ? '1' : '0');
    if (k === 'large') { document.documentElement.classList.toggle('large', prefs.large); layout(); }
    if (k === 'hc') body.classList.toggle('hc', prefs.hc);
    if (k === 'flat') prefs.flat ? goFlat() : go3D();
  });
});

/* ---------- okna (dialog) ---------- */
const modal = $('#modal'), modalBody = $('#modal-body');
// okna z historią: szczegóły otwierane z wnętrza okna mają przycisk „Wróć”
let modalStack = [];
function openModal(id, { back = false } = {}) {
  const tpl = document.getElementById(id); if (!tpl) return;
  if (!back) { if (modal.open && modalStack.length && modalStack[modalStack.length - 1] !== id) modalStack.push(id); else if (!modal.open) modalStack = [id]; }
  modalBody.replaceChildren(tpl.content.cloneNode(true));
  if (modalStack.length > 1) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'm-back'; b.textContent = '← Wróć';
    b.addEventListener('click', () => { modalStack.pop(); openModal(modalStack[modalStack.length - 1], { back: true }); });
    modalBody.prepend(b);
  }
  modalBody.scrollTop = 0;
  if (!modal.open) modal.showModal();
  if (id === 'tpl-quiz') startQuiz($('#quiz', modalBody));
  const h = $('#modal-title', modalBody); if (h && modalStack.length > 1) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
}
modal.addEventListener('close', () => { modalStack = []; });
// pozycje-karty otwierane klawiaturą (Enter/Spacja)
document.addEventListener('keydown', e => { const o = e.target.closest && e.target.closest('[data-open][role="button"]'); if (o && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openModal(o.dataset.open); } });
modal.addEventListener('click', e => {
  if (e.target === modal) modal.close();
  const c = e.target.closest('[data-close]'); if (c) modal.close();
});
document.addEventListener('click', e => {
  const o = e.target.closest('[data-open]'); const inner = e.target.closest('a,button');
  if (o && !(inner && inner !== o && o.contains(inner))) { e.preventDefault(); openModal(o.dataset.open); }
  const q = e.target.closest('[data-quiz]'); if (q) openModal('tpl-quiz');
  const t = e.target.closest('[data-topic]'); if (t) prefillTopic(t.dataset.topic);
});
function prefillTopic(topic) {
  const sel = $('#contact select[name=topic]');
  const opt = [...sel.options].find(o => o.text === topic); if (opt) sel.value = opt.value;
  setTimeout(() => $('#contact input[name=name]').focus({ preventScroll: true }), 900);
}

/* ---------- formularz kontaktowy → poczta ---------- */
$('#contact').addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target, d = Object.fromEntries(new FormData(f)), note = $('#f-note');
  if (!d.name?.trim() || !d.msg?.trim() || !d.ok) { note.textContent = 'Uzupełnij imię, wiadomość i zaznacz zgodę.'; note.style.color = '#b3261e'; return; }
  note.style.color = ''; note.textContent = 'Otwieram program pocztowy…';
  location.href = `mailto:cpnt@wpia.uw.edu.pl?subject=${encodeURIComponent('[CPNT] ' + d.topic)}&body=${encodeURIComponent(d.msg + '\n\n— ' + d.name)}`;
});

/* ---------- odliczanie ---------- */
$$('.countdown').forEach(cd => {
  const target = new Date(cd.dataset.date).getTime();
  const put = (u, v) => { cd.querySelector(`[data-u="${u}"]`).textContent = String(v).padStart(2, '0'); };
  const run = () => { let s = Math.max(0, Math.floor((target - Date.now()) / 1000)); put('d', Math.floor(s / 86400)); s %= 86400; put('h', Math.floor(s / 3600)); s %= 3600; put('m', Math.floor(s / 60)); put('s', s % 60); };
  run(); setInterval(run, 1000);
});

/* ---------- asystent AI Act ---------- */
const QUESTIONS = [
  { id: 'ai', type: 'one', text: 'Czy Twoje rozwiązanie jest systemem AI?', help: 'Działa z pewną autonomią i na podstawie danych wejściowych generuje np. predykcje, rekomendacje, treści lub decyzje.',
    opts: [['tak', 'Tak'], ['niewiem', 'Nie wiem'], ['nie', 'Nie — to klasyczne oprogramowanie oparte na stałych regułach']] },
  { id: 'zakazane', type: 'many', none: 'brak', text: 'Czy system służy do którejś z tych praktyk?', help: 'Zaznacz wszystkie, które pasują.',
    opts: [['manip', 'Szkodliwa manipulacja lub techniki podprogowe'], ['slabosci', 'Wykorzystywanie słabości osób (wiek, niepełnosprawność, sytuacja ekonomiczna)'], ['scoring', 'Ocena społeczna (scoring) prowadząca do niekorzystnego traktowania'], ['emocje', 'Rozpoznawanie emocji w miejscu pracy lub w szkole (poza celami medycznymi i bezpieczeństwa)'], ['twarze', 'Nieukierunkowane pozyskiwanie wizerunków twarzy z internetu lub monitoringu'], ['kategoryzacja', 'Kategoryzacja biometryczna według cech wrażliwych'], ['przestepstwa', 'Przewidywanie przestępstw wyłącznie na podstawie profilowania'], ['brak', 'Żadna z powyższych']] },
  { id: 'produkt', type: 'one', text: 'Czy system jest elementem bezpieczeństwa produktu (lub sam jest produktem) objętego unijnymi przepisami harmonizacyjnymi?', help: 'Np. wyroby medyczne, maszyny, zabawki, windy — gdy produkt wymaga oceny zgodności przez stronę trzecią.',
    opts: [['tak', 'Tak'], ['nie', 'Nie'], ['niewiem', 'Nie wiem']] },
  { id: 'obszar', type: 'many', none: 'zaden', text: 'W jakim obszarze działa system?', help: 'Obszary z załącznika III do AI Act. Zaznacz wszystkie, które pasują.',
    opts: [['biometria', 'Biometria (np. zdalna identyfikacja)'], ['infra', 'Infrastruktura krytyczna'], ['edukacja', 'Edukacja i szkolenia (np. rekrutacja na studia, ocenianie)'], ['praca', 'Zatrudnienie i HR (rekrutacja, ocena pracowników)'], ['uslugi', 'Dostęp do usług (np. zdolność kredytowa, ubezpieczenia na życie i zdrowotne, świadczenia publiczne)'], ['scigan', 'Ściganie przestępstw'], ['migracja', 'Migracja, azyl, kontrola granic'], ['sady', 'Wymiar sprawiedliwości i procesy demokratyczne'], ['zaden', 'Żaden z powyższych']] },
  { id: 'interakcja', type: 'one', text: 'Czy system rozmawia z ludźmi albo generuje lub zmienia treści?', help: 'Np. chatbot, generowanie tekstu, obrazów, dźwięku lub wideo.',
    opts: [['tak', 'Tak'], ['nie', 'Nie']] },
  { id: 'rola', type: 'one', text: 'Jaka jest Twoja rola?', help: '',
    opts: [['dostawca', 'Dostawca — tworzę system lub wprowadzam go na rynek pod swoją nazwą'], ['stosujacy', 'Podmiot stosujący — używam systemu w swojej działalności'], ['niewiem', 'Nie wiem']] },
];

function startQuiz(root) {
  const ans = {}; let i = 0;
  const render = () => {
    const q = QUESTIONS[i];
    if (!q) return renderResult();
    if (q.id === 'zakazane' && ans.ai === 'nie') { i++; return render(); }
    const sel = ans[q.id] || (q.type === 'many' ? [] : null);
    root.innerHTML = `
      <div class="q-progress"><i style="width:${(i / QUESTIONS.length) * 100}%"></i></div>
      <p class="q-step">Pytanie ${i + 1} z ${QUESTIONS.length}</p>
      <p class="q-text">${q.text}</p>${q.help ? `<p class="q-help">${q.help}</p>` : ''}
      <div class="q-opts" role="${q.type === 'many' ? 'group' : 'radiogroup'}" aria-label="${q.text}">
        ${q.opts.map(([v, l]) => `<button type="button" class="q-opt" data-v="${v}" ${q.type === 'one' ? 'role="radio"' : ''} aria-pressed="${q.type === 'many' ? sel.includes(v) : sel === v}" ${q.type === 'one' ? `aria-checked="${sel === v}"` : ''}>${l}</button>`).join('')}
      </div>
      <div class="q-nav">${i > 0 ? '<button type="button" class="q-back">← Wstecz</button>' : '<span></span>'}
        ${q.type === 'many' ? `<button type="button" class="btn btn-navy q-next" ${sel.length ? '' : 'disabled'}>Dalej</button>` : ''}</div>`;
    $$('.q-opt', root).forEach(b => b.addEventListener('click', () => {
      const v = b.dataset.v;
      if (q.type === 'one') { ans[q.id] = v; i++; render(); return; }
      let list = ans[q.id] || [];
      if (v === q.none) list = list.includes(v) ? [] : [v];
      else { list = list.filter(x => x !== q.none); list = list.includes(v) ? list.filter(x => x !== v) : [...list, v]; }
      ans[q.id] = list; render();
    }));
    $('.q-back', root)?.addEventListener('click', () => { i--; if (QUESTIONS[i]?.id === 'zakazane' && ans.ai === 'nie') i--; render(); });
    $('.q-next', root)?.addEventListener('click', () => { i++; render(); });
    $('.q-opt', root)?.focus();
  };
  const renderResult = () => {
    const out = [];
    const notAI = ans.ai === 'nie';
    const banned = (ans.zakazane || []).filter(x => x !== 'brak');
    const annexIII = (ans.obszar || []).filter(x => x !== 'zaden');
    const product = ans.produkt === 'tak';
    const transparency = ans.interakcja === 'tak';
    if (notAI) out.push(['green', 'Prawdopodobnie poza zakresem AI Act', ['Rozwiązanie oparte na stałych regułach zwykle nie jest systemem AI w rozumieniu rozporządzenia.', 'Nadal obowiązują m.in. RODO, prawo konsumenckie i przepisy sektorowe.']]);
    if (banned.length) out.push(['red', 'Możliwa praktyka zakazana (art. 5)', ['Praktyki z art. 5 AI Act są w UE niedozwolone, z wąskimi wyjątkami.', 'Zalecana pilna analiza prawna przed dalszym rozwojem lub użyciem systemu.']]);
    if (!notAI && (product || annexIII.length)) {
      const duties = ans.rola === 'stosujacy'
        ? ['Używanie systemu zgodnie z instrukcją dostawcy', 'Nadzór człowieka sprawowany przez kompetentne osoby', 'Monitorowanie działania i przechowywanie rejestrów zdarzeń', 'W niektórych przypadkach ocena skutków dla praw podstawowych']
        : ['System zarządzania ryzykiem i jakością', 'Wymogi dotyczące danych i dokumentacja techniczna', 'Rejestrowanie zdarzeń, przejrzystość i nadzór człowieka', 'Dokładność, solidność i cyberbezpieczeństwo, ocena zgodności'];
      if (annexIII.length && !product) duties.push('Uwaga: system z załącznika III może nie być wysokiego ryzyka, jeśli nie stwarza znaczącego ryzyka (art. 6 ust. 3) — wyjątek nie dotyczy profilowania osób fizycznych.');
      out.push(['amber', 'Prawdopodobnie system wysokiego ryzyka', duties]);
    }
    if (!notAI && transparency) out.push(['blue', 'Obowiązki przejrzystości (art. 50)', ['Informowanie ludzi, że wchodzą w interakcję z systemem AI', 'Oznaczanie treści wygenerowanych lub zmienionych przez AI, w tym deepfake’ów']]);
    if (!notAI && !banned.length && !product && !annexIII.length && !transparency) out.push(['green', 'Prawdopodobnie minimalne ryzyko', ['Brak szczególnych obowiązków dla tej kategorii — warto stosować dobre praktyki i kodeksy postępowania.']]);
    if (!notAI) out.push(['blue', 'Dotyczy każdego systemu AI', ['Zapewnienie odpowiednich kompetencji w zakresie AI osobom, które obsługują system (art. 4).']]);
    if (ans.ai === 'niewiem' || ans.produkt === 'niewiem' || ans.rola === 'niewiem') out.push(['amber', 'Część odpowiedzi wymaga doprecyzowania', ['Kwalifikacja zależy od szczegółów działania systemu — warto ją potwierdzić z ekspertem.']]);
    const summary = out.map(([, t]) => '• ' + t).join('\n');
    root.innerHTML = `<div class="q-progress"><i style="width:100%"></i></div>
      <p class="q-step">Wynik orientacyjny</p>
      ${out.map(([c, t, items]) => `<div class="q-result ${c}"><h3>${t}</h3><ul>${items.map(x => `<li>${x}</li>`).join('')}</ul></div>`).join('')}
      <div class="row-btns"><a class="btn btn-gold" href="mailto:cpnt@wpia.uw.edu.pl?subject=${encodeURIComponent('Asystent AI Act — prośba o konsultację')}&body=${encodeURIComponent('Wynik asystenta AI Act:\n' + summary + '\n\nKrótki opis systemu:\n')}">Omów wynik z ekspertami CPNT</a>
      <button type="button" class="btn btn-line-dark q-again">Zacznij od nowa</button></div>`;
    $('.q-again', root).addEventListener('click', () => startQuiz(root));
    $('.q-result h3', root)?.setAttribute('tabindex', '-1'); $('.q-result h3', root)?.focus();
  };
  render();
}

/* ---------- tryb 3D ---------- */
let world = null, worldMod = null, anchors = [], keyIdx = [], hsEls = {}, started = false;
const loader = $('#loader');
const hideLoader = () => loader.classList.add('done');

function webglOK() {
  try { const c = document.createElement('canvas'); return !!(window.WebGL2RenderingContext && c.getContext('webgl2')); } catch (_) { return false; }
}

function layout() {
  const vh = window.innerHeight;
  anchors = sections.map(s => s.offsetTop + s.offsetHeight / 2 - vh / 2);
  anchors[0] = 0;
  anchors[anchors.length - 1] = Math.max(anchors[anchors.length - 2] + vh, document.documentElement.scrollHeight - vh);
  if (world) {
    world.resize();
    if (mqMobile.matches) world.setShift(0, vh * 0.2);
    else world.setShift(Math.min(340, window.innerWidth * 0.19), 0);
  }
  onScroll();
}

function onScroll() {
  const y = window.scrollY, vh = window.innerHeight;
  let near = 0, best = Infinity;
  anchors.forEach((a, i) => {
    const d = Math.abs(y - a) / vh;
    if (d < best) { best = d; near = i; }
    if (body.classList.contains('flat')) return;
    const o = i === 0 ? 1 - smooth(0.12, 0.42, y / vh) : 1 - smooth(0.22, 0.48, d);
    panels[i].style.setProperty('--o', o.toFixed(3));
    o < 0.05 ? panels[i].setAttribute('data-off', '') : panels[i].removeAttribute('data-off');
  });
  roomLinks.forEach((l, i) => l.classList.toggle('on', i === near));
  if (world && keyIdx.length) {
    let u = keyIdx[0];
    if (y >= anchors[anchors.length - 1]) u = keyIdx[keyIdx.length - 1];
    else for (let i = 0; i < anchors.length - 1; i++) {
      if (y >= anchors[i] && y < anchors[i + 1]) {
        const f = (y - anchors[i]) / (anchors[i + 1] - anchors[i]);
        u = keyIdx[i] + (keyIdx[i + 1] - keyIdx[i]) * smooth(0.18, 0.86, f);
        break;
      }
    }
    if (reduced) u = keyIdx[near];
    world.setProgress(u);
  }
}

const HS_ACTIONS = {
  drzwi: () => $('#hol').scrollIntoView({ behavior: 'smooth' }),
  bosiacki: () => openModal('tpl-bosiacki'),
  studenci: () => openModal('tpl-studenci'),
  publikacje: () => openModal('tpl-publikacje'),
  kalendarz: () => openModal('tpl-kalendarz'),
  szkolenia: () => openModal('tpl-szkolenia'),
  asystent: () => openModal('tpl-quiz'),
  wilinska: () => openModal('tpl-wilinska'), manka: () => openModal('tpl-manka'),
  gajos: () => openModal('tpl-gajos'), wandel: () => openModal('tpl-wandel'),
  recepcja: () => $('#kontakt').scrollIntoView({ behavior: 'smooth' }),
  ksiegozbior: () => openModal('tpl-publikacje'), czytelnia: () => openModal('tpl-czytelnia'), moot: () => openModal('tpl-moot'),
};

function renderHotspots(list) {
  const layer = $('#hotspots');
  for (const h of list) {
    let el = hsEls[h.id];
    if (!el) {
      el = document.createElement('button'); el.className = 'hs'; el.tabIndex = -1;
      el.innerHTML = '<i></i><span></span>'; el.addEventListener('click', () => HS_ACTIONS[h.id]?.());
      layer.appendChild(el); hsEls[h.id] = el;
    }
    // nie pokazuj punktów pod nagłówkiem (logo, przyciski) ani pod dolnym panelem na telefonie
    const topBar = mqMobile.matches ? 112 : 96, bottom = mqMobile.matches ? window.innerHeight * 0.46 : window.innerHeight - 20;
    if (h.visible && h.y > topBar && h.y < bottom) {
      el.removeAttribute('data-hidden');
      const lw = el.offsetWidth || 180, W = window.innerWidth, rightRoom = W - (mqMobile.matches ? 12 : 70);
      el.classList.toggle('flip', h.x + lw > rightRoom && h.x - lw > 8);
      el.lastChild.textContent = h.label;
      el.style.left = h.x + 'px'; el.style.top = h.y + 'px';
    } else el.setAttribute('data-hidden', '');
  }
}

async function go3D() {
  if (!webglOK()) return goFlat('webgl');
  body.classList.remove('flat');
  showNotice(null);
  if (world) { world.resume(); layout(); return; }
  loader.classList.remove('done');
  try {
    worldMod = await import('./world.js?v=' + (window.CPNT_V || 1));
    await Promise.race([worldMod.loadScreenFonts(), new Promise(r => setTimeout(r, 1500))]);
    keyIdx = sections.map(s => worldMod.KEY_INDEX[s.dataset.key]);
    world = await worldMod.createWorld($('#scene3d'), {
      mobile: mqMobile.matches,
      onHotspots: renderHotspots,
      onState: ({ inside }) => body.classList.toggle('light-ui', inside),
    });
    world.setFlashEl($('#flash'));
    if (reduced) world.setStill(true);
    showNotice(null);
    layout();
    world.jump(keyIdx[0] + 0);
    onScroll();
    setTimeout(hideLoader, 350);
  } catch (err) {
    console.error('3D niedostępne, przechodzę na wersję płaską:', err);
    goFlat('error');
  }
}

function goFlat(reason) {
  body.classList.add('flat');
  world?.pause();
  panels.forEach(p => { p.style.removeProperty('--o'); p.removeAttribute('data-off'); });
  hideLoader();
  $('[data-a11y="flat"]').setAttribute('aria-pressed', 'true');
  showNotice(reason || 'manual');
}

const NOTICES = {
  webgl: ['Ta przeglądarka nie wyświetla grafiki 3D (WebGL 2), dlatego widzisz wersję bez makiety.', 'Zwykle pomaga włączenie akceleracji sprzętowej w ustawieniach przeglądarki (Ustawienia → System) i ponowne uruchomienie przeglądarki.', null],
  error: ['Nie udało się wczytać makiety 3D, dlatego widzisz wersję bez makiety.', 'Spróbuj odświeżyć stronę.', 'Spróbuj ponownie'],
  manual: ['Oglądasz wersję bez 3D i animacji.', '', 'Włącz makietę 3D'],
};
function showNotice(kind) {
  let n = $('#notice');
  if (!kind) { n?.remove(); return; }
  if (!n) { n = document.createElement('div'); n.id = 'notice'; n.className = 'notice'; n.setAttribute('role', 'status'); document.body.appendChild(n); }
  const [title, help, action] = NOTICES[kind];
  n.replaceChildren();
  const t = document.createElement('p'); t.innerHTML = '<b></b>'; t.firstChild.textContent = title; if (help) t.append(' ' + help); n.append(t);
  if (action) { const b = document.createElement('button'); b.className = 'btn btn-navy btn-sm'; b.textContent = action; b.addEventListener('click', () => { if (kind === 'error') return location.reload(); prefs.flat = false; store.set('cpnt-flat', '0'); $('[data-a11y="flat"]').setAttribute('aria-pressed', 'false'); go3D(); }); n.append(b); }
  const x = document.createElement('button'); x.className = 'notice-x'; x.setAttribute('aria-label', 'Zamknij komunikat'); x.textContent = '×'; x.addEventListener('click', () => n.remove()); n.append(x);
}

/* ---------- start ---------- */
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', () => requestAnimationFrame(layout));
addEventListener('pointermove', e => { if (world && e.pointerType === 'mouse') world.setPointer((e.clientX / innerWidth - 0.5) * 2, -(e.clientY / innerHeight - 0.5) * 2); }, { passive: true });
document.addEventListener('visibilitychange', () => { if (!world || body.classList.contains('flat')) return; document.hidden ? world.pause() : world.resume(); });

if (prefs.flat) goFlat(); else go3D();
layout();
