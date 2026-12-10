/* ============================================================
   运行时
   ============================================================ */
const EMPTY = { held: {}, pressed: {} };
const G = {
  page: 'PG_TITLE', prev: null, mode: 'cpu', demo: false, running: false, paused: false, autoP1: false,
  f: [], ai: [], stage: 'STG_01', round: 1, roundsToWin: CFG.ROUNDS_TO_WIN, timer: 0, rs: 'RS_INTRO', rsT: 0, winner: null,
  hitstop: 0, slow: 0, shake: 0, flash: 0, parts: [], pops: [], banner: null, frame: 0,
  log: [], dummy: 'stand', ents: [], cam: { x: 640, z: 1, ly: 0 }, camT: { cx: 640, z: 1, fy: 446, ly: 0 }, liftT: 0,
  sel: { p1: 'CH_JIN', p2: 'CH_LAN', g1: 'GR_NONE', g2: 'GR_NONE', a1: 'AS_ARCHER', a2: 'AS_HOUND', stage: 'STG_01', dummy: 'stand', arena: 'AR_CLASSIC', ai: '1' }, lastOpts: null,
  mvTab: 'CH_JIN', cxTab: 'pages',
};
const isHuman = f => !G.demo && (G.mode === 'online' ? f.idx === LS.me : f.idx === 0 ? !G.autoP1 : G.mode === 'pvp');
const isLocal1 = f => f.idx === (LS.on ? LS.me : 0), kmOf = f => KEYMAP[f.idx && !LS.on ? 'P2' : 'P1'];
function emit(ev, d) {
  if (G.mode === 'train' && !G.demo) { G.log.unshift(`${ev}${d && d.text ? ' · ' + d.text : ''}`); G.log.length = Math.min(G.log.length, 7); }
  (HOOKS[ev] || []).forEach(fn => { try { fn(d); } catch (e) { console.error(e); } });
}

/* ---------- 输入 ---------- */
const Input = {
  held: new Set(), taps: new Set(), touchHeld: {}, touchTaps: new Set(), touchAt: {}, at: {}, n: 0,
  pendingLight: { P1: 0, P2: 0 },
  tapLight(pid) {
    // 浏览器一次交付多次轻击时保留次数，每个模拟输入帧只取一次。衍的轻击链最长四段。
    this.pendingLight[pid] = Math.min(4, this.pendingLight[pid] + 1);
  },
  read(pid) {
    const map = KEYMAP[pid], r = { held: {}, pressed: {} };
    for (const k in map) { r.held[k] = map[k].some(c => this.held.has(c)); r.pressed[k] = map[k].some(c => this.taps.has(c)); }
    if (pid === 'P1') { for (const k in this.touchHeld) if (this.touchHeld[k]) r.held[k] = true; for (const k of this.touchTaps) r.pressed[k] = true; }
    if (this.pendingLight[pid] > 0) {
      r.pressed.l = true;
      this.pendingLight[pid]--;
    }
    // 合并键盘和触屏后再解决方向冲突，模拟层只收到最后按下的一侧。
    const last = key => Math.max(pid === 'P1' && this.touchHeld[key] ? this.touchAt[key] || 0 : 0,
      ...map[key].map(code => this.held.has(code) ? this.at[code] || 0 : 0));
    for (const [a, b] of [['left', 'right'], ['up', 'down']]) if (r.held[a] && r.held[b]) {
      const ignored = last(a) > last(b) ? b : a;
      r.held[ignored] = r.pressed[ignored] = false;
    }
    return r;
  },
  endFrame(discardLight = false) {
    this.taps.clear(); this.touchTaps.clear();
    if (discardLight) this.pendingLight.P1 = this.pendingLight.P2 = 0;
  },
  clear() { this.held.clear(); this.endFrame(true); this.touchHeld = {}; $$('#touch button').forEach(b => b.classList.remove('on')); try { stickReset(); } catch (e) {} },
};

/* ---------- 音效（WebAudio 合成，无外部文件） ---------- */
const SFX = {
  c: null,
  init() {
    if (this.c) { if (this.c.state === 'suspended') this.c.resume(); return; }
    try {
      const C = window.AudioContext || window.webkitAudioContext; this.c = new C();
      this.m = this.c.createGain(); this.m.gain.value = CFG.SFX_VOLUME * .0045; this.m.connect(this.c.destination);
      const n = this.c.sampleRate; this.nb = this.c.createBuffer(1, n, n); const d = this.nb.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { this.c = null; }
  },
  volume() {
    if (this.c) this.m.gain.setTargetAtTime(CFG.SOUND ? CFG.SFX_VOLUME * .0045 : 0, this.c.currentTime, .025);
  },
  noise(t, dur, type, freq, vol, q = 1) {
    const s = this.c.createBufferSource(), f = this.c.createBiquadFilter(), g = this.c.createGain();
    s.buffer = this.nb; f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.m); s.start(t); s.stop(t + dur + .05);
  },
  tone(t, f0, f1, dur, type, vol) {
    const o = this.c.createOscillator(), g = this.c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g); g.connect(this.m); o.start(t); o.stop(t + dur + .05);
  },
  play(k, p = 0) {
    if (!CFG.SOUND || !CFG.SFX_VOLUME || !this.c || G.demo) return;
    const t = this.c.currentTime;
    switch (k) {
      case 'swing': this.noise(t, .08, 'bandpass', 900 + p * 8, .1, 1.3); break;
      case 'hit': this.tone(t, 170, 46, .16, 'sine', .45 + Math.min(.4, p / 200)); this.noise(t, .07, 'lowpass', 2400, .32); break;
      case 'block': this.tone(t, 1100, 700, .05, 'square', .07); this.noise(t, .05, 'highpass', 3000, .16); break;
      case 'commit': this.tone(t, 92, 34, .6, 'sine', .7); [0, 4, 7].forEach((s, i) => { const f = 196 * Math.pow(2, (s + p * 2) / 12); this.tone(t + .02 * i, f, f, .7, 'triangle', .07); }); this.noise(t, .25, 'lowpass', 900, .28); break;
      case 'break': this.noise(t, .7, 'highpass', 2800, .42); this.tone(t, 1500, 180, .5, 'sawtooth', .07); this.tone(t, 80, 30, .7, 'sine', .7); break;
      case 'finish': this.tone(t, 120, 28, 1, 'sine', .9); this.noise(t, .5, 'lowpass', 1400, .5); this.tone(t + .05, 330, 110, .8, 'triangle', .11); break;
      case 'heal': this.tone(t, 880, 880, .25, 'sine', .14); this.tone(t + .06, 1320, 1320, .3, 'sine', .11); break;
      case 'crush': this.noise(t, .3, 'bandpass', 600, .5, 2); this.tone(t, 200, 60, .3, 'square', .13); break;
      case 'ko': this.tone(t, 70, 25, 1.6, 'sine', .9); this.noise(t, 1, 'lowpass', 600, .4); break;
      case 'round': this.tone(t, 196, 196, 1.2, 'triangle', .16); this.tone(t, 294, 294, 1.2, 'triangle', .1); break;
      case 'ui': this.tone(t, 660, 660, .05, 'square', .04); break;
      case 'parry': this.tone(t, 1760, 1760, .25, 'sine', .14); this.tone(t, 2640, 2640, .3, 'sine', .08); this.noise(t, .08, 'highpass', 5000, .2); break;
      case 'dash': this.noise(t, .14, 'bandpass', 600, .14, .8); break;
      case 'assist': this.tone(t, 392, 523, .18, 'triangle', .12); this.tone(t + .08, 523, 659, .2, 'triangle', .1); break;
      case 'ember': this.noise(t, .35, 'lowpass', 1800, .35); this.tone(t, 220, 60, .3, 'sawtooth', .06); break;
      case 'freeze': this.tone(t, 2200, 1400, .35, 'sine', .12); this.tone(t + .03, 3300, 2600, .3, 'triangle', .06); this.noise(t, .25, 'highpass', 6000, .2); break;
      case 'zap': this.noise(t, p ? .35 : .08, 'bandpass', 3200, p ? .45 : .1, 3); this.tone(t, p ? 120 : 900, p ? 40 : 300, p ? .4 : .08, 'sawtooth', p ? .18 : .035); break;
      case 'burn': this.noise(t, .5, 'lowpass', 900, .4); this.tone(t, 110, 330, .5, 'sawtooth', .08); break;
      case 'wall': this.tone(t, 90, 30, .45, 'sine', .7); this.noise(t, .3, 'lowpass', 900, .45); break;
      case 'throw': this.noise(t, .18, 'bandpass', 500, .3, .8); this.tone(t + .05, 140, 50, .25, 'sine', .45); break;
      case 'falcon': this.tone(t, 2400, 1700, .25, 'sawtooth', .05); this.tone(t + .12, 2200, 1500, .2, 'sawtooth', .04); break;
      case 'monk': this.tone(t, 180, 175, 1.1, 'sine', .3); this.tone(t, 360, 352, .9, 'triangle', .08); break;
    }
  },
};

