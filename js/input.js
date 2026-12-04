'use strict';
// 输入：键盘 WASD/方向键 + 触屏/鼠标虚拟摇杆；Game.auto 时由自动驾驶接管
const Input = {
  keys: new Set(),
  joy: { active: false, id: -1, bx: 0, by: 0, x: 0, y: 0 },
  auto: null,
  joyEl: null,
  knobEl: null,
  JOY_R: 56,
  init(canvas) {
    window.addEventListener('keydown', (e) => {
      const gk = this.isGameKey(e.code);
      if (gk) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      Game.onKey(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => {
      this.keys.clear();
      // 失焦时强制松开摇杆，避免手指已离开但角色仍在移动
      this.joy.active = false;
      this.joy.x = 0;
      this.joy.y = 0;
      if (this.joyEl) this.joyEl.classList.remove('on');
    });
    this.joyEl = document.getElementById('joy');
    this.knobEl = document.getElementById('joy-knob');
    canvas.addEventListener('pointerdown', (e) => this.joyStart(e));
    window.addEventListener('pointermove', (e) => this.joyMove(e));
    window.addEventListener('pointerup', (e) => this.joyEnd(e));
    window.addEventListener('pointercancel', (e) => this.joyEnd(e));
  },
  isGameKey(c) {
    return c.startsWith('Arrow') || c === 'Space';
  },
  axis() {
    if (this.auto) return this.auto;
    let x = 0;
    let y = 0;
    const k = this.keys;
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
    if (k.has('KeyW') || k.has('ArrowUp')) y -= 1;
    if (k.has('KeyS') || k.has('ArrowDown')) y += 1;
    if (x || y) {
      const l = Math.hypot(x, y);
      return { x: x / l, y: y / l };
    }
    if (this.joy.active) return { x: this.joy.x, y: this.joy.y };
    return { x: 0, y: 0 };
  },
  joyStart(e) {
    if (Game.state !== 'playing' || this.joy.active) return;
    const j = this.joy;
    j.active = true;
    j.id = e.pointerId;
    j.bx = e.clientX;
    j.by = e.clientY;
    j.x = 0;
    j.y = 0;
    if (this.joyEl) {
      this.joyEl.style.transform = `translate(${j.bx}px, ${j.by}px) translate(-50%, -50%)`;
      this.joyEl.classList.add('on');
      this.knobEl.style.transform = 'translate(0px, 0px)';
    }
  },
  joyMove(e) {
    const j = this.joy;
    if (!j.active || e.pointerId !== j.id) return;
    let dx = e.clientX - j.bx;
    let dy = e.clientY - j.by;
    const d = Math.hypot(dx, dy);
    if (d > this.JOY_R) {
      dx = (dx / d) * this.JOY_R;
      dy = (dy / d) * this.JOY_R;
    }
    j.x = dx / this.JOY_R;
    j.y = dy / this.JOY_R;
    if (this.knobEl) this.knobEl.style.transform = `translate(${dx}px, ${dy}px)`;
  },
  joyEnd(e) {
    const j = this.joy;
    if (!j.active || e.pointerId !== j.id) return;
    j.active = false;
    j.x = 0;
    j.y = 0;
    if (this.joyEl) this.joyEl.classList.remove('on');
  },
};
