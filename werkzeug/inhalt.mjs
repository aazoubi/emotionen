/* Schreibt die Texte aus data.js in index.html (zwischen <!-- inhalt:x --> und <!-- /inhalt:x -->), damit sie
   ohne JavaScript lesbar sind. Kein Build-Schritt: nur nach einer Änderung an data.js laufen lassen.
   node werkzeug/inhalt.mjs            schreibt
   node werkzeug/inhalt.mjs --pruefen  meldet Abweichungen und Lücken, ändert nichts
   node werkzeug/inhalt.mjs --vorschau schreibt vorschau.html (nicht versioniert) mit den Versen, egal wie der Schalter steht;
                                       mit --sabry auch die Körperorte nach seiner Karte */
import { readFileSync, writeFileSync } from "node:fs";
import { druck, licht, temperatur } from "../js/regie.js";
import { GEFUEHLE } from "../js/shader.js";

const wurzel = new URL("../", import.meta.url);
globalThis.window = {};
new Function(readFileSync(new URL("data.js", wurzel), "utf8"))();
const { info, emotionTree, SHOW_EVIDENCE, BODY_PLACES } = window.OCEAN_DATA;
const vorschau = process.argv.includes("--vorschau");
const mitVersen = SHOW_EVIDENCE || vorschau, nachSabry = BODY_PLACES === "sabry" || (vorschau && process.argv.includes("--sabry"));
const belege = JSON.parse(readFileSync(new URL("belege/evidence.json", wurzel), "utf8"));
const beleg = Object.fromEntries(belege.feelings.map((f) => [f.id, f]));
// Seine Karte kennt mehr Orte als unsere drei; der Stamm liegt zwischen Bauch und Brust und zählt hier zur Brust
const ORTE = { face: "face_neck", chest: "chest", trunk: "chest", belly: "abdomen" };
if (nachSabry) for (const e of emotionTree) e.bodyRegion = ORTE[beleg[e.id]?.sabry.place?.region] ?? e.bodyRegion;

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const ZONEN = [
  ["epi", "Sunlight zone", "0 to 200 m", "zone-epi"], ["meso", "Twilight zone", "200 to 1,000 m", "zone-meso"], ["bathy", "Midnight zone", "1,000 to 4,000 m", "zone-bathy"],
  ["abysso", "Abyssal plain", "4,000 to 6,000 m", "zone-abysso"], ["roots", "Hadal zone", "6,000 to 10,935 m", "zone-hadal"],
];
const REGIONEN = [["face_neck", "Face and neck"], ["chest", "Chest"], ["abdomen", "Belly"]];
const werte = (liste) => `<dl>${liste.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>`;
const link = (e) => `<a href="#${e.id}" data-gefuehl="${e.id}"><span class="w-name">${e.name}</span></a>`;

/** Ein Vers mit allem, was dazugehört. Text und Fußnoten der Übersetzung bleiben unverändert (Bedingung von QuranEnc). */
const datum = (s) => new Date(`${s}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const quelle = (q) => {
  if (q.type !== "sabry") return `<a href="${q.url}">${esc(q.author)}, ${esc(q.title)}, ${esc(q.locator)}</a>`;
  const video = q.title.match(/\(video, ([\d-]+)\)/); // die Titel sind arabisch, auf der Seite ist nur der Vers arabisch
  return `<a href="${q.url}">Amin Sabry, ${video ? `video of ${datum(video[1])}, ${esc(q.locator.replace("–", " to "))}` : "article"}</a>`;
};
/** Pausenzeichen stehen bei Tanzil als eigenes Wort. Sie bleiben beim Wort davor (۞ beim Wort danach), sonst beginnt eine Zeile
    mit ihnen. Nur eine Hülle ohne Umbruch: der Text selbst bleibt Zeichen für Zeichen der von Tanzil, auch beim Kopieren. */
const mitZeichen = (s) => s.replace(/(?:\u06de )?[^ ]+(?: [\u06d6-\u06dc\u06e9]+)*/g, (w) => (w.includes(" ") ? `<span class="halt">${w}</span>` : w));
const vers = (e) => {
  const b = mitVersen && beleg[e.id];
  if (!b?.verse || b.review === "pending") return "";
  const v = b.verse, noten = (v.footnotes ?? "").split("\n").filter(Boolean);
  const klein = (s) => esc(s).replace(/ﷺ/g, '<span class="segen">ﷺ</span>');
  return `<section class="beleg" data-stelle="${v.surah}:${v.ayah}"><blockquote class="vers" lang="ar" dir="rtl" cite="https://tanzil.net/#${v.surah}:${v.ayah}">${mitZeichen(v.arabic)}</blockquote><p class="bedeutung">${esc(v.english)}</p>${noten.map((n) => `<p class="fussnote">${klein(n)}</p>`).join("")}<p class="stelle">Qur’an, ${esc(v.surahName)} ${v.surah}:${v.ayah}</p><p class="warum">${klein(b.why)}</p>${b.context ? `<p class="warum">${klein(b.context)}</p>` : ""}<p class="quelle">Linked to this feeling after ${quelle(b.source)}. No scholar has reviewed the choice yet.</p></section>`;
};
const nachweis = mitVersen ? `<p>The verses are from the Qur’an. That a verse stands beside a feeling follows the source named under it, Amin Sabry or a classical commentary; no scholar has reviewed the selection yet. For some feelings a verse is held back until one has. How the water moves is our own reading and has no source.</p>
<p>Arabic text: <a href="https://tanzil.net">Tanzil Project</a>. English meaning: Saheeh International, Noor International Center, <a href="${belege.meta.english.url}">QuranEnc.com</a>, version ${belege.meta.english.version}. Typeface of the verses: Amiri Quran, <a href="schrift/OFL-AmiriQuran.txt">SIL Open Font License</a>.</p>` : "";
const orte = nachSabry ? "<p>The places in the body follow Amin Sabry’s map wherever it names one. He puts compassion in the trunk of the tree; here it stands with the chest.</p>" : "";

const bloecke = {
  wahl: ZONEN.map(([z, , tiefe]) => `<li><span class="wahl-tiefe">${tiefe}</span><ul>${emotionTree.filter((e) => e.zone === z).map((e) => `<li>${link(e)}</li>`).join("")}</ul></li>`).join("\n"),
  liste: emotionTree.map((e) => {
    const [, name, tiefe] = ZONEN.find(([z]) => z === e.zone);
    return `<article id="${e.id}" data-zone="${e.zone}"><h3 class="g-name">${e.name}</h3><p class="g-text">${esc(e.text)}</p><p class="g-ort">${name}, ${tiefe}. How the water moves: ${esc(e.motion)}.</p>${e.sea ? `<p class="g-fakt">${esc(e.sea)}</p>` : ""}${vers(e)}</article>`;
  }).join("\n"),
  koerper: REGIONEN.map(([r, name]) => `<li data-region="${r}"><h3><button type="button" aria-pressed="false">${name}</button></h3><p>${emotionTree.filter((e) => e.bodyRegion === r).map((e) => `<a href="#${e.id}" data-gefuehl="${e.id}">${e.name}</a>`).join(", ")}</p></li>`).join("\n"),
  nachweis: orte + nachweis,
  zonen: ZONEN.map(([z, name, , k]) => {
    const zone = info[k], tiere = Object.entries(info).filter(([key, t]) => !key.startsWith("zone-") && t.meta === name);
    return `<section popover id="about-${z}" class="blatt" aria-labelledby="about-${z}-title">
<button type="button" class="blatt-zu" popovertarget="about-${z}" popovertargetaction="hide">Close</button>
<h2 id="about-${z}-title">${esc(zone.title)}</h2><p>${esc(zone.body)}</p>${werte(zone.stats)}
${tiere.map(([, t]) => `<article><h3>${esc(t.title)}</h3><p>${esc(t.body)}</p>${werte(t.stats)}</article>`).join("\n")}
</section>`;
  }).join("\n"),
};

const datei = new URL("index.html", wurzel);
let html = readFileSync(datei, "utf8");
const vorher = html;
const fehlt = [];
for (const f of belege.feelings) if (f.verse && mitZeichen(f.verse.arabic).replace(/<[^>]+>/g, "") !== f.verse.arabic) fehlt.push(`${f.id}: der Vers ist nicht mehr der von Tanzil`);
for (const [name, text] of Object.entries(bloecke)) {
  const muster = new RegExp(`(<!-- inhalt:${name} -->)[\\s\\S]*?(<!-- /inhalt:${name} -->)`);
  if (!muster.test(html)) fehlt.push(`Marke inhalt:${name} fehlt in index.html`);
  html = html.replace(muster, (_, a, b) => `${a}\n${text}\n${b}`);
}
for (const e of emotionTree) if (!GEFUEHLE.includes(e.id)) fehlt.push(`${e.id} hat keinen Zustand in js/shader.js`);
if (GEFUEHLE.length !== emotionTree.length) fehlt.push(`${GEFUEHLE.length} Zustände, ${emotionTree.length} Gefühle`);
const zonen = Object.values(info).filter((t) => !ZONEN.some(([, n]) => n === t.meta) && t.meta !== "Zone");
if (zonen.length) fehlt.push(`ohne Zone: ${zonen.map((t) => t.title).join(", ")}`);
// Tiefen der Abschnitte gegen die Zonen, Kurven des Tiefenmessers gegen die Angaben in data.js
const zahlen = (s) => (s.replace(/,/g, "").replace(/−/g, "-").match(/\d+/g) ?? []).map(Number);
for (const [, id, z, von, bis] of html.matchAll(/<section id="([^"]+)" data-zone="([^"]+)" data-von="([\d.]+)" data-bis="([\d.]+)"/g)) {
  const [a, b] = zahlen(ZONEN.find(([k]) => k === z)[2]), auf = +von > +bis;
  if (!auf && (+von < a || +bis > b)) fehlt.push(`${id}: ${von} bis ${bis} m liegt nicht in ${a} bis ${b} m`);
}
for (const [z, , tiefe, k] of ZONEN) {
  const [a, b] = zahlen(tiefe), wert = (name) => { const text = info[k].stats.find(([n]) => n === name)[1]; return text.startsWith("up to") ? [0, ...zahlen(text)] : zahlen(text); };
  const [p0, p1] = wert("Pressure");
  if (z !== "roots" && (Math.abs(druck(a) - p0) > 1 || Math.abs(druck(b) - p1) > 1)) fehlt.push(`${z}: Druck ${druck(a)} bis ${druck(b)} bar statt ${p0} bis ${p1}`);
  const t = wert("Temperature"), mitte = temperatur((a + b) / 2);
  if (mitte < Math.min(...t) - 1 || mitte > Math.max(...t) + 1) fehlt.push(`${z}: ${mitte.toFixed(1)} °C passt nicht zu ${t}`);
}
if (Math.round(licht(200)) !== 1 || licht(1000) !== 0) fehlt.push("Restlicht: 1 % bei 200 m und nichts ab 1.000 m erwartet");
for (const e of emotionTree) if (!(e.id in beleg)) fehlt.push(`${e.id} fehlt in belege/evidence.json`);
if (vorschau) writeFileSync(new URL("vorschau.html", wurzel), html);
else if (process.argv.includes("--pruefen")) { if (html !== vorher) fehlt.push("index.html weicht von data.js ab"); } else if (html !== vorher) writeFileSync(datei, html);
if (fehlt.length) { console.error(fehlt.join("\n")); process.exit(1); }
console.log(`${emotionTree.length} Gefühle, ${Object.keys(info).length} Fakten stimmen überein`);
