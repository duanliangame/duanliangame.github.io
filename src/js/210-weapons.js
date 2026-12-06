/* ---------- 兵器化（v1.4）：每人一件自己的兵器 · 轻击三段 · 重击 ----------
   烬「朱炎拳套」武术 · 澜「逐浪剑」剑术 · 岳「镇山锤」重兵 · 影「夜刃」双短刃
   铃「镇魂铃 + 符箓」法术 · 霜「寒江刀」刀术（居合）· 雷「惊雷枪」枪术
   轻击连按打出三段：第二、三段接在前一段后面（没打中也能接，命中时可以更早接）；
   重击也换成各自兵器的招式。没有防御：躲攻击靠侧闪和后撤步。
   对战数值只在招式表（MV）里；画面上的随机只用 rand()。 */
Object.assign(POSES, {
  crossW:     P_(-.02, 0, .42, 0, -.36, -.12, 1.2, 2.6, .2, 1.9),
  cross:      P_(.38, -.05, .5, .1, -.52, -.22, .55, 2.0, 1.6, 1.58),
  hslashW:    P_(-.15, .05, .5, 0, -.38, -.12, 2.3, 3.5, .8, 1.9),
  hslash:     P_(.4, -.08, .9, .3, -.62, -.38, 1.5, 1.45, -.3, .3),
  wslash:     P_(.55, -.12, 1.1, .5, -.85, -.6, 1.3, 1.05, -.6, -.3),
  hthrustW:   P_(-.08, 0, .45, 0, -.4, -.15, .3, 1.5, .4, 1.6),
  hthrust:    P_(.42, -.05, .75, .2, -.6, -.3, 1.45, 1.6, 1.3, 1.6),
  hswingW:    P_(-.2, .05, .55, 0, -.4, -.15, 2.5, 3.4, 2.3, 3.2),
  hswing:     P_(.4, -.05, .95, .3, -.65, -.4, 1.55, 1.5, 1.4, 1.45),
  hupW:       P_(.25, 0, .8, .1, -.55, -.4, -.4, -.7, -.3, -.6),
  hup:        P_(-.2, -.2, .5, .1, -.4, -.2, 2.7, 2.95, 2.6, 2.85),
  bstabW:     P_(-.05, 0, .45, 0, -.4, -.15, 1.0, 2.2, -.45, 1.4),
  bstab:      P_(.38, -.08, .7, .2, -.6, -.3, .3, 1.2, 1.62, 1.6),
  spinslashW: P_(-.1, .05, .5, 0, -.4, -.15, 2.4, 3.7, 2.6, 3.9),
  spinslash:  P_(.2, -.15, 1.1, .4, -.5, -.4, 2.4, 2.9, .9, .5),
  flickW:     P_(-.08, 0, .42, 0, -.36, -.12, .5, 2.6, .6, 2.0),
  flick:      P_(.3, -.05, .55, .12, -.48, -.2, 1.65, 1.75, .4, 1.8),
  throwBW:    P_(-.12, .05, .45, 0, -.4, -.15, .8, 2.2, 2.6, 3.4),
  throwB:     P_(.35, -.05, .6, .15, -.5, -.22, .6, 2.0, 1.55, 1.45),
  throwFW:    P_(-.18, .05, .5, 0, -.4, -.15, 2.6, 3.4, 2.4, 3.3),
  throwF:     P_(.42, -.1, .8, .25, -.6, -.3, 1.45, 1.4, 1.6, 1.55),
  rslashW:    P_(.1, 0, .5, .05, -.4, -.15, .6, .2, .3, 1.5),
  rslash:     P_(.32, -.1, .85, .25, -.6, -.35, 2.1, 2.5, -.2, .4),
  iaiW:       P_(.25, .05, 1.1, -.2, -.7, -.5, -.3, .9, .2, 1.4),
  iai:        P_(.55, -.1, 1.2, .55, -.9, -.6, 1.6, 1.62, -.9, -.6),
  sthrustW:   P_(-.1, 0, .5, 0, -.4, -.15, .2, 1.45, .6, 1.5),
  sthrust:    P_(.45, -.05, .85, .25, -.65, -.35, 1.55, 1.58, 1.2, 1.5),
  sthrust2W:  P_(-.12, 0, .5, 0, -.4, -.15, .3, 1.6, .7, 1.6),
  sthrust2:   P_(.5, -.05, .9, .3, -.7, -.4, 1.75, 1.8, 1.35, 1.7),
  supperW:    P_(.2, 0, .7, .1, -.5, -.35, .6, .4, .5, .6),
  supper:     P_(-.15, -.2, .5, .1, -.4, -.2, 2.5, 2.7, 1.9, 2.4),
  slungeW:    P_(-.2, .05, .5, 0, -.38, -.15, -.2, 1.3, .3, 1.4),
  slunge:     P_(.7, -.15, 1.1, .5, -.9, -.6, 1.6, 1.6, 1.4, 1.5),
});

/* 兵器表：名字、路数、挥空 / 命中的声音、刃长（拖尾从刃尖画出） */
const WP = {
  CH_JIN:    { name: '朱炎拳套', style: '武术 · 火拳', kind: 'blunt', sfx: 'fire', tip: 0 },
  CH_LAN:    { name: '逐浪剑', style: '剑术 · 水刃', kind: 'blade', sfx: 'blade', tip: 62 },
  CH_YUE:    { name: '镇山锤', style: '重兵 · 碎岩', kind: 'blunt', sfx: 'heavy', tip: 68 },
  CH_YING:   { name: '夜刃', style: '双短刃 · 影袭', kind: 'blade', sfx: 'blade', tip: 34 },
  CH_LING:   { name: '镇魂铃 · 符箓', style: '法术 · 音与符', kind: 'magic', sfx: 'chime', tip: 0 },
  CH_SHUANG: { name: '寒江刀', style: '刀术 · 居合', kind: 'blade', sfx: 'blade', tip: 74 },
  CH_LEI:    { name: '惊雷枪', style: '枪术 · 雷贯', kind: 'pierce', sfx: 'pierce', tip: 92 },
};
for (const id in WP) SK_BLADE[id] = WP[id].tip || undefined;
/* MV(id, 名字, 发生, 持续, 收招, 伤害, 势, 削架, 距离, 判定高度, 判定厚度, 顿帧, 姿势, 其它) */
const WP_MOVES = {
  CH_JIN: {
    L:   MV('MV_JIN_L',   '朱拳',   5, 3, 11, 29, 13, 8, 118, 132, 42, 5, 'punch', { cpush: 4, desc: '火拳刺拳，出手最快' }),
    L2:  MV('MV_JIN_L2',  '炎拳',   5, 3, 12, 27, 12, 8, 122, 130, 42, 5, 'cross', { cpush: 4, desc: '换手直拳，拳头拖出一道火' }),
    L3:  MV('MV_JIN_L3',  '升炎拳', 7, 4, 17, 38, 17, 12, 116, 142, 64, 7, 'upper', { cpush: 6, lift: 16, desc: '冲天勾拳卷起火柱，把对手挑起来' }),
    H:   MV('MV_JIN_H',   '爆炎掌', 11, 4, 18, 54, 22, 16, 170, 120, 72, 8, 'palm', { cpush: 10, desc: '双掌推出一团爆炎，打得比拳远' }),
  },
  CH_LAN: {
    L:   MV('MV_LAN_L',   '点剑',   4, 3, 9, 22, 10, 6, 128, 132, 40, 4, 'stab', { cpush: -2, desc: '退潮轻击：快剑一点，顺手往回带' }),
    L2:  MV('MV_LAN_L2',  '回澜斩', 5, 3, 10, 22, 10, 6, 130, 120, 58, 4, 'hslash', { cpush: -2, desc: '横削回带' }),
    L3:  MV('MV_LAN_L3',  '挑浪',   6, 4, 15, 30, 13, 10, 126, 140, 82, 6, 'upslash', { cpush: -3, lift: 18, desc: '上挑一剑，把对手连水一起挑起' }),
    H:   MV('MV_LAN_H',   '澜涛斩', 9, 4, 16, 44, 18, 13, 152, 118, 64, 7, 'wslash', { advance: 30, cpush: -6, desc: '踏前一斩，把人拖到身边' }),
  },
  CH_YUE: {
    L:   MV('MV_YUE_L',   '捣锤',   7, 3, 13, 34, 13, 12, 132, 128, 48, 6, 'hthrust', { cpush: 5, desc: '锤头往前一捣' }),
    L2:  MV('MV_YUE_L2',  '横扫',   8, 3, 14, 34, 13, 12, 140, 118, 60, 6, 'hswing', { cpush: 6, desc: '抡锤横扫，碎石乱飞' }),
    L3:  MV('MV_YUE_L3',  '崩撩',   10, 4, 20, 46, 18, 18, 132, 140, 84, 8, 'hup', { cpush: 7, lift: 22, desc: '锤从下往上撩，把人砸上天' }),
    H:   MV('MV_YUE_H',   '镇岳锤', 15, 5, 22, 64, 23, 26, 176, 70, 110, 10, 'hammer', { cpush: 9, desc: '高举过头一锤砸地，震出裂地和碎岩' }),
  },
  CH_YING: {
    L:   MV('MV_YING_L',   '刺',     4, 2, 10, 24, 11, 7, 118, 130, 40, 4, 'stab', { cpush: 3, desc: '右手短刃一刺' }),
    L2:  MV('MV_YING_L2',  '反刺',   4, 2, 10, 22, 10, 7, 120, 128, 40, 4, 'bstab', { cpush: 3, desc: '左手反握再刺' }),
    L3:  MV('MV_YING_L3',  '双刃剪', 6, 3, 14, 32, 14, 10, 124, 122, 70, 6, 'xslash', { cpush: 7, desc: '双刃交叉一剪' }),
    H:   MV('MV_YING_H',   '月影斩', 9, 4, 16, 46, 18, 14, 150, 128, 84, 7, 'spinslash', { advance: 60, cpush: 6, lift: 14, desc: '跃身回旋，斩出一道暗月' }),
  },
  CH_LING: {
    L:   MV('MV_LING_L',   '叩铃',   6, 3, 11, 24, 10, 8, 150, 130, 52, 5, 'flick', { cpush: 3, desc: '叩响铃铛，音波在前方炸开（打得比拳远）' }),
    L2:  MV('MV_LING_L2',  '掷符',   6, 3, 12, 24, 10, 8, 158, 126, 52, 5, 'throwB', { cpush: 3, sfx: 'talis', desc: '甩出一张符，飞到前方爆开' }),
    L3:  MV('MV_LING_L3',  '震魂',   8, 4, 16, 32, 14, 12, 150, 140, 92, 7, 'bell', { cpush: 5, lift: 18, desc: '摇铃震出一柱音浪，把对手震上天' }),
    H:   MV('MV_LING_H',   '三符爆', 12, 4, 18, 46, 19, 15, 200, 120, 92, 8, 'throwF', { cpush: 7, sfx: 'talis', desc: '扇形甩出三张符，在远处一起炸开' }),
  },
  CH_SHUANG: {
    L:   MV('MV_SHUANG_L',   '霜刃',   5, 3, 10, 26, 11, 7, 140, 124, 52, 5, 'slash', { cpush: 4, desc: '长刀斜劈' }),
    L2:  MV('MV_SHUANG_L2',  '回刀',   5, 3, 11, 25, 11, 7, 142, 126, 56, 5, 'rslash', { cpush: 4, desc: '翻腕回刀，由下往上斜斩' }),
    L3:  MV('MV_SHUANG_L3',  '挑雪',   7, 4, 16, 34, 15, 12, 136, 140, 84, 7, 'upslash', { cpush: 5, lift: 18, desc: '刀锋上挑，带起一片冰棱' }),
    H:   MV('MV_SHUANG_H',   '寒江一闪', 12, 3, 18, 50, 20, 15, 210, 118, 52, 9, 'iai', { advance: 50, cpush: 6, desc: '踏前一闪，刀光拉过寒江横斩——打得最远的一刀' }),
  },
  CH_LEI: {
    L:   MV('MV_LEI_L',   '点枪',   6, 3, 12, 26, 11, 8, 156, 126, 40, 5, 'sthrust', { cpush: 4, desc: '长枪一点，打得最远的轻击' }),
    L2:  MV('MV_LEI_L2',  '连刺',   6, 3, 12, 26, 11, 8, 160, 132, 40, 5, 'sthrust2', { cpush: 4, desc: '收枪再刺，枪尖带电' }),
    L3:  MV('MV_LEI_L3',  '挑枪',   8, 4, 17, 36, 15, 12, 146, 140, 84, 7, 'supper', { cpush: 6, lift: 20, desc: '枪杆一挑，把对手挑上天' }),
    H:   MV('MV_LEI_H',   '雷贯',   11, 4, 19, 52, 20, 16, 214, 122, 46, 8, 'slunge', { advance: 40, cpush: 10, desc: '弓步突刺，枪尖放出一道雷光' }),
  },
};
const WP_SLOTS = new Set(['L', 'L2', 'L3', 'L4', 'H']);
for (const c of CHARS) {
  const W = WP_MOVES[c.id], o = c.moves; if (!W) continue;
  for (const k in W) Object.assign(W[k], { slot: k, cid: c.id, sfx: W[k].sfx || WP[c.id].sfx });
  W.L.next = 'L2'; W.L2.next = 'L3';
  for (const k of ['L', 'L2']) W[k].gap = Math.floor(W[k].recovery * .35);   // 没打中时：收招过了这几帧才能接下一段
  c.weapon = WP[c.id];
  c.moves = { L: W.L, L2: W.L2, L3: W.L3, H: W.H, S: o.S, FS: o.FS, ...(o.BS ? { BS: o.BS } : {}), FIN: o.FIN, ...(o.GRAB ? { GRAB: o.GRAB } : {}), ...(o.IAI ? { IAI: o.IAI } : {}), ...(o.SWAP ? { SWAP: o.SWAP } : {}), ...Object.fromEntries(['WL', 'WL2', 'WL3', 'WH', 'WS', 'WFS', 'WBS'].filter(k => o[k]).map(k => [k, o[k]])) };
}
Object.assign(MOVE_INPUT, { L: '轻击', L2: '轻击 · 第二段', L3: '轻击 · 第三段', H: '重击' });

/* ---- 兵器画法（角色自己的坐标，x 朝前） ---- */
const wpAng = (e, h) => Math.atan2(h[1] - e[1], h[0] - e[0]);
function wpJian(c, e, h, s, white, hot) {
  const L = 62 * s; c.save(); c.translate(h[0], h[1]); c.rotate(wpAng(e, h));
  if (!white) { c.strokeStyle = '#2cb7b2'; c.lineWidth = 2.2 * s; c.beginPath(); c.moveTo(-11 * s, 0); c.quadraticCurveTo(-18 * s, 6 * s + Math.sin(G.frame * .2) * 2 * s, -23 * s, 13 * s); c.stroke(); }
  c.strokeStyle = INK; c.lineWidth = 6 * s; line(c, [-11 * s, 0], [3 * s, 0]);
  c.strokeStyle = white ? '#fff' : '#1f3a3c'; c.lineWidth = 3.6 * s; line(c, [-10 * s, 0], [2.5 * s, 0]);
  c.fillStyle = white ? '#fff' : '#c9a24a'; c.strokeStyle = INK; c.lineWidth = 1.6 * s;
  c.beginPath(); c.moveTo(4 * s, -6.5 * s); c.lineTo(7 * s, -3 * s); c.lineTo(7 * s, 3 * s); c.lineTo(4 * s, 6.5 * s); c.lineTo(2.5 * s, 0); c.closePath(); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(7 * s, -2.6 * s); c.lineTo(L - 7 * s, -2.4 * s); c.lineTo(L, 0); c.lineTo(L - 7 * s, 2.4 * s); c.lineTo(7 * s, 2.6 * s); c.closePath();
  if (hot && !white) { c.shadowColor = '#8fe6dc'; c.shadowBlur = 12; }
  c.fillStyle = white ? '#fff' : '#eaf7f6'; c.fill(); c.shadowBlur = 0; c.strokeStyle = INK; c.lineWidth = 1.6 * s; c.stroke();
  if (!white) { c.strokeStyle = 'rgba(44,183,178,.85)'; c.lineWidth = 1.1 * s; line(c, [9 * s, 0], [L - 8 * s, 0]); }
  c.restore();
}
function wpHammer(c, e, h, s, white, hot) {
  c.save(); c.translate(h[0], h[1]); c.rotate(wpAng(e, h));
  c.strokeStyle = INK; c.lineWidth = 7.5 * s; line(c, [-18 * s, 0], [58 * s, 0]);
  c.strokeStyle = white ? '#fff' : '#6b4a2a'; c.lineWidth = 4.6 * s; line(c, [-17 * s, 0], [57 * s, 0]);
  if (!white) { c.strokeStyle = '#2a1d10'; c.lineWidth = 1.6 * s; for (const u of [-14, -9, -4]) line(c, [u * s, -2.6 * s], [(u + 2.5) * s, 2.6 * s]); }
  const x0 = 54 * s, x1 = 82 * s, y0 = -24 * s, y1 = 19 * s, r = 4 * s;
  if (hot && !white) { c.shadowColor = '#e0c48a'; c.shadowBlur = 14; }
  c.fillStyle = white ? '#fff' : '#8a7b63'; c.strokeStyle = INK; c.lineWidth = 2.6 * s;
  c.beginPath(); c.moveTo(x0, y0 + r); c.lineTo(x0 + r, y0); c.lineTo(x1 - r, y0); c.lineTo(x1, y0 + r); c.lineTo(x1, y1 - r); c.lineTo(x1 - r, y1); c.lineTo(x0 + r, y1); c.lineTo(x0, y1 - r); c.closePath(); c.fill(); c.shadowBlur = 0; c.stroke();
  if (!white) {
    c.fillStyle = '#c9a24a'; c.strokeStyle = INK; c.lineWidth = 1.3 * s;
    for (const bx of [x0 + 4 * s, x1 - 9 * s]) { c.beginPath(); c.rect(bx, y0 - 1 * s, 5 * s, y1 - y0 + 2 * s); c.fill(); c.stroke(); }
    c.fillStyle = 'rgba(216,196,154,.6)'; c.fillRect(x0 + 10 * s, y0 + 3 * s, 8 * s, 6 * s);
    c.strokeStyle = 'rgba(30,22,14,.7)'; c.lineWidth = 1.3 * s; line(c, [x0 + 12 * s, y1 - 4 * s], [x0 + 16 * s, y1 - 13 * s]); line(c, [x0 + 16 * s, y1 - 13 * s], [x0 + 13 * s, y1 - 18 * s]);
  }
  c.restore();
}
function wpSpear(c, e, h, s, white, hot) {
  c.save(); c.translate(h[0], h[1]); c.rotate(wpAng(e, h));
  c.strokeStyle = INK; c.lineWidth = 6 * s; line(c, [-74 * s, 0], [72 * s, 0]);
  c.strokeStyle = white ? '#fff' : '#3a2650'; c.lineWidth = 3.4 * s; line(c, [-73 * s, 0], [71 * s, 0]);
  if (!white) {
    c.strokeStyle = '#c2a33a'; c.lineWidth = 4.2 * s; for (const u of [-73, -4, 66]) line(c, [u * s, 0], [(u + 3) * s, 0]);
    c.strokeStyle = '#b48cff'; c.lineWidth = 2 * s; const sw = Math.sin(G.frame * .22) * 3 * s;
    for (const d of [-1, 1]) { c.beginPath(); c.moveTo(67 * s, 0); c.quadraticCurveTo(60 * s, d * 5 * s + sw, 52 * s, d * 9 * s + sw); c.stroke(); }
  }
  c.beginPath(); c.moveTo(70 * s, -4.5 * s); c.quadraticCurveTo(84 * s, -7 * s, 99 * s, 0); c.quadraticCurveTo(84 * s, 7 * s, 70 * s, 4.5 * s); c.closePath();
  if (hot && !white) { c.shadowColor = '#d9b8ff'; c.shadowBlur = 14; }
  c.fillStyle = white ? '#fff' : '#eef0ff'; c.fill(); c.shadowBlur = 0; c.strokeStyle = INK; c.lineWidth = 1.7 * s; c.stroke();
  if (!white) { c.strokeStyle = '#c2a33a'; c.lineWidth = 1.2 * s; line(c, [72 * s, 0], [94 * s, 0]); }
  if (hot && !white) { c.strokeStyle = '#fff6c4'; c.lineWidth = 1.6 * s; c.beginPath(); let x = 99 * s, y = 0; c.moveTo(x, y); for (let i = 0; i < 3; i++) { x += rand(4, 9) * s; y += rand(-6, 6) * s; c.lineTo(x, y); } c.stroke(); }
  c.restore();
}
function wpTalis(c, h, s, white) {
  c.save(); c.translate(h[0], h[1]); c.rotate(Math.sin(G.frame * .13) * .2);
  c.fillStyle = white ? '#fff' : '#f2dc8a'; c.strokeStyle = INK; c.lineWidth = 1.4 * s; c.beginPath(); c.rect(-5 * s, 2 * s, 10 * s, 24 * s); c.fill(); c.stroke();
  if (!white) { c.strokeStyle = '#c0392b'; c.lineWidth = 1.5 * s; line(c, [0, 5 * s], [0, 23 * s]); line(c, [-3 * s, 9 * s], [3 * s, 9 * s]); line(c, [-3 * s, 15 * s], [3 * s, 17 * s]); line(c, [-3 * s, 20 * s], [3 * s, 19 * s]); }
  c.restore();
}
function wpWrap(c, e, h, s, white) {
  const an = wpAng(e, h), L = Math.hypot(h[0] - e[0], h[1] - e[1]);
  c.save(); c.translate(e[0], e[1]); c.rotate(an);
  for (const u of [.5, .66, .82]) { c.strokeStyle = INK; c.lineWidth = 5.4 * s; line(c, [L * u, -6.4 * s], [L * u + 3 * s, 6.4 * s]); c.strokeStyle = white ? '#fff' : '#c23a22'; c.lineWidth = 3.2 * s; line(c, [L * u, -6 * s], [L * u + 3 * s, 6 * s]); }
  c.restore();
}
Object.assign(SK_PROP, {
  CH_JIN(c, f, k, s, front, white) { wpWrap(c, front ? k.fe : k.be, front ? k.fh : k.bh, s, white); if (!white) skFireFist(c, f, front ? k.fh : k.bh, s, front ? 0 : 2); },
  CH_LAN(c, f, k, s, front, white) { if (front) wpJian(c, k.fe, k.fh, s, white, skLive(f)); else if (!white) skWaterRing(c, f, k.bh, s, 1.6); },
  CH_YUE(c, f, k, s, front, white) { if (front) wpHammer(c, k.fe, k.fh, s, white, skLive(f)); else skBracer(c, k.be, k.bh, s, white); },
  CH_LING(c, f, k, s, front, white) { if (front) skBell(c, f, k, s, white); else wpTalis(c, k.bh, s, white); },
  CH_LEI(c, f, k, s, front, white) { if (front) wpSpear(c, k.fe, k.fh, s, white, skLive(f)); else skGauntlet(c, f, k.be, k.bh, s, white, false); },
});

/* ---- 新粒子：刀光弧、符纸 ---- */
const wpArc = (x, y, r, a0, a1, dir, col, col2, w, life = 12, delay = 0) => P_ADD({ k: 'arc', x, y, r, a0, a1, dir, col, col2, w, life, max: life, delay });
Object.assign(PDRAW, {
  arc(c, p, a) {
    const age = p.max - p.life, grow = Math.min(1, (age + 1) / 4), a1 = lerp(p.a0, p.a1, grow), n = 16, P = [], Q = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n, an = lerp(p.a0, a1, u), th = p.w * Math.pow(Math.sin(Math.PI * Math.min(.98, u * .9 + .08)), .7) * (.35 + .65 * u);
      P.push([Math.cos(an) * p.r, Math.sin(an) * p.r]); Q.push([Math.cos(an) * (p.r - th), Math.sin(an) * (p.r - th)]);
    }
    c.save(); c.translate(p.x, p.y); c.scale(p.dir, 1); c.globalAlpha = Math.min(1, a * 1.7);
    c.fillStyle = p.col; c.beginPath(); P.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); for (let i = n; i >= 0; i--) c.lineTo(Q[i][0], Q[i][1]); c.closePath(); c.fill();
    c.strokeStyle = p.col2; c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath(); P.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.stroke();
    c.restore();
  },
  talis(c, p, a) {
    c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.scale(p.sc || 1, p.sc || 1); c.globalAlpha = Math.min(1, a * 2);
    c.fillStyle = '#f2dc8a'; c.strokeStyle = INK; c.lineWidth = 1.5; c.beginPath(); c.rect(-12, -5, 24, 10); c.fill(); c.stroke();
    c.strokeStyle = '#c0392b'; c.lineWidth = 1.6; line(c, [-9, 0], [9, 0]); line(c, [-4, -3], [-4, 3]); line(c, [3, -3], [5, 3]);
    c.shadowColor = '#f0cf63'; c.shadowBlur = 10; c.strokeStyle = 'rgba(240,207,99,.8)'; c.lineWidth = 1; c.strokeRect(-13, -6, 26, 12); c.shadowBlur = 0;
    c.restore();
  },
  sonic(c, p, a) {
    const u = 1 - p.life / p.max; c.save(); c.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const v = clamp(u * 1.25 - i * .14, 0, 1); if (v <= 0) continue;
      const x = lerp(p.x0, p.x1, v), y = lerp(p.y0, p.y1, v), r = 12 + v * 30;
      c.globalAlpha = (1 - v * .5) * Math.min(1, a * 2); c.strokeStyle = i % 2 ? '#4fc08a' : '#f0cf63'; c.lineWidth = 5 - i * .8;
      c.beginPath(); c.arc(x - p.dir * r * .6, y, r, p.dir > 0 ? -.9 : Math.PI - .9, p.dir > 0 ? .9 : Math.PI + .9); c.stroke();
    }
    c.restore();
  },
  fu(c, p, a) {
    const age = p.max - p.life, k = Math.min(1, (age + 1) / 4), r = p.r * (.6 + .4 * k);
    c.save(); c.translate(p.x, p.y); c.globalAlpha = Math.min(1, a * 1.6); c.rotate(age * .08);
    c.strokeStyle = '#f0cf63'; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke();
    c.strokeStyle = '#c0392b'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, r * .78, 0, 7); c.stroke();
    for (let i = 0; i < 8; i++) { c.rotate(Math.PI / 4); line(c, [r * .78, 0], [r * (i % 2 ? .9 : 1), 0]); }
    c.rotate(-age * .08 - Math.PI * 2); njText(c, '爆', 0, r * .26, r * .7, '#f0cf63');
    c.restore();
  },
});
/* 符 / 音的爆点（delay 帧后炸开） */
function wpBurst(x, y, col, delay, paper) {
  skGlow(x, y, col, 70, 12, delay); skRing(x, y, col + '.95)', 6, 72, 13, delay); skRing(x, y, 'rgba(79,192,138,.85)', 4, 48, 11, delay + 1);
  for (let i = 0; i < 10; i++) { const an = rand(0, 6.28), v = rand(3, 8); P_ADD({ k: 'spark', x, y, vx: Math.cos(an) * v, vy: Math.sin(an) * v, g: .15, life: randi(12, 20), max: 20, col: i % 2 ? '#f0cf63' : '#fff6c4', sz: rand(2, 4), delay }); }
  if (paper) for (let i = 0; i < 8; i++) P_ADD({ k: 'chip', x: x + rand(-10, 10), y: y + rand(-10, 10), vx: rand(-5, 5), vy: -rand(1, 6), g: .25, life: 34, max: 34, col: i % 3 ? '#f2dc8a' : '#c0392b', sz: rand(3, 6), rot: rand(0, 6), vr: rand(-.3, .3), delay });
}
function wpScraps(x, y, n) { for (let i = 0; i < n; i++) P_ADD({ k: 'chip', x: x + rand(-10, 10), y: y + rand(-10, 10), vx: rand(-5, 5), vy: -rand(1, 6), g: .25, life: 34, max: 34, col: i % 3 ? '#f2dc8a' : '#c0392b', sz: rand(3, 6), rot: rand(0, 6), vr: rand(-.3, .3) }); }
function wpBoltH(x0, y, x1, col, w = 6) { const pts = [[x0, y]], n = 7; for (let i = 1; i <= n; i++) pts.push([lerp(x0, x1, i / n), y + (i < n ? rand(-12, 12) : 0)]); P_ADD({ k: 'bolt', x: x1, y, pts, w, life: 12, max: 12, col }); }

/* ---- 出招特效：tick(f, m, 招式位置, 招式帧, 判定中, 判定第一帧, 位置) ----
   q.hx/hy 刃尖，q.rx/ry 判定远端，q.cx/cy 肩部（挥砍弧线的圆心），q.F 朝向，q.s 缩放，q.g 地面 */
const WP_FX = {
  CH_JIN(f, m, sl, t, act, first, q) {
    const { hx, hy, F, s, g } = q;
    if (t < m.startup && t % 2) skFlame(hx, hy, 1, 5);
    if (act) skFlame(hx, hy, 1, sl === 'H' ? 10 : 6, F * 1.5);
    if (!first) return;
    if (sl === 'L' || sl === 'L2') { skRing(hx, hy, 'rgba(255,150,60,.85)', 4, 40, 10); for (let i = 0; i < 6; i++) P_ADD({ k: 'flame', x: hx, y: hy + rand(-6, 6), vx: F * rand(3, 8), vy: rand(-1.5, .5), g: -.05, life: randi(10, 16), max: 16, sz: rand(5, 9), col: i % 2 ? '#ff7a2a' : '#ffd36e' }); }
    else if (sl === 'L3') { for (let i = 0; i < 12; i++) P_ADD({ k: 'flame', x: hx + rand(-10, 10), y: hy + rand(0, 40), vx: rand(-1, 1), vy: -rand(4, 9), g: -.05, life: randi(14, 22), max: 22, sz: rand(7, 12), col: i % 3 ? '#ff7a2a' : '#ffd36e' }); skGlow(hx, hy, 'rgba(255,140,50,', 60, 12); }
    else if (sl === 'H') { for (let i = 0; i < 20; i++) P_ADD({ k: 'flame', x: hx, y: hy + rand(-16, 16), vx: F * rand(6, 15), vy: rand(-2.4, 1), g: -.05, life: randi(12, 20), max: 20, sz: rand(8, 14), col: i % 3 ? '#ff7a2a' : '#ffd36e' }); skGlow(q.rx, q.ry, 'rgba(255,130,40,', 90, 14); skRing(q.rx, q.ry, 'rgba(255,190,90,.9)', 10, 90, 14); }
  },
  CH_LAN(f, m, sl, t, act, first, q) {
    const { hx, hy, F, s, cx, cy } = q;
    if (act && t % 2) skDrops(hx, hy, 2, 4);
    if (!first) return;
    if (sl === 'L') { skSlash(hx - F * 40, hy, 0, 170, 'rgba(143,230,220,.6)', 10, 0, 10); skSlash(hx - F * 40, hy, 0, 160, 'rgba(255,255,255,.95)', 9, 0, 2.5); skDrops(hx, hy, 5, 5); }
    else if (sl === 'L2') { wpArc(cx, cy, 108 * s, -2.1, .55, F, 'rgba(63,180,184,.55)', 'rgba(235,255,252,.95)', 22 * s); skDrops(hx, hy, 7, 6); }
    else if (sl === 'L3') { wpArc(cx, cy, 104 * s, 1.0, -1.45, F, 'rgba(63,180,184,.55)', 'rgba(235,255,252,.95)', 22 * s); skDrops(hx, hy, 9, 7); }
    else if (sl === 'H') { wpArc(cx, cy, 150 * s, -2.3, .7, F, 'rgba(63,180,184,.6)', 'rgba(235,255,252,1)', 36 * s, 16); P_ADD({ k: 'wave', x: f.x + F * 90 * s, y: q.g + 2, vx: F * 3, dir: F, L: 120, h: 90, life: 20, max: 20 }); skDrops(q.rx, q.ry, 14, 8); skRing(q.rx, q.ry, 'rgba(223,243,239,.85)', 6, 70, 12); }
  },
  CH_YUE(f, m, sl, t, act, first, q) {
    const { hx, hy, F, s, g, cx, cy } = q;
    if (sl === 'H' && t <= m.startup && t % 3 === 1) P_ADD({ k: 'chip', x: f.x + rand(-60, 60), y: g - 4, vy: -rand(1.5, 3), g: .04, life: 30, max: 30, col: '#c2a77a', sz: rand(3, 6), rot: rand(0, 6), vr: rand(-.2, .2) });
    if (!first) return;
    if (sl === 'L') { skChips(hx, hy, 6, F); skRing(hx, hy, 'rgba(201,180,142,.85)', 6, 54, 10); }
    else if (sl === 'L2') { wpArc(cx, cy + 10 * s, 120 * s, -2.0, .6, F, 'rgba(120,98,66,.5)', 'rgba(232,214,170,.9)', 28 * s); skChips(hx, hy, 8, F); dust(f.x + F * 60, 4, g); }
    else if (sl === 'L3') { wpArc(cx, cy, 112 * s, 1.1, -1.5, F, 'rgba(120,98,66,.5)', 'rgba(232,214,170,.9)', 28 * s); skChips(hx, hy, 8, 0); dust(f.x + F * 50, 6, g); }
    else if (sl === 'H') {
      const x = f.x + F * 150 * s; skCrackG(x, g + 2, F); skCrackG(x, g + 2, -F); dust(x, 12, g); skChips(x, g - 10, 12, F);
      for (let i = 0; i < 4; i++) skSpike(x + F * (i * 26 - 10), g + 2, 30 + i * 14, 11 + i * 2, '#8a7b63', '#d8c49a', i * 2, 26, F * .18);
      skRing(x, g - 6, 'rgba(201,180,142,.9)', 10, 150, 16); shake(10);
    }
  },
  CH_YING(f, m, sl, t, act, first, q) {
    const { hx, hy, F, s, cx, cy } = q;
    if (act) skSmoke(hx, hy, 1, 9);
    if (!first) return;
    if (sl === 'L' || sl === 'L2') { skSlash(hx - F * 20, hy, 0, 120, 'rgba(24,28,58,.8)', 9, 0, 10); skSlash(hx - F * 20, hy, 0, 112, 'rgba(240,244,255,.95)', 8, 0, 2.5); }
    else if (sl === 'L3') { const x = f.x + F * 92 * s, y = f.y - 120 * s; for (const an of [.75, -.75]) { skSlash(x, y, an, 150, 'rgba(24,28,58,.85)', 13, 0, 12); skSlash(x, y, an, 140, 'rgba(230,236,255,.95)', 12, 1, 3); } }
    else if (sl === 'H') { wpArc(cx, cy, 128 * s, 1.3, -2.2, F, 'rgba(24,28,58,.75)', 'rgba(230,236,255,.95)', 30 * s, 16); wpArc(cx + F * 20 * s, cy, 110 * s, 1.2, -2.0, F, 'rgba(131,153,222,.4)', 'rgba(230,236,255,.7)', 14 * s, 14, 2); skSmoke(f.x, f.y - 60 * s, 5, 16); }
  },
  CH_LING(f, m, sl, t, act, first, q) {
    const { hx, hy, F, s, g, rx, ry } = q;
    if (t < m.startup && t % 4 === 1) skNote(hx, hy);
    if (!first) return;
    if (sl === 'L') { skRing(hx, hy, 'rgba(232,196,90,.85)', 4, 34, 8); P_ADD({ k: 'sonic', x: hx, y: hy, x0: hx, y0: hy, x1: rx, y1: ry, dir: F, life: 7, max: 7 }); wpBurst(rx, ry, 'rgba(240,207,99,', 3); skNote(rx, ry - 20); skNote(rx + F * 20, ry - 30, '#4fc08a'); }
    else if (sl === 'L2') { P_ADD({ k: 'talis', x: hx, y: hy, vx: (rx - hx) / 3, vy: (ry - hy) / 3, g: 0, life: 4, max: 4, rot: 0, vr: .35, sc: 1.5 }); wpBurst(rx, ry, 'rgba(240,207,99,', 3, true); }
    else if (sl === 'L3') { const x = f.x + F * 90 * s; for (let i = 0; i < 4; i++) skRing(x, f.y - (40 + i * 45) * s, i % 2 ? 'rgba(79,192,138,.8)' : 'rgba(232,196,90,.9)', 6, 60 + i * 8, 14, i * 2); for (let i = 0; i < 4; i++) skNote(x + rand(-30, 30), f.y - rand(60, 200) * s); }
    else if (sl === 'H') {
      for (const da of [-.18, 0, .18]) { const ty = ry + da * 180; P_ADD({ k: 'talis', x: hx, y: hy, vx: (rx - hx) / 4, vy: (ty - hy) / 4, g: 0, life: 5, max: 5, rot: da, vr: .3, sc: 1.6 }); wpBurst(rx, ty, 'rgba(240,207,99,', 4, true); }
      P_ADD({ k: 'fu', x: rx, y: ry, r: 70, life: 22, max: 22, delay: 4 }); skGlow(rx, ry, 'rgba(240,207,99,', 130, 16, 4); skRing(rx, ry, 'rgba(79,192,138,.85)', 10, 150, 18, 5);
    }
  },
  CH_SHUANG(f, m, sl, t, act, first, q) {
    const { hx, hy, F, s, g, cx, cy, rx, ry } = q;
    if (act) { if (t % 2) skFlakes(hx, hy, 1, 1.5); P_ADD({ k: 'dust', x: hx, y: hy, vx: rand(-.6, .6), vy: rand(-.6, .3), life: 20, max: 20, col: 'rgba(214,244,255,', sz: rand(4, 8) }); }
    if (sl === 'H' && t === 2) { skGlow(f.x - F * 10 * s, f.y - 95 * s, 'rgba(170,230,255,', 50, m.startup); }
    if (!first) return;
    if (sl === 'L') { wpArc(cx, cy, 118 * s, -2.0, .75, F, 'rgba(159,227,255,.5)', 'rgba(255,255,255,.95)', 24 * s); }
    else if (sl === 'L2') { wpArc(cx, cy, 118 * s, .9, -1.4, F, 'rgba(159,227,255,.5)', 'rgba(255,255,255,.95)', 24 * s); skFlakes(hx, hy, 4, 3); }
    else if (sl === 'L3') { wpArc(cx, cy, 112 * s, 1.2, -1.6, F, 'rgba(159,227,255,.5)', 'rgba(255,255,255,.95)', 26 * s); for (let i = 0; i < 3; i++) skSpike(f.x + F * (80 + i * 26) * s, g + 2, 34 + i * 12, 9, 'rgba(200,238,252,.95)', '#fff', i * 2, 26, F * .15); }
    else if (sl === 'H') {
      const x = f.x + F * 110 * s; skSlash(x, ry, 0, 280, 'rgba(159,227,255,.55)', 12, 0, 18); skSlash(x, ry, 0, 270, 'rgba(255,255,255,1)', 12, 0, 3);
      for (const an of [.6, -.6]) skSlash(rx, ry, an, 120, 'rgba(255,255,255,.95)', 10, 5, 3);
      skFlakes(rx, ry, 14, 5); skDim('rgba(150,205,232,', .18, 16);
    }
  },
  CH_LEI(f, m, sl, t, act, first, q) {
    const { hx, hy, F, s, cx, cy, rx, ry } = q;
    if (act) P_ADD({ k: 'zig', x: hx, y: hy, pts: skZig(hx, hy, 30), life: 5, max: 5, col: '#b98cff' });
    if (sl === 'H' && t < m.startup && t % 2) spark(hx, hy, '#ffe066', 1, 4);
    if (!first) return;
    if (sl === 'L' || sl === 'L2') { skSlash(hx - F * 60, hy, 0, 170, 'rgba(185,140,255,.55)', 9, 0, 9); skSlash(hx - F * 60, hy, 0, 160, 'rgba(255,246,196,.95)', 8, 0, 2.5); for (let i = 0; i < 2; i++) P_ADD({ k: 'zig', x: hx, y: hy, pts: skZig(hx, hy, 40), life: 7, max: 7, col: '#ffe066' }); }
    else if (sl === 'L3') { wpArc(cx, cy, 140 * s, 1.0, -1.5, F, 'rgba(138,79,181,.45)', 'rgba(255,246,196,.95)', 24 * s); for (let i = 0; i < 3; i++) P_ADD({ k: 'zig', x: hx, y: hy, pts: skZig(hx, hy, 50), life: 8, max: 8, col: i % 2 ? '#ffe066' : '#d9b8ff' }); }
    else if (sl === 'H') { wpBoltH(hx, hy, rx + F * 50, '#d9b8ff', 8); wpBoltH(hx, hy, rx + F * 30, '#fff6c4', 3); spark(rx, ry, '#ffe066', 10, 8); skRing(rx, ry, 'rgba(217,184,255,.9)', 6, 80, 12); skGlow(rx, ry, 'rgba(200,170,255,', 80, 12); }
  },
};
function wpTick(f, m, sl, t, act, first) {
  const fx = WP_FX[f.ch.id]; if (!fx) return;
  const [hx, hy] = skAt(f), F = f.face, zk = zs(f.z), s = f.ch.scale * zk, g = gy(f.z);
  const sh = skW(f, skel(f).sh);
  fx(f, m, sl, t, act, first, { hx, hy, F, s, g, rx: f.x + F * m.range * s * .82, ry: f.y - m.hbY * s, cx: sh[0], cy: sh[1] + 6 * s });
}
for (const id in WP_FX) { const S = SK[id]; if (!S) continue; const T = S.tick; S.tick = function (f, m, sl, t, act, first) { if (WP_SLOTS.has(sl)) return wpTick(f, m, sl, t, act, first); return T.call(this, f, m, sl, t, act, first); }; }

/* ---- 命中：按兵器种类追加刀痕 / 碎块 / 贯穿 / 符爆 ---- */
const WP_HIT = {
  blade(a, x, y, pw) { const r = rand(-.4, .4); skSlash(x, y, .7 + r, 80 + pw * 6, 'rgba(255,255,255,.95)', 10, 0, 3); skSlash(x, y, -.6 + r, 64 + pw * 5, a.col, 10, 1, 5); },
  blunt(a, x, y, pw) { skRing(x, y, 'rgba(239,233,223,.85)', 4, 40 + pw * 5, 10); },
  pierce(a, x, y, pw) { skSlash(x + a.face * 20, y, 0, 110 + pw * 6, 'rgba(255,246,196,.9)', 9, 0, 3); P_ADD({ k: 'zig', x, y, pts: skZig(x, y, 44), life: 7, max: 7, col: '#ffe066' }); },
  magic(a, x, y, pw) { skRing(x, y, 'rgba(240,207,99,.9)', 4, 50 + pw * 4, 12); wpScraps(x, y, 4); },
};
{ const H0 = hitFx; hitFx = function (a, x, y, pw) { H0(a, x, y, pw); const w = a.ch.weapon, m = a.move; if (w && m && WP_SLOTS.has(m.slot) && WP_HIT[w.kind]) { WP_HIT[w.kind](a, x, y, pw); SFX.play('h' + w.kind, pw); } }; }

/* ---- 兵器音效 ---- */
const WP_SFX = {
  fire(t) { this.noise(t, .14, 'lowpass', 1500, .2); this.tone(t, 300, 120, .12, 'sawtooth', .03); },
  blade(t) { this.noise(t, .1, 'bandpass', 2600, .14, 2); this.tone(t + .01, 2400, 1500, .12, 'triangle', .045); },
  heavy(t) { this.noise(t, .22, 'lowpass', 500, .3, .7); this.tone(t, 110, 55, .22, 'sine', .18); },
  pierce(t) { this.noise(t, .07, 'bandpass', 1800, .16, 3); this.tone(t, 900, 400, .07, 'sawtooth', .03); },
  chime(t) { this.tone(t, 1320, 1310, .35, 'sine', .1); this.tone(t, 1980, 1975, .28, 'sine', .05); },
  talis(t) { this.noise(t, .12, 'highpass', 4000, .12); this.tone(t + .05, 660, 990, .12, 'triangle', .05); },
  hblade(t) { this.noise(t, .09, 'highpass', 3500, .16); this.tone(t, 1800, 900, .1, 'triangle', .05); },
  hblunt(t) { this.noise(t, .12, 'lowpass', 700, .2); },
  hpierce(t) { this.noise(t, .06, 'bandpass', 2400, .14, 2); this.tone(t, 1200, 300, .08, 'sawtooth', .03); },
  hmagic(t) { this.tone(t, 990, 985, .22, 'sine', .07); this.noise(t, .08, 'highpass', 5000, .1); },
};
{ const P0 = SFX.play; SFX.play = function (k, p = 0) { const fn = WP_SFX[k]; if (!fn) return P0.call(this, k, p); if (!CFG.SOUND || !CFG.SFX_VOLUME || !this.c || G.demo) return; fn.call(this, this.c.currentTime, p); }; }

/* ---- 图标：轻击 / 重击换成兵器 ---- */
Object.assign(ICONS, {
  MV_LAN_L: { fam: 'CH_LAN', l: [
    ['M12 38L32 12', null, 'k', 7], ['M12 38L32 12', null, 'w', 3.4], ['M30.5 14L35 8L33.5 15.5Z', 'w', 'k', 1.5],
    ['M9.5 35.5L15 41M8.5 40.5L12 37', null, 'k', 4.2], ['M9.5 35.5L15 41', null, 'y', 2.4], ['M9 41C6.5 43 5 44.5 4 46', null, 'c', 2.2],
    ['M37 22C40 25 40.5 30 38 34', null, 'e', 2.4, .8]] },
  MV_LAN_H: { fam: 'CH_LAN', l: [
    ['M8 30C14 14 30 8 42 14', null, 'c', 6, .75], ['M8 30C14 14 30 8 42 14', null, 'w', 2],
    ['M14 40L33 18', null, 'k', 6.5], ['M14 40L33 18', null, 'w', 3], ['M31.5 20L36 14.5L34.5 21.5Z', 'w', 'k', 1.4], ['M11.5 37.5L17 43', null, 'y', 3]] },
  MV_YUE_L: { fam: 'CH_YUE', l: [
    ['M10 38L27 21', null, 'k', 7.5], ['M10 38L27 21', null, 'e', 4],
    ['M22 13L35 26L29 32L16 19Z', 'c', 'k', 2.4], ['M24 15L33 24', null, 'y', 2.4], ['M18 21L27 30', null, 'y', 2.4]] },
  MV_YUE_H: { fam: 'CH_YUE', l: [
    ['M6 42L42 42', null, 'k', 3], ['M10 42L15 36L20 42M28 42L33 35L38 42', 'e', 'k', 1.6],
    ['M30 8L18 30', null, 'k', 7.5], ['M30 8L18 30', null, 'e', 4], ['M8 24L22 31L18 40L4 33Z', 'c', 'k', 2.4], ['M9 27L20 33', null, 'y', 2.2]] },
  MV_YING_L: { fam: 'CH_YING', l: [
    ['M8 32L30 16', null, 'k', 5.5], ['M8 32L30 16', null, 'e', 2.6], ['M28 16.5L38 10L32 19Z', 'w', 'k', 1.4],
    ['M14 38L36 30', null, 'k', 5.5], ['M14 38L36 30', null, 'e', 2.6], ['M34 30L44 28.5L36 33Z', 'w', 'k', 1.4]] },
  MV_YING_H: { fam: 'CH_YING', l: [
    ['M10 36C8 20 20 8 36 10C24 14 18 24 20 36Z', 'd', 'c', 2.4], ['M12 34C11 22 20 12 33 11', null, 'w', 2],
    ['M26 34L38 22', null, 'k', 5], ['M26 34L38 22', null, 'e', 2.4], ['M37 22.5L42 17L39.5 24Z', 'w', 'k', 1.2]] },
  MV_LING_L: { fam: 'CH_LING', l: [
    [icT(MO.BELL, 16, 26, 1), 'y', 'k', 2], ['M27 20C30 23 30 29 27 32M32 16C37 21 37 31 32 36M37 12C44 19 44 33 37 40', null, 'e', 2.4]] },
  MV_LING_H: { fam: 'CH_LING', l: [
    ['M8 30L20 26L21 30L9 34Z', 'p', 'k', 1.4], ['M10 21L22 19L22.5 23L10.5 25Z', 'p', 'k', 1.4], ['M9 39L21 33L23 36.5L11 42.5Z', 'p', 'k', 1.4],
    ['M13 28L17 31M14 21L18 23M14 38L18 37', null, 'r', 1.4], [icT(MO.STAR4, 34, 28, 1.05), 'y', 'k', 1.6], [icT(MO.STAR4, 34, 28, .5), 'w']] },
  MV_SHUANG_L: { fam: 'CH_SHUANG', l: [
    ['M8 40C14 24 26 12 42 8C30 16 20 28 14 42Z', 'w', 'k', 1.8], ['M10 38C16 25 26 15 38 10', null, 'c', 1.6], ['M6 42L11 37', null, 'k', 5], ['M6 42L11 37', null, 'y', 2.4]] },
  MV_SHUANG_H: { fam: 'CH_SHUANG', l: [
    ['M4 26L44 26', null, 'c', 7, .55], ['M4 26L44 26', null, 'w', 2.4], ['M10 34L32 32C36 31.5 39 30 41 28L32 34.5L10 36.5Z', 'w', 'k', 1.6], ['M6 37L11 34.5', null, 'y', 3]] },
  MV_LEI_L: { fam: 'CH_LEI', l: [
    ['M5 36L34 18', null, 'k', 5.5], ['M5 36L34 18', null, 'd', 2.8], ['M32 18.5L43 11L36 22Z', 'w', 'k', 1.5], ['M30 19L26 15M30 21L27 26', null, 'c', 2], ['M43 11L46 8', null, 'y', 2]] },
  MV_LEI_H: { fam: 'CH_LEI', l: [
    ['M4 30L26 30', null, 'k', 5.5], ['M4 30L26 30', null, 'd', 2.8], ['M25 26.5L36 30L25 33.5Z', 'w', 'k', 1.5],
    ['M36 30L39 24L41 33L44 27', null, 'y', 2.6], ['M30 22L33 18M30 38L33 42', null, 'c', 2]] },
});
for (const c of CHARS) for (const k of ['L2', 'L3']) ICONS[c.moves[k].id] = ICONS[c.moves.L.id];

