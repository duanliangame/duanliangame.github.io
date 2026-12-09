/* 安装包内：启动时查一下有没有新版本，有就在标题页右上角给一个“更新”按钮（直接下载新安装包） */
const APP_REPO = 'duanliangame/duanliangame.github.io', APP_VER = (($('.ver') || {}).textContent || '').trim().split(' ')[0];
const verNum = s => (String(s).match(/\d+(\.\d+)*/) || ['0'])[0].split('.').map(Number);
const verNewer = (a, b) => { const x = verNum(a), y = verNum(b); for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d > 0; } return false; };
const currentRev = () => Number($$('meta[name="dl-rev"]').at(-1)?.content) || 0;
const newerBuild = (v, rev) => verNewer(v, APP_VER) || (!verNewer(APP_VER, v) && Number.isSafeInteger(rev) && rev > currentRev());
function appUpdateCheck() {
  if (!window.Capacitor || $('#updBtn')) return;
  fetch(`https://api.github.com/repos/${APP_REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } }).then(r => r.ok ? r.json() : null).then(j => {
    if (!j || !j.tag_name || !newerBuild(j.tag_name, Number(j.body?.match(/<!-- dl-rev:(\d+) -->/)?.[1] || 0)) || $('#updBtn')) return;
    const b = document.createElement('button'); b.id = 'updBtn'; b.type = 'button'; b.textContent = `更新到 ${j.tag_name}`;
    b.title = '下载新版安装包，下载完成后点开安装';
    b.onclick = () => { SFX.init(); SFX.play('ui'); toast('正在打开下载……下载完成后点开安装包即可更新', 5000); location.href = `https://github.com/${APP_REPO}/releases/latest/download/duanlian.apk`; };
    $('#titleTools').prepend(b); toast(`发现新版本 ${j.tag_name}，点右上角「更新」`, 4500);
  }).catch(() => {});
}
setTimeout(appUpdateCheck, 2500);
/* 热更新下载：安装包里每次启动查网站（国内连不上时换 jsDelivr），有新版就存到本机，提示重启生效 */
const HOT_SRC = ['https://duanliangame.github.io/index.html',   // v4.8 起的新网址
  'https://cdn.jsdelivr.net/gh/duanliangame/duanliangame.github.io@main/index.html', 'https://fastly.jsdelivr.net/gh/duanliangame/duanliangame.github.io@main/index.html',
  'https://cdn.jsdelivr.net/gh/lianyingxue37-coder/yingxuelian@main/index.html'];   // 旧仓库名（GitHub 会跳到新仓库）兜底
const HOT_SHELL = +(($('meta[name="dl-shell"]') || {}).content || 0);   // 第一个 dl-shell 是安装包自带的
{ const mv = $$('meta[name="dl-release"]').at(-1)?.content || $$('meta[name="dl-ver"]').at(-1)?.content; if ('v' + mv !== APP_VER) console.error(`dl-ver（${mv}）和 .ver（${APP_VER}）不一致`); }
function hotReady(v) {
  toast(`新版本 v${v} 已下载，点右上角「重启更新」`, 5000);
  const old = $('#updBtn'); if (old) old.remove();
  const b = document.createElement('button'); b.id = 'updBtn'; b.type = 'button'; b.textContent = `重启更新到 v${v}`; b.title = '已下载到本机，重启后生效，不用重新安装';
  b.onclick = () => { if (LS.on) { toast('对局结束后再更新'); return; } SFX.init(); SFX.play('ui'); location.reload(); };
  $('#titleTools').prepend(b);
}
async function hotUpdate() {
  if (!window.__HOT || !window.__HOT.native) return;
  for (const u of HOT_SRC) {
    try {
      const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 20000);
      const r = await fetch(u.includes('jsdelivr') ? u : `${u}?t=${Date.now()}`, { cache: 'no-store', signal: ctl.signal }); clearTimeout(to);
      if (!r.ok) continue;
      const html = await r.text();
      const v = (html.match(/<meta name="dl-ver" content="([\d.]+)">/) || [])[1], sh = +((html.match(/<meta name="dl-shell" content="(\d+)">/) || [])[1] || 0);
      const release = html.match(/<meta name="dl-release" content="([\d.]+)">/)?.[1] || v;
      const rev = Number(html.match(/<meta name="dl-rev" content="(\d+)">/)?.[1] || 0);
      if (!v || !html.includes('</html>') || !html.includes('window.DUANLIAN')) continue;
      if (!newerBuild(release, rev) || sh > HOT_SHELL) return;   // 已是最新；或者新版需要新安装包（交给 appUpdateCheck）
      if (localStorage.getItem('dl-hot-ver') !== v || Number(localStorage.getItem('dl-hot-rev')) !== rev) {
        localStorage.setItem('dl-hot-html', html); localStorage.setItem('dl-hot-ver', v); localStorage.setItem('dl-hot-rev', String(rev)); localStorage.setItem('dl-hot-shell', String(sh)); localStorage.removeItem('dl-hot-try');
      }
      hotReady(release); return;
    } catch (e) { if (e && e.name === 'QuotaExceededError') return; }
  }
}
setTimeout(hotUpdate, 3000);
setTimeout(() => { try { localStorage.removeItem('dl-hot-try'); } catch (e) { /* ignore */ } }, 4000);   // 活过 4 秒算启动成功
let last = performance.now(), acc = 0, nextPaint = 0, lastPaint = 0;
function advanceClock(now) {
  const dt = Math.min(100, now - last); last = now;
  if (G.slow > 0) G.slow -= dt / 16.67;
  acc += dt / 16.667 * (!LS.on && G.slow > 0 ? .33 : 1);
  if (LS.on) lsTick(now);
  else {
    lsTail(now);
    if (G.paused || (G.demo && G.page !== 'PG_TITLE' && G.page !== 'PG_SELECT')) acc = 0;
    else { let n = 0; while (acc >= 1 && n < 5) { step(); acc -= 1; n++; } if (n >= 5) acc = 0; }
  }
}

function loop(now) {
  requestAnimationFrame(loop);
  advanceClock(performance.now());
  // 绘制限帧独立于每秒 60 次的模拟与联机输入。
  const fighting = G.page === 'PG_BATTLE', result = G.page === 'PG_RESULT';
  const animated = fighting || result || G.page === 'PG_TITLE' || G.page === 'PG_SELECT';
  if (nextPaint && (!animated || now + 1 < nextPaint)) return;
  const period = 1000 / (fighting ? CFG.FPS_LIMIT : 30);
  nextPaint = !nextPaint || now - nextPaint >= period ? now + period : nextPaint + period;
  render(lastPaint ? clamp((now - lastPaint) / (1000 / 60), 1, 3) : 1);
  if (fighting && lastPaint) dynRes(Math.min(100, now - lastPaint), period);
  lastPaint = now;
}
