// Makes the Android project match appId and appName in capacitor.config.json.
// To rename the app or change its ID: edit those two lines in capacitor.config.json, then run
//   node store/apply-identity.js && node store/make-assets.js
// (and update the name in store/listing.md and privacy.html by hand).
// WARNING: once the app is on Google Play, the appId can never change. The name can.
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..'), app = path.join(root, 'android/app');
const { appId, appName } = require(path.join(root, 'capacitor.config.json'));
if (!/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(appId)) throw new Error('appId must look like app.example.game (lowercase, dots): ' + appId);
const edit = (file, fn) => { const s = fs.readFileSync(file, 'utf8'), t = fn(s); if (t !== s) { fs.writeFileSync(file, t); console.log('updated ' + path.relative(root, file)); } };
const xml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/'/g, "\'");

edit(path.join(app, 'build.gradle'), (s) => s.replace(/namespace = "[^"]*"/, `namespace = "${appId}"`).replace(/applicationId "[^"]*"/, `applicationId "${appId}"`));
edit(path.join(app, 'src/main/res/values/strings.xml'), (s) => s
  .replace(/(<string name="app_name">)[^<]*/, '$1' + xml(appName))
  .replace(/(<string name="title_activity_main">)[^<]*/, '$1' + xml(appName))
  .replace(/(<string name="package_name">)[^<]*/, '$1' + appId)
  .replace(/(<string name="custom_url_scheme">)[^<]*/, '$1' + appId));

// Move MainActivity.java into the folder that matches the new package.
const javaRoot = path.join(app, 'src/main/java');
const find = (dir) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) { const r = find(p); if (r) return r; } else if (e.name === 'MainActivity.java') return p; } return null; };
const oldFile = find(javaRoot); if (!oldFile) throw new Error('MainActivity.java not found');
const newFile = path.join(javaRoot, ...appId.split('.'), 'MainActivity.java');
const src = fs.readFileSync(oldFile, 'utf8').replace(/^package [^;]+;/m, `package ${appId};`);
if (path.resolve(oldFile) !== path.resolve(newFile)) {
  fs.mkdirSync(path.dirname(newFile), { recursive: true }); fs.writeFileSync(newFile, src); fs.rmSync(oldFile);
  for (let d = path.dirname(oldFile); d !== javaRoot && fs.readdirSync(d).length === 0; d = path.dirname(d)) fs.rmdirSync(d);
  console.log('moved MainActivity.java to ' + path.relative(root, newFile));
} else fs.writeFileSync(newFile, src);
console.log(`Android project is now "${appName}" (${appId}). Next: node store/make-assets.js, then rebuild.`);
