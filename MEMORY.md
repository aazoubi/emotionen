# MEMORY.md — Arbeitsstand & Übergabe

> Projektgedächtnis für die nächste Session (Claude Code). Zuerst lesen, nach jeder Session aktualisieren.
> Stand: 2026-11-10 · Branch: `redesign/kinematisch` (von `main`; `main` unverändert)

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

## Ahmads Urteil & Entscheidung
- Neue UI gefällt (keine Einwände). **Baum-Grafik: „billig / schrecklich“.** Prozedurale Röhren reichen nicht.
- Entscheidung: **fertiges 3D-Modell (.glb)** statt prozeduralem Baum.
  - Favorit: Sketchfab „Realistic HD Blue Jacaranda“ (e-on PlantCatalog, CC BY → Credit im Abspann, 4,1 m, ~2.676 Blätter, 40 % Auflösung)
    https://sketchfab.com/3d-models/realistic-hd-blue-jacaranda-1240-53ba0aa99d6640dcada46353543e7274
  - Alternative: Poly Haven „Searsia lucida“ (CC0, 842K Tris → erst in Blender dezimieren) https://polyhaven.com/a/searsia_lucida
- Ahmad lädt herunter (Netz aus dem Agenten gesperrt): `assets/baum.glb` + aus three.js **r160**: `examples/jsm/loaders/GLTFLoader.js`, `examples/jsm/utils/BufferGeometryUtils.js` nach `assets/`.
- Ausnahme von „keine neuen Abhängigkeiten“ für den GLTFLoader ist mit Ahmad abgestimmt.

## Nächste Schritte (in dieser Reihenfolge)
1. Prüfen, ob `assets/baum.glb` + Loader da sind. Sonst Ahmad daran erinnern, nicht weiterbauen.
2. `three.min.js` ist der globale Legacy-Build (r160, kein ESM). Loader-Dateien zu Globals umbauen
   (`import … from 'three'` → `THREE.*`, `export` → `THREE.GLTFLoader = …`) oder Seite auf `<script type="module">` + Importmap umstellen (größerer Eingriff, vorher fragen).
3. In `tree3d.js` neuen Pfad `buildFromGLB()`; prozeduralen Baum als Fallback behalten, falls Laden fehlschlägt.
   - Modell normieren: Basis auf `BASE {x:400,y:640}`, Höhe ≈ 570 Einheiten (Krone bis y≈70), y-Achse kippen (Szene ist SVG-Raum, y nach unten).
   - Materialien per `onBeforeCompile` patchen: `water()`-Displacement einfügen (Distanz ≈ Höhe über Basis / uDmax; Rinde schwer, Blätter leicht), Tiefenlicht/Tint/Kaustik aus vorhandenen Uniforms (`shared.*`).
   - Blattverlust pro Zone: Blatt-Material per Instanz/Vertex-Zufall `discard` ab Schwellwert, der mit der Tiefe steigt (Leichtigkeit voll → Trost kahl). Ggf. fallende Blätter weiter über `GlassTree.leaves()` (bisheriges 2D-System).
   - Wurzeln: Modell hat vermutlich keine → bestehende prozedurale Wurzeln (rootMats) behalten.
   - Label-Punkte (`tree.js`, SVG) sitzen an Astspitzen des alten Skeletts → für das Modell neu platzieren oder Punkt per Projektion aus 3D-Position setzen.
4. Credit „Blue Jacaranda – e-on software / PlantCatalog, CC BY 4.0“ in `.credit` im Finale.
5. Verifizieren (s. unten), dann Bericht ≤ 15 Zeilen an Ahmad.

## Offene Punkte / bekannt
- Label-Punkte am Baum folgen der Shader-Sway nicht (klein, nach GLB-Umbau neu lösen).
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
