# Schlieren am Kesslerplatz

[Zurück zum Spiel und zur Steuerung](../../README.md)

Die Vergleichsbilder zeigen oben den Stand `5cf27ad` und unten den neuen Stand aus derselben Perspektive. Alle Bilder stammen aus dem Offline-Spiel in Chromium mit WebGL2. Für die Quartieransichten wurden Fahrzeugposition und Blickrichtung im Debugmodus gesetzt und das HUD ausgeblendet. Die Startbilder zeigen die normale Verfolgerkamera mit HUD.

## Rundgang im Sommer

[Am Start](start.jpg) · [Anfahrt von Westen](zufahrt.jpg) · [Ladenpassage](passage.jpg) · [Einkaufsgebäude](einkauf.jpg) · [Perrons](station.jpg) · [Kreuzung](kreuzung.jpg)

![Blick von der Badenerstrasse auf die Passage und das Tramtrassee, vorher und nachher](passage.jpg)

## Grafikprofile

| Bildschirm | Low | Medium | High |
| --- | --- | --- | --- |
| Desktop mit 1280 × 720 CSS-Pixeln | [Low](low.jpg) | [Medium](medium.jpg) | [High](high.jpg) |
| Handy im Querformat mit 844 × 390 CSS-Pixeln | [Low](phone-low.jpg) | [Medium](phone-medium.jpg) | [High](phone-high.jpg) |

Das Handy ist in Chromium mit Touch-Eingabe und Pixeldichte 1,5 emuliert. Der Test deckt keine Leistung auf einem echten Telefon ab.

[Sommer am Start](high.jpg) · [Winter am Start](winter.jpg) · [Sommer auf dem Rückweg](rueckweg.jpg) · [Winter auf dem Rückweg](winter-passage.jpg)

## Genauigkeit

Die Screenshots enthalten die bisherigen Fahrzeuge des Spiels. Die separaten [Blender-Studien](../fahrzeuge/README.md) sind hier nicht eingebaut.

Der Strassenverlauf und die Gebäudeumrisse folgen dem bestehenden OSM-Ausschnitt. Um den Kesslerplatz sind 199 Dachmodelle aus swissBUILDINGS3D eingebunden. Das Einkaufsgebäude ist nach einem Entwurf angenähert. Die Fenster, Materialien, Markenbeschriftungen, Möblierung und zusätzlichen Baumstandorte sind illustrativ. Die Reflexionen zeigen eine synthetische Häuserzeile. Brücken und Unterführungen bleiben auf derselben Ebene. Tram, Personen und fahrender Verkehr sind nicht simuliert.

© OpenStreetMap contributors (ODbL) und © swisstopo. [Daten, Lizenzen und Referenzen](../../ATTRIBUTION.md#kesslerplatz)

## Messaufbau

Nach `npm run offline` mit installiertem Playwright lässt sich die Stadtmessung so starten.

```sh
node scripts/measure-stalls.cjs --schlieren '&season=summer'
```

Für den Vergleich wurde die Offline-Datei über eine lokale HTTP-Adresse geladen. Diese lässt sich über `RALLY_BENCH_URL` angeben, der Pfad zum System-Chromium über `CHROMIUM_PATH`. Das Messskript nutzte für beide Stände denselben Stadtablauf, der für die Vergleichsläufe in einer lokalen Hülle ergänzt und danach als Option ins Skript übernommen wurde.

Gemessen wurden 300 Aufrufe von `view.render` in Low bei 200 × 120 Pixeln mit SwiftShader. Der Rücksetzpunkt wandert in Schritten von ungefähr einem Meter entlang der Badenerstrasse. Die Stadt setzt dabei auf die jeweils nächste Strasse zurück. Die Kamera wird für jedes Bild neu initialisiert. Es handelt sich um Hauptthread-Zeiten. Die Software-GPU arbeitet asynchron und kann noch ausstehende Arbeit erst bei einem späteren Aufruf blockieren. Die Zahlen erlauben keine Umrechnung in FPS auf dem Mac.


Die Messumgebung blockierte den Direktstart über `file://`. Für den Vergleich nutzte Chromium die jeweils unveränderte HTML-Datei über die lokale Adresse. Die Testläufe teilen sich CPU-Zeit mit anderen Arbeiten in der Cloud. Ein einzelner Durchlauf je Stand ist für Ausreisser empfindlich.

### Detailbudget am Start

Die Tabelle zählt die Dreiecke der Sommer-Stadtszene ohne Auto, vor Aussortierung durch die Kamera und ohne zusätzliche Schattenpässe. Die Baumstufe ist bereits berücksichtigt. Die erste Spalte zeigt die neue Szene mit vollständig belegten Strassen- und Gebäudepuffern. Die zweite zählt deren aktive Bereiche nach räumlicher Auswahl.

| Grafikstufe | Gesamte Puffer | Aktive Bereiche |
| --- | ---: | ---: |
| Low | 175'189 | 72'656 |
| Medium | 178'477 | 111'646 |
| High | 180'537 | 126'068 |
| Ultra | 182'725 | 134'787 |

Das visuelle Ergebnis wurde auf Low, Medium und High im Desktop- und Handyformat, im Winter auf High am Desktop geprüft. Für Ultra gibt es einen Test der Lichtumschaltung und der Schattenkartengrösse. Die Sichtprüfung auf einem Mac mit WebGPU sowie auf echten Mobilgeräten steht aus.

### Ergebnisse in Millisekunden

| Hauptthread | Ausgangsstand | Erster Ausbau | Mit räumlicher Auswahl |
| --- | ---: | ---: | ---: |
| Median der 300 Aufrufe | 1,4 | 7,9 | 7,7 |
| 95. Perzentil | 27,7 | 4'224,5 | 1'507,5 |
| Längster Aufruf | 9'906,1 | 22'532,0 | 15'432,9 |
| Low → Medium | 103'745,8 | 10'676,0 | 2'292,7 |
| Medium → High | 5,0 | 2'381,7 | 1'699,6 |
| High → Medium | 1,1 | 7'998,8 | 7'796,7 |
| Medium → Low | 1'408,1 | 1'159,5 | 887,7 |
| Ton einschalten | 370,0 | 246,0 | 304,1 |

Beim ersten Ausbau ist die vollständige neue Geometrie aktiv. Die Endfassung begrenzt die Geometrie räumlich und überlässt die Grössenänderung der Schattenkarte Three.js. Die langen Einzelbilder bleiben ein offenes Problem. Im Vergleich zum Ausgangsstand ist die Messfahrt im Software-Renderer langsamer. Der extreme Ausreisser beim ersten Stufenwechsel im Ausgangsstand zeigt, wie stark die Wartezeit zwischen einzelnen Aufrufen schwanken kann.

Bei allen drei Fahrten gab es **0 neue WebGL-Programmverknüpfungen** in den 300 Messaufrufen. In den beiden neuen Versionen entstanden bei der manuellen Umschaltung auf High 26 und zurück auf Medium 15 Verknüpfungen. Beim Wechsel zwischen Low und Medium waren es 0. Die Automatik wechselt während der Fahrt nicht auf High. Das ist keine Aussage über andere Routen oder WebGPU.
