/* Regie: rechnet aus dem Scrollstand den Zustand des Wassers. Keine DOM-Schreibzugriffe, keine GPU.
   Tiefen kommen aus dem HTML (data-von, data-bis je Abschnitt), Licht, Druck und Temperatur aus den Kurven hier. */
import { TAN } from "./wasser.js";

export const klemme = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const misch = (a, b, t) => a + (b - a) * t;
export const weich = (a, b, x) => { const t = klemme((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Stützstellen [x, Wert | [Werte]], dazwischen linear */
const lies = (liste, x) => {
  for (let i = 1; i < liste.length; i++) if (x <= liste[i][0]) {
    const [x0, a] = liste[i - 1], [x1, b] = liste[i], t = klemme((x - x0) / (x1 - x0));
    return Array.isArray(a) ? a.map((v, k) => misch(v, b[k], t)) : misch(a, b, t);
  }
  return liste[liste.length - 1][1];
};

/* ── Physik der Tiefe ──────────────────────────────────────── */
// Näherungswerte im Rahmen der Angaben in data.js; am Grund steigt die Temperatur durch den Druck wieder leicht
const TEMPERATUR = [[0, 22], [100, 18], [200, 14], [500, 8], [1000, 4.6], [2500, 3.8], [4000, 3], [6000, 2], [10935, 2.4]];
/** Restlicht in Prozent: 1 % bei 200 m, ab 1.000 m nichts */
export const licht = (d) => (d >= 1000 ? 0 : 100 * Math.exp((-Math.max(d, 0) * Math.log(100)) / 200));
export const druck = (d) => 1 + Math.max(d, 0) / 10;
export const temperatur = (d) => lies(TEMPERATUR, d);
// Farbe der Wassersäule: erst geht Rot (10 m), dann Gelb und Grün, zuletzt Blau
const SAEULE = [[0, [0.105, 0.40, 0.46]], [10, [0.055, 0.33, 0.43]], [24, [0.036, 0.262, 0.395]], [40, [0.03, 0.235, 0.38]], [100, [0.02, 0.175, 0.325]], [200, [0.013, 0.125, 0.26]],
  [400, [0.006, 0.062, 0.155]], [700, [0.002, 0.022, 0.066]], [1000, [0, 0.004, 0.014]], [1400, [0, 0.0012, 0.004]], [4000, [0, 0, 0.001]], [10935, [0, 0, 0]]];

/* ── Bühnen: welche Form wann, wo und wie groß ─────────────────
   von/bis in Fensterhöhen ab dem Anfang des Abschnitts (bis "ende" = bis kurz vor den Abspann), blende = Dauer des Sammelns und Lösens.
   ort(s, e) liefert x, y, z, Größe, Drehungen; e = { breit, X, Y } mit der halben Bildgröße in 10 m Abstand. */
const BUEHNEN = [
  { form: "baum", ab: "surface", von: -9, bis: 3.0, ein: 0.01, aus: 0.7, ort: (s, e) => {
    const k = weich(1.15, 2.3, s);
    return e.breit ? [misch(3.75, 1.2, k), 0, misch(-13, -7.5, k), 7.6] : [misch(0.15, 0, k), 0, misch(-13, -8.5, k), 4.0];
  } },
  { form: "schwarm", ab: "sunlight", von: -0.55, bis: 1.3, ein: 0.7, aus: 0.5, ort: (s, e) => e.breit
    ? [2.3 - s * 0.7, 0.4 + (s - 0.6) * 1.3, -11, 4.9, 0.12, -0.25, 0.1]
    : [0, -2.7 + (s - 0.6) * 3.4, -12, 2.7, 0.3, 0, 0.2] },
  { form: "qualle", ab: "twilight", von: -0.35, bis: 1.75, ein: 0.7, aus: 0.7, ort: (s, e) => e.breit
    ? [2.9, -0.2 + (s - 0.6) * 1.7, -9, 4.3, 0.16, s * 0.35, -0.14]
    : [0.3, -2.2 + (s - 0.6) * 3.2, -11, 2.7, 0.16, s * 0.35, -0.12] },
  { form: "wal", ab: "passage", von: -0.35, bis: 1.6, ein: 0.6, aus: 0.5, ort: (s, e) => e.breit
    ? [misch(-12.5, 10.5, (s + 0.35) / 1.95), 0.5 - s * 0.35, misch(-14, -9.4, (s + 0.35) / 1.95), 6.2, 0.1, -0.42 + s * 0.12, -0.05]
    : [misch(-6.5, 6.5, (s + 0.35) / 1.95), 0.4, -11, 4.4, 0.12, -0.75 + s * 0.35, -0.06] },
  { form: "spirale", ab: "passage", von: 1.75, bis: 3.35, ein: 0.7, aus: 0.6, ort: (s, e) => e.breit
    ? [0.6, 0.2 + (s - 2.5) * 0.9, -11, 4.7, -0.5, 0.3, 0.1] : [0, 0.2 + (s - 2.5) * 0.9, -13, 3.1, -0.45, 0.35, 0.5] },
  { form: "angler", ab: "midnight", von: -0.1, bis: 3.5, ein: 0.25, aus: 0.45, ort: (s, e) => {
    const k = klemme((s + 0.1) / 3.0), z = -9.2 - 62 * (1 - k) ** 2.1, w = -z / 10;
    return e.breit ? [misch(0.5, 2.5, k * k) * w * 0.98, misch(0.5, -0.3, k) * w, z, 3.0, 0, -0.62, 0.05]
      : [misch(0.1, -0.1, k) * w, misch(0.4, 1.3, k) * w, z, 1.75, 0, -0.62, 0.05];
  } },
  { form: "raucher", ab: "abyss", von: 0.35, bis: 3.7, ein: 0.7, aus: 0.7, ort: (s, e) => {
    const k = weich(0.3, 3.1, s), g = e.breit ? 5.2 : 3.7;
    return e.breit ? [2.6, misch(-19, 1.5, k), -11, g, 0.06, 0.2, 0] : [0.2, misch(-14, 0.9, k), -11, g, 0.06, 0.2, 0];
  } },
  { form: "wurzeln", ab: "trench", von: 1.0, bis: 5.3, ein: 1.1, aus: 0.6, ort: (s, e) => e.breit ? [2.9, 0.6, -10, 4.8, 0.2, 0, 0] : [0.1, 1.4, -11, 3.1, 0.24, 0, 0] },
  { form: "koerper", ab: "body", von: -0.55, bis: "ende", ein: 0.7, aus: 0.7, ort: (s, e) => e.breit ? [2.7, -0.05, -10, 4.1, 0, 0, 0] : [0, -0.35, -10.5, 2.95, 0, 0, 0] },
  { form: "baum", ab: "end", von: -0.55, bis: 99, ein: 0.8, aus: 1, ort: (s, e) => e.breit ? [2.0, 0, -7.4, 6.8] : [0, 0, -10.5, 4.4] },
];

/** Wo der Wurzelstrang steht: [Abschnitt, Fensterhöhen, x, z]. Er ist der Faden der Reise, die Tiere leben neben ihm. */
const STRANG = {
  breit: [["surface", 3.0, 1.2, -7.5], ["sunlight", 0.15, 2.3, -11], ["sunlight", 1.0, 2.6, -11], ["twilight", -0.1, 5.7, -9.5], ["twilight", 1.6, 5.7, -9], ["question", 0.2, 6.0, -9.5], ["passage", -0.1, 4.6, -8], ["passage", 1.5, 3.0, -8],
    ["passage", 2.2, 6.1, -9.5], ["passage", 3.2, 5.4, -9], ["midnight", 0.6, 3.6, -8], ["midnight", 1.5, 5.6, -8.6], ["midnight", 3.4, 6.0, -9], ["abyss", 0.8, 6.0, -9.5], ["abyss", 3.4, 5.4, -9], ["trench", 1.2, 3.2, -10], ["trench", 2.6, 2.9, -10],
    ["ascent", 0.2, 2.9, -10], ["ascent", 1.6, 6.1, -10], ["body", 1.7, 6.1, -10], ["end", -0.5, 2.0, -7.4]],
  schmal: [["surface", 3.0, 0, -8.5], ["sunlight", 0.15, 0.7, -9.5], ["sunlight", 1.0, 0.9, -9.5], ["twilight", -0.1, 1.5, -10], ["question", 0.2, 1.75, -10], ["passage", 0, 0.9, -9], ["passage", 1.5, 0.6, -9],
    ["passage", 2.2, 1.7, -10], ["midnight", 0.6, 1.0, -9], ["midnight", 1.5, 1.6, -9.5], ["abyss", 0.8, 1.65, -10], ["abyss", 3.4, 1.4, -10], ["trench", 1.2, 0.3, -11], ["trench", 2.6, 0.1, -11],
    ["ascent", 0.2, 0.1, -11], ["ascent", 1.6, 1.8, -11], ["body", 1.7, 1.8, -11], ["end", -0.5, 0, -10.5]],
};

/** Standbilder für reduzierte Bewegung: Abschnitt und Fensterhöhen darin */
export const HALTE = [["surface", 0], ["surface", 1.75], ["sunlight", 0.55], ["twilight", 0.6], ["question", 0.2], ["passage", 0.72], ["passage", 2.5], ["midnight", 0.9], ["midnight", 2.75],
  ["abyss", 1.2], ["abyss", 2.9], ["trench", 0.4], ["trench", 3.05], ["body", 0.5], ["end", 0.3]];

/** Kameraneigung nach oben (Bogenmaß) über der Tiefe, für Ab- und Auftauchen */
const neigung = (y, breit) => (y > 0.2 ? 0.075 : (misch(0.075, breit ? 0.7 : 0.76, weich(0.2, -4.5, y)) + 0.3 * weich(-5, -12, y)) * (1 - weich(-14, -30, y)));

const drehung = (pitch, yaw, roll) => {
  const [cy, sy, cx, sx, cz, sz] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch), Math.cos(roll), Math.sin(roll)];
  const f = (x, y, z) => { const a = x * cy + z * sy, c = -x * sy + z * cy, d = y * cx - c * sx, e = y * sx + c * cx; return [a * cz - d * sz, a * sz + d * cz, e]; };
  return [f(1, 0, 0), f(0, 1, 0), f(0, 0, 1)];
};

export function regie() {
  let teile = [], H = 1, zonen = [];
  const von = {};
  /** Lage der Abschnitte im Dokument lesen */
  const messen = (scrollY, hoehe) => {
    H = hoehe;
    teile = [...document.querySelectorAll("[data-von]")].map((el) => {
      const r = el.getBoundingClientRect(), t = { id: el.id, top: r.top + scrollY, h: r.height, a: +el.dataset.von, b: +el.dataset.bis, zone: el.dataset.zone ?? "" };
      von[t.id] = t.top;
      return t;
    });
  };
  const teil = (y) => { const p = y + H * 0.5; let i = 0; while (i < teile.length - 1 && p >= teile[i + 1].top) i++; return teile[i]; };
  /** Höhe über der Wasserlinie, unter Wasser negativ; Tiefe = -Höhe */
  const hoehe = (y) => {
    const s = y / H;
    if (s < 0.95) return misch(1.75, 0.55, weich(0, 0.95, s));
    if (s < 1.3) return misch(0.55, -0.55, (s - 0.95) / 0.35);
    if (s < 2.0) return misch(-0.55, -7, ((s - 1.3) / 0.7) ** 1.35);
    const t = teil(y); let k = klemme((y + H * 0.5 - t.top) / t.h);
    if (t.id === "sunlight") k **= 2.4; // im Hellen länger bleiben
    if (t.id === "surface") { const e = (t.top + t.h) / H - 0.5; return misch(-7, -t.b, klemme((s - 2) / (e - 2)) ** 1.2); }
    const lang = Math.abs(t.b - t.a) > 3000 && t.a > t.b; // Aufstieg: gleichmäßig für das Auge, also logarithmisch
    return -(lang ? Math.exp(misch(Math.log(t.a), Math.log(t.b), k * k * (3 - 2 * k))) : misch(t.a, t.b, k));
  };
  /** Weg den Wurzelstrang hinab: bis zum Ende der Oberfläche echte Meter, darunter eine gute halbe Bildhöhe je Fensterhöhe.
      Am Grund bleibt er stehen, im Aufstieg läuft er zurück bis an den Stamm. */
  const JE = 20 * TAN * 0.62;
  const weg = (y) => {
    const e0 = teile[0].h - 0.5 * H;
    if (y <= e0) return -hoehe(y);
    if (y >= von.body - 0.4 * H) return -hoehe(y);
    const ruhe = von.trench + 3.0 * H, s = (Math.min(y, ruhe) - e0) / H, unten = teile[0].b + s * JE + 4 * (1 - Math.exp(-s / 0.35));
    return misch(unten, -hoehe(von.body - 0.4 * H), weich(von.ascent - 0.5 * H, von.body - 0.4 * H, y));
  };
  /** Strecken des Strangs, einmal je Vermessung */
  const strecken = (z, breit) => {
    const g = breit ? [0.6, 4.8] : [1.4, 3.1], zwielicht = weg(von.twilight), nacht = weg(von.midnight), ebene = weg(von.abyss), graben = weg(von.trench), boden = weg(von.trench + 3 * H) - g[0] + 0.44 * g[1];
    z.enden.set([boden, nacht * 0.97, zwielicht * 1.1, nacht * 0.74, zwielicht * 0.8, nacht * 0.55, zwielicht * 0.55, zwielicht * 1.35]);
    z.strangZone = nacht;
    const strecke = { epi: [12, zwielicht - 2], meso: [zwielicht + 3, nacht - 3], bathy: [nacht + 2, ebene - 3], abysso: [ebene + 2, graben - 2], roots: [boden - 6.4, boden - 5] };
    for (let i = 0; i < zonen.length; i++) {
      const [a, b] = strecke[zonen[i]], erste = zonen.indexOf(zonen[i]), viele = zonen.filter((q) => q === zonen[i]).length;
      z.blaetter[i] = misch(a, b, (i - erste + 0.5) / viele);
    }
  };
  let linie = [];
  const stelle = (y) => {
    let i = 1; while (i < linie.length - 1 && y > linie[i][0]) i++;
    const [a, xa, za] = linie[i - 1], [b, xb, zb] = linie[i], k = weich(a, b, y);
    return [misch(xa, xb, k), misch(za, zb, k)];
  };

  const m = new Float32Array(9), rot = new Float32Array(9);
  /** Schreibt den Zustand der Reise für den Scrollstand y nach z */
  const reise = (z, y, W) => {
    const Y = 10 * TAN, X = (Y * W) / H, breit = W / H > 1.05, e = { breit, X, Y };
    if (z.fuer !== teile || z.breit !== breit) {
      z.fuer = teile; z.breit = breit;
      strecken(z, breit);
      linie = STRANG[breit ? "breit" : "schmal"].map(([id, s, x, t]) => [von[id] + s * H, x, t]).sort((a, b) => a[0] - b[0]);
    }
    const camY = hoehe(y), tiefe = Math.max(0, -camY);
    z.camY = camY;
    z.tiefe = tiefe;
    z.wegZiel = weg(y);
    z.strangAt.set([...stelle(y), breit ? 7.6 : 4.0, breit ? 1 : 0.62]);
    const t = teil(y);
    z.ort = t.id;
    z.zone = t.zone;
    let k = neigung(camY, breit);
    if (t.id === "ascent" || t.id === "body") k = 0;
    if (t.id === "end") k = (breit ? 0.80 : 0.74) * weich(-0.5, 0.25, (y - t.top) / H);
    z.pitch = k;
    const [a, b, c] = drehung(-k, 0, 0);
    // drehung() rechnet p' = R p spaltenweise; die Kamera blickt nach oben, also dreht sich die Welt nach unten
    rot.set([...a, ...b, ...c]);
    z.rot = rot;
    z.form = null;
    z.da = 0;
    for (const q of BUEHNEN) {
      const s = (y - von[q.ab]) / H;
      const bis = q.bis === "ende" ? (von.end - von[q.ab]) / H - 0.55 : q.bis;
      if (s < q.von || s > bis) continue;
      const da = Math.min(klemme((s - q.von) / q.ein), klemme((bis - s) / q.aus));
      const [x, h, d, g, px = 0, py = 0, pz = 0] = q.ort(s, e);
      z.form = q.form;
      z.da = q.form === "angler" ? da * 0.6 : da; // der Rest bleibt Plankton, das auf Berührung leuchtet
      const [u, v, w] = drehung(px, py, pz);
      m.set([...u.map((n) => n * g), ...v.map((n) => n * g), ...w.map((n) => n * g)]);
      z.m = m;
      z.at[0] = x; z.at[1] = q.form === "baum" ? -camY : h; z.at[2] = d;
      if (q.form === "baum") z.strangAt.set([x, d, g]);
      if (q.form === "wurzeln") { z.at[0] = z.strangAt[0]; z.at[1] = h + z.wegZiel - weg(von.trench + 3 * H); z.at[2] = z.strangAt[1]; }
      break;
    }
    if (!z.form) z.m = m;
    z.flaeche = 1 - weich(3, 16, tiefe);
    if (t.id === "end" || t.id === "body" || t.id === "ascent") z.flaeche = (1 - weich(8, 26, tiefe)) * 0.7;
  };
  /** Licht für eine Tiefe */
  const beleuchten = (z, d) => {
    z.wasser = lies(SAEULE, d);
    z.tag = klemme(1 - Math.log10(1 + d) / 3.0) ** 0.9;
    const s = 0.22 + 0.78 * z.tag, l = z.tag < 0.02 ? z.tag * 20 : 1;
    z.sonne = [(0.3 + 0.7 * Math.exp(-d * 0.055)) * s * l * 1.05, (0.64 + 0.36 * Math.exp(-d * 0.012)) * s * l, s * l].map((v) => v * (1 - weich(450, 1000, d)));
    z.bio = weich(260, 900, d);
  };
  return { messen, reise, beleuchten, von, setzeZonen: (liste) => { zonen = liste; } };
}
