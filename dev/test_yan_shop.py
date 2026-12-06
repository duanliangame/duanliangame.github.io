"""Local browser regression for the standalone Observatory item."""

import asyncio
import json
import os
from pathlib import Path

from playwright.async_api import async_playwright, expect

from test_pay import ROOT, URL, shop_cat


SKU = "SHOP_YAN_OBSERVATORY"
PAY_CODES = "mock.t.pay_codes"
PIXEL = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0r0AAAAASUVORK5CYII="
UI_SKU = {
    "id": SKU, "kind": "bundle", "name": "衍 · 观星台",
    "descr": "衍的独立立绘皮肤，含专属动作、招式演出和破链特效。获得后可在英雄页装备。",
    "price_cny": 2.99, "sort": 110
}
ART = "/shop/yan-observatory/v1/"


async def main():
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=os.environ.get("CHROME"))
        context = await browser.new_context(
            viewport={"width": 844, "height": 390}, is_mobile=True, has_touch=True,
            service_workers="block", reduced_motion="reduce"
        )
        await context.route("**/*", lambda route: route.continue_() if route.request.url.startswith(ROOT) else route.abort())
        mock = Path(__file__).with_name("mock-supabase.js").read_text(encoding="utf-8")
        fixture = json.dumps(UI_SKU, ensure_ascii=False)
        mock = mock.replace("return SHOP_ITEMS.map(i =>", f"return [...SHOP_ITEMS, {fixture}].map(i =>")
        await context.add_init_script(mock)
        await context.add_init_script("""(() => {
          localStorage.setItem('duanlian.notes.v1','v5.5');
          window.yanDraws = 0;
          const original = CanvasRenderingContext2D.prototype.drawImage;
          CanvasRenderingContext2D.prototype.drawImage = function(img, ...args) {
            if (this.canvas.id === 'cv' && img.src && img.src.includes('/yan-observatory/') && !img.src.endsWith('plate.webp')) yanDraws++;
            return original.call(this,img,...args);
          };
        })()""")
        page = await context.new_page()
        errors, loaded = [], []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("request", lambda req: loaded.append(req.url) if ART in req.url else None)
        await page.goto(URL)
        await page.wait_for_function("DUANLIAN.ACC.state === 'out'")
        await page.evaluate("DUANLIAN.accSignUp('seller_fixture','local-check','测试用户','CH_JIN')")
        await page.wait_for_function("DUANLIAN.ACC.state === 'in'")

        await page.evaluate("DUANLIAN.go('PG_MOVES')")
        yan = page.locator("#mvTabs [data-mvtab=CH_YAN]")
        await expect(yan).to_have_text("衍 · 观星司历")
        await yan.click()
        for name in ("萤火流光", "土河车", "天机变", "八门搬运", "地龙游", "乱金柝", "拨转四盘"):
            await expect(page.locator("#mvTable").get_by_text(name, exact=True)).to_be_visible()

        async def open_shop():
            await page.evaluate("DUANLIAN.go('PG_TITLE'); DUANLIAN.go('PG_SHOP')")
            await shop_cat(page, "yan")

        async def fixture_shop(codes):
            await page.evaluate("([k,codes]) => localStorage.setItem(k,JSON.stringify(codes))", [PAY_CODES, codes])
            await open_shop()

        await fixture_shop([])
        await expect(page.locator("#shopBody")).to_contain_text("¥2.99")
        await expect(page.locator("#shopBody")).to_contain_text("暂未开放购买")
        assert await page.locator(f"[data-qrpick={SKU}]").count() == 0
        await page.get_by_role("button", name="预览立绘").click()
        await expect(page.locator("#shopPreview img")).to_be_visible()
        await expect(page.locator("#shopPreviewName")).to_have_text("衍 · 角色立绘")
        assert all(url.endswith("/plate.webp") for url in loaded), loaded
        await page.get_by_role("button", name="关闭预览").click()

        await fixture_shop([
            {"channel": "wechat", "amount": None, "image": PIXEL},
            {"channel": "alipay", "amount": None, "image": PIXEL},
        ])
        buy = page.locator(f"[data-qrpick={SKU}]")
        await expect(buy).to_have_text("购买 ¥2.99")
        assert await page.locator("#PG_SHOP .panel").evaluate("(p) => p.scrollWidth <= p.clientWidth + 1")
        if os.environ.get("YAN_SHOP_SHOTS"):
            output = Path(os.environ["YAN_SHOP_SHOTS"])
            output.mkdir(parents=True, exist_ok=True)
            await expect(page.locator("#toast")).not_to_have_class("on")
            await page.locator("#PG_SHOP").screenshot(path=output/"观星台-独立商品-模拟商城.png")
        await buy.click()   # v5.8：商品下面出现微信 / 支付宝，点了才弹收款码
        await expect(page.locator(f".qpick [data-qritem={SKU}]")).to_have_text(["微信支付", "支付宝"])
        await page.locator(f".qpick [data-qrch=wechat][data-qritem={SKU}]").click()
        await expect(page.locator("#modal .qamt")).to_contain_text("¥2.99 · 微信")
        await expect(page.locator("#modal ol")).to_contain_text("金额填 ¥2.99")
        await page.locator("#modal [data-qrclaim]").click()
        await expect(page.locator("#modal")).to_contain_text("核对账单后")
        await page.locator("#modal [data-qrlater]").click()
        assert not await page.evaluate("JSON.parse(localStorage.getItem('mock.t.inventory') || '[]').length")

        uid = await page.evaluate("DUANLIAN.ACC.user.id")
        await page.evaluate("""([uid,sku]) => {
          const orders=JSON.parse(localStorage.getItem('mock.t.pay_orders'));
          orders[0].status='paid';
          localStorage.setItem('mock.t.pay_orders',JSON.stringify(orders));
          localStorage.setItem('mock.t.inventory',JSON.stringify([{ uid,item_id:sku }]));
        }""", [uid, SKU])
        await page.evaluate("DUANLIAN.go('PG_BAG')")
        await page.locator("#PG_BAG [data-inventory-refresh]").click()
        await expect(page.locator("#bagBody")).to_contain_text("衍 · 观星台")
        await page.locator("#bagBody [data-yan-wardrobe]").click()
        await expect(page.locator("#heroList [data-wardrobe-hero=CH_YAN]")).to_have_attribute("aria-pressed", "true")
        await page.locator("[data-wardrobe-equip=CH_YAN]").click()
        await expect(page.locator("[data-wardrobe-equip=CH_YAN]")).to_have_text("卸下立绘")
        await page.wait_for_function("DUANLIAN.ACC.user.user_metadata.duanlian_skin_CH_YAN === true")
        await page.wait_for_function("performance.getEntriesByType('resource').some(r => r.name.endsWith('/between.webp'))")
        await page.evaluate("DUANLIAN.startMatch({ mode:'train', p1:'CH_YAN', p2:'CH_JIN', stage:'STG_04', seed:19 })")
        await expect(page.locator("#PG_BATTLE")).to_have_class("page on")
        try:
            await page.wait_for_function("window.yanDraws > 0", timeout=5000)
        except Exception as error:
            state = await page.evaluate("""() => {
              const D = DUANLIAN;
              return {page:D.G.page, user:D.ACC.state, portrait:D.ACC.user.user_metadata.duanlian_skin_CH_YAN, drawn:yanDraws};
            }""")
            raise AssertionError((state, errors, loaded)) from error
        await page.evaluate("DUANLIAN.go('PG_HEROES')")
        await page.locator("#heroList [data-wardrobe-hero=CH_JIN]").click()
        await expect(page.locator("[data-wardrobe-equip=CH_JIN]")).to_have_count(0)

        await page.evaluate("localStorage.setItem('mock.t.inventory','[]'); DUANLIAN.go('PG_BAG')")
        await page.locator("#PG_BAG [data-inventory-refresh]").click()
        await expect(page.locator("#bagBody")).not_to_contain_text("衍 · 观星台")
        await page.evaluate("""() => {
          window.yanDraws=0; DUANLIAN.startMatch({ mode:'train', p1:'CH_YAN', p2:'CH_JIN', stage:'STG_04', seed:19 });
        }""")
        await page.wait_for_timeout(200)
        assert await page.evaluate("window.yanDraws") == 0
        assert not errors, errors
        await browser.close()
    print("standalone shop passed: generic QR and fixed order price, claim isolation, owned-only skin, revoke and mobile viewport")


if __name__ == "__main__":
    asyncio.run(main())
