/* Three.js tree — a living, translucent organism instead of drawn lines.
   Same deterministic growth as tree.js (labels, leaves and emotion branches stay aligned),
   plus: real depth (z), tapered limbs with grown-together forks, bark grain, sap moving
   through the core, fine twigs, and real leaves that let light through.
   Coordinate system: SVG viewBox space (y down), renderer clipped to the tree stage. */
window.Tree3D = (function () {
  'use strict';
  if (typeof THREE === 'undefined') {
    return { init: function () {}, update: function () {}, resize: function () {} };
  }
  var T = THREE;
  var clamp = function (v, a, b) { return Math.min(b === undefined ? 1 : b, Math.max(a === undefined ? 0 : a, v)); };

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  var rand = mulberry32(20240611);           // identical sequence to tree.js
  var R = function (a, b) { return a + rand() * (b - a); };
  var randZ = mulberry32(777);               // separate stream for depth: keeps 2D in sync
  var RZ = function (a, b) { return a + randZ() * (b - a); };
  var BASE = { x: 400, y: 640 };
  var MAX_LVL = 7, ROOT_LVL = 5;
  var segs = [], roots = [];

  function grow(x, y, z, ang, len, w, lvl, d0) {
    var x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
    var z2 = z + (lvl > 0 ? RZ(-0.55, 0.55) * len : 0);
    var bend = R(-0.28, 0.28) * len;
    var cx = (x + x2) / 2 + Math.cos(ang + Math.PI / 2) * bend;
    var cy = (y + y2) / 2 + Math.sin(ang + Math.PI / 2) * bend;
    var w2 = lvl === MAX_LVL ? 0.6 : w * 0.7;
    segs.push({ x: x, y: y, z: z, cx: cx, cy: cy, cz: (z + z2) / 2 + RZ(-0.1, 0.1) * len, x2: x2, y2: y2, z2: z2, w1: w, w2: w2, lvl: lvl, d0: d0, len: len });
    if (lvl === MAX_LVL) return;
    var n = lvl < 1 ? 2 : rand() < 0.32 ? 3 : 2;
    var spread = lvl < 2 ? 0.55 : R(0.35, 0.62);
    for (var i = 0; i < n; i++) {
      var a = ang + (n === 2 ? (i ? spread : -spread) : (i - 1) * spread) + R(-0.12, 0.12);
      a = a * 0.86 + (-Math.PI / 2) * 0.14;
      a = Math.min(Math.max(a, -Math.PI + 0.12), -0.12);
      grow(x2, y2, z2, a, len * R(0.72, 0.82), w2, lvl + 1, d0 + len);
    }
  }
  function rootGrow(x, y, z, ang, len, w, lvl, d0) {
    var x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len, z2 = z + RZ(-0.5, 0.5) * len;
    var bend = R(-0.35, 0.35) * len;
    var cx = (x + x2) / 2 + Math.cos(ang + Math.PI / 2) * bend;
    var cy = (y + y2) / 2 + Math.sin(ang + Math.PI / 2) * bend;
    var w2 = lvl === ROOT_LVL ? 0.6 : Math.max(1.2, w * 0.68);
    roots.push({ x: x, y: y, z: z, cx: cx, cy: cy, cz: (z + z2) / 2, x2: x2, y2: y2, z2: z2, w1: w, w2: w2, lvl: lvl, d0: d0, len: len });
    if (lvl === ROOT_LVL) return;
    var n = rand() < 0.45 ? 2 : 1;
    for (var i = 0; i < n; i++) {
      var a = ang + (n === 2 ? (i ? 0.5 : -0.5) : R(-0.3, 0.3)) + R(-0.15, 0.15);
      a = a * 0.8 + (Math.PI / 2) * 0.2;
      a = Math.min(Math.max(a, 0.15), Math.PI - 0.15);
      rootGrow(x2, y2, z2, a, len * R(0.78, 0.9), w2, lvl + 1, d0 + len);
    }
  }
  function generateTree() {
    grow(BASE.x, BASE.y, 0, -Math.PI / 2 + 0.03, 175, 34, 0, 0);
    var minY = Infinity, maxDX = 0;
    segs.forEach(function (s) { minY = Math.min(minY, s.y2, s.cy); maxDX = Math.max(maxDX, Math.abs(s.x2 - BASE.x), Math.abs(s.cx - BASE.x)); });
    var k = Math.min(1, (BASE.y - 70) / (BASE.y - minY), 330 / maxDX);
    var sc = function (x, y) { return [BASE.x + (x - BASE.x) * k, BASE.y + (y - BASE.y) * k]; };
    segs.forEach(function (s) {
      var r;
      r = sc(s.x, s.y); s.x = r[0]; s.y = r[1];
      r = sc(s.cx, s.cy); s.cx = r[0]; s.cy = r[1];
      r = sc(s.x2, s.y2); s.x2 = r[0]; s.y2 = r[1];
      s.z *= k; s.cz *= k; s.z2 *= k; s.len *= k; s.d0 *= k;
    });
    [-1.15, -0.45, 0.1, 0.6, 1.2].forEach(function (a, i) {
      rootGrow(BASE.x + (i - 2) * 6, BASE.y - 4, 0, Math.PI / 2 + a, R(62, 78), 16 - Math.abs(i - 2) * 2, 0, 0);
    });
  }

  /* ── Shaders ─────────────────────────────────────────────── */
  var NOISE = [
    'float h3(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719))) * 43758.5453); }',
    'float vn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);',
    ' return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),',
    '  mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }'
  ].join('\n');

  /* Water moves the tree: a long swell travels from the trunk to the tips (like kelp or a
     sea fan), a slower cross-current pushes in depth, fine wood flutters. Wave motion decays
     with depth (uSurge ~ e^(-d/90)), so the tree calms as it sinks; a slow deep current stays. */
  var SWAY = [
    'uniform float uTime, uSurge, uFreq, uDmax, uSway;',
    'vec3 water(vec3 p, float d, float w){',
    '  float k = clamp(d / uDmax, 0., 1.);',
    '  float bend = pow(k, 1.65);',
    '  float flex = 1. + 1.4 * pow(clamp(1. - w / 30., 0., 1.), 3.);',
    '  float t = uTime * uFreq;',
    '  float swell = sin(t - d * .0065) + .38 * sin(t * 1.71 - d * .012 + 1.3);',
    '  float cross = sin(t * .77 - d * .009 + p.x * .008 + 2.1);',
    '  vec3 o = vec3(swell * 26., 0., cross * 20.) * bend * flex * uSurge;',
    '  o.x += uSway * 10. * bend;',
    '  float fine = pow(clamp(1. - w / 3.5, 0., 1.), 2.);',
    '  o.x += sin(uTime * 2.4 + d * .06 + p.x * .05) * fine * 2.4 * (.35 + uSurge);',
    '  o.z += cos(uTime * 2.0 + d * .05) * fine * 1.8 * (.35 + uSurge);',
    '  o.y += abs(o.x) * .1 * k;',
    '  return p + o;',
    '}'
  ].join('\n');

  var WOOD_V = [
    'attribute float aDist, aW;',
    SWAY,
    'varying vec3 vN, vW, vP; varying vec2 vUv; varying float vDist, vWd;',
    'void main(){',
    '  vec3 p = water(position, aDist, aW);',
    // normal follows the bend approximately (finite difference along the limb is overkill here)
    '  vN = normalize(mat3(modelMatrix) * normal); vUv = uv; vDist = aDist; vWd = aW; vP = position;',
    '  vec4 wp = modelMatrix * vec4(p, 1.); vW = wp.xyz;',
    '  gl_Position = projectionMatrix * viewMatrix * wp;',
    '}'
  ].join('\n');
  var CAUSTIC = [
    // real refracted surface light: a moving net of bright lines, only near the surface
    'float caustic(vec2 p, float t){',
    '  vec2 i = p; float c = 1.; float inten = .006;',
    '  for (int n = 0; n < 3; n++) { float tt = t * (1. - (3.5 / float(n + 1)));',
    '    i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));',
    '    c += 1. / length(vec2(p.x / (sin(i.x + tt) / inten), p.y / (cos(i.y + tt) / inten))); }',
    '  c /= 3.; c = clamp(1.17 - pow(c, 1.4), 0., 1.); return pow(c, 7.);',
    '}'
  ].join('\n');
  var WOOD_F = [
    'uniform vec3 uTint, uPale, uDeep; uniform float uSun, uAmb, uLampK, uLampR, uTime, uOpacity, uSap, uCaus, uDmax; uniform vec2 uLamp;',
    'varying vec3 vN, vW, vP; varying vec2 vUv; varying float vDist, vWd;',
    NOISE, CAUSTIC,
    'void main(){',
    '  vec3 n = normalize(vN);',
    '  float fres = pow(1. - abs(n.z), 2.4);',
    // wood fibres run along the limb (no rings): coarse streaks + fine fibre + rare knots
    '  float ang = vUv.y * 6.28318;',
    '  vec3 q = vec3(cos(ang) * 2.2, sin(ang) * 2.2, vDist * .028);',
    '  float fib = vn(q) * .55 + vn(q * vec3(3.4, 3.4, 4.)) * .3 + vn(q * vec3(9., 9., 12.)) * .15;',
    '  float knot = smoothstep(.82, .95, vn(vec3(cos(ang) * 1.4, sin(ang) * 1.4, vDist * .012 + 7.)));',
    '  float grain = .8 + .3 * fib - knot * .18;',
    '  vec3 L = normalize(vec3(.28, -1., .5));',                        // light from the surface (y points down)
    '  float wrap = clamp((dot(n, L) + .4) / 1.4, 0., 1.);',
    '  float occ = mix(.62, 1., smoothstep(0., .7, vDist / uDmax));',  // inner wood sits in the crown's shade
    '  vec2 dl = vW.xy - uLamp; float fall = uLampK * (1. - smoothstep(.12, 1., length(dl) / uLampR));',
    '  vec3 Ll = normalize(vec3(-dl, uLampR * .6));',
    '  float lam = max(dot(n, Ll), 0.);',
    '  vec3 body = mix(uDeep, uPale, wrap * .75 + .25) * grain;',
    '  vec3 sun = uTint * uSun;',
    '  vec3 c = body * (sun * (wrap * .95 + .18) * occ + uAmb * vec3(.55, .68, .86) + vec3(1., .96, .9) * fall * (lam * .95 + .18));',
    '  float top = clamp(-n.y * .8 + .45, 0., 1.);',
    '  float ca = caustic(vec2(vP.x * .016 + vP.z * .01, vP.y * .012 + vP.z * .016) * 6.28, uTime * .5);',
    '  c += min(ca, 1.) * top * uCaus * sun * .55;',
    '  vec3 H = normalize(L + vec3(0., 0., 1.));',
    '  c += pow(max(dot(n, H), 0.), 42.) * .32 * (sun + fall);',            // wet sheen
    '  c += fres * uPale * (.22 * uSun + .3 * fall + uAmb * .45);',           // light passing the thin rim
    '  float sap = pow(.5 + .5 * sin(vDist * .02 - uTime * 1.0), 12.) * (1. - fres) * uSap;',
    '  c += sap * vec3(.6, .84, .82) * (uSun * .35 + fall * .5 + uAmb * .6);',
    '  float a = mix(.97, .62, fres) * uOpacity;',
    '  gl_FragColor = vec4(c, a);',
    '}'
  ].join('\n');

  var LEAF_V = [
    'attribute float aOp, aId;',
    SWAY,
    'uniform vec2 uBase;',
    'varying vec3 vN, vW; varying vec2 vP; varying float vOp, vId;',
    'void main(){',
    '  vec3 p = position;',
    '  p.z += sin(uTime * 2.6 + aId * 1.7) * 2.2 * (p.x / 18.) * (.4 + uSurge);',   // blade flutters from the stalk
    '  vec4 lp = instanceMatrix * vec4(p, 1.);',
    '  float d = length(lp.xy - uBase) * 1.12;',
    '  lp.xyz = water(lp.xyz, d, .8);',
    '  vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);',
    '  vP = position.xy; vOp = aOp; vId = aId;',
    '  vec4 wp = modelMatrix * lp; vW = wp.xyz;',
    '  gl_Position = projectionMatrix * viewMatrix * wp;',
    '}'
  ].join('\n');
  var LEAF_F = [
    'uniform vec3 uTint, uCol; uniform float uSun, uAmb, uLampK, uLampR; uniform vec2 uLamp;',
    'varying vec3 vN, vW; varying vec2 vP; varying float vOp, vId;',
    NOISE,
    'void main(){',
    '  vec3 n = normalize(vN); float facing = n.z; if (n.z < 0.) n = -n;',
    '  vec3 L = normalize(vec3(.25, -1., .55));',
    '  float dif = max(dot(n, L), 0.);',
    // veins: midrib and lateral veins, lighter where light passes through
    '  float mid = 1. - smoothstep(0., .5, abs(vP.y));',
    '  float lat = 1. - smoothstep(0., .35, abs(fract(vP.x * .28 - abs(vP.y) * .22) - .5) * 2.4);',
    '  float hue = h3(vec3(vId, 1., 2.)), hue2 = h3(vec3(vId, 5., 9.));',
    '  vec3 base = mix(uCol, vec3(.52, .58, .3), hue * .55) * (.78 + .3 * hue2) * (.9 + .15 * vn(vec3(vP * .6, vId)));',
    '  base = mix(base, vec3(.36, .44, .38), smoothstep(.75, 1., hue2) * .5);',
    '  base = mix(base, base * 1.35 + .04, max(mid, lat * .45));',
    '  float trans = (1. - dif) * .55;',                                    // light from above shines through
    '  vec2 dl = vW.xy - uLamp; float fall = uLampK * (1. - smoothstep(.15, 1., length(dl) / uLampR));',
    '  vec3 c = base * (uTint * uSun * (dif * .7 + .28 + trans) + uAmb * vec3(.5, .62, .8) + fall * .9);',
    '  c += pow(max(dot(n, normalize(L + vec3(0., 0., 1.))), 0.), 30.) * .18 * uSun;',
    '  gl_FragColor = vec4(c, .92 * vOp);',
    '}'
  ].join('\n');

  /* ── Real tree (glTF): Jacaranda by Rico Cilliers / Poly Haven, CC0 ─────────
     Geometry is baked into tree space (SVG coords, y down). Same water(), same light model
     as the procedural wood, but with photographed bark/leaf textures. Leaf textures sit on
     black: alpha comes from luminance, so the simplified leaf geometry still reads as leaflets.
     Leaves are shed per cluster with the same depth law as tree.js (log-uniform 40–1.100 m). */
  var GLB_V = [
    SWAY,
    'uniform vec2 uBase; uniform float uPartW;',
    'varying vec3 vN, vW, vP; varying vec2 vUv; varying float vDist;',
    'void main(){',
    '  float d = length(position.xy - uBase) * 1.08;',
    '  float w = uPartW > 20. ? max(3., uPartW - d * .11) : uPartW;',   // trunk tapers: stiff below, supple above
    '  vec3 p = water(position, d, w);',
    '  vN = normalize(mat3(modelMatrix) * normal); vUv = uv; vDist = d; vP = position;',
    '  vec4 wp = modelMatrix * vec4(p, 1.); vW = wp.xyz;',
    '  gl_Position = projectionMatrix * viewMatrix * wp;',
    '}'
  ].join('\n');
  var GLB_F = [
    'uniform sampler2D uMap; uniform vec3 uTint; uniform float uSun, uAmb, uLampK, uLampR, uTime, uOpacity, uCaus, uDmax, uDepth, uLeaf; uniform vec2 uLamp;',
    'varying vec3 vN, vW, vP; varying vec2 vUv; varying float vDist;',
    NOISE, CAUSTIC,
    'void main(){',
    '  vec4 tx = texture2D(uMap, vUv);',
    '  vec3 base = tx.rgb;',
    '  if (uLeaf > .5) {',
    '    float a = smoothstep(.05, .13, max(base.r, max(base.g, base.b)));',
    '    float h = h3(floor(vP / 26.) + 3.);',                                   // one cluster = one twig
    '    float th = exp(mix(log(40.), log(1100.), h));',
    '    float q = clamp((uDepth - th) / (th * .35 + 60.), 0., 1.);',
    '    float erode = vn(vP * .22) * .85 + .1;',                               // leaflets go in patches, not all at once
    '    if (a < .5 || (1. - pow(q, 1.4)) < erode) discard;',
    '    base *= mix(1., .82, q);',                                            // the last leaves dull before they go
    '  }',
    '  float lum = dot(base, vec3(.299, .587, .114));',
    '  base = mix(vec3(lum), base, .72) * (uLeaf > .5 ? 1.85 : 2.4);   // photographed albedo is dark; lift to read under water',                              // stone & deep-sea tones: muted, never warm surfaces
    '  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;',
    '  float fres = pow(1. - abs(n.z), 2.4);',
    '  vec3 L = normalize(vec3(.28, -1., .5));',
    '  float wrap = clamp((dot(n, L) + .4) / 1.4, 0., 1.);',
    '  float occ = mix(.7, 1., smoothstep(0., .8, vDist / uDmax));',
    '  vec2 dl = vW.xy - uLamp; float fall = uLampK * (1. - smoothstep(.12, 1., length(dl) / uLampR));',
    '  float lam = max(dot(n, normalize(vec3(-dl, uLampR * .6))), 0.);',
    '  vec3 sun = uTint * uSun;',
    '  float trans = uLeaf * (1. - wrap) * .45;',                               // light through thin leaves
    '  vec3 c = base * (sun * (wrap * .95 + .2 + trans) * occ + uAmb * vec3(.55, .68, .86) + vec3(1., .96, .9) * fall * (lam * .95 + .2));',
    '  float top = clamp(-n.y * .8 + .45, 0., 1.);',
    '  float ca = caustic(vec2(vP.x * .016 + vP.z * .01, vP.y * .012 + vP.z * .016) * 6.28, uTime * .5);',
    '  c += base * min(ca, 1.) * top * uCaus * sun * 1.1;',
    '  c += pow(max(dot(n, normalize(L + vec3(0., 0., 1.))), 0.), 42.) * .18 * (sun + fall) * (1. - uLeaf * .6);',   // wet sheen
    '  c += fres * vec3(.8, .84, .84) * (.1 * uSun + .2 * fall + uAmb * .3) * (1. - uLeaf);',
    '  gl_FragColor = vec4(c, uOpacity);',
    '}'
  ].join('\n');

  var procMeshes = [], glbReady = false;
  function loadGLB(content) {
    if (!T.GLTFLoader) { showProcedural(); return; }
    var fallback = setTimeout(showProcedural, 6000);   // slow network: show the drawn tree meanwhile
    new T.GLTFLoader().load('assets/baum.glb', function (gltf) {
      clearTimeout(fallback);
      try { buildFromGLB(gltf, content); } catch (e) { console.warn('[baum] GLB', e); showProcedural(); }
    }, undefined, function (e) { clearTimeout(fallback); console.warn('[baum] GLB nicht geladen, prozeduraler Baum', e); showProcedural(); });
  }
  function showProcedural() {
    if (glbReady) return;
    procMeshes.forEach(function (m) { m.visible = true; });
  }

  function buildFromGLB(gltf, content) {
    gltf.scene.updateMatrixWorld(true);
    var parts = [];
    gltf.scene.traverse(function (o) { if (o.isMesh) parts.push(o); });
    if (!parts.length) throw new Error('leer');
    // measure: whole tree for scale, trunk for the foot
    var box = new T.Box3(), foot = new T.Box3();
    parts.forEach(function (m) {
      var b = new T.Box3().setFromObject(m); box.union(b);
      if (/trunk/i.test(m.material.name)) foot.union(b);
    });
    if (foot.isEmpty()) foot.copy(box);
    var fc = foot.getCenter(new T.Vector3());
    var k = Math.min((BASE.y - 112) / (box.max.y - box.min.y), 660 / (box.max.x - box.min.x));
    // model (y up, metres) → tree space (y down, SVG units); trunk foot on BASE
    var M = new T.Matrix4().makeScale(k, -k, k);
    M.premultiply(new T.Matrix4().makeTranslation(BASE.x, BASE.y, 0));
    M.multiply(new T.Matrix4().makeTranslation(-fc.x, -box.min.y, -fc.z));
    var dmax = 1;
    parts.forEach(function (m) {
      var g = m.geometry.clone();
      ['position', 'normal', 'uv'].forEach(function (an) {   // quantized (int16/int8) → float, or the bake would clamp to [-1, 1]
        var at = g.attributes[an];
        if (!at || at.array instanceof Float32Array) return;
        var f = new Float32Array(at.count * at.itemSize);
        var get = [at.getX, at.getY, at.getZ, at.getW];   // these denormalize in r160
        for (var i = 0; i < at.count; i++) for (var c = 0; c < at.itemSize; c++) f[i * at.itemSize + c] = get[c].call(at, i);
        g.setAttribute(an, new T.BufferAttribute(f, at.itemSize));
      });
      g.applyMatrix4(new T.Matrix4().multiplyMatrices(M, m.matrixWorld));
      if (g.index) {   // y-flip mirrors the winding: restore it so FrontSide stays the outside
        var ix = g.index.array;
        for (var i = 0; i < ix.length; i += 3) { var t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
      }
      ['color', 'color_1', 'tangent'].forEach(function (a) { if (g.attributes[a]) g.deleteAttribute(a); });
      g.computeBoundingSphere();
      var pos = g.attributes.position;
      for (var j = 0; j < pos.count; j += 7) dmax = Math.max(dmax, Math.hypot(pos.getX(j) - BASE.x, pos.getY(j) - BASE.y) * 1.08);
      var name = m.material.name || '', leaf = /leaf|leaves/i.test(name), trunk = /trunk/i.test(name);
      var map = m.material.map;
      if (map) { map.colorSpace = T.NoColorSpace; map.anisotropy = 4; map.needsUpdate = true; }
      var mat = new T.ShaderMaterial({
        uniforms: {
          uTime: shared.uTime, uSun: shared.uSun, uAmb: shared.uAmb, uTint: shared.uTint, uLamp: shared.uLamp, uLampK: shared.uLampK, uLampR: shared.uLampR, uSway: shared.uSway,
          uSurge: shared.uSurge, uFreq: shared.uFreq, uDmax: shared.uDmax, uCaus: shared.uCaus, uBase: shared.uBase, uDepth: shared.uDepth,
          uMap: { value: map }, uLeaf: { value: leaf ? 1 : 0 }, uPartW: { value: trunk ? 34 : leaf ? 0.8 : 3 }, uOpacity: { value: 1 }
        },
        vertexShader: GLB_V, fragmentShader: GLB_F,
        transparent: true, depthWrite: true, side: leaf ? T.DoubleSide : T.FrontSide
      });
      var mesh = new T.Mesh(g, mat);
      mesh.frustumCulled = false; mesh.renderOrder = trunk ? 2 : leaf ? 3 : 1;
      content.add(mesh);
      woodMats.push(mat);
    });
    shared.uDmax.value = dmax;
    glbReady = true;
    procMeshes.forEach(function (m) { m.visible = false; });
    document.documentElement.classList.add('has-glb-tree');
  }

  /* ── Geometry ──────────────────────────────────────────── */
  // tapered tube along a quadratic curve, with distance-from-root and width per vertex
  function taperTube(s, ts, rs) {
    var c = new T.QuadraticBezierCurve3(new T.Vector3(s.x, s.y, s.z), new T.Vector3(s.cx, s.cy, s.cz), new T.Vector3(s.x2, s.y2, s.z2));
    var g = new T.TubeGeometry(c, ts, Math.max(0.6, s.w1 / 2), rs, false);
    var pos = g.attributes.position, uv = g.attributes.uv, n = pos.count;
    var dist = new Float32Array(n), wid = new Float32Array(n), P = new T.Vector3(), V = new T.Vector3();
    for (var i = 0; i < n; i++) {
      var u = uv.getX(i);
      c.getPoint(u, P);
      var w = s.w1 + (s.w2 - s.w1) * Math.pow(u, 0.9);
      var f = Math.max(0.6, w / 2) / Math.max(0.6, s.w1 / 2);
      V.fromBufferAttribute(pos, i).sub(P).multiplyScalar(f).add(P);
      pos.setXYZ(i, V.x, V.y, V.z);
      dist[i] = s.d0 + u * s.len; wid[i] = w;
    }
    g.setAttribute('aDist', new T.BufferAttribute(dist, 1));
    g.setAttribute('aW', new T.BufferAttribute(wid, 1));
    g.computeVertexNormals();
    return g;
  }
  // forks grow together: a soft sphere where a limb leaves its parent
  function joint(s) {
    var r = Math.max(0.6, s.w1 / 2) * 1.03;   // a slight node, like grown wood
    var g = new T.SphereGeometry(r, 14, 10);
    g.translate(s.x, s.y, s.z);
    var n = g.attributes.position.count;
    g.setAttribute('aDist', new T.BufferAttribute(new Float32Array(n).fill(s.d0), 1));
    g.setAttribute('aW', new T.BufferAttribute(new Float32Array(n).fill(s.w1), 1));
    return g;
  }
  function merge(geos) {
    if (!geos.length) return null;
    var names = ['position', 'normal', 'uv', 'aDist', 'aW'], sizes = { position: 3, normal: 3, uv: 2, aDist: 1, aW: 1 };
    var out = {}, idx = [], base = 0;
    names.forEach(function (k) { out[k] = []; });
    geos.forEach(function (g) {
      names.forEach(function (k) { var a = g.attributes[k]; if (a) for (var i = 0; i < a.array.length; i++) out[k].push(a.array[i]); });
      if (g.index) for (var i = 0; i < g.index.array.length; i++) idx.push(g.index.array[i] + base);
      base += g.attributes.position.count;
      g.dispose();
    });
    var m = new T.BufferGeometry();
    names.forEach(function (k) { m.setAttribute(k, new T.BufferAttribute(new Float32Array(out[k]), sizes[k])); });
    m.setIndex(new T.BufferAttribute(new Uint32Array(idx), 1));
    return m;
  }

  /* ── Scene ─────────────────────────────────────────────── */
  var renderer, scene, camera;
  var pivotGroup, rootPivot;
  var woodMats = [], rootMats = [], leafMesh, leafMat, leafOp, leafCount = 0, lastLeafVersion = -1;
  var shared;
  var W = 0, H = 0, vbX = 0, vbY = 0, vbW = 800, vbH = 1000, cachedVp = null;

  function woodMat(pale, deep, sap) {
    var m = new T.ShaderMaterial({
      uniforms: {
        uTime: shared.uTime, uSun: shared.uSun, uAmb: shared.uAmb, uTint: shared.uTint, uLamp: shared.uLamp, uLampK: shared.uLampK, uLampR: shared.uLampR, uSway: shared.uSway,
        uSurge: shared.uSurge, uFreq: shared.uFreq, uDmax: shared.uDmax, uCaus: shared.uCaus,
        uPale: { value: new T.Color(pale[0], pale[1], pale[2]) }, uDeep: { value: new T.Color(deep[0], deep[1], deep[2]) },
        uOpacity: { value: 1 }, uSap: { value: sap }
      },
      vertexShader: WOOD_V, fragmentShader: WOOD_F, transparent: true, side: T.FrontSide, depthWrite: true
    });
    woodMats.push(m);
    return m;
  }

  function buildScene() {
    scene = new T.Scene();
    shared = {
      uTime: { value: 0 }, uSun: { value: 1 }, uTint: { value: new T.Vector3(1, 1, 1) },
      uLamp: { value: new T.Vector2(0, 0) }, uLampK: { value: 0 }, uLampR: { value: 300 }, uSway: { value: 0 },
      uAmb: { value: 0.2 }, uSurge: { value: 1 }, uFreq: { value: 0.9 }, uCaus: { value: 1 },
      uDmax: { value: segs.reduce(function (m, q) { return Math.max(m, q.d0 + q.len); }, 1) }, uDepth: { value: 0 }, uBase: { value: new T.Vector2(BASE.x, BASE.y) }
    };
    pivotGroup = new T.Group(); pivotGroup.position.set(BASE.x, BASE.y, 0);
    var content = new T.Group(); content.position.set(-BASE.x, -BASE.y, 0);
    pivotGroup.add(content); scene.add(pivotGroup);
    rootPivot = new T.Group(); rootPivot.position.set(BASE.x, BASE.y, 0);
    var rootContent = new T.Group(); rootContent.position.set(-BASE.x, -BASE.y, 0);
    rootPivot.add(rootContent); scene.add(rootPivot);

    var trunkM = woodMat([0.9, 0.9, 0.86], [0.3, 0.33, 0.34], 0.55);
    var limbM = woodMat([0.92, 0.92, 0.88], [0.36, 0.39, 0.4], 0.45);
    var thick = [], thin = [], twigs = [];
    segs.forEach(function (s) {
      if (s.w1 > 7) { thick.push(taperTube(s, 14, 12)); if (s.lvl > 0) thick.push(joint(s)); }
      else if (s.w1 > 1.6) { thin.push(taperTube(s, 6, 6)); if (s.w1 > 2.6) thin.push(joint(s)); }
      else twigs.push(s);
    });
    var mt = merge(thick); if (mt) { var a = new T.Mesh(mt, trunkM); a.frustumCulled = false; a.renderOrder = 2; content.add(a); procMeshes.push(a); }
    var mn = merge(thin); if (mn) { var b = new T.Mesh(mn, limbM); b.frustumCulled = false; b.renderOrder = 1; content.add(b); procMeshes.push(b); }

    // finest twigs: real tapered wood, so the crown ends in fine branching, not lines
    var twigM = woodMat([0.93, 0.93, 0.9], [0.42, 0.45, 0.46], 0.2);
    var tgeo = twigs.map(function (s) { var q = Object.assign({}, s, { w1: Math.max(1.1, s.w1), w2: 0.45 }); return taperTube(q, 4, 4); });
    var mtw = merge(tgeo); if (mtw) { var tw = new T.Mesh(mtw, twigM); tw.frustumCulled = false; tw.renderOrder = 0; content.add(tw); procMeshes.push(tw); }

    // roots: one material per level so they can grow in with depth
    var byLvl = {};
    roots.forEach(function (s) { (byLvl[s.lvl] = byLvl[s.lvl] || []).push(s); });
    Object.keys(byLvl).forEach(function (lvl) {
      var geos = [];
      byLvl[lvl].forEach(function (s) { geos.push(taperTube(s, 8, 8)); if (s.w1 > 3) geos.push(joint(s)); });
      var m = woodMat([0.6, 0.58, 0.55], [0.18, 0.18, 0.18], 0.35);   // stone-grey bark, matches the real trunk
      m.uniforms.uOpacity.value = 0;
      var mm = new T.Mesh(merge(geos), m); mm.frustumCulled = false; rootContent.add(mm);
      rootMats.push({ mat: m, lvl: parseInt(lvl, 10) });
    });
    woodMats.splice(woodMats.indexOf(trunkM) + 3);   // trunk, limbs, twigs; roots fade separately

    buildLeaves(content);
    // the real tree replaces trunk, limbs, twigs and resting leaves once it has loaded
    procMeshes.forEach(function (m) { m.visible = false; });
    loadGLB(content);
  }

  function buildLeaves(content) {
    var leaves = (window.GlassTree && GlassTree.leaves) ? GlassTree.leaves() : [];
    leafCount = leaves.length;
    if (!leafCount) return;
    var s = new T.Shape();
    s.moveTo(0, 0); s.lineTo(2.2, -0.35); s.bezierCurveTo(4, -6.6, 11.5, -6.4, 18.5, 0); s.bezierCurveTo(11.5, 5.8, 4, 6.2, 2.2, 0.35); s.lineTo(0, 0);
    var g = new T.ShapeGeometry(s, 10);
    var p = g.attributes.position;
    for (var i = 0; i < p.count; i++) { var x = p.getX(i), y = p.getY(i); p.setZ(i, 0.9 * (y / 6) * (y / 6) * 3 - 0.012 * x * x); }   // cupped, arched blade
    g.computeVertexNormals();
    leafOp = new Float32Array(leafCount);
    var ids = new Float32Array(leafCount);
    for (var k = 0; k < leafCount; k++) ids[k] = k;
    g.setAttribute('aOp', new T.InstancedBufferAttribute(leafOp, 1));
    g.setAttribute('aId', new T.InstancedBufferAttribute(ids, 1));
    leafMat = new T.ShaderMaterial({
      uniforms: { uTime: shared.uTime, uTint: shared.uTint, uSun: shared.uSun, uAmb: shared.uAmb, uLamp: shared.uLamp, uLampK: shared.uLampK, uLampR: shared.uLampR,
        uSurge: shared.uSurge, uFreq: shared.uFreq, uDmax: shared.uDmax, uSway: shared.uSway, uBase: shared.uBase,
        uCol: { value: new T.Color(0.33, 0.47, 0.29) } },
      vertexShader: LEAF_V, fragmentShader: LEAF_F, transparent: true, side: T.DoubleSide, depthWrite: false
    });
    leafMesh = new T.InstancedMesh(g, leafMat, leafCount);
    leafMesh.frustumCulled = false; leafMesh.renderOrder = 3;
    var zr = mulberry32(31);
    leaves.forEach(function (L) { L.z3 = (zr() - 0.5) * 120; L.tilt = (zr() - 0.5) * 2.2; L.roll = (zr() - 0.5) * 1.4; });
    content.add(leafMesh);
    window.__leaves3d = true;
    document.documentElement.classList.add('has-leaves3d');
  }

  var M4 = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P3 = new T.Vector3(), S3 = new T.Vector3();
  var leafMode = '';
  function syncLeaves(reduced) {
    if (!leafMesh) return;
    var v = GlassTree.leafVersion(), mode = (glbReady ? 'g' : 'p') + (reduced ? 'r' : '');
    if (v === lastLeafVersion && mode === leafMode) return;
    lastLeafVersion = v; leafMode = mode;
    var leaves = GlassTree.leaves();
    for (var i = 0; i < leafCount; i++) {
      var L = leaves[i];
      if (L.px === undefined) continue;
      P3.set(L.px, L.py, L.z3 + (L.fall || 0) * 60);
      E.set(L.tilt + (L.fall || 0) * 3, L.roll, (L.rot * Math.PI) / 180); Q.setFromEuler(E);
      S3.setScalar(L.sc * 1.05);
      M4.compose(P3, Q, S3); leafMesh.setMatrixAt(i, M4);
      // with the real tree, these leaves only exist while they fall (the crown sheds its own)
      leafOp[i] = !glbReady ? L.op : (reduced || !(L.fall > 0.01) ? 0 : L.op);
    }
    leafMesh.instanceMatrix.needsUpdate = true;
    leafMesh.geometry.attributes.aOp.needsUpdate = true;
  }

  function computeViewport() {
    var stage = document.getElementById('tree-stage');
    if (!stage) return null;
    var r = stage.getBoundingClientRect();
    var svgAR = vbW / vbH, contAR = r.width / r.height, pw, ph, ox, oy;
    if (contAR > svgAR) { ph = r.height; pw = ph * svgAR; ox = (r.width - pw) / 2; oy = 0; }
    else { pw = r.width; ph = pw / svgAR; ox = 0; oy = (r.height - ph) / 2; }
    return { x: r.left + ox, y: r.top + oy, w: pw, h: ph };
  }
  function applyViewport(vp) {
    if (!vp || !renderer) return;
    var ty = H - (vp.y + vp.h);
    renderer.setViewport(vp.x, ty, vp.w, vp.h);
    renderer.setScissor(vp.x, ty, vp.w, vp.h);
    renderer.setScissorTest(true);
    camera.left = vbX; camera.right = vbX + vbW; camera.top = vbY; camera.bottom = vbY + vbH;
    camera.updateProjectionMatrix();
  }

  function init(canvas) {
    renderer = new T.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true, powerPreference: 'default' });
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    camera = new T.OrthographicCamera(0, 800, 0, 1000, -400, 400);
    generateTree();
    buildScene();
    document.documentElement.classList.add('has-tree3d');
  }

  function update(o) {
    if (!renderer) return;
    var depth = o.depth || 0, lampK = o.lampK || 0, tilt = o.tilt || 0;
    shared.uTime.value = o.reduced ? 0 : (o.t || 0) / 1000;
    // sunlight: 1 % left at 200 m; red is absorbed first, blue last
    var sun = Math.exp(-depth * Math.log(100) / 200);
    var dd = Math.min(depth, 260), tr = Math.exp(-0.3 * dd), tg = Math.exp(-0.06 * dd), tb = Math.exp(-0.02 * dd), tm = Math.max(tr, tg, tb);
    shared.uSun.value = o.sun === undefined ? 0.36 + 0.64 * Math.sqrt(sun) : o.sun;   // perceived, not linear
    shared.uTint.value.set(0.55 + 0.45 * tr / tm, 0.64 + 0.36 * tg / tm, 0.74 + 0.26 * tb / tm);   // muted: stone & deep-sea tones, never neon
    shared.uAmb.value = 0.17 + 0.13 * clamp(1 - depth / 6000);     // a remembered light, so the tree never vanishes
    shared.uCaus.value = Math.exp(-depth / 35);                   // caustics only near the surface
    shared.uSurge.value = o.reduced ? 0 : 0.28 + 0.72 * Math.exp(-depth / 90);  // wave motion decays with depth
    shared.uFreq.value = 0.55 + 0.45 * Math.exp(-depth / 150);    // and slows
    shared.uSway.value = o.reduced ? 0 : clamp(tilt / 2.5, -1, 1) * 0.6;
    if (!cachedVp) cachedVp = computeViewport();
    var vp = cachedVp;
    if (vp) {   // lamp into tree space
      shared.uLamp.value.set(vbX + ((o.lampX - vp.x) / vp.w) * vbW, vbY + ((o.lampY - vp.y) / vp.h) * vbH);
      shared.uLampR.value = (Math.min(W, H) * (W < 860 ? 0.62 : 0.42)) * (vbW / vp.w);
    }
    shared.uLampK.value = lampK;
    var fade = clamp(1 - (depth - 5000) / 4500);
    woodMats.forEach(function (m) { m.uniforms.uOpacity.value = Math.max(fade, lampK * 0.85 * fade + 0.0); });
    var g = Math.max(1 / 6, clamp((depth - 3600) / (10400 - 3600)));
    rootMats.forEach(function (r) { r.mat.uniforms.uOpacity.value = clamp(g * 6 - r.lvl) * fade; });
    shared.uDepth.value = depth;
    syncLeaves(o.reduced);
    if (pivotGroup) {
      pivotGroup.rotation.z = tilt * Math.PI / 180 * 0.5;
      // the current turns the whole crown a little: depth between limbs becomes visible
      pivotGroup.rotation.y = o.reduced ? 0 : Math.sin(shared.uTime.value * 0.11) * 0.16 * (0.4 + shared.uSurge.value);
    }
    if (rootPivot) rootPivot.rotation.z = tilt * Math.PI / 180 * 0.4;
    applyViewport(vp);
    renderer.render(scene, camera);
  }

  function resize(w, h, dpr, narrow) {
    W = w; H = h; cachedVp = null;
    if (!renderer) return;
    renderer.setPixelRatio(Math.min(dpr || 1, 1.75));
    renderer.setSize(w, h, false);
    if (narrow) { vbX = -80; vbY = 60; vbW = 960; vbH = 960; } else { vbX = 0; vbY = 0; vbW = 800; vbH = 1000; }
  }

  return { init: init, update: update, resize: resize };
})();
