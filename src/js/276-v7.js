/* ---------- v7.0：缚、篆的 HUD · 电脑应对（断链、躲字、放风筝）· 雷带电 ----------
   HUD 只画，不进 simStep；电脑只在 AI 里用 Math.random；雷带电在 onHit 外包里（对战逻辑，确定）。 */

/* 机制文字（HUD 信息行）：缚 = 拴住剩几秒 / 飞钩冷却；篆 = 已写笔画和能成的字 */
{ const MT = mechText; mechText = function (f) {
  if (f.ch.mech.id === 'MECH_TETHER') return f.teth ? (f.teth.nail ? '锁链 · 钉住（专属键收链）' : '锁链 · 链距 ' + Math.round(f.teth.len)) : '锁链 · 专属键飞钩';
  if (f.ch.dual && f.yanPoint) return f.pan ? '逆盘 · 挒可引回落点' : '顺盘 · 已定落点';
  if (f.ch.mech.id === 'MECH_SCRIPT') { const w = zhuanWord(f.strokes); return w ? `落笔成字 ·「${w}」可落款` : '落笔成字 · 按笔顺写字'; }
  return MT(f);
}; }
{ const MS = mechShort; mechShort = function (f) {
  if (f.ch.mech.id === 'MECH_TETHER') {
    const T = f.teth;
    if (T) return { t: `${T.nail ? '钉住' : '链距 ' + Math.round(T.len)} ${Math.max(0, (T.life - T.t) / 60).toFixed(1)}s`, on: true };
    return f.cd.F > 0 ? { t: `飞钩 ${Math.ceil(f.cd.F / 60)}s`, on: false } : { t: '可甩飞钩', on: false };
  }
  if (f.ch.mech.id === 'MECH_SCRIPT') {
    const s = f.strokes || '', w = zhuanWord(s);
    if (w) return { t: `「${w}」可落款`, on: !(f.cd.Z > 0) };
    if (!s) return { t: f.cd.Z > 0 ? `落款 ${Math.ceil(f.cd.Z / 60)}s` : '写笔画', on: false };
    const nx = zhuanNext(s)[0];   // 只写最近的一个字：手机上这一行很短，下一笔按什么看头顶的米字格
    return { t: [...s].map(k => ZHUAN_STROKE[k]).join('') + (nx ? ' → ' + nx[0] : ' · 写错了'), on: false };
  }
  return MS(f);
}; }

/* HUD：缚的链子张力条（血条下，和别人的机制条同一位置）；篆的米字格（跟在头顶，对手也看得见） */
function v7HUD(c) {
  for (const f of G.f) {
    if (f.state === 'ST_KO' && !f.teth && !f.strokes) continue;
    const side = f.idx ? -1 : 1, x0 = f.idx ? 1240 : 40, bx = side > 0 ? x0 : x0 - 220;
    if (f.ch.tether) {
      const T = f.teth, k = T ? 1 - T.t / Math.max(1, T.life) : 1 - (f.cd.F || 0) / CFG.FU_HOOK_CD, w = 220 * clamp(k, 0, 1);
      c.fillStyle = 'rgba(13,10,9,.7)'; c.fillRect(bx, 52, 220, 7);
      c.fillStyle = T ? (T.nail ? '#d0734a' : '#f3d9c6') : k >= 1 ? '#9aa3ab' : '#59616a'; c.fillRect(side > 0 ? x0 : x0 - w, 52, w, 7);
      if (T && T.strain > 0) {   // 绷紧累积：满了链子就断（对手那边也看得见）
        const sw = 220 * clamp(T.strain / CFG.FU_STRAIN, 0, 1); c.fillStyle = G.frame % 10 < 5 ? '#ff8a6a' : '#e8432b'; c.fillRect(side > 0 ? x0 : x0 - sw, 60, sw, 3);
      }
      for (let i = 0; i < 11; i++) { c.fillStyle = 'rgba(239,233,223,.35)'; c.fillRect(bx + i * 22, 52, 1, 7); }   // 链节刻度
    }
    if (f.ch.scribe && (f.strokes || (f.cd.Z > 0 && isHuman(f))) && !(f.move && f.move.id === 'MV_ZHUAN_ZS')) zhuanGrid(c, f);   // 落款动作里有大印纸，不再叠小格子
  }
}
function zhuanGrid(c, f) {
  const s = f.strokes || '', w = zhuanWord(s), [sx, sy] = toScreen(f.x, f.y - 302 * f.ch.scale), z = clamp(G.cam.z, .7, 1.1);
  const S = 58 * z, x = sx - S / 2 + f.face * -54 * z, y = sy - S;
  c.save(); c.globalAlpha = .92;
  c.fillStyle = ZHUAN_PAPER; c.fillRect(x, y, S, S);
  c.strokeStyle = w ? ZHUAN_SEAL : 'rgba(22,22,28,.75)'; c.lineWidth = w ? 4 : 2; c.strokeRect(x, y, S, S);
  c.strokeStyle = 'rgba(200,50,44,.35)'; c.lineWidth = 1; c.setLineDash([3, 3]);   // 米字格
  line(c, [x, y + S / 2], [x + S, y + S / 2]); line(c, [x + S / 2, y], [x + S / 2, y + S]); line(c, [x, y], [x + S, y + S]); line(c, [x + S, y], [x, y + S]); c.setLineDash([]);
  if (w) { c.font = `400 ${Math.round(S * .82)}px ${FB}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = ZHUAN_INK; c.fillText(w, x + S / 2, y + S * .54); }
  else {   // 按笔顺把写过的笔画画在格子里（第几笔放第几个位置）
    c.lineCap = 'round'; c.strokeStyle = ZHUAN_INK; c.lineWidth = 5 * z;
    [...s].forEach((k, i) => {
      const cx = x + S * (.3 + (i % 2) * .4), cy = y + S * (.3 + Math.floor(i / 2) * .4), r = S * .16;
      if (k === 'h') line(c, [cx - r, cy], [cx + r, cy]); else if (k === 's') line(c, [cx, cy - r], [cx, cy + r]);
      else if (k === 'p') { c.beginPath(); c.moveTo(cx + r * .6, cy - r); c.quadraticCurveTo(cx, cy, cx - r, cy + r); c.stroke(); }
      else if (k === 'n') { c.beginPath(); c.moveTo(cx - r, cy - r); c.quadraticCurveTo(cx, cy + r * .2, cx + r, cy + r); c.stroke(); }
      else { c.fillStyle = ZHUAN_INK; c.beginPath(); c.arc(cx, cy, 3.5 * z, 0, 7); c.fill(); }
    });
  }
  c.font = `700 17px ${FU}`; c.textAlign = 'center'; c.textBaseline = 'bottom';   // 格子上面一行字：17px（手机上约 11px）；放上面不压招式横幅
  const label = w ? (f.cd.Z > 0 ? `落款 ${(f.cd.Z / 60).toFixed(1)}s` : '按专属键落款') : s ? (zhuanNext(s).slice(0, 2).map(([wd, k]) => `${wd}·${ZHUAN_KEY[k]}`).join('  ') || '写错了') : `落款 ${(f.cd.Z / 60).toFixed(1)}s`;
  c.fillStyle = w ? '#ffd2c8' : BONE; otxt(c, label, x + S / 2, y - 4);
  if (s && f.inkT > 0) { c.fillStyle = 'rgba(22,22,28,.75)'; c.fillRect(x, y + S - 4, S * f.inkT / CFG.ZHUAN_DRY, 4); }   // 墨还剩多久干
  c.restore();
}
{ const H0 = v4HUD; v4HUD = function (c) { H0(c); v7HUD(c); }; }

/* 电脑：被拴住找机会断链；篆的字影落下来时走开；远程的人被贴身时往后拉开（放风筝）。
   v7.0 平衡：原来还有「篆写到 2 笔就冲上去打断」，实测对手冲过去反被篆打反击（篆电脑对打胜率 78% → 去掉后 59%），删了。 */
function aiVs7(ai, me, op, dist, tw, aw) {
  const P = ai.P, R = Math.random();
  if (G.rs !== 'RS_FIGHT' || me.chainedBy || me.state === 'ST_KO') return null;
  const a = fuBy(me);
  if (a && me.brk >= CFG.FU_SNAP_COST && !a.yank && R < .01 + .045 * P.smart * (a.teth.nail ? 1.6 : 1)) return { held: {}, pressed: { brk: true } };
  if (!['ST_IDLE', 'ST_WALK'].includes(me.state)) return null;
  const w = G.ents.find(e => e.id === 'SK' && e.sk === 'word' && e.owner === op && e.delay && e.t < e.delay - 3 && Math.abs(e.x - me.x) < e.r + 40 && Math.abs(e.z - me.z) < (e.rz || 40) + 10);
  if (w && ai.wSeen !== w) { ai.wSeen = w; ai.wDodge = R < .25 + .5 * P.smart; }   // 每个字只判断一次躲不躲（每帧掷骰会几乎必躲）
  if (w && ai.wDodge) {
    if (!me.ch.noEvade && !(me.evCD > 0)) return { held: {}, pressed: {}, dash: me.z > CFG.Z_MAX / 2 ? 'SIDE_U' : 'SIDE_D' };
    return { held: { [me.x > w.x ? 'right' : 'left']: true }, pressed: {} };
  }
  if (me.ch.ranged && dist < 180 && op.state === 'ST_WALK' && Math.sign(op.wv || 0) === Math.sign(me.x - op.x) && R < .03 + .06 * P.smart) {   // 放风筝：背后还有地方才退
    const room = me.face > 0 ? me.x - CFG.WALL_L : CFG.WALL_R - me.x;
    if (room > 260) return !me.ch.noEvade && !(me.evCD > 0) ? { held: {}, pressed: {}, dash: 'BDASH' } : { held: { [aw]: true }, pressed: {} };
    if (!me.ch.noEvade && !(me.evCD > 0)) return { held: {}, pressed: {}, dash: me.z > CFG.Z_MAX / 2 ? 'SIDE_U' : 'SIDE_D' };
  }
  return null;
}

/* 雷（v7.0 补强）：蓄到 2 段起身上带电——蓄力中挨的第一下只掉血不硬直，近身打过来的人被电麻 */
Object.assign(CFG, { LEI_ZAP_STUN: 14 });
{ const OH = onHit; onHit = function (a, d, m) {
  if (d.ch.stance === 'charge' && d.state === 'ST_STANCE' && chargeLv(d) >= 2 && !d.zapUsed && m && !m.throw && !m.grab && !m.finisher) {
    d.zapUsed = true; armorHit(a, d, m);
    if (Math.abs(a.x - d.x) < 240 && a.state === 'ST_ATTACK' && !a.chainedBy) {
      if (a.chain) endChain(a, 'drop');
      a.move = null; a.buf = null; a.setState('ST_STAGGER'); a.stun = CFG.LEI_ZAP_STUN; a.vx = (a.x >= d.x ? 1 : -1) * 4;
      if (!G.demo) { skBolt(a.x, gy(a.z) - 4, .8, '#ffe066'); pop('电麻', a.x, a.y - 250, '#ffe066', 28, FB, 36); SFX.play('zap', 0); }
    }
    emit('EV_MECH', { who: d.idx, text: '蓄力 · 带电' });
    return;
  }
  return OH(a, d, m);
}; }
