/* creatures3d.js — every animal as a lit, translucent 3D body (Three.js, no extra deps).
   The DOM buttons stay as invisible hit/focus areas; this layer draws the real animal on top.
   Light follows the same physics as the rest of the page: daylight loses red with depth and is
   gone at ~1.000 m; below that an animal is only seen in the ROV lamp or by its own light.
   API: Creatures3D.init(canvas, beings, glyphs) · update(state) · resize(w, h, dpr) */
window.Creatures3D = (function () {
  'use strict';
  const stub = { init() {}, update() {}, resize() {}, setBody() {} };
  if (!window.THREE) return stub;
  const T = THREE;
  const TAU = Math.PI * 2;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  /* deterministic randomness: the same animals every visit */
  let seed = 4711;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const R = (a, b) => a + rnd() * (b - a);

  /* ── Shared uniforms (one object, referenced by every material) ── */
  const G = {
    uTime: { value: 0 },
    uSun: { value: 1 },                         // daylight reaching this depth (0..1)
    uTint: { value: new T.Vector3(1, 1, 1) },   // spectral loss of daylight (red first)
    uLamp: { value: new T.Vector2(0, 0) },      // ROV lamp, screen px (y up)
    uLampK: { value: 0 },
    uLampR: { value: 400 }
  };

  /* ── GLSL ──────────────────────────────────────────────── */
  const NOISE = `
    float hash3(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
    float vnoise(vec3 p){
      vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
    }
    float fbm(vec3 p){ return vnoise(p) * .55 + vnoise(p * 2.1) * .3 + vnoise(p * 4.3) * .15; }
    float scutes(vec2 p){ // turtle shell plates: distance to the nearest cell edge
      vec2 i = floor(p), f = fract(p); float d1 = 8., d2 = 8.;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 g = vec2(float(x), float(y));
        vec2 o = vec2(hash3(vec3(i + g, 1.)), hash3(vec3(i + g, 7.))) * .7 + .15;
        float d = length(g + o - f);
        if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
      }
      return d2 - d1;
    }`;

  const SKIN_V = `
    uniform float uTime, uLen, uVert;
    uniform vec4 uSwim;                // amplitude, wave number, speed, phase
    attribute float aPhase;
    varying vec3 vN, vW, vL;
    void main(){
      vec3 p = position;
      float u = clamp(.5 - p.x / uLen, 0., 1.);          // 0 at the head, 1 at the tail
      float w = uSwim.x * u * u * sin(p.x * uSwim.y + uTime * uSwim.z + uSwim.w + aPhase);
      if (uVert > .5) p.y += w; else p.z += w;
      vL = position;
      vec4 lp = vec4(p, 1.); vec3 n = normal;
      #ifdef USE_INSTANCING
        lp = instanceMatrix * lp; n = mat3(instanceMatrix) * n;
      #endif
      vec4 wp = modelMatrix * lp;
      vW = wp.xyz;
      vN = normalize(mat3(modelMatrix) * n);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }`;

  const SKIN_F = `
    uniform vec3 uCol, uBelly, uTint;
    uniform float uSpec, uGloss, uTrans, uRim, uMottle, uMotScale, uPattern, uHi, uOpacity, uSun, uLampK, uLampR, uTime, uSpot;
    uniform vec2 uLamp;
    varying vec3 vN, vW, vL;
    ${NOISE}
    void main(){
      vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
      vec3 V = vec3(0., 0., 1.);
      // countershading: dark back, pale belly — how real pelagic animals hide
      float up = n.y * .5 + .5;
      vec3 base = mix(uBelly, uCol, smoothstep(.3, .78, up));
      float m = fbm(vL * uMotScale);
      base *= 1. - uMottle + uMottle * 1.6 * m;
      if (uPattern > .5 && uPattern < 1.5) {          // scutes
        float e = scutes(vL.xz * 7.);
        base *= mix(.55, 1.05, smoothstep(.02, .12, e));
      } else if (uPattern > 1.5) {                     // wrinkled whale skin
        base *= .86 + .2 * smoothstep(.35, .65, vnoise(vec3(vL.x * 60., vL.y * 9., vL.z * 9.)));
      }
      vec3 L = normalize(vec3(.25, 1., .55));
      float dif = max(dot(n, L), 0.);
      float wrap = (dot(n, L) + .55) / 1.55;          // soft tissue scatters light around the edge
      vec3 sun = uTint * uSun * (mix(dif, max(wrap, 0.), uTrans) * .85 + .22);
      vec2 dl = vW.xy - uLamp;
      float fall = uLampK * (1. - smoothstep(.15, 1., length(dl) / uLampR));
      vec3 Ll = normalize(vec3(-dl, uLampR * .8));
      vec3 lamp = vec3(1., .97, .92) * fall * (max(dot(n, Ll), 0.) * .95 + .18);
      // the ROV's wide flood light catches the animal from the front (white LED, true colour)
      vec3 Lf = normalize(vec3(-.3, .45, 1.));
      vec3 flood = vec3(1., .97, .93) * uSpot * (max(dot(n, Lf), 0.) * .8 + .2);
      vec3 col = base * (sun + lamp + flood);
      col += uSpec * pow(max(dot(n, normalize(Lf + V)), 0.), uGloss) * uSpot * .7;
      vec3 H = normalize(L + V);
      float sp = pow(max(dot(n, H), 0.), uGloss);
      vec3 Hl = normalize(Ll + V);
      float spl = pow(max(dot(n, Hl), 0.), uGloss);
      col += uSpec * (sp * uTint * uSun + spl * fall);
      float fres = pow(1. - abs(dot(n, V)), 2.4);
      col += uRim * fres * (uTint * uSun * .55 + fall * .9) * vec3(.82, .93, 1.);
      col += uHi * fres * vec3(.42, .77, .71) * .9;    // hover: the sea-glass accent on the edge
      float a = mix(1., .1 + fres * .8 + dif * .08, uTrans) * uOpacity;
      gl_FragColor = vec4(col, a);
    }`;

  const LINE_V = `
    uniform float uTime; uniform vec3 uWave;   // amplitude, wave number, speed
    attribute float aT;                         // 0 at the attachment, 1 at the free end
    varying float vT; varying vec3 vW;
    void main(){
      vec3 p = position;
      float s = aT * aT;
      p.x += uWave.x * s * sin(aT * uWave.y - uTime * uWave.z + position.x * 9.);
      p.z += uWave.x * .6 * s * cos(aT * uWave.y * .8 - uTime * uWave.z * .9 + position.z * 7.);
      vT = aT;
      vec4 wp = modelMatrix * vec4(p, 1.);
      vW = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }`;
  const LINE_F = `
    uniform vec3 uCol, uTint; uniform float uAlpha, uSun, uLampK, uLampR, uIrid, uTime, uSpot; uniform vec2 uLamp;
    varying float vT; varying vec3 vW;
    void main(){
      float fall = uLampK * (1. - smoothstep(.15, 1., length(vW.xy - uLamp) / uLampR));
      vec3 c = uCol * (uTint * uSun * .9 + fall + uSpot * .8 + .04);
      if (uIrid > 0.) {   // comb-row cilia diffract light into travelling colour (not glow)
        float h = fract(vT * 2. - uTime * .6);
        vec3 rb = clamp(abs(mod(h * 6. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.);
        c = mix(c, rb * (uSun + fall) * 1.1, uIrid);
      }
      gl_FragColor = vec4(c, uAlpha * (1. - vT * .65));
    }`;

  const BIO_V = `
    uniform float uTime, uPx; attribute float aSize, aPh, aSeq;
    uniform float uMode;   // 0 steady glow, 1 slow pulse, 2 travelling alarm wave
    varying float vA;
    void main(){
      float k;
      if (uMode < .5) k = .85 + .15 * sin(uTime * 1.3 + aPh);
      else if (uMode < 1.5) k = .25 + .75 * pow(.5 + .5 * sin(uTime * .9 + aPh), 3.);
      else k = .12 + .88 * pow(max(0., sin(uTime * 3.2 - aSeq * 6.2832)), 10.);
      vA = k;
      vec4 wp = modelMatrix * vec4(position, 1.);
      gl_PointSize = aSize * uPx * (.7 + .3 * k);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }`;
  const BIO_F = `
    uniform vec3 uCol; uniform float uK; varying float vA;
    void main(){
      float d = length(gl_PointCoord - .5) * 2.;
      float a = exp(-d * d * 5.) * vA * uK;
      gl_FragColor = vec4(uCol * a, a);
    }`;

  /* ── Materials ─────────────────────────────────────────── */
  function skin(o) {
    const u = {
      uTime: G.uTime, uSun: G.uSun, uTint: G.uTint, uLamp: G.uLamp, uLampK: G.uLampK, uLampR: G.uLampR,
      uCol: { value: new T.Color(...(o.col || [0.4, 0.45, 0.5])) },
      uBelly: { value: new T.Color(...(o.belly || o.col || [0.7, 0.72, 0.74])) },
      uSpec: { value: o.spec ?? 0.3 }, uGloss: { value: o.gloss ?? 30 },
      uTrans: { value: o.trans ?? 0 }, uRim: { value: o.rim ?? 0.25 },
      uMottle: { value: o.mottle ?? 0.15 }, uMotScale: { value: o.motScale ?? 9 },
      uPattern: { value: o.pattern ?? 0 }, uHi: { value: 0 }, uOpacity: { value: 1 }, uSpot: { value: 0 },
      uLen: { value: o.len ?? 1 }, uVert: { value: o.vert ? 1 : 0 },
      uSwim: { value: new T.Vector4(...(o.swim || [0, 0, 0, 0])) }
    };
    const translucent = (o.trans ?? 0) > 0.05;
    return new T.ShaderMaterial({
      uniforms: u, vertexShader: SKIN_V, fragmentShader: SKIN_F, side: T.DoubleSide,
      transparent: true, depthWrite: !translucent, depthTest: true
    });
  }
  function lineMat(o) {
    return new T.ShaderMaterial({
      uniforms: {
        uTime: G.uTime, uSun: G.uSun, uTint: G.uTint, uLamp: G.uLamp, uLampK: G.uLampK, uLampR: G.uLampR,
        uCol: { value: new T.Color(...(o.col || [0.8, 0.86, 0.9])) }, uAlpha: { value: o.alpha ?? 0.5 },
        uWave: { value: new T.Vector3(...(o.wave || [0.04, 6, 1.2])) }, uIrid: { value: o.irid ?? 0 }, uSpot: { value: 0 }
      },
      vertexShader: LINE_V, fragmentShader: LINE_F, transparent: true, depthWrite: false
    });
  }
  function bioMat(col, mode) {
    return new T.ShaderMaterial({
      uniforms: { uTime: G.uTime, uPx: { value: 1 }, uCol: { value: new T.Color(...col) }, uK: { value: 1 }, uMode: { value: mode || 0 } },
      vertexShader: BIO_V, fragmentShader: BIO_F, transparent: true, depthWrite: false, blending: T.AdditiveBlending
    });
  }

  /* ── Geometry helpers ──────────────────────────────────── */
  // lathe around the y-axis from a profile r(t), t = 0 bottom … 1 top
  function lathe(fn, n = 28, radial = 24, y0 = -0.5, y1 = 0.5) {
    const pts = [];
    for (let i = 0; i <= n; i++) { const t = i / n; pts.push(new T.Vector2(Math.max(0.0005, fn(t)), lerp(y0, y1, t))); }
    return new T.LatheGeometry(pts, radial);
  }
  // body of revolution along x (head at +x)
  function bodyX(fn, flat = 0.6, n = 30, radial = 22) {
    const g = lathe(fn, n, radial);
    g.rotateZ(-Math.PI / 2);
    g.scale(1, 1, flat);
    g.computeVertexNormals();
    return g;
  }
  function shape(points, curve) {
    const s = new T.Shape();
    s.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) {
      const p = points[i];
      if (p.length === 4) s.quadraticCurveTo(p[0], p[1], p[2], p[3]); else s.lineTo(p[0], p[1]);
    }
    return new T.ShapeGeometry(s, curve || 8);
  }
  function lines(segs, tFn) {      // segs: array of [x1,y1,z1,x2,y2,z2,t1,t2]
    const g = new T.BufferGeometry();
    const pos = new Float32Array(segs.length * 6), at = new Float32Array(segs.length * 2);
    segs.forEach((s, i) => { pos.set(s.slice(0, 6), i * 6); at[i * 2] = s[6]; at[i * 2 + 1] = s[7]; });
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('aT', new T.BufferAttribute(at, 1));
    return g;
  }
  // a free-hanging strand from (x,y,z) downward, split into short pieces so it can wave
  function strand(out, x, y, z, len, n, dx = 0, curl = 0) {
    for (let i = 0; i < n; i++) {
      const t1 = i / n, t2 = (i + 1) / n;
      out.push([x + dx * t1 + Math.sin(t1 * 6) * curl, y - len * t1, z, x + dx * t2 + Math.sin(t2 * 6) * curl, y - len * t2, z, t1, t2]);
    }
  }
  function bioPoints(list, col, mode) {   // list: [x,y,z,size,phase,seq]
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(list.flatMap((p) => p.slice(0, 3))), 3));
    g.setAttribute('aSize', new T.BufferAttribute(new Float32Array(list.map((p) => p[3])), 1));
    g.setAttribute('aPh', new T.BufferAttribute(new Float32Array(list.map((p) => p[4] || 0)), 1));
    g.setAttribute('aSeq', new T.BufferAttribute(new Float32Array(list.map((p) => p[5] || 0)), 1));
    const pts = new T.Points(g, bioMat(col, mode));
    pts.frustumCulled = false;
    pts.renderOrder = 10;
    return pts;
  }
  const mesh = (g, m) => { const x = new T.Mesh(g, m); x.frustumCulled = false; return x; };

  /* ── Fish body (generic, real proportions) ─────────────── */
  function fishProfile(h, ped = 0.3) {
    return (t) => {           // t: 0 tail … 1 snout
      const body = Math.pow(Math.sin(Math.PI * (0.04 + 0.92 * t)), 0.8);
      const taper = t < 0.18 ? ped + (1 - ped) * (t / 0.18) : 1;
      return h * body * taper;
    };
  }
  function fishParts(o, mat, eyeMat) {
    const h = o.h || 0.12;
    const parts = [];
    parts.push(mesh(bodyX(fishProfile(h, o.ped || 0.28), o.flat || 0.5), mat));
    // forked tail fin in the vertical plane
    const ty = h * (o.tail || 1.5);
    parts.push(mesh(shape([[-0.47, 0], [-0.55, ty * 0.4, -0.62, ty], [-0.58, ty * 0.1, -0.55, 0], [-0.58, -ty * 0.1, -0.62, -ty], [-0.55, -ty * 0.4, -0.47, 0]]), mat));
    // dorsal + anal fin
    parts.push(mesh(shape([[-0.02, h * 0.9], [0.05, h * 1.5], [0.12, h * 0.85]]), mat));
    parts.push(mesh(shape([[-0.22, -h * 0.7], [-0.18, -h * 1.2], [-0.1, -h * 0.75]]), mat));
    // pectoral fin, eye
    const pf = mesh(shape([[0.22, -0.02], [0.08, -h * 0.9, 0.1, -h * 0.5], [0.22, -0.02]]), mat);
    pf.position.z = h * (o.flat || 0.5) * 0.9; parts.push(pf);
    const er = h * (o.eye || 0.32);
    const eye = mesh(new T.SphereGeometry(er, 12, 8), eyeMat);
    eye.position.set(0.5 - h * 1.1, h * 0.18, h * (o.flat || 0.5) * 0.78);
    eye.scale.z = 0.5;
    parts.push(eye);
    const eye2 = eye.clone(); eye2.position.z *= -1; parts.push(eye2);
    return parts;
  }
  const EYE = () => skin({ spot: 1,  col: [0.03, 0.035, 0.04], belly: [0.03, 0.035, 0.04], spec: 1.2, gloss: 80, rim: 0.1, mottle: 0 });

  /* ── Animal builders: return { root, fit, k, pivot?, tick?, bio?, mats } ──
     fit: 'w' or 'h' – which side of the hit box the model's unit length maps to. */
  const B = {};

  B.fish = (o = {}) => {
    const m = skin({ col: o.col || [0.26, 0.36, 0.44], belly: o.belly || [0.86, 0.89, 0.9], spec: 0.9, gloss: 60, rim: 0.4, mottle: 0.08,
      swim: o.swim || [0.05, 9, 9, 0] });
    const g = new T.Group();
    fishParts(o, m, EYE()).forEach((p) => g.add(p));
    return { root: g, mats: [m] };
  };

  B.school = (o) => {         // sardines / small schools: instanced, one draw call
    const n = o.n || 60;
    const m = skin({ col: [0.22, 0.34, 0.45], belly: [0.88, 0.9, 0.92], spec: 1.1, gloss: 70, rim: 0.45, mottle: 0.05, swim: [0.06, 10, 12, 0] });
    const geo = bodyX(fishProfile(0.1, 0.3), 0.42, 16, 10);
    const ph = new Float32Array(n);
    for (let i = 0; i < n; i++) ph[i] = R(0, TAU);
    geo.setAttribute('aPhase', new T.InstancedBufferAttribute(ph, 1));
    const tail = shape([[-0.47, 0], [-0.62, 0.15], [-0.55, 0], [-0.62, -0.15]]);
    tail.setAttribute('aPhase', new T.InstancedBufferAttribute(ph, 1));
    const im = new T.InstancedMesh(geo, m, n), it = new T.InstancedMesh(tail, m, n);
    im.frustumCulled = it.frustumCulled = false;
    const g = new T.Group(); g.add(im, it);
    const fish = [];
    for (let i = 0; i < n; i++) {
      const a = R(0, TAU), r = Math.sqrt(rnd());
      fish.push({ x: Math.cos(a) * r * 0.42, y: Math.sin(a) * r * 0.2, z: R(-0.15, 0.15), s: R(0.09, 0.14), ph: ph[i], sp: R(0.6, 1.1) });
    }
    const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), S = new T.Vector3();
    const tick = (t) => {
      fish.forEach((f, i) => {
        const w = t * 0.35 * f.sp + f.ph;
        P.set(f.x + Math.sin(w) * 0.05, f.y + Math.sin(w * 1.3) * 0.025, f.z + Math.cos(w) * 0.04);
        E.set(0, Math.cos(w) * 0.35, Math.sin(w * 1.3) * 0.12); Q.setFromEuler(E);
        S.setScalar(f.s);
        M.compose(P, Q, S); im.setMatrixAt(i, M); it.setMatrixAt(i, M);
      });
      im.instanceMatrix.needsUpdate = it.instanceMatrix.needsUpdate = true;
    };
    tick(0);
    return { root: g, mats: [m], tick, k: 1 };
  };

  B.lanterns = () => {        // myctophids: slender, big eyes, photophore rows
    const g = new T.Group(), mats = [], bio = [];
    const m = skin({ col: [0.12, 0.17, 0.24], belly: [0.55, 0.62, 0.68], spec: 1.1, gloss: 70, rim: 0.45, mottle: 0.1, swim: [0.05, 10, 10, 0] });
    mats.push(m);
    [[-0.35, 0.18, 0.2], [0.05, 0.3, 0.17], [-0.1, -0.08, 0.22], [0.3, 0.05, 0.18], [0.38, -0.22, 0.15]].forEach(([x, y, s], k) => {
      const f = new T.Group();
      fishParts({ h: 0.12, eye: 0.5, flat: 0.45 }, m, EYE()).forEach((p) => f.add(p));
      for (let i = 0; i < 7; i++) bio.push([(0.32 - i * 0.1) * s + x, -0.1 * s + y, 0.06 * s, 3.5, i + k, 0]);
      f.position.set(x, y, 0); f.scale.setScalar(s);
      g.add(f);
    });
    g.add(bioPoints(bio, [0.5, 0.75, 1], 1));
    return { root: g, mats, k: 1 };
  };

  B.whale = () => {           // sperm whale: blunt box-like head, wrinkled skin, vertical fluke beat
    const m = skin({ col: [0.2, 0.2, 0.22], belly: [0.33, 0.33, 0.34], spec: 0.35, gloss: 22, rim: 0.3, mottle: 0.25, motScale: 6, pattern: 2,
      vert: true, swim: [0.035, 5, 1.6, 0] });
    const prof = (t) => {
      if (t < 0.08) return 0.018 + t * 0.25;                // peduncle
      if (t < 0.45) return lerp(0.038, 0.1, (t - 0.08) / 0.37);
      if (t < 0.95) return lerp(0.1, 0.112, (t - 0.45) / 0.5);
      return 0.112 * Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.95) / 0.05, 2)));   // blunt forehead
    };
    const body = bodyX(prof, 0.78, 44, 28);
    // the head is deep, the lower jaw narrow: push the front's lower half up a little
    const p = body.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i);
      if (x > 0.05 && y < 0) p.setY(i, y * lerp(1, 0.6, clamp((x - 0.05) / 0.4)));
      if (x > 0.05 && y > 0) p.setY(i, y * lerp(1, 1.12, clamp((x - 0.05) / 0.3)));
    }
    body.computeVertexNormals();
    const g = new T.Group();
    g.add(mesh(body, m));
    const fl = shape([[-0.47, 0], [-0.52, 0.04, -0.58, 0.12], [-0.56, 0.04, -0.53, 0], [-0.56, -0.04, -0.58, -0.12], [-0.52, -0.04, -0.47, 0]], 12);
    fl.rotateX(Math.PI / 2);
    g.add(mesh(fl, m));
    const pec = shape([[0.24, -0.06], [0.17, -0.15, 0.11, -0.13], [0.17, -0.09, 0.24, -0.06]]);
    const pm = mesh(pec, m); pm.position.z = 0.08; g.add(pm);
    const dor = shape([[-0.16, 0.085], [-0.2, 0.125, -0.27, 0.075]]); g.add(mesh(dor, m));
    const eye = mesh(new T.SphereGeometry(0.01, 10, 8), EYE()); eye.position.set(0.3, -0.02, 0.083); g.add(eye);
    g.rotation.set(0.12, 0.22, 0);
    return { root: g, mats: [m], k: 0.98 };
  };

  B.turtle = () => {
    const shell = skin({ col: [0.44, 0.36, 0.2], belly: [0.66, 0.58, 0.38], spec: 0.55, gloss: 40, rim: 0.2, mottle: 0.35, motScale: 14, pattern: 1 });
    const skinM = skin({ col: [0.32, 0.3, 0.2], belly: [0.7, 0.66, 0.5], spec: 0.25, gloss: 20, rim: 0.15, mottle: 0.4, motScale: 30 });
    const g = new T.Group();
    const sg = new T.SphereGeometry(0.5, 40, 22);
    const p = sg.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setY(i, y > 0 ? y * 0.42 : y * 0.18); }
    sg.scale(1, 1, 0.82); sg.computeVertexNormals();
    g.add(mesh(sg, shell));
    const head = mesh(new T.SphereGeometry(0.12, 20, 14), skinM); head.scale.set(1.25, 0.8, 0.85); head.position.set(0.58, 0.02, 0); g.add(head);
    const neck = mesh(new T.CapsuleGeometry(0.07, 0.12, 6, 12), skinM); neck.rotation.z = Math.PI / 2; neck.position.set(0.46, 0, 0); g.add(neck);
    const eye = mesh(new T.SphereGeometry(0.022, 10, 8), EYE()); eye.position.set(0.66, 0.05, 0.08); g.add(eye);
    const eye2 = eye.clone(); eye2.position.z = -0.08; g.add(eye2);
    const flip = (len, w) => { const f = new T.SphereGeometry(0.5, 20, 10); f.scale(len, 0.035, w); f.translate(len * 0.42, 0, 0); return f; };
    const pivots = [];
    [[0.2, 0.36, 0.5, 0.24, -1.15, 1], [0.2, -0.36, 0.5, 0.24, 1.15, 1], [-0.32, 0.3, 0.22, 0.14, -2.3, 0.5], [-0.32, -0.3, 0.22, 0.14, 2.3, 0.5]].forEach(([x, z, len, w, yaw, k]) => {
      const pv = new T.Group(); pv.position.set(x, -0.03, z); pv.rotation.y = yaw;
      pv.add(mesh(flip(len, w), skinM)); g.add(pv); pivots.push({ pv, k, side: Math.sign(z) });
    });
    g.rotation.set(0.55, -0.25, 0);
    const tick = (t) => pivots.forEach((o) => { o.pv.rotation.x = o.side * Math.sin(t * 1.4) * 0.45 * o.k; o.pv.rotation.z = Math.sin(t * 1.4 - 0.6) * 0.25 * o.k; });
    return { root: g, mats: [shell, skinM], tick, k: 0.82 };
  };

  // medusa: bell (lathe), gonads, fringe tentacles, oral arms — all translucent
  function medusa(o) {
    const g = new T.Group(), mats = [];
    const bell = skin({ col: o.col, belly: o.belly || o.col, trans: o.trans ?? 0.82, spec: 0.7, gloss: 60, rim: 0.9, mottle: 0.06 });
    mats.push(bell);
    const flat = o.flat || 0.6;
    const bg = lathe((t) => 0.5 * Math.sin(Math.min(1, t) * Math.PI / 2), 22, 40, 0, 1);
    // lathe gives r(t) at height t; map to a dome: y = cos
    const p = bg.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), r = Math.hypot(p.getX(i), p.getZ(i));
      const a = Math.asin(Math.min(1, r / 0.5));
      p.setY(i, Math.cos(a) * 0.5 * flat - (o.margin ? 0.04 * Math.pow(r / 0.5, 6) : 0) + y * 0);
    }
    bg.computeVertexNormals();
    const bm = mesh(bg, bell); g.add(bm);
    if (o.inner) {   // gonads / stomach seen through the bell
      const im = skin({ col: o.inner, belly: o.inner, trans: 0.5, rim: 0.4, spec: 0.3, mottle: 0.2 });
      mats.push(im);
      if (o.rings) for (let i = 0; i < 4; i++) {
        const tg = new T.TorusGeometry(0.08, 0.022, 8, 20); const tm = mesh(tg, im);
        tm.rotation.x = Math.PI / 2; tm.position.set(Math.cos(i * TAU / 4 + 0.78) * 0.11, flat * 0.32, Math.sin(i * TAU / 4 + 0.78) * 0.11); g.add(tm);
      } else { const c = mesh(new T.SphereGeometry(0.2, 24, 12), im); c.scale.set(1, flat * 0.9, 1); c.position.y = flat * 0.2; g.add(c); }
    }
    const segs = [];
    const nt = o.fringe || 48;
    for (let i = 0; i < nt; i++) { const a = (i / nt) * TAU; strand(segs, Math.cos(a) * 0.49, 0, Math.sin(a) * 0.49, o.tlen || 0.22, 5); }
    const tl = new T.LineSegments(lines(segs), lineMat({ col: o.tcol || [0.85, 0.9, 0.95], alpha: 0.45, wave: [0.05, 5, 1.6] }));
    tl.frustumCulled = false; g.add(tl); mats.push(tl.material);
    if (o.arms) {
      const as = [];
      for (let k = 0; k < 4; k++) { const a = k * TAU / 4 + 0.4; for (let j = 0; j < 3; j++) strand(as, Math.cos(a) * 0.05 + j * 0.01, 0.02, Math.sin(a) * 0.05, o.arms, 10, Math.cos(a) * 0.08, 0.02); }
      const al = new T.LineSegments(lines(as), lineMat({ col: o.tcol || [0.85, 0.9, 0.95], alpha: 0.6, wave: [0.06, 4, 1] }));
      al.frustumCulled = false; g.add(al); mats.push(al.material);
    }
    const pulse = o.pulse || 1;
    const tick = (t, ph) => { const s = Math.pow(0.5 + 0.5 * Math.sin(t * 1.25 * pulse + ph), 2.2); bm.scale.set(1 - s * 0.1, 1 + s * 0.12, 1 - s * 0.1); };
    g.rotation.x = 0.32;
    return { root: g, mats, tick, bell: bm };
  }

  B.jelly = (o = {}) => {     // moon jelly (Aurelia)
    const n = o.n || 1, g = new T.Group(), mats = [], ticks = [];
    for (let i = 0; i < n; i++) {
      const j = medusa({ col: [0.82, 0.88, 0.92], inner: [0.72, 0.66, 0.78], rings: true, fringe: 56, tlen: 0.16, arms: 0.42, flat: 0.48 });
      j.root.position.set((i - (n - 1) / 2) * 0.8 / Math.max(1, n * 0.6), (i % 2) * 0.12, 0);
      j.root.scale.setScalar(n > 1 ? 0.62 : 1);
      g.add(j.root); mats.push(...j.mats); ticks.push(j.tick);
    }
    return { root: g, mats, tick: (t, ph) => ticks.forEach((f, i) => f(t, ph + i * 1.7)), k: n > 1 ? 1 : 0.8, parts: g.children };
  };

  B.atolla = () => {
    const j = medusa({ col: [0.3, 0.05, 0.06], belly: [0.42, 0.08, 0.09], trans: 0.45, inner: [0.5, 0.06, 0.08], fringe: 22, tlen: 0.3, flat: 0.34, margin: true,
      tcol: [0.6, 0.25, 0.25], pulse: 0.7 });
    // the long hypertrophied tentacle
    const segs = []; strand(segs, 0.45, 0, 0, 0.9, 14, 0.25, 0.06);
    const tl = new T.LineSegments(lines(segs), lineMat({ col: [0.6, 0.3, 0.28], alpha: 0.55, wave: [0.07, 4, 0.9] }));
    tl.frustumCulled = false; j.root.add(tl); j.mats.push(tl.material);
    const bio = [];
    for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU; bio.push([Math.cos(a) * 0.46, -0.01, Math.sin(a) * 0.46, 6, 0, i / 22]); }
    j.root.add(bioPoints(bio, [0.45, 0.7, 1], 2));      // the "burglar alarm" wheel
    return { ...j, k: 0.95 };
  };

  B.siphonophore = () => {    // colony: float, two columns of swimming bells, long stem with feeding zooids
    const g = new T.Group(), mats = [];
    const bm = skin({ col: [0.86, 0.9, 0.94], trans: 0.86, rim: 1, spec: 0.8, gloss: 60, mottle: 0 });
    mats.push(bm);
    const fm = skin({ col: [0.55, 0.42, 0.28], trans: 0.4, rim: 0.5, spec: 0.6 }); mats.push(fm);
    const fl = mesh(new T.SphereGeometry(0.022, 12, 8), fm); fl.scale.y = 1.5; fl.position.y = 0.5; g.add(fl);
    const bells = [];
    for (let i = 0; i < 12; i++) {
      const side = i % 2 ? 1 : -1, y = 0.45 - Math.floor(i / 2) * 0.05;
      const b = mesh(new T.SphereGeometry(0.035, 16, 10), bm);
      b.scale.set(1.2, 0.9, 1); b.position.set(side * 0.032, y, 0); g.add(b); bells.push(b);
    }
    const segs = [];
    strand(segs, 0, 0.16, 0, 0.66, 30, 0, 0.012);
    const zo = [];
    for (let i = 0; i < 14; i++) { const y = 0.12 - i * 0.045; strand(segs, 0, y, 0, 0.05, 3, (i % 2 ? 1 : -1) * 0.03); zo.push([0, y, 0.01, 3, i * 0.6, 0]); }
    const st = new T.LineSegments(lines(segs), lineMat({ col: [0.82, 0.85, 0.88], alpha: 0.6, wave: [0.03, 7, 1.3] }));
    st.frustumCulled = false; g.add(st); mats.push(st.material);
    g.add(bioPoints(zo, [0.45, 0.7, 1], 1));
    const tick = (t) => bells.forEach((b, i) => { const s = Math.sin(t * 3 - i * 0.5); b.scale.set(1.2 - s * 0.12, 0.9 + s * 0.1, 1); });
    g.rotation.z = 0.04;
    return { root: g, mats, tick, fit: 'h', k: 0.98 };
  };

  B.ctenophore = () => {
    const g = new T.Group(), mats = [];
    const bm = skin({ col: [0.85, 0.9, 0.93], trans: 0.9, rim: 1.1, spec: 1, gloss: 90, mottle: 0 }); mats.push(bm);
    const body = mesh(new T.SphereGeometry(0.5, 32, 20), bm); body.scale.set(0.5, 0.78, 0.5); g.add(body);
    const segs = [];
    for (let r = 0; r < 8; r++) {
      const a = (r / 8) * TAU;
      for (let i = 0; i < 16; i++) {
        const v1 = -0.62 + (i / 16) * 1.24, v2 = -0.62 + ((i + 1) / 16) * 1.24;
        const f = (v) => Math.sqrt(Math.max(0, 1 - Math.pow(v / 0.78, 2))) * 0.255;
        segs.push([Math.cos(a) * f(v1), v1 * 0.5 / 0.5 * 0.5, Math.sin(a) * f(v1), Math.cos(a) * f(v2), v2 * 0.5, Math.sin(a) * f(v2), i / 16, (i + 1) / 16]);
      }
    }
    const cl = new T.LineSegments(lines(segs), lineMat({ col: [0.9, 0.95, 1], alpha: 0.85, wave: [0, 0, 0], irid: 0.75 }));
    cl.frustumCulled = false; g.add(cl); mats.push(cl.material);
    const ts = []; strand(ts, -0.12, 0.05, 0, 0.7, 14, -0.2, 0.05); strand(ts, 0.12, 0.05, 0, 0.7, 14, 0.2, 0.05);
    const tl = new T.LineSegments(lines(ts), lineMat({ col: [0.85, 0.9, 0.95], alpha: 0.35, wave: [0.06, 5, 1] }));
    tl.frustumCulled = false; g.add(tl); mats.push(tl.material);
    const bio = []; for (let r = 0; r < 8; r++) { const a = (r / 8) * TAU; bio.push([Math.cos(a) * 0.2, 0.15, Math.sin(a) * 0.2, 5, r * 0.8, r / 8]); }
    g.add(bioPoints(bio, [0.45, 0.7, 1], 2));
    g.rotation.x = 0.25;
    return { root: g, mats, fit: 'h', k: 0.62 };
  };

  B.vampire = () => {
    const g = new T.Group(), mats = [];
    const m = skin({ col: [0.2, 0.05, 0.06], belly: [0.3, 0.08, 0.08], spec: 0.5, gloss: 30, rim: 0.35, mottle: 0.25, motScale: 12 }); mats.push(m);
    const web = skin({ col: [0.16, 0.04, 0.05], belly: [0.24, 0.06, 0.07], trans: 0.25, spec: 0.3, rim: 0.4, mottle: 0.3 }); mats.push(web);
    const mantle = mesh(lathe((t) => 0.17 * Math.pow(Math.sin(Math.PI * (0.5 + t * 0.5)), 0.6), 24, 24, -0.05, 0.42), m); g.add(mantle);
    const wg = lathe((t) => lerp(0.46, 0.12, Math.pow(t, 0.7)), 16, 48, -0.42, -0.05);
    const p = wg.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i)), r = Math.hypot(p.getX(i), p.getZ(i));
      p.setY(i, p.getY(i) + Math.pow(Math.max(0, Math.cos(a * 8)), 3) * 0.06 * (r / 0.46));   // arms ridge the web
    }
    wg.computeVertexNormals();
    const wm = mesh(wg, web); g.add(wm);
    const fins = [];
    [-1, 1].forEach((s) => {
      const f = mesh(new T.SphereGeometry(0.1, 16, 8), m); f.scale.set(1.1, 0.5, 0.12); f.position.set(s * 0.2, 0.3, 0); g.add(f); fins.push({ f, s });
    });
    const eyeM = skin({ col: [0.25, 0.32, 0.38], belly: [0.25, 0.32, 0.38], spec: 1.4, gloss: 90, rim: 0.3, mottle: 0 }); mats.push(eyeM);
    [-1, 1].forEach((s) => { const e = mesh(new T.SphereGeometry(0.045, 14, 10), eyeM); e.position.set(s * 0.12, 0.02, 0.1); g.add(e); });
    const bio = [];
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; bio.push([Math.cos(a) * 0.45, -0.38, Math.sin(a) * 0.45, 4, i, 0]); }
    bio.push([-0.24, 0.3, 0.02, 7, 0, 0], [0.24, 0.3, 0.02, 7, 1.5, 0]);
    g.add(bioPoints(bio, [0.45, 0.7, 1], 1));
    g.rotation.set(0.45, 0, 0);
    const tick = (t) => { fins.forEach((o) => (o.f.rotation.z = o.s * Math.sin(t * 2.2) * 0.35)); wm.scale.set(1 + Math.sin(t * 0.7) * 0.08, 1, 1 + Math.sin(t * 0.7) * 0.08); };
    return { root: g, mats, tick, fit: 'h', k: 0.85 };
  };

  B.dumbo = () => {
    const g = new T.Group(), mats = [];
    const m = skin({ col: [0.66, 0.5, 0.4], belly: [0.8, 0.68, 0.56], trans: 0.3, spec: 0.5, gloss: 40, rim: 0.5, mottle: 0.25, motScale: 10 }); mats.push(m);
    const mantle = mesh(lathe((t) => 0.26 * Math.pow(Math.sin(Math.PI * (0.18 + t * 0.82)), 0.7), 24, 28, -0.05, 0.42), m); g.add(mantle);
    const sk = lathe((t) => lerp(0.42, 0.2, Math.pow(t, 0.6)), 14, 40, -0.36, -0.03);
    const p = sk.attributes.position;
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)); p.setY(i, p.getY(i) - Math.pow(Math.max(0, Math.cos(a * 8)), 2) * 0.05); }
    sk.computeVertexNormals();
    const skm = mesh(sk, m); g.add(skm);
    const ears = [];
    [-1, 1].forEach((s) => {
      const piv = new T.Group(); piv.position.set(s * 0.22, 0.22, 0);
      const e = mesh(new T.SphereGeometry(0.12, 16, 10), m); e.scale.set(1, 0.65, 0.18); e.position.x = s * 0.1;
      piv.add(e); g.add(piv); ears.push({ piv, s });
    });
    [-1, 1].forEach((s) => { const e = mesh(new T.SphereGeometry(0.035, 12, 8), EYE()); e.position.set(s * 0.12, 0.05, 0.19); g.add(e); });
    g.rotation.x = 0.35;
    const tick = (t) => { ears.forEach((o) => (o.piv.rotation.z = o.s * (Math.sin(t * 1.6) * 0.45))); skm.scale.set(1 + Math.sin(t * 0.8) * 0.06, 1, 1 + Math.sin(t * 0.8) * 0.06); };
    return { root: g, mats, tick, fit: 'w', k: 0.75 };
  };

  B.angler = () => {          // Melanocetus: velvety black, needle teeth, lure lit by bacteria
    const g = new T.Group(), mats = [];
    const m = skin({ col: [0.13, 0.11, 0.1], belly: [0.17, 0.14, 0.12], spec: 0.35, gloss: 22, rim: 0.45, mottle: 0.4, motScale: 16, swim: [0.03, 7, 3, 0] }); mats.push(m);
    const prof = (t) => { const b = Math.pow(Math.sin(Math.PI * (0.04 + 0.92 * t)), 0.42); return 0.3 * b * (t < 0.22 ? 0.18 + 3.7 * t : 1); };
    const body = bodyX(prof, 0.68, 34, 28);
    const p = body.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); if (x > 0.15 && y < 0.02) p.setY(i, y - (x - 0.15) * 0.25); }   // the jaw drops
    body.computeVertexNormals();
    g.add(mesh(body, m));
    const tail = shape([[-0.47, 0], [-0.62, 0.14, -0.66, 0.04], [-0.62, -0.1, -0.47, 0]]); g.add(mesh(tail, m));
    const mouth = mesh(shape([[0.5, -0.02], [0.42, -0.2, 0.18, -0.13], [0.36, -0.07, 0.5, -0.02]], 12), skin({ col: [0.03, 0.02, 0.02], belly: [0.03, 0.02, 0.02], rim: 0, spec: 0.2, mottle: 0 }));
    mouth.position.z = 0.205; g.add(mouth);
    const teethM = skin({ col: [0.85, 0.83, 0.76], belly: [0.85, 0.83, 0.76], trans: 0.5, spec: 0.8, rim: 0.4, mottle: 0 }); mats.push(teethM);
    for (let i = 0; i < 9; i++) {
      const x = 0.24 + i * 0.028, top = mesh(new T.ConeGeometry(0.009, 0.08 + (i % 3) * 0.02, 5), teethM);
      top.position.set(x, -0.05, 0.21); top.rotation.z = Math.PI; g.add(top);
      const bot = mesh(new T.ConeGeometry(0.008, 0.07 + (i % 2) * 0.03, 5), teethM); bot.position.set(x + 0.012, -0.15 - (x - 0.24) * 0.3, 0.21); g.add(bot);
    }
    const segs = []; const c = new T.QuadraticBezierCurve3(new T.Vector3(0.18, 0.26, 0), new T.Vector3(0.32, 0.55, 0), new T.Vector3(0.5, 0.42, 0));
    const pts = c.getPoints(14);
    for (let i = 0; i < 14; i++) segs.push([pts[i].x, pts[i].y, 0, pts[i + 1].x, pts[i + 1].y, 0, 0, 0]);
    const il = new T.LineSegments(lines(segs), lineMat({ col: [0.4, 0.38, 0.36], alpha: 0.85, wave: [0, 0, 0] })); il.frustumCulled = false; g.add(il); mats.push(il.material);
    const esca = mesh(new T.SphereGeometry(0.022, 12, 8), skin({ col: [0.75, 0.85, 0.95], trans: 0.6, rim: 1 })); esca.position.set(0.5, 0.42, 0); g.add(esca);
    g.add(bioPoints([[0.5, 0.42, 0.01, 26, 0, 0], [0.5, 0.42, 0.02, 8, 0, 0]], [0.5, 0.76, 1], 1));
    const eye = mesh(new T.SphereGeometry(0.018, 10, 8), EYE()); eye.position.set(0.3, 0.1, 0.18); g.add(eye);
    g.rotation.y = 0.35;
    return { root: g, mats, k: 0.85 };
  };

  B.seacucumber = () => {     // abyssal holothurian (Scotoplanes-like): plump, translucent, tube feet
    const g = new T.Group(), mats = [];
    const m = skin({ col: [0.72, 0.6, 0.52], belly: [0.82, 0.74, 0.66], trans: 0.35, spec: 0.5, gloss: 30, rim: 0.55, mottle: 0.25, motScale: 14 }); mats.push(m);
    g.add(mesh(bodyX((t) => 0.17 * Math.pow(Math.sin(Math.PI * (0.03 + 0.94 * t)), 0.55), 0.85, 28, 22), m));
    for (let i = 0; i < 7; i++) {
      [-1, 1].forEach((s) => { const f = mesh(new T.CapsuleGeometry(0.018, 0.06, 4, 8), m); f.position.set(-0.32 + i * 0.1, -0.17, s * 0.09); g.add(f); });
    }
    [[0.22, 0.12], [0.1, 0.15]].forEach(([x, h]) => [-1, 1].forEach((s) => {
      const pp = mesh(new T.CapsuleGeometry(0.014, h, 4, 8), m); pp.position.set(x, 0.14 + h / 2, s * 0.05); pp.rotation.z = -0.3; g.add(pp);
    }));
    g.add(bioPoints([[0.46, 0.04, 0.05, 5, 0, 0], [0.46, -0.06, -0.04, 5, 2, 0], [0.4, 0.1, 0, 4, 1, 0]], [0.45, 0.7, 1], 1));
    g.rotation.set(0.3, -0.35, 0);
    return { root: g, mats, k: 0.9 };
  };

  B.snailfish = () => {       // gelatinous, tadpole-shaped, organs faintly visible
    const g = new T.Group(), mats = [];
    const m = skin({ col: [0.82, 0.78, 0.74], belly: [0.88, 0.84, 0.8], trans: 0.55, spec: 0.7, gloss: 50, rim: 0.7, mottle: 0.12, swim: [0.07, 8, 3.5, 0] }); mats.push(m);
    const prof = (t) => 0.15 * Math.pow(Math.sin(Math.PI * Math.pow(Math.max(0.002, t), 1.7)), 0.62) + 0.006;
    g.add(mesh(bodyX(prof, 0.72, 40, 24), m));
    const tf = shape([[-0.32, 0.01], [-0.1, 0.07, -0.5, 0.045], [-0.5, -0.045], [-0.1, -0.07, -0.32, -0.01]], 10); g.add(mesh(tf, m));   // the long fin skirt
    const org = mesh(new T.SphereGeometry(0.06, 14, 10), skin({ col: [0.45, 0.3, 0.26], trans: 0.3, rim: 0.2 })); org.position.set(0.18, -0.03, 0); org.scale.set(1.5, 0.8, 0.8); g.add(org);
    const fin = shape([[0.22, -0.04], [0.08, -0.22, 0.16, -0.24], [0.27, -0.16, 0.28, -0.06]]); const fm = mesh(fin, m); fm.position.z = 0.08; g.add(fm);
    const eye = mesh(new T.SphereGeometry(0.018, 10, 8), EYE()); eye.position.set(0.4, 0.05, 0.08); g.add(eye);
    g.rotation.y = 0.3;
    return { root: g, mats, k: 0.95 };
  };

  B.amphipod = () => {        // Hirondellea: segmented, curled, pale
    const g = new T.Group(), mats = [];
    const m = skin({ col: [0.86, 0.78, 0.64], belly: [0.92, 0.86, 0.74], trans: 0.08, spec: 0.9, gloss: 60, rim: 0.4, mottle: 0.15 }); mats.push(m);
    for (let i = 0; i < 10; i++) {
      const a = Math.PI * (0.15 + i * 0.075);
      const s = mesh(new T.SphereGeometry(0.1, 16, 10), m);
      s.scale.set(0.75, 1.15 - Math.abs(i - 4) * 0.06, 0.75);
      s.position.set(-Math.cos(a) * 0.38, Math.sin(a) * 0.22 - 0.1, 0); s.rotation.z = -a + Math.PI / 2; g.add(s);
    }
    const segs = [];
    for (let i = 0; i < 7; i++) { const x = -0.25 + i * 0.08; segs.push([x, -0.05, 0.04, x - 0.03, -0.24, 0.06, 0, 1]); }
    segs.push([0.36, 0.08, 0, 0.48, 0.3, 0, 0, 1], [0.36, 0.06, 0, 0.52, 0.18, 0, 0, 1]);
    const ll = new T.LineSegments(lines(segs), lineMat({ col: [0.82, 0.76, 0.66], alpha: 0.8, wave: [0.01, 4, 6] })); ll.frustumCulled = false; g.add(ll); mats.push(ll.material);
    g.rotation.set(0.2, 0.3, 0);
    return { root: g, mats, k: 0.95 };
  };

  B.tubeworms = () => {       // Riftia: white tubes, blood-red plumes
    const g = new T.Group(), mats = [];
    const tm = skin({ col: [0.78, 0.76, 0.7], belly: [0.62, 0.6, 0.55], spec: 0.25, gloss: 20, rim: 0.2, mottle: 0.35, motScale: 20 }); mats.push(tm);
    const pm = skin({ col: [0.55, 0.07, 0.09], belly: [0.4, 0.05, 0.07], spec: 0.5, gloss: 30, rim: 0.4, mottle: 0.4, motScale: 30 }); mats.push(pm);
    const plumes = [];
    for (let i = 0; i < 9; i++) {
      const x = R(-0.4, 0.4), z = R(-0.15, 0.15), h = R(0.5, 0.9);
      const c = new T.CatmullRomCurve3([new T.Vector3(x, -0.5, z), new T.Vector3(x + R(-0.05, 0.05), -0.5 + h * 0.5, z), new T.Vector3(x + R(-0.08, 0.08), -0.5 + h, z)]);
      g.add(mesh(new T.TubeGeometry(c, 16, 0.035, 10, false), tm));
      const top = c.getPoint(1);
      const pl = mesh(new T.SphereGeometry(0.07, 14, 10), pm); pl.scale.set(0.8, 1.3, 0.8); pl.position.copy(top); pl.position.y += 0.07; g.add(pl);
      plumes.push({ pl, ph: R(0, TAU) });
    }
    const tick = (t) => plumes.forEach((o) => { o.pl.rotation.z = Math.sin(t * 0.8 + o.ph) * 0.15; });
    return { root: g, mats, tick, fit: 'h', k: 1 };
  };

  /* emotion-only beings (generated): small groups of real fish or medusae */
  B.mini = (place) => (place.kind === 'jelly' ? B.jelly({ n: place.n }) : place.n > 3 ? B.school({ n: place.n }) : B.fishGroup(place.n));
  B.fishGroup = (n) => {
    const g = new T.Group(), mats = [];
    const m = skin({ col: [0.24, 0.34, 0.42], belly: [0.86, 0.88, 0.9], spec: 1, gloss: 70, rim: 0.4, mottle: 0.08, swim: [0.05, 9, 9, 0] }); mats.push(m);
    for (let i = 0; i < n; i++) {
      const f = new T.Group(); fishParts({ h: 0.12, eye: 0.36 }, m, EYE()).forEach((p) => f.add(p));
      f.position.set((i - (n - 1) / 2) * 0.32, (i % 2) * 0.12 - 0.05, i * 0.03); f.scale.setScalar(n > 1 ? 0.62 : 1);
      g.add(f);
    }
    return { root: g, mats, k: 0.95 };
  };

  const BY_INFO = { sardines: () => B.school({ n: 64 }), turtle: B.turtle, whale: B.whale, siphonophore: B.siphonophore, lanternfish: B.lanterns,
    angler: B.angler, atolla: B.atolla, ctenophore: B.ctenophore, vampire: B.vampire, dumbo: B.dumbo, seacucumber: B.seacucumber,
    snailfish: B.snailfish, amphipod: B.amphipod, tubeworm: B.tubeworms };

  /* ── Scene ─────────────────────────────────────────────── */
  let renderer, scene, camera, W = 1, H = 1, ready = false;
  const actors = [];
  let body = null;

  function init(canvas, beings) {
    try {
      renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
    } catch (e) { return; }
    renderer.setClearColor(0x000000, 0);
    renderer.sortObjects = true;
    scene = new T.Scene();
    camera = new T.OrthographicCamera(0, 1, 1, 0, -2000, 2000);
    beings.forEach((b, i) => {
      const make = b.emo && b.emo.place ? () => B.mini(b.emo.place) : BY_INFO[b.info];
      if (!make) return;
      seed = 1000 + i * 97;
      const a = make();
      a.root.visible = false;
      const holder = new T.Group(); holder.add(a.root);
      scene.add(holder);
      a.holder = holder; a.b = b; a.ph = i * 1.37; a.face = 1; a.yaw = 0; a.lastX = null;
      a.bios = [];
      const all = new Set();
      a.root.traverse((o) => { if (o.isPoints) a.bios.push(o.material); else if (o.material) all.add(o.material); });
      a.mats = [...all];   // every surface (incl. eyes, teeth) gets hover + flood light
      actors.push(a);
      b.actor = a;
    });
    ready = true;
  }

  /* ── Body: a translucent human form, ray-marched from smooth anatomy primitives ── */
  const BODY_V = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
  const BODY_F = `
    precision highp float;
    uniform vec3 uRegion, uTint; uniform float uSun, uTime, uK; varying vec2 vUv;
    float sdE(vec3 p, vec3 r){ float k0 = length(p / r), k1 = length(p / (r * r)); return k0 * (k0 - 1.) / k1; }
    float sdC(vec3 p, vec3 a, vec3 b, float r){ vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h) - r; }
    float smin(float a, float b, float k){ float h = clamp(.5 + .5 * (b - a) / k, 0., 1.); return mix(b, a, h) - k * h * (1. - h); }
    float map(vec3 p){
      p.x = abs(p.x);                                   // symmetric, anatomically neutral
      float d = sdE(p - vec3(0., 76., 0.), vec3(31., 41., 35.));                    // head
      d = smin(d, sdC(p, vec3(0., 108., -3.), vec3(0., 146., 0.), 14.5), 9.);       // neck
      float t = sdE(p - vec3(0., 206., 2.), vec3(64., 66., 36.));                    // ribcage
      t = smin(t, sdE(p - vec3(0., 290., 0.), vec3(50., 58., 31.)), 26.);           // waist
      t = smin(t, sdE(p - vec3(0., 372., 0.), vec3(60., 46., 35.)), 26.);           // pelvis
      t = smin(t, sdC(p, vec3(0., 160., -2.), vec3(64., 166., -4.), 21.), 22.);     // shoulders
      d = smin(d, t, 14.);
      d = smin(d, sdC(p, vec3(74., 170., -4.), vec3(90., 300., -2.), 15.5), 9.);    // upper arm
      d = smin(d, sdC(p, vec3(90., 300., -2.), vec3(100., 420., 6.), 12.5), 7.);    // forearm
      d = smin(d, sdE(p - vec3(102., 448., 8.), vec3(11., 22., 7.)), 6.);           // hand
      d = smin(d, sdC(p, vec3(30., 392., 0.), vec3(36., 520., -2.), 25.), 14.);     // thigh
      d = smin(d, sdC(p, vec3(36., 520., -2.), vec3(34., 612., -6.), 17.), 9.);     // calf
      d = smin(d, sdE(p - vec3(36., 630., 8.), vec3(13., 9., 22.)), 6.);            // foot
      return d;
    }
    vec3 nrm(vec3 p){ vec2 e = vec2(.6, 0.); return normalize(vec3(map(p + e.xyy) - map(p - e.xyy), map(p + e.yxy) - map(p - e.yxy), map(p + e.yyx) - map(p - e.yyx))); }
    void main(){
      vec2 q = vec2((vUv.x - .5) * 320., (1. - vUv.y) * 660.);
      vec3 ro = vec3(q.x, q.y, 80.), rd = vec3(0., 0., -1.);
      float z = 0., d = 1.; bool hit = false;
      for (int i = 0; i < 56; i++) { d = map(ro + rd * z); if (d < .35) { hit = true; break; } z += d; if (z > 170.) break; }
      if (!hit) { gl_FragColor = vec4(0.); return; }
      vec3 p = ro + rd * z, n = nrm(p);
      n.y = -n.y;                                         // viewBox y grows downward
      float fres = pow(1. - max(n.z, 0.), 2.2);
      // thickness: march on through the body to estimate how much tissue light crosses
      float th = 0.; for (int i = 0; i < 12; i++) { float s = map(p + rd * (4. + float(i) * 7.)); th += s < 0. ? 7. : 0.; }
      float thick = clamp(th / 70., 0., 1.);
      vec3 L = normalize(vec3(.3, .9, .6));
      float dif = max(dot(n, L), 0.), sp = pow(max(dot(n, normalize(L + vec3(0., 0., 1.))), 0.), 40.);
      vec3 tissue = mix(vec3(.62, .8, .84), vec3(.86, .94, .96), fres);
      vec3 c = tissue * (.35 + .65 * dif) * (uTint * uSun * .8 + .25) + sp * .5;
      float y = q.y;
      float rg = uRegion.x * smoothstep(140., 120., y) + uRegion.y * smoothstep(132., 152., y) * smoothstep(300., 285., y)
               + uRegion.z * smoothstep(292., 312., y) * smoothstep(405., 385., y);
      c = mix(c, vec3(.42, .77, .71), rg * (.25 + .35 * (1. - fres)));
      float a = (.1 + .62 * fres + .16 * thick * (1. - fres) + rg * .1) * uK;
      gl_FragColor = vec4(c * a, a);
    }`;

  function buildBody(glyphs, veinPaths) {
    const g = new T.Group();
    const mat = new T.ShaderMaterial({
      uniforms: { uRegion: { value: new T.Vector3() }, uTint: G.uTint, uSun: G.uSun, uTime: G.uTime, uK: { value: 1 } },
      vertexShader: BODY_V, fragmentShader: BODY_F, transparent: true, depthWrite: false, depthTest: false,
      blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor
    });
    const quad = mesh(new T.PlaneGeometry(320, 660), mat);
    quad.position.set(160, -330, 0);
    quad.renderOrder = 20;
    // the tree inside: nerve-like branches as fine glowing-free tubes
    const vm = {};
    ['spine', 'face_neck', 'chest', 'abdomen'].forEach((r) => {
      vm[r] = skin({ col: [0.78, 0.9, 0.92], trans: 0.75, rim: 0.9, spec: 0.4, mottle: 0 });
      vm[r].uniforms.uOpacity.value = 0.55;
    });
    veinPaths.forEach(({ d, region }) => {
      const pts = d.map(([x, y]) => new T.Vector3(x, -y, -6));
      const c = new T.CatmullRomCurve3(pts);
      const tube = mesh(new T.TubeGeometry(c, Math.max(4, pts.length * 4), region === 'spine' ? 2.2 : 1.2, 6, false), vm[region]);
      tube.renderOrder = 5; g.add(tube);
    });
    // the emotions as small real beings inside the body
    const beingsArr = glyphs.map((o, i) => {
      seed = 5000 + i * 31;
      const k = o.kind;
      const a = k === 'jelly' ? B.jelly({ n: 1 }) : k === 'fish' ? B.fish({ h: 0.13, eye: 0.36 }) : B.ctenophoreMini();
      const holder = new T.Group(); holder.add(a.root);
      holder.position.set(o.x, -o.y, 4 + (i % 5));
      holder.scale.setScalar(k === 'fish' ? 20 : 15);
      const all = new Set();
      a.root.traverse((x) => { if (x.isMesh || x.isLineSegments) { x.renderOrder = 8; all.add(x.material); } });
      a.mats = [...all];
      g.add(holder);
      return { a, holder, o };
    });
    g.add(quad);
    scene.add(g);
    body = { g, mat, vm, beings: beingsArr, rect: null };
  }
  B.ctenophoreMini = () => {
    const g = new T.Group();
    const m = skin({ col: [0.82, 0.88, 0.92], trans: 0.85, rim: 1.1, spec: 1, gloss: 80, mottle: 0 });
    const s = mesh(new T.SphereGeometry(0.4, 20, 14), m); s.scale.set(0.75, 1, 0.75); g.add(s);
    const segs = [];
    for (let r = 0; r < 8; r++) { const a = (r / 8) * TAU; for (let i = 0; i < 8; i++) { const v1 = -0.38 + i * 0.095, v2 = v1 + 0.095; const f = (v) => Math.sqrt(Math.max(0, 1 - (v / 0.4) ** 2)) * 0.31; segs.push([Math.cos(a) * f(v1), v1, Math.sin(a) * f(v1), Math.cos(a) * f(v2), v2, Math.sin(a) * f(v2), i / 8, (i + 1) / 8]); } }
    const cl = new T.LineSegments(lines(segs), lineMat({ col: [0.9, 0.95, 1], alpha: 0.8, wave: [0, 0, 0], irid: 0.7 })); cl.frustumCulled = false; g.add(cl);
    return { root: g, mats: [m, cl.material] };
  };

  function setBody(glyphs, veinPaths) { if (ready && !body) buildBody(glyphs, veinPaths); }

  /* ── Per frame ─────────────────────────────────────────── */
  function update(st) {
    if (!ready) return;
    const { t, depth, lampX, lampY, lampK, reduced, tint, sun } = st;
    const ts = t / 1000;
    G.uTime.value = reduced ? 0 : ts;
    G.uSun.value = sun; G.uTint.value.set(tint[0], tint[1], tint[2]);
    G.uLamp.value.set(lampX, H - lampY); G.uLampK.value = lampK; G.uLampR.value = Math.min(W, H) * (W < 860 ? 0.62 : 0.46);
    const bioK = clamp((depth - 150) / 500);   // own light only reads where daylight fades
    const flood = clamp(Math.max(lampK, (depth - 120) / 520)) * 0.85;   // ROV flood light from ~120 m
    let any = false;
    for (const a of actors) {
      const b = a.b, vis = b.on;
      a.root.visible = vis;
      if (!vis) continue;
      any = true;
      const size = (a.fit === 'h' ? b.h : b.w) * (a.k || 1);
      // turn toward the direction of travel: a slow yaw through 3D, never a flip
      // only a sustained change of direction makes an animal turn; the turn itself is quick
      if (a.lastX !== null && !reduced) {
        a.vx = lerp(a.vx || 0, b.sx - a.lastX, 0.03);
        if (Math.abs(a.vx) > 0.35 && Math.sign(a.vx) !== a.face) a.face = Math.sign(a.vx);
      }
      a.lastX = b.sx;
      a.yaw += ((a.face > 0 ? 0 : Math.PI) - a.yaw) * 0.09;
      a.holder.position.set(b.sx, H - b.sy, 0);
      a.holder.rotation.set(0, b.turn === false ? 0 : a.yaw, (-b.rot * Math.PI) / 180);
      a.holder.scale.set(size * b.scx, size * b.scy, size);
      a.mats.forEach((m) => {
        if (m.uniforms.uHi) m.uniforms.uHi.value += ((b.hi ? 1 : 0) - m.uniforms.uHi.value) * 0.15;
        if (m.uniforms.uSpot) m.uniforms.uSpot.value = flood + (b.hi ? 0.25 : 0);
      });
      a.bios.forEach((m) => { m.uniforms.uPx.value = size / 260; m.uniforms.uK.value = bioK; });
      if (a.tick && !reduced) a.tick(ts, a.ph);
    }
    if (body && body.rect && body.on) {
      any = true;
      const r = body.rect, k = r.w / 320;
      body.g.visible = true;
      body.g.position.set(r.x, H - r.y, 0);
      body.g.scale.set(k, k, k);
      body.mat.uniforms.uRegion.value.lerp(new T.Vector3(...st.region), 0.12);
      ['face_neck', 'chest', 'abdomen'].forEach((rg, i) => { body.vm[rg].uniforms.uHi.value += ((st.region[i] > 0.5 ? 1 : 0) - body.vm[rg].uniforms.uHi.value) * 0.1; });
      body.beings.forEach(({ a, holder, o }) => {
        holder.position.x = o.x + (o.dx || 0); holder.position.y = -(o.y + (o.dy || 0));
        const target = o.state === 'active' ? 1 : o.state === 'dim' ? 0.28 : o.met ? 0.9 : 0.7;
        a.mats.forEach((m) => {
          if (m.uniforms.uOpacity) m.uniforms.uOpacity.value += (target - m.uniforms.uOpacity.value) * 0.12;
          if (m.uniforms.uHi) m.uniforms.uHi.value += ((o.state === 'active' ? 1 : 0) - m.uniforms.uHi.value) * 0.12;
          if (m.uniforms.uAlpha) m.uniforms.uAlpha.value = 0.6 * target;
          if (m.uniforms.uSpot) m.uniforms.uSpot.value = 0.55;
        });
        holder.rotation.y = o.state === 'active' ? Math.sin(ts * 0.8) * 0.6 : 0.4;
        if (a.tick && !reduced) a.tick(ts, o.x);
      });
    } else if (body) body.g.visible = false;
    if (any || renderer.__dirty) { renderer.render(scene, camera); renderer.__dirty = any; }
  }

  function resize(w, h, dpr) {
    W = w; H = h;
    if (!renderer) return;
    renderer.setPixelRatio(Math.min(dpr || 1, 1.75));
    renderer.setSize(w, h, false);
    camera.left = 0; camera.right = w; camera.top = h; camera.bottom = 0; camera.updateProjectionMatrix();
    renderer.__dirty = true;
  }
  function bodyState() { return body; }

  return { init, update, resize, setBody, bodyState };
})();
