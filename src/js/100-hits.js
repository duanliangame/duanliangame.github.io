/* ---------- 判定 ---------- */
function hitRect(f) {
  const m = f.move, s = f.ch.scale, x1 = f.x + f.face * 14, x2 = f.x + f.face * m.range * s, cy = f.y - m.hbY * s;
  return { l: Math.min(x1, x2), r: Math.max(x1, x2), t: cy - m.hbH / 2, b: cy + m.hbH / 2 };
}
function hurtRect(f) {
  if (['ST_KNOCKDOWN', 'ST_WAKEUP', 'ST_KO'].includes(f.state)) return null;
  const h = (f.state === 'ST_GUARD' ? 160 : 182) * f.ch.scale;
  const hw = 34 * f.ch.scale; return { l: f.x - hw, r: f.x + hw, t: f.y - h, b: f.y };
}
const overlap = (a, b) => a && b && a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
function resolveHits() {
  const [A, B] = G.f;
  for (const [a, d] of [[A, B], [B, A]]) {
    if (a.state !== 'ST_ATTACK' || a.hitDone) continue;
    const m = a.move; if (!m.dmg || a.mt <= m.startup || a.mt > m.startup + m.active) continue;
    meleeHit(a, d, m);
    if (d.pup && !a.hitDone && !m.throw && !m.finisher && a.state === 'ST_ATTACK' && pupStrike(a, d, m, hitRect(a), a.z, a.x)) { a.hitDone = true; if (m.dive) diveBounce(a); }   // 没打到本体：打到傀儡
  }
  for (const f of G.f) if (f.pup) pupResolve(f, G.f[1 - f.idx]);
  for (const [a, d] of [[A, B], [B, A]]) {   // 影印挨一下就碎
    if (!d.mark || a.state !== 'ST_ATTACK') continue;
    const m = a.move; if (!m.dmg || m.throw || a.mt <= m.startup || a.mt > m.startup + m.active) continue;
    if (Math.abs(a.z - d.mark.z) <= (m.zr || CFG.Z_HIT) && overlap(hitRect(a), markRect(d.mark))) markBreak(d);
  }
}
function meleeHit(a, d, m) {
  const hr = hitRect(a);
  const shield = G.ents.find(e => e.id === 'AS_GUARD' && e.owner === d && e.t < e.life - 8 && hr.l < e.x + 44 && hr.r > e.x - 44 && zNear(a, e, 40));
  if (shield) {
    a.hitDone = true; a.blockHit = true; shield.life = shield.t + 10; G.hitstop = Math.max(G.hitstop, 6); shake(6);
    spark(shield.x - a.face * 20, a.y - m.hbY * a.ch.scale, '#cfd6de', 14, 8); pop('铁卫 · 挡下', shield.x, gy(shield.z) - 240, '#cfd6de', 24, FB); SFX.play('block'); return;
  }
  if (d.inv > 0 && !d.chainedBy && d.dodgeSer !== a.serial && d.state === 'ST_ATTACK' && d.move && (d.move.side || d.move.dash < 0) && !m.throw && Math.abs(a.z - d.z) <= (m.zr || CFG.Z_HIT) + 40 && overlap(hr, hurtRect(d))) evade(d, a);   // 闪避
  if (d.inv > 0 || (d.chainedBy && d.chainedBy !== a)) return;
  if (m.throw && !d.grounded) return;
  if (!zNear(a, d, m.zr || CFG.Z_HIT)) return;
  if (!overlap(hr, hurtRect(d))) return;
  if (m.grab) return grabHit(a, d, m);
  if (tryGuard(a, d, m, a.x, true)) { a.hitDone = true; if (m.dive) diveBounce(a); return; }   // 磐举盾
  a.hitDone = true; onHit(a, d, m);
  if (m.dive) diveBounce(a);   // 隼下踢踩中：弹回空中
}

