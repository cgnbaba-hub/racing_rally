import RAPIER from '@dimforge/rapier3d-compat';
import { Quaternion, Vector3 } from 'three/webgpu';
import { clamp } from './tyre.js';

const up = new Vector3(0, 1, 0);
const cell = 48;
const WALLS = 120;
const key = (x, z) => x * 10000 + z;

// Intersections have no fixed successor. Index segments in both directions
// and use distance to the paved edge for the per-wheel surface lookup.
export class City {
  city = true;
  checkpoints = [];
  grid = new Map();
  segments = [];
  walled = new WeakMap();
  constructor(data, season, [x, z] = [-700.8, -55.5]) {
    this.data = data;
    const [w, d] = data.bounds ?? [];
    const [left, top, right, bottom] = data.area ?? [-w, -d, w, d];
    this.area = { left, top, right, bottom };
    this.season = season;
    for (const road of data.roads) {
      for (let i = 1; i < road.points.length; i++) {
        const [x, z] = road.points[i - 1];
        const [bx, bz] = road.points[i];
        const dx = bx - x, dz = bz - z;
        const length = Math.hypot(dx, dz);
        if (length < 0.1) continue;
        const segment = { road, x, z, dx, dz, length, index: i - 1 };
        this.segments.push(segment);
        for (let u = Math.floor((Math.min(x, bx) - 12) / cell); u <= (Math.max(x, bx) + 12) / cell; u++) {
          for (let v = Math.floor((Math.min(z, bz) - 12) / cell); v <= (Math.max(z, bz) + 12) / cell; v++) {
            const id = key(u, v);
            if (!this.grid.has(id)) this.grid.set(id, []);
            this.grid.get(id).push(segment);
          }
        }
      }
    }
    // Bus stop Kesslerplatz (OpenStreetMap relation 1273001), heading east towards the centre.
    this.spawn = this.nearest({ x, z }, true)?.segment;
    if (!this.spawn) throw Error('No usable city roads');
  }
  // All street segments within a distance, each once.
  *around(x, z, reach) {
    const seen = new Set();
    for (let u = Math.floor((x - reach) / cell); u <= (x + reach) / cell; u++)
      for (let v = Math.floor((z - reach) / cell); v <= (z + reach) / cell; v++)
        for (const segment of this.grid.get(key(u, v)) ?? [])
          if (!seen.has(segment)) {
            seen.add(segment);
            yield segment;
          }
  }
  nearest({ x, z }, recovery = false) {
    if (recovery) {
      // Widen the search until something lies nearby.
      for (const reach of [60, 400]) {
        const best = this.closest([...this.around(x, z, reach)], x, z, true);
        if (best && best.gap < reach) return best;
      }
      return this.closest(this.segments, x, z, true);
    }
    return this.closest(this.grid.get(key(Math.floor(x / cell), Math.floor(z / cell))), x, z, false);
  }
  closest(candidates, x, z, recovery) {
    const { left, right, top, bottom } = this.area;
    if (!candidates) return;
    let best;
    for (const segment of candidates) {
      const { dx, dz, length, road } = segment;
      const t = clamp(((x - segment.x) * dx + (z - segment.z) * dz) / (length * length), 0, 1);
      const px = segment.x + dx * t, pz = segment.z + dz * t;
      if (recovery && (px < left + 8 || px > right - 8 || pz < top + 8 || pz > bottom - 8)) continue;
      const gap = Math.hypot(px - x, pz - z) - road.width * 0.5;
      if (!best || gap < best.gap) best = { gap, segment, px, pz };
    }
    return best;
  }
  contact(point) {
    const hit = this.nearest(point);
    const winter = this.season === 'winter';
    const onRoad = hit && hit.gap <= 0;
    return { normal: up, height: 0, street: onRoad ? hit.segment.road.name : '',
      surface: onRoad ? (winter ? 'wet' : 'dry') : (winter ? 'snow' : 'gravel') };
  }
  pose(point, rotation) {
    const hit = point && this.nearest(point, true);
    const { dx, dz, x, z } = hit?.segment ?? this.spawn;
    const position = new Vector3(hit?.px ?? x + dx / 2, 0, hit?.pz ?? z + dz / 2);
    const heading = new Vector3(0, 0, -1).applyQuaternion(rotation);
    const sign = point && heading.x * dx + heading.z * dz < 0 ? -1 : 1;
    return { position, rotation: new Quaternion().setFromAxisAngle(up, Math.atan2(-dx * sign, -dz * sign)), distance: 0 };
  }
  collide(world) {
    const { left, right, top, bottom } = this.area;
    const [x, z, w, d] = [(left + right) / 2, (top + bottom) / 2, (right - left) / 2, (bottom - top) / 2];
    const box = (cx, cy, cz, a, b, c) => world.createCollider(
      RAPIER.ColliderDesc.cuboid(a, b, c).setTranslation(cx, cy, cz).setFriction(0.35));
    box(x, -1, z, w, 1, d);
    for (const side of [-1, 1]) {
      box(x + side * (w + 1), 1, z, 1, 2, d);
      box(x, 1, z + side * (d + 1), w, 2, 1);
    }
  }
  // Walls are only needed around the car. Cells of 120 m come and go while it drives.
  walls(world, { x, z }) {
    const u = Math.floor(x / WALLS), v = Math.floor(z / WALLS);
    let state = this.walled.get(world);
    if (!state) this.walled.set(world, (state = { cells: new Map() }));
    if (state.u === u && state.v === v) return;
    Object.assign(state, { u, v });
    for (const [id, { collider, at }] of state.cells)
      if (Math.abs(at[0] - u) > 1 || Math.abs(at[1] - v) > 1) {
        if (collider) world.removeCollider(collider, false);
        state.cells.delete(id);
      }
    for (let a = u - 1; a <= u + 1; a++)
      for (let b = v - 1; b <= v + 1; b++)
        if (!state.cells.has(key(a, b))) state.cells.set(key(a, b), { at: [a, b], collider: this.wall(world, key(a, b)) });
  }
  wall(world, id) {
    if (!this.blocks) {
      this.blocks = new Map();
      for (const [, , points] of this.data.buildings) {
        const ids = new Set();
        const xs = points.map((p) => p[0]), zs = points.map((p) => p[1]);
        for (let a = Math.floor(Math.min(...xs) / WALLS); a <= Math.max(...xs) / WALLS; a++)
          for (let b = Math.floor(Math.min(...zs) / WALLS); b <= Math.max(...zs) / WALLS; b++) ids.add(key(a, b));
        for (const each of ids) {
          if (!this.blocks.has(each)) this.blocks.set(each, []);
          this.blocks.get(each).push(points);
        }
      }
    }
    const list = this.blocks.get(id);
    if (!list) return null;
    const vertices = [], faces = [];
    for (const points of list) {
      const first = vertices.length / 3;
      for (const [i, [px, pz]] of points.entries()) {
        const a = first + 2 * i, b = first + 2 * ((i + 1) % points.length);
        vertices.push(px, -0.3, pz, px, 4, pz);
        faces.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
    return world.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(vertices), new Uint32Array(faces)).setFriction(0.25));
  }
  // Water away from every bridge and street.
  wet({ x, z }) {
    if (!this.data.water?.length) return false;
    this.pools ??= this.data.water.map((points) => {
      const xs = points.map((p) => p[0]), zs = points.map((p) => p[1]);
      return { points, left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...zs), bottom: Math.max(...zs) };
    });
    const pool = this.pools.find(({ points, left, right, top, bottom }) => {
      if (x < left || x > right || z < top || z > bottom) return false;
      let inside = false;
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [ax, az] = points[i], [bx, bz] = points[j];
        if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
      }
      return inside;
    });
    return !!pool && !((this.nearest({ x, z })?.gap ?? 9) < 2.5);
  }
}
