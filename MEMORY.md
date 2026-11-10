# MEMORY.md — Arbeitsstand & Übergabe

> Projektgedächtnis für die nächste Session (Claude Code). Zuerst lesen, nach jeder Session aktualisieren.
> Stand: 2026-11-10 (GLB-Baum) · Branch: `redesign/kinematisch` (von `main`; `main` unverändert)

## Wo wir stehen
Ahmad wollte eine komplette UI/UX-Überarbeitung mit „echten Animationen“. Erledigt und committet (c1fd460):

- **Kapitel statt Karten** (`index.html`, `redesign.css`): pro Zone ein großes Gefühlswort (Fraunces) + Arabisch + 1 Satz + Fakt, ohne Box. Funktionaler Scrim links (`body::before`) für Lesbarkeit.
- **Einheitliche Namen** (Konsistenz-Fix): Überschrift = Emotion aus `data.js` (Leichtigkeit, Stille, Einsamkeit, Ehrfurcht, Trost). Vorher „Leicht.“ / „Allein.“.
- **Motion-Layer** `gsap-fx.js` (komplett neu):
  - Intro-Vorhang: Linie zeichnet sich, 0 → 10.935 m zählt hoch; 1× pro Session (`sessionStorage 'baum-intro'`).
  - Hero-Buchstaben steigen aus der Wasserlinie; beim Scrollen sinkt der Hero.
  - Kapitel-Reveal: Linie → Meta → Buchstaben (Blur/Mask) → arabischer Wipe von rechts → Satz wortweise → Fakt zählt hoch. Jede Zone ~14 % langsamer. Schnelles Scrollen → `timeScale` 3 (keine halben Wörter).
  - Schwellenlinien bei 0/200/1.000/4.000/6.000 m ziehen sich über den Screen, faden vor dem HUD aus.
  - Tiefen-Schiene rechts (ersetzt Punkte): alle Zonennamen sichtbar, 44px-Ziele, gleitender Marker.
  - Begleit-Cursor (nur Fine Pointer, nicht bei Reduced Motion).
- **Tiere**: Namensschilder nur bei Hover/Fokus (eine Emotion pro Zone bleibt vorn). Wal & Dumbo aus dem Lesemoment verschoben.
- **Hero**: Text-Schatten (Glow) raus, Wellennaht per Mask entfernt, Himmel 80vh.
- **Finale**: Schlusssatz steht beim Ankommen da (vorher erst nach langem Schwarz).
- **Baum `tree3d.js`** (Übergangslösung): Holz statt Glasröhren (FrontSide, depthWrite), Fasern statt Ringe, Zweige als Röhren statt 1px-Linien, Kaustiken nahe Oberfläche, Wasserbewegung im Vertex-Shader (`water()`: Dünung läuft Stamm→Spitzen, Querströmung, Flattern; Amplitude `0.28+0.72·e^(-d/90)`, Frequenz sinkt mit Tiefe), Licht/Farbe aus Tiefe berechnet (vorher wurden `sun/tint/sway` nie von `app.js` übergeben → überall Oberflächenlicht).

## Echter Baum (GLB) – erledigt 2026-11-10, nicht committet
- Ahmads Urteil zum prozeduralen Baum: „billig / schrecklich“ → ersetzt durch **Poly Haven „Jacaranda Tree“ (Rico Cilliers, CC0)**, Credit in `.credit` im Finale.
- `assets/baum.glb` (6,8 MB): aus 1k-glTF (199 MB, 3,7 Mio. Vertices) mit gltf-transform reduziert (weld → meshopt-simplify: Stamm 15 %, Äste 5 %, Blätter 3,5 %; nur Diffuse-Texturen 512 px; quantisiert). Skript lag im Scratchpad (`optimize.mjs`), Werkzeuge nur lokal, keine Laufzeit-Abhängigkeit.
- `assets/gltf-loader.global.js`: three r160 GLTFLoader + BufferGeometryUtils automatisch zu Globals umgebaut (`THREE.GLTFLoader`); Originale `assets/GLTFLoader.js`, `assets/BufferGeometryUtils.js` liegen daneben.
- `tree3d.js` → `loadGLB()/buildFromGLB()`: Geometrie in Baumraum gebacken (y kippen, Fuß auf BASE, Winding-Fix, int16→float vor dem Backen!). Eigener Shader `GLB_V/GLB_F`: gleiches `water()`, Tiefenlicht, Kaustik, Lampe; Blatt-Alpha aus Luminanz (Textur auf Schwarz); Blattverlust pro Cluster mit gleichem Gesetz wie `tree.js` (40–1.100 m, log) → ab Mitternachtszone kahl.
- Prozeduraler Baum = Fallback (Ladefehler oder > 6 s). Prozedurale Blätter erscheinen nur noch während sie fallen (nicht bei Reduced Motion). Wurzeln prozedural, Farbe an Rinde angeglichen.

## Offene Punkte / bekannt
- Label-Punkte (SVG) sitzen noch am alten Skelett, nicht am GLB-Modell; folgen der Sway nicht.
- Fallende Blätter (prozedurale Ovale) sehen anders aus als die Fiederblätter des Modells.
- 390 px Hero: „Abtauchen“ überlappt arabische Unterzeile (schon vor GLB so).
- GLB 6,8 MB: ggf. Blätter weiter ausdünnen / Meshopt-Kompression (bräuchte Decoder).
- Emotions-Wesen (Freude, Scham, Wut …) existieren weiter für den Körper-Epilog; nur ihre Schilder sind versteckt. Nicht löschen: `data.js`-Modell hängt am Epilog.
- Tree-Labels-Text (`.label__de/.label__ar`) ist in `redesign.css` ausgeblendet, weil das Kapitelwort dasselbe sagt.
- `AGENTS.md`-TODO „Kernemotion eintragen“ ist weiter offen (Ahmad).
- `review-*.png` und `.playwright-mcp/` sind untracked Artefakte; nicht committen.

## Testen (so hat es funktioniert)
- `python3 -m http.server 8765`; Playwright + Chrome mit `--use-gl=swiftshader --enable-webgl --ignore-gpu-blocklist`.
- Im Headless-Browser ist die FPS niedrig → vor Screenshots `gsap.ticker.lagSmoothing(0)` und `sessionStorage.setItem('baum-intro','1')`.
- Scrollen über `ScrollSmoother.get().scrollTo(ScrollSmoother.get().offset(el,'top top'), true)`, dann ~4 s warten.
- Prüfen: 1440 + 390 px, alle Zonen, Konsole (nur three-Deprecation-Warnung ist ok), Reduced Motion (Toggle lädt neu).
- Bewegung prüfen: 3 Screenshots im Abstand 1,3 s, Pixel-Diff im Baumbereich (~9 % = Krone bewegt sich).

## Dateien im Redesign
`index.html` (Kapitel-Markup, lädt `redesign.css`) · `redesign.css` (neu, über `styles.css`) · `gsap-fx.js` (neu geschrieben) · `tree3d.js` (Material + Wasser-Shader). `app.js`, `tree.js`, `data.js`, `styles.css` unverändert.
