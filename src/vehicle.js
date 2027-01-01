import RAPIER from '@dimforge/rapier3d-compat';
import { Quaternion, Vector3 } from 'three/webgpu';
import { VEHICLES } from './cars/specs.js';
import { STEP } from './run.js';
import { SEASONS, tyreGrip } from './seasons.js';
import { SURFACES } from './surfaces.js';
import { clamp, tyreForce } from './tyre.js';

const RPM_PER_RAD = 30 / Math.PI;
const GRAVITY = 9.81;
const ZERO = { x: 0, y: 0, z: 0 };
const DRIVE_EFFICIENCY = 0.92;
const ENGINE_INERTIA = 0.16;
const SUBSTEPS = 8;
const RAD = Math.PI / 180;
// Bei diesem Schlupf überträgt der Reifen am meisten Kraft (Maximum von tyreForce).
const BEST_SLIP = 0.12;
const MAX_LOCK = 0.61;

export const TEST_AREA = { side: 140, back: 85, end: 580 };
export const TEST_WALLS = [
  [0, TEST_AREA.back + 1, TEST_AREA.side, 1],
  [0, -TEST_AREA.end - 1, TEST_AREA.side, 1],
  ...[-1, 1].map((side) => [
    side * (TEST_AREA.side + 1),
    (TEST_AREA.back - TEST_AREA.end) / 2,
    1,
    (TEST_AREA.back + TEST_AREA.end) / 2,
  ]),
];

export function engineTorque(rpm, spec) {
  const curve = spec.torqueNmByRpm;
  for (let i = 1; i < curve.length; i++) {
    const [rpm0, torque0] = curve[i - 1];
    const [rpm1, torque1] = curve[i];
    if (rpm <= rpm1) return torque0 + (torque1 - torque0) * clamp((rpm - rpm0) / (rpm1 - rpm0), 0, 1);
  }
  return 0;
}

export class Drivetrain {
  gear = 1;
  rpm = 1000;
  shift = 0;
  clutch = 0;

  constructor(spec) {
    this.spec = spec;
  }

  get ratio() {
    const { reverseRatio, ratios, finalDrive } = this.spec;
    return (this.gear < 0 ? reverseRatio : ratios[this.gear - 1]) * finalDrive;
  }

  // Verteilt das Motormoment auf die vier Räder (VL, VR, HL, HR). Läuft in feinen Teilschritten,
  // damit die Kupplung steif genug sein kann.
  distribute(speed, wheels, throttle, { handbrake, brake }, frontFraction, dt) {
    const spec = this.spec;
    const omega = wheels.map((wheel) => wheel.omega);
    this.shift = Math.max(0, this.shift - dt);
    if (this.gear > 0 && !this.shift) this.selectGear((speed * this.ratio * RPM_PER_RAD) / spec.wheelRadius);
    const ratio = this.ratio;
    const roadRpm = (speed * ratio * RPM_PER_RAD) / spec.wheelRadius;

    const front = frontFraction;
    const rear = 1 - front;
    const frontOmega = (omega[0] + omega[1]) / 2;
    const rearOmega = (omega[2] + omega[3]) / 2;
    const wheelRpm = (front * frontOmega + rear * rearOmega) * ratio * RPM_PER_RAD;
    // Bremse und Gas zusammen im Stand: Kupplung offen, Motor auf Startdrehzahl (Launch Control).
    const staged = brake > 0.3 && throttle > 0.1 && Math.abs(speed) < 1;
    const open = this.shift || handbrake > 0.2 || staged;
    // Beim Anfahren mit Vollgas schleift die Kupplung, bis der Motor im nutzbaren Drehzahlband ist.
    const launch = throttle * 0.5 * spec.limiter;
    this.clutch = open
      ? 0
      : clamp(Math.max((this.rpm - 1050) / (1350 + launch), (roadRpm - 750) / (700 + launch * 0.8)), 0, 1);

    const coupling =
      1 / ENGINE_INERTIA + (ratio ** 2 * DRIVE_EFFICIENCY * (front ** 2 + rear ** 2)) / (spec.wheelInertia * 2);
    const stiffness = Math.min(1.6, 0.8 / (dt * RPM_PER_RAD * coupling));
    const clutchTorque =
      clamp((this.rpm - wheelRpm) * stiffness, -spec.clutchNm, spec.clutchNm) * this.clutch;
    const cutOff = staged ? 0.72 * spec.limiter : spec.limiter;
    const engine = this.shift || this.rpm > cutOff ? 0 : engineTorque(this.rpm, spec) * throttle;
    // Die Drehmomentkurven gelten an der Kurbelwelle, Reibung zählt deshalb nur ohne Gas (Motorbremse).
    const friction = 3 + (15 + this.rpm * 0.009) * (1 - throttle);
    this.rpm = clamp(
      this.rpm + ((engine - clutchTorque - friction) * dt * RPM_PER_RAD) / ENGINE_INERTIA,
      1000,
      spec.limiter + 350,
    );

    const torque = clutchTorque * ratio * DRIVE_EFFICIENCY;
    const centre = front && handbrake < 0.2 ? clamp((rearOmega - frontOmega) * 17, -280, 280) : 0;
    const axle = (left, axleTorque, driven) => {
      const lock = driven ? clamp((omega[left + 1] - omega[left]) * 11, -175, 175) : 0;
      return [axleTorque / 2 + lock, axleTorque / 2 - lock];
    };
    return [...axle(0, torque * front + centre, front > 0), ...axle(2, torque * rear - centre, true)];
  }

  selectGear(roadRpm) {
    const { ratios, gears, limiter, shiftUp, shiftDown, shiftSeconds } = this.spec;
    const before = this.gear;
    const nextRpm = (roadRpm * ratios[this.gear]) / ratios[this.gear - 1];
    const spinning = this.rpm >= limiter - 75 && nextRpm > shiftDown + 150;
    if ((roadRpm > shiftUp || spinning) && this.gear < gears) this.gear++;
    else if (roadRpm < shiftDown && this.gear > 1) this.gear--;
    if (before !== this.gear) this.shift = shiftSeconds;
  }
}

function createWheel(surface = 'snow') {
  return { surface, omega: 0, spin: 0, compression: 0, slip: 0, angle: 0, load: 0, fx: 0, fy: 0, abs: false };
}

export class Vehicle {
  world = new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 });
  events = new RAPIER.EventQueue(true);
  impact = 0;
  resets = 0;
  // `calm` keeps the rear in line unless the handbrake asks for a slide.
  assists = { abs: true, tc: true, esp: true, steer: true, calm: false, difficulty: 0.55 };
  loose = 0;
  steering = 0;
  speed = 0;
  forwardSpeed = 0;
  drift = 0;
  tc = false;
  esp = false;
  cut = 0;
  slideTime = 0;
  position = new Vector3();
  rotation = new Quaternion();
  previous = new Vector3();
  previousRotation = new Quaternion();
  override = undefined;
  distance = 0;
  finished = false;
  parked = false;

  constructor(stage, distance = 0, id = 'yaris', season = 'winter') {
    this.id = id;
    this.season = season;
    this.stage = stage;
    const spec = (this.spec = VEHICLES[id]);
    this.surface = SEASONS[season].defaultSurface;
    this.wheels = Array.from({ length: 4 }, () => createWheel(this.surface));
    this.drive = new Drivetrain(spec);
    this.offset = new Vector3(0, -spec.cgHeight, (spec.frontFraction - 0.5) * spec.wheelbase);

    const [x, y, z] = spec.inertia;
    this.world.timestep = STEP;
    this.body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setCcdEnabled(true)
        .setAdditionalMassProperties(spec.mass, ZERO, { x, y, z }, { ...ZERO, w: 1 }),
    );
    this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(spec.width / 2 - 0.03, spec.height * 0.31, spec.length / 2 - 0.04)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS)
        .setTranslation(0, 0.12, this.offset.z)
        .setMass(0)
        .setFriction(0.5),
      this.body,
    );
    if (stage) stage.collide(this.world);
    else {
      this.world.createCollider(RAPIER.ColliderDesc.cuboid(150, 1, 600).setTranslation(0, -1, 0));
      for (const [wx, wz, halfX, halfZ] of TEST_WALLS)
        this.world.createCollider(RAPIER.ColliderDesc.cuboid(halfX, 0.65, halfZ).setTranslation(wx, 0.65, wz));
    }
    this.reset(distance);
  }

  reset(distance = this.distance) {
    const { spec, body } = this;
    const pose = this.stage?.city
      ? this.stage.pose(this.resets ? this.position : null, this.rotation)
      : this.stage?.pose(clamp(distance, 3, this.stage.length - 6));
    this.distance = pose?.distance ?? 0;
    this.finished = false;
    this.parked = !!pose;
    this.rotation.copy(pose?.rotation ?? new Quaternion());
    this.position.copy(pose?.position ?? new Vector3());
    this.previous.copy(this.position);
    this.previousRotation.copy(this.rotation);
    body.setTranslation(this.position.clone().sub(this.offset.clone().applyQuaternion(this.rotation)), true);
    body.setRotation(this.rotation, true);
    body.setAngvel(ZERO, true);
    body.setLinvel(ZERO, true);
    body.resetForces(true);
    body.resetTorques(true);
    this.drive = new Drivetrain(spec);
    this.resets++;
    this.impact = this.cut = this.speed = this.forwardSpeed = this.steering = this.drift = this.slideTime = 0;
    this.tc = this.esp = false;
    this.loose = 0;
    this.spare = 1;
    this.surface =
      this.override ??
      this.stage?.contact(this.position, this.distance).surface ??
      SEASONS[this.season].defaultSurface;
    this.wheels = Array.from({ length: 4 }, () => createWheel(this.surface));
    if (this.stage)
      this.wheels.forEach((wheel, i) => {
        wheel.load = this.staticLoad(i < 2);
      });
  }

  // Setzt das Auto an eine Stelle, heading ist die Fahrtrichtung [x, z].
  place(x, z, [dx, dz]) {
    this.reset();
    this.rotation.setFromAxisAngle(new Vector3(0, 1, 0), Math.atan2(-dx, -dz));
    this.position.set(x, 0, z);
    this.previous.copy(this.position);
    this.previousRotation.copy(this.rotation);
    this.body.setTranslation(this.position.clone().sub(this.offset.clone().applyQuaternion(this.rotation)), true);
    this.body.setRotation(this.rotation, true);
  }

  // In einer Sackgasse: auf der Strasse wenden.
  turnAround() {
    this.rotation.premultiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI));
    this.reset();
  }

  dispose() {
    this.events.free();
    this.world.free();
  }

  reverse() {
    if (this.speed < 1) this.drive.gear = this.drive.gear < 0 ? 1 : -1;
  }

  staticLoad(front) {
    const { mass, frontFraction } = this.spec;
    return (mass * GRAVITY * (front ? frontFraction : 1 - frontFraction)) / 2;
  }

  // Leichtere Schwierigkeit gibt etwas mehr Haftung (bis 13 %).
  gripFactor(surface) {
    return (1 + (1 - this.assists.difficulty) * 0.13) * tyreGrip(this.season, this.spec, surface);
  }

  // Lenkung. Rechts ist positiv. Bei hohem Tempo wird der Einschlag kleiner, rutscht das Auto quer,
  // steht in Gegenlenkrichtung wieder fast der volle Einschlag zur Verfügung.
  // `guide` ist der Radwinkel einer Steuerhilfe und ihr Anteil, siehe driver.js.
  steer(input, forward, guide) {
    const ease = 1 - this.assists.difficulty;
    let normal = 0.56 / (1 + forward * (0.049 + 0.035 * ease));
    // More lock than the front tyres can use only makes them slide.
    if (this.calm && forward > 4) normal = Math.min(normal, 0.17 + (this.spec.wheelbase * this.bite) / forward ** 2);
    const slide = forward > 4 ? this.drift : 0;
    const counter = clamp(Math.abs(slide) + 0.12, normal, MAX_LOCK);
    const limit = input * slide > 0 ? counter : normal;
    // Lenkhilfe: Wie der Nachlauf echter Vorderräder zieht sie die Lenkung in Fahrtrichtung.
    const strength = this.assists.steer ? 0.42 + 0.4 * ease : 0.12;
    const align = Math.sign(slide) * Math.max(0, Math.abs(slide) - 4 * RAD) * strength;
    let target = clamp(input * limit + align, -MAX_LOCK, MAX_LOCK);
    if (guide) {
      // Die Hilfe kennt das Tempo der Kurve und darf darum weiter einschlagen.
      const reach = Math.min(MAX_LOCK, normal * 1.6);
      const aided = clamp(guide.angle, Math.min(0, slide) - reach, Math.max(0, slide) + reach);
      target = clamp(target + (aided - target) * guide.weight, -MAX_LOCK, MAX_LOCK);
    }
    const quick = guide || target * this.steering <= 0 || input * slide > 0;
    const rate = (quick ? 3.6 : 2.1) * STEP;
    this.steering += clamp(target - this.steering, -rate, rate);
  }

  // Traktionskontrolle: lässt nur so viel Motormoment zu, wie die Antriebsräder übertragen können.
  limitThrottle(input, forward, frontFraction) {
    const driven = this.spec.drive === 'AWD' ? this.wheels : this.wheels.slice(2);
    const gear = Math.sign(this.drive.gear);
    const slip = Math.max(...driven.map((wheel) => wheel.slip * gear));
    if (!this.assists.tc || input <= 0 || !this.drive.clutch) {
      this.cut = 0;
      this.tc = false;
      return input;
    }
    // Im Drift darf die Hinterachse stärker durchdrehen, sonst fängt sich das Auto sofort.
    const sliding = this.calm ? 0 : clamp((Math.abs(this.drift) - 7 * RAD) / (16 * RAD), 0, 1) * clamp(forward / 6, 0, 1);
    const target = (this.calm ? 0.07 : BEST_SLIP) + 0.22 * sliding;
    const grip = (from) =>
      [from, from + 1].reduce((sum, i) => {
        const wheel = this.wheels[i];
        return sum + wheel.load * SURFACES[wheel.surface].mu * this.gripFactor(wheel.surface);
      }, 0);
    let force = grip(2) / (1 - frontFraction);
    if (frontFraction) force = Math.min(force, grip(0) / frontFraction);
    const available = (force * this.spec.wheelRadius) / (Math.abs(this.drive.ratio) * DRIVE_EFFICIENCY);
    let allowed = available * clamp(1.12 + 0.7 * sliding + (target - slip) * 6, 0.04, 3);
    if (this.calm) allowed *= this.spare;
    const limit = clamp(allowed / Math.max(1, engineTorque(this.drive.rpm, this.spec)), 0, 1);
    const throttle = Math.min(input, limit);
    this.cut = 1 - throttle / input;
    this.tc = this.cut > 0.06;
    return throttle;
  }

  // ESP: verhindert Dreher. Kleine und gewollte Drifts bleiben erlaubt.
  stabilise(input, forward, signedForward, grip) {
    if (this.calm) return this.holdLine(forward, signedForward, grip);
    const angle = Math.abs(this.drift);
    const wanted = input.handbrake > 0.1 || (angle > 8 * RAD && (input.throttle > 0.35 || input.steer * this.drift > 0));
    this.slideTime = clamp(this.slideTime + (wanted ? 4 : -1.2) * STEP, 0, 1);
    const allowed = (13 + 25 * this.slideTime) * RAD;
    const yawRate = this.body.angvel().y;
    const growing = yawRate * this.drift > 0;
    this.esp = this.assists.esp && forward > 3 && input.handbrake < 0.1 && angle > allowed && growing;
    if (!this.esp) return;
    const limit = (grip * GRAVITY) / Math.max(2, forward);
    const reference = clamp((-signedForward * Math.tan(this.steering)) / this.spec.wheelbase, -limit, limit);
    const strength = clamp((angle - allowed) / (8 * RAD), 0.25, 1);
    const max = 4200 * grip * (2 - this.assists.difficulty);
    this.body.addTorque({ x: 0, y: clamp((reference - yawRate) * 5200 * strength, -max, max), z: 0 }, true);
  }

  get calm() {
    return this.assists.calm && this.loose <= 0;
  }

  // Keeps the car turning as the front wheels point, before the rear steps out.
  holdLine(forward, signedForward, grip) {
    const yaw = this.body.angvel().y;
    const fast = clamp((forward - 3) / 4, 0, 1);
    const most = (0.92 * grip * GRAVITY) / Math.max(3, forward);
    const wish = (-signedForward * Math.tan(this.steering)) / (this.spec.wheelbase * (1 + forward * forward * 0.0012));
    const error = clamp(wish, -most, most) - yaw;
    const slide = Math.sign(this.drift) * Math.max(0, Math.abs(this.drift) - 2.5 * RAD);
    this.esp = fast > 0 && (Math.abs(slide) > 2 * RAD || Math.abs(error) > 0.25);
    const max = 9000 * grip;
    const torque = this.spec.inertia[1] * (5 * error - 14 * slide);
    this.body.addTorque({ x: 0, y: clamp(torque, -max, max) * fast, z: 0 }, true);
  }

  // Allrad: im Drift geht mehr Moment nach hinten, damit sich das Auto mit dem Gas halten lässt.
  frontTorque(throttle) {
    const { drive, frontTorqueFraction } = this.spec;
    if (drive !== 'AWD') return 0;
    const sliding = this.calm ? 0 : clamp((Math.abs(this.drift) - 5 * RAD) / (15 * RAD), 0, 1);
    return frontTorqueFraction * (1 - 0.5 * sliding * throttle);
  }

  step(input) {
    this.impact = 0;
    const { spec, body } = this;
    if (this.stage) {
      this.surface = this.override ?? this.stage.contact(this.position, this.distance).surface;
      if (this.finished || (this.parked && input.throttle < 0.01)) {
        // Auch im Stand am Berg sollen die Vorderräder auf den Stick reagieren.
        if (!this.finished) this.steer(input.steer, 0, input.guide);
        for (const wheel of this.wheels) wheel.surface = this.surface;
        return;
      }
      this.parked = false;
    }
    body.resetForces(true);
    body.resetTorques(true);
    const velocity = new Vector3().copy(body.linvel());
    const rotation = this.rotation;
    const ahead = new Vector3(0, 0, -1).applyQuaternion(rotation).setY(0).normalize();
    const right = new Vector3(-ahead.z, 0, ahead.x);
    const up = new Vector3(0, 1, 0).applyQuaternion(rotation);
    const signedForward = velocity.dot(ahead);
    const forward = Math.abs(signedForward);
    const grip = SURFACES[this.surface].mu * this.gripFactor(this.surface);

    this.loose = input.handbrake > 0.1 ? 1.6 : Math.max(0, this.loose - (Math.abs(this.drift) < 9 * RAD ? 4 : 1) * STEP);
    this.bite = grip * GRAVITY;
    // Grip that cornering leaves for the engine and the rear brakes.
    const used = clamp(Math.abs(body.angvel().y * forward) / this.bite, 0, 0.97);
    this.spare = clamp(Math.sqrt(1 - used * used) - Math.max(0, Math.abs(this.drift) - 5 * RAD) * 3, 0.1, 1);
    this.steer(input.steer, forward, input.guide);
    const front = this.frontTorque(input.throttle);
    const throttle = this.limitThrottle(input.throttle, forward, front);
    const contacts = this.wheels.map((_, i) => this.touch(i, { ahead, right, up }));
    const dt = STEP / SUBSTEPS;
    for (let n = 0; n < SUBSTEPS; n++) {
      const torque = this.drive.distribute(
        signedForward,
        this.wheels,
        throttle,
        input,
        front,
        dt,
      );
      for (let i = 0; i < 4; i++) this.spinWheel(i, contacts[i], torque[i], input, dt);
    }
    contacts.forEach(({ point, rolling, sideways, normal }, i) => {
      const wheel = this.wheels[i];
      wheel.spin += wheel.omega * STEP;
      const force = rolling
        .multiplyScalar(wheel.fx)
        .addScaledVector(sideways, wheel.fy)
        .addScaledVector(normal, wheel.load);
      body.addForceAtPoint(force, point, true);
    });
    this.stabilise(input, forward, signedForward, grip);

    const air = 0.6125 * this.speed;
    body.addForce(
      velocity.multiplyScalar(-air * spec.dragArea).setY(-air * this.speed * spec.downforceArea),
      true,
    );
    this.previous.copy(this.position);
    this.previousRotation.copy(rotation);
    this.stage?.walls?.(this.world, this.position);
    this.world.step(this.events);
    this.events.drainCollisionEvents((_a, _b, started) => {
      if (started) this.impact = clamp(this.speed / 15, 0.08, 1);
    });
    const next = body.rotation();
    rotation.set(next.x, next.y, next.z, next.w);
    this.position.copy(this.offset).applyQuaternion(rotation).add(body.translation());
    const local = new Vector3().copy(body.linvel()).applyQuaternion(rotation.clone().invert());
    this.speed = Math.hypot(local.x, local.z);
    this.forwardSpeed = -local.z;
    this.drift = Math.atan2(local.x, Math.max(0.5, Math.abs(local.z)));
    if (this.stage?.city) {
      this.distance += this.speed * STEP;
      if (up.y < 0.35 || this.position.y < -1) this.reset();
    } else if (this.stage) this.followStage(input, up);
  }

  // Radlast, Schräglaufwinkel und Haftung eines Rads für diesen Physikschritt.
  touch(i, { ahead, right, up }) {
    const { spec, body } = this;
    const wheel = this.wheels[i];
    const front = i < 2;
    const axle = front ? 0 : 1;
    const point = new Vector3(((i % 2) - 0.5) * spec.track, 0, (axle - 0.5) * spec.wheelbase)
      .applyQuaternion(this.rotation)
      .add(this.position);
    const contact = this.stage?.contact(point, this.distance);
    const normal = contact?.normal ?? new Vector3(0, 1, 0);
    wheel.surface = this.override ?? contact?.surface ?? this.surface;
    const surface = SURFACES[wheel.surface];

    const depth = (((contact?.height ?? 0) - point.y) * normal.y) / Math.max(0.2, up.dot(normal));
    wheel.compression = clamp(depth, -0.14, 0.16);
    point.addScaledVector(up, wheel.compression);
    const velocity = new Vector3().copy(body.velocityAtPoint(point));
    const spring = spec.springRate[axle] * wheel.compression - spec.damping[axle] * velocity.dot(normal);
    wheel.load = depth < -0.14 || up.y < 0.4 ? 0 : clamp(this.staticLoad(front) + spring, 0, 18000);

    const angle = front ? this.steering : 0;
    const rolling = ahead.clone().multiplyScalar(Math.cos(angle)).addScaledVector(right, Math.sin(angle));
    rolling.projectOnPlane(normal).normalize();
    const sideways = rolling.clone().cross(normal).normalize();
    const speed = rolling.dot(velocity);
    wheel.angle = Math.atan2(sideways.dot(velocity), Math.max(Math.abs(speed), 1.65));

    const loadFactor = clamp(1 - (wheel.load - 3000) * 23e-6, 0.8, 1.08);
    const grip = wheel.load * surface.mu * this.gripFactor(wheel.surface) * loadFactor;
    wheel.fx = wheel.fy = 0;
    wheel.abs = false;
    return { point, rolling, sideways, normal, speed, grip, drag: surface.rolling * wheel.load * spec.wheelRadius };
  }

  spinWheel(i, { speed, grip, drag }, torque, input, dt) {
    const { wheelRadius, wheelInertia } = this.spec;
    const wheel = this.wheels[i];
    const footbrake = (i < 2 ? 1650 : 1050 * (this.calm ? 0.35 + 0.65 * this.spare : 1)) * input.brake;
    const handbrake = i < 2 ? 0 : input.handbrake * 2600;
    wheel.slip = (wheel.omega * wheelRadius - speed) / Math.max(2.5, Math.abs(speed));
    const { fx, fy } = tyreForce(wheel.slip, wheel.angle, grip);
    const release =
      this.assists.abs && footbrake > 0 && Math.abs(speed) > 1.5 && wheel.slip * Math.sign(speed) < -0.12;
    wheel.abs ||= release;
    wheel.omega += ((torque - fx * wheelRadius) * dt) / wheelInertia;
    const stop = ((handbrake + (release ? 0 : footbrake) + drag) * dt) / wheelInertia;
    wheel.omega -= clamp(wheel.omega, -stop, stop);
    wheel.fx += fx / SUBSTEPS;
    wheel.fy += fy / SUBSTEPS;
  }

  followStage(input, up) {
    const { stage, body } = this;
    const contact = stage.contact(this.position, this.distance);
    this.distance = contact.distance;
    this.surface = this.override ?? contact.surface;
    if (this.distance >= stage.length - 3) {
      this.finished = true;
      this.distance = stage.length;
      this.speed = this.forwardSpeed = 0;
      body.setLinvel(ZERO, true);
      this.previous.copy(this.position);
      this.previousRotation.copy(this.rotation);
    } else if (
      this.position.y < contact.height - 1 ||
      Math.abs(contact.lateral) > contact.width / 2 + 1.7 ||
      up.y < 0.35
    ) {
      this.reset();
    } else if (this.speed < 0.1 && input.brake > 0.7 && !input.throttle) {
      this.parked = true;
      body.setLinvel(ZERO, true);
      body.setAngvel(ZERO, true);
    }
  }
}
