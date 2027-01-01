import { BufferGeometry, Color, Float32BufferAttribute, Mesh, Uint8BufferAttribute } from 'three/webgpu';

// One opaque mesh per terrain tile keeps the modelled details on the mapped footprints.
export function addAlpineBuildings(group, houses, material, summer) {
  if (!houses.length) return;
  const positions = [];
  const colors = [];
  const indices = [];
  const palette = new Map();
  let originX, originY, originZ, sine, cosine;
  function face(vertices, hex) {
    if (!palette.has(hex)) {
      const { r, g, b } = new Color(hex);
      palette.set(hex, [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)]);
    }
    const offset = positions.length / 3;
    for (const [x, y, z] of vertices) {
      positions.push(originX + x * cosine + z * sine, originY + y, originZ - x * sine + z * cosine);
      colors.push(...palette.get(hex));
    }
    indices.push(offset, offset + 1, offset + 2);
    if (vertices.length === 4) indices.push(offset, offset + 2, offset + 3);
  }
  function top(x, z, halfWidth, halfDepth, y, color) {
    face([[x - halfWidth, y, z + halfDepth], [x + halfWidth, y, z + halfDepth],
      [x + halfWidth, y, z - halfDepth], [x - halfWidth, y, z - halfDepth]], color);
  }

  for (const [x, y, z, width, depth, yaw] of houses) {
    originX = x;
    originY = y;
    originZ = z;
    sine = Math.sin(yaw);
    cosine = Math.cos(yaw);
    const type = Math.abs(Math.round(x * 83 + z * 43)) % 6;
    const halfWidth = width / 2;
    const halfDepth = depth / 2;
    const small = Math.min(width, depth) < 5.4;
    const lodge = Math.min(width, depth) > 12 || Math.max(width, depth) > 25;
    const eave = small ? 2.8 : Math.min(9, (lodge ? 5.6 : 4.5) + depth * 0.17);
    const plinth = small ? 0.62 : eave * (lodge ? 0.28 : 0.36);
    const rise = Math.min(5.6, halfDepth * (type % 2 ? 0.64 : 0.49));
    const roofHeight = eave + rise;
    const siding = [0x654633, 0x795139, 0x916a4c, 0x6c5141, 0x805c43, 0x563d32][type];
    const seams = [0x543729, 0x62402e, 0x78543b, 0x573e31, 0x684632, 0x473127][type];
    const stone = [0x9a998e, 0xa39f90, 0xb9b4a1, 0x939188, 0xb6a991, 0x8c8d83][type];
    const trim = type % 2 ? 0xe0d5bb : 0xbfa486;
    const shutters = [0x7c3730, 0x46533c, 0x534333, 0x694231, 0x66704d, 0x603b31][type];
    const roof = [0x554a40, 0x67594c, 0x8b6351, 0x5b5552, 0x66625a, 0x584840][type];

    for (let side = 0; side < 4; side++) {
      const gable = side % 2 !== 0;
      const facadeWidth = gable ? depth : width;
      const half = facadeWidth / 2;
      const edge = gable ? halfWidth : halfDepth;
      function point(u, v, outward = 0) {
        const distance = edge + outward;
        switch (side) {
          case 0: return [u, v, distance];
          case 1: return [distance, v, -u];
          case 2: return [-u, v, -distance];
          default: return [-distance, v, u];
        }
      }
      function panel(left, bottom, right, upper, outward, color) {
        face([point(left, bottom, outward), point(right, bottom, outward),
          point(right, upper, outward), point(left, upper, outward)], color);
      }
      panel(-half, -3, half, plinth, 0, stone);
      panel(-half, plinth, half, eave, 0, siding);
      panel(-half, plinth - 0.085, half, plinth + 0.075, 0.042, seams);
      panel(-half, eave - 0.16, half, eave, 0.055, seams);
      for (let board = plinth + 0.25; board < eave - 0.2; board += 0.285) {
        panel(-half, board, half, board + 0.025, 0.012, seams);
      }
      if (gable) {
        face([point(-half, eave), point(half, eave), point(0, roofHeight)], siding);
        for (let board = eave + 0.25; board < roofHeight - 0.12; board += 0.285) {
          const span = half * (roofHeight - board - 0.025) / rise;
          panel(-span, board, span, board + 0.025, 0.012, seams);
        }
      }
      if (side === 0) {
        const door = -(facadeWidth < 8 ? half * 0.3 : half * 0.67);
        panel(door - 0.58, 0, door + 0.58, 2.16, 0.065, trim);
        panel(door - 0.49, 0.06, door + 0.49, 2.07, 0.077, seams);
        panel(door + 0.28, 0.95, door + 0.36, 1.01, 0.091, 0xc9b47d);
      }
      if (small && side % 2 === 0) continue;
      const columns = Math.max(1, Math.min(lodge ? 8 : 5, Math.floor(facadeWidth / 3.2)));
      const rows = eave - plinth > 4.4 ? 2 : 1;
      function window(u, bottom, paneWidth, paneHeight, hasShutters) {
        const left = u - paneWidth / 2;
        const right = u + paneWidth / 2;
        const upper = bottom + paneHeight;
        if (hasShutters) {
          panel(left - 0.44, bottom, left - 0.08, upper, 0.045, shutters);
          panel(right + 0.08, bottom, right + 0.44, upper, 0.045, shutters);
        }
        panel(left - 0.08, bottom - 0.08, right + 0.08, upper + 0.08, 0.064, trim);
        panel(left, bottom, right, upper, 0.075, 0x1b272b);
        panel(left + 0.04, bottom + paneHeight * 0.5, right - 0.04, upper - 0.055, 0.082, 0x405258);
        panel(u - 0.025, bottom, u + 0.025, upper, 0.093, trim);
        panel(left - 0.13, bottom - 0.13, right + 0.13, bottom - 0.065, 0.12, 0x967d60);
      }
      for (let row = 0; row < rows; row++) {
        const paneHeight = small ? 0.67 : 1.02;
        const bottom = plinth + (eave - plinth) * (row + 0.5) / rows - 0.3;
        for (let column = 0; column < columns; column++) {
          window(facadeWidth * ((column + 0.5) / columns - 0.5), bottom, small ? 0.58 : 0.96, paneHeight, !small);
        }
      }
      // Ground floor glazing breaks up exposed concrete on sloping sites.
      if (plinth > 1.45 && !small) {
        for (let j=0;j<columns;j++){
          const u = facadeWidth * ((j+.5)/columns-.5);
          if (side === 0 && Math.abs(u + half*.67) < 1.28) continue;
          window(u,.32,1.28,Math.min(plinth-.61,1.38),false);
        }
      }
      if (gable && rise > 1.55) window(0, eave + 0.24, 0.65, 0.76, false);
      if (!gable || side !== 1 || small || facadeWidth < 7 || type < 2) continue;
      const balcony = Math.min(half - 0.25, 5);
      const deck = plinth + 0.04;
      face([point(-balcony, deck, 1.03), point(balcony, deck, 1.03),
        point(balcony, deck), point(-balcony, deck)], siding);
      panel(-balcony, deck - 0.16, balcony, deck + 0.03, 1.03, seams);
      panel(-balcony, deck + 0.8, balcony, deck + 0.91, 1.03, seams);
      for (let rail = -balcony + 0.12; rail < balcony - 0.06; rail += 0.23) {
        panel(rail, deck + 0.03, rail + 0.082, deck + 0.8, 1.03, siding);
      }
      for (const direction of [-1, 1]) {
        const end = balcony * direction;
        const corners = [point(end, deck, 1.03), point(end, deck), point(end, deck + 0.88), point(end, deck + 0.88, 1.03)];
        face(direction < 0 ? corners.reverse() : corners, siding);
      }
    }

    // Deep eaves, exposed fascia and a thinner layer of snow over the cladding.
    const overhang = small ? 0.42 : 0.73;
    const roofWidth = halfWidth + overhang;
    const roofDepth = halfDepth + overhang;
    const fascia = 0x4c3830;
    for (const side of [-1, 1]) {
      const roofSurface = (x0, x1, bottom, peak, edge, color) => {
        const corners = [[x0, bottom, side * edge], [x1, bottom, side * edge], [x1, peak, 0], [x0, peak, 0]];
        face(side < 0 ? corners.reverse() : corners, color);
      };
      roofSurface(-roofWidth, roofWidth, eave - 0.22, roofHeight + 0.14, roofDepth, roof);
      if (!summer) {
        const snow = side === -1 ? 0xe1eaf0 : 0xf2f5f4;
        const snowEdge = roofDepth - 0.17 - type * 0.019;
        roofSurface(-roofWidth + 0.13, roofWidth - 0.16, eave + 0.09, roofHeight + 0.27, snowEdge, snow);
        const corners = [[-roofWidth + 0.13, eave - 0.1, side * snowEdge], [roofWidth - 0.16, eave - 0.1, side * snowEdge],
          [roofWidth - 0.16, eave + 0.09, side * snowEdge], [-roofWidth + 0.13, eave + 0.09, side * snowEdge]];
        face(side < 0 ? corners.reverse() : corners, snow);
      }
      const soffit = [[-roofWidth, eave - 0.23, side * roofDepth], [roofWidth, eave - 0.23, side * roofDepth],
        [roofWidth, eave, side * halfDepth], [-roofWidth, eave, side * halfDepth]];
      face(side > 0 ? soffit.reverse() : soffit, fascia);
      const gutter = [[-roofWidth, eave - 0.4, side * roofDepth], [roofWidth, eave - 0.4, side * roofDepth],
        [roofWidth, eave - 0.22, side * roofDepth], [-roofWidth, eave - 0.22, side * roofDepth]];
      face(side < 0 ? gutter.reverse() : gutter, fascia);
      for (const end of [-1, 1]) {
        const corners = [[end * roofWidth, eave - 0.41, side * roofDepth], [end * roofWidth, roofHeight - 0.07, 0],
          [end * roofWidth, roofHeight + 0.14, 0], [end * roofWidth, eave - 0.22, side * roofDepth]];
        face(end * side < 0 ? corners.reverse() : corners, fascia);
      }
    }
    if (!small) {
      const chimneyX = halfWidth * (type > 2 ? -0.62 : 0.6);
      const chimneyBase = roofHeight - rise * 0.35;
      const chimneyTop = roofHeight + 0.74;
      const left = chimneyX - 0.36;
      const right = chimneyX + 0.36;
      face([[left, chimneyBase, 0.34], [right, chimneyBase, 0.34], [right, chimneyTop, 0.34], [left, chimneyTop, 0.34]], stone);
      face([[right, chimneyBase, 0.34], [right, chimneyBase, -0.34], [right, chimneyTop, -0.34], [right, chimneyTop, 0.34]], stone);
      face([[right, chimneyBase, -0.34], [left, chimneyBase, -0.34], [left, chimneyTop, -0.34], [right, chimneyTop, -0.34]], stone);
      face([[left, chimneyBase, -0.34], [left, chimneyBase, 0.34], [left, chimneyTop, 0.34], [left, chimneyTop, -0.34]], stone);
      top(chimneyX, 0, 0.44, 0.42, chimneyTop, fascia);
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Uint8BufferAttribute(colors, 3, true));
  geometry.setAttribute('uv', new Float32BufferAttribute(new Float32Array(positions.length / 3 * 2), 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  const mesh = new Mesh(geometry, material);
  mesh.name = 'Mapped alpine buildings';
  mesh.receiveShadow = true;
  group.add(mesh);
}

// Each beam follows a road segment. The folded profile stays visible in headlights and at road level.
export function guardrailGeometry() {
  const profile = [[-0.5, -0.49], [0.32, -0.5], [0.5, -0.33], [-0.08, -0.14],
    [-0.08, 0.14], [0.5, 0.33], [0.32, 0.5], [-0.5, 0.49]];
  const positions = [];
  for (let index = 0; index < profile.length; index++) {
    const [xA, yA] = profile[index];
    const [xB, yB] = profile[(index + 1) % profile.length];
    positions.push(xA, yA, -0.5, xB, yB, -0.5, xA, yA, 0.5,
      xB, yB, -0.5, xB, yB, 0.5, xA, yA, 0.5);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}
