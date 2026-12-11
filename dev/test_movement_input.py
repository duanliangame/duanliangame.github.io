"""Movement gestures, early light presses and finishers, using the browser and the real frame loop."""
import os
from playwright.sync_api import Error, sync_playwright


URL = os.environ.get("URL", "http://127.0.0.1:8765/index.html")
ROOT = URL.rsplit("/", 1)[0] + "/"

MATCHES = r"""() => {
  const D = DUANLIAN, G = D.G, press = (...keys) => ({held: {}, pressed: Object.fromEntries(keys.map(k => [k,true]))});
  const tick = (a = press(), b = press()) => { G.frame++; D.simStep(a, b); };
  const check = (ok, label) => { if (!ok) throw new Error(label); };
  const start = (id, side, distance) => {
    D.startMatch({mode:'pvp', p1:id, p2:'CH_JIN', stage:'STG_01', seed:13});
    G.paused = true; G.rs = 'RS_FIGHT';
    const [f,o] = G.f; f.x = 1200; o.x = 1200 + distance * side; o.z = f.z;
    tick(); return [f,o];
  };
  const string = (id, side, distance, pattern) => {
    const [f] = start(id, side, distance), route = [];
    let previous = f.serial, peak = 0;
    for (let time = 0; time < 90; time++) {
      tick(press(...(pattern[time] || [])));
      if (f.serial !== previous) { previous = f.serial; route.push(f.move?.slot); }
      peak = Math.max(peak, f.chain?.hits || 0);
    }
    return {route:route.join('/'), hits:peak};
  };
  let confirmed = 0, whiffs = 0;
  for (const side of [-1,1]) {
    for (const char of D.CHARS) {
      const early = {0:['l'],2:['l'],4:['l']};
      const h = string(char.id, side, 94, early);
      check(h.route === 'L/L2/L3' && h.hits === 3, char.id + ' ' + side + ': ' + JSON.stringify(h));
      confirmed++;
      const w = string(char.id, side, 540, early);
      check(w.route === 'L/L2/L3' && w.hits === 0, char.id + ' missed string: ' + JSON.stringify(w));
      whiffs++;
    }
    const back = side > 0 ? 'left' : 'right';
    const interrupted = string('CH_YAN', side, 95, {0:['l'],9:['l'],12:[back],14:['l'],16:[back]});
    check(interrupted.route === 'L/L2/L3' && interrupted.hits === 3, 'movement stole third light');
    const four = string('CH_YAN', side, 95, {0:['l'],2:['l'],4:['l'],6:['l']});
    check(four.route === 'L/L2/L3/L4' && four.hits === 4, 'Yan lost fourth light');
    const [a] = start('CH_JIN', side, 95);
    tick(press('l')); for (let i=0;i<24 && !a.hitDone;i++) tick();
    check(a.hitDone && a.chain, 'finisher fixture starter');
    a.chain.lv = D.CFG.FIN_MIN_LV;
    tick(press(back)); tick(press('fin')); tick(press(back));
    check(a.buf?.act === 'FIN', 'direction gesture replaced the finisher');
    let sawWindup = false, sawCine = false;
    for (let i=0;i<65;i++) {
      tick(i % 2 ? press('up') : press(back));
      sawWindup ||= a.move?.finisher && a.mt <= a.move.startup;
      sawCine ||= !!G.cine;
    }
    check(sawWindup && sawCine && a.stats.fins === 1, 'finisher did not resolve under movement');
    const [f] = start('CH_JIN', side, 500);
    tick(press(back)); tick(); tick(press(back));
    check(f.move?.id === 'MV_BDASH', 'double tap must still work while free');
    const [runner] = start('CH_JIN', side, 470);
    tick(press('s')); let cast = false;
    for (let i=0;i<24;i++) {
      tick({held:{[back]:true},pressed:{[back]:i===1 || i===3}});
      cast ||= G.ents.some(e => e.owner === runner);
    }
    check(cast && !(runner.stats.evades || 0), 'direction taps replaced the special');
  }
  // 闪避途中任何一帧按的攻击都不能丢：后撤步在无敌结束后出，侧闪在收步后出
  let evadeCases = 0;
  const evades = {BDASH: [['left','right'], f => f.move.invF + 1], SIDE_U: [['up','up'], f => f.move.startup + f.move.active + f.move.recovery - 1]};
  for (const char of D.CHARS) {
    if (char.noEvade) continue;
    for (const [evade, [keys, earliest]] of Object.entries(evades)) for (const key of char.id === 'CH_JIN' ? ['l','h'] : ['l']) {
      const [f0] = start(char.id, 1, 520), tap = keys[0] === 'left' ? (f0.face > 0 ? 'left' : 'right') : keys[0];
      tick(press(tap)); tick(); tick(press(tap));
      check(f0.move?.id === 'MV_' + evade, char.id + ' could not start ' + evade);
      const total = f0.move.startup + f0.move.active + f0.move.recovery, need = earliest(f0);
      for (let delay = 0; delay < total - 1; delay++) {
        const [f] = start(char.id, 1, 520);
        tick(press(tap)); tick(); tick(press(tap));
        for (let i = 0; i < delay; i++) tick();
        let lastMt = -1, started = false;
        const step = (input = press()) => {   // 记下出招前闪避走到了第几帧
          if (f.move?.id === 'MV_' + evade) lastMt = f.mt;
          tick(input);
          started = f.state === 'ST_ATTACK' && !!f.move && !/MV_(BDASH|SIDE_)/.test(f.move.id);
        };
        step(press(key));
        for (let i = 0; i < 40 && !started; i++) step();
        check(started, char.id + ' ' + evade + ' lost ' + key + ' pressed ' + delay + ' frames in');
        check(lastMt >= need, char.id + ' ' + evade + ' ' + key + ' came out at evade frame ' + lastMt + ', before ' + need);
        evadeCases++;
      }
    }
  }
  return {confirmed, whiffs, finisherSeats:2, yanFourth:true, evadeCases};
}"""


PHYSICAL = r"""({touch, sameFrame}) => {
  const D = DUANLIAN, G = D.G;
  const check = (ok, label) => { if (!ok) throw new Error(label); };
  D.startMatch({mode:'pvp', p1:'CH_JIN', p2:'CH_YUE', stage:'STG_01', seed:13});
  G.paused = true; G.rs = 'RS_FIGHT';
  const [f,o] = G.f; f.x = 1150; o.x = 1244; o.z = f.z;
  const frame = () => { G.paused = false; D.step(); G.paused = true; };
  const key = (type, code) => document.body.dispatchEvent(new KeyboardEvent(type,{bubbles:true,code}));
  const pointer = (target,type, pointerId,x,y) => target.dispatchEvent(new PointerEvent(type,{
    bubbles:true, cancelable:true, pointerType:'touch', pointerId, clientX:x, clientY:y
  }));
  const pad = document.querySelector('#touch [data-k="l"]');
  const tap = () => {
    if (touch) { pointer(pad,'pointerdown',2,0,0); pointer(pad,'pointerup',2,0,0); }
    else { key('keydown','KeyJ'); key('keyup','KeyJ'); }
  };
  const zone = document.querySelector('#stickZone'), stick = document.querySelector('#stick');
  const rect = zone.getBoundingClientRect(), x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
  let centerX, centerY, radius;
  if (touch) {
    pointer(zone,'pointerdown',1,x,y);
    centerX = rect.left + parseFloat(stick.style.left); centerY = rect.top + parseFloat(stick.style.top);
    radius = stick.offsetWidth * .34;
    pointer(zone,'pointermove',1,centerX + radius * .41,centerY);
  } else key('keydown','KeyD');
  tap(); frame();
  check(f.inp.held.right && f.move?.slot === 'L', 'failed to register light while moving');
  if (touch) {
    pointer(zone,'pointermove',1,centerX + radius * .30,centerY); frame();
    check(f.inp.held.right && !f.inp.pressed.right, 'stick jitter released direction early');
    pointer(zone,'pointermove',1,centerX + radius * .40,centerY); frame();
    check(f.inp.held.right && !f.inp.pressed.right, 'stick re-entered and produced an extra tap');
  }
  if (sameFrame) { tap(); tap(); frame(); }
  else { tap(); frame(); frame(); tap(); frame(); }
  let hits = 0;
  for (let i=0;i<45;i++) { frame(); hits = Math.max(hits, f.chain?.hits || 0); }
  check(hits===3, 'button events produced ' + hits + ' hits instead of 3');
  if (touch) pointer(zone,'pointerup',1,x,y); else key('keyup','KeyD');
  frame(); check(!f.inp.held.right, 'direction remained pressed after release');
  return hits;
}"""


SAMPLES = r"""() => {
  const D = DUANLIAN, {G, Input, LS} = D;
  D.startMatch({mode:'pvp', p1:'CH_YAN', p2:'CH_YUE', stage:'STG_01', seed:13});
  G.paused = true; G.rs = 'RS_FIGHT';
  const key = (type, code, repeat = false) => document.body.dispatchEvent(
    new KeyboardEvent(type, {bubbles:true, code, repeat}));
  const tap = code => { key('keydown', code); key('keyup', code); };

  for (let i=0;i<8;i++) tap('KeyJ');
  tap('Comma'); tap('Numpad1');
  const samples = 5, secondPlayer = [], online = [];
  Object.assign(LS, {frame:0, loc:[], rem:Array(samples).fill(0)});
  for (let i=0;i<samples;i++) {
    secondPlayer.push(!!Input.read('P2').pressed.l);
    lsCapture(i * (1000/60));
    lsAdvance();
    online.push(!!G.f[0].inp.pressed.l);
  }

  key('keydown', 'KeyJ');
  key('keydown', 'KeyJ', true);
  const first = Input.read('P1');
  Input.endFrame();
  const repeat = Input.read('P1');
  key('keyup', 'KeyJ');

  tap('KeyJ'); tap('KeyJ');
  D.go('PG_PAUSE'); D.go('PG_BATTLE');
  const afterPause = !!Input.read('P1').pressed.l;
  return {
    online, secondPlayer, first: !!first.pressed.l,
    repeat: !!repeat.pressed.l, held: !!repeat.held.l, afterPause
  };
}"""


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get("CHROME"))
    failures = []
    for touch in (False, True):
        context = browser.new_context(
            viewport={"width": 844, "height": 390}, is_mobile=touch,
            has_touch=touch, service_workers="block",
        )
        context.route("**/*", lambda r: r.continue_() if r.request.url.startswith(ROOT) else r.abort())
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(URL)
        page.wait_for_function("window.DUANLIAN")
        if not touch:
            print("deterministic frames", page.evaluate(MATCHES))
            samples = page.evaluate(SAMPLES)
            assert samples == {
                "online": [True, True, True, True, False],
                "secondPlayer": [True, True, False, False, False],
                "first": True, "repeat": False, "held": True, "afterPause": False,
            }, samples
            print("input sampling", samples)
        for same_frame in (False, True):
            label = ("touch" if touch else "keyboard") + (" batched" if same_frame else " separate")
            print(label, flush=True)
            try:
                print(page.evaluate(PHYSICAL, {"touch": touch, "sameFrame": same_frame}), flush=True)
            except Error as error:
                failures.append(label + ": " + str(error).splitlines()[0])
        assert not errors, errors
        context.close()
    browser.close()

assert not failures, "\n".join(failures)
