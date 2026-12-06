/* ============================================================
   v4.4 画面精度：发光火花、三层冲击环、刀光斩痕、命中闪光与星芒、飞行物光晕拖尾、刀光弧外晕
   只动画面（G.parts 和绘制），随机数用 rand()，不碰对战状态；联机两边各画各的。低画质保持原样。
   ============================================================ */
const FXHI = () => CFG.GRAPHICS !== 'low';
function fxLens(c, hl, hw) { c.beginPath(); c.moveTo(-hl, 0); c.quadraticCurveTo(0, -hw, hl, 0); c.quadraticCurveTo(0, hw, -hl, 0); c.fill(); }
function fxTaper(c, hx, hy, tx, ty, w) {   // 头粗尾尖的一道光
  const dx = hx - tx, dy = hy - ty, d = Math.hypot(dx, dy) || 1, nx = -dy / d * w / 2, ny = dx / d * w / 2;
  c.beginPath(); c.moveTo(tx, ty); c.lineTo(hx + nx, hy + ny); c.arc(hx, hy, w / 2, Math.atan2(ny, nx), Math.atan2(ny, nx) + Math.PI, true); c.closePath(); c.fill();
}
const FX_DRAW = {
  spark(c, p, a) {
    const tx = p.x - p.vx * 2.4, ty = p.y - p.vy * 2.4, w = p.sz * (.6 + a * .5);
    c.lineCap = 'round'; c.globalAlpha = a * .28; c.strokeStyle = p.col; c.lineWidth = w * 2.8; line(c, [p.x, p.y], [lerp(p.x, tx, .7), lerp(p.y, ty, .7)]);
    c.globalAlpha = a; c.fillStyle = p.col; fxTaper(c, p.x, p.y, tx, ty, w * 1.3);
    c.fillStyle = 'rgba(255,252,236,.95)'; fxTaper(c, p.x, p.y, lerp(p.x, tx, .55), lerp(p.y, ty, .55), Math.max(1, w * .55));
  },
  ring(c, p, a) {
    const u = 1 - a, r = lerp(p.r0, p.r1, 1 - Math.pow(1 - u, 3)), lw = 7 * a + 1;
    c.strokeStyle = p.col; c.beginPath(); c.arc(p.x, p.y, r, 0, 7);
    c.globalAlpha = a * .22; c.lineWidth = lw * 3.2; c.stroke();
    c.globalAlpha = a; c.lineWidth = lw; c.stroke();
    if (a > .4) { c.globalAlpha = (a - .4) * 1.5; c.strokeStyle = 'rgba(255,253,244,1)'; c.lineWidth = Math.max(1, lw * .32); c.stroke(); }
  },
  slash(c, p, a) {
    const L = p.len * (.45 + (1 - a) * .55), w = (p.w || 7) * a + 1.5;
    c.save(); c.translate(p.x, p.y); c.rotate(p.ang); c.fillStyle = p.col;
    c.globalAlpha = a * .25; fxLens(c, L * .56, w * 2.6);
    c.globalAlpha = a; fxLens(c, L / 2, w * 1.25);
    c.fillStyle = 'rgba(255,253,244,.95)'; fxLens(c, L * .38, Math.max(1, w * .4));
    c.restore();
  },
  bloom(c, p, a) {   // 命中点的一团光：白芯 → 角色色 → 透明
    const r = p.r * (.55 + (1 - a) * .65), g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
    g.addColorStop(0, `rgba(255,252,240,${a})`); g.addColorStop(.3, p.c + (a * .6) + ')'); g.addColorStop(1, p.c + '0)');
    c.globalAlpha = 1; c.fillStyle = g; c.beginPath(); c.arc(p.x, p.y, r, 0, 7); c.fill();
  },
  glint(c, p, a) {   // 十字星芒：横长竖短，越来越细
    const s = p.r * (.7 + (1 - a) * .5);
    c.save(); c.translate(p.x, p.y); c.rotate(p.rot);
    c.fillStyle = p.c + (a * .45) + ')'; fxLens(c, s, s * .16); c.rotate(Math.PI / 2); fxLens(c, s * .55, s * .13);
    c.globalAlpha = a; c.fillStyle = 'rgba(255,253,244,1)'; fxLens(c, s * .55, s * .06); c.rotate(-Math.PI / 2); fxLens(c, s * .9, s * .07);
    c.restore();
  },
};
Object.assign(FX_DRAW, {
  gust(c, p, a) {   // 地面气旋：一前一后两段压扁的弧往外扩
    const u = 1 - a, rx = lerp(p.r, p.r1, 1 - Math.pow(1 - u, 2)), ry = rx * .22;
    c.strokeStyle = p.col + '.9)'; c.lineCap = 'round'; c.lineWidth = 1.5 + a * 5;
    c.beginPath(); c.ellipse(p.x, p.y, rx, ry, 0, Math.PI * 1.08, Math.PI * 1.92); c.stroke();
    c.lineWidth = 1 + a * 3; c.beginPath(); c.ellipse(p.x, p.y, rx * .78, ry * .78, 0, Math.PI * .12, Math.PI * .88); c.stroke();
  },
  streak(c, p, a) { const d = Math.hypot(p.vx, p.vy) || 1; c.fillStyle = p.col + '.85)'; fxTaper(c, p.x, p.y, p.x - p.vx / d * p.len, p.y - p.vy / d * p.len, 3.5 * a + 1); },
});
Object.assign(PDRAW, { bloom: FX_DRAW.bloom, glint: FX_DRAW.glint, gust: FX_DRAW.gust, streak: FX_DRAW.streak });
{ const D0 = drawParts; drawParts = function (c) {
  if (!FXHI()) return D0(c);
  const rest = [];
  c.save();
  for (const p of G.parts) {
    if (p.delay > 0) continue;
    const f = FX_DRAW[p.k]; if (!f) { rest.push(p); continue; }
    const a = clamp(p.life / p.max, 0, 1); c.globalAlpha = a; f(c, p, a);
  }
  c.restore();
  const all = G.parts; G.parts = rest; try { D0(c); } finally { G.parts = all; }
}; }
/* 命中：在原有火花、角色特效、兵器特效之外，再加一团柔光（硬边的冲击星形由 v4.3.1 的 drawDuelImpact 画，这里不重复） */
const fxCol = f => rgbp(((SK[f.ch.id] && SK[f.ch.id].ghost) || f.col || '#efe9df').slice(0, 7));
{ const H1 = hitFx; hitFx = function (a, x, y, pw) {
  H1(a, x, y, pw);
  if (!FXHI() || (G.demo && G.parts.length > 220)) return;
  const col = fxCol(a);
  P_ADD({ k: 'bloom', x, y, r: 40 + pw * 6, c: col, life: 9, max: 9 });
}; }
/* 飞行物：身后拖一道渐隐的光，头上一圈光晕（只记在画面这边，不进对战状态） */
const ENT_TRAIL = new WeakMap();
{ const E0 = drawEnt; drawEnt = function (c, e) {
  if (FXHI() && e.id === 'SK' && e.sk === 'proj' && !e.ground && e.y != null) {
    let t = ENT_TRAIL.get(e); if (!t) ENT_TRAIL.set(e, t = []);
    const last = t[t.length - 1]; if (!last || Math.abs(last[0] - e.x) > .5) { t.push([e.x, e.y]); if (t.length > 9) t.shift(); }
    const own = e.owner && e.owner.ch ? e.owner : null, col = own ? fxCol(own) : 'rgba(239,233,223,';
    const zk = zs(e.z ?? CFG.Z_MAX / 2), gz = gy(e.z ?? CFG.Z_MAX / 2);
    c.save(); c.globalAlpha = clamp(e.alpha ?? 1, 0, 1); c.translate(e.x, gz); c.scale(zk, zk); c.translate(-e.x, -gz);
    if (t.length > 1) { skRibbon(c, t, 1, 22, col + '.22)'); skRibbon(c, t, .5, 9, col + '.55)'); }
    const r = 34 + Math.sin(G.frame * .5) * 3, g = c.createRadialGradient(e.x, e.y, 0, e.x, e.y, r);
    g.addColorStop(0, 'rgba(255,252,240,.55)'); g.addColorStop(.4, col + '.3)'); g.addColorStop(1, col + '0)');
    c.fillStyle = g; c.beginPath(); c.arc(e.x, e.y, r, 0, 7); c.fill();
    c.restore();
  }
  E0(c, e);
}; }
/* 隼在空中：身后拖两道风带（只在画面这边记轨迹） */
const AIR_TRAIL = new WeakMap();
{ const F0 = drawFighterAt; drawFighterAt = function (c, f) {
  if (FXHI() && f.ch && f.ch.jumper) {
    let t = AIR_TRAIL.get(f); if (!t) AIR_TRAIL.set(f, t = []);
    const s = f.ch.scale;
    if (!f.grounded && f.state !== 'ST_KO') { const q = t[t.length - 1]; if (!q || Math.hypot(q[0] - f.x, q[1] - f.y) > 2) { t.push([f.x, f.y]); if (t.length > 11) t.shift(); } }
    else if (t.length) t.splice(0, 2);
    if (t.length > 2) { c.save(); skRibbon(c, t.map(q => [q[0], q[1] - 120 * s]), 1, 42, 'rgba(244,228,184,.3)'); skRibbon(c, t.map(q => [q[0], q[1] - 60 * s]), .5, 20, 'rgba(217,164,65,.45)'); skRibbon(c, t.map(q => [q[0], q[1] - 120 * s]), .5, 7, 'rgba(255,248,225,.8)'); c.restore(); }
  }
  F0(c, f);
}; }
/* 刀光弧：先铺一层更宽更淡的外晕，再画原来的弧 */
{ const A0 = PDRAW.arc; PDRAW.arc = function (c, p, a) { if (FXHI()) A0(c, { ...p, w: p.w * 1.9, r: p.r + p.w * .45 }, a * .22); A0(c, p, a); }; }

