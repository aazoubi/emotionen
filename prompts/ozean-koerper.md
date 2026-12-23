> Überholt seit Dezember 2026: beschreibt die Fassung vor dem Wasser-Konzept (`main`, `redesign/kinematisch`). Die genannten Referenzbilder liegen nur noch dort.

# Prompt: Ozean, transparenter Baum, Emotionen als Meereswesen, Körper-Epilog

Modellunabhängig nutzbar (pi, opencode, Claude, GPT, Gemini …). Der Prompt-Block unten hat in Obsidian/GitHub einen Kopier-Button.

## So verwendest du ihn

- **Agent mit Dateizugriff (pi, opencode, Cursor …):** im Projektordner starten und schreiben:
  `Lies prompts/ozean-koerper.md und führe den Prompt darin aus.`
- **Chat ohne Dateizugriff:** Prompt kopieren, die Bilder aus `references/` anhängen und Projektdateien (`index.html`, `app.js`, `tree.js`, `data.js`, `styles.css`) mitgeben.
- **Referenzen:**
  - `references/baum-referenz-desktop.png` – Baumreferenz (Stamm, Wurzeln, Licht)
  - `references/thetree-reference-*.png` – Körperzuordnung Gesicht/Brust/Bauch (thetree.aminsabry.net)
  - `references/emotionen-analysis-*.png` – aktueller Stand der Seite

## Analyse des Ist-Zustands

- Stark: Tauch-Dramaturgie 0 → 10.935 m, Lichtabsorption, ROV-Lampe, DE/AR, reale Fakten.
- Schwach: Baum wirkt wie technische Linienzeichnung; Tiere wie beschriftete Exponate; Ozean, Baum und Tiere laufen unabhängig; keine Körper-Ebene.

## Prompt

**Prompt (kopieren):**

```
Arbeite als Art Director, Creative Developer und technischer Regisseur am bestehenden Projekt im aktuellen Ordner (business/emotionen).

Lies zuerst AGENTS.md, README.md und data.js. Analysiere die vorhandene Seite und setze sie gezielt weiter; erstelle keine losgelöste Demo. Lege für diese gestalterische Richtung einen Branch variant/ozean-koerper an.

Stack unverändert: Vanilla HTML/CSS/JS mit den bereits vorhandenen Three.js- und GSAP-Dateien. Keine neuen Abhängigkeiten, kein Framework, kein Build-System.

REFERENZEN

1. Bestehende Seite:
   Sie besitzt bereits eine gute Reise von der Wasseroberfläche bis auf 10.935 Meter, einen transparenten Baum, wissenschaftliche Tiefeninformationen sowie deutsche und arabische Inhalte.

   Ihre aktuellen Schwächen:
   - Der Baum wirkt noch wie eine technische SVG-Linienzeichnung statt wie ein lebender Organismus.
   - Die Meerestiere wirken wie beschriftete Exponate, nicht wie emotionale Akteure.
   - Ozean, Baum und Tiere reagieren noch nicht wie ein gemeinsames ökologisches System.
   - Die Verbindung zwischen Emotionen und menschlichem Körper fehlt.
   - Die Übergänge zwischen den Kapiteln sollen nahtloser und filmischer werden.

2. references/baum-referenz-desktop.png:
   Übernimm davon die organische Präsenz des Baumes: mächtiger Stamm, verästelte Struktur, glaubwürdige Wurzeln, räumliches Licht und emotionale Schwere.
   Nicht übernehmen: goldene Flächen, kommerzielle Kursinhalte, CTA, Landingpage-Struktur oder Markenoptik.

3. https://thetree.aminsabry.net/ (Screenshots in references/thetree-reference-*.png):
   Nutze die Seite als konzeptionelle Referenz für:
   - die Verzweigung emotionaler Familien,
   - die Zuordnung von Emotionen zu Gesicht/Nacken, Brust und Bauch,
   - die wechselseitige Hervorhebung von Baum, Emotion und Körperregion.

   Keine Texte, Bilder, Markenbestandteile oder kommerziellen Inhalte kopieren. Die Körperzuordnung ist eine poetische und symbolische Visualisierung, keine medizinische Behauptung.

NORDSTERN

Erschaffe ein zusammenhängendes, außergewöhnlich schönes Scrollytelling:

Der Baum ist das innere Leben.
Der Ozean ist das Unterbewusstsein.
Jede Meereskreatur verkörpert eine Emotion.
Die Strömung verbindet alle Beteiligten.
Am Ende wird sichtbar, dass derselbe emotionale Organismus auch im Menschen existiert – in Gesicht/Nacken, Brust und Bauch.

Die Seite soll sich nicht wie eine animierte Website anfühlen, sondern wie ein kontemplativer Film, den der Besucher durch sein Scrollen selbst dirigiert.

Nicht: Landingpage, Kartenraster, Aquarium mit Informationsboxen oder Ansammlung beliebiger Partikeleffekte.

DRAMATURGIE

1. PROLOG – ÜBER DEM MEER

Beginne über einer ruhigen, räumlich glaubwürdigen Wasseroberfläche. Der transparente Baum steht zwischen Himmel und Wasser: Krone über der Oberfläche, Stamm und Wurzeln bereits darunter.

Die Kamera bewegt sich beim ersten Scrollen langsam auf die Wasserlinie zu. Der Übergang unter Wasser ist ein bewusster, sinnlicher Moment:
- kurze Brechung der Sicht,
- veränderte Lichtverteilung,
- gedämpfte Bewegung,
- erste Strömung durch die Wurzeln.

Titel und arabische Typografie bleiben reduziert und ruhig. Kein konventioneller Hero mit CTA.

2. SONNENZONE – LEBENDIGKEIT

Der Baum wird vollständig sichtbar. Feine Lichtstrahlen und Caustics bewegen sich über seine durchscheinenden Äste.

Freude, Leichtigkeit, Neugier und verwandte Emotionen erscheinen als offene Schwärme, kleine silbrige Fische und zarte Rippenquallen. Sie ziehen nicht zufällig über den Bildschirm, sondern umkreisen bestimmte Zweige und emotionale Familien.

Die Krone reagiert weich auf ihre Bewegungen. Einzelne Blätter lösen sich und werden zu Plankton oder Meeresschnee.

3. DÄMMERZONE – VERINNERLICHUNG

Licht und Bewegung werden weniger. Die Kamera rückt näher an den Stamm.

Stille, Scham, Sehnsucht und verwandte Emotionen erscheinen als langsam pulsierende Quallen, Staatsquallen oder kleine, zurückgezogene Schwärme.

Die Verbindung zwischen Zweig und Kreatur bleibt sichtbar: feine Strömungslinien, gemeinsame Bewegungsrichtung oder kurze Synchronisation – keine dekorativen Verbindungsdrähte.

4. MITTERNACHTSZONE – DIE SCHWEREN GEFÜHLE

Kein Sonnenlicht mehr. Sicht entsteht nur noch durch sparsame, biologisch passende Biolumineszenz und den vorhandenen ROV-Lichtkegel.

Trauer kann als schwere, langsame Qualle erscheinen.
Einsamkeit als einzelne entfernte Silhouette.
Angst als unruhiger Verband, der bei Annäherung auseinanderstreut.
Wut durch schärfere Richtungswechsel und gestaute Bewegungsenergie, nicht durch rotes Neonlicht.

Diese Zuordnungen sind Beispiele. Entwickle für jede erfasste Emotion eine bewusste Bewegungssprache statt bloß eine andere Farbe.

5. ABGRUND UND HADAL – LOSLASSEN

Der Baum verliert äußere Blätter und Details, aber nicht seine Identität. Wurzeln und feinste Verzweigungen werden wichtiger.

Ehrfurcht, Demut, Vertrauen und Trost werden durch wenige große, ruhige Bewegungen getragen. Lasse echte Leerstellen und Pausen entstehen. Nicht jedes Bild muss mit Tieren oder Text gefüllt sein.

Die bereits vorhandenen wissenschaftlichen Fakten und realen Tiefenwerte bleiben erhalten und werden nicht durch Fantasiebehauptungen ersetzt.

6. EPILOG – DER MENSCH AUS DEM MEER

Das ist der zweite große visuelle Höhepunkt und darf nicht wie ein angehängtes Formular wirken.

Die Kamera folgt einer langsam aufsteigenden Strömung. Die Wasseroberfläche erscheint wieder. In ihrer Reflexion entsteht eine anatomisch neutrale, durchscheinende menschliche Silhouette über beziehungsweise vor dem Meer.

Der Baum bleibt als feines verzweigtes System im Menschen sichtbar – nicht als medizinisches Diagramm, sondern als poetische Verbindung von Nervenbahnen, Wurzeln und Ästen.

Die Meereswesen verteilen sich nun entsprechend ihrer Emotion:
- Gesicht und Nacken: Wahrnehmung, Ausdruck und emotionale Sichtbarkeit,
- Brust: Verbundenheit, Trauer, Liebe, Sehnsucht und ähnliche emotionale Familien,
- Bauch: existenzielle, körpernahe und verdichtete Gefühle.

Die Verteilung muss aus dem tatsächlichen Datenmodell der Emotionen entstehen, nicht aus zufällig positionierten Partikeln.

EMOTIONSMODELL

Erweitere data.js so, dass jede erfasste Emotion mindestens folgende Informationen besitzt:
- deutscher und arabischer Name,
- emotionale Familie beziehungsweise Zweig,
- Leitzone,
- Körperregion: face_neck, chest oder abdomen,
- Kreatur beziehungsweise Bewegungsform,
- Bewegungsmuster und Intensität,
- kurzer poetischer Text,
- optionale wissenschaftliche Information.

Bilde alle im Projekt beziehungsweise im übernommenen Referenzmodell erfassten Emotionen ab. Präsentiere eine reduzierte Teilmenge nicht als vollständigen Emotionsbaum.

Jede Tiefenzone behält eine dominante Leitmotiv-Emotion. Weitere Emotionen dürfen sichtbar sein, aber leiser und kleiner. So entsteht ein vollständiges Ökosystem, ohne die bisherige Dramaturgie zu überladen.

INTERAKTION

Beim Berühren oder Fokussieren einer Kreatur:
- erscheint ihr deutscher und arabischer Name,
- wird ihr Zweig am Baum erkennbar,
- wird ihre spätere Körperregion vorgemerkt,
- bleibt die Szene selbst räumlich und frei von großen UI-Karten.

Beim Auswählen entsteht eine kleine, ruhige Detailansicht mit höchstens einem kurzen Text und optional einem Fakt.

Im Körper-Epilog funktionieren Baum, Kreatur und Körper bidirektional:
- Emotion auswählen → Zweig und Körperregion reagieren.
- Körperregion auswählen → zugehörige Zweige und Kreaturen werden sichtbar.
- Gesicht/Nacken, Brust und Bauch sind per Maus, Touch und Tastatur erreichbar.
- Eine zugängliche Listenansicht bietet dieselbe Funktion ohne komplexe Zeigerinteraktion.

EIN GEMEINSAMES BEWEGUNGSSYSTEM

Ozean, Baum und Tiere dürfen nicht mit unabhängigen CSS-Loops nebeneinander laufen.

Verwende eine gemeinsame Simulations- und Zeitsteuerung:
- Scrollposition steuert Kamera, Tiefe und Dramaturgie.
- Ein gemeinsames Strömungsfeld beeinflusst Äste, Wurzeln, Meeresschnee und Tiere.
- Bewegungen folgen derselben physikalischen Richtung und Energie.
- Baumteile schwingen verzögert und mit unterschiedlicher Masse.
- Kreaturen reagieren auf Strömung, Nähe, Kapitel und ihre emotionale Bewegungssprache.
- Übergänge sind kontinuierlich; keine sichtbaren Szenenwechsel oder harten Abschnittskanten.

VISUELLE REGIE

Der Baum muss organisch und räumlich wirken:
- feine hierarchische Verästelung,
- durchscheinende organische Substanz statt bloßer Drahtlinien,
- sichtbare innere Strömung,
- subtile Lichtbrechung,
- unterschiedliche Bewegung von Stamm, Ästen, Zweigen und Wurzeln.

Der Ozean braucht Tiefe durch Perspektive, Lichtabsorption, Nebel, Partikelgrößen und Parallaxe – nicht durch bloßes Hinzufügen weiterer Glow-Partikel.

Verwende edle Tiefsee-, Stein-, Silber- und Kobalttöne über zentrale CSS-Variablen. Biolumineszenz ist erlaubt, aber biologisch motiviert und sparsam.

Vermeide:
- Neon und künstliche Glow-Flächen,
- Pink/Rosa,
- Orange oder Gelb als große Fläche,
- dekorative Verläufe,
- Glassmorphism-Panels,
- austauschbare KI-Fantasy-Optik,
- Stockfotos lächelnder Menschen,
- gleichförmige Karten,
- überall Fade-up-Animationen,
- dauerhafte Bewegung in jedem Bildbereich.

Die Mutigkeit liegt in Baum, Ozean und Körpertransformation. Die Oberfläche bleibt extrem ruhig.

TECHNIK UND QUALITÄT

Verwende einen kontrollierten requestAnimationFrame-Kreislauf und gemeinsame Simulationsdaten. Begrenze Device Pixel Ratio sinnvoll. Nutze Instancing beziehungsweise Objekt-Pools für Schwärme und Partikel. Vermeide Allokationen und DOM-Updates pro Frame. Pausiere Rendering bei ausgeblendetem Tab.

Erforderlich:
- flüssige Darstellung auf Desktop und Mobile,
- vollwertiges Erlebnis bei 390 px,
- Deutsche und arabische Inhalte gleichwertig,
- korrektes RTL-Layout,
- Tastaturbedienung und sichtbarer Fokus,
- Kontrast AA,
- prefers-reduced-motion mit ruhigen Kapitelzuständen statt kontinuierlicher Simulation,
- Sound weiterhin nur optional nach ausdrücklicher Aktivierung,
- kein Layout-Shift,
- keine Konsolenfehler.

ARBEITSWEISE

Schreibe zuerst ein Emotionsprotokoll mit maximal 15 Zeilen:
Kapitel, Leitmotiv-Emotion, Kreaturen, Licht, Strömung, Baumzustand und Körperbezug.

Setze danach direkt um, ohne auf zusätzliche Freigabe zu warten. Ändere gezielt die bestehenden Dateien und vermeide Refactorings außerhalb dieses Konzepts.

SELBSTPRÜFUNG

Teste das Ergebnis selbst im Browser (Server: python3 -m http.server 8765) und prüfe Screenshots bei:
- 0 m,
- 200 m,
- 1.000 m,
- 4.000 m,
- 10.935 m,
- Körper-Epilog mit Gesicht/Nacken,
- Körper-Epilog mit Brust,
- Körper-Epilog mit Bauch.

Jeweils bei 1440 px und 390 px. Scrolle einmal vollständig durch. Teste Emotionsauswahl, Körperregionen, RTL und Reduced Motion. Prüfe Console und sichtbare Ruckler.

Kritisiere anschließend deine eigene Arbeit:
1. Wirkt der Baum lebendig statt technisch?
2. Erkennt man Emotionen an der Bewegung, nicht nur am Label?
3. Gehorchen alle Elemente derselben Strömung?
4. Ist der Körper-Epilog ein echter dramaturgischer Abschluss?
5. Welche Effekte sind dekorativ und können entfernt werden?

Korrigiere sichtbare Probleme vor der Übergabe.
```
