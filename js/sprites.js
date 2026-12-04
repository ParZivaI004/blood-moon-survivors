'use strict';
// 像素画资源：所有美术均为代码内定义的 ASCII 像素图，启动时按当前缩放烘焙为位图（无外部图片文件）
// '.' 与空格为透明；字符通过调色板映射为颜色
const Sprites = (() => {
  const PAL = {
    k: '#120c1a', K: '#231a30', w: '#e8e0c8', W: '#ffffff', r: '#a31621', R: '#ff4757',
    g: '#c9a44a', G: '#f3d77a', p: '#5b3a7e', P: '#9b6fd0', L: '#d9b8ff', c: '#1c1626',
    C: '#2b2d42', s: '#d9c5a3', S: '#7b7f8e', e: '#7ee7f0', b: '#3a2a2a', B: '#5a3a2a',
    l: '#4f7a3a', Y: '#ffd43b', o: '#ff7b1a', t: '#4a3b5c', d: '#9fc5d6', h: '#2a1f3d',
    f: '#6b5a5e', F: '#4f4146', m: '#7a9e6a', M: '#5c7d4f', v: '#e9e4f0', x: '#2f2440',
    X: '#4a3a5e', i: '#6b2d2d', D: '#7fb5cc', a: '#a9d6e8', A: '#c9a44a',
  };
  const defs = {};
  const cache = {};
  const iconCache = {};

  function def(name, rows, pal, extra) {
    defs[name] = Object.assign({ rows, pal: pal || null }, extra || {});
  }
  // 复用其它精灵的形状，仅换色（用于进化武器图标等）
  function recolor(name, src, pal) {
    defs[name] = { rows: null, pal, src };
  }

  // ---------------- 角色：公共身体 + 可换头部 ----------------
  const HEADS = {
    hat: [
      '................',
      '.....hhhhh......',
      '....hhhhhhh.....',
      '..HHHHHHHHHHH...',
      '...sssssssss....',
      '...sksssksss....',
      '....sssssss.....',
    ],
    witch: [
      '.......h........',
      '......hhh.......',
      '.....hhhhh......',
      '....hhhhhhh.....',
      '..HHHHHHHHHHH...',
      '...isksskssi....',
      '...isssssssi....',
    ],
    hood: [
      '................',
      '.....fffff......',
      '....fffffff.....',
      '...fffffffff....',
      '...ffsssssff....',
      '...fsksskskf....',
      '...fKKKKKKKf....',
    ],
    veil: [
      '................',
      '.....vvvvv......',
      '....vvvvvvv.....',
      '...vvvvvvvvv....',
      '...vvsssssvv....',
      '...vvsksskvv....',
      '...vvsssssvv....',
    ],
  };
  const BODY_A = [
    '....AAAAAAA.....',
    '...scccccccs....',
    '...scccccccs....',
    '....ccccccc.....',
    '.....ggggg......',
    '.....cc.cc......',
    '.....cc.cc......',
    '.....bb.bb......',
    '................',
  ];
  const BODY_B = [
    '....AAAAAAA.....',
    '...scccccccs....',
    '...scccccccs....',
    '....ccccccc.....',
    '.....ggggg......',
    '....cc...cc.....',
    '....cc...cc.....',
    '....bb...bb.....',
    '................',
  ];
  const CHARS = {
    victor: { head: 'hat', pal: { c: '#2b2d42', A: '#a31621', h: '#1c1626', H: '#3a3350', s: '#d9c5a3', g: '#c9a44a', b: '#120c1a' } },
    isabella: { head: 'witch', pal: { c: '#4a2c6b', A: '#8a63b5', h: '#2a1f3d', H: '#5b3a7e', i: '#6b2d2d', s: '#e8d5c0', g: '#c9a44a', b: '#120c1a' } },
    dorian: { head: 'hood', pal: { c: '#2a2a35', A: '#4a4a5a', f: '#1c1c24', K: '#120c1a', s: '#c9b8a0', g: '#8d99ae', b: '#120c1a' } },
    mary: { head: 'veil', pal: { c: '#d8d2e0', A: '#8a63b5', v: '#efeaf5', s: '#e8d5c0', g: '#c9a44a', b: '#3a2a5a' } },
  };
  for (const id in CHARS) {
    const c = CHARS[id];
    def('char_' + id, null, c.pal, {
      frames: [HEADS[c.head].concat(BODY_A), HEADS[c.head].concat(BODY_B)],
    });
  }

  // ---------------- 敌人 ----------------
  def('bat', null, { 1: '#3a2350', 2: '#5a3a7e', r: '#ff4757', w: '#ffffff' }, {
    frames: [
      [
        '................',
        '................',
        '.1............1.',
        '.12..........21.',
        '.1121......1211.',
        '.11121....12111.',
        '..111111111111..',
        '..111111111111..',
        '...1111111111...',
        '....1rr11rr1....',
        '.....111111.....',
        '......w..w......',
        '................',
      ],
      [
        '................',
        '................',
        '................',
        '................',
        '.....111111.....',
        '....11111111....',
        '..111111111111..',
        '.12111111111121.',
        '1221111111111221',
        '1..11rr11rr11..1',
        '....11111111....',
        '.....w1..1w.....',
        '................',
      ],
    ],
  });
  def('zombie', [
    '................',
    '.....mmmmm......',
    '....mmmmmmm.....',
    '....mkmmkmm.....',
    '....mmmmmmm.....',
    '.....mMMmm......',
    '....ttttttt.....',
    '..m.ttttttt.m...',
    '..mmtttttttmm...',
    '.mm.ttttttt.mm..',
    '....ttttttt.....',
    '....tt.t.tt.....',
    '.....CC.CC......',
    '.....CC.CC......',
    '.....bb.bb......',
    '................',
  ]);
  def('skeleton', [
    '................',
    '.....wwwww......',
    '....wwwwwww.....',
    '....wkkwkkw.....',
    '....wwwwwww.....',
    '.....wkwkw......',
    '......www.......',
    '....wwwwwww.....',
    '....w.www.w.....',
    '....wwwwwww.....',
    '....w.www.w.....',
    '.....wwwww......',
    '.....ww.ww......',
    '.....ww.ww......',
    '.....w...w......',
    '................',
  ]);
  def('ghost', [
    '................',
    '.....wwwww......',
    '....wwwwwww.....',
    '...wwwwwwwww....',
    '...wwkkwwwkkw...',
    '...wwwwwwwww....',
    '...wwwkkkkww....',
    '...wwwwwwwww....',
    '..wwwwwwwwwww...',
    '..ww.ww.ww.ww...',
    '..w...w...w.....',
    '................',
  ], { w: '#cfe8f0', k: '#1a2a3a' }, { alpha: 0.8 });
  def('werewolf', [
    '................',
    '..F..........F..',
    '..ff........ff..',
    '..ffffffffffff..',
    '..ffrffffffrff..',
    '..ffffffffffff..',
    '..fffFffffFfff..',
    '...fffwffwfff...',
    '....ffffffff....',
    '..ffffffffffff..',
    '.ffffffffffffff.',
    '.f.fffffffff..f.',
    '.f..ffffffff..f.',
    '....ff....ff....',
    '...fff....fff...',
    '................',
  ]);
  def('gargoyle', [
    '................',
    '..S..........S..',
    '..SS..ssss..SS..',
    '.SSSSssssssSSSS.',
    '.SSSSsrsrssSSSS.',
    '..SSssssssssSS..',
    '..S...ssss...S..',
    '.SSS.ssssss.SSS.',
    '.SSSSssssssSSSS.',
    '..S..ssssss..S..',
    '.....ssssss.....',
    '.....sss.sss....',
    '.....ss...ss....',
    '....SS.....SS...',
    '................',
  ], { s: '#7b7f8e', S: '#5a5d6b', r: '#ff4757' });
  def('cultist', [
    '................',
    '......rrr.......',
    '.....rrrrr......',
    '....rrrrrrr.....',
    '...rrrRRRrrr....',
    '...rrRkkkRrr....',
    '...rrRekeRrr....',
    '...rrrRkRrrr....',
    '..rrrrrrrrrrr...',
    '..rrrrgggrrrr...',
    '.rrrrrrrrrrrrr..',
    '.r.rrrrrrrrr.r..',
    '...rrrrrrrrr....',
    '...rrrrrrrrr....',
    '...rrrrrrrrr....',
    '................',
  ], { r: '#3b1f4e', R: '#6a4590', k: '#0d0714', e: '#ff4757' });
  def('hellhound', [
    '................',
    '..x..........x..',
    '..xx........xx..',
    '..xxxxxxxxxxxx..',
    '..xxxoxxxxoxxx..',
    '..xxxxxxxxxxxx..',
    '..xxxXxxxxXxxx..',
    '...xxxwxxwxxx...',
    '....xxxxxxxx....',
    '..xxxxxxxxxxxx..',
    '.xxxxxxxxxxxxxx.',
    '.xx.xxxxxxxx.xx.',
    '....xx....xx....',
    '...xxx....xxx...',
    '................',
  ]);
  def('banshee', [
    '................',
    '.....hhhhh......',
    '....hhhhhhh.....',
    '...hhssssshh....',
    '...hseesseesh...',
    '...hssssssshh...',
    '...hsskkksshh...',
    '..hhhsssssshh...',
    '..hhddddddddhh..',
    '..h.dddddddd.h..',
    '....dDddddDd....',
    '....dddddddd....',
    '....dDddddDd....',
    '....dddddddd....',
    '...dddddddddd...',
    '................',
  ], { h: '#2b2d42', s: '#e8f4f8', e: '#7ee7f0', k: '#0d0714', d: '#a9d6e8', D: '#7fb5cc' });
  def('reaper', [
    '................',
    '.....rrrrr...WW.',
    '....rrrrrrr.WWW.',
    '...rrrrrrrrrWWWW',
    '...rrkkkkkrr.S..',
    '...rrkrkrkrr.S..',
    '...rrrkkkrr..S..',
    '..rrrrrrrrr..S..',
    '..rrrrrrrrr..S..',
    '.rrrrrrrrrr..S..',
    '.r.rrrrrrrr..S..',
    '...rrrrrrrr..S..',
    '...rrrrrrrr..S..',
    '..rrrrrrrrrr.S..',
    '.rrrrrrrrrrrrS..',
    '.rrrrrrrrrr.....',
  ], { r: '#14101c', k: '#000000', S: '#5a5d6b', W: '#e0e6ed' });

  // ---------------- 投射物 ----------------
  def('bolt', [
    '...P...',
    '..PLP..',
    '.PLWLP.',
    'PLWWWLP',
    '.PLWLP.',
    '..PLP..',
    '...P...',
  ]);
  def('knife', [
    '..W..',
    '.kWk.',
    '.kWk.',
    '.kWk.',
    '.kWk.',
    '.kWk.',
    'kgWgk',
    '.kgk.',
    '.kgk.',
    '.kgk.',
    '..k..',
  ]);
  def('axe', [
    '....kkkk....',
    '..kkSSSSkk..',
    '.kSSSSSSSSk.',
    '.kSSSkkSSSk.',
    '.kSSkkkkSSk.',
    '.kkkkBBkkkk.',
    '....kBBk....',
    '....kBBk....',
    '....kBBk....',
    '....kBBk....',
    '....kkkk....',
  ]);
  def('cross', [
    '...kkk...',
    '...kGk...',
    '...kGk...',
    '.kkkGkkk.',
    'kGGGGGGGk',
    'kGGGGGGGk',
    '.kkkGkkk.',
    '...kGk...',
    '...kGk...',
    '...kGk...',
    '...kGk...',
    '...kkk...',
  ]);
  def('book', [
    '.kkkkkkkk.',
    'kppppppppk',
    'kppkggkppk',
    'kppkggkppk',
    'kpwkkkkwpk',
    'kpwppppwpk',
    'kpwppppwpk',
    'kwwwwwwwwk',
    '.kkkkkkkk.',
  ]);
  def('fireball', [
    '....o....',
    '..oorr...',
    '.orRRYo..',
    '.orYYYRo',
    'orRYWYYo',
    '.orYYYRo',
    '..orRRo..',
    '...rr....',
    '.........',
  ]);
  def('flask', [
    '.kWk.',
    '.kWk.',
    'kkkkk',
    'kweek',
    'kweek',
    'kkkkk',
    '.kkk.',
  ]);
  def('ebolt', [
    '..ppp..',
    '.pPWPp.',
    'pPWWWPp',
    'pWWWWWp',
    'pPWWWPp',
    '.pPWPp.',
    '..ppp..',
  ], { p: '#5b3a7e', P: '#9b6fd0', W: '#ffffff' });
  def('ewave', [
    '..eeee..',
    '.eWWWWe.',
    'eW...WWe',
    '.eWWWWe.',
    '..eeee..',
  ], { e: '#4aa3b8', W: '#cfeff5' });
  recolor('bolt_evo', 'bolt', { P: '#c9a44a', L: '#f3d77a' });
  recolor('knife_evo', 'knife', { W: '#7ee7f0', G: '#2a5aa8', g: '#7ee7f0' });
  recolor('axe_evo', 'axe', { S: '#9b6fd0', B: '#2a1f3d' });
  recolor('cross_evo', 'cross', { G: '#ffffff', k: '#c9a44a' });
  recolor('book_evo', 'book', { p: '#a31621', g: '#ff4757', w: '#e8e0c8' });
  recolor('fireball_evo', 'fireball', { R: '#7ee7f0', Y: '#ffffff', W: '#ffffff', r: '#2a5aa8', o: '#4a90e2' });

  // ---------------- 掉落物 ----------------
  const GEM = ['...w...', '..wPw..', '.wPPPw.', 'wPPLPPw', '.wPLPw.', '..wPw..', '...w...'];
  def('gem_s', GEM, { w: '#0d2b4e', P: '#2f7fe8', L: '#9ad4ff' });
  def('gem_m', GEM, { w: '#2a0d4e', P: '#8a3fe8', L: '#d9b0ff' });
  def('gem_b', GEM, { w: '#4e0d12', P: '#e83a3a', L: '#ffb0a0' });
  def('coin', [
    '..gggg..',
    '.gGGGGg.',
    'gGGwwGGg',
    'gGwGGwGg',
    'gGwGGwGg',
    'gGGwwGGg',
    '.gGGGGg.',
    '..gggg..',
  ]);
  def('vial', [
    '..www..',
    '..wkw..',
    '..wkw..',
    '.wwwww.',
    '.wrrrw.',
    'wrrRrrw',
    'wrrrrrw',
    '.wrrrw.',
    '..www..',
  ], { w: '#cfd8e3', r: '#a31621', R: '#ff5a5a' });
  def('lantern', [
    '...k....',
    '..k.k...',
    '.kwwwk..',
    '.wkwkw..',
    '.wwwww..',
    '.k.e.k..',
    '.keeeek.',
    '.k.e.k..',
    '.kwwwk..',
    '..k.k...',
  ], { w: '#8d99ae' });
  def('chest', [
    '..kkkkkkkkkk..',
    '.kbbbbbbbbbbk.',
    'kbggggggggggbk',
    'kbbbbbbbbbbbbk',
    'kggggggggggggk',
    'kbbbbkkkkbbbbk',
    'kbbbbkGGkbbbbk',
    'kbbbbkkkkbbbbk',
    'kbbbbbbbbbbbbk',
    '.kkkkkkkkkkkk.',
  ], { b: '#5a3a2a' });

  // ---------------- 武器图标 ----------------
  def('whip', [
    '................',
    '...........kk...',
    '..........kwwk..',
    '.........kw..k..',
    '..kkkkkkkw...k..',
    '.kGGGGGGk....k..',
    '.kGGGGGk.....k..',
    '..kGGGGk......k.',
    '...kGGGk.......k',
    '....kGGk........',
    '.....kGGk.......',
    '......kGk.......',
    '.......kk.......',
    '................',
    '................',
    '................',
  ]);
  def('wand', [
    '................',
    '.......L........',
    '......LPL.......',
    '...k..LPL..k....',
    '..kPk..L..kPk...',
    '...kPk...kPk....',
    '....kPk.kPk.....',
    '.....kPkPk......',
    '......kPk.......',
    '.......k........',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ]);
  def('knife', [
    '................',
    '.......kk.......',
    '......kWWk......',
    '......kWWk......',
    '......kWWk......',
    '......kWWk......',
    '.....kkWWkk.....',
    '....kGGkkGGk....',
    '......kGGk......',
    '......kGGk......',
    '.......kk.......',
    '................',
    '................',
    '................',
    '................',
    '................',
  ]);
  def('axe', [
    '................',
    '......kkkkk.....',
    '.....kSSSSSk....',
    '....kSSSSSSSkk..',
    '....kSSkkkkSSSk.',
    '....kSk...kkSSk.',
    '....kk...kkkkk..',
    '.........kBBk...',
    '.........kBBk...',
    '.........kBBk...',
    '.........kBBk...',
    '.........kBBk...',
    '..........kk....',
    '................',
    '................',
    '................',
  ]);
  def('cross', [
    '................',
    '.......kk.......',
    '......kGGk......',
    '......kGGk......',
    '......kGGk......',
    '....kkkGGkkk....',
    '...kGGGGGGGGk...',
    '...kGGGGGGGGk...',
    '....kkkGGkkk....',
    '......kGGk......',
    '......kGGk......',
    '......kGGk......',
    '......kkkk......',
    '................',
    '................',
    '................',
  ]);
  def('bible', [
    '................',
    '..kkkkkkkkkkk...',
    '.kppppppppppwk..',
    '.kppppkgkpppwk..',
    '.kppppkgkpppwk..',
    '.kpppkgggkppwk..',
    '.kppppkgkpppwk..',
    '.kppppkgkpppwk..',
    '.kppppppppppwk..',
    '.kkkkkkkkkkkkk..',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ]);
  def('garlic', [
    '................',
    '.......kk.......',
    '......kwwk......',
    '.....kwwwwk.....',
    '....kwwwwwwk....',
    '...kwwkwwkwwk...',
    '..kwwkwwwwwkwk..',
    '..kwkwwwwwwwkwk.',
    '..kwkwwwwwwwkwk.',
    '...kwkwwwwwkwk..',
    '....kkwwwwwkk...',
    '......kkkkk.....',
    '................',
    '................',
    '................',
    '................',
  ]);
  def('holywater', [
    '................',
    '.......kk.......',
    '......kwwk......',
    '......kwwk......',
    '.....kkwwkk.....',
    '....kwwwwwwwk...',
    '...kwwwwwwwwk...',
    '..kwwweeewwwk...',
    '..kwwweeeeewwwk.',
    '..kwwweeeewwwk..',
    '...kwwweeewwwk..',
    '....kwwwwwwwk...',
    '.....kkkkkkk....',
    '................',
    '................',
    '................',
  ]);
  def('lightning', [
    '................',
    '.....kkkkkk.....',
    '....kGGGGGGk....',
    '...kGGGYYGGGGk..',
    '...kGGGYYYGGk...',
    '....kGGYYYYYk...',
    '....kGGGYYYGGk..',
    '...kGGGYYGGGGk..',
    '....kGGGGGGGk...',
    '.....kkkkkk.....',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ]);
  def('firewand', [
    '................',
    '..........r.....',
    '.........rRr....',
    '........rRRRr...',
    '..k....rRRYRRr..',
    '.kPk...rRYRRr...',
    '..kPk..rRRRr....',
    '...kPk..rrr.....',
    '....kPk.........',
    '.....kPk........',
    '......kk........',
    '................',
    '................',
    '................',
    '................',
    '................',
  ]);
  recolor('bloodyTear', 'whip', { w: '#ff4757', G: '#a31621' });
  recolor('holyWand', 'wand', { P: '#c9a44a', L: '#f3d77a' });
  recolor('thousandEdge', 'knife', { W: '#7ee7f0', G: '#2a5aa8' });
  recolor('deathSpiral', 'axe', { S: '#9b6fd0', B: '#2a1f3d' });
  recolor('heavenSword', 'cross', { G: '#ffffff', k: '#c9a44a' });
  recolor('unholyVengeance', 'bible', { p: '#a31621', g: '#ff4757', w: '#e8e0c8' });
  recolor('soulEater', 'garlic', { w: '#9b6fd0', k: '#2a1f3d' });
  recolor('laBorra', 'holywater', { e: '#7bed9f' });
  recolor('thunderLoop', 'lightning', { G: '#9b6fd0', Y: '#7ee7f0' });
  recolor('hellfire', 'firewand', { R: '#7ee7f0', Y: '#ffffff', r: '#2a5aa8', o: '#4a90e2' });

  // ---------------- 被动遗物图标 ----------------
  def('nightshade', [
    '................',
    '.......lll......',
    '......lllll.....',
    '.....lll.lll....',
    '.......l.l......',
    '....kkk...kkk...',
    '...kBBBk.kBBBk..',
    '..kBBLBBkBBBBBk.',
    '..kBBBBBBBLBBk..',
    '...kBBBBBBBBk...',
    '....kkBBBBkk....',
    '......kkkk......',
    '................',
    '................',
    '................',
    '................',
  ], { B: '#5b3a7e' });
  def('armor', [
    '................',
    '...kkkkkkkkkk...',
    '..kSSSSSSSSSSk..',
    '..kSSSSSSSSSSk..',
    '..kSSSSggSSSSk..',
    '..kSSSSggSSSSk..',
    '...kSSSggSSSk...',
    '...kSSSSSSSSk...',
    '....kSSSSSSk....',
    '.....kSSSSk.....',
    '......kSSk......',
    '.......kk.......',
    '................',
    '................',
    '................',
    '................',
  ]);
  def('hollowHeart', [
    '................',
    '................',
    '...kkk....kkk...',
    '..krrrk..krrrk..',
    '.krrrrrkkrrrrrk.',
    '.krrrrrrrrrrrrk.',
    '.krrrrkkkkrrrrk.',
    '..krrrk..krrrk..',
    '...krrk..krrk...',
    '....krk..krk....',
    '.....kk..kk.....',
    '......kkkk......',
    '.......kk.......',
    '................',
    '................',
    '................',
  ]);
  def('ravenWings', [
    '................',
    '.kk..........kk.',
    'kffk........kffk',
    'kfffk......kfffk',
    '.kfffk....kfffk.',
    '..kfffk..kfffk..',
    '...kfffkkfffk...',
    '....kffffffk....',
    '.....kffffk.....',
    '......kkkk......',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ], { f: '#2b2d42' });
  def('candelabrador', [
    '................',
    '.......Y........',
    '......YYY.......',
    '......YrY.......',
    '.......r........',
    '......kWk.......',
    '......kWk.......',
    '......kWk.......',
    '......kWk.......',
    '.....kkkkkk.....',
    '....kGGGGGGk....',
    '....kGGGGGGk....',
    '.....kkkkkk.....',
    '................',
    '................',
    '................',
  ]);
  def('emptyTome', [
    '................',
    '...kkkkkkkkkk...',
    '..kwwwwwwwwwwk..',
    '..kwppppppppwk..',
    '..kwpkkkkkkpwk..',
    '..kwpkkkkkkpwk..',
    '..kwppppppppwk..',
    '..kwpkkkkkkpwk..',
    '..kwpkkkkkkpwk..',
    '..kwppppppppwk..',
    '..kwwwwwwwwwwk..',
    '...kkkkkkkkkk...',
    '................',
    '................',
    '................',
    '................',
  ]);
  def('duplicator', [
    '................',
    '.....kk.........',
    '....kPPk........',
    '...kPLPPk..kk...',
    '..kPLLPPk.kPPk..',
    '...kPLPPk.kPLPPk',
    '....kPPk.kPLLPPk',
    '.....kk..kPLPPk.',
    '...........kPPk.',
    '............kk..',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ]);
  def('bracer', [
    '................',
    '................',
    '....kkkkkk......',
    '...kSSSSSSk.....',
    '..kSSSSSSSSk....',
    '..kSSkkkkSSk....',
    '..kSSk..kSSk....',
    '..kSSSSSSSSk....',
    '...kSSSSSSk.....',
    '....kSSSSk......',
    '....kkkkkk......',
    '................',
    '................',
    '................',
    '................',
    '................',
  ]);
  def('luckCharm', [
    '................',
    '...kk....kk.....',
    '..kcck..kcck....',
    '..kccckkccck....',
    '..kcccccccck....',
    '..kcGccccGck....',
    '..kcccccccck....',
    '...kccckccck....',
    '...kccccccck....',
    '....kkkkkkk.....',
    '..............kk',
    '.............kc.',
    '..............k.',
    '................',
    '................',
    '................',
  ], { c: '#1c1626', G: '#f3d77a' });
  def('crown', [
    '................',
    '................',
    '...k...kk...k...',
    '...kk.kGGk.kk...',
    '...kGkkGGkkGk...',
    '...kGGGGGGGGk...',
    '..kGGgGGGGgGGk..',
    '..kGGGGGGGGGGk..',
    '..kRGGGGGGGGRk..',
    '..kGGGGGGGGGGk..',
    '...kkkkkkkkkk...',
    '................',
    '................',
    '................',
    '................',
    '................',
  ]);
  def('attractorb', null, null, { src: 'lantern' });
  def('pummarola', [
    '................',
    '.......ll.......',
    '......lll.......',
    '.....kkrkk......',
    '....krrrrrrk....',
    '...krrRrrrrrk...',
    '...krRrrrrrrk...',
    '...krrrrrrrrk...',
    '...krrrrrrrrk...',
    '....krrrrrrk....',
    '.....kkrrkk.....',
    '.......kk.......',
    '................',
    '................',
    '................',
    '................',
  ]);
  def('spellbinder', [
    '................',
    '..kkkkkkkkkkkk..',
    '.kddddddggdddddk',
    '.kddddddddddddk.',
    '.kddkkkeekkkddk.',
    '.kddkeeeeeeekdk.',
    '.kddkkkeekkkddk.',
    '.kddddddddddddk.',
    '.kddddddddddddk.',
    '.kddddddddddddk.',
    '.kkkkkkkkkkkkkk.',
    '................',
    '................',
    '................',
    '................',
    '................',
  ], { d: '#3a2a1e' });

  // ---------------- 场景装饰 ----------------
  def('grave1', [
    '...kkkkkk...',
    '..kssssssk..',
    '.kssssssssk.',
    '.kssskkssssk',
    '.ksskGGksssk',
    '.kssskkssssk',
    '.kssssssssk.',
    '.kssssssssk.',
    '.ksSssssSsk.',
    '.kssssssssk.',
    '.kkkkkkkkkk.',
  ], { s: '#6f7385', S: '#4f5263', G: '#3a3d4a' });
  def('grave2', [
    '...kkkk...',
    '...kssk...',
    '...kssk...',
    '.kkksskkk.',
    '.kssssssk.',
    '.kssssssk.',
    '...kssk...',
    '...kssk...',
    '...kssk...',
    '...kssk...',
    '...kssk...',
    '..kkkkkk..',
    '.kssssssk.',
    '.kssssssk.',
    '.kkkkkkkk.',
  ], { s: '#6f7385' });
  def('pillar', [
    '.kkkkkkkk.',
    '.kSSSSSSk.',
    '.kSSSSSSk.',
    'kkkkkkkkkk',
    'kssssssssk',
    'ksssksssSk',
    'kssssssssk',
    'kSsssssssk',
    'kssskssssk',
    'kssssssssk',
    'ksssssskSk',
    'kSsssssssk',
    'kssssssssk',
    'kkkkkkkkkk',
    '.kSSSSSSk.',
    '.kSSSSSSk.',
    '.kkkkkkkk.',
  ], { s: '#5f6373', S: '#44475a' });
  def('bones', [
    '............',
    '..kk....kk..',
    '.kwwkkkkwwk.',
    '..kkwwwwkk..',
    '....kkkk....',
    '............',
  ], { w: '#9a95a8' });
  def('skull', [
    '..kkkk..',
    '.kwwwwk.',
    '.wkkkkw.',
    '.kwwwwk.',
    '..kwwk..',
    '..kkkk..',
  ], { w: '#9a95a8' });
  def('candle', [
    '..Y...',
    '.YYY..',
    '..r...',
    '.kWk..',
    '.kWk..',
    '.kWk..',
    '.kWk..',
    'kkkkk.',
  ], { W: '#d8d2e0' });
  const CANDELABRA_A = [
    '.Y......Y.',
    'YYY....YYY',
    '.r......r.',
    '.W......W.',
    '.W..YY..W.',
    '.W.YYYY.W.',
    '.W..rr..W.',
    '.W...W..W.',
    '.W...W..W.',
    '.k..kk..k.',
    '..kkkkkk..',
    '....kk....',
    '....kk....',
    '....kk....',
    '...kkkk...',
    '..kkkkkk..',
  ];
  const CANDELABRA_B = [
    '..Y....Y..',
    '.YYY..YYY.',
    '..r....r..',
    '.W......W.',
    '.W...YY.W.',
    '.W.YYYY.W.',
    '.W..rr..W.',
    '.W...W..W.',
    '.W...W..W.',
    '.k..kk..k.',
    '..kkkkkk..',
    '....kk....',
    '....kk....',
    '....kk....',
    '...kkkk...',
    '..kkkkkk..',
  ];
  def('candelabra', null, { W: '#d8d2e0', k: '#231a30' }, { frames: [CANDELABRA_A, CANDELABRA_B] });
  def('coffin', [
    '.....kkkk.....',
    '....kbbbbk....',
    '....kbbbbk....',
    '...kbbbbbbk...',
    '...kbkggkbk...',
    '..kbbbggbbbk..',
    '..kbbbggbbbk..',
    '..kbbbbbbbbk..',
    '.kbbbbbbbbbbk.',
    '.kbbbbbbbbbbk.',
    '.kbbbbbbbbbbk.',
    '.kbbbbbbbbbbk.',
    '.kbbbbbbbbbbk.',
    '..kbbbbbbbbk..',
    '..kbbbbbbbbk..',
    '...kbbbbbbk...',
    '...kbbbbbbk...',
    '....kbbbbk....',
    '....kbbbbk....',
    '.....kkkk.....',
  ], { b: '#3a2a2a' });
  def('shrub', [
    '....k....k....',
    '.k..k...k.k...',
    '..k.k..k...k..',
    '...kkkk...k...',
    '....kkkkkkk...',
    '......kkk.....',
    '.......k......',
    '.......k......',
  ], { k: '#2a2230' });

  // ---------------- 烘焙 ----------------
  function drawRows(rows, pal, scale) {
    let w = 0;
    for (let i = 0; i < rows.length; i++) if (rows[i].length > w) w = rows[i].length;
    const c = document.createElement('canvas');
    c.width = w * scale;
    c.height = rows.length * scale;
    const g = c.getContext('2d');
    for (let y = 0; y < rows.length; y++) {
      const row = rows[y];
      for (let x = 0; x < row.length; x++) {
        const col = pal[row[x]];
        if (!col) continue;
        g.fillStyle = col;
        g.fillRect(x * scale, y * scale, scale, scale);
      }
    }
    return c;
  }
  function toWhite(c) {
    const o = document.createElement('canvas');
    o.width = c.width;
    o.height = c.height;
    const g = o.getContext('2d');
    g.drawImage(c, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, o.width, o.height);
    return o;
  }
  function toFlip(c) {
    const o = document.createElement('canvas');
    o.width = c.width;
    o.height = c.height;
    const g = o.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.translate(o.width, 0);
    g.scale(-1, 1);
    g.drawImage(c, 0, 0);
    return o;
  }
  function palOf(d) {
    const src = d.src ? defs[d.src] : null;
    return Object.assign({}, PAL, (src && src.pal) || {}, d.pal || {});
  }
  function rowsOf(d, frame) {
    const src = d.src ? defs[d.src] : null;
    if (d.frames) return d.frames[frame];
    return d.rows || src.rows;
  }
  // 按像素缩放烘焙全部精灵：每帧生成 正常/翻转/纯白(受击闪白)/翻转纯白 四张位图
  let bakedS = 0;
  function bake(scale) {
    if (bakedS === scale) return; // 缩放未变时复用已烘焙的位图，避免窗口尺寸变化时无谓重绘
    bakedS = scale;
    for (const name in defs) {
      const d = defs[name];
      const pal = palOf(d);
      const n = d.frames ? d.frames.length : 1;
      const frames = [];
      let w = 0;
      let h = 0;
      for (let f = 0; f < n; f++) {
        const rows = rowsOf(d, f);
        const img = drawRows(rows, pal, scale);
        const white = toWhite(img);
        frames.push({ img, white, flip: toFlip(img), wflip: toFlip(white) });
        if (rows.length > h) h = rows.length;
        if (img.width / scale > w) w = img.width / scale;
      }
      cache[name] = { name, frames, w, h, alpha: d.alpha || 1 };
    }
  }
  function get(name) {
    return cache[name];
  }
  // 16x16 网格内居中的图标（HUD、卡牌），返回 dataURL
  function icon(name, size = 64) {
    const key = name + '_' + size;
    if (iconCache[key]) return iconCache[key];
    const d = defs[name];
    const rows = rowsOf(d, 0);
    const img = drawRows(rows, palOf(d), 4);
    let w = 0;
    for (let i = 0; i < rows.length; i++) if (rows[i].length > w) w = rows[i].length;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    const sc = Math.min(size / 16, (size - Math.round(size / 8)) / Math.max(w, rows.length));
    const dw = Math.round(w * 4 * sc);
    const dh = Math.round(rows.length * 4 * sc);
    g.drawImage(img, Math.round((size - dw) / 2), Math.round((size - dh) / 2), dw, dh);
    const url = c.toDataURL();
    iconCache[key] = url;
    return url;
  }
  // 立绘：按放大倍数渲染精灵某一帧，返回 dataURL
  function portrait(name, px = 96, frame = 0) {
    const key = 'p_' + name + '_' + px + '_' + frame;
    if (iconCache[key]) return iconCache[key];
    const d = defs[name];
    const rows = rowsOf(d, frame);
    const img = drawRows(rows, palOf(d), 1);
    const sc = Math.floor(px / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = c.height = px;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    const dw = img.width * sc;
    const dh = img.height * sc;
    g.drawImage(img, Math.round((px - dw) / 2), Math.round((px - dh) / 2), dw, dh);
    const url = c.toDataURL();
    iconCache[key] = url;
    return url;
  }
  function names() {
    return Object.keys(defs);
  }

  return { PAL, defs, cache, bake, get, icon, portrait, names };
})();
