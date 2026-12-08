/* ============================================================
   世界观 · 裂链之夜（活动）· 标题页（v3.9）
   全部是界面：不进 simStep、不改对战规则，联机协议不变。
   活动对战就是普通的人机对战（G.mode = 'cpu'），开局参数多带 ev / evName / ai（难度）/ day；战绩、成就照常记。
   活动进度、每日试炼和标题页配色存在本机（EVT_KEY），不上传。
   ============================================================ */
const WORLD = {
  intro: [
    '三百年前，缚州还没有名字。七相之力在大地上横冲直撞：火焚城、水漫野、山移位、影吞人、音乱心、霜封江、雷劈天。',
    '镇链司以九座熔炉铸出一条贯穿南北的铁链——「天枢」，把七相锁进链身，又沿途立下七道链锁，把链钉死在大地上。有了链，才有了缚州，也有了规矩。',
    '规矩很简单：武人交手，每一击都在两人之间结下一环。连段就是链，挣开它、拆掉它就是断链；两边推来推去的那股劲叫「势」，推到尽头就是「终焉」。缚州人管这叫「链斗」，用它定胜负、了恩怨。',
    '三个月前的一个黄昏，断桥上的铁链无声地断开。七相之力从断口漏出来，落到了七个人身上——天枢开始松动了。',
    '七相之外，天枢松动的这三个月里又冒出了四种从没被锁过的力量：风、金、月、魂。拿到它们的人，被缚州人叫作「链外之人」。',
  ],
  factions: [
    { name: '镇链司', mark: '朱印铁环', c: '#e8432b', desc: '铸链、守链的官署。相信链断则天下乱，七道链锁各有世代看守。' },
    { name: '断链盟', mark: '断开的环', c: '#8399de', desc: '藏在竹海里的结社。认为天枢锁住的不只是七相，也锁住了人，要把链彻底斩断。' },
    { name: '散人', mark: '无印', c: '#c9b48e', desc: '不站队的江湖人。各有各的理由出手，也各有各的理由收手。' },
  ],
  chars: {
    CH_JIN: { side: '镇链司（出走）', from: '在镇链司的熔炉边长大的铸链学徒。断桥断链那晚，炉火顺着断口钻进了烬的拳头。', why: '查清天枢为何松动：把断口重新焊上，或者亲手把它打断。', quote: '铸链的人，最知道链会从哪里断。', ties: '与岳同出镇链司；把影当成断桥一案的头号嫌疑人。' },
    CH_LAN: { side: '散人', from: '断桥下游渡船人家的孩子。水相落下时，澜正撑船在江心。', why: '跟着水走：哪里的链松了、哪里决堤，就往哪里去。', quote: '水不跟链讲道理。', ties: '常在寒江上和霜交手，谁也不服谁。' },
    CH_YUE: { side: '镇链司', from: '世代看守荒原第六道链锁的守链人。土相落下后，脚下的山都肯听岳的话。', why: '只要第六道链锁还在，就没人能从荒原过去。', quote: '链在，人在。', ties: '烬的师兄；和雷在荒原的断墙上立过一纸旧约。' },
    CH_YING: { side: '断链盟', from: '断链盟的刺客，专在夜里对付链锁的看守。影相落下时，影正藏在竹海的影子里——从此影子就是影。', why: '斩断天枢。在影看来，镇链司守的不是天下，是一座笼子。', quote: '你们守的不是天下，是笼子。', ties: '烬追查断桥一案的头号嫌疑人；第二道链锁上留着影的指印。' },
    CH_LING: { side: '散人（镇铃观）', from: '雨庭镇铃观的行者，摇铃安抚断链后失控的人。音相让铃声能直接震进对手的筋骨。', why: '让每一道松开的链锁安静下来——不管它该不该断。', quote: '听，链在哭。', ties: '唯一能让七相暂时平息的人，镇链司和断链盟都想把铃拉过去。' },
    CH_SHUANG: { side: '断链盟（存疑）', from: '雪寺下寒江边的刀客。冰相落下那夜，整条寒江一夜封冻。', why: '替断链盟出刀，却从不说为了什么。每晚都会去雪寺后的冰瀑一趟。', quote: '刀比链快。', ties: '和澜在江上相争多年；在雪寺守着一个谁也不知道的秘密。' },
    CH_SUN: { side: '散人（链外）', from: '荒原驿道上送急信的信使。风相落下那天，隼一口气跑完了三天的路，脚底没沾一粒沙。', why: '天枢一松，驿道上的信越来越急。隼要赶在所有人前面，看清链锁到底出了什么事。', quote: '慢一步，信就成了遗书。', ties: '和澜一样跟着风水走，两人常在渡口碰面；嫌岳太慢。' },
    CH_PAN: { side: '镇链司', from: '镇链司铸盾坊的守卫，一面盾挡过断链盟三次夜袭。金相落下后，磐的盾比山还沉。', why: '镇链司让磐去守断桥的断口。没人能从那面盾后面过去——包括想补链的人。', quote: '我不进，你也别过。', ties: '岳的旧同僚；在断桥上和影交过手，没分出胜负。' },
    CH_XIAN: { side: '断链盟', from: '雪寺藏经阁的抄经人，夜里照着月光抄符。月相落下那夜，纸上的符自己飞了出去。', why: '替断链盟在远处看着每一道链锁。弦说，离得够远，才看得清链是怎么断的。', quote: '我不用走近，也看得见你的破绽。', ties: '和霜同在雪寺，彼此知道对方的秘密，谁也没说出去。' },
    CH_YAN: { side: '散人（观星台）', from: '观星台上管历书的小道童，嫌推演太累，常躺在台阶上看云。天枢七链断的那一夜，宙相落在观星台，那一卦正好推到一半。', why: '衍想把那一卦推完：链为什么会断，断了以后时间往哪边走。', quote: '别急，这一步我已经看过了。', ties: '和弦在雪寺抄过同一部星图；影说衍的局里没有死角，衍说那是影没看清。' },
    CH_FU: { side: '镇链司', from: '镇链司押解断链人的锁吏。断桥断链那晚，缚奉命去收那截断掉的天枢——链子落进缚手里，就再也甩不掉了。', why: '把每一个从断口逃出去的人拴回来。缚说，链子没断干净，就还归镇链司管。', quote: '跑？链子比你长。', ties: '和岳、磐同出镇链司；追影追了三个月，每次都差一截链子的距离。' },
    CH_ZHUAN: { side: '散人（碑林）', from: '碑林里替天枢拓印链文的书生。天枢每一节链环上都刻着篆字，断链那夜，断口那一节上的字顺着墨流进了篆的笔。', why: '篆想把断口上那几个字补写完整：字写全了，也许链就能自己接上。', quote: '一笔一画，都算数。', ties: '和弦一起抄过雪寺的经；衍说篆的字里藏着卦，篆不信。' },
    CH_KUI: { side: '无（链外）', from: '灯市里演傀儡戏的艺人。魂相落下那晚，台上的木偶在散场后自己站了起来。', why: '傀听说链锁里锁着声音和魂。傀想知道，那些魂能不能像木偶一样，被丝线牵出来。', quote: '线在我手里，你在线那头。', ties: '和雷同在灯市讨生活；铃说傀的傀儡在哭，傀假装没听见。' },
    CH_LEI: { side: '散人', from: '灯市里卖艺的武者。雷相落下时，雷正站在全城最高的灯楼顶上。', why: '喜欢热闹，也喜欢把热闹打散。七道链锁同时发烫，这么大的热闹没理由不凑。', quote: '打雷之前，总要先静一静。', ties: '和岳有荒原旧约：谁先输，谁就替对方守一年链。' },
  },
  places: [
    { id: 'STG_06', x: 800, y: 92, lock: '第六道链锁', text: '天枢北端的古道。断墙下埋着第六道链锁，由镇链司世代看守，墙上还刻着岳和雷的旧约。' },
    { id: 'STG_04', x: 250, y: 112, lock: '第四道链锁', text: '寒江尽头的山寺。第四道链锁冻在寺后的冰瀑里，寺里的灯整夜不灭。' },
    { id: 'STG_05', x: 730, y: 262, lock: '第五道链锁', text: '缚州最热闹的长街。第五道链锁藏在最高的灯楼顶上，上元夜的烟花一响，它也跟着震。' },
    { id: 'STG_02', x: 470, y: 300, lock: '第三道链锁', text: '镇铃观所在的庭院，雨从来没停过。第三道链锁挂在观前的铜铃里。' },
    { id: 'STG_03', x: 210, y: 330, lock: '第二道链锁', text: '断链盟藏身的竹林，晨雾不散，竹叶落地无声。第二道链锁埋在最老的那棵竹子的根下。' },
    { id: 'STG_01', x: 500, y: 455, lock: '第一道链锁 · 天枢南锚', text: '天枢南端的锚点，缚州的第一道链锁。三个月前的黄昏，桥上的铁链断成两截，没人看见是谁动的手。' },
  ],
  time: [
    { t: '缚州之前', h: '七相乱世', d: '火焚城、水漫野、山移位、影吞人、音乱心、霜封江、雷劈天。没有规矩，只有灾。' },
    { t: '天枢元年', h: '九炉铸链', d: '镇链司在断桥与荒原之间立起九座熔炉，铸出天枢链，把七相锁进链身，又沿途立下七道链锁。缚州由此得名。' },
    { t: '天枢八十年', h: '链斗成规', d: '镇链司定下链斗的规矩：连段为链、拆招为断、势尽为终焉。从此私斗也有了章法，胜负当场分明。' },
    { t: '天枢二百一十年', h: '断链盟起', d: '一伙人在竹海立誓「链本无主」，第一次刺杀链锁看守。镇链司剿了三十年，竹海里的人反倒越来越多。' },
    { t: '天枢二百九十九年 · 秋', h: '断桥断链', d: '黄昏时分，断桥上的铁链无声断开。七相之力外泄，落到烬、澜、岳、影、铃、霜、雷七人身上。' },
    { t: '天枢三百年 · 现在', h: '裂链之夜', d: '七道链锁一夜之间同时发烫。有人说天枢要断了，也有人说它在等一个能把链斗打到底的人。' },
  ],
  frags: [
    { name: '断桥断口', text: '断口平整得像被刀切过——不是锈断的。可整个缚州，能一刀斩开天枢的，只有七相之力。' },
    { name: '竹根下的锁', text: '第二道链锁被人挖出来过，又原样埋了回去。锁上留着影的指印，还有另一个人的。' },
    { name: '铃中之声', text: '铃说，每道链锁里都锁着一个声音。断桥那道链断开时，所有人都听见了一句话，却没有人记得是什么。' },
    { name: '冰瀑里的灯', text: '雪寺的灯整夜不灭，是因为冰瀑后面住着人。霜每晚去送一次饭，从不让任何人跟着。' },
    { name: '灯楼的雷', text: '灯市的烟花不是为了上元——是镇链司用来盖住第五道链锁的震动。雷早就知道，只是觉得热闹挺好。' },
    { name: '荒原旧约', text: '断墙上刻着岳和雷的旧约：「谁先输，谁守链一年」。下面还有一行更旧的字：「链本无主」。' },
    { name: '天枢', text: '第七道链锁不锁七相，它锁着铸链的人——镇链司的第一代司主，至今还在链里。断链，就是放司主出来。' },
  ],
};
const ZY = DROP_LEVELS[DROP_LEVELS.length - 1];
const LORE_LINES = [
  '连段就是链，拆掉它就是断链。——缚州俗语',
  '天枢锁住七相三百年。三个月前，断桥上的铁链无声断开。',
  `把势推到对方尽头就是「${ZY.name}」：伤害 ×${ZY.dmgMul}，奥义 ×${ZY.fin}。`,
  '新活动「裂链之夜」：沿着天枢走完七道链锁，看看链的尽头锁着什么。',
  '点一节上面的铁链试试——每一节都锁着一相。七节全断，天枢会显形。',
  '每天一场「今日试炼」，完成得 2 枚链印；链印能解锁标题页配色。',
  '「链在，人在。」——岳',
  '「水不跟链讲道理。」——澜',
  '点一下画面空处，镜面会裂开；点「观战」可以只看电脑对打。',
];
/* 活动：七场剧情战，每场三个目标（goals：[种类, 参数]），目标可以分几场达成；赢下一场即通关（解锁下一链和一页残卷） */
const GOALS = {
  win: { t: () => '获胜', ok: r => r.win },
  hits: { t: n => `单次连段 ≥ ${n} 连`, ok: (r, n) => (r.st.maxHits || 0) >= n },
  lv: { t: n => `连段推到「${DROP_LEVELS[n].name}」`, ok: (r, n) => (r.st.maxLv || 0) >= n },
  chai: { t: n => `拆招成功 ${n} 次`, ok: (r, n) => (r.st.breaks || 0) >= n },
  evade: { t: n => `闪避 ${n} 次（磐用盾反）`, ok: (r, n) => (r.st.parries || 0) >= n },
  fin: { t: n => `奥义命中 ${n} 次`, ok: (r, n) => (r.st.fins || 0) >= n },
  burn: { t: n => `燃链 ${n} 次`, ok: (r, n) => (r.st.burns || 0) >= n },
  throw: { t: n => `投技命中 ${n} 次`, ok: (r, n) => (r.st.throws || 0) >= n },
  noAssist: { t: () => '不呼叫外援取胜', ok: r => r.win && !r.st.assists },
  flawless: { t: () => '一回合不丢取胜', ok: r => r.win && r.opWins === 0 },
  perfect: { t: () => '满血拿下一回合', ok: r => (r.st.perfects || 0) >= 1 },
};
const goalText = g => GOALS[g[0]].t(g[1]);
const EVT_NODES = [
  { id: 'EV1', name: '第一链 · 断桥', stage: 'STG_01', opp: 'CH_LAN', ai: 0, og: 'GR_NONE', oa: 'AS_ARCHER', goals: [['win'], ['hits', 6], ['evade', 1]], story: '澜把船停在断桥下：“桥下的水往上流了三天。想过桥，先赢我。”' },
  { id: 'EV2', name: '第二链 · 竹海', stage: 'STG_03', opp: 'CH_YING', ai: 1, og: 'GR_FAN', oa: 'AS_HOUND', goals: [['win'], ['chai', 1], ['noAssist']], story: '竹叶落地无声，影已经在你身后：“镇链司的狗，还是断链盟的刀？”' },
  { id: 'EV3', name: '第三链 · 雨庭', stage: 'STG_02', opp: 'CH_LING', ai: 1, og: 'GR_JADE', oa: 'AS_HEALER', goals: [['win'], ['lv', 2], ['fin', 1]], story: '观前的铜铃无风自鸣。铃睁开眼：“你身上的链太吵了，我替你静一静。”' },
  { id: 'EV4', name: '第四链 · 雪寺', stage: 'STG_04', opp: 'CH_SHUANG', ai: 1, og: 'GR_GLASS', oa: 'AS_GUARD', goals: [['win'], ['evade', 3], ['flawless']], story: '冰瀑前，霜的刀没有出鞘：“再往前一步，这条江就封你一辈子。”' },
  { id: 'EV5', name: '第五链 · 灯市', stage: 'STG_05', opp: 'CH_LEI', ai: 2, og: 'GR_TALISMAN', oa: 'AS_FALCON', goals: [['win'], ['hits', 10], ['burn', 1]], story: '灯楼顶上，雷蹲在第五道链锁旁边：“来得正好，今晚的烟花还差一声响。”' },
  { id: 'EV6', name: '第六链 · 荒原', stage: 'STG_06', opp: 'CH_YUE', ai: 2, og: 'GR_BUCKLE', oa: 'AS_MONK', goals: [['win'], ['throw', 1], ['perfect']], story: '断墙下，岳把锤插进土里：“链在，人在。要过去，就从我身上过去。”' },
  { id: 'EV7', name: '第七链 · 天枢', stage: 'STG_01', opp: 'CH_JIN', ai: 2, og: 'GR_MIRROR', oa: 'AS_ARCHER', goals: [['win'], ['lv', 4], ['fin', 2]], story: '六道链锁尽数松开，天枢在断桥上空显形。烬站在链下，拳头烧得通红：“这条链我铸过，也该由我来断。”' },
];
const DAILY_GOALS = [['hits', 8], ['chai', 1], ['evade', 2], ['fin', 1], ['lv', 3], ['burn', 1], ['noAssist'], ['throw', 1], ['flawless']];
/* 链印：活动目标每个 1 枚、每日试炼每天 2 枚；只用来解锁标题页 / 世界观 / 活动页的强调色，不卖、不影响对战 */
const THEMES = [
  { id: 'zhu', name: '朱砂', need: 0, c: '#e8432b' },
  { id: 'shuang', name: '寒霜', need: 4, c: '#2f86ad' },
  { id: 'zhu2', name: '青竹', need: 8, c: '#2e8a5c' },
  { id: 'lei', name: '惊雷', need: 12, c: '#7a45a8' },
  { id: 'jin', name: '鎏金', need: 17, c: '#a8781c' },
  { id: 'ying', name: '夜影', need: 24, c: '#3f5a8f' },
];
const EVT_KEY = 'duanlian.event.v1';
const EVT = { nodes: {}, daily: { last: '', streak: 0, total: 0 }, theme: 'zhu', breaks: 0, sel: 0, pick: null };
const evNode = i => Object.assign({ clear: false, goals: [false, false, false] }, EVT.nodes[EVT_NODES[i].id]);
const evCleared = i => !!evNode(i).clear;
const evOpen = i => i === 0 || evCleared(i - 1);
const evStars = () => EVT_NODES.reduce((s, n, i) => s + evNode(i).goals.filter(Boolean).length, 0);
const evSeals = () => evStars() + EVT.daily.total * 2 + ((MAILS && MAILS.bonus) || 0) + stStars();   // v4.5：邮箱里领的链印也算；v5.3：剧情副本每颗星 1 枚
const evNext = () => EVT_NODES.findIndex((n, i) => !evCleared(i));
function evtLoad() {
  const o = storeRead(localStorage, EVT_KEY, {}) || {};
  EVT.nodes = o.nodes && typeof o.nodes === 'object' ? o.nodes : {};
  EVT.daily = Object.assign({ last: '', streak: 0, total: 0 }, o.daily);
  EVT.theme = THEMES.some(t => t.id === o.theme) ? o.theme : 'zhu';
  EVT.breaks = +o.breaks || 0;
  const n = evNext(); EVT.sel = n < 0 ? EVT_NODES.length - 1 : n;
}
const evtSave = () => storeWrite(localStorage, EVT_KEY, { nodes: EVT.nodes, daily: EVT.daily, theme: EVT.theme, breaks: EVT.breaks });
const dayStr = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const evToday = () => dayStr(new Date()), evYesterday = () => dayStr(new Date(Date.now() - 864e5));
function dailyOf(day = evToday()) {   // 按日期算出当天的试炼：同一天所有人一样
  let h = 2166136261; for (let i = 0; i < day.length; i++) { h ^= day.charCodeAt(i); h = Math.imul(h, 16777619); }
  const r = mulberry32(h), at = a => a[Math.floor(r() * a.length)];
  const pool = CHARS.filter(c => charOn(c.id)), p1 = at(pool).id; let opp = at(pool).id;
  if (opp === p1) opp = pool[(pool.findIndex(c => c.id === p1) + 3) % pool.length].id;
  return { id: 'DAILY', name: '今日试炼', day, p1, opp, stage: at(STAGES).id, ai: r() < .4 ? 2 : 1, og: at(GEAR).id, oa: at(ASSISTS).id, goals: [['win'], at(DAILY_GOALS)] };
}
const dailyDone = () => EVT.daily.last === evToday();
const streakNow = () => [evToday(), evYesterday()].includes(EVT.daily.last) ? EVT.daily.streak : 0;
function evStart(n, p1) {
  const daily = n.id === 'DAILY';
  if (!daily) { EVT.pick = p1; G.sel.p1 = p1; }
  tryFullscreen();
  startMatch({ mode: 'cpu', p1, p2: n.opp, g1: G.sel.g1, g2: n.og, a1: G.sel.a1, a2: n.oa, stage: n.stage, ai: n.ai,
    ev: n.id, evName: daily ? `今日试炼 · ${goalText(n.goals[1])}` : n.name, day: n.day });
}
/* 一场活动对战打完：记目标、通关、每日试炼；结果写在结算页。返回 true 表示这是活动对战 */
function evAfterMatch(w) {
  const el = $('#resEvent'); el.replaceChildren();
  const o = G.lastOpts; if (!o || !o.ev || G.mode !== 'cpu') return false;
  const daily = o.ev === 'DAILY', idx = EVT_NODES.findIndex(n => n.id === o.ev), node = daily ? dailyOf(o.day) : EVT_NODES[idx];
  if (!node) return false;
  const me = G.f[0], op = G.f[1], r = { win: !!w && w === me, st: me.stats, opWins: op.wins };
  const ok = node.goals.map(g => !!GOALS[g[0]].ok(r, g[1]));
  const before = evSeals(), fresh = []; let frag = null, note = '';
  if (daily) {
    const D = EVT.daily;
    if (!ok.every(Boolean)) note = '没有完成：要赢下这一场，同时达成目标。';
    else if (o.day !== evToday()) note = '这是昨天的试炼，链印没有计入。';
    else if (D.last === o.day) note = '今天的试炼已经完成过了，链印每天只计一次。';
    else { D.streak = D.last === evYesterday() ? D.streak + 1 : 1; D.total++; D.last = o.day; note = `今日试炼完成，已连续 ${D.streak} 天。`; }
  } else {
    const s = EVT.nodes[node.id] = evNode(idx); s.goals = s.goals.slice();
    ok.forEach((v, i) => { if (v && !s.goals[i]) { s.goals[i] = true; fresh.push(i); } });
    if (r.win && !s.clear) { s.clear = true; frag = WORLD.frags[idx]; if (idx + 1 < EVT_NODES.length) EVT.sel = idx + 1; }
    note = !r.win ? '没赢下来：达成的目标照样记下，赢一场才能前往下一道链锁。' : idx + 1 < EVT_NODES.length ? `下一站：${EVT_NODES[idx + 1].name}。` : '天枢七链，全部走完。';
  }
  evtSave();
  const after = evSeals(), themes = THEMES.filter(t => before < t.need && after >= t.need);
  el.innerHTML = `<div class="evres"><h3>裂链之夜 · ${daily ? '今日试炼' : node.name}</h3><ul class="goals">${node.goals.map((g, i) => `<li class="${ok[i] ? 'ok' : ''}">${goalText(g)}${fresh.includes(i) ? '<em>新</em>' : ''}</li>`).join('')}</ul>
    <p>链印 ${before} → <b>${after}</b>　${note}</p>${frag ? `<p>解锁残卷「<b>${frag.name}</b>」：在「世界观 → 残卷」里查看。</p>` : ''}${themes.map(t => `<p>解锁标题页配色「<b style="color:${inkC(t.c)}">${t.name}</b>」：在标题页右下角或活动页换上。</p>`).join('')}</div>`;
  const news = [frag && `残卷「${frag.name}」`, ...themes.map(t => `配色「${t.name}」`)].filter(Boolean);
  if (news.length) setTimeout(() => toast('解锁 ' + news.join('、')), 1200);
  return true;
}
function applyTheme() {
  const seals = evSeals(), t = THEMES.find(x => x.id === EVT.theme && seals >= x.need) || THEMES[0];
  $('#app').style.setProperty('--acc', t.c);
}
function setTheme(id) {
  const t = THEMES.find(x => x.id === id); if (!t) return;
  if (evSeals() < t.need) { toast(`配色「${t.name}」需要 ${t.need} 枚链印，去「裂链之夜」攒`); return; }
  EVT.theme = id; evtSave(); applyTheme();
  if (G.page === 'PG_TITLE') titleRec(); else if (G.page === 'PG_EVENT') buildEvent();
}
/* 角色展台：用对战里的画法画一个架势（不是立绘） */
function spotDraw(cv, ch, pose, dark) {
  if (!cv) return;
  const w = cv.clientWidth || 90, h = cv.clientHeight || 115;
  cv.width = Math.round(w * DPR); cv.height = Math.round(h * DPR);
  const c = cv.getContext('2d'); c.scale(DPR, DPR);
  const f = new Fighter(0, ch, false); f.x = 0; f.y = 0; f.pose = { ...((ch.poseSet || POSES)[pose] || (ch.poseSet || POSES).guard) };
  for (let i = 0; i < 14; i++) f.updScarf();
  c.save(); const s = h / 240; c.translate(w / 2, h * .95); c.scale(s, s); drawFighter(c, f); c.restore();
  if (dark) { c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(8,6,5,.92)'; c.fillRect(0, 0, w, h); }
  c.globalCompositeOperation = 'destination-over';
  const g = c.createRadialGradient(w / 2, h * .72, 2, w / 2, h * .72, w * .75);
  g.addColorStop(0, rgbp(ch.color) + (dark ? '.18)' : '.42)')); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'source-over';
}

