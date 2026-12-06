/* ============================================================
   v4.5 剧情 · 邮箱 · 公告
   剧情「断链纪」：过场影片 + 场景对话 + 剧情战，进度存在本机；影片从网站加载（安装包不带影片，断网时改成文字）。
   邮箱：本机信件（剧情来信、链印）+ 登录后的联网信件（好友互寄、官方信件，见 supabase/migrations/20261202000000_mail.sql）。
   公告：每个版本的更新要点写在 PATCH_NOTES；更新后第一次回到标题页弹一次，邮箱「公告」页能翻看全部，和后台发布的公告放在一起。
   ============================================================ */
const STORY_KEY = 'duanlian.story.v1', MAIL_KEY = 'duanlian.mail.v1', NOTES_KEY = 'duanlian.notes.v1';
const STORY_WEB = 'https://duanliangame.github.io/story/';
/* 网站和本地开发直接用相对路径；安装包（Capacitor）里没有影片文件，去网站拿 */
const storySrc = f => (window.Capacitor ? STORY_WEB : 'story/') + f;
/* v5.3：过场换成 v3 水墨版；每章（序章除外）在过场之后是一座「副本」：
   几间房按顺序打——链影（一回合的影子对手）、试炼（达成目标就过）、遗物（二选一的行装，带进后面的战斗）、首领（原来的剧情战）。
   每章三颗星：通关 / 一间不跳 / 首领战一回合不丢；每颗星 1 枚链印。副本打到一半退出，下次从副本里接着打。 */
const STORY = [
  { id: 'S0', name: '序章 · 铸链', sub: '三百年前', poster: 'v3-forge', stage: 'STG_06', beats: [
    { v: 'v3-forge', subs: [[0.2, 3.2, '三百年前，镇链司以九座熔炉铸出天枢。'], [3.2, 6.4, '七相之力被锁进链身——有了链，才有了缚州。']] },
    { n: ['天枢沿途立下七道链锁，把链钉死在大地上，每一道都有世代的看守。', '从此缚州有了规矩：武人交手，每一击都在两人之间结下一环。连段就是链，拆掉它就是断链。', '缚州人管这叫「链斗」。三百年来，天枢一次也没有断过。'] },
  ], mail: { from: '隼', title: '寄往缚州各处的信', body: '我是送信的隼。天枢一松，驿道上的信越来越急。以后缚州的消息，都会先送到这个信箱。', seals: 1 } },
  { id: 'S1', name: '第一章 · 断桥', sub: '三个月前，链断了', poster: 'v3-snap', stage: 'STG_01', beats: [
    { v: 'v3-snap', subs: [[0.2, 4.2, '三个月前的黄昏，断桥上的铁链无声断开。'], [4.4, 10.1, '断口里，七股光冲向了四面八方。']] },
    { v: 'v3-fall', pic: 'v3-snap', subs: [[0, 2.875, '火，钻进了铸链学徒烬的拳套。'], [2.875, 5.125, '水，缠上了渡船人澜的长剑。'], [5.125, 6.834, '土，听从了守链人岳的巨锤。'], [6.834, 10, '影，从刺客影的脚下站了起来。'], [10, 12.875, '音，落进了行者铃的铜铃。'], [12.875, 15.834, '冰，一夜封住了霜脚下的寒江。'], [15.834, 20.1, '雷，劈在灯楼顶上雷的枪尖。']] },
    { n: ['七相之力落到了七个人身上。天枢，开始松动了。', '三个月后。断桥。断口附近，链里漏出来的影子照着缚州人的样子长成了人形——镇链司管它们叫「链影」。'] },
    { dun: { name: '断口', p1: 'CH_JIN', rooms: [
      { k: 'foe', p2: 'CH_LAN', ai: 0, intro: '断口里漏出来的水相，在桥面上聚成了澜的样子。它不说话，只会出剑。' },
      { k: 'trial', p2: 'CH_YUE', ai: 0, goal: ['hits', 5], intro: '土相凝成的岳，又慢又硬，正好拿来练手。' },
      { k: 'relic', name: '桥栏下的旧物', pick: ['GR_JADE', 'GR_FAN'], intro: '桥栏下卡着两件镇链司的旧物。带上一件，去见守桥的磐。' },
      { k: 'boss', p2: 'CH_PAN', ai: 0,
        pre: [['磐', '镇链司有令：断口三丈之内，谁也不许靠近。'], ['烬', '我在熔炉边长大，这条链就是我们铸的。让我看一眼断口。'], ['磐', '补链的，断链的，看热闹的——我一概不放。'], ['磐', '我不进，你也别过。']],
        post: [['烬', '断口平得像一面镜子……不是烧断的，也不是砸断的。'], ['磐', '镇链司的仵作也这么说。只是没人敢把这句话写进卷宗。'], ['烬', '能把铁链切成这样的，缚州没几把刀。'], ['磐', '竹海里的那个影子？第二道链锁上，确实留着一枚指印。'], ['烬', '那就去竹海。']] },
    ] } },
  ], mail: { from: '磐', title: '断口的事', body: '你看过的那道断口，我替你瞒着。镇链司要是问起，就说你被我挡在了三丈之外。', seals: 2 } },
  { id: 'S2', name: '第二章 · 竹海', sub: '第二道链锁', poster: 'v3-bamboo', stage: 'STG_03', beats: [
    { v: 'v3-bamboo', subs: [[0.2, 2.6, '晨雾里的竹海，竹叶落地无声。'], [2.6, 5.2, '影早就伏在竹影里。'], [5.4, 10.1, '影：「你们守的不是天下，是笼子。」']] },
    { dun: { name: '竹影', p1: 'CH_JIN', rooms: [
      { k: 'foe', p2: 'CH_YING', ai: 0, intro: '竹影一晃，就多出一个影。真的那个，还在竹海深处。' },
      { k: 'trial', p2: 'CH_XIAN', ai: 0, goal: ['evade', 2], intro: '竹梢上有人放冷箭——是弦的影子。闪开它的箭，再往里走。' },
      { k: 'relic', name: '竹根下的包袱', pick: ['GR_BOOTS', 'GR_BUCKLE'], intro: '不知谁埋在竹根下的包袱，里面是两件行装。' },
      { k: 'boss', p2: 'CH_YING', ai: 1,
        pre: [['烬', '第二道链锁上的指印，是你的。'], ['影', '我碰过那道锁，没断它。'], ['影', '断桥那一下……比我的刀还快。'], ['烬', '那就让拳头来问。']],
        post: [['影', '拳头不错，铸链的。'], ['影', '你想知道链为什么断？去雨庭找铃。链会说话，只有铃听得见。'], ['烬', '你又要去哪？'], ['影', '回影子里。']] },
    ] } },
  ], mail: { from: '影', title: '竹叶上的字', body: '别信镇链司的卷宗。卷宗上写着天枢有七道链锁，可从来没人说过第七道在哪。', seals: 2 } },
  { id: 'S3', name: '第三章 · 雨庭', sub: '镇铃观', poster: 'v3-bell', stage: 'STG_02', beats: [
    { v: 'v3-bell', subs: [[0.2, 3, '镇铃观前，雨从来没有停过。'], [3, 6.5, '铃摇响铜铃，半空浮起一口巨钟。'], [6.6, 10.1, '铃：「听，链在哭。」']] },
    { dun: { name: '镇铃观', p1: 'CH_LING', rooms: [
      { k: 'foe', p2: 'CH_SUN', ai: 0, intro: '雨里有翅膀拍水的声音——隼的影子从檐角扑了下来。' },
      { k: 'trial', p2: 'CH_JIN', ai: 0, goal: ['chai', 1], intro: '火相的影子出手又急又直。看准它出手前那一下，拆掉它一招。' },
      { k: 'relic', name: '神龛上的供物', pick: ['GR_MIRROR', 'GR_GLASS'], intro: '神龛上供着两件旧物。铃说拿走一件，链不会怪你。' },
      { k: 'boss', p2: 'CH_KUI', ai: 1,
        pre: [['铃', '烬，你拳上的火是从第一道链锁漏出来的。它在哭，哭得很急。'], ['烬', '火也会哭？'], ['傀', '好热闹。铃，我的木偶也在哭——要不要也替它们静一静？'], ['铃', '傀，你的丝线牵着的……不只是木头。'], ['傀', '线在我手里，你在线那头。']],
        post: [['傀', '（木偶的嘴自己动了一下）第……七……'], ['傀', '……今晚散场了，诸位。'], ['铃', '七道链锁都在哭。最响的那一道，在雪寺的冰瀑里。'], ['烬', '寒江冻了三个月，没人过得去。'], ['铃', '澜的船过得去。']] },
    ] } },
  ], mail: { from: '铃', title: '雨声', body: '你拳上的火很吵。睡不着的时候，就听一听雨——雨里没有链。', seals: 2 } },
  { id: 'S4', name: '第四章 · 寒江', sub: '第四道链锁', poster: 'v3-ice', stage: 'STG_04', beats: [
    { v: 'v3-ice', subs: [[0.2, 3, '雪寺前，寒江冻了三个月。'], [3, 6.5, '霜的刀一出鞘，冰龙从江面卷起。'], [6.6, 10.1, '澜：「水不跟链讲道理，也不跟冰讲。」']] },
    { dun: { name: '冰瀑', p1: 'CH_LAN', rooms: [
      { k: 'foe', p2: 'CH_SHUANG', ai: 0, intro: '冰面下浮着一个人影，刀已经出鞘了半寸。' },
      { k: 'trial', p2: 'CH_PAN', ai: 0, goal: ['lv', 1], intro: '江心冻着一面会走的盾。把势推上去，压住它。' },
      { k: 'relic', name: '船舱里的箱子', pick: ['GR_TALISMAN', 'GR_JADE'], intro: '澜的船舱里有只旧箱子：「拿一件，船钱另算。」' },
      { k: 'boss', p2: 'CH_SHUANG', ai: 1,
        pre: [['澜', '坐稳了。水不跟链讲道理，也不跟冰讲。'], ['霜', '再往前一步，这条江就封你一辈子。'], ['澜', '霜，你每晚都去冰瀑。到底在守什么？'], ['霜', '刀比链快。也比你的嘴快。']],
        post: [['霜', '……冰瀑后面没有人。只有一卷没烧完的残卷。'], ['弦', '（寺顶）霜，这些人迟早会知道的。'], ['霜', '那就让这些人自己去读。'], ['弦', '残卷上说：天枢的第七道链锁，不在任何一张地图上。'], ['烬', '第七道……傀的木偶，也念过这个数。']] },
    ] } },
  ], mail: { from: '澜', title: '船钱', body: '船钱免了。下回寒江再冻上，记得叫我。', seals: 2 } },
  { id: 'S5', name: '第五章 · 灯市', sub: '第五道链锁', poster: 'v3-lantern', stage: 'STG_05', beats: [
    { v: 'v3-lantern', subs: [[0.2, 3, '上元夜，灯市的烟花一朵接一朵。'], [3, 5.5, '雷从灯楼上一跃而下。'], [5.6, 10.1, '雷：「今晚的烟花，还差一声响。」']] },
    { n: ['隼送来一封急信：「荒原的岳要见你。另外，第五道链锁烫得没人敢碰。」'] },
    { dun: { name: '灯楼长街', p1: 'CH_JIN', rooms: [
      { k: 'foe', p2: 'CH_LEI', ai: 0, arena: 'AR_GRAND', intro: '长街被清空了，雷光在街口聚成人形。街上立着石柱、散着道具，捡来就能用。' },
      { k: 'trial', p2: 'CH_LING', ai: 0, goal: ['hits', 8], intro: '铜铃声从灯笼里传出来，铃的影子跟着节拍出手。' },
      { k: 'relic', name: '灯楼上的彩头', pick: ['GR_FAN', 'GR_GLASS'], intro: '灯楼上挂着今晚的彩头，走到这里的人可以挑一件。' },
      { k: 'boss', p2: 'CH_LEI', ai: 1,
        pre: [['雷', '来得正好，今晚的烟花还差一声响。'], ['烬', '链锁烫成这样，你还在这儿看热闹？'], ['雷', '热闹越大，越要看清楚。'], ['雷', '打雷之前，总要先静一静。']],
        post: [['雷', '好拳。我和岳有过约：谁先输，谁就替对方守一年链。'], ['雷', '今晚是我输了。替我去荒原告诉岳——雷认账。'], ['烬', '你要守哪道链？'], ['雷', '就这一道。它烫成这样，总得有人蹲在旁边。']] },
    ] } },
  ], mail: { from: '雷', title: '灯楼上', body: '灯楼上看得见荒原。岳要是不认账，你替我揍。', seals: 2 } },
  { id: 'S6', name: '第六章 · 荒原', sub: '第六道链锁', poster: 'v3-waste', stage: 'STG_06', beats: [
    { v: 'v3-waste', subs: [[0.2, 4.5, '正午的荒原，风沙卷过断墙。'], [4.6, 10.1, '岳：「链在，人在。」']] },
    { n: ['墙上刻着雷和岳的旧约，一半已经被风磨平了。'] },
    { dun: { name: '旧约墙', p1: 'CH_JIN', rooms: [
      { k: 'foe', p2: 'CH_YUE', ai: 1, intro: '风沙里站起一个拿锤的影子，比岳年轻，也比岳莽。' },
      { k: 'trial', p2: 'CH_SHUANG', ai: 0, goal: ['lv', 2], intro: '霜的影子守得滴水不漏。把势推到「崩势」，破开它。' },
      { k: 'relic', name: '断墙里的兵器架', pick: ['GR_BUCKLE', 'GR_JADE'], intro: '断墙里嵌着岳留下的兵器架，还剩两件。' },
      { k: 'boss', p2: 'CH_YUE', ai: 2,
        pre: [['岳', '烬。你出走那天我说过——链在，人在。'], ['烬', '师兄，断桥的断口平得像镜子。镇链司里，谁有那样的刀？'], ['岳', '……'], ['岳', '要问，先赢我。']],
        post: [['岳', '九座熔炉，如今只剩一座还在烧。'], ['岳', '那是第一代司主的炉。断桥断链的那天黄昏，它也亮了。'], ['烬', '第一代司主……三百年前就死了。'], ['岳', '卷宗上是这么写的。'], ['', '这时，七道链锁同时烫了起来。']] },
    ] } },
  ], mail: { from: '岳', title: '熔炉', body: '熔炉的事，别告诉镇链司。我会盯着那一座炉——你去断桥，别回头。', seals: 2 } },
  { id: 'S7', name: '终章 · 天枢', sub: '裂链之夜', poster: 'v3-tianshu', stage: 'STG_01', beats: [
    { v: 'v3-tianshu', subs: [[0.2, 2.9, '裂链之夜，天枢在断桥上空显出原形。'], [2.9, 6, '每一环都烧得通红。']] },
    { dun: { name: '天枢', p1: 'CH_JIN', rooms: [
      { k: 'foe', p2: 'CH_YING', ai: 1, intro: '六道链锁的光涌上断桥，第一个从光里走出来的，是影的样子。' },
      { k: 'foe', elite: true, p2: 'CH_LEI', ai: 2, g2: 'GR_TALISMAN', a2: 'AS_FALCON', intro: '雷的影子带着血符，还叫来了猎鹰。这一间最难。' },
      { k: 'trial', p2: 'CH_LAN', ai: 1, goal: ['noAssist'], intro: '桥上只剩你一个人了。' },
      { k: 'relic', name: '六道链锁的余烬', pick: ['GR_MIRROR', 'GR_BOOTS'], intro: '六道链锁各留下一点东西，你只拿得动一件。' },
      { k: 'boss', p2: 'CH_PAN', ai: 2,
        pre: [['磐', '烬。镇链司有令：今夜谁碰天枢，谁就是缚州的罪人。'], ['影', '（桥下）补链也好，断链也好，总得有人先动手。'], ['烬', '这条链，我铸过。'], ['烬', '也该由我来断。'], ['磐', '我不进——'], ['磐', '你也别过。']],
        post: [['磐', '……我挡不住你。'], ['磐', '去吧。']] },
    ] } },
    { v: 'v3-end', pic: 'v3-tianshu', subs: [[0.1, 2.5, '烬一拳轰在天枢上。'], [2.6, 4.4, '链环崩开，四下一片死白。'], [4.6, 7.6, '……第七道链锁，醒了。']] },
  ], mail: { from: '', title: '没有寄信人的信', body: '这是最后一封信。寄信人那一栏，是空的。信纸上只有一行字：「第七道链锁，醒了。」', seals: 3 } },
];
const STORY_BY_NAME = Object.fromEntries(CHARS.map(c => [c.name, c]));
let STS = { done: {}, last: null, mute: false, stars: {}, run: null };
try { STS = Object.assign(STS, JSON.parse(localStorage.getItem(STORY_KEY) || '{}')); } catch (e) { /* 坏数据就从头开始 */ }
if (!STS.stars || typeof STS.stars !== 'object') STS.stars = {};
const stSave = () => { try { localStorage.setItem(STORY_KEY, JSON.stringify(STS)); } catch (e) { /* 存不了就算了 */ } };
const stOpen = i => i === 0 || !!STS.done[STORY[i - 1].id];
const ST = { ch: -1, beat: -1, lines: null, line: 0, mode: '', losses: 0, retry: false, cues: null, dun: null, room: 0, relic: null, skip: false, flaw: false, failWon: false };
const stL = id => $('#storyLayer').querySelector(id);
function stLayer(on) { $('#storyLayer').hidden = !on; $('#wrap').classList.toggle('story', on); }   // 剧情层盖着的时候收起触屏按键
/* 星：通关 / 一间不跳 / 首领战一回合不丢；每颗 1 枚链印（evSeals 在启动早期就会读，STS 还没声明时按 0 算） */
const STAR_NAMES = ['通关', '一间不跳', '首领战一回合不丢'];
function stStars() { try { return Object.values(STS.stars || {}).reduce((s, a) => s + (Array.isArray(a) ? a.filter(Boolean).length : 0), 0); } catch (e) { return 0; } }
const stDunOf = c => (c.beats.find(b => b.dun) || {}).dun;
const STAR_MAX = () => STORY.filter(c => stDunOf(c)).length * 3;
const starStr = a => STAR_NAMES.map((n, i) => (a && a[i] ? '★' : '☆')).join('');

function buildStory() {
  const done = STORY.filter(c => STS.done[c.id]).length;
  $('#stProg').textContent = `卷一 · 裂链　${done} / ${STORY.length}　★ ${stStars()} / ${STAR_MAX()}`;
  $('#stList').innerHTML = STORY.map((c, i) => {
    const open = stOpen(i), clear = !!STS.done[c.id], next = open && !clear, d = stDunOf(c), st = STS.stars[c.id] || [];
    const run = d && STS.run && STS.run.ch === c.id ? `副本 ${Math.min(STS.run.room + 1, d.rooms.length)} / ${d.rooms.length}` : '';
    const n = st.filter(Boolean).length;
    return `<button type="button" class="stc${clear ? ' clear' : ''}${next ? ' next' : ''}" data-story="${i}" ${open ? '' : 'disabled aria-disabled="true"'}>
      <span class="stp" style="--bg:url('${c.poster ? storySrc(c.poster + '.jpg') : ''}')">${c.poster ? '' : `<canvas data-stage="${c.stage}"></canvas>`}</span>
      <b>${c.name}</b><small>${open ? c.sub + (d ? `　<span class="sts" aria-label="三颗星得了 ${n} 颗">${starStr(st)}</span>` : '') : '通关上一章后解锁'}</small><i>${run || (clear ? '已通关' : next ? '继续' : open ? '' : '未解锁')}</i></button>`;
  }).join('');
  $$('#stList canvas[data-stage]').forEach(cv => { const w = cv.clientWidth || 200, h = cv.clientHeight || 112; cv.width = w * DPR; cv.height = h * DPR; cv.getContext('2d').drawImage(stageThumb(cv.dataset.stage), 0, 0, w * DPR, h * DPR); });
}
function storyStart(i) {
  if (!stOpen(i)) return;
  tryFullscreen();
  const c = STORY[i], di = c.beats.findIndex(b => b.dun), run = di >= 0 && STS.run && STS.run.ch === c.id ? STS.run : null;
  /* 副本打到一半退出过：跳过前面的过场，直接回到副本里 */
  Object.assign(ST, { ch: i, beat: run ? di - 1 : -1, losses: 0, retry: false, dun: null, room: run ? Math.max(0, +run.room || 0) : 0, relic: run && GEAR.some(g => g.id === run.relic) ? run.relic : null, skip: !!(run && run.skip), flaw: false, failWon: false });
  STS.last = c.id; stSave();
  stLayer(true); $('#storyLayer').className = '';
  stNext();
}
function stHideAll() {
  const v = stL('#stVid'); v.pause(); v.removeAttribute('src'); v.load();
  for (const id of ['#stVid', '#stSub', '#stNarr', '#stSay', '#stEye', '#stEnd', '#stDun']) stL(id).hidden = true;
  stL('#stMute').hidden = true; ST.cues = null;
}
function stNext() {
  const c = STORY[ST.ch]; ST.beat++;
  stHideAll();
  if (ST.beat >= c.beats.length) return stChapterDone();
  const b = c.beats[ST.beat];
  if (b.v) return stVideo(b);
  if (b.n) return stNarr(b.n, c);
  if (b.dun) return stDun(b);
  if (b.fight) return stFight(b);
  if (b.eye) return stEye();
  stNext();
}
/* 过场影片：字幕跟着时间走；加载失败或卡住就改成文字 */
function stVideo(b) {
  const v = stL('#stVid'), L = $('#storyLayer');
  ST.mode = 'video'; ST.cues = b.subs; L.className = 'st-dark';
  v.hidden = false; stL('#stSub').hidden = false; stL('#stSub').textContent = ''; stL('#stMute').hidden = false;
  v.muted = !!STS.mute; stMuteLabel();
  let started = false;
  const fail = () => { if (ST.mode !== 'video' || ST.cues !== b.subs) return; v.pause(); ST.mode = ''; stNarr(b.subs.map(s => s[2]), STORY[ST.ch], b.pic || b.v); };
  v.onerror = fail;
  v.onplaying = () => { started = true; };
  v.onended = () => { if (ST.cues === b.subs) stNext(); };
  v.ontimeupdate = () => { const t = v.currentTime, q = (b.subs.find(s => t >= s[0] && t < s[1]) || [0, 0, ''])[2]; if (stL('#stSub').textContent !== q) stL('#stSub').textContent = q; };
  v.src = storySrc(b.v + '.mp4');
  v.play().catch(() => { v.muted = true; stMuteLabel(); v.play().catch(fail); });
  setTimeout(() => { if (!started && ST.cues === b.subs) fail(); }, 9000);
}
function stMuteLabel() { const v = stL('#stVid'); stL('#stMute').textContent = v.muted ? '声音 · 关' : '声音 · 开'; }
/* 旁白：一句一页，点一下翻页；没影片时拿影片的封面（或场景）当底 */
function stNarr(lines, c, poster) {
  ST.mode = 'narr'; ST.lines = lines; ST.line = 0;
  const p = poster || c.poster, N = stL('#stNarr');
  N.style.setProperty('--bg', p ? `url('${storySrc(p + '.jpg')}')` : 'none');
  $('#storyLayer').className = 'st-dark';
  N.hidden = false; stNarrShow();
}
function stNarrShow() { const N = stL('#stNarr'); N.querySelector('p').textContent = ST.lines[ST.line]; N.querySelector('small').textContent = `${ST.line + 1} / ${ST.lines.length}　点击继续`; N.classList.remove('in'); void N.offsetWidth; N.classList.add('in'); }
/* 对话：叠在暂停的对战画面上 */
function stSay(lines, after, dark) {
  ST.mode = 'say'; ST.lines = lines; ST.line = 0; ST.after = after;
  $('#storyLayer').className = dark ? 'st-dark st-talk' : 'st-scene';
  stL('#stSay').hidden = false; stSayShow();
}
function stSayShow() {
  const [who, text] = ST.lines[ST.line], ch = STORY_BY_NAME[who], S = stL('#stSay'), cv = stL('#stFace');
  S.classList.toggle('narr', !ch); S.style.setProperty('--c', ch ? ch.color : 'var(--bone)');
  stL('#stWho').textContent = ch ? `${chName(ch)} · ${ch.title}` : '';
  stL('#stTxt').textContent = text;
  cv.hidden = !ch; if (ch) { const w = cv.clientWidth || 96, h = cv.clientHeight || 120; cv.width = w * DPR; cv.height = h * DPR; portrait(cv, ch); }
  S.classList.remove('in'); void S.offsetWidth; S.classList.add('in');
}
function stAdvance() {
  if (ST.mode === 'narr') { if (++ST.line < ST.lines.length) stNarrShow(); else stNext(); }
  else if (ST.mode === 'say') { if (++ST.line < ST.lines.length) stSayShow(); else { stL('#stSay').hidden = true; ST.mode = ''; ST.after(); } }
  else if (ST.mode === 'eye') stNext();
}
function stSkip() {
  if (ST.mode === 'video') { ST.cues = null; stNext(); }
  else if (ST.mode === 'narr') stNext();
  else if (ST.mode === 'say') { stL('#stSay').hidden = true; ST.mode = ''; ST.after(); }
  else if (ST.mode === 'eye') stNext();
}

