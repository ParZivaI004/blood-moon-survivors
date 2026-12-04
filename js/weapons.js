'use strict';
// 武器定义与行为。
// base: 基础属性；lv[i]: 升到第 i+1 级时的属性增量（lv[0] 占位）；maxLevel = lv.length
// 属性缩写：damage 伤害、cooldown 冷却(s)、amount 数量、area 范围倍率、speed 速度、pierce 可命中数、
//          kb 击退(px)、crit 额外暴击率、duration 持续(s)、interval 对同一敌人的命中间隔(s)、radius 基础半径
const WEAPONS = {
  whip: {
    name: '银鞭', icon: 'whip', weight: 100, evo: 'bloodyTear', evoReq: 'hollowHeart',
    desc: '自动锁定最近的敌人甩出银鞭，向目标前后交替横扫。',
    base: { damage: 10, cooldown: 1.35, amount: 1, area: 1, kb: 7, crit: 0 },
    lv: [null, { amount: 1 }, { damage: 5, area: 0.25 }, { amount: 1 }, { damage: 5, area: 0.25 }, { amount: 1 }, { damage: 10, area: 0.25 }, { damage: 15 }],
    lvDesc: ['', '向反方向追加一击', '伤害 +5，范围 +25%', '再追加一击', '伤害 +5，范围 +25%', '再追加一击', '伤害 +10，范围 +25%', '伤害 +15'],
    fire(g, w, e) {
      AudioSys.sfx('whip');
      for (let i = 0; i < e.n; i++) g.schedule(i * 0.09, () => g.lash(w, i, e));
    },
  },
  wand: {
    name: '魔杖', icon: 'wand', weight: 100, evo: 'holyWand', evoReq: 'emptyTome', proj: 'bolt',
    desc: '自动发射魔法弹，追踪最近的敌人。',
    base: { damage: 10, cooldown: 1.2, amount: 1, speed: 220, pierce: 1, kb: 2, crit: 0 },
    lv: [null, { amount: 1 }, { damage: 5, pierce: 1 }, { amount: 1, cooldown: -0.1 }, { damage: 5 }, { amount: 1, pierce: 1 }, { cooldown: -0.1, damage: 10 }, { amount: 1 }],
    lvDesc: ['', '投射物 +1', '伤害 +5，穿透 +1', '投射物 +1，冷却 -0.1s', '伤害 +5', '投射物 +1，穿透 +1', '伤害 +10，冷却 -0.1s', '投射物 +1'],
    fire(g, w, e) {
      const p = g.p;
      AudioSys.sfx('wand');
      for (let i = 0; i < e.n; i++) {
        g.schedule(i * 0.07, () => {
          const t = g.nearestEnemy(p.x, p.y, 420);
          let a = t ? Math.atan2(t.y - p.y, t.x - p.x) : rand(TAU);
          if (i > 0) a += rand(-0.12, 0.12);
          g.spawnProj({ x: p.x, y: p.y - 6, a, speed: e.speed, r: 4, dmg: e.dmg, pierce: e.pierce, life: 1.5, sprite: w.def.proj, kind: 'straight', crit: e.crit, kb: e.kb, slot: w.slot, light: 'cool' });
        });
      }
    },
  },
  knife: {
    name: '飞刀', icon: 'knife', weight: 100, evo: 'thousandEdge', evoReq: 'bracer', proj: 'knife',
    desc: '自动锁定最近的敌人高速掷出飞刀。',
    base: { damage: 5, cooldown: 1.0, amount: 1, speed: 260, pierce: 1, kb: 1, crit: 0 },
    lv: [null, { amount: 1 }, { amount: 1, damage: 5, pierce: 1 }, { amount: 1 }, { damage: 5, pierce: 1 }, { amount: 1, speed: 40 }, { amount: 1, damage: 5 }, { amount: 2, pierce: 1, damage: 5 }],
    lvDesc: ['', '投射物 +1', '投射物 +1，伤害 +5，穿透 +1', '投射物 +1', '伤害 +5，穿透 +1', '投射物 +1，速度 +15%', '投射物 +1，伤害 +5', '投射物 +2，伤害 +5，穿透 +1'],
    fire(g, w, e) {
      const p = g.p;
      AudioSys.sfx('knife');
      for (let i = 0; i < e.n; i++) {
        g.schedule(i * 0.05, () => {
          const t = g.nearestEnemy(p.x, p.y, 420);
          const a = (t ? Math.atan2(t.y - p.y, t.x - p.x) : rand(TAU)) + rand(-0.06, 0.06);
          g.spawnProj({ x: p.x + rand(-3, 3), y: p.y - 6 + rand(-3, 3), a, speed: e.speed, r: 3, dmg: e.dmg, pierce: e.pierce, life: 1.2, sprite: w.def.proj, kind: 'rotate', crit: e.crit, kb: e.kb, slot: w.slot });
        });
      }
    },
  },
  axe: {
    name: '战斧', icon: 'axe', weight: 100, evo: 'deathSpiral', evoReq: 'candelabrador', proj: 'axe',
    desc: '自动锁定敌人抛出战斧，沿抛物线砸落在目标头上，高伤害高穿透。',
    base: { damage: 20, cooldown: 3.2, amount: 1, speed: 180, pierce: 3, kb: 6, crit: 0, area: 1 },
    lv: [null, { amount: 1 }, { damage: 10, pierce: 1 }, { amount: 1 }, { damage: 15 }, { amount: 1, pierce: 2 }, { damage: 15 }, { amount: 1, pierce: 2 }],
    lvDesc: ['', '投射物 +1', '伤害 +10，穿透 +1', '投射物 +1', '伤害 +15', '投射物 +1，穿透 +2', '伤害 +15', '投射物 +1，穿透 +2'],
    fire(g, w, e) {
      const p = g.p;
      AudioSys.sfx('axe');
      for (let i = 0; i < e.n; i++) {
        g.schedule(i * 0.12, () => {
          const t = g.nearestEnemy(p.x, p.y, 460);
          const fl = (2 * e.speed) / 260; // 滞空时间（回到出手高度）
          const vx = t ? (t.x - p.x) / fl + rand(-18, 18) : rand(-60, 60);
          g.spawnProj({ x: p.x, y: p.y - 4, vx, vy: -e.speed, grav: 260, r: 7 * e.area, dmg: e.dmg, pierce: e.pierce, life: 2.4, sprite: w.def.proj, kind: 'spin', spin: 9, crit: e.crit, kb: e.kb, slot: w.slot });
        });
      }
    },
  },
  cross: {
    name: '十字符', icon: 'cross', weight: 90, evo: 'heavenSword', evoReq: 'luckCharm', proj: 'cross',
    desc: '掷出十字符，飞出后回旋返回，贯穿路径上的敌人。',
    base: { damage: 12, cooldown: 2.0, amount: 1, speed: 200, pierce: 2, duration: 1, kb: 4, crit: 0 },
    lv: [null, { amount: 1 }, { damage: 5, pierce: 1 }, { amount: 1 }, { damage: 10, pierce: 1 }, { amount: 1, speed: 40 }, { damage: 10, pierce: 1 }, { amount: 1, damage: 10 }],
    lvDesc: ['', '投射物 +1', '伤害 +5，穿透 +1', '投射物 +1', '伤害 +10，穿透 +1', '投射物 +1，速度 +20%', '伤害 +10，穿透 +1', '投射物 +1，伤害 +10'],
    fire(g, w, e) {
      const p = g.p;
      AudioSys.sfx('cross');
      for (let i = 0; i < e.n; i++) {
        g.schedule(i * 0.12, () => {
          const t = g.nearestEnemy(p.x, p.y, 420);
          const a = t ? Math.atan2(t.y - p.y, t.x - p.x) : rand(TAU);
          g.spawnProj({ x: p.x, y: p.y - 6, a, speed: e.speed, r: 6, dmg: e.dmg, pierce: e.pierce, life: e.duration + 3, sprite: w.def.proj, kind: 'boomerang', flyT: 0.6 * e.duration, spin: 7, crit: e.crit, kb: e.kb, slot: w.slot });
        });
      }
    },
  },
  bible: {
    name: '禁书', icon: 'bible', weight: 100, evo: 'unholyVengeance', evoReq: 'spellbinder', orbit: true, proj: 'book',
    desc: '召唤圣书环绕自身旋转，伤害接触到的敌人。',
    base: { damage: 10, cooldown: 6, amount: 1, speed: 2.2, area: 1, duration: 3, interval: 0.5, pierce: 9, kb: 2, crit: 0, radius: 34 },
    lv: [null, { amount: 1 }, { damage: 5, duration: 1 }, { amount: 1, speed: 0.4, area: 0.15 }, { damage: 5, duration: 1 }, { amount: 1 }, { speed: 0.4, damage: 10, area: 0.15 }, { amount: 1, damage: 10 }],
    lvDesc: ['', '圣书 +1', '伤害 +5，持续 +1s', '圣书 +1，转速与范围提升', '伤害 +5，持续 +1s', '圣书 +1', '伤害 +10，转速与范围提升', '圣书 +1，伤害 +10'],
    tick(g, w, dt, e) {
      w.angle += e.speed * dt;
      const R = 34 * e.area;
      const n = Math.min(e.n, 12);
      for (let i = 0; i < n; i++) {
        const a = w.angle + (i * TAU) / n;
        const x = g.p.x + Math.cos(a) * R;
        const y = g.p.y - 4 + Math.sin(a) * R * 0.85;
        g.hitCircle(x, y, 7, (en) => {
          if (g.run.time - en.hitT[w.slot] >= e.interval) {
            en.hitT[w.slot] = g.run.time;
            g.damageEnemy(en, e.dmg, { crit: e.crit, kb: e.kb });
          }
        });
      }
    },
  },
  garlic: {
    name: '驱魔大蒜', icon: 'garlic', weight: 80, evo: 'soulEater', evoReq: 'pummarola', aura: true,
    desc: '散发气味结界，持续伤害靠近的敌人并将其击退。',
    base: { damage: 5, cooldown: 0, amount: 1, area: 1, interval: 0.45, kb: 3, crit: 0, radius: 34 },
    lv: [null, { area: 0.15, damage: 2 }, { damage: 2, kb: 2 }, { area: 0.15, damage: 2 }, { damage: 2 }, { area: 0.15, damage: 3 }, { damage: 3 }, { area: 0.15, damage: 4 }],
    lvDesc: ['', '范围 +15%，伤害 +2', '伤害 +2，击退提升', '范围 +15%，伤害 +2', '伤害 +2', '范围 +15%，伤害 +3', '伤害 +3', '范围 +15%，伤害 +4'],
    tick(g, w, dt, e) {
      const p = g.p;
      w.auraR = 34 * e.area;
      g.hitCircle(p.x, p.y, w.auraR, (en) => {
        if (g.run.time - en.hitT[w.slot] >= e.interval) {
          en.hitT[w.slot] = g.run.time;
          g.damageEnemy(en, e.dmg, { crit: e.crit, kb: e.kb, healKill: e.healKill });
        }
      });
    },
  },
  holyWater: {
    name: '圣水', icon: 'holywater', weight: 90, evo: 'laBorra', evoReq: 'attractorb', proj: 'flask',
    desc: '投掷圣水瓶，碎裂处形成持续燃烧的圣焰区域。',
    base: { damage: 8, cooldown: 3.2, amount: 1, area: 1, duration: 2, interval: 0.4, speed: 120, kb: 0, crit: 0, pierce: 0, radius: 26 },
    lv: [null, { amount: 1 }, { duration: 1, area: 0.2 }, { amount: 1, damage: 4 }, { duration: 1 }, { amount: 1, damage: 4, area: 0.2 }, { cooldown: -0.6, duration: 1 }, { amount: 1, damage: 4 }],
    lvDesc: ['', '投射物 +1', '持续 +1s，范围 +20%', '投射物 +1，伤害 +4', '持续 +1s', '投射物 +1，伤害 +4，范围 +20%', '冷却 -0.6s，持续 +1s', '投射物 +1，伤害 +4'],
    fire(g, w, e) {
      const p = g.p;
      for (let i = 0; i < e.n; i++) {
        g.schedule(i * 0.15, () => {
          const a = rand(TAU);
          const dist = rand(24, 70);
          const tx = p.x + Math.cos(a) * dist;
          const ty = p.y + Math.sin(a) * dist;
          const d = Math.hypot(tx - p.x, ty - p.y) || 1;
          g.spawnProj({
            x: p.x, y: p.y - 6, vx: (tx - p.x) / (d / e.speed), vy: (ty - p.y) / (d / e.speed), r: 4, life: d / e.speed,
            kind: 'flask', sprite: w.def.proj, spin: 8, dmg: 0, pierce: 0, slot: w.slot,
            zone: { r: 26 * e.area, dmg: e.dmg, life: e.duration, tick: e.interval, crit: e.crit, color: w.def.zoneColor || 'holy', drift: !!w.def.drift },
          });
        });
      }
    },
  },
  lightning: {
    name: '闪电戒', icon: 'lightning', weight: 90, evo: 'thunderLoop', evoReq: 'duplicator',
    desc: '天降闪电，随机轰击屏幕内的敌人（小范围溅射）。',
    base: { damage: 20, cooldown: 3.2, amount: 1, area: 1, kb: 0, crit: 0, pierce: 0, radius: 14 },
    lv: [null, { amount: 1 }, { damage: 10 }, { amount: 1, cooldown: -0.4 }, { damage: 10 }, { amount: 1, area: 0.3 }, { cooldown: -0.4, damage: 10 }, { amount: 1, damage: 10 }],
    lvDesc: ['', '闪电 +1', '伤害 +10', '闪电 +1，冷却 -0.4s', '伤害 +10', '闪电 +1，范围 +30%', '伤害 +10，冷却 -0.4s', '闪电 +1，伤害 +10'],
    fire(g, w, e) {
      for (let i = 0; i < e.n; i++) {
        g.schedule(i * 0.14, () => {
          const en = g.randomOnScreen();
          if (en) g.strike(w, en, e, 0);
        });
      }
    },
  },
  fireWand: {
    name: '狱火杖', icon: 'firewand', weight: 90, evo: 'hellfire', evoReq: 'nightshade', proj: 'fireball',
    desc: '向随机敌人发射穿透火球。',
    base: { damage: 20, cooldown: 2.4, amount: 1, speed: 150, pierce: 1, kb: 3, crit: 0, area: 1, duration: 2 },
    lv: [null, { damage: 10, pierce: 1 }, { amount: 1 }, { damage: 10, pierce: 1 }, { amount: 1 }, { damage: 10, pierce: 1, cooldown: -0.4 }, { amount: 1 }, { damage: 15, pierce: 1, cooldown: -0.4 }],
    lvDesc: ['', '伤害 +10，穿透 +1', '投射物 +1', '伤害 +10，穿透 +1', '投射物 +1', '伤害 +10，穿透 +1，冷却 -0.4s', '投射物 +1', '伤害 +15，穿透 +1，冷却 -0.4s'],
    fire(g, w, e) {
      const p = g.p;
      AudioSys.sfx('fire');
      for (let i = 0; i < e.n; i++) {
        g.schedule(i * 0.1, () => {
          const en = g.randomOnScreen();
          const a = en ? Math.atan2(en.y - p.y, en.x - p.x) : rand(TAU);
          g.spawnProj({ x: p.x, y: p.y - 6, a, speed: e.speed, r: 5, dmg: e.dmg, pierce: e.pierce, life: e.duration, sprite: w.def.proj, kind: 'fire', wobble: !!w.def.wobble, crit: e.crit, kb: e.kb, slot: w.slot, light: w.def.light || 'warm', trail: w.def.trail || '#ff7b1a' });
        });
      }
    },
  },

  // ---------------- 进化武器（满级 + 对应遗物，开启宝箱获得；均只有 1 级） ----------------
  bloodyTear: {
    name: '血泪', icon: 'bloodyTear', weight: 0, evoOf: 'whip', maxLevel: 1,
    desc: '银鞭的进化。血红鞭影横扫四方，每次命中吸取生命。',
    base: { damage: 40, cooldown: 1.0, amount: 2, area: 1.6, kb: 10, crit: 0.2, healHit: 2 },
    lv: [null], lvDesc: [''],
    fire(g, w, e) {
      AudioSys.sfx('whip');
      for (let i = 0; i < e.n; i++) g.schedule(i * 0.09, () => g.lash(w, i, e));
    },
  },
  holyWand: {
    name: '圣杖', icon: 'holyWand', weight: 0, evoOf: 'wand', maxLevel: 1, proj: 'bolt_evo',
    desc: '魔杖的进化。几乎没有冷却，连绵不绝的圣光弹。',
    base: { damage: 30, cooldown: 0.2, amount: 2, speed: 240, pierce: 2, kb: 2, crit: 0 },
    lv: [null], lvDesc: [''],
    fire: null,
  },
  thousandEdge: {
    name: '千刃', icon: 'thousandEdge', weight: 0, evoOf: 'knife', maxLevel: 1, proj: 'knife_evo',
    desc: '飞刀的进化。刀刃如暴雨般倾泻。',
    base: { damage: 20, cooldown: 0.15, amount: 3, speed: 340, pierce: 3, kb: 1, crit: 0 },
    lv: [null], lvDesc: [''],
    fire: null,
  },
  deathSpiral: {
    name: '死亡螺旋', icon: 'deathSpiral', weight: 0, evoOf: 'axe', maxLevel: 1, proj: 'axe_evo',
    desc: '战斧的进化。四柄飞斧以螺旋轨迹无限延伸。',
    base: { damage: 40, cooldown: 1.6, amount: 2, pierce: 9999, kb: 5, crit: 0 },
    lv: [null], lvDesc: [''],
    fire(g, w, e) {
      const p = g.p;
      AudioSys.sfx('axe');
      for (let i = 0; i < e.n; i++) {
        g.schedule(i * 0.12, () => {
          const a0 = rand(TAU);
          for (let k = 0; k < 4; k++) {
            g.spawnProj({ x: p.x, y: p.y - 4, cx: p.x, cy: p.y - 4, rad: 6, a: a0 + (k * TAU) / 4, spin: 2.6, spd: 95, r: 7, dmg: e.dmg, pierce: 9999, life: 2.6, sprite: w.def.proj, kind: 'spiral', spin2: 9, crit: e.crit, kb: e.kb, slot: w.slot });
          }
        });
      }
    },
  },
  heavenSword: {
    name: '天堂之剑', icon: 'heavenSword', weight: 0, evoOf: 'cross', maxLevel: 1, proj: 'cross_evo',
    desc: '十字符的进化。神圣巨剑无限贯穿，极易暴击。',
    base: { damage: 50, cooldown: 1.5, amount: 2, speed: 260, pierce: 9999, duration: 1, kb: 5, crit: 0.2 },
    lv: [null], lvDesc: [''],
    fire: null,
  },
  unholyVengeance: {
    name: '末日审判', icon: 'unholyVengeance', weight: 0, evoOf: 'bible', maxLevel: 1, orbit: true, proj: 'book_evo',
    desc: '禁书的进化。六本魔书永久环绕，撕碎一切近身之物。',
    base: { damage: 30, cooldown: 0, amount: 6, speed: 2.6, area: 1.3, duration: Infinity, interval: 0.4, pierce: 9, kb: 3, crit: 0, radius: 34 },
    lv: [null], lvDesc: [''],
    tick: null,
  },
  soulEater: {
    name: '噬魂者', icon: 'soulEater', weight: 0, evoOf: 'garlic', maxLevel: 1, aura: true, auraColor: 'rgba(155,111,208,',
    desc: '大蒜的进化。紫色魂息结界，每杀死一个敌人回复 1 点生命。',
    base: { damage: 25, cooldown: 0, amount: 1, area: 1.6, interval: 0.35, kb: 4, crit: 0, radius: 34, healKill: 1 },
    lv: [null], lvDesc: [''],
    tick: null,
  },
  laBorra: {
    name: '圣泉', icon: 'laBorra', weight: 0, evoOf: 'holyWater', maxLevel: 1, proj: 'flask', zoneColor: 'green', drift: true,
    desc: '圣水的进化。翠绿圣泉更广、更久，并向你缓缓流淌。',
    base: { damage: 20, cooldown: 2.0, amount: 3, area: 1.5, duration: 5, interval: 0.35, speed: 120, kb: 0, crit: 0, pierce: 0, radius: 26 },
    lv: [null], lvDesc: [''],
    fire: null,
  },
  thunderLoop: {
    name: '雷霆回环', icon: 'thunderLoop', weight: 0, evoOf: 'lightning', repeat: 1,
    desc: '闪电戒的进化。每道闪电落下的瞬间再度轰击一次。',
    base: { damage: 40, cooldown: 1.8, amount: 3, area: 1.3, kb: 0, crit: 0, pierce: 0, radius: 14 },
    lv: [null], lvDesc: [''],
    fire: null,
  },
  hellfire: {
    name: '地狱火', icon: 'hellfire', weight: 0, evoOf: 'fireWand', maxLevel: 1, proj: 'fireball_evo', wobble: true, light: 'cool', trail: '#7ee7f0',
    desc: '狱火杖的进化。幽蓝鬼火蛇形穿行，无限贯穿。',
    base: { damage: 50, cooldown: 1.5, amount: 2, speed: 170, pierce: 9999, duration: 2.4, kb: 3, crit: 0, area: 1 },
    lv: [null], lvDesc: [''],
    fire: null,
  },
};
// 进化武器复用基础武器的触发/更新逻辑
WEAPONS.holyWand.fire = WEAPONS.wand.fire;
WEAPONS.thousandEdge.fire = WEAPONS.knife.fire;
WEAPONS.heavenSword.fire = WEAPONS.cross.fire;
WEAPONS.unholyVengeance.tick = WEAPONS.bible.tick;
WEAPONS.soulEater.tick = WEAPONS.garlic.tick;
WEAPONS.laBorra.fire = WEAPONS.holyWater.fire;
WEAPONS.thunderLoop.fire = WEAPONS.lightning.fire;
WEAPONS.hellfire.fire = WEAPONS.fireWand.fire;

const Weapons = {
  create(id) {
    const def = WEAPONS[id];
    return { id, def, level: 1, s: Object.assign({}, def.base), cd: 0.3, active: 0, angle: 0, slot: 0, auraR: 0 };
  },
  setLevel(w, level) {
    w.level = Math.min(level, this.maxLevel(w.def));
    const s = (w.s = Object.assign({}, w.def.base));
    for (let i = 1; i < w.level; i++) {
      const d = w.def.lv[i];
      if (!d) continue;
      for (const k in d) s[k] += d[k];
    }
  },
  maxLevel(def) {
    return def.maxLevel || def.lv.length;
  },
  // 应用玩家全局属性后的有效属性
  eff(g, w) {
    const st = g.p.stats;
    const s = w.s;
    return {
      dmg: s.damage * st.might,
      cd: Math.max(0.1, s.cooldown * st.cooldown),
      n: s.amount + st.amount,
      area: (s.area || 1) * st.area,
      speed: (s.speed || 0) * st.projSpeed,
      duration: (s.duration || 0) * st.duration,
      pierce: s.pierce || 0,
      kb: s.kb || 0,
      crit: (s.crit || 0) + st.crit,
      interval: s.interval || 0,
      healKill: s.healKill || 0,
      healHit: s.healHit || 0,
    };
  },
  update(g, w, dt) {
    const def = w.def;
    const e = this.eff(g, w);
    if (def.aura) {
      def.tick(g, w, dt, e);
      return;
    }
    if (def.orbit) {
      if (w.active > 0) {
        w.active -= dt;
        def.tick(g, w, dt, e);
        if (w.active <= 0) w.cd = e.cd;
        return;
      }
      w.cd -= dt;
      if (w.cd <= 0) {
        w.active = e.duration;
        AudioSys.sfx('book');
      }
      return;
    }
    w.cd -= dt;
    if (w.cd <= 0) {
      w.cd += e.cd;
      if (w.cd < 0) w.cd = 0.05;
      def.fire(g, w, e);
    }
  },
};
