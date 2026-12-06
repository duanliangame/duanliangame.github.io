/* ---------- 磐自己的画面：姿势、盾和短锤、特效、奥义（不再借岳 / 铃） ---------- */
Object.assign(POSES, {
  pIdle: P_(.1, 0, .5, -.02, -.42, -.14, .72, 1.75, -.3, .55), pGuard: P_(.2, -.08, .78, -.18, -.62, -.34, 1.12, 1.85, .5, 1.6),
  pCrush: P_(.38, .45, 1.5, .1, -.15, -1.5, .35, .5, -.1, .15),
  pBashW: P_(-.08, 0, .42, 0, -.45, -.15, .35, 1.7, -.4, .5), pBash: P_(.34, -.08, .85, .2, -.62, -.3, 1.5, 1.65, -.6, -.1),
  pBackW: P_(-.12, 0, .45, 0, -.5, -.18, 1.0, 1.9, -1.7, -1.1), pBack: P_(.32, 0, .8, .15, -.55, -.3, .55, 1.5, 1.65, 1.9),
  pLiftW: P_(.38, .1, 1, -.35, -.4, -.5, .2, .6, -.5, .2), pLift: P_(-.16, -.15, .35, .05, -.4, -.2, 2.55, 2.85, -.6, -.2),
  pSmashW: P_(-.22, .05, .5, 0, -.45, -.18, 1.0, 1.85, 3.25, 3.75), pSmash: P_(.62, .1, 1.18, -.08, -.85, -.2, .7, 1.5, .78, .46),
  pShoveW: P_(-.18, 0, .3, -.1, -.35, -.3, .45, 1.9, .2, 1.8), pShove: P_(.58, -.1, 1.05, .35, -.82, -.5, 1.48, 1.62, 1.25, 1.65),
  pStompW: P_(-.15, 0, 1.45, -.6, -.25, -.05, 2.7, 3, 2.9, 3.15), pStomp: P_(.6, .15, 1.2, -.25, -.9, -.25, .75, .45, .9, .55),
  pPlantW: P_(-.1, 0, .45, 0, -.4, -.15, 2.2, 2.75, .2, 1), pPlant: P_(.45, .1, 1.2, -.25, -.7, -.45, 1, .65, -.2, .6),
  pFinW: P_(-.25, -.15, .6, -.1, -.55, -.25, 2.9, 3.1, 2.9, 3.15), pFin: P_(.62, .1, 1.15, 0, -.9, -.25, 1.3, 1.2, 1.15, .9),
});
{ const c = CHAR.CH_PAN, m = c.moves;
  c.poseSet = { ...POSES, idle: POSES.pIdle, guard: POSES.pGuard, crush: POSES.pCrush };
  Object.assign(m.S, { wpose: 'pStompW', seal: true }); Object.assign(m.BS, { wpose: 'pPlantW', seal: true }); m.FIN.wpose = 'pFinW'; }
function panShield(c, f, k, s, white) {
  const guard = f.state === 'ST_GUARD';
  let x = k.fh[0] + 6 * s, y = k.fh[1] + 6 * s, an = clamp(Math.atan2(k.fh[1] - k.fe[1], k.fh[0] - k.fe[0]) * .18, -.45, .4);
  if (guard) { x = Math.max(k.fh[0], k.hip[0] + 34 * s) + 4 * s; y = (k.neck[1] + k.hip[1]) / 2 + 6 * s; an = .04; }
  const w = (guard ? 46 : 40) * s, h = (guard ? 128 : 106) * s;
  const path = (d = 0) => { c.beginPath(); c.moveTo(-w / 2 + d, -h * .42 + d); c.quadraticCurveTo(0, -h * .56 + d, w / 2 - d, -h * .42 + d); c.lineTo(w / 2 - d, h * .18); c.quadraticCurveTo(w * .38 - d, h * .42, 0, h * .52 - d); c.quadraticCurveTo(-w * .38 + d, h * .42, -w / 2 + d, h * .18); c.closePath(); };
  c.save(); c.translate(x, y); c.rotate(an);
  if (white) c.fillStyle = '#fff';
  else { const g = c.createLinearGradient(-w / 2, 0, w / 2, 0); g.addColorStop(0, '#4a5f6e'); g.addColorStop(.55, f.alt ? '#b08a5a' : '#8aa3b2'); g.addColorStop(1, '#566d7c'); c.fillStyle = g; }
  path(); c.fill(); c.strokeStyle = INK; c.lineWidth = 3.4 * s; c.stroke();
  if (!white) {
    c.strokeStyle = '#d8d0c0'; c.lineWidth = 1.8 * s; path(4.5 * s); c.stroke();
    c.strokeStyle = 'rgba(30,38,46,.75)'; c.lineWidth = 4 * s; for (const u of [-.24, .2]) line(c, [-w * .42, h * u], [w * .42, h * u]);
    c.fillStyle = '#c9a24a'; for (const u of [-.24, .2]) for (const v of [-.3, .3]) { c.beginPath(); c.arc(w * v, h * u, 2.2 * s, 0, 7); c.fill(); }
    c.strokeStyle = INK; c.lineWidth = 6 * s; c.beginPath(); c.arc(0, -h * .02, 10 * s, 0, 7); c.stroke();
    c.strokeStyle = '#e8432b'; c.lineWidth = 3.4 * s; c.stroke();   // 镇链司的朱印铁环
    if (f.sh < CFG.SHIELD_MAX * .4) { c.strokeStyle = INK; c.lineWidth = 1.6 * s; c.beginPath(); c.moveTo(-w * .1, -h * .45); c.lineTo(w * .06, -h * .26); c.lineTo(-w * .08, -h * .14); c.moveTo(w * .28, h * .4); c.lineTo(w * .08, h * .22); c.lineTo(w * .2, h * .08); c.stroke(); }
  }
  c.restore();
}
function panHammer(c, e, h, s, white, hot) {
  c.save(); c.translate(h[0], h[1]); c.rotate(wpAng(e, h));
  c.strokeStyle = INK; c.lineWidth = 7 * s; line(c, [-10 * s, 0], [32 * s, 0]);
  c.strokeStyle = white ? '#fff' : '#4a3424'; c.lineWidth = 4 * s; line(c, [-9 * s, 0], [31 * s, 0]);
  if (hot && !white) { c.shadowColor = '#cfe0ea'; c.shadowBlur = 14; }
  c.fillStyle = white ? '#fff' : '#7b8a96'; c.strokeStyle = INK; c.lineWidth = 2.6 * s;
  c.beginPath(); c.moveTo(26 * s, -9 * s); c.lineTo(32 * s, -14 * s); c.lineTo(46 * s, -14 * s); c.lineTo(50 * s, -8 * s); c.lineTo(50 * s, 8 * s); c.lineTo(46 * s, 14 * s); c.lineTo(32 * s, 14 * s); c.lineTo(26 * s, 9 * s); c.closePath(); c.fill(); c.shadowBlur = 0; c.stroke();
  if (!white) { c.fillStyle = '#c9a24a'; c.fillRect(33 * s, -13 * s, 4 * s, 26 * s); }
  c.restore();
}
SK_PROP.CH_PAN = function (c, f, k, s, front, white) {
  if (front) { if (f.planted) skBracer(c, k.fe, k.fh, s, white); else panShield(c, f, k, s, white); }
  else panHammer(c, k.be, k.bh, s, white, skLive(f) && f.move && (f.move.slot === 'L2' || f.move.slot === 'H'));
};
SK.CH_PAN = { ghost: '#a9bfcc',
  tick(f, m, sl, t, act, first) {
    const [hx, hy] = skAt(f), F = f.face, s = f.ch.scale, g = gy(f.z), sh = skW(f, skel(f).sh);
    if (sl === 'H' && t <= m.startup && t % 3 === 1) P_ADD({ k: 'chip', x: f.x + rand(-50, 50), y: g - 4, vy: -rand(1.5, 3), g: .04, life: 28, max: 28, col: '#9fb4c2', sz: rand(3, 5), rot: rand(0, 6), vr: rand(-.2, .2) });
    if (sl === 'FS' && act) dust(f.x + F * 20, 1, g);
    if (!first) return;
    if (sl === 'L' || sl === 'GB') { skRing(hx + F * 18, hy, 'rgba(216,226,232,.9)', 6, sl === 'GB' ? 74 : 48, 10); spark(hx + F * 22, hy, '#e6f2f8', sl === 'GB' ? 12 : 7, 8); }
    else if (sl === 'L2') wpArc(sh[0], sh[1] + 8 * s, 108 * s, -2.4, .6, F, 'rgba(110,130,146,.55)', 'rgba(230,240,246,.95)', 22 * s);
    else if (sl === 'L3') { wpArc(sh[0], sh[1], 116 * s, 1.1, -1.55, F, 'rgba(110,130,146,.55)', 'rgba(230,240,246,.95)', 24 * s); skChips(hx, g - 6, 6, 0); }
    else if (sl === 'H') { const x = f.x + F * 140 * s; skCrackG(x, g + 2, F); skCrackG(x, g + 2, -F); dust(x, 14, g); skChips(x, g - 10, 10, F); skRing(x, g - 6, 'rgba(216,226,232,.9)', 10, 150, 16); shake(10); }
    else if (sl === 'FS') { skRing(f.x + F * 50, f.y - 100 * s, 'rgba(207,224,234,.85)', 16, 110, 12); dust(f.x, 8, g); }
    else if (sl === 'FIN') { skDim('rgba(20,30,40,', .32, 40); skRing(f.x, f.y - 100 * s, 'rgba(207,224,234,.9)', 20, 200, 20); }
  },
  hit(a, x, y, pw, sl) { if (sl === 'GB' || sl === 'FS' || sl === 'FIN' || sl === 'H' || sl === 'S') { spark(x, y, '#ffffff', 8, 9); skRing(x, y, 'rgba(207,224,234,.9)', 6, 70, 12); } },
  motif(c, t, E) {   // 铁壁
    for (let i = 0; i < 10; i++) {
      const x = i * 150 - 80 + (t * 3) % 150, yb = E(x, 1), hh = 130 * Math.min(1, t / 10) * (i % 2 ? .8 : 1);
      c.fillStyle = i % 2 ? 'rgba(120,140,156,.55)' : 'rgba(170,190,204,.55)'; c.beginPath(); c.moveTo(x, yb); c.lineTo(x, yb - hh * .7); c.quadraticCurveTo(x + 40, yb - hh, x + 80, yb - hh * .7); c.lineTo(x + 80, yb); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(232,67,43,.7)'; c.lineWidth = 5; c.beginPath(); c.arc(x + 40, yb - hh * .45, 14, 0, 7); c.stroke();
    }
  } };
NJ_CAST.CH_PAN = f => { const g = gy(f.z); skRing(f.x, g, 'rgba(207,224,234,.9)', 12, 130, 14); dust(f.x, 8, g); spark(f.x + f.face * 40, f.y - 60, '#e6f2f8', 10, 8); shake(6); };
NJ_DRAW.CH_PAN.ring = (c, e, A, t) => {
  const k = 1 - Math.max(0, (t - e.dur) / 12), r = e.r, x = e.x, y = e.y;
  c.globalAlpha = A * k; njEll(c, x, y, r, r * .3, 'rgba(160,185,200,.18)', '#d8e4ec', 5); njEll(c, x, y, r * .76, r * .22, null, '#6f8a9a', 3);
  for (let i = 0; i < 14; i++) { const an = i / 14 * Math.PI * 2 + .2, px = x + Math.cos(an) * r, py = y + Math.sin(an) * r * .3, hh = 28 * k * (1 + (i % 3) * .3); c.fillStyle = i % 2 ? '#9fb4c2' : '#5b6f7e'; c.beginPath(); c.moveTo(px - 7, py); c.lineTo(px, py - hh); c.lineTo(px + 7, py); c.closePath(); c.fill(); c.strokeStyle = INK; c.lineWidth = 1.5; c.stroke(); }
};
/* 磐崩：两排铁盾破土而起、向中间合围，最后一记朱印铁环 */
NJ_ULT.CH_PAN = (c, q, t, X, cy, G0) => {
  if (t < 6) return;
  const k = Math.max(0, Math.min(1, (q.dur - t) / 10)), slide = clamp((t - 40) / 10, 0, 1);
  for (let i = 5; i >= 0; i--) {
    const side = i % 2 ? 1 : -1, n = i >> 1, u = clamp((t - 6 - n * 5) / 10, 0, 1); if (u <= 0) continue;
    const x = X + side * lerp(110 + n * 82, 36 + n * 30, slide * slide), h = (310 - n * 40) * (1 - Math.pow(1 - u, 3)), w = 70 - n * 7;
    c.globalAlpha = k; c.fillStyle = n % 2 ? '#5b6f7e' : '#7d93a2'; c.strokeStyle = INK; c.lineWidth = 4;
    c.beginPath(); c.moveTo(x - w / 2, G0 + 4); c.lineTo(x - w / 2, G0 - h * .82); c.quadraticCurveTo(x, G0 - h * 1.06, x + w / 2, G0 - h * .82); c.lineTo(x + w / 2, G0 + 4); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = 'rgba(216,208,192,.8)'; c.lineWidth = 2; line(c, [x - w / 2 + 8, G0 - h * .72], [x - w / 2 + 8, G0 - 6]); line(c, [x + w / 2 - 8, G0 - h * .72], [x + w / 2 - 8, G0 - 6]);
    c.strokeStyle = '#e8432b'; c.lineWidth = 6; c.beginPath(); c.arc(x, G0 - h * .5, 15, 0, 7); c.stroke();
  }
  if (t >= 50) {
    const u = Math.min(1, (t - 50) / 8); c.globalAlpha = k * (1 - u * .35);
    c.strokeStyle = INK; c.lineWidth = 30 * (1 - u) + 10; c.beginPath(); c.arc(X, cy, 60 + 190 * u, 0, 7); c.stroke();
    c.strokeStyle = '#e8432b'; c.lineWidth = 20 * (1 - u) + 6; c.stroke();
    njText(c, '磐', X, cy - 10, 136, BONE);
  }
  c.globalAlpha = 1;
};
CH_FX.CH_PAN = 'metal';

