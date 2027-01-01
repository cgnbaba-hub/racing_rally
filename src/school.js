import RAPIER from '@dimforge/rapier3d-compat';
import { Corner, DRIFT, DriftTeacher, KEYS, Keyboard, driftSpeed } from './drift.js';
import { lineMarks } from './driver.js';
import { Coach, RacingLine } from './racingLine.js';
import { SPACING, bend, locate } from './roadLine.js';
import { STEP } from './run.js';
import { clamp } from './tyre.js';
import { Vehicle } from './vehicle.js';

const STORAGE = 'rally.school';
const BLUE = 0x35a7ff;
const RED = 0xff3547;
const YELLOW = 0xffd23c;
const GREEN = 0x12c96f;
const WHITE = 0xffffff;
// Centre and half length of the box to stop in, metres before the crossing.
const BOX = { at: 34, half: 6 };
const TOP_SPEED = 70;
const TIME_LIMIT = 24;

export const LESSONS = [
  {
    id: 'brake', name: 'Richtig bremsen', side: 1, start: 135,
    text: 'Beschleunige auf 70 km/h und halte im gelben Feld an. Die Linie wird rot, wenn du bremsen musst.',
  },
  {
    id: 'bend', name: 'Die Ideallinie', side: 1, start: 105,
    text: 'Aussen anfahren, vor der Kurve fertig bremsen, am blauen Kegel innen vorbei, dann Gas und nach aussen tragen lassen.',
  },
  {
    id: 'throw', name: 'Den Drift auslösen', side: 1, start: 62, slow: true,
    text: 'Mit etwa {speed} km/h aussen anfahren. Am roten Schild gleichzeitig nach rechts lenken und die Handbremse ziehen, bis das Heck kommt.',
  },
  {
    id: 'drift', name: 'Driften und herausfahren', side: 1, start: 62, slow: true,
    text: 'Löse den Drift aus. Sobald das Heck kommt: Handbremse los, gegenlenken und Gas. So ziehst du das Auto quer aus der Kurve.',
  },
  {
    id: 'left', name: 'Der Drift nach links', side: -1, start: 62, slow: true,
    text: 'Dasselbe auf die andere Seite, und die Kurve ist etwas enger. Schau dahin, wo du hinwillst.',
  },
];

// Presses the steering keys so that the soft steering reaches the wanted value.
const towards = (wanted, now) => (wanted > now + 0.07 ? 1 : wanted < now - 0.07 ? -1 : Math.sign(Math.abs(wanted) > 0.12 ? wanted : 0));

class RoadTeacher {
  constructor(school) {
    this.school = school;
  }
  next(vehicle, dt, steer) {
    const { lesson, corner } = this.school;
    const at = corner.read(vehicle);
    if (lesson.id === 'brake') {
      const aim = -at.entryLateral * 2 + at.entryAngle * corner.side;
      const room = at.before - BOX.at;
      // Share of the available braking that is needed to stop in the middle of the box.
      const need = vehicle.speed ** 2 / (2 * this.school.slowing(vehicle) * Math.max(0.3, room));
      this.braking ||= at.speed > 25 && need > 1.02;
      this.pressing = need > (this.pressing ? 0.9 : 1.02);
      return { ...KEYS, turn: Math.abs(aim) > 4 ? Math.sign(aim) : 0, gas: Number(!this.braking && at.speed < TOP_SPEED), brake: Number(!!this.braking && (this.pressing || at.speed < 14)) };
    }
    const { line } = this.school;
    const near = this.school.near;
    const place = near.index + near.along;
    const pick = (metres) => line.points[clamp(Math.round(place + metres / SPACING), 0, line.points.length - 1)];
    const goal = pick(4 + vehicle.speed * 0.45);
    const nose = { x: corner.into[0], z: corner.into[1] };
    const forward = vehicle.rotation;
    nose.x = -2 * (forward.x * forward.z + forward.w * forward.y);
    nose.z = -(1 - 2 * (forward.x ** 2 + forward.y ** 2));
    const dx = goal.x - vehicle.position.x;
    const dz = goal.z - vehicle.position.z;
    const angle = Math.atan2(nose.x * dz - nose.z * dx, nose.x * dx + nose.z * dz);
    const wanted = clamp((Math.atan((2 * vehicle.spec.wheelbase * Math.sin(angle)) / Math.hypot(dx, dz)) * (1 + vehicle.speed * 0.065)) / 0.56, -1, 1);
    const limit = Math.min(line.limit[Math.min(line.limit.length - 1, Math.round(place + (vehicle.speed * 0.12) / SPACING))] * 0.97, TOP_SPEED / 3.6);
    return { ...KEYS, turn: towards(wanted, steer), gas: Number(vehicle.speed < limit - 0.3), brake: Number(vehicle.speed > limit + 0.7) };
  }
}

const teacherFor = (school) => (school.drifting ? new DriftTeacher(school.corner) : new RoadTeacher(school));

// Lessons at a crossing in Schlieren. The instructor drives with the same keys as the player.
export class School {
  active = false;
  index = 0;
  mode = 'intro'; // intro, demo, drive, result
  slow = true;
  ghosts = [];
  track = [];
  keys = KEYS;
  stars = {};
  result = null;
  keyboard = new Keyboard();
  coach = new Coach();
  rehearsed = new Map();

  constructor() {
    try {
      const saved = JSON.parse(globalThis.localStorage?.getItem(STORAGE) ?? 'null') ?? {};
      for (const { id } of LESSONS) if (saved[id] > 0 && saved[id] <= 3) this.stars[id] = Math.floor(saved[id]);
    } catch {}
  }

  get lesson() {
    return LESSONS[this.index];
  }
  get drifting() {
    return !!this.lesson.slow;
  }
  get speed() {
    return Math.round(driftSpeed(this.vehicle)) + 1;
  }
  get text() {
    return this.lesson.text.replace('{speed}', this.speed);
  }
  get stamp() {
    return this.active ? `${this.index}${this.mode}` : '';
  }

  start(vehicle, index = this.index) {
    this.active = true;
    // The lessons teach drifting, so the rear may step out.
    vehicle.assists.calm = false;
    this.vehicle = vehicle;
    this.index = clamp(index, 0, LESSONS.length - 1);
    const { lesson } = this;
    this.corner = new Corner(lesson.side);
    this.line = this.build(vehicle);
    this.ghosts = [];
    this.track = [];
    if (this.drifting) this.recall(vehicle);
    this.ready('intro');
  }

  stop() {
    this.active = false;
  }

  // Centre line through the crossing with a round corner.
  build(vehicle) {
    const { corner, lesson } = this;
    const points = [];
    const add = (p, width) => points.push({ ...p, y: 0, width, surface: vehicle.season === 'winter' ? 'wet' : 'dry' });
    for (let s = lesson.start + 12; s > 12; s -= SPACING) add(corner.entry(s, 0), corner.width);
    const from = corner.entry(12, 0);
    const to = corner.exit(12, 0);
    for (let t = 0; t < 1; t += SPACING / 20) {
      const a = (1 - t) ** 2;
      const b = 2 * t * (1 - t);
      add({ x: a * from.x + b * corner.x + t * t * to.x, z: a * from.z + b * corner.z + t * t * to.z }, corner.width);
    }
    for (let s = 12; s < 75; s += SPACING) add(corner.exit(s, 0), corner.width);
    return new RacingLine(bend(points), vehicle.spec.width / 2 + 1).tune(vehicle);
  }

  // The rehearsal costs a moment, so it runs once per car and surface.
  recall(vehicle) {
    const id = [this.lesson.side, vehicle.id, vehicle.season, vehicle.override, JSON.stringify(vehicle.assists)].join('/');
    const known = this.rehearsed.get(id);
    if (known) Object.assign(this, known);
    else {
      this.rehearse(vehicle);
      this.rehearsed.set(id, { track: this.track, ghosts: this.ghosts });
    }
  }

  // The instructor drives once out of sight to find the path and the places to act.
  rehearse(vehicle) {
    const city = Object.create(vehicle.stage);
    city.collide = (world) => world.createCollider(RAPIER.ColliderDesc.cuboid(1050, 1, 850).setTranslation(0, -1, 0));
    city.walls = () => {};
    const car = new Vehicle(city, 0, vehicle.id, vehicle.season);
    Object.assign(car.assists, vehicle.assists);
    car.override = vehicle.override;
    this.place(car);
    const teacher = teacherFor(this);
    const keyboard = new Keyboard();
    const colors = { approach: BLUE, throw: RED, catch: YELLOW, leave: GREEN };
    let last = 0;
    for (let time = 0; time < 14; time += STEP) {
      car.step(keyboard.input(teacher.next(car, STEP, keyboard.steer), STEP));
      const { x, z } = car.position;
      const before = this.track.at(-1);
      if (!before || Math.hypot(x - before.x, z - before.z) > 1.2) {
        const point = { x, y: 0, z, color: colors[teacher.phase], phase: teacher.phase };
        if (before) {
          const length = Math.hypot(x - before.x, z - before.z);
          [before.tx, before.tz] = [(x - before.x) / length, (z - before.z) / length];
          [point.tx, point.tz] = [before.tx, before.tz];
        }
        this.track.push(point);
        if (Math.abs(car.drift) > 0.16 && teacher.phase !== 'approach' && this.track.length - last > 2) {
          last = this.track.length;
          const q = car.rotation;
          this.ghosts.push({ x, z, color: point.color, heading: Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.x * q.x)) });
        }
      }
      if (this.corner.read(car).after > 42) break;
    }
    car.dispose();
  }

  place(vehicle) {
    const { corner, lesson } = this;
    const lateral = this.drifting ? -corner.side * DRIFT.lateral : lesson.id === 'bend' ? this.line.points[4].shift : 0;
    const { x, z } = corner.entry(lesson.start, lateral);
    vehicle.place(x, z, corner.into);
  }

  ready(mode) {
    this.mode = mode;
    this.idle = false;
    this.hint = '';
    this.time = this.still = 0;
    this.keys = KEYS;
    this.place(this.vehicle);
    this.resets = this.vehicle.resets;
    this.teacher = teacherFor(this);
    this.keyboard = new Keyboard();
    this.coach.clear();
    this.coach.review = null;
    this.near = locate(this.line.road, this.vehicle.position, 0, this.line.road.length);
    this.seen = { drift: 0, driftTime: 0, top: 0, hit: false, throwSpeed: null, throwAt: null, off: 0, spun: false };
    if (mode !== 'result') this.result = null;
  }

  // Share of real time. The drift itself runs in slow motion while learning.
  get pace() {
    if (!this.active || !this.slow || !this.drifting || (this.mode !== 'demo' && this.mode !== 'drive') || this.vehicle.speed < 3) return 1;
    const at = this.corner.read(this.vehicle);
    return at.before < DRIFT.start + 9 && at.after < 22 ? 0.45 : 1;
  }

  slowing(vehicle) {
    return this.line.grip[0] * (vehicle.assists.abs ? 0.62 : 0.56);
  }

  // Replaces the input while the instructor drives and watches the player otherwise.
  step(vehicle, input, dt) {
    if (this.mode === 'intro' || this.mode === 'result') {
      if (vehicle.resets !== this.resets) this.ready(this.mode);
      // Gas starts the next try, but only after the pedal was released.
      if (input.throttle < 0.01) this.idle = true;
      else if (this.idle) this.ready('drive');
    }
    if (this.mode === 'intro' || this.mode === 'result') return { ...input, throttle: 0, brake: 1, handbrake: 0, guide: undefined };
    if (vehicle.resets !== this.resets) {
      // The player pressed reset: once more from the start.
      this.ready(this.mode);
      return { steer: 0, throttle: 0, brake: 0, handbrake: 0 };
    }
    this.near = locate(this.line.road, vehicle.position, 0, this.line.road.length);
    this.keys = this.teacher.next(vehicle, dt, this.mode === 'demo' ? this.keyboard.steer : vehicle.steering / 0.3);
    const out = this.mode === 'demo' ? this.keyboard.input(this.keys, dt) : input;
    this.time += vehicle.parked ? 0 : dt;
    this.still = vehicle.speed < 0.6 ? this.still + dt : 0;
    this.hint = this.mode !== 'drive' || this.still < 0.8 ? ''
      : out.handbrake > 0.3 && out.throttle > 0.3 ? 'Handbremse loslassen, dann fährt das Auto los.'
        : this.still > 2 ? 'Gib Gas, um loszufahren.' : '';
    this.watch(vehicle, out, dt);
    return out;
  }

  watch(vehicle, input, dt) {
    const { seen, lesson, corner } = this;
    const at = corner.read(vehicle);
    seen.top = Math.max(seen.top, at.speed);
    seen.hit ||= vehicle.impact > 0;
    if (Math.abs(at.before) < 90 && at.after < 42 && !vehicle.stage.contact(vehicle.position).street) seen.off += dt;
    if (lesson.id === 'bend') this.coach.step(this.line, this.near.index + this.near.along, this.near.lateral, vehicle, dt);
    if (this.drifting) {
      if (input.handbrake > 0.5 && seen.throwSpeed === null && at.before < 45) {
        seen.throwSpeed = at.speed;
        seen.throwAt = at.before;
      }
      if (at.speed > 8) seen.drift = Math.max(seen.drift, at.drift);
      if (at.drift > 12 && at.speed > 10) seen.driftTime += dt;
      seen.spun ||= at.left < -75 || at.drift > 88;
    }
    const stopped = this.time > 2 && at.speed < 1.5;
    // Whoever stops on the way gets the result at once instead of waiting for the time limit.
    seen.stalled = seen.top > 12 && this.still > 1.6;
    let done = this.time > TIME_LIMIT || seen.hit || seen.spun || seen.stalled;
    if (lesson.id === 'brake') done ||= (seen.top > 20 && stopped) || at.before < 8;
    else if (lesson.id === 'throw') done ||= (seen.throwSpeed !== null && (at.after > 14 || stopped)) || at.before < -20 || at.after > 30;
    else done ||= at.after > 40 || at.before < -32 || (at.before < 30 && stopped);
    if (done) this.finish(at);
  }

  finish(at) {
    const mine = this.mode === 'drive';
    this.result = this.judge(at);
    if (mine) {
      const { id } = this.lesson;
      this.stars[id] = Math.max(this.stars[id] ?? 0, this.result.stars);
      try {
        globalThis.localStorage?.setItem(STORAGE, JSON.stringify(this.stars));
      } catch {}
    } else this.result = { stars: null, text: 'So sieht es aus. Jetzt du!' };
    this.ready('result');
  }

  judge(at) {
    const { seen, lesson } = this;
    const round = Math.round;
    if (seen.hit) return { stars: 0, text: 'Angestossen. Fahr etwas langsamer an, Platz ist genug da.' };
    if (this.time > TIME_LIMIT) return { stars: 0, text: 'Das hat zu lange gedauert. Gib mehr Gas und folge der Linie.' };
    if (lesson.id === 'brake') {
      const gap = at.before - BOX.at;
      if (at.speed > 3 || gap < -BOX.half) return { stars: 0, text: `Zu weit gerutscht${at.speed > 3 ? '' : `, ${Math.ceil(-gap - BOX.half)} m zu spät`}. Brems, sobald die Linie rot wird.` };
      if (gap > BOX.half) return { stars: 1, text: `${Math.ceil(gap - BOX.half)} m zu früh gehalten. Du kannst später bremsen.` };
      if (seen.top < 58) return { stars: 1, text: `Gut gezielt, aber nur mit ${round(seen.top)} km/h. Trau dich, auf 70 zu gehen.` };
      return Math.abs(gap) < 3.5 ? { stars: 3, text: 'Auf den Punkt gebremst!' } : { stars: 2, text: 'Im Feld! Noch genauer wäre die Mitte.' };
    }
    if (lesson.id === 'bend') {
      const { review } = this.coach;
      if (seen.stalled && at.after < 30) return { stars: 0, text: 'Du bist stehen geblieben. Fahr in einem Zug durch die Kurve.' };
      if (at.after < 30 || Math.abs(at.exitLateral) > 8) return { stars: 0, text: 'Du bist von der Strasse abgekommen. Vor dem Einlenken fertig bremsen.' };
      if (!review) return { stars: 0, text: 'Folge der Linie durch die Kurve nach rechts.' };
      return seen.off > 0.25 ? { stars: Math.min(1, review.stars), text: `Neben der Strasse. ${review.text}` } : review;
    }
    if (seen.stalled && seen.throwSpeed === null) return { stars: 0, text: 'Du bist vorher stehen geblieben. Bleib auf dem Gas bis zum roten Schild.' };
    const { throwSpeed: speed, throwAt, drift, driftTime } = seen;
    if (seen.spun) return { stars: 0, text: 'Gedreht! Lass die Handbremse früher los und lenk sofort dagegen.' };
    if (speed === null) return { stars: 0, text: 'Ohne Handbremse kommt das Heck nicht. Zieh sie beim roten Schild.' };
    if (drift < 20) {
      if (speed < 34) return { stars: 0, text: `Mit ${round(speed)} km/h zu langsam. Fahr mit ${this.speed} an.` };
      return { stars: 0, text: `Nur ${round(drift)}° Winkel. Lenk voll ein und halte die Handbremse länger.` };
    }
    const late = throwAt < DRIFT.start - 8;
    const early = throwAt > DRIFT.start + 10;
    const hint = speed > 56 ? `Mit ${round(speed)} km/h war es zu schnell. ${this.speed} reichen.`
      : late ? 'Zieh die Handbremse etwas früher, dann trägt es dich weniger nach aussen.'
        : early ? 'Zieh die Handbremse etwas später, näher an der Kreuzung.' : '';
    if (lesson.id === 'throw') {
      const stars = hint ? 2 : 3;
      return { stars, text: `${round(drift)}° quer! ${hint || 'Genau so löst man einen Drift aus.'}` };
    }
    if (at.after < 30 || Math.abs(at.exitLateral) > 8.5 || Math.abs(at.left) > 50)
      return { stars: 1, text: `${round(drift)}° quer, aber die Ausfahrt verfehlt. ${hint || 'Gib nach dem Gegenlenken Gas und schau in die neue Strasse.'}` };
    const clean = seen.off < 0.25 && driftTime > 0.55;
    return { stars: clean && !hint ? 3 : 2, text: `${round(drift)}° quer, ${driftTime.toFixed(1).replace('.', ',')} s im Drift. ${hint || (clean ? 'Stark!' : driftTime > 0.55 ? 'Bleib noch ganz auf der Strasse.' : 'Halte ihn mit mehr Gas länger.')}` };
  }

  // Everything below is drawn on the road.
  path(vehicle) {
    if (this.drifting) return this.track;
    if (this.lesson.id === 'bend') {
      const from = Math.max(0, this.near.index + 1);
      return this.line.points.slice(from, from + 42).map((p, i) => ({ ...p, load: this.line.load(from + i, vehicle.speed) }));
    }
    const list = [];
    const { before } = this.corner.read(vehicle);
    for (let s = Math.min(before - 4, this.lesson.start); s > BOX.at; s -= 2.4)
      list.push({ ...this.corner.entry(s, 0), y: 0, load: this.load(vehicle.speed, Math.sqrt(2 * this.slowing(vehicle) * (s - BOX.at))) });
    return list;
  }

  load(speed, limit) {
    return 0.6 + ((speed - limit) / (limit * 0.08 + 0.4)) * 0.4;
  }

  marks(vehicle) {
    const { corner, lesson } = this;
    const [tx, tz] = corner.into;
    if (lesson.id === 'brake')
      return [-1, 1].map((end) => ({ ...corner.entry(BOX.at - end * BOX.half, 0), tx, tz, text: end < 0 ? 'HALT' : 'ENDE', color: YELLOW }));
    if (lesson.id === 'bend') return lineMarks(this.line, this.near.index + this.near.along, vehicle.speed);
    const arrow = corner.side > 0 ? '→' : '←';
    const back = corner.side > 0 ? '←' : '→';
    const texts = { approach: [`${this.speed} KM/H`, WHITE], throw: [`${arrow} + HANDBREMSE`, RED], catch: [`${back} + GAS`, YELLOW], leave: ['GERADE + GAS', GREEN] };
    const list = [];
    let phase = '';
    for (const point of this.track)
      if (point.phase !== phase) {
        ({ phase } = point);
        const [text, color] = texts[phase];
        // The speed sign stands a little down the road.
        let p = phase === 'approach' ? this.track[Math.min(8, this.track.length - 1)] : point;
        // Signs need room between them to stay readable.
        const last = list.at(-1);
        if (last) p = this.track.slice(this.track.indexOf(p)).find(({ x, z }) => Math.hypot(x - last.x, z - last.z) > 6) ?? p;
        list.push({ ...p, text, color });
      }
    return list;
  }
}
