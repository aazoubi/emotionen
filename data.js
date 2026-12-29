/* Aufbau der Seite, für alle Sprachen gleich. Die Texte stehen in sprache/<code>.js, die Verse in belege/evidence.json.
   Nach einer Änderung `node werkzeug/inhalt.mjs` laufen lassen, es schreibt die Seiten aller Sprachen. */

/** Verse aus belege/evidence.json neben den Gefühlen (Ahmad, 23.12.2026). Einträge mit review: "pending" bleiben verborgen.
    false: kein Vers auf keiner Seite, und bauen.sh lässt die Koranschrift weg. */
export const SHOW_EVIDENCE = true;
/** Orte im Körper: "sabry" = seine Karte (sabry.place in belege/evidence.json), wo sie einen nennt, sonst region von hier. "eigene" = nur von hier. */
export const BODY_PLACES = "sabry";

/** Sprachen: Adresse, Schreibrichtung, Zahlen und Daten, Name in der eigenen Sprache */
export const SPRACHEN = [
  { code: "en", pfad: "/", dir: "ltr", zahlen: "en-US", tag: "en-GB", og: "en_US", name: "English" },
  { code: "de", pfad: "/de/", dir: "ltr", zahlen: "de-DE", tag: "de-DE", og: "de_DE", name: "Deutsch" },
  { code: "ar", pfad: "/ar/", dir: "rtl", zahlen: "ar-EG", tag: "ar-EG", og: "ar_AR", name: "العربية" },
  { code: "pl", pfad: "/pl/", dir: "ltr", zahlen: "pl-PL", tag: "pl-PL", og: "pl_PL", name: "Polski" },
  { code: "tr", pfad: "/tr/", dir: "ltr", zahlen: "tr-TR", tag: "tr-TR", og: "tr_TR", name: "Türkçe" },
];

/** Von oben nach unten. Genau ein Gefühl trägt jede Zone (AGENTS.md › Nordstern): das Kapitel. */
export const ZONEN = [
  { id: "epi", kapitel: "lightness" },
  { id: "meso", kapitel: "stillness" },
  { id: "bathy", kapitel: "loneliness" },
  { id: "abysso", kapitel: "awe" },
  { id: "roots", kapitel: "comfort" },
];

/** Tiere und die Zone, in deren Blatt sie stehen */
export const TIERE = { sardines: "epi", turtle: "epi", coral: "epi", whale: "meso", siphonophore: "meso", lanternfish: "meso", angler: "bathy", atolla: "bathy", vampire: "bathy", dumbo: "abysso", vent: "abysso", tubeworm: "abysso", ctenophore: "bathy", seacucumber: "abysso", snailfish: "roots", amphipod: "roots" };

/** Die 24 Gefühle. Reihenfolge = GEFUEHLE in js/shader.js, id = Anker in allen Sprachen (/#grief, /de/#grief).
    region: face_neck | chest | abdomen, poetisch, nicht medizinisch. */
export const GEFUEHLE = [
  { id: "lightness", zone: "epi", region: "chest" },
  { id: "curiosity", zone: "epi", region: "face_neck" },
  { id: "joy", zone: "epi", region: "face_neck" },
  { id: "playfulness", zone: "epi", region: "face_neck" },
  { id: "excitement", zone: "epi", region: "chest" },
  { id: "stillness", zone: "meso", region: "chest" },
  { id: "shame", zone: "meso", region: "face_neck" },
  { id: "melancholy", zone: "meso", region: "chest" },
  { id: "longing", zone: "meso", region: "chest" },
  { id: "love", zone: "meso", region: "chest" },
  { id: "compassion", zone: "meso", region: "chest" },
  { id: "belonging", zone: "meso", region: "chest" },
  { id: "loneliness", zone: "bathy", region: "chest" },
  { id: "grief", zone: "bathy", region: "chest" },
  { id: "pain", zone: "bathy", region: "chest" },
  { id: "shock", zone: "bathy", region: "face_neck" },
  { id: "anxiety", zone: "bathy", region: "abdomen" },
  { id: "anger", zone: "bathy", region: "abdomen" },
  { id: "awe", zone: "abysso", region: "abdomen" },
  { id: "wonder", zone: "abysso", region: "face_neck" },
  { id: "humility", zone: "abysso", region: "abdomen" },
  { id: "gratitude", zone: "abysso", region: "chest" },
  { id: "trust", zone: "abysso", region: "chest" },
  { id: "comfort", zone: "roots", region: "abdomen" },
];
