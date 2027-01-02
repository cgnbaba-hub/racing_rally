import { groundRandom } from './ground.js';
import { drawTexture } from './world.js';

const WIDTH=2048, HEIGHT=1024;
const PAVING_TILE=128;
const TILE_SCALE_Y=.65;
export const FOOTWAY_UV=[2/WIDTH,242/WIDTH,PAVING_TILE/HEIGHT];

function region(x,y,w,h) {
  // Keep the sample inside its own tile when magnified.
  return [(x+1)/WIDTH,1-(y+h-1)/HEIGHT,(x+w-1)/WIDTH,1-(y+1)/HEIGHT];
}

const tiles={
  glass:[256,0,240,192],
  poster:[512,0,192,280],
  timetable:[720,0,192,280],
  roof:[928,0,256,240],
  ceiling:[1200,0,224,240],
  edge:[1440,0,448,48],
  pavers:[256,296,320,200],
  tactile:[592,296,128,200],
  drain:[736,296,96,112],
  bin:[848,296,96,144],
  wood:[960,296,224,112],
  shadow:[1200,296,256,144],
  stop:[1472,296,192,64],
};

export const STREET_SURFACES=Object.fromEntries(
  Object.entries(tiles).map(([key,[x,y,w,h]])=>[
    key,region(x,y*TILE_SCALE_Y,w,h*TILE_SCALE_Y),
  ]),
);

function bands(ctx,w,h,colors,vertical=true) {
  const gradient=ctx.createLinearGradient(0,0,vertical?0:w,vertical?h:0);
  for (const [at,color] of colors) gradient.addColorStop(at,color);
  ctx.fillStyle=gradient;
  ctx.fillRect(0,0,w,h);
}

function text(ctx,label,x,y,size,color,maxWidth,weight=600) {
  ctx.font=`${weight} ${size}px Arial, sans-serif`;
  ctx.fillStyle=color;
  ctx.fillText(label,x,y,maxWidth);
}

function grain(ctx,w,h,random,count) {
  for(let i=0;i<count;i++) {
    ctx.fillStyle=random()>.5?'#ffffff36':'#24272828';
    ctx.fillRect(random()*w,random()*h,.5+random()*2,.5+random()*1.8);
  }
}

function footway(ctx,random) {
  bands(ctx,244,PAVING_TILE,[[0,'#9a9a9a'],[.02,'#f1eee7'],[.1,'#dcd9d1'],
    [.135,'#888684'],[.15,'#c4c3c1'],[.5,'#dad8d6'],[1,'#cecac5']],false);
  const joints=[32,102,173,242];
  for(let column=0;column<joints.length-1;column++) {
    const x=joints[column],w=joints[column+1]-x;
    ctx.fillStyle='#6d6a6940';
    ctx.fillRect(x,0,1.6,PAVING_TILE);
    for(let y=(column%2)*32;y<PAVING_TILE;y+=64) {
      ctx.fillStyle='#5c585655';
      ctx.fillRect(x,y,w,1.5);
      ctx.fillStyle='#f7f6efb0';
      ctx.fillRect(x,y+1.5,w,1);
    }
  }
  ctx.fillStyle='#6d645a44';
  for (const y of [14,83]) ctx.fillRect(0,y,31,2);
  grain(ctx,244,PAVING_TILE,random,4700);
}

function paintSign(ctx,w,h,name,detail,start) {
  bands(ctx,w,h,[[0,'#143e58'],[.34,'#28566f'],[.35,'#fbfaf4'],
    [.85,'#f0efe9'],[.86,'#542f22'],[.9,'#965641'],[1,'#965641']]);
  const ink='#183743';
  text(ctx,detail,9,h*.235,h*.22,'#f3f8f9',w-43,700);
  text(ctx,name,9,h*.73,h*.34,ink,w-17,700);
  const x=w-16, y=h*.16;
  ctx.strokeStyle='#f5f6ee';
  ctx.lineWidth=1.2;
  ctx.beginPath();
  ctx.arc(x,y,6,0,2*Math.PI);
  ctx.stroke();
  if (start) {
    ctx.fillStyle='#f5f6ee';
    ctx.beginPath();
    ctx.moveTo(x-2,y+2);
    ctx.lineTo(x+3,y-3);
    ctx.lineTo(x+2,y+2);
    ctx.closePath();
    ctx.fill();
  } else {
    text(ctx,'i',x-1.5,y+3.5,10,'#f5f6ee',5,700);
  }
  ctx.strokeStyle='#849799';
  ctx.lineWidth=1;
  ctx.strokeRect(1,1,w-2,h-2);
}

function paintPoster(ctx,w,h) {
  ctx.fillStyle='#efe2bf';
  ctx.fillRect(0,0,w,h);
  ctx.fillStyle='#e4b463';
  ctx.fillRect(10,12,w-20,h-24);
  ctx.fillStyle='#e8c27d';
  ctx.fillRect(11,13,w-22,142);
  ctx.fillStyle='#bc6546';
  ctx.beginPath();
  ctx.arc(135,97,34,0,2*Math.PI);
  ctx.fill();
  const layers=[
    ['#77908c',[[11,124],[37,112],[61,119],[93,94],[116,113],[144,108],[181,122],[181,177],[11,177]]],
    ['#395c5c',[[11,141],[34,134],[59,144],[78,137],[103,126],[113,142],[155,127],[181,134],[181,177],[11,177]]],
    ['#1e4850',[[11,150],[59,151],[103,156],[162,143],[181,145],[181,211],[11,211]]],
    ['#c78758',[[11,178],[43,168],[113,175],[178,155],[181,169],[143,180],[66,184],[11,205]]],
  ];
  for(const [color,points] of layers) {
    ctx.fillStyle=color;
    ctx.beginPath();
    points.forEach(([x,y],i)=>i===0?ctx.moveTo(x,y):ctx.lineTo(x,y));
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle='#efcda0';
  for(const [x,y,w] of [[59,161,37],[73,164,39],[133,153,22],[13,157,26],[96,190,53],[32,197,48]]) ctx.fillRect(x,y,w,1.4);
  text(ctx,'LIMMAT',20,57,40,'#213f3b',w-40,900);
  text(ctx,'AM WASSER',22,80,15,'#59382c',w-44,700);
  text(ctx,'ZU FUSS DURCHS TAL',19,243,16,'#27463e',w-38,800);
  text(ctx,'SCHLIEREN   /   ZÜRICH',20,260,10,'#583e31',w-42,700);
}

function paintTimetable(ctx,w,h) {
  bands(ctx,w,h,[[0,'#fdfdf7'],[1,'#d9dcd3']]);
  ctx.fillStyle='#23536a';
  ctx.fillRect(0,0,w,43);
  text(ctx,'Fahrplan',13,27,23,'#fafbf3',w-26,700);
  text(ctx,'HALTESTELLENINFORMATION',13,57,9,'#254b58',w-26,700);
  ctx.fillStyle='#899594';
  ctx.fillRect(13,65,w-26,1);
  text(ctx,'Linien und Abfahrten',13,82,13,'#213338',w-26,700);
  text(ctx,'Keine Fahrplandaten verfügbar',13,104,11,'#44524e',w-26,400);
  ctx.fillStyle='#e2e4db';
  ctx.fillRect(13,116,w-26,65);
  for(const x of [48,95,139]) {
    ctx.fillStyle='#aab3aa';
    ctx.fillRect(x,116,1,65);
  }
  for(const y of [130,147,164,180]) {
    ctx.fillStyle='#aab3aa';
    ctx.fillRect(13,y,w-26,1);
  }
  text(ctx,'Linie',17,127,8,'#263d40',28);
  text(ctx,'Richtung',53,127,8,'#263d40',40);
  text(ctx,'Abfahrt',100,127,8,'#263d40',38);
  text(ctx,'Ortsplan',13,202,13,'#233d41',w-26,700);
  text(ctx,'Karte mit M öffnen',13,220,10,'#52605a',w-26,400);
  ctx.fillStyle='#456271';
  ctx.fillRect(13,240,w-26,1);
  text(ctx,'RACING RALLY',13,255,9,'#446269',w-26,700);
}

function paintTile(ctx,key,w,h,random,winter) {
  switch(key) {
    case 'glass': {
      ctx.clearRect(0,0,w,h);
      bands(ctx,w,h,[[0,'#829fa6dd'],[.07,'#acc5ca66'],[.15,'#aec1c920'],
        [.81,'#afc7cb20'],[.92,'#9aafb484'],[1,'#495e65ee']]);
      ctx.fillStyle='#d1dcd7ac';
      ctx.fillRect(0,43,w,1);
      ctx.fillRect(0,153,w,2);
      for(let x=9;x<w;x+=13) {
        ctx.fillRect(x,91,5,3);
        ctx.fillRect(x+3,97,5,3);
      }
      ctx.fillStyle='#dbe9eaa1';
      ctx.beginPath();
      ctx.moveTo(0,26);
      ctx.lineTo(w,w*.17+26);
      ctx.lineTo(w,w*.17+31);
      ctx.lineTo(0,31);
      ctx.fill();
      break;
    }
    case 'poster':
      paintPoster(ctx,w,h);
      grain(ctx,w,h,random,5000);
      break;
    case 'timetable':
      paintTimetable(ctx,w,h);
      break;
    case 'roof':
      bands(ctx,w,h,winter?[[0,'#b9c8d0'],[.3,'#e7edf1'],[.82,'#e0e5e7'],[1,'#c3cbd1']]:
        [[0,'#6d7b7e'],[.15,'#a3ada8'],[.48,'#89968e'],[.88,'#a0aaa7'],[1,'#6d7b7e']],false);
      for(let y=7;y<h;y+=24) {
        ctx.fillStyle='#4654586e';
        ctx.fillRect(0,y,w,1.2);
        ctx.fillStyle='#e6edec98';
        ctx.fillRect(0,y+1.2,w,1.3);
      }
      grain(ctx,w,h,random,7400);
      break;
    case 'ceiling':
      bands(ctx,w,h,[[0,'#505a5b'],[.18,'#8c9591'],[.77,'#a2adab'],[1,'#526268']],false);
      for(let y=6;y<h;y+=19) {
        ctx.fillStyle='#3a464973';
        ctx.fillRect(0,y,w,1.3);
      }
      ctx.fillStyle='#edecd3';
      ctx.fillRect(w*.35,h*.19,w*.3,3);
      ctx.fillRect(w*.35,h*.82,w*.3,3);
      break;
    case 'edge':
      bands(ctx,w,h,[[0,'#7d9295'],[.12,'#c0c9c6'],[.18,'#4d6267'],
        [.31,'#56666a'],[.59,'#2e4249'],[.67,'#506365'],[.88,'#78918f'],[1,'#313e44']]);
      for(let x=8;x<w;x+=54) {
        ctx.fillStyle='#727c7b';
        ctx.fillRect(x,h*.5,2,2);
        ctx.fillStyle='#182628';
        ctx.fillRect(x+2,h*.5,1,2);
      }
      break;
    case 'pavers':
      bands(ctx,w,h,[[0,'#9c958b'],[.44,'#d2c9b9'],[.75,'#b7aea1'],[1,'#a39c90']],false);
      for(let y=4;y<h;y+=22) {
        ctx.fillStyle='#8e877a';
        ctx.fillRect(0,y,w,1.4);
        ctx.fillStyle='#ded6ca';
        ctx.fillRect(0,y+1.4,w,1.2);
        for(let x=(y%44 ? 80 : 110);x<w;x+=95) {
          ctx.fillStyle='#877d6eaa';
          ctx.fillRect(x,y,1,22);
        }
      }
      grain(ctx,w,h,random,5700);
      break;
    case 'tactile':
      ctx.fillStyle='#afaaa0';
      ctx.fillRect(0,0,w,h);
      for(let x=9;x<w-5;x+=22) {
        ctx.fillStyle='#76706a';
        ctx.fillRect(x,0,11,h);
        ctx.fillStyle='#e9e3d5';
        ctx.fillRect(x-2,0,10,h);
      }
      break;
    case 'drain':
      bands(ctx,w,h,[[0,'#514e48'],[.05,'#a9a29b'],[.1,'#5c5954'],[.96,'#6c6d64'],[1,'#403e3c']]);
      for(let y=8;y<h-4;y+=10) {
        ctx.fillStyle='#292a29';
        ctx.fillRect(5,y,w-10,5);
        ctx.fillStyle='#95938a';
        ctx.fillRect(5,y+5,w-10,1);
      }
      break;
    case 'bin':
      bands(ctx,w,h,[[0,'#353e40'],[.16,'#6a7272'],[.63,'#929a96'],[1,'#414d4f']],false);
      for(let y=7;y<h-3;y+=7) for(let x=6;x<w-4;x+=7) {
        ctx.fillStyle='#2c3334';
        ctx.fillRect(x+(y%2)*2,y,2,3);
      }
      ctx.fillStyle='#303639';
      ctx.fillRect(21,8,w-42,12);
      break;
    case 'wood':
      bands(ctx,w,h,[[0,'#9d7045'],[.5,'#b58b5e'],[.84,'#b8976a'],[1,'#876643']]);
      for(let i=0;i<460;i++) {
        ctx.fillStyle=random()>.5?'#523e2646':'#ead8ad50';
        ctx.fillRect(random()*w,random()*h,6+random()*22,.7);
      }
      for(let y=22;y<h;y+=22) {
        ctx.fillStyle='#493625';
        ctx.fillRect(0,y,w,2);
        ctx.fillStyle='#d4b284';
        ctx.fillRect(0,y+2,w,1);
      }
      break;
    case 'shadow':
      bands(ctx,w,h,[[0,'#ede8dd'],[.16,'#b4aaa0'],[.45,'#8b877f'],[.79,'#99958c'],[1,'#ded8cb']],false);
      grain(ctx,w,h,random,2500);
      break;
    case 'stop':
      paintSign(ctx,w,h,'Haltestelle','Haltestelle',false);
      break;
  }
}

export function streetFurnitureAtlas(stops,winter) {
  const signs=new Map();
  const signWidth=148, signHeight=32, firstRow=344, columns=11;
  const labels=new Map();
  for(const stop of stops) {
    const key=`${stop.name}\n${stop.detail}\n${stop.start}`;
    if (!labels.has(key)) {
      const x=256+(labels.size%columns)*(signWidth+6);
      const y=firstRow+Math.floor(labels.size/columns)*(signHeight+2);
      if(y+signHeight>HEIGHT) continue;
      labels.set(key,{x,y,stop,uv:region(x,y,signWidth,signHeight)});
    }
    signs.set(stop,labels.get(key).uv);
  }
  const texture=drawTexture(WIDTH,HEIGHT,ctx=>{
    ctx.fillStyle='#fff';
    ctx.fillRect(0,0,WIDTH,HEIGHT);
    const random=groundRandom(773);
    footway(ctx,random);
    for (let y=PAVING_TILE;y<HEIGHT;y+=PAVING_TILE) ctx.drawImage(ctx.canvas,0,0,244,PAVING_TILE,0,y,244,PAVING_TILE);
    for(const [key,[x,y,w,h]] of Object.entries(tiles)) {
      ctx.save();
      ctx.translate(x,y*TILE_SCALE_Y);
      ctx.scale(1,TILE_SCALE_Y);
      paintTile(ctx,key,w,h,random,winter);
      ctx.restore();
    }
    for(const {x,y,stop} of labels.values()) {
      ctx.save();
      ctx.translate(x,y);
      ctx.scale(1,.5);
      paintSign(ctx,signWidth,signHeight*2,stop.name,stop.detail,stop.start);
      ctx.restore();
    }
  });
  return {texture,signs};
}
