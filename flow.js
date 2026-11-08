/* Shared flow field — ocean, tree, and creatures share one simulation clock.
   Two-octave layered trig approximates curl noise without external deps.
   Exposed as window.FlowField. */
window.FlowField = (function () {
  'use strict';

  var _depth = 0;

  /* ── Core sample ──────────────────────────────────────────
     Returns a {dx, dy} unit-ish vector at normalised coords (nx, ny).
     t = performance.now() milliseconds. */
  function sample(nx, ny, t) {
    var s = t * 0.00014;

    // Octave 1 — large-scale current direction
    var a1 = nx * 1.7 + s * 2.3;
    var b1 = ny * 2.0 + s * 1.5;
    var dx = Math.sin(a1 + Math.cos(b1 * 1.4)) * Math.cos(b1 + Math.sin(a1 * 1.3));
    var dy = Math.cos(a1 * 1.3 + Math.sin(b1)) * Math.sin(b1 * 1.5 + a1 * 0.7);

    // Octave 2 — fine turbulence
    var a2 = nx * 4.1 + s * 3.6;
    var b2 = ny * 5.3 + s * 2.8;
    dx += Math.sin(a2 + b2) * 0.28;
    dy += Math.cos(a2 - b2 * 0.9) * 0.28;

    // Depth bias: gentle upwelling near surface, slow downward drift in abyss
    dy += (_depth / 10935 - 0.25) * 0.4;

    return { dx: dx, dy: dy };
  }

  /* Allocation-free variant for per-particle use: writes [dx, dy] into out. */
  function sampleTo(nx, ny, t, out) {
    var s = t * 0.00014;
    var a1 = nx * 1.7 + s * 2.3, b1 = ny * 2.0 + s * 1.5;
    var a2 = nx * 4.1 + s * 3.6, b2 = ny * 5.3 + s * 2.8;
    out[0] = Math.sin(a1 + Math.cos(b1 * 1.4)) * Math.cos(b1 + Math.sin(a1 * 1.3)) + Math.sin(a2 + b2) * 0.28;
    out[1] = Math.cos(a1 * 1.3 + Math.sin(b1)) * Math.sin(b1 * 1.5 + a1 * 0.7) + Math.cos(a2 - b2 * 0.9) * 0.28 + (_depth / 10935 - 0.25) * 0.4;
    return out;
  }

  /* ── Branch sway ──────────────────────────────────────────
     Returns an angle offset (small float) for a given branch level.
     Trunk (lvl 0) barely moves; tips (lvl 6+) are most responsive.
     t = performance.now(). */
  function getSwayAngle(lvl, t) {
    var speed  = 0.000085;
    var amp    = 0.004 + lvl * 0.003;
    var phase  = lvl * 0.42;
    return Math.sin(t * speed * 1.1  + phase) * amp +
           Math.sin(t * speed * 0.73 + phase * 1.3) * amp * 0.5;
  }

  /* ── State update (call once per frame) ──────────────────── */
  function update(depth) { _depth = depth; }

  return { sample: sample, sampleTo: sampleTo, getSwayAngle: getSwayAngle, update: update };
})();
