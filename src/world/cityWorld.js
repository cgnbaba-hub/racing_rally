import { roadTexture, groundRandom } from './ground.js';
import * as T from 'three/webgpu';
import { assetUrl } from '../assets.js';
import { drawTexture } from './world.js';
import { placeStops, stopFurniture, onTrack } from './cityStops.js';

const CELL = 320;

function stroke(ctx, points, color, width) {
  ctx.beginPath();
  for (const [x,z] of points) ctx.lineTo(x,z);
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

// An orthographic street atlas keeps intersections seamless in both directions.
// Every cell of the city has its own picture.
function streetAtlas({left, top, roads, buildings, trees, rails, water, green}, winter) {
  return drawTexture(512, 512, (ctx) => {
    ctx.scale(512 / CELL, 512 / CELL);
    ctx.translate(-left,-top);
    ctx.fillStyle = winter ? '#d9e2eb' : '#819261';
    ctx.fillRect(left,top,CELL,CELL);
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const [areas, color] of [[green, winter ? '#e3eaf0' : '#71894f'], [water, winter ? '#5d7f94' : '#4a7f97']]) {
      ctx.fillStyle = color;
      for (const points of areas) {
        ctx.beginPath();
        for (const [x,z] of points) ctx.lineTo(x,z);
        ctx.fill();
      }
    }
    for (const [, , polygon] of buildings) {
      stroke(ctx, [...polygon,polygon[0]], winter ? '#ccd4d9' : '#a99f88', 13);
    }
    for (const track of rails) stroke(ctx, track, '#817769', 3.2);
    for (const [margin, shade] of [[5.3,'#747575'],[4.8,winter?'#c6cbd1':'#b8afa1'],[0.6,'#e0dccb'],[0,winter?'#515862':'#53555a']]) {
      for (const r of roads) stroke(ctx, r.points, shade, r.width+margin);
    }
    // Paint ballast and sleepers into the existing tile, below the steel rails.
    ctx.lineCap = 'butt';
    ctx.setLineDash([0.43, 0.88]);
    for (const track of rails) stroke(ctx, track, '#474440ad', 2.3);
    ctx.setLineDash([]);
    for (const track of rails) stroke(ctx, track, '#988c7940', 1.35);
    // Bake shadows on the ground once, including at the lowest graphics setting.
    ctx.fillStyle = '#14263d4d';
    for (const [,height,polygon] of buildings) {
      ctx.beginPath();
      for (const [x,z] of polygon) ctx.lineTo(x + height * 0.5,z + height * 0.24);
      ctx.fill();
    }
    ctx.fillStyle = '#0c243449';
    for (const [x,z] of trees) {
      ctx.beginPath();
      ctx.ellipse(x+3,z+1.5,4.2,2.7,0.45,0,Math.PI*2);
      ctx.fill();
    }
  });
}

// A repeating detail map keeps the tarmac sharp close to the camera. Project
// in world space so overlapping turns and crossroads sample the same texel.
export function cityPavement({segments, x: cx, z: cz}, material) {
  const positions = [], uvs = [], indices = [];
  // Mirrored repeats need even offsets to stay continuous across cell boundaries.
  const ox = 2*Math.floor(cx/14), oz = 2*Math.floor(cz/16);
  function vertex(x, z) {
    positions.push(x-cx, 0.003, z-cz);
    uvs.push(x/7-ox, z/8-oz);
  }
  for (const {x,z,dx,dz,length,road} of segments) {
    const r = road.width/2;
    const nx = dz*r/length, nz = -dx*r/length;
    const first = positions.length/3;
    vertex(x-nx,z-nz);
    vertex(x+dx-nx,z+dz-nz);
    vertex(x+dx+nx,z+dz+nz);
    vertex(x+nx,z+nz);
    indices.push(first,first+1,first+2, first,first+2,first+3);
    // One indexed octagon per joint. Keep only upward-facing triangles.
    const base = first+4;
    for (let j = 0; j < 8; j++) {
      const a = Math.PI*j/4;
      vertex(x + Math.cos(a)*r, z + Math.sin(a)*r);
      if (j >= 2) indices.push(base,base+j,base+j-1);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  geometry.setIndex(indices);
  return new T.Mesh(geometry,material);
}

// Hazy, low ridges around the Limmat valley. The skyline is illustrative.
function valleySky(winter) {
  const map = drawTexture(2048,512,(ctx) => {
    const gradient = ctx.createLinearGradient(0,0,0,410);
    gradient.addColorStop(0, winter ? '#749bc6' : '#3277b7');
    gradient.addColorStop(0.82, '#cfdeeb');
    gradient.addColorStop(1, '#c5d5df');
    ctx.fillStyle = gradient;
    ctx.fillRect(0,0,2048,512);
    const random = groundRandom(948);
    for(let layer=0; layer<3; layer++) {
      ctx.fillStyle=(winter?['#bccddb','#b2c1d0','#a2b4c4']:['#aabfce','#9eb3bd','#96abac'])[layer];
      ctx.beginPath();
      ctx.moveTo(0,512);
      for(let x=0;x<=2048;x++) {
        const a = Math.PI*x/1024;
        ctx.lineTo(x, 340+24*layer+16*Math.cos(5*a+layer)+7*Math.cos(12*a)+4*Math.sin(25*a)+random()*5);
      }
      ctx.lineTo(2048,512);
      ctx.fill();
    }
  });
  map.wrapS=T.RepeatWrapping;
  map.repeat.x=2;
  return map;
}

// Each strip starts at the shop floor. A whole wall, including the recessed
// windows and balcony shadows, usually fits onto a single indexed quad.
const BAYS = 8, ROWS = 6, STYLES = 4;
const BAY = 96, LEVEL = 84, ATLAS = ROWS * STYLES * LEVEL + 16;

function windows(winter) {
  const map = drawTexture(BAYS * BAY, ATLAS, ctx => {
    const random = groundRandom(39286);
    const rect = (color, x, y, w, h) => {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    };
    // The top margin is also the roof swatch.
    rect('#ffffff', 0, 0, BAYS * BAY, ATLAS);
    for (let style = 0; style < STYLES; style++) {
      for (let level = 0; level < ROWS; level++) {
        for (let bay = 0; bay < BAYS; bay++) {
          ctx.save();
          ctx.translate(bay * BAY, ATLAS - (style * ROWS + level + 1) * LEVEL);
          ctx.scale(1, LEVEL / 88);
          const shop = !level && (style === 0 || style === 2);
          const balcony = level && style === 1 && bay % 3 !== 2;
          const office = style === 3;
          const inset = shop || office ? 4 : balcony ? 9 : style === 2 ? 21 : 15;
          const top = shop ? 23 : 10;
          const bottom = shop ? 82 : balcony ? 76 : 66;
          rect(office ? '#cbd2cf' : '#f4f2ea', 0, 0, BAY, 88);
          if (style === 2 || !level) {
            for (let y = 0; y < LEVEL; y += 11) rect('#4f3c302b', 0, y, BAY, 1);
          }
          rect('#25313b45', 0, 0, BAY, office ? 5 : 2);
          rect('#fcfaf1', 0, 2, BAY, 1);
          if (!level) rect('#726f6c', 0, 75, BAY, 13);
          const w = BAY - 2 * inset;
          rect('#3d4347', inset-3, top-3, w+6, bottom-top+6);
          const pane = ctx.createLinearGradient(0, top, 0, bottom);
          pane.addColorStop(0, '#516571');
          pane.addColorStop(0.15, '#bdd6df');
          pane.addColorStop(0.44, '#7391a4');
          pane.addColorStop(0.48, '#465c69');
          pane.addColorStop(1, '#1d2c37');
          rect(pane, inset, top, w, bottom-top);
          // Broken skyline reflections, drawn once at startup.
          for (let x = inset; x < BAY-inset-7; x += 8) {
            const y = top + (bottom-top) * (0.35 + random() * 0.3);
            rect('#2237476b', x, y, 8, bottom-y);
          }
          if (!shop && random() < 0.52) {
            const depth = Math.floor(random() * 12);
            for (let y = 0; y < depth; y++) rect('#e0dcd0', inset, top+4*y, w, 3);
          }
          rect('#1727325a', inset, top, w, 5);
          rect('#1a242c70', inset, top, 4, bottom-top);
          rect('#e8e6dd', 47, top, 2, bottom-top);
          if (office || shop) rect('#2b3338', inset, top+13, w, 2);
          rect(winter ? '#f5fbff' : '#eeeae1', inset-5, bottom+1, w+10, winter ? 5 : 3);
          rect('#2626346a', inset-4, bottom+4, w+9, 4);
          if (shop) {
            const shade = ['#995234','#284a53','#2f5a53','#812d2b'][bay >> 1];
            rect('#1425368a', 0, 0, BAY, 26);
            rect(shade, 0, 3, BAY, 16);
            rect('#e8dbb8', 0, 18, BAY, 1);
            if (bay % 2 === 0) {
              ctx.fillStyle = '#fff4dc';
              ctx.font = 'bold 11px sans-serif';
              ctx.textAlign = 'center';
              ctx.fillText(['CAFÉ', 'VELO', 'MARKT', 'BÄCKEREI'][bay >> 1], 48, 15);
            } else {
              rect('#1c2935', 14, 32, 34, 53);
              rect('#5c7480', 17, 34, 28, 44);
              rect('#ebdfbe', 40, 55, 2, 12);
            }
            for (let x = 55; x < 86; x += 6) rect('#ffd18c', x, 65, 4, 5+random()*6);
          } else if (balcony) {
            rect('#26354470', 0, 51, BAY, 34);
            rect('#2c363e', 0, 47, BAY, 3);
            for (let x = 1; x < BAY; x += 6) rect('#28323a', x, 50, 2, 25);
            rect('#726e63', 0, 76, BAY, 12);
            rect('#e6e4dc', 0, 74, BAY, 7);
            if (winter) rect('#f8fbff', 0, 45, BAY, 3);
            else if (random() < 0.7) {
              rect('#5a7d41', 9, 41, 35, 9);
              rect('#9b5941', 10, 49, 33, 9);
            }
          } else if (style === 2) {
            for (const x of [0, 79]) {
              rect('#3f5a51', x, 8, 17, 59);
              for (let y = 11; y < 64; y += 4) rect('#638277', x+2, y, 13, 2);
            }
          }
          ctx.restore();
        }
      }
    }
  });
  map.wrapS = T.RepeatWrapping;
  return map;
}

export function cityBlocks({buildings, x: cx, z: cz}, winter, facade) {
  const positions = [], colors = [], uvs = [], indices = [];
  const palette = [0xe3daca,0xc8af96,0xfaf8ef,0xbec6cb,0xd4d6c6,0xf4e8d9,0xe3c8bb];
  const color = new T.Color();
  const tint = shade => colors.push(Math.round(color.r*shade),Math.round(color.g*shade),Math.round(color.b*shade));
  for (const [id,height,points] of buildings) {
    const shape = points.map(([x,z]) => new T.Vector2(x,z));
    const roof = T.ShapeUtils.triangulateShape(shape, []);
    const offset = positions.length / 3;
    color.setHex(winter ? 0xe4eaf0 : id%4===0 ? 0x875142 : 0x656669);
    for (const p of shape) {
      positions.push(p.x-cx,height,p.y-cz);
      uvs.push(0.5, 1-8/ATLAS);
      tint(255);
    }
    for (const [a,b,c] of roof) indices.push(offset+a,offset+c,offset+b);
    const clockwise = T.ShapeUtils.isClockWise(shape);
    const levels = Math.max(1,Math.round(height/3.2));
    const style = levels > ROWS ? 3 : id % STYLES;
    color.setHex(palette[id % palette.length]);
    for (let j = 0; j < shape.length; j++) {
      const next = (j+1) % shape.length;
      const [x,z] = points[clockwise ? next : j];
      const [a,b] = points[clockwise ? j : next];
      const len = Math.hypot(a-x,b-z);
      if (len < 0.01) continue;
      const sun = 154 + 101 * Math.max(0, ((a-x)*0.42-(b-z)*0.9)/len);
      const start = (id+j)%BAYS / BAYS;
      const end = start + Math.max(1,Math.round(len/3.35)) / BAYS;
      for (let floor = 0; floor < levels; floor += ROWS) {
        const first = positions.length/3;
        for (const v of [0, Math.min(ROWS,levels-floor)]) {
          const fraction = (floor+v)/levels;
          const y = height*fraction;
          const t = ((style*ROWS+v)*LEVEL + (v ? -0.5 : 0.5))/ATLAS;
          positions.push(x-cx,y,z-cz, a-cx,y,b-cz);
          uvs.push(end,t,start,t);
          const shade = sun * (0.79 + fraction*0.21);
          tint(shade);
          tint(shade);
        }
        indices.push(first,first+2,first+1,first+1,first+2,first+3);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color', new T.Uint8BufferAttribute(colors,3,true));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs,2));
  geometry.setIndex(indices);
  return new T.Mesh(geometry,facade);
}

// One mesh for all small boxes of a cell. Flat ones only need their top.
const CORNERS=[[-1,-1],[1,-1],[1,1],[-1,1]];
const QUAD=[[0,1,2,3]];
const BOX=[[4,5,6,7],[1,2,6,5],[2,3,7,6],[3,0,4,7],[0,1,5,4]];
function boxes(groups, cx, cz, material) {
  const positions=[], colors=[], index=[];
  const color=new T.Color();
  for(const [instances,shade] of groups) {
    color.setHex(shade);
    const top=[Math.round(color.r*255),Math.round(color.g*255),Math.round(color.b*255)];
    const base=[Math.round(color.r*146),Math.round(color.g*146),Math.round(color.b*146)];
    for(const [x,y,z,w,h,d,angle=0] of instances) {
      const first=positions.length/3, flat=h<0.05, ribbon=w===0;
      const c=Math.cos(angle), s=Math.sin(angle);
      // The contact wire uses a single double-sided vertical ribbon.
      for(const v of flat||ribbon?[1]:[-1,1]) for(const [a,b] of CORNERS) {
        const u=a*w/2, t=b*d/2;
        positions.push(x+u*c+t*s-cx,y+(ribbon?a:v)*h/2,z-u*s+t*c-cz);
        const rgb = v===1 ? top : base;
        colors.push(rgb[0],rgb[1],rgb[2]);
      }
      const faces=flat||ribbon?QUAD:BOX;
      for(const [a,b,e,f] of faces) index.push(first+a,first+e,first+b,first+a,first+f,first+e);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Uint8BufferAttribute(colors,3,true));
  geometry.setIndex(index);
  return new T.Mesh(geometry,material);
}

export function streetFurniture({segments, tracks, stops, rails: railLines, x: cx, z: cz, left, top}, stage, material) {
  const poles=[],arms=[],wire=[],lines=[],zebra=[],rails=[],barriers=[],kerbs=[],grates=[];
  for (const {x,z,dx,dz,length,road,index} of segments) {
    const angle=Math.atan2(dx,dz);
    // Trim at crossings and junctions. Omit the whole section if another
    // road runs across its centre. Quads join the existing markings batch.
    if (length > 14 && !road.walk) {
      for (const sign of [-1,1]) {
        const offset = sign*(road.width/2+0.11);
        const px = x+dx/2+dz*offset/length, pz = z+dz/2-dx*offset/length;
        if (stage.nearest({x:px,z:pz})?.gap < 0) continue;
        kerbs.push([px,0.018,pz,0.23,0.025,length-8,angle]);
        if (length > 30 && sign > 0) {
          grates.push([px-dz*0.37/length,0.012,pz+dx*0.37/length,0.42,0.006,0.68,angle]);
        }
      }
    }
    if(road.stripe) {
      for(let t=2;t<length;t+=7) lines.push([x+dx*t/length,0.011,z+dz*t/length,0.14,0.006,Math.min(3,length-t),angle]);
    }
    if(road.crossings.includes(index)) {
      for(let i=-road.width/2+0.5;i<road.width/2;i+=0.95) zebra.push([x+dz*i/length,0.012,z-dx*i/length,0.48,0.006,3.4,angle]);
    }
    for(let t=11;t<length;t+=36) {
      const offset=road.width/2+1.45;
      const px=x+dx*t/length+dz*offset/length,pz=z+dz*t/length-dx*offset/length;
      if(stage.nearest({x:px,z:pz})?.gap<0.75)continue;
      if (stops.some(p=>(p.x-px)**2+(p.z-pz)**2<22)) continue;
      poles.push([px,3.6,pz,0.105,7.2,0.105]);
      arms.push([px-dz*0.83/length,7.17,pz+dx*0.83/length,1.86,0.12,0.33,angle]);
    }
  }
  for (const [[x,z],[a,b]] of tracks) {
    const dx=a-x,dz=b-z,len=Math.hypot(dx,dz);
    if(len<0.05)continue;
    const s=dx/len,c=dz/len,angle=Math.atan2(dx,dz);
    wire.push([(x+a)/2,5.65,(z+b)/2,0,0.06,len,angle]);
    // Keep support masts off adjacent rails and out of the traffic lanes.
    for(let t=19;t<len;t+=48) {
      for(const side of [-2.25,2.25]) {
        const px=x+s*t+c*side,pz=z+c*t-s*side;
        const gap=stage.nearest({x:px,z:pz})?.gap;
        if(!(gap>=0.7 && gap<=6) || stops.some(p=>(p.x-px)**2+(p.z-pz)**2<22)) continue;
        if(railLines.some(line=>onTrack(line,px,pz,s,c,1.35,1.35))) continue;
        poles.push([px,3,pz,0.14,6,0.14]);
        arms.push([px-c*side/2,5.73,pz+s*side/2,2.7,0.11,0.1,angle]);
        break;
      }
    }
    for(const sign of [-0.6,0.6]) rails.push([(x+a)/2+dz*sign/len,0.01,(z+b)/2-dx*sign/len,0.105,0.006,len,Math.atan2(dx,dz)]);
  }
  const {area}=stage;
  const inside=(x,z)=>x>=left&&x<left+CELL&&z>=top&&z<top+CELL;
  for(const z of [area.top,area.bottom]) for(let x=Math.max(left,area.left);x<Math.min(left+CELL,area.right);x+=6)
    if(inside(x,Math.min(z,area.bottom-1))) barriers.push([x+3,0.55,z,5.94,1.1,0.55]);
  for(const x of [area.left,area.right]) for(let z=Math.max(top,area.top);z<Math.min(top+CELL,area.bottom);z+=6)
    if(inside(Math.min(x,area.right-1),z)) barriers.push([x,0.55,z+3,0.55,1.1,5.94]);
  return boxes([...stopFurniture(stops,stage.season==='winter'),[wire,0x39404a],[kerbs,0xd3cfc4],[grates,0x30363b],[lines,0xfff8d9],[zebra,0xf6c641],[poles,0x444a50],[arms,0x73787e],[rails,0xb7bac1],[barriers,0xc84332]],cx,cz,material);
}

// Two crossed pictures per tree.
function grove({trees, x: cx, z: cz}, stage, material) {
  const positions=[], uvs=[], index=[];
  for (const [x,z,i] of trees) {
    if (stage.nearest({x,z})?.gap < 0.25) continue;
    const h=6+(i*37%64)*0.09, w=h*0.32;
    for(const [a,b] of [[w,0],[0,w]]) {
      const first=positions.length/3;
      for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]) {
        positions.push(x+(2*u-1)*a-cx,h*(v-0.03),z+(2*u-1)*b-cz);
        uvs.push(u,v);
      }
      index.push(first,first+1,first+2,first,first+2,first+3);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  geometry.setIndex(index);
  return new T.Mesh(geometry,material);
}

// Sorts the city into cells once. Pictures of the ground also need their neighbours' edges.
export function cellIndex(stage) {
  const cells=new Map();
  const at=(u,v)=>{
    const id=u*1000+v;
    if(!cells.has(id)) cells.set(id,{id,left:u*CELL,top:v*CELL,x:(u+.5)*CELL,z:(v+.5)*CELL,
      roads:[],shades:[],rails:[],water:[],green:[],groundTrees:[],segments:[],buildings:[],trees:[],tracks:[],stops:[]});
    return cells.get(id);
  };
  const {data,area}=stage;
  for(let u=Math.floor(area.left/CELL);u<=area.right/CELL;u++) for(let v=Math.floor(area.top/CELL);v<=area.bottom/CELL;v++) at(u,v);
  const cover=(list,name,pointsOf,margin)=>{
    for(const entry of list) {
      let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
      for(const [x,z] of pointsOf(entry)) { l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,z);b=Math.max(b,z); }
      for(let u=Math.floor((l-margin)/CELL);u<=(r+margin)/CELL;u++)
        for(let v=Math.floor((t-margin)/CELL);v<=(b+margin)/CELL;v++) cells.get(u*1000+v)?.[name].push(entry);
    }
  };
  const same=(points)=>points;
  cover(data.roads,'roads',(road)=>road.points,9);
  cover(data.buildings,'shades',(building)=>building[2],22);
  cover(data.rails,'rails',same,6);
  cover(data.water??[],'water',same,0);
  cover(data.green??[],'green',same,0);
  cover(data.trees.map(([x,z])=>[[x,z]]),'groundTrees',same,8);
  const own=(x,z)=>at(Math.floor(x/CELL),Math.floor(z/CELL));
  for(const segment of stage.segments) own(segment.x+segment.dx/2,segment.z+segment.dz/2).segments.push(segment);
  for(const building of data.buildings) own(...building[2][0]).buildings.push(building);
  data.trees.forEach(([x,z],i)=>own(x,z).trees.push([x,z,i]));
  for(const track of data.rails) for(let i=1;i<track.length;i++) own(...track[i]).tracks.push([track[i-1],track[i]]);
  placeStops(stage,own);
  return [...cells.values()];
}

export async function createCityWorld(scene, stage, season) {
  const winter=season==='winter';
  const sky=valleySky(winter);
  const pine=await new T.TextureLoader().loadAsync(assetUrl('/test/pine'+(winter?'':'-summer')+'.webp'));
  pine.colorSpace=T.SRGBColorSpace;
  const backdrop=new T.Mesh(new T.CylinderGeometry(750,750,360,100,1,true),
    new T.MeshBasicMaterial({map:sky,side:T.BackSide,fog:false,depthWrite:false}));
  scene.background=new T.Color(0x67a0cf);
  scene.fog=new T.FogExp2(winter?0xc7d4e1:0xc3d4df,0.0044);
  const sun=new T.DirectionalLight(0xffefda,2.25);
  sun.position.set(-24,36,-12);
  scene.add(backdrop,sun,new T.HemisphereLight(0xeaf3ff,0x9d9a9b,1.84));
  // Hides the gap below cells that are still being built.
  const ground=new T.Mesh(new T.PlaneGeometry(1700,1700),new T.MeshBasicMaterial({color:winter?0xd9e2eb:0x819261}));
  ground.rotation.x=-Math.PI/2;
  scene.add(ground);
  const asphalt=new T.MeshBasicMaterial({
    map: roadTexture(winter ? 'wet' : 'dry', winter, false),
    color: winter ? 0x636879 : 0x797a7e,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  const walls=new T.MeshBasicMaterial({map:windows(winter),vertexColors:true});
  const paint=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  const leaves=new T.MeshBasicMaterial({map:pine,alphaTest:0.44,side:T.DoubleSide});
  const floor=new T.PlaneGeometry(CELL,CELL).rotateX(-Math.PI/2);
  // One step per frame keeps the picture smooth while new quarters appear.
  const steps=[
    (cell)=>new T.Mesh(floor,new T.MeshBasicMaterial({map:streetAtlas({...cell,buildings:cell.shades,trees:cell.groundTrees.map(([p])=>p)},winter)})),
    (cell)=>cityPavement(cell,asphalt),
    (cell)=>cityBlocks(cell,winter,walls),
    (cell)=>streetFurniture(cell,stage,paint),
    (cell)=>(cell.grove=grove(cell,stage,leaves)),
  ];
  const cells=cellIndex(stage);
  const grow=(cell,profile)=>{
    if(!cell.group) {
      cell.group=new T.Group();
      cell.group.position.set(cell.x,0,cell.z);
      cell.step=0;
      scene.add(cell.group);
    }
    const part=steps[cell.step++](cell);
    if (part===cell.grove) part.geometry.setDrawRange(0,12*Math.round(part.geometry.index.count*profile.density/12));
    if(part.geometry.attributes.position.count) cell.group.add(part);
    else part.geometry.dispose();
  };
  const drop=(cell)=>{
    scene.remove(cell.group);
    for(const part of cell.group.children) {
      if(part.geometry===floor) {
        part.material.map.dispose();
        part.material.dispose();
      } else part.geometry.dispose();
    }
    cell.group=cell.grove=null;
  };
  let seen=null, pending=false;
  const stream=({x,z},profile)=>{
    const view=profile.density<0.5?430:580;
    // After a jump everything around has to be there at once.
    const travel = seen ? (x-seen.x)**2 + (z-seen.z)**2 : Infinity;
    if (!pending && travel < 4 && seen.density === profile.density) return;
    const jumped = travel > 200**2;
    const densityChanged = seen?.density !== profile.density;
    seen = {x,z,density:profile.density};
    let next=null;
    for(const cell of cells) {
      const gap=Math.max(0,Math.abs(x-cell.x)-CELL/2)**2 + Math.max(0,Math.abs(z-cell.z)-CELL/2)**2;
      if(gap>(view+150)**2) {
        if(cell.group) drop(cell);
        continue;
      }
      if(densityChanged && cell.grove) cell.grove.geometry.setDrawRange(0,12*Math.round(cell.grove.geometry.index.count*profile.density/12));
      if(gap>view**2||(cell.group&&cell.step===steps.length)) continue;
      if(jumped||gap<40**2) while(!cell.group||cell.step<steps.length) grow(cell,profile);
      else if(!next||gap<next.gap) next={cell,gap};
    }
    pending = !!next;
    if(next) grow(next.cell,profile);
  };
  const shadow=drawTexture(128,256,ctx=>{
    ctx.filter='blur(8px)';
    ctx.fillStyle='#0c1423';
    ctx.fillRect(20,22,90,214);
  });
  const shade=new T.Mesh(new T.PlaneGeometry(2.9,5.6),new T.MeshBasicMaterial({map:shadow,transparent:true,opacity:0.82,depthWrite:false}));
  shade.rotation.order='YXZ';
  shade.rotation.x=-Math.PI/2;
  scene.add(shade);
  return (position,heading,surface,camera,profile)=>{
    backdrop.position.copy(camera.position).y+=124;
    shade.position.set(position.x,0.014,position.z);
    shade.rotation.y=heading;
    ground.position.set(position.x,-0.5,position.z);
    stream(position,profile);
  };
}
