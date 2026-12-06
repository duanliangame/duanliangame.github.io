/* ---------- 战绩与成就：联机由服务器结算，离线记录保存在设备上 ---------- */
const STAT0 = () => ({ games: 0, wins: 0, losses: 0, draws: 0, chars: {}, maxHits: 0, maxLv: 0, fins: 0, breaks: 0, parries: 0, burns: 0, sides: 0, throws: 0, perfects: 0, onG: 0, onW: 0, cpu2: 0 });
const REC = { stats: STAT0(), ach: {} };
const recKey = () => 'duanlian.rec.' + (ACC.user ? ACC.user.id : 'guest');
function storeRead(storage, key, fallback) {
  try { return JSON.parse(storage.getItem(key)) ?? fallback; } catch (e) { return fallback; }
}
function storeWrite(storage, key, value) {
  try { if (value == null) storage.removeItem(key); else storage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; }
}
function recLoad() { const o = storeRead(localStorage, recKey(), {}); REC.stats = Object.assign(STAT0(), o.stats); REC.ach = o.ach || {}; }
function recSave() { storeWrite(localStorage, recKey(), { stats: REC.stats, ach: REC.ach }); }
const cloudStats = () => Object.assign(STAT0(), ACC.profile?.stats);
const cloudAch = () => ACC.profile?.achievements || {};
async function backendCall(name, args) {
  const { data, error } = await ACC.sb.rpc(name, args);
  if (error) throw error;
  return data;
}

const ACH = [
  { id: 'ACH_FIRST', name: '初出茅庐', desc: '完成第一场对战', ic: 'MV_DASH', ok: s => s.games >= 1 },
  { id: 'ACH_WIN1', name: '首胜', desc: '赢下第一场', ic: 'MV_JIN_L', ok: s => s.wins >= 1 },
  { id: 'ACH_WIN10', name: '十胜', desc: '累计赢 10 场', ic: 'GR_TALISMAN', ok: s => s.wins >= 10 },
  { id: 'ACH_WIN50', name: '百炼', desc: '累计赢 50 场', ic: 'MECH_EMBER', ok: s => s.wins >= 50 },
  { id: 'ACH_G100', name: '百战', desc: '累计打满 100 场', ic: 'GR_BUCKLE', ok: s => s.games >= 100 },
  { id: 'ACH_HIT10', name: '十连', desc: '单次连段打到 10 连', ic: 'MECH_CANCEL', ok: s => s.maxHits >= 10 },
  { id: 'ACH_HIT25', name: '连绵不绝', desc: '单次连段打到 25 连', ic: 'MV_LAN_S', ok: s => s.maxHits >= 25 },
  { id: 'ACH_LV3', name: '坠落', desc: '连段打到「坠落」阶段', ic: 'MV_YUE_FIN', ok: s => s.maxLv >= 3 },
  { id: 'ACH_LV4', name: '终焉', desc: '连段打到「终焉」阶段', ic: 'MV_LING_FIN', ok: s => s.maxLv >= 4 },
  { id: 'ACH_FIN10', name: '终结者', desc: '累计用终结技收尾 10 次', ic: 'MV_JIN_FIN', ok: s => s.fins >= 10 },
  { id: 'ACH_BRK10', name: '断链者', desc: '累计破链 10 次', ic: 'SK_BRK', ok: s => s.breaks >= 10 },
  { id: 'ACH_PARRY20', name: '见招拆招', desc: '累计闪避 20 次', ic: 'MECH_PARRY', ok: s => s.parries >= 20 },
  { id: 'ACH_BURN', name: '燃链', desc: '用一次燃链', ic: 'MECH_BURN', ok: s => s.burns >= 1 },
  { id: 'ACH_AIR', name: '凌空', desc: '旧版纪念成就', ic: 'MV_YING_FIN', retired: true },
  { id: 'ACH_SIDE', name: '游身', desc: '侧闪 30 次', ic: 'MV_SIDE', ok: s => s.sides >= 30 },
  { id: 'ACH_THROW', name: '擒拿', desc: '投技命中 10 次', ic: 'MV_THROW', ok: s => s.throws >= 10 },
  { id: 'ACH_PERFECT', name: '完美', desc: '满血拿下一回合', ic: 'GR_MIRROR', ok: s => s.perfects >= 1 },
  { id: 'ACH_ALL', name: '七人众', desc: '用每个角色都赢过', ic: 'GR_FAN', ok: s => ORIG7.every(id => (s.chars[id] || {}).w > 0) },
  { id: 'ACH_CPU2', name: '破阵', desc: '战胜最高难度的电脑', ic: 'MECH_ARMOR', ok: s => s.cpu2 >= 1 },
  { id: 'ACH_ON1', name: '初登擂台', desc: '赢下一场联机对战', ic: 'MECH_WALL', ok: s => s.onW >= 1 },
  { id: 'ACH_ON10', name: '擂主', desc: '联机累计赢 10 场', ic: 'MECH_THUNDER', ok: s => s.onW >= 10 },
];
const ACH_BY = Object.fromEntries(ACH.map(a => [a.id, a]));
const CLOUD_ACH = new Set(['ACH_FIRST', 'ACH_WIN1', 'ACH_WIN10', 'ACH_WIN50', 'ACH_G100',
  'ACH_HIT10', 'ACH_HIT25', 'ACH_LV3', 'ACH_LV4', 'ACH_ALL', 'ACH_ON1', 'ACH_ON10']);
function achCheck(online) {
  const fresh = [];
  for (const a of ACH) if ((!online || !CLOUD_ACH.has(a.id)) && !REC.ach[a.id] && a.ok?.(REC.stats)) {
    REC.ach[a.id] = Date.now(); fresh.push(a);
  }
  return fresh;
}
on('EV_THROW', d => { const f = G.f[d.who]; if (f) f.stats.throws = (f.stats.throws || 0) + 1; });
/* 一场打完：电脑战绩和只在设备上解锁的成就。 */
function recMatch() {
  if (G.demo || G.spar || (G.mode !== 'cpu' && G.mode !== 'online')) return null;
  const me = G.f[G.mode === 'online' ? LS.me : 0], op = G.f[1 - me.idx], st = me.stats, s = REC.stats;
  const res = me.wins > op.wins ? 'win' : me.wins < op.wins ? 'lose' : 'draw';
  const online = G.mode === 'online';
  if (online && (LS.unverified || LS.replaying)) return null;
  if (!online) {
    s.games++; s[{ win: 'wins', lose: 'losses', draw: 'draws' }[res]]++;
    const c = s.chars[me.ch.id] = s.chars[me.ch.id] || { g: 0, w: 0 }; c.g++; if (res === 'win') c.w++;
    s.maxHits = Math.max(s.maxHits, st.maxHits || 0); s.maxLv = Math.max(s.maxLv, st.maxLv || 0);
  }
  for (const k of ['fins', 'breaks', 'parries', 'burns', 'sides', 'throws', 'perfects']) s[k] += st[k] || 0;
  if (G.mode === 'cpu' && res === 'win' && (G.aiLv ?? CFG.AI_LEVEL) >= 2) s.cpu2++;
  const fresh = achCheck(online); recSave();
  if (G.mode === 'cpu' && ACC.state === 'in') {
    const uid = ACC.user.id;
    backendCall('record_cpu_match', {
      p_my_char: me.ch.id, p_opp_char: op.ch.id, p_result: res, p_rounds: `${me.wins}:${op.wins}`,
      p_hits: st.maxHits || 0, p_level: st.maxLv || 0, p_stage: G.stage, p_ai: AI_LEVELS[G.aiLv ?? CFG.AI_LEVEL].name
    }).then(() => { if (ACC.user?.id === uid) { ACC.recent = null; accUI(); } }).catch(() => {});
  }
  return { res, fresh };
}

const reportKey = uid => 'duanlian.report.' + uid;
const reportMemory = new Map();
const reportsFor = uid => {
  if (!reportMemory.has(uid)) reportMemory.set(uid, storeRead(localStorage, reportKey(uid), []));
  return reportMemory.get(uid);
};
let reportTimer = 0, reporting = false;
function reportSchedule(delay = 2500) {
  if (reportTimer || reporting || ACC.state !== 'in' || !reportsFor(ACC.user.id).length) return;
  reportTimer = setTimeout(reportFlush, delay);
}
async function reportFlush() {
  reportTimer = 0;
  if (ACC.state !== 'in') return;
  const uid = ACC.user.id, reports = reportsFor(uid), item = reports[0];
  if (!item) return;
  reporting = true;
  let retry = false;
  try {
    const data = await backendCall('submit_online_result', item.args);
    retry = data.status === 'pending';
    if (ACC.user?.id === uid && ACC.profile) {
      const fresh = ACH.filter(a => data.achievements[a.id] && !cloudAch()[a.id]);
      Object.assign(ACC.profile, { stats: data.stats, achievements: data.achievements, rating: data.rating });
      if (data.status === 'verified') ACC.recent = null;
      if (LS.id === item.args.p_game && G.page === 'PG_RESULT') {
        LS.verdict = data.status; resultVerify(); showResultAchievements(fresh, true);
      }
      accUI();
    }
  } catch (e) {
    retry = !['22023', '42501'].includes(e.code) && Date.now() - item.at < 7200000;
    if (LS.id === item.args.p_game && G.page === 'PG_RESULT') {
      LS.verdict = retry ? 'retry' : 'expired'; resultVerify();
    }
  } finally {
    reports.shift();
    if (retry) reports.push(item);
    storeWrite(localStorage, reportKey(uid), reports);
    reporting = false; reportSchedule();
  }
}
function resultVerify() {
  const el = $('#resVerify');
  el.hidden = false;
  el.textContent = {
    pending: '等待双方确认战绩…', retry: '暂时无法提交战绩，联网后会重试。',
    disputed: '双方结果不一致，本场未计入战绩。',
    expired: '确认已超时，本场未计入战绩。',
    unverified: '本场未计入联机战绩。',
    spar: '好友切磋，不计战绩。', unrated: '好友切磋，不计战绩。',
    verified: `服务器已确认 · 段位分 ${ACC.profile?.rating ?? '—'}`
  }[LS.verdict || 'pending'];
}
function onlineResult(winner) {
  LS.final = { hash: lsHashOf(), frame: G.frame, wins: G.f.map(f => f.wins) };
  LS.sentAtEnd = LS.sent; LS.elapsed = (performance.now() - LS.startedAt) / 1000;
  if (G.spar) { LS.verdict = 'spar'; resultVerify(); return; }
  if (LS.unverified || LS.desync || ACC.state !== 'in' || !LS.id) {
    LS.verdict = 'unverified'; resultVerify(); return;
  }
  const args = {
    p_game: LS.id, p_frames: LS.final.frame, p_final_hash: LS.final.hash,
    p_winner_slot: winner ? winner.idx : -1,
    p_summary: G.f.map(f => ({ rounds: f.wins, hits: f.stats.maxHits, level: f.stats.maxLv }))
  };
  const uid = ACC.user.id, reports = reportsFor(uid);
  if (!reports.some(item => item.args.p_game === args.p_game)) reports.push({ args, at: Date.now() });
  storeWrite(localStorage, reportKey(uid), reports);
  resultVerify(); reportSchedule(0);
}


