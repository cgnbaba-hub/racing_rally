import { roadTexture, groundRandom } from './ground.js';
import * as T from 'three/webgpu';
import { assetUrl } from '../assets.js';
import { drawTexture, addProps } from './world.js';

function stroke(ctx, points, color, width) {
  ctx.beginPath();
  for (const [x,z] of points) ctx.lineTo(x,z);
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

// An orthographic street atlas keeps intersections seamless in both directions.
function streetAtlas({bounds: [w,d], roads, buildings, trees, rails}, winter) {
  return drawTexture(3360, 2720, (ctx) => {
    ctx.scale(1.6, 1.6);
    ctx.translate(w,d);
    ctx.fillStyle = winter ? '#d9e2eb' : '#819261';
    ctx.fillRect(-w,-d,2*w,2*d);
    ctx.lineCap = ctx.lineJoin = 'round';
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
function pavement(scene, stage, winter) {
  const positions = [], uvs = [];
  function vertex(x, z) {
    positions.push(x, 0.003, z);
    uvs.push(x / 7, z / 8);
  }
  for (const {x, z, dx, dz, length, road} of stage.segments) {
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
  const material = new T.MeshBasicMaterial({
    map: roadTexture(winter ? 'wet' : 'dry', winter, false),
    color: winter ? 0x636879 : 0x797a7e, side: T.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  scene.add(new T.Mesh(geometry,material));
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
function blocks(scene, stage, winter) {
  const positions=[], colors=[], uvs=[], roofs=[], roofColors=[];
  const palette=[0xd6c7ad,0xb69981,0xedeae1,0xa2a8af,0xb9bdad,0xe8dbc8,0xc7aca3];
  for(const [id,height,points] of stage.data.buildings) {
    const color=new T.Color(palette[id%palette.length]);
    const roof=new T.Color(winter?0xe4eaf0:id%4===0?0x875142:0x656669);
    const shape = points.map(([x,z])=>new T.Vector2(x,z));
    for(const tri of T.ShapeUtils.triangulateShape(shape,[])) for(const index of tri){
      roofs.push(shape[index].x,height,shape[index].y);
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
        positions.push(u?a:x,v*height,u?b:z);
        uvs.push(u*m,v*n);
        const shade=sun*(v?1:0.68);
        colors.push(color.r*shade,color.g*shade,color.b*shade);
      }
    }
  }
  for(const [p,c,map] of [[positions,colors,windows()],[roofs,roofColors,null]]) {
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(c,3));
    if(map) geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
    scene.add(new T.Mesh(geometry,new T.MeshBasicMaterial({map,vertexColors:true,side:T.DoubleSide})));
  }
}

function streetFurniture(scene,stage) {
  const poles=[],arms=[],lines=[],zebra=[],rails=[],barriers=[];
  for (const {x,z,dx,dz,length,road,index} of stage.segments) {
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
  for (const track of stage.data.rails) for(let i=1;i<track.length;i++){
    const [x,z]=track[i-1], [a,b]=track[i], dx=a-x,dz=b-z,len=Math.hypot(dx,dz);
    if(len<0.05)continue;
    for(const sign of [-0.6,0.6]) rails.push([(x+a)/2+dz*sign/len,0.01,(z+b)/2-dx*sign/len,0.105,0.006,len,Math.atan2(dx,dz)]);
  }
  const [w,d]=stage.data.bounds;
  for(const side of [-1,1]) {
    for(let x=-w;x<w;x+=6) barriers.push([x+3,0.55,side*d,5.94,1.1,0.55]);
    for(let z=-d;z<d;z+=6) barriers.push([side*w,0.55,z+3,0.55,1.1,5.94]);
  }
  const box=new T.BoxGeometry();
  for(const [instances,color] of [[lines,0xfff8d9],[zebra,0xf6c641],[poles,0x444a50],[arms,0x73787e],[rails,0xb7bac1],[barriers,0xc84332]])
    addProps(scene,box,new T.MeshBasicMaterial({color, polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),instances,false);
}

export async function createCityWorld(scene, stage, season) {
  const winter=season==='winter';
  const { bounds:[w,d], trees }=stage.data;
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
  const ground=new T.Mesh(new T.PlaneGeometry(w*2,d*2),new T.MeshBasicMaterial({map:streetAtlas(stage.data,winter)}));
  ground.rotation.x=-Math.PI/2;
  scene.add(ground);
  pavement(scene,stage,winter);
  blocks(scene,stage,winter);
  streetFurniture(scene,stage);
  const forest=[];
  for (const [i,[x,z]] of trees.entries()) {
    if (stage.nearest({x,z})?.gap < 0.25) continue;
    const h=6+(i*37%64)*0.09;
    for(const angle of [0, Math.PI/2]) forest.push([x,h*0.47,z,h*0.64,h,1,angle]);
  }
  const branches=addProps(scene,new T.PlaneGeometry(),new T.MeshBasicMaterial({map:pine,alphaTest:0.44,side:T.DoubleSide}),forest,false);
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
    branches.count=2*Math.round(forest.length*profile.density/2);
  };
}
