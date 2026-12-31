// Liest einen Switch Pro Controller direkt über WebHID, falls der Browser zwar die Tasten,
// aber keine Stickbewegungen meldet. Läuft nur in Chrome und Edge.
const NINTENDO = { vendorId: 0x057e, productId: 0x2009 };
const NEUTRAL_RUMBLE = [0x00, 0x01, 0x40, 0x40, 0x00, 0x01, 0x40, 0x40];
const SET_REPORT_MODE = 0x03;
const FULL_REPORT = 0x30;
const SIMPLE_REPORT = 0x3f;

const bit = (byte, n) => (byte >> n) & 1;

// Ergebnis in der Reihenfolge der "standard"-Belegung der Gamepad-API.
export function parseReport(id, bytes) {
  if (id === FULL_REPORT && bytes.length >= 11) {
    const [right, middle, left] = [bytes[2], bytes[3], bytes[4]];
    const stick = (i) => {
      const x = bytes[i] | ((bytes[i + 1] & 0x0f) << 8);
      const y = (bytes[i + 1] >> 4) | (bytes[i + 2] << 4);
      return [(x - 2048) / 1500, (2048 - y) / 1500];
    };
    return {
      buttons: [
        [right, 2], [right, 3], [right, 0], [right, 1],
        [left, 6], [right, 6], [left, 7], [right, 7],
        [middle, 0], [middle, 1], [middle, 3], [middle, 2],
        [left, 1], [left, 0], [left, 3], [left, 2],
        [middle, 4],
      ].map(([byte, n]) => bit(byte, n)),
      axes: [...stick(5), ...stick(8)],
    };
  }
  if (id === SIMPLE_REPORT && bytes.length >= 11) {
    const [main, middle, hat] = bytes;
    const axis = (i) => ((bytes[i] | (bytes[i + 1] << 8)) - 32768) / 24000;
    const pointing = (...directions) => Number(directions.includes(hat));
    return {
      buttons: [
        ...[0, 1, 2, 3, 4, 5, 6, 7].map((n) => bit(main, n)),
        ...[0, 1, 2, 3].map((n) => bit(middle, n)),
        pointing(7, 0, 1), pointing(3, 4, 5), pointing(5, 6, 7), pointing(1, 2, 3),
        bit(middle, 4),
      ],
      axes: [axis(3), axis(5), axis(7), axis(9)],
    };
  }
  return null;
}

export class SwitchProReader {
  pad = null;
  device = null;

  static get available() {
    // Embedded pages may expose navigator.hid although the host page blocks it.
    const policy = globalThis.document?.featurePolicy;
    return !!globalThis.navigator?.hid && (policy?.allowsFeature?.('hid') ?? true);
  }

  // Muss aus einem Klick heraus aufgerufen werden, der Browser zeigt dann seine Geräteauswahl.
  async connect() {
    const [device] = await navigator.hid.requestDevice({ filters: [NINTENDO] });
    if (!device) return false;
    await this.open(device);
    return true;
  }

  // Früher freigegebenes Gerät ohne erneute Auswahl öffnen.
  async restore() {
    const devices = (await navigator.hid?.getDevices()) ?? [];
    const device = devices.find(
      (d) => d.vendorId === NINTENDO.vendorId && d.productId === NINTENDO.productId,
    );
    if (device) await this.open(device);
  }

  async open(device) {
    if (!device.opened) await device.open();
    this.device = device;
    device.addEventListener('inputreport', ({ reportId, data }) => {
      const state = parseReport(reportId, new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
      if (state)
        this.pad = { index: -1, id: 'Switch Pro (direkt)', mapping: 'standard', connected: true, ...state };
    });
    navigator.hid.addEventListener('disconnect', ({ device: gone }) => {
      if (gone === this.device) this.pad = this.device = null;
    });
    await device.sendReport(0x01, new Uint8Array([0, ...NEUTRAL_RUMBLE, SET_REPORT_MODE, FULL_REPORT]));
  }
}
