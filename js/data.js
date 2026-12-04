'use strict';
// 全部内容与数值配置：被动遗物、敌人、角色、永久强化、波次时间表、事件表

const CONFIG = {
  MAX_ENEMIES: 1500, // 敌人池容量；实际同屏上限见 ENEMY_CAP（按设备与画质档位调整）
  ENEMY_CAP: 1500,
  MAX_PROJECTILES: 800,
  MAX_GEMS: 500,
  MAX_PARTICLES: 600,
  MAX_TEXTS: 180,
  MAX_BULLETS: 300,
  MAX_ZONES: 80,
  MAX_PICKUPS: 80,
  MAX_DECALS: 180,
  MAX_FX: 120,
  PLAYER_SPEED: 62, // 原生像素/秒（16px = 一个精灵宽）
  PLAYER_R: 6,
  MAGNET: 36,
  IFRAMES: 0.5,
  CRIT: 0.05,
  CRIT_MULT: 2,
  COOLDOWN_FLOOR: 0.4,
  WAVE_SLOTS: 6,
  PASSIVE_SLOTS: 6,
  RUN_LENGTH: 1800, // 一局 30 分钟后死神降临
  CHEST_HEAL: 30,
};

// 被动遗物：apply(st, lv) 把 lv 级的效果累加到玩家属性 st 上（每次变更都从零重算）
const PASSIVES = {
  nightshade: { name: '龙葵果', icon: 'nightshade', max: 5, weight: 100, desc: '伤害 +10%', apply: (st, lv) => { st.might += 0.1 * lv; } },
  armor: { name: '圣骸甲', icon: 'armor', max: 5, weight: 100, desc: '受到伤害 -1', apply: (st, lv) => { st.armor += lv; } },
  hollowHeart: { name: '空心之心', icon: 'hollowHeart', max: 5, weight: 100, desc: '最大生命 +10%', apply: (st, lv) => { st.maxHpMul += 0.1 * lv; } },
  ravenWings: { name: '渡鸦之翼', icon: 'ravenWings', max: 5, weight: 100, desc: '移动速度 +5%', apply: (st, lv) => { st.speedMul += 0.05 * lv; } },
  candelabrador: { name: '黑烛台', icon: 'candelabrador', max: 5, weight: 100, desc: '攻击范围 +5%', apply: (st, lv) => { st.area += 0.05 * lv; } },
  emptyTome: { name: '空卷轴', icon: 'emptyTome', max: 5, weight: 100, desc: '冷却 -4%', apply: (st, lv) => { st.cooldown -= 0.04 * lv; } },
  duplicator: { name: '双生烛', icon: 'duplicator', max: 2, weight: 55, desc: '投射物数量 +1', apply: (st, lv) => { st.amount += lv; } },
  bracer: { name: '护腕', icon: 'bracer', max: 5, weight: 100, desc: '投射物速度 +10%', apply: (st, lv) => { st.projSpeed += 0.1 * lv; } },
  luckCharm: { name: '黑猫护符', icon: 'luckCharm', max: 5, weight: 100, desc: '幸运 +10%', apply: (st, lv) => { st.luck += 0.1 * lv; } },
  crown: { name: '亡者王冠', icon: 'crown', max: 5, weight: 100, desc: '经验获取 +8%', apply: (st, lv) => { st.growth += 0.08 * lv; } },
  attractorb: { name: '引魂灯', icon: 'attractorb', max: 3, weight: 100, desc: '拾取范围 +30%', apply: (st, lv) => { st.magnet += 0.3 * lv; } },
  pummarola: { name: '血橙', icon: 'pummarola', max: 5, weight: 100, desc: '每秒回复 0.2 生命', apply: (st, lv) => { st.regen += 0.2 * lv; } },
  spellbinder: { name: '咒术书', icon: 'spellbinder', max: 5, weight: 100, desc: '持续时间 +10%', apply: (st, lv) => { st.duration += 0.1 * lv; } },
};

// 敌人：speed/dmg 为基础值，随时间由 Game.diff() 放大；xp 1/2/3 对应 小/中/大 经验宝石
const ENEMIES = {
  bat: { name: '蝙蝠', sprite: 'bat', hp: 3, speed: 38, dmg: 5, r: 6, xp: 1, anim: 7 },
  zombie: { name: '僵尸', sprite: 'zombie', hp: 12, speed: 20, dmg: 8, r: 7, xp: 1, anim: 5 },
  skeleton: { name: '骷髅', sprite: 'skeleton', hp: 18, speed: 30, dmg: 10, r: 7, xp: 1, anim: 6 },
  ghost: { name: '幽魂', sprite: 'ghost', hp: 25, speed: 36, dmg: 8, r: 7, xp: 1, anim: 4, ghost: true, behavior: 'drift' },
  werewolf: { name: '狼人', sprite: 'werewolf', hp: 60, speed: 48, dmg: 14, r: 8, xp: 2, anim: 8, behavior: 'lunge' },
  gargoyle: { name: '石像鬼', sprite: 'gargoyle', hp: 150, speed: 18, dmg: 16, r: 9, xp: 2, anim: 3, kbRes: 0.8 },
  cultist: { name: '邪教徒', sprite: 'cultist', hp: 80, speed: 28, dmg: 10, r: 7, xp: 2, anim: 4, behavior: 'shoot', shootCd: 3.0, bullet: 'ebolt', bullets: 1, bdmg: 10, bspeed: 90, keepDist: 150 },
  hellhound: { name: '地狱犬', sprite: 'hellhound', hp: 90, speed: 55, dmg: 14, r: 8, xp: 2, anim: 9, behavior: 'zigzag' },
  banshee: { name: '女妖', sprite: 'banshee', hp: 120, speed: 40, dmg: 12, r: 8, xp: 2, anim: 4, behavior: 'shoot', shootCd: 4.0, bullet: 'ewave', bullets: 3, bdmg: 8, bspeed: 80, keepDist: 180 },
  reaper: { name: '死神', sprite: 'reaper', hp: 5000, speed: 70, dmg: 200, r: 11, xp: 0, anim: 4, boss: true, behavior: 'reaper', kbRes: 1 },
};

// 可选角色：mods 为初始属性加成，weapon 为初始武器，cost 为解锁金币
const CHARS = [
  { id: 'victor', name: '维克多', title: '血月猎手', weapon: 'whip', cost: 0, hp: 100, speed: 1.0,
    mods: { might: 0.15 }, desc: '银鞭在手，夜行者的噩梦。伤害 +15%。',
    perks: ['伤害 +15%'] },
  { id: 'isabella', name: '伊莎贝拉', title: '荆棘女巫', weapon: 'wand', cost: 0, hp: 95, speed: 1.0,
    mods: { cooldown: -0.1, area: 0.05 }, desc: '禁书页间的低语化作追魂之光。冷却 -10%，范围 +5%。',
    perks: ['冷却 -10%', '范围 +5%'] },
  { id: 'dorian', name: '多里安', title: '暗巷刺客', weapon: 'knife', cost: 200, hp: 90, speed: 1.0,
    mods: { speed: 0.15, projSpeed: 0.1 }, desc: '影子未至，飞刀已到。移速 +15%，投射物速度 +10%。',
    perks: ['移速 +15%', '投射物速度 +10%'] },
  { id: 'mary', name: '玛丽', title: '沉默圣女', weapon: 'bible', cost: 400, hp: 110, speed: 0.95,
    mods: { magnet: 0.25, regen: 0.3, area: 0.1 }, desc: '圣书环绕，死者不得近身。拾取范围 +25%，每秒回复 0.3，范围 +10%。',
    perks: ['拾取范围 +25%', '每秒回复 0.3', '范围 +10%'] },
];

// 永久强化（金币购买，跨局生效）
const POWERUPS = [
  { id: 'might', name: '力量', desc: '伤害 +5% / 级', max: 5, cost: (l) => 150 + l * 150 },
  { id: 'armor', name: '护甲', desc: '受到伤害 -1 / 级', max: 3, cost: (l) => 200 + l * 200 },
  { id: 'maxHp', name: '生命', desc: '最大生命 +10% / 级', max: 3, cost: (l) => 200 + l * 200 },
  { id: 'regen', name: '回复', desc: '每秒回复 +0.1 / 级', max: 3, cost: (l) => 250 + l * 250 },
  { id: 'speed', name: '速度', desc: '移速 +4% / 级', max: 3, cost: (l) => 200 + l * 200 },
  { id: 'magnet', name: '磁力', desc: '拾取范围 +20% / 级', max: 3, cost: (l) => 150 + l * 150 },
  { id: 'luck', name: '幸运', desc: '幸运 +8% / 级', max: 3, cost: (l) => 250 + l * 250 },
  { id: 'growth', name: '成长', desc: '经验获取 +6% / 级', max: 3, cost: (l) => 250 + l * 250 },
  { id: 'greed', name: '贪婪', desc: '金币 +10% / 级', max: 3, cost: (l) => 300 + l * 300 },
  { id: 'cooldown', name: '冷却', desc: '冷却 -3% / 级', max: 2, cost: (l) => 400 + l * 400 },
  { id: 'amount', name: '数量', desc: '投射物数量 +1', max: 1, cost: () => 2000 },
  { id: 'reroll', name: '重投', desc: '升级时重投次数 +1 / 级', max: 2, cost: (l) => 300 + l * 400 },
  { id: 'banish', name: '放逐', desc: '升级时放逐次数 +1 / 级', max: 2, cost: (l) => 300 + l * 400 },
  { id: 'revive', name: '复活', desc: '每局可额外复活 1 次（50% 生命）', max: 1, cost: () => 1000 },
];

// 常规波次：until(秒) 之前有效；每 int 秒生成 n[0]~n[1] 只，类型按权重随机
const WAVES = [
  { until: 60, int: 1.1, n: [1, 2], types: [['bat', 1]] },
  { until: 150, int: 0.8, n: [2, 3], types: [['bat', 3], ['zombie', 2]] },
  { until: 210, int: 0.65, n: [3, 4], types: [['zombie', 3], ['skeleton', 2], ['bat', 1]] },
  { until: 300, int: 0.5, n: [3, 5], types: [['skeleton', 4], ['zombie', 2], ['bat', 2]] },
  { until: 420, int: 0.42, n: [4, 5], types: [['ghost', 3], ['skeleton', 3], ['zombie', 1]] },
  { until: 600, int: 0.36, n: [5, 6], types: [['zombie', 3], ['ghost', 3], ['skeleton', 2]] },
  { until: 720, int: 0.32, n: [5, 7], types: [['werewolf', 3], ['skeleton', 3], ['ghost', 1]] },
  { until: 900, int: 0.28, n: [6, 8], types: [['gargoyle', 3], ['werewolf', 2], ['ghost', 2]] },
  { until: 1080, int: 0.25, n: [7, 9], types: [['cultist', 3], ['gargoyle', 2], ['ghost', 2]] },
  { until: 1200, int: 0.22, n: [8, 10], types: [['hellhound', 3], ['werewolf', 2], ['gargoyle', 2]] },
  { until: 1380, int: 0.2, n: [9, 11], types: [['banshee', 3], ['hellhound', 2], ['cultist', 2]] },
  { until: 1500, int: 0.18, n: [10, 12], types: [['banshee', 3], ['hellhound', 3], ['werewolf', 2], ['gargoyle', 2]] },
  { until: 1800, int: 0.16, n: [11, 14], types: [['banshee', 3], ['hellhound', 3], ['gargoyle', 3], ['werewolf', 2], ['cultist', 2]] },
  { until: Infinity, int: 0.15, n: [12, 15], types: [['banshee', 3], ['hellhound', 3], ['gargoyle', 3], ['werewolf', 2], ['cultist', 2]] },
];

// 时间点事件：ring=环绕圈阵，swarm=持续蜂群，elite=精英(掉宝箱)，reaper=终局死神
const EVENTS = [
  { t: 180, type: 'ring', enemy: 'bat', n: 36, msg: '蝙蝠圈阵' },
  { t: 300, type: 'elite', enemy: 'bat', hpMul: 60, name: '蝠王' },
  { t: 420, type: 'swarm', enemy: 'ghost', n: 90, dur: 15, msg: '幽魂潮涌' },
  { t: 600, type: 'elite', enemy: 'skeleton', hpMul: 40, name: '骸骨巨像' },
  { t: 720, type: 'ring', enemy: 'werewolf', n: 28, msg: '狼群环伺' },
  { t: 900, type: 'elite', enemy: 'werewolf', hpMul: 14, name: '阿尔法狼王' },
  { t: 1020, type: 'ring', enemy: 'cultist', n: 20, msg: '邪教仪式' },
  { t: 1020, type: 'swarm', enemy: 'skeleton', n: 60, dur: 10 },
  { t: 1200, type: 'elite', enemy: 'gargoyle', hpMul: 12, name: '石像鬼之王' },
  { t: 1320, type: 'ring', enemy: 'banshee', n: 18, msg: '女妖哀嚎' },
  { t: 1500, type: 'elite', enemy: 'banshee', hpMul: 10, name: '女妖女王' },
  { t: 1800, type: 'reaper', msg: '死神降临' },
  { t: 1860, type: 'reaper' },
  { t: 1920, type: 'reaper' },
];
