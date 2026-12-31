// Headless route check. Uses only the public driver inputs after spawning.
import R from '@dimforge/rapier3d-compat'
import road from '../public/stage/road.json' with { type: 'json' }
import { Run } from '../src/run.js'
import { Stage } from '../src/stage.js'
import { VEHICLES } from '../src/cars/specs.js'
import { Vehicle } from '../src/vehicle.js'
import { Vector3 } from 'three/webgpu'
import { clamp } from '../src/tyre.js'
await R.init()
const season = process.argv[4] ?? 'winter'
if (!['summer', 'winter'].includes(season)) throw Error('Unknown season')
const stage = new Stage(road, season)
const id = process.argv[3] ?? 'yaris'
if (!Object.hasOwn(VEHICLES, id)) throw Error('Unknown car')
const start = Number(process.argv[2] || 0)
if (!Number.isFinite(start) || start < 0 || start >= stage.length) throw Error('Invalid start distance')
const s = new Vehicle(stage, start, id, season)
let worst = 0,
  prev = s.distance,
  next = prev + 500,
  checks = 0,
  idle = 0
const startResets = s.resets
const run = new Run('time', s, {
  async best(_key, record) {
    return record
  },
})
const started = performance.now()
for (let i = 0; i < 500000 && !s.finished; i++) {
  const v = s.speed
  const point = (d) =>
    stage.points[Math.min(stage.points.length - 1, Math.round((s.distance + d) / stage.step))]
  const target = point(4 + v * 0.45)
  const local = new Vector3().copy(target).sub(s.position).applyQuaternion(s.rotation.clone().invert())
  const steering = (Math.atan2(2 * s.spec.wheelbase * local.x, local.lengthSq()) * (1 + v * 0.065)) / 0.56
  let k = 0
  for (let d = 0; d < 40; d += 4) k = Math.max(k, point(d).tangent.angleTo(point(d + 6).tangent) / 6)
  const desired = Math.min(14, Math.sqrt(3 / Math.max(k, 0.001)), point(7).surface === 'ice' ? 7 : 20)
  run.step(s, {
    steer: clamp(steering, -1, 1),
    throttle: clamp((desired - v) * 0.52, 0, 1),
    brake: clamp((v - desired) * 0.42, 0, 1),
    handbrake: 0,
  })
  if (i % 120 === 0) {
    const resets = s.resets - startResets
    const h = stage.contact(s.position, s.distance)
    if (s.distance - prev < 0.5) idle++
    else idle = 0
    if (idle > 4 || resets > 0 || !Number.isFinite(v))
      throw Error(JSON.stringify({ i, v, prev, d: s.distance, steering, desired, resets, h }))
    worst = Math.max(worst, Math.abs(h.lateral))
    if (s.distance > next) {
      console.log('m', Math.round(s.distance), 'speed', v.toFixed(2), 'max offset', worst.toFixed(2))
      next += 1000
    }
    prev = s.distance
  }
  while (s.distance >= stage.checkpoints[checks]?.distance) checks++
}
const resets = s.resets - startResets
const usPerTick = (1000 * (performance.now() - started)) / run.ticks
console.log({
  id,
  season,
  finished: s.finished,
  d: s.distance,
  worst,
  resets,
  checks,
  sectors: run.splits.length,
  ghostBytes: run.best?.poses.byteLength,
  usPerTick,
})
s.dispose()
if (
  !s.finished ||
  checks !== stage.checkpoints.length ||
  resets ||
  run.invalid ||
  !run.best ||
  run.splits.length !== run.gates.length
)
  process.exitCode = 1
