# Fahrplan

## Spielbarer Stand

22 Fahrzeuge, Datenblätter und weitere Details in Stadt, Alpen und Testzentrum sind umgesetzt. Offen sind die Abstimmung der 14 neuen Fahrzeuge mit echten Messdaten und Audiomaterial, die Prüfung des Speicherbedarfs auf Mobilgeräten und ein Vergleich der Bildzeiten auf dem MacBook. Für die nächste Grafikrunde sollen die Standorte der Wartehallen und Beschilderung mit Ortsfotos abgeglichen werden.

Der [Streckenvergleich](docs/strecken/README.md) misst den Zeichenaufwand der neuen Fassaden, des Übungsplatzes und der Alpendetails. Offen bleiben Bildzeiten, Texturspeicher und Ladehänger auf echter Hardware.

Die [acht Blender-Modelle und die überarbeiteten Strecken](docs/alpen/README.md) sind in beiden Exporten enthalten. Der Vergleich mit dem Hauptbranch zeigt lange Blockaden bei der manuellen Grafikumschaltung. Auf dem Mac die Fahrt und den Wechsel Low → Medium getrennt untersuchen.

Die [Funktionsübersicht](STATUS.md) beschreibt die JavaScript-Version auf GitHub. Sie enthält 22 Fahrzeuge und eine feste Wahl zwischen Sommer und Winter. Der [Paketplan](ARBEITSPAKETE.md) beschreibt die Abnahme je Modul.

**Schlieren ZH** ist als ebener Stadtausschnitt mit freiem Fahren, Strassenkarte und Rücksetzen spielbar. Den Verlauf mehrstöckiger Kreuzungen, tatsächliche Gebäudehöhen, Tramtrassen und lokale Fassaden vor Ort abgleichen. Der Horizont ist stilisiert.

### Nachgewiesene Streckenprüfung

Die 94 Eingabedateien des ursprünglichen Exports wurden anhand ihrer SHA-256-Werte geprüft. Aus dem vorhandenen Rohdatenbestand liessen sich die vier Laufzeitdateien und das Quellenverzeichnis mit GDAL 3.10.3 bytegleich neu erzeugen. Ein erneuter Abruf aktueller OSM- und swisstopo-Daten kann abweichen.

Die folgenden Läufe verwenden den Spielcode aus GitHub-Stand `4d1b172` und das angepasste Werkzeug `tools/drive.mjs`. Der automatische Fahrer steuert, gibt Gas und bremst. Der Lauf prüft den Weg bis ins Ziel und die erzeugten Ghost-Daten im Arbeitsspeicher.

| Fahrzeug und Jahreszeit | Ziel | Wegpunkte | Sektoren | Bergungen | Grösste beobachtete Querabweichung |
| --- | ---: | ---: | ---: | ---: | ---: |
| GR Yaris Rally2, Winter | 24,054 km | 6 | 5 | 0 | 0,88 m |
| 911 GT3 RS, Sommer | 24,054 km | 6 | 5 | 0 | 0,95 m |

Die Abweichung zur Mittellinie wurde einmal pro Simulationssekunde erfasst. Die Läufe ohne Grafik prüfen weder Bildschirmleistung noch Speicherung in einem echten Browser. Frühere Messwerte der TypeScript-Version sind wegen der geänderten Physik nur historische Vergleichswerte.

## Nächste Abnahmen in Reihenfolge

1. **Lenkung und Bildhänger am MacBook Pro 2019.** Im älteren Fahrtest funktionierten die Tasten über Bluetooth, die Sticks blieben wirkungslos und das Bild blieb teils mehrere Sekunden stehen. Mit der aktuellen Version Stick, Einlernen, Steuerkreuz und optional WebHID prüfen. Dieselbe Anfahrt in Stöckalp mit Automatik und Low wiederholen. Browser, GPU, Auflösung, FPS, Bildzeiten und Hänger in der Telemetrie festhalten. Stabile 60 FPS bleiben das Ziel.
2. **Fahrgefühl.** Porsche und Pagani bei Sommerhaftung und Rallyeautos auf Schnee und Schotter vergleichen. Einlenken, Handbremse und Abfangen mit gleichen Hilfen prüfen. Bremsweg und stationäre Kreisfahrt als reproduzierbare Tests der aktuellen Physik ergänzen. Beschleunigungszeiten gegen passende Fahrzeugreferenzen prüfen.
3. **Ton.** Last und Schub mit freigegebenen Referenzaufnahmen vergleichen. Ein synthetisches Klangprofil kann ohne kontrollierten Hörtest keine prozentuale Übereinstimmung belegen.
4. **Integration.** Ghost nach Browserneustart und bei geänderter Lenkhilfe prüfen. Grössere GLB- und WAV-Dateien im Offline-Export prüfen. Technische Angaben der fünf ergänzten Rallyeautos anhand der Originalquellen verifizieren. Erst danach die prozeduralen Karosserien und Landschaft weiter verfeinern.

## Spätere Ausbaustufen

- Weitere Alpenpässe und Strecken im Kanton Zürich einschliesslich Zürich Stadt und einer Erweiterung des Ausschnitts von Schlieren
- Weitere Rallye-, Super- und Hypercars, LKW und Panzer
- Schadensmodell, Lenkrad mit Force Feedback und Multiplayer
- Dynamische Wetter- und Tageszeitwechsel
- Manuelles Schalten

## Weitere Grafikarbeit

- [Porsche und Chiron im Bildvergleich](docs/optik/README.md) mit weiteren Referenzen und Ansichten prüfen. Auch [beide Yaris und Huayra](docs/precision/README.md) mit Fahrzeugfotos abgleichen. Die übrigen 17 Karosserien einzeln nach Seitenansicht, Radläufen, Dachlinie, Front und Heck überarbeiten.
- Die Fassaden und Dächer im Bereich Kesslerplatz und Bahnhofplatz mit Ortsfotos vergleichen. Der Einsatz der Gebäude folgt bislang Annahmen.
- WebGPU, echte Mobilgeräte und das MacBook Pro unter längeren Fahrten überprüfen. Lange Ladeausreisser und Kosten beim manuellen Wechsel auf High bleiben offen.
