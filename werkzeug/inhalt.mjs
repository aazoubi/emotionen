/* Schreibt die Texte aus data.js in index.html (zwischen <!-- inhalt:x --> und <!-- /inhalt:x -->), damit sie
   ohne JavaScript lesbar sind. Kein Build-Schritt: nur nach einer Änderung an data.js laufen lassen.
   node werkzeug/inhalt.mjs            schreibt
   node werkzeug/inhalt.mjs --pruefen  meldet Abweichungen und Lücken, ändert nichts */
import { readFileSync, writeFileSync } from "node:fs";
import { druck, licht, temperatur } from "../js/regie.js";
import { GEFUEHLE } from "../js/shader.js";

const wurzel = new URL("../", import.meta.url);
globalThis.window = {};
new Function(readFileSync(new URL("data.js", wurzel), "utf8"))();
const { info, emotionTree } = window.OCEAN_DATA;

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const ar = (s, art = "span", cls = "") => `<${art}${cls ? ` class="${cls}"` : ""} lang="ar" dir="rtl">${esc(s)}</${art}>`;
const ZONEN = [
  ["epi", "Sonnenzone", "0 bis 200 m", "zone-epi"], ["meso", "Dämmerzone", "200 bis 1.000 m", "zone-meso"], ["bathy", "Mitternachtszone", "1.000 bis 4.000 m", "zone-bathy"],
  ["abysso", "Tiefsee-Ebene", "4.000 bis 6.000 m", "zone-abysso"], ["roots", "Hadal", "6.000 bis 10.935 m", "zone-hadal"],
];
const REGIONEN = [["face_neck", "Gesicht und Nacken", "الوجه والرقبة"], ["chest", "Brust", "الصدر"], ["abdomen", "Bauch", "البطن"]];
const werte = (liste) => `<dl>${liste.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>`;
const link = (e) => `<a href="#${e.id}" data-gefuehl="${e.id}"><span class="w-de">${e.de}</span>${ar(e.ar, "span", "w-ar")}</a>`;

const bloecke = {
  wahl: ZONEN.map(([z, , tiefe]) => `<li><span class="wahl-tiefe">${tiefe}</span><ul>${emotionTree.filter((e) => e.zone === z).map((e) => `<li>${link(e)}</li>`).join("")}</ul></li>`).join("\n"),
  liste: emotionTree.map((e) => {
    const [, name, tiefe] = ZONEN.find(([z]) => z === e.zone);
    return `<article id="${e.id}" data-zone="${e.zone}"><h3><span class="g-de">${e.de}</span>${ar(e.ar, "span", "g-ar")}</h3><p class="g-text">${esc(e.text)}</p><p class="g-ort">${name}, ${tiefe}. So bewegt sich das Wasser: ${esc(e.motion)}.</p>${e.sea ? `<p class="g-fakt">${esc(e.sea)}</p>` : ""}</article>`;
  }).join("\n"),
  koerper: REGIONEN.map(([r, name, arab]) => `<li data-region="${r}"><h3><button type="button" aria-pressed="false">${name}${ar(arab)}</button></h3><p>${emotionTree.filter((e) => e.bodyRegion === r).map((e) => `<a href="#${e.id}" data-gefuehl="${e.id}">${e.de}</a>`).join(", ")}</p></li>`).join("\n"),
  zonen: ZONEN.map(([z, name, , k]) => {
    const zone = info[k], tiere = Object.entries(info).filter(([key, t]) => !key.startsWith("zone-") && t.meta === name);
    return `<section popover id="ueber-${z}" class="blatt" aria-labelledby="ueber-${z}-t">
<button type="button" class="blatt-zu" popovertarget="ueber-${z}" popovertargetaction="hide">Schließen</button>
<h2 id="ueber-${z}-t">${esc(zone.title)}</h2>${ar(zone.ar, "p", "blatt-ar")}<p>${esc(zone.body)}</p>${werte(zone.stats)}
${tiere.map(([, t]) => `<article><h3>${esc(t.title)}${ar(t.ar)}</h3><p>${esc(t.body)}</p>${werte(t.stats)}</article>`).join("\n")}
</section>`;
  }).join("\n"),
};

const datei = new URL("index.html", wurzel);
let html = readFileSync(datei, "utf8");
const vorher = html;
const fehlt = [];
for (const [name, text] of Object.entries(bloecke)) {
  const muster = new RegExp(`(<!-- inhalt:${name} -->)[\\s\\S]*?(<!-- /inhalt:${name} -->)`);
  if (!muster.test(html)) fehlt.push(`Marke inhalt:${name} fehlt in index.html`);
  html = html.replace(muster, (_, a, b) => `${a}\n${text}\n${b}`);
}
for (const e of emotionTree) if (!GEFUEHLE.includes(e.id)) fehlt.push(`${e.id} hat keinen Zustand in js/shader.js`);
if (GEFUEHLE.length !== emotionTree.length) fehlt.push(`${GEFUEHLE.length} Zustände, ${emotionTree.length} Gefühle`);
const zonen = Object.values(info).filter((t) => !ZONEN.some(([, n]) => n === t.meta) && !t.meta.startsWith("Zone"));
if (zonen.length) fehlt.push(`ohne Zone: ${zonen.map((t) => t.title).join(", ")}`);
// Tiefen der Abschnitte gegen die Zonen, Kurven des Tiefenmessers gegen die Angaben in data.js
const zahlen = (s) => (s.replace(/\./g, "").replace(/−/g, "-").match(/\d+/g) ?? []).map(Number);
for (const [, id, z, von, bis] of html.matchAll(/<section id="([^"]+)" data-zone="([^"]+)" data-von="([\d.]+)" data-bis="([\d.]+)"/g)) {
  const [a, b] = zahlen(ZONEN.find(([k]) => k === z)[2]), auf = +von > +bis;
  if (!auf && (+von < a || +bis > b)) fehlt.push(`${id}: ${von} bis ${bis} m liegt nicht in ${a} bis ${b} m`);
}
for (const [z, , tiefe, k] of ZONEN) {
  const [a, b] = zahlen(tiefe), wert = (name) => { const text = info[k].stats.find(([n]) => n === name)[1]; return text.startsWith("bis") ? [0, ...zahlen(text)] : zahlen(text); };
  const [p0, p1] = wert("Druck");
  if (z !== "roots" && (Math.abs(druck(a) - p0) > 1 || Math.abs(druck(b) - p1) > 1)) fehlt.push(`${z}: Druck ${druck(a)} bis ${druck(b)} bar statt ${p0} bis ${p1}`);
  const t = wert("Temperatur"), mitte = temperatur((a + b) / 2);
  if (mitte < Math.min(...t) - 1 || mitte > Math.max(...t) + 1) fehlt.push(`${z}: ${mitte.toFixed(1)} °C passt nicht zu ${t}`);
}
if (Math.round(licht(200)) !== 1 || licht(1000) !== 0) fehlt.push("Restlicht: 1 % bei 200 m und nichts ab 1.000 m erwartet");
if (process.argv.includes("--pruefen")) { if (html !== vorher) fehlt.push("index.html weicht von data.js ab"); } else if (html !== vorher) writeFileSync(datei, html);
if (fehlt.length) { console.error(fehlt.join("\n")); process.exit(1); }
console.log(`${emotionTree.length} Gefühle, ${Object.keys(info).length} Fakten stimmen überein`);
