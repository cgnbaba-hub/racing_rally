import { Vector3 } from 'three/webgpu';
import { Coach, PACES, RacingLine } from './racingLine.js';
import { Navigator } from './navigator.js';
import { CityLine, SPACING, StageLine, gripAt, paceNotes } from './roadLine.js';
import { clamp } from './tyre.js';

export const SCHEMES = {
  line: {
    name: 'Erkunden',
    keys: 'Das Auto folgt der Strasse, du gibst nur Gas. ← → verschieben deine Linie, in der Stadt biegst du damit ab.',
    touch: 'Halte links oder rechts oder zieh mit dem Daumen. Länger halten biegt ab. Gas geht von selbst.',
  },
  aim: {
    name: 'Zielpunkt',
    keys: 'Das Auto fährt zum Leuchtpunkt. Ziele mit Maus oder Trackpad, Gas und Bremse mit W und S.',
    touch: 'Ziehe den Leuchtpunkt mit dem linken Daumen dorthin, wo das Auto hinfahren soll.',
  },
  codriver: {
    name: 'Beifahrer',
    keys: 'Halte Gas. Drücke ← oder → genau dann, wenn du das Tor am Kurveneingang erreichst. Halten gibt einen Drift.',
    touch: 'Gas geht von selbst. Wische am Tor in Kurvenrichtung. Wisch halten gibt einen Drift, zwei Finger bremsen.',
  },
  classic: {
    name: 'Selbst fahren',
    keys: 'Du lenkst mit ← →. Folge der Ideallinie: Bei Rot bremsen, bei Grün Gas geben.',
    touch: 'Leg den linken Daumen irgendwo links auf und zieh ihn zur Seite. Loslassen fährt geradeaus.',
  },
};
const STORAGE = 'rally.steering';
const PREVIEW_POINTS = 26;
const RAD = Math.PI / 180;
// Up to HELD of the full way the thumb only trims, from FREE on it steers alone.
const HELD = 0.3;
const FREE = 0.65;
// Direction of the target point that counts as full steering.
const FULL_AIM = 0.75;
// How far the exploring car moves towards the ideal line.
const SHARE = { stage: 0.7, city: 0.3 };
// The assisted car explores the city with at most 110 km/h.
const CITY_SPEED = 110 / 3.6;

export const HUDS = {
  mini: { name: 'Minimal', text: 'Nur Strasse, Linie und Tempo.' },
  race: { name: 'Rennen', text: 'Mit Drehzahl, Karte und Etappe.' },
  full: { name: 'Alles', text: 'Mit Tipps, Fahrhilfen und Tasten.' },
};

export const PREVIEWS = { ideal: 'Ideallinie', path: 'Nur meine Spur', off: 'Aus' };

export const RATINGS = {
  perfect: { text: 'Perfekt', points: 100, pace: 1.08, inside: 0.55 },
  good: { text: 'Gut', points: 50, pace: 0.97, inside: 0.3 },
  early: { text: 'Zu früh', points: 10, pace: 0.84, inside: 0.1 },
  late: { text: 'Zu spät', points: 10, pace: 0.8, inside: -0.5 },
  missed: { text: 'Verpasst', points: 0, pace: 0.66, inside: -0.9 },
  wrong: { text: 'Falsche Seite', points: 0, pace: 0.66, inside: -0.9 },
};

// Seconds before (positive) or after the start of the bend.
export function rate(seconds) {
  const gap = Math.abs(seconds);
  return gap <= 0.22 ? 'perfect' : gap <= 0.5 ? 'good' : seconds > 0 ? 'early' : 'late';
}

export const GRIPS = {
  calm: 'Stabil: Heck bleibt in der Spur',
  drift: 'Sportlich: Drift mit Gas möglich',
};

const phone = () => !!globalThis.matchMedia?.('(hover: none) and (pointer: coarse)').matches;

export class Driver {
  // Set by the game: in the drift mode the rear may always step out.
  sliding = false;
  settings = { scheme: 'line', grip: phone() ? 'calm' : 'drift', help: 0.8, brakes: true, preview: 'ideal', pace: 'fast', straight: true, hud: phone() ? 'mini' : 'race' };
  coach = new Coach();
  // Set by the mouse or a finger: direction (radians, right positive) and distance in metres.
  aim = { angle: 0, distance: 30 };
  constructor() {
    try {
      const saved = JSON.parse(globalThis.localStorage?.getItem(STORAGE) ?? 'null') ?? {};
      if (Object.hasOwn(SCHEMES, saved.scheme)) this.settings.scheme = saved.scheme;
      if (saved.help >= 0 && saved.help <= 1) this.settings.help = saved.help;
      if (typeof saved.brakes === 'boolean') this.settings.brakes = saved.brakes;
      if (typeof saved.straight === 'boolean') this.settings.straight = saved.straight;
      if (Object.hasOwn(GRIPS, saved.grip)) this.settings.grip = saved.grip;
      if (Object.hasOwn(HUDS, saved.hud)) this.settings.hud = saved.hud;
      if (Object.hasOwn(PACES, saved.pace)) this.settings.pace = saved.pace;
      if (Object.hasOwn(PREVIEWS, saved.preview)) this.settings.preview = saved.preview;
      else if (saved.preview === false) this.settings.preview = 'off';
    } catch {}
    this.bind(null);
  }

  save() {
    try {
      globalThis.localStorage?.setItem(STORAGE, JSON.stringify(this.settings));
    } catch {}
  }

  // angle and distance seen from the car, smoothed a little.
  pointAt(angle, distance, dt) {
    const ease = 1 - Math.exp(-14 * dt);
    this.aim.angle += (clamp(angle, -1.4, 1.4) - this.aim.angle) * ease;
    this.aim.distance += (clamp(distance, 6, 45) - this.aim.distance) * ease;
  }

  // A new ride begins.
  bind(vehicle) {
    const stage = vehicle?.stage;
    this.vehicle = vehicle;
    this.line = stage ? (stage.city ? new CityLine(stage) : new StageLine(stage)) : null;
    this.navigator = stage?.city ? new Navigator(this.line) : null;
    this.notes = stage && !stage.city ? paceNotes(this.line.points) : [];
    this.ideal = null;
    this.coach.clear();
    this.fresh();
  }

  // The ideal line follows the route, the tyres and the surface.
  refreshIdeal(vehicle) {
    const id = `${this.line.version ?? 0}/${vehicle.override ?? ''}/${this.settings.pace}`;
    if (this.ideal && this.idealId === id) return;
    const same = this.ideal?.road === this.line.points;
    if (!same) this.ideal = new RacingLine(this.line.points, vehicle.spec.width / 2 + 1);
    this.ideal.tune(vehicle, PACES[this.settings.pace]);
    this.idealId = id;
  }

  get coaching() {
    return this.settings.preview === 'ideal' && !!this.ideal && (this.scheme === 'classic' || this.scheme === 'aim');
  }

  fresh() {
    this.score = { points: 0, streak: 0, best: 0, last: null, age: 9 };
    this.restart();
  }

  restart() {
    this.lane = 0;
    this.near = null;
    this.held = 0;
    this.side = 0;
    this.clock = this.stuck = 0;
    this.limit = Infinity;
    this.results = new Map();
    this.resets = this.vehicle?.resets;
    this.angle = 0;
    this.drifting = false;
    this.aim.angle = 0;
  }

  // Without a road there is nothing to follow, and pace notes exist only on the mountain.
  get scheme() {
    const { scheme } = this.settings;
    if (scheme === 'codriver' && !this.notes.length) return this.line ? 'line' : 'classic';
    return scheme === 'line' && !this.line ? 'classic' : scheme;
  }

  // City lanes are narrow and the map has small kinks, so the car stays closer to the middle there.
  get share() {
    return this.line?.city ? SHARE.city : SHARE.stage;
  }

  // Changes whenever the drawn guide changes while the car stands.
  get stamp() {
    const { scheme, preview, pace, hud } = this.settings;
    return `${scheme}${preview}${pace}${hud}${this.navigator?.goal?.name ?? ''}${this.aim.angle.toFixed(2)}/${this.aim.distance.toFixed(1)}/${this.lane.toFixed(1)}`;
  }

  // Best times with different aids are kept apart.
  get key() {
    const { help, brakes } = this.settings;
    const { scheme } = this;
    if (scheme === 'classic') return '';
    return scheme + (scheme === 'line' ? Math.round(help * 100) : '') + (scheme === 'line' && brakes ? 'b' : '');
  }

  step(vehicle, input, dt) {
    if (this.resets !== vehicle.resets) {
      this.restart();
      this.resets = vehicle.resets;
    }
    this.score.age += dt;
    const { scheme } = this;
    // Exploring is never about drifting.
    vehicle.assists.calm = !this.sliding && !this.drifting && (scheme === 'line' || this.settings.grip === 'calm');
    const want = input.want ?? input.steer;
    const ahead = new Vector3(0, 0, -1).applyQuaternion(vehicle.rotation).setY(0).normalize();
    this.ahead = ahead;
    this.near = this.line?.update(vehicle, ahead, dt, scheme === 'classic' || scheme === 'aim') ?? null;
    if (this.near) {
      this.refreshIdeal(vehicle);
      if (this.coaching && vehicle.drive.gear > 0) this.coach.step(this.ideal, this.near.index + this.near.along, this.near.lateral, vehicle, dt);
    }
    // Wedged against a rail the aids cannot turn around, so put the car back on the road.
    const { near } = this;
    const wedged = this.line && scheme !== 'classic' && vehicle.drive.gear > 0 && input.throttle > 0.5 && !vehicle.parked && vehicle.speed < 0.8;
    this.stuck = wedged ? this.stuck + dt : 0;
    const closed = wedged && this.line.closed && near && this.line.points.length - near.index < 9;
    if (this.stuck > (closed ? 0.7 : 2.5)) {
      if (closed) vehicle.turnAround();
      else vehicle.reset();
      return this.step(vehicle, input, dt);
    }
    const reversing = vehicle.drive.gear < 0 || vehicle.forwardSpeed < -0.5;
    if (this.navigator?.goal) {
      this.navigator.ahead = ahead;
      this.way = this.navigator.update(vehicle, near, dt);
    } else this.way = null;
    if (reversing) {
      // Behind the car there is no target point, so its side turns the wheels.
      if (scheme !== 'aim' || Math.abs(input.steer) > 0.02) return input;
      return { ...input, steer: clamp(this.aim.angle / FULL_AIM, -1, 1) };
    }
    if (scheme === 'classic') {
      const guide = this.hold(vehicle, input, want, dt);
      return guide.weight > 0.01 ? { ...input, guide } : input;
    }
    if (scheme === 'aim') {
      if (Math.abs(input.steer) > 0.02) return input;
      let angle = this.towards(vehicle, this.aim.angle, this.aim.distance);
      // On the mountain road the car reads the bend a little by itself while the point stays near the road.
      if (this.near && !this.line.request) {
        const road = this.chase(vehicle, clamp(this.near.lateral, -1.2, 1.2));
        angle += (road - angle) * 0.45 * clamp(1.6 - Math.abs(this.aim.angle) * 2, 0, 1);
      }
      const held = this.hold(vehicle, input, this.aim.angle / FULL_AIM, dt);
      angle += (held.angle - angle) * held.weight;
      return { ...input, guide: { angle, weight: 1 } };
    }
    const points = this.line.points;
    if (!near) return input;
    if (scheme === 'codriver') return this.codriver(vehicle, input, want, dt);

    // The route starts the other way: stop and turn around.
    if (this.way?.turn?.back && this.way.gap < 30 && !this.line.request) {
      if (vehicle.speed > 1.2) return { ...input, throttle: 0, brake: 1, guide: { angle: this.follow(vehicle, 0), weight: 1 } };
      vehicle.turnAround();
      this.navigator.plan(vehicle, this.ahead.negate());
      return this.step(vehicle, input, dt);
    }
    const { help, brakes } = this.settings;
    const room = Math.max(0.3, points[near.index].width / 2 - vehicle.spec.width / 2 - 0.2);
    if (Math.abs(want) > 0.05) {
      const side = Math.sign(want);
      this.held = side === this.side ? this.held + dt : 0;
      this.side = side;
      if (this.line.request && this.held > 0.3 && Math.abs(want) > 0.5) this.line.request(side);
      const wanted = this.lane + want * dt * 3.4;
      const base = this.ideal.points[near.index].shift * this.share;
      this.lane = clamp(wanted, near.lateral - base - 2.2, near.lateral - base + 2.2);
    } else this.side = this.held = 0;
    this.lane = clamp(this.lane, -room, room);
    const out = { ...input, guide: { angle: this.follow(vehicle, this.lane, this.share), weight: help } };
    return brakes ? this.slow(vehicle, out, 0.94 + (1 - help) * 0.35, dt) : out;
  }

  // Nobody holds a thumb perfectly still. A small steering input (`hand`, −1 to 1) therefore only tilts
  // the car a little against the road instead of turning it further and further. Clear steering,
  // sliding and bends hand over to the driver.
  hold(vehicle, input, hand, dt) {
    const { near } = this;
    const quiet = this.settings.straight && near && Math.abs(hand) < FREE && input.handbrake < 0.1 && vehicle.forwardSpeed > 3 &&
      Math.abs(vehicle.drift) < 9 * RAD && near.gap < this.line.points[near.index].width / 2 + 1.5;
    this.calm = clamp((this.calm ?? 0) + (quiet ? dt / 0.2 : -dt / 0.1), 0, 1);
    if (!quiet) return { angle: 0, weight: 0 };
    const { points } = this.line;
    const { ahead } = this;
    const { speed } = vehicle;
    const p = points[clamp(Math.round(near.index + near.along + (speed * 0.3) / SPACING), 0, points.length - 1)];
    const further = points[clamp(near.index + Math.round((speed * 0.9) / SPACING), 0, points.length - 1)];
    const bend = Math.max(Math.abs(p.k), Math.abs(further.k));
    const error = Math.atan2(ahead.x * p.tz - ahead.z * p.tx, ahead.x * p.tx + ahead.z * p.tz);
    // Near the edge the car leans gently back towards the road.
    const room = Math.max(0.4, points[near.index].width / 2 - vehicle.spec.width / 2 - 0.5);
    const over = near.lateral - clamp(near.lateral, -room, room);
    const aim = clamp(hand * 0.16 - clamp(over * 0.07, -0.12, 0.12), -0.16, 0.16);
    const rate = clamp((error + aim) * 1.9, -0.32, 0.32) + speed * p.k;
    // Fades out between bends of 130 m and 55 m radius and for clearly different directions.
    const weight = clamp((1 / 55 - bend) / (1 / 55 - 1 / 130), 0, 1) * clamp((20 * RAD - Math.abs(error)) / (7 * RAD), 0, 1) *
      clamp((FREE - Math.abs(hand)) / (FREE - HELD), 0, 1) * this.calm;
    return { angle: Math.atan((vehicle.spec.wheelbase * rate * (1 + speed * speed * 0.0012)) / speed), weight };
  }

  // Steering angle that leads to a point seen from the car.
  towards(vehicle, angle, distance) {
    const { spec, drift, forwardSpeed: speed } = vehicle;
    const slide = speed > 4 ? drift : 0;
    const bend = (2 * Math.sin(clamp(angle - slide * 0.55, -1.5, 1.5))) / Math.max(4, distance);
    const counter = Math.sign(slide) * Math.max(0, Math.abs(slide) - 4 * RAD) * 0.75;
    return Math.atan(spec.wheelbase * bend * (1 + speed * speed * 0.0012)) + counter;
  }

  // Point on the line `distance` metres ahead and `lane` metres right of its centre.
  // `ideal` mixes in the ideal line.
  at(distance, lane, ideal = 0) {
    const { points } = this.line;
    const place = clamp(this.near.index + this.near.along + distance / SPACING, 0, points.length - 1.001);
    const i = Math.floor(place);
    const t = place - i;
    const a = points[i];
    const b = points[i + 1];
    const mix = (key) => a[key] + (b[key] - a[key]) * t;
    if (ideal && this.ideal) {
      const own = this.ideal.points;
      const room = mix('width') / 2 - this.vehicle.spec.width / 2 - 0.2;
      lane = clamp(lane + (own[i].shift + (own[i + 1].shift - own[i].shift) * t) * ideal, -room, room);
    }
    const x = mix('x') - mix('tz') * lane;
    const z = mix('z') + mix('tx') * lane;
    return { x, y: mix('y'), z, k: mix('k'), point: a };
  }

  // Straight at a point on the lane. Livelier than follow(), which suits drifts and short corrections.
  chase(vehicle, lane) {
    const target = this.at(clamp(3.5 + vehicle.speed * 0.42, 5, this.line.city ? 32 : 22), lane);
    const dx = target.x - vehicle.position.x;
    const dz = target.z - vehicle.position.z;
    const { ahead } = this;
    return this.towards(vehicle, Math.atan2(ahead.x * dz - ahead.z * dx, ahead.x * dx + ahead.z * dz), Math.hypot(dx, dz));
  }

  // Steers along the lane: the bend of the road itself, plus a gentle return to the lane. Looking
  // further ahead at speed and damping the turn keeps the car from swinging left and right.
  follow(vehicle, lane, ideal = 0) {
    const { spec, drift, speed } = vehicle;
    const { ahead } = this;
    const reach = clamp(2.5 + speed * 0.45, 3.5, 20);
    const a = this.at(speed * 0.05, lane, ideal);
    const b = this.at(speed * 0.05 + 2, lane, ideal);
    const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const tx = (b.x - a.x) / length;
    const tz = (b.z - a.z) / length;
    // Where the car really moves, which is not where it points while it slides.
    const slide = speed > 4 ? drift : 0;
    const mx = ahead.x * Math.cos(slide) - ahead.z * Math.sin(slide);
    const mz = ahead.z * Math.cos(slide) + ahead.x * Math.sin(slide);
    const x = vehicle.position.x + mx * speed * 0.05;
    const z = vehicle.position.z + mz * speed * 0.05;
    const aside = (z - a.z) * tx - (x - a.x) * tz;
    const error = Math.atan2(mx * tz - mz * tx, mx * tx + mz * tz);
    const road = this.bendAt(speed * 0.08 + 0.5, lane, ideal);
    const most = (gripAt(vehicle, this.line.points[this.near.index]) * 1.3) / Math.max(16, speed * speed);
    const back = clamp((2 * (reach * Math.sin(clamp(error, -1.2, 1.2)) - clamp(aside, -4, 4))) / (reach * reach), -0.16, 0.16);
    const wish = clamp(road + back, -most, most);
    const turning = -vehicle.body.angvel().y;
    const damping = speed > 4 ? clamp(wish * speed - turning, -0.6, 0.6) * 0.05 : 0;
    const counter = Math.sign(slide) * Math.max(0, Math.abs(slide) - 3 * RAD) * 0.85;
    return Math.atan(spec.wheelbase * wish * (1 + speed * speed * 0.0012)) + damping + counter;
  }

  // Curvature of the lane itself, over a few metres.
  bendAt(distance, lane, ideal) {
    const gap = 2.5;
    const [a, b, c] = [distance - gap, distance, distance + gap].map((each) => this.at(Math.max(each, 0), lane, ideal));
    const ux = b.x - a.x;
    const uz = b.z - a.z;
    const vx = c.x - b.x;
    const vz = c.z - b.z;
    const size = (Math.hypot(ux, uz) + Math.hypot(vx, vz)) / 2;
    return size > 0.5 ? clamp(Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz) / size, -0.2, 0.2) : 0;
  }

  // Brakes early enough for the bends ahead. pace 1 uses all of the grip.
  slow(vehicle, input, pace, dt) {
    this.clock -= dt;
    if (this.clock <= 0) {
      this.clock = 0.05;
      const { points } = this.line;
      const { index, along } = this.near;
      let limit = Infinity;
      for (let i = index + 1; i < Math.min(points.length, index + 75); i++) {
        const grip = gripAt(vehicle, points[i]);
        const bend = Math.max(0.0005, Math.abs(points[i].k));
        const gap = Math.max(0, (i - index - along) * SPACING - 2);
        limit = Math.min(limit, (grip * (vehicle.spec.drive === 'AWD' ? 0.86 : 0.76) * pace * pace) / bend + 2 * grip * 0.55 * gap);
      }
      // A dead end.
      if (this.line.closed) limit = Math.min(limit, 7 * Math.max(0, (points.length - 5 - index - along) * SPACING));
      this.limit = Math.sqrt(limit);
      // Slower on wet roads, above all with rear-wheel drive.
      if (this.line.city)
        this.limit = Math.min(this.limit, CITY_SPEED * clamp(gripAt(vehicle, points[index]) / 9, 0.5, 1) * (vehicle.spec.drive === 'AWD' ? 1 : vehicle.season === 'winter' ? 0.85 : 1));
    }
    const over = vehicle.speed - this.limit;
    // Tyres that corner hard have little grip left for the engine. Rear-wheel drive feels it most.
    const here = this.line.points[this.near.index];
    const used = (vehicle.speed ** 2 * Math.abs(this.at(vehicle.speed * 0.15, 0).k)) / gripAt(vehicle, here);
    const sliding = Math.max(0, Math.abs(vehicle.drift) - 7 * RAD) * 2.5;
    const spare = clamp(1.25 - (vehicle.spec.drive === 'AWD' ? 0.5 : 0.95) * used - sliding, 0.12, 1);
    return {
      ...input,
      throttle: input.throttle * Math.min(this.drifting ? 1 : spare, clamp(-over / 1.5 + 0.4, 0, 1)),
      brake: Math.max(input.brake, clamp(over / 2.5, 0, 0.85)),
    };
  }

  // Distance along the line, measured at the nose of the car.
  get here() {
    return this.near ? (this.near.index + this.near.along) * SPACING + 1.5 : 0;
  }

  // The next calls.
  get note() {
    const { here } = this;
    return this.notes.filter((note) => note.end > here && !this.results.has(note)).slice(0, 2);
  }

  judge(note, result) {
    const { score } = this;
    this.results.set(note, result);
    const { points } = RATINGS[result];
    score.streak = points >= 50 ? score.streak + 1 : 0;
    score.best = Math.max(score.best, score.streak);
    score.points += points * Math.min(5, 1 + Math.floor(score.streak / 5));
    score.last = result;
    score.age = 0;
  }

  codriver(vehicle, input, want, dt) {
    const { here } = this;
    const speed = Math.max(6, vehicle.speed);
    const side = Math.abs(want) > 0.25 ? Math.sign(want) : 0;
    const pressed = side && side !== this.side;
    this.held = side && !pressed ? this.held + dt : 0;
    this.side = side;
    const open = this.notes.filter((note) => !this.results.has(note) && note.start - here < speed * 1.1 && note.end > here);
    for (const note of open)
      if (vehicle.speed > 3 && here - note.start > Math.min(speed * 0.7, (note.end - note.start) * 0.75)) this.judge(note, 'missed');
    if (pressed && vehicle.speed > 2) {
      const note = open
        .filter((each) => !this.results.has(each))
        .sort((a, b) => Math.abs(a.start - here) - Math.abs(b.start - here))[0];
      if (note) this.judge(note, note.side === side ? rate((note.start - here) / speed) : 'wrong');
    }
    const current = this.notes.find((note) => here > note.start - speed * 0.6 && here < note.end && this.results.has(note));
    const result = current && RATINGS[this.results.get(current)];
    const room = Math.max(0.2, this.line.points[this.near.index].width / 2 - vehicle.spec.width / 2 - 0.3);
    const wanted = result ? current.side * (this.drifting ? 0.3 : result.inside) * room : 0;
    this.lane += clamp(wanted - this.lane, -dt * 2.6, dt * 2.6);
    // Kept pressed, the handbrake swings the rear out and the car slides through the bend.
    this.drifting = !!result && result.points >= 50 && this.held > 0.16 && side === current.side && !(current.grade > 3) && here < current.end - 8;
    const guide = { angle: this.chase(vehicle, this.lane), weight: 1 };
    const out = this.slow(vehicle, { ...input, guide }, this.drifting ? 0.86 : (result?.pace ?? 0.86), dt);
    if (this.drifting && vehicle.speed > 8) {
      this.score.points += Math.abs(vehicle.drift) > 8 * RAD ? dt * 60 : 0;
      if (Math.abs(vehicle.drift) < 8 * RAD && this.held < 0.4) {
        out.handbrake = 1;
        out.brake = 0;
        guide.angle += side * 0.08;
      }
    }
    return out;
  }

  // The ideal line ahead. Red where the car is too fast for that place.
  idealPreview(vehicle) {
    const { near, ideal } = this;
    if (!near) return [];
    const from = near.index + near.along;
    const list = [];
    const speed = vehicle.speed;
    for (let i = Math.ceil(from + 1); i < Math.min(ideal.points.length - 1, from + PREVIEW_POINTS); i++)
      list.push({ ...ideal.points[i], load: ideal.load(i, speed) });
    return list;
  }

  // Signs on the road: where to brake, turn in and touch the inside. Without tips only the inside is marked.
  marks(vehicle) {
    if (!this.coaching || !this.near || vehicle.finished) return [];
    const marks = lineMarks(this.ideal, this.near.index + this.near.along, vehicle.speed);
    return this.settings.hud === 'full' ? marks : marks.filter(({ apex }) => apex);
  }

  // Points of the drawn lane with the share of the grip they need, 1 = at the limit.
  preview(vehicle) {
    if (this.settings.preview === 'off' || vehicle.finished) return [];
    const { scheme } = this;
    if (this.coaching) return this.idealPreview(vehicle);
    const speed = Math.max(0, vehicle.forwardSpeed);
    const list = [];
    const sliding = speed > 4 ? Math.max(0, Math.abs(vehicle.drift) - 6 * RAD) / (12 * RAD) : 0;
    if (scheme !== 'classic' && scheme !== 'aim') {
      if (!this.near) return list;
      const base = this.lane + (scheme === 'line' && this.ideal ? this.ideal.points[this.near.index].shift * this.share : 0);
      const shift = clamp(this.near.lateral - base, -2, 2);
      for (let i = 0; i < PREVIEW_POINTS; i++) {
        const gap = 4 + i * 2.4;
        if ((this.near.index + this.near.along) * SPACING + gap > (this.line.points.length - 1.1) * SPACING) break;
        const p = this.at(gap, this.lane + shift * Math.exp(-gap / 9), scheme === 'line' ? this.share : 0);
        const grip = gripAt(vehicle, p.point);
        const left = Math.max(0, speed * speed - grip * gap);
        list.push({ x: p.x, y: p.y, z: p.z, load: Math.max((left * Math.abs(p.k)) / grip, sliding) });
      }
      return list;
    }
    const grip = gripAt(vehicle, { surface: vehicle.surface });
    const slide = speed > 4 ? vehicle.drift : 0;
    const wish = Math.tan(vehicle.steering - slide * 0.8) / vehicle.spec.wheelbase;
    const load = Math.max((speed * speed * Math.abs(wish)) / grip, sliding);
    const bend = clamp(wish, -grip / Math.max(1, speed * speed), grip / Math.max(1, speed * speed));
    const ahead = this.ahead ?? new Vector3(0, 0, -1).applyQuaternion(vehicle.rotation);
    let heading = Math.atan2(ahead.z, ahead.x) + slide;
    let { x, z } = vehicle.position;
    const length = clamp(speed * 1.5, 18, 46);
    let previous = 0;
    for (let i = 0; i < PREVIEW_POINTS; i++) {
      const gap = 3.4 + (i * length) / PREVIEW_POINTS;
      const step = gap - previous;
      previous = gap;
      heading += (bend * step) / 2;
      x += Math.cos(heading) * step;
      z += Math.sin(heading) * step;
      heading += (bend * step) / 2;
      const contact = vehicle.stage?.contact({ x, z }, vehicle.distance + gap);
      const gapToRoad = contact && !vehicle.stage.city ? Math.abs(contact.lateral) - contact.width / 2 : 0;
      if (gapToRoad > 0.4) break;
      list.push({ x, y: contact?.height ?? 0, z, load });
    }
    return list;
  }
}

export function lineMarks(line, place, speed) {
  const marks = [];
  const at = (index, text, color, apex) => {
    const p = line.points[clamp(Math.round(index), 0, line.points.length - 1)];
    marks.push({ x: p.x, y: p.y, z: p.z, tx: p.tx, tz: p.tz, text, color, apex });
  };
  const corner = line.corners.find((each) => each.exit > place);
  if (!corner || (corner.turnIn - place) * SPACING > 110) return marks;
  const brake = line.brakePoint(place, speed);
  if (brake !== null && brake > place + 1.2 && brake < corner.turnIn - 2) at(brake, 'BREMSEN', 0xff3547);
  if (corner.turnIn > place + 1) at(corner.turnIn, corner.side < 0 ? '← EINLENKEN' : 'EINLENKEN →', 0xffd23c);
  if (corner.apex > place) at(corner.apex, '', 0x35a7ff, corner.side);
  if (corner.exit > place + 1 && corner.turnIn <= place + 1) at(corner.exit, 'GAS', 0x12c96f);
  return marks;
}
