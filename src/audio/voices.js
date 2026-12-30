// Klangcharakter der Motoren. Zündfolge, Bankaufteilung und Aufladung entsprechen der Bauart,
// Rohrlängen, Resonanzen und Pegel sind nach Gehör und Spektrum gewählt.
//
// fire:    Auslasszeitpunkte im Arbeitsspiel (0..1 = 720° Kurbelwinkel)
// bank:    Auspuffstrang je Zylinder
// runner:  Laufzeit im Krümmer in ms. Ungleich lange Rohre machen den Klang "ungerade" (Boxer, Fünfzylinder).
// pipe:    Länge der Auspuffanlage in m
// tone:    Resonanzen [Hz, Güte, dB]
// pops:    Fehlzündungen beim Gaswegnehmen (Anti-Lag), whine: gerade verzahntes Getriebe
const even = (count) => Array.from({ length: count }, (_, i) => i / count);

export const VOICES = {
  yaris: {
    fire: even(3), bank: [0, 0, 0], runner: [0, 0.5, 0.9], pipe: [2.3],
    pulse: 0.17, rasp: 0.85, drive: 1.7, intake: 0.35, tone: [[165, 1.1, 5], [640, 1.4, 4], [2300, 1.2, 3]],
    cutoff: 6800, turbo: 0.7, surge: 0.35, pops: 0.85, whine: 0.6, blower: 0, gain: 1.2,
  },
  yaris1: {
    fire: even(4), bank: [0, 0, 0, 0], runner: [0, 0.35, 0.3, 0.75], pipe: [2.0],
    pulse: 0.16, rasp: 1, drive: 2, intake: 0.35, tone: [[190, 1.1, 5], [820, 1.3, 5], [2700, 1.2, 4]],
    cutoff: 7600, turbo: 0.6, surge: 0.3, pops: 1, whine: 0.75, blower: 0, gain: 1,
  },
  s1e2: {
    fire: even(5), bank: [0, 0, 0, 0, 0], runner: [0, 0.7, 1.5, 0.4, 1.1], pipe: [1.7],
    pulse: 0.15, rasp: 0.95, drive: 2.1, intake: 0.5, tone: [[230, 1.2, 6], [560, 1.6, 5], [1750, 1.3, 5]],
    cutoff: 7400, turbo: 1, surge: 1, pops: 0.8, whine: 0.45, blower: 0, gain: 1.05,
  },
  deltas4: {
    fire: even(4), bank: [0, 0, 0, 0], runner: [0, 0.4, 0.4, 0.8], pipe: [1.2],
    pulse: 0.16, rasp: 0.9, drive: 1.9, intake: 0.55, tone: [[210, 1.2, 5], [980, 1.4, 5], [2100, 1.3, 3]],
    cutoff: 7200, turbo: 0.75, surge: 0.8, pops: 0.6, whine: 0.5, blower: 0.8, gain: 1.1,
  },
  impreza: {
    fire: even(4), bank: [0, 1, 0, 1], runner: [0, 4.2, 0.5, 5.1], pipe: [2.9],
    pulse: 0.2, rasp: 0.65, drive: 1.6, intake: 0.35, tone: [[95, 1.1, 6], [310, 1.3, 5], [1250, 1.2, 2]],
    cutoff: 5200, turbo: 0.6, surge: 0.5, pops: 0.7, whine: 0.5, blower: 0, gain: 1.35,
  },
  stratos: {
    fire: even(6), bank: [0, 1, 0, 1, 0, 1], runner: [0, 0.3, 0.5, 0.8, 0.2, 0.6], pipe: [1.3, 1.45],
    pulse: 0.14, rasp: 0.6, drive: 1.5, intake: 1, tone: [[270, 1.2, 5], [900, 1.5, 5], [2500, 1.3, 4]],
    cutoff: 8200, turbo: 0, surge: 0, pops: 0.35, whine: 0.35, blower: 0, gain: 0.95,
  },
  gt3rs: {
    fire: even(6), bank: [0, 1, 0, 1, 0, 1], runner: [0, 0.15, 0.25, 0.4, 0.1, 0.3], pipe: [2.0, 2.1],
    pulse: 0.13, rasp: 0.6, drive: 1.6, intake: 0.85, tone: [[330, 1.1, 5], [1250, 1.5, 6], [3300, 1.4, 5]],
    cutoff: 9500, turbo: 0, surge: 0, pops: 0.25, whine: 0.12, blower: 0, gain: 0.85,
  },
  huayra: {
    fire: even(12), bank: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1],
    runner: [0, 0.2, 0.3, 0.5, 0.15, 0.4, 0.1, 0.35, 0.25, 0.45, 0.05, 0.3], pipe: [2.6, 2.7],
    pulse: 0.16, rasp: 0.5, drive: 1.4, intake: 0.4, tone: [[120, 1, 5], [420, 1.2, 4], [1500, 1.2, 2]],
    cutoff: 5600, turbo: 1, surge: 0.9, pops: 0.15, whine: 0.08, blower: 0, gain: 1.65,
  },
};
