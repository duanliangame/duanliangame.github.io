/* ---------- 虚拟摇杆：八向移动（上下 = 纵深 Z 轴）· 快速拨两下冲刺 / 侧闪 ---------- */
const STK = { id: null, cx: 0, cy: 0 };
const zone = $('#stickZone'), stick = $('#stick');
const tEm = () => parseFloat(getComputedStyle($('#touch')).fontSize) || 11;
function stickHome() { STK.cx = tEm() * 6.2; STK.cy = zone.clientHeight - tEm() * 6.2; stick.style.left = STK.cx + 'px'; stick.style.top = STK.cy + 'px'; }
function stickSet(vx, vy) {
  const R = stick.offsetWidth * .34; stick.style.setProperty('--kx', vx * R + 'px'); stick.style.setProperty('--ky', vy * R + 'px');
  const th = Input.touchHeld, was = { up: th.up, down: th.down, left: th.left, right: th.right };
  // 松开的阈值稍小，拇指在阈值附近轻晃时仍保持原方向。
  th.left = -vx > (was.left ? .24 : .35); th.right = vx > (was.right ? .24 : .35);
  th.up = -vy > (was.up ? .26 : .38); th.down = vy > (was.down ? .26 : .38);
  for (const k of ['left', 'right', 'up', 'down']) if (th[k] && !was[k]) {
    Input.touchTaps.add(k); Input.touchAt[k] = ++Input.n;
  }
  for (const [c, k] of [['u', 'up'], ['d', 'down'], ['l', 'left'], ['r', 'right']]) stick.querySelector('.' + c).classList.toggle('on', !!th[k]);
}
function stickReset() { STK.id = null; stick.classList.remove('on'); if (zone.clientWidth) stickHome(); stickSet(0, 0); }
function stickMove(e) {
  if (e.pointerId !== STK.id) return; e.preventDefault();
  const r = zone.getBoundingClientRect(), R = stick.offsetWidth * .34;
  let vx = (e.clientX - r.left - STK.cx) / R, vy = (e.clientY - r.top - STK.cy) / R;
  const m = Math.hypot(vx, vy); if (m > 1) { vx /= m; vy /= m; }
  stickSet(vx, vy);
}
zone.addEventListener('pointerdown', e => {
  if (STK.id !== null) return; e.preventDefault(); SFX.init();
  STK.id = e.pointerId; try { zone.setPointerCapture(e.pointerId); } catch (_) {}
  const r = zone.getBoundingClientRect(), h = stick.offsetWidth / 2;
  if (CFG.STICK_MODE !== 'fixed') { STK.cx = clamp(e.clientX - r.left, h, Math.max(h, r.width - h)); STK.cy = clamp(e.clientY - r.top, h, Math.max(h, r.height - h)); stick.style.left = STK.cx + 'px'; stick.style.top = STK.cy + 'px'; }
  stick.classList.add('on'); stickMove(e);
});
zone.addEventListener('pointermove', stickMove);
['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => zone.addEventListener(t, e => { if (e.pointerId === STK.id) stickReset(); }));
addEventListener('resize', () => { if (STK.id === null && zone.clientWidth) stickHome(); calcLift(); });
/* 触屏：按键压到地面时把战斗画面上移；角色走到按键后面时按键自动变淡 */
function calcLift() {
  if (!TOUCH) { G.liftT = 0; return; }
  const pr = $('#touch .pad.r').getBoundingClientRect(), ar = $('#app').getBoundingClientRect();
  if (!pr.height || !ar.height) return;
  const top = (pr.top - ar.top) * H / ar.height;
  G.liftT = clamp(gy(CFG.Z_MAX) - top + 24, 0, CFG.TOUCH_LIFT);
}
const DIM_ELS = [...$$('#touch .pad.r button'), stick];
const PADB = Object.fromEntries([...$$('#touch .pad.r button')].map(b => [b.dataset.k, b]));
function padSet(k, id, label, extra = '') {
  const b = PADB[k]; if (!b || b.dataset.ic === id + label) return;
  b.dataset.ic = id + label; b.innerHTML = icSVG(id, { badge: false }) + `<b>${label}</b>` + extra; b.setAttribute('aria-label', label);
}
function padUI(f) {
  const mv = f.ch.moves, inp = f.inp || EMPTY, fwd = f.face > 0 ? inp.held.right : inp.held.left, back = f.face > 0 ? inp.held.left : inp.held.right;
  const up = !!f.ch.jumper && !f.grounded;   // 隼在空中：按钮换成空中招
  const tm = k => mv[altKey(f, k)];   // 澜涨潮 / 衍逆盘：按钮换图标和名字
  const pupCtl = f.ctl === 'pup';   // 傀换手后：按钮换成傀儡招
  if (up) { padSet('l', mv.AL.id, '啄'); padSet('h', mv.AH.id, '下踢'); padSet('s', mv.AS.id, '坠风'); }
  else if (pupCtl) { padSet('l', mv.PL.id, '爪'); padSet('h', mv.PH.id, '扑'); padSet('s', mv.S.id, '特'); }
  else {
    const light = resolveLight(f, lightInput(f, !!fwd, !!back));
    const lightMove = tm(light);
    padSet('l', lightMove.id, f.ch.dual || f.ch.tether || f.ch.scribe ? lightMove.name : '轻');
    if (fwd && canThrow(f)) padSet('h', 'MV_THROW', '投'); else padSet('h', tm('H').id, '重');
    if (back && mv.BS && !(f.pup && pupAlive(f))) padSet('s', tm('BS').id, tm('BS').name); else if (fwd && !(f.pup && !pupAlive(f))) padSet('s', tm('FS').id, tm('FS').name); else if (mv.GRAB && grabReady(f)) padSet('s', mv.GRAB.id, '崩山投'); else padSet('s', tm('S').id, '特');
  }
  padSet('fin', mv.FIN.id, '终结');
  // 按了会被拒绝的情况一律置灰：换手后的特技、弦没箭、傀断线中的唤傀
  const sKey = up ? 'AS' : back && mv.BS && !(f.pup && pupAlive(f)) ? 'BS' : fwd && !(f.pup && !pupAlive(f)) ? 'FS' : mv.GRAB && grabReady(f) ? 'GRAB' : 'S';
  const sOff = pupCtl || (sKey === 'S' && f.ch.stance === 'reload' && f.arrows <= 0 && !(f.zyT > 0)) || (sKey === 'BS' && !!f.pup && f.cutT > 0);
  PADB.s.classList.toggle('off', sOff);
  PADB.s.setAttribute('aria-disabled', String(sOff));
  const cst = brkCost(f); if (f.burnT > 0) padSet('brk', 'MECH_BURN', `燃链 ${Math.ceil(f.burnT / 60)}`); else if (!f.chainedBy && !f.chain && f.brk >= cst) padSet('brk', 'MECH_BURN', '燃链'); else padSet('brk', 'SK_BRK', f.chainedBy ? '拆招' : '破链'); padSet('ast', f.assist, AS_BY[f.assist].name, '<i></i>');
  const ast = PADB.ast, brk = PADB.brk, fin = PADB.fin, cost = brkCost(f), canFin = !pupCtl && !up && !!(f.chain && f.chain.lv >= CFG.FIN_MIN_LV);
  ast.style.setProperty('--cd', (f.astCD / CFG.ASSIST_CD).toFixed(3)); ast.style.setProperty('--rc', AS_BY[f.assist].col); ast.classList.toggle('rdy', f.astCD <= 0);
  const it = ast.querySelector('i'); if (it) it.textContent = f.astCD > 0 ? Math.ceil(f.astCD / 60) : '';
  brk.style.setProperty('--bk', Math.min(1, f.brk / cost).toFixed(3)); brk.style.setProperty('--rc', f.col); brk.classList.toggle('rdy', f.brk >= (f.chainedBy ? chaiCost(f) : cost)); brk.classList.toggle('hot', !!f.chainedBy && f.brk >= chaiCost(f) && G.frame >= f.chaiLock);
  fin.style.setProperty('--rc', '#e8432b'); fin.classList.toggle('rdy', canFin); fin.classList.toggle('hot', canFin); fin.classList.toggle('off', !canFin); fin.setAttribute('aria-disabled', String(!canFin));
  // 专属键（磐、隼、傀有）；磐不能闪避，「闪」变灰
  const sig = PADB.sig, ev = PADB.ev, guard = !!f.ch.guard, jumper = !!f.ch.jumper, puppeteer = !!f.pup, stance = f.ch.stance && STANCE[f.ch.stance], sigAct = f.ch.sigAct;
  const grabber = !!f.ch.moves.GRAB;
  sig.hidden = !guard && !jumper && !puppeteer && !stance && !sigAct && !grabber;
  if (grabber) { const ok = f.grounded && grabReady(f); padSet('sig', f.ch.moves.GRAB.id, '崩山投'); sig.style.setProperty('--rc', f.col); sig.classList.toggle('off', !ok); sig.classList.toggle('rdy', ok); }
  if (sigAct === 'tide') {
    padSet('sig', f.ch.mech.id, f.tide ? '退潮' : '涨潮'); sig.style.setProperty('--rc', f.tide ? '#8fe6dc' : '#4b63a8');
    sig.classList.toggle('off', f.cd.T > 0); sig.classList.toggle('rdy', !!f.tide);
  }
  if (sigAct === 'ju') {
    const ju = yanJu(f), op = G.f[1 - f.idx], can = !!ju && yanIn(ju, op);
    padSet('sig', f.ch.mech.id, ju ? '收局' : '起局'); sig.style.setProperty('--rc', f.pan ? '#9fc4ff' : '#e3cf8f');
    sig.classList.toggle('off', ju ? !can : f.cd.J > 0); sig.classList.toggle('rdy', can);
  }
  if (sigAct === 'fu') {   // 缚：飞钩 / 拽 / 收链
    const T = f.teth; padSet('sig', f.ch.mech.id, T ? (T.nail ? '收链' : '拽') : '飞钩'); sig.style.setProperty('--rc', '#d0734a');
    sig.classList.toggle('off', !T && f.cd.F > 0); sig.classList.toggle('rdy', !!T);
  }
  if (sigAct === 'zhuan') {   // 篆：落款（写成了字才亮）
    const w = zhuanWord(f.strokes); padSet('sig', f.ch.mech.id, w ? '落款 ' + w : '落款'); sig.style.setProperty('--rc', '#c8322c');
    sig.classList.toggle('off', !f.strokes || f.cd.Z > 0); sig.classList.toggle('rdy', !!w && !(f.cd.Z > 0));
  }
  if (sigAct === 'mark') {
    padSet('sig', f.ch.mech.id, f.mark ? '换位' : '影印'); sig.style.setProperty('--rc', f.col);
    sig.classList.toggle('off', !f.mark && f.cd.M > 0); sig.classList.toggle('rdy', !!f.mark);
  }
  if (stance) {
    padSet('sig', f.ch.mech.id, stance.label); sig.style.setProperty('--rc', f.col);
    sig.classList.toggle('off', !stance.can(f)); sig.classList.toggle('rdy', f.state === 'ST_STANCE' || f.charge > 0);
  }
  if (puppeteer) {
    padSet('sig', f.ch.mech.id, f.cutT > 0 ? '断线' : pupCtl ? '回本体' : '换手'); sig.style.setProperty('--rc', '#d58fc6');
    sig.classList.toggle('off', !pupAlive(f)); sig.classList.toggle('rdy', pupCtl);
  }
  if (guard) { padSet('sig', f.ch.mech.id, f.planted ? '盾在外' : f.gBroken ? '破盾' : '举盾'); sig.style.setProperty('--rc', '#a9bfcc'); sig.classList.toggle('off', f.planted || f.gBroken); sig.classList.toggle('rdy', f.state === 'ST_GUARD'); }
  if (jumper) {
    padSet('sig', f.ch.mech.id, up ? (nearWallDir(f) && !f.wallKicked ? '蹬墙' : '二段') : '跳'); sig.style.setProperty('--rc', '#e9c46a');
    sig.classList.toggle('off', f.wind < CFG.JUMP_COST || (up && f.jumps >= 2 && !nearWallDir(f))); sig.classList.toggle('rdy', up);
  }
  if (ev) {
    const evOff = !!f.ch.noEvade || pupCtl || up || (f.state === 'ST_STANCE' && f.ch.stance === 'charge');   // 换手后、空中、蓄力中都闪不了
    ev.classList.toggle('off', evOff);
    ev.setAttribute('aria-disabled', String(evOff));
    ev.parentNode.classList.toggle('noev', !!f.ch.noEvade);
  }
}
let dimN = 0;
function touchDim() {
  if (!TOUCH || G.page !== 'PG_BATTLE' || G.f.length < 2) return;
  padUI(G.f[LS.on ? LS.me : 0]);
  if (++dimN % 4) return;
  const ar = $('#app').getBoundingClientRect(), k = ar.width / W;
  const fr = fighterRects().map(([x0, y0, x1, y1]) => [ar.left + x0 * k, ar.top + y0 * k, ar.left + x1 * k, ar.top + y1 * k]);
  for (const el of DIM_ELS) { const r = el.getBoundingClientRect(); el.classList.toggle('thru', fr.some(q => q[0] < r.right && q[2] > r.left && q[1] < r.bottom && q[3] > r.top)); }
}

