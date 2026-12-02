"""联网邮箱（v4.5）：两个账号互为好友，写信 → 对方收到（角标、已读、删除）；官方群发；非好友和寄太快会被拒。

先在仓库根目录启动 python -m http.server 8765，然后运行：python dev/test_mail.py
用 dev/mock-supabase.js 代替真实后端（同 20261202000000_mail.sql 的规则）。
"""
import asyncio
import os
from pathlib import Path
from playwright.async_api import async_playwright, expect

URL = os.environ.get("URL", "http://127.0.0.1:8765/index.html")
ROOT = URL.rsplit("/", 1)[0] + "/"


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME"))
        ctx = await b.new_context(viewport={"width": 1280, "height": 720}, service_workers="block")
        await ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith(ROOT) else r.fulfill(status=200, body=""))
        await ctx.add_init_script(path=str(Path(__file__).with_name("mock-supabase.js")))
        await ctx.add_init_script("new MutationObserver((ms, ob) => { const m = document.querySelector('meta[name=dl-ver]'); if (m) { localStorage.setItem('duanlian.notes.v1', 'v' + m.content); ob.disconnect(); } }).observe(document, { childList: true, subtree: true })")   # 当前版本的更新公告记成看过
        a, c = await ctx.new_page(), await ctx.new_page()
        errors = []
        for page in (a, c):
            page.on("pageerror", lambda e: errors.append(str(e)))
            await page.goto(URL)
            await page.wait_for_selector("#tSpot canvas")
        await a.evaluate("DUANLIAN.accSignUp('alice', 'demo-alice', '阿丽丝', 'CH_SHUANG')")
        await c.evaluate("DUANLIAN.accSignUp('carl', 'demo-carl', '卡尔', 'CH_LEI')")
        for page in (a, c):
            await page.wait_for_function("DUANLIAN.ACC.state === 'in'")
        ida, idc = await a.evaluate("DUANLIAN.ACC.user.id"), await c.evaluate("DUANLIAN.ACC.user.id")
        # 先不是好友：直接调函数寄信会被拒
        r = await a.evaluate("id => DUANLIAN.ACC.sb.rpc('mail_send', { p_to: id, p_subject: '你好', p_body: '在吗' })", idc)
        assert r["error"] and "friend" in r["error"]["message"], r
        await a.evaluate("([x, y]) => localStorage.setItem('mock.t.friendships', JSON.stringify([{ id: 1, requester: x, addressee: y, status: 'accepted' }]))", [ida, idc])

        # A 写信
        await a.locator("#mailChip").click()
        write = a.locator("#mailTabs [data-mtab=write]")
        await expect(write).to_be_visible()
        await write.click()
        await expect(a.locator("#mailForm select option")).to_have_count(1)
        await a.fill("#mailForm input[name=s]", "竹海见")
        await a.fill("#mailForm textarea[name=b]", "明早竹海，带上你的枪。")
        await a.locator("#mailForm [type=submit]").click()
        await expect(a.locator("#mailTabs [data-mtab=in]")).to_have_attribute("aria-pressed", "true")

        # C 收信：角标 = 欢迎信 + 好友信；读了角标减一；删除后消失
        await c.evaluate("DUANLIAN.go('PG_TITLE')")
        await c.wait_for_function("document.querySelector('#mailBadge').textContent === '2'")
        await c.locator("#mailChip").click()
        item = c.locator("#mailBody .mhead", has_text="竹海见")
        await expect(item).to_contain_text("阿丽丝")
        await item.click()
        await expect(c.locator("#mailBody .mbody")).to_contain_text("带上你的枪")
        await c.wait_for_function("document.querySelector('#mailBadge').textContent === '1'")
        await c.wait_for_function("JSON.parse(localStorage.getItem('mock.t.mail')).find(m => m.subject === '竹海见').read_at")   # 服务器那边也记成已读
        await c.locator("#mailBody [data-mreply]").click()
        await expect(c.locator("#mailForm select")).to_have_value(ida)
        await c.locator("#mailTabs [data-mtab=in]").click()
        await c.locator("#mailBody .mhead", has_text="竹海见").click()
        await c.locator("#mailBody [data-mdel]").click()
        await expect(c.locator("#mailBody .mhead", has_text="竹海见")).to_have_count(0)

        # 官方群发：两人都收到「断链官方」的信
        n = await a.evaluate("DUANLIAN.ACC.sb.rpc('gm_mail', { p_targets: null, p_subject: '维护通知', p_body: '今晚 23:00 维护半小时。' }).then(r => r.data)")
        assert n >= 2, n
        for page in (a, c):
            await page.evaluate("DUANLIAN.go('PG_TITLE')")
            await page.locator("#mailChip").click()
            await expect(page.locator("#mailBody .mhead", has_text="维护通知")).to_contain_text("断链官方")

        # 寄太快：一分钟内第 7 封被拒，界面给出提示
        for i in range(5):
            r = await a.evaluate("id => DUANLIAN.ACC.sb.rpc('mail_send', { p_to: id, p_subject: '第' + Date.now(), p_body: '测试' })", idc)
            assert not r["error"], r
        await a.locator("#mailTabs [data-mtab=write]").click()
        await a.fill("#mailForm input[name=s]", "再来一封")
        await a.fill("#mailForm textarea[name=b]", "太快了吗")
        await a.locator("#mailForm [type=submit]").click()
        await expect(a.locator("#mailErr")).to_contain_text("寄得太快")

        # 退出登录：联网信件消失，写信入口隐藏，本机信件还在
        await a.evaluate("DUANLIAN.ACC.sb.auth.signOut()")
        await a.wait_for_function("DUANLIAN.ACC.state !== 'in'")
        await a.evaluate("DUANLIAN.go('PG_TITLE')")
        await a.locator("#mailChip").click()
        await expect(a.locator("#mailTabs [data-mtab=write]")).to_be_hidden()
        await expect(a.locator("#mailBody .mhead", has_text="欢迎来到缚州")).to_have_count(1)
        await expect(a.locator("#mailBody .mhead", has_text="维护通知")).to_have_count(0)
        assert not errors, errors
        print("mail passed: friends only, send, badge, read, reply, delete, gm broadcast, rate limit, sign-out")
        await b.close()


asyncio.run(main())
