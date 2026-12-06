/* ---------- AI：会躲石柱、捡道具，新角色会用自己的机制 ---------- */
function aiV4(ai, me, op, dist, dz, tw, aw) {
  const P = ai.P, o = { held: {}, pressed: {} };
  if (me.ch.stance === 'reload' && dist < 170 && me.grounded && !me.evCD && Math.random() < .02 + .03 * P.smart) { o.dash = 'BDASH'; return o; }
  if (G.items && G.items.length && dist > 240) {   // 去捡道具：血少优先回春丹
    const want = G.items.filter(it => it.t > 20 && (it.k !== 'IT_HEAL' || me.hp < me.maxHp * .75)).sort((a, b) => Math.abs(a.x - me.x) - Math.abs(b.x - me.x))[0];
    if (want && Math.abs(want.x - me.x) < 700 && Math.random() < .6 + .3 * P.smart) {
      if (Math.abs(want.x - me.x) > 20) o.held[want.x > me.x ? 'right' : 'left'] = true;
      if (Math.abs(want.z - me.z) > 6) o.held[want.z < me.z ? 'up' : 'down'] = true;
      return o;
    }
  }
  const p = pillarAt((me.x + op.x) / 2, me.z, 40);   // 石柱挡在中间：绕过去
  if (p && Math.sign(p.x - me.x) === Math.sign(op.x - me.x) && Math.abs(p.x - me.x) < Math.abs(op.x - me.x)) {
    o.held[tw] = true; o.held[me.z >= p.z ? (p.z + p.rz + 20 <= CFG.Z_MAX ? 'down' : 'up') : (p.z - p.rz - 20 >= 0 ? 'up' : 'down')] = true; return o;
  }
  return null;
}

ICONS.MECH_WEAPON = ICONS.MV_LAN_L;

