'use strict';
// DOM 界面：标题、选角、永久强化、HUD、升级卡牌、宝箱、暂停、结算
const UI = {
  el: {},
  sel: 'victor',
  sig: '',
  banishMode: false,
  lastTimer: '',
  $id(id) {
    return document.getElementById(id);
  },
  init() {
    // 解锁音频：iOS 只在「抬手/点击/按键」这类用户手势里允许启动 AudioContext，按下（触屏 pointerdown）不算
    const unlock = () => {
      AudioSys.init();
      AudioSys.resume();
    };
    ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'].forEach((ev) => window.addEventListener(ev, unlock, { passive: true }));
    const on = (id, fn) => {
      const e = this.$id(id);
      if (e) e.addEventListener('click', (ev) => fn(ev));
    };
    on('btn-start', () => this.showSelect());
    on('btn-power', () => this.showPower());
    on('btn-help', () => this.showHelp());
    on('btn-help-back', () => this.showTitle());
    on('btn-power-back', () => this.showTitle());
    on('btn-power-reset', () => {
      if (window.confirm('确定要清空金币、强化与解锁记录吗？')) {
        Save.reset();
        this.showPower();
      }
    });
    on('btn-select-back', () => this.showTitle());
    on('btn-select-go', () => {
      const c = CHARS.find((x) => x.id === this.sel) || CHARS[0];
      if (!Save.data.chars[c.id]) {
        this.toast('该角色尚未解锁');
        return;
      }
      Game.runMode = this.mode;
      Game.newRun(c.id);
    });
    on('btn-reroll', () => Game.reroll());
    on('btn-banish', () => this.toggleBanish());
    on('btn-skip', () => Game.skip());
    on('btn-chest-ok', () => Game.closeChest());
    on('btn-resume', () => Game.togglePause());
    on('btn-abandon', () => Game.abandon());
    on('btn-over-menu', () => Game.toMenu());
    on('btn-over-again', () => Game.newRun(Game.run.char.id));
    on('btn-mute', () => Game.toggleMute());
    on('btn-pause', () => Game.togglePause());
    this.mode = Save.data.mode === 'fast' ? 'fast' : 'standard';
    document.querySelectorAll('#mode-row .mode-chip').forEach((b) => {
      b.addEventListener('click', () => {
        this.mode = b.dataset.mode;
        Save.data.mode = this.mode;
        Save.save();
        AudioSys.sfx('click');
        this.syncMode();
      });
    });
  },
  syncMode() {
    document.querySelectorAll('#mode-row .mode-chip').forEach((b) => b.classList.toggle('sel', b.dataset.mode === this.mode));
  },

  showScreen(id) {
    this.hideScreens();
    const e = this.$id(id);
    if (e) e.classList.add('on');
  },
  hideScreens() {
    document.querySelectorAll('.screen').forEach((s) => s.classList.remove('on'));
  },
  hideLevelUp() {
    this.hideScreens();
    this.banishMode = false;
  },

  syncMute() {
    const b = this.$id('btn-mute');
    if (b) b.textContent = AudioSys.muted ? '音效 关' : '音效 开';
  },

  startRun() {
    this.hideScreens();
    this.el.hud.classList.add('on');
    this.sig = '';
    this.banishMode = false;
    this.syncMute();
    // 触屏设备显示摇杆提示
    if (this.el.hint && ('ontouchstart' in window || navigator.maxTouchPoints > 0)) {
      this.el.hint.textContent = '按住屏幕拖动即可移动 · 武器自动攻击';
    }
  },

  showTitle() {
    Game.run = null;
    Game.state = 'title';
    AudioSys.stopMusic();
    this.hideScreens();
    this.el.hud.classList.remove('on');
    // 清掉上一局残留的横幅/提示，避免开局即退出时浮在标题页上
    this.el.banner.classList.remove('show');
    this.el.toast.classList.remove('show');
    this.$id('scr-title').classList.add('on');
    this.$id('title-gold').textContent = '金币 ' + Save.data.gold;
    const b = Save.data.best;
    this.$id('title-best').textContent = b.time ? `最久存活 ${fmtTime(b.time)} · 最高击杀 ${b.kills} · 最高等级 ${b.level}${b.wins ? ' · 通关 ' + b.wins + ' 次' : ''}` : '尚无记录 · 黑夜在等你';
  },

  showSelect() {
    Game.state = 'select';
    AudioSys.sfx('click');
    this.syncMode();
    if (!Save.data.chars[this.sel]) this.sel = 'victor';
    const list = this.el['char-list'];
    list.innerHTML = '';
    for (const c of CHARS) {
      const unlocked = !!Save.data.chars[c.id];
      const card = document.createElement('div');
      card.className = 'char-card' + (this.sel === c.id ? ' sel' : '') + (unlocked ? '' : ' locked');
      card.innerHTML = `<img class="char-portrait" src="${Sprites.portrait('char_' + c.id, 96)}" alt=""><div class="char-name">${c.name}</div><div class="char-title">${c.title}</div>${unlocked ? '' : `<div class="char-lock">解锁需 ${c.cost} 金币</div>`}`;
      card.addEventListener('click', () => {
        if (!unlocked) {
          if (Save.data.gold >= c.cost) {
            Save.data.gold -= c.cost;
            Save.data.chars[c.id] = true;
            Save.save();
            AudioSys.sfx('evolve');
            this.toast(c.name + ' 已加入猎队');
          } else {
            AudioSys.sfx('click');
            this.toast('金币不足');
          }
          this.showSelect();
          return;
        }
        this.sel = c.id;
        AudioSys.sfx('click');
        this.showSelect();
      });
      list.appendChild(card);
    }
    const c = CHARS.find((x) => x.id === this.sel) || CHARS[0];
    const w = WEAPONS[c.weapon];
    this.el['char-detail'].innerHTML = `<img class="detail-icon" src="${Sprites.icon(w.icon)}" alt=""><div><div class="detail-name">${c.name} · ${c.title}</div><div class="detail-desc">${c.desc}</div><div class="detail-stats">初始武器 <b>${w.name}</b> · 生命 <b>${c.hp}</b>${c.perks.map((p) => ` · <span>${p}</span>`).join('')}</div></div>`;
    this.$id('pw-gold').textContent = '金币 ' + Save.data.gold;
    this.$id('select-gold').textContent = '金币 ' + Save.data.gold;
    this.showScreen('scr-select');
    this.el.hud.classList.remove('on');
  },

  showPower() {
    Game.state = 'power';
    AudioSys.sfx('click');
    const list = this.el['pw-list'];
    list.innerHTML = '';
    for (const p of POWERUPS) {
      const lv = Save.powerLevel(p.id);
      const cost = p.cost(lv);
      const maxed = lv >= p.max;
      const item = document.createElement('div');
      item.className = 'pw-item' + (maxed ? ' maxed' : '');
      item.innerHTML = `<div class="pw-name">${p.name}</div><div class="pw-desc">${p.desc}</div><div class="pw-pips">${'<i class="on"></i>'.repeat(lv)}${'<i></i>'.repeat(p.max - lv)}</div><button class="btn small"${maxed || Save.data.gold < cost ? ' disabled' : ''}>${maxed ? '已满级' : cost + ' 金币'}</button>`;
      item.querySelector('button').addEventListener('click', () => {
        if (maxed || Save.data.gold < cost) return;
        Save.data.gold -= cost;
        Save.data.pw[p.id] = lv + 1;
        Save.save();
        AudioSys.sfx('coin');
        this.showPower();
      });
      list.appendChild(item);
    }
    this.$id('pw-gold').textContent = '金币 ' + Save.data.gold;
    this.showScreen('scr-power');
  },

  showHelp() {
    Game.state = 'help';
    AudioSys.sfx('click');
    const rows = Object.values(WEAPONS)
      .filter((w) => w.evo)
      .map((w) => `<tr><td>${w.name}</td><td>满级 + ${PASSIVES[w.evoReq].name}</td><td class="evo">${WEAPONS[w.evo].name}</td></tr>`)
      .join('');
    this.$id('evo-table').innerHTML = `<table><tr><th>武器</th><th>条件</th><th>进化</th></tr>${rows}</table>`;
    this.showScreen('scr-help');
  },

  // ---------------- HUD ----------------
  tick() {
    const g = Game;
    const r = g.run;
    if (!r) return;
    const t = fmtTime(r.time);
    if (t !== this.lastTimer) {
      this.lastTimer = t;
      this.el.timer.textContent = t;
    }
    const p = r.p;
    this.el.xpfill.style.width = Math.min(100, (p.xp / p.xpNext) * 100).toFixed(1) + '%';
    this.el.lvl.textContent = 'Lv ' + p.level;
    this.el.kills.textContent = fmtNum(r.kills);
    this.el.coins.textContent = fmtNum(r.coins);
    const sig = p.weapons.map((w) => w.id + w.level).join(',') + '|' + p.passives.map((x) => x.id + x.level).join(',');
    if (sig !== this.sig) {
      this.sig = sig;
      this.buildSlots();
    }
    let boss = null;
    const cam = r.cam;
    for (const b of r.bosses) {
      if (b.active && !b.dead && b.x > cam.x - 40 && b.x < cam.x + g.VW + 40 && b.y > cam.y - 40 && b.y < cam.y + g.VH + 40) {
        boss = b;
        break;
      }
    }
    if (boss) {
      this.el.bossbar.classList.add('on');
      this.el.bossname.textContent = boss.name || boss.def.name;
      this.el.bossfill.style.width = (Math.max(0, boss.hp / boss.maxHp) * 100).toFixed(1) + '%';
    } else this.el.bossbar.classList.remove('on');
    this.el.hint.classList.toggle('on', r.time < 12 && g.state === 'playing');
  },

  buildSlots() {
    const p = Game.p;
    const mk = (list, defs, n) => {
      let s = '';
      for (let i = 0; i < n; i++) {
        const it = list[i];
        if (it) s += `<div class="slot" title="${defs[it.id].name}"><img src="${Sprites.icon(defs[it.id].icon, 32)}" alt=""><span>${it.level}</span></div>`;
        else s += '<div class="slot empty"></div>';
      }
      return s;
    };
    this.el.wslots.innerHTML = mk(p.weapons, WEAPONS, CONFIG.WAVE_SLOTS);
    this.el.pslots.innerHTML = mk(p.passives, PASSIVES, CONFIG.PASSIVE_SLOTS);
  },

  banner(text) {
    const el = this.el.banner;
    el.textContent = text;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
  },

  toast(text) {
    const el = this.el.toast;
    el.textContent = text;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
  },

  // ---------------- 升级 ----------------
  describe(o) {
    const p = Game.p;
    switch (o.type) {
      case 'w': {
        const w = p.weapons.find((x) => x.id === o.id);
        const def = WEAPONS[o.id];
        return { icon: Sprites.icon(def.icon), name: def.name, tag: '武器升级', sub: `Lv ${w.level} → ${w.level + 1}`, desc: def.lvDesc[w.level] || def.desc };
      }
      case 'wn': {
        const def = WEAPONS[o.id];
        return { icon: Sprites.icon(def.icon), name: def.name, tag: '新武器', sub: '武器', desc: def.desc };
      }
      case 'p': {
        const ps = p.passives.find((x) => x.id === o.id);
        const def = PASSIVES[o.id];
        return { icon: Sprites.icon(def.icon), name: def.name, tag: '遗物升级', sub: `Lv ${ps.level} → ${ps.level + 1}`, desc: def.desc };
      }
      case 'pn': {
        const def = PASSIVES[o.id];
        return { icon: Sprites.icon(def.icon), name: def.name, tag: '新遗物', sub: '遗物', desc: def.desc };
      }
      case 'evolve':
        return { icon: Sprites.icon(o.icon), name: o.name, tag: '进化', sub: '武器蜕变', desc: '武器已进化为全新形态' };
      case 'heal':
        return { icon: Sprites.icon('vial'), name: '血瓶', tag: '补给', sub: '消耗品', desc: '回复 30 点生命' };
      case 'gold':
        return { icon: Sprites.icon('coin'), name: '金袋', tag: '补给', sub: '消耗品', desc: '获得 25 金币' };
      case 'hp':
        return { icon: Sprites.icon('hollowHeart'), name: '生命上限', tag: '补给', sub: '本局有效', desc: '最大生命 +10' };
      default:
        return { icon: '', name: '?', tag: '', sub: '', desc: '' };
    }
  },

  showLevelUp(options) {
    const c = this.el['lu-cards'];
    c.innerHTML = '';
    options.forEach((o, i) => {
      const d = this.describe(o);
      const card = document.createElement('div');
      card.className = 'card' + (o.type === 'wn' || o.type === 'pn' ? ' new' : '') + (this.banishMode ? ' banishable' : '');
      card.style.animationDelay = i * 0.06 + 's';
      card.innerHTML = `<div class="card-key">${i + 1}</div><div class="card-icon-wrap"><img class="card-icon" src="${d.icon}" alt=""></div><div class="card-tag">${d.tag}</div><div class="card-name">${d.name}</div><div class="card-sub">${d.sub}</div><div class="card-desc">${d.desc}</div><div class="card-banish">点击放逐此卡</div>`;
      card.addEventListener('click', () => {
        if (this.banishMode) Game.banish(i);
        else Game.choose(i);
      });
      c.appendChild(card);
    });
    const st = Game.p.stats;
    const r = Game.run;
    const rr = st.rerolls - r.rerollsUsed;
    const br = st.banishes - r.banishesUsed;
    this.el['btn-reroll'].innerHTML = `重投 <b>${rr}</b>`;
    this.el['btn-reroll'].disabled = rr <= 0;
    this.el['btn-banish'].innerHTML = `放逐 <b>${br}</b>`;
    this.el['btn-banish'].disabled = br <= 0;
    if (br <= 0) this.banishMode = false;
    this.el['btn-banish'].classList.toggle('active', this.banishMode);
    this.showScreen('scr-levelup');
    if (Game.auto) {
      setTimeout(() => {
        if (Game.state === 'levelup') Game.choose(randInt(0, options.length - 1));
      }, 100);
    }
  },

  toggleBanish() {
    if (Game.state !== 'levelup') return;
    this.banishMode = !this.banishMode;
    AudioSys.sfx('click');
    this.showLevelUp(Game.options);
  },

  // ---------------- 宝箱 ----------------
  showChest(rewards, gold) {
    const list = this.el['chest-rewards'];
    const r = this.el['chest-roulette'];
    list.innerHTML = '';
    r.innerHTML = '';
    const ok = this.el['btn-chest-ok'];
    ok.disabled = true;
    ok.classList.add('hide');
    this.showScreen('scr-chest');
    const p = Game.p;
    const icons = p.weapons.map((w) => Sprites.icon(WEAPONS[w.id].icon, 32));
    const img = document.createElement('img');
    img.className = 'roulette-icon';
    if (icons.length) img.src = icons[0];
    r.appendChild(img);
    let tick = 0;
    const total = 14;
    // 清理上一个宝箱残留的轮盘定时器，防止快速连开时奖励堆叠
    if (this._chestTimer) {
      clearInterval(this._chestTimer);
      this._chestTimer = null;
    }
    const timer = setInterval(() => {
      tick++;
      if (icons.length) img.src = icons[tick % icons.length];
      AudioSys.sfx('click');
      if (tick >= total) {
        clearInterval(timer);
        this._chestTimer = null;
        this.revealChest(rewards, gold);
      }
    }, 90);
    this._chestTimer = timer;
    if (Game.auto) {
      setTimeout(() => {
        if (Game.state === 'chest') Game.closeChest();
      }, 2600);
    }
  },

  revealChest(rewards, gold) {
    if (Game.state !== 'chest') return; // 宝箱已被提前关闭时不再揭示
    const list = this.el['chest-rewards'];
    this.el['chest-roulette'].innerHTML = '';
    rewards.forEach((o, i) => {
      const d = this.describe(o);
      const li = document.createElement('li');
      li.className = 'reward' + (o.type === 'evolve' ? ' evolve' : '');
      li.style.animationDelay = i * 0.25 + 's';
      li.innerHTML = `<img src="${d.icon}" alt=""><div><div class="rw-name">${d.name}</div><div class="rw-sub">${o.type === 'evolve' ? '武器进化！' : d.tag + ' · ' + d.sub}</div></div>`;
      list.appendChild(li);
    });
    const li = document.createElement('li');
    li.className = 'reward gold';
    li.style.animationDelay = rewards.length * 0.25 + 's';
    li.innerHTML = `<img src="${Sprites.icon('coin')}" alt=""><div><div class="rw-name">金币 +${gold}</div><div class="rw-sub">生命 +10</div></div>`;
    list.appendChild(li);
    const ok = this.el['btn-chest-ok'];
    setTimeout(() => {
      ok.disabled = false;
      ok.classList.remove('hide');
    }, rewards.length * 250 + 350);
  },

  // ---------------- 暂停 ----------------
  showPause() {
    const p = Game.p;
    const st = p.stats;
    const r = Game.run;
    this.el['pause-weapons'].innerHTML = p.weapons
      .map((w) => `<div class="inv-item"><img src="${Sprites.icon(WEAPONS[w.id].icon, 32)}" alt=""><div><b>${WEAPONS[w.id].name}</b> <span class="lv">Lv ${w.level}${w.def.evoOf ? ' · 已进化' : ''}</span><div class="inv-desc">${w.def.desc}</div></div></div>`)
      .join('');
    this.el['pause-passives'].innerHTML = p.passives.length
      ? p.passives.map((ps) => `<div class="inv-item"><img src="${Sprites.icon(PASSIVES[ps.id].icon, 32)}" alt=""><div><b>${PASSIVES[ps.id].name}</b> <span class="lv">Lv ${ps.level}</span><div class="inv-desc">${PASSIVES[ps.id].desc}</div></div></div>`).join('')
      : '<div class="empty">尚未获得遗物</div>';
    const pct = (v) => Math.round(v * 100) + '%';
    const rows = [
      ['生命', `${Math.ceil(p.hp)} / ${p.maxHp}`], ['伤害', pct(st.might)], ['护甲', st.armor], ['暴击率', pct(st.crit)],
      ['冷却', pct(st.cooldown)], ['范围', pct(st.area)], ['投射物', '+' + st.amount], ['持续时间', pct(st.duration)],
      ['移速', pct(st.speedMul)], ['拾取范围', pct(st.magnet)], ['幸运', pct(st.luck)], ['经验获取', pct(st.growth)],
      ['每秒回复', st.regen.toFixed(1)], ['重投 / 放逐', `${st.rerolls - r.rerollsUsed} / ${st.banishes - r.banishesUsed}`],
    ];
    this.el['pause-stats'].innerHTML = rows.map(([k, v]) => `<div class="stat"><span>${k}</span><b>${v}</b></div>`).join('');
    this.showScreen('scr-pause');
  },

  // ---------------- 结算 ----------------
  showOver(victory, gold, record) {
    const r = Game.run;
    this.el['over-title'].textContent = victory ? '黎明降临' : '你已陨落';
    this.el['over-title'].className = 'over-title ' + (victory ? 'win' : 'lose');
    this.el['over-sub'].textContent = victory ? '死神已被讨伐，血月退去，黑夜终于迎来尽头。' : '黑夜吞没了你，但猎人的意志永不熄灭。';
    const rows = [['存活时间', fmtTime(r.time)], ['等级', r.p.level], ['击杀', r.kills], ['造成伤害', fmtNum(r.dmgDealt)], ['拾取经验', r.gems], ['开启宝箱', r.chests]];
    this.el['over-stats'].innerHTML = rows.map(([k, v]) => `<div class="stat"><span>${k}</span><b>${v}</b></div>`).join('');
    this.el['over-gold'].innerHTML = `<span>获得金币</span><b>+${gold}</b>${record ? '<em>新纪录</em>' : ''}`;
    this.showScreen('scr-over');
    this.el.hud.classList.remove('on');
  },
};
