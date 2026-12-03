"""装立绘提速（v4.8）：网慢时点「装备立绘」马上有反应、先存好装备、立绘后台下载并显示进度；刷新后立绘从本机缓存读，不再下载 7 MB。

先在仓库根目录启动 python -m http.server 8765，然后运行：python dev/test_skin_speed.py
立绘包 shop/portrait-edition.html 的下载人为放慢 4 秒（第一次）。"""
import asyncio, os
from pathlib import Path
from playwright.async_api import async_playwright, expect

URL = os.environ.get("URL", "http://127.0.0.1:8765/index.html"); ROOT = URL.rsplit("/", 1)[0] + "/"
HERE = Path(__file__).resolve().parent


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME"))
        ctx = await b.new_context(viewport={"width": 1280, "height": 720}, service_workers="block")
        hits = []

        async def route(r):
            u = r.request.url
            if not u.startswith(ROOT): return await r.fulfill(status=200, body="")
            if u.split("?")[0].endswith("shop/portrait-edition.html"):
                hits.append(u)
                if len(hits) == 1: await asyncio.sleep(4)   # 第一次下载很慢
            await r.continue_()
        await ctx.route("**/*", route)
        await ctx.add_init_script(path=str(HERE / "mock-supabase.js"))
        await ctx.add_init_script("new MutationObserver((ms, ob) => { const m = document.querySelector('meta[name=dl-ver]'); if (m) { localStorage.setItem('duanlian.notes.v1', 'v' + m.content); ob.disconnect(); } }).observe(document, { childList: true, subtree: true })")
        pg = await ctx.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_selector("#tSpot canvas")
        await pg.evaluate("DUANLIAN.accSignUp('speedy', 'demo-speedy', '快手', 'CH_JIN')"); await pg.wait_for_function("DUANLIAN.ACC.state === 'in'")
        await pg.evaluate("async () => { localStorage.setItem('mock.t.inventory', JSON.stringify([{ uid: DUANLIAN.ACC.user.id, item_id: 'SHOP_PORTRAIT_EDITION' }])); await syncInventory(); }")
        await pg.evaluate("DUANLIAN.go('PG_HEROES')")
        btn = pg.locator("#heroDetails [data-wardrobe-equip]")
        await expect(btn).to_have_text("装备立绘")
        await expect(pg.locator("#heroDl")).to_contain_text("立绘下载中")   # 进英雄页就开始在后台下载，并显示进度
        t0 = await pg.evaluate("performance.now()")
        await btn.click()
        await expect(pg.locator("#heroStatus")).to_contain_text("已装备", timeout=3000)   # 不用等立绘下载完
        dt = await pg.evaluate("performance.now()") - t0
        assert dt < 2500, dt
        assert await pg.evaluate("DUANLIAN.ACC.user.user_metadata.duanlian_skin_CH_JIN") is True
        await expect(pg.locator("#heroStatus")).to_contain_text("立绘已就绪", timeout=20000)
        await expect(pg.locator("#heroDl")).to_have_text("")
        assert len(hits) == 1, hits

        # 刷新：立绘从本机缓存读，不再下载；开战画立绘
        await pg.reload(); await pg.wait_for_selector("#tSpot canvas"); await pg.wait_for_function("DUANLIAN.ACC.state === 'in'")
        await pg.evaluate("async () => { await syncInventory(); }")
        await pg.evaluate("DUANLIAN.go('PG_HEROES')")
        await pg.wait_for_function("document.querySelector('#heroDetails .hero-plate img')", timeout=8000)   # 立绘直接显示
        assert len(hits) == 1, ("刷新后又下载了立绘包", hits)
        await pg.evaluate("DUANLIAN.go('PG_SELECT')"); await pg.wait_for_timeout(500)
        await pg.evaluate("DUANLIAN.startMatch({mode:'cpu', p1:'CH_JIN', p2:'CH_LAN', stage:'STG_01'})"); await pg.wait_for_timeout(800)
        assert await pg.evaluate("wearingPortrait(DUANLIAN.G.f[0])") is True
        assert not errs, errs
        await b.close()
    print("skin speed passed: equip saved without waiting for the 7 MB download, progress shown, cached after reload, battle portrait")


asyncio.run(main())
