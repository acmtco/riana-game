// ============================================================
//  Физика и разбор карт. Без DOM: тот же код запускает
//  tools/check-levels.js, чтобы проверить, что уровни проходятся.
// ============================================================
(function (root) {
  'use strict';
  const T = 16;
  const P = {
    TILE: T, PW: 10, PH: 26,
    GRAV: 1150, GRAV_RELEASE: 2500, MAX_FALL: 430,
    RUN: 95, ACC: 1100, DEC: 1600, AIR_ACC: 900, AIR_DEC: 450,
    ICE_ACC: 480, ICE_DEC: 200,          // лёд — совсем чуть-чуть скользкий
    JUMP_V: 335, DJUMP_V: 310, TRAMP_V: 545,
    COYOTE: 0.11, BUFFER: 0.15,
  };
  const EMPTY = 0, SOLID = 1, ONEWAY = 2, ICE = 3;
  const DECOR = 'fFgtslcpr';

  // ---------- разбор ASCII-карты ----------
  function parseLevel(def) {
    const rows = def.map;
    const h = rows.length, w = Math.max(...rows.map(r => r.length));
    const grid = new Uint8Array(w * h);
    const L = {
      w, h, pw: w * T, ph: h * T, grid,
      hearts: [], stars: [], movers: [], tramps: [], decor: [],
      start: null, friend: null, exit: null,
    };
    const ch = (x, y) => (y >= 0 && y < h && x >= 0 && x < rows[y].length) ? rows[y][x] : '.';
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const c = ch(x, y);
        const i = y * w + x;
        switch (c) {
          case '#': grid[i] = SOLID; break;
          case '=': grid[i] = ONEWAY; break;
          case '~': grid[i] = ICE; break;
          case 'T': L.tramps.push({ x: x * T + 1, y: y * T + 5, w: 14, sq: 0 }); break;
          case 'o': L.hearts.push({ x: x * T + 8, y: y * T + 8, got: false, pull: false, vx: 0, vy: 0, ph: (x * 7 + y * 3) % 10 }); break;
          case '*': L.stars.push({ x: x * T + 8, y: y * T + 8, got: false, pull: false, vx: 0, vy: 0, ph: x % 10 }); break;
          case 'P': L.start = { x: x * T + 8 - P.PW / 2, y: (y + 1) * T - P.PH }; break;
          case 'B': L.friend = { x: x * T + 8, y: (y + 1) * T }; break;
          case 'E': L.exit = { x: x * T + 8, y: (y + 1) * T }; break;
          case 'M': {
            let x1 = x;
            for (let k = x + 1; k < w; k++) if (ch(k, y) === '>') { x1 = k; break; }
            const dist = (x1 - x) * T;
            L.movers.push({ x0: x * T, y0: y * T, x1: x1 * T, y1: y * T, w: 48, period: Math.max(3.4, dist / 22), x: x * T, y: y * T, dx: 0, dy: 0 });
            break;
          }
          case 'V': {
            let y1 = y;
            for (let k = y - 1; k >= 0; k--) if (ch(x, k) === '^') { y1 = k; break; }
            const dist = (y - y1) * T;
            L.movers.push({ x0: x * T, y0: y * T, x1: x * T, y1: y1 * T, w: 48, period: Math.max(3.4, dist / 22), x: x * T, y: y * T, dx: 0, dy: 0 });
            break;
          }
          default:
            if (DECOR.indexOf(c) >= 0) L.decor.push({ k: c, x: x * T, y: (y + 1) * T, tx: x, ty: y });
        }
      }
    }
    if (!L.start) L.start = { x: 24, y: 100 };
    return L;
  }

  function cell(L, tx, ty) {
    if (tx < 0 || tx >= L.w) return SOLID;      // стены по краям уровня
    if (ty < 0 || ty >= L.h) return EMPTY;      // сверху небо, снизу пропасть
    return L.grid[ty * L.w + tx];
  }
  const isWall = c => c === SOLID || c === ICE;

  // плавное движение туда-обратно
  function updateMovers(L, time) {
    for (const m of L.movers) {
      const ph = (1 - Math.cos((time / m.period) * Math.PI * 2)) / 2;
      const nx = m.x0 + (m.x1 - m.x0) * ph;
      const ny = m.y0 + (m.y1 - m.y0) * ph;
      m.dx = nx - m.x; m.dy = ny - m.y;
      m.x = nx; m.y = ny;
    }
  }

  function newPlayer(L) {
    return {
      x: L.start.x, y: L.start.y, vx: 0, vy: 0,
      onGround: true, groundType: SOLID, riding: -1,
      coyote: 0, buffer: 0, airJumps: 0, canDouble: false, bounced: false,
      facing: 1, safe: { x: L.start.x, y: L.start.y },
    };
  }

  // Один шаг физики. inp = {left, right, jump, jumpPressed}. events — массив строк.
  function step(p, inp, L, dt, events) {
    const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    if (dir) p.facing = dir;
    if (inp.jumpPressed) p.buffer = P.BUFFER;

    // --- горизонталь ---
    const target = dir * P.RUN;
    let a;
    if (p.onGround) {
      const ice = p.groundType === ICE;
      if (dir !== 0) a = ice ? P.ICE_ACC : (Math.sign(p.vx) === -dir ? P.DEC : P.ACC);
      else a = ice ? P.ICE_DEC : P.DEC;
    } else {
      a = dir !== 0 ? P.AIR_ACC : P.AIR_DEC;
    }
    if (p.vx < target) p.vx = Math.min(target, p.vx + a * dt);
    else if (p.vx > target) p.vx = Math.max(target, p.vx - a * dt);

    // --- прыжки ---
    if (p.buffer > 0) {
      if (p.onGround || p.coyote > 0) {
        p.vy = -P.JUMP_V; p.onGround = false; p.coyote = 0; p.buffer = 0; p.riding = -1;
        p.bounced = false;
        events.push('jump');
      } else if (p.canDouble && p.airJumps < 1) {
        p.vy = -P.DJUMP_V; p.airJumps++; p.buffer = 0; p.bounced = false;
        events.push('djump');
      }
    }

    // --- гравитация (короткое нажатие = низкий прыжок) ---
    const g = (p.vy < 0 && !inp.jump && !p.bounced) ? P.GRAV_RELEASE : P.GRAV;
    p.vy = Math.min(P.MAX_FALL, p.vy + g * dt);
    if (p.vy >= 0) p.bounced = false;

    // --- платформа везёт ---
    let cdx = 0, cdy = 0;
    if (p.riding >= 0 && L.movers[p.riding]) { cdx = L.movers[p.riding].dx; cdy = L.movers[p.riding].dy; }

    // --- движение по X ---
    const mx = p.vx * dt + cdx;
    p.x += mx;
    {
      const ty0 = Math.floor(p.y / T), ty1 = Math.floor((p.y + P.PH - 0.01) / T);
      if (mx > 0) {
        const tx = Math.floor((p.x + P.PW - 0.01) / T);
        for (let ty = ty0; ty <= ty1; ty++) if (isWall(cell(L, tx, ty))) { p.x = tx * T - P.PW; p.vx = Math.min(0, p.vx); break; }
      } else if (mx < 0) {
        const tx = Math.floor(p.x / T);
        for (let ty = ty0; ty <= ty1; ty++) if (isWall(cell(L, tx, ty))) { p.x = (tx + 1) * T; p.vx = Math.max(0, p.vx); break; }
      }
    }

    // --- движение по Y ---
    p.y += cdy;
    const prevBottom = p.y + P.PH;
    p.y += p.vy * dt;
    const wasGround = p.onGround;
    p.onGround = false; p.riding = -1;
    let onTramp = null;
    if (p.vy >= 0) {
      const bottom = p.y + P.PH;
      let bestTop = Infinity, bestType = 0, bestMover = -1, bestTramp = null;
      const tx0 = Math.floor(p.x / T), tx1 = Math.floor((p.x + P.PW - 0.01) / T);
      const tyA = Math.floor((prevBottom - 0.5) / T), tyB = Math.floor(bottom / T);
      for (let ty = Math.max(tyA, 0); ty <= tyB; ty++) {
        const top = ty * T;
        if (!(prevBottom <= top + 0.5 && bottom >= top)) continue;
        for (let tx = tx0; tx <= tx1; tx++) {
          const c = cell(L, tx, ty);
          if (c !== EMPTY && top < bestTop) { bestTop = top; bestType = c; }
        }
      }
      for (let i = 0; i < L.movers.length; i++) {
        const m = L.movers[i];
        if (p.x < m.x + m.w && p.x + P.PW > m.x && prevBottom <= m.y + 1 && bottom >= m.y && m.y < bestTop) {
          bestTop = m.y; bestType = SOLID; bestMover = i;
        }
      }
      for (const tr of L.tramps) {
        if (p.x < tr.x + tr.w && p.x + P.PW > tr.x && prevBottom <= tr.y + 1 && bottom >= tr.y && tr.y < bestTop) {
          bestTop = tr.y; bestTramp = tr; bestMover = -1;
        }
      }
      if (bestTop < Infinity) {
        p.y = bestTop - P.PH;
        if (bestTramp && bestTop === bestTramp.y) {
          onTramp = bestTramp;
          p.vy = -P.TRAMP_V; p.bounced = true; p.airJumps = 0; p.buffer = 0;
          bestTramp.sq = 1;
          events.push('bounce');
        } else {
          if (!wasGround && p.vy > 160) events.push('land');
          p.vy = 0; p.onGround = true; p.groundType = bestType; p.riding = bestMover;
        }
      }
    } else {
      // потолок
      const ty = Math.floor(p.y / T);
      const tx0 = Math.floor(p.x / T), tx1 = Math.floor((p.x + P.PW - 0.01) / T);
      for (let tx = tx0; tx <= tx1; tx++) {
        if (isWall(cell(L, tx, ty))) { p.y = (ty + 1) * T; p.vy = 0; break; }
      }
    }

    if (p.onGround) { p.coyote = P.COYOTE; p.airJumps = 0; }
    else if (!onTramp) p.coyote -= dt;
    else p.coyote = 0;
    p.buffer -= dt;

    // запоминаем безопасную точку (стоит на неподвижной земле обеими ногами)
    if (p.onGround && p.riding < 0) {
      const fy = Math.floor((p.y + P.PH + 1) / T);
      const l = cell(L, Math.floor((p.x + 1) / T), fy), r = cell(L, Math.floor((p.x + P.PW - 1) / T), fy);
      if (l !== EMPTY && r !== EMPTY) { p.safe.x = p.x; p.safe.y = p.y; }
    }

    if (p.y > L.ph + 48) events.push('fell');
  }

  const api = { P, T, EMPTY, SOLID, ONEWAY, ICE, parseLevel, cell, updateMovers, newPlayer, step };
  root.PHYS = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
