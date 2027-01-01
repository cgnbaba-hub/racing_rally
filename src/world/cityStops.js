import { CITY_STARTS } from '../cityData.js';

// Stop and square coordinates are approximate. Find a nearby straight verge
// and leave the road clear even at junctions. Positions are decorative only.
export function placeStops(stage, own) {
  const starts = Object.values(CITY_STARTS).map(({place:[x,z]}) => ({x,z,start:true}));
  const stops = (stage.data.places ?? []).filter(p => p.kind==='stop');
  for (const place of [...starts, ...stops]) {
    const hit = stage.nearest(place);
    if (!hit || hit.gap>16 || hit.segment.road.walk) continue;
    const {x,z,dx,dz,length,road} = hit.segment;
    const s=dx/length, c=dz/length;
    const offset=place.start ? length/2 : (hit.px-x)*s+(hit.pz-z)*c;
    const side=!place.start && (place.x-x)*c>(place.z-z)*s ? 1 : -1;
    for (const t of place.start ? [8,4,1,14,-5] : [0,5,-5]) {
      let placed=false;
      for (const sign of [side,-side]) {
        const edge=(road.width/2+1.55)*sign;
        const px=x+(offset+t)*s+edge*c, pz=z+(offset+t)*c-edge*s;
        const cell=own(px,pz);
        if (cell.stops.some(p => (p.x-px)**2+(p.z-pz)**2<100)) continue;
        let clear=true;
        for (let i=-4; i<=4 && clear; i++) {
          const point={x:px+i*s,z:pz+i*c};
          const gap=stage.nearest(point)?.gap;
          if (!(gap>=1.18 && gap<=2.2)) clear=false;
        }
        if (!clear || cell.rails.some(line=>onTrack(line,px,pz,s,c))) continue;
        if (cell.shades.some(([, ,ring])=>onTrack(ring,px,pz,s,c,1.2,4.2))) continue;
        cell.stops.push({x:px,z:pz,s,c,sign});
        placed=true;
        break;
      }
      if (placed) break;
    }
  }
}

// Reject a rail segment entering the platform rectangle, including long
// straight stretches with no track nodes close to the stop.
export function onTrack(line,x,z,s,c,width=2,depth=5) {
  let lastU,lastV;
  for (const [a,b] of line) {
    const u=(a-x)*c-(b-z)*s, v=(a-x)*s+(b-z)*c;
    if (Math.abs(u)<width && Math.abs(v)<depth) return true;
    // Skip divisions when both endpoints are outside the same boundary.
    if (lastU!==undefined &&
        !(lastU>width && u>width || lastU<-width && u<-width ||
          lastV>depth && v>depth || lastV<-depth && v<-depth)) {
      for (const side of [-1,1]) {
        const t=(width*side-lastU)/(u-lastU);
        if (t>=0 && t<=1 && Math.abs(lastV+t*(v-lastV))<=depth) return true;
        const f=(depth*side-lastV)/(v-lastV);
        if (f>=0 && f<=1 && Math.abs(lastU+f*(u-lastU))<=width) return true;
      }
    }
    lastU=u; lastV=v;
  }
  return false;
}

// Share one vertex-colour batch with road markings. Coordinates are relative
// to the platform, with positive u pointing away from the traffic lane.
export function stopFurniture(stops, winter) {
  const groups=new Map();
  const steel=0x354755, blue=0x1465a4, ivory=0xfff8dc, wood=0xb17346;
  for (const {x,z,s,c,sign} of stops) {
    const angle=Math.atan2(s,c);
    function add(shade,u,v,y,w,d,h) {
      if (!groups.has(shade)) groups.set(shade,[]);
      groups.get(shade).push([x+c*u*sign+s*v,y,z-s*u*sign+c*v,w,h,d,angle]);
    }
    // Precast slabs, tactile guide strip and contact shadow.
    add(0x767a78,0,0,0.04,2.26,8.2,0.08);
    for (let i=-4;i<=4;i++) add(winter?0xdce0e1:0xbdb7ab,0,i*0.9,0.085,2.22,0.865,0.006);
    add(ivory,-0.94,0,0.093,0.14,8,0.004);
    add(0x767879,0.35,0.12,0.096,1.41,4.88,0.004);
    // Steel uprights, enamel fascia, back screens and timetable.
    for (const v of [-2,0,2]) add(steel,0.77,v,1.28,0.11,0.11,2.48);
    add(0x64808a,0.79,-1,1.36,0.06,1.97,1.85);
    add(0x86a7ac,0.79,1,1.36,0.06,1.97,1.85);
    add(ivory,0.706,1,1.53,0.07,0.84,1.1);
    add(blue,0.65,1,1.96,0.05,0.83,0.17);
    for(const y of [1.31,1.5,1.69]) add(0x767a78,0.658,1,y,0.04,0.65,0.067);
    add(blue,0,0,2.54,2,4.8,0.19);
    add(winter?0xf3f7ff:0xb8c1c3,0,0,2.68,2.12,4.95,0.11);
    // Timber bench, blue-and-white stop flag, steel litter bin.
    for (const v of [-1.6,-0.4]) add(steel,0.29,v,0.3,0.39,0.12,0.42);
    add(wood,0.29,-1,0.56,0.55,1.91,0.11);
    add(wood,0.56,-1,0.94,0.09,1.91,0.32);
    add(steel,-0.47,-3.18,1.57,0.085,0.085,3);
    add(blue,-0.47,-3.18,2.76,0.83,0.12,0.79);
    add(ivory,-0.47,-3.18,2.81,0.64,0.15,0.44);
    add(steel,-0.47,-3.18,2.84,0.5,0.16,0.17);
    add(0x6f8182,0.35,3.12,0.5,0.55,0.55,0.8);
    add(steel,0.35,3.12,0.91,0.59,0.59,0.14);
    add(0xb2bbc1,0.35,3.12,1.02,0.6,0.6,0.08);
  }
  return Array.from(groups,([shade,instances])=>[instances,shade]);
}
