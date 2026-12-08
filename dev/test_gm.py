"""管理后台界面测试（假后端 dev/mock-gm.js，不连真实 Supabase）。
用法：仓库根目录 python3 -m http.server 8765，然后 python3 dev/test_gm.py（截图存到系统临时目录 gm_*.png；可用 URL / CHROME / SHOTS 环境变量改网址、浏览器、截图目录）"""
import asyncio, os, tempfile
from playwright.async_api import async_playwright

URL = os.environ.get("URL", "http://127.0.0.1:8765/admin/index.html")
ROOT = URL.split("/admin/")[0] + "/"
SHOTS = os.environ.get("SHOTS", tempfile.gettempdir())
MOCK = os.path.join(os.path.dirname(os.path.abspath(__file__)), "mock-gm.js")


async def local_only(route):
    if route.request.url.startswith(ROOT): await route.continue_()
    else: await route.fulfill(status=200, body="")


async def reason(pg, text="测试"):
    await pg.wait_for_selector(".modal #mdReason")
    await pg.fill(".modal #mdReason", text)
    await pg.click(".modal [data-ok]")
    await pg.wait_for_selector(".modal", state="detached")


async def toast(pg, text):
    await pg.wait_for_function(f"document.querySelector('#toast').classList.contains('on') && document.querySelector('#toast').textContent.includes({text!r})")


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME"))
        ctx = await b.new_context(viewport={"width": 1280, "height": 800})
        await ctx.route("**/*", local_only)
        await ctx.add_init_script(path=MOCK)
        errors = []
        pg = await ctx.new_page()
        pg.on("pageerror", lambda e: errors.append(str(e)))
        await pg.goto(URL)

        # 非管理员登不进来
        await pg.fill("#lgUser", "player_a"); await pg.fill("#lgPass", "x"); await pg.click("#lgGo")
        await pg.wait_for_function("document.querySelector('#lgErr').textContent.includes('不是管理员')")
        # 站长登录 → 总览
        await pg.fill("#lgUser", "gm_owner"); await pg.fill("#lgPass", "x"); await pg.click("#lgGo")
        await pg.wait_for_selector(".stat .n")
        assert await pg.locator(".stat").count() == 10
        assert "另有 2 个测试账号" in await pg.text_content("#view")   # 发布验收建的 qa… 账号不计入
        await pg.screenshot(path=os.path.join(SHOTS, "gm_overview.png"))

        # 玩家列表 + 搜索
        await pg.click("[data-tab=players]"); await pg.wait_for_selector("tr.click")
        assert await pg.locator("tr.click").count() == 5   # 只有正式玩家
        assert await pg.locator("tr.click >> text=qa646f71194da").count() == 0
        await pg.fill("#pq", "阿甲"); await pg.press("#pq", "Enter")
        await pg.wait_for_function("document.querySelectorAll('tr.click').length === 1")
        await pg.click("tr.click"); await pg.wait_for_selector("#pd h2")
        assert "阿甲" in await pg.text_content("#pd h2")
        await pg.screenshot(path=os.path.join(SHOTS, "gm_player.png"), full_page=True)

        # 原因必填：不填不能确认
        await pg.click("[data-pact=kick]"); await pg.wait_for_selector(".modal")
        await pg.click(".modal [data-ok]"); assert await pg.locator(".modal").count() == 1
        assert "原因" in await pg.text_content(".modal #mdErr")   # 就在输入框下面说清楚，不弹提示条
        await pg.fill(".modal #mdReason", "卡房间"); await pg.click(".modal [data-ok]"); await toast(pg, "已踢下线")

        # 发放物品 → 佩戴称号 → 回收（称号自动摘掉）
        await pg.wait_for_selector("#pfGive")
        await pg.select_option("#pfGive", "SHOP_PATRON"); await pg.click("[data-pact=give]"); await reason(pg, "活动奖励"); await toast(pg, "已发放")
        await pg.wait_for_selector("[data-revoke=SHOP_PATRON]")
        await pg.select_option("#pfTitle", "SHOP_PATRON"); await pg.fill("#pfNick", "阿甲改"); await pg.fill("#pfRating", "1500")
        await pg.click("[data-pact=save]"); await reason(pg, "改资料"); await toast(pg, "资料已保存")
        db = await pg.evaluate("__GM_DB.players.find(p => p.username === 'player_a')")
        assert db["title"] == "SHOP_PATRON" and db["nickname"] == "阿甲改" and db["rating"] == 1500, db
        await pg.wait_for_selector("[data-revoke=SHOP_PATRON]")
        await pg.click("[data-revoke=SHOP_PATRON]"); await reason(pg, "发错了"); await toast(pg, "已回收")
        assert await pg.evaluate("__GM_DB.players.find(p => p.username === 'player_a').title") is None
        # 回收花钱买的物品有醒目提示
        await pg.wait_for_selector("[data-revoke=SHOP_DUANLIAN]")
        await pg.click("[data-revoke=SHOP_DUANLIAN]"); await pg.wait_for_selector(".modal >> text=玩家花钱买的")
        await pg.click(".modal [data-x]")

        # 成就：给 / 收
        await pg.click("[data-ach=ACH_WIN50]"); await reason(pg); await toast(pg, "已给予成就")
        await pg.wait_for_selector("[data-ach=ACH_WIN50].on")
        await pg.click("[data-ach=ACH_WIN50]"); await reason(pg); await toast(pg, "已回收成就")
        await pg.wait_for_selector("[data-ach=ACH_WIN50]:not(.on)")

        # 封号 7 天 → 解封
        await pg.click("[data-pact=ban]"); await pg.wait_for_selector(".modal select")
        await pg.select_option(".modal select", "168"); await pg.fill(".modal #mdReason", "外挂"); await pg.click(".modal [data-ok]")
        await toast(pg, "已封号"); await pg.wait_for_selector("[data-pact=unban]")
        await pg.click("[data-pact=unban]"); await reason(pg, "申诉通过"); await toast(pg, "已解封")
        await pg.wait_for_selector("[data-pact=ban]")
        # 清空战绩
        await pg.click("[data-pact=reset]"); await reason(pg, "刷分"); await toast(pg, "战绩已清空")
        assert await pg.evaluate("__GM_DB.players.find(p => p.username === 'player_a').rating") == 1000
        # 详情里能看到这些操作
        await pg.wait_for_selector("#pd >> text=封号")
        await pg.keyboard.press("Escape"); await pg.wait_for_selector(".drawer", state="detached")

        # 商品：新建 + 批量发放（含不存在的账号）
        await pg.click("[data-tab=items]"); await pg.wait_for_selector("[data-newitem]")
        await pg.click("[data-newitem]"); await pg.wait_for_selector(".modal [name=id]")
        await pg.fill(".modal [name=id]", "SHOP_EVENT1"); await pg.fill(".modal [name=name]", "开服纪念"); await pg.fill(".modal [name=price]", "30")
        await pg.fill(".modal #mdReason", "开服活动"); await pg.click(".modal [data-ok]"); await toast(pg, "已保存")
        await pg.wait_for_selector("[data-bulk=SHOP_EVENT1]")
        await pg.click("[data-bulk=SHOP_EVENT1]"); await pg.wait_for_selector(".modal textarea")
        await pg.fill(".modal textarea", "player_b\nplayer_c, nobody_x"); await pg.fill(".modal #mdReason", "开服活动"); await pg.click(".modal [data-ok]")
        await toast(pg, "发放 2 人"); await toast(pg, "nobody_x")
        assert await pg.evaluate("__GM_DB.inv.filter(i => i.item_id === 'SHOP_EVENT1').length") == 2

        # 公告
        await pg.click("[data-tab=news]"); await pg.wait_for_selector("#nbody")
        await pg.fill("#nbody", "今晚 22:00 维护 30 分钟"); await pg.select_option("#nlevel", "warn"); await pg.click("#npost"); await toast(pg, "公告已发布")
        await pg.wait_for_selector("text=显示中")
        await pg.click("[data-news]"); await pg.click(".modal [data-ok]"); await pg.wait_for_selector("text=已下线")
        # 发信件（v4.5）：全体 + 指定账号；找不到的账号报错
        await pg.fill("#msubj", "维护补偿"); await pg.fill("#mbody", "维护辛苦了，给大家寄封信。"); await pg.click("#mpost"); await pg.click(".modal [data-ok]")
        await toast(pg, "已寄出")
        all_n = await pg.evaluate("__GM_DB.mail.length"); assert all_n == 5, all_n   # 只寄给正式玩家
        assert await pg.evaluate("!__GM_DB.mail.some(m => m.to === 'u5' || m.to === 'u6')")
        first = await pg.evaluate("__GM_DB.players[0].username")
        await pg.fill("#mto", first); await pg.fill("#msubj", "单独一封"); await pg.fill("#mbody", "只寄给你。"); await pg.click("#mpost"); await pg.click(".modal [data-ok]")
        await toast(pg, "已寄出 1 封")
        await pg.fill("#mto", "no_such_user_zz"); await pg.fill("#msubj", "x"); await pg.fill("#mbody", "y"); await pg.click("#mpost"); await toast(pg, "找不到账号")

        # 扫码订单（v4.6）：点过「我已付款」的排最前；确认到账 → 发货 + 寄信；驳回要原因；上传 / 停用收款码；改价
        await pg.click("[data-tab=pay]"); await pg.wait_for_selector("text=扫码订单")
        rows = pg.locator("#view table").first.locator("tr")
        assert "204817" in await rows.nth(1).inner_text(), await rows.nth(1).inner_text()
        await pg.click("[data-payok='1']"); await pg.click(".modal [data-ok]"); await toast(pg, "已确认")
        assert await pg.evaluate("__GM_DB.orders.find(o => o.id === 1).status") == "paid"
        assert await pg.evaluate("__GM_DB.inv.some(i => i.uid === 'u3' && i.item_id === 'SHOP_PATRON')")
        assert await pg.evaluate("__GM_DB.mail.some(m => m.to === 'u3' && m.subject === '到账通知')")
        await pg.click("[data-payno='2']"); await reason(pg, "账单里没有这笔"); await toast(pg, "已驳回")
        assert await pg.evaluate("__GM_DB.orders.find(o => o.id === 2).status") == "rejected"
        png = os.path.join(os.path.dirname(MOCK), "_qr_test.png")
        import base64
        open(png, "wb").write(base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="))
        try:
            await pg.select_option("#pch", "alipay"); await pg.fill("#pamt", "30"); await pg.set_input_files("#pfile", png); await pg.click("#pup"); await toast(pg, "收款码已上传")
        finally:
            os.remove(png)
        assert await pg.evaluate("__GM_DB.codes.some(c => c.channel === 'alipay' && c.amount === 30 && c.image.startsWith('data:image/png'))")
        await pg.wait_for_selector("[data-pcode=wechat][data-on='0']"); await pg.click("[data-pcode=wechat][data-on='0']"); await toast(pg, "已更新")
        assert await pg.evaluate("__GM_DB.codes.find(c => c.channel === 'wechat').active") is False
        await pg.click("[data-price=SHOP_DUANLIAN]"); await pg.fill(".modal input[name=price]", "8"); await reason(pg, "调价"); await toast(pg, "价格已更新")
        assert await pg.evaluate("__GM_DB.items.find(i => i.id === 'SHOP_DUANLIAN').price_cny") == 8
        # v4.7：通用码（金额留空上传）、单件优惠（五折）、全场八折带截止时间、取消全部优惠
        open(png, "wb").write(base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="))
        try:
            await pg.select_option("#pch", "wechat"); await pg.fill("#pamt", ""); await pg.set_input_files("#pfile", png); await pg.click("#pup"); await toast(pg, "通用码已上传")
        finally:
            os.remove(png)
        assert await pg.evaluate("__GM_DB.codes.some(c => c.channel === 'wechat' && c.amount == null && c.active)")
        await pg.wait_for_selector(".codes figcaption:has-text('通用码')")
        await pg.wait_for_selector("#view tr:has-text('SHOP_DUANLIAN') .tag:has-text('通用码')")   # 新价格 ¥8 没有固定码，通用码能用
        await pg.click("[data-sale=SHOP_PATRON]"); await pg.fill(".modal input[name=pct]", "50"); await reason(pg, "周年庆"); await toast(pg, "已优惠 1 件")
        assert await pg.evaluate("__GM_DB.items.find(i => i.id === 'SHOP_PATRON').sale_cny") == 15
        await pg.wait_for_selector("#view tr:has-text('SHOP_PATRON') .tag:has-text('优惠 ¥15')")
        await pg.click("#saleall"); await pg.fill(".modal input[name=until]", "2099-01-01T00:00"); await reason(pg, "全场八折"); await toast(pg, "已优惠 4 件")
        assert await pg.evaluate("__GM_DB.items.find(i => i.id === 'SHOP_DUANLIAN').sale_cny") == 6.4
        assert await pg.evaluate("__GM_DB.items.every(i => i.price_cny == null || (i.sale_cny != null && i.sale_until.startsWith('2099') || i.sale_until.startsWith('2098')))")
        await pg.click("#unsaleall"); await reason(pg, "活动结束"); await toast(pg, "已恢复原价")
        assert await pg.evaluate("__GM_DB.items.every(i => i.sale_cny == null && i.sale_until == null)")
        await pg.select_option("#pst", "all"); await pg.wait_for_selector("#view table td:has-text('已驳回')")

        # 日志
        await pg.click("[data-tab=log]"); await pg.wait_for_selector("table")
        assert await pg.locator("table tr").count() >= 12

        # 管理员：站长加一个，再移除
        await pg.click("[data-tab=admins]"); await pg.wait_for_selector("#aduser")
        await pg.fill("#aduser", "player_c"); await pg.click("#adadd"); await reason(pg, "新同事"); await toast(pg, "已添加")
        await pg.wait_for_selector("[data-deladmin=player_c]")
        await pg.click("[data-deladmin=player_c]"); await reason(pg, "离职"); await toast(pg, "已移除")

        # 对局页
        await pg.click("[data-tab=games]"); await pg.wait_for_selector("text=4821")

        # 测试账号：页脚入口 → 测试账号列表 → 恢复为正式玩家；正式玩家设为测试账号后从列表消失；管理员没有这个按钮
        await pg.click("[data-tab=players]"); await pg.wait_for_selector("#pq")
        await pg.fill("#pq", ""); await pg.wait_for_function("document.querySelectorAll('tr.click').length === 5")
        await pg.click("button:has-text('另有 2 个测试账号')")
        await pg.wait_for_function("document.querySelectorAll('tr.click').length === 2")
        assert await pg.locator("tr.click .tag:has-text('测试账号')").count() == 2
        await pg.screenshot(path=os.path.join(SHOTS, "gm_tests.png"))
        await pg.click("tr.click >> text=qa646f71194da"); await pg.wait_for_selector("[data-pact=formal]")
        await pg.click("[data-pact=formal]"); await reason(pg, "其实是真人"); await toast(pg, "已恢复为正式玩家")
        await pg.keyboard.press("Escape"); await pg.wait_for_selector(".drawer", state="detached")
        await pg.wait_for_function("document.querySelectorAll('tr.click').length === 1")
        await pg.click("[data-scope=formal]"); await pg.wait_for_function("document.querySelectorAll('tr.click').length === 6")
        await pg.click("tr.click >> text=player_c"); await pg.wait_for_selector("[data-pact=test]")
        await pg.click("[data-pact=test]"); await reason(pg, "我自己的小号"); await toast(pg, "已设为测试账号")
        await pg.keyboard.press("Escape"); await pg.wait_for_selector(".drawer", state="detached")
        await pg.wait_for_function("document.querySelectorAll('tr.click').length === 5")
        assert await pg.locator("tr.click >> text=player_c").count() == 0
        assert await pg.evaluate("__GM_DB.log.some(l => l.action === 'set_test')")
        await pg.click("tr.click >> text=gm_admin"); await pg.wait_for_selector("[data-pact=kick]")
        assert await pg.locator("[data-pact=test]").count() == 0
        await pg.keyboard.press("Escape"); await pg.wait_for_selector(".drawer", state="detached")
        # 键盘：焦点在一行上按回车打开详情，Esc 关掉后焦点回到这一行
        await pg.focus("tr.click >> nth=0"); await pg.keyboard.press("Enter"); await pg.wait_for_selector("#pd h2")
        await pg.keyboard.press("Escape"); await pg.wait_for_selector(".drawer", state="detached")
        await pg.wait_for_function("document.activeElement.matches('tr.click')", timeout=3000)   # 列表重画后焦点回到这一行

        # 普通管理员：不能动站长，看不到增删管理员
        await pg.click("#logout"); await pg.wait_for_selector("#lgUser")
        await pg.fill("#lgUser", "gm_admin"); await pg.fill("#lgPass", "x"); await pg.click("#lgGo"); await pg.wait_for_function("document.querySelector('#who').textContent.includes('gm_admin')")
        await pg.click("[data-tab=admins]"); await pg.wait_for_selector("text=只有站长能增删管理员")
        await pg.click("[data-tab=players]"); await pg.wait_for_selector("tr.click")
        await pg.click("tr.click >> text=gm_owner"); await pg.wait_for_selector("[data-pact=kick]")
        await pg.click("[data-pact=kick]"); await reason(pg); await toast(pg, "不能操作其他管理员")

        # 手机横屏 / 竖屏不溢出
        for w, h in ((844, 390), (390, 844)):
            await pg.set_viewport_size({"width": w, "height": h})
            await pg.keyboard.press("Escape")
            await pg.click("[data-tab=overview]"); await pg.wait_for_selector(".stat")
            assert await pg.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), (w, h)
        await pg.click("[data-tab=players]"); await pg.wait_for_selector("tr.click"); await pg.click("tr.click >> text=player_a"); await pg.wait_for_selector("#pd h2")
        await pg.screenshot(path=os.path.join(SHOTS, "gm_phone.png"))

        print("errors", errors); assert not errors
        print("gm console passed")
        await b.close()

asyncio.run(main())


async def old_server():
    """服务器还没跑 20261207000000_gm_formal.sql：玩家页按账号名先把 qa… 测试账号藏起来，并提示升级"""
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME"))
        ctx = await b.new_context(viewport={"width": 1280, "height": 800})
        await ctx.route("**/*", local_only)
        await ctx.add_init_script("window.__GM_OLD = true")
        await ctx.add_init_script(path=MOCK)
        errors = []
        pg = await ctx.new_page(); pg.on("pageerror", lambda e: errors.append(str(e)))
        await pg.goto(URL)
        await pg.fill("#lgUser", "gm_owner"); await pg.fill("#lgPass", "x"); await pg.click("#lgGo")
        await pg.wait_for_selector(".stat .n")
        assert "服务器还没升级" in await pg.text_content("#view")
        await pg.click("[data-tab=players]"); await pg.wait_for_selector("tr.click")
        assert await pg.locator("tr.click").count() == 5
        assert await pg.locator("tr.click >> text=qa646f71194da").count() == 0
        assert await pg.locator("#plist .note >> text=服务器还没升级").count() == 1
        await pg.click("button:has-text('另有 2 个测试账号')"); await pg.wait_for_function("document.querySelectorAll('tr.click').length === 2")
        await pg.click("tr.click >> nth=0"); await pg.wait_for_selector("[data-pact=formal]")
        await pg.click("[data-pact=formal]"); await reason(pg, "x"); await toast(pg, "服务器还没升级")
        print("errors", errors); assert not errors
        print("gm old server passed")
        await b.close()

asyncio.run(old_server())


async def game_announcement():
    """游戏标题页：显示生效公告一次，点「知道了」后不再弹；有第二条接着弹"""
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME"))
        ctx = await b.new_context(viewport={"width": 1280, "height": 720}, service_workers="block")
        await ctx.route("**/*", local_only)
        await ctx.add_init_script(path=os.path.join(os.path.dirname(MOCK), "mock-supabase.js"))
        await ctx.add_init_script("localStorage.setItem('mock.ann', JSON.stringify([{id: 1, body: '欢迎来到断链', level: 'info'}, {id: 2, body: '今晚维护', level: 'warn'}]))")
        await ctx.add_init_script("new MutationObserver((ms, ob) => { const m = document.querySelector('meta[name=dl-ver]'); if (m) { localStorage.setItem('duanlian.notes.v1', 'v' + m.content); ob.disconnect(); } }).observe(document, { childList: true, subtree: true })")   # 版本更新公告（v4.5 起）另有测试，这里只看后台公告
        errors = []
        pg = await ctx.new_page(); pg.on("pageerror", lambda e: errors.append(str(e)))
        await pg.goto(URL.replace("admin/index.html", "index.html"))
        await pg.wait_for_selector("#modal:not([hidden]) >> text=今晚维护")
        assert await pg.locator("#modal >> text=重要公告").count() == 1
        await pg.click("#annOk")
        await pg.wait_for_selector("#modal:not([hidden]) >> text=欢迎来到断链")
        await pg.click("#annOk"); await pg.wait_for_selector("#modal", state="hidden")
        await pg.reload(); await pg.wait_for_function("DUANLIAN.ACC.state !== 'loading'"); await pg.wait_for_timeout(1500)
        assert await pg.locator("#modal:not([hidden])").count() == 0, "seen announcement shown again"
        print("errors", errors); assert not errors
        print("game announcement passed")
        await b.close()

asyncio.run(game_announcement())
