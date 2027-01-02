# Quellen und Rechte

## Software

- [Three.js](https://github.com/mrdoob/three.js) · MIT
- [Rapier und JavaScript-Bindings](https://github.com/dimforge/rapier.js) · Apache-2.0
- [Vite](https://github.com/vitejs/vite) · MIT

Versionen stehen in `package-lock.json`. Die Lizenztexte der Pakete für eine Weitergabe mitführen.

Die [Geodatenwerkzeuge](tools/README.md) verwenden lokal [Python](https://docs.python.org/3/license.html), [curl](https://curl.se/docs/copyright.html), [NumPy](https://numpy.org/doc/stable/license.html), [GDAL](https://gdal.org/en/stable/license.html) und [PROJ](https://proj.org/en/stable/about.html). Diese Programme werden für die Erzeugung der Streckendaten separat installiert und gehören nicht zum Spielpaket.

## Etappe Kerns bis Tannensee

- © OpenStreetMap contributors. [Urheberrecht und Daten](https://www.openstreetmap.org/copyright), [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Die abgeleitete OSM-Datenbank (Wegverlauf, Strassenklassen und vereinfachte Gebäude) steht ebenfalls unter ODbL 1.0. Die exportierten Weg-IDs und die bearbeitete Geometrie sind in `public/stage/road.json`, die Gebäude in `terrain.json` enthalten.
- © swisstopo. [Nutzungsbedingungen für kostenlose Geodaten](https://www.swisstopo.admin.ch/de/nutzungsbedingungen-kostenlose-geodaten-und-geodienste). swissALTI3D (2022/2025, 2 m, LV95/LN02) liefert das Gelände. SWISSIMAGE (2021/2024, 2 m) liefert die Bodenbilder. Ausschnitt, Glättung, Geländeanpassung entlang der Fahrbahn, reduzierte Detailstufen, Texturatlas, Winter- und Sommerfärbung sind eigene Bearbeitungen.
- [Quelldateien mit URL und SHA-256](public/stage/sources.json). Vier OSM-Kartenausschnitte und je 45 swisstopo-Raster. Der Kartendienst liefert hier keinen einheitlichen OSM-Zeitstempel. Die Rohdaten bleiben lokal. [Tourismusinformation zum Winterwanderweg](https://www.melchsee-frutt.ch/app/uploads/2024/12/24_SMF_Schneeschuhtrails_Erzegg.pdf) als Ortsabgleich. Kein Kartenmaterial aus dem PDF übernommen.
- Luftbilder der Karten in `public/map`: SWISSIMAGE, © swisstopo, bezogen am 1. Januar 2027 über `wms.geo.admin.ch`, zugeschnitten, verkleinert und neu komprimiert mit `tools/satellite.py`.
- Der Ausbau für die Rallye ist fiktiv. Die Szene ist keine Wegbeschreibung oder Verkehrsfreigabe. Die Winterroute folgt ab dem Dorf der Tannalpstrasse Richtung Tannensee, die OSM abschnittsweise mit `piste:type=hike` erfasst. Breiten, Beläge, Randobjekte und Vegetation sind angenähert.

## Toyota GR Yaris Rally2

[Toyota Gazoo Racing, Vehicle Specs](https://toyotagazooracing.com/rally2/cars/) nennt 3,995 m Länge, 1,820 m Breite, einstellbare Höhe, 1.230 kg einschliesslich eines Ersatzrads, fünf sequenzielle Gänge, Sperrdifferenzial sowie 235/40 R18 und 205/65 R15. Die Simulation verwendet die genannte Masse ohne zusätzliche Besatzung. Allradantrieb gemäss Projektauftrag. Keine Herstellerbilder, Markenlogos oder Tonaufnahmen übernommen.

Alle Werte unter `estimated` in `src/cars/specs.js` sind Modellannahmen, insbesondere Radstand, Spurweite, Schwerpunkt, Übersetzungen, Leistungs- und Drehmomentverlauf sowie Aero- und Fahrwerkswerte. Das prozedurale Fahrzeug ist ein eigener Platzhalter.

## Testplatz und Schriften

- `public/test/alps.webp`, `snow.webp` und `pine.webp` sind für dieses Projekt mit OpenAI-Bildgenerierung erstellte, fiktive Motive. Sie sind kein Abbild der späteren Etappe. `alps-summer.webp` und `pine-summer.webp` sind daraus mit `scripts/summer-textures.py` umgefärbt. Keine zusätzliche Stock- oder Geodatenquelle verwendet.
- Pylonen, Markierungen, Testplatz, Fahrzeug und Benutzeroberfläche sind prozedural oder als eigener Code erstellt.
- [Barlow und Barlow Condensed](https://github.com/jpt/barlow) von The Barlow Project Authors, lokal über Fontsource, [SIL Open Font License 1.1](licenses/barlow.txt).
- Im Browser-Build enthaltene Bibliotheken mit [Three.js-Lizenz](licenses/three.txt) und [Rapier-Lizenz](licenses/rapier.txt).

## Porsche 911 GT3 RS und Pagani Huayra

- [Porsche, technische Daten 911 GT3 RS, 08/2022](https://newsroom.porsche.com/dam/jcr%3A1d390f77-93c3-49c0-89c7-634f5f02b26a/S22_3515_en.pdf). Masse nach DIN, Abmessungen ohne Spiegel, Radstand und Spuren, Reifen, Leistung, maximales Drehmoment, Drehzahlgrenze, PDK-Übersetzungen und Beschleunigungsreferenz. Für die Simulation wird die mittlere Spur verwendet.
- [Pagani, Huayra](https://www.pagani.com/news/pagani-automobili-exclusive-event-in-the-middle-east/). Herstellerangaben zu Masse, Leistung, Drehmoment, Gangzahl und Beschleunigung. [Vehicle Dynamics International, Annual 2011, S. 12](https://www.vehicledynamicsinternational.com/wp-content/uploads/archive-issues/annual-2011.pdf#page=12) liefert Abmessungen, Radstand und Reifen. Die Spurweite ist eine eigene Schätzung zwischen den Reifenmitten.
- Einzelne technische Fakten für die private Simulation. Kein fremdes Bild-, Ton- oder Modellmaterial der Hersteller übernommen. Die Marken gehören ihren jeweiligen Inhabern. Fahrwerkswerte, Drehmomentverläufe und weitere Modellparameter stehen jeweils unter `estimated`. Beide Fahrzeuge haben wie beauftragt Hinterradantrieb.

## Rallye-Fahrzeuge

- Die Modelle von GR Yaris Rally1, Audi Sport quattro S1 E2, Lancia Delta S4, Subaru Impreza WRC '97 und Lancia Stratos HF sind eigene, prozedural erzeugte Darstellungen mit Marken- und Modellnamen als Schriftzug, aber ohne Herstellerlogos, Sponsoren oder fremde 3D-Dateien. Die Farbgebung lehnt sich an historische Rallyefarben an. Die Marken gehören ihren jeweiligen Inhabern, es besteht keine Verbindung oder Billigung.
- Technische Daten nach Toyota Gazoo Racing, Wikipedia, auta5p.eu, Auto Bild, Supercar Nostalgia, automobile-catalog.com, isdc.ie, wrc.com und supercars.net, Adressen je Fahrzeug in `src/cars/rallySpecs.js`. Die Angaben wurden aus Suchergebnissen übernommen und nicht auf den Seiten selbst gegengeprüft. Werte unter `estimated` sind Schätzungen.

## Ton und Lichteffekte

Motorklang, Reifen, Wind und Aufprall werden im Browser berechnet (`src/audio/`). Ausnahme sind die Klangbänke der acht Motoren (`public/engines/*.json`): Sie stammen aus Klängen, die mit ElevenLabs Sound Effects v3 erzeugt und mit `scripts/engine-grains.py` in Motorzyklen zerlegt wurden. Es sind keine Aufnahmen der echten Fahrzeuge und keine Musikstücke enthalten. Zündfolge und Zylinderzahl entsprechen der Bauart, Rohrlängen, Resonanzen und Pegel sind gestalterische Annahmen. Beleuchtung, Partikel und Reifenspuren entstehen im eigenen Code. Für später eingebrachte Aufnahmen und Modelle müssen die jeweiligen Rechte und Quellen ergänzt werden. Der optionale lokale Starter ist eigener Code und verwendet das vorhandene Perl mit seinen Standardmodulen.

## Schlieren

© OpenStreetMap contributors, [Kartenausschnitt Schlieren](https://api.openstreetmap.org/api/0.6/map?bbox=8.433,47.388,8.462,47.404), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Die [abgeleitete Datenbank](public/stage/schlieren.json) steht unter derselben Lizenz und enthält die Quelladresse und die SHA-256-Prüfsumme des OSM-Exports. Strassen, Gebäudeumrisse, Baumstandorte, Übergänge und Gleise sind vereinfacht. Die Szene ist eben. Fahrbahnbreiten und Gebäudehöhen sind bei fehlenden Angaben geschätzt. Befahrbarkeit und Verkehrsregeln sind fiktiv.

## Schlieren bis Zürich

© OpenStreetMap contributors, [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), geladen über api.openstreetmap.org (rund 8,433 bis 8,553° Ost und 47,360 bis 47,404° Nord). Die [abgeleitete Datenbank](public/stage/zuerich.json) steht unter derselben Lizenz und entsteht mit `tools/zuerich.py`. Luftbilder in `public/map/zuerich`: © swisstopo (SWISSIMAGE).

## Details der Bergstrecke und des Übungsplatzes

Die Fahrbahnmuster, Felsen, Böschungen und Dachformen entstehen im Spiel aus eigenen Zeichenfunktionen und Geometrien. Die Positionen und Grössen der Details sind gestalterische Annahmen. Die Beläge sind keine Messung des aktuellen Strassenzustands.

Die Player in `Motoren.html` enthalten eigene Synthese aus dem Spiel. Externe Videoverweise sind reine Links zum freiwilligen Vergleich. Es wurden keine YouTube-Inhalte eingebunden.

## Fahrzeugstudien

[Galerie und Modellpaket](docs/fahrzeuge/README.md) enthalten eigene Arbeiten für das private Projekt Racing Rally. Dazu gehören die Texte und die Anleitung, acht in Blender 4.3.2 erzeugte Szenen, sechzehn GLB-Exporte, die Studioaufnahmen und die daraus erzeugten Übersichten und Drehvideos. Es wurde keine gesonderte Lizenz zur Weitergabe erteilt. Die Rechte an Marken und Modellbezeichnungen verbleiben bei den jeweiligen Inhabern. Die Modelle sind eigenständige Annäherungen. Es wurden keine fremden 3D-Dateien, Bildtexturen, Fotos oder Tonaufnahmen übernommen.

Die Abmessungen und Radpositionen beruhen auf den Fahrzeugdaten des Projekts und den oben aufgeführten technischen Quellen. Die Bilder auf den folgenden Seiten dienten zur visuellen Orientierung. Bei den Commons-Fotos führen die Links auch zu Urheberangaben und Lizenztexten.

- [Porsche 911 GT3 RS, Baureihe 992, Studioaufnahmen der Premiere 2022](https://newsroom.porsche.com/en/2022/products/porsche-911-gt3-rs-world-premiere-29177.html) und [eigene Konturstudie](https://github.com/cgnbaba-hub/racing_rally/blob/27150b96f5b2e2b64bbf5841e48047d01d364968/docs/gt3rs/992-Konturen.png)
- [Pagani Huayra](https://www.pagani.com/huayra/)
- Toyota Gazoo Racing, [GR Yaris Rally2](https://toyotagazooracing.com/rally2/cars/) und [GR Yaris Rally1](https://toyotagazooracing.com/wrc/cars/2022/)
- [Subaru Impreza WRC ’97](https://commons.wikimedia.org/wiki/File:Subaru_Impreza_WRC97_%2852344084299%29.jpg), Wikimedia Commons, CC BY 2.0
- [Audi Sport quattro S1 E2](https://commons.wikimedia.org/wiki/File:1985_Audi_Sport_Quattro_S1_E2_HCC23.jpg), Wikimedia Commons, CC BY-SA 4.0
- [Lancia Delta S4](https://supercarnostalgia.com/blog/lancia-delta-s4-corsa), Supercar Nostalgia
- [Lancia Stratos HF](https://commons.wikimedia.org/wiki/File:Lancia_Stratos_HF_-_Goodwood_2008.jpg), Wikimedia Commons, CC BY 2.0

Die Studiobilder wurden mit einer eigenen Licht- und Kameraszene aus den GLB-Dateien erzeugt. Blender, ModernGL, Mesa, Pillow, ImageMagick und FFmpeg dienten nur der Herstellung und Prüfung. Das Spiel lädt diese Werkzeuge und die Studien nicht.

Die Beschriftungen der animierten Übersicht wurden mit [DejaVu Sans Bold](https://dejavu-fonts.github.io/License.html) gerastert. Das Paket enthält keine Schriftdatei.

## Blender-Fahrzeuge im Spiel

Die acht Szenen in [Blender.zip](docs/alpen/Blender.zip) und die 16 GLBs in [public/vehicles](public/vehicles/) sind eigene Weiterentwicklungen der oben dokumentierten Fahrzeugstudien in Blender 4.3.2. Die gleichen Fahrzeugdaten und Bildquellen dienten der Orientierung. Unter anderem wurden Lichtbänder, Aeroelemente, Radkästen, Querschnitte, Kennzeichenschrift, Bremsscheiben und Lackierung überarbeitet. Die Schrift auf den Modelltafeln besteht aus selbst gezeichneten Linien. Die Lackierungen sind eigene Entwürfe. Es wurden keine weiteren externen Modelle, Texturen oder Schriftdateien eingebunden. Die Markenrechte verbleiben bei den jeweiligen Inhabern. Die Szenen sind für das private Spiel erstellt, eine gesonderte Lizenz zur Weitergabe wurde nicht erteilt.

## Überarbeitung von Bergstrecke und Übungsplatz

Die neuen Geometrien, Schilder, Asphaltkarten, Geländedetails und die generierte Spiegelungsumgebung sind eigene Arbeiten für Racing Rally. Die Chalet-Standorte basieren auf dem bereits dokumentierten Kartenbestand mit Daten von © OpenStreetMap contributors (ODbL) und © swisstopo. Fassaden, Dachaufbauten, Licht, Bewuchs und Felsformen sind gestalterische Annäherungen. Das alpine Testzentrum ist fiktiv. Es wurden keine zusätzlichen externen Geodaten oder Texturpakete eingeführt.

## Film und Vergleichsbilder in docs/alpen

Eigene Aufnahmen für dieses private Projekt. Autos.mp4 und Autos.jpg zeigen die hier dokumentierten GLBs mit eigener Studiobeleuchtung. Die Beschriftung ist gerasterte [DejaVu Sans Bold](https://dejavu-fonts.github.io/License.html). Der Film hat keine Tonspur. Die übrigen JPGs sind eigene Bildschirmaufnahmen von Racing Rally in Chromium und enthalten die oben genannten Karten- und Geländedaten von © OpenStreetMap contributors (ODbL) und © swisstopo. Es gelten die jeweiligen Quellenangaben und Nutzungsbedingungen. Für die eigenen Bilder und den Film wird keine gesonderte Lizenz zur Weitergabe erteilt.

## Übungsplatz mit Startbrücke

Brücke, Boxenbeschriftungen, Streckenmarkierungen und Reifenspuren sind eigene, fiktive Entwürfe für das private Spiel. Die Beschriftung verwendet die lokal verfügbare Systemschrift. Keine zusätzliche Schriftdatei oder externe Bildvorlage ist enthalten.

## Stadtdetails von Schlieren bis Zürich

Die neuen Fenster, Ladenfronten, Geländer, Storen, Schienenunterlagen und Strassenränder sind eigens für Racing Rally generiert. Die Aufschriften bezeichnen fiktive Läden. Lage und Abmessungen orientieren sich an den oben genannten OSM-Daten. Keine zusätzlichen externen Fotos, Schriftdateien oder Modelle.

## Alpendetails und Vergleichsbilder

Eigene prozedurale Texturen für Holz, Mauerwerk, Fenster, Schotterrand und Fahrspuren, eigene Torgeometrie-Ergänzungen und Weidezäune. Der Baumschatten wird im Arbeitsspeicher in die Ansicht der bereits genannten SWISSIMAGE-Orthofotos eingerechnet. Die Standorte der Zäune und die Gestaltung der Häuser sind geschätzt. Die Bilder in `docs/strecken` sind eigene Bildschirmaufnahmen mit den oben dokumentierten Karten von © OpenStreetMap contributors (ODbL) und © swisstopo. Die selbst erstellten Grafiken und Bildschirmaufnahmen sind für dieses private Projekt bestimmt. Es wird keine gesonderte Lizenz zur Weitergabe erteilt.

### Haltestellen, Wanderwege und Übungsplatz

Eigene Geometrie und prozedurale Motive in `cityStops.js`, `cityWorld.js`, `trailFurniture.js`, `stageWorld.js` und `practiceScenery.js`. Die Platzierung verwendet die oben genannten bestehenden Kartendaten (© OpenStreetMap-Mitwirkende, ODbL, sowie die bereits dokumentierten Höhen- und Streckendaten). Wartehallen, Oberleitungen, Wegweiser, Holzstapel, Rallyefahnen und Bodenmotive sind frei gestaltet. Keine neuen externen Assets oder Datenlizenzen.

### Erweiterung des Fuhrparks auf 22 Fahrzeuge

Die folgenden Artikel der englischsprachigen Wikipedia sind Sekundärquellen zur Identifikation, zu Abmessungen und technischen Eckdaten. Es wurden nur einzelne Fakten übernommen, keine Artikeltexte, Bilder, Tonspuren oder 3D-Daten. Artikeltexte stehen bei den jeweiligen Mitwirkenden unter CC BY-SA 4.0, die Versionsgeschichte ist auf jeder Seite verlinkt. Hersteller, Typbezeichnungen und Marken gehören ihren jeweiligen Inhabern.

- [Bugatti Chiron](https://en.wikipedia.org/wiki/Bugatti_Chiron) (`chiron`)
- [Koenigsegg Jesko Attack](https://en.wikipedia.org/wiki/Koenigsegg_Jesko) (`jesko`)
- [Ferrari LaFerrari](https://en.wikipedia.org/wiki/LaFerrari) (`laferrari`)
- [McLaren P1](https://en.wikipedia.org/wiki/McLaren_P1) (`p1`)
- [Porsche 918 Spyder](https://en.wikipedia.org/wiki/Porsche_918_Spyder) (`spyder918`)
- [Ferrari 488 Pista](https://en.wikipedia.org/wiki/Ferrari_488) (`pista`)
- [McLaren 720S](https://en.wikipedia.org/wiki/McLaren_720S) (`720s`)
- [Lamborghini Huracán STO](https://en.wikipedia.org/wiki/Lamborghini_Hurac%C3%A1n) (`sto`)
- [Mercedes-AMG GT Black Series](https://en.wikipedia.org/wiki/Mercedes-AMG_GT) (`amgblack`)
- [Nissan GT-R Nismo](https://en.wikipedia.org/wiki/Nissan_GT-R) (`gtr`)
- [Ford Puma Rally1](https://en.wikipedia.org/wiki/Ford_Puma_Rally1) (`puma`)
- [Hyundai i20 N Rally1](https://en.wikipedia.org/wiki/Hyundai_i20_N_Rally1) (`i20`)
- [Peugeot 205 T16 Evo 2](https://en.wikipedia.org/wiki/Peugeot_205) (`t16`)
- [Mitsubishi Lancer Evolution VI](https://en.wikipedia.org/wiki/Mitsubishi_Lancer_Evolution) (`evo6`)

Die Werte unter `estimated` in `src/cars/expansion.js` sind eigene Schätzungen für das Spiel. Das gilt insbesondere für Fahrwerk, Drehmomentverlauf, Aero, Getriebeabstimmung und für nicht eindeutig belegte Variantenwerte. Beim Jesko dient der Benzinbetrieb als Referenz. Die Rally1-Hybride orientieren sich an der Generation von 2022. Die Sprintzeiten entstehen ausschliesslich in der Simulation.

Eigene Projektarbeit unter den Bedingungen dieses Repositories, ohne zusätzliche Fremdlizenz oder Freigabe zur externen Weiterverwertung

- Blender-Skripte unter `tools/blender/`, 28 zugehörige GLBs in `public/vehicles/`, Karosserieformen, Materialien, Beschriftung und prozedurale Ersatzmodelle. Die Modelle sind stilisierte Annäherungen.
- Die 22 Vorschaubilder in `src/cars/previews/`, der stumme Film und die Übersicht in `docs/garage/` sind eigene Studioansichten dieser und der acht vorhandenen Modelle. Einblendungen im Film mit [DejaVu Sans Bold](https://dejavu-fonts.github.io/License.html) unter der DejaVu-Schriftlizenz. Es wird keine Schriftdatei mitgeliefert. Spielansichten verwenden die bereits dokumentierten Spielinhalte.
- Neue JS-Module, Tests, Messskript, Datenblätter und synthetische Motorprofile sind selbst erstellt. Die zusätzlichen Stimmen enthalten keine fremden Aufnahmen.

## Karosserien, Lack und Licht

Das 992-Modell unter `tools/blender/gt3rs/` ist eine eigene Neuinterpretation anhand der bereits genannten [Porsche-Pressefotos der 992-Premiere](https://newsroom.porsche.com/en/2022/products/porsche-911-gt3-rs-world-premiere-29177.html). Für die Überarbeitung des Chiron dienten [die Frontansicht](https://commons.wikimedia.org/wiki/File:Bugatti_Chiron_1.jpg) und [die Heckansicht des Jahrgangs 2017](https://commons.wikimedia.org/wiki/File:Paris_-_RM_Sotheby%E2%80%99s_2018_-_Bugatti_Chiron_-_2017_-_011.jpg) auf Wikimedia Commons als Sichtreferenzen. Es wurden weder Fotos noch Teile davon oder fremde 3D-Modelle übernommen. Bildrechte und Lizenzangaben der Referenzen stehen auf den verlinkten Originalseiten.

Eigene Projektarbeit ohne zusätzliche Fremdlizenzen sind die zwei überarbeiteten Karosserien, ihre Vorschaubilder, die GLBs beider Detailstufen, die Blender-Skripte, die vorberechnete Eigenverschattung, die generierten HDR-Umgebungen, Radtexturen, Materialfunktionen und Tests. Die beiden Fahrzeugnamen und Kennzeichen dienen zur Identifikation. Keine Herstellerfreigabe. Blender und sein BVH-Modul werden nur offline verwendet.

## Zürcher Strassenbilder und Vergleichsmaterial

Die Algorithmen in `cityFacade.js`, `urbanTrees.js`, `cityLight.js`, `cityWorld.js` und `ground.js` sowie die zugehörigen Tests sind eigene Projektarbeit. Die Gebäudeflächen, Bäume und Strassen verwenden die oben dokumentierten OpenStreetMap-Daten (© OpenStreetMap-Mitwirkende, ODbL). Fenster, Läden, Beschriftungen, Dachaufbauten, Baumkronen, Belag und Plattenfugen sind frei gestaltete Details. Sie geben keine konkreten Betriebe oder vermessenen Bauten wieder.

Die Vergleiche in `docs/optik` sind eigene Bildschirmaufnahmen mit den bereits dokumentierten Spielinhalten. Der stumme Studiofilm verwendet die eigenen Fahrzeugmodelle und gerenderte Schrift aus DejaVu Sans Bold (siehe DejaVu-Lizenz oben). Keine weiteren externen Assets.

- Radatlas, Bündelung der Radgeometrien und verlustfreies Packen der eigenen GLBs (`src/cars/wheelBatch.js`, `tools/blender/pack.py` samt Tests) sind Eigenentwicklungen für Racing Rally. Es gelten die bisherigen Projektbedingungen und die Quellen der jeweiligen Fahrzeuge.

### GR Yaris, Huayra und Streckendetails
Die sechs überarbeiteten GLBs für Toyota GR Yaris Rally2, Toyota GR Yaris Rally1 und Pagani Huayra, die drei zugehörigen Vorschaubilder, der Film und die Vergleichsbilder unter `docs/precision/` sind eigene Modellierungen bzw. Aufnahmen dieser Modelle. Die Geometrie entstand in den Blender-Skripten unter `tools/blender/toyota/` und `tools/blender/pagani/` anhand der bisherigen Fahrzeugreferenzen und Abmessungen. Lackierung, Schriftzüge und Innenräume sind Interpretationen. Markenrechte verbleiben bei den jeweiligen Inhabern. Es wurden keine fremden 3D-Dateien übernommen.

Die prozeduralen Haltestellen, das Limmat-Plakat, die Schilder, Dach- und Türtexturen, Wolken und Schatten sowie die neuen Render- und Testmodule sind Eigenarbeiten unter den bisherigen Projektbedingungen. Ortsnamen und Geodaten wie oben angegeben von © OpenStreetMap-Mitwirkenden (ODbL) und swisstopo. Die Standorte und Ausführungen der Wartehäuschen sind angenähert. Es werden keine Fahrplandaten verwendet.
