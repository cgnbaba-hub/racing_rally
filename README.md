# Racing Rally · Melchsee-Frutt

Fahre von Kerns über Stöckalp und Melchsee-Frutt bis zum Tannensee. Der Start ohne Parameter ist in Stöckalp mit dem Toyota GR Yaris Rally2. Beim ersten Aufruf ist Winter eingestellt. Für den Porsche oder Pagani empfiehlt sich zum Einstieg **Esc → Jahreszeit → Sommer → Fahrt starten**. Bei fest gewähltem Belag vorher auf **Streckenprofil** zurückstellen.

[Beide GR Yaris und Huayra als Film und im Spiel](docs/precision/README.md) · [Porsche, Chiron und Stadtlicht im Bildvergleich](docs/optik/README.md) · [Sechs Streckenansichten im Vorher-Nachher-Vergleich und Messwerte](docs/strecken/README.md)

## Freies Fahren von Schlieren bis Zürich

Wähle **Esc → Startort** und dann Kesslerplatz, Bahnhof Altstetten, Escher-Wyss-Platz, Hauptbahnhof oder Bürkliplatz. Die Karte ist durchgehend: 8,9 × 4,9 km mit 443 km Strassen und 25 590 Gebäuden. Du kannst überall frei abbiegen. **R** setzt das Auto auf eine nahe Strasse zurück. Im Winter ist die Strasse nass, abseits liegt Schnee.

Die Karte basiert auf OpenStreetMap. Sie ist eben: Brücken und Unterführungen kreuzen auf gleicher Höhe, Tunnel über 60 m fehlen. Höhen, Fassaden und Strassenbreiten sind vereinfacht, Verkehrsregeln gibt es nicht. Wer in den See oder die Limmat fährt, steht kurz darauf wieder auf der Strasse.

## Navigation

**M** oder **Navigation** öffnet die Karte. Strasse oder Ort suchen oder einfach auf die Karte tippen, dann **Hierhin fahren**. Oben steht das nächste Abbiegen, auf beiden Karten ist der Weg blau. Bei «Erkunden» fährt das Auto die Route selbst, du gibst nur Gas. Wer falsch abbiegt, bekommt einen neuen Weg. Einbahnstrassen werden beachtet, solange das Ziel so erreichbar ist.

## Anzeige

**H** wechselt zwischen **Minimal** (Strasse, Linie, Tempo; Standard auf dem Handy), **Rennen** (dazu Drehzahl, Karte, Etappe; Standard am Laptop) und **Alles** (dazu Tipps, Sterne, Fahrhilfen, Tasten). Auf dem Handy stecken alle Knöpfe hinter dem Menüknopf oben rechts.

## Hörproben

Der [Klangvergleich](SOUND.md) behandelt die ersten acht Motoren. Die 14 zusätzlichen Autos nutzen synthetische Platzhalter. Im Spiel ändert **C** neben der Kamera auch die Klangperspektive.

## Start

Ein fertiges Spielpaket ganz entpacken und `Racing-Rally.html` im aktuellen Chrome oder Edge öffnen. Einmal ins Spiel klicken und den Ton einschalten. Für die Grafik braucht es WebGPU oder WebGL2. Für den optionalen [Mac-Start](packaging/Start.txt) mit lokalem Server gehören `Mac-Start.command` und die HTML-Datei in denselben Ordner. Das Skript benötigt Perl mit IO::Socket::INET und Port 8765. Der lokale Server und der direkte Dateistart verwenden getrennte Browserspeicher.

Für die Entwicklung empfehlen wir Node.js 24 mit npm. Die aktive Spielversion verwendet JavaScript, Vite, Three.js und Rapier.

```sh
npm ci
npm run dev
```

Öffne die von Vite angezeigte Adresse. Für Tests und die Weitergabe des Spiels gibt es folgende Befehle.

| Befehl | Ergebnis |
| --- | --- |
| `npm test` | Automatische Tests ohne Grafik |
| `npm run build` | Browser-Build in `dist/` |
| `npm run offline` | Neuer Build samt `dist/offline/Racing-Rally.html`, Mac-Starter und Hinweisen |
| `node tools/drive.mjs 0 yaris winter` | Prüffahrt der ganzen Etappe mit Zeitnahme und Ghost |
| `node scripts/render-sounds.mjs --check` | Motorpegel und Frequenzanteile aller 22 Fahrzeuge |

Der nächste Build leert `dist/`. Sichere eigene Exporte vorher. Die [Geodaten-Pipeline](tools/README.md) wird nur für neue Streckendaten gebraucht.

## Steuerung

**V** (am Controller R, auf dem Handy das Lenkrad oben) wechselt zwischen vier Steuerungen. Einstellungen dazu stehen im Setup.

| Steuerung | Laptop | Handy |
| --- | --- | --- |
| **Erkunden** (Standard) | Das Auto folgt der Strasse. ← → verschieben die Linie, in der Stadt biegt es damit ab. Die Lenkhilfe ist von 0 bis 100 % einstellbar. | Links oder rechts halten oder mit dem Daumen ziehen. Länger halten biegt ab. Gas geht von selbst, **Bremse** ist rechts unten |
| **Zielpunkt** | Das Auto fährt zum Leuchtpunkt unter Maus oder Trackpad | Leuchtpunkt mit dem linken Daumen ziehen |
| **Beifahrer** (nur Bergstrecke) | Am Tor in Kurvenrichtung drücken. Gutes Timing bringt Tempo, Halten einen Drift. | Am Tor in Kurvenrichtung wischen |
| **Selbst fahren** | Selbst lenken, kurz tippen lenkt wenig. Auf geraden Strassen hält das Auto die Richtung, auch bei kleinen Bewegungen (abschaltbar, gilt auch für «Zielpunkt») | Linken Daumen irgendwo links auflegen und ziehen |

Die **Ideallinie** hilft bei «Zielpunkt» und «Selbst fahren»: aussen anfahren, innen am blauen Kegel vorbei, nach aussen tragen lassen. Grün heisst Gas, Rot heisst bremsen, bis sie grün wird. Rot wird sie erst, wenn es ohne Bremsen wirklich nicht mehr reicht. **Tempo der Ideallinie** im Setup: Ruhig, Schnell (Standard) oder Am Limit. Mit der Anzeige «Alles» steht auf der Strasse, wo du bremsen und einlenken musst, und nach jeder Kurve gibt es bis zu drei Sterne und einen Tipp. Im Setup lässt sich stattdessen nur die eigene Spur oder nichts anzeigen. Bestzeiten werden je Steuerung getrennt gespeichert.

| Aktion | Tastatur | Switch Pro mit Standardbelegung |
| --- | --- | --- |
| Gas / Bremse | ↑ / ↓ oder W / S | ZR / ZL |
| Lenken | ← / → oder A / D | Stick horizontal oder Steuerkreuz |
| Handbremse | Leertaste | B |
| Vorwärts / rückwärts unter 1 m/s | X | L |
| Fahrzeugdaten öffnen | I | Im Fahrzeug-Setup |
| Kamera wechseln | C | A |
| Steuerung wechseln | V | R |
| Karte und Navigation | M | − |
| Anzeige wechseln | H | Steuerkreuz hoch |
| Zurücksetzen | R | Y |
| Telemetrie | T | X |
| Setup und Pause | Esc | + |

**Fahrverhalten** im Setup: «Stabil» (Standard auf dem Handy) hält das Heck in der Spur, nur die Handbremse löst einen Drift aus. «Sportlich» (Standard am Laptop) erlaubt Drifts mit dem Gas. «Erkunden» fährt immer stabil, Drift-Modus und Fahrschule immer sportlich.

**Handy und Tablet:** Es gibt keinen sichtbaren Regler. Wo der Daumen landet, ist geradeaus. Beim ersten Start zeigt ein Hinweis den Bereich. **R** wechselt im Stand die Fahrtrichtung, **↺** setzt das Auto zurück. Querformat ist am bequemsten.

Die Pfeiltasten bleiben immer verfügbar. Die Gamepad-Belegung hängt vom Browser ab. Beim **Nintendo Switch Pro Controller** zuerst in macOS per Bluetooth koppeln, dann im aktiven Spielfenster ZR drücken. Unter **Controller prüfen** den grünen Punkt und die Rohwerte beobachten. Bei falscher Lenkung **Lenkung einlernen** wählen, den Stick loslassen und nacheinander ganz links und rechts halten. Die Kalibrierung gilt für das gespeicherte Eingabeprofil. Nach Gerätewechsel bei Bedarf erneut einlernen. Falls keine Achse reagiert, bietet **Switch Pro direkt verbinden** in unterstützten Browsern die Geräteauswahl über WebHID. Separate Pedalachsen beim Switch Pro leer lassen.

**T** zeigt pro Rad Belag, Schlupf, Schräglaufwinkel, Kräfte und Radlast. Bei Hängern sind Backend, Grafikstufe, FPS, Auflösung, Kilometer und die Dauer des letzten Hängers hilfreich. Die Zuordnung zu Spiel oder Browser/Grafik ist eine Schätzung. Für Vergleichsfahrten zuerst Automatisch und dann Low wählen.

## Fahrschule

Der Knopf **Fahrschule** (auf dem Handy im Menü) startet fünf Lektionen an der Kreuzung Bernstrasse und Engstringerstrasse in Schlieren: bremsen, Ideallinie, Drift auslösen, Drift halten, Drift nach links. **Vormachen** zeigt den Fahrlehrer im eigenen Auto mit genau den Tasten, die du auch drückst. Beim **Selber fahren** leuchten die nötigen Tasten gelb. Die Zeitlupe verlangsamt den Drift.

## Karten

Die kleine Karte zeigt die Umgebung als Luftbild. Ein Klick darauf oder **M** öffnet die grosse Karte mit Strassennamen, Koordinaten und einem Link zur gleichen Stelle in Google Maps. Ziehen verschiebt, Mausrad oder zwei Finger zoomen. Die Bilder liegen in `public/map` und entstehen mit `python3 tools/satellite.py zuerich` und `frutt`.

## Strecke und Modi

Im Setup lädt **Fahrt starten** Fahrzeug, Jahreszeit, Start und Modus neu. **Weiterfahren** setzt die bisherige Fahrt fort. Die folgenden Parameter lassen sich an die Spieladresse anhängen, etwa `?start=stockalp&season=summer&car=gt3rs&mode=drift`.

| Parameter | Werte |
| --- | --- |
| `start` | `schlieren`, `altstetten`, `hardbruecke`, `hauptbahnhof` oder `buerkliplatz` für die Stadt, `kerns` ab km 0, `stockalp` ab km 12,960, `kehren` ab km 16,995, `frutt` ab km 20,697 oder `test` für den Übungsplatz |
| `season` | `winter` oder `summer`. Die Wahl im Setup wird lokal gespeichert. |
| `car` | `yaris` Rally2, `yaris1` Rally1, `s1e2` Audi Sport quattro, `deltas4` Lancia Delta S4, `impreza` Subaru WRC ’97, `stratos` Lancia Stratos HF, `gt3rs` Porsche 911 oder `huayra` Pagani, weitere IDs siehe [Fuhrpark](#fuhrpark) |
| `surface` | Optional fester Belag mit `dry`, `wet`, `gravel`, `slush`, `snow` oder `ice` |
| `mode` | `free` freies Fahren, `time` Zeitfahren, `drift` Punkte sammeln |

- **Zeitfahren** startet beim Gasgeben. Mit `?start=test&mode=time` den 400-m-Sprint fahren, dann mit R neu starten und langsamer fahren, um den Ghost zu sehen. Auf der Etappe setzt R im Zeitfahren zum gewählten Start zurück. Die Uhr zählt Simulationszeit.
- **Drift** zählt ab 18 km/h und 10–70° Driftwinkel bei ausreichender Vorwärtsbewegung. Die Kombo erhöht sich alle zwei Sekunden bis ×5. Eine Kollision oder mehr als 0,75 Sekunden Unterbrechung beendet sie.
- **Freies Fahren** hat keine Uhr. R setzt auf der Strecke zur Fahrbahnmitte zurück. Die Kameras sind Verfolger, Motorhaube und Cockpit.

Die Etappe ist 24,054 km lang. Die einspurige Fruttstrasse ist im Spiel auf rund 4,5 m ausgelegt. Breite, Beläge und der für die Rallye verbreiterte Weg ab Melchsee-Frutt sind Annahmen. Die Szene sagt nichts über reale Freigaben oder Strassenzustände aus.

## Fuhrpark

Drücke **I** oder öffne **Setup → Fahrzeugdaten**. Wähle ein anderes Auto, um das Bild, Leistung, Drehmoment, Gewicht, PS pro Tonne, Radstand, Antrieb, Gänge, Drehzahlgrenze und die simulierte Sprintzeit zu sehen. Erst **Fahrt starten** übernimmt die Auswahl. **Esc** setzt die bisherige Fahrt fort. Das Zeichen ≈ steht für Schätzwerte. Die Zeiten gelten für einen stehenden Start bei Vollgas auf trockenem Asphalt im Sommer mit Standardhilfen.

[42 Sekunden Rundumsicht](docs/garage/Racing-Rally.mp4) · [14 Modelle als Bild](docs/garage/Fuhrpark.jpg)

| Neue Fahrzeuge | IDs für `?car=` in gleicher Reihenfolge |
| --- | --- |
| Bugatti Chiron, Koenigsegg Jesko Attack, Ferrari LaFerrari, McLaren P1, Porsche 918 Spyder | `chiron`, `jesko`, `laferrari`, `p1`, `spyder918` |
| Ferrari 488 Pista, McLaren 720S, Lamborghini Huracán STO, Mercedes-AMG GT Black Series, Nissan GT-R Nismo | `pista`, `720s`, `sto`, `amgblack`, `gtr` |
| Ford Puma Rally1, Hyundai i20 N Rally1, Peugeot 205 T16 Evo 2, Mitsubishi Lancer Evolution VI | `puma`, `i20`, `t16`, `evo6` |

## Blender-Fahrzeuge

Die 14 neuen Szenen kannst du mit Blender 4.3.2 und Node im Projektverzeichnis neu erzeugen. Der Befehl `blender -b --factory-startup --python-exit-code 1 -P tools/blender/generate.py --` schreibt die bearbeitbaren Szenen und beide GLBs je Auto nach `dist/blender/`. Für einzelne Autos IDs nach dem letzten `--` angeben. Änderungen vor dem nächsten Vite-Build aus `dist` sichern. Nur die fertigen GLBs in `public/vehicles/` übernehmen. Nach Änderungen an der Abstimmung `node scripts/measure-sprints.mjs` ausführen.

[28-Sekunden-Film](docs/alpen/Autos.mp4) · [Vergleichsbilder der Autos und Strecken mit Messprotokoll](docs/alpen/README.md)

Alle 22 Autos sind in zwei Stufen enthalten. **Low**, **Medium** und die Automatik verwenden das kompakte Modell. **High** und **Ultra** zeigen die detaillierte Version mit profilierten Reifen, Bremsscheiben, Innenraum und Karosseriedetails. Der Wechsel erfolgt über **Esc → Grafik**. Für das Spiel wird kein Blender benötigt. Die [acht bearbeitbaren Szenen](docs/alpen/Blender.zip) sind die Grundlage der ersten acht High-Modelle. Die Abmessungen folgen den Fahrzeugdaten, die Karosserien sind nach Bildreferenzen angenähert.

## Eigene Modelle und Aufnahmen

Ersetze `<id>` durch den Wert aus der Fahrzeugtabelle. Dateien vor dem Build ablegen und den Entwicklungsserver neu starten. Nur eigene oder lizenzierte Medien verwenden. Die lokalen Medienordner sind von Git ausgeschlossen.

- **Modell** unter `assets/vehicles/<id>/model.glb`. Einheiten in Metern, +Y oben, −Z vorwärts, +X rechts. Ursprung auf dem Boden mittig zwischen den Achsen. Genau fünf direkte Szenenkinder mit Geometrie anlegen, `Body`, `Wheel_FL`, `Wheel_FR`, `Wheel_RL`, `Wheel_RR`. Radknoten mit neutraler Rotation und Skalierung 1, Pivot im Nabenzentrum. Räder drehen um X und lenken um Y. Die Prüfung erlaubt 9 cm Abstand von der Sollposition aus halber Spurweite, Radradius und halbem Radstand. Maximal 150.000 Dreiecke insgesamt, eingebettete Texturen bis 2048 × 2048 Pixel. Ein eigenes GLB hat Vorrang vor beiden mitgelieferten Varianten. Wenn das gewählte Modell nicht geladen werden kann, bleibt ein prozeduraler Platzhalter.
- **Motorklang** unter `assets/audio/<id>/load_1000.wav` bis `load_8000.wav` für Last und `coast_1000.wav` bis `coast_8000.wav` für Schub. Drehzahlstufen in 1000er-Schritten, nahtlos bei konstanter Drehzahl. Mindestens eine verwendbare Datei pro Lastzustand ist erforderlich. Ohne eigene Aufnahmen spielt die mitgelieferte Klangbank. `node scripts/render-sounds.mjs` erzeugt Hörproben der Synthese unter `dist/sounds/`.

Bei eigenen WAVs und GLBs den Offline-Export ohne Netzwerk testen. Vite kann grössere Dateien separat ausgeben. Der Einzeldatei-Export bettet die serienmässigen Fahrzeuge, das Streckenpaket und die Testtexturen ein, er sammelt separate Medien aus `dist/assets/` nicht nachträglich ein.

## Projektunterlagen

[Stand](STATUS.md) · [Architektur](ARCHITECTURE.md) · [Entscheidungen](DECISIONS.md) · [Arbeitspakete und GitHub-Ablauf](ARBEITSPAKETE.md) · [Roadmap](ROADMAP.md) · [Quellen und Rechte](ATTRIBUTION.md)

## Modelle mit vorberechneten Schatten exportieren

Der Porsche 911 GT3 RS (992) und der Bugatti Chiron besitzen überarbeitete Blender-Quellen. Für beide Modelle im Projektordner mit Blender 4.3.2 und Node ausführen.

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/blender/gt3rs/generate.py
blender -b --factory-startup --python-exit-code 1 -P tools/blender/generate.py -- chiron
blender -b --factory-startup --python-exit-code 1 -P tools/blender/toyota/generate.py -- yaris yaris1
blender -b --factory-startup --python-exit-code 1 -P tools/blender/pagani/generate.py
blender -b --factory-startup --python-exit-code 1 -P tools/blender/bake.py -- dist/blender/gt3rs*.glb dist/blender/chiron*.glb dist/blender/yaris*.glb dist/blender/huayra*.glb
python3 tools/blender/pack.py dist/blender/gt3rs*.glb dist/blender/chiron*.glb dist/blender/yaris*.glb dist/blender/huayra*.glb
```

Das Skript `bake.py` schreibt die Eigenverschattung in die neu erzeugten GLBs. Danach bündelt `pack.py` identische Datenblöcke. Erst danach die Modelle aus `dist/blender/` nach `public/vehicles/` übernehmen. Für die anderen Fahrzeuge des Erweiterungspakets gilt dieselbe Folge mit deren Dateinamen. Eine erneute Berechnung benötigt immer den frischen Export. Das Spiel selbst benötigt kein Blender.
