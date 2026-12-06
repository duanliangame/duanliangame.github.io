/* ============================================================
   v5.1 界面过渡：推进 / 刀光 / 断链（设置 → 画面 → 界面过渡）
   只是界面，不进 simStep、不碰对战状态。系统开了「减少动画」时只淡入淡出。
   换步：先把旧内容拍一份静态副本（canvas 的画面也抄过去）叠在原位，真内容马上换成新的，
   再让副本退场、新内容进场。副本去掉所有 id、不能点（inert），脚本和测试只看得到真内容。
   ============================================================ */
const FX_DUR = { push: 380, blade: 460, chain: 540, fade: 160 };
const fxReduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const fxKind = () => CFG.UI_FX === 'off' ? 'off' : fxReduced() ? 'fade' : FX_DUR[CFG.UI_FX] ? CFG.UI_FX : 'push';
const fxMark = () => { document.documentElement.dataset.uifx = fxKind(); };
fxMark();
try { matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', fxMark); } catch (e) {}
const FX_CLS = ['fx-in', 'fx-enter', 'fx-push', 'fx-blade', 'fx-chain', 'fx-fade', 'fx-back'];
function fxBox(el) { const a = $('#app').getBoundingClientRect(), r = el.getBoundingClientRect(); return { x: r.left - a.left, y: r.top - a.top, w: r.width, h: r.height }; }
function fxLayer(b, cls) {
  const d = document.createElement('div');
  d.className = 'fx-layer ' + cls; d.setAttribute('aria-hidden', 'true'); d.inert = true;
  Object.assign(d.style, { left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px' });
  $('#app').appendChild(d); return d;
}
function fxSnap(el, clip) {   // 静态副本：只留看得见的子元素（备战页一次只显示一步，藏着的几步不用抄），canvas 的画面也抄过去
  const c = el.cloneNode(true);
  const cvs = n => n.tagName === 'CANVAS' ? [n] : n.querySelectorAll('canvas');
  const copy = (a, b) => { const B = cvs(b); cvs(a).forEach((cv, i) => { const d = B[i]; if (!d || !cv.width || !cv.height) return; d.width = cv.width; d.height = cv.height; try { d.getContext('2d').drawImage(cv, 0, 0); } catch (e) {} }); };
  const src = [...el.children], dst = [...c.children];
  src.forEach((k, i) => { if (!dst[i]) return; if (!k.getClientRects().length) dst[i].remove(); else copy(k, dst[i]); });
  c.removeAttribute('id'); c.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
  c.classList.remove(...FX_CLS); c.classList.add('fx-snap');
  const cs = getComputedStyle(el);   // 副本不在原来的父元素里，按父元素写的排版规则（如 .sf-panel>.sf-stage 顶端对齐）要抄过来，不然内容会被拉伸挪位
  Object.assign(c.style, { width: el.offsetWidth + 'px', height: el.offsetHeight + 'px', margin: '0', transition: 'none', alignContent: cs.alignContent, justifyContent: cs.justifyContent, alignItems: cs.alignItems });
  if (clip) c.style.clipPath = clip;
  return c;
}
const FX_CRACK = [[0, 64], [16, 71], [31, 49], [46, 56], [60, 31], [75, 39], [100, 20]];   // 断链：旧内容沿这道裂口断成两截
const fxCrackClip = top => 'polygon(' + (top ? ['0% 0%', '100% 0%', ...FX_CRACK.slice().reverse().map(([x, y]) => `${x}% ${y}%`)] : [...FX_CRACK.map(([x, y]) => `${x}% ${y}%`), '100% 100%', '0% 100%']).join(',') + ')';
const FX_CRACK_SVG = `<svg class="fx-crack" viewBox="0 0 100 100" preserveAspectRatio="none"><polyline pathLength="1" vector-effect="non-scaling-stroke" points="${FX_CRACK.map(p => p.join(',')).join(' ')}"/></svg>`;
const FX_LIVE = new WeakMap();   // host → 收尾函数（连点时先把上一个收掉）
/* host 里的内容要换（mutate 里换），dir = 1 往前、-1 往回。
   旧副本放在 host 的父元素里（同一个滚动区里，跟着滚，底栏 sticky 的按钮照样盖在上面），只占 host 原来那块地方 */
function fxSwap(host, mutate, dir = 1) {
  const kind = fxKind();
  if (host) FX_LIVE.get(host)?.();
  const par = host && host.parentElement;
  if (kind === 'off' || !par || !host.getClientRects().length) { mutate(); return; }
  if (getComputedStyle(par).position === 'static') par.style.position = 'relative';
  const h0 = host.offsetHeight, w0 = host.offsetWidth;
  const ghost = document.createElement('div');
  ghost.className = `fx-ghost fx-out fx-${kind}${dir < 0 ? ' fx-back' : ''}`; ghost.setAttribute('aria-hidden', 'true'); ghost.inert = true;
  Object.assign(ghost.style, { left: host.offsetLeft + 'px', top: host.offsetTop + 'px', width: w0 + 'px', height: h0 + 'px' });
  ghost.style.setProperty('--sk', Math.atan(.25 * w0 / Math.max(1, h0)) + 'rad');
  if (kind === 'chain') { const a = fxSnap(host, fxCrackClip(true)), b = fxSnap(host, fxCrackClip(false)); a.classList.add('fx-a'); b.classList.add('fx-b'); ghost.append(a, b); ghost.insertAdjacentHTML('beforeend', FX_CRACK_SVG); }
  else ghost.append(fxSnap(host));
  if (kind === 'blade') ghost.insertAdjacentHTML('beforeend', '<i class="fx-streak"></i>');
  mutate();
  par.appendChild(ghost);
  const h1 = host.offsetHeight, ease = 'height .34s cubic-bezier(.2,.8,.2,1)';
  host.classList.remove(...FX_CLS); void host.offsetWidth;
  host.classList.add('fx-in', 'fx-' + kind); if (dir < 0) host.classList.add('fx-back');
  if (Math.abs(h1 - h0) > 2 && kind !== 'fade') {   // 高度平滑过渡，旧副本跟着收，不会盖到下面
    host.style.height = h0 + 'px'; void host.offsetWidth;
    host.style.transition = ease; host.style.height = h1 + 'px';
    ghost.style.transition = ease; ghost.style.height = Math.min(h0, h1) + 'px';
  }
  let t = 0;
  const done = () => { clearTimeout(t); ghost.remove(); host.classList.remove(...FX_CLS); host.style.height = host.style.transition = ''; if (FX_LIVE.get(host) === done) FX_LIVE.delete(host); };
  t = setTimeout(done, FX_DUR[kind] + 80); FX_LIVE.set(host, done);
}
/* 整块面板进场（换页时） */
function fxEnter(el, dir = 1) {
  const kind = fxKind(); if (kind === 'off' || !el) return;
  FX_LIVE.get(el)?.();
  const box = fxBox(el);
  el.classList.remove(...FX_CLS); void el.offsetWidth;
  el.classList.add('fx-enter', 'fx-' + kind); if (dir < 0) el.classList.add('fx-back');
  let over = null;
  if (kind === 'blade' || kind === 'chain') {
    over = fxLayer(box, `fx-over fx-${kind}${dir < 0 ? ' fx-back' : ''}`);
    over.style.setProperty('--sk', Math.atan(.25 * box.w / Math.max(1, box.h)) + 'rad');
    over.innerHTML = kind === 'blade' ? '<i class="fx-streak"></i>' : '<i class="fx-links"></i>';
  }
  let t = 0;
  const done = () => { clearTimeout(t); over?.remove(); el.classList.remove(...FX_CLS); if (FX_LIVE.get(el) === done) FX_LIVE.delete(el); };
  t = setTimeout(done, FX_DUR[kind] + 80); FX_LIVE.set(el, done);
}
const FX_PATH = [];   // 走过的面板页：回到其中一页算「往回」
function fxPage(id, from) {
  if (id === from) return;
  let dir = 1;
  if (id === 'PG_TITLE' || id === 'PG_BATTLE') FX_PATH.length = 0;
  else { const k = FX_PATH.indexOf(id); if (k >= 0) { FX_PATH.length = k + 1; dir = -1; } else FX_PATH.push(id); }
  if (id !== 'PG_PAUSE') fxEnter($('#' + id + ' > .panel'), dir);
}
/* 选中的那一项缩小飞进链节摘要（先后关系：上一步的选择收在上面） */
function fxFlyer(el) {
  const kind = fxKind(); if (kind === 'off' || kind === 'fade' || !el) return null;
  const b = fxBox(el); if (!b.w || !b.h) return null;
  const n = fxLayer(b, 'fx-fly'); n.append(fxSnap(el)); return { n, b };
}
function fxChainHit(nav, from, to, fly) {
  const kind = fxKind(), knock = el => { if (!el) return; el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); };
  if (kind === 'off') { fly?.n.remove(); return; }
  nav.dataset.fx = kind;
  const target = nav.querySelector(`[data-selstep="${from}"]`), cur = nav.querySelector(`[data-selstep="${to}"]`), joint = nav.querySelectorAll('.sf-joint')[Math.min(from, to)];
  if (!fly || !target || !target.getClientRects().length) { fly?.n.remove(); knock(cur); knock(joint); return; }
  const t = fxBox(target), b = fly.b, k = Math.max(.12, Math.min(t.h / b.h, t.w / b.w, 1));
  const dx = t.x + t.w / 2 - (b.x + b.w / 2), dy = t.y + t.h / 2 - (b.y + b.h / 2);
  let landed = false;
  const land = () => { if (landed) return; landed = true; fly.n.remove(); knock(target); knock(joint); };
  try {
    const a = fly.n.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${dx * .5}px,${dy * .5 - 24}px) scale(${(1 + k) / 2})`, opacity: .95, offset: .5 }, { transform: `translate(${dx}px,${dy}px) scale(${k})`, opacity: .15 }], { duration: 440, easing: 'cubic-bezier(.45,0,.2,1)' });
    a.onfinish = land; a.oncancel = land;
  } catch (e) { land(); }
  setTimeout(land, 700);
}

