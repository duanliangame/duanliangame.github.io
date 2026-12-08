/* ---------- 画：地形区、石柱、道具、边界 ---------- */
function drawZones(c) {
  for (const z of G.zones || []) {
    const g = gy(z.z), k = zs(z.z), rx = z.rx, ry = z.rz * .3 * (CFG.Z_Y1 - CFG.Z_Y0) / CFG.Z_MAX + 10;
    c.save();
    if (z.k === 'wind') {
      c.globalAlpha = .22; c.fillStyle = '#8fe6dc'; c.fillRect(z.x - rx, gy(z.z - z.rz) - 4, rx * 2, gy(z.z + z.rz) - gy(z.z - z.rz) + 8);
      c.globalAlpha = .55; c.strokeStyle = '#dff8f4'; c.lineWidth = 3;
      for (let i = 0; i < 6; i++) { const y = gy(z.z - z.rz + i * z.rz * 2 / 5), off = ((G.frame * 3 + i * 37) % (rx * 2)); c.beginPath(); c.moveTo(z.x - rx + off, y); c.lineTo(z.x - rx + off + 46, y); c.stroke(); }
      c.globalAlpha = .8; txt(c, '疾风道', z.x, gy(z.z + z.rz) + 26, 20, FB, '#dff8f4', 'center', 4);
    } else {
      const p = .5 + .2 * Math.sin(G.frame * .08);
      c.globalAlpha = .3 + .15 * p; c.strokeStyle = '#f2c84b'; c.lineWidth = 4; c.beginPath(); c.ellipse(z.x, g, rx * k, ry, 0, 0, 7); c.stroke();
      c.globalAlpha = .12; c.fillStyle = '#f2c84b'; c.fill();
      c.globalAlpha = .7; c.setLineDash([10, 12]); c.lineDashOffset = -G.frame; c.beginPath(); c.ellipse(z.x, g, rx * k * .7, ry * .7, 0, 0, 7); c.stroke(); c.setLineDash([]);
      c.globalAlpha = .85; txt(c, '聚气阵', z.x, g + ry + 24, 20, FB, '#f2c84b', 'center', 4);
    }
    c.restore();
  }
}
function drawPillar(c, p) {
  if (p.own !== undefined) return drawWallShield(c, p);
  if (p.tree) return drawZhuanTree(c, p);   // 篆写的「木」
  const g = gy(p.z), k = zs(p.z), w = p.rx * 1.5 * k, h = 250 * k;
  c.save(); c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(p.x, g + 4, w * .8, 12 * k, 0, 0, 7); c.fill();
  const gr = c.createLinearGradient(p.x - w / 2, 0, p.x + w / 2, 0); gr.addColorStop(0, '#2b2522'); gr.addColorStop(.45, '#6b5f56'); gr.addColorStop(1, '#2b2522');
  c.fillStyle = gr; c.strokeStyle = INK; c.lineWidth = 4;
  c.beginPath(); c.rect(p.x - w / 2, g - h, w, h); c.fill(); c.stroke();
  c.fillStyle = '#7a6d62'; c.beginPath(); c.rect(p.x - w / 2 - 8 * k, g - h - 16 * k, w + 16 * k, 18 * k); c.fill(); c.stroke();
  c.strokeStyle = 'rgba(232,67,43,.75)'; c.lineWidth = 3 * k;
  for (let i = 0; i < 3; i++) { const y = g - h * (.3 + i * .22); c.beginPath(); c.ellipse(p.x, y, w * .55, 7 * k, 0, 0, 7); c.stroke(); }
  c.restore();
}
/* 磐立在场上的盾：半插进地里，头顶一条剩余时间 */
function drawWallShield(c, p) {
  const g = gy(p.z), k = zs(p.z), w = 64 * k, h = 178 * k, f = G.f[p.own], left = 1 - p.t / p.life;
  const path = (d = 0) => { c.beginPath(); c.moveTo(-w / 2 + d, 6); c.lineTo(-w / 2 + d, -h * .82 + d); c.quadraticCurveTo(0, -h * 1.06 + d, w / 2 - d, -h * .82 + d); c.lineTo(w / 2 - d, 6); c.closePath(); };
  c.save(); c.translate(p.x, g);
  c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(0, 5, w * .8, 11 * k, 0, 0, 7); c.fill();
  c.save(); c.rotate((p.face || 1) * .045);
  const gr = c.createLinearGradient(-w / 2, 0, w / 2, 0); gr.addColorStop(0, '#4a5f6e'); gr.addColorStop(.55, '#8aa3b2'); gr.addColorStop(1, '#566d7c');
  c.fillStyle = gr; path(); c.fill(); c.strokeStyle = INK; c.lineWidth = 4 * k; c.stroke();
  c.strokeStyle = '#d8d0c0'; c.lineWidth = 2 * k; path(6 * k); c.stroke();
  c.strokeStyle = 'rgba(30,38,46,.75)'; c.lineWidth = 5 * k; for (const u of [.68, .28]) line(c, [-w * .42, -h * u], [w * .42, -h * u]);
  c.strokeStyle = INK; c.lineWidth = 8 * k; c.beginPath(); c.arc(0, -h * .48, 14 * k, 0, 7); c.stroke(); c.strokeStyle = '#e8432b'; c.lineWidth = 4.5 * k; c.stroke();
  c.restore();
  c.strokeStyle = 'rgba(30,20,12,.8)'; c.lineWidth = 2.5; for (const d of [-1, 1]) { c.beginPath(); c.moveTo(d * w * .4, 4); c.lineTo(d * w * .78, 8); c.lineTo(d * w * .98, 3); c.stroke(); }   // 插地裂纹
  if (p.life - p.t > 60 || G.frame % 12 < 7) { c.fillStyle = 'rgba(13,10,9,.7)'; c.fillRect(-w / 2, -h - 22 * k, w, 6); c.fillStyle = f ? f.col : '#a9bfcc'; c.fillRect(-w / 2, -h - 22 * k, w * clamp(left, 0, 1), 6); }
  c.restore();
}
function drawItem(c, it) {
  const I = ITEMS[it.k], g = gy(it.z), b = Math.sin(it.t * .12) * 6, a = Math.min(1, it.t / 20) * Math.min(1, (it.life - it.t) / 30);
  c.save(); c.globalAlpha = a * .5; c.fillStyle = 'rgba(0,0,0,.5)'; c.beginPath(); c.ellipse(it.x, g + 2, 22, 6, 0, 0, 7); c.fill();
  c.globalAlpha = a; c.shadowColor = I.col; c.shadowBlur = 18; c.fillStyle = I.col; c.strokeStyle = INK; c.lineWidth = 3;
  c.beginPath(); c.arc(it.x, g - 58 + b, 15, 0, 7); c.fill(); c.stroke(); c.shadowBlur = 0;
  txt(c, I.name, it.x, g - 86 + b, 18, FB, I.col, 'center', 4); c.restore();
}
function drawBounds(c) {
  if (G.arena !== 'AR_GRAND') return;
  for (const x of [CFG.WALL_L, CFG.WALL_R]) {
    const near = G.f.some(f => Math.abs(f.x - x) < 260), a = near ? .55 + .25 * Math.sin(G.frame * .3) : .3;
    c.save(); c.globalAlpha = a; c.strokeStyle = '#e8432b'; c.lineWidth = 5; c.setLineDash([18, 14]);
    c.beginPath(); c.moveTo(x, gy(0) - 230); c.lineTo(x, gy(CFG.Z_MAX) + 10); c.stroke(); c.setLineDash([]);
    if (near) txt(c, '边界', x + (x < CFG.STAGE_W / 2 ? 40 : -40), gy(0) - 200, 26, FB, '#ff8a6a', 'center', 5);
    c.restore();
  }
}
/* HUD：盾量、增益、闪避冷却、傀儡耐久、拉满弦、键位提示 */
function v4HUD(c) {
  for (const f of G.f) {
    const side = f.idx ? -1 : 1, x0 = f.idx ? 1240 : 40;
    if (f.ch.mech.id === 'MECH_AEGIS') {
      const w = 220 * f.sh / CFG.SHIELD_MAX, x = side > 0 ? x0 : x0 - w;
      c.fillStyle = 'rgba(13,10,9,.7)'; c.fillRect(side > 0 ? x0 : x0 - 220, 52, 220, 7);
      c.fillStyle = f.gBroken ? (G.frame % 20 < 10 ? '#e8432b' : '#7a3a32') : f.planted ? '#6b7680' : '#a9bfcc'; c.fillRect(x, 52, w, 7);
    }
    if (f.ch.jumper) {   // 隼：风量条
      const w = 220 * f.wind / CFG.WIND_MAX, x = side > 0 ? x0 : x0 - w;
      c.fillStyle = 'rgba(13,10,9,.7)'; c.fillRect(side > 0 ? x0 : x0 - 220, 52, 220, 7);
      c.fillStyle = f.wind >= CFG.JUMP_COST ? '#e9c46a' : '#7a6a42'; c.fillRect(x, 52, w, 7);
    }
    if (f.pup) {   // 傀：傀儡耐久条（断线时闪）
      const w = 220 * f.pup.hp / Math.max(1, CFG.PUP_HP), x = side > 0 ? x0 : x0 - w, bx = side > 0 ? x0 : x0 - 220;
      c.fillStyle = 'rgba(13,10,9,.7)'; c.fillRect(bx, 52, 220, 7);
      if (f.cutT > 0) { c.fillStyle = G.frame % 20 < 10 ? '#e8432b' : '#7a3a32'; c.fillRect(bx, 52, 220 * f.cutT / Math.max(1, CFG.PUP_CUT), 7); }
      else { c.fillStyle = '#c98b5c'; c.fillRect(x, 52, Math.min(220, w), 7); }
    }
    const bf = [f.rageT > 0 && ['锐气', f.rageT, ITEMS.IT_RAGE.col], f.swiftT > 0 && ['疾行', f.swiftT, ITEMS.IT_SWIFT.col], f.zoneK === 'wind' && ['疾风', 0, '#8fe6dc'], f.zoneK === 'focus' && ['聚气', 0, '#f2c84b']].filter(Boolean);
    bf.forEach(([n, t, col], i) => { c.font = `700 14px ${FU}`; c.textAlign = side > 0 ? 'left' : 'right'; c.textBaseline = 'middle'; c.fillStyle = col; otxt(c, t ? `${n} ${Math.ceil(t / 60)}` : n, x0 + side * (i * 64), 158); });
    const [sx, sy] = toScreen(f.x, f.y);
    if (isHuman(f) && f.evCD > 0 && f.state !== 'ST_KO') {   // 闪避冷却：脚下一段弧，转满就能再闪
      c.save(); c.globalAlpha = .7; c.strokeStyle = BONE; c.lineWidth = 3; c.beginPath(); c.arc(sx, sy + 14, 22 * G.cam.z, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - f.evCD / Math.max(1, CFG.EVADE_CD)), false); c.stroke(); c.restore();
    }
    if (f.ch.sigAct === 'tide') {   // 澜：潮位条（距下次自动涨落）
      const k = 1 - f.tideT / Math.max(1, CFG.TIDE_AUTO), w = 220 * clamp(k, 0, 1), x = side > 0 ? x0 : x0 - w, bx = side > 0 ? x0 : x0 - 220;
      c.fillStyle = 'rgba(13,10,9,.7)'; c.fillRect(bx, 52, 220, 7); c.fillStyle = f.tide ? '#8fe6dc' : '#5a74c0'; c.fillRect(x, 52, w, 7);
    }
    if (f.ch.stance === 'vent') {   // 烬：热量条
      const k = f.berserk > 0 ? 1 : f.heat / 100, w = 220 * k, x = side > 0 ? x0 : x0 - w, bx = side > 0 ? x0 : x0 - 220;
      c.fillStyle = 'rgba(13,10,9,.7)'; c.fillRect(bx, 52, 220, 7);
      c.fillStyle = f.berserk > 0 ? (G.frame % 10 < 5 ? '#ffd36e' : '#ff4a1f') : f.heat >= 80 ? '#ff6a2a' : f.heat >= 50 ? '#ff9a3c' : '#c9603a'; c.fillRect(x, 52, w, 7);
      c.fillStyle = 'rgba(239,233,223,.7)'; for (const u of [.5, .8]) c.fillRect(bx + (side > 0 ? 220 * u : 220 * (1 - u)) - 1, 50, 2, 11);
    }
    if (f.ch.stance === 'reload') {   // 弦：血条下的箭袋
      const n = CFG.QUIVER, w = Math.min(28, 220 / n);
      for (let i = 0; i < n; i++) {
        const x = x0 + side * (i * w + 6), have = i < f.arrows, load = i === f.arrows && f.state === 'ST_STANCE';
        c.strokeStyle = have ? (i === 0 ? '#ffe9a8' : '#e8ecff') : 'rgba(232,236,255,.25)'; c.lineWidth = 3; c.lineCap = 'round';
        c.beginPath(); c.moveTo(x - 4, 61); c.lineTo(x + 6, 49); c.stroke();
        if (load) { c.strokeStyle = '#c9d3ff'; c.lineWidth = 2; c.beginPath(); c.arc(x + 1, 55, 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f.reloadT / Math.max(1, CFG.RELOAD)); c.stroke(); }
      }
    }
  }
  if (!TOUCH && ruleFlag('keyHints') && CFG.KEY_HINTS && (G.mode === 'train' || (G.round === 1 && G.timer > (CFG.ROUND_TIME - 10) * 60))) {
    const k = (pid, a) => KEYMAP[pid][a].map(keyName)[0];
    const line = pid => { const f = G.f[pid === 'P1' ? 0 : 1], guard = f && f.ch.guard; return `移动 ${k(pid, 'up')}${k(pid, 'left')}${k(pid, 'down')}${k(pid, 'right')} · 轻 ${k(pid, 'l')} · 重 ${k(pid, 'h')} · 特 ${k(pid, 's')}（+前 / +后 换技能）· ${guard ? `按住 ${k(pid, 'sig')} 举盾` : f && f.ch.jumper ? `跳 ${k(pid, 'sig')} · 闪避 ${k(pid, 'ev')}` : f && f.ch.puppeteer ? `换手 ${k(pid, 'sig')} · 闪避 ${k(pid, 'ev')}` : f && f.ch.stance ? `按住 ${k(pid, 'sig')} ${STANCE[f.ch.stance].label} · 闪避 ${k(pid, 'ev')}` : f && f.ch.sigAct ? `${f.ch.sigAct === 'mark' ? '影印 / 换位' : f.ch.sigAct === 'ju' ? '起局 / 收局' : f.ch.sigAct === 'fu' ? '飞钩 / 拽' : f.ch.sigAct === 'zhuan' ? '落款' : '换潮'} ${k(pid, 'sig')} · 闪避 ${k(pid, 'ev')}` : f && f.ch.moves.GRAB ? `贴身 ${k(pid, 'sig')} 崩山投 · 闪避 ${k(pid, 'ev')}` : `闪避 ${k(pid, 'ev')}`} · 破链 ${k(pid, 'brk')} · 奥义 ${k(pid, 'fin')} · 外援 ${k(pid, 'ast')}`; };
    c.font = `500 14px ${FU}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = 'rgba(239,233,223,.85)';
    otxt(c, (G.mode === 'pvp' ? '1P ' : '') + line('P1'), 640, 640);
    if (G.mode === 'pvp') otxt(c, '2P ' + line('P2'), 640, 660);
  }
}
const MECH_SHORT_V4 = {
  MECH_WIND: f => ({ t: `风量 ${Math.floor(f.wind)}`, on: f.wind >= CFG.JUMP_COST }),
  MECH_AEGIS: f => f.planted ? { t: '盾立在场上', on: false } : f.gBroken ? { t: '破盾 · 回复中', on: false } : { t: f.state === 'ST_GUARD' ? `举盾 ${Math.round(f.sh)}` : `盾 ${Math.round(f.sh)}`, on: true },
  MECH_MOON: f => f.state === 'ST_STANCE' ? { t: `装填 ${f.arrows}/${CFG.QUIVER}`, on: true } : { t: f.arrows ? `箭 ${f.arrows}/${CFG.QUIVER}${f.arrows === 1 ? ' · 满月' : ''}` : '箭尽 · 装填', on: f.arrows > 0 },
  MECH_PUPPET: f => f.cutT > 0 ? { t: `断线 ${(f.cutT / 60).toFixed(1)} 秒`, on: false } : !pupAlive(f) ? { t: '傀儡已毁 · 可唤回', on: false } : { t: f.ctl === 'pup' ? `操控傀儡 ${Math.round(f.pup.hp)}` : `傀儡 ${Math.round(f.pup.hp)}`, on: true },
};

/* 电脑用磐：看到出手就举盾（按难度），偶尔卡点盾反，挡完盾击；对手贴墙用盾推，残血立盾断路 */
function aiGuard(ai, me, op, dist, tw, aw) {
  const P = ai.P, o = { held: {}, pressed: {} }, can = canGuard(me), dz = Math.abs(op.z - me.z), m = op.move;
  const hold = () => { o.held.sig = true; if (!ai.gHeld) { o.pressed.sig = true; ai.gHeld = true; } if (dist > 125 && op.state !== 'ST_ATTACK') o.held[tw] = true; return o; };
  if (can && op.state === 'ST_ATTACK' && m && (m.dmg > 0 || m.sk) && !m.throw && op.serial !== ai.gSer) {
    const reach = (m.dmg > 0 ? (m.range || 0) * op.ch.scale + (m.advance || 0) : 240) + 90;
    if (dist < reach && dz < 40) {
      ai.gSer = op.serial;
      if (Math.random() < P.guard + .3) {
        const toHit = Math.max(0, m.startup - op.mt), until = G.frame + toHit + m.active + 8;
        if (Math.random() < P.parry * .6 && toHit >= 3) { ai.gAt = G.frame + Math.max(0, toHit - randi(1, 4)); ai.gTo = until; }   // 卡点盾反
        else if (toHit >= CFG.PERFECT_WIN || G.frame < (ai.gTo || 0)) { ai.gAt = Math.min(ai.gAt || 0, G.frame); ai.gTo = until; }   // 慢招看得清才挡（快招靠预判）
      }
    }
  }
  if (can && me.state !== 'ST_GUARD' && G.frame >= (ai.gTo || 0) && op.state !== 'ST_ATTACK' && op.grounded && dist < 190 && dz < 30 && Math.random() < .012 + .03 * P.guard) { ai.gAt = G.frame; ai.gTo = G.frame + randi(16, 32); }   // 预判举盾
  if (can && me.state === 'ST_GUARD' && G.frame - me.blockedT < 14 && op.state === 'ST_ATTACK' && m && op.mt > m.startup + m.active && dist < me.ch.moves.GB.range * me.ch.scale + 10 && Math.random() < .2 + .5 * P.smart) { o.held.sig = true; o.pressed.l = true; ai.gTo = 0; return o; }   // 挡住后趁对手收招盾击
  if (can) {
    const inc = G.ents.find(e => e.id === 'SK' && e.owner === op && !e.done && e.sk === 'proj' && Math.sign(me.x - e.x) === Math.sign(e.vx) && Math.abs(me.x - e.x) < 220 && Math.abs(me.z - e.z) < 36);
    if (inc && ai.gEnt !== inc) { ai.gEnt = inc; if (Math.random() < P.guard + .2) { ai.gAt = G.frame; ai.gTo = G.frame + 22; } }
  }
  if (can && G.frame < (ai.gTo || 0)) {
    if (me.state === 'ST_GUARD' && G.frame - me.blockedT < 10 && dist < 150 && Math.random() < .08 + .25 * P.agg) { o.held.sig = true; o.pressed.l = true; ai.gTo = 0; return o; }   // 盾击
    return G.frame >= ai.gAt ? hold() : o;   // 等卡点
  }
  ai.gHeld = false;
  if (op.state === 'ST_STAGGER' && dist < me.ch.moves.H.range * me.ch.scale && dz < 26 && Math.random() < .35 + .4 * P.smart) { o.pressed[dist < me.ch.moves.L.range * me.ch.scale ? 'l' : 'h'] = true; return o; }   // 盾反后反打
  const wallX = op.x >= me.x ? CFG.WALL_R : CFG.WALL_L;
  if (!(me.cd.FS > 0) && dist < 170 && dz < 26 && Math.abs(wallX - op.x) < 260 && Math.random() < .05 + .1 * P.smart) { o.held[tw] = true; o.pressed.s = true; return o; }
  if (me.planted) { const w = (G.pillars || []).find(p => p.own === me.idx); if (w && Math.abs(w.x - me.x) < 130 && Math.abs(w.z - me.z) < 40 && Math.random() < .03) { o.held[aw] = true; o.pressed.s = true; return o; } }
  else if (!(me.cd.BS > 0) && me.hp < me.maxHp * .5 && dist > 180 && dist < 460 && Math.random() < .01 + .02 * P.smart) { o.held[aw] = true; o.pressed.s = true; return o; }
  return null;
}
/* 电脑打举盾的对手：每次对手举盾只决定一次要不要投（按难度，反应过来后才动手）；不投就照常打、磨盾 */
function aiVsGuard(ai, me, op, dist, tw) {
  const P = ai.P, o = { held: {}, pressed: {} }, dz = op.z - me.z;
  if (ai.vgSer !== op.gSerial) { ai.vgSer = op.gSerial; ai.vgThrow = Math.random() < .15 + .4 * P.smart; ai.vgAt = G.frame + P.react; }
  if (!ai.vgThrow || G.frame < ai.vgAt) return null;
  if (Math.abs(dz) > 18) o.held[dz < 0 ? 'up' : 'down'] = true;
  if (canThrow(me)) { o.held[tw] = true; o.pressed.h = true; ai.cd = 30; ai.vgThrow = false; return o; }
  if (dist < 300) { o.held[tw] = true; return o; }
  return null;
}

/* 电脑用隼 · 腾空时：接空中招、偶尔变招骗拆、躲对空、贴墙蹬墙 */
function aiAir(ai, me, op, dist, tw, aw) {
  const P = ai.P, o = { held: {}, pressed: {} }, h = gy(me.z) - me.y, dz = op.z - me.z, m = me.move;
  if (G.rs !== 'RS_FIGHT') return o;
  if (Math.abs(dz) > 8) o.held[dz < 0 ? 'up' : 'down'] = true;
  if (me.state === 'ST_ATTACK' && m) {
    if (m.air && me.mt < m.startup - 1 && me.chain && me.chain.target === op && op.brk >= chaiCost(op)) {
      if (ai.feintSer !== me.serial) { ai.feintSer = me.serial; ai.feintAt = Math.random() < .12 * P.smart ? randi(2, Math.max(2, m.startup - 3)) : -1; }
      if (ai.feintAt >= 0 && me.mt >= ai.feintAt) { ai.feintAt = -1; o.pressed.sig = true; }
    } else if (me.hitDone && me.chain && me.airActs < CFG.AIR_ACTS && me.mt > m.startup + 2 && Math.random() < .25 + .35 * P.smart) o.pressed[h > 60 && dist > 90 ? 'h' : 'l'] = true;
    return o;
  }
  if (me.state !== 'ST_AIR') return o;
  if (op.state === 'ST_ATTACK' && op.move && op.move.aa && op.serial !== ai.aaSeen && me.jumps < 2) { ai.aaSeen = op.serial; if (Math.random() < .35 * P.smart) { o.pressed.sig = true; o.held[aw] = true; return o; } }
  if (!me.wallKicked && nearWallDir(me) && dist < 220 && Math.random() < .06 * P.agg) { o.pressed.sig = true; return o; }
  if (me.airActs >= CFG.AIR_ACTS || op.inv > 0) return o;
  const falling = me.vy > -3, chaining = me.chain && me.chain.target === op;
  if (dist < me.ch.moves.AL.range * me.ch.scale + 16 && h > 10 && h < 150 && (chaining || falling) && Math.random() < (chaining ? .5 : .1 + .3 * P.agg)) o.pressed.l = true;
  else if (dist > 80 && dist < 320 && h > 70 && Math.random() < (chaining ? .2 : .02 + .07 * P.agg)) o.pressed.h = true;
  else if (dist > 260 && h > 90 && !(me.cd.S > 0) && Math.random() < .04) o.pressed.s = true;
  else if (me.jumps < 2 && falling && dist > 120 && dist < 260 && Math.random() < .015 * P.agg) { o.pressed.sig = true; o.held[tw] = true; }
  return o;
}
/* 电脑用隼 · 地面：跳入、掠空换边、退风脱身 */
function aiJumpStart(ai, me, op, dist, tw, aw) {
  const P = ai.P, o = { held: {}, pressed: {} };
  if (me.wind < CFG.JUMP_COST + 10) return null;
  if (!(me.cd.BS > 0) && dist < 130 && op.state === 'ST_ATTACK' && op.serial !== ai.backSer) { ai.backSer = op.serial; if (Math.random() < .08 * P.smart) { o.held[aw] = true; o.pressed.s = true; return o; } }
  const cornered = me.x < CFG.WALL_L + 220 || me.x > CFG.WALL_R - 220;
  if (!(me.cd.FS > 0) && dist < 170 && Math.random() < (cornered ? .08 : .012) * P.agg) { o.held[tw] = true; o.pressed.s = true; return o; }
  if (dist > 140 && dist < 380 && Math.random() < .006 + .018 * P.agg) { o.held[tw] = true; o.pressed.sig = true; return o; }
  return null;
}
/* 电脑打会跳的对手：抓落地、侧闪下踢、对空重击（每次起跳 / 落地只决定一次，像人一样反应） */
function aiVsJump(ai, me, op, dist) {
  const P = ai.P, o = { held: {}, pressed: {} }, h = gy(op.z) - op.y, dz = Math.abs(op.z - me.z);
  if (op.state === 'ST_LAND' && ai.landSeen !== op.landSerial) { ai.landSeen = op.landSerial; ai.landGo = Math.random() < .12 + .3 * P.smart; }
  if (op.state === 'ST_LAND' && ai.landGo && dist < me.ch.moves.L.range * me.ch.scale + 30 && dz < 30) { ai.landGo = false; o.pressed.l = true; return o; }
  if (!op.grounded && op.move && op.move.dive && op.serial !== ai.diveSer && dist < 300) {
    ai.diveSer = op.serial;
    if (!me.ch.noEvade && Math.random() < .15 + .45 * P.parry) { o.dash = me.z < CFG.Z_MAX * .25 ? 'SIDE_D' : me.z > CFG.Z_MAX * .75 ? 'SIDE_U' : (Math.random() < .5 ? 'SIDE_U' : 'SIDE_D'); return o; }
  }
  if (!op.grounded && ai.airSeen !== op.airSerial) { ai.airSeen = op.airSerial; ai.aaGo = Math.random() < .2 + .4 * P.parry; }
  if (!op.grounded && ai.aaGo && !op.chainedBy && h > 40 && h < 260 && dz < 28 && dist < me.ch.moves.H.range * me.ch.scale + 50 && op.vy > -6) { ai.aaGo = false; o.pressed.h = true; return o; }
  return null;
}

/* 电脑用傀：本体在外围时换手让傀儡绕到身后夹击；丝够厚或本体危险时换回来引爆；位置合适就收线；傀儡毁了就唤 */
function aiKui(ai, me, op, dist, tw, aw) {   // v4.4：困难电脑换手、引爆的时机封顶，不再近乎完美（之前困难档胜率六七成）
  const P = { ...ai.P, smart: Math.min(ai.P.smart, .6) }, q = me.pup, o = { held: {}, pressed: {} }, free = me.state === 'ST_IDLE' || me.state === 'ST_WALK';
  if (G.rs !== 'RS_FIGHT') return o;
  if (!pupAlive(me)) {
    if (!me.chain && me.cutT <= 0 && !(me.cd.BS > 0) && free && dist > 200 && Math.random() < .04 + .06 * P.smart) { o.held[aw] = true; o.pressed.s = true; return o; }
    return null;
  }
  const c = me.chain, silk = c ? c.silk || 0 : 0;
  if (me.ctl === 'pup') {
    const danger = !op.chainedBy && dist < 180 && Math.random() < .06 + .18 * P.smart;
    const cash = silk > 50 && Math.abs(op.x - me.x) < 420 && Math.random() < .04 + .3 * P.smart * Math.min(1, silk / 140);
    if (danger || cash || (!c && Math.random() < .004) || (q.hp < 90 && Math.random() < .02 * P.smart)) { o.pressed.sig = true; return o; }
    const side = op.x >= me.x ? 1 : -1, dx = op.x + side * 80 - q.x, dz = op.z - q.z, gap = Math.abs(op.x - q.x), level = Math.abs(dz) < 20;
    if (q.state === 'idle' || q.state === 'walk') {
      if (Math.abs(dx) > 28 && !(gap < 105 && level)) o.held[dx > 0 ? 'right' : 'left'] = true;
      if (Math.abs(dz) > 8) o.held[dz < 0 ? 'up' : 'down'] = true;
    }
    if (ai.pupCd > 0) ai.pupCd--;
    else if (q.state === 'attack') { if (q.hitDone && Math.random() < .5 * P.smart) { o.pressed[q.move === me.ch.moves.PL ? 'l' : 'h'] = true; ai.pupCd = 6; } }
    else if (level && gap < 105 && Math.random() < .08 + .3 * P.agg) { o.pressed[Math.random() < .25 ? 'h' : 'l'] = true; ai.pupCd = randi(8, 22); }
    else if (level && gap < 210 && Math.random() < .03 * P.agg) { o.pressed.h = true; ai.pupCd = 24; }
    return o;
  }
  const behind = (q.x - op.x) * (op.x - me.x) > 0 && Math.abs(q.x - op.x) < 320 && Math.abs(q.z - op.z) < 26;
  if (c) {
    if (me.state !== 'ST_ATTACK' && behind && !(me.cd.FS > 0) && silk > 30 && Math.random() < .1 + .3 * P.smart) { o.held[tw] = true; o.pressed.s = true; return o; }
    const gap = Math.abs(c.target.x - me.x);
    if (free && gap > me.ch.moves.L.range * me.ch.scale + 10) { if (!(me.cd.S > 0) && gap < 600) o.pressed.s = true; else o.held[tw] = true; return o; }
    return null;
  }
  if (free && behind && !(me.cd.FS > 0) && Math.random() < .015 + .03 * P.smart) { o.held[tw] = true; o.pressed.s = true; return o; }
  if (free && dist > 220 && !op.chainedBy && Math.random() < .01 + .025 * P.smart) { o.pressed.sig = true; return o; }
  return null;
}
/* 电脑打傀：傀儡在身前近处就顺手拆傀儡；傀儡扑过来会闪 */
function aiVsPup(ai, me, op, dist) {
  if (!pupAlive(op)) return null;
  const P = ai.P, q = op.pup, o = { held: {}, pressed: {} }, d = q.x - me.x, dz = Math.abs(q.z - me.z);
  if (q.state === 'attack' && q.serial !== ai.pupSeen && Math.abs(d) < 230 && dz < 34) {
    ai.pupSeen = q.serial;
    if (!me.ch.noEvade && Math.random() < .08 + .28 * P.parry) { o.dash = me.z < CFG.Z_MAX * .25 ? 'SIDE_D' : me.z > CFG.Z_MAX * .75 ? 'SIDE_U' : (Math.random() < .5 ? 'SIDE_U' : 'SIDE_D'); return o; }
  }
  if (ai.cd <= 0 && d * me.face > -10 && Math.abs(d) < me.ch.moves.L.range * me.ch.scale + 20 && dz < 24 && Math.abs(d) < dist && Math.random() < .12 + .3 * P.agg + .2 * P.smart) {
    o.pressed[Math.random() < .35 ? 'h' : 'l'] = true; ai.cd = randi(10, 22); return o;
  }
  return null;
}

