# What stays when the light goes?

https://emotion.zoubicloud.com, nur auf Englisch. Code, Kommentare und Notizen bleiben deutsch.

Ein Ozean aus einem einzigen Schwarm von 80.896 Tropfen (Telefon 46.080). Man taucht von der Wasserlinie bis ins
Challenger-Tief (10.935 m), und dieselben Tropfen sind nacheinander Dünung, Baum, Sardinen, Qualle, Pottwal,
Staatsqualle, Anglerfisch, Schwarzer Raucher, Wurzeln und am Ende ein Mensch.

Gefühle werden nicht abgebildet, sie sind Zustände des Wassers: Jedes der 24 Gefühle in `data.js` ist eine Art, wie
sich das Wasser bewegt. Hand und Zeiger verdrängen das Wasser wirklich (kleine Strömungsrechnung), in der Dunkelheit
leuchtet Plankton auf Berührung, wer stillhält, beruhigt es.

Es ist ein einziger Baum: Seine Wurzeln verlassen den Stamm an der Wasserlinie und laufen durch alle Zonen bis zum Grund.
Blätter fallen, sinken an ihnen hinab, und jedes der 24 Gefühle ist ein Blatt, das auf seiner Tiefe hängen geblieben ist.

Der Gedanke, Gefühle als Baum zu erzählen, stammt von Amin Sabrys „Shajarat al-Masha’ir“ (The Tree of Feelings).

```bash
python3 -m http.server 8765
```

Dann http://localhost:8765 öffnen. Kein Build, keine Abhängigkeiten, keine Anfragen nach außen.
Ein Gefühl lässt sich direkt verlinken, zum Beispiel `/#grief`.

Nach einer Änderung an `data.js` die Texte in die Seite schreiben (Node, sonst nichts):

```bash
node werkzeug/inhalt.mjs
```

`node werkzeug/inhalt.mjs --pruefen` ändert nichts und meldet Abweichungen, auch bei Tiefen, Druck und Temperatur.

## Koranverse, noch nicht eingeschaltet

`belege/evidence.json` enthält zu 20 Gefühlen einen Vers mit Quelle, `belege/PRUEFLISTE.md` erklärt die Auswahl. Solange
`SHOW_EVIDENCE` in `data.js` auf `false` steht, kommt nichts davon in die Seite. Ansehen, ohne etwas umzuschalten:

```bash
node werkzeug/inhalt.mjs --vorschau
```

schreibt `vorschau.html` (nicht versioniert), mit `--sabry` auch die Körperorte nach Sabrys Karte (`BODY_PLACES`).
Einschalten: Schalter in `data.js` umlegen, `node werkzeug/inhalt.mjs`, `werkzeug/bauen.sh`.

## Veröffentlichen

```bash
werkzeug/bauen.sh
```

legt genau die öffentlichen Dateien nach `dist/` (nicht versioniert), gedacht für Cloudflare Pages. Skripte, Stil, Schrift und
Bilder liegen dort unter `a/<Prüfsumme>/` und dürfen ein Jahr im Cache bleiben, alles andere wird bei jedem Aufruf geprüft.
Regeln für Cache, CSP und die übrigen Kopfzeilen: `_headers`.

## Herkunft und Lizenzen

- Alle Formen (Baum, Tiere, Mensch, Raucher) sind im Browser gerechnet, `js/formen.js`. Keine fremden Modelle, Fotos oder Texturen.
- `bilder/*.webp`, `preview.jpg`: eigene Aufnahmen dieser Seite; die Bilder erscheinen nur ohne WebGL2 oder JavaScript.
- `icon.svg`, `apple-touch-icon.png`: eigene Zeichnung.
- Rosarivo, © 2011 UGR Design (Pablo Ugerman), SIL Open Font License 1.1, `schrift/OFL-Rosarivo.txt`. Unverändert und vollständig, weil der Name geschützt ist.
- Sounding, elf aus Rosarivo abgeleitete Buchstaben mit Strich, Punkt oder Halbring (Allāh), eigener Name wegen der Lizenz, `schrift/OFL-Sounding.txt`.
- Amiri Quran, © 2010–2022 The Amiri Quran Project Authors, SIL Open Font License 1.1, `schrift/OFL-AmiriQuran.txt`. Unverändert, wird nur mit den Versen ausgeliefert.
- Verse: Tanzil Project (tanzil.net, CC BY 3.0, unverändert). Englisch: Saheeh International, Noor International Center, QuranEnc.com, Version 1.1.2, unverändert mit Fußnoten.

Regeln und Dateien: `AGENTS.md`. Stand und Entscheidungen: `MEMORY.md`.
