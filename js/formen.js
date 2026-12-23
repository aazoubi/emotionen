/* Die Formen, zu denen sich das Wasser sammelt. Läuft als Worker: Eingang { n, namen }, Ausgang je Form drei Felder
   pos  Float32 xyzw  Ort in Formeinheiten (etwa -1..1), w = Tropfengröße, 0 = Tropfen bleibt freies Wasser
   col  Uint8 rgba    Eigenfarbe (Licht der Form schon eingerechnet), a = Deckkraft
   dir  Int8 xyzw     Strichrichtung mal Länge (127 = 0,5 Einheiten), w = eigenes Leuchten 0..1
   Alles entsteht aus Rechnung mit festem Startwert, es wird kein Modell geladen. */

const TAU = Math.PI * 2;
const seeded = (a) => () => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Stützstellen [x, y], dazwischen weich */
const curve = (pts) => (x) => {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (x > pts[i][0]) continue;
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    const p0 = pts[i - 2] ?? pts[i - 1], p3 = pts[i + 1] ?? pts[i];
    const h = x1 - x0, t = (x - x0) / h;
    const m0 = ((y1 - p0[1]) / (x1 - p0[0])) * h, m1 = ((p3[1] - y0) / (p3[0] - x0)) * h;
    const t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * y1 + (t3 - t2) * m1;
  }
  return pts[pts.length - 1][1];
};

class Wolke {
  constructor(n, seed) {
    this.size = n;
    this.n = 0;
    this.r = seeded(seed);
    this.pos = new Float32Array(n * 4);
    this.col = new Uint8Array(n * 4);
    this.dir = new Int8Array(n * 4);
  }
  g() { const r = this.r; return (r() + r() + r() + r() - 2) * 0.86; }
  /** Ort, Größe, Farbe 0..255, Deckkraft, Strichvektor, Leuchten */
  add(x, y, z, s, c, a = 1, d = null, e = 0) {
    if (this.n >= this.size) return;
    const o = this.n++ * 4;
    this.pos[o] = x; this.pos[o + 1] = y; this.pos[o + 2] = z; this.pos[o + 3] = s;
    this.col[o] = clamp(c[0], 0, 255); this.col[o + 1] = clamp(c[1], 0, 255); this.col[o + 2] = clamp(c[2], 0, 255);
    this.col[o + 3] = clamp(a) * 255;
    if (d) for (let k = 0; k < 3; k++) this.dir[o + k] = clamp(d[k] * 254, -127, 127);
    this.dir[o + 3] = clamp(e) * 127;
  }
  /** Plätze über alle Tropfen streuen, damit die freien überall fehlen und nicht am Stück */
  done(shuffle = true) {
    if (shuffle) {
      const { pos, col, dir, r } = this;
      for (let i = this.size - 1; i > 0; i--) {
        const j = Math.floor(r() * (i + 1));
        for (let k = 0; k < 4; k++) {
          const a = i * 4 + k, b = j * 4 + k;
          let t = pos[a]; pos[a] = pos[b]; pos[b] = t;
          t = col[a]; col[a] = col[b]; col[b] = t;
          t = dir[a]; dir[a] = dir[b]; dir[b] = t;
        }
      }
    }
    return { pos: this.pos, col: this.col, dir: this.dir };
  }
}

/* ── Wachstum: Raumbesiedelung (Runions u. a.). Zweige wachsen auf Anziehungspunkte zu und teilen sich dort. ── */
function wachse(r, stamm, punkte, { schritt, reich, satt, zug = [0, 0, 0], runden = 400, max = 9000, wirr = 0.25 }) {
  const N = stamm.map((s) => ({ p: s.p, up: s.up, kids: 0 }));
  for (const k of N) if (k.up >= 0) N[k.up].kids++;
  const A = punkte.map((p) => ({ x: p[0], y: p[1], z: p[2], near: -1, d: Infinity })); // d = Abstand im Quadrat
  const see = (i) => {
    const [x, y, z] = N[i].p;
    for (const a of A) {
      const u = a.x - x, v = a.y - y, w = a.z - z, d = u * u + v * v + w * w;
      if (d < a.d) { a.d = d; a.near = i; }
    }
  };
  N.forEach((_, i) => see(i));
  for (let k = 0; k < runden && A.length && N.length < max; k++) {
    const pull = new Map();
    for (const a of A) {
      if (a.d > reich * reich) continue;
      const q = N[a.near].p, v = norm([a.x - q[0], a.y - q[1], a.z - q[2]]);
      const s = pull.get(a.near);
      if (s) { s[0] += v[0]; s[1] += v[1]; s[2] += v[2]; } else pull.set(a.near, v);
    }
    if (!pull.size) break;
    const from = N.length;
    for (const [i, s] of pull) {
      const v = norm(norm(s).map((x, j) => x + zug[j] + (r() - 0.5) * wirr));
      const q = N[i].p, p = [q[0] + v[0] * schritt, q[1] + v[1] * schritt, q[2] + v[2] * schritt];
      if (N[i].kids > 3) continue;
      N[i].kids++;
      N.push({ p, up: i, kids: 0 });
    }
    if (N.length === from) break;
    for (let i = from; i < N.length; i++) see(i);
    for (let i = A.length - 1; i >= 0; i--) if (A[i].d < satt * satt) { A[i] = A[A.length - 1]; A.pop(); }
  }
  // Knicke des Wachstums glätten, Spitzen bleiben stehen
  for (let q = 0; q < 4; q++) {
    const sum = N.map(() => [0, 0, 0, 0]);
    for (const k of N) if (k.up >= 0) { const s = sum[k.up]; s[0] += k.p[0]; s[1] += k.p[1]; s[2] += k.p[2]; s[3]++; }
    N.forEach((k, i) => { const s = sum[i]; if (k.up < 0 || !s[3]) return; const o = N[k.up].p; k.p = k.p.map((v, j) => v * 0.4 + o[j] * 0.3 + (s[j] / s[3]) * 0.3); });
  }
  // Dicke nach dem Röhrenmodell: der Querschnitt eines Astes ist die Summe seiner Zweige
  for (const k of N) k.a = 0;
  for (let i = N.length - 1; i >= 0; i--) {
    if (!N[i].a) N[i].a = 1;
    if (N[i].up >= 0) N[N[i].up].a += N[i].a;
  }
  return N;
}

/** Streut m Striche auf die Oberfläche eines gewachsenen Gerüsts. Der Rahmen wandert von Knoten zu Knoten mit,
    damit Rippen (rippen > 0) ohne Sprung über Gabeln laufen. paint(Ort, Normale, Richtung, Halbmesser, Länge, Winkel, Rille 0..1) */
function rinde(w, N, m, dick, paint, { exp = 0.44, min = 0.0008, rippen = 0, gewicht = 0.72 } = {}) {
  const root = N[0].a;
  const rad = (a) => Math.max(min, dick * Math.pow(a / root, exp));
  const seg = [];
  let sum = 0;
  N.forEach((k) => {
    if (k.up < 0) { k.s = [1, 0, 0]; k.w = 0; return; }
    const q = N[k.up], len = Math.hypot(k.p[0] - q.p[0], k.p[1] - q.p[1], k.p[2] - q.p[2]);
    const v = norm([k.p[0] - q.p[0], k.p[1] - q.p[1], k.p[2] - q.p[2]]), c = dot(q.s, v);
    k.s = norm([q.s[0] - v[0] * c, q.s[1] - v[1] * c, q.s[2] - v[2] * c]);
    k.w = q.w + len; // Weg seit dem Stamm
    const ra = rad(q.kids > 1 ? lerp(q.a, k.a, 0.6) : q.a), rb = rad(k.a);
    sum += len * Math.pow((ra + rb) / 2 + 0.0016, gewicht);
    seg.push([sum, q, k, ra, rb, len, v]);
  });
  let j = 0;
  for (let i = 0; i < m; i++) {
    const t = ((i + w.r()) / m) * sum;
    while (j < seg.length - 1 && seg[j][0] < t) j++;
    const [, A, B, ra, rb, len, v] = seg[j], a = A.p, b = B.p;
    const u = w.r(), s = B.s, o = cross(v, s);
    const th = w.r() * TAU, c = Math.cos(th), d = Math.sin(th);
    const n = [s[0] * c + o[0] * d, s[1] * c + o[1] * d, s[2] * c + o[2] * d];
    const lauf = lerp(A.w, B.w, u), rille = 0.5 + 0.5 * Math.sin(th * 5 + lauf * 9 + 1.3 * Math.sin(lauf * 23 + th * 2));
    const q = lerp(ra, rb, u) * (rippen ? 0.86 + 0.24 * rille : 0.82 + 0.3 * Math.sin(th * 5 + (a[1] + b[1]) * 22) ** 2);
    paint([lerp(a[0], b[0], u) + n[0] * q, lerp(a[1], b[1], u) + n[1] * q, lerp(a[2], b[2], u) + n[2] * q], n, v, q, len, th, rille);
  }
}

/* ── Der Baum an der Wasserlinie: vom Wind geformt, ein langer Ast nach links tief über dem Wasser, die Masse rechts oben.
   Seine Wurzeln gehören nicht zur Form: sie laufen als Strang die ganze Tiefe hinab (STRANG in shader.js). ── */
const SONNE = norm([0.55, 0.74, 0.1]);
/** Winkel der acht Wurzeln am Stamm, dieselben Zahlen stehen in STRANG */
const ANSATZ = [0.3, 1.25, 2.0, 2.9, 3.75, 4.4, 5.15, 5.85];
function baum(n) {
  const w = new Wolke(n, 41), r = w.r, voll = Math.sqrt(65536 / n); // weniger Tropfen auf dem Telefon, dafür größere
  const stamm = [], glieder = [];
  const zug = (von, pts, laub = 0) => {
    let up = von;
    const at = [0, 1, 2].map((k) => curve(pts.map((p, i) => [i / (pts.length - 1), p[k]]))), ids = [];
    for (let i = von < 0 ? 0 : 1; i <= 26; i++) { stamm.push({ p: at.map((f) => f(i / 26)), up }); up = stamm.length - 1; ids.push(up); }
    if (laub) glieder.push([at, laub]);
    return ids;
  };
  const s0 = zug(-1, [[0, -0.03, 0], [0.012, 0.05, 0.004], [-0.012, 0.12, 0.012], [0.018, 0.2, 0]]);
  zug(s0[17], [stamm[s0[17]].p, [-0.1, 0.185, 0.05], [-0.23, 0.222, 0.07], [-0.36, 0.3, 0.03], [-0.5, 0.31, 0], [-0.6, 0.36, 0.02]], 1);
  const b = zug(s0[26], [stamm[s0[26]].p, [-0.045, 0.3, -0.03], [-0.15, 0.4, -0.05], [-0.2, 0.55, 0.01], [-0.31, 0.65, 0.04]], 1);
  const c = zug(s0[26], [stamm[s0[26]].p, [0.075, 0.3, 0.02], [0.075, 0.45, 0.05], [0.15, 0.59, 0], [0.1, 0.75, -0.03]], 1.1);
  zug(c[9], [stamm[c[9]].p, [0.2, 0.45, 0], [0.32, 0.51, -0.05], [0.44, 0.61, 0], [0.5, 0.72, 0.03]], 1.05);
  zug(s0[22], [stamm[s0[22]].p, [0.12, 0.235, -0.07], [0.25, 0.315, -0.1], [0.37, 0.345, -0.05], [0.47, 0.42, -0.02]], 0.7);
  zug(b[10], [stamm[b[10]].p, [-0.09, 0.47, -0.13], [-0.05, 0.62, -0.17], [-0.08, 0.74, -0.14]], 0.8);
  zug(c[15], [stamm[c[15]].p, [0.21, 0.6, 0.12], [0.3, 0.72, 0.15], [0.32, 0.82, 0.1]], 0.7);
  // Laubwolken: viele kleine entlang der äußeren Hälfte jedes Astes, keine großen Schirme
  const wolken = [];
  for (const [at, viel] of glieder) for (let i = 0; i < 11; i++) {
    const u = 0.42 + 0.6 * ((i + r()) / 11), g = (0.042 + 0.066 * r()) * (0.75 + 0.5 * u) * Math.sqrt(viel), o = [w.g() * 0.115, 0.012 + w.g() * 0.075, w.g() * 0.11];
    wolken.push([...at.map((f, k) => f(Math.min(u, 1)) + o[k] * (0.5 + u * 0.6)), g * 1.3, g * 0.72, g * 1.2, viel * g ** 2.2]);
  }
  const all = wolken.reduce((s, q) => s + q[6], 0), punkte = [];
  for (const q of wolken) for (let i = 0; i < (5200 * q[6]) / all; i++) {
    const v = norm([w.g(), w.g() + 0.25, w.g()]), k = r() ** 0.45;
    punkte.push([q[0] + v[0] * q[3] * k, q[1] + v[1] * q[4] * k, q[2] + v[2] * q[5] * k]);
  }
  const N = wachse(r, stamm, punkte, { schritt: 0.0125, reich: 0.2, satt: 0.021, zug: [0, 0.12, 0], runden: 150, max: 16000, wirr: 0.55 });

  // Blätter einzeln an den letzten Zweigen, wechselständig, mit eigenem Gewicht
  const blaetter = [], tips = [];
  N.forEach((k, i) => { if (k.a < 5 && k.up >= 0) tips.push(i); });
  const m = Math.floor(n * 0.43);
  for (let i = 0; i < m; i++) {
    const k = N[tips[Math.floor(((i + r()) / m) * tips.length)]], q = N[k.up], v = norm([k.p[0] - q.p[0], k.p[1] - q.p[1], k.p[2] - q.p[2]]);
    const s = norm(cross(v, [w.g(), w.g(), w.g()])), seite = i % 2 ? 1 : -1, u = r();
    const d = norm([v[0] * 0.55 + s[0] * seite * 0.9, v[1] * 0.55 + s[1] * seite * 0.9 - 0.42 - 0.3 * r(), v[2] * 0.55 + s[2] * seite * 0.9]);
    const lang = 0.012 + 0.012 * r();
    blaetter.push([lerp(q.p[0], k.p[0], u) + d[0] * lang * 0.7 + w.g() * 0.006, lerp(q.p[1], k.p[1], u) + d[1] * lang * 0.7 + w.g() * 0.005, lerp(q.p[2], k.p[2], u) + d[2] * lang * 0.7 + w.g() * 0.006, d, lang]);
  }
  // Schatten im Laub: Dichte auf ein Raster, dann ein Weg zur Sonne und einer zum Himmel
  const Z = 0.025, B = 72, H = 52, T = 48, feld = new Float32Array(B * H * T);
  const zelle = (x, y, z) => { const i = Math.floor((x + 0.9) / Z), j = Math.floor((y + 0.1) / Z), k = Math.floor((z + 0.6) / Z); return i < 0 || j < 0 || k < 0 || i >= B || j >= H || k >= T ? -1 : (k * H + j) * B + i; };
  for (const q of blaetter) { const i = zelle(q[0], q[1], q[2]); if (i >= 0) feld[i] += 32000 / m; }
  const tief = (p, d, schritte) => { let s = 0; const o = r() * 0.8 + 0.5; for (let i = 0; i < schritte; i++) { const j = zelle(p[0] + d[0] * Z * (i + o), p[1] + d[1] * Z * (i + o), p[2] + d[2] * Z * (i + o)); if (j >= 0) s += feld[j]; } return s; };
  const HIMMEL = norm([-0.15, 1, 0.35]);
  for (const [x, y, z, d, lang] of blaetter) {
    const so = Math.exp(-0.034 * tief([x, y, z], SONNE, 12)), hi = Math.exp(-0.030 * tief([x, y, z], HIMMEL, 8));
    const flach = 1 - Math.abs(dot(d, SONNE)) * 0.5, l = clamp(0.05 + 0.80 * so * flach + 0.26 * hi + (r() - 0.5) * 0.16);
    const col = l < 0.45 ? mix3([8, 36, 44], [38, 96, 98], l / 0.45) : l < 0.8 ? mix3([38, 96, 98], [128, 176, 164], (l - 0.45) / 0.35) : mix3([128, 176, 164], [232, 242, 230], (l - 0.8) / 0.2);
    const bluete = r() < 0.035 + 0.05 * so;
    if (bluete) w.add(x, y + 0.004, z, 0.0060 + r() * 0.002, mix3([150, 190, 192], [250, 252, 246], clamp(0.25 + so)), 0.95, null, 0.012);
    else w.add(x, y, z, (0.0040 + r() * 0.0020) * (0.4 + 0.6 * voll), col, 0.95, d.map((q) => q * lang * (0.4 + 0.6 * voll)), 0.012);
  }
  // Holz: Fasern folgen dem Wuchs, die Rippen des Stammes laufen in die Wurzeln weiter
  const HOLZ = [14, 34, 40], MITTE = [70, 98, 100], HELL = [206, 220, 212];
  rinde(w, N, Math.floor(n * 0.30), 0.047, (p, nn, v, q, len, th, rille) => {
    const fuss = Math.exp(-Math.max(p[1], 0) / 0.055), so = Math.exp(-0.03 * tief(p, SONNE, 12));
    if (fuss > 0.02) { // Anlauf am Wasser: acht Rippen
      const a = Math.atan2(nn[2], nn[0]); let auf = 0;
      for (const b0 of ANSATZ) auf = Math.max(auf, Math.exp(-((Math.atan2(Math.sin(a - b0), Math.cos(a - b0)) / 0.24) ** 2)));
      const k = fuss * (0.06 + 0.72 * auf) * q; p = [p[0] + nn[0] * k, p[1], p[2] + nn[2] * k]; rille = lerp(rille, auf, fuss);
    }
    const l = clamp((0.10 + 0.95 * Math.max(0, dot(nn, SONNE)) ** 1.1 * (0.25 + 0.75 * so) + 0.16 * clamp(0.5 - nn[0] * 0.5)) * (0.55 + 0.45 * rille) + (r() - 0.5) * 0.06);
    w.add(p[0], p[1], p[2], (0.0023 + Math.min(q, 0.03) * 0.055) * (voll * 1.25 - 0.25), l < 0.5 ? mix3(HOLZ, MITTE, l * 2) : mix3(MITTE, HELL, l * 2 - 1), 0.96, v.map((x) => x * (0.011 + Math.min(q, 0.03) * 0.42 * (0.6 + r())) * voll));
  }, { exp: 0.52, min: 0.0007, rippen: 1, gewicht: 0.86 });
  return w.done();
}

/* ── Sardinen: je 16 Tropfen ein Fisch. pos ist die Lage im Fisch, die Bahn rechnet der Shader. ── */
export const JE_FISCH = 16;
function schwarm(n) {
  const w = new Wolke(n, 7), r = w.r;
  const fische = Math.floor((n * 0.78) / JE_FISCH);
  const h = curve([[-1, 0.05], [-0.7, 0.045], [-0.3, 0.13], [0.2, 0.17], [0.7, 0.12], [1, 0.03]]);
  for (let f = 0; f < fische; f++) for (let k = 0; k < JE_FISCH; k++) {
    if (k > 13) { // Schwanzflosse, gegabelt
      const o = k === 14 ? 1 : -1;
      w.add(-1.12, 0.11 * o, 0, 0.055, [150, 178, 186], 0.9);
      continue;
    }
    const x = -0.85 + (k / 13) * 1.8, v = ((k * 0.618) % 1) * 2 - 1, y = v * h(x) * 0.85;
    const c = v > 0.35 ? [30, 66, 82] : v > -0.4 ? [206, 224, 226] : [238, 244, 240];
    w.add(x, y, (r() - 0.5) * 0.08, 0.075 + h(x) * 0.2, c, 1);
  }
  return w.done(false);
}

/* ── Qualle: Schirm mit Radialkanälen und Randlappen, vier krause Mundarme, 24 Tentakel ── */
function qualle(n) {
  const w = new Wolke(n, 19), r = w.r;
  const R = 0.5, H = 0.44;
  const schirm = (v, u) => { // v 0 Scheitel .. 1 Rand
    const a = v * 1.42, rr = R * Math.sin(a) * (1 + 0.05 * v ** 6), y = H * Math.cos(a) - 0.02 * v ** 8;
    return [Math.cos(u) * rr, y, Math.sin(u) * rr];
  };
  let m = Math.floor(n * 0.33);
  for (let i = 0; i < m; i++) {
    const v = Math.sqrt(r()) ** 0.9, u = r() * TAU;
    const rib = Math.pow(Math.abs(Math.cos(u * 16)), 10), p = schirm(v, u), q = schirm(v + 0.01, u);
    const kante = smooth(0.86, 1, v), a = 0.12 + 0.35 * rib * smooth(0.2, 0.7, v) + 0.35 * kante;
    w.add(p[0], p[1], p[2], 0.005 + 0.002 * kante, mix3([120, 170, 190], [236, 246, 246], rib * 0.6 + kante * 0.6), a, norm([q[0] - p[0], q[1] - p[1], q[2] - p[2]]).map((x) => x * 0.03), 0.04 + 0.05 * kante);
  }
  m = Math.floor(n * 0.06); // Randlappen
  for (let i = 0; i < m; i++) {
    const u = r() * TAU, lap = Math.abs(Math.sin(u * 16)), p = schirm(1, u);
    w.add(p[0] * (1 + 0.01 * r()), p[1] - 0.05 * lap * Math.sqrt(r()), p[2], 0.005, [222, 238, 242], 0.5, [0, -0.015, 0], 0.08);
  }
  m = Math.floor(n * 0.15); // Mundarme, gekräuselt
  for (let i = 0; i < m; i++) {
    const k = i % 4, u = (k + 0.5) * (TAU / 4), s = Math.pow(r(), 0.8), y = H * 0.5 - s * 1.25;
    const breit = 0.075 * Math.pow(1 - s, 0.6) * (0.5 + Math.min(1, s * 5) * 0.5), v = r() * 2 - 1;
    const kraus = Math.sin(s * 46 + v * 2.5 + k) * 0.03 * Math.abs(v) * (1 - s * 0.6);
    const x = 0.06 + 0.05 * s + kraus, z = v * breit + Math.sin(s * 9 + k) * 0.03;
    w.add(Math.cos(u) * x - Math.sin(u) * z, y, Math.sin(u) * x + Math.cos(u) * z, 0.0048, [206, 228, 234], (0.12 + 0.5 * Math.abs(v) ** 3) * (1 - s * 0.55), [0, -0.02, 0], 0.05);
  }
  m = Math.floor(n * 0.15); // Tentakel
  for (let i = 0; i < m; i++) {
    const k = i % 24, u = ((k + 0.5) / 24) * TAU, s = r(), len = 1.15 + 0.55 * Math.abs(Math.sin(k * 7.1));
    const p = schirm(0.99, u);
    w.add(p[0] * (1 - 0.12 * s) + Math.sin(s * 7 + k) * 0.03 * s, p[1] - s * len, p[2] * (1 - 0.12 * s) + Math.cos(s * 6 + k * 2) * 0.03 * s, 0.0032, [220, 238, 244], 0.62 * (1 - s * 0.75), [0, -0.03, 0], 0.06 * (1 - s));
  }
  return w.done();
}

/* ── Pottwal, 16 m: x von der Schnauze (+1) zur Fluke (-1). Profile nach Seitenansichten von Physeter. ── */
function wal(n) {
  const w = new Wolke(n, 29), r = w.r;
  const oben = curve([[0, 0.135], [0.03, 0.168], [0.12, 0.185], [0.28, 0.18], [0.34, 0.172], [0.48, 0.175], [0.58, 0.158], [0.62, 0.17], [0.65, 0.142], [0.7, 0.13], [0.75, 0.108], [0.79, 0.098], [0.88, 0.062], [0.96, 0.036], [1, 0.024]]);
  const unten = curve([[0, 0.07], [0.04, 0.085], [0.12, 0.09], [0.24, 0.12], [0.34, 0.178], [0.46, 0.195], [0.58, 0.165], [0.7, 0.115], [0.8, 0.075], [0.9, 0.045], [1, 0.022]]);
  const breit = curve([[0, 0.075], [0.03, 0.1], [0.12, 0.125], [0.28, 0.14], [0.45, 0.168], [0.6, 0.132], [0.72, 0.082], [0.85, 0.04], [1, 0.014]]);
  const HAUT = [70, 92, 104], LICHT = [196, 216, 222], TIEF = [14, 26, 34];
  const licht = (nn) => clamp(0.5 + 0.5 * nn[1]) ** 1.7 * 0.92 + 0.06 * Math.max(0, nn[2]);
  const put = (x, y, z, nn, d, k = 1, a = 0.96, s = 0.0062) => {
    const l = clamp(licht(nn) * k + (r() - 0.5) * 0.09);
    w.add(x, y, z, s, l < 0.5 ? mix3(TIEF, HAUT, l * 2) : mix3(HAUT, LICHT, l * 2 - 1), a, d);
  };
  let m = Math.floor(n * 0.6);
  for (let i = 0; i < m; i++) {
    const s = r() ** 1.05, th = r() * TAU, c = Math.cos(th), q = Math.sin(th);
    const e = s < 0.3 ? 0.62 : lerp(0.62, 1, smooth(0.3, 0.45, s)); // Kopf kastig, Rumpf rund
    const cy = Math.sign(q) * Math.abs(q) ** e, cz = Math.sign(c) * Math.abs(c) ** e;
    const cap = Math.sqrt(clamp(s / 0.035)); // stumpfe Stirn
    const hy = (q > 0 ? oben(s) : unten(s)) * lerp(0.86, 1, cap), hz = breit(s) * lerp(0.8, 1, cap);
    // Runzeln hinter dem Kopf: waagerechte Wellen
    const falte = s > 0.3 && s < 0.86 ? Math.sin(th * 26 + Math.sin(s * 40 + th * 3) * 1.6) : 0;
    const x = 1 - s * 2, y = cy * hy, z = cz * hz;
    put(x, y, z, norm([s < 0.03 ? 0.8 : 0.02, cy / hy, cz / hz].map((v, k) => (k ? v * 0.1 : v))), [0.028 * (0.6 + r()), 0, 0], 1 + falte * 0.2 * Math.abs(cz));
  }
  m = Math.floor(n * 0.03); // Stirnfläche
  for (let i = 0; i < m; i++) { const a = r() * TAU, k = Math.sqrt(r()); put(1 + 0.016 * (1 - k * k), Math.sin(a) * k * (Math.sin(a) > 0 ? 0.125 : 0.068) + 0.01, Math.cos(a) * k * 0.072, [0.6, Math.sin(a) * k * 0.8, 0.3], [0, 0.01, 0.01]); }
  m = Math.floor(n * 0.025); // schmaler Unterkiefer, leicht geöffnet, innen hell
  for (let i = 0; i < m; i++) {
    const s = r(), a = r() * TAU, x = 0.9 - s * 0.46, ra = 0.013 + 0.02 * s * s;
    const y = -0.108 - 0.022 * Math.sin((1 - s) * 1.5) + Math.sin(a) * ra;
    if (Math.sin(a) > 0.3) w.add(x, y, Math.cos(a) * ra * 1.2, 0.0055, [206, 216, 212], 0.9, [0.02, 0, 0]);
    else put(x, y, Math.cos(a) * ra * 1.2, [0, Math.sin(a), Math.cos(a)], [0.02, 0, 0], 1.1);
  }
  m = Math.floor(n * 0.05); // zwei kurze, breite Flipper
  for (let i = 0; i < m; i++) {
    const seite = i % 2 ? 1 : -1, u = r(), v = r() * 2 - 1, br = 0.062 * Math.sqrt(1 - (u * 1.05 - 0.05) ** 4) * (1 - u * 0.25);
    put(0.3 - u * 0.1 + v * br * 0.86, -0.125 - u * 0.1, seite * (0.135 + u * 0.07), [0, 0.1, seite * 0.35], [-0.012, -0.02, 0.01 * seite], 0.6 + 0.25 * r());
  }
  m = Math.floor(n * 0.1); // Fluke: waagerecht, dreieckig, mit Kerbe
  for (let i = 0; i < m; i++) {
    const v = r() * 2 - 1, av = Math.abs(v);
    const vorn = -0.95 - 0.13 * av ** 1.15, hinten = -1.085 - 0.02 * Math.sin(av * Math.PI) + 0.045 * (1 - smooth(0, 0.14, av)) - 0.02 * av;
    const u = r(), dk = Math.sin(u * Math.PI) * 0.014 * (1 - av), o = r() < 0.7 ? 1 : -1;
    put(lerp(vorn, hinten, u), 0.004 + dk * o + av * av * 0.02, v * 0.27, [0, o, 0.1], [-0.018, 0, 0.022 * Math.sign(v)], 1.05);
  }
  // Auge, Blasloch links vorn, Narben vom Saugen der Kalmare
  for (let i = 0; i < 60; i++) { const a = r() * TAU, k = r(); w.add(0.47 + Math.cos(a) * k * 0.012, -0.075 + Math.sin(a) * k * 0.009, 0.139, 0.004, k > 0.6 ? [150, 170, 176] : [4, 8, 12], 1); }
  for (let q = 0; q < 16; q++) { const x0 = 0.55 + r() * 0.4, y0 = r() * 0.2 - 0.05, a = (r() - 0.5) * 1.2, l = 0.04 + r() * 0.1; for (let i = 0; i < 26; i++) { const t = i / 26 - 0.5; w.add(x0 + Math.cos(a) * l * t, y0 + Math.sin(a) * l * t, 0.128, 0.0028, [214, 226, 228], 0.55, [Math.cos(a) * 0.01, Math.sin(a) * 0.01, 0]); } }
  return w.done();
}

/* ── Staatsqualle: Gasblase, Schwimmglocken, dann der Stamm als weite Fangspirale mit Tentakeln ── */
function spirale(n) {
  const w = new Wolke(n, 53), r = w.r;
  const T = 3.6, bahn = (t) => { // t 0 außen (Kopf) .. 1 innen
    const a = 0.7 - t * TAU * T, k = lerp(1, 0.09, t ** 0.86);
    return [Math.cos(a) * k * 1.12, Math.sin(a) * k, Math.sin(a + 1) * 0.12 * k - t * 0.3];
  };
  const tang = (t) => { const a = bahn(t), b = bahn(t + 0.002); return norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); };
  let m = Math.floor(n * 0.2);
  for (let i = 0; i < m; i++) {
    const t = 0.012 + 0.988 * r() ** 1.45, p = bahn(t), d = tang(t), k = 0.0032 * (1.2 - t * 0.6);
    w.add(p[0] + w.g() * k, p[1] + w.g() * k, p[2] + w.g() * k, 0.0026, [186, 214, 226], 0.4, d.map((x) => x * 0.03), (0.05 + 0.07 * r()) * (1 - 0.55 * t));
  }
  const knoten = 230; // Cormidien: Fresspolyp, Deckblatt, ein Fangfaden mit Nesselknöpfen
  m = Math.floor((n * 0.6) / knoten);
  for (let k = 0; k < knoten; k++) {
    const t = 0.05 + 0.95 * ((k + 0.5) / knoten) ** 0.8, p = bahn(t), d = tang(t), len = (0.14 + 0.2 * Math.abs(Math.sin(k * 2.7))) * (1.1 - 0.75 * t);
    const aus = norm([d[1], -Math.abs(d[0]) - 0.5, 0]);
    for (let i = 0; i < m; i++) {
      if (i < m * 0.3) { const a = r() * TAU; w.add(p[0] + d[0] * w.g() * 0.02 + Math.cos(a) * 0.008, p[1] + d[1] * w.g() * 0.02 + Math.sin(a) * 0.008, p[2] + w.g() * 0.014, 0.0036, [214, 232, 238], 0.5, d.map((x) => x * 0.012), 0.24); continue; }
      const u = (i / m - 0.3) / 0.7, knopf = i % 11 === 0;
      w.add(p[0] + aus[0] * u * len * 0.5 + Math.sin(u * 6 + k) * 0.022 * u, p[1] - u * len, p[2] + Math.cos(u * 5 + k) * 0.02 * u, knopf ? 0.0040 : 0.0016, knopf ? [232, 242, 244] : [168, 200, 214], (knopf ? 0.55 : 0.4) * (1 - u * 0.6), [Math.cos(u * 6 + k) * 0.014 * 6 / m, -len / m * 1.6, 0], (knopf ? 0.32 : 0.07) * (1 - u * 0.5));
    }
  }
  m = Math.floor(n * 0.07); // Schwimmglocken paarweise
  for (let i = 0; i < m; i++) {
    const k = i % 30, t = 0.002 + (k >> 1) * 0.0026, p = bahn(t), d = tang(t), seite = k % 2 ? 1 : -1, q = [-d[1], d[0], 0];
    const a = r() * TAU, v = r(), g = 0.0155 * Math.sin(0.5 + v * 1.7);
    w.add(p[0] + q[0] * seite * (0.006 + v * 0.03) + d[0] * Math.cos(a) * g, p[1] + q[1] * seite * (0.006 + v * 0.03) + d[1] * Math.cos(a) * g, p[2] + Math.sin(a) * g, 0.0042, [220, 236, 240], 0.42, q.map((x) => x * seite * 0.01), 0.16);
  }
  const p0 = bahn(-0.004);
  for (let i = 0; i < 260; i++) { const v = norm([w.g(), w.g(), w.g()]); w.add(p0[0] + v[0] * 0.012, p0[1] + v[1] * 0.019, p0[2] + v[2] * 0.012, 0.0045, [236, 244, 240], 0.6, null, 0.4); }
  return w.done();
}

/* ── Anglerfisch (Melanocetus, Weibchen): fast nur Dunkelheit. Sichtbar ist, was die Leuchtangel erreicht. ── */
function angler(n) {
  const w = new Wolke(n, 67), r = w.r;
  const ESCA = [0.88, 0.5, 0.06];
  const put = (p, nn, s, c, a, d = null, k = 1) => {
    const l = [ESCA[0] - p[0], ESCA[1] - p[1], ESCA[2] - p[2]], q = Math.hypot(...l);
    const f = Math.min(1.25, (0.24 * k * (0.16 + 0.84 * Math.max(0, dot(nn, l) / q))) / (q * q + 0.05));
    if (f > 0.022) w.add(p[0], p[1], p[2], s, c.map((x) => x * Math.min(1, f * 1.25)), a * clamp(f * 3.4), d);
  };
  // Rumpf: gedrungen, der Kopf ist fast alles
  const hoch = curve([[-1, 0.045], [-0.8, 0.075], [-0.55, 0.24], [-0.2, 0.42], [0.1, 0.47], [0.34, 0.4], [0.5, 0.27], [0.58, 0.18]]);
  const tief = curve([[-1, 0.045], [-0.8, 0.08], [-0.55, 0.25], [-0.2, 0.44], [0.1, 0.49], [0.34, 0.43], [0.5, 0.36], [0.58, 0.3]]);
  const dick = curve([[-1, 0.02], [-0.7, 0.07], [-0.4, 0.23], [0, 0.35], [0.3, 0.35], [0.58, 0.26]]);
  const HAUT = [150, 170, 172];
  let m = Math.floor(n * 0.3);
  for (let i = 0; i < m; i++) {
    const x = -1 + r() ** 0.62 * 1.14, th = r() * TAU, c = Math.cos(th), q = Math.sin(th);
    const p = [x, q * (q > 0 ? hoch(x) : tief(x)), c * dick(x)];
    if (x > 0.12) continue; // davor beginnt der Kopf
    put(p, norm([0.3 * smooth(-0.9, 0.1, x), q, c]), 0.0062, HAUT.map((v) => v * (0.72 + 0.4 * r())), 0.9, [c * 0.004, 0.012 * c, -0.012 * q], 1.5);
  }
  const lippe = (oben) => (t) => { // t -1..1 um das Maul: weit, schräg nach oben gestellt, der Unterkiefer steht vor
    const a = t * 1.5, c = Math.cos(a), s = Math.sin(a);
    return oben ? [0.2 + 0.36 * c, 0.02 + 0.21 * c ** 0.8, 0.31 * s] : [0.2 + 0.47 * c, 0.0 - 0.17 * c ** 0.9, 0.33 * s];
  };
  for (const oben of [true, false]) { // Haut vom Rumpf bis zur Lippe
    const f = lippe(oben);
    m = Math.floor(n * (oben ? 0.2 : 0.17));
    for (let i = 0; i < m; i++) {
      const t = r() * 2 - 1, u = r() ** 0.8, l = f(t), th = oben ? 1.5708 - t * 1.62 : -1.5708 + t * 1.62, c = Math.cos(th), q = Math.sin(th);
      const b = [0.1, q * (q > 0 ? hoch(0.1) : tief(0.1)), c * dick(0.1)], beule = Math.sin(u * Math.PI) * (oben ? 0.05 : 0.075);
      const p = [lerp(b[0], l[0], u) + beule * 0.5, lerp(b[1], l[1], u) + q * beule, lerp(b[2], l[2], u) + c * beule * 0.8];
      put(p, norm([0.25 + 0.5 * u, q * 0.9, c]), 0.0062, HAUT.map((v) => v * (0.7 + 0.45 * r())), 0.95, [(l[0] - b[0]) * 0.04, (l[1] - b[1]) * 0.04, (l[2] - b[2]) * 0.04], 1.5);
    }
  }
  for (const oben of [true, false]) {
    const f = lippe(oben), o = oben ? -1 : 1;
    m = Math.floor(n * 0.045);
    for (let i = 0; i < m; i++) { const t = r() * 2 - 1, p = f(t), b = f(t + 0.02), a = r() * TAU; put([p[0] + Math.cos(a) * 0.018, p[1] + Math.sin(a) * 0.022, p[2]], norm([0.6, Math.sin(a), Math.sign(t) * 0.3]), 0.006, [186, 202, 200], 1, [(b[0] - p[0]) * 0.6, (b[1] - p[1]) * 0.6, (b[2] - p[2]) * 0.6], 1.5); }
    const zz = oben ? 26 : 30; // Zähne: ungleich lang, nach innen geneigt
    for (let k = 0; k < zz; k++) {
      const t = ((k + 0.5) / zz) * 1.86 - 0.93 + (r() - 0.5) * 0.03, p = f(t), len = (oben ? 0.1 : 0.15) * (0.35 + 0.65 * r() ** 1.4) * (1 - 0.5 * t * t);
      for (let i = 0; i < 64; i++) { const u = i / 64, b = 0.0085 * (1 - u); put([p[0] - 0.05 * u * u + w.g() * b, p[1] + o * u * len, p[2] * (1 - 0.1 * u) + w.g() * b], [0.75, 0.5, 0.4], 0.0042, [232, 242, 240], 1, [0, o * 0.012, 0], 2.4); }
    }
  }
  for (const s of [1, -1]) for (let i = 0; i < 170; i++) { const a = r() * TAU, k = Math.sqrt(r()); put([0.2 + Math.cos(a) * k * 0.034, 0.31 + Math.sin(a) * k * 0.034, s * 0.268], [0.6, 0.5, s * 0.6], 0.004, k > 0.72 ? [226, 238, 238] : k < 0.2 ? [255, 255, 255] : [36, 50, 58], 1, null, 3.6); }
  m = Math.floor(n * 0.02); // Angelrute
  const rute = (u) => [lerp(0.3, ESCA[0], u), 0.4 + 0.33 * Math.sin(u * 2.3) + (ESCA[1] - 0.4 - 0.33 * Math.sin(2.3)) * u, ESCA[2] * u];
  for (let i = 0; i < m; i++) { const u = r(), p = rute(u), b = rute(u + 0.03); put([p[0] + w.g() * 0.007, p[1] + w.g() * 0.007, p[2] + w.g() * 0.007], [0.6, 0.8, 0], 0.0048, [196, 214, 214], 0.95, [(b[0] - p[0]) * 0.4, (b[1] - p[1]) * 0.4, 0], 0.55); }
  m = Math.floor(n * 0.03); // die Leuchtangel selbst: das eine Licht
  for (let i = 0; i < m; i++) { const v = norm([w.g(), w.g(), w.g()]), k = r() ** 0.9 * 0.027; w.add(ESCA[0] + v[0] * k, ESCA[1] + v[1] * k * 1.15, ESCA[2] + v[2] * k, 0.0060, [225, 246, 246], 0.6, null, 1); }
  m = Math.floor(n * 0.03); // Streuung im Wasser um das Licht
  for (let i = 0; i < m; i++) { const v = norm([w.g(), w.g(), w.g()]), k = 0.026 + r() ** 2.6 * 0.6; w.add(ESCA[0] + v[0] * k, ESCA[1] + v[1] * k, ESCA[2] + v[2] * k, 0.0028, [190, 226, 232], clamp(0.03 / k), null, clamp(0.02 / k)); }
  m = Math.floor(n * 0.05); // Rücken-, After- und Schwanzflosse: Strahlen
  for (let i = 0; i < m; i++) {
    const k = i % 24, u = r();
    if (k < 9) { const a = (k / 8 - 0.5) * 1.1; put([-0.98 - Math.cos(a) * u * 0.34, Math.sin(a) * u * 0.34, 0], [0.5, 0.5, 0.4], 0.004, HAUT, 0.7, [-Math.cos(a) * 0.02, Math.sin(a) * 0.02, 0], 1.7); }
    else { const o = k % 2 ? 1 : -1, x = -0.55 - ((k - 9) / 15) * 0.3; put([x - u * 0.12, o * (hoch(x) + u * 0.16), 0], [0.5, 0.5, 0.4], 0.004, HAUT, 0.7, [-0.01, o * 0.016, 0], 1.5); }
  }
  return w.done();
}

/* ── Schwarzer Raucher: Schlote aus Sulfid, Röhrenwürmer am Fuß, darüber die Säule.
   Rauchtropfen tragen y > 10: x = Winkel, y - 20 = Startalter, z = Abstand; die Bahn rechnet der Shader. ── */
function raucher(n) {
  const w = new Wolke(n, 83), r = w.r;
  const LAMPE = norm([-0.45, 0.35, 0.85]);
  let m = Math.floor(n * 0.42);
  for (let i = 0; i < m; i++) {
    const g = 130 + r() * 60;
    w.add(r() * TAU, 20 + r(), Math.sqrt(r()), 0.018 + r() * 0.016, [g * 0.86, g * 0.95, g], 0.27);
  }
  const schlote = [[0, 0, 0.12, 1, 0.35], [-0.24, 0.1, 0.085, 0.62, 0.24], [0.21, -0.06, 0.09, 0.74, 0.24], [0.38, 0.14, 0.06, 0.4, 0.17]];
  for (const [cx, cz, ra, h, teil] of schlote) {
    m = Math.floor(n * 0.3 * teil);
    for (let i = 0; i < m; i++) {
      const v = r() ** 0.85, u = r() * TAU;
      const knoll = 1 + 0.26 * Math.sin(u * 3 + v * 9 + cx * 20) * Math.sin(v * 17 + u * 2) + 0.14 * Math.sin(u * 7 - v * 31);
      const sims = Math.pow(Math.abs(Math.sin(v * 13 + cx * 9)), 16) * 0.5; // Simse, unter denen heißes Wasser steht
      const q = ra * (1.65 - 1.1 * v ** 0.7) * knoll * (1 + sims);
      const nn = norm([Math.cos(u), 0.25 - sims * 1.4 + 0.5 * Math.cos(v * 17 + u * 2), Math.sin(u)]);
      const l = Math.max(0, dot(nn, LAMPE)) ** 1.2;
      const c = mix3([14, 20, 24], v > 0.8 ? [214, 208, 190] : [150, 156, 152], l * (0.75 + 0.35 * r()));
      w.add(cx + Math.cos(u) * q, -1 + v * h, cz + Math.sin(u) * q, 0.0062, c, 0.95, [Math.sin(u) * 0.006, 0.012, 0]);
    }
  }
  m = Math.floor(n * 0.13); // Röhrenwürmer: weiße Röhre, rote Kiemenfeder (Hämoglobin)
  const wurm = 74;
  for (let k = 0; k < wurm; k++) {
    const a = r() * TAU, q = 0.2 + r() * 0.42, x = Math.cos(a) * q + (k % 2 ? 0.3 : -0.36), z = Math.abs(Math.sin(a) * q) * 0.7 + 0.1, len = 0.13 + r() * 0.2, nx = (r() - 0.5) * 0.16, nz = (r() - 0.3) * 0.12;
    for (let i = 0; i < m / wurm; i++) {
      const u = r(), b = r() * TAU;
      if (u < 0.7) { const s = u / 0.7, l = 0.3 + 0.7 * Math.max(0, Math.cos(b - 2.2)); w.add(x + nx * s + Math.cos(b) * 0.009, -1 + s * len, z + nz * s + Math.sin(b) * 0.009, 0.0048, [206 * l, 212 * l, 206 * l], 0.92, [nx * 0.1, 0.018, 0]); }
      else { const s = (u - 0.7) / 0.3, l = 0.55 + 0.45 * r(), br = 0.017 * Math.sin(0.5 + s * 2.4); w.add(x + nx * (1 + s * 0.2) + Math.cos(b) * br, -1 + len + s * 0.055, z + nz + Math.sin(b) * br * 0.6, 0.0046, [138 * l, 26 * l, 22 * l], 0.95, [0, 0.011, 0]); }
    }
  }
  m = Math.floor(n * 0.1); // Boden: Basaltbrocken und Sediment
  for (let i = 0; i < m; i++) {
    const a = r() * TAU, q = 0.12 + r() ** 0.7 * 1.9, x = Math.cos(a) * q, z = Math.sin(a) * q, h = 0.05 * Math.sin(x * 9 + z * 5) * Math.sin(z * 7 - x * 3);
    const l = clamp(0.35 + h * 7 + (r() - 0.5) * 0.4) * Math.exp(-q * 0.7);
    w.add(x, -1.02 + h, z, 0.0085, [126 * l, 140 * l, 142 * l], 0.9, [0.012, 0, 0]);
  }
  return w.done();
}

/* ── Wurzeln am Grund: hier kommt der Strang an, teilt sich und hält den Boden ── */
function grund(x, z) { return -0.6 + 0.16 * Math.exp(-(x * x + z * z) * 1.6) + 0.028 * Math.sin(x * 3.1 + 1) * Math.cos(z * 2.7) + 0.012 * Math.sin(x * 9 + z * 6); }
function wurzeln(n) {
  const w = new Wolke(n, 97), r = w.r;
  const stamm = Array.from({ length: 12 }, (_, i) => ({ p: [0, lerp(-0.25, -0.36, i / 11), 0], up: i - 1 }));
  const punkte = [];
  for (let i = 0; i < 2000; i++) {
    const a = r() * TAU, k = 0.05 + r() ** 0.7 * 1.25, x = Math.cos(a) * k * 1.15, z = Math.sin(a) * k * 0.85;
    punkte.push([x, grund(x, z) + 0.012 + (k < 0.4 ? r() * (0.4 - k) * 0.7 : 0) - (r() < 0.2 ? r() * 0.12 : 0), z]);
  }
  const N = wachse(r, stamm, punkte, { schritt: 0.018, reich: 0.42, satt: 0.031, zug: [0, -0.05, 0], runden: 280, wirr: 0.5 });
  const LAMPE = norm([-0.35, 0.8, 0.5]);
  rinde(w, N, Math.floor(n * 0.5), 0.1, (p, nn, v, q) => {
    const l = clamp(0.1 + 0.9 * Math.max(0, dot(nn, LAMPE)) ** 1.1 + (r() - 0.5) * 0.14);
    w.add(p[0], p[1], p[2], 0.0044 + Math.min(q, 0.05) * 0.055, mix3([16, 28, 34], [222, 226, 214], l), 0.96, v.map((x) => x * (0.02 + r() * 0.03)));
  }, { exp: 0.52, min: 0.0022 });
  // Boden aus dem, was oben losgelassen wurde: Meeresschnee, auch ein paar Blätter
  const m = Math.floor(n * 0.36);
  for (let i = 0; i < m; i++) {
    const a = r() * TAU, k = r() ** 0.62 * 2.5, x = Math.cos(a) * k, z = Math.sin(a) * k, y = grund(x, z);
    const h = (grund(x - 0.02, z) - y) * 14 + (grund(x, z + 0.02) - y) * -9;
    const l = clamp(0.36 + h + (r() - 0.5) * 0.3), blatt = r() < 0.05;
    w.add(x, y, z, blatt ? 0.0062 : 0.0056 + r() * 0.003, blatt ? [176, 192, 182] : mix3([22, 32, 38], [168, 178, 176], l), 0.9, blatt ? [w.g() * 0.018, 0, w.g() * 0.018] : [0.012, 0, 0]);
  }
  return w.done();
}

/* ── Der Mensch, ohne Umrisszeichnung: er ist die Stelle, um die das Wasser herumgeht.
   Innen dasselbe Gewächs: Wurzeln im Bauch, Äste in der Brust, das Feinste im Gesicht. ── */
const GLIEDER = [ // a, b, Radius a, Radius b
  [[0, 0.8], [0, 0.72], 0.112, 0.098], [[0, 0.66], [0, 0.5], 0.054, 0.062], [[-0.19, 0.43], [0.19, 0.43], 0.075, 0.075],
  [[-0.1, 0.32], [0.1, 0.32], 0.15, 0.15], [[-0.07, 0.12], [0.07, 0.12], 0.13, 0.13], [[-0.07, -0.06], [0.07, -0.06], 0.135, 0.135], [[-0.09, -0.2], [0.09, -0.2], 0.14, 0.14],
  [[-0.245, 0.41], [-0.36, 0.08], 0.062, 0.045], [[-0.36, 0.08], [-0.45, -0.2], 0.043, 0.03], [[-0.45, -0.2], [-0.49, -0.32], 0.034, 0.018],
  [[0.245, 0.41], [0.36, 0.08], 0.062, 0.045], [[0.36, 0.08], [0.45, -0.2], 0.043, 0.03], [[0.45, -0.2], [0.49, -0.32], 0.034, 0.018],
  [[-0.105, -0.26], [-0.13, -0.72], 0.105, 0.066], [[-0.13, -0.72], [-0.14, -1.25], 0.066, 0.036], [[0.105, -0.26], [0.13, -0.72], 0.105, 0.066], [[0.13, -0.72], [0.14, -1.25], 0.066, 0.036],
];
function sdf(x, y) {
  let d = 9;
  for (const [a, b, ra, rb] of GLIEDER) {
    const bx = b[0] - a[0], by = b[1] - a[1], t = clamp(((x - a[0]) * bx + (y - a[1]) * by) / (bx * bx + by * by || 1));
    const e = Math.hypot(x - a[0] - bx * t, y - a[1] - by * t) - lerp(ra, rb, t), k = 0.045, h = Math.max(k - Math.abs(d - e), 0) / k;
    d = Math.min(d, e) - h * h * k * 0.25;
  }
  return d;
}
/** Abstand zur Haut, einmal auf ein Raster gerechnet und dann nur noch abgelesen */
function hautraster() {
  const B = 200, H = 250, x0 = -1, y0 = -1.35, s = 0.01, f = new Float32Array(B * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < B; i++) f[j * B + i] = sdf(x0 + i * s, y0 + j * s);
  return (x, y) => {
    const u = clamp((x - x0) / s, 0, B - 1.01), v = clamp((y - y0) / s, 0, H - 1.01), i = u | 0, j = v | 0, a = u - i, b = v - j, o = j * B + i;
    return (f[o] * (1 - a) + f[o + 1] * a) * (1 - b) + (f[o + B] * (1 - a) + f[o + B + 1] * a) * b;
  };
}
function koerper(n) {
  const w = new Wolke(n, 113), r = w.r, sdf = hautraster();
  let m = Math.floor(n * 0.4), hart = 0;
  while (m > 0 && hart++ < n * 40) { // das Wasser außen, zur Haut hin dichter, entlang der Haut fließend
    const x = (r() * 2 - 1) * 0.95, y = r() * 2.35 - 1.3, d = sdf(x, y);
    if (d < 0.004) continue;
    const dicht = 0.95 * Math.exp(-d / 0.022) + 0.16 * Math.exp(-d / 0.16);
    if (r() > dicht) continue;
    const e = 0.008, gx = sdf(x + e, y) - sdf(x - e, y), gy = sdf(x, y + e) - sdf(x, y - e), g = Math.hypot(gx, gy) || 1;
    let tx = -gy / g, ty = gx / g; if (ty < 0) { tx = -tx; ty = -ty; }
    const nah = Math.exp(-d / 0.03), fade = smooth(-1.28, -0.7, y);
    w.add(x, y, w.g() * 0.12, 0.0042 + 0.0012 * nah, mix3([150, 192, 204], [236, 246, 244], nah), (0.2 + 0.62 * nah) * fade, [tx * (0.014 + 0.02 * r()), ty * (0.014 + 0.02 * r()), 0]);
    m--;
  }
  const innen = (x, y, k) => sdf(x, y) < -k;
  const punkte = [];
  const streu = (k, y0, y1, rand, xf = 0.3) => { punkte.length = 0; let hart2 = 0; while (k > 0 && hart2++ < 60000) { const x = (r() * 2 - 1) * xf, y = lerp(y0, y1, r()); if (!innen(x, y, rand)) continue; const q = Math.sqrt(Math.max(0, 1 - (x / 0.3) ** 2)) * 0.11; punkte.push([x, y, (r() * 2 - 1) * q]); k--; } };
  const stab = (y0, y1, m) => Array.from({ length: m + 1 }, (_, i) => ({ p: [0.007 * Math.sin((i / m) * 5), lerp(y0, y1, i / m), 0], up: i - 1 }));
  const male = (N, teil, dick, exp) => rinde(w, N, Math.floor(n * teil), dick, (p, nn, v, q) => w.add(p[0], p[1], p[2], 0.0028 + Math.min(q, 0.012) * 0.07, mix3([112, 162, 176], [248, 251, 247], clamp(0.42 + 0.5 * nn[1] + 0.25 * nn[2])), 0.85, v.map((x) => x * 0.018)), { exp, min: 0.0007 });
  // Brust: ein Stamm von der Mitte, die Äste steigen und öffnen sich wie eine Krone
  streu(620, 0.2, 0.455, 0.02, 0.32);
  male(wachse(r, stab(-0.02, 0.15, 14), punkte, { schritt: 0.010, reich: 0.3, satt: 0.024, zug: [0, 0.55, 0], runden: 220, wirr: 0.3 }), 0.2, 0.019, 0.56);
  // Hals und Gesicht: das Feinste
  streu(520, 0.64, 0.9, 0.012);
  male(wachse(r, stab(0.4, 0.62, 18), punkte, { schritt: 0.008, reich: 0.2, satt: 0.017, zug: [0, 0.4, 0], runden: 200, wirr: 0.4 }), 0.1, 0.0085, 0.5);
  // Bauch: Wurzeln
  streu(620, -0.36, -0.02, 0.016, 0.26);
  male(wachse(r, stab(0.03, -0.05, 6), punkte, { schritt: 0.010, reich: 0.26, satt: 0.024, zug: [0, -0.4, 0], runden: 200, wirr: 0.4 }), 0.17, 0.019, 0.56);
  return w.done();
}

const BAU = { baum, schwarm, qualle, wal, spirale, angler, raucher, wurzeln, koerper };

self.onmessage = ({ data: { n, namen } }) => {
  for (const name of namen) {
    const { pos, col, dir } = BAU[name](n);
    self.postMessage({ name, pos, col, dir }, [pos.buffer, col.buffer, dir.buffer]);
  }
};
