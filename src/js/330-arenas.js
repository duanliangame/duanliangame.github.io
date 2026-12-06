/* ---------- 决斗场：经典擂台 / 大决斗场（石柱、疾风道、聚气阵、定时道具） ---------- */
const ARENAS = {
  AR_CLASSIC: { id: 'AR_CLASSIC', name: '经典擂台', desc: '原版场地：没有障碍和道具，联机排位的默认规则' },
  AR_GRAND: { id: 'AR_GRAND', name: '大决斗场', desc: '场地更宽，两人拉远时镜头跟着拉远；有石柱掩体（挡人也挡飞行物）、疾风道（走得更快）、聚气阵（破链能量涨得快）和定时刷新的道具' },
};
const ITEMS = {
  IT_HEAL: { name: '回春丹', col: '#7fe0a8', desc: '回复生命' },
  IT_RAGE: { name: '锐气符', col: '#ff8a5c', desc: '6 秒内伤害 +15%' },
  IT_SWIFT: { name: '疾行符', col: '#8fe6dc', desc: '6 秒内移速 +25%，闪避冷却减半' },
};
/* v6.0：纵深再加倍——经典擂台 100 → 200（v5.9 前是 100）、大决斗场 200 → 400。每单位仍是 0.9 像素，判定宽度看上去不变；上下走得快一些 */
const Z_CLASSIC = { Z_MAX: CFG.Z_MAX, Z_Y1: CFG.Z_Y1, Z_SCALE0: CFG.Z_SCALE0, Z_SCALE1: CFG.Z_SCALE1, Z_SPEED: CFG.Z_SPEED };
const Z_GRAND = { Z_MAX: 400, Z_Y1: 960, Z_SCALE0: .78, Z_SCALE1: 1.16, Z_SPEED: 3.6 };
const Z_DEMO = 100;   // 标题页演示只在靠里的一半打（镜头不跟着上抬）
function applyArena(id) {
  const R = G.rules || applyRules(null), grand = id === 'AR_GRAND' && R.flags.grand;
  const w = grand ? Math.round(R.arena.grandW) : 2400;
  CFG.STAGE_W = w; CFG.WALL_R = w - CFG.WALL_L; CFG.MAX_SEP = grand ? Math.round(R.arena.grandSep) : 1060;
  Object.assign(CFG, grand ? Z_GRAND : Z_CLASSIC); const zk = CFG.Z_MAX / 100;   // 石柱、阵、道具点按纵深比例放
  G.arena = grand ? 'AR_GRAND' : 'AR_CLASSIC'; G.arenaZoom = grand;
  G.pillars = grand && R.flags.obstacles ? [{ x: Math.round(w * .3), z: Math.round(30 * zk), rx: 44, rz: 12 }, { x: Math.round(w * .7), z: Math.round(70 * zk), rx: 44, rz: 12 }] : [];
  G.zones = grand && R.flags.zones ? [{ k: 'wind', x: w / 2, z: 50 * zk, rx: 130, rz: 60 * zk }, { k: 'focus', x: Math.round(w * .15), z: 50 * zk, rx: 120, rz: 40 * zk }, { k: 'focus', x: Math.round(w * .85), z: 50 * zk, rx: 120, rz: 40 * zk }] : [];
  G.itemsOn = grand && R.flags.items && R.arena.itemMax > 0 && Object.keys(ITEMS).some(k => R.arena.items[k]);
  G.itemSpots = [[.5, 18], [.5, 82], [.3, 72], [.7, 28], [.18, 50], [.82, 50]].map(([u, z]) => ({ x: Math.round(w * u), z: Math.round(z * zk) }));
  arenaReset();
}
function arenaReset() { G.items = []; G.itemT = Math.round((G.rules || {}).arena ? G.rules.arena.itemFirst : 600); G.pillars = (G.pillars || []).filter(p => p.own === undefined); }   // 立着的盾每回合清掉
const inZone = (f, z) => Math.abs(f.x - z.x) <= z.rx && Math.abs(f.z - z.z) <= z.rz;
const pillarAt = (x, z, pad = 0) => (G.pillars || []).find(p => Math.abs(x - p.x) < p.rx + pad && Math.abs(z - p.z) < p.rz + 10);
function arenaTick() {
  wallTick();
  for (const f of G.f) {
    f.zoneK = ''; f.zoneSpd = 1;
    for (const z of G.zones || []) if (f.grounded && inZone(f, z)) { f.zoneK = z.k; if (z.k === 'wind') f.zoneSpd = 1.3; if (z.k === 'focus' && !f.chainedBy) f.brk = Math.min(CFG.BRK_MAX, f.brk + .12); }
  }
  if (!G.itemsOn || G.rs !== 'RS_FIGHT') return;
  const R = G.rules.arena;
  for (const it of G.items) it.t++;
  G.items = G.items.filter(it => it.t < it.life);
  if (--G.itemT <= 0) {
    G.itemT = Math.round(R.itemEvery);
    const types = Object.keys(ITEMS).filter(k => R.items[k]), free = G.itemSpots.filter(s => !G.items.some(it => it.x === s.x && it.z === s.z));
    if (G.items.length < R.itemMax && types.length && free.length && G.rng) {
      const s = free[Math.floor(G.rng() * free.length)], k = types[Math.floor(G.rng() * types.length)];
      G.items.push({ k, x: s.x, z: s.z, t: 0, life: 720 }); spark(s.x, gy(s.z) - 60, ITEMS[k].col, 10, 5);
    }
  }
  for (const it of G.items) {
    if (it.t < 20) continue;
    const f = G.f.find(f => f.grounded && f.state !== 'ST_KO' && f.state !== 'ST_CHAINED' && Math.abs(f.x - it.x) < 46 && Math.abs(f.z - it.z) < 16);
    if (!f) continue;
    it.life = it.t; f.stats.items = (f.stats.items || 0) + 1;
    if (it.k === 'IT_HEAL') { const v = Math.round(R.healAmt); f.hp = Math.min(f.maxHp, f.hp + v); f.trail = Math.max(f.trail, f.hp); pop(`+${v}`, f.x, f.y - 230, ITEMS.IT_HEAL.col, 32, FN); SFX.play('heal'); }
    else if (it.k === 'IT_RAGE') { f.rageT = Math.round(R.buffTime); pop('锐气', f.x, f.y - 240, ITEMS.IT_RAGE.col, 32, FB); SFX.play('burn'); }
    else { f.swiftT = Math.round(R.buffTime); pop('疾行', f.x, f.y - 240, ITEMS.IT_SWIFT.col, 32, FB); SFX.play('dash'); }
    ring(it.x, gy(it.z) - 60, ITEMS[it.k].col, 10, 110, 16); emit('EV_ITEM', { who: f.idx, text: it.k });
  }
}
/* 石柱挡人：没在连段里的人走 / 冲进石柱会被推出来（沿穿得浅的那个方向） */
function pillarPush() {
  for (const p of G.pillars || []) for (const f of G.f) {
    if (f.state === 'ST_KO' || f.chainedBy || f.chain) continue;
    const dx = f.x - p.x, dz = f.z - p.z, ex = p.rx + 26, ez = p.rz + 8, ox = ex - Math.abs(dx), oz = ez - Math.abs(dz);
    if (ox > 0 && oz > 0) { if (ox / ex < oz / ez) f.x += (Math.sign(dx) || 1) * ox; else setZ(f, f.z + (Math.sign(dz) || 1) * oz); }
  }
}

