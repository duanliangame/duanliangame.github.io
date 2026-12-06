/* ---------- 专属键 · 磐举盾（协议 21） ----------
   举盾挡正面（含飞行物）；挡一下耗盾，打穿 → 长时间眩晕；刚举起的瞬间被打中 = 盾反。
   投技、背后、落雷、猎鹰和地上的阵法挡不住。全部确定性。 */
const canGuard = f => !!f.ch.guard && !f.planted && !f.gBroken && f.sh > 0;
function guardTick(f) {
  if (f.pg > 0) f.pg--;
  if (f.state === 'ST_GUARD') { f.gOff = 0; f.shT = 0; }
  else { f.gOff++; if (!f.chainedBy && ++f.shT > 60 && f.sh < CFG.SHIELD_MAX) f.sh = Math.min(CFG.SHIELD_MAX, f.sh + CFG.SHIELD_REGEN); }
  if (f.gBroken && f.sh >= Math.min(CFG.GUARD_REUSE, CFG.SHIELD_MAX)) { f.gBroken = false; if (!G.demo) pop('盾可以再举了', f.x, f.y - 240, f.col, 18); }
}
/* a 打到举盾的 d：返回 true 表示被挡下了。fromX 是来向；melee = 近身招式（盾反能震住攻方） */
function tryGuard(a, d, m, fromX, melee) {
  if (d.state === 'ST_STANCE' && d.ch.stance === 'iai') return iaiCatch(a, d, m, fromX);
  if (d.state === 'ST_ATTACK' && d.move && d.move.hua && d.mt <= d.move.hua && d.huaSer !== d.serial && !d.chainedBy && d.inv <= 0 && m && !m.throw && !m.finisher && !m.grab && (fromX - d.x) * d.face >= -8) return yanHua(a, d, m, melee);   // 衍·云手化劲
  if (d.state !== 'ST_GUARD' || d.chainedBy || !m || m.throw || m.finisher || d.inv > 0) return false;
  if ((fromX - d.x) * d.face < -8) return false;   // 从背后来的挡不住
  const perfect = d.pg > 0, cy = d.y - 116 * d.ch.scale, fx = d.x + d.face * 42 * d.ch.scale;
  a.blockHit = false; d.blockedT = G.frame;   // 打在盾上：攻方不能取消收招
  if (perfect) {
    d.pg = 0; d.stats.parries++; d.stats.pblocks = (d.stats.pblocks || 0) + 1; tugPush(d, CFG.PERFECT_TUG);
    G.hitstop = Math.max(G.hitstop, 10); G.slow = Math.max(G.slow, 12); G.flash = Math.max(G.flash, .18); shake(10); SFX.play('parry'); SFX.play('block'); buzz([20, 20, 40]);
    ring(fx, cy, '#e6f2f8', 10, 170, 18); ring(fx, cy, '#e8432b', 4, 90, 12); spark(fx, cy, '#ffffff', 18, 10);
    pop('盾反', d.x, d.y - 260, '#e6f2f8', 44, FB); emit('EV_MECH', { who: d.idx, text: '磐盾 · 盾反' });
    if (melee && Math.abs(a.x - d.x) < 280 && a.state !== 'ST_KO' && !a.chainedBy) { if (a.chain) endChain(a, 'drop'); a.move = null; a.buf = null; a.setState('ST_STAGGER'); a.stun = CFG.PERFECT_STUN; a.vx = (a.x >= d.x ? 1 : -1) * 6; }
    return true;
  }
  d.sh = Math.max(0, d.sh - m.dmg * CFG.GUARD_DRAIN);
  tugPush(d, CFG.GUARD_TUG);
  d.x += (Math.sign(d.x - a.x) || -d.face) * Math.min(14, 4 + (m.cpush || 4));
  G.hitstop = Math.max(G.hitstop, 6); shake(5); SFX.play('block'); buzz(10);
  spark(fx, cy, '#cfe0ea', 12, 7); ring(fx, cy, 'rgba(207,224,234,.9)', 6, 70, 10);
  emit('EV_MECH', { who: d.idx, text: '磐盾 · 格挡' });
  if (d.sh <= 0) guardBreak(d);
  return true;
}
function guardBreak(d) {
  d.sh = 0; d.gBroken = true; d.pg = 0; d.move = null; d.buf = null; d.setState('ST_CRUSH'); d.stun = CFG.GUARD_BREAK; d.stats.gbreaks = (d.stats.gbreaks || 0) + 1;
  G.hitstop = Math.max(G.hitstop, 14); G.slow = Math.max(G.slow, 18); shake(18); SFX.play('crush'); buzz([40, 30, 80]);
  ring(d.x, d.y - 110, '#9fb4c2', 20, 200, 22); for (let i = 0; i < 12; i++) G.parts.push({ k: 'chip', x: d.x + d.face * 30, y: d.y - 110 * d.ch.scale, vx: rand(-7, 7), vy: -rand(2, 9), g: .45, life: 40, max: 40, col: i % 3 ? '#9fb4c2' : '#d8d0c0', sz: rand(4, 8), rot: rand(0, 6), vr: rand(-.3, .3) });
  pop('破盾', d.x, d.y - 260, '#9fb4c2', 40, FB); emit('EV_MECH', { who: d.idx, text: '磐盾 · 破盾' });
}
/* 盾推：不起手连段，只把人顶开；顶到墙边额外加势、多晕一会 */
function shovePush(a, d, m) {
  if (a.chain && a.chain.target === d) endChain(a, 'drop');
  if (d.chain) endChain(d, 'drop');
  if (d.state === 'ST_KO') return;
  const dmg = m.dmg * a.ch.atk * d.ch.def * gearAtk(a) * gearDef(d) * (a.burnT > 0 ? CFG.BURN_DMG : 1);
  d.hp = Math.max(0, d.hp - dmg); a.stats.dmg += Math.round(dmg); d.flash = 4;
  const wall = a.face > 0 ? CFG.WALL_R : CFG.WALL_L, toWall = Math.abs(wall - d.x) < m.push + 20;
  d.move = null; d.buf = null; d.chainedBy = null; d.setState('ST_STAGGER'); d.stun = toWall ? 46 : 22; d.vx = a.face * m.push / 5.5;   // 地面摩擦下滑出约 push 像素
  tugPush(a, (m.mom + (toWall ? CFG.WALL_MOM : 0)) * (a.ch.tugMul || 1));
  const y = d.y - 105 * d.ch.scale;
  G.hitstop = Math.max(G.hitstop, m.hitstop); shake(m.hitstop); SFX.play('hit', m.dmg); buzz(18);
  ring(d.x - a.face * 24, y, '#cfe0ea', 8, 110, 14); spark(d.x - a.face * 20, y, '#e6f2f8', 12, 9); dust(d.x, 8, gy(d.z));
  if (toWall) { fxWall(wall, y, -a.face); pop(`撞墙 +${Math.round(CFG.WALL_MOM * (a.ch.tugMul || 1))} 势`, d.x - a.face * 60, d.y - 270, '#f2b09a', 30, FB); SFX.play('wall'); emit('EV_WALL', { who: a.idx }); }
  emit('EV_MECH', { who: a.idx, text: '磐盾 · 盾推' });
  checkKO(d, a);
}
/* 立盾：盾插在身前当墙（挡人、挡飞行物），插着时不能举盾 */
function wallPlant(f) {
  const x = clamp(f.x + f.face * 92, CFG.WALL_L + 40, CFG.WALL_R - 40);
  (G.pillars || (G.pillars = [])).push({ x, z: f.z, rx: 24, rz: 18, own: f.idx, face: f.face, t: 0, life: CFG.WALL_TIME });
  f.planted = true; f.pg = 0;
  dust(x, 12, gy(f.z)); ring(x, gy(f.z) - 40, '#cfe0ea', 6, 90, 14); shake(8); SFX.play('crush'); pop('立盾', x, gy(f.z) - 250, f.col, 30, FB); emit('EV_MECH', { who: f.idx, text: '磐盾 · 立盾' });
}
function wallGone(w, picked) {
  G.pillars = G.pillars.filter(p => p !== w);
  const f = G.f[w.own]; if (!f) return;
  f.planted = false; f.cd.BS = Math.max(f.cd.BS || 0, CFG.WALL_REPLANT);
  ring(w.x, gy(w.z) - 100, '#cfe0ea', 6, 60, 10); SFX.play('ui'); pop(picked ? '收盾' : '盾回手了', f.x, f.y - 240, f.col, 22, FB);
  emit('EV_MECH', { who: f.idx, text: picked ? '磐盾 · 收盾' : '磐盾 · 到时收回' });
}
function wallPickup(f) {
  const w = (G.pillars || []).find(p => p.own === f.idx);
  if (!w) { f.planted = false; return false; }
  if (Math.abs(w.x - f.x) > 140 || Math.abs(w.z - f.z) > 44) { if (isHuman(f) && f.denyT < G.frame) { f.denyT = G.frame + 30; pop('离盾太远，走近再收', f.x, f.y - 240, MUTE, 20); } return false; }
  wallGone(w, true); return true;
}
function wallTick() { for (const w of [...(G.pillars || [])]) if (w.own !== undefined && ++w.t >= w.life) wallGone(w, false); }

