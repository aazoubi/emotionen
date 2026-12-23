# Der Baum, eine Reise in die Tiefe

Ein Ozean aus einem einzigen Schwarm von 65.536 Tropfen (Telefon 36.864). Man taucht von der Wasserlinie bis ins
Challenger-Tief (10.935 m), und dieselben Tropfen sind nacheinander Dünung, Baum, Sardinen, Qualle, Pottwal,
Staatsqualle, Anglerfisch, Schwarzer Raucher, Wurzeln und am Ende ein Mensch.

Gefühle werden nicht abgebildet, sie sind Zustände des Wassers: Jedes der 24 Gefühle in `data.js` ist eine Art, wie
sich das Wasser bewegt. Hand und Zeiger verdrängen das Wasser wirklich (kleine Strömungsrechnung), in der Dunkelheit
leuchtet Plankton auf Berührung, wer stillhält, beruhigt es.

Der Gedanke, Gefühle als Baum zu erzählen, stammt von „شجرة المشاعر“ von Amin Sabry.

```bash
python3 -m http.server 8765
```

Dann http://localhost:8765 öffnen. Kein Build, keine Abhängigkeiten, keine Anfragen nach außen.
Ein Gefühl lässt sich direkt verlinken, zum Beispiel `/#trauer`.

Nach einer Änderung an `data.js` die Texte in die Seite schreiben (Node, sonst nichts):

```bash
node werkzeug/inhalt.mjs
```

`node werkzeug/inhalt.mjs --pruefen` ändert nichts und meldet Abweichungen, auch bei Tiefen, Druck und Temperatur.

## Herkunft und Lizenzen

- Alle Formen (Baum, Tiere, Mensch, Raucher) sind im Browser gerechnet, `js/formen.js`. Keine fremden Modelle, Fotos oder Texturen.
- `bilder/*.webp`: eigene Aufnahmen dieser Seite, sie erscheinen nur ohne WebGL2 oder JavaScript.
- Rosarivo, © 2011 UGR Design (Pablo Ugerman), SIL Open Font License 1.1, `schrift/OFL-Rosarivo.txt`.
- Amiri, © 2010–2022 The Amiri Project Authors, SIL Open Font License 1.1, `schrift/OFL-Amiri.txt`. Auf die arabischen Grundzeichen gekürzt.

Regeln und Dateien: `AGENTS.md`. Stand und Entscheidungen: `MEMORY.md`.
