/* ---------- 帧同步：固定节拍批量发送，按连续帧确认，回放从同一种子开始 ---------- */
function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function lsPack(inputs, start, end) {
  let bytes = '';
  for (let f = start; f < end; f++) {
    const v = inputs[f];
    bytes += String.fromCharCode(v & 255, (v >>> 8) & 255, v >>> 16);
  }
  return btoa(bytes);
}
function lsUnpack(b64, max) {
  if (typeof b64 !== 'string' || b64.length > max * 4 || b64.length % 4) return null;
  try {
    const bytes = atob(b64), inputs = [];
    if (bytes.length % 3) return null;
    for (let i = 0; i < bytes.length; i += 3) inputs.push(bytes.charCodeAt(i) | bytes.charCodeAt(i + 1) << 8 | bytes.charCodeAt(i + 2) << 16);
    return inputs;
  } catch (e) { return null; }
}
const lsJournalKey = uid => 'duanlian.play.' + uid;
const lsChunkKey = (saved, side, chunk) => `${lsJournalKey(saved.uid)}.${saved.id}.${side}.${chunk}`;
function lsJournalDrop(saved) {
  if (!saved) return;
  for (const side of [0, 1]) {
    for (let chunk = 0; chunk < Math.ceil(saved.counts[side] / LS_CHUNK); chunk++) storeWrite(localStorage, lsChunkKey(saved, side, chunk), null);
  }
  storeWrite(localStorage, lsJournalKey(saved.uid), null);
  if (storeRead(sessionStorage, 'duanlian.active', null) === saved.id) storeWrite(sessionStorage, 'duanlian.active', null);
}
function lsSaved() {
  const uid = ACC.user?.id;
  if (!uid) return null;
  const saved = storeRead(localStorage, lsJournalKey(uid), null);
  if (!saved || !GAME_UUID.test(saved.id) || saved.uid !== uid || !Array.isArray(saved.counts)) return null;
  if (Date.now() - saved.at <= LS_REJOIN_MS) return saved;
  lsJournalDrop(saved); return null;
}
function lsJournalSave() {
  const journal = LS.journal;
  if (!journal || LS.replaying) return;
  const inputs = [LS.loc, LS.rem], counts = [LS.loc.length, LS.remTop + 1];
  const active = storeRead(sessionStorage, 'duanlian.active', null);
  if (active === journal.id && LS.frame === journal.frame && LS.desync === journal.desync
      && counts.every((count, side) => count === journal.counts[side])) return;
  // Acknowledged remote inputs and transmitted local inputs must survive a reload.
  for (const side of [0, 1]) {
    if (counts[side] === journal.counts[side]) continue;
    for (let start = Math.floor(journal.counts[side] / LS_CHUNK) * LS_CHUNK; start < counts[side]; start += LS_CHUNK) {
      const chunk = lsPack(inputs[side], start, Math.min(start + LS_CHUNK, counts[side]));
      if (!storeWrite(localStorage, lsChunkKey(journal, side, start / LS_CHUNK), chunk)) return;
    }
  }
  const saved = { ...journal, counts, frame: LS.frame, at: Date.now(), desync: LS.desync };
  if (storeWrite(localStorage, lsJournalKey(journal.uid), saved)) {
    LS.journal = saved;
    if (active !== saved.id) storeWrite(sessionStorage, 'duanlian.active', saved.id);
  }
}
function lsLoadInputs(saved, side) {
  const n = saved.counts[side], out = [];
  if (!Number.isInteger(n) || n < saved.frame || n > LS_MAX_FRAME + 32) return null;
  for (let i = 0; i < n; i += LS_CHUNK) {
    const row = lsUnpack(storeRead(localStorage, lsChunkKey(saved, side, i / LS_CHUNK), null), LS_CHUNK);
    if (!row || row.length < Math.min(LS_CHUNK, n - i)) return null;
    out.push(...row.slice(0, Math.min(LS_CHUNK, n - i)));
  }
  return out;
}
async function lsRecover(saved = lsSaved()) {
  if (!saved || LS.on) return false;
  if (G.page === 'PG_TITLE' && storeRead(sessionStorage, 'duanlian.active', null) !== saved.id) return false;
  const uid = ACC.user.id;
  try {
    const game = await backendCall('online_game', { p_game: saved.id });
    if (game && game.setup?.protocol !== ONLINE_PROTOCOL) { toast('旧版本对局请重新开房'); return false; }
    if (!game || !validSetup(game.setup) || game.code !== saved.code || ACC.user?.id !== uid) return false;
    const host = game.host === uid, peerId = host ? game.guest : game.host;
    if (saved.peer.uid !== peerId || (!host && game.guest !== uid)
        || !Number.isInteger(saved.frame) || saved.frame < 0 || saved.frame > LS_MAX_FRAME) return false;
    const inputs = [lsLoadInputs(saved, 0), lsLoadInputs(saved, 1)];
    if (inputs.some(x => !x) || Date.now() - saved.at > LS_REJOIN_MS) return false;
    if (!await roomJoin(saved.code, host, saved.match, true) || Date.now() - saved.at > LS_REJOIN_MS) return false;
    ROOM.peer = saved.peer;
    lsStart(saved.id, game.setup, saved, inputs);
    toast('正在恢复对战…'); return true;
  } catch (e) { toast('暂时无法恢复，请重新加入房间'); return false; }
}
function lsStart(id, m, saved = null, inputs = null) {
  lsDispose(!!saved);
  ROOM.ready = [false, false]; modalClose(); SERIAL = 0;
  const loc = inputs ? inputs[0] : Array(m.D).fill(0), rem = inputs ? inputs[1] : Array(m.D).fill(0);
  LS = {
    id, on: true, me: ROOM.host ? 0 : 1, peer: ROOM.peer, D: m.D, frame: 0, loc, rem, remTop: rem.length - 1, ack: -1,
    startedAt: performance.now(), lastProgress: performance.now(), nextSend: 0, sampledAt: 0, wait: 0, hash: new Map(), remHash: new Map(), desync: !!saved?.desync,
    journal: saved || { uid: ACC.user.id, id, code: ROOM.code, match: ROOM.match, peer: ROOM.peer, counts: [0, 0] },
    replaying: !!saved, sent: 0,
    dcSent: 0, rtc: null, rtcNext: 0, dcAt: 0, peerDcAt: 0, slk: { min: 99, t0: performance.now(), sn: 0, rep: 99 }, slkSeen: -1, good: 0, tuneAt: 0,
    peerT: 0, peerTAt: 0, rtt: 0, stallMs: 0, stalls: 0, tickAt: 0, dMin: m.D, dMax: m.D, syncDebt: 0, syncAt: 0
  };
  const s = m.sel; G.sel = { ...G.sel, ...s }; G.rngSeed = m.seed; G.frame = 0;
  const { SOUND, VIBRATE } = CFG;
  if (saved) { CFG.SOUND = false; CFG.VIBRATE = false; }
  startMatch({ mode: 'online', p1: s.p1, p2: s.p2, g1: s.g1, g2: s.g2, a1: s.a1, a2: s.a2, stage: s.stage, arena: s.arena, cfg: m.cfg || null, seed: m.seed, roundsToWin: m.spar ? m.rounds : undefined });
  G.spar = !!m.spar;
  if (saved) {
    while (LS.on && LS.frame < saved.frame) lsAdvance();
    LS.replaying = false;
    LS.lastProgress = performance.now();
    CFG.SOUND = SOUND; CFG.VIBRATE = VIBRATE;
  }
  acc = 0;
  last = performance.now();
  // 绘制回调受浏览器限流时，仍按同一个时钟推进联机同步。
  LS.clockTimer = setInterval(() => {
    const now = performance.now();
    if (now - last >= 32) advanceClock(now);
  }, 16);
  lsJournalSave(); lsConnect(LS); lsOpenEdge(LS);
}
// EdgeOne 的 WSS 入口和 Cloudflare 直连入口指向同一组房间，切线时双方仍在同一局。
const LS_EDGE_DEFAULT = [];  // 发布时填写同一房间服务的 EdgeOne 和 Cloudflare HTTPS 入口。
const LS_EDGE_ROUTES = (Array.isArray(window.DUANLIAN_EDGE_RELAY) ? window.DUANLIAN_EDGE_RELAY : LS_EDGE_DEFAULT).map(value => {
  try {
    const url = new URL(value);
    const local = url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname);
    return (url.protocol === 'https:' || local) && !url.username && !url.password && !url.search && !url.hash
      ? url.href.replace(/\/+$/, '') : null;
  } catch (_) { return null; }
}).filter(Boolean);

function lsEdgeReady(state) {
  return state.edge?.ready === true && state.edge.socket?.readyState === 1;
}

function lsSendBattle(state, event, payload) {
  if (lsEdgeReady(state)) {
    const socket = state.edge.socket;
    if (socket.bufferedAmount <= 65536) {
      try { socket.send(JSON.stringify({ event, payload })); return true; } catch (_) { /* Use the old relay while reconnecting. */ }
    }
  }
  if (!state.subscribed || !state.ch) return false;
  state.ch.send({ type:'broadcast', event, payload }).catch(() => {});
  return true;
}

async function lsOpenEdge(state) {
  if (!LS_EDGE_ROUTES.length || typeof WebSocket !== 'function' || LS !== state || !state.on) return;
  const edge = state.edge ||= { next:0 };
  const base = LS_EDGE_ROUTES[edge.next++ % LS_EDGE_ROUTES.length];
  const endpoint = base + '/battle/' + state.id;
  const controller = new AbortController();
  edge.controller = controller;
  let socket;
  let reconnecting = false;
  const resume = () => {
    if (reconnecting || LS !== state || state.edge !== edge || !state.on) return;
    reconnecting = true;
    clearTimeout(edge.deadline);
    edge.ready = false;
    edge.socket = null;
    state.nextSend = 0;
    try { socket?.close(); } catch (_) {}
    edge.failures = Math.min((edge.failures || 0) + 1, 4);
    edge.retry = setTimeout(() => lsOpenEdge(state), Math.min(500 * 2 ** edge.failures, 5000));
  };
  edge.reconnect = resume;
  edge.deadline = setTimeout(() => { controller.abort(); resume(); }, 2800);
  try {
    const { data } = await ACC.sb.auth.getSession();
    if (LS !== state || state.edge !== edge || !state.on || controller.signal.aborted) return;
    const token = data?.session?.access_token;
    if (!token) { clearTimeout(edge.deadline); return; }
    const response = await fetch(endpoint + '/ticket', {
      method:'POST', headers:{ Authorization:'Bearer ' + token }, cache:'no-store', signal:controller.signal
    });
    if (!response.ok) { resume(); return; }
    const { ticket } = await response.json();
    if (LS !== state || state.edge !== edge || !state.on || controller.signal.aborted) return;
    if (typeof ticket !== 'string' || !/^[a-zA-Z0-9_.-]{1,512}$/.test(ticket)) { resume(); return; }
    socket = new WebSocket(endpoint.replace(/^http/, 'ws'), ['duanlian-v1', 'ticket.' + ticket]);
    edge.socket = socket;
    socket.onmessage = ({data:message}) => {
      if (LS !== state || state.edge?.socket !== socket || typeof message !== 'string' || message.length > 24576) return;
      let packet;
      try { packet = JSON.parse(message); } catch (_) { return; }
      if (packet.event === 'ready') {
        clearTimeout(edge.deadline);
        edge.failures = 0;
        edge.ready = packet.peer === true;
        edge.lastInput = performance.now();
        state.edgeEver ||= edge.ready;
        state.nextSend = 0;
      } else if (packet.event === 'in') {
        edge.lastInput = performance.now();
        lsRecv(packet.payload);
      } else if (packet.event === 'rtc') rtcSignal(state, packet.payload);
    };
    socket.onclose = resume;
    socket.onerror = resume;
  } catch (_) { resume(); }
}

async function lsConnect(state) {
  try { await ACC.sb.realtime.setAuth(); } catch (e) { /* The client also supplies the current JWT on join. */ }
  if (LS !== state || (!state.on && !state.endedAt) || state.ch) return;
  const ch = ACC.sb.channel('duanlian-game:' + state.id, { config: { private: true, broadcast: { self: false, ack: false } } });
  state.ch = ch;
  ch.on('broadcast', { event: 'in' }, ({ payload }) => { if (LS === state && state.ch === ch) lsRecv(payload); })
    .on('broadcast', { event: 'rtc' }, ({ payload }) => { if (LS === state && state.ch === ch) rtcSignal(state, payload); })
    .subscribe(status => {
      if (LS !== state || state.ch !== ch) return;
      state.subscribed = status === 'SUBSCRIBED';
      if (status === 'CLOSED' && state.on) {
        state.ch = null;
        setTimeout(() => lsConnect(state), 700);
      }
    });
}
function lsStop() {
  if (!LS.on) return;
  LS.on = false; LS.endedAt = performance.now();
  if (LS.unverified) { lsJournalDrop(LS.journal); LS.journal = null; }
  else lsJournalSave();
}
function lsDispose(keepJournal = false) {
  clearInterval(LS.clockTimer);
  if (LS.on) lsStop();
  rtcClose(LS);
  const edge = LS.edge; LS.edge = null;
  clearTimeout(edge?.deadline); clearTimeout(edge?.retry); edge?.controller?.abort();
  try { edge?.socket?.close(); } catch (_) {}
  const ch = LS.ch; LS.ch = null;
  if (ch) ACC.sb.removeChannel(ch);
  if (LS.journal && !keepJournal) { lsJournalDrop(LS.journal); LS.journal = null; }
  LS.endedAt = 0;
}
function lsForfeit(winner) {
  if (!LS.on) return;
  LS.unverified = true;
  if (winner !== null) {
    const me = G.f[winner], op = G.f[1 - winner];
    me.wins = Math.max(me.wins, op.wins + 1);
  } else {
    const rounds = Math.max(...G.f.map(f => f.wins));
    for (const f of G.f) f.wins = rounds;
  }
  G.rs = 'RS_KO'; endMatch();
}
function lsRecv(p) {
  if ((!LS.on && !LS.endedAt) || !p || !Number.isInteger(p.f) || p.f < 0) return;
  lsFeedback(p);
  if (p.f > Math.min(LS.remTop + 1, LS_MAX_FRAME + 20)) return;
  const inputs = lsUnpack(p.b, LS_BATCH);
  if (!inputs) return;
  LS.peerHeard = true;
  if (p.done === true) LS.peerDone = true;
  if (p.quit === true && LS.on) { toast('对手认输离开了'); lsForfeit(LS.me); return; }
  for (let i = 0; i < inputs.length; i++) LS.rem[p.f + i] ??= inputs[i];
  while (LS.rem[LS.remTop + 1] !== undefined) LS.remTop++;
  if (Number.isInteger(p.a) && p.a >= LS.ack && p.a < LS.loc.length) LS.ack = p.a;
  if (Array.isArray(p.h) && p.h.length <= 4) for (const pair of p.h) {
    if (!Array.isArray(pair)) continue;
    const [f, h] = pair;
    if (Number.isInteger(f) && f > 0 && f % 60 === 0 && Math.abs(f - LS.frame) <= 240 && Number.isInteger(h) && h >= 0 && h <= 0xffffffff) {
      LS.remHash.set(f, h); lsHashCheck(f);
    }
  }
}
