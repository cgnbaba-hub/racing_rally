import { clamp } from './tyre.js';

const ROUTE_SPEED = { stripe: 13, plain: 9, walk: 4 }; // metres per second, for choosing roads
const keyOf = (edge) => `${edge.road.key}/${edge.index}/${edge.sign}`;
const endOf = ({ road, index, sign }) => road.points[index + sign];
const startOf = ({ road, index }) => road.points[index];
const lengthOf = (edge) => {
  const a = startOf(edge);
  const b = endOf(edge);
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
};
const bearing = (edge) => {
  const a = startOf(edge);
  const b = endOf(edge);
  return Math.atan2(b[0] - a[0], -(b[1] - a[1]));
};
const turnBetween = (a, b) => {
  const angle = b - a;
  return Math.atan2(Math.sin(angle), Math.cos(angle));
};

class Heap {
  list = [];
  push(cost, value) {
    const { list } = this;
    list.push([cost, value]);
    for (let i = list.length - 1; i; ) {
      const up = (i - 1) >> 1;
      if (list[up][0] <= list[i][0]) break;
      [list[up], list[i]] = [list[i], list[up]];
      i = up;
    }
  }
  pop() {
    const { list } = this;
    const top = list[0];
    const last = list.pop();
    if (list.length) {
      list[0] = last;
      for (let i = 0; ; ) {
        let best = i;
        for (const j of [2 * i + 1, 2 * i + 2]) if (j < list.length && list[j][0] < list[best][0]) best = j;
        if (best === i) break;
        [list[best], list[i]] = [list[i], list[best]];
        i = best;
      }
    }
    return top?.[1];
  }
}

export function turnText({ angle, name, arrive, back }) {
  if (arrive) return 'Ziel erreichen';
  const side = angle < 0 ? 'links' : 'rechts';
  const size = Math.abs(angle);
  const way = back ? 'wenden' : size > 2.1 ? `scharf ${side}` : size > 0.9 ? `${side} abbiegen` : `halb ${side}`;
  return name ? `${way}, ${name}` : way;
}

export const distanceText = (metres) =>
  metres >= 950 ? `${(metres / 1000).toFixed(1).replace('.', ',')} km` : `${Math.max(0, Math.round(metres / 10) * 10)} m`;

// Finds a route in the street network and keeps track of the next turn.
export class Navigator {
  goal = null;
  route = [];
  turns = [];
  constructor(line) {
    this.line = line;
    // Short names for the edges.
    const roads = new Set([...line.nodes.values()].flat().map(({ road }) => road));
    let n = 0;
    for (const road of roads) road.key ??= `r${n++}`;
  }

  // Quickest way from an edge that the car is on. One-way streets count, but never make a goal unreachable.
  search(start, goal, free = false) {
    const target = this.line.city.nearest(goal, true);
    if (!target) return null;
    const { road, index } = target.segment;
    const goals = new Set([`${road.key}/${index}/1`, `${road.key}/${index + 1}/-1`]);
    const open = new Heap();
    const cost = new Map([[keyOf(start), 0]]);
    const from = new Map();
    const done = new Set();
    const left = (edge) => {
      const [x, z] = endOf(edge);
      return Math.hypot(x - goal.x, z - goal.z) / 14;
    };
    open.push(left(start), start);
    for (let edge; (edge = open.pop()); ) {
      const id = keyOf(edge);
      if (done.has(id)) continue;
      done.add(id);
      if (goals.has(id)) {
        const route = [edge];
        for (let back = edge; (back = from.get(keyOf(back))); ) route.unshift(back);
        return { route, place: target };
      }
      const { list } = this.line.branches(edge, true);
      const ways = [...list];
      // Turning around is possible, but rarely pays.
      if (!list.length || edge === start) ways.push({ road: edge.road, index: edge.index + edge.sign, sign: -edge.sign, back: true });
      for (const next of ways) {
        const against = next.road.oneway && next.sign < 0;
        if (against && !free) continue;
        const speed = next.road.walk ? ROUTE_SPEED.walk : next.road.stripe ? ROUTE_SPEED.stripe : ROUTE_SPEED.plain;
        const angle = next.back ? 3 : Math.abs(next.angle);
        const total = cost.get(id) + lengthOf(next) / speed + (angle > 0.6 ? 2.5 : 0) + (next.back ? 25 : 0);
        const to = keyOf(next);
        if (total >= (cost.get(to) ?? Infinity)) continue;
        cost.set(to, total);
        from.set(to, edge);
        open.push(total + left(next), next);
      }
    }
    return free ? null : this.search(start, goal, true);
  }

  // goal: { name, x, z }
  set(goal, vehicle, ahead) {
    this.goal = goal;
    this.arrived = false;
    this.wait = 0;
    return this.plan(vehicle, ahead);
  }

  clear() {
    this.goal = null;
    this.route = this.turns = [];
    this.line.plan = null;
  }

  plan(vehicle, ahead) {
    const start = this.line.find(vehicle, ahead) ?? this.line.edgeAt(vehicle.position, ahead);
    const found = start && this.search(start, this.goal);
    if (!found) {
      this.clear();
      return false;
    }
    const { route, place } = found;
    this.route = route;
    this.end = place;
    this.order = new Map(route.map((edge, i) => [keyOf(edge), i]));
    this.line.plan = new Map(route.slice(1).map((edge, i) => [keyOf(route[i]), edge]));
    this.line.replan = true;
    // Distance from the start of every edge to the goal.
    this.rest = new Float64Array(route.length + 1);
    for (let i = route.length - 1; i >= 0; i--) this.rest[i] = this.rest[i + 1] + lengthOf(route[i]);
    const last = route.at(-1);
    const end = endOf(last);
    this.over = Math.hypot(end[0] - place.px, end[1] - place.pz);
    this.turns = this.findTurns();
    return true;
  }

  findTurns() {
    const { route, line } = this;
    const turns = [];
    for (let i = 1; i < route.length; i++) {
      const before = route[i - 1];
      const after = route[i];
      // Small steps in the map data belong to one bend.
      let j = i;
      let run = 0;
      while (j + 1 < route.length && run < 9) run += lengthOf(route[j++]);
      let k = i - 1;
      run = 0;
      while (k > 0 && run < 9) run += lengthOf(route[k--]);
      const angle = after.back ? Math.PI : turnBetween(bearing(before), bearing(after));
      const wide = after.back ? Math.PI : turnBetween(bearing(route[k]), bearing(route[j]));
      const choice = line.branches(before, true).list.length > 1;
      const renamed = before.road.name !== after.road.name;
      if (!after.back && (!choice || Math.abs(wide) < 0.5 || (Math.abs(angle) < 0.35 && !renamed))) continue;
      const turn = { at: this.rest[i], angle: Math.abs(angle) > Math.abs(wide) ? angle : wide, name: after.road.name, back: !!after.back };
      const last = turns.at(-1);
      // Two junction points close together are one manoeuvre.
      if (last && last.at - turn.at < 14 && Math.sign(last.angle) === Math.sign(turn.angle)) Object.assign(last, { name: turn.name || last.name });
      else turns.push(turn);
    }
    turns.push({ at: this.over, angle: 0, arrive: true, name: this.goal.name });
    return turns;
  }

  // Returns what to show, or null.
  update(vehicle, near, dt) {
    if (!this.goal) return null;
    const { x, z } = vehicle.position;
    if (!this.arrived && Math.hypot(x - this.end.px, z - this.end.pz) < 22) {
      this.arrived = true;
      this.line.plan = null;
      this.turns = [];
    }
    if (this.arrived) return { arrived: true, left: 0, goal: this.goal };
    const edge = near && this.line.points[near.index]?.edge;
    const place = edge ? this.order.get(keyOf(edge)) : undefined;
    if (place === undefined) {
      // Off the route: wait a moment, then find a new way.
      this.wait += dt;
      if (this.wait > 1 && vehicle.speed > 0.5) {
        this.wait = 0;
        const { ahead } = this;
        if (!this.plan(vehicle, ahead)) return null;
      }
      return this.last ?? null;
    }
    this.wait = 0;
    const a = startOf(edge);
    const b = endOf(edge);
    const length = lengthOf(edge);
    const along = clamp(((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / (length || 1), 0, length);
    const left = this.rest[place] - along;
    this.place = place;
    while (this.turns.length > 1 && this.turns[0].at > left + 4) this.turns.shift();
    const [turn, then] = this.turns;
    this.last = { turn, then, gap: Math.max(0, left - turn.at), left: Math.max(0, left - this.over), goal: this.goal };
    return this.last;
  }

  // The remaining way for the maps.
  get path() {
    if (!this.goal || !this.route.length || this.arrived) return null;
    const list = this.route.slice(this.place ?? 0);
    return [...list.map(startOf), [this.end.px, this.end.pz]];
  }
}

// Looks for streets and places. Names that begin with the text come first.
export class Places {
  constructor(data) {
    const plain = (text) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    this.plain = plain;
    const streets = new Map();
    for (const { name, points } of data.roads) {
      if (!name) continue;
      const spot = streets.get(name) ?? { size: 0 };
      if (points.length > spot.size) {
        const [x, z] = points[points.length >> 1];
        streets.set(name, { name, kind: 'Strasse', x, z, size: points.length });
      }
    }
    const kinds = { area: 'Quartier', station: 'Bahnhof', stop: 'Haltestelle', sight: 'Sehenswert', park: 'Park', square: 'Platz', other: 'Ort' };
    this.list = [
      ...(data.places ?? []).map(({ name, kind, x, z }, i) => ({ name, kind: kinds[kind] ?? 'Ort', x, z, rank: kind === 'stop' ? 2 : 0, size: -i })),
      ...[...streets.values()].map((street) => ({ ...street, rank: 1 })),
    ].map((place) => ({ ...place, plain: plain(place.name) }));
  }
  search(text, near, count = 7) {
    const wanted = this.plain(text.trim());
    if (!wanted) return [];
    const score = ({ plain: name, rank, x, z }) =>
      (name === wanted ? 0 : name.startsWith(wanted) ? 10 : name.includes(` ${wanted}`) ? 20 : 30) + rank * 3 + Math.min(4, Math.hypot(x - near.x, z - near.z) / 2500);
    return this.list
      .filter(({ plain: name }) => name.includes(wanted))
      .map((place) => [score(place), place])
      .sort((a, b) => a[0] - b[0])
      .slice(0, count)
      .map(([, place]) => place);
  }
}
