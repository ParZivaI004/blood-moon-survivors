'use strict';
// 实体池：所有战斗实体均来自固定容量对象池，避免运行期 GC 抖动
const Ent = {
  enemies: new Pool(CONFIG.MAX_ENEMIES, () => ({
    x: 0, y: 0, r: 6, hp: 1, maxHp: 1, speed: 1, dmg: 1, kx: 0, ky: 0, t: 0, ph: 0, flash: 0,
    dead: false, elite: false, boss: false, def: null, type: '', state: 0, stateT: 0, shootT: 0,
    la: 0, face: 1, dir: 1, name: '', hitT: new Float64Array(12),
  })),
  projs: new Pool(CONFIG.MAX_PROJECTILES, () => ({
    x: 0, y: 0, vx: 0, vy: 0, r: 3, t: 0, life: 1, dmg: 1, pierce: 1, kind: '', sprite: '', rot: 0,
    spin: 0, a: 0, grav: 0, slot: 0, crit: 0, kb: 0, hits: [], returning: false, flyT: 0,
    cx: 0, cy: 0, rad: 0, spd: 0, speed: 0, wobble: false, zone: null, trail: null, light: null,
    hitProps: true,
  })),
  gems: new Pool(CONFIG.MAX_GEMS, () => ({ x: 0, y: 0, v: 1, tier: 1, t: 0, pull: false, sp: 0 })),
  pickups: new Pool(CONFIG.MAX_PICKUPS, () => ({ x: 0, y: 0, kind: '', t: 0 })),
  parts: new Pool(CONFIG.MAX_PARTICLES, () => ({ x: 0, y: 0, vx: 0, vy: 0, t: 0, life: 0.5, color: '', size: 1 })),
  texts: new Pool(CONFIG.MAX_TEXTS, () => ({ x: 0, y: 0, vy: -30, t: 0, life: 0.75, str: '', color: 'dmg' })),
  bullets: new Pool(CONFIG.MAX_BULLETS, () => ({ x: 0, y: 0, vx: 0, vy: 0, r: 3, dmg: 1, t: 0, life: 4, sprite: 'ebolt', warm: false })),
  zones: new Pool(CONFIG.MAX_ZONES, () => ({ x: 0, y: 0, r: 20, dmg: 1, t: 0, life: 2, tick: 0.4, slot: 0, drift: false, color: 'holy', crit: 0 })),
  fx: new Pool(CONFIG.MAX_FX, () => ({ kind: '', x: 0, y: 0, t: 0, life: 0.2, dir: 1, len: 0, hh: 0, a: 0, r: 0, seed: 0 })),
  decals: new Pool(CONFIG.MAX_DECALS, () => ({ x: 0, y: 0, v: 0, t: 0, life: 12, s: 1 })),
  resetAll() {
    this.enemies.reset();
    this.projs.reset();
    this.gems.reset();
    this.pickups.reset();
    this.parts.reset();
    this.texts.reset();
    this.bullets.reset();
    this.zones.reset();
    this.fx.reset();
    this.decals.reset();
  },
};

// 3x5 像素数字字体（带 1px 描边），用于伤害数字/治疗数字
const NumFont = {
  glyphs: {
    0: ['111', '101', '101', '101', '111'],
    1: ['010', '110', '010', '010', '111'],
    2: ['111', '001', '111', '100', '111'],
    3: ['111', '001', '111', '001', '111'],
    4: ['101', '101', '111', '001', '001'],
    5: ['111', '100', '111', '001', '111'],
    6: ['111', '100', '111', '101', '111'],
    7: ['111', '001', '010', '010', '010'],
    8: ['111', '101', '111', '101', '111'],
    9: ['111', '101', '111', '001', '111'],
    '+': ['000', '010', '111', '010', '000'],
    '-': ['000', '000', '111', '000', '000'],
  },
  colors: { dmg: '#ffffff', crit: '#ffd43b', heal: '#7bed9f', hurt: '#ff4757', gold: '#f3d77a' },
  cache: {},
  bake(S) {
    this.cache = {};
    const offs = [[0, 0], [2, 0], [0, 2], [2, 2], [1, 1], [0, 1], [2, 1], [1, 0], [1, 2]];
    for (const name in this.colors) {
      const set = {};
      for (const ch in this.glyphs) {
        const rows = this.glyphs[ch];
        const c = document.createElement('canvas');
        c.width = 5 * S;
        c.height = 7 * S;
        const g = c.getContext('2d');
        g.fillStyle = '#120c1a';
        for (const [ox, oy] of offs) {
          for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) if (rows[y][x] === '1') g.fillRect((x + ox) * S, (y + oy) * S, S, S);
        }
        g.fillStyle = this.colors[name];
        for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) if (rows[y][x] === '1') g.fillRect((x + 1) * S, (y + 1) * S, S, S);
        set[ch] = c;
      }
      this.cache[name] = set;
    }
  },
  // 以 cx 为中心绘制字符串
  draw(ctx, str, cx, y, color, S) {
    const set = this.cache[color];
    if (!set) return;
    const n = str.length;
    let x = cx - (n * 3 * S) / 2;
    const yy = Math.round(y) - S;
    for (let i = 0; i < n; i++) {
      const img = set[str[i]];
      if (img) ctx.drawImage(img, Math.round(x) - S, yy);
      x += 3 * S;
    }
  },
};
