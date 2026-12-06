/* ---------- 标题页 ---------- */
const TT = { spot: 0, pose: 0, lore: 0, broken: new Set(), timers: {}, idle: 0, tick: 0, split: 0 };
const SPOT_POSES = [['guard', ''], ['punch', 'L'], ['kick', 'H'], ['palm', 'S'], ['lunge', 'FS'], ['upper', 'FIN'], ['win', '']];
function buildTitle() { titleWatch(false); titleSpot(); titleDaily(); titleRec(); titleEv(); applyTheme(); $('#tShards .sh-ev').hidden = !ruleFlag('event'); $('#tDaily').hidden = !ruleFlag('daily'); titleStory(); titleGroupApply(); mailWelcome(); mailBadge(); mailFetch(); notesPopup(); }
function titleEv() {
  const n = evNext();
  $('#tEvSub').textContent = `活动 · ★ ${evStars()}/${EVT_NODES.length * 3} · ${n < 0 ? '七链已断' : EVT_NODES[n].name.split(' · ')[0]}`;
}
/* 角色色 / 配色拿来当字：在深色面板（#1a1614）上不到 4.5:1 就一点点往白里调，够了就停；只管界面文字，对战画面照旧 */
function inkC(hex) {
  const memo = inkC.memo || (inkC.memo = {});
  if (memo[hex]) return memo[hex];
  const ch = h => [0, 2, 4].map(i => parseInt(h.slice(1).slice(i, i + 2), 16));
  const lum = c => c.map(x => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }).reduce((a, x, i) => a + x * [.2126, .7152, .0722][i], 0);
  const c = ch(hex), bg = lum(ch('#1a1614')) + .05;
  let out = hex;
  if (c.every(x => x >= 0)) for (let p = 0; p <= .7; p += .05) {
    const m = c.map(x => Math.round(x + (255 - x) * p));
    if ((lum(m) + .05) / bg >= 4.5) { out = p ? `rgb(${m.join(',')})` : hex; break; }
  }
  return memo[hex] = out;
}
function titleLore(text) {
  const el = $('#tLore'); if (!el) return;
  el.classList.add('fade');
  setTimeout(() => { el.textContent = text ?? LORE_LINES[TT.lore = (TT.lore + 1) % LORE_LINES.length]; el.classList.remove('fade'); }, 260);
}
function titleSpot() {
  const ch = CHARS[TT.spot], lw = WORLD.chars[ch.id], [pose, mk] = SPOT_POSES[TT.pose % SPOT_POSES.length], mv = mk && ch.moves[mk];
  $('#tSpot').innerHTML = `<canvas id="tSpotCv" title="点一下换个架势"></canvas><div class="sp-i"><b style="color:${inkC(ch.color)}">${chName(ch)}</b><span>${ch.title} · ${NJ_EL[ch.id].k}相 · ${lw.side}</span><q>${lw.quote}</q><small>${mv ? `${icSVG(mv.id)}${MOVE_INPUT[mk]} · ${mv.name}` : pose === 'win' ? '胜姿' : `${ch.role.split('：')[0]} · 点人物换架势`}</small></div><div class="sp-b"><button type="button" data-spot="-1" aria-label="上一位">◀</button><button type="button" data-spot="1" aria-label="下一位">▶</button><button type="button" data-spotgo="dossier">档案</button><button type="button" class="hot" data-spotgo="fight">出战</button></div>`;
  requestAnimationFrame(() => spotDraw($('#tSpotCv'), ch, pose));
}
function titleDaily() {
  const d = dailyOf(), a = CHAR[d.p1], b = CHAR[d.opp], st = STAGES.find(s => s.id === d.stage), done = dailyDone(), k = streakNow();
  $('#tDaily').innerHTML = `<h4>今日试炼<span>${done ? '✓ 今天已完成' : k ? `已连续 ${k} 天` : '每天刷新'}</span></h4><p>用 <b style="color:${inkC(a.color)}">${a.name}</b> 在「${st.name}」击败${AI_LEVELS[d.ai].name}难度的 <b style="color:${inkC(b.color)}">${b.name}</b></p><p class="g">目标：${goalText(d.goals[1])}</p><button type="button" class="t-go" data-daily>${done ? '再打一次' : '挑战 · 链印 +2'}</button>`;
}
function titleRec() {
  const s = REC.stats, ca = cloudAch(), list = ACH.filter(a => !a.retired), got = list.filter(a => REC.ach[a.id] || ca[a.id]).length, seals = evSeals();
  $('#tRec').innerHTML = `<div class="rs"><span><b>${s.wins}</b>胜 / ${s.games} 场</span><span><b>${s.maxHits}</b>最高连段</span><span><b>${got}</b>/${list.length} 成就</span><span><b>${seals}</b>链印</span></div><div class="themes" role="group" aria-label="标题页配色">${THEMES.map(t => `<button type="button" data-theme="${t.id}" style="--c:${t.c}" aria-pressed="${EVT.theme === t.id}"${seals < t.need ? ' aria-disabled="true"' : ''} title="${t.name}${seals < t.need ? ` · 链印 ${t.need} 解锁` : ''}" aria-label="配色 ${t.name}"></button>`).join('')}</div>`;
}
function titleChain() {
  $('#tChain').innerHTML = CHARS.slice(0, 7).map((ch, i) => {
    const cx = 52 + i * 96, big = i % 2 === 0, w = 112, h = big ? 46 : 20, x0 = cx - w / 2, x1 = cx + w / 2, y0 = 40 - h / 2, y1 = 40 + h / 2, r = h / 2;
    return `<g class="lk${big ? '' : ' thin'}" data-lk="${i}" style="--c:${ch.color}"><title>${NJ_EL[ch.id].k}相之链 · ${ch.name}</title><rect x="${x0}" y="${y0 - 10}" width="${w}" height="${h + 20}"/><path class="hl" d="M${cx} ${y0}H${x0 + r}A${r} ${r} 0 0 0 ${x0 + r} ${y1}H${cx}"/><path class="hr" d="M${cx} ${y0}H${x1 - r}A${r} ${r} 0 0 1 ${x1 - r} ${y1}H${cx}"/></g>`;
  }).join('');
}
function linkMend(i) { clearTimeout(TT.timers[i]); TT.broken.delete(i); const g = $(`#tChain [data-lk="${i}"]`); if (g) g.classList.remove('cut'); }
/* 裂纹：从一点放射出几条折线，外加几段蛛网环 */
function crackPaths(x, y, n, len, seed, rings = 0) {
  const r = mulberry32(seed), out = [], ends = [];
  for (let i = 0; i < n; i++) {
    let a = (i / n) * Math.PI * 2 + (r() - .5) * .6, px = x, py = y, d = `M${px | 0} ${py | 0}`; const pts = [];
    const segs = 3 + Math.floor(r() * 4), L = len * (.45 + r() * .85);
    for (let k = 0; k < segs; k++) { a += (r() - .5) * .7; const l = L / segs * (.6 + r() * .8); px += Math.cos(a) * l; py += Math.sin(a) * l; d += `L${px | 0} ${py | 0}`; pts.push([px, py]); }
    out.push(d); ends.push(pts);
  }
  for (let q = 1; q <= rings; q++) for (let i = 0; i < n; i++) {
    if (r() < .35) continue;
    const A = ends[i][Math.min(q, ends[i].length - 1)], B = ends[(i + 1) % n][Math.min(q, ends[(i + 1) % n].length - 1)];
    out.push(`M${A[0] | 0} ${A[1] | 0}L${((A[0] + B[0]) / 2 + (r() - .5) * 18) | 0} ${((A[1] + B[1]) / 2 + (r() - .5) * 18) | 0}L${B[0] | 0} ${B[1] | 0}`);
  }
  return out;
}
function crackAt(x, y) {
  const svg = $('#tCrack'); if (!svg) return;
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.setAttribute('class', 'ck');
  g.innerHTML = crackPaths(x, y, 7, 150, (Math.random() * 2 ** 31) | 0, 1).map(d => `<path pathLength="1" d="${d}"/>`).join('') + `<circle cx="${x | 0}" cy="${y | 0}" r="2"/>`;
  svg.appendChild(g); setTimeout(() => g.remove(), 2300);
  const all = svg.querySelectorAll('.ck'); if (all.length > 5) all[0].remove();
}
function titleWatch(on) {
  const pg = $('#PG_TITLE'); if (!pg) return;
  pg.classList.toggle('watch', !!on);
  if (on && G.f.length === 2) $('#tWatchHint').textContent = `观战：${G.f[0].ch.name} 对 ${G.f[1].ch.name}（${(STAGES.find(s => s.id === G.stage) || {}).name || ''}）· 点任意处或按任意键返回`;
}
function titleTick() {
  if (G.page !== 'PG_TITLE' || document.hidden || $('#PG_TITLE').classList.contains('watch')) return;
  TT.tick++; titleLore();
  const sp = $('#tSpot');
  if (TT.tick % 2 === 0 && Date.now() - TT.idle > 15000 && !sp.matches(':hover') && !sp.contains(document.activeElement)) { TT.spot = (TT.spot + 1) % CHARS.length; TT.pose = 0; titleSpot(); }
}
$('#tChain').addEventListener('click', e => {
  const g = e.target.closest('[data-lk]'); if (!g) return;
  const i = +g.dataset.lk; SFX.init();
  if (TT.broken.has(i)) return;
  TT.broken.add(i); g.classList.add('cut'); SFX.play('break');
  const ch = CHARS[i]; TT.spot = i; TT.pose = 0; TT.idle = Date.now(); titleSpot();
  titleLore(`${NJ_EL[ch.id].k}相之链断开——${ch.name}：「${WORLD.chars[ch.id].quote}」`);
  clearTimeout(TT.timers[i]); TT.timers[i] = setTimeout(() => linkMend(i), 7000);
  if (TT.broken.size === 7) {
    EVT.breaks++; evtSave(); SFX.play('finish');
    const pg = $('#PG_TITLE'), chain = $('#tChain');
    pg.classList.remove('flash'); void pg.offsetWidth; pg.classList.add('flash'); chain.classList.add('all');
    titleLore(`七链尽断，天枢显形了一瞬（第 ${EVT.breaks} 次）。想知道链的尽头锁着什么，去「裂链之夜」。`);
    setTimeout(() => { pg.classList.remove('flash'); chain.classList.remove('all'); for (let k = 0; k < 7; k++) linkMend(k); }, 1700);
  }
});
$('#tLogo').addEventListener('click', () => {
  const h = $('#tLogo'), b = h.getBoundingClientRect(), p = $('#PG_TITLE').getBoundingClientRect();
  SFX.init(); SFX.play('swing'); h.classList.add('split'); clearTimeout(TT.split); TT.split = setTimeout(() => h.classList.remove('split'), 900);
  crackAt((b.left + b.width * .28 - p.left) / p.width * W, (b.top + b.height * .5 - p.top) / p.height * H);
});
$('#tLore').addEventListener('click', () => titleLore());
$('#tSpot').addEventListener('click', e => { if (e.target.id !== 'tSpotCv') return; SFX.init(); SFX.play('swing'); TT.pose++; TT.idle = Date.now(); titleSpot(); });
$('#PG_TITLE').addEventListener('pointerdown', e => {
  const pg = e.currentTarget; TT.idle = e.target.closest?.('.t-side') ? Date.now() : TT.idle;
  if (e.target !== pg) return;
  if (pg.classList.contains('watch')) { titleWatch(false); return; }
  const b = pg.getBoundingClientRect();
  crackAt((e.clientX - b.left) / b.width * W, (e.clientY - b.top) / b.height * H); SFX.init(); SFX.play('hit');
});

