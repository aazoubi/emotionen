# AGENTS.md — Emotion (What stays when the light goes?)

Übergeordnet: `~/Development/harness/AGENTS.md`. Dies hier ist die Projekt-Init: gilt für jede Session.
**Zuerst lesen:** `MEMORY.md` – aktueller Arbeitsstand, Entscheidungen und nächste Schritte. Nach jeder Session aktualisieren.

**Projekt:** "What stays when the light goes?", https://emotion.zoubicloud.com. Ein Ozean aus einem einzigen Schwarm von Tropfen, von der Wasserlinie bis ins Challenger-Tief (10.935 m). Gefühle sind Zustände des Wassers.
**Sprache:** Fünf Sprachen: `/` Englisch, `/de/`, `/ar/`, `/pl/`, `/tr/`. Jede ist aus dem Sinn geschrieben, nicht Wort für Wort übersetzt. Alles Sichtbare (auch `alt`, `aria`, Titel) steht in der Sprache der Seite, Ankernamen überall englisch. Neue arabische Zeilen liest Ahmad gegen. Code, Kommentare, Commits und Notizen sind deutsch.
**Stack (fix):** Vanilla HTML/CSS/JS (ES-Module), WebGL2 ohne Bibliothek, kein Build, kein Framework, keine Abhängigkeiten.
**Start:** `python3 -m http.server 8765` → http://localhost:8765

| Datei | Inhalt |
|---|---|
| `sprache/en.js`, `de.js`, `ar.js`, `pl.js`, `tr.js` | Alle Texte, eine Quelle je Sprache; werden zur Laufzeit nicht geladen |
| `data.js` | Aufbau: Sprachen, Zonen, Tiere, 24 Gefühle mit Zone und Körperregion, Schalter |
| `karte.js` | 133 Namen aus Amin Sabrys Karte, aus Athar übernommen, je mit einer der 24 Bewegungen. Nur beim Schreiben der Seiten gelesen. Seine Website nie automatisch abrufen (seine Bedingungen vom 28.12.2026) |
| `werkzeug/vorlage.html`, `vorlage-404.html` | Gerüst der Seiten. `index.html`, `404.html`, `de/`, `ar/`, `pl/`, `tr/` und `sitemap.xml` schreibt `werkzeug/inhalt.mjs`, nie von Hand ändern. `data-wort` = großes Wort aus Tropfen, `data-von`/`data-bis` = Tiefe je Abschnitt, `data-ruhig` = Text, vor dem das Wasser zurücktritt |
| `ozean.css` | Zonenfarben als Variablen, Satz, eigene Aufteilung für Telefon hoch und quer, Fassung ohne WebGL (`.still`) |
| `js/seite.js` | Verbindet Scrollstand, Hand, Gefühlswahl und Tiefenmesser mit dem Wasser; Standbilder bei reduzierter Bewegung |
| `js/regie.js` | Dramaturgie: welche Form wann, wo und wie groß; Kamera; Licht, Druck, Temperatur |
| `js/wasser.js` | WebGL-Laufzeit: Strömungsgitter, Simulation, Bild |
| `js/worte.js` | Worte aus Tropfen: schreiben, stehen, sich in der Art eines Gefühls auflösen (`gehen()`). Der echte Text bleibt immer im HTML |
| `js/shader.js` | GLSL. `form()` = Eigenbewegung der Formen, `gefuehl()` = die 24 Zustände, `STRANG` = die Wurzeln des Baums von der Wasserlinie bis zum Grund |
| `js/formen.js` | Worker, der Baum, Tiere, Raucher, Wurzeln und Mensch rechnet |
| `werkzeug/inhalt.mjs` | Schreibt die Seiten aller Sprachen, `--pruefen` vergleicht Sprachen, Zahlen, Verse, Tiefen, Druck, Temperatur |
| `belege/` | Koranverse zu den Gefühlen mit Quellen und Prüfliste. Text nie von Hand ändern, nur mit `belege/pruefen.mjs` prüfen |
| `werkzeug/bauen.sh`, `_headers` | Legt `dist/` für Cloudflare Pages an, Cache und CSP |
| `robots.txt`, `icon.svg`, `apple-touch-icon.png`, `preview*.jpg` | Beiwerk der Veröffentlichung, stabile Adressen |
| `bilder/`, `schrift/` | Standbilder ohne WebGL, Schrift mit Lizenztext |

Branch `variant/fotos`: Alternative mit echten Fotos (Wikimedia/NOAA) statt SVG.

## Nordstern (wichtiger als jedes Feature)

Die Seite lässt etwas FÜHLEN, sie informiert nicht: Stille, Einsamkeit, Druck, Ehrfurcht, am Ende Trost.
Der Baum ist ein Leben, das langsam loslässt. Jede Zone hat genau EINE Emotion (in `data.js`);
Licht, Farbe, Ton, Tempo und Textlänge dienen nur ihr.

<!-- TODO Ahmad: konkrete Kernemotion eintragen (z.B. Trauer, Loslassen, Demut) — stärkster Hebel -->

## Dramaturgie (Scroll = Zeit)

- Tempo: oben schneller/heller, mit jeder Zone langsamer, weniger Text, mehr Leere.
- Pausen nach starken Momenten: leerer Raum (nur Dunkel + Atem).
- Maximal 1–2 kurze Sätze pro Moment; Fakten als Gegengewicht (Zahl + ein Satz), kein Lexikon.
- Finale (10.935 m): ruhiger, ehrlicher Schlusssatz. Kein Kitsch, kein CTA, keine Social-Buttons.
- Sound optional: nur nach Klick, stumm als Default, Lautstärke sinkt mit Tiefe, Quellen CC0/PD oder Web-Audio-Synthese, Lizenz notieren.

## Look (verbindlich)

- Echte Texturen/Fotografie, wissenschaftlich korrekt: Lichtabfall nach Tiefe (~200 m / ~1000 m), Farbverlust Rot→Orange→Gelb→Grün→Blau, Druck/Temperatur nur mit realen Werten.
- Keine "KI-Ästhetik": keine Glas-/Glow-Effekte, keine dekorativen Verläufe, kein Neon. Einzige Ausnahme: Biolumineszenz als echtes Phänomen, sparsam, punktuell, nur wo das Tier sie wirklich hat.
- Verboten: Pink/Rosa, Orange, Gelb als Fläche, Ticker. Edle Stein-/Tiefseetöne.
- Akzent + Zonenfarben als zentrale CSS-Variablen.
- Typografie ruhig, groß, viel Weißraum.
- Koranverse: Schalter `SHOW_EVIDENCE` in `data.js` und `review: "pending"` je Eintrag in `belege/evidence.json`, beides ändert nur Ahmad. Immer der ganze Vers in Amiri Quran, volle Deckkraft, nie animiert, nie Schmuck. Vor dem Vers kommt das Wasser zur Ruhe, in seiner Fläche liegt kein Tropfen (`data-ruhig="0"`), kein Tier daneben. Der Vers steht in jeder Sprache an derselben linken Kante wie der Text darunter (Ahmad). Vers, Bedeutung, Stelle und die Namen Allahs werden nie zerstreut, aus Tropfen gesetzt oder Buchstabe für Buchstabe gezeigt; solange ein Vers im Bild ist, löst sich auch kein anderes Wort auf.
- Arabisch: gleiche Anordnung wie die anderen Sprachen, Text links, Baum rechts, nichts gespiegelt (Ahmad). Leserichtung im Text und Reihenfolge der Bedienelemente laufen von rechts nach links, Ziffern arabisch-indisch, nie gesperrt, Worte bewegen sich nur in verbundenen Stücken.

## Qualität

- `prefers-reduced-motion` respektiert, Kontrast AA, Tastatur-Nav, Mobile 390px = vollwertiges Erlebnis.
- Performance: 60 fps, Auflösung gedeckelt, Pause bei verborgenem Tab, keine DOM-Schreibzugriffe je Bild außer bei geändertem Text, kein Layout-Shift.
- Quellen und Lizenzen in „About this page“ und `README.md`. Neue Fremdmedien nur mit geprüfter freier Lizenz.

## Arbeitsweise (Token sparen)

1. Lies nur: `README.md`, `data.js`, Skills `frontend-design`, `frontend-review`, `performance-optimization`. Nichts darüber hinaus laden.
2. Bei größeren Änderungen zuerst ein "Emotionsprotokoll": pro Zone 1 Zeile (Emotion, Licht, Tempo, Text-Idee), max. 15 Zeilen, dann direkt umsetzen ohne Freigabe-Warten.
3. Gezielt ändern, keine Refactorings außerhalb des Scopes, keine Sub-Agents (scheitern hier), unabhängige Tool-Calls bündeln.
4. Alternativen (z.B. anderer Ton/Look) als Git-Branch, nie überschreiben.
5. Fragen nur bei echter Blockade; sonst Default wählen und im Bericht nennen.
6. Commit-Identität: "Ahmad Al Zoubi" <48965704+aazoubi@users.noreply.github.com>; vorher Credentials-Scan.

## Verifikation (einmal, selbst im Browser)

Headless-Browser: Screenshots bei 0 m / 200 m / 1000 m / 4000 m / 10.935 m in 390px und 1440px, einmal komplett durchscrollen (Console-Errors, Ruckeln), Reduced-Motion-Check. Fehler sofort beheben, kein Deploy ohne Freigabe.

## Abschluss

Bericht max. 15 Zeilen: emotionale Änderungen, gewählte Defaults, offene Punkte.
