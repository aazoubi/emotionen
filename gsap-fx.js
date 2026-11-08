/* GSAP effects: ScrollSmoother, SplitText, DrawSVG, Velocity Skew */
(function () {
  'use strict';
  if (typeof gsap === 'undefined') return;

  gsap.registerPlugin(ScrollTrigger, ScrollSmoother, SplitText, DrawSVGPlugin);

  /* ── 1. ScrollSmoother ─────────────────────────────────────── */
  var smoother = ScrollSmoother.create({
    wrapper: '#smooth-wrapper',
    content: '#smooth-content',
    smooth: 1.4,
    effects: false,
    smoothTouch: 0.1,
  });

  window.__getScrollY = function() { return smoother.scrollTop(); };
  window.__scrollTo = function(el) { smoother.scrollTo(el, true); };

  /* ── 2. Velocity Skew ──────────────────────────────────────── */
  var skewCards = gsap.quickSetter('.card', 'skewY', 'deg');
  var skewTree  = gsap.quickSetter('#tree-stage', 'skewY', 'deg');
  var clamp3    = gsap.utils.clamp(-3, 3);
  var clamp1    = gsap.utils.clamp(-1.2, 1.2);

  ScrollTrigger.create({
    onUpdate: function(self) {
      var v = self.getVelocity();
      skewCards(clamp3(v / -280));
      skewTree(clamp1(v / -600));
    },
  });
  ScrollTrigger.addEventListener('scrollEnd', function() {
    gsap.to('.card',       { skewY: 0, duration: 0.9, ease: 'elastic.out(1, 0.4)', overwrite: true });
    gsap.to('#tree-stage', { skewY: 0, duration: 0.7, ease: 'power3.out', overwrite: true });
  });

  /* ── 3. SplitText on emotion words ────────────────────────── */
  document.querySelectorAll('.zone .card h2 em').forEach(function(em) {
    var split = new SplitText(em, { type: 'chars' });
    gsap.set(split.chars, { opacity: 0, y: 22, rotationX: -80 });
    ScrollTrigger.create({
      trigger: em.closest('.zone'),
      start: 'top 62%',
      once: true,
      onEnter: function() {
        gsap.to(split.chars, {
          opacity: 1, y: 0, rotationX: 0,
          stagger: { amount: 0.45 },
          duration: 0.75,
          ease: 'back.out(1.5)',
        });
      },
    });
  });

  /* ── 4. DrawSVG: tree draws itself on load ─────────────────── */
  window.addEventListener('load', function () {
    var edgePaths = Array.from(document.querySelectorAll('#branches .tree-edge path'));
    if (!edgePaths.length) return;

    edgePaths.sort(function(a, b) {
      var wa = parseFloat(a.getAttribute('stroke-width') || '1');
      var wb = parseFloat(b.getAttribute('stroke-width') || '1');
      return wb - wa;
    });

    gsap.set(edgePaths, { drawSVG: '0%' });
    gsap.to(edgePaths, {
      drawSVG: '100%',
      duration: 1.6,
      stagger: { amount: 1.8, ease: 'power1.inOut' },
      ease: 'power2.inOut',
      delay: 0.4,
    });
  });

})();
