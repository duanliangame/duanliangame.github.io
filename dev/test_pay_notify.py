"""订单提醒（管理后台，假后端 dev/mock-gm.js）：待确认角标 / 标题 / 新单响铃和提示 / 桌面通知 / 手机推送设置（保存、打码、测试、暂停、清除）/ 只有站长能改 / 服务器没跑迁移时不影响订单页。

先在仓库根目录启动 python -m http.server 8765，然后运行：python dev/test_pay_notify.py（SHOTS=目录 时存截图）
数据库那边（触发器、pg_net 推送、权限）见 dev/test_gm.sql 末尾。
"""
import asyncio
import os
from pathlib import Path
from playwright.async_api import async_playwright

URL = os.environ.get("URL", "http://127.0.0.1:8765/admin/index.html")
ROOT = URL.split("/admin/")[0] + "/"
MOCK = Path(__file__).with_name("mock-gm.js")
SHOTS = os.environ.get("SHOTS")
KEY_URL = "https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=abcd-1234-SECRET9z"
# 桌面通知换成假的：记下弹了什么；轮询调快到 0.3 秒
FAKE = """window.__GM_POLL_MS = 300; window.__notes = [];
window.Notification = class { constructor(t, o) { window.__notes.push([t, o && o.body]); } close() {} };
window.Notification.permission = 'default'; window.Notification.requestPermission = async () => (window.Notification.permission = 'granted');"""
# 老服务器：没有订单提醒的函数
OLD_SERVER = """(() => { const t = setInterval(() => { if (!window.__GM_MOCK) return; clearInterval(t); const r0 = window.__GM_MOCK.rpc;
  window.__GM_MOCK.rpc = (fn, a) => /^gm_(notify|pay_pending)/.test(fn) ? Promise.reject(new Error('Could not find the function public.' + fn + ' without parameters in the schema cache')) : r0(fn, a); }, 0); })();"""


async def shot(pg, name, **kw):
    if SHOTS:
        Path(SHOTS).mkdir(parents=True, exist_ok=True)
        await pg.screenshot(path=str(Path(SHOTS) / f"notify_{name}.png"), **kw)


async def toast(pg, text, timeout=5000):
    await pg.wait_for_function("t => { const e = document.querySelector('#toast'); return e.classList.contains('on') && e.textContent.includes(t); }", arg=text, timeout=timeout)


async def has(pg, sel, text, timeout=5000):
    """等到某个元素出现并包含这段文字（页面重绘时元素会短暂消失）"""
    await pg.wait_for_function("([s, t]) => { const e = document.querySelector(s); return !!e && e.textContent.includes(t); }", arg=[sel, text], timeout=timeout)


async def badge(pg, n):
    await pg.wait_for_function("n => { const e = document.querySelector('[data-tab=pay] .badge'); return !!e && e.textContent === n; }", arg=str(n))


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


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME"))

        # ---- 站长 ----
        ctx, pg, errs = await new_page(b)
        await login(pg, "gm_owner")
        # 登录时已有 1 单待确认（假数据里的 204817）：角标、标题、提示
        await badge(pg, 1)
        assert (await pg.title()).startswith("(1) "), await pg.title()
        await toast(pg, "有 1 笔订单等你确认")

        await pg.click("[data-tab=pay]"); await pg.wait_for_selector("#notifyCard")
        card = await pg.text_content("#notifyCard")
        assert "未设置" in card and "推送地址怎么拿" in card, card
        assert await pg.locator("[data-tab=pay] .badge").count() == 1   # 切页签后角标还在

        # 桌面通知：开启（假的 Notification 直接给权限）
        await pg.click("#ndesk"); await toast(pg, "已开启桌面通知")
        await has(pg, "#notifyCard", "桌面通知：已开启")

        # 推送地址：不是 https / 内网地址都不收
        await pg.fill("#nurl", "http://example.com/x"); await pg.click("#nsave"); await toast(pg, "https://")
        await pg.fill("#nurl", "https://127.0.0.1/hook"); await pg.click("#nsave"); await toast(pg, "推送地址不对")
        await pg.fill("#nurl", "https://abc.supabase.co/functions/v1/x"); await pg.click("#nsave"); await toast(pg, "推送地址不对")
        # 企业微信机器人：保存后只显示打码的地址，完整密钥不出现在页面上
        await pg.fill("#nurl", KEY_URL); await pg.click("#nsave"); await toast(pg, "推送地址已保存")
        await has(pg, "#nstate", "已开启")
        st = await pg.text_content("#nstate")
        assert "企业微信群机器人" in st and "https://qyapi.weixin.qq.com/…ET9z" in st, st
        html = await pg.content()
        assert "abcd-1234" not in html, "完整推送地址出现在页面上"
        assert await pg.input_value("#nurl") == ""
        assert await pg.get_attribute("#nurl", "type") == "password"

        # 发送测试：成功 / 失败（企业微信回 errcode 93000）
        await pg.click("#ntest"); await toast(pg, "测试推送发出去了")
        await has(pg, "#notifyCard table", "测试")
        assert "成功" in await pg.text_content("#notifyCard table")
        await pg.evaluate("__GM_DB.notify.reply = { status: 200, body: '{\"errcode\":93000,\"errmsg\":\"invalid webhook url\"}' }")
        await pg.click("#ntest"); await toast(pg, "93000")
        await has(pg, "#notifyCard table", "失败")
        await pg.evaluate("__GM_DB.notify.reply = { status: 200, body: '{\"errcode\":0,\"errmsg\":\"ok\"}' }")
        assert [s["kind"] for s in await pg.evaluate("__GM_DB.notify.sent")] == ["test", "test"]
        await shot(pg, "pay_card", full_page=True)

        # 玩家点「我已付款」：服务器推送一条；页面 0.3 秒内角标 2、标题 (2)、提示、响铃、桌面通知，订单表自动刷新
        beeps0 = await pg.evaluate("PEND.beeps")
        assert await pg.evaluate("__GM_CLAIM(2)") is not None
        await badge(pg, 2)
        assert (await pg.title()).startswith("(2) ")
        await toast(pg, "新订单待确认：订单 551203")
        assert await pg.evaluate("PEND.beeps") > beeps0
        notes = await pg.evaluate("__notes")
        assert notes and notes[-1][0] == "断链 · 新订单待确认" and "551203" in notes[-1][1], notes
        await pg.wait_for_function("[...document.querySelectorAll('#view tr')].some(r => r.textContent.includes('551203') && r.querySelector('.tag.warn'))")
        sent = await pg.evaluate("__GM_DB.notify.sent")
        assert sent[-1]["kind"] == "order" and sent[-1]["order"] == "551203", sent
        await shot(pg, "new_order")

        # 在订单页填东西时不自动刷新（免得把正在填的内容冲掉），但角标照样更新
        await pg.evaluate("__GM_DB.orders.push({ id: 3, code: '700001', uid: 'u2', item_id: 'SHOP_PORTRAITS', amount: 30, channel: 'wechat', status: 'open', payer_note: '', claimed_at: null, decided_at: null, reason: null, created_at: new Date().toISOString() })")
        await pg.fill("#pamt", "12.5")
        assert await pg.evaluate("__GM_CLAIM(3)") is not None
        await badge(pg, 3)
        await pg.wait_for_timeout(500)
        assert await pg.input_value("#pamt") == "12.5"

        # 暂停推送：服务器不再推，页面照样提醒
        await pg.click("#nflip"); await toast(pg, "已暂停推送")
        await has(pg, "#nstate", "已暂停")
        await pg.evaluate("__GM_DB.orders.push({ id: 4, code: '700002', uid: 'u4', item_id: 'SHOP_PATRON', amount: 30, channel: 'alipay', status: 'open', payer_note: '', claimed_at: null, decided_at: null, reason: null, created_at: new Date().toISOString() })")
        n_sent = len(await pg.evaluate("__GM_DB.notify.sent")); alerts = await pg.evaluate("PEND.alerts")
        assert await pg.evaluate("__GM_CLAIM(4)") is None
        await badge(pg, 4)
        assert len(await pg.evaluate("__GM_DB.notify.sent")) == n_sent
        assert await pg.evaluate("PEND.alerts") > alerts
        await pg.click("#nflip"); await toast(pg, "已恢复推送")

        # 确认到账后角标减一
        await pg.click("[data-payok='2']"); await pg.wait_for_selector(".modal"); await pg.click(".modal [data-ok]")
        await toast(pg, "已确认，已发货")
        await badge(pg, 3)

        # 清除地址（要确认）
        await pg.click("#nclear"); await pg.wait_for_selector(".modal"); await pg.click(".modal [data-ok]")
        await toast(pg, "已清除推送地址")
        await has(pg, "#nstate", "未设置")
        assert await pg.locator("#ntest").count() == 0

        # 操作日志里有「订单提醒设置」，日志里的地址也是打码的
        await pg.click("[data-tab=log]"); await has(pg, "#view", "订单提醒设置")
        assert "abcd-1234" not in await pg.evaluate("JSON.stringify(__GM_DB.log)")
        # 提示音可以关
        await pg.click("[data-tab=pay]"); await pg.wait_for_selector("#nbeepon")
        await pg.uncheck("#nbeepon"); b0 = await pg.evaluate("PEND.beeps")
        await pg.evaluate("__GM_DB.orders.push({ id: 5, code: '700003', uid: 'u3', item_id: 'SHOP_DUANLIAN', amount: 6, channel: 'wechat', status: 'open', payer_note: '', claimed_at: null, decided_at: null, reason: null, created_at: new Date().toISOString() }); __GM_CLAIM(5)")
        await toast(pg, "700003")
        assert await pg.evaluate("PEND.beeps") == b0
        await pg.click("#nbeep"); assert await pg.evaluate("PEND.beeps") == b0 + 1   # 试听不受开关影响
        assert not errs, errs
        await ctx.close()

        # ---- 普通管理员：看得到状态，不能改 ----
        ctx, pg, errs = await new_page(b)
        await pg.evaluate("__GM_DB.notify.url = 'https://oapi.dingtalk.com/robot/send?access_token=zzzz9999'; __GM_DB.notify.enabled = true")
        await login(pg, "gm_admin")
        await pg.click("[data-tab=pay]"); await pg.wait_for_selector("#notifyCard")
        card = await pg.text_content("#notifyCard")
        assert "只有站长能改推送设置" in card and "钉钉群机器人" in card and "zzzz9999" not in card, card
        assert await pg.locator("#nurl").count() == 0 and await pg.locator("#ntest").count() == 0
        err = await pg.evaluate("__GM_MOCK.rpc('gm_notify_set', { p_url: '', p_enabled: false }).then(() => 'ok', e => e.message)")
        assert err == "not_admin", err
        assert not errs, errs
        await ctx.close()

        # ---- 服务器还没跑迁移：订单页照常，卡片里提示；不再轮询 ----
        ctx, pg, errs = await new_page(b, OLD_SERVER)
        await login(pg, "gm_owner")
        await pg.click("[data-tab=pay]"); await pg.wait_for_selector("#notifyCard")
        assert "20261206000000_pay_notify.sql" in await pg.text_content("#notifyCard")
        assert await pg.locator("[data-payok]").count() >= 1
        await pg.wait_for_function("PEND.off === true")
        assert await pg.locator("[data-tab=pay] .badge").count() == 0
        assert not errs, errs
        await ctx.close()

        # ---- 手机横屏：卡片不撑破页面 ----
        ctx, pg, errs = await new_page(b, vp={"width": 844, "height": 390})
        await login(pg, "gm_owner")
        await pg.click("[data-tab=pay]"); await pg.wait_for_selector("#notifyCard")
        over = await pg.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
        assert over <= 0, over
        await pg.locator("#notifyCard").scroll_into_view_if_needed(); await shot(pg, "phone")
        assert not errs, errs
        await ctx.close()
        await b.close()
    print("pay notify passed: badge/title, new-order alert (toast, beep, desktop note, auto refresh), push url save/mask/test/pause/clear, owner only, old server, phone")


asyncio.run(main())
