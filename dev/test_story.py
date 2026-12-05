"""剧情「断链纪」、邮箱和公告（v4.5）。新安装不弹更新公告，老玩家更新后弹一次。

先在仓库根目录启动 python -m http.server 8765，然后运行：python dev/test_story.py
检查：更新公告只弹一次；章节按顺序解锁；影片播放、字幕、跳过；旁白翻页；剧情战开场对话 → 开打，
赢了接收尾对话，输了能再战、连输两场能跳过；每章通关收到来信、能领链印；影片加载失败时改成文字；
邮箱「公告」页；手机横屏 844x390 截图（环境变量 SHOTS 指定目录时保存）。
"""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

URL = os.environ.get("URL", "http://127.0.0.1:8765/index.html")
SHOTS = os.environ.get("SHOTS")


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


def shot(page, name):
    if SHOTS:
        page.wait_for_timeout(600)   # 等淡入和翻页动画走完
        Path(SHOTS).mkdir(parents=True, exist_ok=True)
        page.screenshot(path=str(Path(SHOTS) / f"story_{name}.png"))


def layer_click(page, n=1):
    for _ in range(n):
        page.locator("#storyLayer").click(position={"x": 30, "y": 200})


def run(p, viewport, mobile, block_video=False):
    b = p.chromium.launch(executable_path=os.environ.get("CHROME"))
    ctx = b.new_context(viewport=viewport, is_mobile=mobile, has_touch=mobile, service_workers="block")
    origin = URL.rsplit("/", 1)[0]

    def route(r):
        u = r.request.url
        if block_video and u.endswith(".mp4"):
            return r.abort()
        return r.continue_() if u.startswith(origin + "/") else r.abort()
    ctx.route("**/*", route)
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(URL)
    page.wait_for_selector("#tSpot canvas")
    return b, page, errors


def main():
    with sync_playwright() as p:
        # ---------- 电脑：完整流程 ----------
        b, page, errors = run(p, {"width": 1280, "height": 720}, False)
        page.wait_for_timeout(1200)
        expect(page.locator("#modal")).to_be_hidden()           # 全新安装：不弹更新公告
        VER = 'v' + page.evaluate("document.querySelector('meta[name=dl-ver]').content")   # 当前版本（每次发版都会变）
        assert page.evaluate("localStorage.getItem('duanlian.notes.v1')") == VER
        page.evaluate("() => { localStorage.removeItem('duanlian.notes.v1'); localStorage.setItem('duanlian.settings.v1', '{}'); }")   # 装成老玩家
        page.reload(); page.wait_for_selector("#tSpot canvas")
        expect(page.locator("#modal")).to_contain_text(VER + " 更新公告")
        page.locator("#notesOk").click()
        expect(page.locator("#modal")).to_be_hidden()
        expect(page.locator("#mailBadge")).to_have_text("1")   # 欢迎信
        page.reload(); page.wait_for_selector("#tSpot canvas"); page.wait_for_timeout(1200)
        expect(page.locator("#modal")).to_be_hidden()          # 公告只弹一次

        title_open(page, "#PG_TITLE .sh-story")

        page.locator("#PG_TITLE .sh-story").click()
        cards = page.locator("#stList .stc")
        expect(cards).to_have_count(8)
        expect(cards.nth(0)).to_be_enabled()
        expect(cards.nth(1)).to_be_disabled()

        # 序章：影片 + 字幕 → 跳过 → 旁白三页 → 通关
        cards.nth(0).click()
        page.wait_for_function("document.querySelector('#stVid').currentTime > 1.2", timeout=20000)
        expect(page.locator("#stSub")).not_to_have_text("")
        shot(page, "1_video")
        page.locator("#stSkip").click()
        expect(page.locator("#stNarr p")).to_contain_text("七道链锁")
        shot(page, "2_narr")
        layer_click(page, 3)
        expect(page.locator("#stEnd h3")).to_have_text("序章 · 铸链　完")
        expect(page.locator("#stEnd p")).to_contain_text("寄往缚州各处的信")
        shot(page, "3_end")

        # 第一章：三段影片跳过 → 旁白 → 剧情战开场对话 → 赢 → 收尾对话 → 通关
        page.locator("[data-stnext]").click()
        for _ in range(3):
            page.wait_for_function("!document.querySelector('#stVid').hidden")
            page.locator("#stSkip").click()
        layer_click(page, 2)
        page.wait_for_function("DUANLIAN.G.page === 'PG_BATTLE' && DUANLIAN.G.paused")
        expect(page.locator("#stWho")).to_contain_text("磐")
        shot(page, "4_pre")
        layer_click(page, 4)
        page.wait_for_function("document.querySelector('#storyLayer').hidden && !DUANLIAN.G.paused")
        assert page.evaluate("DUANLIAN.G.f.map(f => f.ch.id).join()") == "CH_JIN,CH_PAN"
        page.evaluate("() => { const G = DUANLIAN.G; G.f[0].wins = 2; DUANLIAN.endMatch(); }")
        page.wait_for_function("!document.querySelector('#storyLayer').hidden && !document.querySelector('#stSay').hidden")
        assert page.evaluate("DUANLIAN.G.page") == "PG_BATTLE"   # 赢了不进结算页
        expect(page.locator("#stTxt")).to_contain_text("镜子")
        shot(page, "5_post")
        layer_click(page, 5)
        expect(page.locator("#stEnd h3")).to_have_text("第一章 · 断桥　完")

        # 第二章：先在对战中暂停 → 返回标题，应回到剧情章节页；再从第二章重进
        page.locator("[data-stnext]").click()
        page.locator("#stSkip").click()   # 影片
        page.wait_for_function("DUANLIAN.G.page === 'PG_BATTLE' && DUANLIAN.G.paused")
        layer_click(page, 4)
        page.wait_for_function("!DUANLIAN.G.paused && DUANLIAN.G.running")
        page.keyboard.press("Escape")
        page.locator("#btnQuit").click()
        page.wait_for_function("DUANLIAN.G.page === 'PG_STORY' && document.querySelector('#storyLayer').hidden && !DUANLIAN.G.running")
        # 输两场 → 结算页出现「跳过这一战」→ 跳过后看收尾对话 → 通关
        page.locator("#stList .stc").nth(2).click()
        page.locator("#stSkip").click()   # 影片
        page.wait_for_function("DUANLIAN.G.page === 'PG_BATTLE' && DUANLIAN.G.paused")
        layer_click(page, 4)
        for i in range(2):
            page.wait_for_function("!DUANLIAN.G.paused && DUANLIAN.G.running")
            page.evaluate("() => { const G = DUANLIAN.G; G.f[1].wins = 2; DUANLIAN.endMatch(); }")
            expect(page.locator("#PG_RESULT")).to_be_visible()
            expect(page.locator("#btnToTitle")).to_have_text("返回剧情")
            if i == 0:
                expect(page.locator("#resEvent [data-stskip]")).to_have_count(0)
                page.locator("#btnRematch").click()
                page.wait_for_function("DUANLIAN.G.page === 'PG_BATTLE'")
                assert page.evaluate("document.querySelector('#storyLayer').hidden"), "再战不该重放开场对话"
        page.locator("#resEvent [data-stskip]").click()
        expect(page.locator("#stWho")).to_contain_text("影")
        layer_click(page, 4)
        expect(page.locator("#stEnd h3")).to_have_text("第二章 · 竹海　完")
        page.locator("[data-stback]").click()
        expect(cards.nth(3)).to_be_enabled()
        expect(cards.nth(4)).to_be_disabled()
        expect(cards.nth(1)).to_contain_text("已通关")

        # 邮箱：四封信（欢迎 + 三章来信），领链印，看公告
        page.locator("#PG_STORY [data-go=PG_TITLE]").click()
        page.locator("#mailChip").click()
        items = page.locator("#mailBody .mlist > li")
        expect(items).to_have_count(4)
        seals0 = page.evaluate("MAILS.bonus || 0")
        page.locator("#mailBody .mhead", has_text="竹叶上的字").click()
        page.locator("#mailBody [data-mclaim]").click()
        assert page.evaluate("MAILS.bonus") == seals0 + 2
        expect(page.locator("#mailBody .mhead", has_text="竹叶上的字")).to_contain_text("已领")
        page.locator("#mailTabs [data-mtab=notes]").click()
        expect(page.locator("#mailBody .nlist > li").first).to_contain_text(VER)
        expect(page.locator("#mailTabs [data-mtab=write]")).to_be_hidden()   # 没登录不能写信
        shot(page, "6_mail")
        assert not errors, errors
        b.close()

        # ---------- 影片加载失败：改成文字 ----------
        b, page, errors = run(p, {"width": 1280, "height": 720}, False, block_video=True)
        page.evaluate("v => { localStorage.setItem('duanlian.notes.v1', v); }", VER)
        page.evaluate("DUANLIAN.go('PG_STORY')")
        page.locator("#stList .stc").nth(0).click()
        expect(page.locator("#stNarr p")).to_contain_text("三百年前", timeout=15000)
        assert not errors, errors
        b.close()

        # ---------- 手机横屏：截图看排版 ----------
        b, page, errors = run(p, {"width": 844, "height": 390}, True)
        page.evaluate("v => { localStorage.setItem('duanlian.notes.v1', v); localStorage.setItem('duanlian.story.v1', JSON.stringify({ done: { S0: true, S1: true } })); }", VER)
        page.reload(); page.wait_for_selector("#tSpot canvas"); page.wait_for_timeout(800)
        shot(page, "m1_title")
        title_open(page, "#PG_TITLE .sh-story")
        page.locator("#PG_TITLE .sh-story").click()
        shot(page, "m2_list")
        page.locator("#stList .stc").nth(2).click()
        page.locator("#stSkip").click()
        page.wait_for_function("DUANLIAN.G.page === 'PG_BATTLE' && DUANLIAN.G.paused")
        page.wait_for_timeout(400)
        shot(page, "m3_say")
        layer_click(page, 4)
        page.evaluate("() => { DUANLIAN.G.running = false; DUANLIAN.go('PG_MAIL'); }")
        shot(page, "m4_mail")
        assert not errors, errors
        b.close()
        print("story passed: notes once, unlock order, video+subs, skip, narration, fight pre/post, retry, skip after 2 losses, letters, seals, notes tab, video fallback, 844x390")


main()
