import { tyreGrip } from './seasons.js';
import { SURFACES } from './surfaces.js';
import { clamp } from './tyre.js';

// The road ahead as evenly spaced points, used by the steering aids and the lane preview.
// Curvature is 1/radius in metres, positive for right-hand bends.
export const SPACING = 3;

const angleBetween = (ax, az, bx, bz) => Math.atan2(ax * bz - az * bx, ax * bx + az * bz);

export function bend(points) {
  const last = points.length - 1;
  points.forEach((p, i) => {
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(last, i + 1)];
    const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    p.tx = (b.x - a.x) / length;
    p.tz = (b.z - a.z) / length;
  });
  const raw = points.map((_, i) => {
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(last, i + 1)];
    const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return angleBetween(a.tx, a.tz, b.tx, b.tz) / length;
  });
  points.forEach((p, i) => {
    p.k = (raw[Math.max(0, i - 1)] + 2 * raw[i] + raw[Math.min(last, i + 1)]) / 4;
  });
  return points;
}

// Position relative to the line: nearest index, metres along, metres to the right.
export function locate(points, position, from, to) {
  let best;
  for (let i = Math.max(0, from); i < Math.min(points.length - 1, to); i++) {
    const a = points[i];
    const b = points[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const px = position.x - a.x;
    const pz = position.z - a.z;
    const size = dx * dx + dz * dz || 1;
    const t = clamp((px * dx + pz * dz) / size, 0, 1);
    const gap = Math.hypot(px - dx * t, pz - dz * t);
    if (!best || gap < best.gap) {
      best = { index: i, along: t, gap, lateral: (pz * dx - px * dz) / Math.sqrt(size) };
    }
  }
  return best;
}

export class StageLine {
  constructor(stage) {
    this.stage = stage;
    this.points = bend(
      stage.points.map(({ x, y, z, width, surface }) => ({ x, y, z, width, surface })),
    );
  }
  update(vehicle) {
    const middle = Math.round(vehicle.distance / this.stage.step);
    return locate(this.points, vehicle.position, middle - 6, middle + 6);
  }
}

// Far apart points never share a number: one centimetre steps within 80 km.
const nodeKey = ([x, z]) => Math.round(x * 100) * 8388608 + Math.round(z * 100);
const AHEAD = 110;
const BEHIND = 14;

// Follows the street network of the city. It goes straight on at junctions unless a turn is requested.
export class CityLine {
  nodes = new Map();
  route = [];
  points = [];
  turn = null;
  clock = 0;
  constructor(city) {
    this.city = city;
    for (const road of city.data.roads)
      road.points.forEach((point, index) => {
        const id = nodeKey(point);
        if (!this.nodes.has(id)) this.nodes.set(id, []);
        this.nodes.get(id).push({ road, index });
      });
  }

  // side −1 left, 1 right
  request(side) {
    if (this.turn?.side !== side) this.turn = { side, node: null, age: 0 };
    this.turn.age = 0;
  }

  // `all` also lists one-way streets against their direction.
  branches({ road, index, sign }, all = false) {
    const end = index + sign;
    const at = road.points[end];
    const from = road.points[index];
    const list = [];
    const { left, right, top, bottom } = this.city.area;
    for (const { road: next, index: i } of this.nodes.get(nodeKey(at)))
      for (const way of [-1, 1]) {
        const to = next.points[i + way];
        if (!to || (next === road && i + way === index)) continue;
        if (to[0] < left + 12 || to[0] > right - 12 || to[1] < top + 12 || to[1] > bottom - 12) continue;
        if (Math.hypot(to[0] - from[0], to[1] - from[1]) < 0.5) continue;
        list.push({
          road: next,
          index: i,
          sign: way,
          against: !!next.oneway && way < 0,
          angle: angleBetween(at[0] - from[0], at[1] - from[1], to[0] - at[0], to[1] - at[1]),
        });
      }
    if (all) return { list, at };
    // Prefer the legal way, but do not get stuck.
    const legal = list.filter(({ against }) => !against);
    return { list: legal.length ? legal : list, at };
  }

  // A junction closer than this comes too soon for the speed. The turn then waits for the next one.
  brakingRoom(speed) {
    return 5 + speed * 0.25 + Math.max(0, speed * speed - 60) / (this.city.season === 'winter' ? 9 : 12);
  }

  choose(edge, distance, speed) {
    const { turn } = this;
    const planned = !turn && this.plan?.get(`${edge.road.key}/${edge.index}/${edge.sign}`);
    if (planned) return planned;
    const { list, at } = this.branches(edge);
    if (!list.length) return null;
    if (turn) {
      const id = nodeKey(at);
      const sharp = list.filter(({ angle }) => angle * turn.side > 0.45 && Math.abs(angle) < 2.5);
      if (sharp.length && (turn.node === id || (!turn.node && distance > this.brakingRoom(speed)))) {
        turn.node = id;
        return sharp.sort((a, b) => Math.abs(Math.abs(a.angle) - 1.5) - Math.abs(Math.abs(b.angle) - 1.5))[0];
      }
    }
    const cost = (way) => Math.abs(way.angle) - (way.road.name === edge.road.name ? 0.35 : 0);
    return list.sort((a, b) => cost(a) - cost(b))[0];
  }

  find(vehicle, ahead) {
    const { x, z } = vehicle.position;
    let best;
    for (const segment of this.city.around(x, z, 24)) {
      const { dx, dz, length, road, index } = segment;
      const t = clamp(((x - segment.x) * dx + (z - segment.z) * dz) / (length * length), 0, 1);
      const gap = Math.hypot(segment.x + dx * t - x, segment.z + dz * t - z) - road.width / 2;
      if (gap > 12) continue;
      const along = (ahead.x * dx + ahead.z * dz) / length;
      const cost = Math.max(0, gap) + (1 - Math.abs(along)) * 9;
      if (!best || cost < best.cost)
        best = { cost, edge: along >= 0 ? { road, index, sign: 1 } : { road, index: index + 1, sign: -1 } };
    }
    return best?.edge;
  }

  // Wherever the car stands: the closest street, in the direction the car looks.
  edgeAt(position, ahead) {
    const segment = this.city.nearest(position, true)?.segment;
    if (!segment) return null;
    const { road, index, dx, dz } = segment;
    return ahead.x * dx + ahead.z * dz >= 0 ? { road, index, sign: 1 } : { road, index: index + 1, sign: -1 };
  }

  // `strict` leaves the route sooner when the player turns off alone.
  update(vehicle, ahead, dt, strict = false) {
    if (this.turn && (this.turn.age += dt) > 6) this.turn = null;
    this.clock -= dt;
    const near = this.points.length && locate(this.points, vehicle.position, 0, this.points.length);
    const here = near && this.points[near.index];
    const lost = !here || near.gap > here.width / 2 + 5 || here.tx * ahead.x + here.tz * ahead.z < (strict && vehicle.speed > 2 ? 0.45 : -0.2);
    if (!lost && this.clock > 0 && !this.replan) return near;
    this.replan = false;
    this.clock = 0.1;
    if (lost) {
      const edge = this.find(vehicle, ahead);
      this.turn = null;
      this.route = edge ? [edge] : [];
      this.points = [];
      if (!edge) return null;
    } else {
      // Forget what lies behind and plan the rest again.
      const passed = this.route.indexOf(here.edge);
      let behind = near.along * SPACING;
      let first = passed;
      while (first > 0 && behind < BEHIND) behind += this.length(this.route[--first]);
      this.route = this.route.slice(first, passed + 1);
      const { edge } = here;
      if (this.turn?.node === nodeKey(edge.road.points[edge.index])) this.turn = null;
    }
    this.extend(vehicle);
    return locate(this.points, vehicle.position, 0, this.points.length);
  }

  length({ road, index, sign }) {
    const a = road.points[index];
    const b = road.points[index + sign];
    return Math.hypot(b[0] - a[0], b[1] - a[1]);
  }

  extend(vehicle) {
    const { route } = this;
    const { x, z } = vehicle.position;
    let edge = route.at(-1);
    const end = edge.road.points[edge.index + edge.sign];
    let distance = Math.hypot(end[0] - x, end[1] - z);
    this.closed = false;
    while (distance < AHEAD && route.length < 90) {
      const next = this.choose(edge, distance, vehicle.speed);
      if (!next) {
        this.closed = true;
        break;
      }
      route.push(next);
      distance += this.length(next);
      edge = next;
    }
    const raw = [];
    let carry = 0;
    for (const part of route) {
      const a = part.road.points[part.index];
      const b = part.road.points[part.index + part.sign];
      const length = this.length(part);
      for (; carry < length; carry += SPACING)
        raw.push({
          x: a[0] + ((b[0] - a[0]) * carry) / length,
          z: a[1] + ((b[1] - a[1]) * carry) / length,
          width: part.road.width,
          edge: part,
        });
      carry -= length;
    }
    // Junctions are wider than the street itself, so a turn may use more room there.
    for (let i = 1; i < route.length; i++) {
      const p = route[i - 1];
      const q = route[i];
      const from = p.road.points[p.index];
      const at = q.road.points[q.index];
      const to = q.road.points[q.index + q.sign];
      const angle = Math.abs(angleBetween(at[0] - from[0], at[1] - from[1], to[0] - at[0], to[1] - at[1]));
      if (angle < 0.6 || q.back) continue;
      const extra = Math.min(4.5, 1.5 + Math.min(p.road.width, q.road.width) * 0.3);
      for (const point of raw) {
        const gap = Math.hypot(point.x - at[0], point.z - at[1]);
        if (gap < 16) point.room = Math.max(point.room ?? 0, point.width + extra * Math.min(1, (16 - gap) / 7));
      }
    }
    // Round the corners of the map data off.
    let smooth = raw;
    for (const wide of [1, 2])
      smooth = smooth.map((p, i) => {
        const reach = Math.min(wide, i, smooth.length - 1 - i);
        let sx = 0;
        let sz = 0;
        for (let j = i - reach; j <= i + reach; j++) {
          sx += smooth[j].x;
          sz += smooth[j].z;
        }
        const n = 2 * reach + 1;
        return { ...p, x: sx / n, z: sz / n };
      });
    const surface = this.city.season === 'winter' ? 'wet' : 'dry';
    this.version = (this.version ?? 0) + 1;
    this.points = bend(smooth.map((p) => ({ ...p, y: 0, surface })));
  }
}

const GRADES = [
  [14, 'Kehre'], [22, 1], [34, 2], [52, 3], [80, 4], [125, 5],
];

// Turns the curvature of the stage into the calls of a rally co-driver.
export function paceNotes(points) {
  const notes = [];
  const sharp = ({ k }) => Math.abs(k) > 1 / 125;
  for (let i = 0; i < points.length; i++) {
    if (!sharp(points[i])) continue;
    const side = Math.sign(points[i].k);
    let end = i;
    for (let j = i + 1; j < points.length && j - end <= 3; j++)
      if (sharp(points[j]) && Math.sign(points[j].k) === side) end = j;
      else if (sharp(points[j])) break;
    let turned = 0;
    let tightest = i;
    for (let j = i; j <= end; j++) {
      turned += Math.abs(points[j].k) * SPACING;
      if (Math.abs(points[j].k) > Math.abs(points[tightest].k)) tightest = j;
    }
    if (turned > 0.3) {
      const radius = 1 / Math.abs(points[tightest].k);
      const [, name] = GRADES.find(([limit]) => radius < limit) ?? GRADES.at(-1);
      const length = (end - i) * SPACING;
      const where = (tightest - i) / Math.max(1, end - i);
      const entry = Math.abs(points[Math.min(end, i + 2)].k);
      const grade = name === 'Kehre' && turned < 1.9 ? 1 : name;
      notes.push({
        start: i * SPACING,
        end: end * SPACING,
        side,
        grade,
        radius,
        turned,
        extra: length > 75 ? 'lang' : where > 0.55 && length > 24 && Math.abs(points[tightest].k) > 1.9 * entry ? 'macht zu' : '',
      });
    }
    i = end;
  }
  return notes;
}

export const noteText = ({ side, grade, extra }) =>
  `${grade === 'Kehre' ? 'Kehre ' : ''}${side < 0 ? 'Links' : 'Rechts'}${grade === 'Kehre' ? '' : ` ${grade}`}${extra ? `, ${extra}` : ''}`;

// Friction in metres per second squared that the tyres find at a point of the line.
export const gripAt = (vehicle, point) => {
  const surface = vehicle.override ?? point.surface;
  return 9.81 * SURFACES[surface].mu * tyreGrip(vehicle.season, vehicle.spec, surface);
};
