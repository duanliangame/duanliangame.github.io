/* ---------- 核心：连段 / 暂存 / 掉落 / 破链 ---------- */
function onHit(a, d, m) {
  if (a.chain && a.chain.target === d) return chainHit(a, d, m);
  if (d.stoneT > 0 && !d.stoneUsed && !m.throw && d.state !== 'ST_GUARD' && zlvOf(a, m) < 3) { d.stoneUsed = true; pop('石肤', d.x, d.y - 270, '#c9b48e', 28, FB); return armorHit(a, d, m); }
  if (m.finisher) return;
  if (m.push) return shovePush(a, d, m);   // 磐·盾推：不起手连段，只把人顶开
  if (!m.throw && d.state === 'ST_ATTACK' && d.move && (d.move.armor || d.berserk > 0) && d.mt <= d.move.startup && !d.armorUsed && zlvOf(a, m) < 3) return armorHit(a, d, m);
  const counter = d.state === 'ST_ATTACK';
  if (d.chain) endChain(d, 'drop');
  d.move = null; d.buf = null; d.chainedBy = a; d.setState('ST_CHAINED');
  a.chain = { target: d, hits: 0, mom: counter ? CFG.COUNTER_MOM : 0, pushed: 0, lv: tugLv(a), pending: 0, committed: 0, last: null, rep: 0, startHp: d.hp };
  if (counter) pop('反击起手', d.x, d.y - 250, RED, 24, FB);
  if (m.throw) { d.vy = -7; d.y -= 1; dust(d.x, 8, d.y); shake(10); pop('投', d.x, d.y - 250, BONE, 44, FB); SFX.play('throw'); emit('EV_THROW', { who: a.idx }); }
  emit('EV_CHAIN_START', { who: a.idx, text: counter ? '反击' : m.id });
  chainHit(a, d, m);
}
function armorHit(a, d, m) {
  d.armorUsed = true; d.hp = Math.max(1, d.hp - m.dmg * CFG.ARMOR_DMG * a.ch.atk * d.ch.def * gearAtk(a) * gearDef(d));
  d.flash = 3; G.hitstop = Math.max(G.hitstop, 7); shake(7); a.blockHit = true;
  spark(d.x - a.face * 26, a.y - m.hbY * a.ch.scale, '#ffd38a', 12, 7); ring(d.x, d.y - 110, d.col, 20, 120, 16);
  pop((d.move && d.move.armorText) || '不动', d.x, d.y - 245, d.col, 34, FB); SFX.play('block'); emit('EV_MECH', { who: d.idx, text: '霸体吃下 ' + m.id });
}
function chainHit(a, d, m) {
  const c = a.chain;
  if (m.finisher) return finisherHit(a, d, m);
  if (m.push) return shovePush(a, d, m);   // 连段中的盾推：先结束连段（暂存照常结算），再顶开
  const silk = !!m.pup, src = silk ? a.pup : a; c.byPup = silk;   // 傀儡打的：方向、拖拽按傀儡算，伤害缠在丝上
  c.reach = m.reach != null ? m.reach : a.ch.sigAct === 'tide' ? (m.cpush > 6 ? CFG.CHAIN_DIST + m.cpush * 3 : m.cpush < 0 ? 72 : null) : null;   // 澜：涨潮招把人推远，退潮招拉近
  if (a.ch.dual) yanNormalHit(a, d, m, c);
  if (m.chainLen) fuAdjustLength(a, d, m.chainLen);
  c.rep = c.last === m.id ? c.rep + 1 : 1; c.last = m.id;
  const DL = DROP_LEVELS[c.lv], rp = c.rep >= 2;
  (c.route = c.route || []).push({ id: m.id, rp, t: G.frame }); if (c.route.length > 16) c.route.shift();
  const zlv = zlvOf(a, m), beat = beatOf(a, m);
  const dmg = m.dmg * DL.dmgMul * a.ch.atk * d.ch.def * gearAtk(a) * gearDef(d) * (d.stoneT > 0 ? .8 : 1) * (rp ? CFG.REPEAT_DMG_MUL : 1) * chargeMul(zlv) * heatMul(a) * (beat ? CFG.BEAT_DMG : 1) * (a.burnT > 0 ? CFG.BURN_DMG : 1) * v4DmgMul(a, d, m);
  const imm = silk ? 0 : dmg * CFG.IMMEDIATE_RATIO;
  d.hp = Math.max(0, d.hp - imm); c.hits++;
  if (silk) c.silk = (c.silk || 0) + dmg;
  else { c.pending += dmg - imm; if (c.silk > 0) silkBurst(a, d); }   // 本体打中：引爆缠丝
  c.mom += m.mom * (rp ? CFG.REPEAT_MOM_MUL : 1) * (a.burnT > 0 ? CFG.BURN_MOM : 1) * heatMul(a) * (beat ? CFG.BEAT_MOM : 1);
  d.brk = Math.min(CFG.BRK_MAX, d.brk + DL.gain * bgain(d));
  if (zlv >= 3) {
    c.mom += CFG.ZAP_MOM; fxBolt(d.x, d.y - 120 * d.ch.scale, '#ffe066', 1.4); G.flash = Math.max(G.flash, .25); shake(9);
    pop(`破势 +${CFG.ZAP_MOM} 势`, d.x, d.y - 290, '#ffe066', 30, FB); SFX.play('zap', 1); emit('EV_MECH', { who: a.idx, text: '蓄力 · 破势' });
  }
  if (a.ch.mech.id === 'MECH_FROST') {
    if (m.freeze && d.frost >= CFG.FROST_MAX) {
      c.mom += CFG.FREEZE_MOM; d.frost = 0; d.iceT = 42; G.hitstop = Math.max(G.hitstop, 12);
      for (let i = 0; i < 16; i++) G.parts.push({ k: 'flake', x: d.x + rand(-40, 40), y: d.y - rand(20, 200), vx: rand(-3, 3), vy: rand(-4, 1), g: .12, life: 40, max: 40, sz: rand(4, 8), rot: rand(0, 6), vr: rand(-.2, .2), col: '#e6f9ff' });
      pop(`冰封 +${CFG.FREEZE_MOM} 势`, d.x, d.y - 290, '#9fe3ff', 34, FB); SFX.play('freeze'); emit('EV_MECH', { who: a.idx, text: '寒蚀 · 冰封' });
    } else { d.frost = Math.min(CFG.FROST_MAX, (d.frost || 0) + 1); d.frostT = 0; }
  }
  if (m.turnOnHit) yanPan(a, a.pan ? 0 : 1);
  v4OnHit(a, d, m);
  a.brk = Math.min(CFG.BRK_MAX, a.brk + CFG.GAIN.landHit);
  d.flash = 4; d.hitAlt = !d.hitAlt; d.x += src.face * m.cpush;
  const wallX = src.face > 0 ? CFG.WALL_R : CFG.WALL_L;
  if (c.lv >= 1 && (c.walls || 0) < 2 && m.cpush >= 3 && Math.abs(d.x - wallX) < 34) {
    c.walls = (c.walls || 0) + 1; c.mom += CFG.WALL_MOM; G.hitstop = Math.max(G.hitstop, m.hitstop + 6); shake(14);
    fxWall(wallX, d.y - 110 * d.ch.scale, -src.face);
    pop(`撞墙 +${CFG.WALL_MOM} 势`, d.x - src.face * 40, d.y - 270, '#f2b09a', 30, FB); SFX.play('wall'); buzz([20, 20, 40]); emit('EV_WALL', { who: a.idx });
  }
  if (m.lift) d.vy = Math.min(d.vy, -m.lift * .2);
  const hx = d.x - src.face * 22, hy = src.y - m.hbY * src.ch.scale;
  spark(hx, hy, DL.lv >= 3 ? DL.color : BONE, 7 + m.hitstop, 5 + m.hitstop * .6); hitFx(a, hx, hy, m.hitstop);
  if (m.hitstop >= 8) ring(hx, hy, DL.lv >= 2 ? DL.color : BONE, 4, 40 + m.hitstop * 4, 10);
  G.hitstop = Math.max(G.hitstop, m.hitstop); shake(m.hitstop * .7);
  SFX.play('hit', m.dmg); buzz(6 + m.hitstop * 2);
  emit('EV_CHAIN_HIT', { who: a.idx, text: `${m.id} ${c.hits}连 势${Math.round(c.mom)}` });
  if (rp) pop(c.rep >= CFG.REPEAT_LIMIT ? '重复 · 断' : '重复 · 衰减', d.x, d.y - 230, MUTE, 20);
  tugPush(a, (c.mom - c.pushed) * (a.ch.tugMul || 1)); c.pushed = c.mom;   // 这一击的势推到整局的拉锯条上（磐进攻只推七成）
  for (const L = tugLv(a); a.chain && c.lv < L;) { c.lv++; commit(a, d, true); }
  if (checkKO(d, a)) return;
  // 受击硬直：越往后越短，接不上就被挣脱
  d.stun = d.stunMax = Math.max(4, Math.round((CFG.HS_BASE + m.hitstop) * CFG.WINDOW_MUL * a.ch.chainWin * (a.gear === 'GR_GLASS' ? 1.15 : 1) * (a.burnT > 0 ? CFG.BURN_WIN : 1)
    * (rp ? .75 : 1) * (silk ? .7 : 1) * Math.max(CFG.HS_FLOOR, 1 - CFG.HS_DECAY * (c.hits - 1))));   // 傀儡打中的硬直短三成：本体要抓紧引爆
  if (c.rep >= CFG.REPEAT_LIMIT) endChain(a, 'repeat');
}
function commit(a, d, threshold) {
  const c = a.chain; let n = c.pending; c.pending = 0;
  if (threshold && d.gear === 'GR_JADE' && !d.jadeUsed && n > 0) { d.jadeUsed = true; n *= .5; pop('护心玉 · 减半', d.x, d.y - 300, '#9fe0c8', 24, FB); }
  c.committed += n; d.hp = Math.max(0, d.hp - n);
  d.brk = Math.min(CFG.BRK_MAX, d.brk + CFG.GAIN.commit * bgain(d));
  if (!threshold) return;
  const DL = DROP_LEVELS[c.lv];
  pop(`掉落 Lv.${DL.lv} · ${DL.name}`, 640, 205, DL.color, 46, FB, 80);
  pop(`-${Math.round(n)}`, d.x, d.y - 200 * d.ch.scale, BONE, 34, FN, 60);
  G.hitstop = Math.max(G.hitstop, 12); G.flash = Math.max(G.flash, .3); G.slow = Math.max(G.slow, 16); shake(10 + DL.lv * 3);
  ring(d.x, d.y - 100, DL.color, 10, 180 + DL.lv * 40, 26);
  a.stats.maxLv = Math.max(a.stats.maxLv, DL.lv);
  SFX.play('commit', DL.lv); buzz([25, 30, 30 + DL.lv * 15]); emit('EV_DROP_COMMIT', { who: a.idx, lv: DL.lv, text: `${DL.id} 结算 ${Math.round(n)}` });
}
function finisherHit(a, d, m) {
  const c = a.chain;
  (c.route = c.route || []).push({ id: m.id, rp: false, t: G.frame });
  const dmg = m.dmg * a.ch.atk * d.ch.def * gearAtk(a) * gearDef(d) * DROP_LEVELS[c.lv].fin * (a.burnT > 0 ? CFG.BURN_DMG : 1) * heatMul(a);
  d.hp = Math.max(0, d.hp - dmg); c.hits++;
  if (c.silk > 0) silkBurst(a, d);
  commit(a, d, false);
  a.stats.fins++;
  pop(`-${Math.round(dmg)}`, d.x, d.y - 200, DROP_LEVELS[c.lv].color, 38, FN);
  G.hitstop = 20; G.slow = 46; G.flash = .6; shake(28); njUltStart(a, d, m);
  if (a.ch.dual) a.yanPoint = null;
  if (a.ch.tether) fuRelease(a);
  if (a.ch.scribe) zhuanClear(a);
  ring(d.x, d.y - 110, RED, 10, 420, 34); spark(d.x, d.y - 110, BONE, 34, 15); hitFx(a, d.x - a.face * 22, d.y - 110 * d.ch.scale, 14);
  d.vy = -15; SFX.play('finish'); buzz([60, 30, 140]); emit('EV_FINISH', { who: a.idx, text: `${m.id} ${Math.round(dmg)}` });
  spendTug(a);   // v3.2：奥义耗尽自己这边的势（终焉中放会结束终焉），不能连着放
  if (checkKO(d, a)) return;
  endChain(a, 'finish');
}
function endChain(a, reason) {
  const c = a.chain; if (!c) return;
  const d = c.target; a.chain = null; d.chainedBy = null;
  const DL = DROP_LEVELS[c.lv];
  const loose = reason === 'recover' || reason === 'repeat' || reason === 'drop' || reason === 'time';
  if (loose && c.pending >= 1) {   // v3.0：被挣脱时暂存照常结算（只有拆招能把暂存拆掉）
    const n = c.pending; c.committed += n; d.hp = Math.max(1, d.hp - n);
    pop(`-${Math.round(n)}`, d.x, d.y - 200 * d.ch.scale, BONE, 30, FN, 50);
  }
  if (loose && c.silk >= 1) { const n = c.silk; c.committed += n; d.hp = Math.max(1, d.hp - n); pop(`缠丝 -${Math.round(n)}`, d.x, d.y - 235 * d.ch.scale, '#d58fc6', 26, FN, 50); }   // 挣脱：缠丝按原数结算
  c.pending = 0; c.silk = 0;
  a.stats.dmg += Math.round(c.startHp - Math.max(0, d.hp));
  if (!a.stats.best || c.hits > a.stats.best.hits) a.stats.best = { hits: c.hits, lv: c.lv, route: (c.route || []).slice(-12) };
  a.stats.maxHits = Math.max(a.stats.maxHits, c.hits); a.stats.maxLv = Math.max(a.stats.maxLv, c.lv);
  const label = { recover: '对手挣脱', drop: '连段中断', repeat: '招式重复 · 中断', break: '拆招', finish: '终结', time: '时间到', ko: '击倒' }[reason] || '';
  if (reason !== 'ko') pop(`${c.hits} 连 · ${DL.name} · ${label}`, 640, 236, reason === 'break' ? (d.col) : BONE, 26, FU, 80);
  emit(reason === 'drop' || reason === 'recover' ? 'EV_CHAIN_DROP' : reason === 'repeat' ? 'EV_CHAIN_REPEAT' : 'EV_CHAIN_END', { who: a.idx, text: `${reason} ${c.hits}连 ${DL.id}` });
  if (reason === 'break' || reason === 'ko') return;
  if (loose) { d.stun = 0; d.move = null; d.setState(d.grounded ? 'ST_IDLE' : 'ST_FALL'); d.inv = Math.max(d.inv, CFG.RECOVER_INV); return; }   // 挣脱：直接回到可操作
  const fin = reason === 'finish', st = fin ? 'ST_KNOCKDOWN' : DL.end;
  d.setState(st); d.stun = fin ? CFG.FIN_DOWN : DL.stun; d.vx = a.face * (st === 'ST_KNOCKDOWN' ? 6 : 3);
  if (st === 'ST_KNOCKDOWN' && d.vy >= 0) d.vy = -6;
  d.inv = d.stun + CFG.END_PROTECT;
}
function tryBurn(f) {
  const busy = ['ST_KO', 'ST_WIN', 'ST_KNOCKDOWN', 'ST_WAKEUP', 'ST_CRUSH', 'ST_REPELLED', 'ST_STAGGER', 'ST_BREAK'].includes(f.state);
  if (f.burnT > 0 || busy) return;
  if (f.brk < brkCost(f)) { if (isHuman(f) && f.denyT < G.frame) { f.denyT = G.frame + 50; pop(`燃链需要 ${brkCost(f)} 能量`, f.x, f.y - 240, MUTE, 20); } return; }
  f.brk -= brkCost(f); f.burnT = CFG.BURN_TIME; f.stats.burns = (f.stats.burns || 0) + 1;
  const cy = f.y - 110 * f.ch.scale; ring(f.x, cy, f.col, 10, 220, 24); ring(f.x, cy, '#ffb347', 20, 160, 20); spark(f.x, cy, '#ffb347', 20, 10);
  G.hitstop = Math.max(G.hitstop, 6); G.flash = Math.max(G.flash, .2); shake(8);
  pop('燃链', f.x, f.y - 260, '#ffb347', 46, FB); SFX.play('burn'); buzz([20, 30, 60]); emit('EV_BURN', { who: f.idx });
}
/* v3.0 拆招：被连时看准攻方下一招出手的瞬间按破链键——
   对方招式在出手前 CHAI_WIN 帧到命中前（还没打中）都算拆中：拆掉这一招、震开对方、连段结束、暂存作废。
   按早 / 按空：扣 CHAI_MISS_COST 能量，CHAI_MISS_LOCK 帧内不能再拆。攻方可以故意慢半拍骗拆，但慢太多守方就挣脱了。 */
const chaiCost = d => Math.round(brkCost(d) * CFG.CHAI_COST);
const chaiMove = m => !!m && !m.grab && (m.dmg > 0 || !!m.sk);   // 指令投拆不了（提前按就是拆空）   // 近身招式和技能施放都能拆
const chaiWin = (o, m) => chaiMove(m) && !o.hitDone && o.mt >= m.startup - CFG.CHAI_WIN && o.mt <= m.startup + m.active;
const bodyLive = a => !!(a && a.state === 'ST_ATTACK' && chaiWin(a, a.move));
const pupLive = a => { const q = a && a.pup; return !!(q && q.state === 'attack' && q.move && chaiWin(q, q.move)); };   // 傀儡出手同样能拆
const chaiLive = a => bodyLive(a) || pupLive(a);
/* 对手现在能拆的那一下：{ s: 序号, mt, m: 招式 }（本体优先） */
const threatOf = a => a.state === 'ST_ATTACK' && chaiMove(a.move) ? { s: a.serial, mt: a.mt, m: a.move } : a.pup && a.pup.state === 'attack' && a.pup.move ? { s: a.pup.serial, mt: a.pup.mt, m: a.pup.move } : null;
function tryBreak(d) {
  const a = d.chainedBy; if (!a || !a.chain) return;
  if (G.frame < d.chaiLock) { if (isHuman(d) && d.denyT < G.frame) { d.denyT = G.frame + 30; pop('拆招冷却中', d.x, d.y - 240, MUTE, 20); } return; }
  if (d.brk < chaiCost(d)) { if (isHuman(d) && d.denyT < G.frame) { d.denyT = G.frame + 40; pop(`拆招需要 ${chaiCost(d)} 能量`, d.x, d.y - 240, MUTE, 20); } return; }
  if (chaiLive(a)) return doBreak(d);
  d.brk = Math.max(0, d.brk - CFG.CHAI_MISS_COST); d.chaiLock = G.frame + CFG.CHAI_MISS_LOCK;
  pop('拆空', d.x, d.y - 240, MUTE, 26, FB); SFX.play('ui'); emit('EV_MECH', { who: d.idx, text: '拆空' });
}
function doBreak(d) {
  const a = d.chainedBy; if (!a || !a.chain) return;
  const c = a.chain, refund = c.pending + (c.silk || 0), lv = c.lv;
  const byPup = !bodyLive(a) && pupLive(a), src = byPup ? a.pup : a;   // 拆的是傀儡那一下：震开傀儡，本体不受影响
  const ka = skel(src), h = toWorld(src, ka.fh), t = [d.x, d.y - 105 * d.ch.scale];
  for (let i = 0; i < 14; i++) { const u = i / 13; G.parts.push({ k: 'frag', x: lerp(h[0], t[0], u), y: lerp(h[1], t[1], u), vx: rand(-7, 7), vy: rand(-9, -2), g: .45, life: 50, max: 50, col: DROP_LEVELS[lv].color, rot: rand(0, 6), vr: rand(-.4, .4) }); }
  d.brk -= chaiCost(d); d.stats.breaks++;
  endChain(a, 'break'); tugPush(d, CFG.TUG_CHAI);
  if (a.yanPoint) a.yanPoint = null;
  if (a.teth) fuSnap(a, d, false);
  if (a.berserk > 0) heatBackfire(a);   // 烬：暴走中被拆，反噬自己
  d.setState('ST_BREAK'); d.stun = 22; d.inv = CFG.BREAK_INV;
  pop('拆', d.x, d.y - 270 * d.ch.scale, d.col, 44, FB);
  if (byPup) pupStagger(a, CFG.BREAK_STAGGER, d.x);
  else { a.move = null; a.buf = null; a.setState('ST_REPELLED'); a.stun = CFG.BREAK_STAGGER; a.vx = -a.face * CFG.BREAK_PUSH; a.vy = -5; }
  G.hitstop = 8; G.slow = 40; G.flash = .55; shake(22);
  const cx = d.x, cy = d.y - 110 * d.ch.scale;
  ring(cx, cy, BONE, 20, 440, 34); ring(cx, cy, d.col, 10, 300, 26); spark(cx, cy, BONE, 30, 14);
  banner('拆招 · 断链', `看破出手 · 暂存伤害 ${Math.round(refund)} 作废`, d.col);
  SFX.play('break'); buzz([30, 40, 90]);
  if (d.ch.scribe && !G.demo) P_ADD({ k: 'zDot', x: cx, y: cy, r: 34, life: 19, max: 19 }); emit('EV_BREAK', { who: d.idx, text: `在 ${DROP_LEVELS[lv].id} 拆招，作废 ${Math.round(refund)}` });
}
/* 闪避：侧闪 / 后撤步的无敌时间里躲开一次攻击 → 破链能量 +PARRY_GAIN（只有磐能挡，见「专属键 · 磐举盾」） */
function evade(d, a) {
  d.dodgeSer = a.serial; d.brk = Math.min(CFG.BRK_MAX, d.brk + CFG.PARRY_GAIN); d.stats.parries++; tugPush(d, CFG.TUG_EVADE);
  G.slow = Math.max(G.slow, 10); G.flash = Math.max(G.flash, .12);
  const y = d.y - 110 * d.ch.scale; ring(d.x, y, '#bfe9ff', 6, 120, 16); spark(d.x, y, '#e6f7ff', 10, 7);
  pop('闪避', d.x, d.y - 245, '#bfe9ff', 40, FB); SFX.play('parry'); buzz([10, 20]); emit('EV_PARRY', { who: d.idx });
  if (d.gear === 'GR_MIRROR') { d.hp = Math.min(d.maxHp, d.hp + 40); d.trail = Math.max(d.trail, d.hp); a.brk = Math.max(0, a.brk - 15); pop('镜心 +40', d.x, d.y - 290, '#ffe2a8', 26, FB); }
}
