"""专属键 · 傀缠丝（协议 23）测试，不联网：傀儡常驻 / 换手 / 丝线长度 / 傀儡打出的伤害缠丝 / 挣脱结算 /
本体引爆 / 傀儡出手能被拆招 / 打傀儡掉本体血 / 傀儡毁掉断线与唤傀 / 收线夹击 / 本体挨打控制权回来 /
带换手随机输入的确定性 / 电脑会用傀儡 / 844×390 触屏按键。
用法：仓库根目录 python3 -m http.server 8765，然后 python3 dev/test_puppet.py（CHROME=浏览器路径 可选）"""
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
  const fight = (o = {}) => { D.startMatch({mode:'pvp', stage:'STG_01', seed: 7, p1:'CH_KUI', p2:'CH_JIN', ...o}); G.paused = true; run(95); return [G.f[0], G.f[1]]; };
  const SIG = {held:{}, pressed:{sig:true}}, L = {held:{}, pressed:{l:true}}, H = {held:{}, pressed:{h:true}}, BRK = {held:{}, pressed:{brk:true}};
  const until = (cond, max = 120) => { for (let i = 0; i < max; i++) { if (cond()) return true; run(1); } return false; };
  // 摆位：本体在左，傀儡在对手左边 70
  const set = (K, J, body, op, pup) => { K.x = body; J.x = op; K.pup.x = pup; K.pup.z = J.z = K.z; };

  let [K, J] = fight(); out.start = { pup: !!K.pup, hp: K.pup && K.pup.hp, ctl: K.ctl };
  J.x = K.x + 600; const bx = K.x, px = K.pup.x; run(1, SIG); const ctl1 = K.ctl; run(20, {held:{right:true}, pressed:{}}); const moved = K.pup.x - px, still = K.x === bx; run(1, SIG); out.swap = { ctl1, moved, still, back: K.ctl };
  run(1, SIG); run(200, {held:{left:true}, pressed:{}}); out.thread = Math.abs(K.pup.x - K.x);

  [K, J] = fight(); set(K, J, 500, 900, 830); run(1, SIG); run(1, L); until(() => !!K.chain, 20);
  out.silk = { move: K.chain && K.chain.byPup, silk: K.chain ? K.chain.silk : 0, hp: J.hp === J.maxHp, mine: J.chainedBy === K };
  const s0 = K.chain.silk; until(() => !K.chain, 200); out.settle = { drop: J.maxHp - J.hp, silk: s0 };

  [K, J] = fight(); set(K, J, 760, 900, 830); run(1, SIG); run(1, L); until(() => !!K.chain, 20); const s1 = K.chain.silk, h1 = J.hp; run(1, SIG); run(1, L); until(() => K.chain && !K.chain.silk || !K.chain, 30);
  out.burst = { silk: s1, drop: h1 - J.hp, bursts: K.stats.bursts || 0, left: K.chain ? K.chain.silk : -1 };

  [K, J] = fight(); J.brk = 100; set(K, J, 500, 900, 830); run(1, SIG); run(1, L); until(() => !!K.chain, 20); run(1, L);
  const seen = until(() => K.pup.state === 'attack' && K.pup.move.id === 'MV_KUI_P2' && K.pup.mt >= 1, 60); run(1, n0, BRK);
  out.chai = { seen, chain: !!K.chain, hp: J.hp === J.maxHp, pup: K.pup.state, body: K.state, breaks: J.stats.breaks };

  [K, J] = fight(); set(K, J, 300, 760, 680); const hp0 = K.hp, q0 = K.pup.hp; run(1, n0, L); run(14);
  out.struck = { pup: q0 - K.pup.hp, body: hp0 - K.hp, chained: !!J.chain };

  [K, J] = fight(); set(K, J, 300, 760, 680); K.pup.hp = 1; run(1, SIG); const before = K.ctl; run(1, n0, L); run(14);
  const broke = { before, state: K.pup.state, cut: K.cutT > 0, ctl: K.ctl };
  run(40); run(1, SIG); broke.noSwap = K.ctl; run(1, {held:{left:true}, pressed:{s:true}}); run(3); broke.noCall = K.pup.state === 'broken' && (!K.move || K.move.id !== 'MV_KUI_BS');
  J.x = K.x + 700; until(() => K.cutT === 0, 500); run(40); run(1, {held:{left:true}, pressed:{s:true}}); run(30); broke.called = { state: K.pup.state, hp: K.pup.hp };
  out.broke = broke;

  [K, J] = fight(); set(K, J, 600, 820, 1000); const jx = J.x; run(1, {held:{right:true}, pressed:{s:true}}); const fs = K.move && K.move.id; until(() => J.chainedBy === K, 40); run(20);
  out.reel = { fs, hit: J.hp < J.maxHp, pulled: jx - J.x, pupBack: Math.abs(K.pup.x - K.x) };

  [K, J] = fight(); set(K, J, 600, 700, 400); run(1, SIG); const c0 = K.ctl; run(1, n0, L); run(14); out.hitBody = { c0, ctl: K.ctl, chained: !!K.chainedBy };

  // 傀儡毁着的时候，前 + 特技改出丝弹（不会卡住按键）
  [K, J] = fight(); J.x = K.x + 400; K.pup.hp = 0; K.pup.state = 'broken'; run(1, {held:{right:true}, pressed:{s:true}}); out.deadFS = K.move && K.move.id;

  const play = () => { D.startMatch({mode:'pvp', p1:'CH_KUI', p2:'CH_KUI', stage:'STG_02', seed: 9, arena:'AR_GRAND'}); G.paused = true; let s = 4321; const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
    const keys = ['left','right','up','down','l','h','s','brk','fin','ast','ev','sig'], inp = () => { const o = {held:{}, pressed:{}}; for (const k of keys) { if (rnd() < .3) o.held[k] = true; if (rnd() < (k === 'sig' ? .06 : .05)) o.pressed[k] = true; } return o; };
    const hs = []; for (let i = 0; i < 3000; i++) { G.frame++; D.simStep(inp(), inp()); if (i % 500 === 499) hs.push(D.lsHashOf()); if (i % 7 === 0) D.render(); } return hs.join(','); };
  out.det = [play(), play()];
  // 电脑对电脑
  let s = 99; const real = Math.random; Math.random = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  const ev = {}; D.on('EV_MECH', e => { if (e.text.startsWith('缠丝')) { const k = e.text.replace(/ \d+$/, ''); ev[k] = (ev[k] || 0) + 1; } });
  for (let k = 0; k < 6; k++) { D.CFG.AI_LEVEL = 2; D.startMatch({mode:'cpu', p1:'CH_KUI', p2: ['CH_JIN', 'CH_YUE', 'CH_KUI'][k % 3], stage:'STG_01', seed: 31 + k, ai: 2}); G.autoP1 = true; let t = 0; while (G.page === 'PG_BATTLE' && t < 60 * 60 * 6) { D.step(); t++; if (t % 40 === 0) D.render(); } }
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
        assert r["start"] == {"pup": True, "hp": 450, "ctl": "body"}, r["start"]
        assert r["swap"]["ctl1"] == "pup" and r["swap"]["moved"] > 80 and r["swap"]["still"] and r["swap"]["back"] == "body", r["swap"]
        assert r["thread"] <= 480.5, r["thread"]
        assert r["silk"]["move"] and r["silk"]["silk"] > 15 and r["silk"]["hp"] and r["silk"]["mine"], r["silk"]
        assert abs(r["settle"]["drop"] - r["settle"]["silk"]) < 1, r["settle"]
        assert r["burst"]["bursts"] == 1 and r["burst"]["left"] in (0, -1) and r["burst"]["drop"] > r["burst"]["silk"] * 1.14, r["burst"]
        c = r["chai"]
        assert c["seen"] and not c["chain"] and c["hp"] and c["pup"] == "hit" and c["body"] != "ST_REPELLED" and c["breaks"] == 1, c
        assert r["struck"]["pup"] > 30 and abs(r["struck"]["body"] - r["struck"]["pup"] * .4) < 1 and not r["struck"]["chained"], r["struck"]
        k = r["broke"]
        assert k["before"] == "pup" and k["state"] == "broken" and k["cut"] and k["ctl"] == "body" and k["noSwap"] == "body" and k["noCall"], k
        assert k["called"]["state"] != "broken" and k["called"]["hp"] == 450, k["called"]
        e = r["reel"]
        assert e["fs"] == "MV_KUI_FS" and e["hit"] and e["pulled"] > 40 and e["pupBack"] < 80, e
        assert r["hitBody"] == {"c0": "pup", "ctl": "body", "chained": True}, r["hitBody"]
        assert r["deadFS"] == "MV_KUI_S", r["deadFS"]
        assert r["det"][0] == r["det"][1], r["det"]
        for want in ("缠丝 · 换手到傀儡", "缠丝 · 引爆", "缠丝 · 傀儡挨打", "缠丝 · 收线"):
            assert r["ai"].get(want, 0) > 0, (want, r["ai"])

        phone = await b.new_context(viewport={"width": 844, "height": 390}, has_touch=True, is_mobile=True, service_workers="block")
        await phone.route("**/*", local_only)
        m = await phone.new_page()
        m.on("pageerror", lambda e: errors.append("phone " + str(e)))
        await m.goto(URL)
        await m.wait_for_selector("#tSpot canvas")
        await m.evaluate("() => { const D = DUANLIAN, G = D.G; D.startMatch({mode:'cpu', stage:'STG_01', seed: 7, p1:'CH_KUI', p2:'CH_LAN'}); for (let i = 0; i < 100; i++) D.step(); G.f[1].x = G.f[0].x + 600; G.paused = false; }")
        await m.wait_for_timeout(400)
        labels = "() => Object.fromEntries([...document.querySelectorAll('#touch .pad.r button')].map(b => [b.dataset.k, [b.getBoundingClientRect().width > 0, b.getAttribute('aria-label')]]))"
        inactive = "() => ['s', 'ev'].map(k => document.querySelector(`#touch button[data-k=${k}]`).getAttribute('aria-disabled'))"
        body = await m.evaluate(labels)
        assert await m.evaluate(inactive) == ["false", "false"]
        await m.evaluate("() => { DUANLIAN.G.ai[1].think = () => ({held:{}, pressed:{}}); DUANLIAN.G.f[0].ctl = 'pup'; }")
        await m.wait_for_timeout(250)
        pup = await m.evaluate(labels)
        print("phone body", body, "\nphone puppet", pup)
        assert body["sig"] == [True, "换手"] and body["ev"][0], body
        assert pup["l"][1] == "爪" and pup["h"][1] == "扑" and pup["sig"][1] == "回本体", pup
        assert await m.evaluate(inactive) == ["true", "true"]
        await m.evaluate("DUANLIAN.G.f[0].ctl = 'body'")
        await m.wait_for_function("() => ['s', 'ev'].every(k => document.querySelector(`#touch button[data-k=${k}]`).getAttribute('aria-disabled') === 'false')")
        print("errors", errors)
        assert not errors, errors
        await b.close()
        print("puppet OK")


asyncio.run(main())
