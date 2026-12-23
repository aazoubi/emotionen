/* GLSL des Wassers. Reihenfolge je Bild:
   STROEMUNG  kleines Gitter, echte Strömungsrechnung (Advektion, Wirbel, Druck) für alles, was Hand und Zeiger tun
   LAGE       ein Schritt der Simulation: Ort, Geschwindigkeit und Farbe jedes Tropfens in Gleitkomma-Texturen
   GRUND      Himmel, Wasserfläche von oben und von unten, Wassersäule
   TROPFEN    alle Tropfen in einem Aufruf (über Wasser ein zweiter für die Spiegelung)
   Einheiten: 1 = 1 m vor der Kamera, y nach oben, die Kamera sitzt im Ursprung und blickt nach -z. */

export const BREITE = 256; // Tropfen je Zeile der Lagetexturen
/** Reihenfolge der Zustände in gefuehl(), Schlüssel wie in data.js */
export const GEFUEHLE = ["lightness", "curiosity", "joy", "playfulness", "excitement", "stillness", "shame", "melancholy", "longing", "love", "compassion", "belonging",
  "loneliness", "grief", "pain", "shock", "anxiety", "anger", "awe", "wonder", "humility", "gratitude", "trust", "comfort"];
/** Bewegungsart einer Form */
export const ART = { baum: 1, schwarm: 2, qualle: 3, wal: 4, spirale: 5, angler: 6, raucher: 7, wurzeln: 8, koerper: 9 };

const KOPF = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DArray;
#define TAU 6.2831853
uniform float uTime;
uniform float uTan;      // Tangens des halben Blickwinkels
uniform float uAspect;
uniform mat3 uRot;       // Welt -> Blick
uniform float uCamY;     // Höhe der Kamera über der Wasserlinie in m, unter Wasser negativ
vec4 zufall(uint i, uint s) { // pcg
  uvec4 v = uvec4(i, s, i ^ 0x9e3779b9u, s * 7u + 13u) * 1664525u + 1013904223u;
  v.x += v.y * v.w; v.y += v.z * v.x; v.z += v.x * v.y; v.w += v.y * v.z;
  v ^= v >> 16u;
  v.x += v.y * v.w; v.y += v.z * v.x; v.z += v.x * v.y; v.w += v.y * v.z;
  return vec4(v) * (1.0 / 4294967295.0);
}`;

/** Dünung: fünf Wellenzüge mit Tiefwasser-Dispersion, Kämme spitzer als Täler */
const WELLEN = `
/** Böe 0..1: läuft mit der Dünung über das Wasser, kräuselt es und erreicht dann den Baum */
float boe(vec2 p, float t) {
  float s = dot(p, vec2(0.86, 0.51)) * 0.115 - t * 0.42, q = dot(p, vec2(-0.51, 0.86)) * 0.09;
  float b = 0.5 + 0.5 * sin(s + 1.4 * sin(q + t * 0.07) + 0.8 * sin(s * 0.37 + 2.0));
  return b * b * (0.65 + 0.35 * sin(q * 2.3 + s * 0.6));
}
float welle(vec2 p, float t, float att, out vec2 g) {
  float h = 0.0, b = 0.55 + 1.15 * boe(p, t); g = vec2(0.0);
  vec4 w[6];
  w[0] = vec4(0.86, 0.51, 0.42, 0.150); w[1] = vec4(-0.32, 0.95, 0.71, 0.075); w[2] = vec4(0.99, -0.14, 1.25, 0.040);
  w[3] = vec4(0.45, 0.89, 2.30, 0.020); w[4] = vec4(-0.77, 0.64, 4.10, 0.0095); w[5] = vec4(0.94, 0.34, 7.30, 0.0048);
  for (int i = 0; i < 6; i++) {
    float a = w[i].w * exp(-att * w[i].z) * (i > 2 ? b : 1.0);
    float ph = dot(w[i].xy, p) * w[i].z - sqrt(9.81 * w[i].z) * t * 0.55 + float(i) * 1.7;
    float e = exp(sin(ph) - 1.0);
    h += a * (e * 2.0 - 0.84);
    g += w[i].xy * w[i].z * a * 2.0 * e * cos(ph);
  }
  return h;
}`;

/* ── Der Strang: die acht Wurzeln des Baums, von der Wasserlinie bis zum Grund ein Stück ─────────────
   t = Weg den Strang hinab in m, 0 am Stamm. Die Zeichenplätze ab uAb gehören nur ihm. */
const STRANG = `
uniform uint uAb;           // erster Tropfen des Strangs
uniform float uStrangWeg;   // t auf Augenhöhe
uniform vec4 uStrangAt;     // x, z des Stamms, Größe des Baums, Maß (Telefon schmaler)
uniform float uEnden[8];    // wie weit jede Wurzel reicht; die erste erreicht den Grund
uniform float uZone;        // t, ab dem nur noch eine Wurzel weiterläuft
uniform float uBlaetter[24]; // t der 24 Gefühle
uniform int uBlatt;         // gewähltes Gefühl oder -1
uniform float uBlattDa;     // 0..1
// Winkel am Stamm (wie ANSATZ in formen.js), Auslage m, Halbmesser m, Phase
const vec4 WURZ[8] = vec4[8](vec4(0.3, 0.55, 0.170, 0.0), vec4(1.25, 1.35, 0.120, 1.0), vec4(2.0, 0.95, 0.090, 2.4), vec4(2.9, 1.85, 0.150, 3.1),
  vec4(3.75, 1.2, 0.100, 4.0), vec4(4.4, 1.5, 0.125, 5.2), vec4(5.15, 0.85, 0.080, 0.6), vec4(5.85, 1.75, 0.115, 1.9));
float mass() { return uStrangAt.w; }
vec2 achse(float t) {
  float k = smoothstep(2.0, 16.0, t) * smoothstep(0.0, 5.0, uEnden[0] - t);
  return vec2(0.50 * sin(t * 0.23 + 0.4) + 0.20 * sin(t * 0.61 + 1.0), 0.36 * sin(t * 0.19 + 2.0) + 0.14 * sin(t * 0.53)) * k * mass();
}
vec3 wurzel(int i, float t) {
  vec4 w = WURZ[i]; float am = 0.42 * uStrangAt.z / 7.6, u = clamp(t, 0.0, 1e4);
  float weit = mix(am, w.y * mass(), 1.0 - exp(-u / 1.9)) * mix(1.0, 0.20, smoothstep(6.0, uZone * 0.62, u));
  if (i == 0) weit *= 1.0 - smoothstep(uZone * 0.25, uZone * 0.8, u);
  float a = w.x + (0.42 * sin(u * 0.21 + w.w) + 0.16 * sin(u * 0.77 + w.w * 3.0)) * smoothstep(0.0, 3.0, u) + u * 0.022;
  return vec3(achse(u) + vec2(cos(a), sin(a)) * weit, -t).xzy;
}
float halbmesser(int i, float t) {
  float r = WURZ[i].z * (1.0 + 1.5 * exp(-max(t, 0.0) / 0.8));
  if (i == 0) { r *= mix(1.0, 0.34, smoothstep(4.0, uZone, t)); r += smoothstep(uEnden[0] - 24.0, uEnden[0] - 1.5, t) * 0.20 + 0.22 * exp(-max(uEnden[0] - t, 0.0) / 0.7); }
  else r *= sqrt(max(0.0, 1.0 - t / uEnden[i]));
  return r * sqrt(mass());
}
/** Ort eines Strangtropfens relativ zum Stamm; d verschiebt ihn entlang der Faser (für die Strichrichtung).
    n = Normale, q = Halbmesser der Faser, licht = Rille 0..1, da = 0 für Plätze ohne Wurzel */
vec3 faser(uint id, vec4 h, vec4 j, float t, float d, out vec3 n, out float q, out float rille, out float da) {
  da = t < -0.05 || t > uEnden[0] ? 0.0 : 1.0;
  int i = h.y < 0.26 ? 0 : 1 + int((h.y - 0.26) / 0.74 * 6.999);
  if (t > uEnden[i] * 0.985) i = 0;
  float th = j.x * TAU; n = vec3(cos(th), 0.0, sin(th));
  if (j.w < 0.30) { // Seitenwurzeln: gehen waagerecht ab, sinken, gabeln sich zweimal
    float schritt = 0.55, m = floor(t / schritt), s = clamp(fract(t / schritt) + d * 1.3, 0.0, 1.0), tm = (m + 0.5) * schritt;
    vec4 z = zufall(uint(int(m) * 8 + i) + 77u, 201u);
    float tief = smoothstep(uZone * 0.8, uZone, tm) * (1.0 - smoothstep(uEnden[0] - 30.0, uEnden[0] - 6.0, tm));
    if (z.x > mix(0.8, 0.35, tief) || tm > uEnden[0] - 0.8) { da = 0.0; return vec3(0.0); }
    float gabel = floor(j.z * 4.0) - 1.5, l = (0.30 + 1.25 * z.y * z.y) * mass() * (1.0 - 0.12 * abs(gabel)) * mix(1.0, 0.7, tief);
    float a = z.z * TAU + gabel * 0.42 * smoothstep(0.25, 1.0, s) + 0.25 * sin(s * 7.0 + z.w * 6.0);
    q = halbmesser(i, tm) * 0.30 * (1.0 - s) + 0.0025; rille = 0.8;
    return wurzel(i, tm) + vec3(cos(a) * l * s, -l * (0.12 * s + 0.85 * s * s) + 0.03 * sin(s * 11.0 + z.w * 9.0) * l, sin(a) * l * s) + n * q;
  }
  // jede Wurzel ist aus Strängen gedreht, mit Verdickungen; am Grund laufen sie auseinander
  t += d; float ki = i == 0 ? 7.0 : 4.0, x = j.x * ki, s = floor(x), u = fract(s * 0.618 + float(i) * 0.31);
  float r = halbmesser(i, t) * (1.0 + 0.16 * sin(t * 0.83 + float(i) * 2.0) + 0.10 * sin(t * 2.1 + float(i))), ende = i == 0 ? exp(-max(uEnden[0] - t, 0.0) / 0.55) : 0.0;
  float w = s / ki * TAU + t * (0.34 + 0.22 * u) + 0.7 * sin(t * 0.47 + s * 2.1) + 0.3 * sin(t * 1.3 + s), weit = r * (0.62 + 0.16 * sin(t * 0.9 + s * 1.7)) + 1.1 * ende * mass(); vec3 m = vec3(cos(w), 0.0, sin(w));
  th = fract(x) * TAU; n = vec3(cos(th), 0.0, sin(th)); q = r * (0.30 + 0.26 * u) * (1.0 - 0.55 * ende); rille = clamp(0.55 + 0.6 * dot(n, m), 0.0, 1.0);
  vec3 p = wurzel(i, t) + m * weit + n * q; n = normalize(n + 0.7 * m); return p;
}`;

/** Lichtbündel: das Muster der Wellen, entlang der gebrochenen Sonne in die Tiefe gezogen */
const STRAHL = `
float strahl(vec3 p, float t) { // p.y = Höhe über der Wasserlinie
  vec2 q = p.xz + p.y * vec2(0.42, 0.12);
  float a = sin(q.x * 0.55 + sin(q.y * 0.34 + t * 0.11) * 1.7 + t * 0.13);
  float b = sin(q.x * 1.27 - t * 0.17 + sin(q.y * 0.8 - t * 0.09) * 0.9);
  float c = sin(q.x * 0.21 + q.y * 0.3 + t * 0.05);
  float s = max(0.0, a * 0.55 + b * 0.35 + c * 0.35);
  return s * s;
}`;

export const VOLL_VS = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0, 0.0, 1.0); }`;

/* ── Strömungsgitter ───────────────────────────────────────── */
const GITTER = `#version 300 es
precision highp float;
uniform sampler2D uA, uB;
uniform vec2 uPx;      // 1 / Gitter
uniform float uDt;
uniform float uSeite;  // Breite / Höhe
out vec4 o;
`;
/** Mitnahme, Zähigkeit, Handbewegung (Strecke von uVon nach uNach) und Wirbelerhalt; Werte in Fensterhöhen je Sekunde */
export const FLUSS_FS = `${GITTER}
uniform vec4 uHand;    // von xy, nach xy
uniform vec2 uZug;     // Geschwindigkeit der Hand
uniform float uRuhe;   // Dämpfung je Sekunde
uniform float uGriff;  // Halbmesser
float rot(vec2 p) {
  return texture(uA, p + vec2(uPx.x, 0.0)).y - texture(uA, p - vec2(uPx.x, 0.0)).y - texture(uA, p + vec2(0.0, uPx.y)).x + texture(uA, p - vec2(0.0, uPx.y)).x;
}
void main() {
  vec2 p = gl_FragCoord.xy * uPx;
  vec2 v = texture(uA, p).xy;
  vec2 w = texture(uA, p - v * uDt * vec2(1.0 / uSeite, 1.0)).xy;
  float c = rot(p);
  vec2 g = vec2(abs(rot(p + vec2(uPx.x, 0.0))) - abs(rot(p - vec2(uPx.x, 0.0))), abs(rot(p + vec2(0.0, uPx.y))) - abs(rot(p - vec2(0.0, uPx.y))));
  w += vec2(g.y, -g.x) / (length(g) + 0.02) * c * uDt * 5.0;
  vec2 q = vec2(p.x * uSeite, p.y), a = vec2(uHand.x * uSeite, uHand.y), b = vec2(uHand.z * uSeite, uHand.w);
  float t = clamp(dot(q - a, b - a) / max(dot(b - a, b - a), 1e-7), 0.0, 1.0);
  float d = length(q - a - (b - a) * t);
  w = mix(w, uZug, exp(-d * d / (uGriff * uGriff)) * 0.7 * step(1e-4, dot(uZug, uZug)));
  vec2 r = smoothstep(vec2(0.0), vec2(0.03), p) * smoothstep(vec2(0.0), vec2(0.03), 1.0 - p);
  o = vec4(w * exp(-uRuhe * uDt) * r.x * r.y, 0.0, 1.0);
}`;
export const DIVERGENZ_FS = `${GITTER}
void main() {
  vec2 p = gl_FragCoord.xy * uPx;
  o = vec4(0.5 * (texture(uA, p + vec2(uPx.x, 0.0)).x - texture(uA, p - vec2(uPx.x, 0.0)).x + texture(uA, p + vec2(0.0, uPx.y)).y - texture(uA, p - vec2(0.0, uPx.y)).y), 0.0, 0.0, 1.0);
}`;
export const DRUCK_FS = `${GITTER}
void main() {
  vec2 p = gl_FragCoord.xy * uPx;
  o = vec4((texture(uA, p + vec2(uPx.x, 0.0)).x + texture(uA, p - vec2(uPx.x, 0.0)).x + texture(uA, p + vec2(0.0, uPx.y)).x + texture(uA, p - vec2(0.0, uPx.y)).x - texture(uB, p).x) * 0.25, 0.0, 0.0, 1.0);
}`;
export const GLEICH_FS = `${GITTER}
void main() {
  vec2 p = gl_FragCoord.xy * uPx;
  o = vec4(texture(uA, p).xy - 0.5 * vec2(texture(uB, p + vec2(uPx.x, 0.0)).x - texture(uB, p - vec2(uPx.x, 0.0)).x, texture(uB, p + vec2(0.0, uPx.y)).x - texture(uB, p - vec2(0.0, uPx.y)).x), 0.0, 1.0);
}`;

/* ── Lage der Tropfen ──────────────────────────────────────── */
export const LAGE_FS = `${KOPF}
${WELLEN}
${STRANG}
float hoch(float x, float n) { return x < 1e-6 ? 0.0 : pow(x, n); }
// isnan() darf der Metal-Übersetzer wegkürzen, das Bitmuster nicht
bool kaputt(float x) { return (floatBitsToUint(x) & 0x7f800000u) == 0x7f800000u; }
bool kaputt(vec4 v) { return kaputt(v.x) || kaputt(v.y) || kaputt(v.z) || kaputt(v.w); }
uniform sampler2D uP, uV, uC, uFluid;
uniform sampler2DArray uFPos, uFCol, uFDir;
uniform float uDt;
uniform float uSprung;   // 1 = ohne Weg an den Platz (Standbild)
uniform float uMisch;    // 1 = nach einem Sprung im Dokument: freie Tropfen neu verteilen
uniform float uFahrt;    // Weg der Kamera nach unten in diesem Bild
uniform float uWeg;      // Summe davon
uniform float uTiefe;    // m
uniform int uForm, uArt;
uniform float uDa;       // wie viele Tropfen der Form schon da sind
uniform mat3 uM; uniform vec3 uAt;
uniform float uFlaeche;  // Tropfen auf der Wasserfläche
uniform float uStrangFahrt; // Weg den Strang hinab in diesem Bild
uniform int uGefuehl;    // 0 = Reise, 1..24 = Zustand des Wassers
uniform float uSeit;     // s seit Beginn des Zustands
uniform vec2 uMitte;     // Bildmitte des Zustands
uniform vec4 uHandW;     // Hand auf der Ebene z = -10: xy, wie lebhaft, wie lange schon still (s)
uniform vec2 uSchub;     // geglättete Handbewegung
uniform vec3 uStoss;     // Antippen: xy, Alter
uniform float uBio;      // 1 = dunkel genug für Biolumineszenz
uniform float uUnruhe;   // 0 stilles Wasser .. 1 aufgewühlt
uniform vec3 uRegion;    // Betonung: Gesicht, Brust, Bauch
layout(location = 0) out vec4 oP; // Ort, Größe
layout(location = 1) out vec4 oV; // Geschwindigkeit, Leuchten
layout(location = 2) out vec4 oC; // Farbe, Deckkraft

vec2 dreh(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(p.x * c - p.y * s, p.x * s + p.y * c); }
float glocke(float x, float b) { return exp(-x * x / (b * b)); }
/** Summe zweier ABC-Felder: quellfrei, also echtes Umströmen ohne Verdichtung */
vec3 drift(vec3 p, float t) {
  vec3 q = p * 0.31, r = p * 0.83 + 4.0;
  return vec3(sin(q.y * 1.3 + t * 0.21) + cos(q.z * 1.1 - t * 0.17), 0.7 * (sin(q.z * 1.4 + t * 0.19) + cos(q.x + t * 0.13)), sin(q.x * 1.2 - t * 0.15) + cos(q.y + t * 0.23))
    + 0.4 * vec3(sin(r.y - t * 0.4) + cos(r.z), sin(r.z + t * 0.35) + cos(r.x), sin(r.x) + cos(r.y - t * 0.3));
}

/* Bahn eines Sardinenschwarms: geschlossene, gekippte Schleife */
vec3 bahn(float a, vec2 o) {
  vec3 c = vec3(cos(a) * 1.0, sin(a) * 0.34 + sin(a * 2.0 + 0.6) * 0.24, sin(a) * 0.62);
  float r = 0.17 + 0.12 * sin(a * 2.0 + uTime * 0.13) + 0.06 * sin(a * 3.0 - uTime * 0.21);
  return c + vec3(cos(a) * o.x * 0.9, o.y, sin(a) * o.x) * r;
}

bool gNeu = false; // die Form verlangt einen Platz ohne Weg dorthin
vec3 form(vec3 q, vec4 h, uint id, vec4 rich, inout vec4 c, inout float gr) {
  float t = uTime;
  if (uArt == ${ART.schwarm}) {
    vec4 f = zufall(id / 16u, 5u);
    float w = f.x * TAU, r = sqrt(f.y) * 1.7;
    vec2 o = vec2(cos(w), sin(w)) * r;
    float a = f.z * TAU + t * (0.2 + 0.02 * f.w);
    vec3 p = bahn(a, o), n = normalize(bahn(a + 0.02, o) - p);
    vec3 s = normalize(cross(n, vec3(0.0, 1.0, 0.0))), u = cross(s, n);
    float gross = 0.050 * (0.8 + 0.45 * f.w);
    float schlag = sin(t * 7.0 + f.w * 40.0 + q.x * 2.6) * 0.1 * (0.6 - q.x * 0.5);
    // Drehwelle: die Flanken blitzen reihum, wie ein Gedanke durch den Schwarm
    float blitz = hoch(0.5 + 0.5 * sin(a * 5.0 - t * 1.5 + o.x * 1.4 + o.y), 9.0);
    c.rgb *= 0.42 + 1.1 * blitz; gr *= gross;
    return p + (n * q.x + u * q.y + s * (q.z + schlag)) * gross;
  }
  if (uArt == ${ART.qualle}) {
    float ph = t * TAU / 5.2;
    float tief = max(0.0, 0.12 - q.y);
    float zug = hoch(0.5 + 0.5 * sin(ph - tief * 2.6), 2.0);
    float rand = smoothstep(0.44, 0.0, q.y);
    q.xz *= 1.0 - (0.17 * rand + 0.05) * zug * exp(-tief * 1.1);
    q.y += 0.045 * zug * (1.0 - rand) - 0.03 * zug * rand + 0.03 * sin(ph - 0.9);
    q.x += sin(t * 0.55 - tief * 3.1) * 0.10 * tief; q.z += cos(t * 0.47 - tief * 2.4 + 1.0) * 0.09 * tief;
    return q;
  }
  if (uArt == ${ART.wal}) {
    float s = clamp((1.0 - q.x) * 0.5, 0.0, 1.1);
    float ph = t * 0.85 - s * 2.4, amp = 0.12 * hoch(s, 2.3);
    q.y += sin(ph) * amp + 0.008 * sin(t * 0.85 + 1.4);
    q.x += cos(ph) * amp * 0.5 * q.y;
    if (s > 0.95) q.y += cos(ph) * (s - 0.95) * -0.5;
    return q;
  }
  if (uArt == ${ART.spirale}) {
    float a = atan(q.y, q.x), r = length(q.xy);
    q += vec3(q.xy * 0.022 * sin(a * 2.0 - t * 0.5 + r * 5.0), 0.045 * sin(a * 3.0 + t * 0.4));
    gr *= 1.0 + 0.25 * sin(a * 4.0 + r * 14.0 - t * 1.1);
    return q;
  }
  if (uArt == ${ART.angler}) {
    q.z += sin(t * 0.9 + q.x * 2.2) * 0.05 * smoothstep(0.2, -1.2, q.x);
    float an = smoothstep(0.3, 0.9, q.x) * smoothstep(0.3, 0.6, q.y);
    q.xy += vec2(sin(t * 0.8), cos(t * 0.63)) * 0.02 * an;
    return q;
  }
  if (uArt == ${ART.raucher}) {
    if (q.y > 10.0) {
      // Rauch steigt in Ballen: jeder Ballen wächst, rollt und holt sich Wasser von außen
      uint n = id % 220u; vec4 f = zufall(n, 71u);
      float al = fract((float(n) + f.x) / 220.0 + t * 0.036), y = 5.6 * al, weite = 0.05 + 0.40 * hoch(al, 0.85);
      float w = f.y * TAU + t * (f.z - 0.5) * 0.3; vec3 mitte = vec3(cos(w), 0.0, sin(w)) * weite * 0.55 * f.w;
      mitte += vec3(0.42 * al * al + 0.05 * sin(y * 1.3 - t * 0.25), y - 0.03, 0.04 * cos(y * 1.7 - t * 0.2));
      float sy = h.x * 2.0 - 1.0, sw = h.y * TAU; vec3 d = vec3(sqrt(1.0 - sy * sy) * vec2(cos(sw), sin(sw)), sy).xzy;
      d.xy = dreh(d.xy, t * 0.35 * (f.z - 0.5) * 2.0);
      float knolle = 1.0 + 0.22 * sin(d.x * 5.0 + f.z * 20.0) * sin(d.y * 6.0 + f.w * 9.0) + 0.12 * sin(d.z * 11.0 + d.x * 7.0);
      vec3 p = mitte + d * weite * (0.42 + 0.34 * f.z) * knolle * hoch(q.z, 0.30);
      float l = max(0.0, dot(d, normalize(vec3(-0.6, 0.45, 0.66))));
      c.rgb *= 0.14 + 0.80 * l; c.a *= smoothstep(0.0, 0.05, al) * smoothstep(1.0, 0.5, al) * (0.5 + 0.5 * l);
      gr *= 0.9 + 1.7 * al;
      return p;
    }
    if (c.r > c.g * 1.6) q.xz += vec2(sin(t * 0.7 + q.x * 9.0), cos(t * 0.6 + q.z * 9.0)) * 0.008;
    return q;
  }
  if (uArt == ${ART.wurzeln}) {
    float o = smoothstep(-0.3, 1.6, q.y);
    q.x += sin(q.y * 2.3 - t * 0.16) * 0.05 * o; q.z += cos(q.y * 1.7 - t * 0.13) * 0.05 * o;
    return q;
  }
  if (uArt == ${ART.koerper}) {
    vec3 z = vec3(smoothstep(0.55, 0.62, q.y), smoothstep(0.10, 0.18, q.y) * smoothstep(0.52, 0.45, q.y), smoothstep(-0.42, -0.34, q.y) * smoothstep(0.08, 0.0, q.y)) * step(abs(q.x), 0.33);
    bool innen = abs(rich.x) + abs(rich.y) + abs(rich.z) > 0.0 && c.a > 0.8;
    float hell = dot(z, uRegion), alle = max(uRegion.x, max(uRegion.y, uRegion.z));
    // Atem in der Brust, langsamer Kreis im Bauch, Flimmern im Gesicht
    float atem = 0.5 + 0.5 * sin(t * TAU / 6.0);
    q.xz *= 1.0 + z.y * 0.05 * atem * (1.0 + uRegion.y);
    q.y += z.y * 0.012 * atem;
    q.xy += dreh(vec2(0.007, 0.0), t * 0.7 + q.y * 9.0) * z.z * (1.0 + 2.2 * uRegion.z);
    q.xy += 0.0035 * vec2(sin(t * 5.0 + h.x * 40.0), cos(t * 4.3 + h.y * 40.0)) * z.x * (0.5 + 2.0 * uRegion.x);
    if (!innen) { float f = fract(h.z + t * (0.10 + 0.07 * h.w)); q += rich.xyz * (f - 0.5) * 9.0; c.a *= sin(f * 3.1416) * 1.3; }
    c.a *= mix(1.0, innen ? 0.28 + 1.0 * hell : 0.6, alle);
    c.rgb *= 1.0 + 0.5 * hell;
    gr *= 1.0 + 0.5 * hell * float(innen);
    return q;
  }
  if (uArt == ${ART.baum}) {
    float g = length(uM[0]), b = boe(uAt.xz + q.xz * g + vec2(0.0, uTime * 0.0), t), o = max(q.y, 0.0);
    // Die Dünung wiegt den Stamm, die Böe biegt die Äste, die Blätter zittern in ihr
    float ph = dot(vec2(0.86, 0.51), uAt.xz) * 0.42 - 1.116 * t;
    q.x += (0.008 * sin(ph) + 0.030 * b * o + 0.006 * sin(t * 1.3 + q.y * 5.0) * b) * o; q.z += 0.010 * b * o * sin(t * 0.7 + q.x * 3.0);
    if (rich.w > 0.004) { // Laub
      float zit = 0.0012 + 0.0052 * b; q.xy += zit * vec2(sin(t * (5.0 + 4.0 * h.x) + h.y * 40.0), cos(t * (4.0 + 5.0 * h.z) + h.x * 40.0));
      if (h.z < 0.022) { // ein paar lassen los: fallen, liegen auf dem Wasser, sinken an den Wurzeln hinab
        float P = 52.0, f = fract(t / P + h.x), tl = (f - 0.62) * P; gr *= smoothstep(0.0, 0.10, f); gNeu = f < 0.004;
        if (tl > 0.0) {
          float hoch0 = q.y * g, v = 0.72 + 0.3 * h.y, ta = hoch0 / v, tr = min(tl, ta); vec2 w = vec2(0.42, 0.20) * tr + vec2(sin(tr * 2.1 + h.y * 9.0), cos(tr * 1.7 + h.x * 9.0)) * 0.30 * smoothstep(0.0, 1.0, tr);
          float ruht = clamp(tl - ta, 0.0, 6.0); w += vec2(0.20, 0.12) * ruht; q.xz += w / g; q.y -= v * tr / g; gr *= 1.35;
          if (tl > ta) { vec2 gg; q.y = (welle(uAt.xz + q.xz * g, t, 0.3, gg) + 0.02) / g; float sk = tl - ta - 6.0; if (sk > 0.0) { q.y -= sk * 0.42 / g; q.xz *= mix(1.0, 0.35, smoothstep(0.0, 9.0, sk)); q.xz += 0.35 / g * vec2(sin(sk * 1.1 + h.x * 9.0), cos(sk * 0.9)) * smoothstep(0.0, 2.0, sk); } }
        }
      }
    }
    return q;
  }
  return q;
}

/* ── Die 24 Gefühle als Zustände des Wassers ──────────────────
   g = Platz, k = Federhärte, l = Helligkeit, s = Größe, e = eigenes Licht, hart = kein Weg (Neubeginn einer Bahn) */
struct Zustand { vec3 g; float k; float l; float s; float e; bool hart; };
Zustand gefuehl(int m, vec4 h, vec4 j, vec3 p, float X, float Y) {
  float t = uTime, T = uSeit;
  vec3 g = vec3(0.0); float k = 2.2, l = 0.8, s = 1.0, e = 0.0; bool hart = false;
  vec2 hand = uHandW.xy - uMitte; float da = uHandW.z;
  float R = min(Y * 1.12, X * 1.25);
  float ga = (h.z + h.w + j.x + j.y - 2.0) * 0.86;   // glockenverteilt
  float gb = (j.z + h.x * 0.5 + h.y * 0.5 + fract(h.w * 7.0) - 1.5) * 1.1;
  if (m == 1) { // Leichtigkeit: weiches Gleiten, Bänder, die ohne Ziel steigen
    float b = floor(h.x * 8.0), u = fract(h.y + t * (0.018 + 0.004 * b / 8.0)) * 2.0 - 1.0, v = hoch(abs(h.z - 0.5) * 2.0, 0.7) * sign(h.z - 0.5);
    float a = u * 1.9 + b * 1.3 + t * 0.16;
    g = vec3(u * X * 1.35, (b / 7.0 - 0.5) * Y * 1.25 + u * Y * 0.24 + sin(u * 2.6 + b * 1.9 + t * 0.3) * Y * 0.17, (b - 3.5) * 0.8);
    g.yz += vec2(cos(a), sin(a) * 1.6) * v * 0.62;
    g.y += glocke(length(g.xy - hand), 2.0) * 1.3 * da;
    l = 0.25 + 0.7 * abs(v) + 0.25 * cos(a); hart = abs(u) > 0.985; k = 2.0;
  } else if (m == 2) { // Neugier: kurze Annäherung, Halt, kleiner Rückzug, noch einmal näher
    float b = floor(h.x * 15.0); vec4 q = zufall(uint(b), 77u);
    vec2 ziel = mix(vec2(sin(t * 0.21) * 1.2, cos(t * 0.17) * 0.8), hand, da);
    float zy = t / 3.4 + q.x, f = fract(zy);
    float nah = 0.55 * smoothstep(0.0, 0.16, f) + 0.25 * smoothstep(0.42, 0.52, f) - 0.8 * smoothstep(0.78, 0.98, f);
    float a = q.y * TAU + 0.22 * floor(zy); vec2 heim = vec2(cos(a) * X * 0.95, sin(a) * Y * 0.8);
    vec2 c = mix(heim, ziel + normalize(heim - ziel + 1e-3) * 0.55, clamp(nah, 0.0, 1.0));
    float r = 0.30 + 0.25 * q.z; vec2 lz = normalize(ziel - c + 1e-3);
    vec2 o = lz * (j.x - 0.5) * r * 3.2 + vec2(-lz.y, lz.x) * ga * r * 0.55 * (0.4 + 1.1 * (0.5 - (j.x - 0.5)));
    g = vec3(c + o, gb * r - 1.5 + 3.0 * q.w); k = 5.0; l = 0.5 + 0.5 * j.x; s = 1.05;
  } else if (m == 3) { // Freude: pulsierende Offenheit, acht Blätter aus Licht, die aufgehen
    float b = floor(h.x * 8.0), q = h.y, puls = hoch(0.5 + 0.5 * sin(t * 1.15 - q * 1.3), 1.5), rand = sign(ga) * (1.0 - hoch(1.0 - min(abs(ga), 1.0), 1.6));
    float la = q * mix(1.75, 2.55, 1.0 - puls), w = (b + 0.5) / 8.0 * TAU + t * 0.07 + rand * 0.36 * sin(min(q * 3.3, 3.1416) * 0.62);
    float r = R * (0.46 + 0.42 * puls * q);
    g = vec3(sin(la) * cos(w) * r, -cos(la) * r * 1.05 + R * 0.16, sin(la) * sin(w) * r); g.yz = dreh(g.yz, -0.62); g.xy = dreh(g.xy, -0.22);
    l = 0.16 + 0.30 * abs(rand) + 0.85 * hoch(0.5 + 0.5 * sin(q * 22.0 - t * 4.2 + b * 0.8), 4.0); s = 0.85 + 0.35 * puls; k = 3.4;
  } else if (m == 4) { // Heiterkeit: ruhige Kreisbewegung, eine Mühle, die niemand antreibt
    float r = R * (0.62 + 0.20 * ga), a = h.x * TAU + t * 0.42 * R * 0.62 / r;
    vec3 q = vec3(cos(a) * r, sin(a) * r, gb * R * 0.13 + 0.25 * sin(a * 3.0 + t * 0.4));
    q.yz = dreh(q.yz, 1.08); q.xy = dreh(q.xy, 0.18); g = q; k = 4.5;
    l = 0.35 + 0.75 * hoch(0.5 + 0.5 * sin(a * 3.0 - t * 1.2 + h.y * 2.0), 3.0); s = 1.05;
  } else if (m == 5) { // Begeisterung: strömt aufwärts und breitet sich aus
    float a = fract(h.x + t * 0.15), w = floor(h.y * 46.0) / 46.0 * TAU + a * 2.1 + ga * 0.05, r = (0.05 + 0.98 * a * a) * R * mix(1.0, sqrt(h.z), 0.45) * 1.15;
    g = vec3(cos(w) * r, -Y * 1.15 + Y * 2.2 * hoch(a, 0.72) - r * r * 0.05, sin(w) * r);
    g.x += sin(a * 7.0 - t * 1.6) * 0.16; l = (0.25 + 0.6 * j.y) * smoothstep(0.0, 0.10, a) * smoothstep(1.0, 0.7, a); hart = a < 0.03; k = 6.0; s = 0.75 + 0.6 * a;
  } else if (m == 6) { // Stille: das Fallen hält an. Alles hängt, nur ein Atem geht hindurch
    float z = -3.0 - 19.0 * h.z;
    g = vec3((h.x * 2.0 - 1.0) * uTan * uAspect * 1.12, (h.y * 2.0 - 1.0) * uTan * 1.12, 0.0) * -z; g.z = z + 10.0; g.xy -= uMitte;
    g.xy *= 1.0 + 0.022 * sin(t * TAU / 9.0); k = 0.75; l = 0.75; s = 1.0;
  } else if (m == 7) { // Scham: rollt sich ein und dreht sich weg, umso enger, je näher jemand kommt
    float nah = da * exp(-uHandW.w * 0.12), weg = hand.x > 0.0 ? -1.0 : 1.0, offen = mix(1.0, 0.5, nah);
    float u = hoch(h.x, 0.7), v = h.y * 2.0 - 1.0, a = u * 8.4 + 0.6 - weg * 0.5 + 0.10 * sin(t * 0.4);
    float zu = cos(v * mix(1.25, 1.52, nah)); // oben und unten schließt sich die Hülle
    float r = (0.10 + 0.90 * u * offen) * R * 0.62 * zu;
    g = vec3(cos(a) * r, v * R * 0.66 * (1.0 - 0.18 * u) + 0.05 * sin(a * 3.0 + t * 0.5), sin(a) * r);
    g.xz = dreh(g.xz, weg * nah * 1.0 + 0.5); g.xy = dreh(g.xy, 0.16 + weg * 0.12 * nah); g.x += weg * nah * X * 0.30; g.z -= nah * 2.5;
    l = (0.18 + 0.35 * hoch(0.5 + 0.5 * sin(a * 9.0 + v * 2.0), 3.0) + 0.7 * smoothstep(0.93, 1.0, h.x) + 0.45 * (1.0 - u)) * (1.0 - 0.4 * nah); k = 1.7; s = 1.1;
  } else if (m == 8) { // Melancholie: gleichmäßiges Sinken, lange Fäden, alle im selben Maß
    float b = floor(h.x * 90.0); vec4 q = zufall(uint(b), 21u);
    float f = fract(h.y + t * 0.030), z = 2.0 - 13.0 * q.y, w = (10.0 - z) * 0.1;
    g = vec3((q.x * 2.0 - 1.0) * X * 1.2 * w, (1.1 - f * 2.2) * Y * w, z); g.xz += vec2(sin(g.y * 0.6 + q.z * 6.0 + t * 0.12), cos(g.y * 0.5 + q.w * 6.0)) * 0.16 + (j.xy - 0.5) * 0.035;
    l = (0.55 + 0.45 * hoch(j.z, 2.0)) * smoothstep(0.0, 0.15, f) * smoothstep(1.0, 0.7, f); hart = f < 0.012; k = 1.6; s = 1.25;
  } else if (m == 9) { // Sehnsucht: ein langer Zug zu einem Ort, der zurückweicht
    float u = fract(h.x + t * 0.035), f = 1.0 - hoch(1.0 - u, 2.6);
    g = vec3(mix(-X * 0.85, X * 0.62, f) , mix(-Y * 0.62, Y * 0.34, hoch(f, 1.5)) + sin(f * 5.0 - t * 0.25) * 0.5 * (1.0 - f), mix(4.5, -36.0, f * f));
    float d = (1.0 - f) * 0.8 + 0.12; g += vec3(ga, gb, h.y - 0.5) * d; g.xy *= mix(1.0, 2.6, f * f);
    l = 0.3 + 0.6 * f; hart = u < 0.02; k = 3.0; l *= smoothstep(0.0, 0.1, u) * smoothstep(1.0, 0.94, u);
    if (h.y > 0.985) { g = vec3(X * 0.62 * 2.75, Y * 0.34 * 2.75, -40.0) + vec3(ga, gb, 0.0) * 0.35; l = 1.0; s = 2.2; e = 0.25; }
  } else if (m == 10) { // Liebe: zwei Strömungen, die dieselbe Richtung finden
    float c = step(0.5, h.x), u = fract(h.y + t * 0.040), v = smoothstep(0.0, 0.85, u);
    float a = u * 8.5 + c * 3.1416 - t * 0.12, r = mix(R * 0.72, R * 0.075, hoch(v, 0.8));
    g = vec3(mix(-X * 1.15, X * 1.2, u), sin(a) * r + u * Y * 0.36 - Y * 0.12, cos(a) * r * 0.9);
    g += vec3(0.0, ga, gb) * (0.16 + 0.20 * (1.0 - v)); l = 0.35 + 0.65 * hoch(abs(h.z), 1.2); s = c > 0.5 ? 1.15 : 0.85; hart = u < 0.015 || u > 0.992; k = 3.6;
  } else if (m == 11) { // Mitgefühl: ruhige Begleitung, ein großer Körper Wasser hält Schritt neben einem kleinen
    vec2 klein = mix(vec2(X * 0.10 + sin(t * 0.21) * 0.4, -R * 0.36 + sin(t * 0.45) * 0.14), hand, da * 0.8);
    bool gross = h.x < 0.76; float len = gross ? R * 1.02 : R * 0.36, st = floor(h.z * (gross ? 90.0 : 40.0)) / (gross ? 90.0 : 40.0);
    // Wasser strömt an der Haut entlang nach hinten; beide im selben Takt, das kleine etwas unsicher
    float u = fract(h.y + t * 0.05), w = st * TAU + ga * 0.02, leib = 0.27 * hoch(sin(3.1416 * hoch(1.0 - u, 0.62)), 0.85);
    float welle = sin(t * 0.8 - u * 3.4 - (gross ? 0.0 : 0.5)) * 0.10 * u * u; vec3 d = vec3((0.5 - u) * 2.0, sin(w) * leib + welle, cos(w) * leib * 0.9);
    g = vec3(gross ? klein + vec2(-R * 0.10, R * 0.47) : klein, gross ? -1.0 : 0.5) + d * len; if (!gross) g.xy += 0.02 * vec2(0.0, sin(t * 2.6 + u * 5.0));
    g.xy = dreh(g.xy, 0.05); k = gross ? 1.5 : 2.6; hart = u < 0.012; s = 1.0;
    l = (0.20 + 0.75 * hoch(clamp(0.5 + 0.5 * sin(w), 0.0, 1.0), 2.2)) * smoothstep(0.0, 0.06, u) * smoothstep(1.0, 0.86, u) * (gross ? 1.0 : 0.9);
  } else if (m == 12) { // Verbundenheit: viele Körper, eine Gebärde. Wer einen berührt, bewegt alle
    float b = floor(h.x * 42.0); vec4 q = zufall(uint(b), 31u); float sp = mod(b, 7.0), ze = floor(b / 7.0);
    vec3 c = vec3((sp - 3.0) / 3.0 * X * 0.95 + (mod(ze, 2.0) - 0.5) * X * 0.16, (ze - 2.5) / 2.5 * Y * 0.72, (q.x - 0.5) * 4.0);
    float ph = t * 0.55 - c.x * 0.16 - c.y * 0.10; vec2 v = vec2(cos(ph), 0.55 * cos(ph * 2.0));
    c.xy += vec2(sin(ph) * 0.62, sin(ph * 2.0) * 0.24) + uSchub * 1.5; float a = atan(v.y, v.x) * 0.55;
    vec2 o = vec2((j.x - 0.5) * 1.25, ga * 0.17 * sin(3.0 * clamp(j.x, 0.04, 0.96))); g = c + vec3(dreh(o, a), gb * 0.14); k = 3.0;
    l = 0.35 + 0.6 * (0.5 + 0.5 * sin(ph * 2.0 + o.x * 3.0));
  } else if (m == 13) { // Einsamkeit: ein Licht im Leeren, es entfernt sich
    float z = 3.0 - 44.0 * (1.0 - exp(-T / 26.0)) - da * 3.0; vec2 c = vec2(X * 0.16 + sin(t * 0.09) * 0.5, sin(t * 0.13) * 0.35) * (10.0 - z) * 0.09;
    if (h.x < 0.014) { vec3 d = normalize(vec3(ga, gb, h.y - 0.5) + 1e-3) * hoch(j.w, 0.6); g = vec3(c, z) + d * 0.11; e = 1.0; l = 1.0; s = 1.3; k = 2.0; }
    else if (h.x < 0.022) { vec3 d = normalize(vec3(ga, gb, h.y - 0.5) + 1e-3); g = vec3(c, z) + d * (0.15 + 0.9 * j.w * j.w); e = 0.16 * (1.0 - j.w); l = 0.3; s = 0.7; k = 1.2; }
    else { float zz = -4.0 - 26.0 * h.z; g = vec3((h.y * 2.0 - 1.0) * uTan * uAspect * -zz * 1.15 - uMitte.x, (h.w * 2.0 - 1.0) * uTan * -zz * 1.15 - uMitte.y, zz + 10.0); l = h.x < 0.15 ? 0.035 : 0.0; k = 0.4; }
  } else if (m == 14) { // Trauer: sinkendes Gewicht, ein Tuch aus Wasser, das in der Mitte schwer wird
    float b = floor(h.w * 3.0), f = fract(T / 34.0 + b / 3.0 + 0.12), u = h.x * 2.0 - 1.0, v = h.y;
    float last = exp(-u * u * 5.0) * (0.35 + 1.35 * f);
    float falte = sin(u * 17.0 + b * 2.0 + v * 1.4) * 0.5 + sin(u * 31.0 + b * 5.0) * 0.22;
    g = vec3(u * X * (0.92 - 0.30 * v * last), Y * (1.25 - 2.0 * f) + R * 0.30 - v * R * (0.62 + 0.5 * last) - R * 0.55 * last, falte * (0.18 + 0.75 * v) - 1.0 - b * 1.1);
    l = (0.14 + 0.62 * hoch(0.5 + 0.5 * cos(u * 17.0 + b * 2.0 + v * 1.4), 2.4) + 0.4 * step(0.97, v)) * smoothstep(0.0, 0.16, f) * smoothstep(1.0, 0.74, f);
    e = 1.5 * l; k = 1.1; s = 1.25; hart = f < 0.004;
  } else if (m == 15) { // Schmerz: Kontraktion. Es zieht sich zusammen und lässt nie ganz los
    float b = floor(h.x * 90.0); vec4 q = zufall(uint(b), 13u); float zy = T / 4.6, f = fract(zy);
    float w = q.x * TAU, y = q.y * 2.0 - 1.0; vec3 d = vec3(sqrt(1.0 - y * y) * vec2(cos(w), sin(w)), y).xzy;
    float zug = smoothstep(0.0, 0.055, f) * exp(-max(f - 0.055, 0.0) * 3.2) + 0.45 * smoothstep(0.17, 0.21, f) * exp(-max(f - 0.21, 0.0) * 5.0) * step(0.17, f);
    float r = R * (0.10 + 0.80 * hoch(h.y, 1.3) * (0.7 + 0.5 * q.z)) * (1.0 - 0.80 * min(zug, 1.0));
    g = d * r + vec3(ga, gb, h.w - 0.5) * (0.018 + 0.10 * h.y * h.y) + vec3(sin(r * 2.4 + q.w * 6.0), cos(r * 2.0 + q.z * 6.0), 0.0) * 0.20 * h.y;
    g.xy += 0.03 * zug * vec2(sin(t * 31.0 + b), cos(t * 27.0 + b)); l = 0.3 + 0.55 * (1.0 - h.y); e = 0.22 + 0.6 * min(zug, 1.0) * (1.0 - h.y); k = 10.0;
  } else if (m == 16) { // Schreck: Stillstand, dann alles auf einmal weg
    float seit = min(uStoss.z < 0.0 ? 99.0 : uStoss.z, mod(T + 5.5, 9.0)); vec2 c = uStoss.z >= 0.0 && uStoss.z < 9.0 ? uStoss.xy - uMitte : vec2(0.0);
    float y = h.x * 2.0 - 1.0, w = h.y * TAU; vec3 d = vec3(sqrt(1.0 - y * y) * vec2(cos(w), sin(w)), y);
    float weit = (1.0 - exp(-seit * 7.0)) * (1.0 - smoothstep(2.2, 7.0, seit)), r = hoch(h.z, 0.33) * R * 0.17;
    g = vec3(c * (1.0 - smoothstep(4.0, 7.0, seit)), 0.0) + d * (r + weit * R * (0.35 + 1.7 * h.w * h.w)); l = 0.75; e = 0.08 + 0.85 * exp(-seit * 1.7) * step(0.01, weit); k = seit < 1.6 ? 16.0 : 1.3;
  } else if (m == 17) { // Angst: ein unruhiger Verband, bereit zur Flucht: dicht, auseinander, wieder dicht
    float b = floor(h.x * 110.0); vec4 q = zufall(uint(b), 91u); float zy = t / 2.3, f = fract(zy), n = floor(zy);
    vec4 a0 = zufall(3u, 100u + uint(n)), a1 = zufall(3u, 101u + uint(n));
    vec2 c = (mix(a0.xy, a1.xy, smoothstep(0.02, 0.20, f)) * 2.0 - 1.0) * vec2(X * 0.34, Y * 0.36);
    float streu = smoothstep(0.02, 0.10, f) * (1.0 - smoothstep(0.30, 0.85, f)), w = q.x * TAU + n * q.w * 0.7; vec2 r = vec2(cos(w), sin(w));
    vec2 ort = c + r * R * (0.10 + 0.26 * q.y + streu * (0.25 + 0.55 * q.z)); vec2 lauf = normalize(r + 0.6 * vec2(sin(t * 3.1 + b), cos(t * 2.7 + b * 1.7)));
    float x = j.x - 0.35, lang = 0.42 + 0.5 * streu; vec2 fas = lauf * x * lang + vec2(-lauf.y, lauf.x) * (ga * 0.07 * (1.0 - j.x) + 0.05 * sin(x * 14.0 - t * 17.0 + b) * (1.0 - x));
    g = vec3(ort + fas, (q.w - 0.5) * R * 0.6 + gb * 0.05); g += 0.035 * vec3(sin(t * 23.0 + b * 9.0), cos(t * 19.0 + b * 7.0), 0.0);
    vec2 weg = g.xy - hand; g.xy += normalize(weg + 1e-3) * 3.4 * glocke(length(weg), 2.3) * da; l = 0.5; e = 0.10 + 0.55 * hoch(j.x, 3.0); k = 11.0;
  } else if (m == 18) { // Wut: gestaute Energie, gerade Bahnen, harte Wände, kein Ausweg
    float b = floor(h.x * 130.0); vec4 q = zufall(uint(b), 55u), q2 = zufall(uint(b), 56u);
    vec3 kasten = vec3(R * 0.62, R * 0.48, R * 0.36), v = normalize(q.xyz - 0.5) * (1.7 + 1.8 * q.w);
    vec3 x = q2.xyz * 4.0 + (v * (t + h.y * 0.85)) / kasten + vec3(ga, gb, h.w - 0.5) * 0.012;
    g = (abs(fract(x * 0.25) * 4.0 - 2.0) - 1.0) * kasten; vec3 an = abs(g) / kasten; float wand = max(an.x, max(an.y, an.z));
    float druck = hoch(0.5 + 0.5 * sin(t * 2.3), 3.0); g *= 1.0 + 0.035 * druck; g.xz = dreh(g.xz, 0.52); g.yz = dreh(g.yz, 0.20);
    l = 0.4 + 0.4 * h.y; e = 0.05 + 0.30 * h.y * h.y + 0.45 * smoothstep(0.94, 1.0, wand); k = 26.0; s = 0.72;
  } else if (m == 19) { // Ehrfurcht: etwas Gewaltiges zieht vorbei. Zu sehen ist nur das Wasser, das ihm Platz macht
    float z = -4.0 - 18.0 * h.z, zug = mod(T + 5.0, 46.0); vec2 hb = uTan * vec2(uAspect, 1.0) * -z * 1.15;
    g = vec3((h.x * 2.0 - 1.0) * hb.x, (h.y * 2.0 - 1.0) * hb.y, z) + drift(vec3(h.xy * 20.0, z), t * 0.5) * 0.10;
    vec3 q = g - vec3(X + 15.0 - zug * 1.15 + uMitte.x, 0.4 + 0.5 * sin(zug * 0.2) + uMitte.y, -12.0);
    float sx = clamp((q.x + 14.0) / 28.0, 0.0, 1.0), dick = 3.3 * hoch(sin(3.1416 * hoch(sx, 0.62)), 0.75); q.y -= sin(q.x * 0.24 - t * 0.42) * 0.8 * smoothstep(-2.0, 14.0, q.x);
    // Verdrängung erhält die Fläche: was innen war, liegt nun außen dicht an. Fast die Hälfte der Tropfen lag im Weg
    vec2 alt = q.yz; if (j.z < 0.46) q.yz *= 0.11;
    float r = length(q.yz) + 1e-3, neu = sqrt(r * r + dick * dick); g.yz += q.yz / r * neu - alt;
    float reib = dick > 0.05 ? hoch(dick / neu, 5.0) : 0.0; g.x -= reib * 1.1;
    float haut = 0.5 + 0.5 * sin(atan(q.y, q.z) * 9.0 + q.x * 0.7 + 2.0 * sin(q.x * 0.3)); // Wirbelstraßen entlang der Haut
    e = 3.2 * reib * (0.14 + haut * haut * haut) * (0.12 + 0.88 * h.w * h.w) * smoothstep(0.1, 1.2, dick); l = j.z < 0.46 ? 0.10 : 0.16; k = 2.2; s = 1.15; g.xy -= uMitte; g.z += 10.0;
  } else if (m == 20) { // Staunen: schwebend, eine Öffnung, die weiter wird
    float auf = smoothstep(0.0, 1.0, 0.5 - 0.5 * cos(t * TAU / 13.0)), w = floor(h.x * 210.0) / 210.0 * TAU + ga * 0.010 + 0.04 * sin(h.y * 9.0 + floor(h.x * 210.0) * 2.4), innen = R * mix(0.13, 0.36, auf), aussen = R * (0.78 + 0.04 * sin(w * 5.0 + t * 0.4));
    float u = hoch(h.y, 1.25), r = mix(innen, aussen, u) , wel = sin(r * 4.0 - t * 0.7 + sin(w * 3.0)) * 0.05;
    g = vec3(cos(w + wel) * r, sin(w + wel) * r, -(1.0 - u) * 1.6 + 0.3 * sin(w * 2.0 + t * 0.5)); g.yz = dreh(g.yz, 0.42); g.y += 0.18 * sin(t * 0.6);
    l = 0.30 + 0.7 * exp(-u * 5.0) + 0.25 * hoch(j.x, 4.0); e = 0.34 * exp(-u * 8.0); k = 1.8; s = 1.1;
  } else if (m == 21) { // Demut: kleiner werden, ohne zu verschwinden
    float f = smoothstep(1.0, 11.0, mod(T, 34.0)) - smoothstep(27.0, 34.0, mod(T, 34.0)), r = hoch(h.z, 0.4); float y = h.x * 2.0 - 1.0, w = h.y * TAU + t * 0.1;
    vec3 d = vec3(sqrt(1.0 - y * y) * vec2(cos(w), sin(w)), y).xzy; float gr = R * mix(0.66, 0.085, f);
    g = d * r * gr + vec3(0.0, mix(0.15, -Y * 0.50, f), 0.0); g.y = max(g.y, -Y * 0.60);
    if (h.w > 0.62) { float q = hoch(j.x, 0.6) * R * 1.6, a = j.y * TAU; g = mix(g, vec3(cos(a) * q, -Y * 0.60 + 0.03 * sin(q * 5.0 - t), sin(a) * q * 0.8), smoothstep(0.1, 0.9, f)); l = 0.30 + 0.5 * exp(-q * 1.3); }
    else l = 0.35 + 0.6 * f; e = h.w > 0.62 ? 0.0 : 0.07 * f * (1.0 + d.y); k = 1.2;
  } else if (m == 22) { // Dankbarkeit: ruhige Bodenberührung, was fällt, wird angenommen
    float bod = -Y * 0.46; float b = floor(j.y * 14.0); vec4 q = zufall(uint(b), 63u); vec2 c = vec2((q.x * 2.0 - 1.0) * X * 0.8, (q.y - 0.5) * 7.0); float f = fract(t / 11.0 + q.z);
    if (h.x < 0.12) { float fa = min(f / 0.42, 1.0), r = 0.05 + 0.16 * hoch(j.x, 3.0), st = floor(j.z * 6.0) / 6.0 * TAU + t * 0.3 + b; float nach = hoch(j.w, 5.0) * 1.7 * (1.0 - fa); g = vec3(c.x + cos(st) * r * j.w * 1.6 + ga * 0.03, mix(Y * 1.25, bod + 0.04, hoch(fa, 0.85)) + sin(st) * r * j.w * 1.6 * (1.0 - fa) + gb * 0.02 + nach, c.y + (h.y - 0.5) * r); l = (f < 0.42 ? 0.8 : 0.8 * exp(-(f - 0.42) * 7.0)) * (nach > 0.1 ? 0.35 : 1.0); e = 0.05 * l; hart = f < 0.01; k = 3.0; s = 0.8; }
    else { float a = h.y * TAU, r = sqrt(h.z) * 13.0; g = vec3(cos(a) * r, bod, sin(a) * r * 0.62 - 2.0); float li = 0.0;
      for (int i = 0; i < 14; i++) { vec4 o = zufall(uint(i), 63u); float fi = fract(t / 11.0 + o.z) - 0.42; if (fi > 0.0) { float di = length(g.xz - vec2((o.x * 2.0 - 1.0) * X * 0.8, (o.y - 0.5) * 7.0)), ring = glocke(di - fi * 7.5, 0.34) * exp(-fi * 4.6); li += ring; g.y += 0.16 * ring; } }
      l = 0.24 + 0.95 * li; e = 0.30 * li; k = 5.0; s = 1.2; }
  } else if (m == 23) { // Vertrauen: gemeinsames Tragen. Eines sinkt, viele sinken darunter mit
    float at = sin(t * 0.55); if (h.x < 0.17) { vec3 d = normalize(vec3(ga, gb, h.y - 0.5) + 1e-3); g = vec3(0.0, 0.10 * R + 0.10 * at, 0.0) + d * hoch(j.w, 0.45) * R * 0.17; l = 0.95; e = 0.12; k = 1.6; }
    else { float w = floor(h.y * 64.0) / 64.0 * TAU, u = hoch(h.z, 0.7), sch = 0.5 + 0.5 * sin(w * 4.0); float r = R * (0.03 + 0.62 * sin(u * 1.55)); 
      g = vec3(cos(w + u * 0.5) * r, -R * 0.42 + R * (0.52 + 0.16 * sch) * u * u + 0.10 * at + 0.05 * sin(u * 6.0 - t * 0.9 + w), sin(w + u * 0.5) * r) + vec3(ga, gb, h.w - 0.5) * 0.035; l = 0.22 + 0.62 * (1.0 - u) + 0.2 * j.y; k = 1.6; }
    g.yz = dreh(g.yz, 0.16);
  } else { // Trost: halten. Das Wasser schließt sich um die Stelle, die du berührst, und bleibt
    float b = floor(h.x * 46.0); vec4 q = zufall(uint(b), 47u); float eng = 1.0 - 0.22 * smoothstep(1.0, 9.0, T) + 0.025 * sin(t * TAU / 8.0), a = (h.y - 0.5) * 4.4 - 1.5708;
    vec3 u = vec3(cos(a), sin(a), 0.0) * R * (0.42 + 0.16 * q.z) * eng; u.xz = dreh(u.xz, q.x * 3.1416 + t * 0.018); u.yz = dreh(u.yz, (q.y - 0.5) * 0.7);
    float ende = abs(h.y - 0.5) * 2.0; g = u + vec3(ga, gb, h.w - 0.5) * (0.055 - 0.035 * ende); g.xy += mix(vec2(0.0), hand, da * 0.9);
    if (h.w > 0.90) { vec3 d = normalize(vec3(ga, gb, j.x - 0.5) + 1e-3); g = d * hoch(j.w, 0.5) * R * 0.10; g.xy += mix(vec2(0.0), hand, da * 0.9); e = 0.45; l = 1.0; }
    else { l = 0.30 + 0.55 * (1.0 - ende) + 0.2 * sin(a * 3.0 - t * 0.5); e = 0.08; } k = 1.0;
  }
  g.z = min(g.z - 10.0, -1.2);
  g.xy += uMitte;
  return Zustand(g, k, clamp(l, 0.0, 1.0), s, e, hart);
}

/** Ein Tropfen des Strangs: folgt seinem Platz ohne Nachschwingen, gibt der Hand nach und kommt zurück. oV.xyz trägt die Strichrichtung. */
void strangTropfen(uint id, vec4 h, vec4 j, vec3 p, vec4 V, vec4 C, float gr0, vec3 schub, float lebhaft) {
  vec3 stamm = vec3(uStrangAt.x, uStrangWeg, uStrangAt.y), ziel, n, zug = vec3(0.0); float gr, eigen = 0.0, q = 0.01, rille = 1.0, da = 1.0, t; vec4 farbe;
  float bio = smoothstep(700.0, 1300.0, uTiefe);
  // Leuchten wandert als Welle hinab: Plankton, das an der Wurzel entlang geweckt wird
  float front = 7.5 - fract(uTime / 12.0) * 26.0;
  if (h.z < 0.075) { // das Blatt eines Gefühls, das auf seiner Tiefe an der Wurzel hängen blieb
    uint gruppe = id % 3u; int k = -1; int z = 0;
    for (int i = 0; i < 24; i++) if (abs(uBlaetter[i] - uStrangWeg) < 9.0) { if (uint(z) % 3u == gruppe) k = i; z++; }
    if (uBlatt >= 0 && uBlattDa > 0.02 && gruppe != 1u) k = uBlatt;
    if (k < 0) { ziel = stamm; da = 0.0; gr = 0.01; t = 0.0; farbe = vec4(0.0); }
    else {
      bool wahl = k == uBlatt; vec4 f = zufall(uint(k), 311u); t = uBlaetter[k]; float an = wahl ? uBlattDa : 0.0;
      float seite = wahl || k % 2 == 0 ? -1.0 : 1.0, L = (0.34 + 0.10 * f.x) * mass() * (1.0 + 0.9 * an);
      vec3 fuss = wurzel(0, t); float r = halbmesser(0, t) * 1.1;
      vec2 aus = normalize(vec2(seite * 0.85, 0.75)); vec3 basis = fuss + vec3(aus.x, 0.0, aus.y) * (r + 0.10 * mass()) + vec3(0.0, 0.05, 0.0);
      float wieg = 0.10 * sin(uTime * 0.6 + f.y * 6.0), a = -0.75 * seite - 1.5708 * (seite > 0.0 ? 0.0 : 2.0) + wieg; // hängt schräg nach unten außen
      vec2 lang = vec2(cos(a), sin(a) - 0.25); lang = normalize(vec2(seite * abs(lang.x), -abs(lang.y))); vec2 quer = vec2(-lang.y, lang.x);
      float u = j.x, breit = 0.235 * pow(sin(3.1416 * pow(clamp(u, 0.001, 0.999), 0.80)), 0.85), v = j.y * 2.0 - 1.0; bool stiel = j.z < 0.09;
      if (stiel) { vec3 von = fuss + vec3(aus.x, 0.0, aus.y) * r * 0.8; ziel = mix(von, basis, u); zug = normalize(basis - von) * 0.03; v = 0.0; }
      else { ziel = basis + vec3(lang * u + quer * v * breit, 0.10 * sin(u * 3.0) + 0.18 * v * v * breit) * L; zug = vec3(lang + quer * v * 0.55 * (1.0 - u), 0.0) * 0.045 * L / 0.4; }
      ziel += stamm; float ader = max(1.0 - smoothstep(0.0, 0.10, abs(v)), 0.55 * pow(0.5 + 0.5 * sin((u + abs(v) * 0.22) * 46.0), 6.0));
      farbe = vec4(mix(vec3(0.50, 0.68, 0.66), vec3(0.96, 0.99, 0.95), clamp(0.25 + 0.75 * ader + 0.35 * an, 0.0, 1.0)), 0.95); gr = (0.011 + 0.004 * j.w) * mass() * (1.0 + 0.6 * an);
      eigen = an * (0.34 + 0.10 * sin(uTime * 0.9)) * (0.6 + 0.6 * ader) * mix(0.5, 1.0, bio);
    }
  } else {
    // oben reicht der Strang bis zum Stamm, tiefer genügt das Fenster um die Augenhöhe
    if (uGefuehl == 0 && uStrangWeg < mix(22.0, 42.0, h.w)) t = h.x * (uStrangWeg + 7.0); else { float F = 12.6; t = uStrangWeg + mod(h.x * F - uStrangWeg, F) - F * 0.5; }
    ziel = faser(id, h, j, t, 0.0, n, q, rille, da) + stamm;
    vec3 n2; float a, b, c; zug = faser(id, h, j, t, 0.06, n2, a, b, c) + stamm - ziel; zug *= (0.050 + 0.075 * j.y * j.y + min(q, 0.2) * 0.30) * mass() / max(length(zug), 1e-3);
    float l = clamp(0.10 + 1.0 * pow(max(0.0, dot(n, normalize(vec3(0.50, 0.0, 0.62)))), 1.3) * (0.35 + 0.65 * rille) + 0.14 * max(0.0, -n.x) + (fract(j.z * 7.3) - 0.5) * 0.13, 0.0, 1.0);
    if (uBlatt >= 0) l = mix(l, 0.30 + 0.70 * l, uBlattDa);
    farbe = vec4(mix(vec3(0.050, 0.155, 0.185), vec3(0.80, 0.90, 0.86), l), 0.94); gr = 0.0095 * mix(1.0, 1.05, mass()) + 0.085 * min(q, 0.13);
    farbe.a *= smoothstep(uEnden[0], uEnden[0] - 0.4, t) * mix(1.0, smoothstep(1.0, 11.0, t), smoothstep(17.0, 24.0, uStrangWeg));
  }
  float hoehe = ziel.y; ziel.y += 0.0;
  if (da < 0.5) farbe.a = 0.0;
  if (bio > 0.0 && da > 0.5) {
    float s = hoehe - front, welle = smoothstep(-0.5, 0.0, s) * exp(-max(s, 0.0) / 2.1) * step(fract(j.z * 13.7), 0.5) * (0.35 + 0.65 * fract(h.z * 91.0));
    float lampe = smoothstep(3900.0, 4300.0, uTiefe); eigen = max(eigen, bio * (welle * mix(0.62, 0.10, lampe) + 0.05 * (1.0 - lampe) * step(fract(j.y * 31.0), 0.12)));
    if (uBlatt >= 0) eigen = max(eigen, uBlattDa * bio * 0.5 * exp(-abs(t - uBlaetter[uBlatt]) / 0.8) * step(fract(j.z * 13.7), 0.6));
  }
  bool weg = uSprung > 0.5 || abs(ziel.y - p.y) > 2.5 || distance(ziel.xz, p.xz) > 6.0 || kaputt(vec4(p, 0.0));
  p = weg ? ziel : mix(p, ziel, 1.0 - exp(-uDt * 5.5)) + schub * uDt * 0.55;
  if (uStoss.z >= 0.0 && uStoss.z < 2.5) { vec2 d = p.xy / max(-p.z, 1.0) * 10.0 - uStoss.xy; float l = length(d), ring = glocke(l - uStoss.z * 5.0, 0.8) * exp(-uStoss.z * 1.7); p.xy += d / max(l, 0.3) * ring * uDt * 3.0; lebhaft += ring; }
  float a = uSprung > 0.5 ? 1.0 : 1.0 - exp(-uDt * 3.0);
  if (weg && uSprung < 0.5) C = vec4(farbe.rgb, 0.0); C = mix(C, farbe, a); if (kaputt(C)) C = vec4(0.0);
  float reiz = uBio * 1.7 * smoothstep(0.08, 0.5, lebhaft) * step(fract(h.z * 57.0), 0.75) * (0.35 + 0.65 * j.z) * da;
  float w = max(eigen + (V.w - eigen) * exp(-uDt * (V.w > eigen ? 0.9 : 2.2)), reiz); if (weg || kaputt(w)) w = uSprung > 0.5 ? eigen : 0.0;
  oP = vec4(p, uSprung > 0.5 ? gr : mix(gr0, gr, a)); oV = vec4(zug, w); oC = C;
}

void main() {
  ivec2 at = ivec2(gl_FragCoord.xy);
  uint id = uint(at.y * ${BREITE} + at.x);
  vec4 P = texelFetch(uP, at, 0), V = texelFetch(uV, at, 0), C = texelFetch(uC, at, 0);
  vec4 h = zufall(id, 1u), j = zufall(id, 2u);
  vec3 p = P.xyz, v = V.xyz;
  float dt = uDt;
  bool strang = id >= uAb;
  p.y += strang ? uStrangFahrt : uFahrt;

  vec3 blick = uRot * p;
  float z = max(-blick.z, 0.3);
  vec2 schirm = blick.xy / (z * uTan * vec2(uAspect, 1.0));
  vec2 fl = texture(uFluid, schirm * 0.5 + 0.5).xy;
  vec3 schub = transpose(uRot) * vec3(fl * 2.0 * uTan * z, 0.0) * exp(-z * 0.045);
  float lebhaft = length(fl);

  if (strang) { strangTropfen(id, h, j, p, V, C, P.w, schub, lebhaft); return; }

  // freies Wasser
  float groesse = 0.008 + 0.016 * h.y * h.y * h.y + (h.x > 0.99 ? 0.012 : 0.0);
  vec4 farbe = vec4(0.86, 0.93, 0.92, 0.35 + 0.45 * j.y);
  float eigen = 0.0, hart = uSprung;
  vec3 ziel = p; float feder = 0.0;
  bool frei = true, weg = false;

  if (uGefuehl > 0 && j.w > 0.13) {
    float Y = 10.0 * uTan, X = min(Y * uAspect, Y * 1.45);
    Zustand s = gefuehl(uGefuehl, h, zufall(id, 3u), p, X, Y);
    ziel = s.g; feder = s.k; { float q = fract(h.w * 13.7); groesse = (0.014 + 0.013 * q * q) * s.s; } farbe.a = s.l; eigen = s.e; frei = false; weg = s.hart;
  } else if (uGefuehl == 0) {
    ivec3 fa = ivec3(at, uForm);
    vec4 q = uForm < 0 ? vec4(0.0) : texelFetch(uFPos, fa, 0);
    if (q.w > 0.0 && h.w < uDa) {
      vec4 fc = texelFetch(uFCol, fa, 0), fd = texelFetch(uFDir, fa, 0);
      eigen = fd.w; float gr = q.w;
      ziel = uAt + uM * form(q.xyz, h, id, vec4(fd.xyz * 0.5, fd.w), fc, gr); weg = gNeu;
      if (uArt == ${ART.baum}) eigen = 0.0;
      groesse = gr * length(uM[0]); farbe = fc; frei = false; feder = uArt == ${ART.schwarm} ? 5.0 : uArt == ${ART.baum} ? 9.0 : 3.6;
      if (uArt != ${ART.baum}) ziel += drift(ziel * 1.6, uTime * 2.2) * 0.075 * uUnruhe * (0.4 + h.x); // aufgewühltes Wasser verwischt die Form
      if (uArt == ${ART.raucher} && q.y > 10.0) { feder = 7.0; weg = fract((float(id % 220u) + zufall(id % 220u, 71u).x) / 220.0 + uTime * 0.036) < 0.012; }
      if (uArt == ${ART.schwarm}) { vec2 d = ziel.xy - uHandW.xy; ziel.xy += normalize(d + 1e-3) * 1.6 * glocke(length(d), 1.5) * uHandW.z; }
    } else if (j.x < uFlaeche) {
      // Wasserfläche: Abstand logarithmisch, damit nah und fern gleich dicht sind
      float r = 0.45 * hoch(260.0, h.x), a = (h.y - 0.5) * 2.0 * atan(uTan * uAspect) * 1.25;
      vec2 w = vec2(sin(a), -cos(a)) * r; vec2 g; float att = r * 0.02;
      float hoehe = welle(w, uTime, att, g);
      ziel = vec3(w.x, hoehe - uCamY, w.y);
      float steil = length(g);
      float auf = max(0.0, dot(normalize(vec3(-g.x, 1.0, -g.y)), normalize(vec3(0.55, 0.62, -0.56))));
      float kamm = smoothstep(0.06, 0.26, hoehe + steil * 0.25);
      farbe = vec4(mix(vec3(0.05, 0.27, 0.33), vec3(0.94, 0.98, 0.97), clamp(kamm * 0.8 + hoch(auf, 18.0) * 1.2 + (j.y - 0.5) * 0.4, 0.0, 1.0)), 0.30 + 0.45 * kamm);
      groesse = (0.0042 + 0.004 * j.z) * r * 0.62; if (r < 4.0) groesse *= 0.8;
      if (j.z > 0.965) { // Gischt: löst sich vom Kamm und fällt zurück
        float s = fract(uTime * 0.7 + h.z * 9.0); ziel.y += kamm * (s * 1.1 - s * s * 1.15) * 0.8; ziel.x += s * 0.3; farbe = vec4(1.0, 1.0, 1.0, kamm * 0.9); groesse *= 0.55;
      }
      frei = false; feder = 14.0;
    }
  }

  if (frei) {
    float sink = -0.035 - 0.05 * h.y;
    float kraft = mix(0.16, 0.05, smoothstep(0.0, 900.0, uTiefe)) * (0.35 + 0.9 * uUnruhe);
    vec3 u = drift(p + vec3(0.0, -uWeg, 0.0), uTime) * kraft + vec3(0.0, sink, 0.0);
    u += schub * 0.9; // die Hand gibt dem Wasser Schwung, der nachläuft
    if (uGefuehl == 6 || uGefuehl == 13) u *= 0.12;
    if (uGefuehl == 23) u.y += 0.85;
    if (uGefuehl == 14 || uGefuehl == 8) u.y -= 0.35;
    v = mix(v, u, 1.0 - exp(-dt * 1.6));
    // Blätter: wenige, größer, taumelnd; zwischen 40 und 1.100 m lassen die letzten los
    float blatt = smoothstep(40.0, 1100.0, uTiefe);
    if (id % 48u == 7u && uTiefe > 0.5 && h.w > blatt && uGefuehl == 0) {
      groesse = 0.030; farbe = vec4(mix(vec3(0.20, 0.42, 0.42), vec3(0.86, 0.93, 0.88), j.z), 0.9);
      v += vec3(sin(uTime * 0.9 + h.x * 30.0), -0.55, cos(uTime * 0.7 + h.y * 30.0)) * dt * 0.55;
      vec2 zu = p.xz - uStrangAt.xy; float ab = length(zu) + 1e-3; // sie sinken an den Wurzeln entlang
      v.xz += (vec2(-zu.y, zu.x) * 0.30 - zu * clamp(ab - 1.1 * mass(), -0.6, 1.2) * 0.45) / ab * dt * step(-zu.y - uStrangAt.y, 40.0);
    }
    p += v * dt;
    if (uGefuehl == 0 && (uCamY > -1.0 || p.y + uCamY > -0.1)) farbe.a *= 0.0; // in der Luft gibt es keine freien Tropfen
    if (uGefuehl == 13) farbe.a *= 0.06;
    if (uMisch > 0.5) { vec4 n = zufall(id, 9u + uint(uTime * 60.0)); float zn = 1.0 + 29.0 * n.z; p = transpose(uRot) * vec3((n.xy * 2.0 - 1.0) * vec2(uTan * uAspect, uTan) * zn * 1.2, -zn); v = vec3(0.0); V.w = 0.0; }
    // Rand des Blickfelds: wer hinausläuft, kommt gegenüber wieder herein
    vec3 b = uRot * p; float zz = -b.z;
    float nah = 1.0, fern = 30.0;
    if (zz < nah) zz += fern - nah; else if (zz > fern) zz -= fern - nah;
    vec2 r = vec2(uTan * uAspect, uTan) * zz * 1.22;
    vec3 n = vec3(mod(b.xy + r, 2.0 * r) - r, -zz);
    // oben oder unten hinaus: an neuer Stelle wieder herein. So löst sich eine Wolke auf, statt als Vorhang mitzulaufen
    if (abs(b.y) > r.y && uGefuehl == 0) { vec4 q = zufall(id, 400u + uint(uTime * 60.0)); zz = nah + (fern - nah) * q.z; r = vec2(uTan * uAspect, uTan) * zz * 1.22; n = vec3((q.x * 2.0 - 1.0) * r.x, -sign(b.y) * r.y * (0.9 + 0.1 * q.y), -zz); v = vec3(0.0); }
    if (distance(n, b) > 0.01) { p = transpose(uRot) * n; }
  } else {
    // gedämpfte Feder, geschlossen gelöst: bleibt bei jeder Bildrate stabil
    vec3 x = p - ziel, w = (v + feder * x) * dt; float e = exp(-feder * dt);
    vec3 np = ziel + (x + w) * e; v = (v - feder * w) * e; p = np;
    if (uGefuehl == 18 && uSeit > 1.6 && !weg) { v = (ziel - P.xyz) / max(dt, 1e-3); p = ziel; }
    if (weg || hart > 0.5 || kaputt(vec4(p, 0.0)) || kaputt(vec4(v, 0.0))) { p = ziel; v = vec3(0.0); }
  }
  float halt = uGefuehl == 24 ? 0.35 : uGefuehl == 6 ? 1.6 : uArt == ${ART.baum} && !frei && uGefuehl == 0 ? 0.25 : 1.0;
  p += schub * dt * halt;
  if (uStoss.z >= 0.0 && uStoss.z < 2.5 && uGefuehl != 16) { // Antippen: ein Ring läuft hinaus
    vec2 d = (schirm - uStoss.xy / (10.0 * vec2(uTan * uAspect, uTan))) * vec2(uAspect, 1.0); float l = length(d);
    float ring = glocke(l - uStoss.z * 1.1, 0.16) * exp(-uStoss.z * 1.7);
    p += transpose(uRot) * vec3(d / max(l, 0.05) * ring * z * uTan * dt * 1.6, 0.0); lebhaft += ring * 1.4;
  }

  // Farbe, Größe und Licht folgen langsam, Bewegungsreiz lässt Plankton aufleuchten und langsam verlöschen
  float a = hart > 0.5 ? 1.0 : 1.0 - exp(-dt * (uArt == ${ART.schwarm} && uGefuehl == 0 ? 6.0 : 2.2));
  C = mix(C, farbe, a); if (weg) C.a *= 0.2;
  if (frei && uGefuehl == 0 && p.y + uCamY > -0.1) C.a *= exp(-dt * 10.0); // gelöst, aber noch in der Luft
  if (kaputt(C)) C = kaputt(farbe) ? vec4(0.0) : farbe;
  P.w = mix(P.w, groesse, a);
  // Biolumineszenz auf Berührung haben die Einzeller im freien Wasser, nicht die Tiere der Reise
  float reiz = frei || uGefuehl > 0 ? uBio * 1.5 * smoothstep(0.14, 0.75, lebhaft) * step(h.z, 0.8) * (0.35 + 0.65 * j.z) * step(0.5, abs(float(id % 48u) - 7.0)) : 0.0;
  V.w = max(eigen + (V.w - eigen) * exp(-dt * (V.w > eigen ? (frei ? 0.75 : 1.5) : 1.8)), reiz);
  if (hart > 0.5 || kaputt(V.w)) V.w = eigen;
  oP = vec4(p, P.w); oV = vec4(clamp(v, -30.0, 30.0), V.w); oC = C;
}`;

/** Erste Lage: Tropfen im Blickfeld verteilt */
export const ANFANG_FS = `${KOPF}
layout(location = 0) out vec4 oP; layout(location = 1) out vec4 oV; layout(location = 2) out vec4 oC;
void main() {
  ivec2 at = ivec2(gl_FragCoord.xy); uint id = uint(at.y * ${BREITE} + at.x);
  vec4 h = zufall(id, 9u); float z = 1.0 + 29.0 * h.z;
  oP = vec4((h.x * 2.0 - 1.0) * uTan * uAspect * z * 1.2, (h.y * 2.0 - 1.0) * uTan * z * 1.2, -z, 0.01); oV = vec4(0.0); oC = vec4(0.8, 0.9, 0.9, 0.0);
}`;

/* ── Himmel, Wasserfläche, Wassersäule ─────────────────────── */
const LINSE = `
uniform float uLinse; // halbe Höhe des Ausschnitts, in dem die Wasserlinie über die Linse läuft
float linse(vec2 n) { return uCamY + n.y * uLinse + (sin(n.x * 2.3 * uAspect + uTime * 0.9) * 0.10 + sin(n.x * 5.1 * uAspect - uTime * 1.3) * 0.035) * uLinse; }`;
export const GRUND_FS = `${KOPF}
${WELLEN}
${STRAHL}
${LINSE}
uniform vec2 uRes;
uniform vec3 uWasser;    // Farbe der Säule in dieser Tiefe
uniform float uTag;      // Tageslicht 0..1 in dieser Tiefe
uniform sampler2D uFluid;
out vec4 o;
const vec3 SONNE = vec3(0.485, 0.66, -0.573);
vec3 himmel(vec3 d, float scheibe) {
  float y = max(d.y, 0.0);
  vec3 c = mix(vec3(0.945, 0.965, 0.955), vec3(0.50, 0.70, 0.78), pow(y, 0.68));
  float s = max(dot(d, SONNE), 0.0);
  return c + vec3(0.10, 0.10, 0.095) * pow(s, 6.0) + vec3(scheibe) * pow(s, mix(90.0, 420.0, scheibe));
}
vec3 saeule(vec3 d) { return uWasser * mix(0.34, 1.50, smoothstep(-0.75, 0.95, d.y)); }
void main() {
  vec2 n = gl_FragCoord.xy / uRes * 2.0 - 1.0;
  vec3 r = transpose(uRot) * normalize(vec3(n * vec2(uAspect, 1.0) * uTan, -1.0));
  vec3 c;
  float l = linse(n);
  if (uCamY > -150.0 && uTag > 0.0) {
    vec2 fl = texture(uFluid, n * 0.5 + 0.5).xy;
    if (l > 0.0) {
      float h = max(uCamY, 0.12);
      if (r.y < -0.0008) {
        float t = min(h / -r.y, 900.0); vec2 g; welle(r.xz * t, uTime, t * 0.034, g);
        // Die Hand rauht die Fläche auf: kurze Kräuselwellen, wo das Wasser in Bewegung ist
        vec2 q = r.xz * t; float wach = min(length(fl), 0.9) * exp(-t * 0.05);
        g += fl * 0.05 + wach * 0.34 * vec2(sin(q.x * 6.1 + q.y * 2.7 - uTime * 7.0) + 0.6 * sin(q.x * 11.0 - q.y * 7.0 + uTime * 9.0), sin(q.y * 7.3 - q.x * 3.1 + uTime * 6.0) + 0.6 * cos(q.y * 13.0 + q.x * 5.0 - uTime * 8.0));
        vec3 m = normalize(vec3(-g.x, 1.0, -g.y));
        float f = 0.02 + 0.98 * pow(1.0 - clamp(dot(-r, m), 0.0, 1.0), 5.0);
        vec3 sp = reflect(r, m); sp.y = abs(sp.y);
        vec3 tief = mix(vec3(0.025, 0.290, 0.355), vec3(0.19, 0.58, 0.61), clamp(dot(g, vec2(0.6, 0.4)) * 1.6 + 0.25, 0.0, 1.0));
        c = mix(tief, himmel(sp, 0.9), f * 0.92) + vec3(0.42, 0.44, 0.42) * pow(max(dot(sp, SONNE), 0.0), 42.0) * exp(-t * 0.02);
        c = mix(c, vec3(0.86, 0.905, 0.905), 1.0 - exp(-t * 0.0035));
      } else c = himmel(r, 0.9);
    } else {
      float h = max(-uCamY, 0.12);
      c = saeule(r);
      if (r.y > 0.02) {
        float t = h / r.y; vec2 g; welle(r.xz * t, uTime, t * 0.05 + h * 0.03, g);
        g = g * 1.25 + fl * 0.5;
        vec3 m = normalize(vec3(g.x, -1.0, g.y));
        vec3 q = refract(r, m, 1.333);
        // im Fenster (48,6 Grad) der Himmel, außerhalb spiegelt die Fläche das Wasser
        vec3 oben = dot(q, q) < 0.01 ? uWasser * mix(0.55, 1.1, smoothstep(0.0, 0.6, r.y)) : himmel(vec3(q.x, abs(q.y), q.z), 0.22) * smoothstep(0.0, 0.22, q.y);
        c = mix(c, max(oben, c * 0.8), exp(-t * vec3(0.105, 0.040, 0.034)) * smoothstep(29.0, 13.0, h));
      }
      // Lichtbündel als Streuung entlang des Blicks
      float s = 0.0; vec3 p = vec3(0.0, uCamY, 0.0);
      s += strahl(p + r * 4.0, uTime) * 0.4 + strahl(p + r * 8.0, uTime) * 0.34 + strahl(p + r * 14.0, uTime) * 0.26;
      c += uWasser * min(s, 0.75) * 0.50 * (1.0 - 0.85 * smoothstep(0.35, 0.8, c.g)) * smoothstep(-0.9, 0.5, r.y) * smoothstep(150.0, 40.0, -uCamY) * smoothstep(0.2, 3.0, -uCamY);
    }
    // Wasserlinie auf der Linse
    float k = l / uLinse / fwidth(l / uLinse); if (abs(uCamY) < uLinse * 1.3) c = mix(c, l > 0.0 ? vec3(0.03, 0.17, 0.21) : vec3(0.80, 0.92, 0.92), exp(-abs(k) * 0.16) * (l > 0.0 ? 0.42 : 0.6));
  } else c = saeule(r);
  float korn = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)) + uTime) * 43758.5453) - 0.5;
  o = vec4(c + korn / 160.0 * (0.35 + 0.65 * min(1.0, c.b * 6.0)), 1.0);
}`;

/* ── Tropfen ───────────────────────────────────────────────── */
export const TROPFEN_VS = `${KOPF}
${WELLEN}
${STRAHL}
${LINSE}
uniform sampler2D uP, uV, uC;
uniform sampler2DArray uFDir, uFPos;
uniform vec2 uRes;       // Pixel
uniform float uDpr;
uniform int uForm;
uniform float uDa;
uniform mat3 uM;
uniform uint uAb;        // ab hier gehören die Tropfen dem Strang
uniform int uVersatz;    // erster Tropfen dieses Aufrufs
uniform int uSpiegel;    // 1 = Spiegelbild auf dem Wasser, 2 = der Strang gespiegelt an der Unterseite der Fläche
uniform vec3 uSonne;     // Tageslicht je Farbe in dieser Tiefe
uniform float uTag;
uniform vec4 uLampe;     // Mitte xy im Bild (-1..1), Halbmesser, Stärke
uniform vec3 uKamera;    // scheinbare Fahrt der Tropfen, m/s
uniform float uTiefe;
uniform int uGefuehl;
uniform float uLeise;    // 1 = ein Vers ist zu lesen, der Zustand tritt zurück
uniform float uBelichtung; // s, wie lange ein Tropfen seinen Weg zeichnet
uniform float uSelbst;   // 1 = die Form trägt ihr Licht schon in der Farbe
uniform vec4 uRuhig[6];  // Textflächen, Pixel von oben links
uniform float uRest[6];     // was davor noch zu sehen bleibt, je Fläche; 0 = Vers, dort und 30 px darum herum nichts
uniform int uTexte;
out vec2 vO;
out vec4 vF;
out float vWeich;
bool unten(vec3 p) { vec3 b = uRot * p; if (b.z > -0.3) return true; return linse(b.xy / (-b.z * uTan * vec2(uAspect, 1.0))) < 0.0; }
void main() {
  int nr = gl_InstanceID + uVersatz; ivec2 at = ivec2(nr % ${BREITE}, nr / ${BREITE});
  uint id = uint(nr);
  vec4 P = texelFetch(uP, at, 0), C = texelFetch(uC, at, 0), V = texelFetch(uV, at, 0);
  vec3 p = P.xyz; float hoch = p.y + uCamY; // Höhe über der Wasserlinie
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vO = vec2(0.0); vF = vec4(0.0); vWeich = 1.0;
  if (C.a < 0.012 || (uSpiegel == 1 && hoch < 0.06) || (uSpiegel == 2 && hoch > -0.02)) return;
  float a = C.a, selbst = 0.0; bool gebrochen = false;
  bool strang = id >= uAb; vec3 lang = strang ? vec3(0.0) : V.xyz + (hoch > -0.8 ? vec3(0.0) : uKamera);
  if (uSpiegel == 1) {
    // Spiegelpunkt, von der Dünung am Auftreffpunkt verzogen
    float t = uCamY / (uCamY + hoch); vec2 xz = p.xz * t, g; welle(xz, uTime, length(xz) * 0.05, g);
    p.y = -hoch - uCamY; p.xy += vec2(g.x * 2.2, g.y * 6.0) * hoch * 0.55; lang.y = -lang.y;
    a *= 0.42 * smoothstep(0.0, 0.4, hoch) * mix(1.0, 0.55, smoothstep(0.0, 9.0, hoch));
  } else if (uSpiegel == 2) {
    // Außerhalb des Fensters (flacher als 41,4 Grad) spiegelt die Fläche: hier hängen die Wurzeln noch einmal, kopfüber
    float t = uCamY / (uCamY + hoch); vec2 xz = p.xz * t, g; welle(xz, uTime, length(xz) * 0.05, g);
    p.y = -hoch - uCamY; p.xy += vec2(g.x * 1.2, g.y * 1.6) * -hoch * 0.5; lang.y = -lang.y;
    a *= 0.75 * (1.0 - smoothstep(0.80, 0.92, p.y / max(length(p.xz), 0.1))) * smoothstep(-14.0, -6.0, hoch);
  } else if (uCamY < 0.16 && uCamY > -90.0 && hoch > 0.0 && unten(p)) {
    // Über Wasser, von unten gesehen: Ort nach dem Brechungsgesetz auf der Fläche suchen
    float d = length(p.xz), h1 = max(-uCamY, 0.08), lo = 0.0, hi = d;
    for (int i = 0; i < 14; i++) { float m = (lo + hi) * 0.5; float si = m / sqrt(m * m + h1 * h1) * 1.333, so = (d - m) / sqrt((d - m) * (d - m) + hoch * hoch); if (si < so) lo = m; else hi = m; }
    vec2 xz = p.xz / max(d, 1e-3) * lo, g; welle(xz, uTime, h1 * 0.05, g);
    float weite = d + hoch; vec3 q = vec3(xz.x, h1, xz.y); p = normalize(q) * weite; p += vec3(g.x, 0.0, g.y) * weite * 0.30;
    a *= smoothstep(0.05, 0.6, h1) * exp(-length(q) * 0.030) * (hoch < 0.3 ? smoothstep(30.0, 8.0, d) : 1.0);
    gebrochen = true;
  }
  if (!strang && uCamY < 0.0 && uSpiegel == 0 && abs(hoch) < 0.4 && P.w < 0.09 && uGefuehl == 0) a *= smoothstep(13.0, 5.0, length(P.xz));
  vec3 b = uRot * p; float z = -b.z; if (z < 0.35) return;
  vec2 n = b.xy / (z * uTan * vec2(uAspect, 1.0));
  if (abs(n.x) > 1.15 || abs(n.y) > 1.15) return;
  if (abs(uCamY) < 9.0) { // geteilter Blick: jede Hälfte zeigt nur ihre Welt
    float l = linse(n); if (uSpiegel == 1 && l < 0.0) return;
    if (l > 0.0 && (hoch < -0.25 || strang) && uSpiegel == 0) return;
    if (l > 0.0 && gebrochen) return;
  }
  float px = uRes.y / (2.0 * uTan * z); // Pixel je m
  float gr = P.w * px;
  // Strich: Verwischung aus der Bewegung plus die Faser der Form
  vec3 zug = lang * uBelichtung;
  uint blatt = strang ? 0u : id % 48u; if (strang) zug = V.xyz;
  if (!strang && uForm >= 0 && uGefuehl == 0) { vec4 q = texelFetch(uFPos, ivec3(at, uForm), 0); vec4 h = zufall(id, 1u); if (q.w > 0.0 && h.w < uDa) { vec3 f = uM * (texelFetch(uFDir, ivec3(at, uForm), 0).xyz * 0.5); if (q.y < 10.0) zug += f * exp(-dot(V.xyz, V.xyz) * 0.05); blatt = 0u; selbst = uSelbst; } }
  if (blatt == 7u && uTiefe > 0.5 && uGefuehl == 0 && P.w > 0.02) { vec4 h = zufall(id, 1u); float w = uTime * (0.5 + h.x) + h.y * 30.0; zug += vec3(cos(w), sin(w * 0.8), 0.0) * 0.075; }
  if (uGefuehl == 6) zug += vec3(0.0, 0.055, 0.0);
  if (uSpiegel > 0) zug.y = -zug.y;
  vec2 s = (uRot * zug).xy * px;
  if (hoch > -0.6 && hoch < 0.7 && uCamY > -6.0 && uGefuehl == 0 && !strang && zug == lang * uBelichtung) s = vec2(gr * 1.9, 0.0); // Tropfen der Fläche liegen flach
  float len = min(length(s), 46.0 * uDpr); vec2 r = len > 0.01 ? s / max(length(s), 1e-4) : vec2(1.0, 0.0);
  // Schärfe: ganz nahe Tropfen werden weich und groß
  float unscharf = smoothstep(3.4, 0.9, z) * 4.0 * uDpr;
  if (uGefuehl == 0 && uCamY > -1.0) unscharf = 0.0;
  float dick = max(gr, 1.05 * uDpr) + unscharf;
  a *= uGefuehl == 0 && !strang ? smoothstep(1.2, 4.2, z) : smoothstep(0.7, 2.6, z);
  a *= min(1.0, gr / (1.05 * uDpr)) * (gr / (gr + unscharf * 0.85));
  a *= mix(1.0, 0.62, smoothstep(2.0, 24.0, len / dick)); vWeich = P.w > 0.07 ? 1.0 : clamp(0.35 + unscharf * 0.1, 0.35, 1.0);
  // Licht
  vec3 licht; float veil = exp(-z * mix(0.020, 0.036, smoothstep(0.0, 60.0, uTiefe)));
  if (hoch > 0.0 || (uCamY > 0.0 && !unten(p))) { licht = vec3(1.0); veil = uSpiegel == 1 ? 1.0 : exp(-z * 0.004); if (gebrochen) licht = vec3(0.72, 0.95, 1.0); }
  else {
    float st = strahl(vec3(p.x, hoch, p.z), uTime);
    licht = uSonne * (0.62 + 1.5 * st * smoothstep(170.0, 30.0, uTiefe));
    if (strang) licht *= 1.0 + 0.6 * smoothstep(14.0, 40.0, uTiefe) + 0.8 * smoothstep(60.0, 260.0, uTiefe); // der Faden bleibt auch im Dämmer zu sehen
    vec2 q = (n - uLampe.xy) * vec2(uAspect, 1.0); // Lampe: weiß, nach wenigen Metern verschluckt das Wasser zuerst Rot
    float kegel = uLampe.w * exp(-dot(q, q) / (uLampe.z * uLampe.z)) * 26.0 / (z * z * 0.16 + 10.0);
    licht = mix(licht + kegel * exp(-z * vec3(0.024, 0.011, 0.008)), vec3(1.0), selbst);
  }
  a *= veil;
  vec3 c = C.rgb * licht;
  float hell = max(licht.r, max(licht.g, licht.b));
  a *= min(1.0, hell * 1.35);
  c = min(c / max(min(1.0, hell * 1.35), 0.05), vec3(1.0));
  // Biolumineszenz: um 480 nm, nur additiv
  float e = V.w * exp(-z * 0.030) * mix(1.0, 0.25, uTag) * (gr + 0.4) / (gr + 0.4 + unscharf * 1.6);
  // Ruhe unter Texten
  float ruhe = 1.0; vec2 sp = vec2(n.x * 0.5 + 0.5, 0.5 - n.y * 0.5) * uRes / uDpr;
  for (int i = 0; i < uTexte; i++) { vec2 q = max(uRuhig[i].xy - sp, sp - uRuhig[i].zw); float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - (uRest[i] == 0.0 ? 40.0 : 0.0); float w = fract(sin(float(id)) * 4375.5); ruhe = min(ruhe, mix(uRest[i], 1.0, smoothstep(-10.0 + 90.0 * w * w, 16.0 + 130.0 * w * w, d))); }
  if (uCamY > 0.0 && hoch < 0.5) ruhe = 1.0;
  if (uGefuehl > 0 && !strang && zufall(id, 2u).w > 0.13) ruhe *= 1.0 - uLeise;
  a *= ruhe; e *= ruhe;
  if (a < 0.008 && e < 0.01) return;
  vec2 ecke = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  vec2 o = r * ecke.x * (len * 0.5 + dick * 0.5) + vec2(-r.y, r.x) * ecke.y * dick * 0.5;
  vO = ecke; vF = vec4(c * a + vec3(0.30, 0.66, 0.90) * e * (0.45 + 0.55 * min(e, 1.0)) + vec3(0.5, 0.26, 0.12) * max(e - 0.8, 0.0), a);
  gl_Position = vec4(n + o * 2.0 / uRes, 0.0, 1.0);
}`;
export const TROPFEN_FS = `#version 300 es
precision highp float;
in vec2 vO; in vec4 vF; in float vWeich;
out vec4 o;
void main() { float d = dot(vO, vO); float k = smoothstep(1.0, 1.0 - vWeich, d); if (k < 0.01) discard; o = vF * k; }`;
