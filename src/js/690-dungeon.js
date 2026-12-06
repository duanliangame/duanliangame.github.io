/* ---------- 副本：房间按顺序打，地图上一根链，打过的链环涂红 ---------- */
const DUN_NUM = '壹贰叁肆伍陆柒';
const DUN_TAG = { foe: '链影', trial: '试炼', relic: '遗物', boss: '首领' };
const dunTag = r => r.elite ? '精英' : DUN_TAG[r.k];
const dunTitle = r => r.k === 'relic' ? r.name : r.k === 'boss' ? `${chName(CHAR[r.p2])} · ${CHAR[r.p2].title}` : `链影 · ${chName(CHAR[r.p2])}`;
const gearOf = id => GEAR.find(g => g.id === id);
function dunMeta(r) {
  const a = [r.k === 'boss' ? `先赢 ${CFG.ROUNDS_TO_WIN} 回合` : '一回合定胜负', `电脑${AI_LEVELS[r.ai].name}`];
  if (r.goal) a.unshift('达成目标就算过');
  if (r.arena === 'AR_GRAND') a.push('大决斗场');
  if (r.g2 && r.g2 !== 'GR_NONE') a.push(`对手带着「${gearOf(r.g2).name}」`);
  if (r.a2) a.push(`对手的外援：${ASSISTS.find(x => x.id === r.a2).name}`);
  return a.join(' · ');
}
function stRunSave() { STS.run = { ch: STORY[ST.ch].id, room: ST.room, relic: ST.relic, skip: ST.skip }; stSave(); }
function stDun(b) {
  ST.dun = b.dun;
  if (ST.room >= b.dun.rooms.length) return stNext();
  stRunSave(); stDunShow();
}
function stDunShow() {
  const d = ST.dun, c = STORY[ST.ch], r = d.rooms[ST.room], D = stL('#stDun');
  ST.mode = 'dun'; $('#storyLayer').className = 'st-dark st-dun';
  D.style.setProperty('--bg', c.poster ? `url('${storySrc(c.poster + '.jpg')}')` : 'none');
  D.hidden = false;
  D.querySelector('#dunCh').textContent = c.name;
  D.querySelector('#dunName').textContent = `副本 · ${d.name}`;
  const g = ST.relic && gearOf(ST.relic);
  D.querySelector('#dunRelic').textContent = g ? `已带上「${g.name}」` : '';
  D.querySelector('#dunPath').innerHTML = d.rooms.map((x, i) => {
    const st = i < ST.room ? 'done' : i === ST.room ? 'now' : '';
    return `<li class="${st}${x.k === 'boss' ? ' boss' : ''}"${i === ST.room ? ' aria-current="step"' : ''}><i>${DUN_NUM[i]}</i><span>${dunTag(x)}</span><em>${i < ST.room ? '已过' : i === ST.room ? '当前' : ''}</em></li>`;
  }).join('');
  const R = D.querySelector('#dunRoom');
  if (r.k === 'relic') {
    R.style.setProperty('--c', 'var(--bone)');
    R.innerHTML = `<div class="dr-txt"><em>${dunTag(r)}</em><b>${r.name}</b><p>${r.intro}</p><p class="dr-meta">选一件带上：这一章后面的战斗都生效。</p><div class="dr-pick">${r.pick.map(id => { const x = gearOf(id); return `<button type="button" class="btn" data-relic="${id}"><b>带上「${x.name}」</b><small>${x.desc}</small></button>`; }).join('')}</div></div>`;
  } else {
    const ch = CHAR[r.p2];
    R.style.setProperty('--c', ch.color);
    R.innerHTML = `<canvas class="dr-face" aria-hidden="true"></canvas><div class="dr-txt"><em>${dunTag(r)}</em><b>${dunTitle(r)}</b><p>${r.intro || ''}</p>${r.goal ? `<p class="dr-goal">目标：${goalText(r.goal)}</p>` : ''}<p class="dr-meta">${dunMeta(r)}</p><button type="button" class="btn primary" data-dungo>${r.k === 'boss' ? '挑战首领' : '开战'}</button></div>`;
    portrait(R.querySelector('canvas'), ch);
  }
  const btn = R.querySelector('button'); if (btn) btn.focus({ preventScroll: true });
}
function stRelic(id) {
  if (!gearOf(id) || ST.dun.rooms[ST.room].k !== 'relic') return;
  ST.relic = id; toast(`带上了「${gearOf(id).name}」`);
  ST.room++; stRunSave(); stDunShow();
}
function stRoomGo() {
  const c = STORY[ST.ch], d = ST.dun, r = d.rooms[ST.room], boss = r.k === 'boss';
  stL('#stDun').hidden = true;
  stFight({ fight: { p1: r.p1 || d.p1, p2: r.p2, stage: r.stage || c.stage, ai: r.ai, g2: r.g2, a2: r.a2, arena: r.arena, rounds: boss ? undefined : 1, name: `${c.name} · ${boss ? chName(CHAR[r.p2]) : dunTitle(r)}` }, pre: r.pre }, r);
}
/* 打过一间：小房间回地图；首领说完收尾，副本结束往下走 */
function stRoomPass(flawless) {
  const r = ST.dun.rooms[ST.room], boss = r.k === 'boss';
  ST.losses = 0; stObj(null);
  if (boss) ST.flaw = !!flawless;
  setTimeout(() => {
    G.banner = null;
    if (boss) { stLayer(true); stSay(r.post, stDunEnd); return; }
    ST.room++; stRunSave();
    startDemo(); go('PG_STORY'); stLayer(true); stHideAll(); stDunShow();
  }, 900);
}
function stDunEnd() { ST.room = ST.dun.rooms.length; stNext(); }
/* 试炼目标：对战中实时显示进度，达成当场结束这一间 */
let stObjT = 0;
const GOAL_NOW = { hits: s => s.maxHits || 0, chai: s => s.breaks || 0, evade: s => s.parries || 0, fin: s => s.fins || 0, burn: s => s.burns || 0, throw: s => s.throws || 0 };
function goalProg(g, s) {
  if (g[0] === 'noAssist') return s.assists ? '已经叫过外援' : '没叫外援';
  if (g[0] === 'lv') return `现在：${DROP_LEVELS[Math.min(s.maxLv || 0, DROP_LEVELS.length - 1)].name}`;
  const f = GOAL_NOW[g[0]]; return f ? `${Math.min(f(s), g[1])} / ${g[1]}` : '';
}
function stObj(goal) {
  clearInterval(stObjT); const el = $('#stObj'); el.hidden = !goal; el.classList.remove('ok'); el._h = ''; if (!goal) return;
  const tick = () => {
    const me = G.f[0]; if (!me || !G.lastOpts || G.lastOpts.room === undefined) return;
    const ok = GOALS[goal[0]].ok({ win: false, st: me.stats, opWins: G.f[1].wins }, goal[1]);
    const h = `<em>试炼</em><span>${goalText(goal)}</span><b>${ok ? '达成' : goalProg(goal, me.stats)}</b>`;
    if (el._h !== h) { el.innerHTML = h; el._h = h; }   // 只在进度变了才改，读屏不会每 0.2 秒念一遍
    el.classList.toggle('ok', ok);
    if (ok && G.running && !G.paused && G.page === 'PG_BATTLE') stTrialDone(goal);
  };
  tick(); stObjT = setInterval(tick, 200);
}
function stTrialDone(goal) {
  clearInterval(stObjT); G.running = false;   // 不进结算、不记战绩：试炼只是这一间的关卡
  banner('试炼达成', goalText(goal), '#7fe0a8', 60);
  stRoomPass(false);
}
/* 剧情战：开局后先停住说完开场白，再开打；赢了说完收尾再往下走，输了由结算页接手 */
function stFight(b, room) {
  const f = b.fight, c = STORY[ST.ch];
  ST.mode = 'fight';
  startMatch({ mode: 'cpu', p1: f.p1, p2: f.p2, stage: f.stage, ai: f.ai, g1: ST.relic || 'GR_NONE', g2: f.g2 || 'GR_NONE', a1: G.sel.a1 || 'AS_ARCHER', a2: f.a2 || 'AS_ARCHER', arena: f.arena, roundsToWin: f.rounds, story: c.id, room: room ? ST.room : undefined, evName: f.name || c.name });
  stObj(room && room.goal);
  G.paused = true; ST.banner = G.banner; G.banner = null;   // 说开场白时先收起「第 1 回合」，开打再亮
  if (ST.retry || !b.pre) { ST.retry = false; stFightGo(); return; }
  stSay(b.pre, stFightGo);
}
function stFightGo() { stLayer(false); if (ST.banner) { G.banner = ST.banner; ST.banner = null; } G.paused = false; }
/* endMatch 里调用：剧情战返回 'win' / 'lose'，别的对战返回 '' */
function storyAfterMatch(w) {
  const o = G.lastOpts; if (!o || !o.story || G.mode !== 'cpu' || ST.ch < 0 || STORY[ST.ch].id !== o.story) return '';
  stObj(null);
  const b = STORY[ST.ch].beats[ST.beat], won = !!w && w === G.f[0];
  if (b && b.dun && o.room === ST.room) {
    const r = ST.dun.rooms[ST.room], ok = r.goal ? !!GOALS[r.goal[0]].ok({ win: won, st: G.f[0].stats, opWins: G.f[1].wins }, r.goal[1]) : won;
    ST.failWon = won && !ok;
    if (ok) { stRoomPass(won && G.f[1].wins === 0); return 'win'; }
    ST.losses++; return 'lose';
  }
  if (won) {
    ST.losses = 0;
    setTimeout(() => { G.banner = null; stLayer(true); stSay(b.post, stNext); }, 900);
    return 'win';
  }
  ST.losses++;
  return 'lose';
}
function stRetry() {
  const b = STORY[ST.ch].beats[ST.beat];
  ST.retry = true;
  if (b && b.dun) { stLayer(true); stRoomGo(); return; }   // 副本里再战：直接重打这一间
  ST.beat--; stLayer(true); stNext();
}
function stSkipFight() {
  const b = STORY[ST.ch].beats[ST.beat];
  startDemo(); go('PG_STORY'); stLayer(true); stHideAll(); stObj(null);
  if (b.dun) {
    const r = ST.dun.rooms[ST.room]; ST.skip = true; ST.losses = 0;
    if (r.k === 'boss') { stSay(r.post, stDunEnd, true); return; }
    ST.room++; stRunSave(); stDunShow(); return;
  }
  stSay(b.post, stNext, true);
}
/* 剧情战输了：结算页上说明，连输两场以后可以跳过 */
function stLoseUI() {
  const c = STORY[ST.ch], b = c.beats[ST.beat], r = b && b.dun ? ST.dun.rooms[ST.room] : null;
  const what = r && r.k !== 'boss' ? '这一间' : '这一战';
  const why = r && r.goal ? `试炼目标「${goalText(r.goal)}」没达成${ST.failWon ? '——赢了也不算' : ''}。` : '没赢下来。';
  const can = ST.losses >= 2;
  $('#resEvent').innerHTML = `<div class="evres"><h3>剧情 · ${c.name}${r ? ' · ' + dunTitle(r) : ''}</h3><p>${why}点「再战」重打${what}${can ? `；也可以跳过${what}，直接往下走${r ? '（这一章就拿不到「一间不跳」那颗星）' : ''}` : ''}。</p>${can ? `<div class="actions" style="justify-content:flex-start"><button class="btn" data-stskip>跳过${what}</button></div>` : ''}</div>`;
}
$('#resEvent').addEventListener('click', e => { if (e.target.closest('[data-stskip]')) stSkipFight(); });
/* 终章尾钩（v5.3 起由影片收尾，留着兼容）：极暗处，一只眼睛睁开 */
function stEye() {
  ST.mode = 'eye'; $('#storyLayer').className = 'st-dark';
  const E = stL('#stEye'); E.hidden = false; E.classList.remove('open'); void E.offsetWidth; E.classList.add('open');
}
function stChapterDone() {
  const c = STORY[ST.ch], fresh = !STS.done[c.id], d = stDunOf(c);
  STS.done[c.id] = true;
  let stars = '';
  if (d) {
    const old = (STS.stars[c.id] || [0, 0, 0]).map(v => v ? 1 : 0), now = [1, ST.skip ? 0 : 1, ST.flaw ? 1 : 0];
    const best = old.map((v, i) => v || now[i] ? 1 : 0), gain = best.filter(Boolean).length - old.filter(Boolean).length;
    STS.stars[c.id] = best;
    stars = `这一次：${STAR_NAMES.map((n, i) => `${now[i] ? '★' : '☆'} ${n}`).join('　')}${gain ? `<br>新得 ${gain} 颗星，链印 +${gain}` : ''}`;
  }
  if (STS.run && STS.run.ch === c.id) STS.run = null;
  stSave();
  if (fresh && c.mail) mailAddLocal({ id: 'story-' + c.id, from: c.mail.from, title: c.mail.title, body: c.mail.body, gift: c.mail.seals ? { seals: c.mail.seals } : null });
  startDemo(); go('PG_STORY');
  const L = $('#storyLayer'), E = stL('#stEnd'), nx = STORY[ST.ch + 1];
  stLayer(true); L.className = 'st-dark st-fin'; ST.mode = 'end';   // 章末没有可跳过的东西，收起「跳过」
  E.querySelector('h3').textContent = `${c.name}　完`;
  E.querySelector('p').textContent = fresh && c.mail ? `收到一封信：「${c.mail.title}」${c.mail.from ? '——' + c.mail.from : ''}　在邮箱里领取链印 ×${c.mail.seals}` : ST.ch === STORY.length - 1 ? '卷一 · 裂链　完。链的尽头，锁着什么？' : '';
  const S = E.querySelector('.st-stars'); S.innerHTML = stars; S.hidden = !stars;
  E.querySelector('[data-stnext]').hidden = !nx;
  E.hidden = false;
  mailBadge();
}
function storyClose() { stHideAll(); stObj(null); stLayer(false); ST.mode = ''; ST.ch = -1; if (G.page !== 'PG_STORY') { startDemo(); go('PG_STORY'); } else buildStory(); }
$('#storyLayer').addEventListener('click', e => {
  const t = e.target.closest('button');
  if (t) {
    if (t.id === 'stSkip') stSkip();
    else if (t.id === 'stMute') { const v = stL('#stVid'); v.muted = !v.muted; STS.mute = v.muted; stSave(); stMuteLabel(); }
    else if (t.id === 'stQuit') { if (G.lastOpts?.story && G.page === 'PG_BATTLE') { G.running = false; } storyClose(); }
    else if (t.dataset.stnext !== undefined) { stLayer(false); storyStart(ST.ch + 1); }
    else if (t.dataset.stback !== undefined) storyClose();
    else if (t.dataset.stmail !== undefined) { storyClose(); go('PG_MAIL'); }
    else if (t.dataset.dungo !== undefined) stRoomGo();
    else if (t.dataset.relic) stRelic(t.dataset.relic);
    return;
  }
  stAdvance();
});
addEventListener('keydown', e => {
  if ($('#storyLayer').hidden || e.repeat) return;
  if (ST.mode === 'dun' || ST.mode === 'end') { if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); } return; }   // 副本地图和章末：空格 / 回车直接按当前按钮
  if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); e.stopPropagation(); stAdvance(); }
  else if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); stSkip(); }
}, true);
$('#stList').addEventListener('click', e => { const b = e.target.closest('[data-story]'); if (b && !b.disabled) storyStart(+b.dataset.story); });

