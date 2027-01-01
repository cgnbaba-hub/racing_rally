import { Vector3 } from 'three/webgpu';
import { softTurn } from './input.js';

const DEG = 180 / Math.PI;
const unit = ([x, z]) => {
  const length = Math.hypot(x, z);
  return [x / length, z / length];
};

// A real crossing in Schlieren, 14 metres wide with open space around it.
const CROSSING = [33.1, -695.3];
const BERNSTRASSE = unit([0.997, 0.08]);

// One corner seen from its crossing point. side is −1 for a left and 1 for a right-hander.
export class Corner {
  constructor(side) {
    this.side = side;
    [this.x, this.z] = CROSSING;
    this.width = 14.2;
    this.into = BERNSTRASSE;
    const turn = side > 0 ? 82 / DEG : -97 / DEG;
    const [x, z] = this.into;
    this.out = [x * Math.cos(turn) - z * Math.sin(turn), x * Math.sin(turn) + z * Math.cos(turn)];
  }

  // `before` metres ahead of the crossing and `lateral` metres right of the centre.
  entry(before, lateral) {
    const [x, z] = this.into;
    return { x: this.x - x * before - z * lateral, z: this.z - z * before + x * lateral };
  }

  exit(after, lateral) {
    const [x, z] = this.out;
    return { x: this.x + x * after - z * lateral, z: this.z + z * after + x * lateral };
  }

  // Where the car is. Angles in degrees, positive in the direction of the corner.
  read(vehicle) {
    const { into, out, side } = this;
    const px = vehicle.position.x - this.x;
    const pz = vehicle.position.z - this.z;
    const nose = new Vector3(0, 0, -1).applyQuaternion(vehicle.rotation);
    const angle = ([x, z]) => Math.atan2(nose.x * z - nose.z * x, nose.x * x + nose.z * z) * DEG;
    return {
      before: -(px * into[0] + pz * into[1]),
      entryLateral: pz * into[0] - px * into[1],
      after: px * out[0] + pz * out[1],
      exitLateral: pz * out[0] - px * out[1],
      entryAngle: angle(into) * side,
      left: angle(out) * side,
      drift: -vehicle.drift * DEG * side,
      speed: vehicle.speed * 3.6,
    };
  }
}

export const DRIFT = { speed: 44, start: 18, lateral: 3.4, release: 16, hold: 26, leave: 30 };
// Snow carries the car further out, so the approach is a little slower.
export const driftSpeed = ({ season }) => (season === 'winter' ? DRIFT.speed - 5 : DRIFT.speed);
export const KEYS = { turn: 0, gas: 0, brake: 0, hand: 0 };

// The driving instructor. It only presses keys, so the same rules drive the demonstration
// and tell the player what to press next.
export class DriftTeacher {
  phase = 'approach';
  time = 0;
  constructor(corner) {
    this.corner = corner;
  }

  next(vehicle, dt) {
    const { corner } = this;
    const { side } = corner;
    const at = corner.read(vehicle);
    this.time += dt;
    const go = (phase) => {
      this.phase = phase;
      this.time = 0;
    };
    if (this.phase === 'approach' && at.before < DRIFT.start) go('throw');
    if (this.phase === 'throw' && (at.drift > DRIFT.release || this.time > 1.1)) go('catch');
    if (this.phase === 'catch' && at.left < DRIFT.leave) go('leave');
    switch (this.phase) {
      case 'approach': {
        // Stay on the outside of the road.
        const off = at.entryLateral + side * DRIFT.lateral;
        const pace = driftSpeed(vehicle);
        const aim = -off * 2.2 - at.entryAngle * side * -1;
        return {
          ...KEYS,
          turn: Math.abs(aim) > 2.5 ? Math.sign(aim) : 0,
          gas: Number(at.speed < pace),
          brake: Number(at.speed > pace + 6),
        };
      }
      case 'throw':
        return { ...KEYS, turn: side, hand: 1 };
      case 'catch':
        return { ...KEYS, turn: at.drift > DRIFT.hold ? -side : at.drift < 13 && at.left > 25 ? side : 0, gas: 1 };
      default: {
        const aim = at.left * side + (side * 2.5 - at.exitLateral) * 1.5 + vehicle.drift * DEG * 0.7;
        return { ...KEYS, turn: Math.abs(aim) > 5 ? Math.sign(aim) : 0, gas: 1 };
      }
    }
  }
}

// Turns pressed keys into the input of the car, with the same soft steering as the keyboard.
export class Keyboard {
  steer = 0;
  gas = 0;
  input(keys, dt) {
    this.steer = softTurn(this.steer, keys.turn, dt);
    this.gas = keys.gas ? Math.min(1, this.gas + dt / 0.19) : 0;
    return { steer: this.steer, throttle: this.gas, brake: keys.brake * 0.7, handbrake: keys.hand };
  }
}
