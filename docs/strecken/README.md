# Vergleich der Streckengrafik

Jedes Bild zeigt oben den Stand von [PR #6](https://github.com/cgnbaba-hub/racing_rally/pull/6) und unten die überarbeitete Strecke. Beide Bilder stammen aus dem laufenden Spiel mit dem Toyota GR Yaris Rally2 auf Medium. Die Screenshots sind im Stand aufgenommen.

## Zeichenaufwand pro Bild

| Szene | Dreiecke vorher | Dreiecke jetzt | Änderung | Zeichenaufrufe vorher → jetzt |
| --- | ---: | ---: | ---: | ---: |
| [Stöckalp im Sommer](stockalp.jpg) | 57 513 | 42 693 | -25,8 % | 62 → 62 |
| [Melchsee-Frutt im Winter](frutt-winter.jpg) | 65 197 | 49 519 | -24,0 % | 61 → 61 |
| [Kerns im Sommer](kerns.jpg) | 127 981 | 68 467 | -46,5 % | 61 → 61 |
| [Übungsplatz im Sommer](test.jpg) | 62 381 | 36 239 | -41,9 % | 54 → 41 |
| [Kesslerplatz im Sommer](schlieren.jpg) | 38 311 | 37 709 | -1,6 % | 86 → 77 |
| [Zürich HB im Winter](hauptbahnhof-winter.jpg) | 51 645 | 50 701 | -1,8 % | 82 → 73 |

Gemessen in Chromium bei 960 × 540 Pixeln mit WebGL2 und SwiftShader. Das [Messskript](../../scripts/measure-scenery.cjs) zählt für ein nach dem Laden erzwungenes Bild die an WebGL übergebenen Dreiecke einschliesslich aller Instanzen und des Fahrzeugs. Die Werte beschreiben die gewählten Blickwinkel. Sie sagen weder die Bildrate noch den Stromverbrauch voraus.

Für den Vergleich beide Stände mit `npm run offline` bauen, die HTML-Dateien getrennt aufbewahren und jeweils mit demselben Messskript öffnen. Playwright wird nur für diese Messung benötigt. Die Umgebungsvariable `CHROMIUM_PATH` kann auf die lokal installierte Chromium-Datei zeigen.

```sh
node scripts/measure-scenery.cjs dist/offline/Racing-Rally.html dist/scenery
```

## Fahrtest ab Stöckalp

[measure-stalls.cjs](../../scripts/measure-stalls.cjs) startet mit Low, Sommer, 200 × 120 Pixeln. Die Strecke von km 13,000 bis 15,392 wird in 300 Sprüngen zu je acht Metern abgetastet. Beide Messungen nutzen den installierten Chromium mit SwiftShader und die Einzeldatei über einen lokalen HTTP-Server. Je ein Durchlauf in derselben Sitzung. Der Stand aus PR #6 wurde neu gemessen. Die sechs Bilder und Zählungen auf Medium entstanden vor der letzten Optimierung der Kachelauswahl und fester Objektmatrizen. Die zusätzliche Begrenzung entfernter Kleinteile gilt nur auf Low.

Zeiten in Millisekunden auf dem Hauptthread, bei Stufenwechseln stehen neue WebGL-Programme in Klammern. Frühere Renderaufträge können spätere Aufrufe blockieren.

| Messwert | Vorher | Jetzt |
| --- | ---: | ---: |
| Median | 5 | 5,8 |
| 95. Perzentil | 37,9 | 37,4 |
| Maximum | 9566 | 9378,7 |
| Neue WebGL-Programme | 0 | 0 |
| Low → Medium | 40376 (0) | 36325,8 (0) |
| Medium → High | 2266,8 (15) | 2194,6 (15) |
| High → Medium | 8605,7 (3) | 8776,3 (3) |
| Medium → Low | 979,5 (0) | 1021,5 (0) |

Die Abnahme auf dem MacBook Pro von 2019, einem echten Mobilgerät und unter WebGPU steht aus. Die stabilen 60 Bilder pro Sekunde sind ein Ziel. Für die Fassaden in der Stadt steigt der geschätzte GPU-Speicherbedarf um rund 6,6 MiB bei RGBA8 mit Mipmaps. Schaufenster, Zäune und Testzentrum sind gestalterische Ergänzungen. [Quellen](../../ATTRIBUTION.md)

## Spielansichten

### Stöckalp im Sommer

![Stöckalp im Sommer](stockalp.jpg)

### Melchsee-Frutt im Winter

![Melchsee-Frutt im Winter](frutt-winter.jpg)

### Kerns im Sommer

![Kerns im Sommer](kerns.jpg)

### Übungsplatz im Sommer

![Übungsplatz im Sommer](test.jpg)

### Kesslerplatz im Sommer

![Kesslerplatz im Sommer](schlieren.jpg)

### Zürich HB im Winter

![Zürich HB im Winter](hauptbahnhof-winter.jpg)
