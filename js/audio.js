'use strict';
// Web Audio 合成音效与程序化哥特 BGM（无任何音频文件；首次用户交互后初始化）
const AudioSys = {
  ctx: null,
  master: null,
  sfxG: null,
  musG: null,
  muted: false,
  noiseBuf: null,
  last: {},
  musicOn: false,
  step: 0,
  nextT: 0,
  timer: null,
  intensity: 0,
  boss: false,

  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 1;
    this.master.connect(ctx.destination);
    this.sfxG = ctx.createGain();
    this.sfxG.gain.value = 0.5;
    this.sfxG.connect(this.master);
    this.musG = ctx.createGain();
    this.musG.gain.value = 0.3;
    this.musG.connect(this.master);
    const len = ctx.sampleRate;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
  },
  resume() {
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    // 部分移动端浏览器要求在用户手势内实际播放一次声音才算解锁，这里播放一段静音
    if (!this._unlocked && this.ctx.state === 'running') {
      this._unlocked = true;
      try {
        const src = this.ctx.createBufferSource();
        src.buffer = this.ctx.createBuffer(1, 2, this.ctx.sampleRate);
        src.connect(this.master);
        src.start();
      } catch (e) {
        // 忽略：仅影响极少数旧机型的解锁
      }
    }
  },
  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 1;
  },

  // 单音：波形 type，频率 f0→f1，时长 dur，音量 vol；opt: delay/at 起始时间、attack 起音、lp 低通、dest 输出节点
  tone(type, f0, f1, dur, vol, opt = {}) {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = (opt.at || ctx.currentTime) + (opt.delay || 0);
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + (opt.attack || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = o;
    if (opt.lp) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = opt.lp;
      node.connect(f);
      node = f;
    }
    node.connect(g);
    g.connect(opt.dest || this.sfxG);
    o.start(t);
    o.stop(t + dur + 0.05);
  },
  // 噪声爆发：滤波类型 type，频率 f0→f1
  noise(dur, vol, type, f0, f1, opt = {}) {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = (opt.at || ctx.currentTime) + (opt.delay || 0);
    const s = ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    s.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    f.Q.value = opt.q || 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f);
    f.connect(g);
    g.connect(opt.dest || this.sfxG);
    s.start(t);
    s.stop(t + dur + 0.05);
  },

  // 同名音效的最小触发间隔（秒），防止成群敌人时爆音
  THROTTLE: { hit: 0.05, kill: 0.07, gem: 0.04, wand: 0.07, knife: 0.06, whip: 0.14, hurt: 0.15, coin: 0.06, shoot: 0.12, cross: 0.12, axe: 0.18, fire: 0.12, water: 0.2, lightning: 0.15, book: 0.5, heal: 0.2, pick: 0.1 },
  sfx(name) {
    if (!this.ctx || this.muted) return;
    const th = this.THROTTLE[name] || 0.03;
    const now = this.ctx.currentTime;
    if (this.last[name] && now - this.last[name] < th) return;
    this.last[name] = now;
    switch (name) {
      case 'hit':
        this.noise(0.05, 0.1, 'bandpass', 900, 600, { q: 1.2 });
        break;
      case 'crit':
        this.tone('square', 1400, 900, 0.06, 0.08);
        this.noise(0.06, 0.12, 'bandpass', 2000, 1000);
        break;
      case 'kill':
        this.noise(0.09, 0.16, 'lowpass', 600, 200);
        this.tone('sine', 180, 60, 0.09, 0.2);
        break;
      case 'whip':
        this.noise(0.15, 0.3, 'bandpass', 2200, 400, { q: 1.5 });
        break;
      case 'wand':
        this.tone('sine', 900, 340, 0.12, 0.16);
        break;
      case 'knife':
        this.noise(0.05, 0.14, 'highpass', 3200, 5000);
        break;
      case 'axe':
        this.noise(0.22, 0.18, 'lowpass', 800, 180);
        break;
      case 'cross':
        this.tone('triangle', 520, 980, 0.2, 0.12);
        break;
      case 'book':
        this.noise(0.08, 0.06, 'bandpass', 1500, 800);
        break;
      case 'water':
        this.noise(0.28, 0.2, 'lowpass', 1400, 250);
        break;
      case 'lightning':
        this.noise(0.38, 0.45, 'lowpass', 5000, 200);
        this.tone('sawtooth', 95, 38, 0.3, 0.2, { lp: 500 });
        break;
      case 'fire':
        this.noise(0.3, 0.22, 'lowpass', 1000, 180);
        break;
      case 'gem':
        this.tone('sine', 1250, 1900, 0.06, 0.06);
        break;
      case 'coin':
        this.tone('square', 1500, 1500, 0.05, 0.06);
        this.tone('square', 2000, 2000, 0.08, 0.06, { delay: 0.05 });
        break;
      case 'heal':
        this.tone('sine', 600, 1200, 0.3, 0.14);
        break;
      case 'pick':
        this.tone('sine', 500, 800, 0.08, 0.1);
        break;
      case 'hurt':
        this.tone('square', 140, 55, 0.2, 0.3, { lp: 900 });
        this.noise(0.15, 0.28, 'lowpass', 500, 150);
        break;
      case 'shoot':
        this.tone('triangle', 320, 140, 0.15, 0.08);
        break;
      case 'magnet':
        this.tone('sine', 400, 1700, 0.4, 0.14);
        break;
      case 'levelup':
        [587, 698, 880, 1175].forEach((f, i) => this.tone('sine', f, f, 0.14, 0.16, { delay: i * 0.07 }));
        break;
      case 'chest':
        for (let i = 0; i < 6; i++) this.tone('sine', rand(1200, 2400), rand(1600, 3000), 0.12, 0.07, { delay: i * 0.09 });
        break;
      case 'evolve':
        [294, 370, 440, 587, 740].forEach((f) => this.tone('sawtooth', f, f, 1.2, 0.06, { attack: 0.08, lp: 1400 }));
        this.noise(0.8, 0.12, 'lowpass', 3000, 300);
        break;
      case 'boss':
        this.tone('sawtooth', 72, 34, 1.4, 0.35, { attack: 0.05, lp: 320 });
        this.noise(1.0, 0.2, 'lowpass', 220, 80);
        break;
      case 'bossdie':
        this.noise(1.2, 0.4, 'lowpass', 1200, 80);
        this.tone('sawtooth', 160, 30, 1.0, 0.25, { lp: 600 });
        break;
      case 'death':
        this.tone('sawtooth', 220, 28, 2.0, 0.28, { attack: 0.02, lp: 1200 });
        break;
      case 'win':
        [587, 698, 880, 1175, 1400, 1760].forEach((f, i) => this.tone('triangle', f, f, 0.3, 0.14, { delay: i * 0.12 }));
        break;
      case 'click':
        this.tone('sine', 720, 600, 0.05, 0.1);
        break;
      case 'break':
        this.noise(0.2, 0.2, 'highpass', 1800, 900);
        break;
      default:
        break;
    }
  },

  // ---------------- 程序化 BGM：D 小调，8 分音符步进音序器 ----------------
  midi(n) {
    return 440 * Math.pow(2, (n - 69) / 12);
  },
  startMusic() {
    if (!this.ctx || this.musicOn) return;
    this.musicOn = true;
    this.step = 0;
    this.nextT = this.ctx.currentTime + 0.1;
    this.timer = setInterval(() => this.tick(), 50);
  },
  stopMusic() {
    this.musicOn = false;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  },
  setIntensity(n) {
    this.intensity = n;
  },
  tick() {
    const ctx = this.ctx;
    if (!ctx) return;
    const stepDur = 60 / 92 / 2;
    if (this.nextT < ctx.currentTime - 0.5) this.nextT = ctx.currentTime + 0.05;
    while (this.nextT < ctx.currentTime + 0.2) {
      this.schedule(this.step, this.nextT);
      this.step++;
      this.nextT += stepDur;
    }
  },
  schedule(step, t) {
    const bar = (step >> 3) % 8;
    const s = step & 7;
    // 和声进行：Dm Dm Bb Bb Gm Gm A A
    const roots = [38, 38, 34, 34, 31, 31, 33, 33];
    const chords = [[0, 3, 7], [0, 3, 7], [0, 4, 7], [0, 4, 7], [0, 3, 7], [0, 3, 7], [0, 4, 7], [0, 4, 11]];
    const root = roots[bar];
    const ch = chords[bar];
    const inten = this.intensity;
    if (s === 0 || s === 4) this.organ(this.midi(root), t, 0.7, 0.3);
    if (s === 0) this.organ(this.midi(root + 12), t, 2.5, 0.12);
    if (inten >= 1) {
      const idx = [0, 1, 2, 1, 0, 2, 1, 2][s];
      const n = root + 24 + ch[idx] + (s >= 4 ? 12 : 0);
      this.organ(this.midi(n), t, 0.28, 0.055, true);
    }
    if (s === 0 && bar % 2 === 1 && Math.random() < 0.7) {
      const scale = [62, 64, 65, 67, 69, 70, 73, 74, 77];
      this.bell(this.midi(pick(scale)), t, 2.4, 0.1);
    }
    if (inten >= 2 && (s === 0 || s === 3)) this.kick(t, s === 0 ? 0.5 : 0.3);
    if (inten >= 3) this.hat(t, s % 2 ? 0.025 : 0.04);
    if (this.boss && s === 0) this.organ(this.midi(root + 18), t, 2.5, 0.08);
  },
  organ(freq, t, dur, vol, bright) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.05);
    g.gain.setValueAtTime(vol, t + Math.max(0.05, dur - 0.15));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.1);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = bright ? 1900 : 950;
    f.connect(g);
    g.connect(this.musG);
    const mk = (type, fr, v) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = fr;
      const og = ctx.createGain();
      og.gain.value = v;
      o.connect(og);
      og.connect(f);
      o.start(t);
      o.stop(t + dur + 0.2);
    };
    mk('sawtooth', freq, 0.5);
    mk('sawtooth', freq * 1.004, 0.5);
    mk('square', freq / 2, 0.22);
  },
  bell(freq, t, dur, vol) {
    const ctx = this.ctx;
    const mk = (fr, v) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = fr;
      const g = ctx.createGain();
      g.gain.setValueAtTime(v, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g);
      g.connect(this.musG);
      o.start(t);
      o.stop(t + dur + 0.05);
    };
    mk(freq, vol);
    mk(freq * 2.76, vol * 0.3);
  },
  kick(t, vol) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(115, t);
    o.frequency.exponentialRampToValueAtTime(38, t + 0.22);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
    o.connect(g);
    g.connect(this.musG);
    o.start(t);
    o.stop(t + 0.3);
  },
  hat(t, vol) {
    const ctx = this.ctx;
    const s = ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 7000;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
    s.connect(f);
    f.connect(g);
    g.connect(this.musG);
    s.start(t);
    s.stop(t + 0.06);
  },
};
