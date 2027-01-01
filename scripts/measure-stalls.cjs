// Misst, wie lange der Hauptthread beim Nachladen der Strecke, beim Wechsel der Grafikstufe und
// beim Einschalten des Tons blockiert, und wie viele Shader dabei kompiliert werden.
// Aufruf nach "npm run offline":  node scripts/measure-stalls.cjs ["&season=summer"]
// Software-Rendering: die absoluten Zeiten gelten nicht für echte Grafikkarten.
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const file = path.resolve('dist/offline/Racing-Rally.html');
  const city = process.argv.includes('--schlieren');
  const start = city ? 'schlieren' : 'stockalp';
  const params = process.argv.slice(2).find(arg => arg.startsWith('&')) ?? '';
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 200, height: 120 } });
  page.on('pageerror', (e) => console.log('Fehler:', e.message));
  await page.addInitScript(() => {
    localStorage.setItem('rally.graphics', 'low');
    window.links = 0;
    const link = WebGL2RenderingContext.prototype.linkProgram;
    WebGL2RenderingContext.prototype.linkProgram = function (p) {
      window.links++;
      return link.call(this, p);
    };
  });
  const source = process.env.RALLY_BENCH_URL || 'file://' + file;
  await page.goto(source + '?debug=1&start=' + start + params);
  await page.waitForFunction(() => window.rally, null, { timeout: 50000 });
  await page.waitForTimeout(1500);
  const result = await page.evaluate(async (city) => {
    const { view, vehicle, audio, run } = window.rally;
    const pause = () => new Promise((r) => setTimeout(r, 0));
    const measure = (work) => {
      const links = window.links;
      const t = performance.now();
      work();
      return { ms: Math.round((performance.now() - t) * 10) / 10, shader: window.links - links };
    };
    const draw = () => view.render(vehicle, 0, 1, 1 / 60, run);
    const drive = [];
    for (let d = 13000; d < 15400; d += 8) {
      // Move the city recovery point roughly one metre east on each draw.
      // City distance stays at zero, so invalidate the parked frame explicitly.
      if (city) vehicle.position.set(-740 + (d - 13000) / 8, 0, -64.4 + (d - 13000) * .0285);
      vehicle.reset(d);
      if (city) view.reset();
      drive.push(measure(draw));
      if (drive.length % 10 === 0) await pause();
    }
    const times = drive.map((x) => x.ms).sort((a, b) => a - b);
    const out = {
      fahrt: {
        median: times[times.length >> 1],
        p95: times[Math.floor(times.length * 0.95)],
        max: times.at(-1),
        shader: drive.reduce((s, x) => s + x.shader, 0),
      },
    };
    for (const level of ['medium', 'high', 'medium', 'low']) {
      view.quality.change(level);
      vehicle.reset(15400);
      out['wechsel_' + level + (out['wechsel_' + level] ? '_erneut' : '')] = measure(draw);
      await pause();
    }
    out.ton = measure(() => audio.enable());
    return out;
  }, city);
  for (const [k, v] of Object.entries(result)) console.log(k.padEnd(24), JSON.stringify(v));
  await browser.close();
})();
