/* Schreibt index.html und 404.html aller Sprachen (/, de/, ar/, pl/, tr/) und sitemap.xml. Alles steht danach fertig im HTML
   und ist ohne JavaScript lesbar. Quellen: werkzeug/vorlage.html und vorlage-404.html (Gerüst), sprache/*.js (Texte), data.js (Aufbau), belege/evidence.json (Verse).
   node werkzeug/inhalt.mjs            schreibt
   node werkzeug/inhalt.mjs --pruefen  meldet Abweichungen, Lücken in einer Sprache und Zahlen, die nicht übereinstimmen */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { BODY_PLACES, GEFUEHLE as LISTE, SHOW_EVIDENCE, SPRACHEN, TIERE, ZONEN } from "../data.js";
import { KARTE, KARTE_SPRACHEN } from "../karte.js";
import { druck, licht, temperatur } from "../js/regie.js";
import { GEFUEHLE } from "../js/shader.js";

const wurzel = new URL("../", import.meta.url), WIRT = "https://emotion.zoubicloud.com";
const lies = (pfad) => readFileSync(new URL(pfad, wurzel), "utf8");
const T = Object.fromEntries(await Promise.all(SPRACHEN.map(async ({ code }) => [code, (await import(`../sprache/${code}.js`)).default])));
const belege = JSON.parse(lies("belege/evidence.json"));
const beleg = Object.fromEntries(belege.feelings.map((f) => [f.id, f]));
const fehlt = [];
const NAMEN = Object.values(KARTE).flat(), BAUM = "https://www.aminsabry.net/%d8%b4%d8%ac%d8%b1%d8%a9-%d8%a7%d9%84%d9%85%d8%b4%d8%a7%d8%b9%d8%b1/";

// Seine Karte kennt mehr Orte als unsere drei; der Stamm liegt zwischen Bauch und Brust und zählt hier zur Brust
const ORTE = { face: "face_neck", chest: "chest", trunk: "chest", belly: "abdomen" };
const region = (e) => (BODY_PLACES === "sabry" && ORTE[beleg[e.id]?.sabry.place?.region]) || e.region;
const gezeigt = (id) => SHOW_EVIDENCE && beleg[id]?.verse && beleg[id].review !== "pending";
/** Pausenzeichen stehen bei Tanzil als eigenes Wort. Sie bleiben beim Wort davor (۞ beim Wort danach), sonst beginnt eine Zeile
    mit ihnen. Nur eine Hülle ohne Umbruch: der Text selbst bleibt Zeichen für Zeichen der von Tanzil, auch beim Kopieren. */
const mitZeichen = (s) => s.replace(/(?:\u06de )?[^ ]+(?: [\u06d6-\u06dc\u06e9]+)*/g, (w) => (w.includes(" ") ? `<span class="halt">${w}</span>` : w));

/** Zahl und Einheit bleiben in einer Zeile */
const einheit = (s) => s.replace(/(\p{Nd}) (?=(?:m|%|°C|bar|bara|barı|م|بار|°م)(?![\p{L}\p{N}]))/gu, "$1\u00a0");
const esc = (s) => einheit(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const attr = (s) => esc(s).replace(/"/g, "&quot;");
const fuelle = (s, werte) => s.replace(/\{(\w+)\}/g, (_, k) => { if (!(k in werte)) fehlt.push(`{${k}} ohne Wert in „${s}“`); return werte[k]; });
/** Arabisch: Zahlen wie im Englischen geschrieben, hier in arabisch-indische Ziffern gesetzt, „~“ als Wort */
const ziffern = (s) => s.replace(/~\s?/g, "نحو ").replace(/\d[\d,]*(?:\.\d+)?/g, (z) => z.replace(/,/g, "٬").replace(".", "٫").replace(/\d/g, (d) => String.fromCharCode(0x660 + +d)));

const segen = (s) => esc(s).replace(/ﷺ/g, '<span class="segen">ﷺ</span>');

function seiten(sp) {
  const t = T[sp.code], ar = sp.code === "ar", z = ar ? ziffern : (s) => s, x = (s) => esc(z(s)), { ui } = t;
  const datum = (s) => new Date(`${s}T12:00:00Z`).toLocaleDateString(sp.tag, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const werte = (liste) => `<dl>${liste.map(([k, v]) => `<div><dt>${x(k)}</dt><dd>${x(v)}</dd></div>`).join("")}</dl>`;
  const link = (url, text) => `<a href="${attr(url)}">${esc(text)}</a>`;
  const zeit = (s) => z(s.replace(/^0:0?/, ar ? "0:" : "0:"));
  const quelle = (q, stelle) => {
    if (q.type !== "sabry") {
      const [autor, werk] = t.tafsir?.[q.author] ?? [q.author, q.title];
      return link(q.url, ar ? `${autor}، ${werk}، ${z(fuelle(t.quelle.zu, { stelle: stelle.split(":")[1] }))}` : `${autor}, ${werk}, ${fuelle(t.quelle.zu, { stelle })}`);
    }
    const [, tag] = q.title.match(/\(video, ([\d-]+)\)/), [von, bis] = q.locator.split("–");
    return link(q.url, fuelle(t.quelle.sabry, { titel: q.title.replace(/ \(video.*/, "").replace(/ \| [A-Z].*/, ""), datum: datum(tag), von: zeit(von), bis: zeit(bis) }));
  };
  const vers = (id) => {
    if (!gezeigt(id)) return "";
    const b = beleg[id], v = b.verse, stelle = `${v.surah}:${v.ayah}`, noten = ({ en: v.footnotes, de: v.germanFootnotes, tr: v.turkishFootnotes }[sp.code] ?? "").split("\n").filter(Boolean);
    const sinn = { en: v.english, de: v.german, pl: v.polish, tr: v.turkish }[sp.code];
    const orte = { sure: t.suren?.[v.surah] ?? v.surahName, stelle, aya: v.ayah };
    const gruende = sp.code === "en" ? [b.why, b.context] : [t.warum[id]];
    return `<section class="beleg" data-stelle="${attr(z(ar ? fuelle(t.quelle.stelle, orte) : fuelle(ui.vers, { stelle })))}"><blockquote class="vers" lang="ar" dir="rtl" cite="https://tanzil.net/#${stelle}">${mitZeichen(v.arabic)}</blockquote>${sinn ? `<p class="bedeutung">${esc(sinn)}</p>${noten.map((n) => `<p class="fussnote">${segen(n)}</p>`).join("")}` : ""}<p class="stelle">${x(fuelle(t.quelle.stelle, orte))}</p>${gruende.map((g) => `<p class="warum">${segen(z(g))}</p>`).join("")}<p class="quelle">${fuelle(esc(t.quelle.satz), { quelle: quelle(b.source, stelle) })}</p></section>`;
  };
  const kapitel = (id) => {
    const k = t.kapitel[id], gefuehl = ZONEN.find((q) => q.id === id).kapitel, nr = GEFUEHLE.indexOf(gefuehl) + 1;
    return `      <div class="kapitel" data-ruhig>
        <h2 data-wort="${nr}">${x(t.gefuehle[gefuehl].name)}</h2>
        <p data-wort="${nr}">${x(k.satz)}</p>${k.fakt ? `\n        <p class="fakt">${x(k.fakt)}${k.dazu ? ` <span class="nur-wasser">${x(k.dazu)}</span>` : ""}</p>` : ""}
        <button type="button" class="wie-link" popovertarget="about-${id}">${x(k.mehr)}</button>
      </div>`;
  };
  const anker = (e, inhalt) => `<a href="#${e.id}" data-gefuehl="${e.id}">${inhalt}</a>`;
  const ofl = (datei) => link(`/schrift/${datei}`, t.ofl);
  const sprachen = `<ul class="sprachen" aria-label="${attr(ui.sprachen)}">${SPRACHEN.map((q) => `<li>${q === sp ? `<span lang="${q.code}" aria-current="true">${q.name}</span>` : `<a href="${q.pfad}" lang="${q.code}" hreflang="${q.code}" dir="${q.dir}">${q.name}</a>`}</li>`).join("")}</ul>`;
  const hand = ar ? ["Lateef (SIL)", "OFL-Lateef.txt"] : ["Bad Script", "OFL-BadScript.txt"], text = ar ? ["Amiri", "OFL-Amiri.txt"] : ["Rosarivo", "OFL-Rosarivo.txt"];
  const ausgabe = belege.meta[{ de: "german", pl: "polish", tr: "turkish" }[sp.code] ?? "english"], profil = ["en", "de", "ar"].includes(sp.code) ? sp.code : "en";
  const ueber = [...t.ueber.map(esc), ...(BODY_PLACES === "sabry" ? [esc(t.ueberOrte)] : []),
    ...(SHOW_EVIDENCE ? t.ueberVerse.map((s) => fuelle(esc(s), { tanzil: link("https://tanzil.net", "Tanzil Project"), quranenc: link(ausgabe.url, ausgabe.source), version: ausgabe.version, ofl: ofl("OFL-AmiriQuran.txt") })) : []),
    ...t.ueberSchluss.map((s) => fuelle(esc(s), { hand: link(`/schrift/${hand[1]}`, hand[0]), text: link(`/schrift/${text[1]}`, text[0]), ofl: t.ofl, ahmad: link("https://profile.zoubicloud.com/" + profil, t.ahmad ?? "Ahmad Al Zoubi") }))];
  const bis = (id) => t.zonen[id].tiefe.match(/\d[\d.,]*(?:\u00a0\d{3})*/g).at(-1);
  const zahl = new Intl.NumberFormat(sp.zahlen);
  const bloecke = {
    sprachlinks: [...SPRACHEN.map((q) => `  <link rel="alternate" hreflang="${q.code}" href="${WIRT}${q.pfad}">`), `  <link rel="alternate" hreflang="x-default" href="${WIRT}/">`].join("\n"),
    schriften: (ar ? ["tiefenhand.woff2", "amiri.woff2"] : ["badscript.woff2", "rosarivo.woff2", ...(sp.code === "pl" || sp.code === "tr" ? ["nachbarn.woff2"] : [])]).map((f) => `  <link rel="preload" href="/schrift/${f}" as="font" type="font/woff2" crossorigin>`).join("\n"),
    sprachen,
    tiefen: [["surface", ui.wasserlinie, `0 ${ar ? "م" : "m"}`], ["sunlight", "epi"], ["twilight", "meso"], ["midnight", "bathy"], ["abyss", "abysso"], ["trench", "roots"], ["floor", ui.challenger, `${bis("roots")} ${ar ? "م" : "m"}`], ["body", ui.wiederOben]]
      .map(([a, n, m]) => `      <li><a href="#${a}">${x(t.zonen[n]?.name ?? n)}${m || t.zonen[n] ? `<span>${x(m ?? fuelle(ui.bisTiefe, { n: bis(n) }))}</span>` : ""}</a></li>`).join("\n"),
    ...Object.fromEntries(ZONEN.map((q) => [`kapitel.${q.id}`, kapitel(q.id)])),
    schluss: `        <h2 data-ruhig data-wort="24">${x(ui.schluss.join(" "))}</h2>`,
    koerperDazu: ui.koerperDazu ? `          <p>${x(ui.koerperDazu)}</p>` : "",
    wahl: ZONEN.map((q) => `<li><span class="wahl-tiefe">${x(t.zonen[q.id].tiefe)}</span><ul>${LISTE.filter((e) => e.zone === q.id).map((e) => `<li>${anker(e, `<span class="w-name">${x(t.gefuehle[e.id].name)}</span>`)}</li>`).join("")}</ul></li>`).join("\n"),
    karteKnopf: x(fuelle(ui.karte, { n: String(NAMEN.length) })),
    // Heißt ein Name wie eines der 24 Gefühle, führt er zu diesem selbst, mit Satz und Vers
    karte: `    <h2 id="names-title">${x(fuelle(ui.karteTitel, { n: String(NAMEN.length) }))}</h2>
    <p>${fuelle(esc(ui.karteDazu), { quelle: link(BAUM, ui.karteQuelle) })}</p>
${Object.entries(KARTE).map(([r, namen]) => `    <h3>${x(t.regionen[r])}</h3>
    <ul class="namen">${namen.map((n) => { const name = n[2 + KARTE_SPRACHEN.indexOf(sp.code)]; return `<li><a href="#${n[1]}" data-gefuehl="${n[1]}"${name === t.gefuehle[n[1]].name ? "" : ` data-ort="${attr(t.regionen[r])}"`}>${esc(name)}</a></li>`; }).join("")}</ul>`).join("\n")}`,
    regionen: Object.entries(t.regionen).map(([r, name]) => `<li data-region="${r}"><h3><button type="button" aria-pressed="false">${x(name)}</button></h3><p>${LISTE.filter((e) => region(e) === r).map((e) => anker(e, x(t.gefuehle[e.id].name))).join(ar ? "، " : ", ")}</p></li>`).join("\n"),
    zonen: ZONEN.map(({ id }) => {
      const q = t.zonen[id];
      return `<section popover id="about-${id}" class="blatt" aria-labelledby="about-${id}-title">
<button type="button" class="blatt-zu" popovertarget="about-${id}" popovertargetaction="hide">${esc(ui.schliessen)}</button>
<h2 id="about-${id}-title">${x(q.titel)}</h2><p>${x(q.text)}</p>${werte(q.werte)}
${Object.keys(TIERE).filter((k) => TIERE[k] === id).map((k) => `<article><h3>${x(t.tiere[k].titel)}</h3><p>${x(t.tiere[k].text)}</p>${werte(t.tiere[k].werte)}</article>`).join("\n")}
</section>`;
    }).join("\n"),
    ueber: ueber.map((s) => `    <p>${ar ? s.replace(/>[^<]*<|^[^<]*|[^>]*$/g, (q) => ziffern(q)) : s}</p>`).join("\n"),
    liste: LISTE.map((e) => {
      const g = t.gefuehle[e.id], q = t.zonen[e.zone];
      return `<article id="${e.id}" data-zone="${e.zone}"><h3 class="g-name">${x(g.name)}</h3><p class="g-text">${x(g.satz)}</p><p class="g-ort">${x(`${fuelle(ui.ort, { zone: q.name, tiefe: q.tiefe })} ${fuelle(ui.bewegung, { b: g.bewegung })}`)}</p>${g.meer ? `<p class="g-fakt">${x(g.meer)}</p>` : ""}${vers(e.id)}</article>`;
    }).join("\n"),
    worte: JSON.stringify({ zahlen: sp.zahlen, m: `{n} ${ar ? "م" : "m"}`, ...Object.fromEntries(["wasserlinie", "halt", "haltKurz", "weiter", "weiterKurz", "naechstes", "licht", "keinLicht", "druck", "grad", "karteWie"].map((k) => [k, ui[k]])), kaumLicht: z(ui.kaumLicht) }).replace(/</g, "\\u003c"),
  };
  const komma = ar ? "، " : ", ";
  const einfach = { ...sp, adresse: WIRT + sp.pfad, bild: `${WIRT}/preview${sp.code === "en" ? "" : `-${sp.code}`}.jpg`, startwerte: [fuelle(ui.licht, { n: zahl.format(100) }), fuelle(ui.druck, { n: zahl.format(1) }), fuelle(ui.grad, { n: zahl.format(22) })].join(komma) };
  return ["vorlage.html", "vorlage-404.html"].map((vorlage) => lies(`werkzeug/${vorlage}`).replace(/\{\{>([\w.]+)\}\}/g, (_, k) => { if (!(k in bloecke)) fehlt.push(`Block ${k} fehlt`); return bloecke[k]; })
    .replace(/\{\{([\w.]+)\}\}/g, (_, k) => { const w = k.split(".").reduce((o, q) => o?.[q], { ...einfach, ...t }); if (typeof w !== "string") fehlt.push(`${sp.code}: ${k} fehlt`); return attr(z(String(w))); }).replace(/\n\n+(?=\s*<\/div>)/g, "\n"));
}

// ---------- Schreiben ----------
const dateien = SPRACHEN.flatMap((sp) => { const [html, verloren] = seiten(sp), ort = sp.pfad.slice(1); return [[`${ort}index.html`, html], [`${ort}404.html`, verloren]]; });
dateien.push(["sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${SPRACHEN.map((sp) => `  <url><loc>${WIRT}${sp.pfad}</loc>${SPRACHEN.map((q) => `<xhtml:link rel="alternate" hreflang="${q.code}" href="${WIRT}${q.pfad}"/>`).join("")}<xhtml:link rel="alternate" hreflang="x-default" href="${WIRT}/"/></url>`).join("\n")}
</urlset>
`]);

// ---------- Prüfen ----------
/** Alle Texte einer Sprache als [Pfad, Text] */
const blaetter = (o, pfad = "") => (typeof o === "string" ? [[pfad, o]] : Object.entries(o).flatMap(([k, v]) => blaetter(v, pfad ? `${pfad}.${k}` : k)));
const TAUSENDER = { de: /(?<=\d)\.(?=\d{3})/g, tr: /(?<=\d)\.(?=\d{3})/g, pl: /(?<=\d)\u00a0(?=\d{3})/g };
const zahlen = (s, code) => (s.replace(TAUSENDER[code] ?? /(?<=\d),(?=\d{3})/g, "").replace(/(?<=\d),(?=\d)/g, ".").match(/\d+(?:\.\d+)?/g) ?? []).map(Number).sort((a, b) => a - b).join(" ");
const EIGEN = { ar: ["ahmad", "tafsir", "suren", "ui.koerperDazu", "warum"], de: ["warum"], en: [], pl: ["tafsir", "warum"], tr: ["tafsir", "suren", "warum"] }; // was es nur in einer Sprache braucht
const en = new Map(blaetter(T.en));
for (const { code } of SPRACHEN) {
  const hier = new Map(blaetter(T[code]));
  for (const k of en.keys()) if (!hier.get(k)?.trim() && !k.startsWith("ueber")) fehlt.push(`${code}: ${k} fehlt`);
  for (const [k, s] of hier) {
    const eigen = EIGEN[code].some((q) => k === q || k.startsWith(`${q}.`));
    if (!en.has(k) && !eigen) fehlt.push(`${code}: ${k} gibt es im Englischen nicht`);
    if (en.has(k) && !k.startsWith("kopf.titel") && !k.startsWith("ui.alle") && !k.startsWith("ueber") && zahlen(s, code) !== zahlen(en.get(k), "en")) fehlt.push(`${code}: ${k} hat andere Zahlen (${zahlen(s, code)} statt ${zahlen(en.get(k), "en")})`);
    if (code === "pl" && /kibl/i.test(s)) fehlt.push(`pl: ${k} sagt „kibla“ (klingt wie Klo), richtig ist „kierunek modlitwy“`);
    if (code === "ar" ? /[a-z]{3}/i.test(s.replace(/\{\w+\}|SIL Open Font License|Amiri Quran/g, "")) : /[\u0600-\u06ff]/.test(s)) fehlt.push(`${code}: ${k} enthält fremde Schrift`);
  }
  if (code !== "en") for (const f of belege.feelings) if (f.verse && !T[code].warum[f.id]) fehlt.push(`${code}: warum.${f.id} fehlt`);
}
if (LISTE.map((e) => e.id).join() !== GEFUEHLE.join()) fehlt.push("Reihenfolge der Gefühle in data.js und js/shader.js ist verschieden");
for (const n of NAMEN) if (!GEFUEHLE.includes(n[1]) || n.length !== 2 + KARTE_SPRACHEN.length || n.some((s) => !s)) fehlt.push(`karte.js: ${n[0]} ist unvollständig`);
if (new Set(NAMEN.map((n) => n[0])).size !== NAMEN.length) fehlt.push("karte.js: ein Name steht doppelt");
for (const f of belege.feelings) {
  if (!T.en.gefuehle[f.id]) fehlt.push(`${f.id} aus evidence.json gibt es nicht`);
  if (f.verse && mitZeichen(f.verse.arabic).replace(/<[^>]+>/g, "") !== f.verse.arabic) fehlt.push(`${f.id}: der Vers ist nicht mehr der von Tanzil`);
  if (f.verse && !f.verse.german) fehlt.push(`${f.id}: deutsche Bedeutung fehlt`);
  if (f.verse && !f.verse.turkish) fehlt.push(`${f.id}: türkische Bedeutung fehlt`);
  if (f.verse && !f.verse.polish && !f.verse.polishNote) fehlt.push(`${f.id}: polnische Bedeutung fehlt ohne Grund`);
}
// Tiefen der Abschnitte gegen die Zonen, Kurven des Tiefenmessers gegen die Angaben in sprache/en.js
const feld = (s) => zahlen(s, "en").split(" ").map(Number), [html] = dateien.map(([, s]) => s);
for (const [, id, z, von, bis] of html.matchAll(/<section id="([^"]+)" data-zone="([^"]+)" data-von="([\d.]+)" data-bis="([\d.]+)"/g)) {
  const [a, b] = feld(T.en.zonen[z].tiefe);
  if (+von <= +bis && (+von < a || +bis > b)) fehlt.push(`${id}: ${von} bis ${bis} m liegt nicht in ${a} bis ${b} m`);
}
for (const { id } of ZONEN) {
  const q = T.en.zonen[id], [a, b] = feld(q.tiefe), wert = (n) => { const s = q.werte.find(([k]) => k === n)[1]; return s.startsWith("up to") ? [0, ...feld(s)] : feld(s); };
  const [p0, p1] = wert("Pressure"), t = wert("Temperature"), mitte = temperatur((a + b) / 2);
  if (id !== "roots" && (Math.abs(druck(a) - p0) > 1 || Math.abs(druck(b) - p1) > 1)) fehlt.push(`${id}: Druck ${druck(a)} bis ${druck(b)} bar statt ${p0} bis ${p1}`);
  if (mitte < Math.min(...t) - 1 || mitte > Math.max(...t) + 1) fehlt.push(`${id}: ${mitte.toFixed(1)} °C passt nicht zu ${t}`);
}
if (Math.round(licht(200)) !== 1 || licht(1000) !== 0) fehlt.push("Restlicht: 1 % bei 200 m und nichts ab 1.000 m erwartet");

const pruefen = process.argv.includes("--pruefen");
for (const [datei, s] of dateien) {
  const ziel = new URL(datei, wurzel); let alt = "";
  try { alt = readFileSync(ziel, "utf8"); } catch { mkdirSync(new URL("./", ziel), { recursive: true }); }
  if (alt === s) continue;
  if (pruefen) fehlt.push(`${datei} ist nicht auf dem Stand der Quellen`); else writeFileSync(ziel, s);
}
if (fehlt.length) { console.error([...new Set(fehlt)].join("\n")); process.exit(1); }
console.log(`${SPRACHEN.length} Sprachen, ${en.size} Texte, ${LISTE.length} Gefühle, ${LISTE.filter((e) => gezeigt(e.id)).length} Verse stimmen überein`);
