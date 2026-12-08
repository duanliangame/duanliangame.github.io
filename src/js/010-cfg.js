/* ============================================================
   《断链》1V1 无限连段格斗 —— 原型
   所有可调内容都在下面的数据表里（CFG / DROP_LEVELS / CHARS / …）
   ============================================================ */
const W = 1280, H = 720;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const rand = (a, b) => a + Math.random() * (b - a), randi = (a, b) => Math.floor(rand(a, b + 1)), pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const FB = '"Ma Shan Zheng","Noto Sans SC",serif', FN = '"Oswald","Noto Sans SC",sans-serif', FU = '"Noto Sans SC",system-ui,sans-serif';
const INK = '#0d0a09', BONE = '#efe9df', RED = '#e8432b', MUTE = '#a39a8f';
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const TOUCH = matchMedia('(pointer: coarse)').matches;

/* ---------- 一、全局参数 CFG（帧 = 1/60 秒） ---------- */
const CFG = {
  HP: 1600, ROUND_TIME: 99, ROUNDS_TO_WIN: 2,
  GROUND: 620, STAGE_W: 2400, WALL_L: 70, WALL_R: 2330, PARALLAX: 0.42, MAX_SEP: 1060, MOVE_MUL: 1.3, GRAVITY: 0.95, BUFFER: 8,
  BRK_MAX: 100, BRK_COST: 100, BRK_START: 20,
  GAIN: { guard: 6, landHit: 2, commit: 6, passive: 0.02 },
  CHAIN_WINDOW: 40, WINDOW_MUL: 1, CHAIN_DIST: 100,
  REPEAT_LIMIT: 3, REPEAT_MOM_MUL: 0.5, REPEAT_DMG_MUL: 0.7,
  IMMEDIATE_RATIO: 0.3, FIN_MIN_LV: 2, COUNTER_MOM: 20,
  END_PROTECT: 10, FIN_DOWN: 100,
  GRD_REGEN: 0.35, GRD_CRUSH_STUN: 46,
  BREAK_STAGGER: 50, BREAK_INV: 30, BREAK_PUSH: 16,
  HS_BASE: 22, HS_DECAY: 0.04, HS_FLOOR: 0.2, RECOVER_INV: 6,
  CHAI_COST: 0.6, CHAI_WIN: 8, CHAI_MISS_LOCK: 45, CHAI_MISS_COST: 15,
  TUG_DECAY: 0.1, TUG_EVADE: 20, TUG_CHAI: 40, ZY_TIME: 480,
  PARRY_WINDOW: 6, PARRY_STUN: 26, PARRY_GAIN: 12, DOUBLE_TAP: 12,
  HEAT_SK: 10, HEAT_COOL: 0.25, BERSERK: 300, BERSERK_DMG: 1.18, BERSERK_BURN: 8, HEAT_BACKFIRE: 90, ASSIST_CD: 720, ASSIST_START: 300, HEAL: 80,
  BURN_TIME: 360, BURN_MOM: 1.25, BURN_WIN: 1.25, BURN_DMG: 1.1, WALL_MOM: 25, THROW_RANGE: 112,
  FROST_MAX: 5, FROST_BRK: 0.12, FROST_SPD: 0.06, FREEZE_MOM: 40, ARMOR_DMG: 0.8, CHARGE_TIME: 60, CHARGE_KEEP: 120, ZAP_DMG: 1.9, ZAP_MOM: 30, MONK_FREEZE: 50,
  AI_LEVEL: 1, SHAKE: !REDUCED, SOUND: true, SFX_VOLUME: 100, VIBRATE: true, STICK_MODE: 'float', CAMERA: true, TOUCH_LIFT: 96, SKETCH: true, KEY_HINTS: true,
  GRAPHICS: 'auto', FPS_LIMIT: 60, UI_FX: 'push', GLASS: true,
  Z_MAX: 200, Z_Y0: 600, Z_Y1: 780, Z_SCALE0: 0.84, Z_SCALE1: 1.1, Z_SPEED: 3, Z_HIT: 30, Z_BODY: 18, Z_TRACK: 10, SIDE_DIST: 46,
  RUN_DELAY: 16, RUN_MUL: 1.5, RUN_BACK: 1.2, RUN_SKID: 8,
  // v4.0：手感、决斗场、新角色
  EVADE_CD: 30, ZOOM_MIN: 0.72,
  // 隼·踏风（协议 22）：跳跃、空中招、蹬墙、对空
  WIND_MAX: 100, WIND_REGEN: 0.9, JUMP_COST: 20, JUMP2_COST: 25, FEINT_COST: 25, WALL_COST: 15, JUMP_V: 19, JUMP2_V: 15, JUMP_VX: 6.5, LAND_LAG: 6, AIR_ACTS: 2,
  QUIVER: 6, RELOAD: 12, LAST_DMG: 1.5, LAST_MOM: 25,
  IAI_FULL: 72, IAI_MIN: 40, IAI_MAX: 95, IAI_TAKE: 0.8, IAI_CD: 240,
  MARK_LIFE: 600, MARK_CD: 180, SWAP_BONUS: 15,
  TIDE_AUTO: 480, TIDE_CD: 90,
  BEAT: 36, BEAT_WIN: 4, BEAT_DMG: 1.25, BEAT_MOM: 1.8, BEAT_CD: 0.7,
  // 傀·缠丝（协议 23）：傀儡常驻，本体用「换手」操控
  PUP_HP: 450, PUP_SHARE: 0.4, PUP_CUT: 360, THREAD_MAX: 380, SILK_MUL: 1.05, PUP_SPEED: 3.8,
  // 专属键 · 磐举盾（协议 21）
  SHIELD_MAX: 100, GUARD_DRAIN: 0.8, SHIELD_REGEN: 0.4, GUARD_BREAK: 70, GUARD_REUSE: 50, PERFECT_WIN: 8, PERFECT_STUN: 26,
  GUARD_TUG: 6, PERFECT_TUG: 30, GUARD_WALK: 1.2, GUARD_TURN: 16, WALL_TIME: 300, WALL_REPLANT: 180,
};
const CFG_DESC = {
  HP: '生命值上限', ROUND_TIME: '每回合秒数（0 = 不限时）', ROUNDS_TO_WIN: '获胜所需回合数',
  GROUND: '地面高度（像素）', STAGE_W: '场地宽度（像素）；大于 1280 时镜头横向跟随', WALL_L: '左墙', WALL_R: '右墙（自动 = 场地宽度 − 左墙）', PARALLAX: '远景视差（0 = 远景不动，1 = 和地面一起动）', MAX_SEP: '两人最远距离（保证两人都在画面里）', MOVE_MUL: '移动速度倍率（走路、纵深移动和冲刺）', GRAVITY: '重力', BUFFER: '按键预输入缓存（帧）',
  BRK_MAX: '破链能量上限', BRK_COST: '破链一次消耗的能量', BRK_START: '每回合开局的破链能量',
  GAIN: '其他充能：命中对手 / 每次掉落结算（守方）/ 每帧自然增长',
  CHAIN_WINDOW: '（v3.0 起不用，改为受击硬直 HS_BASE）', WINDOW_MUL: '受击硬直倍率', CHAIN_DIST: '连段中守方被锁定在攻方前方的距离',
  BURN_TIME: '燃链持续帧数', BURN_MOM: '燃链期间连段势倍率', BURN_WIN: '燃链期间对手受击硬直倍率', BURN_DMG: '燃链期间伤害倍率',
  WALL_MOM: '撞墙时额外连段势（每次连段最多 2 次）', THROW_RANGE: '投技距离',
  FROST_MAX: '霜·寒气层数上限', FROST_BRK: '每层寒气降低的破链充能比例', FROST_SPD: '每层寒气降低的移速比例', FREEZE_MOM: '冰封额外连段势', ARMOR_DMG: '岳·霸体吃下攻击时承受的伤害比例',
  CHARGE_TIME: '雷·蓄满 3 段所需帧数', CHARGE_KEEP: '雷·松开后段数保留帧数', ZAP_DMG: '雷·3 段伤害倍率（1、2 段按比例）', ZAP_MOM: '雷·3 段额外连段势', MONK_FREEZE: '武僧定身帧数',
  REPEAT_LIMIT: '同一招连续命中达到此次数，连段中断', REPEAT_MOM_MUL: '重复招式的连段势倍率', REPEAT_DMG_MUL: '重复招式的伤害倍率',
  IMMEDIATE_RATIO: '每击立即生效的伤害比例，其余进入暂存', FIN_MIN_LV: '可用终结技的最低掉落阶段', COUNTER_MOM: '反击起手（打断对手出招）额外的连段势',
  END_PROTECT: '连段结束后守方额外的无敌帧（防止立刻再起手）', FIN_DOWN: '吃到终结技后的倒地帧数',
  HS_BASE: '受击硬直基础帧数（再加上招式的 hitstop）；硬直结束守方立刻能动', HS_DECAY: '连段每多一击硬直减少的比例', HS_FLOOR: '硬直最低比例（连段越长越难接，没有无限连）', RECOVER_INV: '挣脱硬直后的无敌帧',
  CHAI_COST: '拆招消耗 = 破链能量上限消耗 × 这个比例', CHAI_WIN: '拆招判定：对方招式出手前这么多帧到命中前都算拆中', CHAI_MISS_LOCK: '拆空后多少帧不能再拆', CHAI_MISS_COST: '拆空扣的能量',
  TUG_DECAY: '没人在连段时，势条每帧回中多少', TUG_EVADE: '闪避推势', TUG_CHAI: '拆招推势', ZY_TIME: '终焉状态持续帧数',
  BREAK_STAGGER: '被破链后攻方的硬直（帧）', BREAK_INV: '破链后守方的无敌帧', BREAK_PUSH: '破链把攻方弹开的速度',
  AI_LEVEL: '电脑难度 0 / 1 / 2', SHAKE: '屏幕震动', SOUND: '音效', SFX_VOLUME: '本机音效音量 0–100', VIBRATE: '手机振动反馈（安卓支持，iPhone 浏览器不支持）', STICK_MODE: '触屏摇杆：float 跟随手指 / fixed 固定位置', TOUCH_LIFT: '触屏时战斗画面最多上移多少像素，给按键让出底部', SKETCH: '手绘风渲染角色',
  GRAPHICS: '本机画质', FPS_LIMIT: '本机绘制帧率上限', GLASS: '本机界面琉璃浮层（暂停菜单、弹窗、提示条半透明）',
  Z_MAX: 'Z 轴（纵深）范围', Z_Y0: 'Z=0（最里）时脚底的屏幕高度', Z_Y1: 'Z 最大（最外）时脚底的屏幕高度', Z_SCALE0: '最里侧角色缩放', Z_SCALE1: '最外侧角色缩放',
  Z_SPEED: '纵深移动速度', Z_HIT: '招式默认的纵深判定宽度（Z 差超过就打不中）', Z_BODY: '身体碰撞的纵深厚度（Z 差小于它两人才会互相挡住；比判定窄，不会“撞得到却打不到”）', Z_TRACK: '出手时朝对手纵深自动修正的最大距离（转向）', SIDE_DIST: '侧闪移动的纵深距离',
  RUN_DELAY: '按住同一方向多少帧后跑起来', RUN_MUL: '向前跑的速度 = 走速 × 这个倍数', RUN_BACK: '转身往回跑的速度 = 走速 × 这个倍数（往回走是 0.8）', RUN_SKID: '松开跑步后急停的帧数（只影响姿势和尘土）',
  PARRY_GAIN: '闪避成功获得的破链能量（侧闪 / 后撤步的无敌时间里躲开一次攻击）',
  DOUBLE_TAP: '双击方向触发冲刺 / 后撤步的间隔（帧）', HEAT_SK: '烬·技能升温（轻击 4 成、重击 8 成）', HEAT_COOL: '烬·停手后每帧降温', BERSERK: '烬·暴走帧数', BERSERK_DMG: '烬·暴走伤害倍率', BERSERK_BURN: '烬·暴走每秒掉血', HEAT_BACKFIRE: '烬·暴走被拆招的反噬伤害', ASSIST_CD: '外援冷却（帧）', ASSIST_START: '每回合开局外援剩余冷却（帧）',
  HEAL: '药师外援的回复量', CAMERA: '动态镜头（连段时推近）',
  EVADE_CD: '闪避冷却：后撤步 / 侧闪开始后这么多帧内不能再闪（冲刺不算）', ZOOM_MIN: '大决斗场两人拉远时镜头最多缩到多少',
  WIND_MAX: '隼·风量上限', WIND_REGEN: '隼·落地后每帧回风量', JUMP_COST: '隼·起跳耗风量', JUMP2_COST: '隼·二段跳耗风量', FEINT_COST: '隼·空中变招（反拆招）耗风量', WALL_COST: '隼·蹬墙耗风量', JUMP_V: '隼·起跳初速度', JUMP2_V: '隼·二段跳初速度', JUMP_VX: '隼·带方向起跳的水平速度', LAND_LAG: '隼·普通落地硬直帧数', AIR_ACTS: '隼·一次腾空最多出几次空中招', SHIELD_MAX: '磐·盾量上限', GUARD_DRAIN: '磐·格挡耗盾 = 招式伤害 × 这个倍率', SHIELD_REGEN: '磐·放下盾 1 秒后每帧回盾',
  GUARD_BREAK: '磐·破盾眩晕帧数', GUARD_REUSE: '磐·破盾后盾量回到这么多才能再举', PERFECT_WIN: '磐·盾反判定：按下专属键后这么多帧内被打中', PERFECT_STUN: '磐·盾反后对手硬直', GUARD_TUG: '磐·普通格挡推势', PERFECT_TUG: '磐·盾反推势', GUARD_WALK: '磐·举盾时的移动速度', GUARD_TURN: '磐·举盾时对手绕到背后多少帧才转身', WALL_TIME: '磐·立盾持续帧数', WALL_REPLANT: '磐·收盾后多少帧才能再立',
  BEAT: '铃·一拍的帧数', BEAT_WIN: '铃·踩拍容许的前后帧数', BEAT_DMG: '铃·踩拍伤害倍率', BEAT_MOM: '铃·踩拍势倍率', BEAT_CD: '铃·踩拍时技能冷却倍率', TIDE_AUTO: '澜·不手动换潮时自动涨落的帧数', TIDE_CD: '澜·手动换潮冷却帧数', MARK_LIFE: '影·影印持续帧数', MARK_CD: '影·影印消失后多久能再放', SWAP_BONUS: '影·换位后 1 秒内命中的额外势', IAI_FULL: '霜·蓄锋满所需帧数', IAI_MIN: '霜·拔刀斩最低伤害', IAI_MAX: '霜·拔刀斩满蓄伤害', IAI_TAKE: '霜·当身反斩时自己仍承受的伤害比例', IAI_CD: '霜·当身后多久不能再收刀（帧）', QUIVER: '弦·箭袋容量', RELOAD: '弦·装填一支箭的帧数', LAST_DMG: '弦·最后一支「满月矢」伤害倍率', LAST_MOM: '弦·满月矢额外势',
  PUP_HP: '傀·傀儡耐久', PUP_SHARE: '傀·傀儡挨打时本体跟着掉血的比例', PUP_CUT: '傀·傀儡毁掉后「断线」帧数', THREAD_MAX: '傀·丝线最长（像素）', SILK_MUL: '傀·本体引爆缠丝的伤害倍率', PUP_SPEED: '傀·傀儡移动速度',
};

