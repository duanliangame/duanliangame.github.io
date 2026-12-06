/* ---------- 世界观页 ---------- */
const W8 = { tab: 'intro', char: 'CH_JIN', place: 'STG_01', open: 4 };
const WTABS = [['intro', '天枢'], ['chars', '七相'], ['map', '地图'], ['time', '编年'], ['frag', '残卷']];
function buildWorld() {
  const nf = WORLD.frags.filter((_, i) => evCleared(i)).length;
  $('#wTabs').innerHTML = WTABS.map(([k, n]) => `<button type="button" role="tab" data-wtab="${k}" aria-selected="${W8.tab === k}">${n}${k === 'frag' ? ` ${nf}/${WORLD.frags.length}` : ''}</button>`).join('');
  $('#wBody').innerHTML = { intro: wIntro, chars: wChars, map: wMap, time: wTime, frag: wFrag }[W8.tab]();
  requestAnimationFrame(() => {
    if (W8.tab === 'chars') { $$('#wBody .wroster canvas').forEach((cv, i) => portrait(cv, CHARS[i], false)); spotDraw($('#wDosCv'), CHAR[W8.char], 'win'); }
    const cv = $('#wPlaceCv');
    if (W8.tab === 'map' && cv) { const w = cv.clientWidth || 320, h = cv.clientHeight || 180; cv.width = w * DPR; cv.height = h * DPR; cv.getContext('2d').drawImage(stageThumb(W8.place), 0, 0, w * DPR, h * DPR); }
  });
}
function wIntro() {
  return `<div class="wintro">${WORLD.intro.map(p => `<p>${p}</p>`).join('')}</div>
  <h3>势力</h3><div class="wfac">${WORLD.factions.map(f => `<div style="--fc:${f.c}"><b>${f.name}</b><small>标记：${f.mark}</small>${f.desc}</div>`).join('')}</div>
  <h3>七相与链外</h3><div class="welems">${CHARS.map(c => `<button type="button" data-wchar="${c.id}" style="--c:${c.color}"><i>${NJ_EL[c.id].k}</i>${chName(c)} · ${c.title}</button>`).join('')}</div>`;
}
function wChars() {
  const ch = CHAR[W8.char], lw = WORLD.chars[ch.id];
  return `<div class="wchars"><div class="wroster">${CHARS.map(c => `<button type="button" class="pc" data-wchar="${c.id}" aria-pressed="${c.id === ch.id}" aria-label="${c.name}"><canvas></canvas><b>${c.name}</b></button>`).join('')}</div>
  <div class="wdos" style="--cc:${ch.color}"><canvas id="wDosCv"></canvas><div><h3>${chName(ch)}<small>${ch.title} · ${NJ_EL[ch.id].k}相</small></h3><q>${lw.quote}</q>
  <dl><dt>阵营</dt><dd>${lw.side}</dd><dt>出身</dt><dd>${lw.from}</dd><dt>为何而战</dt><dd>${lw.why}</dd><dt>关系</dt><dd>${lw.ties}</dd><dt>兵器</dt><dd>「${ch.weapon.name}」${ch.weapon.style}</dd><dt>特性</dt><dd>「${ch.mech.name}」${ch.role}</dd></dl>
  <div class="actions" style="justify-content:flex-start;margin-top:.3em"><button type="button" class="btn primary" data-wfight="${ch.id}">以${ch.name}出战</button><button type="button" class="btn" data-wmoves="${ch.id}">招式表</button></div></div></div></div>`;
}
function wMap() {
  const by = Object.fromEntries(WORLD.places.map(p => [p.id, p])), route = EVT_NODES.slice(0, 6).map(n => by[n.stage]);
  const st = STAGES.find(s => s.id === W8.place), pl = by[W8.place], evI = EVT_NODES.findIndex(n => n.stage === W8.place && !(n.id === 'EV7' && !evCleared(5)));
  const TS = { x: 560, y: 190 }, tsOn = evCleared(5);
  const svg = `<svg viewBox="0 0 1000 540" role="group" aria-label="缚州地图：点地点看介绍">
    <path class="river" d="M250 112C300 190 340 230 360 300S420 420 500 455S640 520 720 540"/><text class="lbl" x="372" y="392">寒江</text>
    <path class="mt" d="M690 118l40-58 30 38 25-33 48 53M150 150l40-55 35 45 30-40 42 50M560 525l30-40 25 30 30-35 40 45"/>
    ${route.map((p, i) => i ? `<path class="route${evCleared(i - 1) ? ' on' : ''}" d="M${route[i - 1].x} ${route[i - 1].y}L${p.x} ${p.y}"/>` : '').join('')}
    <path class="route${tsOn ? ' on' : ''}" d="M${by.STG_06.x} ${by.STG_06.y}Q${TS.x + 160} ${TS.y - 40} ${TS.x} ${TS.y}"/>
    <g class="pl${evCleared(6) ? ' done' : ''}" data-wplace="STG_01"><circle cx="${TS.x}" cy="${TS.y}" r="${tsOn ? 12 : 8}" style="stroke-dasharray:${tsOn ? 0 : '4 4'}"/><text x="${TS.x + 20}" y="${TS.y + 10}">${tsOn ? '天枢' : '天枢（未现）'}</text></g>
    ${WORLD.places.map(p => { const s = STAGES.find(x => x.id === p.id), i = EVT_NODES.findIndex(n => n.stage === p.id); return `<g class="pl${p.id === W8.place ? ' on' : ''}${i >= 0 && evCleared(i) ? ' done' : ''}" data-wplace="${p.id}"><circle cx="${p.x}" cy="${p.y}" r="12"/><text x="${p.x + 20}" y="${p.y + 10}">${s.name}</text></g>`; }).join('')}
  </svg>`;
  return `<div class="wmap">${svg}<div class="wplace"><canvas id="wPlaceCv"></canvas><h3>${st.name}</h3><p class="lk">${pl.lock}${evI >= 0 ? ` · 裂链之夜「${EVT_NODES[evI].name}」` : ''}</p><p>${pl.text}</p><p class="mute">${st.desc}</p>
  <div class="actions" style="justify-content:flex-start"><button type="button" class="btn primary" data-wstage="${st.id}">在${st.name}对战</button>${evI >= 0 ? `<button type="button" class="btn" data-wevent="${evI}">去${EVT_NODES[evI].name.split(' · ')[0]}</button>` : ''}</div></div></div>`;
}
function wTime() {
  return `<div class="wtime">${WORLD.time.map((t, i) => `<button type="button" data-wtime="${i}" aria-expanded="${W8.open === i}"><b>${t.t}</b>${t.h}${W8.open === i ? `<p>${t.d}</p>` : ''}</button>`).join('')}</div>`;
}
function wFrag() {
  return `<p class="mute" style="margin:0 0 .6em">每通关「裂链之夜」的一道链锁，解锁一页残卷。</p><div class="wfrag">${WORLD.frags.map((f, i) => evCleared(i)
    ? `<div><small>残卷 ${i + 1} · ${EVT_NODES[i].name}</small><b>${f.name}</b><p>${f.text}</p></div>`
    : `<div class="lock"><small>残卷 ${i + 1}</small><b>？？？</b><p>通关「${EVT_NODES[i].name}」解锁。</p></div>`).join('')}</div>`;
}

/* ---------- 裂链之夜（活动页） ---------- */
const CN_NUM = '一二三四五六七';
function buildEvent() {
  const seals = evSeals(), max = THEMES[THEMES.length - 1].need, i = clamp(EVT.sel, 0, EVT_NODES.length - 1), n = EVT_NODES[i], open = evOpen(i), s = evNode(i);
  const opp = CHAR[n.opp], st = STAGES.find(x => x.id === n.stage), pick = CHAR[EVT.pick] ? EVT.pick : G.sel.p1, d = dailyOf(), done = dailyDone(), k = streakNow(), next = evNext();
  $('#evBody').innerHTML = `<p class="evintro">天枢开始松动，七道链锁一夜之间同时发烫。从断桥出发，沿着天枢走完七道链锁，看看链的尽头锁着什么。<br><span class="mute">每场三个目标，每达成一个得 1 枚「链印」（不必在同一场全部完成）；赢下一场就能前往下一道链锁，并解锁一页残卷。链印只能靠对战获得，用来解锁标题页配色。进度保存在这台设备上。</span></p>
  <div class="evbar" title="链印"><div class="evfill" style="width:${Math.min(100, seals / max * 100)}%"></div>${THEMES.slice(1).map(t => `<i class="${seals >= t.need ? 'on' : ''}" style="left:${t.need / max * 100}%" title="${t.name} · 链印 ${t.need}"></i>`).join('')}<span>链印 ${seals}</span></div>
  <div class="evgrid"><div class="evpath">${EVT_NODES.map((x, j) => { const stars = evNode(j).goals.filter(Boolean).length; return `<button type="button" class="evn${evCleared(j) ? ' clear' : ''}${j === next ? ' next' : ''}" data-evnode="${j}" aria-pressed="${j === i}"${evOpen(j) ? '' : ' aria-disabled="true"'}><b>${CN_NUM[j]}</b><span>${x.name.split(' · ')[1]}</span><em aria-label="${stars} 星">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</em></button>`; }).join('')}</div>
  <div class="evdet"><header><h3>${n.name}</h3><span>${st.name} · ${AI_LEVELS[n.ai].name}难度${evCleared(i) ? ' · 已通关' : ''}</span></header>
   <div class="evvs"><canvas id="evOppCv"></canvas><div><p class="story">${open ? n.story : '这道链锁还没松开：先通关上一链。'}</p><ul class="goals">${n.goals.map((g, j) => `<li class="${s.goals[j] ? 'ok' : ''}">${goalText(g)}</li>`).join('')}</ul>
   <p class="mute" style="margin:.4em 0 0">对手：${open ? `${chName(opp)} · ${opp.title}` : '？？？'}　道具「${GEAR_BY[n.og].name}」　外援「${AS_BY[n.oa].name}」${evCleared(i) ? `　残卷「${WORLD.frags[i].name}」已解锁` : ''}</p></div></div>
   <div class="evpick"><span>出战角色</span>${CHARS.map(c => `<button type="button" class="chip" data-evpick="${c.id}" aria-pressed="${pick === c.id}">${c.name}</button>`).join('')}</div>
   <div class="actions"><button type="button" class="btn primary" id="evGo"${open ? '' : ' disabled'}>${open ? `出战：${CHAR[pick].name} 对 ${opp.name}` : '先通关上一链'}</button></div></div></div>
  <div class="evlow"><div><h3>今日试炼 <span class="mute">${done ? '✓ 今天已完成' : k ? `已连续 ${k} 天` : '每天零点刷新'}</span></h3><p>用 <b style="color:${inkC(CHAR[d.p1].color)}">${CHAR[d.p1].name}</b> 在「${STAGES.find(x => x.id === d.stage).name}」击败${AI_LEVELS[d.ai].name}难度的 <b style="color:${inkC(CHAR[d.opp].color)}">${CHAR[d.opp].name}</b>，同时达成「${goalText(d.goals[1])}」。完成得 2 枚链印，每天一次；累计完成 ${EVT.daily.total} 次。</p><div class="actions" style="justify-content:flex-start;margin-top:.5em"><button type="button" class="btn" data-evdaily>${done ? '再打一次' : '挑战今日试炼'}</button></div></div>
  <div class="evrew"><h3>链印奖励 · 标题页配色</h3>${THEMES.map(t => `<div class="row" style="--c:${t.c}"><i></i><span>${t.name}</span><small>${t.need ? `链印 ${t.need}` : '默认'}</small>${seals >= t.need ? `<button type="button" class="btn" data-theme="${t.id}" aria-pressed="${EVT.theme === t.id}">${EVT.theme === t.id ? '使用中' : '使用'}</button>` : `<small>还差 ${t.need - seals}</small>`}</div>`).join('')}</div></div>`;
  if (!ruleFlag('daily')) $('#evBody .evlow > div').hidden = true;
  requestAnimationFrame(() => spotDraw($('#evOppCv'), opp, open ? 'guard' : 'idle', !open));
}

