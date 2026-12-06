/* ---------- 五、场景 STG / 页面 PG / 事件 EV ---------- */
const STAGES = [
  { id: 'STG_01', name: '断桥', desc: '暮色里断成两截的石桥，铁链悬在缺口上' },
  { id: 'STG_02', name: '雨庭', desc: '雨夜庭院，朱红灯笼映在湿亮的石板上' },
  { id: 'STG_03', name: '竹海', desc: '晨雾里的竹林，竹叶不停飘落' },
  { id: 'STG_04', name: '雪寺', desc: '月下山寺，窗里亮着灯，雪一直在下' },
  { id: 'STG_05', name: '灯市', desc: '上元夜的长街，红灯笼一路排到远处，烟花时不时炸开' },
  { id: 'STG_06', name: '荒原', desc: '正午的荒原古道，热浪蒸腾，风沙一阵阵卷过断墙' },
];
const GEAR = [
  { id: 'GR_NONE', name: '不带', desc: '不携带道具' },
  { id: 'GR_JADE', name: '护心玉', desc: '每回合一次：被“掉落”结算时，这次结算伤害减半' },
  { id: 'GR_GLASS', name: '流沙漏', desc: '自己打出的受击硬直延长 15%' },
  { id: 'GR_BUCKLE', name: '断链扣', desc: '每回合开局破链能量 +30' },
  { id: 'GR_FAN', name: '铁骨扇', desc: '侧闪、后撤步的无敌时间多 4 帧，更容易闪避' },
  { id: 'GR_TALISMAN', name: '血符', desc: '造成的伤害 +12%，受到的伤害也 +12%' },
  { id: 'GR_BOOTS', name: '疾风履', desc: '移动速度 +12%，冲刺 / 后撤步距离 +30%' },
  { id: 'GR_MIRROR', name: '镜心', desc: '闪避成功时回复 40 生命，并让对手破链能量 -15' },
];
const GEAR_BY = Object.fromEntries(GEAR.map(g => [g.id, g]));
const gearAtk = f => (f.gear === 'GR_TALISMAN' ? 1.12 : 1) * (f.rageT > 0 ? 1.15 : 1), gearDef = f => (f.gear === 'GR_TALISMAN' ? 1.12 : 1);
const ASSISTS = [
  { id: 'AS_GUARD', name: '铁卫', role: '持盾挡在身前约 2 秒，替你吃下对手的一次攻击', col: '#aab3bd' },
  { id: 'AS_ARCHER', name: '弓手', role: '在身后射出一箭：命中可直接起手，连段中命中可接续连段', col: '#d6a44a' },
  { id: 'AS_HOUND', name: '猎犬', role: '贴地扑向对手，命中使其踉跄；连段中命中可接续连段', col: '#c08a54' },
  { id: 'AS_HEALER', name: '药师', role: '回复 80 生命与 15 破链能量', col: '#6fd39a' },
  { id: 'AS_FALCON', name: '猎鹰', role: '锁定对手当前位置从天而降；命中可起手或接续连段。对手看到落点影子可以走开', col: '#9db4c8' },
  { id: 'AS_MONK', name: '武僧', role: '上前推出定身掌：命中让对手定身约 0.8 秒；连段中命中可接续连段', col: '#e09a4a' },
];
const AS_BY = Object.fromEntries(ASSISTS.map(a => [a.id, a]));

