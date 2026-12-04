'use strict';
// 通用工具：数学、随机、哈希、对象池、空间网格

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
function rand(a = 1, b) {
  return b === undefined ? Math.random() * a : a + Math.random() * (b - a);
}
function randInt(a, b) {
  return a + Math.floor(Math.random() * (b - a + 1));
}
function pick(arr) {
  return arr[(Math.random() * arr.length) | 0];
}
function chance(p) {
  return Math.random() < p;
}
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    const t = a[i];
    a[i] = a[j];
    a[j] = t;
  }
  return a;
}
// 整数坐标 → [0,1) 的确定性哈希，用于无限地图的装饰物摆放
function hash2(x, y, s = 0) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function fmtTime(sec) {
  sec = Math.max(0, Math.floor(sec));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m + ':' + (s < 10 ? '0' : '') + s;
}
function fmtNum(n) {
  n = Math.floor(n);
  return n >= 100000 ? Math.floor(n / 1000) + 'k' : String(n);
}
function weightedPick(list, wfn) {
  let total = 0;
  for (let i = 0; i < list.length; i++) total += wfn(list[i]);
  let r = Math.random() * total;
  for (let i = 0; i < list.length; i++) {
    r -= wfn(list[i]);
    if (r <= 0) return list[i];
  }
  return list[list.length - 1];
}

// 固定容量对象池：alloc 取出一个空闲对象，release 归还
class Pool {
  constructor(n, init) {
    this.items = new Array(n);
    this.free = new Array(n);
    for (let i = 0; i < n; i++) {
      const o = init();
      o.active = false;
      o._i = i;
      this.items[i] = o;
      this.free[i] = n - 1 - i;
    }
    this.cap = n;
  }
  alloc() {
    if (this.free.length === 0) return null;
    const o = this.items[this.free.pop()];
    o.active = true;
    return o;
  }
  release(o) {
    o.active = false;
    this.free.push(o._i);
  }
  reset() {
    this.free.length = 0;
    for (let i = 0; i < this.cap; i++) {
      this.items[i].active = false;
      this.free[i] = this.cap - 1 - i;
    }
  }
  get count() {
    return this.cap - this.free.length;
  }
}

// 空间哈希网格：每帧重建，用于投射物/范围伤害/玩家接触的近邻查询
class Grid {
  constructor(cell) {
    this.cell = cell;
    this.map = new Map();
    this.spare = [];
  }
  clear() {
    for (const arr of this.map.values()) {
      arr.length = 0;
      this.spare.push(arr);
    }
    this.map.clear();
  }
  key(cx, cy) {
    return (cx + 16384) * 32768 + (cy + 16384);
  }
  insert(e) {
    const c = this.cell;
    const k = this.key(Math.floor(e.x / c), Math.floor(e.y / c));
    let arr = this.map.get(k);
    if (!arr) {
      arr = this.spare.pop() || [];
      this.map.set(k, arr);
    }
    arr.push(e);
  }
  // 遍历与圆 (x,y,r) 所覆盖格子内的所有实体，实际距离由调用方判断
  query(x, y, r, fn) {
    const c = this.cell;
    const x0 = Math.floor((x - r) / c);
    const x1 = Math.floor((x + r) / c);
    const y0 = Math.floor((y - r) / c);
    const y1 = Math.floor((y + r) / c);
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        const arr = this.map.get(this.key(cx, cy));
        if (!arr) continue;
        for (let i = 0; i < arr.length; i++) fn(arr[i]);
      }
    }
  }
}
