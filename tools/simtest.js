// Headless checks. Run: node tools/simtest.js [points] [seed]
// 1) All four players on autopilot for many points: prints how points ended.
// 2) Scoring rules: plays whole matches under each rule set and checks the results are legal.
// 3) Drills: a scripted player runs every drill, once playing it properly and once doing nothing.
const Padel = require('../src/sim.js');
const target = +process.argv[2] || 400, seed = +process.argv[3] || 12345;
let failed = 0;
function check(ok, msg) { if (!ok) { failed++; console.log('  FAIL: ' + msg); } }
const idle = function () { return { mx: 0, my: 0, aim: 0, shot: null }; };

// ---- 1. autopilot rallies
{
  const g = new Padel.Game({ auto: true, seed: seed });
  g.start();
  const input = idle();
  let frames = 0, matches = 0;
  while (g.log.length < target && frames < 5e6) {
    g.update(1 / 60, input); frames++;
    if (g.state === 'over') { matches++; g.newMatch(); }
    const b = g.ball;
    if (![b.x, b.y, b.z].every(Number.isFinite)) throw new Error('ball position not finite at frame ' + frames);
  }
  const reasons = {}, wins = [0, 0];
  let shots = 0, longest = 0;
  for (const p of g.log) { reasons[p.reason] = (reasons[p.reason] || 0) + 1; wins[p.winner]++; shots += p.rally; longest = Math.max(longest, p.rally); }
  console.log('RALLIES  points', g.log.length, 'matches', matches, '| wins near/far', wins.join('/'),
    '| average rally', (shots / g.log.length).toFixed(2), 'longest', longest);
  console.log('  how points ended', JSON.stringify(reasons));
  check(g.log.length >= target, 'did not reach the target number of points');
}

// ---- 2. scoring rules
function playMatch(rules, s) {
  const g = new Padel.Game({ auto: true, seed: s, rules: rules });
  g.start();
  const input = idle();
  const seen = { tiebreak: false, golden: false, ad: false };
  let frames = 0;
  while (g.state !== 'over' && frames < 4e6) {
    g.update(1 / 60, input); frames++;
    if (g.tiebreak) seen.tiebreak = true;
    if (g.statusText() === 'Golden point') seen.golden = true;
    if (g.pointText(0) === 'AD' || g.pointText(1) === 'AD') seen.ad = true;
  }
  return { g: g, seen: seen };
}
const ruleSets = [
  { name: '6 games, advantage, tie-break', rules: { gamesPerSet: 6, bestOf: 1, golden: false, tiebreak: true } },
  { name: '6 games, golden point', rules: { gamesPerSet: 6, bestOf: 1, golden: true, tiebreak: true } },
  { name: '6 games, no tie-break', rules: { gamesPerSet: 6, bestOf: 1, golden: false, tiebreak: false } },
  { name: '4 games, best of 3, golden point', rules: { gamesPerSet: 4, bestOf: 3, golden: true, tiebreak: true } }
];
for (const rs of ruleSets) {
  const seen = { tiebreak: 0, golden: 0, ad: 0 };
  const scores = [];
  for (let s = 1; s <= 12; s++) {
    const r = playMatch(rs.rules, s * 7), g = r.g, N = rs.rules.gamesPerSet;
    check(g.state === 'over', rs.name + ': match did not finish');
    check(g.sets[g.matchWinner] === Math.ceil(rs.rules.bestOf / 2 + 0.01) || g.sets[g.matchWinner] > rs.rules.bestOf / 2, rs.name + ': winner lacks sets');
    for (const sc of g.setScores) {
      const hi = Math.max(sc[0], sc[1]), lo = Math.min(sc[0], sc[1]);
      const legal = rs.rules.tiebreak ? ((hi === N && lo <= N - 2) || (hi === N + 1 && (lo === N - 1 || lo === N)))
        : (hi >= N && hi - lo >= 2 && (hi === N || hi - lo === 2));
      check(legal, rs.name + ': illegal set score ' + sc.join('-'));
    }
    if (rs.rules.golden) check(!r.seen.ad, rs.name + ': advantage shown under golden point');
    if (!rs.rules.tiebreak) check(!r.seen.tiebreak, rs.name + ': tie-break played when switched off');
    for (const k in seen) if (r.seen[k]) seen[k]++;
    scores.push(g.setScores.map(function (x) { return x.join('-'); }).join(' '));
  }
  console.log('RULES    ' + rs.name + ' | matches with tie-break ' + seen.tiebreak + ', golden point ' + seen.golden + ', advantage ' + seen.ad);
  console.log('  ' + scores.join(' | '));
}

// ---- 3. drills
function runDrill(id, play, s) {
  const g = new Padel.Game({ drill: id, seed: s });
  const H = g.players[0], input = idle();
  g.start();
  let frames = 0;
  const orig = g.step.bind(g);
  g.step = function (inp) {
    inp.mx = 0; inp.my = 0; inp.aim = 0;
    if (play && g.state === 'rally' && g.ball.lastTeam === 1) {
      // pick the moment to hit: for the glass drill wait for the rebound, for the smash take it high
      let tgt = null;
      const over = id === 'smash' || id === 'bandeja' || id === 'vibora', aimed = id === 'aim' || id === 'vibora';
      const want = over ? 2.2 : 1.0;
      for (const sm of g.path.samples) {
        if (sm.y > 9.4 || sm.y < 0.5) continue;
        if (id === 'glass' && sm.w === 0) continue;
        if (id !== 'glass' && !over && id !== 'aim' && sm.b === 0) continue;
        if (sm.z < 0.4 || sm.z > 2.5) continue;
        if (!tgt || Math.abs(sm.z - want) < Math.abs(tgt.z - want)) tgt = sm;
      }
      if (tgt) {
        const dx = tgt.x - H.x, dy = tgt.y - H.y, d = Math.hypot(dx, dy);
        if (d > 0.12) { inp.mx = dx / d; inp.my = dy / d; }
        const tHit = g.path.t0 + tgt.t;
        if (!H.swing && g.time >= tHit - 0.05 && g.time <= tHit + 0.1) {
          inp.shot = g.drill.shot;
          if (aimed) inp.aim = g.zone.x0 < 0 ? -1 : 1;
        }
        if (aimed && g.time >= tHit - 0.3) { inp.aim = g.zone.x0 < 0 ? -1 : 1; }
      }
    }
    orig(inp);
  };
  while (g.state !== 'over' && frames < 2e5) { g.update(1 / 60, input); frames++; }
  return g;
}
for (const d of Padel.DRILLS) {
  const good = runDrill(d.id, true, 3), none = runDrill(d.id, false, 3);
  console.log('DRILL    ' + d.name + ' | played properly ' + good.drillScore + '/10 (' + good.stars() + ' stars) | doing nothing ' + none.drillScore + '/10');
  check(good.state === 'over' && none.state === 'over', d.id + ': drill did not finish');
  check(good.drillScore >= 6, d.id + ': a competent player scores too low (' + good.drillScore + ')');
  check(none.drillScore === 0, d.id + ': scored without playing');
}

// ---- 4. opponent levels and styles, and the post-match analysis
const analyse = require('../src/analysis.js');
function winShare(opp, me, matches) {
  let w = 0, pts = [0, 0], last = null;
  for (let s = 1; s <= matches; s++) {
    const g = new Padel.Game({ auto: true, seed: s * 13, opp: opp, me: me, rules: { gamesPerSet: 4, golden: true } });
    g.start();
    const input = idle();
    let frames = 0;
    while (g.state !== 'over' && frames < 4e6) { g.update(1 / 60, input); frames++; }
    if (g.matchWinner === 0) w++;
    pts[0] += g.stats.pts[0]; pts[1] += g.stats.pts[1]; last = g;
  }
  return { wins: w, share: pts[0] / (pts[0] + pts[1]), last: last };
}
{
  const shares = [];
  for (const L of [1, 4, 7, 10]) shares.push(winShare({ level: L, style: 'balanced' }, null, 14).share);
  console.log('LEVELS   near pair share of points against level 1 / 4 / 7 / 10: ' + shares.map(function (x) { return Math.round(x * 100) + '%'; }).join(' / '));
  for (let i = 1; i < shares.length; i++) check(shares[i] < shares[i - 1], 'level ' + [1, 4, 7, 10][i] + ' is not harder than the level below');
  for (const st of ['wall', 'lobber', 'attacker']) {
    const r = winShare({ level: 5, style: st }, null, 8), g = r.last, A = analyse(g);
    const lobShare = g.track.points.length ? g.log.length : 0;
    console.log('STYLE    ' + st + ' at level 5: near pair share ' + Math.round(r.share * 100) + '% | sample analysis: consistency ' + A.consistency +
      '%, selection ' + A.selection + '%, depth ' + A.depth + '%, net time ' + A.netShare + '%, work-ons ' + A.work.length + ', strengths ' + A.strengths.length);
    check(A.shots === g.track.shots.length && A.map.length === A.shots, st + ': analysis shot count mismatch');
    check([A.consistency, A.selection, A.depth, A.netShare].every(function (v) { return v === null || (v >= 0 && v <= 100); }), st + ': analysis percentage out of range');
    check(A.map.every(function (m) { return Number.isFinite(m.x) && Number.isFinite(m.y); }), st + ': map point not finite');
    check(g.track.points.length === g.stats.pts[0] + g.stats.pts[1], st + ': tracked points do not match the score');
    check(lobShare > 0, st + ': no points logged');
  }
}

console.log(failed ? failed + ' CHECK(S) FAILED' : 'ALL CHECKS PASSED');
process.exit(failed ? 1 : 0);
