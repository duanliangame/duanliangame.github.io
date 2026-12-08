/* ============================================================
   页面
   ============================================================ */
const SUB = ['PG_MOVES', 'PG_CODEX', 'PG_SETTINGS', 'PG_RANK'];
function go(id) {
  if (G.page === 'PG_ONLINE' && id !== 'PG_ONLINE') queueStop();
  if (G.page !== id && ['PG_SHOP', 'PG_BAG', 'PG_HEROES'].includes(id)) shopLoad(true);
  if (id === 'PG_HEROES' && G.page !== id) refreshWardrobeProfile();
  if (id === 'PG_SELECT' && ACC.user) syncInventory().then(() => updateSelectOutfits());
  if (id === 'PG_ACCOUNT') $('#accBack').dataset.go = ['PG_BAG', 'PG_HEROES', 'PG_SETTINGS'].includes(G.page) ? G.page : 'PG_TITLE';
  if (id === 'PG_HEROES' && G.page !== id && G.page !== 'PG_ACCOUNT') {
    $('#heroesBack').dataset.go = ['PG_BAG', 'PG_SELECT'].includes(G.page) ? G.page : 'PG_TITLE';
  }
  if (SUB.includes(id) && !SUB.includes(G.page) && !(id === 'PG_SETTINGS' && G.page === 'PG_ACCOUNT')) G.prev = G.page;
  const from = G.page;
  if (id === 'PG_SELECT' && from !== id) SEL.step = 0;   // v5.1：每次进备战都从第一步（英雄）开始，之前的选择都还在
  if (id === 'PG_SHOP' && from !== id && from !== 'PG_ACCOUNT') { SHOP.cat = SHOP.want || ''; SHOP.want = ''; SHOP.pick = ''; }   // v5.1：商城先看货架（英雄页「查看商城」直接进立绘演武包）
  G.page = id;
  nextPaint = 0;
  $$('.page').forEach(p => p.classList.toggle('on', p.id === id));
  if (id === 'PG_TITLE' || id === 'PG_SELECT') confLoad();
  ({ PG_TITLE: buildTitle, PG_WORLD: buildWorld, PG_EVENT: buildEvent, PG_SELECT: buildSelect, PG_MOVES: buildMoves, PG_CODEX: buildCodex, PG_SETTINGS: buildSettings, PG_ACCOUNT: buildAccount, PG_ONLINE: buildOnline, PG_RANK: buildRank, PG_SHOP: buildShop, PG_BAG: buildBag, PG_HEROES: buildHeroes, PG_STORY: buildStory, PG_MAIL: () => { buildMail(); mailFetch(); notesFetch(); } })[id]?.();
  fxPage(id, from);   // v5.1：面板按设置里的过渡进场（内容画好以后再量尺寸）
  Input.clear();
  $('#wrap').classList.toggle('battle', id === 'PG_BATTLE' && TOUCH);
  if (id === 'PG_BATTLE') requestAnimationFrame(() => { try { stickReset(); calcLift(); } catch (e) {} });
  if (id !== 'PG_BATTLE') {
    const f = id === 'PG_SETTINGS' ? $('#setTabs [aria-pressed=true]') : id === 'PG_SELECT' ? $('#selStage .sf-on [aria-pressed=true]:not(:disabled)') || $('#selNext') : $(`#${id} .menu button, #${id} [aria-pressed=true], #${id} button`);
    f?.focus({ preventScroll: true });
  }
  else document.activeElement && document.activeElement.blur && document.activeElement.blur();
}
function updateSelectOutfits() {
  if (G.page !== 'PG_SELECT') return;
  const n = skinSide(0) ? 1 : 2, id = G.sel['p' + n];
  const label = $('#selectOutfit');
  label.textContent = skinEquipped(id) ? '立绘已装备' : '立绘装备';
  if (!skinEquipped(id)) return;
  const portraitButton = $('#sideP' + n + ' [data-id="' + id + '"]');
  if (!portraitButton) return;
  const title = CHAR[id].name + ' · 已装备立绘';
  portraitButton.setAttribute('aria-label', CHAR[id].name);
  portraitButton.title = title;
  prewarmEquipped(id);
}
function portrait(cv, ch, alt) {
  const w = cv.clientWidth || 70, h = cv.clientHeight || 86;
  cv.width = w * DPR; cv.height = h * DPR; const c = cv.getContext('2d'); c.scale(DPR, DPR);
  c.fillStyle = alt ? ch.altDark : ch.dark; c.globalAlpha = .35; c.fillRect(0, 0, w, h); c.globalAlpha = 1;
  const f = new Fighter(0, ch, alt); f.x = 0; f.y = 0; f.pose = { ...(ch.poseSet || POSES).guard };
  for (let i = 0; i < 12; i++) f.updScarf();
  const s = h / 225; c.translate(w / 2, h * .97); c.scale(s, s); drawFighter(c, f);
}
const rosterNow = () => CHARS.filter(c => charOn(c.id) && (G.mode !== 'online' || !NEW_IDS.includes(c.id) || CONF.src !== 'default'));
function sideHTML(n) {
  const slot = 'p' + n, list = rosterNow();
  if (!list.some(c => c.id === G.sel[slot]) && (G.mode !== 'online' || mySlots().includes(slot))) G.sel[slot] = list[n === 1 ? 0 : Math.min(1, list.length - 1)].id;   // 联机时不改对方的选择
  const ch = CHAR[G.sel[slot]];
  let who = n === 1 ? (G.mode === 'pvp' ? '1P' : '你的英雄') : (G.mode === 'cpu' ? '电脑的英雄' : G.mode === 'pvp' ? '2P' : '木桩');
  if (G.mode === 'online') { const mine = (n === 1) === ROOM.host, info = mine ? myInfo() : ROOM.peer; who = `${avHTML(info ? info.avatar : 'CH_JIN', 'sm')}${esc(info ? info.nick : '?')}${mine ? '（你）' : ''}${ROOM.ready[n - 1] ? '<em class="rdy">已准备</em>' : ''}`; }
  /* v5.1：左边是选中英雄的大展台，右边是名册；道具、外援挪到下一步「行装」（kitHTML） */
  return `<div class="sf-show" style="--hc:${ch.color}"><canvas class="sf-big${n === 2 ? ' sf-flip' : ''}" aria-hidden="true"></canvas>
    <div class="sf-info"><h3><b>${who}</b></h3>
    <p class="sf-name">${esc(chName(ch))}<small>${ch.title}</small></p>
    <div class="sf-stats">${Object.entries(ch.stats).map(([k, v]) => `<span>${k}<i style="--v:${v}" title="${v} / 5"></i></span>`).join('')}</div>
    <p class="detail">${ch.role}　机动「${(MOB[ch.mob] || MOB.mid).name}」　兵器「${ch.weapon.name}」${ch.weapon.style}<br><span class="mech">${icSVG(ch.mech.id)}特性「${ch.mech.name}」</span>${ch.mech.desc}</p>
    <div class="mvrow">${Object.entries(ch.moves).map(([k, m]) => `<span title="${MOVE_INPUT[k]} · ${m.name}">${icSVG(m.id)}</span>`).join('')}</div></div></div>
  <div class="roster" role="group" aria-label="${n === 1 ? '选择英雄' : '选择对手'}">${list.map(c => `<button class="pc" data-slot="${slot}" data-id="${c.id}" aria-pressed="${c.id === ch.id}" aria-label="${c.name}"><canvas></canvas><b>${c.name}</b></button>`).join('')}</div>`;
}
/* v5.1 行装：道具和外援。对手那边（电脑 / 木桩）收在一个可展开的小条里，双人对战的 2P 单独一步 */
function kitHTML(n, compact) {
  const g = G.sel['g' + n], a = G.sel['a' + n], ch = CHAR[G.sel['p' + n]];
  const opt = (slot, x, cur) => `<button class="sf-opt" data-slot="${slot}${n}" data-id="${x.id}" aria-pressed="${cur === x.id}">${icSVG(x.id)}<b>${x.name}</b></button>`;
  const col = (slot, title, note, list, cur, desc) => `<section class="sf-kitcol"><h4>${title}<small>${note}</small></h4><div class="sf-opts">${list.map(x => opt(slot, x, cur)).join('')}</div><p class="sf-desc">${desc}</p></section>`;
  const body = col('g', '道具', '整场生效', GEAR, g, GEAR_BY[g].desc) + col('a', '外援', '对战中按外援键呼叫', ASSISTS, a, AS_BY[a].role);
  if (!compact) return `<p class="sf-for"><b>${esc(chName(ch))}</b> · ${ch.title}　带一件道具、叫一名外援</p><div class="sf-kitrow">${body}</div>`;
  return `<details class="sf-more"${SEL.foeKit ? ' open' : ''}><summary>${G.mode === 'train' ? '木桩' : '电脑'}的道具和外援<small>${GEAR_BY[g].name} · ${AS_BY[a].name}</small></summary><div class="sf-kitrow">${body}</div></details>`;
}
/* v5.1 分步：每种模式要走哪几步、每步显示 #selStage 里的哪几块（els）、在链节上缩成什么摘要（sum） */
const SEL = { step: 0, foeKit: false };
const SEL_NUM = '壹贰叁肆伍陆';
const selMe = () => G.mode === 'online' ? (ROOM.host ? 1 : 2) : 1;
function selSteps() {
  const m = G.mode, S = G.sel, kit = n => `${GEAR_BY[S['g' + n]]?.name || ''} · ${AS_BY[S['a' + n]]?.name || ''}`;
  const field = { id: 'field', label: '场地', els: ['stageRow', 'arenaRow', 'roundRow', 'selVs'], sum: () => (STAGES.find(x => x.id === S.stage)?.name || '') + (ruleFlag('grand') ? ' · ' + (ARENAS[S.arena]?.name || '') : '') };
  if (m === 'online') {
    const me = selMe();
    return [{ id: 'hero', label: '英雄', els: ['sideP' + me], sum: () => CHAR[S['p' + me]]?.name }, { id: 'kit', label: '行装', els: ['kitP' + me], sum: () => kit(me) }, field];
  }
  const rival = {
    id: 'rival', label: m === 'train' ? '木桩' : m === 'pvp' ? '2P 英雄' : '对手',
    els: m === 'train' ? ['dummyRow', 'sideP2', 'kitP2'] : m === 'pvp' ? ['sideP2'] : ['aiRow', 'sideP2', 'kitP2'],
    sum: () => (CHAR[S.p2]?.name || '') + (m === 'cpu' ? ' · ' + (AI_LEVELS[+S.ai]?.name || '') : m === 'train' ? ' · ' + (DUMMY.find(d => d.key === S.dummy)?.name || '') : ''),
  };
  return [
    { id: 'hero', label: m === 'pvp' ? '1P 英雄' : '英雄', els: ['sideP1'], sum: () => CHAR[S.p1]?.name },
    { id: 'kit', label: m === 'pvp' ? '1P 行装' : '行装', els: ['kitP1'], sum: () => kit(1) },
    rival,
    ...(m === 'pvp' ? [{ id: 'kit2', label: '2P 行装', els: ['kitP2'], sum: () => kit(2) }] : []),
    field,
  ];
}
function foeHTML() {   // 联机：对手的状态一直挂在链节下面（对手的选择不归你改，不占一步）
  const theirs = ROOM.host ? 2 : 1;
  if (!ROOM.peer) return `<div class="sf-wait"><b>等待对手加入…</b><span>把房间号 <b class="code">${ROOM.code}</b> <button class="btn" id="copyRoom">复制房号</button> 发给好友，让对方在「联机对战 → 加入房间」里输入；也可以回大厅直接邀请在线玩家。</span></div><div id="frInvList">${frRoomInviteHTML()}</div>`;
  const ch = CHAR[G.sel['p' + theirs]];
  return `<span class="sf-foe-l">对手</span>${avHTML(ROOM.peer.avatar, 'sm')}<b>${esc(ROOM.peer.nick)}</b><span>${ch ? esc(chName(ch)) + ' · ' + ch.title : ''}　${esc(GEAR_BY[G.sel['g' + theirs]]?.name || '')} · ${esc(AS_BY[G.sel['a' + theirs]]?.name || '')}</span>${ROOM.ready[theirs - 1] ? '<em class="rdy">已准备</em>' : '<em class="sf-nrdy">挑选中</em>'}`;
}
function vsHTML() {   // 最后一步的对阵：两边是谁、带了什么
  const S = G.sel, side = n => { const ch = CHAR[S['p' + n]]; return ch ? `<div class="sf-vs${n}"><canvas data-vs="${n}" aria-hidden="true"${n === 2 ? ' class="sf-flip"' : ''}></canvas><div><b>${esc(chName(ch))}</b><small>${GEAR_BY[S['g' + n]]?.name || ''} · ${AS_BY[S['a' + n]]?.name || ''}</small></div></div>` : ''; };
  const foe = G.mode === 'cpu' ? `电脑 · ${AI_LEVELS[+S.ai]?.name || ''}` : G.mode === 'train' ? `木桩 · ${DUMMY.find(d => d.key === S.dummy)?.name || ''}` : G.mode === 'pvp' ? '2P' : ROOM.peer ? esc(ROOM.peer.nick) : '等待对手';
  return `${side(1)}<i class="sf-vsx" aria-label="对">VS</i>${side(2)}<p class="sf-vsf">${G.mode === 'pvp' ? '1P' : G.mode === 'online' ? esc(myInfo().nick) : '你'} 对 ${foe}</p>`;
}
function buildSelect() {
  const onl = G.mode === 'online';
  if (SEL.mode !== G.mode) { SEL.mode = G.mode; SEL.step = 0; }   // 换了模式（步骤不一样）就从头走
  $('#selMode').textContent = onl ? roomTitle() : { cpu: '对战电脑', pvp: '双人对战', train: '训练模式' }[G.mode];
  $('#sideP1').innerHTML = sideHTML(1); $('#sideP2').innerHTML = sideHTML(2);
  $('#kitP1').innerHTML = kitHTML(1, false); $('#kitP2').innerHTML = kitHTML(2, G.mode !== 'pvp' && !onl);
  $('#dummyRow').hidden = G.mode !== 'train';
  if (!ARENAS[G.sel.arena] || (G.sel.arena === 'AR_GRAND' && !ruleFlag('grand'))) G.sel.arena = 'AR_CLASSIC';
  $('#arenaRow').hidden = !ruleFlag('grand');
  $('#pickArena').innerHTML = Object.values(ARENAS).map(a => `<button class="chip" data-slot="arena" data-id="${a.id}" aria-pressed="${G.sel.arena === a.id}">${a.name}</button>`).join('');
  $('#arenaHint').textContent = ARENAS[G.sel.arena].desc;
  $('#aiRow').hidden = G.mode !== 'cpu';
  $('#pickAi').innerHTML = AI_LEVELS.map((a, i) => `<button class="chip" data-slot="ai" data-id="${i}" aria-pressed="${String(G.sel.ai) === String(i)}">${a.name}</button>`).join('');
  $('#roundRow').hidden = !(onl && ROOM.spar); if (onl && ROOM.spar) $('#pickRounds').innerHTML = roundsHTML();
  $('#pickStage').innerHTML = STAGES.map(st => `<button class="card stage" data-slot="stage" data-id="${st.id}" aria-pressed="${G.sel.stage === st.id}"><canvas></canvas><b>${st.name}</b><span class="t">${st.desc}</span><span class="t">${st.id}</span></button>`).join('');
  $('#pickDummy').innerHTML = DUMMY.map(d => `<button class="card small" data-slot="dummy" data-id="${d.key}" aria-pressed="${G.sel.dummy === d.key}"><span><b style="font-size:1.25em">${d.name}</b></span><span class="t">${d.desc}</span></button>`).join('');
  $('#btnFight').textContent = onl ? (ROOM.ready[ROOM.host ? 0 : 1] ? '取消准备' : '准备') : '开战';
  $('#foeCard').hidden = !onl;
  if (onl) {
    const theirs = ROOM.host ? 2 : 1;
    $$(`#sideP${theirs} button, #kitP${theirs} button`).forEach(b => b.disabled = true);
    if (!ROOM.host) $$('#pickStage button, #pickArena button').forEach(b => b.disabled = true);
    $('#foeCard').innerHTML = foeHTML();
  }
  $('#selVs').innerHTML = vsHTML();
  updateSelectOutfits();
  selApplyStep();
}
/* 只把当前这一步的块亮出来；链节（#selSteps）重画；底栏：第一步「返回」，之后「上一步」；没到最后一步时「下一步」是主按钮，「开战」随时能按 */
function selApplyStep() {
  const steps = selSteps(); SEL.step = clamp(SEL.step, 0, steps.length - 1);
  const cur = steps[SEL.step], last = SEL.step === steps.length - 1, stage = $('#selStage');
  stage.dataset.step = cur.id; stage.dataset.mode = G.mode;
  for (const el of stage.children) if (el.id) el.classList.toggle('sf-on', cur.els.includes(el.id));
  $('#selSteps').innerHTML = steps.map((s, i) => `<button type="button" class="sf-link${i < SEL.step ? ' done' : ''}" data-selstep="${i}"${i === SEL.step ? ' aria-current="step"' : ''}><i>${SEL_NUM[i]}</i><span>${s.label}</span><b>${esc(s.sum() || '')}</b></button>`).join('<span class="sf-joint" aria-hidden="true"></span>');
  $('#btnSelBack').textContent = SEL.step ? '上一步' : '返回';
  $('#selNext').hidden = last; if (!last) $('#selNext').textContent = `下一步 · ${steps[SEL.step + 1].label}`;
  $('#btnFight').classList.toggle('primary', last);
  $('#selectOutfit').hidden = G.mode === 'online' || cur.id !== 'hero';
  selPaint();
}
let selPaintRaf = 0;
function selPaint() {   // 名册、展台、场景缩略图、对阵只画看得见的那一步（藏起来的 canvas 量不到尺寸）
  cancelAnimationFrame(selPaintRaf);
  selPaintRaf = requestAnimationFrame(() => {
    if (G.page !== 'PG_SELECT') return;
    for (const n of [1, 2]) {
      const side = $('#sideP' + n);
      if (side.classList.contains('sf-on')) {
        side.querySelectorAll('.pc').forEach(b => portrait(b.querySelector('canvas'), CHAR[b.dataset.id], n === 2 && G.sel.p1 === b.dataset.id));
        const big = side.querySelector('.sf-big'); if (big) portrait(big, CHAR[G.sel['p' + n]], n === 2 && G.sel.p1 === G.sel.p2);
      }
    }
    if ($('#stageRow').classList.contains('sf-on')) $$('#pickStage canvas').forEach((cv, i) => { const w = cv.clientWidth || 128, h = cv.clientHeight || 72; cv.width = w * DPR; cv.height = h * DPR; cv.getContext('2d').drawImage(stageThumb(STAGES[i].id), 0, 0, w * DPR, h * DPR); });
    if ($('#selVs').classList.contains('sf-on')) $$('#selVs canvas').forEach(cv => { const n = +cv.dataset.vs; if (CHAR[G.sel['p' + n]]) portrait(cv, CHAR[G.sel['p' + n]], n === 2 && G.sel.p1 === G.sel.p2); });
    setTimeout(() => { if (G.page === 'PG_SELECT') bgWarm(G.sel.stage, G.sel.arena); }, 60);   // 先把场景背景画好，开打第一帧不卡
  });
}
/* 换一步：选中的那一项飞进链节，旧的一步按设置里的过渡退场，新的一步进场 */
function selGo(i) {
  const steps = selSteps(); i = clamp(i, 0, steps.length - 1);
  if (i === SEL.step || G.page !== 'PG_SELECT') return;
  const from = SEL.step, dir = i > from ? 1 : -1;
  const picked = dir > 0 ? $('#selStage .sf-on .roster [aria-pressed=true], #selStage .sf-on .sf-opt[aria-pressed=true], #selStage .sf-on .card[aria-pressed=true], #selStage .sf-on .chip[aria-pressed=true]') : null;
  const fly = picked && fxFlyer(picked);
  fxSwap($('#selStage'), () => { SEL.step = i; selApplyStep(); }, dir);
  fxChainHit($('#selSteps'), from, i, fly);
  const panel = $('#PG_SELECT .panel'); if (panel.scrollTop) panel.scrollTo({ top: 0, behavior: fxKind() === 'off' ? 'auto' : 'smooth' });
  requestAnimationFrame(() => ($('#selStage .sf-on [aria-pressed=true]:not(:disabled)') || $('#selNext:not([hidden])') || $('#btnFight'))?.focus({ preventScroll: true }));
}
function bgWarm(stage, arena) {
  const w0 = CFG.STAGE_W;
  try { CFG.STAGE_W = arena === 'AR_GRAND' && ruleFlag('grand') && G.rules ? G.rules.arena.grandW : 2400; stageBG(stage); } finally { CFG.STAGE_W = w0; }
}
function buildMoves() {
  const D = DROP_LEVELS, max = D[D.length - 1].min * 1.3;
  $('#sysText').innerHTML = `
    <h3>核心规则</h3>
    <p><b>起手与硬直</b>：立回中命中对手就进入连段（只有磐能举盾挡；其他人躲攻击靠侧闪和后撤步。只有隼能跳：隼腾空时，你的重击会自动改打高处，抓不到空中的人，但能抓隼的落地硬直。傀有两个身体：打傀儡也能伤到傀的本体，傀儡打出的伤害要等本体打中才引爆。很多角色还有自己的专属键和资源（蓄力、热量、箭袋、收刀、影印、潮汐、节拍），在备战页的特性说明里看）。对手只有很短的<b>受击硬直</b>（约 ${CFG.HS_BASE} 帧起，看招式），硬直一结束就能动——闪避、反打都行。</p>
    <p><b>连段</b>：命中后可以立刻取消收招接下一招，要赶在对手挣脱前打中（连击数下方的白条是对手的挣脱倒计时）。连击越多硬直越短（每击 -${Math.round(CFG.HS_DECAY * 100)}%，最低 ${Math.round(CFG.HS_FLOOR * 100)}%），慢招就接不上了。同一招连用会衰减，连续 ${CFG.REPEAT_LIMIT} 次连段中断。</p>
    <p><b>势与掉落</b>：屏幕上方中间是整局的<b>势</b>拉锯条。打中对方、闪避、拆招（以及磐的格挡和盾反）都会把分界线往对方那头推，挨打就被推回来；连段结束不清零，没人连段时慢慢回中。推过下面的阈值就升阶段（伤害更高），在连段中升阶段时暂存伤害一次性结算，即<b>掉落</b>。每击 ${Math.round(CFG.IMMEDIATE_RATIO * 100)}% 的伤害立即生效，其余先暂存（血条上的红白斜纹），连段结束时结算——只有被拆招时暂存才作废。</p>
    <p><b>终焉</b>：把势推到对方尽头，进入 ${CFG.ZY_TIME / 60} 秒「终焉」状态：伤害 ×${D[D.length - 1].dmgMul}、奥义 ×${D[D.length - 1].fin}，期间势条锁定，结束后回到中间。</p>
    <div class="dlbar">${D.map((d, i) => `<div style="flex:${((D[i + 1] ? D[i + 1].min : max) - d.min)};background:${d.color}"><b>${d.name}</b>${d.min}</div>`).join('')}</div>
    <div class="tablewrap"><table><tr><th>阶段</th><th class="num">阈值</th><th class="num">伤害倍率</th><th class="num">守方每击充能</th><th class="num">奥义倍率</th></tr>
    ${D.map(d => `<tr><td>${d.name} <span style="color:var(--mute)">${d.id}</span></td><td class="num">${d.min}</td><td class="num">${d.dmgMul}×</td><td class="num">+${d.gain}</td><td class="num">${d.fin}×</td></tr>`).join('')}</table></div>
    <p>${icSVG('SK_BRK')}<b>拆招</b>：被连时看准对手下一招<b>出手的瞬间</b>按破链键（头顶出现「拆！」时最准）：拆掉这一招，把对手震开、硬直 ${CFG.BREAK_STAGGER} 帧，连段结束、暂存伤害作废，势往自己这边推 ${CFG.TUG_CHAI}。消耗 ${Math.round(CFG.BRK_COST * CFG.CHAI_COST)} 能量；按早、按空扣 ${CFG.CHAI_MISS_COST} 能量，${(CFG.CHAI_MISS_LOCK / 60).toFixed(2)} 秒内不能再拆。对手也可能故意慢半拍骗你拆空。</p>
    <p><b>充能方式</b>：被连受击（阶段越高越多）、闪避成功 +${CFG.PARRY_GAIN}、命中对手 +${CFG.GAIN.landHit}、每次被掉落结算 +${CFG.GAIN.commit}，以及随时间缓慢增长。</p>
    <p><b>奥义</b>：势达到「${D[CFG.FIN_MIN_LV].name}」后，连段中可用，结算全部暂存伤害并造成重击，连段结束。坠落 ×${D[3].fin}、终焉 ×${D[D.length - 1].fin}。<b>放奥义会耗尽你这边的势</b>（势条回到中间，终焉中放会结束终焉），所以要想清楚：现在兑现，还是再推高一点打更痛的。</p>
    <p><b>兵器</b>：每个角色用自己的兵器打轻击和重击。轻击连按是三段，第三段会把对手挑起来。${CHARS.map(c => `${c.name}「${c.weapon.name}」${c.weapon.style}`).join('；')}。</p>
    <h3>进阶</h3>
    ${MECHS.map(m => `<p>${icSVG(m.id)}<b>${m.name}</b>：${m.desc}</p>`).join('')}
    <p><b>外援</b>：备战时选一名外援，对战中按外援键呼叫（冷却 ${CFG.ASSIST_CD / 60} 秒，被锁定时不能叫）。${ASSISTS.map(a => `「${a.name}」${a.role}`).join('；')}。</p>
    <p><b>携带道具</b>：备战时选一件，整场生效。${GEAR.slice(1).map(g => `「${g.name}」${g.desc}`).join('；')}。</p>
    <h3>角色特性</h3>
    ${CHARS.map(c => `<p>${icSVG(c.mech.id)}<b>${c.name}「${c.mech.name}」</b>：${c.mech.desc}</p>`).join('')}`;
  $('#mvTabs').innerHTML = CHARS.map(ch => `<button data-mvtab="${ch.id}" aria-selected="${G.mvTab === ch.id}">${chName(ch)} · ${ch.title}</button>`).join('');
  const ch = CHAR[G.mvTab];
  $('#mvTable').innerHTML = `<tr><th>输入</th><th>招式</th><th>效果</th><th class="num">冷却</th><th class="num">发生</th><th class="num">伤害</th><th class="num">势</th></tr>` +
    Object.entries(ch.moves).map(([k, m]) => `<tr><td>${MOVE_INPUT[k]}</td><td class="mvn">${icSVG(m.id)}${m.name}</td><td class="mvd">${m.desc || ''}</td><td class="num">${m.cd ? (m.cd / 60).toFixed(1) + ' 秒' : '—'}</td><td class="num">${m.startup}</td><td class="num">${m.dmg || (m.hit ? m.hit.dmg : 0)}</td><td class="num">${m.mom || (m.hit ? m.hit.mom : 0)}</td></tr>`).join('');
  $('#keyTable').innerHTML = `<tr><th>动作</th><th>1P</th><th>2P</th></tr>` + Object.entries(ACTIONS).map(([k, v]) => `<tr><td>${v}</td><td>${KEYMAP.P1[k].map(c => `<kbd>${keyName(c)}</kbd>`).join(' ')}</td><td>${KEYMAP.P2[k].map(c => `<kbd>${keyName(c)}</kbd>`).join(' ')}</td></tr>`).join('') + `<tr><td>暂停</td><td colspan="2"><kbd>Esc</kbd> <kbd>P</kbd></td></tr><tr><td>全屏 / 退出全屏</td><td colspan="2"><kbd>F</kbd></td></tr><tr><td>冲刺 / 后撤步</td><td colspan="2">快速双击前 / 后方向</td></tr><tr><td>侧闪（Z 轴）</td><td colspan="2">快速双击上 / 下，前 10 帧无敌</td></tr><tr><td>轻击三段</td><td colspan="2">连按轻击：第二、三段接在前一段后面（没打中也能接）</td></tr><tr><td>闪避</td><td colspan="2">没有防御键：看准对手出招，用侧闪 / 后撤步的无敌时间躲开，破链能量 +${CFG.PARRY_GAIN}</td></tr><tr><td>触屏</td><td colspan="2">左侧摇杆八向移动（上下 = 纵深）；快速拨两下前 / 后冲刺，上 / 下侧闪；没有防御，看准对手出招拨两下侧闪或后撤。右侧下排为轻击、重击、特技，上排为终结、破链、外援</td></tr>`;
}
const CODEX = {
  pages: { name: '页面 PG', note: '界面页面。PG_BATTLE 的内容画在 canvas 上。', cols: ['ID', '名称', '说明'], rows: () => PAGES.map(p => [p.id, p.name, p.desc]) },
  chars: { name: '角色 CH', note: '角色属性；倍率 1 为基准。', cols: ['ID', '名称', '称号', '特性', '定位', '移速', '攻击', '受伤', '破链充能', '连段窗口', '兵器'], rows: () => CHARS.map(c => [c.id, c.name, c.title, c.mech.name, c.role, c.walk, c.atk, c.def, c.brkGain, c.chainWin, c.weapon ? `${c.weapon.name}（${c.weapon.style}）` : '']) },
  mechs: { name: '机制 MECH', note: '通用机制与角色专属特性。', cols: ['ID', '名称', '说明'], rows: () => [...MECHS.map(m => [m.id, m.name, m.desc]), ...CHARS.map(c => [c.mech.id, `${c.name} · ${c.mech.name}`, c.mech.desc])] },
  gear: { name: '道具 GR', note: '备战时携带，整场生效。', cols: ['ID', '名称', '效果'], rows: () => GEAR.map(g => [g.id, g.name, g.desc]) },
  assists: { name: '外援 AS', note: '与角色无关的外援，对战中按外援键呼叫。', cols: ['ID', '名称', '效果', '冷却（秒）'], rows: () => ASSISTS.map(a => [a.id, a.name, a.role, CFG.ASSIST_CD / 60]) },
  moves: { name: '招式 MV', note: '帧数以 1/60 秒计；势 = 连段势，决定掉落阶段。外援招式与冲刺也在其中。', cols: ['ID', '角色', '名称', '输入', '发生', '持续', '收招', '伤害', '势', '距离'], rows: () => [...CHARS.flatMap(c => Object.entries(c.moves).map(([k, m]) => [m.id, c.name, m.name, MOVE_INPUT[k], m.startup, m.active, m.recovery, m.dmg || (m.hit ? m.hit.dmg : 0), m.mom || (m.hit ? m.hit.mom : 0), m.range || (m.sk ? m.sk.type : 0)])), ...Object.values(COMMON).map(m => [m.id, '通用', m.name, m.throw ? '贴身 前 + 重' : m.side ? (m.side < 0 ? '双击上' : '双击下') : m.dash > 0 ? '双击前' : '双击后', m.startup, m.active, m.recovery, 0, 0, 0]), ...Object.values(AS_MOVE).map(m => [m.id, '外援', m.name, '外援键', '-', '-', '-', m.dmg, m.mom, '-'])] },
  icons: { name: '图标 IC', note: '全部招式、特性、外援、道具的专属图标。每名角色有自己的徽章外形：烬圆、澜方圆、岳六角、影菱形、铃钟形、霜八角、雷五角。', cols: [], rows: () => [] },
  drops: { name: '掉落阶段 DL', note: '势推过阈值即升阶段；在连段中升阶段时结算暂存伤害。', cols: ['ID', '名称', '阈值', '伤害倍率', '守方每击充能', '连段结束后', '硬直帧', '说明'], rows: () => DROP_LEVELS.map(d => [d.id, d.name, d.min, d.dmgMul, d.gain, STATES[d.end].name, d.stun, d.note]) },
  states: { name: '状态 ST', note: '角色状态机。', cols: ['ID', '名称', '说明'], rows: () => Object.entries(STATES).map(([k, v]) => [k, v.name, v.desc]) },
  world: { name: '场景与训练', note: 'STG 场景，DM 训练木桩。', cols: ['ID', '名称', '说明'], rows: () => [...STAGES.map(s => [s.id, s.name, s.desc]), ...DUMMY.map(d => [d.id, d.name, d.desc])] },
  events: { name: '事件 EV', note: '代码中用 on("EV_…", 函数) 订阅，可接成就、统计、演出。', cols: ['ID', '触发时机'], rows: () => Object.entries(EVENTS) },
  keys: { name: '按键', note: '在 KEYMAP 中修改。', cols: ['动作 ID', '动作', '1P', '2P'], rows: () => Object.entries(ACTIONS).map(([k, v]) => [k, v, KEYMAP.P1[k].map(keyName).join(' / '), KEYMAP.P2[k].map(keyName).join(' / ')]) },
  cfg: { name: '参数 CFG', note: '战斗规则和本机偏好的只读清单。', cols: ['键', '当前值', '说明'], rows: () => Object.entries(CFG_DESC).map(([k, v]) => [k, JSON.stringify(CFG[k]), v]) },
  ai: { name: 'AI 与设置', note: 'AI 难度参数与设置项。', cols: ['ID', '名称', '说明'], rows: () => [...AI_LEVELS.map(a => [a.id, a.name, `闪避率 ${a.guard} · 失误率 ${a.drop} · 智能破链 ${a.smart} · 进攻性 ${a.agg}`]), ...SETTINGS.map(s => [s.id, s.label, `对应 CFG.${s.key}`])] },
};
function buildCodex() {
  $('#cxTabs').innerHTML = Object.entries(CODEX).map(([k, v]) => `<button data-cxtab="${k}" aria-selected="${G.cxTab === k}">${v.name}</button>`).join('');
  const t = CODEX[G.cxTab]; $('#cxNote').textContent = t.note;
  if (G.cxTab === 'icons') {
    const nm = id => { for (const c of CHARS) { for (const m of Object.values(c.moves)) if (m.id === id) return `${c.name} · ${m.name}`; if (c.mech.id === id) return `${c.name} · ${c.mech.name}`; }
      const x = [...MECHS, ...GEAR, ...ASSISTS].find(o => o.id === id) || Object.values(COMMON).find(m => m.id === id); return x ? x.name : id === 'SK_BRK' ? '破链' : ''; };
    $('#cxTable').innerHTML = `<tr><td><div class="icgrid">${Object.keys(ICONS).filter(id => !['MECH_DASH', 'MV_YING_BS', 'MECH_THROW', 'MV_SIDE_U', 'MV_SIDE_D', 'MECH_SIDE'].includes(id)).map(id => `<figure>${icSVG(id)}<figcaption>${nm(id)}<br><code>${id}</code></figcaption></figure>`).join('')}</div></td></tr>`;
    return;
  }
  $('#cxTable').innerHTML = `<tr>${t.cols.map(c => `<th>${c}</th>`).join('')}</tr>` + t.rows().map(r => `<tr>${r.map((v, i) => i === 0 ? `<td><code>${icFor(v) ? icSVG(icFor(v)) : ''}${v}</code></td>` : `<td class="${typeof v === 'number' ? 'num' : String(v).length > 14 ? 'w' : ''}">${v}</td>`).join('')}</tr>`).join('');
}
const SET_TABS = [['account', '账户'], ['video', '画面'], ['audio', '声音'], ['controls', '操作']];
let settingsTab = 'video';
function refreshSettingsAccount() {
  $('#setAccountStatus').textContent = ACC.state === 'in' ? ACC.profile?.nickname || '已登录'
    : ACC.state === 'loading' ? '账户连接中…'
    : ACC.state === 'off' || ACC.state === 'err' ? '账户服务暂不可用' : '尚未登录';
}
function buildSettings() {
  const tabs = SET_TABS.filter(([tab]) => !G.paused || tab !== 'account');
  if (!tabs.some(([tab]) => tab === settingsTab)) settingsTab = 'video';
  $('#setTabs').innerHTML = tabs.map(([tab, label]) =>
    `<button type="button" data-settab="${tab}" aria-pressed="${tab === settingsTab}">${label}</button>`).join('');
  const account = settingsTab === 'account';
  $('#setAccount').hidden = !account;
  $('#setReset').hidden = account;
  $('#setReset').disabled = account;
  if (account) refreshSettingsAccount();
  const fields = SETTINGS.filter(s => s.group === settingsTab);
  const row = s => {
    const label = `<label for="${s.id}">${s.label}${s.note ? `<small>${s.note}</small>` : ''}</label>`;
    if (s.range) return `${label}<div class="slider"><input id="${s.id}" type="range" min="0" max="100" data-key="${s.key}" value="${CFG[s.key]}"><output for="${s.id}">${CFG[s.key]}%</output></div>`;
    const idx = s.opts.findIndex(o => o[0] === CFG[s.key]);
    return `${label}<select id="${s.id}" data-key="${s.key}">${s.opts.map((o, i) => `<option value="${i}" ${i === idx ? 'selected' : ''}>${o[1]}</option>`).join('')}</select>`;
  };
  $('#setList').innerHTML = `<div class="set">${fields.map(row).join('')}</div>`;
  $('#PG_SETTINGS .settings-body').scrollTop = 0;
}
const glassApply = () => $('#app').classList.toggle('glass', CFG.GLASS !== false);   // v7.0 琉璃浮层（样式见 css/50-glass.css）
glassApply();
function applySettings() {
  if (settingsTab === 'video') { renderDyn = 1; resizeBattleCanvas(); nextPaint = 0; fxMark(); glassApply(); }
  if (settingsTab === 'audio') { SFX.init(); SFX.volume(); }
  saveSettings();
}

