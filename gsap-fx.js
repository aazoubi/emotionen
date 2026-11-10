/* Redesign „kinematisch“ — motion layer.
   ScrollSmoother · intro curtain · hero letters · chapter reveals (word, Arabic wipe,
   sentence, counting facts) · depth thresholds · depth rail marker · companion cursor.
   Rule: every motion means depth or arrival. Tempo slows with every zone. */
(function () {
  'use strict';
  if (typeof gsap === 'undefined') return;
  gsap.registerPlugin(ScrollTrigger, ScrollSmoother, SplitText, DrawSVGPlugin);

  var root = document.documentElement;
  var isReduced = function () { return root.classList.contains('reduced'); };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var nf = new Intl.NumberFormat('de-DE');

  /* ── 1. ScrollSmoother ─────────────────────────────────── */
  var smoother = ScrollSmoother.create({ wrapper: '#smooth-wrapper', content: '#smooth-content', smooth: 1.3, effects: false, smoothTouch: 0.1 });
  window.__getScrollY = function () { return smoother.scrollTop(); };
  window.__scrollTo = function (el) { smoother.scrollTo(el, true, 'top top'); };

  var reduced = isReduced();

  /* ── 2. Intro curtain: a horizon draws, the depth counts, the curtain lifts ── */
  var seen = false; try { seen = sessionStorage.getItem('baum-intro') === '1'; } catch (e) { /* no storage */ }
  var heroDelay = 0.2;
  if (!reduced && !seen) {
    var intro = document.createElement('div');
    intro.className = 'intro'; intro.setAttribute('aria-hidden', 'true');
    intro.innerHTML = '<div class="intro__line"></div><div class="intro__depth">0 m</div>';
    document.body.appendChild(intro);
    var depthEl = $('.intro__depth', intro), counter = { v: 0 };
    gsap.set(intro, { clipPath: 'inset(0 0 0% 0)' });
    gsap.timeline({ onComplete: function () { intro.remove(); try { sessionStorage.setItem('baum-intro', '1'); } catch (e) { /* not persisted */ } } })
      .to($('.intro__line', intro), { scaleX: 1, duration: 1.1, ease: 'expo.inOut' })
      .to(depthEl, { opacity: 1, duration: 0.4 }, 0.3)
      .to(counter, { v: 10935, duration: 1.2, ease: 'power2.in', onUpdate: function () { depthEl.textContent = nf.format(Math.round(counter.v)) + ' m'; } }, 0.35)
      .to(intro, { clipPath: 'inset(0 0 100% 0)', duration: 1.1, ease: 'expo.inOut' }, 1.6);
    heroDelay = 2.0;
  }

  /* ── 3. Hero: letters rise out of the water line; scrolling sinks them ── */
  var heroChars = [];
  $$('.hero__word').forEach(function (w) { heroChars = heroChars.concat(new SplitText(w, { type: 'chars', charsClass: 'char' }).chars); });
  if (!reduced) {
    gsap.timeline({ delay: heroDelay })
      .from('.hero .eyebrow', { opacity: 0, y: 10, duration: 0.8, ease: 'power2.out' })
      .from(heroChars, { yPercent: 112, rotate: 4, duration: 1.3, ease: 'expo.out', stagger: 0.05 }, 0.1)
      .from('.hero__lede, .hero .arabic', { opacity: 0, y: 16, duration: 1, ease: 'power3.out', stagger: 0.12 }, 0.7)
      .from('.hero__dive', { opacity: 0, duration: 1 }, 1.1);

    gsap.to('.hero__copy', { y: 180, opacity: 0, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: '55% top', scrub: true } });
    gsap.to('.hero__dive', { opacity: 0, ease: 'none', scrollTrigger: { trigger: '.hero', start: '5% top', end: '25% top', scrub: true } });
    gsap.to('.hero__waves', { y: -90, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
  }

  /* ── 4. Chapters ────────────────────────────────────────── */
  function parseFact(strong) {
    var m = strong.textContent.trim().match(/^([^\d]*)([\d.,]+)(.*)$/);
    if (!m) return null;
    return { pre: m[1], n: parseFloat(m[2].replace(/\./g, '').replace(',', '.')), post: m[3] };
  }

  $$('.chapter').forEach(function (ch, i) {
    var meta = $('.card__meta', ch), word = $('.chapter__word em', ch), ar = $('.chapter__ar', ch),
        line = $('.chapter__line', ch), fact = $('.fact', ch), more = $('.card__more', ch), strong = fact && $('strong', fact);
    var rule = document.createElement('span'); rule.className = 'chapter__rule'; rule.setAttribute('aria-hidden', 'true');
    meta.prepend(rule);

    word.parentNode.setAttribute('aria-label', word.textContent);
    var chars = new SplitText(word, { type: 'chars', charsClass: 'char' }).chars;
    chars.forEach(function (c) { c.setAttribute('aria-hidden', 'true'); });
    word.style.overflow = 'hidden';
    var words = line ? new SplitText(line, { type: 'words', wordsClass: 'w', mask: 'words' }).words : [];
    var fv = strong ? parseFact(strong) : null;

    if (reduced) return;
    var slow = 1 + i * 0.14;                      // each zone a little slower
    var tl = gsap.timeline({ paused: true, defaults: { ease: 'expo.out' } })
      .from(rule, { scaleX: 0, duration: 0.9 * slow, ease: 'expo.inOut' })
      .from(meta, { opacity: 0, x: -10, duration: 0.7 }, 0.15)
      .from(chars, { yPercent: 105, opacity: 0, filter: 'blur(8px)', duration: 1.25 * slow, stagger: 0.045 * slow }, 0.25)
      .from(ar, { clipPath: 'inset(0 0 0 100%)', duration: 1.2 * slow, ease: 'power3.inOut' }, 0.55)
      .from(words, { yPercent: 100, duration: 1 * slow, stagger: 0.03 }, 0.75)
      .from([fact, more].filter(Boolean), { opacity: 0, y: 14, duration: 0.9, stagger: 0.12, ease: 'power3.out' }, 1.0 * slow);
    if (fv) {
      var o = { v: 0 }, dec = fv.n % 1 ? 1 : 0;
      tl.to(o, { v: fv.n, duration: 1.6 * slow, ease: 'power3.out',
        onUpdate: function () { strong.textContent = fv.pre + (dec ? o.v.toFixed(1).replace('.', ',') : nf.format(Math.round(o.v))) + fv.post; } }, 1.0 * slow);
    }
    ScrollTrigger.create({
      trigger: ch, start: 'top 82%', once: true,
      onEnter: function (self) { tl.timeScale(Math.abs(self.getVelocity()) > 2200 ? 3 : 1).play(); }
    });
    // leaving: the text drifts upward slower than the water and dissolves
    gsap.to(ch, { y: -110, ease: 'none', scrollTrigger: { trigger: ch, start: 'top 25%', end: 'bottom -60%', scrub: true } });
    gsap.to(ch, { opacity: 0, ease: 'none', scrollTrigger: { trigger: ch, start: 'bottom 22%', end: 'bottom -18%', scrub: true } });
  });

  /* ── 5. Thresholds: a line is drawn across the screen at every boundary ── */
  $$('.zone[data-zone]').forEach(function (sec) {
    if (sec.classList.contains('finale')) return;
    var from = +sec.dataset.from;
    var t = document.createElement('div');
    t.className = 'threshold'; t.setAttribute('aria-hidden', 'true');
    t.innerHTML = '<span class="threshold__depth">' + (from ? nf.format(from) + ' m' : 'Unter der Oberfläche') + '</span><span class="threshold__line"></span><span class="threshold__name">' + sec.dataset.name + '</span>';
    sec.prepend(t);
    if (reduced) return;
    gsap.timeline({ scrollTrigger: { trigger: sec, start: 'top 92%', end: 'top 40%', scrub: 0.6 } })
      .from($('.threshold__line', t), { scaleX: 0, ease: 'none' })
      .from($('.threshold__depth', t), { opacity: 0, x: -14, ease: 'none' }, 0)
      .from($('.threshold__name', t), { opacity: 0, x: 14, ease: 'none' }, 0.4);
    // gone before it reaches the instruments at the top edge
    gsap.to(t, { opacity: 0, ease: 'none', scrollTrigger: { trigger: sec, start: 'top 26%', end: 'top 10%', scrub: true } });
  });

  /* ── 6. Finale + epilogue: lines rise in, slow ─────────── */
  $$('.finale__copy, .body-epilogue__copy').forEach(function (box) {
    box.classList.add('in');
    if (reduced) return;
    var parts = $$('.eyebrow, h2, p, a', box);
    gsap.from(parts, { opacity: 0, y: 26, duration: 1.8, ease: 'expo.out', stagger: 0.18,
      scrollTrigger: { trigger: box, start: 'top 88%', once: true } });
  });

  /* ── 7. Depth rail: a marker glides to the active zone ── */
  var nav = $('.zonenav ol');
  if (nav) {
    var marker = document.createElement('span'); marker.className = 'zonenav__marker'; marker.setAttribute('aria-hidden', 'true');
    nav.appendChild(marker);
    var place = function () {
      var on = $('a[data-on="true"] i', nav); if (!on) return;
      var y = on.getBoundingClientRect().top - nav.getBoundingClientRect().top + on.offsetHeight / 2;
      if (reduced) gsap.set(marker, { y: y }); else gsap.to(marker, { y: y, duration: 0.8, ease: 'expo.out' });
    };
    new MutationObserver(place).observe(nav, { attributes: true, subtree: true, attributeFilter: ['data-on'] });
    window.addEventListener('load', place); window.addEventListener('resize', place);
    setTimeout(place, 300);
  }

  /* ── 8. Companion cursor: grows on things you can open ── */
  if (matchMedia('(pointer: fine)').matches && !reduced) {
    var cur = document.createElement('div'); cur.className = 'cursor'; cur.setAttribute('aria-hidden', 'true');
    cur.innerHTML = '<span class="cursor__label">Öffnen</span>';
    document.body.appendChild(cur);
    var qx = gsap.quickTo(cur, 'x', { duration: 0.45, ease: 'power3.out' }), qy = gsap.quickTo(cur, 'y', { duration: 0.45, ease: 'power3.out' });
    var label = $('.cursor__label', cur);
    addEventListener('pointermove', function (e) {
      cur.classList.add('is-on'); qx(e.clientX); qy(e.clientY);
      var hit = e.target.closest && e.target.closest('a, button, .label, .being, .body-region');
      cur.classList.toggle('is-hover', !!hit);
      if (hit) label.textContent = hit.matches('a[href^="#"]') ? 'Springen' : 'Öffnen';
    }, { passive: true });
    document.addEventListener('pointerleave', function () { cur.classList.remove('is-on'); });
  }

  /* motion toggle at runtime: rebuild cleanly in the new state */
  var tgl = $('#motion-toggle');
  if (tgl) tgl.addEventListener('click', function () { setTimeout(function () { if (isReduced() !== reduced) location.reload(); }, 50); });

  /* ── 9. Tree draws itself (SVG fallback only) ─────────── */
  window.addEventListener('load', function () {
    ScrollTrigger.refresh();
    var edgePaths = $$('#branches .tree-edge path');
    if (!edgePaths.length || reduced) return;
    gsap.fromTo(edgePaths, { drawSVG: '0%' }, { drawSVG: '100%', duration: 1.6, stagger: { amount: 1.8 }, ease: 'power2.inOut', delay: heroDelay });
  });
})();
