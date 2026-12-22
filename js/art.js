// ============================================================
//  Пиксель-арт: спрайты рисуются из строк, тайлы и фоны — кодом.
//  Обводка добавляется автоматически.
// ============================================================
const ART = (function () {
  'use strict';

  function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function g2(c) { const g = c.getContext('2d'); g.imageSmoothingEnabled = false; return g; }
  function rng(seed) {
    let s = (seed >>> 0) || 1;
    return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }
  function hash(x, y) { let h = (x * 374761393 + y * 668265263) >>> 0; h = (h ^ (h >> 13)) * 1274126177 >>> 0; return (h ^ (h >> 16)) >>> 0; }
  function px(g, col, x, y, w, h) { g.fillStyle = col; g.fillRect(x, y, w || 1, h || 1); }

  const OUT = '#3d2235';
  const PAL = {
    // Риана
    h: '#2c1922', H: '#5d3546', s: '#fad8c6', S: '#eab29d', e: '#2a1630', E: '#6b4a8f', w: '#ffffff',
    b: '#f7a0b6', m: '#c94f6d', d: '#6f1836', D: '#4b0f25', L: '#9f3259', f: '#2b141d', y: '#ffd56b',
    // Булочка
    g: '#c3bccf', G: '#9c93ae', q: '#e4e0ec', Q: '#faf8fd', p: '#f5a3ba', k: '#3d2235',
    // Барсик
    W: '#f3f1f8', c: '#d0cadf', x: '#4b4258', n: '#d99aa8',
  };

  function sprite(rows, opts) {
    opts = opts || {};
    const pal = Object.assign({}, PAL, opts.pal || {});
    const outline = opts.outline === undefined ? OUT : opts.outline;
    const h = rows.length, w = Math.max(...rows.map(r => r.length));
    const W = w + 2, H = h + 2;
    const c = mk(W, H), g = g2(c);
    const fill = new Uint8Array(W * H);
    const sparkle = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < rows[y].length; x++) {
        const ch = rows[y][x];
        const col = pal[ch];
        if (!col) continue;
        px(g, col, x + 1, y + 1);
        fill[(y + 1) * W + x + 1] = 1;
        if (opts.sparkle && (ch === 'd' || ch === 'L' || ch === 'D')) sparkle.push([x + 1, y + 1]);
      }
    }
    if (outline) {
      g.fillStyle = outline;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (fill[y * W + x]) continue;
        if ((x > 0 && fill[y * W + x - 1]) || (x < W - 1 && fill[y * W + x + 1]) ||
          (y > 0 && fill[(y - 1) * W + x]) || (y < H - 1 && fill[(y + 1) * W + x])) g.fillRect(x, y, 1, 1);
      }
    }
    return { c, w: W, h: H, sparkle };
  }
  function variant(base, changes) {
    const r = base.slice();
    for (const k in changes) r[+k] = changes[k];
    return r;
  }

  // ------------------------------------------------------------
  //  Риана (смотрит вправо). 16×31 + обводка
  // ------------------------------------------------------------
  const RIANA = [
    '.....hhhhhh.....',
    '...hhhhhhhhhh...',
    '..hhhHHHhhhhhh..',
    '.hhhHHhhhhhhhhh.',
    '.hhhhhhhhhhhhhh.',
    '.hhhhhhhhhhhhhh.',
    '.hhhhhssssssssh.',
    '.hhhhhswesswesh.',
    '.hhhhhseesseesh.',
    '.hhhhhbEEssEEbh.',
    '.hhhhhssssmsssh.',
    '.hhhhhhSssssS...',
    '.hhhhhh..ssS....',
    '.hhhhhssssssss..',
    '.hhhhhLddddddss.',
    '.hhhhhddddddds..',
    '.hhhhLddddddDs..',
    '..hhhLddddddDs..',
    '..hhhdddddddDs..',
    '...hhdddddddDs..',
    '....hLdddddddD..',
    '.....LdddddddD..',
    '.....LddddddddD.',
    '....LdddddddddD.',
    '....LdddddddddD.',
    '....LddddddDddD.',
    '...LdddddddDdddD',
    '...LdddddddDdddD',
    '...ddddddddddddD',
    '...DDDDDDDDDDDD.',
    '.....ff....ff...',
  ];
  const R_BLINK = { 7: '.hhhhhssssssssh.', 9: '.hhhhhbssssssbh.' };
  const R_WALK1 = {
    25: '....LddddddDddD.', 26: '...LdddddddDddD.', 27: '..LdddddddDdddD.',
    28: '..ddddddddddddD.', 29: '..DDDDDDDDDDDD..', 30: '...ff......ff...',
  };
  const R_WALK2 = {
    25: '....LdddddddDdD.', 26: '....LddddddDdddD', 27: '....LddddddDdddD',
    28: '....dddddddddddD', 29: '....DDDDDDDDDDDD', 30: '......ff.....ff.',
  };
  const R_JUMP = {
    12: '.hhhhhh..ssS.s..', 13: '.hhhhhsssssssss.',
    14: '.hhhhhLdddddd...', 15: '.hhhhhddddddd...', 16: '.hhhhLddddddD...',
    17: '..hhhLddddddD...', 18: '..hhhdddddddD...', 19: '...hhdddddddD...',
    26: '...LdddddddDdddD', 27: '..LddddddddDdddD', 28: '..dddddddddddddD',
    29: '.DDDDDDDDDDDDDD.', 30: '......ff........',
  };
  const R_BEG = RIANA.slice(0, 13).concat([
    '.hhhhhssssssss..',
    '.hhhhhLdsssddd..',
    '.hhhhhddSsSddd..',
    '.hhhhLddddddDd..',
    '..hhLdddddddDd..',
    '..hLddddddddDdd.',
    '.hLddddddddDdddD',
    '.LdddddddddDdddD',
    '.DDDDDDDDDDDDDDD',
  ]);
  R_BEG[9] = '.hhhhhbEwssEwbh.';

  const riana = {
    stand: sprite(RIANA, { sparkle: true }),
    blink: sprite(variant(RIANA, R_BLINK), { sparkle: true }),
    walk1: sprite(variant(RIANA, R_WALK1), { sparkle: true }),
    walk2: sprite(variant(RIANA, R_WALK2), { sparkle: true }),
    jump: sprite(variant(RIANA, R_JUMP), { sparkle: true }),
    beg: sprite(R_BEG, { sparkle: true }),
    begBlink: sprite(variant(R_BEG, { 7: '.hhhhhssssssssh.', 9: '.hhhhhbssssssbh.' }), { sparkle: true }),
  };

  // ------------------------------------------------------------
  //  Булочка — круглый вислоухий зайчик. 18×15
  // ------------------------------------------------------------
  const BUN = [
    '.......gggggg.......',
    '.....gggggggggg.....',
    '.GGkggggggggggggkGG.',
    'GGGkggggggggggggkGGG',
    'GGGkggggggggggggkGGG',
    'GGGkggweeggweeggkGGG',
    'GGGkggeeeggeeeggkGGG',
    'GGGkggEEwggEEwggkGGG',
    'GGGkgpgggppgggpgkGGG',
    'GGGkgggggGGgggggkGGG',
    '.GGkgggqqqqqqgggkGG.',
    '..GGgqqqqqqqqqqgGG..',
    '...gqqqqqqqqqqqqg...',
    '...gqqqqqqqqqqqqg...',
    '....gqqqqqqqqqqg....',
    '.....qqq....qqq.....',
  ];
  const BUN_EYES_CLOSED = { 5: 'GGGkggggggggggggkGGG', 6: 'GGGkggeeeggeeeggkGGG', 7: 'GGGkggggggggggggkGGG' };
  const BUN_PAWS = {
    10: '.GGkgggQQQQQQgggkGG.',
    11: '..GGggQQQkkQQQggGG..',
    12: '...gqqqQQqqQQqqqg...',
  };
  const bunny = {
    idle: sprite(BUN),
    blink: sprite(variant(BUN, BUN_EYES_CLOSED)),
    beg: sprite(variant(BUN, BUN_PAWS)),
    begBlink: sprite(variant(variant(BUN, BUN_PAWS), BUN_EYES_CLOSED)),
  };

  // ------------------------------------------------------------
  //  Барсик — снежный барс с огромными глазами. 18×15
  // ------------------------------------------------------------
  const LEO = [
    '...xx........xx...',
    '..xpWWWWWWWWWWpx..',
    '..WWWxWWxxWWxWWW..',
    '.WWxWWWWxxWWWWxWW.',
    '.WWWWWWWWWWWWWWWW.',
    '.WWWweeeWWweeeWWW.',
    '.WWWeeeeWWeeeeWWW.',
    '.WWWeeweWWeeweWWW.',
    '.WWWWeeWnnWeeWWWW.',
    '.cWWWWWWccWWWWWWc.',
    '..cWWWWWWWWWWWWcxW',
    '..WxWWWWWWWWWWxWWx',
    '..WWWWxWWWWxWWWWW.',
    '...cWWWWWWWWWWc...',
    '....WWW....WWW....',
  ];
  const LEO_CLOSED = { 5: '.WWWWWWWWWWWWWWWW.', 6: '.WWWeeeeWWeeeeWWW.', 7: '.WWWWWWWWWWWWWWWW.', 8: '.WWWWWWWnnWWWWWWW.' };
  const LEO_PAWS = {
    10: '..cWkQQQkkQQQkWcxW',
    11: '..WWkQxQkkQxQkWWWx',
    12: '..WWWkkkWWkkkWWWW.',
  };
  const leopard = {
    idle: sprite(LEO),
    blink: sprite(variant(LEO, LEO_CLOSED)),
    beg: sprite(variant(LEO, LEO_PAWS), { pal: { Q: '#ffffff' } }),
  };
  leopard.begBlink = sprite(variant(variant(LEO, LEO_PAWS), LEO_CLOSED), { pal: { Q: '#ffffff' } });

  // ------------------------------------------------------------
  //  Сердечко, звезда, искорки
  // ------------------------------------------------------------
  const HEART = [
    '.rr...rr.',
    'rwrr.rrrr',
    'rwrrrrrrr',
    'rrrrrrrrr',
    '.rrrrrrr.',
    '..rrrrr..',
    '...rrr...',
    '....r....',
  ];
  const heart = sprite(HEART, { pal: { r: '#ff7aa5', w: '#ffffff' }, outline: '#c03866' });
  const heartGold = sprite(HEART, { pal: { r: '#ffd56b', w: '#ffffff' }, outline: '#c98a2a' });

  function starRows(size) {
    const rows = [];
    const cx = (size - 1) / 2, cy = (size - 1) / 2 + 0.6;
    const R = size / 2, r = R * 0.45;
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const rad = i % 2 === 0 ? R : r;
      pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]);
    }
    const inside = (x, y) => {
      let c = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) c = !c;
      }
      return c;
    };
    for (let y = 0; y < size; y++) {
      let row = '';
      for (let x = 0; x < size; x++) {
        if (!inside(x, y)) { row += '.'; continue; }
        const lx = x - cx, ly = y - cy;
        row += (lx < -1 && ly < 0) ? 'Y' : (lx + ly > 2 ? 'o' : 'y');
      }
      rows.push(row);
    }
    return rows;
  }
  const star = sprite(starRows(15), { pal: { y: '#ffe07a', Y: '#fff6c9', o: '#ffc23d' }, outline: '#b97a1f' });
  const starSmall = sprite(starRows(9), { pal: { y: '#ffe07a', Y: '#fff6c9', o: '#ffc23d' }, outline: '#b97a1f' });

  // ------------------------------------------------------------
  //  Декор
  // ------------------------------------------------------------
  const DEC = {
    f: sprite(['.P.P.', 'PPyPP', '.PPP.', '..v..', '.vv..', '..v..'], { pal: { P: '#ff9ec7', y: '#ffe27a', v: '#7fcf9a' }, outline: '#7a4a6a' }),
    F: sprite(['.L.L.', 'LLLLL', 'LLlLL', '.LLL.', '..v..', '..vv.', '.vv..', '..v..'], { pal: { L: '#c7a6f5', l: '#e7dbff', v: '#7fcf9a' }, outline: '#6a4a8a' }),
    g: sprite(['v..v..v.', 'vv.vv.vv'], { pal: { v: '#8fd6a9' }, outline: null }),
    t: sprite([
      '.....n.....', '....nnn....', '...nNNNn...', '....NMN....', '..nNNMNNn..', '...NNMNN...',
      '.nNNNMNNNn.', '..NNNMNNN..', 'nNNNNMNNNNn', '.NNNNMNNNN.', '....ttt....', '....ttt....',
    ], { pal: { n: '#ffffff', N: '#79bfae', M: '#5a9a92', t: '#9a6a7a' }, outline: '#3b4f5e' }),
    s: sprite([
      '...kkk...', '...kkk...', '..kkkkk..', '..WWWWW..', '.WWeWeWW.', '.WWWoWWW.', '..WWWWW..', '.rrrrrrr.',
      '.WWWWWWW.', 'WWWWkWWWW', 'WWWWWWWWW', 'WWWWkWWWW', '.WWWWWWW.', '..WWWWW..',
    ], { pal: { k: '#4a3a5a', W: '#ffffff', e: '#2a2030', o: '#ff9a52', r: '#ff8fb3' }, outline: '#5a6a8a' }),
    l: sprite([
      '..k..', '.kkk.', 'kyyyk', 'kyYyk', 'kyyyk', '.kkk.', '..k..', '..k..', '..k..', '..k..', '..k..',
      '..k..', '..k..', '..k..', '..k..', '..k..', '..k..', '..k..', '..k..', '..k..', '..k..', '..k..',
      '..k..', '.kkk.', 'kkkkk',
    ], { pal: { k: '#3a2d58', y: '#ffe29a', Y: '#fff6d8' }, outline: '#1f1838' }),
    c: sprite([
      'kkkkkkkkkk', 'kkkkkkkkkk', '.bbBbbbBb.', '.bbbbbbbb.', '.BbbbBbbb.', '.bbbbbbbb.', '.bbBbbbBb.',
      '.bbbbbbbb.', '.BbbbBbbb.', '.bbbbbbbb.', '.bbBbbbBb.',
    ], { pal: { k: '#5a2e4a', b: '#9a5577', B: '#7c4262' }, outline: '#241a3a' }),
    p: sprite(['.v.v.v.', 'vvvvvvv', '.vPvPv.', '..vvv..', '.ooooo.', '.ooooo.', '..ooo..'], { pal: { v: '#7fcf9a', P: '#ff9ec7', o: '#d98b6a' }, outline: '#3a2a4a' }),
    r: sprite(['..www..', '.wwwww.', 'wwwwwww'], { pal: { w: '#ffffff' }, outline: '#b9c7e6' }),
  };

  // ------------------------------------------------------------
  //  Темы уровней: тайлы, платформы, батуты, фоны
  // ------------------------------------------------------------
  function strip(w, h, paint) { const c = mk(w, h); paint(g2(c), w, h); return c; }

  function cloudBlob(g, cx, cy, r, body, shade, hi) {
    g.fillStyle = shade;
    g.beginPath(); g.arc(cx, cy + 2, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = body;
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    if (hi) { g.fillStyle = hi; g.beginPath(); g.arc(cx - r * 0.3, cy - r * 0.35, r * 0.45, 0, Math.PI * 2); g.fill(); }
  }
  // пиксельный круг (без сглаживания)
  function pcircle(g, cx, cy, r, col) {
    g.fillStyle = col;
    for (let y = -r; y <= r; y++) {
      const hw = Math.floor(Math.sqrt(r * r - y * y + r * 0.6));
      g.fillRect(Math.round(cx - hw), Math.round(cy + y), hw * 2 + 1, 1);
    }
  }

  function wrapDraw(w, fn) { fn(0); fn(-w); fn(w); }

  const THEMES = {};

  // ---------- Облачный сад ----------
  THEMES.garden = (function () {
    const th = { name: 'garden', fog: '#f9dcea', fogLow: '#fff1f7', extFill: '#fde3ee' };
    th.sky = ['#f6c6dc', '#ead6f4', '#d3e6fa'];
    th.ground = function (g, x, y, top, hv) {
      px(g, '#fde3ee', x, y, 16, 16);
      // пушистые светлые пятна
      const r = rng(hv);
      for (let i = 0; i < 3; i++) {
        const sx = x + Math.floor(r() * 13), sy = y + (top ? 6 : 0) + Math.floor(r() * (top ? 8 : 13));
        px(g, '#fff3f8', sx, sy, 3, 2); px(g, '#fff3f8', sx + 1, sy - 1, 1, 1);
      }
      if (r() < 0.6) px(g, '#f6cde0', x + Math.floor(r() * 14), y + (top ? 8 : 2) + Math.floor(r() * 6), 2, 1);
      if (top) {
        px(g, '#a8e2bf', x, y, 16, 4);
        for (let i = 0; i < 16; i++) {
          if ((i + (hv & 3)) % 4 < 2) px(g, '#d3f6df', x + i, y, 1, 1);
          if ((i + (hv & 7)) % 5 !== 0) px(g, '#a8e2bf', x + i, y + 4, 1, 1);
          if ((i + (hv & 7)) % 5 === 2) px(g, '#8bcca6', x + i, y + 5, 1, 1);
        }
        if ((hv & 15) < 4) { px(g, '#ffb3d1', x + 4 + (hv & 7), y + 1, 1, 1); px(g, '#fff7a8', x + 10 - (hv & 3), y + 2, 1, 1); }
      }
    };
    th.edge = function (g, x, y, top, side) {
      const ex = side < 0 ? x : x + 15;
      px(g, '#f2c4d8', ex, y + (top ? 2 : 0), 1, top ? 14 : 16);
      if (top) {
        g.clearRect(side < 0 ? x : x + 14, y, 2, 1);
        g.clearRect(side < 0 ? x : x + 15, y + 1, 1, 1);
        px(g, '#8bcca6', ex, y + 2, 1, 2);
      }
    };
    th.oneway = function (g, x, y, l, r) {
      px(g, '#ece0f6', x, y + 6, 16, 3);
      px(g, '#ffffff', x, y + 1, 16, 6);
      for (let i = 0; i < 16; i++) if ((i % 5) > 0 && (i % 5) < 4) px(g, '#ffffff', x + i, y, 1, 1);
      px(g, '#fff6fb', x + 2, y + 1, 4, 1);
      if (!l) { g.clearRect(x, y, 2, 2); g.clearRect(x, y + 7, 1, 2); px(g, '#ece0f6', x, y + 6, 1, 1); }
      if (!r) { g.clearRect(x + 14, y, 2, 2); g.clearRect(x + 15, y + 7, 1, 2); }
    };
    th.tramp = function (b, x, y, sq) {
      const h = Math.round(11 - sq * 4), w = Math.round(14 + sq * 4);
      const bx = Math.round(x + 7 - w / 2), by = y + 11 - h;
      px(b, '#e486ac', bx + 1, by + h - 2, w - 2, 2);
      px(b, '#ffb6d3', bx, by + 2, w, h - 3);
      px(b, '#ffb6d3', bx + 2, by, w - 4, 2);
      px(b, '#ffe0ee', bx + 2, by + 1, w - 6, 2);
      px(b, '#ffffff', bx + 3, by + 1, 2, 1);
      px(b, OUT, bx + 4, by + h - 5, 1, 1); px(b, OUT, bx + w - 5, by + h - 5, 1, 1);
      px(b, '#ff8fb8', bx + 3, by + h - 4, 1, 1); px(b, '#ff8fb8', bx + w - 4, by + h - 4, 1, 1);
    };
    th.mover = function (b, x, y, w, t) {
      px(b, '#d9c9f2', x, y + 6, w, 3);
      px(b, '#f1e9ff', x, y + 1, w, 6);
      for (let i = 0; i < w; i++) if ((i % 6) > 0 && (i % 6) < 5) px(b, '#f1e9ff', x + i, y, 1, 1);
      px(b, '#ffffff', x + 3, y + 1, 6, 1);
      b.clearRect && 0;
      const s = Math.floor(t * 4) % 3;
      px(b, '#ffffff', x + 10 + s * 12, y + 3, 1, 1);
    };
    // фоновые слои
    const far = strip(512, 120, (g, w, h) => {
      const r = rng(11);
      for (let i = 0; i < 9; i++) {
        const cx = r() * w, cy = 40 + r() * 50, rr = 14 + r() * 16;
        wrapDraw(w, o => {
          for (let k = 0; k < 4; k++) cloudBlob(g, cx + o + (k - 1.5) * rr * 0.8, cy + (k % 2) * 4, rr * (0.7 + (k % 2) * 0.25), '#fff6fb', '#f1dcef', null);
        });
      }
    });
    const high = strip(512, 200, (g, w) => {
      const r = rng(17);
      for (let i = 0; i < 6; i++) {
        const cx = r() * w, cy = 20 + r() * 160, rr = 6 + r() * 7;
        wrapDraw(w, o => {
          g.globalAlpha = 0.85;
          for (let k = 0; k < 3; k++) cloudBlob(g, cx + o + (k - 1) * rr, cy + (k % 2) * 3, rr * (0.8 + (k % 2) * 0.3), '#fff7fb', '#f3e1f1', null);
          g.globalAlpha = 1;
        });
      }
      // искорки-звёздочки днём
      for (let i = 0; i < 14; i++) { g.fillStyle = '#ffffff'; const x = Math.floor(r() * w), y = Math.floor(r() * 200); g.fillRect(x, y, 1, 1); if (i % 3 === 0) { g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); } }
    });
    const near = strip(512, 70, (g, w, h) => {
      const r = rng(5);
      g.fillStyle = '#fbe6f1';
      g.fillRect(0, 40, w, 30);
      for (let i = 0; i < 14; i++) {
        const cx = r() * w, rr = 12 + r() * 14;
        wrapDraw(w, o => cloudBlob(g, cx + o, 44, rr, '#fbe6f1', '#f3d6e7', '#fff4f9'));
      }
    });
    th.bg = function (b, camX, camY, t, GW, GH, gy) {
      const gr = b.createLinearGradient(0, gy - 260, 0, gy + 40);
      gr.addColorStop(0, th.sky[0]); gr.addColorStop(0.55, th.sky[1]); gr.addColorStop(1, th.sky[2]);
      b.fillStyle = gr; b.fillRect(0, 0, GW, GH);
      // радуга вдалеке
      const rx = 260 - (camX * 0.06) % 1400, ry = gy - 10;
      const cols = ['#ffc7da', '#ffe0bd', '#fff6c2', '#d2f3dc', '#cfe6ff', '#e3d4ff'];
      b.globalAlpha = 0.55;
      cols.forEach((c, i) => { b.strokeStyle = c; b.lineWidth = 3; b.beginPath(); b.arc(rx, ry, 90 - i * 3, Math.PI, 0); b.stroke(); });
      b.globalAlpha = 1;
      // мягкое солнышко и высокие облачка
      const sx = Math.round(GW * 0.8 - camX * 0.01), sy = Math.round(gy - 230);
      const sg = b.createRadialGradient(sx, sy, 4, sx, sy, 60);
      sg.addColorStop(0, 'rgba(255,250,220,0.9)'); sg.addColorStop(0.25, 'rgba(255,240,210,0.45)'); sg.addColorStop(1, 'rgba(255,240,230,0)');
      b.fillStyle = sg; b.fillRect(sx - 60, sy - 60, 120, 120);
      pcircle(b, sx, sy, 11, '#fffbea');
      tile(b, high, camX * 0.08, gy - 330, GW);
      tile(b, far, camX * 0.18, gy - 120 + 10, GW);
      tile(b, near, camX * 0.45, gy - 40, GW);
      b.fillStyle = '#fbe6f1'; b.fillRect(0, gy + 30, GW, GH);
    };
    th.decorGlow = null;
    th.particles = 'petals';
    return th;
  })();

  // ---------- Снежные горы ----------
  THEMES.snow = (function () {
    const th = { name: 'snow', fog: '#e6edf9', fogLow: '#f6f8ff', extFill: '#b9c4e8' };
    th.sky = ['#b9d3f2', '#dcdaf5', '#f4e2ee'];
    th.ground = function (g, x, y, top, hv) {
      px(g, '#b9c4e8', x, y, 16, 16);
      const r = rng(hv);
      for (let i = 0; i < 2; i++) { const sx = x + Math.floor(r() * 12), sy = y + (top ? 8 : 1) + Math.floor(r() * 6); px(g, '#a5b0dc', sx, sy, 3, 2); px(g, '#cfd7f1', sx, sy, 1, 1); }
      if (r() < 0.5) px(g, '#cfd7f1', x + Math.floor(r() * 14), y + (top ? 10 : 3) + Math.floor(r() * 4), 2, 1);
      if (top) {
        px(g, '#ffffff', x, y, 16, 5);
        px(g, '#e4ecf9', x, y + 4, 16, 1);
        for (let i = 0; i < 16; i++) {
          if ((hash(x + i, y) & 3) === 0) px(g, '#ffffff', x + i, y + 5, 1, 1 + ((hash(i, x) >> 3) & 1));
        }
        px(g, '#f2f7ff', x + 2, y, 5, 1);
      }
    };
    th.edge = function (g, x, y, top, side) {
      const ex = side < 0 ? x : x + 15;
      px(g, '#9fa9d4', ex, y + (top ? 5 : 0), 1, top ? 11 : 16);
      if (top) { g.clearRect(side < 0 ? x : x + 14, y, 2, 1); g.clearRect(ex, y + 1, 1, 1); }
    };
    th.ice = function (g, x, y, top, hv) {
      px(g, '#bfeefa', x, y, 16, 16);
      px(g, '#96d9ee', x, y + 13, 16, 3);
      for (let i = 0; i < 4; i++) px(g, '#effcff', x + 3 + i + (hv & 3), y + 9 - i, 1, 1);
      px(g, '#effcff', x + 10, y + 5, 2, 1);
      if (top) { px(g, '#ffffff', x, y, 16, 2); px(g, '#e5f9ff', x, y + 2, 16, 1); }
    };
    th.oneway = function (g, x, y, l, r) {
      px(g, '#c48e6c', x, y + 3, 16, 6);
      px(g, '#a8714f', x, y + 6, 16, 1);
      px(g, '#8f5d42', x, y + 8, 16, 1);
      px(g, '#ffffff', x, y, 16, 3);
      for (let i = 0; i < 16; i += 3) px(g, '#ffffff', x + i, y + 3, 1, 1);
      if (!l) { px(g, '#e8b994', x, y + 3, 2, 6); px(g, '#c48e6c', x + 1, y + 5, 1, 2); g.clearRect(x, y, 1, 1); }
      if (!r) { px(g, '#e8b994', x + 14, y + 3, 2, 6); px(g, '#c48e6c', x + 14, y + 5, 1, 2); g.clearRect(x + 15, y, 1, 1); }
    };
    th.tramp = function (b, x, y, sq) {
      const h = Math.round(11 - sq * 4), w = Math.round(14 + sq * 4);
      const bx = Math.round(x + 7 - w / 2), by = y + 11 - h;
      px(b, '#9fb4e6', bx + 1, by + h - 2, w - 2, 2);
      px(b, '#d4e1ff', bx, by + 2, w, h - 3);
      px(b, '#d4e1ff', bx + 2, by, w - 4, 2);
      px(b, '#ffffff', bx + 2, by, w - 5, 2);
      px(b, OUT, bx + 4, by + h - 5, 1, 1); px(b, OUT, bx + w - 5, by + h - 5, 1, 1);
      px(b, '#ffb3cc', bx + 3, by + h - 4, 1, 1); px(b, '#ffb3cc', bx + w - 4, by + h - 4, 1, 1);
    };
    th.mover = function (b, x, y, w) {
      px(b, '#8fd0e8', x, y + 6, w, 3);
      px(b, '#c9f1fb', x, y + 1, w, 6);
      px(b, '#ffffff', x, y, w, 2);
      px(b, '#effcff', x + 4, y + 3, 8, 1);
      px(b, '#effcff', x + 28, y + 4, 6, 1);
    };
    const mFar = strip(512, 140, (g, w, h) => {
      const r = rng(21);
      for (let i = 0; i < 7; i++) {
        const cx = r() * w, ph = 60 + r() * 60, hw = 60 + r() * 50;
        wrapDraw(w, o => {
          g.fillStyle = '#cdcbec';
          g.beginPath(); g.moveTo(cx + o - hw, h); g.lineTo(cx + o, h - ph); g.lineTo(cx + o + hw, h); g.fill();
          g.fillStyle = '#f7f6ff';
          g.beginPath(); g.moveTo(cx + o - hw * 0.28, h - ph * 0.72); g.lineTo(cx + o, h - ph); g.lineTo(cx + o + hw * 0.28, h - ph * 0.72);
          g.lineTo(cx + o + hw * 0.12, h - ph * 0.66); g.lineTo(cx + o, h - ph * 0.74); g.lineTo(cx + o - hw * 0.14, h - ph * 0.65); g.fill();
        });
      }
    });
    const mMid = strip(512, 110, (g, w, h) => {
      const r = rng(8);
      for (let i = 0; i < 8; i++) {
        const cx = r() * w, ph = 40 + r() * 45, hw = 40 + r() * 40;
        wrapDraw(w, o => {
          g.fillStyle = '#b3c3e8';
          g.beginPath(); g.moveTo(cx + o - hw, h); g.lineTo(cx + o, h - ph); g.lineTo(cx + o + hw, h); g.fill();
          g.fillStyle = '#ffffff';
          g.beginPath(); g.moveTo(cx + o - hw * 0.25, h - ph * 0.75); g.lineTo(cx + o, h - ph); g.lineTo(cx + o + hw * 0.25, h - ph * 0.75); g.lineTo(cx + o, h - ph * 0.7); g.fill();
        });
      }
    });
    const pines = strip(512, 60, (g, w, h) => {
      const r = rng(3);
      g.fillStyle = '#a3b9de'; g.fillRect(0, h - 14, w, 14);
      for (let i = 0; i < 40; i++) {
        const cx = Math.floor(r() * w), th2 = 18 + Math.floor(r() * 26);
        wrapDraw(w, o => {
          for (let yy = 0; yy < th2; yy++) {
            const hw = Math.floor(yy * 0.32) + 1;
            g.fillStyle = (yy % 5 === 0) ? '#eaf1ff' : '#a3b9de';
            g.fillRect(cx + o - hw, h - 14 - th2 + yy, hw * 2 + 1, 1);
          }
        });
      }
    });
    th.bg = function (b, camX, camY, t, GW, GH, gy) {
      const gr = b.createLinearGradient(0, gy - 260, 0, gy + 40);
      gr.addColorStop(0, th.sky[0]); gr.addColorStop(0.6, th.sky[1]); gr.addColorStop(1, th.sky[2]);
      b.fillStyle = gr; b.fillRect(0, 0, GW, GH);
      b.globalAlpha = 0.6; pcircle(b, GW * 0.75, gy - 170, 16, '#fff6e6'); b.globalAlpha = 1;
      tile(b, mFar, camX * 0.12, gy - 140 + 20, GW);
      tile(b, mMid, camX * 0.25, gy - 110 + 34, GW);
      tile(b, pines, camX * 0.5, gy - 60 + 40, GW);
      b.fillStyle = '#a3b9de'; b.fillRect(0, gy + 40, GW, GH);
    };
    th.particles = 'snow';
    return th;
  })();

  // ---------- Звёздная ночь ----------
  THEMES.night = (function () {
    const th = { name: 'night', fog: '#2b2560', fogLow: '#3a2f73', extFill: '#4a3f7d' };
    th.sky = ['#15143d', '#2c2766', '#5a438c'];
    th.ground = function (g, x, y, top, hv, tx, ty) {
      px(g, '#4a3f7d', x, y, 16, 16);
      // кирпичики
      for (let r2 = 0; r2 < 4; r2++) {
        const yy = y + r2 * 4 + 3;
        px(g, '#41376f', x, yy, 16, 1);
        const off = ((ty * 4 + r2) % 2) * 4;
        for (let i = off; i < 16; i += 8) px(g, '#41376f', x + i, yy - 3, 1, 3);
      }
      if (!top && (hv % 5 === 0)) {
        const lit = (hv >> 4) % 3 !== 0;
        px(g, '#2c2550', x + 4, y + 3, 8, 9);
        px(g, lit ? '#ffd98a' : '#3a3570', x + 5, y + 4, 6, 7);
        if (lit) { px(g, '#fff0c2', x + 5, y + 4, 2, 2); px(g, '#e8b25a', x + 5, y + 10, 6, 1); }
        px(g, '#2c2550', x + 7, y + 4, 1, 7); px(g, '#2c2550', x + 5, y + 7, 6, 1);
      }
      if (top) {
        px(g, '#a04f75', x, y, 16, 6);
        for (let i = 0; i < 16; i++) if ((i + ty) % 4 === 0) px(g, '#86405f', x + i, y + 2, 1, 4);
        px(g, '#86405f', x, y + 4, 16, 1);
        px(g, '#d97ea2', x, y, 16, 1);
        px(g, '#c3658b', x, y + 1, 16, 1);
        px(g, '#2c2550', x, y + 6, 16, 1);
      }
    };
    th.edge = function (g, x, y, top, side) {
      const ex = side < 0 ? x : x + 15;
      px(g, '#382f68', ex, y + (top ? 6 : 0), 1, top ? 10 : 16);
      if (top) { px(g, '#d97ea2', ex, y, 1, 1); }
    };
    th.oneway = function (g, x, y, l, r) {
      px(g, '#b07b93', x, y, 16, 5);
      px(g, '#8e5d76', x, y + 4, 16, 1);
      px(g, '#d29ab3', x, y, 16, 1);
      for (let i = 2; i < 16; i += 6) px(g, '#8e5d76', x + i, y + 1, 1, 3);
    };
    th.tramp = function (b, x, y, sq) {
      // полосатый навес
      const h = Math.round(9 - sq * 3), w = Math.round(16 + sq * 4);
      const bx = Math.round(x + 7 - w / 2), by = y + 11 - h - 2;
      for (let i = 0; i < w; i++) px(b, (Math.floor(i / 3) % 2) ? '#ffffff' : '#ff8fb8', bx + i, by, 1, h - 2);
      for (let i = 0; i < w; i += 3) px(b, (Math.floor(i / 3) % 2) ? '#ffffff' : '#ff8fb8', bx + i, by + h - 2, 2, 1);
      px(b, '#ffd0e2', bx, by, w, 1);
      px(b, '#3a2d58', bx + 1, by + h, 1, 13 - h); px(b, '#3a2d58', bx + w - 2, by + h, 1, 13 - h);
    };
    th.mover = function (b, x, y, w, t) {
      b.globalAlpha = 0.35; px(b, '#c9b8ff', x - 2, y - 1, w + 4, 11); b.globalAlpha = 1;
      px(b, '#9e8be0', x, y + 6, w, 3);
      px(b, '#d8ccff', x, y + 1, w, 6);
      for (let i = 0; i < w; i++) if ((i % 6) > 0 && (i % 6) < 5) px(b, '#d8ccff', x + i, y, 1, 1);
      px(b, '#ffffff', x + 4, y + 1, 5, 1);
      const s = Math.floor(t * 5) % 4;
      px(b, '#fff6c9', x + 8 + s * 10, y + 3, 1, 1);
    };
    const starsField = strip(512, 260, (g, w, h) => {
      const r = rng(77);
      for (let i = 0; i < 140; i++) { g.fillStyle = r() < 0.2 ? '#fff6c9' : '#c9c3ff'; g.globalAlpha = 0.35 + r() * 0.5; g.fillRect(Math.floor(r() * w), Math.floor(r() * h), 1, 1); }
      g.globalAlpha = 1;
    });
    const twinkles = (function () { const r = rng(99); const a = []; for (let i = 0; i < 26; i++) a.push({ x: r() * 512, y: r() * 220, p: r() * 6, s: 1 + r() * 2 }); return a; })();
    const cityFar = strip(512, 110, (g, w, h) => {
      const r = rng(31); let x = 0;
      while (x < w) {
        const bw = 14 + Math.floor(r() * 26), bh = 30 + Math.floor(r() * 70);
        g.fillStyle = '#28225c'; g.fillRect(x, h - bh, bw, bh);
        if (r() < 0.3) { g.fillRect(x + bw / 2 - 1, h - bh - 8, 2, 8); }
        for (let yy = h - bh + 4; yy < h - 4; yy += 6) for (let xx = x + 3; xx < x + bw - 3; xx += 5) {
          if (r() < 0.22) { g.fillStyle = r() < 0.7 ? '#ffd98a' : '#ffb3d1'; g.fillRect(xx, yy, 2, 2); }
        }
        x += bw + Math.floor(r() * 4);
      }
    });
    const cityMid = strip(512, 90, (g, w, h) => {
      const r = rng(41); let x = 0;
      while (x < w) {
        const bw = 24 + Math.floor(r() * 30), bh = 26 + Math.floor(r() * 50);
        g.fillStyle = '#342b6c'; g.fillRect(x, h - bh, bw, bh);
        g.beginPath(); g.moveTo(x - 2, h - bh); g.lineTo(x + bw / 2, h - bh - 10); g.lineTo(x + bw + 2, h - bh); g.fill();
        for (let yy = h - bh + 5; yy < h - 4; yy += 8) for (let xx = x + 4; xx < x + bw - 4; xx += 7) {
          if (r() < 0.25) { g.fillStyle = '#ffcf7a'; g.fillRect(xx, yy, 3, 3); g.fillStyle = '#342b6c'; }
        }
        x += bw + 2 + Math.floor(r() * 6);
      }
    });
    th.bg = function (b, camX, camY, t, GW, GH, gy) {
      const gr = b.createLinearGradient(0, gy - 300, 0, gy + 60);
      gr.addColorStop(0, th.sky[0]); gr.addColorStop(0.55, th.sky[1]); gr.addColorStop(1, th.sky[2]);
      b.fillStyle = gr; b.fillRect(0, 0, GW, GH);
      const sy = gy - 300 - camY * 0.02;
      for (let yy = sy; yy < GH; yy += 260) tile(b, starsField, camX * 0.04, yy, GW);
      for (const s of twinkles) {
        const a = 0.5 + 0.5 * Math.sin(t * s.s + s.p);
        const x = ((s.x - camX * 0.04) % 512 + 512) % 512;
        for (let ox = x; ox < GW; ox += 512) {
          b.globalAlpha = a; px(b, '#fff8d6', Math.round(ox), Math.round(sy + s.y), 1, 1);
          if (a > 0.8) { px(b, '#fff8d6', Math.round(ox) - 1, Math.round(sy + s.y), 3, 1); px(b, '#fff8d6', Math.round(ox), Math.round(sy + s.y) - 1, 1, 3); }
        }
      }
      b.globalAlpha = 1;
      // большая луна
      const mx = Math.round(GW * 0.72 - camX * 0.01), my = Math.round(gy - 190 - camY * 0.03);
      const glow = b.createRadialGradient(mx, my, 10, mx, my, 70);
      glow.addColorStop(0, 'rgba(255,240,200,0.35)'); glow.addColorStop(1, 'rgba(255,240,200,0)');
      b.fillStyle = glow; b.fillRect(mx - 70, my - 70, 140, 140);
      pcircle(b, mx, my, 26, '#fff4d6');
      pcircle(b, mx + 6, my - 7, 5, '#f3e3bd'); pcircle(b, mx - 9, my + 6, 4, '#f3e3bd'); pcircle(b, mx + 10, my + 11, 3, '#f3e3bd');
      px(b, '#fffbe9', mx - 15, my - 14, 6, 2);
      tile(b, cityFar, camX * 0.18, gy - 110 + 20, GW);
      tile(b, cityMid, camX * 0.38, gy - 90 + 46, GW);
      b.fillStyle = '#342b6c'; b.fillRect(0, gy + 46, GW, GH);
    };
    th.particles = 'fireflies';
    th.glowDecor = { l: true };
    return th;
  })();

  function tile(b, img, offX, y, GW) {
    const w = img.width;
    let x = -(((offX % w) + w) % w);
    y = Math.round(y);
    for (; x < GW; x += w) b.drawImage(img, Math.round(x), y);
  }

  // ------------------------------------------------------------
  //  Статический слой уровня
  // ------------------------------------------------------------
  const EXT = 260;
  function buildLevelLayer(L, th) {
    const T = 16, W = L.w * T, H = L.h * T + EXT;
    const c = mk(W, H), g = g2(c);
    const at = (tx, ty) => {
      if (tx < 0 || tx >= L.w) return 1;
      if (ty < 0) return 0;
      if (ty >= L.h) return L.grid[(L.h - 1) * L.w + tx];
      return L.grid[ty * L.w + tx];
    };
    const solidish = v => v === 1 || v === 3;
    // продолжение земли вниз под картой
    for (let tx = 0; tx < L.w; tx++) {
      const v = L.grid[(L.h - 1) * L.w + tx];
      if (!solidish(v)) continue;
      for (let ty = L.h; ty < L.h + EXT / T; ty++) {
        th.ground(g, tx * T, ty * T, false, hash(tx, ty), tx, ty);
        if (!solidish(at(tx - 1, L.h - 1))) th.edge(g, tx * T, ty * T, false, -1);
        if (!solidish(at(tx + 1, L.h - 1))) th.edge(g, tx * T, ty * T, false, 1);
      }
    }
    for (let ty = 0; ty < L.h; ty++) {
      for (let tx = 0; tx < L.w; tx++) {
        const v = L.grid[ty * L.w + tx];
        const x = tx * T, y = ty * T;
        if (v === 1 || v === 3) {
          const top = !solidish(at(tx, ty - 1));
          if (v === 3 && th.ice) th.ice(g, x, y, top, hash(tx, ty));
          else th.ground(g, x, y, top, hash(tx, ty), tx, ty);
          if (!solidish(at(tx - 1, ty)) && tx > 0) th.edge(g, x, y, top, -1);
          if (!solidish(at(tx + 1, ty)) && tx < L.w - 1) th.edge(g, x, y, top, 1);
        } else if (v === 2) {
          th.oneway(g, x, y, at(tx - 1, ty) === 2, at(tx + 1, ty) === 2);
        }
      }
    }
    for (const d of L.decor) {
      const s = DEC[d.k]; if (!s) continue;
      g.drawImage(s.c, Math.round(d.x + 8 - s.w / 2), d.y - s.h + 1);
    }
    return c;
  }

  // ------------------------------------------------------------
  //  Финал: двери, зал, рамка
  // ------------------------------------------------------------
  function goldRect(b, x, y, w, h) {
    px(b, '#d6a23c', x, y, w, 1); px(b, '#d6a23c', x, y + h - 1, w, 1);
    px(b, '#d6a23c', x, y, 1, h); px(b, '#d6a23c', x + w - 1, y, 1, h);
    px(b, '#f6d77e', x + 1, y + 1, w - 2, 1); px(b, '#f6d77e', x + 1, y + 1, 1, h - 2);
    px(b, '#b07a26', x + 1, y + h - 2, w - 2, 1); px(b, '#b07a26', x + w - 2, y + 1, 1, h - 2);
    // уголки-завитки
    px(b, '#e7bb55', x + 3, y + 3, 2, 1); px(b, '#e7bb55', x + 3, y + 3, 1, 2);
    px(b, '#e7bb55', x + w - 5, y + 3, 2, 1); px(b, '#e7bb55', x + w - 4, y + 3, 1, 2);
    px(b, '#e7bb55', x + 3, y + h - 4, 2, 1); px(b, '#e7bb55', x + 3, y + h - 5, 1, 2);
    px(b, '#e7bb55', x + w - 5, y + h - 4, 2, 1); px(b, '#e7bb55', x + w - 4, y + h - 5, 1, 2);
  }
  function rosette(b, cx, cy, r) {
    pcircle(b, cx, cy, r, '#c99232');
    pcircle(b, cx, cy, r - 1, '#f1cd6c');
    pcircle(b, cx, cy, Math.max(1, r - 3), '#d6a23c');
    px(b, '#fff1b8', cx - 1, cy - 1, 1, 1);
  }
  // одна створка: w×h, hinge — сторона петель (-1 слева, 1 справа)
  function doorLeaf(b, x, y, w, h, shade) {
    px(b, '#fbf7ee', x, y, w, h);
    px(b, '#efe5d3', x + w - 1, y, 1, h);
    if (w >= 14) {
      const pw = w - 8;
      const p1 = Math.round(h * 0.26), p2 = Math.round(h * 0.34), p3 = h - 10 - p1 - p2 - 4;
      goldRect(b, x + 4, y + 4, pw, p1); rosette(b, x + 4 + Math.floor(pw / 2), y + 4 + Math.floor(p1 / 2), Math.min(5, Math.floor(pw / 3)));
      goldRect(b, x + 4, y + 8 + p1, pw, p2); rosette(b, x + 4 + Math.floor(pw / 2), y + 8 + p1 + Math.floor(p2 / 2), Math.min(4, Math.floor(pw / 4)));
      goldRect(b, x + 4, y + 12 + p1 + p2, pw, p3); rosette(b, x + 4 + Math.floor(pw / 2), y + 12 + p1 + p2 + Math.floor(p3 / 2), Math.min(4, Math.floor(pw / 4)));
    } else {
      px(b, '#d6a23c', x + 1, y + 3, Math.max(1, w - 2), 1);
      px(b, '#d6a23c', x + 1, y + h - 4, Math.max(1, w - 2), 1);
    }
    if (shade > 0) { b.globalAlpha = shade; px(b, '#b9a383', x, y, w, h); b.globalAlpha = 1; }
  }
  function drawDoors(b, cx, floorY, open, t) {
    const lw = 30, dh = 96;
    const x0 = cx - lw, y0 = floorY - dh;
    // свет за дверями
    if (open > 0) {
      const gr = b.createLinearGradient(0, y0, 0, floorY);
      gr.addColorStop(0, '#fff3c4'); gr.addColorStop(1, '#ffd27a');
      b.fillStyle = gr; b.fillRect(x0, y0, lw * 2, dh);
      b.globalAlpha = Math.min(1, open) * 0.5;
      const lg = b.createRadialGradient(cx, floorY - 40, 4, cx, floorY - 40, 120);
      lg.addColorStop(0, 'rgba(255,240,190,1)'); lg.addColorStop(1, 'rgba(255,240,190,0)');
      b.fillStyle = lg; b.fillRect(cx - 120, floorY - 160, 240, 200);
      b.globalAlpha = 1;
      for (let i = 0; i < 10; i++) {
        const sx = cx - lw + ((i * 37 + t * 20) % (lw * 2)), sy = y0 + ((i * 53 + t * 30 * (i % 3 + 1)) % dh);
        px(b, '#ffffff', Math.round(sx), Math.round(sy), 1, 1);
      }
    }
    // наличник
    px(b, '#f3e9d6', x0 - 6, y0 - 8, lw * 2 + 12, 8);
    px(b, '#f3e9d6', x0 - 6, y0, 6, dh); px(b, '#f3e9d6', x0 + lw * 2, y0, 6, dh);
    px(b, '#d6a23c', x0 - 6, y0 - 8, lw * 2 + 12, 1);
    px(b, '#d6a23c', x0 - 2, y0 - 2, lw * 2 + 4, 1);
    px(b, '#d6a23c', x0 - 2, y0 - 2, 1, dh + 2); px(b, '#d6a23c', x0 + lw * 2 + 1, y0 - 2, 1, dh + 2);
    rosette(b, cx, y0 - 5, 3);
    const lwCur = Math.max(3, Math.round(lw * (1 - 0.88 * open)));
    doorLeaf(b, x0, y0, lwCur, dh, open * 0.3);
    doorLeaf(b, x0 + lw * 2 - lwCur, y0, lwCur, dh, open * 0.3);
    if (open < 0.05) {
      // ручки
      px(b, '#d6a23c', cx - 3, y0 + 48, 1, 12); px(b, '#d6a23c', cx + 2, y0 + 48, 1, 12);
      px(b, '#f6d77e', cx - 4, y0 + 52, 3, 1); px(b, '#f6d77e', cx + 2, y0 + 52, 3, 1);
      px(b, '#e0c9a0', cx, y0, 1, dh);
    }
  }
  function drawWallAndFloor(b, GW, GH, floorY, warm) {
    px(b, warm ? '#f8ebd8' : '#f3e7d6', 0, 0, GW, floorY);
    // молдинги
    for (let x = -((GW / 2) % 52) - 26; x < GW; x += 52) {
      goldRectSoft(b, Math.round(x) + 4, floorY - 44, 44, 36);
    }
    px(b, '#e7d7bd', 0, floorY - 50, GW, 2);
    px(b, '#d6a23c', 0, floorY - 51, GW, 1);
    px(b, '#ead9bf', 0, floorY - 4, GW, 4);
    px(b, '#c9a46a', 0, floorY - 1, GW, 1);
    // паркет со звёздочками (как на фото)
    for (let y = floorY; y < GH; y += 8) {
      for (let x = 0; x < GW; x += 16) {
        const alt = ((x >> 4) + (y >> 3)) % 2;
        px(b, alt ? '#b8703f' : '#c98653', x, y, 16, 8);
        px(b, alt ? '#a05f33' : '#b5744a', x, y + 7, 16, 1);
        px(b, '#9a5a30', x + 15, y, 1, 8);
      }
    }
    for (let x = 0; x < GW; x += 48) {
      for (let y = floorY + 10; y < GH; y += 32) {
        const cx = x + ((y >> 5) % 2) * 24 + 12;
        px(b, '#e8c56b', cx - 2, y, 5, 1); px(b, '#e8c56b', cx, y - 2, 1, 5);
      }
    }
  }
  function goldRectSoft(b, x, y, w, h) {
    px(b, '#e3c27a', x, y, w, 1); px(b, '#e3c27a', x, y + h - 1, w, 1);
    px(b, '#e3c27a', x, y, 1, h); px(b, '#e3c27a', x + w - 1, y, 1, h);
  }
  function drawFrame(b, x, y, w, h) {
    // золотая рама с завитками, внутренняя часть — под фото
    px(b, '#9a6a1e', x - 6, y - 6, w + 12, h + 12);
    px(b, '#d6a23c', x - 5, y - 5, w + 10, h + 10);
    px(b, '#f6d77e', x - 5, y - 5, w + 10, 1); px(b, '#f6d77e', x - 5, y - 5, 1, h + 10);
    px(b, '#b07a26', x - 5, y + h + 4, w + 10, 1); px(b, '#b07a26', x + w + 4, y - 5, 1, h + 10);
    px(b, '#e7bb55', x - 3, y - 3, w + 6, h + 6);
    px(b, '#b07a26', x - 1, y - 1, w + 2, h + 2);
    for (let i = 0; i < w + 6; i += 4) { px(b, '#fff1b8', x - 3 + i, y - 3, 1, 1); px(b, '#c99232', x - 3 + i, y + h + 2, 1, 1); }
    for (let i = 0; i < h + 6; i += 4) { px(b, '#fff1b8', x - 3, y - 3 + i, 1, 1); px(b, '#c99232', x + w + 2, y - 3 + i, 1, 1); }
    [[x - 5, y - 5], [x + w + 4, y - 5], [x - 5, y + h + 4], [x + w + 4, y + h + 4]].forEach(([cx, cy]) => rosette(b, cx, cy, 3));
    rosette(b, x + w / 2, y - 6, 3);
  }
  function drawVase(b, x, floorY) {
    const y = floorY;
    px(b, '#8a1f2c', x - 4, y - 22, 8, 18);
    px(b, '#b8333f', x - 5, y - 18, 10, 12);
    px(b, '#d6a23c', x - 5, y - 15, 10, 2);
    px(b, '#d6a23c', x - 3, y - 24, 6, 2);
    px(b, '#d6a23c', x - 3, y - 4, 6, 4);
    px(b, '#f6d77e', x - 4, y - 17, 1, 6);
    // цветы
    const fl = [[-6, -34, '#ff9ec7'], [0, -38, '#ffd1e3'], [5, -33, '#ff9ec7'], [-2, -30, '#fff2a8']];
    px(b, '#6fbf8b', x - 1, y - 36, 1, 12); px(b, '#6fbf8b', x - 5, y - 32, 1, 8); px(b, '#6fbf8b', x + 4, y - 31, 1, 7);
    fl.forEach(([dx, dy, c]) => { px(b, c, x + dx - 1, y + dy, 3, 3); px(b, '#ffe27a', x + dx, y + dy + 1, 1, 1); });
  }

  // гирлянда
  function drawGarland(b, x0, x1, y, sag, t) {
    const n = Math.max(6, Math.floor((x1 - x0) / 10));
    const cols = ['#ffd56b', '#ff9ec7', '#bfe3ff', '#c7a6f5'];
    for (let i = 0; i <= 60; i++) {
      const u = i / 60;
      const xx = x0 + (x1 - x0) * u, yy = y + Math.sin(u * Math.PI) * sag;
      px(b, '#6a4a5a', Math.round(xx), Math.round(yy), 1, 1);
    }
    for (let i = 1; i < n; i++) {
      const u = i / n;
      const xx = Math.round(x0 + (x1 - x0) * u), yy = Math.round(y + Math.sin(u * Math.PI) * sag) + 1;
      const on = 0.5 + 0.5 * Math.sin(t * 3 + i * 1.7);
      b.globalAlpha = 0.25 * on; px(b, cols[i % 4], xx - 2, yy - 1, 5, 5); b.globalAlpha = 1;
      px(b, cols[i % 4], xx - 1, yy, 2, 3);
      if (on > 0.7) px(b, '#ffffff', xx - 1, yy, 1, 1);
    }
  }

  return {
    mk, g2, rng, px, pcircle, sprite,
    riana, bunny, leopard, heart, heartGold, star, starSmall, DEC,
    theme: name => THEMES[name], buildLevelLayer,
    drawDoors, drawWallAndFloor, drawFrame, drawVase, drawGarland, rosette, goldRect,
    OUT,
  };
})();
