import { cityLod } from './cityLod.js';
import { squareGlazing, arcadeSign } from './citySquare.js';
import * as T from 'three/webgpu';
import { drawTexture } from './world.js';
import { groundRandom } from './ground.js';

// Window bays and shutters line up with the projecting sills and balcony slabs.
// One repeating wall texture serves both the near and distant blocks.
function facadeMap() {
  const map = drawTexture(1024, 1024, ctx => {
    const random = groundRandom(826);
    ctx.fillStyle = '#ece9e0';
    ctx.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      ctx.save();
      ctx.translate(i * 256, j * 256);
      const light = random();
      const reveal = ctx.createLinearGradient(0, 35, 0, 200);
      reveal.addColorStop(0, '#615d55');
      reveal.addColorStop(.18, '#928c81');
      reveal.addColorStop(1, '#bab3aa');
      ctx.fillStyle = reveal;
      ctx.fillRect(41, 36, 174, 160);
      ctx.fillStyle = '#e6e4df';
      ctx.fillRect(49, 45, 158, 150);
      const glass = ctx.createLinearGradient(0, 48, 0, 198);
      glass.addColorStop(0, light < .4 ? '#7591a6' : '#516978');
      glass.addColorStop(.39, '#576b76');
      glass.addColorStop(.42, '#374953');
      glass.addColorStop(1, '#202d38');
      ctx.fillStyle = glass;
      ctx.fillRect(53, 49, 150, 142);
      for (let k = 0; k < 10; k++) {
        ctx.fillStyle = k % 2 ? '#03121536' : '#b8bfba2a';
        ctx.fillRect(54 + k * 14, 68 + random() * 47, 13, 68);
      }
      ctx.fillStyle = '#c4c5b9';
      ctx.fillRect(139, 48, 6, 144);
      if (random() > .58) ctx.fillRect(53, 82, 150, 4);
      const shutter = light < .21 ? 144 : random() * 46;
      for (let v = 0; v < shutter; v += 4) {
        ctx.fillStyle = i % 2 ? '#9c9d98' : '#ababa3';
        ctx.fillRect(48, 43 + v, 161, 3);
        ctx.fillStyle = '#66675f';
        ctx.fillRect(48, 46 + v, 161, 1);
      }
      const occlusion = ctx.createLinearGradient(0, 198, 0, 232);
      occlusion.addColorStop(0, '#12121268');
      occlusion.addColorStop(1, '#11111100');
      ctx.fillStyle = occlusion;
      ctx.fillRect(39, 198, 183, 34);
      ctx.fillStyle = '#fffdf5';
      ctx.fillRect(37, 192, 182, 6);
      ctx.restore();
    }
    for (let i = 0; i < 59000; i++) {
      ctx.fillStyle = random() < .5 ? '#160f0612' : '#fff9ec19';
      ctx.fillRect(random() * 1024, random() * 1024, 2, 2);
    }
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  return map;
}

// Ground-floor uses taken from OSM near the stop. Display lettering is original.
const shops = [
  [114025830,-649,4,'SAN GENNARO','#88372c'],
  [114025169,-603,-27,'ATELIER','#34414a'],
  [114025713,-612,-81,'HAIR  &  NAIL','#253c46'],
  [114025259,-596,-134,'SABOR','#1f6252'],
];
function storefronts() {
  return drawTexture(1024,1024,ctx => {
    const random = groundRandom(203);
    for (let i=0; i<8; i++) {
      const [, , , label, tone] = shops[i] ?? [0,0,0,'',i===6?'#484b50':'#5b5147'];
      const y = i * 128;
      ctx.fillStyle = tone;
      ctx.fillRect(0,y,1024,128);
      ctx.fillStyle = '#fffaf1';
      ctx.font = 'bold 27px sans-serif';
      ctx.textAlign = 'center';
      ctx.save();
      ctx.translate(512,y+27);
      ctx.scale(1.6,1);
      ctx.fillText(label,0,0);
      ctx.restore();
      for (let j=0; j<10; j++) {
        const x = 102*j;
        const g = ctx.createLinearGradient(x,y+36,x+22,y+127);
        g.addColorStop(0,'#24313b');
        g.addColorStop(.5,'#394e56');
        g.addColorStop(1,'#19242e');
        ctx.fillStyle = g;
        ctx.fillRect(x,y+35,104,93);
        ctx.fillStyle = '#ffe6ae';
        ctx.fillRect(x+26,y+42,59,2);
        ctx.fillStyle = '#ffffff23';
        ctx.fillRect(x+1,y+48,32,79);
        ctx.fillStyle = '#191d21';
        ctx.fillRect(x,y+35,5,93);
        if (j%4!==1) for(let k=0;k<3;k++) {
          ctx.fillStyle='#a19172';
          ctx.fillRect(x+17,y+86+k*12,75,1);
          for(let l=0;l<8;l++){
            ctx.fillStyle=['#c2aa77','#935341','#c9c4b8','#5e7a7e'][Math.floor(random()*4)];
            ctx.fillRect(x+18+l*9,y+79+k*12,6,7);
          }
        }
      }
    }
  });
}

// Bake many small architectural pieces into a handful of indexed buffers.
function batch() {
  const positions=[], colors=[], indices=[], uv=[];
  function vertex(p, color, x, y) {
    positions.push(...p);
    colors.push(color.r,color.g,color.b);
    uv.push(x,y);
  }
  return {
    triangle(a,b,c,color){
      const i=positions.length/3;
      for (const p of [a,b,c]) vertex(p,color,(p[0]+1030)/652,1-(p[2]+382)/652);
      indices.push(i,i+1,i+2);
    },
    quad(a,b,c,d,color,x=0,y=0,w=1,h=1) {
      const i=positions.length/3;
      vertex(a,color,x,y);
      vertex(b,color,x+w,y);
      vertex(c,color,x+w,y+h);
      vertex(d,color,x,y+h);
      indices.push(i,i+1,i+2,i,i+2,i+3);
    },
    build(scene,name,map,lit=true) {
      if (!indices.length) return;
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      if (map) g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      g.setIndex(indices);
      if (lit) g.computeVertexNormals();
      const Material=lit?T.MeshLambertMaterial:T.MeshBasicMaterial;
      const mesh=new T.Mesh(g,new Material({map,vertexColors:true,side:T.DoubleSide}));
      mesh.name=name;
      mesh.castShadow=mesh.receiveShadow=lit;
      scene.add(mesh);
      return mesh;
    },
  };
}

const palettes=[0xf5eada,0xeccfae,0xe9e8dd,0xdbc4b3,0xf7f5f0,0xd5cdc3,0xdadad0,0xd4b69d];
const distance=([x,z])=>Math.hypot(x+704,z+56);
const trim=new T.Color(0xbab9af), dark=new T.Color(0x444749), white=new T.Color(0xffffff);
const rail=new T.Color(0x65747b), shadow=new T.Color(0x746f68);
const cap=new T.Color(0x686865);
const brick=new T.Color(0xb57855);

function surveyRoof(data,tiles,parts,winter) {
  const [h,points,indices]=data;
  const boundary=new Map();
  for (let i=0;i<indices.length;i+=3) {
    const a=indices[i],b=indices[i+1],c=indices[i+2];
    tiles.triangle(points[a],points[b],points[c],white);
    for (const [u,v] of [[a,b],[b,c],[c,a]]) {
      const key=Math.min(u,v)*points.length+Math.max(u,v);
      if(!boundary.delete(key))boundary.set(key,[u,v]);
    }
  }
  for(const [u,v] of boundary.values()){
    const a=points[u], b=points[v];
    parts.quad([a[0],h-.07,a[2]],[b[0],h-.07,b[2]],b,a,
      Math.max(a[1],b[1])-h>.56 ? trim : winter ? white : cap);
  }
}

function extrude(parts,p) {
  // Open-backed boxes avoid invisible faces against the wall.
  return function ledge(x,y,w,height,depth,color,offset=0) {
    const a=p(x,y,depth), b=p(x+w,y,depth), c=p(x+w,y+height,depth), d=p(x,y+height,depth);
    const e=p(x,y,offset), f=p(x+w,y,offset), g=p(x+w,y+height,offset), j=p(x,y+height,offset);
    parts.quad(a,b,c,d,color);
    parts.quad(d,c,g,j,color);
    parts.quad(e,a,d,j,color);
    parts.quad(b,f,g,c,color);
    parts.quad(e,f,b,a,shadow);
  };
}

function arcade(parts,glass,sign,[x,z],[a,b]) {
  const L=Math.hypot(a-x,b-z), dx=(a-x)/L, dz=(b-z)/L;
  const p=(u,y,d)=>[x+dx*u+dz*d,y,z+dz*u-dx*d];
  const ledge=extrude(parts,p);
  ledge(0,3.6,L,1.27,1.2,dark,-1.25);
  sign.quad(p(L,3.6,1.21),p(0,3.6,1.21),p(0,4.87,1.21),p(L,4.87,1.21),white);
  // Continuous glazed frontage below the folded upper storeys.
  for(let i=0;i<2;i++){
    const u=L*i/2, v=u+L/2;
    glass.quad(p(u,.09,.43),p(v,.09,.43),p(v,3.65,.43),p(u,3.65,.43),white,0,.002,1,.088);
    const door=u+L/4;
    ledge(door-1.19,2.69,2.38,.12,.5,dark);
    for (const edge of [-1.19,0,1.13])ledge(door+edge,0,.06,2.71,.51,rail);
  }
  ledge(0,0,L,.13,.49,shadow);
  for(let i=0;i<=5;i++)ledge(i*(L-.32)/5,0,.32,3.6,.94,trim,.54);
}

function steppedWall(parts,glass,windows,p,L,h,index) {
  const ledge=extrude(parts,p);
  const n=Math.max(1,Math.round(L/3.94));
  const bay=L/n;
  if(L>1.7){
    glass.quad(p(0,.1),p(L,.1),p(L,4.8),p(0,4.8),white,0,.002,Math.min(1,L/12),.088);
    windows.quad(p(0,4.8),p(L,4.8),p(L,h),p(0,h),white,index%4/4,0,n/4);
    for(let i=0;i<n;i++){
      ledge(i*bay,0,.28,h,.28,trim);
      ledge(i*bay+.54*bay,4.8,.15,h-4.8,.125,trim);
      for(let j=1;j<=3;j++)ledge(i*bay,4.8+j*(h-4.8)/4,bay,.105,.115,shadow);
    }
  } else ledge(0,0,L,h,.02,trim);
  ledge(0,3.6,L,1.2,.19,rail);
  ledge(0,h-.1,L,.12,.13,shadow);
  ledge(0,0,L,.18,.16,dark);
}

function details(parts, glass, wall) {
  const {point:p, length:L, h, bays, floors, shop, id, commercial, street}=wall;
  const bay=L/bays, rise=h/floors;
  const ledge=extrude(parts,p);
  ledge(0,.01,L,.37,.045,shadow);
  ledge(0,h-.19,L,.2,.18,trim);
  if (commercial) {
    const y=rise-.08;
    const row=shop<0?6+id%2:shop;
    const cover=Math.min(1,L/9);
    glass.quad(p(0,.24,.056),p(L,.24,.056),p(L,y,.056),p(0,y,.056),white,
      .5+cover*.496,1-(row+1)/8+.002,-cover*.992,.121);
    ledge(0,y,L,.13,.6,trim);
    ledge(0,.16,.16,y-.16,.14,dark);
    ledge(L-.16,.16,.16,y-.16,.14,dark);
    if(L>4)ledge(L*.43,.18,1.36,.1,.42,trim);
  }
  if(!street || L<2.3) return;
  const balcony=L>7 && id%3!==0 && !commercial;
  for(let j=+commercial;j<floors;j++){
    const y=j*rise+rise*.22;
    for(let i=0;i<bays;i++){
      const x=i*bay;
      if(balcony && j>0 && i%3===1) {
        const w=bay*.94;
        ledge(x,y-.52,w,.17,1.16,trim);
        ledge(x,y-.35,w,.68,1.14,rail,1.075);
        ledge(x,y+.45,w,.042,1.16,dark,1.1);
        for(const u of [0,w/2,w-.045])ledge(x+u,y-.36,.045,.84,1.15,dark,1.09);
        for(const u of [0,w-.05])ledge(x+u,y-.36,.05,.84,1.14,trim);
      } else {
        ledge(x+bay*.144,y,bay*.71,.078,.162,trim);
        ledge(x+bay*.16,y+.61*rise,bay*.68,.082,.093,shadow);
        for(const u of [.16,.827])ledge(x+bay*u,y+.06,.055,.58*rise,.09,trim);
      }
    }
  }
  if (!commercial && L>7) {
    const x=.5*bay;
    ledge(x-.78,.11,1.56,2.39,.16,dark);
    ledge(x-.57,.15,1.14,2.22,.19,rail);
    ledge(x-.45,.86,.91,1.29,.21,dark);
    ledge(x-.92,2.52,1.84,.11,1.02,trim);
    ledge(x-.99,.04,1.98,.14,.47,trim);
  }
}

export function addBuildings(scene,stage,winter,roofs,photo) {
  const signboard=batch(), stepped=batch();
  const walls=batch(), far=batch(), tops=batch(), tiles=batch(), edges=batch(), parts=batch(), shopsBatch=batch();
  for(const [id,estimate,points] of stage.data.buildings) {
    const landmark=id===114025674;
    const data=landmark?null:roofs[id], h=landmark?17.5:data?.[0]??estimate;
    if(landmark)arcade(parts,shopsBatch,signboard,points[18],points[28]);
    const shape=points.map(([x,z])=>new T.Vector2(x,z));
    const sign=T.ShapeUtils.isClockWise(shape)?-1:1;
    const near=points.some(p=>distance(p)<125);
    const base=new T.Color(palettes[id%palettes.length]);
    const floors=Math.max(1,Math.round(h/3.18));
    const roofColor=winter?white:id%4===0?brick:cap;
    for(const tri of T.ShapeUtils.triangulateShape(shape,[])) {
      tops.triangle(...tri.map(i=>[points[i][0],h,points[i][1]]),roofColor);
    }
    if(data)surveyRoof(data,tiles,edges,winter);
    for(let i=0;i<points.length;i++){
      let [x,z]=points[i], [a,b]=points[(i+1)%points.length];
      if(sign<0)[x,z,a,b]=[a,b,x,z];
      const length=Math.hypot(a-x,b-z);
      if(length<.04)continue;
      const dx=(a-x)/length, dz=(b-z)/length;
      // Exterior is on the right of each positively wound ground footprint.
      const p=(u,y,d=0)=>[x+u*dx+dz*d,y,z+u*dz-dx*d];
      if(landmark){
        steppedWall(parts,shopsBatch,stepped,p,length,h,i);
        continue;
      }
      const bays=Math.max(1,Math.round(length/3.32));
      const color=base.clone();
      const mid=p(length/2,0);
      const detailed=near && length>1;
      if(!data&&!near) color.multiplyScalar(.53+.47*Math.max(0,-.865*dz+.5*dx));
      (data||near?walls:far).quad(p(0,0),p(length,0),p(length,h),p(0,h),color,0,0,bays/4,floors/4);
      if(!detailed)continue;
      const shop=shops.findIndex(([building,sx,sz])=>building===id &&
        Math.hypot(sx-mid[0],sz-mid[2])<length*.5+4 && length>3.3);
      const commercial=shop>=0;
      const street=Math.hypot(mid[0]+704,mid[2]+56)<91 &&
        (stage.nearest({x:mid[0],z:mid[2]})?.gap??99)<32;
      details(parts,shopsBatch,{point:p,length,h,bays,floors,shop,id,commercial,street});
    }
  }
  stepped.build(scene,'Kesslerplatz stepped facade',squareGlazing());
  signboard.build(scene,'Shopping arcade',arcadeSign());
  const map=facadeMap();
  const blocks=cityLod(far.build(scene,'Distant facades',map,false));
  walls.build(scene,'Kesslerplatz facades',map);
  const decks=cityLod(tops.build(scene,'Roof decks',null,false));
  tiles.build(scene,'Survey roofs',winter?null:photo);
  edges.build(scene,'Roof returns',null);
  const fixtures=parts.build(scene,'Window surrounds and balconies',null);
  const detail=cityLod(fixtures,true);
  const retail=shopsBatch.build(scene,'Storefronts',storefronts());
  return (position,profile)=>{
    blocks(position,profile);
    decks(position,profile);
    detail(position,profile);
    const visible=Math.hypot(position.x+704,position.z+56)<profile.distance*.65+105;
    fixtures.visible=retail.visible=visible;
  };
}
