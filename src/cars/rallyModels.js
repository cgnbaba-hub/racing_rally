// Prozedurale Low-Poly-Modelle der Rallye-Autos: ein parametrischer Baukasten,
// gesteuert über SHAPES, plus kleine Detail-Funktionen je Auto.
// Koordinaten: vorne = -Z, y oben, Boden y = 0.
import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  TorusGeometry,
} from 'three/webgpu';
import { detailWheel, rearBadge, roundOutlet } from './detail.js';

const TYRE_WIDTH = 0.22;

// body: [z als Anteil der Länge (-0.5..0.5), Breite (Anteil), Unterkante, Schulter, Deck]
// cabin: z/x in Metern: [Frontscheibe unten, Dach vorn, Dach hinten, Heckscheibe unten]
const SHAPES = {
  yaris: {
    number: '07',
    paint: 0xeeeef0,
    rim: 0xa8aab2,
    flare: 0.095,
    flareStyle: 'round',
    flarePaint: 0xeeeef0,
    body: [
      [-0.495, 0.91, 0.27, 0.69, 0.75],
      [-0.46, 0.97, 0.25, 0.73, 0.81],
      [-0.34, 1, 0.23, 0.80, 0.87],
      [-0.18, 0.97, 0.23, 0.81, 0.92],
      [0.08, 0.95, 0.23, 0.84, 0.96],
      [0.27, 1, 0.24, 0.87, 0.99],
      [0.4, 0.97, 0.28, 0.86, 0.965],
      [0.495, 0.87, 0.33, 0.79, 0.885],
    ],
    cabin: { z: [-0.77, -0.19, 1.035, 1.86], low: 0.681, top: 0.545, roof: 1.447, bow: 0.086 },
  },
  yaris1: {
    number: `33`,
    paint: 0xf2f2ee,
    rim: 0x6a7078,
    flare: 0.12,
    flareStyle: `box`,
    flarePaint: 0xf2f2ee,
    body: [
      [-0.49, 0.86, 0.3, 0.6, 0.66],
      [-0.45, 0.95, 0.24, 0.7, 0.8],
      [-0.33, 1, 0.22, 0.8, 0.9],
      [-0.19, 0.98, 0.22, 0.8, 0.96],
      [0.3, 0.98, 0.22, 0.83, 0.99],
      [0.44, 0.97, 0.27, 0.82, 0.98],
      [0.485, 0.93, 0.36, 0.78, 0.94],
    ],
    cabin: { z: [-0.82, -0.2, 0.92, 1.72], low: 0.76, top: 0.6, roof: 1.37 },
  },
  s1e2: {
    number: `2`,
    paint: 0xf1efe8,
    rim: 0xe9e9e4,
    flare: 0.13,
    flareStyle: `box`,
    flarePaint: 0xf1efe8,
    body: [
      [-0.455, 0.93, 0.34, 0.68, 0.73],
      [-0.42, 0.98, 0.3, 0.75, 0.8],
      [-0.2, 1, 0.26, 0.78, 0.88],
      [0.25, 1, 0.26, 0.8, 0.9],
      [0.42, 0.99, 0.3, 0.8, 0.9],
      [0.47, 0.96, 0.36, 0.78, 0.87],
    ],
    cabin: { z: [-0.66, -0.2, 0.66, 1.08], low: 0.74, top: 0.6, roof: 1.33 },
  },
  deltas4: {
    number: `7`,
    paint: 0xf2f1ec,
    rim: 0xe9e9e4,
    flare: 0.11,
    flareStyle: `box`,
    flarePaint: 0xf2f1ec,
    body: [
      [-0.49, 0.9, 0.3, 0.64, 0.69],
      [-0.45, 0.97, 0.26, 0.73, 0.8],
      [-0.2, 1, 0.24, 0.79, 0.9],
      [0.2, 0.99, 0.24, 0.82, 0.93],
      [0.34, 1, 0.26, 0.85, 0.98],
      [0.485, 0.97, 0.36, 0.84, 0.97],
    ],
    cabin: { z: [-0.72, -0.24, 0.72, 1.12], low: 0.75, top: 0.61, roof: 1.39 },
  },
  impreza: {
    number: `5`,
    paint: 0x14439c,
    rim: 0xc99a2e,
    flare: 0.07,
    flareStyle: `round`,
    flarePaint: 0x14439c,
    body: [
      [-0.49, 0.84, 0.3, 0.58, 0.64],
      [-0.45, 0.94, 0.25, 0.68, 0.76],
      [-0.29, 1, 0.23, 0.76, 0.87],
      [-0.16, 0.99, 0.23, 0.78, 0.92],
      [0.27, 0.99, 0.23, 0.82, 0.95],
      [0.45, 0.96, 0.28, 0.82, 0.96],
      [0.485, 0.9, 0.37, 0.76, 0.92],
    ],
    cabin: { z: [-0.74, -0.14, 0.7, 1.28], low: 0.76, top: 0.58, roof: 1.37 },
  },
  stratos: {
    number: `4`,
    paint: 0xf1efe7,
    rim: 0xd9d9d4,
    flare: 0.09,
    flareStyle: `round`,
    flarePaint: 0xf1efe7,
    body: [
      [-0.49, 0.8, 0.26, 0.4, 0.43],
      [-0.43, 0.91, 0.21, 0.56, 0.6],
      [-0.29, 1, 0.2, 0.72, 0.76],
      [-0.15, 0.96, 0.2, 0.66, 0.74],
      [0.12, 0.97, 0.2, 0.72, 0.8],
      [0.29, 1, 0.21, 0.77, 0.86],
      [0.47, 0.95, 0.27, 0.76, 0.84],
      [0.485, 0.91, 0.35, 0.74, 0.83],
    ],
    cabin: { z: [-0.66, -0.12, 0.4, 0.76], low: 0.71, top: 0.57, roof: 1.07, bow: 0.3 },
  },
};

const RED = 0xc8161d;
const BLACK = 0x101216;

function makeKit(id, spec) {
  const shape = SHAPES[id];
  const root = new Group();
  root.name = spec.name;
  const shell = new Group();
  shell.name = `Hideable body`;
  root.add(shell);

  const cache = new Map();
  function mat(color, extra = {}) {
    const key = color + JSON.stringify(extra);
    if (!cache.has(key)) {
      cache.set(
        key,
        new MeshStandardMaterial({ color, roughness: 0.38, metalness: 0.2, side: 2, ...extra }),
      );
    }
    return cache.get(key);
  }
  function add(geometry, material, name, parent = shell) {
    const mesh = new Mesh(geometry, material);
    mesh.name = name ?? ``;
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  function tris(list, material, name) {
    const g = new BufferGeometry();
    g.setAttribute(`position`, new Float32BufferAttribute(list, 3));
    g.computeVertexNormals();
    return add(g, material, name);
  }
  function poly(points, material, name) {
    const list = [];
    for (let i = 1; i < points.length - 1; i++) {
      list.push(...points[0], ...points[i], ...points[i + 1]);
    }
    return tris(list, material, name);
  }
  // Verbindet zwei gleich lange Punktringe bzw. -reihen.
  function loft(rings, materialOf, closed = true) {
    const lists = new Map();
    for (let i = 0; i < rings.length - 1; i++) {
      const a = rings[i];
      const b = rings[i + 1];
      for (let j = 0; j < a.length - (closed ? 0 : 1); j++) {
        const k = (j + 1) % a.length;
        const m = materialOf(j);
        if (!lists.has(m)) lists.set(m, []);
        lists.get(m).push(...a[j], ...b[k], ...a[k], ...a[j], ...b[j], ...b[k]);
      }
    }
    for (const [m, list] of lists) tris(list, m);
  }
  function box(size, position, material, name, parent = shell) {
    const mesh = add(new BoxGeometry(...size), material, name, parent);
    mesh.position.set(...position);
    return mesh;
  }

  const L = spec.length;
  const halfWidth = spec.width / 2;
  const baseWidth = halfWidth - shape.flare;
  const wr = spec.wheelRadius;
  const zWheel = spec.wheelbase / 2;
  const archRadius = wr + 0.055;
  const stations = shape.body.map(([z, w, bottom, shoulder, deck]) => ({
    z: z * L,
    w: w * baseWidth,
    bottom,
    shoulder,
    deck,
  }));
  const zFront = stations[0].z;
  const zRear = stations.at(-1).z;

  // Karosserieprofil an beliebiger Stelle (linear interpoliert).
  function at(z) {
    let i = 0;
    while (i < stations.length - 2 && z > stations[i + 1].z) i++;
    const a = stations[i];
    const b = stations[i + 1];
    const t = Math.min(1, Math.max(0, (z - a.z) / (b.z - a.z)));
    const mix = (k) => a[k] + (b[k] - a[k]) * t;
    return { z, w: mix(`w`), bottom: mix(`bottom`), shoulder: mix(`shoulder`), deck: mix(`deck`) };
  }
  // Höhe der Radhaus-Oberkante; null außerhalb der Radhäuser.
  function archY(z) {
    for (const c of [-zWheel, zWheel]) {
      const d = Math.abs(z - c);
      if (d <= archRadius) return wr + Math.sqrt(archRadius ** 2 - d * d);
    }
    return null;
  }
  const sideBottom = (z) => Math.max(at(z).bottom + 0.06, archY(z) ?? 0);

  return {
    id,
    spec,
    shape,
    root,
    shell,
    mat,
    add,
    tris,
    poly,
    loft,
    box,
    at,
    sideBottom,
    archY,
    stations,
    L,
    halfWidth,
    baseWidth,
    wr,
    zWheel,
    archRadius,
    zFront,
    zRear,
    paint: mat(shape.paint),
    black: mat(BLACK, { roughness: 0.6, metalness: 0.1 }),
    dark: mat(0x07080a, { roughness: 0.9, metalness: 0 }),
    glass: mat(0x1b2a38, { roughness: 0.12, metalness: 0.35 }),
    grey: mat(0x8b9098, { metalness: 0.5 }),
    metal: mat(0xbfc4ca, { metalness: 0.8, roughness: 0.25 }),
    lamp: mat(0xf4f5ea, { emissive: 0xd8dccc, emissiveIntensity: 0.3 }),
    tail: mat(0xd01218, { emissive: 0xd00000, emissiveIntensity: 0.8 }),
    amber: mat(0xffa424, { emissive: 0xff7a00, emissiveIntensity: 0.25 }),
  };
}

// Unterbau mit echten Radhäusern (geschlossene Hülle).
function buildBody(k) {
  const zs = new Set(k.stations.map((s) => s.z));
  for (const c of [-k.zWheel, k.zWheel]) {
    for (let i = 0; i <= 12; i++) zs.add(c - k.archRadius * Math.cos((Math.PI * i) / 12));
    zs.add(c - k.archRadius - 0.002);
    zs.add(c + k.archRadius + 0.002);
  }
  const wellX = k.spec.track / 2 - 0.29;
  const rings = [...zs]
    .filter((z) => z >= k.zFront && z <= k.zRear)
    .sort((a, b) => a - b)
    .map((z) => {
      const s = k.at(z);
      const arch = k.archY(z);
      const inner = arch === null ? s.w - 0.06 : wellX;
      const low = k.sideBottom(z);
      const half = [
        [inner, s.bottom],
        [inner, low],
        [s.w, low],
        [s.w, Math.max(s.shoulder, low + 0.01)],
        [s.w * 0.84, Math.max(s.deck, low + 0.03)],
      ];
      return [
        ...half.map(([x, y]) => [-x, y, z]),
        ...half.reverse().map(([x, y]) => [x, y, z]),
      ];
    });
  // Segmente 0,1 und 7,8 = Radhaus-Innenseiten, 9 = Unterboden.
  k.loft(rings, (j) => (j < 2 || j > 6 ? k.dark : k.paint));
  for (const [ring, flip] of [
    [rings[0], false],
    [rings.at(-1), true],
  ]) {
    const list = [];
    for (let i = 1; i < ring.length - 1; i++) {
      list.push(...ring[0], ...ring[flip ? i + 1 : i], ...ring[flip ? i : i + 1]);
    }
    k.tris(list, k.paint);
  }
}

function buildFlares(k) {
  const material = k.mat(k.shape.flarePaint);
  const thick = k.id === 'yaris' ? 0.087 : 0.075;
  for (const c of [-k.zWheel, k.zWheel]) {
    for (const side of [-1, 1]) {
      const inner = [];
      const outer = [];
      const n = 14;
      for (let i = 0; i <= n; i++) {
        const a = (Math.PI * i) / n;
        const cos = -Math.cos(a);
        const sin = Math.sin(a);
        inner.push([cos * k.archRadius, sin * k.archRadius]);
        const R = k.archRadius + thick;
        if (k.shape.flareStyle === `box`) {
          // Kantiger Verbreiterungskasten: Trapez statt Halbkreis.
          const zz = Math.max(-R, Math.min(R, cos * R * 1.25));
          outer.push([zz, Math.min(sin * R * 1.45, R * 0.98)]);
        } else {
          outer.push([cos * R, sin * R]);
        }
      }
      const base = k.at(c).w - 0.07;
      const edge = k.halfWidth;
      const p = (x, [dz, dy]) => [side * x, k.wr + dy, c + dz];
      const rings = inner.map((q, i) => [
        p(base, q),
        p(edge, q),
        p(edge - 0.015, outer[i]),
        p(base, [outer[i][0], outer[i][1] + 0.03]),
      ]);
      k.loft(rings, (j) => (j === 0 ? k.dark : material));
      k.poly(rings[0], material);
      k.poly(rings.at(-1), material);
    }
  }
}

function buildCabin(k) {
  const { z, low, top, roof, bow = 0 } = k.shape.cabin;
  const [z0, z1, z2, z3] = z;
  const y0 = k.at(z0).deck - 0.015;
  const y3 = k.at(z3).deck - 0.015;
  const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  // Scheiben- und Dachflächen über s = -1..1 (Breite), bow wölbt die Front.
  const n = 10;
  const across = (x, y, zz, bulge) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const s = -1 + (2 * i) / n;
      return [s * x, y + 0.018 * (1 - s * s), zz - bulge * (1 - s * s)];
    });
  const frontLow = across(low, y0, z0, bow);
  const frontTop = across(top, roof, z1, bow * 0.7);
  const rearTop = across(top, roof, z2, 0);
  const rearLow = across(low, y3, z3, 0);
  k.loft([frontLow, frontTop, rearTop, rearLow], () => k.paint, false);
  // Unterer Anschluss ans Deck, falls das Deck unter der Kabinenkante liegt.
  const sink = (row) => row.map(([x, y, zz]) => [x, y - 0.1, zz]);
  k.loft([sink(frontLow), frontLow], () => k.paint, false);
  k.loft([rearLow, sink(rearLow)], () => k.paint, false);

  // Front- und Heckscheibe leicht nach außen versetzt.
  const pane = (lowRow, topRow, v0, v1, dz, inset = 1) => {
    const rows = [v0, v1].map((v) =>
      lowRow.slice(inset, n + 1 - inset).map((p, i) => {
        const q = lerp(p, topRow[i + inset], v);
        return [q[0], q[1] + 0.012, q[2] + dz];
      }),
    );
    k.loft(rows, () => k.glass, false);
  };
  pane(frontLow, frontTop, 0.08, 0.9, -0.01, bow ? 0 : 1);
  pane(rearLow, rearTop, k.id === `deltas4` ? 0.3 : 0.14, 0.88, 0.01);

  for (const side of [-1, 1]) {
    const a = [side * low, y0, z0];
    const b = [side * top, roof, z1];
    const c = [side * top, roof, z2];
    const d = [side * low, y3, z3];
    const face = (u, v) => lerp(lerp(a, d, u), lerp(b, c, u), v);
    const out = (p) => [p[0] + side * 0.008, p[1], p[2]];
    const row = (v) => Array.from({ length: 9 }, (_, i) => face(i / 8, v));
    k.loft([sink(row(0)), row(0), row(1)], () => k.paint, false);
    for (const [u0, u1] of [
      [0.07, 0.56],
      [0.61, k.id === `impreza` ? 0.84 : 0.9],
    ]) {
      k.poly(
        [out(face(u0, 0.13)), out(face(u1, 0.13)), out(face(u1, 0.86)), out(face(u0, 0.86))],
        k.glass,
      );
    }
  }
}

// Fläche auf der Seitenwand zwischen yLow(z) und yHigh(z), folgt dem Profil.
function sideBand(k, material, z0, z1, yLow, yHigh, lift = 0.006) {
  const n = Math.max(2, Math.ceil((z1 - z0) / 0.06));
  for (const side of [-1, 1]) {
    const rows = [[], []];
    for (let i = 0; i <= n; i++) {
      const z = z0 + ((z1 - z0) * i) / n;
      const x = side * (k.at(z).w + lift);
      const floor = k.sideBottom(z);
      const t = i / n;
      const lo = Math.max(floor, yLow(t));
      const hi = Math.max(lo, Math.min(k.at(z).shoulder, yHigh(t)));
      rows[0].push([x, lo, z]);
      rows[1].push([x, hi, z]);
    }
    k.loft(rows, () => material, false);
  }
}

// Fläche auf Haube bzw. Heckdeck zwischen x0(t) und x1(t).
function deckBand(k, material, z0, z1, x0, x1, lift = 0.008) {
  const zs = [z0, ...k.stations.map((s) => s.z).filter((z) => z > z0 && z < z1), z1];
  const rows = zs.map((z) => {
    const t = (z - z0) / (z1 - z0);
    const y = k.at(z).deck + lift;
    return [
      [x0(t), y, z],
      [x1(t), y, z],
    ];
  });
  k.loft(rows, () => material, false);
}

const flat = (v) => () => v;
const ramp = (a, b) => (t) => a + (b - a) * t;

// Quad auf der Front-/Heckfläche (Spiegelung über side).
function endPanel(k, material, z, x0, x1, y0, y1, slant = 0) {
  for (const side of [-1, 1]) {
    k.poly(
      [
        [side * x0, y0, z],
        [side * x1, y0 + slant, z],
        [side * x1, y1 + slant, z],
        [side * x0, y1, z],
      ],
      material,
    );
  }
}

function numberTexture(text) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement(`canvas`);
  canvas.width = canvas.height = 256;
  const c = canvas.getContext(`2d`);
  if (!c) return null;
  c.fillStyle = `#f7f8f4`;
  c.fillRect(0, 0, 256, 256);
  c.strokeStyle = `#151a20`;
  c.lineWidth = 14;
  c.strokeRect(7, 7, 242, 242);
  c.fillStyle = `#151a20`;
  c.textAlign = `center`;
  c.textBaseline = `middle`;
  c.font = `900 ${text.length > 1 ? 150 : 190}px Arial, sans-serif`;
  c.fillText(text, 128, 136);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function buildCommon(k) {
  const { shape, zFront, zRear, halfWidth } = k;
  const texture = numberTexture(shape.number);
  const material = new MeshBasicMaterial({ map: texture, side: 2 });
  const [z0, z1, z2] = shape.cabin.z;
  const doorZ = k.id === `stratos` ? -0.2 : -0.12;
  for (const side of [-1, 1]) {
    if (texture) {
      const plate = k.add(new PlaneGeometry(0.36, 0.32), material, `Door number`);
      plate.position.set(side * (k.at(doorZ).w + 0.014), 0.55, doorZ);
      plate.rotation.y = (side * Math.PI) / 2;
    }
    // Spiegel: bleiben innerhalb der Fahrzeugbreite.
    const mz = z0 + 0.17;
    const my = k.at(z0).deck + 0.1;
    const inner = shape.cabin.low - 0.04;
    const outer = halfWidth - 0.01;
    k.box([outer - inner, 0.03, 0.05], [(side * (inner + outer)) / 2, my - 0.03, mz], k.black);
    k.box([0.17, 0.11, 0.11], [side * (outer - 0.085), my, mz], k.paint, `Mirror`);
  }
  if (texture) {
    const roofNumber = k.add(new PlaneGeometry(0.38, 0.38), material, `Roof number`);
    roofNumber.position.set(0, shape.cabin.roof + 0.021, (z1 + z2) / 2 + 0.05);
    roofNumber.rotation.x = -Math.PI / 2;
  }

  // Schweller, Stoßfänger, Splitter, Diffusor, Auspuff.
  const sill = k.zWheel - k.archRadius - 0.03;
  for (const side of [-1, 1]) {
    k.box([0.09, 0.1, sill * 2], [side * (k.at(0).w - 0.03), k.at(0).bottom + 0.04, 0], k.black);
    const zFlap = k.zWheel + k.archRadius + 0.02;
    const top = k.at(zFlap).bottom + 0.1;
    k.box([0.14, top - 0.13, 0.015], [side * (k.at(zFlap).w - 0.09), (top + 0.13) / 2, zFlap], k.black, `Mud flap`);
  }
  const front = k.at(zFront);
  const rear = k.at(zRear);
  k.box([front.w * 1.95, 0.05, 0.14], [0, front.bottom, -k.L / 2 + 0.07], k.black, `Splitter`);
  k.box([rear.w * 1.8, 0.12, 0.08], [0, rear.bottom + 0.02, k.L / 2 - 0.04], k.black, `Diffuser`);
  k.box([rear.w * 1.9, 0.04, 0.05], [0, rear.bottom + 0.1, zRear], k.black);
  k.box([0.3, 0.09, 0.01], [0, rear.bottom + 0.19, zRear + 0.012], k.metal, `Plate`);

}

// Senkrechte Flügelstützen und Endplatten.
function wing(k, { z, y, span, chord, support, plate, color, tilt = 0.12 }) {
  const main = k.box([span, 0.035, chord], [0, y, z], color ?? k.black, `Wing`);
  main.rotation.x = tilt;
  for (const side of [-1, 1]) {
    if (support !== undefined) {
      k.box([0.035, y - support, chord * 0.45], [side * span * 0.3, (y + support) / 2, z], k.black);
    }
    k.box([0.025, plate, chord * 1.15], [(side * span) / 2, y - plate * 0.2, z], k.black, `End plate`);
  }
}

const DETAILS = {
  yaris(k) {
    const { zFront, zRear } = k;
    const red = k.mat(RED);
    const smoke = k.mat(0x402025, { roughness: 0.22 });
    const rw = k.at(zRear).w;
    const rear = zRear + 0.016;
    const front = zFront - 0.012;
    k.poly([[-0.67, 0.35, front], [0.67, 0.35, front], [0.55, 0.61, front], [-0.55, 0.61, front]], k.dark, 'Wide trapezoidal radiator intake');
    for (let i = 0; i < 6; i++) {
      k.box([1.20 - 0.036 * i, 0.013, 0.014], [0, 0.37 + i * 0.038, front - 0.008], k.black, 'Grille rib');
    }
    for (const side of [-1, 1]) {
      k.poly([
        [side * 0.31, 0.68, front],
        [side * 0.62, 0.66, front],
        [side * 0.76, 0.746, front + 0.125],
        [side * 0.41, 0.748, front + 0.025],
      ], k.black, 'Swept headlamp housing');
      k.poly([
        [side * 0.36, 0.697, front - 0.005],
        [side * 0.61, 0.683, front - 0.005],
        [side * 0.73, 0.728, front + 0.086],
        [side * 0.6, 0.715, front + 0.029],
      ], k.lamp, 'Angular LED running light');
      k.poly([
        [side * 0.29, 0.648, rear],
        [side * 0.67, 0.595, rear - 0.012],
        [side * 0.76, 0.72, rear - 0.09],
        [side * 0.68, 0.775, rear - 0.016],
        [side * 0.29, 0.755, rear],
      ], smoke, 'Wraparound lamp housing');
      k.poly([
        [side * 0.27, 0.719, rear + 0.008],
        [side * 0.66, 0.697, rear + 0.008],
        [side * 0.735, 0.735, rear - 0.059],
        [side * 0.67, 0.755, rear + 0.005],
        [side * 0.27, 0.748, rear + 0.008],
      ], k.tail, 'Widening tail light blade');
      k.box([0.18, 0.018, 0.019], [side * 0.52, 0.667, rear + 0.008], k.lamp, 'Reverse light strip');
      k.box([0.026, 0.11, 0.23], [side * 0.58, 0.318, rear - 0.08], k.black, 'Diffuser strake');
      const latch = k.box([0.025, 0.097, 0.018], [side * 0.62, 0.556, rear + 0.003], k.metal, 'Tailgate latch');
      latch.rotation.z = side * 0.12;
      deckBand(k, k.dark, -1.53, -1.16, flat(side * 0.19), flat(side * 0.42), 0.012);
      for (let row = 0; row < 5; row++) {
        const z = -1.49 + 0.07 * row;
        deckBand(k, k.grey, z, z + 0.014, flat(side * 0.21), flat(side * 0.40), 0.016);
      }
    }
    k.box([rw * 1.8, 0.088, 0.014], [0, 0.711, rear], k.black, 'Black hatch garnish');
    k.box([rw * 1.64, 0.019, 0.02], [0, 0.735, rear + 0.015], k.tail, 'Connected rear light strip');
    sideBand(k, red, -1.9, 0.65, ramp(0.46, 0.33), ramp(0.65, 0.58));
    sideBand(k, k.black, -0.88, 1.94, ramp(0.22, 0.53), ramp(0.36, 0.72), 0.009);
    sideBand(k, red, 0.74, 1.94, ramp(0.39, 0.73), ramp(0.55, 0.85), 0.012);
    deckBand(k, red, -1.89, -0.81, ramp(-0.34, -0.51), ramp(-0.13, -0.29));
    deckBand(k, k.black, -1.89, -0.81, ramp(0.08, 0.27), ramp(0.34, 0.53));
    // Wrap the side livery across the shoulders, hatch and bumper.
    for (const side of [-1,1]) {
      deckBand(k, k.black, 1.842, zRear, ramp(side*0.41,side*0.13), ramp(side*0.61,side*0.42), 0.009);
      deckBand(k, red, 1.842, zRear, ramp(side*0.56,side*0.38), ramp(side*0.63,side*0.585), 0.014);
      k.poly([[side*0.38,0.888,rear],[side*0.58,0.888,rear],[side*0.64,0.785,rear],[side*0.51,0.785,rear]],red,'Hatch chevron');
      k.poly([[side*0.41,0.477,rear],[side*0.709,0.59,rear],[side*0.695,0.412,rear],[side*0.24,0.391,rear]],k.black,'Lower bumper inlay');
      k.poly([[side*0.43,0.436,rear+0.006],[side*0.708,0.537,rear+0.006],[side*0.699,0.49,rear+0.006],[side*0.29,0.408,rear+0.006]],red,'Lower bumper flash');
    }
    k.box([0.40,0.112,0.022],[0,0.515,rear],k.black,'Rally number plate');
    rearBadge(k.shell,k.paint,'R 07',[0,0.516,rear+0.013],0.066);
    k.box([0.98,0.031,0.044],[0,0.936,1.862],k.black,'Rear window seal');
    wing(k, { z: 1.475, y: 1.381, span: 1.31, chord: 0.34, support: 1.275, plate: 0.095, tilt: 0.19 });
    k.box([1.16, 0.025, 0.062], [0, 1.365, 1.661], k.black, 'Trailing roof spoiler lip');
    k.box([0.39, 0.014, 0.018], [0, 1.35, 1.697], k.tail, 'High stop lamp');
    k.box([0.27, 0.025, 0.27], [0, 1.47, 0.48], k.black, 'Roof vent');
    roundOutlet(k.shell, k.metal, k.dark, 'Rally2 exhaust', [-0.55, 0.323, rear + 0.046], 0.048, 0.01);
    rearBadge(k.shell, k.metal, 'TOYOTA', [0, 0.669, rear + 0.012], 0.051, 3);
    rearBadge(k.shell, k.metal, 'GR YARIS', [-0.41, 0.552, rear + 0.013], 0.039);
    rearBadge(k.shell, k.metal, 'RALLY2', [0.37, 0.552, rear + 0.013], 0.04);
  },
  yaris1(k) {
    const { L, zFront, zRear, spec } = k;
    const red = k.mat(RED);
    const rw = k.at(zRear).w;
    const front = zFront - 0.006;
    endPanel(k, k.black, front, 0.04, 0.6, 0.32, 0.52);
    endPanel(k, k.lamp, front - 0.002, 0.45, 0.76, 0.55, 0.63, 0.015);
    endPanel(k, k.black, zRear + 0.006, 0.0, rw * 0.94, 0.66, 0.9);
    endPanel(k, k.tail, zRear + 0.01, 0.42, rw * 0.92, 0.77, 0.86);
    k.box([rw * 1.2, 0.02, 0.012], [0, 0.82, zRear + 0.012], k.tail);
    sideBand(k, red, -1.9, 0.55, ramp(0.62, 0.3), ramp(0.7, 0.62));
    sideBand(k, k.black, -0.9, 1.9, ramp(0.2, 0.62), ramp(0.42, 0.84), 0.008);
    sideBand(k, red, 0.5, 2.05, ramp(0.42, 0.8), ramp(0.52, 0.9), 0.01);
    deckBand(k, red, -1.85, -0.83, ramp(-0.34, -0.55), ramp(-0.12, -0.3));
    deckBand(k, k.black, -1.85, -0.83, ramp(0.12, 0.3), ramp(0.34, 0.55));
    for (const s of [-1, 1]) deckBand(k, k.dark, -1.45, -1.05, flat(s * 0.2), flat(s * 0.4), 0.012);
    // Dachhutze und schwarzes Dachfeld.
    const roof = k.shape.cabin.roof;
    k.box([1.02, 0.012, 0.3], [0, roof, 0.78], k.black);
    k.box([0.3, spec.height - roof - 0.015, 0.34], [0, roof + (spec.height - roof - 0.015) / 2, -0.02], k.black, `Roof scoop`);
    // Großer mehrteiliger Heckflügel.
    const zw = L / 2 - 0.21;
    wing(k, { z: zw, y: spec.height - 0.085, span: 1.6, chord: 0.36, support: 0.95, plate: 0.22 });
    wing(k, { z: zw - 0.05, y: spec.height - 0.22, span: 1.3, chord: 0.22, plate: 0.06, color: red });
    k.box([1.6, 0.05, 0.04], [0, spec.height - 0.05, zw + 0.16], k.paint);
    for (const s of [-1, 0, 1]) {
      k.box([0.028, 0.26, 0.34], [s * 0.42, spec.height - 0.17, zw], k.black);
    }
  },
  s1e2(k) {
    const { L, zFront, zRear, spec } = k;
    const yellow = k.mat(0xf2c200);
    const grey = k.mat(0x6f737a);
    const front = zFront - 0.006;
    const rw = k.at(zRear).w;
    // Gestufter Riesen-Frontspoiler mit Flics.
    const fw = k.halfWidth;
    k.box([fw * 1.92, 0.07, 0.3], [0, 0.17, -L / 2 + 0.15], k.black, `Front spoiler lip`);
    k.box([fw * 1.84, 0.17, 0.2], [0, 0.28, -L / 2 + 0.14], k.paint, `Front spoiler`);
    k.box([fw * 1.2, 0.09, 0.012], [0, 0.28, -L / 2 + 0.035], k.dark);
    for (const s of [-1, 1]) {
      k.box([0.03, 0.27, 0.36], [s * (fw - 0.03), 0.3, -L / 2 + 0.19], k.paint, `Spoiler fence`);
      k.box([0.3, 0.025, 0.18], [s * (fw - 0.19), 0.5, -L / 2 + 0.17], k.black, `Canard`);
    }
    endPanel(k, k.black, front, 0.0, k.at(zFront).w * 0.96, 0.46, 0.66);
    endPanel(k, k.lamp, front - 0.003, 0.26, 0.68, 0.5, 0.62);
    endPanel(k, k.black, zRear + 0.006, 0.0, rw * 0.95, 0.6, 0.81);
    endPanel(k, k.tail, zRear + 0.01, 0.34, rw * 0.9, 0.63, 0.78);
    for (const [mat, y0, y1, lift] of [
      [yellow, 0.66, 0.72, 0.007],
      [grey, 0.56, 0.66, 0.008],
      [k.black, 0.5, 0.56, 0.009],
    ]) {
      sideBand(k, mat, zFront, zRear, flat(y0), flat(y1), lift);
    }
    for (const [mat, a, b] of [
      [yellow, 0.24, 0.36],
      [grey, 0.36, 0.48],
      [k.black, 0.48, 0.56],
    ]) {
      for (const s of [-1, 1]) deckBand(k, mat, zFront, -0.67, flat(s * a), flat(s * b));
    }
    deckBand(k, k.dark, -1.55, -1.1, flat(-0.18), flat(0.18), 0.012);
    const roof = k.shape.cabin.roof;
    k.box([0.98, 0.012, 0.16], [0, roof, -0.1], yellow);
    k.box([0.5, spec.height - roof, 0.26], [0, (spec.height + roof) / 2, 0.55], k.black, `Roof vent`);
    // Großer Heckflügel auf dem kurzen Heck.
    const zw = L / 2 - 0.29;
    wing(k, { z: zw, y: 1.2, span: 1.62, chord: 0.48, support: 0.86, plate: 0.26, color: k.paint, tilt: 0.18 });
    k.box([1.6, 0.04, 0.05], [0, 1.285, zw + 0.23], k.black);
    for (const s of [-1, 1]) k.box([0.05, 0.3, 0.6], [s * 0.66, 1.02, zw - 0.12], k.paint);
  },
  deltas4(k) {
    const { L, zFront, zRear, spec } = k;
    const navy = k.mat(0x0d2b6b);
    const sky = k.mat(0x3a9fe0);
    const red = k.mat(RED);
    const front = zFront - 0.006;
    const rw = k.at(zRear).w;
    endPanel(k, k.black, front, 0.0, k.at(zFront).w * 0.95, 0.42, 0.62);
    endPanel(k, k.lamp, front - 0.003, 0.46, 0.7, 0.47, 0.59);
    endPanel(k, k.lamp, front - 0.003, 0.22, 0.42, 0.47, 0.59);
    // Flaches Heck: Lüftungsgitter und Leuchten.
    endPanel(k, k.black, zRear + 0.006, 0.0, rw * 0.95, 0.52, 0.92);
    endPanel(k, k.tail, zRear + 0.012, 0.52, rw * 0.9, 0.68, 0.84);
    endPanel(k, k.amber, zRear + 0.012, 0.52, rw * 0.9, 0.62, 0.67);
    for (let i = 0; i < 5; i++) {
      k.box([0.84, 0.022, 0.012], [0, 0.59 + i * 0.065, zRear + 0.012], k.grey);
    }
    // Große Lufteinlässe hinter den Türen.
    for (const s of [-1, 1]) {
      const x = s * (k.at(0.6).w + 0.016);
      k.poly([[x, 0.44, 0.34], [x, 0.44, 0.82], [x, 0.8, 0.82], [x, 0.74, 0.5]], k.dark, `Side intake`);
      k.box([0.07, 0.04, 0.5], [s * (k.at(0.6).w + 0.035), 0.8, 0.62], k.black);
    }
    sideBand(k, navy, zFront, zRear, flat(0.28), flat(0.44), 0.007);
    sideBand(k, sky, zFront, zRear, flat(0.44), flat(0.52), 0.008);
    sideBand(k, red, zFront, zRear, flat(0.66), flat(0.73), 0.009);
    deckBand(k, navy, zFront, -0.73, flat(-0.5), flat(-0.22));
    deckBand(k, sky, zFront, -0.73, flat(-0.22), flat(-0.1));
    deckBand(k, red, zFront, -0.73, flat(-0.1), flat(0.02));
    // Große Motorraum-Entlüftungen auf dem Heckdeck.
    for (let i = 0; i < 4; i++) {
      const z = 1.22 + i * 0.16;
      k.box([1.0, 0.03, 0.09], [0, k.at(z).deck + 0.012, z], k.black, `Engine vent`);
    }
    const roof = k.shape.cabin.roof;
    k.box([0.42, 0.06, 0.34], [0, roof + 0.025, 0.55], k.black, `Roof intake`);
    // Dachflügel und Heckflügel.
    wing(k, { z: 0.9, y: spec.height - 0.04, span: 1.18, chord: 0.3, support: roof - 0.05, plate: 0.09, color: k.paint });
    wing(k, { z: L / 2 - 0.17, y: 1.19, span: 1.56, chord: 0.28, support: 0.95, plate: 0.18, color: navy });
  },
  impreza(k) {
    const { L, zFront, zRear, spec } = k;
    const yellow = k.mat(0xffcb05, { emissive: 0x332700 });
    const front = zFront - 0.006;
    const rw = k.at(zRear).w;
    endPanel(k, k.black, front, 0.0, 0.3, 0.46, 0.6);
    endPanel(k, k.black, front, 0.04, 0.58, 0.32, 0.43);
    endPanel(k, k.lamp, front - 0.003, 0.34, 0.66, 0.49, 0.61, 0.012);
    for (const s of [-1, 1]) {
      const lamp = k.add(new CylinderGeometry(0.095, 0.095, 0.05, 14), k.lamp, `Spot lamp`);
      lamp.rotation.x = Math.PI / 2;
      lamp.position.set(s * 0.47, 0.39, -L / 2 + 0.03);
    }
    endPanel(k, k.black, zRear + 0.006, 0.0, rw * 0.95, 0.7, 0.89);
    endPanel(k, k.tail, zRear + 0.01, 0.36, rw * 0.9, 0.73, 0.87);
    endPanel(k, k.amber, zRear + 0.013, 0.36, 0.48, 0.73, 0.87);
    // Gelbe Schwünge an den Flanken.
    sideBand(k, yellow, -0.85, 0.9, ramp(0.29, 0.5), ramp(0.4, 0.56), 0.008);
    sideBand(k, yellow, 0.55, zRear, ramp(0.45, 0.72), ramp(0.52, 0.82), 0.009);
    sideBand(k, yellow, zFront, -1.0, ramp(0.5, 0.64), ramp(0.56, 0.72), 0.008);
    for (const s of [-1, 1]) deckBand(k, yellow, zFront, -0.76, flat(s * 0.54), flat(s * 0.62));
    // Haubenhutze.
    const y = k.at(-1.2).deck;
    k.box([0.56, 0.085, 0.42], [0, y + 0.03, -1.15], k.paint, `Bonnet scoop`);
    k.box([0.48, 0.055, 0.012], [0, y + 0.035, -1.366], k.dark);
    const roof = k.shape.cabin.roof;
    k.box([0.34, spec.height - roof, 0.3], [0, (spec.height + roof) / 2, -0.02], k.paint, `Roof vent`);
    // Hoher Kofferraumflügel.
    const zw = L / 2 - 0.19;
    wing(k, { z: zw, y: 1.24, span: 1.46, chord: 0.3, support: 0.92, plate: 0.2, color: k.paint });
    k.box([1.4, 0.015, 0.06], [0, 1.268, zw + 0.11], yellow);
    k.box([1.3, 0.03, 0.14], [0, 0.985, zw + 0.06], k.paint, `Boot lip`);
  },
  stratos(k) {
    const { zFront, zRear, spec } = k;
    const green = k.mat(0x0d8a48);
    const red = k.mat(RED);
    const rw = k.at(zRear).w;
    // Zusatzscheinwerfer und Klappscheinwerfer-Deckel.
    for (const s of [-1, 1]) {
      for (const x of [0.18, 0.42]) {
        const lamp = k.add(new CylinderGeometry(0.085, 0.085, 0.07, 14), k.lamp, `Spot lamp`);
        lamp.rotation.x = Math.PI / 2;
        lamp.position.set(s * x, 0.47, zFront + 0.02);
      }
      deckBand(k, k.black, -1.55, -1.3, flat(s * 0.42), flat(s * 0.64));
    }
    endPanel(k, k.black, zFront - 0.006, 0.0, 0.5, 0.28, 0.36);
    // Heck: schwarzes Band mit runden Leuchten.
    endPanel(k, k.black, zRear + 0.006, 0.0, rw * 0.95, 0.52, 0.8);
    for (const s of [-1, 1]) {
      for (const x of [0.36, 0.58]) {
        const lamp = k.add(new CylinderGeometry(0.09, 0.09, 0.03, 16), x > 0.5 ? k.tail : k.amber, `Round tail lamp`);
        lamp.rotation.x = Math.PI / 2;
        lamp.position.set(s * x, 0.66, zRear + 0.018);
        k.add(new TorusGeometry(0.093, 0.012, 6, 18), k.metal).position.set(s * x, 0.66, zRear + 0.034);
      }
    }
    sideBand(k, green, zFront, zRear, ramp(0.3, 0.6), ramp(0.42, 0.72), 0.008);
    sideBand(k, red, zFront, zRear, ramp(0.24, 0.5), ramp(0.3, 0.6), 0.009);
    deckBand(k, green, zFront, -0.95, flat(-0.3), flat(-0.08));
    deckBand(k, red, zFront, -0.95, flat(0.08), flat(0.3));
    for (const s of [-1, 1]) deckBand(k, green, 0.8, zRear, flat(s * 0.44), flat(s * 0.6));
    // Lamellen auf der Motorhaube hinten.
    for (let i = 0; i < 5; i++) {
      const z = 0.86 + i * 0.14;
      k.box([0.74, 0.025, 0.07], [0, k.at(z).deck + 0.012, z], k.black, `Louvre`);
    }
    // Visier über der Rundum-Scheibe, Dachspoiler und Entenbürzel.
    const roof = k.shape.cabin.roof;
    const [, z1, z2] = k.shape.cabin.z;
    const bow = k.shape.cabin.bow * 0.7;
    const rows = [[], []];
    for (let i = 0; i <= 10; i++) {
      const s = -1 + i / 5;
      const z = z1 - bow * (1 - s * s);
      rows[0].push([s * 0.57, roof + 0.006, z - 0.02]);
      rows[1].push([s * 0.57, roof + 0.006, z + 0.11]);
    }
    k.loft(rows, () => k.black, false);
    wing(k, { z: z2 + 0.08, y: spec.height - 0.025, span: 1.14, chord: 0.22, support: roof - 0.06, plate: 0.05, color: k.black, tilt: -0.12 });
    const tail = [
      [-rw * 0.92, 0.83, zRear - 0.24],
      [-rw * 0.92, 0.95, zRear + 0.015],
      [rw * 0.92, 0.95, zRear + 0.015],
      [rw * 0.92, 0.83, zRear - 0.24],
    ];
    k.poly(tail, k.black, `Duck tail`);
    k.poly([tail[1], tail[2], [rw * 0.92, 0.81, zRear], [-rw * 0.92, 0.81, zRear]], k.paint);
    for (const s of [-1, 1]) {
      const x = s * rw * 0.92;
      k.poly([[x, 0.81, zRear - 0.24], [x, 0.95, zRear + 0.015], [x, 0.8, zRear]], k.paint);
    }
  },
};

const RALLY_WHEEL_STYLES = {
  yaris: { spokes: 10, rimRatio: 0.70 },
  yaris1: { spokes: 6, rimRatio: 0.72, split: true },
  s1e2: { spokes: 8, rimRatio: 0.69 },
  deltas4: { spokes: 8, rimRatio: 0.70, split: true },
  impreza: { spokes: 5, rimRatio: 0.73, split: true },
  stratos: { spokes: 5, rimRatio: 0.70 },
};

const RALLY_BADGES = {
  yaris1: ['TOYOTA', 'GR YARIS', 0.71],
  s1e2: ['AUDI', 'QUATTRO', 0.705],
  deltas4: ['LANCIA', 'DELTA S4', 0.60],
  impreza: ['SUBARU', 'IMPREZA', 0.78],
  stratos: ['LANCIA', 'STRATOS', 0.686],
};

const HISTORIC_REAR_LAMPS = {
  yaris1(k, side, z) {
    k.poly([[side * 0.39, 0.80, z], [side * 0.68, 0.79, z], [side * 0.76, 0.835, z - 0.10], [side * 0.66, 0.852, z], [side * 0.39, 0.825, z]], k.tail, 'Slim Rally1 tail light');
    k.box([0.15, 0.018, 0.012], [side * 0.56, 0.77, z + 0.004], k.lamp, 'Rear lens insert');
  },
  s1e2(k, side, z) {
    for (let i = 0; i < 7; i++) {
      k.box([0.016, 0.12, 0.013], [side * (0.365 + i * 0.056), 0.71, z], k.black, 'Quattro tail lamp rib');
    }
    k.box([0.11, 0.049, 0.016], [side * 0.643, 0.752, z + 0.008], k.amber, 'Outer indicator');
    for (let i = 0; i < 4; i++) {
      k.box([0.24, 0.017, 0.012], [side * 0.30, 0.493 + i * 0.032, z], k.black, 'Rear valance slot');
    }
  },
  deltas4(k, side, z) {
    k.box([0.255, 0.033, 0.015], [side * 0.65, 0.718, z], k.lamp, 'Delta S4 reverse lens');
    for (let i = 0; i < 4; i++) {
      k.box([0.019, 0.13, 0.015], [side * (0.25 + i * 0.056), 0.466, z], k.black, 'Rear panel vertical grille');
    }
  },
  impreza(k, side, z) {
    k.box([0.145, 0.043, 0.017], [side * 0.57, 0.747, z], k.lamp, 'Impreza reverse lens');
    k.box([0.235, 0.012, 0.016], [side * 0.545, 0.792, z + 0.005], k.black, 'Rear lamp divider');
    const seam = [[side * 0.25, 0.902, z], [side * 0.27, 0.865, z], [side * 0.30, 0.69, z], [side * 0.282, 0.69, z]];
    k.poly(seam, k.black, 'Boot panel seam');
  },
  stratos(k, side, z) {
    for (let i = 0; i < 6; i++) {
      k.box([0.015, 0.124, 0.012], [side * (0.079 + i * 0.036), 0.612, z - 0.006], k.grey, 'Stratos rear mesh rib');
    }
  },
};

function addHistoricRearDetails(k) {
  const [make, model, height] = RALLY_BADGES[k.id];
  const z = k.zRear + 0.025;
  rearBadge(k.shell, k.metal, make, [0, height, z], 0.047, 3);
  rearBadge(k.shell, k.metal, model, [0, height - 0.065, z], 0.031, 2);
  const rear = k.at(k.zRear);
  const outlets = {
    yaris1: [-0.53, 0.53],
    s1e2: [-0.44],
    deltas4: [-0.36, 0.36],
    impreza: [-0.54],
    stratos: [-0.51, 0.51],
  }[k.id];
  for (const x of outlets) roundOutlet(k.shell, k.metal, k.dark, 'Rear exhaust', [x, rear.bottom - 0.017, z + 0.013], 0.045, 0.013);
  for (const side of [-1, 1]) {
    HISTORIC_REAR_LAMPS[k.id](k, side, z);
    k.box([0.13, 0.023, 0.015], [side * rear.w * 0.86, rear.bottom + 0.17, z], k.tail, 'Rear bumper reflector');
    const x = side * (k.at(0.41).w + 0.014);
    const handle = k.box([0.024, 0.026, 0.118], [x, k.at(0.41).shoulder - 0.047, 0.41], k.black, 'Door handle');
    handle.rotation.y = side * 0.035;
  }
}

function buildWheels(k) {
  const { spec, root, wr, shape } = k;
  const materials = {
    tyre: k.mat(0x17181b, { roughness: 0.95, metalness: 0 }),
    rim: k.mat(shape.rim, { metalness: 0.6, roughness: 0.35 }),
    dark: k.dark,
    metal: k.grey,
    caliper: k.mat(k.id === 'impreza' ? 0xc8a04c : 0x8c4540),
  };
  const wheels = [];
  for (const z of [-spec.wheelbase / 2, spec.wheelbase / 2]) {
    for (const side of [-1, 1]) {
      const wheel = new Group();
      wheel.name = `Wheel_${z < 0 ? 'F' : 'R'}${side < 0 ? 'L' : 'R'}`;
      wheel.position.set(side * spec.track / 2, wr, z);
      wheel.rotation.order = 'YXZ';
      root.add(wheel);
      wheels.push(wheel);
      detailWheel(wheel, materials, wr, TYRE_WIDTH, side, { ...RALLY_WHEEL_STYLES[k.id], blocks: true });
    }
  }
  return wheels;
}

export function buildRallyCar(id, spec, batch) {
  if (!SHAPES[id]) throw Error(`Unknown rally car ${id}`);
  const k = makeKit(id, spec);
  buildBody(k);
  buildFlares(k);
  buildCabin(k);
  buildCommon(k);
  DETAILS[id](k);
  if (id !== 'yaris') addHistoricRearDetails(k);
  const wheels = buildWheels(k);
  for (const group of [k.shell, ...wheels]) batch(group);
  return { root: k.root, wheels, shell: k.shell };
}
