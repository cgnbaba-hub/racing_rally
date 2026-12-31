# Motoren anhören und abstimmen

Öffne im Spielpaket `Motoren.html` und starte einen der acht Player. Ein Wechsel stoppt die vorherige Hörprobe. Alle Beispiele dauern rund 9,5 Sekunden und laufen lokal. Sie enthalten ausschliesslich den Motor aus der Klangbank mit zugehörigem Antriebsstrang in der Verfolgerperspektive, ohne Reifen, Kollision oder Fahrtwind. Die Drehzahl folgt einem vorgegebenen Verlauf mit Hochschalten und Gaswegnehmen.

Für einen eigenen Export nach dem Spiel-Build im Projektordner ausführen.

```sh
node scripts/render-sounds.mjs
node scripts/compare-sounds.mjs
```

Die Einzeldateien liegen unter `dist/sounds/`, der Vergleich unter `dist/Motoren.html`. Die YouTube-Links öffnen nur auf Klick eine externe Seite. Sie dienen als mögliche Hörvergleiche. Der Ton der Videos war bei der Entwicklung nicht zugänglich. Es wurde kein Ton daraus extrahiert, eingebettet oder als gemessene Referenz verwendet.

## Unterschiede im Spiel

- Der GR Yaris Rally2 hat drei Zylinder, der Rally1 vier. Beide verwenden einen Turbo und einen drehzahlabhängigen Getriebeton.
- Beim Sport quattro S1 E2 ist der Fünfzylinder mit pulsierender Druckentlastung abgestimmt. Der Delta S4 kombiniert Kompressorgeräusch und Turbo.
- Das Pulsieren beim Impreza entsteht durch unterschiedlich lange modellierte Abgaswege. Beim Stratos sind Ansauggeräusch und zwei Abgasstränge des V6 ausgeprägt.
- Beim 911 GT3 RS nimmt der Ansauganteil mit steigender Drehzahl zu. Der Huayra kombiniert zwei Zylinderbänke mit Ladergeräuschen.
- Mit **C** wechselt die Perspektive. Auf der Haube ist die Ansaugung präsenter, im Cockpit sind die hohen Auspuffanteile gedämpft und das Getriebe ist deutlicher hörbar.

## Was die Tests aussagen

Die Pegel, Impulsfrequenzen, das Verhalten bei Lastwechseln und die Kameramischung sind technisch prüfbar. Resonanzen, Mischungsverhältnisse und Verzögerungen sind Schätzungen. Ähnlichkeit mit realen Fahrzeugen lässt sich aus diesen Tests nicht ableiten. Sie bleiben Annäherungen.

Zum Abgleich helfen eigene oder zur Nutzung freigegebene Aufnahmen mit Fahrzeugvariante, Mikrofonposition und möglichst bekannter Drehzahl. Ideal sind Leerlauf, gleichmässiges Beschleunigen im selben Gang und Gaswegnehmen ohne Sprache oder Musik. Für direkt abspielbare Schleifen gilt die [WAV-Konvention im README](README.md).

## Klangbank aus Motorzyklen

Alle acht Autos spielen keine berechneten Auspuffimpulse mehr, sondern kurze Stücke einer Klangbank. `scripts/engine-grains.py` verfolgt die Zündfrequenz in einem Klang, markiert jeden Motorzyklus (720 Grad) und speichert ausgewählte Abschnitte für Last und Schub. `src/audio/grains.js` überblendet im Spiel phasengleich zufällige Zyklen mit ähnlicher Drehzahl. Turbo, Getriebe, Fehlzündungen und Kameraperspektive kommen weiterhin aus `engine.js`. Bis die Klangbank geladen ist oder falls sie fehlt, läuft der berechnete Motor.

```sh
python3 scripts/engine-grains.py gt3rs 6 load:hochdrehen.mp3:1.4-3.3 coast:auslaufen.mp3:4.0-6.2
```

Danach in `voices.js` beim Fahrzeug `recorded` als Pegel setzen. Dasselbe Skript verarbeitet auch echte Aufnahmen. Gut sind 5 bis 15 Sekunden Hochdrehen unter Last, Gaswegnehmen und Leerlauf ohne Musik, Sprache und Wind.

Das Ausgangsmaterial ist KI-erzeugt (ElevenLabs Sound Effects v3). Wo es nicht bis zum Begrenzer oder zum Leerlauf reicht, wird es höher oder tiefer abgespielt, beim GT3 RS ab rund 7000/min. Beim Impreza führt die halbe Zündfrequenz, das ergibt das versetzte Boxer-Grollen. Wie nah der Klang am echten Fahrzeug liegt, ist nicht gemessen und nicht angehört.
