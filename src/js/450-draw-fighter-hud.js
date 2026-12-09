function drawFighterAt(c, f) {
  if (f.state === 'ST_ATTACK' && f.move && f.mt <= f.move.startup && !G.demo) {
    if (f.ch.dual) drawYanCue(c, f);
    else if (f.ch.tether) drawFuCue(c, f);
    else if (f.ch.scribe) drawZhuanCue(c, f);
  }
  const k = zs(f.z); c.save(); c.translate(f.x, f.y); c.scale(k, k); c.translate(-f.x, -f.y);
  if (f.burnT > 0 || f.berserk > 0) drawAura(c, f); drawGhosts(c, f); drawSwoosh(c, f); if (!drawYanEquipped(c,f) && !drawEquippedFighter(c, f)) drawFighter(c, f); drawStone(c, f); njOver(c, f); drawEquippedInk(c, f); c.restore();
}
function drawShadow(c, f) {
  const g = gy(f.z), h = clamp((g - f.y) / 300, 0, .7), k = zs(f.z), rx = 46 * k * (1 - h * .5), ry = 9 * k;
  c.fillStyle = `rgba(0,0,0,${.32 - h * .27})`; c.beginPath(); c.ellipse(f.x, g + 2, rx, ry, 0, 0, 7); c.fill();
  const op = G.f.length === 2 && G.f[1 - f.idx];
  if (op && !G.demo && Math.abs(op.z - f.z) <= CFG.Z_HIT && Math.abs(op.x - f.x) < 460 && f.state !== 'ST_KO') { c.strokeStyle = rgbp(f.col) + '.6)'; c.lineWidth = 2.2; c.beginPath(); c.ellipse(f.x, g + 2, rx + 5, ry + 2.5, 0, 0, 7); c.stroke(); }
  if (CFG.SKETCH) { c.save(); c.strokeStyle = `rgba(13,10,9,${.5 - h * .4})`; c.lineWidth = 1.6; c.beginPath(); for (let i = -3; i <= 3; i++) { const x = f.x + i * rx * .26; c.moveTo(x - 7, g + ry * .7); c.lineTo(x + 7, g - ry * .5); } c.stroke(); c.restore(); }
}
function drawGhosts(c, f) {
  if (!f.ghosts.length) return;
  c.save(); c.lineCap = 'round'; c.strokeStyle = (SK[f.ch.id] && SK[f.ch.id].ghost) || f.col;
  f.ghosts.forEach((g, i) => {
    const v = Object.create(f); v.x = g.x; v.y = g.y; v.face = g.face; v.fv = g.face; v.pose = g.pose;
    const k = skel(v), tw = p => toWorld(v, p), s = f.ch.scale;
    c.globalAlpha = .07 + i * .06;
    for (const [a, b, w] of [[k.hip, k.neck, f.ch.build], [k.sh, k.fe, 13], [k.fe, k.fh, 11], [k.hip, k.fk, 15], [k.fk, k.ff, 13], [k.hip, k.bk, 14], [k.bk, k.bf, 12], [k.sh, k.be, 12], [k.be, k.bh, 10]]) { c.lineWidth = w * s; line(c, tw(a), tw(b)); }
  });
  c.restore();
}
function drawSwoosh(c, f) {
  const s = f.swoosh; if (s.length < 2) return;
  c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
  const tr = SK_TRAIL[CH_FX[f.ch.id]];
  if (tr) tr(c, s);
  else for (let i = 1; i < s.length; i++) { const u = i / s.length; c.globalAlpha = u * .7; c.strokeStyle = i >= s.length - 2 ? '#fff' : f.col; c.lineWidth = 2 + u * 10; line(c, s[i - 1], s[i]); }
  c.restore();
}
function drawHound(c, e) {
  const run = e.hit ? 0 : 1;
  c.save(); c.translate(e.x, gy(e.z)); c.scale(e.face, 1); c.lineCap = 'round';
  for (const [lx, ph] of [[-22, 0], [-14, Math.PI], [18, Math.PI], [26, 0]]) { const s = Math.sin(e.t * .9 + ph) * 11 * run; c.strokeStyle = INK; c.lineWidth = 9; line(c, [lx, -30], [lx + s, -2]); c.strokeStyle = '#a0764a'; c.lineWidth = 5; line(c, [lx, -30], [lx + s, -2]); }
  c.strokeStyle = '#a0764a'; c.lineWidth = 5; c.beginPath(); c.moveTo(-32, -40); c.quadraticCurveTo(-46, -54 + Math.sin(e.t * .5) * 6, -58, -50); c.stroke();
  c.fillStyle = INK; c.beginPath(); c.ellipse(2, -36, 36, 15, -.05, 0, 7); c.fill(); c.fillStyle = '#a0764a'; c.beginPath(); c.ellipse(2, -36, 33, 12, -.05, 0, 7); c.fill();
  c.fillStyle = INK; c.beginPath(); c.ellipse(40, -48, 15, 11, -.3, 0, 7); c.fill(); c.fillStyle = '#a0764a'; c.beginPath(); c.ellipse(40, -48, 12, 8, -.3, 0, 7); c.fill();
  c.beginPath(); c.moveTo(33, -57); c.lineTo(29, -72); c.lineTo(42, -60); c.fill(); c.fillStyle = INK; c.fillRect(46, -52, 3, 3);
  c.restore();
}
function drawEnt(c, e) {
  {
    c.save(); c.globalAlpha = clamp(e.alpha ?? 1, 0, 1);
    { const zk = zs(e.z ?? CFG.Z_MAX / 2), gz = gy(e.z ?? CFG.Z_MAX / 2); c.translate(e.x, gz); c.scale(zk, zk); c.translate(-e.x, -gz); }
    if (e.id === 'ARROW') {
      c.translate(e.x, e.y); c.scale(Math.sign(e.vx) || 1, 1); c.lineCap = 'round';
      c.strokeStyle = 'rgba(255,240,200,.35)'; c.lineWidth = 6; line(c, [-90, 0], [-10, 0]);
      c.strokeStyle = '#3a2a18'; c.lineWidth = 3; line(c, [-36, 0], [10, 0]);
      c.fillStyle = '#e8e2d4'; c.beginPath(); c.moveTo(19, 0); c.lineTo(8, -5); c.lineTo(8, 5); c.fill();
      c.fillStyle = '#d6a44a'; c.beginPath(); c.moveTo(-36, 0); c.lineTo(-44, -6); c.lineTo(-29, 0); c.lineTo(-44, 6); c.fill();
    } else if (e.id === 'SK') skDraw(c, e);
    else if (e.id === 'AS_HOUND') drawHound(c, e);
    else if (e.id === 'AS_FALCON') drawFalcon(c, e);
    else if (e.ch) {
      drawFighter(c, e);
      if (e.id === 'AS_GUARD') { c.translate(e.x + e.face * 36, gy(e.z)); c.fillStyle = '#5a636c'; c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); if (c.roundRect) c.roundRect(-13, -178, 26, 162, 9); else c.rect(-13, -178, 26, 162); c.fill(); c.stroke(); c.fillStyle = '#cfd6de'; c.fillRect(-3, -160, 6, 126); }
      if (e.id === 'AS_ARCHER' && e.t < 18) { c.strokeStyle = '#d6a44a'; c.lineWidth = 3; c.beginPath(); c.arc(e.x + e.face * 46, gy(e.z) - 120, 36, -1.1, 1.1); c.stroke(); }
      if (e.id === 'AS_HEALER') { c.strokeStyle = 'rgba(127,224,168,.6)'; c.lineWidth = 3; c.beginPath(); c.arc(e.x, gy(e.z) - 100, 60 + Math.sin(e.t * .3) * 6, 0, 7); c.stroke(); }
    }
    c.restore();
  }
}
function drawEnts(c) { for (const e of G.ents) drawEnt(c, e); }
function drawMarks(c) {
  for (const f of G.f) {
    if (f.tide) {   // 澜·涨潮：脚下水纹
      c.save(); c.strokeStyle = 'rgba(143,230,220,.7)'; c.lineWidth = 2.4;
      for (let i = 0; i < 3; i++) { const u = ((G.frame + i * 20) % 60) / 60; c.globalAlpha = 1 - u; c.beginPath(); c.ellipse(f.x, gy(f.z) + 2, 30 + u * 46, 7 + u * 9, 0, 0, 7); c.stroke(); }
      c.restore();
    }
    if (f.chain && f.chain.silk > 0) {   // 缠在丝上的伤害
      const d = f.chain.target, s = d.ch.scale, n = 3 + Math.min(4, Math.floor(f.chain.silk / 60));
      c.save(); c.strokeStyle = 'rgba(248,230,244,.8)'; c.lineWidth = 1.6;
      for (let i = 0; i < n; i++) { c.beginPath(); c.ellipse(d.x, d.y - (40 + i * 112 / n) * s, 36 * s, 8, Math.sin(i * 1.9) * .32, 0, 7); c.stroke(); }
      c.restore(); txt(c, `缠丝 ${Math.round(f.chain.silk)}`, d.x, d.y - 252 * s, 20, FN, '#f3dcef', 'center', 4);
    }
    if (f.ctl === 'pup' && f.pup && !G.demo) {   // 正在操控的是傀儡
      const x = f.pup.x, y = f.pup.y - 205 + Math.sin(G.frame * .18) * 4;
      c.fillStyle = f.col; c.strokeStyle = INK; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x - 11, y - 10); c.lineTo(x + 11, y - 10); c.lineTo(x, y + 6); c.closePath(); c.fill(); c.stroke();
    }
  }
  for (const f of G.f) {
    if (!f.ch.beat || G.demo || f.state === 'ST_KO') continue;   // 铃：拍点光圈，收到中心就是拍点（联机时按自己的输入延迟提前显示）
    const lead = typeof LS !== 'undefined' && LS.on && f.idx === LS.me ? LS.D : 0, u = (((G.clock || 0) + lead) % CFG.BEAT) / CFG.BEAT, y = gy(f.z) + 2;
    c.save(); c.strokeStyle = 'rgba(232,196,90,.9)'; c.lineWidth = 2.5; c.globalAlpha = .35 + .55 * u;
    c.beginPath(); c.ellipse(f.x, y, 18 + (1 - u) * 58, 4 + (1 - u) * 13, 0, 0, 7); c.stroke();
    const near = Math.min(u, 1 - u) * CFG.BEAT <= CFG.BEAT_WIN; c.globalAlpha = near ? 1 : .45; c.strokeStyle = near ? '#fff3c4' : '#8f6c22'; c.lineWidth = near ? 4 : 2; c.beginPath(); c.ellipse(f.x, y, 18, 4.5, 0, 0, 7); c.stroke();
    c.restore();
  }
  for (const f of G.f) {
    const s = f.ch.scale, top = f.y - 225 * s;
    if (f.frost) for (let i = 0; i < f.frost; i++) {
      const x = f.x + (i - (f.frost - 1) / 2) * 20, y = top + Math.sin(G.frame * .12 + i) * 2;
      c.save(); c.translate(x, y); c.rotate(G.frame * .02); c.lineCap = 'round';
      for (const [w, col] of [[5.5, INK], [2.6, '#bfefff']]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); for (let k = 0; k < 3; k++) { const an = k * Math.PI / 3; c.moveTo(-Math.cos(an) * 8, -Math.sin(an) * 8); c.lineTo(Math.cos(an) * 8, Math.sin(an) * 8); } c.stroke(); }
      c.restore();
    }
    const zn = f.ch.stance === 'charge' ? (f.state === 'ST_STANCE' ? f.chargeLv : f.charge) : 0;
    for (let i = 0; i < zn; i++) {
      const x = f.x + (i - (zn - 1) / 2) * 18, y = top + Math.sin(G.frame * .2 + i) * 2;
      c.fillStyle = '#ffe066'; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 2, y - 10); c.lineTo(x - 5, y + 1); c.lineTo(x, y + 1); c.lineTo(x - 2, y + 10); c.lineTo(x + 5, y - 1); c.lineTo(x, y - 1); c.closePath(); c.fill(); c.stroke();
    }
    if (f.iceT > 0) {
      c.save(); c.globalAlpha = Math.min(1, f.iceT / 10) * .8; c.fillStyle = 'rgba(190,235,255,.42)'; c.strokeStyle = '#e6f9ff'; c.lineWidth = 3;
      const x0 = f.x - 58 * s, y0 = f.y - 250 * s, w = 116 * s, h = 252 * s; c.beginPath(); c.moveTo(x0 + 10, y0); c.lineTo(x0 + w - 4, y0 + 8); c.lineTo(x0 + w, y0 + h); c.lineTo(x0, y0 + h); c.closePath(); c.fill(); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 2; line(c, [x0 + 18, y0 + 20], [x0 + 30, y0 + 90]); line(c, [x0 + w - 24, y0 + 40], [x0 + w - 16, y0 + 70]); c.restore();
    }
    if (f.frozenT > 0) {
      const y = f.y - 130 * s; c.save(); c.globalAlpha = Math.min(1, f.frozenT / 8); c.strokeStyle = '#f2c84b'; c.lineWidth = 3; c.beginPath(); c.arc(f.x, y, 34, 0, 7); c.stroke();
      txt(c, '定', f.x, y + 14, 40, FB, '#f2c84b', 'center', 5); c.restore();
    }
  }
}
const toScreen = (x, y) => { const t = G.camT; return [(x - t.cx) * t.z + W / 2, (y - t.fy) * t.z + t.fy - t.ly]; };
const astKey = f => !isHuman(f) ? '' : (TOUCH && isLocal1(f)) ? '「援」' : keyName(kmOf(f).ast[0]);
function mechText(f) {
  switch (f.ch.mech.id) {
    case 'MECH_EMBER': return f.berserk > 0 ? `暴走 ${(f.berserk / 60).toFixed(1)} 秒` : `热量 ${Math.round(f.heat)}`;
    case 'MECH_FLOW': return `潮汐 · ${f.tide ? '涨潮' : '退潮'}`;
    case 'MECH_JU': return `风后奇门 · ${f.pan ? '逆盘' : '顺盘'}`;
    case 'MECH_ARMOR': return '不动 · 贴身特技 = 崩山投';
    case 'MECH_SHADOW': return f.mark ? '影印 · 专属键换位' : '影印 · 专属键放下';
    case 'MECH_BELL': return '节拍 · 踩拍出招';
  }
  return '';
}
function mechShort(f) {
  const op = G.f[1 - f.idx];
  switch (f.ch.mech.id) {
    case 'MECH_EMBER': return f.berserk > 0 ? { t: `暴走 ${(f.berserk / 60).toFixed(1)}s`, on: true } : { t: `热量 ${Math.round(f.heat)}${f.heat >= 50 ? ' · 增伤' : ''}`, on: f.heat >= 50 };
    case 'MECH_JU': { const ju = yanJu(f); return { t: `${f.pan ? '逆' : '顺'}盘 · ${ju ? '局 ' + Math.ceil((ju.life - ju.t) / 60) + 's' : f.cd.J > 0 ? '起局 ' + Math.ceil(f.cd.J / 60) + 's' : '可起局'}`, on: !!ju }; }
    case 'MECH_FLOW': return { t: `${f.tide ? '涨潮' : '退潮'} ${Math.max(0, Math.ceil((CFG.TIDE_AUTO - f.tideT) / 60))}s`, on: !!f.tide };
    case 'MECH_ARMOR': return f.cd.G > 0 ? { t: `投 ${Math.ceil(f.cd.G / 60)}s`, on: false } : { t: grabReady(f) ? '可以投！' : '贴身特 = 投', on: grabReady(f) };
    case 'MECH_SHADOW': return f.mark ? { t: '可换位', on: true } : f.cd.M > 0 ? { t: `影印 ${Math.ceil(f.cd.M / 60)}s`, on: false } : { t: '可放影印', on: false };
    case 'MECH_BELL': return { t: f.onBeat && f.state === 'ST_ATTACK' ? '踩拍！' : '跟着拍子', on: f.onBeat && f.state === 'ST_ATTACK' };
    case 'MECH_FROST': return f.state === 'ST_STANCE' ? { t: `蓄锋 ${Math.round(100 * f.iaiT / CFG.IAI_FULL)}%`, on: true } : { t: `寒气 ×${op ? op.frost || 0 : 0}`, on: op && op.frost > 0 };
    case 'MECH_THUNDER': { const lv = f.state === 'ST_STANCE' ? f.chargeLv : f.charge; return { t: `${f.state === 'ST_STANCE' ? '蓄力' : f.charge ? '存' : '蓄'} ${'●'.repeat(lv)}${'○'.repeat(3 - lv)}`, on: lv > 0 }; }
  }
  return MECH_SHORT_V4[f.ch.mech.id] ? MECH_SHORT_V4[f.ch.mech.id](f) : { t: '', on: false };
}
function infoLine(c, f, x, side) {
  const y = 121, a = AS_BY[f.assist], ready = f.astCD <= 0, s = side;
  c.save(); c.globalAlpha = hudA('inf' + f.idx, s > 0 ? x : x - 330, 98, s > 0 ? x + 330 : x, 142);
  const A0 = c.globalAlpha;
  let cx = x + s * 17;
  drawIc(c, f.assist, cx, y, 34);
  if (!ready) {
    c.fillStyle = 'rgba(13,10,9,.66)'; c.beginPath(); c.moveTo(cx, y); c.arc(cx, y, 17.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (f.astCD / CFG.ASSIST_CD)); c.closePath(); c.fill();
    c.font = `700 14px ${FN}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = BONE; otxt(c, Math.ceil(f.astCD / 60), cx, y + 1);
  } else {
    c.strokeStyle = a.col; c.lineWidth = 2.2; c.globalAlpha = A0 * (.5 + .5 * Math.sin(G.frame * .2)); c.beginPath(); c.arc(cx, y, 20.5, 0, 7); c.stroke(); c.globalAlpha = A0;
    const k = astKey(f);
    if (k && !TOUCH) { c.font = `700 11px ${FN}`; c.textAlign = 'center'; c.textBaseline = 'middle'; const kw = Math.max(15, c.measureText(k).width + 7); c.fillStyle = a.col; c.fillRect(cx + s * 12 - kw / 2, y + 7, kw, 14); c.fillStyle = INK; c.fillText(k, cx + s * 12, y + 14.5); }
  }
  cx += s * 37;
  if (f.gear !== 'GR_NONE') { drawIc(c, f.gear, cx, y, 28, true, f.gear === 'GR_JADE' && f.jadeUsed); cx += s * 32; }
  const ms = mechShort(f);
  if (ms.on) { c.strokeStyle = f.col; c.lineWidth = 2; c.globalAlpha = A0 * (.55 + .45 * Math.sin(G.frame * .25)); c.beginPath(); c.arc(cx, y, 17.5, 0, 7); c.stroke(); c.globalAlpha = A0; }
  drawIc(c, f.ch.mech.id, cx, y, 30);
  c.textBaseline = 'middle'; c.textAlign = s > 0 ? 'left' : 'right'; c.font = `600 13px ${FU}`; c.fillStyle = ms.on ? BONE : MUTE;
  otxt(c, `${f.ch.mech.name}  ${ms.t}`, cx + s * 20, y + 1);
  c.restore(); c.textBaseline = 'alphabetic';
}
const otxt = (c, s, x, y) => { c.lineJoin = 'round'; c.lineWidth = 3; c.strokeStyle = 'rgba(13,10,9,.8)'; c.strokeText(s, x, y); c.fillText(s, x, y); };
const txt = (c, s, x, y, size, font, fill, align = 'center', stroke = 6, weight = 400) => {
  c.font = `${weight} ${size}px ${font}`; c.textAlign = align; c.lineJoin = 'round'; c.lineWidth = stroke; c.strokeStyle = INK; c.strokeText(s, x, y); c.fillStyle = fill; c.fillText(s, x, y);
};
let STRIPES = null;
function stripes(c) {
  if (STRIPES) return STRIPES;
  const p = document.createElement('canvas'); p.width = p.height = 12; const x = p.getContext('2d');
  x.fillStyle = RED; x.fillRect(0, 0, 12, 12); x.strokeStyle = BONE; x.lineWidth = 3.5;
  x.beginPath(); x.moveTo(-3, 15); x.lineTo(15, -3); x.moveTo(9, 15); x.lineTo(15, 9); x.moveTo(-3, 3); x.lineTo(3, -3); x.stroke();
  return (STRIPES = c.createPattern(p, 'repeat'));
}
const brkKey = f => !isHuman(f) ? '' : (TOUCH && isLocal1(f)) ? '「破链」' : keyName(kmOf(f).brk[0]);
const finKey = f => !isHuman(f) ? '' : (TOUCH && isLocal1(f)) ? '「终结」' : keyName(kmOf(f).fin[0]);
function hpBar(c, f, x, y, w, side) {
  const h = 24, r = f.hp / f.maxHp, tr = f.trail / f.maxHp, pend = (f.chainedBy && f.chainedBy.chain ? f.chainedBy.chain.pending : 0) / f.maxHp;
  const seg = (a, b) => { if (b <= a) return; if (side > 0) c.fillRect(x + w - w * b, y, w * (b - a), h); else c.fillRect(x + w * a, y, w * (b - a), h); };
  c.fillStyle = 'rgba(13,10,9,.9)'; c.fillRect(x - 4, y - 4, w + 8, h + 8);
  c.fillStyle = '#3a2a26'; seg(0, 1);
  c.fillStyle = '#8f2414'; seg(r, tr);
  c.fillStyle = r < .25 ? '#f07a5c' : '#ebe2d2'; seg(0, r);
  if (pend > 0) { c.fillStyle = stripes(c); seg(Math.max(0, r - pend), r); }
  c.textBaseline = 'alphabetic';
  txt(c, f.ch.name, side > 0 ? x : x + w, y + h + 46, 30, FB, f.col, side > 0 ? 'left' : 'right', 5);
  c.font = `500 14px ${FU}`; c.fillStyle = MUTE; c.textAlign = side > 0 ? 'left' : 'right';
  otxt(c, G.mode === 'online' ? (f.idx === LS.me ? `${(ACC.profile || {}).nickname || '你'}（你）` : (ROOM.peer ? ROOM.peer.nick : '对手')) : (f.ch.tag || '') + f.ch.title, side > 0 ? x + 40 : x + w - 40, y + h + 42);
  c.font = `600 15px ${FN}`; c.textAlign = side > 0 ? 'right' : 'left'; c.fillStyle = BONE; otxt(c, Math.ceil(f.hp), side > 0 ? x + w : x, y + h + 30);
  for (let i = 0; i < G.roundsToWin; i++) {
    const cx = side > 0 ? x + w - 52 - i * 18 : x + 52 + i * 18, cy = y + h + 40;
    c.save(); c.translate(cx, cy); c.rotate(Math.PI / 4); c.fillStyle = i < f.wins ? RED : 'rgba(239,233,223,.2)'; c.fillRect(-5, -5, 10, 10); c.restore();
  }
}
function brkGauge(c, f, x, y, w, side) {
  const h = 16, r = f.brk / CFG.BRK_MAX, cost = brkCost(f), full = f.brk >= cost, col = f.col;
  c.save(); c.globalAlpha = hudA('bk' + f.idx, x - 20, y - 42, x + w + 20, y + h + 6, .35);
  c.fillStyle = 'rgba(13,10,9,.9)'; c.fillRect(x - 4, y - 4, w + 8, h + 8);
  if (full) { c.shadowColor = col; c.shadowBlur = 14 + Math.sin(G.frame * .2) * 8; }
  c.fillStyle = full ? col : 'rgba(239,233,223,.82)';
  if (side > 0) c.fillRect(x, y, w * r, h); else c.fillRect(x + w * (1 - r), y, w * r, h);
  c.shadowBlur = 0; c.fillStyle = 'rgba(13,10,9,.9)'; for (const q of [.25, .5, .75]) c.fillRect(x + w * q - 1, y, 2, h);
  if (cost < CFG.BRK_MAX) { const q = cost / CFG.BRK_MAX, tx = side > 0 ? x + w * q : x + w * (1 - q); c.fillStyle = col; c.fillRect(tx - 2, y - 5, 4, h + 10); }
  c.textBaseline = 'alphabetic'; const lx = side > 0 ? x : x + w;
  if (full) { c.save(); c.globalAlpha = .55 + .45 * Math.sin(G.frame * .25); c.strokeStyle = col; c.lineWidth = 2.5; c.beginPath(); c.arc(lx + side * 14, y - 19, 17, 0, 7); c.stroke(); c.restore(); }
  const burning = f.burnT > 0;
  drawIc(c, burning ? 'MECH_BURN' : 'SK_BRK', lx + side * 14, y - 19, 30);
  txt(c, burning ? '燃链' : '破链', lx + side * 33, y - 10, 24, FB, burning ? '#ffb347' : full ? col : BONE, side > 0 ? 'left' : 'right', 5);
  c.font = `600 15px ${FU}`; c.fillStyle = full ? BONE : MUTE; c.textAlign = side > 0 ? 'left' : 'right';
  const k = brkKey(f), cc = chaiCost(f), lab = burning ? `燃链中 · ${Math.ceil(f.burnT / 60)} 秒`
    : f.chainedBy ? (G.frame < f.chaiLock ? '拆招冷却' : f.brk >= cc ? (k ? `可拆招 · 按 ${k}` : '可拆招') : `${Math.floor(f.brk)} / ${cc} 拆招`)
    : !full ? `${Math.floor(f.brk)} / ${cost}` : (k ? `已满 · 按 ${k} 可燃链` : '已满');
  otxt(c, lab, lx + side * 88, y - 13);
  c.restore();
}
function chainHUD(c, a) {
  const ch = a.chain, DL = DROP_LEVELS[ch.lv], L = a.idx === 0, x = L ? 48 : W - 48, al = L ? 'left' : 'right';
  c.save(); c.textBaseline = 'alphabetic';
  c.globalAlpha = hudA('ch' + a.idx, L ? 40 : W - 340, 125, L ? 340 : W - 40, 362);
  txt(c, String(ch.hits), x, 222, 96, FN, BONE, al, 9, 700);
  const nw = c.measureText(String(ch.hits)).width;
  txt(c, '连', L ? x + nw + 12 : x - nw - 12, 218, 38, FB, BONE, al, 6);
  txt(c, DL.name, x, 278, 52, FB, DL.color, al, 7);
  c.font = `600 16px ${FU}`; c.textAlign = al; c.fillStyle = BONE; c.fillText(`掉落 Lv.${DL.lv} · 暂存 ${Math.round(ch.pending)}`, x, 306);
  const rt = (ch.route || []).slice(-8), n = rt.length;
  rt.forEach((e, i) => {
    const pos = L ? x + 14 + i * 31 : x - 14 - (n - 1 - i) * 31, age = G.frame - e.t, sz = 27 * (1 + .45 * Math.max(0, 1 - age / 8));
    drawIc(c, e.id, pos, 334, sz, true, e.rp);
    if (e.rp) { c.font = `700 11px ${FN}`; c.textAlign = 'center'; c.fillStyle = RED; otxt(c, '重复', pos, 358); }
  });
  c.textAlign = al;
  const d = ch.target, wr = clamp(d.stun / (d.stunMax || 1), 0, 1), rw = 220, rx = L ? x : x - rw;   // v3.0：对手还要多久挣脱
  c.fillStyle = 'rgba(13,10,9,.8)'; c.fillRect(rx - 2, 362, rw + 4, 9);
  c.fillStyle = wr < .35 ? RED : BONE; if (L) c.fillRect(rx, 364, rw * wr, 5); else c.fillRect(rx + rw * (1 - wr), 364, rw * wr, 5);
  c.font = `500 12px ${FU}`; c.textAlign = al; c.fillStyle = MUTE; c.fillText('对手挣脱倒计时 · 接不上就断', x, 386);
  c.restore();
}
