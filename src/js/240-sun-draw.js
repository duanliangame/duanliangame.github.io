/* ---------- 隼自己的画面：姿势、羽刃、风刃、特效、奥义（不再借影） ---------- */
Object.assign(POSES, {
  sIdle: P_(.2, -.08, .55, -.12, -.4, -.3, .55, 1.25, -.8, -.25), sJabW: P_(.05, 0, .5, -.1, -.4, -.3, .3, 1.9, -.6, 0), sJab: P_(.32, -.08, .75, .1, -.55, -.3, 1.55, 1.6, -.9, -.5),
  sBackJabW: P_(.15, 0, .55, -.1, -.45, -.3, 1.2, 1.8, -.4, .3), sBackJab: P_(.1, -.05, .6, 0, -.45, -.3, .2, .8, 1.5, 2.2),
  sSpinW: P_(.3, .1, 1, -.3, -.3, -.5, .2, .5, -.3, .2), sSpin: P_(-.15, -.1, .25, .05, -.35, -.2, 2.7, 3, 2.2, 2.6),
  sFlipW: P_(-.2, 0, 1, -.6, -.1, -.1, .6, 1.4, -.6, -.2), sFlip: P_(-.5, .15, 2.2, 2.4, -.1, -.15, .3, .9, -1.1, -.6),
  sThrowW: P_(-.1, 0, .45, 0, -.45, -.25, -.8, -.4, .4, 1.2), sThrow: P_(.3, -.05, .7, .05, -.5, -.3, 1.65, 1.62, -.7, -.4),
  sRise: P_(.1, -.1, .9, -.2, -.1, -.8, -.3, .2, -.9, -.6), sApex: P_(.15, -.1, 1.2, -.4, .4, -1, .8, 1.4, -1, -.4), sFall: P_(.05, 0, .5, 0, -.4, -.5, 1.9, 2.4, -2, -2.4),
  sLand: P_(.4, .1, 1.3, -.4, -.5, -1, .9, 1, -.6, -.2),
  sPeckW: P_(.1, -.1, .9, -.3, .2, -.9, 2.4, 2.9, 2.1, 2.7), sPeck: P_(.5, .15, .9, -.2, .1, -.9, .9, .6, .7, .4),
  sDiveW: P_(.3, -.1, 1.4, -.6, .6, -.8, -.8, -.4, -1.2, -.8), sDive: P_(.7, -.4, .95, .95, -.4, -1.4, -1, -.8, -1.6, -1.4),
  sLeapW: P_(.35, .05, 1.2, -.6, -.3, -1, .2, .6, -.6, -.2), sLeap: P_(0, -.1, .9, -.6, .3, -1.2, 2.6, 2.9, -2.4, -2.8),
  sFinW: P_(-.2, -.15, .6, -.1, -.5, -.3, 2.8, 3, -2.8, -3), sFin: P_(.55, .05, 1.1, .2, -.8, -.6, 1.7, 1.5, 1.4, 1.2),
});
{ const c = CHAR.CH_SUN, m = c.moves;
  c.poseSet = { ...POSES, idle: POSES.sIdle, guard: POSES.sIdle, rise: POSES.sRise, apex: POSES.sApex, fall: POSES.sFall, land: POSES.sLand };
  Object.assign(m.S, { wpose: 'sThrowW', seal: true }); m.AS.wpose = 'sThrowW'; m.AS.name = '坠风刃'; m.FIN.wpose = 'sFinW'; }
/* 羽刃：上缘顺滑、下缘开叉，像一根翎羽 */
function sunBlade(c, e, h, s, white, len, hot) {
  c.save(); c.translate(h[0], h[1]); c.rotate(wpAng(e, h)); const L = len * s;
  c.strokeStyle = INK; c.lineWidth = 6 * s; line(c, [-7 * s, 0], [3 * s, 0]); c.strokeStyle = white ? '#fff' : '#6b4a1a'; c.lineWidth = 3.4 * s; line(c, [-6 * s, 0], [2 * s, 0]);
  c.beginPath(); c.moveTo(3 * s, -2.2 * s); c.quadraticCurveTo(L * .5, -9 * s, L, -1 * s);
  for (const [u, v] of [[.82, 2], [.86, 5.5], [.62, 4.5], [.66, 8], [.4, 6], [.42, 9]]) c.lineTo(L * u, v * s);
  c.quadraticCurveTo(L * .2, 6 * s, 3 * s, 3 * s); c.closePath();
  if (hot && !white) { c.shadowColor = '#ffe9a8'; c.shadowBlur = 12; }
  c.fillStyle = white ? '#fff' : '#fdf0cf'; c.fill(); c.shadowBlur = 0; c.strokeStyle = INK; c.lineWidth = 1.7 * s; c.stroke();
  if (!white) { c.strokeStyle = '#c8912c'; c.lineWidth = 1.5 * s; line(c, [5 * s, 0], [L * .9, -1.4 * s]); c.fillStyle = '#d9a441'; c.beginPath(); c.ellipse(-11 * s, 3 * s, 6 * s, 2.4 * s, .5, 0, 7); c.fill(); c.strokeStyle = INK; c.lineWidth = 1.2 * s; c.stroke(); }
  c.restore();
}
SK_PROP.CH_SUN = (c, f, k, s, front, white) => sunBlade(c, front ? k.fe : k.be, front ? k.fh : k.bh, s, white, front ? 42 : 36, front && skLive(f));
PDRAW.feather = (c, p, a) => {
  c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.globalAlpha = clamp(a * 1.5, 0, 1); c.fillStyle = p.col; c.beginPath(); c.ellipse(0, 0, p.sz, p.sz * .32, 0, 0, 7); c.fill();
  c.strokeStyle = 'rgba(90,62,12,.75)'; c.lineWidth = 1; line(c, [-p.sz, 0], [p.sz * .85, 0]); c.restore();
};
SK.CH_SUN = { ghost: '#f0d58a',
  tick(f, m, sl, t, act, first) {
    const [hx, hy] = skAt(f), F = f.face, s = f.ch.scale, g = gy(f.z), sh = skW(f, skel(f).sh);
    if (sl === 'AH' && act && t % 3 === 0) windPuff(hx - F * 20, hy, 2);
    if ((sl === 'FS' || sl === 'BS') && t === 1) {   // v4.4：起跳 = 脚下一圈气旋 + 几道风痕 + 羽毛
      const d = sl === 'FS' ? F : -F; P_ADD({ k: 'gust', x: f.x, y: g, r: 26, r1: 170, life: 20, max: 20, col: 'rgba(244,228,184,' }); P_ADD({ k: 'gust', x: f.x, y: g, r: 10, r1: 110, life: 16, max: 16, col: 'rgba(217,164,65,', delay: 3 });
      windPuff(f.x, g - 20, 9); for (let i = 0; i < 7; i++) P_ADD({ k: 'streak', x: f.x + rand(-34, 34), y: g - rand(10, 170) * s, vx: d * rand(1.5, 4.5), vy: -rand(5, 10), g: .2, life: randi(16, 24), max: 24, len: rand(46, 90), col: i % 2 ? 'rgba(255,248,225,' : 'rgba(217,164,65,' });
    }
    if (!first) return;
    if (sl === 'L' || sl === 'L2') { skSlash(hx - F * 14, hy, sl === 'L' ? 0 : -.6 * F, 96, 'rgba(217,164,65,.7)', 9, 0, 8); skSlash(hx - F * 14, hy, sl === 'L' ? 0 : -.6 * F, 88, 'rgba(255,248,225,.95)', 8, 0, 2.5); }
    else if (sl === 'L3') { wpArc(sh[0], sh[1], 100 * s, 1.1, -1.6, F, 'rgba(217,164,65,.55)', 'rgba(255,248,225,.95)', 20 * s); windPuff(hx, hy, 6); }
    else if (sl === 'H') { const k = skW(f, skel(f).ff); wpArc(f.x + F * 18, f.y - 80 * s, 100 * s, 1.4, -1.2, F, 'rgba(217,164,65,.5)', 'rgba(255,248,225,.9)', 24 * s); windPuff(k[0], k[1], 5); }
    else if (sl === 'AL') { wpArc(sh[0], sh[1] + 20 * s, 92 * s, -.3, 1.6, F, 'rgba(217,164,65,.55)', 'rgba(255,248,225,.95)', 18 * s); }
    else if (sl === 'AH') { skRing(f.x, f.y - 30, 'rgba(244,228,184,.9)', 8, 60, 10); }
    else if (sl === 'FIN') { skDim('rgba(60,40,8,', .26, 40); windPuff(f.x, f.y - 90, 20); dust(f.x, 8, g); }
  },
  hit(a, x, y, pw, sl) { if (sl === 'AH' || sl === 'H' || sl === 'L3' || sl === 'FIN' || sl === 'S') { windPuff(x, y, 8); skRing(x, y, 'rgba(244,228,184,.9)', 6, 70, 12); } },
  motif(c, t, E) {   // 漫天翎羽
    for (let i = 0; i < 26; i++) {
      const x = (i * 131 + t * 22) % (W + 200) - 100, y = E(x, 1) - 30 - (i * 37) % 190, an = -.5 + Math.sin(t * .2 + i) * .3;
      c.save(); c.translate(x, y); c.rotate(an); c.fillStyle = i % 3 ? 'rgba(244,228,184,.75)' : 'rgba(217,164,65,.85)'; c.beginPath(); c.ellipse(0, 0, 26 + (i % 4) * 6, 6, 0, 0, 7); c.fill(); c.strokeStyle = 'rgba(90,62,12,.6)'; c.lineWidth = 2; line(c, [-30, 0], [24, 0]); c.restore();
    }
  } };
NJ_CAST.CH_SUN = (f, hx, hy) => { windPuff(hx, hy, 8); skRing(hx, hy, 'rgba(244,228,184,.85)', 6, 70, 12); };
NJ_DRAW.CH_SUN.proj = (c, e, A, t) => {
  c.translate(e.x, e.y); c.scale(Math.sign(e.vx) || 1, 1); if (e.vh) c.rotate(Math.atan2(e.vh, Math.abs(e.vx)));
  c.globalAlpha = A; c.fillStyle = 'rgba(253,240,207,.92)'; c.beginPath(); c.moveTo(-8, -32); c.quadraticCurveTo(36, 0, -8, 32); c.quadraticCurveTo(14, 0, -8, -32); c.fill(); c.strokeStyle = '#d9a441'; c.lineWidth = 2.5; c.stroke();
  c.strokeStyle = 'rgba(244,228,184,.7)'; c.lineWidth = 3; for (let i = 0; i < 3; i++) line(c, [-18 - i * 8, -16 + i * 16], [-46 - i * 12 - (t % 4) * 3, -16 + i * 16]);
};
/* 千羽：左右交替俯冲，最后一记从天而降 */
NJ_ULT.CH_SUN = (c, q, t, X, cy, G0) => {
  for (let i = 0; i < 6; i++) {
    const ts = 10 + i * 6; if (t < ts || t >= ts + 10) continue;
    const u = (t - ts) / 10, side = i % 2 ? 1 : -1, x0 = X + side * 320, y0 = cy - 250 - (i % 3) * 36, x1 = X - side * 60, y1 = cy + 40, v = Math.min(1, u * 1.8), px = lerp(x0, x1, v), py = lerp(y0, y1, v);
    c.globalAlpha = 1 - u * .8; c.strokeStyle = INK; c.lineWidth = 15 * (1 - u) + 3; line(c, [x0, y0], [px, py]); c.strokeStyle = '#f4e4b8'; c.lineWidth = 7 * (1 - u) + 1.5; line(c, [x0, y0], [px, py]);
    const an = Math.atan2(y1 - y0, x1 - x0);
    for (let k = 4; k >= 0; k--) {   // 领头一根大翎，后面跟一串小羽
      const w = Math.max(0, v - k * .11), qx = lerp(x0, x1, w) + Math.sin(t * .8 + k * 2 + i) * 10 * k, qy = lerp(y0, y1, w) + Math.cos(t * .7 + k) * 8 * k, sc = k ? .5 + (4 - k) * .06 : 1.25;
      c.save(); c.translate(qx, qy); c.rotate(an + (k ? Math.sin(t * .5 + k) * .5 : 0)); c.scale(sc, sc); c.globalAlpha = (1 - u * .8) * (1 - k * .14);
      c.fillStyle = k % 2 ? '#fdf0cf' : '#e9c46a'; c.strokeStyle = INK; c.lineWidth = 2.5; c.beginPath(); c.moveTo(26, 0); c.quadraticCurveTo(0, -13, -32, -4); c.lineTo(-19, 0); c.lineTo(-32, 4); c.quadraticCurveTo(0, 13, 26, 0); c.closePath(); c.fill(); c.stroke(); c.restore();
    }
    c.globalAlpha = 1;
  }
  if (t >= 46) {
    const u = Math.min(1, (t - 46) / 6), k = Math.max(0, Math.min(1, (q.dur - t) / 10)), yh = lerp(G0 - 470, cy + 20, u * u);
    c.globalAlpha = k * (t < 58 ? 1 : Math.max(0, 1 - (t - 58) / 8)); c.strokeStyle = INK; c.lineWidth = 28; line(c, [X, G0 - 480], [X, yh]); c.strokeStyle = '#ffe9a8'; c.lineWidth = 13; line(c, [X, G0 - 480], [X, yh]);
    if (u >= 1) {
      const v = Math.min(1, (t - 52) / 10); c.globalAlpha = k; njEll(c, X, G0, 70 + 230 * v, 20 + 42 * v, null, '#e9c46a', 10 * (1 - v) + 3);
      for (let i = 0; i < 14; i++) { const an = -Math.PI + (i + .5) / 14 * Math.PI, r = 60 + 200 * v; c.save(); c.translate(X + Math.cos(an) * r, cy + 30 + Math.sin(an) * r * .8); c.rotate(an); c.fillStyle = i % 2 ? '#fdf0cf' : '#e9c46a'; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(30, 0); c.quadraticCurveTo(4, -9, -26, 0); c.quadraticCurveTo(4, 9, 30, 0); c.closePath(); c.fill(); c.stroke(); c.restore(); }
      njText(c, '隼', X, cy - 30, 130, BONE);
    }
  }
  c.globalAlpha = 1;
};
CH_FX.CH_SUN = 'wind';

