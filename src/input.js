import { SwitchProReader } from './switchPro.js';
import { clamp } from './tyre.js';

export const ACTIONS = [
  'left', 'right', 'throttle', 'brake', 'handbrake', 'camera', 'reset', 'telemetry', 'pause', 'reverse', 'scheme',
  'blinkLeft', 'blinkRight', 'map', 'hud',
];
export const PAD_ACTIONS = ACTIONS.slice(2);
const STORAGE_KEY = 'racing-rally.input.v2';
const OLD_STORAGE_KEY = 'racing-rally.input.v1';
const DEFAULT_KEYS = {
  left: 'KeyA', right: 'KeyD', throttle: 'KeyW', brake: 'KeyS', handbrake: 'Space',
  camera: 'KeyC', reset: 'KeyR', telemetry: 'KeyT', pause: 'Escape', reverse: 'KeyX', scheme: 'KeyV', blinkLeft: 'KeyQ', blinkRight: 'KeyE', map: 'KeyM', hud: 'KeyH',
};
const DEFAULT_BUTTONS = {
  throttle: 7, brake: 6, handbrake: 0, camera: 1, reset: 2, telemetry: 3, pause: 9, reverse: 4, scheme: 5, blinkLeft: 10, blinkRight: 11, map: 8, hud: 12,
};
const FIXED_KEYS = { left: ['ArrowLeft'], right: ['ArrowRight'], throttle: ['ArrowUp'], brake: ['ArrowDown'] };
const DEFAULT_DEADZONE = 0.1;
// Ohne eingelernten Stick lenken beide Sticks, der weiter ausgelenkte gewinnt.
const STICK_AXES = [0, 2];
// Viele Sticks erreichen über Bluetooth nicht ±1. Ab diesem Weg gilt voller Einschlag, bis mehr gemessen wird.
const START_REACH = 0.72;
const REST_SAMPLES = 20;

const unit = (value) => clamp(Number.isFinite(value) ? value : 0, 0, 1);
const pressure = (button) => unit(typeof button === 'number' ? button : button?.value || Number(!!button?.pressed));
const validIndex = (value) => Number.isInteger(value) && value >= 0;

function readStorage(key) {
  try {
    return JSON.parse(globalThis.localStorage?.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

// Steuerkreuz als Tasten 14/15 oder, bei unbekannten Controllern, als "Hat" auf Achse 9.
function dpadSteer(pad) {
  if (pad.mapping === 'standard')
    return Number(pressure(pad.buttons[15]) > 0.5) - Number(pressure(pad.buttons[14]) > 0.5);
  const hat = pad.axes[9];
  if (!(hat >= -1 && hat <= 1)) return 0;
  const direction = Math.round(((hat + 1) * 7) / 2);
  return Number(direction >= 1 && direction <= 3) - Number(direction >= 5 && direction <= 7);
}

// Kurz tippen lenkt wenig, halten lenkt immer mehr. Zurück zur Mitte geht es schneller.
export function softTurn(now, turn, dt) {
  const grows = turn && now * turn >= 0 && Math.abs(turn) > Math.abs(now);
  const rate = !grows ? 10 : Math.abs(now) < 0.25 ? 2.8 : 2;
  return now + clamp(turn - now, -rate * dt, rate * dt);
}

// Small movements of a stick or slider steer much less, so the car keeps straight easily.
export function calmCentre(value) {
  const size = clamp((Math.abs(value) - 0.04) / 0.96, 0, 1);
  return Math.sign(value) * (0.45 * size + 0.55 * size ** 3);
}

export class Input {
  bindings = { ...DEFAULT_KEYS };
  buttons = { ...DEFAULT_BUTTONS };
  axisBindings = { throttle: null, brake: null };
  // Eingelernte Lenkung: { axis, center, left, right } mit den Rohwerten des Sticks. null = automatisch.
  steering = null;
  deadzone = DEFAULT_DEADZONE;
  direct = new SwitchProReader();

  gamepadName = '';
  gamepadAvailable = true;
  switchPro = false;
  devices = [];
  activeGamepad = null;
  activeGamepadIndex = null;
  selectedGamepadIndex = null;
  // Written by the on-screen controls, see touch.js.
  touch = { steer: 0, turn: 0, throttle: 0, brake: 0, handbrake: 0 };
  turned = 0;
  // Last raw state, for the key display of the driving school.
  held = { turn: 0, throttle: 0, brake: 0, handbrake: 0 };
  gas = 0;
  brakePressure = 0;
  heldKeys = new Set();
  pending = new Set();
  gamepadHeld = new Set();
  eventPads = new Map();
  rest = new Map();

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', (e) => this.onKeyDown(e));
      window.addEventListener('keyup', (e) => this.onKeyUp(e));
      window.addEventListener('blur', () => this.clear());
      window.addEventListener('gamepadconnected', (e) => this.eventPads.set(e.gamepad.index, e.gamepad));
      window.addEventListener('gamepaddisconnected', (e) => {
        this.eventPads.delete(e.gamepad.index);
        this.rest.delete(e.gamepad.index);
        if (this.activeGamepadIndex === e.gamepad.index) this.resetActivePad();
      });
      if (SwitchProReader.available) this.direct.restore().catch(() => {});
    }
    this.load();
  }

  load() {
    const saved = readStorage(STORAGE_KEY);
    // Tastenbelegung aus der alten Version übernehmen, deren Lenkachse aber nicht: Sie konnte falsch sein.
    const old = saved ?? readStorage(OLD_STORAGE_KEY);
    if (!old || typeof old !== 'object') return;
    for (const action of ACTIONS) {
      const key = old.bindings?.[action];
      if (typeof key === 'string' && key) this.bindings[action] = key;
    }
    for (const action of PAD_ACTIONS)
      if (validIndex(old.buttons?.[action])) this.buttons[action] = old.buttons[action];
    for (const pedal of ['throttle', 'brake'])
      if (validIndex(old.axisBindings?.[pedal])) this.axisBindings[pedal] = old.axisBindings[pedal];
    if (!saved) return;
    if (Number.isFinite(saved.deadzone)) this.deadzone = clamp(saved.deadzone, 0, 0.9);
    const s = saved.steering;
    if (validIndex(s?.axis) && [s.center, s.left, s.right].every(Number.isFinite)) this.steering = s;
  }

  save() {
    const { bindings, buttons, axisBindings, steering, deadzone } = this;
    try {
      globalThis.localStorage?.setItem(
        STORAGE_KEY,
        JSON.stringify({ bindings, buttons, axisBindings, steering, deadzone }),
      );
    } catch {}
  }

  defaults() {
    this.bindings = { ...DEFAULT_KEYS };
    this.buttons = { ...DEFAULT_BUTTONS };
    this.axisBindings = { throttle: null, brake: null };
    this.steering = null;
    this.deadzone = DEFAULT_DEADZONE;
    this.rest.clear();
    this.selectGamepad(null);
    this.clear();
    this.save();
  }

  selectGamepad(index) {
    this.selectedGamepadIndex = index;
    if (index !== this.activeGamepadIndex) this.resetActivePad();
  }

  resetActivePad() {
    this.activeGamepadIndex = null;
    this.activeGamepad = null;
    this.gamepadName = '';
    this.gamepadHeld.clear();
  }

  actionsFor(code) {
    return ACTIONS.filter((action) => this.bindings[action] === code || FIXED_KEYS[action]?.includes(code));
  }

  onKeyDown(event) {
    const target = event.target;
    const typing =
      ['input', 'textarea', 'select'].includes(target?.tagName?.toLowerCase()) || target?.isContentEditable === true;
    if (typing || event.altKey || event.ctrlKey || event.metaKey) return;
    const actions = this.actionsFor(event.code);
    if (!actions.length) return;
    event.preventDefault();
    if (event.repeat || this.heldKeys.has(event.code)) return;
    this.heldKeys.add(event.code);
    for (const action of actions) this.pending.add(action);
  }

  onKeyUp(event) {
    this.heldKeys.delete(event.code);
  }

  keyHeld(action) {
    return (
      this.heldKeys.has(this.bindings[action]) || !!FIXED_KEYS[action]?.some((code) => this.heldKeys.has(code))
    );
  }

  softTurn(turn, dt) {
    return (this.turned = softTurn(this.turned, turn, dt));
  }

  // Digitale Tasten (Tastatur, ZR/ZL) weich einblenden. `want` bleibt die ungefilterte Lenkung.
  pedals(state, dt) {
    const digitalGas = this.keyHeld('throttle') || this.switchPro || this.touch.throttle > 0;
    const digitalBrake = this.keyHeld('brake') || this.switchPro || this.touch.brake > 0;
    this.gas = digitalGas ? Math.min(state.throttle, this.gas + dt / 0.19) : state.throttle;
    this.brakePressure = digitalBrake ? Math.min(state.brake, this.brakePressure + dt / 0.095) : state.brake;
    const steer = clamp(calmCentre(state.stick) + this.softTurn(state.turn, dt), -1, 1);
    return { ...state, want: state.steer, steer, throttle: this.gas, brake: this.brakePressure };
  }

  readPads() {
    let live = [];
    try {
      this.gamepadAvailable = typeof globalThis.navigator?.getGamepads === 'function' || this.eventPads.size > 0;
      live = globalThis.navigator?.getGamepads?.() ?? [];
    } catch {
      this.gamepadAvailable = false;
    }
    const pads = new Map(this.eventPads);
    for (const pad of live) {
      if (pad?.connected) pads.set(pad.index, pad);
      else if (pad) pads.delete(pad.index);
    }
    const all = [...pads.values()].filter((pad) => pad.connected);
    return this.direct.pad ? [this.direct.pad, ...all] : all;
  }

  choosePad(pads) {
    if (this.selectedGamepadIndex !== null) return pads.find((pad) => pad.index === this.selectedGamepadIndex);
    if (this.direct.pad) return this.direct.pad;
    return (
      pads.find((pad) => Array.from(pad.buttons).some((button) => pressure(button) > 0.2)) ??
      pads.find((pad) => Math.abs(this.stick(pad)) > 0.35) ??
      pads.find((pad) => pad.index === this.activeGamepadIndex) ??
      pads[0]
    );
  }

  // Ruhelage je Achse: der erste Wert, der eine Weile stillsteht. Achsen, die am Anschlag ruhen
  // (analoge Trigger), taugen nicht zum Lenken.
  restState(pad, axis) {
    let axes = this.rest.get(pad.index);
    if (!axes) this.rest.set(pad.index, (axes = []));
    const raw = Number.isFinite(pad.axes[axis]) ? pad.axes[axis] : 0;
    const state = (axes[axis] ??= { center: 0, last: raw, still: 0, reach: START_REACH, known: false });
    if (!state.known) {
      state.still = Math.abs(raw - state.last) < 0.02 ? state.still + 1 : 0;
      state.last = raw;
      if (state.still >= REST_SAMPLES) {
        state.known = true;
        state.trigger = Math.abs(raw) > 0.8;
        // Eine grosse Abweichung ist eher ein gehaltener Stick als eine verschobene Mitte.
        state.center = Math.abs(raw) < 0.3 ? raw : 0;
      }
    }
    state.reach = clamp(Math.abs(raw - state.center), state.reach, 1);
    return { ...state, value: clamp((raw - state.center) / state.reach, -1, 1) };
  }

  stick(pad) {
    if (this.steering) {
      const { axis, center, left, right } = this.steering;
      const offset = (pad.axes[axis] ?? center) - center;
      const towardsRight = offset * (right - center) > 0;
      const range = towardsRight ? right - center : center - left;
      return clamp(offset / range, -1, 1);
    }
    let best = 0;
    for (const axis of STICK_AXES) {
      if (axis >= pad.axes.length) continue;
      const { value, trigger } = this.restState(pad, axis);
      if (!trigger && Math.abs(value) > Math.abs(best)) best = value;
    }
    return best;
  }

  // Totzone abziehen, dann eine sanfte Kurve: feine Korrekturen um die Mitte, voller Einschlag am Rand.
  shapeStick(value) {
    const size = (Math.abs(value) - this.deadzone) / (1 - this.deadzone);
    return size <= 0 ? 0 : Math.sign(value) * Math.min(1, size) ** 1.3;
  }

  sample() {
    const pads = this.readPads();
    this.devices = pads.map(({ index, id, mapping }) => ({ index, id: id || 'Gamepad', mapping: mapping || '' }));
    const pad = this.choosePad(pads);
    if ((pad?.index ?? null) !== this.activeGamepadIndex) {
      this.resetActivePad();
      this.activeGamepadIndex = pad?.index ?? null;
    }
    let stick = 0;
    let turn = 0;
    let throttle = 0;
    let brake = 0;
    let handbrake = 0;
    const held = new Set();
    if (pad) {
      this.gamepadName = pad.id || 'Gamepad';
      this.switchPro = /switch.*pro|pro controller|057e.*2009/i.test(this.gamepadName);
      this.activeGamepad = {
        index: pad.index,
        id: this.gamepadName,
        mapping: pad.mapping || '',
        buttons: Array.from(pad.buttons, pressure),
        axes: Array.from(pad.axes, (value) => (Number.isFinite(value) ? value : 0)),
      };
      const button = (action) => pressure(pad.buttons[this.buttons[action]]);
      const pedalAxis = (axis) => (axis === null ? 0 : unit(((pad.axes[axis] ?? -1) + 1) / 2));
      stick = this.shapeStick(this.stick(pad));
      turn = dpadSteer(pad);
      throttle = Math.max(button('throttle'), pedalAxis(this.axisBindings.throttle));
      brake = Math.max(button('brake'), pedalAxis(this.axisBindings.brake));
      handbrake = button('handbrake');
      for (const action of PAD_ACTIONS) if (button(action) > 0.5) held.add(action);
      for (const action of held) if (!this.gamepadHeld.has(action)) this.pending.add(action);
    } else {
      this.switchPro = false;
      this.resetActivePad();
    }
    this.gamepadHeld = held;
    const { touch } = this;
    const key = (action) => Number(this.keyHeld(action));
    stick = clamp(stick + Math.sign(touch.steer) * Math.abs(touch.steer) ** 1.3, -1, 1);
    turn = clamp(turn + key('right') - key('left') + touch.turn, -1, 1);
    return {
      steer: clamp(stick + turn, -1, 1),
      stick,
      turn,
      throttle: Math.max(key('throttle'), throttle, touch.throttle),
      brake: Math.max(key('brake'), brake, touch.brake),
      handbrake: Math.max(key('handbrake'), handbrake, touch.handbrake),
    };
  }

  consume(action) {
    return this.pending.delete(action);
  }

  clear() {
    this.gas = this.brakePressure = this.turned = 0;
    this.heldKeys.clear();
    this.pending.clear();
  }
}

// Lernt die Lenkung Schritt für Schritt ein: loslassen, ganz links, ganz rechts.
export class SteeringLesson {
  phase = 'rest';
  time = 0;
  hold = 0;
  center = null;
  axis = -1;
  left = 0;
  done = null;
  failed = false;

  // Einmal pro Bild mit den Rohachsen aufrufen.
  update(axes, dt) {
    if (this.done || this.failed) return;
    this.time += dt;
    if (this.phase === 'rest') {
      if (this.center && axes.some((value, i) => Math.abs(value - this.center[i]) > 0.04)) this.time = 0;
      if (!this.time || !this.center) this.center = axes.slice();
      if (this.time > 0.7) this.next('left');
    } else if (this.phase === 'left') {
      const moves = axes.map((value, i) => Math.abs(value - (this.center[i] ?? 0)));
      const axis = moves.indexOf(Math.max(...moves));
      if (moves[axis] > 0.3) {
        this.hold = axis === this.axis ? this.hold + dt : 0;
        this.axis = axis;
        this.left = axes[axis];
        if (this.hold > 0.35) this.next('right');
      } else this.hold = 0;
    } else {
      const offset = axes[this.axis] - this.center[this.axis];
      const opposite = offset * (this.left - this.center[this.axis]) < 0 && Math.abs(offset) > 0.3;
      this.hold = opposite ? this.hold + dt : 0;
      if (this.hold > 0.35)
        this.done = { axis: this.axis, center: this.center[this.axis], left: this.left, right: axes[this.axis] };
    }
    if (this.time > 9) this.failed = true;
  }

  next(phase) {
    this.phase = phase;
    this.time = this.hold = 0;
  }
}
