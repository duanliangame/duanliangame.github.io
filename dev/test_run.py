"""v5.9 测试（不联网）：跑步、转身跑、急停、冲刺接跑、大决斗场纵深、镜头上抬、确定性、手机横屏。
用法：仓库根目录 python3 -m http.server 8765，然后 python3 dev/test_run.py（SHOTS=目录 时保存截图）"""
import asyncio, json, os
from playwright.async_api import async_playwright

URL = os.environ.get("URL", "http://127.0.0.1:8765/index.html")
ROOT = URL.rsplit("/", 1)[0] + "/"
SHOTS = os.environ.get("SHOTS")


async def local_only(route):
    if route.request.url.startswith(ROOT):
        await route.continue_()
    else:
        await route.fulfill(status=200, body="")


SIM = r"""() => { const D = DUANLIAN, G = D.G, C = D.CFG, n0 = {held:{}, pressed:{}}, out = {};
  const run = (k, a = n0, b = n0) => { for (let i = 0; i < k; i++) { G.frame++; D.simStep(a, b); } };
  const fight = o => { D.startMatch({mode:'pvp', stage:'STG_01', seed: 7, p1:'CH_JIN', p2:'CH_LAN', ...o}); G.paused = true; run(95); return G.f[0]; };
  const R = {held:{right:true}, pressed:{}}, L = {held:{left:true}, pressed:{}}, r2 = v => Math.round(v * 100) / 100;
  let f = fight({}); const top = f.ch.walk * C.MOVE_MUL;
  run(C.RUN_DELAY - 2, R); out.walk = { v: r2(f.wv / top), running: f.running };
  run(14, R); out.run = { v: r2(f.wv / top), running: f.running, look: f.look };
  run(1); out.skid = { skid: f.skidT, state: f.state }; run(30); out.stop = { wv: f.wv, state: f.state, skid: f.skidT };
  run(8, L); out.back = { v: r2(f.wv / top), look: f.look, fv: f.fv, face: f.face, running: f.running };
  run(24, L); out.away = { v: r2(f.wv / top), look: f.look, fv: f.fv, face: f.face, running: f.running };
  run(1, {held:{left:true}, pressed:{l:true}}); run(4, L); out.atk = { state: f.state, fv: f.fv, face: f.face, look: f.look };
  // 冲刺接跑
  f = fight({}); f.x = 800; G.f[1].x = 2000;
  run(1, {held:{right:true}, pressed:{right:true}}); run(3); run(1, {held:{right:true}, pressed:{right:true}}); out.dash = f.move && f.move.id;
  run(18, R); out.dashRun = { state: f.state, running: f.running, v: r2(f.wv / top) };
  // 纵深
  const cross = (h, k) => { let n = 0; while (h.z < C.Z_MAX && n < 400) { run(1, {held:{down:true}, pressed:{}}); n++; } const front = h.y; let m = 0; while (h.z > 0 && m < 400) { run(1, {held:{up:true}, pressed:{}}); m++; } return { down: n, up: m, front, back: h.y }; };
  f = fight({}); out.classic = { zmax: C.Z_MAX, z: f.z, y: f.y, ...cross(f) };
  f = fight({arena:'AR_GRAND'}); out.grand = { zmax: C.Z_MAX, z: f.z, y: f.y, pillars: G.pillars.map(p => p.z), zones: G.zones.map(z => z.z), spots: G.itemSpots.map(s => s.z), ...cross(f) };
  f.x = 1500; G.f[1].x = 1900; run(80, {held:{down:true}, pressed:{}}); for (let i = 0; i < 80; i++) D.render(); out.grand.ly = G.camT.ly;
  f = fight({}); for (let i = 0; i < 80; i++) D.render(); out.classicLy = G.camT.ly;
  f.x = 1000; G.f[1].x = 1400; run(80, {held:{down:true}, pressed:{}}); for (let i = 0; i < 80; i++) D.render(); out.classicFrontLy = G.camT.ly;
  // v6.0：一前一后站到两头，两人都在画面里（脚不出底、头不进血条）
  const ends = arena => { const [a, b] = fight({arena}) && G.f; a.x = 1500; b.x = 1800; setZ0(a, 0); setZ0(b, C.Z_MAX); for (let i = 0; i < 120; i++) D.render(); const t = G.camT, sy = w => ((w - t.fy) * t.z + t.fy - t.ly) / 720;
    return { z: t.z, head: sy(a.y - 230 * (C.Z_SCALE0)), foot: sy(b.y) }; };
  const setZ0 = (h, z) => { h.z = z; h.y = C.Z_Y0 + (C.Z_Y1 - C.Z_Y0) * z / C.Z_MAX; };
  out.ends = { classic: ends(undefined), grand: ends('AR_GRAND') };
  // 确定性：同一串输入（含跑、转身、上下）跑两遍
  const play = arena => { D.startMatch({mode:'pvp', p1:'CH_YING', p2:'CH_YUE', stage:'STG_03', seed: 42, arena}); G.paused = true; let s = 777; const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
    const keys = ['left', 'right', 'up', 'down']; let a = {}, b = {}; const hs = [];
    for (let i = 0; i < 1800; i++) { if (i % 23 === 0) a = rnd() < .8 ? {[keys[Math.floor(rnd() * 4)]]: true} : {}; if (i % 31 === 0) b = rnd() < .8 ? {[keys[Math.floor(rnd() * 4)]]: true} : {};
      const pa = rnd() < .04 ? {l: true} : {}, pb = rnd() < .03 ? {h: true} : {}; G.frame++; D.simStep({held: a, pressed: pa}, {held: b, pressed: pb}); if (i % 300 === 299) hs.push(D.lsHashOf()); }
    return hs.join(','); };
  out.det = [play('AR_CLASSIC'), play('AR_CLASSIC'), play('AR_GRAND'), play('AR_GRAND')];
  return out; }"""


async def main():
    async with async_playwright() as p:
        chrome = os.environ.get("CHROME")   # 用本机 Chrome 时设 CHROME=路径
        b = await p.chromium.launch(**({"executable_path": chrome} if chrome else {}))
        errors = []
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        await pg.route("**/*", local_only)
        pg.on("pageerror", lambda e: errors.append(str(e)))
        await pg.goto(URL); await pg.wait_for_selector("#tSpot canvas")
        r = await pg.evaluate(SIM)
        print(json.dumps({k: v for k, v in r.items() if k != "det"}, ensure_ascii=False))
        assert r["walk"] == {"v": 1, "running": False}, r["walk"]
        assert r["run"] == {"v": 1.5, "running": True, "look": 0}, r["run"]
        assert r["skid"]["skid"] > 0 and r["skid"]["state"] == "ST_WALK", r["skid"]
        assert r["stop"] == {"wv": 0, "state": "ST_IDLE", "skid": 0}, r["stop"]
        assert r["back"] == {"v": -.8, "look": 0, "fv": 1, "face": 1, "running": False}, r["back"]   # 短按往回：面朝对手退步
        assert r["away"] == {"v": -1.2, "look": -1, "fv": -1, "face": 1, "running": True}, r["away"]   # 按久了：转身跑，判定朝向不变
        assert r["atk"]["state"] == "ST_ATTACK" and r["atk"]["fv"] == 1 and r["atk"]["look"] == 0, r["atk"]   # 出招转回对手
        assert r["dash"] == "MV_DASH" and r["dashRun"] == {"state": "ST_WALK", "running": True, "v": 1.5}, r
        c, g = r["classic"], r["grand"]
        assert (c["zmax"], c["z"], c["y"], c["front"], c["back"]) == (200, 100, 690, 780, 600), c   # v6.0：经典擂台纵深 100 → 200
        assert (g["zmax"], g["z"], g["y"], g["front"], g["back"]) == (400, 200, 780, 960, 600), g   # 大决斗场 200 → 400
        assert g["pillars"] == [120, 280] and g["zones"] == [200, 200, 200] and max(g["spots"]) == 328, g
        assert 1.2 < g["up"] / c["up"] < 1.8, (g["up"], c["up"])   # 纵深两倍、速度快两成：横穿时间约 1.7 倍
        assert g["ly"] > 150 and r["classicLy"] < 1 and r["classicFrontLy"] > 60, (g["ly"], r["classicLy"], r["classicFrontLy"])
        for k, e in r["ends"].items():
            assert e["head"] > .16 and e["foot"] < .99, (k, e)
        d = r["det"]
        assert d[0] == d[1] and d[2] == d[3] and d[0] != d[2] and len(d[0]) > 20, d
        if SHOTS:
            await pg.evaluate("DUANLIAN.go('PG_BATTLE')")
            await pg.screenshot(path=os.path.join(SHOTS, "run_grand_front.png"))
        # 手机横屏：大决斗场最外侧，脚在画面里
        ph = await b.new_page(viewport={"width": 844, "height": 390}, is_mobile=True, has_touch=True)
        await ph.route("**/*", local_only)
        ph.on("pageerror", lambda e: errors.append(str(e)))
        await ph.goto(URL); await ph.wait_for_selector("#tSpot canvas")
        foot = await ph.evaluate("""() => { const D = DUANLIAN, G = D.G, n0 = {held:{}, pressed:{}};
          D.startMatch({mode:'pvp', stage:'STG_01', seed: 7, p1:'CH_JIN', p2:'CH_LAN', arena:'AR_GRAND'}); D.go('PG_BATTLE'); G.paused = true;
          for (let i = 0; i < 180; i++) { G.frame++; D.simStep(i > 95 ? {held:{down:true}, pressed:{}} : n0, n0); D.render(); }
          const t = G.camT, f = G.f[0];
          const sy = ((f.y - t.fy) * t.z + t.fy - t.ly) / 720; return { z: f.z, sy, inView: sy < .98 }; }""")
        assert foot["z"] == 400 and foot["inView"], foot
        if SHOTS:
            await ph.screenshot(path=os.path.join(SHOTS, "run_phone_grand.png"))
        assert not errors, errors
        await b.close()
        print("test_run OK")

asyncio.run(main())
