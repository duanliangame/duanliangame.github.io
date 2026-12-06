"""纸偶验收：打开 dev/rig_preview.html，截十二个关键姿势，检查接缝（不联网）。
用法：仓库根目录 python3 -m http.server 8765，然后
  python3 dev/rig_shots.py [角色ID] [放大倍数]      默认 CH_JIN、2
  SHOTS=目录 时把每个姿势和整页截图存进去（默认不存）
用本机 Chrome 时设 CHROME=路径。有姿势露缝或出错时退出码为 1。"""
import asyncio, json, os, sys
from playwright.async_api import async_playwright

CID = sys.argv[1] if len(sys.argv) > 1 else "CH_JIN"
ZOOM = sys.argv[2] if len(sys.argv) > 2 else "2"
ROOT = os.environ.get("ROOT", "http://127.0.0.1:8765/")
URL = f"{ROOT}dev/rig_preview.html?id={CID}&z={ZOOM}&still=1"
SHOTS = os.environ.get("SHOTS")


async def local_only(route):
    if route.request.url.startswith(ROOT):
        await route.continue_()
    else:
        await route.fulfill(status=200, body="")


async def main():
    async with async_playwright() as p:
        chrome = os.environ.get("CHROME")
        b = await p.chromium.launch(**({"executable_path": chrome} if chrome else {}))
        pg = await b.new_page(viewport={"width": 1400, "height": 900})
        errors = []
        pg.on("pageerror", lambda e: errors.append(str(e)))
        await pg.route("**/*", local_only)
        await pg.goto(URL)
        await pg.wait_for_function("window.RIG_RESULT && (window.RIG_RESULT.done || window.RIG_RESULT.error)", timeout=60000)
        r = await pg.evaluate("window.RIG_RESULT")
        if SHOTS:
            os.makedirs(SHOTS, exist_ok=True)
            figs = await pg.query_selector_all("#grid figure")
            for i, fig in enumerate(figs):
                await fig.screenshot(path=os.path.join(SHOTS, f"{CID}_{i + 1:02d}.png"))
            await pg.screenshot(path=os.path.join(SHOTS, f"{CID}_page.png"), full_page=True)
            await pg.check("#bones")
            await pg.screenshot(path=os.path.join(SHOTS, f"{CID}_page_bones.png"), full_page=True)
        await b.close()
    print(json.dumps(r, ensure_ascii=False, indent=1))
    bad = [x for x in r.get("poses", []) if x["gaps"] or x["err"]]
    if r.get("error") or errors or bad or len(r.get("poses", [])) != 12:
        print("纸偶验收没过：", r.get("error") or errors or [f"{x['name']}：{x['err'] or '露缝 ' + '、'.join(x['gaps'])}" for x in bad])
        sys.exit(1)
    print(f"{CID} 纸偶：12 个姿势都没有露缝")


asyncio.run(main())
