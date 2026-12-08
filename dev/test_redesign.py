"""其余八人重做（协议 23）测试，不联网：通用架势、雷蓄力分段……
用法：仓库根目录 python3 -m http.server 8765，然后 python3 dev/test_redesign.py [角色ID ...]（CHROME=浏览器路径 可选）"""
import asyncio
import os
import sys

from playwright.async_api import async_playwright

URL = os.environ.get("URL", "http://127.0.0.1:8765/index.html")
ROOT = URL.rsplit("/", 1)[0] + "/"

COMMON = r"""const D = DUANLIAN, G = D.G, n0 = {held:{}, pressed:{}};
  const run = (k, a = n0, b = n0) => { for (let i = 0; i < k; i++) { G.frame++; D.simStep(a, b); } };
  const fight = (p1, p2 = 'CH_JIN', o = {}) => { D.startMatch({mode:'pvp', stage:'STG_01', seed: 7, p1, p2, ...o}); G.paused = true; run(95); return [G.f[0], G.f[1]]; };
  const P = k => ({held:{}, pressed:{[k]:true}}), SIG = {held:{sig:true}, pressed:{}};
  const until = (cond, max = 120, a = n0, b = n0) => { for (let i = 0; i < max; i++) { if (cond()) return true; run(1, a, b); } return false; };
  const det = (p1, p2) => { const play = () => { D.startMatch({mode:'pvp', p1, p2, stage:'STG_02', seed: 9, arena:'AR_GRAND'}); G.paused = true; let s = 4321; const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
      const keys = ['left','right','up','down','l','h','s','brk','fin','ast','ev','sig']; let hold = false; const inp = () => { const o = {held:{}, pressed:{}}; for (const k of keys) { if (rnd() < .3) o.held[k] = true; if (rnd() < .05) o.pressed[k] = true; } if (rnd() < .03) hold = !hold; if (hold) o.held.sig = true; return o; };
      const hs = []; for (let i = 0; i < 2400; i++) { G.frame++; D.simStep(inp(), inp()); if (i % 400 === 399) hs.push(D.lsHashOf()); if (i % 9 === 0) D.render(); } return hs.join(','); };
    return [play(), play()]; };
  const ai = (me, ops, wants) => { let s = 99; const real = Math.random; Math.random = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
    const ev = {}; D.on('EV_MECH', e => { if (G.f[e.who] && G.f[e.who].ch.id === me) { const k = e.text.replace(/ ?\d+( 段)?$/, '$1').trim(); ev[k] = (ev[k] || 0) + 1; } });
    for (let k = 0; k < 6; k++) { D.CFG.AI_LEVEL = 2; D.startMatch({mode:'cpu', p1: me, p2: ops[k % ops.length], stage:'STG_01', seed: 31 + k, ai: 2}); G.autoP1 = true; let t = 0; while (G.page === 'PG_BATTLE' && t < 60 * 60 * 6) { D.step(); t++; if (t % 40 === 0) D.render(); } }
    Math.random = real; return ev; };
  const out = {};"""

CASES = {}

CASES["CH_LEI"] = r"""
  let [L, J] = fight('CH_LEI'); J.x = L.x + 500;
  run(1, SIG); const st = L.state; run(30, SIG); const lv1 = L.chargeLv; run(65, SIG); const lv3 = L.chargeLv; run(1); out.charge = { st, lv1, lv3, stored: L.charge, state: L.state };
  run(1, P('s')); run(1); out.release = { zlv: L.zlv, move: L.move && L.move.id, left: L.charge };
  [L, J] = fight('CH_LEI'); J.x = L.x + 120; run(1, P('h')); until(() => J.hp < J.maxHp, 60); const plain = J.maxHp - J.hp;
  [L, J] = fight('CH_LEI'); J.x = L.x + 600; run(95, SIG); J.x = L.x + 120; run(1, {held:{sig:true}, pressed:{h:true}}); const z = L.zlv; until(() => J.hp < J.maxHp, 60); out.dmg = { plain, full: J.maxHp - J.hp, z, mom: L.chain ? L.chain.mom : 0 };
  [L, J] = fight('CH_LEI'); J.x = L.x + 500; run(30, SIG); run(1, {held:{sig:true}, pressed:{ev:true}}); out.noEvade = { state: L.state, move: L.move && L.move.id };
  [L, J] = fight('CH_LEI'); J.x = L.x + 110; run(25, SIG); run(1, SIG, P('l')); run(12, SIG); out.interrupted = { chargeT: L.chargeT, charge: L.charge, chained: !!L.chainedBy };   // v7.0：只蓄 1 段（蓄到 2 段起带电，第一下打不断，见 test_v70.py）
  [L, J] = fight('CH_LEI'); J.x = L.x + 600; run(95, SIG); run(1); run(130); out.expire = L.charge;
  [L, J] = fight('CH_LEI', 'CH_YUE'); J.x = L.x + 150; run(95, SIG); run(1, {held:{sig:true}, pressed:{h:true}}, P('h')); run(20); out.armorBreak = { jState: J.state, chained: !!J.chainedBy };
  out.det = det('CH_LEI', 'CH_LEI');
  out.ai = ai('CH_LEI', ['CH_JIN', 'CH_YUE', 'CH_LAN'], []);"""


def check_lei(r):
    c = r["charge"]
    assert c["st"] == "ST_STANCE" and c["lv1"] == 1 and c["lv3"] == 3 and c["stored"] == 3 and c["state"] == "ST_IDLE", c
    assert r["release"] == {"zlv": 3, "move": "MV_LEI_S", "left": 0}, r["release"]
    d = r["dmg"]
    assert d["z"] == 3 and d["full"] > d["plain"] * 1.5 and d["mom"] > 40, d
    assert r["noEvade"]["move"] is None and r["noEvade"]["state"] == "ST_STANCE", r["noEvade"]
    assert r["interrupted"]["chained"] and r["interrupted"]["charge"] == 0, r["interrupted"]
    assert r["expire"] == 0, r["expire"]
    assert r["armorBreak"]["chained"], r["armorBreak"]
    assert r["det"][0] == r["det"][1], r["det"]
    assert any(k.startswith("蓄力 · ") for k in r["ai"]), r["ai"]


CASES["CH_XIAN"] = r"""
  let [X, J] = fight('CH_XIAN'); J.x = X.x + 600; const a0 = X.arrows; run(1, P('s')); run(12); const e = G.ents.find(e => e.id === 'SK' && e.owner === X); out.shot = { a0, a1: X.arrows, proj: !!e && e.sk === 'proj' };
  [X, J] = fight('CH_XIAN'); J.x = X.x + 600; X.arrows = 1; run(1, P('s')); run(10); const m = G.ents.find(e => e.id === 'SK' && e.owner === X); out.last = { moon: !!(m && m.hm.moon), dmg: m && m.hm.dmg, arrows: X.arrows };
  run(40); run(1, P('s')); out.empty = { move: X.move && X.move.id, arrows: X.arrows };
  until(() => !X.chain && X.state === 'ST_IDLE', 200); run(1, SIG); const st = X.state; run(45, SIG); const two = X.arrows, x0 = X.x; run(3, {held:{sig:true, right:true}, pressed:{}}); out.reload = { st, two, stopped: X.state !== 'ST_STANCE', moved: Math.abs(X.x - x0) > .5 };   // v4.7：按住方向不打断装填，也不走
  X.arrows = 0; run(1, {held:{}, pressed:{}}); run(20); run(130, SIG); out.full = { arrows: X.arrows, state: X.state };
  [X, J] = fight('CH_XIAN'); X.arrows = 2; J.x = X.x + 110; run(4, SIG); run(1, SIG, P('l')); run(12, SIG); out.interrupt = { arrows: X.arrows, chained: !!X.chainedBy };
  [X, J] = fight('CH_XIAN'); J.x = X.x + 600; X.zyT = 300; run(1, P('s')); run(3); out.zy = X.arrows;
  [X, J] = fight('CH_XIAN'); J.x = X.x + 110; run(1, {held:{right:true}, pressed:{s:true}}); run(14); out.sweep = { move: X.move && X.move.id, proj: G.ents.some(e => e.id === 'SK' && e.sk === 'proj'), hit: J.hp < J.maxHp };
  out.det = det('CH_XIAN', 'CH_XIAN');
  out.ai = ai('CH_XIAN', ['CH_JIN', 'CH_YUE', 'CH_LAN'], []);"""


def check_xian(r):
    assert r["shot"] == {"a0": 6, "a1": 5, "proj": True}, r["shot"]
    assert r["last"] == {"moon": True, "dmg": 72, "arrows": 0}, r["last"]
    assert r["empty"]["move"] is None and r["empty"]["arrows"] == 0, r["empty"]
    assert r["reload"]["st"] == "ST_STANCE" and r["reload"]["two"] == 3 and not r["reload"]["stopped"] and not r["reload"]["moved"], r["reload"]
    assert r["full"]["arrows"] == 6 and r["full"]["state"] == "ST_IDLE", r["full"]
    assert r["interrupt"] == {"arrows": 2, "chained": True}, r["interrupt"]
    assert r["zy"] == 6, r["zy"]
    assert r["sweep"]["move"] == "MV_XIAN_FS" and not r["sweep"]["proj"] and r["sweep"]["hit"], r["sweep"]
    assert r["det"][0] == r["det"][1], r["det"]
    assert r["ai"].get("箭袋 · 装填", 0) > 0, r["ai"]


CASES["CH_JIN"] = r"""
  let [K, J] = fight('CH_JIN', 'CH_YUE'); J.x = K.x + 600; run(1, P('s')); run(1); out.heat = { s: K.heat };
  run(200); out.cool = K.heat;
  [K, J] = fight('CH_JIN', 'CH_YUE'); J.x = K.x + 600; K.heat = 95; K.hp = 1000; run(1, P('s')); run(1); const bz = K.berserk > 0; run(60); out.berserk = { on: bz, heat: K.heat, burnt: 1000 - K.hp };
  run(300); out.after = { berserk: K.berserk, heat: K.heat };
  [K, J] = fight('CH_JIN', 'CH_YUE'); K.heat = 60; J.x = K.x + 110; const h0 = J.hp; run(1, P('h')); until(() => J.hp < h0, 40); const hot = h0 - J.hp;
  [K, J] = fight('CH_JIN', 'CH_YUE'); J.x = K.x + 110; const h1 = J.hp; run(1, P('h')); until(() => J.hp < h1, 40); out.mul = { hot, cold: h1 - J.hp };
  [K, J] = fight('CH_JIN', 'CH_LAN'); J.x = K.x + 100; J.brk = 100; run(1, P('l')); until(() => !!K.chain, 30); K.berserk = 200; K.heat = 100; run(1, P('h')); until(() => K.move && K.move.slot === 'H' && K.mt >= 3, 30); const hpK = K.hp; run(1, n0, P('brk')); out.backfire = { lost: hpK - K.hp, berserk: K.berserk, heat: K.heat };
  [K, J] = fight('CH_JIN', 'CH_YUE'); J.x = K.x + 600; K.heat = 90; run(1, SIG); const st = K.state; run(40, SIG); out.vent = { st, heat: K.heat };
  [K, J] = fight('CH_JIN', 'CH_YUE'); J.x = K.x + 150; const sd = Math.sign(J.x - K.x); run(1, {held:{right:true}, pressed:{s:true}}); run(40); out.dash = { crossed: Math.sign(J.x - K.x) !== sd };
  out.det = det('CH_JIN', 'CH_JIN');
  out.ai = ai('CH_JIN', ['CH_YUE', 'CH_LAN', 'CH_PAN'], []);"""


def check_jin(r):
    assert r["heat"]["s"] == 10 and r["cool"] == 0, (r["heat"], r["cool"])
    assert r["berserk"]["on"] and r["berserk"]["heat"] == 100 and 6 <= r["berserk"]["burnt"] <= 10, r["berserk"]
    assert r["after"]["berserk"] == 0 and r["after"]["heat"] <= 40, r["after"]
    assert r["mul"]["hot"] > r["mul"]["cold"] * 1.1, r["mul"]
    assert r["backfire"]["lost"] >= 89 and r["backfire"]["berserk"] == 0 and r["backfire"]["heat"] == 40, r["backfire"]
    assert r["vent"]["st"] == "ST_STANCE" and r["vent"]["heat"] < 45, r["vent"]
    assert not r["dash"]["crossed"], r["dash"]
    assert r["det"][0] == r["det"][1], r["det"]
    assert r["ai"].get("过热 · 暴走", 0) > 0, r["ai"]


CASES["CH_YUE"] = r"""
  let [Y, J] = fight('CH_YUE', 'CH_LAN'); J.x = Y.x + 100; run(1, P('s')); const id = Y.move && Y.move.id; const hp0 = J.hp; run(26); out.grab = { id, dmg: hp0 - J.hp, state: J.state, cd: Y.cd.G > 0 };
  [Y, J] = fight('CH_YUE', 'CH_LAN'); J.x = Y.x + 400; run(1, P('s')); out.far = Y.move && Y.move.id;
  [Y, J] = fight('CH_YUE', 'CH_LAN'); J.x = Y.x + 100; J.brk = 100; run(1, P('l')); until(() => !!Y.chain, 30); until(() => Y.state === 'ST_ATTACK' && Y.hitDone, 20); run(1, P('s')); until(() => Y.move && Y.move.grab, 20); const inChain = Y.move && Y.move.id; run(8); const b0 = J.brk; run(1, n0, P('brk')); const missed = J.chaiLock > G.frame; run(20); out.chainGrab = { inChain, missed, chained: !!J.chainedBy, state: J.state };
  [Y, J] = fight('CH_YUE', 'CH_PAN'); J.x = Y.x + 100; run(10, n0, SIG); const guard = J.state; run(1, P('s'), SIG); const h1 = J.hp; run(26, n0, SIG); out.vsGuard = { guard, hit: J.hp < h1, state: J.state };
  [Y, J] = fight('CH_YUE', 'CH_LAN'); J.x = Y.x + 100; run(1, P('s')); run(12); run(1, n0, P('ev')); run(14); out.dodge = J.hp === J.maxHp;
  out.det = det('CH_YUE', 'CH_YUE');
  out.ai = ai('CH_YUE', ['CH_JIN', 'CH_LAN', 'CH_PAN'], []);"""


def check_yue(r):
    g = r["grab"]
    assert g["id"] == "MV_YUE_GRAB" and g["dmg"] > 120 and g["state"] in ("ST_KNOCKDOWN", "ST_WAKEUP") and g["cd"], g
    assert r["far"] == "MV_YUE_S", r["far"]
    c = r["chainGrab"]
    assert c["inChain"] == "MV_YUE_GRAB" and c["missed"] and c["state"] in ("ST_KNOCKDOWN", "ST_WAKEUP"), c
    assert r["vsGuard"]["guard"] == "ST_GUARD" and r["vsGuard"]["hit"], r["vsGuard"]
    assert r["dodge"], r["dodge"]
    assert r["det"][0] == r["det"][1], r["det"]
    assert r["ai"].get("指令投", 0) + r["ai"].get("指令投 · 连段", 0) > 0, r["ai"]


CASES["CH_SHUANG"] = r"""
  let [F, J] = fight('CH_SHUANG', 'CH_LAN'); J.x = F.x + 170; run(1, SIG); const st = F.state; run(80, SIG); const full = F.iaiT; const h0 = J.hp; run(1); const mv = F.move && F.move.id; run(14); out.draw = { st, full, mv, dmg: h0 - J.hp, mom: F.chain ? F.chain.mom : 0 };
  [F, J] = fight('CH_SHUANG', 'CH_LAN'); J.x = F.x + 170; run(14, SIG); const h1 = J.hp; run(1); run(14); out.weak = h1 - J.hp;
  [F, J] = fight('CH_SHUANG', 'CH_JIN'); J.x = F.x + 110; run(30, SIG); const hf = F.hp, hj = J.hp; run(1, SIG, P('h')); until(() => F.state === 'ST_ATTACK' || F.chainedBy, 30, SIG); const cm = F.move && F.move.id; run(26); out.counter = { move: cm, lost: hf - F.hp, hitBack: hj - J.hp > 0, chained: !!F.chainedBy };
  [F, J] = fight('CH_SHUANG', 'CH_JIN'); J.x = F.x + 70; run(30, SIG); run(1, SIG, {held:{left:true}, pressed:{h:true}}); run(14, SIG); out.throwBeats = { chained: !!F.chainedBy };
  [F, J] = fight('CH_SHUANG', 'CH_JIN'); J.x = F.x + 300; run(30, SIG); J.x = F.x - 105; J.face = 1; run(1, SIG, P('l')); run(12, SIG); out.back = { chained: !!F.chainedBy };
  out.det = det('CH_SHUANG', 'CH_SHUANG');
  out.ai = ai('CH_SHUANG', ['CH_JIN', 'CH_YUE', 'CH_LAN'], []);"""


def check_shuang(r):
    d = r["draw"]
    assert d["st"] == "ST_STANCE" and d["full"] == 72 and d["mv"] == "MV_SHUANG_IAI" and d["dmg"] > 22 and d["mom"] > 40, d
    assert 0 < r["weak"] < d["dmg"] * .7, (r["weak"], d)
    c = r["counter"]
    assert c["move"] == "MV_SHUANG_IAI" and c["lost"] > 20 and c["hitBack"] and not c["chained"], c
    assert r["throwBeats"]["chained"], r["throwBeats"]
    assert r["back"]["chained"], r["back"]
    assert r["det"][0] == r["det"][1], r["det"]
    assert r["ai"].get("居合 · 当身", 0) + r["ai"].get("居合 · 拔刀命中", 0) > 0, r["ai"]


CASES["CH_YING"] = r"""
  let [Y, J] = fight('CH_YING', 'CH_JIN'); J.x = Y.x + 600; const x0 = Y.x; run(1, P('sig')); out.place = { mark: !!Y.mark, at: Y.mark && Math.abs(Y.mark.x - x0) < 1 };
  run(30, {held:{right:true}, pressed:{}}); const x1 = Y.x; run(1, P('sig')); run(12); out.swap = { back: Math.abs(Y.x - x0) < 2, moved: Math.abs(Y.mark.x - x1) < 2, cd: Y.cd.W > 0 };
  [Y, J] = fight('CH_YING', 'CH_JIN'); J.x = Y.x + 600; run(1, P('sig')); J.x = Y.mark.x + 100; Y.x = 300; J.face = -1; run(1, n0, P('l')); run(10); out.broken = { mark: !Y.mark, cd: Y.cd.M > 0 };
  [Y, J] = fight('CH_YING', 'CH_JIN'); Y.mark = { x: J.x + 90, z: Y.z, face: 1, t: 0 }; run(1, P('sig')); run(10); const behind = Y.x > J.x; run(1, P('l')); until(() => !!Y.chain, 30); out.cross = { behind, face: Y.face, mom: Y.chain ? Y.chain.mom : 0 };
  [Y, J] = fight('CH_YING', 'CH_JIN'); J.x = Y.x + 600; run(1, P('sig')); run(605); out.expire = { mark: !Y.mark, cd: Y.cd.M > 0 };
  [Y, J] = fight('CH_YING', 'CH_JIN'); J.x = Y.x + 150; const sd = Math.sign(J.x - Y.x); run(1, {held:{right:true}, pressed:{s:true}}); run(40); out.dash = { crossed: Math.sign(J.x - Y.x) !== sd };
  [Y, J] = fight('CH_YING', 'CH_JIN'); J.x = Y.x + 115; const ax = Y.x; run(1, {held:{left:true}, pressed:{s:true}}); run(13); out.backslash = { move: Y.move && Y.move.id, away: ax - Y.x, hit: J.hp < J.maxHp };
  out.det = det('CH_YING', 'CH_YING');
  out.ai = ai('CH_YING', ['CH_JIN', 'CH_YUE', 'CH_LAN'], []);"""


def check_ying(r):
    assert r["place"] == {"mark": True, "at": True}, r["place"]
    assert r["swap"] == {"back": True, "moved": True, "cd": True}, r["swap"]
    assert r["broken"] == {"mark": True, "cd": True}, r["broken"]
    assert r["cross"]["behind"] and r["cross"]["face"] == -1 and r["cross"]["mom"] >= 25, r["cross"]
    assert r["expire"] == {"mark": True, "cd": True}, r["expire"]
    assert not r["dash"]["crossed"], r["dash"]
    assert r["backslash"]["move"] == "MV_YING_BS" and r["backslash"]["away"] > 30 and r["backslash"]["hit"], r["backslash"]
    assert r["det"][0] == r["det"][1], r["det"]
    assert r["ai"].get("影印 · 换位", 0) > 0, r["ai"]


CASES["CH_LAN"] = r"""
  let [L, J] = fight('CH_LAN', 'CH_JIN'); J.x = L.x + 500; run(1, P('sig')); const t1 = L.tide; run(1, P('l')); const m1 = L.move && L.move.id; run(30); run(1, P('sig')); const blocked = L.tide; run(80); run(1, P('sig')); out.flip = { t1, m1, blocked, back: L.tide };
  [L, J] = fight('CH_LAN', 'CH_JIN'); J.x = L.x + 500; run(100); run(1, P('sig')); run(1, P('s')); const ws = L.move && L.move.id; run(20); const proj = G.ents.some(e => e.id === 'SK' && e.owner === L && e.sk === 'proj'); run(90); run(1, P('l')); run(8); run(1, P('l')); run(8); out.flood = { ws, proj, l2: L.move && L.move.id };
  [L, J] = fight('CH_LAN', 'CH_JIN'); J.x = L.x + 130; const j0 = J.x; run(1, P('s')); run(18); out.ebbPull = { move: 'S', pulled: j0 - J.x, hit: J.hp < J.maxHp };
  [L, J] = fight('CH_LAN', 'CH_JIN'); J.x = L.x + 150; run(1, P('sig')); const jx = J.x; run(1, {held:{right:true}, pressed:{s:true}}); run(22); out.shore = { pushed: J.x - jx };
  [L, J] = fight('CH_LAN', 'CH_JIN'); J.x = L.x + 600; run(490); out.auto = L.tide;
  [L, J] = fight('CH_LAN', 'CH_JIN'); J.x = L.x + 105; run(1, P('l')); until(() => !!L.chain, 30); until(() => L.hitDone, 10); L.chain.rep = 2; run(1, P('sig')); until(() => L.tide === 1, 10); out.reset = { tide: L.tide, rep: L.chain ? L.chain.rep : -1, brk: L.ch.brkCost || null };
  out.det = det('CH_LAN', 'CH_LAN');
  out.ai = ai('CH_LAN', ['CH_JIN', 'CH_YUE', 'CH_XIAN'], []);"""


def check_lan(r):
    f = r["flip"]
    assert f["t1"] == 1 and f["m1"] == "MV_LAN_WL" and f["blocked"] == 1 and f["back"] == 0, f
    assert r["flood"]["ws"] == "MV_LAN_WS" and r["flood"]["proj"] and r["flood"]["l2"] == "MV_LAN_WL2", r["flood"]
    assert r["ebbPull"]["hit"] and r["ebbPull"]["pulled"] > 5, r["ebbPull"]
    assert r["shore"]["pushed"] > 30, r["shore"]
    assert r["auto"] == 1, r["auto"]
    assert r["reset"] == {"tide": 1, "rep": 0, "brk": None}, r["reset"]
    assert r["det"][0] == r["det"][1], r["det"]
    assert r["ai"].get("潮汐 · 换潮", 0) > 0, r["ai"]


CASES["CH_LING"] = r"""
  let [B, J] = fight('CH_LING', 'CH_JIN'); J.x = B.x + 600;
  const toBeat = off => { while ((G.clock % D.CFG.BEAT) !== ((D.CFG.BEAT + off - 1) % D.CFG.BEAT)) run(1); };
  toBeat(0); run(1, P('s')); out.on = { onBeat: B.onBeat, cd: B.cd.S };
  run(200); toBeat(18); run(1, P('s')); out.off = { onBeat: B.onBeat, cd: B.cd.S };
  [B, J] = fight('CH_LING', 'CH_JIN'); J.x = B.x + 105; toBeat(0); const h0 = J.hp; run(1, P('l')); until(() => J.hp < h0, 30); const on = h0 - J.hp;
  [B, J] = fight('CH_LING', 'CH_JIN'); J.x = B.x + 105; toBeat(18); const h1 = J.hp; run(1, P('l')); until(() => J.hp < h1, 30); out.dmg = { on, off: h1 - J.hp };
  out.marks = { j: J.marks === undefined };
  out.det = det('CH_LING', 'CH_LING');
  out.ai = ai('CH_LING', ['CH_JIN', 'CH_YUE', 'CH_LAN'], []);"""


def check_ling(r):
    assert r["on"]["onBeat"] and r["on"]["cd"] < 90, r["on"]
    assert not r["off"]["onBeat"] and r["off"]["cd"] > 110, r["off"]
    assert r["dmg"]["on"] > r["dmg"]["off"] * 1.08, r["dmg"]
    assert r["marks"]["j"], r["marks"]
    assert r["det"][0] == r["det"][1], r["det"]
    assert r["ai"].get("节拍 · 踩拍", 0) > 20, r["ai"]


CASES["CH_YAN"] = r"""
  const ER = {held:{right:true}, pressed:{s:true}}, EL = {held:{left:true}, pressed:{s:true}}, SG = P('sig'), gyz = f => D.G && f.y;
  let [X, J] = fight('CH_YAN'); J.x = X.x + 220; run(2);
  run(1, SG); const ju = G.ents.find(e => e.sk === 'ju' && e.owner === X); run(2);
  out.ju = { placed: !!ju, slow: J.juSlow };
  run(1, SG); run(1); out.pull = { dx: Math.round(J.x - X.x), st: J.state };
  // 顺盘：四正手 掤捋挤按 四段，最后一按把人推出去
  [X, J] = fight('CH_YAN'); J.x = X.x + 110; run(2); const seen = []; let hits = 0;
  for (const k of [0, 1, 2, 3]) { run(1, P('l')); for (let q = 0; q < 16; q++) { run(1); if (X.move && !seen.includes(X.move.id)) seen.push(X.move.id); if (X.chain) hits = Math.max(hits, X.chain.hits); } }
  run(20); out.yang = { seen, hits, dist: Math.round(Math.abs(J.x - X.x)), pan: X.pan || 0 };
  // 云手化劲：对手贴身出招时按重击——衍不掉血、对手失衡，云手正好打上
  [X, J] = fight('CH_YAN', 'CH_JIN'); J.x = X.x + 120; run(2); let yhp = X.hp, jhp = J.hp, huaPop = false;
  run(1, P('h'), P('l')); until(() => { huaPop = huaPop || G.pops.some(q => q.text === '化'); return J.state === 'ST_STAGGER' || X.hp < yhp || !!X.chainedBy; }, 20);
  const huaSt = J.state; until(() => J.hp < jhp, 30);
  out.hua = { lost: Math.round(yhp - X.hp), st: huaSt, pop: huaPop, hit: J.hp < jhp, chained: !!X.chainedBy };
  // 云手也能化掉飞行物（弦的月矢）
  [X, J] = fight('CH_YAN', 'CH_XIAN'); J.x = X.x + 320; J.face = -1; run(2); yhp = X.hp;
  run(1, n0, P('s')); until(() => G.ents.some(e => e.sk === 'proj' && e.owner === J && Math.abs(e.x - X.x) < 150), 40); run(1, P('h')); run(25);
  out.huaProj = { lost: Math.round(yhp - X.hp), chained: !!X.chainedBy };
  // 云手打空（没人出招）就是一记普通的重击，化劲只在出手前
  [X, J] = fight('CH_YAN', 'CH_JIN'); J.x = X.x + 320; run(2); yhp = X.hp; run(1, P('h')); run(18); J.x = X.x + 110; run(1, n0, P('l')); run(20);
  out.huaLate = { lost: Math.round(yhp - X.hp) };
  // 萤火流光：射程短
  [X, J] = fight('CH_YAN'); J.x = X.x + 270; run(2); let hp = J.hp; run(1, P('s')); run(24); out.flick = Math.round(hp - J.hp);
  [X, J] = fight('CH_YAN'); J.x = X.x + 480; run(2); hp = J.hp; run(1, P('s')); run(30); out.flickFar = Math.round(hp - J.hp);
  // 土河车：卷回身边、挑起
  [X, J] = fight('CH_YAN'); J.x = X.x + 360; run(2); hp = J.hp; run(1, ER); until(() => J.hp < hp, 60); run(20);
  out.earth = { hit: J.hp < hp, dist: Math.round(Math.abs(J.x - X.x)) };
  // 天机变 → 逆盘；逆盘阴手第三下「肘」把人拉回
  [X, J] = fight('CH_YAN'); J.x = X.x + 400; run(2); run(1, EL); run(30); out.toYin = X.pan;
  // 逆盘：四隅手 采挒肘靠 四段，肘拉回身边、靠把人撞飞
  [X, J] = fight('CH_YAN'); X.pan = 1; J.x = X.x + 120; run(2); const seenY = []; let vyMin = 0, near = 999;
  for (const k of [0, 1, 2, 3]) { run(1, P('l')); for (let q = 0; q < 16; q++) { run(1); if (X.move && !seenY.includes(X.move.id)) seenY.push(X.move.id); vyMin = Math.min(vyMin, J.vy); if (X.move && X.move.id === 'MV_YAN_YL4') near = Math.min(near, Math.abs(J.x - X.x)); } }
  out.yin = { seen: seenY, lift: vyMin < -2, near };
  // 搬拦捶：出手前硬吃一下（拦），照样打出去
  [X, J] = fight('CH_YAN', 'CH_JIN'); X.pan = 1; J.x = X.x + 120; run(2); yhp = X.hp; jhp = J.hp; let lanPop = false;
  run(1, P('h'), P('l')); until(() => { lanPop = lanPop || G.pops.some(q => q.text === '拦'); return J.hp < jhp || !!X.chainedBy; }, 30);
  out.lan = { lost: Math.round(yhp - X.hp), pop: lanPop, hit: J.hp < jhp, chained: !!X.chainedBy };
  // 八门搬运：局里两人都在时出现在对手身后
  [X, J] = fight('CH_YAN'); J.x = X.x + 220; run(2); run(1, SG); run(2); X.pan = 1; run(1, P('s')); run(12);
  out.gate = X.x > J.x;
  // 地龙游：钻地（无敌）往前游，出土地刺挑起对手
  [X, J] = fight('CH_YAN'); J.x = X.x + 330; run(2); X.pan = 1; const dx0 = X.x; hp = J.hp; run(1, ER); let invMin = 99; for (let q = 0; q < 30; q++) { run(1); if (X.burrow) invMin = Math.min(invMin, X.inv); } run(20);
  out.dive = { moved: Math.round(X.x - dx0), inv: invMin, hit: J.hp < hp };
  // 乱金柝：拉到身前、对手时间减半、回到顺盘；在自己局里时自己的时间倒回
  [X, J] = fight('CH_YAN'); J.x = X.x + 240; run(2); run(1, SG); run(3); X.pan = 1; const mx = X.x, xhp = X.hp; run(30); X.x += 90; X.hp -= 100; run(5);
  run(1, EL); run(9); let stag = 0; while (J.state === 'ST_STAGGER' && stag < 80) { run(1); stag++; }
  out.chrono = { dx: Math.round(Math.abs(J.x - X.x)), stag, slow: J.chronoT > 0 || stag > 12, pan: X.pan, rewound: Math.round(Math.abs(X.x - mx)), healed: Math.round(X.hp - (xhp - 100)) };
  // 时痕：局里挨致命一击不倒（每回合一次），第二次照倒
  [X, J] = fight('CH_YAN'); J.x = X.x + 110; run(2); run(1, SG); run(40); X.hp = 3; run(1, n0, P('h')); until(() => X.state === 'ST_KO' || X.hp > 3, 60); run(3);
  const first = { st: X.state, hp: Math.round(X.hp) }; run(60); J.x = X.x + 110; X.hp = 3; run(1, n0, P('h')); until(() => X.state === 'ST_KO' || X.hp > 3, 60);
  out.save = { first, second: X.state };
  out.det = det('CH_YAN', 'CH_YAN');
  out.ai = ai('CH_YAN', ['CH_JIN', 'CH_YUE', 'CH_LAN'], []);"""

def check_yan(r):
    assert r["ju"]["placed"] and abs(r["ju"]["slow"] - .92) < 1e-6, r["ju"]
    assert 85 <= r["pull"]["dx"] <= 115 and r["pull"]["st"] == "ST_STAGGER", r["pull"]
    assert r["yang"]["seen"] == ["MV_YAN_L", "MV_YAN_L2", "MV_YAN_L3", "MV_YAN_L4"] and r["yang"]["hits"] >= 4 and r["yang"]["dist"] > 180 and r["yang"]["pan"] == 0, r["yang"]
    assert r["hua"]["lost"] == 0 and r["hua"]["pop"] and r["hua"]["st"] == "ST_STAGGER" and r["hua"]["hit"] and not r["hua"]["chained"], r["hua"]
    assert r["huaProj"]["lost"] == 0 and not r["huaProj"]["chained"], r["huaProj"]
    assert r["huaLate"]["lost"] > 0, r["huaLate"]
    assert r["flick"] > 0 and r["flickFar"] == 0, (r["flick"], r["flickFar"])
    assert r["earth"]["hit"] and r["earth"]["dist"] < 200, r["earth"]
    assert r["toYin"] == 1, r["toYin"]
    assert r["yin"]["seen"] == ["MV_YAN_YL", "MV_YAN_YL2", "MV_YAN_YL3", "MV_YAN_YL4"] and r["yin"]["lift"] and r["yin"]["near"] < 120, r["yin"]
    assert 0 < r["lan"]["lost"] < 30 and r["lan"]["pop"] and r["lan"]["hit"] and not r["lan"]["chained"], r["lan"]
    assert r["gate"], r["gate"]
    assert 250 <= r["dive"]["moved"] <= 320 and r["dive"]["inv"] > 0 and r["dive"]["hit"], r["dive"]
    assert r["chrono"]["dx"] < 140 and r["chrono"]["stag"] >= 13 and r["chrono"]["pan"] == 0, r["chrono"]
    assert r["chrono"]["rewound"] <= 2 and r["chrono"]["healed"] >= 25, r["chrono"]
    assert r["save"]["first"]["st"] != "ST_KO" and r["save"]["first"]["hp"] > 3 and r["save"]["second"] == "ST_KO", r["save"]
    assert r["det"][0] == r["det"][1], r["det"]
    for k in ("风后奇门 · 起局", "风后奇门 · 逆盘", "风后奇门 · 乱金柝"):
        assert r["ai"].get(k, 0) > 0, (k, r["ai"])


CHECKS = {"CH_LEI": check_lei, "CH_XIAN": check_xian, "CH_JIN": check_jin, "CH_YUE": check_yue, "CH_SHUANG": check_shuang, "CH_YING": check_ying, "CH_LAN": check_lan, "CH_LING": check_ling, "CH_YAN": check_yan}


async def local_only(route):
    if route.request.url.startswith(ROOT):
        await route.continue_()
    else:
        await route.fulfill(status=200, body="")


async def main():
    ids = sys.argv[1:] or list(CASES)
    async with async_playwright() as p:
        chrome = os.environ.get("CHROME")
        b = await p.chromium.launch(**({"executable_path": chrome} if chrome else {}))
        errors = []
        ctx = await b.new_context(viewport={"width": 1280, "height": 720}, service_workers="block")
        await ctx.route("**/*", local_only)
        failed = []
        for cid in ids:
            pg = await ctx.new_page()
            pg.on("pageerror", lambda e: errors.append(str(e)))
            await pg.goto(URL)
            await pg.wait_for_selector("#tSpot canvas")
            r = await pg.evaluate("() => { " + COMMON + CASES[cid] + " return out; }")
            for k, v in r.items():
                print(cid, k, v)
            try:
                CHECKS[cid](r)
                print(cid, "OK")
            except AssertionError as e:
                print(cid, "FAIL", e)
                failed.append(cid)
            await pg.close()
        if not sys.argv[1:]:   # 手机：按了会被拒绝的按钮要置灰
            ph = await b.new_context(viewport={"width": 844, "height": 390}, has_touch=True, is_mobile=True, service_workers="block")
            await ph.route("**/*", local_only)
            m = await ph.new_page(); m.on("pageerror", lambda e: errors.append("phone " + str(e)))
            await m.goto(URL); await m.wait_for_selector("#tSpot canvas")
            state = "() => Object.fromEntries(['s','ev','fin'].map(k => [k, document.querySelector(`#touch button[data-k=${k}]`).getAttribute('aria-disabled')]))"
            start = "(c) => { const D = DUANLIAN, G = D.G; D.startMatch({mode:'cpu', stage:'STG_01', seed: 7, p1: c, p2:'CH_JIN'}); for (let i = 0; i < 100; i++) D.step(); G.ai[1].think = () => ({held:{}, pressed:{}}); G.f[1].x = G.f[0].x + 600; G.paused = false; }"
            got = {}
            await m.evaluate(start, "CH_XIAN"); await m.evaluate("DUANLIAN.G.f[0].arrows = 0"); await m.wait_for_timeout(200); got["弦没箭"] = await m.evaluate(state)
            await m.evaluate(start, "CH_LEI"); await m.evaluate("() => { const f = DUANLIAN.G.f[0]; DUANLIAN.Input.touchHeld.sig = true; }"); await m.wait_for_timeout(250); got["雷蓄力"] = await m.evaluate(state); await m.evaluate("DUANLIAN.Input.touchHeld.sig = false")
            await m.evaluate(start, "CH_SUN"); await m.evaluate("() => { const f = DUANLIAN.G.f[0]; f.y -= 220; f.vy = -8; f.state = 'ST_AIR'; f.jumps = 1; }"); await m.wait_for_timeout(100); got["隼空中"] = await m.evaluate(state)
            print("phone", got)
            if not (got["弦没箭"]["s"] == "true" and got["弦没箭"]["ev"] == "false" and got["雷蓄力"]["ev"] == "true" and got["隼空中"]["ev"] == "true" and got["隼空中"]["fin"] == "true"):
                failed.append("phone")
        print("errors", errors[:6])
        await b.close()
        assert not errors and not failed, (failed, errors[:3])
        print("redesign OK")


asyncio.run(main())
