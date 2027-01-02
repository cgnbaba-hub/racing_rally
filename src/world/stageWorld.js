import { trailFurniture } from './trailFurniture.js';
import { asphaltDetailTextures, groundRandom, groundTexture, roadTexture } from './ground.js';
import { chaletAtlas } from './chaletAtlas.js';
import { addAlpineBuildings, guardrailGeometry } from './alpineScenery.js';
import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DataTexture,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  MirroredRepeatWrapping,
  SphereGeometry,
  SRGBColorSpace,
  TextureLoader,
  Uint8BufferAttribute,
  Vector3,
} from 'three/webgpu';
import { assetUrl } from '../assets.js';
import { SURFACES } from '../surfaces.js';
export function signTexture(e, t, n = `#ffffff`) {
  let r = document.createElement(`canvas`);
  r.width = 1024;
  r.height = 256;
  let i = r.getContext(`2d`);
  i.fillStyle = t;
  i.fillRect(0, 0, r.width, r.height);
  i.strokeStyle = n;
  i.lineWidth = 8;
  i.strokeRect(15, 15, r.width - 30, r.height - 30);
  if (t === '#ba1e2b') {
    const shade = i.createLinearGradient(0, 0, 0, 256);
    shade.addColorStop(0, '#ffffff28');
    shade.addColorStop(.65, '#ffffff00');
    shade.addColorStop(1, '#32051eaa');
    i.fillStyle = shade;
    i.fillRect(0, 0, 1024, 256);
    i.fillStyle = '#fff';
    for (const x of [22, 942]) for (let k = 0; k < 14; k++) {
      i.fillRect(x + (k%2)*30, 23 + k*15, 30, 15);
    }
  }
  i.fillStyle = n;
  i.font = `bold ${e.length > 18 ? 92 : e.length > 12 ? 112 : 140}px Arial, sans-serif`;
  i.textAlign = `center`;
  i.textBaseline = `middle`;
  i.fillText(e, 512, 132, 830);
  if (t === '#164f94') {
    i.fillStyle = '#828a92';
    i.fillRect(0,0,12,12);
  }
  let a = new CanvasTexture(r);
  a.colorSpace = SRGBColorSpace;
  a.anisotropy = 4;
  return a;
}
// An aluminium reverse face uses the grey corner of the same sign map.
export function townSign() {
  const geometry = new BufferGeometry();
  const plane = new PlaneGeometry(2.35,.62);
  const positions = plane.attributes.position.array;
  geometry.setAttribute('position', new Float32BufferAttribute([...positions,...positions],3));
  geometry.setAttribute('uv', new Float32BufferAttribute([
    ...plane.attributes.uv.array, ...Array(4).fill([6/1024,1-6/256]).flat(),
  ],2));
  geometry.setIndex([...plane.index.array, 4,5,6,6,5,7]);
  return geometry;
}

export function chevronTexture(e) {
  let t = document.createElement(`canvas`);
  t.width = 512;
  t.height = 224;
  let n = t.getContext(`2d`);
  n.fillStyle = `#f5f6f1`;
  n.fillRect(0, 0, 512, 224);
  n.strokeStyle = `#b61825`;
  n.lineWidth = 34;
  for (let t = -130; t < 670; t += 165) {
    n.beginPath();
    if (e > 0) {
      n.moveTo(t, -30);
      n.lineTo(t + 110, 112);
      n.lineTo(t, 254);
    } else {
      n.moveTo(t + 110, -30);
      n.lineTo(t, 112);
      n.lineTo(t + 110, 254);
    }
    n.stroke();
  }
  n.strokeStyle = `#38424b`;
  n.lineWidth = 12;
  n.strokeRect(6, 6, 500, 212);
  let r = new CanvasTexture(t);
  r.colorSpace = SRGBColorSpace;
  r.anisotropy = 4;
  return r;
}
export async function loadStageFile(e) {
  // Artifacts do not serve .bin files to visitors of a public link, see scripts/artifact.mjs.
  if (globalThis.PACKED_ASSETS?.includes(e)) {
    const { base64 } = await (await fetch(`./stage/${e}.json`)).json();
    return new Response(Uint8Array.from(atob(base64), (char) => char.charCodeAt(0)));
  }
  let t = await fetch(assetUrl(`/stage/${e}`));
  if (!t.ok) {
    throw Error(`${e} ${t.status}`);
  }
  return t;
}
// All objects below are placed once in world coordinates. The groups are
// attached only to the untransformed scene and never follow a moving parent.
function freezePlacement(object) {
  object.updateMatrix();
  object.matrixWorld.copy(object.matrix);
  object.matrixAutoUpdate = false;
  object.matrixWorldAutoUpdate = false;
  return object;
}

export function makeGeometry(e, t, n) {
  let r = new BufferGeometry();
  r.setAttribute(`position`, new Float32BufferAttribute(e, 3));
  r.setAttribute(`uv`, new Float32BufferAttribute(t, 2));
  r.setIndex(n);
  r.computeVertexNormals();
  return r;
}
export function addInstances(e, t, n, r) {
  if (!r.length) {
    return;
  }
  let i = new InstancedMesh(t, n, r.length);
  let a = new Object3D();
  r.forEach(([e, t, n, r, o, s, c], l) => {
    a.position.set(e, t, n);
    a.scale.set(r, o, s);
    a.rotation.y = c;
    a.updateMatrix();
    i.setMatrixAt(l, a.matrix);
  });
  e.add(i);
  return i;
}
const ROAD_ROUGHNESS = { dry: 0.95, wet: 0.60, gravel: 0.98, snow: 0.94, slush: 0.73, ice: 0.42 };

function solidTexture(red, green, blue) {
  const texture = new DataTexture(new Uint8Array([red, green, blue, 255]), 1, 1);
  texture.needsUpdate = true;
  return texture;
}

function createRoad(scene, points, snowTexture, summer) {
  const roadMaterials = new Map();
  // Keep the same map slots across surfaces, including when starting on a winter section.
  const neutralDetail = { normalMap: solidTexture(128, 128, 255), roughnessMap: solidTexture(255, 255, 255) };
  const roadMaterial = (surface) => {
    if (!roadMaterials.has(surface)) {
      const asphalt = surface === 'dry' || surface === 'wet';
      const detail = asphalt ? asphaltDetailTextures(surface) : neutralDetail;
      if (asphalt) {
        detail.normalMap.repeat.y = 3;
        detail.roughnessMap.repeat.y = 3;
      }
      const material = new MeshStandardMaterial({
        ...detail,
        map: roadTexture(surface, !summer),
        roughness: ROAD_ROUGHNESS[surface],
        color: SURFACES[surface].color,
        vertexColors: true,
      });
      material.normalScale.setScalar(asphalt ? 0.63 : 0);
      roadMaterials.set(surface, material);
    }
    return roadMaterials.get(surface);
  };

  const vergeMap = summer ? groundTexture('grass') : snowTexture.clone();
  vergeMap.wrapS = vergeMap.wrapT = MirroredRepeatWrapping;
  vergeMap.repeat.set(1, 1);
  const vergeMaterial = new MeshStandardMaterial({ map: vergeMap, roughness: 0.98, vertexColors: true });
  const vergeColors = (summer
    ? [0x8c8067, 0xbab298, 0xc8c49e, 0xe0dcb0, 0xabb283, 0x99997b, 0x959579]
    : [0xa8a9ab, 0xbac0c5, 0xd5dde2, 0xfefcff, 0xe7eef2, 0xc3ced8, 0xa6b4c2]
  ).map((color) => new Color(color));
  const chunks = [];

  // Split at material changes as well as spatial chunk boundaries to keep wet, icy
  // and loose surfaces distinct without shader branches or per-frame texture uploads.
  for (let first = 0; first < points.length - 1;) {
    const surface = points[first].surface;
    let last = first + 1;
    while (last < points.length - 1 && last - first < 80 && points[last].surface === surface) last++;
    const road = { positions: [], uvs: [], indices: [], colors: [] };
    const verges = { positions: [], uvs: [], indices: [], colors: [] };

    for (let index = first; index <= last; index++) {
      const point = points[index];
      const { x, y, z, width, side, distance } = point;
      const length = index - first;
      const sunFacing = side.z * Math.sin(distance * 0.055);
      const longitudinalShade = 0.93 + Math.sin(distance * 0.075) * 0.029 + Math.sin(distance * 0.031) * 0.027;
      for (const direction of [-1, 1]) {
        const offset = direction * width / 2;
        road.positions.push(x + offset * side.x, y, z + offset * side.z);
        road.uvs.push((direction + 1) / 2, distance / 15);
        const shade = longitudinalShade + direction * sunFacing * 0.016;
        road.colors.push(shade, shade, shade);

        const variation = Math.sin(distance * 0.42 + direction * 1.9) * 0.045
          + Math.sin(distance * 0.11 + direction) * 0.065;
        const ridge = (summer ? 0.11 : 0.32) + variation;
        const bend = Math.sin(distance * 0.22 + direction * 1.75) * 0.19;
        const crossSection = [
          [-0.035, -0.02], [0.28, 0.015], [0.57 + bend * 0.5, ridge * 0.48],
          [1.08 + bend, ridge], [2.1 + bend, ridge * 0.73],
          [3.7, -0.19], [Math.max(4.8, 7.4 - width / 2), -1.42],
        ];
        crossSection.forEach(([width, height], i) => {
          const lateral = offset + direction * width;
          verges.positions.push(x + lateral * side.x, y + height, z + lateral * side.z);
          verges.uvs.push(width / 4.6, distance / 8);
          const color = vergeColors[i];
          const shade = 0.9 + variation + 0.06 * Math.sin(distance * 0.31 + i);
          verges.colors.push(color.r * shade, color.g * shade, color.b * shade);
        });
      }

      if (!length) continue;
      const row = (length - 1) * 2;
      road.indices.push(row, row + 1, row + 2, row + 1, row + 3, row + 2);
      for (let side = 0; side < 2; side++) {
        for (let column = 0; column < 6; column++) {
          const v = (length - 1) * 14 + side * 7 + column;
          if (side === 0) {
            verges.indices.push(v + 1, v, v + 14, v + 15, v + 1, v + 14);
          } else {
            verges.indices.push(v, v + 1, v + 14, v + 1, v + 15, v + 14);
          }
        }
      }
    }

    const mesh = (data, material) => {
      const geometry = makeGeometry(data.positions, data.uvs, data.indices);
      geometry.setAttribute('color', new Float32BufferAttribute(data.colors, 3));
      const result = new Mesh(geometry, material);
      result.receiveShadow = true;
      return freezePlacement(result);
    };
    chunks.push({
      from: points[first].distance,
      to: points[last].distance,
      surface,
      road: mesh(road, roadMaterial(surface)),
      verges: mesh(verges, vergeMaterial),
    });
    first = last;
  }

  return (distance, range, override) => {
    for (const chunk of chunks) {
      const { from, to, road, verges, surface } = chunk;
      const visible = to >= distance - range - 90 && from <= distance + range + 90;
      if (visible) {
        road.material = roadMaterial(override ?? surface);
        if (!road.parent) scene.add(road, verges);
      } else if (road.parent) {
        scene.remove(road, verges);
      }
    }
  };
}

export async function createStageWorld(e, t, n, r, season = 'winter') {
  const summer = season === 'summer';
  let [i, a, o] = await Promise.all([
    loadStageFile(`terrain.json`).then((e) => e.json()),
    loadStageFile(`height.bin`).then((e) => e.arrayBuffer()),
    new TextureLoader().loadAsync(assetUrl(`/stage/ortho.jpg`)),
  ]);
  const heights = new Int16Array(a);
  const tileSize = i.size;
  if (heights.length !== i.tiles.length * 2690) throw Error(`Terrain-Kacheln unvollständig`);
  const heightTiles = new Map(i.tiles.map(([x, z], index) => [`${x}/${z}`, index * 2690]));
  const terrainHeight = (x, z) => {
    const tileX = Math.floor(x / tileSize) * tileSize;
    const tileZ = Math.floor(z / tileSize) * tileSize;
    const start = heightTiles.get(`${tileX}/${tileZ}`);
    if (start === undefined) return undefined;
    const localX = (x - tileX) * 48 / tileSize;
    const localZ = (z - tileZ) * 48 / tileSize;
    const ix = Math.floor(localX);
    const iz = Math.floor(localZ);
    const address = start + iz * 49 + ix;
    const dx = localX - ix;
    const dz = localZ - iz;
    const near = heights[address] * (1 - dx) + heights[address + 1] * dx;
    const far = heights[address + 49] * (1 - dx) + heights[address + 50] * dx;
    return (near * (1 - dz) + far * dz) / 10;
  };
  let s = (function (e, t, n) {
    let r = [...t].sort((e, t) => e.distance - t.distance);
    if (r.length < 2) {
      return () => {};
    }
    let i = r[0].distance;
    let a = r[r.length - 1].distance;
    let o = [];
    let s = (e) => {
      let t = Math.max(0, Math.floor((e - i) / 240));
      while (o.length <= t) {
        let e = i + o.length * 240;
        o.push({
          group: new Group(),
          from: e,
          to: e + 240,
          batches: new Map(),
        });
      }
      return o[t];
    };
    let c = (e, t, n, r, i, a = 1, o = 1, c = 1, l = 0, u = 0, roll = 0) => {
      let d = s(t);
      let f = d.batches.get(e);
      if (!f) {
        d.batches.set(e, (f = []));
      }
      f.push({
        x: n,
        y: r,
        z: i,
        sx: a,
        sy: o,
        sz: c,
        yaw: l,
        pitch: u,
        roll,
      });
    };
    let l = (e, t, n) => ({
      x: e.x + e.rightX * t * n,
      z: e.z + e.rightZ * t * n,
    });
    let u = (e) => {
      let t = Math.max(i, Math.min(a, e));
      let n = 0;
      let o = r.length - 1;
      while (n + 1 < o) {
        let e = (n + o) >>> 1;
        if (r[e].distance <= t) {
          n = e;
        } else {
          o = e;
        }
      }
      let s = r[n];
      let c = r[o];
      let l = Math.max(0.001, c.distance - s.distance);
      let u = Math.max(0, Math.min(1, (t - s.distance) / l));
      let d = r[Math.max(0, n - 2)];
      let f = r[Math.min(r.length - 1, o + 2)];
      let p = f.x - d.x;
      let m = f.z - d.z;
      let h = Math.hypot(p, m) || 1;
      let g = p / h;
      let _ = m / h;
      return {
        x: s.x + (c.x - s.x) * u,
        y: s.y + (c.y - s.y) * u,
        z: s.z + (c.z - s.z) * u,
        width: s.width + (c.width - s.width) * u,
        distance: t,
        tx: g,
        tz: _,
        rightX: -_,
        rightZ: g,
        yaw: Math.atan2(-g, -_),
      };
    };
    let d = (e) => {
      let t = u(e - 15);
      let n = u(e + 15);
      return Math.atan2(t.tx * n.tz - t.tz * n.tx, t.tx * n.tx + t.tz * n.tz);
    };
    let f = new BoxGeometry(1, 1, 1);
    let p = new CylinderGeometry(0.5, 0.5, 1, 5, 1, true);
    const stone = new IcosahedronGeometry(0.5);
    const vertices = stone.attributes.position;
    for (let index = 0; index < vertices.count; index++) {
      const x = vertices.getX(index);
      const y = vertices.getY(index);
      const z = vertices.getZ(index);
      const fracture = 1 + 0.2 * Math.sin(x * 8 + z * 9 + y * 7);
      vertices.setXYZ(index, x * fracture + y * 0.22, Math.min(0.33, y * fracture), z * fracture);
    }
    stone.computeVertexNormals();
    const drift = new SphereGeometry(0.5, 8, 4);
    const clump = new BufferGeometry();
    const blades = [];
    for (let j=0;j<6;j++) {
      const a = j * 2.4, x = .31 * Math.cos(a), z = .35 * Math.sin(a);
      const bend = j % 2 ? .15 : -.13;
      blades.push(x-.05,-.12,z-.02, x+.05,-.12,z+.02, x+bend,.43+j%4*.18,z+.05,
        x+.02,-.12,z+.05, x-.02,-.12,z-.05, x-bend,.56+j%3*.21,z-.08);
    }
    clump.setAttribute('position',new Float32BufferAttribute(blades,3));
    clump.computeVertexNormals();
    const beam = guardrailGeometry();
    const stoneColors = (summer
      ? [0x73776e, 0x99988b, 0x9c8d76, 0x737e66]
      : [0x82898d, 0x7a8285, 0xa2aaa9, 0x62696e]
    ).map((color) => ({ color: new Color(color) }));
    let m = {
      reflector: new MeshStandardMaterial({
        color: 15132639,
        roughness: 0.76,
      }),
      black: new MeshStandardMaterial({
        color: 2106922,
        roughness: 0.85,
      }),
      red: new MeshStandardMaterial({
        color: 13050156,
        roughness: 0.69,
      }),
      amber: new MeshStandardMaterial({
        color: 15833915,
        roughness: 0.38,
        emissive: 5316608,
      }),
      steel: new MeshStandardMaterial({
        color: 9542560,
        metalness: 0.76,
        roughness: 0.35,
      }),
      darkSteel: new MeshStandardMaterial({
        color: 3949899,
        metalness: 0.62,
        roughness: 0.48,
      }),
    };
    let h = {
      post: [f, m.reflector],
      postBlack: [f, m.black],
      reflector: [f, m.amber],
      snowPole: [p, m.red],
      snowPoleTip: [p, m.reflector],
      grass: [clump, { color: new Color(0x717c39) }],
      straw: [clump, { color: new Color(0xc5a95e) }],
      trailYellow: [f, { color: new Color(0xffbd06) }],
      timber: [f, { color: new Color(0x78563b) }],
      railWood: [f, { color: new Color(0xb19872) }],
      railBeam: [beam, m.steel],
      railJoint: [f, m.darkSteel],
      rockSnow: [stone, { color: new Color(0xe6eef2) }],
      drift: [drift, { color: new Color(0xd9e4e9) }],
      railPost: [f, m.darkSteel],
      signPost: [p, m.darkSteel],
      gatePillar: [f, m.red],
      gateStripe: [f, m.reflector],
      gateTop: [f, m.darkSteel],
    };
    stoneColors.forEach((material, index) => { h[`stone${index}`] = [stone, material]; });
    const scatter = groundRandom(7561);
    const placeRock = (distance, location, base, size, yaw) => {
      const color = Math.floor(scatter() * stoneColors.length);
      c(`stone${color}`, distance, location.x, base + size * 0.16, location.z,
        size * 1.4, size, size, yaw, (scatter() - 0.5) * 0.35);
      if (!summer && (size > 0.46 || scatter() > 0.55)) {
        c('rockSnow', distance, location.x, base + size * 0.39, location.z,
          size * 1.25, size * 0.33, size * 0.91, yaw);
      }
    };
    for (let distance = i + 4; distance < a - 5; distance += 5 + scatter() * 8) {
      const point = u(distance);
      const side = scatter() > 0.5 ? 1 : -1;
      const offset = 1.8 + scatter() * 1.7;
      const verge = l(point, side, point.width / 2 + offset);
      const size = 0.16 + scatter() ** 2 * (point.y > 1350 ? 1.1 : 0.62);
      const yaw = scatter() * Math.PI;
      const vergeHeight = point.y + Math.max(-0.16, (summer ? 0.08 : 0.21) - (offset - 2.1) * 0.25);
      const height = Math.max(vergeHeight, terrainHeight(verge.x, verge.z) ?? vergeHeight);
      placeRock(distance, verge, height, size, yaw);

      const outcrop = l(point, side, point.width / 2 + 7.5 + scatter() * 8);
      const outcropHeight = terrainHeight(outcrop.x, outcrop.z);
      if (outcropHeight > point.y + 0.75 && (point.y > 1320 || scatter() < 0.22)) {
        const boulder = 0.85 + scatter() ** 1.6 * (point.y > 1550 ? 2.5 : 1.65);
        placeRock(distance, outcrop, outcropHeight, boulder, yaw);
      }
    }
    if (summer) {
      const random = groundRandom(394);
      for(let distance=i+1; distance<a; distance+=1.3+random()*3.7){
        const point = u(distance);
        const side = random() < .5 ? -1 : 1;
        for(let j=0;j<3;j++){
          const tuft = l(point,side,point.width / 2 + .79 + random()*1.23);
          const height = .18 + random()*.30;
          c(random()<.64?'grass':'straw',distance,tuft.x+point.tx*j*.29,point.y+.072,
            tuft.z+point.tz*j*.29,.69,height,.56,random()*Math.PI);
        }
      }
    }
    if (!summer) {
      for (let distance = i + 9; distance < a - 5; distance += 5 + scatter() * 6) {
        const point = u(distance);
        const side = scatter() > 0.5 ? 1 : -1;
        const berm = l(point, side, point.width / 2 + 1.23 + scatter() * 0.65);
        const height = Math.max(point.y + 0.075, (terrainHeight(berm.x, berm.z) ?? point.y) - .1);
        c('drift', distance, berm.x, height, berm.z,
          1.41 + scatter() * 0.7, 0.65 + scatter() * 0.4, 3.8 + scatter() * 4, point.yaw);
      }
    }
    for (let e = i + 16; e < a - 6; e += 27) {
      let t = u(e);
      for (let n of [-1, 1]) {
        let r = l(t, n, t.width / 2 + 1.15);
        c(`post`, e, r.x, t.y + 0.55, r.z, 0.115, 1.28, 0.115, t.yaw);
        c(`postBlack`, e, r.x, t.y + 1.04, r.z, 0.12, 0.23, 0.12, t.yaw);
        let i = l(t, n, t.width / 2 + 1.08);
        c(`reflector`, e, i.x, t.y + 1.07, i.z, 0.095, 0.1, 0.035, t.yaw);
      }
    }
    for (let e = i + 38; e < a - 5; e += 54) {
      let t = u(e);
      for (let n of [-1, 1]) {
        let r = l(t, n, t.width / 2 + 1.65);
        if (summer) {
          continue;
        }
        c(`snowPole`, e, r.x, t.y + 0.92, r.z, 0.035, 1.84, 0.035);
        c(`snowPoleTip`, e, r.x, t.y + 1.75, r.z, 0.042, 0.15, 0.042);
      }
    }
    function railSide(distance, previousSide) {
      const turn = d(distance);
      if (Math.abs(turn) > 0.25) return -Math.sign(turn);
      const point = u(distance);
      if (point.y <= 1040) return 0;
      const left = l(point, -1, point.width / 2 + 6.4);
      const right = l(point, 1, point.width / 2 + 6.4);
      const leftDrop = point.y - (terrainHeight(left.x, left.z) ?? point.y);
      const rightDrop = point.y - (terrainHeight(right.x, right.z) ?? point.y);
      if (Math.max(leftDrop, rightDrop) <= (previousSide ? 1.35 : 2.3)) return 0;
      return leftDrop > rightDrop ? -1 : 1;
    }
    let g = 0;
    for (let e = i + 15; e < a - 15; e += 8) {
      const n = railSide(e, g);
      g = n;
      if (!n) continue;
      let r = u(e);
      let i = u(Math.min(a, e + 8));
      let o = l(r, n, r.width / 2 + 1.32);
      let s = l(i, n, i.width / 2 + 1.32);
      let f = Math.atan2(-(s.x - o.x), -(s.z - o.z));
      let p = Math.atan2(i.y - r.y, Math.hypot(s.x - o.x, s.z - o.z));
      let m = Math.hypot(s.x - o.x, s.z - o.z, i.y - r.y) + 0.12;
      let h = (o.x + s.x) / 2;
      let _ = (o.z + s.z) / 2;
      let v = (r.y + i.y) / 2;
      c('railBeam', e, h, v + 0.82, _, 0.23, 0.31, m, f + (n > 0 ? Math.PI : 0), n > 0 ? -p : p);
      c('railPost', e, o.x, r.y + 0.33, o.z, 0.13, 1.29, 0.13, f);
      c('railJoint', e, o.x, r.y + 0.81, o.z, 0.25, 0.12, 0.13, f);
      if (railSide(e + 8, n) !== n) {
        c('railPost', e, s.x, i.y + 0.33, s.z, 0.13, 1.29, 0.13, f);
      }
    }
    let _ = {
      '-1': new MeshBasicMaterial({
        map: chevronTexture(-1),
        side: 2,
      }),
      1: new MeshBasicMaterial({
        map: chevronTexture(1),
        side: 2,
      }),
    };
    let v = -Infinity;
    for (let e = i + 20; e < a - 20; e += 12) {
      let t = d(e);
      if (Math.abs(t) < 0.49 || e - v < 27) {
        continue;
      }
      let n = u(e);
      let r = l(n, -Math.sign(t), n.width / 2 + 2.15);
      let i = new Mesh(new PlaneGeometry(1.85, 0.82), _[String(Math.sign(t))]);
      i.position.set(r.x, n.y + 1.25, r.z);
      i.rotation.y = n.yaw;
      s(e).group.add(i);
      for (let t of [-0.61, 0.61]) {
        let i = r.x + n.rightX * t;
        let a = r.z + n.rightZ * t;
        c(`signPost`, e, i, n.y + 0.48, a, 0.042, 0.96, 0.042);
      }
      v = e;
    }
    let y = [...n].filter((e) => Number.isFinite(e.distance)).sort((e, t) => e.distance - t.distance);
    if (!y.some((e) => /tannensee/i.test(e.name))) {
      y.push({
        name: `Tannensee`,
        distance: a,
      });
    }
    let b = new MeshBasicMaterial({
      map: (function () {
        let e = document.createElement(`canvas`);
        e.width = 256;
        e.height = 256;
        let t = e.getContext(`2d`);
        t.fillStyle = `#c81d2c`;
        t.fillRect(0, 0, 256, 256);
        t.fillStyle = `#ffffff`;
        t.fillRect(104, 48, 48, 160);
        t.fillRect(48, 104, 160, 48);
        let n = new CanvasTexture(e);
        n.colorSpace = SRGBColorSpace;
        return n;
      })(),
      side: 2,
    });
    // Short pasture fences near timing gates. Stop at steep banks and curves.
    // Use the post batch so that no extra materials or draws are needed.
    for (const gate of y) {
      const start = gate.distance;
      for (const side of [-1, 1]) {
        let previous;
        for (let j = 0; j < 13; j++) {
          const at = start + 3.5*j;
          if (at >= a || Math.abs(d(at)) > .32) break;
          const point = u(at);
          const spot = l(point, side, point.width/2 + 3.2);
          const ground = terrainHeight(spot.x, spot.z);
          if (ground == null || Math.abs(ground - point.y) > 1.1) break;
          spot.y = Math.max(point.y-.05, ground);
          c('timber', at, spot.x, spot.y+.38, spot.z, .12, 1.56, .12, point.yaw);
          if (previous) {
            const dx = spot.x-previous.x, dz = spot.z-previous.z;
            const dy = spot.y-previous.y;
            const pitch = -Math.atan2(dy, Math.hypot(dx,dz));
            for (const lift of [.49, .98]) {
              c('railWood', at, (spot.x+previous.x)/2, (spot.y+previous.y)/2+lift,
                (spot.z+previous.z)/2, .064, .118, Math.hypot(dx,dy,dz), Math.atan2(dx,dz), pitch);
            }
          }
          previous = spot;
        }
      }
    }
    for (let e of y) {
      let t = Math.max(i, Math.min(a - 3, e.distance + 16));
      let n = u(t);
      let r = n.width / 2 + 1.35;
      let o = /tannensee|ziel|finish/i.test(e.name) || t >= a - 5 ? `ZIEL · TANNENSEE` : e.name.toUpperCase();
      let d = new Mesh(
        new PlaneGeometry(r * 2 + 0.7, 0.82),
        new MeshBasicMaterial({
          map: signTexture(o, `#ba1e2b`),
          side: 2,
        }),
      );
      d.position.set(n.x, n.y + 4.25, n.z);
      d.rotation.y = n.yaw;
      s(t).group.add(d);
      c(`gateTop`, t, n.x, n.y + 4.25, n.z, r * 2 + 0.9, 0.94, 0.12, n.yaw);
      d.position.x -= n.tx * 0.07;
      d.position.z -= n.tz * 0.07;
      for (let e of [-1, 1]) {
        let i = l(n, e, r);
        c(`gatePillar`, t, i.x, n.y + 2.2, i.z, 0.24, 4.4, 0.24, n.yaw);
        for (let e of [0.8, 1.8, 2.8, 3.8]) {
          c(`gateStripe`, t, i.x, n.y + e, i.z, 0.255, 0.16, 0.255, n.yaw);
        }
        let a = l(n, e, r + 0.52);
        c(`signPost`, t, a.x, n.y + 2.05, a.z, 0.045, 4.1, 0.045);
        let o = new Mesh(new PlaneGeometry(0.66, 0.66), b);
        o.position.set(a.x + n.rightX * e * 0.34, n.y + 3.72, a.z + n.rightZ * e * 0.34);
        o.rotation.y = n.yaw;
        s(t).group.add(o);
      }
      let f = Math.max(i + 8, t - 36);
      if (f < t - 6) {
        let t = u(f);
        let n = l(t, 1, t.width / 2 + 2.25);
        c(`signPost`, f, n.x, t.y + 1.12, n.z, 0.055, 2.24, 0.055);
        let r = new Mesh(
          townSign(),
          new MeshBasicMaterial({
            map: signTexture(e.name, `#164f94`),
          }),
        );
        r.position.set(n.x - t.tx * .045, t.y + 2.05, n.z - t.tz * .045);
        r.rotation.y = t.yaw;
        s(f).group.add(r);
      }
    }
    trailFurniture({
      start: i, end: a, gates: y, sample: u, offset: l, turn: d, terrainHeight, summer, add: c,
    });
    let x = new Object3D();
    let S = new MeshStandardMaterial({
      roughness: 0.62,
    });
    for (let e of o) {
      e.small = [];
      for (let t of [f, p, stone, drift, beam, clump]) {
        let n = [...e.batches].filter(([e]) => h[e][0] === t);
        let r = n.reduce((e, [, t]) => e + t.length, 0);
        if (!r) {
          continue;
        }
        let i = new InstancedMesh(t, S, r);
        // Alternate grass clumps and drifts between the front and back of
        // the buffer. Low can draw half without stripping one end of a tile.
        const thin = t === clump || t === drift;
        let a = 0;
        for (let [e, t] of n) {
          let n = h[e][1].color;
          for (let e of t) {
            x.position.set(e.x, e.y, e.z);
            x.rotation.set(e.pitch, e.yaw, e.roll, `YXZ`);
            x.scale.set(e.sx, e.sy, e.sz);
            x.updateMatrix();
            const slot = thin ? (a >> 1) + (a % 2) * Math.ceil(r / 2) : a;
            i.setMatrixAt(slot, x.matrix);
            i.setColorAt(slot, n);
            a++;
          }
        }
        i.instanceMatrix.needsUpdate = true;
        i.castShadow = t === f || t === beam || t === stone;
        i.receiveShadow = true;
        if (thin) i.computeBoundingSphere();
        if (thin || t === stone) e.small.push({ mesh: i, full: r, low: thin ? Math.ceil(r/2) : r });
        e.group.add(i);
      }
      e.group.traverse(freezePlacement);
      e.batches.clear();
    }
    return (t, n = 400) => {
      for (let r of o) {
        let i = r.to >= t - 85 && r.from <= t + n;
        // Keep signs and rails at full range. Grass and scattered stones
        // more than 100 metres ahead occupy very few pixels on Low.
        if (i) for (const {mesh, full, low} of r.small) {
          mesh.visible = n > 300 || r.from <= t + 100;
          mesh.count = n > 300 ? full : low;
        }
        if (i && !r.group.parent) {
          e.add(r.group);
        } else if (!i && r.group.parent) {
          e.remove(r.group);
        }
      }
    };
  })(e, t.points, t.checkpoints);
  const updateRoad = createRoad(e, t.points, n, summer);
  let l = heights;
  let { size: u, atlasSize: d } = i;
  let f = document.createElement(`canvas`);
  f.width = f.height = d;
  let p = f.getContext(`2d`);
  p.drawImage(o.image, 0, 0);
  let m = p.getImageData(0, 0, d, d);
  let h = m.data;
  let g = new Uint8Array(d ** 2);
  // Evaluate the seasonal response once per byte value, not per atlas texel.
  const curve = exponent => Uint8ClampedArray.from({ length: 256 }, (_, value) => 255 * (value / 255) ** exponent);
  const redCurve = curve(.84), greenCurve = curve(.79), blueCurve = curve(.92);
  for (let e = 0; e < h.length; e += 4) {
    const red = h[e];
    const green = h[e + 1];
    const blue = h[e + 2];
    const luminance = red * 0.3 + green * 0.55 + blue * 0.15;
    const forest = luminance < 91 && green > red * 0.92 && green > blue * 0.98;
    g[e / 4] = +forest;
    if (summer) {
      h[e] = redCurve[red];
      h[e + 1] = greenCurve[green];
      h[e + 2] = blueCurve[blue];
      continue;
    }
    const water = blue > red * 1.31 && green > red * 1.12 && luminance < 120;
    const snow = 151 + Math.min(91, luminance * 0.76) - (forest ? 27 : 0);
    h[e] = water ? 63 + luminance * 0.26 : snow - 9;
    h[e + 1] = water ? 84 + luminance * 0.32 : snow;
    h[e + 2] = water ? 103 + luminance * 0.39 : snow + 12;
  }

  o.dispose();
  let _ = new CanvasTexture(f);
  _.colorSpace = SRGBColorSpace;
  // Keep geographic colours in the atlas. A second, metre-scaled UV set
  // modulates the terrain with small-scale surface detail across tile seams.
  const relief = summer ? groundTexture('grass') : n.clone();
  relief.wrapS = relief.wrapT = MirroredRepeatWrapping;
  relief.channel = 1;
  const tint = summer ? 1.46 : 1.07;
  let v = new MeshBasicMaterial({
    map: _,
    aoMap: relief,
    aoMapIntensity: summer ? .5 : .34,
    color: new Color(tint,tint,tint),
    vertexColors: true,
    side: 2,
  });
  let y = new Vector3(-24, 18, -12).normalize();
  const buildingMap = chaletAtlas();
  const buildingMaterial = new MeshStandardMaterial({ map: buildingMap, roughness: 0.94, vertexColors: true });
  r.colorSpace = SRGBColorSpace;
  let C = new PlaneGeometry(1,1,2,1);
  const needles = C.attributes.position;
  for(let j=0;j<needles.count;j++) {
    const edge = Math.abs(needles.getX(j));
    needles.setZ(j,edge * (.36 - .38 * needles.getY(j)));
  }
  let w = new MeshBasicMaterial({
    map: r,
    alphaTest: 0.43,
    side: 2,
  });
  let budget = 2;
  let pending = false;
  // Project contact shading directly into the existing orthophoto. Never write
  // across a packed atlas boundary, even if the tree stands at the tile edge.
  const shade = new Uint8Array(g.length);
  const shadow = (x, z, height, left, top) => {
    const reach = Math.ceil(height * .58);
    const edge = u/2;
    for (let step = 0; step <= reach; step++) {
      const col = x + step;
      if (col >= edge) break;
      const row = z + (step >> 1);
      const half = Math.round(.16 * height * (1 - step / reach));
      for (let j = Math.max(0, row-half); j <= Math.min(edge-1, row+half); j++) {
        const pixel = (top+j)*d + left + col;
        shade[pixel] = Math.max(shade[pixel], 62 - 3*step);
      }
    }
  };
  const tiles = i.tiles.map(([n, r, a, o], s) => {
    let c = new Group();
    let f = s * 2690;
    let p = (e, t) => {
      let i = [];
      let s = [];
      let p = [];
      let m = u / (e - 1);
      for (let c = 0; c < e; c++) {
        for (let h = 0; h < e; h++) {
          let g = c * e + h;
          i.push(n + h * m, l[f + t + g] / 10, r + c * m);
          s.push(
            (a + 0.5 + (h * (u / 2 - 1)) / (e - 1)) / d,
            1 - (o + 0.5 + (c * (u / 2 - 1)) / (e - 1)) / d,
          );
          if (h && c) {
            p.push(g - e - 1, g - 1, g - e, g - e, g - 1, g);
          }
        }
      }
      for (let [t, n] of [
        [0, 1],
        [e * (e - 1), 1],
        [0, e],
        [e - 1, e],
      ]) {
        for (let r = 0; r < e; r++) {
          let e = t + r * n;
          let a = i.length / 3;
          i.push(i[e * 3], i[e * 3 + 1] - 22, i[e * 3 + 2]);
          s.push(s[e * 2], s[e * 2 + 1]);
          if (r) {
            p.push(e - n, e, a, e - n, a, a - 1);
          }
        }
      }
      let h = makeGeometry(i, s, p);
      const detailUV = new Float32Array(i.length / 3 * 2);
      for (let j=0; j<i.length; j+=3) {
        detailUV[j/3*2] = i[j] / 7.8;
        detailUV[j/3*2+1] = (i[j+2] + i[j+1]*.25) / 7.8;
      }
      h.setAttribute('uv1', new Float32BufferAttribute(detailUV,2));
      let g = h.attributes.normal;
      let _ = new Uint8Array(g.count * 3);
      let b = new Vector3();
      for (let e = 0; e < g.count; e++) {
        b.fromBufferAttribute(g, e);
        let t = Math.max(0, b.dot(y));
        const slope = Math.max(0, b.y);
        let n = 0.35 + slope * 0.25;
        const exposedRock = !summer ? Math.max(0, 0.65 - slope) : 0;
        const exposure = 1 - exposedRock * 0.39;
        let [ambient, sun] = summer
          ? [[0.95, 1, 1.02], [0.72, 0.66, 0.5]]
          : [[0.82, 0.95, 1.18], [0.73, 0.63, 0.45]];
        for (let k = 0; k < 3; k++) {
          _[e * 3 + k] = Math.min(255, (n * ambient[k] + t * sun[k]) * exposure * 255);
        }
      }
      h.setAttribute(`color`, new Uint8BufferAttribute(_, 3, true));
      h.deleteAttribute(`normal`);
      let x = freezePlacement(new Mesh(h, v));
      c.add(x);
      return x;
    };
    let m = p(17, 2401);
    let h;
    let _ = 17 + s * 103;
    let T = () => (_ = (_ * 16807) % 2147483647) / 2147483647;
    const houses = i.houses.filter(([x, , z]) => x >= n && x < n + u && z >= r && z < r + u);
    let O = [];
    let k = t.points.filter((e) => e.x > n - 14 && e.x < n + u + 14 && e.z > r - 14 && e.z < r + u + 14);
    for (let e = 0; e < 270; e++) {
      let e = Math.floor(T() * 48);
      let t = Math.floor(T() * 48);
      let i = n + e * 4;
      let s = r + t * 4;
      let c = l[f + t * 49 + e] / 10;
      if (
        c > 1860 ||
        !g[(o + t * 2) * d + a + e * 2] ||
        k.some((e) => (e.x - i) ** 2 + (e.z - s) ** 2 < 95) ||
        houses.some(([e, , t, n, r]) => (e - i) ** 2 + (t - s) ** 2 < (n * n + r * r) * 0.35)
      ) {
        continue;
      }
      const height = (4 + T() ** 0.78 * 15) * Math.min(1, (2040 - c) / 450);
      const width = height * (0.36 + T() * 0.22);
      const angle = T() * Math.PI;
      shadow(e*2, t*2, height, a, o);
      for (const yaw of [angle, angle + Math.PI / 2]) {
        O.push([i, c + height * 0.43, s, width, height, 1, yaw]);
      }
    }
    let ee = addInstances(c, C, w, O);
    if (ee) {
      ee.castShadow = true;
      const shade = new Color();
      for (let instance = 0; instance < O.length; instance += 2) {
        const light = 0.69 + T() * 0.31;
        shade.setRGB(light, light, light * (summer ? 0.92 : 1.04));
        ee.setColorAt(instance, shade);
        ee.setColorAt(instance + 1, shade.multiplyScalar(0.86));
      }
    }
    addAlpineBuildings(c, houses, buildingMaterial, summer);
    c.traverse(freezePlacement);
    return (t, i) => {
      const gap2 = (n + u / 2 - t.x)**2 + (r + u / 2 - t.z)**2;
      if (gap2 >= i.distance**2) {
        if (c.parent) {
          e.remove(c);
        }
      } else {
        if (!c.parent) {
          e.add(c);
        }
        if (ee) {
          ee.count = Math.round((O.length * i.density) / 2) * 2;
        }
        m.visible = gap2 > (i.distance * .46)**2;
        if (!m.visible && !h) {
          // Höchstens zwei feine Kacheln pro Bild aufbauen, der Rest folgt in den nächsten Bildern.
          if (budget > 0) {
            budget--;
            h = p(49, 0);
          } else {
            m.visible = pending = true;
          }
        }
        if (h) {
          h.visible = !m.visible;
        }
      }
    };
  });
  for (let pixel = 0; pixel < shade.length; pixel++) {
    if (!shade[pixel]) continue;
    const base = 4 * pixel;
    const amount = shade[pixel] / 255;
    h[base] *= 1 - amount;
    h[base+1] *= 1 - .92 * amount;
    h[base+2] *= 1 - .66 * amount;
  }
  p.putImageData(m, 0, 0);
  // Candidate lists depend only on the car's current grid square and view
  // radius. Retire previously visible tiles on jumps, resets and tier changes.
  let cellX, cellZ, nearby = [];
  let E = -Infinity;
  let D = 0;
  let O;
  return (e, t, n, r) => {
    if (pending || !(Math.abs(t - E) < 7) || D !== n.distance || O !== r) {
      const x = Math.floor(e.x / u);
      const z = Math.floor(e.z / u);
      if (cellX !== x || cellZ !== z || D !== n.distance) {
        cellX = x;
        cellZ = z;
        const radius = n.distance + u / 2;
        const candidates = [];
        for (let j = 0; j < tiles.length; j++) {
          const [left, top] = i.tiles[j];
          if (Math.abs(left - x*u) <= radius && Math.abs(top - z*u) <= radius) candidates.push(tiles[j]);
        }
        for (const previous of nearby) if (!candidates.includes(previous)) previous(e, n);
        nearby = candidates;
      }
      E = t;
      D = n.distance;
      O = r;
      pending = false;
      budget = 2;
      for (const update of nearby) update(e, n);
      s(t, n.distance);
      updateRoad(t, n.distance, r);
    }
  };
}
