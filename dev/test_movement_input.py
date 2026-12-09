"""Movement gestures, early light presses and finishers, using the browser and the real frame loop."""
import os
from playwright.sync_api import sync_playwright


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
  return {confirmed, whiffs, finisherSeats:2, yanFourth:true};
}"""


PHYSICAL = r"""touch => {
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
  tap(); frame(); frame(); tap(); frame();
  let hits = 0;
  for (let i=0;i<45;i++) { frame(); hits = Math.max(hits, f.chain?.hits || 0); }
  check(hits===3, 'button events lost the third hit');
  if (touch) pointer(zone,'pointerup',1,x,y); else key('keyup','KeyD');
  frame(); check(!f.inp.held.right, 'direction remained pressed after release');
  return hits;
}"""


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get("CHROME"))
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
        print("touch" if touch else "keyboard", page.evaluate(PHYSICAL, touch))
        assert not errors, errors
        context.close()
    browser.close()
