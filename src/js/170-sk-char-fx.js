/* ---------- 角色专属技能表现 SK ----------
   每个角色一套自己的：武器 / 道具（prop）、挥招轨迹（trail）、出招特效（tick）、命中追加（hit）、终结技插画（motif）。
   这些全是画面效果：随机数只用 rand()，不改任何对战数值，联机双方各画各的也不会不同步。 */
for (const c of CHARS) for (const k in c.moves) Object.assign(c.moves[k], { slot: k, cid: c.id });
for (const k in COMMON) COMMON[k].slot = k;
Object.assign(POSES, {
  slashW:    P_(-.18, .05, .5, -.05, -.4, -.15, 3.3, 3.9, .9, 2.0),
  slash:     P_(.36, -.1, 1.0, .35, -.7, -.45, 1.25, 1.0, -.2, .4),
  upslashW:  P_(.3, 0, .9, .2, -.6, -.4, -.3, -.6, 1.2, 2.2),
  upslash:   P_(-.18, -.2, .5, .1, -.4, -.2, 2.75, 3.0, -.4, -.1),
  stabW:     P_(-.05, 0, .45, 0, -.4, -.15, -.45, 1.4, 1.0, 2.2),
  stab:      P_(.38, -.08, .75, .2, -.6, -.3, 1.62, 1.6, .2, 1.5),
  stompW:    P_(-.12, .05, 1.65, .2, -.15, -.05, 2.6, 2.95, 2.3, 2.75),
  stomp:     P_(.32, .1, 1.0, -.05, -.85, .25, 1.05, .75, .8, .55),
  spinW:     P_(.05, 0, .6, .1, -.35, -.1, 1.6, 1.75, -1.5, -1.65),
  spin:      P_(0, 0, .5, .3, -.2, -.1, 1.65, 1.6, -1.6, -1.55),
  bellW:     P_(-.15, .05, .45, 0, -.38, -.15, 2.9, 3.1, 1.2, 1.9),
  bell:      P_(.25, -.05, .7, .15, -.55, -.25, 1.85, 1.95, 1.45, 1.5),
  callW:     P_(.1, 0, .5, 0, -.45, -.15, -.3, 1.2, .6, 2.4),
  call:      P_(-.15, -.35, .65, .1, -.55, -.25, 2.85, 3.05, 1.45, 1.5),
  shoulderW: P_(.2, 0, .5, -.05, -.4, -.3, .8, 2.6, .5, 2.3),
  shoulder:  P_(.75, -.2, 1.05, .45, -.85, -.6, .55, 2.5, .3, 2.2),
  xslashW:   P_(-.1, .05, .5, 0, -.4, -.15, 2.4, 3.7, 2.6, 3.9),
  xslash:    P_(.32, -.1, .85, .25, -.6, -.35, 1.05, .8, 1.9, 2.4),
  hammerW:   P_(-.2, .05, .5, 0, -.4, -.15, 3.4, 3.6, 3.3, 3.5),
  hammer:    P_(.5, .1, 1.05, .1, -.8, .1, 1.2, .9, 1.1, .8),
});
/* 每个角色的专属动作（只换画面姿势，判定范围不变） */
const SK_POSE = {
  CH_LAN: { S: 'spin', FIN: 'spin' },
  CH_YUE: { S: 'stomp', FS: 'shoulder', FIN: 'hammer' },
  CH_YING: { L: 'stab', S: 'xslash', FIN: 'xslash' },
  CH_LING: { S: 'bell', FIN: 'bell' },
  CH_SHUANG: { L: 'slash', S: 'upslash', FS: 'stab', FIN: 'upslash' },
  CH_LEI: { L: 'palm', S: 'call', FIN: 'call' },
};
for (const id in SK_POSE) for (const k in SK_POSE[id]) CHAR[id].moves[k].pose = SK_POSE[id][k];
const FOOT_POSE = new Set(['kick', 'stomp']);
const SK_BLADE = { CH_SHUANG: 74, CH_YING: 34 };   // 刀刃长度：轨迹从刀尖画出
/* 画面上的朝向：转身时从 +1 平滑翻到 −1（中间压扁一下，像侧身转过来） */
function skFv(f) { const v = f.fv ?? f.face; return Math.abs(v) < .3 ? (v < 0 ? -.3 : .3) : v; }
function skTip(f, k) {
  const m = f.move;
  if (m && FOOT_POSE.has(m.pose)) return k.ff;
  if (f.ch.id === 'CH_PAN' && m && (m.slot === 'L2' || m.slot === 'H')) { const dx = k.bh[0] - k.be[0], dy = k.bh[1] - k.be[1], d = Math.hypot(dx, dy) || 1; return [k.bh[0] + dx / d * 42 * k.s, k.bh[1] + dy / d * 42 * k.s]; }   // 磐的短锤在后手
  const L = SK_BLADE[f.ch.id]; if (!L) return k.fh;
  const dx = k.fh[0] - k.fe[0], dy = k.fh[1] - k.fe[1], d = Math.hypot(dx, dy) || 1;
  return [k.fh[0] + dx / d * L * k.s, k.fh[1] + dy / d * L * k.s];
}
const skLive = f => f.state === 'ST_ATTACK' && f.move && (f.move.dmg > 0 || f.move.sk) && f.mt > f.move.startup - 2 && f.mt <= f.move.startup + f.move.active + 2;
function skW(f, p) { const q = toWorld(f, p), k = zs(f.z); return [f.x + (q[0] - f.x) * k, f.y + (q[1] - f.y) * k]; }
const skAt = f => skW(f, skTip(f, skel(f)));
const P_ADD = o => G.parts.push(Object.assign({ vx: 0, vy: 0, g: 0 }, o));
function skFlame(x, y, n, sz = 7, vx = 0, sp = 1.2) { for (let i = 0; i < n; i++) P_ADD({ k: 'flame', x: x + rand(-6, 6), y: y + rand(-6, 6), vx: vx + rand(-sp, sp), vy: -rand(1, 3), g: -.05, life: randi(14, 24), max: 24, sz: rand(sz * .6, sz * 1.2), col: i % 3 ? '#ff8a3a' : '#ffd36e' }); }
function skSmoke(x, y, n, sz = 14, col = 'rgba(22,24,48,', vx = 0) { for (let i = 0; i < n; i++) P_ADD({ k: 'smoke', x: x + rand(-8, 8), y: y + rand(-8, 8), vx: vx + rand(-1, 1), vy: -rand(.2, 1.2), g: -.01, life: randi(18, 30), max: 30, sz: rand(sz * .7, sz * 1.2), col }); }
function skDrops(x, y, n, v = 6, up = true) { for (let i = 0; i < n; i++) { const an = up ? rand(-Math.PI * .95, -Math.PI * .05) : rand(0, Math.PI * 2), s = rand(v * .4, v); P_ADD({ k: 'drop', x, y, vx: Math.cos(an) * s, vy: Math.sin(an) * s, g: .38, life: 28, max: 28, col: i % 3 ? '#8fe6dc' : '#dff3ef', sz: rand(2.2, 4.2) }); } }
function skChips(x, y, n, dir = 0) { for (let i = 0; i < n; i++) P_ADD({ k: 'chip', x: x + rand(-10, 10), y: y + rand(-6, 6), vx: dir * rand(1, 5) + rand(-2.5, 2.5), vy: -rand(2, 7), g: .5, life: 36, max: 36, col: i % 2 ? '#c2a77a' : '#7d6a4c', sz: rand(3, 7), rot: rand(0, 6), vr: rand(-.3, .3) }); }
function skFlakes(x, y, n, sp = 3.5) { for (let i = 0; i < n; i++) P_ADD({ k: 'flake', x: x + rand(-10, 10), y: y + rand(-10, 10), vx: rand(-sp, sp), vy: rand(-sp, 1), g: .08, life: 32, max: 32, sz: rand(3, 6.5), rot: rand(0, 6), vr: rand(-.2, .2), col: i % 2 ? '#e6f9ff' : '#9fe3ff' }); }
const skGlow = (x, y, col, r, life, delay = 0) => P_ADD({ k: 'glow', x, y, r, life, max: life, col, delay });
const skRing = (x, y, col, r0, r1, life, delay = 0) => P_ADD({ k: 'ring', x, y, r0, r1, life, max: life, col, delay });
const skSpike = (x, y, h, w, col, edge, delay = 0, life = 34, lean = 0) => P_ADD({ k: 'spike', x, y, h, w, col, edge, delay, life, max: life, lean });
const skSlash = (x, y, ang, len, col, life = 14, delay = 0, w = 7) => P_ADD({ k: 'slash', x, y, ang, len, life, max: life, col, delay, w });
const skNote = (x, y, col = '#e8c45a') => P_ADD({ k: 'note', x: x + rand(-14, 14), y, vx: rand(-.8, .8), vy: -rand(1, 2.2), g: -.01, life: 40, max: 40, sz: rand(9, 13), col, rot: rand(-.3, .3), vr: 0 });
function skZig(x, y, len) { const a0 = rand(0, 6.28), pts = [[x, y]]; let px = x, py = y; for (let i = 0; i < 4; i++) { const a = a0 + rand(-.7, .7); px += Math.cos(a) * len / 4; py += Math.sin(a) * len / 4; pts.push([px, py]); } return pts; }
function skBolt(x, y, s, col, delay = 0) {
  const pts = [], x0 = x + rand(-40, 40) * s, y0 = y - 380 * s, n = 8;
  for (let i = 0; i <= n; i++) { const u = i / n; pts.push([lerp(x0, x, u) + (i && i < n ? rand(-18, 18) * s : 0), lerp(y0, y, u)]); }
  P_ADD({ k: 'bolt', x, y, pts, w: 8 * s, life: 14, max: 14, col, delay });
  skRing(x, y, col, 4, 80 * s, 14, delay); skGlow(x, y - 20, 'rgba(200,170,255,', 90 * s, 14, delay);
}
function skCrackG(x, y, dir) { const segs = []; for (let i = 0; i < 4; i++) { let px = x, py = y; const seg = [[px, py]]; for (let k = 0; k < 5; k++) { px += dir * rand(14, 30); py += rand(-5, 5); seg.push([px, py]); } segs.push(seg); } P_ADD({ k: 'crack', x, y, pts: segs, life: 50, max: 50, col: 'rgba(30,20,12,.85)' }); }
function skDim(col, a, life) { if (!G.demo) G.dim = { col, a, t: life, max: life }; }

/* ---- 武器 / 道具：画在角色自己的坐标里（x 朝前） ---- */
function skBlade(c, e, h, s, white, L, kind, hot) {
  let an = Math.atan2(h[1] - e[1], h[0] - e[0]); if (L < 0) { an += Math.PI; L = -L; }
  const saber = kind === 'saber'; L *= s;
  c.save(); c.translate(h[0], h[1]); c.rotate(an);
  c.strokeStyle = INK; c.lineWidth = 6.5 * s; line(c, [-(saber ? 14 : 8) * s, 0], [3 * s, 0]);
  c.strokeStyle = white ? '#fff' : saber ? '#34485c' : '#3a2f4a'; c.lineWidth = 3.8 * s; line(c, [-(saber ? 13 : 7) * s, 0], [2.5 * s, 0]);
  c.fillStyle = white ? '#fff' : saber ? '#c9a24a' : '#5d6a8a'; c.strokeStyle = INK; c.lineWidth = 1.8 * s; c.beginPath(); c.ellipse(5 * s, 0, 2.4 * s, (saber ? 7 : 5) * s, 0, 0, 7); c.fill(); c.stroke();
  c.beginPath();
  if (saber) { c.moveTo(7 * s, -2.6 * s); c.quadraticCurveTo(L * .55, -5.5 * s, L, -1.5 * s); c.quadraticCurveTo(L * .6, 4.2 * s, 7 * s, 3 * s); }
  else { c.moveTo(7 * s, -3 * s); c.lineTo(L * .8, -2.4 * s); c.lineTo(L, 0); c.lineTo(L * .8, 2.4 * s); c.lineTo(7 * s, 3 * s); }
  c.closePath();
  if (hot && !white) { c.shadowColor = saber ? '#9fe3ff' : '#8399de'; c.shadowBlur = 12; }
  c.fillStyle = white ? '#fff' : saber ? '#eef8fc' : '#b8c0d4'; c.fill(); c.shadowBlur = 0; c.strokeStyle = INK; c.lineWidth = 1.8 * s; c.stroke();
  if (!white) { c.strokeStyle = saber ? 'rgba(95,179,212,.85)' : 'rgba(230,235,255,.8)'; c.lineWidth = 1.1 * s; line(c, [9 * s, saber ? -.5 * s : 0], [L * .86, saber ? -2.2 * s : 0]); }
  c.restore();
}
function skBracer(c, e, h, s, white) {
  const an = Math.atan2(h[1] - e[1], h[0] - e[0]), L = Math.hypot(h[0] - e[0], h[1] - e[1]);
  c.save(); c.translate(e[0], e[1]); c.rotate(an);
  c.fillStyle = white ? '#fff' : '#8a7b63'; c.strokeStyle = INK; c.lineWidth = 2.2 * s;
  c.beginPath(); c.moveTo(L * .3, -7 * s); c.lineTo(L * .62, -8.5 * s); c.lineTo(L * .95, -7.5 * s); c.lineTo(L + 4 * s, -2 * s); c.lineTo(L + 4.5 * s, 3 * s); c.lineTo(L * .9, 8 * s); c.lineTo(L * .55, 7.5 * s); c.lineTo(L * .28, 6.5 * s); c.closePath(); c.fill(); c.stroke();
  if (!white) {
    c.strokeStyle = 'rgba(30,22,14,.7)'; c.lineWidth = 1.3 * s; c.beginPath(); c.moveTo(L * .5, -7 * s); c.lineTo(L * .58, -1 * s); c.lineTo(L * .5, 4 * s); c.moveTo(L * .78, 7 * s); c.lineTo(L * .84, 1 * s); c.stroke();
    c.strokeStyle = 'rgba(232,214,170,.55)'; c.lineWidth = 1.6 * s; line(c, [L * .36, -5 * s], [L * .9, -5.5 * s]);
  }
  c.restore();
}
function skGauntlet(c, f, e, h, s, white, front) {
  const an = Math.atan2(h[1] - e[1], h[0] - e[0]), L = Math.hypot(h[0] - e[0], h[1] - e[1]);
  c.save(); c.translate(e[0], e[1]); c.rotate(an);
  c.strokeStyle = INK; c.lineWidth = 5 * s; for (const u of [.62, .8]) line(c, [L * u, -6.5 * s], [L * u, 6.5 * s]);
  c.strokeStyle = white ? '#fff' : '#c2a33a'; c.lineWidth = 3 * s; for (const u of [.62, .8]) line(c, [L * u, -6 * s], [L * u, 6 * s]);
  c.restore();
  if (white || !(skLive(f) || (front && f.charge > 0 && G.frame % 6 < 3))) return;
  c.strokeStyle = 'rgba(217,184,255,.9)'; c.lineWidth = 1.6 * s; c.beginPath();
  for (let i = 0; i < 3; i++) { const a0 = rand(0, 6.28); let x = h[0], y = h[1]; c.moveTo(x, y); for (let j = 0; j < 3; j++) { x += Math.cos(a0 + rand(-.6, .6)) * 6 * s; y += Math.sin(a0 + rand(-.6, .6)) * 6 * s; c.lineTo(x, y); } }
  c.stroke();
}
function skBell(c, f, k, s, white) {
  const h = k.fh, swing = skLive(f) && f.move.pose === 'bell';
  const an = swing ? Math.atan2(k.fh[1] - k.fe[1], k.fh[0] - k.fe[0]) - Math.PI / 2 : Math.sin(G.frame * .11) * .22 + (f.state === 'ST_WALK' ? Math.sin(f.walkPh) * .3 : 0);
  c.save(); c.translate(h[0], h[1]); c.rotate(an);
  c.strokeStyle = INK; c.lineWidth = 2 * s; line(c, [0, 0], [0, 9 * s]);
  c.beginPath(); c.moveTo(-3 * s, 9 * s); c.quadraticCurveTo(-7 * s, 10 * s, -8 * s, 18 * s); c.quadraticCurveTo(-8.5 * s, 24 * s, -12 * s, 27 * s); c.lineTo(12 * s, 27 * s); c.quadraticCurveTo(8.5 * s, 24 * s, 8 * s, 18 * s); c.quadraticCurveTo(7 * s, 10 * s, 3 * s, 9 * s); c.closePath();
  c.fillStyle = white ? '#fff' : '#e8c45a'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2 * s; c.stroke();
  if (!white) {
    c.strokeStyle = 'rgba(120,86,20,.8)'; c.lineWidth = 1.2 * s; line(c, [-8.5 * s, 21 * s], [8.5 * s, 21 * s]);
    c.fillStyle = 'rgba(255,246,210,.7)'; c.beginPath(); c.ellipse(-3.5 * s, 16 * s, 1.6 * s, 4 * s, .2, 0, 7); c.fill();
    c.fillStyle = '#b8443a'; c.beginPath(); c.arc(0, 29 * s, 2.4 * s, 0, 7); c.fill();
  }
  c.restore();
}
function skFireFist(c, f, h, s, off) {
  const hot = skLive(f), n = hot ? 3 : 2, t = G.frame * .5 + off;
  for (let i = 0; i < n; i++) {
    const sz = (hot ? 9 : 5.5) * s * (1 + .25 * Math.sin(t + i * 2.1)), x = h[0] + (i - (n - 1) / 2) * 4 * s, y = h[1] - 3 * s;
    c.fillStyle = i % 2 ? 'rgba(255,211,110,.9)' : 'rgba(255,122,42,.85)'; c.beginPath(); c.moveTo(x, y - sz * 1.9); c.quadraticCurveTo(x + sz, y - sz * .3, x, y + sz * .5); c.quadraticCurveTo(x - sz, y - sz * .3, x, y - sz * 1.9); c.fill();
  }
}
function skWaterRing(c, f, h, s, off) {
  const r = (skLive(f) ? 15 : 11) * s, t = G.frame * .14 + off;
  c.lineWidth = 2.2 * s; c.strokeStyle = 'rgba(143,230,220,.85)'; c.beginPath(); c.ellipse(h[0], h[1], r, r * .38, t, 0, 7); c.stroke();
  c.strokeStyle = 'rgba(223,243,239,.7)'; c.lineWidth = 1.4 * s; c.beginPath(); c.ellipse(h[0], h[1], r * .75, r * .3, -t * 1.3, 0, 5); c.stroke();
  c.fillStyle = '#dff3ef'; c.beginPath(); c.arc(h[0] + Math.cos(t * 3) * r, h[1] + Math.sin(t * 3) * r * .38, 2.2 * s, 0, 7); c.fill();
}
const SK_PROP = {
  CH_JIN(c, f, k, s, front, white) { if (!white) skFireFist(c, f, front ? k.fh : k.bh, s, front ? 0 : 2); },
  CH_LAN(c, f, k, s, front, white) { if (!white) skWaterRing(c, f, front ? k.fh : k.bh, s, front ? 0 : 1.6); },
  CH_YUE(c, f, k, s, front, white) { skBracer(c, front ? k.fe : k.be, front ? k.fh : k.bh, s, white); },
  CH_YING(c, f, k, s, front, white) { skBlade(c, front ? k.fe : k.be, front ? k.fh : k.bh, s, white, front ? 34 : -26, 'dagger', front && skLive(f)); },
  CH_LING(c, f, k, s, front, white) { if (front) skBell(c, f, k, s, white); },
  CH_SHUANG(c, f, k, s, front, white) { if (front) skBlade(c, k.fe, k.fh, s, white, 74, 'saber', skLive(f)); },
  CH_LEI(c, f, k, s, front, white) { skGauntlet(c, f, front ? k.fe : k.be, front ? k.fh : k.bh, s, white, front); },
};
function skProp(c, f, k, front, white) { const P = SK_PROP[f.ch.id]; if (P) P(c, f, k, k.s, front, white); }

/* ---- 挥招轨迹 ---- */
function skRibbon(c, pts, w0, w1, fill) {
  const n = pts.length; if (n < 2) return; const L = [], R = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[Math.min(n - 1, i + 1)], o = pts[Math.max(0, i - 1)];
    const dx = q[0] - o[0], dy = q[1] - o[1], d = Math.hypot(dx, dy) || 1, w = lerp(w0, w1, i / (n - 1)) / 2;
    L.push([p[0] - dy / d * w, p[1] + dx / d * w]); R.push([p[0] + dy / d * w, p[1] - dx / d * w]);
  }
  c.fillStyle = fill; c.beginPath(); c.moveTo(L[0][0], L[0][1]);
  for (let i = 1; i < n; i++) c.lineTo(L[i][0], L[i][1]);
  for (let i = n - 1; i >= 0; i--) c.lineTo(R[i][0], R[i][1]);
  c.closePath(); c.fill();
}
function skPath(c, pts) { c.beginPath(); pts.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); }
const SK_TRAIL = {
  fire(c, s) { skRibbon(c, s, 2, 30, 'rgba(255,100,30,.45)'); skRibbon(c, s, 1, 16, 'rgba(255,190,80,.8)'); skRibbon(c, s.slice(-3), 1, 6, 'rgba(255,250,220,.95)'); },
  water(c, s) { skRibbon(c, s, 2, 26, 'rgba(70,190,195,.45)'); c.strokeStyle = 'rgba(235,255,252,.9)'; c.lineWidth = 2.5; skPath(c, s.map(q => [q[0], q[1] - 6])); c.stroke(); },
  rock(c, s) { skRibbon(c, s, 6, 34, 'rgba(95,77,54,.42)'); skRibbon(c, s, 2, 14, 'rgba(201,180,142,.6)'); },
  shadow(c, s) { skRibbon(c, s, 1, 26, 'rgba(18,20,44,.82)'); skRibbon(c, s, .5, 10, 'rgba(131,153,222,.75)'); c.strokeStyle = 'rgba(240,244,255,.95)'; c.lineWidth = 1.6; skPath(c, s); c.stroke(); },
  sound(c, s) {
    c.strokeStyle = 'rgba(232,196,90,.65)'; c.lineWidth = 2; skPath(c, s); c.stroke();
    for (let i = 1; i < s.length; i += 2) { const u = i / s.length, an = Math.atan2(s[i][1] - s[i - 1][1], s[i][0] - s[i - 1][0]); c.globalAlpha = u; c.strokeStyle = i % 4 === 1 ? '#e8c45a' : '#4fc08a'; c.lineWidth = 2.5; c.beginPath(); c.arc(s[i][0], s[i][1], 6 + u * 16, an - .9, an + .9); c.stroke(); }
  },
  frost(c, s) { skRibbon(c, s, 1, 24, 'rgba(159,227,255,.5)'); skRibbon(c, s, .5, 7, 'rgba(255,255,255,.95)'); },
  thunder(c, s) {
    const q = [s[0]];
    for (let i = 1; i < s.length; i++) { const a = s[i - 1], b = s[i], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1; for (const u of [.33, .66]) { const o = rand(-9, 9); q.push([a[0] + dx * u - dy / d * o, a[1] + dy * u + dx / d * o]); } q.push(b); }
    c.strokeStyle = 'rgba(185,140,255,.55)'; c.lineWidth = 9; skPath(c, q); c.stroke(); c.strokeStyle = '#fff6c4'; c.lineWidth = 2.5; skPath(c, q); c.stroke();
  },
};

/* ---- 新的粒子种类 ---- */
const PDRAW = {
  flame(c, p, a) {
    const s = p.sz * (.45 + a * .55), x = p.x, y = p.y;
    c.fillStyle = p.col; c.beginPath(); c.moveTo(x, y - s * 1.7); c.quadraticCurveTo(x + s * 1.05, y - s * .1, x, y + s * .8); c.quadraticCurveTo(x - s * 1.05, y - s * .1, x, y - s * 1.7); c.fill();
    if (a > .4) { c.fillStyle = 'rgba(255,246,200,.8)'; c.beginPath(); c.arc(x, y + s * .1, s * .35, 0, 7); c.fill(); }
  },
  glow(c, p, a) {
    const r = p.r * (1 + (1 - a) * .4), g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
    g.addColorStop(0, p.col + (.55 * a) + ')'); g.addColorStop(1, p.col + '0)'); c.globalAlpha = 1; c.fillStyle = g; c.fillRect(p.x - r, p.y - r, r * 2, r * 2);
  },
  smoke(c, p, a) { c.fillStyle = p.col + (a * .5) + ')'; c.beginPath(); c.arc(p.x, p.y, p.sz * (1.7 - a * .7), 0, 7); c.fill(); },
  spike(c, p) {
    const age = p.max - p.life, g = Math.min(1, age / 4) * Math.min(1, p.life / 10), h = p.h * g, w = p.w, tx = p.x + p.lean * h;
    if (h < 2) return; c.globalAlpha = 1;
    c.fillStyle = p.col; c.strokeStyle = INK; c.lineWidth = 2.4;
    c.beginPath(); c.moveTo(p.x - w, p.y); c.lineTo(tx, p.y - h); c.lineTo(p.x + w, p.y); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = p.edge; c.lineWidth = 2; line(c, [tx, p.y - h + 3], [p.x + w * .15, p.y - 2]);
  },
  vortex(c, p, a) {
    const t = p.max - p.life; c.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const r = p.r * (.55 + i * .22), rot = t * .32 + i * 2.1, y = p.y + (i - 1) * 46;
      c.strokeStyle = p.col + (a * (.8 - i * .18)) + ')'; c.lineWidth = 7 - i * 1.5;
      c.beginPath(); c.ellipse(p.x, y, r, r * .32, 0, rot, rot + 3.8); c.stroke();
    }
    c.strokeStyle = `rgba(255,255,255,${a * .7})`; c.lineWidth = 2; c.beginPath(); c.ellipse(p.x, p.y, p.r * .8, p.r * .26, 0, t * .32 + 1, t * .32 + 2.6); c.stroke();
  },
  wave(c, p, a) {
    const d = p.dir, L = p.L, h = p.h * Math.min(1, (p.max - p.life) / 6), x = p.x, y = p.y;
    c.globalAlpha = Math.min(1, a * 1.4);
    c.fillStyle = 'rgba(60,170,180,.55)'; c.beginPath(); c.moveTo(x - d * L, y);
    c.quadraticCurveTo(x - d * L * .3, y - h * .3, x - d * h * .1, y - h);
    c.quadraticCurveTo(x + d * h * .45, y - h * 1.05, x + d * h * .42, y - h * .62);
    c.quadraticCurveTo(x + d * h * .12, y - h * .78, x + d * h * .05, y - h * .45);
    c.quadraticCurveTo(x + d * h * .2, y - h * .1, x + d * L * .25, y); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(230,252,250,.9)'; c.lineWidth = 3; c.beginPath(); c.moveTo(x - d * L * .3, y - h * .3); c.quadraticCurveTo(x - d * h * .1, y - h, x + d * h * .42, y - h * .62); c.stroke();
  },
  bell(c, p, a) {
    const s = p.sz, sw = Math.sin((p.max - p.life) * .45) * .25 * a;
    c.save(); c.translate(p.x, p.y); c.rotate(sw); c.globalAlpha = Math.min(1, a * 1.3);
    c.beginPath(); c.moveTo(-s * .12, -s * .62); c.quadraticCurveTo(-s * .42, -s * .6, -s * .44, -s * .1); c.quadraticCurveTo(-s * .48, s * .35, -s * .7, s * .5); c.lineTo(s * .7, s * .5); c.quadraticCurveTo(s * .48, s * .35, s * .44, -s * .1); c.quadraticCurveTo(s * .42, -s * .6, s * .12, -s * .62); c.closePath();
    c.fillStyle = 'rgba(232,196,90,.28)'; c.fill(); c.strokeStyle = '#e8c45a'; c.lineWidth = 4; c.stroke(); c.strokeStyle = INK; c.lineWidth = 1.5; c.stroke();
    c.strokeStyle = 'rgba(255,240,190,.8)'; c.lineWidth = 2; for (const yy of [-.25, .2]) { c.beginPath(); c.moveTo(-s * .44, s * yy); c.quadraticCurveTo(0, s * (yy + .07), s * .44, s * yy); c.stroke(); }
    c.fillStyle = '#e8c45a'; c.beginPath(); c.arc(0, s * .58, s * .09, 0, 7); c.fill();
    c.restore();
  },
  spear(c, p, a) {
    const L = p.L * Math.min(1, (p.max - p.life) / 3), d = p.dir, x = p.x, y = p.y;
    c.globalAlpha = Math.min(1, a * 1.5); c.fillStyle = 'rgba(214,244,255,.92)'; c.strokeStyle = INK; c.lineWidth = 2;
    c.beginPath(); c.moveTo(x, y - 7); c.lineTo(x + d * L * .82, y - 9); c.lineTo(x + d * L, y); c.lineTo(x + d * L * .82, y + 9); c.lineTo(x, y + 7); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = '#7fd0f0'; c.lineWidth = 1.6; line(c, [x + d * 6, y], [x + d * L * .95, y]);
  },
  mtn(c, p, a) {
    const g = Math.min(1, (p.max - p.life) / 8), x = p.x, y = p.y, w = p.w, h = p.h * g;
    c.globalAlpha = Math.min(1, a * 1.2) * .78; c.fillStyle = '#5f4d36'; c.strokeStyle = INK; c.lineWidth = 3;
    c.beginPath(); c.moveTo(x - w, y); c.lineTo(x - w * .55, y - h * .55); c.lineTo(x - w * .3, y - h * .4); c.lineTo(x, y - h); c.lineTo(x + w * .28, y - h * .5); c.lineTo(x + w * .5, y - h * .68); c.lineTo(x + w, y); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = 'rgba(239,233,223,.55)'; c.beginPath(); c.moveTo(x - w * .1, y - h * .9); c.lineTo(x, y - h); c.lineTo(x + w * .1, y - h * .85); c.lineTo(x, y - h * .8); c.closePath(); c.fill();
  },
  note(c, p) {
    c.save(); c.translate(p.x, p.y); c.rotate(p.rot); const s = p.sz;
    c.fillStyle = p.col; c.strokeStyle = p.col; c.lineWidth = 2.2;
    c.beginPath(); c.ellipse(0, 0, s * .45, s * .32, -.4, 0, 7); c.fill(); line(c, [s * .4, -s * .1], [s * .4, -s * 1.3]);
    c.beginPath(); c.moveTo(s * .4, -s * 1.3); c.quadraticCurveTo(s * .9, -s * 1.0, s * .8, -s * .55); c.stroke(); c.restore();
  },
  zig(c, p, a) {
    c.lineCap = 'round'; const pts = p.pts; c.strokeStyle = p.col; c.lineWidth = 4 * a + 1; c.beginPath();
    pts.forEach((q, i) => { const j = i && i < pts.length - 1 ? rand(-6, 6) : 0; i ? c.lineTo(q[0] + j, q[1] + j) : c.moveTo(q[0], q[1]); }); c.stroke();
    c.strokeStyle = '#fff'; c.lineWidth = 1.3; c.stroke();
  },
  pillar(c, p, a) {
    const age = p.max - p.life, h = p.h * Math.min(1, age / 5), w = p.w * (.6 + .4 * Math.min(1, p.life / 12)), x = p.x, y = p.y;
    c.globalAlpha = Math.min(1, a * 1.6);
    const gr = c.createLinearGradient(x - w, 0, x + w, 0); gr.addColorStop(0, p.c2 + '0)'); gr.addColorStop(.3, p.c2 + '.7)'); gr.addColorStop(.5, p.c1); gr.addColorStop(.7, p.c2 + '.7)'); gr.addColorStop(1, p.c2 + '0)');
    c.fillStyle = gr; c.beginPath(); c.moveTo(x - w, y);
    for (let i = 0; i <= 8; i++) { const u = i / 8; c.lineTo(x - w * (1 - u * .35) + Math.sin(age * .6 + i) * 6, y - h * u); }
    for (let i = 8; i >= 0; i--) { const u = i / 8; c.lineTo(x + w * (1 - u * .35) + Math.sin(age * .6 + i + 2) * 6, y - h * u); }
    c.closePath(); c.fill();
    c.fillStyle = p.c1; for (let i = 0; i < 4; i++) { const fx = x + Math.sin(age * .5 + i * 1.7) * w * .5, fy = y - h - 10 - ((age * 4 + i * 23) % 50); c.beginPath(); c.arc(fx, fy, 6 - i, 0, 7); c.fill(); }
  },
};

/* ---- 每个角色：出招时的特效（tick）、命中追加（hit）、终结技插画底纹（motif） ----
   tick(f, m, 招式位置, 招式帧, 是否判定中, 是否判定第一帧) */
const BIG = sl => sl === 'S' || sl === 'FS' || sl === 'FIN';
const SK = {
  CH_JIN: { ghost: '#ff9a4a',
    tick(f, m, sl, t, act, first) {
      const [hx, hy] = skAt(f), F = f.face, s = f.ch.scale, g = gy(f.z);
      if ((sl === 'S' || sl === 'FIN') && t <= m.startup) { if (t === 1) skGlow(hx, hy, 'rgba(255,140,50,', 46, m.startup + 4); if (t % 2) skFlame(hx, hy, 1, 6); }
      if (act) skFlame(hx, hy, sl === 'L' ? 1 : 2, sl === 'L' ? 6 : 9, F * 1.5);
      if (sl === 'FS' && act) skFlame(f.x - F * 26 * s, f.y - rand(40, 150) * s, 2, 11, -F * 2.5, .6);
      if (!first) return;
      if (sl === 'S') { for (let i = 0; i < 14; i++) P_ADD({ k: 'flame', x: hx, y: hy + rand(-16, 16), vx: F * rand(5, 13), vy: rand(-2.4, .6), g: -.06, life: randi(16, 26), max: 26, sz: rand(8, 15), col: i % 3 ? '#ff7a2a' : '#ffd36e' }); skGlow(hx + F * 50, hy, 'rgba(255,130,40,', 80, 16); }
      else if (sl === 'H') skRing(hx, hy, 'rgba(255,150,60,.8)', 6, 46, 10);
      else if (sl === 'FIN') { const x = f.x + F * 125 * s; P_ADD({ k: 'pillar', x, y: g, w: 64, h: 420, c1: '#fff1c4', c2: 'rgba(255,110,40,', life: 44, max: 44 }); skGlow(x, g - 160, 'rgba(255,140,50,', 190, 34); for (let i = 0; i < 4; i++) skRing(x, g - 40, 'rgba(255,160,70,.8)', 10, 140 + i * 50, 18, i * 5); }
    },
    hit(a, x, y, pw, sl) { if (BIG(sl)) { skFlame(x, y, 10, 11, 0, 3.5); skGlow(x, y, 'rgba(255,140,60,', 70, 12); } },
    motif(c, t, E) {
      for (let i = 0; i < 16; i++) { const x = (i * 97 + t * 14) % (W + 160) - 80, hh = 46 + 26 * Math.sin(t * .4 + i), yb = E(x, 1); c.fillStyle = i % 2 ? 'rgba(255,211,110,.55)' : 'rgba(255,110,40,.6)'; c.beginPath(); c.moveTo(x - 24, yb); c.quadraticCurveTo(x - 10, yb - hh * .6, x, yb - hh); c.quadraticCurveTo(x + 12, yb - hh * .5, x + 24, yb); c.fill(); }
    } },
  CH_LAN: { ghost: '#8fe6dc',
    tick(f, m, sl, t, act, first) {
      const [hx, hy] = skAt(f), F = f.face, s = f.ch.scale, g = gy(f.z);
      if (act && t % 2) skDrops(hx, hy, 2, 4);
      if ((sl === 'S' || sl === 'FIN') && t === m.startup) f.spinT = m.active + (sl === 'FIN' ? 10 : 6);   // 原地旋身
      if (sl === 'FS' && act && t % 3 === 0) P_ADD({ k: 'wave', x: f.x - F * 10, y: g + 2, vx: F * 1.5, dir: F, L: 80, h: 40, life: 16, max: 16 });
      if (!first) return;
      if (sl === 'S') { P_ADD({ k: 'vortex', x: f.x, y: f.y - 95 * s, r: 110, life: m.active + 12, max: m.active + 12, col: 'rgba(143,230,220,' }); skDrops(f.x, f.y - 100 * s, 12, 7, false); }
      else if (sl === 'FS') skRing(f.x, g, 'rgba(143,230,220,.7)', 10, 90, 14);
      else if (sl === 'FIN') { P_ADD({ k: 'wave', x: f.x - F * 120, y: g + 4, vx: F * 8, dir: F, L: 260, h: 250, life: 42, max: 42 }); P_ADD({ k: 'vortex', x: f.x, y: f.y - 95 * s, r: 140, life: 40, max: 40, col: 'rgba(143,230,220,' }); skDrops(f.x + F * 120, g - 200, 26, 9, false); }
      else { skDrops(hx, hy, sl === 'L' ? 3 : 7, 5); if (sl !== 'L') skRing(hx, hy, 'rgba(143,230,220,.8)', 4, 48, 12); }
    },
    hit(a, x, y, pw, sl) { if (BIG(sl)) { skDrops(x, y, 14, 9); skRing(x, y, 'rgba(223,243,239,.9)', 6, 80, 14); } },
    motif(c, t, E) {
      for (let row = 0; row < 3; row++) { c.strokeStyle = row % 2 ? 'rgba(223,243,239,.6)' : 'rgba(143,230,220,.55)'; c.lineWidth = 6 - row; c.beginPath(); for (let x = -40; x <= W + 40; x += 10) { const y = E(x, 1) - 22 - row * 34 + Math.sin(x * .028 + t * .35 + row * 2) * 13; x === -40 ? c.moveTo(x, y) : c.lineTo(x, y); } c.stroke(); }
    } },
  CH_YUE: { ghost: '#c9b48e',
    tick(f, m, sl, t, act, first) {
      const [hx, hy] = skAt(f), F = f.face, s = f.ch.scale, g = gy(f.z);
      if ((sl === 'S' || sl === 'FIN') && t <= m.startup && t % 3 === 1) P_ADD({ k: 'chip', x: f.x + rand(-60, 60), y: g - 4, vy: -rand(1.5, 3), g: .04, life: 30, max: 30, col: '#c2a77a', sz: rand(3, 6), rot: rand(0, 6), vr: rand(-.2, .2) });   // 碎石浮起
      if (sl === 'FS' && act) { dust(f.x + F * 30, 1, g); if (t % 2) skChips(f.x + F * 50 * s, f.y - rand(40, 140) * s, 1, F); }
      if (!first) return;
      if (sl === 'S') { for (let i = 0; i < 5; i++) skSpike(f.x + F * (70 + i * 40) * s, g + 2, 46 + i * 18, 15 + i * 2.5, '#8a7b63', '#d8c49a', i * 2, 30, F * rand(-.1, .25)); skCrackG(f.x + F * 40, g, F); dust(f.x + F * 60, 10, g); }
      else if (sl === 'FS') skRing(f.x + F * 40, f.y - 100 * s, 'rgba(201,180,142,.8)', 20, 110, 12);
      else if (sl === 'FIN') { const x = f.x + F * 140 * s; P_ADD({ k: 'mtn', x: x + F * 40, y: g + 2, w: 260, h: 300, life: 50, max: 50 }); for (let i = -3; i <= 3; i++) if (i) skSpike(x + i * 34, g + 2, 90 + (3 - Math.abs(i)) * 30, 18, '#8a7b63', '#d8c49a', Math.abs(i) * 2, 40, i * .08); skCrackG(x, g, 1); skCrackG(x, g, -1); dust(x, 16, g); skDim('rgba(40,26,10,', .3, 44); }
      else skChips(hx, hy, 4, F);
    },
    hit(a, x, y, pw, sl) { if (BIG(sl)) { skChips(x, y, 10, a.face); dust(x, 6, y + 40); } },
    motif(c, t, E) {
      const k = Math.min(1, t / 8); c.fillStyle = 'rgba(40,30,18,.5)'; c.strokeStyle = 'rgba(13,10,9,.7)'; c.lineWidth = 3; c.beginPath(); c.moveTo(-40, E(-40, 1));
      for (let i = 0; i <= 14; i++) { const x = -40 + i * (W + 80) / 14, pk = ((i % 2 ? 50 : 105) + 20 * Math.sin(i * 1.7)) * k; c.lineTo(x, E(x, 1) - pk); }
      c.lineTo(W + 40, E(W + 40, 1)); c.closePath(); c.fill(); c.stroke();
    } },
  CH_YING: { ghost: '#1b2140',
    tick(f, m, sl, t, act, first) {
      const [hx, hy] = skAt(f), F = f.face, s = f.ch.scale;
      if (act) skSmoke(hx, hy, 1, 9);
      if (sl === 'FS' && act) skSmoke(f.x - F * 20, f.y - rand(30, 150) * s, 2, 16, 'rgba(22,24,48,', -F);
      if (sl === 'BS' && (t === 1 || t === m.startup + 1)) skSmoke(f.x, f.y - 90 * s, 9, 22);
      if (sl === 'BS' && t > 1 && t <= m.startup + m.active + 6 && t % 2 === 0) skSmoke(f.x + F * 26, f.y - rand(40, 150) * s, 1, 14, 'rgba(22,24,48,', F * 1.5);   // v4.4：后跃沿路留烟
      if (sl === 'FIN' && t === 1) skDim('rgba(6,8,22,', .6, 54);
      if (!first) return;
      if (sl === 'L') skSlash(hx, hy, 0, 110, 'rgba(240,244,255,.95)', 8, 0, 3);
      else if (sl === 'S') { const x = f.x + F * 100 * s, y = f.y - 118 * s; for (const an of [.72, -.72]) { skSlash(x, y, an, 210, 'rgba(24,28,58,.85)', 16, 0, 16); skSlash(x, y, an, 200, 'rgba(230,236,255,.95)', 14, 1, 4); } }
      else if (sl === 'FS') skSlash(f.x + F * 40, f.y - 112 * s, 0, 240, 'rgba(230,236,255,.9)', 12, 2, 4);
      else if (sl === 'FIN') { const x = f.x + F * 110 * s, y = f.y - 115 * s; for (let i = 0; i < 7; i++) { const an = rand(0, Math.PI); skSlash(x + rand(-30, 30), y + rand(-50, 50), an, 240, 'rgba(24,28,58,.85)', 14, i * 3, 14); skSlash(x + rand(-30, 30), y + rand(-50, 50), an, 230, 'rgba(240,244,255,.95)', 12, i * 3 + 1, 3.5); } for (const an of [.75, -.75]) skSlash(x, y, an, 360, 'rgba(240,244,255,1)', 18, 24, 7); }
      else if (sl === 'BS') { const sh = skW(f, skel(f).sh); wpArc(sh[0], sh[1], 118 * s, -2.0, .9, F, 'rgba(24,28,58,.75)', 'rgba(230,236,255,.95)', 26 * s, 13); skSlash(hx, hy, F > 0 ? .55 : -.55, 150, 'rgba(240,244,255,.95)', 10, 1, 3); }   // v4.4：退影斩 = 后跃中从背后上方回斩到身前
      else skSlash(hx, hy, F > 0 ? -.5 : .5, 130, 'rgba(131,153,222,.9)', 10, 0, 6);
    },
    hit(a, x, y, pw, sl) { if (BIG(sl)) { skSmoke(x, y, 6, 18); for (const an of [.8, -.8]) skSlash(x, y, an, 120, 'rgba(240,244,255,.95)', 10, 0, 3); } },
    motif(c, t, E) {
      c.lineCap = 'round';
      for (let i = 0; i < 9; i++) { const x = ((i * 157 + t * 40) % (W + 300)) - 150, y = E(x, 0) + 30 + (i * 41) % 90; c.strokeStyle = 'rgba(18,20,44,.6)'; c.lineWidth = 12; line(c, [x - 90, y + 30], [x + 90, y - 30]); c.strokeStyle = 'rgba(240,244,255,.75)'; c.lineWidth = 2.5; line(c, [x - 86, y + 28], [x + 86, y - 28]); }
    } },
  CH_LING: { ghost: '#e8c45a',
    tick(f, m, sl, t, act, first) {
      const [hx, hy] = skAt(f), F = f.face, s = f.ch.scale, g = gy(f.z);
      if ((sl === 'S' || sl === 'FIN') && t <= m.startup && t % 4 === 1) skNote(hx, hy);
      if (act && t % 2) skRing(hx, hy, 'rgba(232,196,90,.75)', 3, 30, 10);
      if (sl === 'FS' && act && t % 3 === 0) { skRing(f.x, f.y - 6, 'rgba(232,196,90,.7)', 6, 50, 12); skNote(f.x - F * 20, f.y - 80 * s, '#4fc08a'); }
      if (!first) return;
      if (sl === 'S') { P_ADD({ k: 'bell', x: hx + F * 40, y: hy - 40, sz: 80, life: 32, max: 32 }); for (let i = 0; i < 3; i++) { skRing(hx + F * 40, hy - 20, i % 2 ? 'rgba(79,192,138,.8)' : 'rgba(232,196,90,.85)', 10, 190 + i * 30, 18, i * 5); skNote(hx, hy - 20); } }
      else if (sl === 'FIN') { const x = f.x + F * 130 * s; P_ADD({ k: 'bell', x, y: g - 330, vy: 9, g: -.3, sz: 170, life: 52, max: 52 }); for (let i = 0; i < 5; i++) skRing(x, g - 120, i % 2 ? 'rgba(79,192,138,.8)' : 'rgba(232,196,90,.9)', 20, 260 + i * 50, 22, 8 + i * 6); for (let i = 0; i < 6; i++) skNote(x + rand(-120, 120), g - rand(100, 250)); skDim('rgba(40,30,8,', .35, 50); }
      else if (sl !== 'FS') skRing(hx, hy, 'rgba(232,196,90,.85)', 4, 44, 12);
    },
    hit(a, x, y, pw, sl) { if (BIG(sl)) { skRing(x, y, 'rgba(232,196,90,.9)', 6, 90, 14); skRing(x, y, 'rgba(79,192,138,.8)', 4, 60, 12, 3); skNote(x, y - 20); } },
    motif(c, t, E) {
      for (let i = 0; i < 6; i++) { const cx = 160 + i * 210, cy = E(cx, 0) + 78, r = ((t * 5 + i * 30) % 120) + 10; c.strokeStyle = `rgba(232,196,90,${.6 * (1 - r / 130)})`; c.lineWidth = 4; c.beginPath(); c.arc(cx, cy, r, 0, 7); c.stroke(); }
    } },
  CH_SHUANG: { ghost: '#bfe9ff',
    tick(f, m, sl, t, act, first) {
      const [hx, hy] = skAt(f), F = f.face, s = f.ch.scale, g = gy(f.z);
      if (act) { if (t % 2) skFlakes(hx, hy, 1, 1.5); P_ADD({ k: 'dust', x: hx, y: hy, vx: rand(-.6, .6), vy: rand(-.6, .3), life: 20, max: 20, col: 'rgba(214,244,255,', sz: rand(4, 8) }); }
      if (sl === 'FIN' && t === 1) skDim('rgba(150,205,232,', .28, 52);
      if (!first) return;
      if (sl === 'L') { const x = f.x + F * 75 * s, y = f.y - 112 * s, an = Math.atan2(1, F); skSlash(x, y, an, 180, 'rgba(159,227,255,.7)', 10, 0, 12); skSlash(x, y, an, 170, 'rgba(255,255,255,.95)', 9, 0, 3); }
      else if (sl === 'S') { for (let i = 0; i < 4; i++) skSpike(f.x + F * (60 + i * 36) * s, g + 2, 54 + i * 22, 13 + i * 2, 'rgba(200,238,252,.95)', '#ffffff', i * 2, 32, F * .12); skSlash(f.x + F * 70 * s, f.y - 140 * s, Math.atan2(-1.4, F), 200, 'rgba(255,255,255,.95)', 10, 0, 4); skFlakes(f.x + F * 100, g - 60, 10, 4); }
      else if (sl === 'FS') { P_ADD({ k: 'spear', x: hx, y: hy, vx: F * 1.5, dir: F, L: 150, life: 16, max: 16 }); for (let i = 0; i < 6; i++) P_ADD({ k: 'dust', x: f.x + F * i * 26, y: g - 2, vx: 0, vy: -.2, life: 34, max: 34, col: 'rgba(220,246,255,', sz: rand(6, 10) }); }
      else if (sl === 'FIN') { const x = f.x + F * 130 * s; for (let i = 0; i < 8; i++) { const ox = (i - 3.5) * 26; skSpike(x + ox, g + 2, 120 + (4 - Math.abs(i - 3.5)) * 40, 16, 'rgba(200,238,252,.95)', '#ffffff', Math.round(Math.abs(i - 3.5) * 2), 46, ox * -.004); } skFlakes(x, g - 150, 24, 6); skRing(x, g - 120, 'rgba(230,249,255,.9)', 20, 300, 26, 10); }
      else skFlakes(hx, hy, 6, 4);
    },
    hit(a, x, y, pw, sl) { if (BIG(sl)) { skFlakes(x, y, 12, 5); for (let i = 0; i < 3; i++) skSpike(x + rand(-20, 20), y + 30, rand(26, 44), 6, 'rgba(214,244,255,.95)', '#fff', 0, 18, rand(-.4, .4)); } },
    motif(c, t, E) {
      c.strokeStyle = 'rgba(240,252,255,.75)'; c.lineWidth = 2.2;
      for (let i = 0; i < 18; i++) { const x = ((i * 83 + t * 9) % (W + 100)) - 50, y = E(x, 0) + 20 + ((i * 53 + t * 3) % 120), r = 6 + (i % 3) * 3; c.save(); c.translate(x, y); c.rotate(t * .05 + i); c.beginPath(); for (let k = 0; k < 3; k++) { const an = k * Math.PI / 3; c.moveTo(-Math.cos(an) * r, -Math.sin(an) * r); c.lineTo(Math.cos(an) * r, Math.sin(an) * r); } c.stroke(); c.restore(); }
    } },
  CH_LEI: { ghost: '#d9b8ff',
    tick(f, m, sl, t, act, first) {
      const [hx, hy] = skAt(f), F = f.face, s = f.ch.scale, g = gy(f.z);
      if ((sl === 'S' || sl === 'FIN') && t <= m.startup && t % 2) spark(hx, hy, '#ffe066', 1, 4);
      if (act) P_ADD({ k: 'zig', x: hx, y: hy, pts: skZig(hx, hy, 34), life: 5, max: 5, col: '#b98cff' });
      if (sl === 'FS' && act) { const y = f.y - 100 * s; P_ADD({ k: 'zig', x: f.x, y, pts: [[f.x - F * 110, y + rand(-20, 20)], [f.x - F * 75, y + rand(-20, 20)], [f.x - F * 40, y + rand(-20, 20)], [f.x, y]], life: 6, max: 6, col: '#d9b8ff' }); if (t % 2) spark(f.x, g - 4, '#ffe066', 2, 4); }
      if (sl === 'FIN' && t === 1) skDim('rgba(30,10,50,', .5, 56);
      if (!first) return;
      if (sl === 'S') { const x = f.x + F * 135 * s; skBolt(x, g - 10, 1.2, '#d9b8ff'); skBolt(x + rand(-20, 20), g - 10, .8, '#ffe066', 3); }
      else if (sl === 'FS') skRing(f.x, f.y - 100 * s, 'rgba(217,184,255,.8)', 10, 90, 10);
      else if (sl === 'FIN') { const x = f.x + F * 130 * s; for (let i = 0; i < 5; i++) skBolt(x + rand(-90, 90), g - 6, .9 + rand(0, .4), i % 2 ? '#ffe066' : '#d9b8ff', i * 5); skBolt(x, g - 6, 1.8, '#ffffff', 26); }
      else for (let i = 0; i < 3; i++) P_ADD({ k: 'zig', x: hx, y: hy, pts: skZig(hx, hy, 46), life: 7, max: 7, col: '#ffe066' });
    },
    hit(a, x, y, pw, sl) { if (BIG(sl)) { for (let i = 0; i < 4; i++) P_ADD({ k: 'zig', x, y, pts: skZig(x, y, 70), life: 8, max: 8, col: i % 2 ? '#ffe066' : '#d9b8ff' }); skGlow(x, y, 'rgba(200,170,255,', 80, 10); } },
    motif(c, t, E) {
      c.lineCap = 'round';
      for (let i = 0; i < 5; i++) { if ((t + i * 3) % 9 > 5) continue; let x = 120 + i * 260 + rand(-30, 30), y = E(x, 0); const pts = [[x, y]]; while (y < E(x, 1)) { x += rand(-26, 26); y += rand(18, 34); pts.push([x, y]); } c.strokeStyle = 'rgba(217,184,255,.7)'; c.lineWidth = 7; skPath(c, pts); c.stroke(); c.strokeStyle = '#fff6c4'; c.lineWidth = 2; skPath(c, pts); c.stroke(); }
    } },
};
function skTick(f) { const m = f.move, S = SK[f.ch.id]; if (m && m.sk) { skCastFx(f, m, f.mt); return; } if (!m || !S || !S.tick) return; const t = f.mt, act = m.dmg > 0 && t > m.startup && t <= m.startup + m.active; S.tick(f, m, m.slot, t, act, act && t === m.startup + 1); }
function skHit(a, x, y, pw) { const S = SK[a.ch.id]; if (S && S.hit) S.hit(a, x, y, pw, a.move && a.move.slot); }
function drawDim(c) {
  const d = G.dim; if (!d) return; const k = Math.min(1, (d.max - d.t) / 8, d.t / 14);
  c.save(); c.setTransform(renderScale, 0, 0, renderScale, 0, 0); c.fillStyle = d.col + (d.a * k) + ')'; c.fillRect(0, 0, W, H); c.restore();
}
/* 终结技插画：角色色带 + 专属底纹 + 名字（只在出终结技时闪一下） */
function drawCutin(c) {
  const q = G.cutin; if (!q) return;
  const f = q.f, ch = f.ch, S = SK[ch.id] || {}, t = q.t;
  const ain = Math.min(1, t / 6), e = 1 - Math.pow(1 - ain, 3), aout = Math.min(1, (q.life - t) / 10);
  const y0 = 236, h = 158, dx = (1 - e) * W * .7 * (f.face > 0 ? -1 : 1);
  const E = (x, b) => y0 + (b ? h : 0) + 30 - 60 * (x + 40) / (W + 80);
  c.save(); c.globalAlpha = aout; c.translate(dx, 0);
  c.beginPath(); c.moveTo(-40, E(-40, 0)); c.lineTo(W + 40, E(W + 40, 0)); c.lineTo(W + 40, E(W + 40, 1)); c.lineTo(-40, E(-40, 1)); c.closePath();
  const gr = c.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, ch.dark); gr.addColorStop(.45, f.col); gr.addColorStop(1, ch.dark);
  c.fillStyle = gr; c.fill();
  c.save(); c.clip();
  c.strokeStyle = 'rgba(255,255,255,.16)'; c.lineWidth = 2;
  for (let i = 0; i < 22; i++) { const y = y0 - 40 + (i * 37) % (h + 80), x = ((i * 211 + t * 60 * (f.face > 0 ? 1 : -1)) % (W + 400) + W + 400) % (W + 400) - 200; line(c, [x, y], [x + 160, y - 8]); }
  if (S.motif) S.motif(c, t, E);
  c.fillStyle = 'rgba(13,10,9,.35)'; c.fillRect(-40, y0 - 60, W + 80, 12);
  c.restore();
  c.strokeStyle = INK; c.lineWidth = 7; line(c, [-40, E(-40, 0)], [W + 40, E(W + 40, 0)]); line(c, [-40, E(-40, 1)], [W + 40, E(W + 40, 1)]);
  c.strokeStyle = 'rgba(239,233,223,.7)'; c.lineWidth = 2; line(c, [-40, E(-40, 0) + 7], [W + 40, E(W + 40, 0) + 7]); line(c, [-40, E(-40, 1) - 7], [W + 40, E(W + 40, 1) - 7]);
  const sc = 1 + (1 - e) * .4, mx = 760;
  c.save(); c.translate(230, E(230, 0) + h / 2); c.scale(sc, sc); txt(c, ch.name, 0, 4, 150, FB, BONE, 'center', 12); c.restore();
  txt(c, q.m ? q.m.name : '', mx, E(mx, 0) + h / 2 - 12, 84, FB, BONE, 'center', 9);
  txt(c, `${ch.title} · 奥义`, mx, E(mx, 0) + h / 2 + 50, 24, FU, 'rgba(239,233,223,.88)', 'center', 4, 600);
  c.restore();
}
