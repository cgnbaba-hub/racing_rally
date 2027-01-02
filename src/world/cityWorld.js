import { carShade } from './carShade.js';
import { cityLight } from './cityLight.js';
import { roadTexture, groundRandom } from './ground.js';
import * as T from 'three/webgpu';
import { drawTexture } from './world.js';
import { BAYS, ROWS, SHOP_ROW, LOBBY_ROW, WORKSHOP_ROW, cityFacadeAtlas as windows, facadeV, roofUV } from './cityFacade.js';
import { placeStops, stopFurniture, onTrack } from './cityStops.js';
import { FOOTWAY_UV, STREET_SURFACES, streetFurnitureAtlas } from './streetAtlas.js';
import {
  paintUrbanTreeAtlas, paintUrbanTreeShadows, urbanTreeAppearance, urbanTreeUv,
  URBAN_TREE_ATLAS_HEIGHT, URBAN_TREE_ATLAS_WIDTH,
} from './urbanTrees.js';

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
    paintUrbanTreeShadows(ctx, trees, winter);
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
    // Overlapping sunlit caps and broad blue-grey bases. Wrap every puff at
    // the panorama seam. This is painted once into the existing sky texture.
    const cloud = groundRandom(8904);
    for(let bank=0;bank<24;bank++) {
      const cx = cloud()*2048, cy = 55+cloud()*255;
      const scale = (1.35-cy/340)*(.55+cloud());
      for(let puff=0;puff<38;puff++) {
        const k = 2*cloud()-1;
        const r = (18+cloud()*65)*(1-.54*k*k)*scale;
        const x = cx+170*k*scale, y = cy-r*cloud()*.65;
        const squash = .35+cloud()*.38;
        for(const wrap of [-2048,0,2048]) {
          if (x+wrap+r<0 || x+wrap-r>2048) continue;
          ctx.save();
          ctx.translate(x+wrap,y);
          ctx.scale(r,r*squash);
          const haze = ctx.createRadialGradient(0,0,0,0,0,1);
          const rgb = y<cy-11*scale ? '255,250,241' : '198,211,225';
          haze.addColorStop(0,'rgba('+rgb+',.27)');
          haze.addColorStop(.68,'rgba('+rgb+',.14)');
          haze.addColorStop(1,'rgba('+rgb+',0)');
          ctx.fillStyle=haze;
          ctx.fillRect(-1,-1,2,2);
          ctx.restore();
        }
      }
    }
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

// Shallow hipped roofs fit the smaller, nearly rectangular footprints. They
// keep the mapped wall line and use the same indexed batch as the façades.
function hipRoof(shape, clockwise) {
  if (shape.length !== 4) return;
  const ring = clockwise ? shape : [shape[0],shape[3],shape[2],shape[1]];
  const rotate = ring[0].distanceToSquared(ring[1]) < ring[1].distanceToSquared(ring[2]);
  const [a,b,c,d] = rotate ? [ring[1],ring[2],ring[3],ring[0]] : ring;
  const length = a.distanceTo(b), width = a.distanceTo(d);
  if (width < 6 || length > 38) return;
  if (Math.abs(length - c.distanceTo(d)) > 0.7 || Math.abs(width - b.distanceTo(c)) > 0.7) return;
  if (Math.abs((b.x-a.x)*(d.x-a.x) + (b.y-a.y)*(d.y-a.y)) > length*width*0.13) return;
  const left = a.clone().lerp(d, 0.5), right = b.clone().lerp(c, 0.5);
  const inset = Math.min(0.40, width*0.44/length);
  return {
    rise: Math.min(2.35,width*0.17),
    ring: [a,b,c,d],
    ridge: [left.clone().lerp(right,inset), right.lerp(left,inset)],
  };
}

function frontRow(stage, row, x, z, nx, nz, len) {
  if (!stage || row === undefined || len < 6) return;
  const hit = stage.nearest({x,z});
  if (!hit || hit.gap < -1 || hit.gap > 14 || (hit.px - x)*nx + (hit.pz - z)*nz < 2) return;
  const {road} = hit.segment;
  if ((road.name && road.width >= 5.3) || road.walk) return row;
}

export function cityBlocks({buildings, x: cx, z: cz}, winter, facade, stage) {
  const positions = [], colors = [], normals = [], uvs = [], indices = [];
  const palette = [0xefe2ce,0xe1d0ba,0xf2ede4,0xcbd2d2,0xded5c9,0xe0dfcc,0xe9cdc3,0xcdd5c7,0xbfb9ac];
  const roofPalette = [0xf2e4d6,0xe1e5e6,0xe2ded4,0xe8e2d6];
  const widthByStyle = [3.55,3.25,3.95,3.95,4.1];
  const color = new T.Color();
  const tint = shade => colors.push(Math.round(color.r*shade),Math.round(color.g*shade),Math.round(color.b*shade));
  const sideLight = (x,z) => 163 + 92*Math.max(0,-0.88*x-0.44*z);
  for (const [id,height,points] of buildings) {
    const shape = points.map(([x,z]) => new T.Vector2(x,z));
    const clockwise = T.ShapeUtils.isClockWise(shape);
    const levels = Math.max(1,Math.round(height/3.2));
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of shape) {
      minX = Math.min(minX,p.x); maxX = Math.max(maxX,p.x);
      minZ = Math.min(minZ,p.y); maxZ = Math.max(maxZ,p.y);
    }
    const width = Math.max(1,maxX-minX), depth = Math.max(1,maxZ-minZ);
    const span = Math.max(width,depth);
    const style = levels >= 7 || span > 70 ? (levels <= 3 ? 4 : 3) : id % 5;
    const hip = height >= 3 && levels <= 5 && (style === 0 || style === 1) ? hipRoof(shape,clockwise) : undefined;
    const eave = hip ? height - hip.rise*0.36 : height;
    const roofStyle = hip ? (id % 4 ? 0 : 1) : (style === 3 || style === 4) && id % 4 === 0 ? 1 : 2 + id % 2;
    color.setHex(winter ? 0xf8f9ff : roofPalette[roofStyle]);
    const roofVertex = (p, y, nx, ny, nz, shade) => {
      positions.push(p.x-cx,y,p.y-cz);
      normals.push(nx,ny,nz);
      uvs.push(...roofUV(roofStyle,(p.x-minX)/width,(p.y-minZ)/depth));
      tint(shade);
    };
    if (hip) {
      const [a,b,c,d] = hip.ring, [r,s] = hip.ridge;
      const top = eave + hip.rise;
      for (const [p,q,t,k] of [[a,b,s,r],[b,c,s],[c,d,r,s],[d,a,r]]) {
        const first = positions.length/3;
        const dx = q.x-p.x, dz = q.y-p.y;
        const nx = -dz*hip.rise, ny = dz*(t.x-p.x)-dx*(t.y-p.y), nz = dx*hip.rise;
        const n = Math.hypot(nx,ny,nz);
        const shade = 199 + 56*Math.max(0,(-0.88*nx + 0.60*ny - 0.44*nz)/n);
        roofVertex(p,eave,nx/n,ny/n,nz/n,shade);
        roofVertex(q,eave,nx/n,ny/n,nz/n,shade);
        roofVertex(t,top,nx/n,ny/n,nz/n,shade);
        indices.push(first,first+1,first+2);
        if (k) {
          roofVertex(k,top,nx/n,ny/n,nz/n,shade);
          indices.push(first,first+2,first+3);
        }
      }
    } else {
      const roof = T.ShapeUtils.triangulateShape(shape, []);
      const first = positions.length/3;
      for (const p of shape) roofVertex(p,eave,0,1,0,255);
      for (const [a,b,c] of roof) indices.push(first+a,first+c,first+b);
    }
    color.setHex(palette[id % palette.length]);
    const row = style * ROWS;
    let ground;
    if (span >= 8) {
      if (style === 0 || (style === 1 && id % 3 === 0)) ground = SHOP_ROW;
      if (style === 3 || (style === 2 && id % 3 === 0)) ground = LOBBY_ROW;
      if (style === 4 && levels <= 3) ground = WORKSHOP_ROW;
    }
    for (let j = 0; j < shape.length; j++) {
      const next = (j+1) % shape.length;
      const p = shape[clockwise ? next : j];
      const q = shape[clockwise ? j : next];
      const dx = q.x-p.x, dz = q.y-p.y, len = Math.hypot(dx,dz);
      if (len < 0.01) continue;
      const nx = dz/len, nz = -dx/len;
      const sun = sideLight(nx,nz);
      const frontage = frontRow(stage,ground,(p.x+q.x)/2,(p.y+q.y)/2,nx,nz,len);
      const bays = Math.max(1,Math.round(len/widthByStyle[style]));
      const bay = (id+j*3) % BAYS;
      // Narrow recessed corners keep the texture's piers instead of a
      // miniature window. Taller walls reuse only the residential storeys.
      const narrow = len < 1.55;
      for (let floor = 0; floor < levels;) {
        const first = positions.length/3;
        const shop = floor === 0 && frontage !== undefined;
        const count = shop ? 1 : Math.min(floor ? ROWS-1 : ROWS,levels-floor);
        const bottom = shop ? frontage : row + (floor ? 1 : 0);
        const startBay = shop ? bay - bay%2 : bay;
        for (const v of [0,count]) {
          const fraction = (floor+v)/levels;
          const y = eave*fraction;
          const t = facadeV(bottom+v,v ? -0.55 : 0.55);
          positions.push(p.x-cx,y,p.y-cz, q.x-cx,y,q.y-cz);
          normals.push(nx,0,nz, nx,0,nz);
          uvs.push(narrow ? 0.013 : (startBay+bays)/BAYS,t, narrow ? 0.004 : startBay/BAYS,t);
          const shade = sun*(0.81 + fraction*0.19);
          tint(shade);
          tint(shade);
        }
        indices.push(first,first+2,first+1,first+1,first+2,first+3);
        floor += count;
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('normal', new T.Float32BufferAttribute(normals,3));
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
  const positions=[], colors=[], index=[], uvs=[];
  const color=new T.Color();
  for(const [instances,shade] of groups) {
    color.setHex(shade);
    const top=[Math.round(color.r*255),Math.round(color.g*255),Math.round(color.b*255)];
    const base=[Math.round(color.r*146),Math.round(color.g*146),Math.round(color.b*146)];
    for(const [x,y,z,w,h,d,angle=0,tiles=0,texture] of instances) {
      const first=positions.length/3, flat=h<0.05, ribbon=w===0;
      const c=Math.cos(angle), s=Math.sin(angle);
      // The contact wire uses a single double-sided vertical ribbon.
      for(const v of flat||ribbon?[1]:[-1,1]) for(const [a,b] of CORNERS) {
        const u=a*w/2, t=b*d/2;
        positions.push(x+u*c+t*s-cx,y+(ribbon?a:v)*h/2,z-u*s+t*c-cz);
        // Most objects sample white. The same street batch also carries the
        // curb-to-pavement gradient, joints and texture along straight verges.
        if (texture) {
          const [left,bottom,right,top]=texture;
          uvs.push((ribbon?b:a)>0?right:left,(ribbon?a:-b)>0?top:bottom);
        } else if (tiles) {
          const [left,right,repeat]=FOOTWAY_UV;
          uvs.push(a*tiles>0?right:left,b*d*.5*repeat);
        } else uvs.push(.974+a*.013,.5+b*.25);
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
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  geometry.setIndex(index);
  return new T.Mesh(geometry,material);
}

export function streetFurniture({segments, tracks, stops, rails: railLines, x: cx, z: cz, left, top}, stage, material, signs) {
  const poles=[],arms=[],lights=[],wire=[],lines=[],zebra=[],rails=[],barriers=[],kerbs=[],grates=[];
  const stopGap=(x,z)=>stops.some(p=>(p.x-x)**2+(p.z-z)**2<22);
  for (const {x,z,dx,dz,length,road,index} of segments) {
    const angle=Math.atan2(dx,dz);
    // Trim at crossings and junctions. Omit the whole section if another
    // road runs across its centre. Quads join the existing markings batch.
    if (length > 14 && !road.walk) {
      for (const sign of [-1,1]) {
        const offset = sign*(road.width/2+0.11);
        const px = x+dx/2+dz*offset/length, pz = z+dz/2-dx*offset/length;
        if (stage.nearest({x:px,z:pz})?.gap < 0) continue;
        const extent = .91;
        const sx = px + sign*dz*extent/length, sz = pz - sign*dx*extent/length;
        if (stage.nearest({x:sx,z:sz})?.gap > .67) {
          kerbs.push([sx,.014,sz,2.04,.019,length-8,angle,sign]);
        } else {
          kerbs.push([px,.014,pz,.23,.019,length-8,angle]);
        }
        if (length > 30 && sign > 0) {
          grates.push([px-dz*0.37/length,0.012,pz+dx*0.37/length,0.42,0.006,0.68,angle,0,STREET_SURFACES.drain]);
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
      if (stopGap(px,pz)) continue;
      poles.push([px,3.6,pz,.098,7.2,.098]);
      arms.push([px-dz*.7/length,7.17,pz+dx*.7/length,1.52,.069,.071,angle]);
      arms.push([px-dz*1.49/length,7.17,pz+dx*1.49/length,.41,.108,.29,angle]);
      lights.push([px-dz*1.49/length,7.112,pz+dx*1.49/length,.32,.004,.215,angle]);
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
        if(!(gap>=0.7 && gap<=6) || stopGap(px,pz)) continue;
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
  return boxes([
    ...stopFurniture(stops,stage.season==='winter',signs),
    [wire,0x39404a],[kerbs,stage.season==='winter'?0xd7dee2:0xc6bfb1],[grates,0xffffff],
    [lines,0xfff8d9],[zebra,0xf6c641],[poles,0x626669],[arms,0x6f7779],[lights,0xd3d8d2],
    [rails,0xb7bac1],[barriers,0xc84332],
  ],cx,cz,material);
}

// Two views of each tree share one atlas and one mesh per cell.
export function grove({trees, x: cx, z: cz}, stage, material) {
  const positions=[], uvs=[], index=[];
  for (const [x,z] of trees) {
    if (stage.nearest({x,z})?.gap < 0.25) continue;
    const {variant,height,halfWidth,angle}=urbanTreeAppearance(x,z);
    const dx=halfWidth*Math.cos(angle), dz=halfWidth*Math.sin(angle);
    for (const [view,[a,b]] of [[dx,dz],[-dz,dx]].entries()) {
      const first=positions.length/3;
      const {u0,u1,v0,v1}=urbanTreeUv(variant,view);
      positions.push(
        x-a-cx,0,z-b-cz, x+a-cx,0,z+b-cz,
        x+a-cx,height,z+b-cz, x-a-cx,height,z-b-cz,
      );
      uvs.push(u0,v0,u1,v0,u1,v1,u0,v1);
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

export async function createCityWorld(scene, stage, season, probe, spec) {
  const winter=season==='winter';
  const sky=valleySky(winter);
  const treeAtlas=drawTexture(URBAN_TREE_ATLAS_WIDTH,URBAN_TREE_ATLAS_HEIGHT,(ctx)=>paintUrbanTreeAtlas(ctx,winter));
  const backdrop=new T.Mesh(new T.CylinderGeometry(750,750,360,100,1,true),
    new T.MeshBasicMaterial({map:sky,side:T.BackSide,fog:false,depthWrite:false}));
  scene.background=new T.Color(0x67a0cf);
  scene.fog=new T.FogExp2(winter?0xc7d4e1:0xc3d4df,0.0044);
  // Hides the gap below cells that are still being built.
  const ground=new T.Mesh(new T.PlaneGeometry(1700,1700),new T.MeshBasicMaterial({color:winter?0xd9e2eb:0x819261}));
  ground.rotation.x=-Math.PI/2;
  scene.add(ground,backdrop);
  const asphalt=new T.MeshBasicMaterial({
    map: roadTexture(winter ? 'wet' : 'dry', winter, false),
    color: winter ? 0x636879 : 0x797a7e,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  const followSun=cityLight(scene,probe,winter,asphalt);
  const walls=new T.MeshBasicMaterial({map:windows(winter),vertexColors:true});
  const cells=cellIndex(stage);
  const {texture:footway,signs}=streetFurnitureAtlas(cells.flatMap(cell=>cell.stops),winter);
  footway.wrapT=T.RepeatWrapping;
  footway.anisotropy=1;
  const paint=new T.MeshBasicMaterial({map:footway,vertexColors:true,side:T.DoubleSide,alphaTest:.4,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  const leaves=new T.MeshBasicMaterial({map:treeAtlas,alphaTest:0.44,side:T.DoubleSide});
  const floor=new T.PlaneGeometry(CELL,CELL).rotateX(-Math.PI/2);
  // One step per frame keeps the picture smooth while new quarters appear.
  const steps=[
    (cell)=>new T.Mesh(floor,new T.MeshBasicMaterial({map:streetAtlas({...cell,buildings:cell.shades,trees:cell.groundTrees.map(([p])=>p)},winter)})),
    (cell)=>(cell.pavement=cityPavement(cell,asphalt)),
    (cell)=>cityBlocks(cell,winter,walls,stage),
    (cell)=>streetFurniture(cell,stage,paint,signs),
    (cell)=>(cell.grove=grove(cell,stage,leaves)),
  ];
  const grow=(cell,profile)=>{
    if(!cell.group) {
      cell.group=new T.Group();
      cell.group.position.set(cell.x,0,cell.z);
      cell.step=0;
      scene.add(cell.group);
    }
    const part=steps[cell.step++](cell);
    if (part===cell.pavement) followSun.configure(part,profile);
    part.castShadow = part.material===walls || part.material===leaves || part.material===paint;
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
    cell.group=cell.grove=cell.pavement=null;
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
      if(densityChanged && cell.pavement) followSun.configure(cell.pavement,profile);
      if(densityChanged && cell.grove) cell.grove.geometry.setDrawRange(0,12*Math.round(cell.grove.geometry.index.count*profile.density/12));
      if(gap>view**2||(cell.group&&cell.step===steps.length)) continue;
      if(jumped||gap<40**2) while(!cell.group||cell.step<steps.length) grow(cell,profile);
      else if(!next||gap<next.gap) next={cell,gap};
    }
    pending = !!next;
    if(next) grow(next.cell,profile);
  };
  const shade=carShade(spec);
  scene.add(shade);
  return (position,heading,surface,camera,profile)=>{
    backdrop.position.copy(camera.position).y+=124;
    shade.position.set(position.x,0.014,position.z);
    shade.rotation.y=heading;
    ground.position.set(position.x,-0.5,position.z);
    followSun(position,profile);
    stream(position,profile);
  };
}
