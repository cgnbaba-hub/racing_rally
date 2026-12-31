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

## Porsche-Entwurf nach der blauen Heckansicht

- `src/cars/gt3rs.js` und `src/cars/gtWheels.js` sind eigener Projektcode für dieses private Spiel. Es wurden keine fremden 3D-Dateien, Texturen oder Schriftdateien übernommen. Die Geometrie, die beiden Reflexionstexturen und die Räder werden daraus zur Laufzeit erzeugt. Für die Konstruktion kommen Three.js und die zugehörigen Geometriewerkzeuge unter der oben genannten MIT-Lizenz zum Einsatz. Für den eigenen Entwurf wurde keine separate Weiterverbreitungslizenz vergeben.
- Die vom Auftraggeber bereitgestellte Heckansicht dient der visuellen Orientierung für Farbe, Heckleuchten, Flügel und Endrohre. Die Vorlage selbst wird weder ausgeliefert noch als Textur verwendet. Abmessungen aus den oben verlinkten Porsche-Daten und `src/cars/specs.js`. Die dargestellte Karosserie ist eine Interpretation, kein lizenziertes Herstellermodell.
- Die Vergleichsbilder unter `docs/gt3rs/` sind eigene Bildschirmaufnahmen beider Spielstände in Chromium. Sie enthalten die Spielgrafik, die oben genannten Schriften und die Schlieren-Szene auf Basis von © OpenStreetMap contributors (ODbL 1.0). Für die Dokumentation, Bilder und Testergänzungen gilt wie für den eigenen Projektcode der private Projektumfang. Es werden keine zusätzlichen Rechte an Marken oder Drittinhalten vergeben.

## Prüfmaterial zum Porsche

`docs/gt3rs/Porsche-10-Ansichten.jpg` und die zehn JPGs im [Prüfpaket](docs/gt3rs/Porsche-911-GT3-RS.zip) sind eigene Renderings des High-Modells aus `81b956d` mit neutraler Studiobeleuchtung. Die Bildtafel wurde mit ImageMagick zusammengesetzt. Das Paket enthält ausserdem einen eigenen Offline-Betrachter, eine Anleitung und den GLB-Export des eigenen Modells mit den fünf vorgesehenen Baugruppen. Der Betrachter nutzt Three.js r188 und OrbitControls, der Export den GLTFExporter von Three.js (MIT, Lizenztext im ZIP). Für diese eigenen Darstellungen und den Modell-Export wurde keine separate Lizenz vergeben. Es sind keine externen 3D-Dateien oder Referenzbilder enthalten.

## Formstudie des 992

[Quellenverzeichnis](docs/gt3rs/REFERENZEN.md), [Blender-Kurven](docs/gt3rs/992-Konturen.blend) und [Zeichnung](docs/gt3rs/992-Konturen.png) sind eigene Projektarbeiten ohne gesonderte Lizenz. Das Bild wurde mit Blender 4.3.2 aus den eigenen Kurven gerendert. Als Orientierung dienten Porsche AG, GT3 RS Studioaufnahmen zur Premiere 2022 und Datenblatt S22_3515_en, sowie die Radpositionen aus dem Projekt. Die Bildquellen und Modellvorschauen im Verzeichnis sind externe Verweise. Es wurden keine fremden Modelle, Fotos oder Texturen in die Dateien aufgenommen. Für die verlinkten Inhalte gelten die Bedingungen der jeweiligen Rechteinhaber.
