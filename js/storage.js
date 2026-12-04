'use strict';
// localStorage 存档：金币、永久强化、角色解锁、最佳纪录
const Save = {
  KEY: 'bms_save_v1',
  data: null,
  defaults() {
    return {
      v: 1,
      gold: 0,
      pw: {},
      chars: { victor: true, isabella: true },
      best: { time: 0, kills: 0, level: 0, wins: 0 },
      total: { runs: 0, kills: 0 },
      muted: false,
      lastChar: 'victor',
      mode: 'standard',
    };
  },
  load() {
    const d = this.defaults();
    try {
      const raw = localStorage.getItem(this.KEY);
      if (raw) {
        const o = JSON.parse(raw);
        Object.assign(d, o, { pw: o.pw || {}, chars: Object.assign({ victor: true, isabella: true }, o.chars || {}), best: Object.assign(d.best, o.best || {}), total: Object.assign(d.total, o.total || {}) });
      }
    } catch (e) {
      // 存档损坏时使用默认值
    }
    this.data = d;
  },
  save() {
    try {
      localStorage.setItem(this.KEY, JSON.stringify(this.data));
    } catch (e) {
      // 隐私模式等情况下忽略写入失败
    }
  },
  reset() {
    this.data = this.defaults();
    this.save();
  },
  powerLevel(id) {
    return this.data.pw[id] || 0;
  },
};
