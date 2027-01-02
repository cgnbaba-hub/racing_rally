import {
  DataTexture, DataUtils, EquirectangularReflectionMapping, HalfFloatType, LinearFilter,
  LinearSRGBColorSpace, RepeatWrapping, RGBAFormat, Vector3,
} from 'three/webgpu';

// A static, linear HDR radiance field per run. The sky and skyline stay fixed in
// world space, so highlights travel over the panels when either car or eye moves.
// Unlike a live cube camera this requires no extra renders during a drive.
export function reflectionProbe(city, winter) {
  const width = 512, height = width / 2;
  const data = new Uint16Array(width * height * 4);
  const sun = new Vector3(-24, city ? 36 : 18, -12).normalize();
  const frac = n => n - Math.floor(n);
  const noise = n => frac(43758.54 * Math.sin(n * 53.126));
  for (let x = 0; x < width; x++) {
    const azimuth = ((x+.5)/width-.5)*Math.PI*2;
    const cos = Math.cos(azimuth), sin = Math.sin(azimuth);
    const strip = (x+.5)*24/width;
    const block = Math.floor(strip);
    const distance = noise(block);
    const wall = city && distance > .19;
    const horizon = wall ? .23 + distance*.57 : .13 + .08*Math.cos(azimuth*6) + .04*Math.sin(azimuth*11);
    const trees = .05*noise(x) + .065*(.5+.5*Math.cos(azimuth*37));
    for (let y = 0; y < height; y++) {
      const angle = ((y+.5)/height-.5)*Math.PI;
      const h = Math.sin(angle);
      const facing = Math.max(0, (cos*sun.x + sin*sun.z)*Math.cos(angle) + h*sun.y);
      let r,g,b;
      if (angle < -.055) {
        const road = (winter && !city ? .42 : .14) * (1 + h*.7);
        r=road; g=road*1.04; b=road*1.12;
      } else if (wall && angle < horizon) {
        const floor = angle*12;
        const column = frac(strip)*7;
        const pane = frac(column) > .22 && frac(floor) > .27 && angle > .035;
        const tint = noise(block*128 + Math.floor(column)*17 + Math.floor(floor));
        const value = pane ? .028 + .33*tint**3 : (.115+distance*.38)*(frac(floor)<.12 ? .44 : 1);
        r=value; g=value*(pane?1.21:.94); b=value*(pane?1.49:.85);
      } else if (angle < horizon + trees) {
        const value = .043 + .086*noise(x) + (winter && angle > horizon-.07 ? .44 : 0);
        r=value; g=value*1.32; b=value*1.23;
      } else {
        const zenith = Math.sqrt(Math.max(0,h));
        const cloud = Math.max(0, Math.sin(8*azimuth+angle*16)+Math.sin(5*azimuth-angle*23)*.56-.3);
        const glint = facing**2400*48 + facing**30*2.1 + cloud*cloud*.77;
        r=1.55-1.32*zenith + glint;
        g=1.68-1.18*zenith + glint*.94;
        b=1.96-.95*zenith + glint*.84;
      }
      const i=(x+y*width)*4;
      data[i]=DataUtils.toHalfFloat(r);
      data[i+1]=DataUtils.toHalfFloat(g);
      data[i+2]=DataUtils.toHalfFloat(b);
      data[i+3]=0x3c00;
    }
  }
  const map = new DataTexture(data,width,height,RGBAFormat,HalfFloatType);
  map.mapping = EquirectangularReflectionMapping;
  map.colorSpace = LinearSRGBColorSpace;
  map.wrapS = RepeatWrapping;
  map.magFilter = map.minFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}
