/* HUD：技能冷却（每人三格） */
function skillRow(c, f, x, s) {   // 和外援 / 特性同一行，放在血条下方靠中间（不挡连段数字）
  const y = 119, x0 = s > 0 ? 302 : W - 302;
  c.save(); c.globalAlpha = hudA('sk' + f.idx, s > 0 ? x0 - 18 : x0 - 82, 100, s > 0 ? x0 + 82 : x0 + 18, 150);
  SK_SLOTS.forEach(([k, lab], i) => {
    const m = f.ch.moves[altKey(f, k)]; if (!m) return; const cd = (f.cd && f.cd[k]) || 0, cx = x0 + s * i * 32;
    c.fillStyle = 'rgba(13,10,9,.8)'; c.beginPath(); c.arc(cx, y, 14.5, 0, 7); c.fill();
    drawIc(c, m.id, cx, y, 25, true, cd > 0);
    if (cd > 0) {
      c.fillStyle = 'rgba(13,10,9,.62)'; c.beginPath(); c.moveTo(cx, y); c.arc(cx, y, 14.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (cd / m.cd)); c.closePath(); c.fill();
      c.font = `700 12px ${FN}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = BONE; otxt(c, cd < 60 ? (cd / 60).toFixed(1) : Math.ceil(cd / 60), cx, y + 1);
    } else { c.strokeStyle = f.col; c.lineWidth = 2; c.beginPath(); c.arc(cx, y, 15.5, 0, 7); c.stroke(); }
    c.font = `600 10px ${FU}`; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = cd > 0 ? MUTE : BONE; otxt(c, lab, cx, y + 27);
  });
  c.restore(); c.textBaseline = 'alphabetic';
}
/* AI：远距离用技能、躲技能 */
function aiSkill(ai, me, op, dist, dz, tw, aw) {
  if (ai.cd > 0) return null;
  for (const k of ['S', 'BS', 'FS']) {
    const m = me.ch.moves[k]; if (!m || !m.ai || (me.cd && me.cd[k] > 0)) continue;
    if (dist >= m.ai[0] && dist <= m.ai[1] && (Math.abs(dz) < 28 || m.sk && (m.sk.type === 'strike' || m.sk.type === 'ring')) && Math.random() < .03 * ai.P.agg + .006) {
      const o = { held: {}, pressed: { s: true } }; if (k === 'FS') o.held[tw] = true; if (k === 'BS') o.held[aw] = true; ai.cd = randi(18, 40); return o;
    }
  }
  return null;
}
function aiDodge(ai, me, op) {
  const inc = G.ents.find(e => e.id === 'SK' && e.owner === op && !e.done && Math.abs(me.z - e.z) < 36 &&
    ((e.sk === 'proj' && Math.sign(me.x - e.x) === Math.sign(e.vx) && Math.abs(me.x - e.x) < 230) || (e.sk === 'strike' && e.t < e.delay && Math.abs(me.x - e.x) < e.r + 30) || (e.sk === 'zone' && e.zk === 'pull' && Math.abs(me.x - e.x) < e.r * 2)));
  if (!inc || ai.seenSk === inc) return null;
  ai.seenSk = inc; const r = Math.random(), o = { held: {}, pressed: {} };
  if (r > .35 + .5 * ai.P.parry) return null;
  if (inc.sk === 'strike' || inc.sk === 'zone') { ai.fleeT = 22; ai.fleeDir = me.x >= inc.x ? 'right' : 'left'; o.held[ai.fleeDir] = true; return o; }
  if (r < .3) { o.dash = me.z < CFG.Z_MAX * .25 ? 'SIDE_D' : me.z > CFG.Z_MAX * .75 ? 'SIDE_U' : (r < .15 ? 'SIDE_U' : 'SIDE_D'); return o; }
  o.dash = 'BDASH'; return o;
}
/* 角色专属打击特效 */
function hitFx(a, x, y, pw) {
  const fx = CH_FX[a.ch.id], n = 3 + Math.round(pw * .5);
  if (fx === 'fire') for (let i = 0; i < n + 2; i++) G.parts.push({ k: 'dust', x: x + rand(-12, 12), y: y + rand(-12, 12), vx: rand(-1.6, 1.6), vy: -rand(1.2, 3.4), g: -.03, life: 30, max: 30, col: i % 2 ? 'rgba(255,150,60,' : 'rgba(255,210,110,', sz: rand(3, 6) });
  else if (fx === 'water') { for (let i = 0; i < n + 3; i++) { const an = rand(-Math.PI * .95, -Math.PI * .05), v = rand(3, 8); G.parts.push({ k: 'drop', x, y, vx: Math.cos(an) * v, vy: Math.sin(an) * v, g: .42, life: 30, max: 30, col: i % 3 ? '#8fe6dc' : '#dff3ef', sz: rand(2.4, 4.4) }); } ring(x, y, 'rgba(143,230,220,.8)', 4, 54, 12); }
  else if (fx === 'rock') for (let i = 0; i < n; i++) G.parts.push({ k: 'chip', x, y, vx: a.face * rand(1, 6) + rand(-2, 2), vy: -rand(2, 7), g: .5, life: 36, max: 36, col: i % 2 ? '#c2a77a' : '#7d6a4c', sz: rand(3, 6), rot: rand(0, 6), vr: rand(-.3, .3) });
  else if (fx === 'shadow') for (let i = 0; i < 2 + (pw > 7 ? 1 : 0); i++) G.parts.push({ k: 'slash', x: x + rand(-10, 10), y: y + rand(-14, 14), vx: 0, vy: 0, g: 0, ang: rand(-.9, .9) + i * 1.4, len: 70 + pw * 5, life: 14, max: 14, col: i ? '#8399de' : '#e6ebff' });
  else if (fx === 'sound') { ring(x, y, '#e8c45a', 6, 60 + pw * 5, 16); ring(x, y, '#4fc08a', 2, 36 + pw * 4, 12); }
  else if (fx === 'frost') for (let i = 0; i < n; i++) G.parts.push({ k: 'flake', x: x + rand(-8, 8), y: y + rand(-8, 8), vx: rand(-3.5, 3.5), vy: rand(-4, 1), g: .1, life: 32, max: 32, sz: rand(3.5, 6.5), rot: rand(0, 6), vr: rand(-.2, .2), col: i % 2 ? '#e6f9ff' : '#9fe3ff' });
  else if (fx === 'thunder') { fxBolt(x, y, '#d9b8ff', .6); spark(x, y, '#ffe066', 6, 7); }
  else if (fx === 'wind') { spark(x, y, '#fdf0cf', n, 8); for (let i = 0; i < 4; i++) G.parts.push({ k: 'feather', x, y, vx: a.face * rand(1, 4) + rand(-2, 2), vy: -rand(1, 4), g: .12, life: 30, max: 30, sz: rand(6, 10), rot: rand(0, 6), vr: rand(-.2, .2), col: i % 2 ? '#f4e4b8' : '#d9a441' }); }
  else if (fx === 'moon') { ring(x, y, '#c3cdf2', 4, 40 + pw * 4, 12); for (let i = 0; i < 4; i++) G.parts.push({ k: 'slash', x, y, vx: 0, vy: 0, g: 0, ang: rand(-1.4, 1.4), len: 40 + pw * 4, life: 12, max: 12, w: 2, col: i % 2 ? '#ffe9a8' : '#e8ecff' }); }
  else if (fx === 'thread') for (let i = 0; i < 3; i++) G.parts.push({ k: 'slash', x: x + rand(-10, 10), y: y + rand(-14, 14), vx: 0, vy: 0, g: 0, ang: rand(-.8, .8) + i * 1.1, len: 56 + pw * 5, life: 13, max: 13, w: 3, col: i % 2 ? '#d58fc6' : '#f8e6f4' });
  else if (fx === 'metal') { spark(x, y, '#e6f2f8', n, 8); for (let i = 0; i < 4; i++) G.parts.push({ k: 'chip', x, y, vx: a.face * rand(1, 5), vy: -rand(2, 6), g: .5, life: 26, max: 26, col: i % 2 ? '#9fb4c2' : '#d8d0c0', sz: rand(3, 5), rot: rand(0, 6), vr: rand(-.3, .3) }); }
  skHit(a, x, y, pw);
}
function fxBolt(x, y, col, s = 1) {
  const pts = [], x0 = x + rand(-40, 40) * s, y0 = y - 300 * s, n = 7;
  for (let i = 0; i <= n; i++) { const u = i / n; pts.push([lerp(x0, x, u) + (i && i < n ? rand(-16, 16) * s : 0), lerp(y0, y, u)]); }
  G.parts.push({ k: 'bolt', x, y, vx: 0, vy: 0, g: 0, pts, w: 7 * s, life: 12, max: 12, col });
  ring(x, y, col, 4, 70 * s, 12);
}
function fxWall(x, y, dir) {
  const segs = [];
  for (let i = 0; i < 7; i++) { let px = x, py = y + rand(-24, 24); const seg = [[px, py]], an = rand(-1.3, 1.3); for (let k = 0; k < 4; k++) { px += dir * rand(3, 12); py += Math.sin(an) * rand(10, 24) + rand(-6, 6); seg.push([px, py]); } segs.push(seg); }
  G.parts.push({ k: 'crack', x, y, vx: 0, vy: 0, g: 0, pts: segs, life: 70, max: 70, col: 'rgba(239,233,223,.9)' });
  for (let i = 0; i < 12; i++) G.parts.push({ k: 'chip', x, y: y + rand(-30, 30), vx: dir * rand(2, 7), vy: -rand(1, 6), g: .5, life: 40, max: 40, col: '#a89c8a', sz: rand(3, 6), rot: rand(0, 6), vr: rand(-.3, .3) });
  ring(x, y, BONE, 8, 120, 18);
}
function drawAura(c, f) {
  const s = f.ch.scale, cy = f.y - 110 * s, r = 130 * s * (1 + .06 * Math.sin(G.frame * .3)), p = rgbp(f.col);
  const g = c.createRadialGradient(f.x, cy, 10, f.x, cy, r); g.addColorStop(0, p + '.38)'); g.addColorStop(1, p + '0)');
  c.fillStyle = g; c.beginPath(); c.ellipse(f.x, cy, r * .72, r, 0, 0, 7); c.fill();
}
function drawFalcon(c, e) {
  if (e.t <= 30) {
    const u = e.t / 30; c.save(); c.fillStyle = `rgba(0,0,0,${.2 + u * .35})`; c.beginPath(); c.ellipse(e.tx, gy(e.tz) + 2, 20 + u * 34, 6 + u * 4, 0, 0, 7); c.fill();
    c.strokeStyle = '#9db4c8'; c.setLineDash([6, 6]); c.lineWidth = 2; c.beginPath(); c.ellipse(e.tx, gy(e.tz) + 2, 64, 13, 0, 0, 7); c.stroke(); c.setLineDash([]); c.restore();
  }
  const ang = e.t <= 30 ? .62 : -.6, fl = Math.sin(e.t * .8) * .3;
  c.save(); c.translate(e.x, e.y); c.scale(e.face, 1); c.rotate(ang); c.scale(1.4, 1.4);
  c.fillStyle = '#4e3d2c'; c.beginPath(); c.moveTo(-6, -2); c.quadraticCurveTo(-26, -34 - fl * 20, -54, -26 - fl * 20); c.quadraticCurveTo(-30, -10, -6, 4); c.fill();
  c.beginPath(); c.moveTo(-6, 2); c.quadraticCurveTo(-24, 30 + fl * 20, -50, 24 + fl * 20); c.quadraticCurveTo(-28, 8, -6, 6); c.fill();
  c.fillStyle = '#7a6248'; c.beginPath(); c.ellipse(0, 0, 26, 9, 0, 0, 7); c.fill();
  c.fillStyle = '#4e3d2c'; c.beginPath(); c.moveTo(-24, -4); c.lineTo(-38, -9); c.lineTo(-38, 9); c.lineTo(-24, 4); c.fill();
  c.fillStyle = BONE; c.beginPath(); c.ellipse(18, -1, 9, 7, 0, 0, 7); c.fill();
  c.fillStyle = '#f0b43c'; c.beginPath(); c.moveTo(26, -3); c.lineTo(34, 1); c.lineTo(25, 3); c.fill();
  c.fillStyle = INK; c.fillRect(19, -4, 3, 3);
  c.restore();
}
function drawFighter(c, f) { return CFG.SKETCH ? drawFighterSketch(c, f) : drawFighterFlat(c, f); }
