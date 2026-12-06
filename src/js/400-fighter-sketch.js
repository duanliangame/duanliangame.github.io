/* 手绘风：毛笔锥形肢体 + 双层墨线 + 套色错位 + 背侧排线；墨线每 5 帧轻微抖动（像逐帧手绘） */
function drawFighterSketch(c, f) {
  const k = skel(f), s = k.s, ch = f.ch, white = f.flash > 0;
  const col = white ? '#fff' : f.col, dk = white ? '#fff' : (f.alt ? ch.altDark : ch.dark), skin = white ? '#fff' : ch.skin;
  const R = hr32(((f.idx ?? 7) + 1) * 7919 + Math.floor(G.frame / 5) * 104729), j = (a = 1) => (R() - .5) * a;
  const A0 = c.globalAlpha;
  if (f.inv > 0 && (f.state === 'ST_BREAK' || f.state === 'ST_WAKEUP') && G.frame % 4 < 2) c.globalAlpha = A0 * .55;
  if (f.scarf.length > 1) {
    c.lineCap = 'round'; const n = f.scarf.length;
    for (let i = 1; i < n; i++) { c.strokeStyle = INK; c.lineWidth = Math.max(2.5, (11 - i * 1.3) * s); line(c, f.scarf[i - 1], f.scarf[i]); }
    for (let i = 1; i < n; i++) { c.strokeStyle = white ? '#fff' : ch.sash; c.lineWidth = Math.max(1.2, (8 - i * 1.15) * s); line(c, [f.scarf[i - 1][0] + 1, f.scarf[i - 1][1] - 1], [f.scarf[i][0] + 1, f.scarf[i][1] - 1]); }
  }
  c.save(); c.translate(f.x + (f.state === 'ST_CHAINED' ? rand(-2, 2) : 0), f.y);
  if (f.squash > 0) { const q = f.squash / 7; c.scale(1 + q * .1, 1 - q * .12); }
  c.scale(skFv(f), 1);
  if (f.flipT > 0) { c.translate(0, -88 * s); c.rotate((1 - f.flipT / 18) * Math.PI * 2); c.translate(0, 88 * s); }   // 隼：二段跳 / 退风翻身
  if (Math.abs(f.pose.rot) > .01) { c.translate(0, -9 * s); c.rotate(f.pose.rot); }
  c.lineCap = 'round'; c.lineJoin = 'round';
  const OX = 1.8 * s, OY = -1.3 * s, LW = 2.5 * s;
  const capsule = (a, b, wa, wb, m, wm, ox, oy, sc) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, an = Math.atan2(ny, nx);
    c.beginPath();
    c.moveTo(a[0] + nx * wa / 2 * sc + ox, a[1] + ny * wa / 2 * sc + oy);
    c.quadraticCurveTo(m[0] + nx * wm / 2 * sc + ox, m[1] + ny * wm / 2 * sc + oy, b[0] + nx * wb / 2 * sc + ox, b[1] + ny * wb / 2 * sc + oy);
    c.arc(b[0] + ox, b[1] + oy, wb / 2 * sc, an, an - Math.PI, true);
    c.quadraticCurveTo(m[0] - nx * wm / 2 * sc + ox, m[1] - ny * wm / 2 * sc + oy, a[0] - nx * wa / 2 * sc + ox, a[1] - ny * wa / 2 * sc + oy);
    c.arc(a[0] + ox, a[1] + oy, wa / 2 * sc, an - Math.PI, an - Math.PI * 2, true);
    c.closePath();
  };
  const limb = (a, b, wa, wb, fill, hatch) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, bul = j(2.6) * s;
    const m = [(a[0] + b[0]) / 2 + nx * bul, (a[1] + b[1]) / 2 + ny * bul], wm = (wa + wb) * .54;
    c.fillStyle = fill; capsule(a, b, wa, wb, m, wm, OX, OY, 1); c.fill();
    c.strokeStyle = INK; c.lineWidth = LW; capsule(a, b, wa, wb, m, wm, j(1.3) * s, j(1.3) * s, 1); c.stroke();
    c.globalAlpha = A0 * .55; c.lineWidth = LW * .5; capsule(a, b, wa, wb, m, wm, j(2.4) * s, j(2.4) * s, 1.05); c.stroke(); c.globalAlpha = A0;
    if (hatch && !white) {
      c.globalAlpha = A0 * .5; c.lineWidth = 1.1 * s; c.beginPath();
      for (const t of [.28, .46, .64, .82]) { const px = a[0] + dx * t - nx * wa * .22, py = a[1] + dy * t - ny * wa * .22; c.moveTo(px - dx / L * 4 * s - nx * 3 * s, py - dy / L * 4 * s - ny * 3 * s); c.lineTo(px + dx / L * 4 * s + nx * 3 * s, py + dy / L * 4 * s + ny * 3 * s); }
      c.stroke(); c.globalAlpha = A0;
    }
  };
  const blob = (p, r, fill) => {
    const pts = []; for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2, rr = r * (1 + j(.16)); pts.push([p[0] + Math.cos(a) * rr, p[1] + Math.sin(a) * rr]); }
    const path = (ox, oy) => { c.beginPath(); pts.forEach((q, i) => { const nq = pts[(i + 1) % pts.length], mx = (q[0] + nq[0]) / 2 + ox, my = (q[1] + nq[1]) / 2 + oy; i ? c.quadraticCurveTo(q[0] + ox, q[1] + oy, mx, my) : c.moveTo(mx, my); }); c.closePath(); };
    c.fillStyle = fill; path(OX * .7, OY * .7); c.fill();
    c.strokeStyle = INK; c.lineWidth = LW; path(j(1) * s, j(1) * s); c.stroke();
  };
  const foot = (knee, ank, fill) => {
    const a = Math.atan2(ank[1] - knee[1], ank[0] - knee[0]) - Math.PI / 2;
    c.save(); c.translate(ank[0], ank[1]); c.rotate(a * .6);
    c.fillStyle = fill; c.beginPath(); c.ellipse(5 * s + OX, 1 * s + OY, 11 * s, 5.5 * s, 0, 0, 7); c.fill();
    c.strokeStyle = INK; c.lineWidth = LW; c.beginPath(); c.ellipse(5 * s + j(1), 1 * s + j(1), 11 * s, 5.5 * s, j(.1), 0, 7); c.stroke(); c.restore();
  };
  limb(k.sh, k.be, 14 * s, 11.5 * s, dk, true); limb(k.be, k.bh, 11.5 * s, 9 * s, dk, true); blob(k.bh, 6.8 * s, skin); skProp(c, f, k, false, white);
  limb(k.hip, k.bk, 18 * s, 14 * s, dk, true); limb(k.bk, k.bf, 14 * s, 11 * s, dk, true); foot(k.bk, k.bf, white ? '#fff' : INK);
  limb(k.hip, k.neck, ch.build * .86 * s, ch.build * 1.06 * s, col, false);
  drawDuelGarment(c, f, k);
  if (!white) {
    const dx = k.neck[0] - k.hip[0], dy = k.neck[1] - k.hip[1], L = Math.hypot(dx, dy) || 1;
    c.strokeStyle = 'rgba(255,255,255,.32)'; c.lineWidth = 3 * s; c.beginPath(); c.moveTo(k.hip[0] + dx * .35 + dy / L * ch.build * .28 * s, k.hip[1] + dy * .35 - dx / L * ch.build * .28 * s); c.lineTo(k.hip[0] + dx * .8 + dy / L * ch.build * .3 * s, k.hip[1] + dy * .8 - dx / L * ch.build * .3 * s); c.stroke();
  }
  c.strokeStyle = INK; c.lineWidth = 8.5 * s; line(c, [k.hip[0] - 13 * s, k.hip[1] + 2], [k.hip[0] + 13 * s, k.hip[1] - 2]);
  c.strokeStyle = white ? '#fff' : ch.sash; c.lineWidth = 5.5 * s; line(c, [k.hip[0] - 12 * s + 1, k.hip[1] + 1], [k.hip[0] + 12 * s + 1, k.hip[1] - 3]);
  if (!white) { c.lineWidth = 3 * s; c.beginPath(); c.moveTo(k.hip[0] - 11 * s, k.hip[1] + 2); c.quadraticCurveTo(k.hip[0] - 20 * s, k.hip[1] + 8 * s + j(4), k.hip[0] - 26 * s, k.hip[1] + 4 * s + j(4)); c.stroke(); }
  blob(k.head, k.HR, skin);
  if (!white) {
    const hx = k.head[0], hyy = k.head[1], r = k.HR;
    c.fillStyle = ch.hair; c.beginPath(); c.moveTo(hx - r * 1.02, hyy + r * .15); c.quadraticCurveTo(hx - r * 1.1, hyy - r * 1.05, hx, hyy - r * 1.08); c.quadraticCurveTo(hx + r * .95, hyy - r * 1.05, hx + r * 1.02, hyy - r * .2); c.quadraticCurveTo(hx + r * .3, hyy - r * .5, hx - r * .2, hyy - r * .35); c.closePath(); c.fill();
    c.strokeStyle = INK; c.lineWidth = LW * .9; c.stroke();
    c.lineWidth = 2.6 * s; c.strokeStyle = ch.hair;
    for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(hx - r * (.5 + i * .2), hyy - r * (.85 - i * .15)); c.quadraticCurveTo(hx - r * (1.3 + i * .2), hyy - r * (.9 - i * .3) + j(3), hx - r * (1.65 + i * .25) + j(2), hyy - r * (.3 - i * .25) + j(2)); c.stroke(); }
    c.strokeStyle = INK; c.lineWidth = 2.6 * s; line(c, [hx + r * .28, hyy - r * .05], [hx + r * .64, hyy - r * .1]);
    c.lineWidth = 2 * s; line(c, [hx + r * .2, hyy - r * .38], [hx + r * .7, hyy - r * .28]);
    if (ch.scarf.at === 'head') { c.strokeStyle = INK; c.lineWidth = 6.5 * s; c.beginPath(); c.arc(hx, hyy, r - 1, Math.PI * 1.05, Math.PI * 1.95); c.stroke(); c.strokeStyle = ch.sash; c.lineWidth = 3.8 * s; c.beginPath(); c.arc(hx + .8, hyy - .8, r - 1, Math.PI * 1.05, Math.PI * 1.95); c.stroke(); }
  }
  limb(k.hip, k.fk, 18 * s, 14 * s, col, false); limb(k.fk, k.ff, 14 * s, 11 * s, col, false); foot(k.fk, k.ff, white ? '#fff' : INK);
  limb(k.sh, k.fe, 14 * s, 11.5 * s, col, false); limb(k.fe, k.fh, 11.5 * s, 9 * s, col, false); blob(k.fh, 7.4 * s, skin); skProp(c, f, k, true, white);
  if (f.state === 'ST_GUARD') {
    const r = f.sh / CFG.SHIELD_MAX; c.strokeStyle = f.pg > 0 ? 'rgba(255,255,255,.95)' : r < .3 ? `rgba(232,67,43,.75)` : `rgba(207,224,234,${.3 + .35 * r})`;
    for (const [w, d] of [[f.pg > 0 ? 5 : 3.5, 0], [1.6, 4]]) { c.lineWidth = w; c.beginPath(); c.arc(16 * s + j(2), -104 * s + j(2), (76 + d) * s, -1.1, 1.1); c.stroke(); }
  }
  c.restore(); c.globalAlpha = A0;
}
function drawFighterFlat(c, f) {
  const k = skel(f), s = k.s, ch = f.ch, white = f.flash > 0;
  const col = white ? '#fff' : f.col, dk = white ? '#fff' : (f.alt ? ch.altDark : ch.dark);
  const A0 = c.globalAlpha;
  if (f.inv > 0 && (f.state === 'ST_BREAK' || f.state === 'ST_WAKEUP') && G.frame % 4 < 2) c.globalAlpha = A0 * .55;
  if (f.scarf.length) {
    c.lineCap = 'round'; c.strokeStyle = white ? '#fff' : ch.sash;
    for (let i = 1; i < f.scarf.length; i++) { c.lineWidth = Math.max(2, (9 - i * 1.1) * s); line(c, f.scarf[i - 1], f.scarf[i]); }
  }
  c.save(); c.translate(f.x + (f.state === 'ST_CHAINED' ? rand(-2, 2) : 0), f.y);
  if (f.squash > 0) { const q = f.squash / 7; c.scale(1 + q * .1, 1 - q * .12); }
  c.scale(skFv(f), 1);
  if (f.flipT > 0) { c.translate(0, -88 * s); c.rotate((1 - f.flipT / 18) * Math.PI * 2); c.translate(0, 88 * s); }   // 隼：二段跳 / 退风翻身
  if (Math.abs(f.pose.rot) > .01) { c.translate(0, -9 * s); c.rotate(f.pose.rot); }
  c.lineCap = 'round'; c.lineJoin = 'round';
  const seg = (a, b, w, fill) => { c.strokeStyle = INK; c.lineWidth = w + 5; line(c, a, b); c.strokeStyle = fill; c.lineWidth = w; line(c, a, b); };
  const ball = (p, r, fill) => { c.fillStyle = INK; c.beginPath(); c.arc(p[0], p[1], r + 2.5, 0, 7); c.fill(); c.fillStyle = fill; c.beginPath(); c.arc(p[0], p[1], r, 0, 7); c.fill(); };
  seg(k.sh, k.be, 14 * s, dk); seg(k.be, k.bh, 12 * s, dk); ball(k.bh, 7 * s, white ? '#fff' : ch.skin); skProp(c, f, k, false, white);
  seg(k.hip, k.bk, 17 * s, dk); seg(k.bk, k.bf, 15 * s, dk);
  seg(k.hip, k.neck, ch.build * s, col);
  drawDuelGarment(c, f, k);
  c.strokeStyle = white ? '#fff' : ch.sash; c.lineWidth = 6 * s; line(c, [k.hip[0] - 12 * s, k.hip[1] + 2], [k.hip[0] + 12 * s, k.hip[1] - 2]);
  ball(k.head, k.HR, white ? '#fff' : ch.skin);
  if (!white) {
    c.fillStyle = ch.hair; c.beginPath(); c.arc(k.head[0], k.head[1], k.HR, Math.PI * .95, Math.PI * 2.1); c.fill();
    c.fillStyle = INK; c.fillRect(k.head[0] + k.HR * .35, k.head[1] - 2 * s, 5 * s, 3 * s);
    if (ch.scarf.at === 'head') { c.strokeStyle = ch.sash; c.lineWidth = 4 * s; c.beginPath(); c.arc(k.head[0], k.head[1], k.HR - 1, Math.PI * 1.05, Math.PI * 1.95); c.stroke(); }
  }
  seg(k.hip, k.fk, 17 * s, col); seg(k.fk, k.ff, 15 * s, col);
  seg(k.sh, k.fe, 14 * s, col); seg(k.fe, k.fh, 12 * s, col); ball(k.fh, 7.5 * s, white ? '#fff' : ch.skin); skProp(c, f, k, true, white);
  if (f.state === 'ST_GUARD') {
    const r = f.sh / CFG.SHIELD_MAX; c.strokeStyle = f.pg > 0 ? 'rgba(255,255,255,.95)' : r < .3 ? `rgba(232,67,43,.7)` : `rgba(207,224,234,${.25 + .35 * r})`; c.lineWidth = f.pg > 0 ? 6 : 4;
    c.beginPath(); c.arc(16 * s, -104 * s, 76 * s, -1.1, 1.1); c.stroke();
  }
  c.restore(); c.globalAlpha = A0;
}
