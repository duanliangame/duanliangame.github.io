/* ============================================================
   绘制
   ============================================================ */
const cv = $('#cv'), ctx = cv.getContext('2d', { alpha: false });
const DPR = Math.min(2, window.devicePixelRatio || 1); // 缩略图用设备像素比，主画布另设上限
let renderScale = 1, renderDyn = 1;   // renderDyn：自动画质下掉帧就把分辨率往下调（0.55～1）
function resizeBattleCanvas() {
  const limits = { low: [768, 1], auto: TOUCH ? [1600, 2] : [2048, 2], high: [2560, 2.5] };   // v4.4：按设备像素比画，高分屏不再糊
  const [maxWidth, maxRatio] = limits[CFG.GRAPHICS] || limits.auto;
  const width = Math.min(maxWidth, (cv.clientWidth || W) * Math.min(maxRatio, window.devicePixelRatio || 1)) * (CFG.GRAPHICS === 'auto' ? renderDyn : 1);
  const units = Math.max(1, Math.round(width / 16));
  if (cv.width === units * 16 && cv.height === units * 9) return;
  cv.width = units * 16;
  cv.height = units * 9;
  renderScale = cv.width / W;
  nextPaint = 0;
}
const BGC = new Map(), THUMB = {};
function seeded(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }
/* 远景按 1280 宽的构图来画；PX0..PX1 是这次要铺满的横向范围（宽场地时向两侧延伸） */
let PX0 = 0, PX1 = W;
const PSPAN = () => PX1 - PX0, PN = n => Math.round(n * PSPAN() / W);
function ridge(c, r, y0, amp, col, step) {
  c.fillStyle = col; c.beginPath(); c.moveTo(PX0, H);
  let prev = y0 + (r() - .5) * amp; c.lineTo(PX0, prev);
  for (let x = PX0 + step; x <= PX1 + step; x += step) { const y = y0 + (r() - .5) * amp; c.quadraticCurveTo(x - step / 2, prev, x, y); prev = y; }
  c.lineTo(PX1 + step, H); c.closePath(); c.fill();
}
function paintBridge(c) {
  let g = c.createLinearGradient(0, 0, 0, 620); g.addColorStop(0, '#2a1517'); g.addColorStop(.42, '#7e2c22'); g.addColorStop(.72, '#d4603d'); g.addColorStop(1, '#efbf94');
  c.fillStyle = g; c.fillRect(PX0, 0, PSPAN(), H);
  g = c.createRadialGradient(930, 330, 0, 930, 330, 200); g.addColorStop(0, 'rgba(255,240,215,.9)'); g.addColorStop(.35, 'rgba(255,214,170,.45)'); g.addColorStop(1, 'rgba(255,190,140,0)');
  c.fillStyle = g; c.fillRect(700, 120, 460, 440); c.fillStyle = '#fbe6c8'; c.beginPath(); c.arc(930, 330, 60, 0, 7); c.fill();
  c.fillStyle = 'rgba(60,20,18,.28)'; for (const [x, y, w] of [[120, 160, 380], [640, 210, 300], [860, 270, 260], [60, 300, 220], [-260, 240, 300], [1240, 190, 340], [1500, 280, 260]]) c.fillRect(x, y, w, 6);
  ridge(c, seeded(7), 440, 90, '#9a3f2b', 60); ridge(c, seeded(11), 485, 70, '#6a2820', 50);
  c.fillStyle = '#24120f';
  c.beginPath(); c.moveTo(PX0 - 10, 372); c.lineTo(505, 372); c.lineTo(522, 384); c.lineTo(498, 396); c.lineTo(514, 412); c.lineTo(PX0 - 10, 412); c.fill();
  c.beginPath(); c.moveTo(772, 372); c.lineTo(PX1 + 10, 372); c.lineTo(PX1 + 10, 412); c.lineTo(768, 412); c.lineTo(786, 397); c.lineTo(762, 384); c.fill();
  const piers = []; for (let x = 380; x > PX0 - 60; x -= 230) piers.unshift(x); for (let x = 900; x < PX1 + 60; x += 240) piers.push(x);
  for (const x of piers) { c.fillRect(x - 24, 405, 48, 215); c.fillRect(x - 32, 405, 64, 12); }
  c.strokeStyle = '#24120f'; c.lineWidth = 9;
  for (let i = 1; i < piers.length; i++) { const a = piers[i - 1] + 24, b = piers[i] - 24; if (b - a > 300) continue; c.beginPath(); c.moveTo(a, 600); c.quadraticCurveTo((a + b) / 2, 420, b, 600); c.stroke(); }
  c.fillStyle = '#24120f'; for (let x = Math.floor(PX0 / 34) * 34; x < PX1; x += 34) if (x < 500 || x > 780) c.fillRect(x, 346, 5, 28);
  c.fillRect(PX0, 344, 505 - PX0, 5); c.fillRect(772, 344, PX1 - 772, 5);
  ridge(c, seeded(23), 545, 40, '#3d1915', 40);
}
function paintRain(c) {
  let g = c.createLinearGradient(0, 0, 0, 600); g.addColorStop(0, '#141d1c'); g.addColorStop(.6, '#2f4643'); g.addColorStop(1, '#58736e');
  c.fillStyle = g; c.fillRect(PX0, 0, PSPAN(), H);
  g = c.createRadialGradient(330, 170, 0, 330, 170, 200); g.addColorStop(0, 'rgba(225,240,235,.35)'); g.addColorStop(1, 'rgba(225,240,235,0)'); c.fillStyle = g; c.fillRect(100, 0, 480, 400);
  const roof = (x, y, w, h, col) => {
    c.fillStyle = col; c.fillRect(x + w * .08, y + h * .3, w * .84, 600 - y);
    c.beginPath(); c.moveTo(x - 30, y + h * .32); c.quadraticCurveTo(x + w * .25, y + h * .1, x + w * .35, y - h * .2); c.lineTo(x + w * .65, y - h * .2);
    c.quadraticCurveTo(x + w * .75, y + h * .1, x + w + 30, y + h * .32); c.lineTo(x + w, y + h * .42); c.lineTo(x, y + h * .42); c.closePath(); c.fill();
  };
  if (PX0 < 0) roof(-400, 395, 360, 95, '#22302f');
  if (PX1 > W) { roof(1600, 385, 420, 100, '#22302f'); roof(1260, 418, 360, 84, '#1b2626'); }
  roof(40, 400, 360, 90, '#22302f'); roof(820, 380, 420, 100, '#22302f'); roof(430, 430, 400, 80, '#1b2626');
  c.fillStyle = '#0f0c0b'; c.fillRect(70, 0, 60, 620); c.fillRect(1150, 0, 60, 620); c.fillRect(PX0, 40, PSPAN(), 34); c.fillRect(PX0, 84, PSPAN(), 10);
  for (const x of [210, 1070]) {
    c.strokeStyle = '#0f0c0b'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, 94); c.lineTo(x, 220); c.stroke();
    g = c.createRadialGradient(x, 252, 0, x, 252, 130); g.addColorStop(0, 'rgba(232,67,43,.45)'); g.addColorStop(1, 'rgba(232,67,43,0)'); c.fillStyle = g; c.fillRect(x - 130, 120, 260, 260);
    c.fillStyle = '#e8432b'; c.beginPath(); c.ellipse(x, 252, 26, 34, 0, 0, 7); c.fill(); c.fillStyle = '#0f0c0b'; c.fillRect(x - 16, 216, 32, 6); c.fillRect(x - 16, 282, 32, 6);
  }
}
function paintBamboo(c) {
  let g = c.createLinearGradient(0, 0, 0, 620); g.addColorStop(0, '#d6e6d8'); g.addColorStop(.55, '#94b9a2'); g.addColorStop(1, '#4f7a64'); c.fillStyle = g; c.fillRect(PX0, 0, PSPAN(), H);
  g = c.createRadialGradient(980, 170, 0, 980, 170, 280); g.addColorStop(0, 'rgba(255,250,228,.75)'); g.addColorStop(1, 'rgba(255,250,228,0)'); c.fillStyle = g; c.fillRect(600, 0, 680, 520);
  const layer = (seed, n, col, wMin, wMax, alpha) => {
    const r = seeded(seed); c.globalAlpha = alpha;
    for (let i = 0; i < PN(n); i++) {
      const x = PX0 + r() * PSPAN(), w = wMin + r() * (wMax - wMin), lean = (r() - .5) * 40;
      c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'butt'; c.beginPath(); c.moveTo(x, 640); c.quadraticCurveTo(x + lean * .4, 300, x + lean, -20); c.stroke();
      c.strokeStyle = 'rgba(20,40,28,.3)'; c.lineWidth = 2;
      for (let y = 600; y > 0; y -= 55 + r() * 50) { const xx = x + lean * ((640 - y) / 660); c.beginPath(); c.moveTo(xx - w / 2 - 1, y); c.lineTo(xx + w / 2 + 1, y); c.stroke(); }
      c.fillStyle = col;
      for (let k = 0; k < 6; k++) { const ly = 30 + r() * 420, lx = x + lean * ((640 - ly) / 660); c.save(); c.translate(lx, ly); c.rotate((r() - .5) * 1.4 + (r() < .5 ? 0 : Math.PI)); c.beginPath(); c.ellipse(20, 0, 24, 4.5, 0, 0, 7); c.fill(); c.restore(); }
    }
    c.globalAlpha = 1;
  };
  layer(3, 26, '#b4d1bd', 4, 8, .7); layer(5, 18, '#78a389', 7, 12, .85);
  g = c.createLinearGradient(0, 380, 0, 580); g.addColorStop(0, 'rgba(232,242,234,0)'); g.addColorStop(1, 'rgba(232,242,234,.6)'); c.fillStyle = g; c.fillRect(PX0, 380, PSPAN(), 200);
  layer(9, 9, '#2f5440', 12, 18, 1);
}
function paintSnow(c) {
  let g = c.createLinearGradient(0, 0, 0, 620); g.addColorStop(0, '#0d131e'); g.addColorStop(.6, '#243149'); g.addColorStop(1, '#4b5b76'); c.fillStyle = g; c.fillRect(PX0, 0, PSPAN(), H);
  const r = seeded(21); c.fillStyle = '#f0f3fa'; for (let i = 0; i < PN(90); i++) { c.globalAlpha = .25 + r() * .7; c.fillRect(PX0 + r() * PSPAN(), r() * 330, 1.6, 1.6); } c.globalAlpha = 1;
  g = c.createRadialGradient(250, 150, 0, 250, 150, 130); g.addColorStop(0, 'rgba(240,244,255,.9)'); g.addColorStop(.3, 'rgba(220,230,255,.3)'); g.addColorStop(1, 'rgba(220,230,255,0)'); c.fillStyle = g; c.fillRect(100, 0, 320, 300);
  c.fillStyle = '#f2f4fa'; c.beginPath(); c.arc(250, 150, 42, 0, 7); c.fill();
  ridge(c, seeded(27), 470, 80, '#34415c', 70);
  const roof = (cx, y, w, h) => {
    const shape = (d) => { c.beginPath(); c.moveTo(cx - w / 2 - 40 + d, y + h - d * .6); c.quadraticCurveTo(cx - w * .3, y + h * .55, cx - w * .18, y + d * .6); c.lineTo(cx + w * .18, y + d * .6); c.quadraticCurveTo(cx + w * .3, y + h * .55, cx + w / 2 + 40 - d, y + h - d * .6); c.closePath(); c.fill(); };
    c.fillStyle = '#dfe6f2'; shape(0); c.fillStyle = '#121822'; shape(9);
  };
  c.fillStyle = '#121822'; c.fillRect(800, 330, 320, 280); roof(960, 248, 380, 92); c.fillStyle = '#121822'; c.fillRect(845, 218, 230, 44); roof(960, 168, 260, 72);
  c.fillStyle = 'rgba(255,190,120,.85)'; for (const x of [848, 918, 988, 1058]) c.fillRect(x, 420, 26, 52);
  g = c.createRadialGradient(960, 450, 0, 960, 450, 220); g.addColorStop(0, 'rgba(255,190,120,.18)'); g.addColorStop(1, 'rgba(255,190,120,0)'); c.fillStyle = g; c.fillRect(740, 250, 440, 380);
  const pine = (x, y, s) => { c.fillStyle = '#0c121b'; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(x, y - s * (1 - i * .2)); c.lineTo(x - s * (.22 + i * .1), y - s * (.5 - i * .16)); c.lineTo(x + s * (.22 + i * .1), y - s * (.5 - i * .16)); c.fill(); } c.fillRect(x - 4, y - s * .2, 8, s * .2);
    c.fillStyle = 'rgba(223,230,242,.75)'; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(x, y - s * (1 - i * .2)); c.lineTo(x - s * (.1 + i * .05), y - s * (.82 - i * .18)); c.lineTo(x + s * (.1 + i * .05), y - s * (.82 - i * .18)); c.fill(); } };
  pine(110, 610, 250); pine(215, 610, 180); pine(690, 610, 150);
  if (PX0 < 0) { pine(-120, 610, 210); pine(-30, 610, 140); }
  if (PX1 > W) { pine(1330, 610, 220); pine(1450, 610, 160); pine(1640, 610, 240); }
}
function lantern(c, x, y, s = 1, glow = true) {
  if (glow) { const g = c.createRadialGradient(x, y, 0, x, y, 60 * s); g.addColorStop(0, 'rgba(255,150,80,.45)'); g.addColorStop(1, 'rgba(255,120,60,0)'); c.fillStyle = g; c.fillRect(x - 60 * s, y - 60 * s, 120 * s, 120 * s); }
  c.strokeStyle = '#2a1410'; c.lineWidth = 1.5 * s; line(c, [x, y - 26 * s], [x, y - 16 * s]);
  c.fillStyle = '#d8352a'; c.beginPath(); c.ellipse(x, y, 15 * s, 17 * s, 0, 0, 7); c.fill();
  c.fillStyle = 'rgba(255,200,120,.55)'; c.beginPath(); c.ellipse(x - 4 * s, y - 3 * s, 5 * s, 10 * s, 0, 0, 7); c.fill();
  c.fillStyle = '#e8b04a'; c.fillRect(x - 8 * s, y - 19 * s, 16 * s, 4 * s); c.fillRect(x - 8 * s, y + 15 * s, 16 * s, 4 * s);
  c.strokeStyle = '#e8b04a'; c.lineWidth = 1.5 * s; line(c, [x, y + 19 * s], [x, y + 30 * s]);
}
function paintLantern(c) {
  let g = c.createLinearGradient(0, 0, 0, 620); g.addColorStop(0, '#0b0a1a'); g.addColorStop(.55, '#2a1530'); g.addColorStop(1, '#5a2430'); c.fillStyle = g; c.fillRect(PX0, 0, PSPAN(), H);
  let r = seeded(31); c.fillStyle = '#f5e9d0'; for (let i = 0; i < PN(70); i++) { c.globalAlpha = .2 + r() * .6; c.fillRect(PX0 + r() * PSPAN(), r() * 240, 1.5, 1.5); } c.globalAlpha = 1;
  const houses = (y0, col, seed, hmin, hmax, win) => {
    const q = seeded(seed); let x = PX0 - 30;
    while (x < PX1 + 40) {
      const w = 90 + q() * 130, h = hmin + q() * (hmax - hmin);
      c.fillStyle = col; c.fillRect(x, y0 - h, w, h + 300);
      c.beginPath(); c.moveTo(x - 18, y0 - h + 6); c.quadraticCurveTo(x + w * .2, y0 - h - 4, x + w / 2, y0 - h - 22); c.quadraticCurveTo(x + w * .8, y0 - h - 4, x + w + 18, y0 - h + 6); c.closePath(); c.fill();
      for (let i = 0; i < 6; i++) if (q() < .55) { c.fillStyle = win(q()); c.fillRect(x + 10 + q() * (w - 30), y0 - h + 14 + q() * (h - 30), 14, 18); }
      x += w + 8;
    }
  };
  houses(430, '#1c1226', 41, 70, 160, v => `rgba(255,${170 + v * 60 | 0},90,${.35 + v * .35})`);
  houses(520, '#120b17', 43, 60, 150, v => `rgba(255,${150 + v * 70 | 0},80,${.5 + v * .4})`);
  for (const [y0, sag, n] of [[150, 70, 8], [250, 56, 10]]) {
    const a = PX0 - 20, b = PX1 + 20, N = PN(n);
    c.strokeStyle = '#3a1c18'; c.lineWidth = 2; c.beginPath(); c.moveTo(a, y0); c.quadraticCurveTo((a + b) / 2, y0 + sag * 2, b, y0); c.stroke();
    for (let i = 0; i < N; i++) { const u = (i + .5) / N, x = lerp(a, b, u), y = (1 - u) * (1 - u) * y0 + 2 * u * (1 - u) * (y0 + sag * 2) + u * u * y0; lantern(c, x, y + 28, y0 < 200 ? .9 : 1.1); }
  }
}
function paintDesert(c) {
  let g = c.createLinearGradient(0, 0, 0, 620); g.addColorStop(0, '#86b0d3'); g.addColorStop(.5, '#e7d6ae'); g.addColorStop(1, '#f0c688'); c.fillStyle = g; c.fillRect(PX0, 0, PSPAN(), H);
  g = c.createRadialGradient(330, 130, 0, 330, 130, 220); g.addColorStop(0, 'rgba(255,252,236,.95)'); g.addColorStop(.25, 'rgba(255,244,210,.5)'); g.addColorStop(1, 'rgba(255,240,200,0)'); c.fillStyle = g; c.fillRect(100, 0, 460, 360);
  c.fillStyle = '#fffbea'; c.beginPath(); c.arc(330, 130, 38, 0, 7); c.fill();
  c.fillStyle = '#c9a477'; c.beginPath(); c.moveTo(780, 420); c.lineTo(820, 330); c.lineTo(980, 322); c.lineTo(1010, 420); c.fill();
  c.beginPath(); c.moveTo(1040, 420); c.lineTo(1066, 352); c.lineTo(1170, 348); c.lineTo(1196, 420); c.fill();
  if (PX0 < 0) { c.beginPath(); c.moveTo(-300, 420); c.lineTo(-262, 360); c.lineTo(-150, 356); c.lineTo(-118, 420); c.fill(); }
  if (PX1 > W) { c.beginPath(); c.moveTo(1380, 420); c.lineTo(1420, 318); c.lineTo(1600, 312); c.lineTo(1636, 420); c.fill(); }
  ridge(c, seeded(61), 440, 60, '#e2b77a', 90); ridge(c, seeded(63), 490, 46, '#d39e5e', 70);
  c.fillStyle = '#8d6238';
  for (const [x, h, br] of [[760, 200, 18], [850, 150, -12], [1120, 230, 10]]) { c.beginPath(); c.moveTo(x - 22, 600); c.lineTo(x - 22, 600 - h); c.lineTo(x, 600 - h - br); c.lineTo(x + 22, 600 - h + 8); c.lineTo(x + 22, 600); c.fill(); c.fillRect(x - 30, 600 - h + 4, 60, 10); }
  c.lineWidth = 34; c.strokeStyle = '#8d6238'; c.beginPath(); c.arc(985, 470, 90, Math.PI * 1.08, Math.PI * 1.62); c.stroke();
  c.strokeStyle = '#5a4028'; c.lineCap = 'round';
  const br = (x, y, a, l, w) => { if (l < 10) return; const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l; c.lineWidth = w; line(c, [x, y], [x2, y2]); br(x2, y2, a - .45, l * .7, w * .65); br(x2, y2, a + .38, l * .62, w * .6); };
  br(170, 600, -1.62, 90, 12); if (PX1 > W) br(1460, 600, -1.5, 72, 10);
}
const PAINT = { STG_01: paintBridge, STG_02: paintRain, STG_03: paintBamboo, STG_04: paintSnow, STG_05: paintLantern, STG_06: paintDesert };
/* 地面层：画在世界坐标里，跟着角色一起移动；透视线的消失点跟着镜头走 */
const FLOOR = {
  STG_01: { g: ['#2a1714', '#0f0908'], top: '#6a3326', th: 3, ln: 'rgba(239,233,223,.06)', sp: [110, 260], hl: [640, 685] },
  STG_02: { g: ['#26302f', '#0b0f0f'], top: 'rgba(225,240,235,.25)', th: 2, ln: 'rgba(225,240,235,.07)', sp: [120, 280], deco: 'puddle' },
  STG_03: { g: ['#3d4c36', '#192117'], top: '#62765a', th: 3, deco: 'leaf' },
  STG_04: { g: ['#c4cfdf', '#76839a'], top: 'rgba(255,255,255,.6)', th: 3, ln: 'rgba(40,52,74,.12)', sp: [120, 280] },
  STG_05: { g: ['#3a1c22', '#140a0d'], top: '#7a3a34', th: 3, ln: 'rgba(239,233,223,.06)', sp: [120, 270], hl: [645, 690], deco: 'glow' },
  STG_06: { g: ['#c98f52', '#7d5129'], top: '#e6b27a', th: 3, deco: 'crack' },
};
/* v6.0：地面按纵深铺——zy 是最外侧脚底的高度（CFG.Z_Y1），地面画到 zy + 60，再往下由 drawStage 补一块压暗的底色 */
const FL_Y = 600, flHOf = zy => Math.max(290, Math.round(zy) - FL_Y + 60);
function paintFloor(c, id, x0, x1, zy = CFG.Z_Y1) {
  const F = FLOOR[id] || FLOOR.STG_01, span = x1 - x0, n = k => Math.round(k * span / W), r = seeded(id.charCodeAt(5) * 977 + 13), fh = flHOf(zy);
  const g = c.createLinearGradient(0, FL_Y, 0, H); g.addColorStop(0, F.g[0]); g.addColorStop(1, F.g[1]); c.fillStyle = g; c.fillRect(x0, FL_Y, span, fh);
  const fe = zy + 32, yk = Math.max(1, (zy - 612) / 100), m = k => Math.round(n(k) * yk); c.fillStyle = 'rgba(10,8,7,.35)'; c.fillRect(x0, fe, span, FL_Y + fh - fe);   // 最外侧再往外压暗；花纹铺满整个纵深
  c.fillStyle = F.top; c.fillRect(x0, FL_Y, span, F.th);
  if (F.deco === 'leaf') { c.fillStyle = 'rgba(200,205,130,.35)'; for (let i = 0; i < m(70); i++) { c.beginPath(); c.ellipse(x0 + r() * span, 612 + r() * 100 * yk, 7, 2.2, r() * 3, 0, 7); c.fill(); } }
  else if (F.deco === 'glow') { for (let i = 0; i < n(14); i++) { c.fillStyle = `rgba(255,120,80,${.06 + r() * .08})`; c.fillRect(x0 + r() * span, 606, 10 + r() * 14, 40 + r() * 60); } }
  else if (F.deco === 'puddle') { for (let i = 0; i < m(9); i++) { c.fillStyle = `rgba(225,240,235,${.03 + r() * .04})`; c.beginPath(); c.ellipse(x0 + r() * span, 632 + r() * 76 * yk, 40 + r() * 70, 4 + r() * 5, 0, 0, 7); c.fill(); } }
  else if (F.deco === 'crack') {
    c.strokeStyle = 'rgba(80,50,25,.35)'; c.lineWidth = 2;
    for (let i = 0; i < m(16); i++) { let x = x0 + r() * span, y = 612 + r() * 96 * yk; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 4; k++) { x += 10 + r() * 14; y += (r() - .5) * 12; c.lineTo(x, y); } c.stroke(); }
    c.fillStyle = 'rgba(90,60,30,.5)'; for (let i = 0; i < m(40); i++) { c.beginPath(); c.ellipse(x0 + r() * span, 614 + r() * 100 * yk, 3 + r() * 5, 2 + r() * 2, 0, 0, 7); c.fill(); }
  }
}
function floorLines(c, id, vx, x0, x1, y1, o, zy = CFG.Z_Y1) {
  const F = FLOOR[id] || FLOOR.STG_01; if (!F.ln) return;
  const [s0, s1] = F.sp, k = s1 / s0, t = (y1 - 603) / (H - 603), hk = (zy - FL_Y) / 90;   // 横线原本按纵深 90 像素放，跟着纵深拉开
  c.strokeStyle = F.ln; c.lineWidth = 2; c.beginPath();
  for (let xt = o + Math.ceil((x0 - o) / s0) * s0; xt <= x1; xt += s0) { const xb = vx + (xt - vx) * k; c.moveTo(xt, 603); c.lineTo(xt + (xb - xt) * t, y1); }
  for (const y of F.hl || []) { const yy = FL_Y + (y - FL_Y) * hk; c.moveTo(x0, yy); c.lineTo(x1, yy); }
  c.stroke();
}
function stageBG(id) {
  const BW = Math.ceil(W + Math.max(0, CFG.STAGE_W - W) * CFG.PARALLAX) + 80, zy = CFG.Z_Y1, flH = flHOf(zy), key = `${id}|${BW}|${CFG.STAGE_W}|${zy}|${renderScale}`;
  if (BGC.has(key)) return BGC.get(key);
  const ox = (BW - W) / 2, b = document.createElement('canvas'); b.width = Math.ceil(BW * renderScale); b.height = H * renderScale;
  let c = b.getContext('2d'); c.scale(renderScale, renderScale); c.translate(ox, 0); PX0 = -ox; PX1 = W + ox; (PAINT[id] || paintBridge)(c); PX0 = 0; PX1 = W;
  const FD = Math.min(renderScale, 2), flW = CFG.STAGE_W + 160, f = document.createElement('canvas'); f.width = Math.ceil(flW * FD); f.height = Math.ceil(flH * FD);
  c = f.getContext('2d'); c.scale(FD, FD); c.translate(80, -FL_Y); paintFloor(c, id, -80, CFG.STAGE_W + 80, zy);
  const F = FLOOR[id] || FLOOR.STG_01, o = { key, bg: b, fl: f, BW, ox, flW, flH, zy, flEnd: F.g[1] }; BGC.set(key, o); if (BGC.size > 2) BGC.delete(BGC.keys().next().value); return o;   // 只留两份（当前对局 + 菜单演示）：大决斗场的背景图在高分屏上一张就几十 MB
}
function stageThumb(id) {   // 选关缩略图：只画 1280 宽的主构图
  if (THUMB[id]) return THUMB[id];
  const b = document.createElement('canvas'); b.width = 384; b.height = 216; const c = b.getContext('2d'); c.scale(384 / W, 216 / H);
  PX0 = 0; PX1 = W; (PAINT[id] || paintBridge)(c); paintFloor(c, id, 0, W, 690); floorLines(c, id, W / 2, 0, W, H, W / 2, 690);   // 缩略图按原来的纵深画
  return (THUMB[id] = b);
}
const FW = [];
let fireworkClock = 140;
const SAND = Array.from({ length: 90 }, () => ({ x: rand(0, W), y: rand(260, 700), v: rand(4, 10), l: rand(10, 40) }));
const AMB = Array.from({ length: 40 }, () => ({ x: rand(0, W), y: rand(0, H), v: rand(.3, 1.2), ph: rand(0, 6), sz: rand(1, 3) }));
const RAIN = Array.from({ length: 150 }, () => ({ x: rand(0, W + 200), y: rand(0, H), l: rand(14, 30), v: rand(14, 22) }));
const LEAF = Array.from({ length: 34 }, () => ({ x: rand(0, W), y: rand(-H, H), v: rand(.6, 1.6), ph: rand(0, 6), r: rand(0, 6), sz: rand(5, 10) }));
const SNOW = Array.from({ length: 130 }, () => ({ x: rand(0, W), y: rand(0, H), v: rand(.6, 2), ph: rand(0, 6), sz: rand(1.2, 3.4) }));
function drawStage(c, motion) {
  const S = stageBG(G.stage), t = G.camT, mid = CFG.STAGE_W / 2;
  const bx = t.cx - S.BW / 2 - (t.cx - mid) * CFG.PARALLAX;   // 远景视差：镜头横移时远景只跟着挪一部分
  if (t.z < .999) {   // v4.0 镜头拉远：把背景四边拉伸补满
    const bw = S.bg.width, bh = S.bg.height;
    c.drawImage(S.bg, 0, 0, bw, 4, bx, -460, S.BW, 460); c.drawImage(S.bg, 0, 0, 4, bh, bx - 700, 0, 700, H); c.drawImage(S.bg, bw - 4, 0, 4, bh, bx + S.BW, 0, 700, H);
  }
  c.drawImage(S.bg, bx, 0, S.BW, H);
  if (G.stage === 'STG_01' && CFG.GRAPHICS !== 'low') {
    c.save(); c.translate(bx + S.ox, 0); c.strokeStyle = '#1a0d0b'; c.lineWidth = 3;
    for (const [ax, ph] of [[506, 0], [770, 2]]) {
      const sw = Math.sin(G.frame * .02 + ph) * .1;
      for (let i = 0; i < 11; i++) { const x = ax + Math.sin(sw) * i * 14, y = 398 + Math.cos(sw) * i * 14; c.beginPath(); c.ellipse(x, y, i % 2 ? 2.5 : 5, 8, sw, 0, 7); c.stroke(); }
    }
    c.restore();
  }
  c.drawImage(S.fl, -80, FL_Y, S.flW, S.flH);
  const fb = FL_Y + S.flH - 1; c.fillStyle = S.flEnd; c.fillRect(-80, fb, S.flW, 600); c.fillStyle = 'rgba(10,8,7,.35)'; c.fillRect(-80, fb, S.flW, 600);   // v6.0：镜头上抬时地面以下也铺满
  const hw = W / (2 * t.z) + 40; floorLines(c, G.stage, t.cx, t.cx - hw, t.cx + hw, FL_Y + S.flH, mid, S.zy);
  if (CFG.GRAPHICS === 'low') return;
  c.save(); if (t.z < 1) { c.translate(t.cx - W / (2 * t.z), t.fy - (t.fy - t.ly) / t.z); c.scale(1 / t.z, 1 / t.z); } else c.translate(t.cx - W / 2, 0);   // 天气粒子贴着镜头画，任何位置都铺满画面
  if (G.stage === 'STG_02') {
    c.strokeStyle = 'rgba(220,235,230,.32)'; c.lineWidth = 1.5; c.beginPath();
    for (const r of RAIN) { r.y += r.v * .5 * motion; r.x -= r.v * .12 * motion; if (r.y > 640) { r.y = rand(-60, 0); r.x = rand(0, W + 200); } c.moveTo(r.x, r.y); c.lineTo(r.x + r.l * .25, r.y - r.l); }
    c.stroke();
  } else if (G.stage === 'STG_03') {
    for (const l of LEAF) {
      l.y += l.v * motion; l.x += (Math.sin(G.frame * .03 + l.ph) * 1.2 - .3) * motion; l.r += .04 * motion; if (l.y > 640) { l.y = rand(-80, -10); l.x = rand(0, W + 100); }
      c.save(); c.translate(l.x, l.y); c.rotate(l.r); c.fillStyle = 'rgba(176,196,110,.75)'; c.beginPath(); c.ellipse(0, 0, l.sz, l.sz * .28, 0, 0, 7); c.fill(); c.restore();
    }
  } else if (G.stage === 'STG_05') {
    fireworkClock += motion;
    if (fireworkClock >= 140) {
      fireworkClock %= 140;
      const x = rand(180, 1100), y = rand(70, 230), col = pick(['#ffd36e', '#ff7a5c', '#8fe6dc', '#e6a8ff', '#fff3c4']);
      for (let i = 0; i < 46; i++) { const an = i / 46 * Math.PI * 2, v = rand(2.2, 3.4); FW.push({ x, y, vx: Math.cos(an) * v, vy: Math.sin(an) * v, life: 60, col }); }
    }
    for (const q of FW) { q.x += q.vx * motion; q.y += q.vy * motion; q.vy += .04 * motion; q.vx *= .98 ** motion; q.life -= motion; c.globalAlpha = Math.max(0, q.life / 60); c.fillStyle = q.col; c.fillRect(q.x, q.y, 2.5, 2.5); }
    c.globalAlpha = 1; for (let i = FW.length - 1; i >= 0; i--) if (FW[i].life <= 0) FW.splice(i, 1);
    for (const e of AMB) { e.y -= e.v * .6 * motion; e.x += Math.sin(G.frame * .02 + e.ph) * .5 * motion; if (e.y < 0) { e.y = H; e.x = rand(0, W); } c.fillStyle = `rgba(255,190,110,${.3 + .3 * Math.sin(G.frame * .1 + e.ph)})`; c.fillRect(e.x, e.y, e.sz, e.sz); }
  } else if (G.stage === 'STG_06') {
    c.strokeStyle = 'rgba(255,236,200,.35)'; c.lineWidth = 2; c.beginPath();
    for (let y = 430; y < 600; y += 22) { c.moveTo(0, y); for (let x = 0; x <= W; x += 40) c.lineTo(x, y + Math.sin(x * .02 + G.frame * .06 + y) * 2.5); }
    c.stroke();
    c.strokeStyle = 'rgba(214,168,108,.55)'; c.lineWidth = 2; c.beginPath();
    for (const s of SAND) { s.x += s.v * motion; if (s.x > W + 40) { s.x = -40; s.y = rand(260, 700); } c.moveTo(s.x, s.y); c.lineTo(s.x - s.l, s.y + 1); }
    c.stroke();
  } else if (G.stage === 'STG_04') {
    c.fillStyle = 'rgba(244,247,255,.85)';
    for (const s of SNOW) { s.y += s.v * motion; s.x += Math.sin(G.frame * .02 + s.ph) * .6 * motion; if (s.y > 660) { s.y = rand(-40, 0); s.x = rand(0, W); } c.beginPath(); c.arc(s.x, s.y, s.sz, 0, 7); c.fill(); }
  } else {
    for (const e of AMB) { e.y -= e.v * motion; e.x += Math.sin(G.frame * .02 + e.ph) * .4 * motion; if (e.y < 0) { e.y = H; e.x = rand(0, W); } c.fillStyle = `rgba(255,${150 + e.sz * 30},90,${.35 + .3 * Math.sin(G.frame * .1 + e.ph)})`; c.fillRect(e.x, e.y, e.sz, e.sz); }
  }
  c.restore();
}
function line(c, a, b) { c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
const rgbp = hex => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},`; };
