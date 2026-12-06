// Post-match analysis: turns the shots and points recorded during a match into
// four headline scores, a shot placement map and a short list of things to work on.
(function (root) {
  'use strict';
  function pct(a, b) { return b ? Math.round(100 * a / b) : null; }
  function count(a, f) { let n = 0; for (let i = 0; i < a.length; i++) if (f(a[i])) n++; return n; }

  function analyse(g) {
    const shots = g.track.shots, pts = g.track.points;
    const n = shots.length;
    const inShots = shots.filter(function (s) { return s.result === 'in'; });
    const errs = shots.filter(function (s) { return s.result !== 'in'; });
    const deepable = inShots.filter(function (s) { return (s.type === 'drive' || s.type === 'lob' || s.type === 'bandeja') && s.land; });
    const okShot = function (s) {
      return s.type === s.rec || (s.rec === 'lob' && s.type === 'chiquita') || ((s.rec === 'bandeja' || s.rec === 'smash') && s.type === 'vibora');
    };
    const deep = count(deepable, function (s) { return s.land.y >= 16; });
    const recd = shots.filter(function (s) { return s.rec; });
    const right = count(recd, okShot);
    const netPts = pts.filter(function (p) { return p.f0 === 'net'; });
    const backPts = pts.filter(function (p) { return p.f0 !== 'net'; });
    const won = function (a) { return count(a, function (p) { return p.winner === 0; }); };
    const drvNet = shots.filter(function (s) { return s.type === 'drive' && s.oppNet === 2 && !s.atNet; });
    const drvNetLost = count(drvNet, function (s) { return pts[s.point] && pts[s.point].winner === 1; });
    const missedSmash = count(shots, function (s) { return s.rec === 'smash' && s.type !== 'smash' && s.type !== 'vibora'; });
    const reachErr = count(errs, function (s) { return s.stretch > 0.55; });
    const glassLost = count(pts, function (p) { return p.winner === 1 && p.reason === 'double' && p.yours && p.glass; });
    const placed = inShots.filter(function (s) { return s.land; });
    const left = count(placed, function (s) { return s.land.x < -1.67; });
    const rightSide = count(placed, function (s) { return s.land.x > 1.67; });
    const shortR = pts.filter(function (p) { return p.rally <= 4; }), longR = pts.filter(function (p) { return p.rally >= 7; });

    const A = {
      shots: n, errors: errs.length,
      drives: count(shots, function (s) { return s.type === 'drive'; }),
      lobs: count(shots, function (s) { return s.type === 'lob'; }),
      smashes: count(shots, function (s) { return s.type === 'smash'; }),
      bandejas: count(shots, function (s) { return s.type === 'bandeja'; }),
      viboras: count(shots, function (s) { return s.type === 'vibora'; }),
      chiquitas: count(shots, function (s) { return s.type === 'chiquita'; }),
      consistency: pct(inShots.length, n), depth: pct(deep, deepable.length), selection: pct(right, recd.length),
      netShare: pct(netPts.length, pts.length), netWin: pct(won(netPts), netPts.length), backWin: pct(won(backPts), backPts.length),
      shortWin: pct(won(shortR), shortR.length), longWin: pct(won(longR), longR.length),
      placement: { left: left, middle: placed.length - left - rightSide, right: rightSide },
      map: shots.map(function (s) {
        const p = s.land || s.end || { x: 0, y: 10 };
        return { x: p.x, y: p.y, type: s.type, result: s.result, volleyed: s.volleyed };
      }),
      work: [], strengths: []
    };

    const w = [];
    if (drvNet.length >= 3) w.push({ w: 3 + drvNet.length, drill: 'lob',
      text: 'You drove from the back at two net players ' + drvNet.length + ' times and lost ' + drvNetLost + ' of those points. When both opponents are at the net, lob.' });
    if (errs.length >= 3 && reachErr / errs.length >= 0.5) w.push({ w: 4 + reachErr, drill: 'deep',
      text: reachErr + ' of your ' + errs.length + ' errors came when you were stretching for the ball. Get your feet there first, then swing.' });
    else if (n >= 8 && A.consistency < 75) w.push({ w: 3.2, drill: 'deep',
      text: (100 - A.consistency) + '% of your shots missed. Take some pace off: a ball in play makes them beat you.' });
    if (deepable.length >= 6 && A.depth < 50) w.push({ w: 3.5, drill: 'deep',
      text: 'Only ' + A.depth + '% of your drives, lobs and bandejas landed in the last four metres. Balls hit off balance land short: set your feet first.' });
    if (pts.length >= 8 && A.netShare < 35) w.push({ w: 3, drill: 'lob',
      text: 'Your pair held the net for only ' + A.netShare + '% of points. Lob, then follow it in together.' });
    if (glassLost >= 2) w.push({ w: 3 + glassLost, drill: 'glass',
      text: glassLost + ' balls died after coming off your back glass. Wait for the rebound and play it as it comes away from the wall.' });
    if (missedSmash >= 2) w.push({ w: 3, drill: 'smash',
      text: missedSmash + ' high balls near the net were not smashed. Those are your chances to finish the point.' });
    if (placed.length >= 8) {
      const big = Math.max(left, rightSide);
      if (big / placed.length > 0.6) w.push({ w: 2.5, drill: 'aim',
        text: pct(big, placed.length) + '% of your shots went to the ' + (left > rightSide ? 'left' : 'right') + ' side. They will sit on it: use the middle and the other corner.' });
    }
    if (recd.length >= 8 && A.selection < 60) w.push({ w: 2.8, drill: null,
      text: 'You chose the recommended shot ' + A.selection + '% of the time. Before you swing, look at where they are standing.' });
    w.sort(function (a, b) { return b.w - a.w; });
    A.work = w.slice(0, 3);

    const s = A.strengths;
    if (netPts.length >= 4 && backPts.length >= 2 && A.netWin >= A.backWin + 10)
      s.push('You won ' + A.netWin + '% of points when your pair held the net, against ' + A.backWin + '% from the back.');
    if (recd.length >= 8 && A.selection >= 75) s.push('Shot selection: you picked the recommended shot ' + A.selection + '% of the time.');
    if (deepable.length >= 6 && A.depth >= 65) s.push('Depth: ' + A.depth + '% of your drives and lobs landed in the last four metres.');
    if (n >= 10 && A.consistency >= 88) s.push('Consistency: ' + A.consistency + '% of your shots went in.');
    if (longR.length >= 3 && A.longWin >= 60) s.push('You won ' + A.longWin + '% of the long rallies (7 shots or more).');
    A.strengths = s.slice(0, 2);
    return A;
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = analyse;
  else root.Padel.analyse = analyse;
})(typeof window !== 'undefined' ? window : this);
