"""扫码订单自动审批（管理后台，假后端 dev/mock-gm.js）：
对得上的订单玩家一点「我已付款」就发货（推送「已自动发货」）、审不过的留在「待处理」写明原因；总览「待抽查」；
「对上了」（单个 / 一页全部）、「撤回」（原因必填、收回道具、以后不再自动发）；站长改条件、开关；普通管理员只能看；
服务器没跑 20261208000000_pay_auto.sql 时订单页照旧；手机横屏 / 竖屏不撑破页面。

先在仓库根目录启动 python -m http.server 8765，然后运行：python dev/test_pay_auto.py（SHOTS=目录 时存截图）
数据库那边（触发器、各条检查、权限、撤回）见 dev/test_gm.sql 的「自动审批」一节。
"""
import asyncio
import os
from pathlib import Path
from playwright.async_api import async_playwright

URL = os.environ.get("URL", "http://127.0.0.1:8765/admin/index.html")
ROOT = URL.split("/admin/")[0] + "/"
MOCK = Path(__file__).with_name("mock-gm.js")
SHOTS = os.environ.get("SHOTS")
FAKE = "window.__GM_POLL_MS = 300;"
NOAUTO = "window.__GM_NOAUTO = true;"


async def shot(pg, name, **kw):
    if SHOTS:
        Path(SHOTS).mkdir(parents=True, exist_ok=True)
        await pg.screenshot(path=str(Path(SHOTS) / f"auto_{name}.png"), **kw)


async def toast(pg, text, timeout=5000):
    await pg.wait_for_function("t => { const e = document.querySelector('#toast'); return e.classList.contains('on') && e.textContent.includes(t); }", arg=text, timeout=timeout)


async def has(pg, sel, text, timeout=5000):
    await pg.wait_for_function("([s, t]) => { const e = document.querySelector(s); return !!e && e.textContent.includes(t); }", arg=[sel, text], timeout=timeout)


async def new_page(b, extra=None, vp=None):
    ctx = await b.new_context(viewport=vp or {"width": 1280, "height": 800})
    await ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith(ROOT) else r.fulfill(status=200, body=""))
    await ctx.add_init_script(path=str(MOCK))
    await ctx.add_init_script(FAKE)
    if extra: await ctx.add_init_script(extra)
    pg = await ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    await pg.goto(URL)
    return ctx, pg, errs


async def login(pg, user):
    await pg.fill("#lgUser", user); await pg.fill("#lgPass", "x"); await pg.click("#lgGo")
    await pg.wait_for_selector(".stat .n")


def order(id, code, uid, item, amount, ago):
    """假数据里加一张还没点「我已付款」的订单；ago = 几秒前下的单"""
    return f"__GM_DB.orders.push({{ id: {id}, code: '{code}', uid: '{uid}', item_id: '{item}', amount: {amount}, channel: 'wechat', status: 'open', payer_note: '', claimed_at: null, decided_at: null, reason: null, created_at: new Date(Date.now() - {ago * 1000}).toISOString() }})"


async def pay_page(pg, st=None):
    if st: await pg.evaluate(f"S.pst = '{st}'")
    await pg.click("[data-tab=pay]"); await pg.wait_for_selector("#autoCard")


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME"))

        # ---- 站长 ----
        ctx, pg, errs = await new_page(b)
        await login(pg, "gm_owner")
        await pay_page(pg)
        card = await pg.text_content("#autoCard")
        assert "已开启" in card and "服务器看不到钱到没到账" in card and "今天自动发了 0 单" in card, card
        assert await pg.locator("#autosave").count() == 1 and await pg.locator("#autoflip").text_content() == "关闭自动审批"

        # 对得上：下单 1 分钟后点「我已付款」→ 马上发货、寄到账信、日志记「自动审批」、推送「已自动发货」
        await pg.evaluate("__GM_DB.notify.url = 'https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=x'; __GM_DB.notify.enabled = true")
        await pg.evaluate(order(10, '810010', 'u3', 'SHOP_DUANLIAN', 6, 60))
        assert await pg.evaluate("__GM_CLAIM(10, '阿乙')") is not None
        o = await pg.evaluate("__GM_DB.orders.find(o => o.id === 10)")
        assert o["status"] == "paid", o
        assert await pg.evaluate("__GM_DB.inv.some(i => i.uid === 'u3' && i.item_id === 'SHOP_DUANLIAN' && i.out_trade_no === 'QR810010')")
        assert await pg.evaluate("__GM_DB.mail.some(m => m.to === 'u3' && m.subject === '到账通知')")
        assert await pg.evaluate("__GM_DB.log[0].action === 'pay_auto' && __GM_DB.log[0].actor_name === '自动审批'")
        assert (await pg.evaluate("__GM_DB.notify.sent"))[-1]["title"] == "断链 · 已自动发货 ¥6"
        # 自动发了的单不算「待确认」：角标不出现
        await pg.wait_for_timeout(700)
        assert await pg.evaluate("PEND.n") == 1 and await pg.evaluate("PEND.auto") == 1

        # 对不上：刚下单就点（0 秒）、没有 ¥30 的收款码 → 留在「待处理」，推送「待确认」，订单页写明原因
        await pg.evaluate(order(11, '810011', 'u4', 'SHOP_PATRON', 30, 0))
        await pg.evaluate("__GM_CLAIM(11, '')")
        assert await pg.evaluate("__GM_DB.orders.find(o => o.id === 11).status") == "open"
        assert (await pg.evaluate("__GM_DB.notify.sent"))[-1]["title"] == "断链 · 新订单待确认 ¥30"
        await pg.wait_for_function("PEND.n === 2")
        await pay_page(pg, "open")
        await has(pg, "#view", "810011")
        row = await pg.evaluate("[...document.querySelectorAll('#view tr')].find(r => r.textContent.includes('810011')).textContent")
        assert "没自动发" in row and "秒后就点了「我已付款」" in row and "收款码" in row, row
        assert "今天自动发了 1 单" in await pg.text_content("#autoToday") and "1 单没过" in await pg.text_content("#autoToday")
        await shot(pg, "pay", full_page=True)

        # 总览：「单自动发货待抽查」（不标红）→ 去抽查 → 订单页只列待抽查的
        await pg.click("[data-tab=overview]"); await has(pg, ".todo", "单自动发货待抽查")
        blk = pg.locator(".todo > div", has_text="单自动发货待抽查")
        assert await blk.locator("b").text_content() == "1" and "hot" not in (await blk.get_attribute("class") or "")
        await shot(pg, "overview")
        await blk.locator("[data-pst=auto]").click()
        await pg.wait_for_selector("#autoCard")
        assert await pg.input_value("#pst") == "auto"
        rows = await pg.locator("#view [data-paycheck]").count()
        assert rows == 1, rows
        assert "自动发货 · 待抽查" in await pg.text_content("#view table")
        assert await pg.locator("#paycheckall").text_content() == "这 1 单都对上了"

        # 对上了：从待抽查里消失，写日志
        await pg.click("[data-paycheck='10']"); await toast(pg, "账单对上了")
        await has(pg, "#view table", "自动发货的订单都抽查过了")
        assert await pg.evaluate("__GM_DB.log[0].action") == "pay_check"
        await pg.wait_for_function("PEND.auto === 0")

        # 一页全部对上了（先确认）
        await pg.evaluate("__GM_DB.codes.push({ channel: 'wechat', amount: null, image: 'data:image/png;base64,' + 'B'.repeat(200), active: true, created_at: new Date().toISOString() })")
        await pg.evaluate(order(12, '810012', 'u2', 'SHOP_PORTRAITS', 30, 60) + "; " + order(14, '810014', 'u0', 'SHOP_PATRON', 30, 60))
        await pg.evaluate("__GM_CLAIM(12, ''); __GM_CLAIM(14, '')")
        assert await pg.evaluate("__GM_DB.orders.filter(o => [12, 14].includes(o.id)).every(o => o.status === 'paid')")
        await pay_page(pg, "auto")
        await pg.wait_for_selector("#paycheckall")
        assert await pg.locator("#paycheckall").text_content() == "这 2 单都对上了"
        await pg.click("#paycheckall"); await pg.wait_for_selector(".modal")
        assert await pg.locator(".modal #mdReason").count() == 0
        await pg.click(".modal [data-x]")   # 取消：什么都不做
        assert await pg.evaluate("Object.values(__GM_DB.autoLog).filter(l => l.ok && !l.checked_at).length") == 2
        # 撤回（12）：原因必填，就地提示；收回道具、改「已驳回」、寄信、写日志
        await pg.click("[data-payrevoke='12']"); await pg.wait_for_selector(".modal")
        assert "收回这单发的「全角色立绘组合包」" in await pg.text_content(".modal")
        assert await pg.locator(".modal [data-ok]").text_content() == "撤回订单"
        await pg.click(".modal [data-ok]")
        assert await pg.is_visible(".modal #mdErr")
        await pg.fill(".modal #mdReason", "账单里没有这笔"); await pg.click(".modal [data-ok]")
        await toast(pg, "已撤回，道具已收回")
        assert not await pg.evaluate("__GM_DB.inv.some(i => i.uid === 'u2' && i.item_id === 'SHOP_PORTRAITS')")
        assert await pg.evaluate("__GM_DB.orders.find(o => o.id === 12).status") == "rejected"
        assert await pg.evaluate("__GM_DB.mail.some(m => m.to === 'u2' && m.subject === '订单已撤回')")
        assert await pg.evaluate("__GM_DB.log[0].action === 'pay_revoke' && __GM_DB.log[0].detail.auto && __GM_DB.log[0].detail.removed")
        # 剩下 1 单：全部对上了
        await pg.wait_for_function("document.querySelector('#paycheckall') && document.querySelector('#paycheckall').textContent === '这 1 单都对上了'")
        await pg.click("#paycheckall"); await pg.click(".modal [data-ok]"); await toast(pg, "已标记 1 单")
        # 撤回过的账号不再自动发
        await pg.evaluate(order(13, '810013', 'u2', 'SHOP_PORTRAIT_EDITION', 30, 60))
        await pg.evaluate("__GM_CLAIM(13, '')")
        assert await pg.evaluate("__GM_DB.orders.find(o => o.id === 13).status") == "open"
        assert "没核对上的订单" in (await pg.evaluate("__GM_DB.autoLog[13].fails"))[0]

        # 站长改条件：前端先查范围；保存后写日志
        await pay_page(pg, "open")
        await pg.fill("#autoCard [name=user_day]", "0"); await pg.click("#autosave"); await toast(pg, "每个账号每天填 1～50 单")
        assert await pg.evaluate("__GM_DB.auto.user_day") == 3
        await pg.fill("#autoCard [name=user_day]", "1"); await pg.fill("#autoCard [name=max_amount]", "12.5")
        await pg.check("#autoCard [name=need_note]"); await pg.click("#autosave"); await toast(pg, "自动审批条件已保存")
        a = await pg.evaluate("__GM_DB.auto")
        assert a["user_day"] == 1 and a["max_amount"] == 12.5 and a["need_note"] is True and a["enabled"] is True, a
        assert await pg.evaluate("__GM_DB.log[0].action === 'pay_auto_set' && __GM_DB.log[0].reason === '修改自动审批条件'")
        await pg.wait_for_selector("#autoCard")
        assert await pg.input_value("#autoCard [name=max_amount]") == "12.5"
        # v5.8 付款限时：默认 10 分钟；填错范围就地提示；改成 5 分钟后，下单 7 分钟才点「我已付款」的不自动发（宽限 60 秒）
        assert await pg.input_value("#autoCard [name=max_minutes]") == "10"
        await pg.fill("#autoCard [name=max_minutes]", "0"); await pg.click("#autosave"); await toast(pg, "付款限时填 1～120 的整数（分钟）")
        assert await pg.evaluate("__GM_DB.auto.max_minutes") == 10
        await pg.fill("#autoCard [name=max_minutes]", "5"); await pg.click("#autosave"); await toast(pg, "自动审批条件已保存")
        assert await pg.evaluate("__GM_DB.auto.max_minutes === 5 && __GM_DB.log[0].detail.max_minutes === 5")
        await pg.evaluate(order(16, '810016', 'u4', 'SHOP_DUANLIAN', 6, 420))
        await pg.evaluate("__GM_CLAIM(16, '阿丁')")
        assert await pg.evaluate("__GM_DB.orders.find(o => o.id === 16).status") == "open"
        assert "下单 7 分钟后才点「我已付款」（限时 5 分钟）" in await pg.evaluate("__GM_DB.autoLog[16].fails"), await pg.evaluate("__GM_DB.autoLog[16].fails")
        await pg.evaluate("__GM_DB.orders.find(o => o.id === 16).status = 'cancelled'")
        # 服务器还没跑 v5.8 迁移（返回里没有 max_minutes）：不显示这一项，保存时也不带
        await pg.evaluate("__GM_DB.auto.max_minutes = undefined"); await pay_page(pg, "open")
        await pg.wait_for_function("!document.querySelector('#autoCard [name=max_minutes]')")
        await pg.click("#autosave"); await toast(pg, "自动审批条件已保存")
        await pg.evaluate("__GM_DB.auto.max_minutes = 5"); await pay_page(pg, "open")
        await pg.wait_for_selector("#autoCard [name=max_minutes]")
        # 关闭：新订单不审，全部留给人工
        await pg.click("#autoflip"); await toast(pg, "已关闭自动审批")
        await has(pg, "#autoCard h2", "已关闭")
        assert await pg.locator("#autoflip").text_content() == "开启自动审批"
        await pg.evaluate(order(15, '810015', 'u3', 'SHOP_PATRON', 6, 60))
        await pg.evaluate("__GM_CLAIM(15, '阿乙')")
        assert await pg.evaluate("__GM_DB.orders.find(o => o.id === 15).status === 'open' && !__GM_DB.autoLog[15]")
        await pg.click("#autoflip"); await toast(pg, "已开启自动审批")

        # 人工确认过的单也能撤回（背包里那件不是这单发的就不收）
        await pg.click("[data-payok='11']"); await pg.click(".modal [data-ok]"); await toast(pg, "已确认")
        await pay_page(pg, "paid")
        await pg.wait_for_selector("[data-payrevoke='11']")
        assert await pg.locator("[data-paycheck='11']").count() == 0   # 不是自动发的：没有「对上了」

        # 操作日志里的名字
        await pg.click("[data-tab=log]")
        for t in ("自动发货", "抽查对上", "撤回订单", "自动审批设置"):
            await has(pg, "#view", t)
        await has(pg, "#view", "自动审批")   # 操作人
        assert not errs, errs
        await ctx.close()

        # ---- 普通管理员：看得到，不能改 ----
        ctx, pg, errs = await new_page(b)
        await login(pg, "gm_admin")
        await pay_page(pg)
        assert "只有站长能改自动审批" in await pg.text_content("#autoCard")
        assert await pg.locator("#autosave").count() == 0 and await pg.locator("#autoflip").count() == 0
        assert await pg.locator("#autoCard input:not([disabled])").count() == 0
        err = await pg.evaluate("__GM_MOCK.rpc('gm_pay_auto_set', { p_enabled: false }).then(() => 'ok', e => e.message)")
        assert err == "not_admin", err
        assert not errs, errs
        await ctx.close()

        # ---- 服务器还没跑迁移：订单页照旧，卡片里说怎么升级；没有「待抽查」、没有「撤回」 ----
        ctx, pg, errs = await new_page(b, NOAUTO)
        await login(pg, "gm_owner")
        await pg.evaluate("S.pst = 'auto'")
        await pay_page(pg)
        assert "20261208000000_pay_auto.sql" in await pg.text_content("#autoCard")
        assert await pg.input_value("#pst") == "open"
        assert await pg.locator("#pst option[value=auto]").count() == 0
        assert await pg.locator("[data-payok]").count() >= 1
        assert "待抽查" not in await pg.text_content("#view")
        await pg.click("[data-payok='1']"); await pg.click(".modal [data-ok]"); await toast(pg, "已确认")
        await pay_page(pg, "paid"); await has(pg, "#view table", "204817")
        assert await pg.locator("[data-payrevoke]").count() == 0
        await pg.click("[data-tab=overview]"); await pg.wait_for_selector(".todo")
        assert "待抽查" not in await pg.text_content(".todo")
        assert not errs, errs
        await ctx.close()

        # ---- 手机横屏 / 竖屏：不撑破页面；输入框、按钮够大 ----
        for vp in ({"width": 844, "height": 390}, {"width": 390, "height": 844}):
            ctx, pg, errs = await new_page(b, vp=vp)
            await login(pg, "gm_owner")
            await pay_page(pg)
            over = await pg.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
            assert over <= 0, (vp, over)
            small = await pg.evaluate("[...document.querySelectorAll('#autoCard input[type=number], #autoCard button')].map(e => e.getBoundingClientRect()).filter(r => r.height < 28 || r.width < 28).length")
            assert small == 0, (vp, small)
            await pg.locator("#autoCard").scroll_into_view_if_needed(); await shot(pg, f"phone_{vp['width']}")
            assert not errs, errs
            await ctx.close()
        await b.close()
    print("pay auto passed: auto ship + push, manual with reasons, v5.8 time limit (validate, save, slow claim stays manual, old server hides it), overview todo, check one / all, revoke (reason, item back, no more auto), owner settings + validation, disable, admin read-only, old server, phone")

asyncio.run(main())
