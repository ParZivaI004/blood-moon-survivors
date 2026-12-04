'use strict';
// 世界：地面贴图、装饰物确定性摆放、可破坏烛台、光照贴图、菜单背景
const World = {
  T: 128, // 地面贴图尺寸（原生像素）
  C: 64, // 装饰物摆放网格
  tiles: [],
  trees: [],
  decals: [],
  lightImg: null,
  glowImg: null,
  coolImg: null,
  redImg: null,
  fogImg: null,
  shadowImg: null,
  zoneImgs: {},
  vignette: null,
  menuBg: null,
  destroyed: new Set(),
  bakedS: 0,

  // 烘焙与缩放相关的位图（窗口缩放变化时重新生成）
  bake(S, W, H) {
    if (this.bakedS !== S) {
      this.tiles = [];
      for (let i = 0; i < 8; i++) this.tiles.push(this.makeTile(i, S));
      this.trees = [0, 1, 2].map((i) => this.makeTree(i, S));
      this.lightImg = radial(128, [[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(255,255,255,0.9)'], [0.7, 'rgba(255,255,255,0.35)'], [1, 'rgba(255,255,255,0)']]);
      this.glowImg = radial(64, [[0, 'rgba(255,170,80,0.9)'], [1, 'rgba(255,120,40,0)']]);
      this.coolImg = radial(64, [[0, 'rgba(150,210,255,0.8)'], [1, 'rgba(120,180,255,0)']]);
      this.redImg = radial(64, [[0, 'rgba(255,40,60,0.8)'], [1, 'rgba(255,20,40,0)']]);
      this.fogImg = radial(128, [[0, 'rgba(170,160,200,0.9)'], [1, 'rgba(170,160,200,0)']]);
      this.zoneImgs = {
        holy: radial(96, [[0, 'rgba(120,220,255,0.75)'], [0.6, 'rgba(80,160,255,0.45)'], [1, 'rgba(60,120,255,0)']]),
        green: radial(96, [[0, 'rgba(140,255,170,0.75)'], [0.6, 'rgba(60,220,140,0.45)'], [1, 'rgba(40,180,120,0)']]),
      };
      const sh = document.createElement('canvas');
      sh.width = 14 * S;
      sh.height = 5 * S;
      const sg = sh.getContext('2d');
      sg.fillStyle = 'rgba(0,0,0,0.5)';
      sg.beginPath();
      sg.ellipse(7 * S, 2.5 * S, 7 * S, 2.4 * S, 0, 0, TAU);
      sg.fill();
      this.shadowImg = sh;
      this.decals = [0, 1, 2].map((i) => {
        const c = document.createElement('canvas');
        c.width = 12 * S;
        c.height = 8 * S;
        const g = c.getContext('2d');
        const rng = mulberry32(900 + i);
        g.fillStyle = i === 2 ? 'rgba(110,14,28,0.85)' : 'rgba(90,12,24,0.8)';
        for (let n = 0; n < 7; n++) {
          const x = (2 + rng() * 8) * S;
          const y = (2 + rng() * 4) * S;
          const r = (1 + rng() * 2) * S;
          g.beginPath();
          g.ellipse(x, y, r * 1.3, r * 0.8, rng() * 3, 0, TAU);
          g.fill();
        }
        return c;
      });
      this.bakedS = S;
    }
    this.vignette = this.makeVignette(W, H);
    this.menuBg = this.makeMenuBg(W, H, S);
  },

  makeTile(i, S) {
    const T = this.T;
    const c = document.createElement('canvas');
    c.width = c.height = T * S;
    const g = c.getContext('2d');
    const rng = mulberry32(1000 + i * 77);
    const fl = Math.floor;
    g.fillStyle = '#171220';
    g.fillRect(0, 0, c.width, c.height);
    const px = (x, y, col) => {
      g.fillStyle = col;
      g.fillRect(x * S, y * S, S, S);
    };
    for (let n = 0; n < 1100; n++) px(fl(rng() * T), fl(rng() * T), pick(['#1b1526', '#141020', '#1d1727', '#191322', '#1a1424']));
    for (let n = 0; n < 3; n++) {
      const cx = 28 + rng() * (T - 56);
      const cy = 28 + rng() * (T - 56);
      const r = 8 + rng() * 14;
      for (let y = -r; y <= r; y++) {
        for (let x = -r; x <= r; x++) {
          if (x * x + y * y <= r * r && rng() < 0.8) px(fl(cx + x), fl(cy + y), rng() < 0.7 ? '#1f1829' : '#221a2e');
        }
      }
    }
    for (let n = 0; n < 26; n++) {
      const x = fl(4 + rng() * (T - 8));
      const y = fl(4 + rng() * (T - 8));
      const col = rng() < 0.5 ? '#2f3527' : '#3a3b2a';
      px(x, y, col);
      if (rng() < 0.6) px(x, y - 1, col);
      if (rng() < 0.4) px(x + 1, y, col);
    }
    for (let n = 0; n < 12; n++) {
      const x = fl(2 + rng() * (T - 4));
      const y = fl(2 + rng() * (T - 4));
      px(x, y, '#2a2633');
      if (rng() < 0.5) px(x + 1, y, '#231f2c');
    }
    for (let n = 0; n < 2; n++) {
      let x = fl(10 + rng() * (T - 20));
      let y = fl(10 + rng() * (T - 20));
      let len = 6 + rng() * 10;
      let dx = rng() < 0.5 ? 1 : -1;
      while (len-- > 0) {
        px(x, y, '#0f0b16');
        x += dx;
        y += rng() < 0.5 ? 0 : 1;
        if (rng() < 0.15) dx = -dx;
      }
    }
    return c;
  },

  // 程序化枯树：像素级递归分枝，再按缩放烘焙
  makeTree(i, S) {
    const w = 40;
    const h = 56;
    const small = document.createElement('canvas');
    small.width = w;
    small.height = h;
    const g = small.getContext('2d');
    const rng = mulberry32(500 + i * 31);
    const line = (x0, y0, x1, y1, th, col) => {
      const dx = Math.abs(x1 - x0);
      const dy = Math.abs(y1 - y0);
      const sx = x0 < x1 ? 1 : -1;
      const sy = y0 < y1 ? 1 : -1;
      let err = dx - dy;
      g.fillStyle = col;
      for (let guard = 0; guard < 400; guard++) {
        g.fillRect(Math.round(x0) - (th >> 1), Math.round(y0) - (th >> 1), th, th);
        if (Math.abs(x0 - x1) < 0.5 && Math.abs(y0 - y1) < 0.5) break;
        const e2 = 2 * err;
        if (e2 > -dy) {
          err -= dy;
          x0 += sx;
        }
        if (e2 < dx) {
          err += dx;
          y0 += sy;
        }
      }
    };
    const branch = (x, y, a, len, th, depth) => {
      const x1 = x + Math.cos(a) * len;
      const y1 = y + Math.sin(a) * len;
      line(x, y, x1, y1, th, depth > 2 ? '#1d1620' : '#251b28');
      if (depth <= 0) return;
      const n = depth >= 3 ? 2 : rng() < 0.5 ? 2 : 3;
      for (let k = 0; k < n; k++) {
        branch(x1, y1, a + (k - (n - 1) / 2) * (0.45 + rng() * 0.4) + (rng() - 0.5) * 0.2, len * (0.68 + rng() * 0.12), Math.max(1, th - 1), depth - 1);
      }
    };
    branch(w / 2, h - 1, -Math.PI / 2 + (rng() - 0.5) * 0.2, 15, 3, 5);
    const c = document.createElement('canvas');
    c.width = w * S;
    c.height = h * S;
    const cg = c.getContext('2d');
    cg.imageSmoothingEnabled = false;
    cg.drawImage(small, 0, 0, c.width, c.height);
    return c;
  },

  makeVignette(W, H) {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) / 2);
    gr.addColorStop(0, 'rgba(5,2,10,0)');
    gr.addColorStop(1, 'rgba(5,2,10,0.6)');
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
    return c;
  },

  // 标题界面静态背景：血月、远山、城堡剪影
  makeMenuBg(W, H, S) {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d');
    const rng = mulberry32(2024);
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#07040e');
    sky.addColorStop(0.55, '#1b0a24');
    sky.addColorStop(1, '#2c0f1f');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(220,200,255,0.6)';
    for (let i = 0; i < 160; i++) {
      g.globalAlpha = 0.2 + rng() * 0.6;
      g.fillRect(fl2(rng() * W), fl2(rng() * H * 0.6), 1 + (rng() < 0.2 ? 1 : 0), 1 + (rng() < 0.2 ? 1 : 0));
    }
    g.globalAlpha = 1;
    const mx = W * 0.72;
    const my = H * 0.3;
    const mr = Math.min(W, H) * 0.17;
    const glow = g.createRadialGradient(mx, my, mr * 0.6, mx, my, mr * 2.8);
    glow.addColorStop(0, 'rgba(255,90,70,0.35)');
    glow.addColorStop(1, 'rgba(255,60,60,0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, W, H);
    const moon = g.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, mr * 0.1, mx, my, mr);
    moon.addColorStop(0, '#ffd9c4');
    moon.addColorStop(0.5, '#e8604a');
    moon.addColorStop(1, '#8f1d22');
    g.fillStyle = moon;
    g.beginPath();
    g.arc(mx, my, mr, 0, TAU);
    g.fill();
    g.fillStyle = 'rgba(120,20,30,0.35)';
    for (let i = 0; i < 9; i++) {
      const a = rng() * TAU;
      const d = rng() * mr * 0.75;
      const r = mr * (0.05 + rng() * 0.12);
      g.beginPath();
      g.arc(mx + Math.cos(a) * d, my + Math.sin(a) * d, r, 0, TAU);
      g.fill();
    }
    // 远山
    g.fillStyle = '#0e0813';
    g.beginPath();
    g.moveTo(0, H * 0.68);
    for (let x = 0; x <= W; x += 20) g.lineTo(x, H * 0.6 + Math.sin(x * 0.004) * H * 0.05 + Math.sin(x * 0.013) * H * 0.02);
    g.lineTo(W, H);
    g.lineTo(0, H);
    g.fill();
    // 城堡剪影
    g.fillStyle = '#0a0610';
    const cx = W * 0.14;
    const base = H * 0.7;
    const towers = [[0, 60, 0.1], [70, 110, 0.08], [130, 80, 0.12], [210, 150, 0.09], [280, 70, 0.1]];
    for (const [dx, th, tw] of towers) {
      const w = W * tw;
      g.fillRect(cx + dx * (W / 1400), base - th * (H / 800), w, H);
      const top = base - th * (H / 800);
      g.beginPath();
      g.moveTo(cx + dx * (W / 1400) - w * 0.1, top);
      g.lineTo(cx + dx * (W / 1400) + w / 2, top - w * 1.2);
      g.lineTo(cx + dx * (W / 1400) + w * 1.1, top);
      g.fill();
    }
    g.fillRect(cx - W * 0.02, base - H * 0.04, W * 0.3, H);
    g.fillStyle = '#ff9a3c';
    for (let i = 0; i < 14; i++) {
      const tw = towers[i % towers.length];
      g.globalAlpha = 0.5 + rng() * 0.5;
      g.fillRect(cx + tw[0] * (W / 1400) + W * tw[2] * 0.4, base - tw[1] * (H / 800) + rng() * th2(tw[1], H), 3, 5);
    }
    g.globalAlpha = 1;
    g.fillStyle = '#08050c';
    g.fillRect(0, H * 0.86, W, H * 0.14);
    return c;
  },

  drawMenu(ctx, g) {
    const W = g.W;
    const H = g.H;
    const t = g.clock;
    ctx.drawImage(this.menuBg, 0, 0);
    ctx.globalAlpha = 0.08;
    for (let i = 0; i < 7; i++) {
      const x = ((t * (12 + i * 3) + i * 400) % (W + 400)) - 200;
      const y = H * (0.55 + 0.06 * i);
      const w = 500 + i * 80;
      const h = 120 + i * 20;
      ctx.drawImage(this.fogImg, x - w / 2, y - h / 2, w, h);
    }
    ctx.globalAlpha = 1;
    const sp = Sprites.get('bat');
    for (let i = 0; i < 14; i++) {
      const sp2 = 20 + i * 4;
      const x = ((t * sp2 + i * 331) % (W + 200)) - 100;
      const y = H * 0.15 + Math.sin(t * 1.5 + i) * 30 + (i % 5) * 28;
      const f = sp.frames[(fl2(t * 8 + i) + i) % 2];
      const img = i % 2 ? f.img : f.flip;
      const k = 1 + (i % 3) * 0.6;
      ctx.drawImage(img, x, y, img.width * k, img.height * k);
    }
  },

  drawGround(ctx, ox, oy, g) {
    const S = g.S;
    const T = this.T;
    const camX = ox / S;
    const camY = oy / S;
    const i0 = Math.floor(camX / T);
    const i1 = Math.floor((camX + g.VW) / T);
    const j0 = Math.floor(camY / T);
    const j1 = Math.floor((camY + g.VH) / T);
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const v = fl2(hash2(i, j, 11) * 8) % 8;
        ctx.drawImage(this.tiles[v], i * T * S - ox, j * T * S - oy);
      }
    }
  },

  // 按网格确定性摆放装饰；烛台可破坏，同时收集光照源与碰撞列表
  drawDecor(ctx, ox, oy, g) {
    const S = g.S;
    const C = this.C;
    const camX = ox / S;
    const camY = oy / S;
    const t = g.clock;
    const i0 = Math.floor(camX / C);
    const i1 = Math.floor((camX + g.VW) / C);
    const j0 = Math.floor(camY / C);
    const j1 = Math.floor((camY + g.VH) / C);
    const lights = g.lights;
    const props = g.props;
    props.length = 0;
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const h = hash2(i, j, 21);
        if (h > 0.42) continue;
        const x = i * C + 7 + hash2(i, j, 22) * (C - 14);
        const y = j * C + 12 + hash2(i, j, 23) * (C - 16);
        const sx = Math.round(x * S) - ox;
        const sy = Math.round(y * S) - oy;
        const blit = (name, frame) => {
          const sp = Sprites.get(name);
          const n = sp.frames.length;
          const img = sp.frames[frame ? (((frame % n) + n) % n) : 0].img;
          ctx.globalAlpha = sp.alpha;
          ctx.drawImage(img, sx - (img.width >> 1), sy - img.height + S);
          ctx.globalAlpha = 1;
        };
        if (h < 0.03) {
          const key = i * 100003 + j;
          if (!this.destroyed.has(key)) {
            blit('candelabra', fl2(t * 6 + i + j));
            lights.push({ x, y: y - 12, r: 46, warm: true, flicker: true });
            props.push({ x, y: y - 8, key });
          }
        } else if (h < 0.065) {
          const tr = this.trees[fl2(hash2(i, j, 24) * 3) % 3];
          ctx.drawImage(tr, sx - (tr.width >> 1), sy - tr.height + S);
        } else if (h < 0.12) blit(hash2(i, j, 24) < 0.6 ? 'grave1' : 'grave2');
        else if (h < 0.14) blit('pillar');
        else if (h < 0.155) blit('coffin');
        else if (h < 0.19) blit(hash2(i, j, 25) < 0.5 ? 'bones' : 'skull');
        else if (h < 0.33) blit('shrub');
        else {
          blit('candle');
          lights.push({ x, y: y - 6, r: 24, warm: true, flicker: true });
        }
      }
    }
  },

  // 光照：低分辨率画布先铺满暗色，再用径向光斑“挖掉”暗色，最后叠加到主画面
  drawLighting(ctx, g) {
    const lctx = g.lctx;
    const LS = g.LS;
    const W = g.lightCv.width;
    const H = g.lightCv.height;
    const S = g.S / LS;
    const ox = g.ox / LS;
    const oy = g.oy / LS;
    lctx.globalCompositeOperation = 'source-over';
    lctx.globalAlpha = 1;
    lctx.fillStyle = 'rgba(8,5,18,0.45)';
    lctx.fillRect(0, 0, W, H);
    lctx.globalCompositeOperation = 'destination-out';
    const clock = g.clock;
    for (let i = 0; i < g.lights.length; i++) {
      const L = g.lights[i];
      let r = L.r;
      if (L.flicker) r *= 0.9 + 0.1 * Math.sin(clock * 14 + L.x);
      const px = L.x * S - ox;
      const py = L.y * S - oy;
      const pr = r * S;
      lctx.globalAlpha = L.a === undefined ? 1 : L.a;
      lctx.drawImage(this.lightImg, px - pr, py - pr, pr * 2, pr * 2);
    }
    lctx.globalAlpha = 1;
    lctx.globalCompositeOperation = 'source-over';
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(g.lightCv, 0, 0, g.W, g.H);
    ctx.imageSmoothingEnabled = false;
    // 暖色/冷色辉光
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < g.lights.length; i++) {
      const L = g.lights[i];
      if (!L.warm && !L.cool) continue;
      const px = L.x * g.S - g.ox;
      const py = L.y * g.S - g.oy;
      const pr = L.r * g.S * (L.glow === undefined ? 0.6 : L.glow);
      ctx.globalAlpha = L.ga === undefined ? 0.22 : L.ga;
      ctx.drawImage(L.cool ? this.coolImg : this.glowImg, px - pr, py - pr, pr * 2, pr * 2);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  },

  drawFog(ctx, g) {
    const W = g.W;
    const H = g.H;
    const t = g.clock;
    ctx.globalAlpha = 0.06;
    for (let i = 0; i < 6; i++) {
      const x = ((t * (10 + i * 4) + i * 500) % (W + 500)) - 250;
      const y = H * (0.2 + 0.14 * i) + Math.sin(t * 0.3 + i) * 20;
      const w = 600 + i * 90;
      const h = 140 + i * 20;
      ctx.drawImage(this.fogImg, x - w / 2, y - h / 2, w, h);
    }
    ctx.globalAlpha = 1;
  },
};

function radial(size, stops) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [p, col] of stops) gr.addColorStop(p, col);
  g.fillStyle = gr;
  g.fillRect(0, 0, size, size);
  return c;
}
function fl2(v) {
  return Math.floor(v);
}
function th2(th, H) {
  return (th * (H / 800)) * 0.6;
}
