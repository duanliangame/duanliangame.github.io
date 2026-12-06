/* ---------- 外援 AS ---------- */
const AS_MOVE = {
  ARROW: MV('MV_AS_ARROW', '弓手 · 一箭', 0, 1, 0, 30, 15, 10, 0, 120, 30, 6, 'punch', { assist: true, cpush: 4 }),
  HOUND: MV('MV_AS_HOUND', '猎犬 · 扑咬', 0, 1, 0, 24, 12, 8, 0, 40, 40, 6, 'kick', { assist: true, cpush: 6 }),
  FALCON: MV('MV_AS_FALCON', '猎鹰 · 俯冲', 0, 1, 0, 26, 14, 0, 0, 150, 40, 7, 'kick', { assist: true, cpush: 3, overhead: true }),
  MONK: MV('MV_AS_MONK', '武僧 · 定身掌', 0, 1, 0, 20, 14, 20, 0, 120, 60, 8, 'palm', { assist: true, cpush: 2 }),
};
const NPC = {
  AS_GUARD: { scale: 1.12, color: '#6f7780', dark: '#3c4248', skin: '#c9a88a', hair: '#1a1a1a', sash: '#b8bec6', scarf: { at: 'head', n: 3, len: 10 }, build: 36 },
  AS_ARCHER: { scale: .95, color: '#8a6a32', dark: '#4a3818', skin: '#d8b48e', hair: '#22160c', sash: '#e8d39a', scarf: { at: 'head', n: 4, len: 12 }, build: 24 },
  AS_HEALER: { scale: .92, color: '#2f7a55', dark: '#174230', skin: '#e2c2a0', hair: '#efe9df', sash: '#efe9df', scarf: { at: 'hip', n: 5, len: 12 }, build: 26 },
  AS_MONK: { scale: 1.05, color: '#c4702e', dark: '#6b3412', skin: '#d2a07a', hair: '#d2a07a', sash: '#f2c84b', scarf: { at: 'hip', n: 3, len: 10 }, build: 33 },
};
function callAssist(f) {
  const busy = ['ST_KO', 'ST_WIN', 'ST_KNOCKDOWN', 'ST_WAKEUP', 'ST_CRUSH', 'ST_REPELLED', 'ST_STAGGER'].includes(f.state);
  if (f.astCD > 0 || f.chainedBy || busy) {
    if (isHuman(f) && f.denyT < G.frame) { f.denyT = G.frame + 40; pop(f.astCD > 0 ? `外援冷却中 · ${Math.ceil(f.astCD / 60)} 秒` : f.chainedBy ? '被锁定时不能呼叫外援' : '现在不能呼叫外援', f.x, f.y - 240, MUTE, 20); }
    return;
  }
  f.astCD = CFG.ASSIST_CD; f.stats.assists++;
  const id = f.assist, e = { id, owner: f, face: f.face, t: 0, x: f.x - f.face * 70, z: f.z, y: gy(f.z), alpha: 0, life: 60 };
  if (id === 'AS_GUARD') { e.x = f.x + f.face * 80; e.life = 130; }
  if (id === 'AS_ARCHER') { e.x = f.x - f.face * 110; e.life = 50; }
  if (id === 'AS_HOUND') { e.x = f.x - f.face * 50; e.life = 75; }
  if (id === 'AS_HEALER') { e.x = f.x - f.face * 90; e.life = 60; }
  if (id === 'AS_FALCON') { const op = G.f[1 - f.idx]; e.tx = op.x; e.tz = op.z; e.z = op.z; e.x = op.x - f.face * 520; e.y = gy(op.z) - 520; e.life = 62; }
  if (id === 'AS_MONK') { e.x = f.x + f.face * 40; e.life = 52; }
  if (id !== 'AS_FALCON') e.x = clamp(e.x, CFG.WALL_L, CFG.WALL_R);
  if (NPC[id]) Object.assign(e, { ch: NPC[id], col: NPC[id].color, pose: { ...POSES.idle }, scarf: [], flash: 0, inv: 0, state: 'NPC', alt: false });
  G.ents.push(e); ring(e.x, gy(e.z) - 90, AS_BY[id].col, 10, 90, 16); spark(e.x, gy(e.z) - 90, AS_BY[id].col, 10, 5);
  pop(AS_BY[id].name, e.x, gy(e.z) - 235, AS_BY[id].col, 28, FB);
  SFX.play('assist'); buzz(12); emit('EV_ASSIST', { who: f.idx, text: id });
}
function npcPose(e, name) { const t = POSES[name]; for (const k of PKEYS) e.pose[k] += (t[k] - e.pose[k]) * .3; }
function hitAt(px, py, w, op, e, zr) { const r = hurtRect(op); return !!r && op.inv <= 0 && r.l < px + w && r.r > px - w && r.t < py && r.b > py && (!e || zNear(op, e, zr || CFG.Z_HIT)); }
function assistHit(f, op, m, e) {
  if (op.chainedBy && op.chainedBy !== f) return;
  if (!m.overhead && tryGuard(f, op, m, m === AS_MOVE.ARROW ? op.x - (Math.sign(e.vx) || f.face) * 100 : e.x, false)) return;   // 猎鹰从上方落下，挡不住
  if (f.chain && f.chain.target === op) { chainHit(f, op, m); return; }
  if (m === AS_MOVE.MONK) {
    op.move = null; op.buf = null; op.setState('ST_STAGGER'); op.stun = CFG.MONK_FREEZE; op.frozenT = CFG.MONK_FREEZE; op.vx = 0;
    op.hp = Math.max(1, op.hp - m.dmg * gearDef(op)); op.flash = 4; ring(op.x, op.y - 110, '#f2c84b', 10, 130, 18);
    pop('定身', op.x, op.y - 250, '#f2c84b', 34, FB); SFX.play('monk'); G.hitstop = Math.max(G.hitstop, 6); shake(6); return;
  }
  if (m === AS_MOVE.HOUND) {
    op.move = null; op.buf = null; op.setState('ST_STAGGER'); op.stun = 34; op.vx = (op.x >= e.x ? 1 : -1) * 5;
    op.hp = Math.max(1, op.hp - m.dmg * gearDef(op)); op.flash = 4; spark(op.x, op.y - 40, BONE, 12, 7);
    pop('踉跄', op.x, op.y - 240, '#c08a54', 28, FB); SFX.play('hit', 20); G.hitstop = Math.max(G.hitstop, 5); shake(5); return;
  }
  onHit(f, op, m);
}
function updEnts() {
  for (const d of G.f) {   // 澜·水墙：挡掉飞过来的东西
    const m = d.move; if (d.state !== 'ST_ATTACK' || !m || !m.wall || d.mt <= m.startup || d.mt > m.startup + m.active) continue;
    for (const e of G.ents) if (e.owner !== d && !e.done && (e.id === 'ARROW' || e.id === 'SK' && e.sk === 'proj') && Math.abs(e.x - (d.x + d.face * 80)) < 80 && Math.abs(e.z - d.z) < 40) { e.done = true; e.life = e.t + 6; spark(e.x, e.y || gy(e.z) - 100, '#dff3ef', 14, 8); SFX.play('block'); }
  }
  for (const e of G.ents) {   // 飞行物和范围技能也能打碎影印
    if (e.id !== 'SK' && e.id !== 'ARROW') continue;
    const d = G.f[1 - e.owner.idx], mk = d && d.mark; if (!mk || e.done || Math.abs(mk.z - e.z) > 40) continue;
    const reach = e.sk === 'ring' ? e.r : e.sk === 'strike' ? (e.t === e.delay ? e.r : -1) : e.sk === 'orb' ? e.r * .7 : (e.w || 22) + 20;
    if (reach >= 0 && Math.abs(mk.x - e.x) < reach) markBreak(d);
  }
  for (const e of G.ents) {
    e.t++; const f = e.owner, op = G.f[1 - f.idx];
    e.alpha = Math.min(1, e.t / 6) * Math.min(1, (e.life - e.t) / 8);
    if (e.id === 'SK') { e.alpha = Math.min(1, (e.life - e.t) / 8); skUpd(e, f, op); continue; }
    if (e.id === 'AS_GUARD') { e.face = op.x >= e.x ? 1 : -1; npcPose(e, 'guard'); }
    else if (e.id === 'AS_ARCHER') {
      e.face = op.x >= e.x ? 1 : -1; npcPose(e, e.t < 16 ? 'palmW' : 'palm');
      if (e.t === 16) { G.ents.push({ id: 'ARROW', owner: f, x: e.x + e.face * 40, z: e.z, y: gy(e.z) - 120, vx: e.face * 17, t: 0, life: 90, alpha: 1 }); SFX.play('swing', 30); }
    }
    else if (e.id === 'ARROW') {
      e.x += e.vx; if (pillarAt(e.x, e.z)) { e.life = e.t; spark(e.x, e.y, BONE, 8, 5); continue; }
      if (op.state !== 'ST_KO' && hitAt(e.x, e.y, 22, op, e, 16)) { e.life = e.t; assistHit(f, op, AS_MOVE.ARROW, e); }
      else if (op.pup && pupStrike(f, op, AS_MOVE.ARROW, { l: e.x - 22, r: e.x + 22, t: e.y - 2, b: e.y + 2 }, e.z, e.x - e.vx)) e.life = e.t;
      if (e.x < CFG.WALL_L - 160 || e.x > CFG.WALL_R + 160) e.life = e.t;
    }
    else if (e.id === 'AS_HOUND') {
      e.face = op.x >= e.x ? 1 : -1;
      if (e.t > 8 && !e.hit) { e.x += e.face * 15; e.z += clamp(op.z - e.z, -1.6, 1.6); e.y = gy(e.z); if (op.state !== 'ST_KO' && hitAt(e.x + e.face * 30, gy(e.z) - 40, 30, op, e, 22)) { e.hit = true; e.vx = e.face; e.life = e.t + 14; assistHit(f, op, AS_MOVE.HOUND, e); } }
    }
    else if (e.id === 'AS_FALCON') {
      const T = 30;
      if (e.t <= T) { const u = e.t / T; e.x = lerp(e.tx - f.face * 520, e.tx, u * u); e.y = lerp(gy(e.tz) - 520, gy(e.tz) - 150, u * u); e.face = f.face; }
      if (e.t === 2) SFX.play('falcon');
      if (e.t === T) { if (op.state !== 'ST_KO' && op.inv <= 0 && Math.abs(op.x - e.tx) < 70 && Math.abs(op.z - e.tz) < 26 && !(op.chainedBy && op.chainedBy !== f)) assistHit(f, op, AS_MOVE.FALCON, e); else dust(e.tx, 6, gy(e.tz)); }
      if (e.t > T) { e.y -= 9; e.x += f.face * 9; }
    }
    else if (e.id === 'AS_MONK') {
      e.face = op.x >= e.x ? 1 : -1;
      if (e.t < 18) { e.x += e.face * 7; e.z += clamp(op.z - e.z, -2.2, 2.2); e.y = gy(e.z); npcPose(e, 'idle'); } else npcPose(e, e.t < 22 ? 'palmW' : 'palm');
      if (e.t === 22 && op.state !== 'ST_KO' && hitAt(e.x + e.face * 80, gy(e.z) - 110, 50, op, e, 24)) assistHit(f, op, AS_MOVE.MONK, e);
    }
    else if (e.id === 'AS_HEALER') {
      e.face = f.x >= e.x ? 1 : -1; npcPose(e, 'win');
      if (e.t === 24) {
        f.hp = Math.min(f.maxHp, f.hp + CFG.HEAL); f.trail = Math.max(f.trail, f.hp); f.brk = Math.min(CFG.BRK_MAX, f.brk + 15);
        pop(`+${CFG.HEAL}`, f.x, f.y - 230, '#7fe0a8', 32, FN); SFX.play('heal');
        for (let i = 0; i < 18; i++) G.parts.push({ k: 'dust', x: f.x + rand(-40, 40), y: f.y - rand(0, 170), vx: 0, vy: -rand(.6, 2.2), g: 0, life: 32, max: 32, col: 'rgba(127,224,168,', sz: rand(3, 6) });
      }
    }
  }
  G.ents = G.ents.filter(e => e.t < e.life);
}

