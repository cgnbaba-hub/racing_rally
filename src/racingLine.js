import { SPACING, gripAt } from './roadLine.js';
import { clamp } from './tyre.js';

// Share of the grip that the line asks for in bends and under braking.
export const PACES = {
  calm: { name: 'Ruhig', corner: 0.7, brake: 0.6, late: 0.06 },
  fast: { name: 'Schnell', corner: 0.8, brake: 0.8, late: 0.14 },
  race: { name: 'Am Limit', corner: 0.88, brake: 0.95, late: 0.2 },
};

// Finds the smoothest path between the edges of the road: outside, inside, outside.
// Points need x, z and the side direction (−tz, tx). Returns metres right of the centre.
export function smoothest(points, margin) {
  const n = points.length;
  const shift = new Float64Array(n);
  if (n < 5) return shift;
  const room = points.map(({ width, room: wide = width }) => Math.max(0, wide / 2 - margin));
  // Coarse steps first: long bends need points far apart to settle quickly.
  for (const step of [8, 4, 2, 1]) {
    const picks = [];
    for (let i = 0; i < n; i += step) picks.push(i);
    if (picks.at(-1) !== n - 1) picks.push(n - 1);
    const px = (i) => points[i].x - points[i].tz * shift[i];
    const pz = (i) => points[i].z + points[i].tx * shift[i];
    for (let pass = 0; pass < (step === 1 ? 24 : 50); pass++)
      for (let c = 1; c < picks.length - 1; c++) {
        const at = (o) => picks[clamp(c + o, 0, picks.length - 1)];
        const [a, b, i, d, e] = [at(-2), at(-1), at(0), at(1), at(2)];
        // Minimum of the squared second differences with respect to this point.
        const x = (4 * (px(b) + px(d)) - px(a) - px(e)) / 6;
        const z = (4 * (pz(b) + pz(d)) - pz(a) - pz(e)) / 6;
        const p = points[i];
        shift[i] = clamp(-(x - p.x) * p.tz + (z - p.z) * p.tx, -room[i], room[i]);
      }
    for (let c = 1; c < picks.length; c++) {
      const from = picks[c - 1];
      const to = picks[c];
      for (let i = from + 1; i < to; i++) shift[i] = shift[from] + ((shift[to] - shift[from]) * (i - from)) / (to - from);
    }
  }
  return shift;
}

// The ideal line along a road: where to drive and how fast a car can be there.
export class RacingLine {
  constructor(points, margin = 1.25) {
    this.road = points;
    const shift = smoothest(points, margin);
    this.points = points.map((p, i) => ({
      ...p, shift: shift[i], x: p.x - p.tz * shift[i], z: p.z + p.tx * shift[i],
    }));
    const line = this.points;
    const raw = line.map((_, i) => {
      if (i === 0 || i === line.length - 1) return 0;
      const a = line[i - 1];
      const b = line[i];
      const c = line[i + 1];
      const ux = b.x - a.x;
      const uz = b.z - a.z;
      const vx = c.x - b.x;
      const vz = c.z - b.z;
      const length = (Math.hypot(ux, uz) + Math.hypot(vx, vz)) / 2;
      return length ? Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz) / length : 0;
    });
    line.forEach((p, i) => {
      p.k = (raw[Math.max(0, i - 1)] + 2 * raw[i] + raw[Math.min(raw.length - 1, i + 1)]) / 4;
    });
  }

  // Highest sensible speed in m/s at every point, including the way needed for braking.
  tune(vehicle, pace = PACES.calm) {
    const { points } = this;
    const limit = (this.limit = new Float64Array(points.length));
    this.grip = new Float64Array(points.length);
    // Above `late` even hard braking no longer saves the bend. Only then does the line turn red.
    const late = (this.late = new Float64Array(points.length));
    for (let i = points.length - 1; i >= 0; i--) this.grip[i] = gripAt(vehicle, points[i]);
    for (const [list, corner, brake] of [[limit, pace.corner, pace.brake], [late, pace.corner + pace.late, Math.min(1, pace.brake + pace.late)]]) {
      let next = Infinity;
      for (let i = points.length - 1; i >= 0; i--) {
        const grip = this.grip[i];
        const bend = Math.sqrt((corner * grip) / Math.max(0.0008, Math.abs(points[i].k)));
        next = list[i] = Math.min(bend, Math.sqrt(next * next + 2 * brake * grip * SPACING));
      }
    }
    this.corners = this.findCorners();
    return this;
  }

  findCorners() {
    const { points } = this;
    const corners = [];
    const bent = (i) => Math.abs(points[i].k) > 1 / 75;
    for (let i = 1; i < points.length - 1; i++) {
      if (!bent(i)) continue;
      const side = Math.sign(points[i].k);
      let end = i;
      while (end + 1 < points.length && Math.sign(points[end + 1].k) === side && (bent(end + 1) || bent(Math.min(points.length - 1, end + 2)))) end++;
      let turned = 0;
      let apex = i;
      for (let j = i; j <= end; j++) {
        turned += Math.abs(points[j].k) * SPACING;
        if (Math.abs(points[j].k) > Math.abs(points[apex].k)) apex = j;
      }
      if (turned > 0.55) {
        // The apex is where the line touches the inside, if it does so within the bend.
        let inside = apex;
        for (let j = i; j <= end; j++) if (points[j].shift * side > points[inside].shift * side + 0.05) inside = j;
        corners.push({ turnIn: Math.max(0, i - 1), apex: inside, exit: end, side, speed: this.limit[apex], turned });
      }
      i = end;
    }
    return corners;
  }

  // Colour value of the line: below 0.55 green, 0.9 yellow, above 1.05 red.
  load(i, speed) {
    const { [i]: limit } = this.limit;
    const span = this.late[i] + 0.4 - limit;
    return 0.6 + ((speed - limit) / span) * 0.4;
  }

  // Where a car with this speed has to start braking at the latest, as a fractional index.
  brakePoint(from, speed) {
    const { late: limit } = this;
    for (let i = Math.max(1, Math.floor(from)); i < limit.length; i++)
      if (limit[i] < speed) {
        const before = limit[i - 1];
        return i - 1 + (before > speed ? (before - speed) / (before - limit[i]) : 0);
      }
    return null;
  }
}

export const ADVICE = {
  brake: 'Bremsen',
  lift: 'Gas weg',
  turn: 'Einlenken',
  apex: 'Nach innen',
  gas: 'Gas',
};

// Watches the driving and says what to do now and what to improve after each bend.
export class Coach {
  constructor() {
    this.clear();
  }
  clear() {
    this.corner = null;
    this.review = null;
    this.age = 9;
    this.advice = 'gas';
    this.target = null;
    this.stars = { count: 0, total: 0 };
  }

  // place is a fractional index on the line, lateral metres right of the road centre.
  step(line, place, lateral, vehicle, dt) {
    this.age += dt;
    const { late, points, corners } = line;
    const speed = vehicle.speed;
    const i = clamp(Math.floor(place), 0, points.length - 1);
    const soon = clamp(Math.round(place + (speed * 0.12) / SPACING), 0, points.length - 1);
    const corner = corners.find((each) => each.exit > place);
    this.next = corner ?? null;
    const gap = corner ? (corner.turnIn - place) * SPACING : Infinity;
    this.target = corner && gap < 130 ? corner.speed : null;
    this.advice =
      speed > late[soon] + 0.4 ? 'brake'
        : this.advice === 'brake' && speed > line.limit[soon] + 0.5 ? 'brake'
          : corner && gap < speed * 0.45 && gap > -4 ? 'turn'
            : corner && place > corner.turnIn && place < corner.apex - 0.5 ? 'apex'
              : 'gas';
    this.side = corner?.side ?? 0;

    const key = corner && points[corner.apex];
    if (corner && place >= corner.turnIn && place < corner.exit) {
      if (!this.corner || this.corner.apex !== key) {
        // Corners entered half way, for example after a reset, are not rated.
        this.corner = place < corner.apex
          ? { apex: key, side: corner.side, target: corner.speed, allowed: late[corner.turnIn], entry: speed, slowest: speed, closest: Infinity, hit: false, slid: 0 }
          : null;
      }
      const rated = this.corner;
      if (rated) {
        rated.slowest = Math.min(rated.slowest, speed);
        rated.hit ||= vehicle.impact > 0;
        rated.slid = Math.max(rated.slid, Math.abs(vehicle.drift));
        if (Math.abs(i - corner.apex) <= 2) {
          const miss = (key.shift - lateral) * corner.side;
          if (Math.abs(miss) < Math.abs(rated.closest)) rated.closest = miss;
        }
      }
    } else if (this.corner) {
      this.review = review(this.corner);
      this.stars.count++;
      this.stars.total += this.review.stars;
      this.corner = null;
      this.age = 0;
    }
    return this;
  }
}

const kmh = (speed) => Math.round(speed * 3.6);

export function review({ target, allowed, entry, slowest, closest, hit }) {
  const over = entry - allowed * 1.08;
  const under = target * 0.78 - slowest;
  const miss = Number.isFinite(closest) ? closest : 0;
  if (hit) return { stars: 0, text: over > 0 ? `Zu schnell: ${kmh(entry)} statt ${kmh(allowed)} km/h. Früher bremsen.` : 'Angestossen. Ruhiger lenken und der Linie folgen.' };
  let stars = 3;
  let text = 'Saubere Kurve!';
  if (Math.abs(miss) > 0.9) {
    stars--;
    text = miss > 0
      ? `Scheitel um ${miss.toFixed(1).replace('.', ',')} m verpasst. Fahr weiter nach innen.`
      : 'Zu weit innen. Lenk etwas später ein.';
  }
  if (under > 0) {
    stars--;
    text = `Da geht mehr: ${kmh(slowest)} statt ${kmh(target)} km/h.`;
  }
  if (over > 0) {
    stars -= over > allowed * 0.15 ? 2 : 1;
    text = `Zu schnell hinein: ${kmh(entry)} statt ${kmh(allowed)} km/h. Früher bremsen.`;
  }
  return { stars: Math.max(0, stars), text };
}
