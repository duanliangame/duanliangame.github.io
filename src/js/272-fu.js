/* ---------- 缚 · 锁链（v7.0） ----------
   全游戏唯一能把对手拴住的人。专属键「飞钩」（MV_FU_FH，普通飞行物，打中带 hm.hook）钩中就拴住：f.teth = { len, t, life, nail, nx, nz, strain }。
   拴住时：两人距离超过链长就绷紧（clampAll 外包里 fuConstrain）——轻的被拖、重的拖不动（FU_MASS：灵动 1 / 均衡 2 / 沉重 3）；
   专属键 = 拽（FY，把对手拽到身前；拽不动比自己重的，反过来把自己拽过去；空中的隼被拽下地），钉住时 = 收链；
   前 + 特技 = 顺链（FT，自己扑过去肩撞，FU_MAP），后 + 特技 = 钉链（FN，锚点钉在地上，对手出不了那一圈，缚自由）。
   对手按破链键「断链」（simStep 里 fuSnapTry，花 FU_SNAP_COST 能量，没被连的时候），一直往外挣绷紧累积到 FU_STRAIN 也会断。
   全部只读写对战状态（fighter 字段、G.ents），确定性；联机哈希见 lsHashOf。 */
Object.assign(CFG, { FU_LEN_MIN: 150, FU_LEN_MAX: 380, FU_TETH_LIFE: 300, FU_NAIL_LIFE: 240, FU_HOOK_CD: 240, FU_SNAP_COST: 35, FU_STRAIN: 420,
  FU_YANK_F: 9, FU_YANK_STUN: 16, FU_HOOK_STUN: 10, FU_REEL_F: 10, FU_SNAP_STUN: 6 });   // 断链后缚踉跄 6 帧（v7.0 平衡：16 帧时对手断链 = 白送一次反打）
const FU_MASS = { fast: 1, mid: 2, heavy: 3 };
const FU_LIGHT_MAP = { L: 'FL', L2: 'FL2', L3: 'FL3' };
const fuLiveTether = f => f.ch.tether && f.teth && !f.teth.nail;
const FU_MAP = { FS: 'FT', BS: 'FN' };
const FU_IRON = ['#3b4148', '#9aa3ab', '#dfe4e8'];   // 链子：暗铁 / 铁 / 高光
const fuMass = f => FU_MASS[f.ch.mob] || 2;
const fuBy = d => { const a = d && G.f[1 - d.idx]; return a && a.teth ? a : null; };   // 谁拴着 d
const fuAnchor = f => f.teth.nail ? [f.teth.nx, f.teth.nz] : [f.x, f.z];
const fuDist = (f, op) => { const [ax, az] = fuAnchor(f); return Math.hypot(op.x - ax, op.z - az); };
function drawFuCue(c, f) {
  const m = f.move, kind = m.sk?.type, melee = m.slot === 'H' || m.slot === 'FCAST' || m.slot === 'FREEL';
  if (!kind && !melee) return;
  const y = gy(f.z) - (m.sk?.ground ? 3 : 8), T = f.teth;
  c.save(); c.globalAlpha = .45 + .4 * f.mt / m.startup; c.strokeStyle = '#f3dcc8'; c.lineWidth = 2.4;
  if (kind === 'nail' && T) {
    const dz = T.len * Math.abs(CFG.Z_Y1 - CFG.Z_Y0) / CFG.Z_MAX;
    c.setLineDash([9, 6]); c.beginPath(); c.ellipse(f.x, gy(f.z), T.len, Math.max(3, dz), 0, 0, Math.PI * 2); c.stroke();
  } else if ((kind === 'yank' || kind === 'zip') && T) {
    const op = G.f[1 - f.idx];
    c.setLineDash(kind === 'zip' ? [10, 5] : [3, 5]); line(c, [f.x, y], [op.x, gy(op.z) - 8]);
  } else if (kind === 'ring') {
    c.beginPath(); c.ellipse(f.x, y, m.sk.r1, 15, 0, 0, Math.PI * 2); c.stroke();
  } else {
    const x = f.x + f.face * 35, distance = melee ? m.range * f.ch.scale : 125;
    const end = f.x + f.face * distance;
    c.setLineDash(m.slot === 'H' ? [14, 6] : [4, 6]); line(c, [x, y], [end, y]); c.setLineDash([]);
    line(c, [end, y - 7], [end, y + 7]);
  }
  c.restore();
}
function fuHint(f, text) { if (isHuman(f) && f.denyT < G.frame) { f.denyT = G.frame + 30; pop(text, f.x, f.y - 240, MUTE, 19); } }
function fuLinks(x0, y0, x1, y1, n, col) {   // 画面：一串崩飞的链环
  if (G.demo) return;
  for (let i = 0; i <= n; i++) { const u = i / n; P_ADD({ k: 'chip', x: lerp(x0, x1, u), y: lerp(y0, y1, u), vx: rand(-6, 6), vy: -rand(2, 8), g: .45, life: 34, max: 34, col: i % 2 ? col : FU_IRON[1], sz: rand(4, 7), rot: rand(0, 6), vr: rand(-.4, .4) }); }
}
/* 钩中：拴住（链长 = 当时的距离） */
function fuTie(f, op) {
  if (op.state === 'ST_KO' || f.state === 'ST_KO') return;
  f.teth = { len: clamp(Math.hypot(op.x - f.x, op.z - f.z), CFG.FU_LEN_MIN, CFG.FU_LEN_MAX), t: 0, life: CFG.FU_TETH_LIFE, nail: false, nx: 0, nz: 0, strain: 0, taut: 0 };
  if (!G.ents.some(e => e.id === 'SK' && e.sk === 'teth' && e.owner === f)) G.ents.push({ id: 'SK', sk: 'teth', owner: f, cast: f.serial, cid: f.ch.id, face: f.face, x: f.x, z: f.z, y: gy(f.z), t: 0, life: 9, alpha: 1, done: true });   // done：不参与打碎影印等判定
  if (!G.demo) { pop('拴住', op.x, op.y - 250, '#f3d9c6', 30, FB, 40); SFX.play('block'); shake(4); }
  emit('EV_MECH', { who: f.idx, text: '锁链 · 拴住' });
}
function fuAdjustLength(f, opponent, delta) {
  if (!fuLiveTether(f)) return;
  const t = f.teth, length = clamp(t.len + delta, CFG.FU_LEN_MIN, CFG.FU_LEN_MAX);
  if (length === t.len) return;
  t.len = length;
  if (!G.demo) {
    const x = (f.x + opponent.x) / 2, y = (f.y + opponent.y) / 2 - 106;
    spark(x, y, '#dfe4e8', delta < 0 ? 6 : 3, 5); SFX.play(delta < 0 ? 'block' : 'swing', 35);
  }
  emit('EV_MECH', { who: f.idx, text: delta < 0 ? '锁链 · 收短' : '锁链 · 放长' });
}
function fuRelease(f, text) {
  if (!f.teth) return;
  f.teth = null; f.yank = null; f.zip = null;
  if (text && !G.demo) pop(text, f.x, f.y - 230, MUTE, 20, FB, 34);
}
/* 断链：对手挣断（按破链键，或者绷紧累积到上限） */
function fuSnap(a, d, byKey) {
  if (!a.teth) return;
  const [ax, az] = fuAnchor(a), mx = (ax + d.x) / 2, my = (gy(az) + d.y) / 2 - 100;
  fuRelease(a); a.cd.F = Math.max(a.cd.F || 0, byKey ? 120 : 60);
  if (byKey && a.state !== 'ST_KO' && !a.chainedBy && a.grounded && ['ST_IDLE', 'ST_WALK', 'ST_ATTACK'].includes(a.state) && !(a.move && a.move.finisher)) {
    if (a.chain) endChain(a, 'drop');
    a.move = null; a.buf = null; a.setState('ST_STAGGER'); a.stun = CFG.FU_SNAP_STUN; a.vx = (a.x >= d.x ? 1 : -1) * 4;
  }
  if (byKey) tugPush(d, CFG.TUG_EVADE || 10);
  if (!G.demo) {
    fuLinks(ax, gy(az) - 100, d.x, d.y - 100, 12, '#d0734a'); ring(mx, my, '#f3d9c6', 10, 150, 16); spark(mx, my, '#ffffff', 16, 10);
    pop(byKey ? '断链' : '链子绷断了', d.x, d.y - 270, '#f3d9c6', byKey ? 46 : 28, FB, 46); SFX.play('crush'); shake(byKey ? 10 : 6);
    if (byKey) { G.hitstop = Math.max(G.hitstop, 6); G.flash = Math.max(G.flash, .15); buzz([20, 30]); }
  }
  emit('EV_MECH', { who: d.idx, text: byKey ? '锁链 · 断链' : '锁链 · 绷断' });
}
/* simStep：被拴住的一方没被连时按破链键 = 断链（花能量）；返回 true 表示这一下用掉了 */
function fuSnapTry(d) {
  const a = fuBy(d); if (!a || d.state === 'ST_KO') return false;
  if (d.brk < CFG.FU_SNAP_COST) { fuHint(d, `断链需要 ${CFG.FU_SNAP_COST} 能量`); return true; }
  d.brk -= CFG.FU_SNAP_COST; d.stats.snaps = (d.stats.snaps || 0) + 1; fuSnap(a, d, true); return true;
}
/* 专属键：飞钩 / 拽 / 收链（SIGACT.fu） */
function fuSig(f) {
  const T = f.teth;
  if (T && T.nail) { fuRelease(f, '收链'); f.cd.F = Math.max(f.cd.F || 0, 40); if (!G.demo) SFX.play('ui'); emit('EV_MECH', { who: f.idx, text: '锁链 · 收链' }); return true; }
  if (!f.grounded) return false;
  return f.startMove(T ? 'FY' : 'FH');
}
/* 拽：把对手拽到身前；拽不动比自己重的（没被连时），反过来把自己拽过去 */
function fuYankStart(f) {
  const op = G.f[1 - f.idx], T = f.teth; if (!T || op.state === 'ST_KO') return;
  const dir = Math.sign(op.x - f.x) || f.face, gap = 92 * f.ch.scale, combo = op.chainedBy === f;
  const heavy = !combo && fuMass(op) > fuMass(f), so = combo ? 1 : heavy ? 0 : fuMass(f) / (fuMass(f) + fuMass(op));
  const mx = lerp(op.x, f.x, so), mz = lerp(op.z, f.z, so);   // 两人在这一点碰头
  const fx1 = clamp(heavy ? op.x - dir * gap : mx - dir * gap * (1 - so), CFG.WALL_L + 30, CFG.WALL_R - 30);
  const ox1 = clamp(heavy ? op.x : fx1 + dir * gap, CFG.WALL_L + 30, CFG.WALL_R - 30);
  f.yank = { t: 0, n: CFG.FU_YANK_F, heavy, fx0: f.x, fz0: f.z, fx1, fz1: heavy ? op.z : lerp(f.z, mz, 1 - so),
    ox0: op.x, oz0: op.z, oy0: op.y, ox1, oz1: heavy ? op.z : mz };
  if (!heavy) {
    if (op.move && !combo) { op.move = null; op.buf = null; }
    if (!combo) { if (op.chain) endChain(op, 'drop'); op.setState('ST_STAGGER'); op.stun = CFG.FU_YANK_F + CFG.FU_YANK_STUN; }
    else op.stun = Math.max(op.stun, CFG.FU_YANK_F + 10);
    op.vy = 0; op.vx = 0;
  }
  if (!G.demo) { SFX.play('swing', 70); pop(heavy ? '拽不动' : '拽', heavy ? f.x : op.x, (heavy ? f.y : op.y) - 240, '#f3d9c6', heavy ? 26 : 34, FB, 36); }
  emit('EV_MECH', { who: f.idx, text: heavy ? '锁链 · 拽不动' : '锁链 · 拽' });
}
function fuYankTick(f, op) {
  const Y = f.yank; Y.t++;
  const u = 1 - Math.pow(1 - Math.min(1, Y.t / Y.n), 2);
  f.x = lerp(Y.fx0, Y.fx1, u); setZ(f, lerp(Y.fz0, Y.fz1, u));
  if (!Y.heavy) { op.x = lerp(Y.ox0, Y.ox1, u); setZ(op, lerp(Y.oz0, Y.oz1, u)); op.y = Math.min(gy(op.z), lerp(Y.oy0, gy(op.z), u)); op.vy = 0; }
  if (!G.demo && Y.t % 2 === 0) dust(Y.heavy ? f.x : op.x, 1, gy(Y.heavy ? f.z : op.z));
  if (Y.t < Y.n) return;
  f.yank = null; fuRelease(f);
  if (!Y.heavy) {
    op.y = gy(op.z); op.vy = 0;
    if (op.ch.jumper && op.state !== 'ST_CHAINED') { land(op, 22); if (!G.demo) pop('拽下地', op.x, op.y - 250, '#f3d9c6', 26, FB, 36); }
    if (!G.demo) { dust(op.x, 6, gy(op.z)); shake(5); }
  }
}
/* 顺链：顺着链子扑到对手身前，到了肩撞挑起 */
function fuZipStart(f, m) {
  const op = G.f[1 - f.idx]; if (!f.teth) return;
  const dir = Math.sign(op.x - f.x) || f.face;
  f.zip = { t: 0, n: CFG.FU_REEL_F, x0: f.x, z0: f.z, x1: clamp(op.x - dir * 88 * f.ch.scale, CFG.WALL_L + 30, CFG.WALL_R - 30), z1: op.z, hm: m.hit };
  if (!G.demo) SFX.play('dash');
}
function fuZipTick(f, op) {
  const Z = f.zip; Z.t++;
  const u = Math.min(1, Z.t / Z.n), e = u * u * (3 - 2 * u);
  f.x = lerp(Z.x0, Z.x1, e); setZ(f, lerp(Z.z0, Z.z1, e));
  if (!G.demo) f.ghosts.push({ x: f.x, y: f.y, face: skFv(f), pose: { ...f.pose } }), f.ghosts.length > 5 && f.ghosts.shift();
  if (Z.t < Z.n) return;
  f.zip = null; fuRelease(f);
  if (Math.abs(op.x - f.x) < 150 * f.ch.scale && Math.abs(op.z - f.z) < 50 && Z.hm) skHitE(f, op, Z.hm, { sk: 'ring', x: f.x, z: f.z, cast: f.serial, face: f.face });
  if (!G.demo) { dust(f.x, 6, gy(f.z)); shake(4); }
}
/* 钉链：锚点钉在脚下，对手出不了那一圈 */
function fuNail(f) {
  const op = G.f[1 - f.idx], T = f.teth; if (!T) return;
  T.nail = true; T.nx = clamp(f.x + f.face * 24, CFG.WALL_L + 20, CFG.WALL_R - 20); T.nz = f.z;
  T.len = clamp(Math.hypot(op.x - T.nx, op.z - T.nz), CFG.FU_LEN_MIN, CFG.FU_LEN_MAX); T.life = T.t + CFG.FU_NAIL_LIFE; T.strain = 0;
  if (!G.demo) { dust(T.nx, 10, gy(T.nz)); ring(T.nx, gy(T.nz) - 6, '#d0734a', 8, T.len, 20); shake(7); SFX.play('crush'); pop('钉链', T.nx, gy(T.nz) - 230, '#f3d9c6', 32, FB, 40); }
  emit('EV_MECH', { who: f.idx, text: '锁链 · 钉链' });
}
{ const SS = skSpawn; skSpawn = function (f, m) {
  const t = m.sk && m.sk.type;
  if (t === 'yank') fuYankStart(f); else if (t === 'zip') fuZipStart(f, m); else if (t === 'nail') fuNail(f); else SS(f, m);
}; }
/* 飞钩打中：只拴住、蹭一点血、让对手顿一下，不开连段。
   v7.0 平衡：原来飞钩命中就开连段，390 外命中还吃「远距离硬直加成」，链子又把人拴在身边，几乎每一钩都变成满连段（电脑对打胜率 70%）。
   现在要连段得先「拽」过来，对手在拴住到被拽之间有机会断链。 */
function fuHookHit(f, op, hm, e) {
  if (op.state === 'ST_KO' || op.inv > 0 || f.chainedBy || op.chainedBy) return false;
  if (tryGuard(f, op, hm, op.x - (Math.sign(e.vx) || e.face) * 100, false)) { if (f.serial === e.cast && f.state === 'ST_ATTACK') f.hitDone = true; return 'block'; }
  if (f.serial === e.cast && f.state === 'ST_ATTACK') f.hitDone = true;
  const dmg = hm.dmg * f.ch.atk * op.ch.def * gearAtk(f) * gearDef(op);
  op.hp = Math.max(1, op.hp - dmg); f.stats.dmg += dmg;
  const armored = op.state === 'ST_ATTACK' && op.move && (op.move.armor || op.berserk > 0) && op.mt <= op.move.startup;
  if (!armored && ['ST_IDLE', 'ST_WALK', 'ST_ATTACK', 'ST_STANCE'].includes(op.state) && !(op.move && op.move.finisher)) { op.move = null; op.buf = null; op.setState('ST_STAGGER'); op.stun = CFG.FU_HOOK_STUN; op.vx = 0; }
  op.flash = 3;
  if (!G.demo) { G.hitstop = Math.max(G.hitstop, 4); spark(op.x, op.y - 116 * op.ch.scale, '#dfe4e8', 10, 7); }
  fuTie(f, op); return 'hit';
}
{ const H = skHitE; skHitE = function (f, op, hm, e) {
  return hm && hm.hook && f.ch.tether ? fuHookHit(f, op, hm, e) : H(f, op, hm, e); }; }
/* 拴住时：链子绷紧——超出链长的部分按体重分给两人（钉住时全算对手的） */
function fuConstrain(f, op) {
  const T = f.teth; if (!T || f.yank || f.zip || op.state === 'ST_KO') return;
  const [ax, az] = fuAnchor(f), dx = op.x - ax, dz = op.z - az, d = Math.hypot(dx, dz);
  if (d <= T.len) { T.strain = Math.max(0, T.strain - 3); T.taut = Math.max(0, T.taut - .1); return; }
  const ex = d - T.len;
  if (ex > 160) { fuSnap(f, op, false); return; }   // 一下子拉开太远（换位、钻门）：链子崩断
  const ux = dx / d, uz = dz / d;
  let so = 1;
  if (!T.nail) { const mf = fuMass(f), mo = fuMass(op); so = op.chainedBy === f ? 1 : f.chainedBy ? 0 : mf / (mf + mo); }
  op.x = clamp(op.x - ux * ex * so, CFG.WALL_L + 20, CFG.WALL_R - 20); setZ(op, op.z - uz * ex * so);
  if (so < 1) { f.x = clamp(f.x + ux * ex * (1 - so), CFG.WALL_L + 20, CFG.WALL_R - 20); setZ(f, f.z + uz * ex * (1 - so)); }
  const wasTaut = T.taut >= .5;
  T.taut = Math.min(1, T.taut + .25);
  if (!wasTaut && T.taut >= .5 && !G.demo) SFX.play('block', 30);
  if (op.chainedBy !== f) { T.strain += ex; if (T.strain >= CFG.FU_STRAIN) fuSnap(f, op, false); }
}
{ const C = clampAll; clampAll = function () { C(); for (const f of G.f) if (f.teth) fuConstrain(f, G.f[1 - f.idx]); }; }
function fuTick(f, op) {
  if (!f.ch.tether) return;
  if (f.zip && f.state !== 'ST_ATTACK') f.zip = null;
  if (f.yank && f.state !== 'ST_ATTACK') f.yank = null;
  const T = f.teth; if (!T) return;
  if (G.rs !== 'RS_FIGHT' || !op || op.state === 'ST_KO' || f.state === 'ST_KO') { fuRelease(f); return; }
  if (f.chainedBy) { fuRelease(f, '链脱手'); return; }
  T.t++;
  if (T.t >= T.life) { fuRelease(f, T.nail ? '链松了' : '脱钩'); return; }
  if (f.yank) fuYankTick(f, op); else if (f.zip) fuZipTick(f, op);
  const e = G.ents.find(o => o.id === 'SK' && o.sk === 'teth' && o.owner === f);   // 画链子的实体跟着两人走（画在两人前面）
  if (e) { const [ax, az] = f.teth ? fuAnchor(f) : [f.x, f.z]; e.x = (ax + op.x) / 2; e.z = Math.max(az, op.z, f.z) + .5; e.y = gy(e.z); e.life = e.t + 9; }
}
{ const V = v4Tick; v4Tick = function (f, op) { V(f, op); fuTick(f, op); }; }

/* 电脑：中距离甩飞钩；拴住后多半直接拽过来接轻击，远了顺链，对手想跑就钉链 */
function aiFu(ai, me, op, dist, tw, aw) {
  const P = ai.P, R = Math.random(), dz = Math.abs(op.z - me.z), T = me.teth;
  const press = (h, k) => ({ held: h ? { [h]: true } : {}, pressed: { [k]: true } });
  if (G.rs !== 'RS_FIGHT' || me.chainedBy || !['ST_IDLE', 'ST_WALK'].includes(me.state)) return null;
  if (ai.yankAt && G.frame - ai.yankAt < 45 && op.state === 'ST_STAGGER' && dist < 150 && dz < 30) { ai.yankAt = 0; if (R < .5 + .5 * P.smart) return press(null, 'l'); }   // 拽过来趁对手踉跄接轻击（飞钩不开连段，靠这一下开）
  if (!me.chain && dz < 25 && dist > 145 && dist < (T && !T.nail ? 175 : 203) && R > .93 && op.state !== 'ST_ATTACK') return press(tw, 'l');
  if (!T) {
    if (!me.chain && !(me.cd.F > 0) && dist > 170 && dist < 430 && dz < 36 && op.state !== 'ST_KO' && op.inv <= 0 && R < .025 + .045 * P.smart) return press(null, 'sig');
    return null;
  }
  if (T.nail) {
    if (T.t > T.life - 20 && R < .2) return press(null, 'sig');
    if (dist > 150 && dist < 250 && dz < 40 && R < .04 + .05 * P.smart) return press(null, 'h');   // 圈边上吃流星锤
    return null;
  }
  if (op.chainedBy === me && R < .3 + .5 * P.smart) { ai.yankAt = G.frame; return press(null, 'sig'); }   // 连段中拴着：拽过来续连段
  if (op.state === 'ST_ATTACK' && op.move && op.mt < op.move.startup && dist < 200) return null;   // 对手出手中别拽，先看
  if (dist > 140 && R < .04 + .07 * P.smart) {
    if (!(me.cd.FS > 0) && dist > 260 && fuMass(op) > fuMass(me) && R < .5) return press(tw, 's');   // 拽不动的就自己扑过去
    if (!(me.cd.BS > 0) && dist > 200 && R < .2) return press(aw, 's');   // 钉住
    ai.yankAt = G.frame; return press(null, 'sig');
  }
  return null;
}

/* ---- 缚的姿势（链子缠在前手，后手提着铁坠） ---- */
Object.assign(POSES, {
  fIdle: P_(.1, 0, .44, .06, -.36, -.1, .9, 2.2, .3, .7),
  fJabW: P_(-.04, 0, .45, 0, -.4, -.1, .55, 2.5, .3, .8), fJab: P_(.3, -.06, .7, .14, -.5, -.24, 1.55, 1.75, .2, .6),
  fWhipW: P_(-.12, 0, .45, 0, -.4, -.12, 2.4, 2.9, .4, 1.0), fWhip: P_(.36, -.05, .72, .14, -.55, -.24, 1.35, 1.25, -.3, .2),
  fCoilW: P_(.05, .05, .5, .05, -.44, -.14, .7, .3, .4, .9), fCoil: P_(.12, -.12, .6, .1, -.48, -.2, 2.5, 2.9, .5, 1.1),
  fMaceW: P_(-.22, 0, .44, -.06, -.48, -.14, .8, 1.6, -1.9, -2.4), fMace: P_(.5, -.04, .9, .2, -.66, -.3, 1.1, 1.0, 1.75, 1.6),
  fHookW: P_(-.18, -.05, .46, 0, -.46, -.12, 2.7, 3.1, .5, 1.2), fHook: P_(.42, -.05, .8, .16, -.6, -.26, 1.6, 1.58, .2, .5),
  fYankW: P_(.25, 0, .6, .1, -.4, -.14, 1.5, 1.6, .5, 1.0), fYank: P_(-.38, .1, .42, .2, -.68, -.04, .5, 1.9, -.4, .4),
  fReelW: P_(.3, 0, .66, .14, -.5, -.2, 1.55, 1.6, .3, .8), fReel: P_(.62, .08, .98, .24, -.74, -.34, .5, 1.4, -.2, .6),
  fNailW: P_(-.05, -.1, .5, .02, -.44, -.12, 2.6, 3.0, 2.4, 2.9), fNail: P_(.55, .25, .9, -.3, -.62, -.45, .3, .1, .2, 0),
  fSnakeW: P_(-.1, 0, .5, 0, -.44, -.12, 1.0, 2.4, .3, .8), fSnake: P_(.55, .15, .98, -.25, -.66, -.38, .75, .6, .1, .4),
  fDartW: P_(-.15, 0, .46, 0, -.44, -.12, .4, 2.8, .3, .8), fDart: P_(.4, -.06, .78, .16, -.58, -.26, 1.62, 1.6, .1, .5),
  fSpinW: P_(.05, 0, .5, .05, -.44, -.14, 2.2, 2.6, -2.2, -2.6), fSpin: P_(0, -.05, .55, .12, -.48, -.18, 1.6, 1.5, -1.6, -1.5, .5),
  fFinW: P_(-.2, -.15, .55, -.05, -.5, -.15, 2.8, 3.1, 2.7, 3.0), fFin: P_(.55, .1, .95, .15, -.72, -.3, .4, .2, .35, .15),
});
{ const c = CHAR.CH_FU, m = c.moves;
  c.poseSet = { ...POSES, idle: POSES.fIdle, guard: POSES.fIdle };
  Object.assign(m.FH, { wpose: 'fHookW' }); Object.assign(m.FY, { wpose: 'fYankW' }); Object.assign(m.FT, { wpose: 'fReelW' }); Object.assign(m.FN, { wpose: 'fNailW' });
  Object.assign(m.S, { wpose: 'fSnakeW' }); Object.assign(m.FS, { wpose: 'fDartW' }); Object.assign(m.BS, { wpose: 'fSpinW' }); m.FIN.wpose = 'fFinW';
  m.FCAST.wpose = 'fDartW'; m.FREEL.wpose = 'fYankW'; m.FL2.wpose = 'fYankW';
  m.L.gap = 3; m.L2.gap = 4;
  Object.defineProperty(m.FH, 'cd', { get: () => CFG.FU_HOOK_CD, enumerable: true });   // 飞钩冷却跟着 CFG.FU_HOOK_CD 走（后台可调）；原来写死在招式里，改 CFG 不生效
}

/* ---- 缚的画面 ---- */
function fuChain(c, x0, y0, x1, y1, sag, s, hot, white) {   // 一段链子：二次曲线上一节节的环，环交替横竖
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2 + sag, len = Math.hypot(x1 - x0, y1 - y0) + Math.abs(sag) * .6, n = Math.max(2, Math.min(40, Math.round(len / (11 * s))));
  c.lineCap = 'round';
  c.strokeStyle = white ? '#fff' : INK; c.lineWidth = 4.2 * s; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(mx, my, x1, y1); c.stroke();
  for (let i = 0; i <= n; i++) {
    const u = i / n, x = (1 - u) * (1 - u) * x0 + 2 * u * (1 - u) * mx + u * u * x1, y = (1 - u) * (1 - u) * y0 + 2 * u * (1 - u) * my + u * u * y1;
    const tx = 2 * (1 - u) * (mx - x0) + 2 * u * (x1 - mx), ty = 2 * (1 - u) * (my - y0) + 2 * u * (y1 - my), a = Math.atan2(ty, tx);
    c.save(); c.translate(x, y); c.rotate(a);
    c.strokeStyle = white ? '#fff' : i % 2 ? FU_IRON[1] : FU_IRON[2]; c.lineWidth = (i % 2 ? 2.4 : 2) * s;
    c.beginPath(); c.ellipse(0, 0, 6.5 * s, (i % 2 ? 1.6 : 3.6) * s, 0, 0, 7); c.stroke();
    c.restore();
  }
  if (hot && !white) { c.globalAlpha *= .5 * hot; c.strokeStyle = '#ffb08a'; c.lineWidth = 1.6 * s; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(mx, my, x1, y1); c.stroke(); c.globalAlpha /= .5 * hot; }
}
function fuHookShape(c, x, y, a, s, white) {   // 钩头
  c.save(); c.translate(x, y); c.rotate(a); c.lineCap = 'round';
  c.strokeStyle = INK; c.lineWidth = 7 * s; c.beginPath(); c.moveTo(-4 * s, 0); c.lineTo(14 * s, 0); c.arc(14 * s, 9 * s, 9 * s, -Math.PI / 2, Math.PI * .75); c.stroke();
  c.strokeStyle = white ? '#fff' : '#cfd5da'; c.lineWidth = 3.6 * s; c.beginPath(); c.moveTo(-4 * s, 0); c.lineTo(14 * s, 0); c.arc(14 * s, 9 * s, 9 * s, -Math.PI / 2, Math.PI * .75); c.stroke();
  c.fillStyle = white ? '#fff' : '#cfd5da'; c.beginPath(); c.moveTo(6 * s, 15 * s); c.lineTo(1 * s, 10 * s); c.lineTo(9 * s, 9 * s); c.fill();
  c.restore();
}
function fuWeight(c, x, y, s, white, hot) {   // 铁坠：带棱的铁球
  c.save(); c.translate(x, y);
  if (hot && !white) { c.shadowColor = '#ffb08a'; c.shadowBlur = 12; }
  c.fillStyle = white ? '#fff' : '#59616a'; c.strokeStyle = INK; c.lineWidth = 2.6 * s;
  c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = (i % 2 ? 9.5 : 12.5) * s; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fill(); c.shadowBlur = 0; c.stroke();
  if (!white) { c.fillStyle = 'rgba(223,228,232,.7)'; c.beginPath(); c.arc(-3 * s, -3 * s, 3 * s, 0, 7); c.fill(); }
  c.restore();
}
SK_PROP.CH_FU = (c, f, k, s, front, white) => {
  const m = f.state === 'ST_ATTACK' && f.move, sl = m && m.slot, live = m && f.mt >= m.startup - 1 && f.mt <= m.startup + m.active + 3;
  const sway = Math.sin((f.walkPh || 0) * .8 + G.frame * .05) * 6 * s;
  if (front) {   // 前手：缠着的链子 + 钩头（拴住时链子在场上，手里只剩一截）
    const h = k.fh;
    if (live && sl === 'FCAST') {
      const tip = Math.max(h[0], m.range * s * Math.min(1, (f.mt - m.startup + 2) / 3));
      fuChain(c, h[0], h[1], tip, h[1] + 9*s, 9*s, s, .6, white);
      fuHookShape(c, tip, h[1] + 9*s, .15, s, white); return;
    }
    if (f.teth || (m && m.id === 'MV_FU_FH' && f.mt > m.startup)) { fuChain(c, h[0], h[1], h[0] + 6 * s, h[1] + 14 * s, 3 * s, s, 0, white); return; }
    if (live && sl === 'L2') { const ex = 150 * s * Math.min(1, (f.mt - m.startup + 2) / 3); fuChain(c, h[0], h[1], h[0] + ex, h[1] + 8 * s, 18 * s, s, .6, white); fuHookShape(c, h[0] + ex, h[1] + 8 * s, .2, s, white); return; }
    if (live && sl === 'L3') { const ex = 120 * s; fuChain(c, h[0], h[1], h[0] + ex * .8, h[1] - 40 * s, -20 * s, s, .6, white); fuHookShape(c, h[0] + ex * .8, h[1] - 40 * s, -.8, s, white); return; }
    fuChain(c, h[0], h[1], h[0] + 4 * s + sway * .3, h[1] + 30 * s, 6 * s, s, 0, white); fuHookShape(c, h[0] + 4 * s + sway * .3, h[1] + 30 * s, 1.4, s * .9, white);
  } else {   // 后手：铁坠
    const h = k.bh;
    if (live && sl === 'H') { const u = Math.min(1, (f.mt - m.startup + 2) / 4), ex = 210 * s * u; fuChain(c, h[0], h[1], h[0] + ex, h[1] + 10 * s, -30 * s * (1 - u), s, .8, white); fuWeight(c, h[0] + ex, h[1] + 10 * s, s * 1.2, white, true); return; }
    if (m && sl === 'H' && f.mt < m.startup) { const a = -1.2 - f.mt * .45; fuChain(c, h[0], h[1], h[0] + Math.cos(a) * 60 * s, h[1] + Math.sin(a) * 60 * s, 0, s, 0, white); fuWeight(c, h[0] + Math.cos(a) * 60 * s, h[1] + Math.sin(a) * 60 * s, s, white, false); return; }
    fuChain(c, h[0], h[1], h[0] - 4 * s + sway, h[1] + 34 * s, 4 * s, s, 0, white); fuWeight(c, h[0] - 4 * s + sway, h[1] + 34 * s, s, white, false);
  }
};
SK.CH_FU = { ghost: '#b8563a',
  tick(f, m, sl, t, act, first) {
    const [hx, hy] = skAt(f), F = f.face, s = f.ch.scale, g = gy(f.z), sh = skW(f, skel(f).sh);
    if (sl === 'H' && t <= m.startup && t % 4 === 1) wpArc(sh[0], sh[1] - 10 * s, 64 * s, -2.6 + t * .3, -1.0 + t * .3, -F, 'rgba(154,163,171,.5)', '#dfe4e8', 6 * s, 8);   // 流星锤抡起来
    if (!first) return;
    if (sl === 'FCAST' || sl === 'FREEL') {
      skRing(hx + F * 18, hy, 'rgba(223,228,232,.8)', 4, 62, 10);
      if (sl === 'FREEL') wpArc(sh[0], sh[1], 116 * s, .6, -.9, F, 'rgba(208,115,74,.65)', '#f3dcc8', 9 * s, 11);
    }
    sl = m.arcSlot || sl;
    if (sl === 'L') { skRing(hx + F * 14, hy, 'rgba(223,228,232,.85)', 5, 44, 9); spark(hx + F * 18, hy, '#dfe4e8', 6, 7); }
    else if (sl === 'L2') { wpArc(sh[0], sh[1] + 6 * s, 160 * s, -1.0, .9, F, 'rgba(154,163,171,.6)', '#dfe4e8', 12 * s, 12); }
    else if (sl === 'L3') { wpArc(sh[0], sh[1], 130 * s, .9, -1.2, F, 'rgba(208,115,74,.55)', '#f3d9c6', 14 * s, 13); dust(f.x + F * 40, 4, g); }
    else if (sl === 'H') { wpArc(sh[0], sh[1], 220 * s, -1.4, .8, F, 'rgba(154,163,171,.7)', '#f3d9c6', 18 * s, 14); skRing(hx + F * 140 * s, hy, 'rgba(208,115,74,.8)', 8, 70, 12); shake(3); }
  },
  hit(a, x, y, pw, sl) {   // 打中：崩出几节链环的火星
    if (!sl) return;
    const big = sl === 'H' || sl === 'L3' || sl === 'FL3';
    for (let i = 0; i < (big ? 6 : 3); i++) P_ADD({ k: 'chip', x, y, vx: rand(-6, 6), vy: -rand(2, 7), g: .45, life: 24, max: 24, col: i % 2 ? '#dfe4e8' : '#d0734a', sz: rand(3, 5), rot: rand(0, 6), vr: rand(-.4, .4) });
    if (big) { skRing(x, y, 'rgba(208,115,74,.85)', 8, 90, 13); shake(4); }
  } };
NJ_CAST.CH_FU = (f, hx, hy) => { skRing(hx, hy, 'rgba(208,115,74,.85)', 6, 60, 12); for (let i = 0; i < 6; i++) P_ADD({ k: 'chip', x: hx, y: hy, vx: f.face * rand(2, 7), vy: -rand(1, 5), g: .35, life: 20, max: 20, col: '#dfe4e8', sz: rand(3, 5), rot: rand(0, 6), vr: rand(-.3, .3) }); };
CH_FX.CH_FU = 'rock';
/* 实体画法（drawEnt 按纵深缩放过；fuUn 把世界坐标换回缩放前） */
const fuUn = (e, x, y) => { const k = zs(e.z ?? CFG.Z_MAX / 2), gz = gy(e.z ?? CFG.Z_MAX / 2); return [e.x + (x - e.x) / k, gz + (y - gz) / k]; };
NJ_DRAW.CH_FU = {
  proj(c, e, A, t) {   // 飞钩 / 链镖 / 地蛇：从手里拖出一条链子
    const f = e.owner, F = Math.sign(e.vx) || e.face, s = f.ch.scale, hook = e.hm && e.hm.hook;
    const [hx, hy] = fuUn(e, ...skW(f, skel(f).fh));
    c.globalAlpha = A;
    if (e.ground) {   // 地蛇：贴地蛇行
      const y = gy(e.z) - 8, x0 = f.x + F * 40;
      c.lineCap = 'round'; c.strokeStyle = INK; c.lineWidth = 6; c.beginPath();
      for (let x = x0; (x - e.x) * F <= 0; x += F * 8) c.lineTo(x, y + Math.sin((x - e.x) * .06 + t * .8) * 7);
      c.stroke(); fuChain(c, x0, y, e.x, y, Math.sin(t * .8) * 6, 1, .4, false); fuWeight(c, e.x, y - 4, 1, false, true);
      return;
    }
    fuChain(c, hx, hy, e.x, e.y, 0, s, hook ? .5 : 0, false);
    if (hook) fuHookShape(c, e.x, e.y, F > 0 ? 0 : Math.PI, s * 1.15, false);
    else { c.save(); c.translate(e.x, e.y); c.scale(F, 1); c.fillStyle = '#cfd5da'; c.strokeStyle = INK; c.lineWidth = 2.4; c.beginPath(); c.moveTo(22, 0); c.lineTo(0, -8); c.lineTo(4, 0); c.lineTo(0, 8); c.closePath(); c.fill(); c.stroke(); c.restore(); }
  },
  teth(c, e, A, t) {   // 拴住：缚的手 → 对手的腰（钉住时：钉子 → 对手），绷紧时拉直发红
    const f = e.owner, T = f.teth; if (!T) return;
    const op = G.f[1 - f.idx], s = f.ch.scale, [ax, az] = fuAnchor(f);
    const a = T.nail ? [ax, gy(az) - 6] : skW(f, skel(f).fh), b = [op.x, op.y - 102 * op.ch.scale * zs(op.z)];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]), slack = Math.max(0, T.len - fuDist(f, op)), sag = Math.min(70, slack * .45) + 6 * (1 - T.taut);
    const [x0, y0] = fuUn(e, a[0], a[1]), [x1, y1] = fuUn(e, b[0], b[1]);
    const active = f.state === 'ST_ATTACK' && f.move?.arcSlot && f.mt > f.move.startup && f.mt <= f.move.startup + f.move.active;
    const jit = T.taut > .5 && CFG.GRAPHICS !== 'low' && !REDUCED ? (G.frame % 2 ? 1.5 : -1.5) : 0;
    c.globalAlpha = A;
    const pathSag = active && f.move.slot === 'FL2' ? sag * .33 : active && f.move.slot === 'FL3' ? sag + 24 : sag;
    fuChain(c, x0, y0 + jit, x1, y1 - jit, pathSag, s * .95, T.taut, false);
    if (T.nail) {   // 钉子 + 地上那一圈
      const gz = gy(az), [nx, ny] = fuUn(e, ax, gz), r = T.len / zs(e.z);
      const rz = r * Math.abs(CFG.Z_Y1 - CFG.Z_Y0) / CFG.Z_MAX, left = clamp((T.life - T.t) / CFG.FU_NAIL_LIFE, 0, 1);
      c.save(); c.globalAlpha = A * .55; c.strokeStyle = '#d0734a'; c.lineWidth = 3; c.setLineDash([14, 10]);
      c.beginPath(); c.ellipse(nx, ny, r, Math.max(3, rz), 0, 0, 7); c.stroke(); c.setLineDash([]);
      c.globalAlpha = A; c.strokeStyle = '#f3d9c6'; c.lineWidth = 4; c.beginPath(); c.ellipse(nx, ny, r, Math.max(3, rz), 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left); c.stroke(); c.restore();
      c.fillStyle = '#59616a'; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.moveTo(nx - 7, ny - 30); c.lineTo(nx + 7, ny - 30); c.lineTo(nx + 3, ny + 4); c.lineTo(nx - 3, ny + 4); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#b8563a'; c.fillRect(nx - 9, ny - 34, 18, 6);
    }
    if (CFG.GRAPHICS !== 'low' && !REDUCED && d > 0 && T.taut > .6 && G.frame % 6 === 0 && !G.demo) spark(lerp(a[0], b[0], .5), lerp(a[1], b[1], .5), '#ffb08a', 2, 3);
  },
  ring(c, e, A, t) {   // 铁索横江：一圈链子扫开
    const u = clamp(t / e.dur, 0, 1), r = lerp(e.r0, e.r1, 1 - (1 - u) * (1 - u)), G0 = gy(e.z), cy = G0 - 90, k = Math.max(0, 1 - Math.max(0, t - e.dur) / 10);
    c.globalAlpha = A * k;
    const n = 26; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + t * .35, x = e.x + Math.cos(a) * r, y = cy + Math.sin(a) * r * .32; c.save(); c.translate(x, y); c.rotate(a + Math.PI / 2); c.strokeStyle = i % 2 ? FU_IRON[1] : FU_IRON[2]; c.lineWidth = 2.6; c.beginPath(); c.ellipse(0, 0, 7, i % 2 ? 2 : 4, 0, 0, 7); c.stroke(); c.restore(); }
    c.strokeStyle = 'rgba(208,115,74,.6)'; c.lineWidth = 5; c.beginPath(); c.ellipse(e.x, cy, r, r * .32, 0, 0, 7); c.stroke();
  },
};
NJ_ULT.CH_FU = (c, q, t, X, cy, G0) => {   // 千钧锁：地下穿出四道锁链，把对手吊在半空
  if (q.tether && t < 25) {
    c.save(); c.globalAlpha = Math.min(1, (25 - t) / 10);
    fuChain(c, X - q.a.face * Math.min(150, q.tether.length / 2), q.tether.anchored ? G0 : cy + 18, X, cy, 12 * (1 - t / 25), 1, t / 25, false);
    c.restore();
  }
  if (t < 6) return;
  const out = clamp((q.dur - t) / 10, 0, 1), u = clamp((t - 6) / 20, 0, 1), e = 1 - Math.pow(1 - u, 3);
  c.globalAlpha = out;
  for (let i = 0; i < 4; i++) {
    const bx = X + [-320, -150, 150, 320][i], by = G0 + 10, tx = lerp(bx, X + (i < 2 ? -30 : 30), e), ty = lerp(by, cy - 20 + (i % 2 ? 30 : -30), e);
    fuChain(c, bx, by, tx, ty, 0, 1.4, t > 40 ? 1 : .5, false);
    c.fillStyle = 'rgba(13,10,9,.6)'; c.beginPath(); c.ellipse(bx, by, 40, 10, 0, 0, 7); c.fill();
  }
  if (t > 26) { c.strokeStyle = '#d0734a'; c.lineWidth = 6; c.beginPath(); c.ellipse(X, cy, 70, 26, 0, 0, 7); c.stroke(); njText(c, '锁', X, cy + 16, 54, '#f3d9c6'); }
  if (t >= 48) { const v = Math.min(1, (t - 48) / 8); njEll(c, X, cy, 50 + 160 * v, 30 + 90 * v, null, '#f3d9c6', 8 * (1 - v) + 2); njText(c, '缚', X, cy - 40, 130, BONE); }
  c.globalAlpha = 1;
};
for (const [id, from] of [['MECH_TETHER', 'MECH_ARMOR'], ['MV_FU_FH', 'MV_YUE_GRAB'], ['MV_FU_FY', 'MV_THROW'], ['MV_FU_FT', 'MV_YUE_FS'], ['MV_FU_FN', 'MV_YUE_S'], ['MV_FU_S', 'MV_YUE_S'], ['MV_FU_FS', 'MV_YING_S'], ['MV_FU_BS', 'MV_LAN_BS']]) if (ICONS[from]) ICONS[id] = { ...ICONS[from], fam: 'CH_FU' };
