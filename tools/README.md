# Streckendaten und Prüffahrten

Die fertigen Daten liegen in `public/stage/`. Für Spiel, Build und Prüffahrt genügt die Node-Installation aus der [README](../README.md). Die Geowerkzeuge sind nur zum Erzeugen eines neuen Datenstands nötig.

## Prüffahrt

```sh
node tools/drive.mjs 0 yaris winter
node tools/drive.mjs 0 gt3rs summer
```

Die Argumente sind Startmeter, Fahrzeug-ID und Jahreszeit. Die Standardeinstellung entspricht dem ersten Aufruf. Die Prüffahrt verwendet Rapier und die Zeitfahrwertung direkt in Node. Nach dem Start steuert sie ausschliesslich über die normalen Fahreingaben. Die Ausgabe enthält Ziel, Wegpunkte, Sektoren, Bergungen, Abweichung zur Mittellinie und Grösse des Ghosts. Der Test bricht bei Stillstand oder Bergung ab. Er schreibt keine Bestzeit in den Browser.

## Daten neu erzeugen

Benötigt werden Python ab 3.9, curl, NumPy und die Python-Bindings von GDAL mit PROJ und JPEG-Unterstützung. Getestet mit GDAL 3.10.3. Die Befehle im Projektordner ausführen. Sie überschreiben die zugehörigen Dateien unter `public/stage/`. Für Vergleiche eine eigene Arbeitskopie verwenden.

```sh
python3 tools/sources.py
python3 tools/prepare.py
npm test
npm run build
```

1. `sources.py` lädt vier OSM-Ausschnitte und die STAC-Kataloge nach `tools/raw/`. Die Route folgt verbundenen OSM-Knoten entlang Melchtaler-, Frutt- und Tannalpstrasse. Die Auswahl im gepufferten Korridor nimmt je Kachel das jüngste 2-m-Raster. Das Skript prüft swisstopo-Prüfsummen und schreibt URL, Dateiname und SHA-256 der verwendeten Quelldateien in [sources.json](../public/stage/sources.json).
2. `prepare.py` prüft die OSM-Dateien gegen das Verzeichnis, glättet Lage und Höhe, interpoliert Brückenzufahrten und senkt das Gelände unter dem separaten Strassenband ab. Bei einem neuen OSM-Graphen die festgelegten Knoten und Sektoranker kontrollieren. Die Breite kommt, falls vorhanden, aus dem OSM-Tag, sonst aus Fahrstreifen und Strassenklasse.
3. Beide Skripte verwenden vorhandene Dateien im Cache weiter. Für einen neuen Datenstand den alten Cache getrennt aufbewahren. Die aktuellen Dienste garantieren keine historische Wiederholung. Vor dem Commit Quellen, Wegpunkte und [Attribution](../ATTRIBUTION.md) vergleichen. Rohdaten bleiben lokal.

## Datenformat

| Datei | Inhalt |
| --- | --- |
| `road.json` | Alle 3 m eine Zeile mit Ostabweichung, absoluter Höhe, Südabweichung und Gesamtbreite in Metern. Ursprung in LV95 bei E 2 664 000, N 1 195 000. Die Distanz folgt dem geglätteten 3D-Profil. |
| `terrain.json` | 365 Kacheln à 192 m mit Ursprung und Pixelversatz im Bildatlas. 598 vereinfachte Gebäudekörper aus OSM-Umrissen. |
| `height.bin` | Je Kachel 49 × 49 Höhen, danach 17 × 17 Höhen. Dezimeter als vorzeichenbehaftete 16-Bit-Werte, Little Endian, zeilenweise ab Nordwesten. |
| `ortho.jpg` | SWISSIMAGE-Atlas mit 1920 × 1920 Pixeln. Die Landschaft erhält im Spiel ihre jahreszeitliche Färbung. |

## Stadtgebiet Schlieren

`python3 tools/schlieren.py` lädt bei fehlendem Cache den OSM-Ausschnitt nach `tools/raw/schlieren.osm` und erzeugt `public/stage/schlieren.json`. Der Export nutzt lokale Meterkoordinaten um 8,4475° Ost und 47,396° Nord. Die Spielfläche misst 2100 × 1700 m. Der Stadtmodus verwendet eine Ebene mit Gebäudekollisionen. Brücken und Unterführungen liegen in dieser Fassung auf derselben Höhe. Bei einem neuen Export Startpunkt und Kreuzungen erneut prüfen.

## Kesslerplatz in Schlieren

Nach dem vorhandenen OSM-Export erzeugt `python3 tools/kesslerplatz.py` die lokalen Dachgeometrien und den Luftbildausschnitt. Benötigt werden Python ab 3.10, curl und die GDAL-Kommandozeilenwerkzeuge mit EPSG:2056. Der erste Lauf speichert ungefähr 177 MB Quelldaten unter `tools/raw/`. Die URL und SHA-256 jeder Kachel stehen im Skript. Bei einer geänderten Ausgabe von swisstopo zuerst die Revision prüfen.

Die Pipeline liest gemessene Gebäude der CityGML-Kachel 1091-13, transformiert die Dachflächen ins lokale Spielkoordinatensystem und ordnet sie den OSM-Umrissen im Umkreis von 250 Metern um den Kesslerplatz zu. Das Zuordnungskriterium ist der Flächenanteil der Dreiecke, deren Schwerpunkt im Umriss liegt. Die Fassadenhöhe wird aus den unteren Dachkanten über dem lokalen Geländepunkt geschätzt. Mehrere Häuser können zu einem Block zusammengefasst sein. Kleine Nebendächer und Dachkanten werden dafür vereinfacht. `public/stage/kesslerplatz.json` enthält je OSM-ID die geschätzte Traufhöhe in Metern, die Dachpunkte [x, y, z] und die Dreiecksindizes. Das entzerrte Luftbild `kesslerplatz.jpg` deckt 652 × 652 Meter um (−704, −56) ab. Die flache Fahrbahn und die Kollisionsdaten in `schlieren.json` bleiben unverändert.
