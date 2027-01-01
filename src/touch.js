// On-screen controls for phones and tablets. They appear with the first touch and
// disappear as soon as a keyboard or gamepad is used.
// Way of the thumb from straight ahead to full steering, in CSS pixels.
export const steerReach = (width) => Math.max(58, Math.min(92, width * 0.1));
// A finger that moves less than this is holding, not dragging.
const STILL = 12;
// A resting thumb trembles by a few pixels.
const REST = 5;
const LEARNED = 'rally.touch.learned';
const HINTS = {
  line: ['Hier halten:<br>nach links', 'Hier halten:<br>nach rechts', 'Oder Daumen auflegen und ziehen'],
  classic: ['Hier lenken:<br>Daumen auflegen<br>und ziehen', '', ''],
  aim: ['Hier ziehen:<br>Das Auto fährt<br>zum Leuchtpunkt', '', ''],
};

// Distance of a swipe that counts as a full turn.
const SWIPE = 70;

const PEDALS = {
  handbrake: 'Hand&shy;bremse',
  brake: 'Bremse',
  throttle: 'Gas',
};
const ACTIONS = { reverse: ['R', 'Rückwärtsgang'], reset: ['↺', 'Zurücksetzen'] };

// The thumb may rest anywhere. Where it lands is straight ahead. Pulled further than full steering,
// that middle follows, so turning back works at once.
export function drag(finger, x, reach) {
  const limit = reach * 1.1;
  finger.x = x;
  finger.middle = Math.max(x - limit, Math.min(x + limit, finger.middle));
  return past(x - finger.middle, reach);
}

const past = (way, reach) => Math.sign(way) * Math.min(1, Math.max(0, Math.abs(way) - REST) / (reach - REST));

// Way of the thumb to the place of the target point across the screen: fine in the middle, quick outside.
export function aimWay(way, width) {
  const size = Math.abs(past(way, Math.min(width, 900) / 3.4));
  return Math.sign(way) * (0.5 * size + 0.5 * size ** 2);
}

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
      <div id="touch-steer" aria-label="Lenken"></div>
      <i id="touch-thumb" hidden><b></b></i>
      <div id="touch-hint" hidden><p></p><p></p><p></p></div>
      <div id="touch-pedals">
        ${Object.entries(PEDALS).map(([id, name]) => `<div data-pedal="${id}">${name}</div>`).join('')}
        <div id="touch-actions">${Object.entries(ACTIONS)
          .map(([id, [label, name]]) => `<button type="button" data-action="${id}" aria-label="${name}">${label}</button>`)
          .join('')}</div>
      </div>`;
    this.wheel = root.querySelector('#touch-steer');
    this.thumb = root.querySelector('#touch-thumb');
    this.hint = root.querySelector('#touch-hint');
    try {
      this.learned = new Set(JSON.parse(localStorage.getItem(LEARNED) ?? '[]'));
    } catch {
      this.learned = new Set();
    }
    this.used = 0;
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
    this.describe();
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
      fingers.set(event.pointerId, { x0: event.clientX, y0: event.clientY, middle: event.clientX, x: event.clientX, y: event.clientY, spot: { ...this.spot } });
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
        this.spot.x = aimWay(finger.x - finger.x0, innerWidth);
        this.spot.y = Math.max(-0.9, Math.min(0.3, finger.spot.y - ((finger.y - finger.y0) * 2) / innerHeight));
      }
      return;
    }
    if (!this.automatic) return;
    let turn = 0;
    if (this.scheme === 'line') {
      const sides = new Set(list.map(({ x0 }) => (x0 < innerWidth / 2 ? -1 : 1)));
      this.both = sides.size === 2;
      if (finger && !this.both) {
        if (Math.abs(finger.x - finger.x0) > STILL) finger.pulled = true;
        turn = finger.pulled ? drag(finger, finger.x, steerReach(innerWidth)) : Math.sign(finger.x0 - innerWidth / 2);
      }
    } else {
      this.both = list.length > 1;
      const way = finger && !this.both ? (finger.x - finger.x0) / SWIPE : 0;
      if (Math.abs(way) > 0.25) turn = Math.sign(way);
    }
    touch.turn = turn;
    this.field.dataset.turn = String(Math.abs(turn) > 0.15 ? Math.sign(turn) : 0);
  }

  setScheme(scheme) {
    if (this.scheme === scheme) return;
    this.release();
    this.scheme = scheme;
    document.documentElement.dataset.steering = scheme;
    this.describe();
  }

  // Every frame, before the input is read.
  update(vehicle, dt) {
    if (!this.visible) return;
    this.root.classList.toggle('standing', vehicle.speed < 2);
    const steering = this.fingers.size || this.steerPointer !== null;
    if (!this.hint.hidden && vehicle.speed > 2) {
      if (steering && (this.used += dt) > 1.2) this.learn();
      // Whoever just drives gets the view back. The hint returns with the next start.
      else if ((this.shown += dt) > 7) this.hint.hidden = true;
    }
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

  // Shown only until the first steering.
  describe() {
    const texts = HINTS[this.scheme];
    this.used = this.shown = 0;
    this.hint.hidden = !texts || this.learned.has(this.scheme);
    this.hint.dataset.scheme = this.scheme;
    [...this.hint.children].forEach((line, i) => (line.innerHTML = texts?.[i] ?? ''));
  }

  learn() {
    this.learned.add(this.scheme);
    this.hint.hidden = true;
    try {
      localStorage.setItem(LEARNED, JSON.stringify([...this.learned]));
    } catch {}
  }

  steer(event) {
    let value = 0;
    if (event) {
      const reach = steerReach(innerWidth);
      this.grip ??= { middle: event.clientX, y: event.clientY };
      value = drag(this.grip, event.clientX, reach);
      this.thumb.style.left = `${this.grip.middle}px`;
      this.thumb.style.top = `${this.grip.y}px`;
      this.thumb.firstChild.style.left = `${value * reach}px`;
    } else this.steerPointer = this.grip = null;
    this.thumb.hidden = !event;
    this.input.touch.steer = value;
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
