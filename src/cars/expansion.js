// Dimensions in metres. Published figures and simulation inputs are deliberately
// separated. For hybrid cars the curve approximates sustained system output.
const models = {
  chiron: {
    name: 'Bugatti Chiron', page: 'Bugatti_Chiron', category: 'hyper',
    length: 4.544, width: 2.038, height: 1.212, wheelbase: 2.711,
    powerKW: 1103, peakTorqueNm: 1600, gears: 7, drive: 'AWD',
    estimated: { mass: 1996 },
    tune: [0.44, .39, 1.69, .36, 6900, 4400, 6700, 440, .87, .76],
  },
  jesko: {
    name: 'Koenigsegg Jesko Attack', page: 'Koenigsegg_Jesko', category: 'hyper',
    length: 4.626, width: 2.03, height: 1.21, wheelbase: 2.70,
    mass: 1420, powerKW: 954, gears: 9, drive: 'RWD',
    estimated: { peakTorqueNm: 1280 },
    tune: [.43, 0, 1.69, .355, 8500, 5000, 7800, 410, .95, 2.25],
  },
  laferrari: {
    name: 'Ferrari LaFerrari', page: 'LaFerrari', category: 'hyper',
    length: 4.702, width: 1.992, height: 1.116, wheelbase: 2.65,
    mass: 1585, powerKW: 708, gears: 7, drive: 'RWD',
    estimated: { peakTorqueNm: 910 },
    tune: [.41, 0, 1.65, .35, 9250, 6100, 9000, 367, .72, 1.54],
  },
  p1: {
    name: 'McLaren P1', page: 'McLaren_P1', category: 'hyper',
    length: 4.588, width: 1.946, height: 1.188, wheelbase: 2.67,
    mass: 1490, powerKW: 674, peakTorqueNm: 900, gears: 7, drive: 'RWD',
    tune: [.43, 0, 1.62, .345, 8500, 4400, 7500, 357, .69, 1.68],
  },
  spyder918: {
    name: 'Porsche 918 Spyder', page: 'Porsche_918_Spyder', category: 'hyper',
    length: 4.643, width: 1.94, height: 1.167, wheelbase: 2.73,
    powerKW: 652, peakTorqueNm: 1280, drive: 'AWD', gears: 7,
    estimated: { mass: 1675 },
    tune: [.43, .28, 1.63, .35, 9150, 3700, 8500, 354, .69, 1.18],
  },
  pista: {
    name: 'Ferrari 488 Pista', page: 'Ferrari_488', category: 'gt',
    wheelbase: 2.65, mass: 1500, powerKW: 530, gears: 7, drive: 'RWD',
    estimated: { length: 4.605, width: 1.975, height: 1.206, peakTorqueNm: 770 },
    tune: [.415, 0, 1.64, .341, 8100, 3400, 7950, 350, .74, 1.31],
  },
  '720s': {
    name: 'McLaren 720S', page: 'McLaren_720S', category: 'gt',
    length: 4.544, height: 1.196, wheelbase: 2.67, mass: 1419, powerKW: 530,
    peakTorqueNm: 770, gears: 7, drive: 'RWD', estimated: { width: 1.93 },
    tune: [.42, 0, 1.61, .342, 8250, 5500, 7500, 353, .66, .94],
  },
  sto: {
    name: 'Lamborghini Huracán STO', page: 'Lamborghini_Huracán', category: 'gt',
    wheelbase: 2.62, powerKW: 471, peakTorqueNm: 565, gears: 7, drive: 'RWD',
    estimated: { length: 4.549, width: 1.945, height: 1.22, mass: 1450 },
    tune: [.41, 0, 1.64, .342, 8500, 6500, 8000, 320, .83, 1.82],
  },
  amgblack: {
    name: 'Mercedes-AMG GT Black Series', page: 'Mercedes-AMG_GT', category: 'gt',
    wheelbase: 2.63, powerKW: 537, peakTorqueNm: 800, limiter: 7200, gears: 7, drive: 'RWD',
    estimated: { length: 4.607, width: 2.023, height: 1.28, mass: 1615 },
    tune: [.48, 0, 1.68, .347, 7200, 4300, 6800, 340, .89, 1.85],
  },
  gtr: {
    name: 'Nissan GT-R Nismo', page: 'Nissan_GT-R', category: 'gt',
    wheelbase: 2.78, mass: 1750, powerKW: 441, peakTorqueNm: 652, drive: 'AWD', gears: 6,
    estimated: { length: 4.69, width: 1.895, height: 1.372 },
    tune: [.535, .32, 1.60, .351, 7100, 3900, 6800, 325, .74, 1.01],
  },
  puma: {
    name: 'Ford Puma Rally1', page: 'Ford_Puma_Rally1', category: 'rally',
    wheelbase: 2.6, mass: 1260, gears: 5, drive: 'AWD',
    estimated: { length: 4.13, width: 1.875, height: 1.45, powerKW: 368, peakTorqueNm: 505 },
    tune: [.54, .49, 1.6, .326, 7540, 4750, 7050, 209, .94, 1.21],
  },
  i20: {
    name: 'Hyundai i20 N Rally1', page: 'Hyundai_i20_N_Rally1', category: 'rally',
    length: 4.10, width: 1.875, wheelbase: 2.63, mass: 1260, gears: 5, drive: 'AWD',
    estimated: { height: 1.47, powerKW: 373, peakTorqueNm: 510 },
    tune: [.525, .47, 1.59, .323, 7600, 4650, 7100, 204, .96, 1.27],
  },
  t16: {
    name: 'Peugeot 205 T16 Evo 2', page: 'Peugeot_205', category: 'rally',
    wheelbase: 2.54, drive: 'AWD',
    estimated: { length: 3.82, width: 1.674, height: 1.365, mass: 940, powerKW: 316, peakTorqueNm: 480, gears: 5 },
    tune: [.43, .37, 1.42, .313, 8100, 5100, 7550, 215, .99, .97],
  },
  evo6: {
    name: 'Mitsubishi Lancer Evolution VI', page: 'Mitsubishi_Lancer_Evolution', category: 'rally',
    drive: 'AWD', wheelbase: 2.51,
    estimated: { length: 4.35, width: 1.77, height: 1.415, mass: 1230, powerKW: 224, peakTorqueNm: 510, gears: 6 },
    tune: [.57, .48, 1.52, .323, 7350, 3300, 5800, 218, .81, .69],
  },
};

function configure({ tune, page, estimated = {}, ...data }) {
  const [front, split, track, radius, limit, torqueAt, powerAt, gearing, drag, aero] = tune;
  const { mass, powerKW, peakTorqueNm: peak, gears, height, length, width } = { ...data, ...estimated };
  const rally = data.category === 'rally';
  const ratioSets = {
    5: [2.91, 2.02, 1.55, 1.23, 1],
    6: rally ? [3.1, 2.28, 1.79, 1.43, 1.18, 1] : [3.74, 2.31, 1.64, 1.28, 1, .8],
    7: [3.47, 2.28, 1.69, 1.32, 1.08, .91, .77],
    9: [3.58, 2.62, 2.04, 1.68, 1.4, 1.18, 1, .85, .72],
  };
  const ratios = ratioSets[gears];
  const atPeakPower = Math.min(peak, 9549.3 * powerKW / powerAt);
  const middle = Math.round((powerAt + torqueAt) / 2);
  const springRate = [front, 1-front].map(weight => Math.round(weight*mass*(rally ? 61 : 89)));
  const assumptions = {
    ...estimated, track, wheelRadius: radius, wheelInertia: mass / 955,
    frontFraction: front, frontTorqueFraction: split, cgHeight: height * (rally ? .355 : .35),
    ...(!data.limiter && { limiter: limit }),
    torqueNmByRpm: [[0, peak*.17], [1100, peak*.36], [2400, peak*.67], [torqueAt, peak],
      [middle, Math.min(peak, (peak+atPeakPower)*.53, powerKW*9300/middle)], [powerAt, atPeakPower], [limit, Math.min(atPeakPower*.87, powerKW*9150/limit)]],
    ratios, reverseRatio: -3.08, finalDrive: 3.6 * limit * 2*Math.PI*radius / (60 * gearing * ratios.at(-1)),
    shiftUp: Math.min(limit*.97, powerAt+275), shiftDown: limit*.46, shiftSeconds: rally ? .135 : .084,
    clutchNm: peak*1.16, dragArea: drag, downforceArea: aero,
    springRate, damping: springRate.map((k,i) => Math.round(.72*Math.sqrt(k*mass*(i ? 1-front : front)/2))),
    inertia: [mass*.069*(length**2+height**2), mass*.072*(length**2+width**2), mass*.079*(width**2+height**2)],
    tyres: rally ? { gravel: '205/65 R15', tarmac: '235/40 R18' } : { front: '265/35 R20', rear: '315/30 R20' },
  };
  return { ...data, ...assumptions, estimated: assumptions, powerEstimated: !!estimated.powerKW,
    source: 'https://en.wikipedia.org/wiki/' + encodeURIComponent(page), rally };
}

export const EXPANSION = Object.fromEntries(Object.entries(models).map(([id, data]) => [id, configure(data)]));
