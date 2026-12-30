// Merkt sich Hänger, damit man sie nach der Fahrt in der Telemetrie nachlesen kann.
const LIMIT = 0.25;

export class StallLog {
  count = 0;
  longest = 0;
  last = null;

  // delta: Zeit seit dem letzten Bild, work: Rechenzeit des Spiels im letzten Bild (beides in Sekunden).
  frame(delta, work, info) {
    if (delta < LIMIT || delta > 30) return;
    this.count++;
    this.longest = Math.max(this.longest, delta);
    // Rechnet das Spiel selbst kaum, wartet das Bild auf Browser oder Grafikkarte.
    this.last = { delta, cause: work > delta / 2 ? 'Spiel' : 'Browser/Grafik', info };
  }

  get text() {
    if (!this.last) return 'Keine Hänger über 0,25 s';
    const s = (value) => value.toFixed(1).replace('.', ',') + ' s';
    const { delta, cause, info } = this.last;
    return `${this.count} Hänger · längster ${s(this.longest)} · zuletzt ${s(delta)} (${cause}) ${info}`;
  }
}
