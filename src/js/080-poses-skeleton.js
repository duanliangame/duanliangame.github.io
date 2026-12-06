/* ---------- 姿势与骨架（角度：0 = 竖直向下，+π/2 = 面朝方向水平，π = 向上） ---------- */
const PKEYS = ['lean', 'head', 'fT', 'fS', 'bT', 'bS', 'fU', 'fF', 'bU', 'bF', 'rot'];
const P_ = (lean, head, fT, fS, bT, bS, fU, fF, bU, bF, rot = 0) => ({ lean, head, fT, fS, bT, bS, fU, fF, bU, bF, rot });
const POSES = {
  idle: P_(.08, 0, .38, .04, -.3, -.08, .95, 2.35, .55, 2.05),
  guard: P_(-.08, .1, .5, -.08, -.38, -.18, 1.4, 2.8, 1.2, 2.65),
  punchW: P_(-.06, 0, .42, 0, -.36, -.12, .35, 1.9, .75, 2.25),
  punch: P_(.3, -.05, .55, .12, -.48, -.2, 1.58, 1.58, .3, 1.9),
  kickW: P_(-.15, 0, 1, -.5, -.1, 0, .6, 1.9, .9, 2.2),
  kick: P_(-.34, .1, 1.58, 1.62, -.12, -.04, .45, 1.3, -.7, -.25),
  palmW: P_(-.12, 0, .48, 0, -.42, -.16, .15, .7, .05, .6),
  palm: P_(.4, -.1, .78, .25, -.58, -.3, 1.48, 1.55, 1.32, 1.42),
  lungeW: P_(.12, 0, .32, -.12, -.22, -.42, -.1, .5, .4, 1.6),
  lunge: P_(.62, -.15, 1, .45, -.85, -.58, 1.62, 1.6, -.5, -.15),
  upperW: P_(.22, 0, .65, -.2, -.42, -.5, .15, .15, .5, 1.6),
  upper: P_(-.2, -.2, .22, .08, -.3, -.2, 2.95, 3.05, -.35, -.1),
  hit: P_(-.48, -.35, .38, .26, -.26, -.04, -.55, -.1, -.9, -.6),
  hit2: P_(-.22, .25, .2, .16, -.42, -.2, -.2, .45, -.6, -.2),
  stagger: P_(-.32, -.2, .16, .05, -.5, -.25, .1, .5, -.3, .1),
  down: P_(0, .1, .15, .1, -.12, -.1, 2.7, 2.9, 2.4, 2.8, -1.52),
  brk: P_(-.2, -.25, .6, .1, -.58, -.16, 2.45, 2.7, -2.45, -2.7),
  win: P_(0, -.1, .25, .05, -.25, -.05, 2.95, 3.1, .45, 1.95),
  dash: P_(.5, -.1, .95, .25, -.7, -.5, 1.25, 1.85, -.35, .2),
  bdash: P_(-.35, .15, .3, .1, -.6, -.2, 1.2, 2.45, .9, 2.25),
};
function skel(f) {
  const P = f.pose, s = f.ch.scale, T = 44 * s, S = 44 * s, TOR = 56 * s, HR = 15 * s, UA = 32 * s, FA = 30 * s;
  const add = (p, a, l) => [p[0] + Math.sin(a) * l, p[1] + Math.cos(a) * l];
  const depth = Math.max(T * Math.cos(P.fT) + S * Math.cos(P.fS), T * Math.cos(P.bT) + S * Math.cos(P.bS), 30 * s);
  const hip = [0, -depth];
  const neck = [hip[0] + Math.sin(P.lean) * TOR, hip[1] - Math.cos(P.lean) * TOR];
  const ha = P.lean + P.head;
  const head = [neck[0] + Math.sin(ha) * (HR + 3 * s), neck[1] - Math.cos(ha) * (HR + 3 * s)];
  const sh = [neck[0] - Math.sin(P.lean) * 7 * s, neck[1] + Math.cos(P.lean) * 7 * s];
  const fk = add(hip, P.fT, T), ff = add(fk, P.fS, S), bk = add(hip, P.bT, T), bf = add(bk, P.bS, S);
  const fe = add(sh, P.fU, UA), fh = add(fe, P.fF, FA), be = add(sh, P.bU, UA), bh = add(be, P.bF, FA);
  return { hip, neck, head, sh, fk, ff, bk, bf, fe, fh, be, bh, HR, s };
}
function toWorld(f, p) {
  let x = p[0], y = p[1]; const r = f.pose.rot;
  if (Math.abs(r) > .01) { const cx = x, cy = y; x = cx * Math.cos(r) - cy * Math.sin(r); y = cx * Math.sin(r) + cy * Math.cos(r) - 9 * f.ch.scale; }
  return [f.x + skFv(f) * x, f.y + y];
}

