/* ---------- 弦自己的画面：弓、月矢、月影阵、奥义（不再借铃） ---------- */
Object.assign(POSES, {
  xIdle: P_(.04, 0, .34, -.02, -.3, -.12, 1.18, 1.52, .28, 1.55), xReload: P_(.12, .08, .7, -.3, -.45, -.6, .8, 1.3, 3.05, 3.95),
  xPokeW: P_(-.06, 0, .42, 0, -.38, -.18, .35, 1.9, .5, 1.6), xPoke: P_(.3, -.05, .62, .08, -.5, -.25, 1.6, 1.62, .1, 1.2),
  xBackW: P_(.18, 0, .6, -.1, -.45, -.3, .2, .55, -.2, .9), xBack: P_(-.05, -.08, .5, 0, -.4, -.2, 2.05, 2.45, .4, 1.6),
  xFlipW: P_(.34, .1, .95, -.32, -.25, -.55, .15, .35, -.35, .2), xFlip: P_(-.18, -.18, .28, .05, -.34, -.2, 2.75, 3.0, 2.2, 2.5),
  xSlamW: P_(-.22, -.05, .48, -.02, -.42, -.18, 3.0, 3.55, 2.8, 3.4), xSlam: P_(.46, .1, .95, .08, -.75, -.22, 1.15, .95, 1.0, .85),
  xDrawW: P_(-.04, 0, .45, .02, -.45, -.2, 1.58, 1.58, 1.35, 2.85), xDraw: P_(.02, -.03, .45, .02, -.45, -.2, 1.58, 1.58, -.55, .3),
  xSweepW: P_(-.15, 0, .5, -.05, -.45, -.2, -.9, -.3, .9, 2.0), xSweep: P_(.24, 0, .75, .1, -.6, -.3, 1.75, 1.8, -.4, .2),
  xTrap: P_(.3, .1, .9, -.3, -.3, -.55, 1.0, .7, 2.5, 2.8),
  xFinW: P_(-.18, -.2, .55, -.05, -.45, -.25, 2.45, 2.45, 2.1, 3.4), xFin: P_(-.28, -.25, .5, 0, -.42, -.22, 2.5, 2.5, -.2, .7),
});
{ const c = CHAR.CH_XIAN, m = c.moves;
  c.poseSet = { ...POSES, idle: POSES.xIdle, guard: POSES.xIdle };
  Object.assign(m.S, { wpose: 'xDrawW' }); Object.assign(m.FS, { wpose: 'xSweepW' }); Object.assign(m.BS, { wpose: 'xDrawW', seal: true }); m.FIN.wpose = 'xFinW'; }
/* 弓：握在前手，弓弦在拉弓时扣到后手 */
function xianBow(c, f, k, s, white) {
  const [x, y] = k.fh, drawing = f.move && (f.move.slot === 'S' || f.move.slot === 'FIN') && f.state === 'ST_ATTACK' && f.mt <= f.move.startup;
  const an = Math.atan2(k.fh[1] - k.fe[1], k.fh[0] - k.fe[0]) * .5;
  c.save(); c.translate(x, y); c.rotate(an);
  const tip = 54 * s;
  c.strokeStyle = INK; c.lineWidth = 7 * s; c.beginPath(); c.moveTo(-6 * s, -tip); c.quadraticCurveTo(22 * s, 0, -6 * s, tip); c.stroke();
  c.strokeStyle = white ? '#fff' : (f.alt ? '#c47a8a' : '#a9b8e8'); c.lineWidth = 4 * s; c.stroke();
  if (!white) {
    c.strokeStyle = '#f2e8c8'; c.lineWidth = 1.3 * s;
    const pull = drawing ? [k.bh[0] - x, k.bh[1] - y] : [-6 * s, 0], cs = Math.cos(-an), sn = Math.sin(-an), q = drawing ? [pull[0] * cs - pull[1] * sn, pull[0] * sn + pull[1] * cs] : pull;
    c.beginPath(); c.moveTo(-6 * s, -tip); c.lineTo(q[0], q[1]); c.lineTo(-6 * s, tip); c.stroke();
    if (drawing) { c.strokeStyle = '#fdf6da'; c.lineWidth = 3 * s; line(c, [q[0], q[1]], [q[0] + 58 * s, q[1]]); }
    c.fillStyle = '#e9c46a'; for (const u of [-1, 1]) { c.beginPath(); c.arc(-6 * s, u * tip, 3 * s, 0, 7); c.fill(); }
  }
  c.restore();
}
SK_PROP.CH_XIAN = (c, f, k, s, front, white) => {
  if (front) xianBow(c, f, k, s, white);
  else if (!white) {   // 背上的箭袋
    c.save(); c.translate(k.sh[0] - 12 * s, k.sh[1] + 4 * s); c.rotate(-.5);
    c.fillStyle = '#3d4a7a'; c.strokeStyle = INK; c.lineWidth = 2 * s; c.fillRect(-6 * s, -6 * s, 12 * s, 34 * s); c.strokeRect(-6 * s, -6 * s, 12 * s, 34 * s);
    c.strokeStyle = '#f2e8c8'; c.lineWidth = 2 * s; for (let i = 0; i < Math.min(6, f.arrows ?? 6); i++) line(c, [(-5 + i * 2) * s, -6 * s], [(-7 + i * 2.6) * s, -20 * s]);
    c.restore();
  }
};
SK.CH_XIAN = { ghost: '#c3cdf2',
  tick(f, m, sl, t, act, first) {
    if (!first) return;
    const F = f.face, s = f.ch.scale, sh = skW(f, skel(f).sh), g = gy(f.z);
    if (sl === 'L' || sl === 'L2') skSlash(sh[0] + F * 70 * s, sh[1] + (sl === 'L' ? 20 : -4) * s, sl === 'L' ? 0 : -.7 * F, 90, 'rgba(232,236,255,.9)', 9, 0, 4);
    else if (sl === 'L3') wpArc(sh[0], sh[1], 108 * s, 1.15, -1.55, F, 'rgba(143,159,224,.55)', 'rgba(244,246,255,.95)', 16 * s);
    else if (sl === 'H') { wpArc(sh[0], sh[1], 130 * s, -1.7, .9, F, 'rgba(143,159,224,.5)', 'rgba(244,246,255,.95)', 20 * s); dust(f.x + F * 130 * s, 8, g); shake(6); }
    else if (sl === 'FS') { wpArc(sh[0], sh[1] + 20 * s, 140 * s, -2.2, .4, F, 'rgba(143,159,224,.55)', 'rgba(244,246,255,.95)', 26 * s); }
    else if (sl === 'FIN') skDim('rgba(14,20,48,', .45, 50);
  },
  hit(a, x, y, pw, sl) { if (sl === 'H' || sl === 'FS' || sl === 'FIN' || sl === 'S') { skRing(x, y, 'rgba(232,236,255,.9)', 6, 74, 12); for (let i = 0; i < 4; i++) skSlash(x, y, i * .8, 60, 'rgba(255,233,168,.85)', 10, i, 2); } },
  motif(c, t, E) {   // 一轮满月与箭雨
    c.fillStyle = 'rgba(244,246,255,.82)'; c.beginPath(); c.arc(W * .78, E(W * .78, 0) + 80, 70 * Math.min(1, t / 10), 0, 7); c.fill();
    c.strokeStyle = 'rgba(244,246,255,.7)'; c.lineWidth = 3; for (let i = 0; i < 18; i++) { const x = (i * 89 + t * 26) % (W + 200) - 100, y = E(x, 0) + 30 + (i * 41) % 130; line(c, [x, y], [x - 46, y + 22]); }
  } };
NJ_CAST.CH_XIAN = (f, hx, hy) => { skRing(hx, hy, 'rgba(232,236,255,.9)', 6, 60, 12); spark(hx, hy, '#ffe9a8', 8, 6); };
NJ_DRAW.CH_XIAN.proj = (c, e, A, t) => {
  const d = Math.sign(e.vx) || 1, big = e.hm && e.hm.moon;
  c.translate(e.x, e.y); c.scale(d, 1); c.globalAlpha = A; c.lineCap = 'round';
  c.strokeStyle = big ? 'rgba(255,233,168,.55)' : 'rgba(201,211,255,.4)'; c.lineWidth = big ? 14 : 7; line(c, [-110, 0], [-14, 0]);
  c.strokeStyle = INK; c.lineWidth = 5; line(c, [-38, 0], [14, 0]); c.strokeStyle = '#fdf6da'; c.lineWidth = 2.6; line(c, [-38, 0], [14, 0]);
  c.fillStyle = big ? '#ffe9a8' : '#e8ecff'; c.strokeStyle = INK; c.lineWidth = 1.6; c.beginPath(); c.moveTo(26, 0); c.lineTo(10, -7); c.lineTo(14, 0); c.lineTo(10, 7); c.closePath(); c.fill(); c.stroke();
  if (big) { c.strokeStyle = 'rgba(255,233,168,.9)'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 24 + Math.sin(t * .6) * 3, -1.1, 1.1); c.stroke(); }
};
NJ_DRAW.CH_XIAN.trap = (c, e, A, t) => {   // v4.4 重画：地上的月光法阵（布阵时外圈逐渐画满，生效后内圈转、光点往上飘）
  const x = e.x, y = e.y, r = e.r, ry = r * .3, arm = clamp(t / Math.max(1, e.arm), 0, 1), on = t > e.arm, k = A * clamp((e.life - t) / 18, 0, 1), pulse = .5 + .5 * Math.sin(t * .16);
  c.save(); c.translate(x, y); c.lineCap = 'round';
  c.save(); c.scale(1, .3); const g = c.createRadialGradient(0, 0, 0, 0, 0, r * 1.2);
  g.addColorStop(0, `rgba(244,246,255,${(.3 + .12 * pulse) * k * arm})`); g.addColorStop(.55, `rgba(143,159,224,${.24 * k * arm})`); g.addColorStop(1, 'rgba(143,159,224,0)');
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, r * 1.2, 0, 7); c.fill(); c.restore();
  c.globalAlpha = k; c.strokeStyle = 'rgba(13,10,9,.45)'; c.lineWidth = 6; c.beginPath(); c.ellipse(0, 1, r, ry, 0, 0, 7); c.stroke();
  c.strokeStyle = '#dfe5ff'; c.lineWidth = 3; c.beginPath(); c.ellipse(0, 0, r, ry, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * arm); c.stroke();
  if (on) {
    c.strokeStyle = `rgba(255,233,168,${.65 + .3 * pulse})`; c.lineWidth = 2; c.setLineDash([9, 7]); c.lineDashOffset = -t * .9;
    c.beginPath(); c.ellipse(0, 0, r * .66, ry * .66, 0, 0, 7); c.stroke(); c.setLineDash([]);
    c.strokeStyle = 'rgba(223,229,255,.85)'; c.lineWidth = 2;
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + t * .015, ca = Math.cos(a), sa = Math.sin(a); line(c, [ca * r * .74, sa * ry * .74], [ca * r * .92, sa * ry * .92]); }
    for (let i = 0; i < 6; i++) { const u = ((t * 1.3 + i * 23) % 64) / 64, px = Math.cos(i * 1.7 + 1) * r * .62, py = Math.sin(i * 2.3) * ry * .6 - u * 80; c.globalAlpha = k * (1 - u) * .9; c.fillStyle = i % 2 ? '#fff6d6' : '#dfe5ff'; c.beginPath(); c.arc(px, py, 2.4, 0, 7); c.fill(); }
    c.globalAlpha = k;
  }
  const my = -16 - (on ? Math.sin(t * .1) * 4 : 0), mg = c.createRadialGradient(0, my, 0, 0, my, 26);
  mg.addColorStop(0, `rgba(255,246,214,${.5 * k * arm})`); mg.addColorStop(1, 'rgba(255,246,214,0)'); c.fillStyle = mg; c.beginPath(); c.arc(0, my, 26, 0, 7); c.fill();
  c.globalAlpha = k * (.4 + .6 * arm); c.fillStyle = 'rgba(244,246,255,.95)'; c.strokeStyle = 'rgba(13,10,9,.55)'; c.lineWidth = 1.5;
  c.beginPath(); c.arc(0, my, 12, -.55, Math.PI + .55); c.arc(0, my - 6, 10, Math.PI + .25, -.25, true); c.closePath(); c.fill(); c.stroke();
  c.restore();
};
/* 满月：月轮升起，六支箭齐落 */
NJ_ULT.CH_XIAN = (c, q, t, X, cy, G0) => {
  const out = clamp((q.dur - t) / 10, 0, 1), up = clamp((t - 8) / 30, 0, 1);
  c.globalAlpha = out; c.fillStyle = 'rgba(244,246,255,.9)'; c.beginPath(); c.arc(X, cy - 120 - up * 180, 30 + up * 60, 0, 7); c.fill();
  c.strokeStyle = 'rgba(201,211,255,.8)'; c.lineWidth = 3; c.beginPath(); c.arc(X, cy - 120 - up * 180, 46 + up * 76, 0, 7); c.stroke();
  for (let i = 0; i < 6; i++) {
    const u = clamp((t - 34 - i * 3) / 8, 0, 1); if (!u) continue;
    const sx = X + (i - 2.5) * 130, sy = G0 - 470, ex = X + (i - 2.5) * 12, ey = cy + 20, px = lerp(sx, ex, u), py = lerp(sy, ey, u);
    c.strokeStyle = INK; c.lineWidth = 8; line(c, [lerp(sx, ex, Math.max(0, u - .35)), lerp(sy, ey, Math.max(0, u - .35))], [px, py]);
    c.strokeStyle = '#ffe9a8'; c.lineWidth = 4; line(c, [lerp(sx, ex, Math.max(0, u - .35)), lerp(sy, ey, Math.max(0, u - .35))], [px, py]);
  }
  if (t >= 54) { const v = Math.min(1, (t - 54) / 8); c.globalAlpha = out; njEll(c, X, cy, 40 + 170 * v, 40 + 120 * v, null, '#f4f6ff', 9 * (1 - v) + 2); njText(c, '弦', X, cy - 40, 130, BONE); }
  c.globalAlpha = 1;
};
CH_FX.CH_XIAN = 'moon';

