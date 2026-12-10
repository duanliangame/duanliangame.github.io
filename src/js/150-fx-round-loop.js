/* ---------- 特效 ---------- */
const shake = v => { if (CFG.SHAKE) G.shake = Math.max(G.shake, v); };
const buzz = p => { if (!CFG.VIBRATE || G.demo || !navigator.vibrate) return; try { navigator.vibrate(p); } catch (e) {} };
function spark(x, y, col, n = 12, spd = 8) { for (let i = 0; i < n; i++) { const a = rand(0, Math.PI * 2), v = rand(spd * .4, spd); G.parts.push({ k: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: .2, life: randi(12, 24), max: 24, col, sz: rand(2, 4.5) }); } }
function ring(x, y, col, r0, r1, life) { G.parts.push({ k: 'ring', x, y, r0, r1, life, max: life, col }); }
function dust(x, n, y = gy(CFG.Z_MAX / 2)) { for (let i = 0; i < n; i++) G.parts.push({ k: 'dust', x: x + rand(-30, 30), y: y - 4, vx: rand(-2.5, 2.5), vy: rand(-2, -.4), g: .02, life: randi(18, 30), max: 30, col: 'rgba(200,180,160,', sz: rand(4, 9) }); }
function pop(text, x, y, col = BONE, size = 24, font = FU, life = 60) { if (G.demo) return; G.pops.push({ text, x: x === 640 ? x : clamp(x, CFG.WALL_L, CFG.WALL_R), y, col, size, font, life, max: life, w: x !== 640 }); }
function banner(text, sub, col, life = 75, stamp = false) { if (!G.demo) G.banner = { text, sub, col, life, max: life, stamp }; }
function updateFX() {
  G.shake *= .86; if (G.shake < .3) G.shake = 0;
  G.flash *= .86; if (G.flash < .02) G.flash = 0;
  for (const p of G.parts) { if (p.delay > 0) { p.delay--; continue; } p.life--; if (p.k === 'ring') continue; p.x += p.vx; p.y += p.vy; p.vy += p.g; p.vx *= .96; if (p.rot !== undefined) p.rot += p.vr; }
  for (const f of G.f) {
    if (f.berserk > 0 && G.frame % 3 === 0) skFlame(f.x + rand(-26, 26), f.y - rand(20, 170) * f.ch.scale, 1, 9, 0, .6);
    if (f.burnT > 0 && G.frame % 2 === 0) G.parts.push({ k: 'dust', x: f.x + rand(-30, 30), y: f.y - rand(10, 200) * f.ch.scale, vx: rand(-.4, .4), vy: -rand(1.5, 3.5), g: -.02, life: 26, max: 26, col: rgbp(f.col), sz: rand(4, 8) });
    if (f.ch.mech.id === 'MECH_THUNDER' && f.charge > 0 && G.frame % 24 === f.idx * 12) spark(f.x + f.face * rand(10, 40), f.y - rand(80, 160) * f.ch.scale, '#ffe066', 3, 4);
  }
  G.parts = G.parts.filter(p => p.life > 0);
  if (G.dim && --G.dim.t <= 0) G.dim = null;
  if (G.cutin && ++G.cutin.t >= G.cutin.life) G.cutin = null;
  if (!G.cine) { for (const p of G.pops) p.life--; G.pops = G.pops.filter(p => p.life > 0); }
  if (G.banner && --G.banner.life <= 0) G.banner = null;
  for (const f of G.f) if (!f.chainedBy && f.trail > f.hp) f.trail = Math.max(f.hp, f.trail - 5);
}

/* ---------- 回合流程 ---------- */
function startMatch(o) {
  applyRules(o.mode === 'online' ? o.cfg : CONF.data); applyArena(o.arena || 'AR_CLASSIC');
  G.spar = false; G.lastOpts = o; G.mode = o.mode; G.demo = false; G.rng = mulberry32(o.seed ?? ((Math.random() * 2 ** 31) | 0)); G.running = true; G.paused = false; G.stage = o.stage; G.dummy = o.dummy || 'stand';
  G.f = [new Fighter(0, CHAR[o.p1], false, o.g1 || 'GR_NONE', o.a1 || 'AS_ARCHER'), new Fighter(1, CHAR[o.p2], o.p1 === o.p2, o.g2 || 'GR_NONE', o.a2 || 'AS_HOUND')];
  G.aiLv = o.ai ?? CFG.AI_LEVEL;   // 活动关卡自带难度；其它模式照旧
  G.ai = [new AI(G.aiLv), new AI(o.mode === 'train' ? 1 : G.aiLv)];
  G.round = 1; G.roundsToWin = o.roundsToWin ?? CFG.ROUNDS_TO_WIN;
  G.log = []; G.lastMove = null; startRound(); go('PG_BATTLE'); SFX.init();
}
function startDemo() {
  applyRules(CONF.data); applyArena('AR_CLASSIC');
  G.demo = true; G.running = false; G.paused = false; G.autoP1 = false; G.rng = null; G.stage = pick(STAGES).id;
  G.roundsToWin = CFG.ROUNDS_TO_WIN;
  const pool = CHARS.filter(c => charOn(c.id)), a = pick(pool), b = pick(pool);
  G.f = [new Fighter(0, a, false, pick(GEAR).id, pick(ASSISTS).id), new Fighter(1, b, a === b, pick(GEAR).id, pick(ASSISTS).id)]; G.ai = [new AI(1), new AI(1)]; G.round = 1; startRound();
}
function startRound() {
  CFG.WALL_R = CFG.STAGE_W - CFG.WALL_L;
  for (const f of G.f) f.reset();
  Object.assign(G, { tug: 0, clock: 0, timer: CFG.ROUND_TIME * 60, rs: 'RS_INTRO', rsT: 0, parts: [], pops: [], ents: [], hitstop: 0, slow: 0, winner: null, banner: null, koFx: null, dim: null, cutin: null, cine: null });
  arenaReset();
  G.cam.x = CFG.STAGE_W / 2;
  if (G.demo) { G.f[0].x = CFG.STAGE_W / 2 - 20; G.f[1].x = CFG.STAGE_W / 2 + 200; for (const f of G.f) setZ(f, Z_DEMO / 2); G.rsT = 80; return; }   // v3.9：演示打在标题页中间的空当里
  banner(`第 ${G.round} 回合`, G.mode === 'train' ? '训练模式 · 不会被击倒' : (G.lastOpts && G.lastOpts.evName) || '', BONE, 60); SFX.play('round'); emit('EV_ROUND_START', { text: `R${G.round}` });
}
function roundOver() {
  const [A, B] = G.f;
  if (!G.demo && G.winner && G.winner.hp >= G.winner.maxHp) G.winner.stats.perfects = (G.winner.stats.perfects || 0) + 1;
  if (G.demo) { if (A.wins >= 2 || B.wins >= 2) startDemo(); else { G.round++; startRound(); } return; }
  if (A.wins >= G.roundsToWin || B.wins >= G.roundsToWin || G.round >= 9) endMatch();
  else { G.round++; startRound(); }
}
function endMatch() {
  G.running = false; const [A, B] = G.f, w = A.wins > B.wins ? A : B.wins > A.wins ? B : null;
  const who = f => G.mode === 'online' ? (f.idx === LS.me ? '你' : esc((LS.peer || ROOM.peer || {}).nick || '对手')) : f.idx === 0 ? '1P' : G.mode === 'cpu' ? 'CPU' : '2P';
  $('#resTitle').textContent = w ? `${w.ch.name} 胜` : '平局';
  $('#resSub').textContent = w ? `${who(w)} · ${w.ch.title}　回合 ${w.wins} : ${(w === A ? B : A).wins}` : `回合 ${A.wins} : ${B.wins}`;
  const rows = [['最高连段', f => f.stats.maxHits], ['最高掉落阶段', f => DROP_LEVELS[f.stats.maxLv].name], ['造成伤害', f => f.stats.dmg], ['破链次数', f => f.stats.breaks], ['闪避', f => f.stats.parries], ['终结技', f => f.stats.fins], ['呼叫外援', f => f.stats.assists], ['燃链', f => f.stats.burns || 0], ['闪避动作', f => f.stats.evades || 0], ...(G.arena === 'AR_GRAND' ? [['捡到道具', f => f.stats.items || 0]] : [])];
  $('#resTable').innerHTML = `<tr><th></th><th class="num">${who(A)} · ${A.ch.name}</th><th class="num">${who(B)} · ${B.ch.name}</th></tr>` + rows.map(([n, fn]) => `<tr><td>${n}</td><td class="num">${fn(A)}</td><td class="num">${fn(B)}</td></tr>`).join('');
  $('#resBest').innerHTML = [A, B].map(f => { const b = f.stats.best; return `<div><b>${who(f)} · 最佳连段</b>${b ? `<small>${b.hits} 连 · ${DROP_LEVELS[b.lv].name}</small>${b.route.map(e => icSVG(icFor(e.id) || '')).join('')}` : '<small>没有打出连段</small>'}</div>`; }).join('');
  if (w) { w.move = null; w.setState('ST_WIN'); }
  const rec = recMatch(), onl = G.mode === 'online';
  if (onl) onlineResult(w);
  else $('#resVerify').hidden = true;
  if (onl) { lsStop(); $('#resTitle').textContent = w ? (w.idx === LS.me ? '胜利' : '败北') : '平局'; }
  showResultAchievements(rec?.fresh || []);
  const ev = evAfterMatch(w);   // 不是活动对战时只清空活动结算区，返回 false
  const sto = storyAfterMatch(w);   // 剧情战：赢了直接接收尾对话（不进结算页），输了在结算页给「再战 / 跳过」
  if (sto === 'win') return;
  if (sto === 'lose') stLoseUI();
  $('#btnReselect').hidden = onl || ev || !!sto; $('#btnToTitle').textContent = onl ? '离开房间' : ev ? '返回活动' : sto ? '返回剧情' : '返回标题'; $('#btnRematch').textContent = onl ? '再来一局' : '再战';
  go('PG_RESULT');
}
function showResultAchievements(fresh, append = false) {
  const el = $('#resAch');
  if (!append) el.replaceChildren();
  if (!fresh.length) return;
  if (!el.firstChild) el.innerHTML = '<h3>解锁成就</h3><div class="achgrid"></div>';
  el.querySelector('.achgrid').insertAdjacentHTML('beforeend', fresh.map(a => `<div class="ach on">${icSVG(a.ic)}<b>${a.name}</b><small>${a.desc}</small></div>`).join(''));
  toast('解锁成就：' + fresh.map(a => a.name).join('、'));
}

/* ---------- 主循环 ---------- */
function step() {
  G.frame++;
  if (G.page === 'PG_RESULT') { for (const f of G.f) { f.intake(EMPTY); f.update(G.f[1 - f.idx]); } updateFX(); Input.endFrame(true); return; }
  const active = (G.running && !G.paused) || G.demo;
  if (!active) { Input.endFrame(true); return; }
  const [A, B] = G.f;
  const inA = (G.demo || G.autoP1) ? G.ai[0].think(A, B) : Input.read('P1');
  const inB = (G.demo || G.mode === 'cpu') ? G.ai[1].think(B, A) : G.mode === 'pvp' ? Input.read('P2') : dummyInput(B, A);
  Input.endFrame();
  simStep(inA, inB);
}
/* 推演一帧（只依赖双方输入和种子随机数，联机双方结果一致） */
function simStep(inA, inB) {
  const [A, B] = G.f; A.px = A.x; B.px = B.x;
  G.clock = (G.clock || 0) + 1;   // 对局内部节拍（铃的拍子按它算，联机两边一致）
  for (const f of G.f) if (f.ch.beat && G.rs === 'RS_FIGHT' && !G.demo && isHuman(f) && (G.clock + (LS.on ? LS.D : 0)) % CFG.BEAT === 0) SFX.play('ui');
  updateFX();
  if (G.cine) {   // 奥义演出：定格，只走演出帧
    njCineTick(G.cine);
    if (++G.cine.t >= G.cine.dur) { const ko = G.cine.ko; G.cine = null; G.slow = Math.max(G.slow, ko ? 80 : 20); if (ko) ko(); }
    return;
  }
  if (G.rs !== 'RS_FIGHT') {
    G.rsT++;
    for (const f of G.f) { f.intake(EMPTY); f.update(G.f[1 - f.idx]); }
    if (G.rs === 'RS_INTRO') { if (G.rsT === 58) { banner('开战', '', RED, 40); } if (G.rsT >= 90) G.rs = 'RS_FIGHT'; }
    else { if (G.rsT === 60 && G.winner && G.winner.state !== 'ST_KO') { G.winner.move = null; G.winner.setState('ST_WIN'); } if (G.rsT >= (G.demo ? 110 : 160)) roundOver(); }
    clampAll(); return;
  }
  A.intake(inA); B.intake(inB);
  for (const [d, inp] of [[A, inA], [B, inB]]) { if (inp.pressed.brk) { if (d.chainedBy) tryBreak(d); else if (fuSnapTry(d)) { /* 缚：断链 */ } else if (!d.chain) tryBurn(d); } if (inp.pressed.ast) callAssist(d); }
  if (G.hitstop > 0) { G.hitstop--; return; }
  A.update(B); B.update(A);
  resolveHits();
  if (G.rs === 'RS_FIGHT') { updEnts(); arenaTick(); }
  zhuanSettleStroke(A); zhuanSettleStroke(B);
  for (const f of G.f) { if (f.astCD > 0 && !f.chainedBy) f.astCD--; if (f.burnT > 0) f.burnT--; }
  if (G.rs !== 'RS_FIGHT') return;
  for (const f of G.f) if (f.chain && f.chain.target.state !== 'ST_CHAINED') endChain(f, 'recover');   // 保险：守方已经不在硬直里
  tugTick();
  for (const a of G.f) { const c = a.chain; if (c) { const d = c.target, s = c.byPup && a.pup ? a.pup : a, gx = s.x + s.face * (c.reach || CFG.CHAIN_DIST) * s.ch.scale - d.x; if (Math.abs(gx) < 240) { d.x += gx * .18; setZ(d, d.z + (s.z - d.z) * .22); } } }
  clampAll();
  for (const f of G.f) if (!f.chainedBy) f.brk = Math.min(CFG.BRK_MAX, f.brk + CFG.GAIN.passive);
  if (CFG.ROUND_TIME > 0 && G.mode !== 'train' && --G.timer <= 0) timeUp();
  if (G.mode === 'train' && !G.demo) for (const f of G.f) { if (!f.chainedBy && !f.chain && f.hp < f.maxHp) { if (++f.refill > 90) { f.hp = f.trail = f.maxHp; f.refill = 0; } } else f.refill = 0; }
}
function clampAll() {
  const [A, B] = G.f, dx = B.x - A.x, minD = 58, ph = f => f.state === 'ST_ATTACK' && f.move && f.move.phase && f.mt <= f.move.startup + f.move.active + 4;
  if (!ph(A) && !ph(B) && Math.abs(dx) < minD && Math.abs(A.y - B.y) < 120 && Math.abs(A.z - B.z) < CFG.Z_BODY && A.state !== 'ST_KO' && B.state !== 'ST_KO') { const o = (minD - Math.abs(dx)) / 2, s = dx >= 0 ? 1 : -1; A.x -= o * s; B.x += o * s; }
  const sep = Math.abs(B.x - A.x) - CFG.MAX_SEP;   // 两人最远距离：谁往外走就把谁拉回来
  if (sep > 0 && !G.demo) {
    const s = Math.sign(B.x - A.x) || 1, oa = Math.max(0, -(A.x - (A.px ?? A.x)) * s), ob = Math.max(0, (B.x - (B.px ?? B.x)) * s), t = oa + ob;
    A.x += s * sep * (t > 0 ? oa / t : .5); B.x -= s * sep * (t > 0 ? ob / t : .5);
  }
  const wl = G.demo ? CFG.STAGE_W / 2 - 110 : CFG.WALL_L, wr = G.demo ? CFG.STAGE_W / 2 + 230 : CFG.WALL_R;
  pillarPush();
  for (const f of G.f) f.x = clamp(f.x, wl, wr);
  if (G.demo) for (const f of G.f) if (f.z > Z_DEMO) setZ(f, Z_DEMO);
  for (const f of G.f) if (f.pup) pupClamp(f);
  for (const f of G.f) if (f.mark) f.mark.x = clamp(f.mark.x, CFG.WALL_L, CFG.WALL_R);
}

