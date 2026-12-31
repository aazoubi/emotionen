#!/usr/bin/env node
/**
 * Prüft evidence.json gegen die Quellen im Netz. Aufruf: node belege/pruefen.mjs
 *
 *   Arabisch   zeichengenau gegen Tanzil (Uthmani), dazu die Buchstaben gegen quran.com
 *   Englisch   zeichengenau gegen QuranEnc (Saheeh International) mit Fußnoten und Version
 *   Deutsch    ebenso (Bubenheim und Elias, dieselbe Ausgabe wie bei Athar)
 *   Türkisch   ebenso (Ali Özek und andere, dieselbe Ausgabe wie bei Athar)
 *   Polnisch   Buchstabe für Buchstabe gegen die polnische Wikisource (Buczacki 1858); leer nur mit Begründung
 *   Auszüge    müssen wörtlich im ganzen Vers stehen
 *   Tafsir     das Zitat muss im Kommentar zu genau diesem Vers stehen
 *   Adressen   müssen antworten
 *
 * Nicht prüfbar: ob Amin Sabry im Video das Gesagte sagt. Dafür die Zeitmarke anhören.
 * Eine Abweichung oder eine Quelle, die nicht antwortet, endet mit Exit-Code 1.
 */
import { readFile } from "node:fs/promises";

const { meta, feelings } = JSON.parse(await readFile(new URL("./evidence.json", import.meta.url), "utf8"));
const TANZIL = "https://tanzil.net/pub/download/index.php?marks=true&sajdah=true&rub=false&alef=false&quranType=uthmani&outType=txt-2&agree=true";
const TAFSIR = { "ar-tafsir-ibn-kathir": 14, "ar-tafsir-al-tabari": 15, "ar-tafseer-al-saddi": 91, "ar-tafsir-al-baghawi": 94 };

let fehler = 0;
const pruefe = (ok, text) => {
  if (!ok) { console.error(`✗ ${text}`); fehler++; }
  return ok;
};
async function hole(url) {
  for (let i = 1; ; i++) {
    const r = await fetch(url, { headers: { "user-agent": "Mozilla/5.0 (belege/pruefen.mjs)" } }).catch((e) => ({ ok: false, status: e.message }));
    if (r.ok) return r;
    if (i === 3) throw new Error(`${r.status} ${url}`);
    await new Promise((f) => setTimeout(f, 1000 * i));
  }
}
const json = async (url) => (await hole(url)).json();

/** Nur die Grundbuchstaben: tanzil.net und quran.com setzen kleine Zeichen verschieden. */
const buchstaben = (s) => s.normalize("NFD").replace(/[\u0671]/g, "ا").replace(/[^\u0621-\u063a\u0641-\u064a]/g, "").replace(/ء/g, "");
const glatt = (s) => s.replace(/<[^>]+>/g, " ").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/\s+/g, " ");

const tanzil = new Map();
for (const zeile of (await (await hole(TANZIL)).text()).split("\n")) {
  const m = /^(\d+\|\d+)\|(.*)$/.exec(zeile);
  if (m) tanzil.set(m[1].replace("|", ":"), m[2]);
}
pruefe(tanzil.size === 6236, `Tanzil: ${tanzil.size} statt 6236 Verse`);

const ausgaben = (await json("https://quranenc.com/api/v1/translations/list")).translations;
for (const q of [meta.english, meta.german, meta.turkish]) {
  const ausgabe = ausgaben.find((t) => t.key === q.key);
  pruefe(ausgabe?.version === q.version, `QuranEnc ${q.key}: Version ${ausgabe?.version}, hier steht ${q.version}`);
}

const nurBuchstaben = (s) => s.replace(/[^\p{L}]/gu, "");
const buczacki = nurBuchstaben((await json(`https://pl.wikisource.org/w/api.php?${new URLSearchParams({ action: "parse", format: "json", formatversion: "2", prop: "text", page: "Koran (tłum. Buczacki, 1858)/całość" })}`)).parse.text
  .replace(/<sup[^>]*class="reference"[\s\S]*?<\/sup>/g, "").replace(/<span class="n0kh"[\s\S]*?<\/span>/g, "").replace(/<[^>]+>|&#?\w+;/g, " "));

pruefe(feelings.length === 24 && new Set(feelings.map((f) => f.id)).size === 24, "Es müssen 24 verschiedene Gefühle sein");

const adressen = new Set([meta.arabic.url, meta.arabic.licence, meta.english.url, meta.german.url, meta.turkish.url, meta.polish.url]);
for (const f of feelings) {
  // Sabrys Seite wird nicht automatisch aufgerufen (seine Bedingungen vom 28.12.2026)
  if (!f.verse) {
    pruefe(f.reason && !f.source, `${f.id}: ohne Vers braucht es einen Grund und keine Quelle`);
    continue;
  }
  const v = f.verse;
  const stelle = `${v.surah}:${v.ayah}`;
  const name = `${f.id} ${stelle}`;

  pruefe(v.arabic === tanzil.get(stelle), `${name}: Arabisch weicht von Tanzil ab`);
  const zweite = (await json(`https://api.quran.com/api/v4/quran/verses/uthmani?verse_key=${stelle}`)).verses[0].text_uthmani;
  pruefe(buchstaben(v.arabic) === buchstaben(zweite), `${name}: Buchstaben weichen von quran.com ab`);

  const en = (await json(`https://quranenc.com/api/v1/translation/aya/${meta.english.key}/${v.surah}/${v.ayah}`)).result;
  pruefe(v.english === en.translation, `${name}: Englisch weicht von QuranEnc ab`);
  pruefe((v.footnotes ?? "") === (en.footnotes ?? ""), `${name}: Fußnoten weichen von QuranEnc ab`);

  const de = (await json(`https://quranenc.com/api/v1/translation/aya/${meta.german.key}/${v.surah}/${v.ayah}`)).result;
  pruefe(v.german === de.translation, `${name}: Deutsch weicht von QuranEnc ab`);
  pruefe((v.germanFootnotes ?? "") === (de.footnotes ?? ""), `${name}: deutsche Fußnoten weichen von QuranEnc ab`);

  const tr = (await json(`https://quranenc.com/api/v1/translation/aya/${meta.turkish.key}/${v.surah}/${v.ayah}`)).result;
  pruefe(v.turkish === tr.translation, `${name}: Türkisch weicht von QuranEnc ab`);
  pruefe((v.turkishFootnotes ?? "") === (tr.footnotes ?? ""), `${name}: türkische Fußnoten weichen von QuranEnc ab`);
  pruefe(v.polish ? buczacki.includes(nurBuchstaben(v.polish)) : v.polishNote, `${name}: Polnisch steht so nicht bei Buczacki`);

  if (v.excerpt) pruefe(v.arabic.includes(v.excerpt.arabic) && v.english.includes(v.excerpt.english), `${name}: Auszug steht nicht wörtlich im Vers`);
  pruefe(f.why && f.context && ["high", "medium", "low"].includes(f.confidence), `${name}: why, context oder confidence fehlt`);
  pruefe(f.source.type !== "sabry" || f.sabry.verse === stelle, `${name}: Quelle Sabry, aber sein Vers ist ${f.sabry.verse}`);

  for (const q of [f.source, ...(f.support ?? [])]) {
    adressen.add(q.url);
    if (q.type !== "tafsir") continue;
    const id = TAFSIR[q.url.split("/").pop()];
    const text = (await json(`https://api.quran.com/api/v4/tafsirs/${id}/by_ayah/${stelle}`)).tafsir.text;
    pruefe(q.url.includes(`/${stelle}/`) && glatt(text).includes(q.quote), `${name}: Zitat steht nicht bei ${q.author}`);
  }
}

for (const url of [...adressen].filter((u) => !new URL(u).hostname.endsWith("aminsabry.net"))) {
  const video = /[?&]v=([\w-]+)/.exec(url)?.[1];
  // YouTube antwortet auch bei gelöschten Videos mit 200, oEmbed nicht.
  await hole(video ? `https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=${video}` : url).catch((e) => pruefe(false, e.message));
}

if (fehler) {
  console.error(`\n${fehler} Fehler`);
  process.exit(1);
}
console.log(`✓ ${feelings.filter((f) => f.verse).length} Verse stimmen mit Tanzil, quran.com und QuranEnc (Englisch ${meta.english.version}, Deutsch ${meta.german.version}, Türkisch ${meta.turkish.version}) und Buczacki überein, ${adressen.size} Adressen antworten`);
