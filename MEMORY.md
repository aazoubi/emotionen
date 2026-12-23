# MEMORY.md — Arbeitsstand & Übergabe

> Projektgedächtnis für die nächste Session. Zuerst lesen, nach jeder Session aktualisieren.
> Stand: 2026-12-23 · Branch `redesign/ozean` (von `redesign/kinematisch`), nicht gemergt · Adresse https://emotion.zoubicloud.com

## Konzept
Ahmads Auftrag: „wie die Galaxie-Seite, aber mit Ozean und Wasser, etwas Außergewöhnliches, verbunden mit Gefühlen“.
Die ganze Seite ist ein Körper Wasser aus einem Schwarm. Gefühle werden nicht dargestellt, sie sind Zustände des Wassers.
Ein Baum: Die Wurzeln laufen vom Stamm bis zum Grund und sind der Faden der Reise, die 24 Gefühle sind Blätter, die an ihnen hängen geblieben sind.
Die fünf Zonengefühle sind die Reise, alle 24 findet man an der Frage „What are you carrying today?“ (nach der Stille).

Emotionsprotokoll:
- 0 m: heller Tag, der Baum an der Wasserlinie, seine Spiegelung. Eintauchen als geteilter Blick, danach der Baum durch das Fenster der Wasseroberfläche (Snell, 48,6°)
- Sonnenzone, Leichtigkeit: blaues Licht, Lichtbündel, Sardinen, Blätter sinken mit
- Dämmerzone, Stille: eine Qualle, Atem. Dann die Frage, dann schweigend Pottwal und Staatsqualle, ohne Text
- Mitternachtszone, Einsamkeit: Schwarz, ein Licht in der Ferne kommt näher (Anglerfisch). Die Hand macht Licht
- Tiefsee-Ebene, Ehrfurcht: die Rauchsäule zuerst, ihr Ursprung zuletzt
- Hadal, Trost: Leere, die Wurzel wird wieder dick und greift in den Boden
- Epilog: dasselbe Wasser um einen Menschen herum, innen Wurzeln (Bauch), Krone (Brust), Feinstes (Gesicht). Ende im Licht unter dem Baum

## Entscheidungen
- Jacaranda-GLB (6,8 MB), three.js, GSAP und alle SVG-Tiere sind raus. Der Baum wächst per Raumbesiedelung aus Tropfen, das Laub schattiert sich selbst (Raster in `formen.js`), Böen laufen über das Wasser und erreichen dann die Krone (`boe()`).
- `data.js` bleibt Quelle, wird aber nicht mehr geladen: die Texte stehen im HTML (ohne JS lesbar).
- Der Wurzelstrang hat eigene Tropfen (die letzten Zeilen der Lagetexturen, `strangZeilen`) und keine Federn: Er wird aus dem Weg `t` gerechnet (`faser()`). `regie.js` sagt, wo er im Bild steht (`STRANG`), wie weit jede Wurzel reicht (`strecken`) und auf welcher Tiefe die 24 Blätter hängen. In der Mitternachtszone ist er dunkel und nur durch Plankton zu sehen.
- Unter der Fläche spiegelt sich der Strang an ihr (Totalreflexion). Das ist richtig und verbindet zugleich den Baum im Fenster mit seinen Wurzeln.
- Abstieg endet bei 18 m statt 30 m, damit Baum und Wurzeln im selben Maß vorbeiziehen.
- Verse sind an (Ahmad, 23.12.2026), 94:2, 12:84 und 28:25 warten verborgen auf einen Gelehrten. Körperorte nach Sabrys Karte; seinen Ort „Stamm“ haben wir der Brust zugeschlagen und sagen das auf der Seite.
- Nur Englisch (Ahmad, 23.12.2026). Die deutsch-arabische Fassung steht in 8fe0792. Schrift: nur noch Rosarivo.
- Wörter mit Absicht: Playfulness (Heiterkeit, ihr Satz ist „Swimming for the sake of swimming“), Belonging (Verbundenheit), Anxiety statt Fear („even when nothing is chasing“), Comfort (Trost).
- Anker heißen wie die englischen Wörter (`/#grief`). CSS-Klassen und Bezeichner im Code bleiben deutsch.
- Kein Ton: ohne Hörprobe war nicht zu beurteilen, ob er gut ist.
- Biolumineszenz nur als Berührungsleuchten des Planktons und bei Tieren, die sie haben. Unter etwa 500 m sonst Lampenlicht.
- Beim Aufblicken kurz unter der Fläche und zwischen 12 und 26 m blendet der Kopf kurz aus: das Wasser ist dort weder für helle noch für dunkle Schrift kontrastreich genug.

## Fallen
- `isnan()` wird vom Metal-Übersetzer weggekürzt, deshalb `kaputt()` mit Bitmuster. `pow(0, x)` nur über `hoch()`.
- `python3 -m http.server` lässt Chrome Module kurz aus dem Cache nehmen: beim Entwickeln hart neu laden.
- Im Dialog `#answer` kommt `close` verzögert, darum prüft `zu()` erneut `antwort.open`.
- Neue Form: Eintrag in `ART` (Reihenfolge = Texturebene), `BAU` in `formen.js`, Bewegung in `form()`, Bühne in `regie.js`.
- Neues Gefühl: `data.js`, `GEFUEHLE` und `gefuehl()` in `shader.js`, danach `node werkzeug/inhalt.mjs`.

## Offen
- Impressum und Datenschutzseite gibt es nirgends unter zoubicloud.com (geprüft 23.12.2026: 404, oder sie gehören zu Daftar und Athar; https://learn.zoubicloud.com/legal/ ist Ahmads Impressum, sein Text gilt aber nur für jene Seite). Deshalb nichts verlinkt, nur Ahmads Profil unter „About this page“. Entscheidung Ahmad.
- `AGENTS.md`-TODO „Kernemotion eintragen“ ist weiter offen (Ahmad).
- Echte Geräte (iPhone, Android) noch nicht geprüft, nur Chromium und WebKit auf dem Mac.

## Veröffentlichen
`werkzeug/bauen.sh`, dann `dist/` zu Cloudflare Pages. Mit den Kopfzeilen aus `_headers` geprüft (Chromium, WebKit): keine CSP-Meldung, keine Anfrage nach außen.
Ein neues Inline-Skript in `index.html` bricht die CSP: `bauen.sh` nimmt nur den Hash des ersten.
