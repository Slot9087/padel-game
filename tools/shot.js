// Takes a phone-sized screenshot of the game in a headless browser, so changes can be checked by eye.
// Usage: node tools/shot.js "<path-and-query>" <out.png> [--wait ms] [--eval "js to run in the page first"] [--w 390 --h 844] [--land]
// Needs the local server running (node tools/serve.js) and PUPPETEER_CACHE_DIR=D:/Android/puppeteer.
// Sound is switched off and saved data is isolated: each run starts from a clean profile.
const puppeteer = require('puppeteer');
const a = process.argv.slice(2), url = a[0] || '/', out = a[1] || 'shot.png';
const opt = (k, d) => { const i = a.indexOf('--' + k); return i >= 0 ? a[i + 1] : d; };
(async () => {
  const w = +opt('w', 390), h = +opt('h', 844);
  const browser = await puppeteer.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio', '--no-sandbox'] });
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.evaluateOnNewDocument(() => {
    try { const s = JSON.parse(localStorage.getItem('padel.v1') || '{}'); s.settings = Object.assign({}, s.settings, { sound: false }); localStorage.setItem('padel.v1', JSON.stringify(s)); } catch (e) {}
  });
  await page.goto('http://localhost:' + opt('port', '8377') + url, { waitUntil: 'networkidle2', timeout: 60000 });
  await new Promise((r) => setTimeout(r, +opt('wait', 2500)));
  const ev = opt('eval', '');
  if (ev) { const res = await page.evaluate(ev); if (res !== undefined) console.log('eval result:', JSON.stringify(res)); await new Promise((r) => setTimeout(r, +opt('after', 1200))); }
  await page.screenshot({ path: out });
  console.log('saved ' + out + (errors.length ? '\nERRORS:\n' + errors.join('\n') : '\nno page errors'));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
