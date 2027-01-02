import { CanvasTexture, SRGBColorSpace } from 'three/webgpu';
import { groundRandom } from './ground.js';

// Eight inset swatches in a single sRGB texture. Solid trim samples the white
// patch between the first four.
export function chaletAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const random = groundRandom(619);
  function rect(color, x, y, w, h) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }

  // Wood grain and the shadow of the roof overhang.
  rect('#fffcf3', 0, 256, 256, 256);
  for (let y = 264; y < 508; y += 12) {
    rect('rgba(61,35,15,' + random() * .16 + ')', 0, y, 256, 12);
    rect('#39231085', 0, y, 256, 1.5);
    rect('#ffffff77', 0, y + 2, 256, 1);
    for (let i = 0; i < 32; i++) {
      rect('#43241423', random() * 256, y + 3 + random() * 8, 3 + random() * 35, .8);
    }
  }
  const eaves = ctx.createLinearGradient(0, 264, 0, 328);
  eaves.addColorStop(0, '#151626b0');
  eaves.addColorStop(1, '#17142600');
  rect(eaves, 0, 264, 256, 64);
  // Offset stone courses with a thin, lit bevel.
  rect('#a49c91', 256, 256, 256, 256);
  for (let y = 256; y < 512; y += 16) {
    for (let x = 256 - random() * 30; x < 512;) {
      const width = 13 + random() * 29;
      const start = Math.max(256, x);
      const value = 209 + Math.floor(random() * 41);
      rect('rgb(' + [value, value - 2, value - 6] + ')', start, y, x + width - start - 1, 15);
      rect('#ffffffaa', start, y, x + width - start - 1, 1);
      x += width;
    }
  }

  for (const shuttered of [true, false]) {
    ctx.save();
    ctx.translate(shuttered ? 0 : 256, 0);
    const x = shuttered ? 55 : 10;
    const width = 256 - 2*x;
    rect('#524334', 0, 0, 256, 256);
    if (shuttered) {
      for (const left of [8, 204]) {
        rect('#3c574b', left, 8, 44, 240);
        for (let y = 18; y < 240; y += 8) {
          rect('#799481', left + 5, y, 34, 2);
          rect('#25302d', left + 5, y + 5, 34, 2);
        }
        for (const y of [31, 202]) rect('#1c241e', left + 2, y, 40, 5);
      }
    }
    rect('#ebd6ad', x, 10, width, 229);
    rect('#383028', x + 4, 16, width - 8, 217);
    const glass = ctx.createLinearGradient(0, 22, 0, 221);
    for (const [stop, color] of [[0,'#2c3842'],[.18,'#92abb8'],[.48,'#587487'],[.52,'#333f43'],[1,'#13202b']]) {
      glass.addColorStop(stop, color);
    }
    rect(glass, x + 10, 22, width - 20, 203);
    for (let i = 0; i < 3; i++) {
      const w = (3 - i) * 7;
      rect('#e6d8c133', x + 10, 36, w, 184);
      rect('#e6d8c133', 246 - x - w, 36, w, 184);
    }
    rect('#eef2f022', x + 11, 22, width * .4, 200);
    rect('#201816a0', x + 10, 92, width - 20, 7);
    rect('#ecdabe', x + 8, 86, width - 16, 6);
    rect('#ecdabe', 125, 22, 6, 204);
    rect('#a38a6b', x - 3, 237, width + 6, 10);
    ctx.restore();
  }
  // Staggered slate courses catch light along their bottom edge.
  rect('#665f5b',512,0,256,256);
  for (let row=0; row<26; row++) {
    for (let col=0; col<33; col++) {
      const x = 512 + 8*col - 4*(row%2), y = row*10;
      const value = Math.round(188 + random()*64);
      rect('rgb('+value+','+value+','+value+')', Math.max(512,x),y,7.65,9);
      rect('#fff7', Math.max(512,x),y+8,7.6,.8);
      rect('#332d243d', Math.max(512,x),y,7.65,1.8);
    }
  }
  rect('#fbfcff',768,0,256,256);
  for (let i=0; i<450; i++) {
    rect('#75809b0e',768+random()*239,random()*256,random()*16,1+random()*4);
  }
  for (let x=782; x<1010; x+=11) {
    rect('#a1b3c96b',x,202+random()*13,2,36);
  }
  rect('#7a899646',782,228,228,14);
  // Recessed timber front door and upper glazing.
  rect('#211c19',512,256,256,256);
  for(let x=526; x<748; x+=28) {
    rect('#856047',x,281,26,207);
    rect('#c6976b',x,282,2,206);
    for (let k=0; k<45; k++) rect('#25181528',x+random()*25,282+random()*170,1,31);
  }
  rect('#473229',543,294,190,91);
  rect('#354659',548,297,178,85);
  rect('#9db7c3',548,297,178,29);
  rect('#77523e',633,297,8,85);
  rect('#ded4ad',690,390,43,5);
  rect('#e2ded8',768,256,256,256);
  for(let y=268; y<493; y+=9) {
    rect('#403b39aa',768,y,256,2);
    rect('#fff',768,y+2,256,1.5);
  }
  rect('#433a34',782,314,228,34);
  for(let x=790; x<1000; x+=44) rect('#667d8c',x,319,39,23);
  rect('#fff', 244, 244, 24, 24);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return map;
}
