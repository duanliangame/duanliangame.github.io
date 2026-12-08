/* ---------- 公告：每个版本的更新要点 + 后台发布的公告 ---------- */
const PATCH_NOTES = [
  { v: 'v7.1', d: '2026-12-08', title: '衍折盘、缚放索、篆藏锋', items: [
    '衍：常规轻击前几段命中后，按后＋轻出「折盘手」。这一掌也打中就能换盘，接另一盘的首式。',
    '缚：前＋轻用「放索」打拳距外的人。活链拴住时，同一输入变「紧索」，把对手带近，可以接拽。',
    '篆：后＋轻用笔尾「藏锋」，边打边退半步。保留已有笔顺，墨仍会干；横、藏锋、竖照样能写成十。',
    '招式表与触屏轻击键显示对应派生，联机双方请更新到 v7.1。'
  ] },
  { v: 'v7.0', d: '2026-12-07', title: '新角色缚、篆 · 雷带电', items: [
    '新角色「缚」：专属键甩出飞钩，钩中就把对手拴住 5 秒（飞钩本身不开连段）。拴住后专属键是「拽」——轻的被拽到身前，拽不动磐就把自己拽过去，空中的隼直接拽下地；前 + 特技顺着链子扑过去，后 + 特技把链子钉在地上，对手跑不出那一圈。',
    '被拴住的一方：没在挨连段时按破链键「断链」（35 能量），一直往外挣也会把链子绷断。',
    '新角色「篆」：轻击写横、重击写竖、特技写撇、前 + 特技写捺、后 + 特技写点，按笔顺写成字再按专属键落款，字就成真。十、三、人、大、川、火、木七个字各有用处：「木」长出一棵挡路的树，「川」把对手往回冲，「人」一步跨到对手身后。墨 2.5 秒就干，挨打会断笔；头顶的米字格会提示下一笔。',
    '雷：蓄满快了（1.2 秒 → 1 秒）；蓄到 2 段起身上带电，蓄力中挨的第一下不会被打断，近身打过来的人会被电麻；连段里对手的硬直稍长一点，更好接。',
    '电脑：弦、篆这样的远程角色被贴身时会后撤、侧闪拉开；被拴住会找机会断链；看到墨字落下来会走开。',
    '跑步时手臂摆幅收小，拳头不再甩过头顶。',
    '暂停菜单、弹窗和提示条换成半透明的「琉璃」质感，对战画面不变；设置 · 画面里可以关，系统开了降低透明度或增强对比度时自动用实色。',
    '联机协议更新：请双方都更新到 v7.0 再一起对战。',
  ] },
  { v: 'v6.0', d: '2026-12-06', title: '擂台纵深再加倍', items: [
    '经典擂台和大决斗场的上下纵深都加到原来的两倍，上下也走得更快，绕开对手、拉开距离更从容。',
    '站到外侧时镜头会往上抬；两人一前一后站开时镜头会拉远一点，两个人都留在画面里。',
    '联机协议更新：请双方都更新到 v6.0 再一起对战。',
  ] },
  { v: 'v5.9', d: '2026-12-06', title: '会跑了 · 大决斗场更宽阔', items: [
    '按住同一个方向一会儿就会跑起来；往回按住会转过身跑开，松手有急停。冲刺完继续按住前也会直接跑。出招时自动转回对手。',
    '大决斗场的纵深加宽到原来的两倍，上下移动也更快，左右和上下更匹配；站到最外侧时镜头会往上抬。经典擂台不变。',
    '商城的立绘演武包把「试招」换成了实战演示影片（七人奥义、七人专属断链）。',
  ] },
  { v: 'v5.8', d: '2026-12-05', title: '先选商品 · 再选付款方式', items: [
    '商城里先点商品上的「购买」，商品下面会出现「微信支付」「支付宝」，点哪个就弹出哪个收款码。',
    '收款码弹出后有倒计时（一般 10 分钟），在倒计时结束前付款并点「我已付款」。超时了可以「重新付款」重新计时；已经付过的点「我已付过」，管理员核对账单后到账。',
  ] },
  { v: 'v5.7', d: '2026-12-05', title: '扫码购买 · 当场到账', items: [
    '扫码付款后点「我已付款」，订单核对通过就当场到账：商品直接进背包，邮箱里收到到账通知，不用再等管理员。',
    '个别订单还是要等管理员核对账单后再发货，一般 24 小时内，到账同样会发邮件。',
  ] },
  { v: 'v5.6', d: '2026-12-05', title: '剧情和各页 · 看得更清楚', items: [
    '剧情章节卡、副本、遗物、结算、裂链之夜、招式与系统、设定 ID 表、排行榜上的小字，手机上也抬到了 11px，和标题页一样；电脑上不变。',
    '剧情右上角的「跳过」「退出剧情」加高到 32px，手机上更好按。',
    '章节卡上的「继续」、世界观里的「镇链司」和七相圆点、掉落条上的「终焉」换了深一档或亮一档的颜色，字都比原来清楚。',
  ] },
  { v: 'v5.5', d: '2026-12-05', title: '衍的招式名', items: ['恢复衍的风后奇门、地龙游、乱金柝等原有招式名。'] },
  { v: 'v5.4', d: '2026-12-05', title: '标题页分组 · 看得更清楚', items: [
    '标题页的按钮分成四组：出战（联机、双人、训练）、江湖（剧情、裂链之夜、世界观）、行囊（商城、背包、英雄）、系统（设置、招式与系统、观战）。「对战电脑」还在最上面，一点就开打。',
    '点一组再展开组里的按钮，点顶上的「分组」或按 Esc 回来；去别的页再回来，还停在原来那一组。换的时候走设置里的「界面过渡」。',
    '分组卡上写着组里有什么；好友有新请求时「出战」亮一个点，活动开着时「江湖」标着「活动」。',
    '手机上的字和按钮放大了一圈：最小的字不再小于 11px，能点的地方至少 28px；红底白字的按钮换成深一档的朱红，红字换成亮一档的，都比原来清楚。',
    '手机横屏的标题页右栏收掉了人物称号行和战绩数字（档案、战绩页里都有），给放大的字腾地方。',
  ] },
  { v: 'v5.3', d: '2026-12-04', title: '断链纪 · 副本', items: [
    '剧情过场换成新的水墨版影片：铸链、断桥、七相落地、竹海、雨庭、寒江、灯市、荒原、天枢，每章一段。',
    '每章看完过场是一座副本，几间房按顺序打：链影（一回合的影子对手）→ 试炼（达成目标就过，屏幕上方显示进度）→ 遗物（两件行装选一件，带进后面的战斗）→ 首领。终章多一间精英。',
    '每章三颗星：通关、一间不跳、首领战一回合不丢，每颗星 1 枚链印。副本打到一半退出，下次直接回到副本里接着打。',
  ] },
  { v:'v5.2', d:'2026-12-04', title:'衍 · 观星台', items:['衍的角色说明和招式名统一到观星台设定，原战斗时序和联机协议沿用。', '新增独立立绘的商城预览和背包装备入口，支付以商城实际开放状态为准。'] },
  { v: 'v5.1', d: '2026-12-04', title: '备战分步 · 界面过渡', items: [
    '备战改成一步一步来：先挑英雄，再配行装，再挑对手，最后定场地；选好的收进顶上的链节里，点链节就能回到那一步改。想直接开打，哪一步都能按「开战」。',
    '双人对战按 1P、2P 轮流挑；联机房间里只挑自己的，对手的英雄放在旁边一张卡上。',
    '商城先看货架（立绘演武包、全角色立绘、称号、我的订单），点进一类再看里面的东西。',
    '新的界面过渡：设置 → 画面 →「界面过渡」可以换推进、刀光、断链，也可以关掉；系统开了「减少动画」时只淡入淡出。',
    '训练模式出招时，屏幕最下方那行招式数据去掉了；帧数据在「招式与系统」里查。',
    '只改了界面，对战规则没变（联机协议还是 28）。',
  ] },
  { v: 'v5.0', d: '2026-12-04', title: '衍的普通攻击：太极八法', items: [
    '衍的普通攻击按太极八法重做，和别的角色不再一个打法：轻击连按是四段（别人都是三段），每一招都有自己的手法弧光，打中留一枚太极印（顺盘金、逆盘银蓝）。',
    '顺盘四正手「掤、捋、挤、按」：捋把人带近，最后一按整劲发出，把人推出一大截，正好接萤火流光。重击「云手」：两手轮转，出手前能化掉正面打来的一招（近身招式和飞行物），化开后对手失衡、云手正好打上。',
    '逆盘四隅手「采、挒、肘、靠」：采往下带、肘拉回身边、靠把人撞飞。重击「搬拦捶」：出手前能硬吃一下（拦），吃下也照样打出去。',
    '对战规则有改动（联机协议 28），联机双方都要更新到 v5.0。',
  ] },
  { v: 'v4.9', d: '2026-12-03', title: '衍重做', items: [
    '衍重做了掌法、姿势、手上炁痕、特效和奥义。',
    '顺盘「太极阳手」掤捋挤按，第三下挑飞；逆盘「太极阴手」采挒肘，第三下把人拉回身边。后 + 特技切换：顺盘「天机变」入逆盘，逆盘「乱金柝」回顺盘。',
    '顺盘技能：萤火流光（短程火星）、土河车（地面涌浪，把对手卷回身边）；逆盘技能：八门搬运（局里闪到对手身后）、地龙游（钻地前游，出土地刺）。',
    '乱金柝：把对手拉到身前、让对手的时间慢一半；在自己的九宫局里还会把自己的时间倒回两秒。专属键起局 / 收局；每回合一次，在局里挨了致命一击会时间倒回。',
    '对战规则有改动（联机协议 27），联机双方都要更新到 v4.9。',
  ] },
  { v: 'v4.8', d: '2026-12-03', title: '新英雄「衍」· 装立绘不再卡 · 网址变短', items: [
    '网页版搬到新网址 duanliangame.github.io（原来的太长）。旧网址、旧书签会自动跳过来，并带上本机存档；账号要重新登录一次，云端的战绩、背包、好友都在。安卓安装包不受影响。',
    '新英雄「衍· 观星司历」：专属键布下九宫局，局里对手走得慢；局在时再按一次「挪移」，把对手挪到身前。',
    '衍的技能：「移步」瞬移（局里直接闪到对手身后）、「回溯」回到 1.7 秒前并找回六成掉血（时痕在时挨了致命一击也不倒）、「乱金拆」架手拆招，近身接住就打出一串金掌，远处的飞行物原路弹回去。',
    '装立绘点了马上有反应：先保存装备，立绘在后台下载并显示进度；下过一次以后存在本机，不用再下。',
    '对战规则有改动（联机协议 26），联机双方都要更新到 v4.8。',
  ] },
  { v: 'v4.7', d: '2026-12-02', title: '专属键修好了 · 商城限时优惠', items: [
    '弦「装填」、烬「散热」按住时碰到方向不再被打断（手机上拇指搭在摇杆上也能用），装填 / 散热时原地不动。',
    '岳有了专属键：贴身按专属键 = 崩山投（远了会提示），触屏多了「崩山投」按钮。',
    '专属键用不了时会说明原因：箭袋已满、没有热量可散、收刀 / 换潮冷却中；铃没有专属键，按了会提示踩拍。',
    '商城支持限时优惠：原价划掉、显示优惠价和剩余时间，下单按优惠价算。',
    '扫码购买支持通用收款码：扫码后按订单金额自己输入（一分不差），备注照旧填订单号。',
    '对战规则有改动（联机协议 25），联机双方都要更新到 v4.7。',
  ] },
  { v: 'v4.6', d: '2026-12-02', title: '商城开放扫码购买', items: [
    '商品卡上有「扫码购买」时，可以用微信 / 支付宝付款：付款备注里填游戏给的订单号，付完点「我已付款」。',
    '管理员核对账单后到账（一般 24 小时内），东西直接进背包，同时会收到一封到账邮件；商城里能看到「我的订单」。',
    '手机上点「保存收款码」，再到微信 / 支付宝「扫一扫」里从相册识别。',
  ] },
  { v: 'v4.5', d: '2026-12-01', title: '剧情「断链纪」上线 · 邮箱 · 公告 · 背包与英雄', items: [
    '新模式「剧情 · 断链纪」卷一：从序章到终章共八章，配六段过场影片。跟着烬沿天枢一路追查——断桥上的铁链，为什么断得像镜子一样平。',
    '新增邮箱：剧情里的人会给你寄信，信里附链印（解锁标题页配色）；登录后可以给好友写信，也会收到官方信件。',
    '新增公告：每次更新的要点都列在这里，更新后第一次打开会提示一次。',
    '新增背包与英雄：领取「十一人立绘演武包」后，在英雄页给每个角色单独装备或卸下立绘，开战时使用立绘外观。',
  ] },
  { v: 'v4.4', d: '2026-12-01', title: '傀、澜、弦平衡 · 特效精度 · 界面', items: [
    '傀：本体出手更快，缠丝引爆和丝线长度收短；澜：破链充能更高；弦：攻击更高、装填更快。',
    '特效全面提精：发光火花、冲击环、刀光、命中光团、飞行物拖尾；重做月影阵、退影斩、隼的起跳和空中风带。',
    '高分屏更清晰，掉帧时自动降分辨率；连段结算字不再叠在一起，手机上横幅更小、血条下的小字更大，暂停页加深。',
  ] },
  { v: 'v4.3.2', d: '2026-12-01', title: '商城 · 十一人立绘演武包', items: ['商城上架「十一人立绘演武包」，可以先在商城试招。'] },
  { v: 'v4.3.1', d: '2026-11-30', title: '普通版视觉提升', items: ['战斗场景按地点调光，命中有冲击闪光，角色补上衣摆和护具。'] },
  { v: 'v4.3', d: '2026-11-29', title: '新角色傀 · 八人重做 · 新按键布局', items: [
    '新角色傀：本体和傀儡两个身体，换手操控，傀儡的伤害缠在丝上，本体打中时引爆。',
    '八名角色按设计卡重做：烬过热、澜潮汐、岳崩山投、影影印换位、铃踩节拍、霜居合、雷蓄力、弦箭袋。',
    '触屏按键改为右手拇指布局，按下会被拒绝的键会变灰。',
  ] },
  { v: 'v4.2', d: '2026-11-29', title: '新角色隼', items: ['隼：全游戏唯一能离地的人——跳跃、空中招、蹬墙、对空。'] },
  { v: 'v4.1', d: '2026-11-29', title: '新角色磐', items: ['磐：全游戏唯一能挡的人——按住专属键举盾，看准时机完美格挡反击。'] },
];
/* 全新安装（本机没有任何旧版本留下的数据）不弹更新公告，直接记成看过；老玩家更新后才弹 */
{ let fresh = false;
  try { fresh = !localStorage.getItem(NOTES_KEY) && !Object.keys(localStorage).some(k => /^(duanlian[._]|dl-)/.test(k) && k !== MAIL_KEY && k !== STORY_KEY); if (fresh) localStorage.setItem(NOTES_KEY, PATCH_NOTES[0].v); } catch (e) { /* 存不了就照常弹 */ } }
const NOTES_NET = { rows: [], ok: null };
async function notesFetch() {
  if (!ACC.sb) return;
  try { const { data, error } = await ACC.sb.from('announcements').select('id,body,level').order('id', { ascending: false }).limit(10); if (!error && data) { NOTES_NET.rows = data; NOTES_NET.ok = true; if (G.page === 'PG_MAIL' && MAILNET.tab === 'notes') buildMail(); } } catch (e) { /* 公告失败不影响游戏 */ }
}
function notesHTML() {
  const live = NOTES_NET.rows.length ? `<h4>官方公告</h4><ul class="nlist live">${NOTES_NET.rows.map(a => `<li class="open${a.level === 'warn' ? ' warn' : ''}"><div class="nbody"><p>${esc(a.body)}</p></div></li>`).join('')}</ul>` : '';
  return live + `<h4>更新公告</h4><ul class="nlist">${PATCH_NOTES.map((n, i) => `<li class="${i === 0 ? 'open' : ''}"><button type="button" class="nhead" data-note><b>${n.v}</b><span>${esc(n.title)}</span><time>${n.d}</time></button><div class="nbody"><ul>${n.items.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div></li>`).join('')}</ul>`;
}
/* 更新后第一次回到标题页：弹一次这次的更新要点（在后台公告之前） */
function notesPopup() {
  let seen = ''; try { seen = localStorage.getItem(NOTES_KEY) || ''; } catch (e) { /* 读不到就当没看过 */ }
  const n = PATCH_NOTES[0]; if (!n || seen === n.v || n.v !== APP_VER) return;
  const show = () => {
    if (G.page !== 'PG_TITLE' || !$('#modal')) return;
    if (!$('#modal').hidden) return setTimeout(show, 1500);
    modal(`<div class="notepop"><b>${n.v} 更新公告</b><small>${n.d}</small><h4>${esc(n.title)}</h4><ul>${n.items.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div><div class="ibtn"><button class="btn" id="notesAll">全部公告</button><button class="btn primary" id="notesOk">知道了</button></div>`);
  };
  setTimeout(show, 600);
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('#notesOk, #notesAll'); if (!b) return;
  try { localStorage.setItem(NOTES_KEY, PATCH_NOTES[0].v); } catch (x) { /* ignore */ }
  modalClose(); if (b.id === 'notesAll') goMail('notes');
});

function titleStory() {
  const sh = $('#tShards .sh-story'); if (!sh) return;
  const n = STORY.findIndex(c => !STS.done[c.id]);
  $('#tStorySub').textContent = n < 0 ? '断链纪 · 卷一已通关' : `断链纪 · 卷一 · ${STORY[n].name.split(' · ')[0]}`;
  sh.classList.toggle('wide', !!$('#tShards .sh-ev')?.hidden);
}
/* v5.2 标题页分组：「对战电脑」一直在最上面，其余按钮分四组（出战 / 江湖 / 行囊 / 系统）。
   先看分组，点一组再展开组里的按钮（换法跟设置里的「界面过渡」走），点链节「分组」或按 Esc 回来。
   TG.grp 为空 = 看分组；去了别的页再回标题页，停在原来那一组（刷新后回到分组） */
const TG = { grp: '' };
const TG_NAME = { duel: '出战', lore: '江湖', bag: '行囊', sys: '系统' };
const tgLabel = b => (b.firstChild?.nodeType === 3 ? b.firstChild.nodeValue : b.textContent).trim();
function titleGroupMarks() {   // 分组卡上的小字：组里还显示的按钮；好友有新请求时亮一个点，活动开着时标「活动」
  for (const card of $$('#tGroups [data-tgrp]')) {
    const box = $(`#tGPane .t-gbtns[data-tgrp="${card.dataset.tgrp}"]`), btns = [...box.querySelectorAll(':scope>button')].filter(b => !b.hidden);
    card.querySelector('small').textContent = btns.map(tgLabel).join(' · ');
    const dot = !!box.querySelector('.badge:not([hidden])'), tag = btns.some(b => b.querySelector('.tag')), mark = card.querySelector('.t-gmark');
    mark.textContent = tag ? '活动' : ''; mark.hidden = !dot && !tag;
  }
}
function titleGroupApply() {
  const g = TG_NAME[TG.grp] ? TG.grp : '';
  TG.grp = g;
  $('#tGroups').hidden = !!g; $('#tGPane').hidden = !g;
  for (const box of $$('#tGPane .t-gbtns')) box.classList.toggle('g-on', box.dataset.tgrp === g);
  if (g) { $('#tGName').textContent = TG_NAME[g]; $('#tGSum').textContent = $$(`#tGPane .t-gbtns[data-tgrp="${g}"]>button`).filter(b => !b.hidden).length + ' 项'; }
  titleGroupMarks();
}
function titleGroupGo(g, from) {   // 分组 ↔ 组里：点中的分组卡飞进链节
  g = TG_NAME[g] ? g : '';
  if (g === TG.grp || G.page !== 'PG_TITLE') return;
  const back = TG.grp, fly = g && from ? fxFlyer(from) : null;
  fxSwap($('#tGArea'), () => { TG.grp = g; titleGroupApply(); }, g ? 1 : -1);
  if (g) fxChainHit($('#tGChain'), 1, 0, fly);
  requestAnimationFrame(() => (g ? $('#tGPane .t-gbtns.g-on>button:not([hidden])') : $(`#tGroups [data-tgrp="${back}"]`))?.focus({ preventScroll: true }));
}
document.addEventListener('click', e => {
  const c = e.target.closest?.('#tGroups [data-tgrp], #tGBack'); if (!c) return;
  if (c.id === 'tGBack') titleGroupGo(''); else titleGroupGo(c.dataset.tgrp, c);
});
new MutationObserver(() => titleGroupMarks()).observe($('#tGPane'), { subtree: true, attributes: true, attributeFilter: ['hidden'] });   // 好友角标、活动开关变了，分组卡跟着变
$('#mailChip').addEventListener('click', () => goMail('in'));

