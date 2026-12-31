# Stand

## Herkunft des Codes

Für die Rekonstruktion lag der ursprüngliche TypeScript-Quellcode damals nicht vor. Er wurde aus der fertigen `Racing-Rally.html` zurückgewonnen. `main.js`, `view.js`, `run.js`, `world/world.js`, `world/stageWorld.js` und `cars/models.js` tragen deshalb noch kurze, maschinell erzeugte Variablennamen. Physik, Strecke, Eingabe, Grafikautomatik und Klang sind neu geschrieben.

## Übergabe des ursprünglichen Projekts

Der frühere TypeScript-Stand ist wieder verfügbar. Die aktive Version bleibt das rekonstruierte JavaScript-Projekt mit den nachfolgenden Erweiterungen. Das ursprüngliche [Quellenverzeichnis](public/stage/sources.json), die [Geodaten-Pipeline](tools/README.md) und die Prüfungen der Streckendaten sind wieder im Projekt. Der frühere automatische Fahrer wurde für die aktuelle Physik und beide Jahreszeiten angepasst.

[Architektur](ARCHITECTURE.md) · [Entscheidungen](DECISIONS.md) · [Arbeitspakete und GitHub-Ablauf](ARBEITSPAKETE.md) · [Fahrplan und Prüfergebnisse](ROADMAP.md)

## Erledigt

- **Lenkung:** automatische Mitte und Reichweite, beide Sticks, Steuerkreuz, Einlernen beliebiger Achsen, direkter Zugriff über WebHID. Lenken im Stand am Berg.
- **Hänger:** Die Automatik wechselte während der Fahrt auf High und kompilierte dabei 12 Shader. Sie bleibt jetzt bei Low oder Medium. Feine Geländekacheln entstehen verteilt über mehrere Bilder. Hänger über 0,25 s stehen in der Telemetrie.
- **Sommer:** Asphalt und Schotter, andere Reifen, eigene Landschaft, Staub.
- **Fahrzeuge:** GR Yaris Rally1, Audi S1 E2, Delta S4, Impreza WRC '97 und Stratos kommen hinzu.
- **Fahrgefühl:** ESP und Traktionskontrolle lassen Drifts zu, Lenkhilfe, schnellerer Start.
- **Klang:** berechneter Motorklang je Fahrzeug mit Turbo, Fehlzündungen und Getriebe.

## Nicht am echten Gerät geprüft

- Switch Pro über Bluetooth am Mac, besonders die direkte Verbindung.
- Hänger unter WebGPU am Mac. Gemessen wurde nur mit Software-Rendering unter WebGL2.
- Klang nach Gehör. Geprüft sind Spektrum, Zündfrequenz und Pegel.

## Offen

- Klang an eine Referenzaufnahme angleichen.
- Manuelles Schalten.
- Grafik: Fahrzeugmodelle, Vegetation, Felsen.
- Zurückgewonnene Dateien lesbar umbenennen oder mit dem Originalquellcode zusammenführen.

Bestzeiten aus der alten Version gelten nicht mehr, weil sich die Fahrphysik geändert hat.

## Grafik und freies Fahren in Schlieren

- Alle acht Fahrzeuge verwenden eigene prozedurale Karosserien, Heckleuchten, Schriftzüge und Räder. Beim Losfahren schwenkt die Kamera von der schrägen Heckansicht in die Verfolgerposition. Die Geometrie ist angenähert. Der neue GT3-RS-Flügel reicht an den Endplatten bis etwa 1,54 m über den Boden. Ein eigenes GLB hat weiterhin Vorrang.
- Die Tests prüfen unter anderem Abmessungen, Radpositionen, höchstens 15 000 Dreiecke auf Low und Medium sowie höchstens 40 Meshes pro Fahrzeug ohne browserabhängige Texturen. Für die detaillierte Porsche-Variante liegt die Obergrenze bei 80 000 Dreiecken. Das ist kein Bildratentest.
- Bergstrecke und Übungsplatz haben detailliertere Oberflächen. Auf der Etappe kommen differenzierte Böschungen, Felsen und Dächer hinzu.
- Schlieren ZH ist in beiden Jahreszeiten als ebene Karte mit Gebäudekollisionen und Strassennamen spielbar. Start am Kesslerplatz auf der Badenerstrasse. Brücken und Unterführungen sind vereinfacht.

## Artifact

`npm run artifact` legt alle Dateien für ein claude.ai-Artifact in `dist/artifact` ab. Auto, Strecke, Modus und Jahreszeit wechseln ohne Neuladen der Seite. Geprüft in einem Sandbox-Rahmen mit gesperrten externen Anfragen, darunter 22 Neustarts hintereinander. Die direkte Switch-Pro-Verbindung (WebHID) ist eingebettet gesperrt, die normale Gamepad-Schnittstelle nicht zwingend.

## Handy

`src/touch.js` blendet auf Touch-Geräten ein Lenkfeld, Gas, Bremse, Handbremse, Rückwärtsgang und Zurücksetzen ein. Tastatur oder Gamepad blenden sie wieder aus, die nächste Berührung holt sie zurück. Geprüft mit echten Mehrfinger-Ereignissen in Chromium bei 390×664, 412×839, 750×342 und 568×320 Pixeln, auch im Artifact-Rahmen. Auf einem echten iPhone oder Android-Gerät sind Bildrate, Ton und Lenkgefühl noch nicht geprüft.

## Ton am Handy und Klangbank

- `src/audio/session.js` meldet den Ton auf iPhones als Wiedergabe an, damit ihn der Stummschalter nicht unterdrückt. Oben gibt es auf Touch-Geräten einen Tonknopf. Geprüft mit iPhone- und Android-Profil in Chromium samt Artifact-Regeln, nicht auf einem echten iPhone.
- Alle acht Autos nutzen eine Klangbank aus KI-erzeugten Motorklängen (siehe `SOUND.md`). Der berechnete Motor läuft nur, bis sie geladen ist oder wenn sie fehlt.
- Schlieren startet an der Haltestelle Kesslerplatz (Badenerstrasse, Position aus OpenStreetMap).

## Einzelabnahme des Porsche

Der erste Entwurf wurde abgelehnt. Für die nächste Version ist der [992 GT3 RS mit den Daten von 2022](docs/gt3rs/REFERENZEN.md) festgelegt. Die Blender-Konturstudie und ein Exporttest mit dem bisherigen Modell liegen vor. Die folgenden Angaben beschreiben den bisherigen Spielstand.

Der [Bildvergleich](docs/gt3rs/README.md) zeigt die neue Karosserie am Kesslerplatz. Das Modell enthält eine gerundete Aussenhaut, Radkästen, getrennte Rückleuchten, eine getönte Verglasung mit vereinfachtem Innenraum sowie Y-Speichen mit Bremsscheiben. Die vier Radmittelpunkte folgen der gemeinsamen Spurweite der Simulation. Vorne und hinten wird wie in der Physik derselbe Abrollradius verwendet.

| Stufe | Dreiecke inkl. Räder | Meshes | Lack |
| --- | ---: | ---: | --- |
| Low und Medium | 12’396 | 25 | Vorberechnete Reflexion |
| High und Ultra | 64’374 | 25 | Klarlack und statisches Umgebungsbild |

Die Aufnahmen entstanden auf einem Linux-Rechner unter Chromium mit WebGL2, auch im emulierten Handy-Querformat. Die Messung unter WebGPU auf dem Mac und Tests auf physischen Handys stehen aus. Die Freigabe dieses Entwurfs für weitere Fahrzeuge und die Arbeiten an Stadt, Bergstrecke und Licht stehen ebenfalls aus.
