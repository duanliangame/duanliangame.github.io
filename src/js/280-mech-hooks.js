/* ---------- 新机制（每帧 / 命中 / 出招时的钩子） ---------- */
function v4Tick(f, op) {
  if (f.evCD > 0) f.evCD--;
  if (f.rageT > 0) f.rageT--;
  if (f.swiftT > 0) f.swiftT--;
  const id = f.ch.mech.id;
}
function v4DmgMul(a, d, m) {
  let k = 1;
  if (m.iai) k *= (CFG.IAI_MIN + (CFG.IAI_MAX - CFG.IAI_MIN) * a.iaiK) / m.dmg;   // 霜：拔刀斩按蓄锋
  return k;
}
function v4OnHit(a, d, m) {
  const c = a.chain, id = a.ch.mech.id;
  if (a.swapT > 0 && c && a.ch.sigAct === 'mark') { a.swapT = 0; c.mom += CFG.SWAP_BONUS; pop(`影袭 +${CFG.SWAP_BONUS} 势`, d.x, d.y - 285, '#c9d3f2', 28, FB); emit('EV_MECH', { who: a.idx, text: '影印 · 换位命中' }); }
  if (m.iai && c) { emit('EV_MECH', { who: a.idx, text: '居合 · 拔刀命中' }); if (a.iaiK >= 1) { c.mom += 25; pop('一闪 +25 势', d.x, d.y - 285, '#e6f9ff', 30, FB); } }
  if (m.moon && c) { c.mom += CFG.LAST_MOM; pop(`满月 +${CFG.LAST_MOM} 势`, d.x, d.y - 285, '#c9d3ff', 30, FB); ring(d.x, d.y - 110, '#f4f6ff', 10, 150, 18); emit('EV_MECH', { who: a.idx, text: '箭袋 · 满月命中' }); }
}
