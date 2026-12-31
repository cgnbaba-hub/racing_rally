# Arbeitspakete und Übergabe

## Abschluss jedes Pakets

1. Zuerst den aktuellen GitHub-Stand abrufen und offene Änderungen anderer Bearbeiter sichern. Den Zielbranch auf GitHub prüfen. Bei der Übergabe war `claude/dreamy-thompson-0o2f0w` der einzige Remote-Branch. Ein lokales `main` enthielt eine getrennte Entwicklungsgeschichte.
2. Ziel, betroffene Dateien, Schnittstellen und Abnahmekriterien festlegen. Kleine Aufgaben an fokussierte Subagents geben, die Ergebnisse zentral prüfen. Für Routinen ein günstiges geeignetes Modell einsetzen, für Architektur, Physikkern und Review bei Bedarf ein stärkeres.
3. Vor Abschluss die betroffenen Projektunterlagen aktualisieren. Festhalten, was funktioniert, was geschätzt oder ein Platzhalter ist und welche Tests fehlen. Code, Kommentare und Commit-Meldungen auf Englisch, Projektdokumentation auf Deutsch.
4. Vor **jedem Commit** `npm run build` und `npm test` erfolgreich ausführen. Bei Änderungen am Export zusätzlich `npm run offline` prüfen. Nur zugehörige Dateien aufnehmen. Rohdaten, private Medien und generierte Builds bleiben lokal.
5. Jedes abgeschlossene Arbeitspaket separat committen und **sofort auf GitHub pushen**. Bei Arbeit per Pull Request den zugehörigen Branch aktualisieren. Keine fremden Änderungen überschreiben, kein Force-Push. Den veröffentlichten Commit mit dem lokalen Stand abgleichen. Bei blockiertem Push den Grund und die lokale Commit-ID melden.
6. Im Statusbericht den GitHub-Link, die Testergebnisse und die offenen Abnahmen angeben. Ein lokaler Commit allein schliesst die Übergabe nicht ab.

## Abhängigkeiten und Abnahme

| Paket | Baut auf | Ergebnis und Prüfung |
| --- | --- | --- |
| WP0 Projektbasis | – | Vite, Versionsbindung, Build und Tests aus einem sauberen Checkout |
| WP6 Fahrzeugdaten und Modelle | WP0 | Spezifikationen, Schätzwerte, Abmessungen, GLB-Prüfung und Ersatzmodelle |
| WP1 Physik | WP0, WP6 | Antrieb, Fahrwerk und Radkräfte bei 120 Hz. Beschleunigung, Bremsen, Kreisfahrt und Drift vergleichen |
| WP2 Eingabe und Kameras | WP1 | Pfeiltasten, Gamepad, Kalibrierung, Trennen und drei Perspektiven im Fahrtest |
| WP3 Geodaten | WP0 | Prüfsummen, zusammenhängende OSM-Route, Höhenprofil und Kachelgrenzen |
| WP4 Etappe | WP1, WP3 | Strasse, Kollisionen und sechs Wegpunkte von Kerns bis Tannensee ohne Bergung |
| WP5 Jahreszeiten und Beläge | WP3, WP4 | Sechs Beläge, Reifenfaktoren, Telemetrie, Spuren und Partikel |
| WP7 Ton | WP1, WP5, WP6 | Drehzahlwechsel, Last, Schub und Reifengeräusch prüfen, Aufnahmen gegenhören |
| WP8 Modi | WP1, WP4 | Sprint, fünf Etappensektoren, Bestzeit, Ghost, Drift und Komboabbruch |
| WP9 Grafik | WP4, WP5 | Grafikstufen und lange Einzelbilder auf beiden Grafikpfaden messen |
| WP10 Oberfläche | WP2, WP6–9 | Setup, HUD, Radtelemetrie und Quellen im Offline-Build prüfen |
| WP11 Abnahme | alle | Regressionen laufend prüfen, längere Fahrten auf der Zielhardware protokollieren |

Die frühe Fahrzeugdefinition und der Übungsplatz ermöglichten Physiktests vor dem Streckenbau. Die letzte Abnahme bleibt auf der Zielhardware offen. Der [Fahrplan](ROADMAP.md) trennt erledigte Prüfungen und noch ausstehende Arbeiten.
