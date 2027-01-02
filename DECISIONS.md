# Technische Entscheidungen

| Entscheidung | Begründung | Erwogene Alternative und Folge |
| --- | --- | --- |
| Die aktuelle JavaScript-Version weiterführen | Der GitHub-Stand wurde aus der Offline-Datei rekonstruiert und um neue Physik, acht Fahrzeuge, Jahreszeiten, WebHID und Ton erweitert. | Ein vollständiger Austausch durch die ältere TypeScript-Version würde diese Änderungen verlieren. Lesbare Originalmodule nur einzeln und nach Vergleich übernehmen. |
| Rapier 3D mit eigenen Radkräften | Rapier übernimmt die Starrkörperdynamik und Kollisionen. Das eigene Modell liefert kontrollierbare Schlupfkurven und Messwerte für jedes Rad. | Ein fertiger Fahrzeugcontroller würde die Abstimmung einschränken. Ein eigener Kollisionslöser erhöht den Prüfaufwand. |
| 120 Hz mit Interpolation | Feste Schritte machen Fahrversuche vergleichbar. Die Grenze von 100 ms pro Bild begrenzt die Arbeit nach Hängern. | Variable Zeitschritte verändern die Kupplungs- und Schlupfregelung. Der Preis der Begrenzung ist eine Abweichung der Spielzeit bei Überlast. |
| Strassenband unabhängig vom Geländedetail | Die vier Reifen brauchen stabile Höhen und Beläge. Das Streckenprofil bleibt bei jedem Grafikwechsel gleich. | Kontakte auf dem sichtbaren Gelände könnten sich beim Kachelwechsel sprunghaft verändern. |
| Geschätzte Strassenbreite | Für die einspurige Fruttstrasse wurden rund 4,5 m mit Randbereich gewählt. Für zwei Spuren oder die Strassenklasse secondary dienen 6,2 m als Schätzwert. Die OSM-Wege dieses Exports hatten keine Meterbreite. | Eine aus Luftbildern vermessene Breite bleibt offen. Der Start an der Talstation liegt am OSM-Knoten 3428582425 für eine gerade Anfahrt. |
| Lokaler Datenexport und Einzeldatei | Alle zum Spielen nötigen Kartendaten liegen vorab im Paket. Der Einzeldatei-Export umgeht die Anmeldung an einem Vorschauportal. | Live-Abfragen wären netzabhängig. Eine lokale HTML-Datei hat je nach Browser eingeschränkte Speicher- und Gerätefunktionen. |
| Automatik auf Low und Medium begrenzen | Der Sprung auf High aktiviert Schatten und Reflexionen und kann mitten in der Fahrt Shader-Kompilierung auslösen. Das Pixelbudget begrenzt auch auf Retina-Displays die Renderlast. | High und Ultra bleiben manuell wählbar. Eine automatische Hochstufung wäre erst nach gemessener, störungsfreier Vorbereitung sinnvoll. |
| Ghost als Posen in IndexedDB | Ein Zeitlauf und seine Aufzeichnung werden zusammen aktualisiert. Der Geist benötigt keine Kollision und keine eigene Simulation. | Eine reine Eingabeaufzeichnung wäre kleiner, müsste aber dieselbe Physik exakt reproduzieren. |
| Synthese mit optionalen Aufnahmen | Synthetische Stimmen machen alle Fahrzeuge auch ohne Medienpaket hörbar. Ein AudioWorklet entkoppelt den Motor vom Bildaufbau. | Echte Schleifen sind bei passender Lizenz und sauberer Aufnahme vorzuziehen. Ohne Hörvergleich gibt es keine belastbare Aussage zur Klangähnlichkeit. |

## Zwei Blender-Exporte je Fahrzeug

Die Karosserie wird in Blender modelliert und als GLB geliefert. Pro gewähltem Auto werden beide Detailstufen beim Start eingelesen, damit während des Fahrens keine Modelle nachgeladen werden. Der Wechsel zwischen Low und Medium behält dieselbe Geometrie. Ein eigenes Modell kann wie bisher beide Stufen ersetzen. Die alte Code-Geometrie bleibt bei defekten Dateien verfügbar. Die Abmessungen aus den Fahrzeugdaten sind verbindlich, das Dachmass des GT3 RS schliesst den höheren Flügel nicht ein.

## Detailstufe für statische Streckenelemente

Die Messung trennt die Anzahl der Zeichenaufrufe und Dreiecke von der tatsächlich beobachteten Blockierzeit. Ein geringerer Geometrieaufwand kann durch mehr Texturspeicher, Pixelarbeit oder Ladeaufwand aufgewogen werden. Deshalb werden vergleichbare Browserbilder und der Fahrtest separat protokolliert. Fassadendetails teilen sich vorberechnete Texturen. Separate Geometrie pro Fenster würde auch weit entfernte Häuser verteuern. Die Stadtszenen benötigen für die grössere Textur bei RGBA8 mit Mipmaps rechnerisch rund 6,6 MiB zusätzlich, weitere Fassaden kommen mit derselben Textur aus.

## 14 zusätzliche Modelle und Fahrzeugvergleich

Wir ergänzen fünf Hypercars, fünf GT- und Sportwagen sowie vier Rallyefahrzeuge aus zwei aktuellen und zwei historischen Baureihen. Die vier Rallyeplätze sind eine Auswahl für diesen Ausbau. Statt eines zusätzlichen Echtzeit-Renderers im Menü dient ein eingebettetes Studiofoto pro Modell als Vorschau. Das hält die GPU während der Auswahl frei. Die grosse Einzeldatei wächst durch die zwei GLBs pro Auto. Im normalen Vite- und Artifact-Betrieb werden nur die Modelle für das gewählte Fahrzeug angefordert.

Die Sprintzeiten stammen aus dem Spiel. Veröffentlichte Herstellerzeiten verwenden unterschiedliche Bedingungen und helfen beim Vergleich mit dem eigenen Fahrverhalten nur eingeschränkt.

## Beleuchtung und Detailgrad

Die Automatik bleibt bei zwei kompakten Grafikstufen. Eine feste Reflexionsumgebung und vorberechnete Karosserieschatten verbessern die Darstellung, ohne in jedem Bild sechs weitere Kameraansichten für eine dynamische Cubemap zu zeichnen. Dafür reflektieren die Autos keine vorbeifahrenden Objekte oder exakt übereinstimmenden Häuser. Für die genauere Formarbeit dienen zuerst Porsche 992 und Bugatti Chiron als Vergleich. Konkrete Fahrzeugformen müssen anhand von Ansichten jedes einzelnen Typs weiter angepasst werden.

### Fahrzeugdetails und Schattenkosten
- Die direkt sichtbare Form bekommt Vorrang. Das dynamische Schattenbild nutzt ein eigenes, geschlossen wirkendes Abbild der kompakten Variante mit maximal 15’000 Dreiecken. Eine zweite Darstellung des hochaufgelösten Modells im Schattenpass hätte auch Innenraum, Felgen und Kleinteile erneut verarbeitet.
- Der günstige Schatten übernimmt die Karosseriebewegung. Einzelne Lenkwinkel und Federbewegungen sind darin angenähert. Die sichtbaren Räder und Sättel bleiben beweglich.
- Die neuen Umgebungsoberflächen verwenden gemeinsame Texturatlanten. Dadurch entfällt ein Materialwechsel je Tür, Dacheindeckung oder Haltestellenschild.
