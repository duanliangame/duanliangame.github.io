// 有厚度的脊线带。每段共用相邻截面，避免转弯时露出一串圆珠。
function dragonSpine(c,path,count,radius,t,body,light,dark,hi,headScale,drawHead = equippedDragonHead) {
  const ribs=[];
  for(let i=0;i<=count;i++){
    const u=i/count, [x,y,back]=path(u);
    const prev=ribs[i-1], ahead=path(Math.min(1,u+1/count));
    const dx=ahead[0]-(prev?.x??x),dy=ahead[1]-(prev?.y??y);
    const length=Math.hypot(dx,dy)||1, nx=-dy/length,ny=dx/length;
    const r=(.12+.88*Math.sin(u*1.75))*radius;
    ribs.push({x,y,nx,ny,r,back,dx,dy});
  }
  const at=(s,v)=>[s.x+s.nx*s.r*v,s.y+s.ny*s.r*v];
  c.save();const opacity=c.globalAlpha;
  for(let i=1;i<=count;i++){
    const a=ribs[i-1], b=ribs[i];
    c.globalAlpha=opacity*(b.back?.72:1);
    portraitPoly(c,[at(a,-1),at(b,-1),at(b,1),at(a,1)],body,null);
    portraitPoly(c,[at(a,.13),at(b,.13),at(b,1),at(a,1)],dark,null);
    c.strokeStyle=light;c.lineWidth=Math.max(.8,b.r*.13);line(c,at(a,-.75),at(b,-.75));
    if(i%2===0){
      const fin=at(b,-1.75);
      portraitPoly(c,[at(a,-.6),fin,at(b,-.85)],light,dark,1);
      if(!skillFxLite()){
        c.strokeStyle=hi;c.lineWidth=.9;c.beginPath();c.moveTo(...at(a,-.28));
        c.quadraticCurveTo(...at(b,.02),...at(a,.50));c.stroke();
      }
    }
    if(i===Math.round(count*.74)||i===Math.round(count*.39)){
      const side=i%2?1:-1;
      c.save();c.translate(b.x,b.y);c.rotate(Math.atan2(b.dy,b.dx));c.scale(b.r/13,side*b.r/13);
      portraitPoly(c,[[0,1],[-7,15],[4,22],[15,23],[5,18],[0,13],[6,5]],dark,light,1);
      c.strokeStyle=hi;c.lineWidth=1.3;
      for(let j=0;j<3;j++)line(c,[11,21],[19+j,18+j*3]);c.restore();
    }
  }
  const h=ribs[count],face=h.dx<0?-1:1;
  c.translate(h.x,h.y);c.scale(face,1);c.rotate(Math.atan2(h.dy,Math.max(1,Math.abs(h.dx)))*.62);
  c.scale(headScale,headScale);drawHead(c,t,light,dark,hi);c.restore();
}


function drawEquippedInk(c, f) {
  const m = f.move;
  if (!m || G.cine || skillFxLite() || f.state !== 'ST_ATTACK' || m.finisher || m.teleport || !wearingPortrait(f)) return;
  const age = f.mt - m.startup, u = age / (m.active + 8);
  if (u < 0 || u >= 1 || (!m.sk && m.dmg <= 0)) return;
  const [x, y] = toWorld(f, skel(f).fh);
  const scale = f.ch.scale * (m.slot === 'L' || m.slot === 'L2' ? .58 : 1.05);
  c.save(); c.translate(x, y); c.scale(f.face * scale, scale);
  drawComicMark(c, COMIC_MARK[f.ch.id], u, (1 - u) * .8);
  c.restore();
}
function drawEquippedCine(c) {
  const q = G.cine;
  if (!q || CFG.GRAPHICS === 'low' || !wearingPortrait(q.a)) return;
  const photo = portraitPlate(q.cid);
  if (!photo?.naturalWidth) return;
  const entrance = clamp((q.t - 1) / 10, 0, 1), exit = clamp((q.t - 21) / 17, 0, 1);
  if (entrance <= 0 || exit >= 1) return;
  const mark = COMIC_MARK[q.cid], height = H * .69, y = H * .15;
  const x = W * .69 + (REDUCED ? 0 : (1 - entrance) * 210 + exit * 165);
  c.save(); c.globalAlpha = .9 * entrance * (1 - exit);
  portraitPoly(c, [[x - 78, y], [W + 24, y], [W + 24, y + height], [x - 219, y + height]], '#191318', mark.edge, 3);
  c.clip();
  c.save(); c.translate(x + 125, y + height * .49); c.scale(2.6, 2.6);
  drawComicMark(c, mark, .35, .53); c.restore();
  const sw = photo.naturalWidth, sh = Math.round(photo.naturalHeight * .72);
  const w = height * sw / sh * 1.1;
  c.drawImage(photo, 0, 0, sw, sh, x + 134 - w * .55, y + 5, w, height * 1.1);
  c.restore();
}
function drawEquippedDragon(c, q, x, center, ground) {
  const { cid, t } = q, p = SKILL_LIGHT[cid];
  if (!p || !wearingPortrait(q.a)) return;
  const lite = skillFxLite();
  c.save();
  if (cid === 'CH_JIN' && t >= 8 && t < 50) {
    const open = clamp((t - 5) / 30, 0, 1), angle = t * .21;
    c.globalAlpha *= Math.min(1, (t - 8) / 8, (50 - t) / 8);
    dragonSpine(c, u => {
      const a = angle + (u - 1) * Math.PI * 2.82;
      const r = (188 - 42 * open) * (1.24 - u * .66);
      return [x + Math.cos(a) * r, ground - 28 - 289 * open * u + Math.sin(a) * 39];
    }, lite ? 16 : 32, 19, t, p.hot, p.core, p.dark, '#fff6cb', 1.65);
  } else if (cid === 'CH_LAN' && t >= 24 && t < 54) {
    const phase = clamp((t - 24) / 24, 0, 1), f = q.a.face;
    c.globalAlpha *= Math.min(1, (t - 24) / 6, (54 - t) / 7);
    dragonSpine(c, u => [x + (u - .5) * 312 * f - f * 98 * (1 - phase),
      center + 32 - 106 * u - 41 * Math.sin(u * Math.PI) + (1 - u) * Math.sin(t * .15 - u * 5) * 13],
      lite ? 9 : 20, 14, t, p.hot, p.core, p.dark, '#fff', 1.32);
  } else if (cid === 'CH_LEI' && t >= 13 && t < 48) {
    const open = clamp((t - 4) / 40, 0, 1);
    c.globalAlpha *= Math.min(1, (t - 13) / 7, (48 - t) / 7);
    dragonSpine(c, u => {
      const a = t * .12 + u * 4.8;
      return [x + Math.cos(a) * (165 - 40 * u), ground - 52 - u * (155 + 80 * open) + Math.sin(a) * 32, Math.sin(a) < 0];
    }, lite ? 10 : 22, 13, t, p.hot, p.core, p.dark, '#fff7b8', 1.18);
  }
  c.restore();
}


