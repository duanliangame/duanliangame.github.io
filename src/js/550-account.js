/* ============================================================
   账户 · 战绩 · 成就 · 联机（Supabase）
   SUPA 填好项目网址和公开 key（anon / publishable）即可启用；留空时这些功能显示为「未开通」。
   ============================================================ */
const SUPA = {
  URL: 'https://gldzmkdvbiloitgkzqsy.supabase.co',   // 东京（ap-northeast-1），2026-11-22 从爱尔兰迁来
  KEY: 'sb_publishable_HXy6mnhoDEv1lKaG7jjiNA_PlSXZoYv',
  EMAIL_AUTH: false,
  HTTP_EDGE: '',   // 仅使用《断链》控制的 HTTPS 边缘入口；留空时直连 Supabase。
  ...(window.DUANLIAN_SUPA || {})
};
const ACC = { sb: null, user: null, profile: null, state: 'off', err: '', tab: 'in', edit: false, recent: null, challenge: null, busy: false };
const UNAME = /^[a-z0-9_]{3,16}$/;
const uEmail = u => `${u}@players.duanlian.game`;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SB_SRC = ['supabase.min.js', 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js',
  'https://fastly.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js', 'https://unpkg.com/@supabase/supabase-js@2/dist/umd/supabase.js'];
function loadSupabase() {
  if (window.supabase && window.supabase.createClient) return Promise.resolve(window.supabase);
  return SB_SRC.reduce((p, src) => p.catch(() => new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = src; s.async = true;
    s.onload = () => window.supabase && window.supabase.createClient ? res(window.supabase) : rej(new Error('no lib'));
    s.onerror = () => { s.remove(); rej(new Error('load ' + src)); };
    document.head.appendChild(s);
  })), Promise.reject(new Error('start')));
}
const ERR_CN = [[/Invalid login credentials|current.password.mismatch/i, '登录名或密码不对'], [/banned/i, '账号已被封禁，如有疑问请联系作者'], [/otp.expired|token is invalid/i, '验证码错误或已过期，请重新获取'], [/already registered|already been registered|already exists/i, '这个账号名已经被注册了'],
  [/Password should be at least/i, '密码至少要 6 位'], [/rate limit|too many/i, '操作太频繁，请稍后再试'], [/Email not confirmed/i, '服务器还开着邮箱验证，请让作者在 Supabase 关闭 Confirm email'],
  [/room codes busy/i, '房号暂时用完了，请稍后重试'], [/room unavailable/i, '房间已关闭或成员已变化'],
  [/could not find the function/i, '服务器尚未升级，请联系作者'], [/signups not allowed/i, '服务器暂时关闭了注册'], [/Failed to fetch|NetworkError|network/i, '连不上服务器，请检查网络'], [/Database error/i, '服务器建表还没完成，或账号名不合规']];
const errCN = e => { const m = String((e && (e.message || e.error_description)) || e || ''); const hit = ERR_CN.find(([r]) => r.test(m)); return hit ? hit[1] : (m || '出错了，请稍后再试'); };

// 账户和数据的 HTTP 线路独立于 WebRTC 和 Realtime。相同的 SDK 保留原会话、鉴权和 RLS。
function supabaseHttp() {
  let direct, edge;
  try {
    direct = new URL(SUPA.URL.trim() + '/');
    if (SUPA.HTTP_EDGE) {
      const configured = new URL(SUPA.HTTP_EDGE, location.origin);
      if (configured.protocol === 'https:' && !configured.username && !configured.password &&
          !configured.search && !configured.hash && configured.origin !== direct.origin) {
        edge = configured.href.replace(/\/+$/, '');
      }
    }
  } catch (_) { return fetch.bind(window); }
  const primary = edge && new URL(edge).origin === location.origin ? edge : direct.origin;
  const backup = edge ? (primary === edge ? direct.origin : edge) : null;
  const other = route => route === primary ? backup : primary;
  const unavailable = response => [502, 503, 504].includes(response.status) ||
    /^text\/html/i.test(response.headers.get('content-type') || '');
  let preferred = primary, checkedUntil = 0, pendingProbe;

  function remember(url) {
    preferred = url;
    checkedUntil = Date.now() + 60000;
  }

  async function send(url, request, ms) {
    const signal = request.signal;
    const deadline = new AbortController();
    const abort = () => deadline.abort(signal.reason);
    if (signal.aborted) abort();
    else signal.addEventListener('abort', abort, { once:true });
    const timer = setTimeout(() => deadline.abort(new DOMException('Network request timed out', 'TimeoutError')), ms);
    try {
      if (url === request.url) return await fetch(request, { signal:deadline.signal, redirect:'error' });
      const body = request.body ? await request.arrayBuffer() : undefined;
      return await fetch(url, {
        method:request.method, headers:request.headers, body, signal:deadline.signal,
        redirect:'error', credentials:'omit', cache:'no-store'
      });
    } finally {
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
    }
  }

  async function selectForWrite(route) {
    const health = new Request(direct.origin + '/auth/v1/health', { headers:{ apikey:SUPA.KEY } });
    for (const candidate of [route, other(route)]) {
      try {
        const response = await send(candidate + '/auth/v1/health', health, 3500);
        if (response.ok && !unavailable(response)) {
          response.body?.cancel().catch(() => {});
          remember(candidate);
          return candidate;
        }
        response.body?.cancel().catch(() => {});
      } catch (_) { /* 健康检查失败时试备用线路 */ }
    }
    return route;
  }

  return async (input, init) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    if (url.origin !== direct.origin || !/^\/(auth|rest)\/v1(?:\/|$)/.test(url.pathname)) return fetch(request);
    const tail = url.pathname + url.search;
    const route = checkedUntil > Date.now() ? preferred : primary;
    const read = request.method === 'GET' || request.method === 'HEAD';
    if (!backup || !read) {
      // 首次写入可以用无副作用的探测选路。已提交的写入只发送一次。
      const chosen = backup && !request.signal.aborted && checkedUntil <= Date.now()
        ? await (pendingProbe ||= selectForWrite(route).finally(() => { pendingProbe = null; }))
        : route;
      try {
        const response = await send(chosen + tail, request, 12000);
        if (unavailable(response)) checkedUntil = 0;
        else remember(chosen);
        return response;
      } catch (error) {
        if (!request.signal.aborted) checkedUntil = 0;
        throw error;
      }
    }

    try {
      const response = await send(route + tail, request, 4000);
      if (!unavailable(response)) { remember(route); return response; }
      response.body?.cancel().catch(() => {});
    } catch (error) {
      if (request.signal.aborted) throw error;
    }
    const alternate = other(route);
    const response = await send(alternate + tail, request, 8000);
    if (!unavailable(response)) remember(alternate);
    return response;
  };
}
const sbHttp = supabaseHttp();

const ACC_STORAGE = 'duanlian.auth';
function accClient(options = {}) {
  return ACC.lib.createClient(SUPA.URL, SUPA.KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: ACC_STORAGE, ...options },
    global: { fetch:sbHttp },
    realtime: { params: { eventsPerSecond: 50 } }
  });
}
async function accInit() {
  if (!SUPA.URL || !SUPA.KEY) { ACC.state = 'off'; recLoad(); accUI(); return; }
  if (ACC.state === 'loading') return;
  ACC.state = 'loading'; recLoad(); accUI();
  try {
    if (!ACC.sb) {
      ACC.lib = await loadSupabase();
      ACC.sb = accClient();
      // Defer Data API calls until the Auth SDK releases its session lock.
      ACC.sb.auth.onAuthStateChange((ev, session) => setTimeout(() => {
        if (ev === 'INITIAL_SESSION') return;
        if (ev === 'SIGNED_OUT' && ACC.user) accSetUser(null);
        else if (session?.user && ACC.user?.id !== session.user.id) accSetUser(session.user);
        else if (session?.user && (ev === 'USER_UPDATED' || ev === 'TOKEN_REFRESHED')) {
          ACC.user = session.user;
          refreshGearPanels();
        }
      }, 0));
    }
    const { data, error } = await ACC.sb.auth.getSession();
    if (error) throw error;
    await accSetUser(data?.session?.user || null);
    if (ACC.state === 'in' && G.page === 'PG_TITLE') lsRecover();
    annLoad();
  } catch (e) { ACC.state = 'err'; ACC.err = '账户连接失败，请检查网络后重试'; accUI(); }
}
async function accSetUser(user) {
  const previous = ACC.user?.id;
  if (previous && previous !== user?.id) netLeaveAll();
  const token = Symbol();
  ACC.load = token;
  if (previous !== user?.id) {
    SHOP.owned = new Set(); SHOP.inventoryUid = null; SHOP.inventoryError = false; SHOP.inventoryRequest = null;
    wardrobeSaving = null;
  }
  ACC.user = user; ACC.profile = null; ACC.recent = null; ACC.edit = false; ACC.challenge = null;
  ACC.state = user ? 'loading' : 'out';
  recLoad();
  if (!user) { ACC.tab = 'in'; accUI(); return; }
  try {
    const { data, error } = await ACC.sb.from('profiles').select('*').eq('id', user.id).single();
    if (ACC.load !== token) return;
    if (error) throw error;
    ACC.profile = data; ACC.state = 'in';
    reportSchedule(0);
  } catch (e) {
    if (ACC.load !== token) return;
    ACC.state = 'err'; ACC.err = '资料读取失败：' + errCN(e);
  }
  accUI();
  if (ACC.state === 'in') lobbyJoin();
}
async function accSignIn(login, password) {
  const email = login.includes('@') ? login : uEmail(login);
  const { data, error } = await ACC.sb.auth.signInWithPassword({ email, password });
  if (error) throw error;
  await accSetUser(data.user);
}
async function accSignUp(u, p, nick, avatar, email = '') {
  if (email) {
    const { data, error } = await ACC.sb.from('profiles').select('id').eq('username', u).maybeSingle();
    if (error) throw error;
    if (data) throw new Error('User already registered');
  }
  const { data, error } = await ACC.sb.auth.signUp({
    email: email || uEmail(u), password: p, options: { data: { username: u, nickname: nick, avatar } }
  });
  if (error) throw error;
  if (email && !data.session) {
    ACC.challenge = { kind: 'signup', email };
    buildAccount();
    return;
  }
  if (!data.session) throw new Error('Email not confirmed');
  await accSetUser(data.user);
}
async function accSignOut() {
  const { error } = await ACC.sb.auth.signOut({ scope: 'local' });
  if (error) throw error;
  if (ACC.user) await accSetUser(null);
}
async function accSaveProfile(patch) {
  const uid = ACC.user.id;
  const { data, error } = await ACC.sb.from('profiles').update(patch).eq('id', uid).select().single();
  if (error) throw error;
  if (ACC.user?.id === uid) { ACC.profile = data; ACC.edit = false; accUI(); lobbyTrack(); }
}
async function accChangePassword(current, password) {
  const user = ACC.user;
  const { data, error } = await ACC.sb.auth.signInWithPassword({ email: user.email, password: current });
  if (error) throw error;
  if (data.user?.id !== user.id || ACC.user?.id !== user.id) throw new Error('账户已切换，请重新登录');
  const { error: updateError } = await ACC.sb.auth.updateUser({ password, current_password: current });
  if (updateError) throw updateError;
  ACC.edit = false; accUI();
}
async function accSendRecovery(email) {
  const { error } = await ACC.sb.auth.resetPasswordForEmail(email);
  if (error) throw error;
  ACC.challenge = { kind: 'recovery', email };
  buildAccount();
}
async function accVerify(code, password) {
  const { kind, email } = ACC.challenge;
  if (kind === 'signup') {
    const { data, error } = await ACC.sb.auth.verifyOtp({ email, token: code, type: kind });
    if (error) throw error;
    await accSetUser(data.user);
    return;
  }
  // Keep the recovery session in memory and separate from the game's stored login.
  const { auth } = accClient({ persistSession: false, autoRefreshToken: false, storageKey: ACC_STORAGE + '.recovery' });
  const { error } = await auth.verifyOtp({ email, token: code, type: kind });
  if (error) throw error;
  try {
    const { error: updateError } = await auth.updateUser({ password });
    if (updateError) throw updateError;
    ACC.challenge = null; ACC.tab = 'in'; buildAccount();
  } catch (e) {
    ACC.challenge = null; buildAccount();
    toast('重置失败：' + errCN(e) + '，请重新获取验证码');
    throw e;
  } finally { await auth.signOut({ scope: 'local' }).catch(() => {}); }
}

