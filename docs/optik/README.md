# Karosserien und Stadtlicht

[Zehn Sekunden Rundumsicht als MP4](Studio.mp4) · [Porsche](Porsche.webp) · [Chiron](Chiron.webp) · [Strecken](Strecken.webp) · [Handy](Handy.webp)

Der stumme Film zeigt die exportierten Modelle unter Studiolicht. Die folgenden Bilder sind Spielaufnahmen aus Chromium mit WebGL2. Links steht jeweils [der vorherige Stand](https://github.com/cgnbaba-hub/racing_rally/commit/40c812504eb39a77d6c26b8d22ffa8c55e991dee), rechts die Überarbeitung. Für die Detailansichten wurde die Kamera in der Testkopie fixiert. Die unterste Zeile zeigt die reguläre Spielkamera. Die Bildpaare sind zur Anzeige verkleinert.

## Porsche 911 GT3 RS (992) am Testzentrum

Die Kotflügel gehen nun in die Türen über. Windschutzscheibe, hintere Seitenscheiben, Leuchten, Frontöffnungen, Heckdiffusor, Flügel und Zentralverschlussräder sind neu geformt. Der Innenraum bleibt vereinfacht, der Heckflügel starr.

![992 auf High](Porsche.webp)

## Bugatti Chiron am Kesslerplatz

Die Studiovorlagen zeigen eine schmalere Leuchteneinheit, eine runde Kühlerkrone und zusammengefasste Abgasöffnungen. Die Karosserie folgt diesen Konturen. Eintrittstiefe der seitlichen Luftführung, Innenraum und Motorabdeckung bleiben Annäherungen.

![Chiron auf High](Chiron.webp)

## Stadt und Berge

Oben ist der Yaris Rally2 am Zürcher Hauptbahnhof zu sehen, unten der Pagani Huayra in Stöckalp. Beide laufen auf Medium. Die neue Stadtgestaltung folgt den vorhandenen Grundrissen. Fassaden, Baumsorten und Gebäudenutzungen sind exemplarisch.

![Zürich und Stöckalp](Strecken.webp)

Der Ford Puma Rally1 am Kesslerplatz im Winter auf Low, emuliertes Touchgerät mit 844 × 390 Pixeln.

![Puma in Schlieren](Handy.webp)

## Budgets und Messung

| Modell | High und Ultra | Low, Medium und Automatik |
| --- | ---: | ---: |
| Porsche 992 | 77 428 Dreiecke | 14 422 Dreiecke |
| Chiron | 45 553 Dreiecke | 13 005 Dreiecke |

Alle 44 GLBs werden auf Abmessungen, Radpositionen, Materialien und Grenzwerte getestet. Alle 22 Fahrzeuge nutzen neue Oberflächen und vorberechnete Eigenverschattung. Nur die beiden hier gezeigten Karosserien wurden neu modelliert.

Der Lasttest mit [measure-stalls.cjs](../../scripts/measure-stalls.cjs) verwendet die Offline-Datei über Loopback und das installierte Chromium mit SwiftShader. Er misst 300 Renderaufrufe auf Low im Sommer ab km 13 der Bergstrecke bei 200 × 120 Pixeln. Die Ausgangswerte stammen aus dem [vorigen Messprotokoll](../garage/README.md). Die Korrektur der Stadttextur nach der Messung betrifft die Bergstrecke nicht.

| Messung | Vorher | Jetzt |
| --- | ---: | ---: |
| Median | 3,1 ms | 3,2 ms |
| 95. Perzentil | 36,4 ms | 33,4 ms |
| Maximum | 6 691,6 ms | 6 066,8 ms |
| Neue Shader während der Messfahrt | 0 | 0 |

Ein einzelner Durchlauf mit Software-Rendering erlaubt keine zuverlässige Aussage über die Bildrate oder kleine Zeitdifferenzen. Beim manuellen Wechsel auf High entstanden 17 neue Shader und beim Wechsel zurück auf Medium drei. Die Hänger beim Nachladen, die Leistung der Stadt auf dem MacBook, ein echtes Handy und WebGPU bleiben offen.
