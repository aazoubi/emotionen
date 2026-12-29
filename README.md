# What stays when the light goes?

https://emotion.zoubicloud.com, auf Englisch (`/`), Deutsch (`/de/`), Arabisch (`/ar/`), Polnisch (`/pl/`) und Türkisch (`/tr/`). Code, Kommentare und Notizen sind deutsch.

Ein Ozean aus einem einzigen Schwarm von 80.896 Tropfen (Telefon 46.080). Man taucht von der Wasserlinie bis ins
Challenger-Tief (10.935 m), und dieselben Tropfen sind nacheinander Dünung, Baum, Sardinen, Qualle, Pottwal,
Staatsqualle, Anglerfisch, Schwarzer Raucher, Wurzeln und am Ende ein Mensch.

Gefühle werden nicht abgebildet, sie sind Zustände des Wassers: Jedes der 24 Gefühle in `data.js` ist eine Art, wie
sich das Wasser bewegt. Hand und Zeiger verdrängen das Wasser wirklich (kleine Strömungsrechnung), in der Dunkelheit
leuchtet Plankton auf Berührung, wer stillhält, beruhigt es.

Es ist ein einziger Baum: Seine Wurzeln verlassen den Stamm an der Wasserlinie und laufen durch alle Zonen bis zum Grund.
Blätter fallen, sinken an ihnen hinab, und jedes der 24 Gefühle ist ein Blatt, das auf seiner Tiefe hängen geblieben ist.

Die großen Worte sind aus demselben Wasser: Tropfen sammeln sich in Schreibrichtung zur Schrift, und beim Weitergehen löst sich jedes Wort
so auf, wie sich das Wasser bei diesem Gefühl bewegt. Verse, ihre Bedeutung und kleine Texte sind davon ausgenommen.

Der Gedanke, Gefühle als Baum zu erzählen, stammt von Amin Sabrys „Shajarat al-Masha’ir“ (The Tree of Feelings).

```bash
python3 -m http.server 8765
```

Dann http://localhost:8765 öffnen. Kein Build, keine Abhängigkeiten, keine Anfragen nach außen.
Ein Gefühl lässt sich direkt verlinken, zum Beispiel `/#grief` oder `/ar/#grief`. Die Anker sind in allen Sprachen gleich.

Nach einer Änderung an `sprache/*.js`, `data.js` oder `werkzeug/vorlage*.html` die Seiten neu schreiben (Node, sonst nichts):

```bash
node werkzeug/inhalt.mjs
```

`node werkzeug/inhalt.mjs --pruefen` ändert nichts und meldet Abweichungen: fehlende Texte in einer Sprache, Zahlen, die sich zwischen den Sprachen unterscheiden, Tiefen, Druck und Temperatur.

## Koranverse

`belege/evidence.json` enthält zu 20 Gefühlen einen Vers mit Quelle, `belege/PRUEFLISTE.md` erklärt die Auswahl. Gezeigt werden 17:
Einträge mit `review: "pending"` (Leichtigkeit, Sehnsucht, Scham) bleiben verborgen, bis ein Gelehrter sie gesehen hat, und kommen
nicht nach `dist/`. Die Seite sagt offen, dass noch kein Gelehrter die Auswahl geprüft hat. Schalter für alles: `SHOW_EVIDENCE`
in `data.js`. Die Körperorte folgen Amin Sabrys Karte (`BODY_PLACES`).

## Veröffentlichen

```bash
werkzeug/bauen.sh
```

legt genau die öffentlichen Dateien nach `dist/` (nicht versioniert), gedacht für Cloudflare Pages. Skripte, Stil, Schrift und
Bilder liegen dort unter `a/<Prüfsumme>/` und dürfen ein Jahr im Cache bleiben, alles andere wird bei jedem Aufruf geprüft.
Regeln für Cache, CSP und die übrigen Kopfzeilen: `_headers`.

## Herkunft und Lizenzen

- Alle Formen (Baum, Tiere, Mensch, Raucher) sind im Browser gerechnet, `js/formen.js`. Keine fremden Modelle, Fotos oder Texturen.
- `bilder/*.webp`, `preview*.jpg`: eigene Aufnahmen dieser Seite; die Bilder erscheinen nur ohne WebGL2 oder JavaScript.
- `icon.svg`, `apple-touch-icon.png`: eigene Zeichnung.
- Rosarivo, © 2011 UGR Design (Pablo Ugerman), SIL Open Font License 1.1, `schrift/OFL-Rosarivo.txt`. Unverändert und vollständig, weil der Name geschützt ist.
- Sounding, elf aus Rosarivo abgeleitete Buchstaben mit Strich, Punkt oder Halbring (Allāh), eigener Name wegen der Lizenz, `schrift/OFL-Sounding.txt`.
- Nachbarn, 17 polnische und türkische Buchstaben, aus den Umrissen von Rosarivo gebaut, eigener Name wegen der Lizenz, `schrift/OFL-Nachbarn.txt`.
- Bad Script, © 2011 The Bad Script Project Authors, SIL Open Font License 1.1, `schrift/OFL-BadScript.txt`. Auszug mit den lateinischen Zeichen der Seite, für die großen Worte.
- Tiefenhand, Auszug aus Lateef ExtraLight, © 1994–2025 SIL Global, SIL Open Font License 1.1, `schrift/OFL-Lateef.txt`. Umbenannt, weil der Name geschützt ist. Für die großen arabischen Worte.
- Amiri, © 2010–2022 The Amiri Project Authors, SIL Open Font License 1.1, `schrift/OFL-Amiri.txt`. Auszug für die arabischen Texte (`amiri.woff2`) und für das eine Wort im Sprachwechsel (`sprachname.woff2`).
- Amiri Quran, © 2010–2022 The Amiri Quran Project Authors, SIL Open Font License 1.1, `schrift/OFL-AmiriQuran.txt`. Unverändert, wird nur mit den Versen ausgeliefert.
- Verse: Tanzil Project (tanzil.net, CC BY 3.0, unverändert). Englisch: Saheeh International, Noor International Center, QuranEnc.com, Version 1.1.2, unverändert mit Fußnoten. Deutsch: Bubenheim und Elias, QuranEnc.com, Version 1.1.6, unverändert. Auf `/ar/` steht der Vers ohne Übersetzung.

Regeln und Dateien: `AGENTS.md`. Stand und Entscheidungen: `MEMORY.md`.
