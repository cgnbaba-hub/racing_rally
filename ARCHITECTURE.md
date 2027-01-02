# Architektur der spielbaren JavaScript-Version

## Vom Start zum Bild

1. `src/main.js` liest die URL und lokal gespeicherte Einstellungen. Es erzeugt Eingabe, Strecke, Ansicht, Rapier-Welt, Fahrzeug, Spielmodus, Uhr und Ton. Der Übungsplatz läuft ohne `Stage`.
2. Pro `requestAnimationFrame` liest `Input.sample()` Tastatur und Gamepad. Optional liefert `src/switchPro.js` Berichte des Nintendo-Geräts über WebHID. `src/input.js` normalisiert Achsen und Tasten. Die Pedalrampen laufen im Physiktakt. Das Setup pausiert die Simulation.
3. `FixedClock.advance()` in `src/run.js` übernimmt höchstens 100 ms pro Bild. Es führt ganze Schritte von 1/120 s aus und behält den Rest zur Interpolation. Ein Hänger von zwei Sekunden löst damit höchstens zwölf Nachholschritte aus. Im Zeitfahren kann die simulierte Dauer von der Echtzeit abweichen.
4. `Run.step()` startet im Zeitfahren mit dem ersten Gasbefehl. Es ruft `Vehicle.step()` auf, aktualisiert Sektoren oder Driftwertung und erfasst die Zielankunft.
5. `src/view.js` interpoliert Position und Orientierung zwischen zwei Physikständen. Es setzt Radknoten, Kamera, Ghost, Spuren und Partikel. Das HUD wird während der Fahrt frühestens nach 32 ms erneuert. Der Ton erhält Kameraperspektive, Drehzahl, Gas, Gang, Schaltunterbrechung, Tempo, Schlupf, Belag und den stärksten Aufprall des Bilds.

## Kräfte und Strecke

`src/cars/specs.js` führt das Basistrio und `rallySpecs.js` zusammen. Werte unter `estimated` sind Modellannahmen. Name, Modell, Motorstimme und Fahrzeugwahl verwenden dieselbe Fahrzeug-ID. Ein GLB verändert nur die Darstellung.

`src/stage.js` baut aus den Querschnitten Tangente, Seitenrichtung und Normale. Die Kontaktsuche prüft Segmente nahe der zuletzt erreichten Station, damit sie in einer Kehre nicht auf die benachbarte Strasse springt. Die Höhen der vier Kontaktpunkte bestimmen Federweg und Dämpfung. Für Kollisionen erhält Rapier ein durchgängiges Dreiecksband mit Seitenwänden. Sichtbare Geländekacheln dürfen ihre Detailstufe unabhängig davon wechseln.

In der Stadt ersetzt `src/city.js` die lineare Etappe. Ein Raster von 48 m grenzt die Suche nach der nächsten Strassenkante pro Rad ein. Die Kontaktfläche ist eben. Rapier begrenzt die Fahrt mit Gebäudewänden und Randkollisionen. `src/world/cityWorld.js` teilt die Stadt in Zellen von 320 m. Zellen in Sichtweite entstehen in fünf Schritten, höchstens einer pro Bild, und verschwinden hinter dem Auto wieder. Gebäudewände für die Kollision gibt es nur in den neun Zellen von 120 m um das Auto. `src/cityData.js` liest die Kartendatei, `src/navigator.js` sucht Wege im Strassennetz (A*) und gibt sie der Fahrlinie in `src/roadLine.js` vor. `src/map.js` zeichnet beide Karten. Dieser Start ist ausschliesslich für freies Fahren vorgesehen.

`src/vehicle.js` bestimmt Lenkanschlag, Gegenlenkhilfe, Drehmomentverteilung und Traktionsgrenze. Pro Tick werden Antriebsstrang und Radrotation in acht Teilschritten berechnet. `src/tyre.js` begrenzt Längs- und Seitenkraft gemeinsam im Reibungskreis. `src/surfaces.js` enthält Reibwert, Rollwiderstand, Geräusch und Partikel. `src/seasons.js` legt Streckenprofil und Reifenfaktoren fest. Ein Belag im Setup überschreibt das Profil an allen Rädern. Die gemittelten Reifenkräfte und Radlasten greifen am Kontaktpunkt an. Rapier integriert den starren Körper einmal pro Tick, einschliesslich Luftkräften und ESP-Giermoment.

## Daten und Ausgabe

- Die [Geodatenwerkzeuge](tools/README.md) erzeugen die Dateien in `public/stage/`. `src/assets.js` löst lokale Pfade oder eingebettete Daten auf. Zur Fahrt sind keine Geodienste nötig.
- `src/world/world.js`, `ground.js` und `stageWorld.js` bauen Himmel, Gelände, Fahrbahn, Randobjekte, Vegetation und Gebäude. Der Renderer verwendet WebGPU mit WebGL2 als Rückfalloption. `src/quality.js` regelt die interne Auflösung. Nach der Initialisierung entstehen höchstens zwei neue feine Geländekacheln pro Aktualisierung.
- `src/audio/audio.js` lädt passende WAV-Schleifen oder erzeugt den Motor aus `voices.js` und `engine.js`. Der Synthesizer läuft bevorzugt per AudioWorklet, sonst per ScriptProcessor im Hauptthread. Abrollgeräusch, Wind und Aufprall werden separat gemischt.
- `localStorage` enthält unter anderem Belegung, Kalibrierung, Hilfen, Jahreszeit, Lautstärke und Grafik. `RunStore` vergleicht und speichert Bestzeit, Sektoren und Ghost zusammen in IndexedDB unter `rally.runs/runs`. Alle zwölf Ticks und beim Zieleinlauf wird eine Pose aus drei Positions- und vier Quaternionwerten gespeichert. Die Wiedergabe interpoliert diese Posen ohne zweite Physikwelt.
- Der Schlüssel `v2` trennt Jahreszeit, Fahrzeug, Start, Streckenlänge, Belag, ABS, ESP, TC und Schwierigkeit. Eine Änderung dieser gewerteten Einstellungen im Lauf oder eine automatische Bergung macht ihn ungültig. Die separate Lenkhilfe ist zurzeit kein Teil des Schlüssels.

## Diagnose

Mit `?debug=1` stellt das Spiel in der Browserkonsole `window.rally` mit `vehicle`, `input`, `view`, `run`, `audio`, `season` und `stalls` bereit. `src/stalls.js` erfasst Bildabstände von 0,25 bis 30 Sekunden. Hat die Arbeit des letzten Spielbilds mehr als die Hälfte des Abstands beansprucht, lautet die Zuordnung „Spiel“, sonst „Browser/Grafik“. Diese Heuristik kann GPU-Wartezeit, Betriebssystem und Speicherbereinigung nicht sicher unterscheiden.

## Fahrzeugdarstellung

`src/cars/fleet.js` lädt für die gewählte ID die Dateien `public/vehicles/<id>-low.glb` und `public/vehicles/<id>.glb` vor dem ersten Bild. Die Spielansicht bindet jeweils eine Wurzel ein. Der Profilwechsel entfernt den bisherigen Ghost und erzeugt ihn bei Bedarf aus der aktiven Geometrie neu. Die vorherige Fahrphysik berechnet weiterhin Raddrehung, Lenkwinkel und Einfederung. Die lokalen Radachsen verwenden YXZ. Der Bremssattel kompensiert im Radknoten nur die X-Drehung, damit sein Lenkwinkel und die Einfederung erhalten bleiben.

Die Modellprüfung in `src/cars/models.js` gilt auch für lokale Modelle. `assetUrl()` löst die integrierten Fahrzeuge im regulären Build relativ zum Spiel und im Einzeldatei-Build als eingebettete Daten auf. Der Artifact-Export legt die GLBs als Base64 in JSON ab und trägt die Pfade in `PACKED_ASSETS` ein. Die ursprünglichen prozeduralen Fahrzeuge dienen als Rückfall.

## Berglandschaft und Übungsplatz

`src/world/alpineScenery.js` fasst die modellierten Chalets je belegter Geländekachel in einer Geometrie zusammen. Das W-Profil der Leitplanken und die Böschungsdetails werden auf der Etappe instanziert. Die zusätzliche Oberflächenstruktur der Kacheln verwendet eigene UV-Koordinaten in lokalen Metern. Die Höhen der Randobjekte stammen aus dem vorbereiteten Höhenraster und den Strassenpunkten. Die Fahrebene bleibt unverändert.

`src/world/ground.js` erzeugt deterministische Normal- und Rauheitskarten für nassen und trockenen Asphalt. Die Etappe behält auf den anderen Belägen neutrale Texturen in denselben Materialkanälen. `src/world/practiceScenery.js` ordnet die Markierungen, die zwei Kreisflächen und die Werkstatt um die bestehende Testgerade an. Die Werkstatt und die Bepflanzung sind Kulissen ohne zusätzliche Kollisionskörper.

## Übungsplatz

`practiceScenery.js` bündelt Markierungen, Baukörper, Kegel und Felsen nach Form. Pro Instanz sind Transformation und Farbe gespeichert. Schilder und Werkstatt teilen sich eine Textur. Der Schatten der Startbrücke und die alten Gummispuren liegen auf einer gemeinsamen Fläche. Die 3D-Kulissen ändern keine Kollisionsgrenzen.

## Stadtzellen

`cityWorld.js` erzeugt beim Laden einen gemeinsamen Fassadenatlas mit vier Stilen. Eine indizierte Geometrie pro Zelle enthält Dächer und Wände. Gebäude werden nach der Umlaufrichtung ihrer Grundfläche ausgerichtet. Für Strassen teilen sich benachbarte Dreiecke die Eckpunkte des Abschnitts. Randsteine liegen in der schon vorhandenen Gruppe für Markierungen. Sobald alle sichtbaren Zellen geladen sind, erfolgt die nächste Prüfung nach zwei Metern Bewegung oder beim Wechsel der Vegetationsdichte.

## Bergstrecke

`chaletAtlas.js` erzeugt beim Laden eine 512 × 512 Pixel grosse Textur. Pro Chalet teilen sich Fenster, Läden und Wandverkleidung diese Bildfläche. Die Geländeaufbereitung verwendet pro Farbkanal eine Tabelle mit 256 Einträgen für die Sommerfarben. Baumschatten werden einmal in die bestehende Geländeansicht eingetragen. Die Baumkronen bestehen weiterhin aus zwei gekreuzten, geknickten Flächen mit je vier Dreiecken. Die Weidezäune nutzen denselben Zeichenaufruf wie Strassenpfosten. Ihre Standorte betreffen nur die Grafik.

Die Geländekacheln werden nur bei einem Wechsel des 192-m-Rasterfelds oder der Sichtweite neu vorausgewählt. Die sichtbare Teilmenge wird bei den regulären Streckenaktualisierungen gegen die Entfernung geprüft. Beim Rücksetzen werden auch Kacheln des alten Bereichs entfernt. Die Ortsmatrizen fester Objekte sind vorberechnet, da die Gruppen selbst unbewegt im Weltursprung liegen. Low blendet Gruppen aus Gras, Steinen und Schneeverwehungen aus, deren 240-m-Abschnitt mehr als 100 m voraus beginnt. Tore, Wegweiser, Pfosten und Leitplanken behalten die volle Sichtweite.

## Garage und Datenblatt

`src/cars/specs.js` führt die acht bisherigen Konfigurationen mit `expansion.js` zusammen. Die 14 zusätzlichen Einträge erzeugen die vorhandene Schnittstelle für Antrieb und Fahrwerk. Die Getriebeübersetzungen und Drehmomentstützpunkte sind Näherungen. Hybride verwenden eine gemeinsame Systemkurve ohne Ladestand oder Rekuperation. Die Motorprofile in `extraVoices.js` gehen mit `recorded: 0` an die bestehende Synthese.

`vehicleOptions()` gruppiert die 22 IDs. Die Auswahl im Setup aktualisiert `statsMarkup()` und das eingebettete JPEG. Erst «Fahrt starten» wechselt das Fahrzeug. Für die Vorschau wird kein weiteres GLB geladen oder gerendert. Die Kurve entsteht aus denselben Drehmomentstützpunkten wie der Antrieb. Die Zeit in `sprints.json` wird mit `node scripts/measure-sprints.mjs` vorab gemessen. Bei geänderter Fahrphysik oder Konfiguration neu ausführen. Der Test setzt jede Simulation auf eine trockene, ebene Sommerfläche, lässt das Fahrwerk 60 Ticks ruhen und zählt ab Vollgas bis zum ersten Tick mit mindestens 100 km/h. Die Anzeige rundet auf Hundertstel. Andere Fahrhilfen oder Beläge können andere Ergebnisse liefern.

Die Blender-Quelle liest die Abmessungen aus dem JS-Modul über Node. Sie erzeugt High und Low mit identischen Achsen. Bei einem Ladefehler erzeugt `reserve.js` einfache Ersatzmodelle. Die vorhandenen Exportskripte durchlaufen bereits den gesamten Ordner `public/vehicles`.

## Darstellung von Lack, Glas und Rädern

`tools/blender/bake.py` berechnet beim Export an jedem berücksichtigten Karosseriepunkt die Abschattung in einem Radius von 30,5 cm über 32 Strahlen. Die vorberechneten Werte stehen in den GLBs als RGBA8-Vertexfarben. Räder werfen dabei Schatten in die Radhäuser. Sie selbst erhalten keine feststehenden Schatten, weil sie sich drehen.

`src/world/reflections.js` berechnet beim Laden ein lineares HDR-Panorama für Stadt oder Berge und die gewählte Jahreszeit. Die Blickrichtung bestimmt, welcher Ausschnitt auf den Fahrzeugflächen erscheint. Die Automatik sowie Low und Medium verwenden über Three.js Shading Language eine vereinfachte winkelabhängige Abtastung auf den reflektierenden Materialien. High und Ultra verwenden die vorgefilterte Szenenumgebung. Das Panorama ist eine Annäherung. Es zeigt keine laufend neu aufgenommenen Gebäude.

`src/cars/finish.js` ergänzt nur mitgelieferte Fahrzeuge. Zwei geteilte Texturen für Gummiseitenwände und Bremsscheiben verwenden radzentrierte UV-Koordinaten. Das Bremssignal der bereits berechneten Pedalstellung verändert ausschliesslich die Leuchtstärke vorhandener Leuchten. Eigene GLBs behalten ihre Materialien.

## Stadtlicht und Texturen

Das Strassenmaterial wechselt nur beim Anlegen einer Zelle oder auf eine andere Qualitätsstufe. Auf High und Ultra folgt die Sonne der Fahrzeugposition. Ihre Schattenkamera deckt 50 × 50 m ab. Gebäude, Baumkronen und Strassenobjekte werfen Schatten auf den Asphalt. Die Grundkarte unter den Gehwegen und die Fassaden behalten ihre vorberechnete Schattierung. Normalen und Rauheit des Asphalts kommen aus der bestehenden prozeduralen Belagsfunktion.

Die fünf Fassadenstile teilen sich einen beim Laden gezeichneten Atlas mit 1024 × 2048 Pixeln. Fassaden zur Strasse erhalten gelegentlich ein eigenes Erdgeschoss. Die Laubbäume behalten zwei gekreuzte Flächen pro Baum. An freien, geraden Strassenrändern nutzt das bisherige Randsteinviereck eine grössere Breite und eine wiederholte Plattentextur.

### Radgeometrie und Speicherbedarf
Nach dem Export und der Verdeckungsschattierung fasst `python3 tools/blender/pack.py public/vehicles/*.glb` identische Datenblöcke und Zugriffsbeschreibungen innerhalb jeder statischen Datei verlustfrei zusammen. Das Werkzeug ist für die eigenen, texturfreien Blender-Exporte vorgesehen.
Beim Laden vereint `batchWheels` nach `finishFleet` alle mitdrehenden Teile je Rad in einem indizierten Mesh. Beide Detailstufen nutzen denselben Atlas für Scheiben und Reifen. Rauheit, Metallanteil und Felgenreflexion liegen in einem normalisierten Vier-Byte-Attribut. Die Bremssättel bleiben eigenständig. Eigene GLBs und Ersatzmodelle umgehen diesen Schritt.

### Fahrzeugschatten und Umgebungsdetails
`fleetShadow` erzeugt bei den mitgelieferten Modellen einmalig ein positionsbasiertes, indiziertes Schattenmodell aus der kleinen Detailstufe. Die Hauptkamera sieht Ebene 0. Die Lichtkameras in Stadt und Bergen sehen zusätzlich Ebene 1. Nur auf High und Ultra folgt das Schattenmodell der Position und Drehung des detaillierten Wagens. Seine Räder bleiben in Neutralstellung. Die Kontaktfläche unter dem Auto verwendet auf allen Stufen eine aus Spur, Radstand, Länge und Breite erzeugte Textur.

Die Haltestellen nutzen im Stadtgebiet dieselbe Geometriegruppe wie Markierungen und Trottoirs. Der Texturatlas enthält je eine Tafel pro stationärem Namen. Im Gebirge liegen Türen und Dachflächen mit den Wänden im selben Atlas. Die atmosphärische Aufhellung des Gebirgspanoramas und die Wolken im Stadthimmel entstehen einmal beim Aufbau der Szene.
