/* ============================================================
   v4.0 新角色 · 决斗场 · 后台配置（RULES）· 手感 HUD
   全部对战逻辑都是确定的（只用 G.rng、不读时间），联机双方结果一致。
   新角色借一名原角色的兵器 / 技能画法（base），数值、招式、机制都是自己的；立绘归 Codex，这里不画立绘。
   ============================================================ */
const ORIG7 = ['CH_JIN', 'CH_LAN', 'CH_YUE', 'CH_YING', 'CH_LING', 'CH_SHUANG', 'CH_LEI'];
const NEW_DEFS = [
  { key: 'SUN', base: 'CH_YING', mob: 'fast',
    ch: { id: 'CH_SUN', name: '隼', title: '疾羽游刃', role: '空战型：唯一能离地的人——起跳、二段跳、蹬墙、俯冲下踢；身子轻，挨打更疼',
      mech: { id: 'MECH_WIND', name: '踏风', desc: '按专属键起跳，空中再按二段跳（按住后方向 = 空中后撤），贴墙或石柱按 = 蹬墙。起跳和空中变招耗「风量」，落地很快回满。空中招出手前按专属键可以取消成小跳（反拆招：骗对手拆空）。空中抓不到；对手离地时，别人的重击自动改打高处，落地有硬直。' },
      jumper: true,
      color: '#d9a441', dark: '#7a5414', alt: '#4f8f6a', altDark: '#24432f', skin: '#e0bc96', hair: '#2b1a0e', sash: '#f4e4b8',
      scarf: { at: 'head', n: 7, len: 15 }, build: 22, scale: 0.93,
      walk: 6.0, atk: 0.92, def: 1.18, brkGain: 1.0, chainWin: 1.12, grd: 85, stats: { 攻: 2, 速: 5, 守: 1 },
      moves: {
        AL: MV('MV_SUN_AL', '啄击', 6, 4, 10, 44, 21, 0, 104, 34, 96, 5, 'sPeck', { air: true, cpush: 4, sfx: 'blade', desc: '空中轻击：两刃向前下方啄' }),
        AH: MV('MV_SUN_AH', '下踢', 9, 60, 4, 80, 31, 0, 86, 22, 56, 9, 'sDive', { air: true, dive: { vx: 10.5, vy: 11 }, landLag: 10, cpush: 8, sfx: 'blade', desc: '空中重击：斜向下俯冲踢，踩中弹起；落地硬直 10 帧' }),
        AS: CASTM('MV_SUN_AS', '坠风刃', 7, 2, 12, 'sThrow', { air: true, cd: 80, cdSlot: 'S', sk: { type: 'proj', spd: 15, hy: 40, vh: 7, w: 24, life: 50 }, hit: HITM('MV_SUN_AS', '坠风刃', 42, 21, 10, 6, { cpush: 4 }), desc: '空中特技：风刃斜向下射（和风刃共用冷却）' }),
        FIN: MV('MV_SUN_FIN', '千羽', 11, 12, 30, 160, 0, 0, 156, 120, 130, 18, 'sFin', { finisher: true, cpush: 0 }) } },
    kit: {
      S: CASTM('MV_SUN_S', '风刃', 8, 2, 11, 'sThrow', { cd: 80, sk: { type: 'proj', spd: 20, hy: 118, w: 22, life: 30 }, hit: HITM('MV_SUN_S', '风刃', 42, 21, 10, 6, { cpush: 4 }), ai: [180, 520], desc: '甩出一道短程风刃（唯一的飞行物）；在空中按特技改为斜向下射' }),
      FS: CASTM('MV_SUN_FS', '掠空', 6, 1, 6, 'sLeap', { cd: 150, leap: { vy: 18, behind: 140 }, desc: '高跃过对手头顶换到背后，空中可以接招（不穿身，能被打下来）' }),
      BS: CASTM('MV_SUN_BS', '退风', 3, 1, 6, 'sLeap', { cd: 120, backflip: { vy: 11.5, vx: 8 }, invF: 9, desc: '后空翻脱身，开头无敌' }),
    },
    nj: { S: ['风刃', '风遁 · 风刃'], FS: ['掠空', '风遁 · 掠空'], BS: ['退风', '风遁 · 退风'], FIN: ['千羽', '风遁奥义 · 千羽'] },
    wp: { name: '疾羽双刃', style: '双刃 · 风袭', kind: 'blade', sfx: 'blade', tip: 40 },
    own: {   // 隼自己的地面轻三段和重击（不再照搬影的招式表）
      L: MV('MV_SUN_L', '啄风', 4, 2, 9, 31, 14, 0, 112, 124, 44, 4, 'sJab', { cpush: 3, desc: '前手羽刃一啄，出手最快' }),
      L2: MV('MV_SUN_L2', '回翎', 4, 2, 10, 31, 14, 0, 116, 100, 60, 4, 'sBackJab', { cpush: 3, desc: '反手羽刃由下往上撩' }),
      L3: MV('MV_SUN_L3', '旋羽挑', 6, 3, 14, 48, 21, 0, 110, 142, 90, 6, 'sSpin', { cpush: 6, lift: 20, desc: '旋身双刃上挑，可以接跳' }),
      H: MV('MV_SUN_H', '翻身踢', 9, 4, 16, 67, 27, 0, 140, 112, 90, 7, 'sFlip', { cpush: 6, lift: 16, advance: 34, desc: '前翻踢出，踢起对手' }),
    },
    draw: [], el: { k: '风', c1: '#fff1c9', c2: '#d9a441', glow: 'rgba(240,200,110,' },
    pal: { c: '#f0c46a', d: '#2a1d08', e: '#fff3d0' }, frame: 'M24 3L40 11L45 29L24 45L3 29L8 11Z' },
  { key: 'PAN', base: 'CH_YUE', mob: 'heavy',
    ch: { id: 'CH_PAN', name: '磐', title: '镇岳重甲', role: '重装型：最慢最硬，唯一能举盾格挡；看准时机盾反，把盾插在地上当墙',
      mech: { id: 'MECH_AEGIS', name: '磐盾', desc: '按住专属键举盾，挡住正面的攻击（含飞行物），挡一下耗一点盾，打穿后长时间眩晕。挨打前一瞬间才举起就是「盾反」：不耗盾、震住对手、推势。举盾中按轻是「盾击」。磐不能闪避，自己进攻推势只有七成；投技、绕背、落雷和地上的阵法挡不住。' },
      guard: true, noEvade: true, tugMul: .7, holdArms: true,
      color: '#6f8a9a', dark: '#34444e', alt: '#9a6a3a', altDark: '#4e3418', skin: '#c49a74', hair: '#1e1a16', sash: '#d8d0c0',
      scarf: { at: 'hip', n: 3, len: 9 }, build: 36, scale: 1.12,
      walk: 2.6, atk: 0.97, def: 0.85, brkGain: 0.9, chainWin: 0.9, grd: 130, stats: { 攻: 3, 速: 1, 守: 5 },
      moves: {
        GB: MV('MV_PAN_GB', '盾击', 5, 3, 14, 50, 26, 0, 116, 112, 80, 9, 'pBash', { cpush: 12, sfx: 'heavy', desc: '举盾中按轻：从架势里直接撞出去，出手快、距离短' }),
        FIN: MV('MV_PAN_FIN', '磐崩', 18, 10, 34, 190, 0, 0, 160, 110, 130, 20, 'pFin', { finisher: true, cpush: 0 }) } },
    kit: {
      S: CASTM('MV_PAN_S', '震地', 14, 4, 22, 'pStomp', { cd: 140, sk: { type: 'ring', r0: 40, r1: 170, dur: 14 }, hit: HITM('MV_PAN_S', '震地', 64, 28, 24, 10, { lift: 24, cpush: 10 }), ai: [0, 180], desc: '盾沿砸地震出一圈冲击，前后都能打到' }),
      FS: MV('MV_PAN_FS', '盾推', 11, 5, 20, 36, 18, 0, 130, 112, 90, 9, 'pShove', { advance: 40, cpush: 0, push: 220, cd: 150, desc: '盾面猛推，把对手顶出去一段；顶到墙边额外加势、对手多晕一会' }),
      BS: CASTM('MV_PAN_BS', '立盾', 10, 2, 16, 'pPlant', { cd: 60, sk: { type: 'wall' }, desc: '把盾插在身前当墙 5 秒（挡人、挡飞行物）；插着时不能举盾，走近再按一次收回' }),
    },
    nj: { S: ['震地', '土遁 · 震地'], FS: ['盾推', '金刚 · 盾推'], BS: ['立盾', '金刚 · 立盾'], FIN: ['磐崩', '金刚奥义 · 磐崩'] },
    wp: { name: '镇岳盾锤', style: '重兵 · 盾锤', kind: 'blunt', sfx: 'heavy', tip: 0 },
    own: {   // 磐自己的轻三段和重击（不再照搬岳的招式表）
      L: MV('MV_PAN_L', '盾缘撞', 7, 3, 13, 39, 16, 0, 122, 118, 60, 6, 'pBash', { cpush: 7, desc: '盾缘往前一撞，把人顶开' }),
      L2: MV('MV_PAN_L2', '回锤', 8, 3, 15, 43, 17, 0, 138, 128, 56, 6, 'pBack', { cpush: 5, desc: '后手短锤从身后抡出来' }),
      L3: MV('MV_PAN_L3', '掀盾', 10, 4, 21, 54, 23, 0, 128, 142, 86, 8, 'pLift', { cpush: 6, lift: 20, desc: '盾沿由下往上掀，把对手挑起来' }),
      H: MV('MV_PAN_H', '镇地锤', 15, 5, 23, 86, 33, 0, 168, 84, 104, 11, 'pSmash', { cpush: 10, desc: '盾护着身子，后手锤高举砸地' }),
    },
    draw: [], el: { k: '金', c1: '#eef3f6', c2: '#6f8a9a', glow: 'rgba(190,210,225,' },
    pal: { c: '#a9bfcc', d: '#151c21', e: '#eef3f6' }, frame: 'M6 5H42V29L24 45L6 29Z' },
  { key: 'XIAN', base: 'CH_LING', mob: 'mid',
    ch: { id: 'CH_XIAN', name: '弦', title: '月弦符师', role: '远程型：六支箭管着节奏——射完得站定装填',
      mech: { id: 'MECH_MOON', name: '箭袋', desc: '特技「月矢」每发耗 1 支箭（共 6 支）。按住专属键装填（装填时原地不动），出招、挨打就停。最后一支是「满月矢」：伤害 ×1.5、势 +25。终焉中射箭不耗箭。' },
      stance: 'reload', ranged: true,   // v7.0：电脑被贴身时会往后拉开
      color: '#a9b8e8', dark: '#3d4a7a', alt: '#c47a8a', altDark: '#5e2e3a', skin: '#e8cdb0', hair: '#d8dcef', sash: '#f2e8c8',
      scarf: { at: 'hip', n: 6, len: 14 }, build: 24, scale: 0.97,
      walk: 4.3, atk: 1.3, def: 1.0, brkGain: 1.05, chainWin: 1.1, grd: 90, stats: { 攻: 3, 速: 3, 守: 2 },
      moves: { FIN: MV('MV_XIAN_FIN', '满月', 14, 12, 30, 165, 0, 0, 160, 120, 130, 18, 'xFin', { finisher: true, cpush: 0 }) } },
    kit: {
      S: CASTM('MV_XIAN_S', '月矢', 9, 2, 11, 'xDraw', { cd: 24, sk: { type: 'proj', spd: 19, hy: 120, w: 24, life: 60 }, hit: HITM('MV_XIAN_S', '月矢', 48, 22, 14, 7, { cpush: 6 }), ai: [200, 900], desc: '射出一支月矢（唯一飞行物），耗 1 支箭' }),
      FS: MV('MV_XIAN_FS', '弓扫', 10, 5, 18, 50, 22, 0, 150, 104, 80, 8, 'xSweep', { cd: 150, cpush: 40, desc: '弓身横扫，把贴上来的人推开', ai: [0, 150] }),
      BS: CASTM('MV_XIAN_BS', '月影阵', 10, 2, 16, 'xTrap', { cd: 320, sk: { type: 'zone', zk: 'trap', dx: 240, r: 66, life: 360, arm: 20 }, hit: HITM('MV_XIAN_BS', '月影阵', 44, 24, 0, 10, { hbY: 90 }), ai: [200, 460], desc: '在前方布下月影阵（同时只有一处），对手踩到就被定住、直接起手' }),
    },
    nj: { S: ['月矢', '月遁 · 月矢'], FS: ['弓扫', '月遁 · 弓扫'], BS: ['月影阵', '月遁 · 月影阵'], FIN: ['满月', '月遁奥义 · 满月'] },
    wp: { name: '月弦弓', style: '弓术 · 远射', kind: 'blunt', sfx: 'chime', tip: 0 },
    own: {   // 弦自己的弓身招式（不再借铃）
      L: MV('MV_XIAN_L', '弓梢', 6, 3, 11, 30, 13, 0, 136, 116, 46, 5, 'xPoke', { cpush: 6, desc: '弓梢向前一点' }),
      L2: MV('MV_XIAN_L2', '回弓', 6, 3, 12, 32, 14, 0, 128, 130, 60, 5, 'xBack', { cpush: 5, desc: '弓身由下往上一带' }),
      L3: MV('MV_XIAN_L3', '挑月', 8, 4, 18, 46, 20, 0, 124, 140, 90, 7, 'xFlip', { cpush: 6, lift: 20, desc: '弓弦一绞，把人挑起来' }),
      H: MV('MV_XIAN_H', '压弓', 13, 4, 20, 66, 26, 0, 160, 100, 90, 9, 'xSlam', { cpush: 12, desc: '双手抡弓砸下' }),
    },
    draw: [], el: { k: '月', c1: '#f4f6ff', c2: '#8f9fe0', glow: 'rgba(190,200,255,' },
    pal: { c: '#c3cdf2', d: '#141a30', e: '#f4f6ff' }, frame: 'M31 4A21 21 0 1 0 31 44A16 16 0 1 1 31 4Z' },
  { key: 'KUI', base: 'CH_JIN', mob: 'mid',
    ch: { id: 'CH_KUI', name: '傀', title: '牵丝傀师', role: '双身型：本体和傀儡两个身体，换手操控，一个人打夹击',
      mech: { id: 'MECH_PUPPET', name: '缠丝', desc: '傀儡常驻身边，按专属键「换手」在本体和傀儡之间切换，没被控制的一方原地不动。傀儡打出的伤害先缠在丝上，本体打中时一次引爆（×1.05）；对手挣脱照常结算，被拆招全部作废。傀儡挨打本体跟着掉四成血；傀儡毁掉后本体「断线」6 秒，之后用后 + 特技唤回。' },
      puppeteer: true,
      color: '#9c4f8c', dark: '#4e2246', alt: '#5a8f8a', altDark: '#2a4542', skin: '#dcb69a', hair: '#140d12', sash: '#e9d3e6',
      scarf: { at: 'head', n: 5, len: 13 }, build: 25, scale: 0.98,
      walk: 4.1, atk: 0.93, def: 1.1, brkGain: 1.0, chainWin: 1.12, grd: 100, stats: { 攻: 3, 速: 3, 守: 2 },
      moves: {
        PL: MV('MV_KUI_P1', '丝爪', 9, 3, 18, 24, 10, 0, 104, 112, 70, 5, 'kpClaw', { pup: true, cpush: 4, sfx: 'blade', desc: '换手后按轻：傀儡前爪一抓' }),
        PL2: MV('MV_KUI_P2', '回爪', 9, 3, 22, 28, 12, 0, 108, 96, 76, 6, 'kpBack', { pup: true, cpush: 5, sfx: 'blade', desc: '傀儡丝爪第二段' }),
        PH: MV('MV_KUI_PH', '扑击', 16, 8, 30, 50, 20, 0, 92, 88, 90, 9, 'kpLunge', { pup: true, lunge: 170, lift: 20, cpush: 6, sfx: 'heavy', desc: '换手后按重：傀儡扑出去撞人，挑起对手' }),
        FIN: MV('MV_KUI_FIN', '百傀夜行', 14, 12, 30, 168, 0, 0, 160, 120, 130, 18, 'kFin', { finisher: true, cpush: 0 }) } },
    kit: {
      S: CASTM('MV_KUI_S', '丝弹', 10, 2, 14, 'kThrow', { cd: 80, sk: { type: 'proj', spd: 15, hy: 112, w: 26, life: 46 }, hit: HITM('MV_KUI_S', '丝弹', 42, 20, 14, 7, { cpush: 6 }), ai: [220, 600], desc: '弹出一枚丝线结（唯一的飞行物）' }),
      FS: CASTM('MV_KUI_FS', '收线', 14, 2, 18, 'kPull', { cd: 240, sk: { type: 'reel' }, hit: HITM('MV_KUI_FS', '收线', 28, 12, 0, 8, { lift: 18, cpush: 0 }), desc: '把傀儡猛扯回身边，路上撞到人算本体打中（会引爆缠丝）' }),
      BS: CASTM('MV_KUI_BS', '唤傀', 14, 2, 18, 'kCall', { cd: 60, sk: { type: 'pup' }, desc: '傀儡毁掉、断线结束后，重新唤一具傀儡' }),
    },
    nj: { S: ['丝弹', '傀术 · 丝弹'], FS: ['收线', '傀术 · 收线'], BS: ['唤傀', '傀术 · 唤傀'], FIN: ['百傀夜行', '傀术奥义 · 百傀夜行'] },
    wp: { name: '牵丝手甲', style: '傀术 · 丝线', kind: 'blunt', sfx: 'blade', tip: 0 },
    own: {   // 傀本体自己的轻三段和重击：丝线抽打（不再借烬的拳）
      L: MV('MV_KUI_L', '抽丝', 7, 3, 11, 34, 15, 0, 128, 112, 44, 5, 'kWhip', { cpush: 4, desc: '丝线像鞭子一样甩出去，比拳脚远' }),
      L2: MV('MV_KUI_L2', '回抽', 7, 3, 12, 36, 16, 0, 134, 96, 56, 5, 'kBack', { cpush: 4, desc: '反手回抽' }),
      L3: MV('MV_KUI_L3', '卷挑', 9, 4, 18, 50, 22, 0, 126, 126, 104, 7, 'kCoil', { cpush: 6, lift: 20, desc: '丝线卷住往上一挑' }),
      H: MV('MV_KUI_H', '鞭挞', 14, 4, 20, 70, 28, 0, 166, 108, 64, 9, 'kSlash', { cpush: 9, desc: '双手合丝抡下去，距离最远' }),
    },
    draw: [], el: { k: '魂', c1: '#f3dcef', c2: '#9c4f8c', glow: 'rgba(220,150,210,' },
    pal: { c: '#d58fc6', d: '#24101f', e: '#f8e6f4' }, frame: 'M24 3L30 17L45 18L33 28L37 44L24 35L11 44L15 28L3 18L18 17Z' },
  { key: 'YAN', base: 'CH_JIN', mob: 'mid',
    ch: { id: 'CH_YAN', name: '衍', title: '观星司历', role: '观星型：起局定中宫；太极八法分两盘——顺盘四正手推人、云手化劲，逆盘四隅手拉人、靠飞；乱金柝让局里的时间慢下来、自己的时间倒回去', dual: true,
      mech: { id: 'MECH_JU', name: '风后奇门', desc: '专属键「起局」：以自身为中宫布下九宫局（10 秒），局里对手走得慢，衍站在局里技能冷却更快；局在时再按「收局」，把局里的对手挪到身前。普通攻击是太极八法：顺盘四正手「掤捋挤按」轻击连按四段，最后一按把人推出去；重击「云手」出手前能化掉正面打来的一招。逆盘四隅手「采挒肘靠」也是四段，肘把人拉回身边、靠把人撞飞；重击「搬拦捶」出手前能硬吃一下。后 + 特技切换：顺盘「天机变」入逆盘，逆盘「乱金柝」回顺盘。每回合一次：在自己局里挨了致命一击，时间倒回两秒前（伤势找回两成五）。' },
      sigAct: 'ju',
      color: '#5f6f86', dark: '#262f3c', alt: '#8a6f4e', altDark: '#3e2f1e', skin: '#e2c4a4', hair: '#15130f', sash: '#8a7a5a',
      scarf: { at: 'head', n: 4, len: 9 }, build: 23, scale: 1.0,
      walk: 4.5, atk: 0.88, def: 0.97, brkGain: 1.05, chainWin: 1.0, grd: 95, stats: { 攻: 3, 速: 3, 守: 3 },   // v5.0 平衡：AI 对 AI 每对 16 场，普通 47% / 困难 58%（八法四段 + 云手化劲，基础攻击压到 0.88）
      moves: {
        YTURN: MV('MV_YAN_TURN', '折盘手', 8, 3, 16, 22, 9, 4, 128, 116, 64, 5, 'yLu', { cpush: -4, turnOnHit: true, desc: '轻击前几段命中后，按后＋轻收掌。再打中才换盘，下一次轻击从新盘第一式起手。' }),
        YL: MV('MV_YAN_YL', '采', 5, 3, 11, 22, 11, 6, 126, 100, 52, 5, 'yCai', { cpush: -3, reach: 86, next: 'L2', gap: 3, desc: '逆盘 · 四隅手：手掌往下一采，把人往下、往身前带' }),
        YL2: MV('MV_YAN_YL2', '挒', 6, 3, 12, 24, 12, 6, 134, 124, 60, 5, 'yLie', { cpush: -2, next: 'L3', gap: 4, desc: '逆盘 · 两手横着分开。打中局里落点附近的对手时收掉落点，把人引近。' }),
        YL3: MV('MV_YAN_YL3', '肘', 7, 3, 14, 28, 13, 8, 118, 130, 60, 6, 'yZhou', { reach: 70, cpush: -6, next: 'L4', gap: 4, desc: '逆盘 · 回肘一带，把对手拉回身边' }),
        YL4: MV('MV_YAN_YL4', '靠', 10, 4, 20, 40, 18, 10, 112, 122, 92, 8, 'yKao', { lift: 22, cpush: 6, advance: 26, desc: '逆盘 · 进步合身一靠，肩头把人撞飞' }),
        YH: MV('MV_YAN_YH', '搬拦捶', 13, 4, 21, 52, 22, 14, 142, 120, 70, 9, 'yChui', { armor: true, armorText: '拦', cpush: 8, desc: '逆盘 · 搬开、拦住、一捶：出手前能硬吃一下（拦），吃下也照样打出去' }),
        YS: CASTM('MV_YAN_YS', '八门搬运', 5, 1, 10, 'yGate', { cd: 150, cdSlot: 'S', sk: { type: 'blink' }, jn: '奇门 · 八门搬运', desc: '逆盘 · 从局里的一道门钻进、另一道门出来：局里从对手身后出门；对手在落点附近时从落点那条线出门。局外往前挪一大步' }),
        YFS: CASTM('MV_YAN_YFS', '地龙游', 6, 1, 34, 'yDive', { cd: 240, cdSlot: 'FS', sk: { type: 'burrow', dist: 300, dur: 22 }, hit: HITM('MV_YAN_YFS', '地龙游', 50, 22, 14, 8, { lift: 26, cpush: 4 }), jn: '艮字 · 地龙游', desc: '逆盘 · 钻进地下往前游 300（这段时间打不到），出土时地刺把对手挑飞' }),
        YBS: CASTM('MV_YAN_YBS', '乱金柝', 8, 2, 16, 'yChrono', { cd: 600, cdSlot: 'BS', sk: { type: 'chrono' }, panTo: 0, jn: '风后奇门 · 乱金柝', desc: '逆盘 · 拨动时间：把局里（局外 300 以内）的对手拉到身前，对手的时间慢一半（不到 1 秒）；在自己局里时，自己的时间倒回两秒前（这两秒掉的血找回三成）。用完回到顺盘' }),
        FIN: MV('MV_YAN_FIN', '拨转四盘', 13, 12, 30, 168, 0, 0, 160, 120, 130, 18, 'yFin', { finisher: true, cpush: 0 }) } },
    kit: {
      S: CASTM('MV_YAN_S', '萤火流光', 7, 2, 12, 'yFlick', { cd: 90, sk: { type: 'proj', spd: 22, hy: 118, w: 34, life: 14 }, hit: HITM('MV_YAN_S', '萤火流光', 46, 20, 10, 7, { cpush: 6 }), ai: [140, 320], desc: '顺盘 · 离字：指尖弹出短程火星。附近已有有效落点时，火星扫向落点所在的纵深' }),
      FS: CASTM('MV_YAN_FS', '土河车', 10, 2, 16, 'yEarth', { cd: 240, sk: { type: 'proj', spd: 13, hy: 30, w: 44, life: 34, ground: true }, hit: HITM('MV_YAN_FS', '土河车', 44, 22, 14, 8, { lift: 22, reach: 110, pullIn: 115 }), ai: [160, 440], desc: '顺盘 · 坤字：贴地土浪打中后卷人回身边；在落点附近打中时会收掉落点，把对手卷回那条线' }),
      BS: CASTM('MV_YAN_BS', '天机变', 6, 3, 14, 'ySeal', { cd: 120, sk: { type: 'ring', r0: 30, r1: 130, dur: 10 }, hit: HITM('MV_YAN_BS', '天机变', 22, 12, 8, 5, { cpush: 12 }), panTo: 1, ai: [0, 140], desc: '顺盘 · 双手一合拨转阵盘：身周震开一圈炁，转入逆盘' }),
    },
    nj: { S: ['萤火流光', '离字 · 萤火流光'], FS: ['土河车', '坤字 · 土河车'], BS: ['天机变', '奇门 · 天机变'], FIN: ['拨转四盘', '风后奇门 · 拨转四盘'] },
    wp: { name: '太极双手 · 炁', style: '观星台 · 掌法', kind: 'magic', sfx: 'chime', tip: 0 },
    own: {   // 顺盘 · 四正手「揽雀尾」掤、捋、挤、按（轻击四段，按把人推出去）+ 重击云手（化劲）
      L: MV('MV_YAN_L', '掤', 5, 3, 10, 24, 11, 6, 124, 128, 50, 5, 'yPeng', { cpush: 3, desc: '顺盘 · 四正手：前臂圆撑往外一掤，出手快' }),
      L2: MV('MV_YAN_L2', '捋', 6, 3, 11, 24, 11, 6, 130, 120, 56, 5, 'yLu', { cpush: -5, reach: 82, desc: '顺盘 · 往回一捋。与上一掌都在局内命中时，在对手脚下标记一个落点。' }),
      L3: MV('MV_YAN_L3', '挤', 6, 3, 12, 28, 13, 8, 118, 128, 62, 6, 'yJi', { cpush: 2, reach: 92, desc: '顺盘 · 后手贴着前腕往前一挤，贴身不放' }),
      L4: MV('MV_YAN_L4', '按', 10, 4, 20, 40, 19, 12, 150, 116, 84, 8, 'yAn', { cpush: 12, reach: 210, desc: '顺盘 · 双掌往前下一按、整劲发出：炁浪把人推出一大截' }),
      H: MV('MV_YAN_H', '云手', 13, 4, 24, 46, 20, 14, 140, 124, 84, 9, 'yYun', { hua: 7, cpush: 8, desc: '顺盘 · 两手如云轮转：出手前化开正面攻击。局内化开近身招会定下落点' }),
    },
    draw: [], el: { k: '宙', c1: '#f6eccb', c2: '#b89a52', glow: 'rgba(230,205,140,' },
    pal: { c: '#e3cf8f', d: '#1c1a14', e: '#f6eccb' }, frame: 'M17 3H31L45 17V31L31 45H17L3 31V17Z' },
  { key: 'FU', base: 'CH_YUE', mob: 'mid',   // v7.0：缚 · 锁链（机制、画面、电脑在「缚 · 锁链」一节）
    ch: { id: 'CH_FU', name: '缚', title: '锁链狱吏', role: '控场型：唯一能把对手拴住的人——飞钩拴住，拽到身前、顺链扑过去，或者把链钉在地上把对手圈住；对手按破链键能断链',
      mech: { id: 'MECH_TETHER', name: '锁链', desc: '专属键甩出飞钩，钩中就拴住对手 5 秒（飞钩只让对手顿一下，不开连段）：两人离得比链长远时链子绷紧，轻的被拖、重的拖不动。拴住时专属键 = 拽（把对手拽到身前；拽不动磐，反过来把自己拽过去），前 + 特技 = 顺链（自己扑过去肩撞），后 + 特技 = 钉链（钉在地上 4 秒，对手出不了那一圈）。对手没被连时按破链键花 35 能量能断链，一直往外挣也会挣断。' },
      sigAct: 'fu', tether: true, noSkin: true,
      color: '#4b5560', dark: '#22282e', alt: '#9a4a2a', altDark: '#4e2412', skin: '#d2a882', hair: '#121212', sash: '#b8463a',
      scarf: { at: 'hip', n: 4, len: 10 }, build: 30, scale: 1.04,
      walk: 4.3, atk: 0.95, def: 1.0, brkGain: 1.0, chainWin: 1.0, grd: 105, stats: { 攻: 3, 速: 3, 守: 3 },
      moves: {
        FL: MV('MV_FU_FL', '试索', 5, 3, 11, 30, 13, 0, 120, 124, 46, 5, 'fJab',
          { cpush: 3, next: 'L2', gap: 3, arcSlot: 'L', desc: '活链轻击第一段，以前臂和贴身链环试距。' }),
        FL2: MV('MV_FU_FL2', '回索', 7, 3, 13, 32, 14, 0, 156, 116, 56, 5, 'fYank',
          { cpush: -4, next: 'L3', gap: 4, arcSlot: 'L2', chainLen: -32, desc: '活链轻击第二段，打中时收短 32 单位，最短到链距下限。' }),
        FL3: MV('MV_FU_FL3', '松扣', 9, 4, 18, 46, 21, 0, 150, 134, 80, 7, 'fCoil',
          { cpush: 7, lift: 20, arcSlot: 'L3', chainLen: 44, desc: '活链轻击第三段，打中时挑起对手，同时放出 44 单位链长。' }),
        FCAST: MV('MV_FU_CAST', '放索', 10, 3, 19, 24, 10, 4, 206, 99, 48, 5, 'fDart', { cpush: 7, desc: '前＋轻甩出链头，能打到拳外。出手慢，挥空收链时可被抢攻。' }),
        FREEL: MV('MV_FU_REEL', '紧索', 8, 3, 16, 23, 10, 4, 177, 103, 52, 5, 'fYank', { cpush: -12, reach: 85, desc: '活链拴住对手时前＋轻，收半截链把对手带近；链仍系着，可以再接拽。' }),
        FH: CASTM('MV_FU_FH', '飞钩', 9, 2, 16, 'fHook', { cd: 240, cdSlot: 'F', sk: { type: 'proj', spd: 26, hy: 116, w: 26, life: 15 }, hit: HITM('MV_FU_FH', '飞钩', 16, 8, 6, 5, { cpush: 0, hook: true }), jn: '锁术 · 飞钩', desc: '专属键：甩出带钩的链子（射程约 390，冷却 4 秒），钩中就拴住对手 5 秒' }),
        FY: CASTM('MV_FU_FY', '拽', 5, 2, 14, 'fYank', { sk: { type: 'yank' }, desc: '拴住时按专属键：把对手拽到身前、踉跄一下；拽不动比自己重的（磐），反过来把自己拽过去；空中的隼直接拽下地' }),
        FT: CASTM('MV_FU_FT', '顺链', 6, 1, 16, 'fReel', { cd: 180, cdSlot: 'FS', sk: { type: 'zip' }, hit: HITM('MV_FU_FT', '顺链', 52, 24, 12, 8, { lift: 18, cpush: 6 }), jn: '锁术 · 顺链', desc: '拴住时前 + 特技：顺着链子扑到对手身前，肩撞挑起（链子收回）' }),
        FN: CASTM('MV_FU_FN', '钉链', 8, 2, 14, 'fNail', { cd: 240, cdSlot: 'BS', sk: { type: 'nail' }, jn: '锁术 · 钉链', desc: '拴住时后 + 特技：把链子钉进脚下 4 秒，对手跑不出钉子周围那一圈；钉住后再按专属键收链' }),
        FIN: MV('MV_FU_FIN', '千钧锁', 13, 12, 30, 170, 0, 0, 160, 120, 130, 18, 'fFin', { finisher: true, cpush: 0 }) } },
    kit: {
      S: CASTM('MV_FU_S', '地蛇', 10, 2, 16, 'fSnake', { cd: 120, sk: { type: 'proj', spd: 15, hy: 26, w: 40, life: 28, ground: true }, hit: HITM('MV_FU_S', '地蛇', 46, 22, 14, 8, { lift: 16, cpush: 4, chainLen: -18 }), ai: [160, 440], desc: '链子贴地打脚下，活链中命中还可收短 18 单位' }),
      FS: CASTM('MV_FU_FS', '链镖', 8, 2, 14, 'fDart', { cd: 150, sk: { type: 'proj', spd: 24, hy: 120, w: 20, life: 18 }, hit: HITM('MV_FU_FS', '链镖', 40, 20, 10, 6, { cpush: 5 }), ai: [180, 460], desc: '直线甩出链镖（拴住时换成顺链）' }),
      BS: CASTM('MV_FU_BS', '铁索横江', 10, 3, 18, 'fSpin', { cd: 180, sk: { type: 'ring', r0: 40, r1: 175, dur: 12 }, hit: HITM('MV_FU_BS', '铁索横江', 50, 24, 18, 9, { cpush: 14 }), ai: [0, 170], desc: '链子绕身抽开一圈，前后都打得到（拴住时换成钉链）' }),
    },
    nj: { S: ['地蛇', '锁术 · 地蛇'], FS: ['链镖', '锁术 · 链镖'], BS: ['铁索横江', '锁术 · 铁索横江'], FIN: ['千钧锁', '镇链奥义 · 千钧锁'] },
    wp: { name: '镇链钩锁', style: '锁吏 · 钩链', kind: 'magic', sfx: 'heavy', tip: 0 },
    own: {   // 缚：链子缠拳、横抽、缠颈上提；重击抡铁坠
      L: MV('MV_FU_L', '钩拳', 5, 3, 11, 30, 13, 0, 118, 124, 46, 5, 'fJab', { cpush: 3, desc: '缠着链子的拳头一记短钩，出手快' }),
      L2: MV('MV_FU_L2', '回链', 7, 3, 13, 32, 14, 0, 172, 116, 56, 5, 'fWhip', { cpush: 4, desc: '链子横着抽回来，距离长' }),
      L3: MV('MV_FU_L3', '缠颈', 9, 4, 18, 46, 21, 0, 150, 134, 80, 7, 'fCoil', { cpush: 6, lift: 20, desc: '链子缠住往上一提，把人挑起来' }),
      H: MV('MV_FU_H', '流星锤', 15, 5, 22, 74, 30, 0, 236, 112, 70, 10, 'fMace', { cpush: 10, desc: '抡出链尾的铁坠，距离很远；出手慢' }),
    },
    draw: [], el: { k: '锁', c1: '#f3dcc8', c2: '#b8563a', glow: 'rgba(220,130,90,' },
    pal: { c: '#d0734a', d: '#1a0f0a', e: '#f3d9c6' }, frame: 'M14 6H34A10 10 0 0 1 44 16V32A10 10 0 0 1 34 42H14A10 10 0 0 1 4 32V16A10 10 0 0 1 14 6Z' },
  { key: 'ZHUAN', base: 'CH_LING', mob: 'mid',   // v7.0：篆 · 落笔成字（机制、画面、电脑在「篆 · 落笔成字」一节）
    ch: { id: 'CH_ZHUAN', name: '篆', title: '碑林书客', role: '书写型：唯一按笔顺写字施法的人——轻、重、三个技能各是一种笔画，写对一个字按专属键落款，字就成真；挨打笔就断',
      mech: { id: 'MECH_SCRIPT', name: '落笔成字', desc: '轻 = 横、重 = 竖、特技 = 撇、前 + 特技 = 捺、后 + 特技 = 点。按笔顺写出「十 三 人 大 川 火 木」中的一个字，按专属键落款，字就成真：十 横竖、三 横横横、人 撇捺、大 横撇捺、川 撇竖竖、火 点撇撇捺、木 横竖撇捺。没写成就落款只甩出一团墨。笔画 2.5 秒不接就干了，被打中笔就断。' },
      sigAct: 'zhuan', scribe: true, ranged: true, noSkin: true,
      color: '#2e2f38', dark: '#121318', alt: '#8c6a3e', altDark: '#4a3820', skin: '#e4c8a8', hair: '#0c0c10', sash: '#c8322c',
      scarf: { at: 'head', n: 5, len: 11 }, build: 24, scale: 0.98,
      walk: 4.4, atk: 0.92, def: 1.02, brkGain: 1.05, chainWin: 1.0, grd: 95, stats: { 攻: 3, 速: 3, 守: 2 },
      moves: {
        ZHIDE: MV('MV_ZHUAN_HIDE', '藏锋', 6, 3, 15, 19, 8, 3, 112, 105, 52, 4, 'zDian', { advance: -20, cpush: 5, desc: '后＋轻用笔尾短打，退半步。保留笔顺。有足够湿墨时，可在落笔前用藏锋收笔一次，额外消耗 24 帧墨。' }),
        ZS: CASTM('MV_ZHUAN_ZS', '落款', 6, 2, 12, 'zSeal', { sk: { type: 'seal' }, desc: '专属键：写成了字就按下印章，字成真（落款冷却 2.5 秒）' }),
        ZB: CASTM('MV_ZHUAN_ZB', '墨团', 6, 2, 14, 'zSeal', { sk: { type: 'proj', spd: 16, hy: 110, w: 22, life: 16 }, hit: HITM('MV_ZHUAN_ZB', '墨团', 18, 8, 4, 4, { cpush: 2 }), desc: '没写成字时落款：甩出一团墨' }),
        FIN: MV('MV_ZHUAN_FIN', '永字八法', 13, 12, 30, 172, 0, 0, 160, 120, 130, 18, 'zFin', { finisher: true, cpush: 0 }) } },
    kit: {
      S: CASTM('MV_ZHUAN_S', '掠', 7, 2, 12, 'zPie', { cd: 100, stroke: 'p', sk: { type: 'proj', spd: 18, hy: 120, w: 28, life: 20 }, hit: HITM('MV_ZHUAN_S', '掠', 34, 16, 8, 6, { cpush: 4 }), ai: [160, 380], desc: '撇：一撇甩出墨刃（飞行物）' }),
      FS: CASTM('MV_ZHUAN_FS', '磔', 9, 2, 14, 'zNa', { cd: 120, stroke: 'n', sk: { type: 'proj', spd: 14, hy: 24, w: 42, life: 22, ground: true }, hit: HITM('MV_ZHUAN_FS', '磔', 40, 20, 12, 7, { lift: 14, cpush: 4 }), ai: [140, 320], desc: '捺：一捺贴地推出墨浪' }),
      BS: CASTM('MV_ZHUAN_BS', '侧', 4, 1, 14, 'zDian', { cd: 90, stroke: 'd', dash: -1, dist: 80, invF: 6, sk: { type: 'dot' }, desc: '点：后撤一步点一点墨，开头无敌' }),
    },
    nj: { S: ['掠', '永字八法 · 掠'], FS: ['磔', '永字八法 · 磔'], BS: ['侧', '永字八法 · 侧'], FIN: ['永字八法', '碑林奥义 · 永字八法'] },
    wp: { name: '如椽笔', style: '书法 · 巨笔', kind: 'magic', sfx: 'chime', tip: 0 },
    own: {   // 篆：轻 = 横（勒），三段正好是「三」；重 = 竖（努，悬针）
      L: MV('MV_ZHUAN_L', '勒', 5, 3, 11, 26, 12, 0, 132, 122, 40, 5, 'zHeng', { cpush: 3, stroke: 'h', desc: '字谱没有一横或两横时，轻击用第一横快速起笔。笔锋落下才记笔画。' }),
      L2: MV('MV_ZHUAN_L2', '复勒', 6, 3, 12, 28, 12, 0, 138, 116, 44, 5, 'zHeng2', { cpush: 3, stroke: 'h', desc: '湿墨已有一横时，轻击反手横扫，笔锋扫得更远。' }),
      L3: MV('MV_ZHUAN_L3', '叠勒', 8, 4, 16, 40, 18, 0, 144, 128, 70, 7, 'zHeng3', { cpush: 6, lift: 18, stroke: 'h', desc: '湿墨已有两横时，轻击收笔上挑，写成「三」。收势更长。' }),
      H: MV('MV_ZHUAN_H', '努', 13, 4, 20, 62, 26, 0, 128, 150, 120, 9, 'zShu', { cpush: 8, stroke: 's', desc: '竖：悬针竖，笔锋从头顶往下砸' }),
    },
    draw: [], el: { k: '墨', c1: '#f4efe2', c2: '#2e2f38', glow: 'rgba(200,60,50,' },
    pal: { c: '#e7dfcb', d: '#111114', e: '#d8403a' }, frame: 'M5 5H43V43H5Z M5 5L43 43 M43 5L5 43' },
];
const NEW_IDS = NEW_DEFS.map(d => d.ch.id);
for (const def of NEW_DEFS) {
  const c = def.ch, B = CHAR[def.base], b = def.base;
  c.mob = def.mob; c.base = b; CHARS.push(c); CHAR[c.id] = c;
  KIT[c.id] = def.kit;
  for (const k in def.kit) { const m = def.kit[k]; m.slot = k; m.cid = c.id; if (m.hit) { m.hit.slot = k; m.hit.cid = c.id; } c.moves[k] = m; }
  for (const [k, [name, jn]] of Object.entries(def.nj)) { const m = c.moves[k]; Object.assign(m, { name, jn }); if (m.hit) m.hit.name = name; if (m.sk || m.finisher) m.wpose = 'sealW'; }
  WP[c.id] = def.wp; SK_BLADE[c.id] = def.wp.tip || undefined; c.weapon = def.wp;
  const BW = WP_MOVES[b], Wm = {};
  for (const k of ['L', 'L2', 'L3', 'L4', 'H']) {
    if (k === 'L4') { if (def.own && def.own.L4) Wm.L4 = { ...def.own.L4, slot: k, cid: c.id, sfx: def.wp.sfx }; continue; }
    if (def.own) { Wm[k] = { ...def.own[k], slot: k, cid: c.id, sfx: def.wp.sfx }; continue; }
    const [nm, tw] = def.wpm[k]; Wm[k] = { ...BW[k], ...tw, id: `MV_${def.key}_${k}`, name: nm, slot: k, cid: c.id, sfx: def.wp.sfx };
    delete Wm[k].next; delete Wm[k].gap; delete Wm[k].desc;
  }
  Wm.L.next = 'L2'; Wm.L2.next = 'L3'; if (Wm.L4) Wm.L3.next = 'L4';   // 衍：轻击四段
  for (const k of Wm.L4 ? ['L', 'L2', 'L3'] : ['L', 'L2']) Wm[k].gap = Math.floor(Wm[k].recovery * .35);
  WP_MOVES[c.id] = Wm;
  const extra = Object.fromEntries(['YTURN', 'FCAST', 'FREEL', 'FL', 'FL2', 'FL3', 'ZHIDE', 'GB', 'AL', 'AH', 'AS', 'PL', 'PL2', 'PH', 'YL', 'YL2', 'YL3', 'YL4', 'YH', 'YS', 'YFS', 'YBS', 'FH', 'FY', 'FT', 'FN', 'ZS', 'ZB'].filter(k => c.moves[k]).map(k => [k, c.moves[k]]));   // 专属招式（盾击、空中招、傀儡招）
  c.moves = { L: Wm.L, L2: Wm.L2, L3: Wm.L3, ...(Wm.L4 ? { L4: Wm.L4 } : {}), H: Wm.H, ...extra, S: c.moves.S, FS: c.moves.FS, BS: c.moves.BS, FIN: c.moves.FIN };
  for (const k in c.moves) Object.assign(c.moves[k], { slot: k, cid: c.id });
  if (c.moves.AS && c.moves.AS.hit) Object.assign(c.moves.AS.hit, { slot: 'AS', cid: c.id });
  if (!def.own) for (const T of [SK_POSE, SK_PROP, SK, NJ_CAST, NJ_ULT, WP_FX, WP_HIT, WP_SFX, CH_FX]) if (T[b] && !(c.id in T)) T[c.id] = T[b];   // 有自己画面的角色不借原角色
  NJ_DRAW[c.id] = {}; NJ_FRONT[c.id] = {};
  for (const [src, type] of def.draw) { if (NJ_DRAW[src] && NJ_DRAW[src][type]) NJ_DRAW[c.id][type] = NJ_DRAW[src][type]; if (NJ_FRONT[src] && NJ_FRONT[src][type]) NJ_FRONT[c.id][type] = NJ_FRONT[src][type]; }
  NJ_EL[c.id] = def.el; IC_PAL[c.id] = def.pal; IC_FRAME[c.id] = def.frame;
  const icon = (id, from) => { if (ICONS[from] && !ICONS[id]) ICONS[id] = { ...ICONS[from], fam: c.id }; };
  for (const k in c.moves) icon(c.moves[k].id, (B.moves[k] || (k[0] === 'A' && B.moves[k.slice(1)]) || B.moves.L).id);
  icon(c.mech.id, B.mech.id);
}
Object.assign(MOVE_INPUT, { YTURN: '轻击命中后 · 后＋轻', FCAST: '前＋轻', FREEL: '活链中 · 前＋轻', FL: '活链 · 轻击第一段', FL2: '活链 · 轻击第二段', FL3: '活链 · 轻击第三段', ZHIDE: '后＋轻', FH: '专属键', FY: '拴住时 · 专属键', FT: '拴住时 · 前 + 特技', FN: '拴住时 · 后 + 特技', ZS: '专属键（写成了字）', ZB: '专属键（没写成）', L4: '轻击 · 第四段', YL: '逆盘 · 轻击', YL2: '逆盘 · 轻击第二段', YL3: '逆盘 · 轻击第三段', YL4: '逆盘 · 轻击第四段', YH: '逆盘 · 重击', YS: '逆盘 · 特技', YFS: '逆盘 · 前 + 特技', YBS: '逆盘 · 后 + 特技', GB: '举盾中按轻', AL: '空中 · 轻击', AH: '空中 · 重击', AS: '空中 · 特技', PL: '换手后 · 轻击', PL2: '换手后 · 轻击第二段', PH: '换手后 · 重击' });

