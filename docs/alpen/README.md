# Acht Autos, Bergstrecke und Übungsplatz

[28 Sekunden Rundumansichten als MP4](Autos.mp4) · [Alle acht als Foto](Autos.jpg) · [Blender-Szenen als ZIP](Blender.zip)

Das Video zeigt die detaillierten GLBs aus dem Spiel bei gleichmässigem Studiolicht. Jede Ansicht dreht sich 3,5 Sekunden. Die Fotos weiter unten stammen aus dem laufenden Spiel mit WebGL2. Für den Einstieg im Spiel empfehlen wir **Sommer**, **Streckenprofil** und den **Übungsplatz**. Mit **Esc → Grafik → High** sind die Details der Filmversion sichtbar.

![Die acht Modelle in Seitenansicht](Autos.jpg)

## Porsche 911 GT3 RS der Baureihe 992

Oben ist jeweils das frühere Modell (`efbe153`), unten die neue Blender-Version (`f80dce5`) zu sehen. Für die vier Aufnahmen im Übungszentrum wurde im Testbrowser die Kamera fixiert und die Oberfläche ausgeblendet. Beide Fassungen nutzen dieselben Kamerakoordinaten relativ zum Wagen. Die Aufnahmehilfe ist im Spiel nicht aktiv.

[Front schräg](front.jpg) · [Seite](side.jpg) · [Heck schräg](rear.jpg) · [Verfolger](chase.jpg)

![Vergleich der Front](front.jpg)
![Vergleich der Seite](side.jpg)
![Vergleich der Heckpartie](rear.jpg)
![Vergleich aus der Verfolgerkamera](chase.jpg)

Beim 992 sind das durchgehende Lichtband, die breiteren Schultern und der von oben gehaltene Heckflügel die wichtigsten Erkennungsmerkmale. Das blaue Beispielbild mit getrennten Leuchten zeigt eine andere Heckgestaltung. Die Modellabmessungen orientieren sich an den Fahrzeugdaten. Beim Porsche reicht die Flügeloberkante bis 1,51 m. Die Aussenspiegel vergrössern die Gesamtbreite der Fahrzeuge. Für eine massgenaue Übereinstimmung fehlen vermessene Oberflächen. Insbesondere Glasübergänge, Leuchteninneres, Spaltmasse, Innenräume und die Formen der Anbauteile sind vereinfacht. Die Rallyedekore sind eigene Entwürfe.

## Vergleich der Strecken

Oben ist der Ausgangsstand `6545105`, unten die Grafikfassung `7d72113` vor Übernahme der neuen Navigation und Fahrschule. Die Bedienoberfläche des aktuellen Builds weicht deshalb ab. Beide Bilder pro Paar zeigen den gleichen Startort, das gleiche Fahrzeug und die gleiche Jahreszeit auf High.

### Übungsplatz im Sommer

![Porsche auf dem Übungsplatz](porsche.jpg)

### Stöckalp im Winter

![GR Yaris Rally2 in Stöckalp](winter.jpg)

### Melchsee-Frutt im Sommer

![Huayra in Melchsee-Frutt](sommer.jpg)

### Grafikstufen

| Ansicht im Spielstand `7d72113` | Low | Medium | High |
| --- | --- | --- | --- |
| Desktop mit Impreza in Kerns | [Low](kerns-low.jpg) | [Medium](kerns-medium.jpg) | [High](kerns-high.jpg) |
| Handy quer, emuliert | [GT3 RS](handy-low.jpg) | [GR Yaris Rally1](handy-medium.jpg) | [Audi S1 E2](handy-high.jpg) |

### Mit Navigation und Fahrschule

Auch nach der Zusammenführung wurden die Modelle aus der Offline-HTML geladen. Die beiden Aufnahmen zeigen [den Delta S4 am Kesslerplatz](delta.jpg) und [den Stratos in Stöckalp im emulierten Handy-Querformat](stratos.jpg), beide auf Medium. Die Stadt verwendet den Kartenstand von Zürich aus dem Hauptbranch. Der ältere Entwurf für den Kesslerplatz aus [PR 5](https://github.com/cgnbaba-hub/racing_rally/pull/5) bleibt separat.

## Prüfprotokoll

| Fahrzeug | Dreiecke Low und Medium | Dreiecke High und Ultra | Meshes High |
| --- | ---: | ---: | ---: |
| Porsche 911 GT3 RS | 14 392 | 49 964 | 32 |
| Pagani Huayra | 14 393 | 48 430 | 29 |
| Toyota GR Yaris Rally2 | 12 780 | 44 016 | 31 |
| Toyota GR Yaris Rally1 | 13 664 | 44 804 | 31 |
| Subaru Impreza WRC ’97 | 12 080 | 41 972 | 32 |
| Audi Sport quattro S1 E2 | 14 210 | 44 398 | 33 |
| Lancia Delta S4 | 13 546 | 48 318 | 34 |
| Lancia Stratos HF | 13 210 | 43 490 | 31 |

Messung mit [measure-stalls.cjs](../../scripts/measure-stalls.cjs) im lokal installierten Chromium mit SwiftShader und WebGL2 bei 200 × 120 Pixeln. Ein lokaler HTTP-Server lieferte jeweils die unveränderte Offline-HTML aus. Pro Stand ein Durchlauf ab Stöckalp im Sommer auf Low. Der Test versetzt den Wagen von km 13,000 bis 15,392 in 8-m-Schritten und misst 300 synchrone Renderaufrufe auf dem Hauptthread. Er zählt Aufrufe von WebGL `linkProgram`. Die Zeiten enthalten mögliche Wartezeiten auf vorherige Grafikaufträge. Eine Bildrate lässt sich daraus nicht ableiten.

| Stand | Median | 95. Perzentil | Maximum | Neue Programme während der Fahrt |
| --- | ---: | ---: | ---: | ---: |
| Hauptbranch `efbe153` | 3,8 ms | 39,0 ms | 12 146,9 ms | 0 |
| Integrierter Grafikstand `f80dce5` | 4,3 ms | 35,9 ms | 8 512,2 ms | 0 |

Die manuellen Stufenwechsel unmittelbar danach blockierten teils erheblich länger. Insbesondere der erste Wechsel auf Medium muss auf echter Hardware untersucht werden. Die Ursache ist offen. Die Automatik bleibt bei den beiden kompakten Stufen.

| Wechsel | Hauptbranch | Grafikstand | Neue Programme vorher / nachher |
| --- | ---: | ---: | ---: |
| Low → Medium | 13 640,9 ms | 38 305,9 ms | 0 / 0 |
| Medium → High | 1 571,1 ms | 2 011,5 ms | 10 / 15 |
| High → Medium | 7 655,9 ms | 8 543,0 ms | 3 / 3 |
| Medium → Low | 903,1 ms | 913,6 ms | 0 / 0 |

WebGPU, ein echtes Mobilgerät und das MacBook Pro von 2019 stehen für die Abnahme aus. [Quellen und Rechte](../../ATTRIBUTION.md)
