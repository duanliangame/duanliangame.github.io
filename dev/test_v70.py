"""v7.0 新角色和改动：缚（锁链）、篆（落笔成字）、雷带电、琉璃浮层、协议 31。

缚：飞钩拴住；拽轻的 = 对手被拽到身前踉跄，拽重的（磐）= 自己被拽过去；空中的隼被拽下地；
    破链键断链（花能量、缚踉跄）；一直往外挣会绷断；钉链后对手出不了那一圈、缚自己能走；5 秒后脱钩。
篆：七个字各自成真（十 / 三 / 人 / 大 / 川 / 火 / 木）；墨干了笔画清空；挨打笔断；接不上的笔画从这一笔重写。
雷：蓄到 2 段挨的第一下只掉血不硬直，近身打过来的人被电麻（只一次）。
另外：同种子同输入跑两遍哈希一致（缚、篆、隼都在）；规则表里有新参数；琉璃浮层能开关、增强对比度时用实色。
先在仓库根目录启动 python -m http.server 8765，然后运行：python dev/test_v70.py
"""
import re
import os
from playwright.sync_api import sync_playwright

URL = os.environ.get("URL", "http://127.0.0.1:8765/index.html")
ROOT = URL.rsplit("/", 1)[0] + "/"

PRE = """const D = DUANLIAN, C = D.CFG, E = () => ({ held: {}, pressed: {} });
  const P = (k, h) => ({ held: Object.assign({}, h || {}, k ? { [k]: true } : {}), pressed: k ? { [k]: true } : {} });
  const H = h => ({ held: h, pressed: {} });
  const run = (n, a, b) => { for (let i = 0; i < n; i++) { D.G.frame++; D.simStep(a ? a(i) : E(), b ? b(i) : E()); } };
  const start = (p1, p2, arena) => { D.startMatch({ mode: 'pvp', p1, p2, stage: D.STAGES[0].id, seed: 9, arena: arena || 'AR_CLASSIC' }); D.G.paused = true; D.G.rs = 'RS_FIGHT'; run(5); return D.G.f; };
  const gy = z => C.Z_Y0 + (C.Z_Y1 - C.Z_Y0) * z / C.Z_MAX;
  const pops = () => D.G.pops.map(p => p.text);
  const tie = (p2, dx) => { const [f, o] = start('CH_FU', p2); o.x = f.x + (dx || 300); o.z = f.z; run(2); run(1, () => P('sig'));
    let i = 0; while (i++ < 150 && !(f.teth && !o.chainedBy && ['ST_IDLE', 'ST_WALK'].includes(o.state) && f.state === 'ST_IDLE')) run(1); return [f, o]; };"""

FU = PRE + """
  const out = {};
  { const [f, o] = tie('CH_LING'); out.tied = !!f.teth; const d0 = Math.abs(o.x - f.x); o.x = f.x + 260; const fx = f.x;
    run(1, () => P('sig')); let stag = false; for (let i = 0; i < 30; i++) { run(1); stag = stag || o.state === 'ST_STAGGER'; }
    out.lightYank = { stag, d: Math.round(Math.abs(o.x - f.x)), fMoved: Math.round(Math.abs(f.x - fx)), teth: !!f.teth }; }
  { const [f, o] = tie('CH_PAN'); o.x = f.x + 300; const fx = f.x, ox = o.x;
    run(1, () => P('sig')); let stag = false; for (let i = 0; i < 30; i++) { run(1); stag = stag || o.state === 'ST_STAGGER'; }
    out.heavyYank = { stag, fMoved: Math.round(Math.abs(f.x - fx)), oMoved: Math.round(Math.abs(o.x - ox)) }; }
  { const [f, o] = tie('CH_SUN'); run(1, null, () => P('sig')); run(8, null, () => H({ sig: true })); const air = o.y < gy(o.z) - 20;
    run(1, () => P('sig')); let p = []; for (let i = 0; i < 24; i++) { run(1); p = p.concat(pops()); }
    out.sunYank = { air, grounded: Math.abs(o.y - gy(o.z)) < 1, pop: p.includes('拽下地') }; }
  { const [f, o] = tie('CH_JIN'); o.brk = 100; run(1, null, () => P('brk'));
    out.snapKey = { teth: !!f.teth, brk: o.brk, cost: C.FU_SNAP_COST, fState: f.state }; }
  { const [f, o] = tie('CH_JIN'); o.brk = 10; run(1, null, () => P('brk')); out.snapPoor = { teth: !!f.teth, brk: o.brk }; }
  { const [f, o] = tie('CH_LING'); const away = o.x > f.x ? 'right' : 'left'; let snapped = -1;
    for (let i = 0; i < 280 && snapped < 0; i++) { run(1, null, () => H({ [away]: true })); if (!f.teth) snapped = i; }
    out.strain = { snapped, life: C.FU_TETH_LIFE }; }
  { const [f, o] = tie('CH_JIN'); const back = f.face > 0 ? 'left' : 'right'; run(1, () => P('s', { [back]: true })); run(24);
    const T = f.teth, nail = !!(T && T.nail), len = T && T.len, ax = T && T.nx, az = T && T.nz;
    const away = o.x > ax ? 'right' : 'left', fx = f.x; let maxD = 0;
    for (let i = 0; i < 90; i++) { run(1, () => H({ [back]: true }), () => H({ [away]: true })); if (f.teth) maxD = Math.max(maxD, Math.hypot(o.x - ax, o.z - az)); }
    out.nail = { nail, len: Math.round(len), maxD: Math.round(maxD), fMoved: Math.round(Math.abs(f.x - fx)) }; }
  { const [f, o] = tie('CH_JIN'); const t0 = f.teth.t; run(C.FU_TETH_LIFE - t0 + 2); out.expire = { teth: !!f.teth }; }
  { const [f, o] = start('CH_FU', 'CH_JIN'); o.x = f.x + 300; o.z = f.z; run(2); const hp0 = o.hp; run(1, () => P('sig')); let stag = false, i = 0;   // v7.0 平衡：飞钩只拴不连
    while (i++ < 60 && !f.teth) { run(1); stag = stag || o.state === 'ST_STAGGER'; } stag = stag || o.state === 'ST_STAGGER';
    out.hookOnly = { teth: !!f.teth, chain: !!f.chain, chained: !!o.chainedBy, stag, dmg: Math.round(hp0 - o.hp), cd: f.cd.F, cdCfg: C.FU_HOOK_CD }; }
  return out;"""

ZHUAN = PRE + """
  const out = {};
  const cast = (code, dx, p2) => { const [f, o] = start('CH_ZHUAN', p2 || 'CH_JIN'); o.x = f.x + (dx || 300); o.z = f.z; run(2); f.strokes = code; f.inkT = C.ZHUAN_DRY; run(1, () => P('sig')); return [f, o]; };
  { const [f, o] = cast('hs'); let hit = false, word = false; for (let i = 0; i < 50; i++) { run(1); word = word || D.G.ents.some(e => e.sk === 'word' && e.w === '十'); hit = hit || o.state === 'ST_CHAINED'; } out['十'] = { word, hit, cd: f.cd.Z > 0 || f.strokes === '' }; }
  { const [f, o] = cast('hhh', 420); let n = 0; for (let i = 0; i < 20; i++) { run(1); n = Math.max(n, D.G.ents.filter(e => e.owner === f && e.sk === 'proj').length); } out['三'] = { proj: n }; }
  { const [f, o] = cast('pn', 160); const s0 = Math.sign(f.x - o.x); run(40); out['人'] = { switched: Math.sign(f.x - o.x) !== s0 }; }
  { const [f, o] = cast('hpn'); let hit = false; for (let i = 0; i < 60; i++) { run(1); hit = hit || o.state === 'ST_CHAINED'; } out['大'] = { hit }; }
  { const [f, o] = cast('hpn', 460); let stun = 0; for (let i = 0; i < 60; i++) { run(1); if (o.state === 'ST_CHAINED') stun = Math.max(stun, o.stunMax || 0); } out.farWord = { stun, cap: C.HS_BASE + 12 + 1 }; }   // 远处落字：不吃远距离硬直加成
  { const [f, o] = cast('pss', 420); const d0 = Math.abs(o.x - f.x); let river = false; for (let i = 0; i < 70; i++) { run(1); river = river || D.G.ents.some(e => e.sk === 'word' && e.w === '川'); } out['川'] = { river, pulled: Math.round(d0 - Math.abs(o.x - f.x)) }; }
  { const [f, o] = cast('dppn', 300); let burn = false; for (let i = 0; i < 40; i++) { run(1); burn = burn || D.G.ents.some(e => e.owner === f && e.zk === 'burn'); } out['火'] = { burn }; }
  { const [f, o] = cast('hspn', 400); let tree = 0; for (let i = 0; i < 30; i++) { run(1); tree = Math.max(tree, D.G.pillars.filter(p => p.tree).length); }
    run(C.ZHUAN_TREE_LIFE + 10); out['木'] = { tree, gone: D.G.pillars.filter(p => p.tree).length === 0 }; }
  { const [f, o] = start('CH_ZHUAN', 'CH_JIN'); o.x = f.x + 600; f.strokes = 'h'; f.inkT = C.ZHUAN_DRY; run(C.ZHUAN_DRY + 2); out.dry = { strokes: f.strokes }; }
  { const [f, o] = start('CH_ZHUAN', 'CH_JIN'); o.x = f.x + 90; o.z = f.z; f.strokes = 'hs'; f.inkT = C.ZHUAN_DRY; let cleared = false, chained = false;
    run(1, null, () => P('l')); for (let i = 0; i < 30; i++) { run(1); chained = chained || !!f.chainedBy; cleared = cleared || (chained && !f.strokes); } out.hitBreak = { chained, cleared }; }
  { const [f, o] = start('CH_ZHUAN', 'CH_JIN'); o.x = f.x + 600; f.strokes = 'hh'; f.inkT = C.ZHUAN_DRY; run(1, () => P('h')); run(f.move.startup + 1); out.restart = { strokes: f.strokes }; }
  { const [f, o] = start('CH_ZHUAN', 'CH_JIN'); o.x = f.x + 600; f.strokes = 'h'; f.inkT = C.ZHUAN_DRY; out.hud = mechShort(f).t; }
  return out;"""

LEI = PRE + """
  const [f, o] = start('CH_LEI', 'CH_JIN'); o.x = f.x + 90; o.z = f.z; run(2);
  run(C.CHARGE_TIME * .6 + 4, () => H({ sig: true })); const lv = f.chargeLv;
  run(1, () => H({ sig: true }), () => P('l')); let zap = false, leiStun = false, p = [];
  for (let i = 0; i < 20; i++) { run(1, () => H({ sig: true })); zap = zap || o.state === 'ST_STAGGER'; leiStun = leiStun || f.state === 'ST_CHAINED'; p = p.concat(pops()); }
  const first = { lv, zap, leiStun, pop: p.includes('电麻'), used: f.zapUsed };
  run(10, () => H({ sig: true })); o.x = f.x + 90; o.z = f.z;   // 烬被电退了，放回身边再打第二下
  run(1, () => H({ sig: true }), () => P('l')); let second = false; for (let i = 0; i < 20; i++) { run(1, () => H({ sig: true })); second = second || f.state === 'ST_CHAINED'; }
  return { first, secondHitStuns: second, chargeTime: C.CHARGE_TIME };"""

DET = """() => { const D = DUANLIAN, out = [];
  for (const [p1, p2] of [['CH_FU', 'CH_ZHUAN'], ['CH_ZHUAN', 'CH_SUN'], ['CH_FU', 'CH_PAN']]) for (const arena of ['AR_CLASSIC', 'AR_GRAND']) {
    const h = [];
    for (let k = 0; k < 2; k++) { D.startMatch({ mode: 'pvp', p1, p2, stage: 'STG_01', seed: 21, arena }); D.G.paused = true;
      for (let i = 0; i < 1500; i++) { const a = { held: {}, pressed: {} }, c = { held: {}, pressed: {} }, ph = i % 90;
        if (ph < 18) a.held.right = true; if (ph === 20) a.pressed.l = true; if (ph === 34) a.pressed.h = true; if (ph === 50) a.pressed.s = true; if (ph === 62) a.pressed.sig = true; if (ph === 70 && i % 180 < 90) { a.pressed.s = true; a.held.left = true; }
        if (ph > 30 && ph < 55) c.held.left = true; if (ph === 40) c.pressed.l = true; if (ph === 58) c.pressed.sig = c.held.sig = true; if (ph === 75) c.pressed.brk = true; if (ph === 80) c.pressed.s = true;
        D.simStep(a, c); }
      h.push(D.lsHashOf()); }
    out.push([p1, p2, arena, h[0] === h[1]]); }
  return out; }"""


NORMALS = PRE + """
  const out = {};
  const wait = pred => { for (let i=0; i<120 && !pred(); i++) run(1); if (!pred()) throw Error('等待招式超时'); };
  for (const side of [1,-1]) {
    const front = side === 1 ? 'right' : 'left', back = side === 1 ? 'left' : 'right';
    const place = (f,o,dist) => { f.x=1200; o.x=1200+dist*side; o.z=f.z; run(1); };
    const [f,o] = start('CH_FU','CH_JIN'); place(f,o,205);
    run(1, () => P('l',{[front]:true})); const cast = f.move?.slot; run(13);
    if (cast !== 'FCAST' || !f.hitDone || !f.chain) throw Error('放索距离 '+side);
    const [r,t] = tie('CH_JIN',260); place(r,t,120);
    run(1, () => P('l',{[front]:true})); const reel=r.move?.slot; run(12);
    if (reel !== 'FREEL' || !r.hitDone || !r.teth) throw Error('紧索 '+side);
    const [z,dummy] = start('CH_ZHUAN','CH_JIN'); place(z,dummy,500);
    run(1,()=>P('l')); wait(()=>z.state === 'ST_IDLE'); const ink=z.inkT, x=z.x;
    run(1,()=>P('l',{[back]:true})); const hide=z.move?.slot; wait(()=>z.state==='ST_IDLE');
    const retreat=(x-z.x)*side;
    if (hide !== 'ZHIDE' || z.strokes!=='h' || z.inkT>=ink || Math.abs(retreat-20)>.01) throw Error('藏锋 '+side);
    run(1,()=>P('h')); wait(()=>z.strokes==='hs');
    const [y,b] = start('CH_YAN','CH_JIN'); place(y,b,95);
    run(1,()=>P('l')); wait(()=>!!y.chain && !D.G.hitstop);
    run(1,()=>P('l',{[back]:true})); wait(()=>y.move?.slot === 'YTURN'); wait(()=>y.pan===1);
    if (y.chain.hits!==2) throw Error('折盘重复命中');
    y.reset(); if(y.pan || y.saveNow || y.hist.length) throw Error('回合重置');
    const [w,e] = start('CH_YAN','CH_JIN'); place(w,e,500);
    run(1,()=>P('l',{[back]:true})); if(w.move?.slot!=='L' || w.pan) throw Error('挥空换盘');
    out[side]={cast,reel,hide,retreat:Math.round(retreat),turnHits:2};
  }
  return out;
"""

STYLE = PRE + """
  const out = {};
  const expect = (v,msg) => { if (!v) throw Error(msg); };
  const wait = (pred,msg) => { for (let i=0; i<100 && !pred(); i++) run(1); expect(pred(),msg); };
  const hit = (f,slot,k='l',held={}) => {
    run(1,()=>P(k,held));
    wait(()=>f.move?.slot===slot,slot+' startup');
    wait(()=>f.hitDone && !D.G.hitstop,slot+' hit');
  };
  const pair = (a,b,side,dx) => { a.x=1200-side*dx/2; b.x=1200+side*dx/2; b.z=a.z; run(2); };
  for (const side of [-1,1]) {
    const back=side>0?'left':'right';
    const [a,b]=start('CH_YAN','CH_JIN');
    pair(a,b,side,94);
    run(1,()=>P('sig'));
    hit(a,'L');  expect(!a.yanPoint,'掤不能单独画点');
    hit(a,'L2'); expect(a.yanPoint,'捋画点'); const mark={...a.yanPoint};
    hit(a,'YTURN','l',{[back]:true});
    hit(a,'YL'); hit(a,'YL2'); expect(!a.yanPoint && a.chain.reach===74,'挒未兑现');
    const [outside, dummy]=start('CH_YAN','CH_JIN');
    pair(outside,dummy,side,94);
    hit(outside,'L'); hit(outside,'L2'); expect(!outside.yanPoint,'局外画点');
    const [broken,breaker]=start('CH_YAN','CH_JIN');
    pair(broken,breaker,side,94); run(1,()=>P('sig')); hit(broken,'L'); hit(broken,'L2');
    run(1,()=>P('l')); wait(()=>broken.move?.slot==='L3','拆招前摇');
    breaker.brk=100; run(1,null,()=>P('brk'));
    expect(!broken.yanPoint && breaker.stats.breaks===1,'拆招没清落点');
    const [f,o]=tie('CH_JIN',260); pair(f,o,side,108);
    const initial=f.teth.len;
    hit(f,'FL'); expect(f.teth.len===initial,'试索改链长');
    hit(f,'FL2'); const shorter=f.teth.len;
    expect(shorter===Math.max(C.FU_LEN_MIN,initial-32),'回索未缩短');
    hit(f,'FL3'); expect(f.teth.len===Math.min(C.FU_LEN_MAX,shorter+44),'松扣未放长');
    const [n,m]=tie('CH_JIN',250); pair(n,m,side,108);
    fuNail(n); expect(n.teth.nail,'钉链未建立');
    const fixed=n.teth.len;
    hit(n,'L'); hit(n,'L2'); expect(n.teth.len===fixed,'钉链被轻击改变');
    const [z,far]=start('CH_ZHUAN','CH_JIN'); pair(z,far,side,515);
    for(const [slot,after] of [['L','h'],['L2','hh'],['L3','hhh']]){
      const before=z.strokes; run(1,()=>P('l')); expect(z.move?.slot===slot && z.strokes===before,slot+' 湿墨起手');
      wait(()=>z.strokes===after,after+' 未写入'); wait(()=>z.state==='ST_IDLE','无收笔');
    }
    run(1,()=>P('sig')); wait(()=>D.G.ents.filter(e=>e.owner===z && e.word==='三').length===3,'三未落款');
    const [r,p]=start('CH_ZHUAN','CH_JIN'); pair(r,p,side,100);
    run(1,()=>P('h'),()=>P('l')); run(20); expect(!r.strokes && r.chainedBy===p,'前摇被打断仍写入');
    out[side]={mark,chain:[initial,shorter,f.teth?.len],word:'三',interrupted:true};
  }
  return out;
"""

PATCH = PRE + """
  const wait = (fn,m) => { for(let i=0;i<160 && !fn();i++) run(1); if(!fn()) throw Error(m); };
  const assert = (fn,m) => { if(!fn) throw Error(m); };
  const face = (f,o,dx) => { f.x=1200; o.x=1200+dx; setZ(o,f.z); run(2); };
  const out = {};
  {
    const [f,o]=start('CH_YAN','CH_JIN'); face(f,o,104);
    run(1,()=>P('sig')); run(1,()=>P('h'),()=>P('l'));
    wait(()=>!!f.yanPoint,'云手化劲未定点');
    out.parry={x:f.yanPoint.x,z:f.yanPoint.z};
    wait(()=>f.state==='ST_IDLE','云手收招');
    setZ(f,out.parry.z-32); o.x=f.x+270;
    run(1,()=>P('s'));
    wait(()=>D.G.ents.some(e=>e.owner===f && e.hm?.id==='MV_YAN_S'),'萤火未出手');
    const spark=D.G.ents.find(e=>e.owner===f && e.hm?.id==='MV_YAN_S');
    assert(spark.z===out.parry.z && spark.z!==f.z,'萤火没有借落点所在的线');
  }
  {
    const [f,o]=start('CH_YAN','CH_JIN'); face(f,o,104);
    run(1,()=>P('sig')); run(1,()=>P('h'),()=>P('l'));
    wait(()=>!!f.yanPoint,'土河车测试缺落点');
    wait(()=>f.state==='ST_IDLE','云手收招');
    o.x=f.x+180; setZ(o,f.yanPoint.z-16);
    const z=f.yanPoint.z; run(1,()=>P('s',{right:true}));
    wait(()=>!f.yanPoint && o.chainedBy===f,'土河车没有消耗落点');
    assert(Math.abs(o.z-z)<5,'土河车卷回的线偏移');
    out.earth=true;
  }
  {
    const [f,o]=tie('CH_JIN',260); face(f,o,180);
    const before=f.teth.len;
    run(1,()=>P('s'));
    wait(()=>f.teth?.len<before && o.chainedBy===f,'地蛇未缩短活链');
    assert(f.teth.len===before-18,'地蛇多次修改链距');
    wait(()=>!D.G.hitstop,'技能命中停顿'); run(1,()=>P('l'));
    wait(()=>f.move?.slot==='FL','试索前摇');
    o.brk=100; run(1,null,()=>P('brk'));
    assert(!f.teth && o.stats.breaks===1,'拆招后钩索还在');
    out.fu=[before,before-18];
  }
  {
    const [f,o]=start('CH_ZHUAN','CH_JIN'); face(f,o,480);
    run(1,()=>P('l')); wait(()=>f.state==='ST_IDLE','第一横');
    run(1,()=>P('h')); run(3);
    const wet=f.inkT; run(1,()=>P('l',{left:true}));
    assert(f.move?.slot==='ZHIDE' && f.strokes==='h' && wet-f.inkT===25,'提前藏锋时机或耗墨不正确');
    wait(()=>f.state==='ST_IDLE','藏锋收招');
    run(1,()=>P('h')); run(3); run(1,()=>P('l',{left:true}));
    assert(f.move?.slot==='H','同一字重复提前藏锋');
    wait(()=>f.strokes==='hs','完成十'); wait(()=>f.state==='ST_IDLE','努收招');
    o.x=1500; setZ(o,80); run(1,()=>P('sig'));
    const point={...f.sealPoint}; assert(point.x===1500 && point.z===80,'落款未锁位置');
    o.x=1780; setZ(o,145);
    wait(()=>D.G.ents.some(e=>e.w==='十'),'十没有落下');
    const seal=D.G.ents.find(e=>e.w==='十');
    assert(seal.x===point.x && seal.z===point.z,'落款追着对手改位置');
    assert(!f.hideUsed,'落款后提前藏锋次数未重置');
    out.ink={spent:24,locked:[seal.x,seal.z]};
  }
  return out;
"""

def main():
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("CHROME"))
        ctx = b.new_context(service_workers="block")
        ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith(ROOT) else r.fulfill(status=200, body=""))
        page = ctx.new_page(); errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(URL); page.wait_for_function("window.DUANLIAN && DUANLIAN.CHARS.length >= 14")

        ids = page.evaluate("DUANLIAN.CHARS.map(c => c.id)")
        assert "CH_FU" in ids and "CH_ZHUAN" in ids and len(ids) == 14, ids
        assert page.evaluate("['CH_FU', 'CH_ZHUAN'].every(id => DUANLIAN.NEW_IDS.includes(id))")

        fu = page.evaluate("() => {" + FU + "}"); print("缚", fu)
        assert fu["tied"]
        assert fu["lightYank"]["stag"] and fu["lightYank"]["d"] < 140 and not fu["lightYank"]["teth"], fu["lightYank"]
        assert not fu["heavyYank"]["stag"] and fu["heavyYank"]["fMoved"] > 150 and fu["heavyYank"]["oMoved"] < 10, fu["heavyYank"]
        assert fu["sunYank"]["air"] and fu["sunYank"]["grounded"] and fu["sunYank"]["pop"], fu["sunYank"]
        assert not fu["snapKey"]["teth"] and abs(fu["snapKey"]["brk"] - (100 - fu["snapKey"]["cost"])) < 1 and fu["snapKey"]["fState"] == "ST_STAGGER", fu["snapKey"]
        assert fu["snapPoor"]["teth"] and abs(fu["snapPoor"]["brk"] - 10) < 1, fu["snapPoor"]   # 能量不够：不扣、不断，只提示
        assert 0 <= fu["strain"]["snapped"] < 250, fu["strain"]
        assert fu["nail"]["nail"] and fu["nail"]["maxD"] <= fu["nail"]["len"] + 2 and fu["nail"]["fMoved"] > 60, fu["nail"]
        assert not fu["expire"]["teth"]
        h = fu["hookOnly"]   # 飞钩只拴住、蹭血、顿一下，不开连段；冷却跟着 CFG.FU_HOOK_CD
        assert h["teth"] and not h["chain"] and not h["chained"] and h["stag"] and 5 <= h["dmg"] <= 30 and h["cdCfg"] - 30 <= h["cd"] <= h["cdCfg"], h

        zh = page.evaluate("() => {" + ZHUAN + "}"); print("篆", zh)
        assert zh["十"]["word"] and zh["十"]["hit"], zh["十"]
        assert zh["三"]["proj"] >= 3, zh["三"]
        assert 0 < zh["farWord"]["stun"] <= zh["farWord"]["cap"], zh["farWord"]
        assert zh["人"]["switched"], zh["人"]
        assert zh["大"]["hit"], zh["大"]
        assert zh["川"]["river"] and zh["川"]["pulled"] > 30, zh["川"]
        assert zh["火"]["burn"], zh["火"]
        assert zh["木"]["tree"] == 1 and zh["木"]["gone"], zh["木"]
        assert zh["dry"]["strokes"] == "", zh["dry"]
        assert zh["hitBreak"]["chained"] and zh["hitBreak"]["cleared"], zh["hitBreak"]
        assert zh["restart"]["strokes"] == "s", zh["restart"]
        assert zh["hud"].startswith("横 → "), zh["hud"]

        lei = page.evaluate("() => {" + LEI + "}"); print("雷", lei)
        assert lei["chargeTime"] == 60
        assert lei["first"]["lv"] >= 2 and lei["first"]["zap"] and not lei["first"]["leiStun"] and lei["first"]["pop"] and lei["first"]["used"], lei
        assert lei["secondHitStuns"], lei

        print("三位角色方向普攻", page.evaluate("() => {" + NORMALS + "}"))
        print("v7.2 三套闭环", page.evaluate("() => {" + STYLE + "}"))
        print("v7.2 同版补丁", page.evaluate("() => {" + PATCH + "}"))
        det = page.evaluate(DET); print("确定性", det)
        assert all(x[3] for x in det), det

        rules = page.evaluate("() => { const M = DUANLIAN.RULE_MECH; return ['FU_TETH_LIFE', 'FU_NAIL_LIFE', 'FU_LEN_MAX', 'FU_SNAP_COST', 'FU_STRAIN', 'ZHUAN_DRY', 'ZHUAN_SEAL_CD', 'ZHUAN_TREE_LIFE', 'LEI_ZAP_STUN'].filter(k => !M[k]); }")
        assert not rules, rules
        proto = int(re.search(r"ONLINE_PROTOCOL = (\d+)", page.content()).group(1))
        assert 35 <= proto <= 60, proto   # v7.2 起至少 35；正式库只认 14–60（20261210000000_v70_protocol_fu_zhuan.sql），超过要先迁移

        # 琉璃浮层：默认开；设置里关掉就去掉；增强对比度时用实色
        assert page.evaluate("document.querySelector('#app').classList.contains('glass')")
        page.evaluate("() => { const m = document.querySelector('#modal'); m.innerHTML = '<div class=\"ibox\"><p>测试</p></div>'; m.hidden = false; }")
        bf = page.evaluate("getComputedStyle(document.querySelector('#modal .ibox')).backdropFilter")
        assert bf in ("none", ""), ("对战页开着时弹窗应是实色", bf)   # 上面开过对局，现在停在对战页
        page.evaluate("DUANLIAN.go('PG_TITLE')")
        bf = page.evaluate("getComputedStyle(document.querySelector('#modal .ibox')).backdropFilter")
        assert "blur" in bf, bf
        page.evaluate("() => { DUANLIAN.CFG.GLASS = false; document.querySelector('#app').classList.toggle('glass', false); }")
        assert page.evaluate("getComputedStyle(document.querySelector('#modal .ibox')).backdropFilter") in ("none", ""), "琉璃关不掉"
        page.emulate_media(contrast="more"); page.evaluate("document.querySelector('#app').classList.add('glass')")
        assert page.evaluate("getComputedStyle(document.querySelector('#modal .ibox')).backdropFilter") in ("none", ""), "增强对比度时还在磨砂"
        assert not errors, errors
        b.close()
    print("v7.0 passed: 缚 tie / yank light & heavy / 隼 pulled down / snap by key & strain / nail ring / expire; 篆 seven words / ink dries / hit breaks / restart / HUD; 雷 zap once; determinism; rules; protocol 35; glass toggle + contrast fallback")


main()
