/* ---------- 篆 · 落笔成字（v7.0） ----------
   全游戏唯一按笔顺写字施法的人。轻 = 横（h）、重 = 竖（s）、特技 = 撇（p）、前 + 特技 = 捺（n）、后 + 特技 = 点（d）：
   招式带 m.stroke，第一活动帧在当帧判定之后写入 f.strokes（字符串）。接上的笔画不是任何字的开头时，从这一笔重新写。
   专属键「落款」（SIGACT.zhuan）：f.strokes 正好是字谱里一个字 → MV_ZHUAN_ZS（sk 'seal'，zhuanCast 让字成真）；没写成 → MV_ZHUAN_ZB 甩一团墨。
   字谱 ZHUAN_WORDS（按笔顺）：十 横竖 / 三 横横横 / 人 撇捺 / 大 横撇捺 / 川 撇竖竖 / 火 点撇撇捺 / 木 横竖撇捺。
   笔画 ZHUAN_DRY 帧不接下一笔就干（清空）；篆被连（chainedBy）笔就断；落款后清空，落款冷却 f.cd.Z。
   十、大、川是 G.ents 里 sk 'word' 的实体（skUpd 外包里 zhuanWordUpd）；三是三道贴地飞行物（纵深错开）；火是 zone burn；木是 G.pillars 里 tree 的树（挡人、挡飞行物）。
   全部只读写对战状态，确定性；联机哈希见 lsHashOf。 */
Object.assign(CFG, { ZHUAN_DRY: 150, ZHUAN_SEAL_CD: 150, ZHUAN_BLOB_CD: 30, ZHUAN_TREE_LIFE: 240, ZHUAN_RIVER: 2.8 });
const ZHUAN_HIDE_COST = 24;
const zhuanCanHide = f => f.ch.scribe && f.grounded && !f.hideUsed && f.inkT > ZHUAN_HIDE_COST && !!f.strokes;
const ZHUAN_WORDS = [['十', 'hs'], ['三', 'hhh'], ['人', 'pn'], ['大', 'hpn'], ['川', 'pss'], ['火', 'dppn'], ['木', 'hspn']];
const ZHUAN_SEAL_AREA = {
  十: [82, 38], 大: [125, 46], 川: [210, 60], 火: [115, 50.5], 木: [26, 20], 人: [24, 18],
};
const ZHUAN_CODE = Object.fromEntries(ZHUAN_WORDS);
const ZHUAN_STROKE = { h: '横', s: '竖', p: '撇', n: '捺', d: '点' };
const ZHUAN_KEY = { h: '轻', s: '重', p: '特', n: '前特', d: '后特' };
const ZHUAN_INK = '#16161c', ZHUAN_PAPER = '#efe6d2', ZHUAN_SEAL = '#c8322c';
const zhuanWord = s => { if (!s) return null; const w = ZHUAN_WORDS.find(([, k]) => k === s); return w ? w[0] : null; };
const zhuanNext = s => ZHUAN_WORDS.filter(([, k]) => s != null && k.length > s.length && k.startsWith(s)).map(([w, k]) => [w, k[s.length]]);
function drawZhuanCue(c, f) {
  const m = f.move, word = f.sealWord, point = f.sealPoint;
  if (!m.stroke && m.slot !== 'ZHIDE' && !point) return;
  c.save(); c.globalAlpha = .6 + .3 * f.mt / m.startup;
  c.strokeStyle = ZHUAN_PAPER; c.fillStyle = ZHUAN_SEAL; c.lineWidth = 2;
  if (point) {
    if (word === '三') {
      for (const dz of [-50, 0, 50]) {
        const y = gy(point.z + dz), from = point.x + f.face * 50;
        line(c, [from, y], [from + f.face * 108, y]);
      }
    } else {
      const [width, depth] = ZHUAN_SEAL_AREA[word];
      const x = point.x + (word === '川' ? point.dir * 170 : 0), y = gy(point.z - depth);
      const height = Math.max(4, gy(point.z + depth) - y);
      c.strokeRect(x - width, y, width * 2, height);
      njText(c, word, x, y - 6, 21, ZHUAN_PAPER);
    }
  } else {
    const x = f.x + f.face * 54, y = f.y - 106 * f.ch.scale;
    c.translate(x, y); c.scale(f.face, 1); c.beginPath();
    if (m.slot === 'ZHIDE') { c.moveTo(14, -11); c.lineTo(3, 0); c.lineTo(14, 11); c.moveTo(4, 0); c.lineTo(-18, 0); }
    else if (m.stroke === 'h') { c.moveTo(-12, 0); c.lineTo(20, 0); }
    else if (m.stroke === 's') { c.moveTo(2, -20); c.lineTo(2, 13); }
    else if (m.stroke === 'p') { c.moveTo(13, -14); c.quadraticCurveTo(4, 3, -12, 11); }
    else if (m.stroke === 'n') { c.moveTo(-10, -13); c.quadraticCurveTo(4, 8, 19, 11); }
    else { c.moveTo(-4, -6); c.lineTo(4, 5); }
    c.stroke();
  }
  c.restore();
}
function zhuanHint(f, text) { if (isHuman(f) && f.denyT < G.frame) { f.denyT = G.frame + 30; pop(text, f.x, f.y - 240, MUTE, 19); } }
/* 写一笔 */
function zhuanStroke(f, code) {
  let s = (f.strokes || '') + code;
  if (!ZHUAN_WORDS.some(([, k]) => k.startsWith(s))) s = code;   // 接不上任何字：从这一笔重新写
  f.strokes = s; f.inkT = CFG.ZHUAN_DRY;
  const w = zhuanWord(s);
  if (w && !G.demo && isHuman(f)) pop(`「${w}」写成了`, f.x, f.y - 286 * f.ch.scale, ZHUAN_SEAL, 22, FB, 34);
}
function zhuanClear(f, text) {
  const hadInk = !!f.strokes;
  f.strokes = ''; f.inkT = 0; f.hideUsed = false;
  if (hadInk && text && !G.demo) pop(text, f.x, f.y - 250, MUTE, 20, FB, 34);
}
function zhuanLight(f) {
  return f.strokes === 'h' ? 'L2' : f.strokes === 'hh' ? 'L3' : 'L';
}
function zhuanSettleStroke(f) {
  if (!f.ch.scribe) return;
  const move = f.pendingStroke;
  f.pendingStroke = null;
  if (G.rs !== 'RS_FIGHT' || f.chainedBy) { zhuanClear(f, '断笔'); f.sealWord = f.sealPoint = null; return; }
  if (move && f.state === 'ST_ATTACK' && f.move === move) zhuanStroke(f, move.stroke);
  if (f.state !== 'ST_ATTACK' || f.move?.slot !== 'ZS') f.sealWord = f.sealPoint = null;
}
/* 专属键：落款 */
function zhuanSig(f) {
  if (f.cd.Z > 0) { zhuanHint(f, `落款冷却 ${(f.cd.Z / 60).toFixed(1)} 秒`); return false; }
  if (!f.strokes) { zhuanHint(f, '先写笔画：轻 横 · 重 竖 · 特 撇 · 前特 捺 · 后特 点'); return false; }
  if (!f.grounded) return false;
  const w = zhuanWord(f.strokes);
  if (w) {
    if (!f.startMove('ZS')) return false;
    f.sealWord = w; f.sealPoint = zhuanSealTarget(f, G.f[1 - f.idx], w);
    return true;
  }
  return f.startMove('ZB');
}
const ZHUAN_HIT = {
  '十': HITM('MV_ZHUAN_SHI', '十', 50, 20, 16, 9, { lift: 22, cpush: 4 }),
  '三': HITM('MV_ZHUAN_SAN', '三', 28, 14, 10, 6, { cpush: 6 }),
  '大': HITM('MV_ZHUAN_DA', '大', 76, 28, 24, 12, { lift: 30, cpush: 6 }),
  '川': HITM('MV_ZHUAN_CHUAN', '川', 30, 14, 10, 6, { cpush: -4 }),
  '火': HITM('MV_ZHUAN_HUO', '火', 12, 6, 0, 2, { cpush: 0 }),
};
for (const k in ZHUAN_HIT) Object.assign(ZHUAN_HIT[k], { cid: 'CH_ZHUAN', slot: 'ZS', near: true });   // near：字落在对手脚下，不吃「远距离命中硬直加成」（v7.0 平衡：原来远处一个「大」就能接满连段）
function zhuanSealTarget(f, op, word) {
  const dir = Math.sign(op.x - f.x) || f.face;
  if (word === '三') return { x: f.x, z: op.z };
  if (word === '木') return { x: clamp((f.x + op.x) / 2, CFG.WALL_L + 60, CFG.WALL_R - 60), z: (f.z + op.z) / 2 };
  if (word === '人') return { x: clamp(op.x + dir * 105 * f.ch.scale, CFG.WALL_L + 30, CFG.WALL_R - 30), z: op.z, dir };
  return { x: op.x, z: op.z, dir: -dir };
}
/* 字成真：读落款前摇时锁定的坐标 */
function zhuanCast(f, w, point) {
  const op = G.f[1 - f.idx], F = f.face, s = f.ch.scale;
  zhuanClear(f); f.cd.Z = CFG.ZHUAN_SEAL_CD; f.stats.words = (f.stats.words || 0) + 1;
  const b = { id: 'SK', owner: f, cast: f.serial, cid: f.ch.id, face: F, t: 0, alpha: 1 }, lock = op.chainedBy === f;
  const {x, z, dir} = point;
  if (w === '十' || w === '大') {
    const big = w === '大', delay = lock ? (big ? 10 : 6) : big ? 22 : 12;
    G.ents.push({ ...b, sk: 'word', w, x, z, y: gy(z), r: ZHUAN_SEAL_AREA[w][0], rz: ZHUAN_SEAL_AREA[w][1], delay, life: delay + 18, under: true, hm: ZHUAN_HIT[w] });
  } else if (w === '三') {
    for (const dz of [-50, 0, 50]) { const lane = clamp(z + dz, 0, CFG.Z_MAX); G.ents.push({ ...b, sk: 'proj', word: '三', x: x + F * 50 * s, z: lane, hy: 22, y: gy(lane) - 22, vx: F * 17, vh: 0, w: 54, life: 30, ground: true, back: 0, hm: ZHUAN_HIT['三'] }); }
  } else if (w === '人') zhuanStride(f, point);
  else if (w === '川') G.ents.push({ ...b, sk: 'word', w, x, z, y: gy(z), dir, len: 340, life: 130, under: true, hm: ZHUAN_HIT['川'] });
  else if (w === '火') G.ents.push({ ...b, sk: 'zone', zk: 'burn', word: '火', x, z, y: gy(z), r: 115, life: 200, under: true, hm: ZHUAN_HIT['火'] });
  else if (w === '木') {
    (G.pillars || (G.pillars = [])).push({ x, z, rx: 26, rz: 20, tree: true, by: f.idx, t: 0, life: CFG.ZHUAN_TREE_LIFE });
    if (!G.demo) { dust(x, 12, gy(z)); shake(6); SFX.play('crush'); }
  }
  if (!G.demo) { P_ADD({ k: 'zGlyph', x: f.x, y: f.y - 300 * s, ch: w, size: 96, life: 34, max: 34, vy: -.6 }); SFX.play('chime'); shake(3); }
  emit('EV_MECH', { who: f.idx, text: '落笔成字 · ' + w });
}
/* 人：两步跨到对手身后 */
function zhuanStride(f, point) {
  const {x: tx, z, dir} = point, from = f.x;
  f.x = tx; setZ(f, z); f.inv = Math.max(f.inv, 14); f.face = -dir;
  if (!G.demo) {
    P_ADD({ k: 'zStroke', x: from, y: gy(f.z) - 60, ang: dir > 0 ? 2.2 : .94, len: 120, w: 20, life: 20, max: 20 });
    P_ADD({ k: 'zStroke', x: tx, y: gy(f.z) - 60, ang: dir > 0 ? .9 : 2.24, len: 130, w: 22, life: 20, max: 20 });
    dust(tx, 6, gy(f.z));
  }
}
{ const SS = skSpawn; skSpawn = function (f, m) {
  if (m.sk && m.sk.type === 'seal') { if (f.sealWord && f.sealPoint) zhuanCast(f, f.sealWord, f.sealPoint); f.sealWord = f.sealPoint = null; return; }
  if (m.sk && m.sk.type === 'dot') { if (!G.demo) P_ADD({ k: 'zDot', x: f.x + f.face * 70 * f.ch.scale, y: f.y - 120 * f.ch.scale, r: 12, life: 30, max: 30 }); return; }
  SS(f, m);
  if (m.id === 'MV_ZHUAN_ZB') { zhuanClear(f); f.cd.Z = CFG.ZHUAN_BLOB_CD; }
}; }
/* 十 / 大：字影落下来；川：一条往篆那边流的河 */
function zhuanWordUpd(e, f, op) {
  const can = op.state !== 'ST_KO' && op.inv <= 0 && !f.chainedBy && !(op.chainedBy && op.chainedBy !== f) && G.rs === 'RS_FIGHT';
  if (e.w === '十' || e.w === '大') {
    if (e.t === e.delay) {
      if (!G.demo) { const big = e.w === '大'; P_ADD({ k: 'zGlyph', x: e.x, y: e.y - 90, ch: e.w, size: big ? 240 : 150, life: 22, max: 22, vy: 0, stamp: true }); for (let i = 0; i < (big ? 18 : 10); i++) P_ADD({ k: 'drop', x: e.x + rand(-e.r, e.r), y: e.y - rand(10, 60), vx: rand(-4, 4), vy: -rand(2, 7), g: .4, life: 28, max: 28, col: ZHUAN_INK, sz: rand(3, 6) }); shake(big ? 12 : 7); SFX.play('crush'); }
      if (can && skInside(op, e, e.r, e.rz)) skHitE(f, op, e.hm, e);
    }
    return;
  }
  if (e.w === '川') {
    const x0 = Math.min(e.x, e.x + e.dir * e.len) - 40, x1 = Math.max(e.x, e.x + e.dir * e.len) + 40, inside = op.x > x0 && op.x < x1 && Math.abs(op.z - e.z) < 60;
    if (can && inside && !op.chainedBy && op.grounded && e.t < e.life - 12 && (f.x - op.x) * e.dir > 70) op.x += e.dir * CFG.ZHUAN_RIVER;
    if (e.t === e.life - 12 && can && inside) skHitE(f, op, e.hm, e);
    if (!G.demo && G.frame % 3 === 0) P_ADD({ k: 'drop', x: lerp(e.x, e.x + e.dir * e.len, rand(0, 1)), y: gy(e.z) - rand(2, 14), vx: e.dir * rand(2, 4), vy: -rand(0, 1.5), g: .1, life: 18, max: 18, col: 'rgba(40,52,70,.8)', sz: rand(2, 4) });
  }
}
{ const U = skUpd; skUpd = function (e, f, op) { if (e.sk === 'word') return zhuanWordUpd(e, f, op); return U(e, f, op); }; }
function zhuanTick(f, op) {
  if (!f.ch.scribe) return;
  if (G.rs !== 'RS_FIGHT') { zhuanClear(f); if (G.pillars && G.pillars.some(p => p.tree && p.by === f.idx)) G.pillars = G.pillars.filter(p => !(p.tree && p.by === f.idx)); return; }
  if (f.chainedBy && f.strokes) zhuanClear(f, '笔断了');
  if (f.inkT > 0 && --f.inkT === 0) zhuanClear(f, isHuman(f) ? '墨干了' : null);
  if (G.pillars) for (const p of G.pillars) if (p.tree && p.by === f.idx && ++p.t >= p.life) { p.gone = true; if (!G.demo) { P_ADD({ k: 'zGlyph', x: p.x, y: gy(p.z) - 140, ch: '木', size: 90, life: 20, max: 20, vy: -1 }); dust(p.x, 8, gy(p.z)); } }
  if (G.pillars && G.pillars.some(p => p.gone)) G.pillars = G.pillars.filter(p => !p.gone);
}
{ const V = v4Tick; v4Tick = function (f, op) { V(f, op); zhuanTick(f, op); }; }

/* 电脑：按距离挑一个字照笔顺写，写成就落款；被打断就重来 */
const ZHUAN_AI_KEY = { h: [0, 'l'], s: [0, 'h'], p: [0, 's'], n: [1, 's'], d: [-1, 's'] };
const ZHUAN_SLOT = { p: 'S', n: 'FS', d: 'BS' };
function aiZhuan(ai, me, op, dist, tw, aw) {
  const P = ai.P, R = Math.random(), free = ['ST_IDLE', 'ST_WALK'].includes(me.state);
  if (G.rs !== 'RS_FIGHT' || me.chainedBy) { ai.zPlan = null; return null; }
  if (me.chain) {   // 自己的连段里交给通用连段逻辑（轻 / 重 / 技能本来就是笔画）；正好写成字时偶尔落款——每段连段只掷一次（每帧掷几乎必落款，一连段一个「十」）
    if (ai.sealChain !== me.chain) { ai.sealChain = me.chain; ai.sealOK = Math.random() < .2 + .25 * P.smart; }
    const w0 = zhuanWord(me.strokes || '');
    return w0 && ai.sealOK && !(me.cd.Z > 0) ? (ai.sealOK = false, { held: {}, pressed: { sig: true } }) : null;
  }
  if (!free) return null;
  if (me.strokes && !zhuanWord(me.strokes) && dist < 110 && op.state === 'ST_ATTACK' && R < .14 * P.smart)
    return { held: { [aw]: true }, pressed: { l: true } };
  if (op.state === 'ST_ATTACK' && op.move && op.move.dmg && dist < 280) return null;   // 对手在出招：交给通用的闪避 / 拆招，别埋头写字
  const s = me.strokes || '', w = zhuanWord(s);
  if (w && !(me.cd.Z > 0) && (!ai.zPlan || ai.zPlan === s || R < .2)) { ai.zPlan = null; return { held: {}, pressed: { sig: true } }; }
  if (!ai.zPlan) {
    if (R > .03 + .05 * P.smart) return null;
    const opts = dist > 380 ? ['川', '火', '三'] : dist > 210 ? ['十', '大', '三', '川', '木'] : ['人', '十', '大'];
    ai.zPlan = ZHUAN_CODE[opts[Math.floor(Math.random() * opts.length)]];
  }
  const prog = ai.zPlan.startsWith(s) ? s.length : 0;
  if (prog >= ai.zPlan.length) { ai.zPlan = null; return null; }
  if (ai.zT > 0) { ai.zT--; return null; }   // 写字的节奏：两笔之间停一停。v7.0 平衡：停 14～32 帧时篆在中距离不停出笔，对手一走近就吃反击（电脑对打 66%）；放到 34～52 帧后约 52%
  const code = ai.zPlan[prog], [d, key] = ZHUAN_AI_KEY[code], slot = ZHUAN_SLOT[code];
  if (slot && me.cd[slot] > 0) { if (me.cd[slot] > 50) ai.zPlan = null; return null; }
  ai.zT = randi(34, 52) - Math.round(8 * P.smart);
  return { held: d > 0 ? { [tw]: true } : d < 0 ? { [aw]: true } : {}, pressed: { [key]: true } };
}

/* ---- 篆的姿势（巨笔：前手握笔，后手背在身后；落款时后手拍出印章） ---- */
Object.assign(POSES, {
  zIdle: P_(.04, -.02, .46, .04, -.4, -.1, .75, 1.9, -.5, -1.9),
  zHengW: P_(-.1, 0, .46, 0, -.42, -.12, 2.0, 2.6, -.5, -1.9), zHeng: P_(.3, -.05, .7, .12, -.52, -.22, 1.45, 1.6, -.5, -1.9),
  zHeng2W: P_(.2, 0, .6, .08, -.46, -.16, 1.4, 1.5, -.5, -1.9), zHeng2: P_(.1, -.02, .6, .1, -.5, -.18, 2.3, 2.6, -.5, -1.9),
  zHeng3W: P_(-.05, 0, .5, .02, -.44, -.14, .9, 1.2, -.5, -1.9), zHeng3: P_(.34, -.1, .74, .14, -.56, -.24, 2.1, 2.5, -.4, -1.7),
  zShuW: P_(-.2, -.15, .48, -.05, -.46, -.12, 2.9, 3.2, 2.6, 3.0), zShu: P_(.55, .12, .95, .2, -.66, -.3, 1.2, .9, 1.0, .7),
  zPieW: P_(-.12, -.05, .48, 0, -.44, -.12, 2.6, 3.0, -.5, -1.9), zPie: P_(.36, .02, .76, .14, -.55, -.24, 1.2, .8, -.5, -1.9),
  zNaW: P_(.05, 0, .52, .04, -.44, -.14, 1.6, 2.2, -.5, -1.9), zNa: P_(.6, .15, 1.0, -.2, -.7, -.36, .9, .5, -.5, -1.9),
  zDianW: P_(-.15, 0, .44, 0, -.46, -.12, 1.4, 2.4, -.5, -1.9), zDian: P_(-.3, .05, .4, .1, -.6, -.04, 1.5, 1.6, -.5, -1.9),
  zSealW: P_(-.05, -.05, .48, .02, -.44, -.12, .7, 1.9, 2.5, 3.0), zSeal: P_(.4, -.02, .78, .14, -.58, -.24, .7, 1.9, 1.6, 1.55),
  zFinW: P_(-.2, -.2, .52, -.05, -.5, -.15, 3.0, 3.3, 2.4, 2.9), zFin: P_(.55, .1, .95, .18, -.7, -.3, 1.3, 1.0, 1.5, 1.4),
});
{ const c = CHAR.CH_ZHUAN, m = c.moves;
  c.poseSet = { ...POSES, idle: POSES.zIdle, guard: POSES.zIdle };
  Object.assign(m.S, { wpose: 'zPieW' }); Object.assign(m.FS, { wpose: 'zNaW' }); Object.assign(m.BS, { wpose: 'zDianW' });
  m.ZHIDE.wpose = 'zDianW';
  Object.assign(m.ZS, { wpose: 'zSealW' }); Object.assign(m.ZB, { wpose: 'zSealW' }); m.FIN.wpose = 'zFinW';
  m.L.gap = 3; m.L2.gap = 4; }

/* ---- 篆的画面 ---- */
function zhuanBrush(c, e, h, s, white, wet) {   // 如椽巨笔：笔杆顺着前臂，笔头蘸墨
  c.save(); c.translate(h[0], h[1]); c.rotate(wpAng(e, h)); c.lineCap = 'round';
  c.strokeStyle = INK; c.lineWidth = 7 * s; line(c, [-26 * s, 0], [52 * s, 0]);
  c.strokeStyle = white ? '#fff' : '#7a5232'; c.lineWidth = 4.2 * s; line(c, [-25 * s, 0], [51 * s, 0]);
  if (!white) { c.strokeStyle = '#c9a24a'; c.lineWidth = 4.6 * s; line(c, [44 * s, 0], [48 * s, 0]); c.fillStyle = ZHUAN_SEAL; c.fillRect(-30 * s, -2 * s, 5 * s, 4 * s); }
  c.fillStyle = white ? '#fff' : '#e7dfcb'; c.strokeStyle = INK; c.lineWidth = 2.4 * s;   // 笔头：根部是白毫，尖上蘸着墨
  c.beginPath(); c.moveTo(50 * s, -6 * s); c.quadraticCurveTo(70 * s, -8 * s, 84 * s, 0); c.quadraticCurveTo(70 * s, 8 * s, 50 * s, 6 * s); c.closePath(); c.fill(); c.stroke();
  if (!white) { c.fillStyle = ZHUAN_INK; c.beginPath(); c.moveTo(62 * s, -6 * s); c.quadraticCurveTo(74 * s, -6 * s, 84 * s, 0); c.quadraticCurveTo(74 * s, 6 * s, 62 * s, 6 * s); c.closePath(); c.fill(); }
  if (wet && !white) { c.fillStyle = 'rgba(22,22,28,.85)'; c.beginPath(); c.arc(86 * s, 3 * s, 3 * s, 0, 7); c.fill(); }
  c.restore();
}
function zhuanSealProp(c, h, s, white) {   // 落款时后手拍出的印章
  c.save(); c.translate(h[0], h[1]);
  c.fillStyle = white ? '#fff' : '#8c5a3a'; c.strokeStyle = INK; c.lineWidth = 2.4 * s; c.fillRect(-7 * s, -14 * s, 14 * s, 18 * s); c.strokeRect(-7 * s, -14 * s, 14 * s, 18 * s);
  if (!white) { c.fillStyle = ZHUAN_SEAL; c.fillRect(-9 * s, 4 * s, 18 * s, 8 * s); }
  c.restore();
}
SK_PROP.CH_ZHUAN = (c, f, k, s, front, white) => {
  const m = f.state === 'ST_ATTACK' && f.move;
  if (front) zhuanBrush(c, k.fe, k.fh, s, white, !!(m && m.stroke));
  else if (m && (m.id === 'MV_ZHUAN_ZS' || m.id === 'MV_ZHUAN_ZB')) zhuanSealProp(c, k.bh, s, white);
};
SK.CH_ZHUAN = { ghost: '#2e2f38',
  tick(f, m, sl, t, act, first) {   // 笔走过的地方留下墨迹：横、竖各是一笔
    const [hx, hy] = skAt(f), F = f.face, s = f.ch.scale;
    if (act && t % 2 === 0) P_ADD({ k: 'drop', x: hx, y: hy, vx: F * rand(1, 4), vy: rand(-2, 1), g: .3, life: 16, max: 16, col: ZHUAN_INK, sz: rand(2, 4) });
    if (!first) return;
    if (sl === 'ZHIDE') {
      P_ADD({ k: 'zStroke', x: hx, y: hy, ang: F > 0 ? Math.PI : 0, len: 63 * s, w: 11 * s, life: 13, max: 13 });
    } else if (sl === 'L' || sl === 'L2' || sl === 'L3') {
      const tip = sl === 'L3', reverse = sl === 'L2';
      P_ADD({ k: 'zStroke', x: f.x + F * 80 * s, y: hy + (reverse ? 11 : tip ? -14 : 0),
        ang: (F > 0 ? 0 : Math.PI) + (tip ? -.28 * F : reverse ? Math.PI : 0),
        len: (reverse ? 160 : tip ? 145 : 125) * s, w: (tip ? 23 : 16) * s, life: 18, max: 18 });
    }
    else if (sl === 'H') { P_ADD({ k: 'zStroke', x: f.x + F * 92 * s, y: f.y - 130 * s, ang: Math.PI / 2, len: 190 * s, w: 22 * s, life: 22, max: 22 }); dust(f.x + F * 90, 6, gy(f.z)); shake(4); }
  },
  hit(a, x, y, pw, sl) { for (let i = 0; i < 6; i++) P_ADD({ k: 'drop', x, y, vx: rand(-5, 5), vy: -rand(1, 6), g: .4, life: 22, max: 22, col: ZHUAN_INK, sz: rand(2, 5) }); if (sl === 'H' || sl === 'L3') P_ADD({ k: 'zDot', x, y, r: 16, life: 20, max: 20 }); } };
NJ_CAST.CH_ZHUAN = (f, hx, hy) => { for (let i = 0; i < 8; i++) P_ADD({ k: 'drop', x: hx, y: hy, vx: f.face * rand(1, 6), vy: -rand(1, 5), g: .3, life: 20, max: 20, col: ZHUAN_INK, sz: rand(2, 5) }); };
CH_FX.CH_ZHUAN = 'shadow';
/* 粒子：一笔墨（两头尖、中间粗，边上飞白）/ 一点墨 / 一个字（落款的印框） */
PDRAW.zStroke = (c, p, a) => {
  const L = p.len * (.6 + (1 - a) * .4), w = p.w * (.5 + a * .5);
  c.save(); c.translate(p.x, p.y); c.rotate(p.ang); c.globalAlpha *= Math.min(1, a * 1.6);
  c.fillStyle = ZHUAN_INK; c.beginPath(); c.moveTo(-L / 2, 0); c.quadraticCurveTo(-L / 4, -w * .7, L / 3, -w * .45); c.quadraticCurveTo(L / 2 + w * .3, 0, L / 3, w * .5); c.quadraticCurveTo(-L / 4, w * .6, -L / 2, 0); c.fill();
  c.strokeStyle = 'rgba(239,230,210,.55)'; c.lineWidth = 1.4; for (let i = -1; i <= 1; i += 2) { c.beginPath(); c.moveTo(-L / 6, i * w * .18); c.lineTo(L / 3, i * w * .14); c.stroke(); }   // 飞白
  c.restore();
};
PDRAW.zDot = (c, p, a) => { c.save(); c.globalAlpha *= Math.min(1, a * 1.5); c.fillStyle = ZHUAN_INK; c.beginPath(); c.ellipse(p.x, p.y, p.r * (1.2 - a * .2), p.r * .8, -.5, 0, 7); c.fill(); c.restore(); };
PDRAW.zGlyph = (c, p, a) => {
  const k = p.stamp ? 1 + (1 - a) * .15 : 1; c.save(); c.globalAlpha *= Math.min(1, a * 1.8); c.translate(p.x, p.y); c.scale(k, k);
  const r = p.size * .62; c.fillStyle = 'rgba(239,230,210,.82)'; c.fillRect(-r, -r, r * 2, r * 2);
  c.strokeStyle = ZHUAN_SEAL; c.lineWidth = Math.max(3, p.size * .05); c.strokeRect(-r, -r, r * 2, r * 2);
  c.font = `400 ${p.size}px ${FB}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = ZHUAN_INK; c.fillText(p.ch, 0, p.size * .04);
  c.restore();
};
const zhuanUn = (e, x, y) => { const k = zs(e.z ?? CFG.Z_MAX / 2), gz = gy(e.z ?? CFG.Z_MAX / 2); return [e.x + (x - e.x) / k, gz + (y - gz) / k]; };
NJ_DRAW.CH_ZHUAN = {
  proj(c, e, A, t) {   // 掠（墨刃）/ 磔（墨浪）/ 三（三道横）/ 墨团
    const F = Math.sign(e.vx) || e.face; c.globalAlpha = A;
    c.save(); c.translate(e.x, e.ground ? gy(e.z) - 12 : e.y); c.scale(F, 1);
    if (e.ground) {   // 贴地一笔：头粗尾细
      const L = e.word ? 150 : 110, w = e.word ? 16 : 22;
      c.fillStyle = ZHUAN_INK; c.beginPath(); c.moveTo(-L, 0); c.quadraticCurveTo(-L / 2, -w * .6, 0, -w * .8); c.quadraticCurveTo(w * .6, 0, 0, w * .4); c.quadraticCurveTo(-L / 2, w * .2, -L, 0); c.fill();
      if (!e.word) { c.fillStyle = 'rgba(22,22,28,.55)'; c.beginPath(); c.ellipse(-L * .2, -w * 1.1, 10, 6, 0, 0, 7); c.fill(); }
    } else if (e.hm && e.hm.id === 'MV_ZHUAN_ZB') { c.fillStyle = ZHUAN_INK; c.beginPath(); c.ellipse(0, 0, 16 + Math.sin(t * .8) * 2, 12, 0, 0, 7); c.fill(); }
    else {   // 撇：一道往前下甩的弯刃
      c.fillStyle = ZHUAN_INK; c.beginPath(); c.moveTo(-60, -34); c.quadraticCurveTo(-10, -20, 18, 22); c.quadraticCurveTo(-4, 4, -60, -34); c.fill();
      c.strokeStyle = 'rgba(239,230,210,.5)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-44, -26); c.quadraticCurveTo(-12, -12, 6, 14); c.stroke();
    }
    c.restore();
  },
  word(c, e, A, t) {   // 字影：十 / 大 先在地上投下影子，越来越深，落下的瞬间是一个大字（PDRAW.zGlyph）；川：地上一条墨河
    const G0 = gy(e.z);
    if (e.w === '川') {
      const k = Math.min(1, t / 8) * Math.min(1, (e.life - t) / 12), x1 = e.x + e.dir * e.len;
      c.globalAlpha = A * k * .85; c.fillStyle = 'rgba(30,38,52,.55)'; c.beginPath(); c.ellipse((e.x + x1) / 2, G0, e.len / 2 + 30, 26, 0, 0, 7); c.fill();
      c.strokeStyle = ZHUAN_INK; c.lineWidth = 6; c.lineCap = 'round';
      for (let i = 0; i < 3; i++) { const yy = G0 - 14 + i * 14, off = (t * 4 * e.dir) % 60; c.beginPath(); for (let j = 0; j <= 12; j++) { const x = lerp(e.x, x1, j / 12) + off * 0; c.lineTo(x, yy + Math.sin(j * 1.3 + t * .3 * e.dir + i) * 4); } c.stroke(); }
      c.globalAlpha = A * k; njText(c, '川', e.x, G0 - 40, 44, ZHUAN_SEAL);
      return;
    }
    if (t >= e.delay) return;
    const u = t / e.delay, r = e.r * (1.3 - u * .3);
    c.globalAlpha = A * (.25 + u * .6); c.fillStyle = 'rgba(22,22,28,.6)'; c.beginPath(); c.ellipse(e.x, G0, r, r * .3, 0, 0, 7); c.fill();
    c.globalAlpha = A * u; njText(c, e.w, e.x, G0 - 300 + u * 200, e.w === '大' ? 120 : 80, ZHUAN_INK);
  },
  burn(c, e, A, t) {   // 火：地上烧着一个「火」字
    const k = Math.min(1, t / 8) * Math.min(1, (e.life - t) / 16), G0 = gy(e.z);
    c.globalAlpha = A * k * .7; c.fillStyle = 'rgba(200,50,44,.35)'; c.beginPath(); c.ellipse(e.x, G0, e.r, e.r * .3, 0, 0, 7); c.fill();
    c.globalAlpha = A * k; c.save(); c.translate(e.x, G0 - 6); c.scale(1, .45); njText(c, '火', 0, 30, 120, ZHUAN_SEAL); c.restore();
  },
};
/* 木：两人中间长出的一棵树（G.pillars 里 tree，drawPillar 里分派） */
/* 一笔：沿二次曲线取点，按宽度做出起笔顿、收笔尖的笔画；u < 1 时只写到一半（长出来的动画） */
function zhuanInkStroke(c, x0, y0, cx, cy, x1, y1, w0, w1, u, col) {
  const n = 14, m = Math.max(1, Math.round(n * u)), L = [], R = [];
  for (let i = 0; i <= m; i++) {
    const t = i / n, a = 1 - t, x = a * a * x0 + 2 * a * t * cx + t * t * x1, y = a * a * y0 + 2 * a * t * cy + t * t * y1;
    const dx = 2 * a * (cx - x0) + 2 * t * (x1 - cx), dy = 2 * a * (cy - y0) + 2 * t * (y1 - cy), d = Math.hypot(dx, dy) || 1;
    const w = (w0 + (w1 - w0) * t) * (t < .12 ? 1.25 - t * 2 : 1) / 2;   // 起笔一顿
    L.push([x - dy / d * w, y + dx / d * w]); R.push([x + dy / d * w, y - dx / d * w]);
  }
  c.fillStyle = col; c.beginPath(); c.moveTo(L[0][0], L[0][1]); for (const q of L) c.lineTo(q[0], q[1]); for (let i = R.length - 1; i >= 0; i--) c.lineTo(R[i][0], R[i][1]); c.closePath(); c.fill();
}
/* 篆写的「木」：横是枝、竖是干、撇捺是根，按笔顺一笔一笔长出来；顶上一团墨叶，脚下一方小印；纸色描边让墨字在暗场景里看得出来 */
function drawZhuanTree(c, p) {
  const g = gy(p.z), k = zs(p.z), X = p.x, left = 1 - p.t / p.life, H = 250 * k, gr = Math.min(1, p.t / 16);
  const seg = i => clamp(gr * 4 - i, 0, 1), fade = Math.min(1, (p.life - p.t) / 12);
  const S = [   // [x0,y0, cx,cy, x1,y1, 起笔宽, 收笔宽]：横 竖 撇 捺
    [X - 74 * k, g - H * .7, X, g - H * .74, X + 78 * k, g - H * .76, 15 * k, 10 * k],
    [X, g - H, X - 3 * k, g - H * .5, X + 2 * k, g, 24 * k, 30 * k],
    [X - 4 * k, g - H * .62, X - 30 * k, g - H * .3, X - 92 * k, g - H * .1, 16 * k, 3 * k],
    [X + 4 * k, g - H * .62, X + 34 * k, g - H * .26, X + 100 * k, g - H * .08, 8 * k, 24 * k]];
  c.save(); c.globalAlpha = fade;
  c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(X, g + 4, 70 * k, 13 * k, 0, 0, 7); c.fill();
  S.forEach((s, i) => { const u = seg(i); if (u > 0) zhuanInkStroke(c, s[0], s[1], s[2], s[3], s[4], s[5], s[6] + 8 * k, s[7] + 8 * k, u, 'rgba(239,230,210,.32)'); });   // 纸色晕边
  S.forEach((s, i) => { const u = seg(i); if (u > 0) zhuanInkStroke(c, s[0], s[1], s[2], s[3], s[4], s[5], s[6], s[7], u, ZHUAN_INK); });
  if (gr >= 1) {
    c.strokeStyle = 'rgba(239,230,210,.4)'; c.lineWidth = 1.5 * k;   // 竖笔里的飞白
    for (const o of [-6, 1, 7]) line(c, [X + o * k, g - H * .55], [X + (o * .8) * k, g - H * .2]);
    c.fillStyle = 'rgba(22,22,28,.88)';   // 墨叶：位置固定，不抖
    for (const [dx, dy, r] of [[-30, -1.02, 22], [8, -1.08, 26], [40, -.98, 20], [-52, -.86, 16], [62, -.84, 17], [-12, -.92, 18], [26, -.9, 15]]) { c.beginPath(); c.ellipse(X + dx * k, g + H * dy, r * k, r * .72 * k, dx * .01, 0, 7); c.fill(); }
    c.fillStyle = ZHUAN_SEAL; c.fillRect(X + 22 * k, g - 26 * k, 16 * k, 16 * k);   // 脚下小印
    c.strokeStyle = 'rgba(239,230,210,.85)'; c.lineWidth = 1.2 * k; c.strokeRect(X + 24.5 * k, g - 23.5 * k, 11 * k, 11 * k);
  }
  c.fillStyle = 'rgba(239,230,210,.9)'; c.fillRect(X - 40 * k, g - H * 1.18 - 8 * k, 80 * k, 6 * k);   // 还能站多久
  c.fillStyle = ZHUAN_SEAL; c.fillRect(X - 40 * k, g - H * 1.18 - 8 * k, 80 * k * left, 6 * k);
  c.restore();
}
NJ_ULT.CH_ZHUAN = (c, q, t, X, cy, G0) => {   // 永字八法：八笔一笔一笔写出一个「永」，最后落印
  if (t < 4) return;
  const out = clamp((q.dur - t) / 10, 0, 1), names = ['侧', '勒', '努', '趯', '策', '掠', '啄', '磔'];
  c.globalAlpha = out * .9; c.fillStyle = 'rgba(239,230,210,.85)'; c.fillRect(X - 170, cy - 190, 340, 340);
  c.strokeStyle = 'rgba(200,50,44,.5)'; c.lineWidth = 2; c.setLineDash([8, 8]); line(c, [X - 170, cy - 20], [X + 170, cy - 20]); line(c, [X, cy - 190], [X, cy + 150]); line(c, [X - 170, cy - 190], [X + 170, cy + 150]); line(c, [X + 170, cy - 190], [X - 170, cy + 150]); c.setLineDash([]);
  if (q.ink && t < 23) njText(c, [...q.ink].map(code => ZHUAN_STROKE[code]).join(' · '), X, cy - 125, 24, ZHUAN_SEAL);
  const n = clamp(Math.floor((t - 4) / 5), 0, 8);
  for (let i = 0; i < n; i++) { const a = i / 8 * Math.PI * 2 - Math.PI / 2; njText(c, names[i], X + Math.cos(a) * 230, cy - 20 + Math.sin(a) * 200, 28, i === n - 1 ? ZHUAN_SEAL : ZHUAN_INK); }
  c.globalAlpha = out * clamp((t - 8) / 30, 0, 1); njText(c, '永', X, cy + 70, 260, ZHUAN_INK);
  if (t >= 48) { const v = Math.min(1, (t - 48) / 8); c.globalAlpha = out; c.fillStyle = ZHUAN_SEAL; c.fillRect(X + 110, cy + 60, 60 * v, 60 * v); njText(c, '篆', X + 140, cy + 104, 44 * v + 1, ZHUAN_PAPER); }
  c.globalAlpha = 1;
};
for (const [id, from] of [['MECH_SCRIPT', 'MECH_BELL'], ['MV_ZHUAN_ZS', 'MV_LING_BS'], ['MV_ZHUAN_ZB', 'MV_LING_S'], ['MV_ZHUAN_S', 'MV_YING_S'], ['MV_ZHUAN_FS', 'MV_YUE_FS'], ['MV_ZHUAN_BS', 'MV_LING_S']]) if (ICONS[from]) ICONS[id] = { ...ICONS[from], fam: 'CH_ZHUAN' };
