/* ---------- 专属键架势（按住）：每个角色在这里登记自己的架势 ----------
   walk 架势中走速（0 = 不能动，一动就结束）；chain 连段中能否进；can / enter / tick / release / act(招式键) */
const STANCE = {};
/* 雷：蓄力 1 / 2 / 3 段 */
const chargeLv = f => { const t = f.chargeT, F = CFG.CHARGE_TIME; return t >= F ? 3 : t >= F * .6 ? 2 : t >= F * .27 ? 1 : 0; };
const chargeMul = lv => !lv ? 1 : [1, 1 + (CFG.ZAP_DMG - 1) * .27, 1 + (CFG.ZAP_DMG - 1) * .6, CFG.ZAP_DMG][lv];
const zlvOf = (a, m) => (m && m.zlv) || (a.move === m ? a.zlv : 0) || 0;
function chargeSk(s, lv) {
  const k = [1, 1.15, 1.3, 1.5][lv];
  if (s.type === 'strike') return { ...s, r: s.r * k, delay: Math.round(s.delay * [1, .85, .7, .55][lv]) };
  if (s.type === 'orb') return { ...s, r: s.r * k, life: Math.round(s.life * [1, 1.2, 1.4, 1.6][lv]) };
  return s;
}
function chargeStore(f) {
  const lv = chargeLv(f); f.chargeT = 0; f.chargeLv = 0;
  if (lv) { f.charge = lv; f.chargeKeep = CFG.CHARGE_KEEP; }
}
STANCE.charge = {
  walk: 1.4, chain: true, pose: 'lCharge', label: '蓄力',
  can: () => true,
  enter: f => { f.chargeT = 0; f.chargeLv = 0; f.zapUsed = false; SFX.play('ui'); },   // v7.0：每次蓄力能带电吃下一下
  tick: f => {
    f.chargeT++;
    const lv = chargeLv(f), y = f.y - 110 * f.ch.scale;
    if (lv > f.chargeLv) { f.chargeLv = lv; ring(f.x, y, '#ffe066', 10, 50 + lv * 24, 12); spark(f.x, y, '#ffe066', 4 + lv * 3, 5); if (!G.demo) SFX.play('zap', lv - 1); emit('EV_MECH', { who: f.idx, text: `蓄力 · ${lv} 段` }); }
    if (G.frame % (8 - lv * 2) === 0) G.parts.push({ k: 'zig', x: f.x, y, pts: skZig(f.x + rand(-36, 36), y + rand(-70, 60), 30 + lv * 8), life: 6, max: 6, col: lv >= 3 ? '#ffe066' : '#d9b8ff' });
  },
  release: f => chargeStore(f),
  act: (f, a) => {
    if (EVADE_ACTS.has(a)) { if (isHuman(f) && f.evDenyT < G.frame) { f.evDenyT = G.frame + 30; pop('蓄力中不能闪避', f.x, f.y - 240, MUTE, 19); } return false; }
    if (a === 'FIN' && !(f.chain && f.chain.lv >= CFG.FIN_MIN_LV)) return false;
    chargeStore(f); f.setState('ST_IDLE'); return f.startMove(a);
  },
};

/* 架势用的姿势 */
Object.assign(POSES, {
  iSheath: P_(.3, .02, .95, -.18, -.55, -.5, -.25, .55, -.55, .05), iCutW: P_(.34, .04, 1.0, -.2, -.6, -.5, -.35, .4, -.6, 0), iCut: P_(.38, -.1, 1.08, .3, -.82, -.55, 1.75, 1.85, -.85, -.5),
  yGrabW: P_(-.2, -.15, .55, -.1, -.5, -.25, 2.25, 2.55, 2.0, 2.35), yGrab: P_(.32, .1, .95, -.15, -.7, -.3, 2.75, 3.15, 2.55, 3.0),
  jVent: P_(-.18, -.32, .5, -.05, -.42, -.2, .5, .1, -.6, -.15),
  lCharge: P_(.22, .06, 1.02, -.32, -.52, -.55, .42, 1.08, -.95, -.38),
});
/* 电脑用架势：按角色分派 */
function aiStance(ai, me, op, dist, tw, aw) {
  if (G.rs !== 'RS_FIGHT') return null;
  if (me.ch.stance === 'charge') return aiCharge(ai, me, op, dist, tw, aw);
  if (me.ch.stance === 'reload') return aiReload(ai, me, op, dist, tw, aw);
  if (me.ch.stance === 'vent') return aiVent(ai, me, op, dist);
  if (me.ch.stance === 'iai') return aiIai(ai, me, op, dist);
  return null;
}
/* 烬：血少又快烧满时躲远了散热；否则照常进攻（暴走就让它暴走） */
function aiVent(ai, me, op, dist) {
  if (me.state === 'ST_STANCE') return dist < 200 || me.heat <= (ai.ventTo || 30) ? { held: {}, pressed: {} } : { held: { sig: true }, pressed: {} };
  if (me.heat >= 70 && !me.chain && !(me.berserk > 0) && dist > 260 && op.state !== 'ST_ATTACK' && (me.state === 'ST_IDLE' || me.state === 'ST_WALK') && Math.random() < (me.hp < me.maxHp * .4 ? .08 : .006)) {
    ai.ventTo = me.hp < me.maxHp * .4 ? 10 : 45; return { held: { sig: true }, pressed: {} };
  }
  return null;
}
/* 岳：贴身时按难度掺指令投（立回和连段里都会） */
function aiGrab(ai, me, op, dist) {
  if (!grabReady(me)) return null;
  const free = (me.state === 'ST_IDLE' || me.state === 'ST_WALK') && me.grounded, cancel = me.chain && me.state === 'ST_ATTACK' && me.hitDone;
  if (!free && !cancel) return null;
  const key = cancel ? me.serial : G.frame >> 5;
  if (ai.grabKey === key) return null;
  ai.grabKey = key;
  return Math.random() < (cancel ? .1 + .2 * ai.P.smart : .1 + .25 * ai.P.agg) ? { held: {}, pressed: { s: true } } : null;
}
/* 霜：对手在刀的距离边上时收刀，蓄够或对手扑进来就拔；对手出手且贴近时收刀求反斩 */
function aiIai(ai, me, op, dist) {
  const P = ai.P, reach = me.ch.moves.IAI.range * me.ch.scale + 30;
  if (me.state === 'ST_STANCE') {
    const k = me.iaiT / CFG.IAI_FULL;
    if (k >= (ai.iaiWant || .8) && dist < reach || dist > 420) return { held: {}, pressed: {} };
    if (dist < reach * .6 && op.state !== 'ST_ATTACK' && me.iaiT > 10 && Math.random() < .08) return { held: {}, pressed: {} };
    return { held: { sig: true }, pressed: {} };
  }
  if (!me.chain && (me.state === 'ST_IDLE' || me.state === 'ST_WALK') && Math.abs(op.z - me.z) < 30 &&
      (dist > 170 && dist < reach + 90 && Math.random() < .004 + .01 * P.smart || op.state === 'ST_ATTACK' && dist < 200 && op.mt < 4 && Math.random() < .02 + .05 * P.smart)) {
    ai.iaiWant = Math.random() < .5 ? 1 : .55; return { held: { sig: true }, pressed: {} };
  }
  return null;
}
/* 影（以及澜）：专属键的用法 */
function aiSigAct(ai, me, op, dist, tw, aw) {
  if (me.ch.sigAct === 'ju') return aiYan(ai, me, op, dist, tw, aw);
  if (me.ch.sigAct === 'fu') return aiFu(ai, me, op, dist, tw, aw);
  if (me.ch.sigAct === 'zhuan') return aiZhuan(ai, me, op, dist, tw, aw);
  if (me.ch.sigAct === 'tide') {   // 远用涨潮、近用退潮；连段中换潮续段
    if (me.cd.T > 0 || G.rs !== 'RS_FIGHT') return null;
    const press = { held: {}, pressed: { sig: true } };
    if (me.chain) return me.state === 'ST_ATTACK' && me.hitDone && me.chain.hits > 2 && ai.tideSer !== me.serial && (ai.tideSer = me.serial, Math.random() < .08 + .12 * ai.P.smart) ? press : null;
    if (!['ST_IDLE', 'ST_WALK'].includes(me.state)) return null;
    return (dist > 300 && !me.tide || dist < 170 && me.tide) && Math.random() < .02 + .04 * ai.P.smart ? press : null;
  }
  if (me.ch.sigAct !== 'mark') return null;
  const P = ai.P, press = { held: {}, pressed: { sig: true } };
  if (!['ST_IDLE', 'ST_WALK', 'ST_ATTACK'].includes(me.state) || G.rs !== 'RS_FIGHT') return null;
  if (!me.mark) return !(me.cd.M > 0) && (me.chain || dist > 200) && Math.random() < .012 + .02 * P.smart ? press : null;
  const mx = me.mark.x, behind = (mx - op.x) * (op.x - me.x) > 0 && Math.abs(mx - op.x) < 220 && Math.abs(me.mark.z - op.z) < 30;
  if (behind && Math.random() < (me.chain ? .05 + .08 * P.smart : .02 + .05 * P.smart)) return press;   // 换到对手身后
  if (op.state === 'ST_ATTACK' && dist < 170 && Math.abs(mx - op.x) > 220 && Math.random() < .05 + .1 * P.smart) return press;   // 躲开
  return null;
}
/* 弦：箭快没了就趁对手离得远站定装填；对手扑近就停下 */
function aiReload(ai, me, op, dist, tw, aw) {
  const P = ai.P, safe = dist > 260 && op.state !== 'ST_ATTACK' && !me.chain;
  if (me.state === 'ST_STANCE') return dist < 210 || me.arrows >= (ai.loadTo || CFG.QUIVER) ? { held: {}, pressed: {} } : { held: { sig: true }, pressed: {} };
  if (safe && (me.state === 'ST_IDLE' || me.state === 'ST_WALK') && (me.arrows === 0 || me.arrows <= 1 && Math.random() < .04)) {
    ai.loadTo = Math.random() < .5 + .3 * P.smart ? CFG.QUIVER : 4; return { held: { sig: true }, pressed: {} };
  }
  if (me.arrows === 0 && dist < 200 && !me.chain && me.grounded && !me.evCD && Math.random() < .05) return { held: {}, pressed: {}, dash: 'BDASH' };
  return null;
}
/* 雷：远处蓄力；蓄够或对手扑上来就放，放不出就先松开存着 */
function aiCharge(ai, me, op, dist, tw, aw) {
  const P = ai.P, reach = me.ch.moves.H.range * me.ch.scale + 10, dz = Math.abs(op.z - me.z);
  if (me.state === 'ST_STANCE') {
    const lv = chargeLv(me), threat = dist < 190 && op.state !== 'ST_CHAINED';
    if (lv >= (ai.chgWant || 2) || (threat && lv >= 1 && Math.random() < .2 + .3 * P.smart)) {   // v7.0：被逼近 1 段就放（原来常常等到挨打）
      const o = { held: { sig: true }, pressed: {} };
      if (dist < reach && dz < 30) o.pressed.h = true;
      else if (!(me.cd.S > 0)) o.pressed.s = true;
      else if (!(me.cd.FS > 0) && dist < 330) { o.held[tw] = true; o.pressed.s = true; }
      else return { held: {}, pressed: {} };   // 先松开，段数存 2 秒
      return o;
    }
    return { held: { sig: true }, pressed: {} };
  }
  const rushing = op.state === 'ST_WALK' && Math.sign(op.wv || 0) === Math.sign(me.x - op.x) && Math.abs(op.wv || 0) > 2;
  if (!me.chain && !me.charge && (me.state === 'ST_IDLE' || me.state === 'ST_WALK') && dist > 300 && !rushing && op.state !== 'ST_ATTACK' && Math.random() < .006 + .018 * P.smart) {   // v7.0：对手正冲过来就不蓄
    ai.chgWant = Math.random() < .2 + .25 * P.smart ? 3 : 2; return { held: { sig: true }, pressed: {} };
  }
  return null;
}

/* 烬：过热 */
const heatMul = a => a.berserk > 0 ? CFG.BERSERK_DMG : a.heat >= 80 ? 1.22 : a.heat >= 50 ? 1.12 : 1;
function heatAdd(f, a) {
  if (f.berserk > 0) return;
  f.heat = Math.min(100, f.heat + CFG.HEAT_SK * (a[0] === 'L' ? .4 : a === 'H' ? .8 : 1)); f.heatIdle = 0;
  if (f.heat >= 100) {
    f.berserk = CFG.BERSERK; const y = f.y - 110 * f.ch.scale;
    ring(f.x, y, '#ff6a2a', 12, 200, 22); ring(f.x, y, '#ffd36e', 6, 130, 18); spark(f.x, y, '#ffb347', 24, 11); G.flash = Math.max(G.flash, .2); shake(10);
    pop('暴走', f.x, f.y - 262 * f.ch.scale, '#ff6a2a', 42, FB); if (!G.demo) SFX.play('burn'); emit('EV_MECH', { who: f.idx, text: '过热 · 暴走' });
  }
}
function heatTick(f) {
  if (G.rs !== 'RS_FIGHT') return;
  if (f.berserk > 0) {
    f.hp = Math.max(1, f.hp - CFG.BERSERK_BURN / 60); f.heat = 100;
    if (--f.berserk <= 0) { f.heat = 40; pop('暴走结束', f.x, f.y - 250, MUTE, 22); }
    return;
  }
  if (f.state === 'ST_ATTACK') f.heatIdle = 0;
  else if (++f.heatIdle > 90 && f.heat > 0) f.heat = Math.max(0, f.heat - CFG.HEAT_COOL);
}
function heatBackfire(f) {
  f.berserk = 0; f.heat = 40; f.hp = Math.max(1, f.hp - CFG.HEAT_BACKFIRE); const y = f.y - 110 * f.ch.scale;
  spark(f.x, y, '#ff6a2a', 30, 12); ring(f.x, y, '#ff6a2a', 10, 180, 20); pop(`过热反噬 -${CFG.HEAT_BACKFIRE}`, f.x, f.y - 285, '#ff9a5c', 30, FB); SFX.play('ember'); emit('EV_MECH', { who: f.idx, text: '过热 · 反噬' });
}
STANCE.vent = {
  walk: 0, chain: false, pose: 'jVent', label: '散热',
  can: f => f.heat > 0 && !(f.berserk > 0),
  why: f => f.berserk > 0 ? '暴走中散不了热' : '没有热量可散 · 先出招攒热',
  tick: f => { f.heat = Math.max(0, f.heat - 1.2); f.heatIdle = 0; if (G.frame % 4 === 0) G.parts.push({ k: 'dust', x: f.x + rand(-34, 34), y: f.y - rand(60, 190), vx: rand(-.6, .6), vy: -rand(1.4, 3), g: -.02, life: 30, max: 30, col: 'rgba(240,235,225,', sz: rand(5, 10) }); if (f.heat <= 0) emit('EV_MECH', { who: f.idx, text: '过热 · 散热' }); },
  act: (f, a) => { f.setState('ST_IDLE'); return f.startMove(a); },
};

/* 岳：指令投。打中直接结算（连段里的暂存照常结算），砸倒对手 */
function grabReady(f) {
  const op = G.f[1 - f.idx], m = f.ch.moves.GRAB;
  return !!op && !(f.cd.G > 0) && op.grounded && !['ST_KNOCKDOWN', 'ST_WAKEUP', 'ST_KO'].includes(op.state) && op.inv <= 0 && Math.abs(op.x - f.x) <= m.range * f.ch.scale && zNear(f, op, 30) && (op.x - f.x) * f.face > -20;
}
function grabHit(a, d, m) {
  a.hitDone = true;
  const inChain = !!(a.chain && a.chain.target === d);
  if (inChain) endChain(a, 'drop');
  if (d.chain) endChain(d, 'drop');
  const dmg = m.dmg * a.ch.atk * d.ch.def * gearAtk(a) * gearDef(d);
  d.hp = Math.max(0, d.hp - dmg); a.stats.dmg += Math.round(dmg); a.stats.grabs = (a.stats.grabs || 0) + 1;
  tugPush(a, m.mom);
  d.move = null; d.buf = null; d.chainedBy = null; d.setState('ST_KNOCKDOWN'); d.stun = 46; d.vy = -12; d.vx = a.face * 7; d.y -= 1; d.inv = d.stun + CFG.END_PROTECT;
  d.x = clamp(a.x + a.face * 70 * a.ch.scale, CFG.WALL_L, CFG.WALL_R);
  G.hitstop = Math.max(G.hitstop, m.hitstop); G.slow = Math.max(G.slow, 22); G.flash = Math.max(G.flash, .35); shake(24); SFX.play('crush'); buzz([40, 30, 90]);
  ring(d.x, gy(d.z) - 20, '#d8c49a', 20, 240, 24); dust(d.x, 18, gy(d.z)); skCrackG(d.x, gy(d.z) + 2, 1); skCrackG(d.x, gy(d.z) + 2, -1);
  pop(`崩山投 -${Math.round(dmg)}`, d.x, d.y - 240, '#e9c46a', 34, FB); emit('EV_MECH', { who: a.idx, text: inChain ? '指令投 · 连段' : '指令投' });
  checkKO(d, a);
}

/* 霜：居合。按住收刀蓄锋，松开拔刀；收刀中被正面打中 = 当身反斩（每次收刀一次） */
STANCE.iai = {
  walk: 1.0, chain: true, lockFace: true, pose: 'iSheath', label: '收刀',
  can: f => !(f.cd.Q > 0),
  why: f => `收刀冷却 ${(f.cd.Q / 60).toFixed(1)} 秒`,
  enter: f => { f.iaiT = 0; f.iaiUsed = false; f.turnT = 0; SFX.play('ui'); },
  tick: f => {
    if (f.iaiT < CFG.IAI_FULL && ++f.iaiT === CFG.IAI_FULL) { const y = f.y - 110 * f.ch.scale; ring(f.x, y, '#e6f9ff', 8, 70, 12); if (!G.demo) SFX.play('freeze'); emit('EV_MECH', { who: f.idx, text: '居合 · 满锋' }); }
    if (G.frame % 9 === 0) skFlakes(f.x - f.face * 20, f.y - 70 * f.ch.scale, 1, 1);
  },
  release: f => { if (f.iaiT >= 10 && f.state === 'ST_STANCE') { f.iaiK = f.iaiT / CFG.IAI_FULL; f.setState('ST_IDLE'); f.startMove('IAI'); f.cd.Q = Math.max(f.cd.Q || 0, 45); } f.iaiT = 0; },
  act: (f, a) => { f.iaiT = 0; f.setState('ST_IDLE'); return f.startMove(a); },
};
function iaiCatch(a, d, m, fromX) {
  if (!m || d.iaiUsed || d.chainedBy || d.inv > 0 || m.throw || m.grab || m.finisher || (fromX - d.x) * d.face < -8) return false;
  const take = m.dmg * CFG.IAI_TAKE * a.ch.atk * d.ch.def * gearAtk(a) * gearDef(d);
  d.hp = Math.max(1, d.hp - take); d.flash = 3; a.stats.dmg += Math.round(take); a.blockHit = false;
  d.iaiUsed = true; d.iaiK = Math.max(.3, d.iaiT / CFG.IAI_FULL) * .45; d.iaiT = 0; d.cd.Q = CFG.IAI_CD; d.stats.parries++;
  d.setState('ST_IDLE'); d.face = (a.x >= d.x ? 1 : -1); d.inv = Math.max(d.inv, 6); d.startMove('IAI');
  const y = d.y - 115 * d.ch.scale; ring(d.x, y, '#e6f9ff', 10, 150, 18); spark(d.x + d.face * 30, y, '#ffffff', 16, 9); skFlakes(d.x, y, 12, 5);
  G.hitstop = Math.max(G.hitstop, 9); G.slow = Math.max(G.slow, 12); shake(8); SFX.play('parry');
  pop('当身', d.x, d.y - 262, '#e6f9ff', 42, FB); pop(`-${Math.round(take)}`, d.x, d.y - 200 * d.ch.scale, MUTE, 22, FN, 40); emit('EV_MECH', { who: d.idx, text: '居合 · 当身' });
  return true;
}

/* 铃：踩拍。出招落在拍点前后 BEAT_WIN 帧 */
const onBeatNow = () => { const u = (G.clock || 0) % CFG.BEAT; return u <= CFG.BEAT_WIN || u >= CFG.BEAT - CFG.BEAT_WIN; };
const beatOf = (a, m) => !!(m && m.beat) || !!(a.onBeat && a.move === m);
function beatHit(f, m) {
  if (m.cd) { const slot = m.cdSlot || m.slot; f.cd[slot] = Math.round(m.cd * CFG.BEAT_CD); }
  f.stats.beats = (f.stats.beats || 0) + 1;
  const y = f.y - 120 * f.ch.scale; ring(f.x, y, '#e8c45a', 6, 60, 10); skNote(f.x, y - 60);
  if (!G.demo) pop('踩拍', f.x, f.y - 245 * f.ch.scale, '#ffe9a8', 24, FB, 34);
  emit('EV_MECH', { who: f.idx, text: '节拍 · 踩拍' });
}
/* 澜：潮汐。专属键换潮，换的是一整套招；连段中换潮清掉「重复」衰减 */
const TIDE_MAP = { L: 'WL', L2: 'WL2', L3: 'WL3', H: 'WH', S: 'WS', FS: 'WFS', BS: 'WBS' };
const PAN_MAP = { L: 'YL', L2: 'YL2', L3: 'YL3', L4: 'YL4', H: 'YH', S: 'YS', FS: 'YFS', BS: 'YBS' };   // 衍逆盘
const altKey = (f, k) => (f.tide && f.ch.sigAct === 'tide' && TIDE_MAP[k]) || (f.pan && f.ch.dual && PAN_MAP[k]) || (fuLiveTether(f) && FU_LIGHT_MAP[k]) || (f.teth && f.ch.tether && FU_MAP[k]) || k;
/* 影：影印。专属键放下 / 换位；挨一下就碎 */
const SIGACT = { ju: f => yanSig(f), fu: f => fuSig(f), zhuan: f => zhuanSig(f) };   // 衍：九宫局；缚：飞钩 / 拽 / 收链；篆：落款
function tideFlip(f, manual) {
  f.tide = f.tide ? 0 : 1; f.tideT = 0; if (manual) f.cd.T = CFG.TIDE_CD;
  if (f.chain) { f.chain.last = null; f.chain.rep = 0; }
  const y = gy(f.z) - 8, col = f.tide ? '#8fe6dc' : '#4b63a8';
  ring(f.x, y - 90, col, 12, 110, 16); skDrops(f.x, y - 40, f.tide ? 22 : 12, f.tide ? 9 : 5); if (!G.demo) SFX.play('ui');
  pop(f.tide ? '涨潮' : '退潮', f.x, f.y - 250 * f.ch.scale, col, 28, FB, 40); emit('EV_MECH', { who: f.idx, text: manual ? '潮汐 · 换潮' : '潮汐 · 自动涨落' });
}
SIGACT.tide = f => {
  if (f.cd.T > 0) { if (isHuman(f) && f.denyT < G.frame) { f.denyT = G.frame + 30; pop(`换潮冷却 ${(f.cd.T / 60).toFixed(1)} 秒`, f.x, f.y - 240, MUTE, 19); } return false; }
  if (!['ST_IDLE', 'ST_WALK', 'ST_ATTACK'].includes(f.state)) return false;
  tideFlip(f, true); return true;
};
function tideTick(f) { if (G.rs === 'RS_FIGHT' && ++f.tideT >= CFG.TIDE_AUTO && f.state !== 'ST_ATTACK' && !f.chainedBy) tideFlip(f, false); }
const markRect = mk => ({ l: mk.x - 30, r: mk.x + 30, t: gy(mk.z) - 165, b: gy(mk.z) });
SIGACT.mark = f => {
  if (f.mark) return f.startMove('SWAP');
  if (f.cd.M > 0) { if (isHuman(f) && f.denyT < G.frame) { f.denyT = G.frame + 30; pop(`影印冷却 ${(f.cd.M / 60).toFixed(1)} 秒`, f.x, f.y - 240, MUTE, 19); } return false; }
  if (!f.grounded || !['ST_IDLE', 'ST_WALK', 'ST_ATTACK'].includes(f.state)) return false;
  f.mark = { x: f.x, z: f.z, face: f.face, t: 0 };
  const y = gy(f.z) - 100; ring(f.x, y, '#8399de', 8, 70, 14); skSmoke(f.x, y, 8, 16); if (!G.demo) SFX.play('ui'); pop('影印', f.x, y - 135, '#c9d3f2', 24, FB, 40); emit('EV_MECH', { who: f.idx, text: '影印 · 放下' });
  return true;
};
function markGone(f) { f.mark = null; f.cd.M = CFG.MARK_CD; }
function markBreak(f) {
  const mk = f.mark; if (!mk) return;
  const y = gy(mk.z) - 100; spark(mk.x, y, '#c9d3f2', 18, 9); ring(mk.x, y, '#4a6290', 10, 90, 14); skSmoke(mk.x, y, 10, 18); SFX.play('block'); pop('影印碎', mk.x, y - 135, MUTE, 22, FB, 40);
  emit('EV_MECH', { who: f.idx, text: '影印 · 碎' }); markGone(f);
}
function markTick(f) { if (f.swapT > 0) f.swapT--; if (f.mark && ++f.mark.t > CFG.MARK_LIFE) { skSmoke(f.mark.x, gy(f.mark.z) - 90, 6, 14); markGone(f); } }
function swapMark(f) {
  const mk = f.mark; if (!mk) return;
  const ox = f.x, oz = f.z;
  njPuff(f.x, f.y - 100 * f.ch.scale, 1.0);
  f.x = clamp(mk.x, CFG.WALL_L, CFG.WALL_R); setZ(f, mk.z); f.y = gy(f.z); mk.x = ox; mk.z = oz; mk.face = f.face;
  const op = G.f[1 - f.idx]; if (op) f.face = op.x >= f.x ? 1 : -1;
  f.inv = Math.max(f.inv, 6); f.swapT = 60;
  njPuff(f.x, f.y - 100 * f.ch.scale, .9); SFX.play('dash'); emit('EV_MECH', { who: f.idx, text: '影印 · 换位' });
}

/* 弦：站定装填 */
STANCE.reload = {
  walk: 0, chain: false, pose: 'xReload', label: '装填',
  can: f => f.arrows < CFG.QUIVER,
  why: () => '箭袋已满',
  enter: f => { f.reloadT = 0; },
  tick: f => {
    if (++f.reloadT < CFG.RELOAD) return;
    f.reloadT = 0; f.arrows++; const y = f.y - 150 * f.ch.scale;
    spark(f.x - f.face * 20, y, '#c9d3ff', 6, 4); if (!G.demo) SFX.play('ui'); emit('EV_MECH', { who: f.idx, text: '箭袋 · 装填' });
    if (f.arrows >= CFG.QUIVER) { ring(f.x, y, '#f4f6ff', 8, 70, 12); pop('箭满', f.x, f.y - 245, f.col, 20, FB, 36); }
  },
  release: f => { f.reloadT = 0; },
  act: (f, a) => { f.reloadT = 0; f.setState('ST_IDLE'); return f.startMove(a); },
};

