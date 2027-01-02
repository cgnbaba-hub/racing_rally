# Garage und Streckenausbau

[42 Sekunden Rundumsicht als MP4](Racing-Rally.mp4) · [Alle 14 Neuheiten als Bild](Fuhrpark.jpg)

Die Rundumsicht zeigt eigene Blender-Modelle in einem separaten Studio mit fester Beleuchtung. Die Bilder weiter unten stammen aus dem laufenden Spiel. Die Karosserien sind angenähert, die Lackierungen frei gestaltet. Die vollständige Liste steht im [Fuhrpark](../../README.md#fuhrpark).

![Vierzehn neue Autos](Fuhrpark.jpg)

## Fahrzeuge vergleichen

Mit **I** oder über **Setup → Fahrzeugdaten** öffnest du das Datenblatt. Bei der Fahrzeugwahl wechselt die Anzeige sofort. Der schnellste simulierte Sprint der 22 Fahrzeuge ist der des Porsche 918 Spyder mit 2,70 s auf trockenem Asphalt. Die [Messung](../../scripts/measure-sprints.mjs) dient dem Vergleich innerhalb des Spiels.

![Datenblatt des Chiron im Spiel](chiron-stats.jpg)

![Datenblatt des Puma im Querformat](puma-stats.jpg)

## Spielansichten

Die neuen High-Modelle benötigen 39 211 bis 44 142 Dreiecke und höchstens 33 Meshes, die kompakten Modelle 10 456 bis 12 636 Dreiecke und höchstens 29 Meshes. Für die Vorschau im Setup reicht ein einzelnes eingebettetes Bild.

| Stufe | Fahrzeug | Auflösung | Datenblatt |
| --- | --- | --- | --- |
| Low | [Ford Puma Rally1](puma.jpg) | 844 × 390, emuliertes Handy | [Ansehen](puma-stats.jpg) |
| Medium | [Bugatti Chiron](chiron.jpg) | 1280 × 820 | [Ansehen](chiron-stats.jpg) |
| High | [Koenigsegg Jesko Attack](jesko.jpg) | 1280 × 800 | [Ansehen](jesko-stats.jpg) |

![Jesko Attack auf dem Übungsplatz](jesko.jpg)

## Was die zusätzlichen Objekte kosten

Je eine Ansicht auf Medium mit dem Yaris Rally2 in Chromium, 960 × 540 Pixel, WebGL2 mit SwiftShader. Die Ausgangswerte stammen aus dem [vorigen Streckenvergleich](../strecken/README.md) von PR #7. Die Messung zählt übermittelte Dreiecke und Zeichenaufrufe. Bei allen fünf Ansichten gab es nach dem Aufwärmen im gemessenen Bild keinen neuen Shader.

| Ansicht | Dreiecke vorher | Dreiecke jetzt | Zeichenaufrufe vorher → jetzt |
| --- | ---: | ---: | ---: |
| [Stöckalp](stockalp.jpg) | 42 693 | 43 269 | 62 → 62 |
| [Melchsee-Frutt im Winter](frutt-winter.jpg) | 49 519 | 49 807 | 61 → 61 |
| [Übungsplatz](test.jpg) | 36 239 | 36 071 | 41 → 41 |
| [Kesslerplatz](schlieren.jpg) | 37 709 | 39 705 | 77 → 77 |
| [Zürich HB im Winter](hauptbahnhof-winter.jpg) | 50 701 | 53 765 | 73 → 71 |

Die beiden Stadtansichten erfordern mit Wartehallen und Oberleitungen rund 5 bzw. 6 % mehr Dreiecke. Die neuen Objekte liegen in den vorhandenen Strassenmeshes. In Stöckalp beträgt die Zunahme rund 1,3 %, auf dem Übungsplatz sinkt die Zahl leicht.

![Kesslerplatz](schlieren.jpg)
![Stöckalp](stockalp.jpg)
![Zürich HB im Winter](hauptbahnhof-winter.jpg)

### Messung während der Fahrt

Der Vergleich nutzt `scripts/measure-stalls.cjs` mit lokal bereitgestelltem Offline-HTML in Chromium, SwiftShader, Sommer, Low, 200 × 120 Pixeln und dem Yaris. Die 300 Sprünge von km 13 bis 15,392 messen die Hauptthread-Zeit beim Renderaufruf. Das ist ein Lasttest für das Nachladen, keine Echtzeitfahrt. Die Ausgangsmessung stammt aus PR #7. Die neue Fassung enthält auch die inzwischen eingespielten Lenkungsänderungen.

| Ein Durchlauf | Median | 95. Perzentil | Maximum | Neue Shader |
| --- | ---: | ---: | ---: | ---: |
| Vorher | 5,8 ms | 37,4 ms | 9 378,7 ms | 0 |
| Jetzt | 3,1 ms | 36,4 ms | 6 691,6 ms | 0 |

Die lange Blockade bleibt relevant. Bei manuellem Wechsel auf High entstanden 15 neue Shader, beim Wechsel zurück auf Medium drei. Die Werte können durch die Systemlast stark schwanken. Ein Test auf dem MacBook Pro von 2019, auf echter Mobilhardware und mit WebGPU steht aus.
