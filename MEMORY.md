# MEMORY.md — Arbeitsstand & Übergabe

> Projektgedächtnis für die nächste Session. Zuerst lesen, nach jeder Session aktualisieren.
> Stand: 2026-12-23 · Branch `redesign/ozean` (von `redesign/kinematisch`), nicht gemergt, nicht veröffentlicht

## Konzept
Ahmads Auftrag: „wie die Galaxie-Seite, aber mit Ozean und Wasser, etwas Außergewöhnliches, verbunden mit Gefühlen“.
Die ganze Seite ist ein Körper Wasser aus einem Schwarm. Gefühle werden nicht dargestellt, sie sind Zustände des Wassers.
Die fünf Zonengefühle sind die Reise, alle 24 findet man an der Frage „Was trägst du heute mit dir?“ (nach der Stille).

Emotionsprotokoll:
- 0 m: heller Tag, der Baum an der Wasserlinie, seine Spiegelung. Eintauchen als geteilter Blick, danach der Baum durch das Fenster der Wasseroberfläche (Snell, 48,6°)
- Sonnenzone, Leichtigkeit: blaues Licht, Lichtbündel, Sardinen, Blätter sinken mit
- Dämmerzone, Stille: eine Qualle, Atem. Dann die Frage, dann schweigend Pottwal und Staatsqualle, ohne Text
- Mitternachtszone, Einsamkeit: Schwarz, ein Licht in der Ferne kommt näher (Anglerfisch). Die Hand macht Licht
- Tiefsee-Ebene, Ehrfurcht: die Rauchsäule zuerst, ihr Ursprung zuletzt
- Hadal, Trost: Leere, dann der Strang und die Wurzeln, die halten
- Epilog: dasselbe Wasser um einen Menschen herum, innen Wurzeln (Bauch), Krone (Brust), Feinstes (Gesicht). Ende im Licht unter dem Baum

## Entscheidungen
- Jacaranda-GLB (6,8 MB), three.js, GSAP und alle SVG-Tiere sind raus. Der Baum wächst per Raumbesiedelung aus Tropfen.
- `data.js` bleibt Quelle, wird aber nicht mehr geladen: die Texte stehen im HTML (ohne JS lesbar).
- Schriften: Rosarivo + Amiri statt Fraunces, Instrument Sans, Noto Naskh. Arabisch gleich groß, rechts beginnend, nie gesperrt, nie aus Tropfen.
- Kein Ton: ohne Hörprobe war nicht zu beurteilen, ob er gut ist.
- Biolumineszenz nur als Berührungsleuchten des Planktons und bei Tieren, die sie haben. Unter etwa 500 m sonst Lampenlicht.
- Zwischen 17 und 26 m blendet der Kopf kurz aus: das Wasser ist dort weder für helle noch für dunkle Schrift kontrastreich genug.
- Neue arabische Zeilen (Frage, „الوجه والرقبة“) stammen aus dieser Session: Ahmad bitte gegenlesen.

## Fallen
- `isnan()` wird vom Metal-Übersetzer weggekürzt, deshalb `kaputt()` mit Bitmuster. `pow(0, x)` nur über `hoch()`.
- `python3 -m http.server` lässt Chrome Module kurz aus dem Cache nehmen: beim Entwickeln hart neu laden.
- Im Dialog `#antwort` kommt `close` verzögert, darum prüft `zu()` erneut `antwort.open`.
- Neue Form: Eintrag in `ART` (Reihenfolge = Texturebene), `BAU` in `formen.js`, Bewegung in `form()`, Bühne in `regie.js`.
- Neues Gefühl: `data.js`, `GEFUEHLE` und `gefuehl()` in `shader.js`, danach `node werkzeug/inhalt.mjs`.

## Offen
- Veröffentlichung: siehe unten. `AGENTS.md`-TODO „Kernemotion eintragen“ ist weiter offen (Ahmad).
- Echte Geräte (iPhone, Android) noch nicht geprüft, nur Chromium und WebKit auf dem Mac.
- Arabische Vollfassung braucht: 5 Kapitelsätze, 4 Zonenfakten, 24 Gefühlssätze, 5 Zusatzfakten, 24 Bewegungen, 5 Zonentexte, 16 Tiertexte mit Werten, Bedienung, „Über diese Seite“, eigene RTL-Seite mit gespiegelter Regie (`x` der Bühnen). Englisch dasselbe ohne Spiegelung. Von einem Menschen geschrieben, nicht maschinell.

## Veröffentlichen (noch nicht geschehen)
Statische Dateien, jeder Webserver genügt (`.js` als `text/javascript`, `.webp`, `.woff2`). `emotionen.zoubicloud.com` antwortet nicht: es fehlen Host und DNS-Eintrag.
Nicht mit ausliefern: `.git`, `.preview/`, `prompts/`, `werkzeug/`, `*.md`.
