// 3D view of the match: a glass court and human figures, drawn underneath the 2D canvas
// that still handles the score, buttons, menus and coaching cards.
// The game logic is unchanged: this only draws whatever state the game is in.
//
// Everything is loaded from local files (assets/models, vendor/three): the game works fully offline.
// The characters and animations are CC0 (public domain) by Quaternius: see assets/models/LICENSES.md.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const Padel = window.Padel;
const qs = new URLSearchParams(location.search);
const V = { ready: false, failed: false };
Padel.View3D = V;

// Game coordinates: x across (-5..5), y along (0..20), z up. Here: X = x, Y = z, Z = 10 - y.
const Z = (y) => 10 - y;
const MODELS = 'assets/models/';
const BODY_SCALE = 0.97;                       // the models are 1.81 m and 1.77 m tall as made
let renderer, scene, camera, ball, ballBlob, trail, yourRing, bounceRing, zoneMesh, frameEl, lastGame = null;
const players = [null, null, null, null];
const lib = { body: {}, hair: {}, clips: null, animPelvisY: 1 };

// Debug switches, all harmless when absent:
//   ?hold=smash&ht=1     freeze every player in a stroke (ht: 0 = wind-up, 1 = contact, 2 = follow-through)
//   ?hold=drive&bh=1     the backhand version
//   ?cam=close|back|side&camp=0   close-up camera on one player
const HOLD = qs.get('hold'), HOLD_T = +(qs.get('ht') || 1), HOLD_BH = qs.get('bh') === '1';
const CAM = qs.get('cam'), CAM_P = +(qs.get('camp') || 0);

function loadGLB(name) {
  return new Promise((resolve, reject) => new GLTFLoader().load(MODELS + name, resolve, undefined, reject));
}

// ------------------------------------------------------------------ small drawing helpers
function canvasTex(w, h, draw, opts) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  if (opts && opts.repeat) t.repeat.set(opts.repeat[0], opts.repeat[1]);
  return t;
}
// A tiny repeatable random number generator so the scenery is the same every time.
function rng(seed) { let s = seed; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

// Static scenery is merged into one mesh per material to keep the number of draw calls low.
function Batcher() {
  const groups = new Map(), m4 = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
  return {
    add(geo, mat, x, y, z, ry, rx) {
      e.set(rx || 0, ry || 0, 0, 'YXZ');
      geo.applyMatrix4(m4.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e), one));
      if (!groups.has(mat)) groups.set(mat, []);
      groups.get(mat).push(geo);
    },
    box(w, h, d, mat, x, y, z, ry) { this.add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, ry); },
    flush(flags) {
      for (const [mat, geos] of groups) {
        const mesh = new THREE.Mesh(mergeGeometries(geos, false), mat);
        const f = (flags && flags.get(mat)) || {};
        mesh.castShadow = !!f.cast; mesh.receiveShadow = !!f.receive;
        if (f.order) mesh.renderOrder = f.order;
        mesh.matrixAutoUpdate = false;
        scene.add(mesh);
        for (const g of geos) g.dispose();
      }
    }
  };
}

// ------------------------------------------------------------------ court and surroundings
function buildCourt() {
  const B = Batcher(), flags = new Map();
  const std = (o, f) => { const m = new THREE.MeshStandardMaterial(o); flags.set(m, f || {}); return m; };
  const lam = (o, f) => { const m = new THREE.MeshLambertMaterial(o); flags.set(m, f || {}); return m; };
  const basic = (o, f) => { const m = new THREE.MeshBasicMaterial(o); flags.set(m, f || {}); return m; };
  const R = rng(7);

  // playing surface: blue artificial grass with faint mowing bands and sand speckle
  const turf = canvasTex(256, 512, (g, w, h) => {
    for (let i = 0; i < 10; i++) { g.fillStyle = i % 2 ? '#2f74d8' : '#2a6bcb'; g.fillRect(0, i * h / 10, w, h / 10 + 1); }
    for (let i = 0; i < 5000; i++) { g.fillStyle = R() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,20,60,0.07)'; g.fillRect(R() * w, R() * h, 2, 2); }
    const v = g.createRadialGradient(w / 2, h / 2, h * 0.2, w / 2, h / 2, h * 0.62);
    v.addColorStop(0, 'rgba(255,255,255,0.05)'); v.addColorStop(1, 'rgba(0,10,40,0.16)');
    g.fillStyle = v; g.fillRect(0, 0, w, h);
  });
  const courtMat = std({ map: turf, roughness: 0.95 }, { receive: true });
  B.add(new THREE.PlaneGeometry(10, 20), courtMat, 0, 0.02, 0, 0, -Math.PI / 2);
  const apronMat = std({ color: 0x1d4a7a, roughness: 0.95 }, { receive: true });
  B.add(new THREE.PlaneGeometry(13, 23.4), apronMat, 0, 0.005, 0, 0, -Math.PI / 2);
  const paveTex = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#5d6772'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { g.fillStyle = R() < 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)'; g.fillRect(R() * w, R() * h, 3, 3); }
    g.strokeStyle = 'rgba(30,36,44,0.35)'; g.lineWidth = 2; g.strokeRect(0, 0, w, h);
  }, { repeat: [40, 40] });
  B.add(new THREE.PlaneGeometry(66, 66), std({ map: paveTex, roughness: 1 }, { receive: true }), 0, -0.01, -4, 0, -Math.PI / 2);
  const grass = canvasTex(64, 64, (g, w, h) => {
    g.fillStyle = '#4f8f4a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) { g.fillStyle = R() < 0.5 ? 'rgba(255,255,160,0.08)' : 'rgba(0,40,0,0.1)'; g.fillRect(R() * w, R() * h, 2, 2); }
  }, { repeat: [60, 60] });
  B.add(new THREE.PlaneGeometry(420, 420), lam({ map: grass }), 0, -0.03, 0, 0, -Math.PI / 2);

  // lines
  const white = std({ color: 0xf4f6f8, roughness: 0.7 }, { receive: true });
  const line = (x, z, w, d) => B.add(new THREE.PlaneGeometry(w, d), white, x, 0.028, z, 0, -Math.PI / 2);
  line(0, Z(3.05), 10, 0.06); line(0, Z(16.95), 10, 0.06); line(0, 0, 0.06, 13.9);
  line(0, 9.97, 10, 0.06); line(0, -9.97, 10, 0.06); line(-4.97, 0, 0.06, 20); line(4.97, 0, 0.06, 20);

  // glass, steel and mesh
  const glassTex = canvasTex(128, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(190,225,255,0.10)'; g.fillRect(0, 0, w, h);
    const s = g.createLinearGradient(0, h, w, 0);
    s.addColorStop(0.0, 'rgba(255,255,255,0)'); s.addColorStop(0.38, 'rgba(255,255,255,0)'); s.addColorStop(0.46, 'rgba(255,255,255,0.20)');
    s.addColorStop(0.52, 'rgba(255,255,255,0.03)'); s.addColorStop(0.60, 'rgba(255,255,255,0.13)'); s.addColorStop(0.66, 'rgba(255,255,255,0)'); s.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = s; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(230,245,255,0.55)'; g.fillRect(0, 0, 2, h); g.fillRect(w - 2, 0, 2, h); g.fillRect(0, 0, w, 3);
  });
  const glassMat = (rep) => { const t = glassTex.clone(); t.repeat.set(rep, 1); t.needsUpdate = true; return basic({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide }, { order: 2 }); };
  const glass5 = glassMat(5), glass2 = glassMat(2);
  const meshTex = canvasTex(32, 32, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(20,28,36,0.10)'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(16,24,32,0.9)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h);
  });
  const fence = (ru, rv) => { const t = meshTex.clone(); t.repeat.set(ru, rv); t.needsUpdate = true; return basic({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide }, { order: 2 }); };
  const fenceTop10 = fence(100, 10), fenceTop4 = fence(40, 10), fenceSide = fence(120, 30);
  const steel = std({ color: 0x27333f, roughness: 0.42, metalness: 0.75 }, { cast: true });
  const pane = (w, h, x, y, z, ry, mat) => B.add(new THREE.PlaneGeometry(w, h), mat, x, y, z, ry);
  // far back wall only: the near one would block the camera
  pane(10, 3, 0, 1.5, -10, 0, glass5); pane(10, 1, 0, 3.5, -10, 0, fenceTop10);
  B.box(10.1, 0.08, 0.08, steel, 0, 4, -10); B.box(10.1, 0.06, 0.06, steel, 0, 3, -10); B.box(10.1, 0.1, 0.1, steel, 0, 0.05, -10.02);
  for (const x of [-5, -3, -1, 1, 3, 5]) B.box(0.08, 4, 0.08, steel, x, 2, -10.03);
  for (const s of [-1, 1]) {
    for (const e of [-1, 1]) {
      pane(4, 3, s * 5, 1.5, e * 8, Math.PI / 2, glass2); pane(4, 1, s * 5, 3.5, e * 8, Math.PI / 2, fenceTop4);
      B.box(0.08, 0.08, 4, steel, s * 5, 4, e * 8); B.box(0.08, 4, 0.08, steel, s * 5.03, 2, e * 6); B.box(0.08, 3, 0.08, steel, s * 5.03, 1.5, e * 8);
      B.box(0.06, 0.06, 4, steel, s * 5, 3, e * 8);
    }
    B.box(0.08, 4, 0.08, steel, s * 5.03, 2, 10);
    pane(12, 3, s * 5, 1.5, 0, Math.PI / 2, fenceSide);
    B.box(0.06, 0.06, 12, steel, s * 5, 3, 0);
    for (const z of [-4, -2, 0, 2, 4]) B.box(0.06, 3, 0.06, steel, s * 5.03, 1.5, z);
  }
  // net
  const netTex = canvasTex(32, 32, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(10,16,22,0.30)'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(8,12,18,0.95)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h);
  }, { repeat: [120, 10] });
  pane(10, 0.86, 0, 0.43, 0, 0, basic({ map: netTex, transparent: true, side: THREE.DoubleSide }, { order: 3 }));
  const tape = std({ color: 0xffffff, roughness: 0.6 }, { cast: true });
  B.box(10, 0.07, 0.035, tape, 0, 0.885, 0); B.box(0.05, 0.86, 0.02, tape, 0, 0.43, 0);
  B.box(0.09, 0.98, 0.09, steel, -5, 0.49, 0); B.box(0.09, 0.98, 0.09, steel, 5, 0.49, 0);

  // ---- surroundings: neighbouring courts, a small stand, hoardings, a club house, trees and floodlights
  const miniCourt = canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = '#2a6bcb'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#eef2f5'; g.lineWidth = 2; g.strokeRect(2, 2, w - 4, h - 4);
    const sy = h * 3.05 / 20;
    g.beginPath(); g.moveTo(2, sy); g.lineTo(w - 2, sy); g.moveTo(2, h - sy); g.lineTo(w - 2, h - sy); g.moveTo(w / 2, sy); g.lineTo(w / 2, h - sy); g.stroke();
    g.fillStyle = 'rgba(10,16,22,0.8)'; g.fillRect(0, h / 2 - 2, w, 4);
  });
  miniCourt.wrapS = miniCourt.wrapT = THREE.ClampToEdgeWrapping;
  const sideCourt = std({ map: miniCourt, roughness: 0.95 }, { receive: true });
  const farGlass = basic({ color: 0xcfe6fa, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }, { order: 1 });
  for (const s of [-1, 1]) {
    const cx = s * 15.5;
    B.add(new THREE.PlaneGeometry(13, 23.4), apronMat, cx, 0.004, 0, 0, -Math.PI / 2);
    B.add(new THREE.PlaneGeometry(10, 20), sideCourt, cx, 0.02, 0, 0, -Math.PI / 2);
    pane(10, 3, cx, 1.5, -10, 0, farGlass); pane(10, 3, cx, 1.5, 10, 0, farGlass);
    for (const e of [-1, 1]) { pane(4, 3, cx - s * 5, 1.5, e * 8, Math.PI / 2, farGlass); pane(4, 3, cx + s * 5, 1.5, e * 8, Math.PI / 2, farGlass); }
    for (const x of [-5, 0, 5]) for (const z of [-10, 10]) B.box(0.08, 4, 0.08, steel, cx + x, 2, z);
    B.box(10.1, 0.08, 0.08, steel, cx, 4, -10); B.box(10.1, 0.08, 0.08, steel, cx, 4, 10);
    B.box(0.08, 0.98, 0.08, steel, cx - 5, 0.49, 0); B.box(0.08, 0.98, 0.08, steel, cx + 5, 0.49, 0);
  }
  // stand behind the far wall, with a crowd
  const concrete = std({ color: 0xa7adb5, roughness: 0.9 }, { receive: true });
  const seatBlue = std({ color: 0x2d4f86, roughness: 0.8 });
  const TIERS = 5;
  for (let i = 0; i < TIERS; i++) {
    B.box(22, 0.5, 1.0, concrete, 0, 0.25 + i * 0.5, -14.2 - i * 1.0);
    if (i) B.box(22, 0.5 * i, 1.0, concrete, 0, 0.25 * i, -14.2 - i * 1.0);
    B.box(21.6, 0.12, 0.5, seatBlue, 0, 0.56 + i * 0.5, -14.35 - i * 1.0);
  }
  B.box(22.6, 4.4, 0.3, std({ color: 0x34495e, roughness: 0.85 }), 0, 2.2, -19.4);
  B.box(23.4, 0.25, 6.2, std({ color: 0xe9edf1, roughness: 0.7 }, { cast: false }), 0, 5.2, -16.6);
  for (const x of [-11.2, 11.2]) B.box(0.2, 5.2, 0.2, steel, x, 2.6, -13.8);
  const crowdCols = [0xe74c3c, 0xf1c40f, 0x3498db, 0xecf0f1, 0x2ecc71, 0xe67e22, 0x9b59b6, 0x34495e, 0xff8fa3];
  const skins = [0xf1c9a5, 0xe0ac69, 0xc68642, 0x8d5524, 0xfbe0c8];
  const seats = [];
  for (let i = 0; i < TIERS; i++) for (let x = -10.4; x <= 10.4; x += 0.62) if (R() < 0.72) seats.push([x + (R() - 0.5) * 0.12, 0.62 + i * 0.5, -14.3 - i * 1.0]);
  const bodies = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.55, 0.26), new THREE.MeshLambertMaterial(), seats.length);
  const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 8, 6), new THREE.MeshLambertMaterial(), seats.length);
  const m4 = new THREE.Matrix4(), col = new THREE.Color();
  seats.forEach((s, i) => {
    bodies.setMatrixAt(i, m4.makeTranslation(s[0], s[1] + 0.27, s[2])); bodies.setColorAt(i, col.setHex(crowdCols[(R() * crowdCols.length) | 0]));
    heads.setMatrixAt(i, m4.makeTranslation(s[0], s[1] + 0.69, s[2] + 0.02)); heads.setColorAt(i, col.setHex(skins[(R() * skins.length) | 0]));
  });
  scene.add(bodies, heads);
  // hoardings (made-up names only)
  const board = (text, bg, fg) => std({ map: canvasTex(256, 64, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.font = '900 34px system-ui, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 2);
  }), roughness: 0.7 });
  const boards = [board('PADEL CLUB', '#0b2a4a', '#e8ff3c'), board('GLASS COURT', '#e8ff3c', '#0b2a4a'), board('OPEN 2026', '#ffffff', '#d63031'), board('BANDEJA', '#d63031', '#ffffff'), board('VIBORA', '#10ac84', '#ffffff')];
  for (let i = 0; i < 5; i++) pane(4.3, 1.0, -8.8 + i * 4.4, 0.55, -13.2, 0, boards[i]);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) pane(4.3, 1.0, s * 8.6, 0.55, -6.6 + i * 4.4 - 2.2, -s * Math.PI / 2, boards[(i + (s > 0 ? 2 : 0)) % 5]);
  const boardBack = std({ color: 0x1b2a38, roughness: 0.8 });
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) B.box(0.1, 1.1, 4.4, boardBack, s * 8.66, 0.55, -6.6 + i * 4.4 - 2.2);
  // club house off to the left, far end
  const wall = std({ color: 0xf2ece0, roughness: 0.9 }, { cast: true, receive: true });
  const winTex = canvasTex(128, 64, (g, w, h) => {
    g.fillStyle = '#f2ece0'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) { g.fillStyle = '#35556f'; g.fillRect(8 + i * 31, 14, 22, 34); g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(8 + i * 31, 14, 22, 9); }
  }, { repeat: [3, 1] });
  B.box(18, 5, 8, wall, -26, 2.5, -24);
  pane(18, 3.2, -26, 2.4, -19.98, 0, std({ map: winTex, roughness: 0.6 }));
  B.box(19.4, 0.5, 9.4, std({ color: 0xb5533c, roughness: 0.85 }, { cast: true }), -26, 5.2, -24);
  B.box(14, 4, 7, wall, 27, 2, -25); B.box(15, 0.4, 8, std({ color: 0x52616e, roughness: 0.85 }), 27, 4.2, -25);
  // floodlights
  const lampMat = basic({ color: 0xfffbe6 }), pole = std({ color: 0x27333f, roughness: 0.42, metalness: 0.75 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    B.add(new THREE.CylinderGeometry(0.07, 0.1, 8.5, 8), pole, sx * 6.3, 4.25, sz * 10.6);
    B.box(1.1, 0.35, 0.3, pole, sx * 5.9, 8.5, sz * 10.5, sx * sz * 0.6); B.box(0.95, 0.24, 0.05, lampMat, sx * 5.82, 8.44, sz * 10.42, sx * sz * 0.6);
  }
  // trees
  const trunks = [], crowns = [];
  const spots = [];
  for (let i = 0; i < 26; i++) spots.push([-46 + i * 3.7 + (R() - 0.5) * 2, -31 - R() * 9]);
  for (let i = 0; i < 9; i++) { spots.push([-36 - R() * 10, -24 + i * 6 + R() * 2]); spots.push([36 + R() * 10, -24 + i * 6 + R() * 2]); }
  for (const [x, z] of spots) {
    const h = 5 + R() * 4, r = 1.6 + R() * 1.4;
    const t = new THREE.CylinderGeometry(0.18, 0.26, h * 0.5, 6); t.translate(x, h * 0.25, z); trunks.push(t);
    const c = new THREE.IcosahedronGeometry(r, 1); c.scale(1, 1.25 + R() * 0.4, 1); c.translate(x, h * 0.5 + r * 0.9, z); crowns.push(c);
  }
  scene.add(new THREE.Mesh(mergeGeometries(trunks), new THREE.MeshLambertMaterial({ color: 0x6b4a32 })));
  const crownMesh = new THREE.Mesh(mergeGeometries(crowns), new THREE.MeshLambertMaterial({ color: 0x3f8a45, flatShading: true }));
  scene.add(crownMesh);
  // distant hills hide the hard edge of the world
  const hill = new THREE.CylinderGeometry(190, 190, 16, 48, 1, true);
  const hp = hill.attributes.position;
  for (let i = 0; i < hp.count; i++) if (hp.getY(i) > 0) hp.setY(i, 4 + 9 * (0.5 + 0.5 * Math.sin(i * 1.7) * Math.cos(i * 0.6)));
  scene.add(new THREE.Mesh(hill, new THREE.MeshBasicMaterial({ color: 0x86b89a, side: THREE.BackSide, fog: false })));
  B.flush(flags);

  // sky: a gradient dome with a soft sun glow, and a few clouds
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 12), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { sunDir: { value: new THREE.Vector3(-9, 14, 10).normalize() } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vDir; uniform vec3 sunDir;
      void main(){ vec3 d = normalize(vDir); float h = clamp(d.y, 0.0, 1.0);
        vec3 c = mix(vec3(0.80, 0.90, 0.98), vec3(0.20, 0.50, 0.88), pow(h, 0.55));
        c += vec3(1.0, 0.85, 0.6) * pow(max(dot(d, sunDir), 0.0), 24.0) * 0.35;
        gl_FragColor = vec4(c, 1.0); }`
  }));
  sky.renderOrder = -10; scene.add(sky);
  const cloudTex = canvasTex(128, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (const [x, y, r] of [[40, 38, 22], [64, 30, 26], [88, 38, 22], [54, 42, 18], [76, 44, 18]]) {
      const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }
  });
  const cloudMat = new THREE.MeshBasicMaterial({ map: cloudTex, transparent: true, depthWrite: false, fog: false, opacity: 0.9 });
  for (const [x, y, z, s] of [[-70, 62, -200, 60], [40, 80, -210, 80], [120, 55, -190, 50], [-150, 70, -160, 70], [10, 48, -220, 44]]) {
    const c = new THREE.Mesh(new THREE.PlaneGeometry(s, s * 0.45), cloudMat); c.position.set(x, y, z); c.renderOrder = -9; scene.add(c);
  }

  // ball, with a blob shadow straight below it (so its height reads) and a short trail
  ball = new THREE.Mesh(new THREE.SphereGeometry(0.09, 20, 14), new THREE.MeshStandardMaterial({ color: 0xe8ff3c, emissive: 0x8a9a00, emissiveIntensity: 0.8, roughness: 0.55 }));
  ball.castShadow = true; scene.add(ball);
  const blobTex = canvasTex(64, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h); const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.28)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  V.blobMat = new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false });
  V.blobGeo = new THREE.PlaneGeometry(1, 1); V.blobGeo.rotateX(-Math.PI / 2);
  ballBlob = new THREE.Mesh(V.blobGeo, V.blobMat.clone()); ballBlob.renderOrder = 1; scene.add(ballBlob);
  const N = 14, tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  tg.setAttribute('age', new THREE.BufferAttribute(new Float32Array(N), 1));
  trail = new THREE.Points(tg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { size: { value: 1 } },
    vertexShader: 'attribute float age; varying float vA; uniform float size; void main(){ vA = age; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = size * (0.25 + 0.75 * age) / -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying float vA; void main(){ vec2 d = gl_PointCoord - 0.5; float r = dot(d, d) * 4.0; if (r > 1.0) discard; gl_FragColor = vec4(0.93, 1.0, 0.45, (1.0 - r) * vA * 0.42); }'
  }));
  trail.frustumCulled = false; trail.userData = { n: N, last: new THREE.Vector3(), fill: 0 };
  scene.add(trail);

  const flat = (geo, c, op) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, side: THREE.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = 0.04; m.renderOrder = 1; scene.add(m); return m; };
  yourRing = flat(new THREE.RingGeometry(0.5, 0.62, 40), 0xffd23f, 0.95);
  bounceRing = flat(new THREE.RingGeometry(0.42, 0.54, 36), 0xffd23f, 0.95);
  zoneMesh = flat(new THREE.PlaneGeometry(1, 1), 0xffd23f, 0.32);
}

// ------------------------------------------------------------------ racket
// Local axes: +Y runs from the butt of the handle to the tip of the head, +Z is the hitting face.
const holeTex = () => canvasTex(64, 64, (g, w, h) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,0.6)';
  g.beginPath(); g.arc(w / 2, h / 2, w * 0.2, 0, 7); g.fill();
});
let HOLES = null, RACKET_MAT = null;
function makeRacket(col, shape) {
  const g = new THREE.Group();
  const widest = shape === 'diamond' ? 0.37 : shape === 'tear' ? 0.33 : 0.3, w = 0.125;
  const s = new THREE.Shape();
  s.moveTo(-0.022, 0.17);
  s.bezierCurveTo(-0.05, 0.2, -w, widest - 0.09, -w, widest);
  s.bezierCurveTo(-w, widest + 0.08, -0.07, 0.455, 0, 0.455);
  s.bezierCurveTo(0.07, 0.455, w, widest + 0.08, w, widest);
  s.bezierCurveTo(w, widest - 0.09, 0.05, 0.2, 0.022, 0.17);
  s.lineTo(-0.022, 0.17);
  const hg = new THREE.ExtrudeGeometry(s, { depth: 0.026, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2, curveSegments: 10 });
  hg.translate(0, 0, -0.013);
  if (!HOLES) { HOLES = holeTex(); HOLES.repeat.set(36, 36); RACKET_MAT = new THREE.MeshStandardMaterial({ map: HOLES, vertexColors: true, roughness: 0.45 }); }
  // one mesh, coloured by vertex: the two faces in the racket colour, the rim white, the grip dark
  const hd = new THREE.CylinderGeometry(0.017, 0.019, 0.185, 10).toNonIndexed(); hd.translate(0, 0.0925, 0);
  const paint = (geo, pick) => {
    const p = geo.attributes.position, n = geo.attributes.normal, c = new Float32Array(p.count * 3), k = new THREE.Color();
    for (let i = 0; i < p.count; i++) { k.set(pick(n.getZ(i))); c[i * 3] = k.r; c[i * 3 + 1] = k.g; c[i * 3 + 2] = k.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  };
  paint(hg, (nz) => (Math.abs(nz) > 0.9 ? col : '#f2f2f2'));
  paint(hd, () => '#15181c');
  const uv = hd.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0, 0);     // the grip uses a plain corner of the hole pattern
  hg.clearGroups();
  const mesh = new THREE.Mesh(mergeGeometries([hg, hd], false), RACKET_MAT);
  mesh.castShadow = true;
  g.add(mesh);
  return g;
}

// ------------------------------------------------------------------ kit: clothes are painted onto the body in the shader
// The body model is a plain figure with one skin texture. Shirt, shorts, socks and shoes are zones measured
// on the model in its rest pose (arms straight out), so they follow the body however it moves.
const KIT_GLSL = `
uniform vec4 uKitA; uniform vec4 uKitB; uniform vec3 uKitC;
float kitZone(vec3 p) {
  float ax = abs(p.x);
  if (p.y < uKitA.x) return 4.0;
  if (p.y < uKitA.y) return 3.0;
  if (p.y > uKitA.w - 0.05 && ax < uKitB.w && p.y < uKitB.x + 0.07) {
    vec3 d = p - vec3(0.0, uKitB.x + 0.035, uKitB.y);
    d.z *= 0.75;
    float r = length(d);
    if (r > uKitB.z + 0.014) return 1.0;
    if (r > uKitB.z) return 1.5;
    return 0.0;
  }
  if (p.y > uKitA.z && p.y <= uKitA.w && ax < 0.32) return 2.0;
  return 0.0;
}`;
function kitMaterial(src) {
  const m = src.clone();
  const U = m.userData.kit = {
    uKitA: { value: new THREE.Vector4() }, uKitB: { value: new THREE.Vector4() }, uKitC: { value: new THREE.Vector3() },
    uShirt: { value: new THREE.Color() }, uShorts: { value: new THREE.Color() }, uShoe: { value: new THREE.Color() },
    uAccent: { value: new THREE.Color() }, uSkin: { value: new THREE.Color(1, 1, 1) }
  };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBind;\n' + KIT_GLSL)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vBind = position;
        float kzv = kitZone(position);
        transformed += normalize(objectNormal) * (kzv > 3.5 ? 0.0 : kzv > 2.5 ? 0.004 : kzv > 1.75 ? 0.016 : kzv > 0.5 ? 0.009 : 0.0);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBind;\nuniform vec3 uShirt; uniform vec3 uShorts; uniform vec3 uShoe; uniform vec3 uAccent; uniform vec3 uSkin;\n' + KIT_GLSL)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float kz = kitZone(vBind);
        if (kz > 3.5) discard;                 // the bare foot is hidden inside the shoe
        if (kz < 0.5) diffuseColor.rgb = min(diffuseColor.rgb * uSkin, vec3(1.0));
        else if (kz < 1.25) {
          vec3 c = uShirt; float pat = uKitC.x; float cy = vBind.y - uKitC.y;
          if (pat > 0.5 && pat < 1.5 && abs(cy) < 0.045) c = uAccent;
          if (pat > 1.5 && pat < 2.5 && abs(cy * 0.8 + vBind.x * 0.75) < 0.05) c = uAccent;
          if (pat > 2.5 && vBind.x > 0.0) c = uAccent;
          if (abs(vBind.x) > uKitB.w - 0.022) c = uAccent;
          diffuseColor.rgb = c;
        }
        else if (kz < 1.75) diffuseColor.rgb = uAccent;
        else if (kz < 2.5) diffuseColor.rgb = (abs(vBind.x) > uKitC.z && abs(vBind.z + 0.03) < 0.02) ? uAccent : uShorts;
        else if (kz < 3.5) diffuseColor.rgb = vec3(0.93);
        else diffuseColor.rgb = vBind.y < 0.022 ? vec3(0.9) : uShoe;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n if (kz > 0.5) roughnessFactor = 0.92;');
  };
  m.customProgramCacheKey = () => 'padel-kit';
  return m;
}

// ------------------------------------------------------------------ strokes
// A pose says where things are, in the frame of the player's chest:
//   x = towards the racket side, y = up, z = forwards (towards the net).
//   h = racket hand, as a fraction of arm length from the racket shoulder;  r = which way the racket points;
//   n = which way the palm (and so the racket face) looks;  pole = where the elbow tends;
//   l = the other hand, from its own shoulder (x = out to its side);  lg = 1 puts it on the racket throat instead;
//   turn = body turn (+ = racket shoulder coming through), lean = bend forward, crouch, hop.
function pose(h, r, n, turn, o) {
  o = o || {};
  return { h: new THREE.Vector3(...h), r: new THREE.Vector3(...r).normalize(), n: new THREE.Vector3(...n).normalize(),
    pole: new THREE.Vector3(...(o.pole || [0.5, -1, -0.35])), l: new THREE.Vector3(...(o.l || [0.25, -0.55, 0.3])),
    turn: turn, lean: o.lean || 0, crouch: o.crouch || 0, hop: o.hop || 0, lg: o.lg || 0, lw: o.lw === undefined ? 1 : o.lw };
}
const READY = pose([-0.12, -0.6, 0.55], [-0.38, 0.72, 0.58], [-1, 0, 0.3], 0, { pole: [0.7, -1, -0.2], lean: 0.1, crouch: 0.3, lg: 1 });
// Each stroke: B = wind-up, C = contact, F = follow-through; then tc, tf, tr = seconds to contact, to the finish, and back to ready.
const TROPHY = pose([0.5, 0.42, -0.28], [-0.25, 0.75, -0.6], [0.6, 0.1, 0.8], -1.0, { pole: [1, 0.1, -0.5], l: [0.2, 0.8, 0.5], lean: -0.14, crouch: 0.3 });
const STROKES = {
  drive: { tc: 0.07, tf: 0.26, tr: 0.32,
    B: pose([0.72, -0.5, -0.22], [0.5, 0.55, -0.67], [0.7, -0.1, 0.7], -0.95, { l: [0.15, -0.25, 0.6], lean: 0.12, crouch: 0.55 }),
    C: pose([0.62, -0.52, 0.55], [0.86, -0.3, 0.3], [-0.1, 0.12, 1], -0.1, { l: [0.4, -0.45, 0.3], lean: 0.16, crouch: 0.5 }),
    F: pose([-0.42, 0.08, 0.6], [-0.45, 0.8, -0.3], [-0.85, -0.3, 0.4], 0.7, { pole: [0.6, -0.6, 0.6], l: [0.3, -0.6, 0.1], lean: 0.1, crouch: 0.3 }) },
  lob: { tc: 0.08, tf: 0.34, tr: 0.36,
    B: pose([0.66, -0.74, -0.12], [0.5, -0.45, -0.74], [0.4, 0.6, 0.6], -0.75, { l: [0.15, -0.3, 0.55], lean: 0.2, crouch: 0.8 }),
    C: pose([0.5, -0.66, 0.56], [0.82, -0.5, 0.25], [-0.1, 0.6, 0.8], -0.1, { l: [0.35, -0.45, 0.3], lean: 0.1, crouch: 0.55 }),
    F: pose([0.12, 0.6, 0.62], [0.05, 0.9, 0.42], [-0.6, -0.25, 0.75], 0.3, { pole: [0.9, -0.6, 0], l: [0.3, -0.6, 0.15], lean: -0.06, crouch: 0.05 }) },
  chiquita: { tc: 0.09, tf: 0.3, tr: 0.3,
    B: pose([0.66, -0.6, 0.08], [0.72, 0.25, -0.62], [0.5, 0.2, 0.8], -0.45, { l: [0.2, -0.35, 0.5], lean: 0.18, crouch: 0.6 }),
    C: pose([0.56, -0.62, 0.5], [0.85, -0.38, 0.3], [-0.1, 0.35, 0.93], -0.1, { l: [0.35, -0.45, 0.3], lean: 0.16, crouch: 0.55 }),
    F: pose([0.3, -0.38, 0.8], [0.55, 0.3, 0.78], [-0.6, 0.45, 0.6], 0.2, { l: [0.3, -0.55, 0.2], lean: 0.12, crouch: 0.4 }) },
  volley: { tc: 0.05, tf: 0.17, tr: 0.26,
    B: pose([0.6, -0.06, 0.25], [0.3, 0.9, -0.25], [0.2, 0.2, 0.95], -0.5, { pole: [0.8, -0.8, -0.2], l: [0.2, -0.3, 0.5], lean: 0.12, crouch: 0.4 }),
    C: pose([0.55, -0.16, 0.72], [0.45, 0.86, 0.15], [-0.1, -0.1, 1], -0.15, { pole: [0.8, -0.8, -0.2], l: [0.35, -0.4, 0.3], lean: 0.16, crouch: 0.45 }),
    F: pose([0.32, -0.36, 0.84], [0.35, 0.72, 0.58], [-0.3, -0.5, 0.8], 0.12, { pole: [0.8, -0.8, -0.2], l: [0.3, -0.5, 0.2], lean: 0.18, crouch: 0.4 }) },
  serve: { tc: 0.08, tf: 0.3, tr: 0.36,
    B: pose([0.6, -0.62, -0.25], [0.45, 0.1, -0.88], [0.6, 0.2, 0.75], -0.6, { l: [0.1, -0.42, 0.62], lean: 0.12, crouch: 0.4 }),
    C: pose([0.5, -0.7, 0.45], [0.78, -0.55, 0.3], [-0.1, 0.3, 0.95], -0.1, { l: [0.3, -0.5, 0.3], lean: 0.14, crouch: 0.4 }),
    F: pose([0.02, -0.05, 0.78], [0.1, 0.8, 0.6], [-0.8, -0.2, 0.55], 0.3, { l: [0.3, -0.6, 0.15], lean: 0.08, crouch: 0.2 }) },
  smash: { tc: 0.07, tf: 0.28, tr: 0.36,
    B: TROPHY,
    C: pose([0.22, 0.93, 0.3], [0.05, 0.95, 0.3], [0, -0.3, 0.95], 0.05, { pole: [1, 0, -0.4], l: [0.05, -0.35, 0.35], lean: 0.05, crouch: 0, hop: 1 }),
    F: pose([-0.5, -0.6, 0.42], [-0.45, -0.8, 0.3], [-0.5, 0.5, -0.7], 0.65, { pole: [0.7, -0.5, 0.5], l: [0.1, -0.45, 0.3], lean: 0.42, crouch: 0.45, hop: 0.25 }) },
  bandeja: { tc: 0.09, tf: 0.38, tr: 0.36,
    B: TROPHY,
    C: pose([0.52, 0.6, 0.42], [0.3, 0.9, 0.3], [-0.2, -0.25, 0.95], -0.55, { pole: [1, -0.2, -0.3], l: [0.25, 0.1, 0.55], lean: 0, crouch: 0.2 }),
    F: pose([-0.22, -0.3, 0.66], [-0.62, 0.15, 0.77], [-0.4, -0.8, -0.4], 0.15, { pole: [0.7, -0.7, 0.3], l: [0.25, -0.5, 0.2], lean: 0.14, crouch: 0.35 }) },
  vibora: { tc: 0.08, tf: 0.34, tr: 0.36,
    B: TROPHY,
    C: pose([0.74, 0.34, 0.42], [0.62, 0.72, 0.3], [-0.45, 0.05, 0.9], -0.35, { pole: [0.8, -0.5, -0.5], l: [0.25, 0, 0.5], lean: 0.04, crouch: 0.25 }),
    F: pose([-0.52, -0.12, 0.42], [-0.8, 0.3, -0.5], [-0.3, -0.6, 0.75], 0.75, { pole: [0.5, -0.7, 0.5], l: [0.25, -0.5, 0.15], lean: 0.16, crouch: 0.4 }) },
  // backhand side: used for the low strokes when the ball is on the other side of the body
  backhand: { tc: 0.07, tf: 0.26, tr: 0.32,
    B: pose([-0.62, -0.46, 0.34], [-0.55, 0.5, -0.67], [0.6, 0.1, -0.8], 0.95, { pole: [0.2, -1, 0.3], l: [-0.1, -0.5, 0.45], lean: 0.14, crouch: 0.55 }),
    C: pose([-0.2, -0.5, 0.76], [-0.78, -0.25, 0.57], [0.5, -0.1, -0.86], 0.3, { pole: [0.7, -0.7, 0.2], l: [0.2, -0.6, 0.05], lean: 0.16, crouch: 0.5 }),
    F: pose([0.7, -0.08, 0.5], [0.55, 0.62, 0.55], [0.8, -0.1, -0.6], -0.4, { pole: [0.6, -0.8, -0.2], l: [0.35, -0.6, -0.25], lean: 0.1, crouch: 0.3 }) },
  backvolley: { tc: 0.05, tf: 0.17, tr: 0.26,
    B: pose([-0.4, -0.1, 0.42], [-0.5, 0.85, -0.15], [0.5, 0.1, -0.86], 0.55, { pole: [0.4, -1, 0.2], l: [-0.05, -0.2, 0.5], lean: 0.12, crouch: 0.4 }),
    C: pose([-0.18, -0.2, 0.78], [-0.55, 0.8, 0.22], [0.4, 0.1, -0.9], 0.25, { pole: [0.6, -0.8, 0.1], l: [0.25, -0.5, 0.15], lean: 0.16, crouch: 0.45 }),
    F: pose([0.16, -0.36, 0.84], [-0.2, 0.7, 0.68], [0.6, 0.3, -0.7], 0, { pole: [0.7, -0.8, 0], l: [0.3, -0.55, 0], lean: 0.18, crouch: 0.4 }) }
};
const OVERHEAD = { smash: 1, bandeja: 1, vibora: 1 };
function lerpPose(out, a, b, t) {
  out.h.lerpVectors(a.h, b.h, t); out.r.lerpVectors(a.r, b.r, t); out.n.lerpVectors(a.n, b.n, t);
  out.pole.lerpVectors(a.pole, b.pole, t); out.l.lerpVectors(a.l, b.l, t);
  for (const k of ['turn', 'lean', 'crouch', 'hop', 'lg', 'lw']) out[k] = a[k] + (b[k] - a[k]) * t;
  return out;
}
const copyPose = (p) => lerpPose(pose([0, 0, 0], [0, 1, 0], [0, 0, 1], 0), p, p, 0);
const smooth = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const tmpPose = pose([0, 0, 0], [0, 1, 0], [0, 0, 1], 0);

// ------------------------------------------------------------------ characters
const ARM = ['clavicle', 'upperarm', 'lowerarm', 'hand'];
const FINGERS = ['index', 'middle', 'ring', 'pinky'];
// Measurements taken once from each body model in its rest pose (model space: +Z forward, +X the figure's left).
function measure(gltf) {
  const root = gltf.scene; root.updateMatrixWorld(true);
  const pos = (n) => root.getObjectByName(n).getWorldPosition(new THREE.Vector3());
  const quat = (n) => root.getObjectByName(n).getWorldQuaternion(new THREE.Quaternion());
  const M = { q: {}, side: {} };
  for (const n of ['spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', 'pelvis']) M.q[n] = quat(n);
  for (const s of ['r', 'l']) {
    const S = M.side[s] = { q: {}, curl: [] };
    for (const b of ARM) S.q[b] = quat(b + '_' + s);
    const up = pos('upperarm_' + s), lo = pos('lowerarm_' + s), ha = pos('hand_' + s);
    S.aUp = lo.clone().sub(up).normalize(); S.aFore = ha.clone().sub(lo).normalize();
    S.L1 = lo.distanceTo(up); S.L2 = ha.distanceTo(lo);
    // the hand: which way the fingers run, which way the knuckles run (towards the thumb), which way the palm looks
    const fingers = pos('middle_01_' + s).sub(ha).normalize();
    const across = pos('index_01_' + s).sub(pos('pinky_01_' + s)).normalize();
    const palm = new THREE.Vector3().crossVectors(fingers, across).normalize();
    if (palm.y > 0) palm.negate();                                  // the rest pose has the palms facing down
    across.crossVectors(palm, fingers).normalize(); if (across.z < 0) across.negate();
    // racket held like a hammer: handle along the knuckles, head out past the thumb and tipped a little towards the fingers
    const axis = across.clone().multiplyScalar(0.96).addScaledVector(fingers, 0.28).normalize();
    const face = palm.clone().addScaledVector(axis, -palm.dot(axis)).normalize();
    const X = new THREE.Vector3().crossVectors(axis, face);
    const Rb = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, axis, face));
    S.gripQ = S.q.hand.clone().invert().multiply(Rb);              // racket orientation in the hand's own frame
    const centre = ha.clone().addScaledVector(fingers, 0.082).addScaledVector(palm, 0.028);
    const butt = centre.clone().addScaledVector(axis, -0.07);
    S.gripP = root.getObjectByName('hand_' + s).worldToLocal(butt.clone());
    // a simple trainer over the foot (the model itself is barefoot), built round the foot in the rest pose
    {
      const foot = pos('foot_' + s), toe = pos('ball_' + s);
      const g = new THREE.SphereGeometry(1, 14, 10), p = g.attributes.position, col = new Float32Array(p.count * 3);
      const L = 0.138, cz = toe.z - 0.05;
      for (let i = 0; i < p.count; i++) {
        const z0 = p.getZ(i), z = Math.sign(z0) * Math.pow(Math.abs(z0), 0.62), k = Math.hypot(p.getX(i), p.getY(i)) || 1;
        const x = p.getX(i) / k * Math.pow(k, 0.7);                       // blunter than a ball: a rounded box
        let y = p.getY(i) * 0.5 + 0.5;                                  // 0 at the sole, 1 at the top
        const top = z > 0 ? 0.105 - 0.05 * z * z : 0.105 + 0.03 * z * z; // lower over the toes, higher round the ankle
        const wdt = 0.056 * (1 - 0.18 * Math.max(0, -z));
        const sole = y < 0.22;
        p.setXYZ(i, foot.x + x * wdt * (sole ? 1.04 : 1), sole ? (y < 0.08 ? 0 : 0.016) : y * top, cz + z * L);
        const c = sole ? 0.86 : 1; col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = c;
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.applyMatrix4(root.getObjectByName('foot_' + s).matrixWorld.clone().invert());
      g.computeVertexNormals();
      S.shoe = g;
    }
    // fingers wrapped round the handle: fixed rotations worked out here, applied every frame
    const curlAxis = new THREE.Vector3().crossVectors(fingers, palm).normalize();
    const curled = (name, parentQ, angle) => {
      const qb = quat(name), qc = new THREE.Quaternion().setFromAxisAngle(curlAxis, angle).multiply(qb);
      return { name, local: parentQ.clone().invert().multiply(qc), world: qc };
    };
    for (const f of FINGERS) {
      const a = curled(f + '_01_' + s, S.q.hand, 1.15), b = curled(f + '_02_' + s, a.world, 2.45), c = curled(f + '_03_' + s, b.world, 3.3);
      S.curl.push(a, b, c);
    }
    const thumbAxis = fingers.clone();
    const t1 = (() => { const qb = quat('thumb_01_' + s), qc = new THREE.Quaternion().setFromAxisAngle(thumbAxis, s === 'r' ? 0.5 : -0.5).multiply(qb); return { name: 'thumb_01_' + s, local: S.q.hand.clone().invert().multiply(qc), world: qc }; })();
    S.curl.push(t1);
  }
  // where the clothes start and stop
  const neck = pos('neck_01'), thigh = pos('thigh_r'), pelvis = pos('pelvis'), foot = pos('foot_r'), upR = pos('upperarm_r'), loR = pos('lowerarm_r'), sp3 = pos('spine_03');
  M.kit = { shoeTop: foot.y + 0.035, sockTop: foot.y + 0.115, hem: thigh.y - 0.27, waist: pelvis.y + 0.1, neckY: neck.y, neckZ: neck.z, chestY: sp3.y + 0.03,
    sleeve: Math.abs(upR.x) + 0.5 * (Math.abs(loR.x) - Math.abs(upR.x)), shoulder: Math.abs(upR.x), hipX: Math.abs(thigh.x) + 0.035 };
  M.pelvisY = root.getObjectByName('pelvis').position.length();
  return M;
}

const DEFAULT_LOOK = { skin: '#f1c9a5', hair: '#3b2a1a', hairStyle: 'short', shirt: '#ffd23f', pattern: 'plain', accent: '#ffffff', bottoms: 'shorts', bottomsCol: '#16202b', shoes: '#ffffff', racket: '#2d3436', racketShape: 'round', hand: 'right' };
// The other three players: partner in the warm kit, opponents in red and pink.
const CAST = [
  null,
  { sex: 'female', skin: '#f1c9a5', hair: '#1e1e1e', hairStyle: 'long', shirt: '#ff9f43', accent: '#ffffff', bottomsCol: '#16202b', shoes: '#ffffff', racket: '#0984e3', racketShape: 'tear' },
  { sex: 'male', skin: '#c68642', hair: '#2a1a10', hairStyle: 'bald', shirt: '#e8344e', accent: '#ffffff', bottomsCol: '#1b2233', shoes: '#f4f4f4', racket: '#2d3436', racketShape: 'diamond' },
  { sex: 'female', skin: '#f1c9a5', hair: '#d6a45c', hairStyle: 'bun', shirt: '#ff5c8a', accent: '#ffffff', bottomsCol: '#4a1030', shoes: '#ffffff', racket: '#6c5ce7', racketShape: 'round' }
];
const HAIR_FILE = { short: 'hair_short', long: 'hair_long', bun: 'hair_bun', bald: 'hair_buzzed' };
const PATTERN = { plain: 0, stripe: 1, sash: 2, halves: 3 };
const SKIN_REF = new THREE.Color(0xa87552);                       // average colour of the skin texture

function makePlayer(sex, i) {
  const src = lib.body[sex], M = src.M;
  const obj = SkeletonUtils.clone(src.gltf.scene);
  obj.scale.setScalar(BODY_SCALE);
  const P = { obj, sex, M, i, yaw: i < 2 ? Math.PI : 0, px: 0, pz: 0, first: true, bones: {}, saved: [], hairKey: '', lookKey: '',
    pose: copyPose(READY), strike: null, prep: 0, prepKey: null, lastSwingT: null, press: null, wasVolley: false, run: 0, moveYaw: false, hand: 'r' };
  obj.traverse((o) => {
    if (o.isBone) P.bones[o.name] = o;
    if (o.isMesh) {
      o.castShadow = o.material.name === 'Body'; o.frustumCulled = false;
      if (o.material.name === 'Body') { o.material = kitMaterial(o.material); P.bodyMat = o.material; }
      else if (o.material.name === 'Brows') { o.material = o.material.clone(); P.browMat = o.material; }
    }
  });
  scene.add(obj);
  // animations: the clips were made on a slightly different body, so scale the hip movement to this one
  const mixer = P.mixer = new THREE.AnimationMixer(obj);
  const k = M.pelvisY / lib.animPelvisY;
  const act = (name) => {
    const c = lib.clips[name].clone();
    for (const t of c.tracks) if (t.name.endsWith('.position')) { t.values = t.values.map((v) => v * k); }
    const a = mixer.clipAction(c); a.play(); a.setEffectiveWeight(0); return a;
  };
  P.act = { idle: act('Idle_Loop'), crouch: act('Crouch_Idle_Loop'), walk: act('Walk_Loop'), jog: act('Jog_Fwd_Loop'), sprint: act('Sprint_Loop'), jump: act('Jump_Loop') };
  P.act.idle.setEffectiveWeight(1);
  mixer.update(i * 0.37);
  // bones this view moves itself; their animated values are kept so nothing builds up from frame to frame
  const mine = ['spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', 'thigh_r', 'thigh_l', 'foot_r', 'foot_l'];
  for (const s of ['r', 'l']) { for (const b of ARM) mine.push(b + '_' + s); for (const c of M.side[s].curl) mine.push(c.name); }
  P.saved = mine.map((n) => ({ b: P.bones[n], q: P.bones[n].quaternion.clone() }));
  // soft blob under the feet
  P.blob = new THREE.Mesh(V.blobGeo, V.blobMat); P.blob.scale.set(1.15, 1, 1.15); P.blob.renderOrder = 1; scene.add(P.blob);
  P.hairSlot = new THREE.Group(); P.bones.Head.add(P.hairSlot);
  P.shoeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
  for (const s of ['r', 'l']) { const m = new THREE.Mesh(M.side[s].shoe, P.shoeMat); m.castShadow = true; m.frustumCulled = false; P.bones['foot_' + s].add(m); }
  return P;
}

function dress(P, look) {
  const key = JSON.stringify([look.skin, look.hair, look.hairStyle, look.shirt, look.pattern, look.accent, look.bottomsCol, look.shoes, look.racket, look.racketShape, look.hand]);
  if (key === P.lookKey) return;
  P.lookKey = key;
  const K = P.M.kit, U = P.bodyMat.userData.kit, female = P.sex === 'female';
  U.uKitA.value.set(K.shoeTop, K.sockTop, K.hem + (female ? 0.07 : 0), K.waist);
  U.uKitB.value.set(K.neckY, K.neckZ, female ? 0.1 : 0.088, female ? K.shoulder + 0.035 : K.sleeve);
  U.uKitC.value.set(PATTERN[look.pattern] || 0, K.chestY, K.hipX);
  U.uShirt.value.set(look.shirt); U.uShorts.value.set(look.bottomsCol); U.uShoe.value.set(look.shoes); P.shoeMat.color.set(look.shoes); U.uAccent.value.set(look.accent || '#ffffff');
  const s = new THREE.Color(look.skin);
  U.uSkin.value.setRGB(Math.min(2.4, s.r / SKIN_REF.r), Math.min(2.4, s.g / SKIN_REF.g), Math.min(2.4, s.b / SKIN_REF.b));
  const hairCol = new THREE.Color(look.hair);
  if (P.browMat) P.browMat.color.copy(hairCol).multiplyScalar(0.6);
  const style = HAIR_FILE[look.hairStyle] || 'hair_short';
  if (P.hairKey !== style) {
    P.hairKey = style;
    P.hairSlot.clear();
    const h = lib.hair[style].scene.clone(true);
    h.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.castShadow = true; P.hairMat = o.material; } });
    P.hairSlot.add(h);
  }
  if (P.hairMat) { P.hairMat.color.copy(hairCol); if (look.hairStyle === 'bald') P.hairMat.color.lerp(new THREE.Color(look.skin), 0.35); }
  // racket, in the playing hand
  const hand = look.hand === 'left' ? 'l' : 'r';
  const rk = [look.racket, look.racketShape, hand].join();
  if (P.racketKey !== rk) {
    P.racketKey = rk; P.hand = hand;
    if (P.racket) P.racket.removeFromParent();
    const r = P.racket = makeRacket(look.racket, look.racketShape), S = P.M.side[hand];
    r.position.copy(S.gripP); r.quaternion.copy(S.gripQ);
    P.bones['hand_' + hand].add(r);
  }
}

// The human can be drawn with either body: the skirt option picks the woman's.
const humans = {};
function humanPlayer(look) {
  const sex = look && look.bottoms === 'skirt' ? 'female' : 'male';
  if (!humans[sex]) humans[sex] = makePlayer(sex, 0);
  for (const k in humans) { const on = k === sex; if (!on) { humans[k].obj.visible = false; humans[k].blob.visible = false; } }
  if (players[0] !== humans[sex]) { if (players[0]) { humans[sex].yaw = players[0].yaw; } humans[sex].first = true; players[0] = humans[sex]; }
  dress(players[0], Object.assign({}, DEFAULT_LOOK, look));
  return players[0];
}

// ---- moving the skeleton
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _C = new THREE.Quaternion(), _Ci = new THREE.Quaternion();
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _T = new THREE.Vector3(), _E = new THREE.Vector3(), _u = new THREE.Vector3(), _f = new THREE.Vector3(), _pole = new THREE.Vector3();
const _D1 = new THREE.Quaternion(), _D2 = new THREE.Quaternion(), _qUp = new THREE.Quaternion(), _qFore = new THREE.Quaternion(), _qHand = new THREE.Quaternion();
const _m = new THREE.Matrix4(), _X = new THREE.Vector3(), _Y = new THREE.Vector3(), _Zv = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

// Two-bone reach: put the hand at T (model units from the shoulder, chest frame), elbow towards the pole.
// handQ, if given, is the hand's orientation in the chest frame; otherwise the wrist stays straight.
function solveArm(P, s, T, pole, handQ, weight) {
  if (weight <= 0.001) return;
  const S = P.M.side[s], B = P.bones;
  let d = T.length();
  const max = (S.L1 + S.L2) * 0.985, min = Math.abs(S.L1 - S.L2) + 0.05;
  if (d > max) { T.multiplyScalar(max / d); d = max; } else if (d < min) { T.multiplyScalar(min / Math.max(d, 1e-4)); d = min; }
  const cosA = (S.L1 * S.L1 + d * d - S.L2 * S.L2) / (2 * S.L1 * d), sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  _u.copy(T).divideScalar(d);
  _pole.copy(pole).addScaledVector(_u, -pole.dot(_u));
  if (_pole.lengthSq() < 1e-6) _pole.set(0, -1, 0).addScaledVector(_u, _u.y);
  _pole.normalize();
  _E.copy(_u).multiplyScalar(S.L1 * cosA).addScaledVector(_pole, S.L1 * sinA);
  _f.copy(T).sub(_E).normalize(); _u.copy(_E).normalize();
  _D1.setFromUnitVectors(S.aUp, _u);
  _qUp.copy(_D1).multiply(S.q.upperarm);
  _v.copy(S.aFore).applyQuaternion(_D1);
  _D2.setFromUnitVectors(_v, _f).multiply(_D1);
  _qFore.copy(_D2).multiply(S.q.lowerarm);
  if (handQ) _qHand.copy(handQ); else _qHand.copy(_D2).multiply(S.q.hand);
  // chest frame -> world -> each bone's own frame
  B['clavicle_' + s].getWorldQuaternion(_q);
  _q.invert().multiply(_C).multiply(_qUp);
  B['upperarm_' + s].quaternion.slerp(_q, weight);
  _q.copy(_qUp).invert().multiply(_qFore);
  B['lowerarm_' + s].quaternion.slerp(_q, weight);
  _q.copy(_qFore).invert().multiply(_qHand);
  B['hand_' + s].quaternion.slerp(_q, weight);
}

function applyPose(P, ps, armW, offW) {
  const B = P.bones, M = P.M, s = P.hand, o = s === 'r' ? 'l' : 'r';
  const mx = s === 'r' ? -1 : 1;                      // model x of the racket side
  const turn = ps.turn * (s === 'r' ? 1 : -1);
  P.obj.rotation.y = P.yaw + turn * 0.4;
  P.obj.position.y = ps.hop * 0.32;
  P.obj.updateMatrixWorld(true);
  // feet apart when standing: swing each leg out from the hip and keep the foot flat
  const wide = 0.14 * (1 - Math.min(1, P.run * 1.5)) * (1 - Math.min(1, ps.hop));
  if (wide > 0.002) {
    _Zv.set(0, 0, 1).applyAxisAngle(UP, P.obj.rotation.y);
    B.pelvis.getWorldQuaternion(_q2); _v.copy(_Zv).applyQuaternion(_q2.invert());
    for (const sd of ['r', 'l']) {
      const a = sd === 'l' ? wide : -wide;
      B['calf_' + sd].getWorldQuaternion(_q3); _v2.copy(_Zv).applyQuaternion(_q3.invert());
      B['thigh_' + sd].quaternion.premultiply(_q.setFromAxisAngle(_v, a));
      B['foot_' + sd].quaternion.premultiply(_q.setFromAxisAngle(_v2, -a));
    }
  }
  // spine: twist about the vertical and lean forward, spread over three bones; the head keeps watching the ball
  const twist = turn * 0.6 / 3, lean = ps.lean / 3;
  B.pelvis.getWorldQuaternion(_q2);
  _X.set(1, 0, 0).applyAxisAngle(UP, P.obj.rotation.y);
  for (const n of ['spine_01', 'spine_02', 'spine_03']) {
    _q3.copy(_q2).invert();
    _v.copy(UP).applyQuaternion(_q3); _v2.copy(_X).applyQuaternion(_q3);
    B[n].quaternion.premultiply(_q.setFromAxisAngle(_v2, lean)).premultiply(_q.setFromAxisAngle(_v, twist));
    _q2.multiply(B[n].quaternion);
  }
  const back = -Math.max(-1.1, Math.min(1.1, turn * 0.85)) / 2;
  for (const n of ['neck_01', 'Head']) {
    _q3.copy(_q2).invert(); _v.copy(UP).applyQuaternion(_q3); _v2.copy(_X).applyQuaternion(_q3);
    B[n].quaternion.premultiply(_q.setFromAxisAngle(_v2, -ps.lean * 0.4)).premultiply(_q.setFromAxisAngle(_v, back));
    _q2.multiply(B[n].quaternion);
  }
  B.spine_01.updateMatrixWorld(true);
  // the frame the strokes are described in: where the chest is pointing, kept upright so a lean does not tip the racket
  B.spine_03.getWorldQuaternion(_C); _C.multiply(_q.copy(M.q.spine_03).invert());
  _v.set(0, 0, 1).applyQuaternion(_C); _C.setFromAxisAngle(UP, Math.atan2(_v.x, _v.z));
  _Ci.copy(_C).invert();
  // racket arm
  const S = M.side[s], len = S.L1 + S.L2;
  _T.set(ps.h.x * mx, ps.h.y, ps.h.z).multiplyScalar(len);
  _Y.set(ps.r.x * mx, ps.r.y, ps.r.z).normalize();
  _Zv.set(ps.n.x * mx, ps.n.y, ps.n.z); _Zv.addScaledVector(_Y, -_Zv.dot(_Y)).normalize();
  _X.crossVectors(_Y, _Zv);
  _q3.setFromRotationMatrix(_m.makeBasis(_X, _Y, _Zv)).multiply(_q.copy(S.gripQ).invert());   // hand orientation, chest frame
  _v2.set(ps.pole.x * mx, ps.pole.y, ps.pole.z);
  solveArm(P, s, _T, _v2, _q3, armW);
  for (const c of S.curl) B[c.name].quaternion.copy(c.local);
  // other arm: on the throat of the racket when ready, otherwise out for balance (or up, pointing at a high ball)
  const O = M.side[o], w = offW * ps.lw;
  if (w > 0.001) {
    B['upperarm_' + s].updateMatrixWorld(true);
    _T.set(-ps.l.x * mx, ps.l.y, ps.l.z).multiplyScalar(O.L1 + O.L2);
    if (ps.lg > 0.001) {
      P.racket.localToWorld(_v.set(0, 0.2, mx * 0.0));
      B['upperarm_' + o].getWorldPosition(_v2);
      _v.sub(_v2).divideScalar(BODY_SCALE).applyQuaternion(_Ci);
      _v.x += mx * 0.02; _v.z -= 0.03;
      _T.lerp(_v, ps.lg);
    }
    _v2.set(-mx * 0.6, -1, -0.3);
    solveArm(P, o, _T, _v2, null, w);
  }
}

function strokeFor(type, backhand) {
  if (backhand && !OVERHEAD[type] && type !== 'serve') return type === 'volley' ? STROKES.backvolley : STROKES.backhand;
  return STROKES[type] || STROKES.drive;
}
// Is the ball on the player's backhand side? (ball position relative to the player, seen from the player)
function onBackhand(P, p, bx) {
  const rel = (bx - p.x) * (p.team === 0 ? 1 : -1) * (P.hand === 'r' ? 1 : -1);
  return rel < -0.12;
}

// Work out what the racket arm should be doing for this player right now.
function updateStroke(P, p, game, dt) {
  const now = game.time, b = game.ball;
  if (HOLD) {
    const S = strokeFor(HOLD, HOLD_BH), t = HOLD_T;
    if (t < 0) lerpPose(P.pose, READY, S.B, t + 1); else if (t <= 1) lerpPose(P.pose, S.B, S.C, t); else lerpPose(P.pose, S.C, S.F, Math.min(1, t - 1));
    return true;
  }
  // a new swing: either the ball has just been hit, or the human has pressed a shot button and is winding up
  if (p.swingT !== P.lastSwingT) {
    const first = P.lastSwingT === null;
    P.lastSwingT = p.swingT;
    const ls = game.lastShot && game.lastShot[p.team];
    const fresh = !first && now - p.swingT >= 0 && now - p.swingT < 0.12;
    if (fresh && game.lastHitter === p && ls && ls.p === p && !p.swing) {
      let type = ls.type;
      if (type === 'drive' && (p.id === 0 && p.human ? game.coachShot === 'volley' : P.wasVolley)) type = 'volley';
      const S = strokeFor(type, P.prepKey ? P.prepBack : onBackhand(P, p, b.x));
      const C = copyPose(S.C);
      // meet the ball at its real height
      const sh = (P.bones['upperarm_' + P.hand].getWorldPosition(_v).y - P.obj.position.y), len = (P.M.side[P.hand].L1 + P.M.side[P.hand].L2) * BODY_SCALE;
      const want = (b.z - sh - (OVERHEAD[type] ? 0.3 : -0.05)) / len;
      if (type !== 'serve') C.h.y = OVERHEAD[type] ? Math.max(0.35, Math.min(0.95, want)) : Math.max(-0.8, Math.min(0.2, want * 0.8 + C.h.y * 0.2));
      const n = C.h.length(); if (n > 0.97) C.h.multiplyScalar(0.97 / n);
      P.strike = { S, C, t0: p.swingT, from: copyPose(P.pose) };
      P.press = null;
    } else if (fresh && p.swing) {
      const high = b.z >= 1.7 || game.high;
      const type = high ? ({ drive: 'bandeja', lob: 'vibora', smash: 'smash' })[p.swing.type] || p.swing.type : ({ smash: 'chiquita' })[p.swing.type] || p.swing.type;
      P.press = { type, t: p.swingT, back: onBackhand(P, p, b.x) };
    }
  }
  if (P.press && now > P.press.t + 0.37) {              // swung and missed: play the swing anyway
    const S = strokeFor(P.press.type, P.press.back);
    P.strike = { S, C: S.C, t0: now, from: copyPose(P.pose) }; P.press = null;
  }
  if (P.strike) {
    const k = P.strike, S = k.S, tau = now - k.t0;
    if (tau < -0.05 || tau > S.tc + S.tf + S.tr) P.strike = null;
    else {
      if (tau < S.tc) { const t = Math.max(0, tau) / S.tc; lerpPose(P.pose, k.from, k.C, t * t * (2 - t)); }
      else if (tau < S.tc + S.tf) { const t = (tau - S.tc) / S.tf; lerpPose(P.pose, k.C, S.F, 1 - (1 - t) * (1 - t)); }
      else lerpPose(P.pose, S.F, READY, smooth((tau - S.tc - S.tf) / S.tr));
      P.prep = 0; P.prepKey = null;
      return true;
    }
  }
  // getting ready for the next ball
  let target = READY, amount = 0, key = null, back = false;
  const plan = p.human ? (game.assigned === p ? game.humanPlan : null) : p.plan;
  if (P.press) { key = P.press.type; back = P.press.back; amount = 1; }
  else if (game.state === 'serve' && game.server === p) { key = 'serve'; amount = 0.85; }
  else if (plan && game.state === 'rally') {
    const left = plan.t - now;
    if (left < 0.6 && left > -0.25) {
      key = plan.z >= 1.75 ? 'bandeja' : plan.volley ? 'volley' : 'drive';
      amount = smooth((0.6 - left) / 0.4) * (p.human ? 0.75 : 1);
      back = P.prepKey === key ? P.prepBack : onBackhand(P, p, plan.x);
    }
    P.wasVolley = !!plan.volley;
  }
  if (key) { target = strokeFor(key, back).B; P.prepKey = key; P.prepBack = back; } else P.prepKey = null;
  P.prep += (amount - P.prep) * Math.min(1, dt * 14);
  lerpPose(tmpPose, READY, target, key ? smooth(P.prep) : 0);
  lerpPose(P.pose, P.pose, tmpPose, Math.min(1, dt * 16));
  return !!key;
}

function fitCamera() {
  const w = frameEl.clientWidth, h = frameEl.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // Portrait phone: sit behind and above the near baseline so the whole court fits the width.
  const cy = +(qs.get('cy') || 12.5), cz = +(qs.get('cz') || 19.5), ty = +(qs.get('ty') || -3.2), half = +(qs.get('half') || 19.5);
  camera.position.set(0, cy, cz);
  camera.lookAt(0, ty, 0);
  camera.fov = Math.min(95, 2 * Math.atan(Math.tan(half * Math.PI / 180) / camera.aspect) * 180 / Math.PI);
  camera.updateProjectionMatrix();
  if (trail) trail.material.uniforms.size.value = 0.27 * renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360));
}
V.resize = function () { if (renderer) fitCamera(); };
V.setVisible = function (on) { if (renderer) renderer.domElement.style.display = on ? 'block' : 'none'; };

function angleLerp(a, b, t) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * t; }

function drawPlayer(P, p, game, dt) {
  P.obj.visible = !p.hidden; P.blob.visible = !p.hidden;
  if (p.hidden) { P.first = true; return; }
  const x = p.x, z = Z(p.y);
  const moved = !P.first && dt > 0;
  const vx = moved ? (x - P.px) / dt : 0, vz = moved ? (z - P.pz) / dt : 0;
  P.px = x; P.pz = z; P.first = false;
  const sp = Math.min(8, Math.hypot(vx, vz));
  P.obj.position.set(x, 0, z);
  // put the bones this view moves back to their animated values before the animation advances
  for (const s of P.saved) s.b.quaternion.copy(s.q);
  const busy = updateStroke(P, p, game, dt);
  if (dt > 0) {
    P.sp = (P.sp || 0) + (sp - (P.sp || 0)) * Math.min(1, dt * 10);
    const v = P.sp, A = P.act;
    // idle -> walk -> jog -> sprint by speed; a little of the crouch clip gives the ready stance its bent knees
    const wWalk = Math.max(0, Math.min(v / 1.2, 1) - Math.max(0, (v - 1.6) / 1.4));
    const wJog = Math.max(0, Math.min(1, (v - 1.6) / 1.4) - Math.max(0, (v - 4.6) / 1.6));
    const wSprint = Math.max(0, Math.min(1, (v - 4.6) / 1.6));
    const still = Math.max(0, 1 - wWalk - wJog - wSprint), cr = Math.min(0.6, P.pose.crouch * 0.45), hop = Math.min(1, P.pose.hop);
    P.run = 1 - still;
    A.idle.setEffectiveWeight(still * (1 - cr) * (1 - hop)); A.crouch.setEffectiveWeight(still * cr * (1 - hop)); A.jump.setEffectiveWeight(still * hop);
    A.walk.setEffectiveWeight(wWalk); A.jog.setEffectiveWeight(wJog); A.sprint.setEffectiveWeight(wSprint);
    A.walk.timeScale = Math.max(0.7, Math.min(1.6, v / 1.5)); A.jog.timeScale = Math.max(0.8, Math.min(1.5, v / 3.3)); A.sprint.timeScale = Math.max(0.75, Math.min(1.3, v / 6.5));
    // run the way you are going; face the net when standing, shuffling or playing a stroke
    const netYaw = p.team === 0 ? Math.PI : 0;
    P.moveYaw = !busy && (P.moveYaw ? sp > 1.4 : sp > 2.2);
    P.yaw = angleLerp(P.yaw, P.moveYaw ? Math.atan2(vx, vz) : netYaw, Math.min(1, dt * (busy ? 12 : 8)));
  }
  P.mixer.update(dt);
  for (const s of P.saved) s.q.copy(s.b.quaternion);
  const armW = busy ? 1 : 1 - 0.7 * smooth(P.run * 1.3), offW = busy ? 1 : 1 - smooth(P.run * 2);
  applyPose(P, P.pose, armW, offW);
  P.blob.position.set(x, 0.035, z);
}

const _tp = new THREE.Vector3();
function drawBall(game, dt) {
  const b = game.ball;
  ball.position.set(b.x, Math.max(b.z, 0.03) + 0.085, Z(b.y));
  // a held ball (before the serve) sits in the server's free hand
  if (b.held && game.state === 'serve' && game.server) {
    const P = players[game.server.id];
    if (P && P.obj.visible) { P.bones['hand_' + (P.hand === 'r' ? 'l' : 'r')].getWorldPosition(_tp); ball.position.set(_tp.x, _tp.y + 0.04, _tp.z + (game.server.team === 0 ? -0.09 : 0.09)); }
  }
  const h = Math.max(0, ball.position.y - 0.085), s = 0.34 + h * 0.12;
  ballBlob.position.set(ball.position.x, 0.04, ball.position.z); ballBlob.scale.set(s, 1, s);
  ballBlob.material.opacity = Math.max(0.25, 1 - h * 0.22);
  // trail: recent positions, fading; cleared when the ball jumps (new point) or is not in play
  const T = trail.userData, pos = trail.geometry.attributes.position, age = trail.geometry.attributes.age;
  const jump = T.last.distanceTo(ball.position) > 2.5, live = game.state === 'rally' && !b.held;
  if (jump || !live) T.fill = 0;
  if (dt > 0 && live) {
    for (let i = T.n - 1; i > 0; i--) pos.setXYZ(i, pos.getX(i - 1), pos.getY(i - 1), pos.getZ(i - 1));
    pos.setXYZ(0, ball.position.x, ball.position.y, ball.position.z);
    T.fill = Math.min(T.n, T.fill + 1);
  }
  for (let i = 0; i < T.n; i++) age.setX(i, i < T.fill && i > 0 ? 1 - i / T.n : 0);
  pos.needsUpdate = true; age.needsUpdate = true;
  T.last.copy(ball.position);
}

// Draw the current state of the game. dt is 0 when the game is paused or showing a coaching card.
V.render = function (game, ui, dt) {
  if (!V.ready) return;
  const human = humanPlayer(ui.look);
  if (game !== lastGame) {
    lastGame = game;
    for (const P of players) { P.first = true; P.strike = null; P.press = null; P.prep = 0; P.prepKey = null; P.lastSwingT = null; lerpPose(P.pose, READY, READY, 0); }
  }
  for (let i = 0; i < 4; i++) drawPlayer(players[i], game.players[i], game, dt);
  drawBall(game, dt);
  const me = game.players[0], b = game.ball;
  yourRing.visible = !ui.backdrop && !me.hidden;
  yourRing.position.set(me.x, 0.04, Z(me.y));
  if (ui.look && ui.look.shirt) yourRing.material.color.set(ui.look.shirt);
  const ringOn = game.drill ? game.drill.ring : true;
  bounceRing.visible = !!(!ui.backdrop && ringOn && game.state === 'rally' && game.path && game.path.bounce && b.lastTeam === 1 && b.bounces === 0 && game.assigned);
  if (bounceRing.visible) {
    bounceRing.position.set(game.path.bounce.x, 0.045, Z(game.path.bounce.y));
    bounceRing.material.color.set(game.assigned.id === 0 ? 0xffd23f : 0xffffff);
  }
  zoneMesh.visible = !!(game.drill && game.zone && game.state !== 'over' && !ui.backdrop);
  if (zoneMesh.visible) {
    const zn = game.zone;
    zoneMesh.scale.set(zn.x1 - zn.x0, zn.y1 - zn.y0, 1);
    zoneMesh.position.set((zn.x0 + zn.x1) / 2, 0.035, Z((zn.y0 + zn.y1) / 2));
  }
  if (CAM) {
    const ci = V.camP === undefined ? CAM_P : V.camP, T = players[ci] || human, o = T.obj.position, f = ci < 2 ? -1 : 1;     // f: which way this player faces along Z
    const d = +(qs.get('camd') || 3.2);
    if (CAM === 'back') camera.position.set(o.x - 0.6 * f, 1.9, o.z - d * f);
    else if (CAM === 'side') camera.position.set(o.x - d * f, 1.5, o.z + 0.4 * f);
    else camera.position.set(o.x + 1.2 * f, 1.7, o.z + d * f);
    camera.fov = 42; camera.updateProjectionMatrix();
    camera.lookAt(o.x, 1.15, o.z);
  }
  if (!V.noDraw) renderer.render(scene, camera);          // noDraw: a debug switch for stepping the view without drawing
};

V.init = async function (frame) {
  try {
    frameEl = frame;
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    const el = renderer.domElement;
    el.id = 'view3d';
    el.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:none';
    frame.insertBefore(el, frame.firstChild);
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xcfe4f6);
    scene.fog = new THREE.Fog(0xcfe4f6, 70, 230);
    camera = new THREE.PerspectiveCamera(60, 1, 0.1, 500);
    scene.add(new THREE.HemisphereLight(0xdcecff, 0x6a7f6a, 1.25));
    const sun = new THREE.DirectionalLight(0xfff0d8, 2.9);
    sun.position.set(-9, 14, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 13, bottom: -13, near: 1, far: 50 });
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02; sun.shadow.radius = 3;
    scene.add(sun);
    buildCourt();
    fitCamera();

    const [male, female, anims, ...hairs] = await Promise.all(['player_male.glb', 'player_female.glb', 'player_anims.glb', 'hair_short.glb', 'hair_long.glb', 'hair_bun.glb', 'hair_buzzed.glb'].map(loadGLB));
    lib.body.male = { gltf: male, M: measure(male) };
    lib.body.female = { gltf: female, M: measure(female) };
    ['hair_short', 'hair_long', 'hair_bun', 'hair_buzzed'].forEach((n, i) => { lib.hair[n] = hairs[i]; });
    lib.clips = {};
    for (const c of anims.animations) lib.clips[c.name] = c;
    lib.animPelvisY = anims.scene.getObjectByName('pelvis').position.length();
    for (let i = 1; i < 4; i++) { players[i] = makePlayer(CAST[i].sex, i); dress(players[i], Object.assign({}, DEFAULT_LOOK, CAST[i])); }
    humanPlayer(null);
    V.ready = true;
    V.debug = { scene, camera, players, renderer, lib, STROKES, READY };
  } catch (e) {
    V.failed = true;
    console.warn('3D view unavailable, using the 2D view instead.', e);
  }
};

V.init(document.getElementById('frame'));
