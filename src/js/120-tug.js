/* ---------- v3.0 势：整局的拉锯条 G.tug（正数偏 1P，负数偏 2P），连段结束不清零，没人连段时慢慢回中 ---------- */
const tsd = f => f.idx === 0 ? 1 : -1;
const TUG_MAX = () => DROP_LEVELS[DROP_LEVELS.length - 1].min;
function tugLv(f) {
  if (f.zyT > 0) return DROP_LEVELS.length - 1;
  const v = tsd(f) * (G.tug || 0); let lv = 0;
  for (let i = 1; i < DROP_LEVELS.length - 1; i++) if (v >= DROP_LEVELS[i].min) lv = i;
  return lv;
}
function tugPush(f, v) {
  if (!v || G.f.some(x => x.zyT > 0)) return;
  G.tug = clamp((G.tug || 0) + tsd(f) * v, -TUG_MAX(), TUG_MAX());
  if (tsd(f) * G.tug >= TUG_MAX()) enterZY(f);
}
function enterZY(f) {
  f.zyT = CFG.ZY_TIME; f.stats.maxLv = Math.max(f.stats.maxLv, DROP_LEVELS.length - 1); f.stats.zy = (f.stats.zy || 0) + 1;
  const DL = DROP_LEVELS[DROP_LEVELS.length - 1], cy = f.y - 110 * f.ch.scale;
  banner('终焉', `${f.ch.name} · ${Math.round(CFG.ZY_TIME / 60)} 秒内伤害 ×${DL.dmgMul}、奥义 ×${DL.fin}`, f.col);
  ring(f.x, cy, DL.color, 10, 420, 34); ring(f.x, cy, f.col, 20, 260, 26); G.flash = Math.max(G.flash, .45); G.slow = Math.max(G.slow, 24); shake(16);
  SFX.play('commit', 4); buzz([40, 30, 80]); emit('EV_MECH', { who: f.idx, text: '终焉' });
}
function spendTug(f) {
  const had = Math.max(0, tsd(f) * (G.tug || 0));
  if (f.zyT > 0) f.zyT = 0;
  if (had > 0) { G.tug = 0; pop(`势 -${Math.round(had)}`, f.x, f.y - 300 * f.ch.scale, MUTE, 24, FB, 60); }
}
function tugTick() {
  const z = G.f.find(f => f.zyT > 0);
  if (z) { G.tug = tsd(z) * TUG_MAX(); if (--z.zyT <= 0) { G.tug = 0; pop('终焉结束', z.x, z.y - 260, MUTE, 24, FB); } return; }
  if (!G.f.some(f => f.chain)) { const t = G.tug || 0; G.tug = Math.abs(t) <= CFG.TUG_DECAY ? 0 : t - Math.sign(t) * CFG.TUG_DECAY; }
}
function checkKO(d, a) {
  if (d.hp > 0) return false;
  if (G.mode === 'train' && !G.demo) { d.hp = 1; return false; }
  ko(d, a); return true;
}
function ko(d, a) {
  if (a.chain) endChain(a, 'ko');
  d.chainedBy = null; d.move = null; d.setState('ST_KO'); d.vx = a.face * 7; d.vy = -11; d.hp = 0;
  a.wins++; G.winner = a; G.rs = 'RS_KO'; G.rsT = 0; G.slow = G.cine ? 0 : 80; G.flash = .7; shake(26);
  G.koFx = { x: d.x, y: d.y - 110 * d.ch.scale };
  for (let i = 0; i < 28; i++) G.parts.push({ k: 'drop', x: d.x, y: d.y - 110 * d.ch.scale, vx: rand(-10, 10), vy: rand(-12, 2), g: .5, life: 50, max: 50, col: i % 3 ? INK : RED, sz: rand(3, 8) });
  ring(d.x, d.y - 110, RED, 10, 520, 40);
  const koB = () => banner('击破', `${chName(a.ch)} · ${a.ch.title}`, BONE, 120, true); if (G.cine) G.cine.ko = koB; else koB(); SFX.play('ko'); buzz([80, 50, 200]); emit('EV_KO', { who: a.idx });
}
function timeUp() {
  for (const f of G.f) if (f.chain) endChain(f, 'time');
  const [A, B] = G.f; G.winner = A.hp > B.hp ? A : B.hp > A.hp ? B : null;
  if (G.winner) G.winner.wins++;
  G.rs = 'RS_KO'; G.rsT = 0; banner('时间到', G.winner ? `${G.winner.ch.name} 剩余生命更多` : '平手', BONE, 110); emit('EV_TIMEUP', {});
}

