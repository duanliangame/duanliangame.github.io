/* ---------- 技能化：每人三个技能（特技 / 前+特技 / 后+特技）+ 终结技 ----------
   技能不再只是拳脚：飞行物、贴地冲击波、范围爆发、持续区域、陷阱、延时落雷、雷球、护体、穿身冲刺……
   有冷却；命中照样起手或接续连段。全部用确定的数值推进（不碰 rand），联机双方结果一致。 */
const HITM = (id, name, dmg, mom, grd, hitstop, extra = {}) => MV(id, name, 0, 1, 0, dmg, mom, grd, 0, extra.hbY || 115, 60, hitstop, 'punch', { cpush: 6, ...extra });
const CASTM = (id, name, startup, active, recovery, pose, extra = {}) => MV(id, name, startup, active, recovery, 0, 0, 0, 0, 110, 60, 0, pose, { cpush: 0, ...extra });
const KIT = {
  CH_JIN: {
    S: CASTM('MV_JIN_S', '炎弹', 12, 2, 16, 'palm', { cd: 90, sk: { type: 'proj', spd: 14, hy: 122, w: 26, life: 52 }, hit: HITM('MV_JIN_S', '炎弹', 56, 24, 18, 8, { cpush: 8 }), ai: [260, 680], desc: '向前射出一枚火球，命中就起手（连段中也能接）' }),
    FS: MV('MV_JIN_FS', '炎跃', 9, 8, 20, 54, 23, 18, 132, 112, 62, 8, 'lunge', { advance: 170, cd: 150, trail: 'fire', desc: '烈焰突进撞上去，身后留下一道火路：踩在上面持续灼烧', ai: [140, 300] }),
    BS: CASTM('MV_JIN_BS', '火环', 8, 4, 18, 'win', { cd: 240, sk: { type: 'ring', r0: 40, r1: 175, dur: 12 }, hit: HITM('MV_JIN_BS', '火环', 40, 18, 14, 7, { cpush: 12, lift: 18 }), ai: [0, 150], desc: '身周炸开一圈火环，前后贴身的对手都会被打到' }),
  },
  CH_LAN: {
    S: MV('MV_LAN_S', '卷流', 9, 6, 16, 46, 21, 0, 146, 110, 96, 8, 'spin', { cd: 90, cpush: -16, desc: '退潮特技：旋身卷剑，把人往身边带', ai: [0, 150] }),
    WS: CASTM('MV_LAN_WS', '潮涌', 10, 2, 14, 'palm', { cd: 100, cdSlot: 'S', sk: { type: 'proj', spd: 11, hy: 40, w: 34, life: 56, ground: true }, hit: HITM('MV_LAN_WS', '潮涌', 46, 22, 16, 8, { lift: 30, hbY: 70 }), ai: [200, 620], desc: '涨潮特技：贴地推出一道浪（唯一飞行物）' }),
    WFS: MV('MV_LAN_WFS', '拍岸', 12, 6, 20, 48, 22, 0, 212, 92, 112, 10, 'spin', { cd: 120, cdSlot: 'FS', cpush: 34, lift: 22, desc: '涨潮前 + 特技：大浪横扫，把人远远推开' }),
    WBS: MV('MV_LAN_WBS', '水墙', 9, 10, 18, 30, 14, 0, 134, 110, 172, 8, 'palm', { cd: 240, cdSlot: 'BS', cpush: 46, wall: true, desc: '涨潮后 + 特技：身前立起水墙，挡掉飞行物、把人推开' }),
    WL: MV('MV_LAN_WL', '推浪', 6, 3, 12, 26, 12, 0, 172, 130, 46, 5, 'stab', { cpush: 10, next: 'WL2', gap: 4, desc: '涨潮轻击：长而推' }),
    WL2: MV('MV_LAN_WL2', '叠浪', 7, 3, 13, 28, 12, 0, 176, 120, 60, 6, 'hslash', { cpush: 10, next: 'WL3', gap: 4, desc: '涨潮轻击第二段' }),
    WL3: MV('MV_LAN_WL3', '掀浪', 8, 4, 18, 38, 16, 0, 166, 140, 86, 7, 'upslash', { cpush: 10, lift: 18, desc: '涨潮轻击第三段' }),
    WH: MV('MV_LAN_WH', '大潮斩', 12, 4, 20, 58, 24, 0, 216, 118, 66, 9, 'wslash', { advance: 50, cpush: 16, desc: '涨潮重击：踏前劈出一道大潮' }),
    FS: MV('MV_LAN_FS', '逐浪', 8, 9, 16, 46, 20, 14, 132, 110, 62, 7, 'lunge', { advance: 230, cpush: 4, phase: true, invF: 6, cd: 120, desc: '踏浪冲过对手身边，可以穿到对方背后，开头无敌', ai: [120, 300] }),
    BS: CASTM('MV_LAN_BS', '漩涡', 10, 2, 16, 'spin', { cd: 300, sk: { type: 'zone', zk: 'pull', dx: 230, r: 120, life: 100 }, hit: HITM('MV_LAN_BS', '漩涡', 50, 24, 20, 9, { lift: 30 }), ai: [180, 380], desc: '在前方放一个漩涡，把对手往中间吸，1.5 秒后爆开' }),
  },
  CH_YUE: {
    S: CASTM('MV_YUE_S', '地裂', 16, 2, 22, 'stomp', { armor: true, cd: 120, sk: { type: 'proj', spd: 12, hy: 30, w: 30, life: 42, ground: true }, hit: HITM('MV_YUE_S', '地裂', 70, 28, 30, 11, { lift: 34, cpush: 10, hbY: 60 }), ai: [160, 520], desc: '跺地让一排石刺沿地面冲出去，把对手顶上天（可侧闪；出招前霸体）' }),
    FS: MV('MV_YUE_FS', '山崩', 15, 9, 24, 68, 26, 26, 140, 115, 72, 10, 'shoulder', { advance: 150, cpush: 7, armor: true, cd: 150, desc: '霸体冲撞，硬吃一下也要撞上去', ai: [120, 290] }),
    BS: CASTM('MV_YUE_BS', '石肤', 10, 2, 16, 'call', { cd: 600, sk: { type: 'buff', dur: 300 }, ai: [150, 420], desc: '全身覆上石甲 5 秒：第一下攻击硬吃不被打断，之后受到的伤害 -20%' }),
    GRAB: MV('MV_YUE_GRAB', '崩山投', 18, 4, 36, 150, 45, 0, 108, 110, 150, 16, 'yGrab', { throw: true, grab: true, cpush: 0, zr: 24, cd: 240, cdSlot: 'G', desc: '贴身时按特技：抱起对手砸在地上。起手慢，拆不了、挡不住' }),
  },
  CH_YING: {
    S: CASTM('MV_YING_S', '影镖', 8, 2, 12, 'stab', { cd: 90, sk: { type: 'proj', spd: 17, hy: 118, w: 22, life: 80, back: 24 }, hit: HITM('MV_YING_S', '影镖', 34, 16, 10, 6, { cpush: 4 }), ai: [180, 520], desc: '掷出回旋镖，飞出去再飞回来，来回各能打一下' }),
    FS: MV('MV_YING_FS', '掠影', 8, 9, 18, 50, 21, 16, 132, 112, 60, 7, 'lunge', { advance: 200, cpush: 4, cd: 110, desc: '化作暗影疾冲斩上去', ai: [120, 320] }),
    BS: MV('MV_YING_BS', '退影斩', 8, 4, 18, 44, 18, 0, 176, 112, 70, 7, 'xslash', { cpush: 4, advance: -56, invF: 4, cd: 120, desc: '边后跃边回斩，脱身顺手带一刀', ai: [0, 150] }),
    SWAP: MV('MV_YING_SWAP', '换位', 8, 0, 10, 0, 0, 0, 0, 0, 0, 0, 'lungeW', { swap: true, cpush: 0, cd: 60, cdSlot: 'W', desc: '和影印对调位置，换位瞬间无敌' }),
  },
  CH_LING: {
    S: CASTM('MV_LING_S', '音浪', 12, 4, 18, 'bell', { cd: 120, sk: { type: 'ring', r0: 50, r1: 235, dur: 16 }, hit: HITM('MV_LING_S', '音浪', 52, 22, 20, 9), ai: [0, 230], desc: '摇铃震出一圈音浪，前后都能打到' }),
    FS: CASTM('MV_LING_FS', '声刃', 9, 2, 14, 'punch', { cd: 80, sk: { type: 'proj', spd: 16, hy: 118, w: 26, life: 30 }, hit: HITM('MV_LING_FS', '声刃', 40, 18, 14, 7), ai: [180, 480], desc: '弹出一道声波刃，射程中等、速度快' }),
    BS: CASTM('MV_LING_BS', '镇魂铃', 10, 2, 16, 'palm', { cd: 300, sk: { type: 'zone', zk: 'trap', dx: 210, r: 62, life: 360, arm: 20 }, hit: HITM('MV_LING_BS', '镇魂铃', 48, 26, 0, 10, { hbY: 90 }), ai: [160, 420], desc: '在前方放一口小铃（同时只能有一口），对手踩到就被定住、直接起手，持续 6 秒' }),
  },
  CH_SHUANG: {
    S: CASTM('MV_SHUANG_S', '冰锥', 11, 2, 15, 'slash', { cd: 90, sk: { type: 'proj', spd: 15, hy: 120, w: 24, life: 42 }, hit: HITM('MV_SHUANG_S', '冰锥', 44, 20, 16, 8, { freeze: true }), ai: [220, 620], desc: '甩出冰锥，命中叠寒气；寒气满 5 层时冰封对手' }),
    FS: MV('MV_SHUANG_FS', '冰棱突', 11, 8, 20, 52, 22, 16, 205, 112, 62, 8, 'stab', { advance: 120, cd: 100, desc: '长距离冰棱突刺', ai: [150, 330] }),
    BS: CASTM('MV_SHUANG_BS', '霜域', 10, 2, 18, 'upslash', { cd: 360, sk: { type: 'zone', zk: 'frost', dx: 180, r: 165, life: 240 }, ai: [120, 360], desc: '在前方铺开一片霜域 4 秒：站在里面的对手不断叠寒气、行动变慢' }),
    IAI: MV('MV_SHUANG_IAI', '拔刀斩', 9, 4, 22, 50, 18, 0, 196, 108, 84, 12, 'iCut', { cpush: 10, advance: 50, iai: true, freeze: false, desc: '松开专属键时出鞘一斩；蓄锋越满伤害越高' }),
  },
  CH_LEI: {
    S: CASTM('MV_LEI_S', '落雷', 12, 2, 18, 'call', { cd: 120, sk: { type: 'strike', r: 80, delay: 26 }, hit: HITM('MV_LEI_S', '落雷', 62, 24, 22, 9, { lift: 26 }), ai: [0, 900], desc: '在对手脚下标记，约 0.4 秒后降下落雷——看到标记赶紧走开' }),
    FS: MV('MV_LEI_FS', '奔雷', 9, 8, 22, 56, 23, 18, 138, 112, 62, 8, 'lunge', { advance: 230, phase: true, invF: 4, cd: 110, desc: '化作电光冲过对手，开头无敌', ai: [140, 330] }),
    BS: CASTM('MV_LEI_BS', '雷球', 10, 2, 16, 'palm', { cd: 360, sk: { type: 'orb', spd: 4.5, hy: 120, r: 115, life: 130, every: 24 }, hit: HITM('MV_LEI_BS', '雷球', 22, 12, 8, 5), ai: [160, 500], desc: '放出一颗缓慢前进的雷球，每 0.4 秒电一下附近的对手' }),
  },
};
for (const c of CHARS) { const K = KIT[c.id]; for (const k in K) { const m = K[k]; m.slot = k; m.cid = c.id; if (m.hit) { m.hit.slot = k; m.hit.cid = c.id; } c.moves[k] = m; } }
Object.assign(MOVE_INPUT, { WL: '涨潮 · 轻击', WL2: '涨潮 · 轻击第二段', WL3: '涨潮 · 轻击第三段', WH: '涨潮 · 重击', WS: '涨潮 · 特技', WFS: '涨潮 · 前 + 特技', WBS: '涨潮 · 后 + 特技', GRAB: '贴身 + 特技', IAI: '按住专属键后松开', SWAP: '专属键（场上有影印时）' });
Object.assign(ICONS, { MV_YUE_GRAB: ICONS.MV_THROW, MV_SHUANG_IAI: ICONS.MECH_PARRY, MV_YING_SWAP: ICONS.MECH_SHADOW, MV_LAN_WL: ICONS.MV_LAN_L, MV_LAN_WL2: ICONS.MV_LAN_L, MV_LAN_WL3: ICONS.MV_LAN_L, MV_LAN_WH: ICONS.MV_LAN_H, MV_LAN_WS: ICONS.MV_LAN_S, MV_LAN_WFS: ICONS.MV_LAN_FS, MV_LAN_WBS: ICONS.MV_LAN_S, MECH_SKILL: ICONS.MECH_CANCEL, MV_JIN_BS: ICONS.MECH_EMBER, MV_LAN_BS: ICONS.MV_LAN_S, MV_YUE_BS: ICONS.MECH_ARMOR, MV_LING_BS: ICONS.MECH_BELL, MV_SHUANG_BS: ICONS.MECH_FROST, MV_LEI_BS: ICONS.MECH_THUNDER });
Object.assign(MOVE_INPUT, { S: '特技（技能一）', FS: '前 + 特技（技能二）', BS: '后 + 特技（技能三）', FIN: '奥义（连段中）' });
const SK_SLOTS = [['S', '特'], ['FS', '前特'], ['BS', '后特']];

/* 冷却：startMove 里调用；冷却中返回 false（真人会看到提示） */
function skCanCast(f, m) {
  if (!m.cd) return true;
  const slot = m.cdSlot || m.slot, left = (f.cd && f.cd[slot]) || 0;
  if (left > 0) { if (isHuman(f) && f.denyT < G.frame) { f.denyT = G.frame + 30; pop(`${m.name} 冷却中 ${(left / 60).toFixed(1)} 秒`, f.x, f.y - 240, MUTE, 20); } return false; }
  f.cd[slot] = m.cd; return true;
}
function skCdTick(f) { if (!f.cd) f.cd = { S: 0, FS: 0, BS: 0 }; for (const k in f.cd) if (f.cd[k] > 0) f.cd[k]--; if (f.stoneT > 0) f.stoneT--; }

/* 出招到判定帧时放出技能；冲刺类在结束时留下火路 */
function skKit(f) {
  const m = f.move; if (!m || f.state !== 'ST_ATTACK') return;
  if (m.sk && f.mt === m.startup + 1) skSpawn(f, m);
  if (m.trail === 'fire' && f.mt === m.startup + m.active + 1) {
    const x0 = f.castX ?? f.x, x1 = f.x, cx = (x0 + x1) / 2, r = Math.max(60, Math.abs(x1 - x0) / 2 + 30);
    G.ents.push({ id: 'SK', sk: 'zone', zk: 'burn', owner: f, cast: f.serial, face: f.face, cid: f.ch.id, x: cx, z: f.z, y: gy(f.z), r, life: 130, t: 0, alpha: 1, under: true, hm: HITM('MV_JIN_FS_B', '火路', 8, 6, 0, 2, { cpush: 0 }) });
  }
}
function skSpawn(f, m) {
  const F = f.face, sc = f.ch.scale; let s = m.sk, hm = m.hit, boost = 1;
  if (f.zlv) { if (hm) hm = { ...hm, zlv: f.zlv }; s = chargeSk(s, f.zlv); }   // 雷：段数放大技能
  if (f.onBeat && hm) hm = { ...hm, beat: true };   // 铃：踩拍放出的技能
  if (f.moonShot && m === f.ch.moves.S && hm) { f.moonShot = false; boost = 1.25; hm = { ...hm, dmg: Math.round(hm.dmg * CFG.LAST_DMG), moon: true }; pop('满月矢', f.x, f.y - 250, f.col, 30, FB); emit('EV_MECH', { who: f.idx, text: '箭袋 · 满月矢' }); }
  const b = { id: 'SK', sk: s.type, owner: f, cast: f.serial, face: F, cid: f.ch.id, z: f.z, t: 0, alpha: 1, hm };
  if (s.type === 'proj') { const hy = s.vh ? (gy(f.z) - f.y) + s.hy * sc : s.hy * sc; G.ents.push({ ...b, x: f.x + F * 56 * sc, hy, y: gy(f.z) - hy, vx: F * s.spd * boost, vh: s.vh || 0, w: s.w, life: s.life, ground: !!s.ground, back: s.back || 0 }); }   // vh：从空中斜向下
  else if (s.type === 'ring') G.ents.push({ ...b, x: f.x, y: gy(f.z), r: s.r0, r0: s.r0, r1: s.r1, dur: s.dur, life: s.dur + 12, under: true });
  else if (s.type === 'zone') {
    if (s.zk === 'trap') for (const e of G.ents) if (e.id === 'SK' && e.zk === 'trap' && e.owner === f) e.life = Math.min(e.life, e.t + 8);
    G.ents.push({ ...b, zk: s.zk, x: clamp(f.x + F * s.dx, CFG.WALL_L + 40, CFG.WALL_R - 40), y: gy(f.z), r: s.r, life: s.life, arm: s.arm || 0, under: true });
  }
  else if (s.type === 'strike') { const op = G.f[1 - f.idx], dl = op.chainedBy === f ? 8 : s.delay; G.ents.push({ ...b, x: op.x, z: op.z, y: gy(op.z), r: s.r, delay: dl, life: dl + 18, under: true }); }   // 连段中目标被锁定，落雷来得更快
  else if (s.type === 'orb') G.ents.push({ ...b, x: f.x + F * 70 * sc, hy: s.hy, y: gy(f.z) - s.hy, vx: F * s.spd, r: s.r, every: s.every, life: s.life });
  else if (s.type === 'buff') { f.stoneT = s.dur; f.stoneUsed = false; }
  else if (s.type === 'pup') pupSummon(f);
  else if (s.type === 'reel') pupReelStart(f);   // 傀·收线
  else if (s.type === 'wall') wallPlant(f);   // 磐·立盾
}
/* 技能打到人：起手 / 接续连段 / 被霸体吃下 */
function skHitE(f, op, hm, e) {
  if (op.state === 'ST_KO' || op.inv > 0 || f.chainedBy || (op.chainedBy && op.chainedBy !== f)) return false;
  // 磐举盾：飞行物按来向算，范围 / 雷球按中心算；落雷和地上的阵法挡不住
  if (e.sk !== 'strike' && e.sk !== 'zone' && tryGuard(f, op, hm, e.sk === 'proj' ? op.x - (Math.sign(e.vx) || e.face) * 100 : e.x, false)) {
    if (f.serial === e.cast && f.state === 'ST_ATTACK') f.hitDone = true;
    return 'block';
  }
  const dir = op.x >= e.x ? 1 : -1;
  let res;
  if (f.chain && f.chain.target === op) { chainHit(f, op, hm); res = 'hit'; }
  else if (op.state === 'ST_ATTACK' && op.move && (op.move.armor || op.berserk > 0) && op.mt <= op.move.startup && !op.armorUsed && !(hm.zlv >= 3)) { armorHit(f, op, hm); return 'armor'; }
  else { onHit(f, op, hm); res = 'hit'; }
  if (f.serial === e.cast && f.state === 'ST_ATTACK') f.hitDone = true;
  const c = f.chain;
  if (c && c.target === op && !hm.near) { const d = Math.abs(f.x - op.x); if (d > 220) op.stun = op.stunMax = op.stun + Math.round(clamp((d - 200) / 6, 0, 48)); }   // 远距离命中：硬直更长，方便追上去
  return res;
}
const skInside = (op, e, rx, rz) => Math.abs(op.x - e.x) < rx + 30 * op.ch.scale && Math.abs(op.z - e.z) < rz;
function skUpd(e, f, op) {
  const can = op.state !== 'ST_KO' && op.inv <= 0 && !f.chainedBy && !(op.chainedBy && op.chainedBy !== f) && G.rs === 'RS_FIGHT';
  if (e.sk === 'proj') {
    if (e.done) return;
    if (e.vh) { e.hy -= e.vh; if (e.hy <= 12) { e.done = true; e.life = e.t + 8; spark(e.x, gy(e.z) - 6, '#f4e4b8', 10, 6); return; } }   // 斜射落地
    e.x += e.vx; e.y = gy(e.z) - e.hy;
    if (pillarAt(e.x, e.z)) { e.done = true; e.life = e.t + 10; spark(e.x, e.y, BONE, 10, 6); SFX.play('block'); return; }   // v4.0 石柱挡飞行物
    if (e.back) { if (e.t === e.back) { e.vx = -e.vx; e.hitDone = false; e.ret = true; } if (e.ret && Math.abs(e.x - f.x) < 50) { e.life = e.t; return; } }
    if (!e.hitDone && op.inv > 0 && op.dodgeEnt !== e && op.state === 'ST_ATTACK' && op.move && (op.move.side || op.move.dash < 0) && !(op.chainedBy && op.chainedBy !== f)) { const r = hurtRect(op), py = e.ground ? gy(op.z) - 50 : e.y; if (r && r.l < e.x + e.w && r.r > e.x - e.w && r.t < py && r.b > py && Math.abs(op.z - e.z) <= 64) { op.dodgeEnt = e; evade(op, f); } }   // 闪避飞行物
    if (!e.hitDone && can && (!e.ground || op.y > gy(op.z) - 50) && hitAt(e.x, e.ground ? gy(op.z) - 50 : e.y, e.w, op, e, 24)) {
      const r = skHitE(f, op, e.hm, e);
      if (r) { e.hitDone = true; if (!e.back || r === 'parry' || r === 'block') { e.done = true; e.life = e.t + 10; } skImpact(e, op); }
    }
    else if (!e.hitDone && op.pup && pupStrike(f, op, e.hm, { l: e.x - e.w, r: e.x + e.w, t: (e.ground ? gy(e.z) - 50 : e.y) - 2, b: (e.ground ? gy(e.z) - 50 : e.y) + 2 }, e.z, e.x - e.vx)) { e.hitDone = true; e.done = true; e.life = e.t + 10; skImpact(e, op); return; }
    for (const o of G.ents) if (o !== e && o.id === 'SK' && o.sk === 'proj' && o.owner !== f && !o.done && !o.ground && !e.ground && Math.abs(o.x - e.x) < 40 && Math.abs(o.z - e.z) < 30) {
      o.done = e.done = true; o.life = o.t + 10; e.life = e.t + 10; spark((o.x + e.x) / 2, e.y, BONE, 14, 8); ring((o.x + e.x) / 2, e.y, BONE, 6, 70, 12); SFX.play('block'); break;
    }
    if (e.x < CFG.WALL_L - 120 || e.x > CFG.WALL_R + 120) e.life = e.t;
    skTrailFx(e);
  }
  else if (e.sk === 'ring') {
    const u = Math.min(1, e.t / e.dur); e.r = lerp(e.r0, e.r1, 1 - (1 - u) * (1 - u));
    if (!e.hitDone && can && e.t <= e.dur && skInside(op, e, e.r, e.r * .3 + 18) && op.y > gy(op.z) - 150) { if (skHitE(f, op, e.hm, e)) e.hitDone = true; }
    if (!e.pupHit && e.t <= e.dur && pupInArea(op, e, e.r, e.r * .3 + 18) && pupStrike(f, op, e.hm, pupRect(op.pup), op.pup.z, e.x)) e.pupHit = true;
  }
  else if (e.sk === 'zone') {
    const inside = skInside(op, e, e.r, e.r * .3 + 16);
    if (e.zk === 'burn') {
      if (e.t % 30 === 15 && can && inside && op.grounded) {
        if (op.chainedBy === f) chainHit(f, op, e.hm);
        else { op.hp = Math.max(1, op.hp - e.hm.dmg * gearDef(op)); op.trail = Math.max(op.trail, op.hp); op.flash = 2; pop(`灼烧 -${e.hm.dmg}`, op.x, op.y - 220, '#ffb347', 20, FN); }
      }
      if (G.frame % 3 === 0) skFlame(e.x + rand(-e.r, e.r), e.y - 4, 1, 9, 0, .4);
    }
    else if (e.zk === 'pull') {
      if (can && !op.chainedBy && Math.abs(op.x - e.x) < e.r * 2 && Math.abs(op.z - e.z) < 60 && op.grounded && e.t < e.life - 12) { const dx = e.x - op.x; op.x += Math.sign(dx) * Math.min(Math.abs(dx), 2.2); setZ(op, op.z + clamp(e.z - op.z, -.9, .9)); }
      if (e.t === e.life - 12) { if (can && inside) skHitE(f, op, e.hm, e); skDrops(e.x, e.y - 40, 26, 10); ring(e.x, e.y - 40, 'rgba(143,230,220,.9)', 10, e.r * 1.4, 16); }
    }
    else if (e.zk === 'frost') {
      if (inside && op.grounded && op.state !== 'ST_KO') { op.frostT = 0; if (e.t % 45 === 20) { op.frost = Math.min(CFG.FROST_MAX, (op.frost || 0) + 1); skFlakes(op.x, op.y - 90, 5, 2); } }
      if (G.frame % 4 === 0) skFlakes(e.x + rand(-e.r, e.r), e.y - rand(0, 40), 1, 1);
    }
    else if (e.zk === 'trap') {
      if (e.t > e.arm && !e.done && can && inside && op.grounded) { const r = skHitE(f, op, e.hm, e); if (r) { e.done = true; e.life = e.t + 14; for (let i = 0; i < 3; i++) skRing(e.x, e.y - 40, i % 2 ? 'rgba(79,192,138,.85)' : 'rgba(232,196,90,.9)', 8, 150 + i * 40, 18, i * 4); } }
    }
  }
  else if (e.sk === 'strike') {
    if (e.t === e.delay) { skBolt(e.x, e.y - 6, 1.2 + .25 * (e.hm.zlv || 0), e.hm.zlv ? '#ffe066' : '#d9b8ff'); shake(6); if (can && skInside(op, e, e.r, 30)) skHitE(f, op, e.hm, e); if (pupInArea(op, e, e.r, 30)) pupStrike(f, op, e.hm, pupRect(op.pup), op.pup.z, e.x); }
  }
  else if (e.sk === 'orb') {
    if (Math.abs(e.x - f.x) < 1400) e.x += e.vx; e.x = clamp(e.x, CFG.WALL_L, CFG.WALL_R); e.y = gy(e.z) - e.hy;
    if (e.t % e.every === 12 && can && skInside(op, e, e.r, 40)) { P_ADD({ k: 'zig', x: e.x, y: e.y, pts: [[e.x, e.y], [lerp(e.x, op.x, .33) + rand(-14, 14), lerp(e.y, op.y - 100, .33) + rand(-14, 14)], [lerp(e.x, op.x, .66) + rand(-14, 14), lerp(e.y, op.y - 100, .66) + rand(-14, 14)], [op.x, op.y - 100]], life: 8, max: 8, col: '#e8d3ff' }); skHitE(f, op, e.hm, e); SFX.play('zap', 0); }
    if (e.t % e.every === 12 && pupInArea(op, e, e.r, 40)) pupStrike(f, op, e.hm, pupRect(op.pup), op.pup.z, e.x);
  }
}
