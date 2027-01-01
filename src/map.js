import { assetUrl } from './assets.js';
import { clamp } from './tyre.js';

const ROUTE = '#2f8dff';

const KEEP = 70;

// Aerial picture in two levels: a coarse one for the overview and a fine one near the roads.
// Tiles load only when they become visible, so much larger areas stay possible.
class Aerial {
  constructor(name, changed) {
    this.name = name;
    this.changed = changed;
    this.tiles = new Map();
    this.ready = fetch(assetUrl(`/map/${name}.json`))
      .then((reply) => (reply.ok ? reply.json() : null))
      .then((plan) => {
        if (!plan) return;
        this.plan = plan;
        this.known = plan.levels.map(({ tiles }) => new Set(tiles));
        changed();
      })
      .catch(() => {});
  }

  tile(level, id) {
    const key = `${level}-${id}`;
    let tile = this.tiles.get(key);
    if (tile) {
      // Keep the most recently used ones.
      this.tiles.delete(key);
      this.tiles.set(key, tile);
      return tile;
    }
    tile = new Image();
    tile.decoding = 'async';
    tile.onload = this.changed;
    tile.src = assetUrl(`/map/${this.name}/${key}.webp`);
    this.tiles.set(key, tile);
    if (this.tiles.size > KEEP) this.tiles.delete(this.tiles.keys().next().value);
    return tile;
  }

  // Draws the area around x, z. The context maps metres to pixels already.
  draw(ctx, x, z, halfWidth, halfHeight, scale) {
    const { plan } = this;
    if (!plan) return false;
    plan.levels.forEach((level, index) => {
      // The fine level only matters once its pixels are visible.
      if (index && scale > level.scale * 3.2) return;
      const step = level.scale * plan.size;
      const first = (value, start) => Math.floor((value - start) / step);
      for (let row = first(z - halfHeight, plan.top); row <= first(z + halfHeight, plan.top); row++)
        for (let column = first(x - halfWidth, plan.left); column <= first(x + halfWidth, plan.left); column++) {
          const id = `${column}-${row}`;
          if (!this.known[index].has(id)) continue;
          const tile = this.tile(index, id);
          // A hair larger, so no seams show between the tiles.
          if (tile.complete && tile.naturalWidth)
            ctx.drawImage(tile, plan.left + column * step, plan.top + row * step, step + scale * 0.6, step + scale * 0.6);
        }
    });
    return true;
  }
}

// Metres in the game to longitude and latitude.
export function geographic(stage, x, z) {
  const { data } = stage;
  const [east, north] = data.origin;
  if (stage.city || data.bounds) return { lon: east + x / (111320 * Math.cos((north * Math.PI) / 180)), lat: north - z / 111170 };
  // Approximate formulas of swisstopo for LV95, good to about a metre.
  const y = (east + x - 2600000) / 1e6;
  const n = (north - z - 1200000) / 1e6;
  const lon = 2.6779094 + 4.728982 * y + 0.791484 * y * n + 0.1306 * y * n * n - 0.0436 * y ** 3;
  const lat = 16.9023892 + 3.238272 * n - 0.270978 * y * y - 0.002528 * n * n - 0.0447 * y * y * n - 0.014 * n ** 3;
  return { lon: (lon * 100) / 36, lat: (lat * 100) / 36 };
}

function boxOf(points) {
  const box = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
  for (const [x, z] of points) {
    box.left = Math.min(box.left, x);
    box.right = Math.max(box.right, x);
    box.top = Math.min(box.top, z);
    box.bottom = Math.max(box.bottom, z);
  }
  return box;
}

function centre(points) {
  let length = 0;
  for (let i = 1; i < points.length; i++) length += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
  let rest = length / 2;
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1];
    const [bx, bz] = points[i];
    const part = Math.hypot(bx - ax, bz - az);
    if (rest <= part) {
      const t = part ? rest / part : 0;
      return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, angle: Math.atan2(bz - az, bx - ax), length };
    }
    rest -= part;
  }
  return { x: points[0][0], z: points[0][1], angle: 0, length };
}

// Everything that lies on the aerial picture. Works for the city and for the mountain road.
export class WorldMap {
  constructor(stage, route) {
    this.stage = stage;
    this.listeners = new Set();
    const { data } = stage;
    this.city = !!stage.city;
    this.satellite = true;
    this.aerial = new Aerial(this.city ? (data.area ? 'zuerich' : 'schlieren') : 'frutt', () => this.listeners.forEach((listener) => listener()));
    if (this.city) {
      this.roads = data.roads.map(({ points, width, stripe, name }) => ({ points, width, stripe, name, box: boxOf(points) }));
      this.quarters = (data.places ?? []).filter(({ kind }) => kind === 'area');
      this.buildings = data.buildings.map(([, , points]) => ({ points, box: boxOf(points) }));
      this.rails = data.rails.map((points) => ({ points, box: boxOf(points) }));
      this.area = stage.area;
    } else {
      const points = route.map(({ x, z }) => [x, z]);
      this.roads = [{ points, width: 6, stripe: true, name: '', box: boxOf(points) }];
      this.buildings = [];
      this.rails = [];
      const xs = points.map(([x]) => x);
      const zs = points.map(([, z]) => z);
      this.area = { left: Math.min(...xs) - 600, right: Math.max(...xs) + 600, top: Math.min(...zs) - 500, bottom: Math.max(...zs) + 500 };
      this.places = stage.checkpoints.map(({ name, distance }) => {
        const p = route[clamp(Math.round(distance / stage.step), 0, route.length - 1)];
        return { name, x: p.x, z: p.z };
      });
    }
    // One label per street, on its longest part.
    const labels = new Map();
    for (const road of this.roads) {
      if (!road.name) continue;
      const spot = centre(road.points);
      if (!(labels.get(road.name)?.length > spot.length)) labels.set(road.name, { ...spot, name: road.name });
    }
    this.labels = [...labels.values()].sort((a, b) => b.length - a.length);
  }

  // The closest part of town.
  quarter({ x, z }) {
    let best = { gap: Infinity, name: '' };
    for (const area of this.quarters) {
      const gap = Math.hypot(area.x - x, area.z - z);
      if (gap < best.gap) best = { gap, name: area.name };
    }
    return best.name;
  }

  trace(ctx, points) {
    ctx.beginPath();
    for (const [x, z] of points) ctx.lineTo(x, z);
  }

  // scale is metres per canvas pixel.
  draw(ctx, { x, z, scale, names = false, dot = 1 }) {
    const { width, height } = ctx.canvas;
    const halfWidth = (width / 2) * scale;
    const halfHeight = (height / 2) * scale;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#16283a';
    ctx.fillRect(0, 0, width, height);
    ctx.setTransform(1 / scale, 0, 0, 1 / scale, width / 2 - x / scale, height / 2 - z / scale);
    ctx.lineJoin = ctx.lineCap = 'round';
    const shown = ({ box }) => box.right > x - halfWidth - 20 && box.left < x + halfWidth + 20 && box.bottom > z - halfHeight - 20 && box.top < z + halfHeight + 20;
    const photo = this.satellite && this.aerial.draw(ctx, x, z, halfWidth, halfHeight, scale);
    if (!photo) {
      ctx.fillStyle = '#304253';
      for (const building of scale < 5 ? this.buildings : []) {
        if (!shown(building)) continue;
        const { points } = building;
        this.trace(ctx, points);
        ctx.fill();
      }
      ctx.strokeStyle = '#57687a';
      ctx.lineWidth = 2;
      for (const rail of this.rails) {
        if (!shown(rail)) continue;
        const { points } = rail;
        this.trace(ctx, points);
        ctx.stroke();
      }
    }
    for (const entry of this.roads) {
      // Seen from far away the main streets are enough.
      if (!shown(entry) || (this.city && scale > 6 * dot && !entry.stripe)) continue;
      const { points, width: road, stripe } = entry;
      this.trace(ctx, points);
      if (photo) {
        // A thin light line keeps the real street visible.
        ctx.strokeStyle = this.city ? (stripe ? '#ffe9a8b0' : '#ffffff80') : '#ffcf74e0';
        ctx.lineWidth = Math.max(scale * 1.6 * dot, this.city ? 1 : 2.5);
      } else {
        ctx.strokeStyle = stripe ? '#ffcf74' : '#c7d9df';
        ctx.lineWidth = Math.max(road, scale * 1.5);
      }
      ctx.stroke();
    }
    const { navigator } = this;
    const path = navigator?.path;
    if (path) {
      this.trace(ctx, path);
      ctx.strokeStyle = '#ffffffe0';
      ctx.lineWidth = scale * 9 * dot;
      ctx.stroke();
      ctx.strokeStyle = ROUTE;
      ctx.lineWidth = scale * 6 * dot;
      ctx.stroke();
    }
    if (this.city) {
      const { left, right, top, bottom } = this.area;
      ctx.strokeStyle = '#ec4950';
      ctx.lineWidth = Math.max(4, scale * 3);
      ctx.strokeRect(left, top, right - left, bottom - top);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const view = (spot) => [(spot.x - x) / scale + width / 2, (spot.z - z) / scale + height / 2];
    if (!names) return this.pin(ctx, navigator?.goal, view, dot);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = '#0b1625';
    ctx.fillStyle = '#fff';
    const taken = [];
    for (const label of this.city && scale > 2.5 * dot ? [] : this.labels) {
      const size = 13 * dot;
      const [px, py] = view(label);
      if (px < 0 || py < 0 || px > width || py > height || label.length / scale < size * 2) continue;
      ctx.font = `600 ${size}px Barlow, sans-serif`;
      const wide = ctx.measureText(label.name).width;
      if (label.length / scale < wide * 0.7 || px < 0 || py < 0 || px > width || py > height) continue;
      if (taken.some(([tx, ty, tw]) => Math.abs(tx - px) < (tw + wide) * 0.45 && Math.abs(ty - py) < size * 1.5)) continue;
      taken.push([px, py, wide]);
      const angle = Math.abs(label.angle) > Math.PI / 2 ? label.angle - Math.PI : label.angle;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(angle);
      ctx.lineWidth = 4 * dot;
      ctx.strokeText(label.name, 0, 0);
      ctx.fillText(label.name, 0, 0);
      ctx.restore();
    }
    // From far away the parts of town say more than street names.
    if (this.city && scale > 2.5 * dot) {
      ctx.font = `700 ${15 * dot}px Barlow, sans-serif`;
      ctx.lineWidth = 5 * dot;
      for (const quarter of this.quarters) {
        const [px, py] = view(quarter);
        const wide = ctx.measureText(quarter.name).width;
        if (px < 0 || py < 0 || px > width || py > height) continue;
        if (taken.some(([tx, ty, tw]) => Math.abs(tx - px) < (tw + wide) * 0.5 && Math.abs(ty - py) < 20 * dot)) continue;
        taken.push([px, py, wide]);
        ctx.strokeText(quarter.name, px, py);
        ctx.fillText(quarter.name, px, py);
      }
    }
    for (const place of this.places ?? []) {
      const [px, py] = view(place);
      ctx.beginPath();
      ctx.arc(px, py, 6 * dot, 0, 7);
      ctx.fillStyle = '#fff';
      ctx.fill();
      ctx.font = `700 ${16 * dot}px Barlow, sans-serif`;
      ctx.textAlign = 'left';
      ctx.lineWidth = 5 * dot;
      ctx.strokeText(place.name, px + 12 * dot, py);
      ctx.fillText(place.name, px + 12 * dot, py);
      ctx.textAlign = 'center';
    }
    this.pin(ctx, this.chosen ?? navigator?.goal, view, dot);
  }

  pin(ctx, goal, view, dot) {
    if (!goal) return;
    const [px, py] = view(goal);
    ctx.beginPath();
    ctx.arc(px, py - 20 * dot, 10 * dot, Math.PI * 0.85, Math.PI * 2.15);
    ctx.lineTo(px, py);
    ctx.closePath();
    ctx.fillStyle = ROUTE;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3 * dot;
    ctx.stroke();
    ctx.fill();
  }
}

function arrow(ctx, px, py, rotation, size) {
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(-Math.atan2(2 * (rotation.x * rotation.z + rotation.w * rotation.y), 1 - 2 * (rotation.x ** 2 + rotation.y ** 2)));
  ctx.scale(size, size);
  ctx.beginPath();
  for (const [x, y] of [[0, -20], [13, 14], [0, 9], [-13, 14]]) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fillStyle = '#fa2345';
  ctx.fill();
  ctx.strokeStyle = 'white';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}

// Small north-up map next to the car. Shows more of the area at speed.
export function miniMap(map, canvas, street) {
  const ctx = canvas.getContext('2d');
  let next = 0;
  let scale = 0.8;
  return (vehicle) => {
    if (performance.now() < next || !canvas.offsetWidth) return;
    next = performance.now() + 70;
    const { position } = vehicle;
    if (street) {
      const name = map.stage.contact(position).street || map.quarter(position);
      if (street.textContent !== name) street.textContent = name;
    }
    scale += (clamp(0.62 + vehicle.speed * 0.018, 0.62, 1.5) - scale) * 0.05;
    map.draw(ctx, { x: position.x, z: position.z, scale });
    arrow(ctx, canvas.width / 2, canvas.height / 2, vehicle.rotation, 1);
  };
}

const ROUND = [5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000];

// Large map to look around: drag, zoom with wheel, buttons or two fingers.
export class BigMap {
  constructor(map, canvas, { info, link, bar }) {
    Object.assign(this, { map, canvas, info, link, bar });
    this.ctx = canvas.getContext('2d');
    this.fingers = new Map();
    map.listeners.add(() => this.later());
    canvas.addEventListener('pointerdown', (event) => {
      canvas.setPointerCapture(event.pointerId);
      this.fingers.set(event.pointerId, [event.clientX, event.clientY]);
      this.tap = this.fingers.size === 1 ? [event.clientX, event.clientY] : null;
    });
    canvas.addEventListener('pointermove', (event) => {
      const before = this.fingers.get(event.pointerId);
      if (!before) return;
      const now = [event.clientX, event.clientY];
      if (this.tap && Math.hypot(now[0] - this.tap[0], now[1] - this.tap[1]) > 8) this.tap = null;
      const other = [...this.fingers].find(([id]) => id !== event.pointerId)?.[1];
      this.fingers.set(event.pointerId, now);
      const share = other ? 0.5 : 1;
      this.x -= (now[0] - before[0]) * share * this.scale * this.dot;
      this.z -= (now[1] - before[1]) * share * this.scale * this.dot;
      if (other) {
        const distance = (p) => Math.max(20, Math.hypot(p[0] - other[0], p[1] - other[1]));
        this.zoom(distance(before) / distance(now), (now[0] + other[0]) / 2, (now[1] + other[1]) / 2);
      }
      this.later();
    });
    // A short tap chooses a destination.
    canvas.addEventListener('pointerup', () => {
      if (!this.tap || !this.picked) return;
      const box = canvas.getBoundingClientRect();
      const x = this.x + (this.tap[0] - box.left - box.width / 2) * this.dot * this.scale;
      const z = this.z + (this.tap[1] - box.top - box.height / 2) * this.dot * this.scale;
      this.tap = null;
      this.picked({ x, z });
    });
    for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, (event) => this.fingers.delete(event.pointerId));
    canvas.addEventListener('wheel', (event) => {
      event.preventDefault();
      this.zoom(Math.exp(clamp(event.deltaY, -120, 120) * 0.0025), event.clientX, event.clientY);
    }, { passive: false });
  }

  open(vehicle) {
    this.vehicle = vehicle;
    this.fingers.clear();
    this.resize();
    this.scale = 1.1 / this.dot;
    this.centre();
  }

  centre() {
    this.x = this.vehicle.position.x;
    this.z = this.vehicle.position.z;
    this.later();
  }

  show({ x, z }, scale = this.scale) {
    Object.assign(this, { x, z, scale });
    this.later();
  }

  // The whole route at once.
  showRoute() {
    const path = this.map.navigator?.path;
    if (!path) return;
    const xs = path.map(([x]) => x);
    const zs = path.map(([, z]) => z);
    const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    this.show({ x: (left + right) / 2, z: (top + bottom) / 2 }, Math.max(0.6, ((right - left) / this.canvas.width) * 1.25, ((bottom - top) / this.canvas.height) * 1.6));
  }

  resize() {
    const box = this.canvas.getBoundingClientRect();
    this.dot = Math.min(2, globalThis.devicePixelRatio || 1);
    this.canvas.width = Math.max(1, Math.round(box.width * this.dot));
    this.canvas.height = Math.max(1, Math.round(box.height * this.dot));
    this.later();
  }

  overview() {
    const { left, right, top, bottom } = this.map.area;
    this.x = (left + right) / 2;
    this.scale = this.widest;
    // A little lower, so the line of text covers nothing.
    this.z = (top + bottom) / 2 + this.scale * this.canvas.height * 0.05;
    this.later();
  }

  get widest() {
    const { left, right, top, bottom } = this.map.area;
    return Math.max((right - left) / this.canvas.width, (bottom - top) / this.canvas.height) * 1.14;
  }

  // Keeps the place under the pointer where it is.
  zoom(factor, clientX, clientY) {
    const box = this.canvas.getBoundingClientRect();
    const px = clientX === undefined ? 0 : (clientX - box.left - box.width / 2) * this.dot;
    const py = clientY === undefined ? 0 : (clientY - box.top - box.height / 2) * this.dot;
    const scale = clamp(this.scale * factor, 0.15, Math.max(1, this.widest));
    this.x += px * (this.scale - scale);
    this.z += py * (this.scale - scale);
    this.scale = scale;
    this.later();
  }

  later() {
    if (this.waiting || !this.vehicle || !this.canvas.offsetWidth) return;
    this.waiting = true;
    requestAnimationFrame(() => {
      this.waiting = false;
      this.draw();
    });
  }

  draw() {
    const { map, ctx, scale, dot, vehicle } = this;
    const { left, right, top, bottom } = map.area;
    this.x = clamp(this.x, left, right);
    this.z = clamp(this.z, top, bottom);
    map.draw(ctx, { x: this.x, z: this.z, scale, names: true, dot });
    const { position } = vehicle;
    arrow(ctx, (position.x - this.x) / scale + ctx.canvas.width / 2, (position.z - this.z) / scale + ctx.canvas.height / 2, vehicle.rotation, 0.9 * dot);
    const { lat, lon } = geographic(map.stage, position.x, position.z);
    const street = map.city ? map.stage.contact(position).street || map.quarter(position) : '';
    this.info.textContent = `${street ? `${street} · ` : ''}${lat.toFixed(5)}° N, ${lon.toFixed(5)}° E`;
    this.link.href = `https://www.google.com/maps/search/?api=1&query=${lat.toFixed(6)},${lon.toFixed(6)}`;
    const metres = ROUND.findLast((each) => each / scale / dot <= 130) ?? ROUND[0];
    this.bar.style.width = `${metres / scale / dot}px`;
    this.bar.textContent = metres >= 1000 ? `${metres / 1000} km` : `${metres} m`;
  }
}
