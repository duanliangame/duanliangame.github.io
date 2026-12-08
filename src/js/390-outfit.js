/* 普通外观的衣摆和护具跟着骨架走，高低画质共用轮廓。 */
const DUEL_GARMENT = {
  CH_JIN: [21, 0], CH_LAN: [37, 0], CH_YUE: [31, 3], CH_YING: [25, 0], CH_LING: [39, 0], CH_SHUANG: [42, 0],
  CH_LEI: [27, 2], CH_SUN: [23, 0], CH_PAN: [30, 3], CH_XIAN: [43, 0], CH_KUI: [35, 0], CH_YAN: [44, 0], CH_FU: [33, 2], CH_ZHUAN: [46, 0],
};
function drawDuelGarment(c, f, k) {
  const spec = DUEL_GARMENT[f.ch.id];
  if (!spec || f.flash > 0) return;
  const [hem, plates] = spec, s = k.s, width = f.ch.build * .44;
  const dark = f.alt ? f.ch.altDark : f.ch.dark;
  const swing = Math.sin((f.walkPh || 0) * .9) * (f.state === 'ST_WALK' ? 3.2 : 1.8) - clamp((f.vx || 0) * f.face, -6, 6);
  c.save(); c.translate(k.hip[0], k.hip[1]); c.scale(s, s);
  c.beginPath(); c.moveTo(-width - 4, -17); c.lineTo(width + 4, -16);
  c.lineTo(width * .87 + swing, hem * .82); c.lineTo(3 + swing, hem * .65);
  c.lineTo(-10 + swing, hem); c.lineTo(-width - 7 + swing, hem * .82); c.closePath();
  c.fillStyle = dark; c.fill(); c.strokeStyle = '#130f13'; c.lineWidth = 2.3; c.stroke();
  c.strokeStyle = rgbp(f.ch.sash) + '.65)'; c.lineWidth = 1.7;
  line(c, [-width + 2, 0], [-width - 1 + swing, hem * .74]);
  line(c, [width - 3, -1], [width * .68 + swing, hem * .68]);
  if (CFG.GRAPHICS !== 'low') {
    c.strokeStyle = rgbp(f.col) + '.77)'; c.lineWidth = 1.3;
    line(c, [-3, 1], [-9 + swing, hem * .68]);
    line(c, [5, -4], [7 + swing, hem * .56]);
    for (let i = 0; i < plates; i++) {
      const y = -13 + i * 7, shift = i * swing / 5;
      c.fillStyle = rgbp(f.col) + '.70)'; c.fillRect(-width + shift, y, width * 2, 4);
      c.fillStyle = f.ch.sash; c.fillRect(-width + 2 + shift, y + 1, 2, 2);
    }
  }
  c.restore();
}
function hr32(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 10007) / 10007; }; }
