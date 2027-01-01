import * as T from 'three/webgpu';
import { drawTexture, addProps } from './world.js';
import { groundRandom } from './ground.js';

// Illustrative planting plan inside the pedestrian area, in local metres.
export const planting = [
  [-691,-41], [-676,-36], [-683,-23], [-698,-32],
  [-727,-52], [-753,-54], [-755,-43], [-670,-28],
];

export function addSquare(scene, winter) {
  const stone=drawTexture(512,512,ctx=>{
    const random=groundRandom(3954);
    ctx.fillStyle=winter?'#a6a9ab':'#837d73';
    ctx.fillRect(0,0,512,512);
    for(let row=0;row<16;row++) for(let col=-1;col<8;col++){
      const x=col*64+32*(row%2), y=row*32;
      const l=Math.floor(random()*20)+(winter?188:160);
      ctx.fillStyle=winter?`rgb(${l},${l+5},${l+9})`:`rgb(${l+7},${l+3},${l-4})`;
      ctx.fillRect(x+1,y+1,63,31);
      ctx.fillStyle='#ffffff50';
      ctx.fillRect(x+1,y+1,63,1);
    }
    for(let i=0;i<65000;i++){
      ctx.fillStyle=random()<.5?'#231b1426':'#ffffff42';
      ctx.fillRect(random()*512, random()*512,1.7,1.7);
    }
  });
  stone.wrapS=stone.wrapT=T.RepeatWrapping;
  const border=[[-776,-73],[-745,-63],[-718,-55],[-688,-48],[-670,-44],
    [-659,-41],[-659,-29],[-667,-22],[-690,-5],[-711,6],[-777,19]];
  const shape=border.map(([x,z])=>new T.Vector2(x,z));
  const floor=new T.BufferGeometry();
  floor.setAttribute('position',new T.Float32BufferAttribute(border.flatMap(([x,z])=>[x,.008,z]),3));
  floor.setAttribute('uv',new T.Float32BufferAttribute(border.flatMap(([x,z])=>[(x+.23*z)/5,(z-.23*x)/5]),2));
  floor.setIndex(T.ShapeUtils.triangulateShape(shape,[]).flat().reverse());
  floor.computeVertexNormals();
  const square=new T.Mesh(floor,new T.MeshLambertMaterial({map:stone}));
  square.name='Kesslerplatz paving';
  square.receiveShadow=true;
  scene.add(square);

  const slabs=[], slats=[], metal=[], soil=[];
  for(const [x,z] of planting){
    const piece=(list,u,v,y,w,h,d)=>list.push([x+.974*u-.226*v,y,z+.226*u+.974*v,w,h,d,-.228]);
    piece(soil,0,0,.158,3.14,.31,1.64);
    for(const side of [-1,1]){
      piece(slabs,side*1.69,0,.21,.24,.42,2.1);
      piece(slabs,0,side*.94,.21,3.14,.42,.24);
      piece(metal,side*1.08,-1.16,.22,.09,.44,.45);
    }
    for(let i=0;i<5;i++)piece(slats,0,-.88-i*.114,.456,2.85,.07,.102);
  }
  const box=new T.BoxGeometry();
  for(const [instances,color] of [[slabs,0xb8b5ad],[metal,0x353b42],[slats,0x985634],[soil,winter?0xd6dee5:0x4e6137]]){
    addProps(scene,box,color,instances).name='Planters and seating';
  }
}

// The 2025 roof survey predates completion. Preserve the stepped footprint
// and interpret the published design as four floors over a retail arcade.
export function squareGlazing() {
  const texture=drawTexture(1024,1024,ctx=>{
    const random=groundRandom(741);
    for(let j=0;j<4;j++)for(let i=0;i<4;i++){
      const x=i*256,y=j*256;
      ctx.fillStyle='#625d54';
      ctx.fillRect(x,y,256,256);
      ctx.fillStyle='#a39182';
      ctx.fillRect(x+3,y+2,250,65);
      for(let k=0;k<3;k++){
        const a=x+7+k*82;
        const g=ctx.createLinearGradient(a,y+65,a+34,y+248);
        g.addColorStop(0,'#243748');
        g.addColorStop(.17,'#7996ac');
        g.addColorStop(.58,j<2?'#b6c8d1':'#74848a');
        g.addColorStop(.6,'#536471');
        g.addColorStop(1,'#26323c');
        ctx.fillStyle=g;
        ctx.fillRect(a,y+73,77,177);
        const shade=random()**3*168;
        for(let v=0;v<shade;v+=4){
          ctx.fillStyle='#a69c91';
          ctx.fillRect(a,y+73+v,77,3);
        }
        ctx.fillStyle='#ffffff30';
        ctx.fillRect(a+1,y+73,5,178);
      }
      ctx.fillStyle='#3e454a';
      ctx.fillRect(x,y,15,256);
      ctx.fillStyle='#e0e0db';
      ctx.fillRect(x+245,y,11,256);
    }
  });
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  return texture;
}

export function arcadeSign(){
  return drawTexture(2048,128,ctx=>{
    ctx.fillStyle='#646d73';
    ctx.fillRect(0,0,2048,128);
    ctx.fillStyle='#989ea3';
    ctx.fillRect(0,0,2048,7);
    ctx.textAlign='center';
    ctx.shadowBlur=4;
    ctx.shadowOffsetY=6;
    ctx.shadowColor='#111926';
    for(const [label,x,color,font] of [['DENNER',707,'#f24237','italic 900'],['MIGROS',1375,'#ff9e29','900']]){
      ctx.fillStyle=color;
      ctx.font=font+' 104px sans-serif';
      ctx.fillText(label,x,101);
    }
  });
}
