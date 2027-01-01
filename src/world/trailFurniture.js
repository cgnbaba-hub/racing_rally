// Decorative furniture only. Keep every piece in the roadside box batch.
export function trailFurniture({ start, end, gates, sample, offset, turn, terrainHeight, summer, add }) {
  function site(at, side, gap, tolerance) {
    const point = sample(at);
    const { x, z } = offset(point, side, point.width / 2 + gap);
    const height = terrainHeight(x, z);
    if (!Number.isFinite(height) || Math.abs(height - point.y) > tolerance) return;
    const base = Math.max(point.y - .12, height);
    return (kind, across, up, forward, width, height, depth, roll = 0) => {
      add(kind, at, x + across * point.rightX + forward * point.tx, base + up,
        z + across * point.rightZ + forward * point.tz, width, height, depth, point.yaw, 0, roll);
    };
  }

  // Narrow event banners mark the exit of a gate. Inset the cross just
  // enough to read from either direction without coplanar faces.
  for (const { distance } of gates) {
    const at = distance + 26;
    if (at >= end) continue;
    for (const side of [-1, 1]) {
      const box = site(at, side, 2.18, 1.35);
      if (!box) continue;
      box('railJoint', 0, 1.19, 0, .056, 3.86, .056);
      box('gatePillar', .38 * side, 2.04, 0, .74, 2.14, .026);
      box('gateStripe', .38 * side, 2.65, 0, .49, .145, .035);
      box('gateStripe', .38 * side, 2.65, 0, .145, .49, .038);
      for (const h of [1.15, 1.31]) box('gateStripe', .38 * side, h, 0, .74, .066, .031);
    }
  }

  // Crossroads and timber yards at irregular intervals. Avoid tight bends
  // and steep banks. Try the opposite verge if the first site is unsuitable.
  let index = 0;
  for (let at = start + 64; at < end - 10; at += 115 + (index++ * 67) % 95) {
    if (Math.abs(turn(at)) > .31 || gates.some(g => Math.abs(g.distance - at) < 50)) continue;
    const side = index % 3 ? 1 : -1;
    const stack = index % 2 && sample(at).y < 1830;
    if (stack) {
      for (const edge of [side, -side]) {
        const box = site(at, edge, 4.4, .42);
        if (!box) continue;
        box('timber', 0, .28, 0, 1.28, 1.15, 3.52);
        for (let row = 0; row < 5; row++) {
          const length = 3.52 + ((row * 7 + index) % 5) * .11;
          box(row % 2 ? 'timber' : 'railWood', 0, .11 + row * .22, 0, 1.36, .207, length);
        }
        for (const post of [-1.46, 1.46]) box('timber', -.74 * edge, .39, post, .118, 1.62, .118);
        box('railJoint', 0, 1.14, 0, 1.67, .09, 4.17);
        if (!summer) box('gateStripe', 0, 1.25, 0, 1.65, .165, 4.15);
        break;
      }
    } else {
      const box = site(at, side, 2.68, .86) || site(at, -side, 2.68, .86);
      if (!box) continue;
      box('railPost', 0, 1.03, 0, .087, 3.26, .087);
      box('gatePillar', 0, 1.18, 0, .096, .21, .096);
      for (const dir of [-1, 1]) {
        const h = 2.39 + dir * .175;
        box('trailYellow', .425 * dir, h, 0, .9, .23, .05);
        box('trailYellow', .875 * dir, h, 0, .162, .162, .048, Math.PI / 4);
        box('postBlack', .36 * dir, h, 0, .46, .029, .053);
        box('gateStripe', .77 * dir, h, 0, .16, .17, .053);
        box('gatePillar', .77 * dir, h, 0, .16, .065, .056);
      }
    }
  }
}
