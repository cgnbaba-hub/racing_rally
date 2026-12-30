// Motorklang aus einem vereinfachten physikalischen Modell: Jeder Zylinder stösst beim Öffnen der
// Auslassventile einen Druckstoss aus. Die Stösse laufen durch Krümmer und Auspuffrohr, werden am
// offenen Ende reflektiert und erzeugen so die typischen Resonanzen. Dazu kommen Strömungsrauschen,
// Ansaugung, Turbolader, Kompressor, Getriebe und Fehlzündungen.
//
// WICHTIG: Die Klasse darf nichts ausserhalb von sich selbst verwenden. Ihr Quelltext wird für das
// AudioWorklet als Text übernommen (siehe worklet.js).
export class EngineSynth {
  constructor(voice, sampleRate, limiter) {
    this.voice = voice;
    this.rate = sampleRate;
    this.limiter = limiter;
    this.target = { rpm: 1000, load: 0, gear: 1, cut: false };
    this.rpm = 1000;
    this.load = 0;
    this.phase = 0;
    this.seed = 1;
    this.strength = voice.fire.map(() => 1);
    this.fired = voice.fire.map(() => false);
    this.size = 4096;
    this.cursor = 0;
    this.banks = voice.pipe.map((length) => ({
      // Schallweg hin und zurück bei rund 500 m/s im heissen Abgas.
      delay: Math.max(8, Math.round(((2 * length) / 500) * sampleRate)),
      incoming: new Float32Array(this.size),
      pipe: new Float32Array(this.size),
      damp: 0,
      last: 0,
    }));
    this.runner = voice.runner.map((ms) => Math.round((ms / 1000) * sampleRate));
    this.tone = voice.tone.map(([f, q, db]) => this.peak(f, q, db));
    this.intakeBand = this.band(420, 0.9);
    this.turboBand = this.band(5200, 1.6);
    this.lowpass = [0, 0];
    this.dc = [0, 0];
    this.spool = 0;
    this.release = 0;
    this.pop = 0;
    this.bang = 0;
    this.bangDecay = 0.99;
    this.wasLoaded = false;
    this.angles = { turbo: 0, gear: 0, blower: 0, flutter: 0 };
    this.level = 0;
  }

  random() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) | 0;
    return this.seed / 4294967296 + 0.5;
  }

  peak(frequency, q, db) {
    const a = 10 ** (db / 40);
    const w = (2 * Math.PI * frequency) / this.rate;
    const alpha = Math.sin(w) / (2 * q);
    const a0 = 1 + alpha / a;
    const c = -2 * Math.cos(w);
    return { b: [(1 + alpha * a) / a0, c / a0, (1 - alpha * a) / a0], a: [c / a0, (1 - alpha / a) / a0], z: [0, 0] };
  }

  band(frequency, q) {
    const w = (2 * Math.PI * frequency) / this.rate;
    const alpha = Math.sin(w) / (2 * q);
    const a0 = 1 + alpha;
    return { b: [alpha / a0, 0, -alpha / a0], a: [(-2 * Math.cos(w)) / a0, (1 - alpha) / a0], z: [0, 0] };
  }

  filter(f, x) {
    const y = f.b[0] * x + f.z[0];
    f.z[0] = f.b[1] * x - f.a[0] * y + f.z[1];
    f.z[1] = f.b[2] * x - f.a[1] * y;
    return y;
  }

  // Einmal pro Audioblock: langsame Zustände (Laderdrehzahl, Schubbetrieb).
  control(dt) {
    const { target, voice } = this;
    const loaded = target.load > 0.45;
    const rev = Math.min(1.1, this.rpm / this.limiter);
    if (this.wasLoaded && target.load < 0.2) {
      if (rev > 0.42) this.pop = voice.pops * (0.5 + 0.5 * rev);
      if (this.spool > 0.35) this.release = this.spool;
      this.wasLoaded = false;
    } else if (loaded) {
      this.wasLoaded = true;
      this.pop *= 0.5;
    }
    this.pop *= Math.exp(-dt / 0.75);
    this.release *= Math.exp(-dt / 0.22);
    const boost = target.load * Math.min(1, Math.max(0, rev * 1.7 - 0.25));
    this.spool += (boost - this.spool) * (1 - Math.exp(-dt / (boost > this.spool ? 0.38 : 0.7)));
  }

  process(out) {
    const { voice, target, banks, rate, size } = this;
    const mask = size - 1;
    const tau = 2 * Math.PI;
    this.control(out.length / rate);
    const limiting = target.rpm > this.limiter - 30;
    const load = target.cut ? 0 : target.load;
    const count = voice.fire.length;
    const perCylinder = 1.15 / Math.sqrt(count / 4);
    const smoothRpm = 1 - Math.exp(-1 / (0.018 * rate));
    const smoothLoad = 1 - Math.exp(-1 / (0.022 * rate));
    const teeth = 13 + 2.6 * Math.max(1, target.gear);
    const turboStep = (tau * (2100 + 8200 * this.spool)) / rate;
    const closing = 1 - Math.exp((-tau * voice.cutoff * (0.42 + 0.58 * this.load)) / rate);

    for (let i = 0; i < out.length; i++) {
      this.rpm += (target.rpm - this.rpm) * smoothRpm;
      this.load += (load - this.load) * smoothLoad;
      const n = this.cursor;
      const crank = this.rpm / 60 / rate;
      this.phase += crank / 2;
      if (this.phase >= 1) this.phase -= 1;
      const idle = this.rpm < 1500 ? 1 : 0;
      const power = 0.2 + 0.8 * this.load + 0.3 * idle;
      let flow = 0;

      for (let c = 0; c < count; c++) {
        let x = this.phase - voice.fire[c];
        if (x < 0) x += 1;
        if (x >= voice.pulse) {
          this.fired[c] = false;
          continue;
        }
        if (!this.fired[c]) {
          this.fired[c] = true;
          // Kein Arbeitsspiel gleicht dem anderen, im Schub und im Leerlauf noch weniger.
          const spread = 0.1 + 0.22 * (1 - this.load);
          this.strength[c] = 1 + (this.random() - 0.5) * 2 * spread;
          if (limiting && this.random() < 0.55) this.strength[c] = 0.12;
          if (this.pop > 0.05 && this.random() < this.pop * 0.42) {
            this.bang = 1.6 + this.random() * 2.2;
            this.bangDecay = Math.exp(-1 / ((0.004 + this.random() * 0.009) * rate));
          }
        }
        const t = x / voice.pulse;
        // Steiler Vorauslass, dann das Ausschieben durch den Kolben.
        const blow = Math.exp(-7 * t) * (1 - Math.exp(-42 * t));
        const push = Math.sin(Math.PI * t) ** 2;
        const p = (blow * 1.5 + push * 0.34) * power * this.strength[c] * perCylinder;
        flow += p;
        banks[voice.bank[c] % banks.length].incoming[(n + this.runner[c]) & mask] += p;
      }

      const white = this.random() * 2 - 1;
      let bang = 0;
      if (this.bang > 0.01) {
        bang = this.bang * (0.55 + 0.75 * white);
        this.bang *= this.bangDecay;
      }

      let exhaust = 0;
      for (const bank of banks) {
        const wave = bank.incoming[n & mask] + bang / banks.length;
        bank.incoming[n & mask] = 0;
        const returned = bank.pipe[(n - bank.delay) & mask];
        bank.damp += (returned - bank.damp) * 0.42;
        const inside = wave - 0.62 * bank.damp;
        bank.pipe[n & mask] = inside;
        // Am Rohrende wird vor allem die Druckänderung abgestrahlt.
        const change = inside - bank.last;
        bank.last = inside;
        exhaust += inside * 0.34 + change * 3.2;
      }
      // Turbulenz: Rauschen, das im Takt der Druckstösse atmet.
      exhaust += white * flow * flow * voice.rasp * 0.34;

      let y = Math.tanh(exhaust * voice.drive * 0.62);
      for (const tone of this.tone) y = this.filter(tone, y);
      this.lowpass[0] += (y - this.lowpass[0]) * closing;
      this.lowpass[1] += (this.lowpass[0] - this.lowpass[1]) * closing;
      y = this.lowpass[1] * 0.45;

      const suction = 0.4 + 0.6 * Math.sin(tau * this.phase * count);
      y += this.filter(this.intakeBand, white * 0.55 + suction * 0.5) * voice.intake * this.load * crank * rate * 0.0052;

      const angle = this.angles;
      if (voice.whine) {
        angle.gear += crank * teeth * tau;
        if (angle.gear > tau) angle.gear -= tau;
        const mesh = Math.sin(angle.gear) + 0.5 * Math.sin(2 * angle.gear) + 0.22 * Math.sin(3 * angle.gear);
        y += mesh * voice.whine * (0.012 + 0.03 * this.load) * Math.min(1, this.rpm / 5000);
      }
      if (voice.blower) {
        angle.blower += crank * 11.5 * tau;
        if (angle.blower > tau) angle.blower -= tau;
        y += (Math.sin(angle.blower) + 0.45 * Math.sin(2 * angle.blower)) * voice.blower * (0.008 + 0.034 * this.load);
      }
      if (voice.turbo) {
        angle.turbo += turboStep * (1 + 0.004 * white);
        if (angle.turbo > tau) angle.turbo -= tau;
        const hiss = this.filter(this.turboBand, white);
        y += voice.turbo * this.spool * this.spool * (0.016 * Math.sin(angle.turbo) + 0.05 * hiss);
        if (this.release > 0.02) {
          // Verdichterpumpen: das "Stu-tu-tu" beim Gaswegnehmen.
          angle.flutter += (tau * (17 + 14 * this.release)) / rate;
          const gate = 1 - voice.surge * (0.5 + 0.5 * Math.cos(angle.flutter));
          y += hiss * this.release * gate * voice.turbo * 0.34;
        } else angle.flutter = 0;
      }

      this.dc[0] = y - this.dc[1] + 0.996 * this.dc[0];
      this.dc[1] = y;
      out[i] = Math.tanh(this.dc[0] * voice.gain * 1.1);
      this.cursor = (n + 1) & mask;
    }
  }
}
