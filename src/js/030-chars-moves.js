/* ---------- 四、角色与招式 CH / MV ----------
   招式字段：startup 发生帧 / active 持续帧 / recovery 收招帧 / dmg 伤害 / mom 连段势 / grd（旧的削护架，v1.4 起没有防御，不再使用）
   range 攻击距离 / hbY 判定中心离脚底的高度 / hbH 判定高度 / cpush 连段中击退 / lift 浮空 / advance 前冲距离 */
const MV = (id, name, startup, active, recovery, dmg, mom, grd, range, hbY, hbH, hitstop, pose, extra = {}) =>
  ({ id, name, startup, active, recovery, dmg, mom, grd, range, hbY, hbH, hitstop, pose, cpush: 6, ...extra });
const CHARS = [
  { id: 'CH_JIN', name: '烬', title: '朱炎拳士', role: '均衡型：越打越烫——烫到最后烧自己',
    mech: { id: 'MECH_EMBER', name: '过热', desc: '出招升温，停手降温。热量过半伤害和势 +12%，过八成 +22%；烧满进入「暴走」5 秒：伤害 +18%、招式带一次霸体、但每秒掉血，被拆招还会反噬自己。按住专属键原地散热。' },
    stance: 'vent',
    color: '#e8432b', dark: '#8f2414', alt: '#6f7f8c', altDark: '#38424a', skin: '#d9b08c', hair: '#1a1210', sash: '#efe9df',
    scarf: { at: 'head', n: 5, len: 13 }, build: 28, scale: 1.0,
    walk: 4.3, atk: 0.98, def: 0.97, brkGain: 1.0, chainWin: 1.05, grd: 100, stats: { 攻: 3, 速: 3, 守: 3 },
    moves: {
      L:   MV('MV_JIN_L',   '朱拳', 5, 3, 11, 29, 13, 8, 118, 132, 42, 5, 'punch', { cpush: 4 }),
      H:   MV('MV_JIN_H',   '崩脚', 10, 4, 18, 54, 22, 16, 148, 88, 52, 8, 'kick', { cpush: 8 }),
      S:   MV('MV_JIN_S',   '焚掌', 13, 6, 20, 66, 26, 22, 168, 122, 72, 9, 'palm', { cpush: 10, lift: 30 }),
      FS:  MV('MV_JIN_FS',  '炎突', 11, 8, 22, 58, 24, 18, 136, 112, 62, 8, 'lunge', { advance: 130 }),
      FIN: MV('MV_JIN_FIN', '烬灭', 14, 10, 30, 170, 0, 0, 152, 120, 130, 18, 'upper', { finisher: true, cpush: 0 }),
    } },
  { id: 'CH_LAN', name: '澜', title: '逐浪游侠', role: '换招型：涨潮推人、退潮拉人，一个键换一整套招', sigAct: 'tide',
    mech: { id: 'MECH_FLOW', name: '潮汐', desc: '专属键切换涨潮 / 退潮（不切每 8 秒自动涨落）。涨潮：招式长、推得远、慢一点，特技是潮涌、拍岸、水墙。退潮：快、近、把人往身边带，特技是卷流、逐浪、漩涡。连段中换潮，「重复」衰减清零。' },
    color: '#1f8a8a', dark: '#0f4f52', alt: '#4b63a8', altDark: '#26335a', skin: '#e2c3a3', hair: '#0c1c1e', sash: '#dff3ef',
    scarf: { at: 'hip', n: 7, len: 15 }, build: 25, scale: 0.96,
    walk: 5.2, atk: 1.13, def: 0.98, brkGain: 1.5, chainWin: 1.1, grd: 90, stats: { 攻: 2, 速: 5, 守: 2 },
    moves: {
      L:   MV('MV_LAN_L',   '点浪', 4, 3, 9, 22, 10, 6, 122, 135, 42, 4, 'punch', { cpush: 3 }),
      H:   MV('MV_LAN_H',   '回澜踢', 8, 4, 15, 42, 17, 13, 152, 100, 52, 7, 'kick'),
      S:   MV('MV_LAN_S',   '漩涡', 11, 8, 16, 50, 22, 18, 160, 110, 92, 8, 'palm', { lift: 24 }),
      FS:  MV('MV_LAN_FS',  '逐流', 9, 8, 18, 46, 20, 14, 132, 110, 62, 7, 'lunge', { advance: 170, cpush: 4 }),
      FIN: MV('MV_LAN_FIN', '沧澜尽', 12, 12, 30, 150, 0, 0, 160, 120, 130, 18, 'upper', { finisher: true, cpush: 0 }),
    } },
  { id: 'CH_YUE', name: '岳', title: '镇山力士', role: '投技型：唯一的指令投——拆不了，挡不住',
    mech: { id: 'MECH_ARMOR', name: '不动', desc: '贴身时按专属键（或特技）出「崩山投」：起手慢、但拆不了、挡不住、霸体也扛不住，打中直接砸倒并推一大截势，连段里也能用。远处特技仍是「地裂」；地裂和「山崩」出手前带霸体。' },
    color: '#b0812f', dark: '#5f4318', alt: '#7d7d78', altDark: '#3e3e3a', skin: '#c79a72', hair: '#2a1d10', sash: '#3b2b1a',
    scarf: { at: 'head', n: 3, len: 10 }, build: 34, scale: 1.08,
    walk: 3.4, atk: 0.98, def: 1.0, brkGain: 0.9, chainWin: 0.9, grd: 125, stats: { 攻: 5, 速: 1, 守: 4 },
    moves: {
      L:   MV('MV_YUE_L',   '镇拳', 7, 3, 13, 34, 13, 12, 122, 135, 46, 6, 'punch', { cpush: 5 }),
      H:   MV('MV_YUE_H',   '崩岩脚', 13, 5, 21, 62, 22, 24, 150, 85, 56, 10, 'kick', { cpush: 9 }),
      S:   MV('MV_YUE_S',   '震岳', 17, 6, 24, 80, 29, 34, 176, 60, 90, 12, 'palm', { cpush: 10, lift: 36, armor: true }),
      FS:  MV('MV_YUE_FS',  '山崩', 15, 9, 24, 68, 26, 26, 140, 115, 72, 10, 'lunge', { advance: 110, cpush: 7, armor: true }),
      FIN: MV('MV_YUE_FIN', '岳临', 18, 10, 34, 195, 0, 0, 160, 110, 130, 20, 'upper', { finisher: true, cpush: 0 }),
    } },
  { id: 'CH_YING', name: '影', title: '夜行刺客', role: '布局型：放下影印，随时和它换位',
    sigAct: 'mark',
    mech: { id: 'MECH_SHADOW', name: '影印', desc: '按专属键在原地留下影印（持续 10 秒）；再按一次和影印换位（连段中也能换边），换位瞬间无敌，换位后 1 秒内打中额外推势。影印挨一下就碎。' },
    color: '#4a6290', dark: '#24314b', alt: '#8c5a5a', altDark: '#4a2c2c', skin: '#d6b494', hair: '#0e0f14', sash: '#c9ced6',
    scarf: { at: 'head', n: 6, len: 14 }, build: 24, scale: 0.98,
    walk: 4.8, atk: 0.95, def: 1.05, brkGain: 1.05, chainWin: 1.1, grd: 85, stats: { 攻: 3, 速: 4, 守: 2 },
    moves: {
      L:   MV('MV_YING_L',   '刺', 4, 2, 10, 24, 11, 7, 125, 130, 40, 4, 'punch', { cpush: 3 }),
      H:   MV('MV_YING_H',   '月牙踢', 9, 4, 16, 46, 18, 14, 150, 100, 56, 7, 'kick'),
      S:   MV('MV_YING_S',   '影刃', 12, 7, 18, 58, 23, 18, 170, 118, 70, 8, 'palm', { lift: 20 }),
      FS:  MV('MV_YING_FS',  '掠影', 8, 9, 18, 50, 21, 16, 132, 112, 60, 7, 'lunge', { advance: 190, cpush: 4 }),
      BS:  MV('MV_YING_BS',  '影步', 4, 0, 12, 0, 0, 0, 0, 0, 0, 0, 'lungeW', { teleport: true, cpush: 0 }),
      FIN: MV('MV_YING_FIN', '无影', 12, 12, 30, 165, 0, 0, 156, 120, 130, 18, 'upper', { finisher: true, cpush: 0 }),
    } },
  { id: 'CH_LING', name: '铃', title: '镇铃行者', role: '控制型：命中给对手挂“音”，用特技引爆压制对方的破链能量',
    beat: true,
    mech: { id: 'MECH_BELL', name: '节拍', desc: '铃声打着拍子（脚下光圈收到中心时是拍点）。出招落在拍点上 = 踩拍：伤害 +25%、势 +80%、技能冷却少三成。节奏固定，对手也能按拍子来拆。' },
    color: '#3a9a6a', dark: '#1d5a3d', alt: '#b0577a', altDark: '#5e2b40', skin: '#e3c4a2', hair: '#2a1a12', sash: '#e8c45a',
    scarf: { at: 'hip', n: 5, len: 12 }, build: 26, scale: 0.95,
    walk: 4.0, atk: 1.08, def: 1.0, brkGain: 1.1, chainWin: 1.05, grd: 105, stats: { 攻: 3, 速: 3, 守: 3 },
    moves: {
      L:   MV('MV_LING_L',   '叩铃', 5, 3, 10, 26, 11, 8, 120, 132, 42, 5, 'punch', { cpush: 4 }),
      H:   MV('MV_LING_H',   '回音踢', 10, 4, 17, 48, 19, 15, 148, 92, 54, 8, 'kick'),
      S:   MV('MV_LING_S',   '震铃', 14, 8, 20, 60, 22, 20, 175, 115, 96, 9, 'palm', { ring: true }),
      FS:  MV('MV_LING_FS',  '铃步', 10, 8, 20, 52, 22, 16, 134, 110, 62, 8, 'lunge', { advance: 140 }),
      FIN: MV('MV_LING_FIN', '钟鸣万籁', 14, 12, 30, 168, 0, 0, 160, 120, 130, 18, 'upper', { finisher: true, cpush: 0 }),
    } },
  { id: 'CH_SHUANG', name: '霜', title: '寒江刀客', role: '压制型：命中叠寒气，压低对手的破链充能与移速',
    stance: 'iai',
    mech: { id: 'MECH_FROST', name: '居合 · 寒蚀', desc: '按住专属键收刀蓄锋，松开拔刀斩（蓄得越满越痛，满蓄推势）。收刀时被正面打中会当身反斩一次——但自己照样掉八成血，之后 4 秒不能再收刀。投、指令投、背后和落雷反不了。命中给对手叠 1 层寒气（最多 5 层，3 秒没再被打就消退）。每层让对手破链充能 -12%、移速 -6%。寒气满 5 层时，技能一「千针」命中会冰封对手：额外 +40 连段势并清空寒气。技能三「霜镜域」也会不断叠寒气。' },
    color: '#5fb3d4', dark: '#2a5a70', alt: '#c99a52', altDark: '#6b4f22', skin: '#e6c9ab', hair: '#e4eef3', sash: '#dff6ff',
    scarf: { at: 'hip', n: 6, len: 14 }, build: 25, scale: 0.98,
    walk: 4.2, atk: 1.0, def: 0.97, brkGain: 1.0, chainWin: 1.08, grd: 100, stats: { 攻: 2, 速: 3, 守: 3 },
    moves: {
      L:   MV('MV_SHUANG_L',   '霜刃', 5, 3, 10, 26, 11, 7, 124, 130, 40, 5, 'punch', { cpush: 4 }),
      H:   MV('MV_SHUANG_H',   '寒刃踢', 10, 4, 17, 48, 19, 15, 150, 92, 52, 8, 'kick'),
      S:   MV('MV_SHUANG_S',   '凝霜', 13, 7, 20, 54, 22, 18, 172, 118, 80, 9, 'palm', { freeze: true }),
      FS:  MV('MV_SHUANG_FS',  '冰棱突', 11, 8, 20, 52, 22, 16, 140, 112, 62, 8, 'lunge', { advance: 150 }),
      FIN: MV('MV_SHUANG_FIN', '万里冰封', 14, 12, 30, 165, 0, 0, 160, 120, 130, 18, 'upper', { finisher: true, cpush: 0 }),
    } },
  { id: 'CH_LEI', name: '雷', title: '惊雷武者', role: '爆发型：按住专属键蓄力分段放招，满蓄打断一切',
    mech: { id: 'MECH_THUNDER', name: '蓄力', desc: '按住专属键蓄力（只能慢走、不能闪避），1 / 2 / 3 段；蓄着按重击或任一技能按段数放出，松开则段数保留 2 秒。段数让伤害 ×1.25 / ×1.55 / ×1.9、技能范围和距离变大；3 段「破势」：打断霸体和石肤、额外 +30 势。' },
    stance: 'charge',
    color: '#8a4fb5', dark: '#4a2463', alt: '#c2a33a', altDark: '#6a5718', skin: '#d7ae88', hair: '#1b1020', sash: '#ffe066',
    scarf: { at: 'head', n: 4, len: 12 }, build: 29, scale: 1.02,
    walk: 4.5, atk: 1.32, def: 1.0, brkGain: 1.0, chainWin: 1.1, grd: 100, stats: { 攻: 4, 速: 3, 守: 2 },   // v7.0：chainWin 1.0 → 1.1（电脑对打 38% → 50%）
    moves: {
      L:   MV('MV_LEI_L',   '电掌', 5, 3, 11, 28, 12, 8, 120, 132, 42, 5, 'punch', { cpush: 4 }),
      H:   MV('MV_LEI_H',   '雷腿', 10, 4, 18, 50, 20, 16, 150, 90, 52, 8, 'kick', { cpush: 8 }),
      S:   MV('MV_LEI_S',   '雷殛', 14, 6, 21, 62, 24, 22, 170, 122, 74, 9, 'palm', { cpush: 10, lift: 26 }),
      FS:  MV('MV_LEI_FS',  '奔雷', 10, 8, 22, 56, 23, 18, 138, 112, 62, 8, 'lunge', { advance: 180 }),
      FIN: MV('MV_LEI_FIN', '九天雷落', 14, 12, 30, 175, 0, 0, 156, 120, 130, 18, 'upper', { finisher: true, cpush: 0 }),
    } },
];
for (const c of CHARS) c.moves.S.lift = c.moves.S.lift || 30;   // 特技默认带浮空
const chName = c => c ? c.name + (c.tag || '') : '';
const CH_FX = { CH_JIN: 'fire', CH_LAN: 'water', CH_YUE: 'rock', CH_YING: 'shadow', CH_LING: 'sound', CH_SHUANG: 'frost', CH_LEI: 'thunder' };
const COMMON = {
  DASH:  MV('MV_DASH',  '冲刺', 1, 0, 13, 0, 0, 0, 0, 0, 0, 0, 'dash', { dash: 1, dist: 130 }),
  BDASH: MV('MV_BDASH', '后撤步', 1, 0, 15, 0, 0, 0, 0, 0, 0, 0, 'bdash', { dash: -1, dist: 110, invF: 9 }),
  THROW: MV('MV_THROW', '投', 5, 3, 26, 40, 30, 0, 104, 120, 140, 10, 'palm', { throw: true, cpush: 0, zr: 24 }),
  SIDE_U: MV('MV_SIDE_U', '侧闪 · 里', 1, 0, 14, 0, 0, 0, 0, 0, 0, 0, 'bdash', { side: -1, dist: CFG.SIDE_DIST, invF: 10 }),
  SIDE_D: MV('MV_SIDE_D', '侧闪 · 外', 1, 0, 14, 0, 0, 0, 0, 0, 0, 0, 'bdash', { side: 1, dist: CFG.SIDE_DIST, invF: 10 }),
};
const MECHS = [
  { id: 'MECH_SKILL', name: '技能与冷却', desc: '每个角色有三个技能：特技、前 + 特技、后 + 特技——飞行物、贴地冲击波、范围爆发、持续区域、陷阱、落雷、护体、穿身冲刺各不相同。技能有冷却（屏幕上方血条下的三个图标），命中同样能起手或接续连段；远距离命中时连段窗口会变长，方便追上去。两边的飞行物相撞会互相抵消。出招前会结印、头顶亮出术名；终结技改称「奥义」，命中后全屏演出。被连时看准对手出手按破链键可以「拆招」。' },
  { id: 'MECH_WEAPON', name: '兵器与轻击三段', desc: '每个角色有自己的兵器和路数：拳、剑、锤、双刃、铃与符、长刀、长枪。轻击连按打出三段（第二、三段没打中也能接，命中时可以更早接），第三段把对手挑起来；重击是各自兵器的大招。' },
  { id: 'MECH_PARRY', name: '闪避', desc: '除了磐能按住专属键举盾、霜能收刀当身，没有防御键：躲攻击靠侧闪和后撤步。侧闪 / 后撤步开头无敌，在无敌时间里躲开一次攻击（近身招式或飞行物）就是「闪避」，破链能量 +12。' },
  { id: 'MECH_DASH', name: '冲刺 / 后撤步', desc: '快速双击前 / 后方向。冲刺中可直接出招；后撤步开头无敌，可以用来闪避。' },
  { id: 'MECH_CANCEL', name: '取消', desc: '攻击命中后（或被霸体、铁卫挡下后），可立刻取消收招接下一招。轻击连按是三段，没打中也能接下一段。' },
  { id: 'MECH_BURN', name: '燃链', desc: '没被连时，破链能量达到破链所需就能按破链键「燃链」：消耗这些能量，6 秒内连段势 +25%、对手受击硬直 +25%、伤害 +10%。能量要留着保命还是拿来进攻，由你决定。' },
  { id: 'MECH_WALL', name: '撞墙', desc: '连段达到「压制」后把对手打到墙边会撞墙：额外 +25 连段势，每次连段最多 2 次。' },
  { id: 'MECH_THROW', name: '投技', desc: '贴身时按住前 + 重击：投，命中直接起手连段（+30 连段势）。打空收招很长，对手侧闪或后撤就能躲开。' },
  { id: 'MECH_DEPTH', name: '纵深（Z 轴）', desc: '上下方向在地面上往里 / 往外走。身体只在几乎同一条线上才会互相挡住；纵深差在 30 以内都打得中，出招时还会自动转向、朝对手的纵深修正一点。差得更远就打不中——可以绕开对手，也能躲开飞来的箭（脚下影子亮起描边 = 在对方的打击范围里）。被连段时会被拉到攻方同一条线上。' },
  { id: 'MECH_SIDE', name: '侧闪', desc: '快速双击上或下：往里 / 往外闪一步，前 10 帧无敌。看准对手出招时侧闪，再从侧面反打。' },
];
const CHAR = Object.fromEntries(CHARS.map(c => [c.id, c]));
/* v4.0 机动档位：走路从静止到满速 / 从满速停下 / 反向的帧数，冲刺距离倍率 */
const MOB = { fast: { acc: 4, dec: 4, turn: 3, dash: 1.12, name: '灵动' }, mid: { acc: 6, dec: 5, turn: 4, dash: 1, name: '均衡' }, heavy: { acc: 9, dec: 7, turn: 6, dash: .88, name: '沉重' } };
const MOB_OF = { CH_LAN: 'fast', CH_YING: 'fast', CH_YUE: 'heavy' };
for (const c of CHARS) c.mob = MOB_OF[c.id] || 'mid';
const EVADE_ACTS = new Set(['BDASH', 'SIDE_U', 'SIDE_D']);
const AIR_MOVE = { L: 'AL', H: 'AH', S: 'AS' };   // 隼在空中：轻 / 重 / 特技换成空中版
const MOVE_INPUT = { L: '轻击', H: '重击', S: '特技', FS: '前 + 特技', BS: '后 + 特技', FIN: '终结技（连段中）' };
const brkCost = f => f.ch.brkCost || CFG.BRK_COST;
/* 三轴：X 左右，Y 上下（高度），Z 纵深。地面高度随 Z 变化，Z 越大越靠近屏幕 */
const gy = z => CFG.Z_Y0 + (CFG.Z_Y1 - CFG.Z_Y0) * clamp(z, 0, CFG.Z_MAX) / CFG.Z_MAX;
const zs = z => CFG.Z_SCALE0 + (CFG.Z_SCALE1 - CFG.Z_SCALE0) * clamp(z, 0, CFG.Z_MAX) / CFG.Z_MAX;
function setZ(f, z) { const g = f.y >= gy(f.z) - .5 && (f.vy || 0) >= 0; f.z = clamp(z, 0, CFG.Z_MAX); if (g) f.y = gy(f.z); }
const zNear = (a, b, r = CFG.Z_HIT) => Math.abs((a.z ?? CFG.Z_MAX / 2) - (b.z ?? CFG.Z_MAX / 2)) <= r;
const bgain = f => f.ch.brkGain * (1 - CFG.FROST_BRK * (f.frost || 0));
const spdMul = f => CFG.MOVE_MUL * (1 - CFG.FROST_SPD * (f.frost || 0)) * (f.gear === 'GR_BOOTS' ? 1.12 : 1) * (f.swiftT > 0 ? 1.25 : 1) * (f.zoneSpd || 1) * (f.juSlow || 1);
function canThrow(f) {
  const op = G.f[1 - f.idx]; if (!op || f.chain || !f.grounded || !op.grounded) return false;
  return Math.abs(op.x - f.x) < CFG.THROW_RANGE * f.ch.scale && Math.abs(op.z - f.z) < 24 && !['ST_KNOCKDOWN', 'ST_WAKEUP', 'ST_KO', 'ST_BREAK'].includes(op.state) && op.inv <= 0;
}

