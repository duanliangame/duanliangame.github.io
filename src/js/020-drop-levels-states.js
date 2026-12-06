/* ---------- 二、掉落阶段（连段阈值）DL ----------
   连段势 mom 越过 min 时：暂存伤害一次性结算（“掉落”）。
   gain = 守方在该阶段每受一击获得的破链能量；end/stun = 连段在该阶段结束时守方的状态与硬直。 */
/* v3.0 角力：阶段不再按单次连段的势算，而是按整局「势」拉锯条推到自己这边多少（G.tug）。推满 = 终焉状态（f.zyT） */
const DROP_LEVELS = [
  { id: 'DL0', lv: 0, name: '起势', min: 0,   dmgMul: 1.0, gain: 4, fin: 1.0, end: 'ST_STAGGER',   stun: 16, color: '#efe9df', note: '连段刚开始，暂存伤害尚未结算' },
  { id: 'DL1', lv: 1, name: '压制', min: 60,  dmgMul: 1.1, gain: 4, fin: 1.0, end: 'ST_STAGGER',   stun: 28, color: '#f2b09a', note: '势推过 60：伤害 +10%' },
  { id: 'DL2', lv: 2, name: '崩势', min: 130, dmgMul: 1.2, gain: 5, fin: 1.0, end: 'ST_KNOCKDOWN', stun: 48, color: '#f0805f', note: '势推过 130：伤害 +20%，可以放奥义（放了势归零）' },
  { id: 'DL3', lv: 3, name: '坠落', min: 210, dmgMul: 1.3, gain: 6, fin: 1.3, end: 'ST_KNOCKDOWN', stun: 70, color: '#e8432b', note: '势推过 210：伤害 +30%，奥义 ×1.3' },
  { id: 'DL4', lv: 4, name: '终焉', min: 300, dmgMul: 1.4, gain: 8, fin: 1.8, end: 'ST_KNOCKDOWN', stun: 92, color: '#c21f0a', note: '势推到底：8 秒终焉状态，伤害 +40%，奥义 ×1.8' },
];

/* ---------- 三、状态 ST ---------- */
const STATES = {
  ST_IDLE: { name: '站立', desc: '可自由行动' },
  ST_WALK: { name: '移动', desc: '后退速度略慢' },
  ST_FALL: { name: '落地', desc: '受击浮起后自然落地，落地后恢复行动' },
  ST_AIR: { name: '腾空', desc: '只有隼：跳跃中，可出空中招、二段跳、蹬墙' },
  ST_LAND: { name: '落地硬直', desc: '隼落地后的短暂硬直，可以抓' },
  ST_STANCE: { name: '架势', desc: '按住专属键：雷蓄力、弦装填、烬散热、霜收刀' },
  ST_ATTACK: { name: '出招', desc: '发生 → 持续 → 收招；连段中命中后可取消收招' },
  ST_CHAINED: { name: '受击硬直', desc: '挨打的短暂硬直；硬直结束立刻能动，硬直中可以拆招' },
  ST_STAGGER: { name: '踉跄', desc: '连段在低阶段结束后的硬直' },
  ST_KNOCKDOWN: { name: '倒地', desc: '连段在高阶段结束或吃到终结技，倒地期间无敌' },
  ST_WAKEUP: { name: '起身', desc: '倒地后起身，无敌' },
  ST_BREAK: { name: '破链爆发', desc: '守方破链后的短暂无敌' },
  ST_REPELLED: { name: '被弹开', desc: '连段被破链后攻方的硬直' },
  ST_KO: { name: '战败', desc: '本回合落败' },
  ST_WIN: { name: '胜利', desc: '本回合获胜' },
};

