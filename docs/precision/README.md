# Zwei GR Yaris und ein Pagani

[**12 Sekunden Rundumansicht als MP4**](Studio.mp4) · [Rally2](Rally2.webp) · [Rally1](Rally1.webp) · [Huayra](Huayra.webp) · [Winter am Handy](Handy.webp) · [Bahnhofplatz](Zuerich.webp)

Der Film zeigt die drei im Spiel verwendeten GLBs unter Studiolicht. Die Bilder darunter stammen aus der laufenden Offline-Version in Chromium mit WebGL2. Links steht der Ausgangsstand `359db5e`, rechts die überarbeitete Version. Für Front, Seite und Heck wurde die Spielkamera für die Aufnahme in beiden Versionen an dieselben relativen Koordinaten gesetzt. Die vierte Zeile zeigt die reguläre Verfolgerkamera.

## Stöckalp · GR Yaris Rally2 · High

![Vergleich Rally2](Rally2.webp)

## Schlieren, Kesslerplatz · GR Yaris Rally1 · Medium

![Vergleich Rally1](Rally1.webp)

## Übungsplatz · Pagani Huayra · High

![Vergleich Huayra](Huayra.webp)

## Melchsee-Frutt · Low · 844 × 390

Oben ist die bisherige Version zu sehen, unten die neue.

![Verfolgerkamera in der Handy-Emulation](Handy.webp)

## Zürich, Bahnhofplatz · High

![Haltestelle und Stadthimmel im Spiel](Zuerich.webp)

## Geometrie

| Auto | Dreiecke High | Dreiecke Low | Meshes im GLB High / Low | Sichtbare Meshes nach Bündelung High / Low |
|---|---:|---:|---:|---:|
| GR Yaris Rally2 | 71’677 | 14’398 | 32 / 27 | 20 / 19 |
| GR Yaris Rally1 | 72’855 | 14’396 | 32 / 27 | 20 / 19 |
| Pagani Huayra | 76’424 | 14’397 | 31 / 26 | 19 / 18 |

Bei allen 22 Autos gibt es nur noch ein rotierendes Mesh und einen Bremssattel pro Rad. Auf High und Ultra kommt ein einzelner separater Schattenwurf des kompakten Modells hinzu. Die 44 Fahrzeugdateien belegen zusammen 28’679’260 statt 29’191’784 Bytes. Das Zusammenlegen identischer Daten sparte zunächst 2’472’012 Bytes. Die drei detaillierteren Karosserien verbrauchen einen Teil davon wieder.

## Zeichenaufwand

Gezählt wurden die tatsächlichen Aufrufe von WebGL2 und die gezeichneten Dreiecke einschliesslich Instanzen und Schatten für jeweils ein Bild nach dem Zurücksetzen der Kamera. Desktop mit 1104 × 621, Handy im emulierten Querformat. Die Zahlen gelten jeweils für den abgebildeten Startpunkt und das angegebene Auto.

| Szene | Zeichenbefehle vorher → nachher | Dreiecke vorher → nachher |
|---|---:|---:|
| Stöckalp, High | 111 → 71 | 128’299 → 127’294 |
| Testplatz, High | 71 → 34 | 119’403 → 114’316 |
| Schlieren, Medium | 77 → 70 | 41’637 → 46’169 |
| Frutt, Low | 58 → 51 | 39’345 → 40’863 |

Auf Medium und Low liegen mehr Dreiecke im Bild. Die Anzahl der Zeichenbefehle ist nur ein Teil des Aufwands. Für eine Aussage über 60 FPS braucht es eine Messung auf dem Zielgerät.

## Messfahrt und offene Punkte

Je ein Durchlauf von `scripts/measure-stalls.cjs '&season=summer'` mit installiertem Chromium, SwiftShader, Low, 200 × 120 Pixeln und derselben lokalen Auslieferung der jeweiligen Offline-Datei. Das Skript misst die Dauer von 300 Aufrufen auf dem Hauptthread nach Positionssprüngen von acht Metern ab Stöckalp. Darin können Wartezeiten auf das Software-Rendering enthalten sein.

| Messwert | Vorher | Nachher |
|---|---:|---:|
| Median | 3,8 ms | 2,3 ms |
| 95. Perzentil | 33,8 ms | 33,6 ms |
| Maximum | 5’977,5 ms | 6’939,9 ms |
| Neue Shader während der Fahrt | 0 | 0 |

Der höchste Einzelwert ist gestiegen. Die langen Aussetzer sind weiterhin offen. Beim anschliessenden manuellen Wechsel auf High wurden jeweils 17 Programme neu gelinkt, beim erneuten Wechsel auf Medium jeweils drei. Der erste Wechsel von Low auf Medium dauerte im Softwaretest 25,31 bzw. 27,47 Sekunden. Auf WebGPU, echten Handys und dem MacBook Pro von 2019 steht die Prüfung aus.

Der Innenraum, die Lackgrafik und die Formen sind nach Fotos angenähert. Die Räder des vereinfachten Schattenmodells bleiben in Neutralstellung. An den Rändern der Bergkacheln können sich Hänge deutlich vom Panorama abheben. Fassaden und Haltestellen sind typisiert. Das Ortsbild ist kein vermessener Nachbau jeder Strasse.

## Lieferprüfung

Alle 22 Testdateien, Vite-Build, Offline- und Artifact-Export liefen durch. Die 44 GLBs wurden nach der Base64-Dekodierung mit den Dateien unter `public/vehicles/` verglichen. Die Dokumentation zur erneuten Erzeugung steht im [README](../../README.md#modelle-mit-vorberechneten-schatten-exportieren). Beim erneuten Export in Blender 4.3.2 stimmten die Dreieckszahlen aller sechs Varianten je Baugruppe überein.
