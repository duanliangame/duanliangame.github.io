/* 自动画质：对战中实际帧间隔持续比目标慢三成以上（约 2 秒），分辨率降一档；换画质设置时复位 */
let dynEMA = 0, dynSlow = 0;
function dynRes(dt, period) {
  if (CFG.GRAPHICS !== 'auto' || document.hidden) { dynSlow = 0; return; }
  dynEMA = dynEMA ? dynEMA * .94 + dt * .06 : dt;
  if (dynEMA > period * 1.3 && renderDyn > .56) { if (++dynSlow > 120) { renderDyn = Math.max(.55, renderDyn - .15); dynSlow = 0; dynEMA = period; resizeBattleCanvas(); } }
  else dynSlow = Math.max(0, dynSlow - 2);
}

