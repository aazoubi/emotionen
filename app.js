/* Scroll engine, ocean canvas, ROV lamp, tree colour, HUD, navigation, modal, motion toggle.
   Vanilla JS, no dependencies. */
(function () {
  const D = window.OCEAN_DATA;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const NS = 'http://www.w3.org/2000/svg';
  const nf = new Intl.NumberFormat('de-DE');
  const nf1 = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
  const nf2 = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 });
  const root = document.documentElement;
  const finePointer = matchMedia('(pointer: fine)').matches;

  /* ── Reduce motion ─────────────────────────────────────── */
  let stored = null; try { stored = localStorage.getItem('reduceMotion'); } catch (e) { /* storage blocked: fall back to the OS setting */ }
  let reduced = stored === null ? matchMedia('(prefers-reduced-motion: reduce)').matches : stored === '1';
  const toggle = $('#motion-toggle');
  function applyMotion() {
    root.classList.toggle('reduced', reduced);
    toggle.setAttribute('aria-pressed', String(reduced));
    $('.motion-toggle__label', toggle).textContent = reduced ? 'Bewegung reduziert' : 'Bewegung reduzieren';
    resetParallax();
    needsDraw = true;
  }
  toggle.addEventListener('click', () => {
    reduced = !reduced;
    try { localStorage.setItem('reduceMotion', reduced ? '1' : '0'); } catch (e) { /* not persisted */ }
    applyMotion();
  });

  /* ── Generated creature art (one consistent line style) ── */
  const svgEl = (tag, attrs) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); return n; };
  let seed = 7;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  (function school() {
    const s = $('.school');
    for (let i = 0; i < 46; i++) {
      const a = rnd() * Math.PI * 2, rad = Math.sqrt(rnd());
      const g = svgEl('g', { transform: `translate(${(210 + Math.cos(a) * rad * 180).toFixed(1)} ${(100 + Math.sin(a) * rad * 70).toFixed(1)}) scale(${(0.7 + rnd() * 0.6).toFixed(2)})` });
      const fish = svgEl('path', { class: 'fish', d: 'M0 0C8 -6 20 -6 28 0C20 6 8 6 0 0ZM26.5 0L37 -8L35.5 0L37 8ZM9 -4Q16 -11 23 -5' });
      fish.style.animationDelay = `${(-rnd() * 3).toFixed(2)}s`;
      g.appendChild(fish); s.appendChild(g);
    }
  })();
  (function siphono() {
    const s = $('.siphono');
    s.appendChild(svgEl('ellipse', { cx: 60, cy: 18, rx: 7, ry: 12 }));
    for (let i = 0; i < 6; i++) {
      const y = 40 + i * 17;
      s.appendChild(svgEl('path', { d: `M60 ${y} C 44 ${y - 4}, 38 ${y + 10}, 50 ${y + 14} L 60 ${y + 10} Z` }));
      s.appendChild(svgEl('path', { d: `M60 ${y} C 76 ${y - 4}, 82 ${y + 10}, 70 ${y + 14} L 60 ${y + 10} Z` }));
    }
    s.appendChild(svgEl('path', { class: 'detail', d: 'M60 140 C 52 200, 70 260, 58 320 C 50 360, 66 390, 60 418' }));
    for (let i = 0; i < 12; i++) {
      const c = svgEl('circle', { cx: (60 + Math.sin(i * 0.9) * 6).toFixed(1), cy: 152 + i * 21, r: 1.6, class: 'bio bio--blue bio--chain' });
      c.style.animationDelay = `${(i * 0.2).toFixed(2)}s`;
      s.appendChild(c);
    }
  })();
  (function lanterns() {
    const s = $('.lanterns');
    [[30, 30, 1], [140, 20, 0.8], [90, 80, 1.1], [200, 70, 0.9], [240, 110, 0.7]].forEach(([x, y, k], i) => {
      const g = svgEl('g', { transform: `translate(${x} ${y}) scale(${k})` });
      const inner = svgEl('g', { class: 'lantern' });
      inner.style.animationDelay = `${-i * 0.7}s`;
      inner.appendChild(svgEl('path', { d: 'M0 10C10 0 32 0 44 8L56 2L54 10L56 18L44 12C32 20 10 20 0 10Z' }));
      inner.appendChild(svgEl('circle', { cx: 8, cy: 8, r: 2.2, class: 'eye' }));
      [14, 20, 26, 32, 38].forEach((px) => inner.appendChild(svgEl('circle', { cx: px, cy: 14, r: 1.1, class: 'bio bio--blue' })));
      g.appendChild(inner); s.appendChild(g);
    });
  })();
  (function atolla() {
    const s = $('.atolla');
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      s.appendChild(svgEl('path', { class: 'detail', d: `M${(100 + Math.cos(a) * 46).toFixed(1)} ${(100 + Math.sin(a) * 18).toFixed(1)} q ${(Math.cos(a) * 20).toFixed(1)} 30 ${(Math.cos(a) * 8).toFixed(1)} 70` }));
    }
    s.appendChild(svgEl('ellipse', { cx: 100, cy: 96, rx: 52, ry: 24, class: 'atolla__bell' }));
    s.appendChild(svgEl('ellipse', { cx: 100, cy: 92, rx: 26, ry: 11, class: 'atolla__core' }));
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const c = svgEl('circle', { cx: (100 + Math.cos(a) * 48).toFixed(1), cy: (98 + Math.sin(a) * 20).toFixed(1), r: 2, class: 'bio bio--blue bio--alarm' });
      c.style.animationDelay = `${((i / 18) * 1.8).toFixed(2)}s`;
      s.appendChild(c);
    }
  })();

  /* ── Emotion model ↔ animals ───────────────────────────── */
  const TREE = D.emotionTree || [];
  const EMO = {}; TREE.forEach((e) => (EMO[e.id] = e));
  const INFO_EMO = {}; TREE.forEach((e) => { if (e.info) INFO_EMO[e.info] = e.id; });
  const REGION = { face_neck: ['Gesicht / Nacken', 'الوجه والرقبة'], chest: ['Brust', 'الصدر'], abdomen: ['Bauch', 'البطن'] };
  const ZONE_SECTION = { epi: 'sonne', meso: 'daemmerung', bathy: 'mitternacht', abysso: 'abgrund', roots: 'graben' };
  const FISH_D = 'M0 0C8 -6 20 -6 28 0C20 6 8 6 0 0ZM26.5 0L37 -8L35.5 0L37 8Z';
  const JELLY_D = 'M0 18C0 4 10 -4 22 -4C34 -4 44 4 44 18C38 15 32 19 26 16C18 20 10 15 0 18Z';
  /* emotions without a drawn animal get a small, quieter being in their lead zone */
  TREE.filter((e) => e.place).forEach((e, n) => {
    const sec = document.getElementById(ZONE_SECTION[e.zone]);
    if (!sec) return;
    const { kind, n: count, top, left } = e.place;
    const wrap = document.createElement('div');
    wrap.className = 'creature creature--mini';
    wrap.dataset.emo = e.id;
    wrap.dataset.speed = (((n % 5) - 2) * 0.08).toFixed(2);
    wrap.style.cssText = `--top: ${top}; --left: ${left};`;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('aria-label', `${e.de} – ${e.creature}`);
    const w = kind === 'jelly' ? 60 + count * 40 : 50 + count * 22;
    const svg = svgEl('svg', { viewBox: `0 0 ${w} ${kind === 'jelly' ? 90 : 50}`, class: `art mini mini--${kind}`, 'aria-hidden': 'true' });
    svg.style.width = `${Math.round(w * (kind === 'jelly' ? 0.9 : 1.1))}px`;
    for (let i = 0; i < count; i++) {
      const g = svgEl('g', { class: 'mini__part' });
      if (kind === 'jelly') {
        const x = 8 + i * 40 + (i % 2) * 6, y = 12 + (i % 2) * 14;
        g.setAttribute('transform', `translate(${x} ${y})`);
        g.appendChild(svgEl('path', { d: JELLY_D }));
        g.appendChild(svgEl('path', { class: 'detail', d: 'M8 18q-3 18 2 34M18 18q3 22 -1 40M28 18q-3 20 1 36M38 17q3 14 -1 28' }));
      } else {
        const x = 6 + ((i * 37) % (w - 46)), y = 12 + ((i * 17) % 26);
        g.setAttribute('transform', `translate(${x} ${y}) scale(${(0.7 + ((i * 7) % 5) * 0.08).toFixed(2)})`);
        g.appendChild(svgEl('path', { d: FISH_D }));
      }
      svg.appendChild(g);
    }
    btn.appendChild(svg);
    const plate = document.createElement('span');
    plate.className = 'plate'; plate.textContent = e.de;
    wrap.append(btn, plate);
    sec.appendChild(wrap);
  });

  /* ── One shared motion system: flow field + emotional motion language ──
     Every animal is carried by the same current as snow and tree; on top of that
     its emotion decides HOW it moves (not its colour). Returns [x, y, rot, sx, sy]. */
  const sn = Math.sin, cs = Math.cos;
  const MOTION = {
    leichtigkeit: (t, p) => [sn(t * 0.25 + p) * 22, sn(t * 0.5 + p) * 6, sn(t * 0.25 + p) * 2, 1, 1],
    begeisterung: (t, p) => { const k = 0.5 + 0.5 * sn(t * 0.35 + p); return [sn(t * 0.2 + p) * 30, -k * 14, 0, 1 + k * 0.06, 1 + k * 0.06]; },
    neugier: (t, p) => { const c = sn(t * 0.6 + p); return [Math.sign(c) * c * c * c * 26, sn(t * 0.9 + p) * 4, c * 4, 1, 1]; },
    freude: (t, p) => { const b = Math.pow(0.5 + 0.5 * sn(t * 1.6 + p), 2); return [sn(t * 0.3 + p) * 10, -b * 8, 0, 1 + b * 0.05, 1 - b * 0.06]; },
    heiterkeit: (t, p) => [cs(t * 0.4 + p) * 24, sn(t * 0.4 + p) * 12, cs(t * 0.4 + p) * 5, 1, 1],
    stille: (t, p) => { const b = sn(t * 0.6 + p); return [0, b * 3, 0, 1 + b * 0.03, 1 - b * 0.04]; },
    scham: (t, p) => { const k = Math.max(0, sn(t * 0.22 + p)); return [-k * 34, k * 8, -k * 8, 1 - k * 0.3, 1]; },
    melancholie: (t, p) => [sn(t * 0.3 + p) * 6, sn(t * 0.11 + p) * 26, 0, 1, 1],
    sehnsucht: (t, p) => { const k = sn(t * 0.15 + p); return [k * 40, 0, 0, 1, 1 + Math.abs(k) * 0.08]; },
    liebe: (t, p) => [sn(t * 0.12 + p) * 10, 0, 0, 1, 1],
    mitgefuehl: (t, p) => [sn(t * 0.08 + p) * 30, sn(t * 0.11 + p) * 10, sn(t * 0.08 + p) * 1.2, 1, 1],
    verbundenheit: (t) => [sn(t * 0.4) * 14, sn(t * 0.8) * 4, 0, 1, 1],
    einsamkeit: (t, p) => { const k = 0.5 + 0.5 * sn(t * 0.07 + p); return [k * 50, -k * 10, 0, 1 - k * 0.25, 1 - k * 0.25]; },
    trauer: (t, p) => { const k = 0.5 + 0.5 * sn(t * 0.1 + p); return [0, k * 36, 0, 1, 1 + 0.04 * sn(t * 0.5)]; },
    schmerz: (t, p) => { const c = Math.pow(Math.max(0, sn(t * 1.1 + p)), 6); return [0, 0, 0, 1 - c * 0.12, 1 - c * 0.2]; },
    schreck: (t, p) => { const e = Math.pow(Math.max(0, sn(t * 0.5 + p)), 30); return [-e * 30, -e * 16, -e * 10, 1, 1]; },
    angst: (t, p) => [sn(t * 7.3 + p) * 2.5 + sn(t * 2.1) * 8, cs(t * 6.1 + p) * 2, sn(t * 5) * 3, 1, 1],
    wut: (t, p) => {
      const u = t * 0.7 + p, i = Math.floor(u), f = u - i, e = 1 - Math.pow(1 - f, 5);
      const h = (k) => (((Math.sin(k * 127.1) * 43758.5) % 1) + 1) % 1;
      const ax = h(i) * 2 - 1, bx = h(i + 1) * 2 - 1, ay = h(i + 7) * 2 - 1, by = h(i + 8) * 2 - 1;
      return [lerp(ax, bx, e) * 40, lerp(ay, by, e) * 14, (bx - ax) * 12 * (1 - e), 1, 1];
    },
    staunen: (t, p) => [sn(t * 0.2 + p) * 12, sn(t * 0.35 + p) * 14, sn(t * 0.2) * 3, 1, 1],
    dankbarkeit: (t, p) => [sn(t * 0.05 + p) * 16, 0, 0, 1, 1],
    vertrauen: (t, p) => [sn(t * 0.12 + p) * 18, sn(t * 0.24 + p) * 6, sn(t * 0.12 + p) * 2, 1, 1],
    trost: (t, p) => [sn(t * 0.1 + p) * 4, sn(t * 0.15 + p) * 2, 0, 1, 1]
  };
  const STILL = () => [0, 0, 0, 1, 1];
  const fv = [0, 0];

  /* ── Modal ─────────────────────────────────────────────── */
  const modal = $('#modal');
  function openModal({ meta, title, ar, body, stats }) {
    $('#modal-meta').textContent = meta || '';
    $('#modal-title').textContent = title;
    $('#modal-ar').textContent = ar || '';
    $('#modal-body').innerHTML = body;
    const ul = $('#modal-stats');
    ul.innerHTML = '';
    (stats || []).forEach(([k, v]) => {
      const li = document.createElement('li');
      li.innerHTML = '<span></span><strong></strong>';
      li.firstChild.textContent = k; li.lastChild.textContent = v;
      ul.appendChild(li);
    });
    modal.showModal();
  }
  modal.addEventListener('click', (e) => { if (e.target === modal) modal.close(); });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-info]');
    if (!b || !b.classList.contains('card__more')) return;
    const it = D.info[b.dataset.info];
    if (!it) return;
    const p = document.createElement('p'); p.textContent = it.body;
    openModal({ ...it, body: p.outerHTML });
  });

  /* ── Tree ──────────────────────────────────────────────── */
  GlassTree.build(D, (zone, emo) => {
    const a = document.createElement('p'); a.textContent = emo.text;
    const b = document.createElement('p'); b.className = 'modal__sea';
    b.innerHTML = '<span>Im Meer</span>'; b.append(document.createTextNode(emo.sea));
    openModal({ meta: emo.zone, title: emo.de, ar: emo.ar, body: a.outerHTML + b.outerHTML });
  });
  const stage = $('#tree-stage'), treeSvg = $('#tree');

  /* ── Sections, nav, measurement ────────────────────────── */
  const sections = $$('.zone').map((el) => ({ el, from: +el.dataset.from, to: +el.dataset.to, zone: el.dataset.zone || null, top: 0, h: 0 }));
  const navList = $('#zonenav-list');
  sections.forEach((s) => {
    const li = document.createElement('li');
    li.innerHTML = '<a><i aria-hidden="true"></i><span class="zn__name"></span><span class="zn__depth"></span></a>';
    s.nav = $('a', li);
    s.nav.href = `#${s.el.id}`;
    $('.zn__name', li).textContent = s.el.dataset.name;
    $('.zn__depth', li).textContent = s.el.dataset.short;
    navList.appendChild(li);
  });
  const navItems = sections.slice();
  {
    const li = document.createElement('li');
    li.innerHTML = '<a href="#koerper"><i aria-hidden="true"></i><span class="zn__name">Körper</span><span class="zn__depth">Epilog</span></a>';
    navList.appendChild(li);
    navItems.push({ nav: $('a', li) });
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const t = document.getElementById(a.getAttribute('href').slice(1));
    if (!t) return;
    e.preventDefault();
    if (window.__scrollTo) window.__scrollTo(t); else t.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
    history.replaceState(null, '', a.getAttribute('href'));
  });

  const parallax = $$('[data-speed]').map((el) => ({ el, speed: +el.dataset.speed, center: 0 }));
  const beings = $$('.creature').map((wrap, i) => {
    const btn = $('button', wrap);
    const id = wrap.dataset.emo || INFO_EMO[btn && btn.dataset.info];
    if (id) wrap.dataset.emo = id;
    const parts = $$('.mini__part', wrap).map((n) => ({ n, base: n.getAttribute('transform') }));
    return { wrap, btn, id, emo: EMO[id], move: MOTION[id] || STILL, ph: i * 1.7, fx: 0, fy: 0, center: 0, x: 0, parts };
  }).filter((b) => b.btn);
  // static scenery hit areas (reef, vents) also speak through the whisper
  const sceneryBtns = $$('.reef__hit, .vents__hit');

  let vw = innerWidth, vh = innerHeight, docH = 1, stageRect = { left: 0, top: 0, width: 1, height: 1 };
  function resetParallax() { parallax.forEach((p) => (p.el.style.transform = '')); if (typeof beings !== 'undefined') beings.forEach((b) => (b.btn.style.transform = '')); }
  function measure() {
    vw = innerWidth; vh = innerHeight;
    treeSvg.setAttribute('viewBox', vw < 860 ? '-80 60 960 960' : '0 0 800 1000');
    GlassTree.layout(vw < 860);
    docH = document.documentElement.scrollHeight;
    const sy = window.__getScrollY ? window.__getScrollY() : scrollY;
    sections.forEach((s) => { const r = s.el.getBoundingClientRect(); s.top = r.top + sy; s.h = r.height; });
    resetParallax();
    parallax.forEach((p) => { const r = p.el.getBoundingClientRect(); p.center = r.top + sy + r.height / 2; });
    beings.forEach((b) => { b.btn.style.transform = ''; const r = b.btn.getBoundingClientRect(); b.center = r.top + sy + r.height / 2; b.x = (r.left + r.width / 2) / vw; });
    const er = epi.getBoundingClientRect(); epiTop = er.top + sy; ascentH = $('.ascent', epi).offsetHeight;
    stageRect = stage.getBoundingClientRect();
    lamp.tx = lamp.x = stageRect.left + stageRect.width / 2;
    lamp.ty = lamp.y = vh * 0.5;
    W = innerWidth; H = innerHeight;
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    Ocean3D.resize(W, H, devicePixelRatio || 1);
    if (window.Tree3D) Tree3D.resize(W, H, devicePixelRatio || 1, vw < 860);
    needsDraw = true;
  }
  /* Epilogue: the camera follows a rising current — the water lightens again, the tree
     stays at the bottom (its state is not rewound). */
  const epi = $('#koerper');
  let epiTop = 1e9, ascentH = 1;
  const smooth = (k) => k * k * (3 - 2 * k);
  function depthAt(y) {
    const probe = y + vh * 0.5;
    if (probe >= epiTop) {
      const k = clamp((probe - epiTop) / (ascentH + vh * 0.35));
      return { depth: lerp(10935, 40, smooth(k)), idx: sections.length - 1, ascent: true };
    }
    let idx = 0;
    for (let i = 0; i < sections.length; i++) if (probe >= sections[i].top) idx = i;
    const s = sections[idx];
    return { depth: lerp(s.from, s.to, clamp((probe - s.top) / s.h)), idx };
  }

  /* ── Physics-ish helpers ───────────────────────────────── */
  // water colour by depth (log-spaced stops)
  const STOPS = [[0, [38, 120, 150]], [40, [27, 100, 132]], [200, [12, 62, 92]], [500, [7, 40, 66]], [1000, [4, 24, 44]],
    [2500, [2, 14, 28]], [4000, [1, 8, 18]], [6000, [0, 5, 12]], [10935, [0, 2, 6]]];
  const stopAt = (list, d) => {
    for (let i = 1; i < list.length; i++) if (d <= list[i][0]) {
      const t = (d - list[i - 1][0]) / (list[i][0] - list[i - 1][0]);
      const a = list[i - 1][1], b = list[i][1];
      return Array.isArray(a) ? a.map((v, k) => lerp(v, b[k], t)) : lerp(a, b, t);
    }
    return list[list.length - 1][1];
  };
  const TEMP = [[0, 22], [100, 18], [200, 14], [500, 8], [1000, 4.5], [2000, 3], [4000, 2], [6000, 1.5], [10935, 2.4]];
  // Absorption (1/m) for R, G, B in clear ocean water – red vanishes first, blue last.
  const KABS = [0.3, 0.06, 0.02];
  function lightTint(d) {
    const de = Math.min(d, 260);
    const t = KABS.map((k) => Math.exp(-k * de));
    const m = Math.max(...t);
    return t.map((v) => v / m);
  }
  const zoneOf = (d, idx) => (idx === 0 ? null : d < 200 ? 'epi' : d < 1000 ? 'meso' : d < 4000 ? 'bathy' : d < 6000 ? 'abysso' : 'roots');
  const zoneLabel = (d, idx, up) => (up ? 'Aufstieg' : idx === 0 ? 'Oberfläche' : idx === sections.length - 1 ? 'Challenger-Tief' : d < 200 ? 'Sonnenzone' : d < 1000 ? 'Dämmerzone' : d < 4000 ? 'Mitternachtszone' : d < 6000 ? 'Tiefsee-Ebene' : 'Hadal-Zone');

  /* ── HUD ───────────────────────────────────────────────── */
  const hud = { depth: $('#depth-value'), zone: $('#depth-zone'), light: $('#r-light'), pres: $('#r-pressure'), temp: $('#r-temp'), fill: $('#gauge-fill') };
  const lastHud = {};
  const setText = (key, node, v) => { if (lastHud[key] !== v) { lastHud[key] = v; node.textContent = v; } };
  function updateHud(d, idx, up) {
    setText('d', hud.depth, nf.format(d < 1000 ? Math.round(d) : Math.round(d / 5) * 5));
    setText('z', hud.zone, zoneLabel(d, idx, up));
    const L = 100 * Math.exp((-d * Math.log(100)) / 200);
    setText('l', hud.light, d >= 1000 ? '0 %' : L >= 1 ? `${nf.format(Math.round(L))} %` : L >= 0.01 ? `${nf2.format(L)} %` : '< 0,01 %');
    setText('p', hud.pres, `${nf.format(Math.round(1 + d / 10))} bar`);
    const t = stopAt(TEMP, d);
    setText('t', hud.temp, `≈ ${t < 10 ? nf1.format(t) : nf.format(Math.round(t))} °C`);
    navItems.forEach((s, i) => {
      const on = String(up ? i === navItems.length - 1 : i === idx);
      if (s.nav.dataset.on !== on) { s.nav.dataset.on = on; on === 'true' ? s.nav.setAttribute('aria-current', 'step') : s.nav.removeAttribute('aria-current'); }
    });
  }

  /* ── ROV lamp: from ~600 m the tree is only seen where we shine ── */
  const lamp = { x: 0, y: 0, tx: 0, ty: 0, k: 0, px: 0, py: 0, lastMove: -1e9 };
  if (finePointer) addEventListener('pointermove', (e) => { lamp.px = e.clientX; lamp.py = e.clientY; lamp.lastMove = performance.now(); }, { passive: true });
  // where the lamp rests: the visible emotion word (it is what this depth is about)
  let restCache = null, restFrame = 0;
  function lampRest() {
    if (restCache && ++restFrame % 12) return restCache;      // layout read only every 12th frame
    const on = document.querySelector('.label[data-state="on"] .label__dot');
    if (on) { const r = on.getBoundingClientRect(); restCache = [r.left + r.width / 2, r.top + r.height / 2 - 40]; }
    else restCache = [stageRect.left + stageRect.width / 2, vh * 0.48];
    return restCache;
  }
  let lastMask = '';
  function updateLamp() {
    const active = finePointer && performance.now() - lamp.lastMove < 2500;
    [lamp.tx, lamp.ty] = active ? [lamp.px, lamp.py] : lampRest();
    if (reduced) { lamp.x = lamp.tx; lamp.y = lamp.ty; }
    else { lamp.x += (lamp.tx - lamp.x) * 0.08; lamp.y += (lamp.ty - lamp.y) * 0.08; }
    const outside = (1 - lamp.k * 0.93).toFixed(3);
    const r = Math.round(Math.min(vw, vh) * (vw < 860 ? 0.62 : 0.42));
    const key = `${Math.round(lamp.x)}|${Math.round(lamp.y)}|${outside}|${r}`;
    if (key === lastMask) return;
    lastMask = key;
    if (lamp.k <= 0.001) {
      stage.style.webkitMaskImage = stage.style.maskImage = '';
      if (cv3d) cv3d.style.webkitMaskImage = cv3d.style.maskImage = '';
      return;
    }
    const g = `radial-gradient(circle ${r}px at ${Math.round(lamp.x - stageRect.left)}px ${Math.round(lamp.y - stageRect.top)}px, #000 0%, #000 30%, rgba(0,0,0,${outside}) 100%)`;
    stage.style.webkitMaskImage = g; stage.style.maskImage = g;
    /* tree3d canvas is full-viewport so lamp coords are viewport-relative (no stageRect offset) */
    const g3d = `radial-gradient(circle ${r}px at ${Math.round(lamp.x)}px ${Math.round(lamp.y)}px, #000 0%, #000 30%, rgba(0,0,0,${outside}) 100%)`;
    if (cv3d) { cv3d.style.webkitMaskImage = g3d; cv3d.style.maskImage = g3d; }
  }

  /* ── Tree colour: water light above, lamp-white below ─────
     Downwelling light loses red first (absorption), then everything turns into the
     muted blue of scattered daylight. The ROV lamp (white LED) restores true colour. */
  let lastTree = '';
  const WATER_SHALLOW = [176, 222, 220], WATER_DEEP = [128, 166, 204];
  function updateTreeColour(d) {
    const water = WATER_SHALLOW.map((v, i) => lerp(v, WATER_DEEP[i], clamp(d / 260)));
    const tint = lightTint(d);
    const under = clamp(d / 35);                                     // how much the water colours everything
    const amb = clamp(1 - Math.log10(1 + d) / 3.1);                   // ambient light, ~0 at 1.000 m
    const lk = lamp.k;
    const shade = (base) => base.map((v, i) => Math.round(lerp(lerp(v * lerp(1, tint[i], 0.35), water[i] * (v / 255 + 0.35), under), v, lk)));
    const edge = shade([236, 248, 252]);
    const leaf = shade([118, 176, 104]);
    const a = Math.max(amb, lk);
    const vars = `${edge}|${leaf}|${a.toFixed(2)}`;
    if (vars === lastTree) return;
    lastTree = vars;
    stage.style.setProperty('--edge', `rgba(${edge}, ${(0.82 * a + 0.16).toFixed(3)})`);
    stage.style.setProperty('--body', `rgba(${edge}, ${(0.16 * a + 0.04).toFixed(3)})`);
    stage.style.setProperty('--leaf', `rgba(${leaf}, ${(0.62 * a + 0.1).toFixed(3)})`);
    stage.style.setProperty('--leaf-edge', `rgba(${leaf}, ${(0.9 * a + 0.16).toFixed(3)})`);
  }

  /* ── Ocean (Three.js WebGL) ────────────────────────────── */
  const cv = $('#ocean');
  let W = 0, H = 0;
  let curDepth = 0;
  Ocean3D.init(cv);
  const cv3d = $('#tree3d');
  if (cv3d && window.Tree3D) Tree3D.init(cv3d);

  const caustics = $('.caustics');

  /* ── Reveal ────────────────────────────────────────────── */
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.2 });
  $$('[data-reveal]').forEach((n) => io.observe(n));

  /* ── Animals in the shared current ─────────────────────── */
  let ptrX = -1e4, ptrY = -1e4;
  addEventListener('pointermove', (e) => { ptrX = e.clientX; ptrY = e.clientY; }, { passive: true });
  function moveBeings(t, y, dt) {
    const ts = t / 1000;
    for (const b of beings) {
      const off = b.center - (y + vh / 2);
      if (Math.abs(off) > vh * 1.1) continue;                 // only what can be seen
      const ny = clamp(0.5 + off / vh);
      if (ff) ff.sampleTo(b.x, ny, t, fv);
      const carry = 26 * (1.1 - (b.emo ? b.emo.intensity : 0.4));  // light feelings drift more
      b.fx += (fv[0] * carry - b.fx) * 0.02;
      b.fy += (fv[1] * carry * 0.5 - b.fy) * 0.02;
      const m = b.move(ts, b.ph);
      let ex = 0, ey = 0;
      if (b.id === 'angst' || b.id === 'schreck') {            // fear scatters when approached
        const r = b.btn.getBoundingClientRect(), dx = r.left + r.width / 2 - ptrX, dy = r.top + r.height / 2 - ptrY, d = Math.hypot(dx, dy);
        const k = clamp(1 - d / 220); b.flee = lerp(b.flee || 0, k, 0.08);
        ex = (dx / (d || 1)) * b.flee * 46; ey = (dy / (d || 1)) * b.flee * 30;
      }
      b.btn.style.transform = `translate3d(${(b.fx + m[0] + ex).toFixed(1)}px, ${(b.fy + m[1] + ey).toFixed(1)}px, 0) rotate(${m[2].toFixed(2)}deg) scale(${m[3].toFixed(3)}, ${m[4].toFixed(3)})`;
      if (b.id === 'liebe' && b.parts.length === 2) {          // two bodies on one shared orbit
        b.parts.forEach((pt, i) => {
          const a = ts * 0.35 + i * Math.PI;
          pt.n.setAttribute('transform', `${pt.base} translate(${(cs(a) * 12).toFixed(1)} ${(sn(a) * 6).toFixed(1)})`);
        });
      }
    }
  }

  /* ── Whisper: name, branch, body region — no big UI card ─ */
  const wh = $('#whisper'), whDe = $('#whisper-de'), whAr = $('#whisper-ar'), whMeta = $('#whisper-meta'),
    whText = $('#whisper-text'), whFact = $('#whisper-fact'), whClose = $('#whisper-close');
  let whisperFor = null, whisperOpen = false;
  const met = new Set();
  const firstSentence = (txt) => (txt || '').split(/(?<=[.!?])\s/)[0];
  function fillWhisper(btn) {
    const wrap = btn.closest('.creature');
    const id = wrap && wrap.dataset.emo;
    const emo = EMO[id];
    const info = D.info[btn.dataset.info];
    if (emo) {
      whDe.textContent = emo.de; whAr.textContent = emo.ar;
      whMeta.textContent = `${info ? info.title : emo.creature} · ${emo.motion} · ${REGION[emo.bodyRegion][0]}`;
      whText.textContent = emo.text;
      whFact.textContent = info ? firstSentence(info.body) : (emo.sea || '');
      GlassTree.showBranch(emo.id);
      if (!met.has(emo.id)) { met.add(emo.id); markMet(emo.id); }
    } else if (info) {
      whDe.textContent = info.title; whAr.textContent = info.ar || '';
      whMeta.textContent = info.meta || '';
      whText.textContent = firstSentence(info.body);
      whFact.textContent = info.stats && info.stats[0] ? `${info.stats[0][0]}: ${info.stats[0][1]}` : '';
    }
    whFact.hidden = !whFact.textContent;
  }
  function placeWhisper() {
    const r = whisperFor.getBoundingClientRect();
    if (r.bottom < 40 || r.top > vh - 40) { hideWhisper(true); return; }
    const w = wh.offsetWidth, h = wh.offsetHeight;
    let x = r.left + r.width / 2 - w / 2, yy = r.top - h - 12;
    if (yy < 70) yy = r.bottom + 12;
    x = clamp(x, 12, vw - w - 12); yy = clamp(yy, 12, vh - h - 12);
    wh.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(yy)}px, 0)`;
  }
  function showWhisper(btn, open) {
    if (whisperOpen && whisperFor !== btn && !open) return;
    whisperFor = btn; whisperOpen = !!open;
    fillWhisper(btn);
    wh.classList.toggle('is-open', whisperOpen);
    wh.hidden = false;
    placeWhisper();
    if (whisperOpen) whClose.focus({ preventScroll: true });
  }
  function hideWhisper(force) {
    if (!whisperFor || (whisperOpen && !force)) return;
    const back = whisperOpen && force !== true ? whisperFor : null;
    wh.hidden = true; wh.classList.remove('is-open');
    whisperFor = null; whisperOpen = false;
    GlassTree.clearBranch();
    if (back) back.focus({ preventScroll: true });
  }
  beings.map((b) => b.btn).concat(sceneryBtns).forEach((btn) => {
    btn.addEventListener('pointerenter', () => showWhisper(btn, false));
    btn.addEventListener('pointerleave', () => hideWhisper(false));
    btn.addEventListener('focus', () => showWhisper(btn, false));
    btn.addEventListener('blur', () => setTimeout(() => { if (!wh.contains(document.activeElement)) hideWhisper(false); }, 0));
    btn.addEventListener('click', (e) => { e.preventDefault(); showWhisper(btn, true); });
  });
  whClose.addEventListener('click', () => hideWhisper('close'));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && whisperFor) hideWhisper('close'); });
  document.addEventListener('pointerdown', (e) => {
    if (whisperOpen && !wh.contains(e.target) && !whisperFor.contains(e.target)) hideWhisper(true);
  });

  /* ── Main loop ─────────────────────────────────────────── */
  let needsDraw = true, lastY = 0, lastT = performance.now(), lastTreeDepth = -1, tilt = 0, flowTilt = 0, lastZone = '';
  const ff = window.FlowField;
  function frame(t) {
    const dt = Math.min(64, t - lastT); lastT = t;
    const y = window.__getScrollY ? window.__getScrollY() : scrollY;
    const dY = y - lastY; lastY = y;
    if (dY !== 0 || needsDraw || !reduced) {
      const { depth, idx, ascent } = depthAt(y);
      const treeDepth = ascent ? 10935 : depth;
      curDepth = depth;
      lamp.k = clamp((depth - 600) / 700);
      updateLamp();
      if (ff) ff.update(depth);
      Ocean3D.draw({ t, dt: reduced ? 0 : dt, depth, lampX: lamp.x, lampY: lamp.y, lampK: lamp.k, scrollDelta: reduced ? 0 : dY, reduced });
      updateHud(depth, idx, ascent);
      hud.fill.style.transform = `scaleY(${clamp(y / Math.max(1, docH - vh)).toFixed(4)})`;

      if (Math.abs(treeDepth - lastTreeDepth) > 0.5 || needsDraw) {
        lastTreeDepth = treeDepth;
        const zone = zoneOf(treeDepth, idx);
        GlassTree.update(treeDepth, zone, reduced);
        updateTreeColour(treeDepth);
        caustics.style.opacity = clamp(1 - depth / 60).toFixed(3);
        if (zone !== lastZone) { lastZone = zone; root.dataset.zone = zone || 'surface'; }
      }
      const sec = ascent ? 'koerper' : sections[idx].el.id;
      if (root.dataset.section !== sec) root.dataset.section = sec;
      if (!reduced) {
        // organic tilt: scroll velocity + slow flow-field sway
        const flowComponent = ff ? ff.getSwayAngle(1, t) * 1.6 : 0;
        flowTilt += (flowComponent - flowTilt) * 0.012;
        tilt += (clamp(dY * 0.05, -2.5, 2.5) + flowTilt - tilt) * 0.06;
        treeSvg.style.transform = `rotate(${tilt.toFixed(3)}deg)`;
        for (const p of parallax) {
          const off = p.center - (y + vh / 2);
          if (Math.abs(off) < vh * 2) p.el.style.transform = `translate3d(0, ${(off * p.speed).toFixed(1)}px, 0)`;
        }
        moveBeings(t, y, dt);
      } else if (treeSvg.style.transform) treeSvg.style.transform = '';
      if (window.Tree3D) Tree3D.update({ depth: treeDepth, t, lampX: lamp.x, lampY: lamp.y, lampK: lamp.k, reduced, tilt });
      needsDraw = false;
      if (whisperFor) placeWhisper();
      if (!reduced && epiVisible) driftBody(t);
    }
    requestAnimationFrame(frame);
  }

  addEventListener('resize', () => { clearTimeout(measure.t); measure.t = setTimeout(measure, 120); });
  addEventListener('load', measure);
  applyMotion();
  measure();

  /* ── Body epilogue: tree ↔ creature ↔ body, bidirectional ──
     Positions come from the data model: every emotion sits in its bodyRegion. */
  const bodySvg = $('.body-svg'), beingsG = $('#body-beings');
  const regionLabel = $('#body-region-label'), focusBox = $('#body-focus'), chips = $('#body-emotions');
  const REGION_SHAPE = { face_neck: [160, 82, 26, 32], chest: [160, 220, 62, 60], abdomen: [160, 350, 52, 30] };
  const REGION_LINE = { face_neck: 'Wahrnehmung, Ausdruck, gesehen werden.', chest: 'Verbindung, Verlust, Sehnsucht.', abdomen: 'Das Existenzielle, das Verdichtete.' };
  const GLYPH = {
    fish: 'M-8 0C-4 -3.5 3 -3.5 6 0C3 3.5 -4 3.5 -8 0ZM5.5 0L10 -3.5L9 0L10 3.5Z',
    jelly: 'M-6 1C-6 -5 6 -5 6 1C4 0 2 1.5 0 0.5C-2 1.5 -4 0 -6 1ZM-4 1.5Q-5 5 -3.5 8.5M0 1.5Q1 6 0 10M4 1.5Q5 5 3.5 8.5',
    other: 'M0 -4.5C3 -4.5 4.5 -2 4.5 0C4.5 2.6 2.6 4.5 0 4.5C-2.6 4.5 -4.5 2.6 -4.5 0C-4.5 -2 -3 -4.5 0 -4.5Z'
  };
  const JELLY_INFO = ['siphonophore', 'atolla', 'ctenophore', 'vampire', 'dumbo'];
  const FISHY_INFO = ['sardines', 'turtle', 'whale', 'lanternfish', 'angler', 'snailfish'];
  const glyphKind = (e) => (e.place ? e.place.kind : JELLY_INFO.includes(e.info) ? 'jelly' : FISHY_INFO.includes(e.info) ? 'fish' : 'other');
  const glyphs = [];
  Object.keys(REGION).forEach((region) => {
    const list = TREE.filter((e) => e.bodyRegion === region);
    const [cx, cy, rx, ry] = REGION_SHAPE[region];
    list.forEach((e, i) => {
      const r = Math.sqrt((i + 0.5) / list.length), a = i * 2.39996 + 0.6;
      const x = cx + Math.cos(a) * r * rx, y = cy + Math.sin(a) * r * ry;
      const g = svgEl('g', { class: 'being', tabindex: 0, role: 'button', 'data-id': e.id, 'data-region': region,
        'aria-label': `${e.de} (${e.ar}) – ${REGION[region][0]}`, transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})` });
      const inner = svgEl('g', { class: 'being__body' });
      inner.append(svgEl('circle', { r: 11, class: 'being__hit' }), svgEl('path', { d: GLYPH[glyphKind(e)], class: `being__shape being__shape--${glyphKind(e)}` }));
      g.appendChild(inner);
      beingsG.appendChild(g);
      glyphs.push({ g, inner, e, x, y, ph: i * 1.3 + region.length, move: MOTION[e.id] || STILL });
      g.addEventListener('click', () => selectEmotion(e.id));
      g.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); selectEmotion(e.id); } });
    });
  });
  function markMet(id) { const gl = glyphs.find((o) => o.e.id === id); if (gl) gl.g.classList.add('is-met'); }

  let curRegion = null, curEmo = null;
  function renderChips(region) {
    chips.innerHTML = '';
    TREE.filter((e) => e.bodyRegion === region).forEach((e) => {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'chip'; b.dataset.id = e.id;
      if (e.id === curEmo) b.setAttribute('aria-pressed', 'true');
      const de = document.createElement('span'); de.textContent = e.de;
      const ar = document.createElement('span'); ar.lang = 'ar'; ar.dir = 'rtl'; ar.className = 'chip__ar'; ar.textContent = e.ar;
      b.append(de, ar);
      b.addEventListener('click', () => selectEmotion(e.id));
      li.appendChild(b); chips.appendChild(li);
    });
  }
  function setRegion(region) {
    curRegion = region;
    regionLabel.textContent = `${REGION[region][0]} · `;
    const arr = document.createElement('span'); arr.lang = 'ar'; arr.dir = 'rtl'; arr.textContent = REGION[region][1];
    regionLabel.appendChild(arr);
    $$('.body-region').forEach((r) => { const on = r.dataset.region === region; r.classList.toggle('is-active', on); r.setAttribute('aria-pressed', String(on)); });
    $$('.body-veins [data-region]').forEach((v) => v.classList.toggle('is-on', v.dataset.region === region));
    glyphs.forEach((o) => { o.g.classList.toggle('is-lit', o.e.bodyRegion === region); o.g.classList.toggle('is-dim', o.e.bodyRegion !== region); });
    renderChips(region);
  }
  function selectRegion(region) {
    curEmo = null;
    glyphs.forEach((o) => o.g.classList.remove('is-active'));
    setRegion(region);
    focusBox.innerHTML = '';
    const p = document.createElement('p'); p.className = 'body-focus__line'; p.textContent = REGION_LINE[region];
    focusBox.appendChild(p);
  }
  function selectEmotion(id) {
    const e = EMO[id]; if (!e) return;
    curEmo = id;
    setRegion(e.bodyRegion);
    glyphs.forEach((o) => o.g.classList.toggle('is-active', o.e.id === id));
    focusBox.innerHTML = '';
    const h = document.createElement('h3'); h.textContent = e.de;
    const ar = document.createElement('p'); ar.className = 'body-focus__ar'; ar.lang = 'ar'; ar.dir = 'rtl'; ar.textContent = e.ar;
    const meta = document.createElement('p'); meta.className = 'body-focus__meta'; meta.textContent = `${e.family} · ${e.creature} · ${e.motion}`;
    const txt = document.createElement('p'); txt.className = 'body-focus__text'; txt.textContent = e.text;
    focusBox.append(h, ar, meta, txt);
    if (e.sea) { const f = document.createElement('p'); f.className = 'body-focus__sea'; f.textContent = e.sea; focusBox.appendChild(f); }
    GlassTree.showBranch(id);
  }
  $$('.body-region').forEach((r) => {
    const go = () => selectRegion(r.dataset.region);
    r.addEventListener('click', go);
    r.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
  });

  // accessible list: same function without pointer precision
  const listBox = $('#body-list-items');
  Object.keys(REGION).forEach((region) => {
    const h = document.createElement('h3'); h.textContent = `${REGION[region][0]} · ${REGION[region][1]}`;
    const ul = document.createElement('ul');
    TREE.filter((e) => e.bodyRegion === region).forEach((e) => {
      const li = document.createElement('li'); const b = document.createElement('button');
      b.type = 'button'; b.textContent = `${e.de} – ${e.ar} · ${e.family}`;
      b.addEventListener('click', () => { selectEmotion(e.id); $('#body-detail').scrollIntoView({ block: 'nearest' }); });
      li.appendChild(b); ul.appendChild(li);
    });
    listBox.append(h, ul);
  });
  selectRegion('chest');

  // beings drift in the same current, only while the body is on screen
  let epiVisible = false;
  new IntersectionObserver((es) => es.forEach((e) => (epiVisible = e.isIntersecting))).observe(bodySvg);
  function driftBody(t) {
    const ts = t / 1000;
    for (const o of glyphs) {
      if (ff) ff.sampleTo(o.x / 320, o.y / 660, t, fv);
      const m = o.move(ts, o.ph);
      o.inner.setAttribute('transform', `translate(${(fv[0] * 2 + m[0] * 0.1).toFixed(2)} ${(fv[1] * 1.5 + m[1] * 0.1).toFixed(2)}) rotate(${(m[2] * 0.6).toFixed(1)}) scale(${m[3].toFixed(3)} ${m[4].toFixed(3)})`);
    }
  }

  /* subtle magnetic pull on the one primary action (GSAP-demo feel, vanilla) */
  if (finePointer) {
    $$('.hero__dive').forEach((btn) => {
      btn.addEventListener('pointermove', (e) => {
        if (reduced) return;
        const r = btn.getBoundingClientRect();
        const x = e.clientX - (r.left + r.width / 2);
        const y = e.clientY - (r.top + r.height / 2);
        btn.style.transform = `translate(${(x * 0.18).toFixed(1)}px, ${(y * 0.18).toFixed(1)}px)`;
      });
      btn.addEventListener('pointerleave', () => { btn.style.transform = ''; });
    });
  }

  requestAnimationFrame(frame);
})();
