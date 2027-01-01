import { roadTexture, groundRandom } from './ground.js';
import * as T from 'three/webgpu';
import { assetUrl } from '../assets.js';
import { drawTexture } from './world.js';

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
    for (const track of rails) stroke(ctx, track, '#b6aea6', 1.35);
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
function pavement({segments, x: cx, z: cz}, material) {
  const positions = [], uvs = [];
  function vertex(x, z) {
    positions.push(x - cx, 0.003, z - cz);
    // Whole repetitions are dropped: small numbers keep the texture sharp far from the origin.
    uvs.push(x / 7 - Math.floor(cx / 7), z / 8 - Math.floor(cz / 8));
  }
  for (const {x, z, dx, dz, length, road} of segments) {
    const r = road.width / 2;
    const nx = dz * r / length, nz = -dx * r / length;
    for (const [u,v] of [[0,-1],[1,-1],[1,1],[0,-1],[1,1],[0,1]]) {
      vertex(x + u*dx + v*nx, z + u*dz + v*nz);
    }
    for (let j = 0; j < 10; j++) {
      const a = Math.PI*j/5, b = Math.PI*(j+1)/5;
      vertex(x,z);
      vertex(x + Math.cos(a)*r, z + Math.sin(a)*r);
      vertex(x + Math.cos(b)*r, z + Math.sin(b)*r);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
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

function windows() {
  const map = drawTexture(512,512,(ctx) => {
    ctx.fillStyle='#eeeae0';
    ctx.fillRect(0,0,512,512);
    for(let j=0;j<4;j++) {
      ctx.fillStyle='#c7c6c2';
      ctx.fillRect(0,j*128,512,3);
      for(let i=0;i<4;i++) {
        const x=i*128+22,z=j*128+18;
        ctx.fillStyle='#676a6c';
        ctx.fillRect(x-3,z-3,90,83);
        const glass=ctx.createLinearGradient(x,z,x,z+75);
        glass.addColorStop(0,'#a4b6bf');
        glass.addColorStop(0.6,'#445c70');
        glass.addColorStop(1,'#233142');
        ctx.fillStyle=glass;
        ctx.fillRect(x,z,84,76);
        ctx.fillStyle='#d9d9d4';
        ctx.fillRect(x+54,z,3,76);
        ctx.fillRect(x-7,z+76,98,6);
        ctx.fillStyle='#24202855';
        ctx.fillRect(x-7,z+82,98,4);
        const length = ((i*5+j*7)%6)*10;
        ctx.fillStyle='#b4b3ac';
        for(let k=0;k<length;k+=4)ctx.fillRect(x,z+k,84,3);
      }
    }
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  return map;
}

// All facades share a texture, with UV repetition based on actual wall length.
function blocks({buildings, x: cx, z: cz}, winter, [facade, roofing]) {
  const positions=[], colors=[], uvs=[], roofs=[], roofColors=[];
  const palette=[0xd6c7ad,0xb69981,0xedeae1,0xa2a8af,0xb9bdad,0xe8dbc8,0xc7aca3];
  for(const [id,height,points] of buildings) {
    const color=new T.Color(palette[id%palette.length]);
    const roof=new T.Color(winter?0xe4eaf0:id%4===0?0x875142:0x656669);
    const shape = points.map(([x,z])=>new T.Vector2(x,z));
    for(const tri of T.ShapeUtils.triangulateShape(shape,[])) for(const index of tri){
      roofs.push(shape[index].x-cx,height,shape[index].y-cz);
      roofColors.push(roof.r,roof.g,roof.b);
    }
    const sign = T.ShapeUtils.isClockWise(shape) ? 1 : -1;
    for(let j=0;j<points.length;j++) {
      const [x,z]=points[j], [a,b]=points[(j+1)%points.length];
      const len=Math.hypot(a-x,b-z);
      if(len<0.01) continue;
      const sun=0.54+0.51*Math.max(0,sign*((b-z)*0.9-(a-x)*0.42)/len);
      const m = Math.max(1,Math.round(len/3.35))/4, n=Math.max(1,Math.round(height/3.2))/4;
      for (const [u,v] of [[0,0],[0,1],[1,0],[1,0],[0,1],[1,1]]) {
        positions.push((u?a:x)-cx,v*height,(u?b:z)-cz);
        uvs.push(u*m,v*n);
        const shade=sun*(v?1:0.68);
        colors.push(color.r*shade,color.g*shade,color.b*shade);
      }
    }
  }
  return [[positions,colors,facade],[roofs,roofColors,roofing]].map(([p,c,material]) => {
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(c,3));
    if(material.map) geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
    return new T.Mesh(geometry,material);
  });
}

// One mesh for all small boxes of a cell. Flat ones only need their top.
const SIDES=[[1,2,6,5],[2,3,7,6],[3,0,4,7],[0,1,5,4]];
function boxes(groups, cx, cz, material) {
  const positions=[], colors=[], index=[];
  const color=new T.Color();
  for(const [instances,shade] of groups) {
    color.setHex(shade);
    for(const [x,y,z,w,h,d,angle=0] of instances) {
      const first=positions.length/3, flat=h<0.05;
      const c=Math.cos(angle), s=Math.sin(angle);
      for(const v of flat?[1]:[-1,1]) for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
        const u=a*w/2, t=b*d/2;
        positions.push(x+u*c+t*s-cx,y+v*h/2,z-u*s+t*c-cz);
        colors.push(color.r,color.g,color.b);
      }
      const faces=flat?[[0,1,2,3]]:[[4,5,6,7],...SIDES];
      for(const [a,b,e,f] of faces) index.push(first+a,first+e,first+b,first+a,first+f,first+e);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(index);
  return new T.Mesh(geometry,material);
}

function streetFurniture({segments, tracks, x: cx, z: cz, left, top}, stage, material) {
  const poles=[],arms=[],lines=[],zebra=[],rails=[],barriers=[];
  for (const {x,z,dx,dz,length,road,index} of segments) {
    const angle=Math.atan2(dx,dz);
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
      poles.push([px,3.6,pz,0.105,7.2,0.105]);
      arms.push([px-dz*0.83/length,7.17,pz+dx*0.83/length,1.86,0.12,0.33,angle]);
    }
  }
  for (const [[x,z],[a,b]] of tracks) {
    const dx=a-x,dz=b-z,len=Math.hypot(dx,dz);
    if(len<0.05)continue;
    for(const sign of [-0.6,0.6]) rails.push([(x+a)/2+dz*sign/len,0.01,(z+b)/2-dx*sign/len,0.105,0.006,len,Math.atan2(dx,dz)]);
  }
  const {area}=stage;
  const inside=(x,z)=>x>=left&&x<left+CELL&&z>=top&&z<top+CELL;
  for(const z of [area.top,area.bottom]) for(let x=Math.max(left,area.left);x<Math.min(left+CELL,area.right);x+=6)
    if(inside(x,Math.min(z,area.bottom-1))) barriers.push([x+3,0.55,z,5.94,1.1,0.55]);
  for(const x of [area.left,area.right]) for(let z=Math.max(top,area.top);z<Math.min(top+CELL,area.bottom);z+=6)
    if(inside(Math.min(x,area.right-1),z)) barriers.push([x,0.55,z+3,0.55,1.1,5.94]);
  return boxes([[lines,0xfff8d9],[zebra,0xf6c641],[poles,0x444a50],[arms,0x73787e],[rails,0xb7bac1],[barriers,0xc84332]],cx,cz,material);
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
function cellIndex(stage) {
  const cells=new Map();
  const at=(u,v)=>{
    const id=u*1000+v;
    if(!cells.has(id)) cells.set(id,{id,left:u*CELL,top:v*CELL,x:(u+.5)*CELL,z:(v+.5)*CELL,
      roads:[],shades:[],rails:[],water:[],green:[],groundTrees:[],segments:[],buildings:[],trees:[],tracks:[]});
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
  cover(data.rails,'rails',same,3);
  cover(data.water??[],'water',same,0);
  cover(data.green??[],'green',same,0);
  cover(data.trees.map(([x,z])=>[[x,z]]),'groundTrees',same,8);
  const own=(x,z)=>at(Math.floor(x/CELL),Math.floor(z/CELL));
  for(const segment of stage.segments) own(segment.x+segment.dx/2,segment.z+segment.dz/2).segments.push(segment);
  for(const building of data.buildings) own(...building[2][0]).buildings.push(building);
  data.trees.forEach(([x,z],i)=>own(x,z).trees.push([x,z,i]));
  for(const track of data.rails) for(let i=1;i<track.length;i++) own(...track[i]).tracks.push([track[i-1],track[i]]);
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
    color: winter ? 0x636879 : 0x797a7e, side: T.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  const walls=[windows(),null].map(map=>new T.MeshBasicMaterial({map,vertexColors:true,side:T.DoubleSide}));
  const paint=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  const leaves=new T.MeshBasicMaterial({map:pine,alphaTest:0.44,side:T.DoubleSide});
  const floor=new T.PlaneGeometry(CELL,CELL).rotateX(-Math.PI/2);
  // One step per frame keeps the picture smooth while new quarters appear.
  const steps=[
    (cell)=>new T.Mesh(floor,new T.MeshBasicMaterial({map:streetAtlas({...cell,buildings:cell.shades,trees:cell.groundTrees.map(([p])=>p)},winter)})),
    (cell)=>pavement(cell,asphalt),
    (cell)=>blocks(cell,winter,walls),
    (cell)=>streetFurniture(cell,stage,paint),
    (cell)=>(cell.grove=grove(cell,stage,leaves)),
  ];
  const cells=cellIndex(stage);
  const grow=(cell)=>{
    if(!cell.group) {
      cell.group=new T.Group();
      cell.group.position.set(cell.x,0,cell.z);
      cell.step=0;
      scene.add(cell.group);
    }
    const parts=[steps[cell.step++](cell)].flat();
    for(const part of parts) {
      if(part.geometry.attributes.position.count) cell.group.add(part);
      else part.geometry.dispose();
    }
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
  let seen=null;
  const stream=({x,z},profile)=>{
    const view=profile.density<0.5?430:580;
    // After a jump everything around has to be there at once.
    const jumped=!seen||Math.hypot(x-seen.x,z-seen.z)>200;
    seen={x,z};
    let next=null;
    for(const cell of cells) {
      const gap=Math.hypot(Math.max(0,Math.abs(x-cell.x)-CELL/2),Math.max(0,Math.abs(z-cell.z)-CELL/2));
      if(gap>view+150) {
        if(cell.group) drop(cell);
        continue;
      }
      if(cell.grove) cell.grove.geometry.setDrawRange(0,12*Math.round(cell.grove.geometry.index.count*profile.density/12));
      if(gap>view||(cell.group&&cell.step===steps.length)) continue;
      if(jumped||gap<40) while(!cell.group||cell.step<steps.length) grow(cell);
      else if(!next||gap<next.gap) next={cell,gap};
    }
    if(next) grow(next.cell);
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
