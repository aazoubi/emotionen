/* Worte aus Tropfen. Der echte Text im HTML bleibt immer da: Er wird gelesen, markiert, gefunden und vorgelesen.
   schreiben  Tropfen sammeln sich in Schreibrichtung zur Schrift, dahinter blendet der echte Schriftzug ein (unter 1,2 s)
   stehen     nur noch der echte Schriftzug, scharf und ruhig. Bewegt sich die Hand darüber, gibt er dort nach
   lösen      der Schriftzug zerfällt an Ort und Stelle in Tropfen, und die gehen in der Art des Gefühls
   Ein Koranvers wird nie so behandelt, auch nicht seine Übersetzung oder Stelle. */
import { GEFUEHLE } from "./shader.js";

const KOPF = `#version 300 es
precision highp float;
#define TAU 6.2831853
layout(location = 0) in vec4 aOrt;    // x, y (px im Kasten des Worts), Stelle in Schreibrichtung 0..1, Zufall
layout(location = 1) in vec4 aGruppe; // Mitte des Buchstabens (arabisch: des verbundenen Stücks), Zufall, Zufall
uniform vec2 uFenster;   // px
uniform vec2 uKasten;    // Lage des Kastens im Fenster, px
uniform vec2 uMitte, uWeite; // Mitte des Worts im Kasten, halbe Breite und Höhe
uniform float uT;        // s seit Beginn
uniform int uArt;        // 0 schreiben, 1 lösen, 2 die Hand ist da
uniform int uGesetz;     // 0 = Blätter, 1..24 = Gefühl
uniform float uKorn;     // Durchmesser eines Tropfens, px
uniform float uRicht;    // Schreibrichtung: 1 nach rechts, -1 nach links
uniform vec4 uZeiger;    // Hand im Fenster px, Loch 0..1, Halbmesser px
uniform vec4 uQuelle;    // woher sie kommen: Mitte px, Streuung px
uniform vec3 uFarbe, uWasserfarbe;
uniform int uLetzter;
uniform float uEile;     // 1 = an derselben Stelle schreibt sich schon das nächste Wort
uniform vec4 uKlein[6];  // kleine Texte, vor denen die Tropfen zurücktreten: links, oben, rechts, unten in px
uniform int uKleine;
uniform sampler2D uFluid;
out vec2 vO; out vec4 vF;`;

const WORT_VS = `${KOPF}
float ss(float a, float b, float x) { return smoothstep(a, b, x); }
vec2 dreh(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(p.x * c - p.y * s, p.x * s + p.y * c); }
float wurf(float n) { return fract(sin(n * 127.1) * 43758.5453); }
/* Wie ein Wort geht. q = Ort um die Wortmitte, g = Mitte seines Buchstabens, u = Stelle in der Zeile, T = Zeit.
   E = ein Zehntel der Fensterhöhe. a = Deckkraft, k = Größe */
vec2 gehen(int m, vec2 q, vec2 g, float u, vec4 h, float T, out float a, out float k) {
  float E = uFenster.y * 0.1, R = uRicht; a = 1.0 - ss(0.8, 1.7, T); k = 1.0; vec2 hand = uZeiger.xy - uKasten - uMitte;
  vec2 fern = normalize(q + (h.xy - 0.5) * 20.0 + 1e-3);
  if (m == 1) { // Leichtigkeit: steigt in weichen Bändern
    float t = T * T * 0.9 + T * 0.25; return q + vec2(sin(T * 2.4 + u * 7.0) * 0.45 * T, -(0.6 + 0.9 * h.y) * t * 1.5) * E;
  } if (m == 2) { // Neugier: neigt sich der Hand zu, stutzt, geht dann doch
    vec2 z = length(hand) < 9.0 * E ? hand : vec2(R * 5.0, 1.0) * E; vec2 r = normalize(z - g + 1.0); float nah = ss(0.0, 0.28, T) * 0.8 - ss(0.55, 0.75, T) * 0.35;
    return q + r * nah * E + (r * 5.0 * E + (h.xy - 0.5) * 2.5 * E) * pow(max(T - 0.7, 0.0), 2.0) * 2.2;
  } if (m == 3) { // Freude: jeder Buchstabe geht auf wie eine Blüte
    vec2 d = normalize(q - g + (h.xy - 0.5) * 6.0 + 1e-3); float e = 1.0 - exp(-T * 3.6), blatt = 0.55 + 0.45 * pow(abs(cos(atan(d.y, d.x) * 2.5)), 0.6); k = 1.0 + 0.5 * e;
    return q + d * e * blatt * (0.5 + 1.5 * h.x) * E + vec2(0.0, 0.35 * T * T * E);
  } if (m == 4) { // Heiterkeit: die Buchstaben drehen Kreise
    vec2 r = dreh(q - g, T * 4.6 * (0.8 + 0.4 * h.y)) * (1.0 + 1.5 * T); return g + r + vec2(sin(T * 4.2 + g.x * 0.01), 1.0 - cos(T * 4.2 + g.x * 0.01)) * 0.55 * E * T;
  } if (m == 5) { // Begeisterung: hinauf und hinaus
    float t = T * 0.35 + T * T * 2.4; return q + vec2(q.x / max(uWeite.x, 1.0) * t * 1.2 + (h.x - 0.5) * t * 0.5, -t * (0.7 + 0.8 * h.y)) * E;
  } if (m == 6) { // Stille: bleibt, wo sie ist, und ist dann nicht mehr da
    a = 1.0 - ss(0.0, 0.8, T - h.x * 0.6); return q + vec2(0.0, 0.05 * T * E) * h.y;
  } if (m == 7) { // Scham: rollt sich ein, zum Anfang der Zeile hin
    float e = ss(0.0, 1.05, T), w = (1.0 - e) * 0.0 + u * 7.0 + T * 3.0; vec2 kern = vec2(-R * uWeite.x * 0.85, uWeite.y * 0.2); a = 1.0 - ss(0.9, 1.45, T); k = 1.0 - 0.35 * e;
    return mix(q, kern + vec2(cos(w), sin(w)) * (0.10 + 0.42 * u) * E * (1.15 - 0.6 * e), ss(0.0, 1.0, T * 1.5 - (1.0 - u) * 0.45 ));
  } if (m == 8) { // Melancholie: sinkt in Fäden, alle im selben Maß
    float f = floor(q.x / 7.0); return q + vec2((f * 7.0 + 3.5 - q.x) * ss(0.0, 0.6, T) + sin(T * 1.2 + f) * 2.0, (T * 1.1 + T * T * 0.7 + h.x * h.x * T * 2.2) * E);
  } if (m == 9) { // Sehnsucht: wird weit fortgezogen, der Anfang zuerst
    float e = 1.0 - exp(-2.3 * max(T - u * 0.35, 0.0)); vec2 z = vec2(R * 7.5, -3.6) * E; k = 1.0 - 0.72 * e; a = 1.0 - ss(1.0, 1.8, T); return mix(q, z + q * 0.05, e * e * (3.0 - 2.0 * e));
  } if (m == 10) { // Liebe: zwei Ströme finden dieselbe Richtung
    float s = h.x < 0.5 ? 0.0 : 3.1416, w = q.x / E * 1.1 - T * 3.4 * R; float e = ss(0.0, 0.55, T); return vec2(q.x + R * (T * 0.5 + T * T * 2.4) * E, mix(q.y, sin(w + s) * 0.62 * E * (1.0 - 0.5 * ss(0.4, 1.6, T)) + (h.y - 0.5) * 0.28 * E, e));
  } if (m == 11) { // Mitgefühl: ein großer und ein kleiner Teil gehen im selben Schritt
    float klein = step(0.72, u); a = 1.0 - ss(0.9, 1.9, T); return q + vec2(R * (T * 0.55 + T * T * 0.75), 0.10 * sin(T * 3.4 - klein * 0.5) + klein * 0.14 * ss(0.0, 0.6, T)) * E;
  } if (m == 12) { // Verbundenheit: das ganze Wort schwimmt als ein Schwarm davon
    float w = T * 3.6 - q.x * R / E * 0.42; return q * (1.0 - 0.18 * ss(0.2, 1.2, T)) + vec2(R * (T * 0.2 + T * T * 2.7), sin(w) * 0.55 * ss(0.0, 0.5, T)) * E;
  } if (m == 13) { // Einsamkeit: Tropfen für Tropfen geht aus, einer bleibt und entfernt sich
    if (gl_InstanceID == uLetzter) { a = 1.0 - ss(1.9, 2.6, T); k = 1.6 + 1.6 * ss(0.3, 1.0, T) - 1.6 * ss(1.2, 2.5, T); return q + vec2(R * 0.8, -0.35) * E * pow(max(T - 0.9, 0.0), 2.0); }
    float b = h.x * 0.95; a = 1.0 - ss(b, b + 0.14, T); return q;
  } if (m == 14) { // Trauer: ein Vorhang, der in der Mitte am schwersten ist
    float x = q.x / max(uWeite.x, 1.0), last = 0.75 + 1.6 * exp(-x * x * 2.6); a = 1.0 - ss(1.0, 1.9, T); return q + vec2(sin(q.x / E * 5.0 + 0.6) * 0.10 * T, T * T * last * (1.1 + 0.9 * h.x)) * E;
  } if (m == 15) { // Schmerz: zieht sich zusammen, lässt halb los, zieht noch einmal
    float z = 0.62 * (1.0 - exp(-T * 11.0)) - 0.30 * ss(0.30, 0.55, T) + 0.62 * (1.0 - exp(-max(T - 0.6, 0.0) * 12.0)); a = 1.0 - ss(0.75, 1.35, T);
    return mix(q, q * 0.06, min(z, 0.98)) + 2.4 * vec2(sin(T * 71.0 + h.x * 30.0), cos(T * 67.0 + h.y * 30.0)) * min(z, 1.0);
  } if (m == 16) { // Schreck: auseinander, sofort wieder da, und fort
    float e = T < 0.24 ? 1.0 - exp(-T * 16.0) : T < 0.36 ? 1.0 - ss(0.24, 0.36, T) : T < 0.56 ? 0.0 : (1.0 - exp(-(T - 0.56) * 9.0)) * 1.8; a = 1.0 - ss(0.8, 1.4, T); return q + fern * e * (0.6 + 3.2 * h.z) * E;
  } if (m == 17) { // Angst: flieht vor der Hand, in Rucken
    vec2 z = length(hand) < 12.0 * E ? hand : vec2(0.0, 2.0 * E); float s = floor(T * 7.0), n = wurf(g.x * 0.013 + s * 3.1) - 0.5; vec2 r = normalize(g - z + 1e-3); r = dreh(r, n * 1.9); a = 1.0 - ss(0.7, 1.25, T);
    return q + r * (T * T * 5.5 + T * 0.6) * E * (0.7 + 0.6 * h.x) + 2.0 * vec2(sin(T * 90.0 + g.x), cos(T * 83.0 + g.y));
  } if (m == 18) { // Wut: gerade Bahnen, harte Kanten
    float w = (floor(h.x * 14.0) + 0.5) / 14.0 * TAU; vec2 b = uWeite + vec2(0.7, 0.55) * E, x = q / b + vec2(cos(w), sin(w)) * T * (7.0 + 6.0 * h.y) * E / b; a = 1.0 - ss(1.0, 1.12, T); k = 0.9;
    return (1.0 - abs(mod(x - 1.0, 4.0) - 2.0)) * b;
  } if (m == 19) { // Ehrfurcht: etwas Großes zieht hindurch, das Wort weicht nach oben und unten
    float da = ss(0.0, 0.5, T * 1.9 - u * 0.75), seite = q.y + (h.x - 0.5) * uWeite.y * 0.8 < 0.0 ? -1.0 : 1.0; a = 1.0 - ss(0.45, 1.25, T * 1.0 - u * 0.35); return q + vec2(-R * 0.35 * da, seite * (0.35 + 1.5 * da) * da) * E;
  } if (m == 20) { // Staunen: in der Mitte öffnet sich ein Kreis
    vec2 p = q * vec2(1.0, 1.0); float r = length(p) + 1e-3, o = (T * 0.5 + T * T * 2.4) * E; return p / r * sqrt(r * r + o * o) + vec2(sin(r * 0.05 + T * 3.0)) * 2.0;
  } if (m == 21) { // Demut: wird klein und bleibt klein
    float e = ss(0.0, 0.85, T); a = 1.0 - ss(1.2, 1.8, T); k = 1.0 - 0.5 * e; return mix(q, q * 0.07 + vec2(0.0, uWeite.y * 0.55), e) + vec2(0.0, 0.5 * pow(max(T - 0.9, 0.0), 2.0) * E);
  } if (m == 22) { // Dankbarkeit: fällt sacht und breitet sich am Boden aus
    float bod = uWeite.y + 0.7 * E, f = 0.4 * h.x * 0.6 + sqrt(max(bod - q.y, 0.0) / (3.4 * E)), da = ss(f - 0.02, f + 0.7, T); float y = q.y + 3.4 * E * pow(max(T - 0.4 * h.x * 0.6, 0.0), 2.0); a = 1.0 - ss(1.1, 1.8, T);
    return vec2(q.x + (h.y - 0.5) * da * 2.6 * E, min(y, bod) + da * (h.z - 0.5) * 0.08 * E);
  } if (m == 23) { // Vertrauen: sinkt gemeinsam, von unten getragen
    float x = q.x / max(uWeite.x, 1.0), e = ss(0.0, 0.7, T); return vec2(q.x * (1.0 - 0.22 * e), q.y + (0.45 * e * (1.0 - x * x) + T * T * 0.95) * E);
  } if (m == 24) { // Trost: schließt sich
    float e = ss(0.0, 0.95, T + 0.12 * (abs(q.x) / max(uWeite.x, 1.0))); vec2 r = vec2(cos(h.x * TAU), sin(h.x * TAU)) * sqrt(h.y) * 0.26 * E; a = 1.0 - ss(1.25, 1.9, T); return mix(q, r, e);
  } // Blätter: das Wort fällt wie Laub auf das Wasser
  k = 1.0 + 0.8 * ss(0.0, 0.8, T); float t = T * 0.25 + T * T * 0.9; return q + vec2(0.45 * T * T + sin(T * 3.2 + h.x * 9.0) * 0.30 * ss(0.1, 0.8, T), t * (0.7 + 1.2 * h.y)) * E;
}
void main() {
  vec4 h = vec4(aOrt.w, aGruppe.z, aGruppe.w, fract(aOrt.w * 71.0)); float u = aOrt.z, a = 1.0, k = 1.0; vec2 p = aOrt.xy + uKasten, vor = p; vec3 c = uFarbe;
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vO = vec2(0.0); vF = vec4(0.0);
  if (uArt == 0) {
    float an = 0.26 + u * 0.66, reise = 0.26 + 0.14 * h.y;
    vec2 her = h.x < 0.5 ? uQuelle.xy + (vec2(h.y + h.w, h.z + fract(h.w * 13.0)) - 1.0) * uQuelle.zw : p + dreh(vec2(1.0, 0.0), h.w * TAU) * (0.04 + 0.26 * h.z * h.z) * uFenster.y * clamp(uKorn / 3.2, 0.4, 1.0);
    for (int i = 0; i < 2; i++) {
      float x = clamp((uT - (i == 0 ? 0.0 : 0.028) - an + reise) / reise, 0.0, 1.0), e = 1.0 - pow(1.0 - x, 3.0); vec2 w = p - her;
      vec2 o = her + w * e + vec2(-w.y, w.x) * 0.22 * (h.z - 0.3) * sin(e * 3.1416); if (i == 0) { p = o; a = ss(0.0, 0.35, x); c = mix(uWasserfarbe, uFarbe, ss(0.3, 0.95, e)); k = mix(1.35, 0.95, e); } else vor = o;
    }
    a *= 1.0 - ss(an + 0.10, an + 0.34, uT);
  } else if (uArt == 1) {
    vec2 q = aOrt.xy - uMitte, g = aGruppe.xy - uMitte; float a1, k1, voll = min(uT * 8.0, 1.0);
    p = uKasten + uMitte + gehen(uGesetz, q, g, u, h, uT, a, k); vor = uKasten + uMitte + gehen(uGesetz, q, g, u, h, max(uT - 0.028, 0.0), a1, k1); c = mix(uFarbe, uWasserfarbe, ss(0.3, 1.3, uT) * 0.6); k *= mix(0.80, 1.0, ss(0.0, 0.5, uT)); a *= 1.0 - uEile * 0.92 * ss(0.12, 0.75, uT);
  } else {
    float d = length(p - uZeiger.xy); a = uZeiger.z * (1.0 - ss(0.45, 1.0, d / uZeiger.w)); if (a < 0.02) return;
    vec2 f = texture(uFluid, vec2(p.x / uFenster.x, 1.0 - p.y / uFenster.y)).xy * vec2(1.0, -1.0); f *= min(1.0, 0.8 / max(length(f), 1e-3));
    vor = p; p += f * uFenster.y * 0.085 * (0.6 + 0.8 * h.x);
  }
  for (int i = 0; i < uKleine; i++) { vec2 q = max(uKlein[i].xy - p, p - uKlein[i].zw); a *= mix(0.10, 1.0, ss(0.0, 26.0, length(max(q, 0.0)) + min(max(q.x, q.y), 0.0))); }
  if (a < 0.01) return;
  vec2 s = uArt == 2 ? vec2(0.0) : p - vor; float len = min(length(s), 26.0); vec2 r = len > 0.2 ? s / max(length(s), 1e-3) : vec2(1.0, 0.0);
  float dick = uKorn * k; a *= mix(1.0, 0.6, ss(3.0, 24.0, len / dick));
  vec2 ecke = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0; vO = ecke; vF = vec4(c * a, a);
  p += r * ecke.x * (len * 0.5 + dick * 0.5) + vec2(-r.y, r.x) * ecke.y * dick * 0.5;
  gl_Position = vec4(p.x / uFenster.x * 2.0 - 1.0, 1.0 - p.y / uFenster.y * 2.0, 0.0, 1.0);
}`;
const WORT_FS = `#version 300 es
precision highp float;
in vec2 vO; in vec4 vF; out vec4 o;
void main() { float d = dot(vO, vO); float k = smoothstep(1.0, 0.45, d); if (k < 0.01) discard; o = vF * k; }`;

const DAUER = { schreiben: 1.28, loesen: 1.95 };
const LETZTER = GEFUEHLE.indexOf("loneliness") + 1;
const klemme = (x, a, b) => Math.min(b, Math.max(a, x));
/** Arabische Buchstaben, die sich nach links nicht verbinden: danach beginnt ein neues Stück */
const ENDET = /[\u0621-\u0625\u0627\u0629\u062f-\u0632\u0648\u0649\u0671]/;
/** Stücke eines Worts, die zusammenbleiben: [von, bis). Lateinisch je Buchstabe, arabisch je verbundenes Stück mit Punkten und Zeichen */
function stuecke(wort) {
  const liste = []; let von = 0;
  const arabisch = /[\u0600-\u06ff]/.test(wort);
  for (let i = 0; i < wort.length; i++) {
    const weiter = i + 1 < wort.length && /\p{M}/u.test(wort[i + 1]);
    if (weiter) continue;
    let j = i; while (j > von && /\p{M}/u.test(wort[j])) j--;
    if (!arabisch || ENDET.test(wort[j]) || i === wort.length - 1 || !/[\u0600-\u06ff]/.test(wort[i + 1]) || /[؟،؛]/.test(wort[i + 1])) { liste.push([von, i + 1]); von = i + 1; }
  }
  return liste;
}

/** Hüllt jedes Wort in eine Spanne. Der Text bleibt derselbe, arabische Verbindungen liegen innerhalb eines Worts.
    Das Leerzeichen gehört mit hinein: WebKit verschiebt sonst ein Wort, das auf ein Tanwin endet, aus der Zeile. */
export function setze(el, text = el.textContent) {
  el.replaceChildren(...(text.trim().match(/\S+\s*/g) ?? []).map((w) => { const s = document.createElement("span"); s.className = "w"; s.textContent = w.replace(/\s+$/, " "); return s; }));
}

export function worte(see, { richtung = 1, strom }) {
  const { gl } = see;
  const p = gl.createProgram();
  for (const [art, text] of [[gl.VERTEX_SHADER, WORT_VS], [gl.FRAGMENT_SHADER, WORT_FS]]) { const s = gl.createShader(art); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {};
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const { name } = gl.getActiveUniform(p, i); u[name] = gl.getUniformLocation(p, name); }

  // ---------- Vermessen: aus dem gesetzten Text Plätze für Tropfen ----------
  const blatt = document.createElement("canvas"), stift = blatt.getContext("2d", { willReadFrequently: true });
  const messen = (el) => {
    const st = getComputedStyle(el), fs = parseFloat(st.fontSize), kasten = el.getBoundingClientRect(), rtl = st.direction === "rtl";
    const korn = klemme(fs * 0.0165, 1.05, 2.1), fein = fs < 48 ? 2 : 1, rand = Math.ceil(fs * 0.7);
    const schrift = `${st.fontWeight} ${fs * fein}px ${st.fontFamily}`;
    const daten = []; let zeichen = 0, gesamt = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    const spannen = [...el.querySelectorAll(".w")];
    for (const s of spannen) gesamt += s.textContent.trimEnd().length + 1;
    const bereich = document.createRange(), stellen = [];
    stift.font = schrift;
    const auf = stift.measureText("x").fontBoundingBoxAscent / fein;
    for (const s of spannen) {
      const text = s.firstChild, w = text.data.trimEnd(), von = zeichen / gesamt, bis = (zeichen + w.length) / gesamt;
      stellen.push([s, von, bis]); zeichen += w.length + 1;
      bereich.setStart(text, 0); bereich.setEnd(text, w.length); const g = bereich.getBoundingClientRect(), arabisch = /[\u0600-\u06ff]/.test(w);
      const lagen = stuecke(w).map(([a, b]) => { bereich.setStart(text, a); bereich.setEnd(text, b); const r = bereich.getBoundingClientRect(); return { r, t: w.slice(a, b) }; });
      // lateinisch das Wort im Ganzen zeichnen (Verbindungen), dann nach Buchstaben teilen; arabisch jedes Stück für sich, damit Punkte und Ausläufer bei ihm bleiben
      for (const { r, t } of arabisch ? lagen : [{ r: g, t: w }]) {
        const b = Math.ceil(r.width + rand * 2), h = Math.ceil(g.height + rand), ox = r.left - rand, oy = g.top - rand * 0.5;
        blatt.width = b * fein; blatt.height = h * fein;
        stift.font = schrift; stift.direction = rtl ? "rtl" : "ltr"; stift.textAlign = "left"; stift.fillStyle = "#000";
        stift.fillText(t, (r.left - ox) * fein, (g.top - oy + auf) * fein);
        const { width: bb, height: bh } = blatt, d = new Uint32Array(stift.getImageData(0, 0, bb, bh).data.buffer), z = korn * fein;
        // Je Feld der deckendste Punkt, in einem Durchgang
        const spalten = Math.ceil(bb / z), beste = new Uint8Array(spalten * Math.ceil(bh / z)), ort = new Uint32Array(beste.length);
        for (let y = 0, k = 0; y < bh; y++) { const reihe = Math.floor(y / z) * spalten; for (let x = 0; x < bb; x++, k++) { const deckt = d[k] >>> 24; if (deckt < 90) continue; const f = reihe + Math.floor(x / z), q = Math.min(255, deckt - 4 + ((x * 7 + y * 13) % 5)); if (q > beste[f]) { beste[f] = q; ort[f] = k; } } }
        for (let f = 0; f < beste.length; f++) {
          if (!beste[f]) continue;
          const bx = ort[f] % bb, by = Math.floor(ort[f] / bb);
          const x = ox + (bx + 0.5) / fein, y = oy + (by + 0.5) / fein;
          const l = arabisch ? r : (lagen.find((q) => x < q.r.right) ?? lagen[lagen.length - 1]).r;
          const teil = klemme(rtl ? (g.right - x) / g.width : (x - g.left) / g.width, 0, 1);
          daten.push(x - kasten.left, y - kasten.top, von + (bis - von) * teil, Math.random(), (l.left + l.right) / 2 - kasten.left, (g.top + g.bottom) / 2 - kasten.top, Math.random(), Math.random());
          x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
        }
      }
    }
    const n = daten.length / 8, puffer = gl.createBuffer(), vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, puffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(daten), gl.STATIC_DRAW);
    for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); }
    see.vao();
    return { n, puffer, vao, text: el.textContent, korn: korn * 1.62, breite: kasten.width, fs, stellen, farbe: st.color.match(/[\d.]+/g).slice(0, 3).map((v) => v / 255),
      mitte: [(x0 + x1) / 2 - kasten.left, (y0 + y1) / 2 - kasten.top], weite: [(x1 - x0) / 2 || 1, (y1 - y0) / 2 || 1] };
  };
  const weg = (m) => { if (m) { gl.deleteBuffer(m.puffer); gl.deleteVertexArray(m.vao); } };

  // ---------- Abläufe ----------
  const liste = [], fort = []; // fort: gelöste Worte, die noch unterwegs sind
  const kennen = (el, gesetz) => { setze(el); const w = { el, gesetz, stand: "leer", m: null, t: 0, quelle: null }; el.classList.add("leer"); liste.push(w); return w; };
  /** Gemessen wird höchstens ein Wort je Bild, sonst stockt das Wasser */
  const schreibe = (w, quelle, warte = 0) => { w.stand = "schreibt"; w.t = -warte; w.quelle = quelle; w.neu = true; };
  const passt = (w) => w.m && w.m.text === w.el.textContent && Math.abs(w.m.breite - w.el.getBoundingClientRect().width) < 1;
  const beginne = (w) => {
    if (!passt(w)) { weg(w.m); w.m = messen(w.el); }
    w.neu = false;
    // Der echte Schriftzug folgt den Tropfen Wort für Wort, dieselben Zeiten wie im Shader
    for (const [s, von, bis] of w.m.stellen) { s.style.animationDelay = `${(-w.t + 0.26 + von * 0.66 + 0.02).toFixed(3)}s`; s.style.animationDuration = `${((bis - von) * 0.66 + 0.16).toFixed(3)}s`; }
    w.el.classList.remove("leer"); w.el.classList.add("schreibt");
  };
  const stehe = (w) => { w.stand = "steht"; w.neu = false; w.el.classList.remove("leer", "schreibt"); };
  /** Löst ein Wort in der Art eines Gefühls auf. Der Text kann im selben Augenblick schon ein anderer sein. */
  const loese = (w, gesetz = w.gesetz, hand = null, eile = 0) => {
    if (w.stand === "steht" || (w.stand === "schreibt" && w.t > 0.5)) {
      const r = w.el.getBoundingClientRect(), m = passt(w) ? w.m : messen(w.el);
      if (w.m !== m) weg(w.m);
      w.m = null;
      fort.push({ w, m, t: 0, eile, gesetz, x: r.left, y: r.top, hx: hand?.da ? hand.x : -9999, hy: hand?.da ? hand.y : -9999 });
    }
    leere(w);
  };
  const leere = (w) => { w.stand = "leer"; w.neu = false; w.el.classList.remove("schreibt", "loch"); w.el.classList.add("leer"); };

  const setzen = (m, t, art, x, y) => {
    gl.uniform2f(u.uKasten, x, y); gl.uniform2fv(u.uMitte, m.mitte); gl.uniform2fv(u.uWeite, m.weite);
    gl.uniform1f(u.uT, t); gl.uniform1i(u.uArt, art); gl.uniform1f(u.uKorn, m.korn); gl.uniform3fv(u.uFarbe, m.farbe);
    const hell = m.farbe[0] > 0.5; gl.uniform3fv(u.uWasserfarbe, hell ? [0.62, 0.86, 0.94] : [0.10, 0.36, 0.40]);
    gl.uniform1i(u.uLetzter, Math.floor(m.n * 0.62));
    gl.bindVertexArray(m.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m.n);
  };
  const kasten = new Float32Array(24);
  let loch = 0, unter = null;
  /** Zeiten weiterführen, ohne zu zeichnen */
  const takt = (dt, hand) => {
    let gemessen = !bereit;
    for (const w of liste) if (w.stand === "schreibt") {
      if (w.neu) { if (gemessen) { w.t = Math.min(0, w.t + dt); continue; } gemessen = !passt(w); beginne(w); }
      w.t += dt; if (w.t > DAUER.schreiben) stehe(w);
    }
    for (let i = fort.length - 1; i >= 0; i--) { const f = fort[i]; f.t += dt * (1 + 0.35 * f.eile); if (f.t > (f.gesetz === LETZTER ? 2.7 : DAUER.loesen)) { if (f.w.m) weg(f.m); else f.w.m = f.m; fort.splice(i, 1); } }
    // Die Hand: wo sie sich über einem stehenden Wort bewegt, gibt es nach
    const nah = hand.da && hand.tempo > 0.12 ? liste.find((w) => { if (w.stand !== "steht" || !w.m) return false; const r = w.el.getBoundingClientRect(); return hand.x > r.left - 50 && hand.x < r.right + 50 && hand.y > r.top - 40 && hand.y < r.bottom + 40; }) : null;
    if (nah && nah !== unter) { unter?.el.classList.remove("loch"); unter = nah; loch = 0; if (Math.abs(nah.m.breite - nah.el.getBoundingClientRect().width) > 1) { weg(nah.m); nah.m = messen(nah.el); } }
    loch += ((nah ? Math.min(1, hand.tempo * 1.6) : 0) - loch) * (1 - Math.exp(-dt * (nah ? 9 : 2.2)));
    if (unter && (loch < 0.02 || unter.stand !== "steht")) { unter.el.classList.remove("loch"); if (unter.stand !== "steht" || !nah) unter = null; loch = unter ? loch : 0; }
    if (unter && loch >= 0.02) {
      const s = unter.el.style, q = see.h * 0.085;
      unter.el.classList.add("loch"); unter.hx = hand.x; unter.hy = hand.y;
      for (const [e] of unter.m.stellen) { const k = e.getBoundingClientRect(); e.style.setProperty("--lx", `${(hand.x - k.left).toFixed(1)}px`); e.style.setProperty("--ly", `${(hand.y - k.top).toFixed(1)}px`); }
      s.setProperty("--lr", `${q.toFixed(1)}px`); s.setProperty("--la", (1 - loch).toFixed(3));
    }
  };
  /** Nach den Tropfen des Wassers zeichnen */
  const bild = (kleine) => {
    const schreiben = liste.filter((w) => w.stand === "schreibt" && !w.neu && w.t >= 0);
    if (!schreiben.length && !fort.length && !(unter && loch >= 0.02)) return;
    gl.useProgram(p);
    gl.uniform2f(u.uFenster, see.w, see.h); gl.uniform1f(u.uRicht, richtung); gl.uniform1i(u.uFluid, 3); strom();
    kleine.slice(0, 6).forEach((r, i) => kasten.set([r.left - 4, r.top, r.right + 4, r.bottom], i * 4));
    gl.uniform4fv(u["uKlein[0]"], kasten); gl.uniform1i(u.uKleine, Math.min(6, kleine.length)); gl.uniform1f(u.uEile, 0);
    for (const f of fort) { gl.uniform1i(u.uGesetz, f.gesetz); gl.uniform1f(u.uEile, f.eile); gl.uniform4f(u.uZeiger, f.hx ?? -9999, f.hy ?? -9999, 0, 1); setzen(f.m, f.t, 1, f.x, f.y); }
    for (const w of schreiben) { const r = w.el.getBoundingClientRect(); gl.uniform4fv(u.uQuelle, w.quelle); setzen(w.m, w.t, 0, r.left, r.top); }
    if (unter && loch >= 0.02) { const r = unter.el.getBoundingClientRect(); gl.uniform4f(u.uZeiger, unter.hx, unter.hy, loch, see.h * 0.085); setzen(unter.m, 0, 2, r.left, r.top); }
    see.vao();
  };
  /** Neue Fenstergröße: Plätze neu messen, laufende Bewegungen beenden */
  const neu = () => { for (const f of fort) weg(f.m); fort.length = 0; for (const w of liste) { if (w.stand === "schreibt") stehe(w); if (w.m) { weg(w.m); w.m = w.stand === "steht" ? messen(w.el) : null; } } };
  const ruhe = () => { for (const f of fort) weg(f.m); fort.length = 0; };
  /** In ruhigen Momenten vorausmessen, eines nach dem anderen */
  const vorab = () => { if (!bereit) return; const w = liste.find((q) => q.stand === "leer" && !q.m && q.el.offsetWidth); if (w) { w.m = messen(w.el); spaeter(vorab); } };
  const spaeter = (fn) => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 1500 }) : setTimeout(fn, 120));
  // Vor der Handschrift wird nichts vermessen; kommt sie nach 1,5 s nicht, gilt die Ersatzschrift, und beim Eintreffen wird neu gemessen
  let bereit = false;
  const an = () => { if (!bereit) { bereit = true; vorab(); } };
  const hand = getComputedStyle(document.querySelector("[data-wort]")).fontFamily.split(",")[0];
  document.fonts.load(`40px ${hand}`, document.querySelector("[data-wort]").textContent).then(() => { if (bereit) neu(); an(); }, an);
  setTimeout(an, 1500);
  return { kennen, vorab: () => spaeter(vorab), schreibe, stehe, leere, loese, takt, bild, neu, ruhe, liste, fort, get laeuft() { return fort.length > 0 || liste.some((w) => w.stand === "schreibt"); } };
}
