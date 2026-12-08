/* ---------- 后台配置 RULES：后台改、前端读；联机开局时把配置快照写进 setup.cfg，双方用同一份 ---------- */
const RULE_FLAGS = { grand: '大决斗场模式', items: '决斗场道具刷新', obstacles: '决斗场石柱掩体', zones: '决斗场地形（疾风道 / 聚气阵）', newChars: '新角色（隼 / 磐 / 弦 / 傀）', evadeKey: '独立闪避键', keyHints: '对战键位提示', event: '裂链之夜活动', daily: '今日试炼' };
const RULE_GLOBAL = { MOVE_MUL: [.6, 2.4, '全局移动速度倍率'], BUFFER: [2, 20, '预输入缓存（帧）'], DOUBLE_TAP: [6, 24, '双击方向判定间隔（帧）'], EVADE_CD: [0, 120, '闪避冷却（帧）'], HP: [600, 4000, '默认生命'], ROUND_TIME: [30, 199, '每回合秒数'], ASSIST_CD: [120, 1800, '外援冷却（帧）'] };
const RULE_MECH = { BEAT: [20, 80, '铃·一拍帧数'], BEAT_WIN: [1, 10, '铃·踩拍容许帧数'], BEAT_DMG: [1, 1.6, '铃·踩拍伤害倍率'], BEAT_MOM: [1, 2, '铃·踩拍势倍率'], TIDE_AUTO: [180, 1800, '澜·自动涨落帧数'], TIDE_CD: [0, 600, '澜·换潮冷却帧数'], MARK_LIFE: [120, 1800, '影·影印持续帧数'], MARK_CD: [0, 900, '影·影印冷却帧数'], SWAP_BONUS: [0, 60, '影·换位命中加势'], IAI_FULL: [24, 180, '霜·蓄锋帧数'], IAI_MIN: [20, 120, '霜·拔刀最低伤害'], IAI_MAX: [60, 240, '霜·拔刀满蓄伤害'], IAI_TAKE: [0, 1, '霜·反斩承伤比例'], IAI_CD: [0, 600, '霜·当身后收刀冷却'], HEAT_SK: [3, 30, '烬·技能升温'], HEAT_COOL: [.05, 1, '烬·降温速度'], BERSERK: [120, 600, '烬·暴走帧数'], BERSERK_DMG: [1, 2, '烬·暴走伤害倍率'], BERSERK_BURN: [0, 30, '烬·暴走每秒掉血'], HEAT_BACKFIRE: [0, 250, '烬·被拆反噬'], FROST_MAX: [1, 10, '霜·寒气上限'], CHARGE_TIME: [40, 240, '雷·蓄满帧数'], WIND_MAX: [40, 200, '隼·风量上限'], WIND_REGEN: [.2, 3, '隼·落地回风速度'], JUMP_COST: [5, 60, '隼·起跳耗风'], JUMP2_COST: [5, 60, '隼·二段跳耗风'], FEINT_COST: [5, 60, '隼·变招耗风'], LAND_LAG: [0, 30, '隼·落地硬直帧数'],
  SHIELD_MAX: [20, 300, '磐·盾量'], GUARD_DRAIN: [.2, 2, '磐·格挡耗盾倍率'], SHIELD_REGEN: [0, 2, '磐·回盾速度'], GUARD_BREAK: [30, 150, '磐·破盾眩晕帧数'], PERFECT_WIN: [3, 16, '磐·盾反判定帧数'], PERFECT_STUN: [10, 60, '磐·盾反后对手硬直'],
  QUIVER: [2, 12, '弦·箭袋容量'], RELOAD: [6, 90, '弦·装一支箭帧数'], LAST_DMG: [1, 3, '弦·满月矢伤害倍率'], LAST_MOM: [0, 80, '弦·满月矢额外势'], PUP_HP: [150, 1200, '傀·傀儡耐久'], PUP_SHARE: [0, 1, '傀·本体分担比例'], PUP_CUT: [60, 900, '傀·断线帧数'], THREAD_MAX: [240, 900, '傀·丝线最长'], SILK_MUL: [1, 2, '傀·引爆倍率'], PUP_SPEED: [2, 9, '傀·傀儡移速'],
  FU_HOOK_CD: [60, 900, '缚·飞钩冷却帧数'], FU_TETH_LIFE: [60, 900, '缚·拴住帧数'], FU_NAIL_LIFE: [60, 900, '缚·钉链帧数'], FU_LEN_MAX: [200, 600, '缚·链长上限'], FU_SNAP_COST: [0, 100, '缚·断链消耗能量'], FU_STRAIN: [120, 1200, '缚·挣断所需绷紧量'],
  ZHUAN_DRY: [60, 360, '篆·笔画变干帧数'], ZHUAN_SEAL_CD: [0, 300, '篆·落款冷却帧数'], ZHUAN_TREE_LIFE: [60, 600, '篆·「木」持续帧数'], LEI_ZAP_STUN: [0, 40, '雷·带电电麻帧数'] };
const RULE_ARENA = { grandW: [2400, 4800, '大决斗场宽度'], grandSep: [1060, 2000, '两人最远距离'], ZOOM: [.55, 1, '镜头最远缩放'], itemFirst: [60, 3600, '开局后首个道具（帧）'], itemEvery: [120, 3600, '道具刷新间隔（帧）'], itemMax: [0, 4, '场上道具上限'], healAmt: [0, 600, '回春丹回复量'], buffTime: [60, 900, '符的持续帧数'] };
const RULE_CHAR = { hp: [600, 4000, '生命'], walk: [1.5, 9, '走路速度'], atk: [.5, 2, '攻击倍率'], def: [.5, 2, '受伤倍率'], cdS: [0, 1800, '技能一冷却'], cdFS: [0, 1800, '技能二冷却'], cdBS: [0, 1800, '技能三冷却'] };
const RULE_INT = new Set(['BUFFER', 'DOUBLE_TAP', 'EVADE_CD', 'HP', 'ROUND_TIME', 'ASSIST_CD', 'BEAT', 'BEAT_WIN', 'TIDE_AUTO', 'TIDE_CD', 'MARK_LIFE', 'MARK_CD', 'SWAP_BONUS', 'IAI_FULL', 'IAI_MIN', 'IAI_MAX', 'IAI_CD', 'HEAT_SK', 'BERSERK', 'HEAT_BACKFIRE', 'FROST_MAX', 'CHARGE_TIME', 'WIND_MAX', 'JUMP_COST', 'JUMP2_COST', 'FEINT_COST', 'LAND_LAG', 'SHIELD_MAX', 'GUARD_BREAK', 'PERFECT_WIN', 'PERFECT_STUN', 'QUIVER', 'RELOAD', 'LAST_MOM', 'PUP_HP', 'PUP_CUT', 'THREAD_MAX', 'FU_HOOK_CD', 'FU_TETH_LIFE', 'FU_NAIL_LIFE', 'FU_LEN_MAX', 'FU_SNAP_COST', 'FU_STRAIN', 'ZHUAN_DRY', 'ZHUAN_SEAL_CD', 'ZHUAN_TREE_LIFE', 'LEI_ZAP_STUN', 'grandW', 'grandSep', 'itemFirst', 'itemEvery', 'itemMax', 'healAmt', 'buffTime', 'hp', 'cdS', 'cdFS', 'cdBS']);
const RULE_BASE = {
  global: Object.fromEntries(Object.keys(RULE_GLOBAL).map(k => [k, CFG[k]])),
  mech: Object.fromEntries(Object.keys(RULE_MECH).map(k => [k, CFG[k]])),
  arena: { grandW: 3600, grandSep: 1500, ZOOM: CFG.ZOOM_MIN, itemFirst: 600, itemEvery: 900, itemMax: 2, healAmt: 140, buffTime: 360 },
  chars: Object.fromEntries(CHARS.map(c => [c.id, { walk: c.walk, atk: c.atk, def: c.def, cdS: c.moves.S.cd || 0, cdFS: c.moves.FS.cd || 0, cdBS: c.moves.BS ? c.moves.BS.cd || 0 : 0 }])),
};
/* 把一份配置（可以是空的 / 旧的 / 写错的）整理成完整、在范围内的规则，并写进 CFG 和角色表。返回整理后的规则 */
function applyRules(data) {
  const src = data && typeof data === 'object' && !Array.isArray(data) ? data : {}, sec = k => src[k] && typeof src[k] === 'object' ? src[k] : {};
  const num = (v, lim, def, k) => { const x = typeof v === 'number' && isFinite(v) ? clamp(v, lim[0], lim[1]) : def; return RULE_INT.has(k) ? Math.round(x) : x; };
  const R = { v: 1, flags: {}, global: {}, mech: {}, arena: {}, chars: {} };
  for (const k in RULE_FLAGS) R.flags[k] = typeof sec('flags')[k] === 'boolean' ? sec('flags')[k] : true;
  for (const k in RULE_GLOBAL) CFG[k] = R.global[k] = num(sec('global')[k], RULE_GLOBAL[k], RULE_BASE.global[k], k);
  for (const k in RULE_MECH) CFG[k] = R.mech[k] = num(sec('mech')[k], RULE_MECH[k], RULE_BASE.mech[k], k);
  for (const k in RULE_ARENA) R.arena[k] = num(sec('arena')[k], RULE_ARENA[k], RULE_BASE.arena[k], k);
  CFG.ZOOM_MIN = R.arena.ZOOM;
  const it = sec('arena').items && typeof sec('arena').items === 'object' ? sec('arena').items : {};
  R.arena.items = Object.fromEntries(Object.keys(ITEMS).map(k => [k, typeof it[k] === 'boolean' ? it[k] : true]));
  R.arena.mode = Object.hasOwn(ARENAS, sec('arena').mode) ? sec('arena').mode : 'AR_CLASSIC';
  const ch = sec('chars');
  for (const c of CHARS) {
    const o = ch[c.id] && typeof ch[c.id] === 'object' ? ch[c.id] : {}, b = RULE_BASE.chars[c.id];
    const r = { on: typeof o.on === 'boolean' ? o.on : true, hp: num(o.hp, RULE_CHAR.hp, R.global.HP, 'hp') };
    for (const k of ['walk', 'atk', 'def', 'cdS', 'cdFS', 'cdBS']) r[k] = num(o[k], RULE_CHAR[k], b[k], k);
    if (NEW_IDS.includes(c.id) && !R.flags.newChars) r.on = false;
    Object.assign(c, { hp: r.hp, walk: r.walk, atk: r.atk, def: r.def });
    c.moves.S.cd = r.cdS; c.moves.FS.cd = r.cdFS; if (c.moves.BS) c.moves.BS.cd = r.cdBS; if (c.moves.AS) c.moves.AS.cd = r.cdS;
    R.chars[c.id] = r;
  }
  if (CHARS.filter(c => R.chars[c.id].on).length < 2) for (const id of ORIG7) R.chars[id].on = true;   // 配置把人都关了：退回原七人
  return (G.rules = R);
}
const charOn = id => !G.rules || !G.rules.chars[id] || G.rules.chars[id].on;
const ruleFlag = k => !G.rules || G.rules.flags[k] !== false;
const CONF = { data: null, version: 0, src: 'default', at: 0, err: '' };
const CONF_KEY = 'duanlian.config.v1';
{ const c = storeRead(localStorage, CONF_KEY, null); if (c && c.data && typeof c.data === 'object') Object.assign(CONF, { data: c.data, version: c.version || 0, src: 'cache' }); }
/* 从服务器读最新配置（public.game_config，只读）。表还没建或断网时继续用缓存 / 默认值 */
async function confLoad(force = false) {
  if (!ACC.sb || CONF.busy || (!force && Date.now() - CONF.at < 60000)) return;
  CONF.busy = true; CONF.at = Date.now();
  try {
    const { data, error } = await ACC.sb.from('game_config').select('version,data').order('version', { ascending: false }).limit(1);
    if (error) throw error;
    const row = Array.isArray(data) ? data[0] : data;
    CONF.err = ''; CONF.src = 'server';
    if (row && row.version !== CONF.version) {
      Object.assign(CONF, { data: row.data, version: row.version });
      storeWrite(localStorage, CONF_KEY, { data: row.data, version: row.version });
      if (!G.running) { applyRules(CONF.data); if (G.page === 'PG_TITLE') buildTitle(); if (G.page === 'PG_SELECT') buildSelect(); }
    }
  } catch (e) { CONF.err = String(e && e.message || e); }
  finally { CONF.busy = false; }
}
setInterval(() => { if (!G.running && !document.hidden) confLoad(); }, 300000);

