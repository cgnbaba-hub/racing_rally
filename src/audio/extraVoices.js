// Synthetic approximations only. Each pair of cylinder banks shares two outlets.
function voice(count, length, turbo, intakeHz, cutoff, rasp, rally = false) {
  const fire = Array.from({ length: count }, (_, i) => i / count);
  const pipe = count === 4 ? [length] : [length, length + .09];
  return {
    fire, pipe, bank: fire.map((_, i) => i % pipe.length),
    runner: fire.map((_, i) => ((i * 3) % 7) * (rally ? .13 : .056)),
    pulse: rally ? .16 : count > 10 ? .105 : .125,
    rasp, drive: 1.35 + rasp * .7, intake: turbo ? .55 : 1.08,
    tone: [[intakeHz * .36, .9, 5], [intakeHz, 1.2, 4], [intakeHz * 2.6, 1.08, 3]],
    reflection: rally ? .44 : .3, intakeHz, airHz: cutoff * .48,
    cutoff, turbo, surge: turbo * .71, pops: rally ? .9 : .17,
    whine: rally ? .65 : .11, blower: 0, gain: count > 10 ? 1.43 : 1.09, recorded: 0,
  };
}

export const EXTRA_VOICES = {
  chiron: voice(16, 2.9, 1.26, 445, 4600, .34),
  jesko: voice(8, 1.84, 1.06, 900, 8100, .67),
  laferrari: voice(12, 1.58, 0, 1130, 9800, .47),
  p1: voice(8, 1.88, .89, 740, 7450, .5),
  spyder918: voice(8, 1.27, 0, 1170, 9600, .59),
  pista: voice(8, 1.78, .65, 820, 8400, .53),
  '720s': voice(8, 1.96, .86, 790, 7350, .42),
  sto: voice(10, 1.61, 0, 1050, 9620, .65),
  amgblack: voice(8, 2.94, .62, 470, 6740, .72),
  gtr: voice(6, 2.81, .94, 540, 6300, .55),
  puma: voice(4, 1.92, .88, 625, 7850, .91, true),
  i20: voice(4, 2.04, .81, 570, 7650, .86, true),
  t16: voice(4, 1.34, 1.18, 755, 7300, .96, true),
  evo6: voice(4, 2.63, .83, 460, 6950, .78, true),
};
