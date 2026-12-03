"""网址搬家（v4.8）：旧网址 lianyingxue37-coder.github.io/yingxuelian/… → 跳转页 dev/old-url/404.html → 新网址 duanliangame.github.io/…

两个网址都用本地文件模拟（不联网）：旧网址一律返回跳转页（状态 404，和 GitHub Pages 一样），新网址返回仓库里的文件。
检查：游戏页带着本机存档跳过去（不带登录信息、不覆盖新网址上已有的项、地址栏去掉 #dl-import）；其它页面只跳转；别的路径不跳；坏数据不影响开游戏。
运行：python dev/test_url_move.py（不需要先开 http.server）
"""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parent.parent
BRIDGE = (ROOT / "dev" / "old-url" / "404.html").read_bytes()
OLD, NEW = "https://lianyingxue37-coder.github.io", "https://duanliangame.github.io"
TYPES = {".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg", ".mp4": "video/mp4", ".css": "text/css"}
OLD_DATA = {"duanlian.settings.v1": json.dumps({"vol": 0.3, "graphics": "low"}), "duanlian.story.v1": json.dumps({"done": {"S0": True, "S1": True}}),
            "duanlian.event.v1": json.dumps({"nodes": {"E1": 3}}), "duanlian.notes.v1": "v4.7", "duanlian.mail.v1": "\"old-mail\"",
            "duanlian.auth": "{\"access_token\":\"secret\"}", "dl-ann-seen": "[3]", "unrelated.key": "x"}


def route(r):
    u = r.request.url
    if u.startswith(OLD + "/"):
        return r.fulfill(status=404, body=BRIDGE, content_type="text/html")
    if u.startswith(NEW + "/"):
        path = u[len(NEW):].split("?")[0].split("#")[0]
        f = ROOT / (path.lstrip("/") or "index.html")
        if f.is_dir(): f = f / "index.html"
        if f.is_file(): return r.fulfill(status=200, body=f.read_bytes(), content_type=TYPES.get(f.suffix, "application/octet-stream"))
        return r.fulfill(status=404, body=b"not found")
    return r.fulfill(status=200, body=b"")


with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME"))
    ctx = b.new_context(service_workers="block")
    ctx.route("**/*", route)
    # 旧网址上已有的本机存档；新网址上已经有一封信（不能被覆盖）
    ctx.add_init_script("""(() => { const OLD = %s;
      if (location.host === 'lianyingxue37-coder.github.io' && !sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); for (const k in OLD) localStorage.setItem(k, OLD[k]); }
      if (location.host === 'duanliangame.github.io' && !sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('duanlian.mail.v1', '"new-mail"'); } })()""" % json.dumps(OLD_DATA))
    page = ctx.new_page(); errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))

    # 1. 打开旧网址的游戏 → 新网址，带着存档
    page.goto(OLD + "/yingxuelian/")
    page.wait_for_url(NEW + "/", timeout=15000)
    page.wait_for_selector("#tSpot canvas")
    got = page.evaluate("() => Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)]))")
    for k in ("duanlian.settings.v1", "duanlian.story.v1", "duanlian.event.v1", "dl-ann-seen"):
        assert got.get(k) == OLD_DATA[k], (k, got.get(k))
    assert "duanlian.auth" not in got or "secret" not in got["duanlian.auth"], "登录信息不能带过来"
    assert "unrelated.key" not in got
    assert "old-mail" not in got["duanlian.mail.v1"], got["duanlian.mail.v1"]   # 新网址已有的不覆盖（游戏会把信箱改写成自己的格式）
    assert page.evaluate("location.hash") == "", page.url
    expect(page.locator("#toast")).to_contain_text("已带来旧网址上的本机存档", timeout=8000)
    assert page.evaluate("localStorage.getItem('dl-imported')") is None

    # 2. 旧网址的其它页面：同路径跳转，不带存档
    page.goto(OLD + "/yingxuelian/download.html?from=qr")
    page.wait_for_url(NEW + "/download.html?from=qr", timeout=15000)
    assert "dl-import" not in page.url
    page.goto(OLD + "/yingxuelian/admin/")
    page.wait_for_url(NEW + "/admin/", timeout=15000)

    # 3. 不是断链的路径：不跳转
    page.goto(OLD + "/some-other-project/x")
    page.wait_for_timeout(800)
    assert page.url.startswith(OLD), page.url
    expect(page.locator("#msg")).to_have_text("页面不存在。")

    # 4. 带过来的数据坏了：照常开游戏，地址栏干净
    page.goto(NEW + "/#dl-import=%7Bbroken")
    page.wait_for_selector("#tSpot canvas")
    assert page.evaluate("location.hash") == ""
    assert not errors, errors
    b.close()
print("url move passed: old game URL → new with local saves (no auth, no overwrite, hash cleared, toast), other pages redirect, other paths untouched, broken data ignored")
