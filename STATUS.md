# Stand

## Herkunft des Codes

Der ursprüngliche Quellcode lag nicht vor. Er wurde aus der fertigen `Racing-Rally.html` zurückgewonnen. `main.js`, `view.js`, `run.js`, `world/world.js`, `world/stageWorld.js` und `cars/models.js` tragen deshalb noch kurze, maschinell erzeugte Variablennamen. Physik, Strecke, Eingabe, Grafikautomatik und Klang sind neu geschrieben.

## Erledigt

- **Lenkung:** automatische Mitte und Reichweite, beide Sticks, Steuerkreuz, Einlernen beliebiger Achsen, direkter Zugriff über WebHID. Lenken im Stand am Berg.
- **Hänger:** Die Automatik wechselte während der Fahrt auf High und kompilierte dabei 12 Shader. Sie bleibt jetzt bei Low oder Medium. Feine Geländekacheln entstehen verteilt über mehrere Bilder. Hänger über 0,25 s stehen in der Telemetrie.
- **Sommer:** Asphalt und Schotter, andere Reifen, eigene Landschaft, Staub.
- **Fahrzeuge:** GR Yaris Rally1, Audi S1 E2, Delta S4, Impreza WRC '97 und Stratos kommen hinzu.
- **Fahrgefühl:** ESP und Traktionskontrolle lassen Drifts zu, Lenkhilfe, schnellerer Start.
- **Klang:** berechneter Motorklang je Fahrzeug mit Turbo, Fehlzündungen und Getriebe.

## Nicht am echten Gerät geprüft

- Switch Pro über Bluetooth am Mac, besonders die direkte Verbindung.
- Hänger unter WebGPU am Mac. Gemessen wurde nur mit Software-Rendering unter WebGL2.
- Klang nach Gehör. Geprüft sind Spektrum, Zündfrequenz und Pegel.

## Offen

- Klang an eine Referenzaufnahme angleichen.
- Manuelles Schalten.
- Fahrzeugwechsel ohne Neuladen der Seite.
- Grafik: Fahrzeugmodelle, Vegetation, Felsen.
- Zurückgewonnene Dateien lesbar umbenennen oder mit dem Originalquellcode zusammenführen.

Bestzeiten aus der alten Version gelten nicht mehr, weil sich die Fahrphysik geändert hat.
