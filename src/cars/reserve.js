// Lightweight, self-contained substitutes for unavailable expansion GLBs.
import { Group, Vector3 } from 'three/webgpu';
import { detailMaterial, detailWheel, loft, partBox, rearBadge, roundOutlet, surface } from './detail.js';

// Cabin stations are fractions of overall length. End heights are metres.
const profiles = {
  chiron: ['BUGATTI', 'CHIRON', 0x1967df, 0x101627, [-.23, -.05, .11, .33], .59, .81],
  jesko: ['KOENIGSEGG', 'JESKO', 0xefede9, 0xa7ea39, [-.26, -.05, .09, .27], .43, .74, 'Attack wing'],
  laferrari: ['FERRARI', 'LAFERRARI', 0xcb090c, 0x202124, [-.24, -.04, .09, .26], .46, .76],
  p1: ['MCLAREN', 'P1', 0xff7504, 0x21222a, [-.26, -.05, .07, .28], .48, .74],
  spyder918: ['PORSCHE', '918 SPYDER', 0xb2bcc6, 0x96dc29, [-.25, -.06, .08, .21], .49, .79],
  pista: ['FERRARI', '488 PISTA', 0xd41814, 0xf6f1e7, [-.23, -.04, .08, .33], .46, .84],
  '720s': ['MCLAREN', '720S', 0xffb00c, 0x29272b, [-.25, -.05, .08, .34], .43, .8],
  sto: ['LAMBORGHINI', 'STO', 0x056ba1, 0xff610c, [-.27, -.02, .1, .35], .43, .8, 'STO rear wing'],
  amgblack: ['MERCEDES AMG', 'GT BLACK', 0xabb1b5, 0x262729, [-.12, .04, .17, .41], .63, .83, 'Lower wing plane'],
  gtr: ['NISSAN', 'GT R', 0xf5f4ee, 0xe00d19, [-.21, -.04, .14, .35], .68, .92, 'Nismo spoiler'],
  puma: ['FORD', 'PUMA', 0x42268f, 0xff1078, [-.24, -.06, .23, .48], .72, .99, 'Puma roof wing'],
  i20: ['HYUNDAI', 'I20 N', 0xa7d6ec, 0xff481d, [-.23, -.04, .29, .49], .69, .97, 'Hyundai hatch wing'],
  t16: ['PEUGEOT', '205 T16', 0xe9e7dd, 0x173487, [-.21, -.09, .37, .49], .73, .88, 'T16 roof spoiler'],
  evo6: ['MITSUBISHI', 'EVO VI', 0xd8101a, 0xf7f3e8, [-.21, -.07, .17, .34], .69, .93, 'Evolution deck wing'],
};

// Supplement the shared seven-row lettering without changing existing badges.
const extra = {
  K: [17, 18, 20, 24, 20, 18, 17], V: [17, 17, 17, 17, 17, 10, 4],
  5: [31, 16, 16, 30, 1, 1, 30], 6: [14, 16, 16, 30, 17, 17, 14], 8: [14, 17, 17, 14, 17, 17, 14],
};

function badge(shell, metal, label, height, z, size) {
  const unit = size / 7;
  [...label].forEach((letter, i) => {
    if (letter === ' ') return;
    const x = (i - (label.length - 1) / 2) * size;
    if (!extra[letter]) {
      rearBadge(shell, metal, letter, [x, height, z], size).name = label;
      return;
    }
    extra[letter].forEach((bits, row) => {
      for (let col = 0; col < 5; col++) {
        if (!(bits & (16 >> col))) continue;
        const a = x + (col - 2.5) * unit, b = height + (2.5 - row) * unit;
        surface(shell, metal, label, [[a,b,z], [a+unit,b,z], [a+unit,b+unit,z], [a,b+unit,z]]);
      }
    });
  });
}

export function buildReserveCar(id, spec, batch) {
  const [brand, model, color, trim, cabin, nose, tail, wing] = profiles[id];
  const { height, wheelRadius: radius, track, rally } = spec;
  // The quoted length includes the splitter, lamp clusters and exhaust tips.
  const length = spec.length - (rally ? .13 : .09);
  const half = spec.width / 2, rear = length / 2, front = -rear, axle = spec.wheelbase / 2;
  const hatch = cabin[3] > .45;
  const root = new Group(), shell = new Group();
  root.name = spec.name;
  shell.name = 'Hideable body';
  root.add(shell);

  const paint = detailMaterial(color, { metalness: .43, roughness: .28 });
  const accent = detailMaterial(trim);
  const dark = detailMaterial(0x0e1013, { roughness: .74 });
  const carbon = detailMaterial(0x26292d);
  const glass = detailMaterial(0x20343e, { metalness: .5, roughness: .15 });
  const metal = detailMaterial(0xced3d8, { metalness: .7, roughness: .25 });
  const red = detailMaterial(0xe31221, { emissive: 0xac0713 });
  const led = detailMaterial(0xeffaff, { emissive: 0xabbfc9 });
  const box = (mat, name, pos, dims) => partBox(shell, mat, name, pos, dims);
  function beam(mat, name, start, end, width) {
    const a = new Vector3(...start), b = new Vector3(...end);
    const mesh = box(mat, name, a.clone().lerp(b, .5).toArray(), [width, width, a.distanceTo(b)]);
    mesh.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), b.sub(a).normalize());
  }

  // Sample the haunches and insert the exact arc of each wheel opening.
  const clearance = radius + .032, sill = rally ? .22 : .15;
  const belt = Math.max(radius * 2 + .09, height * .665);
  const stations = new Set(Array.from({length: 31}, (_, i) => front + length * i / 30));
  for (const center of [-axle, axle]) {
    for (let i = 0; i <= 14; i++) stations.add(center + clearance * Math.cos(Math.PI * i / 14));
    stations.add(center - clearance - .01);
    stations.add(center + clearance + .01);
  }
  const rings = [...stations].sort((a,b) => a-b).map(z => {
    const dist = Math.abs(Math.abs(z) - axle);
    const cut = dist < clearance + 1e-6;
    const low = cut ? radius + Math.sqrt(Math.max(0, clearance ** 2 - dist ** 2)) : sill;
    const end = Math.max(0, (Math.abs(z) - axle) / (rear - axle));
    const waist = Math.max(0, 1 - Math.abs(z) / axle);
    const w = half * (1 - (rally ? .045 : .1) * waist ** 2 - (rally ? .08 : .16) * end ** 3);
    const y = belt + (z > 0 ? .05 : 0) * (1 - waist) * (1 - end) + ((z < 0 ? nose : tail) - belt) * end ** 2;
    const corner = Math.max(low + .04, y - .06);
    const inner = cut ? track / 2 - .19 : w * .85;
    const side = [[inner, sill], [inner, low+.01], [w*.975,low], [w,corner-.055], [w*.96,corner], [w*.77,y-.014], [w*.42,y]];
    return [...side.map(([x,h]) => [-x,h,z]), [0,y+.008,z], ...side.reverse().map(([x,h]) => [x,h,z])];
  });
  loft(shell, paint, 'Flared quarter panels', rings, true);
  surface(shell, paint, 'Front valance', rings[0]);
  surface(shell, paint, 'Tailgate', rings.at(-1).slice().reverse());

  const [cowl, header, roof, deck] = cabin.map(z => z * length);
  const shoulder = half * (rally ? .81 : .72), top = half * (rally ? .68 : .55);
  const rows = [
    [cowl, shoulder, belt-.025], [(header+cowl)/2, (shoulder+top)/2, (height+belt)/2+.035],
    [header, top, height-.018], [(header+roof)/2, top, height], [roof, top, height-.018],
    [(roof+deck)/2, (top+shoulder)/2, (height+tail)/2+.06], [deck, shoulder, hatch ? tail-.03 : belt-.008],
  ].map(([z,w,h]) => Array.from({length: 11}, (_,i) => {
    const u = i/5-1;
    return [w*u, h-.04*u*u, z];
  }));
  loft(shell, glass, 'Windscreen', rows.slice(0,3));
  loft(shell, rally || id === 'chiron' ? paint : carbon, 'Roof panel', rows.slice(2,5));
  loft(shell, glass, 'Rear glazing', rows.slice(4));

  box(dark, 'Rear fascia', [0,tail-.177,rear+.006], [half*1.61,.28,.018]);
  badge(shell, metal, brand, tail-.16, rear+.019, .041);
  badge(shell, metal, model, tail-.226, rear+.019, .032);
  box(carbon, 'Diffuser', [0,sill+.068,rear-.05], [half*1.68,.16,.14]);
  for (let i = -3; i <= 3; i++) box(dark, 'Diffuser vane', [i*.14,sill,rear-.12], [.018,.093,.3]);
  box(dark, 'Front intake', [0,(nose+sill)/2-.05,front-.006], [half*1.47,nose-sill-.13,.018]);
  box(carbon, 'Splitter', [0,sill,front+.1], [half*1.72,.036,.235]);
  const wingHeight = hatch ? height-.02 : height-.125;
  if (wing) {
    box(carbon, wing, [0,wingHeight,rear-.135], [half*1.86,.041,.235]).rotation.x = -.095;
    if (id === 'amgblack') box(carbon, 'Upper wing plane', [0,wingHeight+.09,rear-.054], [half*1.86,.028,.105]);
  }
  if (id === 'chiron') {
    box(red, 'Chiron light bar', [0,tail-.075,rear+.022], [half*1.6,.025,.017]);
    box(dark, 'Horseshoe grille', [0,.35,front-.017], [.39,.38,.014]);
    const arch = Array.from({length: 13}, (_,i) => [.2*Math.cos(i*Math.PI/12),.35+.2*Math.sin(i*Math.PI/12),front-.028]);
    for (let i=1; i<arch.length; i++) beam(metal, 'Grille crown', arch[i-1],arch[i],.014);
  }
  if (id === 'amgblack') {
    for (let i=-7; i<=7; i++) box(metal, 'Vertical grille vane', [i*.08,.34,front-.019], [.016,.29,.01]);
  }
  if (id === 'p1') roundOutlet(shell,metal,dark,'High central exhaust',[0,tail-.325,rear+.039],.077,.01);
  if (id === 'sto') surface(shell, accent, 'Dorsal fin', [[0,height,roof],[0,wingHeight,rear-.19],[0,tail-.03,rear-.18],[0,belt-.06,roof]]);
  if (rally) {
    box(paint, 'Roof scoop', [0,height+.02,.05], [.34,.056,.29]);
    box(dark, 'Roof intake', [0,height+.02,-.1], [.30,.035,.014]);
  }
  for (const side of [-1,1]) {
    const x = side*half;
    const edge = rows.map(row => row[side>0?10:0]);
    const foot = edge.map(([u,y,z]) => [side*shoulder, Math.min(y-.01,belt-.045), z]);
    loft(shell, glass, 'Side glazing', [foot, edge]);
    for (let i=1; i<edge.length; i++) beam(i>4?paint:carbon, 'Window frame', edge[i-1], edge[i], .035);
    beam(carbon, 'Door pillar', foot[4],edge[4],.04);
    if (id === 'laferrari' || rally) {
      loft(shell,paint,id==='laferrari'?'Flying buttress':'C pillar',[edge.slice(4),foot.slice(4)]);
    }
    beam(carbon,'Mirror stalk',[side*shoulder,belt-.025,cowl+.22],[x*.92,belt+.085,cowl+.25],.027);
    box(paint,'Mirror cap',[x*.93,belt+.09,cowl+.25],[.145,.069,.113]).rotation.y=-side*.15;
    box(accent,'Sill blade',[x*.923,sill+.017,0],[.128,.053,(axle-clearance)*2]);
    if (wing) {
      beam(carbon,'Wing stanchion',[x*.54,tail-.038,rear-.305],[x*.54,wingHeight,rear-.124],.053);
      box(carbon,'Wing endplate',[x*.92,wingHeight,rear-.135],[.023,id==='amgblack'?.23:.135,.267]);
    }
    if (id === 't16') {
      for (let i=0;i<5;i++) box(dark,'Rear quarter cooling duct',[x*.976,belt-.286+i*.048,axle-.61],[.037,.035,.275]);
    }
    if (id === 'pista') {
      loft(shell,accent,'Pista racing stripe',rings.map(r=>[.035,.105].map(u=>[side*u,r[7][1]+.004,r[7][2]])));
    }
    if (id === 'spyder918') {
      const pipe = new Group();
      roundOutlet(pipe,metal,dark,'Top pipe',[0,0,0],.092,.016);
      for (const part of [...pipe.children]) {
        part.rotation.x=-Math.PI/2;
        part.position.set(side*.321,belt+.093+part.position.z,axle);
        shell.add(part);
      }
    }
    if (id === 'chiron') {
      box(metal,'Horseshoe rim',[side*.2,.253,front-.028],[.014,.2,.014]);
      for (let i=0;i<4;i++) box(led,'Quad projector',[x*(.42+.09*i),nose-.073,front-.022],[.069,.055,.02]);
    } else {
      beam(led,'Daylight strip',[x*.392,nose-.104,front-.021],[x*.74,nose-.07,front-.021],rally?.082:.041);
    }

    const lampY = tail-.135;
    if (id === 'gtr') {
      roundOutlet(shell,carbon,dark,'Outer GT-R lamp',[x*.665,lampY,rear+.033],.091,.011,red);
      roundOutlet(shell,carbon,dark,'Inner GT-R lamp',[x*.456,lampY,rear+.033],.069,.011,red);
    } else if (brand === 'FERRARI') {
      roundOutlet(shell,carbon,dark,'Ferrari ring lamp',[x*.641,lampY,rear+.033],.088,.011,red);
    } else if (id === 'p1' || id === 'i20') {
      const name = id==='p1' ? 'P1 tail arc' : 'Angular hatch lamp';
      const points = [[x*.245,lampY+.02],[x*.65,lampY+.061],[x*.78,lampY+.008],[x*.658,lampY-.115]];
      for (let i=1;i<points.length;i++) beam(red,name,[...points[i-1],rear+.024],[...points[i],rear+.024],.026);
    } else if (id !== 'chiron') {
      beam(red,'Tail lamp',[x*.383,lampY-.018,rear+.026],[x*.766,lampY+.028,rear+.026],rally?.113:.05);
    }
    if (id === '720s') roundOutlet(shell,metal,dark,'High twin exhaust',[x*.34,lampY-.085,rear+.038],.057,.012);
    else if (id !== 'p1' && id !== 'spyder918' && (!rally || side<0)) {
      roundOutlet(shell,metal,dark,'Exhaust tip',[x*.54,sill+.101,rear+.039],.061,.013);
    }
  }

  const materials = {
    tyre: detailMaterial(0x17181a, { metalness: 0, roughness: .94 }),
    rim: rally || id==='chiron' || id==='laferrari' ? metal : carbon,
    dark, metal, caliper: accent,
  };
  const wheels = ['Wheel_FL','Wheel_FR','Wheel_RL','Wheel_RR'].map((name,i) => {
    const wheel = new Group(), side = i%2 === 0 ? -1 : 1;
    wheel.name = name;
    wheel.rotation.order = 'YXZ';
    wheel.position.set(side*track/2,radius,i<2?-axle:axle);
    root.add(wheel);
    detailWheel(wheel,materials,radius,(spec.width-track)*(i<2?.84:.98),side,{
      spokes: rally ? 10 : 5, split: !rally, rimRatio: rally ? .6 : .73, centerLock: !rally,
    });
    return wheel;
  });
  for (const group of [shell,...wheels]) batch(group);
  return { root,shell,wheels };
}
