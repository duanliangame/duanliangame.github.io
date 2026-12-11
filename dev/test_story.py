"""剧情「断链纪」、邮箱和公告（v4.5；v5.3 起每章是「过场 + 副本」）。新安装不弹更新公告，老玩家更新后弹一次。

先在仓库根目录启动 python -m http.server 8765，然后运行：python dev/test_story.py
检查：更新公告只弹一次；章节按顺序解锁；v3 影片播放、字幕、跳过；旁白翻页；
副本：地图（链环、当前房间）、链影房一回合、试炼房实时进度 + 达成当场结束、赢了没达成目标不算、遗物二选一带进首领战、
首领开场 / 收尾对话、中途退出后回到副本里接着打、输了再战（不重放对话）、连输两场跳过这一间、三颗星和链印；
每章通关收到来信、能领链印；影片加载失败时改成文字；邮箱「公告」页；手机横屏 844x390（副本地图、试炼进度、遗物不出屏；
环境变量 SHOTS 指定目录时保存截图）。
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


def on_map(page, room, tag):
    """副本地图停在第 room 间（从 0 数），房间卡片上写着 tag。"""
    page.wait_for_function("!document.querySelector('#stDun').hidden && DUANLIAN.ST.mode === 'dun'")
    lis = page.locator("#dunPath li")
    expect(lis.nth(room)).to_have_class("now" if room < lis.count() - 1 else "now boss")
    for i in range(room):
        assert "done" in lis.nth(i).get_attribute("class")
    expect(page.locator("#dunRoom")).to_contain_text(tag)
    expect(page.locator("#stSkip")).to_be_hidden()   # 地图上没有「跳过」


def enter(page):
    page.locator("#dunRoom [data-dungo]").click()


def fighting(page):
    page.wait_for_function("DUANLIAN.G.page === 'PG_BATTLE' && DUANLIAN.G.running && !DUANLIAN.G.paused && document.querySelector('#storyLayer').hidden")


def win(page, n=1):
    page.evaluate(f"() => {{ DUANLIAN.G.f[0].wins = {n}; DUANLIAN.endMatch(); }}")


def lose(page):
    page.evaluate("() => { DUANLIAN.G.f[1].wins = 2; DUANLIAN.endMatch(); }")


def main():
    with sync_playwright() as p:
        # ---------- 电脑：完整流程 ----------
        b, page, errors = run(p, {"width": 1280, "height": 720}, False)
        page.wait_for_timeout(1200)
        expect(page.locator("#modal")).to_be_hidden()           # 全新安装：不弹更新公告
        VER = 'v' + page.evaluate("(document.querySelector('meta[name=dl-release]') || document.querySelector('meta[name=dl-ver]')).content")   # 当前显示版本（每次发版都会变；v7.2 起同版补丁的 dl-ver 是构建号，显示版本在 dl-release）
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
        expect(page.locator("#stProg")).to_contain_text("★ 0 / 21")

        # 序章：v3 影片 + 字幕 → 跳过 → 旁白三页 → 通关（序章没有副本，也没有星）
        cards.nth(0).click()
        page.wait_for_function("document.querySelector('#stVid').currentTime > 1.2", timeout=20000)
        assert page.evaluate("document.querySelector('#stVid').src").endswith("/story/v3-forge.mp4")
        expect(page.locator("#stSub")).not_to_have_text("")
        shot(page, "1_video")
        page.locator("#stSkip").click()
        expect(page.locator("#stNarr p")).to_contain_text("七道链锁")
        shot(page, "2_narr")
        layer_click(page, 3)
        expect(page.locator("#stEnd h3")).to_have_text("序章 · 铸链　完")
        expect(page.locator("#stEnd p")).to_contain_text("寄往缚州各处的信")
        expect(page.locator("#stEnd .st-stars")).to_be_hidden()
        shot(page, "3_end")

        # 第一章：两段影片跳过 → 旁白 → 副本「断口」
        page.locator("[data-stnext]").click()
        for name in ("v3-snap", "v3-fall"):
            page.wait_for_function(f"!document.querySelector('#stVid').hidden && document.querySelector('#stVid').src.endsWith('/story/{name}.mp4')")
            page.locator("#stSkip").click()
        layer_click(page, 2)
        on_map(page, 0, "链影 · 澜")
        expect(page.locator("#dunName")).to_have_text("副本 · 断口")
        expect(page.locator("#dunPath li")).to_have_count(4)
        page.keyboard.press("Escape")                       # 地图上 Esc 不会把副本跳过去
        on_map(page, 0, "链影 · 澜")
        shot(page, "4_dun")
        # 壹 链影：一回合，赢了回地图
        enter(page); fighting(page)
        assert page.evaluate("DUANLIAN.G.f.map(f => f.ch.id).join()") == "CH_JIN,CH_LAN"
        assert page.evaluate("DUANLIAN.G.roundsToWin") == 1
        expect(page.locator("#stObj")).to_be_hidden()
        win(page)
        on_map(page, 1, "试炼")
        assert page.evaluate("DUANLIAN.G.page") == "PG_STORY"   # 赢了不进结算页
        # 贰 试炼：屏幕上方显示进度，达成当场结束
        expect(page.locator("#dunRoom .dr-goal")).to_contain_text("单次连段 ≥ 5 连")
        enter(page); fighting(page)
        assert page.evaluate("DUANLIAN.G.f[1].ch.id") == "CH_YUE"
        expect(page.locator("#stObj")).to_be_visible()
        expect(page.locator("#stObj")).to_contain_text("0 / 5")
        page.evaluate("() => { DUANLIAN.G.f[0].stats.maxHits = 3; }")
        expect(page.locator("#stObj")).to_contain_text("3 / 5")
        shot(page, "5_trial")
        page.evaluate("() => { DUANLIAN.G.f[0].stats.maxHits = 5; }")
        page.wait_for_function("!DUANLIAN.G.running")
        on_map(page, 2, "桥栏下的旧物")
        expect(page.locator("#stObj")).to_be_hidden()
        # 叁 遗物：二选一
        relics = page.locator("#dunRoom [data-relic]")
        expect(relics).to_have_count(2)
        shot(page, "6_relic")
        relics.first.click()
        on_map(page, 3, "磐")
        expect(page.locator("#dunRelic")).to_contain_text("护心玉")
        # 中途退出：章节卡上显示副本进度，再点进来直接回到副本（不重放影片）
        page.locator("#stQuit").click()
        expect(page.locator("#storyLayer")).to_be_hidden()
        expect(cards.nth(1)).to_contain_text("副本 4 / 4")
        cards.nth(1).click()
        on_map(page, 3, "磐")
        expect(page.locator("#dunRelic")).to_contain_text("护心玉")
        # 肆 首领：开场对话 → 开打（带着遗物）→ 一回合不丢 → 收尾对话 → 三颗星
        enter(page)
        page.wait_for_function("DUANLIAN.G.page === 'PG_BATTLE' && DUANLIAN.G.paused")
        expect(page.locator("#stWho")).to_contain_text("磐")
        shot(page, "7_pre")
        layer_click(page, 4)
        fighting(page)
        assert page.evaluate("[DUANLIAN.G.f[1].ch.id, DUANLIAN.G.f[0].gear, DUANLIAN.G.roundsToWin === DUANLIAN.CFG.ROUNDS_TO_WIN].join()") == "CH_PAN,GR_JADE,true"
        seals0 = page.evaluate("DUANLIAN.evSeals()")
        win(page, 2)
        page.wait_for_function("!document.querySelector('#storyLayer').hidden && !document.querySelector('#stSay').hidden")
        assert page.evaluate("DUANLIAN.G.page") == "PG_BATTLE"
        expect(page.locator("#stTxt")).to_contain_text("镜子")
        layer_click(page, 5)
        expect(page.locator("#stEnd h3")).to_have_text("第一章 · 断桥　完")
        stars = page.locator("#stEnd .st-stars")
        for t in ("★ 通关", "★ 一间不跳", "★ 首领战一回合不丢", "链印 +3"):
            expect(stars).to_contain_text(t)
        assert page.evaluate("DUANLIAN.STS.stars.S1.join()") == "1,1,1"
        assert page.evaluate("DUANLIAN.evSeals()") == seals0 + 3
        assert page.evaluate("DUANLIAN.STS.run") is None
        shot(page, "8_end")

        # 第二章：副本里暂停 → 返回，应回到剧情章节页；再点进来回到副本
        page.locator("[data-stnext]").click()
        page.locator("#stSkip").click()   # 影片
        on_map(page, 0, "链影 · 影")
        enter(page); fighting(page)
        page.keyboard.press("Escape")
        page.locator("#btnQuit").click()
        page.wait_for_function("DUANLIAN.G.page === 'PG_STORY' && document.querySelector('#storyLayer').hidden && !DUANLIAN.G.running")
        cards.nth(2).click()
        on_map(page, 0, "链影 · 影")
        # 壹：输两场 → 结算页出现「跳过这一间」→ 跳过回地图
        enter(page)
        for i in range(2):
            fighting(page)
            lose(page)
            expect(page.locator("#PG_RESULT")).to_be_visible()
            expect(page.locator("#btnToTitle")).to_have_text("返回剧情")
            expect(page.locator("#resEvent")).to_contain_text("链影 · 影")
            if i == 0:
                expect(page.locator("#resEvent [data-stskip]")).to_have_count(0)
                page.locator("#btnRematch").click()
        expect(page.locator("#resEvent [data-stskip]")).to_have_text("跳过这一间")
        page.locator("#resEvent [data-stskip]").click()
        on_map(page, 1, "试炼")
        # 贰 试炼：赢了但没达成目标不算 → 再战（直接开打）→ 达成
        enter(page); fighting(page)
        win(page)
        expect(page.locator("#PG_RESULT")).to_be_visible()
        expect(page.locator("#resEvent")).to_contain_text("赢了也不算")
        page.locator("#btnRematch").click()
        fighting(page)
        expect(page.locator("#stObj")).to_contain_text("闪避")
        page.evaluate("() => { DUANLIAN.G.f[0].stats.parries = 2; }")
        on_map(page, 2, "竹根下的包袱")
        page.locator("#dunRoom [data-relic]").nth(1).click()
        on_map(page, 3, "影")
        expect(page.locator("#dunRelic")).to_contain_text("断链扣")
        # 肆 首领：开场对话 → 输两场 → 跳过 → 收尾对话 → 一颗星
        enter(page)
        page.wait_for_function("DUANLIAN.G.page === 'PG_BATTLE' && DUANLIAN.G.paused")
        layer_click(page, 4)
        for i in range(2):
            fighting(page)
            lose(page)
            expect(page.locator("#PG_RESULT")).to_be_visible()
            if i == 0:
                page.locator("#btnRematch").click()
                page.wait_for_function("DUANLIAN.G.page === 'PG_BATTLE'")
                assert page.evaluate("document.querySelector('#storyLayer').hidden"), "再战不该重放开场对话"
        expect(page.locator("#resEvent [data-stskip]")).to_have_text("跳过这一战")
        page.locator("#resEvent [data-stskip]").click()
        expect(page.locator("#stWho")).to_contain_text("影")
        layer_click(page, 4)
        expect(page.locator("#stEnd h3")).to_have_text("第二章 · 竹海　完")
        for t in ("★ 通关", "☆ 一间不跳", "☆ 首领战一回合不丢", "链印 +1"):
            expect(stars).to_contain_text(t)
        page.locator("[data-stback]").click()
        expect(cards.nth(3)).to_be_enabled()
        expect(cards.nth(4)).to_be_disabled()
        expect(cards.nth(1)).to_contain_text("已通关")
        expect(cards.nth(1)).to_contain_text("★★★")
        expect(cards.nth(2)).to_contain_text("★☆☆")
        expect(page.locator("#stProg")).to_contain_text("★ 4 / 21")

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
        shot(page, "9_mail")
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

        # ---------- 手机横屏：副本地图、试炼进度、遗物都要放得下 ----------
        b, page, errors = run(p, {"width": 844, "height": 390}, True)
        page.evaluate("v => { localStorage.setItem('duanlian.notes.v1', v); localStorage.setItem('duanlian.story.v1', JSON.stringify({ done: { S0: true, S1: true }, stars: { S1: [1, 1, 0] }, run: { ch: 'S2', room: 1, relic: null, skip: false } })); }", VER)
        page.reload(); page.wait_for_selector("#tSpot canvas"); page.wait_for_timeout(800)
        shot(page, "m1_title")
        title_open(page, "#PG_TITLE .sh-story")
        page.locator("#PG_TITLE .sh-story").click()
        expect(page.locator("#stList .stc").nth(1)).to_contain_text("★★☆")
        expect(page.locator("#stList .stc").nth(2)).to_contain_text("副本 2 / 4")
        shot(page, "m2_list")

        def fits():
            r = page.evaluate("""() => { const d = document.querySelector('#stDun'), R = document.querySelector('#dunRoom');
              const bs = [...R.querySelectorAll('button')].map(b => b.getBoundingClientRect());
              return { over: d.scrollHeight - d.clientHeight, roomOver: R.scrollHeight - R.clientHeight,
                       out: bs.filter(b => b.bottom > innerHeight || b.right > innerWidth).length,
                       small: bs.filter(b => b.height < 28 || b.width < 28).length }; }""")
            assert r["over"] <= 1 and r["roomOver"] <= 1 and r["out"] == 0 and r["small"] == 0, r

        page.locator("#stList .stc").nth(2).click()
        on_map(page, 1, "试炼")
        fits()
        shot(page, "m3_dun")
        enter(page); fighting(page)
        expect(page.locator("#stObj")).to_be_visible()
        page.wait_for_timeout(500)
        shot(page, "m4_obj")
        page.evaluate("() => { DUANLIAN.G.f[0].stats.parries = 2; }")
        on_map(page, 2, "竹根下的包袱")
        fits()
        shot(page, "m5_relic")
        page.locator("#dunRoom [data-relic]").first.click()
        on_map(page, 3, "影")
        fits()
        enter(page)
        page.wait_for_function("DUANLIAN.G.page === 'PG_BATTLE' && DUANLIAN.G.paused")
        page.wait_for_timeout(400)
        shot(page, "m6_say")
        layer_click(page, 4)
        page.evaluate("() => { DUANLIAN.G.running = false; DUANLIAN.go('PG_MAIL'); }")
        shot(page, "m7_mail")
        assert not errors, errors
        b.close()
        print("story passed: notes once, unlock order, v3 videos+subs, skip, narration, dungeon map, foe room, trial progress + early clear, win-without-goal fails, relic into boss, resume mid-dungeon, boss pre/post, retry, skip room / boss after 2 losses, stars + seals, letters, notes tab, video fallback, 844x390 fit")


main()
