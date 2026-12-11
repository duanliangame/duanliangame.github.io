/* ---------- 角色实体 ---------- */
let SERIAL = 0;
function phys(f) {
  const g0 = gy(f.z);
  if (f.y < g0 || f.vy < 0) {
    f.vy += CFG.GRAVITY; f.y += f.vy; f.x += f.vx;
    if (f.y >= g0) { f.y = g0; f.vy = 0; f.landed = true; if (f.state !== 'ST_FALL' && f.state !== 'ST_ATTACK') f.vx *= .5; }
  } else { f.x += f.vx; f.vx *= .82; if (Math.abs(f.vx) < .05) f.vx = 0; }
}
// 在按下轻击的模拟帧记录方向，松开摇杆后预输入仍然有效。
function lightInput(f, forward, back) {
  if (forward === back) return 'L';
  if (f.ch.tether && forward) return 'FCAST';
  if (f.ch.scribe && back) return 'ZHIDE';
  if (f.ch.dual && back) return 'YTURN';
  return 'L';
}
function canTurnPalm(f) {
  return f.state === 'ST_ATTACK' && !!f.move?.next && f.hitDone && !f.blockHit && !!f.chain;
}
function resolveLight(f, act) {
  if (act === 'YTURN' && !canTurnPalm(f)) act = 'L';
  if (act === 'FCAST' && fuLiveTether(f)) return 'FREEL';
  if (act !== 'L') return act;
  if (f.ch.scribe) return zhuanLight(f);
  return f.state === 'ST_ATTACK' && f.grounded ? f.move?.next || 'L' : 'L';
}
class Fighter {
  constructor(idx, ch, alt, gear = 'GR_NONE', assist = 'AS_ARCHER') {
    this.idx = idx; this.ch = ch; this.alt = alt; this.gear = gear; this.assist = assist; this.wins = 0;
    this.stats = { maxHits: 0, maxLv: 0, dmg: 0, breaks: 0, fins: 0, parries: 0, assists: 0 }; this.reset();
  }
  reset() {
    Object.assign(this, { x: CFG.STAGE_W / 2 + (this.idx ? 210 : -210), z: CFG.Z_MAX / 2, y: gy(CFG.Z_MAX / 2), vx: 0, vy: 0, face: this.idx ? -1 : 1, fv: this.idx ? -1 : 1, spinT: 0, hp: this.ch.hp || CFG.HP, trail: this.ch.hp || CFG.HP, maxHp: this.ch.hp || CFG.HP,
      brk: Math.min(CFG.BRK_MAX, CFG.BRK_START + (this.gear === 'GR_BUCKLE' ? 30 : 0)),
      grdMax: this.ch.grd, state: 'ST_IDLE', t: 0, move: null, mt: 0, hitDone: false, blockHit: false, stun: 0, inv: 0, chain: null, chainedBy: null,
      flash: 0, buf: null, inp: EMPTY, landed: false, walkPh: 0, runDir: 0, runT: 0, running: false, skidT: 0, look: 0, hitAlt: false, refill: 0, denyT: 0, serial: -1,
      mark: null, swapT: 0, heat: 0, heatIdle: 0, berserk: 0, iaiT: 0, iaiK: 0, iaiUsed: false, onBeat: false, tide: 0, tideT: 0, armorUsed: false, jadeUsed: false, astCD: CFG.ASSIST_START, parryT: -99, lastTapDir: 0, lastTapT: -99, lastTapZ: 0, lastTapZT: -99,
      squash: 0, bounced: false, wv: 0, wz: 0, evCD: 0, evDenyT: 0, sh: CFG.SHIELD_MAX, shT: 0, pg: 0, gOff: 99, gBroken: false, planted: false, turnT: 0, blockedT: -99, wind: CFG.WIND_MAX, jumps: 0, airActs: 0, wallKicked: false, flipT: 0, airSerial: 0, landSerial: 0, arrows: CFG.QUIVER, reloadT: 0, moonShot: false, ctl: 'body', cutT: 0, pup: null, rageT: 0, swiftT: 0, zoneSpd: 1, zoneK: '', frost: 0, frostT: 0, charge: 0, chargeT: 0, chargeLv: 0, chargeKeep: 0, zlv: 0, burnT: 0, iceT: 0, frozenT: 0, cd: { S: 0, FS: 0, BS: 0 }, stoneT: 0, stoneUsed: false, castX: 0, stunMax: 1, zyT: 0, chaiLock: 0,
      pan: 0, saveUsed: false, saveNow: false, hist: [], burrow: null, yanPoint: null, teth: null, yank: null, zip: null,
      strokes: '', inkT: 0, sealWord: null, sealPoint: null, pendingStroke: null, hideUsed: false });
    this.grd = this.grdMax; this.pose = { ...(this.ch.poseSet || POSES).idle }; this.pv = {}; this.scarf = []; this.ghosts = []; this.swoosh = [];
    if (this.ch.puppeteer) this.pup = pupMake(this);
  }
  get grounded() { return this.y >= gy(this.z) - .5 && this.vy >= 0; }
  get col() { return this.alt ? this.ch.alt : this.ch.color; }
  setState(s) { this.state = s; this.t = 0; if (s === 'ST_KNOCKDOWN') this.bounced = false; if (s !== 'ST_WALK' && s !== 'ST_IDLE') { this.wv = this.wz = 0; this.runT = this.skidT = this.look = 0; this.running = false; } }
  intake(inp) {
    if (this.pup && pupIntake(this, inp)) return;   // 傀换手后：方向和轻 / 重给傀儡，本体原地不动
    this.inp = inp; const p = inp.pressed; let a = null;
    const fwd = this.face > 0 ? inp.held.right : inp.held.left, back = this.face > 0 ? inp.held.left : inp.held.right;
    if (p.sig && this.ch.guard && this.gOff >= 20) this.pg = CFG.PERFECT_WIN;   // 刚举起的一瞬间可以盾反（放下 20 帧内再按不算，防连点）
    if (p.sig && this.ch.beat && isHuman(this) && this.denyT < G.frame) { this.denyT = G.frame + 60; pop('铃没有专属键 · 踩着脚下铃声的拍子出招更重', this.x, this.y - 240, MUTE, 18); }   // v4.7：按了总要有反应
    if (p.sig && this.ch.jumper) a = 'JUMP';   // 隼：专属键 = 跳 / 二段跳 / 蹬墙 / 空中变招
    else if (p.sig && this.ch.sigAct) a = 'SIG';   // 影：放影印 / 换位；澜：换潮
    else if (p.sig && this.ch.moves.GRAB) a = 'GRAB_K';   // 岳（v4.7）：专属键 = 崩山投（贴身才出，远了提示原因）
    else if (p.ev && ruleFlag('evadeKey')) a = inp.held.up ? 'SIDE_U' : inp.held.down ? 'SIDE_D' : fwd ? 'DASH' : 'BDASH';   // v4.0 闪避键
    else if (p.fin) a = 'FIN';
    else if (p.s) a = this.ch.jumper && !this.grounded ? 'S' : (back && this.ch.moves.BS && !(this.pup && pupAlive(this))) ? 'BS' : (fwd && !(this.pup && !pupAlive(this))) ? 'FS' : 'S';   // 隼在空中只有坠风刃；傀：傀儡在时后 + 特 = 丝弹，傀儡毁了前 + 特 = 丝弹
    else if (p.h) a = fwd && canThrow(this) ? 'THROW' : 'H'; else if (p.l) a = lightInput(this, !!fwd, !!back);
    a = a || inp.dash;
    const free = this.grounded && !this.chain && (this.state === 'ST_IDLE' || this.state === 'ST_WALK');
    // 方向继续控制走位和方向招；只有自由移动时才把双击认作闪避。
    if (free && !a && !this.buf) a = this.movementTap(p);
    else this.lastTapT = this.lastTapZT = -99;
    if (a) this.queueAction(a);
  }
  movementTap(pressed) {
    let action;
    for (const [k, dir] of [['up', -1], ['down', 1]]) if (pressed[k]) {
      if (this.lastTapZ === dir && G.frame - this.lastTapZT <= CFG.DOUBLE_TAP) {
        action = dir < 0 ? 'SIDE_U' : 'SIDE_D'; this.lastTapZT = -99;
      } else { this.lastTapZ = dir; this.lastTapZT = G.frame; }
    }
    for (const [k, dir] of [['right', 1], ['left', -1]]) if (pressed[k]) {
      if (this.lastTapDir === dir && G.frame - this.lastTapT <= CFG.DOUBLE_TAP) {
        action ||= dir === this.face ? 'DASH' : 'BDASH'; this.lastTapT = -99;
      } else { this.lastTapDir = dir; this.lastTapT = G.frame; }
    }
    return action;
  }
  queueAction(act, lightTaps = 1) {
    const move = this.move, attacking = this.state === 'ST_ATTACK' && !!move, string = attacking && move.next && (act === 'L' || act === 'YTURN');
    let t = CFG.BUFFER;
    if (string) {
      // 提前按下的轻击保留到空挥也能接下一段的时机，命中时仍可更早接。
      t = Math.max(t, move.startup + move.active + (move.gap || 0) - this.mt + 2);
      if (act === 'L' && this.buf?.act === 'L') lightTaps = Math.min(3, (this.buf.lightTaps || 1) + lightTaps);
    } else if (attacking && !move.dmg && (move.dash < 0 || move.side) && !EVADE_ACTS.has(act)) {
      // 后撤步 / 侧闪途中按的招保留到能出手的那一帧（后撤步无敌过后、侧闪收完），不会因为闪避比预输入长而被吞掉。
      t = Math.max(t, (move.side ? move.startup + move.active + move.recovery : (move.invF || 0) + 1) - this.mt + 2);
    }
    this.buf = { act, t, lightTaps: string && act === 'L' ? lightTaps : 1 };
  }
  useAttackBuffer() {
    const {act, lightTaps} = this.buf;
    this.buf = null;
    if (!this.startMove(act)) return false;
    if (act === 'L' && lightTaps > 1 && this.move?.next) this.queueAction('L', lightTaps - 1);
    return true;
  }
  update(op) {
    if (this.chronoT > 0) { this.chronoT--; if ((this.chronoT & 1) && !this.chainedBy && this.state !== 'ST_KO') return; }   // 衍·乱金柝：时间慢一半
    this.t++; this.landed = false; skCdTick(this); v4Tick(this, op); if (this.ch.guard) guardTick(this);
    if (this.inv > 0) this.inv--; if (this.flash > 0) this.flash--; if (this.squash > 0) this.squash--;
    if (this.iceT > 0) this.iceT--; if (this.frozenT > 0) this.frozenT--;
    if (this.frost && !this.chainedBy && ++this.frostT > 180) this.frost = 0;
    if (this.ch.sigAct === 'mark') markTick(this);
    if (this.ch.sigAct === 'tide') tideTick(this);
    if (this.ch.stance === 'vent') heatTick(this);
    if (this.chargeKeep > 0 && --this.chargeKeep <= 0) this.charge = 0;
    if (this.chainedBy && (this.charge || this.chargeT)) { this.charge = 0; this.chargeKeep = 0; this.chargeT = 0; this.chargeLv = 0; }   // 雷：挨打丢掉蓄力
    if (this.buf && --this.buf.t <= 0) this.buf = null;
    if (this.ch.jumper && this.grounded && this.state !== 'ST_CHAINED' && this.wind < CFG.WIND_MAX) this.wind = Math.min(CFG.WIND_MAX, this.wind + CFG.WIND_REGEN);
    if (this.flipT > 0) this.flipT--;
    switch (this.state) {
      case 'ST_KO': case 'ST_WIN': phys(this); break;
      case 'ST_CHAINED':
        if (this.chainedBy && --this.stun <= 0) { endChain(this.chainedBy, 'recover'); break; }   // v3.0：硬直一结束就挣脱，马上能动
        if (this.y < gy(this.z) || this.vy < 0) {
          this.vy += .38; this.y += this.vy;
          if (this.y >= gy(this.z)) {
            this.y = gy(this.z); this.vy = 0;
          }
        }
        break;
      case 'ST_STAGGER': case 'ST_CRUSH': case 'ST_REPELLED': case 'ST_BREAK':
        phys(this); if (this.landed) this.squash = 5; if (--this.stun <= 0) this.setState('ST_IDLE'); break;
      case 'ST_KNOCKDOWN':
        phys(this);
        if (this.landed) { dust(this.x, 10, this.y); if (!this.bounced) { this.bounced = true; this.vy = -4.5; this.y -= 1; shake(4); } }
        if (--this.stun <= 0) { this.setState('ST_WAKEUP'); this.stun = 20; if (Math.abs(op.x - this.x) > 6) this.face = op.x > this.x ? 1 : -1; } break;
      case 'ST_WAKEUP': if (--this.stun <= 0) { this.setState('ST_IDLE'); this.inv = Math.max(this.inv, 6); } break;
      case 'ST_ATTACK': this.updMove(); break;
      case 'ST_GUARD': this.guarding(op, this.inp); break;
      case 'ST_STANCE': this.inStance(op, this.inp); break;
      case 'ST_AIR': airborne(this, op, this.inp); break;
      case 'ST_LAND': if (--this.stun <= 0) this.setState('ST_IDLE'); break;
      case 'ST_FALL':
        phys(this);
        if (this.landed) { this.setState('ST_IDLE'); this.vx = 0; this.squash = 7; dust(this.x, 5, this.y); }
        break;
      default: this.neutral(op, this.inp);
    }
    if (this.pup) pupStep(this, op);
    if (this.spinT > 0) { this.spinT--; this.fv = this.face * Math.cos(this.spinT * .9); }   // 澜：原地旋身
    else { const lf = this.state === 'ST_WALK' && this.look ? this.look : this.face, ts = this.state === 'ST_ATTACK' ? .5 : .34, dv = lf - this.fv; this.fv = Math.abs(dv) <= ts ? lf : this.fv + Math.sign(dv) * ts; }   // 转身：约 6 帧翻过来；v5.9 转身跑时朝跑的方向（look），出招 4 帧转回对手
    this.updPose(); this.updScarf();
    const m = this.move, fast = this.state === 'ST_ATTACK' && m && (m.dash || m.teleport || (this.mt > m.startup - 2 && this.mt <= m.startup + m.active + 1));
    if (fast) { this.ghosts.push({ x: this.x, y: this.y, face: skFv(this), pose: { ...this.pose } }); if (this.ghosts.length > 4) this.ghosts.shift(); }
    else if (this.ghosts.length) this.ghosts.shift();
    if (this.state === 'ST_ATTACK' && m && m.dmg > 0 && this.mt >= m.startup - 1 && this.mt <= m.startup + m.active + 2) {
      const k = skel(this), tp = toWorld(this, skTip(this, k)); tp.pv = toWorld(this, k.sh); this.swoosh.push(tp); if (this.swoosh.length > (SK_BLADE[this.ch.id] ? 9 : 7)) this.swoosh.shift();
    } else if (this.swoosh.length) this.swoosh.splice(0, 2);
    if (this.state === 'ST_ATTACK') { skTick(this); skKit(this); }
  }
  neutral(op, inp) {
    if (Math.abs(op.x - this.x) > 6) { const nf = op.x > this.x ? 1 : -1; if (nf !== this.face) { this.face = nf; if (this.grounded) { this.squash = Math.max(this.squash, 3); dust(this.x, 2, this.y); } } }   // 转身
    if (!this.grounded) { this.setState('ST_FALL'); return; }
    this.jumps = 0; this.airActs = 0; this.wallKicked = false;
    const guardKey = this.ch.guard && inp.held.sig && canGuard(this);
    const st = this.ch.stance && STANCE[this.ch.stance], stanceKey = st && inp.held.sig && (st.chain || !this.chain) && st.can(this);
    if (this.buf) {
      const a = this.buf.act; this.buf = null;
      if (guardKey && !this.chain && a === 'L') { if (this.startMove('GB')) return; }   // 举盾中按轻 = 盾击（连段中照常接轻击）
      else if (a === 'FIN' && !(this.chain && this.chain.lv >= CFG.FIN_MIN_LV)) {
        if (isHuman(this) && this.denyT < G.frame) { this.denyT = G.frame + 50; pop(`奥义需要势达到「${DROP_LEVELS[CFG.FIN_MIN_LV].name}」`, this.x, this.y - 240, MUTE, 20); }
      } else if (this.startMove(a)) return;
    }
    if (guardKey && !this.chain) { this.setState('ST_GUARD'); this.turnT = 0; this.gSerial = (this.gSerial || 0) + 1; return; }
    if (stanceKey) { this.wv = this.wz = 0; this.setState('ST_STANCE'); if (st.enter) st.enter(this); return; }
    if (st && inp.pressed.sig && isHuman(this) && this.denyT < G.frame) { this.denyT = G.frame + 40; pop(this.chain && !st.chain ? `连段中不能${st.label}` : st.why ? st.why(this) : `现在不能${st.label}`, this.x, this.y - 240, MUTE, 18); }   // v4.7：按了没反应时说清楚为什么
    const d = (inp.held.right ? 1 : 0) - (inp.held.left ? 1 : 0), dz = (inp.held.down ? 1 : 0) - (inp.held.up ? 1 : 0);
    // v4.0：走路有起步和刹车（按机动档位），反向时先刹再起，不再瞬停
    // v5.9：按住同一方向 RUN_DELAY 帧后跑起来（向前 RUN_MUL、往回 RUN_BACK 倍走速）；往回跑时转过身去，只改画面朝向 look，判定仍对着对手；松开急停
    if (d && d === this.runDir) this.runT++; else { this.runDir = d; this.runT = d ? 1 : 0; }
    const wasRun = this.running; this.running = !!d && this.runT > CFG.RUN_DELAY && !this.chain && !(this.cutT > 0);
    const mob = MOB[this.ch.mob] || MOB.mid, top = this.ch.walk * spdMul(this) * (this.cutT > 0 ? .65 : 1), cur = this.wv;
    const tgt = d * top * (d === this.face ? (this.running ? CFG.RUN_MUL : 1) : (this.running ? CFG.RUN_BACK : .8));
    const step = !tgt ? top / mob.dec : cur && Math.sign(tgt) !== Math.sign(cur) ? top / mob.turn : top / mob.acc;
    this.wv = cur + clamp(tgt - cur, -step, step); if (!d && Math.abs(this.wv) < .06) this.wv = 0;
    if (this.running && !wasRun) { dust(this.x - d * 20, 3, this.y); this.squash = Math.max(this.squash, 2); }   // 蹬地起跑
    else if (wasRun && !this.running && Math.abs(cur) > top * 1.1) this.skidT = CFG.RUN_SKID;   // 松开或跑着反向：急停
    if (this.skidT > 0 && --this.skidT % 3 === 0 && this.wv) dust(this.x + Math.sign(this.wv) * 16, 1, this.y);
    this.look = this.running ? (d !== this.face ? d : 0) : this.skidT > 0 ? this.look : 0;
    const zt = dz * CFG.Z_SPEED * spdMul(this), zs = CFG.Z_SPEED * spdMul(this) / 3;
    this.wz += clamp(zt - this.wz, -zs, zs); if (!dz && Math.abs(this.wz) < .05) this.wz = 0;
    if (this.wv) this.x += this.wv;
    if (this.wz) setZ(this, this.z + this.wz);
    if (d || dz || this.wv || this.wz) {
      if (this.state !== 'ST_WALK') this.setState('ST_WALK');
      const dir = Math.sign(this.wv) || d; this.walkPh += .2 * CFG.MOVE_MUL * Math.max(.35, Math.abs(this.wv) / Math.max(.1, top)) * (dir ? dir * (this.look || this.face) : 1);
      if (this.t % (this.running ? 9 : 14) === 0) dust(this.x - dir * 14, 1, this.y);
    }
    else if (this.state !== 'ST_IDLE') this.setState('ST_IDLE');
  }
  /* 磐举盾：朝向锁住（对手绕到背后要过 GUARD_TURN 帧才转过来），只能慢慢挪；轻 = 盾击，其它招照常出 */
  guarding(op, inp) {
    if (!this.grounded) { this.setState('ST_FALL'); return; }
    if (!inp.held.sig || !canGuard(this)) { this.setState('ST_IDLE'); return; }
    if (this.buf) {
      const a = this.buf.act; this.buf = null;
      if (a === 'L') { if (this.startMove('GB')) return; }
      else if (a !== 'FIN' && this.startMove(a)) return;
    }
    if ((op.x - this.x) * this.face < -6) { if (++this.turnT >= CFG.GUARD_TURN) { this.face = -this.face; this.turnT = 0; } } else this.turnT = 0;
    const d = (inp.held.right ? 1 : 0) - (inp.held.left ? 1 : 0), dz = (inp.held.down ? 1 : 0) - (inp.held.up ? 1 : 0), v = CFG.GUARD_WALK * spdMul(this);
    if (d) { this.x += d * v; this.walkPh += .2 * d * this.face; }
    if (dz) setZ(this, this.z + dz * v);
    if (dz && !d) this.walkPh += .2;
  }
  /* 架势中：松开专属键结束；按招式键交给架势处理（蓄力放招、打断装填等） */
  inStance(op, inp) {
    const st = STANCE[this.ch.stance];
    if (!this.grounded) { this.setState('ST_FALL'); return; }
    if (this.buf) { const a = this.buf.act; this.buf = null; if (st.act(this, a, inp)) return; }
    const d = (inp.held.right ? 1 : 0) - (inp.held.left ? 1 : 0), dz = (inp.held.down ? 1 : 0) - (inp.held.up ? 1 : 0);
    if (!inp.held.sig || !st.can(this)) { if (st.release) st.release(this, inp); if (this.state === 'ST_STANCE') this.setState('ST_IDLE'); return; }   // v4.7：装填 / 散热按着方向也不取消（手机拇指常搭在摇杆上），只是原地不动
    if (st.lockFace) { if ((op.x - this.x) * this.face < -6) { if (++this.turnT >= CFG.GUARD_TURN) { this.face = -this.face; this.turnT = 0; } } else this.turnT = 0; }   // 收刀锁朝向，绕后才慢慢转
    else if (Math.abs(op.x - this.x) > 6) this.face = op.x > this.x ? 1 : -1;
    if (st.walk) { const v = st.walk * spdMul(this); if (d) { this.x += d * v; this.walkPh += .2 * d * this.face; } if (dz) setZ(this, this.z + dz * v); }
    if (st.tick) st.tick(this, op, inp);
  }
  startMove(a) {
    if (a === 'JUMP') return !!this.ch.jumper && jumpPress(this);
    if (a === 'SIG') return !!this.ch.sigAct && SIGACT[this.ch.sigAct](this);
    if (a === 'GRAB_K') {   // 岳：专属键只出崩山投
      if (!this.ch.moves.GRAB) return false;
      if (!this.grounded || !grabReady(this)) { if (isHuman(this) && this.denyT < G.frame) { this.denyT = G.frame + 30; pop(this.cd.G > 0 ? `崩山投冷却 ${(this.cd.G / 60).toFixed(1)} 秒` : '贴身才能崩山投', this.x, this.y - 240, MUTE, 18); } return false; }
      a = 'GRAB';
    }
    const air = !this.grounded;
    if (air) {   // 只有隼能在空中出招（轻 / 重 / 特技各有空中版）
      if (!this.ch.jumper || !(a in AIR_MOVE) || this.airActs >= CFG.AIR_ACTS) return false;
      a = AIR_MOVE[a];
    } else if (a === 'FIN' && !(this.chain && this.chain.lv >= CFG.FIN_MIN_LV)) return false;
    if (a === 'S' && this.ch.moves.GRAB && grabReady(this)) a = 'GRAB';   // 岳：贴身特技 = 指令投
    a = resolveLight(this, a);
    a = altKey(this, a);
    if (a === 'BS' && this.planted) return wallPickup(this);   // 盾插在外面：再按一次 = 收盾
    if (this.pup && (a === 'FS' && !pupAlive(this) || a === 'BS' && (pupAlive(this) || this.cutT > 0))) {
      pupHint(this, a === 'FS' ? '没有傀儡可收' : this.cutT > 0 ? `断线中 · ${(this.cutT / 60).toFixed(1)} 秒` : '傀儡还在'); return false;
    }
    let m = this.ch.moves[a] || COMMON[a]; if (!m) return false;
    if (EVADE_ACTS.has(a) && this.ch.noEvade) {
      if (isHuman(this) && this.evDenyT < G.frame) { this.evDenyT = G.frame + 40; pop(`磐不闪避 · 按住${TOUCH && isLocal1(this) ? '「举盾」' : ` ${keyName(kmOf(this).sig[0])} 举盾`}`, this.x, this.y - 240, MUTE, 18); }
      return false;
    }
    if (EVADE_ACTS.has(a) && this.evCD > 0) {   // v4.0：闪避冷却，不能连按刷无敌
      if (isHuman(this) && this.evDenyT < G.frame) { this.evDenyT = G.frame + 24; pop('闪避冷却', this.x, this.y - 240, MUTE, 18); }
      return false;
    }
    const arrow = this.ch.stance === 'reload' && a === 'S', free = arrow && this.zyT > 0;   // 弦：终焉中射箭不耗箭
    if (arrow && !free && this.arrows <= 0) { if (isHuman(this) && this.denyT < G.frame) { this.denyT = G.frame + 40; pop(TOUCH && isLocal1(this) ? '没箭了 · 站定按住「装填」' : `没箭了 · 站定按住 ${keyName(kmOf(this).sig[0])} 装填`, this.x, this.y - 240, MUTE, 18); } return false; }
    if (!skCanCast(this, m)) return false;
    if (arrow) { this.moonShot = false; if (!free) { this.arrows--; this.moonShot = this.arrows === 0; } }
    if (this.ch.stance === 'vent' && !EVADE_ACTS.has(a) && a !== 'FIN' && a !== 'THROW') heatAdd(this, a);
    this.onBeat = !!this.ch.beat && !EVADE_ACTS.has(a) && a !== 'THROW' && onBeatNow();
    if (this.onBeat) beatHit(this, m);
    if (EVADE_ACTS.has(a)) { this.evCD = Math.round(CFG.EVADE_CD * (this.swiftT > 0 ? .5 : 1)); this.stats.evades = (this.stats.evades || 0) + 1; }
    if (!air && (a === 'H' || a === 'WH' || a === 'YH')) m = antiAir(this, m);   // 对手是腾空的隼：重击改打高处
    this.castX = this.x;
    this.move = m; this.mt = 0; this.hitDone = false; this.blockHit = false; this.armorUsed = false; this.serial = ++SERIAL; this.setState('ST_ATTACK');
    this.zlv = 0;
    if (this.ch.stance === 'charge' && this.charge > 0 && ['H', 'S', 'FS', 'BS'].includes(a)) {   // 雷：放招吃掉段数
      this.zlv = this.charge; this.charge = 0; this.chargeKeep = 0; spark(this.x, this.y - 120 * this.ch.scale, '#ffe066', 6 + this.zlv * 5, 5 + this.zlv * 2);
      if (!G.demo) pop(`蓄力 ${this.zlv} 段`, this.x, this.y - 245 * this.ch.scale, '#ffe066', 22 + this.zlv * 3, FB, 40);
    }
    if (air) this.airActs++; else this.vx = 0;
    if (m.teleport) this.inv = Math.max(this.inv, m.startup + m.recovery);
    if (m.invF) this.inv = Math.max(this.inv, m.invF + (this.gear === 'GR_FAN' ? 4 : 0));
    SFX.play(m.dash || m.teleport ? 'dash' : (m.sfx || 'swing'), m.dmg); skStart(this, m);
    if (!m.dash) G.lastMove = { who: this.idx, m };
    return true;
  }
  updMove() {
    const m = this.move; this.mt++;
    if (m.stroke && this.mt <= m.startup && this.buf?.act === 'ZHIDE' && zhuanCanHide(this)) {
      const keep = this.inkT; this.buf = null;
      if (this.startMove('ZHIDE')) {
        this.hideUsed = true; this.inkT = keep - ZHUAN_HIDE_COST;
        emit('EV_MECH', { who: this.idx, text: '落笔成字 · 藏锋收笔' });
        return;
      }
    }
    if (m.stroke && this.mt === m.startup + 1) this.pendingStroke = m;
    const act = m.startup + m.active, total = act + m.recovery;
    if (m.advance && this.mt <= act) this.x += this.face * m.advance * (1 + .15 * this.zlv) / act;
    if ((m.leap || m.backflip) && this.mt === m.startup) { skillHop(this, m); return; }   // 掠空 / 退风：起手一结束就腾空
    if (m.dive && this.mt === m.startup) { this.vx = this.face * m.dive.vx; this.vy = m.dive.vy; }   // 下踢：斜向下俯冲
    if (m.air && this.buf && this.buf.act === 'JUMP' && this.mt <= m.startup && !this.hitDone) { this.buf = null; if (airFeint(this)) return; }   // 反拆招：出手前取消
    if (m.dmg > 0 && !m.throw && this.mt <= m.startup && CFG.Z_TRACK > 0) {   // 出手时朝对手的纵深修正（最多 Z_TRACK）
      const op = G.f[1 - this.idx], dz = op ? op.z - this.z : 0;
      if (op && Math.abs(dz) > .5 && Math.abs(dz) <= CFG.Z_HIT + CFG.Z_TRACK && (op.x - this.x) * this.face > -20 && Math.abs(op.x - this.x) < (m.range * this.ch.scale + (m.advance || 0)) * 1.4 + 80)
        setZ(this, this.z + Math.sign(dz) * Math.min(Math.abs(dz), CFG.Z_TRACK / Math.max(3, m.startup)));
    }
    if (m.dash) {
      const u = this.mt / total; this.x += this.face * m.dash * (m.dist * CFG.MOVE_MUL * (this.gear === 'GR_BOOTS' ? 1.3 : 1) * (MOB[this.ch.mob] || MOB.mid).dash * (this.zoneK === 'wind' ? 1.2 : 1) / total) * 2 * (1 - u);
      if (this.mt % 4 === 1) dust(this.x - this.face * m.dash * 24, 1, this.y);
      if (this.buf && this.mt > 3 && m.dash > 0) { const b = this.buf; this.buf = null; if (this.startMove(b.act)) return; }
      if (this.buf && m.dash < 0 && this.mt > (m.invF || 0) + 1 && !EVADE_ACTS.has(this.buf.act)) { const b = this.buf; this.buf = null; if (this.startMove(b.act)) return; }   // v4.0：后撤步无敌过后可以直接出招
    }
    if (m.side) { if (this.mt === 1) this.stats.sides = (this.stats.sides || 0) + 1; const u = this.mt / total; setZ(this, this.z + m.side * (m.dist / total) * 2 * (1 - u)); if (this.mt % 4 === 1) dust(this.x, 1, this.y); }
    if (m.swap && this.mt === m.startup) swapMark(this);
    if (m.swap && this.mt > m.startup && this.buf && this.buf.act !== 'SIG') { const b = this.buf; this.buf = null; if (this.startMove(b.act)) return; }   // 换到位就能接招
    if (m.teleport && this.mt === m.startup) {
      const op = G.f[1 - this.idx], side = op.x >= this.x ? 1 : -1;
      let nx = op.x + side * 95; if (nx < CFG.WALL_L + 10 || nx > CFG.WALL_R - 10) nx = op.x - side * 95;
      njPuff(this.x, this.y - 100 * this.ch.scale, 1.1);
      this.x = clamp(nx, CFG.WALL_L, CFG.WALL_R); setZ(this, op.z); this.face = op.x >= this.x ? 1 : -1;
      njPuff(this.x, this.y - 100 * this.ch.scale, .9);
      emit('EV_MECH', { who: this.idx, text: '影步' });
    }
    if (!this.grounded || this.vy < 0) {
      phys(this);
      if (this.landed) { if (this.ch.jumper) land(this, m.landLag || CFG.LAND_LAG); else { this.move = null; this.setState('ST_IDLE'); this.vx = 0; this.squash = 7; dust(this.x, 5, this.y); } return; }
    }
    const confirmed = (this.chain || this.blockHit) && this.hitDone && this.mt > m.startup + 1 && !m.finisher;
    const followThrough = m.next && (this.buf?.act === 'L' || this.buf?.act === 'YTURN') &&
      this.grounded && this.mt > act + (m.gap || 0);
    if (this.buf && (confirmed || followThrough) && this.useAttackBuffer()) return;
    if (this.mt >= total) {
      this.move = null; this.setState(this.grounded ? 'ST_IDLE' : this.ch.jumper ? 'ST_AIR' : 'ST_FALL');
      if (m.dash > 0 && !m.dmg && this.grounded && !this.chain && this.inp.held[this.face > 0 ? 'right' : 'left']) { this.runDir = this.face; this.runT = CFG.RUN_DELAY; this.wv = this.face * this.ch.walk * spdMul(this) * CFG.RUN_MUL; }   // v5.9：冲刺完还按着前 = 直接跑
    }
  }
  updPose() {
    const P = this.pose, PO = this.ch.poseSet || POSES; let tgt = PO.idle, k = .22, damp = .62;   // 有的角色有自己的站姿和架势
    switch (this.state) {
      case 'ST_IDLE': { if (this.ctl === 'pup' && PO.ctl) { tgt = PO.ctl; break; } const b = Math.sin(this.t * .06); tgt = { ...PO.idle, lean: PO.idle.lean + b * .035, fF: PO.idle.fF + Math.sin(this.t * .06 + 1) * (this.ch.holdArms ? .03 : .1), bF: PO.idle.bF + b * .08, fT: PO.idle.fT - b * .02 }; k = .16; break; }
      case 'ST_WALK': {
        const s = Math.sin(this.walkPh), c = Math.cos(this.walkPh), I = PO.idle;
        if (this.skidT > 0) {   // v5.9 急停：身子后仰、前脚撑地、手往前稳住
          tgt = this.ch.holdArms ? { ...I, lean: -.08, fT: .6, fS: .42, bT: -.2, bS: -.85 }
            : { ...I, lean: -.14, head: .1, fT: .62, fS: .42, bT: -.18, bS: -.85, fU: 1.45, fF: 2.1, bU: -.55, bF: .5 };
          k = .5; damp = .4; break;
        }
        if (this.running) {   // v5.9 跑步：前倾、大步、抬膝收小腿、曲臂和腿反向摆
          const sw = this.ch.holdArms ? .6 : .8;
          tgt = this.ch.holdArms ? { ...I, lean: I.lean + .16, fT: .12 + s * sw, bT: .12 - s * sw }
            : { ...I, lean: .34, head: -.14, fT: .12 + s * sw, bT: .12 - s * sw, fU: .45 - s * .75, bU: .35 + s * .75 };
          if (!this.ch.holdArms) { tgt.fF = tgt.fU + 1.45; tgt.bF = tgt.bU + 1.45; }   // v7.0：上臂往前最多摆到 1.2、前臂夹角 1.45，拳头到下巴为止（原来能摆过头顶）
          tgt.fS = tgt.fT - (.2 + 1.05 * Math.max(0, c)); tgt.bS = tgt.bT - (.2 + 1.05 * Math.max(0, -c)); k = .45; damp = .45; break;
        }
        tgt = this.ch.holdArms ? { ...PO.idle, lean: PO.idle.lean + .05, fT: .1 + s * .38, bT: -.02 - s * .38 }   // 举着盾走：手臂不甩
          : { ...PO.idle, lean: .14, fT: .05 + s * .45, bT: .05 - s * .45, fU: .95 - s * .2, bU: .55 + s * .2 };
        tgt.fS = tgt.fT - (.15 + .45 * Math.max(0, c)); tgt.bS = tgt.bT - (.15 + .45 * Math.max(0, -c)); k = .35; damp = .5; break;
      }
      case 'ST_GUARD': {
        const G0 = PO.guard, h = this.inp.held, s = h.left || h.right || h.up || h.down ? Math.sin(this.walkPh) * .18 : 0;
        tgt = { ...G0, fT: G0.fT + s, fS: G0.fS + s * .6, bT: G0.bT - s, bS: G0.bS - s * .6 }; k = .45; damp = .45; break;
      }
      case 'ST_FALL': tgt = POSES.stagger; k = .25; break;
      case 'ST_STANCE': tgt = POSES[STANCE[this.ch.stance].pose] || PO.guard; k = .4; damp = .45; break;
      case 'ST_AIR': tgt = this.vy < -4 ? PO.rise || POSES.stagger : this.vy > 4 ? PO.fall || POSES.stagger : PO.apex || POSES.stagger; k = .35; damp = .5; break;
      case 'ST_LAND': tgt = PO.land || POSES.guard; k = .5; damp = .45; break;
      case 'ST_ATTACK': {
        const m = this.move;
        if (m.dash) { tgt = POSES[m.pose]; k = .4; damp = .45; }
        else if (this.mt <= m.startup) { tgt = POSES[m.wpose || m.pose + 'W'] || POSES[m.pose]; k = .42; damp = .4; }
        else if (this.mt <= m.startup + m.active + Math.floor(m.recovery * .4)) { tgt = POSES[m.pose]; k = .62; damp = .38; }
        else {
          const h = this.inp.held, dir = (h.right ? 1 : 0) - (h.left ? 1 : 0);
          const depth = (h.down ? 1 : 0) - (h.up ? 1 : 0);
          const stepIn = this.grounded ? clamp((this.mt - m.startup - m.active - m.recovery * .4) / 6, 0, 1) : 0;
          const lean = dir ? dir * this.face * stepIn : depth ? stepIn * .3 : 0;
          tgt = lean ? { ...PO.idle, lean: PO.idle.lean + lean * .09,
            fT: PO.idle.fT + lean * .19, bT: PO.idle.bT - lean * .14 } : PO.idle;
          k = .2; damp = .58;
        }
        break;
      }
      case 'ST_CHAINED': tgt = this.hitAlt ? POSES.hit : POSES.hit2; k = .55; damp = .45; break;
      case 'ST_STAGGER': case 'ST_REPELLED': tgt = POSES.stagger; k = .3; break;
      case 'ST_CRUSH': tgt = PO.crush || POSES.stagger; k = .3; break;
      case 'ST_KNOCKDOWN': case 'ST_KO': tgt = POSES.down; k = .22; damp = .55; break;
      case 'ST_WAKEUP': tgt = PO.guard; k = .2; break;
      case 'ST_BREAK': tgt = POSES.brk; k = .5; damp = .4; break;
      case 'ST_WIN': tgt = POSES.win; k = .12; damp = .7; break;
    }
    const V = this.pv;
    for (const key of PKEYS) { V[key] = (V[key] || 0) * damp + (tgt[key] - P[key]) * k; P[key] += V[key]; }
  }
  updScarf() {
    const k = skel(this), sc = this.ch.scarf, L = sc.len * this.ch.scale;
    const A = toWorld(this, sc.at === 'head' ? [k.head[0] - 8 * k.s, k.head[1] - 4 * k.s] : k.hip);
    if (this.scarf.length !== sc.n) this.scarf = Array.from({ length: sc.n }, () => [A[0], A[1]]);
    this.scarf[0] = A;
    for (let i = 1; i < sc.n; i++) {
      const p = this.scarf[i], q = this.scarf[i - 1], wind = Math.sin(G.frame * .12 + i) * 1.6;
      p[0] += (q[0] - (this.look || this.face) * L * .95 + wind - p[0]) * .3; p[1] += (q[1] + L * .3 - p[1]) * .3;
      const dx = p[0] - q[0], dy = p[1] - q[1], d = Math.hypot(dx, dy) || 1;
      if (d > L) { p[0] = q[0] + dx / d * L; p[1] = q[1] + dy / d * L; }
    }
  }
}

