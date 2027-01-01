import { streetLod } from './cityLod.js';
import * as T from 'three/webgpu';
import { drawTexture, addProps } from './world.js';
import { groundRandom } from './ground.js';

const WHITE = 0xe7e3d5;
const YELLOW = 0xf2b527;
const METAL = 0x596064;
const range = (x, z) => Math.hypot(x + 704, z + 56);
const pointKey = ([x, z]) => x + ',' + z;

// Respect the original direction of each OSM way. Continue dash and lamp spacing
// across short ways with matching names, including the split near the bus stop.
function walkRoads(stage, visit) {
  const nodes = new Map();
  function node(point) {
    const key = pointKey(point);
    if (!nodes.has(key)) nodes.set(key, { from: [], to: [], crossing: false });
    return nodes.get(key);
  }
  const segments = stage.segments.map(segment => {
    const { road, index } = segment;
    const start = node(road.points[index]), end = node(road.points[index + 1]);
    const entry = { start, end, segment };
    start.from.push(entry);
    end.to.push(entry);
    start.crossing ||= road.crossings.includes(index);
    end.crossing ||= road.crossings.includes(index + 1);
    return entry;
  });
  function connect({ segment }, candidates) {
    return candidates.find(({ segment: other }) => other.road === segment.road) ??
      candidates.find(({ segment: other }) => other.road.name && other.road.name === segment.road.name);
  }
  for (const entry of segments) {
    entry.prev = connect(entry, entry.start.to);
    entry.next = connect(entry, entry.end.from);
  }
  function follow(entry) {
    let offset = 0;
    while (entry && !entry.seen) {
      entry.seen = true;
      visit(entry, offset);
      offset += entry.segment.length;
      entry = entry.next;
    }
  }
  for (const entry of segments) if (!entry.prev) follow(entry);
  for (const entry of segments) if (!entry.seen) follow(entry);
}

// The light granite edge and the darker paving share a repeating 2.12 × 3 m tile.
function pavingMap(winter) {
  const texture = drawTexture(256, 384, ctx => {
    const random = groundRandom(624);
    ctx.fillStyle = winter ? '#acb2b6' : '#777873';
    ctx.fillRect(0, 0, 256, 384);
    for (let y = -1; y < 8; y++) {
      for (let x = 0; x < 4; x++) {
        const b = (winter ? 204 : 149) + Math.floor(random() * 15);
        ctx.fillStyle = winter ? `rgb(${b-6},${b},${b+3})` : `rgb(${b+4},${b},${b-7})`;
        ctx.fillRect(24 + x * 77, 1 + y * 48 + (x % 2) * 24, 76, 47);
      }
    }
    for (let y = 0; y < 384; y += 128) {
      ctx.fillStyle = winter ? '#d5dadc' : '#c4c1b6';
      ctx.fillRect(0, y + 2, 21, 126);
      ctx.fillStyle = '#ffffff66';
      ctx.fillRect(1, y + 2, 2, 126);
    }
    for (let i = 0; i < 18000; i++) {
      ctx.fillStyle = random() > 0.5 ? '#2a292617' : '#ffffff24';
      ctx.fillRect(random() * 256, random() * 384, 1.5, 1.5);
    }
  });
  texture.wrapT = T.RepeatWrapping;
  return texture;
}

function sidewalks(scene, stage, winter) {
  const positions = [], uvs = [], indices = [];
  // Miter the road edge across OSM vertices. Avoid long spikes at tight bends.
  function corner(segment, neighbour) {
    const { dx, dz, length } = segment;
    const x = -dz / length, z = dx / length;
    if (!neighbour) return [x, z];
    const other = neighbour.segment;
    const a = -other.dz / other.length, b = other.dx / other.length;
    const d = 1 + x * a + z * b;
    return d < 1.45 ? [x, z] : [(x + a) / d, (z + b) / d];
  }
  function build({ segment, start, end, prev, next }, offset) {
    const { x, z, dx, dz, length, road } = segment;
    const a = corner(segment, prev), b = corner(segment, next);
    const count = Math.ceil(length / 2.6);
    const urban = road.name === 'Badenerstrasse';
    // The tram median and the platform have their own ground treatment.
    for (const side of urban ? [1] : [-1, 1]) {
      let last;
      for (let n = 0; n <= count; n++) {
        const u = n / count;
        const px = x + dx * u, pz = z + dz * u;
        const nx = side * (a[0] + (b[0] - a[0]) * u);
        const nz = side * (a[1] + (b[1] - a[1]) * u);
        const h = (start.crossing && u * length < 2.1) || (end.crossing && (1 - u) * length < 2.1) ? 0.035 : 0.115;
        const at = (d, y) => [px + nx * (road.width / 2 + d), y, pz + nz * (road.width / 2 + d)];
        const valid = (d, margin) => {
          const [x,,z] = at(d, 0);
          return (stage.nearest({ x, z })?.gap ?? -1) >= margin;
        };
        if (range(px, pz) > 255 || !valid(0.04, 0.01) || !valid(2.12, 1.22)) {
          last = undefined;
          continue;
        }
        const row = [at(0.04, 0), at(0.04, h - 0.022), at(0.065, h), at(2.12, h), at(2.12, 0)];
        const index = positions.length / 3;
        for (const [i, p] of row.entries()) {
          positions.push(...p);
          uvs.push([0.07, 0.004, 0.014, 0.998, 0.955][i], (offset + u * length) / 3);
        }
        if (last !== undefined) {
          for (let j = 0; j < 4; j++) {
            const p = last + j, q = index + j;
            indices.push(p, p + 1, q, q, p + 1, q + 1);
          }
        }
        last = index;
      }
    }
  }
  function finish() {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const mesh = new T.Mesh(geometry, new T.MeshLambertMaterial({ map: pavingMap(winter), side: T.DoubleSide }));
    mesh.name = 'Kesslerplatz sidewalks';
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
  return { build, finish };
}

// Arrow coordinates are local to the driver's view. The top of the texture
// points along the road in the direction of travel.
function arrow(right) {
  return drawTexture(128, 384, ctx => {
    ctx.fillStyle = '#eeeade';
    ctx.beginPath();
    const points = right
      ? [[34,377],[54,377],[54,127],[61,100],[78,86],[78,131],[121,70],[78,8],[78,53],[52,72],[34,112]]
      : [[54,377],[74,377],[74,145],[100,175],[64,8],[28,175],[54,145]];
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.fill();
  });
}

function ironwork() {
  return drawTexture(160, 160, ctx => {
    ctx.fillStyle = '#474748';
    ctx.fillRect(0, 0, 160, 160);
    for (const [radius, color] of [[79,'#1f2122'],[75,'#83827e'],[71,'#303233'],[66,'#56595a']]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(80, 80, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.clip();
    ctx.translate(80, 80);
    ctx.rotate(Math.PI / 4);
    for (let j = -70; j < 70; j += 10) for (let i = -70; i < 70; i += 10) {
      ctx.fillStyle = '#2f3132';
      ctx.fillRect(i, j, 7, 7);
      ctx.fillStyle = '#818485';
      ctx.fillRect(i, j, 6, 2);
    }
  });
}

function place(scene, name, geometry, material, instances, cast = false) {
  if (!instances.length) return;
  const mesh = addProps(scene, geometry, material, instances, cast);
  mesh.name = name;
  // Warm both cut-out arrow decals even when the menu camera faces backwards.
  if (name === 'Turn arrows') mesh.frustumCulled = false;
  const color = new T.Color();
  instances.forEach((item, i) => mesh.setColorAt(i, color.set(item[7] ?? 0xffffff)));
}

export function addStreets(scene, stage, winter) {
  const first = scene.children.length;
  const paint = [], through = [], right = [], drains = [], tracks = [];
  const poles = [], fittings = [], lights = [], lenses = [], distant = [];
  const curbs = sidewalks(scene, stage, winter);
  const crossings = new Set();
  const tray = new T.PlaneGeometry().rotateX(-Math.PI / 2);
  const cube = new T.BoxGeometry();
  const pole = new T.CylinderGeometry(0.78, 1, 1, 7, 1, true);
  const metal = new T.MeshLambertMaterial();
  const roadPaint = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  const tram = stage.data.rails.filter(track => track.some(([x,z]) => range(x,z) < 220));
  const nearTrack = (x,z) => tram.some(track => track.some(([a,b],i) => {
    if (!i) return false;
    const [u,v] = track[i-1], dx = a-u, dz = b-v;
    const t = T.MathUtils.clamp(((x-u)*dx+(z-v)*dz)/Math.max(1e-8, dx*dx+dz*dz), 0, 1);
    return Math.hypot(u+dx*t-x,v+dz*t-z) < 1.55;
  }));
  for (const track of stage.data.rails) {
    const gauge = tram.includes(track) ? 0.53 : 0.6;
    for (let i = 1; i < track.length; i++) {
      const [x,z] = track[i-1], [a,b] = track[i];
      const dx = a-x, dz = b-z, len = Math.hypot(dx,dz);
      if (len < 0.05) continue;
      for (const sign of [-gauge,gauge]) {
        tracks.push([(x+a)/2+dz*sign/len,0.01,(z+b)/2-dx*sign/len,0.098,1,len,Math.atan2(dx,dz),0x969797]);
      }
    }
  }
  walkRoads(stage, (entry, offset) => {
    const { segment, start, end } = entry;
    const { x,z,dx,dz,length,road } = segment;
    const near = range(x + dx/2,z + dz/2) < 255 + length/2;
    const radius = road.width / 2;
    const theta = Math.atan2(dx,dz), tx = dx/length, tz = dz/length;
    const local = (t,d,h) => [x + tx*t - tz*d, h, z + tz*t + tx*d];
    const stripe = (at,side,width,len,color) =>
      paint.push([...local(at,side,0.009),width,1,len,theta,color]);
    if (near) curbs.build(entry,offset);
    for (const [node,t] of [[start,0],[end,length]]) {
      if (!node.crossing || crossings.has(node)) continue;
      crossings.add(node);
      const bars = Math.floor(road.width / 0.95);
      for (let i = 0; i < bars; i++) stripe(t, (i - (bars-1)/2)*0.95, 0.47, 3.55, YELLOW);
    }
    // Keep paint out of crossings and junction mouths.
    const setback = n => n.crossing ? 2.2 : n.from.length + n.to.length > 2 ? 4.2 : 0;
    const low = setback(start), high = length - setback(end);
    function dashed(side, repeat, len, width, color) {
      for (let t = -(offset % repeat); t < high; t += repeat) {
        const a = Math.max(t,low), b = Math.min(t+len,high);
        if (b-a > 0.015) stripe((a+b)/2,side,width,b-a,color);
      }
    }
    const cycleLane = near && road.name === 'Badenerstrasse';
    if (road.stripe) {
      const lanes = Math.max(2, Math.round(road.width / 3.55));
      for (let i = 1; i < lanes; i++) {
        dashed((road.width - (cycleLane ? 1.16 : 0)) * i / lanes - radius, 7.5, 3, 0.13, WHITE);
      }
    }
    if (cycleLane) dashed(radius-1.16, 3, 1.1, 0.105, YELLOW);
    if (near && high>low && road.stripe) {
      for (const s of [-1,1]) stripe((low+high)/2,s*(radius-0.19),0.095,high-low,WHITE);
    }
    if (near && length > 16 && length < 80) drains.push([...local(8,radius-0.64,0.008),0.68,1,0.68,theta]);
    // The divided approach eastbound towards the Kesslerstrasse junction has
    // an advisory cycle lane, a through lane and a right turn (OSM 383292797).
    if (road.id === 383292797) {
      for (const sx of [-696, -679]) {
        if (x > sx || x+dx <= sx) continue;
        const t = (sx-x)/tx;
        through.push([...local(t,-2.06,0.01),1.46,1,4.4,theta+Math.PI]);
        right.push([...local(t,0.85,0.01),1.46,1,4.4,theta+Math.PI]);
      }
    }
    const spacing = near ? 32 : 53;
    for (let t = (11 - offset % spacing + spacing) % spacing; t < length; t += spacing) {
      const d = radius + 1.57;
      const [px,,pz] = local(t,d,0);
      if ((stage.nearest({x:px,z:pz})?.gap ?? 0) < 1.28) continue;
      // Leave room for the two night bus signs and the signal head at the junction.
      if (near && [[-702,-51],[-708,-80],[-671,-45]].some(([a,b]) => Math.hypot(px-a,pz-b) < 5)) continue;
      if (near && nearTrack(px,pz)) continue;
      if (near && stage.data.trees.some(([x,z]) => Math.hypot(x-px,z-pz)<2)) continue;
      const y = road.stripe ? 7.75 : 5.8;
      if (!near) {
        distant.push([px,y/2,pz,0.113,y,0.113,theta,METAL], [...local(t,d-.89,y),1.89,.113,.23,theta,METAL]);
        continue;
      }
      poles.push([px,y/2,pz,.079,y,.079,0,METAL], [px,.38,pz,.131,.75,.131,0,0x40464a]);
      fittings.push([...local(t,d-.86,y),1.91,.078,.086,theta,METAL],
        [...local(t,d-1.86,y),.89,.132,.35,theta,0x454c51]);
      lights.push([...local(t,d-1.86,y-.073),.74,.023,.29,theta,0xd6e4e4]);
    }
  });
  curbs.finish();
  // OSM vehicle signal nodes. Heads face incoming traffic and stay green on
  // this closed free-drive map. Positions are shifted from lane to sidewalk.
  const signals = [
    [-670.03,-48.58], [-649.65,-34.06], [-620.99,-63.44],
    [-828.8,-93.84], [-786.34,-100.41], [-805.69,-122.94,-1],
  ];
  for (const [x,z,direction = 1] of signals) {
    const hit = stage.nearest({x,z});
    if (!hit || hit.gap > 0) continue;
    const { segment,px,pz } = hit;
    const { road,length } = segment;
    const dx = segment.dx * direction, dz = segment.dz * direction;
    const theta = Math.atan2(dx,dz), d = road.width/2+.56;
    const sx = px-dz/length*d, sz=pz+dx/length*d;
    poles.push([sx,1.7,sz,.073,3.4,.073,0,METAL]);
    fittings.push([sx,3.08,sz,.45,1.23,.25,theta,0x282d33]);
    for (let i=0;i<3;i++) {
      const y=3.44-i*.36;
      fittings.push([sx-dx/length*.22,y+.139,sz-dz/length*.22,.328,.04,.23,theta,0x202325]);
      lenses.push([sx-dx/length*.13,y,sz-dz/length*.13,1,1,1,theta,i===2?0x38ef87:0x0e1617]);
    }
    const lanes = road.name === 'Badenerstrasse' ? 1 : road.stripe ? 2/3 : 1/2;
    const offset = road.width * (1-lanes)/2;
    paint.push([px-(dx+dz*offset)/length,0.009,pz-(dz-dx*offset)/length,road.width*lanes-.45,1,.36,theta,WHITE]);
  }
  const [w,d] = stage.data.bounds;
  for (const sign of [-1,1]) {
    distant.push([0,.55,sign*d,w*2,1.1,.55,0,0xc84332],[sign*w,.55,0,.55,1.1,d*2,0,0xc84332]);
  }
  place(scene,'Road markings',tray,new T.MeshLambertMaterial(roadPaint),paint);
  place(scene,'Tram and railway rails',tray,new T.MeshLambertMaterial(roadPaint),tracks);
  place(scene,'Manhole covers',new T.CircleGeometry(.5,20).rotateX(-Math.PI/2),new T.MeshLambertMaterial({...roadPaint,map:ironwork()}),drains);
  for (const items of [through,right]) place(scene,'Turn arrows',tray,
    new T.MeshLambertMaterial({...roadPaint,map:arrow(items===right),alphaTest:.4}),items);
  place(scene,'Lamp columns',pole,metal,poles,true);
  place(scene,'Light fixtures',cube,metal,fittings,true);
  const unlit = new T.MeshBasicMaterial();
  place(scene,'LEDs',cube,unlit,lights);
  place(scene,'Signals',new T.CircleGeometry(.115,12).rotateY(Math.PI),unlit,lenses);
  // Two crossed planes keep the far field legible without drawing six faces
  // for every streetlight on the entire map.
  const cross = new T.BufferGeometry();
  cross.setAttribute('position',new T.Float32BufferAttribute([
    -.5,-.5,0, .5,-.5,0, .5,.5,0, -.5,.5,0,
    0,-.5,-.5, 0,-.5,.5, 0,.5,.5, 0,.5,-.5,
  ],3));
  cross.setIndex([0,1,2,0,2,3,4,5,6,4,6,7]);
  place(scene,'Map edge and distant lamps',cross,new T.MeshBasicMaterial({side:T.DoubleSide}),distant);
  const updates=scene.children.slice(first)
    .filter(mesh=>mesh.isInstancedMesh && mesh.count>100)
    .map(streetLod);
  return (position,profile)=>{
    for(const update of updates)update(position,profile);
  };
}
