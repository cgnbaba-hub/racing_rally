import { cityLod } from './cityLod.js';
import { roadTexture, groundRandom } from './ground.js';
import * as T from 'three/webgpu';
import { assetUrl } from '../assets.js';
import { drawTexture } from './world.js';
import { loadStageFile } from './stageWorld.js';
import { addSquare } from './citySquare.js';
import { addBuildings } from './cityBuildings.js';
import { addCityTrees } from './cityTrees.js';
import { addTransit } from './cityTransit.js';
import { addStreets } from './cityStreet.js';

function stroke(ctx, points, color, width) {
  ctx.beginPath();
  for (const [x,z] of points) ctx.lineTo(x,z);
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

// An orthographic street atlas keeps intersections seamless in both directions.
function streetAtlas({bounds: [w,d], roads, buildings, trees, rails}, winter, aerial) {
  return drawTexture(3360, 2720, (ctx) => {
    ctx.scale(1.6, 1.6);
    ctx.translate(w,d);
    ctx.fillStyle = winter ? '#d9e2eb' : '#819261';
    ctx.fillRect(-w,-d,2*w,2*d);
    // Blend the georeferenced gardens, yards and parkland into the distant map.
    ctx.globalAlpha = winter ? .09 : .39;
    ctx.drawImage(aerial.image, -1030, -382, 652, 652);
    ctx.globalAlpha = 1;
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const [, , polygon] of buildings) {
      stroke(ctx, [...polygon,polygon[0]], winter ? '#ccd4d9' : '#a6a39b', 4.2);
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
  geometry.computeVertexNormals();
  const material = new T.MeshStandardMaterial({
    roughness: winter ? .48 : .89,
    map: roadTexture(winter ? 'wet' : 'dry', winter, false),
    color: winter ? 0x666b77 : 0x868584, side: T.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  const road = new T.Mesh(geometry,material);
  road.receiveShadow = true;
  scene.add(road);
  return cityLod(road);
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
    // Multi-scale haze along the valley horizon.
    for(let i=0;i<52;i++) {
      const cx=random()*2048, cy=60+random()*210;
      ctx.save();
      ctx.translate(cx,cy);
      ctx.scale(2.7,1);
      for(let j=0;j<12;j++) {
        const x=(random()-.5)*87, y=(random()-.5)*26, r=7+random()*29;
        const g=ctx.createRadialGradient(x,y,1,x,y,r);
        g.addColorStop(0,'#fffaf32c');
        g.addColorStop(1,'#fcfeff00');
        ctx.fillStyle=g;
        ctx.fillRect(x-r,y-r,2*r,2*r);
      }
      ctx.restore();
    }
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

// A local sky and skyline probe for vehicle paint, shelter glass and wet roads.
// Its horizon stays fixed in world space as the camera turns.
function cityProbe(winter) {
  const data = new Uint16Array(256*128*4);
  const direction = new T.Vector3(), sun = new T.Vector3(-45,55,-26).normalize();
  const sky = new T.Color(winter ? 0xa6c0d8 : 0x5a9ddc), horizon = new T.Color(0xe3ecf0);
  const color = new T.Color();
  for (let i=0; i<256; i++) {
    const a=(i/256-.5)*2*Math.PI;
    const wall=.08+.32*(.5+.5*Math.sin(Math.floor(i/12)*35));
    for (let j=0; j<128; j++) {
      const h=(j/128-.5)*Math.PI;
      direction.set(Math.cos(a)*Math.cos(h),Math.sin(h),Math.sin(a)*Math.cos(h));
      const facing=Math.max(0,direction.dot(sun));
      if(h<0) color.setHex(winter?0x939ca7:0x565859);
      else if(h<wall) color.setHex(i%5<3 && j%3===0?0x506273:0xaca797);
      else color.copy(horizon).lerp(sky,Math.sqrt(direction.y));
      const highlight=64*facing**2800+1.4*facing**25;
      data.set([color.r+highlight,color.g+highlight*.93,color.b+highlight*.81,1].map(T.DataUtils.toHalfFloat),4*(j*256+i));
    }
  }
  const map=new T.DataTexture(data,256,128,T.RGBAFormat,T.HalfFloatType);
  map.mapping=T.EquirectangularReflectionMapping;
  map.colorSpace=T.LinearSRGBColorSpace;
  map.needsUpdate=true;
  return map;
}

export async function createCityWorld(scene, stage, season) {
  const winter=season==='winter';
  const { bounds:[w,d] }=stage.data;
  const [photo, roofs] = await Promise.all([
    new T.TextureLoader().loadAsync(assetUrl('/stage/kesslerplatz.jpg')),
    loadStageFile('kesslerplatz.json').then(response=>response.json()),
  ]);
  photo.colorSpace=T.SRGBColorSpace;
  photo.anisotropy=4;
  const backdrop=new T.Mesh(new T.CylinderGeometry(750,750,430,100,1,true),
    new T.MeshBasicMaterial({map:valleySky(winter),side:T.BackSide,fog:false,depthWrite:false}));
  scene.background=new T.Color(0x67a0cf);
  scene.fog=new T.FogExp2(winter?0xc7d4e1:0xc3d4df,winter?.0044:.0035);
  const probe=cityProbe(winter);
  scene.environmentIntensity=.32;
  const sun=new T.DirectionalLight(winter?0xfff1e3:0xffefd8,winter?2.05:2.55);
  Object.assign(sun.shadow.camera,{left:-49,right:49,top:49,bottom:-49,near:.5,far:158});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias=.038;
  sun.shadow.bias=-.00026;
  const sky=new T.HemisphereLight(0xe8f3ff,winter?0xa2acb8:0x958772,1.69);
  scene.add(backdrop,sun,sun.target,sky);
  const ground=new T.Mesh(new T.PlaneGeometry(w*2,d*2),new T.MeshLambertMaterial({map:streetAtlas(stage.data,winter,photo)}));
  ground.rotation.x=-Math.PI/2;
  ground.receiveShadow=true;
  scene.add(ground);
  const roads=pavement(scene,stage,winter);
  const buildings=addBuildings(scene,stage,winter,roofs,photo);
  addSquare(scene,winter);
  const streets=addStreets(scene,stage,winter);
  addTransit(scene,stage,winter);
  const trees=addCityTrees(scene,stage,winter);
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
    backdrop.position.copy(camera.position).y+=145;
    shade.position.set(position.x,0.014,position.z);
    shade.rotation.y=heading;
    scene.environment=profile.post?probe:null;
    sun.castShadow=profile.shadowSize>0;
    if(sun.castShadow){
      // r188 ShadowNode resizes its own render target from mapSize.
      sun.shadow.mapSize.setScalar(profile.shadowSize);
      const step=98/profile.shadowSize;
      const x=Math.round(position.x/step)*step, z=Math.round(position.z/step)*step;
      sun.target.position.set(x,0,z);
      sun.position.set(x-45,55,z-26);
    } else {
      sun.target.position.set(0,0,0);
      sun.position.set(-45,55,-26);
    }
    streets(position,profile);
    roads(position,profile);
    trees(position,profile);
    buildings(position,profile);
  };
}
