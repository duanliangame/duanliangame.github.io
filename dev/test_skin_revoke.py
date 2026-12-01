"""立绘演武包被后台回收后，进备战再开局要恢复默认外观（不再画立绘）。

先在仓库根目录启动 python -m http.server 8765，然后运行：python dev/test_skin_revoke.py
流程：发放 → 装备烬 → 开局画立绘 → 回收 → 进备战 → 开局不再画立绘。URL 环境变量指向首页。"""
import asyncio, os
from pathlib import Path
from playwright.async_api import async_playwright
URL = os.environ.get("URL", "http://127.0.0.1:8765/index.html"); ROOT = URL.rsplit("/", 1)[0] + "/"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ["CHROME"])
        ctx = await b.new_context(viewport={"width": 1280, "height": 720}, service_workers="block")
        async def route(r):
            await (r.continue_() if r.request.url.startswith(ROOT) else r.fulfill(status=200, body=""))
        await ctx.route("**/*", route)
        await ctx.add_init_script(path=str(Path(os.environ.get("REPO", ".")) / "dev/mock-supabase.js"))
        pg = await ctx.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_selector("#tSpot canvas")
        await pg.wait_for_function("DUANLIAN.ACC.state !== 'off' && DUANLIAN.ACC.state !== 'loading'", timeout=15000)
        await pg.evaluate("DUANLIAN.accSignUp('carol', 'demo-carol', '小卡', 'CH_JIN')")
        await pg.wait_for_function("DUANLIAN.ACC.state === 'in'")
        await pg.evaluate("""async () => {
          const uid = DUANLIAN.ACC.user.id; localStorage.setItem('mock.t.inventory', JSON.stringify([{ uid, item_id: 'SHOP_PORTRAIT_EDITION' }]));
          await syncInventory(); const { data } = await DUANLIAN.ACC.sb.auth.updateUser({ data: { duanlian_skin_CH_JIN: true } }); if (data && data.user) DUANLIAN.ACC.user = data.user; }""")
        async def fight():
            await pg.evaluate("DUANLIAN.go('PG_SELECT')"); await pg.wait_for_timeout(600)
            await pg.evaluate("DUANLIAN.startMatch({mode:'cpu', p1:'CH_JIN', p2:'CH_LAN', stage:'STG_01'})"); await pg.wait_for_timeout(800)
            return await pg.evaluate("wearingPortrait(DUANLIAN.G.f[0])")
        before = await fight()
        await pg.evaluate("localStorage.setItem('mock.t.inventory', '[]')")
        after = await fight()
        print("wearing before revoke", before, "after revoke", after, "errors", errs[:3])
        assert before is True and after is False and not errs
        print("skin revoke OK")
        await b.close()
asyncio.run(main())
