/* ---------- 傀自己的画面：提线姿势、木偶、丝线、奥义（不再借烬） ---------- */
Object.assign(POSES, {
  kIdle: P_(.08, -.05, .3, -.05, -.3, -.18, 1.15, 2.2, .25, 1.55), kCtl: P_(-.06, -.1, .42, 0, -.4, -.2, 1.55, 2.45, 1.05, 2.3),
  kWhipW: P_(-.12, 0, .45, 0, -.4, -.2, -.7, .2, .4, 1.6), kWhip: P_(.3, -.08, .75, .1, -.55, -.3, 1.62, 1.66, .1, 1.3),
  kBackW: P_(.15, 0, .5, -.05, -.45, -.25, .6, 1.4, 1.1, 2.4), kBack: P_(.22, -.05, .65, .05, -.5, -.3, .1, .8, 1.66, 1.62),
  kCoilW: P_(.36, .1, .95, -.35, -.25, -.6, -.35, -.2, -.45, -.1), kCoil: P_(-.16, -.15, .3, .05, -.35, -.2, 2.6, 2.95, 2.25, 2.7),
  kSlashW: P_(-.25, -.1, .5, -.05, -.45, -.2, 2.95, 3.6, 2.8, 3.5), kSlash: P_(.5, .1, 1.0, .1, -.8, -.25, 1.3, 1.05, 1.15, .95),
  kThrowW: P_(-.1, 0, .45, 0, -.42, -.2, -.75, .2, .4, 1.2), kThrow: P_(.25, -.05, .7, .05, -.5, -.3, 1.6, 1.68, -.6, -.3),
  kPullW: P_(.32, -.05, .75, .1, -.55, -.3, 1.62, 1.65, 1.45, 1.55), kPull: P_(-.36, .05, .75, .2, -.35, -.25, .6, 2.25, .25, 2.05),
  kCallW: P_(.3, .1, .9, -.3, -.3, -.55, .3, .2, -.2, 0), kCall: P_(-.1, -.2, .35, .05, -.35, -.15, 2.65, 2.85, 2.4, 2.7),
  kFinW: P_(.3, .1, 1, -.35, -.3, -.6, .2, .1, -.3, 0), kFin: P_(-.08, -.15, .55, -.1, -.5, -.25, 2.1, 2.6, 2.4, 2.9),
  kpIdle: P_(.18, .22, .36, -.18, -.14, -.38, .55, 1.45, .1, 1.05), kpHit: P_(-.4, -.35, .4, .2, -.3, -.05, -.45, .05, -.75, -.4),
  kpClawW: P_(-.02, 0, .5, -.1, -.35, -.25, 2.45, 3.05, .4, 1.25), kpClaw: P_(.42, -.1, .75, .1, -.55, -.3, 1.4, 1.2, -.45, .2),
  kpBackW: P_(.1, 0, .5, -.1, -.35, -.25, .4, 1.1, 2.45, 3.05), kpBack: P_(.42, -.1, .75, .1, -.55, -.3, -.4, .2, 1.5, 1.35),
  kpLungeW: P_(.52, -.2, 1.25, -.55, .1, -1.1, -.45, .3, -.65, .1), kpLunge: P_(1.0, -.35, .35, -.15, -.9, -1.35, 1.85, 1.75, 1.6, 1.55),
  kpReel: P_(-.55, -.2, .9, .45, .5, 0, 2.4, 2.65, 2.2, 2.5), kpDown: P_(0, .3, .5, .2, -.3, -.6, 2.4, 2.6, 2.0, 2.4, -1.5),
});
{ const c = CHAR.CH_KUI, m = c.moves;
  c.poseSet = { ...POSES, idle: POSES.kIdle, guard: POSES.kIdle, ctl: POSES.kCtl };
  Object.assign(m.S, { wpose: 'kThrowW', seal: true }); Object.assign(m.FS, { wpose: 'kPullW', seal: true }); Object.assign(m.BS, { wpose: 'kCallW', seal: true }); m.FIN.wpose = 'kFinW'; }
PDRAW.thread = (c, p, a) => {   // 甩出去的一束丝
  c.save(); c.globalAlpha = clamp(a * 1.4, 0, 1); c.strokeStyle = p.col; c.lineWidth = 2.4 * a + .8; c.lineCap = 'round';
  c.beginPath(); c.moveTo(p.x, p.y); c.bezierCurveTo(p.x + p.dir * p.len * .35, p.y - 34 * a, p.x + p.dir * p.len * .7, p.y + 30 * a, p.x + p.dir * p.len, p.y + p.drop * (1 - a)); c.stroke(); c.restore();
};
function threadWhip(x, y, F, len) { for (let i = 0; i < 3; i++) P_ADD({ k: 'thread', x, y: y + (i - 1) * 9, dir: F, len: len * (1 - i * .08), drop: (i - 1) * 22, life: 10, max: 10, col: i === 1 ? '#f8e6f4' : 'rgba(213,143,198,.92)' }); }
SK_PROP.CH_KUI = (c, f, k, s, front, white) => {   // 牵丝手甲：两手缠线，前手拿操线板
  const e = front ? k.fe : k.be, h = front ? k.fh : k.bh;
  skBracer(c, e, h, s, white);
  if (white) return;
  c.strokeStyle = 'rgba(243,220,239,.9)'; c.lineWidth = 1.2 * s; for (const d of [-9, 0, 9]) line(c, h, [h[0] + d * s, h[1] + 15 * s]);
  if (front) { c.strokeStyle = INK; c.lineWidth = 6 * s; line(c, [h[0] - 12 * s, h[1] - 5 * s], [h[0] + 12 * s, h[1] - 9 * s]); c.strokeStyle = '#a8734a'; c.lineWidth = 3 * s; line(c, [h[0] - 11 * s, h[1] - 5 * s], [h[0] + 11 * s, h[1] - 9 * s]); }
};
SK.CH_KUI = { ghost: '#d58fc6',
  tick(f, m, sl, t, act, first) {
    if (!first) return;
    const F = f.face, s = f.ch.scale, sh = skW(f, skel(f).sh), g = gy(f.z);
    if (sl === 'L') threadWhip(sh[0] + F * 20 * s, sh[1] + 8 * s, F, (m.range - 30) * s);
    else if (sl === 'L2') threadWhip(sh[0] + F * 20 * s, sh[1] + 30 * s, F, (m.range - 30) * s);
    else if (sl === 'L3') wpArc(sh[0], sh[1], 122 * s, 1.2, -1.5, F, 'rgba(156,79,140,.55)', 'rgba(248,230,244,.95)', 13 * s);
    else if (sl === 'H') { wpArc(sh[0], sh[1], 168 * s, -1.75, .85, F, 'rgba(156,79,140,.5)', 'rgba(248,230,244,.95)', 16 * s); dust(f.x + F * 160 * s, 6, g); }
    else if (sl === 'FIN') skDim('rgba(48,8,42,', .3, 40);
  },
  hit(a, x, y, pw, sl) { for (let i = 0; i < 3; i++) skSlash(x + rand(-8, 8), y + rand(-8, 8), rand(-1.4, 1.4), 46 + pw * 4, 'rgba(248,230,244,.9)', 10, i, 2); },
  motif(c, t, E) {   // 百线交错
    for (let i = 0; i < 24; i++) { const x = (i * 97 + t * 7) % (W + 160) - 80; c.strokeStyle = i % 3 ? 'rgba(248,230,244,.5)' : 'rgba(86,32,76,.75)'; c.lineWidth = 1.5 + (i % 3); line(c, [x, E(x, 0)], [x + Math.sin(i + t * .1) * 70, E(x, 1)]); }
  } };
NJ_CAST.CH_KUI = (f, hx, hy) => { skRing(hx, hy, 'rgba(248,230,244,.85)', 6, 64, 12); for (let i = 0; i < 4; i++) skSlash(hx, hy, rand(-1.5, 1.5), 72, 'rgba(213,143,198,.9)', 12, i, 2); };
NJ_DRAW.CH_KUI.proj = (c, e, A, t) => {   // 丝线结
  const d = Math.sign(e.vx) || 1;
  c.globalAlpha = A; c.translate(e.x, e.y); c.lineCap = 'round';
  c.strokeStyle = 'rgba(248,230,244,.75)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-d * 8, 0); c.bezierCurveTo(-d * 40, -14 + (t % 6), -d * 70, 14 - (t % 6), -d * 110, 0); c.stroke();
  c.fillStyle = '#9c4f8c'; c.strokeStyle = INK; c.lineWidth = 2.5; c.beginPath(); c.arc(0, 0, 15, 0, 7); c.fill(); c.stroke();
  c.strokeStyle = '#f8e6f4'; c.lineWidth = 2; for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(0, 0, 14, 6, t * .35 * d + i * 1.05, 0, 7); c.stroke(); }
};
/* 一具木偶剪影（奥义用） */
function kuiDoll(c, x, y, s, F, ph) {
  c.save(); c.translate(x, y); c.scale(F * s, s); c.lineCap = 'round';
  const sw = Math.sin(ph) * 20;
  for (const [a, b, w] of [[[0, -72], [-sw, -36], 13], [[-sw, -36], [-sw * 1.2, 0], 11], [[0, -72], [sw, -36], 13], [[sw, -36], [sw * 1.1, 0], 11], [[6, -128], [34 + sw * .4, -112], 11], [[34 + sw * .4, -112], [52, -140 - sw * .5], 9]]) { c.strokeStyle = INK; c.lineWidth = w + 5; line(c, a, b); c.strokeStyle = '#8a5a3c'; c.lineWidth = w; line(c, a, b); }
  c.fillStyle = '#9a6a44'; c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.moveTo(-17, -138); c.lineTo(19, -136); c.lineTo(11, -68); c.lineTo(-11, -68); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#f4efe4'; c.beginPath(); c.ellipse(4, -158, 14, 18, 0, 0, 7); c.fill(); c.stroke();
  c.fillStyle = INK; c.fillRect(1, -163, 6, 2.5); c.fillRect(11, -163, 5, 2.5); c.fillStyle = '#c0392b'; c.beginPath(); c.arc(9, -150, 2.6, 0, 7); c.fill();
  c.restore();
}
/* 百傀夜行：两边涌出一队木偶，丝线全部收向对手 */
NJ_ULT.CH_KUI = (c, q, t, X, cy, G0) => {
  if (t < 8) return;
  const out = clamp((q.dur - t) / 10, 0, 1), pull = clamp((t - 44) / 8, 0, 1);
  for (let i = 0; i < 8; i++) {
    const side = i % 2 ? 1 : -1, row = i >> 1, u = clamp((t - 8 - i * 2) / 26, 0, 1); if (!u) continue;
    const x = X + side * lerp(620, 120 + row * 105, 1 - Math.pow(1 - u, 2)) - side * pull * 36, y = G0 - (row % 2) * 14, s = .95 - row * .07;
    c.globalAlpha = out * u;
    c.strokeStyle = 'rgba(248,230,244,.55)'; c.lineWidth = 1.4; line(c, [x, y - 170 * s], [x + side * 26, G0 - 470]);
    kuiDoll(c, x, y, s, -side, t * .35 + i);
    c.strokeStyle = pull ? '#f8e6f4' : 'rgba(213,143,198,.75)'; c.lineWidth = 1.4 + pull * 2.4; line(c, [x - side * 50 * s, y - 140 * s], [lerp(x - side * 120, X, u), lerp(y - 90, cy + (row - 1.5) * 18, u)]);
  }
  if (t >= 52) { const v = Math.min(1, (t - 52) / 8); c.globalAlpha = out; njEll(c, X, cy, 50 + 150 * v, 30 + 90 * v, null, '#f8e6f4', 8 * (1 - v) + 2); njText(c, '傀', X, cy - 40, 130, BONE); }
  c.globalAlpha = 1;
};
CH_FX.CH_KUI = 'thread';

