"""3D 画面原型：截图 + 帧率（电脑 1440×900、手机横屏 844×390）。
用法：在仓库根目录 python -m http.server 8765，然后
      CHROME="C:/Program Files/Google/Chrome/Application/chrome.exe" python dev/proto3d_shots.py [http://127.0.0.1:8765]
截图和 perf.json 存到 dev/proto3d-shots/。手机那一轮只是电脑上的模拟（视口 844×390、像素比 3、CPU 降速 4 倍），GPU 还是这台电脑的。"""
import asyncio, json, os, sys
from playwright.async_api import async_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8765").rstrip("/")
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "proto3d-shots")
os.makedirs(OUT, exist_ok=True)
SECS = float(os.environ.get("SECS", "6"))
D = "document.querySelector('#game').contentWindow.DUANLIAN"
GY = f"(z => {{ const C = {D}.CFG; return C.Z_Y0 + (C.Z_Y1 - C.Z_Y0) * Math.max(0, Math.min(C.Z_MAX, z)) / C.Z_MAX; }})"


async def open_proto(pg, q, errs):
    await pg.goto(f"{BASE}/dev/proto3d.html?{q}")
    await pg.wait_for_function("window.PROTO && PROTO.ready", timeout=40000)
    await pg.wait_for_timeout(2500)   # 开场横幅、镜头归位


async def wait_state(pg, js, timeout=45000):
    try:
        await pg.wait_for_function(f"(() => {{ const G = {D}.G, gy = {GY}; return G.page === 'PG_BATTLE' && ({js}); }})()", timeout=timeout, polling=16)
        return True
    except Exception:
        return False


async def shot(pg, name, note=""):
    await pg.screenshot(path=os.path.join(OUT, name), type="jpeg", quality=86)
    st = await pg.evaluate(f"(() => {{ const G = {D}.G, gy = {GY}; return G.f.map(f => ({{ ch: f.ch.id, x: Math.round(f.x), z: Math.round(f.z), h: Math.round(gy(f.z) - f.y), st: f.state }})); }})()")
    print(f"  shot {name} {note} {json.dumps(st, ensure_ascii=False)}")


async def perf(pg, label, res):
    await pg.wait_for_timeout(1500)
    r = await pg.evaluate(f"PROTO.sample({int(SECS * 1000)})")
    r = {k: (round(v, 2) if isinstance(v, float) else v) for k, v in r.items()}
    res[label] = r
    print(f"  perf {label}: 3D {r['fps']} 帧/秒 · p95 间隔 {r['p95']} ms · 慢帧 {round(r['slow'] * 100, 1)}% · 3D 每帧 CPU {r['ms3d']} ms (p95 {r['ms3dP95']}) · 模拟 {r['sim']} 步/秒 · 绘制调用 {r['calls']} · 三角形 {r['tris']} · 像素比 {r['dpr']} · {r['size']}")


async def perf_2d(pg, label, res):
    """只看 2D：3D 不画，量原版自己的绘制帧率（camT 每画一帧换一次）"""
    await pg.wait_for_timeout(1500)
    r = await pg.evaluate(f"""(async () => {{ const W = document.querySelector('#game').contentWindow, G = W.DUANLIAN.G; let n = 0, last = G.camT, t0 = performance.now(), f0 = G.frame, iv = [], lt = 0;
      await new Promise(done => {{ const k = now => {{ if (G.camT !== last) {{ last = G.camT; n++; if (lt) iv.push(now - lt); lt = now; }} if (performance.now() - t0 < {int(SECS * 1000)}) W.requestAnimationFrame(k); else done(); }}; W.requestAnimationFrame(k); }});
      iv.sort((a, b) => a - b); const sec = (performance.now() - t0) / 1000;
      return {{ paint2d: n / sec, p95: iv[Math.floor(iv.length * .95)] || 0, sim: (G.frame - f0) / sec }}; }})()""")
    r = {k: round(v, 2) for k, v in r.items()}
    res[label] = r
    print(f"  perf {label}: 原版 {r['paint2d']} 帧/秒 · p95 间隔 {r['p95']} ms · 模拟 {r['sim']} 步/秒")


async def main():
    res, errs = {}, []
    async with async_playwright() as p:
        chrome = os.environ.get("CHROME")
        args = ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=d3d11"]
        b = await p.chromium.launch(executable_path=chrome, args=args) if chrome else await p.chromium.launch(args=args)

        # ---------- 电脑 1440×900 ----------
        print("电脑 1440×900")
        ctx = await b.new_context(viewport={"width": 1440, "height": 900})
        pg = await ctx.new_page()
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await open_proto(pg, "p1=CH_JIN&p2=CH_LAN&stage=STG_01&seed=3&q=high&dbg=1", errs)
        res["gpu"] = await pg.evaluate("PROTO.gl()")
        print("  GPU", res["gpu"])
        await wait_state(pg, "G.f.some(f => f.state === 'ST_ATTACK') && G.f.some(f => f.swoosh && f.swoosh.length > 3)")
        await shot(pg, "desktop-both.jpg", "并排 · 出招")
        await wait_state(pg, "G.f.some(f => gy(f.z) - f.y > 40)")
        await shot(pg, "desktop-launch.jpg", "被打飞")
        await perf(pg, "desktop_both_high", res)
        await pg.click('[data-k="q"] [data-v="low"]'); await perf(pg, "desktop_both_low", res)
        await pg.click('[data-k="cam"] [data-v="angle"]'); await pg.click('[data-k="q"] [data-v="high"]')
        await pg.wait_for_timeout(1500)
        await shot(pg, "desktop-angle.jpg", "斜看镜头")
        await pg.click('[data-k="cam"] [data-v="side"]')

        # 纵深：两人错开（侧闪）
        await open_proto(pg, "p1=CH_YING&p2=CH_SHUANG&stage=STG_04&seed=11&q=high&dbg=1", errs)
        ok = await wait_state(pg, "Math.abs(G.f[0].z - G.f[1].z) > 35")
        await shot(pg, "desktop-depth.jpg", "纵深错开" if ok else "（没等到错开）")
        await pg.click('[data-k="cam"] [data-v="angle"]'); await pg.wait_for_timeout(300)
        await wait_state(pg, "Math.abs(G.f[0].z - G.f[1].z) > 35")
        await shot(pg, "desktop-depth-angle.jpg", "纵深错开 · 斜看")

        # 隼起跳（大决斗场：石柱、道具）
        await open_proto(pg, "p1=CH_SUN&p2=CH_PAN&arena=AR_GRAND&stage=STG_03&seed=5&q=high&dbg=1", errs)
        ok = await wait_state(pg, "G.f.some(f => f.ch.id === 'CH_SUN' && gy(f.z) - f.y > 90)", 60000)
        await shot(pg, "desktop-jump.jpg", "隼在空中" if ok else "（没等到起跳）")
        await pg.click('[data-k="cam"] [data-v="angle"]'); await pg.wait_for_timeout(1200)
        await shot(pg, "desktop-grand-angle.jpg", "大决斗场 · 斜看")

        # 傀：两个身体
        await open_proto(pg, "p1=CH_KUI&p2=CH_LEI&stage=STG_05&seed=8&q=high&dbg=1", errs)
        ok = await wait_state(pg, "G.f.some(f => f.pup && f.pup.state !== 'broken' && Math.abs(f.pup.x - f.x) > 120)", 60000)
        await shot(pg, "desktop-puppet.jpg", "傀儡离身" if ok else "（没等到傀儡）")

        # 只看 3D（原版每秒只画 1 帧，量 3D 自己）/ 只看 2D
        await open_proto(pg, "p1=CH_JIN&p2=CH_LAN&stage=STG_01&seed=3&q=high&view=3d&solo=1", errs)
        await perf(pg, "desktop_3d_only_high", res)
        await shot(pg, "desktop-3d-only.jpg", "只看 3D")
        await pg.click('[data-k="q"] [data-v="low"]'); await perf(pg, "desktop_3d_only_low", res)
        await open_proto(pg, "p1=CH_JIN&p2=CH_LAN&stage=STG_01&seed=3&view=2d", errs)
        await perf_2d(pg, "desktop_2d_only", res)
        await ctx.close()

        # ---------- 手机横屏 844×390（模拟） ----------
        print("手机横屏 844×390（像素比 3、CPU 降速 4 倍）")
        ctx = await b.new_context(viewport={"width": 844, "height": 390}, device_scale_factor=3, is_mobile=True, has_touch=True)
        pg = await ctx.new_page()
        pg.on("pageerror", lambda e: errs.append(str(e)))
        cdp = await ctx.new_cdp_session(pg)
        await cdp.send("Emulation.setCPUThrottlingRate", {"rate": 4})
        await open_proto(pg, "p1=CH_JIN&p2=CH_LAN&stage=STG_01&seed=3&q=low", errs)
        await wait_state(pg, "G.f.some(f => f.state === 'ST_ATTACK')")
        await shot(pg, "phone-both.jpg", "并排")
        await perf(pg, "phone_both_low", res)
        await open_proto(pg, "p1=CH_JIN&p2=CH_LAN&stage=STG_01&seed=3&q=low&view=3d&solo=1", errs)
        await perf(pg, "phone_3d_only_low", res)
        await shot(pg, "phone-3d-only.jpg", "只看 3D")
        await pg.click('[data-k="q"] [data-v="high"]'); await perf(pg, "phone_3d_only_high", res)
        await open_proto(pg, "p1=CH_JIN&p2=CH_LAN&stage=STG_01&seed=3&view=2d", errs)
        await perf_2d(pg, "phone_2d_only", res)
        await cdp.send("Emulation.setCPUThrottlingRate", {"rate": 1})
        await open_proto(pg, "p1=CH_JIN&p2=CH_LAN&stage=STG_01&seed=3&q=low&view=3d&solo=1", errs)
        await perf(pg, "phone_3d_only_low_nothrottle", res)
        await ctx.close()
        await b.close()

    res["errors"] = errs[:20]
    with open(os.path.join(OUT, "perf.json"), "w", encoding="utf-8") as f:
        json.dump(res, f, ensure_ascii=False, indent=1)
    print("页面错误", errs[:5] or "无")


asyncio.run(main())
