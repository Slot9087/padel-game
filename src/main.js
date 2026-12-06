// Menus, saved settings, input (touch, mouse, keyboard), sound and the game loop.
(function () {
  'use strict';
  const qs = new URLSearchParams(location.search);
  const speed = +qs.get('speed') || 1;
  const $ = function (id) { return document.getElementById(id); };
  const frame = $('frame'), cv = $('game'), uiEl = $('ui'), pauseBtn = $('pauseBtn');

  // ---------------------------------------------------------------- saved data
  const KEY = 'padel.v1';
  const APP_VERSION = '1.0.0';
  const store = { look: Object.assign({}, Padel.DEFAULT_LOOK),
    settings: { gamesPerSet: 6, bestOf: 1, golden: false, tiebreak: true, level: 5, style: 'balanced', coach: true, technique: 'first', swing: true, view3d: true, sound: true },
    best: {}, seen: {},
    career: { attrs: { speed: 0, control: 0, power: 0 }, points: 0, beaten: {}, goals: {} } };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (saved) { Object.assign(store.look, saved.look); Object.assign(store.settings, saved.settings); Object.assign(store.best, saved.best); Object.assign(store.seen, saved.seen);
      if (saved.career) { Object.assign(store.career, saved.career); store.career.attrs = Object.assign({ speed: 0, control: 0, power: 0 }, saved.career.attrs); } }
  } catch (e) { /* storage unavailable: play with defaults */ }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* ignore */ } }

  // ---------------------------------------------------------------- state
  const R = new Padel.Renderer(cv);
  const input = { mx: 0, my: 0, aim: 0, shot: null };
  const ui = { buttons: [], joy: { active: false, id: -1, ox: 0, oy: 0, dx: 0, dy: 0 }, joyHome: { x: 0, y: 0 }, joyR: 40,
    look: store.look, coach: true, backdrop: true, paused: false };
  const keys = {};
  const Career = Padel.Career;
  let mode = 'menu', paused = false, overAt = 0, lastStart = null, current = null, coach = null;
  const DRILL_STROKE = { deep: 'drive', lob: 'lob', glass: 'drive', smash: 'smash', bandeja: 'bandeja', vibora: 'vibora', aim: 'volley' };
  const COACH_SECONDS = 4.2;
  function startCoach(id) { coach = { id: id, t: 0, trace: null }; ui.coachCard = { id: id, u: 0, trace: null }; ui.joy.active = false; ui.joy.dx = ui.joy.dy = 0; }
  function endCoach() {
    const was = mode;
    coach = null; ui.coachCard = null; input.shot = null;
    if (was === 'trainer') { mode = 'menu'; show('technique'); }
  }

  // ---------------------------------------------------------------- "your turn": trace the swing with a finger
  // How long the traced swing should take for each stroke, in seconds, and what to say when it is too slow or too fast.
  const TEMPO = {
    drive: [0.25, 0.9, 'Too slow: accelerate through the ball.', 'Too rushed: smooth and through.'],
    lob: [0.5, 1.5, 'Too slow: one smooth lift.', 'Too fast. The lob is a smooth lift, not a hit.'],
    chiquita: [0.6, 1.8, 'A touch quicker.', 'Too hard. Soft hands: this is a touch shot.'],
    volley: [0.1, 0.6, 'Too slow: a volley is a short, firm punch.', 'Good and sharp.'],
    bandeja: [0.4, 1.2, 'Too slow: keep it flowing.', 'Too hard. The bandeja is controlled, about 60% power.'],
    vibora: [0.2, 0.8, 'Whip it faster: the vibora needs racket speed.', 'Even the vibora needs some control.'],
    smash: [0.12, 0.6, 'Faster: reach up and snap down.', 'Good and fast.']
  };
  function newTrace() { return { phase: 'ready', idx: 0, devSum: 0, n: 0, t0: 0, contactDev: 99, checks: null, shown: 0, finger: null, pid: -1 }; }
  function traceReach() { const p = R.tracePath; return p ? Math.max(16, Math.min(30, p.len * 0.2)) : 24; }
  function traceDown(p, pid) {
    const tr = coach.trace, path = R.tracePath;
    if (!path || tr.phase === 'drawing' || (tr.phase === 'result' && tr.shown < 0.5)) return;
    if (Math.hypot(p.x - path.pts[0][0], p.y - path.pts[0][1]) > 40) return;
    Object.assign(tr, newTrace(), { phase: 'drawing', t0: performance.now(), finger: p, pid: pid });
  }
  function traceMove(p, pid) {
    const tr = coach.trace, path = R.tracePath;
    if (!path || tr.phase !== 'drawing' || pid !== tr.pid) return;
    const pts = path.pts, reach = traceReach();
    let best = tr.idx, dev = 1e9;
    for (let i = Math.max(0, tr.idx - 1); i <= Math.min(pts.length - 1, tr.idx + 4); i++) {
      const d = Math.hypot(p.x - pts[i][0], p.y - pts[i][1]);
      if (d < dev) dev = d;
      if (i > tr.idx && d <= reach) best = i;
    }
    tr.devSum += dev; tr.n++; tr.finger = p;
    if (tr.idx < path.contact && best >= path.contact) tr.contactDev = Math.hypot(p.x - pts[path.contact][0], p.y - pts[path.contact][1]);
    tr.idx = best;
    if (best === pts.length - 1) traceEnd(true);
  }
  function traceEnd(done) {
    const tr = coach.trace, path = R.tracePath;
    if (!tr || tr.phase !== 'drawing') return;
    const dur = (performance.now() - tr.t0) / 1000, avg = tr.devSum / Math.max(1, tr.n), sp = TEMPO[coach.id], reach = traceReach();
    const hitBall = tr.idx >= path.contact && tr.contactDev <= reach;
    tr.checks = [];
    if (!done) tr.checks.push({ ok: false, text: tr.idx < path.contact ? 'You stopped before the ball. Swing through it.' : 'Follow through: do not stop at the ball. Trace all the way to END.' });
    else tr.checks.push(avg <= reach * 0.6 ? { ok: true, text: 'Swing path: on the line.' } : { ok: false, text: 'Swing path: you drifted off the line. Follow the racket path.' });
    tr.checks.push(hitBall ? { ok: true, text: 'Contact: through the ball.' } : { ok: false, text: 'Contact: pass through the ring where the ball is.' });
    if (done) tr.checks.push(dur < sp[0] ? { ok: coach.id === 'volley' || coach.id === 'smash', text: sp[3] }
      : dur > sp[1] ? { ok: false, text: sp[2] } : { ok: true, text: 'Tempo: right for this shot.' });
    const good = tr.checks.every(function (k) { return k.ok; });
    tr.phase = 'result'; tr.shown = 0; tr.done = done;
    blip(good ? 880 : 200, 0.15, good ? 'sine' : 'sawtooth', good ? 0.25 : 0.12);
  }
  function inRect(p, b) { return b && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h; }
  // A touch while the coaching card is up: skip the demonstration, trace the swing, or press Continue.
  function coachDown(p, pid) {
    if (coach.trace) { if (inRect(p, R.coachBtn)) endCoach(); else traceDown(p, pid); }
    else if (coach.t > 0.5) { if (store.settings.swing) coach.t = Math.max(coach.t, COACH_SECONDS); else endCoach(); }
  }

  // After the player hits: show the technique for that stroke, depending on the setting.
  function checkCoach() {
    const id = game.coachShot;
    if (!id) return;
    game.coachShot = null;
    const m = store.settings.technique;
    if (m === 'always' || (m === 'first' && !store.seen[id])) { store.seen[id] = true; save(); startCoach(id); }
  }
  let game = backdropGame();

  function backdropGame() { const g = new Padel.Game({ auto: true }); g.start(); return g; }
  function rules() { const s = store.settings; return { gamesPerSet: s.gamesPerSet, bestOf: s.bestOf, golden: s.golden, tiebreak: s.tiebreak }; }

  function show(name) {
    ['menu', 'drills', 'player', 'settings', 'pause', 'career', 'analysis', 'technique'].forEach(function (n) { $('s-' + n).hidden = n !== name; });
    uiEl.hidden = !name;
    uiEl.scrollTop = 0;
    if (name === 'menu') {
      const s = store.settings;
      $('matchSummary').textContent = (s.bestOf > 1 ? 'Best of ' + s.bestOf + ' sets' : 'One set') + ' to ' + s.gamesPerSet + ' games, ' +
        (s.golden ? 'golden point' : 'advantage') + ', level ' + s.level + ' opponents';
      const beaten = Object.keys(store.career.beaten).length, total = Career.all().length;
      $('careerSummary').textContent = beaten === 0 ? 'Start at your local club and climb to the pro tour'
        : beaten >= total ? 'Completed: all ' + total + ' pairs beaten' : beaten + ' of ' + total + ' pairs beaten';
    }
    if (name === 'career') buildCareer();
    if (name === 'technique') buildTechnique();
    if (name === 'drills') buildDrills();
  }
  function toMenu(screen) {
    mode = 'menu'; paused = false; ui.backdrop = true; ui.paused = false;
    game = backdropGame(); pauseBtn.hidden = true; endCoach();
    show(screen || 'menu');
  }
  function begin(g, starter) {
    endCoach();
    game = g; mode = 'play'; paused = false; ui.backdrop = false; ui.paused = false; lastStart = starter;
    ui.coach = store.settings.coach;
    input.shot = null; ui.joy.active = false; ui.joy.dx = ui.joy.dy = 0;
    pauseBtn.hidden = false; show(null);
  }
  function startMatch() {
    current = null;
    begin(new Padel.Game({ rules: rules(), opp: { level: store.settings.level, style: store.settings.style }, seed: qs.get('seed') ? +qs.get('seed') : null }), startMatch);
  }
  function startCareer(tier, o) {
    current = { tier: tier, opp: o };
    begin(new Padel.Game({ rules: tier.rules, opp: { level: o.level, style: o.style }, me: store.career.attrs,
      partnerLevel: Math.min(9, o.level + 1), seed: qs.get('seed') ? +qs.get('seed') : null,
      meta: { title: 'vs ' + o.names, oppName: o.names,
        lines: [tier.name + ': ' + Career.rulesText(tier.rules) + '.', 'Scouting report: ' + o.scout, 'Bonus goal: ' + o.goal.text + '.'] } }),
      function () { startCareer(tier, o); });
  }
  function startDrill(id) { current = null; begin(new Padel.Game({ drill: id, seed: qs.get('seed') ? +qs.get('seed') : null }), function () { startDrill(id); }); }
  function setPaused(p) {
    if (mode !== 'play' || game.state === 'over') return;
    paused = p; ui.paused = p;
    if (p) { buildPauseSound(); show('pause'); } else show(null);
  }

  // ---------------------------------------------------------------- menu builders
  function group(parent, label) {
    const g = document.createElement('div'); g.className = 'group';
    const l = document.createElement('label'); l.textContent = label; g.appendChild(l);
    const c = document.createElement('div'); c.className = 'chips'; g.appendChild(c);
    parent.appendChild(g);
    return c;
  }
  function chips(parent, label, options, obj, key, onChange) {
    const c = group(parent, label);
    options.forEach(function (o) {
      const b = document.createElement('button');
      b.className = 'chip' + (obj[key] === o[0] ? ' on' : ''); b.textContent = o[1];
      b.addEventListener('click', function () {
        obj[key] = o[0]; save();
        Array.prototype.forEach.call(c.children, function (x) { x.classList.remove('on'); });
        b.classList.add('on');
        if (onChange) onChange();
      });
      c.appendChild(b);
    });
  }
  function swatches(parent, label, colours, obj, key) {
    const c = group(parent, label);
    colours.forEach(function (col) {
      const b = document.createElement('button');
      b.className = 'sw' + (obj[key] === col ? ' on' : ''); b.style.background = col; b.setAttribute('aria-label', label + ' ' + col);
      b.addEventListener('click', function () {
        obj[key] = col; save();
        Array.prototype.forEach.call(c.children, function (x) { x.classList.remove('on'); });
        b.classList.add('on');
      });
      c.appendChild(b);
    });
  }

  function buildSettings() {
    const f = $('settingsForm'), s = store.settings;
    f.innerHTML = '';
    chips(f, 'Set length', [[6, '6 games'], [4, '4 games (short)']], s, 'gamesPerSet');
    chips(f, 'Match length', [[1, '1 set'], [3, 'Best of 3 sets']], s, 'bestOf');
    chips(f, 'At deuce', [[false, 'Advantage'], [true, 'Golden point']], s, 'golden');
    chips(f, 'If games are level at the end of a set', [[true, 'Tie-break'], [false, 'Play on until 2 clear']], s, 'tiebreak');
    chips(f, 'Opponent level in quick matches (1 beginner, 10 tour professional)',
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (n) { return [n, String(n)]; }), s, 'level');
    chips(f, 'Opponent style in quick matches', [['balanced', 'All-rounders'], ['wall', 'The wall'], ['lobber', 'Lobbers'], ['attacker', 'Attackers']], s, 'style');
    chips(f, 'Coach hints during play', [[true, 'On'], [false, 'Off']], s, 'coach');
    chips(f, 'Technique coaching (pauses to show you the stroke)', [['first', 'First time for each shot'], ['always', 'Every shot'], ['off', 'Off']], s, 'technique',
      function () { if (s.technique === 'first') { store.seen = {}; save(); } });
    chips(f, 'Your turn: trace the swing with your finger after each demonstration', [[true, 'On'], [false, 'Off']], s, 'swing');
    chips(f, 'Sound', [[true, 'On'], [false, 'Off']], s, 'sound');
    chips(f, 'Graphics', [[true, '3D'], [false, 'Classic 2D']], s, 'view3d');
    // About: version, privacy policy, credits, and a way to wipe everything saved on this device.
    const about = document.createElement('div'); about.className = 'group';
    const lab = document.createElement('label'); lab.textContent = 'About'; about.appendChild(lab);
    const info = document.createElement('p'); info.className = 'hint';
    info.textContent = 'Version ' + APP_VERSION + '. Your progress is saved only on this device. Nothing is sent anywhere.';
    about.appendChild(info);
    const links = document.createElement('p'); links.className = 'hint'; links.style.marginTop = '8px';
    const pp = document.createElement('a'); pp.href = 'privacy.html'; pp.target = '_blank'; pp.rel = 'noopener'; pp.textContent = 'Privacy policy'; pp.style.color = '#e8ff3c';
    const cr = document.createElement('a'); cr.href = 'credits.html'; cr.target = '_blank'; cr.rel = 'noopener'; cr.textContent = 'Credits and licences'; cr.style.color = '#e8ff3c'; cr.style.marginLeft = '16px';
    links.appendChild(pp); links.appendChild(cr); about.appendChild(links);
    const wipe = document.createElement('button'); wipe.className = 'mini'; wipe.style.background = '#b33a3a'; wipe.textContent = 'Erase all saved data';
    wipe.addEventListener('click', function () {
      if (!window.confirm('Erase your career, drill scores, player design and settings from this device? This cannot be undone.')) return;
      try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
      location.reload();
    });
    about.appendChild(wipe);
    f.appendChild(about);
  }
  function buildPauseSound() {
    const f = $('pauseSound'); f.innerHTML = ''; f.className = '';
    chips(f, 'Sound', [[true, 'On'], [false, 'Off']], store.settings, 'sound');
  }

  const SKINS = ['#fbe0c8', '#f1c9a5', '#e0ac69', '#c68642', '#8d5524', '#5c3a1e'];
  const HAIRS = ['#1e1e1e', '#3b2a1a', '#6b4423', '#d6a45c', '#b33a1e', '#c9c9c9', '#e84393', '#0984e3'];
  const KIT = ['#ffd23f', '#ff9f43', '#ee5253', '#e84393', '#6c5ce7', '#0984e3', '#00cec9', '#10ac84', '#ffffff', '#16202b'];
  function buildPlayer() {
    const f = $('playerForm'), l = store.look;
    f.innerHTML = '';
    const g = document.createElement('div'); g.className = 'group';
    const lab = document.createElement('label'); lab.textContent = 'Name'; g.appendChild(lab);
    const inp = document.createElement('input'); inp.type = 'text'; inp.maxLength = 12; inp.value = l.name;
    inp.addEventListener('input', function () { l.name = inp.value.trim() || 'You'; save(); });
    g.appendChild(inp); f.appendChild(g);
    chips(f, 'Build', [['slim', 'Slim'], ['regular', 'Regular'], ['broad', 'Broad']], l, 'build');
    swatches(f, 'Skin', SKINS, l, 'skin');
    chips(f, 'Hair', [['short', 'Short'], ['long', 'Long'], ['bun', 'Bun'], ['bald', 'Shaved']], l, 'hairStyle');
    swatches(f, 'Hair colour', HAIRS, l, 'hair');
    chips(f, 'Headwear', [['none', 'None'], ['cap', 'Cap'], ['band', 'Headband']], l, 'headwear');
    swatches(f, 'Shirt', KIT, l, 'shirt');
    chips(f, 'Shirt design', [['plain', 'Plain'], ['stripe', 'Stripe'], ['sash', 'Sash'], ['halves', 'Halves']], l, 'pattern');
    swatches(f, 'Second colour (design, cap, headband)', KIT, l, 'accent');
    chips(f, 'Bottoms', [['shorts', 'Shorts'], ['skirt', 'Skirt']], l, 'bottoms');
    swatches(f, 'Bottoms colour', KIT, l, 'bottomsCol');
    swatches(f, 'Shoes', KIT, l, 'shoes');
    chips(f, 'Racket shape', [['round', 'Round'], ['tear', 'Teardrop'], ['diamond', 'Diamond']], l, 'racketShape');
    swatches(f, 'Racket colour', KIT, l, 'racket');
    chips(f, 'Playing hand', [['right', 'Right'], ['left', 'Left']], l, 'hand');
  }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  $('randomLook').addEventListener('click', function () {
    const l = store.look;
    l.skin = pick(SKINS); l.hair = pick(HAIRS); l.hairStyle = pick(['short', 'long', 'bun', 'bald']);
    l.headwear = pick(['none', 'none', 'cap', 'band']); l.shirt = pick(KIT); l.accent = pick(KIT);
    l.pattern = pick(['plain', 'stripe', 'sash', 'halves']); l.bottoms = pick(['shorts', 'skirt']);
    l.bottomsCol = pick(KIT); l.shoes = pick(KIT); l.racket = pick(KIT);
    l.racketShape = pick(['round', 'tear', 'diamond']); l.build = pick(['slim', 'regular', 'broad']);
    save(); buildPlayer();
  });

  function buildDrills() {
    const list = $('drillList'); list.innerHTML = '';
    Padel.DRILLS.forEach(function (d) {
      const b = document.createElement('button'); b.className = 'card';
      const best = store.best[d.id];
      const stars = best == null ? 0 : best >= 9 ? 3 : best >= 7 ? 2 : best >= 5 ? 1 : 0;
      const st = document.createElement('span'); st.className = 'stars'; st.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
      const t = document.createElement('b'); t.textContent = d.name;
      const p = document.createElement('p'); p.textContent = d.lesson + (best == null ? '' : ' Best: ' + best + '/10.');
      b.appendChild(st); b.appendChild(t); b.appendChild(p);
      b.addEventListener('click', function () { wake(); startDrill(d.id); });
      list.appendChild(b);
    });
  }

  // ---------------------------------------------------------------- technique screen
  function buildTechnique() {
    const list = $('techList'); list.innerHTML = '';
    $('techHint').textContent = 'Pick a stroke. Watch the demonstration, then trace the racket path with your finger. You get feedback on your swing path, the contact point and your tempo.';
    ['drive', 'lob', 'chiquita', 'volley', 'bandeja', 'vibora', 'smash'].forEach(function (id) {
      const s = Padel.Technique.STROKES[id], b = document.createElement('button');
      b.className = 'card';
      const t = document.createElement('b'); t.textContent = s.name;
      const p = document.createElement('p'); p.textContent = s.cues[1];
      b.appendChild(t); b.appendChild(p);
      b.addEventListener('click', function () {
        wake();
        mode = 'trainer'; show(null); startCoach(id);
      });
      list.appendChild(b);
    });
  }

  // ---------------------------------------------------------------- career screen
  const SKILLS = [['speed', 'Speed', 'Reach more balls'], ['control', 'Control', 'Tighter shot placement, fewer errors'], ['power', 'Power', 'Faster drives and smashes']];
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function buildCareer() {
    const c = store.career, body = $('careerBody');
    body.innerHTML = '';
    const sk = el('div', 'group');
    sk.appendChild(el('label', null, 'Your skills. Points to spend: ' + c.points));
    SKILLS.forEach(function (s) {
      const row = el('div', 'skill'), nm = el('div', 'nm', s[1]);
      nm.appendChild(el('small', null, s[2]));
      const v = c.attrs[s[0]];
      const plus = el('button', null, '+');
      plus.setAttribute('aria-label', 'Add a point to ' + s[1]);
      plus.disabled = c.points < 1 || v >= Career.SKILL_MAX;
      plus.addEventListener('click', function () { c.attrs[s[0]]++; c.points--; save(); buildCareer(); });
      row.appendChild(nm); row.appendChild(el('span', 'pips', '\u25CF'.repeat(v) + '\u25CB'.repeat(Career.SKILL_MAX - v))); row.appendChild(plus);
      sk.appendChild(row);
    });
    body.appendChild(sk);
    const list = Career.all();
    let idx = 0;
    Career.TIERS.forEach(function (tier) {
      const h = el('h3', null, tier.name);
      h.appendChild(el('small', null, Career.rulesText(tier.rules)));
      body.appendChild(h);
      tier.opponents.forEach(function (o) {
        const open = idx === 0 || c.beaten[list[idx - 1].opp.id];
        idx++;
        const card = el('button', 'card' + (open ? '' : ' locked'));
        card.appendChild(el('span', 'lvl', 'Level ' + o.level));
        card.appendChild(el('b', null, (c.beaten[o.id] ? '\u2713 ' : open ? '' : '\uD83D\uDD12 ') + o.names));
        card.appendChild(el('p', null, Career.STYLE_NAME[o.style] + (open ? '. ' + o.scout : '. Beat the pair above to unlock.')));
        card.appendChild(el('p', 'goal', 'Bonus goal: ' + o.goal.text + (c.goals[o.id] ? ' \u2605 done' : '')));
        if (open) card.addEventListener('click', function () { wake(); startCareer(tier, o); });
        else card.disabled = true;
        body.appendChild(card);
      });
    });
  }
  $('resetCareer').addEventListener('click', function () {
    if (!window.confirm('Reset your career? Wins, bonus goals and skill points will be cleared.')) return;
    store.career = { attrs: { speed: 0, control: 0, power: 0 }, points: 0, beaten: {}, goals: {} };
    save(); buildCareer();
  });

  // ---------------------------------------------------------------- post-match analysis
  const SHOT_COL = { drive: '#2e86de', lob: '#10ac84', smash: '#ee5253', bandeja: '#f39c12', vibora: '#9b59b6', chiquita: '#00cec9' };
  function meter(parent, label, value, help) {
    const m = el('div', 'meter'), top = el('div', 'top');
    top.appendChild(el('span', null, label)); top.appendChild(el('span', null, value == null ? 'n/a' : value + '%'));
    const bar = el('div', 'bar'), fill = el('i');
    fill.style.width = (value || 0) + '%';
    fill.style.background = value == null ? 'transparent' : value >= 70 ? '#7bed9f' : value >= 45 ? '#ffd23f' : '#ff7675';
    bar.appendChild(fill);
    m.appendChild(top); m.appendChild(bar); m.appendChild(el('small', null, help));
    parent.appendChild(m);
  }
  function drawMap(canvas, A) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), w = canvas.clientWidth, h = Math.round(w * 0.72);
    canvas.style.height = h + 'px'; canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    const c = canvas.getContext('2d'), m = 16;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const X = function (x) { return m + (Math.max(-5.4, Math.min(5.4, x)) + 5) / 10 * (w - 2 * m); };
    const Y = function (y) { return h - m - (Math.max(9.6, Math.min(20.4, y)) - 10) / 10 * (h - 2 * m); };
    c.fillStyle = '#0e2a40'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#1c6dd0'; c.fillRect(X(-5), Y(20), X(5) - X(-5), Y(10) - Y(20));
    c.fillStyle = 'rgba(255,210,63,0.22)'; c.fillRect(X(-5), Y(20), X(5) - X(-5), Y(16) - Y(20));
    c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 1.5;
    c.strokeRect(X(-5), Y(20), X(5) - X(-5), Y(10) - Y(20));
    c.beginPath(); c.moveTo(X(-5), Y(16.95)); c.lineTo(X(5), Y(16.95)); c.moveTo(X(0), Y(16.95)); c.lineTo(X(0), Y(10)); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.7)'; c.font = '600 10px system-ui, sans-serif'; c.textAlign = 'center';
    c.fillText('BACK GLASS (deep zone shaded)', w / 2, 11); c.fillText('NET', w / 2, h - 4);
    A.map.forEach(function (p) {
      const x = X(p.x), y = Y(p.y);
      if (p.result !== 'in') {
        c.strokeStyle = '#ff7675'; c.lineWidth = 2.5;
        c.beginPath(); c.moveTo(x - 5, y - 5); c.lineTo(x + 5, y + 5); c.moveTo(x + 5, y - 5); c.lineTo(x - 5, y + 5); c.stroke();
      } else if (p.volleyed) {
        c.strokeStyle = SHOT_COL[p.type] || '#fff'; c.lineWidth = 2;
        c.beginPath(); c.arc(x, y, 5, 0, 7); c.stroke();
      } else {
        c.fillStyle = SHOT_COL[p.type] || '#fff'; c.strokeStyle = 'rgba(0,0,0,0.4)'; c.lineWidth = 1;
        c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); c.stroke();
      }
    });
  }
  function showAnalysis() {
    const g = game, A = Padel.analyse(g), body = $('analysisBody'), won = g.matchWinner === 0;
    body.innerHTML = '';
    $('anTitle').textContent = (won ? 'You won ' : 'You lost ') + g.setScores.map(function (s) { return s[0] + '-' + s[1]; }).join(', ');
    if (current) {
      const c = store.career, o = current.opp, box = el('div', 'group');
      box.appendChild(el('label', null, 'Career: ' + o.names));
      if (won && !c.beaten[o.id]) { c.beaten[o.id] = true; c.points++; box.appendChild(el('p', 'note reward', 'First win against this pair: +1 skill point')); }
      const met = won && Career.goalMet(o.goal, A, g);
      if (met && !c.goals[o.id]) { c.goals[o.id] = true; c.points++; box.appendChild(el('p', 'note reward', 'Bonus goal achieved (' + o.goal.text + '): +1 skill point')); }
      else if (c.goals[o.id]) box.appendChild(el('p', 'note', 'Bonus goal already earned.'));
      else box.appendChild(el('p', 'note', 'Bonus goal not met: ' + o.goal.text + (won ? '.' : ' (it also needs a win).')));
      if (!won) box.appendChild(el('p', 'note', 'Scouting report: ' + o.scout));
      save(); body.appendChild(box);
    }
    const sc = el('div', 'group');
    sc.appendChild(el('label', null, 'Your match in four numbers'));
    meter(sc, 'Shots in', A.consistency, 'How many of your shots landed in their court');
    meter(sc, 'Right shot', A.selection, 'How often you chose the shot the situation called for');
    meter(sc, 'Depth', A.depth, 'Drives and lobs that landed in the last four metres');
    meter(sc, 'At the net', A.netShare, 'Share of points your pair finished at the net');
    body.appendChild(sc);
    const mp = el('div', 'group');
    mp.appendChild(el('label', null, 'Where your shots landed (their half, seen from above)'));
    const cvs = el('canvas'); cvs.id = 'mapCanvas'; mp.appendChild(cvs);
    mp.appendChild(el('p', 'hint', 'Blue drive, green lob, teal chiquita, orange bandeja, purple vibora, red smash. Hollow ring: they volleyed it. Red cross: your error.'));
    mp.appendChild(el('p', 'hint', A.drives + ' drives, ' + A.lobs + ' lobs, ' + A.chiquitas + ' chiquitas, ' + A.bandejas + ' bandejas, ' +
      A.viboras + ' viboras, ' + A.smashes + ' smashes. ' + A.errors + ' errors.'));
    if (A.netWin != null && A.backWin != null) mp.appendChild(el('p', 'hint', 'Points won: ' + A.netWin + '% with your pair at the net, ' + A.backWin + '% from the back.'));
    body.appendChild(mp);
    const wk = el('div', 'group');
    wk.appendChild(el('label', null, 'What went well'));
    if (A.strengths.length) A.strengths.forEach(function (t) { wk.appendChild(el('p', 'note good', t)); });
    else wk.appendChild(el('p', 'note', A.shots < 6 ? 'Too few shots to judge. Get more involved in the rallies.' : 'Nothing stood out this time.'));
    wk.appendChild(el('label', null, 'What to work on')).style.marginTop = '14px';
    if (A.work.length) A.work.forEach(function (it) {
      wk.appendChild(el('p', 'note work', it.text));
      if (it.drill) {
        const d = Padel.DRILLS.filter(function (x) { return x.id === it.drill; })[0];
        const b = el('button', 'mini', 'Practise: ' + d.name);
        b.addEventListener('click', function () { startDrill(it.drill); });
        wk.appendChild(b);
      }
    });
    else wk.appendChild(el('p', 'note', 'No clear weakness in this match. Try a higher opponent level.'));
    body.appendChild(wk);
    mode = 'review'; pauseBtn.hidden = true; ui.backdrop = true;
    show('analysis');
    drawMap(cvs, A);
    return A;
  }
  $('anAgain').addEventListener('click', function () { if (lastStart) lastStart(); });
  $('anDone').addEventListener('click', function () { toMenu(current ? 'career' : 'menu'); });

  Array.prototype.forEach.call(document.querySelectorAll('[data-go]'), function (b) {
    b.addEventListener('click', function () {
      const go = b.getAttribute('data-go');
      wake();
      if (go === 'match') startMatch();
      else { if (go === 'settings') buildSettings(); if (go === 'player') buildPlayer(); show(go); }
    });
  });
  pauseBtn.addEventListener('click', function () { setPaused(true); });
  $('resumeBtn').addEventListener('click', function () { setPaused(false); });
  $('restartBtn').addEventListener('click', function () { if (lastStart) lastStart(); });
  $('quitBtn').addEventListener('click', function () { toMenu('menu'); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) setPaused(true); });
  // Inside the phone app: the Android back button pauses a match, and leaves a menu screen for the main menu.
  if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App) {
    window.Capacitor.Plugins.App.addListener('backButton', function () {
      if (mode === 'play' && game.state !== 'over' && game.state !== 'ready') setPaused(!paused);
      else if (!$('s-menu').hidden) window.Capacitor.Plugins.App.minimizeApp();
      else toMenu('menu');
    });
  }

  // ---------------------------------------------------------------- layout
  function layout() {
    const w = Math.floor(Math.min(window.innerWidth, window.innerHeight * 0.62));
    frame.style.width = w + 'px';
    R.resize();
    if (Padel.View3D && Padel.View3D.resize) Padel.View3D.resize();
    const W = R.W, H = R.H, r = W * 0.088;
    ui.buttons = [
      { type: 'drive', key: 'J', x: W - r * 1.4, y: H - r * 1.7, r: r, down: false },
      { type: 'lob', key: 'K', x: W - r * 3.75, y: H - r * 1.7, r: r, down: false },
      { type: 'smash', key: 'L', x: W - r * 2.55, y: H - r * 3.85, r: r, down: false }
    ];
    ui.joyR = W * 0.12;
    ui.joyHome = { x: W * 0.22, y: H - W * 0.24 };
  }
  window.addEventListener('resize', layout);
  layout();

  // ---------------------------------------------------------------- sound: short synthesised blips, no audio files
  let ac = null;
  function blip(freq, dur, type, vol) {
    if (!ac) return;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    o.connect(g); g.connect(ac.destination);
    o.start(); o.stop(ac.currentTime + dur);
  }
  function wake() {
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ac = null; } }
    if (ac && ac.state === 'suspended') ac.resume();
  }
  function playEvents() {
    const on = mode === 'play' && store.settings.sound && !document.hidden;
    while (game.events.length) {
      const e = game.events.shift();
      if (!on) continue;
      if (e === 'hit') blip(520, 0.07, 'triangle', 0.25);
      else if (e === 'smash') blip(700, 0.1, 'square', 0.2);
      else if (e === 'bounce') blip(190, 0.06, 'sine', 0.3);
      else if (e === 'wall') blip(320, 0.05, 'triangle', 0.2);
      else if (e === 'won') { blip(660, 0.12, 'sine', 0.25); setTimeout(function () { blip(880, 0.18, 'sine', 0.25); }, 120); }
      else if (e === 'lost') blip(160, 0.3, 'sawtooth', 0.12);
    }
  }

  // ---------------------------------------------------------------- input
  // Returns true when the tap or key was used to move past a title or result screen.
  function advanceScreens() {
    if (coach) { if (coach.t > 0.5) endCoach(); return true; }
    if (mode !== 'play' || paused) return true;
    if (game.state === 'ready') {
      game.start();
      // A drill opens with a demonstration of the stroke it teaches.
      if (game.drill && store.settings.technique !== 'off') startCoach(DRILL_STROKE[game.drill.id]);
      return true;
    }
    if (game.state === 'over') {
      if (performance.now() - overAt > 900) {
        if (game.drill) {
          const prev = store.best[game.drill.id];
          if (prev == null || game.drillScore > prev) { store.best[game.drill.id] = game.drillScore; save(); }
          toMenu('drills');
        } else showAnalysis();
      }
      return true;
    }
    return false;
  }

  function pos(e) { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }

  cv.addEventListener('pointerdown', function (e) {
    e.preventDefault(); wake();
    if (coach) { coachDown(pos(e), e.pointerId); return; }
    if (advanceScreens()) return;
    const p = pos(e);
    for (let i = 0; i < ui.buttons.length; i++) {
      const b = ui.buttons[i];
      if (Math.hypot(p.x - b.x, p.y - b.y) <= b.r * 1.2) {
        input.shot = b.type; b.down = true;
        setTimeout(function () { b.down = false; }, 120);
        return;
      }
    }
    const j = ui.joy;
    if (!j.active) { j.active = true; j.id = e.pointerId; j.ox = p.x; j.oy = p.y; j.dx = 0; j.dy = 0; }
  });
  cv.addEventListener('pointermove', function (e) {
    if (coach && coach.trace) { traceMove(pos(e), e.pointerId); return; }
    const j = ui.joy;
    if (!j.active || e.pointerId !== j.id) return;
    const p = pos(e);
    let dx = (p.x - j.ox) / ui.joyR, dy = (p.y - j.oy) / ui.joyR;
    const m = Math.hypot(dx, dy);
    if (m > 1) { dx /= m; dy /= m; }
    j.dx = dx; j.dy = dy;
  });
  function release(e) {
    if (coach && coach.trace && e.pointerId === coach.trace.pid) traceEnd(false);
    const j = ui.joy;
    if (j.active && e.pointerId === j.id) { j.active = false; j.dx = 0; j.dy = 0; }
  }
  cv.addEventListener('pointerup', release);
  cv.addEventListener('pointercancel', release);
  cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  const SHOT_KEYS = { j: 'drive', z: 'drive', k: 'lob', x: 'lob', l: 'smash', c: 'smash' };
  window.addEventListener('keydown', function (e) {
    if (e.target && e.target.tagName === 'INPUT') return;
    const k = e.key.toLowerCase();
    if (e.repeat || (mode !== 'play' && !coach)) return;
    wake();
    if (k === 'escape' || k === 'p') { setPaused(!paused); return; }
    keys[k] = true;
    if (k === ' ' || k === 'enter') { if (!advanceScreens()) input.shot = 'drive'; e.preventDefault(); }
    else if (SHOT_KEYS[k]) { if (!advanceScreens()) input.shot = SHOT_KEYS[k]; }
    if (k.indexOf('arrow') === 0) e.preventDefault();
  });
  window.addEventListener('keyup', function (e) { keys[e.key.toLowerCase()] = false; });

  function readMove() {
    let mx = ui.joy.dx, my = -ui.joy.dy;
    if (keys.arrowleft || keys.a) mx -= 1;
    if (keys.arrowright || keys.d) mx += 1;
    if (keys.arrowup || keys.w) my += 1;
    if (keys.arrowdown || keys.s) my -= 1;
    input.mx = Math.max(-1, Math.min(1, mx)); input.my = Math.max(-1, Math.min(1, my));
    input.aim = input.mx;
  }

  // ---------------------------------------------------------------- character preview
  const pv = $('preview'), pctx = pv.getContext('2d');
  function drawPreview(now) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), w = pv.clientWidth, h = pv.clientHeight;
    if (pv.width !== Math.round(w * dpr)) { pv.width = Math.round(w * dpr); pv.height = Math.round(h * dpr); }
    pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    pctx.clearRect(0, 0, w, h);
    const t = now / 1000, s = h * 0.36, swingT = Math.floor(t / 2) * 2 + 1;
    Padel.drawFigure(pctx, w * 0.3, h * 0.92, s, store.look, { time: t, swingT: swingT, moving: 0, facing: -1, label: 'FRONT' });
    Padel.drawFigure(pctx, w * 0.7, h * 0.92, s, store.look, { time: t, swingT: swingT, moving: 0, facing: 1, label: 'BACK' });
  }

  // ---------------------------------------------------------------- loop
  let last = performance.now(), prevState = game.state;
  function frameTick(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    let adv = 0; // how much game time passes this frame, for the 3D animations
    if (mode === 'menu') {
      if (game.state === 'over') game.newMatch();
      if (!document.hidden) { game.update(dt, { mx: 0, my: 0, aim: 0, shot: null }); adv = dt; }
    } else if (coach && !paused) {
      coach.t += dt;
      // Once the demonstration has played, it is the player's turn to trace the swing.
      if (!coach.trace && coach.t >= COACH_SECONDS && store.settings.swing) coach.trace = ui.coachCard.trace = newTrace();
      const tr = coach.trace;
      if (tr) {
        if (tr.phase === 'result') tr.shown += dt;
        const path = R.tracePath;
        ui.coachCard.u = tr.phase === 'drawing' && path ? Padel.Technique.uAt(path, tr.idx)
          : tr.phase === 'result' && tr.done && tr.shown < 1.6 ? 0.9 : 0.38;
      } else {
        ui.coachCard.u = Math.min(1, coach.t / COACH_SECONDS);
        if (coach.t > COACH_SECONDS + 2.5 && mode !== 'trainer') endCoach();
      }
    } else if (!paused) {
      readMove();
      game.update(dt * speed, input);
      if (mode === 'play') { adv = dt * speed; checkCoach(); }
      if (game.state === 'over' && prevState !== 'over') overAt = now;
      pauseBtn.hidden = game.state === 'over' || game.state === 'ready';
    }
    prevState = game.state;
    playEvents();
    const V3 = Padel.View3D;
    ui.use3d = !!(store.settings.view3d && V3 && V3.ready);
    if (V3 && V3.ready) { V3.setVisible(ui.use3d); if (ui.use3d) V3.render(game, ui, adv); }
    R.draw(game, ui);
    if (!$('s-player').hidden) drawPreview(now);
    requestAnimationFrame(frameTick);
  }
  requestAnimationFrame(frameTick);
  show('menu');

  window.__padel = { get game() { return game; }, input: input, ui: ui, store: store, renderer: R,
    startMatch: startMatch, startDrill: startDrill, startCareer: startCareer, showAnalysis: showAnalysis, startCoach: startCoach, get coach() { return coach; }, get mode() { return mode; }, toMenu: toMenu, setPaused: setPaused };
})();
