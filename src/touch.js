// On-screen controls for phones and tablets. They appear with the first touch and
// disappear as soon as a keyboard or gamepad is used.
const FULL_LOCK = 0.38; // share of the pad width between centre and full steering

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
    document.body.append(root);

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
    root.addEventListener('contextmenu', (event) => event.preventDefault());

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
