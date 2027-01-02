# Stand

## Karosserien und Umgebung

[Film, Vergleichsbilder und Messung](docs/precision/README.md) zu GR Yaris Rally2, GR Yaris Rally1 und Huayra. Beide Detailstufen und die Fahrzeugkarten sind aktualisiert. Der Schattenwurf auf High und Ultra nutzt ein kompaktes Modell. Alle 22 Fahrzeuge verwenden beim Fahren gebündelte Radteile. Die Haltestellen auf der Stadtkarte und die Chalets im Gebirge haben zusätzliche Oberflächendetails.

## Fuhrpark mit 22 Autos

Unter **I** oder **Setup → Fahrzeugdaten** stehen alle Modelle mit Studioansicht, Fahrwerten und simulierter 0–100-Zeit. Die 14 neuen Karosserien sind eigene Blender-Annäherungen, die Motorprofile synthetische Platzhalter. Schätzwerte, Quellen und die Vereinfachung der Hybridantriebe sind dokumentiert. Eine fahrzeugspezifische Validierung mit realen Messfahrten steht aus.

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
- **Absicherung:** Ein Fehler in einem einzelnen Bild hält das Spiel nicht mehr an. Fällt die Grafik aus, startet sie an derselben Stelle neu, nach dem zweiten Mal mit WebGL2. Auslöser für den gemeldeten Hänger in der Fahrschule war hier nicht nachstellbar. Geprüft wurden erzwungener Kontextverlust und erzwungene Fehler.
- **Klang:** berechneter Motorklang je Fahrzeug mit Turbo, Fehlzündungen und Getriebe.

## Nicht am echten Gerät geprüft

- Switch Pro über Bluetooth am Mac, besonders die direkte Verbindung.
- Hänger unter WebGPU am Mac. Gemessen wurde nur mit Software-Rendering unter WebGL2.
- Klang nach Gehör. Geprüft sind Spektrum, Zündfrequenz und Pegel.

## Offen

- Klang an eine Referenzaufnahme angleichen.
- Manuelles Schalten.
- Grafik weiter mit Referenzbildern und Messungen auf echter Hardware abgleichen.
- Zurückgewonnene Dateien lesbar umbenennen oder mit dem Originalquellcode zusammenführen.

Bestzeiten aus der alten Version gelten nicht mehr, weil sich die Fahrphysik geändert hat.

## Grafik und freies Fahren in Schlieren

- Die ursprünglichen acht Fahrzeuge verwenden überarbeitete eigene Blender-Modelle in zwei Detailstufen. Beim Losfahren schwenkt die Kamera von der schrägen Heckansicht in die Verfolgerposition. Die Geometrie ist angenähert. Der GT3-RS-Flügel reicht im Modell bis etwa 1,51 m über den Boden. Ein eigenes GLB hat weiterhin Vorrang.
- Die Tests prüfen unter anderem Abmessungen, Radpositionen, höchstens 15 000 Dreiecke auf Low/Medium, 80 000 auf High/Ultra und höchstens 40 Meshes je Stufe ohne browserabhängige Texturen. Das ist kein Bildratentest.
- Bergstrecke und Übungsplatz haben detailliertere Oberflächen. Auf der Etappe kommen differenzierte Böschungen, Felsen und Dächer hinzu.
- Schlieren ZH ist in beiden Jahreszeiten als ebene Karte mit Gebäudekollisionen und Strassennamen spielbar. Start am Kesslerplatz. Brücken und Unterführungen sind vereinfacht.

## Lenkung am Handy

- Beim Erkunden schaukelte sich die Lenkhilfe auf: Sie zielte nach jedem Tippen nur 0,3 bis 0,5 s voraus. Der GT3 RS war im Winter 25 % der Zeit mehr als 20° quer. `follow()` in `src/driver.js` folgt jetzt der Krümmung der Strasse und dämpft die Drehung. Im selben Test bleibt jedes der acht Autos unter 11°.
- Kleine Daumenbewegungen stellen bei «Selbst fahren» und «Zielpunkt» nur noch den Winkel zur Strasse ein (`hold()` in `src/driver.js`), ab zwei Dritteln des Wegs lenkt der Daumen allein. Test auf 8 geraden Strassen mit 2 Autos und zitterndem Daumen: «Zielpunkt» blieb vorher in 0 von 16 Fahrten auf der Strasse, jetzt in 16.
- «Zielpunkt» lenkt auch rückwärts.
- Abbiegen wird nur noch eingeplant, wenn der Bremsweg reicht.
- `holdLine()` in `src/vehicle.js` ist die Stabilitätskontrolle hinter «Stabil».
- Bergstrecke km 14 bis 21 im Sommer bei 80 % Hilfe: Yaris, GT3 RS und Stratos ohne Berührung, Delta S4 mit sechs leichten.
- Der Daumen wurde mit Berührungsereignissen in Chromium geprüft, nicht auf einem echten Handy.

## Zürich und Navigation

- Fahrt vom Kesslerplatz zum Hauptbahnhof und zum Bürkliplatz bei voller Lenkhilfe ohne Berührung: Yaris Rally2 in beiden Jahreszeiten, Huayra im Winter. Delta S4 (Sommer) und GT3 RS (Winter) streifen je einmal eine Wand, kommen aber an. Beim Erkunden fährt das Auto in der Stadt höchstens 110 km/h.
- Neue Zellen kosten in Chromium mit Software-Grafik höchstens 18 ms pro Bild. Echte Handys und WebGPU sind nicht gemessen.
- Auf einer geraden Strasse verliess das Auto bei 4° Abweichung ohne Lenken nach rund 4 s die Fahrbahn. Mit der Geradeaus-Hilfe bleibt es darauf.

## Artifact

`npm run artifact` legt alle Dateien für ein claude.ai-Artifact in `dist/artifact` ab. Auto, Strecke, Modus und Jahreszeit wechseln ohne Neuladen der Seite. Geprüft in einem Sandbox-Rahmen mit gesperrten externen Anfragen, darunter 22 Neustarts hintereinander. Die direkte Switch-Pro-Verbindung (WebHID) ist eingebettet gesperrt, die normale Gamepad-Schnittstelle nicht zwingend.

## Handy

`src/touch.js` blendet auf Touch-Geräten ein Lenkfeld, Gas, Bremse, Handbremse, Rückwärtsgang und Zurücksetzen ein. Tastatur oder Gamepad blenden sie wieder aus, die nächste Berührung holt sie zurück. Geprüft mit echten Mehrfinger-Ereignissen in Chromium bei 390×664, 412×839, 750×342 und 568×320 Pixeln, auch im Artifact-Rahmen. Auf einem echten iPhone oder Android-Gerät sind Bildrate, Ton und Lenkgefühl noch nicht geprüft.

## Ton am Handy und Klangbank

- `src/audio/session.js` meldet den Ton auf iPhones als Wiedergabe an, damit ihn der Stummschalter nicht unterdrückt. Oben gibt es auf Touch-Geräten einen Tonknopf. Geprüft mit iPhone- und Android-Profil in Chromium samt Artifact-Regeln, nicht auf einem echten iPhone.
- Die ersten acht Autos nutzen eine Klangbank aus KI-erzeugten Motorklängen (siehe `SOUND.md`). Der berechnete Motor läuft nur, bis sie geladen ist oder wenn sie fehlt.
- Schlieren startet an der Haltestelle Kesslerplatz (Badenerstrasse, Position aus OpenStreetMap).

## Fahrzeugmodelle im Spiel

Die [ersten Studien](docs/fahrzeuge/README.md) dokumentieren die Vorstufe. Das [Blender-Archiv](docs/alpen/Blender.zip) enthält den früheren Stand der ersten acht Autos. Die aktuellen [44 GLBs](public/vehicles) decken alle 22 Fahrzeuge ab. Die Generatoren für den neuen Stand sind im [README](README.md#modelle-mit-vorberechneten-schatten-exportieren) beschrieben. Während der Fahrt drehen die Bremssättel nicht mit der Felge. Tests prüfen beide Detailstufen einschliesslich Material, Dreiecken, Radzentren und Lenkwinkel. Die realen Karosserieflächen und Innenräume sind nur angenähert.

## Bergstrecke und Testzentrum

[Streckenvergleich mit dem Stand von PR #6](docs/strecken/README.md). Die neuen Fenster und Fassaden sind teilweise als Textur gezeichnet. Zäune und Startbrücke sind rein optische Kulissen. Strassenführung und Kollisionsflächen bleiben unverändert.

[Galerie, Video und Messung im Browser](docs/alpen/README.md). Beim Fahrtvergleich auf Low wurden auf der Sommerstrecke keine neuen WebGL-Programme verknüpft. Lange Blockaden, insbesondere beim manuellen Wechsel auf Medium, bleiben offen.

Die Etappe enthält in Sommer und Winter detailliertere Chalets an 598 vorhandenen Gebäudepositionen, profilierte Leitplanken, Böschungen und Felsen. Der Übungsplatz besitzt eine markierte 400-m-Gerade, zwei Kreisflächen und eine Werkstatt. Die neuen Flächen sind optisch ausgearbeitet. Die Streckendaten, Fahrbahnphysik und Kollisionen sind unverändert.

## Steuerungen

- `src/driver.js` (Fahrlinie, Zielpunkt, Beifahrer, Kurvenbremse), `src/roadLine.js` (Strassenverlauf, Abbiegen, Kurvenansagen), `src/guide.js` (Linie, Zielpunkt und Tor auf der Strasse), `src/coDriverVoice.js` (Stimme des Geräts).
- Die Hilfen geben dem Fahrzeug nur einen Radwinkel vor (`guide` in `Vehicle.steer`) und dosieren Gas und Bremse. Die Reifenphysik bleibt unverändert.
- In der Simulation nur mit Gas und 100 % Lenkhilfe: GR Yaris Rally2 über 24 km im Sommer eine Berührung ohne Zurücksetzen, im Winter drei Berührungen und einmal Zurücksetzen (km 9,4). Hecktriebler streifen häufiger die Leitplanke.
- Noch von niemandem am echten Laptop oder Handy gefahren. Timing-Fenster und Stärken stehen in `RATINGS`, `rate` und `slow`.

## Ideallinie, Fahrschule und Luftbilder

- `src/racingLine.js` berechnet die Ideallinie mit Zieltempo und bewertet Kurven. `src/school.js` und `src/drift.js` enthalten die Lektionen, `src/map.js` beide Karten.
- Gerechnet geprüft: Ein Testfahrer, der Linie und Bremshinweisen genau folgt, berührt auf 4 km Bergstrasse (km 15 bis 19, Yaris, Sommer) einmal etwas. Die Tasten des Fahrlehrers bestehen alle Lektionen mit acht Autos im Sommer und fünf geprüften Autos im Winter. Mit 0,2 s Verzögerung dreht sich der Huayra im Winter.
- Die Bilder decken das spielbare Schlieren und einen Streifen entlang der Bergstrecke ab. Weitere Orte brauchen ein eigenes Gebiet in `tools/satellite.py`.
- Nicht von Menschen auf echten Geräten gefahren.

## Mehr Details auf allen Karten

- Schlieren und Zürich erhalten 185 dekorative Wartehallen einschliesslich der fünf Startorte, mit Bänken, Fahrplänen, Abfallkübeln und Platten. Oberleitungen und Masten folgen den Gleisen. Die Farben der Strassenobjekte sind als normalisierte Bytes gespeichert.
- Auf der Bergstrecke stehen 70 gelbe Wegweiser, 24 Holzstapel und zehn Rallyebanner. Low zeigt im Nahbereich etwa die Hälfte der Grasbüschel und Schneeverwehungen. Die Elemente nutzen die vorhandenen Instanzgruppen.
- Auf dem Übungsplatz helfen acht Rennflaggen, Pfeile und die nummerierten Zielfelder 03 und 04 bei der Orientierung. Etwas grössere Pfostenabstände halten die Geometrie bei sieben Meshes und unter den bisherigen Dreiecksgrenzen.
- Die neuen Dekorationen verändern weder das Strassennetz noch Kollisionen. Standorte und Gestaltung sind angenähert.

## Modellpflege

Alle 22 Fahrzeuge besitzen vorberechnete Eigenverschattung und überarbeitete Materialdarstellung. Porsche 911 GT3 RS (992), Bugatti Chiron, GR Yaris Rally1 und Rally2 sowie Huayra haben zusätzlich geänderte Formen, Leuchten, Lufteinlässe und Räder. Der jeweilige Innenraum bleibt vereinfacht. Die übrigen 17 Grundformen sind unverändert. Genauigkeit in Prozent ist ohne vermessene Vergleichsmodelle nicht belegt.

## Stadtgestaltung und Materialtest

Die Stadt hat fünf Fassadentypen, Erdgeschosse mit Läden, Lobbys und Werkstätten, ausgewählte Walmdächer und vier Laubbaumformen mit Wintervariante. Trottoirs, Randsteine und Reparaturstellen teilen sich die vorhandenen Strassenmeshes. Auf High und Ultra fallen Echtzeitschatten auf den Asphalt und das Auto. Die Standorte und Nutzungen der Läden bleiben gestalterische Annahmen. Grundriss, Fahrphysik und Ton bleiben unverändert.

[Direkter Vergleich mit dem vorigen Stand](docs/optik/README.md)
