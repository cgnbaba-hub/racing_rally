// Compare identical game views in Chromium. Playwright is optional and only used for QA.
const { chromium } = require('playwright');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const [file = 'dist/offline/Racing-Rally.html', out = 'dist/scenery', ...jobs] = process.argv.slice(2);
const html = fs.readFileSync(file);
const server = http.createServer((req, res) => {
  res.writeHead(200, { 'content-type': 'text/html;charset=utf-8' });
  res.end(html);
});
async function capture(browser, address, scene) {
  const [start, season = 'summer', quality = 'medium'] = scene.split('-');
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.setDefaultTimeout(120000);
  page.on('pageerror', error => { console.error(error.message.slice(0, 300)); process.exitCode = 1; });
  await page.addInitScript(level => {
    localStorage.setItem('rally.graphics', level);
    const gl = WebGL2RenderingContext.prototype;
    window.sample = { draws: 0, triangles: 0, links: 0 };
    for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'linkProgram']) {
      const call = gl[name];
      gl[name] = function (...args) {
        if (name === 'linkProgram') sample.links++;
        else {
          sample.draws++;
          if (args[0] === this.TRIANGLES) {
            const vertices = args[name.startsWith('drawArrays') ? 2 : 1];
            sample.triangles += vertices / 3 * (name.endsWith('Instanced') ? args.at(-1) : 1);
          }
        }
        return call.apply(this, args);
      };
    }
  }, quality);
  await page.goto(address + '/?debug=1&start=' + start + '&season=' + season + '&car=yaris');
  await page.waitForFunction(() => window.rally);
  await page.waitForTimeout(650);
  const metrics = await page.evaluate(() => {
    const { view, vehicle, run } = rally;
    view.reset();
    sample.draws = sample.triangles = sample.links = 0;
    view.render(vehicle, 0, 1, 1 / 60, run);
    return { ...sample, quality: view.quality.level, width: view.stats().width, car: view.label };
  });
  if (!metrics.draws || !metrics.triangles || metrics.quality !== quality) throw Error('Missing WebGL2 sample for ' + scene);
  await page.screenshot({ path: path.join(out, scene + '.jpg'), type: 'jpeg', quality: 93 });
  console.log(JSON.stringify({ scene, ...metrics }));
  await page.close();
}
server.listen(0, '127.0.0.1', async () => {
  let browser;
  try {
    fs.mkdirSync(out, { recursive: true });
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH,
      args: ['--disable-webgpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    const scenes = jobs.length ? jobs : ['stockalp', 'frutt-winter', 'kerns', 'test', 'schlieren', 'hauptbahnhof-winter'];
    for (const scene of scenes) await capture(browser, 'http://127.0.0.1:' + server.address().port, scene);
  } catch (error) {
    console.error(error.message.slice(0, 500));
    process.exitCode = 1;
  } finally {
    await browser?.close();
    server.close();
  }
});
