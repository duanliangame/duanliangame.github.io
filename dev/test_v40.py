"""v4.0 测试（不联网，不需要 Supabase）：手感、闪避、四名新角色机制、大决斗场、确定性、后台配置、前后端字段对齐、手机横屏。
用法：仓库根目录 python3 -m http.server 8765，然后 python3 dev/test_v40.py"""
import asyncio, json, os
from playwright.async_api import async_playwright

URL = os.environ.get("URL", "http://127.0.0.1:8765/index.html")
ROOT = URL.rsplit("/", 1)[0] + "/"
MOCK = os.path.join(os.path.dirname(os.path.abspath(__file__)), "mock-gm.js")
SCHEMA_JS = """() => { const D = DUANLIAN, B = D.RULE_BASE, sec = (L, base) => Object.fromEntries(Object.entries(L).map(([k, [lo, hi, label]]) => [k, [lo, hi, label, base[k]]]));
  return { flags: D.RULE_FLAGS, global: sec(D.RULE_GLOBAL, B.global), mech: sec(D.RULE_MECH, B.mech), arena: sec(D.RULE_ARENA, B.arena),
    items: Object.fromEntries(Object.entries(D.ITEMS).map(([k, v]) => [k, v.name])), arenas: Object.fromEntries(Object.entries(D.ARENAS).map(([k, v]) => [k, v.name])),
    charKeys: D.RULE_CHAR, chars: Object.fromEntries(D.CHARS.map(c => [c.id, { name: c.name, ...B.chars[c.id] }])), newChars: D.NEW_IDS }; }"""


async def local_only(route):
    if route.request.url.startswith(ROOT):
        await route.continue_()
    else:
        await route.fulfill(status=200, body="")


SIM = r"""() => { const D = DUANLIAN, G = D.G, n0 = {held:{}, pressed:{}}, out = {};
  const run = (k, a = n0, b = n0) => { for (let i = 0; i < k; i++) { G.frame++; D.simStep(a, b); } };
  const fight = o => { D.startMatch({mode:'pvp', stage:'STG_01', seed: 7, ...o}); G.paused = true; run(95); };
  fight({p1:'CH_JIN', p2:'CH_LAN'}); const R = {held:{right:true}, pressed:{}}, f = G.f[0], x0 = f.x; run(1, R); const first = f.x - x0; run(12, R); const top = f.wv;
  const xa = f.x; run(1); const drift = f.x - xa; run(12); out.walk = { first, top, drift, stopped: f.wv === 0 && f.state === 'ST_IDLE' };
  fight({p1:'CH_JIN', p2:'CH_LAN'}); let inv = 0, tot = 0;
  for (let k = 0; k < 6; k++) { for (const pr of [{up:true},{},{up:true}]) { G.frame++; D.simStep({held:{}, pressed:pr}, n0); tot++; if (G.f[0].inv > 0) inv++; } for (let i = 0; i < 12; i++) { G.frame++; D.simStep(n0, n0); tot++; if (G.f[0].inv > 0) inv++; } }
  out.sideInv = inv / tot;
  fight({p1:'CH_JIN', p2:'CH_LAN'}); run(1, {held:{}, pressed:{ev:true}}); run(1); out.evNeutral = G.f[0].move && G.f[0].move.id;
  fight({p1:'CH_JIN', p2:'CH_LAN'}); run(1, {held:{up:true}, pressed:{ev:true}}); run(1); out.evUp = G.f[0].move && G.f[0].move.id;
  // 后撤步无敌过后能直接出招
  fight({p1:'CH_JIN', p2:'CH_LAN'}); run(1, {held:{}, pressed:{ev:true}}); run(11); run(1, {held:{}, pressed:{l:true}}); run(1); out.bdashCancel = G.f[0].move && G.f[0].move.id;
  // 隼（协议 22 踏风；细节见 test_jump.py）
  fight({p1:'CH_SUN', p2:'CH_JIN'}); const S = G.f[0]; G.f[1].x = S.x + 600; run(1, {held:{}, pressed:{sig:true}}); run(3);
  out.sun = { state: S.state, wind: S.wind };
  // 磐（协议 21 举盾；细节见 test_guard.py）
  fight({p1:'CH_PAN', p2:'CH_JIN'}); const P = G.f[0], J = G.f[1]; J.x = P.x + 105; const H = {held:{sig:true}, pressed:{}};
  run(1, n0, {held:{}, pressed:{l:true}}); run(2); run(1, {held:{sig:true}, pressed:{sig:true}}); run(10, H);
  out.pan = { perfect: P.stats.pblocks || 0, jin: J.state, hp: P.hp, max: P.maxHp };
  fight({p1:'CH_PAN', p2:'CH_JIN'}); const P2 = G.f[0], J2 = G.f[1]; J2.x = P2.x + 105; run(40, H); run(1, H, {held:{}, pressed:{l:true}}); run(20, H); out.panShield = P2.sh;
  // 弦（箭袋；细节见 test_redesign.py）
  fight({p1:'CH_XIAN', p2:'CH_YUE'}); const X = G.f[0]; G.f[1].x = X.x + 520; run(1, {held:{}, pressed:{s:true}}); run(40);
  out.xian = { arrows: X.arrows, hit: !!X.chain || G.f[1].state === 'ST_CHAINED' };
  // 傀（协议 23 缠丝；细节见 test_puppet.py）
  fight({p1:'CH_KUI', p2:'CH_LING'}); const K = G.f[0]; run(1, {held:{}, pressed:{sig:true}}); run(20); D.render();   // 傀儡要画得出来
  out.kui = { pup: !!K.pup, ctl: K.ctl, mech: D.CHARS.find(c => c.id === 'CH_KUI').mech.name };
  // 大决斗场
  fight({p1:'CH_JIN', p2:'CH_LAN', arena:'AR_GRAND'}); const g = out.grand = { w: D.CFG.STAGE_W, sep: D.CFG.MAX_SEP, pillars: G.pillars.length, zones: G.zones.length, itemsOn: G.itemsOn };
  run(700); g.items = G.items.length; const it = G.items[0];
  if (it) { const a = G.f[0]; a.x = it.x; a.z = it.z; a.hp = 500; run(2); g.picked = a.stats.items || 0; g.healed = a.hp > 500; }
  const p = G.pillars[0], a = G.f[0]; a.x = p.x - 90; a.z = p.z; run(40, {held:{right:true}, pressed:{}}); g.blocked = a.x <= p.x - p.rx;
  a.x = p.x - 300; a.z = p.z; a.face = 1; G.f[1].x = p.x + 400; G.f[1].z = p.z; a.cd.S = 0; run(1, {held:{}, pressed:{s:true}}); run(40); g.projBlocked = G.f[1].state !== 'ST_CHAINED';
  const z = G.zones[0]; a.x = z.x; a.z = z.z; run(2); g.zone = a.zoneK;
  G.f[0].x = 600; G.f[1].x = 2000; run(2); for (let i = 0; i < 40; i++) D.render(); g.camZ = G.camT.z;
  fight({p1:'CH_JIN', p2:'CH_LAN'}); out.classic = { w: D.CFG.STAGE_W, sep: D.CFG.MAX_SEP, pillars: G.pillars.length, itemsOn: G.itemsOn };
  // 确定性：同一种子、同一串输入跑两遍（含新角色和大决斗场），哈希一致
  const play = () => { D.startMatch({mode:'pvp', p1:'CH_KUI', p2:'CH_PAN', stage:'STG_06', seed: 99, arena:'AR_GRAND'}); G.paused = true; let s = 12345; const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
    const keys = ['left', 'right', 'up', 'down', 'l', 'h', 's', 'brk', 'fin', 'ast', 'ev', 'sig'], inp = () => { const o = {held:{}, pressed:{}}; for (const k of keys) { if (rnd() < .3) o.held[k] = true; if (rnd() < .04) o.pressed[k] = true; } return o; };
    const hs = []; for (let i = 0; i < 2400; i++) { G.frame++; D.simStep(inp(), inp()); if (i % 300 === 299) hs.push(D.lsHashOf()); } return hs.join(','); };
  out.det = [play(), play()];
  // 配置：越界夹住、关掉的角色 / 模式 / 闪避键
  const r = D.applyRules({ global: { MOVE_MUL: 99, HP: 'x' }, chars: { CH_JIN: { hp: 2000, walk: 50, on: false } }, flags: { newChars: false, grand: false, evadeKey: false } });
  out.rules = { moveMul: D.CFG.MOVE_MUL, hp: D.CFG.HP, jinHp: D.CHARS[0].hp, jinWalk: D.CHARS[0].walk, jinOn: r.chars.CH_JIN.on, sunOn: r.chars.CH_SUN.on, grand: r.flags.grand };
  D.CONF.data = { flags: { evadeKey: false } }; fight({p1:'CH_LAN', p2:'CH_JIN'}); run(1, {held:{}, pressed:{ev:true}}); run(1); out.evOff = G.f[0].move ? G.f[0].move.id : null;
  D.CONF.data = { global: { MOVE_MUL: 2 } }; D.startMatch({mode:'online', p1:'CH_JIN', p2:'CH_LAN', stage:'STG_01', seed: 1, cfg: { global: { MOVE_MUL: 1.7 } }}); out.onlineCfg = D.CFG.MOVE_MUL;
  D.startMatch({mode:'online', p1:'CH_JIN', p2:'CH_LAN', stage:'STG_01', seed: 1, cfg: null}); out.onlineNull = D.CFG.MOVE_MUL;
  G.running = false; D.CONF.data = null; D.applyRules(null); out.reset = { moveMul: D.CFG.MOVE_MUL, walk: D.CHARS[0].walk };
  return out; }"""


async def game(b, errors):
    ctx = await b.new_context(viewport={"width": 1280, "height": 720}, service_workers="block")
    await ctx.route("**/*", local_only)
    pg = await ctx.new_page()
    pg.on("pageerror", lambda e: errors.append(str(e)))
    await pg.goto(URL)
    await pg.wait_for_selector("#tSpot canvas")
    # 版本号两处一致（不写死，升版本不用改测试）。v7.2 起同版补丁的显示版本记在 dl-release，dl-ver 是给旧安卓壳比较的数字
    ver = await pg.evaluate("(document.querySelector('meta[name=dl-release]') || document.querySelector('meta[name=dl-ver]')).content")
    assert (await pg.text_content(".ver")).split(" ")[0] == "v" + ver, ver
    assert await pg.locator("#tChain [data-lk]").count() == 7, "天枢七链仍是原七人"
    r = await pg.evaluate(SIM)
    w = r["walk"]
    assert 0 < w["first"] < w["top"] / 2 and w["drift"] > 0 and w["stopped"], w
    assert r["sideInv"] < .4, r["sideInv"]
    assert (r["evNeutral"], r["evUp"], r["bdashCancel"]) == ("MV_BDASH", "MV_SIDE_U", "MV_JIN_L"), r
    assert r["sun"]["state"] == "ST_AIR" and r["sun"]["wind"] < 100, r["sun"]
    assert r["pan"]["perfect"] == 1 and r["pan"]["jin"] == "ST_STAGGER" and r["pan"]["hp"] == r["pan"]["max"], r["pan"]
    assert r["panShield"] < 100, r["panShield"]
    assert r["xian"] == {"arrows": 5, "hit": True}, r["xian"]
    assert r["kui"] == {"pup": True, "ctl": "pup", "mech": "缠丝"}, r["kui"]
    g = r["grand"]
    assert g["w"] == 3600 and g["sep"] == 1500 and g["pillars"] == 2 and g["zones"] == 3 and g["itemsOn"], g
    assert g["items"] >= 1 and g["picked"] == 1 and g["healed"] and g["blocked"] and g["projBlocked"] and g["zone"] == "wind" and g["camZ"] < .95, g
    assert r["classic"] == {"w": 2400, "sep": 1060, "pillars": 0, "itemsOn": False}, r["classic"]
    assert r["det"][0] == r["det"][1] and len(r["det"][0]) > 20, r["det"]
    assert r["rules"] == {"moveMul": 2.4, "hp": 1600, "jinHp": 2000, "jinWalk": 9, "jinOn": False, "sunOn": False, "grand": False}, r["rules"]
    assert r["evOff"] is None and abs(r["onlineCfg"] - 1.7) < 1e-9 and abs(r["onlineNull"] - 1.3) < 1e-9, r
    assert r["reset"] == {"moveMul": 1.3, "walk": 4.3}, r["reset"]

    # 左右同时按住：后按的算数
    await pg.evaluate("DUANLIAN.go('PG_BATTLE')")
    await pg.keyboard.down("KeyA"); await pg.keyboard.down("KeyD")
    assert await pg.evaluate("(r => [r.held.left, r.held.right])(DUANLIAN.Input.read('P1'))") == [False, True]
    await pg.keyboard.up("KeyD")
    assert await pg.evaluate("(r => [r.held.left, r.held.right])(DUANLIAN.Input.read('P1'))") == [True, False]
    await pg.keyboard.up("KeyA")
    await pg.evaluate("DUANLIAN.G.running = false; DUANLIAN.go('PG_TITLE')")

    # 服务器配置：读到新版本就生效（假 Supabase 客户端）
    await pg.evaluate("""async () => { const D = DUANLIAN; D.ACC.sb = { from: () => ({ select: () => ({ order: () => ({ limit: async () => ({ data: [{ version: 3, data: { flags: { grand: false }, chars: { CH_KUI: { on: false } }, global: { MOVE_MUL: 1.5 } } }], error: null }) }) }) }) };
      await D.confLoad(true); }""")
    assert await pg.evaluate("[DUANLIAN.CONF.version, DUANLIAN.CFG.MOVE_MUL, JSON.parse(localStorage.getItem('duanlian.config.v1')).version]") == [3, 1.5, 3]
    await pg.click('#tShards [data-mode=cpu]')
    await pg.wait_for_selector("#PG_SELECT.on #sideP1 .pc")
    assert await pg.is_hidden("#arenaRow") and await pg.locator('#sideP1 [data-id=CH_KUI]').count() == 0
    N = await pg.evaluate("DUANLIAN.CHARS.length")   # 角色总数（v4.8 起 12 人）
    assert await pg.locator("#sideP1 .pc").count() == N - 1
    await pg.evaluate("DUANLIAN.CONF.data = null; DUANLIAN.applyRules(null); DUANLIAN.go('PG_SELECT')")
    assert await pg.locator("#sideP1 .pc").count() == N
    # v5.1 分步备战：英雄 → 行装 → 对手（难度）→ 场地（擂台）；点链节直接跳到某一步
    await pg.click('#sideP1 [data-id=CH_XIAN]')
    await pg.click('#selSteps [data-selstep="2"]'); assert await pg.is_visible("#aiRow")
    await pg.click('#pickAi [data-id="2"]')
    await pg.click('#selSteps [data-selstep="3"]'); assert await pg.is_visible("#arenaRow")
    await pg.click('#pickArena [data-id=AR_GRAND]')
    assert "大决斗场" in await pg.text_content("#pickArena [aria-pressed=true]")
    await pg.click("#btnFight")
    await pg.wait_for_function("DUANLIAN.G.page === 'PG_BATTLE'")
    assert await pg.evaluate("[DUANLIAN.G.aiLv, DUANLIAN.G.arena, DUANLIAN.G.f[0].ch.id, DUANLIAN.CFG.STAGE_W]") == [2, "AR_GRAND", "CH_XIAN", 3600]
    await pg.wait_for_timeout(600)
    await pg.screenshot(path=os.path.join(os.environ.get("SHOTS", "/tmp"), "v40_grand.png"))
    await pg.evaluate("DUANLIAN.G.running = false; DUANLIAN.go('PG_TITLE')")
    # 世界观：新角色档案
    await pg.evaluate("DUANLIAN.go('PG_WORLD')"); await pg.click('[data-wtab="chars"]'); await pg.click('[data-wchar="CH_PAN"]')
    assert "磐" in await pg.text_content(".wdos h3")
    schema = await pg.evaluate(SCHEMA_JS)
    await ctx.close()
    return schema


async def admin(b, schema, errors):
    """后台：配置页的字段和游戏的规则表一一对应；保存 / 历史 / 载入 / 填回默认"""
    ctx = await b.new_context(viewport={"width": 1280, "height": 800})
    await ctx.route("**/*", local_only)
    await ctx.add_init_script(path=MOCK)
    pg = await ctx.new_page(); pg.on("pageerror", lambda e: errors.append(str(e)))
    await pg.goto(ROOT + "admin/index.html")
    assert await pg.evaluate("JSON.stringify(CFG_SCHEMA)") == json.dumps(schema, ensure_ascii=False, separators=(",", ":")), "后台 CFG_SCHEMA 和游戏的 RULE_* 不一致：重新生成后台的 CFG_SCHEMA"
    await pg.fill("#lgUser", "gm_owner"); await pg.fill("#lgPass", "x"); await pg.click("#lgGo")
    await pg.wait_for_selector("[data-tab=config]")
    await pg.click("[data-tab=config]"); await pg.wait_for_selector("#cfgForm [data-c='flags.grand']")
    await pg.uncheck("[data-c='flags.grand']"); await pg.fill("[data-c='global.MOVE_MUL']", "1.5"); await pg.fill("[data-c='chars.CH_SUN.walk']", "99")
    await pg.uncheck("[data-c='chars.CH_KUI.on']"); await pg.select_option("[data-c='arena.mode']", "AR_GRAND")
    await pg.click("#cfgSave"); await pg.wait_for_selector(".modal >> text=1 项超出范围")
    await pg.fill(".modal #mdReason", "v4.0 测试"); await pg.click(".modal [data-ok]")
    await pg.wait_for_function("document.querySelector('#toast').textContent.includes('游戏配置已保存')")
    data = await pg.evaluate("__GM_DB.config[0].data")
    assert data["flags"]["grand"] is False and data["global"]["MOVE_MUL"] == 1.5 and data["chars"]["CH_SUN"]["walk"] == 9, data
    assert data["chars"]["CH_KUI"]["on"] is False and data["arena"]["mode"] == "AR_GRAND" and len(json.dumps(data)) < 6000, data
    await pg.wait_for_selector("[data-cfgload='1']")
    await pg.click("#cfgDef"); await pg.wait_for_function("document.querySelector(\"[data-c='flags.grand']\")?.checked === true")
    await pg.click("[data-cfgload='1']"); await pg.wait_for_function("document.querySelector(\"[data-c='flags.grand']\")?.checked === false")
    await pg.screenshot(path=os.path.join(os.environ.get("SHOTS", "/tmp"), "v40_admin_config.png"), full_page=True)
    await ctx.close()
    return data


async def phone(b, saved, errors):
    """手机横屏：备战页「开战」不用滚动就能按到；触屏有闪避键；后台保存的配置游戏读进来就生效"""
    ctx = await b.new_context(viewport={"width": 844, "height": 390}, has_touch=True, service_workers="block")
    await ctx.route("**/*", local_only)
    await ctx.add_init_script(f"localStorage.setItem('duanlian.config.v1', JSON.stringify({{version: 1, data: {json.dumps(saved, ensure_ascii=False)}}}))")
    pg = await ctx.new_page(); pg.on("pageerror", lambda e: errors.append(str(e)))
    await pg.goto(URL); await pg.wait_for_selector("#tSpot canvas")
    assert await pg.evaluate("[DUANLIAN.CONF.version, DUANLIAN.CFG.MOVE_MUL, DUANLIAN.G.rules.flags.grand]") == [1, 1.5, False]
    await pg.tap("#tShards [data-mode=cpu]"); await pg.wait_for_selector("#PG_SELECT.on #btnFight")
    vis = await pg.evaluate("(() => { const r = document.querySelector('#btnFight').getBoundingClientRect(); return r.bottom <= innerHeight && r.top >= 0 && r.width > 0; })()")
    assert vis, "备战页的开战按钮在屏幕外"
    assert await pg.locator("#sideP1 [data-id=CH_KUI]").count() == 0 and await pg.is_hidden("#arenaRow")
    await pg.tap("#btnFight"); await pg.wait_for_function("DUANLIAN.G.page === 'PG_BATTLE'")
    box = await pg.locator("#touch .b-ev").bounding_box()
    assert box and box["x"] > 0 and box["y"] + box["height"] <= 390, box
    await pg.wait_for_function("DUANLIAN.G.rs === 'RS_FIGHT'", timeout=8000)
    await pg.tap("#touch .b-ev"); await pg.wait_for_timeout(120)
    assert (await pg.evaluate("DUANLIAN.G.f[0].stats.evades || 0")) >= 1
    await pg.screenshot(path=os.path.join(os.environ.get("SHOTS", "/tmp"), "v40_phone.png"))
    await ctx.close()


async def main():
    async with async_playwright() as p:
        chrome = os.environ.get("CHROME")
        b = await p.chromium.launch(executable_path=chrome) if chrome else await p.chromium.launch()
        errors = []
        schema = await game(b, errors)
        saved = await admin(b, schema, errors)
        await phone(b, saved, errors)
        await b.close()
    print("errors", errors); assert not errors
    print("v4.0 passed: feel, evade, 4 new characters, grand arena, determinism, config, admin schema, phone")

asyncio.run(main())
