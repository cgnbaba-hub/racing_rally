import RAPIER from '@dimforge/rapier3d-compat';
import { Quaternion, Vector3 } from 'three/webgpu';
import { clamp } from './tyre.js';

const up = new Vector3(0, 1, 0);
const cell = 48;
const key = (x, z) => x * 10000 + z;

// Intersections have no fixed successor. Index segments in both directions
// and use distance to the paved edge for the per-wheel surface lookup.
export class City {
  city = true;
  checkpoints = [];
  grid = new Map();
  segments = [];
  constructor(data, season) {
    this.data = data;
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
    // Kesslerplatz, on Badenerstrasse heading east towards the centre.
    this.spawn = this.segments.find((s) => s.road.id === 383292791 && s.index === 0)
      ?? this.nearest({ x: -635, z: -46 }, true)?.segment;
    if (!this.spawn) throw Error('No usable city roads');
  }
  nearest({ x, z }, recovery = false) {
    const candidates = recovery ? this.segments : this.grid.get(key(Math.floor(x / cell), Math.floor(z / cell)));
    if (!candidates) return;
    let best;
    for (const segment of candidates) {
      const { dx, dz, length, road } = segment;
      const t = clamp(((x - segment.x) * dx + (z - segment.z) * dz) / (length * length), 0, 1);
      const px = segment.x + dx * t, pz = segment.z + dz * t;
      if (recovery && (Math.abs(px) > this.data.bounds[0] - 8 || Math.abs(pz) > this.data.bounds[1] - 8)) continue;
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
    const [w, d] = this.data.bounds;
    const box = (x, y, z, a, b, c) => world.createCollider(
      RAPIER.ColliderDesc.cuboid(a, b, c).setTranslation(x, y, z).setFriction(0.35));
    box(0, -1, 0, w, 1, d);
    for (const side of [-1, 1]) {
      box(side * (w + 1), 1, 0, 1, 2, d);
      box(0, 1, side * (d + 1), w, 2, 1);
    }
    const vertices = [], faces = [];
    for (const [, , points] of this.data.buildings) {
      const first = vertices.length / 3;
      for (const [i, [x, z]] of points.entries()) {
        const a = first + 2 * i, b = first + 2 * ((i + 1) % points.length);
        vertices.push(x, -0.3, z, x, 4, z);
        faces.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
    world.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(vertices), new Uint32Array(faces)).setFriction(0.25));
  }
}
