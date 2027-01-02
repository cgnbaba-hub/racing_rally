import { CITY_STARTS } from '../cityData.js';
import { STREET_SURFACES } from './streetAtlas.js';

// Stop and square coordinates are approximate. Find a nearby straight verge
// and leave the road clear even at junctions. Positions are decorative only.
export function placeStops(stage, own) {
  const starts = Object.values(CITY_STARTS).map(({name,place:[x,z]}) => {
    const [town,location]=name.split(' · ');
    return {x,z,town,name:location,start:true};
  });
  const places=stage.data.places ?? [];
  const stops=places.filter(p=>p.kind==='stop');
  const squares=places.filter(p=>p.kind==='square');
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
        const square=place.start && squares.find(p=>p.name===road.name && Math.hypot(p.x-place.x,p.z-place.z)<60);
        const name=square?.name ?? place.name;
        const detail=place.town ?? (road.name===name ? 'Haltestelle' : road.name || 'Haltestelle');
        cell.stops.push({x:px,z:pz,s,c,sign,name,detail,start:!!place.start});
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

// Share one vertex-colour batch with road markings. Local u points away
// from the traffic lane and v follows the platform.
export function stopFurniture(stops,winter,signs) {
  const groups=new Map();
  const steel=0x667676, frame=0x344549, white=0xffffff;
  for (const stop of stops) {
    const {x,z,s,c,sign}=stop;
    const angle=Math.atan2(s,c);
    function add(shade,u,v,y,w,d,h,region,turn=0) {
      if (!groups.has(shade)) groups.set(shade,[]);
      groups.get(shade).push([x+c*u*sign+s*v,y,z-s*u*sign+c*v,w,h,d,angle+turn,0,region]);
    }
    function surface(region,u,v,y,w,d,h,turn=0,reverse=false,shade=white) {
      const [left,bottom,right,top]=region;
      const uv=reverse?[right,bottom,left,top]:region;
      add(shade,u,v,y,w,d,h,uv,turn);
    }
    const {pavers,tactile,shadow,glass,roof,edge,ceiling,wood,timetable,poster,bin}=STREET_SURFACES;
    const label=signs?.get(stop) ?? STREET_SURFACES.stop;

    add(0x888780,0,0,.04,2.26,8.2,.08);
    surface(pavers,0,0,.084,2.21,8.15,0,0,false,winter?0xe4edf5:white);
    surface(tactile,-.93,0,.091,.21,7.94,0);
    surface(shadow,.32,0,.091,1.47,4.75,0);

    // Recessed glazing, seat and galvanized ribs under a slim standing-seam roof.
    for (const v of [-2.13,0,2.13]) add(steel,.77,v,1.26,.085,.085,2.36);
    for (const v of [-2.13,2.13]) add(steel,-.61,v,1.26,.074,.078,2.36);
    add(steel,.77,0,.33,.085,4.29,.09);
    for (const v of [-1.065,1.065]) surface(glass,.77,v,1.35,0,2.09,1.97);
    surface(glass,.08,2.13,1.35,0,1.31,1.97,Math.PI/2);
    add(frame,.07,0,2.49,1.99,4.76,.16);
    surface(roof,.07,0,2.573,1.975,4.745,0);
    surface(ceiling,.07,0,2.404,1.91,4.68,0);
    for (const u of [-.928,1.068]) surface(edge,u,0,2.49,0,4.76,.16);
    for (const v of [-2.383,2.383]) surface(edge,.07,v,2.49,0,1.99,.16,Math.PI/2);

    for (const v of [-1.73,-.42]) add(frame,.34,v,.32,.32,.12,.49);
    add(0x9b764d,.34,-1.07,.565,.48,1.9,.09);
    surface(wood,.34,-1.07,.612,.45,1.88,0);
    add(0x8e6f4d,.56,-1.07,.91,.075,1.9,.26);
    surface(wood,.521,-1.07,.91,0,1.88,.25,0,sign<0);

    // Printed information and a locally drawn poster in separate metal cases.
    add(frame,.657,.51,1.53,.08,.65,1.08);
    surface(timetable,.615,.51,1.53,0,.596,1.014,0,sign<0);
    add(frame,.657,1.52,1.53,.08,.82,1.17);
    surface(poster,.615,1.52,1.53,0,.764,1.104,0,sign<0);
    surface(poster,.699,1.52,1.53,0,.764,1.104,0,sign>0);

    // Two faces keep the signs readable in either direction of travel.
    add(steel,-.36,-3.12,1.59,.082,.082,3.02);
    add(frame,-.36,-3.12,2.78,.098,1.62,.56);
    for(const side of [-1,1]) {
      surface(label,-.36+side*.051,-3.12,2.78,0,1.58,.528,0,side*sign>0);
    }
    add(frame,-.36,-3.12,2.25,1.19,.098,.44);
    for(const side of [-1,1]) {
      surface(label,-.36,-3.12+side*.051,2.25,0,1.16,.41,Math.PI/2,side<0);
    }

    add(0x53615e,.35,3.12,.51,.46,.44,.82);
    add(frame,.35,3.12,.935,.48,.46,.093);
    surface(bin,.117,3.12,.53,0,.424,.73,0,sign<0);
    surface(bin,.583,3.12,.53,0,.424,.73,0,sign>0);
    for(const v of [2.898,3.342]) surface(bin,.35,v,.53,0,.449,.73,Math.PI/2);
  }
  return Array.from(groups,([shade,instances])=>[instances,shade]);
}
