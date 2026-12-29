#!/usr/bin/env bash
# Legt genau die öffentlichen Dateien nach dist/. Übersetzt nichts: Skripte, Stil, Schrift und Bilder wandern nur
# unter a/<Prüfsumme>/, damit sie dauerhaft im Cache bleiben dürfen, und die HTML-Seiten aller Sprachen zeigen dorthin.
set -euo pipefail
ziel=${1:-dist} # ein anderer Ordner, wenn dist/ gerade veröffentlicht wird
cd "$(dirname "$0")/.."

node werkzeug/inhalt.mjs --pruefen
teile=(ozean.css js schrift bilder)
summe=$(find "${teile[@]}" -type f ! -name .DS_Store -print0 | LC_ALL=C sort -z | xargs -0 shasum -a 256 | shasum -a 256 | cut -c1-12)

rm -rf "$ziel"
mkdir -p "$ziel/a/$summe" "$ziel"/{de,ar,pl,tr}
cp -R "${teile[@]}" "$ziel/a/$summe/"
cp icon.svg apple-touch-icon.png preview.jpg preview-{de,ar,pl,tr}.jpg robots.txt sitemap.xml "$ziel/"
find "$ziel" -name .DS_Store -delete

# Ohne Verse (SHOW_EVIDENCE in data.js) bleibt auch ihre Schrift hier
grep -q 'class="vers"' index.html || rm -f "$ziel/a/$summe/schrift/"{amiri-quran.woff2,OFL-AmiriQuran.txt}

for seite in {,de/,ar/,pl/,tr/}{index,404}.html; do
  SUMME=$summe perl -0pe 's/[ \t]*<!--.*?-->\n?//gs; s{(href|src)="/?(ozean\.css|js/|schrift/|bilder/)}{$1="/a/$ENV{SUMME}/$2}g' "$seite" > "$ziel/$seite"
done

# Hash des Inline-Skripts für die CSP, aus der fertigen Seite gelesen
skript=$(perl -0ne 'print $1 if m{<script>(.*?)</script>}s' "$ziel/index.html" | openssl dgst -sha256 -binary | base64)
sed "s|@SKRIPT@|sha256-$skript|; /^#/d" _headers > "$ziel/_headers"

echo "$ziel/ fertig, a/$summe, $(find "$ziel" -type f | wc -l | tr -d ' ') Dateien, $(du -sk "$ziel" | cut -f1) KB"
