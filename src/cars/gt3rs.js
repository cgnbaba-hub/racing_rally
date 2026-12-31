import {
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  DataTexture,
  DoubleSide,
  EquirectangularReflectionMapping,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  MeshMatcapMaterial,
  LinearFilter,
  MeshStandardMaterial,
  SphereGeometry,
  SRGBColorSpace,
  TubeGeometry,
  Vector3,
} from 'three/webgpu';
import { rearBadge } from './detail.js';
import { gtWheels } from './gtWheels.js';

const mix = (a, b, t) => a + t * (b - a);
const between = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const samples = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));
const bell = (x) => Math.exp(-x * x);
const tau = Math.PI * 2;
const signs = [-1, 1];

// A car-local reflection probe, shared by the clear coat, metal and glass.
// Bright strips break up the highlights as the view travels over the fenders.
function reflectionProbe(urban) {
  const w = 512,
    h = 256;
  const pixels = new Uint8Array(w * h * 4);
  const hash = (i) => Math.sin(13.317 * i + 2.48) * 0.5 + 0.5;
  for (let x = 0; x < w; x++) {
    const angle = (x / w) * tau;
    const block = Math.floor(x / 19);
    const ridge = urban
      ? 0.13 + hash(block) * 0.49
      : 0.22 + 0.1 * Math.sin(7 * angle) + 0.07 * Math.sin(13 * angle) + hash(x) * 0.05;
    for (let y = 0; y < h; y++) {
      const elevation = (y / h) * Math.PI - Math.PI / 2;
      let rgb;
      if (elevation < 0) rgb = elevation > -0.045 ? [138, 149, 161] : [23, 27, 33];
      else if (elevation < ridge) {
        const window = urban && x % 6 > 1 && y % 6 > 2;
        const v = window ? 206 : 15 + 26 * hash(block);
        rgb = [v, v + 9, v + 18];
      } else {
        const v = 216 - 97 * elevation + 48 * bell((elevation - ridge) * 8);
        rgb = [v, v + 30, v + 65];
        if (Math.abs(Math.sin(3 * angle + 0.2)) < 0.26 && elevation < 0.95) rgb = [250, 253, 255];
      }
      const offset = 4 * (y * w + x);
      for (let c = 0; c < 3; c++) pixels[offset + c] = Math.min(255, rgb[c]);
      pixels[offset + 3] = 255;
    }
  }
  const map = new DataTexture(pixels, w, h);
  map.mapping = EquirectangularReflectionMapping;
  map.colorSpace = SRGBColorSpace;
  map.needsUpdate = true;
  return map;
}

// Bake the blue base layer, a soft horizon and a sharp clear-coat highlight
// into a view-normal lookup for compact GPUs. No environment convolution.
function compactFinish() {
  const size = 192;
  const texels = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const x = (((i % size) + 0.5) / size) * 2 - 1;
    const y = ((Math.floor(i / size) + 0.5) / size) * 2 - 1;
    const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
    const horizon = 2 * y * z;
    const sky = 0.5 + 0.5 * Math.tanh(12 * (horizon - 0.22));
    const edge = (1 - z) ** 3;
    const sun = 162 * bell((x + 0.26) * 7) * bell((y - 0.58) * 13);
    const streak = 74 * bell((horizon - 0.37 - 0.16 * x) * 18) + 24 * bell((y - 0.33) * 5);
    const light = 45 * edge + sun + streak + 0.42 * streak * sky;
    texels.set([26 + 14 * sky + light, 43 + 29 * sky + light, 116 + 64 * sky + light + 28 * y, 255], 4 * i);
  }
  const matcap = new DataTexture(new Uint8Array(texels.buffer), size, size);
  matcap.colorSpace = SRGBColorSpace;
  matcap.minFilter = matcap.magFilter = LinearFilter;
  matcap.needsUpdate = true;
  return new MeshMatcapMaterial({ matcap, side: DoubleSide });
}

// Uniformly smooth tangents between hand-placed sections, including at the axles.
function profile(keys, z) {
  let i = 0;
  while (i < keys.length - 2 && z > keys[i + 1][0]) i++;
  const a = keys[Math.max(i - 1, 0)],
    b = keys[i],
    c = keys[i + 1],
    d = keys[Math.min(i + 2, keys.length - 1)];
  const span = c[0] - b[0],
    t = Math.min(1, Math.max(0, (z - b[0]) / span));
  return b.slice(1).map((v, j) => {
    const k = j + 1;
    const m = (span * (c[k] - a[k])) / (c[0] - a[0]);
    const n = (span * (d[k] - b[k])) / (d[0] - b[0]);
    return mix(v, c[k], t * t * (3 - 2 * t)) + t * (1 - t) * ((1 - t) * m - t * n);
  });
}

function geometry(rows) {
  const width = rows[0].length;
  const indices = [];
  for (let i = 1; i < rows.length; i++)
    for (let j = 1; j < width; j++) {
      const a = (i - 1) * width + j - 1,
        b = a + width;
      indices.push(a, b, b + 1, a, b + 1, a + 1);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(rows.flat(2), 3));
  g.setIndex(indices);
  // Compute tangents in each grid direction independently. Triangle-area
  // weighting causes ripples where a wheel cut introduces shorter stations.
  const normals = [];
  const tangent = (prev, here, next) => {
    const result = new Vector3();
    if (prev) result.add(new Vector3(...here).sub(new Vector3(...prev)).normalize());
    if (next) result.add(new Vector3(...next).sub(new Vector3(...here)).normalize());
    return result;
  };
  for (const [i, row] of rows.entries()) {
    for (const [j, p] of row.entries()) {
      const du = tangent(rows[i - 1]?.[j], p, rows[i + 1]?.[j]);
      const dv = tangent(row[j - 1], p, row[j + 1]);
      const n = du.cross(dv).normalize();
      if (!n.lengthSq()) n.set(0, 1, 0);
      normals.push(n.x, n.y, n.z);
    }
  }
  g.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  return g;
}

export function buildGT(spec, high, urban, merge) {
  const root = new Group(),
    shell = new Group();
  shell.name = 'Body';
  root.add(shell);
  const map = high ? reflectionProbe(urban) : null;
  const material = (color, roughness = 0.42, metalness = 0.08, extra = {}) =>
    new MeshStandardMaterial({ color, roughness, metalness, side: DoubleSide, ...extra });
  const paint = high
    ? new MeshPhysicalMaterial({
        color: 0x122d99,
        metalness: 0.65,
        roughness: 0.186,
        clearcoat: 1,
        clearcoatRoughness: 0.059,
        envMap: map,
        envMapIntensity: 1.43,
        side: DoubleSide,
      })
    : compactFinish();
  const dark = material(0x060811, 0.76);
  const carbon = material(0x1b1e28, 0.32, 0.5, { envMap: map, envMapIntensity: 0.48 });
  const alloy = material(0xc4c7d2, 0.23, 0.83, { envMap: map, envMapIntensity: 1.2 });
  const glass = material(0x142837, 0.095, 0.42, {
    transparent: true,
    opacity: 0.67,
    depthWrite: false,
    envMap: map,
    envMapIntensity: 1.15,
  });
  const red = material(0x790e1c, 0.17, 0.4, { envMap: map });
  const led = material(0xdf1014, 0.26, 0.15, { emissive: 0xff1608, emissiveIntensity: 1.25 });
  const white = material(0xe6f4ff, 0.12, 0.2, { emissive: 0xcedfff, emissiveIntensity: 1.1 });
  const plate = material(0xffd24a, 0.36);
  function part(mat, geo, name, position) {
    const mesh = new Mesh(geo, mat);
    mesh.name = name;
    if (position) mesh.position.fromArray(position);
    mesh.castShadow = mat !== glass;
    mesh.receiveShadow = true;
    shell.add(mesh);
    return mesh;
  }
  const grid = (mat, rows, name) => part(mat, geometry(rows), name);
  const box = (mat, pos, size, name) => part(mat, new BoxGeometry(...size), name, pos);
  function oval(mat, pos, size, name) {
    const mesh = part(mat, new SphereGeometry(1, high ? 20 : 8, high ? 10 : 4), name, pos);
    mesh.scale.fromArray(size);
    return mesh;
  }
  function line(mat, pts, radius, name, closed = false) {
    const path = new CatmullRomCurve3(
      pts.map((p) => new Vector3(...p)),
      closed,
    );
    return part(
      mat,
      new TubeGeometry(path, high ? pts.length * 3 : pts.length, radius, high ? 7 : 3, closed),
      name,
    );
  }
  // Leave 41 mm for the splitter and 51 mm for the rear panel.
  const end = (spec.length - 0.092) / 2,
    axle = spec.wheelbase / 2,
    radius = spec.wheelRadius + 0.041;
  // Distance along body, half breadth, wing crown, centre skin height.
  const sections = [
    [-end, 0.764, 0.563, 0.542],
    [-2.17, 0.847, 0.644, 0.589],
    [-1.95, 0.897, 0.785, 0.64],
    [-1.63, 0.919, 0.844, 0.69],
    [-axle, 0.922, 0.866, 0.751],
    [-0.87, 0.911, 0.827, 0.8],
    [-0.39, 0.881, 0.801, 0.809],
    [0.1, 0.867, 0.803, 0.81],
    [0.62, 0.912, 0.847, 0.829],
    [axle, 0.95, 0.913, 0.853],
    [1.64, 0.936, 0.901, 0.843],
    [1.95, 0.912, 0.855, 0.808],
    [2.17, 0.878, 0.815, 0.783],
    [end, 0.805, 0.765, 0.756],
  ];
  const shape = (z) => profile(sections, z);
  const setback = (z, u) => z - Math.sign(z) * 0.197 * u * u * bell((end - Math.abs(z)) / 0.4);
  const arch = (z) => Math.abs(Math.abs(z) - axle);
  const stations = new Set(samples(high ? 86 : 28, (t) => mix(-end, end, t)));
  for (const sign of signs) {
    for (const v of samples(high ? 32 : 12, (t) => Math.cos(t * Math.PI))) stations.add(sign * axle + radius * v);
    for (const s of signs) stations.add(sign * axle + s * (radius + 0.004));
  }
  const zs = [...stations].sort((a, b) => a - b);
  const ring = (z) => {
    const [w, crest, deck] = shape(z);
    const d = arch(z);
    const cut = d <= radius + 1e-7;
    const sill = 0.157 + 0.05 * bell((Math.abs(z) - end) * 3);
    const low = cut ? spec.wheelRadius + Math.sqrt(Math.max(0, radius ** 2 - d * d)) : sill;
    const fold = crest - 0.145;
    const shoulder = Math.max(fold, low + 0.02);
    const half = [
      [cut ? w - 0.34 : w - 0.135, low - 0.008],
      [w - 0.032, low],
      [w - 0.011, low + 0.012],
      [w - (cut ? 0.019 : 0.04), mix(low, shoulder, 0.32)],
      [w - 0.014, mix(low, shoulder, 0.76)],
      [w, shoulder],
      [w - 0.006, mix(shoulder, crest, 0.44)],
      [w - 0.031, mix(shoulder, crest, 0.78)],
      [w - 0.069, mix(shoulder, crest, 0.95)],
      [w - 0.114, crest],
      [w - 0.161, mix(crest, deck, 0.13)],
      [w * 0.732, mix(crest, deck, 0.74)],
      [w * 0.6, deck - 0.003],
      [w * 0.39, deck + 0.003],
    ];
    const points = high ? half : half.filter((_, i) => ![1, 6, 8, 10, 13].includes(i));
    const side = (sign) => points.map(([x, y]) => [sign * x, y, setback(z, x / w)]);
    return [...side(-1), [0, deck + 0.006, z], ...side(1).reverse()];
  };
  grid(paint, zs.map(ring), 'Sculpted fenders and recessed wheel arches');
  box(dark, [0, 0.193, 0], [1.29, 0.042, 4.03], 'Undertray');
  for (const side of signs) {
    for (const centre of [-axle, axle]) {
      // A small rolled lip catches the light at the arch opening.
      grid(
        paint,
        samples(high ? 44 : 14, (t) => {
          const c = Math.cos(Math.PI * t),
            sn = Math.sin(Math.PI * t);
          return [0, 0.007, 0.019].map((dr, i) => {
            const z = centre + (radius + dr) * c,
              x = shape(z)[0] + [0.001, 0.004, -0.008][i];
            return [side * x, spec.wheelRadius + (radius + dr) * sn, z];
          });
        }),
        'Rolled arch edge',
      );
      const arc = samples(high ? 36 : 14, (t) => {
        const z = centre + radius * Math.cos(Math.PI * t);
        const y = spec.wheelRadius + radius * Math.sin(Math.PI * t);
        return [
          [side * (shape(z)[0] - 0.024), y, z],
          [side * 0.592, y - 0.004, z],
        ];
      });
      grid(dark, arc, 'Wheel well liner');
      grid(
        dark,
        arc.map(([, [x, y, z]]) => [
          [x, y, z],
          [x, 0.177, z],
        ]),
        'Inner wheel tub',
      );
      for (const sign of signs) {
        const z = centre + sign * radius;
        grid(
          dark,
          [
            [0.168, 0.363].map((y) => [side * 0.588, y, z]),
            [0.168, 0.363].map((y) => [side * (shape(z)[0] - 0.024), y, z]),
          ],
          'Arch end',
        );
      }
    }
    grid(
      carbon,
      samples(high ? 16 : 5, (t) => {
        const z = mix(-0.858, 0.855, t);
        const w = shape(z)[0];
        return [
          [side * (w - 0.04), 0.24, z],
          [side * (w + 0.009), 0.157, z],
          [side * (w + 0.027), 0.122, z],
          [side * (w - 0.08), 0.113, z],
        ];
      }),
      'Sill blade',
    );
  }
  // Curved returns around the front bumper and the rear licence recess.
  for (const side of signs) {
    const edge = ring(side * end);
    const corner = high ? 7 : 5;
    const crown = edge.slice(corner, -corner);
    const lip = crown.map(([x, y, z]) => [x, y - 0.023, z + side * 0.004]);
    const curvedRow = (index, height, depth) => {
      const [outer, y, z] = edge[index];
      return crown.map(([px]) => {
        const u = px / Math.abs(crown[0][0]);
        const inset = Math.abs(u) ** 4;
        return [-outer * u, mix(height, y, inset), mix(side * (end + depth), z, u * u)];
      });
    };
    grid(
      paint,
      [
        curvedRow(high ? 1 : 0, 0.185, -0.045),
        curvedRow(high ? 2 : 1, 0.254, -0.015),
        curvedRow(high ? 3 : 2, 0.351, 0),
        curvedRow(high ? 4 : 3, side > 0 ? 0.485 : 0.427, 0.008),
        curvedRow(high ? 5 : 4, side > 0 ? 0.546 : 0.464, -0.002),
        ...(high ? [curvedRow(6, side > 0 ? 0.667 : 0.501, 0)] : []),
        lip,
        crown,
      ],
      'Rounded bumper return',
    );
    for (const sign of signs) {
      const index = sign < 0 ? corner - 1 : edge.length - corner;
      const anchor = sign < 0 ? 0 : crown.length - 1;
      const patch = new BufferGeometry();
      patch.setAttribute(
        'position',
        new Float32BufferAttribute([edge[index], lip[anchor], crown[anchor]].flat(), 3),
      );
      patch.computeVertexNormals();
      part(paint, patch, 'Fascia corner');
    }
    if (side > 0) {
      grid(
        paint,
        samples(high ? 36 : 12, (t) => {
          const x = mix(-0.805, 0.805, t),
            u = x / 0.805;
          const z = end - 0.197 * u * u - 0.073 * u ** 14;
          const haunch = bell((Math.abs(x) - 0.41) * 6);
          return [
            [x, 0.264, z - 0.018],
            [x, 0.299, z + 0.013],
            [x, 0.34, z + 0.022 + haunch * 0.02],
            [x, 0.437, z + 0.018 + haunch * 0.024],
            [x, 0.472, z + 0.009],
            [x, 0.5, z - 0.013],
          ];
        }),
        'Rear bumper shoulders',
      );
    }
  }

  // Each row defines the centreline height and the rolled roof edge.
  const roof = [
    [-1.039, 0.774, 0.697],
    [-0.89, 0.897, 0.669],
    [-0.57, 1.156, 0.591],
    [-0.37, 1.264, 0.552],
    [-0.18, 1.308, 0.537],
    [0.18, spec.height, 0.532],
    [0.45, 1.294, 0.538],
    [0.69, 1.236, 0.561],
    [0.95, 1.12, 0.609],
    [1.24, 0.976, 0.657],
    [1.51, 0.835, 0.688],
  ];
  const canopy = (z, u) => {
    const [height, width] = profile(roof, z);
    return [width * u, height - 0.052 * u * u - 0.024 * u ** 8, z + 0.062 * (1 - u * u) * z];
  };
  const rows = (from, to, fn, n = high ? 10 : 3) => samples(n, (t) => fn(mix(from, to, t)));
  const canopyPatch = (mat, from, to, left, right, name) =>
    grid(
      mat,
      rows(from, to, (z) => samples(high ? 18 : 7, (t) => canopy(z, mix(left, right, t)))),
      name,
    );
  canopyPatch(glass, -1.039, -0.301, -0.944, 0.944, 'Laminated windscreen');
  canopyPatch(paint, -0.301, 0.472, -1, 1, 'Arched roof');
  canopyPatch(glass, 0.472, 1.51, -0.824, 0.824, 'Tinted backlight');
  for (const s of signs) {
    canopyPatch(paint, -1.039, -0.301, 0.944 * s, s, 'A pillar');
    canopyPatch(paint, 0.472, 1.51, 0.824 * s, s, 'C pillar');
    const upper = (z) => canopy(z, s);
    const lower = (z) => [s * (0.691 + 0.029 * bell((z - 1.15) * 3)), shape(z)[2] - 0.017, z];
    const sideGlass = (z, t) => {
      const p = between(lower(z), upper(z), t);
      p[0] += s * 0.018 * Math.sin(Math.PI * t);
      return p;
    };
    const sidePatch = (mat, a, b, low, top, name) =>
      grid(
        mat,
        rows(a, b, (z) => samples(high ? 5 : 2, (t) => sideGlass(z, mix(low, top, t))), high ? 12 : 4),
        name,
      );
    sidePatch(paint, -1.039, 1.51, 0, 0.085, 'Window ledge');
    sidePatch(carbon, -1.039, 0.956, 0.085, 0.139, 'Window gasket');
    sidePatch(glass, -1.039, 0.282, 0.139, 0.94, 'Door glass');
    sidePatch(carbon, 0.282, 0.345, 0.139, 0.94, 'B pillar');
    sidePatch(glass, 0.345, 0.956, 0.139, 0.94, 'Quarter window');
    sidePatch(carbon, -1.039, 0.956, 0.94, 1, 'Roof seal');
    sidePatch(paint, 0.956, 1.51, 0.085, 1, 'Fastback buttress');
    const seam = [
      [-0.754, 0.774],
      [-0.762, 0.575],
      [-0.748, 0.261],
      [-0.68, 0.219],
      [0.35, 0.219],
      [0.484, 0.296],
      [0.592, 0.721],
      [0.568, 0.812],
    ];
    line(
      dark,
      seam.map(([z, y]) => [s * (shape(z)[0] - (y < 0.43 ? 0.011 : 0.002)), y, z]),
      0.0045,
      'Door shut line',
    );
    oval(carbon, [s * 0.891, 0.687, 0.38], [0.013, 0.024, 0.089], 'Recessed handle');
    const stem = [
      [s * 0.694, 0.811, -0.663],
      [s * 0.776, 0.863, -0.668],
      [s * 0.898, 0.89, -0.61],
    ];
    line(carbon, stem, 0.023, 'Mirror stem');
    oval(carbon, [s * 0.897, 0.909, -0.61], [0.091, 0.061, 0.099], 'Mirror housing');
    oval(paint, [s * 0.897, 0.934, -0.625], [0.09, 0.041, 0.086], 'Mirror cap');
    oval(alloy, [s * 0.897, 0.908, -0.544], [0.076, 0.046, 0.015], 'Mirror glass');
    box(dark, [s * 0.356, 0.871, 0.228], [0.401, 0.42, 0.13], 'Bucket seat').rotation.x = 0.19;
    oval(carbon, [s * 0.356, 1.076, 0.288], [0.147, 0.12, 0.085], 'Head restraint');
    for (const offset of [-0.087, 0.087])
      box(red, [s * 0.356 + offset, 0.922, 0.137], [0.043, 0.264, 0.019], 'Harness').rotation.x = 0.19;
    if (high) {
      line(
        carbon,
        [
          [s * 0.55, 0.836, 1.17],
          [s * 0.479, 1.175, 0.376],
          [s * 0.48, 0.788, 0.302],
        ],
        0.022,
        'Roll hoop',
      );
      line(
        carbon,
        [
          [s * 0.49, 1.17, 0.359],
          [-s * 0.49, 0.86, 1.189],
        ],
        0.019,
        'Cage cross brace',
      );
    }
  }
  box(dark, [0, 0.793, -0.681], [1.223, 0.103, 0.384], 'Dashboard');
  box(dark, [0, 0.801, 0.38], [1.365, 0.064, 1.52], 'Cabin floor');
  line(
    carbon,
    samples(14, (t) => [-0.356 + 0.168 * Math.cos(t * tau), 0.882 + 0.165 * Math.sin(t * tau), -0.442]).slice(
      0,
      -1,
    ),
    0.018,
    'Steering rim',
    true,
  );

  // Rear fascia. The two lamps sweep around the corner of the quarter panel.
  const tailZ = (x) => end - 0.197 * (x / 0.805) ** 2;
  const lampPoint = (s, t, v, lift = 0) => {
    const x = 0.516 + 0.316 * t;
    const centre = 0.61 + 0.076 * t * t;
    const h = 0.048 + 0.022 * Math.sin(t * Math.PI);
    return [s * x, centre + v * h, tailZ(x) + 0.038 - 0.051 * t ** 5 + lift];
  };
  for (const s of signs) {
    const lens = (mat, v0, v1, lift, name) =>
      grid(
        mat,
        samples(high ? 24 : 6, (t) => samples(high ? 4 : 1, (q) => lampPoint(s, t, mix(v0, v1, q), lift))),
        name,
      );
    lens(dark, -1.14, 1.16, 0, 'Recessed lamp bezel');
    lens(red, -0.99, 0.99, 0.007, 'Ruby lens');
    lens(led, -0.82, -0.64, 0.012, 'Lower tail blade');
    lens(led, 0.62, 0.79, 0.012, 'Upper tail blade');
    lens(alloy, -0.13, 0.09, 0.013, 'Reversing reflector');
    for (const t of [0.044, 0.946]) {
      line(led, [lampPoint(s, t, -0.7, 0.014), lampPoint(s, t, 0.7, 0.014)], 0.006, 'Light guide return');
    }
    if (high)
      for (let i = 1; i <= 12; i++) {
        const t = i / 14;
        line(red, [lampPoint(s, t, -0.52, 0.014), lampPoint(s, t, 0.52, 0.014)], 0.004, 'Prismatic reflector');
      }
    const centre = s * 0.082;
    const sleeve = (mat, rad, z0, z1, name) =>
      grid(
        mat,
        samples(high ? 32 : 12, (t) => {
          const x = centre + rad * Math.cos(t * tau),
            y = 0.214 + rad * Math.sin(t * tau);
          return [
            [x, y, z0],
            [x, y, z1],
          ];
        }),
        name,
      );
    sleeve(alloy, 0.065, 2.119, end + 0.023, 'Central GT exhaust');
    sleeve(dark, 0.057, 2.12, end + 0.022, 'Exhaust bore');
    grid(
      alloy,
      samples(high ? 32 : 12, (t) =>
        [0.057, 0.065].map((r) => [centre + r * Math.cos(t * tau), 0.214 + r * Math.sin(t * tau), end + 0.024]),
      ),
      'Rolled exhaust lip',
    );
    oval(dark, [centre, 0.214, end - 0.016], [0.06, 0.06, 0.007], 'Pipe shadow');
    for (const dx of [0.316, 0.512, 0.641])
      box(carbon, [s * dx, 0.168, tailZ(dx) - 0.094], [0.017, 0.089, 0.174], 'Diffuser fin');
    for (let i = 0; i < 3; i++) {
      const y = 0.322 + i * 0.018;
      grid(
        carbon,
        samples(high ? 12 : 4, (t) => {
          const x = 0.563 + 0.197 * t,
            z = tailZ(x) + 0.032;
          return [
            [s * x, y + t * 0.034, z],
            [s * x, y + t * 0.034 + 0.014, z],
          ];
        }),
        'Bumper vent',
      );
    }
  }
  const rearBand = (mat, w, y0, y1, lift, name) =>
    grid(
      mat,
      samples(high ? 28 : 10, (t) => {
        const x = mix(-w, w, t);
        return [
          [x, y0, tailZ(x) + lift],
          [x, y1, tailZ(x) + lift],
        ];
      }),
      name,
    );
  rearBand(carbon, 0.796, 0.162, 0.267, 0.003, 'Rear diffuser');
  rearBand(dark, 0.44, 0.479, 0.488, 0.01, 'Tailgate shut line');
  rearBand(dark, 0.68, 0.732, 0.747, 0.01, 'Rear deck seam');
  box(dark, [0, 0.388, end + 0.027], [0.512, 0.151, 0.024], 'Plate recess');
  box(plate, [0, 0.388, end + 0.042], [0.455, 0.116, 0.012], 'Registration panel');
  rearBadge(shell, dark, 'GT3 RS', [0, 0.39, end + 0.051], 0.064);
  rearBadge(shell, alloy, 'PORSCHE', [0, 0.628, end + 0.007], 0.045, 4);
  const grille = (mat, w, z0, z1, offset, name) =>
    grid(
      mat,
      rows(
        z0,
        z1,
        (z) => {
          const y = shape(z)[2] + offset;
          return [
            [-w, y, z],
            [w, y, z],
          ];
        },
        high ? 8 : 2,
      ),
      name,
    );
  grille(dark, 0.553, 1.568, 1.963, 0.014, 'Engine cover');
  for (let i = 0; i < 10; i++) {
    const z = 1.591 + i * 0.037;
    grille(carbon, 0.535, z, z + 0.016, 0.024, 'Engine louvre');
  }
  for (const s of signs) {
    const stanchion = [
      [1.641, 0.846],
      [1.796, 0.841],
      [1.874, 1.174],
      [1.935, 1.432],
      [1.878, 1.437],
      [1.804, 1.32],
      [1.738, 1.13],
    ];
    const rail = (x) => stanchion.map(([z, y]) => [x, y, z]);
    const pair = [rail(s * 0.531), rail(s * 0.564)];
    for (const pts of pair) grid(carbon, [pts.slice(0, 4), [pts[0], pts[6], pts[5], pts[4]]], 'Wing upright');
    grid(
      carbon,
      pair.map((row) => [...row, row[0]]),
      'Upright edge',
    );
    const tip = [1.643, 1.761, 1.998, 2.084];
    grid(
      carbon,
      tip.map((z, i) => [
        [s * 0.937, [1.405, 1.351, 1.364, 1.416][i], z],
        [s * 0.937, [1.459, 1.516, 1.537, 1.508][i], z],
      ]),
      'Wing endplate',
    );
  }
  function wing(mat, z, width, chord, height, tilt, name) {
    grid(
      mat,
      samples(high ? 30 : 8, (t) => {
        const s = 2 * t - 1;
        const base = height + 0.032 * s * s;
        return [
          [0, -0.01],
          [0.13, 0.014],
          [0.55, 0.019],
          [1, 0.009],
          [1, -0.008],
          [0.39, -0.02],
          [0, -0.01],
        ].map(([u, v]) => [s * width, base + v + u * tilt, z + u * chord + 0.043 * s * s]);
      }),
      name,
    );
  }
  wing(carbon, 1.62, 0.937, 0.301, 1.378, 0.035, 'Main airfoil');
  wing(carbon, 1.89, 0.934, 0.136, 1.438, 0.039, 'Separate adjustable wing flap');
  wing(carbon, 1.951, 0.68, 0.151, 0.821, 0.028, 'Deck spoiler');

  // Projector bowls and daytime running lights sit on the raised wings.
  const noseZ = (x) => -end + 0.197 * (x / 0.764) ** 2;
  for (const s of signs) {
    const optic = (u, v, d) => [s * (0.68 + u), 0.698 + v * 0.697 + d * 0.717, -1.942 + v * 0.717 - d * 0.697];
    const ringAt = (t, scale, d) => optic(0.145 * scale * Math.cos(t * tau), 0.192 * scale * Math.sin(t * tau), d);
    const bowl = (mat, keys, name) =>
      grid(
        mat,
        samples(high ? 40 : 14, (t) => keys.map(([scale, d]) => ringAt(t, scale, d))),
        name,
      );
    bowl(
      paint,
      [
        [1.47, -0.135],
        [1.31, -0.041],
        [1.17, 0.026],
        [1.095, 0.047],
        [1.025, 0.051],
        [0.968, 0.039],
      ],
      'Headlamp surround',
    );
    bowl(
      carbon,
      [
        [1, 0.044],
        [0.89, 0.024],
        [0, 0.017],
      ],
      'Recessed headlight',
    );
    bowl(
      alloy,
      [
        [0.94, 0.046],
        [0.868, 0.045],
      ],
      'Projector rim',
    );
    bowl(
      glass,
      [
        [0.989, 0.052],
        [0.73, 0.073],
        [0, 0.086],
      ],
      'Headlight cover',
    );
    for (const v of [-1, 1])
      for (const u of [-1, 1])
        oval(white, optic(u * 0.059, v * 0.075, 0.056), [0.023, 0.019, 0.021], 'Four point LED');
    for (const [w, h, d] of [
      [0.06, 0.052, 0.033],
      [0.036, 0.031, 0.049],
    ])
      oval(w === 0.06 ? alloy : dark, optic(0, 0, d), [w, h, h], 'Projector');
    for (const [a, b] of [
      [0, 0.415],
      [0.481, 0.771],
    ]) {
      const intake = (mat, v0, v1, depth, name) =>
        grid(
          mat,
          samples(high ? 12 : 4, (t) => {
            const x = mix(a, b, t),
              z = noseZ(x) - depth;
            const k = a ? 0.02 * Math.abs(2 * t - 1) ** 3 : 0.017 * t ** 4;
            return [
              [s * (x - 0.03 * v0), 0.213 + k + v0 * 0.236, z],
              [s * (x - 0.03 * v1), 0.213 - k + v1 * 0.236, z],
            ];
          }),
          name,
        );
      intake(dark, 0, 1, 0.025, 'Front brake duct');
      for (let i = 1; i <= 4; i++) intake(carbon, i / 5, i / 5 + 0.047, 0.034, 'Intake vane');
      if (a) intake(white, 0.79, 0.85, 0.041, 'Running light');
    }
    for (let i = 0; i < 5; i++) {
      const z = -1.424 + i * 0.067;
      const y = shape(z)[1];
      box(carbon, [s * 0.772, y + 0.006, z], [0.128, 0.016, 0.036], 'Fender vent').rotation.x = -0.13;
    }
    const hoodLine = rows(
      -2.132,
      -1.071,
      (z) => [s * (0.498 + (z + 2.13) * 0.086), shape(z)[2] + 0.008, z],
      high ? 14 : 5,
    );
    line(dark, hoodLine, 0.004, 'Bonnet seam');
    grid(
      carbon,
      rows(
        -1.704,
        -1.246,
        (z) => {
          const y = shape(z)[2] + 0.013;
          return [
            [s * 0.104, y, z],
            [s * (0.415 + (z + 1.704) * 0.115), y, z],
          ];
        },
        high ? 12 : 4,
      ),
      'Radiator outlet',
    );
    for (let j = 0; j < 3; j++) {
      const z = -1.609 + 0.13 * j;
      box(dark, [s * 0.275, shape(z)[2] + 0.03, z], [0.329, 0.021, 0.043], 'Radiator vane').rotation.x = -0.21;
    }
  }
  grid(
    carbon,
    samples(high ? 36 : 12, (t) => {
      const x = (t - 0.5) * 1.73;
      return [
        [x, 0.117, noseZ(x) - 0.04],
        [x, 0.164, noseZ(x) - 0.041],
        [x, 0.183, noseZ(x) + 0.232],
      ];
    }),
    'Front splitter',
  );
  merge(shell);
  const wheels = gtWheels(spec, high);
  root.add(...wheels);
  return { root, shell, wheels };
}
