const COMIC_POSE = {
  ready: 0, step: 1, wind: 2, strike: 3, focus: 4, recoil: 5,
  nearContact: 6, farPass: 7, farContact: 8, nearPass: 9, evade: 10, recover: 11
};
const COMIC_WALK = [COMIC_POSE.nearContact, COMIC_POSE.farPass, COMIC_POSE.farContact, COMIC_POSE.nearPass];
const COMIC_GAIT = { CH_JIN: 1.06, CH_LAN: 1.15, CH_YUE: .88, CH_YING: 1.20, CH_LING: 1, CH_SHUANG: 1.08, CH_LEI: .96, CH_SUN: 1.25, CH_PAN: .78, CH_XIAN: 1.05, CH_KUI: .99, CH_YAN: .96, CH_FU: .94, CH_ZHUAN: 1.02 };
const COMIC_HURT = new Set(['ST_CHAINED', 'ST_STAGGER', 'ST_REPELLED', 'ST_CRUSH', 'ST_FALL', 'ST_KNOCKDOWN', 'ST_KO']);
function comicPoseOf(f, walkPhase) {
  const P = COMIC_POSE;
  if (G.cine?.a === f) return P.focus;
  if (f.state === 'ST_GUARD' || f.move?.slot === 'GB') return P.focus;
  if (f.state === 'ST_AIR') return P.focus;
  if (f.state === 'ST_STANCE') return f.ch.stance === 'iai' ? P.wind : f.ch.stance === 'vent' ? P.recoil : P.focus;
  if (f.ctl === 'pup' && f.state === 'ST_IDLE') return P.focus;
  if (f.state === 'ST_LAND') return P.recoil;
  if (f.ch.id === 'CH_XIAN' && f.moonFull && f.state === 'ST_IDLE') return P.focus;

  if (G.cine?.d === f || COMIC_HURT.has(f.state)) return P.recoil;
  if (f.state === 'ST_WIN' || f.state === 'ST_BREAK') return P.focus;
  if (f.state === 'ST_WAKEUP') return f.t < 7 ? P.recoil : f.t < 15 ? P.evade : P.recover;
  if (f.state === 'ST_WALK') return COMIC_WALK[Math.floor(walkPhase / (Math.PI / 2))];
  const move = f.move;
  if (f.state !== 'ST_ATTACK' || !move) return P.ready;
  const activeEnd = move.startup + move.active;
  if (move.side || move.teleport || move.dash < 0) return f.mt < activeEnd + move.recovery * .54 ? P.evade : P.recover;
  if (move.dash > 0) return f.mt < activeEnd + move.recovery * .55 ? COMIC_WALK[Math.floor(f.mt / 4) % COMIC_WALK.length] : P.recover;
  if (f.mt <= move.startup) return f.mt <= move.startup * .25 ? P.ready : P.wind;
  if (f.mt <= activeEnd + Math.min(2, Math.floor(move.recovery * .14))) return move.sk || move.finisher ? P.focus : P.strike;
  return f.mt <= activeEnd + move.recovery * .76 ? P.recover : P.ready;
}
// 0–3 为四个步态间帧，4–9 为蓄势、挥击、术式和收势的过渡。
function comicBetweenFrame(f,phase) {
  if (G.cine || REDUCED) return -1;
  if (f.state === 'ST_WALK') {
    const eighth = Math.floor(phase * 4 / Math.PI);
    return eighth % 2 ? eighth >> 1 : -1;
  }
  const m=f.move;
  if (f.state !== 'ST_ATTACK' || !m || m.side || m.teleport || m.dash) return -1;
  const age=f.mt-m.startup, special=!!(m.sk || m.finisher);
  if (age<0 && f.mt>=m.startup*.20 && f.mt<m.startup*.46) return 4;
  if (age<0 && f.mt>=m.startup*.82) return special?8:5;
  const recover=(age-m.active)/Math.max(1,m.recovery);
  if (recover>=.05 && recover<.32) return special?9:6;
  if (recover>=.75 && recover<.94) return 7;
  return -1;
}
function drawEquippedFighter(c, f) {
  if (!wearingPortrait(f)) return false;
  const atlas = comicAtlas(f.ch.id);
  if (!atlas?.image.naturalWidth || f.planted) return false;
  const cycle = 2 * Math.PI, walk = f.state === 'ST_WALK';
  const phase = (((f.walkPh || 0) * COMIC_GAIT[f.ch.id]) % cycle + cycle) % cycle;
  const pose = comicPoseOf(f, phase);
  const motionIndex = pose - COMIC_POSE.nearContact;
  const extra = motionIndex >= 0 && atlas.motion?.image.naturalWidth ? atlas.motion : null;
  const between = comicBetweenFrame(f, phase);
  const half = between >= 0 && atlas.between?.image.naturalWidth ? atlas.between : null;
  const sheet = half || extra || atlas;
  const contact = walk && Math.abs(Math.sin(phase)) > .58;
  const fallback = walk ? (contact ? COMIC_POSE.step : COMIC_POSE.ready)
    : pose === COMIC_POSE.evade ? COMIC_POSE.recoil : COMIC_POSE.ready;
  const frame = half ? half.frames[between] : extra ? extra.frames[motionIndex] : atlas.frames[motionIndex >= 0 ? fallback : pose];
  const [x, y, width, height, footX, footY] = frame;
  const s = f.ch.scale, scale = 179 * s / sheet.standHeight;
  const airSpin = f.flipT > 0 && !REDUCED ? (1-f.flipT/18) * Math.PI*2 : 0;
  const m = f.state === 'ST_ATTACK' ? f.move : null;
  const prep = m ? clamp(f.mt / Math.max(1, m.startup), 0, 1) : 0;
  const follow = m && f.mt >= m.startup ? 1 - clamp((f.mt - m.startup) / (m.active + Math.max(1, m.recovery)), 0, 1) : 0;
  const sweep = REDUCED || m?.side || m?.dash ? 0 : follow ? .075 * follow : -.048 * prep;
  const angle = (f.pose.rot || 0) + airSpin + sweep, hip = 72 * s;
  const breath = walk ? -Math.cos(phase * 2) * .025 : f.state === 'ST_IDLE' ? Math.sin(f.t * .08) * .016 : 0;
  const squash = (f.squash || 0) * .012;
  const sway = walk ? Math.sin(phase) * 2.8 * s * f.face : 0;
  c.save();
  c.translate(f.x + sway, f.y + (hip - 27 * s) * (1 - Math.cos(angle)));
  c.scale(skFv(f) * (1 + squash), 1 + breath - squash);
  c.translate(0, -hip); c.rotate(angle);
  if (f.inv > 0 && (f.state === 'ST_BREAK' || f.state === 'ST_WAKEUP') && G.frame % 4 < 2) c.globalAlpha *= .55;
  const dx = -footX * scale, dy = hip - footY * scale, dw = width * scale, dh = height * scale;
  if (f.flash > 0) c.filter = 'brightness(1.55) saturate(.65)';
  c.drawImage(sheet.image, x, y, width, height, dx, dy, dw, dh);
  c.restore();
  return true;
}
const SKILL_LIGHT = {
  CH_JIN: { hot:'#ff6528', core:'#ffe1a1', dark:'#8f2209', mood:'#251013' },
  CH_LAN: { hot:'#34c9ba', core:'#d7fffc', dark:'#126783', mood:'#09202a' },
  CH_YUE: { hot:'#d7954d', core:'#ffdfa2', dark:'#684735', mood:'#1e1515' },
  CH_YING: { hot:'#a995fa', core:'#eeecff', dark:'#343067', mood:'#101023' },
  CH_LING: { hot:'#efbc54', core:'#fff0b2', dark:'#29695d', mood:'#112418' },
  CH_SHUANG: { hot:'#8bdafa', core:'#f2fdff', dark:'#4167b1', mood:'#141d35' },
  CH_LEI: { hot:'#a674ff', core:'#fff1ae', dark:'#542a91', mood:'#1e1435' }
};
const skillFxLite = () => REDUCED || CFG.GRAPHICS === 'low';
const COMIC_MARK = {
  CH_SUN: ['#ce8a31','#fff0b9','M-91 34Q-12-42 89-37L66-17Q10-26-57 29L-74 36Z M-37 31L28-2L3 27Z M5-26L47-51L35-24Z','M-82 34Q-15-32 74-34M-30 32L13 9M27-28L44-48'],
  CH_PAN: ['#718da0','#ffebbd','M-65-12L-35-46L14-49L49-30L52 39L19 53L-43 45Z M55 28L90 17L84 40L59 47Z','M-43-16L-13-39L31-34M-47 8L44 2M-33 31L12 43L41 28'],
  CH_XIAN: ['#828cce','#f2eeff','M48-48Q-65-79-73-10Q-71 50 57 35Q-22 29-26-8Q-28-37 48-48Z M-36 9L83-18L64 3L43 1L-22 27Z','M-58 24Q-73-12-30-35M-34 22L68-12M-36 7L25-13'],
  CH_YAN: ['#b8954a','#fff3cf','M-42-17L-17-42H17L42-17V17L17 42H-17L-42 17Z','M-24-10H24M-24 0H-5M5 0H24M-24 10H24M-30-30L30 30'],
  CH_KUI: ['#a34a83','#ffddca','M-85-37L-37-13L-12-39L20-44L44-22L79-34L51-8L40 24L9 42L-30 11L-52 5Z M52 34L75 13L80 24L59 43Z','M-85-37Q-43-13-30 11M-30 11Q8 4 79-34M-11-18L-5-16M19-17L27-19M0 18L18 18'],
  CH_JIN: ['#df5937', '#ffd790',
    'M-79 32Q-32 17-14-17L-34-8Q-4-21 17-52L22-26L57-47L46-20L77-26Q31 25-79 32Z M-45 42L-16 27L-24 41Z M56 3L79-13L69 6Z',
    'M-37 13Q4 2 31-29M-5 18Q21 7 41-15M38 32L50 23M-64-10L-49-18M52-46L62-52'],
  CH_LAN: ['#4caaa3', '#c9f7eb',
    'M-80 5Q-28-54 55-49Q21-33 13-19Q41-29 73-22Q46-12 41-3Q6-11-20 4Q-44 17-80 5Z M9 30Q43 2 79 2Q60 17 53 30Q32 24 9 30Z',
    'M-63 3Q-19-32 21-37M-25 11Q22-19 69-21M24 32Q46 16 66 11M-20-19L-13-26M48-39L55-45'],
  CH_YUE: ['#c28541', '#f6d797',
    'M-83 17L-45 4L-21 10L5-7L26 5L75-9L55 8L32 23L5 17L-15 30L-22 17L-44 25Z M-53-13L-39-44L-22-23L-35-9Z M24-19L44-41L56-25L39-14Z M-2-31L8-52L23-38L15-23Z',
    'M-76 17L-44 10L-21 15L5 0L29 11L72-8M-47-24L-38-19L-35-9M42-34L42-23L34-21'],
  CH_YING: ['#6b6eaa', '#d7d2fa',
    'M-77 43Q-22-19 67-45L42-21Q-27 5-77 43Z M-62-43Q15-32 76 40L45 28Q7-8-62-43Z M-49 31L-29 16L-38 33Z M49 14L72 23L54 22Z',
    'M-63 31Q-14-13 57-42M-51-37Q15-20 69 32M-6-1L9 3M38-50L48-49'],
  CH_LING: ['#b0a356', '#ffe4a2',
    'M-72 12Q-44-29 27-24Q55-17 74-2Q45-12 22-12Q-35-15-72 12Z M-66 21Q-31 5 3 4Q51 10 68 22Q43 26 31 17Q-24 13-66 21Z M-22-54L-5-60L2-32L-13-23Z M43-47L58-39L42-13L31-23Z',
    'M-73 5Q-48 46 32 43Q60 37 75 17M-33 6Q-27 32 16 30Q46 26 50 8M-18-49L-10-31M48-41L38-26M-1-37V-25M-6-31H4'],
  CH_SHUANG: ['#639fb7', '#e4fbff',
    'M-77 15L-43-37L-14-18L-22 8L-53 34Z M-24 10L18-58L43-25L37 15L7 40Z M33 28L59-17L78 11L68 36L55 48Z',
    'M-77 15L-42 9L-43-37M-42 9L-53 34M-24 10L16 9L18-58M16 9L7 40M16 9L43-25M33 28L61 23L59-17M61 23L55 48'],
  CH_LEI: ['#9879d0', '#ffe281',
    'M-79 29L-47 1L-18 7L-2-19L14-10L38-38L78-49L48-23L37-1L14-1L-2 21L-33 13Z M-28 18L-12 31L17 20L25 28L-11 42Z',
    'M-77 28L-46 5L-17 11L0-15L15-7L40-34L76-48M-17 10L-27-10L-39-17M14-6L16 13L30 16M40-34L37-48']
};
for (const [id, [fill, edge, shape, lines]] of Object.entries(COMIC_MARK)) {
  COMIC_MARK[id] = { fill, edge, shape: new Path2D(shape), lines: new Path2D(lines) };
}
function drawComicMark(c, mark, phase, strength) {
  const pulse = Math.sin(Math.PI * (.16 + phase * .84));
  c.save();
  c.scale(.73 + phase * .42, .82 + phase * .3);
  const alpha = c.globalAlpha * pulse * strength;
  c.globalAlpha = alpha * .62;
  c.fillStyle = mark.fill; c.fill(mark.shape);
  c.globalAlpha = alpha; c.strokeStyle = mark.edge; c.lineWidth = 1.8;
  c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(mark.lines);
  c.restore();
}
