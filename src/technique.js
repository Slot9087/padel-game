// Technique coaching: a side-on figure that demonstrates each stroke in three steps
// (prepare, contact, finish) with one coaching cue per step.
// Angles are in degrees: 0 points forward (towards the net), 90 up, -90 down, 180 back.
(function (root) {
  'use strict';
  const RAD = Math.PI / 180;
  const BASE = { hx: 0, hy: 0.9, lean: 8, ua: -70, fa: 20, ra: 80, oa: -75, of: -20, ff: 0.22, bf: -0.22 };
  function pose(o) { return Object.assign({}, BASE, o); }

  // Each stroke: four poses (ready, prepare, contact, finish), three cues, and how the ball arrives and leaves.
  const STROKES = {
    drive: { name: 'Drive', cues: ['Turn side-on and take the racket back early, below the ball.', 'Meet the ball in front of your body at waist height.', 'Push through towards your target and finish over the shoulder.'],
      poses: [pose({}), pose({ hy: 0.84, lean: 4, ua: -120, fa: 190, ra: 170, oa: -10, of: 5, ff: 0.3, bf: -0.26 }),
        pose({ hy: 0.85, lean: 12, ua: -60, fa: 335, ra: 375, ff: 0.34, bf: -0.26 }), pose({ hy: 0.9, lean: 16, ua: 10, fa: 460, ra: 510, ff: 0.34, bf: -0.2 })],
      from: [1.7, 0.45], out: [1, 0.12], pace: 1 },
    lob: { name: 'Lob', cues: ['Bend your knees and get the racket under the ball, face open.', 'Lift from low to high. Let your legs do the work.', 'Finish high above your head, then follow the lob to the net.'],
      poses: [pose({}), pose({ hy: 0.72, lean: 6, ua: -110, fa: 200, ra: 215, oa: -10, of: 5, ff: 0.32, bf: -0.28 }),
        pose({ hy: 0.8, lean: 6, ua: -50, fa: 350, ra: 400, ff: 0.32, bf: -0.28 }), pose({ hy: 0.96, lean: 2, ua: 70, fa: 440, ra: 450, ff: 0.3, bf: -0.22 })],
      from: [1.7, 0.4], out: [0.55, 1], pace: 0.7 },
    chiquita: { name: 'Chiquita', cues: ['Short backswing and soft hands. This is touch, not power.', 'Brush gently up the back of the ball so it dips at their feet.', 'Keep the finish short and move forward behind it.'],
      poses: [pose({}), pose({ hy: 0.82, lean: 8, ua: -95, fa: 230, ra: 215, oa: -30, of: 0, ff: 0.28 }),
        pose({ hy: 0.84, lean: 10, ua: -60, fa: 340, ra: 390, ff: 0.3 }), pose({ hx: 0.14, hy: 0.88, lean: 12, ua: -30, fa: 380, ra: 420, ff: 0.42, bf: -0.1 })],
      from: [1.6, 0.4], out: [1, 0.3], pace: 0.45 },
    volley: { name: 'Volley', cues: ['Racket up in front of you. No backswing.', 'Step in and punch through the ball with a firm wrist, well in front.', 'Short finish. Racket straight back up, ready for the next one.'],
      poses: [pose({}), pose({ hy: 0.86, lean: 8, ua: -50, fa: 60, ra: 85, oa: -40, of: 30 }),
        pose({ hx: 0.15, hy: 0.84, lean: 14, ua: -25, fa: 25, ra: 75, oa: -50, of: 10, ff: 0.5, bf: -0.2 }), pose({ hx: 0.2, hy: 0.86, lean: 12, ua: -15, fa: 10, ra: 62, ff: 0.5, bf: -0.1 })],
      from: [1.9, 0.12], out: [1, -0.04], pace: 0.9 },
    bandeja: { name: 'Bandeja', cues: ['Turn side-on, racket up behind your head, free hand pointing at the ball.', 'Contact at head height, slightly in front. Cut down and across the ball.', 'Finish low across your body and step straight back to the net.'],
      poses: [pose({}), pose({ hy: 0.88, lean: -5, ua: 150, fa: 80, ra: 130, oa: 60, of: 70, ff: 0.26, bf: -0.26 }),
        pose({ hy: 0.9, lean: 4, ua: 50, fa: 55, ra: 60, oa: -10, of: -30, ff: 0.28, bf: -0.26 }), pose({ hx: 0.1, hy: 0.88, lean: 14, ua: -30, fa: -50, ra: -70, oa: -60, of: -40, ff: 0.36, bf: -0.16 })],
      from: [1.1, 1.5], out: [1, -0.14], pace: 0.7 },
    vibora: { name: 'Vibora', cues: ['Elbow high, racket behind your shoulder, body coiled side-on.', 'Hit out to the side at shoulder height and whip across the ball for side spin.', 'Wrap the racket round to the opposite hip. Aim for their side glass.'],
      poses: [pose({}), pose({ hy: 0.88, lean: -6, ua: 165, fa: 110, ra: 160, oa: 50, of: 60, ff: 0.26, bf: -0.28 }),
        pose({ hy: 0.88, lean: 6, ua: 30, fa: 25, ra: 35, oa: -20, of: -30, ff: 0.3, bf: -0.26 }), pose({ hx: 0.08, hy: 0.86, lean: 16, ua: -45, fa: -110, ra: -150, oa: -60, of: -40, ff: 0.36, bf: -0.18 })],
      from: [1.2, 1.3], out: [1, -0.2], pace: 0.95 },
    smash: { name: 'Smash', cues: ['Get under the ball: racket dropped behind your back, weight on the back foot.', 'Reach up and hit at full stretch, slightly in front of your head.', 'Snap the wrist down and finish across your body.'],
      poses: [pose({}), pose({ hy: 0.84, lean: -12, ua: 140, fa: 100, ra: 250, oa: 80, of: 85, ff: 0.24, bf: -0.3 }),
        pose({ hy: 0.99, lean: 4, ua: 85, fa: 87, ra: 88, oa: -20, of: -40, ff: 0.24, bf: -0.26 }), pose({ hx: 0.1, hy: 0.86, lean: 22, ua: -35, fa: -60, ra: -85, oa: -70, of: -50, ff: 0.38, bf: -0.14 })],
      from: [0.9, 1.7], out: [0.8, -0.75], pace: 1.2 }
  };

  function ease(t) { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }
  function mix(a, b, t) { const o = {}; for (const k in a) o[k] = a[k] + (b[k] - a[k]) * t; return o; }
  // The timeline: ready to prepare, hold, swing to contact, hold on contact, follow through, hold.
  function poseAt(s, u) {
    const p = s.poses;
    if (u < 0.25) return mix(p[0], p[1], ease(u / 0.25));
    if (u < 0.38) return p[1];
    if (u < 0.5) return mix(p[1], p[2], ease((u - 0.38) / 0.12));
    if (u < 0.68) return p[2];
    if (u < 0.82) return mix(p[2], p[3], ease((u - 0.68) / 0.14));
    return p[3];
  }
  function stepAt(u) { return u < 0.38 ? 0 : u < 0.68 ? 1 : 2; }

  function ik(a, b, l1, l2) {
    let dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy);
    d = Math.min(d, l1 + l2 - 0.001); dx /= Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; dy /= Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const a1 = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a1 * a1));
    const k1 = [a[0] + dx * a1 - dy * h, a[1] + dy * a1 + dx * h], k2 = [a[0] + dx * a1 + dy * h, a[1] + dy * a1 - dx * h];
    return k1[0] > k2[0] ? k1 : k2; // knees bend forwards
  }
  function joints(p) {
    const L = p.lean * RAD, hip = [p.hx, p.hy];
    const sh = [hip[0] + 0.55 * Math.sin(L), hip[1] + 0.55 * Math.cos(L)];
    const head = [sh[0] + 0.21 * Math.sin(L), sh[1] + 0.21 * Math.cos(L)];
    const el = [sh[0] + 0.3 * Math.cos(p.ua * RAD), sh[1] + 0.3 * Math.sin(p.ua * RAD)];
    const hand = [el[0] + 0.28 * Math.cos(p.fa * RAD), el[1] + 0.28 * Math.sin(p.fa * RAD)];
    const rdir = [Math.cos(p.ra * RAD), Math.sin(p.ra * RAD)];
    const oel = [sh[0] + 0.3 * Math.cos(p.oa * RAD), sh[1] + 0.3 * Math.sin(p.oa * RAD)];
    const ohand = [oel[0] + 0.26 * Math.cos(p.of * RAD), oel[1] + 0.26 * Math.sin(p.of * RAD)];
    const ff = [p.ff, 0.04], bf = [p.bf, 0.04];
    return { hip: hip, sh: sh, head: head, el: el, hand: hand, rdir: rdir, oel: oel, ohand: ohand, ff: ff, bf: bf,
      fk: ik(hip, ff, 0.46, 0.46), bk: ik(hip, bf, 0.46, 0.46),
      rmid: [hand[0] + rdir[0] * 0.36, hand[1] + rdir[1] * 0.36] };
  }

  // Draw the demonstration inside the box (x, y, w, h). u runs from 0 to 1 over the whole movement.
  function draw(ctx, x, y, w, h, id, u, lk) {
    const s = STROKES[id]; if (!s) return;
    const S = h / 3.0, ox = x + w * 0.36, oy = y + h * 0.93;
    const P = function (pt) { return [ox + pt[0] * S, oy - pt[1] * S]; };
    const j = joints(poseAt(s, u)), cj = joints(s.poses[2]);
    function limb(a, b, col, lw) { const A = P(a), B = P(b); ctx.strokeStyle = col; ctx.lineWidth = lw * S; ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke(); }
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x + w * 0.06, oy); ctx.lineTo(x + w * 0.94, oy); ctx.stroke();
    // the path the racket takes from preparation to contact, as a guide
    ctx.strokeStyle = 'rgba(232,255,60,0.35)'; ctx.lineWidth = 2; ctx.setLineDash([4, 5]);
    ctx.beginPath();
    for (let i = 0; i <= 14; i++) { const q = P(joints(poseAt(s, 0.38 + 0.44 * i / 14)).rmid); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }
    ctx.stroke(); ctx.setLineDash([]);
    // figure, far side first
    limb(j.hip, j.bk, lk.skin, 0.12); limb(j.bk, j.bf, lk.skin, 0.11);
    limb(j.sh, j.oel, lk.skin, 0.09); limb(j.oel, j.ohand, lk.skin, 0.085);
    limb(j.hip, j.sh, lk.shirt, 0.3);
    limb(j.hip, [j.hip[0], j.hip[1] - 0.02], lk.bottomsCol, 0.3);
    limb(j.hip, j.fk, lk.skin, 0.12); limb(j.fk, j.ff, lk.skin, 0.11);
    limb(j.ff, [j.ff[0] + 0.12, j.ff[1]], lk.shoes, 0.09); limb(j.bf, [j.bf[0] + 0.12, j.bf[1]], lk.shoes, 0.09);
    const hd = P(j.head);
    ctx.fillStyle = lk.skin; ctx.beginPath(); ctx.arc(hd[0], hd[1], 0.14 * S, 0, 7); ctx.fill();
    if (lk.hairStyle !== 'bald') { ctx.fillStyle = lk.hair; ctx.beginPath(); ctx.arc(hd[0] - 0.02 * S, hd[1] - 0.02 * S, 0.145 * S, Math.PI * 0.75, Math.PI * 1.9); ctx.fill(); }
    limb(j.sh, j.el, lk.skin, 0.1); limb(j.el, j.hand, lk.skin, 0.09);
    const hp = P(j.hand), rm = P(j.rmid);
    ctx.strokeStyle = '#dfe6e9'; ctx.lineWidth = 0.05 * S; ctx.beginPath(); ctx.moveTo(hp[0], hp[1]); ctx.lineTo(rm[0], rm[1]); ctx.stroke();
    ctx.save(); ctx.translate(rm[0], rm[1]); ctx.rotate(-Math.atan2(j.rdir[1], j.rdir[0]));
    ctx.fillStyle = lk.racket; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1.5, 0.03 * S);
    ctx.beginPath(); ctx.ellipse(0, 0, 0.17 * S, 0.06 * S, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.restore();
    // ball: arrives, is met at the contact point, leaves along the shot
    const C = cj.rmid;
    let b;
    if (u < 0.5) { const t = Math.max(0, (u - 0.18) / 0.32); b = [C[0] + s.from[0] * (1 - t), C[1] + s.from[1] * (1 - t)]; }
    else if (u < 0.68) b = C;
    else { const t = (u - 0.68) * 7 * s.pace; b = [C[0] + s.out[0] * t, C[1] + s.out[1] * t - (id === 'lob' ? 0 : 0.6 * t * t * 0.3)]; }
    const bp = P(b);
    if (bp[0] < x + w - 6 && bp[1] > y + 4) {
      ctx.fillStyle = '#e8ff3c'; ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(bp[0], bp[1], Math.max(4, 0.07 * S), 0, 7); ctx.fill(); ctx.stroke();
    }
    if (u >= 0.5 && u < 0.68) {
      const cp = P(C);
      ctx.strokeStyle = '#e8ff3c'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(cp[0], cp[1], 0.22 * S + 3 * Math.sin(u * 60), 0, 7); ctx.stroke();
    }
    ctx.restore();
  }

  // The racket's path from preparation, through contact, to the finish, as screen points inside the same box draw() uses.
  function path(id, x, y, w, h) {
    const s = STROKES[id], S = h / 3.0, ox = x + w * 0.36, oy = y + h * 0.93, pts = [];
    const add = function (u) { const m = joints(poseAt(s, u)).rmid; pts.push([ox + m[0] * S, oy - m[1] * S]); };
    for (let i = 0; i <= 11; i++) add(0.38 + 0.12 * i / 11);
    const contact = pts.length - 1;
    for (let i = 1; i <= 13; i++) add(0.68 + 0.14 * i / 13);
    let len = 0;
    for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    return { pts: pts, contact: contact, len: len };
  }
  // Where the demonstration figure should be when the finger has reached point idx of the path.
  function uAt(p, idx) { return idx <= p.contact ? 0.38 + 0.12 * idx / p.contact : 0.68 + 0.14 * (idx - p.contact) / (p.pts.length - 1 - p.contact); }

  root.Padel.Technique = { STROKES: STROKES, draw: draw, stepAt: stepAt, path: path, uAt: uAt };
})(window);
