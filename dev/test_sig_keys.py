"""专属键（v4.7；v7.0 加缚、篆）：在真实游戏循环里按键盘 H / 触屏「专」键，十四个角色都要有反应——用得了就生效，用不了就说明原因。

重点回归：弦「装填」、烬「散热」按住方向时不能被取消（手机上拇指常搭在摇杆上）；岳的专属键 = 崩山投；铃没有专属键时给提示。
先在仓库根目录启动 python -m http.server 8765，然后运行：python dev/test_sig_keys.py
"""
import os
from playwright.sync_api import sync_playwright

URL = os.environ.get("URL", "http://127.0.0.1:8765/index.html")
ROOT = URL.rsplit("/", 1)[0] + "/"
SNAP = """() => { const f = DUANLIAN.G.f[0]; return { st: f.state, mark: !!f.mark, tide: !!f.tide, ctl: f.ctl, arrows: f.arrows, heat: Math.round(f.heat || 0),
  gnd: f.grounded, move: f.move && f.move.id, pops: DUANLIAN.G.pops.map(p => p.text) }; }"""


def setup(page, ch, op_dx=700, extra=None):
    page.evaluate(f"DUANLIAN.startMatch({{mode:'pvp', p1:'{ch}', p2:'CH_YUE', stage:'STG_01'}})")   # 双人模式：2P 不按键，就是个木桩
    page.wait_for_function("DUANLIAN.G.rs === 'RS_FIGHT'", timeout=15000)
    page.evaluate(f"() => {{ const G = DUANLIAN.G, o = G.f[1], f = G.f[0]; o.x = f.x + {op_dx}; o.z = f.z; {extra or ''} }}")
    page.wait_for_timeout(150)


def hold(page, touch, ms=1000, dirk=None):
    """按住专属键 ms 毫秒（可同时按住方向），返回期间的快照。"""
    seen = []
    if dirk: page.keyboard.down(dirk)
    if touch:
        box = page.locator("#touch .b-sig").bounding_box()
        page.dispatch_event("#touch .b-sig", "pointerdown", {"pointerId": 7, "pointerType": "touch", "isPrimary": True, "clientX": box["x"] + 8, "clientY": box["y"] + 8})
    else:
        page.keyboard.down("KeyH")
    for _ in range(ms // 100):
        page.wait_for_timeout(100); seen.append(page.evaluate(SNAP))
    if touch: page.dispatch_event("#touch .b-sig", "pointerup", {"pointerId": 7, "pointerType": "touch", "isPrimary": True})
    else: page.keyboard.up("KeyH")
    if dirk: page.keyboard.up(dirk)
    page.wait_for_timeout(250); seen.append(page.evaluate(SNAP))
    return seen


def pops(seen):
    return {t for s in seen for t in s["pops"]}


def run(p, touch):
    b = p.chromium.launch(executable_path=os.environ.get("CHROME"))
    vp = {"width": 844, "height": 390} if touch else {"width": 1280, "height": 720}
    ctx = b.new_context(viewport=vp, is_mobile=touch, has_touch=touch, service_workers="block")
    ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith(ROOT) else r.fulfill(status=200, body=""))
    ctx.add_init_script("new MutationObserver((ms, ob) => { const m = document.querySelector('meta[name=dl-ver]'); if (m) { localStorage.setItem('duanlian.notes.v1', 'v' + m.content); ob.disconnect(); } }).observe(document, { childList: true, subtree: true })")
    page = ctx.new_page(); errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(URL); page.wait_for_selector("#tSpot canvas")
    tag = "touch" if touch else "key"
    dirk = None if touch else "KeyD"   # 键盘这边同时按住方向（模拟手机拇指搭在摇杆上）

    # 用得了：状态或资源变化
    setup(page, "CH_LEI"); assert "ST_STANCE" in {s["st"] for s in hold(page, touch, dirk=dirk)}, (tag, "雷蓄力")
    setup(page, "CH_SHUANG"); assert "ST_STANCE" in {s["st"] for s in hold(page, touch)}, (tag, "霜收刀")
    setup(page, "CH_PAN"); assert "ST_GUARD" in {s["st"] for s in hold(page, touch, dirk=dirk)}, (tag, "磐举盾")
    setup(page, "CH_SUN"); assert "ST_AIR" in {s["st"] for s in hold(page, touch, ms=500)}, (tag, "隼起跳")
    setup(page, "CH_KUI"); assert hold(page, touch, ms=300)[-1]["ctl"] == "pup", (tag, "傀换手")
    setup(page, "CH_YING"); assert hold(page, touch, ms=300)[-1]["mark"], (tag, "影印")
    setup(page, "CH_LAN"); assert hold(page, touch, ms=300)[-1]["tide"], (tag, "澜涨潮")
    setup(page, "CH_YAN"); hold(page, touch, ms=300); assert page.evaluate("!!DUANLIAN.G.ents.find(e => e.sk === 'ju' && e.owner === DUANLIAN.G.f[0])"), (tag, "衍布局")
    if touch: assert "收局" in page.locator("#touch .b-sig").text_content() or "起局" in page.locator("#touch .b-sig").text_content()
    # 缚（v7.0）：飞钩钩中就拴住，拴住后专属键变「拽」
    setup(page, "CH_FU", op_dx=300); hold(page, touch, ms=600)
    assert page.evaluate("!!DUANLIAN.G.f[0].teth"), (tag, "缚飞钩拴住")
    if touch: assert "拽" in page.locator("#touch .b-sig").text_content(), (tag, "缚拴住后按钮", page.locator("#touch .b-sig").text_content())
    # 篆（v7.0）：没写笔画时说明怎么写；写成「十」再按 = 落款（笔画清空、进冷却）
    setup(page, "CH_ZHUAN"); assert any("先写笔画" in t for t in pops(hold(page, touch, ms=300))), (tag, "篆没写笔画提示")
    setup(page, "CH_ZHUAN", op_dx=300, extra="f.strokes = 'hs'; f.inkT = 150;")
    if touch: assert "落款" in page.locator("#touch .b-sig").text_content(), (tag, "篆按钮")
    hold(page, touch, ms=400)
    assert page.evaluate("DUANLIAN.G.f[0].cd.Z > 0 && !DUANLIAN.G.f[0].strokes"), (tag, "篆落款十")
    # 弦少箭、烬有热量：按住方向也要装填 / 散热（v4.6 以前会被方向取消）
    setup(page, "CH_XIAN", extra="f.arrows = 2;"); s = hold(page, touch, ms=1600, dirk="KeyA" if not touch else None)
    assert s[-1]["arrows"] > 2, (tag, "弦装填", s[0]["arrows"], s[-1]["arrows"])
    setup(page, "CH_JIN", extra="f.heat = 60;"); s = hold(page, touch, ms=1000, dirk="KeyA" if not touch else None)
    assert s[-1]["heat"] < 40, (tag, "烬散热", s[0]["heat"], s[-1]["heat"])
    # 用不了：给出原因
    setup(page, "CH_XIAN"); assert "箭袋已满" in pops(hold(page, touch, ms=300)), (tag, "弦满箭提示")
    setup(page, "CH_JIN"); assert any("没有热量" in t for t in pops(hold(page, touch, ms=300))), (tag, "烬无热量提示")
    # 岳：远处按 = 提示贴身；贴身按 = 崩山投
    setup(page, "CH_YUE"); assert "贴身才能崩山投" in pops(hold(page, touch, ms=300)), (tag, "岳远处提示")
    if touch:
        assert page.locator("#touch .b-sig").is_visible() and "崩山投" in page.locator("#touch .b-sig").text_content()
    setup(page, "CH_YUE", op_dx=70); s = hold(page, touch, ms=400)
    assert any(x["move"] == "MV_YUE_GRAB" for x in s), (tag, "岳崩山投", [x["move"] for x in s])
    # 铃：键盘按了提示没有专属键；触屏不显示按钮
    setup(page, "CH_LING")
    if touch: assert not page.locator("#touch .b-sig").is_visible()
    else: assert any("铃没有专属键" in t for t in pops(hold(page, touch, ms=300)))
    assert not errors, errors
    b.close()


def determinism(p):
    """岳的专属键进了对战逻辑：同种子同输入跑两遍，结果一致。"""
    b = p.chromium.launch(executable_path=os.environ.get("CHROME"))
    ctx = b.new_context(service_workers="block")
    ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith(ROOT) else r.fulfill(status=200, body=""))
    page = ctx.new_page(); page.goto(URL); page.wait_for_selector("#tSpot canvas")
    h = page.evaluate("""() => { const D = DUANLIAN, G = D.G, out = [];
      for (let k = 0; k < 2; k++) { D.startMatch({mode:'pvp', p1:'CH_YUE', p2:'CH_XIAN', stage:'STG_01', seed: 11}); G.paused = true;
        const E = () => ({ held: {}, pressed: {} });
        for (let i = 0; i < 900; i++) { const a = E(), c = E(); const ph = i % 60;
          if (ph < 20) a.held.right = true; if (ph === 30) a.pressed.sig = a.held.sig = true;
          if (ph >= 10 && ph < 40) { c.held.sig = true; if (ph === 10) c.pressed.sig = true; c.held.left = true; } if (ph === 45) c.pressed.s = true;
          D.simStep(a, c); }
        out.push(D.lsHashOf()); }
      return out; }""")
    assert h[0] == h[1], h
    b.close()


with sync_playwright() as p:
    run(p, False)
    run(p, True)
    determinism(p)
print("sig keys passed: 14 chars respond on keyboard + touch, reload/vent hold with direction, reasons when unusable, 岳 sig = 崩山投, 缚 hook ties, 篆 seals a word, 铃 hint, determinism")
