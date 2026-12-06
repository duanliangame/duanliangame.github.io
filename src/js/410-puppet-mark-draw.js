/* 傀儡：木偶身子 + 关节钉 + 白面具 */
function drawPuppet(c, f) {
  const q = f.pup, z = zs(q.z);
  c.save(); c.translate(q.x, q.y); c.scale(z, z); c.translate(-q.x, -q.y);
  drawFighter(c, q);
  if (!(q.flash > 0)) {
    const k = skel(q), s = q.ch.scale;
    c.fillStyle = '#e9c46a'; c.strokeStyle = INK; c.lineWidth = 1.5;
    for (const p of [k.sh, k.fe, k.hip, k.fk, k.bk]) { const [x, y] = toWorld(q, p); c.beginPath(); c.arc(x, y, 3.8 * s, 0, 7); c.fill(); c.stroke(); }
    const [hx, hy] = toWorld(q, k.head), F = Math.sign(skFv(q)) || 1;
    c.fillStyle = '#f4efe4'; c.lineWidth = 2; c.beginPath(); c.ellipse(hx + F * 4 * s, hy + 1.5 * s, 10 * s, 13 * s, 0, 0, 7); c.fill(); c.stroke();
    c.fillStyle = INK; c.fillRect(hx + F * 2 * s - 2.5 * s, hy - 3 * s, 5 * s, 2.4 * s); c.fillRect(hx + F * 9 * s - 2 * s, hy - 3 * s, 4 * s, 2.4 * s);
    c.fillStyle = f.col; c.beginPath(); c.arc(hx + F * 7 * s, hy + 7 * s, 2.4 * s, 0, 7); c.fill();
  }
  c.restore();
}
function drawThreads(c) {
  for (const f of G.f) {
    const q = f.pup; if (!q || q.state === 'broken') continue;
    const a = skel(f), b = skel(q), on = f.ctl === 'pup', taut = q.state === 'reel';
    c.save(); c.strokeStyle = on || taut ? 'rgba(248,230,244,.85)' : 'rgba(213,143,198,.5)'; c.lineWidth = on || taut ? 1.8 : 1.2;
    for (const [p, r] of [[a.fh, b.fh], [a.bh, b.bh], [a.fh, b.head]]) {
      const u = skW(f, p), v = skW(q, r), sag = taut ? 2 : 22 + Math.min(70, Math.abs(u[0] - v[0]) * .12);
      c.beginPath(); c.moveTo(u[0], u[1]); c.quadraticCurveTo((u[0] + v[0]) / 2, (u[1] + v[1]) / 2 + sag, v[0], v[1]); c.stroke();
    }
    c.restore();
  }
}
/* 影印：一个淡淡的影子剪影 */
function drawMarkShadow(c, f) {
  const mk = f.mark, z = zs(mk.z), y = gy(mk.z), pose = f.ch.poseSet ? f.ch.poseSet.idle : POSES.idle;
  const g = { idx: f.idx + 4, x: mk.x, y, z: mk.z, face: mk.face, fv: mk.face, pose, ch: f.ch, col: '#26335a', alt: false, scarf: [], flash: 0, inv: 0, squash: 0, flipT: 0, state: 'ST_IDLE', move: null };
  c.save(); c.globalAlpha = .42 + .1 * Math.sin(G.frame * .12); c.translate(mk.x, y); c.scale(z, z); c.translate(-mk.x, -y); drawFighterFlat(c, g); c.restore();
  c.save(); c.strokeStyle = 'rgba(131,153,222,.85)'; c.lineWidth = 2.5; c.beginPath(); c.ellipse(mk.x, y + 2, 34 * z, 8 * z, 0, 0, Math.PI * 2 * (1 - mk.t / Math.max(1, CFG.MARK_LIFE))); c.stroke(); c.restore();
}
function drawChainLinks(c, a) {
  const ch = a.chain, d = ch.target, src = ch.byPup && a.pup ? a.pup : a, h = toWorld(src, skel(src).fh), t = [d.x, d.y - 105 * d.ch.scale];
  const dx = t[0] - h[0], dy = t[1] - h[1], len = Math.hypot(dx, dy), n = Math.max(2, Math.floor(len / 15)), ang = Math.atan2(dy, dx), DL = DROP_LEVELS[ch.lv];
  c.save(); c.strokeStyle = DL.color; c.globalAlpha = .35 + ch.lv * .13; c.lineWidth = 3;
  for (let i = 0; i <= n; i++) {
    const u = i / n, x = h[0] + dx * u, y = h[1] + dy * u + Math.sin(u * Math.PI) * 8 * Math.sin(G.frame * .15);
    c.save(); c.translate(x, y); c.rotate(ang); c.beginPath(); c.ellipse(0, 0, 8, i % 2 ? 2.5 : 5, 0, 0, 7); c.stroke(); c.restore();
  }
  c.restore();
}
function drawParts(c) {
  for (const p of G.parts) {
    if (p.delay > 0) continue;
    const a = p.life / p.max; c.globalAlpha = clamp(a, 0, 1);
    if (p.k === 'spark') { c.strokeStyle = p.col; c.lineWidth = p.sz; line(c, [p.x, p.y], [p.x - p.vx * 1.6, p.y - p.vy * 1.6]); }
    else if (p.k === 'ring') { const u = 1 - a, r = lerp(p.r0, p.r1, 1 - Math.pow(1 - u, 3)); c.strokeStyle = p.col; c.lineWidth = 7 * a + 1; c.beginPath(); c.arc(p.x, p.y, r, 0, 7); c.stroke(); }
    else if (p.k === 'frag') { c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.strokeStyle = p.col; c.lineWidth = 3; c.beginPath(); c.ellipse(0, 0, 7, 4, 0, 0, 4); c.stroke(); c.restore(); }
    else if (p.k === 'dust') { c.fillStyle = p.col + (a * .4) + ')'; c.beginPath(); c.arc(p.x, p.y, p.sz * (1.6 - a), 0, 7); c.fill(); }
    else if (p.k === 'drop') { c.fillStyle = p.col; c.beginPath(); c.arc(p.x, p.y, p.sz * (.6 + a * .4), 0, 7); c.fill(); }
    else if (p.k === 'chip') { c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.fillStyle = p.col; c.beginPath(); c.moveTo(-p.sz, -p.sz * .6); c.lineTo(p.sz * .8, -p.sz * .8); c.lineTo(p.sz, p.sz * .5); c.lineTo(-p.sz * .4, p.sz); c.closePath(); c.fill(); c.restore(); }
    else if (p.k === 'slash') { const L = p.len * (.45 + (1 - a) * .55), dx = Math.cos(p.ang) * L / 2, dy = Math.sin(p.ang) * L / 2; c.strokeStyle = p.col; c.lineWidth = (p.w || 7) * a + 1; line(c, [p.x - dx, p.y - dy], [p.x + dx, p.y + dy]); }
    else if (p.k === 'flake') { c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.strokeStyle = p.col; c.lineWidth = 2; c.beginPath(); for (let i = 0; i < 3; i++) { const an = i * Math.PI / 3; c.moveTo(-Math.cos(an) * p.sz, -Math.sin(an) * p.sz); c.lineTo(Math.cos(an) * p.sz, Math.sin(an) * p.sz); } c.stroke(); c.restore(); }
    else if (p.k === 'bolt') { c.save(); c.shadowColor = p.col; c.shadowBlur = 14; c.strokeStyle = p.col; c.lineWidth = p.w * a + 1.5; c.beginPath(); p.pts.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = Math.max(1, p.w * a * .35); c.stroke(); c.restore(); }
    else if (p.k === 'crack') { c.strokeStyle = p.col; c.lineWidth = 2.6; c.beginPath(); for (const seg of p.pts) { c.moveTo(seg[0][0], seg[0][1]); for (const q of seg.slice(1)) c.lineTo(q[0], q[1]); } c.stroke(); }
    else if (PDRAW[p.k]) PDRAW[p.k](c, p, a);
  }
  c.globalAlpha = 1;
}
