// Tiny static file server so the game can be opened on a phone on the same wifi.
// Run: node tools/serve.js [port]
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const rootDir = path.resolve(__dirname, '..');
const port = +process.argv[2] || 8377;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
http.createServer(function (req, res) {
  let rel = decodeURIComponent(req.url.split('?')[0]);
  if (rel === '/') rel = '/index.html';
  const file = path.join(rootDir, rel);
  if (!file.startsWith(rootDir)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, function (err, data) {
    if (err) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  });
}).listen(port, '0.0.0.0', function () {
  console.log('Padel prototype: http://localhost:' + port);
  const nets = os.networkInterfaces();
  Object.keys(nets).forEach(function (k) {
    nets[k].forEach(function (n) { if (n.family === 'IPv4' && !n.internal) console.log('On your phone:   http://' + n.address + ':' + port); });
  });
});
