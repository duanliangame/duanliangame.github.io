"""专属键 · 磐举盾（协议 21）测试，不联网：格挡 / 盾反 / 破盾 / 背后与投技与落雷挡不住 / 盾击 / 不能闪避 /
盾推与撞墙 / 立盾收盾到时收回 / 推势七成 / 回合清场 / 带专属键随机输入的确定性 / 电脑会挡也会投 / 844×390 触屏按键。
用法：仓库根目录 python3 -m http.server 8765，然后 python3 dev/test_guard.py（CHROME=浏览器路径 可选）"""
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
  const fight = (o = {}) => { D.startMatch({mode:'pvp', stage:'STG_01', seed: 7, p1:'CH_PAN', p2:'CH_JIN', ...o}); G.paused = true; run(95); return [G.f[0], G.f[1]]; };
  const H = {held:{sig:true}, pressed:{}}, Hd = {held:{sig:true}, pressed:{sig:true}}, light = {held:{}, pressed:{l:true}}, special = {held:{}, pressed:{s:true}};
  let [P, J] = fight(); J.x = P.x + 105; run(1, Hd); run(30, H); out.guard = { state: P.state, sh: P.sh };
  run(1, H, light); run(14, H); out.block = { lost: P.maxHp - P.hp, sh: P.sh, cancel: J.blockHit, tug: G.tug };
  [P, J] = fight(); J.x = P.x + 105; run(40, H); run(30); const t0 = G.tug; run(1, n0, light); run(2); run(1, Hd); run(10, H);
  out.perfect = { jin: J.state, sh: P.sh, tug: G.tug - t0, parries: P.stats.parries };
  // 放下马上又按：不算盾反
  [P, J] = fight(); J.x = P.x + 105; run(10, H); run(3); J.x = P.x + 105; run(1, n0, light); run(2); run(1, Hd); run(10, H); out.mash = { perfect: P.stats.pblocks || 0, jin: J.state };
  [P, J] = fight(); J.x = P.x + 110; run(30, H); for (let i = 0; i < 12 && !P.gBroken; i++) { J.x = P.x + 110; run(1, H, {held:{}, pressed:{h:true}}); run(34, H); }
  out.broke = { broken: P.gBroken, state: P.state, sh: P.sh }; run(1, H); out.broke.guardAgain = P.state === 'ST_GUARD'; run(400); out.broke.later = { broken: P.gBroken, sh: P.sh };
  [P, J] = fight(); run(20, H); J.x = P.x - 105; J.face = 1; run(1, H, light); run(12, H); out.back = P.maxHp - P.hp;
  [P, J] = fight(); run(20, H); J.x = P.x + 80; run(1, H, {held:{left:true}, pressed:{h:true}}); run(14, H); out.throw = !!J.chain;
  [P, J] = fight({p2:'CH_JIN'}); J.x = P.x + 420; run(20, H); run(1, H, special); run(60, H); out.proj = { lost: P.maxHp - P.hp, sh: P.sh };
  [P, J] = fight({p2:'CH_LEI'}); J.x = P.x + 420; run(20, H); run(1, H, special); run(70, H); out.strike = P.maxHp - P.hp;
  [P, J] = fight(); J.x = P.x + 105; run(30, H); run(1, {held:{sig:true}, pressed:{l:true}}); run(1, H); out.bash = P.move && P.move.id;
  [P, J] = fight(); run(1, {held:{}, pressed:{ev:true}}); run(1); out.evade = P.move ? P.move.id : null;
  run(1, {held:{down:true}, pressed:{down:true}}); run(1); run(1, {held:{down:true}, pressed:{down:true}}); run(1); out.side = P.move ? P.move.id : null;
  [P, J] = fight(); J.x = P.x + 110; const jx = J.x; run(1, {held:{right:true}, pressed:{s:true}}); run(50); out.shove = J.x - jx;
  [P, J] = fight(); J.x = D.CFG.WALL_R - 60; P.x = J.x - 110; const tw = G.tug; run(1, {held:{right:true}, pressed:{s:true}}); run(20); out.wall = { tug: G.tug - tw, state: J.state };
  [P, J] = fight({p2:'CH_JIN'}); J.x = P.x + 420; run(1, {held:{left:true}, pressed:{s:true}}); run(30);
  out.plant = { pillar: G.pillars.some(p => p.own === 0), planted: P.planted }; run(10, H); out.plant.noGuard = P.state !== 'ST_GUARD'; D.render();
  run(1, n0, special); run(60); out.plant.blocked = P.hp === P.maxHp; run(1, {held:{left:true}, pressed:{s:true}}); run(4); out.plant.picked = !P.planted && !G.pillars.some(p => p.own === 0);
  [P, J] = fight(); run(1, {held:{left:true}, pressed:{s:true}}); run(40); const mid = P.planted; run(300); out.expire = { mid, after: P.planted, pillars: G.pillars.length };
  [P, J] = fight(); J.x = P.x + 110; run(1, light); run(10); out.tugAtk = G.tug;
  [P, J] = fight(); run(1, {held:{left:true}, pressed:{s:true}}); run(20); const before = P.planted; J.hp = 0; G.rs = 'RS_KO'; G.rsT = 159; G.winner = P; P.wins = 1; run(2);
  out.newRound = { before, pillars: G.pillars.length, planted: G.f[0].planted };
  // 确定性：带专属键的随机输入跑两遍，哈希一致
  const play = () => { D.startMatch({mode:'pvp', p1:'CH_PAN', p2:'CH_PAN', stage:'STG_02', seed: 5, arena:'AR_GRAND'}); G.paused = true; let s = 777; const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
    const keys = ['left','right','up','down','l','h','s','brk','fin','ast','ev','sig'], inp = () => { const o = {held:{}, pressed:{}}; for (const k of keys) { if (rnd() < (k === 'sig' ? .45 : .3)) o.held[k] = true; if (rnd() < .05) o.pressed[k] = true; } return o; };
    const hs = []; for (let i = 0; i < 3000; i++) { G.frame++; D.simStep(inp(), inp()); if (i % 500 === 499) hs.push(D.lsHashOf()); if (i % 7 === 0) D.render(); } return hs.join(','); };
  out.det = [play(), play()];
  // 电脑对电脑：磐会挡，对手会用投技破盾
  let s = 99; const real = Math.random; Math.random = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  let blocks = 0, perfects = 0, throws = 0; D.on('EV_MECH', e => { if (e.text === '磐盾 · 格挡') blocks++; if (e.text === '磐盾 · 盾反') perfects++; });
  D.on('EV_THROW', e => { if (e.who === 1) throws++; });
  for (let k = 0; k < 6; k++) { D.CFG.AI_LEVEL = 2; D.startMatch({mode:'cpu', p1:'CH_PAN', p2:'CH_JIN', stage:'STG_01', seed: 31 + k, ai: 2}); G.autoP1 = true; let t = 0; while (G.page === 'PG_BATTLE' && t < 60 * 60 * 6) { D.step(); t++; } }
  Math.random = real; out.ai = { blocks, perfects, throws };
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
        assert r["guard"] == {"state": "ST_GUARD", "sh": 100}, r["guard"]
        assert r["block"]["lost"] == 0 and r["block"]["sh"] < 100 and not r["block"]["cancel"] and 4 < r["block"]["tug"] <= 6, r["block"]   # 之后每帧回中一点
        assert (r["perfect"]["jin"], r["perfect"]["sh"], r["perfect"]["parries"]) == ("ST_STAGGER", 100, 1) and 27 < r["perfect"]["tug"] <= 30, r["perfect"]
        assert r["mash"]["perfect"] == 0 and r["mash"]["jin"] != "ST_STAGGER", r["mash"]
        assert r["broke"]["broken"] and r["broke"]["state"] == "ST_CRUSH" and not r["broke"]["guardAgain"], r["broke"]
        assert not r["broke"]["later"]["broken"] and r["broke"]["later"]["sh"] == 100, r["broke"]
        assert r["back"] > 0 and r["throw"] and r["strike"] > 0, (r["back"], r["throw"], r["strike"])
        assert r["proj"]["lost"] == 0 and r["proj"]["sh"] < 100, r["proj"]
        assert (r["bash"], r["evade"], r["side"]) == ("MV_PAN_GB", None, None), r
        assert 190 <= r["shove"] <= 250, r["shove"]
        assert r["wall"]["state"] == "ST_STAGGER" and 25 < r["wall"]["tug"] < 35, r["wall"]
        assert all(r["plant"].values()), r["plant"]
        assert r["expire"] == {"mid": True, "after": False, "pillars": 0}, r["expire"]
        assert abs(r["tugAtk"] - 16 * .7) < .01, r["tugAtk"]   # 盾缘撞势 16，进攻只推七成
        assert r["newRound"] == {"before": True, "pillars": 0, "planted": False}, r["newRound"]
        assert r["det"][0] == r["det"][1], r["det"]
        assert r["ai"]["blocks"] > r["ai"]["perfects"] > 0 and r["ai"]["throws"] > 0, r["ai"]

        phone = await b.new_context(viewport={"width": 844, "height": 390}, has_touch=True, is_mobile=True, service_workers="block")
        await phone.route("**/*", local_only)
        m = await phone.new_page()
        m.on("pageerror", lambda e: errors.append("phone " + str(e)))
        await m.goto(URL)
        await m.wait_for_selector("#tSpot canvas")
        pads = {}
        for cid in ("CH_PAN", "CH_LING"):   # 铃没有专属键
            await m.evaluate("(cid) => { const D = DUANLIAN, G = D.G; D.startMatch({mode:'cpu', stage:'STG_01', seed: 7, p1: cid, p2:'CH_LAN'}); for (let i = 0; i < 100; i++) D.step(); }", cid)
            await m.wait_for_timeout(500)
            pads[cid] = await m.evaluate("() => Object.fromEntries([...document.querySelectorAll('#touch .pad.r button')].map(b => { const r = b.getBoundingClientRect(); return [b.dataset.k, { shown: r.width > 0, off: b.classList.contains('off'), right: r.right, bottom: r.bottom, top: r.top, x: r.x + r.width / 2, y: r.y + r.height / 2, d: r.width }]; }))")
        print("pads", {c: {k: (v["shown"], v["off"]) for k, v in p_.items() if k in ("ev", "sig")} for c, p_ in pads.items()})
        assert pads["CH_PAN"]["sig"]["shown"] and pads["CH_PAN"]["ev"]["off"] and not pads["CH_LING"]["sig"]["shown"] and not pads["CH_LING"]["ev"]["off"], pads
        sig = pads["CH_PAN"]["sig"]
        ev, light = pads["CH_PAN"]["ev"], pads["CH_PAN"]["l"]
        gap = lambda a, b: ((a["x"] - b["x"]) ** 2 + (a["y"] - b["y"]) ** 2) ** .5
        assert sig["right"] <= 844 and sig["top"] > 0 and gap(sig, ev) >= (sig["d"] + ev["d"]) / 2 - 1, (sig, ev)
        assert gap(sig, light) < gap(ev, light), (sig, ev, light)   # 磐不闪避：举盾换到拇指圈内，灰掉的「闪」让到外圈
        print("errors", errors)
        assert not errors, errors
        await b.close()
        print("guard OK")


asyncio.run(main())
