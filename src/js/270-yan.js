/* ---------- 衍 · 风后奇门 ----------
   专属键「起局」：以自身为中宫布九宫局（G.ents 里 sk 'ju'，10 秒），局里对手走得慢（juSlow），衍站在局里技能冷却快；局在时「收局」把局里的对手挪到身前。
   普通攻击是太极八法（v5.0）：顺盘四正手 掤捋挤按（轻击四段，按 reach 210 推出去）+ 重击云手（hua：出手前化劲，tryGuard 里 yanHua）；逆盘四隅手 采挒肘靠（肘拉近、靠挑飞）+ 重击搬拦捶（armor，armorText「拦」）。
   顺盘 / 逆盘（f.pan，PAN_MAP / altKey）：顺盘 + 萤火流光（离字，短程火星）/ 土河车（坤字，地面涌浪卷回身边）/ 天机变（转逆盘）；
   逆盘 + 八门搬运（局里闪到对手身后）/ 地龙游（艮字，钻地前游、出土地刺）/ 乱金柝（拉到身前、对手时间减半、局里自己时间倒回两秒，回顺盘）。
   每回合一次「时痕」：在自己局里挨了致命一击，留 1 血，下一帧时间倒回两秒前（伤势找回两成五）。时间倒回靠 f.hist（每帧记位置和血量，留 YAN_HIST 帧）。
   全部只读写对战状态（G.ents、fighter 字段），确定性；画面在 POSES.y* / SK_PROP / WP_FX / NJ_DRAW / NJ_CAST / NJ_ULT / njCineTick。 */
Object.assign(CFG, { YAN_JU_R: 300, YAN_JU_ZR: 150, YAN_JU_LIFE: 600, YAN_JU_CD: 300, YAN_JU_SLOW: .92, YAN_PULL_DX: 100, YAN_PULL_STUN: 18,
  YAN_BLINK: 210, YAN_HIST: 120, YAN_CHRONO_T: 50, YAN_CHRONO_RANGE: 300, YAN_REW_HEAL: .3, YAN_REW_MAX: 70, YAN_SAVE_HEAL: .25, YAN_SAVE_MAX: 80, YAN_HUA_STUN: 20 });
const yanJu = f => G.ents.find(e => e.id === 'SK' && e.sk === 'ju' && e.owner === f && !e.off);
const yanIn = (ju, p) => !!ju && !!p && Math.abs(p.x - ju.x) <= CFG.YAN_JU_R && Math.abs(p.z - ju.z) <= CFG.YAN_JU_ZR;
const yanCol = f => f && f.pan ? ['#9fc4ff', '#e9f2ff', 'rgba(150,190,255,'] : ['#f2cf78', '#fff3cf', 'rgba(240,205,120,'];   // 逆盘阴（银蓝）/ 顺盘阳（金）
function yanSetPoint(f, op) {
  f.yanPoint = { x: op.x, z: op.z };
  if (!G.demo) { pop('落点', op.x, gy(op.z) - 30, '#fff3cf', 19, FB); SFX.play('ui'); }
  emit('EV_MECH', { who: f.idx, text: '九宫 · 定落点' });
}
function yanPointNear(f, op) {
  const point = f.yanPoint, ju = yanJu(f);
  return !!point && yanIn(ju, f) && yanIn(ju, op) &&
    Math.abs(op.x - point.x) <= 110 && Math.abs(op.z - point.z) <= 28;
}
function yanSparkDepth(f) {
  const point = f.yanPoint, ju = yanJu(f);
  return point && yanIn(ju, f) && Math.abs(point.z - f.z) <= 64 ? point.z : f.z;
}
function yanNormalHit(f, op, move, chain) {
  const ju = yanJu(f), inside = yanIn(ju, f) && yanIn(ju, op);
  if (inside && move.id === 'MV_YAN_L2' && chain.yanPeng === ju) yanSetPoint(f, op);
  chain.yanPeng = inside && move.id === 'MV_YAN_L' ? ju : null;
  const point = f.yanPoint;
  if (move.id === 'MV_YAN_YL2' && yanPointNear(f, op)) {
    f.yanPoint = null; chain.reach = 74;
    const from = op.x;
    op.x += clamp(f.x + f.face * 74 * f.ch.scale - op.x, -28, 28);
    if (!G.demo) {
      const tint = '#e9f2ff';
      yanStreak(from, op.x, op.y - 105, tint); ring(point.x, gy(point.z) - 3, tint, 4, 68, 13); SFX.play('chime');
    }
    emit('EV_MECH', { who: f.idx, text: '九宫 · 引回' });
  }
}
function yanDrawPoint(c, ju, alpha) {
  const point = ju.owner.yanPoint;
  if (point && !ju.off && yanIn(ju, ju.owner)) yanDrawMarker(c, point, ju.owner.pan, alpha);
}
function yanDrawMarker(c, point, inverse, alpha) {
  const x = point.x, y = gy(point.z) - 3;
  c.save(); c.globalAlpha *= alpha; c.lineJoin = 'round';
  for (const [width, color] of [[6, '#262533'], [2.5, inverse ? '#d5e8ff' : '#ffe4a6']]) {
    c.lineWidth = width; c.strokeStyle = color;
    c.beginPath();
    c.moveTo(x - 21, y - 10); c.lineTo(x + 21, y - 10); c.lineTo(x + 28, y - 5);
    c.lineTo(x + 28, y + 8); c.lineTo(x - 28, y + 8); c.lineTo(x - 28, y - 5); c.stroke();
    line(c, [x - 5, y], [x + 5, y]);
  }
  c.restore();
}
function drawYanCue(c, f) {
  const m = f.move, [color] = yanCol(f), t = f.mt / m.startup;
  if (!m.hua && !m.armor && !m.sk && !m.turnOnHit) return;
  c.save(); c.globalAlpha = .45 + .45 * t; c.strokeStyle = color; c.lineWidth = 2.5; c.lineCap = 'round';
  if (m.id === 'MV_YAN_S' || m.id === 'MV_YAN_FS') {
    const z = m.id === 'MV_YAN_S' ? yanSparkDepth(f) : f.z;
    const y = gy(z) - (m.id === 'MV_YAN_S' ? 5 : 1), x = f.x + f.face * 46;
    const reach = Math.min(150, (m.sk.spd * m.sk.life) * .38);
    c.setLineDash(m.id === 'MV_YAN_S' ? [5, 7] : [14, 4]); line(c, [x, y], [x + f.face * reach, y]);
  } else if (m.hua && f.mt <= m.hua && f.huaSer !== f.serial) {
    const x = f.x + f.face * 36, y = f.y - 90 * f.ch.scale;
    c.beginPath(); c.ellipse(x, y, 36, 55, 0, -1.15, 1.15); c.stroke();
    if (f.face < 0) { c.beginPath(); c.ellipse(x - 55, y, 24, 55, 0, 1.98, 4.31); c.stroke(); }
  } else if (m.hua) { c.restore(); return; }
  else if (m.armor) {
    const x = f.x + f.face * 46, y = f.y - 115 * f.ch.scale;
    line(c, [x - 20, y - 17], [x + 20, y + 17]); line(c, [x + 20, y - 17], [x - 20, y + 17]);
  } else {
    const x = f.x + f.face * 35, y = m.turnOnHit ? f.y - 112 : gy(f.z) - 6;
    c.beginPath(); c.ellipse(x, y, m.turnOnHit ? 20 : 36, m.turnOnHit ? 25 : 7, 0, 0, Math.PI * 2); c.stroke();
  }
  c.restore();
}
function yanHint(f, text) { if (isHuman(f) && f.denyT < G.frame) { f.denyT = G.frame + 30; pop(text, f.x, f.y - 240, MUTE, 19); } }
function yanStreak(x0, x1, y, col) { if (G.demo) return; for (let i = 0; i <= 10; i++) { const x = lerp(x0, x1, i / 10); P_ADD({ k: 'spark', x, y: y + rand(-30, 30), vx: (x1 - x0) / 60, vy: rand(-1, 1), g: 0, life: 14 + i, max: 14 + i, col, sz: rand(2, 4) }); } }
function yanGate(f, x, z) { G.ents.push({ id: 'SK', sk: 'gate', owner: f, cast: f.serial, cid: f.ch.id, face: f.face, x, z, y: gy(z), t: 0, life: 22, alpha: 1 }); }
/* 专属键：起局 / 收局（SIGACT.ju，在 SIGACT 声明处登记） */
function yanSig(f) {
  const op = G.f[1 - f.idx], ju = yanJu(f);
  if (!ju) {
    if (f.cd.J > 0) { yanHint(f, `起局冷却 ${(f.cd.J / 60).toFixed(1)} 秒`); return false; }
    if (!f.grounded || !['ST_IDLE', 'ST_WALK', 'ST_ATTACK'].includes(f.state)) return false;
    G.ents.push({ id: 'SK', sk: 'ju', owner: f, cast: f.serial, cid: f.ch.id, face: f.face, x: f.x, z: f.z, y: gy(f.z), t: 0, life: CFG.YAN_JU_LIFE, alpha: 1, under: true });
    f.cd.J = CFG.YAN_JU_LIFE + CFG.YAN_JU_CD;
    if (!G.demo) { ring(f.x, gy(f.z) - 10, '#f6eccb', 10, CFG.YAN_JU_R, 22); SFX.play('chime'); pop('起局', f.x, f.y - 250, '#f6eccb', 30, FB, 40); }
    emit('EV_MECH', { who: f.idx, text: '风后奇门 · 起局' });
    return true;
  }
  if (!f.grounded || !['ST_IDLE', 'ST_WALK'].includes(f.state)) return false;
  if (!yanIn(ju, op) || op.state === 'ST_KO' || op.inv > 0 || !op.grounded || op.chainedBy || ['ST_KNOCKDOWN', 'ST_WAKEUP'].includes(op.state)) { yanHint(f, '对手不在局里'); return false; }
  const from = op.x, tx = clamp(f.x + f.face * CFG.YAN_PULL_DX * f.ch.scale, CFG.WALL_L + 30, CFG.WALL_R - 30);
  if (op.chain) endChain(op, 'drop');
  op.move = null; op.buf = null; op.vx = 0; op.x = tx; setZ(op, f.z); op.face = f.x >= op.x ? 1 : -1;
  op.setState('ST_STAGGER'); op.stun = CFG.YAN_PULL_STUN;
  f.yanPoint = null;
  ju.off = true; ju.life = ju.t + 14; f.cd.J = CFG.YAN_JU_CD;
  if (!G.demo) { yanGate(f, from, op.z); yanGate(f, tx, op.z); yanStreak(from, tx, op.y - 110, '#f6eccb'); SFX.play('swing', 60); pop('收局', op.x, op.y - 250, '#f6eccb', 30, FB, 36); }
  emit('EV_MECH', { who: f.idx, text: '风后奇门 · 收局' });
  return true;
}
function yanPan(f, to) {
  if (!!f.pan === !!to) return;
  f.pan = to ? 1 : 0;
  if (!G.demo) { const [c1, c2] = yanCol(f), y = f.y - 115 * f.ch.scale; ring(f.x, y, c1, 8, 120, 16); ring(f.x, y, c2, 4, 60, 12); pop(f.pan ? '逆盘' : '顺盘', f.x, f.y - 180 * f.ch.scale, c1, 22, FB, 36); }
  emit('EV_MECH', { who: f.idx, text: f.pan ? '风后奇门 · 逆盘' : '风后奇门 · 顺盘' });
}
/* 八门搬运：局里两人都在时从对手身后那道门出来；局外往前挪 */
function yanBlink(f) {
  const op = G.f[1 - f.idx], ju = yanJu(f), from = f.x, fz = f.z;
  let tx = f.x + f.face * CFG.YAN_BLINK;
  if (ju && yanIn(ju, f) && yanIn(ju, op) && op.state !== 'ST_KO') { const side = Math.sign(op.x - f.x) || f.face; tx = op.x + side * 92 * op.ch.scale; setZ(f, yanPointNear(f, op) ? f.yanPoint.z : op.z); }
  f.x = clamp(tx, CFG.WALL_L + 20, CFG.WALL_R - 20); f.vx = 0; f.inv = Math.max(f.inv, 8);
  if (!G.demo) { yanGate(f, from, fz); yanGate(f, f.x, f.z); yanStreak(from, f.x, f.y - 110, yanCol(f)[0]); SFX.play('swing', 40); }
  emit('EV_MECH', { who: f.idx, text: '奇门 · 八门搬运' });
}
/* 地龙游：钻地前游（无敌），出土时地刺（技能实体 ring，带 m.hit） */
function yanBurrow(f, m) {
  const s = m.sk; f.burrow = { t: 0, dur: s.dur, vx: f.face * s.dist / s.dur, hm: m.hit }; f.inv = Math.max(f.inv, s.dur + 4);
  if (!G.demo) { dust(f.x, 14, gy(f.z)); SFX.play('crush'); }
}
function yanBurrowTick(f) {
  const b = f.burrow; f.x = clamp(f.x + b.vx, CFG.WALL_L + 20, CFG.WALL_R - 20); f.inv = Math.max(f.inv, 2);
  if (!G.demo && b.t % 3 === 0) dust(f.x, 3, gy(f.z));
  if (++b.t < b.dur) return;
  f.burrow = null;
  G.ents.push({ id: 'SK', sk: 'ring', owner: f, cast: f.serial, cid: f.ch.id, face: f.face, z: f.z, t: 0, alpha: 1, hm: b.hm, x: f.x + f.face * 30, y: gy(f.z), r: 20, r0: 20, r1: 105, dur: 8, life: 20, under: true, spike: true });
  if (!G.demo) { skChips(f.x, gy(f.z) - 20, 18, 0); dust(f.x, 16, gy(f.z)); shake(8); }
  emit('EV_MECH', { who: f.idx, text: '艮字 · 地龙游' });
}
/* 时间倒回：回到 f.hist 里最早那一帧（约两秒前）的位置，找回这段时间掉血的 ratio（最多 cap） */
function yanRewind(f, ratio, cap, text) {
  const h = f.hist && f.hist[0]; if (!h) return 0;
  if (f.chainedBy) endChain(f.chainedBy, 'recover');   // 被连着：挣脱（暂存照常结算）
  if (f.state === 'ST_KO' || f.hp <= 0) return 0;
  const from = f.x, heal = Math.round(Math.min(Math.max(0, h.hp - f.hp) * ratio, cap));
  f.hp = Math.min(f.maxHp, f.hp + heal);
  const keep = f.state === 'ST_ATTACK' && f.move && f.move.sk && f.move.sk.type === 'chrono';
  if (!keep) { f.move = null; f.buf = null; f.setState('ST_IDLE'); }
  f.burrow = null; f.vx = 0; f.vy = 0; f.x = h.x; setZ(f, h.z); f.y = gy(f.z); f.inv = Math.max(f.inv, 18);
  f.hist = [];
  G.ents.push({ id: 'SK', sk: 'rewind', owner: f, cast: f.serial, cid: f.ch.id, face: f.face, x: from, z: f.z, y: gy(f.z), t: 0, life: 24, alpha: 1, tx: f.x });
  if (!G.demo) { yanStreak(from, f.x, f.y - 110, '#e9f2ff'); for (let i = 0; i < 3; i++) ring(f.x, f.y - 110, i % 2 ? '#9fc4ff' : '#e9f2ff', 8, 90 + i * 60, 16, i * 3); shake(8); SFX.play('parry'); pop(heal ? `${text} +${heal}` : text, f.x, f.y - 255, '#e9f2ff', 30, FB, 40); }
  emit('EV_MECH', { who: f.idx, text: '风后奇门 · ' + text });
  return heal;
}
/* 乱金柝：把局里（局外 300 以内）的对手拉到身前、时间减半；在自己局里时自己的时间倒回两秒 */
function yanChrono(f) {
  f.yanPoint = null;
  const op = G.f[1 - f.idx], ju = yanJu(f), inJu = ju && yanIn(ju, op), near = Math.abs(op.x - f.x) <= CFG.YAN_CHRONO_RANGE && Math.abs(op.z - f.z) <= 60;
  if (yanIn(ju, f) && f.hist && f.hist.length && f.hist[0].hp > f.hp) yanRewind(f, CFG.YAN_REW_HEAL, CFG.YAN_REW_MAX, '时间倒回');   // 先倒回自己
  if ((inJu || near) && op.state !== 'ST_KO' && op.inv <= 0 && !op.chainedBy) {
    const from = op.x, tx = clamp(f.x + f.face * 105 * f.ch.scale, CFG.WALL_L + 30, CFG.WALL_R - 30);
    if (op.chain) endChain(op, 'drop');
    if (op.grounded) { op.move = null; op.buf = null; op.vx = 0; op.x = tx; setZ(op, f.z); op.setState('ST_STAGGER'); op.stun = 10; }
    op.chronoT = CFG.YAN_CHRONO_T;
    G.ents.push({ id: 'SK', sk: 'chrono', owner: f, cast: f.serial, cid: f.ch.id, face: f.face, x: op.x, z: op.z, y: gy(op.z), t: 0, life: CFG.YAN_CHRONO_T, alpha: 1, tgt: op });
    if (!G.demo) { yanStreak(from, op.x, op.y - 110, '#9fc4ff'); SFX.play('chime'); pop('乱金柝', op.x, op.y - 250, '#e9f2ff', 32, FB, 40); }
    emit('EV_MECH', { who: f.idx, text: '风后奇门 · 乱金柝' });
  } else if (!G.demo) pop('乱金柝 · 落空', f.x, f.y - 240, MUTE, 20);
}
{ const H = skHitE; skHitE = function (f, op, hm, e) {   // 土河车：打中把对手卷回身边
  const nearPoint = hm?.pullIn && yanPointNear(f, op);
  const r = H(f, op, hm, e);
  if (r === 'hit' && hm?.pullIn && op.chainedBy === f && op.state !== 'ST_KO') {
    const from = op.x;
    op.x = clamp(f.x + f.face * hm.pullIn * f.ch.scale, CFG.WALL_L + 30, CFG.WALL_R - 30);
    if (nearPoint) {
      setZ(op, f.yanPoint.z);
      f.yanPoint = null;
      emit('EV_MECH', { who: f.idx, text: '九宫 · 土河归位' });
    }
    if (!G.demo) yanStreak(from, op.x, op.y - 60, nearPoint ? '#fff3cf' : '#d8c49a');
  }
  return r;
}; }
{ const SS = skSpawn; skSpawn = function (f, m) {
  const t = m.sk && m.sk.type;
  if (t === 'blink') yanBlink(f); else if (t === 'burrow') yanBurrow(f, m); else if (t === 'chrono') yanChrono(f);
  else {
    SS(f, m);
    if (m.id === 'MV_YAN_S') {
      const e = G.ents.at(-1);
      if (e?.owner === f && e.cast === f.serial && e.hm === m.hit) {
        e.z = yanSparkDepth(f); e.y = gy(e.z) - e.hy;
      }
    }
  }
  if (m.panTo != null && f.ch.dual) yanPan(f, m.panTo);
}; }
function yanTick(f, op) {
  if (f.ch.sigAct !== 'ju') return;
  if (G.rs !== 'RS_FIGHT') { f.yanPoint = null; f.hist = []; f.burrow = null; f.saveUsed = G.rs === 'RS_KO' ? f.saveUsed : false; if (op) { op.juSlow = 1; op.chronoT = 0; } return; }
  if (f.saveNow) { f.saveNow = false; yanRewind(f, CFG.YAN_SAVE_HEAL, CFG.YAN_SAVE_MAX, '时痕'); }
  (f.hist = f.hist || []).push({ x: f.x, z: f.z, hp: f.hp }); if (f.hist.length > CFG.YAN_HIST) f.hist.shift();
  if (f.burrow) yanBurrowTick(f);
  const ju = yanJu(f);
  if (f.yanPoint && !yanIn(ju, f)) f.yanPoint = null;
  if (op) op.juSlow = ju && op.grounded && yanIn(ju, op) ? CFG.YAN_JU_SLOW : 1;
  if (ju && yanIn(ju, f) && G.frame % 4 === 0) for (const k in f.cd) if (k !== 'J' && f.cd[k] > 0) f.cd[k]--;
  for (const e of G.ents) if (e.id === 'SK' && e.sk === 'chrono' && e.owner === f && e.tgt) { e.x = e.tgt.x; e.z = e.tgt.z; e.y = gy(e.z); if (!(e.tgt.chronoT > 0)) e.life = Math.min(e.life, e.t + 6); }
}
{ const V = v4Tick; v4Tick = function (f, op) { V(f, op); yanTick(f, op); }; }
/* 时痕：每回合一次，在自己局里挨了致命一击——留 1 血，下一帧时间倒回（训练模式照旧不会倒） */
{ const K = checkKO; checkKO = function (d, a) {
  if (d.hp <= 0 && d.ch.sigAct === 'ju' && G.rs === 'RS_FIGHT' && !(G.mode === 'train' && !G.demo) && (d.saveNow || (!d.saveUsed && yanIn(yanJu(d), d)))) {
    d.hp = 1; if (!d.saveNow) { d.saveNow = true; d.saveUsed = true; if (!G.demo) pop('时痕护身', d.x, d.y - 262, '#e9f2ff', 34, FB, 40); }
    return false;
  }
  return K(d, a);
}; }
/* 地龙游时人在地下：只画地面的起伏 */
{ const F2 = drawFighterAt; drawFighterAt = function (c, f) {
  if (!f.burrow) return F2(c, f);
  const b = f.burrow, end = clamp(f.x + b.vx * (b.dur - b.t), CFG.WALL_L + 20, CFG.WALL_R - 20) + f.face * 30;
  c.save(); c.strokeStyle = '#f0cf9f'; c.lineWidth = 2;
  c.setLineDash([8, 5]); c.beginPath(); c.ellipse(end, gy(f.z), 37, 9, 0, 0, Math.PI * 2); c.stroke(); c.restore();
  if (yanProxyFor(f)) return drawYanBurrow(c,f);
  const y = gy(f.z), t = f.burrow.t; c.save(); c.globalAlpha = .9;
  c.fillStyle = 'rgba(120,96,64,.85)'; c.beginPath(); c.ellipse(f.x, y - 4, 46, 12, 0, Math.PI, 0); c.fill();
  c.strokeStyle = '#d8c49a'; c.lineWidth = 2; for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(f.x - f.face * (18 + i * 22), y, 26 + i * 10, 6 + i * 2, 0, 0, 7); c.globalAlpha = .5 - i * .14; c.stroke(); }
  c.globalAlpha = .7; c.fillStyle = '#9fc4ff'; c.beginPath(); c.arc(f.x + f.face * 30, y - 14 - Math.abs(Math.sin(t * .6)) * 8, 4, 0, 7); c.fill(); c.restore();
}; }
/* 电脑：起局、收局；顺盘多用萤火 / 土河车，局里转逆盘接乱金柝；逆盘远了八门搬运、中距离地龙游 */
function aiYan(ai, me, op, dist, tw, aw) {
  const P = ai.P;
  if (canTurnPalm(me) && me.chain.hits >= 2 && ai.turnPalmSerial !== me.serial) {
    ai.turnPalmSerial = me.serial;
    if ((me.yanPoint ? .8 : .12 + .18 * P.smart) > Math.random()) return { held: { [aw]: true }, pressed: { l: true } };
  }
  if (G.rs !== 'RS_FIGHT' || me.chain || !['ST_IDLE', 'ST_WALK'].includes(me.state)) return null;
  const ju = yanJu(me), inJu = !!ju && yanIn(ju, op), R = Math.random(), press = (h, k) => ({ held: h ? { [h]: true } : {}, pressed: { [k]: true } });
  if (!ju && !(me.cd.J > 0) && dist < 420 && R < .03 + .03 * P.smart) return press(null, 'sig');
  if (inJu && dist > 190 && op.grounded && !op.chainedBy && op.inv <= 0 && op.state !== 'ST_KO' && R < .03 + .04 * P.smart) return press(null, 'sig');
  if (!me.pan && op.state === 'ST_ATTACK' && op.move && !op.move.sk && !op.move.throw && op.mt < op.move.startup && dist < 210 && Math.abs(op.z - me.z) < 40 && R < .02 + .04 * P.smart) return press(null, 'h');   // 云手化劲（电脑不能每次都看穿）
  if (!me.pan) {
    if (!(me.cd.BS > 0) && (inJu || dist < 260) && R < .02 + .03 * P.smart) return press(aw, 's');   // 天机变 → 逆盘
    return null;
  }
  if (!(me.cd.BS > 0) && (inJu || dist < CFG.YAN_CHRONO_RANGE - 20) && Math.abs(op.z - me.z) < 50 && R < .05 + .06 * P.smart) return press(aw, 's');   // 乱金柝
  if (!(me.cd.S > 0) && dist > 300 && R < .03 + .03 * P.smart) return press(null, 's');   // 八门搬运
  if (!(me.cd.FS > 0) && dist > 180 && dist < 420 && Math.abs(op.z - me.z) < 40 && R < .02 + .03 * P.smart) return press(tw, 's');   // 地龙游
  return null;
}
/* ---- 衍的姿势（太极：起势、阳手 掤捋挤按、阴手 采挒肘捶、各术的手势） ---- */
Object.assign(POSES, {
  yIdle: P_(0, -.02, .52, .02, -.5, -.12, 1.15, 2.0, .7, 1.55),
  yPengW: P_(-.08, 0, .5, 0, -.47, -.12, .7, 2.2, .5, 1.6), yPeng: P_(.22, -.05, .62, .1, -.52, -.18, 1.45, 2.35, .45, 1.2),
  yLuW: P_(.08, 0, .55, .05, -.47, -.15, 1.9, 2.3, 1.3, 1.7), yLu: P_(-.22, -.05, .5, .08, -.62, -.2, .95, .55, .45, .25),
  yJiW: P_(-.1, 0, .45, 0, -.5, -.15, .8, 2.4, .8, 2.3), yJi: P_(.34, -.08, .7, .12, -.56, -.22, 1.55, 1.7, 1.38, 1.85),
  yAnW: P_(-.18, 0, .42, -.05, -.47, -.15, .6, 2.5, .5, 2.4), yAn: P_(.52, -.06, .92, .22, -.68, -.3, 1.38, 1.42, 1.32, 1.38),
  yCaiW: P_(-.05, 0, .5, 0, -.47, -.12, 1.9, 2.6, .5, 1.5), yCai: P_(.35, .05, .65, .1, -.56, -.2, 1.2, .55, .4, 1.3),
  yLieW: P_(-.1, 0, .5, 0, -.47, -.15, 1.0, 2.2, 1.0, 2.2), yLie: P_(.25, -.05, .62, .08, -.52, -.18, 1.75, 1.6, -.5, -.2),
  yZhouW: P_(.18, 0, .58, .06, -.5, -.16, 1.6, 1.6, .5, 1.4), yZhou: P_(-.25, .05, .45, -.05, -.62, -.1, .7, 2.7, .3, 1.2),
  yKaoW: P_(-.18, -.05, .42, 0, -.47, -.12, .55, 1.6, .85, 1.95), yKao: P_(.6, .12, .98, .22, -.72, -.32, .32, 1.15, -.45, .25),
  yYunW: P_(.02, 0, .5, .02, -.5, -.12, 1.05, .85, 2.3, 2.75), yYun: P_(.12, -.04, .58, .06, -.52, -.16, 2.25, 2.7, 1.2, .95),
  yChuiW: P_(-.15, 0, .5, 0, -.5, -.15, .5, 2.2, 1.2, 2.4), yChui: P_(.45, -.08, .8, .18, -.64, -.28, 1.6, 1.6, .6, 2.2),
  yFlickW: P_(-.05, 0, .5, 0, -.47, -.12, 1.1, 2.6, .5, 1.5), yFlick: P_(.18, -.05, .58, .06, -.5, -.15, 1.62, 1.75, .45, 1.3),
  yEarthW: P_(-.2, -.1, .55, -.1, -.47, -.15, 2.5, 3.0, 2.4, 2.9), yEarth: P_(.6, .15, 1.0, -.3, -.7, -.35, .75, .35, .7, .3),
  ySealW: P_(0, -.05, .5, 0, -.47, -.12, 1.0, 2.5, 1.0, 2.5), ySeal: P_(.05, -.1, .5, .02, -.5, -.12, 1.3, 2.9, 1.2, 2.9),
  yGateW: P_(-.05, 0, .5, 0, -.47, -.12, 2.4, 2.8, .6, 1.6), yGate: P_(.2, -.05, .6, .08, -.52, -.15, 1.6, 1.6, 2.6, 3.0),
  yDiveW: P_(.3, .1, 1.0, -.4, -.5, -.6, .9, .6, .8, .5), yDive: P_(.9, .3, 1.35, -.6, -.4, -.9, .6, .3, .5, .2),
  yChronoW: P_(-.1, -.1, .5, 0, -.47, -.12, 2.6, 3.2, .4, 1.0), yChrono: P_(.1, -.15, .55, .05, -.52, -.15, .4, 1.0, 2.6, 3.2),
  yFinW: P_(-.2, -.15, .55, -.05, -.52, -.15, 2.8, 3.1, 2.8, 3.1), yFin: P_(.55, .05, .95, .15, -.72, -.3, 1.55, 1.5, 1.5, 1.45),
});
{ const c = CHAR.CH_YAN, m = c.moves;
  c.poseSet = { ...POSES, idle: POSES.yIdle, guard: POSES.yIdle };
  Object.assign(m.S, { wpose: 'yFlickW' }); Object.assign(m.FS, { wpose: 'yEarthW' }); Object.assign(m.BS, { wpose: 'ySealW' });
  Object.assign(m.YS, { wpose: 'yGateW' }); Object.assign(m.YFS, { wpose: 'yDiveW' }); Object.assign(m.YBS, { wpose: 'yChronoW' }); m.FIN.wpose = 'yFinW';
  m.L.gap = 3; m.L2.gap = 4; }
/* ---- 衍的画面 ---- */
SK_PROP.CH_YAN = (c, f, k, s, front, white) => {   // 两手的炁：顺盘金、逆盘银蓝；施术时更亮
  if (white) return;
  const [c1, c2, g] = yanCol(f), cast = f.state === 'ST_ATTACK' && f.move && (f.move.sk || f.move.finisher), r = (cast ? 9 : 6) * s;
  for (const h of front ? [k.fh] : [k.bh]) {
    const gr = c.createRadialGradient(h[0], h[1], 0, h[0], h[1], r * 2.6); gr.addColorStop(0, g + '.55)'); gr.addColorStop(1, g + '0)');
    c.fillStyle = gr; c.beginPath(); c.arc(h[0], h[1], r * 2.6, 0, 7); c.fill();
    c.fillStyle = c2; c.beginPath(); c.arc(h[0], h[1], r * .55, 0, 7); c.fill(); c.strokeStyle = c1; c.lineWidth = 1.4 * s; c.beginPath(); c.arc(h[0], h[1], r, 0, 7); c.stroke();
  }
};
SK.CH_YAN = { ghost: '#e3cf8f',
  tick(f, m, sl, t, act, first) {   // 太极八法：顺盘金、逆盘银蓝；弧光走手的路线，掤往外、捋往回、采往下、挒两分、按 / 靠发劲
    const [hx, hy] = skAt(f), F = f.face, s = f.ch.scale, g = gy(f.z), sh = skW(f, skel(f).sh), [c1, c2, gl] = yanCol(f), A = gl + '.75)', B = c2;
    if (t >= 2 && t <= m.startup + m.active) { skGlow(hx, hy, gl, 15, 9); if (t % 2 === 0) P_ADD({ k: 'spark', x: hx, y: hy, vx: rand(-1, 1), vy: rand(-1, 1), g: 0, life: 9, max: 9, col: c1, sz: 2.4 }); }   // 手走过的路留一道炁
    if (sl === 'H' && t <= m.startup) {   // 云手：出手前身前一枚太极转着（化劲的时段）
      if (t === 1) P_ADD({ k: 'yTaiji', x: f.x + F * 58 * s, y: f.y - 118 * s, r: 34 * s, rot: 0, spin: .32 * F, life: m.startup + 2, max: m.startup + 2, c1: 'rgba(255,243,207,.85)', c2: 'rgba(60,48,24,.75)', grow: 0 });
      if (t % 3 === 0) wpArc(sh[0], sh[1], 70 * s, t % 6 ? -2.2 : .9, t % 6 ? -.4 : 2.6, F, A, B, 9 * s, 9);
    }
    if (sl === 'YH' && t === Math.max(1, m.startup - 7)) wpArc(sh[0], sh[1] + 10 * s, 84 * s, 2.2, .3, F, A, B, 14 * s, 10);   // 搬
    if (sl === 'YH' && t === Math.max(2, m.startup - 3)) skSlash(f.x + F * 64 * s, f.y - 120 * s, Math.PI / 2, 90 * s, B, 9, 0, 6);   // 拦
    if (!first) return;
    if (sl === 'YTURN') {
      wpArc(hx - F * 32 * s, hy, 70 * s, .85, -1.2, F, A, B, 12 * s, 14);
      skRing(hx, hy, gl + '.9)', 5, 52, 10);
    } else if (sl === 'L' || sl === 'YL') {   // 掤：前臂往外上圆撑；采：从高处往下一采
      if (sl === 'L') wpArc(sh[0], sh[1], 100 * s, 1.0, -.6, F, A, B, 22 * s, 14); else wpArc(sh[0], sh[1], 104 * s, -1.3, 1.0, F, A, B, 22 * s, 14);
      skRing(hx, hy, gl + '.8)', 4, 40, 9);
    } else if (sl === 'L2') {   // 捋：从前上往身后下方带回来
      wpArc(sh[0], sh[1] + 6 * s, 106 * s, -.35, 2.3, F, A, B, 22 * s, 15);
      for (let i = 0; i < 6; i++) P_ADD({ k: 'spark', x: hx + F * rand(10, 50), y: hy + rand(-10, 10), vx: -F * rand(3, 6), vy: rand(0, 2), g: 0, life: 10, max: 10, col: B, sz: 2 });
    } else if (sl === 'YL2') {   // 挒：两手一上一下往两边分
      wpArc(sh[0], sh[1], 102 * s, .6, -1.3, F, A, B, 20 * s, 14); wpArc(sh[0], sh[1] + 12 * s, 96 * s, .9, 2.4, -F, A, B, 18 * s, 14);
    } else if (sl === 'L3') {   // 挤：两手搭在一起往前平推，掌前一闪太极
      skSlash(hx - F * 20 * s, hy - 6 * s, 0, 70 * s, B, 8, 0, 5); skSlash(hx - F * 20 * s, hy + 8 * s, 0, 60 * s, gl + '.7)', 8, 0, 4);
      P_ADD({ k: 'yTaiji', x: hx + F * 12 * s, y: hy, r: 16 * s, rot: 0, spin: .25 * F, life: 12, max: 12, c1: 'rgba(255,243,207,.9)', c2: 'rgba(60,48,24,.8)', grow: .8 });
    } else if (sl === 'YL3') {   // 肘：往回一带，炁往身边收
      wpArc(sh[0], sh[1], 78 * s, .4, 2.2, F, A, B, 18 * s, 13);
      for (let i = 0; i < 8; i++) P_ADD({ k: 'spark', x: hx + F * rand(20, 70), y: hy + rand(-14, 14), vx: -F * rand(3, 6), vy: 0, g: 0, life: 12, max: 12, col: B, sz: 2 });
    } else if (sl === 'L4') {   // 按：双掌发劲，一道月牙形的炁浪往前推出去
      P_ADD({ k: 'yWave', x: hx, y: hy + 6 * s, vx: F * 9, r: 46 * s, dir: F, life: 14, max: 14, col: B, col2: gl + '.55)' });
      skRing(hx, hy, gl + '.85)', 6, 74, 12); skGlow(hx, hy, gl, 64, 10); dust(f.x + F * 30, 6, g);
    } else if (sl === 'YL4') {   // 靠：肩头一撞，地上起尘
      skRing(sh[0] + F * 14 * s, sh[1], gl + '.9)', 8, 86, 12); spark(sh[0] + F * 20 * s, sh[1], B, 10, 8); dust(f.x + F * 40, 10, g); shake(4);
    } else if (sl === 'H') {   // 云手出手：两手一圈收成一记掌
      wpArc(sh[0], sh[1], 104 * s, -1.8, 1.2, F, A, B, 18 * s, 13); skRing(hx, hy, gl + '.85)', 6, 60, 11);
    } else if (sl === 'YH') {   // 捶：直捶打出
      skSlash(hx - F * 30 * s, hy, 0, 96 * s, B, 9, 0, 8); skRing(hx, hy, gl + '.85)', 6, 70, 12); skGlow(hx, hy, gl, 70, 12); spark(hx, hy, c2, 8, 7);
    }
  },
  hit(a, x, y, pw, sl) {   // 打中：留一枚太极印（八法每一招都有）
    if (!sl || !/^Y?L[1-4]?$|^Y?H$|^YTURN$/.test(sl)) return;
    const big = /4|H/.test(sl), r = big ? 34 : 22, [c1, c2, gl] = yanCol(a);
    P_ADD({ k: 'yTaiji', x, y, r, rot: rand(0, 6), spin: .3 * a.face, life: big ? 28 : 20, max: big ? 28 : 20, c1: a.pan ? 'rgba(233,242,255,.95)' : 'rgba(255,243,207,.95)', c2: a.pan ? 'rgba(30,40,70,.85)' : 'rgba(60,48,24,.85)', grow: 1.2 });
    if (big) skRing(x, y, gl + '.9)', 8, 90, 14);
  } };
/* 太极印 / 炁浪（画面粒子） */
PDRAW.yTaiji = (c, p, a) => { const u = 1 - a, r = p.r * (1 + (p.grow || 0) * u), rot = p.rot + (p.max - p.life) * (p.spin || 0); c.globalAlpha = Math.min(.85, a * 1.6); yanTaiji(c, p.x, p.y, r, rot, p.c1, p.c2); c.strokeStyle = p.c1; c.lineWidth = 1.5; c.beginPath(); c.arc(p.x, p.y, r + 3, 0, 7); c.stroke(); };
PDRAW.yWave = (c, p, a) => { const r = p.r * (1 + (1 - a) * .6); c.lineCap = 'round'; for (const [w, col] of [[14 * a + 4, p.col2], [5 * a + 1.5, p.col]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(p.x - p.dir * r * .55, p.y, r, -.95, .95); if (p.dir < 0) { c.beginPath(); c.arc(p.x + r * .55, p.y, r, Math.PI - .95, Math.PI + .95); } c.stroke(); } };
/* 云手化劲：出手前化掉正面打来的一招——不掉血，近身的对手失衡，飞行物散掉 */
function yanHua(a, d, m, melee) {
  d.huaSer = d.serial; G.hitstop = Math.max(G.hitstop, 8); shake(6); SFX.play('parry'); buzz([15, 20, 30]);
  const fx = d.x + d.face * 50 * d.ch.scale, cy = d.y - 118 * d.ch.scale, [c1, c2, gl] = yanCol(d);
  if (!G.demo) { P_ADD({ k: 'yTaiji', x: fx, y: cy, r: 40, rot: 0, spin: .4 * d.face, life: 22, max: 22, c1: 'rgba(255,243,207,.95)', c2: 'rgba(60,48,24,.85)', grow: .9 }); ring(fx, cy, gl + '.9)', 10, 150, 16); spark(fx, cy, c2, 14, 9); }
  pop('化', d.x, d.y - 262, c2, 46, FB); emit('EV_MECH', { who: d.idx, text: '风后奇门 · 化劲' }); d.stats.parries = (d.stats.parries || 0) + 1;
  const ju = yanJu(d);
  if (melee && yanIn(ju, d) && yanIn(ju, a)) yanSetPoint(d, a);
  if (melee && Math.abs(a.x - d.x) < 280 && a.state !== 'ST_KO' && !a.chainedBy && a !== d) { if (a.chain) endChain(a, 'drop'); a.move = null; a.buf = null; a.setState('ST_STAGGER'); a.stun = CFG.YAN_HUA_STUN; a.vx = (d.x >= a.x ? 1 : -1) * 2.5; }
  return true;
}
NJ_CAST.CH_YAN = (f, hx, hy) => { const [c1, c2, g] = yanCol(f); skRing(hx, hy, g + '.85)', 6, 64, 12); skGlow(hx, hy, g, 50, 10); };
CH_FX.CH_YAN = 'sound';
function yanTrigram(c, px, py, bits, w) { for (let j = 0; j < 3; j++) { const y = py - 6 + j * 6; if ((bits >> j) & 1) line(c, [px - w, y], [px + w, y]); else { line(c, [px - w, y], [px - w * .3, y]); line(c, [px + w * .3, y], [px + w, y]); } } }
function yanTaiji(c, x, y, r, a, c1, c2) {   // 太极图：两色鱼
  c.save(); c.translate(x, y); c.rotate(a);
  c.fillStyle = c1; c.beginPath(); c.arc(0, 0, r, -Math.PI / 2, Math.PI / 2); c.arc(0, r / 2, r / 2, Math.PI / 2, -Math.PI / 2, true); c.arc(0, -r / 2, r / 2, Math.PI / 2, -Math.PI / 2); c.fill();
  c.fillStyle = c2; c.beginPath(); c.arc(0, 0, r, Math.PI / 2, -Math.PI / 2); c.arc(0, -r / 2, r / 2, -Math.PI / 2, Math.PI / 2, true); c.arc(0, r / 2, r / 2, -Math.PI / 2, Math.PI / 2); c.fill();
  c.fillStyle = c2; c.beginPath(); c.arc(0, -r / 2, r / 7, 0, 7); c.fill(); c.fillStyle = c1; c.beginPath(); c.arc(0, r / 2, r / 7, 0, 7); c.fill();
  c.restore();
}
const YAN_GATES = ['休', '生', '伤', '杜', '景', '死', '惊', '开'];
NJ_DRAW.CH_YAN.ju = (c, e, A, t) => {   // 九宫局：八门 + 中宫太极，顺盘金、逆盘银蓝
  const k = Math.min(1, t / 10) * Math.min(1, Math.max(0, e.life - t) / 14), R = CFG.YAN_JU_R, [c1, c2, g] = yanCol(e.owner);
  const y0 = gy(clamp(e.z - CFG.YAN_JU_ZR, 0, CFG.Z_MAX)), y1 = gy(clamp(e.z + CFG.YAN_JU_ZR, 0, CFG.Z_MAX)), x0 = e.x - R, x1 = e.x + R, h = y1 - y0, cy = y0 + h / 2;
  c.globalAlpha = A * k;
  c.fillStyle = g + '.07)'; c.fillRect(x0, y0, 2 * R, h);
  c.strokeStyle = g + '.85)'; c.lineWidth = 2.5; c.strokeRect(x0, y0, 2 * R, h);
  c.strokeStyle = g + '.4)'; c.lineWidth = 1.5;
  for (let i = 1; i < 3; i++) { line(c, [x0 + 2 * R * i / 3, y0], [x0 + 2 * R * i / 3, y1]); line(c, [x0, y0 + h * i / 3], [x1, y0 + h * i / 3]); }
  const cells = [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [1, 2], [0, 2], [0, 1]];
  for (let i = 0; i < 8; i++) { const [cx, cz] = cells[i]; const px = x0 + 2 * R * (cx + .5) / 3, py = y0 + h * (cz + .5) / 3; c.globalAlpha = A * k * .75; njText(c, YAN_GATES[i], px, py + 5, 15, c2); }
  c.globalAlpha = A * k; yanTaiji(c, e.x, cy, Math.max(8, h / 7), t * .03 * (e.owner.pan ? -1 : 1), c1, 'rgba(20,24,32,.85)');
  c.strokeStyle = c2; c.lineWidth = 2; for (let i = 0; i < 8; i++) { const a = t * .012 + i * Math.PI / 4; yanTrigram(c, e.x + Math.cos(a) * R * .92, cy + Math.sin(a) * h * .45, i, 10); }
  if (!e.off) { c.strokeStyle = g + '.9)'; c.lineWidth = 3; line(c, [x0, y1 + 6], [x0 + 2 * R * (1 - t / e.life), y1 + 6]); }
  c.globalAlpha = 1; yanDrawPoint(c, e, A * k); c.globalAlpha = A;
};
NJ_DRAW.CH_YAN.proj = (c, e, A, t) => {
  if (e.hm && e.hm.slot === 'FS') {   // 土河车：贴地涌过去的土浪
    const G0 = gy(e.z), w = 86, F = Math.sign(e.vx) || e.face;
    c.fillStyle = 'rgba(156,125,82,.95)'; c.beginPath(); c.moveTo(e.x - F * w, G0); c.quadraticCurveTo(e.x - F * w * .2, G0 - 84 - Math.sin(t * .5) * 8, e.x + F * w * .5, G0 - 14); c.lineTo(e.x + F * w * .7, G0); c.closePath(); c.fill();
    c.strokeStyle = '#e6d3a4'; c.lineWidth = 3; c.beginPath(); c.moveTo(e.x - F * w * .8, G0 - 8); c.quadraticCurveTo(e.x - F * w * .1, G0 - 76, e.x + F * w * .45, G0 - 16); c.stroke();
    c.fillStyle = '#a88a5c'; for (let i = 0; i < 5; i++) { const u = (t * 3 + i * 17) % 40; c.fillRect(e.x - F * (w * .9 - u), G0 - 30 - Math.sin(u * .2) * 22, 5, 5); }
    return;
  }
  const F = Math.sign(e.vx) || e.face;   // 萤火流光：一把火星
  for (let i = 0; i < 9; i++) { const dx = -F * (i * 9 + Math.sin(t + i) * 4), dy = Math.sin(i * 1.7 + t * .8) * 16; c.fillStyle = i % 3 ? '#ffb347' : '#fff3c4'; c.globalAlpha = A * (1 - i / 11); c.beginPath(); c.arc(e.x + dx, e.y + dy, 4.5 - i * .35, 0, 7); c.fill(); }
  c.globalAlpha = A; skGlowDraw(c, e.x, e.y, 'rgba(255,190,90,', 30);
};
function skGlowDraw(c, x, y, g, r) { const gr = c.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, g + '.6)'); gr.addColorStop(1, g + '0)'); c.fillStyle = gr; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
NJ_DRAW.CH_YAN.ring = (c, e, A, t) => {
  const u = clamp(t / e.dur, 0, 1), fade = Math.max(0, 1 - Math.max(0, t - e.dur) / 10), G0 = gy(e.z);
  if (e.spike) {   // 地龙游出土：一圈地刺
    c.globalAlpha = A * fade; c.fillStyle = '#8a7b63'; c.strokeStyle = '#d8c49a'; c.lineWidth = 2;
    for (let i = 0; i < 7; i++) { const x = e.x + (i - 3) * 30, hgt = (60 + (i % 3) * 26) * Math.min(1, t / 4); c.beginPath(); c.moveTo(x - 12, G0); c.lineTo(x + (i - 3) * 2, G0 - hgt); c.lineTo(x + 12, G0); c.closePath(); c.fill(); c.stroke(); }
    c.globalAlpha = A; return;
  }
  const [c1, c2] = yanCol(e.owner), r = lerp(e.r0, e.r1, u);   // 天机变：一圈炁，中间太极翻转
  c.globalAlpha = A * fade; c.strokeStyle = c1; c.lineWidth = 4 * (1 - u) + 1.5; c.beginPath(); c.ellipse(e.x, G0 - 100, r, r * .55, 0, 0, 7); c.stroke();
  yanTaiji(c, e.x, G0 - 100, 26, u * Math.PI, c1, '#1a1f2a'); c.globalAlpha = A;
};
NJ_DRAW.CH_YAN.chrono = (c, e, A, t) => {   // 乱金柝：罩在对手身上的时盘，指针慢慢走
  const fade = Math.min(1, t / 6) * Math.min(1, Math.max(0, e.life - t) / 10), G0 = gy(e.z), cy = G0 - 105, r = 72;
  c.globalAlpha = A * fade * .9; c.strokeStyle = '#9fc4ff'; c.lineWidth = 2.5; c.beginPath(); c.arc(e.x, cy, r, 0, 7); c.stroke();
  c.lineWidth = 1.5; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; line(c, [e.x + Math.cos(a) * r * .86, cy + Math.sin(a) * r * .86], [e.x + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  const a = -Math.PI / 2 + t * .02; c.strokeStyle = '#e9f2ff'; c.lineWidth = 3; line(c, [e.x, cy], [e.x + Math.cos(a) * r * .7, cy + Math.sin(a) * r * .7]);
  c.globalAlpha = A * fade * .18; c.fillStyle = '#9fc4ff'; c.beginPath(); c.arc(e.x, cy, r, 0, 7); c.fill(); c.globalAlpha = A;
};
NJ_DRAW.CH_YAN.gate = (c, e, A, t) => {   // 八门：一道门框
  const k = Math.max(0, 1 - t / e.life), G0 = gy(e.z), [c1, c2] = yanCol(e.owner);
  c.globalAlpha = A * k; c.strokeStyle = c1; c.lineWidth = 3; c.strokeRect(e.x - 26, G0 - 190, 52, 190); line(c, [e.x - 36, G0 - 190], [e.x + 36, G0 - 190]);
  njText(c, '门', e.x, G0 - 92, 26, c2); c.globalAlpha = A;
};
NJ_DRAW.CH_YAN.rewind = (c, e, A, t) => {   // 时间倒回：原地一道往回收的虚影
  const k = Math.max(0, 1 - t / e.life), G0 = gy(e.z);
  c.globalAlpha = A * k * .7; const gr = c.createLinearGradient(0, G0 - 200, 0, G0); gr.addColorStop(0, 'rgba(233,242,255,0)'); gr.addColorStop(.4, 'rgba(159,196,255,.45)'); gr.addColorStop(1, 'rgba(159,196,255,.05)');
  c.fillStyle = gr; c.beginPath(); c.ellipse(e.x, G0 - 96, 24, 96, 0, 0, 7); c.fill(); c.globalAlpha = A;
};
NJ_ULT.CH_YAN = (c, q, t, X, cy, G0) => {   // 拨转四盘：天、地、人、神四个盘一圈圈转开，八门围住
  if (q.yanPoint && t < 24) yanDrawMarker(c, q.yanPoint, !!q.a.pan, Math.min(1, (24 - t) / 10));
  if (t < 6) return;
  const out = clamp((q.dur - t) / 10, 0, 1), u = clamp((t - 6) / 26, 0, 1), cols = ['#f2cf78', '#d8c49a', '#9fc4ff', '#e9f2ff'], names = ['天', '地', '人', '神'];
  for (let i = 0; i < 4; i++) {
    const R = (70 + i * 62) * (1 - Math.pow(1 - u, 2)), a = (i % 2 ? -1 : 1) * t * (.03 + i * .01);
    c.globalAlpha = out * .85; c.strokeStyle = cols[i]; c.lineWidth = 2.5; c.beginPath(); c.ellipse(X, cy, R, R * .45, 0, 0, 7); c.stroke();
    for (let j = 0; j < 8; j++) { const b = a + j * Math.PI / 4; line(c, [X + Math.cos(b) * R * .92, cy + Math.sin(b) * R * .41], [X + Math.cos(b) * R, cy + Math.sin(b) * R * .45]); }
    njText(c, names[i], X + Math.cos(a) * R, cy + Math.sin(a) * R * .45, 20, cols[i]);
  }
  c.globalAlpha = out; for (let j = 0; j < 8; j++) { const b = j * Math.PI / 4 + t * .01; njText(c, YAN_GATES[j], X + Math.cos(b) * 330, cy + Math.sin(b) * 150, 22, '#f6eccb'); }
  yanTaiji(c, X, cy, 40 * u, t * .08, '#f2cf78', '#9fc4ff');
  if (t >= 48) { const v = Math.min(1, (t - 48) / 8); njEll(c, X, cy, 50 + 160 * v, 30 + 90 * v, null, '#f6eccb', 8 * (1 - v) + 2); njText(c, '衍', X, cy - 40, 130, BONE); }
  c.globalAlpha = 1;
};
for (const [id, from] of [['MV_YAN_L4', 'MV_YAN_L'], ['MV_YAN_YL4', 'MV_YAN_L'], ['MECH_JU', 'MECH_SHADOW'], ['MV_YAN_S', 'MV_JIN_S'], ['MV_YAN_FS', 'MV_YUE_S'], ['MV_YAN_BS', 'MECH_FLOW'], ['MV_YAN_YS', 'MV_YING_SWAP'], ['MV_YAN_YFS', 'MV_YUE_FS'], ['MV_YAN_YBS', 'MECH_BELL']]) if (ICONS[from]) ICONS[id] = { ...ICONS[from], fam: 'CH_YAN' };

