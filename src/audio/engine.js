// Each exhaust valve releases a shaped pressure pulse into its runner and tailpipe.
// Turbulence, intake pressure, drivetrain noise, and induction form separate layers.
// The worklet serializes this class into a Blob, so it must have no external dependencies.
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
    // Lookup the continuous exhaust pulse instead of evaluating three transcendental
    // functions per active cylinder per sample. The last entry is exactly zero.
    this.pulse = Float32Array.from({ length: 257 }, (_, i) => {
      if (i === 256) return 0;
      const t = i / 256;
      const blowdown = Math.exp(-7 * t) * (1 - Math.exp(-27 * t)) ** 2;
      const displacement = Math.sin(Math.PI * t) ** 2;
      return 1.7 * blowdown + 0.37 * displacement;
    });
    this.size = 4096;
    this.cursor = 0;
    this.banks = voice.pipe.map((length) => ({
      // Round trip at roughly 500 m/s in hot exhaust gas.
      delay: Math.max(8, Math.round(((2 * length) / 500) * sampleRate)),
      incoming: new Float32Array(this.size),
      pipe: new Float32Array(this.size),
      damp: 0,
      last: 0,
    }));
    this.runner = voice.runner.map((ms) => Math.round((ms / 1000) * sampleRate));
    this.tone = voice.tone.map(([f, q, db]) => this.peak(f, q, db));
    this.intakeBand = this.band(voice.intakeHz, 0.95);
    this.exhaustAir = this.band(1450, 0.68);
    this.turboBand = voice.turbo ? this.band(voice.airHz, 0.76) : null;
    this.cabinBody = this.peak(180, 0.85, 4);
    this.lowpass = [0, 0];
    this.dc = [0, 0];
    this.cabin = 0;
    this.hood = 0;
    this.cabinLowpass = 0;
    this.cabinIntake = 0;
    this.spool = 0;
    this.release = 0;
    this.tipIn = 0;
    this.overrun = 0;
    this.bang = 0;
    this.bangRing = 0;
    this.bangHoldoff = 0;
    this.wasLoaded = false;
    this.wasCut = false;
    this.grains = null;
    this.angles = { turbo: 0, gear: 0, blower: 0, flutter: 0 };
  }

  // Recorded engine cycles replace the computed exhaust. Turbo, gears and bangs stay computed.
  useGrains(grains) {
    this.grains = grains;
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

  decay(seconds) {
    return Math.exp(-1 / (seconds * this.rate));
  }

  // Update envelopes once per render block. A brief ignition cut on an upshift
  // cracks through the exhaust, while a lift can release compressor pressure.
  control(dt) {
    const { target, voice } = this;
    const pedal = target.load;
    const rev = Math.min(1.1, this.rpm / this.limiter);
    if (this.wasLoaded && pedal < 0.24 && !target.cut) {
      if (rev > 0.34) this.overrun = voice.pops * rev;
      if (this.spool > 0.28) {
        this.release = this.spool * voice.turbo;
        this.angles.flutter = 0;
      }
      this.wasLoaded = false;
    }
    if (!target.cut && pedal > 0.52 && !this.wasLoaded) {
      this.tipIn = pedal - this.load;
      this.wasLoaded = true;
    }
    if (target.cut && !this.wasCut) {
      if (this.load > 0.3 && rev > 0.48) this.bang = voice.pops * (0.15 + 0.6 * rev);
      if (pedal < 0.24) this.wasLoaded = false;
    }
    this.wasCut = target.cut;
    const boost = pedal * Math.min(1, Math.max(0, rev * 1.85 - 0.32));
    this.spool += (boost - this.spool) * (1 - Math.exp(-dt / (boost > this.spool ? 0.31 : 0.43)));
    this.overrun *= Math.exp(-dt / (pedal > 0.45 ? 0.04 : 0.31));
    this.release *= Math.exp(-dt / (pedal > 0.45 ? 0.035 : 0.16));
    this.tipIn *= Math.exp(-dt / 0.09);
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
    const smoothRpm = 1 - this.decay(0.018);
    const smoothLoad = 1 - this.decay(target.cut ? 0.006 : 0.024);
    const smoothCamera = 1 - this.decay(0.085);
    const cabinTarget = Number(target.camera === 2);
    const hoodTarget = Number(target.camera === 1);
    const teeth = 13 + 2.6 * Math.max(1, target.gear);
    const turboStep = (tau * (1320 + 4050 * this.spool)) / rate;
    const closing = 1 - Math.exp((-tau * voice.cutoff * (0.43 + 0.57 * this.load)) / rate);
    const cabinClosing = 1 - Math.exp((-tau * 1450) / rate);
    const bangDecay = this.decay(0.005);
    const bangRingDecay = this.decay(0.018);
    const sampleSeconds = 1 / rate;
    const pulseIndex = 256 / voice.pulse;

    for (let i = 0; i < out.length; i++) {
      this.rpm += (target.rpm - this.rpm) * smoothRpm;
      this.load += (load - this.load) * smoothLoad;
      this.cabin += (cabinTarget - this.cabin) * smoothCamera;
      this.hood += (hoodTarget - this.hood) * smoothCamera;
      this.bangHoldoff = Math.max(0, this.bangHoldoff - sampleSeconds);
      const n = this.cursor;
      const crank = this.rpm / 60 / rate;
      this.phase += crank / 2;
      if (this.phase >= 1) this.phase -= 1;
      const idle = Math.max(0, Math.min(1, (1600 - this.rpm) / 600));
      const power = (0.19 + 0.81 * this.load + 0.21 * idle) * (target.cut ? 0.73 : 1);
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
          // Small variations in cylinder filling become more audible off throttle.
          const spread = 0.052 + 0.13 * (1 - this.load) + 0.055 * idle;
          this.strength[c] = 1 + (this.random() - 0.5) * 2 * spread;
          if (limiting && load > 0.25 && this.random() < 0.48) this.strength[c] *= 0.16;
          if (this.bangHoldoff === 0 && this.overrun > 0.045 && this.random() < this.overrun * 0.18) {
            this.bang = this.overrun * (0.9 + this.random() * 1.7);
            this.bangHoldoff = 0.038 + 0.045 * this.random();
          }
        }
        const position = x * pulseIndex;
        const index = position | 0;
        const shape = this.pulse[index] + (this.pulse[index + 1] - this.pulse[index]) * (position - index);
        const pressure = shape * power * this.strength[c] * perCylinder;
        flow += pressure;
        banks[voice.bank[c]].incoming[(n + this.runner[c]) & mask] += pressure;
      }

      const white = this.random() * 2 - 1;
      const rev = Math.min(1.1, this.rpm / this.limiter);
      this.bangRing += (this.bang - this.bangRing) * (1 - bangRingDecay);
      const bang = 0.68 * (this.bang - this.bangRing) + this.bang * white * 0.43;
      this.bang *= bangDecay;

      let exhaust = 0;
      if (this.grains) {
        const level = (0.34 + 0.66 * this.load) * (0.5 + 0.5 * rev) + 0.12 * idle;
        const stutter = limiting && load > 0.25 ? this.strength[0] : 1;
        exhaust = this.grains.next(this.phase, crank / 2, this.rpm, this.load) * level * stutter * voice.recorded + bang * 0.5;
      } else for (const bank of banks) {
        const wave = bank.incoming[n] + bang / banks.length;
        bank.incoming[n] = 0;
        const returned = bank.pipe[(n - bank.delay) & mask];
        bank.damp += (returned - bank.damp) * 0.27;
        const inside = wave - voice.reflection * bank.damp;
        bank.pipe[n] = inside;
        const change = inside - bank.last;
        bank.last = inside;
        exhaust += inside * 0.52 + change * 1.65;
      }
      if (!this.grains) exhaust += this.filter(this.exhaustAir, white) * flow * voice.rasp * (0.28 + 0.26 * this.load);

      let y = 0;
      if (!this.grains) {
        y = Math.tanh(exhaust * voice.drive * 0.52);
        for (const tone of this.tone) y = this.filter(tone, y);
        this.lowpass[0] += (y - this.lowpass[0]) * closing;
        this.lowpass[1] += (this.lowpass[0] - this.lowpass[1]) * closing;
        exhaust = this.lowpass[1] * 0.55;
      }

      let induction = this.filter(this.intakeBand, flow * (0.9 + 0.28 * white) + white * 0.15)
        * voice.intake * (0.06 + 0.24 * rev * rev) * (this.load + 0.65 * Math.max(0, this.tipIn));
      // The recording already contains most of the intake noise.
      if (this.grains) induction *= 0.3;
      let transmission = 0;
      const angle = this.angles;
      if (voice.whine) {
        angle.gear += crank * teeth * tau * (1 + 0.0035 * white);
        if (angle.gear > tau) angle.gear -= tau;
        const mesh = Math.sin(angle.gear) + 0.29 * Math.sin(2 * angle.gear);
        transmission += mesh * voice.whine * (0.004 + 0.022 * this.load) * Math.min(1, this.rpm / 4900);
      }
      if (voice.blower) {
        angle.blower += crank * 11.5 * tau;
        if (angle.blower > tau) angle.blower -= tau;
        transmission += (Math.sin(angle.blower) + 0.24 * Math.sin(2 * angle.blower)) * voice.blower * (0.006 + 0.029 * this.load);
      }
      if (voice.turbo) {
        angle.turbo += turboStep * (1 + 0.046 * white);
        if (angle.turbo > tau) angle.turbo -= tau;
        const hiss = this.filter(this.turboBand, white);
        induction += voice.turbo * this.spool * this.spool * (0.006 * Math.sin(angle.turbo) + 0.068 * hiss);
        if (this.release > 0.014) {
          angle.flutter += (tau * (15 + 11 * this.release)) / rate;
          const gate = 1 - voice.surge * (0.5 - 0.5 * Math.cos(angle.flutter));
          induction += hiss * this.release * gate * (0.19 + 0.15 * voice.surge);
        }
      }

      // Pure computed tones stand out against recorded material.
      if (this.grains) transmission *= 0.35;
      this.cabinLowpass += (exhaust - this.cabinLowpass) * cabinClosing;
      this.cabinIntake += (induction - this.cabinIntake) * cabinClosing;
      const cabinExhaust = this.filter(this.cabinBody, this.cabinLowpass) * 0.64;
      y = exhaust + this.cabin * (cabinExhaust - exhaust) - this.hood * exhaust * 0.22;
      y += induction * (1 - 0.46 * this.cabin + 0.76 * this.hood) + 0.8 * this.cabin * this.cabinIntake;
      y += transmission * (0.68 + 1.2 * this.cabin + 0.25 * this.hood);
      this.dc[0] = y - this.dc[1] + 0.996 * this.dc[0];
      this.dc[1] = y;
      out[i] = Math.tanh(this.dc[0] * voice.gain * 1.05);
      this.cursor = (n + 1) & mask;
    }
  }
}
