/* ---------- AI ---------- */
class AI {
  constructor(level) { this.P = AI_LEVELS[level]; this.cd = 40; this.link = 0; this.guardT = 0; this.seen = -1; this.seenBS = -1; this.plan = null; this.delay = 0; this.walkT = 0; this.walkDir = 1; this.dropAt = -1; }
  think(me, op) {
    const o = this.decide(me, op);
    if (me.ch.beat && !me.chain && o.pressed && (o.pressed.l || o.pressed.h || o.pressed.s)) {   // 铃：立回时离下一拍很近就等一下（连段里不等，免得等断）
      const u = (G.clock || 0) % CFG.BEAT, wait = (CFG.BEAT - u) % CFG.BEAT;
      if (wait > CFG.BEAT_WIN && wait <= 12 && Math.random() < .35 + .5 * this.P.smart) return { held: o.held, pressed: {} };
    }
    return o;
  }
  decide(me, op) {
    const P = this.P, o = { held: {}, pressed: {} };
    const dx = op.x - me.x, dist = Math.abs(dx), tw = dx >= 0 ? 'right' : 'left', aw = dx >= 0 ? 'left' : 'right';
    if (me.state === 'ST_KO' || me.state === 'ST_WIN' || G.rs !== 'RS_FIGHT') return o;
    if (me.chainedBy) {
      const a = me.chainedBy, c = a.chain; if (!c) return o;
      const w = a.pup && a.pup.state === 'attack' && a.state !== 'ST_ATTACK' ? a.pup : a;   // 傀儡在出手：看傀儡
      if ((w === a ? a.state === 'ST_ATTACK' : true) && chaiMove(w.move) && w.serial !== this.chaiS) {   // 看到对方出新招：决定拆不拆、拆得准不准
        this.chaiS = w.serial; this.chaiAt = -1;
        if (me.brk >= chaiCost(me) && G.frame >= me.chaiLock && Math.random() < .05 + .3 * P.smart)
          this.chaiAt = Math.random() < .45 + .45 * P.smart ? Math.max(0, w.move.startup - randi(1, 4)) : w.move.startup + w.move.active + 2;
      }
      if (this.chaiS === w.serial && this.chaiAt >= 0 && w.mt >= this.chaiAt) { this.chaiAt = -1; o.pressed.brk = true; }
      if (me.stun <= 2 && Math.random() < .35 * P.agg) {   // 快挣脱时预输入反打 / 闪避（磐改为举盾）
        if (Math.random() < .4) { if (me.ch.guard) { o.held.sig = true; o.pressed.sig = true; } else o.dash = Math.random() < .5 ? 'SIDE_U' : 'SIDE_D'; } else o.pressed.l = true;
      }
      return o;
    }
    if (me.ch.jumper && !me.grounded) return aiAir(this, me, op, dist, tw, aw);
    if (me.pup) { const v = aiKui(this, me, op, dist, tw, aw); if (v) return v; }
    if (me.ch.stance) { const v = aiStance(this, me, op, dist, tw, aw); if (v) return v; }
    if (me.ch.moves.GRAB) { const v = aiGrab(this, me, op, dist); if (v) return v; }
    if (me.ch.sigAct) { const v = aiSigAct(this, me, op, dist, tw, aw); if (v) return v; }
    { const v = aiVs7(this, me, op, dist, tw, aw); if (v) return v; }   // v7.0：断链、躲字、放风筝
    if (op.state === 'ST_STANCE' && op.ch.stance === 'iai' && !op.iaiUsed && ['ST_IDLE', 'ST_WALK'].includes(me.state) && dist < 230 && Math.random() < .55 + .4 * P.smart) {
      if (canThrow(me)) return { held: { [tw]: true }, pressed: { h: true } };
      return { held: dist < 270 ? { [aw]: true } : {}, pressed: {} };
    }
    if (op.move && op.move.iai && op.state === 'ST_ATTACK' && op.mt < op.move.startup && op.serial !== this.iaiSeen && dist < 270 && ['ST_IDLE', 'ST_WALK'].includes(me.state) && !me.ch.noEvade) {
      this.iaiSeen = op.serial; if (Math.random() < .2 + .5 * P.parry) return { held: {}, pressed: {}, dash: Math.random() < .5 ? 'SIDE_U' : 'SIDE_D' };
    }
    if (op.mark && ['ST_IDLE', 'ST_WALK'].includes(me.state) && this.cd <= 0 && Math.abs(op.mark.x - me.x) < me.ch.moves.L.range * me.ch.scale && (op.mark.x - me.x) * me.face > 0 && Math.abs(op.mark.z - me.z) < 24 && Math.random() < .03 + .07 * P.smart) { this.cd = 18; return { held: {}, pressed: { l: true } }; }   // 顺手打碎影印
    if (op.move && op.move.grab && op.state === 'ST_ATTACK' && op.mt < op.move.startup && op.serial !== this.grabSeen && dist < 170 && ['ST_IDLE', 'ST_WALK'].includes(me.state)) {   // 看到举手就闪
      this.grabSeen = op.serial; if (Math.random() < .2 + .5 * P.parry) { const o = { held: {}, pressed: {} }; if (!me.ch.noEvade) o.dash = 'BDASH'; else o.held[aw] = true; return o; }
    }
    if (me.chain) {
      const c = me.chain, m = me.move;
      if (me.astCD <= 0 && ['AS_ARCHER', 'AS_HOUND', 'AS_FALCON', 'AS_MONK'].includes(me.assist) && c.hits > 3 && Math.random() < .02) o.pressed.ast = true;
      const free = me.state !== 'ST_ATTACK' || (me.hitDone && me.mt > m.startup + 2);
      if (!free || this.dropAt === c) return o;
      if (!me.grounded) return o;
      if (this.link > 0) { this.link--; return o; }
      if (me.ch.jumper && me.state === 'ST_ATTACK' && me.hitDone && me.move.lift && me.serial !== this.jcSer && me.wind >= CFG.JUMP_COST + 10) { this.jcSer = me.serial; if (Math.random() < .3 * P.smart) { o.pressed.sig = true; return o; } }   // 把对手挑起后跳上去接空中招
      if (Math.random() < P.drop) { this.dropAt = c; return o; }
      let k;
      const room = c.target.stun - 2, mv = x => me.ch.moves[altKey(me, x)], fits = x => mv(x).startup < room || (mv(x).dmg === 0 && room > 14);   // v3.0：挑赶得上对手挣脱的招（澜按当前潮位的招算）
      if (c.lv >= CFG.FIN_MIN_LV && fits('FIN') && (c.lv >= DROP_LEVELS.length - 1 || Math.random() < P.fin * (c.lv >= 3 ? 1 : .5))) k = 'FIN';
      else { const wallX = me.face > 0 ? CFG.WALL_R : CFG.WALL_L, opts = ['L', 'H', 'S', 'FS'].filter(x => mv(x).id !== c.last && !(me.cd && me.cd[x] > 0) && (fits(x) || Math.random() < .15 * (1 - P.smart)) && !(mv(x).push && Math.abs(wallX - c.target.x) > 300) && !mv(x).leap && !(me.pup && x === 'FS')); k = opts.length ? pick(opts) : 'L'; }   // 盾推会断连段：只在贴墙时用
      if (k === 'FS') o.held[tw] = true;
      o.pressed[{ L: 'l', H: 'h', S: 's', FS: 's', FIN: 'fin' }[k]] = true;
      this.link = randi(P.linkMin, P.linkMax);
      return o;
    }
    if (!['ST_IDLE', 'ST_WALK', 'ST_GUARD'].includes(me.state)) return o;
    if (this.fleeT > 0) { this.fleeT--; o.held[this.fleeDir] = true; return o; }
    if (op.ch.jumper) { const v = aiVsJump(this, me, op, dist); if (v) return v; }
    if (op.pup) { const v = aiVsPup(this, me, op, dist); if (v) return v; }
    if (me.ch.jumper) { const j = aiJumpStart(this, me, op, dist, tw, aw); if (j) return j; }
    if (me.ch.guard) { const g = aiGuard(this, me, op, dist, tw, aw); if (g) return g; }
    if (op.state === 'ST_GUARD') { const t = aiVsGuard(this, me, op, dist, tw); if (t) return t; }
    if (!me.ch.noEvade) { const dd = aiDodge(this, me, op); if (dd) return dd; }
    { const v = aiV4(this, me, op, dist, 0, tw, aw); if (v) return v; }
    if (me.astCD <= 0 && me.grounded) {
      const want = me.assist === 'AS_HEALER' ? me.hp < me.maxHp * .5 : me.assist === 'AS_GUARD' ? (op.state === 'ST_ATTACK' && dist < 240) : me.assist === 'AS_MONK' ? (dist < 260 && Math.random() < .03 * P.agg) : (dist > 220 && Math.random() < .02 * P.agg);
      if (want && Math.random() < .25) o.pressed.ast = true;
    }
    if (!me.ch.noEvade && op.state === 'ST_ATTACK' && op.move && op.move.dmg && op.serial !== this.seen) {
      this.seen = op.serial;
      const close = dist < op.move.range * op.ch.scale + (op.move.advance || 0) + 70 && Math.abs(op.z - me.z) < 34;
      if (close && me.grounded && Math.random() < .08 + .22 * P.parry) { o.dash = me.z < CFG.Z_MAX * .25 ? 'SIDE_D' : me.z > CFG.Z_MAX * .75 ? 'SIDE_U' : (Math.random() < .5 ? 'SIDE_U' : 'SIDE_D'); return o; }
      const bs = me.ch.moves.BS; if (close && bs && (bs.teleport || (bs.sk && ['ring', 'buff'].includes(bs.sk.type))) && !(me.cd && me.cd.BS > 0) && Math.random() < .12 * P.agg) { o.held[aw] = true; o.pressed.s = true; return o; }
      if (close && Math.random() < P.guard) { this.evS = op.serial; this.evAt = Math.max(1, op.move.startup - (Math.random() < P.parry ? 3 : randi(6, 12))); }
    }
    if (this.evS === op.serial && op.state === 'ST_ATTACK' && op.move && op.mt >= this.evAt && me.grounded) {   // 闪避
      this.evS = -1; const r = Math.random();
      if (r < .55) { o.dash = me.z < CFG.Z_MAX * .25 ? 'SIDE_D' : me.z > CFG.Z_MAX * .75 ? 'SIDE_U' : (Math.random() < .5 ? 'SIDE_U' : 'SIDE_D'); return o; }
      o.dash = 'BDASH'; return o;
    }
    if (this.cd > 0) this.cd--;
    const dz = op.z - me.z; if (Math.abs(dz) > 10) o.held[dz < 0 ? 'up' : 'down'] = true;
    if (me.burnT <= 0 && me.brk >= CFG.BRK_MAX && dist < 300 && Math.random() < .004 * P.agg * (op.hp < op.maxHp * .45 ? 3 : 1)) { o.pressed.brk = true; return o; }
    if (this.cd <= 0 && canThrow(me) && Math.random() < .05 * P.agg) { o.held[tw] = true; o.pressed.h = true; this.cd = 30; return o; }
    if (me.grounded) { const sk = aiSkill(this, me, op, dist, dz, tw, aw); if (sk) return sk; }
    if (op.y < gy(op.z) - 60 && dist < 180 && this.cd <= 0 && Math.random() < P.agg * .5) { o.pressed.s = true; this.cd = 24; return o; }
    if (Math.abs(dz) > 20) { if (dist > 150) o.held[tw] = true; return o; }
    const sc = me.ch.scale, now = x => me.ch.moves[altKey(me, x)], reachL = now('L').range * sc, reachH = now('H').range * sc, reachFS = now('FS').range * sc + now('FS').advance;
    if (dist > reachH + 5) {
      if (this.cd <= 0 && dist > 320 && Math.random() < .012 * P.agg) { o.dash = 'DASH'; this.cd = 20; return o; }
      if (!me.ch.moves.FS.push && this.cd <= 0 && dist < reachFS && Math.random() < .04 * P.agg) { o.held[tw] = true; o.pressed.s = true; this.cd = randi(30, 60); return o; }
      if (this.walkT <= 0) { this.walkDir = Math.random() < .82 ? 1 : -1; this.walkT = randi(10, 30); }
      this.walkT--; o.held[this.walkDir > 0 ? tw : aw] = true; return o;
    }
    if (this.cd <= 0 && Math.random() < .1 * P.agg + .03) {
      const r = Math.random(), k = dist < reachL ? (r < .45 ? 'l' : r < .8 ? 'h' : 's') : (r < .55 ? 'h' : 's');
      o.pressed[k] = true; this.cd = Math.round(randi(12, 36) * (1.5 - P.agg)); return o;
    }
    if (Math.random() < .015) { this.walkDir = -1; this.walkT = randi(8, 20); }
    if (this.walkT > 0 && this.walkDir < 0) { this.walkT--; o.held[aw] = true; }
    return o;
  }
}
function dummyInput(me, op) {
  if (G.dummy === 'dodge' && me.ch.guard) return op.state === 'ST_ATTACK' && Math.abs(op.x - me.x) < 340 ? { held: { sig: true }, pressed: {} } : EMPTY;   // 磐木桩：闪避模式改为举盾
  if (G.dummy === 'dodge') { const m = op.move; return op.state === 'ST_ATTACK' && m && m.dmg && op.mt === Math.max(1, m.startup - 3) && Math.abs(op.x - me.x) < 340 ? { held: {}, pressed: {}, dash: me.z < 30 ? 'SIDE_D' : me.z > 70 ? 'SIDE_U' : (G.frame % 2 ? 'SIDE_U' : 'SIDE_D') } : EMPTY; }
  if (G.dummy === 'break') { me.brk = CFG.BRK_MAX; return { held: {}, pressed: { brk: !!me.chainedBy && chaiLive(me.chainedBy) } }; }
  if (G.dummy === 'cpu') return G.ai[1].think(me, op);
  return EMPTY;
}

