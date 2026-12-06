"""扫码购买（v4.6，半自动）：玩家下单 → 看到收款码、金额、订单号 → 我已付款 → 管理员确认后到账、收到到账信；取消；没码不显示。

先在仓库根目录启动 python -m http.server 8765，然后运行：python dev/test_pay.py
用 dev/mock-supabase.js 代替真实后端（同 20261203000000_qrpay.sql）；管理员确认那一步直接改模拟数据，等同服务器 gm_pay_decide。
"""
import asyncio
import os
from pathlib import Path
from playwright.async_api import async_playwright, expect

URL = os.environ.get("URL", "http://127.0.0.1:8765/index.html")
ROOT = URL.rsplit("/", 1)[0] + "/"
SHOTS = os.environ.get("SHOTS")
# 1x1 的 PNG 当收款码图（真码是作者上传的固定金额码）
PNG = "data:image/png;base64," + "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==" * 2


async def shop_cat(page, cat):
    """v5.1：商城先看货架再进分区——扫码购买的称号在「称号」，订单在「我的订单」。等过渡动画的残影收掉再往下点"""
    if await page.locator("#shopBody").get_attribute("data-cat") != "shelf":
        await page.locator("#shopBack").click()
        await page.wait_for_selector("#shopBody[data-cat=shelf]")
    await page.locator(f"#shopBody [data-shopcat={cat}]").click()
    await page.wait_for_selector(f"#shopBody[data-cat={cat}]")
    await page.wait_for_function("!document.querySelector('.fx-ghost, .fx-fly')")


async def shop_titles(page):
    await shop_cat(page, "titles")


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME"))
        for vp, mobile in (({"width": 1280, "height": 720}, False), ({"width": 844, "height": 390}, True)):
            ctx = await b.new_context(viewport=vp, is_mobile=mobile, has_touch=mobile, service_workers="block")
            await ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith(ROOT) else r.fulfill(status=200, body=""))
            await ctx.add_init_script(path=str(Path(__file__).with_name("mock-supabase.js")))
            await ctx.add_init_script("new MutationObserver((ms, ob) => { const m = document.querySelector('meta[name=dl-ver]'); if (m) { localStorage.setItem('duanlian.notes.v1', 'v' + m.content); ob.disconnect(); } }).observe(document, { childList: true, subtree: true })")   # 不弹更新公告
            page = await ctx.new_page()
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            await page.goto(URL)
            await page.wait_for_selector("#tSpot canvas")

            # 没有收款码：商城照旧显示「即将上线」，没有扫码按钮
            await page.evaluate("DUANLIAN.go('PG_SHOP')"); await shop_titles(page)
            await page.wait_for_function("document.querySelector('#shopBody').textContent.includes('即将上线')")
            assert await page.locator("[data-qrbuy]").count() == 0

            # 上传两张码：微信 ¥6、支付宝 ¥6（断链者 6 元）；没登录时显示「登录后扫码购买」
            png = await page.evaluate("() => { const c = document.createElement('canvas'); c.width = c.height = 240; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 240, 240); g.fillStyle = '#000'; for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) if ((x * 7 + y * 13 + x * y) % 3 === 0) g.fillRect(x * 10, y * 10, 10, 10); return c.toDataURL('image/png'); }")
            await page.evaluate("png => localStorage.setItem('mock.t.pay_codes', JSON.stringify([{ channel: 'wechat', amount: 6, image: png, active: true }, { channel: 'alipay', amount: 6, image: png, active: true }]))", png)
            await page.evaluate("DUANLIAN.go('PG_TITLE')"); await page.evaluate("DUANLIAN.go('PG_SHOP')"); await shop_titles(page)
            await expect(page.locator("#shopBody [data-go=PG_ACCOUNT]", has_text="登录后扫码购买")).to_have_count(1)
            await page.evaluate("DUANLIAN.accSignUp('payer', 'demo-payer', '付款人', 'CH_JIN')")
            await page.wait_for_function("DUANLIAN.ACC.state === 'in'")
            await page.evaluate("DUANLIAN.go('PG_TITLE')"); await page.evaluate("DUANLIAN.go('PG_SHOP')"); await shop_titles(page)
            buy = page.locator("[data-qrbuy=SHOP_DUANLIAN]")
            await expect(buy).to_have_text("扫码购买 ¥6")
            assert await page.locator("[data-qrbuy=SHOP_ZHONGYAN]").count() == 0   # ¥12 没有码

            # 下单：两种渠道 → 选微信 → 收款码 + 金额 + 订单号
            await buy.click()
            await page.locator("#modal [data-qrch=wechat]").click()
            await expect(page.locator("#modal .qrimg")).to_be_visible()
            box = await page.evaluate("() => { const r = document.querySelector('#modal .qrimg').getBoundingClientRect(), b = document.querySelector('#modal .ibox').getBoundingClientRect(); return { w: r.width, natural: document.querySelector('#modal .qrimg').naturalWidth, fits: b.bottom <= innerHeight + 1 && b.top >= -1, scroll: document.querySelector('#modal .ibox').scrollHeight > document.querySelector('#modal .ibox').clientHeight }; }")
            assert box["natural"] == 240 and box["w"] > 100 and box["fits"], box
            btn = await page.evaluate("() => { const r = document.querySelector('#modal [data-qrlater]').getBoundingClientRect(); return r.bottom <= innerHeight + 1 && r.top >= 0; }")
            assert btn, '按钮要在一屏之内'
            code = (await page.locator("#modal .qcode").text_content()).strip()
            assert len(code) == 6 and code.isdigit(), code
            await expect(page.locator("#modal .qamt")).to_contain_text("¥6 · 微信")
            await expect(page.locator("#modal ol")).to_contain_text(code)
            href = await page.locator("#modal a[download]").get_attribute("href")
            assert href.startswith("data:image/png"), href[:30]
            if SHOTS:
                Path(SHOTS).mkdir(parents=True, exist_ok=True); await page.wait_for_timeout(300)
                await page.screenshot(path=str(Path(SHOTS) / f"pay_qr_{vp['width']}.png"))
            # 稍后再付 → 商品卡变成「继续付款」，「我的订单」里是待付款，可以取消
            await page.locator("#modal [data-qrlater]").click()
            await expect(page.locator(f"[data-qropen]", has_text=code).first).to_be_visible()
            await shop_cat(page, "orders")
            await expect(page.locator(".qorders li", has_text=code)).to_contain_text("待付款")
            # 再下单同一件：沿用同一张订单
            await page.locator(".qorders li", has_text=code).locator("[data-qropen]").click()
            await page.fill("#qrNote", "付款人小号")
            await page.locator("#modal [data-qrclaim]").click()
            await expect(page.locator("#modal")).to_contain_text("你已经提交了「我已付款」")
            await page.locator("#modal [data-qrlater]").click()
            await expect(page.locator(".qorders li", has_text=code)).to_contain_text("等待确认")
            assert await page.locator(".qorders li", has_text=code).locator("[data-qrcancel]").count() == 0   # 点过「我已付款」不能取消
            row = await page.evaluate("JSON.parse(localStorage.getItem('mock.t.pay_orders'))[0]")
            assert row["payer_note"] == "付款人小号" and row["claimed_at"] and row["amount"] == 6, row
            assert await page.evaluate("JSON.parse(localStorage.getItem('mock.t.pay_orders')).length") == 1

            # 管理员确认（等同 gm_pay_decide）：订单 paid、进背包、寄到账信 → 商城显示已拥有，邮箱有到账通知
            await page.evaluate("""uid => {
              const o = JSON.parse(localStorage.getItem('mock.t.pay_orders')); o[0].status = 'paid'; localStorage.setItem('mock.t.pay_orders', JSON.stringify(o));
              const inv = JSON.parse(localStorage.getItem('mock.t.inventory') || '[]'); inv.push({ uid, item_id: 'SHOP_DUANLIAN' }); localStorage.setItem('mock.t.inventory', JSON.stringify(inv));
              const m = JSON.parse(localStorage.getItem('mock.t.mail') || '[]'); m.push({ id: 1, recipient: uid, sender: null, sender_nick: '断链官方', kind: 'system', subject: '到账通知', body: '订单已确认到账', created_at: new Date().toISOString(), read_at: null }); localStorage.setItem('mock.t.mail', JSON.stringify(m));
            }""", await page.evaluate("DUANLIAN.ACC.user.id"))
            await page.evaluate("DUANLIAN.go('PG_TITLE')"); await page.evaluate("DUANLIAN.go('PG_SHOP')"); await shop_titles(page)
            await expect(page.locator("[data-shopuse=SHOP_DUANLIAN]")).to_be_visible()
            assert await page.locator("[data-qrbuy=SHOP_DUANLIAN]").count() == 0
            await shop_cat(page, "orders")
            await expect(page.locator(".qorders li", has_text=code)).to_contain_text("已到账")
            await page.evaluate("DUANLIAN.go('PG_TITLE')")
            await page.locator("#mailChip").click()
            await expect(page.locator("#mailBody .mhead", has_text="到账通知")).to_contain_text("断链官方")

            # 新的一单：取消
            await page.evaluate("png => { const c = JSON.parse(localStorage.getItem('mock.t.pay_codes')); c.push({ channel: 'wechat', amount: 30, image: png, active: true }); localStorage.setItem('mock.t.pay_codes', JSON.stringify(c)); }", png)
            await page.evaluate("DUANLIAN.go('PG_SHOP')"); await shop_titles(page)
            await page.locator("[data-qrbuy=SHOP_PATRON]").click()   # 只有微信一种 → 直接出码
            await expect(page.locator("#modal .qamt")).to_contain_text("¥30")
            code2 = (await page.locator("#modal .qcode").text_content()).strip()
            assert code2 != code, code2
            await page.locator("#modal [data-qrlater]").click()
            await shop_cat(page, "orders")
            await page.locator(".qorders li", has_text=code2).locator("[data-qrcancel]").click()
            await expect(page.locator(".qorders li", has_text=code2)).to_contain_text("已取消")
            await shop_cat(page, "titles")
            await expect(page.locator("[data-qrbuy=SHOP_PATRON]")).to_be_visible()

            # v4.7：只有一张微信通用码（不定金额）+ 终焉行者限时优惠 ¥9.6（剩两天多）→ 所有价格都能买，按优惠价下单，提示自己输金额
            await page.evaluate("""png => { localStorage.setItem('mock.t.pay_codes', JSON.stringify([{ channel: 'wechat', amount: null, image: png, active: true }]));
              localStorage.setItem('mock.t.shop_items_patch', JSON.stringify({ SHOP_ZHONGYAN: { sale_cny: 9.6, sale_until: new Date(Date.now() + 50 * 3600e3).toISOString() } })); }""", png)
            await page.evaluate("DUANLIAN.go('PG_TITLE')"); await page.evaluate("DUANLIAN.go('PG_SHOP')"); await shop_titles(page)
            zy = page.locator("[data-qrbuy=SHOP_ZHONGYAN]")
            await expect(zy).to_contain_text("¥9.6"); await expect(zy.locator("s.qold")).to_have_text("¥12")
            await expect(page.locator(".sitem", has=zy).locator(".qsale")).to_contain_text("剩 2 天")
            await expect(page.locator("[data-qrbuy=SHOP_PATRON]")).to_have_text("扫码购买 ¥30")   # 通用码：没有固定码的价格也能买
            await zy.click()
            await expect(page.locator("#modal .qamt")).to_contain_text("¥9.6 · 微信")
            await expect(page.locator("#modal ol")).to_contain_text("金额填 ¥9.6")
            await expect(page.locator("#modal .qrimg")).to_be_visible()
            o = await page.evaluate("JSON.parse(localStorage.getItem('mock.t.pay_orders')).find(r => r.item_id === 'SHOP_ZHONGYAN')")
            assert o["amount"] == 9.6 and o["channel"] == "wechat", o
            await page.locator("#modal [data-qrlater]").click()
            # 优惠过期：按原价，没有划线价
            await page.evaluate("localStorage.setItem('mock.t.shop_items_patch', JSON.stringify({ SHOP_PATRON: { sale_cny: 1, sale_until: new Date(Date.now() - 1000).toISOString() } }))")
            await page.evaluate("DUANLIAN.go('PG_TITLE')"); await page.evaluate("DUANLIAN.go('PG_SHOP')"); await shop_titles(page)
            await expect(page.locator("[data-qrbuy=SHOP_PATRON]")).to_have_text("扫码购买 ¥30")
            await expect(page.locator(".qsale")).to_have_count(0)
            await page.evaluate("localStorage.removeItem('mock.t.shop_items_patch')")
            if SHOTS:
                await page.screenshot(path=str(Path(SHOTS) / f"pay_shop_{vp['width']}.png"))

            # v5.7 自动审批：服务器审过就当场到账——结果框「已到账」、提示、商城显示已拥有、我的订单「已到账」、邮箱有到账通知
            await page.evaluate("localStorage.setItem('mock.t.pay_auto', 'true')")
            await page.evaluate("DUANLIAN.go('PG_TITLE')"); await page.evaluate("DUANLIAN.go('PG_SHOP')"); await shop_titles(page)
            await page.locator("[data-qrbuy=SHOP_PATRON]").click()
            await expect(page.locator("#modal .qamt")).to_contain_text("¥30 · 微信")   # 等新订单的框出来（旧框的订单号还在）
            await expect(page.locator("#modal ol")).to_contain_text("订单核对通过就到账")
            code3 = (await page.locator("#modal .qcode").text_content()).strip()
            await page.locator("#modal [data-qrclaim]").click()
            await expect(page.locator("#modal b").first).to_have_text("已到账 · 断链赞助人")
            await expect(page.locator("#modal .qcode")).to_have_text(code3)
            await expect(page.locator("#toast")).to_contain_text("已到账：「断链赞助人」放进背包了")
            assert await page.locator("#modal [data-qrclaim]").count() == 0 and await page.locator("#modal .qrimg").count() == 0
            if SHOTS:
                await page.screenshot(path=str(Path(SHOTS) / f"pay_auto_{vp['width']}.png"))
            await page.locator("#modal [data-qrlater]").click()
            await expect(page.locator("[data-shopuse=SHOP_PATRON]")).to_be_visible()
            assert await page.locator("[data-qrbuy=SHOP_PATRON]").count() == 0
            await shop_cat(page, "orders")
            await expect(page.locator(".qorders li", has_text=code3)).to_contain_text("已到账")
            assert await page.evaluate("c => JSON.parse(localStorage.getItem('mock.t.mail')).some(m => m.subject === '到账通知' && m.body.includes(c))", code3)
            await page.evaluate("localStorage.removeItem('mock.t.pay_auto')")
            assert not errors, errors
            await ctx.close()
        print("pay passed: no codes hidden, login gate, two channels, QR + amount + code, save image, later, reuse order, claim note, no cancel after claim, confirm → owned + mail, cancel, sale, v5.7 auto approval → instant delivery, 844x390")
        await b.close()


if __name__ == "__main__":
    asyncio.run(main())
