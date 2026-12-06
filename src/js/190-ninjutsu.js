/* ---------- 忍术化（v1.3）：结印 · 术名 · 遁术演出 · 奥义演出 · 替身术 ----------
   参照《火影忍者手游》的表现方式：
   · 出招前结印（双手合在胸前，手上亮起印纹），出手时在头顶亮出术名（「火遁 · 炎龙弹」）；
   · 技能做成大幅度的遁术：火龙、巨浪、岩枪阵、巨型回旋镖、封印阵、雷云……；
   · 终结技改称「奥义」：命中后全屏演出——双方定格、世界压暗、上下黑边、角色专属的奥义画面；
   · （v3.0 起破链改为拆招，见 tryBreak / chaiLive / doBreak）
   画面里的随机只用 rand()；奥义定格的帧数、替身落点都是确定的，联机双方一致。 */
const NJ_EL = {
  CH_JIN: { k: '火', c1: '#ffd36e', c2: '#ff7a2a', glow: 'rgba(255,140,50,' },
  CH_LAN: { k: '水', c1: '#dff3ef', c2: '#3fb4b8', glow: 'rgba(80,200,210,' },
  CH_YUE: { k: '土', c1: '#e8d3a6', c2: '#8a6b3f', glow: 'rgba(210,170,100,' },
  CH_YING: { k: '影', c1: '#c9d3f2', c2: '#4a6290', glow: 'rgba(120,140,220,' },
  CH_LING: { k: '音', c1: '#ffe9a8', c2: '#3a9a6a', glow: 'rgba(232,196,90,' },
  CH_SHUANG: { k: '冰', c1: '#f2fcff', c2: '#7fd0f0', glow: 'rgba(170,230,255,' },
  CH_LEI: { k: '雷', c1: '#fff6c4', c2: '#b48cff', glow: 'rgba(200,170,255,' },
};
/* [短名, 术名, 说明, 判定调整] */
const NJ_META = {
  CH_JIN: {
    S: ['炎龙弹', '火遁 · 炎龙弹', '结印吐出一条火龙，越飞越大；命中就起手（连段中也能接）', { w: 36 }],
    FS: ['焰影突', '火遁 · 焰影突', '化作一道火影猛撞上去，身后留下火路：踩在上面持续灼烧'],
    BS: ['焚天火旋', '火遁 · 焚天火旋', '身周卷起一道冲天火旋，前后贴身的对手都会被卷进去'],
    FIN: ['红莲焚天', '火遁奥义 · 红莲焚天'],
  },
  CH_LAN: {
    S: ['卷流', '水遁 · 卷流', '退潮特技：旋身卷剑，把人往身边带（涨潮时换成贴地巨浪「潮涌」）'],
    FS: ['水影瞬身', '水遁 · 水影瞬身', '化作水影瞬身穿过对手，可以绕到对方背后，开头无敌'],
    BS: ['水牢漩', '水遁 · 水牢漩', '在前方凝出一颗水牢，把对手往中间吸，1.5 秒后炸开'],
    FIN: ['苍龙怒涛', '水遁奥义 · 苍龙怒涛'],
  },
  CH_YUE: {
    S: ['岩枪阵', '土遁 · 岩枪阵', '结印拍地，一排岩枪沿地面接连刺出，把对手顶上天（可侧闪；出招前霸体）'],
    FS: ['山崩', '土遁 · 山崩', '岩甲裹身、霸体冲撞，硬吃一下也要撞上去'],
    BS: ['岩铠', '土遁 · 岩铠', '碎岩飞来合成岩铠 5 秒：第一下攻击硬吃不被打断，之后受到的伤害 -20%'],
    FIN: ['千钧岳碑', '土遁奥义 · 千钧岳碑'],
  },
  CH_YING: {
    S: ['回月镖', '影遁 · 回月镖', '掷出一枚巨大的回旋镖，飞出去再飞回来，来回各能打一下', { w: 30 }],
    FS: ['影掠', '影分身 · 掠杀', '两道影分身随本体一起疾冲斩上去'],
    BS: ['退影斩', '影遁 · 退影斩', '边后跃边回斩，脱身顺手带一刀'],
    FIN: ['百影乱舞', '影遁奥义 · 百影乱舞'],
  },
  CH_LING: {
    S: ['震铃', '音遁 · 震铃', '结印摇铃，头顶现出巨铃、震出一圈圈音浪，前后都能打到'],
    FS: ['声刃', '音遁 · 声刃', '弹出一道月牙形的声刃，射程中等、速度快', { w: 32 }],
    BS: ['镇魂铃阵', '封印 · 镇魂铃阵', '在前方画下一座封印阵（同时只能有一座），对手踩到就被光锁捆住、直接起手，持续 6 秒'],
    FIN: ['万籁钟', '音遁奥义 · 万籁钟'],
  },
  CH_SHUANG: {
    S: ['千针', '冰遁 · 千针', '甩出一簇冰针，命中叠寒气；寒气满 5 层时冰封对手', { w: 30 }],
    FS: ['冰棱突', '冰遁 · 冰棱突', '冰棱沿地面一路刺到远处的长距离突刺'],
    BS: ['霜镜域', '冰遁 · 霜镜域', '在前方铺开一片霜域 4 秒：飘雪不止，站在里面的对手不断叠寒气、行动变慢'],
    FIN: ['万里冰封', '冰遁奥义 · 万里冰封'],
  },
  CH_LEI: {
    S: ['落雷', '雷遁 · 落雷', '在对手头顶聚起雷云，约 0.4 秒后降下雷柱——看到地上的标记赶紧走开'],
    FS: ['雷狼奔', '雷遁 · 雷狼奔', '化作一头雷狼冲过对手，开头无敌'],
    BS: ['雷球', '雷遁 · 雷球', '放出一颗缓慢前进的雷球，每 0.4 秒电一下附近的对手'],
    FIN: ['九天雷落', '雷遁奥义 · 九天雷落'],
  },
};
for (const cid in NJ_META) for (const k in NJ_META[cid]) {
  const [name, jn, desc, ex] = NJ_META[cid][k], m = CHAR[cid].moves[k];
  Object.assign(m, { name, jn }); if (desc) m.desc = desc;
  if (m.hit) m.hit.name = name;
  if (ex && ex.w && m.sk) m.sk.w = ex.w;
  if (m.sk || m.finisher) m.wpose = 'sealW';   // 遁术和奥义：先结印
}
POSES.sealW = P_(.02, .05, .45, .05, -.35, -.1, .55, 2.55, .65, 2.45);   // 双手合在胸前

/* ---- 小工具 ---- */
const njText = (c, s, x, y, size, col, align = 'center') => { c.font = `400 ${size}px ${FB}`; c.textAlign = align; c.fillStyle = col; c.fillText(s, x, y); };
function njTongue(c, x, y, s, col) { c.fillStyle = col; c.beginPath(); c.moveTo(x, y - s * 1.8); c.quadraticCurveTo(x + s, y - s * .2, x, y + s * .6); c.quadraticCurveTo(x - s, y - s * .2, x, y - s * 1.8); c.fill(); }
function njEll(c, x, y, rx, ry, fill, stroke, lw = 2.5) { c.beginPath(); c.ellipse(x, y, Math.max(1, rx), Math.max(1, ry), 0, 0, 7); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); } }
function njPuff(x, y, s = 1) {
  for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2 + rand(-.2, .2); P_ADD({ k: 'puff', x: x + Math.cos(a) * 12 * s, y: y + Math.sin(a) * 18 * s, vx: Math.cos(a) * 3.4 * s, vy: Math.sin(a) * 2.6 * s - .5, g: -.03, life: randi(20, 28), max: 28, sz: rand(15, 25) * s }); }
}
function njLog(x, y, z, s, dir) { P_ADD({ k: 'log', x, y: y - 62 * s, vx: -dir * 1.2, vy: -2.5, g: .32, life: 64, max: 64, rot: 0, vr: dir * .035, sz: s, gy: gy(z) }); }
/* 龙头（朝 +x）：火龙 / 水龙 / 雷龙共用 */
function njDragonHead(c, t, light, dark, hi) {
  const jaw = .16 + Math.sin(t * .5) * .12;
  c.lineCap = 'round'; c.strokeStyle = dark; c.lineWidth = 6;
  c.beginPath(); c.moveTo(-6, -20); c.quadraticCurveTo(-22, -42, -48, -38); c.stroke();
  c.lineWidth = 4; c.beginPath(); c.moveTo(-12, -13); c.quadraticCurveTo(-30, -26, -52, -18); c.stroke();
  c.fillStyle = light; for (let i = 0; i < 3; i++) { const y = -8 + i * 9; c.beginPath(); c.moveTo(-22, y - 5); c.quadraticCurveTo(-40 - i * 4, y - 2 + Math.sin(t * .6 + i) * 4, -54 - i * 3, y + 4); c.quadraticCurveTo(-38, y + 4, -22, y + 5); c.fill(); }
  const gr = c.createLinearGradient(0, -26, 0, 16); gr.addColorStop(0, light); gr.addColorStop(1, dark);
  c.fillStyle = gr; c.strokeStyle = INK; c.lineWidth = 2.4;
  c.beginPath(); c.moveTo(-26, -4); c.quadraticCurveTo(-20, -27, 2, -25); c.quadraticCurveTo(18, -24, 30, -15); c.lineTo(39, -7); c.lineTo(16, -3); c.lineTo(-4, 2); c.closePath(); c.fill(); c.stroke();
  c.save(); c.translate(-4, 2); c.rotate(jaw);
  c.beginPath(); c.moveTo(0, 0); c.lineTo(33, 2); c.quadraticCurveTo(24, 14, 4, 14); c.quadraticCurveTo(-14, 12, -20, 4); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = hi; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(7 + i * 6, 1); c.lineTo(10 + i * 6, -5); c.lineTo(13 + i * 6, 1); c.fill(); }
  c.restore();
  c.fillStyle = hi; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(8 + i * 7, -3); c.lineTo(11 + i * 7, 3); c.lineTo(14 + i * 7, -3); c.fill(); }
  c.beginPath(); c.ellipse(4, -15, 6.5, 3.8, -.25, 0, 7); c.fill(); c.fillStyle = INK; c.beginPath(); c.arc(6, -15, 2.2, 0, 7); c.fill();
  c.strokeStyle = light; c.lineWidth = 2.2; c.beginPath(); c.moveTo(30, -11); c.quadraticCurveTo(44, -22 + Math.sin(t * .4) * 6, 60, -15); c.stroke();
}
/* 一根岩枪（地面为 y） */
function njRock(c, x, y, h, w, lean, col = '#8a7b63', edge = 'rgba(216,196,154,.85)') {
  const tx = x + lean * h;
  c.fillStyle = col; c.strokeStyle = INK; c.lineWidth = 2.6;
  c.beginPath(); c.moveTo(x - w, y); c.lineTo(x - w * .55, y - h * .55); c.lineTo(tx, y - h); c.lineTo(x + w * .6, y - h * .45); c.lineTo(x + w, y); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = edge; c.beginPath(); c.moveTo(tx, y - h); c.lineTo(x + w * .6, y - h * .45); c.lineTo(x + w * .15, y - h * .5); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(13,10,9,.45)'; c.lineWidth = 1.4; line(c, [x - w * .25, y - h * .18], [x + w * .1, y - h * .42]);
}
function njIce(c, x, y, h, w) {
  c.fillStyle = 'rgba(225,248,255,.92)'; c.strokeStyle = INK; c.lineWidth = 1.6;
  c.beginPath(); c.moveTo(x - w, y); c.lineTo(x - w * .6, y - h * .7); c.lineTo(x, y - h); c.lineTo(x + w * .6, y - h * .7); c.lineTo(x + w, y); c.closePath(); c.fill(); c.stroke();
  c.strokeStyle = '#7fd0f0'; c.lineWidth = 1.2; line(c, [x, y - h + 4], [x, y - 3]);
}
function njBell(c, x, y, s, rot, a = 1) {
  c.save(); c.translate(x, y); c.rotate(rot); c.globalAlpha *= a;
  c.beginPath(); c.moveTo(-s * .12, -s * .62); c.quadraticCurveTo(-s * .42, -s * .6, -s * .44, -s * .1); c.quadraticCurveTo(-s * .48, s * .35, -s * .7, s * .5); c.lineTo(s * .7, s * .5); c.quadraticCurveTo(s * .48, s * .35, s * .44, -s * .1); c.quadraticCurveTo(s * .42, -s * .6, s * .12, -s * .62); c.closePath();
  const g = c.createLinearGradient(-s * .6, 0, s * .6, 0); g.addColorStop(0, '#8f6c22'); g.addColorStop(.45, '#f0d27a'); g.addColorStop(1, '#8f6c22');
  c.fillStyle = g; c.fill(); c.strokeStyle = INK; c.lineWidth = Math.max(2, s * .04); c.stroke();
  c.strokeStyle = 'rgba(255,240,190,.85)'; c.lineWidth = Math.max(1.5, s * .025); for (const yy of [-.28, .18]) { c.beginPath(); c.moveTo(-s * .45, s * yy); c.quadraticCurveTo(0, s * (yy + .07), s * .45, s * yy); c.stroke(); }
  c.strokeStyle = INK; c.lineWidth = Math.max(2, s * .035); c.fillStyle = '#c9a44a'; c.beginPath(); c.ellipse(0, -s * .7, s * .1, s * .09, 0, 0, 7); c.fill(); c.stroke();
  c.fillStyle = '#e8c45a'; c.beginPath(); c.arc(0, s * .56, s * .09, 0, 7); c.fill();
  c.restore();
}
/* 影分身：照着本体的骨架画一个暗色剪影 */
function njClone(c, f, dx, dy, alpha, col = 'rgba(30,38,78,') {
  const v = Object.create(f); v.x = f.x + dx; v.y = f.y + dy;
  const k = skel(v), tw = p => toWorld(v, p), s = f.ch.scale;
  c.save(); c.lineCap = 'round'; c.strokeStyle = col + alpha + ')';
  for (const [a, b, w] of [[k.hip, k.neck, f.ch.build], [k.sh, k.fe, 13], [k.fe, k.fh, 11], [k.hip, k.fk, 15], [k.fk, k.ff, 13], [k.hip, k.bk, 14], [k.bk, k.bf, 12], [k.sh, k.be, 12], [k.be, k.bh, 10]]) { c.lineWidth = w * s; line(c, tw(a), tw(b)); }
  const h = tw(k.head); c.fillStyle = col + alpha + ')'; c.beginPath(); c.arc(h[0], h[1], k.HR * 1.15, 0, 7); c.fill();
  c.strokeStyle = `rgba(150,172,240,${alpha * .9})`; c.lineWidth = 2.5; c.beginPath(); c.arc(h[0], h[1], k.HR * 1.2, 0, 7); c.stroke();
  c.strokeStyle = `rgba(150,172,240,${alpha * .45})`; c.lineWidth = 2; for (const [a, b] of [[k.hip, k.neck], [k.fe, k.fh], [k.fk, k.ff]]) line(c, tw(a), tw(b));
  c.restore();
}
function njWolf(c, x, y, d, s, t) {
  const P = [[46, 6], [30, -4], [14, -20], [10, -48], [-2, -28], [-14, -46], [-20, -20], [-44, -10], [-34, 10], [-8, 16], [22, 16]];
  c.save(); c.translate(x, y); c.scale(d * s, s); c.lineJoin = 'round'; c.lineCap = 'round';
  const pts = P.map(([px, py]) => [px + rand(-2.5, 2.5), py + rand(-2.5, 2.5)]);
  for (const [w, col] of [[11, 'rgba(180,140,255,.45)'], [4, 'rgba(217,184,255,.95)'], [1.6, '#fff6c4']]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); pts.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath(); c.stroke(); }
  c.fillStyle = '#fff6c4'; c.beginPath(); c.ellipse(16, -12, 5, 2.6, -.3, 0, 7); c.fill();
  c.strokeStyle = 'rgba(255,230,120,.9)'; c.lineWidth = 2; for (let i = 0; i < 3; i++) { const yy = -30 + i * 18; c.beginPath(); c.moveTo(-46, yy); c.lineTo(-62 - (t * 7 + i * 13) % 30, yy + rand(-6, 6)); c.stroke(); }
  c.restore();
}

/* ---- 新的粒子：印纹 / 术名 / 白烟 / 木桩 ---- */
Object.assign(PDRAW, {
  seal(c, p) {
    const f = p.f; if (!f || f.state !== 'ST_ATTACK') return;
    const s = f.ch.scale, k = zs(f.z), age = p.max - p.life, ain = Math.min(1, age / 5);
    const [hx, hy] = skW(f, skel(f).fh), r = (30 + 8 * ain) * s * k;
    c.save(); c.translate(hx, hy - 4 * s * k); c.globalAlpha = Math.min(1, p.life / 6);
    const g = c.createRadialGradient(0, 0, 2, 0, 0, r * 1.6); g.addColorStop(0, p.glow + '.55)'); g.addColorStop(1, p.glow + '0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, r * 1.6, 0, 7); c.fill();
    c.strokeStyle = p.col; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, r, -Math.PI / 2, -Math.PI / 2 + 6.3 * ain); c.stroke();
    c.rotate(age * .09); c.strokeStyle = 'rgba(239,233,223,.85)'; c.lineWidth = 1.6; c.beginPath(); c.arc(0, 0, r * .76, 0, 7); c.stroke();
    for (let i = 0; i < 8; i++) { c.rotate(Math.PI / 4); line(c, [r * .76, 0], [r * (i % 2 ? .9 : 1), 0]); }
    c.rotate(-age * .09);
    njText(c, p.ch, 0, r * .3, r * .86, BONE);
    c.restore();
  },
  jname(c, p) {
    const f = p.f; if (!f) return;
    const s = f.ch.scale, k = zs(f.z), age = p.max - p.life, ain = Math.min(1, age / 6), e = 1 - Math.pow(1 - ain, 3);
    const x = clamp(f.x, CFG.WALL_L + 120, CFG.WALL_R - 120), y = f.y - (250 * s + 16 * e) * k;
    c.save(); c.globalAlpha = Math.min(1, p.life / 10); c.translate(x, y); const sc = (1.35 - .35 * e) * k; c.scale(sc, sc);
    c.font = `400 34px ${FB}`; const tw = c.measureText(p.text).width, w = tw + 64;
    c.fillStyle = 'rgba(13,10,9,.86)'; c.beginPath(); c.moveTo(-w / 2 - 12, -24); c.lineTo(w / 2 + 8, -28); c.lineTo(w / 2 + 18, -6); c.lineTo(w / 2 + 6, 20); c.lineTo(-w / 2 - 4, 24); c.lineTo(-w / 2 - 18, 0); c.closePath(); c.fill();
    c.fillStyle = p.col; c.fillRect(-w / 2 - 2, 16, (w + 4) * e, 4);
    c.fillStyle = RED; c.fillRect(-w / 2 + 2, -17, 30, 30); c.strokeStyle = 'rgba(239,233,223,.8)'; c.lineWidth = 1.5; c.strokeRect(-w / 2 + 4, -15, 26, 26);
    njText(c, p.el, -w / 2 + 17, 8, 24, BONE);
    njText(c, p.text, 18, 9, 34, BONE);
    c.restore();
  },
  puff(c, p, a) {
    const r = p.sz * (1.3 - a * .5);
    c.fillStyle = `rgba(238,234,228,${a * .88})`; c.beginPath(); c.arc(p.x, p.y, r, 0, 7); c.fill();
    c.strokeStyle = `rgba(13,10,9,${a * .3})`; c.lineWidth = 1.5; c.beginPath(); c.arc(p.x, p.y, r, -2.4, .4); c.stroke();
  },
  log(c, p) {
    const s = p.sz, L = 44 * s, R = 13 * s, y = Math.min(p.y, p.gy - R - 2);
    c.save(); c.translate(p.x, y); c.rotate(p.rot); c.globalAlpha = Math.min(1, p.life / 14);
    c.fillStyle = '#8a5a32'; c.strokeStyle = INK; c.lineWidth = 2.4; c.beginPath(); c.rect(-R, -L, R * 2, L * 2); c.fill(); c.stroke();
    c.strokeStyle = 'rgba(13,10,9,.45)'; c.lineWidth = 1.5; for (const xx of [-.45, .1, .55]) line(c, [R * xx, -L + 6], [R * xx + 2, L - 6]);
    c.fillStyle = '#c89a64'; c.beginPath(); c.ellipse(0, -L, R, R * .38, 0, 0, 7); c.fill(); c.stroke();
    c.strokeStyle = '#8a5a32'; c.lineWidth = 1.2; c.beginPath(); c.ellipse(0, -L, R * .55, R * .2, 0, 0, 7); c.stroke();
    c.restore();
  },
});

/* ---- 出招：结印、术名（startMove 时调用） ---- */
function skStart(f, m) {
  if (m.finisher && !G.demo) G.cutin = { f, m, t: 0, life: 48 };
  const el = NJ_EL[f.ch.id]; if (!el) return;
  if ((m.wpose === 'sealW' || m.seal) && m.startup >= 6) P_ADD({ k: 'seal', f, ch: el.k, col: f.col, glow: el.glow, life: m.startup + 6, max: m.startup + 6 });
  if (m.jn && !m.finisher && !G.demo) P_ADD({ k: 'jname', f, text: m.jn, el: el.k, col: f.col, delay: Math.max(0, m.startup - 3), life: 54, max: 54 });
}
/* 技能出手瞬间：元素爆发（技能类招式每帧调用） */
const NJ_CAST = {
  CH_JIN(f, hx, hy) { const F = f.face; for (let i = 0; i < 16; i++) P_ADD({ k: 'flame', x: hx, y: hy + rand(-14, 14), vx: F * rand(4, 12), vy: rand(-2.5, .8), g: -.06, life: randi(14, 24), max: 24, sz: rand(8, 15), col: i % 3 ? '#ff7a2a' : '#ffd36e' }); },
  CH_LAN(f, hx, hy) { skDrops(hx, hy, 14, 8); skRing(f.x, gy(f.z), 'rgba(143,230,220,.85)', 10, 120, 14); },
  CH_YUE(f) { const g = gy(f.z); skCrackG(f.x, g + 2, f.face); skCrackG(f.x, g + 2, -f.face); skChips(f.x, g - 6, 10, f.face); dust(f.x, 5, g); shake(5); },
  CH_YING(f, hx, hy) { skSmoke(hx, hy, 6, 14); },
  CH_LING(f, hx, hy) { for (let i = 0; i < 4; i++) skNote(hx, hy - 10); skRing(hx, hy, 'rgba(232,196,90,.85)', 6, 70, 12); },
  CH_SHUANG(f, hx, hy) { skFlakes(hx, hy, 12, 4); skSmoke(hx, hy, 3, 12, 'rgba(220,245,255,'); },
  CH_LEI(f, hx, hy) { for (let i = 0; i < 4; i++) P_ADD({ k: 'zig', x: hx, y: hy, pts: skZig(hx, hy, 60), life: 8, max: 8, col: i % 2 ? '#ffe066' : '#d9b8ff' }); },
};
function skCastFx(f, m, t) {
  const el = NJ_EL[f.ch.id]; if (!el) return;
  if (t < m.startup && t % 3 === 1) { const [hx, hy] = skAt(f); P_ADD({ k: 'dust', x: f.x + rand(-34, 34), y: f.y - rand(10, 60), vx: rand(-.4, .4), vy: -rand(1.5, 3), g: -.02, life: 22, max: 22, col: el.glow, sz: rand(4, 8) }); }
  if (t === m.startup + 1) { const [hx, hy] = skAt(f); skRing(hx, hy, el.glow + '.85)', 4, 62, 12); skGlow(hx, hy, el.glow, 56, 10); if (NJ_CAST[f.ch.id]) NJ_CAST[f.ch.id](f, hx, hy); }
}
function skImpact(e, op) {
  const x = e.x, y = e.ground ? gy(op.z) - 40 : e.y, d = Math.sign(e.vx) || e.face, g = gy(op.z);
  if (e.cid === 'CH_JIN') { skFlame(x, y, 20, 13, 0, 4.5); skGlow(x, y, 'rgba(255,140,60,', 110, 16); skRing(x, y, 'rgba(255,190,90,.9)', 10, 140, 14); skSmoke(x, y - 20, 4, 18, 'rgba(60,40,30,'); }
  else if (e.cid === 'CH_LAN') { skDrops(x, y - 30, 30, 12); skRing(x, g, 'rgba(143,230,220,.9)', 10, 150, 16); skRing(x, y - 40, 'rgba(223,243,239,.8)', 10, 90, 12, 3); }
  else if (e.cid === 'CH_YUE') { skChips(x, y, 16, d); dust(x, 6, g); for (let i = 0; i < 3; i++) skSpike(x + (i - 1) * 32, g + 2, 100 + i * 18, 22, '#8a7b63', '#d8c49a', i * 2, 32, (i - 1) * .2); shake(6); }
  else if (e.cid === 'CH_YING') { skSmoke(x, y, 8, 18); for (let i = 0; i < 2; i++) skSlash(x, y, (i ? -1 : 1) * .75, 170, 'rgba(201,211,242,.95)', 12, i * 2, 6); }
  else if (e.cid === 'CH_LING') { for (let i = 0; i < 3; i++) skRing(x, y, i % 2 ? 'rgba(79,192,138,.85)' : 'rgba(232,196,90,.9)', 6, 90 + i * 34, 14, i * 3); for (let i = 0; i < 5; i++) skNote(x, y - 20); }
  else if (e.cid === 'CH_SHUANG') { skFlakes(x, y, 18, 6); for (let i = 0; i < 8; i++) P_ADD({ k: 'chip', x, y, vx: rand(-7, 7), vy: -rand(2, 8), g: .45, life: 30, max: 30, col: i % 2 ? '#e6f9ff' : '#9fe3ff', sz: rand(3, 7), rot: rand(0, 6), vr: rand(-.3, .3) }); skGlow(x, y, 'rgba(170,230,255,', 90, 12); }
}
function skTrailFx(e) {
  const d = -Math.sign(e.vx);
  if (e.cid === 'CH_JIN') { skFlame(e.x + d * 46, e.y + rand(-14, 14), 2, 10, d * 2, .8); if (e.t % 3 === 0) skSmoke(e.x + d * 140, e.y - 10, 1, 14, 'rgba(70,45,30,'); }
  else if (e.cid === 'CH_LAN') { if (G.frame % 2 === 0) skDrops(e.x + rand(-20, 30), gy(e.z) - rand(70, 130), 3, 6); }
  else if (e.cid === 'CH_YUE') {
    if (e.t % 3 === 0) { const h = 74 + (e.t * 7 % 46); skSpike(e.x - e.face * 18, gy(e.z) + 2, h, 19, '#8a7b63', '#d8c49a', 0, 30, e.face * .18); skSpike(e.x - e.face * 44, gy(e.z) + 2, h * .62, 13, '#7d6a4c', '#c2a77a', 1, 26, -e.face * .12); }
    if (e.t % 2 === 0) dust(e.x, 1, gy(e.z));
  }
  else if (e.cid === 'CH_YING') { if (G.frame % 2 === 0) skSmoke(e.x + d * 18, e.y, 1, 11); }
  else if (e.cid === 'CH_SHUANG') { skFlakes(e.x + d * 24, e.y, 1, 1); if (G.frame % 3 === 0) skSmoke(e.x + d * 34, e.y, 1, 11, 'rgba(220,245,255,'); }
  else if (e.cid === 'CH_LING') { if (G.frame % 3 === 0) skRing(e.x, e.y, 'rgba(232,196,90,.6)', 6, 48, 10); }
}

/* ---- 技能实体的画法（drawEnt 里调用，已按纵深缩放） ---- */
const NJ_DRAW = {
  CH_JIN: {
    proj(c, e, A, t) {
      if (e.done) return;
      const d = Math.sign(e.vx) || 1, g = Math.min(1.35, .7 + t / 18), x = e.x, y = e.y;
      for (let i = 12; i >= 1; i--) {
        const bx = x - d * i * 17 * g, by = y + Math.sin(t * .4 - i * .75) * 11 * g, r = Math.max(5, (25 - i * 1.6) * g);
        c.globalAlpha = A * (.9 - i * .065); c.fillStyle = i % 2 ? '#ff7a2a' : '#ffb347'; c.beginPath(); c.arc(bx, by, r, 0, 7); c.fill();
        if (i % 2 === 0) njTongue(c, bx, by - r * .55, r * .75, '#ffd36e');
      }
      c.globalAlpha = A;
      const gl = c.createRadialGradient(x, y, 4, x, y, 64 * g); gl.addColorStop(0, 'rgba(255,200,120,.55)'); gl.addColorStop(1, 'rgba(255,120,40,0)');
      c.fillStyle = gl; c.beginPath(); c.arc(x, y, 64 * g, 0, 7); c.fill();
      c.save(); c.translate(x, y); c.scale(d * g * 1.45, g * 1.45); njDragonHead(c, t, '#ffd36e', '#ff5a1e', '#fff6d0'); c.restore();
    },
    ring(c, e, A, t) {
      const k = 1 - Math.max(0, (t - e.dur) / 12), r = e.r, x = e.x, y = e.y;
      c.globalAlpha = A * k; njEll(c, x, y, r, r * .3, 'rgba(255,120,40,.2)', 'rgba(255,150,60,.9)', 4);
      for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2 + t * .05; njTongue(c, x + Math.cos(a) * r, y + Math.sin(a) * r * .3, 9 + 4 * Math.sin(t * .8 + i), i % 2 ? '#ffd36e' : '#ff7a2a'); }
      njTornado(c, e, A * k, t, false);
    },
    burn(c, e, A, t) {
      const r = e.r, x = e.x, y = e.y, n = Math.max(3, Math.ceil(r / 18)); c.globalAlpha = A * Math.min(1, (e.life - t) / 20);
      njEll(c, x, y, r, 20, 'rgba(255,110,40,.24)', 'rgba(255,150,60,.55)', 2);
      for (let i = 0; i < n; i++) { const u = (i + .5) / n; njTongue(c, x - r + u * 2 * r, y + 5 * Math.sin(i * 2.3), 7 + 4 * Math.sin(t * .5 + i * 1.7), i % 2 ? '#ff7a2a' : '#ffd36e'); }
    },
  },
  CH_LAN: {
    proj(c, e, A, t) {
      if (e.done) return;
      const d = Math.sign(e.vx) || 1, g0 = e.y + e.hy, x = e.x, h = (124 + Math.sin(t * .45) * 8) * Math.min(1, t / 8), L = 150;
      c.save(); c.translate(x, g0); c.scale(d, 1);
      c.globalAlpha = A * .45; c.fillStyle = '#1f8a8a'; c.beginPath(); c.moveTo(-L * 1.2, 0); c.quadraticCurveTo(-L * .7, -h * .5, -40, -h * .62); c.quadraticCurveTo(-10, -h * .6, 0, 0); c.closePath(); c.fill();
      c.globalAlpha = A;
      const gr = c.createLinearGradient(0, -h, 0, 0); gr.addColorStop(0, 'rgba(170,240,235,.96)'); gr.addColorStop(.5, 'rgba(60,170,180,.88)'); gr.addColorStop(1, 'rgba(20,90,100,.85)');
      c.fillStyle = gr; c.strokeStyle = INK; c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(-L, 0); c.quadraticCurveTo(-L * .45, -h * .35, -12, -h); c.quadraticCurveTo(26, -h * 1.08, 42, -h * .7); c.quadraticCurveTo(30, -h * .55, 16, -h * .62); c.quadraticCurveTo(26, -h * .25, 54, 0); c.closePath(); c.fill(); c.stroke();
      c.strokeStyle = 'rgba(240,255,252,.95)'; c.lineWidth = 4; c.beginPath(); c.moveTo(-L * .5, -h * .35); c.quadraticCurveTo(-14, -h * .98, 40, -h * .72); c.stroke();
      c.strokeStyle = 'rgba(223,243,239,.55)'; c.lineWidth = 2; for (let i = 1; i <= 3; i++) { c.beginPath(); c.moveTo(-L * (1 - i * .2), -4); c.quadraticCurveTo(-L * .3, -h * .2 * i, 0, -h * (.25 + i * .15)); c.stroke(); }
      c.fillStyle = '#f4fffd'; for (let i = 0; i < 7; i++) { const u = i / 6; c.beginPath(); c.arc(lerp(-24, 44, u), -h * (1.02 - Math.abs(u - .4) * .5) + Math.sin(t * .6 + i) * 3, 3.5 + (i % 3) * 2, 0, 7); c.fill(); }
      c.restore();
    },
    pull(c, e, A, t) {
      const x = e.x, y = e.y, bt = e.life - 12;
      if (t < bt) {
        const R = Math.min(1, t / 14) * 98 + Math.sin(t * .2) * 4, cy = y - R;
        for (let i = 0; i < 3; i++) { const u = ((t * .03 + i / 3) % 1); c.globalAlpha = A * (1 - u) * .8; njEll(c, x, y, e.r * (.4 + u), e.r * (.4 + u) * .3, null, 'rgba(143,230,220,.9)', 2.5); }
        c.globalAlpha = A;
        const gr = c.createRadialGradient(x - R * .3, cy - R * .35, R * .1, x, cy, R); gr.addColorStop(0, 'rgba(225,252,250,.5)'); gr.addColorStop(.6, 'rgba(70,180,190,.28)'); gr.addColorStop(1, 'rgba(20,110,120,.5)');
        c.fillStyle = gr; c.beginPath(); c.arc(x, cy, R, 0, 7); c.fill(); c.strokeStyle = 'rgba(223,243,239,.9)'; c.lineWidth = 3; c.stroke();
        for (let i = 0; i < 3; i++) { const a0 = t * .18 + i * 2.1; c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 2.5; c.beginPath(); c.ellipse(x, cy, R * .78, R * .3, i * 1.05 + t * .02, a0, a0 + 2.4); c.stroke(); }
      } else { const u = (t - bt) / 12; c.globalAlpha = A * (1 - u); njEll(c, x, y - 100, 100 + u * 80, 100 + u * 80, null, 'rgba(223,243,239,.9)', 5 * (1 - u) + 1); }
    },
  },
  CH_YUE: {
    proj(c, e, A, t) {
      if (e.done) return;
      const d = Math.sign(e.vx) || 1, g0 = e.y + e.hy, x = e.x, h = 78 + (t % 6) * 6;
      njEll(c, x, g0, 56, 12, 'rgba(95,77,54,.6)');
      njRock(c, x - d * 20, g0, h * .66, 15, d * .1); njRock(c, x + d * 8, g0, h, 21, d * .2);
    },
  },
  CH_YING: {
    proj(c, e, A, t) {
      if (e.done) return;
      const R = 36; c.save(); c.translate(e.x, e.y);
      c.globalAlpha = A * .3; c.strokeStyle = '#8399de'; c.lineWidth = 12; c.beginPath(); c.arc(0, 0, R + 4, 0, 7); c.stroke();
      c.globalAlpha = A; c.rotate(t * .9);
      for (let i = 0; i < 4; i++) {
        c.save(); c.rotate(i * Math.PI / 2); c.fillStyle = '#2a3150'; c.strokeStyle = INK; c.lineWidth = 2.5;
        c.beginPath(); c.moveTo(0, -7); c.quadraticCurveTo(R * .5, -11, R, -2); c.quadraticCurveTo(R * .55, 2, 7, 7); c.closePath(); c.fill(); c.stroke();
        c.strokeStyle = 'rgba(201,211,242,.9)'; c.lineWidth = 1.4; line(c, [10, -5], [R - 4, -2]); c.restore();
      }
      c.fillStyle = '#c9d3f2'; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 8, 0, 7); c.fill(); c.stroke(); c.fillStyle = INK; c.beginPath(); c.arc(0, 0, 3, 0, 7); c.fill();
      c.restore();
    },
  },
  CH_LING: {
    proj(c, e, A, t) {
      if (e.done) return;
      const d = Math.sign(e.vx) || 1; c.save(); c.translate(e.x, e.y); c.scale(d, 1);
      for (let i = 3; i >= 1; i--) { c.globalAlpha = A * .18 * i; c.strokeStyle = i % 2 ? '#4fc08a' : '#e8c45a'; c.lineWidth = 3; c.beginPath(); c.arc(-i * 18, 0, 34 + i * 3, -1.15, 1.15); c.stroke(); }
      c.globalAlpha = A;
      const gr = c.createLinearGradient(-30, 0, 30, 0); gr.addColorStop(0, 'rgba(232,196,90,0)'); gr.addColorStop(1, 'rgba(255,240,190,.95)');
      c.fillStyle = gr; c.beginPath(); c.arc(-14, 0, 46, -1.2, 1.2); c.arc(-32, 0, 42, 1.05, -1.05, true); c.closePath(); c.fill();
      c.strokeStyle = '#e8c45a'; c.lineWidth = 3.2; c.beginPath(); c.arc(-14, 0, 46, -1.2, 1.2); c.stroke(); c.strokeStyle = INK; c.lineWidth = 1.2; c.stroke();
      c.restore();
    },
    ring(c, e, A, t) {
      const k = 1 - Math.max(0, (t - e.dur) / 12), r = e.r, x = e.x, y = e.y;
      c.globalAlpha = A * k;
      for (let i = 0; i < 3; i++) { const rr = r * (1 - i * .18); njEll(c, x, y, rr, rr * .3, null, i % 2 ? 'rgba(79,192,138,.8)' : 'rgba(232,196,90,.9)', 4 - i); }
      for (let i = 0; i < 4; i++) { const rr = r * (1 - i * .16); c.strokeStyle = i % 2 ? 'rgba(79,192,138,.7)' : 'rgba(232,196,90,.85)'; c.lineWidth = 5 - i; c.beginPath(); c.ellipse(x, y - 115, rr * .95, 130 - i * 12, 0, Math.PI * 1.05, Math.PI * 1.95); c.stroke(); }
    },
    trap(c, e, A, t) {
      const r = e.r * 1.3, x = e.x, y = e.y, armed = t > e.arm, pulse = .5 + .5 * Math.sin(t * .2);
      c.save(); c.translate(x, y); c.scale(1, .32); c.globalAlpha = A * (armed ? .85 + pulse * .15 : .45);
      c.fillStyle = `rgba(232,196,90,${armed ? .1 + .08 * pulse : .05})`; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
      c.strokeStyle = '#e8c45a'; c.lineWidth = 4; c.stroke(); c.lineWidth = 2; c.beginPath(); c.arc(0, 0, r * .74, 0, 7); c.stroke();
      c.rotate(t * .02); c.strokeStyle = 'rgba(79,192,138,.9)'; c.lineWidth = 2.2;
      for (let j = 0; j < 2; j++) { c.beginPath(); for (let i = 0; i < 3; i++) { const a = j * Math.PI / 3 + i * Math.PI * 2 / 3; c.lineTo(Math.cos(a) * r * .72, Math.sin(a) * r * .72); } c.closePath(); c.stroke(); }
      const GL = '封镇魂铃封镇魂铃';
      for (let i = 0; i < 8; i++) { c.save(); c.rotate(i * Math.PI / 4); njText(c, GL[i], 0, -r * .8, 26, '#ffe9a8'); c.restore(); }
      c.restore();
      if (!e.done) njBell(c, x, y - 26 + Math.sin(t * .15) * 2, 40, Math.sin(t * .15) * .15);
      else { const u = Math.min(1, (t - (e.life - 14)) / 8); c.globalAlpha = A * Math.min(1, (e.life - t) / 6);
        for (let i = 0; i < 4; i++) { const cx = x + (i - 1.5) * r * .32, top = y - 210 * u; c.strokeStyle = '#ffe9a8'; c.lineWidth = 2.4; for (let yy = y; yy > top; yy -= 15) { c.beginPath(); c.ellipse(cx + Math.sin(yy * .05 + i) * 4, yy, 5, 8, 0, 0, 7); c.stroke(); } } }
    },
  },
  CH_SHUANG: {
    proj(c, e, A, t) {
      if (e.done) return;
      const d = Math.sign(e.vx) || 1; c.save(); c.translate(e.x, e.y); c.scale(d, 1);
      c.globalAlpha = A * .3; c.strokeStyle = '#e6f9ff'; c.lineWidth = 12; line(c, [-30, 0], [-120, 0]); c.globalAlpha = A;
      for (const [oy, an, L] of [[-17, -.1, 42], [17, .1, 42], [-8, -.05, 34], [8, .05, 34], [0, 0, 56]]) {
        c.save(); c.translate(0, oy); c.rotate(an);
        c.fillStyle = 'rgba(222,247,255,.96)'; c.strokeStyle = INK; c.lineWidth = 1.8;
        c.beginPath(); c.moveTo(L * .6, 0); c.lineTo(-L * .2, -4.5); c.lineTo(-L * .5, 0); c.lineTo(-L * .2, 4.5); c.closePath(); c.fill(); c.stroke();
        c.strokeStyle = '#7fd0f0'; c.lineWidth = 1; line(c, [-L * .4, 0], [L * .5, 0]); c.restore();
      }
      c.restore();
    },
    frost(c, e, A, t) {
      const r = e.r, x = e.x, y = e.y; c.globalAlpha = A * Math.min(1, t / 10, (e.life - t) / 20);
      njEll(c, x, y, r, r * .3, 'rgba(190,235,255,.3)', 'rgba(230,249,255,.9)', 3);
      c.save(); c.translate(x, y); c.scale(1, .3); c.strokeStyle = 'rgba(240,252,255,.65)'; c.lineWidth = 2.4;
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + .2, ex = Math.cos(a) * r * .85, ey = Math.sin(a) * r * .85; line(c, [0, 0], [ex, ey]); for (const u of [.4, .66]) for (const s of [-1, 1]) line(c, [ex * u, ey * u], [ex * u + Math.cos(a + s * .7) * r * .15, ey * u + Math.sin(a + s * .7) * r * .15]); }
      c.restore();
      for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + .3; njIce(c, x + Math.cos(a) * r * .82, y + Math.sin(a) * r * .25, (24 + (i % 3) * 15) * Math.min(1, t / 20), 7 + (i % 2) * 3); }
    },
  },
  CH_LEI: {
    strike(c, e, A, t) {
      const x = e.x, y = e.y, cy = y - 420;
      if (t <= e.delay) {
        const u = t / e.delay;
        njEll(c, x, y, e.r, e.r * .3, `rgba(185,140,255,${.12 + u * .22})`, 'rgba(217,184,255,.9)', 2.5);
        njEll(c, x, y, e.r * (1 - u), e.r * .3 * (1 - u), null, '#ffe066', 2);
        c.save(); c.translate(x, y); c.scale(1, .3); c.rotate(t * .12); c.strokeStyle = 'rgba(255,230,120,.8)'; c.lineWidth = 3; for (let i = 0; i < 6; i++) { c.rotate(Math.PI / 3); line(c, [e.r * .55, 0], [e.r * .8, 0]); } c.restore();
        const cw = 80 + u * 70;
        for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + t * .06; c.globalAlpha = A * (.35 + u * .55); c.fillStyle = i % 2 ? '#3a2a4a' : '#271c35'; c.beginPath(); c.arc(x + Math.cos(a) * cw * .65, cy + Math.sin(a) * 20, 30 + u * 18, 0, 7); c.fill(); }
        if (t % 6 < 2) { c.globalAlpha = A * .8; c.strokeStyle = '#e8d3ff'; c.lineWidth = 2; const p = skZig(x + rand(-40, 40), cy, 70); c.beginPath(); p.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.stroke(); }
        c.globalAlpha = A * u * .4; c.strokeStyle = '#d9b8ff'; c.lineWidth = 2; c.setLineDash([10, 12]); line(c, [x, cy + 30], [x, y]); c.setLineDash([]);
      } else {
        const k = Math.max(0, 1 - (t - e.delay) / 18), w = 50 * k + 6;
        c.globalAlpha = A * k; const gr = c.createLinearGradient(x - w, 0, x + w, 0); gr.addColorStop(0, 'rgba(185,140,255,0)'); gr.addColorStop(.5, 'rgba(255,250,230,.95)'); gr.addColorStop(1, 'rgba(185,140,255,0)');
        c.fillStyle = gr; c.fillRect(x - w, cy, w * 2, y - cy);
        njEll(c, x, y, e.r * 1.3, e.r * .4, 'rgba(255,240,180,.3)');
        for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; c.fillStyle = '#271c35'; c.beginPath(); c.arc(x + Math.cos(a) * 95, cy + Math.sin(a) * 20, 40 * k, 0, 7); c.fill(); }
      }
    },
    orb(c, e, A, t) {
      const x = e.x, y = e.y, R = 26 + Math.sin(t * .4) * 3;
      const g = c.createRadialGradient(x, y, 2, x, y, R * 2.6); g.addColorStop(0, '#ffffff'); g.addColorStop(.28, '#e8d3ff'); g.addColorStop(.55, 'rgba(180,140,255,.55)'); g.addColorStop(1, 'rgba(138,79,181,0)');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, R * 2.6, 0, 7); c.fill();
      for (let i = 0; i < 3; i++) { c.save(); c.translate(x, y); c.rotate(i * 1.05 + t * .05); c.strokeStyle = i % 2 ? 'rgba(255,230,120,.9)' : 'rgba(232,211,255,.9)'; c.lineWidth = 2; c.beginPath(); c.ellipse(0, 0, R * 1.75, R * .55, 0, t * .3, t * .3 + 4); c.stroke(); c.restore(); }
      c.strokeStyle = '#fff6c4'; c.lineWidth = 1.8; for (let i = 0; i < 3; i++) { const p = skZig(x, y, R * 2.4); c.beginPath(); p.forEach((q, j) => j ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.stroke(); }
      c.globalAlpha = A * .4; njEll(c, x, gy(e.z), e.r, e.r * .3, null, 'rgba(217,184,255,.7)', 1.5);
    },
  },
};
/* 火旋：分前后两半画（后半在角色身后，前半在角色前面） */
function njTornado(c, e, A, t, front) {
  const r = e.r, x = e.x, y = e.y, H = 300 * Math.min(1, t / 6);
  for (let s = 0; s < 3; s++) for (let i = 0; i < 20; i++) {
    const u = i / 19, a = t * .45 + s * 2.1 + u * 7, sn = Math.sin(a);
    if ((sn > 0) !== front) continue;
    const rr = r * (.42 + .3 * (1 - u)), px = x + Math.cos(a) * rr, py = y - u * H + sn * rr * .25;
    c.globalAlpha = A * (front ? .95 : .55) * (1 - u * .35); njTongue(c, px, py, 19 - u * 8, (i + s) % 2 ? '#ff7a2a' : '#ffd36e');
  }
}
/* 前景层：画在角色前面的部分（火旋前半、水牢正面、霜域飘雪） */
const NJ_FRONT = {
  CH_JIN: { ring(c, e, A, t) { njTornado(c, e, A * (1 - Math.max(0, (t - e.dur) / 12)), t, true); } },
  CH_LAN: { pull(c, e, A, t) {
    if (t >= e.life - 12) return; const R = Math.min(1, t / 14) * 98 + Math.sin(t * .2) * 4, cy = e.y - R;
    c.globalAlpha = A * .22; c.fillStyle = '#6fd3d6'; c.beginPath(); c.arc(e.x, cy, R, 0, 7); c.fill();
    c.globalAlpha = A; c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 4; c.beginPath(); c.arc(e.x, cy, R * .82, -2.6, -1.9); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 5; i++) { const by = cy + R * .6 - ((t * 2.2 + i * 37) % (R * 1.5)); c.beginPath(); c.arc(e.x + Math.sin(i * 2.1 + t * .1) * R * .5, by, 3 + i % 3, 0, 7); c.fill(); }
  } },
  CH_LING: { ring(c, e, A, t) { const k = 1 - Math.max(0, (t - e.dur) / 12); c.globalAlpha = A * k * Math.min(1, t / 4); njBell(c, e.x, e.y - 300 + Math.sin(t * .6) * 3, 74, Math.sin(t * .8) * .22 * k); } },
  CH_SHUANG: { frost(c, e, A, t) {
    const r = e.r; c.globalAlpha = A * Math.min(1, t / 10, (e.life - t) / 20) * .85; c.strokeStyle = '#f2fcff'; c.lineWidth = 1.6;
    for (let i = 0; i < 14; i++) { const px = e.x - r + ((i * 53) % (r * 2)), py = e.y - 260 + ((t * 2.4 + i * 41) % 260), s = 3 + i % 3; line(c, [px - s, py], [px + s, py]); line(c, [px, py - s], [px, py + s]); }
  } },
};
function skDraw(c, e) {
  const A = c.globalAlpha, D = NJ_DRAW[e.cid], fn = D && D[e.sk === 'zone' ? e.zk : e.sk];
  if (fn) { c.save(); fn(c, e, A, e.t); c.restore(); }
  c.globalAlpha = A;
}
function njFront(c) {
  for (const e of G.ents) {
    if (e.id !== 'SK') continue;
    const D = NJ_FRONT[e.cid], fn = D && D[e.sk === 'zone' ? e.zk : e.sk]; if (!fn) continue;
    const zk = zs(e.z ?? CFG.Z_MAX / 2), gz = gy(e.z ?? CFG.Z_MAX / 2);
    c.save(); c.translate(e.x, gz); c.scale(zk, zk); c.translate(-e.x, -gz); fn(c, e, clamp(e.alpha ?? 1, 0, 1), e.t); c.restore();
  }
}
/* 冲刺类技能的身上效果（drawFighterAt 里、已按纵深缩放） */
function njOver(c, f) {
  const m = f.move; if (!m || f.state !== 'ST_ATTACK' || f.mt > m.startup + m.active + 2) return;
  const s = f.ch.scale, F = skFv(f), on = f.mt >= m.startup - 2;
  if (m.id === 'MV_YUE_FS' && on) {
    const k = skel(f), [sx, sy] = toWorld(f, k.sh), w = 46 * s;
    c.save(); c.translate(sx, sy + 10 * s); c.scale(F, 1); c.fillStyle = '#8a7b63'; c.strokeStyle = INK; c.lineWidth = 3;
    c.beginPath(); c.moveTo(-w * .4, -w * 1.2); c.lineTo(w * .7, -w * .9); c.lineTo(w * 1.5, -w * .1); c.lineTo(w * .9, w * .6); c.lineTo(w * 1.1, w * 1.3); c.lineTo(-w * .2, w * 1.4); c.lineTo(-w * .7, w * .2); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = 'rgba(216,196,154,.8)'; c.beginPath(); c.moveTo(w * .7, -w * .9); c.lineTo(w * 1.5, -w * .1); c.lineTo(w * .7, -w * .2); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(13,10,9,.5)'; c.lineWidth = 1.6; line(c, [0, -w * .5], [w * .5, w * .3]); line(c, [w * .5, w * .3], [w * .2, w * .9]);
    c.restore();
  }
  else if (m.id === 'MV_JIN_FS' && on) { const u = Math.min(1, (f.mt - m.startup + 2) / 4); for (const [dz, lag] of [[-10, 40], [10, 74]]) njClone(c, f, -F * lag * u, dz * s, .5, 'rgba(255,110,40,'); }
  else if (m.id === 'MV_LEI_FS') njWolf(c, f.x + F * 56 * s, f.y - 118 * s, F, 1.5 * s, G.frame);
  else if (m.id === 'MV_YING_FS' && on) { const u = Math.min(1, (f.mt - m.startup + 2) / 4); for (const [dz, lag] of [[-22, 46], [22, 30]]) njClone(c, f, -F * lag * u, dz * s, .62); }
  else if (m.id === 'MV_LAN_FS' && on) { c.save(); c.strokeStyle = 'rgba(143,230,220,.75)'; c.lineWidth = 4; c.lineCap = 'round'; for (let i = 0; i < 3; i++) { const y = f.y - (50 + i * 50) * s; c.beginPath(); c.moveTo(f.x - F * 70 * s, y); c.quadraticCurveTo(f.x - F * 20 * s, y - 16 * s, f.x + F * 30 * s, y + Math.sin(G.frame * .5 + i) * 6); c.stroke(); } c.restore(); }
}
/* 岳「岩铠」：碎岩飞来贴在身上（受过一次攻击后会出现裂痕） */
function drawStone(c, f) {
  if (!(f.stoneT > 0)) return;
  const k = skel(f), tw = p => toWorld(f, p), s = f.ch.scale, a = Math.min(1, f.stoneT / 20), fly = Math.max(0, 1 - (300 - f.stoneT) / 14);
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  c.save(); c.globalAlpha = a * (f.stoneUsed ? .6 : .96);
  const pts = [[k.sh, 17, .3], [mid(k.hip, k.neck), 21, -.2], [k.fe, 12, .8], [k.be, 11, -.6], [k.fk, 12, .2], [k.bk, 11, -.3], [k.hip, 16, .1], [k.head, 10, .5]];
  pts.forEach(([p, r, rot], i) => {
    const off = fly * 140, [x, y] = tw([p[0] + Math.cos(i * 2.3) * off, p[1] + Math.sin(i * 2.3) * off - off * .4]), R = r * s;
    c.save(); c.translate(x, y); c.rotate(rot + fly * 3);
    c.fillStyle = '#8a7b63'; c.strokeStyle = INK; c.lineWidth = 2;
    c.beginPath(); c.moveTo(-R, -R * .5); c.lineTo(-R * .3, -R); c.lineTo(R * .8, -R * .7); c.lineTo(R, R * .3); c.lineTo(R * .2, R); c.lineTo(-R * .8, R * .7); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = 'rgba(216,196,154,.75)'; c.beginPath(); c.moveTo(-R * .3, -R); c.lineTo(R * .8, -R * .7); c.lineTo(R * .2, -R * .3); c.closePath(); c.fill();
    if (f.stoneUsed) { c.strokeStyle = 'rgba(13,10,9,.7)'; c.lineWidth = 1.4; line(c, [-R * .5, -R * .2], [R * .1, R * .1]); line(c, [R * .1, R * .1], [R * .2, R * .7]); }
    c.restore();
  });
  c.restore();
}

