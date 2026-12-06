// Builds every icon, splash and store graphic from store/icon.svg. Run: node store/make-assets.js
// The app name comes from appName in capacitor.config.json; the tagline is set below.
const fs = require('fs'), path = require('path'), sharp = require('sharp');
const APP_NAME = require('../capacitor.config.json').appName;
const TAGLINE = 'Learn real padel tactics as you play';
const NAVY = '#0b1d2c', BLUE = '#1c6dd0', BALL = '#e8ff3c';

const root = path.resolve(__dirname, '..'), res = path.join(root, 'android/app/src/main/res');
const src = fs.readFileSync(path.join(__dirname, 'icon.svg'), 'utf8');
const pick = (re) => { const m = src.match(re); if (!m) throw new Error('icon.svg is missing ' + re); return m[1]; };
const defs = pick(/(<defs>[\s\S]*?<\/defs>)/);
const motifInner = pick(/<g id="motif"[^>]*>([\s\S]*?)<\/g>\s*<\/svg>/);
// The motif drawn at a given scale around the centre of a 512 box.
const motif = (scale) => `<g transform="translate(256 256) scale(${scale}) translate(-256 -256)">${motifInner}</g>`;
const svg = (w, h, body, viewBox) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${viewBox || '0 0 512 512'}">${defs}${body}</svg>`);
const bg = '<rect width="512" height="512" fill="url(#bg)"/>';
const out = async (file, buf, opts) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  let img = sharp(buf);
  if (opts && opts.resize) img = img.resize(opts.resize[0], opts.resize[1]);
  if (opts && opts.flatten) img = img.flatten({ background: NAVY });
  await img.png({ compressionLevel: 9 }).toFile(file);
};

(async () => {
  // Play listing icon: full square, Play rounds the corners itself.
  await out(path.join(__dirname, 'icon-512.png'), svg(512, 512, bg + motif(0.96)));

  // Android launcher icons.
  const dens = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
  for (const [d, k] of Object.entries(dens)) {
    const dir = path.join(res, 'mipmap-' + d), legacy = Math.round(48 * k), fg = Math.round(108 * k);
    // Legacy square (rounded) and round icons for old launchers.
    await out(path.join(dir, 'ic_launcher.png'), svg(legacy, legacy,
      `<clipPath id="c"><rect x="22" y="22" width="468" height="468" rx="96"/></clipPath><g clip-path="url(#c)">${bg}${motif(0.84)}</g>`));
    await out(path.join(dir, 'ic_launcher_round.png'), svg(legacy, legacy,
      `<clipPath id="c"><circle cx="256" cy="256" r="240"/></clipPath><g clip-path="url(#c)">${bg}${motif(0.76)}</g>`));
    // Adaptive icon layers (108dp, artwork kept inside the central 66dp safe zone).
    await out(path.join(dir, 'ic_launcher_foreground.png'), svg(fg, fg, motif(0.66)));
    await out(path.join(dir, 'ic_launcher_background.png'), svg(fg, fg, bg));
  }
  const adaptive = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
</adaptive-icon>
`;
  fs.writeFileSync(path.join(res, 'mipmap-anydpi-v26/ic_launcher.xml'), adaptive);
  fs.writeFileSync(path.join(res, 'mipmap-anydpi-v26/ic_launcher_round.xml'), adaptive);
  fs.writeFileSync(path.join(res, 'values/ic_launcher_background.xml'),
    `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${NAVY}</color>\n</resources>\n`);
  // Remove the stock Capacitor vector layers so they cannot shadow ours.
  for (const f of ['drawable-v24/ic_launcher_foreground.xml', 'drawable/ic_launcher_background.xml']) fs.rmSync(path.join(res, f), { force: true });

  // Splash screens: navy, icon motif in the middle, app name underneath.
  const splash = (w, h) => {
    const s = Math.min(w, h) * 0.42, x = (w - s) / 2, y = (h - s) / 2 - s * 0.12;
    return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${defs}
      <rect width="${w}" height="${h}" fill="${NAVY}"/>
      <svg x="${x}" y="${y}" width="${s}" height="${s}" viewBox="0 0 512 512">${motif(0.95)}</svg>
      <text x="${w / 2}" y="${y + s + s * 0.2}" text-anchor="middle" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-weight="700" font-size="${s * 0.15}" fill="#ffffff" letter-spacing="${s * 0.01}">${APP_NAME.toUpperCase()}</text>
    </svg>`);
  };
  const sizes = { mdpi: [320, 480], hdpi: [480, 800], xhdpi: [720, 1280], xxhdpi: [960, 1600], xxxhdpi: [1280, 1920] };
  for (const [d, [w, h]] of Object.entries(sizes)) {
    await out(path.join(res, `drawable-port-${d}/splash.png`), splash(w, h), { flatten: true });
    await out(path.join(res, `drawable-land-${d}/splash.png`), splash(h, w), { flatten: true });
  }
  await out(path.join(res, 'drawable/splash.png'), splash(480, 320), { flatten: true });
  await out(path.join(__dirname, 'splash-preview.png'), splash(720, 1280), { flatten: true });

  // Play feature graphic, 1024 x 500, no transparency.
  const [first, ...rest] = APP_NAME.split(' ');
  const fgSvg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="500" viewBox="0 0 1024 500">${defs}
    <linearGradient id="fgbg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#12304a"/><stop offset="1" stop-color="${NAVY}"/></linearGradient>
    <rect width="1024" height="500" fill="url(#fgbg)"/>
    <!-- court lines, seen from above, as a quiet backdrop -->
    <g fill="none" stroke="${BLUE}" stroke-width="5" opacity="0.28">
      <rect x="560" y="-40" width="620" height="580" rx="6"/>
      <line x1="560" y1="250" x2="1180" y2="250" stroke-dasharray="14 10"/>
      <line x1="740" y1="-40" x2="740" y2="540"/><line x1="1000" y1="-40" x2="1000" y2="540"/>
      <line x1="740" y1="250" x2="1000" y2="250"/>
    </g>
    <svg x="20" y="20" width="460" height="460" viewBox="0 0 512 512">${motif(0.9)}</svg>
    <text font-family="Segoe UI, Arial, Helvetica, sans-serif" font-weight="800" font-size="92" x="476" y="232"><tspan fill="#ffffff">${first.toUpperCase()}</tspan></text>
    <text font-family="Segoe UI, Arial, Helvetica, sans-serif" font-weight="800" font-size="92" x="476" y="322" fill="${BALL}">${rest.join(' ').toUpperCase()}</text>
    <text font-family="Segoe UI, Arial, Helvetica, sans-serif" font-weight="600" font-size="32" x="480" y="380" fill="#cfe1f2">${TAGLINE}</text>
  </svg>`);
  await sharp(fgSvg).resize(1024, 500).flatten({ background: NAVY }).removeAlpha().png({ compressionLevel: 9 }).toFile(path.join(__dirname, 'feature-graphic.png'));

  console.log('assets built: store/icon-512.png, store/feature-graphic.png, store/splash-preview.png, Android mipmaps and splash screens');
})().catch((e) => { console.error(e); process.exit(1); });
