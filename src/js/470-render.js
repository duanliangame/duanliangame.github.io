/* 场景调光与打击取景，使用已结算的状态，只在绘制时运行。 */
const DUEL_LIGHT = {
  STG_01: ['#f4a963', '#6b2835', '#1e0e1b'],
  STG_02: ['#83b9b3', '#35546c', '#0c1725'],
  STG_03: ['#c0d78b', '#466e60', '#12251d'],
  STG_04: ['#b8d8ff', '#535b99', '#141a2e'],
  STG_05: ['#ffc17f', '#7e436f', '#251229'],
  STG_06: ['#ffd798', '#a86b55', '#392330'],
};
const duelGradeCache = new Map();
function duelGrade(stage) {
  if (duelGradeCache.has(stage)) return duelGradeCache.get(stage);
  const [light, haze, ink] = DUEL_LIGHT[stage] || DUEL_LIGHT.STG_01;
  const sheet = document.createElement('canvas'); sheet.width = 384; sheet.height = 216;
  const c = sheet.getContext('2d');
  const horizon = c.createLinearGradient(0, 0, 0, 216);
  horizon.addColorStop(0, ink + '67');
  horizon.addColorStop(.40, haze + '25');
  horizon.addColorStop(.60, haze + '0e');
  horizon.addColorStop(.77, ink + '25');
  horizon.addColorStop(1, ink + 'a8');
  c.fillStyle = horizon; c.fillRect(0, 0, 384, 216);
  const focus = c.createRadialGradient(198, 116, 64, 198, 116, 229);
  focus.addColorStop(0, light + '0a');
  focus.addColorStop(.55, ink + '03');
  focus.addColorStop(1, ink + '99');
  c.fillStyle = focus; c.fillRect(0, 0, 384, 216);
  duelGradeCache.set(stage, sheet);
  return sheet;
}
function drawDuelLighting(c) {
  const [light, haze, ink] = DUEL_LIGHT[G.stage] || DUEL_LIGHT.STG_01;
  c.save();
  c.setTransform(renderScale, 0, 0, renderScale, 0, 0);
  c.drawImage(duelGrade(G.stage), 0, 0, W, H);
  c.restore();
  for (const f of G.f) {
    const ground = gy(f.z), z = zs(f.z), height = Math.max(0, ground - f.y);
    const spread = Math.max(.46, 1 - height / 580) * z;
    const charge = f.state === 'ST_STANCE' || f.state === 'ST_GUARD';
    c.save(); c.translate(f.x, ground + 2); c.scale(spread, z);
    c.fillStyle = ink + '86';
    c.beginPath(); c.ellipse(0, 1, 70, 13, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = haze + 'a0'; c.lineWidth = 1.5;
    c.beginPath(); c.ellipse(0, 1, 77, 16, 0, .24, 2.89); c.stroke();
    if (!G.demo && height < 40 && f.state !== 'ST_KO') {
      c.strokeStyle = charge ? light : rgbp(f.col) + '.80)';
      c.lineWidth = charge ? 2.7 : 1.9;
      c.beginPath(); c.ellipse(0, 1, 59, 10, 0, .55, 2.59); c.stroke();
      for (const s of [-1, 1]) line(c, [s * 52, 6], [s * 66, 6]);
    }
    c.restore();
  }
}
function drawDuelImpact(c, f) {
  if (G.cine || !f.flash || G.hitstop <= 1 || !['ST_CHAINED', 'ST_STAGGER', 'ST_CRUSH', 'ST_KNOCKDOWN'].includes(f.state)) return;
  const a = f.chainedBy || G.f[1 - f.idx];
  if (!a) return;
  const m = a.move, emphatic = !!(m?.jn || m?.slot === 'H' || m?.slot === 'AH' || G.hitstop > 7);
  const scale = f.ch.scale, r = emphatic ? 68 : 37, alpha = clamp(f.flash / 5, .24, 1);
  c.save();
  c.translate(f.x - a.face * 14 * scale, f.y - clamp(m?.hbY || 107, 64, 148) * scale);
  c.scale(a.face * scale, scale);
  c.rotate(emphatic ? -.31 : -.13);
  c.globalAlpha *= alpha * (REDUCED ? .55 : .88);
  c.beginPath(); c.moveTo(-r * 1.32, 7); c.lineTo(-r * .23, -1); c.lineTo(-r * .10, -r * .54);
  c.lineTo(r * .10, -r * .14); c.lineTo(r, -6); c.lineTo(r * .25, 5);
  c.lineTo(r * .11, r * .46); c.lineTo(-r * .16, 9); c.closePath();
  c.fillStyle = '#fff4d9'; c.fill(); c.lineWidth = 2.3; c.strokeStyle = a.col; c.stroke();
  c.globalAlpha *= .69;
  c.strokeStyle = a.col; c.lineWidth = emphatic ? 3 : 2;
  c.beginPath(); c.ellipse(0, 0, r * 1.28, r * .49, -.2, .18, 2.96); c.stroke();
  if (emphatic && !REDUCED && CFG.GRAPHICS !== 'low') {
    c.strokeStyle = '#fff1d0b8'; c.lineWidth = 1.3;
    for (let i = 0; i < 5; i++) {
      const angle = -.85 + i * .38, dx = Math.cos(angle), dy = Math.sin(angle);
      line(c, [dx * r * .88, dy * r * .53], [dx * r * (1.24 + .16 * (i % 2)), dy * r * .81]);
    }
  }
  c.restore();
}

const CAM_HUD = 118;   // 顶上血条、势条占的高度（逻辑像素）
function camSpanV() {   // 两人（和傀儡）站在地上时，从最靠里那人的头顶到最靠外那人脚下（含影子）的世界高度
  let top = 1e9, bot = -1e9;
  for (const f of G.f) for (const b of pupAlive(f) ? [f, f.pup] : [f]) { const g = gy(b.z); top = Math.min(top, g - 250 * zs(b.z)); bot = Math.max(bot, g + 28); }
  return [top, bot];
}
function render(motion = 1) {
  const c = ctx; c.setTransform(renderScale, 0, 0, renderScale, 0, 0);
  c.save();
  if (G.shake) c.translate(rand(-1, 1) * G.shake, rand(-1, 1) * G.shake);
  let tz = 1, tx = CFG.STAGE_W / 2;
  if (G.f.length === 2 && !G.demo) { const A = G.f[0], B = G.f[1], ch = A.chain || B.chain; tx = (A.x + B.x) / 2;
    let span = Math.abs(A.x - B.x), zo = G.arenaZoom ? clamp(W / (span + 560), CFG.ZOOM_MIN, 1) : 1;
    if (G.f.some(pupAlive)) {   // 傀儡也要框进画面
      const xs = [A.x, B.x, ...G.f.filter(pupAlive).map(f => f.pup.x)], lo = Math.min(...xs), hi = Math.max(...xs);
      tx = (lo + hi) / 2; span = hi - lo; zo = G.arenaZoom ? clamp(W / (span + 420), CFG.ZOOM_MIN, 1) : clamp(W / (span + 220), .78, 1);
    }
    tz = zo;
    if (CFG.CAMERA) { tz = zo + (ch ? .05 + ch.lv * .025 : 0) + Math.min(.04, G.hitstop * .004); if (G.rs === 'RS_KO' && G.koFx && G.rsT < 110) { tz = 1.3; tx = G.koFx.x; } }
    if (!(G.rs === 'RS_KO' && G.koFx && G.rsT < 110)) { const [top, bot] = camSpanV(); tz = Math.min(tz, Math.max(CFG.ZOOM_MIN, (H - CAM_HUD) / (bot - top))); } }   // v6.0：一前一后站开时拉远，靠里那人的头不钻进血条
  if (G.cine && CFG.CAMERA) { tz = 1.22; tx = G.cine.x; }
  G.cam.z += (tz - G.cam.z) * (1 - .92 ** motion);
  G.cam.x += (tx - G.cam.x) * (1 - .86 ** motion);
  const zf = G.f.length === 2 && !G.demo ? Math.max(0, (camSpanV()[1] - H * .62) * G.cam.z + H * .62 - H) : 0;   // v5.9 起：有人站到外侧时镜头往上抬，脚不出画（v6.0 两种擂台都这样）
  G.cam.ly += ((G.demo || G.f.length < 2 ? 0 : Math.max(G.liftT, zf)) - G.cam.ly) * (1 - .85 ** motion);
  const z = G.cam.z, half = W / (2 * z), cx = clamp(G.cam.x, half, Math.max(half, CFG.STAGE_W - half)), fy = H * .62, ly = G.cam.ly + yanCinemaLift(G.cine);
  G.camT = { cx, z, fy, ly };
  c.translate(W / 2, fy - ly); c.scale(z, z); c.translate(-cx, -fy);
  drawStage(c, motion); drawDuelLighting(c); drawZones(c); drawBounds(c); drawDim(c); njCineBack(c);
  if (G.f.length) {
    for (const f of G.f) { drawShadow(c, f); if (f.pup) drawShadow(c, f.pup); }
    for (const a of G.f) if (a.chain) drawChainLinks(c, a);
    drawThreads(c);
    const L = [];
    for (const e of G.ents) L.push([e.under ? -1e3 : (e.z ?? CFG.Z_MAX / 2), 1, () => drawEnt(c, e)]);
    for (const p of G.pillars || []) L.push([p.z, 1.5, () => drawPillar(c, p)]);
    for (const it of G.items || []) L.push([it.z, .5, () => drawItem(c, it)]);
    for (const f of G.f) L.push([f.z, 2 + (f.state === 'ST_ATTACK' ? 1 : 0) - (f.chainedBy ? 1 : 0), () => drawFighterAt(c, f)]);
    for (const f of G.f) if (f.pup) L.push([f.pup.z, 1.8 + (f.pup.state === 'attack' ? 1 : 0), () => drawPuppet(c, f)]);
    for (const f of G.f) if (f.mark) L.push([f.mark.z, .8, () => drawMarkShadow(c, f)]);
    L.sort((p, q) => p[0] - q[0] || p[1] - q[1]); for (const it of L) it[2]();
    drawMarks(c); njFront(c); drawParts(c); njCineFront(c);
    if (!G.cine) {
      for (const f of G.f) drawDuelImpact(c, f);
      drawPops(c, true);
    }
  }
  c.restore();
  if (G.f.length && !G.demo) { if (!G.cine) drawHUD(c); lsHUD(c); touchDim(); }
  drawEquippedCine(c); njCineScreen(c); drawCutin(c); if (!G.cine) drawPops(c, false); drawBanner(c); drawPaper(c);
  if (G.flash > 0) { c.fillStyle = `rgba(255,250,240,${G.flash})`; c.fillRect(0, 0, W, H); }
  if (G.demo) { c.fillStyle = 'rgba(10,8,7,.25)'; c.fillRect(0, 0, W, H); }
}
const PAPER = (() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'), id = g.createImageData(256, 256);
  for (let i = 0; i < id.data.length; i += 4) { const v = 205 + Math.random() * 50; id.data[i] = v; id.data[i + 1] = v * .975; id.data[i + 2] = v * .92; id.data[i + 3] = 255; }
  g.putImageData(id, 0, 0); g.strokeStyle = 'rgba(90,70,45,.16)';
  for (let i = 0; i < 90; i++) { g.lineWidth = .4 + Math.random(); const x = Math.random() * 256, y = Math.random() * 256, a = Math.random() * 6.3, l = 8 + Math.random() * 22; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l / 2 + 3, y + Math.sin(a) * l / 2 - 3, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  return cv;
})();
let PAPER_PAT = null;
function drawPaper(c) {
  if (!CFG.SKETCH || CFG.GRAPHICS === 'low' || (CFG.GRAPHICS === 'auto' && TOUCH)) return;
  if (!PAPER_PAT) PAPER_PAT = c.createPattern(PAPER, 'repeat');
  c.save(); c.globalCompositeOperation = 'multiply'; c.globalAlpha = .24; c.fillStyle = PAPER_PAT; c.fillRect(0, 0, W, H); c.restore();
}
if (window.Capacitor || matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches) $('#dlTitle').remove();
