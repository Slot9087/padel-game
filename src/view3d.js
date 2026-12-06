// 3D view of the match: a glass court and human figures, drawn underneath the 2D canvas
// that still handles the score, buttons, menus and coaching cards.
// The game logic is unchanged: this only draws whatever state the game is in.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const Padel = window.Padel;
const qs = new URLSearchParams(location.search);
const CDN = 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r160/examples/models/gltf/';
const V = { ready: false, failed: false };
Padel.View3D = V;

// Game coordinates: x across (-5..5), y along (0..20), z up. Here: X = x, Y = z, Z = 10 - y.
const Z = (y) => 10 - y;
let renderer, scene, camera, ball, yourRing, bounceRing, zoneMesh, frameEl, lastGame = null;
const players = [];

// Characters are tried from a local copy first (bundled in the phone app), then from the public three.js sample files.
function loadGLB(name) {
  return new Promise((resolve, reject) => {
    const l = new GLTFLoader();
    l.load('assets/models/' + name, resolve, undefined, () => l.load(CDN + name, resolve, undefined, reject));
  });
}

function buildCourt() {
  const add = (m) => { scene.add(m); return m; };
  const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return add(m); };
  const pane = (w, h, x, y, z, rotY, mat) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = rotY; return add(m); };
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), new THREE.MeshStandardMaterial({ color: 0x3f6b4a, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.04; ground.receiveShadow = true; add(ground);
  box(14, 0.04, 24, new THREE.MeshStandardMaterial({ color: 0x1b3f63, roughness: 0.95 }), 0, -0.02, 0).receiveShadow = true;
  box(10, 0.04, 20, new THREE.MeshStandardMaterial({ color: 0x1f6fd1, roughness: 0.85 }), 0, 0, 0).receiveShadow = true;
  const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
  const line = (x, z, w, d) => { box(w, 0.012, d, white, x, 0.027, z).receiveShadow = true; };
  line(0, Z(3.05), 10, 0.06); line(0, Z(16.95), 10, 0.06); line(0, 0, 0.06, 13.9);
  line(0, 10, 10, 0.06); line(0, -10, 10, 0.06); line(-5, 0, 0.06, 20); line(5, 0, 0.06, 20);
  const glass = new THREE.MeshStandardMaterial({ color: 0xbfe3ff, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.2, depthWrite: false, side: THREE.DoubleSide });
  const steel = new THREE.MeshStandardMaterial({ color: 0x1c2a36, roughness: 0.5, metalness: 0.6 });
  const mesh = new THREE.MeshStandardMaterial({ color: 0x1c2a36, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide });
  // far back wall only: the near one would block the camera
  pane(10, 3, 0, 1.5, -10, 0, glass); pane(10, 1, 0, 3.5, -10, 0, mesh);
  box(10.1, 0.08, 0.08, steel, 0, 4, -10); box(10.1, 0.06, 0.06, steel, 0, 3, -10);
  for (const x of [-5, -2.5, 0, 2.5, 5]) box(0.08, 4, 0.08, steel, x, 2, -10);
  for (const s of [-1, 1]) {
    for (const e of [-1, 1]) {
      pane(4, 3, s * 5, 1.5, e * 8, Math.PI / 2, glass); pane(4, 1, s * 5, 3.5, e * 8, Math.PI / 2, mesh);
      box(0.08, 0.08, 4, steel, s * 5, 4, e * 8); box(0.08, 4, 0.08, steel, s * 5, 2, e * 6);
    }
    box(0.08, 4, 0.08, steel, s * 5, 2, 10);
    pane(12, 3, s * 5, 1.5, 0, Math.PI / 2, mesh);
    box(0.06, 0.06, 12, steel, s * 5, 3, 0);
    for (const z of [-3, 0, 3]) box(0.06, 3, 0.06, steel, s * 5, 1.5, z);
  }
  pane(10, 0.88, 0, 0.44, 0, 0, new THREE.MeshStandardMaterial({ color: 0x0c151d, transparent: true, opacity: 0.5, side: THREE.DoubleSide }));
  box(10, 0.06, 0.03, white, 0, 0.9, 0).castShadow = true;
  box(0.08, 0.95, 0.08, steel, -5, 0.47, 0); box(0.08, 0.95, 0.08, steel, 5, 0.47, 0);

  ball = add(new THREE.Mesh(new THREE.SphereGeometry(0.085, 20, 14), new THREE.MeshStandardMaterial({ color: 0xe8ff3c, emissive: 0x6a7a00, roughness: 0.6 })));
  ball.castShadow = true;
  const flat = (geo, col, op) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, side: THREE.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = 0.04; return add(m); };
  yourRing = flat(new THREE.RingGeometry(0.5, 0.62, 40), 0xffd23f, 0.95);
  bounceRing = flat(new THREE.RingGeometry(0.42, 0.54, 36), 0xffd23f, 0.95);
  zoneMesh = flat(new THREE.PlaneGeometry(1, 1), 0xffd23f, 0.32);
}

function makeRacket(col) {
  const g = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.2, 10), new THREE.MeshStandardMaterial({ color: 0x111111 }));
  handle.position.y = 0.1;
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.036, 28), new THREE.MeshStandardMaterial({ color: col, roughness: 0.4 }));
  head.rotation.x = Math.PI / 2; head.position.y = 0.33;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.012, 8, 28), new THREE.MeshStandardMaterial({ color: 0xffffff }));
  rim.position.y = 0.33;
  g.add(handle, head, rim);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

const TEAM_TINT = [0xffe9a8, 0xffcfa0, 0xffa6b4, 0xffa6b4];
const RACKET = [0x222222, 0x0984e3, 0x6c5ce7, 0x222222];
function makePlayer(body, clips, i, scale, tintAmount) {
  const obj = SkeletonUtils.clone(body.scene);
  obj.scale.multiplyScalar(scale);
  const tint = new THREE.Color(0xffffff).lerp(new THREE.Color(TEAM_TINT[i]), tintAmount);
  obj.traverse((o) => {
    if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; o.material = o.material.clone(); o.material.color.multiply(tint); }
  });
  scene.add(obj);
  const mixer = new THREE.AnimationMixer(obj);
  const idle = mixer.clipAction(clips.idle), run = mixer.clipAction(clips.run);
  idle.play(); run.play(); run.setEffectiveWeight(0);
  mixer.update(i * 0.37);
  const bone = (n) => obj.getObjectByName(n);
  const P = { obj, mixer, idle, run, w: 0, yaw: i < 2 ? Math.PI : 0, px: 0, pz: 0, first: true,
    arm: bone('mixamorigRightArm'), fore: bone('mixamorigRightForeArm'), hand: bone('mixamorigRightHand'), spine: bone('mixamorigSpine1') };
  if (P.hand) {
    const r = makeRacket(RACKET[i]);
    obj.updateWorldMatrix(true, true);
    const s = new THREE.Vector3(); P.hand.getWorldScale(s);
    r.scale.setScalar(1 / s.x);
    P.hand.add(r);
  }
  return P;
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
}
V.resize = function () { if (renderer) fitCamera(); };
V.setVisible = function (on) { if (renderer) renderer.domElement.style.display = on ? 'block' : 'none'; };

function angleLerp(a, b, t) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * t; }
const OVERHEAD = { smash: 1, bandeja: 1, vibora: 1 };

// Draw the current state of the game. dt is 0 when the game is paused or showing a coaching card.
V.render = function (game, ui, dt) {
  if (!V.ready) return;
  if (game !== lastGame) { lastGame = game; for (const P of players) P.first = true; }
  const b = game.ball;
  ball.position.set(b.x, Math.max(b.z, 0.03) + 0.085, Z(b.y));
  for (let i = 0; i < players.length; i++) {
    const P = players[i], p = game.players[i];
    P.obj.visible = !p.hidden;
    if (p.hidden) { P.first = true; continue; }
    const x = p.x, z = Z(p.y);
    const moved = !P.first && dt > 0;
    const vx = moved ? (x - P.px) / dt : 0, vz = moved ? (z - P.pz) / dt : 0;
    P.px = x; P.pz = z; P.first = false;
    const sp = Math.min(8, Math.hypot(vx, vz));
    P.obj.position.set(x, 0, z);
    if (dt > 0) {
      P.w += ((sp > 0.8 ? 1 : 0) - P.w) * Math.min(1, dt * 9);
      P.run.setEffectiveWeight(P.w); P.idle.setEffectiveWeight(1 - P.w);
      P.run.timeScale = 0.75 + Math.min(1.2, sp / 5);
      const netYaw = p.team === 0 ? Math.PI : 0;                 // face the net when standing or shuffling
      P.yaw = angleLerp(P.yaw, sp > 3 ? Math.atan2(vx, vz) : netYaw, Math.min(1, dt * 8));
    }
    P.obj.rotation.y = P.yaw + V.modelYaw;
    P.mixer.update(dt);
    // racket arm: carried ready in front, swung through on a shot
    const t = (game.time - p.swingT) / 0.38;
    const sw = t >= 0 && t <= 1 ? Math.sin(t * Math.PI) : 0;
    const ls = game.lastShot && game.lastShot[p.team];
    const high = ls && ls.p === p && OVERHEAD[ls.type];
    if (P.arm) { P.arm.rotateX(-0.55 + (high ? -1.9 : -1.0) * sw); P.arm.rotateZ((high ? 0.5 : 0.9) * sw); }
    if (P.fore) P.fore.rotateX(-0.9 + 0.4 * sw);
    if (P.spine) P.spine.rotateY(0.5 * sw);
  }
  const me = game.players[0];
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
  renderer.render(scene, camera);
};

V.init = async function (frame) {
  try {
    frameEl = frame;
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    const el = renderer.domElement;
    el.id = 'view3d';
    el.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:none';
    frame.insertBefore(el, frame.firstChild);
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x9fc9ea);
    scene.fog = new THREE.Fog(0x9fc9ea, 50, 120);
    camera = new THREE.PerspectiveCamera(60, 1, 0.1, 200);
    scene.add(new THREE.HemisphereLight(0xdfefff, 0x35506a, 1.5));
    const sun = new THREE.DirectionalLight(0xfff2dd, 2.6);
    sun.position.set(-9, 18, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 60 });
    sun.shadow.bias = -0.0005;
    scene.add(sun);
    buildCourt();
    fitCamera();

    // Which sample character to use. All of them share the same skeleton, so the run and idle animations carry across.
    const want = qs.get('model') || 'xbot';
    const anim = await loadGLB('Soldier.glb');
    const find = (g, n) => g.animations.find((a) => a.name.toLowerCase() === n);
    let body = anim, clips = { idle: find(anim, 'idle'), run: find(anim, 'run') }, tintAmount = 1;
    V.modelYaw = Math.PI;
    if (want !== 'soldier') {
      try {
        body = await loadGLB('Xbot.glb');
        V.modelYaw = 0;
        tintAmount = 1;
        const own = { idle: find(body, 'idle'), run: find(body, 'run') };
        if (own.idle && own.run) clips = own;
        else {
          // Borrow the animations, keeping rotations only so differences in body size do not matter.
          const strip = (c) => { const k = c.clone(); k.tracks = k.tracks.filter((tr) => tr.name.endsWith('.quaternion')); return k; };
          clips = { idle: strip(clips.idle), run: strip(clips.run) };
        }
      } catch (e) { body = anim; V.modelYaw = Math.PI; tintAmount = 1; }
    }
    body.scene.updateWorldMatrix(true, true);
    const bb = new THREE.Box3().setFromObject(body.scene);
    const height = bb.max.y - bb.min.y;
    const scale = height > 0.2 && height < 500 ? 1.78 / height : 1;
    for (let i = 0; i < 4; i++) players.push(makePlayer(body, clips, i, scale, tintAmount));
    V.ready = true;
    V.debug = { scene, camera, players, renderer, height };
  } catch (e) {
    V.failed = true;
    console.warn('3D view unavailable, using the 2D view instead.', e);
  }
};

V.init(document.getElementById('frame'));
