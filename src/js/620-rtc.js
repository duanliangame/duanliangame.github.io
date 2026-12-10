/* ---------- 直连（v1.8）：WebRTC DataChannel（P2P、UDP、不经服务器）----------
   房主在对局频道里用广播事件 'rtc' 牵线（offer / answer / ice），打通后双方每秒 30 包直发输入；
   Supabase 广播降到每秒 2 包兜底（免费版整个项目每秒最多 100 条实时消息，一条广播按“1 发 + 每个接收者 1 收”计）。
   直连断了自动恢复每秒 15 包广播；打不通（对称 NAT 等）就一直走服务器，和旧版本完全兼容。 */
const rtcOpen = state => { const r = state.rtc; return !!(r && r.open && r.dc && r.dc.readyState === 'open'); };
function rtcLive(state, now) { return rtcOpen(state) && now - state.dcAt < 1000; }   // 直连通道开着，而且最近 1 秒收到过对方的直连数据
function rtcClose(state) {
  const r = state.rtc; state.rtc = null;
  if (r) { try { if (r.dc) r.dc.close(); r.pc.close(); } catch (e) { /* already closed */ } }
}
function rtcSig(state, k, d) {
  lsSendBattle(state, 'rtc', { k, n: state.rtc ? state.rtc.n : 0, d });
}
function rtcNew(state, n) {
  rtcClose(state);
  let pc;
  try { pc = new RTCPeerConnection({ iceServers: RTC_ICE }); } catch (e) { state.rtcOff = true; return null; }
  const r = { pc, dc: null, n, at: performance.now(), open: false, dead: false };
  state.rtc = r;
  pc.onicecandidate = e => { if (e.candidate && state.rtc === r) rtcSig(state, 'ice', e.candidate.toJSON()); };
  pc.onconnectionstatechange = () => { if (state.rtc === r && (pc.connectionState === 'failed' || pc.connectionState === 'closed')) { r.open = false; r.dead = true; } };
  return r;
}
function rtcBind(state, r, dc) {
  r.dc = dc;
  dc.onopen = () => { if (state.rtc === r) { r.open = true; state.rtcEver = true; } };
  dc.onclose = () => { if (state.rtc === r) { r.open = false; r.dead = true; } };
  dc.onmessage = e => {
    if (state.rtc !== r || LS !== state || window.__DISCONNECT || typeof e.data !== 'string' || e.data.length > 4096) return;
    let p; try { p = JSON.parse(e.data); } catch (x) { return; }
    state.dcAt = performance.now(); lsRecv(p);
  };
}
async function rtcFlushIce(state, r) {
  const pend = (state.icePend || []).filter(x => x.n === r.n); state.icePend = (state.icePend || []).filter(x => x.n > r.n);
  for (const x of pend) await r.pc.addIceCandidate(x.d).catch(() => {});
}
async function rtcOffer(state) {
  const r = rtcNew(state, (state.rtcN = (state.rtcN || 0) + 1)); if (!r) return;
  rtcBind(state, r, r.pc.createDataChannel('in', { ordered: false, maxRetransmits: 0 }));
  try { await r.pc.setLocalDescription(await r.pc.createOffer()); if (state.rtc === r) rtcSig(state, 'offer', r.pc.localDescription.toJSON()); }
  catch (e) { r.dead = true; }
}
async function rtcSignal(state, p) {
  if (!p || typeof p.k !== 'string' || !Number.isInteger(p.n) || p.n < 1 || typeof RTCPeerConnection === 'undefined' || state.rtcOff) return;
  const d = p.d;
  try {
    if (p.k === 'offer' && state.me === 1 && d && d.type === 'offer' && typeof d.sdp === 'string' && d.sdp.length < 20000) {
      const r = rtcNew(state, p.n); if (!r) return;
      r.pc.ondatachannel = e => { if (state.rtc === r) rtcBind(state, r, e.channel); };
      await r.pc.setRemoteDescription(d); await rtcFlushIce(state, r);
      await r.pc.setLocalDescription(await r.pc.createAnswer());
      if (state.rtc === r) rtcSig(state, 'answer', r.pc.localDescription.toJSON());
    } else if (p.k === 'answer' && state.me === 0 && state.rtc && state.rtc.n === p.n && d && d.type === 'answer' && typeof d.sdp === 'string' && d.sdp.length < 20000) {
      const r = state.rtc;
      if (!r.pc.remoteDescription) { await r.pc.setRemoteDescription(d); await rtcFlushIce(state, r); }
    } else if (p.k === 'ice' && d && typeof d.candidate === 'string' && d.candidate.length < 1000) {
      const r = state.rtc;
      if (r && r.n === p.n && r.pc.remoteDescription) await r.pc.addIceCandidate(d).catch(() => {});
      else if (!r || p.n >= r.n) { (state.icePend = state.icePend || []).push({ n: p.n, d }); if (state.icePend.length > 60) state.icePend.shift(); }
    }
  } catch (e) { if (state.rtc) state.rtc.dead = true; }
}
/* 房主负责发起；没打通 6 秒就重来，最多 4 次 */
function rtcTick(state, now) {
  if (state.me !== 0 || (!state.subscribed && !lsEdgeReady(state)) || !state.peerHeard || state.rtcOff || typeof RTCPeerConnection === 'undefined') return;
  const r = state.rtc;
  if (r && (r.open || (!r.dead && now - r.at < 6000))) return;
  if ((state.rtcTries || 0) >= 4 || now < (state.rtcRetry || 0)) return;
  state.rtcTries = (state.rtcTries || 0) + 1; state.rtcRetry = now + 6500; rtcOffer(state);
}
function rtcSend(state, p) {
  const dc = state.rtc && state.rtc.dc;
  if (!dc || dc.readyState !== 'open' || dc.bufferedAmount > 65536 || window.__DISCONNECT) return;
  const s = JSON.stringify(p); state.dcSent++;
  const lat = window.__RTC_LAT;   // 本地测试用：模拟直连的延迟 / 抖动 / 丢包
  if (lat === undefined) { try { dc.send(s); } catch (e) { /* closing */ } return; }
  if (Math.random() < (window.__RTC_DROP || 0)) return;
  setTimeout(() => { try { if (dc.readyState === 'open') dc.send(s); } catch (e) { /* closing */ } }, lat + Math.random() * (window.__RTC_JIT || 0));
}
/* 自适应输入延迟：对方每 0.5 秒报一次“你的输入最少比我需要的早到几帧”（-1 = 我在等你） */
function lsTune(s, d, now) {
  if (!LS.on || LS.replaying || LS.frame < 90) return;   // 开局双方前后脚开始，那一下的等待不算
  if (s < 1) { LS.good = 0; if (now - LS.tuneAt >= 250 && LS.D < 20) { LS.D = Math.min(20, LS.D + (s < 0 ? 2 : 1)); LS.tuneAt = now; } }
  else if (s >= 4) { if (++LS.good >= 2 && LS.D > LS_D_MIN && now - LS.tuneAt >= 500) { LS.D = Math.max(LS_D_MIN, LS.D - Math.min(3, Math.max(1, (s - 2) >> 1))); LS.good = 0; LS.tuneAt = now; } }   // 余量越大降得越快，目标留 2 帧
  else LS.good = 0;
  // 时间同步：我测到的余量 = 对方延迟 + 对方领先 - 网络；对方测到的 = 我的延迟 - 对方领先 - 网络
  // → 对方领先 ≈ (我的余量 - 对方余量 - 对方延迟 + 我的延迟) / 2；我跑在前面就分几次各让一帧，把两边拉齐
  const mine = LS.slk.rep;
  if (s >= 0 && mine >= 0 && mine !== 99 && Number.isInteger(d)) {
    const lead = (mine - s - d + LS.D) / 2;
    if (lead <= -1.5) LS.syncDebt = Math.min(6, Math.round(-lead / 2));
  }
}
function lsFeedback(p) {
  const now = performance.now();
  if (Number.isFinite(p.t) && p.t > LS.peerT) { LS.peerT = p.t; LS.peerTAt = now; }
  if (Array.isArray(p.e) && p.e.length === 2 && Number.isFinite(p.e[0]) && Number.isFinite(p.e[1])) {
    const rtt = now - p.e[0] - p.e[1];
    if (rtt >= 0 && rtt < 5000) LS.rtt = LS.rtt ? LS.rtt * .8 + rtt * .2 : rtt;
  }
  if (p.k === 1) LS.peerDcAt = now;
  if (Number.isInteger(p.sn) && p.sn > LS.slkSeen && Number.isInteger(p.s) && p.s >= -1 && p.s <= 99) { LS.slkSeen = p.sn; lsTune(p.s, p.d, now); }
}
function lsPayload(now) {
  const from = LS.ack + 1, end = Math.min(from + LS_BATCH, LS.loc.length), hashes = [];
  for (let f = Math.floor(LS.frame / 60) * 60; f > 0 && hashes.length < 4; f -= 60) if (LS.hash.has(f)) hashes.push([f, LS.hash.get(f)]);
  return { f: from, a: LS.remTop, b: lsPack(LS.loc, from, end), h: hashes, done: !LS.on, quit: !!LS.quit,
    s: LS.slk.rep, sn: LS.slk.sn, d: LS.D, k: rtcLive(LS, now) ? 1 : 0, t: Math.round(now), e: LS.peerT ? [LS.peerT, Math.round(now - LS.peerTAt)] : null };
}
function lsSend(now) {
  const live = rtcLive(LS, now), quiet = live && now - LS.peerDcAt < 1200;
  if (rtcOpen(LS) && now >= LS.rtcNext) { LS.rtcNext = now + LS_RTC_MS; lsJournalSave(); rtcSend(LS, lsPayload(now)); }
  if (LS.on && LS.edge?.ready && now - LS.edge.lastInput > 1800) LS.edge.reconnect();
  const edge = lsEdgeReady(LS), relayMs = edge ? LS_RTC_MS : LS_SEND_MS;
  if (!LS.subscribed && !edge) return;
  if (!quiet && LS.nextSend - now > relayMs) LS.nextSend = now;   // 直连刚断：马上恢复广播
  if (now < LS.nextSend) return;
  const every = quiet ? LS_RELAY_IDLE_MS : relayMs;
  LS.nextSend = Math.max(LS.nextSend + every, now);
  if (LS.nextSend === now) LS.nextSend += every;
  lsJournalSave();
  if (lsSendBattle(LS, 'in', lsPayload(now))) LS.sent++;
}
const lsHashOf = () => { let h = 2166136261; const mix = v => { h ^= Math.round(v * 16) | 0; h = Math.imul(h, 16777619); };
  const mixText = value => {
    const s = value || ''; mix(s.length);
    for (let i = 0; i < s.length; i++) mix(s.charCodeAt(i));
  };
  for (const f of G.f) {
    mixText(f.move?.id); mix(f.move ? f.mt : 0);
    mixText(f.buf?.act); mix(f.buf?.t || 0); mix(f.buf?.lightTaps || 0);
    if (f.ch.dual) {
      mix(f.pan || 0); mix(f.yanPoint ? 1 : 0);
      if (f.yanPoint) { mix(f.yanPoint.x); mix(f.yanPoint.z); }
      const ju = yanJu(f);
      mix(f.chain?.yanPeng && f.chain.yanPeng === ju ? 1 : 0);
      if (ju) { mix(ju.x); mix(ju.z); mix(ju.t); }
    }
    if (f.ch.scribe) { mixText(f.strokes); mix(f.inkT); mixText(f.sealWord); mix(f.hideUsed ? 1 : 0); if (f.sealPoint) { mix(f.sealPoint.x); mix(f.sealPoint.z); mix(f.sealPoint.dir || 0); } }
    mix(f.x); mix(f.y); mix(f.z); mix(f.hp); mix(f.grd); mix(f.brk); mix(f.wins); mix(f.state.length); mix(f.chain ? f.chain.hits * 1000 + f.chain.mom : -1); mix(f.sh || 0); mix(f.wind || 0); mix(f.jumps * 8 + f.airActs); mix(f.charge * 4 + f.zlv); mix(f.chargeT); mix(f.arrows * 100 + f.reloadT); mix(f.heat); mix(f.berserk); mix(f.iaiT); mix(f.iaiK * 100); mix(f.mark ? f.mark.x : -1); mix(f.mark ? f.mark.t : 0); mix(f.swapT); mix(f.tide * 1000 + f.tideT); mix(f.onBeat ? 1 : 0); mix(f.chain && f.chain.silk || 0); if (f.teth) { mix(f.teth.len); mix(f.teth.t); mix(f.teth.nail ? f.teth.nx : -1); mix(f.teth.nail ? f.teth.nz : -1); mix(f.teth.strain); } mix(f.cd && f.cd.Z || 0); if (f.pup) { mix(f.pup.x); mix(f.pup.z); mix(f.pup.hp); mix(f.pup.state.length); mix(f.ctl === 'pup' ? 1 : 0); mix(f.cutT); } }
  for (const p of G.pillars || []) if (p.own !== undefined || p.tree) { mix(p.x); mix(p.t); }   // 磐立在场上的盾、篆写的「木」
  mix(G.tug || 0); mix(G.timer); mix(G.round); mix(G.clock || 0); return h >>> 0; };
function lsHashCheck(f) {
  if (LS.hash.has(f) && LS.remHash.has(f) && LS.hash.get(f) !== LS.remHash.get(f) && !LS.desync) {
    LS.desync = true; console.warn('联机画面不同步 @', f); toast('联机同步出现偏差，本场结束后请重开一局');
  }
}
function lsAdvance() {
  const a = LS.loc[LS.frame], b = LS.rem[LS.frame], ins = LS.me === 0 ? [a, b] : [b, a];
  G.frame = ++LS.frame; simStep(decIn(ins[0]), decIn(ins[1]));
  if (LS.frame % 60 === 0 && LS.on) {
    LS.hash.set(LS.frame, lsHashOf()); lsHashCheck(LS.frame);
    LS.hash.delete(LS.frame - 300); LS.remHash.delete(LS.frame - 300);
  }
}
function lsCapture(now) {
  LS.loc.push(encIn(Input.read('P1')));
  Input.endFrame();
  LS.sampledAt = now;
}
function lsTick(now) {
  let n = 0;
  if (now - LS.slk.t0 >= LS_SLACK_MS) { if (LS.slk.min !== 99) { LS.slk.rep = LS.slk.min; LS.slk.sn++; } LS.slk.min = 99; LS.slk.t0 = now; }
  if (LS.syncDebt > 0 && now >= LS.syncAt && acc >= 1) { acc -= 1; LS.syncDebt--; LS.syncAt = now + 100; }   // 时间同步：让出一帧
  while (LS.peerHeard && acc >= 1 && n < 6) {
    while (LS.loc.length <= LS.frame + LS.D) lsCapture(now);
    if (LS.rem[LS.frame] === undefined) {
      LS.slk.min = -1;
      // 等对方补帧时继续收少量本地输入，避免双方等一帧才发下一帧。
      if (LS.loc.length <= LS.frame + LS.D + LS_INPUT_RESERVE && now - LS.sampledAt >= LS_STEP_MS) lsCapture(now);
      break;
    }
    LS.slk.min = Math.min(LS.slk.min, LS.remTop - LS.frame);
    lsAdvance();
    if (!LS.on) return;
    acc -= 1; n++;
  }
  const dt = LS.tickAt ? now - LS.tickAt : 0; LS.tickAt = now;
  if (!n && acc >= 1 && LS.peerHeard) { LS.stallMs += dt; if (!LS.stalling) { LS.stalls++; LS.stalling = true; } } else if (n) LS.stalling = false;
  LS.dMin = Math.min(LS.dMin, LS.D); LS.dMax = Math.max(LS.dMax, LS.D);
  if (n) LS.lastProgress = now;
  LS.wait = now - LS.lastProgress;
  if (LS.wait >= LS_REJOIN_MS || LS.frame >= LS_MAX_FRAME) {
    toast('同步已超时，本场结束'); lsForfeit(null); return;
  }
  if (acc > 6) acc = 6;
  lsSend(now);
  rtcTick(LS, now);
}
function lsTail(now) {
  if (!LS.endedAt) return;
  const elapsed = now - LS.endedAt;
  if (elapsed >= (LS.peerDone ? 2000 : LS_REJOIN_MS)) lsDispose();
  else lsSend(now);
}
/* 对战画面：标出自己、显示等待和延迟 */
function lsHUD(c) {
  if (!LS.on || G.f.length < 2) return;
  const f = G.f[LS.me], t = G.camT, x = (f.x - t.cx) * t.z + W / 2, y = (f.y - 250 * f.ch.scale - t.fy) * t.z + t.fy - t.ly;
  c.save(); c.fillStyle = f.col; c.beginPath(); c.moveTo(x - 9, y - 12); c.lineTo(x + 9, y - 12); c.lineTo(x, y); c.closePath(); c.fill();
  c.font = `700 18px ${FU}`; c.textAlign = 'center'; c.fillStyle = BONE; otxt(c, '你', x, y - 20); c.restore();
  { const live = rtcLive(LS, performance.now()); c.save(); c.font = `600 13px ${FU}`; c.textAlign = 'center'; c.fillStyle = live ? 'rgba(127,224,168,.85)' : 'rgba(239,233,223,.7)';
    otxt(c, `${live ? '直连' : lsEdgeReady(LS) ? '边缘中转' : '服务器中转'}${LS.rtt ? ` · ${Math.round(LS.rtt)} ms` : ''} · 输入延迟 ${LS.D} 帧`, W / 2, H - 8); c.restore(); }
  if (LS.wait > 1500) {
    c.save(); c.fillStyle = 'rgba(10,8,7,.55)'; c.fillRect(0, H / 2 - 40, W, 80);
    txt(c, `等待同步… ${Math.max(0, Math.ceil((LS_REJOIN_MS - LS.wait) / 1000))} 秒`, W / 2, H / 2 + 9, 26, FU, BONE, 'center', 4, 700);
    c.restore();
  } else if (LS.wait > 350) {
    txt(c, '网络波动', W / 2, H - 32, 17, FU, BONE, 'center', 4, 700);
  }
}

