import * as T from 'three/webgpu';
import { drawTexture } from './world.js';
import { groundRandom } from './ground.js';

// OSM stop area 1273001. Platform ways 1056555693 and 1056555692 run
// in opposite directions. Both have the tracks on the left. Shelter offsets
// are projections of OSM footprints 1058274928 and 1058274929 onto the edges.
const platforms = [
  { edge: [-714.48, -65.17, -670.11, -55.61], canopy: 30.63, width: 2.75, destination: 'Zürich, Bahnhof Altstetten' },
  { edge: [-669.03, -62.04, -713.26, -71.69], canopy: 30.05, width: 2.42, destination: 'Killwangen, Bahnhof' },
];

const steel = 0x46515a, aluminium = 0xb7c1c6, graphite = 0x27343c, white = 0xf7f6ec;
const violet = 0xa0216e;

// Six independently addressed panels share one texture. Do not invent
// live departure times; the boards only show the mapped route and terminus.
function transitAtlas() {
  return drawTexture(1024, 1024, (ctx) => {
    const rect = (x, y, w, h, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    };
    const text = (str, x, y, px, color, width) => {
      ctx.font = 'bold ' + px + 'px Arial, sans-serif';
      ctx.fillStyle = color;
      ctx.fillText(str, x, y, width);
    };
    for (const [i, { destination }] of platforms.entries()) {
      const y = 128 * i;
      rect(0, y, 1024, 128, '#111b21');
      rect(12, y + 12, 144, 104, '#a0216e');
      text('20', 31, y + 94, 84, '#fff', 112);
      text(destination, 180, y + 89, 69, '#ffca63', 814);
      const bus = 512 + 256 * i;
      rect(512, bus, 512, 256, '#f5f7f7');
      rect(512, bus, 512, 46, '#195580');
      text('SCHLIEREN', 540, bus + 35, 30, '#fff', 434);
      text('Kesslerplatz', 538, bus + 121, 75, '#121f33', 460);
      rect(537, bus + 141, 162, 92, '#131f31');
      text(i ? 'N34' : 'N36', 548, bus + 212, 66, '#fff', 137);
      text('Nachtbus', 724, bus + 186, 49, '#152739', 253);
      text('Tramersatz 20', 726, bus + 226, 32, '#495961', 248);
    }
    rect(0, 256, 1024, 256, '#174670');
    rect(20, 277, 211, 211, '#a0216e');
    text('20', 43, 445, 149, '#fff', 169);
    text('SCHLIEREN', 264, 343, 53, '#d5e6fb', 710);
    text('Kesslerplatz', 257, 459, 123, '#fff', 736);
    rect(0, 512, 512, 512, '#f8faf5');
    text('Kesslerplatz', 22, 578, 59, '#172333', 460);
    rect(22, 606, 462, 9, '#a0216e');
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.arc(35 + i * 72, 610, 10, 0, 2 * Math.PI);
      ctx.fill();
    }
    for (let i = 0; i < 15; i++) {
      rect(25, 651 + 23 * i, 462, 23, i % 2 ? '#e6f0f5' : '#fff');
      for (let j = 0; j < 10; j++) rect(35 + j * 46, 659 + 23 * i, 19, 7, '#5e6d76');
    }
  });
}

function station(frame, platform, index, winter) {
  const { edge: [x, z, a, b], canopy, width } = platform;
  const length = Math.hypot(a - x, b - z);
  const { box, sign } = frame(x, z, Math.atan2(z - b, a - x));
  // Platform, light granite coping and a longitudinal tactile warning strip.
  box(0x818688, length / 2, 0.15, width / 2, length, 0.30, width);
  for (const offset of [0.12, width - 0.12]) {
    box(0xc1c4be, length / 2, 0.17, offset, length, 0.28, 0.25);
  }
  for (let i = 0; i < 4; i++) box(white, length / 2, 0.308, 0.33 + i * 0.063, length, 0.014, 0.038);
  for (const position of [1, length - 1]) {
    for (let i = 0; i < 8; i++) box(white, position + i * 0.064, 0.31, width / 2, 0.038, 0.014, width - 0.5);
  }

  // Thin metal fascia, wood soffit, light strips, framed windscreens.
  const back = width - 0.2;
  const roof = width - 0.08;
  box(graphite, canopy, 3.06, width / 2, 12.16, 0.19, roof);
  box(winter ? 0xe7eff8 : 0x384147, canopy, 3.173, width / 2, 12.24, 0.05, roof + 0.04);
  box(0x996d49, canopy, 2.953, width / 2, 12.01, 0.038, roof - 0.16);
  for (const side of [-1, 1]) {
    box(white, canopy, 2.925, width / 2 + side * 0.74, 11.92, 0.026, 0.06);
    box(steel, canopy + 5.95 * side, 1.62, 1.13, 0.075, 2.65, 0.075);
    box(null, canopy + 5.95 * side, 1.63, (1.13 + back) / 2, 0.022, 2.35, back - 1.13);
    box(graphite, canopy + 5.85 * side, 0.71, back - 0.56, 0.38, 0.8, 0.38);
    box(aluminium, canopy + 5.85 * side, 1.135, back - 0.56, 0.41, 0.062, 0.41);
    box(steel, canopy + 5.85 * side, 1.17, back - 0.56, 0.23, 0.013, 0.23);
  }
  for (let i = -3; i <= 3; i++) {
    box(steel, canopy + i * 1.98, 1.63, back, 0.079, 2.66, 0.094);
    if (i !== 3) box(null, canopy + (i + 0.5) * 1.98, 1.65, back, 1.95, 2.38, 0.024);
  }
  for (const y of [0.45, 1.36, 1.45]) box(y < 1 ? steel : white, canopy, y, back, 11.93, 0.029, 0.054);
  for (const dx of [-3.42, 3.42]) {
    for (const leg of [-1.3, 0, 1.3]) box(steel, canopy + dx + leg, 0.54, back - 0.44, 0.091, 0.48, 0.48);
    for (let i = 0; i < 5; i++) {
      box(0xaf7951, canopy + dx, 0.78, back - 0.23 - i * 0.108, 3.5, 0.055, 0.093);
      box(0xb58556, canopy + dx, 0.89 + i * 0.106, back - 0.17, 3.5, 0.089, 0.051);
    }
  }
  box(steel, canopy, 1.65, back, 1.48, 1.48, 0.14);
  sign(canopy, 1.65, back, 1.4, 1.4, 0.076, [0, 512, 512, 512]);
  box(graphite, canopy, 2.75, 0.28, 3.84, 0.49, 0.11);
  sign(canopy, 2.75, 0.28, 3.75, 0.46, 0.06, [0, 128 * index, 1024, 128]);
  box(steel, canopy, 2.6, back, 2.78, 0.71, 0.17);
  sign(canopy, 2.6, back, 2.71, 0.67, 0.091, [0, 256, 1024, 256]);
  // Two perpendicular name boards make the stop legible on approach.
  for (const at of [4, length - 4]) {
    box(aluminium, at, 1.67, width - 0.4, 0.105, 2.80, 0.105);
    box(violet, at, 1.4, width - 0.4, 0.11, 0.56, 0.11);
    box(graphite, at, 2.86, width / 2, 0.12, 0.48, 1.91);
    sign(at, 2.86, width / 2, 1.84, 0.46, 0.066, [0, 256, 1024, 256], true);
  }
}

// On the SWISSIMAGE aerial view the light rail lies in grass, with flush
// pavement through the stop. The channels sit below the separate steel rails.
function trackTexture(winter) {
  const map = drawTexture(512, 256, (ctx) => {
    const random = groundRandom(1388);
    ctx.fillStyle = winter ? '#dce3e5' : '#788359';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = winter ? '#a2aaae' : '#999791';
    ctx.fillRect(256, 0, 256, 256);
    for (let x = 0; x < 512; x += 256) {
      ctx.fillStyle = '#585245';
      for (const offset of [83, 173]) ctx.fillRect(x + offset - 9, 0, 18, 256);
      ctx.fillStyle = '#242627';
      for (const offset of [83, 173]) ctx.fillRect(x + offset - 6, 0, 12, 256);
    }
    const pixels = ctx.getImageData(0, 0, 512, 256);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const noise = (random() - 0.5) * (i % 2048 < 1024 ? 57 : 20);
      for (let ch = i; ch < i + 3; ch++) pixels.data[ch] += noise;
    }
    ctx.putImageData(pixels, 0, 0);
  });
  map.wrapT = T.RepeatWrapping;
  return map;
}

// Only the Limmattalbahn passes within this radius. Leave the railway
// corridor at the station and the at-grade road crossings unobstructed.
function tramCorridor(scene, stage, frame, winter) {
  const positions = [], uv = [];
  const { box } = frame(0, 0, 0);

  for (const track of stage.data.rails) {
    let span = 0;
    for (let i = 1; i < track.length; i++) {
      const [x, z] = track[i - 1], [a, b] = track[i];
      if (Math.hypot((x + a) / 2 + 704, (z + b) / 2 + 56) > 220) continue;
      const len = Math.hypot(a - x, b - z);
      if (len < 0.1) continue;
      const angle = Math.atan2(z - b, a - x);
      const run = frame(x, z, angle);
      const steps = Math.ceil(len / 1.5);
      for (let part = 0; part < steps; part++) {
        const t = (part + 0.5) / steps;
        const px = x + (a - x) * t, pz = z + (b - z) * t;
        if (stage.nearest({ x: px, z: pz })?.gap < 0.8) continue;
        const concrete = px >= -721 && px < -661;
        for (const [u, side] of [[0, -1], [0, 1], [1, 1], [0, -1], [1, 1], [1, -1]]) {
          const f = (part + u) / steps, v = 1.51 * side / len;
          positions.push(x + f * (a - x) - v * (b - z), 0.005, z + f * (b - z) + v * (a - x));
          uv.push((concrete ? 0.75 : 0.25) + side * 0.246, f * len / 3);
        }
      }
      run.box(graphite, len / 2, 5.57, 0, len + 0.01, 0.027, 0.027);
      run.box(steel, len / 2, 6.13, 0, len + 0.01, 0.019, 0.019);
      for (let t = 0; t < len; t += 8) run.box(steel, t, 5.85, 0, 0.021, 0.56, 0.021);
      // Both ways are one-way tram tracks. Their left is the central median.
      if (a < x) continue;
      for (let t = span; t < len; t += 32) {
        const px = x + ((a - x) * t + (b - z) * 1.5) / len;
        const pz = z + ((b - z) * t - (a - x) * 1.5) / len;
        if (stage.nearest({ x: px, z: pz })?.gap < 1.5) continue;
        box(steel, px, 3.42, pz, 0.142, 6.84, 0.142);
        box(graphite, px, 0.52, pz, 0.22, 1.04, 0.22);
        run.box(steel, t, 6.34, -1.5, 0.097, 0.097, 4.1);
        for (const offset of [-3, 0]) {
          run.box(graphite, t, 6.23, offset, 0.105, 0.22, 0.105);
          run.box(steel, t, 5.85, offset, 0.047, 0.58, 0.047);
        }
      }
      span = (span + 32 - len % 32) % 32;
    }
  }
  const track = new T.BufferGeometry();
  track.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  track.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  track.computeVertexNormals();
  scene.add(new T.Mesh(track, new T.MeshLambertMaterial({ map: trackTexture(winter) })));
}

export function addTransit(scene, stage, winter) {
  const solids = [], glass = [], positions = [], uv = [];
  const up = new T.Vector3(0, 1, 0);
  function frame(x, z, angle) {
    const c = Math.cos(angle), s = Math.sin(angle);
    const point = (u, y, v) => new T.Vector3(x + c * u + s * v, y, z - s * u + c * v);
    function box(color, u, y, v, w, h, d) {
      const matrix = new T.Matrix4().compose(point(u, y, v), new T.Quaternion().setFromAxisAngle(up, angle), new T.Vector3(w, h, d));
      (color === null ? glass : solids).push({ color, matrix });
    }
    function sign(u, y, v, w, h, depth, [left, top, width, height], cross = false) {
      for (const face of [-1, 1]) {
        for (const [i, j] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) {
          const dx = face * (i - 0.5) * w, dz = face * depth;
          const p = point(u + (cross ? dz : dx), y + (j - 0.5) * h, v + (cross ? -dx : dz));
          positions.push(p.x, p.y, p.z);
          uv.push((left + 2 + i * (width - 4)) / 1024, 1 - (top + 2 + (1 - j) * (height - 4)) / 1024);
        }
      }
    }
    return { box, sign };
  }
  platforms.forEach((platform, i) => station(frame, platform, i, winter));
  for (const [i, [x, z]] of [[-702, -51.05], [-708, -79.95]].entries()) {
    const { box, sign } = frame(x, z, -0.218);
    box(steel, 0, 1.54, 0, 0.08, 3, 0.08);
    box(graphite, 0, 2.72, 0, 0.1, 0.56, 1.1);
    sign(0, 2.72, 0, 1.05, 0.52, 0.056, [512, 512 + 256 * i, 512, 256], true);
  }
  tramCorridor(scene, stage, frame, winter);
  const cube = new T.BoxGeometry();
  const panes = new T.InstancedMesh(cube, new T.MeshStandardMaterial({
    color: 0x80a2ae, transparent: true, opacity: 0.32, roughness: 0.16, depthWrite: false,
  }), glass.length);
  glass.forEach(({ matrix }, i) => panes.setMatrixAt(i, matrix));
  const metal = new T.InstancedMesh(cube, new T.MeshStandardMaterial({ roughness: 0.69 }), solids.length);
  solids.forEach(({ color, matrix }, i) => {
    metal.setColorAt(i, new T.Color(color));
    metal.setMatrixAt(i, matrix);
  });
  metal.castShadow = metal.receiveShadow = true;
  const signs = new T.BufferGeometry();
  signs.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  signs.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  scene.add(metal, panes, new T.Mesh(signs, new T.MeshBasicMaterial({ map: transitAtlas() })));
}
