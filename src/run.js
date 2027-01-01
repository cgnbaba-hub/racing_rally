import { Quaternion, Vector3 } from 'three/webgpu';
export const STEP = 1 / 120;
export const FixedClock = class {
  remainder = 0;
  advance(e, t) {
    for (this.remainder += Math.min(0.1, Math.max(0, e)); this.remainder + 1e-12 >= STEP;) {
      t();
      this.remainder = Math.max(0, this.remainder - STEP);
    }
    return this.remainder / STEP;
  }
};
export const RunStore = class {
  connection;
  async best(e, t) {
    this.connection ??= new Promise((e, t) => {
      let n = indexedDB.open(`rally.runs`, 1);
      n.onupgradeneeded = () => n.result.createObjectStore(`runs`);
      n.onsuccess = () => e(n.result);
      n.onerror = () => t(n.error);
    });
    let n = await this.connection;
    return new Promise((r, i) => {
      let a = n.transaction(`runs`, t ? `readwrite` : `readonly`);
      let o = a.objectStore(`runs`);
      let s = o.get(e);
      let c;
      s.onsuccess = () => {
        let n = s.result;
        if (n && n.ticks > 0 && n.poses instanceof Float32Array && Array.isArray(n.splits)) {
          c = n;
        }
        if (t && (!c || t.ticks < c.ticks)) {
          c = t;
          o.put(c, e);
        }
      };
      a.oncomplete = () => r(c);
      a.onabort = () => i(a.error);
    });
  }
};
export const MODES = {
  free: `Freies Fahren`,
  time: `Zeitfahren`,
  drift: `Drift`,
};
export function formatTicks(e) {
  let t = Math.round(e * STEP * 1000);
  return `${[Math.floor(t / 60000), Math.floor(t / 1000) % 60].map((e) => String(e).padStart(2, `0`)).join(`:`)},${String(t % 1000).padStart(3, `0`)}`;
}
export const POSE_TICKS = 12;
export const ghostPosition = new Vector3();
export const ghostRotation = new Quaternion();
export const DriftScore = class {
  points = 0;
  combo = 1;
  duration = 0;
  gap = 0;
  step(e, t, n, r) {
    let i = (Math.abs(n) * 180) / Math.PI;
    if (r) {
      this.duration = this.gap = 0;
      this.combo = 1;
    } else if (e >= 5 && t > 2 && i >= 10 && i <= 70) {
      this.duration += STEP;
      this.gap = 0;
      this.combo = Math.min(5, 1 + Math.floor(this.duration / 2));
      this.points += Math.min(i, 50) * e * STEP * this.combo * 0.18;
    } else if ((this.gap += 0.008333333333333333) > 0.75) {
      this.duration = 0;
      this.combo = 1;
    }
  }
};
export const Run = class {
  mode;
  start;
  gates;
  records;
  drift = new DriftScore();
  ticks = 0;
  splits = [];
  finished = false;
  invalid = false;
  delayed = false;
  best;
  showGhost = true;
  newBest = false;
  offline = false;
  poses = [];
  key = ``;
  memory = new Map();
  lastGate = 0;
  constructor(e, t, n = new RunStore()) {
    this.mode = e;
    this.start = t.distance;
    this.records = n;
    this.gates = t.stage
      ? t.stage.checkpoints.filter((e) => e.distance > this.start)
      : [100, 200, 400].map((e) => ({
          distance: e,
          name: `${e} m`,
        }));
    this.configure(t);
  }
  configure(e) {
    if (this.mode !== `time` || this.finished) {
      return;
    }
    let t = e.assists;
    let n = [
      `v2`,
      e.season,
      e.id,
      this.start,
      e.stage?.length ?? 400,
      e.override ?? (e.stage ? `profile` : e.surface),
      +t.abs,
      +t.esp,
      +t.tc,
      t.difficulty,
      ...(e.control ? [e.control] : []),
    ].join(`/`);
    if (this.key !== n) {
      if (this.ticks) {
        this.invalid = true;
      } else {
        this.key = n;
        this.best = this.memory.get(n);
        this.records
          .best(n)
          .then((e) => {
            if (n === this.key && e && (!this.best || e.ticks < this.best.ticks)) {
              this.best = e;
            }
          })
          .catch(() => {
            this.offline = true;
          });
      }
    }
  }
  reset(e) {
    e.reset(this.mode === `time` || this.finished ? this.start : e.distance);
    this.ticks = this.lastGate = 0;
    this.finished = this.invalid = this.delayed = this.newBest = false;
    this.splits = [];
    this.poses = [];
    this.drift = new DriftScore();
    this.configure(e);
  }
  record(e) {
    let t = e.position;
    let n = e.rotation;
    this.poses.push(t.x, t.y, t.z, n.x, n.y, n.z, n.w);
  }
  save() {
    if (this.invalid || (this.best && this.ticks >= this.best.ticks)) {
      return;
    }
    let e = {
      ticks: this.ticks,
      splits: this.splits.slice(),
      poses: new Float32Array(this.poses),
    };
    this.newBest = true;
    this.best = e;
    let t = this.key;
    this.memory.set(t, e);
    this.records
      .best(t, e)
      .then((n) => {
        if (n) {
          this.memory.set(t, n);
          if (this.key === t && this.best === e) {
            this.best = n;
            if (n.ticks < e.ticks) {
              this.newBest = false;
            }
          }
        }
      })
      .catch(() => {
        this.offline = true;
      });
  }
  step(e, t) {
    if (this.finished) {
      return;
    }
    let n = this.mode === `time`;
    if (n && !this.ticks) {
      if (t.throttle < 0.01) {
        return;
      }
      this.configure(e);
      this.record(e);
    }
    let r = e.resets;
    e.step(t);
    let i = e.resets !== r;
    this.finished = e.finished;
    if (this.mode === `drift`) {
      this.drift.step(e.speed, e.forwardSpeed, e.drift, e.impact > 0 || i);
    }
    if (!n) {
      return;
    }
    this.ticks++;
    this.invalid ||= i;
    let a = e.stage ? e.distance : -e.position.z;
    let o = this.gates[this.splits.length];
    if (o && a >= o.distance) {
      this.splits.push(this.ticks - this.lastGate);
      this.lastGate = this.ticks;
      if (this.splits.length === this.gates.length) {
        this.finished = true;
      }
    }
    this.invalid ||= this.ticks > 7200 / STEP;
    if (!this.invalid && (this.finished || this.ticks % POSE_TICKS === 0)) {
      this.record(e);
    }
    if (this.finished) {
      this.invalid ||= this.splits.length !== this.gates.length;
      this.save();
    }
  }
};
