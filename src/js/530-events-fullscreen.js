/* ---------- 事件绑定 ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  SFX.init(); SFX.play('ui');
  if (b.hasAttribute('data-fs')) { FS.toggle(); return; }
  if (b.dataset.mode) { G.mode = b.dataset.mode; go('PG_SELECT'); }
  else if (b.dataset.go) go(b.dataset.go);
  else if (b.hasAttribute('data-back')) go(G.prev || 'PG_TITLE');
  else if (b.dataset.slot) { if (G.mode === 'online') { if (!mySlots().includes(b.dataset.slot)) return; ROOM.ready[ROOM.host ? 0 : 1] = false; roomSend('sel', { sel: { [b.dataset.slot]: b.dataset.id } }); } G.sel[b.dataset.slot] = b.dataset.id; buildSelect(); requestAnimationFrame(() => { const n = $(`[data-slot="${b.dataset.slot}"][data-id="${b.dataset.id}"]`); n && n.focus({ preventScroll: true }); }); }
  else if (b.dataset.mvtab) { G.mvTab = b.dataset.mvtab; buildMoves(); $(`[data-mvtab="${G.mvTab}"]`).focus(); }
  else if (b.dataset.cxtab) { G.cxTab = b.dataset.cxtab; buildCodex(); $(`[data-cxtab="${G.cxTab}"]`).focus(); }
});
/* ---------- 全屏（只全屏游戏画面 #wrap） ---------- */
const IOS = /iP(hone|od)/.test(navigator.userAgent);
const FS_ENTER = 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', FS_EXIT = 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5';
let toastT = 0;
function toast(msg, ms = 3200) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms); }
const FS = {
  root: $('#wrap'),
  app: () => matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone === true,
  can: () => !!(document.fullscreenEnabled || document.webkitFullscreenEnabled),
  on: () => !!(document.fullscreenElement || document.webkitFullscreenElement),
  enter() {
    const el = this.root, req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!req) return Promise.reject(new Error('unsupported'));
    return Promise.resolve(req.call(el, { navigationUI: 'hide' })).then(() => { try { screen.orientation.lock('landscape').catch(() => {}); } catch (e) {} });
  },
  exit() { const ex = document.exitFullscreen || document.webkitExitFullscreen; return ex ? Promise.resolve(ex.call(document)) : Promise.resolve(); },
  toggle() {
    if (this.on()) { this.exit().catch(() => {}); return; }
    if (!this.can()) { toast(IOS ? 'iPhone 浏览器不支持网页全屏：在 Safari 点「分享 → 添加到主屏幕」，从桌面图标打开就是全屏' : '这个浏览器不允许网页全屏，可以换 Chrome 或 Edge 试试'); return; }
    this.enter().catch(() => toast('全屏被浏览器拦截了，请再点一次，或在新标签页里打开游戏'));
  },
  sync() {
    const on = this.on(), hide = this.app();
    $$('[data-fs]').forEach(b => { b.hidden = hide; b.setAttribute('aria-label', on ? '退出全屏' : '全屏'); const p = b.querySelector('svg path'); if (p) p.setAttribute('d', on ? FS_EXIT : FS_ENTER); const l = b.querySelector('.lbl'); if (l) l.textContent = on ? '退出全屏' : '全屏'; });
  },
};
['fullscreenchange', 'webkitfullscreenchange'].forEach(ev => document.addEventListener(ev, () => FS.sync()));
FS.sync();
function tryFullscreen() {
  if (!TOUCH || FS.app() || FS.on() || !FS.can() || window.self !== window.top) return;
  FS.enter().catch(() => {});
}
$('#selectOutfit').onclick = () => { wardrobeHero = G.sel.p1; go('PG_HEROES'); };
$('#btnSelBack').onclick = () => { if (SEL.step > 0) { selGo(SEL.step - 1); return; } if (G.mode === 'online') { roomLeave(); go('PG_ONLINE'); } else go('PG_TITLE'); };   // v5.1：不在第一步时是「上一步」
$('#selNext').onclick = () => selGo(SEL.step + 1);
$('#selSteps').addEventListener('click', e => { const b = e.target.closest('[data-selstep]'); if (b) selGo(+b.dataset.selstep); });
$('#kitP2').addEventListener('toggle', e => { if (e.target.matches?.('details.sf-more')) SEL.foeKit = e.target.open; }, true);
$('#btnFight').onclick = async () => {
  tryFullscreen();
  if (G.mode === 'online') { roomToggleReady(); return; }
  const sel = G.sel, id = sel.p1;
  if (skinEquipped(id)) {
    const button = $('#btnFight');
    button.disabled = true;
    try {
      await syncInventory();
      if (skinEquipped(id)) await warmPortrait(id).catch(() => {});
    } finally { button.disabled = false; }
    if (G.page !== 'PG_SELECT' || G.sel !== sel || G.sel.p1 !== id) return;
  }
  startMatch({ mode: G.mode, p1: G.sel.p1, p2: G.sel.p2, g1: G.sel.g1, g2: G.sel.g2, a1: G.sel.a1, a2: G.sel.a2, stage: G.sel.stage, dummy: G.sel.dummy, arena: G.sel.arena, ai: G.mode === 'cpu' ? +G.sel.ai : undefined });
};
$('#btnVx').onclick = () => {
  const t = '18530993088';
  const fallback = () => { try { const r = document.createRange(); r.selectNodeContents($('#sponsor .vxn')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); } catch (e) {} toast('已选中微信号，长按或 Ctrl+C 复制：' + t); };
  try { navigator.clipboard.writeText(t).then(() => toast('已复制微信号：' + t), fallback); } catch (e) { fallback(); }
};
$('#btnResume').onclick = () => resume();
$('#btnRestart').onclick = () => startMatch(G.lastOpts);
$('#btnQuit').onclick = () => { G.running = false; if (G.lastOpts?.story && ST.ch >= 0) { G.paused = false; storyClose(); return; } startDemo(); go(G.lastOpts?.ev ? 'PG_EVENT' : 'PG_TITLE'); };   // 剧情战里退出：回剧情章节页
$('#btnToTitle').onclick = () => { if (G.lastOpts?.story && G.mode === 'cpu' && ST.ch >= 0) { startDemo(); storyClose(); return; } if (G.mode === 'online') { roomLeave(); startDemo(); go('PG_ONLINE'); return; } startDemo(); go(G.lastOpts?.ev ? 'PG_EVENT' : 'PG_TITLE'); };
$('#btnReselect').onclick = () => { startDemo(); go('PG_SELECT'); };
$('#btnRematch').onclick = () => { if (G.lastOpts?.story && G.mode === 'cpu' && ST.ch >= 0) { stRetry(); return; } if (G.mode === 'online') { if (ROOM.ch) roomPresence(); if (!ROOM.peer) { toast('对手已经离开房间'); return; } ROOM.launch = null; roomSend('again'); startDemo(); G.mode = 'online'; go('PG_SELECT'); return; } startMatch(G.lastOpts); };
$('#tPause').onclick = () => pause(true);
$('#setTabs').addEventListener('click', e => {
  const b = e.target.closest('[data-settab]');
  if (!b) return;
  if (b.dataset.settab === settingsTab) return;
  const order = SET_TABS.map(([t]) => t), dir = order.indexOf(b.dataset.settab) > order.indexOf(settingsTab) ? 1 : -1;
  fxSwap($('#PG_SETTINGS .settings-body'), () => { settingsTab = b.dataset.settab; buildSettings(); }, dir);   // v5.1
  $('#setTabs [aria-pressed=true]').focus({ preventScroll: true });
});
$('#setReset').onclick = () => {
  for (const s of SETTINGS) if (s.group === settingsTab) CFG[s.key] = DEFAULTS[s.key];
  applySettings();
  buildSettings();
};
$('#setList').addEventListener('input', e => {
  if (e.target.id !== 'SET_VOLUME') return;
  CFG.SFX_VOLUME = e.target.valueAsNumber;
  e.target.nextElementSibling.value = `${CFG.SFX_VOLUME}%`;
  SFX.init();
  SFX.volume();
});
$('#setList').addEventListener('change', e => {
  const s = SETTINGS.find(x => x.key === e.target.dataset.key);
  if (!s) return;
  if (!s.range) CFG[s.key] = s.opts[+e.target.value][0];
  applySettings();
  if (s.key === 'UI_FX') fxSwap($('#PG_SETTINGS .settings-body'), () => {}, 1);   // v5.1：换了过渡当场演示一遍
});
function pause(manual) { if (!G.running || G.paused) return; if (G.mode === 'online') { if (manual && LS.on) lsAskQuit(); return; } G.paused = true; go('PG_PAUSE'); render(); }   // 暂停时重画一帧：去掉中间的大横幅
function resume() { G.paused = false; go('PG_BATTLE'); }
const GAME_CODES = new Set(Object.values(KEYMAP).flatMap(m => Object.values(m).flat()));
const LIGHT_KEY_PID = new Map(Object.entries(KEYMAP).flatMap(([pid, map]) => map.l.map(code => [code, pid])));
addEventListener('keydown', e => {
  if (e.target.closest?.('input,textarea') && !(G.page === 'PG_SETTINGS' && e.code === 'Escape')) return;
  if (document.querySelector('dialog[open]')) return;   // 弹窗（立绘包演示、立绘预览）自己处理 Esc，别连底下的页面一起退掉
  SFX.init();
  if (e.code === 'KeyF' && !e.repeat && !e.ctrlKey && !e.metaKey) { e.preventDefault(); FS.toggle(); return; }
  if (G.page === 'PG_BATTLE') {
    if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); pause(true); return; }
    if (!GAME_CODES.has(e.code)) return;
    e.preventDefault();
    if (!e.repeat) {
      const pid = LIGHT_KEY_PID.get(e.code);
      if (pid) {
        if (!Input.held.has(e.code)) Input.tapLight(pid);
      } else Input.taps.add(e.code);
      Input.at[e.code] = ++Input.n;
    }
    Input.held.add(e.code); return;
  }
  if (G.page === 'PG_PAUSE' && (e.code === 'Escape' || e.code === 'KeyP')) { e.preventDefault(); resume(); return; }
  if (G.page === 'PG_TITLE' && $('#PG_TITLE').classList.contains('watch')) { e.preventDefault(); titleWatch(false); return; }
  if (e.target.tagName === 'SELECT' && /Arrow(Up|Down)/.test(e.code)) return;
  const page = $('#' + G.page); if (!page) return;
  const items = [...page.querySelectorAll('button,select')].filter(el => el.offsetParent !== null);
  const i = items.indexOf(document.activeElement);
  if (/^(ArrowDown|ArrowRight)$/.test(e.code)) { e.preventDefault(); (items[i + 1] || items[0])?.focus(); }
  else if (/^(ArrowUp|ArrowLeft)$/.test(e.code)) { e.preventDefault(); (items[i - 1] || items[items.length - 1])?.focus(); }
  else if (e.code === 'KeyJ') document.activeElement?.click?.();
  else if (e.code === 'Escape') (page.querySelector('[data-back]') || page.querySelector('[data-go="PG_TITLE"]') || page.querySelector('#btnSelBack, #onBack, #accBack, #shopBack, #tGBack'))?.click();
});
addEventListener('keyup', e => Input.held.delete(e.code));
addEventListener('contextmenu', e => { if (!(e.target.closest && e.target.closest('input,textarea'))) e.preventDefault(); });
addEventListener('blur', () => { Input.clear(); pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { Input.clear(); pause(); } });
$$('#touch button').forEach(b => {
  const k = b.dataset.k;
  b.addEventListener('pointerdown', e => {
    e.preventDefault(); SFX.init(); buzz(5); Input.touchHeld[k] = true;
    if (k === 'l') Input.tapLight('P1'); else Input.touchTaps.add(k);
    b.classList.add('on');
    try { b.setPointerCapture(e.pointerId); } catch (_) {}
  });
  const up = () => { Input.touchHeld[k] = false; b.classList.remove('on'); };
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => b.addEventListener(t, up));
});
