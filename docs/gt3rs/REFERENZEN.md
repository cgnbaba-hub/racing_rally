# Porsche 911 GT3 RS · Baureihe 992

Für den nächsten Entwurf gilt der 2022 vorgestellte **992 GT3 RS**. Die blaue Spielaufnahme bleibt Farbreferenz. Die getrennten Rückleuchten im [ersten Entwurf](README.md) kommen den früheren Modellen von [2015](<https://newsroom.porsche.com/.imaging/mte/porsche-templating-theme/teaser_720x406x2/dam/pnr/porsche_newsroom/Produkte/911/Porsche-911-GT3-RS/Bildergalerie/P15_0156_a4_rgb/jcr:content/P15_0156_a4_rgb.jpg>) und [2018](<https://newsroom.porsche.com/.imaging/mte/porsche-templating-theme/teaser_720x406x2/dam/pnr/porsche_newsroom/Produkte/911/911-GT3-RS-2018-neu/911-GT3-RS-2018-Galerie/b-P17_1152_a3_rgb.jpg/jcr:content/b-P17_1152_a3_rgb.jpg>) näher. Der 992 hat ein durchgehendes Lichtband und einen von oben aufgehängten, zweiteiligen Flügel, dessen Oberkante die Dachlinie überragt.

## Wie der 992 aussieht

Die folgenden Links führen direkt zu Fotos von Porsche. Falls Porsche ein Bild verschiebt, enthält die [Werksgalerie zur Premiere](<https://newsroom.porsche.com/en/2022/products/porsche-911-gt3-rs-world-premiere-29177.html>) die Studioserie.

| Blickwinkel | Merkmale für die Modellierung |
| --- | --- |
| [Seite](<https://newsroom.porsche.com/.imaging/mte/porsche-templating-theme/teaser_720x406x2/dam/pnr/2022/Products/911-GT3-RS-Premiere/Studio/direct_side_highres.jpeg/jcr:content/direct_side_highres.jpeg>) | Tief liegender Bug, hochgezogene Kotflügel, kurzer Dachscheitel und lang auslaufende Heckscheibe. Der seitliche Einlass sitzt unmittelbar vor dem hinteren Radlauf. |
| [Vorne schräg](<https://newsroom.porsche.com/.imaging/mte/porsche-templating-theme/teaser_720x406x2/dam/pnr/2022/Products/911-GT3-RS-Premiere/Studio/3-4_front_low_highres.jpeg/jcr:content/3-4_front_low_highres.jpeg>) | Die ovalen Scheinwerfer sitzen auf gewölbten Kotflügeln. Die Haube dazwischen liegt tiefer. |
| [Front](<https://newsroom.porsche.com/.imaging/mte/porsche-templating-theme/teaser_720x406x2/dam/pnr/2022/Products/911-GT3-RS-Premiere/Studio/direkte_front_V1_1507_LR_highres.jpeg/jcr:content/direkte_front_V1_1507_LR_highres.jpeg>) | Zwei grosse Luftauslässe mit senkrechten Luftleitflächen, vier Lichtpunkte pro Scheinwerfer und breite Kühlluftöffnung über der Lippe. |
| [Schräg von oben](<https://newsroom.porsche.com/.imaging/mte/porsche-templating-theme/teaser_720x406x2/dam/pnr/2022/Products/911-GT3-RS-Premiere/Studio/4_front_high_V3_1507_highres.jpeg/jcr:content/4_front_high_V3_1507_highres.jpeg>) | Tiefe der Haubenausschnitte, Schlitze über den Vorderrädern und Übergang der A-Säulen ins Dach. |
| [Hinten schräg](<https://newsroom.porsche.com/.imaging/mte/porsche-templating-theme/teaser_720x406x2/dam/pnr/2022/Products/911-GT3-RS-Premiere/Studio/3-4tel_Heck_V3_1707-2_highres.jpeg/jcr:content/3-4tel_Heck_V3_1707-2_highres.jpeg>) | Breite hintere Schultern unter der eingezogenen Kabine. Flügelstützen und Endplatten getrennt aufbauen. |
| [Heck](<https://newsroom.porsche.com/.imaging/mte/porsche-templating-theme/teaser_720x406x2/dam/pnr/2022/Products/911-GT3-RS-Premiere/Studio/direct_back_highres.jpeg/jcr:content/direct_back_highres.jpeg>) | Schmales Lichtband über die ganze Breite, mittige Doppelendrohre und Diffusor. Wichtigste Kontrolle für die Verfolgerkamera. |

## Bearbeitbare Blender-Studie

[Blender-Datei öffnen](992-Konturen.blend) · [Grosse Zeichnung](992-Konturen.png)

![Seitenansicht, Front und Heck des 992 als massstäbliche Konturstudie](992-Konturen.png)

Die Datei enthält eigene Leitkurven für die Modellierung. Die Karosserieflächen, Leuchtenkörper, Innenausstattung und Materialien sind noch offen. Die Projektionen sind nach Fotos geschätzt. Besonders die Aufteilung der Überhänge, Spiegel, Radöffnungen und Flügelprofile muss am räumlichen Modell überprüft werden. Ein Studiofoto hat perspektivische Verzerrung.

In Blender 4.3.2 oben rechts die Szene wählen.

- **992 | Drawing** zeigt die Tafel. F12 rendert sie erneut.
- **992 | Datum** stellt die drei Ansichten im Raum auf. Die vier Radmittelpunkte sind Hilfsobjekte. Einheiten in Metern, +Z oben, +Y vorwärts. Beim glTF-Export mit Y nach oben entspricht das der Spielkonvention mit −Z vorwärts.
- **992 | Edit** enthält die bearbeitbaren Kurven. Für eine einzelne Ansicht im Outliner nur die zugehörige Sammlung einblenden und mit Numpad 7 von oben betrachten. Die beiden anderen Szenen zeigen Instanzen derselben Kurven.

### Masse und Einbau

Das [Porsche-Datenblatt vom August 2022](https://newsroom.porsche.com/dam/jcr%3A1d390f77-93c3-49c0-89c7-634f5f02b26a/S22_3515_en.pdf) nennt 4’572 mm Länge, 1’900 mm Breite ohne Spiegel, 2’027 mm mit Spiegeln, 1’322 mm Höhe und 2’457 mm Radstand. Felgen vorne 20 Zoll, hinten 21 Zoll. Die Spurweiten betragen 1’630 und 1’582 mm.

Die Simulation in [specs.js](../../src/cars/specs.js) verwendet für beide Achsen eine gemittelte Spurweite von 1’606 mm und einen geschätzten Abrollradius von 352 mm. Die Radmittelpunkte der Studie folgen diesem vereinfachten System. In Spielkoordinaten liegen sie bei X = ±0,803 m, Y = 0,352 m und Z = ±1,2285 m. Die vorderen Räder haben negatives Z.

**Exportprobe mit dem bisherigen Modell** · Das GLB aus dem alten Prüfpaket wurde in Blender 4.3.2 geladen, wieder als GLB exportiert, mit Three.js GLTFLoader eingelesen und durch validateModel geprüft. Vorher und nachher wurden 64’374 Dreiecke, 25 Meshes und die fünf Gruppen Body, Wheel_FL, Wheel_FR, Wheel_RL und Wheel_RR gezählt. Die Positionen der Radmittelpunkte blieben bis auf Rundung erhalten. Die Probe prüft den Transport der Geometrie. Materialtreue und Laufzeit des künftigen 992 sind offen.

Beim Aufbau der Flächen zuerst Radläufe, Haube, Schulter und Glashaus als zusammenhängende Form prüfen. Spiegelung und Unterteilung in Blender erleichtern den Abgleich mit allen sechs Ansichten. Anschliessend Spalten, Leuchten, Glas, Felgen und Flügel ausarbeiten. Fürs Spiel separate Netze mit maximal 80’000 bzw. 15’000 Dreiecken und maximal 40 Meshes vorsehen. Die Hilfskurven bleiben in Blender.

## Gefundene 3D-Modelle

Geprüft wurden die Angaben und Vorschaubilder auf Sketchfab. Die Geometrie wurde weder heruntergeladen noch eingebaut. Die Flächenzahlen stammen von der Plattform. Die tatsächliche Dreieckszahl nach einem Export ist unbekannt.

| Vorschau | Einschätzung |
| --- | --- |
| [Galaxy · 992 GT Silver mit Innenraum](<https://sketchfab.com/3d-models/porsche-911-gt3-rs-2023-992-gt-silver-interior-ff47cb7d9f2549bc9b9bbffac5d976d6>) | 295’556 Flächen. Laut Anbieter gibt es eine Kaufversion mit Blender- und glTF-Dateien, getrennten Radteilen und 48 Texturen bis 2K. Die Vorschau dient nur der Ansicht. Die Rechte für eine Weitergabe im öffentlichen Repo und im Offline-Paket sind ungeklärt. |
| [MattDoesBlender · 992 GT3 RS](<https://sketchfab.com/3d-models/992-gt3-rs-fba4c778d1c84b3bbe5f0db09b4fb710>) | 468’217 Flächen. Als CC BY-NC-SA gekennzeichnet. Die Herkunft der Geometrie ist aus der Beschreibung nicht ersichtlich. |
| [Patricars · 991](<https://sketchfab.com/3d-models/porsche-911-gt3-rs-991-672226acb5c043b0aa0d228d32428c5e>) | Frühere Baureihe. Nur zum Vergleich der Generationen geeignet. |

Keiner der geprüften Kandidaten ist für die unveränderte Übernahme qualifiziert. Ein weiterer 991 nennt ausdrücklich ein anderes Rennspiel als Ursprung. Deshalb bleiben die Werksfotos die Grundlage für eine eigenständige Modellierung.

## Bildquellen für die weiteren Fahrzeuge

Die Quellen dienen der späteren Formprüfung. Die übrigen Fahrzeuge bleiben unverändert.

| Fahrzeug | Bildquelle | Prüfpunkte |
| --- | --- | --- |
| yaris · GR Yaris Rally2 | [Toyota Gazoo Racing](<https://toyotagazooracing.com/rally2/cars/>) | Radausschnitte, Kühleröffnung, Heckflügel |
| yaris1 · GR Yaris Rally1 | [Toyota Gazoo Racing 2022](<https://toyotagazooracing.com/wrc/cars/2022/>) | Verbreiterungen und seitliche Luftführung im Vergleich zum Rally2 |
| huayra · Pagani Huayra | [Pagani](<https://www.pagani.com/huayra/>) | Glasdach, Aussenspiegel, Scheinwerfer |
| s1e2 · Audi Sport quattro S1 E2 | [Wikimedia Commons, CC BY-SA 4.0](<https://commons.wikimedia.org/wiki/File:1985_Audi_Sport_Quattro_S1_E2_HCC23.jpg>) | Kurzer Radstand, Frontschürze und Flügel |
| deltas4 · Lancia Delta S4 | [Supercar Nostalgia](<https://supercarnostalgia.com/blog/lancia-delta-s4-corsa>) | Rallye-Karosserie, Dachkante und hintere Lufteinlässe |
| impreza · Subaru Impreza WRC ’97 | [Wikimedia Commons, CC BY 2.0](<https://commons.wikimedia.org/wiki/File:Subaru_Impreza_WRC97_%2852344084299%29.jpg>) | Zweitürige Seitenlinie und Heckflügel |
| stratos · Lancia Stratos HF | [Wikimedia Commons, CC BY 2.0](<https://commons.wikimedia.org/wiki/File:Lancia_Stratos_HF_-_Goodwood_2008.jpg>) | Keilprofil und umlaufende Frontscheibe |

Die Herstellerfotos, Aufnahmen von Dritten und Plattformmodelle sind ausschliesslich verlinkt. Angaben zu Urhebern und Lizenzbedingungen stehen auf den jeweiligen Quellseiten. [Projektquellen](../../ATTRIBUTION.md)
