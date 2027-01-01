import RAPIER from '@dimforge/rapier3d-compat';
import { Matrix4, Quaternion, Vector3 } from 'three/webgpu';
import { surfaceAt } from './seasons.js';
import { clamp } from './tyre.js';

// Die Etappe als Folge von Querschnitten alle `step` Meter.
export class Stage {
  constructor(road, season = 'winter') {
    this.season = season;
    this.checkpoints = road.checkpoints;
    this.data = road;
    this.step = road.step;
    this.length = this.step * (road.points.length - 1);
    this.points = road.points.map(([x, y, z, width], i, all) => {
      const before = all[Math.max(0, i - 1)];
      const after = all[Math.min(all.length - 1, i + 1)];
      const tangent = new Vector3(
        after[0] - before[0],
        after[1] - before[1],
        after[2] - before[2],
      ).normalize();
      const side = new Vector3(-tangent.z, 0, tangent.x).normalize();
      const normal = side.clone().cross(tangent);
      const distance = i * road.step;
      return { x, y, z, width, tangent, side, normal, distance, surface: surfaceAt(season, distance) };
    });
  }

  pose(distance) {
    const p = this.points[clamp(Math.round(distance / this.step), 0, this.points.length - 1)];
    const basis = new Matrix4().makeBasis(p.side, p.normal, p.tangent.clone().negate());
    return {
      rotation: new Quaternion().setFromRotationMatrix(basis),
      position: new Vector3(p.x, p.y, p.z),
      distance: p.distance,
    };
  }

  // Nächster Punkt der Fahrbahn, gesucht in der Nähe von `distance`.
  contact(position, distance) {
    const centre = Math.round(distance / this.step);
    let best = Infinity;
    let index = 0;
    let along = 0;
    let lateral = 0;
    for (let i = Math.max(0, centre - 3); i <= Math.min(this.points.length - 2, centre + 3); i++) {
      const a = this.points[i];
      const b = this.points[i + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const px = position.x - a.x;
      const pz = position.z - a.z;
      const t = clamp((px * dx + pz * dz) / (dx * dx + dz * dz), 0, 1);
      const gap = (px - dx * t) ** 2 + (pz - dz * t) ** 2;
      if (gap < best) {
        best = gap;
        index = i;
        along = t;
        lateral = (pz * dx - px * dz) / Math.hypot(dx, dz);
      }
    }
    const a = this.points[index];
    const b = this.points[index + 1];
    return {
      distance: (index + along) * this.step,
      height: a.y + along * (b.y - a.y),
      normal: a.normal.clone().lerp(b.normal, along).normalize(),
      lateral,
      width: a.width + along * (b.width - a.width),
      surface: a.surface,
    };
  }

  // Unsichtbare Leitwände links und rechts plus Boden, vorne und hinten geschlossen.
  collide(world) {
    const vertices = [];
    const indices = [];
    this.points.forEach((p, i) => {
      for (const [side, up] of [
        [-1, 1.35],
        [-1, -0.03],
        [1, -0.03],
        [1, 1.35],
      ]) {
        const offset = side * (p.width / 2 + 0.42);
        vertices.push(p.x + offset * p.side.x, p.y + up, p.z + offset * p.side.z);
      }
      if (!i) return;
      for (let k = 0; k < 3; k++) {
        const v = (i - 1) * 4 + k;
        indices.push(v, v + 1, v + 4, v + 1, v + 5, v + 4);
      }
    });
    const last = vertices.length / 3 - 4;
    indices.push(0, 2, 1, 0, 3, 2, last, last + 1, last + 2, last, last + 2, last + 3);
    world.createCollider(
      RAPIER.ColliderDesc.trimesh(
        new Float32Array(vertices),
        new Uint32Array(indices),
        RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES,
      ).setFriction(0.18),
    );
  }
}
