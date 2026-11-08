/* Three.js WebGL tree — replaces SVG branch geometry with lit glass TubeGeometry.
   Labels, leaves, and flow-lines stay in tree.js / SVG for accessibility.
   Coordinate system: SVG space (0–800 x, 0–1000 y, y-down) matched via camera setup
   and renderer viewport clipped to the tree-stage's visible SVG area. */
window.Tree3D = (function () {
  'use strict';
  if (typeof THREE === 'undefined') {
    return { init: function () {}, update: function () {}, resize: function () {} };
  }

  var T = THREE;
  var clamp = function (v, a, b) { return Math.min(b === undefined ? 1 : b, Math.max(a === undefined ? 0 : a, v)); };

  /* ── deterministic branch generator — same seed as tree.js ── */
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  var rand = mulberry32(20240611);
  var R = function (a, b) { return a + rand() * (b - a); };
  var BASE = { x: 400, y: 640 };
  var MAX_LVL = 7, ROOT_LVL = 5;
  var segs = [], roots = [];

  function grow(x, y, ang, len, w, lvl) {
    var x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
    var bend = R(-0.28, 0.28) * len;
    var cx = (x + x2) / 2 + Math.cos(ang + Math.PI / 2) * bend;
    var cy = (y + y2) / 2 + Math.sin(ang + Math.PI / 2) * bend;
    var w2 = lvl === MAX_LVL ? 0.6 : w * 0.7;
    segs.push({ x: x, y: y, cx: cx, cy: cy, x2: x2, y2: y2, w1: w, w2: w2, lvl: lvl });
    if (lvl === MAX_LVL) return;
    var n = lvl < 1 ? 2 : rand() < 0.32 ? 3 : 2;
    var spread = lvl < 2 ? 0.55 : R(0.35, 0.62);
    for (var i = 0; i < n; i++) {
      var a = ang + (n === 2 ? (i ? spread : -spread) : (i - 1) * spread) + R(-0.12, 0.12);
      a = a * 0.86 + (-Math.PI / 2) * 0.14;
      a = Math.min(Math.max(a, -Math.PI + 0.12), -0.12);
      grow(x2, y2, a, len * R(0.72, 0.82), w2, lvl + 1);
    }
  }

  function rootGrow(x, y, ang, len, w, lvl) {
    var x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
    var bend = R(-0.35, 0.35) * len;
    var cx = (x + x2) / 2 + Math.cos(ang + Math.PI / 2) * bend;
    var cy = (y + y2) / 2 + Math.sin(ang + Math.PI / 2) * bend;
    var w2 = lvl === ROOT_LVL ? 0.6 : Math.max(1.2, w * 0.68);
    roots.push({ x: x, y: y, cx: cx, cy: cy, x2: x2, y2: y2, w1: w, w2: w2, lvl: lvl });
    if (lvl === ROOT_LVL) return;
    var n = rand() < 0.45 ? 2 : 1;
    for (var i = 0; i < n; i++) {
      var a = ang + (n === 2 ? (i ? 0.5 : -0.5) : R(-0.3, 0.3)) + R(-0.15, 0.15);
      a = a * 0.8 + (Math.PI / 2) * 0.2;
      a = Math.min(Math.max(a, 0.15), Math.PI - 0.15);
      rootGrow(x2, y2, a, len * R(0.78, 0.9), w2, lvl + 1);
    }
  }

  function generateTree() {
    grow(BASE.x, BASE.y, -Math.PI / 2 + 0.03, 175, 34, 0);
    var minY = Infinity, maxDX = 0;
    segs.forEach(function (s) {
      minY = Math.min(minY, s.y2, s.cy);
      maxDX = Math.max(maxDX, Math.abs(s.x2 - BASE.x), Math.abs(s.cx - BASE.x));
    });
    var k = Math.min(1, (BASE.y - 70) / (BASE.y - minY), 330 / maxDX);
    var sc = function (x, y) { return [BASE.x + (x - BASE.x) * k, BASE.y + (y - BASE.y) * k]; };
    segs.forEach(function (s) {
      var r;
      r = sc(s.x, s.y); s.x = r[0]; s.y = r[1];
      r = sc(s.cx, s.cy); s.cx = r[0]; s.cy = r[1];
      r = sc(s.x2, s.y2); s.x2 = r[0]; s.y2 = r[1];
    });
    [-1.15, -0.45, 0.1, 0.6, 1.2].forEach(function (a, i) {
      rootGrow(BASE.x + (i - 2) * 6, BASE.y - 4, Math.PI / 2 + a, R(62, 78), 16 - Math.abs(i - 2) * 2, 0);
    });
  }

  /* ── geometry utilities ──────────────────────────────────── */
  function mergeGeos(geos) {
    if (!geos.length) return null;
    var allPos = [], allNor = [], allUv = [], allIdx = [], base = 0;
    geos.forEach(function (g) {
      var p = g.attributes.position.array;
      var n = g.attributes.normal ? g.attributes.normal.array : null;
      var u = g.attributes.uv ? g.attributes.uv.array : null;
      var idx = g.index ? g.index.array : null;
      for (var i = 0; i < p.length; i++) allPos.push(p[i]);
      if (n) for (var i = 0; i < n.length; i++) allNor.push(n[i]);
      if (u) for (var i = 0; i < u.length; i++) allUv.push(u[i]);
      if (idx) for (var i = 0; i < idx.length; i++) allIdx.push(idx[i] + base);
      base += g.attributes.position.count;
    });
    var m = new T.BufferGeometry();
    m.setAttribute('position', new T.BufferAttribute(new Float32Array(allPos), 3));
    if (allNor.length) m.setAttribute('normal', new T.BufferAttribute(new Float32Array(allNor), 3));
    if (allUv.length) m.setAttribute('uv', new T.BufferAttribute(new Float32Array(allUv), 2));
    if (allIdx.length) m.setIndex(new T.BufferAttribute(new Uint32Array(allIdx), 1));
    return m;
  }

  function makeTube(seg, zOff, ts, rs) {
    var c = new T.QuadraticBezierCurve3(
      new T.Vector3(seg.x,  seg.y,  zOff),
      new T.Vector3(seg.cx, seg.cy, zOff * 0.6),
      new T.Vector3(seg.x2, seg.y2, zOff)
    );
    return new T.TubeGeometry(c, ts, Math.max(0.7, seg.w1 / 2), rs, false);
  }

  /* ── scene ───────────────────────────────────────────────── */
  var renderer, scene, camera;
  var pivotGroup, contentGroup, rootPivot, rootContent;
  var trunkMat, branchMat, rootMats = [];
  var W = 0, H = 0;
  var vbX = 0, vbY = 0, vbW = 800, vbH = 1000;
  var cachedVp = null;

  function buildBranches() {
    var thick = [], thin = [];
    segs.forEach(function (s) {
      /* thick trunk and primary branches: full TubeGeometry with more faces */
      if (s.w1 > 7) thick.push(makeTube(s, 0, 10, 7));
      /* fine secondary and tertiary branches: lighter geometry */
      else if (s.w1 > 1.8) thin.push(makeTube(s, 0, 5, 5));
    });

    if (thick.length) {
      var m = mergeGeos(thick);
      if (m) contentGroup.add(new T.Mesh(m, trunkMat));
      thick.forEach(function (g) { g.dispose(); });
    }
    if (thin.length) {
      var m = mergeGeos(thin);
      if (m) contentGroup.add(new T.Mesh(m, branchMat));
      thin.forEach(function (g) { g.dispose(); });
    }
  }

  function buildRoots() {
    var byLvl = {};
    roots.forEach(function (s) { if (!byLvl[s.lvl]) byLvl[s.lvl] = []; byLvl[s.lvl].push(s); });
    Object.keys(byLvl).sort(function (a, b) { return a - b; }).forEach(function (lvl) {
      var geos = byLvl[lvl].map(function (s) { return makeTube(s, 0, 4, 5); });
      var m = mergeGeos(geos);
      if (m) {
        var mat = trunkMat.clone();
        mat.opacity = 0;
        rootContent.add(new T.Mesh(m, mat));
        rootMats.push({ mat: mat, lvl: parseInt(lvl, 10) });
      }
      geos.forEach(function (g) { g.dispose(); });
    });
  }

  function buildScene() {
    scene = new T.Scene();

    /* lighting: ambient ocean hue + sharp directional from upper-right */
    scene.add(new T.AmbientLight(0xb8daf0, 1.6));
    var sun = new T.DirectionalLight(0xddeeff, 2.4);
    sun.position.set(300, 150, 200); scene.add(sun);
    var rim = new T.DirectionalLight(0x88c8e8, 0.9);
    rim.position.set(-100, 400, 100); scene.add(rim);

    /* glass / ice material for trunk — slight self-emission gives inner life */
    trunkMat = new T.MeshStandardMaterial({
      color: new T.Color(0.78, 0.94, 0.98),
      emissive: new T.Color(0.14, 0.42, 0.55),
      emissiveIntensity: 0.12,
      roughness: 0.08, metalness: 0.06,
      transparent: true, opacity: 0.90, side: T.DoubleSide
    });
    branchMat = new T.MeshStandardMaterial({
      color: new T.Color(0.86, 0.96, 1.0),
      roughness: 0.05, metalness: 0.04,
      transparent: true, opacity: 0.62, side: T.DoubleSide
    });

    /* pivot structure: rotation around BASE (400, 640) in SVG space */
    pivotGroup = new T.Group(); pivotGroup.position.set(BASE.x, BASE.y, 0);
    contentGroup = new T.Group(); contentGroup.position.set(-BASE.x, -BASE.y, 0);
    pivotGroup.add(contentGroup); scene.add(pivotGroup);

    rootPivot = new T.Group(); rootPivot.position.set(BASE.x, BASE.y, 0);
    rootContent = new T.Group(); rootContent.position.set(-BASE.x, -BASE.y, 0);
    rootPivot.add(rootContent); scene.add(rootPivot);

    buildBranches();
    buildRoots();
  }

  /* ── viewport: clip renderer to the visible SVG area ─────── */
  function computeViewport() {
    var stage = document.getElementById('tree-stage');
    if (!stage) return null;
    var r = stage.getBoundingClientRect();
    /* SVG preserveAspectRatio="xMidYMid meet" */
    var svgAR = vbW / vbH, contAR = r.width / r.height;
    var pw, ph, ox, oy;
    if (contAR > svgAR) {
      ph = r.height; pw = ph * svgAR; ox = (r.width - pw) / 2; oy = 0;
    } else {
      pw = r.width; ph = pw / svgAR; ox = 0; oy = (r.height - ph) / 2;
    }
    return { x: r.left + ox, y: r.top + oy, w: pw, h: ph };
  }

  function applyViewport(vp) {
    if (!vp || !renderer) return;
    /* THREE measures y from canvas BOTTOM */
    var ty = H - (vp.y + vp.h);
    renderer.setViewport(vp.x, ty, vp.w, vp.h);
    renderer.setScissor(vp.x, ty, vp.w, vp.h);
    renderer.setScissorTest(true);
    /* camera covers the SVG viewBox in world space; y-down because top < bottom */
    camera.left = vbX; camera.right = vbX + vbW;
    camera.top = vbY; camera.bottom = vbY + vbH;
    camera.updateProjectionMatrix();
  }

  /* ── public API ──────────────────────────────────────────── */
  function init(canvas) {
    renderer = new T.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true, powerPreference: 'default' });
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    /* OrthographicCamera(left, right, top, bottom, near, far)
       top=0, bottom=1000: SVG y=0 → NDC_y=1 (screen top); y=1000 → NDC_y=-1 (screen bottom) */
    camera = new T.OrthographicCamera(0, 800, 0, 1000, -200, 200);
    generateTree();
    buildScene();
    document.documentElement.classList.add('has-tree3d');
  }

  function update(o) {
    if (!renderer) return;
    var depth = o.depth || 0, lampK = o.lampK || 0, tilt = o.tilt || 0;

    /* opacity: fully visible until 5 000 m, then fades toward deep hadal */
    var fade = clamp(1 - (depth - 5000) / 4500);
    trunkMat.opacity = 0.90 * fade;
    branchMat.opacity = 0.62 * fade;

    /* self-emission mirrors ambient daylight: strong at surface, 0 below ~1 000 m */
    var amb = clamp(1 - Math.log10(1 + depth) / 3.1);
    trunkMat.emissiveIntensity = 0.12 * Math.max(amb, lampK * 0.6);

    /* lamp warmth */
    if (lampK > 0.02) {
      trunkMat.color.setRGB(0.78 + lampK * 0.14, 0.94, 0.98);
      trunkMat.opacity = Math.min(0.96, trunkMat.opacity + lampK * 0.08);
    } else {
      var t = clamp(depth / 2000);
      trunkMat.color.setRGB(0.78 - t * 0.1, 0.94 - t * 0.06, 0.98);
    }

    /* root reveal: level 0 appears at ~3 600 m, deepens per level */
    var g = Math.max(1 / 6, clamp((depth - 3600) / (10400 - 3600)));
    rootMats.forEach(function (r) {
      r.mat.opacity = clamp(g * 6 - r.lvl) * 0.78 * fade;
    });

    /* rotation — tilt is in CSS degrees; THREE rotation.z is in radians.
       Positive tilt = tree leans right (clockwise on screen). With the y-down
       camera setup, rotation.z = +θ produces the same CW screen rotation as
       CSS rotate(+θdeg) around the pivot. */
    if (pivotGroup) pivotGroup.rotation.z = tilt * Math.PI / 180;
    if (rootPivot) rootPivot.rotation.z = tilt * Math.PI / 180 * 0.4;

    if (!cachedVp) cachedVp = computeViewport();
    applyViewport(cachedVp);
    renderer.render(scene, camera);
  }

  function resize(w, h, dpr, narrow) {
    W = w; H = h;
    cachedVp = null;
    if (!renderer) return;
    renderer.setPixelRatio(Math.min(dpr || 1, 1.75));
    renderer.setSize(w, h, false);
    if (narrow) { vbX = -80; vbY = 60; vbW = 960; vbH = 960; }
    else { vbX = 0; vbY = 0; vbW = 800; vbH = 1000; }
  }

  return { init: init, update: update, resize: resize };
})();
