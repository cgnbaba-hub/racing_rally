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

In Schlieren ersetzt `src/city.js` die lineare Etappe. Ein Raster von 48 m grenzt die Suche nach der nächsten Strassenkante pro Rad ein. Die Kontaktfläche ist eben. Rapier begrenzt die Fahrt mit Gebäudewänden und Randkollisionen. `src/world/cityWorld.js` kombiniert Fassaden und Strassensegmente in gemeinsamen Geometrien. `src/cityMap.js` verschiebt einen Ausschnitt der einmal gezeichneten Strassenkarte. Dieser Start ist ausschliesslich für freies Fahren vorgesehen.

### Darstellung am Kesslerplatz

- `cityWorld.js` lädt nur beim Stadtstart `kesslerplatz.json` und `kesslerplatz.jpg` aus dem jeweiligen Build. Der Bildausschnitt von 652 m hat seine Nordwestecke bei (−1030, −382) in lokalen X/Z-Koordinaten. Dieselbe Projektion liefert die Dachtextur und den Luftbildanteil der Bodenkarte.
- `cityBuildings.js` ordnet Dachflächen per OSM-ID zu. Von 200 Zuordnungen verwendet die Szene 199. Beim Einkaufsgebäude 114025674 setzt sie eine geschätzte Höhe und ein Flachdach ein. Gebäudeteile teilen sich nach Material gebündelte Geometrien. Unter 125 m kommen Fensterrahmen, Balkone und Sockel hinzu. Die Detailgruppe wird ausserhalb des Sichtbereichs ausgeblendet.
- `citySquare.js` erzeugt Plattenbelag, Bänke, Pflanztröge und die Texturen der Ladenpassage. `cityStreet.js` erzeugt Markierungen, Randsteine, Lichtsignale und Leuchten, `cityTransit.js` Gleisbett, Fahrleitungen und Perrons. Der Detailradius der Trottoirs beträgt rund 255 m, der der Tramstrecke rund 220 m.
- `cityTrees.js` wechselt nach Entfernung und Qualitätsprofil zwischen verzweigten Bäumen und gekreuzten Ansichten. Nach rund zehn Metern Fahrt werden vorhandene Instanzpuffer neu befüllt. Alle Module lesen die Daten der Stadt. Die Kontaktsuche und die Rapier-Welt bleiben davon unabhängig.

`src/vehicle.js` bestimmt Lenkanschlag, Gegenlenkhilfe, Drehmomentverteilung und Traktionsgrenze. Pro Tick werden Antriebsstrang und Radrotation in acht Teilschritten berechnet. `src/tyre.js` begrenzt Längs- und Seitenkraft gemeinsam im Reibungskreis. `src/surfaces.js` enthält Reibwert, Rollwiderstand, Geräusch und Partikel. `src/seasons.js` legt Streckenprofil und Reifenfaktoren fest. Ein Belag im Setup überschreibt das Profil an allen Rädern. Die gemittelten Reifenkräfte und Radlasten greifen am Kontaktpunkt an. Rapier integriert den starren Körper einmal pro Tick, einschliesslich Luftkräften und ESP-Giermoment.

## Daten und Ausgabe

- Die [Geodatenwerkzeuge](tools/README.md) erzeugen die Dateien in `public/stage/`. `src/assets.js` löst lokale Pfade oder eingebettete Daten auf. Zur Fahrt sind keine Geodienste nötig.
- `src/world/world.js`, `ground.js` und `stageWorld.js` bauen Himmel, Gelände, Fahrbahn, Randobjekte, Vegetation und Gebäude. Der Renderer verwendet WebGPU mit WebGL2 als Rückfalloption. `src/quality.js` regelt die interne Auflösung. Nach der Initialisierung entstehen höchstens zwei neue feine Geländekacheln pro Aktualisierung.
- `src/audio/audio.js` lädt passende WAV-Schleifen oder erzeugt den Motor aus `voices.js` und `engine.js`. Der Synthesizer läuft bevorzugt per AudioWorklet, sonst per ScriptProcessor im Hauptthread. Abrollgeräusch, Wind und Aufprall werden separat gemischt.
- `localStorage` enthält unter anderem Belegung, Kalibrierung, Hilfen, Jahreszeit, Lautstärke und Grafik. `RunStore` vergleicht und speichert Bestzeit, Sektoren und Ghost zusammen in IndexedDB unter `rally.runs/runs`. Alle zwölf Ticks und beim Zieleinlauf wird eine Pose aus drei Positions- und vier Quaternionwerten gespeichert. Die Wiedergabe interpoliert diese Posen ohne zweite Physikwelt.
- Der Schlüssel `v2` trennt Jahreszeit, Fahrzeug, Start, Streckenlänge, Belag, ABS, ESP, TC und Schwierigkeit. Eine Änderung dieser gewerteten Einstellungen im Lauf oder eine automatische Bergung macht ihn ungültig. Die separate Lenkhilfe ist zurzeit kein Teil des Schlüssels.

## Diagnose

Mit `?debug=1` stellt das Spiel in der Browserkonsole `window.rally` mit `vehicle`, `input`, `view`, `run`, `audio`, `season` und `stalls` bereit. `src/stalls.js` erfasst Bildabstände von 0,25 bis 30 Sekunden. Hat die Arbeit des letzten Spielbilds mehr als die Hälfte des Abstands beansprucht, lautet die Zuordnung „Spiel“, sonst „Browser/Grafik“. Diese Heuristik kann GPU-Wartezeit, Betriebssystem und Speicherbereinigung nicht sicher unterscheiden.

### Stadtlicht

Auf High und Ultra folgt das Schattenvolumen der Sonne dem Fahrzeug in einem 98 m breiten Ausschnitt. Die Schattenkarte hat 1024 bzw. 2048 Pixel pro Seite. Richtungslicht, Himmelslicht, jahreszeitlicher Nebel und ein prozeduraler Horizont sind in allen Profilen aktiv. Für High und Ultra erzeugt das Stadtmodul beim Laden eine 256 × 128 Pixel grosse HDR-Umgebung aus einer synthetischen Häuserzeile, Himmel, Boden und Sonne. Die Spiegelung ist ortsfest. Sie enthält keine Live-Aufnahme der umgebenden Häuser oder Fahrzeuge. Low und Medium nutzen vorgezeichnete Schatten und Kontaktschatten ohne zusätzliche Schattenkarte.

### Sichtweite in der Stadt

`cityLod.js` ordnet beim Laden Strassen, entfernte Fassaden, Dachabschlüsse und architektonische Details räumlichen Zellen zu. Beim Wechsel einer 16-m-Zelle oder Grafikstufe aktualisiert das Modul den sichtbaren Teil des vorhandenen Indexpuffers. Für kleine Fassadenteile gelten Reichweiten von 32, 65 oder 170 m zuzüglich Übergangsreserve. Grosse Instanzgruppen für Markierungen, Schienen und Laternen werden nach 20 m Fahrt oder einem Profilwechsel neu gepackt. Matrizen und Farben bleiben paarweise zusammen. Die Abstandstests benötigen weder neue Materialien noch zusätzliche Zeichenaufrufe pro Zelle.
