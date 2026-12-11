"""v3.9 标题页 · 世界观 · 裂链之夜（活动）界面测试（不联网，不需要 Supabase）。
用法：仓库根目录 python3 -m http.server 8765，然后 python3 dev/test_world_event.py（截图存到 SHOTS 目录，默认 /tmp）
活动对战不真打：开局后直接改双方胜场和统计，再调用 endMatch 结算。"""
import asyncio, os
from playwright.async_api import async_playwright

URL = os.environ.get("URL", "http://127.0.0.1:8765/index.html")
OUT = os.environ.get("SHOTS", "/tmp")


async def local_only(route):
    if route.request.url.startswith(URL.rsplit("/", 1)[0] + "/"):
        await route.continue_()
    else:
        await route.fulfill(status=200, body="")


async def ev(pg, js):
    return await pg.evaluate(js)


NO_GHOST = "!document.querySelector('.fx-ghost, .fx-fly')"   # 过渡残影带原 class，等它收掉再按 class 点


async def title_open(pg, sel):
    """v5.2 标题页分组：除了「对战电脑」，其余按钮在四组里，先点开按钮所在的那一组"""
    g = await pg.evaluate("s => document.querySelector(s)?.closest('.t-gbtns')?.dataset.tgrp || ''", sel)
    if not g or await pg.locator(f'#tGPane:not([hidden]) .t-gbtns.g-on[data-tgrp="{g}"]').count():
        return
    if await pg.locator("#tGPane:not([hidden])").count():
        await pg.click("#tGBack")
        await pg.wait_for_function(NO_GHOST)
    await pg.click(f'#tGroups [data-tgrp="{g}"]')
    await pg.wait_for_function(NO_GHOST)


async def finish(pg, mine, theirs, stats):
    """把当前对局直接判成 mine : theirs，并写入 1P 的本场统计，然后结算"""
    await pg.wait_for_function("DUANLIAN.G.page === 'PG_BATTLE'")
    await ev(pg, f"""(() => {{ const {{G, endMatch}} = DUANLIAN; G.f[0].wins = {mine}; G.f[1].wins = {theirs};
        Object.assign(G.f[0].stats, {stats}); endMatch(); }})()""")
    await pg.wait_for_function("DUANLIAN.G.page === 'PG_RESULT'")


async def desktop(b):
    ctx = await b.new_context(viewport={"width": 1280, "height": 720}, service_workers="block")
    await ctx.route("**/*", local_only)
    pg = await ctx.new_page()
    errors = []
    pg.on("pageerror", lambda e: errors.append(str(e)))
    await pg.goto(URL)
    await pg.wait_for_selector("#tSpot canvas")

    # 标题页：版本号、旧测试依赖的入口都在
    # 版本号两处一致（不写死，升版本不用改测试）。v7.2 起同版补丁的 dl-ver 是给旧安卓壳比较的数字（如 7.2.0.4），
    # 显示版本记在 dl-release；没有 dl-release 时 dl-ver 就是显示版本
    boot, rel = await ev(pg, "['dl-ver', 'dl-release'].map(n => (document.querySelector(`meta[name=${n}]`) || {}).content || '')")
    ver = rel or boot
    assert (await pg.text_content(".ver")).split(" ")[0] == "v" + ver, (boot, rel)
    if rel:   # 旧壳按数字比较：同版补丁的构建号不能比显示版本小，否则旧安装包不会热更
        assert tuple(map(int, boot.split("."))) >= tuple(map(int, rel.split("."))), (boot, rel)
    assert await pg.locator("#tShards :is(.sh-main, .t-gbtns > button)").count() == 13   # v4.5：加了剧情、背包、英雄
    # v5.2：「对战电脑」 + 四组（出战 / 江湖 / 行囊 / 系统），点一组再展开，链节「分组」回来
    assert await ev(pg, "[...document.querySelectorAll('#tShards button')].filter(b => b.offsetParent).map(b => b.dataset.mode || b.dataset.tgrp).join()") == "cpu,duel,lore,bag,sys"
    for g, n in (("duel", 3), ("lore", 3), ("bag", 3), ("sys", 3)):
        await title_open(pg, f'#tGPane .t-gbtns[data-tgrp="{g}"] > button')
        assert await pg.locator("#tGPane .t-gbtns.g-on > button:visible").count() == n, g
        assert await pg.text_content("#tGName") == {"duel": "出战", "lore": "江湖", "bag": "行囊", "sys": "系统"}[g]
    await pg.keyboard.press("Escape")
    await pg.wait_for_function(NO_GHOST)
    assert await pg.locator("#tGroups:not([hidden])").count() == 1 and await ev(pg, "DUANLIAN.G.page") == "PG_TITLE"
    for sel in ('#PG_TITLE [data-go="PG_SETTINGS"]', "#accChip", "#tShards #frBadge", "#btnVx", "#tShards [data-mode=cpu]", "#tShards [data-go=PG_STORY]", "#mailChip"):
        assert await pg.locator(sel).count() == 1, sel
    assert await ev(pg, "document.activeElement === document.body || !!document.activeElement")
    await pg.screenshot(path=f"{OUT}/v39_title.png")

    # 天枢七链：七节连着打断 → 天枢显形，计数存到本机；过一会儿自动接回去
    for i in range(7):
        await pg.click(f'#tChain [data-lk="{i}"]')
    await pg.wait_for_selector("#PG_TITLE.flash")
    assert await ev(pg, "DUANLIAN.EVT.breaks") == 1
    assert await ev(pg, "JSON.parse(localStorage.getItem('duanlian.event.v1')).breaks") == 1
    await pg.wait_for_function("!document.querySelector('#tChain .cut')", timeout=5000)

    # 角色展台：换人、换架势、去档案
    name = await pg.text_content("#tSpot .sp-i b")
    await pg.click('[data-spot="1"]')
    assert await pg.text_content("#tSpot .sp-i b") != name
    mv = await pg.text_content("#tSpot .sp-i small")
    await pg.click("#tSpotCv")
    assert await pg.text_content("#tSpot .sp-i small") != mv
    # 点空白处出裂纹；观战隐藏界面，按键恢复
    await pg.mouse.click(700, 200)
    await pg.wait_for_selector("#tCrack .ck")
    await title_open(pg, "#tWatch")
    await pg.click("#tWatch")
    await pg.wait_for_selector("#PG_TITLE.watch")
    assert "观战" in await pg.text_content("#tWatchHint")
    await pg.keyboard.press("Space")
    await pg.wait_for_selector("#PG_TITLE:not(.watch)")

    # 世界观：五个分页、人物档案、地图开战
    await title_open(pg, '#tShards [data-go="PG_WORLD"]')
    await pg.click('#tShards [data-go="PG_WORLD"]')
    await pg.wait_for_selector("#PG_WORLD.on #wTabs button")
    for tab in ("chars", "map", "time", "frag", "intro"):
        await pg.click(f'[data-wtab="{tab}"]')
        await pg.wait_for_selector(f'[data-wtab="{tab}"][aria-selected=true]')
    await pg.click('[data-wchar="CH_LEI"]')
    assert "雷" in await pg.text_content(".wdos h3")
    await pg.screenshot(path=f"{OUT}/v39_world_chars.png")
    await pg.click('[data-wtab="time"]'); await pg.click('[data-wtime="0"]')
    await pg.wait_for_selector('[data-wtime="0"][aria-expanded=true] p')
    await pg.click('[data-wtab="frag"]')
    assert await pg.locator(".wfrag .lock").count() == 7
    await pg.click('[data-wtab="map"]')
    await pg.click('.wmap [data-wplace="STG_05"]')
    assert "灯市" in await pg.text_content(".wplace h3")
    await pg.screenshot(path=f"{OUT}/v39_world_map.png")
    await pg.click("[data-wstage]")
    assert await ev(pg, "[DUANLIAN.G.page, DUANLIAN.G.mode, DUANLIAN.G.sel.stage]") == ["PG_SELECT", "cpu", "STG_05"]

    # 裂链之夜：第二链锁着；选角色出战第一链
    await ev(pg, "DUANLIAN.go('PG_EVENT')")
    await pg.wait_for_selector("#PG_EVENT.on .evn")
    assert await pg.get_attribute('[data-evnode="1"]', "aria-disabled") == "true"
    await pg.dispatch_event('[data-evnode="1"]', 'click')   # aria-disabled：Playwright 不让直接点
    await pg.wait_for_function("document.querySelector('#toast').textContent.includes('先通关上一链')")
    await pg.click('[data-evpick="CH_YUE"]')
    assert "岳 对 澜" in await pg.text_content("#evGo")
    await pg.screenshot(path=f"{OUT}/v39_event.png")
    await pg.click("#evGo")
    await pg.wait_for_function("DUANLIAN.G.page === 'PG_BATTLE'")
    assert await ev(pg, "(({G}) => [G.mode, G.lastOpts.ev, G.aiLv, G.f[0].ch.id, G.f[1].ch.id, G.stage])(DUANLIAN)") == ["cpu", "EV1", 0, "CH_YUE", "CH_LAN", "STG_01"]
    await finish(pg, 2, 1, "{maxHits: 7, parries: 1}")
    assert await pg.locator("#resEvent li.ok").count() == 3
    res = await pg.text_content("#resEvent")
    assert "断桥断口" in res and "0 → 3" in res, res
    assert await pg.text_content("#btnToTitle") == "返回活动"
    assert await pg.is_hidden("#btnReselect")
    await pg.screenshot(path=f"{OUT}/v39_result.png")
    await pg.click("#btnToTitle")
    await pg.wait_for_selector("#PG_EVENT.on")
    assert await ev(pg, "[DUANLIAN.EVT.sel, DUANLIAN.evSeals(), DUANLIAN.EVT.nodes.EV1.clear]") == [1, 3, True]
    assert await pg.get_attribute('[data-evnode="1"]', "aria-disabled") is None
    assert await pg.locator('[data-evnode="0"].clear').count() == 1

    # 第二链输了：只记达成的目标（拆招），不通关；链印到 4 解锁「寒霜」
    await pg.click("#evGo")
    await finish(pg, 0, 2, "{breaks: 1, assists: 2}")
    assert await ev(pg, "[DUANLIAN.EVT.nodes.EV2.clear, DUANLIAN.EVT.nodes.EV2.goals]") == [False, [False, True, False]]
    assert "寒霜" in await pg.text_content("#resEvent")
    await pg.click("#btnToTitle")
    await pg.click('#evBody [data-theme="shuang"]')
    assert await ev(pg, "document.querySelector('#app').style.getPropertyValue('--acc')") == "#2f86ad"

    # 今日试炼：完成一次 +2 链印，同一天再完成不重复计
    await pg.click("[data-evdaily]")
    await pg.wait_for_function("DUANLIAN.G.lastOpts.ev === 'DAILY'")
    full = "{maxHits: 30, maxLv: 4, breaks: 5, parries: 5, fins: 5, burns: 5, throws: 5, assists: 0, perfects: 1}"
    await finish(pg, 2, 0, full)
    assert await ev(pg, "[DUANLIAN.EVT.daily.total, DUANLIAN.EVT.daily.streak, DUANLIAN.evSeals()]") == [1, 1, 6]
    await pg.click("#btnRematch")
    await finish(pg, 2, 0, full)
    assert "只计一次" in await pg.text_content("#resEvent")
    assert await ev(pg, "DUANLIAN.EVT.daily.total") == 1

    # 普通人机对战不出活动结算，按钮照旧
    await ev(pg, "DUANLIAN.startMatch({mode:'cpu', p1:'CH_JIN', p2:'CH_LAN', stage:'STG_02'})")
    await finish(pg, 2, 0, "{}")
    assert await pg.text_content("#resEvent") == ""
    assert await pg.text_content("#btnToTitle") == "返回标题"
    await pg.click("#btnToTitle")
    await pg.wait_for_selector("#PG_TITLE.on")
    assert "★ 4/21" in await pg.text_content("#tEvSub")
    assert await pg.get_attribute('#tRec [data-theme="shuang"]', "aria-pressed") == "true"

    # 刷新后进度和配色还在
    await pg.reload()
    await pg.wait_for_selector("#tSpot canvas")
    assert await ev(pg, "[DUANLIAN.EVT.nodes.EV1.clear, DUANLIAN.evSeals(), document.querySelector('#app').style.getPropertyValue('--acc')]") == [True, 6, "#2f86ad"]
    await ev(pg, "DUANLIAN.go('PG_WORLD')"); await pg.click('[data-wtab="frag"]')
    assert await pg.locator(".wfrag .lock").count() == 6

    print("errors", errors); assert not errors
    await ctx.close()


async def phone(b):
    ctx = await b.new_context(viewport={"width": 844, "height": 390}, has_touch=True, service_workers="block")
    await ctx.route("**/*", local_only)
    pg = await ctx.new_page()
    errors = []
    pg.on("pageerror", lambda e: errors.append(str(e)))
    await pg.goto(URL)
    await pg.wait_for_selector("#tSpot canvas")
    # 标题页所有可见元素都在 16:9 舞台里，左栏、碎片和右栏不互相压住
    OVER = """(() => { const app = document.querySelector('#app').getBoundingClientRect(), bad = [];
      for (const el of document.querySelectorAll('#PG_TITLE *')) { if (!el.offsetParent) continue; const r = el.getBoundingClientRect(); if (!r.width) continue;
        if (r.left < app.left - 1 || r.right > app.right + 1 || r.top < app.top - 1 || r.bottom > app.bottom + 1) bad.push(el.id || el.className); }
      const L = document.querySelector('.t-left').getBoundingClientRect(), S = document.querySelector('.t-side').getBoundingClientRect(), T = document.querySelector('#titleTools').getBoundingClientRect();
      if (L.right > S.left) bad.push('left/side'); if (S.top < T.bottom) bad.push('side/tools');
      for (const b of document.querySelectorAll('#tShards button')) if (b.offsetParent && b.scrollWidth > b.clientWidth + 1) bad.push('shard text ' + b.textContent);
      return bad; })()"""
    out = await ev(pg, OVER)
    assert not out, out
    for g in ("duel", "lore", "bag", "sys"):   # v5.2：每一组展开后也都放得下
        await title_open(pg, f'#tGPane .t-gbtns[data-tgrp="{g}"] > button')
        out = await ev(pg, OVER)
        assert not out, (g, out)
    await pg.screenshot(path=f"{OUT}/v39_title_phone.png")
    await title_open(pg, '#tShards [data-go="PG_EVENT"]')
    await pg.tap('#tShards [data-go="PG_EVENT"]')
    await pg.wait_for_selector("#PG_EVENT.on .evn")
    await pg.screenshot(path=f"{OUT}/v39_event_phone.png")
    await ev(pg, "DUANLIAN.go('PG_WORLD')")
    await pg.tap('[data-wtab="chars"]')
    await pg.wait_for_selector(".wdos canvas")
    await pg.screenshot(path=f"{OUT}/v39_world_phone.png")
    print("errors", errors); assert not errors
    await ctx.close()


async def main():
    async with async_playwright() as p:
        chrome = os.environ.get("CHROME")
        b = await p.chromium.launch(executable_path=chrome) if chrome else await p.chromium.launch()
        await desktop(b)
        await phone(b)
        await b.close()
    print("world / event / title passed")

asyncio.run(main())
