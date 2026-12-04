'use strict';
// 入口：初始化并启动主循环
window.addEventListener('load', () => {
  UI.el.hud = document.getElementById('hud');
  const ids = [
    'xpfill', 'lvl', 'timer', 'kills', 'coins', 'wslots', 'pslots', 'bossbar', 'bossname', 'bossfill', 'banner', 'hint',
    'lu-cards', 'btn-reroll', 'btn-banish', 'btn-skip', 'char-list', 'char-detail', 'pw-list', 'chest-roulette',
    'chest-rewards', 'btn-chest-ok', 'pause-weapons', 'pause-passives', 'pause-stats', 'over-title', 'over-sub',
    'over-stats', 'over-gold', 'toast',
  ];
  for (const id of ids) UI.el[id] = document.getElementById(id);
  Game.init();
  UI.init();
  UI.syncMute();
  document.getElementById('chest-art').src = Sprites.portrait('chest', 160);
  if (Game.sheet) {
    document.getElementById('ui').style.display = 'none';
  } else UI.showTitle();
  let last = performance.now();
  const frame = (now) => {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.1) dt = 0.1;
    try {
      Game.frame(dt);
    } catch (err) {
      console.error(err);
    }
  };
  requestAnimationFrame(frame);
});
