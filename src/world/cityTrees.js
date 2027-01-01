import { planting } from './citySquare.js';
import * as T from 'three/webgpu';
import { groundRandom } from './ground.js';
import { drawTexture } from './world.js';

const tau = 2 * Math.PI;

// A branch card starts at the bottom centre. The winter variant keeps the
// same woody structure as the summer one, down to the fine terminal twigs.
function branchTexture(winter) {
  return drawTexture(384, 384, ctx => {
    const random = groundRandom(84931);
    const tips = [];
    // Keep a transparent border around all branch tips, including leaf clusters.
    ctx.translate(192, 384);
    ctx.scale(0.665, 1.085);
    ctx.translate(-192, -384);
    ctx.lineCap = 'round';
    function fork(x, y, angle, length, depth) {
      const a = angle * 0.89 + (random() - 0.5) * 0.42;
      const u = x + Math.sin(a) * length, v = y - Math.cos(a) * length;
      ctx.strokeStyle = depth > 3 ? '#615349' : '#51463d';
      ctx.lineWidth = 0.84 + depth ** 2 * 0.17;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(u, v);
      ctx.stroke();
      if (depth === 0) {
        tips.push([u, v]);
        return;
      }
      fork(u, v, a - 0.23 - random() * 0.63, length * (0.63 + random() * 0.19), depth - 1);
      fork(u, v, a + 0.29 + random() * 0.64, length * (0.66 + random() * 0.16), depth - 1);
      if (depth === 4) fork(u, v, a, length * 0.76, depth - 1);
    }
    for (const a of [-0.87, -0.6, -0.31, 0.08, 0.58, 0.8]) {
      fork(192, 386, a, 74 + random() * 17, 5);
    }
    if (winter) return;
    // Offset each leaf cluster's highlights towards its sunlit upper fringe.
    const palette = ['#253724','#364b28','#4a612e','#567638','#709141','#89a84b','#9eb653','#bcd076'];
    for (const [x, y] of tips) {
      const tone = 2.9 - y / 118 + random() * 2.6;
      for (let i = 0; i < 26; i++) {
        const angle = random() * tau, radius = random() ** 0.65;
        const dx = Math.cos(angle) * radius, dy = Math.sin(angle) * radius;
        const shade = Math.floor(tone - dy * 2 + random() * 2);
        ctx.fillStyle = palette[Math.max(0, Math.min(palette.length - 1, shade))];
        ctx.beginPath();
        ctx.ellipse(x + 32 * dx, y + 22 * dy, 2.3 + random() * 4, 2 + random() * 1.6, angle * 0.65, 0, tau);
        ctx.fill();
      }
    }
  });
}

// One tree in metres. The same branch positions are projected into the
// distant silhouette, so the canopy and bare trunk survive the LOD change.
function treeShape(winter) {
  const random = groundRandom(5029);
  const limbs = [], sprays = [];
  const origin = new T.Vector3();
  const knot = new T.Vector3(0.04, 2.62, -0.03);
  const crown = new T.Vector3(-0.16, 6.84, 0.11);
  limbs.push([origin, knot, 0.25, 0.155], [knot, crown, 0.156, 0.045]);
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4;
    const height = i / 10;
    const reach = 2.42 - height ** 2 * 1.6 + random() * 0.3;
    const start = knot.clone().lerp(crown, height * 0.88);
    const joint = new T.Vector3(Math.cos(a) * reach * 0.59, start.y + 0.76 + random(), Math.sin(a) * reach * 0.59);
    limbs.push([start, joint, 0.101 - height * 0.05, 0.054]);
    for (const side of [-1, 1]) {
      const b = a + side * (0.29 + random() * 0.37);
      const end = new T.Vector3(Math.cos(b) * reach, joint.y + 0.48 + 0.83 * random(), Math.sin(b) * reach);
      limbs.push([joint, end, 0.058, 0.021]);
      sprays.push({ end, angle: b, size: 2.62 + random() * 1.08, tone: 0.6 + height * 0.43 + random() * 0.14 });
    }
  }
  const wood = [], bark = [], leaves = [], uv = [], shades = [];
  const axis = new T.Vector3(), right = new T.Vector3(), across = new T.Vector3();
  const color = new T.Color(winter ? 0x69594c : 0x5c5043);
  const corners = [0, 1, 2, 2, 1, 3];
  for (const [start, end, r0, r1] of limbs) {
    axis.subVectors(end, start).normalize();
    right.set(axis.y, -axis.x, 0).normalize();
    across.crossVectors(axis, right);
    const sides = start === origin ? 9 : 5;
    for (let j = 0; j < sides; j++) {
      const tint = 0.73 + random() * 0.34;
      for (const corner of corners) {
        const a = (j + (corner & 1)) * tau / sides;
        const p = corner > 1 ? end : start;
        const r = corner > 1 ? r1 : r0;
        const u = Math.cos(a) * r, v = Math.sin(a) * r;
        wood.push(p.x + right.x*u + across.x*v, p.y + right.y*u + across.y*v, p.z + across.z*v);
        const shade = p === origin ? tint * 0.42 : tint;
        bark.push(color.r*shade, color.g*shade, color.b*shade);
      }
    }
  }
  for (const {end, angle, size, tone} of sprays) {
    for (const offset of winter ? [Math.PI / 2] : [0, Math.PI / 2]) {
      for (const corner of corners) {
        const x = corner & 1, y = corner >> 1;
        const along = (x - 0.5) * size, out = size * y * 0.24;
        leaves.push(
          end.x + Math.cos(angle + offset) * along + Math.cos(angle) * out,
          end.y + y * size * 0.86,
          end.z + Math.sin(angle + offset) * along + Math.sin(angle) * out,
        );
        uv.push(x, y);
        const shade = tone * (y ? 1.2 : 0.51);
        shades.push(shade, shade, shade);
      }
    }
  }
  function geometry(vertices, colors) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    return g;
  }
  const trunk = geometry(wood, bark);
  trunk.computeVertexNormals();
  const foliage = geometry(leaves, shades);
  foliage.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  const twigs = branchTexture(winter);
  const silhouette = drawTexture(384, 512, ctx => {
    ctx.translate(192, 511);
    ctx.scale(40, 40);
    ctx.strokeStyle = '#51473e';
    ctx.lineCap = 'round';
    for (const [start, end, r0, r1] of limbs) {
      ctx.lineWidth = r0 + r1;
      ctx.beginPath();
      ctx.moveTo(start.x, -start.y);
      ctx.lineTo(end.x, -end.y);
      ctx.stroke();
    }
    for (const {end, size, angle} of sprays) {
      ctx.drawImage(twigs.image, end.x - size * 0.5 + 0.13 * size * Math.cos(angle), -end.y - size * 0.86, size, size * 0.86);
    }
  });
  return { trunk, foliage, twigs, silhouette };
}

export function addCityTrees(scene, stage, winter) {
  const {trunk, foliage, twigs, silhouette} = treeShape(winter);
  const random = groundRandom(91347);
  const trees = [];
  const dummy = new T.Object3D();
  for (const [x, z] of [...stage.data.trees, ...planting]) {
    const hit = stage.nearest({x, z});
    const gap = hit?.gap;
    if (gap < 0.25) continue;
    const size = planting.some(([a,b])=>a===x && b===z) ? .69 : gap < 2.8 ? 0.65 + random() * 0.29 : 0.74 + random() * 0.58;
    const width = size * (0.78 + random() * 0.42);
    dummy.position.set(x, 0, z);
    dummy.scale.set(width, size, width);
    dummy.rotation.y = random() * tau;
    dummy.updateMatrix();
    const tint = new T.Color(0xffffff).setRGB(0.72 + random() * 0.45, 0.78 + random() * 0.26, 0.7 + random() * 0.5);
    const matrix = dummy.matrix.clone();
    // Restrict contact shading to the local paving width on raised kerbs.
    const raised = gap <= 2.12 && Math.hypot(x + 704, z + 56) < 255 &&
      (hit.segment.road.name !== 'Badenerstrasse' ||
        hit.segment.dx * (z - hit.pz) > hit.segment.dz * (x - hit.px));
    dummy.position.y = raised ? 0.118 : 0.012;
    dummy.scale.setScalar(raised ? Math.min(width, gap * 0.8, (2.22 - gap) * 0.8) : width);
    dummy.updateMatrix();
    trees.push({x, z, matrix, contact: dummy.matrix.clone(), tint, priority: random()});
  }
  function batch(name, geometry, material, copies = 1) {
    const mesh = new T.InstancedMesh(geometry, material, trees.length * copies);
    mesh.name = name;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(mesh);
    return mesh;
  }
  const wood = batch('Street tree trunks', trunk, new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  wood.receiveShadow = true;
  const leaves = batch('Tree canopies', foliage, new T.MeshBasicMaterial({
    vertexColors: true, map: twigs, alphaTest: winter ? 0.17 : 0.4, side: T.DoubleSide,
  }));
  const distant = new T.PlaneGeometry(9.6, 12.8).translate(0, 6.4, 0);
  const far = batch('Distant trees', distant, new T.MeshBasicMaterial({
    map: silhouette, alphaTest: winter ? 0.14 : 0.38, side: T.DoubleSide,
  }), 2);
  const occlusion = drawTexture(64, 64, ctx => {
    const shadow = ctx.createRadialGradient(32,32,1,32,32,32);
    shadow.addColorStop(0,'#0e1417df');
    shadow.addColorStop(0.36,'#101a2175');
    shadow.addColorStop(1,'#101a2100');
    ctx.fillStyle = shadow;
    ctx.fillRect(0,0,64,64);
  });
  const shade = batch('Tree contact', new T.PlaneGeometry(2.4,2.4).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({map: occlusion, transparent: true, depthWrite: false}));
  const quarterTurn = new T.Matrix4().makeRotationY(Math.PI / 2);
  const rotated = new T.Matrix4();
  let lastX = Infinity, lastZ = Infinity, lastProfile;
  return (position, profile) => {
    if (lastProfile === profile.density && (lastX - position.x) ** 2 + (lastZ - position.z) ** 2 < 100) return;
    lastX = position.x;
    lastZ = position.z;
    lastProfile = profile.density;
    wood.castShadow = leaves.castShadow = profile.shadowSize > 0;
    const close = (51 + 73 * profile.density) ** 2;
    let n = 0, f = 0;
    for (const {x, z, matrix, contact, tint, priority} of trees) {
      const d2 = (x - lastX) ** 2 + (z - lastZ) ** 2;
      if (d2 < close) {
        wood.setMatrixAt(n, matrix);
        leaves.setMatrixAt(n, matrix);
        leaves.setColorAt(n, tint);
        shade.setMatrixAt(n++, contact);
      } else if (d2 < (profile.distance * (0.72 + priority * 0.28)) ** 2) {
        far.setMatrixAt(f, matrix);
        far.setColorAt(f++, tint);
        far.setMatrixAt(f, rotated.multiplyMatrices(matrix, quarterTurn));
        far.setColorAt(f++, tint);
      }
    }
    shade.count = wood.count = leaves.count = n;
    far.count = f;
    for (const mesh of [wood, leaves, shade, far]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  };
}
