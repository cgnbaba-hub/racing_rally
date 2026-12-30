# Racing Rally · Melchsee-Frutt

Rallye im Browser auf der Strecke Kerns – Stöckalp – Melchsee-Frutt – Tannensee, im Winter und im Sommer. Three.js (WebGPU, sonst WebGL2) und Rapier, reines JavaScript.

```bash
npm install
npm run dev       # Entwicklung
npm test          # Physik, Eingabe, Klang, Grafikautomatik
npm run offline   # dist/offline/Racing-Rally.html, läuft per Doppelklick ohne Server
```

## Aufbau

| Pfad | Inhalt |
| --- | --- |
| `src/vehicle.js`, `src/tyre.js` | Fahrphysik mit 120 Schritten pro Sekunde, Antrieb, Fahrhilfen, Reifenmodell |
| `src/stage.js`, `src/seasons.js` | Strecke, Beläge und Reifen je Jahreszeit |
| `src/input.js`, `src/switchPro.js` | Tastatur, Gamepad, Einlernen der Lenkung, direkter Zugriff auf den Switch Pro |
| `src/audio/` | Motorklang: `engine.js` rechnet, `voices.js` beschreibt die Motoren |
| `src/cars/` | Fahrzeugdaten und Modelle |
| `src/world/`, `src/view.js` | Landschaft, Kamera, Effekte |
| `src/quality.js`, `src/stalls.js` | Grafikstufen, Protokoll der Hänger |
| `scripts/` | Offline-Datei, Hörproben, Hänger-Messung, Sommertexturen |

Adressparameter: `season` (winter, summer), `car`, `start`, `mode`, `surface`, `debug`.

## Eigene Aufnahmen und Modelle

- `assets/audio/<Fahrzeug>/load_1000.wav` bis `load_8000.wav` und `coast_1000.wav` bis `coast_8000.wav` ersetzen die Synthese. Es braucht je mindestens eine Datei, saubere Schleifen bei konstanter Drehzahl.
- `assets/vehicles/<Fahrzeug>/model.glb` ersetzt das eingebaute Modell.

Stand der Arbeit und offene Punkte: [STATUS.md](STATUS.md). Quellen und Rechte: [ATTRIBUTION.md](ATTRIBUTION.md).
