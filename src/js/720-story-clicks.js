/* ---------- 这三页的点击 ---------- */
const refocus = sel => requestAnimationFrame(() => { const n = $(sel); n && n.focus({ preventScroll: true }); });
document.addEventListener('click', e => {
  const t = e.target.closest?.('[data-spot],[data-spotgo],[data-daily],[data-theme],[data-wtab],[data-wchar],[data-wfight],[data-wmoves],[data-wplace],[data-wstage],[data-wevent],[data-wtime],[data-evnode],[data-evpick],[data-evdaily],#tWatch,#evGo');
  if (!t) return;
  const d = t.dataset;
  if (t.tagName !== 'BUTTON') { SFX.init(); SFX.play('ui'); }
  if (d.spot) { TT.spot = (TT.spot + +d.spot + CHARS.length) % CHARS.length; TT.pose = 0; TT.idle = Date.now(); titleSpot(); refocus(`[data-spot="${d.spot}"]`); }
  else if (d.spotgo === 'fight') { G.sel.p1 = CHARS[TT.spot].id; G.mode = 'cpu'; go('PG_SELECT'); }
  else if (d.spotgo === 'dossier') { W8.tab = 'chars'; W8.char = CHARS[TT.spot].id; go('PG_WORLD'); }
  else if (d.daily !== undefined || d.evdaily !== undefined) { const x = dailyOf(); evStart(x, x.p1); }
  else if (d.theme) { setTheme(d.theme); refocus(`[data-theme="${d.theme}"]`); }
  else if (t.id === 'tWatch') titleWatch(true);
  else if (d.wtab) { if (d.wtab !== W8.tab) { const ks = WTABS.map(([k]) => k), dir = ks.indexOf(d.wtab) > ks.indexOf(W8.tab) ? 1 : -1; fxSwap($('#wBody'), () => { W8.tab = d.wtab; buildWorld(); }, dir); } refocus(`[data-wtab="${d.wtab}"]`); }
  else if (d.wchar) { W8.tab = 'chars'; W8.char = d.wchar; buildWorld(); refocus(`[data-wchar="${d.wchar}"]`); }
  else if (d.wfight) { G.sel.p1 = d.wfight; G.mode = 'cpu'; go('PG_SELECT'); }
  else if (d.wmoves) { G.mvTab = d.wmoves; go('PG_MOVES'); }
  else if (d.wplace) { W8.place = d.wplace; buildWorld(); }
  else if (d.wstage) { G.sel.stage = d.wstage; G.mode = 'cpu'; go('PG_SELECT'); }
  else if (d.wevent) { EVT.sel = +d.wevent; go('PG_EVENT'); }
  else if (d.wtime) { W8.open = W8.open === +d.wtime ? -1 : +d.wtime; buildWorld(); refocus(`[data-wtime="${d.wtime}"]`); }
  else if (d.evnode) { if (t.getAttribute('aria-disabled') === 'true') { toast('这道链锁还没松开：先通关上一链'); return; } EVT.sel = +d.evnode; buildEvent(); refocus(`[data-evnode="${d.evnode}"]`); }
  else if (d.evpick) { EVT.pick = d.evpick; buildEvent(); refocus(`[data-evpick="${d.evpick}"]`); }
  else if (t.id === 'evGo') { const n = EVT_NODES[EVT.sel]; if (evOpen(EVT.sel)) evStart(n, CHAR[EVT.pick] ? EVT.pick : G.sel.p1); }
});

evtLoad();
titleChain();
$('#tCrack').innerHTML = crackPaths(705, 300, 11, 430, 20260301, 2).map(d => `<path pathLength="1" d="${d}"/>`).join('');
$('#tLore').textContent = LORE_LINES[0];
TT.spot = Math.floor(Math.random() * CHARS.length);
buildTitle();
setInterval(titleTick, 9000);

accInit();
