// Padel simulation: ball physics, rules, scoring, AI, coaching tips and drills.
// No drawing or input code in here, so it can also run headless in Node for testing.
(function (root) {
  'use strict';

  const G = 9.81, HALF_W = 5, LEN = 20, NET_Y = 10, NET_H = 0.9, SERVICE = 6.95;
  const BACK_H = 4, R_GROUND = 0.74, FR_GROUND = 0.8, R_WALL = 0.62, REACH = 1.45, STEP = 1 / 120;
  const POINT_NAMES = ['0', '15', '30', '40'];
  // Opponent level 1 (beginner) to 10 (tour professional).
  function levelParams(L) {
    const t = (Math.min(10, Math.max(1, L)) - 1) / 9;
    return { speed: 3.9 + 1.1 * t, skill: 0.62 + 0.24 * t, react: 0.34 - 0.18 * t, sloppy: 1.5 - 0.9 * t };
  }
  const LEGACY_LEVEL = { easy: 2, medium: 5, hard: 8 };
  // Playing styles: how often they lob, how hard they hit, whether they come to the net, how wide they aim.
  const STYLES = {
    balanced: { lob: 1, pace: 1, skill: 0, stayBack: false, spread: 1, smash: 0.5 },
    wall: { lob: 0.8, pace: 0.95, skill: 0.05, stayBack: true, spread: 0.6, smash: 0.2 },
    lobber: { lob: 1.9, pace: 0.95, skill: 0, stayBack: false, spread: 1, smash: 0.4 },
    attacker: { lob: 0.45, pace: 1.12, skill: -0.04, stayBack: false, spread: 1, smash: 0.8 }
  };

  // The three shot buttons mean different shots for a low ball and for a ball above the head.
  const LOW_SET = { drive: 'drive', lob: 'lob', smash: 'chiquita' };
  const HIGH_SET = { drive: 'bandeja', lob: 'vibora', smash: 'smash' };
  const SLOT_OF = { drive: 'drive', lob: 'lob', chiquita: 'smash', bandeja: 'drive', vibora: 'lob', smash: 'smash' };
  const Q_MOD = { bandeja: 0.05, vibora: -0.05, smash: -0.03, chiquita: -0.02 };
  // Bandeja, vibora and chiquita stay low after the bounce.
  const LOW_BOUNCE = { bandeja: 0.66, vibora: 0.58, chiquita: 0.55 };
  function rngMake(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function gauss(rng) {
    const u = Math.max(rng(), 1e-9), v = rng();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function sideH(y) { return (y < 4 || y > 16) ? 4 : 3; }
  // Team-local coordinates: own back wall at y=0, net at y=10, own right-hand side at x>0.
  // The same function converts both ways.
  function loc(team, x, y) { return team === 0 ? [x, y] : [-x, LEN - y]; }

  function kill(b, winner, reason) { if (!b.dead) b.dead = { winner: winner, reason: reason }; }

  // Move the ball one step and apply the rules. Returns 1 ground bounce, 2 wall, 3 net, 0 nothing.
  function advance(b, dt) {
    const py = b.y;
    let ev = 0;
    b.vz -= G * dt;
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;

    if (!b.gone) {
      if (((py - NET_Y) * (b.y - NET_Y) < 0 || b.y === NET_Y) && b.z < NET_H && Math.abs(b.x) <= HALF_W) {
        if (b.bounces === 0) kill(b, 1 - b.lastTeam, 'net');
        b.y = py; b.vy = -b.vy * 0.15; b.vx *= 0.4;
        ev = 3;
      }
      if (Math.abs(b.x) > HALF_W) {
        if (b.z < sideH(b.y)) {
          if (b.bounces === 0) kill(b, 1 - b.lastTeam, 'wall');
          b.x = (b.x > 0 ? 2 * HALF_W : -2 * HALF_W) - b.x;
          b.vx = -b.vx * R_WALL; b.vy *= 0.92; b.walls++;
          ev = 2;
        } else {
          kill(b, b.bounces === 0 ? 1 - b.lastTeam : b.lastTeam, b.bounces === 0 ? 'out' : 'out-of-court');
          b.gone = true;
        }
      }
      if (!b.gone && (b.y < 0 || b.y > LEN)) {
        if (b.z < BACK_H) {
          if (b.bounces === 0) kill(b, 1 - b.lastTeam, 'wall');
          b.y = b.y < 0 ? -b.y : 2 * LEN - b.y;
          b.vy = -b.vy * R_WALL; b.vx *= 0.92; b.walls++;
          ev = 2;
        } else {
          kill(b, b.bounces === 0 ? 1 - b.lastTeam : b.lastTeam, b.bounces === 0 ? 'out' : 'out-of-court');
          b.gone = true;
        }
      }
    }

    if (b.z <= 0 && b.vz < 0) {
      b.z = 0;
      b.vz = -b.vz * ((b.low && b.bounces === 0) ? b.low : R_GROUND); b.vx *= FR_GROUND; b.vy *= FR_GROUND;
      if (b.vz < 0.6) b.vz = 0;
      ev = 1;
      if (!b.dead && !b.gone) {
        const side = b.y < NET_Y ? 0 : 1;
        if (b.bounces === 0 && side === b.lastTeam) kill(b, 1 - b.lastTeam, 'short');
        else if (b.bounces >= 1) kill(b, b.lastTeam, 'double');
        else {
          b.bounces = 1; b.bx = b.x; b.by = b.y;
          if (b.serve) {
            const l = loc(b.lastTeam, b.x, b.y);
            if (!(l[1] <= NET_Y + SERVICE && Math.sign(l[0]) === b.serveSign)) kill(b, 1 - b.lastTeam, 'fault');
          }
        }
      }
    }
    return ev;
  }

  // Fly a copy of the ball forward until the point would end.
  function predict(b) {
    const c = Object.assign({}, b);
    c.dead = null;
    const samples = [];
    let t = 0, i = 0;
    while (!c.dead && t < 6) {
      advance(c, STEP); t += STEP;
      if ((++i & 1) === 0) samples.push({ t: t, x: c.x, y: c.y, z: c.z, b: c.bounces, w: c.walls });
    }
    return { samples: samples, dead: c.dead, bounce: c.bounces ? { x: c.bx, y: c.by } : null };
  }

  // Set the ball's velocity for a shot. q is shot quality from 0 (wild) to 1 (clean).
  function launch(b, team, type, aim, q, rng, pace) {
    pace = pace || 1;
    const l = loc(team, b.x, b.y), lx = l[0], ly = l[1];
    const z0 = Math.max(b.z, 0.25);
    let tx, ty, T;
    if (type === 'serve') { tx = aim * 2.6; ty = NET_Y + SERVICE - 1.7; T = 1.2; }
    else if (type === 'lob') { tx = aim * 3.1; ty = 17.6; T = 2.05 + (ty - ly) / 45; }
    else if (type === 'smash') { tx = aim * 3.3; ty = 14.2; T = clamp(Math.hypot(tx - lx, ty - ly) / (30 * pace), 0.26, 0.6); }
    else if (type === 'bandeja') { tx = aim * 3.0; ty = 17.3; T = clamp(Math.hypot(tx - lx, ty - ly) / (13 * pace), 0.6, 1.6); }
    else if (type === 'vibora') {
      const sg = Math.abs(aim) > 0.2 ? Math.sign(aim) : (lx >= 0 ? -1 : 1);
      tx = sg * 3.9; ty = 16.2; T = clamp(Math.hypot(tx - lx, ty - ly) / (19 * pace), 0.4, 1.2);
    }
    else if (type === 'chiquita') { tx = aim * 2.5; ty = 12.8; T = clamp(Math.hypot(tx - lx, ty - ly) / (9 * pace), 0.6, 1.6); }
    else { tx = aim * 3.5; ty = 17.0; T = clamp(Math.hypot(tx - lx, ty - ly) / (17.5 * pace), 0.45, 1.3); }
    const e = clamp(1 - q, 0, 1);
    // A ball hit off balance lands shorter: depth comes from good positioning.
    if (type === 'drive' || type === 'lob' || type === 'bandeja') ty -= e * 5;
    const sig = type === 'serve' ? 0.15 : 0.2 + e * 2.4;
    tx += gauss(rng) * sig; ty += gauss(rng) * sig * 1.2;
    let netRisk = false;
    if (type !== 'serve' && rng() < e * 0.4) {
      if (rng() < 0.5) ty += 3.6;
      else if (type === 'lob') ty = 13;
      else netRisk = true;
    }
    ty = Math.max(ty, NET_Y + 0.8);
    let vx, vy, vz, tn;
    for (;;) {
      vx = (tx - lx) / T; vy = (ty - ly) / T; vz = (-z0 + 0.5 * G * T * T) / T;
      tn = (NET_Y - ly) / vy;
      const zn = z0 + vz * tn - 0.5 * G * tn * tn;
      if (zn >= NET_H + 0.22 || T > 3) break;
      T += 0.04;
    }
    if (netRisk) vz = (NET_H - 0.3 - z0 + 0.5 * G * tn * tn) / tn;
    b.z = z0;
    if (team === 0) { b.vx = vx; b.vy = vy; } else { b.vx = -vx; b.vy = -vy; }
    b.vz = vz;
  }

  function mkPlayer(id, team, name, human, speed, skill, react, sloppy) {
    return { id: id, team: team, name: name, human: human, speed: speed, skill: skill, react: react, sloppy: sloppy || 1,
      hidden: false, style: STYLES.balanced, pace: 1, qBase: 0.97, x: 0, y: 0, side: 1, plan: null, swing: null, swingT: -9, prevDist: Infinity, reactUntil: 0, moving: 0 };
  }

  // ---------------------------------------------------------------- drills
  const FAR_COURT = { x0: -HALF_W, x1: HALF_W, y0: NET_Y, y1: LEN };
  const DRILLS = [
    { id: 'deep', name: 'Deep drive', shot: 'drive', ring: true,
      lesson: 'Depth wins padel points. A drive that lands in the last four metres pins your opponents against the back glass.',
      task: 'DRIVE each ball so it bounces in the yellow zone.',
      setup: function (g, i) {
        const x = i % 2 ? 2.4 : -2.4;
        return { you: [x, 2.8], feed: { from: [0, 18, 1], to: [x + g.rng() * 1.6 - 0.8, 5.6], T: 1.3 }, zone: { x0: -5, x1: 5, y0: 16, y1: 20 } };
      },
      check: function (s) { return s.type === 'drive' ? null : 'That was a ' + s.type + '. This drill is the drive.'; } },
    { id: 'lob', name: 'Lob over the net players', shot: 'lob', ring: true, opps: true,
      lesson: 'When both opponents hold the net, a drive feeds their volley. The lob goes over them and makes them turn and run back, which hands your pair the net.',
      task: 'Two opponents are at the net. LOB so the ball bounces in the yellow zone behind them.',
      setup: function (g, i) {
        const x = i % 2 ? 2.4 : -2.4;
        return { you: [x, 2.8], feed: { from: [0, 18, 1], to: [x + g.rng() * 1.6 - 0.8, 5.6], T: 1.3 }, zone: { x0: -5, x1: 5, y0: 16.5, y1: 20 } };
      },
      check: function (s) { return s.type === 'lob' ? null : 'A ' + s.type + ' at net players feeds their volley. This drill is the lob.'; } },
    { id: 'glass', name: 'Off the back glass', shot: 'drive', ring: true,
      lesson: 'A deep ball is not a problem in padel. Let it bounce, let it come off the back glass, then play it as it travels away from the wall.',
      task: 'Wait for the ball to rebound off the glass behind you, then return it into their court.',
      setup: function (g, i) {
        const x = i % 2 ? 2.2 : -2.2;
        return { you: [x, 4.6], feed: { from: [0, 18, 1], to: [x + g.rng() * 1.2 - 0.6, 2.3], T: 1.5 }, zone: FAR_COURT };
      },
      check: function (s) { return s.walls > 0 ? null : 'Too early. Let the ball hit the glass first, then play it.'; } },
    { id: 'smash', name: 'Punish the short lob', shot: 'smash',
      lesson: 'A lob that drops short is a gift. Get under it early and smash down into their court before they can recover.',
      task: 'You are at the net. SMASH each short lob while it is still above your head.',
      setup: function (g, i) {
        const x = i % 2 ? 2 : -2;
        return { you: [x, 6.8], feed: { from: [0, 18, 1], to: [x + g.rng() - 0.5, 5.0], T: 1.9 }, zone: FAR_COURT };
      },
      check: function (s) { return s.type === 'smash' ? null : 'That was a ' + s.type + '. Press SMASH while the ball is still above your head.'; } },
    { id: 'bandeja', name: 'Bandeja: keep the net', shot: 'drive',
      lesson: 'When a lob is too deep to smash, play the bandeja: a controlled overhead hit deep, so your pair stays at the net instead of retreating.',
      task: 'Press BANDEJA while the ball is above your head and land it in the yellow zone.',
      setup: function (g, i) {
        const x = i % 2 ? 2 : -2;
        return { you: [x, 5.4], feed: { from: [0, 18, 1], to: [x + g.rng() - 0.5, 3.6], T: 2.0 }, zone: { x0: -5, x1: 5, y0: 15.5, y1: 20 } };
      },
      check: function (s) { return s.type === 'bandeja' ? null : 'That was a ' + s.type + '. Take the ball above your head, when the button reads BANDEJA.'; } },
    { id: 'vibora', name: 'Vibora into the side glass', shot: 'lob',
      lesson: 'The vibora is the attacking version of the bandeja: faster, with side spin, aimed at the side glass so it skids low and awkward.',
      task: 'Hold towards the yellow strip and press VIBORA while the ball is above your head.',
      setup: function (g, i) {
        const x = i % 2 ? 2 : -2;
        const zone = i % 2 === 0 ? { x0: -5, x1: -2.4, y0: 13.5, y1: 19.5 } : { x0: 2.4, x1: 5, y0: 13.5, y1: 19.5 };
        return { you: [x, 5.4], feed: { from: [0, 18, 1], to: [x + g.rng() - 0.5, 3.6], T: 2.0 }, zone: zone };
      },
      check: function (s) { return s.type === 'vibora' ? null : 'That was a ' + s.type + '. Take the ball above your head, when the button reads VIBORA.'; } },
    { id: 'aim', name: 'Volley to the corner', shot: 'drive',
      lesson: 'At the net, placement beats power. A volley into the corner dies off the side glass and is very hard to return.',
      task: 'Hold left or right as you hit. Land each volley in the yellow corner.',
      setup: function (g, i) {
        const zone = i % 2 === 0 ? { x0: -5, x1: -1.2, y0: 14, y1: 20 } : { x0: 1.2, x1: 5, y0: 14, y1: 20 };
        return { you: [0, 7.2], feed: { from: [0, 18, 1], to: [g.rng() * 1.4 - 0.7, 5.0], T: 1.0 }, zone: zone };
      },
      check: null }
  ];

  // ---------------------------------------------------------------- game
  function Game(opts) {
    opts = opts || {};
    this.rng = rngMake(opts.seed == null ? (Date.now() & 0x7fffffff) : opts.seed);
    this.auto = !!opts.auto;
    const R = opts.rules || {};
    this.rules = { gamesPerSet: R.gamesPerSet || 6, bestOf: R.bestOf || 1, golden: !!R.golden, tiebreak: R.tiebreak !== false };
    const O = opts.opp || { level: LEGACY_LEVEL[opts.difficulty] || 5, style: 'balanced' };
    const D = levelParams(O.level), S = STYLES[O.style] || STYLES.balanced;
    const PL = levelParams(opts.partnerLevel || 7);
    // Your own skills, 0 to 6 each. 3 is the neutral value used outside career mode.
    const me = Object.assign({ speed: 3, control: 3, power: 3 }, opts.me);
    this.players = [
      mkPlayer(0, 0, 'You', !this.auto, this.auto ? 4.8 : 5.15 + 0.15 * me.speed, 0.8, 0.18, 1),
      mkPlayer(1, 0, 'Your partner', false, PL.speed, PL.skill, PL.react, PL.sloppy),
      mkPlayer(2, 1, 'Opponent', false, D.speed, D.skill + S.skill, D.react, D.sloppy),
      mkPlayer(3, 1, 'Opponent', false, D.speed, D.skill + S.skill, D.react, D.sloppy)
    ];
    this.players[0].pace = 0.91 + 0.03 * me.power; this.players[0].qBase = 0.91 + 0.02 * me.control;
    this.players[2].style = this.players[3].style = S; this.players[2].pace = this.players[3].pace = S.pace;
    this.meta = opts.meta || null;
    this.track = { shots: [], points: [] };
    this.time = 0; this.acc = 0;
    this.events = []; this.log = [];
    this.drill = null;
    if (opts.drill) for (let i = 0; i < DRILLS.length; i++) if (DRILLS[i].id === opts.drill) this.drill = DRILLS[i];
    if (this.drill) this.newDrill(); else this.newMatch();
    this.state = 'ready';
  }

  Game.prototype.newMatch = function () {
    this.sets = [0, 0]; this.setScores = [];
    this.games = [0, 0]; this.points = [0, 0];
    this.gameCount = 0; this.pointInGame = 0; this.tiebreak = false; this.matchWinner = -1;
    this.stats = { pts: [0, 0], shots: { drive: 0, lob: 0, chiquita: 0, bandeja: 0, vibora: 0, smash: 0 }, errors: 0, winners: 0, netWon: 0, longest: 0 };
    this.track = { shots: [], points: [] };
    this.startPoint();
  };

  Game.prototype.start = function () { if (this.state === 'ready') this.state = this.drill ? 'feed' : 'serve'; };

  Game.prototype.setLocal = function (p, lx, ly) { const g = loc(p.team, lx, ly); p.x = g[0]; p.y = g[1]; };

  Game.prototype.mate = function (p) {
    const ps = this.players;
    for (let i = 0; i < 4; i++) if (ps[i].team === p.team && ps[i] !== p) return ps[i];
  };

  Game.prototype.clearPoint = function () {
    for (let i = 0; i < 4; i++) {
      const p = this.players[i];
      p.plan = null; p.swing = null; p.prevDist = Infinity; p.reactUntil = 0; p.moving = 0;
    }
    this.serveTimer = 0; this.rally = 0;
    this.path = null; this.assigned = null; this.humanPlan = null; this.suggest = null;
    this.result = null; this.lastShot = [null, null]; this.lastHitter = null; this.lastTracked = null; this.high = false; this.suggestType = null;
  };

  Game.prototype.startPoint = function () {
    const ps = this.players;
    // In a tie-break the serve changes after the first point, then every two points.
    const turn = this.tiebreak ? this.gameCount + Math.floor((this.pointInGame + 1) / 2) : this.gameCount;
    const srv = ps[[0, 2, 1, 3][turn % 4]];
    const sgn = this.pointInGame % 2 === 0 ? 1 : -1;
    this.clearPoint();
    for (let i = 0; i < 4; i++) ps[i].hidden = false;
    const mate = this.mate(srv);
    srv.side = sgn; this.setLocal(srv, sgn * 2.6, 2.6);
    mate.side = -sgn; this.setLocal(mate, -sgn * 2.3, 7.3);
    const rt = 1 - srv.team;
    const a = ps[rt === 0 ? 0 : 2], b = ps[rt === 0 ? 1 : 3];
    a.side = -1; b.side = 1;
    const rec = sgn === 1 ? b : a, other = sgn === 1 ? a : b;
    this.setLocal(rec, rec.side * 2.6, 1.6);
    this.setLocal(other, other.side * 2.5, 3.2);
    this.server = srv; this.receiver = rec;
    this.formation = [null, null];
    this.formation[srv.team] = 'net'; this.formation[rt] = 'back';
    this.ball = { x: srv.x, y: srv.y, z: 0.9, vx: 0, vy: 0, vz: 0, bounces: 0, walls: 0, lastTeam: srv.team,
      dead: null, gone: false, serve: false, serveSign: 0, held: true, bx: 0, by: 0 };
    this.state = 'serve';
  };

  Game.prototype.oppAtNet = function (team) {
    let n = 0;
    for (let i = 0; i < 4; i++) {
      const o = this.players[i];
      if (o.team !== team && !o.hidden && loc(o.team, o.x, o.y)[1] > 5.5) n++;
    }
    return n;
  };

  Game.prototype.hit = function (p, type, aim, q, stretch) {
    const b = this.ball;
    // An opponent taking your shot out of the air: note it against that shot for the analysis.
    if (this.lastTracked) { if (p.team === 1 && b.bounces === 0) this.lastTracked.volleyed = true; this.lastTracked = null; }
    if (type !== 'serve') {
      if (p.human) type = (b.z >= 1.7 ? HIGH_SET : LOW_SET)[type] || type;
      else if ((type === 'smash' || type === 'bandeja' || type === 'vibora') && b.z < 1.7) type = 'drive';
    }
    const ly = loc(p.team, p.x, p.y)[1];
    const oppNet = this.oppAtNet(p.team);
    if (this.drill && p.id === 0) this.drillFail = this.drill.check ? this.drill.check({ type: type, walls: b.walls, z: b.z }) : null;
    const rec = b.z >= 1.8 ? (ly >= 6.5 ? 'smash' : 'bandeja') : oppNet === 2 ? 'lob' : 'drive';
    // Which stroke to demonstrate in the coaching moment (a drive taken before the bounce is a volley).
    if (p.id === 0 && p.human && type !== 'serve') this.coachShot = (type === 'drive' && b.bounces === 0) ? 'volley' : type;
    launch(b, p.team, type, aim, q + (Q_MOD[type] || 0), this.rng, p.pace);
    b.low = LOW_BOUNCE[type] || 0;
    b.lastTeam = p.team; b.bounces = 0; b.walls = 0; b.dead = null; b.held = false;
    b.serve = type === 'serve';
    if (b.serve) b.serveSign = Math.sign(aim);
    this.rally++;
    p.swingT = this.time; p.plan = null; p.swing = null;
    this.lastHitter = p;
    this.lastShot[p.team] = { p: p, type: type, oppNet: oppNet, ly: ly };
    if (p.id === 0 && this.stats && this.stats.shots[type] != null) this.stats.shots[type]++;
    if (!this.drill && !p.style.stayBack && (type === 'lob' || ly > 5 || oppNet === 0)) this.formation[p.team] = 'net';
    this.path = predict(b); this.path.t0 = this.time;
    if (p.id === 0 && type !== 'serve' && !this.drill) {
      const d = this.path.dead, err = !!(d && d.winner === 1), sm = this.path.samples, end = sm[sm.length - 1];
      this.lastTracked = { type: type, x: p.x, y: p.y, oppNet: oppNet, atNet: ly > 5.5, stretch: stretch || 0, rec: rec,
        result: err ? d.reason : 'in', land: !err && this.path.bounce ? { x: this.path.bounce.x, y: this.path.bounce.y } : null,
        end: end ? { x: end.x, y: end.y } : null, volleyed: false, point: this.track.points.length };
      this.track.shots.push(this.lastTracked);
    }
    this.assign(1 - p.team);
    this.events.push(type === 'smash' ? 'smash' : 'hit');
  };

  // Find the easiest moment for this player to meet the ball along its predicted path.
  Game.prototype.bestSample = function (p) {
    const path = this.path, b = this.ball, now = this.time;
    const pl = loc(p.team, p.x, p.y);
    let best = null;
    for (let i = 0; i < path.samples.length; i++) {
      const s = path.samples[i];
      const sl = loc(p.team, s.x, s.y);
      if (sl[1] > 9.6 || sl[1] < 0.2 || Math.abs(sl[0]) > 4.9) continue;
      const volley = s.b === 0;
      if (volley) { if (b.serve || sl[1] < 4.5 || s.z < 0.7 || s.z > 2.6) continue; }
      else if (s.z < 0.35 || s.z > 2.3) continue;
      const avail = path.t0 + s.t - now - p.react;
      if (avail <= 0.02) continue;
      const dist = Math.hypot(sl[0] - pl[0], sl[1] - pl[1]);
      const need = Math.max(0, dist - REACH * 0.35) / (p.speed * avail);
      const zc = sl[1] >= 4.5 ? Math.min(Math.abs(s.z - 1.05), Math.abs(s.z - 2.2) + 0.1) : Math.abs(s.z - 1.05);
      let cost = (need > 1 ? 4 + need : need) + 0.25 * zc + 0.05 * s.t;
      if (Math.sign(sl[0]) !== p.side && Math.abs(sl[0]) > 0.4) cost += 0.6;
      if (b.serve && p !== this.receiver) cost += 10;
      if (!best || cost < best.cost) best = { p: p, cost: cost, need: need, plan: { t: path.t0 + s.t, x: s.x, y: s.y, z: s.z, volley: volley, ox: 0, oy: 0 } };
    }
    return best;
  };

  // Decide which player on the receiving team should take the ball.
  Game.prototype.assign = function (team) {
    this.assigned = null; this.humanPlan = null;
    const mates = this.players.filter(function (p) { return p.team === team && !p.hidden; });
    for (let i = 0; i < mates.length; i++) { mates[i].plan = null; mates[i].reactUntil = this.time + mates[i].react; }
    const d = this.path.dead;
    if (d && d.winner === team) return; // the shot is going out or into the net: leave it
    let best = null;
    for (let i = 0; i < mates.length; i++) {
      const c = this.bestSample(mates[i]);
      if (c && (!best || c.cost < best.cost)) best = c;
    }
    if (!best) return;
    this.assigned = best.p;
    if (best.p.human) this.humanPlan = best.plan;
    else {
      // AI players misjudge the ball a little, and more when they are rushed.
      const sg = (0.3 + 1.1 * Math.min(best.need, 1.2)) * best.p.sloppy;
      best.plan.ox = gauss(this.rng) * sg; best.plan.oy = gauss(this.rng) * sg;
      best.p.plan = best.plan;
    }
    if (best.plan.volley) this.formation[team] = 'net';
    else if (loc(team, best.plan.x, best.plan.y)[1] < 5.5) this.formation[team] = 'back';
  };

  Game.prototype.aiShot = function (p) {
    const b = this.ball, rng = this.rng;
    const ly = loc(p.team, p.x, p.y)[1];
    const oppNet = this.oppAtNet(p.team);
    let type;
    if (b.z >= 1.8) {
      const r = rng(), sm = p.style.smash;
      type = ly < 4.5 ? 'bandeja' : r < sm ? 'smash' : r < sm + 0.2 ? 'vibora' : 'bandeja';
    } else {
      const base = oppNet === 2 ? 0.75 : oppNet === 1 ? 0.4 : ly < 5 ? 0.3 : 0;
      type = rng() < Math.min(0.92, base * p.style.lob) ? 'lob' : (oppNet >= 1 && rng() < 0.15) ? 'chiquita' : 'drive';
    }
    const sp = p.style.spread, cands = [-sp, -0.5 * sp, 0, 0.5 * sp, sp];
    let bestAim = 0, bestScore = -1;
    for (let i = 0; i < cands.length; i++) {
      const tx = cands[i] * 3.4;
      let gap = 99;
      for (let j = 0; j < 4; j++) {
        const o = this.players[j];
        if (o.team === p.team) continue;
        gap = Math.min(gap, Math.abs(loc(p.team, o.x, o.y)[0] - tx));
      }
      const score = gap + rng() * 1.2;
      if (score > bestScore) { bestScore = score; bestAim = cands[i]; }
    }
    return { type: type, aim: bestAim };
  };

  Game.prototype.doServe = function () {
    const s = this.server;
    this.state = 'rally';
    this.hit(s, 'serve', -s.side, 1);
  };

  Game.prototype.movePlayers = function (input) {
    const b = this.ball;
    for (let i = 0; i < 4; i++) {
      const p = this.players[i];
      if (p.hidden) continue;
      if (p.human) {
        if (this.state === 'serve' && this.server === p) { p.moving = 0; continue; }
        let mx = input.mx || 0, my = input.my || 0;
        const m = Math.hypot(mx, my);
        if (m > 1) { mx /= m; my /= m; }
        p.x = clamp(p.x + mx * p.speed * STEP, -4.6, 4.6);
        p.y = clamp(p.y + my * p.speed * STEP, 0.4, 9.4);
        p.moving = Math.min(m, 1);
        continue;
      }
      if (this.state !== 'rally' || this.time < p.reactUntil) { p.moving = 0; continue; }
      const l = loc(p.team, p.x, p.y);
      let tx, ty;
      if (p.plan) { const t = loc(p.team, p.plan.x, p.plan.y); tx = t[0] + p.plan.ox; ty = t[1] + p.plan.oy; }
      else {
        const bl = loc(p.team, b.x, b.y);
        tx = p.side * 2.4 + 0.12 * bl[0];
        ty = this.formation[p.team] === 'net' ? 7.3 : 2.6;
      }
      tx = clamp(tx, -4.6, 4.6); ty = clamp(ty, 0.4, 9.4);
      const dx = tx - l[0], dy = ty - l[1], d = Math.hypot(dx, dy);
      const stepLen = p.speed * STEP;
      if (d <= stepLen) { l[0] = tx; l[1] = ty; p.moving = 0; }
      else { l[0] += dx / d * stepLen; l[1] += dy / d * stepLen; p.moving = 1; }
      this.setLocal(p, l[0], l[1]);
    }
  };

  Game.prototype.tryHits = function (input) {
    const b = this.ball;
    if (b.dead || b.held) return;
    for (let i = 0; i < 4; i++) {
      const p = this.players[i];
      if (p.hidden || p.team === b.lastTeam) continue;
      if (loc(p.team, b.x, b.y)[1] >= NET_Y) continue;
      if (b.serve && b.bounces === 0) continue;
      const dist = Math.hypot(b.x - p.x, b.y - p.y);
      if (p.human) {
        if (!p.swing) continue;
        if (this.time > p.swing.until) { p.swing = null; continue; }
        if (dist <= REACH && b.z >= 0.1 && b.z <= 2.7) {
          if (dist >= p.prevDist - 1e-6 || p.swing.until - this.time <= STEP * 2 || (b.vz < 0 && b.z < 0.3)) {
            const st = dist / REACH;
            const q = p.qBase - 0.5 * st * st - 0.08 * p.moving - ((b.z < 0.3 || b.z > 2.45) ? 0.15 : 0);
            this.hit(p, p.swing.type, clamp(input.aim || 0, -1, 1), q, st);
            return;
          }
        }
        p.prevDist = dist;
      } else if (p.plan) {
        if (dist <= REACH && b.z >= 0.2 && b.z <= 2.7 && this.time >= p.plan.t - 0.02) {
          if (this.drill) {
            this.drillEnd(false, this.drillFail || 'They reached it at the net. Play the LOB from a balanced position so it clears them.');
            return;
          }
          const st = dist / REACH;
          const c = this.aiShot(p);
          const sp = Math.hypot(b.vx, b.vy, b.vz);
          this.hit(p, c.type, c.aim, p.skill - 0.5 * st * st - 0.02 * Math.max(0, sp - 9) - (p.plan && p.plan.volley && b.z < 0.6 ? 0.2 : 0), st);
          return;
        }
      }
    }
  };

  Game.prototype.updateSuggest = function () {
    this.suggest = null; this.suggestType = null; this.high = false;
    const H = this.players[0], b = this.ball, pl = this.humanPlan;
    if (!H.human || this.state !== 'rally' || b.dead || b.lastTeam !== 1) return;
    // Which set of shots the buttons offer: judged from the ball itself once it is close.
    if (pl && this.assigned === H) this.high = (Math.hypot(b.x - H.x, b.y - H.y) < 3 ? b.z : pl.z) >= 1.7;
    if (this.drill) { this.suggest = this.drill.shot; return; }
    if (this.assigned !== H || !pl) return;
    this.suggestType = this.high ? (pl.y >= 6.5 ? 'smash' : 'bandeja') : this.oppAtNet(0) === 2 ? 'lob' : 'drive';
    this.suggest = SLOT_OF[this.suggestType];
  };

  Game.prototype.suggestText = function () {
    if (this.drill) return '';
    switch (this.suggestType) {
      case 'lob': return 'Both opponents at the net: LOB';
      case 'smash': return 'High ball close to the net: SMASH';
      case 'bandeja': return 'High ball: BANDEJA deep, keep the net';
      case 'drive': return 'Opponents are back: DRIVE deep';
    }
    return '';
  };

  Game.prototype.makeTip = function (res) {
    const H = this.players[0], f = this.formation, mine = this.lastShot[0];
    const humanHit = this.lastHitter === H, won = res.winner === 0;
    if (!won && humanHit) {
      if (res.reason === 'net') return 'Into the net. Get your feet closer to the ball, or play the lob for a safer margin.';
      if (res.reason === 'wall' || res.reason === 'out') return 'Out: the ball must bounce on their court before it touches the glass. Stretching for a shot costs you control.';
      if (res.reason === 'short') return 'That landed on your own side. Give the ball more time and stand closer to it.';
    }
    if (!won && res.reason === 'double' && this.assigned === H) {
      if (this.ball.walls > 0) return 'Let the ball come off the back glass, then hit it as it travels away from the wall.';
      if (mine && mine.p === H && mine.type === 'drive' && mine.oppNet === 2) return 'A drive at two players on the net feeds their volley. Lob to move them back.';
      return 'Recover to your position after every shot so the next ball is within reach.';
    }
    if (!won && res.reason === 'out-of-court') return 'A short lob gave them a smash. Lobs need depth: aim for the last two metres of the court.';
    if (!won && f[1] === 'net' && f[0] === 'back') return 'They held the net and your pair stayed back. Lob to push them off the net, then move forward together.';
    if (won) {
      if (f[0] === 'net') return 'That is padel: your pair took the net and finished the point from there.';
      if (mine && mine.p === H && mine.type === 'lob') return 'Good lob. Follow it to the net with your partner and you take control of the point.';
      if (res.reason !== 'double') return 'They made the error. Keeping the ball deep and in play wins a lot of padel points.';
    }
    return 'When in doubt, play down the middle: it is the lowest-risk target and causes confusion.';
  };

  Game.prototype.reasonText = function (res) {
    const n = this.lastHitter ? this.lastHitter.name : 'Player';
    switch (res.reason) {
      case 'net': return n + ' hit the net';
      case 'wall': return n + ' hit the glass before the bounce';
      case 'out': return n + ' hit it out of the court';
      case 'short': return n + ' did not clear the net';
      case 'fault': return 'Service fault';
      case 'out-of-court': return n + ' smashed it out of the court';
      default: return 'Second bounce: a winner from ' + (n === 'You' ? 'you' : n === 'Your partner' ? 'your partner' : 'the opponent');
    }
  };

  Game.prototype.endPoint = function () {
    const res = this.ball.dead, w = res.winner, st = this.stats;
    this.result = res;
    st.pts[w]++; st.longest = Math.max(st.longest, this.rally);
    if (this.lastHitter && this.lastHitter.id === 0) {
      if (w === 1) st.errors++;
      else if (res.reason === 'double' || res.reason === 'out-of-court') st.winners++;
    }
    if (w === 0 && this.formation[0] === 'net') st.netWon++;
    this.title = w === 0 ? 'Your point' : 'Their point';
    this.sub = this.reasonText(res);
    this.tip = this.makeTip(res);
    this.log.push({ winner: w, reason: res.reason, rally: this.rally, hitter: this.lastHitter ? this.lastHitter.id : -1 });
    this.track.points.push({ winner: w, reason: res.reason, rally: this.rally, by: this.lastHitter ? this.lastHitter.id : -1,
      f0: this.formation[0], f1: this.formation[1], yours: this.assigned === this.players[0], glass: this.ball.walls > 0 });

    this.points[w]++;
    const pw = this.points[w], pl = this.points[1 - w];
    const gameWon = this.tiebreak ? (pw >= 7 && pw - pl >= 2) : (pw >= 4 && (pw - pl >= 2 || this.rules.golden));
    if (gameWon) {
      this.games[w]++; this.points = [0, 0]; this.gameCount++; this.pointInGame = 0;
      const N = this.rules.gamesPerSet, gw = this.games[w], gl = this.games[1 - w];
      const setWon = this.tiebreak || (gw >= N && gw - gl >= 2);
      this.tiebreak = false;
      if (setWon) {
        this.setScores.push(this.games.slice()); this.sets[w]++;
        if (this.sets[w] > this.rules.bestOf / 2) this.matchWinner = w; else this.games = [0, 0];
      } else if (this.rules.tiebreak && gw === N && gl === N) this.tiebreak = true;
    } else this.pointInGame++;

    this.state = 'point'; this.pointTimer = 0; this.suggest = null;
    this.events.push(w === 0 ? 'won' : 'lost');
  };

  Game.prototype.pointText = function (team) {
    const a = this.points[team], o = this.points[1 - team];
    if (this.tiebreak) return String(a);
    if (a >= 3 && o >= 3) return a > o ? 'AD' : '40';
    return POINT_NAMES[Math.min(a, 3)];
  };

  Game.prototype.statusText = function () {
    if (this.drill || this.matchWinner >= 0) return '';
    if (this.tiebreak) return 'Tie-break';
    if (this.rules.golden && this.points[0] === 3 && this.points[1] === 3) return 'Golden point';
    return '';
  };

  // ---------------------------------------------------------------- drill flow
  Game.prototype.newDrill = function () {
    this.drillBall = 0; this.drillScore = 0; this.drillN = 10; this.drillOver = false;
    this.stats = null; this.matchWinner = -1;
    this.sets = [0, 0]; this.games = [0, 0]; this.points = [0, 0]; this.setScores = [];
    this.startDrillBall();
  };

  Game.prototype.startDrillBall = function () {
    const ps = this.players, d = this.drill, cfg = d.setup(this, this.drillBall);
    this.clearPoint();
    ps[0].hidden = false; ps[0].x = cfg.you[0]; ps[0].y = cfg.you[1]; ps[0].side = cfg.you[0] >= 0 ? 1 : -1;
    ps[1].hidden = true;
    ps[2].hidden = ps[3].hidden = !d.opps;
    ps[2].side = -1; ps[3].side = 1;
    this.setLocal(ps[2], -2.3, 7.3); this.setLocal(ps[3], 2.3, 7.3);
    this.cfg = cfg; this.zone = cfg.zone; this.drillFail = null;
    this.server = ps[2]; this.receiver = ps[0];
    this.formation = ['back', 'net'];
    const f = cfg.feed.from;
    this.ball = { x: f[0], y: f[1], z: f[2], vx: 0, vy: 0, vz: 0, bounces: 0, walls: 0, lastTeam: 1,
      dead: null, gone: false, serve: false, serveSign: 0, held: true, bx: 0, by: 0 };
    this.state = 'feed';
  };

  Game.prototype.feed = function () {
    const b = this.ball, f = this.cfg.feed, H = this.players[0];
    b.vx = (f.to[0] - f.from[0]) / f.T; b.vy = (f.to[1] - f.from[1]) / f.T;
    b.vz = (-f.from[2] + 0.5 * G * f.T * f.T) / f.T;
    b.held = false;
    this.state = 'rally';
    this.path = predict(b); this.path.t0 = this.time;
    this.assigned = H;
    const c = this.bestSample(H);
    this.humanPlan = c ? c.plan : null;
    this.feedTime = this.time;
    this.events.push('hit');
  };

  Game.prototype.drillEnd = function (ok, msg) {
    if (ok) this.drillScore++;
    this.result = { winner: ok ? 0 : 1, reason: 'drill' };
    this.title = ok ? 'Good' : 'Miss';
    this.sub = msg; this.tip = '';
    this.state = 'point'; this.pointTimer = 0; this.suggest = null;
    this.events.push(ok ? 'won' : 'lost');
  };

  Game.prototype.drillCheck = function () {
    const b = this.ball, z = this.zone;
    if (b.lastTeam === 0) {
      if (b.dead) {
        const r = b.dead.reason;
        this.drillEnd(false, this.drillFail || (r === 'net' ? 'Into the net. Stand closer to the ball before you swing.'
          : r === 'short' ? 'That landed on your own side.' : 'Out: it reached the glass before bouncing. Stretching costs you control.'));
      } else if (b.bounces === 1) {
        if (this.drillFail) this.drillEnd(false, this.drillFail);
        else if (b.bx >= z.x0 && b.bx <= z.x1 && b.by >= z.y0 && b.by <= z.y1) this.drillEnd(true, 'In the zone.');
        else this.drillEnd(false, 'In the court, but outside the yellow zone.');
      }
    } else if (b.dead) {
      this.drillEnd(false, this.players[0].swingT > this.feedTime ? 'You swung but did not connect. Move your feet so the ball is within reach.'
        : 'No shot played. Press a shot button as the ball reaches you.');
    }
  };

  Game.prototype.stars = function () { const s = this.drillScore; return s >= 9 ? 3 : s >= 7 ? 2 : s >= 5 ? 1 : 0; };

  // ---------------------------------------------------------------- main step
  Game.prototype.step = function (input) {
    this.time += STEP;
    const b = this.ball, H = this.players[0];
    if (this.state === 'serve') {
      this.serveTimer += STEP;
      this.movePlayers(input);
      b.x = this.server.x; b.y = this.server.y; b.z = 0.9;
      if (this.server.human) { if (input.shot && this.serveTimer > 0.3) { input.shot = null; this.doServe(); } }
      else if (this.serveTimer > 1.1) this.doServe();
      input.shot = null;
    } else if (this.state === 'feed') {
      this.serveTimer += STEP;
      this.movePlayers(input);
      input.shot = null;
      if (this.serveTimer > 0.9) this.feed();
    } else if (this.state === 'rally') {
      if (input.shot && H.human) {
        H.swing = { type: input.shot, until: this.time + 0.34 };
        H.swingT = this.time; H.prevDist = Infinity;
      }
      input.shot = null;
      const ev = advance(b, STEP);
      if (ev === 1) this.events.push('bounce'); else if (ev) this.events.push('wall');
      if (this.drill) this.drillCheck();
      else if (b.dead) this.endPoint();
      if (this.state === 'rally') { this.movePlayers(input); this.tryHits(input); this.updateSuggest(); }
    } else if (this.state === 'point') {
      const ev = advance(b, STEP);
      if (b.z <= 0 && Math.abs(b.vz) < 0.01) { b.vx *= 0.97; b.vy *= 0.97; }
      if (ev === 1 && Math.abs(b.vz) > 1.5) this.events.push('bounce');
      this.pointTimer += STEP;
      const wait = this.drill ? 1.7 : this.auto ? 0.8 : 3.4;
      const skip = input.shot && this.pointTimer > 0.6;
      input.shot = null;
      if (this.pointTimer > wait || skip) {
        if (this.drill) {
          this.drillBall++;
          if (this.drillBall >= this.drillN) { this.drillOver = true; this.state = 'over'; } else this.startDrillBall();
        } else if (this.matchWinner >= 0) this.state = 'over';
        else this.startPoint();
      }
    } else input.shot = null;
  };

  Game.prototype.update = function (dt, input) {
    this.acc += dt;
    let n = 0;
    while (this.acc >= STEP && n < 60) { this.step(input); this.acc -= STEP; n++; }
    if (n === 60) this.acc = 0;
  };

  const Padel = { Game: Game, DRILLS: DRILLS, predict: predict, advance: advance, loc: loc,
    C: { HALF_W: HALF_W, LEN: LEN, NET_Y: NET_Y, NET_H: NET_H, SERVICE: SERVICE, BACK_H: BACK_H, REACH: REACH, sideH: sideH } };
  if (typeof module !== 'undefined' && module.exports) module.exports = Padel;
  else root.Padel = Padel;
})(typeof window !== 'undefined' ? window : this);
