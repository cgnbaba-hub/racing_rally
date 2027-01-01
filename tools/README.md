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

## Stadtkarte Schlieren bis Zürich

```sh
python3 tools/zuerich.py
python3 tools/satellite.py zuerich
```

`zuerich.py` erzeugt `public/stage/zuerich.json`, eine durchgehende flache Karte von Schlieren bis zum Zürcher Zentrum (8950 × 4850 m, gleiche Projektion wie Schlieren). Benötigt werden NumPy und shapely. Das Skript lädt die Ausschnitte nacheinander über die OSM-API nach `tools/raw/zuerich/` und verwendet den Cache weiter; `python3 tools/zuerich.py download` lädt nur die Ausschnitte. Für See, Flüsse und Wälder am Rand holt es einzelne Relationen vollständig nach.

Koordinaten stehen in Dezimetern als flache Listen: erster Punkt absolut, danach Differenzen. Strassen verbinden sich über gleiche Koordinaten. `flags`: 1 Mittellinie, 2 Einbahn in Punktrichtung, 4 Fussgängerstrasse. Nur das grösste zusammenhängende Strassennetz bleibt erhalten. Gebäude, in die eine Strasse (1,5 m je Seite) schneiden würde, fallen weg. Brücken, Unterführungen und kurze Tunnel liegen auf einer Ebene; Tunnel über 60 m fehlen.

`satellite.py zuerich` liest die Fläche aus `zuerich.json` und legt die Luftbilder in drei Stufen (6 m, 1,25 m, 0,6 m je Pixel) unter `public/map/zuerich/` ab. Die schärfste Stufe gibt es nur für Schlieren; sie wird aus `public/map/schlieren/` kopiert.
