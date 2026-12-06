// Career ladder: five tiers of three opponent pairs. Beat a pair to unlock the next.
// Each pair has a level (1 to 10), a playing style, a scouting note and a bonus goal.
(function (root) {
  'use strict';
  const SHORT = { gamesPerSet: 4, bestOf: 1, golden: true, tiebreak: true };
  const FULL_GOLD = { gamesPerSet: 6, bestOf: 1, golden: true, tiebreak: true };
  const FULL = { gamesPerSet: 6, bestOf: 1, golden: false, tiebreak: true };
  const SCOUT = {
    balanced: 'A steady pair with no obvious weakness. Take the net when you can and keep your errors down.',
    wall: 'They get everything back but stay deep and rarely attack. Take the net and angle your volleys into the corners.',
    lobber: 'They lob at every chance. Do not camp on the net: drop back, let the ball come off the glass, and smash the short ones.',
    attacker: 'They charge the net and hit hard, which means errors. Lob over them and keep the ball in play.'
  };
  const STYLE_NAME = { balanced: 'All-rounders', wall: 'The wall', lobber: 'Lobbers', attacker: 'Attackers' };
  function opp(id, names, level, style, goal) { return { id: id, names: names, level: level, style: style, scout: SCOUT[style], goal: goal }; }
  const G = {
    errorsMax: function (n) { return { key: 'errorsMax', n: n, text: 'Make ' + n + ' errors or fewer' }; },
    lobsMin: function (n) { return { key: 'lobsMin', n: n, text: 'Play at least ' + n + ' lobs' }; },
    smashesMin: function (n) { return { key: 'smashesMin', n: n, text: 'Hit at least ' + n + ' smashes' }; },
    netMin: function (n) { return { key: 'netMin', n: n, text: 'Win at least ' + n + ' points from the net' }; },
    selectionMin: function (n) { return { key: 'selectionMin', n: n, text: 'Choose the right shot at least ' + n + '% of the time' }; },
    depthMin: function (n) { return { key: 'depthMin', n: n, text: 'Land at least ' + n + '% of drives and lobs deep' }; }
  };
  const TIERS = [
    { name: 'Club social', rules: SHORT, opponents: [
      opp('t1a', 'Dave & Brian', 1, 'balanced', G.errorsMax(6)),
      opp('t1b', 'Maria & Jo', 2, 'lobber', G.smashesMin(2)),
      opp('t1c', 'Tom & Ravi', 2, 'attacker', G.lobsMin(6)) ] },
    { name: 'Club league', rules: SHORT, opponents: [
      opp('t2a', 'Pete & Colin', 3, 'wall', G.netMin(6)),
      opp('t2b', 'Lena & Sofia', 3, 'lobber', G.errorsMax(5)),
      opp('t2c', 'Marco & Luis', 4, 'balanced', G.selectionMin(70)) ] },
    { name: 'County open', rules: FULL_GOLD, opponents: [
      opp('t3a', 'Jake & Olly', 5, 'attacker', G.lobsMin(10)),
      opp('t3b', 'Ines & Carla', 5, 'wall', G.netMin(10)),
      opp('t3c', 'Hugo & Nils', 6, 'balanced', G.depthMin(60)) ] },
    { name: 'National series', rules: FULL_GOLD, opponents: [
      opp('t4a', 'Aya & Mei', 7, 'lobber', G.smashesMin(4)),
      opp('t4b', 'Rafa & Diego', 7, 'attacker', G.errorsMax(6)),
      opp('t4c', 'Elsa & Freja', 8, 'wall', G.selectionMin(75)) ] },
    { name: 'Pro tour', rules: FULL, opponents: [
      opp('t5a', 'Bruno & Matteo', 9, 'balanced', G.depthMin(65)),
      opp('t5b', 'Santi & Pablo', 9, 'attacker', G.errorsMax(6)),
      opp('t5c', 'The world number ones', 10, 'balanced', G.netMin(14)) ] }
  ];
  function goalMet(goal, A, g) {
    switch (goal.key) {
      case 'errorsMax': return A.errors <= goal.n;
      case 'lobsMin': return A.lobs >= goal.n;
      case 'smashesMin': return A.smashes >= goal.n;
      case 'netMin': return g.stats.netWon >= goal.n;
      case 'selectionMin': return A.selection != null && A.selection >= goal.n;
      case 'depthMin': return A.depth != null && A.depth >= goal.n;
    }
    return false;
  }
  function all() { const a = []; TIERS.forEach(function (t) { t.opponents.forEach(function (o) { a.push({ tier: t, opp: o }); }); }); return a; }
  function rulesText(r) {
    return (r.bestOf > 1 ? 'Best of ' + r.bestOf + ' sets' : 'One set') + ' to ' + r.gamesPerSet + ' games, ' + (r.golden ? 'golden point' : 'advantage');
  }
  root.Padel.Career = { TIERS: TIERS, STYLE_NAME: STYLE_NAME, goalMet: goalMet, all: all, rulesText: rulesText, SKILL_MAX: 6 };
})(window);
