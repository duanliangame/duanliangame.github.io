"""专属键 · 隼踏风（协议 22）测试，不联网：起跳 / 二段跳 / 空中后撤 / 蹬墙与蹬石柱 / 落地硬直 / 风量 /
空中三招 / 下踢弹起 / 坠风刃斜射 / 反拆招 / 空中抓不到 / 别人的重击自动对空（只对隼） / 掠空换边 / 退风 /
带专属键随机输入的确定性 / 电脑会跳也会对空 / 844×390 触屏按键。
用法：仓库根目录 python3 -m http.server 8765，然后 python3 dev/test_jump.py（CHROME=浏览器路径 可选）"""
import asyncio
import os

from playwright.async_api import async_playwright

URL = os.environ.get("URL", "http://127.0.0.1:8765/index.html")
ROOT = URL.rsplit("/", 1)[0] + "/"


async def local_only(route):
    if route.request.url.startswith(ROOT):
        await route.continue_()
    else:
        await route.fulfill(status=200, body="")


SIM = r"""() => { const D = DUANLIAN, G = D.G, n0 = {held:{}, pressed:{}}, out = {};
  const run = (k, a = n0, b = n0) => { for (let i = 0; i < k; i++) { G.frame++; D.simStep(a, b); } };
  const fight = (o = {}) => { D.startMatch({mode:'pvp', stage:'STG_01', seed: 7, p1:'CH_SUN', p2:'CH_JIN', ...o}); G.paused = true; run(95); return [G.f[0], G.f[1]]; };
  const JUMP = {held:{}, pressed:{sig:true}}, L = {held:{}, pressed:{l:true}}, H = {held:{}, pressed:{h:true}}, S = {held:{}, pressed:{s:true}};
  const height = f => Math.round(D.CFG.Z_Y0 + (D.CFG.Z_Y1 - D.CFG.Z_Y0) * f.z / D.CFG.Z_MAX - f.y);
  const apex = f => { let m = 0; for (let i = 0; i < 70; i++) { run(1); m = Math.max(m, height(f)); } return m; };
  let [S1, J] = fight(); J.x = S1.x + 600; const w0 = S1.wind; run(1, JUMP); const st = S1.state; const a1 = apex(S1); out.jump = { state: st, apex: a1, landed: S1.state, wind: Math.round(w0 - D.CFG.JUMP_COST), windBack: S1.wind };
  [S1, J] = fight(); J.x = S1.x + 600; run(1, JUMP); run(18); run(1, JUMP); const a2 = apex(S1); out.double = { apex: a2, jumps: S1.jumps };
  [S1, J] = fight(); J.x = S1.x + 600; run(1, JUMP); run(1); run(1, JUMP); run(1); run(1, JUMP); run(1); out.triple = S1.jumps;
  [S1, J] = fight(); J.x = S1.x + 600; run(1, JUMP); run(14); const xb = S1.x; run(1, {held:{left:true}, pressed:{sig:true}}); run(10); out.airBack = xb - S1.x;
  [S1, J] = fight(); S1.x = D.CFG.WALL_L + 5; J.x = S1.x + 600; run(1, JUMP); run(8); run(1, JUMP); out.wall = { vx: S1.vx > 0, kicked: S1.wallKicked };
  [S1, J] = fight({arena:'AR_GRAND'}); const p = G.pillars.find(p => p.own === undefined); S1.x = p.x - p.rx - 30; S1.z = p.z; J.x = S1.x - 700; run(1, JUMP); run(6); run(1, JUMP); out.pillar = { kicked: S1.wallKicked, vx: S1.vx < 0 };
  [S1, J] = fight(); J.x = S1.x + 600; run(1, JUMP); let lag = 0; for (let i = 0; i < 80; i++) { run(1); if (S1.state === 'ST_LAND') lag++; } out.lag = lag;
  [S1, J] = fight(); J.x = S1.x + 600; S1.wind = 10; run(1, JUMP); out.noWind = S1.state;
  // 空中三招
  [S1, J] = fight(); J.x = S1.x + 90; run(1, JUMP); run(22); run(1, L); out.al = S1.move && S1.move.id; run(12); out.alHit = !!S1.chain;
  [S1, J] = fight(); J.x = S1.x + 170; run(1, JUMP); run(10); run(1, H); out.ah = S1.move && S1.move.id; let bounced = false; for (let i = 0; i < 50; i++) { run(1); if (S1.state === 'ST_AIR' && S1.vy < 0 && S1.chain) bounced = true; } out.dive = { hit: J.hp < J.maxHp, bounced };
  [S1, J] = fight(); J.x = S1.x + 900; run(1, JUMP); run(12); run(1, H); for (let i = 0; i < 60 && S1.state !== 'ST_LAND'; i++) run(1); out.diveMiss = { state: S1.state, stun: S1.stun };
  [S1, J] = fight(); J.x = S1.x + 400; run(1, JUMP); run(16); run(1, S); out.as = S1.move && S1.move.id; run(10); const e = G.ents.find(e => e.id === 'SK' && e.owner === S1); out.asProj = e ? { vh: e.vh, falling: e.vh > 0, cd: S1.cd.S > 0 } : null;
  // 反拆招：对手连段中提前按拆招，隼变招 → 拆空
  [S1, J] = fight(); J.x = S1.x + 95; J.brk = 100; run(1, L); run(5); out.chain0 = !!S1.chain; run(1, JUMP); run(4); run(1, L); out.feintStart = S1.move && S1.move.id; run(1); run(1, JUMP); run(1); out.feint = { state: S1.state, move: S1.move && S1.move.id };
  run(1, n0, {held:{}, pressed:{brk:true}}); out.feintChai = { lock: J.chaiLock > G.frame, chained: !!J.chainedBy };
  // 空中抓不到
  [S1, J] = fight(); J.x = S1.x + 70; run(1, JUMP); run(8); run(1, n0, {held:{left:true}, pressed:{h:true}}); run(2); out.throwAir = J.move && J.move.id;
  // 对空：只有对手是腾空的隼时，重击才改
  [S1, J] = fight(); J.x = S1.x + 120; run(1, JUMP); run(14); run(1, n0, H); out.aa = J.move && J.move.id; run(30); out.aaHit = S1.hp < S1.maxHp;
  [S1, J] = fight(); J.x = S1.x + 120; run(1, n0, H); out.groundH = J.move && J.move.id;
  [S1, J] = fight({p1:'CH_LAN'}); J.x = S1.x + 120; S1.y -= 150; S1.vy = -1; S1.state = 'ST_FALL'; run(1, n0, H); out.otherAirH = J.move && J.move.id;
  [S1, J] = fight({p2:'CH_PAN'}); J.x = S1.x + 120; run(1, JUMP); run(14); run(1, n0, H); out.aaPan = J.move && J.move.id;
  // 掠空换边、退风
  [S1, J] = fight(); J.x = S1.x + 110; const side0 = Math.sign(J.x - S1.x); run(1, {held:{right:true}, pressed:{s:true}}); run(60); out.leap = { move: 'FS', crossed: Math.sign(J.x - S1.x) !== side0, hp: S1.hp === S1.maxHp, state: S1.state };
  [S1, J] = fight(); J.x = S1.x + 90; const x0 = S1.x; run(1, {held:{left:true}, pressed:{s:true}}); run(4); const inv = S1.inv > 0; run(50); out.back = { away: x0 - S1.x, inv };
  // 确定性
  const play = () => { D.startMatch({mode:'pvp', p1:'CH_SUN', p2:'CH_SUN', stage:'STG_02', seed: 9, arena:'AR_GRAND'}); G.paused = true; let s = 4321; const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
    const keys = ['left','right','up','down','l','h','s','brk','fin','ast','ev','sig'], inp = () => { const o = {held:{}, pressed:{}}; for (const k of keys) { if (rnd() < .3) o.held[k] = true; if (rnd() < (k === 'sig' ? .12 : .05)) o.pressed[k] = true; } return o; };
    const hs = []; for (let i = 0; i < 3000; i++) { G.frame++; D.simStep(inp(), inp()); if (i % 500 === 499) hs.push(D.lsHashOf()); if (i % 7 === 0) D.render(); } return hs.join(','); };
  out.det = [play(), play()];
  // 电脑对电脑
  let s = 99; const real = Math.random; Math.random = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  const ev = {}; D.on('EV_MECH', e => { if (e.text.startsWith('踏风') || e.text === '对空重击') ev[e.text] = (ev[e.text] || 0) + 1; });
  for (let k = 0; k < 6; k++) { D.CFG.AI_LEVEL = 2; D.startMatch({mode:'cpu', p1:'CH_SUN', p2: k % 2 ? 'CH_JIN' : 'CH_YUE', stage:'STG_01', seed: 31 + k, ai: 2}); G.autoP1 = true; let t = 0; while (G.page === 'PG_BATTLE' && t < 60 * 60 * 6) { D.step(); t++; if (t % 40 === 0) D.render(); } }
  Math.random = real; out.ai = ev;
  return out; }"""


async def main():
    async with async_playwright() as p:
        chrome = os.environ.get("CHROME")
        b = await p.chromium.launch(**({"executable_path": chrome} if chrome else {}))
        errors = []
        ctx = await b.new_context(viewport={"width": 1280, "height": 720}, service_workers="block")
        await ctx.route("**/*", local_only)
        pg = await ctx.new_page()
        pg.on("pageerror", lambda e: errors.append(str(e)))
        await pg.goto(URL)
        await pg.wait_for_selector("#tSpot canvas")
        r = await pg.evaluate(SIM)
        for k, v in r.items():
            print(k, v)
        assert r["jump"]["state"] == "ST_AIR" and 150 <= r["jump"]["apex"] <= 210 and r["jump"]["landed"] == "ST_IDLE" and r["jump"]["windBack"] == 100, r["jump"]
        assert r["double"]["apex"] > r["jump"]["apex"] + 60 and r["triple"] == 2, (r["double"], r["triple"])
        assert r["airBack"] > 40, r["airBack"]
        assert r["wall"] == {"vx": True, "kicked": True} and r["pillar"] == {"kicked": True, "vx": True}, (r["wall"], r["pillar"])
        assert 4 <= r["lag"] <= 8 and r["noWind"] != "ST_AIR", (r["lag"], r["noWind"])
        assert r["al"] == "MV_SUN_AL" and r["alHit"], r
        assert r["ah"] == "MV_SUN_AH" and r["dive"] == {"hit": True, "bounced": True}, r["dive"]
        assert r["diveMiss"]["state"] == "ST_LAND" and r["diveMiss"]["stun"] >= 7, r["diveMiss"]
        assert r["as"] == "MV_SUN_AS" and r["asProj"]["falling"] and r["asProj"]["cd"], (r["as"], r["asProj"])
        assert r["chain0"] and r["feintStart"] == "MV_SUN_AL" and r["feint"]["state"] == "ST_AIR" and r["feint"]["move"] is None, r["feint"]
        assert r["feintChai"]["lock"] and r["feintChai"]["chained"], r["feintChai"]
        assert r["throwAir"] != "MV_THROW", r["throwAir"]
        assert r["aa"] == "MV_JIN_H_AA" and r["aaHit"], (r["aa"], r["aaHit"])
        assert r["groundH"] == "MV_JIN_H" and r["otherAirH"] == "MV_JIN_H", (r["groundH"], r["otherAirH"])
        assert r["aaPan"] == "MV_PAN_H_AA", r["aaPan"]
        assert r["leap"]["crossed"] and r["leap"]["state"] == "ST_IDLE", r["leap"]
        assert r["back"]["away"] > 120 and r["back"]["inv"], r["back"]
        assert r["det"][0] == r["det"][1], r["det"]
        assert r["ai"].get("对空重击", 0) > 0 and r["ai"].get("踏风 · 二段跳", 0) + r["ai"].get("踏风 · 掠空", 0) > 0, r["ai"]

        phone = await b.new_context(viewport={"width": 844, "height": 390}, has_touch=True, is_mobile=True, service_workers="block")
        await phone.route("**/*", local_only)
        m = await phone.new_page()
        m.on("pageerror", lambda e: errors.append("phone " + str(e)))
        await m.goto(URL)
        await m.wait_for_selector("#tSpot canvas")
        await m.evaluate("() => { const D = DUANLIAN, G = D.G; D.startMatch({mode:'cpu', stage:'STG_01', seed: 7, p1:'CH_SUN', p2:'CH_LAN'}); for (let i = 0; i < 100; i++) D.step(); G.paused = false; }")
        await m.wait_for_timeout(400)
        labels = "() => Object.fromEntries([...document.querySelectorAll('#touch .pad.r button')].map(b => [b.dataset.k, [b.getBoundingClientRect().width > 0, b.getAttribute('aria-label')]]))"
        ground = await m.evaluate(labels)
        await m.evaluate("() => { const f = DUANLIAN.G.f[0]; DUANLIAN.G.running = false; f.y -= 120; f.vy = -2; f.state = 'ST_AIR'; f.jumps = 1; }")
        await m.evaluate("() => DUANLIAN.G.running = true")
        await m.wait_for_timeout(120)
        air = await m.evaluate(labels)
        print("phone ground", ground, "\nphone air", air)
        assert ground["sig"][0] and ground["sig"][1] == "跳" and ground["ev"][0], ground
        assert air["l"][1] == "啄" and air["h"][1] == "下踢" or air["sig"][1] == "跳", air
        print("errors", errors)
        assert not errors, errors
        await b.close()
        print("jump OK")


asyncio.run(main())
