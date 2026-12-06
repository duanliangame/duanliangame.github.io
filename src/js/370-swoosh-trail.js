/* ---- 挥招拖尾：刃尖的轨迹绕肩膀按角度插值，画成弧线（不再是折线） ---- */
function wpSmooth(s0) {
  const out = [s0[0]];
  for (let i = 1; i < s0.length; i++) {
    const a = s0[i - 1], b = s0[i], pa = a.pv, pb = b.pv;
    if (!pa || !pb) { out.push(b); continue; }
    const r0 = Math.hypot(a[0] - pa[0], a[1] - pa[1]), r1 = Math.hypot(b[0] - pb[0], b[1] - pb[1]), t0 = Math.atan2(a[1] - pa[1], a[0] - pa[0]);
    let dt = Math.atan2(b[1] - pb[1], b[0] - pb[0]) - t0; while (dt > Math.PI) dt -= Math.PI * 2; while (dt < -Math.PI) dt += Math.PI * 2;
    const n = Math.min(8, Math.max(1, Math.ceil(Math.abs(dt) / .16)));
    for (let j = 1; j <= n; j++) { const u = j / n, r = lerp(r0, r1, u), t = t0 + dt * u; out.push([lerp(pa[0], pb[0], u) + Math.cos(t) * r, lerp(pa[1], pb[1], u) + Math.sin(t) * r]); }
  }
  return out;
}
drawSwoosh = function (c, f) {
  if (f.swoosh.length < 2) return; const s = wpSmooth(f.swoosh);
  c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
  const tr = SK_TRAIL[CH_FX[f.ch.id]];
  if (tr) tr(c, s);
  else for (let i = 1; i < s.length; i++) { const u = i / s.length; c.globalAlpha = u * .7; c.strokeStyle = i >= s.length - 2 ? '#fff' : f.col; c.lineWidth = 2 + u * 10; line(c, s[i - 1], s[i]); }
  c.restore();
};

