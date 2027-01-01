// On-screen controls for phones and tablets. They appear with the first touch and
// disappear as soon as a keyboard or gamepad is used.
const FULL_LOCK = 0.38; // share of the pad width between centre and full steering

// Distance of a swipe that counts as a full turn.
const SWIPE = 70;

const PEDALS = {
  handbrake: 'Hand&shy;bremse',
  brake: 'Bremse',
  throttle: 'Gas',
};
const ACTIONS = { reverse: ['R', 'Rückwärtsgang'], reset: ['↺', 'Zurücksetzen'] };

export const steerFrom = (x, left, width) =>
  Math.max(-1, Math.min(1, (x - left - width / 2) / (width * FULL_LOCK)));

export class TouchControls {
  static get preferred() {
    return matchMedia('(hover: none) and (pointer: coarse)').matches;
  }

  constructor(input) {
    this.input = input;
    this.pedalPointers = new Map();
    this.steerPointer = null;
    const root = (this.root = document.createElement('div'));
    root.id = 'touch';
    root.innerHTML = `
      <div id="touch-row"><div id="touch-stop">Bremse</div><button type="button" data-action="reverse" aria-label="Rückwärtsgang">R</button><button type="button" data-action="reset" aria-label="Zurücksetzen">↺</button></div>
      <div id="touch-steer" aria-label="Lenken"><b>◀</b><i></i><b>▶</b></div>
      <div id="touch-pedals">
        ${Object.entries(PEDALS).map(([id, name]) => `<div data-pedal="${id}">${name}</div>`).join('')}
        <div id="touch-actions">${Object.entries(ACTIONS)
          .map(([id, [label, name]]) => `<button type="button" data-action="${id}" aria-label="${name}">${label}</button>`)
          .join('')}</div>
      </div>`;
    this.wheel = root.querySelector('#touch-steer');
    this.knob = this.wheel.querySelector('i');
    this.pedals = root.querySelector('#touch-pedals');
    // Lies below the display, so its buttons stay within reach.
    this.field = document.createElement('div');
    this.field.id = 'touch-field';
    this.field.innerHTML = '<span>◀</span><span>▶</span>';
    document.querySelector('#app').before(this.field);
    this.fingers = new Map();
    this.spot = { x: 0, y: -0.12 };
    this.scheme = 'classic';
    this.rolling = false;
    document.body.append(root);
    this.listenField();

    this.listen(this.wheel, (event) => this.steer(event), () => this.steer(null));
    this.listen(
      this.pedals,
      (event) => this.press(event.pointerId, event),
      (event) => this.press(event.pointerId, null),
    );
    for (const button of root.querySelectorAll('[data-action]'))
      button.addEventListener('pointerdown', (event) => {
        event.stopPropagation();
        input.pending.add(button.dataset.action);
      });
    for (const area of [root, this.field]) area.addEventListener('contextmenu', (event) => event.preventDefault());

    this.show(TouchControls.preferred);
    window.addEventListener('pointerdown', (event) => event.pointerType === 'touch' && this.show(true), true);
    window.addEventListener('keydown', () => this.show(false));
  }

  listen(element, move, end) {
    element.addEventListener('pointerdown', (event) => {
      if (element === this.wheel && this.steerPointer !== null) return;
      event.preventDefault();
      element.setPointerCapture(event.pointerId);
      if (element === this.wheel) this.steerPointer = event.pointerId;
      move(event);
    });
    const active = ({ pointerId }) =>
      element === this.wheel ? pointerId === this.steerPointer : this.pedalPointers.has(pointerId);
    element.addEventListener('pointermove', (event) => active(event) && move(event));
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
      element.addEventListener(type, (event) => active(event) && end(event));
  }

  // Everything outside the buttons: halves to tap, a swipe or the target point, depending on the steering.
  listenField() {
    const { field, fingers } = this;
    field.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      field.setPointerCapture(event.pointerId);
      fingers.set(event.pointerId, { x0: event.clientX, y0: event.clientY, x: event.clientX, y: event.clientY, spot: { ...this.spot } });
      this.rolling = true;
      this.drag();
    });
    field.addEventListener('pointermove', (event) => {
      const finger = fingers.get(event.pointerId);
      if (!finger) return;
      finger.x = event.clientX;
      finger.y = event.clientY;
      this.drag();
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
      field.addEventListener(type, (event) => fingers.delete(event.pointerId) && this.drag());
    const stop = this.root.querySelector('#touch-stop');
    stop.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      stop.setPointerCapture(event.pointerId);
      this.stopping = true;
      this.drag();
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
      stop.addEventListener(type, () => {
        this.stopping = false;
        this.drag();
      });
  }

  // Line and co-driver need no gas pedal: the car drives on until it is braked to a stop.
  get automatic() {
    return this.scheme === 'line' || this.scheme === 'codriver';
  }

  drag() {
    const { touch } = this.input;
    const list = [...this.fingers.values()];
    const [finger] = list;
    if (this.scheme === 'aim') {
      if (finger) {
        // The point moves further than the thumb, so the thumb stays at the edge of the screen.
        const reach = 3.4 / Math.min(innerWidth, 900);
        this.spot.x = Math.max(-1, Math.min(1, finger.spot.x + (finger.x - finger.x0) * reach));
        this.spot.y = Math.max(-0.9, Math.min(0.3, finger.spot.y - ((finger.y - finger.y0) * 2) / innerHeight));
      }
      return;
    }
    if (!this.automatic) return;
    let turn = 0;
    if (this.scheme === 'line') {
      const sides = new Set(list.map(({ x }) => (x < innerWidth / 2 ? -1 : 1)));
      this.both = sides.size === 2;
      if (sides.size === 1) [turn] = sides;
    } else {
      this.both = list.length > 1;
      const way = finger && !this.both ? (finger.x - finger.x0) / SWIPE : 0;
      if (Math.abs(way) > 0.25) turn = Math.sign(way);
    }
    touch.turn = turn;
    this.field.dataset.turn = String(turn);
  }

  setScheme(scheme) {
    if (this.scheme === scheme) return;
    this.release();
    this.scheme = scheme;
    document.documentElement.dataset.steering = scheme;
  }

  // Every frame, before the input is read.
  update(vehicle, dt) {
    if (!this.visible) return;
    if (this.scheme === 'aim' && !this.fingers.size) {
      const ease = Math.exp(-7 * dt);
      this.spot.x *= ease;
      this.spot.y = -0.12 + (this.spot.y + 0.12) * ease;
    }
    if (!this.automatic) return;
    const brake = this.both || this.stopping;
    if (brake && vehicle.speed < 0.4) this.rolling = false;
    this.input.touch.brake = Number(!!brake);
    this.input.touch.throttle = Number(this.rolling && !brake);
  }

  steer(event) {
    let value = 0;
    if (event) {
      const { left, width } = this.wheel.getBoundingClientRect();
      value = steerFrom(event.clientX, left, width);
    } else this.steerPointer = null;
    this.input.touch.steer = value;
    this.knob.style.left = `${50 + value * FULL_LOCK * 100}%`;
  }

  // A thumb may slide from one pedal to the next without lifting.
  press(pointer, event) {
    if (event) {
      const under = document.elementFromPoint(event.clientX, event.clientY)?.closest?.('[data-pedal]');
      this.pedalPointers.set(pointer, under?.dataset.pedal ?? this.pedalPointers.get(pointer) ?? null);
    } else this.pedalPointers.delete(pointer);
    const held = new Set(this.pedalPointers.values());
    for (const element of this.pedals.querySelectorAll('[data-pedal]')) {
      const id = element.dataset.pedal;
      this.input.touch[id] = Number(held.has(id));
      element.classList.toggle('held', held.has(id));
    }
  }

  release() {
    this.fingers.clear();
    this.rolling = this.both = this.stopping = false;
    this.input.touch.turn = 0;
    this.field.dataset.turn = '0';
    this.pedalPointers.clear();
    this.press(null, null);
    this.steer(null);
  }

  show(visible) {
    if (this.visible === visible) return;
    this.visible = visible;
    document.documentElement.classList.toggle('touch', visible);
    if (!visible) this.release();
  }
}
