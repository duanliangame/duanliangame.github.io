/* v3.0 势拉锯条：屏幕上方中间，分界线越往对方那头推，自己的阶段越高；推到头进入终焉 */
function tugHUD(c) {
  const [A, B] = G.f, max = TUG_MAX(), t = clamp((G.tug || 0) / max, -1, 1), bx = 390, bw = 500, by = 102, bh = 12, mx = bx + bw / 2 + t * bw / 2;
  const zy = G.f.find(f => f.zyT > 0);
  c.save(); c.textBaseline = 'alphabetic';
  c.globalAlpha = hudA('tug', bx - 6, by - 6, bx + bw + 6, by + bh + 30);
  c.fillStyle = 'rgba(13,10,9,.85)'; c.fillRect(bx - 6, by - 6, bw + 12, bh + 34);
  if (zy) { c.save(); c.shadowColor = zy.col; c.shadowBlur = 12 + 8 * Math.sin(G.frame * .25); }
  c.fillStyle = A.col; c.fillRect(bx, by, mx - bx, bh);
  c.fillStyle = B.col; c.fillRect(mx, by, bx + bw - mx, bh);
  if (zy) c.restore();
  c.fillStyle = 'rgba(13,10,9,.55)'; c.fillRect(bx + bw / 2 - 1, by - 3, 2, bh + 6);
  c.fillStyle = BONE; c.fillRect(mx - 2, by - 5, 4, bh + 10);
  c.font = `500 12px ${FU}`;
  const lead = t > 0 ? A : t < 0 ? B : null, lv = lead ? tugLv(lead) : 0;
  for (const d of DROP_LEVELS.slice(1)) for (const sd of [1, -1]) {
    const tx = bx + bw / 2 + sd * (d.min / max) * bw / 2, own = (sd > 0 ? A : B), on = lead === own && lv >= d.lv;
    c.fillStyle = on ? d.color : 'rgba(239,233,223,.35)'; c.fillRect(tx - 1, by - 3, 2, bh + 6);
    if (lead === own && !zy) { c.fillStyle = on ? d.color : MUTE; c.textAlign = d.lv === DROP_LEVELS.length - 1 ? (sd > 0 ? 'right' : 'left') : 'center'; c.fillText(d.lv === CFG.FIN_MIN_LV ? `${d.name} · 奥义` : d.name, tx, by + bh + 16); }
  }
  if (zy) { c.font = `700 14px ${FB}`; c.textAlign = 'center'; c.fillStyle = zy.col; c.fillText(`终焉 · ${zy.ch.name} · 剩 ${Math.ceil(zy.zyT / 60)} 秒`, bx + bw / 2, by + bh + 17); }
  else if (!lead) { c.textAlign = 'center'; c.fillStyle = MUTE; c.fillText('势 · 推到对方那头进入终焉', bx + bw / 2, by + bh + 16); }
  c.restore();
}
const HUDA = {};
function hudA(key, x0, y0, x1, y1, lo = .25) {
  const hit = (G.fr || []).some(r => r[0] < x1 && r[2] > x0 && r[1] < y1 && r[3] > y0);
  const a = HUDA[key] ?? 1; return (HUDA[key] = a + ((hit ? lo : 1) - a) * .2);
}
function fighterRects() {
  return G.f.map(f => { const s = f.ch.scale, [x0, y0] = toScreen(f.x - 46 * s, f.y - 238 * s), [x1, y1] = toScreen(f.x + 48 * s, f.y); return [x0, y0, x1, y1]; });
}
function drawHUD(c) {
  const [A, B] = G.f; G.fr = fighterRects();
  let g = c.createLinearGradient(0, 0, 0, 160); g.addColorStop(0, 'rgba(10,8,7,.66)'); g.addColorStop(.6, 'rgba(10,8,7,.3)'); g.addColorStop(1, 'rgba(10,8,7,0)'); c.fillStyle = g; c.fillRect(0, 0, W, 160);
  g = c.createLinearGradient(0, 620, 0, H); g.addColorStop(0, 'rgba(10,8,7,0)'); g.addColorStop(1, 'rgba(10,8,7,.6)'); c.fillStyle = g; c.fillRect(0, 620, W, 100);
  hpBar(c, A, 40, 24, 500, 1); hpBar(c, B, 740, 24, 500, -1);
  c.fillStyle = 'rgba(13,10,9,.9)'; c.fillRect(590, 14, 100, 68); c.strokeStyle = RED; c.lineWidth = 2; c.strokeRect(591, 15, 98, 66);
  c.textBaseline = 'middle'; c.textAlign = 'center'; c.font = `700 40px ${FN}`; c.fillStyle = BONE;
  c.fillText(CFG.ROUND_TIME > 0 && G.mode !== 'train' ? Math.ceil(Math.max(0, G.timer) / 60) : '∞', 640, 44);
  c.font = `500 12px ${FU}`; c.fillStyle = MUTE; c.fillText(`第 ${G.round} 回合`, 640, 72);
  c.textBaseline = 'alphabetic';
  if (TOUCH) { brkGauge(c, A, 446, 676, 180, 1); brkGauge(c, B, 654, 676, 180, -1); }
  else { brkGauge(c, A, 40, 676, 380, 1); brkGauge(c, B, 860, 676, 380, -1); }
  if (G.rs === 'RS_FIGHT' || G.tug) tugHUD(c);
  for (const a of G.f) if (a.chain) chainHUD(c, a);
  { const hk = TOUCH ? 1.22 : 1, at = (ax, fn) => { if (hk === 1) return fn(); c.save(); c.translate(ax, 100); c.scale(hk, hk); c.translate(-ax, -100); fn(); c.restore(); };   // v4.4：手机上这两行小一圈看不清，按锚点放大
    at(40, () => infoLine(c, A, 40, 1)); at(1240, () => infoLine(c, B, 1240, -1));
    at(284, () => skillRow(c, A, 40, 1)); at(W - 284, () => skillRow(c, B, 1240, -1)); }
  v4HUD(c);
  for (const f of G.f) {
    const [sx, sy] = toScreen(f.x, f.y - 240 * f.ch.scale);
    if (f.chainedBy && f.brk >= chaiCost(f) && G.frame >= f.chaiLock && isHuman(f)) {   // 拆招提示：对方出手的瞬间高亮
      if (chaiLive(f.chainedBy)) { const k = .7 + .3 * Math.sin(G.frame * .9); c.globalAlpha = k; drawIc(c, 'SK_BRK', sx, sy - 44, 46 + k * 6); txt(c, `拆！按 ${brkKey(f)}`, sx, sy, 36, FB, f.col); }
      else { c.globalAlpha = .55; txt(c, `看准出手 · 按 ${brkKey(f)} 拆招`, sx, sy, 22, FB, MUTE); }
      c.globalAlpha = 1;
    }
    if (f.zyT > 0) {   // 终焉：脚下一圈红光
      const [fx, fy] = toScreen(f.x, f.y), k = .5 + .3 * Math.sin(G.frame * .2); c.save(); c.globalAlpha = k; c.strokeStyle = DROP_LEVELS[DROP_LEVELS.length - 1].color; c.lineWidth = 4;
      c.shadowColor = c.strokeStyle; c.shadowBlur = 14; c.beginPath(); c.ellipse(fx, fy, 70 * G.cam.z, 16 * G.cam.z, 0, 0, 7); c.stroke(); c.restore();
    }
    if (f.chain && f.chain.lv >= CFG.FIN_MIN_LV && isHuman(f)) { drawIc(c, f.ch.moves.FIN.id, sx, sy - 40, 42 + Math.sin(G.frame * .3) * 3); txt(c, `按 ${finKey(f)} 终结`, sx, sy, 28, FB, RED); }
  }
  if (G.mode === 'train') {
    c.font = `500 14px ${FU}`; c.textAlign = 'center'; c.fillStyle = MUTE;
    const dm = DUMMY.find(d => d.key === G.dummy);
    otxt(c, `训练模式 · 木桩：${dm ? dm.name : ''}${TOUCH ? '' : ' · Esc 暂停'}`, 640, TOUCH ? 610 : 668);
    // v5.1：每出一招在最下方显示的招式数据（发生 / 持续 / 收招 / 伤害 / 势）已删掉（作者要求）；帧数据在「招式与系统」和「设定 ID 表」里查
    c.textAlign = 'right'; c.font = `500 12px ${FU}`;
    if (!B.chain) { c.save(); c.globalAlpha = hudA('log', W - 420, 140, W - 30, 290); G.log.forEach((l, i) => { c.fillStyle = `rgba(239,233,223,${.9 - i * .1})`; otxt(c, l, W - 40, 156 + i * 18); }); c.restore(); }
  }
}
const popW = p => { let n = 0; for (const ch of p.text) n += ch.charCodeAt(0) > 255 ? 1 : .56; return n * p.size + 12; };
function drawPops(c, world) {
  c.textBaseline = 'alphabetic';
  const t = G.camT, hw = W / (2 * t.z), boxes = [];
  for (let i = G.pops.length - 1; i >= 0; i--) {   // v4.4：新的在原位，旧的往上让，避免几行字叠在一起（只影响画面）
    const p = G.pops[i]; if (!!p.w !== world) continue;
    const x = world ? clamp(p.x, t.cx - hw + 110 / t.z, t.cx + hw - 110 / t.z) : p.x, w = popW(p), h = p.size * 1.02;
    let y = p.y - (1 - p.life / p.max) * 36 + (p.oy || 0), moved = true;
    for (let k = 0; moved && k < 8; k++) { moved = false; for (const q of boxes) if (Math.abs(q.x - x) < (q.w + w) / 2 && y > q.y - q.h - h * .15 && y - h < q.y + 2) { y = q.y - q.h - 2; moved = true; } }
    const want = y - (p.y - (1 - p.life / p.max) * 36); p.oy = p.oy === undefined ? want : p.oy + (want - p.oy) * .5;   // 第一次直接让到位，之后平滑
    const yy = p.y - (1 - p.life / p.max) * 36 + p.oy;
    boxes.push({ x, y: Math.min(y, yy), w, h });
    const a = Math.min(1, p.life / 18) * Math.min(1, (p.max - p.life) / 5 + .3);
    c.globalAlpha = a; txt(c, p.text, x, yy, p.size, p.font, p.col, 'center', Math.max(4, p.size / 7), p.font === FN ? 700 : p.font === FU ? 700 : 400);
  }
  c.globalAlpha = 1;
}
function drawBanner(c) {
  const b = G.banner; if (!b || G.page === 'PG_PAUSE') return;
  const t = b.max - b.life, sc = t < 8 ? 1.5 - t / 8 * .5 : 1, a = Math.min(1, b.life / 14) * (t > 26 ? Math.max(.5, 1 - (t - 26) / 16) : 1);   // v4.4：亮相后淡到半透明，不挡人
  const k = TOUCH ? .72 : 1;   // 手机上小一号
  c.save(); c.globalAlpha = a; c.translate(640, TOUCH ? 300 : 340); c.scale(k, k);
  c.fillStyle = 'rgba(13,10,9,.55)'; c.fillRect(-640 / k, -85, 1280 / k, b.sub ? 200 : 170);
  c.scale(sc, sc); c.textBaseline = 'middle';
  if (b.stamp) { c.save(); c.rotate(-.05); c.fillStyle = 'rgba(232,67,43,.94)'; c.beginPath(); c.moveTo(-250, -78); c.lineTo(236, -92); c.lineTo(268, -46); c.lineTo(250, 66); c.lineTo(-238, 80); c.lineTo(-272, 22); c.closePath(); c.fill();
    c.fillStyle = 'rgba(13,10,9,.35)'; for (let i = 0; i < 5; i++) c.fillRect(-240 + i * 110, 52 - i * 4, 70, 4); c.restore(); }
  txt(c, b.text, 0, 0, 130, FB, b.col, 'center', 12);
  if (b.sub) txt(c, b.sub, 0, 92 / sc, 26, FU, BONE, 'center', 5, 500);
  c.restore();
}
