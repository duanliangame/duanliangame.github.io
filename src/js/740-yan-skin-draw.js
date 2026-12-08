// Canvas presentation for the locally rehearsed Observatory skin.
const YAN_PAPERS = [
  { metal:'#526784', trim:'#d8e7f5', shadow:'#263145', light:'#8ea8c8' },
  { metal:'#896643', trim:'#eed5a2', shadow:'#3b2c36', light:'#c39c69' }
];
const yanTitlePath = new Path2D('M-28 18V-19H13 M-16 27V-7H25 M4-20l3-6 3 6-3 6Z M16 3l3-6 3 6-3 6Z M25 20l3-6 3 6-3 6Z');
const yanTrailPaths = {
  L:[21,-82, 65,-132, 114,-139], L2:[137,-108, 89,-85, 33,-102],
  L3:[30,-102, 77,-122, 113,-117], L4:[29,-95, 83,-119, 172,-65],
  YL:[86,-154, 117,-125, 59,-56], YL2:[-51,-111, 27,-156, 134,-103],
  YL3:[137,-123, 81,-150, 36,-100], YL4:[11,-80, 59,-127, 126,-144],
  YTURN:[135,-116, 90,-72, 41,-112], H:[56,-62, 161,-94, 75,-163], YH:[44,-149, 106,-143, 176,-108]
};

function yanQuadratic(v, t) {
  const back = 1 - t;
  return [
    back * back * v[0] + 2 * t * back * v[2] + t * t * v[4],
    back * back * v[1] + 2 * t * back * v[3] + t * t * v[5]
  ];
}

function yanBadge(c, x, y, scale, color) {
  c.save(); c.translate(x,y); c.scale(scale,scale);
  c.lineWidth = 2.1;
  c.strokeStyle = color;
  c.stroke(yanTitlePath);
  c.restore();
}

function yanBrush(c, curve, width, paper, progress) {
  const count = yanMotionLite() ? 5 : 9;
  const start = clamp(progress - .65, 0, .96), end = Math.max(start + .04, progress);
  const core = [], edge = [], reverse = [];
  for(let i = 0; i <= count; i++) {
    const u = i / count, t = lerp(start, end, u);
    const [x,y] = yanQuadratic(curve, t);
    const [nx,ny] = yanQuadratic(curve, Math.min(1, t+.015));
    const len = Math.hypot(nx-x,ny-y) || 1;
    const taper = width * Math.sin(Math.PI * u) * (.42 + .58 * u);
    core.push([x,y]);
    edge.push([x-(ny-y)/len*taper,y+(nx-x)/len*taper]);
    reverse.push([x+(ny-y)/len*taper*.63,y-(nx-x)/len*taper*.63]);
  }
  portraitPoly(c, edge.concat(reverse.reverse()), paper.shadow, paper.light, 1);
  yanTrace(c, core, paper.trim, width > 13 ? 3.2 : 2);
  if (!yanMotionLite()) yanTrace(c, edge.slice(2, -1), paper.light, 1.25);
}

function yanAttackInk(c, slot, u) {
  const curve = yanTrailPaths[slot];
  if (!curve) return;
  const strong = slot.endsWith('4') || slot.endsWith('H');
  const paper = YAN_PAPERS[slot.startsWith('Y') ? 0 : 1];
  const progress = Math.min(.999, .24 + u * 1.08);
  yanBrush(c, curve, strong ? 24 : 13, paper, progress);
  if (!yanMotionLite() && strong) {
    yanBadge(c, curve[4] - 14, curve[5] + 25, .55, paper.light);
    c.save();
    c.globalAlpha *= .37;
    c.translate(-13, 11);
    yanBrush(c, curve, 10, paper, progress);
    c.restore();
  }
}

function yanRimBand(c, rx, ry, tilt, phase, paper, front) {
  const count = yanMotionLite() ? 8 : 16;
  const point = (angle, r, height = 0) => {
    const x = Math.cos(angle) * rx * r, y = Math.sin(angle) * ry * r;
    return [x - y * tilt, y + x * tilt + height];
  };
  for (let i = 0; i < count; i++) {
    const a = phase + i / count * Math.PI * 2, b = a + .82 * Math.PI * 2 / count;
    if ((point((a+b)/2,1)[1] > 0) !== front) continue;
    portraitPoly(c, [point(a,1),point(b,1),point(b,1,8),point(a,1,8)], paper.shadow, paper.light, .9);
    portraitPoly(c, [point(a,1),point(b,1),point(b,.89),point(a,.89)], paper.metal, paper.trim, 1.2);
    if (!yanMotionLite()) {
      const middle = (a+b)/2;
      yanTrace(c, [point(middle,.95),point(middle,.87)], paper.trim, 1.4);
    }
  }
}

function yanSkyDial(c,q,open,fade) {
  const radius = (96 + 72*open)*open;
  const phase = (q.t - 18)*.018;
  const point = (angle, extent) => [
    Math.cos(angle)*radius*extent,
    Math.sin(angle)*radius*extent*.81
  ];
  c.save();
  c.translate(q.x-75,gy(q.z)-285);
  c.globalAlpha *= fade*.71;
  // Leave the lower opening where the fighters cross the instrument.
  for (let i=0; i<9; i++) {
    const a = -Math.PI + i*Math.PI/5.4 + phase, b = a+.44;
    if (Math.sin((a+b)/2)>.38) continue;
    const paper = YAN_PAPERS[i%2], notch = .73 + i%3*.031;
    const ends = [point(a,1),point(a+.1,1.11),point(b-.08,1.11),point(b,1),
      point(b,notch),point(a,notch)];
    portraitPoly(c,ends,paper.shadow,paper.trim,1.65);
    const inner = point((a+b)/2,notch-.06);
    const outer = point((a+b)/2,1.04);
    yanTrace(c,[inner,outer],paper.light,1.15);
    if (i%2===0) yanStar(c,outer[0],outer[1],6.5,paper.trim);
  }
  c.globalAlpha *= .88;
  const segments = [[-.56,.32],[-.31,-.34],[.01,-.17],[.30,-.56],[.65,-.23]];
  const chart = segments.map(([x,y]) => [x*radius,y*radius]);
  yanTrace(c,chart,'#e8d6a9',2.3);
  for(const [x,y] of chart) yanStar(c,x,y,8,'#e5d4ad');
  yanBadge(c,15,-7,1.2*open,'#d6dfee');
  c.restore();
}

function yanAstrolabe(c,q,front) {
  const open = clamp((q.t - 7) / 23,0,1), shut = clamp((q.dur-q.t)/18,0,1);
  if (!open || !shut) return;
  const release = clamp((q.t-49)/21,0,1);
  const floor = gy(q.z);
  c.save();
  c.globalAlpha *= shut * (front ? .84 : .96);
  for(let i = 3; i >= 0; i--) {
    const stage = clamp(open*(1.36 - i*.10),0,1);
    const dir = i % 2 ? -1 : 1, radius = (108 + i * 62) * stage + release * (30 + i * 10);
    const paper = YAN_PAPERS[i % 2];
    c.save();
    c.translate(q.x, floor - 29 - i * 25);
    yanRimBand(c, radius, radius * (.19+i*.029), dir * (.14 + release * .10), dir*(q.t*.023+i*.43), paper, front);
    c.restore();
    if (!front && stage > .70) {
      const side = dir * (radius + 17);
      njText(c, ['天','地','人','神'][i], q.x+side, floor-32-i*25, 20, paper.trim);
    }
  }
  if (!front && !yanMotionLite()) {
    yanSkyDial(c,q,open,shut);
    const reach = 80 + 260*open;
    const tint = q.t < 48 ? '#d0b383' : '#d7e6f8';
    c.globalAlpha *= .46;
    yanTrace(c, [[q.x-reach,floor-165],[q.x-reach*.62,floor-255],[q.x,floor-296],
      [q.x+reach*.62,floor-255],[q.x+reach,floor-165]], tint, 2);
    for (const side of [-1,1]) {
      yanBadge(c,q.x+side*reach*.76,floor-235,.79,tint);
      yanStar(c,q.x+side*reach,floor-165,12,tint);
    }
  }
  if (front && q.t >= 48 && q.t < 68) {
    const v = 1 - (q.t-48)/20;
    c.globalAlpha *= v;
    for (const side of [-1,1]) {
      const x = q.x + side*(113 + release*124), y = floor-54;
      portraitPoly(c, [[x,y],[x+side*106,y-89],[x+side*84,y-36],[x+side*156,y-50],[x+side*72,y+10]],
        YAN_PAPERS[side < 0 ? 0 : 1].shadow,'#fff0d1',2.5);
      yanStar(c, x+side*84, y-36, 14*v,'#fff0d1');
    }
  }
  c.restore();
}

function yanPortraitPanel(c, q, plate) {
  if (!plate.naturalWidth || yanMotionLite()) return;
  const enter = clamp((q.t-2)/11,0,1), exit = clamp((q.t-24)/14,0,1);
  if (enter <= 0 || exit >= 1) return;
  const left = W*.707 + (1-enter)**2*230 + exit*218;
  const top = H*.112, bottom = H*.85;
  const facet = [[left+94,top],[W+12,top],[W+12,bottom],[left-48,bottom]];
  c.save();
  c.globalAlpha = .97*enter*(1-exit);
  portraitPoly(c,facet,'#131d2c',null);
  c.save();
  c.clip();
  c.drawImage(plate, 82, 24, 500, 598, left-11, top+9, 489, bottom-top+54);
  c.fillStyle = '#27385135';
  c.fillRect(left-48,top,W,bottom-top);
  c.restore();
  portraitPoly(c,facet,null,'#daceb1',3);
  yanTrace(c, [[left+103,top+9],[left-44,bottom-15]], '#ac8a61',1.8);
  yanBadge(c,left+28,bottom*.76,1.38,'#f5dfb0');
  c.restore();
}

function yanCinemaLift(q) {
  if (!q || !yanProxyFor(q.a) || !CFG.CAMERA) return 0;
  const ease = t => t*t*(3-2*t);
  const enter = ease(clamp((q.t-2)/14,0,1));
  const leave = ease(clamp((q.dur-q.t)/14,0,1));
  return 64*enter*leave;
}

function drawYanBurrow(c,f) {
  const {t,dur} = f.burrow;
  const phase = t/dur, depth = zs(f.z), size = yanMotionLite() ? 3 : 5;
  c.save();
  c.translate(f.x,gy(f.z)+1);
  c.scale(f.face*depth,depth);
  c.globalAlpha *= .9;
  for(let i=size-1;i>=0;i--) {
    const step = 15+i*21, crest = (24-i*2+(i%2)*7)*Math.sin(Math.PI*(phase+.08)/(1.08));
    const x = -step, y = Math.sin(t*.55+i)*3;
    portraitPoly(c,[[x-22,y+3],[x+3,y-crest],[x+22,y+1],[x+12,y+8],[x-7,y+10]],
      i%2?'#333c50':'#424b63','#a39375',1.2);
    yanTrace(c,[[x-9,y-1],[x+5,y-crest+1],[x+14,y]],'#cfb992',1.1);
  }
  const tip = 26+phase*26;
  yanTrace(c,[[tip-17,2],[tip,-17],[tip+13,-8],[tip+25,-5]],'#c9d9e9',1.8);
  c.restore();
}

function yanDragonHead(c,t,light,dark,hi) {
  const rock = '#415474', shell = '#7893af', edge = '#ccdaea';
  const gape = Math.max(0,Math.sin(Math.min(1,(t+1)/13)*Math.PI));
  c.save();
  c.lineJoin = 'round';
  // Back horn uses the same joint as the angular skull.
  portraitPoly(c,[[-23,-17],[-35,-54],[-19,-38],[-10,-26],[-8,-12]],dark,light,1.6);
  portraitPoly(c,[[-26,-10],[-44,-39],[-24,-31],[-10,-17],[-14,-4]],rock,edge,1.25);
  c.save();
  c.translate(-16,1);
  c.rotate(.11+.40*gape);
  portraitPoly(c,[[-11,0],[18,4],[44,2],[28,16],[4,19],[-4,12]],dark,edge,1.65);
  portraitPoly(c,[[1,4],[13,5],[4,-1]],hi,null);
  portraitPoly(c,[[18,6],[27,6],[20,0]],hi,null);
  c.restore();
  portraitPoly(c,[[-32,-5],[-26,-21],[-7,-27],[11,-21],[20,-14],[38,-10],[49,-2],[39,7],
    [12,7],[-4,17],[-28,11]],rock,edge,2.1);
  portraitPoly(c,[[-21,-15],[-7,-23],[9,-18],[21,-10],[39,-8],[48,-2],[25,1],[5,-6],[-15,1]],
    shell,light,1.35);
  portraitPoly(c,[[-19,0],[-5,-7],[7,-4],[-2,2],[-13,4]],'#121b2c',null);
  portraitPoly(c,[[-8,-6],[3,-4],[-5,0]],hi,null);
  yanTrace(c,[[-26,8],[-12,8],[1,2],[26,3],[42,1]],light,1.35);
  portraitPoly(c,[[18,6],[26,6],[22,12]],'#d9e3ef',null);
  if (!yanMotionLite()) {
    yanTrace(c,[[-5,8],[-20,20],[-33,17],[-51,32]],'#e9c487',1.25);
    yanTrace(c,[[20,-6],[37,-20],[51,-17],[66,-23]],light,1.1);
    yanBadge(c,-21,-4,.23,hi);
  }
  c.restore();
}

function yanEarthSlabs(c,t,rise,decay) {
  const count = yanMotionLite() ? 3 : 6;
  c.save();
  c.globalAlpha *= decay;
  for(let i=0;i<count;i++) {
    const fade = Math.max(0,1 - (t+i)/20), x = -100+i*32, depth = (i%3)*8;
    const y = 2-(15+depth)*rise*fade, w = 8 + i%3*3;
    portraitPoly(c,[[x-w,y],[x+5,y-11],[x+w,y-4],[x+1,y+5]],'#5a6074','#bbac90',1.15);
    if (!yanMotionLite()) yanStar(c,x-9,y-10,4+fade*3,'#d5c197');
  }
  c.restore();
}

function yanFracture(c,fx,u) {
  c.save();
  c.translate(fx.x, fx.y);
  c.globalAlpha = (1-u)**.64;
  for (const side of [-1,1]) {
    const x = side*(40+u*159), paper = YAN_PAPERS[side < 0 ? 0 : 1];
    const face = [[x,-5],[x+side*54,-36],[x+side*44,-12],[x+side*118,-39],
      [x+side*155,-20],[x+side*88,0],[x+side*52,14],[x+side*33,9]];
    portraitPoly(c,face,paper.shadow,paper.trim,2.1);
    yanTrace(c,[[x,-5],[x+side*60,-21],[x+side*102,-8],[x+side*142,-25]],paper.light,3);
    for (let i=0;i<(yanMotionLite()?2:4);i++) {
      const sx=x+side*(45+i*25), sy=-24-i*9-u*39;
      yanStar(c,sx,sy,(13-i*2)*(1-u*.6),paper.trim);
    }
  }
  c.restore();
}

