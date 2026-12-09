// Alpha bounds and hip anchors are local to each of the six 512px source cells.
const yanFrames = {
  ready:   ['motion', 0, 140, 17, 403, 491, 251, 204],
  contact: ['motion', 1, 114, 19, 396, 491, 225, 203],
  pushOff: ['motion', 2, 111, 18, 374, 490, 246, 202],
  passing: ['motion', 3, 127, 17, 359, 491, 235, 203],
  palm:    ['motion', 4, 38, 28, 450, 485, 279, 196],
  crouch:  ['motion', 5, 124, 60, 365, 490, 233, 178],
  coil:    ['technique', 0, 104, 65, 411, 479, 256, 181],
  drive:   ['technique', 1, 15, 61, 460, 475, 258, 182],
  circle:  ['technique', 2, 104, 37, 397, 477, 201, 200],
  cast:    ['technique', 3, 142, 17, 428, 476, 235, 199],
  shoulder:['technique', 4, 59, 28, 429, 476, 275, 191],
  recoil:  ['technique', 5, 85, 29, 412, 476, 190, 197],
  drawIn:  ['palms', 0, 84, 17, 445, 490, 247, 194],
  press:   ['palms', 1, 84, 23, 419, 490, 244, 194],
  push:    ['palms', 2, 56, 17, 466, 490, 235, 194],
  pluck:   ['palms', 3, 61, 21, 454, 489, 237, 176],
  split:   ['palms', 4, 24, 22, 469, 489, 239, 192],
  elbow:   ['palms', 5, 74, 28, 461, 491, 233, 193],
  strideLoad:   ['between', 0, 106, 21, 380, 491, 249, 199],
  otherPassing: ['between', 1, 123, 14, 353, 490, 215, 203],
  otherContact: ['between', 2, 77, 24, 401, 491, 223, 202],
  retreat:      ['between', 3, 90, 13, 376, 486, 232, 200],
  retract:      ['between', 4, 60, 13, 385, 487, 229, 200],
  rebound:      ['between', 5, 20, 51, 383, 486, 249, 188]
};
const yanMovement = ['contact','strideLoad','passing','pushOff','otherContact','strideLoad','otherPassing','pushOff'];
const yanRetreat = ['retreat','strideLoad','contact','otherPassing','retreat','strideLoad','otherContact','passing'];
const yanStrikes = {
  L:['ready','palm',.03], L2:['palm','drawIn',-.09], L3:['circle','press',.06], L4:['coil','push',.10],
  YL:['circle','pluck',.12], YL2:['coil','split',-.09], YL3:['palm','elbow',.08], YL4:['crouch','shoulder',-.12],
  YTURN:['palm','drawIn',-.13], H:['circle','palm',-.09], YH:['coil','drive',.12],
  S:['ready','palm',-.04], FS:['coil','cast',.16], BS:['circle','cast',-.08],
  YS:['crouch','circle',.06], YFS:['crouch','shoulder',-.13], YBS:['coil','cast',-.05], FIN:['coil','drive',.05]
};
const yanGold = '#f5d890', yanBlue = '#bfdbff';
const yanMotionLite = () => CFG.GRAPHICS === 'low' || REDUCED;
function yanProxyFor(f) { return f?.ch?.id === 'CH_YAN' && yanDressReady && wearingPortrait(f); }

function yanPose(f) {
  if (G.cine?.a === f) return { name:G.cine.t < 16 ? 'coil' : 'cast', x:0, scale:1, turn:0 };
  if (f.state === 'ST_WALK') {
    const cycle = ((f.walkPh / (Math.PI * 2)) % 1 + 1) % 1;
    const i = Math.floor(cycle * 8);
    const gait = Math.sin(cycle * Math.PI * 2);
    const steps = f.wv * f.face < -.15 ? yanRetreat : yanMovement;
    return { name:steps[i], x:gait * 3, scale:1 - gait * gait * .022, turn:gait * .03 };
  }
  if (f.state === 'ST_ATTACK' && f.move) {
    const m = f.move;
    if (m.side || m.teleport || m.dash) return { name:'crouch', x:0, scale:.95, turn:.05 };
    const [wind, strike, lean] = yanStrikes[m.slot] || yanStrikes.L;
    const age = f.mt - m.startup;
    const warm = clamp(f.mt / Math.max(1, m.startup), 0, 1);
    const recover = clamp((age - m.active) / Math.max(1, m.recovery), 0, 1);
    const follow = m.sk ? 'cast' : ['L4','YL4','H','YH','FIN'].includes(m.slot) ? 'rebound' : 'retract';
    const name = age < 0 ? (warm < .32 ? 'ready' : wind) :
      age <= m.active || recover < .15 ? strike : recover < .67 ? follow : 'ready';
    const reach = age < 0 ? -4 * Math.sin(warm * Math.PI) : 8 * (1 - recover);
    return { name, x:reach, scale:1 - .035 * Math.sin(recover * Math.PI), turn:lean * (1 - recover) };
  }
  if (f.state === 'ST_KO' || f.state === 'ST_KNOCKDOWN') return { name:'recoil', x:0, scale:.86, turn:-1.17 };
  if (COMIC_HURT.has(f.state)) return { name:'recoil', x:0, scale:1, turn:-.10 };
  if (f.state === 'ST_BREAK') return { name:f.t <= 8 ? 'circle' : 'recoil', x:0, scale:1, turn:-.05 };
  if (f.state === 'ST_GUARD') return { name:'circle', x:0, scale:1, turn:0 };
  if (['ST_AIR','ST_WAKEUP','ST_LAND'].includes(f.state)) return { name:'crouch', x:0, scale:1, turn:.05 };
  return { name:'ready', x:0, scale:1 + Math.sin(f.t * .11) * .007, turn:0 };
}

function yanDrawBody(c, pose, x = 0, y = 0, opacity = 1) {
  const [source, cell, left, top, right, bottom, hip, height] = yanFrames[pose.name];
  const sw = right - left, sh = bottom - top, h = height * pose.scale;
  const scale = h / sh;
  c.save();
  c.globalAlpha *= opacity;
  c.translate(x + pose.x, y + 81 * (1 - Math.cos(pose.turn)));
  c.translate(0, -81);
  c.rotate(pose.turn);
  c.translate(0, 81);
  c.drawImage(yanArtImage(source), cell % 3 * 512 + left, Math.floor(cell / 3) * 512 + top, sw, sh,
    (left - hip) * scale, -h + 1, sw * scale, h);
  c.restore();
}

function yanTrace(c, points, color, width = 2) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.moveTo(...points[0]);
  for (const point of points.slice(1)) c.lineTo(...point);
  c.stroke();
}

function yanStar(c, x, y, size, color) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x, y - size);
  c.lineTo(x + size * .25, y - size * .23);
  c.lineTo(x + size * .68, y);
  c.lineTo(x + size * .25, y + size * .23);
  c.lineTo(x, y + size);
  c.lineTo(x - size * .25, y + size * .23);
  c.lineTo(x - size * .68, y);
  c.lineTo(x - size * .25, y - size * .23);
  c.fill();
}

function yanFloor(c, radius, sweep, color, inwards = false) {
  if (radius < 1) return;
  const marks = yanMotionLite() ? 4 : 8;
  for (let i = 0; i < marks; i++) {
    const a = (i / marks + sweep) * Math.PI * 2;
    c.lineWidth = i % 2 ? 2 : 3;
    c.strokeStyle = color;
    c.beginPath();
    c.ellipse(0, 0, radius, radius * .19, 0, a, a + .36);
    c.stroke();
    const x = radius * Math.cos(a), y = radius * .19 * Math.sin(a);
    const reach = inwards ? -.13 : .10;
    yanTrace(c, [[x, y], [x * (1 + reach), y * (1 + reach)]], color, 1.5);
    if (!yanMotionLite() && i % 2 === 0) yanStar(c, x, y, 5, color);
  }
}

function yanBodyFx(c, f, pose) {
  const m = f.move, color = f.pan ? yanBlue : yanGold;
  const age = m && f.mt - m.startup;
  if (f.state !== 'ST_ATTACK' || !m || f.burrow || G.cine || age > m.active + 5) return;
  const slot = m.slot || '', inverse = slot.startsWith('Y'), heavy = slot.endsWith('H');
  if (age < -3) {
    const cloudWindow = slot === 'H' && f.mt > 0 && f.mt <= m.hua;
    const intercept = slot === 'YH' && age >= -7;
    if (cloudWindow || intercept) {
      c.save();
      c.globalAlpha *= .87;
      yanAttackInk(c,slot,Math.min(.48,f.mt/m.startup*.58));
      c.restore();
    }
    return;
  }
  const u = clamp((age + 3) / (m.active + 8), 0, 1);
  c.save();
  c.globalAlpha *= 1 - u * .88;
  c.translate(pose.x, 0);
  if (!m.sk) {
    yanAttackInk(c, slot, u);
  }
  if (m.sk || heavy) {
    c.save();
    c.translate(35, -14);
    yanFloor(c, 68 + u * 53, inverse ? -.10 - u * .17 : u * .17, color, inverse);
    c.restore();
  }
  c.restore();
}

function drawYanEquipped(c, f) {
  if (!yanProxyFor(f)) return false;
  const pose = yanPose(f);
  c.save();
  c.translate(f.x, f.y);
  c.scale(skFv(f) * f.ch.scale, f.ch.scale);
  if (!yanMotionLite() && f.state === 'ST_ATTACK' && f.mt > f.move?.startup &&
      f.mt <= f.move.startup + f.move.active + 1) {
    yanDrawBody(c, { name:yanStrikes[f.move.slot]?.[0] || 'ready', x:0, scale:.97, turn:0 }, -12, -2, .22);
  }
  yanDrawBody(c, pose);
  yanBodyFx(c, f, pose);
  c.restore();
  return true;
}

function yanDragon(c, e, alpha, t) {
  const floor = gy(e.z) + 4, facing = e.owner.face;
  const rise = Math.min(1, (t + 2) / 6), decay = clamp((e.life - t) / 8, 0, 1);
  const crest = rise * (.63+.37*decay), fall = 1-decay;
  const joints = yanMotionLite() ? 7 : 13;
  c.save();
  c.globalAlpha *= alpha * decay;
  c.translate(e.x, floor);
  c.scale(facing, 1);
  const path = u => [
    -222+u*(245+140*rise)+fall*43,
    -5-(12+u*105+Math.sin(u*8-t*.26)*25)*crest,
    u < .36
  ];
  c.save();
  c.globalAlpha *= .58;
  yanBrush(c,[-226,-4,-124,-65,-17,-38],29,YAN_PAPERS[0],.92);
  c.restore();
  dragonSpine(c,path,joints,19,t,'#617d9d','#c5d8ef','#202b3e','#ffe2a5',1.13,yanDragonHead);
  yanEarthSlabs(c,t,rise,decay);
  if (!yanMotionLite()) for (let i = 1; i <= 5; i++) {
    const [x,y] = path(i / 6);
    yanStar(c, x, y - 17, 6 + i, i % 2 ? yanBlue : yanGold);
  }
  yanFloor(c, 63 + 65 * rise, .06 + t * .015, yanBlue, true);
  c.restore();
}

function installYanEffects() {
  const art = NJ_DRAW.CH_YAN, oldRing = art.ring, oldJu = art.ju, oldUltimate = NJ_ULT.CH_YAN;
  const oldProj = art.proj, oldGate = art.gate, oldChrono = art.chrono, oldRewind = art.rewind;
  const oldBack = njCineBack;
  const oldScreen = njCineScreen;
  const oldEmblem = PDRAW.yTaiji;
  PDRAW.yTaiji = (c,p,alpha) => {
    if (!G.f.some(yanProxyFor)) return oldEmblem(c,p,alpha);
    if (G.cine) return;
    c.save();
    c.globalAlpha = clamp(alpha,0,1)*.78;
    const base = p.r < 18 ? .47 : .69;
    yanBadge(c,p.x,p.y+13,base+(1-alpha)*.18,p.c1);
    c.restore();
  };
  njCineBack = c => {
    oldBack(c);
    const q = G.cine;
    if (q && yanProxyFor(q.a)) yanAstrolabe(c,q,false);
  };
  njCineScreen = c => {
    oldScreen(c);
    const q = G.cine;
    if (q && yanProxyFor(q.a)) yanPortraitPanel(c,q,yanArtImage('plate'));
  };
  art.proj = (c, e, alpha, t) => {
    if (!yanProxyFor(e.owner)) return oldProj(c, e, alpha, t);
    c.save(); c.translate(e.x, e.hm?.pullIn ? gy(e.z) - 7 : e.y); c.scale(Math.sign(e.vx) || 1, 1);
    c.globalAlpha = alpha;
    if (e.hm?.pullIn) {
      const lip = Math.sin(t * .3) * 7;
      yanTrace(c, [[-79,3],[-50,-9],[-32,-4],[-11,-21 + lip],[14,-8],[33,0]], yanGold, 4);
      yanTrace(c, [[-54,7],[-29,2],[-11,11],[15,4]], '#ac8b59', 2);
    } else {
      const count = yanMotionLite() ? 3 : 6;
      for (let i = 0; i < count; i++) {
        const y = Math.sin(t * .5 + i * 1.8) * (i + 3);
        yanStar(c, -i * 14, y, 9 - i, i % 2 ? '#f69a63' : yanGold);
      }
    }
    c.restore();
  };
  art.gate = (c, e, alpha, t) => {
    if (!yanProxyFor(e.owner)) return oldGate(c, e, alpha, t);
    c.save(); c.translate(e.x, gy(e.z) - 8); c.globalAlpha = alpha * Math.max(0, 1 - t / e.life);
    for (const side of [-1, 1]) {
      const x = side * (32 + t * .7);
      yanTrace(c, [[x,0],[x,-151],[x+side*18,-163],[x+side*18,-123]], yanBlue, 2.6);
      yanStar(c, x, -153, 8, yanGold);
    }
    c.restore();
  };
  art.chrono = (c, e, alpha, t) => {
    if (!yanProxyFor(e.owner)) return oldChrono(c, e, alpha, t);
    c.save(); c.translate(e.x, gy(e.z) - 21); c.globalAlpha = alpha * Math.min(1,t/6,Math.max(0,e.life-t)/10);
    yanFloor(c, 106, .14 - t * .003, yanBlue, true);
    const x = Math.cos(t * .026) * 81;
    yanTrace(c, [[0,0],[x,-22],[x * 1.16,-47]], yanGold, 2);
    yanStar(c, x * 1.16, -47, 7, yanGold);
    c.restore();
  };
  art.rewind = (c, e, alpha, t) => {
    if (!yanProxyFor(e.owner)) return oldRewind(c, e, alpha, t);
    const fade = Math.max(0, 1 - t / e.life);
    c.save(); c.translate(e.x, gy(e.z)); c.scale(e.owner.face, 1);
    if (!yanMotionLite()) {
      const delta = (e.tx - e.x) * e.owner.face;
      yanDrawBody(c,{name:'ready',x:0,scale:.98,turn:0}, delta * (1 - fade), 0, alpha * fade * .38);
    }
    c.globalAlpha = alpha * fade;
    yanFloor(c, 80 * fade, -.14 - t * .014, yanBlue, true);
    c.restore();
  };
  art.ring = (c, e, alpha, t) => {
    if (!yanProxyFor(e.owner)) return oldRing(c, e, alpha, t);
    if (e.spike) return yanDragon(c, e, alpha, t);
    const u = clamp(t / e.dur, 0, 1);
    c.save(); c.translate(e.x, gy(e.z) - 24); c.globalAlpha = alpha * (1 - u) * .95;
    yanFloor(c, lerp(e.r0, e.r1, u), .25 + u * .22, e.owner.pan ? yanBlue : yanGold, !!e.owner.pan);
    c.restore();
  };
  art.ju = (c, e, alpha, t) => {
    if (!yanProxyFor(e.owner)) return oldJu(c, e, alpha, t);
    const r = CFG.YAN_JU_R, x = e.x, y = gy(e.z);
    const h = Math.max(16, (gy(clamp(e.z + CFG.YAN_JU_ZR,0,CFG.Z_MAX)) - gy(clamp(e.z - CFG.YAN_JU_ZR,0,CFG.Z_MAX))) / 2);
    c.save(); c.translate(x, y);
    c.globalAlpha = alpha * Math.min(1, t / 8, Math.max(0, e.life - t) / 12);
    const tint = e.owner.pan ? yanBlue : yanGold;
    for (const s of [-1, 1]) for (const k of [-1, 1]) {
      yanTrace(c, [[s * r * .70,k*h], [s*r,k*h], [s*r,k*h*.52]], tint, 2.5);
      if (!yanMotionLite()) yanStar(c, s*r*.85, k*h, 5, tint);
    }
    c.globalAlpha *= .62;
    yanFloor(c, r * .62, t * .0015, tint, !!e.owner.pan);
    c.restore(); yanDrawPoint(c, e, alpha);
  };
  NJ_ULT.CH_YAN = (c, q, t, x, cy, ground) => {
    if (!yanProxyFor(q.a)) return oldUltimate(c, q, t, x, cy, ground);
    yanAstrolabe(c,q,true);
  };
  const oldParticles = drawParts;
  drawParts = c => {
    oldParticles(c);
    const fracture = yanBreakEffect;
    if (fracture?.match === G.f && yanProxyFor(fracture.f)) {
      const u = (G.frame - fracture.frame) / 36;
      if (u >= 0 && u < 1) yanFracture(c,fracture,u);
    }
    const hit = yanImpact;
    if (hit?.match !== G.f || !yanProxyFor(hit.f) || G.cine) return;
    const u = (G.frame - hit.frame) / 12;
    if (u < 0 || u >= 1) return;
    c.save();
    c.translate(hit.x, hit.y);
    c.globalAlpha = 1 - u;
    const size = hit.heavy ? 23 : 13;
    yanTrace(c, [[-size,-4],[-4,-size],[4,-2],[size,4],[4,size]], hit.tint, 3);
    yanStar(c, 0, 0, size * .64, '#fff5da');
    c.restore();
  };
}


on('EV_CHAIN_HIT', data => {
  const f = G.f[data.who], opponent = G.f[1 - data.who];
  if (yanProxyFor(f)) yanImpact = {
    f, frame:G.frame, match:G.f, x:opponent.x - f.face * 17, y:opponent.y - 102 * opponent.ch.scale,
    tint:f.pan ? yanBlue : yanGold, heavy:!!(f.move?.sk || f.move?.slot?.endsWith('H') || f.move?.slot?.endsWith('4'))
  };
});
on('EV_BREAK', data => {
  const f = G.f[data.who];
  if (yanProxyFor(f)) yanBreakEffect = { f, frame:G.frame, match:G.f, x:f.x, y:f.y - 83 };
});

installYanEffects();
window.DUANLIAN = { G, CFG, DROP_LEVELS, CHARS, STAGES, KEYMAP, EVENTS, on, startMatch, step, simStep, render, skel, hurtRect, go, callAssist, tryBurn, SUPA, ACC, REC, ROOM, NET, get LS() { return LS; }, accInit, recMatch, lsHashOf, Input, AI, accSignUp, roomJoin,
  endMatch, EVT, EVT_NODES, WORLD, THEMES, evStart, evSeals, dailyOf, STORY, ST, stStars, get STS() { return STS; },
  applyRules, applyArena, CONF, confLoad, ARENAS, ITEMS, NEW_IDS, RULE_BASE, RULE_FLAGS, RULE_GLOBAL, RULE_MECH, RULE_ARENA, RULE_CHAR, bgWarm, stageBG };
startDemo();
try { const n = localStorage.getItem('dl-imported'); if (n != null) { localStorage.removeItem('dl-imported'); setTimeout(() => toast(+n ? `断链搬到新网址了：已带来旧网址上的本机存档（${n} 项），账号需要重新登录一次` : '断链搬到新网址了：账号需要重新登录一次', 6000), 1200); } } catch (e) { /* ignore */ }
if(new URLSearchParams(location.search).get('shop')==='portrait-edition') go('PG_SHOP');
resizeBattleCanvas();
if ('ResizeObserver' in window) new ResizeObserver(resizeBattleCanvas).observe(cv);
addEventListener('resize', resizeBattleCanvas);
