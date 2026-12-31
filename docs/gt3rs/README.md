# Porsche 911 GT3 RS im Spiel

**Bisheriger Entwurf** · Die neue [Formvorlage des 992 mit Blender-Datei und Werksfotos](REFERENZEN.md) ersetzt die alte Bildreferenz. Alle Spielbilder und das ZIP unten zeigen noch den ersten Entwurf.

[Zehn Ansichten als Bild öffnen](Porsche-10-Ansichten.jpg) · [3D-Prüfpaket herunterladen](Porsche-911-GT3-RS.zip)

Im ZIP liegen **Porsche.html** zum Drehen und Zoomen, ein **GLB** zum Importieren und zehn einzelne JPGs. Falls GitHub die ZIP-Seite zeigt, oben rechts **Download raw file** wählen. Entpacken und `Porsche.html` im Browser öffnen. Der Betrachter verwendet das High-Modell aus Commit `81b956d` mit separater Studiobeleuchtung. Das GLB übernimmt keine Studioumgebung. Der Betrachter und der GLB-Export sind für die Modellprüfung bestimmt und werden im Spiel nicht geladen.

## Spielvergleich

Die Screenshots beruhen auf `4fafa8e`. Der spätere Hauptbranch-Stand `5cf27ad` ergänzt Klangbänke und lässt die dargestellte Geometrie unverändert. Für die abschliessende Messfahrt wurden beide Offline-Versionen auf diesem neueren Stand gebaut. Beide Versionen stehen im Sommer am Kesslerplatz in Schlieren. Der Vergleich zeigt gerenderte Spielbilder in Chromium mit WebGL2. Für die Detailansichten wurde in temporären Builds die Kamera relativ zum Fahrzeug gesetzt und die Bedienoberfläche ausgeblendet. Die feste Verfolgerkamera zeigt den Blick nach dem Rücksetzen. Die Ansichten der Grafikstufen zeigen am Computer die Verfolgerkamera nach dem Rücksetzen bei Low und Medium sowie die schräge Startansicht bei High. Das Handyprofil hat 844 × 390 CSS-Pixel bei Faktor 1,5 und emuliert Touch.

Die Vorlage zeigt das Heck eines blauen 911 mit zwei getrennten Rückleuchten. Sie belegt weder Variante noch Baujahr zweifelsfrei. Der Entwurf kombiniert das sichtbare Heck mit dem Radstand und den Aussenmassen des GT3 RS aus dem Projekt. Die Front, die Felgen und die Sitzgeometrie sind Annahmen. Der Flügel steht höher als in der Vorlage. Lack und Glas verwenden eine errechnete, statische Spiegelung. Der Innenraum hat vereinfachte Sitze, Gurte, Lenkrad und Armaturenbrett.

## Karosserie

| Ansicht | Vorher | Nachher |
| --- | --- | --- |
| Hinten schräg | ![Hinten schräg Vorher](before-rear.jpg) | ![Hinten schräg Nachher](after-rear.jpg) |
| Vorne schräg | ![Vorne schräg Vorher](before-front.jpg) | ![Vorne schräg Nachher](after-front.jpg) |
| Seite | ![Seite Vorher](before-side.jpg) | ![Seite Nachher](after-side.jpg) |
| Verfolgerkamera | ![Verfolgerkamera Vorher](before-chase.jpg) | ![Verfolgerkamera Nachher](after-chase.jpg) |
| Heckansicht wie in der Vorlage | ![Heckansicht wie in der Vorlage Vorher](before-tail.jpg) | ![Heckansicht wie in der Vorlage Nachher](after-tail.jpg) |

## Computer

| Ansicht | Vorher | Nachher |
| --- | --- | --- |
| Low | ![Low Vorher](before-desktop-low.jpg) | ![Low Nachher](after-desktop-low.jpg) |
| Medium | ![Medium Vorher](before-desktop-medium.jpg) | ![Medium Nachher](after-desktop-medium.jpg) |
| High | ![High Vorher](before-desktop-high.jpg) | ![High Nachher](after-desktop-high.jpg) |

## Handy im Querformat

| Ansicht | Vorher | Nachher |
| --- | --- | --- |
| Low | ![Low Vorher](before-phone-low.jpg) | ![Low Nachher](after-phone-low.jpg) |
| Medium | ![Medium Vorher](before-phone-medium.jpg) | ![Medium Nachher](after-phone-medium.jpg) |
| High | ![High Vorher](before-phone-high.jpg) | ![High Nachher](after-phone-high.jpg) |

## Messfahrt

Letzter Vergleich auf Basis von `5cf27ad`, jeweils ein Durchlauf von `scripts/measure-stalls.cjs` mit `&car=gt3rs&season=summer`. 300 Renderaufrufe auf Low von km 13,000 bis 15,392 in 8-m-Schritten, Stöckalp, 200 × 120 CSS-Pixel. Chromium unter Linux mit SwiftShader und WebGL2. Der Testrechner blockiert direkte Dateiaufrufe. Ein temporärer Starter setzte den Pfad zu Chromium und lieferte dieselben Einzeldateien über die lokale Loopback-Adresse aus. Der Messcode blieb unverändert.

| Messwert während der Fahrt | Hauptbranch | Neuer Porsche |
| --- | ---: | ---: |
| Median | 3,6 ms | 2,2 ms |
| 95. Perzentil | 31,5 ms | 31,2 ms |
| Maximum | 4 745,6 ms | 4 856,1 ms |
| Neu verknüpfte WebGL-Programme | 0 | 0 |

Die Werte messen die Laufzeit des Renderaufrufs im Hauptthread. Sie enthalten mögliche Wartezeiten auf die Softwaregrafik. Einzelne Ausreisser sind lang und die Streuung zwischen Läufen ist hoch. Ein früheres Vergleichspaar auf `4fafa8e` ergab im Median 2,1 ms und 3,1 ms. Eine generelle Beschleunigung oder stabile 60 FPS auf einem Gerät lässt sich aus diesen Zahlen nicht ableiten.

Bei den anschliessenden erzwungenen Stufenwechseln gibt es weiterhin Wartezeiten. Beim ersten Wechsel auf High entstanden vorher 10, nachher 15 neue Programme, beim Rückwechsel auf Medium 3 bzw. 2. Der längste Stufenwechsel lag bei 15,95 s bzw. 17,32 s. Die Automatik bleibt innerhalb des gemeinsamen Low/Medium-Modells. Für die normale Fahrt zählt die Messung oben ausschliesslich neu verknüpfte Programme auf Low. Sie deckt keine vollständige Fahrt auf High, Ultra oder WebGPU ab.
