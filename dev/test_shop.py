"""商城预览、七张立绘、已拥有称号和横屏回归。"""
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

URL = os.environ.get("URL", "http://127.0.0.1:8765/index.html")
MOCK = Path(__file__).with_name("mock-supabase.js")


def title_open(page, sel):
    """v5.2 标题页分组：除了「对战电脑」，其余按钮在四组里（出战 / 江湖 / 行囊 / 系统），先点开按钮所在的那一组"""
    g = page.evaluate("s => document.querySelector(s)?.closest('.t-gbtns')?.dataset.tgrp || ''", sel)
    if not g or page.locator(f'#tGPane:not([hidden]) .t-gbtns.g-on[data-tgrp="{g}"]').count():
        return
    if page.locator("#tGPane:not([hidden])").count():
        page.locator("#tGBack").click()
        page.wait_for_function("!document.querySelector('.fx-ghost, .fx-fly')")
    page.locator(f'#tGroups [data-tgrp="{g}"]').click()
    page.wait_for_function("!document.querySelector('.fx-ghost, .fx-fly')")   # 过渡残影带原 class，收掉再点


def main():
    with sync_playwright() as p:
        chrome = os.environ.get("CHROME")
        browser = p.chromium.launch(**({"executable_path": chrome} if chrome else {}))
        ctx = browser.new_context(viewport={"width": 844, "height": 390}, service_workers="block")
        ctx.add_init_script("if (window === window.top) {\n" + MOCK.read_text(encoding="utf-8") + "\n}")
        ctx.add_init_script("""if (window === window.top) {
          window.portraitDraws = 0;
          const draw = CanvasRenderingContext2D.prototype.drawImage;
          CanvasRenderingContext2D.prototype.drawImage = function(image, ...rest) {
            if (this.canvas.id === 'cv' && image instanceof HTMLImageElement && image.src.startsWith('data:image/webp'))
              window.portraitDraws++;
            return draw.call(this, image, ...rest);
          };
        }""")
        origin = URL.rsplit("/", 1)[0]
        ctx.route("**/*", lambda route: route.continue_() if route.request.url.startswith(origin + "/") else route.abort())
        page = ctx.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(URL)
        page.wait_for_function("DUANLIAN.ACC.state === 'out'")
        title_open(page, "#PG_TITLE [data-go=PG_BAG]")
        page.locator("#PG_TITLE [data-go=PG_BAG]").click()
        expect(page.locator("#bagBody").get_by_text("登录后查看账户道具")).to_be_visible()
        page.locator("#PG_BAG [data-go=PG_TITLE]").click()
        title_open(page, "#PG_TITLE [data-go=PG_SHOP]")
        page.locator("#PG_TITLE [data-go=PG_SHOP]").click()
        expect(page.get_by_role("button", name="支付宝 · 即将上线")).to_be_disabled()
        expect(page.get_by_role("button", name="微信支付 · 即将上线")).to_be_disabled()
        # v5.1：商城先看货架，点进一类再看商品；「上一步」回货架
        expect(page.locator("#shopBody [data-shopcat]")).to_have_count(3)   # 立绘演武包 / 全角色立绘 / 称号（没订单时不显示「我的订单」）
        assert page.locator("#PG_SHOP .panel").evaluate("(p) => p.scrollWidth <= p.clientWidth + 1")
        page.locator("#shopBody [data-shopcat=pack]").click()
        expect(page.get_by_role("heading", name="全角色立绘组合包")).to_be_visible()
        expect(page.locator(".portrait-pack .shopsoon")).to_have_text("即将上线")
        expect(page.locator("[data-shop-portrait]")).to_have_count(7)
        expect(page.locator("#shopSteps [aria-current=step]")).to_contain_text("全角色立绘")
        for button in page.locator("[data-shop-portrait]").all():
            button.click()
            expect(page.locator("#shopPreview")).to_be_visible()
            page.wait_for_function("document.querySelector('#shopPreview img').naturalWidth > 0")
            page.get_by_role("button", name="关闭预览").click()
        assert page.locator("#PG_SHOP .panel").evaluate("(p) => p.scrollWidth <= p.clientWidth + 1")
        page.locator("#shopBack").click()
        expect(page.locator("#shopBody [data-shopcat=edition]")).to_be_visible()
        page.locator("#shopBody [data-shopcat=edition]").click()
        edition = page.locator(".shop-edition")
        expect(edition.get_by_role("heading", name="十一人立绘演武包")).to_be_visible()
        expect(page.locator("[data-edition], #editionTrial")).to_have_count(0)   # v5.9：试招已删掉，改成实战演示影片
        demo, video = page.locator("#editionDemo"), page.locator("#editionDemoVideo")
        assert not video.evaluate("v => v.getAttribute('src')")   # 没点之前不下载影片
        edition.get_by_role("button", name="观看演示").click()
        expect(demo).to_be_visible()
        expect(demo.get_by_text("实战演示")).to_be_visible()
        assert video.evaluate("v => v.src").endswith("/shop/demo/edition-demo.mp4")
        page.wait_for_function("document.querySelector('#editionDemoVideo').readyState >= 1")   # 影片真的能加载
        assert video.evaluate("v => v.duration") > 10
        page.keyboard.press("Escape")   # Esc 只关演示，不退出分区
        expect(demo).not_to_be_visible()
        expect(edition.get_by_role("heading", name="十一人立绘演武包")).to_be_visible()
        page.wait_for_function("document.querySelector('#editionDemoVideo').paused", timeout=3000)   # 关掉就暂停（close 事件稍后才到）
        edition.get_by_role("button", name="观看演示").click()
        demo.get_by_role("button", name="返回商城").click()
        expect(demo).not_to_be_visible()
        page.keyboard.press("Escape")   # 分区里按 Esc 回货架
        expect(page.locator("#shopBody [data-shopcat=titles]")).to_be_visible()

        page.evaluate("DUANLIAN.accSignUp('buyer_a', 'buyer-a-test', '测试买家', 'CH_JIN')")
        page.wait_for_function("DUANLIAN.ACC.state === 'in'")
        page.evaluate("""() => localStorage.setItem('mock.t.inventory', JSON.stringify([
            { uid: DUANLIAN.ACC.user.id, item_id: 'SHOP_DUANLIAN' },
            { uid: DUANLIAN.ACC.user.id, item_id: 'SHOP_PORTRAITS' },
            { uid: DUANLIAN.ACC.user.id, item_id: 'SHOP_PORTRAIT_EDITION' },
        ]))""")
        page.evaluate("DUANLIAN.go('PG_TITLE'); DUANLIAN.go('PG_SHOP')")
        page.locator("#shopBody [data-shopcat=pack]").click()
        expect(page.locator(".portrait-pack").get_by_text("已拥有")).to_be_visible()
        page.locator("#shopSteps [data-selstep='0']").click()   # 点链节回货架
        page.locator("#shopBody [data-shopcat=edition]").click()
        expect(edition.get_by_text("已拥有")).to_be_visible()
        edition.get_by_role("button", name="前往背包").click()
        page.locator("#PG_BAG").get_by_role("button", name="去装备").click()
        heroes = page.locator("#PG_HEROES")
        expect(heroes.locator("#heroList button")).to_have_count(page.evaluate("DUANLIAN.CHARS.length"))
        heroes.get_by_role("button", name="装备立绘", exact=True).click()
        expect(heroes.get_by_role("button", name="卸下立绘")).to_be_enabled()
        expect(heroes.locator(".hero-plate img")).to_be_visible()
        page.reload()
        page.wait_for_function("DUANLIAN.ACC.state === 'in'")
        title_open(page, "#PG_TITLE [data-go=PG_HEROES]")
        page.locator("#PG_TITLE [data-go=PG_HEROES]").click()
        expect(heroes.get_by_role("button", name="卸下立绘")).to_be_visible()
        heroes.locator("[data-wardrobe-hero=CH_LAN]").click()
        expect(heroes.get_by_role("button", name="装备立绘", exact=True)).to_be_visible()
        heroes.locator("#heroesBack").click()
        title_open(page, "#PG_TITLE [data-mode=train]")
        page.locator("#PG_TITLE [data-mode=train]").click()
        page.locator("#sideP1 [data-id=CH_JIN]").click()
        expect(page.locator("#selectOutfit")).to_have_text("立绘已装备")
        page.locator("#btnFight").click()
        page.wait_for_function("DUANLIAN.G.page === 'PG_BATTLE' && window.portraitDraws > 0")
        page.keyboard.press("Escape")   # 像玩家一样退出对局：暂停 → 返回标题，再进英雄页
        page.locator("#btnQuit").click()
        title_open(page, "#PG_TITLE [data-go=PG_HEROES]")
        page.locator("#PG_TITLE [data-go=PG_HEROES]").click()
        heroes.locator("[data-wardrobe-hero=CH_JIN]").click()
        heroes.get_by_role("button", name="卸下立绘").click()
        expect(heroes.get_by_role("button", name="装备立绘", exact=True)).to_be_enabled()
        heroes.get_by_role("button", name="装备立绘", exact=True).click()
        expect(heroes.get_by_role("button", name="卸下立绘")).to_be_enabled()
        page.evaluate("DUANLIAN.go('PG_SHOP')")
        page.locator("#shopBody [data-shopcat=edition]").click()
        expect(edition.get_by_role("button", name="观看演示")).to_be_visible()   # 已拥有也只看演示，装备走背包 / 英雄页
        expect(edition.locator("[data-edition]")).to_have_count(0)
        page.evaluate("""() => {
          const items = JSON.parse(localStorage.getItem('mock.t.inventory'));
          localStorage.setItem('mock.t.inventory', JSON.stringify(items.filter(i => i.item_id !== 'SHOP_PORTRAIT_EDITION')));
          DUANLIAN.go('PG_TITLE'); DUANLIAN.go('PG_SHOP');
        }""")
        page.locator("#shopBody [data-shopcat=edition]").click()
        expect(edition.get_by_role("button", name="观看演示")).to_be_visible()
        page.locator("#shopBack").click()
        page.locator("#shopBody [data-shopcat=titles]").click()
        page.get_by_role("button", name="设为称号").click()
        expect(page.locator("#shopBody").get_by_text("使用中")).to_be_visible()
        expect(page.locator("[data-shopbuy],[data-shopunlock],.spay")).to_have_count(0)
        page.evaluate("DUANLIAN.go('PG_ACCOUNT')")
        expect(page.locator("#accBody .ptitle").get_by_text("断链者")).to_be_visible()
        page.locator("#accEditBtn").click()
        expect(page.locator("[data-ti=SHOP_PORTRAITS]")).to_have_count(0)
        page.evaluate("DUANLIAN.go('PG_HEROES')")
        expect(heroes.get_by_text("待解锁")).to_be_visible()
        expect(heroes.locator("[data-wardrobe-equip]")).to_have_count(0)
        assert not errors, errors
        print("shop passed: trial, inventory, per-hero equip/unequip, reload, actual battle sprite, revoke, 844x390")
        browser.close()


if __name__ == "__main__":
    main()
