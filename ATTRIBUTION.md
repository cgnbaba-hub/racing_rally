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

## Details der Bergstrecke und des Übungsplatzes

Die Fahrbahnmuster, Felsen, Böschungen und Dachformen entstehen im Spiel aus eigenen Zeichenfunktionen und Geometrien. Die Positionen und Grössen der Details sind gestalterische Annahmen. Die Beläge sind keine Messung des aktuellen Strassenzustands.

Die Player in `Motoren.html` enthalten eigene Synthese aus dem Spiel. Externe Videoverweise sind reine Links zum freiwilligen Vergleich. Es wurden keine YouTube-Inhalte eingebunden.

## Kesslerplatz

- © swisstopo, [swissBUILDINGS3D 3.0](https://data.geo.admin.ch/api/stac/v0.9/collections/ch.swisstopo.swissbuildings3d_3_0), CityGML-Kachel [1091-13, 2025](https://data.geo.admin.ch/api/stac/v0.9/collections/ch.swisstopo.swissbuildings3d_3_0/items/swissbuildings3d_3_0_2025_1091-13). Die vereinfachten Dachflächen in [kesslerplatz.json](public/stage/kesslerplatz.json) wurden mit den Gebäudeumrissen von © OpenStreetMap contributors verschnitten. Die abgeleitete Datenbank wird unter [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) bereitgestellt.
- © swisstopo, SWISSIMAGE 2025, Kacheln [2675-1249](https://data.geo.admin.ch/api/stac/v0.9/collections/ch.swisstopo.swissimage-dop10/items/swissimage-dop10_2025_2675-1249) und [2675-1250](https://data.geo.admin.ch/api/stac/v0.9/collections/ch.swisstopo.swissimage-dop10/items/swissimage-dop10_2025_2675-1250). Eigener Zuschnitt, Umprojektion und Verkleinerung für [kesslerplatz.jpg](public/stage/kesslerplatz.jpg). Für die Geodaten von swisstopo gelten die [Nutzungsbedingungen für freie Geodaten](https://www.swisstopo.admin.ch/de/nutzungsbedingungen-kostenlose-geodaten-und-geodienste) mit Quellenangabe.
- © OpenStreetMap contributors, ODbL 1.0 wie oben. Haltestelle [1273001](https://www.openstreetmap.org/relation/1273001), Perrons 1056555692 und 1056555693, Unterstände 1058274928 und 1058274929, Gebäude 114025674, Haltestellen-, Linien- und Ladenangaben aus dem lokalen Kartenausschnitt. Richtungsschilder und Signalstellungen sind vereinfacht. Die Anzeigetafeln enthalten keine aktuellen Abfahrtszeiten.
- Die [bei Nau publizierte Architekturansicht](https://www.nau.ch/ort/schlieren/schlieren-aufwertung-des-kesslerplatzes-ruckt-naher-65873001) dient als visuelle Referenz für die Staffelung und Farbgebung des Einkaufsgebäudes. Keine Bildübernahme. Die im Datensatz zugeordnete Dachhöhe von rund 7,6 m passt nicht zur fünfgeschossigen Ansicht. Das Spiel verwendet hier geschätzte 17,5 m. Fassaden, Schaufenster, Schriftzüge, Möblierung, zusätzliche Bäume, Beläge, Fahrleitungen und Horizont sind eigene gestalterische Annäherungen. Geschäftsnamen dienen der örtlichen Einordnung, die Markenrechte bleiben bei den jeweiligen Inhabern.
- Die neuen JavaScript-Module, Tests und darin erzeugten Texturen und Geometrien sind Eigenentwicklungen des Projekts. Es wurden keine fremden Spielmodelle, Schriftzüge als Bilddateien oder externen Texturpakete eingebunden.
- Wolken, Hügel und die HDR-Umgebung werden im Spiel aus eigenen Funktionen erzeugt. Die Vergleichsbilder in `docs/kesslerplatz/` sind eigene Aufnahmen aus dem Spiel auf Basis der hier genannten Daten von © OpenStreetMap contributors (ODbL) und © swisstopo.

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
