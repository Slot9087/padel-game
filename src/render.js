// Draws the court, players, ball, score and touch controls onto a canvas.
(function (root) {
  'use strict';
  const Padel = root.Padel, C = Padel.C;
  const CAM = { y: -7, z: 13 }, TGT = { y: 9.3, z: 0 };
  const V = 0.8; // screen pixels of height per metre, relative to the ground scale
  const BTN_COL = { drive: '#2e86de', lob: '#10ac84', smash: '#ee5253' };
  const LABELS = { low: { drive: 'DRIVE', lob: 'LOB', smash: 'CHIQUITA' }, high: { drive: 'BANDEJA', lob: 'VIBORA', smash: 'SMASH' } };
  const DEFAULT_LOOK = { name: 'You', skin: '#f1c9a5', hair: '#3b2a1a', hairStyle: 'short', headwear: 'none',
    shirt: '#ffd23f', pattern: 'plain', accent: '#ffffff', bottoms: 'shorts', bottomsCol: '#16202b', shoes: '#ffffff',
    racket: '#2d3436', racketShape: 'round', build: 'regular', hand: 'right' };
  function look(over) { return Object.assign({}, DEFAULT_LOOK, over); }
  const LOOKS = [
    null,
    look({ shirt: '#ff9f43', hair: '#1e1e1e', hairStyle: 'long', racket: '#0984e3', racketShape: 'tear' }),
    look({ shirt: '#ef5777', hair: '#6b4423', headwear: 'band', accent: '#ffffff', racket: '#2d3436', racketShape: 'diamond', skin: '#c68642' }),
    look({ shirt: '#ef5777', hair: '#d6a45c', hairStyle: 'bun', bottoms: 'skirt', racket: '#6c5ce7', build: 'slim' })
  ];

  // Draw one player figure with its feet at (x, y). s is pixels per metre.
  function drawFigure(ctx, x, y, s, lk, st) {
    const hipY = y - 0.85 * s * V, shY = y - 1.45 * s * V, hdY = y - 1.68 * s * V;
    const bw = (lk.build === 'slim' ? 0.4 : lk.build === 'broad' ? 0.58 : 0.48) * s;
    const facing = st.facing || 1;
    const dir = facing * (lk.hand === 'left' ? -1 : 1);
    ctx.lineCap = 'round';
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.ellipse(x, y, 0.4 * s, 0.17 * s, 0, 0, 7); ctx.fill();
    if (st.ring) {
      ctx.strokeStyle = lk.shirt; ctx.lineWidth = Math.max(2, 0.06 * s);
      ctx.beginPath(); ctx.ellipse(x, y, 0.6 * s, 0.26 * s, 0, 0, 7); ctx.stroke();
    }
    // legs and shoes
    const bob = st.moving ? Math.sin(st.time * 16 + (st.id || 0)) * 0.06 * s : 0;
    ctx.strokeStyle = lk.skin; ctx.lineWidth = Math.max(2, 0.12 * s);
    ctx.beginPath();
    ctx.moveTo(x - 0.13 * s - bob, y - 0.04 * s); ctx.lineTo(x - 0.09 * s, hipY);
    ctx.moveTo(x + 0.13 * s + bob, y - 0.04 * s); ctx.lineTo(x + 0.09 * s, hipY);
    ctx.stroke();
    ctx.fillStyle = lk.shoes;
    ctx.beginPath(); ctx.ellipse(x - 0.13 * s - bob, y, 0.1 * s, 0.06 * s, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 0.13 * s + bob, y, 0.1 * s, 0.06 * s, 0, 0, 7); ctx.fill();
    // shorts or skirt
    ctx.fillStyle = lk.bottomsCol;
    ctx.beginPath();
    if (lk.bottoms === 'skirt') {
      ctx.moveTo(x - bw * 0.42, hipY - 0.08 * s); ctx.lineTo(x + bw * 0.42, hipY - 0.08 * s);
      ctx.lineTo(x + bw * 0.62, hipY + 0.22 * s); ctx.lineTo(x - bw * 0.62, hipY + 0.22 * s);
    } else ctx.rect(x - bw * 0.46, hipY - 0.08 * s, bw * 0.92, 0.26 * s);
    ctx.fill();
    // racket arm
    const t = (st.time - st.swingT) / 0.28;
    const ang = t >= 0 && t < 1 ? -0.9 + 2.6 * Math.sin(t * Math.PI / 2) : 0.25;
    const sx = x + dir * bw * 0.46, sy = shY + 0.06 * s;
    const hx = sx + dir * Math.cos(ang) * 0.4 * s, hy = sy - Math.sin(ang) * 0.4 * s;
    ctx.strokeStyle = lk.skin; ctx.lineWidth = Math.max(2, 0.1 * s);
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(hx, hy);
    ctx.moveTo(x - dir * bw * 0.46, sy); ctx.lineTo(x - dir * (bw * 0.46 + 0.12 * s), sy + 0.34 * s);
    ctx.stroke();
    const rx = hx + dir * Math.cos(ang) * 0.3 * s, ry = hy - Math.sin(ang) * 0.3 * s;
    ctx.save();
    ctx.translate(rx, ry); ctx.rotate(-dir * ang + (dir > 0 ? 0 : Math.PI));
    ctx.fillStyle = lk.racket; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1, 0.04 * s);
    ctx.beginPath();
    if (lk.racketShape === 'diamond') {
      ctx.moveTo(0, -0.26 * s); ctx.quadraticCurveTo(0.24 * s, -0.2 * s, 0.1 * s, 0.2 * s);
      ctx.lineTo(-0.1 * s, 0.2 * s); ctx.quadraticCurveTo(-0.24 * s, -0.2 * s, 0, -0.26 * s);
    } else if (lk.racketShape === 'tear') ctx.ellipse(0, -0.02 * s, 0.16 * s, 0.25 * s, 0, 0, 7);
    else ctx.ellipse(0, 0, 0.19 * s, 0.21 * s, 0, 0, 7);
    ctx.fill(); ctx.stroke();
    ctx.restore();
    // shirt
    const bh = hipY - shY;
    ctx.save();
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x - bw / 2, shY, bw, bh, 0.12 * s); else ctx.rect(x - bw / 2, shY, bw, bh);
    ctx.fillStyle = lk.shirt; ctx.fill();
    ctx.clip();
    ctx.fillStyle = lk.accent; ctx.strokeStyle = lk.accent;
    if (lk.pattern === 'stripe') ctx.fillRect(x - bw / 2, shY + bh * 0.36, bw, bh * 0.2);
    else if (lk.pattern === 'sash') {
      ctx.lineWidth = bh * 0.22;
      ctx.beginPath(); ctx.moveTo(x - bw / 2, shY); ctx.lineTo(x + bw / 2, hipY); ctx.stroke();
    } else if (lk.pattern === 'halves') ctx.fillRect(x, shY, bw / 2, bh);
    ctx.restore();
    // head, hair, headwear
    const r = 0.15 * s;
    ctx.fillStyle = lk.skin;
    ctx.beginPath(); ctx.arc(x, hdY, r, 0, 7); ctx.fill();
    if (lk.hairStyle !== 'bald') {
      ctx.fillStyle = lk.hair;
      ctx.beginPath(); ctx.arc(x, hdY, r * 1.06, Math.PI * (facing > 0 ? 0.85 : 1), Math.PI * (facing > 0 ? 2.15 : 2)); ctx.fill();
      if (lk.hairStyle === 'long') {
        ctx.beginPath(); ctx.ellipse(x, hdY + r * 0.9, r * (facing > 0 ? 0.75 : 1.15), r * 0.9, 0, facing > 0 ? 0 : Math.PI, facing > 0 ? 7 : Math.PI * 2); ctx.fill();
        if (facing < 0) { ctx.fillStyle = lk.skin; ctx.beginPath(); ctx.arc(x, hdY + r * 0.1, r * 0.82, 0, Math.PI); ctx.fill(); }
      } else if (lk.hairStyle === 'bun') { ctx.beginPath(); ctx.arc(x, hdY - r * 1.15, r * 0.5, 0, 7); ctx.fill(); }
    }
    if (lk.headwear === 'cap') {
      ctx.fillStyle = lk.accent;
      ctx.beginPath(); ctx.arc(x, hdY - r * 0.1, r * 1.1, Math.PI, Math.PI * 2); ctx.fill();
      if (facing < 0) ctx.fillRect(x - r * 1.3, hdY - r * 0.2, r * 2.6, r * 0.28);
    } else if (lk.headwear === 'band') {
      ctx.strokeStyle = lk.accent; ctx.lineWidth = Math.max(1.5, r * 0.3);
      ctx.beginPath(); ctx.moveTo(x - r * 0.98, hdY - r * 0.3); ctx.lineTo(x + r * 0.98, hdY - r * 0.3); ctx.stroke();
    }
    if (st.label) {
      ctx.fillStyle = '#fff'; ctx.font = '700 ' + Math.max(10, 0.3 * s) + 'px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(st.label, x, hdY - 0.36 * s);
    }
  }

  function Renderer(canvas) {
    this.cv = canvas; this.ctx = canvas.getContext('2d');
    this.trail = [];
    this.resize();
  }

  Renderer.prototype.raw = function (x, y, z) {
    const dy = y - CAM.y, dz = z - CAM.z;
    const cz = dy * this.fy + dz * this.fz, cy = dy * -this.fz + dz * this.fy;
    return [x / cz, cy / cz, 1 / cz];
  };

  Renderer.prototype.resize = function () {
    const dpr = Math.min(root.devicePixelRatio || 1, 2);
    const W = this.cv.clientWidth, H = this.cv.clientHeight;
    this.cv.width = Math.round(W * dpr); this.cv.height = Math.round(H * dpr);
    this.W = W; this.H = H; this.dpr = dpr;
    const n = Math.hypot(TGT.y - CAM.y, TGT.z - CAM.z);
    this.fy = (TGT.y - CAM.y) / n; this.fz = (TGT.z - CAM.z) / n;
    const nearX = this.raw(C.HALF_W, 0, 0)[0];
    const lo = this.raw(0, 0, 0)[1], hi = this.raw(0, C.LEN, C.BACK_H)[1];
    const availH = H * 0.66;
    this.k = Math.min(W * 0.47 / nearX, availH / (hi - lo));
    this.ox = W / 2;
    this.oy = H * 0.12 + (availH - this.k * (hi - lo)) / 2 + this.k * hi;
  };

  Renderer.prototype.project = function (x, y, z) {
    const r = this.raw(x, y, z);
    return { x: this.ox + this.k * r[0], y: this.oy - this.k * r[1], s: this.k * r[2] };
  };

  Renderer.prototype.poly = function (pts, fill, stroke, lw) {
    const ctx = this.ctx;
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const p = this.project(pts[i][0], pts[i][1], pts[i][2]);
      if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y);
    }
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke(); }
  };

  Renderer.prototype.line = function (a, b, stroke, lw) {
    const ctx = this.ctx, p = this.project(a[0], a[1], a[2]), q = this.project(b[0], b[1], b[2]);
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y);
    ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke();
  };

  Renderer.prototype.drawCourt = function () {
    const ctx = this.ctx, W = this.W, H = this.H, hw = C.HALF_W, L = C.LEN;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0b1d2c'); g.addColorStop(1, '#123247');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    this.poly([[-hw, 0, 0], [hw, 0, 0], [hw, L, 0], [-hw, L, 0]], '#1c6dd0');
    this.poly([[-hw, 0, 0], [hw, 0, 0], [hw, C.NET_Y, 0], [-hw, C.NET_Y, 0]], 'rgba(255,255,255,0.05)');
    const lw = Math.max(1.5, W * 0.005), wh = 'rgba(255,255,255,0.9)';
    const s1 = C.NET_Y - C.SERVICE, s2 = C.NET_Y + C.SERVICE;
    this.line([-hw, s1, 0], [hw, s1, 0], wh, lw);
    this.line([-hw, s2, 0], [hw, s2, 0], wh, lw);
    this.line([0, s1, 0], [0, s2, 0], wh, lw);
    const glass = 'rgba(190,225,255,0.10)', frame = 'rgba(255,255,255,0.45)';
    this.poly([[-hw, L, 0], [hw, L, 0], [hw, L, 4], [-hw, L, 4]], glass, frame, 1.5);
    for (let sx = -1; sx <= 1; sx += 2) {
      const x = sx * hw;
      this.poly([[x, 0, 0], [x, L, 0], [x, L, 4], [x, 16, 4], [x, 16, 3], [x, 4, 3], [x, 4, 4], [x, 0, 4]], glass, frame, 1.5);
    }
    this.line([-hw, 0, 0], [hw, 0, 0], frame, 2);
  };

  Renderer.prototype.drawNet = function () {
    const hw = C.HALF_W, y = C.NET_Y;
    this.poly([[-hw, y, 0], [hw, y, 0], [hw, y, C.NET_H], [-hw, y, C.NET_H]], 'rgba(10,20,30,0.45)');
    this.line([-hw, y, C.NET_H], [hw, y, C.NET_H], '#ffffff', Math.max(2, this.W * 0.007));
    this.line([-hw, y, 0], [-hw, y, C.NET_H + 0.1], '#dfe6e9', 3);
    this.line([hw, y, 0], [hw, y, C.NET_H + 0.1], '#dfe6e9', 3);
  };

  Renderer.prototype.drawPlayer = function (p, g, ui) {
    const a = this.project(p.x, p.y, 0);
    const lk = p.id === 0 ? ui.look : LOOKS[p.id];
    drawFigure(this.ctx, a.x, a.y, a.s, lk, { time: g.time, swingT: p.swingT, moving: p.moving, id: p.id,
      facing: p.team === 0 ? 1 : -1, ring: p.id === 0 && !ui.backdrop,
      label: p.id === 0 && !ui.backdrop ? (lk.name || 'You').toUpperCase().slice(0, 12) : '' });
  };

  Renderer.prototype.drawBall = function (b) {
    const ctx = this.ctx;
    const sp = this.project(b.x, b.y, 0), p = this.project(b.x, b.y, Math.max(b.z, 0.04));
    const r = Math.max(3, 0.15 * p.s);
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath(); ctx.ellipse(sp.x, sp.y, r * 1.1, r * 0.5, 0, 0, 7); ctx.fill();
    for (let i = 0; i < this.trail.length; i++) {
      const t = this.trail[i];
      ctx.fillStyle = 'rgba(230,255,80,' + (0.05 + 0.25 * i / this.trail.length) + ')';
      ctx.beginPath(); ctx.arc(t.x, t.y, r * (0.4 + 0.5 * i / this.trail.length), 0, 7); ctx.fill();
    }
    ctx.fillStyle = '#e8ff3c'; ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill(); ctx.stroke();
    return p;
  };

  Renderer.prototype.wrap = function (text, x, y, maxW, lh) {
    const ctx = this.ctx, words = text.split(' ');
    let line = '';
    for (let i = 0; i < words.length; i++) {
      const test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, y); line = words[i]; y += lh; }
      else line = test;
    }
    if (line) { ctx.fillText(line, x, y); y += lh; }
    return y;
  };

  Renderer.prototype.panel = function (x, y, w, h, fill) {
    const ctx = this.ctx;
    ctx.fillStyle = fill;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, Math.min(16, h / 4)); else ctx.rect(x, y, w, h);
    ctx.fill();
  };

  Renderer.prototype.pill = function (text, y, fill, fs) {
    const ctx = this.ctx, W = this.W;
    ctx.font = '700 ' + fs * 0.9 + 'px system-ui, sans-serif';
    const w = Math.min(W * 0.96, ctx.measureText(text).width + fs * 1.6);
    this.panel((W - w) / 2, y, w, fs * 1.8, fill);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText(text, W / 2, y + fs * 1.22);
    return y + fs * 2.1;
  };

  Renderer.prototype.drawHud = function (g, ui) {
    const ctx = this.ctx, W = this.W, H = this.H;
    const fs = Math.max(12, W * 0.04);
    const pw = W * 0.72, px = W * 0.16, py = H * 0.018, rowH = fs * 1.55;
    let y;
    if (g.drill) {
      this.panel(px, py, pw, rowH * 2 + 8, 'rgba(8,16,24,0.82)');
      ctx.textAlign = 'left'; ctx.fillStyle = '#e8ff3c'; ctx.font = '700 ' + fs + 'px system-ui, sans-serif';
      ctx.fillText('Drill: ' + g.drill.name, px + fs * 0.8, py + 4 + rowH * 0.68);
      ctx.fillStyle = '#fff'; ctx.font = '600 ' + fs + 'px system-ui, sans-serif';
      ctx.fillText('Ball ' + Math.min(g.drillBall + 1, g.drillN) + ' of ' + g.drillN, px + fs * 0.8, py + 4 + rowH * 1.68);
      ctx.textAlign = 'right'; ctx.fillText('Score ' + g.drillScore, px + pw - fs * 0.8, py + 4 + rowH * 1.68);
      y = py + rowH * 2 + 16;
      if (g.state === 'feed' || g.state === 'rally') {
        const ts = fs * 0.8;
        this.panel(W * 0.04, y, W * 0.92, ts * 3.4, 'rgba(8,16,24,0.82)');
        ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = '600 ' + ts + 'px system-ui, sans-serif';
        this.wrap(g.drill.task, W / 2, y + ts * 1.4, W * 0.86, ts * 1.3);
      }
      return;
    }
    this.panel(px, py, pw, rowH * 2 + 8, 'rgba(8,16,24,0.82)');
    const rows = [[(ui.look.name || 'You') + ' + partner', 0, ui.look.shirt], [(g.meta && g.meta.oppName) || 'Opponents', 1, LOOKS[2].shirt]];
    const showSets = g.rules.bestOf > 1;
    for (let i = 0; i < 2; i++) {
      const ry = py + 4 + rowH * i + rowH * 0.68, team = rows[i][1];
      ctx.textAlign = 'left'; ctx.font = '600 ' + fs + 'px system-ui, sans-serif';
      ctx.fillStyle = rows[i][2];
      ctx.beginPath(); ctx.arc(px + fs * 0.9, ry - fs * 0.33, fs * 0.3, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff';
      let name = rows[i][0];
      while (ctx.measureText(name).width > pw * 0.44 && name.length > 4) name = name.slice(0, -2);
      ctx.fillText(name, px + fs * 1.6, ry);
      if (g.server.team === team && g.state !== 'over') { ctx.fillStyle = '#e8ff3c'; ctx.fillText('•', px + pw * 0.56, ry); }
      ctx.textAlign = 'center'; ctx.font = '800 ' + fs + 'px system-ui, sans-serif';
      if (showSets) { ctx.fillStyle = '#b2bec3'; ctx.fillText(String(g.sets[team]), px + pw * 0.66, ry); }
      ctx.fillStyle = '#fff'; ctx.fillText(String(g.games[team]), px + pw * 0.77, ry);
      ctx.fillStyle = '#e8ff3c'; ctx.fillText(g.pointText(team), px + pw * 0.9, ry);
    }
    y = py + rowH * 2 + 16;
    const status = g.statusText();
    if (status) y = this.pill(status, y, '#8e44ad', fs);
    const hint = ui.coach ? g.suggestText() : '';
    if (hint) this.pill('Coach: ' + hint, y, BTN_COL[g.suggest], fs);
    else if (g.state === 'serve' && g.server.human) this.pill('Your serve: press any shot button', y, 'rgba(8,16,24,0.82)', fs);
  };

  Renderer.prototype.drawControls = function (ui, g) {
    const ctx = this.ctx;
    for (let i = 0; i < ui.buttons.length; i++) {
      const b = ui.buttons[i], hot = (ui.coach || g.drill) && g.suggest === b.type;
      if (hot) {
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 5 + 2 * Math.sin(g.time * 10), 0, 7); ctx.stroke();
      }
      ctx.globalAlpha = b.down ? 1 : 0.85;
      ctx.fillStyle = BTN_COL[b.type];
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
      const lab = LABELS[g.high ? 'high' : 'low'][b.type];
      ctx.font = '800 ' + b.r * (lab.length > 6 ? 0.32 : 0.42) + 'px system-ui, sans-serif';
      ctx.fillText(lab, b.x, b.y + b.r * 0.06);
      ctx.font = '600 ' + b.r * 0.3 + 'px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.fillText(b.key, b.x, b.y + b.r * 0.5);
    }
    const j = ui.joy;
    const jx = j.active ? j.ox : ui.joyHome.x, jy = j.active ? j.oy : ui.joyHome.y;
    // dark backing so the stick stays visible over a light floor in the 3D view
    ctx.fillStyle = 'rgba(8,16,24,' + (j.active ? 0.5 : 0.38) + ')';
    ctx.beginPath(); ctx.arc(jx, jy, ui.joyR * 1.08, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,' + (j.active ? 0.8 : 0.55) + ')'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(jx, jy, ui.joyR, 0, 7); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,' + (j.active ? 0.7 : 0.45) + ')';
    ctx.beginPath(); ctx.arc(jx + j.dx * ui.joyR, jy + j.dy * ui.joyR, ui.joyR * 0.45, 0, 7); ctx.fill();
    if (!j.active) {
      ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.font = '700 ' + ui.joyR * 0.28 + 'px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('MOVE', jx, jy + ui.joyR * 1.4);
    }
  };

  Renderer.prototype.drawOverlay = function (g) {
    const ctx = this.ctx, W = this.W, H = this.H, fs = Math.max(13, W * 0.042);
    const self = this;
    ctx.textAlign = 'center';
    function para(lines, y, gap) {
      for (let i = 0; i < lines.length; i++) y = self.wrap(lines[i], W / 2, y, W * 0.84, fs * 1.3) + fs * (gap || 0.55);
      return y;
    }
    function cta(text, y) {
      ctx.fillStyle = '#e8ff3c'; ctx.font = '800 ' + fs * 1.25 + 'px system-ui, sans-serif';
      ctx.fillText(text, W / 2, y);
    }
    if (g.state === 'point') {
      const w = W * 0.86, x = (W - w) / 2, y = H * 0.36, good = g.result.winner === 0;
      this.panel(x, y, w, fs * (g.drill ? 6.4 : 8.6), 'rgba(8,16,24,0.9)');
      ctx.fillStyle = good ? '#7bed9f' : '#ff7675';
      ctx.font = '800 ' + fs * 1.5 + 'px system-ui, sans-serif';
      ctx.fillText(g.title, W / 2, y + fs * 2);
      if (g.drill) {
        ctx.fillStyle = '#ffeaa7'; ctx.font = '600 ' + fs * 0.92 + 'px system-ui, sans-serif';
        this.wrap(g.sub, W / 2, y + fs * 3.6, w - fs * 2, fs * 1.25);
      } else {
        ctx.fillStyle = '#dfe6e9'; ctx.font = '500 ' + fs * 0.9 + 'px system-ui, sans-serif';
        ctx.fillText(g.sub + ' (rally of ' + g.rally + ')', W / 2, y + fs * 3.4);
        ctx.fillStyle = '#ffeaa7'; ctx.font = '600 ' + fs * 0.92 + 'px system-ui, sans-serif';
        this.wrap(g.tip, W / 2, y + fs * 5, w - fs * 2, fs * 1.25);
      }
    } else if (g.state === 'ready') {
      ctx.fillStyle = 'rgba(6,12,18,0.86)'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#e8ff3c'; ctx.font = '900 ' + fs * 1.9 + 'px system-ui, sans-serif';
      let y = this.wrap(g.drill ? g.drill.name : g.meta ? g.meta.title : 'Match', W / 2, H * 0.2, W * 0.86, fs * 2.1);
      ctx.fillStyle = '#b2bec3'; ctx.font = '600 ' + fs + 'px system-ui, sans-serif';
      const r = g.rules;
      ctx.fillText(g.drill ? '10 balls. 5 for one star, 7 for two, 9 for three.'
        : (r.bestOf > 1 ? 'Best of ' + r.bestOf + ' sets' : 'One set') + ', first to ' + r.gamesPerSet + ' games' + (r.golden ? ', golden point' : ''), W / 2, y + fs * 0.3);
      ctx.fillStyle = '#fff'; ctx.font = '500 ' + fs + 'px system-ui, sans-serif';
      y = para(g.drill ? [g.drill.lesson, g.drill.task,
        'MOVE with the left thumb or arrow keys. HIT with the shot buttons or J, K, L.']
        : g.meta ? g.meta.lines.concat(['MOVE with the left thumb or arrow keys. HIT with the shot buttons or J, K, L: they change when the ball is above your head. AIM by holding left or right as you hit.'])
        : ['You are the player with the ring, in a doubles match.',
          'MOVE with the left thumb, or the arrow keys or WASD.',
          'HIT with the three shot buttons as the ball reaches you (keys J, K, L). Low ball: DRIVE, LOB, CHIQUITA. Ball above your head: BANDEJA, VIBORA, SMASH.',
          'AIM by holding left or right while you hit.',
          'The ring on the court shows where a ball that is yours will bounce.'], y + fs * 2.6);
      cta('Tap or press Space to start', Math.max(y + fs * 2, H * 0.8));
    } else if (g.state === 'over' && g.drill) {
      ctx.fillStyle = 'rgba(6,12,18,0.88)'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#e8ff3c'; ctx.font = '900 ' + fs * 1.7 + 'px system-ui, sans-serif';
      let y = this.wrap(g.drill.name, W / 2, H * 0.2, W * 0.86, fs * 1.9);
      ctx.fillStyle = '#fff'; ctx.font = '900 ' + fs * 3 + 'px system-ui, sans-serif';
      ctx.fillText(g.drillScore + ' / ' + g.drillN, W / 2, y + fs * 3);
      const st = g.stars();
      ctx.fillStyle = '#ffd23f'; ctx.font = '700 ' + fs * 2.4 + 'px system-ui, sans-serif';
      ctx.fillText('★'.repeat(st) + '☆'.repeat(3 - st), W / 2, y + fs * 6);
      ctx.fillStyle = '#ffeaa7'; ctx.font = '600 ' + fs + 'px system-ui, sans-serif';
      y = para([g.drill.lesson], y + fs * 8.4);
      cta('Tap or press Space to continue', Math.max(y + fs * 2, H * 0.8));
    } else if (g.state === 'over') {
      ctx.fillStyle = 'rgba(6,12,18,0.88)'; ctx.fillRect(0, 0, W, H);
      const won = g.matchWinner === 0, st = g.stats;
      ctx.fillStyle = won ? '#7bed9f' : '#ff7675'; ctx.font = '900 ' + fs * 2.2 + 'px system-ui, sans-serif';
      ctx.fillText(won ? 'You won' : 'You lost', W / 2, H * 0.2);
      ctx.fillStyle = '#fff'; ctx.font = '700 ' + fs * 1.3 + 'px system-ui, sans-serif';
      ctx.fillText(g.setScores.map(function (s) { return s[0] + '-' + s[1]; }).join('   '), W / 2, H * 0.2 + fs * 2.2);
      ctx.font = '500 ' + fs + 'px system-ui, sans-serif';
      const rows = [
        'Points won: ' + st.pts[0] + ' of ' + (st.pts[0] + st.pts[1]),
        'Points your pair won from the net: ' + st.netWon,
        'Your shots: ' + (['drive', 'lob', 'chiquita', 'bandeja', 'vibora', 'smash'].filter(function (k) { return st.shots[k]; })
          .map(function (k) { return st.shots[k] + ' ' + k; }).join(', ') || 'none'),
        'Your winners: ' + st.winners + '    Your errors: ' + st.errors,
        'Longest rally: ' + st.longest + ' shots'
      ];
      let y = H * 0.38;
      for (let i = 0; i < rows.length; i++) { ctx.fillText(rows[i], W / 2, y); y += fs * 1.7; }
      ctx.fillStyle = '#ffeaa7'; ctx.font = '600 ' + fs + 'px system-ui, sans-serif';
      const share = st.pts[0] ? st.netWon / st.pts[0] : 0;
      y = para([!won ? 'Coach: the pair that holds the net wins most points. Lob to push them back, then move up with your partner.'
        : share < 0.4 ? 'Coach: most of your points came from the back of the court. Lob, then move up with your partner.'
        : 'Coach: you won most of your points from the net. That is how padel is won.'], y + fs);
      cta('Tap or press Space for your analysis', Math.max(y + fs * 2, H * 0.84));
    }
  };

  // The coaching moment: the game is frozen and a side-on figure shows the stroke in three steps.
  Renderer.prototype.drawCoach = function (card, lk) {
    const ctx = this.ctx, W = this.W, H = this.H, fs = Math.max(13, W * 0.04);
    const T = Padel.Technique, s = T.STROKES[card.id];
    if (!s) return;
    ctx.fillStyle = 'rgba(6,12,18,0.72)'; ctx.fillRect(0, 0, W, H);
    const w = W * 0.92, x = (W - w) / 2, figH = Math.min(H * 0.3, w * 0.62), cueH = fs * 3.3;
    const h = fs * 3 + figH + cueH * 3 + fs * 2.6, y = Math.max(H * 0.04, (H - h) / 2);
    this.panel(x, y, w, h, 'rgba(10,26,40,0.98)');
    ctx.textAlign = 'center';
    ctx.fillStyle = '#b2bec3'; ctx.font = '600 ' + fs * 0.8 + 'px system-ui, sans-serif';
    ctx.fillText('COACH: HOW TO PLAY THE', W / 2, y + fs * 1.3);
    ctx.fillStyle = '#e8ff3c'; ctx.font = '900 ' + fs * 1.5 + 'px system-ui, sans-serif';
    ctx.fillText(s.name.toUpperCase(), W / 2, y + fs * 2.8);
    const bx = x + w * 0.04, by = y + fs * 3, bw = w * 0.92;
    T.draw(ctx, bx, by, bw, figH, card.id, card.u, lk);
    this.tracePath = null; this.coachBtn = null;
    if (card.trace) {
      const tp = this.tracePath = T.path(card.id, bx, by, bw, figH);
      this.drawTrace(card.trace, tp, x, y + fs * 3 + figH + fs * 0.4, w, fs);
      const bw2 = w * 0.5, bh2 = fs * 2.2, bx2 = (W - bw2) / 2, by2 = y + h - bh2 - fs * 0.5;
      this.coachBtn = { x: bx2, y: by2, w: bw2, h: bh2 };
      this.panel(bx2, by2, bw2, bh2, '#e8ff3c');
      ctx.textAlign = 'center'; ctx.fillStyle = '#0b1d2c'; ctx.font = '800 ' + fs * 0.95 + 'px system-ui, sans-serif';
      ctx.fillText('Continue', W / 2, by2 + bh2 * 0.66);
      return;
    }
    const step = T.stepAt(card.u), labels = ['PREPARE', 'CONTACT', 'FINISH'];
    let cy = y + fs * 3 + figH + fs * 0.4;
    for (let i = 0; i < 3; i++) {
      const on = i === step;
      if (on) this.panel(x + w * 0.03, cy, w * 0.94, cueH - 4, 'rgba(232,255,60,0.14)');
      ctx.textAlign = 'left';
      ctx.fillStyle = on ? '#e8ff3c' : 'rgba(255,255,255,0.4)'; ctx.font = '800 ' + fs * 0.68 + 'px system-ui, sans-serif';
      ctx.fillText((i + 1) + '  ' + labels[i], x + w * 0.06, cy + fs * 0.95);
      ctx.fillStyle = on ? '#ffffff' : 'rgba(255,255,255,0.45)'; ctx.font = (on ? '600 ' : '500 ') + fs * 0.78 + 'px system-ui, sans-serif';
      this.wrapLeft(s.cues[i], x + w * 0.06, cy + fs * 1.9, w * 0.88, fs * 0.98, 2);
      cy += cueH;
    }
    ctx.textAlign = 'center'; ctx.fillStyle = '#b2bec3'; ctx.font = '600 ' + fs * 0.8 + 'px system-ui, sans-serif';
    ctx.fillText(card.u >= 1 ? 'Tap or press Space to play on' : 'Tap to skip', W / 2, y + h - fs * 0.8);
  };

  // "Your turn": the player traces the racket's path with a finger and gets three checks back.
  Renderer.prototype.drawTrace = function (tr, tp, x, y0, w, fs) {
    const ctx = this.ctx, W = this.W, pts = tp.pts;
    function line(to, col, lw) {
      ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i <= to; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.stroke();
    }
    line(pts.length - 1, 'rgba(255,255,255,0.35)', 7);
    if (tr.idx > 0) line(tr.idx, '#e8ff3c', 7);
    const c = pts[tp.contact], s = pts[0], e = pts[pts.length - 1];
    ctx.strokeStyle = '#e8ff3c'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(c[0], c[1], 13, 0, 7); ctx.stroke();
    ctx.fillStyle = '#e8ff3c'; ctx.beginPath(); ctx.arc(c[0], c[1], 5, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#0b1d2c'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(e[0], e[1], 9, 0, 7); ctx.fill(); ctx.stroke();
    const pulse = tr.phase === 'drawing' ? 0 : 3 * Math.sin(Date.now() / 160);
    ctx.fillStyle = '#7bed9f'; ctx.beginPath(); ctx.arc(s[0], s[1], 13 + pulse, 0, 7); ctx.fill(); ctx.stroke();
    ctx.font = '800 ' + fs * 0.62 + 'px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = '#7bed9f'; ctx.fillText('START', s[0], s[1] + 28);
    ctx.fillStyle = '#ffffff'; ctx.fillText('END', e[0], e[1] - 15);
    if (tr.phase === 'drawing' && tr.finger) {
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(tr.finger.x, tr.finger.y, 16, 0, 7); ctx.fill();
    }
    ctx.fillStyle = '#e8ff3c'; ctx.font = '800 ' + fs * 0.78 + 'px system-ui, sans-serif';
    ctx.fillText('YOUR TURN: TRACE THE SWING WITH YOUR FINGER', W / 2, y0 + fs * 0.9);
    if (tr.phase === 'result') {
      let yy = y0 + fs * 2.4;
      for (let i = 0; i < tr.checks.length; i++) {
        const k = tr.checks[i];
        ctx.fillStyle = k.ok ? '#7bed9f' : '#ff7675'; ctx.font = '700 ' + fs * 0.84 + 'px system-ui, sans-serif';
        yy = this.wrap((k.ok ? '\u2713 ' : '\u2717 ') + k.text, W / 2, yy, w * 0.88, fs * 1.05) + fs * 0.3;
      }
    } else {
      ctx.fillStyle = '#fff'; ctx.font = '600 ' + fs * 0.84 + 'px system-ui, sans-serif';
      this.wrap(tr.phase === 'drawing' ? 'Through the ball and all the way to END.'
        : 'Put your finger on START. Follow the line through the ball to END, at the speed of the real shot.', W / 2, y0 + fs * 2.6, w * 0.86, fs * 1.1);
    }
  };

  // Left-aligned text that shrinks to fit on the given number of lines.
  Renderer.prototype.wrapLeft = function (text, x, y, maxW, lh, maxLines) {
    const ctx = this.ctx, base = ctx.font;
    let size = parseFloat(base.match(/([\d.]+)px/)[1]);
    while (ctx.measureText(text).width > maxW * maxLines * 0.97 && size > 8) { size -= 0.5; ctx.font = base.replace(/[\d.]+px/, size + 'px'); }
    if (ctx.measureText(text).width <= maxW) { ctx.fillText(text, x, y); return; }
    const words = text.split(' ');
    let line = '', yy = y;
    for (let i = 0; i < words.length; i++) {
      const t = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(t).width > maxW && line) { ctx.fillText(line, x, yy); line = words[i]; yy += lh; } else line = t;
    }
    if (line) ctx.fillText(line, x, yy);
  };

  // The 2D court, players and ball. Skipped when the 3D view is drawing them instead.
  Renderer.prototype.drawWorld = function (g, ui) {
    const ctx = this.ctx, b = g.ball;
    this.drawCourt();

    if (g.drill && g.zone && g.state !== 'over') {
      const z = g.zone;
      this.poly([[z.x0, z.y0, 0], [z.x1, z.y0, 0], [z.x1, z.y1, 0], [z.x0, z.y1, 0]], 'rgba(255,210,63,0.3)', '#ffd23f', 2);
    }
    // where the incoming ball will bounce, when it is coming to the near pair
    const ringOn = g.drill ? g.drill.ring : true;
    if (!ui.backdrop && ringOn && g.state === 'rally' && g.path && g.path.bounce && b.lastTeam === 1 && b.bounces === 0 && g.assigned) {
      const m = this.project(g.path.bounce.x, g.path.bounce.y, 0);
      const yours = g.assigned.id === 0;
      ctx.strokeStyle = yours ? '#ffd23f' : 'rgba(255,255,255,0.4)'; ctx.lineWidth = yours ? 3 : 2;
      ctx.beginPath(); ctx.ellipse(m.x, m.y, 0.5 * m.s, 0.22 * m.s, 0, 0, 7); ctx.stroke();
    }

    const self = this, ents = [{ y: C.NET_Y, f: function () { self.drawNet(); } }];
    g.players.forEach(function (p) { if (!p.hidden) ents.push({ y: p.y, f: function () { self.drawPlayer(p, g, ui); } }); });
    ents.push({ y: b.y - 0.01, f: function () {
      const p = self.drawBall(b);
      if (!ui.paused) { self.trail.push({ x: p.x, y: p.y }); if (self.trail.length > 7) self.trail.shift(); }
      if (b.held) self.trail.length = 0;
    } });
    ents.sort(function (a, c) { return c.y - a.y; });
    for (let i = 0; i < ents.length; i++) ents[i].f();

  };

  Renderer.prototype.draw = function (g, ui) {
    const ctx = this.ctx, b = g.ball;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.textBaseline = 'alphabetic';
    if (ui.use3d) ctx.clearRect(0, 0, this.W, this.H);
    else this.drawWorld(g, ui);

    if (ui.backdrop) {
      ctx.fillStyle = 'rgba(6,12,18,0.72)'; ctx.fillRect(0, 0, this.W, this.H);
      if (ui.coachCard) this.drawCoach(ui.coachCard, ui.look);
      return;
    }
    this.drawHud(g, ui);
    if (g.state !== 'ready' && g.state !== 'over') this.drawControls(ui, g);
    this.drawOverlay(g);
    if (ui.coachCard) this.drawCoach(ui.coachCard, ui.look);
  };

  Padel.Renderer = Renderer;
  Padel.drawFigure = drawFigure;
  Padel.DEFAULT_LOOK = DEFAULT_LOOK;
})(window);
