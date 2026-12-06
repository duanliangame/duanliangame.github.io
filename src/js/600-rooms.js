/* ---------- 房间 ---------- */
const roomErrors = {
  version_mismatch: '房间版本不同，请双方更新游戏后重新开房',
  missing: '房间不存在或已关闭，请检查房号', full: '房间已满', reserved: '座位已为受邀玩家保留',
  friends_only: '这是好友切磋房间，请先互加好友'
};
async function roomJoin(code, host, match = null, recovering = false) {
  if (ACC.state !== 'in') { go('PG_ACCOUNT'); return false; }
  if (NET.joining || LS.on) return false;
  if (!recovering && !host) {
    const saved = lsSaved();
    if (saved?.code === code) return lsRecover(saved);
  }
  const uid = ACC.user.id, page = G.page, ticket = match?.room || match?.pair || null;
  const attempt = Symbol();
  NET.joining = attempt;
  try {
    const r = await (host && !ticket ? backendCall('room_create', { p_spar: !!match?.spar, p_protocol: ONLINE_PROTOCOL })
      : backendCall('room_enter', { p_code: code, p_room: ticket, p_protocol: ONLINE_PROTOCOL }));
    if (!r.id) { toast(roomErrors[r.status] || '房间暂时无法加入'); return false; }
    if (ACC.user?.id !== uid || NET.joining !== attempt || (!recovering && G.page !== page)) {
      if (ACC.user?.id === uid && r.id !== ROOM.id) backendCall('room_exit', { p_room: r.id }).catch(() => {});
      return false;
    }
    const amHost = r.host === uid, member = amHost ? r.guest : r.host;
    if (match?.peer && member !== match.peer) {
      if (r.id !== ROOM.id) backendCall('room_exit', { p_room: r.id }).catch(() => {});
      toast('房间成员已变化，请重新加入'); return false;
    }
    queueStop(); hideInvite();
    roomLeave(true, recovering || ROOM.id === r.id);
    lobbyJoin();
    Object.assign(ROOM, {
      id: r.id, code: r.code, host: amHost, match: { ...match, room: r.id }, member, joinedAt: Date.now(),
      spar: r.spar, rounds: Math.min(3, Math.max(1, CFG.ROUNDS_TO_WIN | 0)), renewAt: performance.now() + 25000
    });
    await ACC.sb.realtime.setAuth();
    if (ACC.user?.id !== uid || ROOM.id !== r.id) return false;
    if (!recovering && G.page !== page) { roomLeave(true); return false; }
    return await roomSubscribe(r, recovering);
  } catch (e) {
    if (NET.joining === attempt) {
      if (ROOM.id && !ROOM.ch) roomLeave(true, recovering);
      toast('连接房间失败：' + errCN(e));
    }
    return false;
  } finally { if (NET.joining === attempt) NET.joining = null; }
}
function roomSubscribe(r, recovering) {
  const uid = ACC.user.id, host = ROOM.host;
  return new Promise(resolve => {
    let joined = false;
    const ch = ACC.sb.channel('duanlian-room:' + r.id, { config: { private: true, presence: { key: uid }, broadcast: { self: false } } });
    ROOM.ch = ch;
    const giveUp = () => {
      if (ROOM.ch === ch && !joined) { toast('连接房间失败，请重试'); roomLeave(true, recovering); }
      resolve(false);
    };
    const timer = setTimeout(giveUp, 9000);
    ch.on('presence', { event: 'sync' }, () => { if (ROOM.ch === ch) roomPresence(); })
      .on('broadcast', { event: 'm' }, ({ payload }) => { if (ROOM.ch === ch) roomMsg(payload); })
      .subscribe(async st => {
        if (ROOM.ch !== ch) { clearTimeout(timer); resolve(false); return; }
        if (st === 'SUBSCRIBED') {
          let tracked;
          try { tracked = await ch.track({ ...myInfo(), host, t: ROOM.joinedAt }); } catch (e) { return; }
          if (ROOM.ch !== ch || joined || tracked !== 'ok') return;
          joined = true; clearTimeout(timer); lobbySetStatus('room');
          G.mode = 'online'; go('PG_SELECT'); resolve(true);
          if ((!host || r.matched) && !recovering) setTimeout(() => {
            if (ROOM.ch === ch && !ROOM.peer && !LS.on) {
              toast('对方没有进入房间，请重新加入'); roomLeave(); go('PG_ONLINE');
            }
          }, 8500);
        } else if (!joined && (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT' || st === 'CLOSED')) { clearTimeout(timer); giveUp(); }
      });
    ROOM.pulse = setInterval(roomPulse, 500);
  });
}
function roomSend(k, d = {}) {
  const room = ROOM.host && (k === 'sel' || k === 'ready') ? { room: { rounds: ROOM.rounds } } : null;
  if (ROOM.ch) ROOM.ch.send({ type: 'broadcast', event: 'm', payload: { k, ...d, ...room, uid: ACC.user?.id } }).catch(() => {});
}
async function roomRenew() {
  const id = ROOM.id;
  if (!id || ROOM.renewing) return;
  ROOM.renewing = true; ROOM.renewAt = performance.now() + 25000;
  try {
    const r = await backendCall('room_touch', { p_room: id });
    if (ROOM.id !== id) return;
    if (!r && !LS.on) {
      toast('房间已关闭，请重新加入'); roomLeave(true);
      if (G.page === 'PG_SELECT') go('PG_ONLINE');
      return;
    }
    if (r) {
      const member = ROOM.host ? r.guest : r.host;
      const changed = ROOM.member !== member;
      ROOM.member = member;
      roomPresence(false); if (changed && ROOM.host) lobbyTrack();
    }
  } catch (e) {
    if (ROOM.id === id) ROOM.renewAt = performance.now() + 5000;
  } finally { if (ROOM.id === id) ROOM.renewing = false; }
}
function roomPresence(refresh = true) {
  if (!ROOM.ch || LS.on) return; // The private input channel controls the battle reconnect window.
  const uid = ACC.user.id;
  const others = Object.entries(ROOM.ch.presenceState()).filter(([key]) => key !== uid)
    .map(([key, list]) => list.findLast(m => m?.uid === key && m.host !== ROOM.host)).filter(Boolean);
  const peer = others.find(m => m.uid === ROOM.member);
  if (peer && ROOM.peer?.uid !== peer.uid) {
    ROOM.peer = peer; ROOM.ready = [false, false];
    roomSend('sel', { sel: mySelection() }); lobbyTrack();
    SFX.play('ui'); if (G.page === 'PG_SELECT') buildSelect();
  } else if (!peer && ROOM.peer) {
    roomPeerLeft();
    const id = ROOM.id;
    if (id) setTimeout(() => { if (ROOM.id === id) roomRenew(); }, 450);
  }
  if (refresh && others.some(m => m.uid !== ROOM.member) && performance.now() >= (ROOM.seatsAt || 0)) {
    ROOM.seatsAt = performance.now() + 1500; roomRenew();
  }
}
function roomPeerLeft() {
  if (LS.on || !ROOM.peer) return;
  const name = ROOM.peer.nick; ROOM.peer = null; ROOM.ready = [false, false];
  if (G.page === 'PG_SELECT') {
    toast(`${name} 离开了房间`);
    if (!ROOM.host || ROOM.match?.pair) { roomLeave(); go('PG_ONLINE'); } else buildSelect();
  } else if (G.page === 'PG_RESULT') toast(`${name} 离开了房间`);
}
function roomLeave(silent, keepJournal = false) {
  clearInterval(ROOM.pulse);
  const id = ROOM.id, ch = ROOM.ch;
  if (ch && !silent) roomSend('bye');
  ROOM.ch = null;
  if (ch) ACC.sb.removeChannel(ch);
  if (id && !keepJournal) backendCall('room_exit', { p_room: id }).catch(() => {});
  lsDispose(keepJournal);
  Object.assign(ROOM, {
    id: null, code: '', host: false, match: null, member: null, peer: null, ready: [false, false], rtt: [],
    launch: null, accepting: null, pingAt: 0, spar: false, rounds: 2, renewAt: 0, seatsAt: 0, renewing: false
  });
  if (NET.status === 'room') lobbySetStatus('idle');
}
const mySlots = () => ROOM.host ? ['p1', 'g1', 'a1', 'stage', 'arena'] : ['p2', 'g2', 'a2'];
const mySelection = () => Object.fromEntries(mySlots().map(k => [k, G.sel[k]]));
const PICK_OPTIONS = { p1: CHAR, p2: CHAR, g1: GEAR_BY, g2: GEAR_BY, a1: AS_BY, a2: AS_BY, stage: Object.fromEntries(STAGES.map(s => [s.id, true])), arena: ARENAS };
function roomMsg(m) {
  if (!m?.uid || m.uid !== ROOM.peer?.uid) return;
  if (m.k === 'sel' || m.k === 'ready') {
    if (G.page !== 'PG_SELECT') return;
    let changed = false;
    for (const k of Object.keys(PICK_OPTIONS)) {
      const v = m.sel?.[k];
      if (!mySlots().includes(k) && Object.hasOwn(PICK_OPTIONS[k], v) && G.sel[k] !== v) { G.sel[k] = v; changed = true; }
    }
    if (!ROOM.host && m.room && typeof m.room === 'object') {   // 房主定的切磋设置
      const rounds = [1, 2, 3].includes(m.room.rounds) ? m.room.rounds : ROOM.rounds;
      if (rounds !== ROOM.rounds) { ROOM.rounds = rounds; ROOM.ready[1] = false; changed = true; }
    }
    const i = ROOM.host ? 1 : 0, ready = m.k === 'ready' && m.v === true;
    if (ROOM.ready[i] !== ready || changed) { ROOM.ready[i] = ready; buildSelect(); }
    roomMaybeStart();
  } else if (m.k === 'ping') roomSend('pong', { t: m.t });
  else if (m.k === 'pong' && Number.isFinite(m.t)) {
    ROOM.rtt.push(Math.max(0, performance.now() - m.t)); if (ROOM.rtt.length > 7) ROOM.rtt.shift();
    if (G.page === 'PG_SELECT') $('#selMode').textContent = roomTitle();
  } else if (m.k === 'start') roomAcceptStart(m.id);
  else if (m.k === 'bye') roomPeerLeft();
  else if (m.k === 'again' && G.page === 'PG_RESULT') toast(`${ROOM.peer.nick} 想再来一局`);
}
function roomPulse() {
  if (performance.now() >= ROOM.renewAt) roomRenew();
  if (!ROOM.peer) return;
  if (LS.on) {
    if (ROOM.host && ROOM.launch?.id === LS.id && !LS.peerHeard) roomSend('start', { id: LS.id });
    return;
  }
  if (G.page !== 'PG_SELECT') return;
  if (ROOM.ready[ROOM.host ? 0 : 1]) roomSend('ready', { v: true, sel: mySelection() });
  if (performance.now() >= ROOM.pingAt) {
    ROOM.pingAt = performance.now() + 2000; roomSend('ping', { t: performance.now() });
    if (!ROOM.ready[ROOM.host ? 0 : 1]) roomSend('sel', { sel: mySelection() });   // 补发选择，防止刚进房时的消息被对方丢掉
  }
}
const roomTitle = () => `${ROOM.spar ? `好友切磋 · ${['', '一局定胜负', '三局两胜', '五局三胜'][ROOM.rounds] || ''}` : '联机'} · 房间 ${ROOM.code}${ROOM.rtt.length ? ` · 延迟 ${Math.round(median(ROOM.rtt))} ms` : ''}`;
function roomToggleReady() {
  if (!ROOM.peer) { toast('对手还没进房间'); return; }
  const i = ROOM.host ? 0 : 1; ROOM.ready[i] = !ROOM.ready[i];
  roomSend('ready', { v: ROOM.ready[i], sel: mySelection() }); buildSelect(); roomMaybeStart();
}
async function roomMaybeStart() {
  if (!ROOM.host || !ROOM.peer || !ROOM.ready.every(Boolean) || ROOM.launch || LS.on) return;
  const { ch, peer } = ROOM, id = crypto.randomUUID();
  // 双向延迟折算为单程，再留两个广播周期给发送间隔和一次补包。
  const rtt = ROOM.rtt.length ? median(ROOM.rtt) * 1.3 : 220;   // 开局后双方会按实际网络自动调整输入延迟
  const D = clamp(Math.ceil((rtt / 2 + 2 * LS_SEND_MS) / LS_STEP_MS), 7, 20);
  const setup = { protocol: ONLINE_PROTOCOL, seed: (Math.random() * 2 ** 31) | 0, D, sel: { ...G.sel }, spar: ROOM.spar };
  if (setup.spar) setup.rounds = ROOM.rounds;
  const launch = { id }; ROOM.launch = launch;
  try {
    const savedSetup = await backendCall('room_start_v20', { p_room: ROOM.id, p_game: id, p_setup: setup });
    if (ROOM.ch !== ch || ROOM.peer?.uid !== peer.uid || !ROOM.ready.every(Boolean)) return;
    if (!validSetup(savedSetup)) throw new Error('联机规则格式不兼容');
    roomSend('start', { id }); lsStart(id, savedSetup);
  } catch (e) {
    if (ROOM.ch === ch) { ROOM.ready[0] = false; buildSelect(); toast('开战失败：' + errCN(e)); }
  } finally {
    if (ROOM.launch === launch && LS.id !== id) ROOM.launch = null;
  }
}
function validSetup(m) {
  return m && m.protocol === ONLINE_PROTOCOL && Number.isInteger(m.seed) && Number.isInteger(m.D) && m.D >= 7 && m.D <= 20
    && Object.entries(PICK_OPTIONS).every(([k, options]) => Object.hasOwn(options, m.sel?.[k]))
    && (m.spar === true ? [1, 2, 3].includes(m.rounds) : m.spar === false && m.rounds === undefined);
}
async function roomAcceptStart(id) {
  if (ROOM.host || !ROOM.ready[1] || G.page !== 'PG_SELECT' || LS.on || ROOM.accepting || LS.id === id || !GAME_UUID.test(id)) return;
  const { ch, peer } = ROOM;
  ROOM.accepting = id;
  try {
    const game = await backendCall('online_game', { p_game: id });
    if (ROOM.ch === ch && ROOM.ready[1] && game?.guest === ACC.user?.id && game.host === peer.uid
        && game.code === ROOM.code && validSetup(game.setup) && game.setup.spar === ROOM.spar
        && (!ROOM.spar || game.setup.rounds === ROOM.rounds)) lsStart(id, game.setup);
  } catch (e) { /* The host repeats the announcement until the guest joins. */ }
  finally { if (ROOM.accepting === id) ROOM.accepting = null; }
}

