/* ---------- 奥义：命中后全屏演出（G.cine，定格 NJ_CINE 帧） ---------- */
const NJ_CINE = 76;
function njUltStart(a, d, m) {
  if (G.demo) return;
  G.cine = { a, d, m, cid: a.ch.id, t: 0, dur: NJ_CINE, x: d.x, y: d.y, z: d.z, s: d.ch.scale };
  if (a.yanPoint) G.cine.yanPoint = { ...a.yanPoint };
  if (a.teth) G.cine.tether = { anchored: a.teth.nail, length: a.teth.len };
  if (a.strokes) G.cine.ink = a.strokes;
  G.cutin = null; G.slow = 0; G.hitstop = 0;
}
/* 定格期间每帧（推演里调用）：只生成粒子 / 震屏 / 闪光 */
function njCineTick(q) {
  const t = q.t, X = q.x, s = q.s, cy = q.y - 105 * s, G0 = gy(q.z);
  const at = (n, fn) => { if (t === n) fn(); };
  if (q.cid === 'CH_JIN') {
    if (t >= 8 && t < 44 && t % 2 === 0) { const a = (t - 8) * .32, r = 150 - (t - 8) * 1.6; skFlame(X + Math.cos(a) * r, cy + 60 - (t - 8) * 3.2, 2, 11, 0, 1.5); }
    at(44, () => { for (let i = 0; i < 3; i++) skRing(X, cy, i % 2 ? 'rgba(255,200,120,.9)' : 'rgba(255,90,40,.9)', 10, 220 + i * 90, 22, i * 3); skFlame(X, cy, 40, 16, 0, 7); shake(26); G.flash = .55; SFX.play('ember'); });
    if (t > 44 && t < 66 && t % 2 === 0) skFlame(X + rand(-90, 90), G0 - rand(0, 300), 3, 14, 0, 1);
  } else if (q.cid === 'CH_LAN') {
    if (t >= 8 && t < 30 && t % 2 === 0) skDrops(X + rand(-70, 70), G0 - (t - 8) * 14, 4, 6);
    at(50, () => { skDrops(X, cy, 60, 16); for (let i = 0; i < 3; i++) skRing(X, G0, 'rgba(143,230,220,.9)', 10, 200 + i * 110, 24, i * 4); shake(24); G.flash = .45; });
  } else if (q.cid === 'CH_YUE') {
    at(40, () => { skCrackG(X, G0 + 2, 1); skCrackG(X, G0 + 2, -1); skChips(X, G0 - 20, 34, 0); dust(X, 18, G0); for (let i = 0; i < 6; i++) skSpike(X + (i - 2.5) * 70, G0 + 4, 80 + (i % 3) * 40, 22, '#8a7b63', '#d8c49a', i, 36, (i - 2.5) * .12); shake(34); G.flash = .5; SFX.play('crush'); });
  } else if (q.cid === 'CH_YING') {
    for (let i = 0; i < 6; i++) { const ts = 14 + i * 6; if (t === ts - 2) { const a = i * Math.PI / 3 + .3; njPuff(X + Math.cos(a) * 210, cy + Math.sin(a) * 60, .7); } if (t === ts + 3) { spark(X, cy, '#c9d3f2', 10, 9); shake(8); SFX.play('swing', 60); } }
    at(52, () => { skSmoke(X, cy, 10, 20); spark(X, cy, BONE, 30, 13); shake(24); G.flash = .5; });
  } else if (q.cid === 'CH_LING') {
    at(28, () => { shake(14); dust(X, 10, G0); });
    if (t >= 30 && t < 52 && (t - 30) % 6 === 0) { skRing(X, cy, 'rgba(232,196,90,.9)', 40, 260, 18); for (let i = 0; i < 3; i++) skNote(X + rand(-120, 120), cy - 80); shake(8); }
    at(54, () => { for (let i = 0; i < 26; i++) P_ADD({ k: 'chip', x: X + rand(-90, 90), y: G0 - rand(20, 280), vx: rand(-9, 9), vy: -rand(2, 10), g: .5, life: 40, max: 40, col: i % 2 ? '#f0d27a' : '#8f6c22', sz: rand(4, 9), rot: rand(0, 6), vr: rand(-.3, .3) }); shake(24); G.flash = .45; });
  } else if (q.cid === 'CH_SHUANG') {
    if (t >= 10 && t < 50 && t % 3 === 0) skFlakes(X + rand(-140, 140), G0 - rand(40, 320), 2, 1.5);
    at(54, () => { for (let i = 0; i < 30; i++) P_ADD({ k: 'chip', x: X + rand(-80, 80), y: G0 - rand(20, 300), vx: rand(-11, 11), vy: -rand(2, 11), g: .45, life: 44, max: 44, col: i % 2 ? '#e6f9ff' : '#9fe3ff', sz: rand(5, 11), rot: rand(0, 6), vr: rand(-.3, .3) }); skFlakes(X, cy, 30, 8); shake(24); G.flash = .55; });
  } else if (q.cid === 'CH_LEI') {
    if (t >= 6 && t < 46 && t % 5 === 0) skBolt(X + rand(-260, 260), G0 - 4, .6 + rand(0, .3), t % 10 ? '#d9b8ff' : '#ffe066');
    at(46, () => { for (let i = 0; i < 5; i++) skBolt(X + rand(-50, 50), G0 - 4, 1.6, i % 2 ? '#ffe066' : '#ffffff', i * 2); shake(32); G.flash = .7; SFX.play('zap', 0); });
  } else if (q.cid === 'CH_SUN') {
    for (let i = 0; i < 6; i++) if (t === 15 + i * 6) { spark(X, cy, '#f4e4b8', 10, 9); windPuff(X, cy, 5); shake(7); SFX.play('swing', 60); }
    at(52, () => { windPuff(X, cy, 36); dust(X, 18, G0); spark(X, cy, BONE, 24, 13); shake(28); G.flash = .55; SFX.play('ember'); });
  } else if (q.cid === 'CH_XIAN') {
    for (let i = 0; i < 6; i++) if (t === 42 + i * 3) { spark(X + (i - 2.5) * 12, cy + 20, '#ffe9a8', 8, 8); shake(5); SFX.play('swing', 40); }
    at(56, () => { for (let i = 0; i < 20; i++) P_ADD({ k: 'slash', x: X, y: cy, vx: 0, vy: 0, g: 0, ang: i * .31, len: 160, life: 16, max: 16, w: 2, col: '#f4f6ff' }); shake(26); G.flash = .55; SFX.play('parry'); });
  } else if (q.cid === 'CH_KUI') {
    for (let i = 0; i < 6; i++) if (t === 18 + i * 5) { skSlash(X + rand(-50, 50), cy + rand(-50, 40), rand(-1.4, 1.4), 210, 'rgba(248,230,244,.95)', 14, 0, 3); spark(X, cy, '#f3dcef', 8, 8); shake(6); SFX.play('swing', 50); }
    at(52, () => { for (let i = 0; i < 24; i++) P_ADD({ k: 'chip', x: X + rand(-90, 90), y: G0 - rand(20, 260), vx: rand(-9, 9), vy: -rand(2, 10), g: .45, life: 40, max: 40, col: i % 3 ? '#9a6a44' : '#f3dcef', sz: rand(4, 8), rot: rand(0, 6), vr: rand(-.3, .3) }); spark(X, cy, BONE, 26, 13); shake(28); G.flash = .55; SFX.play('crush'); });
  } else if (q.cid === 'CH_YAN') {
    for (let i = 0; i < 8; i++) if (t === 14 + i * 4) { const a = i * Math.PI / 4; spark(X + Math.cos(a) * 60, cy + Math.sin(a) * 30, i % 2 ? '#9fc4ff' : '#f2cf78', 12, 9); skRing(X, cy, i % 2 ? 'rgba(159,196,255,.85)' : 'rgba(242,207,120,.85)', 20, 110 + i * 14, 12); shake(6); SFX.play('swing', 50); }
    at(50, () => { for (let i = 0; i < 4; i++) skRing(X, cy, i % 2 ? 'rgba(159,196,255,.9)' : 'rgba(246,236,203,.9)', 10, 200 + i * 80, 22, i * 3); spark(X, cy, BONE, 26, 13); shake(26); G.flash = .5; SFX.play('chime'); });
  } else if (q.cid === 'CH_FU') {   // 千钧锁：四道锁链一道道绷紧
    for (let i = 0; i < 4; i++) if (t === 14 + i * 5) { spark(X + [-160, -70, 70, 160][i], cy, '#dfe4e8', 10, 8); shake(6); SFX.play('block'); }
    at(50, () => { for (let i = 0; i < 24; i++) P_ADD({ k: 'chip', x: X + rand(-90, 90), y: cy + rand(-60, 60), vx: rand(-9, 9), vy: -rand(2, 10), g: .45, life: 40, max: 40, col: i % 2 ? '#dfe4e8' : '#d0734a', sz: rand(4, 8), rot: rand(0, 6), vr: rand(-.3, .3) }); spark(X, cy, BONE, 24, 12); shake(28); G.flash = .5; SFX.play('crush'); });
  } else if (q.cid === 'CH_ZHUAN') {   // 永字八法：八笔一笔一响，最后落印
    for (let i = 0; i < 8; i++) if (t === 9 + i * 5) { for (let j = 0; j < 5; j++) P_ADD({ k: 'drop', x: X + rand(-120, 120), y: cy + rand(-120, 80), vx: rand(-3, 3), vy: -rand(1, 4), g: .3, life: 24, max: 24, col: '#16161c', sz: rand(3, 6) }); shake(4); SFX.play('swing', 40); }
    at(50, () => { for (let i = 0; i < 30; i++) P_ADD({ k: 'drop', x: X + rand(-100, 100), y: cy + rand(-100, 100), vx: rand(-10, 10), vy: -rand(2, 10), g: .45, life: 40, max: 40, col: i % 3 ? '#16161c' : '#c8322c', sz: rand(4, 8) }); shake(26); G.flash = .45; SFX.play('chime'); });
  } else if (q.cid === 'CH_PAN') {
    at(12, () => { dust(X - 150, 10, G0); dust(X + 150, 10, G0); shake(10); SFX.play('crush'); });
    at(50, () => { skChips(X, cy, 30, 0); spark(X, cy, '#e6f2f8', 30, 14); dust(X, 18, G0); shake(32); G.flash = .55; SFX.play('crush'); SFX.play('block'); });
  }
}
/* 世界压暗 + 目标脚下的法阵（在角色身后画） */
function njCineBack(c) {
  const q = G.cine; if (!q) return;
  const ch = q.a.ch, t = q.t, k = Math.min(1, t / 8, (q.dur - t) / 8), el = NJ_EL[q.cid] || {};
  c.save(); c.setTransform(renderScale, 0, 0, renderScale, 0, 0);
  c.fillStyle = `rgba(10,8,7,${.74 * k})`; c.fillRect(0, 0, W, H);
  const g = c.createRadialGradient(W / 2, H * .55, 30, W / 2, H * .55, W * .75); g.addColorStop(0, rgbp(ch.color) + (.5 * k) + ')'); g.addColorStop(1, rgbp(ch.dark) + '0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.restore();
  const X = q.x, Y = gy(q.z), zk = zs(q.z), R = 170 * Math.min(1, t / 10);
  c.save(); c.translate(X, Y); c.scale(zk, zk * .3); c.globalAlpha = k;
  c.strokeStyle = ch.color; c.lineWidth = 7; c.beginPath(); c.arc(0, 0, R, 0, 7); c.stroke();
  c.strokeStyle = BONE; c.lineWidth = 2.5; c.beginPath(); c.arc(0, 0, R * .8, 0, 7); c.stroke();
  c.rotate(t * .04); for (let i = 0; i < 12; i++) { c.rotate(Math.PI / 6); line(c, [R * .8, 0], [R * (i % 2 ? .92 : 1.08), 0]); }
  for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * Math.PI / 2); njText(c, el.k || '', 0, -R * .5, 46, ch.color); c.restore(); }
  c.restore();
}
/* 各角色的奥义画面（世界坐标，画在角色前面） */
function njDragonPath(c, P, t, u0, n, gap, rad, body, light, dark, hi, sc) {
  for (let i = n; i >= 1; i--) { const u = u0 - i * gap; if (u < 0) continue; const [bx, by, back] = P(u); c.globalAlpha = back ? .55 : 1; c.fillStyle = i % 2 ? body[0] : body[1]; c.beginPath(); c.arc(bx, by, Math.max(5, rad - i * rad / (n + 4)), 0, 7); c.fill(); }
  const [hx, hy, back] = P(u0), [px] = P(Math.max(0, u0 - .5)); c.globalAlpha = back ? .7 : 1;
  c.save(); c.translate(hx, hy); c.scale((hx >= px ? 1 : -1) * sc, sc); njDragonHead(c, t, light, dark, hi); c.restore(); c.globalAlpha = 1;
}
const NJ_ULT = {
  CH_JIN(c, q, t, X, cy, G0) {
    if (t >= 8 && t < 50 && !wearingPortrait(q.a)) { const P = u => { const a = u * .32, r = 150 - u * 1.6; return [X + Math.cos(a) * r, cy + 60 - u * 3.2 + Math.sin(a) * r * .28, Math.sin(a) < 0]; }; njDragonPath(c, P, t, t - 8, 18, 1.1, 30, ['#ff7a2a', '#ffb347'], '#ffd36e', '#ff5a1e', '#fff6d0', 1.6); }
    if (t >= 44) {
      const u = Math.min(1, (t - 44) / 6), k = Math.min(1, (q.dur - t) / 12), w = 130 * u; c.globalAlpha = k;
      const gr = c.createLinearGradient(X - w, 0, X + w, 0); gr.addColorStop(0, 'rgba(255,80,30,0)'); gr.addColorStop(.25, 'rgba(255,90,30,.85)'); gr.addColorStop(.5, 'rgba(255,240,200,1)'); gr.addColorStop(.75, 'rgba(255,90,30,.85)'); gr.addColorStop(1, 'rgba(255,80,30,0)');
      c.fillStyle = gr; c.beginPath(); c.moveTo(X - w, G0); for (let i = 0; i <= 10; i++) c.lineTo(X - w * (1 - i * .04) + Math.sin(t * .7 + i) * 10, G0 - i * 62 * u); for (let i = 10; i >= 0; i--) c.lineTo(X + w * (1 - i * .04) + Math.sin(t * .7 + i + 2) * 10, G0 - i * 62 * u); c.closePath(); c.fill();
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, px = X + Math.cos(a) * 130 * u, py = G0 + Math.sin(a) * 30 * u; c.save(); c.translate(px, py); c.rotate(Math.cos(a) * .6); c.fillStyle = i % 2 ? '#e8432b' : '#ff7a5a'; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-24, -40 * u, 0, -80 * u); c.quadraticCurveTo(24, -40 * u, 0, 0); c.fill(); c.stroke(); c.restore(); }
    }
  },
  CH_LAN(c, q, t, X, cy, G0) {
    if (t >= 8 && t < 54) {
      const h = Math.min(320, (t - 8) * 15), k = t > 46 ? (54 - t) / 8 : 1; c.globalAlpha = .8 * k;
      const gr = c.createLinearGradient(X - 80, 0, X + 80, 0); gr.addColorStop(0, 'rgba(40,150,160,.2)'); gr.addColorStop(.5, 'rgba(140,230,230,.75)'); gr.addColorStop(1, 'rgba(40,150,160,.2)');
      c.fillStyle = gr; c.beginPath(); c.moveTo(X - 80, G0); for (let i = 0; i <= 8; i++) c.lineTo(X - 70 + Math.sin(t * .5 + i) * 8, G0 - i * h / 8); for (let i = 8; i >= 0; i--) c.lineTo(X + 70 + Math.sin(t * .5 + i + 1) * 8, G0 - i * h / 8); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(240,255,252,.7)'; c.lineWidth = 2; for (let i = 0; i < 4; i++) { const xx = X - 45 + i * 30; line(c, [xx, G0 - ((t * 9 + i * 40) % h)], [xx, G0 - ((t * 9 + i * 40) % h) - 40]); }
    }
    if (t >= 24 && t < 54 && !wearingPortrait(q.a)) {
      const B = u => { const v = clamp(u / 26, 0, 1), x0 = X, y0 = G0 - 300, x1 = X + 300, y1 = G0 - 560, x2 = X, y2 = cy; return [(1 - v) * (1 - v) * x0 + 2 * v * (1 - v) * x1 + v * v * x2, (1 - v) * (1 - v) * y0 + 2 * v * (1 - v) * y1 + v * v * y2, false]; };
      njDragonPath(c, B, t, t - 24, 16, .9, 30, ['#2f9da3', '#6fd3d6'], '#dff3ef', '#1f6f78', '#ffffff', 1.7);
    }
    if (t >= 50) { const u = Math.min(1, (t - 50) / 8), k = Math.min(1, (q.dur - t) / 10); c.globalAlpha = k; c.fillStyle = 'rgba(160,235,235,.85)'; c.strokeStyle = INK; c.lineWidth = 2.5; c.beginPath(); c.moveTo(X - 170 * u, G0); for (let i = 0; i <= 12; i++) { const a = i / 12, px = X - 170 * u + a * 340 * u, py = G0 - (i % 2 ? 200 : 110) * u * (1 - Math.abs(a - .5)); c.lineTo(px, py); } c.lineTo(X + 170 * u, G0); c.closePath(); c.fill(); c.stroke(); }
  },
  CH_YUE(c, q, t, X, cy, G0) {
    if (t < 8) return;
    const u = clamp((t - 8) / 32, 0, 1), fall = u * u * u, bottom = lerp(G0 - 950, G0 + 8, fall), w = 236, h = 350, k = Math.min(1, (q.dur - t) / 10);
    c.globalAlpha = .35 + .4 * u; njEll(c, X, G0, w * (.4 + .6 * u), 28 * (.4 + .6 * u), 'rgba(0,0,0,.6)');
    c.globalAlpha = k; c.save(); c.translate(X, bottom);
    c.fillStyle = '#6f6150'; c.strokeStyle = INK; c.lineWidth = 5;
    c.beginPath(); c.moveTo(-w / 2, 0); c.lineTo(-w / 2, -h + 26); c.lineTo(-w / 2 + 26, -h); c.lineTo(w / 2 - 26, -h); c.lineTo(w / 2, -h + 26); c.lineTo(w / 2, 0); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = 'rgba(216,196,154,.5)'; c.fillRect(-w / 2 + 6, -h + 30, 14, h - 40);
    c.strokeStyle = 'rgba(239,233,223,.6)'; c.lineWidth = 3; c.strokeRect(-w / 2 + 22, -h + 36, w - 44, h - 64);
    njText(c, '岳', 0, -h * .38, 140, RED); c.strokeStyle = INK; c.lineWidth = 2; c.font = `400 140px ${FB}`; c.textAlign = 'center'; c.strokeText('岳', 0, -h * .38);
    if (t > 40) { c.strokeStyle = 'rgba(13,10,9,.8)'; c.lineWidth = 2.5; line(c, [-w * .3, -40], [-w * .1, -h * .4]); line(c, [w * .2, -10], [w * .35, -h * .3]); }
    c.restore();
  },
  CH_YING(c, q, t, X, cy, G0) {
    const a = q.a;
    for (let i = 0; i < 6; i++) {
      const ts = 14 + i * 6, ang = i * Math.PI / 3 + .3, px = X + Math.cos(ang) * 210, py = Math.sin(ang) * 60;
      if (t >= ts - 4 && t < ts + 1) njClone(c, a, px - a.x, py + (q.y - a.y), .85);
      if (t >= ts && t < ts + 6) { const u = (t - ts) / 6, ox = X - Math.cos(ang) * 210; c.globalAlpha = 1 - u; c.strokeStyle = INK; c.lineWidth = 22 * (1 - u) + 3; line(c, [px, cy + py], [ox, cy - py]); c.strokeStyle = 'rgba(201,211,242,.95)'; c.lineWidth = 7 * (1 - u) + 1.5; line(c, [px, cy + py], [ox, cy - py]); c.globalAlpha = 1; }
    }
    if (t >= 50) { const u = Math.min(1, (t - 50) / 5), k = Math.min(1, (q.dur - t) / 10); c.globalAlpha = k; c.lineCap = 'round';
      for (const sgn of [1, -1]) { const L = 340 * u; c.strokeStyle = INK; c.lineWidth = 22; line(c, [X - L * .7, cy - sgn * L * .5], [X + L * .7, cy + sgn * L * .5]); c.strokeStyle = '#e8432b'; c.lineWidth = 7; line(c, [X - L * .7, cy - sgn * L * .5], [X + L * .7, cy + sgn * L * .5]); } }
  },
  CH_LING(c, q, t, X, cy, G0) {
    if (t < 8) return;
    const u = clamp((t - 8) / 20, 0, 1), e = u * u, S = 250, by = lerp(G0 - 1000, G0 - S * .5, e), k = Math.min(1, (q.dur - t) / 8);
    if (t >= 30 && t < 54) for (let i = 0; i < 3; i++) { const v = ((t - 30) / 12 + i / 3) % 1; c.globalAlpha = (1 - v) * .8; c.strokeStyle = i % 2 ? '#4fc08a' : '#e8c45a'; c.lineWidth = 6 * (1 - v) + 1; c.beginPath(); c.ellipse(X, G0 - S * .4, 150 + v * 260, 160 + v * 180, 0, 0, 7); c.stroke(); }
    c.globalAlpha = k * (t < 56 ? 1 : 0);
    const sway = t >= 28 && t < 54 ? Math.sin((t - 28) * .9) * .05 : 0;
    njBell(c, X, by, S, sway);
    if (t >= 50 && t < 56) { c.strokeStyle = INK; c.lineWidth = 3; line(c, [X - 40, by - 60], [X + 10, by + 40]); line(c, [X + 10, by + 40], [X - 20, by + 140]); line(c, [X + 60, by - 20], [X + 30, by + 120]); }
  },
  CH_SHUANG(c, q, t, X, cy, G0) {
    if (t < 8 || t >= 56) return;
    const u = clamp((t - 8) / 26, 0, 1), h = 330 * (1 - Math.pow(1 - u, 3)), w = 110;
    c.globalAlpha = .62; const gr = c.createLinearGradient(X - w, 0, X + w, 0); gr.addColorStop(0, 'rgba(160,220,245,.55)'); gr.addColorStop(.4, 'rgba(235,250,255,.75)'); gr.addColorStop(1, 'rgba(120,190,225,.6)');
    c.fillStyle = gr; c.strokeStyle = '#e6f9ff'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(X - w, G0); c.lineTo(X - w, G0 - h * .8); c.lineTo(X - w * .35, G0 - h); c.lineTo(X + w * .35, G0 - h); c.lineTo(X + w, G0 - h * .8); c.lineTo(X + w, G0); c.closePath(); c.fill(); c.stroke();
    c.globalAlpha = .9; c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2; line(c, [X - w * .35, G0 - h], [X - w * .35, G0 - 6]); line(c, [X + w * .35, G0 - h], [X + w * .35, G0 - 6]);
    c.lineWidth = 5; line(c, [X - w * .7, G0 - h * .7], [X - w * .55, G0 - h * .35]);
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, px = X + Math.cos(a) * (w + 30), py = G0 + Math.sin(a) * 26; njIce(c, px, py, (40 + (i % 3) * 30) * u, 12); }
    if (t >= 50) { c.strokeStyle = INK; c.lineWidth = 2.5; for (let i = 0; i < 5; i++) { const y0 = G0 - h * (.15 + i * .17); line(c, [X - w + 8, y0], [X + w - 8, y0 - 30 + (i % 2) * 60]); } }
  },
  CH_LEI(c, q, t, X, cy, G0) {
    const top = G0 - 430, k = Math.min(1, t / 10, (q.dur - t) / 10);
    c.globalAlpha = k; for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + t * .05, r = 120 + (i % 3) * 50; c.fillStyle = i % 2 ? '#2a1f38' : '#3a2a4a'; c.beginPath(); c.ellipse(X + Math.cos(a) * r, top + Math.sin(a) * 30, 60, 26, 0, 0, 7); c.fill(); }
    if (t % 5 < 2) { c.strokeStyle = '#e8d3ff'; c.lineWidth = 2; const p = skZig(X + rand(-140, 140), top, 90); c.beginPath(); p.forEach((qq, i) => i ? c.lineTo(qq[0], qq[1]) : c.moveTo(qq[0], qq[1])); c.stroke(); }
    if (t >= 22 && t < 48 && !wearingPortrait(q.a)) { const P = u => { const v = clamp(u / 24, 0, 1), a = v * 9; return [X + Math.cos(a) * 160 * (1 - v), lerp(top + 20, cy, v) + Math.sin(a) * 30 * (1 - v), Math.sin(a) < 0]; }; njDragonPath(c, P, t, t - 22, 16, .8, 24, ['#8a4fb5', '#d9b8ff'], '#fff6c4', '#8a4fb5', '#ffffff', 1.5); }
    if (t >= 46 && t < 60) { const w = 70 * (1 - (t - 46) / 14) + 8; c.globalAlpha = 1; const gr = c.createLinearGradient(X - w, 0, X + w, 0); gr.addColorStop(0, 'rgba(185,140,255,0)'); gr.addColorStop(.5, 'rgba(255,252,235,1)'); gr.addColorStop(1, 'rgba(185,140,255,0)'); c.fillStyle = gr; c.fillRect(X - w, top, w * 2, G0 - top); }
  },
};
function njCineFront(c) {
  const q = G.cine; if (!q || !NJ_ULT[q.cid]) return;
  const zk = zs(q.z), G0 = gy(q.z), X = q.x, cy = q.y - 105 * q.s;
  c.save(); c.translate(X, G0); c.scale(zk, zk); c.translate(-X, -G0); c.lineCap = 'round';
  NJ_ULT[q.cid](c, q, q.t, X, cy, G0);
  drawEquippedDragon(c, q, X, cy, G0);
  c.restore();
}
/* 黑边、速度线、奥义名牌（屏幕坐标） */
function njCineScreen(c) {
  const q = G.cine; if (!q) return;
  const t = q.t, ain = Math.min(1, t / 7), aout = Math.min(1, (q.dur - t) / 8), v = Math.min(ain, aout), bh = 72 * v, el = NJ_EL[q.cid] || {};
  c.save();
  c.globalAlpha = .4 * v; c.strokeStyle = BONE; c.lineWidth = 2.2;
  for (let i = 0; i < 30; i++) { const a = i / 30 * Math.PI * 2 + (i % 3) * .07, r0 = 330 + ((i * 53 + t * 37) % 170), r1 = r0 + 160; line(c, [W / 2 + Math.cos(a) * r0, H / 2 + Math.sin(a) * r0 * .6], [W / 2 + Math.cos(a) * r1, H / 2 + Math.sin(a) * r1 * .6]); }
  c.globalAlpha = 1; c.fillStyle = INK; c.fillRect(0, 0, W, bh); c.fillRect(0, H - bh, W, bh);
  c.fillStyle = q.a.col; c.fillRect(0, bh - 3, W * v, 3); c.fillRect(W * (1 - v), H - bh, W * v, 3);
  const px = 46 - (1 - ain) * 360, by = H - bh / 2;
  c.globalAlpha = v;
  c.fillStyle = RED; c.fillRect(px, by - 27, 54, 54); c.strokeStyle = 'rgba(239,233,223,.85)'; c.lineWidth = 2; c.strokeRect(px + 4, by - 23, 46, 46);
  njText(c, el.k || '奥', px + 27, by + 13, 38, BONE);
  txt(c, q.m.jn || q.m.name, px + 72, by + 15, 44, FB, BONE, 'left', 8);
  txt(c, `${chName(q.a.ch)} · ${q.a.ch.title} · 奥义`, W - 46 + (1 - ain) * 360, bh / 2 + 8, 22, FU, 'rgba(239,233,223,.88)', 'right', 4);
  c.restore();
}
/* 霜「冰棱突」：出手时沿地面刺出一排冰棱；岳「山崩」冲撞时扬起碎石 */
{ const T = SK.CH_SHUANG.tick; SK.CH_SHUANG.tick = function (f, m, sl, t, act, first) { T.call(this, f, m, sl, t, act, first); if (sl === 'FS' && first) { const g = gy(f.z), s = f.ch.scale; for (let i = 0; i < 7; i++) skSpike(f.x + f.face * (34 + i * 28) * s, g + 2, (36 + i * 10) * s, (9 + i) * s, 'rgba(225,248,255,.95)', '#7fd0f0', i, 26, f.face * .3); skFlakes(f.x + f.face * 150 * s, f.y - 60 * s, 10, 4); } }; }
{ const T = SK.CH_YUE.tick; SK.CH_YUE.tick = function (f, m, sl, t, act, first) { T.call(this, f, m, sl, t, act, first); if (sl === 'FS' && act && t % 3 === 0) { skChips(f.x - f.face * 20, gy(f.z) - 10, 3, -f.face); dust(f.x, 2, gy(f.z)); } }; }
