/* ---------- 傀·缠丝（协议 23） ----------
   傀儡常驻在场上，专属键「换手」决定操作本体还是傀儡，没被控制的一方原地不动。
   傀儡打出的伤害缠在丝上（c.silk），本体打中时一次引爆；挣脱照常结算，拆招全部作废。
   傀儡挨打本体跟着掉血；傀儡耐久归零 → 本体「断线」。全部确定性。 */
const PUP_NPC = { scale: .9, color: '#9a6a44', dark: '#523420', alt: '#6a7a5a', altDark: '#34422c', skin: '#e9dcc6', hair: '#1a0f18', sash: '#d8a6cf', scarf: { at: 'hip', n: 4, len: 11 }, build: 21 };
function pupMake(f) {
  return { idx: f.idx + 2, owner: f, x: clamp(f.x + f.face * 130, CFG.WALL_L + 20, CFG.WALL_R - 20), z: f.z, y: gy(f.z), vx: 0, vy: 0, face: f.face, fv: f.face,
    hp: CFG.PUP_HP, state: 'idle', t: 0, move: null, mt: 0, hitDone: false, serial: -1, stun: 0, inv: 0, flash: 0, squash: 0, flipT: 0, buf: null, inp: EMPTY, walkPh: 0,
    ch: PUP_NPC, col: f.alt ? PUP_NPC.alt : PUP_NPC.color, alt: f.alt, pose: { ...(POSES.kpIdle || POSES.idle) }, scarf: [] };
}
const pupAlive = f => !!f.pup && f.pup.state !== 'broken';
const pupRect = q => ({ l: q.x - 30, r: q.x + 30, t: q.y - 160, b: q.y });
const pupInArea = (d, e, rx, rz) => !!d.pup && pupAlive(d) && Math.abs(d.pup.x - e.x) < rx + 28 && Math.abs(d.pup.z - e.z) < rz;
function pupHint(f, text) { if (isHuman(f) && f.denyT < G.frame) { f.denyT = G.frame + 40; pop(text, f.x, f.y - 240, MUTE, 19); } }
/* 输入分流：返回 true 表示这一帧的操作归傀儡 */
function pupIntake(f, inp) {
  const p = inp.pressed, q = f.pup;
  if (p.sig && G.rs === 'RS_FIGHT') pupSwap(f);
  if (f.ctl !== 'pup') { q.inp = EMPTY; return false; }
  q.inp = inp; f.inp = EMPTY; f.buf = null;
  if (p.h) q.buf = { act: 'H', t: CFG.BUFFER }; else if (p.l) q.buf = { act: 'L', t: CFG.BUFFER };
  else if (p.s || p.fin || p.ev) pupHint(f, '傀儡只会走、爪、扑 · 换手回本体');
  return true;
}
function pupSwap(f) {
  const q = f.pup;
  if (f.ctl === 'pup') f.ctl = 'body';
  else {
    if (!pupAlive(f)) return pupHint(f, f.cutT > 0 ? `断线中 · ${(f.cutT / 60).toFixed(1)} 秒` : '傀儡已毁 · 后 + 特技唤回');
    if (!['ST_IDLE', 'ST_WALK', 'ST_ATTACK'].includes(f.state)) return;
    f.ctl = 'pup';
  }
  f.buf = null; q.buf = null; q.inp = EMPTY;
  const t = f.ctl === 'pup' ? q : f;
  ring(t.x, t.y - 110, '#f3dcef', 8, 70, 12); SFX.play('ui'); emit('EV_MECH', { who: f.idx, text: f.ctl === 'pup' ? '缠丝 · 换手到傀儡' : '缠丝 · 换手回本体' });
}
/* 每帧（跟在本体状态机后面）：断线倒计时、傀儡移动和出招 */
function pupStep(f, op) {
  const q = f.pup;
  if (f.cutT > 0) f.cutT--;
  if (f.ctl === 'pup' && !['ST_IDLE', 'ST_WALK', 'ST_ATTACK'].includes(f.state)) { f.ctl = 'body'; q.buf = null; q.inp = EMPTY; }   // 本体一挨打，控制权立刻回本体
  if (q.inv > 0) q.inv--; if (q.flash > 0) q.flash--; if (q.squash > 0) q.squash--;
  if (q.buf && --q.buf.t <= 0) q.buf = null;
  q.t++;
  if (q.state === 'hit') { q.x += q.vx; q.vx *= .82; if (--q.stun <= 0) q.state = 'idle'; }
  else if (q.state === 'reel') pupReelTick(f, q);
  else if (q.state === 'attack') pupAttackTick(f, q, op);
  else if (q.state !== 'broken') pupWalk(f, q, op);
  pupClamp(f);
  pupPose(f, q);
}
function pupWalk(f, q, op) {
  if (Math.abs(op.x - q.x) > 6) q.face = op.x > q.x ? 1 : -1;
  if (q.buf && G.rs === 'RS_FIGHT') { const a = q.buf.act; q.buf = null; return pupStart(f, op, a === 'H' ? f.ch.moves.PH : f.ch.moves.PL); }
  const h = q.inp.held, d = (h.right ? 1 : 0) - (h.left ? 1 : 0), dz = (h.down ? 1 : 0) - (h.up ? 1 : 0), k = CFG.MOVE_MUL;
  if (!d && !dz) { q.state = 'idle'; return; }
  q.x += d * CFG.PUP_SPEED * k; if (dz) setZ(q, q.z + dz * CFG.Z_SPEED * k);
  q.walkPh += .26 * (d * q.face || 1); q.state = 'walk';
}
function pupStart(f, op, m) {
  const q = f.pup;
  if (Math.abs(op.x - q.x) > 6) q.face = op.x > q.x ? 1 : -1;
  q.state = 'attack'; q.move = m; q.mt = 0; q.hitDone = false; q.serial = ++SERIAL;
  SFX.play(m.sfx || 'swing', m.dmg);
}
function pupAttackTick(f, q, op) {
  const m = q.move, mv = f.ch.moves; q.mt++;
  const act = m.startup + m.active, total = act + m.recovery;
  if (m.lunge && q.mt > m.startup - 4 && q.mt <= act) q.x += q.face * m.lunge / (m.active + 4);
  if (q.mt <= m.startup && CFG.Z_TRACK > 0) { const dz = op.z - q.z; if (Math.abs(dz) > .5 && Math.abs(dz) <= CFG.Z_HIT + CFG.Z_TRACK) setZ(q, q.z + Math.sign(dz) * Math.min(Math.abs(dz), CFG.Z_TRACK / Math.max(3, m.startup))); }
  if (q.buf && q.hitDone && q.mt > m.startup + 1) { const a = q.buf.act; q.buf = null; return pupStart(f, op, a === 'H' ? mv.PH : m === mv.PL ? mv.PL2 : mv.PL); }   // 打中后取消
  if (q.buf && q.buf.act === 'L' && m === mv.PL && q.mt > act + 2) { q.buf = null; return pupStart(f, op, mv.PL2); }
  if (q.mt >= total) { q.move = null; q.state = 'idle'; }
}
/* 收线：傀儡被丝线猛扯回本体身边 */
function pupReelStart(f) {
  if (!pupAlive(f)) return;
  const q = f.pup; q.state = 'reel'; q.move = null; q.buf = null; q.hitDone = false; q.serial = ++SERIAL; q.t = 0;
  SFX.play('dash'); emit('EV_MECH', { who: f.idx, text: '缠丝 · 收线' });
}
function pupReelTick(f, q) {
  const dx = f.x + f.face * 46 - q.x, v = 30;
  q.x += Math.sign(dx) * Math.min(Math.abs(dx), v); setZ(q, q.z + clamp(f.z - q.z, -5, 5));
  if (Math.abs(dx) > 8) q.face = dx > 0 ? 1 : -1;
  if (G.frame % 2 === 0) dust(q.x, 1, gy(q.z));
  if (Math.abs(dx) <= v || q.t > 40) q.state = 'idle';
}
/* 傀儡打人（在双方都更新完之后结算） */
function pupResolve(f, op) {
  const q = f.pup;
  if (q.hitDone || !(q.state === 'attack' || q.state === 'reel')) return;
  const reel = q.state === 'reel', m = reel ? f.ch.moves.FS.hit : q.move;
  if (!reel && (q.mt <= m.startup || q.mt > m.startup + m.active)) return;
  if (G.rs !== 'RS_FIGHT' || op.state === 'ST_KO' || f.chainedBy || (op.chainedBy && op.chainedBy !== f)) return;
  let rect;
  if (reel) rect = { l: q.x - 42, r: q.x + 42, t: q.y - 170, b: q.y - 30 };
  else { const x1 = q.x + q.face * 12, x2 = q.x + q.face * m.range * PUP_NPC.scale, cy = q.y - m.hbY * PUP_NPC.scale; rect = { l: Math.min(x1, x2), r: Math.max(x1, x2), t: cy - m.hbH / 2, b: cy + m.hbH / 2 }; }
  if (Math.abs(op.z - q.z) > Math.max(CFG.Z_HIT, 24) || !overlap(rect, hurtRect(op))) return;
  if (op.inv > 0) {   // 闪避傀儡
    if (!op.chainedBy && op.dodgeSer !== q.serial && op.state === 'ST_ATTACK' && op.move && (op.move.side || op.move.dash < 0)) { evade(op, f); op.dodgeSer = q.serial; }
    return;
  }
  q.hitDone = true;
  const perfect = op.pg > 0;
  if (tryGuard(f, op, m, q.x, false)) { if (perfect) pupStagger(f, CFG.PERFECT_STUN, op.x); return; }   // 磐举盾：盾反震住傀儡
  onHit(f, op, m);
  if (reel && op.chainedBy === f) { const gap = Math.abs(f.x - op.x) - 90; if (gap > 0) op.x += Math.sign(f.x - op.x) * Math.min(gap, 130); }   // 收线撞到人：算本体打中，顺势把人往本体这边带（不能取消收招）
}
/* 对手打傀儡：傀儡掉耐久，本体按比例跟着掉血 */
function pupStrike(a, d, m, rect, z, fromX) {
  const q = d.pup;
  if (!m || !q || !pupAlive(d) || q.inv > 0 || a.chainedBy || d.state === 'ST_KO' || G.rs !== 'RS_FIGHT') return false;
  if (Math.abs(z - q.z) > (m.zr || CFG.Z_HIT) || !overlap(rect, pupRect(q))) return false;
  const dmg = m.dmg * a.ch.atk * d.ch.def * gearAtk(a) * gearDef(d), share = dmg * CFG.PUP_SHARE;
  q.hp = Math.max(0, q.hp - dmg); q.flash = 4;
  pupStagger(d, 18, fromX ?? a.x);
  d.hp = Math.max(0, d.hp - share); a.stats.dmg += Math.round(share);
  G.hitstop = Math.max(G.hitstop, Math.min(8, m.hitstop || 6)); shake(5); SFX.play('hit', m.dmg);
  spark(q.x, q.y - 100, '#e9d3a8', 10, 7); for (let i = 0; i < 5; i++) G.parts.push({ k: 'chip', x: q.x, y: q.y - 100, vx: rand(-6, 6), vy: -rand(2, 6), g: .45, life: 30, max: 30, col: i % 2 ? '#9a6a44' : '#523420', sz: rand(3, 6), rot: rand(0, 6), vr: rand(-.3, .3) });
  pop(`傀 -${Math.round(dmg)}`, q.x, q.y - 215, '#e9d3a8', 22, FN, 40); pop(`-${Math.round(share)}`, d.x, d.y - 200 * d.ch.scale, MUTE, 22, FN, 40);
  emit('EV_MECH', { who: d.idx, text: '缠丝 · 傀儡挨打' });
  if (q.hp <= 0) pupBreak(d);
  if (d.hp <= 0) checkKO(d, a);
  return true;
}
function pupStagger(f, n, fromX) {
  const q = f.pup; if (!pupAlive(f)) return;
  q.state = 'hit'; q.stun = n; q.move = null; q.buf = null; q.vx = (q.x >= fromX ? 1 : -1) * 6; q.inv = Math.max(q.inv, 16);
}
function pupBreak(f) {
  const q = f.pup; q.state = 'broken'; q.hp = 0; q.move = null; q.buf = null; q.vx = 0;
  f.cutT = CFG.PUP_CUT; f.ctl = 'body'; if (f.chain) f.chain.byPup = false; f.stats.pupLost = (f.stats.pupLost || 0) + 1;
  pop('傀儡毁 · 断线', f.x, f.y - 260, '#d58fc6', 32, FB); SFX.play('crush'); shake(10);
  for (let i = 0; i < 14; i++) G.parts.push({ k: 'chip', x: q.x, y: q.y - rand(20, 150), vx: rand(-7, 7), vy: -rand(2, 9), g: .45, life: 44, max: 44, col: i % 3 ? '#9a6a44' : '#e9dcc6', sz: rand(4, 9), rot: rand(0, 6), vr: rand(-.3, .3) });
  emit('EV_MECH', { who: f.idx, text: '缠丝 · 傀儡毁' });
}
function pupSummon(f) {
  f.pup = pupMake(f); f.pup.x = clamp(f.x + f.face * 90, CFG.WALL_L + 20, CFG.WALL_R - 20);
  ring(f.pup.x, f.pup.y - 90, f.col, 10, 90, 16); pop('唤傀', f.pup.x, f.pup.y - 235, f.col, 28, FB); SFX.play('assist'); emit('EV_MECH', { who: f.idx, text: '缠丝 · 唤傀' });
}
/* 场地边界、丝线长度、石柱 */
function pupClamp(f) {
  const q = f.pup, L = CFG.THREAD_MAX;
  if (q.x - f.x > L) q.x = f.x + L; else if (f.x - q.x > L) q.x = f.x - L;
  for (const p of G.pillars || []) {
    const dx = q.x - p.x, dz = q.z - p.z, ex = p.rx + 22, ez = p.rz + 8, ox = ex - Math.abs(dx), oz = ez - Math.abs(dz);
    if (ox > 0 && oz > 0) { if (ox / ex < oz / ez) q.x += (Math.sign(dx) || 1) * ox; else setZ(q, q.z + (Math.sign(dz) || 1) * oz); }
  }
  q.x = clamp(q.x, CFG.WALL_L, CFG.WALL_R); q.y = gy(q.z);
}
function pupPose(f, q) {
  let tgt = POSES.kpIdle, k = .2;
  if (q.state === 'broken' || f.state === 'ST_KO') { tgt = POSES.kpDown; k = .18; }
  else if (q.state === 'hit') { tgt = POSES.kpHit; k = .4; }
  else if (q.state === 'reel') { tgt = POSES.kpReel; k = .45; }
  else if (q.state === 'attack') {
    const m = q.move;
    tgt = q.mt <= m.startup ? POSES[m.pose + 'W'] : q.mt <= m.startup + m.active + 5 ? POSES[m.pose] : POSES.kpIdle; k = q.mt <= m.startup ? .45 : .6;
  } else if (q.state === 'walk') {
    const s = Math.sin(q.walkPh), c = Math.cos(q.walkPh), b = POSES.kpIdle;
    tgt = { ...b, lean: .2, fT: .05 + s * .5, fS: -.05 + s * .5 - .5 * Math.max(0, c), bT: .05 - s * .5, bS: -.05 - s * .5 - .5 * Math.max(0, -c) }; k = .35;
  }
  for (const key of PKEYS) q.pose[key] += (tgt[key] - q.pose[key]) * k;
  q.fv += clamp(q.face - q.fv, -.34, .34);
}
function silkBurst(a, d) {
  const c = a.chain, n = c.silk * CFG.SILK_MUL; c.silk = 0;
  d.hp = Math.max(0, d.hp - n); c.committed += n; a.stats.bursts = (a.stats.bursts || 0) + 1;
  const y = d.y - 110 * d.ch.scale;
  ring(d.x, y, '#f3dcef', 10, 200, 20); ring(d.x, y, a.col, 6, 130, 16); spark(d.x, y, '#f3dcef', 22, 11);
  pop(`缠丝引爆 -${Math.round(n)}`, d.x, d.y - 300 * d.ch.scale, '#f3dcef', 30, FB, 60);
  G.hitstop = Math.max(G.hitstop, 10); G.flash = Math.max(G.flash, .2); shake(10); SFX.play('commit', 2);
  emit('EV_MECH', { who: a.idx, text: `缠丝 · 引爆 ${Math.round(n)}` });
}

