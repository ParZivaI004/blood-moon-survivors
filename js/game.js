'use strict';
// 游戏主体：状态机、主循环、战斗逻辑、刷怪与难度、成长、渲染
const Game = {
  canvas: null,
  ctx: null,
  W: 0,
  H: 0,
  S: 3,
  VW: 0,
  VH: 0,
  viewR: 0,
  LS: 4, // 光照画布缩小倍率
  k: 1, // 设备像素倍率（画布按 CSS 尺寸的 k 倍渲染）
  quality: 2, // 画质档位 2/1/0，帧率持续过低时自动下调
  fpsAcc: 0,
  fpsAccN: 0,
  touch: false,
  lightCv: null,
  lctx: null,
  state: 'title', // title | select | power | help | playing | paused | levelup | chest | dying | dead | victory
  run: null,
  p: null,
  options: [],
  clock: 0,
  acc: 0,
  fps: 60,
  frames: 0,
  fpsT: 0,
  speedMul: 1,
  auto: false,
  god: false,
  debug: false,
  sheet: false,
  startMin: 0,
  grid: new Grid(32),
  lights: [],
  props: [],
  ox: 0,
  oy: 0,
  selChar: 'victor',
  _cand: [],

  init() {
    const q = new URLSearchParams(location.search);
    this.speedMul = clamp(parseFloat(q.get('speed')) || 1, 1, 50);
    this.auto = q.get('auto') === '1';
    this.god = q.get('god') === '1';
    this.debug = q.get('debug') === '1';
    this.sheet = q.get('sheet') === '1';
    this.startMin = clamp(parseFloat(q.get('t')) || 0, 0, 40);
    Save.load();
    AudioSys.muted = !!Save.data.muted;
    this.canvas = document.getElementById('game');
    this.ctx = this.canvas.getContext('2d', { alpha: false });
    this.lightCv = document.createElement('canvas');
    this.lctx = this.lightCv.getContext('2d');
    this.touch = window.matchMedia ? window.matchMedia('(pointer: coarse)').matches : 'ontouchstart' in window;
    CONFIG.ENEMY_CAP = this.touch ? 700 : 1500;
    window.addEventListener('resize', () => {
      clearTimeout(this._rz);
      this._rz = setTimeout(() => this.resize(), 120);
    });
    this.resize();
    Input.init(this.canvas);
    this.selChar = Save.data.lastChar || 'victor';
    this.runMode = Save.data.mode === 'fast' ? 'fast' : 'standard';
    // 失焦 / 切后台时自动暂停，避免玩家不在时角色站着挨打
    window.addEventListener('blur', () => {
      if (this.state === 'playing' && !this.auto) this.togglePause();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state === 'playing' && !this.auto) this.togglePause();
    });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  },

  // 画质档位：2 完整 → 1（关雾、降光照分辨率、敌人上限 450）→ 0（再关血迹、敌人上限 300）
  setQuality(q) {
    this.quality = q;
    CONFIG.ENEMY_CAP = q >= 2 ? (this.touch ? 700 : 1500) : q === 1 ? 450 : 300;
    this.LS = q >= 2 ? 4 : 6;
    this.resize();
  },

  resize() {
    this._dpr = window.devicePixelRatio || 1;
    const cssW = Math.max(1, window.innerWidth);
    const cssH = Math.max(1, window.innerHeight);
    // 基础缩放：逻辑视野约 640x360 个原生像素（竖屏相应变窄）
    const base = clamp(Math.round(Math.min(cssW / 640, cssH / 360)), 2, 6);
    // 设备像素倍率 k：让画布按屏幕真实分辨率渲染（上限 2 倍，受像素预算约束），高分屏上像素画更锐利；
    // k 必须使 base*k 为整数，否则像素块会忽大忽小
    let k = 1;
    if (this.quality >= 2) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      k = Math.floor(dpr * base + 1e-6) / base;
      const budget = this.touch ? 2.2e6 : 4.8e6;
      while (k > 1 && cssW * k * cssH * k > budget) k = Math.floor((k - 1e-6) * base - 1e-6) / base;
      if (k < 1) k = 1;
    }
    this.k = k;
    this.S = Math.round(base * k);
    this.W = Math.round(cssW * k);
    this.H = Math.round(cssH * k);
    this.canvas.width = this.W;
    this.canvas.height = this.H;
    this.VW = Math.ceil(this.W / this.S);
    this.VH = Math.ceil(this.H / this.S);
    this.viewR = Math.hypot(this.VW, this.VH) / 2;
    this.lightCv.width = Math.ceil(this.W / this.LS);
    this.lightCv.height = Math.ceil(this.H / this.LS);
    Sprites.bake(this.S);
    NumFont.bake(this.S);
    World.bake(this.S, this.W, this.H);
    this.ctx.imageSmoothingEnabled = false;
  },

  frame(dt) {
    this.clock += dt;
    this.frames++;
    this.fpsT += dt;
    if (this.fpsT >= 0.5) {
      this.fps = Math.round(this.frames / this.fpsT);
      this.frames = 0;
      this.fpsT = 0;
    }
    const st = this.state;
    // 设备像素倍率可能在窗口跨屏拖动或浏览器缩放时变化，且不保证触发 resize 事件：每帧做一次廉价校验
    if ((window.devicePixelRatio || 1) !== this._dpr) this.resize();
    // 帧率监测：游玩中持续低于 40 帧则自动降一档画质（本次页面内只降不升，刷新后恢复）
    if (st === 'playing' && this.speedMul === 1) {
      this.fpsAcc += dt;
      this.fpsAccN++;
      if (this.fpsAcc >= 3) {
        if (this.fpsAccN / this.fpsAcc < 40 && this.quality > 0) this.setQuality(this.quality - 1);
        this.fpsAcc = 0;
        this.fpsAccN = 0;
      }
    } else {
      this.fpsAcc = 0;
      this.fpsAccN = 0;
    }
    if (st === 'playing') {
      const step = 1 / 60;
      this.acc += dt * this.speedMul;
      let n = 0;
      const maxN = Math.ceil(this.speedMul * 8);
      while (this.acc >= step && n < maxN) {
        this.update(step);
        this.acc -= step;
        n++;
        if (this.state !== 'playing') {
          this.acc = 0;
          break;
        }
      }
      if (this.acc > step * 4) this.acc = 0;
    } else if (st === 'dying') {
      const r = this.run;
      r.deathT -= dt;
      this.updateFxOnly(dt);
      if (r.deathT <= 0) this.finishRun(false);
    }
    this.render(dt);
    UI.tick();
  },

  onKey(code) {
    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }
    if (code === 'Escape' || code === 'KeyP') {
      if (this.state === 'playing' || this.state === 'paused') this.togglePause();
      else if (this.state === 'levelup' && UI.banishMode) UI.toggleBanish();
      else if (this.state === 'help' || this.state === 'select' || this.state === 'power') {
        AudioSys.sfx('click');
        UI.showTitle();
      }
      return;
    }
    if (this.state === 'levelup' && /^Digit[1-4]$/.test(code)) {
      const i = +code.slice(5) - 1;
      if (UI.banishMode) this.banish(i);
      else this.choose(i);
    } else if (this.state === 'chest' && (code === 'Enter' || code === 'Space')) this.closeChest();
    else if ((this.state === 'dead' || this.state === 'victory') && code === 'Enter') this.newRun(this.run.char.id);
  },

  toggleMute() {
    AudioSys.init();
    AudioSys.setMuted(!AudioSys.muted);
    Save.data.muted = AudioSys.muted;
    Save.save();
    UI.syncMute();
  },

  // ================= 一局的生命周期 =================
  newRun(charId) {
    const c = CHARS.find((x) => x.id === charId) || CHARS[0];
    Ent.resetAll();
    World.destroyed.clear();
    this.grid.clear();
    const p = {
      x: 0, y: 0, r: CONFIG.PLAYER_R, hp: c.hp, maxHp: c.hp, level: 1, xp: 0, xpNext: 5, face: 1, mx: 1, my: 0,
      animT: 0, moving: false, iframes: 0, hurt: 0, revived: 0, bonusHp: 0, stats: null, weapons: [], passives: [],
    };
    const fast = this.runMode === 'fast';
    const run = {
      char: c, time: 0, kills: 0, coins: 0, dmgDealt: 0, chests: 0, gems: 0, p, spawnT: 0.5, waveIdx: 0, eventIdx: 0,
      swarms: [], bosses: [], delays: [], cam: { x: -this.VW / 2, y: -this.VH / 2, shake: 0 }, pending: 0,
      banished: new Set(), rerollsUsed: 0, banishesUsed: 0, deathT: 0, enemyCount: 0, bossAlive: false,
      fast, length: fast ? 600 : 1800, diffScale: fast ? 3 : 1, waves: WAVES, events: EVENTS,
    };
    if (fast) {
      // 急速模式：波次与事件时间轴压缩到 1/3，难度曲线同步压缩，经验 x3 保持成长对齐
      run.waves = WAVES.map((w) => ({ int: w.int, n: w.n, types: w.types, until: w.until / 3 }));
      run.events = EVENTS.map((e) => Object.assign({}, e, { t: e.t / 3 }));
    }
    this.run = run;
    this.p = p;
    this.recalcStats();
    p.hp = p.maxHp;
    this.addWeapon(c.weapon);
    if (this.startMin > 0) {
      run.time = Math.min(this.startMin * 60, run.length - 40);
      run.eventIdx = run.events.findIndex((e) => e.t > run.time);
      if (run.eventIdx < 0) run.eventIdx = run.events.length;
      while (run.waveIdx < run.waves.length - 1 && run.time >= run.waves[run.waveIdx].until) run.waveIdx++;
    }
    this.state = 'playing';
    this.acc = 0;
    this.selChar = c.id;
    Save.data.lastChar = c.id;
    Save.save();
    AudioSys.init();
    AudioSys.resume();
    AudioSys.startMusic();
    AudioSys.setIntensity(0);
    AudioSys.boss = false;
    UI.startRun();
    if (fast) UI.toast('急速模式：10 分钟生存战');
  },

  toMenu() {
    this.run = null;
    this.state = 'title';
    AudioSys.stopMusic();
    UI.showTitle();
  },

  // 根据角色、永久强化与被动遗物，从零重算玩家属性
  recalcStats() {
    const p = this.p;
    const c = this.run.char;
    const pw = Save.data.pw;
    const m = c.mods;
    const st = {
      might: 1 + (m.might || 0) + 0.05 * (pw.might || 0),
      armor: (m.armor || 0) + (pw.armor || 0),
      maxHpMul: 1 + (m.maxHp || 0) + 0.1 * (pw.maxHp || 0),
      speedMul: c.speed + (m.speed || 0) + 0.04 * (pw.speed || 0),
      magnet: 1 + (m.magnet || 0) + 0.2 * (pw.magnet || 0),
      luck: 1 + (m.luck || 0) + 0.08 * (pw.luck || 0),
      growth: 1 + (m.growth || 0) + 0.06 * (pw.growth || 0),
      cooldown: Math.max(CONFIG.COOLDOWN_FLOOR, 1 + (m.cooldown || 0) - 0.03 * (pw.cooldown || 0)),
      amount: pw.amount || 0,
      projSpeed: 1 + (m.projSpeed || 0),
      area: 1 + (m.area || 0),
      duration: 1,
      regen: (m.regen || 0) + 0.1 * (pw.regen || 0),
      greed: 1 + 0.1 * (pw.greed || 0),
      crit: CONFIG.CRIT,
      revives: pw.revive || 0,
      rerolls: pw.reroll || 0,
      banishes: pw.banish || 0,
    };
    for (const ps of p.passives) PASSIVES[ps.id].apply(st, ps.level);
    st.crit = CONFIG.CRIT + 0.1 * (st.luck - 1);
    const oldMax = p.maxHp || c.hp;
    const ratio = p.hp / oldMax;
    const newMax = Math.round(c.hp * st.maxHpMul) + p.bonusHp;
    const gained = newMax - oldMax;
    p.maxHp = newMax;
    p.hp = gained > 0 ? Math.min(newMax, p.hp + gained) : Math.min(newMax, Math.round(newMax * ratio));
    p.stats = st;
  },

  addWeapon(id) {
    const w = Weapons.create(id);
    w.slot = this.p.weapons.length;
    this.p.weapons.push(w);
    return w;
  },

  xpFor(level) {
    return level < 20 ? 5 + (level - 1) * 10 : level < 40 ? 195 + (level - 20) * 13 : level < 60 ? 455 + (level - 40) * 16 : 775 + (level - 60) * 10;
  },

  gainXP(v) {
    const p = this.p;
    p.xp += v;
    let up = false;
    while (p.xp >= p.xpNext) {
      p.xp -= p.xpNext;
      p.level++;
      p.xpNext = this.xpFor(p.level);
      this.run.pending++;
      up = true;
    }
    if (up) {
      AudioSys.sfx('levelup');
      this.addFx('ring', p.x, p.y - 4, { life: 0.6, r: 46 });
      if (this.state === 'playing') this.levelUp();
    }
  },

  // ================= 升级三选一 =================
  genOptions() {
    const p = this.p;
    const r = this.run;
    const opts = [];
    for (const w of p.weapons) if (w.level < Weapons.maxLevel(w.def)) opts.push({ type: 'w', id: w.id, wt: 110 });
    for (const ps of p.passives) if (ps.level < PASSIVES[ps.id].max) opts.push({ type: 'p', id: ps.id, wt: 110 });
    if (p.weapons.length < CONFIG.WAVE_SLOTS) {
      for (const id in WEAPONS) {
        const d = WEAPONS[id];
        if (!d.evoOf && !p.weapons.some((w) => w.id === id)) opts.push({ type: 'wn', id, wt: d.weight });
      }
    }
    if (p.passives.length < CONFIG.PASSIVE_SLOTS) {
      for (const id in PASSIVES) if (!p.passives.some((x) => x.id === id)) opts.push({ type: 'pn', id, wt: PASSIVES[id].weight });
    }
    const pool = opts.filter((o) => !r.banished.has(o.id));
    if (!pool.length) return [{ type: 'heal' }, { type: 'gold' }, { type: 'hp' }];
    const n = Math.min(pool.length, Math.random() < (p.stats.luck - 1) * 0.5 ? 4 : 3);
    const out = [];
    const cand = pool.slice();
    while (out.length < n && cand.length) {
      const o = weightedPick(cand, (x) => x.wt);
      cand.splice(cand.indexOf(o), 1);
      out.push(o);
    }
    return out;
  },

  levelUp() {
    const r = this.run;
    if (r.pending <= 0) {
      this.state = 'playing';
      return;
    }
    this.state = 'levelup';
    this.options = this.genOptions();
    UI.showLevelUp(this.options);
  },

  choose(i) {
    if (this.state !== 'levelup') return;
    const o = this.options[i];
    if (!o) return;
    AudioSys.sfx('click');
    this.applyOption(o);
    this.run.pending--;
    UI.hideLevelUp();
    this.afterChoice();
  },

  skip() {
    if (this.state !== 'levelup') return;
    AudioSys.sfx('click');
    this.run.pending--;
    UI.hideLevelUp();
    this.afterChoice();
  },

  reroll() {
    if (this.state !== 'levelup' || this.p.stats.rerolls <= this.run.rerollsUsed) return;
    this.run.rerollsUsed++;
    AudioSys.sfx('click');
    this.options = this.genOptions();
    UI.showLevelUp(this.options);
  },

  banish(i) {
    if (this.state !== 'levelup' || this.p.stats.banishes <= this.run.banishesUsed) return;
    const o = this.options[i];
    if (!o || !o.id) return;
    this.run.banished.add(o.id);
    this.run.banishesUsed++;
    AudioSys.sfx('click');
    this.options = this.genOptions();
    if (this.options.length === 1 && this.options[0].type === 'heal') UI.banishMode = false;
    UI.showLevelUp(this.options);
  },

  afterChoice() {
    if (this.state === 'levelup') this.state = 'playing';
    UI.hideScreens();
    if (this.run.pending > 0) this.levelUp();
    else this.state = 'playing';
  },

  applyOption(o) {
    const p = this.p;
    switch (o.type) {
      case 'w': {
        const w = p.weapons.find((x) => x.id === o.id);
        if (w) Weapons.setLevel(w, w.level + 1);
        break;
      }
      case 'wn':
        this.addWeapon(o.id);
        break;
      case 'p': {
        const ps = p.passives.find((x) => x.id === o.id);
        if (ps) ps.level++;
        this.recalcStats();
        break;
      }
      case 'pn':
        p.passives.push({ id: o.id, level: 1 });
        this.recalcStats();
        break;
      case 'heal':
        this.heal(30);
        break;
      case 'gold':
        this.run.coins += 25;
        break;
      case 'hp':
        p.bonusHp += 10;
        this.recalcStats();
        break;
      default:
        break;
    }
  },

  heal(n) {
    const p = this.p;
    if (p.hp >= p.maxHp) return;
    p.hp = Math.min(p.maxHp, p.hp + n);
    this.addText(p.x, p.y - 22, '+' + n, 'heal');
    AudioSys.sfx('heal');
  },

  // ================= 宝箱与进化 =================
  openChest() {
    const r = this.run;
    const p = this.p;
    this.state = 'chest';
    r.chests++;
    AudioSys.sfx('chest');
    const luck = p.stats.luck;
    const rewards = [];
    const eligible = p.weapons.filter((w) => w.level >= Weapons.maxLevel(w.def) && w.def.evo && p.passives.some((ps) => ps.id === w.def.evoReq));
    if (eligible.length) {
      const w = pick(eligible);
      this.evolve(w);
      rewards.push({ type: 'evolve', id: w.def.evo, name: WEAPONS[w.def.evo].name, icon: WEAPONS[w.def.evo].icon });
    }
    const roll = Math.random();
    const n = rewards.length ? (roll < 0.15 * luck ? 5 : roll < 0.4 * luck ? 3 : 1) : roll < 0.1 * luck ? 3 : 1;
    let guard = 0;
    while (rewards.length < n && guard++ < 60) {
      const cands = [];
      for (const w of p.weapons) if (w.level < Weapons.maxLevel(w.def) && !rewards.some((x) => x.id === w.id)) cands.push({ type: 'w', id: w.id });
      for (const ps of p.passives) if (ps.level < PASSIVES[ps.id].max && !rewards.some((x) => x.id === ps.id)) cands.push({ type: 'p', id: ps.id });
      if (!cands.length) break;
      const o = pick(cands);
      this.applyOption(o);
      rewards.push(o);
    }
    const gold = Math.round((5 + randInt(0, 8) * rewards.length) * luck * p.stats.greed);
    r.coins += gold;
    this.heal(10);
    UI.showChest(rewards, gold);
  },

  closeChest() {
    if (this.state !== 'chest') return;
    AudioSys.sfx('click');
    UI.hideScreens();
    this.state = 'playing';
    if (this.run.pending > 0) this.levelUp();
  },

  evolve(w) {
    const p = this.p;
    const idx = p.weapons.indexOf(w);
    const evoId = w.def.evo;
    const nw = Weapons.create(evoId);
    nw.slot = w.slot;
    nw.cd = 0.2;
    p.weapons[idx] = nw;
    AudioSys.sfx('evolve');
    UI.banner(WEAPONS[evoId].name + ' 觉醒');
    this.addFx('ring', p.x, p.y - 4, { life: 1.0, r: 70 });
    return nw;
  },

  // ================= 暂停 / 结算 =================
  togglePause() {
    if (this.state === 'playing') {
      this.state = 'paused';
      UI.showPause();
      AudioSys.sfx('click');
    } else if (this.state === 'paused') {
      this.state = 'playing';
      UI.hideScreens();
      AudioSys.sfx('click');
    }
  },

  abandon() {
    AudioSys.sfx('click');
    UI.hideScreens();
    this.finishRun(false);
  },

  die() {
    if (this.god) {
      this.p.hp = this.p.maxHp;
      return;
    }
    this.state = 'dying';
    this.run.deathT = 1.8;
    this.run.cam.shake = 8;
    AudioSys.stopMusic();
    AudioSys.sfx('death');
    this.blood(this.p.x, this.p.y, 30, true);
  },

  finishRun(victory) {
    const r = this.run;
    const save = Save.data;
    const st = r.p.stats;
    let gold = Math.round((r.coins + Math.floor(r.kills / 20) + Math.floor(r.time / 30)) * st.greed);
    if (victory) gold += 500;
    save.gold += gold;
    save.total.runs++;
    save.total.kills += r.kills;
    let record = false;
    if (r.time > save.best.time) {
      save.best.time = r.time;
      record = true;
    }
    if (r.kills > save.best.kills) save.best.kills = r.kills;
    if (r.p.level > save.best.level) save.best.level = r.p.level;
    if (victory) {
      save.best.wins++;
      record = true;
    }
    Save.save();
    AudioSys.stopMusic();
    if (victory) AudioSys.sfx('win');
    this.state = victory ? 'victory' : 'dead';
    UI.showOver(victory, gold, record);
  },

  // ================= 每帧更新 =================
  diff() {
    const m = this.run ? (this.run.time / 60) * (this.run.diffScale || 1) : 0;
    return { hp: 1 + 0.18 * m + 0.006 * m * m, dmg: 1 + 0.045 * m, speed: 1 + Math.min(0.3, m * 0.008) };
  },

  schedule(delay, fn) {
    this.run.delays.push({ t: delay, fn });
  },

  update(dt) {
    const r = this.run;
    const p = this.p;
    const st = p.stats;
    r.time += dt;
    this.updateSpawns(dt);
    if (this.auto) this.autoPilot(dt);
    const ax = Input.axis();
    let mx = ax.x;
    let my = ax.y;
    const ml = Math.hypot(mx, my);
    p.moving = ml > 0.01;
    if (p.moving) {
      if (ml > 1) {
        mx /= ml;
        my /= ml;
      }
      if (Math.abs(mx) > 0.1) p.face = mx > 0 ? 1 : -1;
      p.mx = mx / ml;
      p.my = my / ml;
      p.animT += dt * 9;
    }
    const spd = CONFIG.PLAYER_SPEED * st.speedMul;
    p.x += mx * spd * dt;
    p.y += my * spd * dt;
    p.iframes = Math.max(0, p.iframes - dt);
    p.hurt = Math.max(0, p.hurt - dt);
    if (st.regen > 0 && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + st.regen * dt);

    for (let i = r.delays.length - 1; i >= 0; i--) {
      const d = r.delays[i];
      d.t -= dt;
      if (d.t <= 0) {
        r.delays.splice(i, 1);
        d.fn();
      }
    }

    for (let i = 0; i < p.weapons.length; i++) Weapons.update(this, p.weapons[i], dt);
    this.updateProjectiles(dt);

    const grid = this.grid;
    grid.clear();
    const ents = Ent.enemies.items;
    let count = 0;
    for (let i = 0; i < ents.length; i++) {
      const e = ents[i];
      if (!e.active) continue;
      grid.insert(e);
      count++;
    }
    r.enemyCount = count;
    this.separate(count);
    this.updateEnemies(dt);
    if (this.state !== 'playing') return;
    this.updateBullets(dt);
    this.updateZones(dt);
    this.updateGems(dt);
    if (this.state !== 'playing') return;
    this.updatePickups(dt);
    if (this.state !== 'playing') return;
    this.updateFxOnly(dt);

    const cam = r.cam;
    const k = 1 - Math.exp(-8 * dt);
    cam.x += (p.x - this.VW / 2 - cam.x) * k;
    cam.y += (p.y - this.VH / 2 - cam.y) * k;
    cam.shake = Math.max(0, cam.shake - dt * 14);

    const m = (r.time / 60) * (r.diffScale || 1);
    let boss = false;
    for (let i = 0; i < r.bosses.length; i++) {
      const b = r.bosses[i];
      if (!b.active || b.dead) r.bosses.splice(i--, 1);
      else boss = true;
    }
    r.bossAlive = boss;
    AudioSys.boss = boss;
    const inten = boss ? 4 : m < 3 ? 0 : m < 10 ? 1 : m < 20 ? 2 : 3;
    if (inten !== AudioSys.intensity) AudioSys.setIntensity(inten);
  },

  updateFxOnly(dt) {
    const items = Ent.parts.items;
    for (let i = 0; i < items.length; i++) {
      const q = items[i];
      if (!q.active) continue;
      q.t += dt;
      if (q.t >= q.life) {
        Ent.parts.release(q);
        continue;
      }
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.vx *= 0.92;
      q.vy *= 0.92;
    }
    const tx = Ent.texts.items;
    for (let i = 0; i < tx.length; i++) {
      const q = tx[i];
      if (!q.active) continue;
      q.t += dt;
      if (q.t >= q.life) {
        Ent.texts.release(q);
        continue;
      }
      q.y += q.vy * dt;
    }
    const fx = Ent.fx.items;
    for (let i = 0; i < fx.length; i++) {
      const q = fx[i];
      if (!q.active) continue;
      q.t += dt;
      if (q.t >= q.life) Ent.fx.release(q);
    }
    const dc = Ent.decals.items;
    for (let i = 0; i < dc.length; i++) {
      const q = dc[i];
      if (!q.active) continue;
      q.t += dt;
      if (q.t >= q.life) Ent.decals.release(q);
    }
    if (this.run) this.run.cam.shake = Math.max(0, this.run.cam.shake - dt * 14);
  },

  // ---------- 刷怪 ----------
  updateSpawns(dt) {
    const r = this.run;
    const t = r.time;
    while (r.eventIdx < r.events.length && t >= r.events[r.eventIdx].t) {
      this.runEvent(r.events[r.eventIdx]);
      r.eventIdx++;
    }
    for (let i = r.swarms.length - 1; i >= 0; i--) {
      const s = r.swarms[i];
      if (t > s.until) {
        r.swarms.splice(i, 1);
        continue;
      }
      s.acc += dt * s.rate;
      while (s.acc >= 1) {
        s.acc--;
        this.spawnAround(s.enemy);
      }
    }
    const w = r.waves[r.waveIdx];
    r.spawnT -= dt;
    if (r.spawnT <= 0) {
      r.spawnT += w.int;
      const n = randInt(w.n[0], w.n[1]);
      for (let i = 0; i < n; i++) {
        const type = weightedPick(w.types, (x) => x[1])[0];
        this.spawnAround(type);
      }
      if (t >= w.until && r.waveIdx < r.waves.length - 1) {
        r.waveIdx++;
        r.spawnT = Math.min(r.spawnT, r.waves[r.waveIdx].int);
      }
    }
  },

  runEvent(ev) {
    const p = this.p;
    const R = this.viewR;
    switch (ev.type) {
      case 'ring':
        for (let i = 0; i < ev.n; i++) {
          const a = (i / ev.n) * TAU;
          this.spawnEnemy(ev.enemy, p.x + Math.cos(a) * (R + 16), p.y + Math.sin(a) * (R + 16));
        }
        if (ev.msg) UI.banner(ev.msg);
        AudioSys.sfx('boss');
        break;
      case 'swarm':
        this.run.swarms.push({ enemy: ev.enemy, until: this.run.time + ev.dur, rate: ev.n / ev.dur, acc: 0 });
        if (ev.msg) UI.banner(ev.msg);
        break;
      case 'elite': {
        const e = this.spawnAround(ev.enemy, true);
        if (e) {
          e.hp = e.maxHp = e.def.hp * ev.hpMul * this.diff().hp;
          e.name = ev.name;
          this.run.bosses.push(e);
        }
        UI.banner(ev.name + ' 降临');
        AudioSys.sfx('boss');
        this.run.cam.shake = 6;
        break;
      }
      case 'reaper': {
        const e = this.spawnAround('reaper', true);
        if (e) {
          e.hp = e.maxHp = ENEMIES.reaper.hp * this.diff().hp;
          e.name = '死神';
          e.boss = true;
          e.elite = false;
          this.run.bosses.push(e);
        }
        if (ev.msg) UI.banner(ev.msg);
        AudioSys.sfx('boss');
        this.run.cam.shake = 6;
        break;
      }
      default:
        break;
    }
  },

  spawnAround(type, elite) {
    const a = rand(TAU);
    const R = this.viewR + rand(10, 60);
    return this.spawnEnemy(type, this.p.x + Math.cos(a) * R, this.p.y + Math.sin(a) * R, elite);
  },

  spawnEnemy(type, x, y, elite) {
    let e = Ent.enemies.count < CONFIG.ENEMY_CAP ? Ent.enemies.alloc() : null;
    if (!e && elite) {
      // 敌人满池时驱逐离刷新点最远的一只普通敌人，保证精英/Boss 必定刷新
      const ents = Ent.enemies.items;
      let victim = null;
      let bd = -1;
      for (let i = 0; i < ents.length; i++) {
        const it = ents[i];
        if (!it.active || it.dead || it.boss || it.elite) continue;
        const d2 = (it.x - x) * (it.x - x) + (it.y - y) * (it.y - y);
        if (d2 > bd) {
          bd = d2;
          victim = it;
        }
      }
      if (victim) {
        Ent.enemies.release(victim);
        e = Ent.enemies.alloc();
      }
    }
    if (!e) return null;
    const d = ENEMIES[type];
    const m = this.diff();
    e.type = type;
    e.def = d;
    e.x = x;
    e.y = y;
    e.r = d.r * (elite ? 1.8 : 1);
    e.hp = e.maxHp = d.hp * m.hp;
    e.speed = d.speed * (elite ? 0.85 : 1) * rand(0.92, 1.08);
    e.dmg = d.dmg * m.dmg * (elite ? 2 : 1);
    e.elite = !!elite;
    e.boss = false;
    e.t = rand(0, 10);
    e.ph = rand(0, TAU);
    e.dir = Math.random() < 0.5 ? 1 : -1;
    e.kx = 0;
    e.ky = 0;
    e.flash = 0;
    e.dead = false;
    e.state = 0;
    e.stateT = rand(1, 2);
    e.shootT = rand(1, 2.5);
    e.la = 0;
    e.face = 1;
    e.name = '';
    e.hitT.fill(-99);
    return e;
  },

  // 同格内相邻敌人的轻量分离，避免完全重叠（限制每只每帧的检查数）
  separate(count) {
    const limit = count > 900 ? 3 : 6;
    for (const arr of this.grid.map.values()) {
      const len = arr.length;
      if (len < 2) continue;
      for (let i = 0; i < len; i++) {
        const a = arr[i];
        if (a.def.ghost || a.dead) continue;
        for (let j = i + 1, e = Math.min(len, i + 1 + limit); j < e; j++) {
          const b = arr[j];
          if (b.def.ghost || b.dead) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const md = a.r + b.r;
          const d2 = dx * dx + dy * dy;
          if (d2 >= md * md) continue;
          let nx;
          let ny;
          let d;
          if (d2 < 0.0001) {
            const ang = rand(TAU);
            nx = Math.cos(ang);
            ny = Math.sin(ang);
            d = 0;
          } else {
            d = Math.sqrt(d2);
            nx = dx / d;
            ny = dy / d;
          }
          const push = (md - d) * 0.3;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }
  },

  updateEnemies(dt) {
    const p = this.p;
    const spMul = this.diff().speed;
    const ents = Ent.enemies.items;
    const far = this.viewR * 2.5 + 200;
    for (let i = 0; i < ents.length; i++) {
      const e = ents[i];
      if (!e.active) continue;
      if (e.dead) {
        Ent.enemies.release(e);
        continue;
      }
      e.t += dt;
      if (e.flash > 0) e.flash -= dt;
      const def = e.def;
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      let a = Math.atan2(dy, dx);
      let sp = e.speed;
      const b = def.behavior;
      if (b === 'lunge') {
        e.stateT -= dt;
        if (e.state === 0) {
          sp *= 0.7;
          if (e.stateT <= 0 && d < 240) {
            e.state = 1;
            e.stateT = 0.45;
            e.la = a;
          }
        } else {
          a = e.la;
          sp *= 2.6;
          if (e.stateT <= 0) {
            e.state = 0;
            e.stateT = rand(1.2, 2.2);
          }
        }
      } else if (b === 'zigzag') {
        a += Math.sin(e.t * 9) * 0.55;
      } else if (b === 'drift') {
        a += Math.sin(e.t * 2 + e.ph) * 0.6;
        sp *= 0.85 + 0.3 * Math.sin(e.t * 3 + e.ph);
      } else if (b === 'shoot') {
        const kd = def.keepDist;
        if (d < kd) {
          a += Math.PI;
          sp *= 0.7;
        } else if (d < kd + 90) {
          a += (Math.PI / 2) * e.dir;
          sp *= 0.5;
        }
        e.shootT -= dt;
        if (e.shootT <= 0 && d < 340) {
          e.shootT = def.shootCd;
          this.enemyShoot(e, def);
        }
      } else if (b === 'reaper') {
        e.stateT -= dt;
        if (e.stateT <= 0) {
          e.stateT = 5;
          this.reaperRing(e);
        }
      }
      const decay = Math.exp(-9 * dt);
      e.x += (Math.cos(a) * sp * spMul + e.kx) * dt;
      e.y += (Math.sin(a) * sp * spMul + e.ky) * dt;
      e.kx *= decay;
      e.ky *= decay;
      if (dx !== 0) e.face = dx < 0 ? -1 : 1;
      if (d < e.r + p.r + 1) this.damagePlayer(e.dmg);
      else if (d > far) {
        const an = rand(TAU);
        const R = this.viewR + rand(10, 60);
        e.x = p.x + Math.cos(an) * R;
        e.y = p.y + Math.sin(an) * R;
      }
    }
  },

  enemyShoot(e, def) {
    const p = this.p;
    const base = Math.atan2(p.y - e.y, p.x - e.x);
    const n = def.bullets;
    AudioSys.sfx('shoot');
    for (let i = 0; i < n; i++) {
      const a = base + (i - (n - 1) / 2) * 0.25;
      const b = Ent.bullets.alloc();
      if (!b) return;
      b.x = e.x;
      b.y = e.y - 4;
      b.vx = Math.cos(a) * def.bspeed;
      b.vy = Math.sin(a) * def.bspeed;
      b.r = n > 1 ? 4 : 3;
      b.dmg = def.bdmg * this.diff().dmg;
      b.t = 0;
      b.life = 4.5;
      b.sprite = def.bullet;
    }
  },

  reaperRing(e) {
    AudioSys.sfx('shoot');
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      const b = Ent.bullets.alloc();
      if (!b) return;
      b.x = e.x;
      b.y = e.y - 4;
      b.vx = Math.cos(a) * 60;
      b.vy = Math.sin(a) * 60;
      b.r = 4;
      b.dmg = 30 * this.diff().dmg;
      b.t = 0;
      b.life = 5;
      b.sprite = 'ebolt';
    }
  },

  updateBullets(dt) {
    const p = this.p;
    const items = Ent.bullets.items;
    for (let i = 0; i < items.length; i++) {
      const b = items[i];
      if (!b.active) continue;
      b.t += dt;
      if (b.t >= b.life) {
        Ent.bullets.release(b);
        continue;
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const dx = p.x - b.x;
      const dy = p.y - b.y;
      const rr = b.r + p.r;
      if (dx * dx + dy * dy < rr * rr) {
        this.damagePlayer(b.dmg);
        Ent.bullets.release(b);
      }
    }
  },

  damagePlayer(dmg) {
    const p = this.p;
    if (p.iframes > 0 || this.state !== 'playing') return;
    const d = Math.max(1, Math.round(dmg - p.stats.armor));
    p.hp -= d;
    p.iframes = CONFIG.IFRAMES;
    p.hurt = 0.6;
    this.run.cam.shake = Math.max(this.run.cam.shake, 4);
    this.addText(p.x, p.y - 22, String(d), 'hurt');
    AudioSys.sfx('hurt');
    if (p.hp <= 0) {
      if (p.revived < p.stats.revives) {
        p.revived++;
        p.hp = Math.round(p.maxHp * 0.5);
        p.iframes = 2.5;
        p.hurt = 0;
        UI.toast('复活');
        this.addFx('ring', p.x, p.y - 4, { life: 1, r: 60 });
        AudioSys.sfx('evolve');
      } else this.die();
    }
  },

  // ---------- 伤害与死亡 ----------
  damageEnemy(e, dmg, o = {}) {
    if (e.dead) return false;
    const st = this.p.stats;
    let d = dmg * st.might;
    let crit = false;
    if (Math.random() < (o.crit || 0)) {
      d *= CONFIG.CRIT_MULT;
      crit = true;
    }
    d = Math.max(1, Math.round(d));
    e.hp -= d;
    e.flash = 0.08;
    this.run.dmgDealt += d;
    if (o.kb) {
      const a = Math.atan2(e.y - this.p.y, e.x - this.p.x);
      const k = o.kb * 8 * (1 - (e.def.kbRes || 0));
      e.kx += Math.cos(a) * k;
      e.ky += Math.sin(a) * k;
    }
    this.addText(e.x, e.y - 14, String(d), crit ? 'crit' : 'dmg');
    if (crit) AudioSys.sfx('crit');
    else AudioSys.sfx('hit');
    if (e.hp <= 0) {
      this.killEnemy(e, o);
      return true;
    }
    return false;
  },

  killEnemy(e, o = {}) {
    e.dead = true;
    const r = this.run;
    r.kills++;
    this.blood(e.x, e.y, e.elite || e.boss ? 26 : 5);
    this.addDecal(e.x, e.y, e.elite || e.boss ? 2 : 1);
    if (o.healKill) this.heal(o.healKill);
    const def = e.def;
    if (def.boss) {
      this.finishRun(true);
      return;
    }
    if (e.elite) {
      this.spawnPickup('chest', e.x, e.y);
      this.spawnGem(e.x, e.y + 6, 50, 3);
      for (let i = 0; i < 8; i++) this.spawnPickup('coin', e.x + rand(-14, 14), e.y + rand(-14, 14));
      AudioSys.sfx('bossdie');
      UI.banner(def.name + ' 已被讨伐');
      r.cam.shake = 6;
      this.addFx('ring', e.x, e.y, { life: 0.8, r: 50 });
      return;
    }
    const luck = this.p.stats.luck;
    if (def.xp === 1) this.spawnGem(e.x, e.y, 1, 1);
    else if (def.xp === 2) {
      if (Math.random() < 0.25 * luck) this.spawnGem(e.x, e.y, 5, 2);
      else this.spawnGem(e.x, e.y, 1, 1);
    } else this.spawnGem(e.x, e.y, 20, 3);
    if (Math.random() < 0.012 * luck * this.p.stats.greed) this.spawnPickup('coin', e.x, e.y);
    else if (Math.random() < 0.003) this.spawnPickup('vial', e.x, e.y);
    else if (Math.random() < 0.0004 * luck) this.spawnPickup('magnet', e.x, e.y);
    AudioSys.sfx('kill');
  },

  // 圆形范围内的敌人；fn 对每个命中的敌人调用
  hitCircle(x, y, R, fn) {
    this.grid.query(x, y, R + 12, (e) => {
      if (e.dead) return;
      const dx = e.x - x;
      const dy = e.y - y;
      const rr = R + e.r;
      if (dx * dx + dy * dy <= rr * rr) fn(e);
    });
  },

  hitBox(x0, y0, x1, y1, fn) {
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    const R = Math.hypot(x1 - x0, y1 - y0) / 2;
    this.grid.query(cx, cy, R + 12, (e) => {
      if (e.dead) return;
      const nx = clamp(e.x, x0, x1);
      const ny = clamp(e.y, y0, y1);
      const dx = e.x - nx;
      const dy = e.y - ny;
      if (dx * dx + dy * dy <= e.r * e.r) fn(e);
    });
  },

  nearestEnemy(x, y, maxD) {
    let best = null;
    let bd = maxD * maxD;
    const ents = Ent.enemies.items;
    for (let i = 0; i < ents.length; i++) {
      const e = ents[i];
      if (!e.active || e.dead) continue;
      const dx = e.x - x;
      const dy = e.y - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bd) {
        bd = d2;
        best = e;
      }
    }
    return best;
  },

  randomOnScreen() {
    const cam = this.run.cam;
    const cand = this._cand;
    cand.length = 0;
    const ents = Ent.enemies.items;
    for (let i = 0; i < ents.length; i++) {
      const e = ents[i];
      if (!e.active || e.dead) continue;
      if (e.x >= cam.x && e.x <= cam.x + this.VW && e.y >= cam.y && e.y <= cam.y + this.VH) cand.push(e);
    }
    return cand.length ? pick(cand) : null;
  },

  // 银鞭挥击：自动锁定最近敌人（无目标时随机方向），沿目标轴前后交替的旋转矩形判定
  lash(w, idx, e) {
    const p = this.p;
    const len = 44 * e.area;
    const hh = 16 * e.area;
    const t = this.nearestEnemy(p.x, p.y, 52 * e.area + 30);
    const a = (t ? Math.atan2(t.y - p.y, t.x - p.x) + (idx % 2 === 1 ? Math.PI : 0) : rand(TAU));
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const cx = p.x + ca * (8 + len / 2);
    const cy = p.y - 10 + sa * (8 + len / 2);
    let healed = 0;
    this.grid.query(cx, cy, len / 2 + hh + 16, (en) => {
      if (en.dead) return;
      const dx = en.x - cx;
      const dy = en.y - cy;
      const lx = dx * ca + dy * sa; // 沿鞭击方向的投影
      const ly = -dx * sa + dy * ca; // 垂直于鞭击方向的投影
      if (Math.abs(lx) <= len / 2 + en.r && Math.abs(ly) <= hh + en.r) {
        this.damageEnemy(en, e.dmg, { crit: e.crit, kb: e.kb });
        if (e.healHit && healed < 8) healed += e.healHit;
      }
    });
    if (healed) this.heal(healed);
    const halfW = Math.abs(ca) * (len / 2 + 4) + Math.abs(sa) * (hh + 6);
    const halfH = Math.abs(sa) * (len / 2 + 4) + Math.abs(ca) * (hh + 6);
    this.hitPropsBox(cx - halfW, cy - halfH, cx + halfW, cy + halfH);
    this.addFx('lash', p.x, p.y - 10, { len, hh, life: 0.18, a });
  },

  // 闪电：小范围溅射；进化后延迟再落一次
  strike(w, target, e, n) {
    const x = target.x;
    const y = target.y;
    AudioSys.sfx('lightning');
    this.addFx('bolt', x, y, { life: 0.28, seed: randInt(0, 9999) });
    this.run.cam.shake = Math.max(this.run.cam.shake, 2);
    this.hitCircle(x, y, 14 * e.area, (en) => this.damageEnemy(en, e.dmg, { crit: e.crit }));
    if (w.def.repeat && n < w.def.repeat) {
      this.schedule(0.22, () => {
        if (target.active && !target.dead) this.strike(w, target, e, n + 1);
      });
    }
  },

  // ---------- 投射物 ----------
  spawnProj(o) {
    const pr = Ent.projs.alloc();
    if (!pr) return null;
    pr.x = o.x;
    pr.y = o.y;
    pr.kind = o.kind || 'straight';
    pr.sprite = o.sprite;
    pr.r = o.r || 3;
    pr.t = 0;
    pr.life = o.life || 1;
    pr.dmg = o.dmg || 0;
    pr.pierce = o.pierce || 1;
    pr.crit = o.crit || 0;
    pr.kb = o.kb || 0;
    pr.slot = o.slot || 0;
    pr.hits.length = 0;
    pr.grav = o.grav || 0;
    pr.spin = o.spin || 0;
    pr.rspin = o.spin2 || o.spin || 0;
    pr.rot = 0;
    pr.returning = false;
    pr.flyT = o.flyT || 0;
    pr.wobble = !!o.wobble;
    pr.zone = o.zone || null;
    pr.trail = o.trail || null;
    pr.light = o.light || null;
    pr.hitProps = true;
    pr.rad = o.rad || 0;
    pr.spd = o.spd || 0;
    pr.cx = o.cx || 0;
    pr.cy = o.cy || 0;
    pr.speed = o.speed || 0;
    if (o.a !== undefined) {
      pr.a = o.a;
      pr.vx = Math.cos(o.a) * (o.speed || 0);
      pr.vy = Math.sin(o.a) * (o.speed || 0);
    } else {
      pr.vx = o.vx || 0;
      pr.vy = o.vy || 0;
      pr.a = Math.atan2(pr.vy, pr.vx);
    }
    return pr;
  },

  updateProjectiles(dt) {
    const p = this.p;
    const items = Ent.projs.items;
    for (let i = 0; i < items.length; i++) {
      const pr = items[i];
      if (!pr.active) continue;
      pr.t += dt;
      if (pr.kind === 'flask') {
        pr.x += pr.vx * dt;
        pr.y += pr.vy * dt;
        pr.rot += pr.rspin * dt;
        if (pr.t >= pr.life) {
          this.spawnZone(pr.x, pr.y, pr.zone);
          Ent.projs.release(pr);
          AudioSys.sfx('water');
        }
        continue;
      }
      if (pr.kind === 'boomerang') {
        if (!pr.returning && pr.t >= pr.flyT) {
          pr.returning = true;
          pr.hits.length = 0;
        }
        if (pr.returning) {
          const dx = p.x - pr.x;
          const dy = p.y - 6 - pr.y;
          const d = Math.hypot(dx, dy) || 1;
          const acc = 900;
          pr.vx += (dx / d) * acc * dt;
          pr.vy += (dy / d) * acc * dt;
          const sp = Math.hypot(pr.vx, pr.vy);
          const mx = pr.speed * 1.6;
          if (sp > mx) {
            pr.vx *= mx / sp;
            pr.vy *= mx / sp;
          }
          if (d < 10 && pr.t > pr.flyT + 0.2) {
            Ent.projs.release(pr);
            continue;
          }
        }
      }
      if (pr.kind === 'spiral') {
        pr.rad += pr.spd * dt;
        pr.a += pr.spin * dt;
        pr.x = pr.cx + Math.cos(pr.a) * pr.rad;
        pr.y = pr.cy + Math.sin(pr.a) * pr.rad;
        pr.rot += pr.rspin * dt;
      } else if (pr.wobble) {
        const a = pr.a + Math.sin(pr.t * 9) * 0.55;
        pr.x += Math.cos(a) * pr.speed * dt;
        pr.y += Math.sin(a) * pr.speed * dt;
      } else {
        if (pr.grav) pr.vy += pr.grav * dt;
        pr.x += pr.vx * dt;
        pr.y += pr.vy * dt;
        pr.rot += pr.rspin * dt;
      }
      if (pr.kind === 'rotate') pr.rot = pr.a + Math.PI / 2;
      if (pr.t >= pr.life) {
        Ent.projs.release(pr);
        continue;
      }
      if (pr.trail && Math.random() < 0.5) this.addParts(pr.x, pr.y, 1, [pr.trail], 10, 0.3, 1);
      if (pr.dmg > 0) {
        let removed = false;
        const hits = pr.hits;
        const r = pr.r;
        this.grid.query(pr.x, pr.y, r + 12, (e) => {
          if (removed || e.dead) return;
          const dx = e.x - pr.x;
          const dy = e.y - pr.y;
          const rr = r + e.r;
          if (dx * dx + dy * dy > rr * rr) return;
          for (let k = 0; k < hits.length; k++) if (hits[k] === e) return;
          this.damageEnemy(e, pr.dmg, { crit: pr.crit, kb: pr.kb, slot: pr.slot });
          if (pr.pierce <= 1) {
            removed = true;
            return;
          }
          pr.pierce--;
          hits.push(e);
          if (hits.length > 48) hits.shift();
        });
        if (removed) {
          this.addParts(pr.x, pr.y, 2, ['#ffffff'], 40, 0.2, 1);
          Ent.projs.release(pr);
          continue;
        }
      }
      if (this.props.length) this.hitProps(pr.x, pr.y, pr.r + 2);
    }
  },

  spawnZone(x, y, z) {
    if (!z) return;
    const zn = Ent.zones.alloc();
    if (!zn) return;
    zn.x = x;
    zn.y = y;
    zn.r = z.r;
    zn.dmg = z.dmg;
    zn.t = 0;
    zn.life = z.life;
    zn.tick = z.tick;
    zn.slot = z.slot;
    zn.drift = !!z.drift;
    zn.color = z.color || 'holy';
    zn.crit = z.crit || 0;
  },

  updateZones(dt) {
    const time = this.run.time;
    const items = Ent.zones.items;
    for (let i = 0; i < items.length; i++) {
      const z = items[i];
      if (!z.active) continue;
      z.t += dt;
      if (z.t >= z.life) {
        Ent.zones.release(z);
        continue;
      }
      if (z.drift) {
        const dx = this.p.x - z.x;
        const dy = this.p.y - z.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d > 30) {
          z.x += (dx / d) * 18 * dt;
          z.y += (dy / d) * 18 * dt;
        }
      }
      this.hitCircle(z.x, z.y, z.r, (e) => {
        if (time - e.hitT[z.slot] >= z.tick) {
          e.hitT[z.slot] = time;
          this.damageEnemy(e, z.dmg, { crit: z.crit });
        }
      });
    }
  },

  // ---------- 掉落物 ----------
  spawnGem(x, y, v, tier) {
    const pool = Ent.gems;
    const g = pool.alloc();
    if (!g) {
      let oldest = null;
      for (const it of pool.items) {
        if (it.active && (!oldest || it.t > oldest.t)) oldest = it;
      }
      if (oldest) oldest.v += v;
      return;
    }
    g.x = x + rand(-3, 3);
    g.y = y + rand(-2, 2);
    g.v = v;
    g.tier = tier;
    g.t = 0;
    g.pull = false;
    g.sp = 0;
  },

  spawnPickup(kind, x, y) {
    const k = Ent.pickups.alloc();
    if (!k) return;
    k.x = x;
    k.y = y;
    k.kind = kind;
    k.t = 0;
  },

  updateGems(dt) {
    const p = this.p;
    const items = Ent.gems.items;
    const mr = CONFIG.MAGNET * p.stats.magnet;
    const mr2 = mr * mr;
    for (let i = 0; i < items.length; i++) {
      const g = items[i];
      if (!g.active) continue;
      g.t += dt;
      const dx = p.x - g.x;
      const dy = p.y - 4 - g.y;
      const d2 = dx * dx + dy * dy;
      if (!g.pull && d2 < mr2) g.pull = true;
      if (g.pull) {
        const d = Math.sqrt(d2) || 1;
        g.sp = Math.min(600, g.sp + 700 * dt);
        const step = g.sp * dt;
        if (step >= d) {
          this.collectGem(g);
          continue;
        }
        g.x += (dx / d) * step;
        g.y += (dy / d) * step;
      } else if (d2 < 81) {
        this.collectGem(g);
      }
    }
  },

  collectGem(g) {
    Ent.gems.release(g);
    this.run.gems++;
    AudioSys.sfx('gem');
    this.addParts(g.x, g.y, 1, ['#7ee7f0'], 20, 0.25, 1);
    const v = g.v * (this.run.fast ? 3 : 1);
    this.gainXP(Math.max(1, Math.round(v * this.p.stats.growth)));
  },

  updatePickups(dt) {
    const p = this.p;
    const items = Ent.pickups.items;
    for (let i = 0; i < items.length; i++) {
      const k = items[i];
      if (!k.active) continue;
      k.t += dt;
      const dx = p.x - k.x;
      const dy = p.y - k.y;
      if (dx * dx + dy * dy < 100) {
        this.collectPickup(k);
        if (this.state !== 'playing') return;
      }
    }
  },

  collectPickup(k) {
    const st = this.p.stats;
    Ent.pickups.release(k);
    switch (k.kind) {
      case 'coin': {
        const n = Math.max(1, Math.round(st.greed));
        this.run.coins += n;
        AudioSys.sfx('coin');
        this.addText(k.x, k.y - 10, '+' + n, 'gold');
        break;
      }
      case 'vial':
        this.heal(CONFIG.CHEST_HEAL);
        break;
      case 'magnet':
        for (const g of Ent.gems.items) if (g.active) g.pull = true;
        AudioSys.sfx('magnet');
        UI.toast('引魂灯：吸附全部经验');
        break;
      case 'chest':
        this.openChest();
        break;
      default:
        break;
    }
  },

  // 可破坏烛台：被武器触碰即碎，掉落金币/经验/补给
  hitProps(x, y, r) {
    const props = this.props;
    for (let i = props.length - 1; i >= 0; i--) {
      const pr = props[i];
      const dx = pr.x - x;
      const dy = pr.y - y;
      if (dx * dx + dy * dy < (r + 6) * (r + 6)) this.breakProp(i);
    }
  },

  hitPropsBox(x0, y0, x1, y1) {
    const props = this.props;
    for (let i = props.length - 1; i >= 0; i--) {
      const pr = props[i];
      if (pr.x >= x0 - 4 && pr.x <= x1 + 4 && pr.y >= y0 - 8 && pr.y <= y1 + 8) this.breakProp(i);
    }
  },

  breakProp(i) {
    const pr = this.props[i];
    this.props.splice(i, 1);
    World.destroyed.add(pr.key);
    AudioSys.sfx('break');
    this.addParts(pr.x, pr.y - 8, 8, ['#f3d77a', '#c9a44a', '#d8d2e0'], 50, 0.5, 1);
    const roll = Math.random();
    if (roll < 0.5) this.spawnPickup('coin', pr.x, pr.y);
    else if (roll < 0.72) this.spawnGem(pr.x, pr.y, 5, 2);
    else if (roll < 0.85) this.spawnPickup('vial', pr.x, pr.y);
    else if (roll < 0.88) this.spawnPickup('magnet', pr.x, pr.y);
    else for (let k = 0; k < 3; k++) this.spawnPickup('coin', pr.x + rand(-6, 6), pr.y + rand(-6, 6));
  },

  // ---------- 粒子 / 数字 / 特效 ----------
  addParts(x, y, n, colors, speed, life, size) {
    for (let i = 0; i < n; i++) {
      const q = Ent.parts.alloc();
      if (!q) return;
      const a = rand(TAU);
      const s = rand(speed * 0.3, speed);
      q.x = x;
      q.y = y;
      q.vx = Math.cos(a) * s;
      q.vy = Math.sin(a) * s * 0.7 - speed * 0.2;
      q.t = 0;
      q.life = rand(life * 0.6, life);
      q.color = pick(colors);
      q.size = size;
    }
  },

  blood(x, y, n) {
    this.addParts(x, y - 4, n, ['#a31621', '#7a0f18', '#c8232f'], 60, 0.45, 1);
  },

  addDecal(x, y, size) {
    const d = Ent.decals.alloc();
    if (!d) return;
    d.x = x + rand(-3, 3);
    d.y = y + rand(-2, 2);
    d.v = randInt(0, 2);
    d.t = 0;
    d.life = 12;
    d.s = size * rand(0.8, 1.3);
  },

  addText(x, y, str, color) {
    const t = Ent.texts.alloc();
    if (!t) return;
    t.x = x + rand(-5, 5);
    t.y = y;
    t.vy = -30;
    t.t = 0;
    t.life = 0.75;
    t.str = str;
    t.color = color;
  },

  addFx(kind, x, y, o = {}) {
    const f = Ent.fx.alloc();
    if (!f) return;
    f.kind = kind;
    f.x = x;
    f.y = y;
    f.t = 0;
    f.life = o.life || 0.2;
    f.dir = o.dir || 1;
    f.len = o.len || 0;
    f.hh = o.hh || 0;
    f.a = o.a || 0;
    f.r = o.r || 40;
    f.seed = o.seed || 0;
  },

  // ---------- 自动驾驶（?auto=1 调试/挂机用） ----------
  autoPilot(dt) {
    const p = this.p;
    const a = this._auto || (this._auto = { wx: 0, wy: 0, wt: 0 });
    let fx = 0;
    let fy = 0;
    this.grid.query(p.x, p.y, 70, (e) => {
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const d2 = dx * dx + dy * dy + 4;
      fx += (dx / d2) * 60;
      fy += (dy / d2) * 60;
    });
    let tx = null;
    let td = 1e9;
    for (const g of Ent.gems.items) {
      if (!g.active) continue;
      const d2 = (g.x - p.x) * (g.x - p.x) + (g.y - p.y) * (g.y - p.y);
      if (d2 < td) {
        td = d2;
        tx = g;
      }
    }
    for (const k of Ent.pickups.items) {
      if (!k.active) continue;
      const d2 = ((k.x - p.x) * (k.x - p.x) + (k.y - p.y) * (k.y - p.y)) * 0.3;
      if (d2 < td) {
        td = d2;
        tx = k;
      }
    }
    if (tx) {
      const d = Math.sqrt(td) || 1;
      if (d > 6) {
        fx += ((tx.x - p.x) / d) * 0.6;
        fy += ((tx.y - p.y) / d) * 0.6;
      }
    } else {
      // 没有可收集的目标时主动逼近最近的敌人（武器自动开火），避免一味逃逸导致输出落空
      const en = this.nearestEnemy(p.x, p.y, 400);
      if (en) {
        const d = Math.hypot(en.x - p.x, en.y - p.y) || 1;
        if (d > 40) {
          fx += ((en.x - p.x) / d) * 0.8;
          fy += ((en.y - p.y) / d) * 0.8;
        }
      }
    }
    a.wt -= dt;
    if (a.wt <= 0) {
      a.wt = rand(0.6, 1.6);
      a.wx = rand(-1, 1);
      a.wy = rand(-1, 1);
    }
    fx += a.wx * 0.3;
    fy += a.wy * 0.3;
    const l = Math.hypot(fx, fy);
    Input.auto = l > 0.01 ? { x: fx / l, y: fy / l } : { x: 0, y: 0 };
  },

  // ================= 渲染 =================
  render(dt) {
    const ctx = this.ctx;
    const W = this.W;
    const H = this.H;
    const S = this.S;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    if (this.sheet) {
      this.renderSheet();
      return;
    }
    if (!this.run) {
      World.drawMenu(ctx, this);
      return;
    }
    const r = this.run;
    const p = this.p;
    const cam = r.cam;
    const sh = cam.shake > 0.2 ? cam.shake : 0;
    this.ox = Math.round((cam.x + (sh ? rand(-sh, sh) : 0)) * S);
    this.oy = Math.round((cam.y + (sh ? rand(-sh, sh) : 0)) * S);
    this.lights.length = 0;
    World.drawGround(ctx, this.ox, this.oy, this);
    if (this.quality >= 1) this.renderDecals(ctx);
    World.drawDecor(ctx, this.ox, this.oy, this);
    this.lights.push({ x: p.x, y: p.y - 4, r: 250 });
    this.renderGems(ctx);
    this.renderPickups(ctx);
    this.renderEnemies(ctx);
    this.renderPlayer(ctx);
    this.renderAuras(ctx);
    this.renderZones(ctx);
    this.renderProjs(ctx);
    this.renderBullets(ctx);
    this.renderFx(ctx);
    this.renderParts(ctx);
    this.renderTexts(ctx);
    World.drawLighting(ctx, this);
    if (this.quality >= 1) World.drawFog(ctx, this);
    ctx.drawImage(World.vignette, 0, 0);
    this.renderEnemyUnlit(ctx);
    if (p.hurt > 0) {
      ctx.fillStyle = 'rgba(160,10,20,' + ((p.hurt / 0.6) * 0.35).toFixed(3) + ')';
      ctx.fillRect(0, 0, W, H);
    }
    if (p.hp / p.maxHp < 0.3 && this.state !== 'dead') {
      const pulse = 0.5 + 0.5 * Math.sin(this.clock * 6);
      ctx.fillStyle = 'rgba(120,8,16,' + (0.12 + pulse * 0.18).toFixed(3) + ')';
      ctx.fillRect(0, 0, W, H);
    }
    if (this.debug) this.renderDebug(ctx);
  },

  sx(x) {
    return Math.round(x * this.S) - this.ox;
  },
  sy(y) {
    return Math.round(y * this.S) - this.oy;
  },

  renderDecals(ctx) {
    const S = this.S;
    for (const d of Ent.decals.items) {
      if (!d.active) continue;
      const img = World.decals[d.v];
      const a = Math.min(1, (d.life - d.t) / 2);
      ctx.globalAlpha = a;
      const w = img.width * d.s;
      const h = img.height * d.s;
      ctx.drawImage(img, this.sx(d.x) - w / 2, this.sy(d.y) - h / 2, w, h);
    }
    ctx.globalAlpha = 1;
  },

  renderGems(ctx) {
    const S = this.S;
    for (const g of Ent.gems.items) {
      if (!g.active) continue;
      const spr = Sprites.get(g.tier === 3 ? 'gem_b' : g.tier === 2 ? 'gem_m' : 'gem_s');
      const img = spr.frames[0].img;
      const bob = Math.floor(Math.sin(this.clock * 5 + g.x) * 1.5) * S;
      const sx = this.sx(g.x);
      const sy = this.sy(g.y);
      if (sx < -40 || sx > this.W + 40 || sy < -40 || sy > this.H + 40) continue;
      ctx.drawImage(img, sx - (img.width >> 1), sy - img.height + S + bob);
    }
  },

  renderPickups(ctx) {
    const S = this.S;
    for (const k of Ent.pickups.items) {
      if (!k.active) continue;
      const spr = Sprites.get(k.kind === 'vial' ? 'vial' : k.kind === 'coin' ? 'coin' : k.kind === 'magnet' ? 'lantern' : 'chest');
      const img = spr.frames[0].img;
      const bob = k.kind === 'chest' ? 0 : Math.floor(Math.sin(this.clock * 4 + k.x) * 1.5) * S;
      const sx = this.sx(k.x);
      const sy = this.sy(k.y);
      ctx.drawImage(img, sx - (img.width >> 1), sy - img.height + S + bob);
      if (k.kind === 'chest') {
        const gl = 0.5 + 0.5 * Math.sin(this.clock * 4);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.35 * gl;
        const pr = 26 * S;
        ctx.drawImage(World.glowImg, sx - pr, sy - 8 * S - pr, pr * 2, pr * 2);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        this.lights.push({ x: k.x, y: k.y, r: 40, warm: true, glow: 1.2 });
      } else if (k.kind === 'magnet') this.lights.push({ x: k.x, y: k.y, r: 30, cool: true });
    }
  },

  renderEnemies(ctx) {
    const ents = Ent.enemies.items;
    const shImg = World.shadowImg;
    const S = this.S;
    // sx/sy 已是屏幕坐标（0..W/0..H），剔除边界必须基于屏幕尺寸而非相机偏移 ox
    const camL = -64 * S;
    const camR = this.W + 64 * S;
    const camT = -64 * S;
    const camB = this.H + 64 * S;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < ents.length; i++) {
        const e = ents[i];
        if (!e.active) continue;
        const sx = this.sx(e.x);
        const sy = this.sy(e.y);
        if (sx < camL || sx > camR || sy < camT || sy > camB) continue;
        const sc = e.elite || e.boss ? 2 : 1;
        if (pass === 0) {
          ctx.globalAlpha = 0.5;
          ctx.drawImage(shImg, sx - (shImg.width >> 1) * sc, sy - (shImg.height >> 1), shImg.width * sc, shImg.height * (sc * 0.8));
          ctx.globalAlpha = 1;
          continue;
        }
        const sp = Sprites.get(e.def.sprite);
        const f = sp.frames[(Math.floor(e.t * e.def.anim) + i) % sp.frames.length];
        const img = e.flash > 0 ? f.white : e.face < 0 ? f.flip : f.img;
        const wpx = img.width * sc;
        const hpx = img.height * sc;
        if (e.boss) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.45 + 0.15 * Math.sin(this.clock * 5);
          const pr = 34 * S;
          ctx.drawImage(World.redImg, sx - pr, sy - 14 * S - pr, pr * 2, pr * 2);
          ctx.globalAlpha = 1;
          ctx.globalCompositeOperation = 'source-over';
          this.lights.push({ x: e.x, y: e.y, r: 60, cool: true, ga: 0.1 });
        }
        ctx.globalAlpha = sp.alpha;
        ctx.drawImage(img, sx - (wpx >> 1), sy - hpx + 2 * S, wpx, hpx);
        ctx.globalAlpha = 1;
        if (e.elite || e.boss) {
          const bw = 34 * S;
          ctx.fillStyle = '#120c1a';
          ctx.fillRect(sx - bw / 2, sy - hpx - S, bw, 3 * S);
          ctx.fillStyle = '#a31621';
          ctx.fillRect(sx - bw / 2 + S, sy - hpx, (bw - 2 * S) * Math.max(0, e.hp / e.maxHp), S);
        }
      }
    }
  },

  // 暗部可读性兜底：在光照与晕影之上以低透明度重绘可见敌人，保证远处的怪物始终可辨认
  renderEnemyUnlit(ctx) {
    const ents = Ent.enemies.items;
    const W = this.W;
    const H = this.H;
    const S = this.S;
    ctx.globalAlpha = 0.35;
    for (let i = 0; i < ents.length; i++) {
      const e = ents[i];
      if (!e.active) continue;
      const sx = this.sx(e.x);
      const sy = this.sy(e.y);
      if (sx < -64 * S || sx > W + 64 * S || sy < -64 * S || sy > H + 64 * S) continue;
      const sp = Sprites.get(e.def.sprite);
      const f = sp.frames[(Math.floor(e.t * e.def.anim) + i) % sp.frames.length];
      const img = e.flash > 0 ? f.white : e.face < 0 ? f.flip : f.img;
      const sc = e.elite || e.boss ? 2 : 1;
      ctx.drawImage(img, sx - ((img.width * sc) >> 1), sy - img.height * sc + 2 * S, img.width * sc, img.height * sc);
    }
    ctx.globalAlpha = 1;
  },

  renderPlayer(ctx) {
    const p = this.p;
    const S = this.S;
    const sx = this.sx(p.x);
    const sy = this.sy(p.y);
    const shImg = World.shadowImg;
    ctx.globalAlpha = 0.5;
    ctx.drawImage(shImg, sx - (shImg.width >> 1), sy - (shImg.height >> 1));
    ctx.globalAlpha = 1;
    const flicker = p.iframes > 0 && Math.floor(this.clock * 30) % 2 === 0 && p.iframes < 2;
    const sp = Sprites.get('char_' + this.run.char.id);
    const frame = p.moving ? Math.floor(p.animT) % 2 : 0;
    const f = sp.frames[frame];
    const img = p.face < 0 ? f.flip : f.img;
    const bob = !p.moving && Math.floor(this.clock * 2) % 2 === 1 ? -S : 0;
    if (this.state !== 'dying' && !flicker) {
      if (p.hurt > 0.45) ctx.drawImage(p.face < 0 ? f.wflip : f.white, sx - (img.width >> 1), sy - img.height + 2 * S + bob);
      else ctx.drawImage(img, sx - (img.width >> 1), sy - img.height + 2 * S + bob);
    } else if (this.state === 'dying') {
      ctx.globalAlpha = Math.max(0, this.run.deathT / 1.8) * 0.6;
      ctx.drawImage(p.face < 0 ? f.wflip : f.white, sx - (img.width >> 1), sy - img.height + 2 * S);
      ctx.globalAlpha = 1;
    }
    if (this.state !== 'dying') {
      const bw = 14 * S;
      ctx.fillStyle = '#120c1a';
      ctx.fillRect(sx - bw / 2 - S, sy - 20 * S - S, bw + 2 * S, 4 * S);
      ctx.fillStyle = '#3a0a10';
      ctx.fillRect(sx - bw / 2, sy - 20 * S, bw, 2 * S);
      ctx.fillStyle = '#c8232f';
      ctx.fillRect(sx - bw / 2, sy - 20 * S, bw * Math.max(0, p.hp / p.maxHp), 2 * S);
    }
  },

  // 大蒜结界与环绕圣书
  renderAuras(ctx) {
    const p = this.p;
    const S = this.S;
    for (const w of p.weapons) {
      const def = w.def;
      if (def.aura) {
        const R = w.auraR * S;
        const col = def.auraColor || 'rgba(230,230,255,';
        ctx.beginPath();
        ctx.arc(this.sx(p.x), this.sy(p.y), R, 0, TAU);
        ctx.fillStyle = col + '0.07)';
        ctx.fill();
        ctx.lineWidth = S;
        ctx.strokeStyle = col + (0.25 + 0.1 * Math.sin(this.clock * 6)).toFixed(3) + ')';
        ctx.stroke();
        this.lights.push({ x: p.x, y: p.y, r: w.auraR + 10, a: 0.35 });
      } else if (def.orbit && w.active > 0) {
        const e = Weapons.eff(this, w);
        const R = 34 * e.area;
        const n = Math.min(e.n, 12);
        const spr = Sprites.get(def.proj);
        const img = spr.frames[0].img;
        for (let i = 0; i < n; i++) {
          const a = w.angle + (i * TAU) / n;
          const x = this.sx(p.x + Math.cos(a) * R);
          const y = this.sy(p.y - 4 + Math.sin(a) * R * 0.85);
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(a + Math.PI / 2);
          ctx.drawImage(img, -img.width / 2, -img.height / 2);
          ctx.restore();
        }
      }
    }
  },

  renderZones(ctx) {
    const S = this.S;
    for (const z of Ent.zones.items) {
      if (!z.active) continue;
      const img = World.zoneImgs[z.color] || World.zoneImgs.holy;
      const fl = 1 + 0.05 * Math.sin(this.clock * 20 + z.x);
      const pr = z.r * S * fl;
      ctx.globalAlpha = Math.min(1, (z.life - z.t) * 2) * 0.9;
      ctx.drawImage(img, this.sx(z.x) - pr, this.sy(z.y) - pr * 0.8, pr * 2, pr * 1.6);
      ctx.globalAlpha = 1;
      this.lights.push({ x: z.x, y: z.y, r: z.r + 16, warm: z.color !== 'green', cool: z.color === 'green', glow: 1, ga: 0.2 });
    }
  },

  renderProjs(ctx) {
    const S = this.S;
    for (const pr of Ent.projs.items) {
      if (!pr.active) continue;
      const sx = this.sx(pr.x);
      const sy = this.sy(pr.y);
      if (sx < -40 || sx > this.W + 40 || sy < -40 || sy > this.H + 40) continue;
      const spr = Sprites.get(pr.sprite);
      if (!spr) continue;
      const img = spr.frames[0].img;
      if (pr.kind === 'rotate' || pr.kind === 'spin' || pr.kind === 'boomerang' || pr.kind === 'flask' || pr.kind === 'spiral') {
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(pr.rot);
        ctx.drawImage(img, -img.width / 2, -img.height / 2);
        ctx.restore();
      } else ctx.drawImage(img, sx - (img.width >> 1), sy - (img.height >> 1));
      if (pr.light === 'warm') this.lights.push({ x: pr.x, y: pr.y, r: 40, warm: true, glow: 1, ga: 0.35 });
      else if (pr.light === 'cool') this.lights.push({ x: pr.x, y: pr.y, r: 30, cool: true, ga: 0.3 });
    }
  },

  renderBullets(ctx) {
    const S = this.S;
    let n = 0;
    for (const b of Ent.bullets.items) {
      if (!b.active) continue;
      const spr = Sprites.get(b.sprite);
      const img = spr.frames[0].img;
      const sx = this.sx(b.x);
      const sy = this.sy(b.y);
      ctx.drawImage(img, sx - (img.width >> 1), sy - (img.height >> 1));
      if (n++ < 24) this.lights.push({ x: b.x, y: b.y, r: 18, cool: true, ga: 0.25 });
    }
  },

  renderFx(ctx) {
    const S = this.S;
    for (const f of Ent.fx.items) {
      if (!f.active) continue;
      const k = f.t / f.life;
      if (f.kind === 'lash') {
        const x0 = this.sx(f.x);
        const y0 = this.sy(f.y);
        const len = f.len * S;
        const hh = f.hh * S;
        ctx.save();
        ctx.globalAlpha = (1 - k) * 0.9;
        ctx.lineCap = 'round';
        ctx.translate(x0, y0);
        ctx.rotate(f.a || 0);
        ctx.strokeStyle = '#ffffff';
        const seg = 5;
        ctx.beginPath();
        ctx.moveTo(8 * S, 0);
        for (let i = 1; i <= seg; i++) {
          const u = i / seg;
          const nx = 8 * S + len * u;
          const ny = -Math.sin(u * Math.PI) * hh * 0.9 - hh * 0.2 * u;
          ctx.lineWidth = Math.max(1, (4 - u * 3) * S);
          ctx.lineTo(nx, ny);
        }
        ctx.stroke();
        ctx.strokeStyle = 'rgba(200,40,60,0.8)';
        ctx.lineWidth = S;
        ctx.beginPath();
        ctx.moveTo(8 * S, S);
        ctx.quadraticCurveTo(8 * S + len * 0.5, hh * 0.8, 8 * S + len, S * 0.5);
        ctx.stroke();
        ctx.restore();
      } else if (f.kind === 'bolt') {
        const sx = this.sx(f.x);
        const sy = this.sy(f.y);
        const rng = mulberry32(f.seed);
        ctx.save();
        ctx.globalAlpha = 1 - k;
        const top = sy - 150 * S;
        const pts = [];
        for (let i = 0; i <= 7; i++) {
          const u = i / 7;
          pts.push([sx + (i === 7 ? 0 : (rng() - 0.5) * 14 * S * (1 - u * 0.5)), top + (sy - top) * u]);
        }
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(150,120,255,0.7)';
        ctx.lineWidth = 4 * S;
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (const q of pts) ctx.lineTo(q[0], q[1]);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5 * S;
        ctx.stroke();
        ctx.globalAlpha = (1 - k) * 0.6;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(sx, sy, (14 * (1 - k) + 4) * S, 0, TAU);
        ctx.fill();
        ctx.restore();
        this.lights.push({ x: f.x, y: f.y, r: 90, a: 1 - k });
      } else if (f.kind === 'ring') {
        const sx = this.sx(f.x);
        const sy = this.sy(f.y);
        ctx.save();
        ctx.globalAlpha = 1 - k;
        ctx.strokeStyle = '#f3d77a';
        ctx.lineWidth = 2 * S;
        ctx.beginPath();
        ctx.arc(sx, sy, (f.r * k + 6) * S, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }
    }
  },

  renderParts(ctx) {
    const S = this.S;
    let last = '';
    for (const q of Ent.parts.items) {
      if (!q.active) continue;
      if (q.color !== last) {
        ctx.fillStyle = q.color;
        last = q.color;
      }
      const sz = q.size * S;
      ctx.fillRect(this.sx(q.x) - sz / 2, this.sy(q.y) - sz / 2, sz, sz);
    }
  },

  renderTexts(ctx) {
    const S = this.S;
    for (const t of Ent.texts.items) {
      if (!t.active) continue;
      ctx.globalAlpha = t.t > t.life * 0.6 ? 1 - (t.t - t.life * 0.6) / (t.life * 0.4) : 1;
      NumFont.draw(ctx, t.str, this.sx(t.x), this.sy(t.y), t.color, S);
    }
    ctx.globalAlpha = 1;
  },

  renderDebug(ctx) {
    const u = this.k; // 画布按 k 倍分辨率渲染，DOM 之外的文字需同比例放大
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(8 * u, this.H - 96 * u, 330 * u, 88 * u);
    ctx.fillStyle = '#9ad4ff';
    ctx.font = Math.round(13 * u) + 'px Consolas, monospace';
    const r = this.run;
    const lines = [
      'FPS ' + this.fps + '  scale ' + this.S + '  k ' + this.k.toFixed(2) + '  quality ' + this.quality + '  touch ' + this.touch,
      'enemies ' + Ent.enemies.count + '/' + CONFIG.ENEMY_CAP + '  projs ' + Ent.projs.count,
      'parts ' + Ent.parts.count + '  texts ' + Ent.texts.count + '  gems ' + Ent.gems.count,
      'bullets ' + Ent.bullets.count + '  lights ' + this.lights.length,
      'Lv ' + r.p.level + '  kills ' + r.kills + '  hp ' + Math.ceil(r.p.hp) + '/' + r.p.maxHp,
    ];
    lines.forEach((s, i) => ctx.fillText(s, 16 * u, this.H - 76 * u + i * 16 * u));
  },

  // ?sheet=1：把全部精灵按 4 倍铺开供美术校对
  renderSheet() {
    const ctx = this.ctx;
    const names = Sprites.names();
    const cell = 120;
    const cols = Math.max(1, Math.floor(this.W / cell));
    ctx.fillStyle = '#1a1424';
    ctx.fillRect(0, 0, this.W, this.H);
    ctx.font = '12px Consolas, monospace';
    names.forEach((name, i) => {
      const sp = Sprites.cache[name];
      const x = (i % cols) * cell;
      const y = Math.floor(i / cols) * cell;
      const img = sp.frames[0].img;
      ctx.drawImage(img, x + (cell - img.width) / 2, y + 10 + (80 - img.height) / 2);
      ctx.fillStyle = '#e8e0c8';
      ctx.fillText(name, x + 6, y + cell - 8);
      ctx.fillStyle = '#5b3a7e';
      ctx.fillRect(x, y, cell, 1);
      ctx.fillRect(x, y, 1, cell);
    });
  },
};
