import {
  Color,
  CylinderGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  Path,
  Shape,
  ShapeGeometry,
  Vector2,
} from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const TURN = 2 * Math.PI;
const AXLE_ROTATION = -Math.PI / 2;

function axialProfile(points, segments) {
  return new LatheGeometry(
    points.map(([x, r]) => new Vector2(r, x)),
    segments,
  ).rotateZ(AXLE_ROTATION);
}

function tint(geometry, color) {
  const colors = new Float32Array(geometry.getAttribute('position').count * 3);
  const swatch = new Color(color);
  for (let i = 0; i < colors.length; i += 3) swatch.toArray(colors, i);
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return geometry;
}

function combine(parts) {
  const positions = parts.map((part) => (part.index ? part.toNonIndexed() : part));
  const geometry = mergeGeometries(positions);
  for (const part of new Set([...parts, ...positions])) part.dispose();
  return geometry;
}

function polygon(points, Target) {
  const path = new Target();
  path.moveTo(...points[0]);
  for (const point of points.slice(1)) path.lineTo(...point);
  path.closePath();
  return path;
}

function circlePoints(count, radius, x = 0, y = 0) {
  return Array.from({ length: count }, (_, i) => {
    const angle = (i * TURN) / count;
    return [x + radius * Math.cos(angle), y + radius * Math.sin(angle)];
  });
}

function makeTyre(radius, rim, width, high) {
  const shoulder = high
    ? [
        [0.494, 0.28],
        [0.498, 0.34],
        [0.495, 0.38],
        [0.498, 0.42],
        [0.497, 0.56],
        [0.486, 0.7],
        [0.456, 0.83],
        [0.415, 0.93],
        [0.35, 0.983],
        [0.29, 0.997],
      ]
    : [
        [0.5, 0.38],
        [0.474, 0.73],
        [0.416, 0.94],
        [0.33, 1],
      ];
  const channels = high
    ? [
        [-0.244, 1],
        [-0.234, 0.973],
        [-0.216, 0.973],
        [-0.206, 1],
        [-0.078, 1],
        [-0.068, 0.976],
        [-0.049, 0.976],
        [-0.039, 1],
        [0.088, 1],
        [0.098, 0.976],
        [0.117, 0.976],
        [0.127, 1],
        [0.225, 1],
        [0.235, 0.971],
        [0.255, 0.971],
        [0.265, 1],
      ]
    : [];
  const profile = [
    [-0.46, -0.015],
    ...shoulder.map(([x, r]) => [-x, r]),
    ...channels,
    ...shoulder.slice().reverse(),
    [0.46, -0.015],
  ];
  const tyre = axialProfile(
    profile.map(([x, r]) => [x * width, rim + (radius - rim) * r]),
    high ? 64 : 24,
  );
  const profileColors = profile
    .map(([x, r]) => {
      const sidewallRing = Math.abs(x) > 0.49 && r === 0.38;
      const channel = Math.abs(x) < 0.27 && r < 0.98;
      const shade = sidewallRing ? 0x17191b : channel ? 0x151617 : 0x26292c;
      return new Color(shade).toArray();
    })
    .flat();
  const colors = new Float32Array(tyre.getAttribute('position').count * 3);
  for (let i = 0; i < colors.length; i += profileColors.length) colors.set(profileColors, i);
  tyre.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return tyre;
}

function makeRim(rim, face, width, high) {
  const segments = high ? 64 : 22;
  const barrel = axialProfile(
    [
      [face, rim * 0.958],
      [face + 0.005, rim * 0.974],
      [face + 0.004, rim],
      [face - 0.006, rim * 1.007],
      [face - width * 0.8, rim * 0.967],
      [face - width * 0.8, rim * 0.936],
      [face, rim * 0.958],
    ].reverse(),
    segments,
  );
  const parts = [tint(barrel, 0x53575d)];
  const spokeShape = polygon(
    [
      [-0.102, 0.2],
      [0.102, 0.2],
      [0.086, 0.48],
      [0.25, 0.94],
      [0.163, 0.973],
      [0.004, 0.598],
      [-0.15, 0.974],
      [-0.232, 0.944],
      [-0.082, 0.48],
    ].map(([x, y]) => [x * rim, y * rim]),
    Shape,
  );
  for (let i = 0; i < 5; i++) {
    const spoke = new ExtrudeGeometry(spokeShape, {
      depth: 0.016,
      bevelEnabled: high,
      bevelSegments: 1,
      bevelSize: 0.003,
      bevelThickness: 0.003,
    });
    const positions = spoke.getAttribute('position');
    for (let vertex = 0; vertex < positions.count; vertex++) {
      const rise = positions.getY(vertex) / rim;
      positions.setZ(vertex, positions.getZ(vertex) + face - 0.052 + rise * 0.038);
    }
    spoke.computeVertexNormals();
    spoke.rotateY(-AXLE_ROTATION).rotateX((i * TURN) / 5);
    parts.push(tint(spoke, 0x464a51));
  }
  const hub = new CylinderGeometry(rim * 0.232, rim * 0.254, 0.02, high ? 24 : 12)
    .rotateZ(AXLE_ROTATION)
    .translate(face - 0.02, 0, 0);
  const lock = new CylinderGeometry(rim * 0.108, rim * 0.14, 0.014, 6)
    .rotateZ(AXLE_ROTATION)
    .translate(face - 0.006, 0, 0);
  parts.push(tint(hub, 0x4b5056), tint(lock, 0x808489));
  if (high) {
    const cap = new CylinderGeometry(rim * 0.073, rim * 0.079, 0.003, 16)
      .rotateZ(AXLE_ROTATION)
      .translate(face + 0.002, 0, 0);
    parts.push(tint(cap, 0x30343a));
  }
  return combine(parts);
}

function makeRotor(radius, face, high) {
  const segments = high ? 64 : 24;
  const surface = polygon(circlePoints(segments, radius), Shape);
  surface.holes.push(polygon(circlePoints(high ? 32 : 12, radius * 0.52), Path));
  const drillCount = high ? 17 : 8;
  for (let i = 0; i < drillCount; i++) {
    const angle = (i * TURN) / drillCount;
    for (const [r, offset] of [
      [0.65, 0],
      [0.79, 0.07],
      [0.91, 0.16],
    ]) {
      const x = Math.cos(angle + offset) * radius * r;
      const y = Math.sin(angle + offset) * radius * r;
      surface.holes.push(polygon(circlePoints(high ? 7 : 4, radius * 0.02, x, y), Path));
    }
  }
  const drilledFace = new ShapeGeometry(surface).rotateY(-AXLE_ROTATION).translate(face, 0, 0);
  const backing = axialProfile(
    [
      [face, radius],
      [face - 0.016, radius],
      [face - 0.016, radius * 0.51],
    ].reverse(),
    segments,
  );
  const hat = new CylinderGeometry(radius * 0.43, radius * 0.54, 0.049, high ? 24 : 12)
    .rotateZ(AXLE_ROTATION)
    .translate(face - 0.009, 0, 0);
  return combine([tint(drilledFace, 0x96928d), tint(backing, 0x424140), tint(hat, 0x4d5054)]);
}

function makeCaliper(radius, face, high) {
  const body = polygon(
    [
      [-0.35, 0.91],
      [-0.33, 0.73],
      [-0.21, 0.68],
      [0.24, 0.68],
      [0.35, 0.75],
      [0.36, 0.88],
      [0.22, 1.02],
      [-0.2, 1.04],
    ].map(([x, y]) => [x * radius, y * radius]),
    Shape,
  );
  return new ExtrudeGeometry(body, {
    depth: 0.022,
    bevelEnabled: high,
    bevelSegments: 1,
    bevelThickness: 0.004,
    bevelSize: 0.004,
  })
    .rotateY(-AXLE_ROTATION)
    .translate(face - 0.012, 0, 0);
}

export function gtWheels(spec, high) {
  const rubber = new MeshStandardMaterial({ vertexColors: true, roughness: 0.91 });
  const alloy = new MeshStandardMaterial({ vertexColors: true, metalness: 0.66, roughness: 0.33 });
  const rotor = new MeshStandardMaterial({ vertexColors: true, metalness: 0.42, roughness: 0.49 });
  const ceramicCaliper = new MeshStandardMaterial({ color: 0xf2be16, metalness: 0.2, roughness: 0.34 });

  return ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'].map((name, index) => {
    const front = index < 2;
    const side = index % 2 === 0 ? -1 : 1;
    const wheel = new Group();
    wheel.name = name;
    wheel.position.set((side * spec.track) / 2, spec.wheelRadius, ((front ? -1 : 1) * spec.wheelbase) / 2);
    wheel.rotation.order = 'YXZ';

    const width = front ? 0.275 : 0.335;
    const rim = ((front ? 20 : 21) * 0.0254) / 2 + 0.006;
    const rimFace = width * 0.5 - 0.013;
    const rotorRadius = front ? 0.204 : 0.189;
    const rotorFace = rimFace - 0.057;
    const parts = [
      ['Rounded tyre', makeTyre(spec.wheelRadius, rim, width, high), rubber],
      ['Wheel spoke / Rim barrel / Center lock', makeRim(rim, rimFace, width, high), alloy],
      ['Drilled brake rotor', makeRotor(rotorRadius, rotorFace, high), rotor],
      ['Brake caliper', makeCaliper(rotorRadius, rotorFace, high), ceramicCaliper],
    ];
    for (const [partName, geometry, material] of parts) {
      // Bake handedness into the geometry so the pivots stay aligned with the car.
      if (side < 0) geometry.rotateY(Math.PI);
      if (partName === 'Brake caliper') geometry.rotateX(front ? 0.89 : -0.89);
      const mesh = new Mesh(geometry, material);
      mesh.name = partName;
      mesh.castShadow = partName === 'Rounded tyre';
      mesh.receiveShadow = true;
      wheel.add(mesh);
    }
    return wheel;
  });
}
