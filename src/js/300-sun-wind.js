/* ---------- 专属键 · 隼踏风（协议 22） ----------
   唯一能离地的人：起跳、二段跳、蹬墙 / 石柱、空中轻 / 重 / 特技、出手前取消（反拆招）。
   别人对付他：对手是腾空的隼时，重击自动打高处（antiAir）；落地有硬直、能抓。全部确定性。 */
const jumpDir = f => (f.inp.held.right ? 1 : 0) - (f.inp.held.left ? 1 : 0);
/* 贴墙或贴石柱：返回弹开的方向，否则 0 */
function nearWallDir(f) {
  if (f.x <= CFG.WALL_L + 42) return 1;
  if (f.x >= CFG.WALL_R - 42) return -1;
  const p = (G.pillars || []).find(p => Math.abs(f.z - p.z) < p.rz + 16 && Math.abs(f.x - p.x) < p.rx + 46 && f.y > gy(p.z) - 260);
  return p ? Math.sign(f.x - p.x) || -f.face : 0;
}
function spendWind(f, cost) {
  if (f.wind >= cost) { f.wind -= cost; return true; }
  if (isHuman(f) && f.denyT < G.frame) { f.denyT = G.frame + 30; pop('风量不足', f.x, f.y - 240, MUTE, 18); }
  return false;
}
function takeOff(f, vy, vx) {
  f.vy = -vy; f.vx = vx; f.y = Math.min(f.y, gy(f.z) - 1); f.move = null; f.setState('ST_AIR'); f.airSerial++;
  dust(f.x, 6, gy(f.z));
}
function windPuff(x, y, n = 8) { for (let i = 0; i < n; i++) G.parts.push({ k: 'feather', x: x + rand(-24, 24), y: y + rand(-14, 10), vx: rand(-2.5, 2.5), vy: rand(-.6, 1.8), g: .05, life: randi(22, 36), max: 36, sz: rand(7, 12), rot: rand(0, 6), vr: rand(-.15, .15), col: i % 2 ? '#f4e4b8' : '#d9a441' }); }
/* 专属键：地面起跳；空中蹬墙或二段跳 */
function jumpPress(f) {
  if (['ST_CHAINED', 'ST_KO', 'ST_WIN', 'ST_KNOCKDOWN', 'ST_WAKEUP', 'ST_STAGGER', 'ST_CRUSH', 'ST_REPELLED', 'ST_BREAK', 'ST_LAND'].includes(f.state)) return false;
  const d = jumpDir(f);
  if (f.grounded) {
    if (!spendWind(f, CFG.JUMP_COST)) return false;
    takeOff(f, CFG.JUMP_V, d * CFG.JUMP_VX); f.jumps = 1; f.airActs = 0; f.wallKicked = false;
    SFX.play('dash'); windPuff(f.x, gy(f.z) - 10, 5); return true;
  }
  const away = f.wallKicked ? 0 : nearWallDir(f);
  if (away) {
    if (!spendWind(f, CFG.WALL_COST)) return false;
    takeOff(f, CFG.JUMP_V * .85, away * CFG.JUMP_VX * 1.5); f.wallKicked = true; f.airActs = 0;
    SFX.play('dash'); dust(f.x - away * 30, 8, f.y); windPuff(f.x, f.y - 40, 6); pop('蹬墙', f.x, f.y - 230, f.col, 24, FB); emit('EV_MECH', { who: f.idx, text: '踏风 · 蹬墙' }); return true;
  }
  if (f.jumps >= 2) return false;
  if (!spendWind(f, CFG.JUMP2_COST)) return false;
  const back = d === -f.face;   // 按住后方向 = 空中后撤
  takeOff(f, back ? CFG.JUMP2_V * .8 : CFG.JUMP2_V, back ? -f.face * CFG.JUMP_VX * 1.4 : d * CFG.JUMP_VX);
  f.jumps = 2; f.airActs = Math.max(0, f.airActs - 1); f.flipT = 18;
  SFX.play('dash'); windPuff(f.x, f.y - 30, 12); ring(f.x, f.y - 30, '#f4e4b8', 6, 60, 12); emit('EV_MECH', { who: f.idx, text: '踏风 · 二段跳' }); return true;
}
/* 腾空：重力、轻微纵深调整、空中出招 */
function airborne(f, op, inp) {
  phys(f);
  const dz = (inp.held.down ? 1 : 0) - (inp.held.up ? 1 : 0);
  if (dz) setZ(f, f.z + dz * 1.2);
  if (f.landed) { land(f, CFG.LAND_LAG); return; }
  if ((op.x - f.x) * f.face < -20) f.face = -f.face;   // 越过对手头顶后转身
  if (f.buf) { const a = f.buf.act; if (a === 'JUMP' || a in AIR_MOVE) { f.buf = null; f.startMove(a); } }
}
function land(f, lag) {
  f.move = null; f.vx = 0; f.vy = 0; f.y = gy(f.z); f.jumps = 0; f.airActs = 0; f.wallKicked = false; f.flipT = 0;
  f.setState('ST_LAND'); f.stun = Math.max(1, Math.round(lag)); f.squash = 7; f.landSerial++; dust(f.x, 6, f.y);
  const op = G.f[1 - f.idx]; if (op && Math.abs(op.x - f.x) > 6) f.face = op.x > f.x ? 1 : -1;
}
/* 掠空（跃过头顶换边）/ 退风（后空翻脱身） */
function skillHop(f, m) {
  if (m.leap) {
    const op = G.f[1 - f.idx], side = op.x >= f.x ? 1 : -1, tx = clamp(op.x + side * m.leap.behind, CFG.WALL_L + 20, CFG.WALL_R - 20), t = 2 * m.leap.vy / CFG.GRAVITY;
    takeOff(f, m.leap.vy, clamp((tx - f.x) / t, -14, 14)); setZ(f, f.z + clamp(op.z - f.z, -16, 16));
    windPuff(f.x, gy(f.z) - 30, 10); emit('EV_MECH', { who: f.idx, text: '踏风 · 掠空' });
  } else {
    takeOff(f, m.backflip.vy, -f.face * m.backflip.vx); f.flipT = 18; windPuff(f.x, gy(f.z) - 60, 10); emit('EV_MECH', { who: f.idx, text: '踏风 · 退风' });
  }
  f.jumps = 1; f.airActs = 0; f.wallKicked = false;
}
/* 反拆招：空中招出手前按专属键，取消成小跳；对手提前按拆招就拆空 */
function airFeint(f) {
  if (!spendWind(f, CFG.FEINT_COST)) return false;
  takeOff(f, CFG.JUMP2_V * .65, f.vx * .5); f.airActs = Math.max(0, f.airActs - 1); f.flipT = 18;
  windPuff(f.x, f.y - 60, 8); SFX.play('dash'); pop('变招', f.x, f.y - 230, f.col, 24, FB); emit('EV_MECH', { who: f.idx, text: '踏风 · 变招' });
  return true;
}
/* 下踢踩中（或踩在盾上）：弹回空中，可以接着出空中招 */
function diveBounce(f) {
  if (f.state !== 'ST_ATTACK' || !f.move || !f.move.dive) return;
  f.vy = -9; f.vx = f.face * 1.5; f.y = Math.min(f.y, gy(f.z) - 1); f.move = null; f.setState('ST_AIR');
}
/* 对手是腾空的隼：别人的重击改打高处（只影响对隼的对局） */
function antiAir(f, m) {
  const op = G.f[1 - f.idx];
  if (!op || !op.ch.jumper || op.chainedBy || op.y > gy(op.z) - 40 || Math.abs(op.x - f.x) > m.range * f.ch.scale + 90) return m;
  const c = f.ch;
  if (!c.aaMove || c.aaMove.base !== m) c.aaMove = { ...m, base: m, id: m.id + '_AA', name: m.name + ' · 对空', aa: true, hbY: 150 / c.scale, hbH: 220, pose: c.id === 'CH_PAN' ? 'pLift' : 'upper', wpose: c.id === 'CH_PAN' ? 'pLiftW' : 'upperW' };
  if (!G.demo) pop('对空', f.x, f.y - 250 * c.scale, '#fff1c9', 24, FB);
  emit('EV_MECH', { who: f.idx, text: '对空重击' });
  return c.aaMove;
}
