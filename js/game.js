// ============================================================
//  Игра: сцены, камера, отрисовка, интерфейс
// ============================================================
(function () {
  'use strict';
  const P = PHYS.P;
  const $ = id => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const rnd = (a, b) => a + Math.random() * (b - a);

  // ---------------- холст ----------------
  const canvas = $('screen');
  const ctx = canvas.getContext('2d');
  const buf = document.createElement('canvas');
  const b = buf.getContext('2d');
  let S = 4, GW = 200, GH = 300, DPR = 1, CSSW = 1, CSSH = 1, portrait = true;
  const inset = { top: 0, bottom: 0, left: 0, right: 0 };

  function readInsets() {
    const probe = $('insetProbe');
    const cs = getComputedStyle(probe);
    inset.top = parseFloat(cs.paddingTop) || 0;
    inset.bottom = parseFloat(cs.paddingBottom) || 0;
    inset.left = parseFloat(cs.paddingLeft) || 0;
    inset.right = parseFloat(cs.paddingRight) || 0;
  }
  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 3);
    CSSW = Math.max(1, window.innerWidth); CSSH = Math.max(1, window.innerHeight);
    canvas.width = Math.round(CSSW * DPR); canvas.height = Math.round(CSSH * DPR);
    portrait = CSSH >= CSSW;
    S = Math.max(1, Math.round(Math.min(canvas.width, canvas.height) / (portrait ? 195 : 215)));
    GW = Math.ceil(canvas.width / S); GH = Math.ceil(canvas.height / S);
    buf.width = GW; buf.height = GH;
    b.imageSmoothingEnabled = false; ctx.imageSmoothingEnabled = false;
    document.body.classList.toggle('portrait', portrait);
    document.body.classList.toggle('landscape', !portrait);
    readInsets();
  }
  window.addEventListener('resize', resize);
  window.addEventListener('insetschange', () => { readInsets(); });
  const cssToGame = v => v * DPR / S;

  // ---------------- сохранение ----------------
  const SAVE_KEY = 'riana_gift_v1';
  const save = { level: 0, hearts: [0, 0, 0], stars: 0, completed: false, muted: false };
  function persist() { TG.storage.set(SAVE_KEY, JSON.stringify(save)); }
  async function loadSave() {
    const { cloud, local } = await TG.storage.get(SAVE_KEY);
    const parse = s => { try { return s ? JSON.parse(s) : null; } catch (e) { return null; } };
    const score = s => (s.completed ? 100 : 0) + (s.level || 0);
    const pick = [parse(cloud), parse(local)].filter(Boolean).sort((x, y) => score(y) - score(x))[0];
    if (pick) Object.assign(save, pick);
    if (!Array.isArray(save.hearts)) save.hearts = [0, 0, 0];
    Sound.setMuted(save.muted);
  }

  // ---------------- интерфейс ----------------
  const ui = {
    show(id) { $(id).classList.remove('hidden'); },
    hide(id) { $(id).classList.add('hidden'); },
    hideAll() { ['menu', 'story', 'dialog', 'results', 'pause', 'letter', 'levelCard', 'hud', 'controls'].forEach(i => ui.hide(i)); },
  };
  let backFn = null;
  function setBack(fn) { backFn = fn; TG.setBack(fn); }
  window.addEventListener('keydown', e => {
    if (e.code === 'Escape' || e.code === 'KeyP') { if (backFn) backFn(); }
  });

  function refreshSoundButtons() {
    document.querySelectorAll('.sound-toggle').forEach(el => el.classList.toggle('muted', save.muted));
    const t = $('pauseSound'); if (t) t.textContent = save.muted ? 'Звук: выключен' : 'Звук: включён';
  }
  function toggleSound() {
    save.muted = !save.muted; Sound.setMuted(save.muted); persist(); refreshSoundButtons();
    if (!save.muted) Sound.play('click');
  }
  document.querySelectorAll('.sound-toggle').forEach(el => el.addEventListener('click', e => { e.stopPropagation(); toggleSound(); }));

  function fade(cb, ms) {
    const f = $('fade'); ms = ms || 350;
    f.style.transitionDuration = ms + 'ms';
    f.classList.add('on');
    setTimeout(() => { cb(); requestAnimationFrame(() => f.classList.remove('on')); }, ms);
  }
  function btn(label, onClick, cls) {
    const el = document.createElement('button');
    el.className = 'btn' + (cls ? ' ' + cls : '');
    el.textContent = label;
    el.addEventListener('click', e => { e.stopPropagation(); Sound.play('click'); onClick(); });
    return el;
  }

  // ---------------- частицы ----------------
  let parts = [];
  function spark(x, y, n, colors, speed, life) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = rnd(0.3, 1) * (speed || 60);
      parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 10, life: rnd(0.4, 1) * (life || 0.7), max: life || 0.7, c: colors[i % colors.length], k: 'spark', g: 40 });
    }
  }
  function floatHeart(x, y, small) {
    parts.push({ x, y, vx: rnd(-8, 8), vy: rnd(-28, -18), life: 1.4, max: 1.4, k: small ? 'mini' : 'heart', g: 0, w: rnd(0, 6) });
  }
  function puff(x, y, n, col) {
    for (let i = 0; i < n; i++) parts.push({ x: x + rnd(-6, 6), y: y - rnd(0, 3), vx: rnd(-25, 25), vy: rnd(-12, -2), life: rnd(0.3, 0.5), max: 0.5, c: col || '#ffffff', k: 'puff', g: 0 });
  }
  function updateParts(dt) {
    for (const p of parts) {
      p.life -= dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.k === 'heart' || p.k === 'mini') p.x += Math.sin((p.max - p.life) * 5 + p.w) * 0.25;
      if (p.k === 'puff') { p.vx *= 0.9; p.vy *= 0.9; }
    }
    parts = parts.filter(p => p.life > 0);
  }
  function drawParts(cx, cy) {
    for (const p of parts) {
      const a = clamp(p.life / p.max, 0, 1);
      const x = Math.round(p.x - cx), y = Math.round(p.y - cy);
      if (p.k === 'spark') {
        b.globalAlpha = a; b.fillStyle = p.c; b.fillRect(x, y, 1, 1);
        if (a > 0.5) { b.fillRect(x - 1, y, 3, 1); b.fillRect(x, y - 1, 1, 3); }
      } else if (p.k === 'heart') {
        b.globalAlpha = Math.min(1, a * 1.5); b.drawImage(ART.heart.c, x - 5, y - 5);
      } else if (p.k === 'mini') {
        b.globalAlpha = Math.min(1, a * 1.5); b.fillStyle = '#ff7aa5';
        b.fillRect(x - 1, y, 1, 1); b.fillRect(x + 1, y, 1, 1); b.fillRect(x - 1, y + 1, 3, 1); b.fillRect(x, y + 2, 1, 1);
      } else if (p.k === 'puff') {
        b.globalAlpha = a * 0.9; b.fillStyle = p.c; b.fillRect(x - 1, y - 1, 3, 3);
      } else if (p.k === 'fw') {
        b.globalAlpha = a; b.fillStyle = p.c; b.fillRect(x, y, 1, 1);
        if (a > 0.55) b.fillRect(x - 1, y, 2, 1);
      }
    }
    b.globalAlpha = 1;
  }

  // ---------------- персонажи ----------------
  const R = ART.riana;
  function drawSprite(spr, fx, fy, facing, sx, sy) {
    // fx, fy — середина ног (экранные координаты)
    sx = sx || 1; sy = sy || 1;
    if (sx === 1 && sy === 1) {
      if (facing >= 0) b.drawImage(spr.c, Math.round(fx - spr.w / 2), Math.round(fy - spr.h + 1));
      else {
        b.save(); b.translate(Math.round(fx + spr.w / 2), Math.round(fy - spr.h + 1)); b.scale(-1, 1);
        b.drawImage(spr.c, 0, 0); b.restore();
      }
      return;
    }
    b.save(); b.translate(Math.round(fx), Math.round(fy + 1)); b.scale(facing * sx, sy);
    b.drawImage(spr.c, -Math.round(spr.w / 2), -spr.h); b.restore();
  }
  // мерцающие пайетки на платье
  const sequins = [];
  function updateSequins(dt, rate) {
    for (const s of sequins) s.life -= dt;
    while (sequins.length && sequins[0].life <= 0) sequins.shift();
    if (Math.random() < dt * (rate || 9)) sequins.push({ i: Math.floor(Math.random() * 400), life: 0.35, c: Math.random() < 0.6 ? '#ffffff' : '#ffc6dc' });
  }
  function drawSequins(spr, fx, fy, facing) {
    if (!spr.sparkle.length) return;
    const ox = Math.round(fx - spr.w / 2), oy = Math.round(fy - spr.h + 1);
    for (const s of sequins) {
      const [px0, py0] = spr.sparkle[s.i % spr.sparkle.length];
      const x = facing >= 0 ? ox + px0 : ox + spr.w - 1 - px0;
      b.globalAlpha = clamp(s.life / 0.2, 0, 1); b.fillStyle = s.c; b.fillRect(x, oy + py0, 1, 1);
      if (s.life > 0.22) { b.globalAlpha = 0.45; b.fillRect(x - 1, oy + py0, 1, 1); b.fillRect(x + 1, oy + py0, 1, 1); }
    }
    b.globalAlpha = 1;
  }
  function blinkOn(t, seed) { return ((t + (seed || 0)) % 3.3) < 0.13; }
  function buddySprite(kind, mode, t, seed) {
    const set = kind === 'bunny' ? ART.bunny : ART.leopard;
    const bl = blinkOn(t, seed);
    if (mode === 'beg') return bl ? set.begBlink : set.beg;
    return bl ? set.blink : set.idle;
  }

  // ============================================================
  //  СЦЕНЫ
  // ============================================================
  let scene = null, sceneName = '';
  const scenes = {};
  function go(name, arg) {
    if (scene && scene.exit) scene.exit();
    sceneName = name; scene = scenes[name];
    parts = [];
    Input.reset();
    scene.enter(arg);
  }

  // ---------------- общий «сказочный» фон для меню и интро ----------------
  function sceneSky(t, night) {
    const gr = b.createLinearGradient(0, 0, 0, GH);
    if (night) { gr.addColorStop(0, '#15143d'); gr.addColorStop(0.6, '#2c2766'); gr.addColorStop(1, '#5a438c'); }
    else { gr.addColorStop(0, '#f4c3db'); gr.addColorStop(0.55, '#e6d5f4'); gr.addColorStop(1, '#cfe3fa'); }
    b.fillStyle = gr; b.fillRect(0, 0, GW, GH);
    const r = ART.rng(night ? 5 : 9);
    for (let i = 0; i < (night ? 70 : 24); i++) {
      const x = Math.floor(r() * GW), y = Math.floor(r() * GH * 0.7), ph = r() * 6;
      const a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * (1 + r() * 2) + ph));
      b.globalAlpha = a; b.fillStyle = night ? '#fff6d6' : '#ffffff';
      b.fillRect(x, y, 1, 1);
      if (a > 0.85 && i % 3 === 0) { b.fillRect(x - 1, y, 3, 1); b.fillRect(x, y - 1, 1, 3); }
    }
    b.globalAlpha = 1;
  }
  function bigCloud(cx, cy, w, col, shade) {
    b.fillStyle = shade;
    b.beginPath(); b.ellipse(cx, cy + 4, w / 2, 9, 0, 0, Math.PI * 2); b.fill();
    b.fillStyle = col;
    b.beginPath(); b.ellipse(cx, cy, w / 2, 9, 0, 0, Math.PI * 2); b.fill();
    for (let i = 0; i < 4; i++) {
      b.beginPath(); b.arc(cx - w * 0.3 + i * w * 0.2, cy - 6 - (i % 2) * 3, 8 + (i % 2) * 3, 0, Math.PI * 2); b.fill();
    }
  }

  // ---------------- МЕНЮ ----------------
  scenes.menu = {
    enter() {
      this.t = 0;
      ui.hideAll(); ui.show('menu');
      setBack(null);
      TG.setColors('#f4c3db');
      Sound.stopMusic();
      $('title').textContent = GAME_TITLE;
      const box = $('menuButtons'); box.innerHTML = '';
      if (save.completed) {
        box.appendChild(btn('Играть снова', () => newGame(), 'primary'));
        box.appendChild(btn('Перечитать письмо 💌', () => fade(() => go('hall', { reread: true }))));
      } else if (save.level > 0) {
        const name = save.level < 3 ? LEVELS[save.level].name : 'Финал';
        box.appendChild(btn('Продолжить · ' + name, () => fade(() => continueGame()), 'primary'));
        box.appendChild(btn('Начать сначала', () => newGame()));
      } else {
        box.appendChild(btn('Играть ♥', () => newGame(), 'primary'));
      }
      refreshSoundButtons();
    },
    update(dt) {
      this.t += dt; updateSequins(dt); updateParts(dt);
      if (Math.random() < dt * 1.2) floatHeart(GW / 2 + rnd(-40, 40), GH * 0.72, true);
    },
    render() {
      const t = this.t;
      sceneSky(t, false);
      const th = ART.theme('garden');
      th.bg(b, t * 6, 0, t, GW, GH, Math.round(GH * 0.86));
      const cy = Math.round(GH * 0.74);
      bigCloud(GW / 2, cy + 8, 120, '#ffffff', '#eadcf4');
      const fx = GW / 2, fy = cy;
      const bob = Math.round(Math.sin(t * 2) * 1);
      const rs = blinkOn(t) ? R.blink : R.stand;
      drawSprite(rs, fx, fy + bob, 1); drawSequins(rs, fx, fy + bob, 1);
      drawSprite(buddySprite('bunny', 'beg', t, 1.1), fx - 26, fy + 1, 1);
      drawSprite(buddySprite('leopard', 'beg', t, 2.2), fx + 26, fy + 1, -1);
      drawParts(0, 0);
    },
  };

  function newGame() {
    save.level = 0; save.hearts = [0, 0, 0]; save.stars = 0; persist();
    fade(() => go('intro'));
  }
  function continueGame() {
    if (save.level >= 3) go('doors');
    else go('play', save.level);
  }

  // ---------------- ИНТРО ----------------
  const STORY = [
    `${BUNNY_NAME} и ${LEOPARD_NAME} хотели подарить ${PLAYER_NAME === 'Риана' ? 'Риане' : PLAYER_NAME} самое красивое…`,
    '…звёзды с неба!',
    'Они полезли за ними ночью… и потерялись!',
    `Помоги ${PLAYER_NAME === 'Риана' ? 'Риане' : PLAYER_NAME} найти малышей и собрать звёздочки ♥`,
  ];
  scenes.intro = {
    enter() {
      this.t = 0; this.page = 0; this.pt = 0;
      ui.hideAll(); ui.show('story');
      setBack(() => this.prev());
      TG.setColors('#2c2766');
      this.setText();
    },
    setText() {
      $('storyText').textContent = STORY[this.page];
      $('storyHint').textContent = this.page < STORY.length - 1 ? 'нажми, чтобы продолжить ›' : 'нажми, чтобы начать ›';
      $('storyDots').innerHTML = STORY.map((_, i) => `<i class="${i === this.page ? 'on' : ''}"></i>`).join('');
      const box = $('storyBox'); box.classList.remove('pop'); void box.offsetWidth; box.classList.add('pop');
    },
    next() {
      Sound.play('page'); this.pt = 0;
      if (this.page < STORY.length - 1) { this.page++; this.setText(); }
      else fade(() => go('play', 0));
    },
    prev() {
      if (this.page > 0) { this.page--; this.pt = 0; this.setText(); Sound.play('page'); }
      else fade(() => go('menu'));
    },
    update(dt) {
      this.t += dt; this.pt += dt; updateSequins(dt); updateParts(dt);
      if (this.page === 0 && Math.random() < dt * 2) floatHeart(GW / 2 + rnd(-30, 30), GH * 0.55, true);
    },
    render() {
      const t = this.t, pg = this.page;
      const cy = Math.round(GH * 0.52);
      if (pg === 0) {
        sceneSky(t, false);
        ART.theme('garden').bg(b, t * 5, 0, t, GW, GH, Math.round(GH * 0.75));
        bigCloud(GW / 2, cy + 8, 90, '#ffffff', '#eadcf4');
        drawSprite(buddySprite('bunny', 'beg', t, 0.4), GW / 2 - 14, cy + 1, 1);
        drawSprite(buddySprite('leopard', 'beg', t, 1.7), GW / 2 + 14, cy + 1, -1);
        drawParts(0, 0);
      } else if (pg === 1 || pg === 2) {
        sceneSky(t, true);
        // большая луна
        ART.pcircle(b, Math.round(GW * 0.72), Math.round(GH * 0.2), 18, '#fff4d6');
        ART.pcircle(b, Math.round(GW * 0.72) + 5, Math.round(GH * 0.2) - 5, 4, '#f3e3bd');
        // звёзды падают/мерцают крупно
        for (let i = 0; i < 6; i++) {
          const x = Math.round(GW * (0.15 + i * 0.14)), y = Math.round(GH * (0.12 + (i % 3) * 0.08) + Math.sin(t * 2 + i) * 2);
          b.globalAlpha = 0.6 + 0.4 * Math.sin(t * 3 + i);
          b.drawImage(ART.starSmall.c, x - 5, y - 5);
        }
        b.globalAlpha = 1;
        if (pg === 1) {
          b.fillStyle = '#3a2f73'; b.beginPath(); b.ellipse(GW / 2, cy + 40, GW * 0.7, 40, 0, Math.PI, 0); b.fill();
          b.fillRect(0, cy + 40, GW, GH);
          drawSprite(buddySprite('bunny', 'idle', t, 0.4), GW / 2 - 14, cy + 1 + Math.round(Math.abs(Math.sin(t * 4)) * -2), 1);
          drawSprite(buddySprite('leopard', 'idle', t, 1.7), GW / 2 + 14, cy + 1 + Math.round(Math.abs(Math.sin(t * 4 + 1)) * -2), -1);
          // падающая звезда
          const k = (t * 0.45) % 1;
          if (k < 0.35) {
            const sx = GW * 0.9 - k * GW * 1.8, sy = GH * 0.08 + k * GH * 0.4;
            for (let i = 0; i < 10; i++) { b.globalAlpha = 1 - i / 10; b.fillStyle = '#fff6c9'; b.fillRect(Math.round(sx + i * 3), Math.round(sy - i * 0.7), 2, 1); }
            b.globalAlpha = 1;
          }
        } else {
          // далёкие облака, малыши поодиночке и «?»
          bigCloud(GW * 0.28, cy + 30, 60, '#4a3f8a', '#3a2f73');
          bigCloud(GW * 0.74, cy - 10, 60, '#4a3f8a', '#3a2f73');
          const s1 = buddySprite('bunny', 'idle', t, 0.3), s2 = buddySprite('leopard', 'idle', t, 1.1);
          drawSprite(s1, GW * 0.28, cy + 23, 1); drawSprite(s2, GW * 0.74, cy - 17, -1);
          qmark(GW * 0.28 + 6, cy + 2 + Math.sin(t * 3) * 2);
          qmark(GW * 0.74 - 6, cy - 38 + Math.sin(t * 3 + 1) * 2);
        }
      } else {
        sceneSky(t, false);
        ART.theme('garden').bg(b, t * 5, 0, t, GW, GH, Math.round(GH * 0.75));
        bigCloud(GW / 2, cy + 8, 70, '#ffffff', '#eadcf4');
        const rs = blinkOn(t) ? R.blink : R.stand;
        const bob = Math.round(Math.sin(t * 2.5));
        drawSprite(rs, GW / 2, cy + bob, 1); drawSequins(rs, GW / 2, cy + bob, 1);
        if (Math.random() < 0.1) spark(GW / 2 + rnd(-12, 12), cy - rnd(5, 30), 1, ['#ffffff', '#ffd1e3', '#fff1a8'], 10, 0.6);
        drawParts(0, 0);
      }
    },
  };
  function qmark(x, y) {
    x = Math.round(x); y = Math.round(y);
    b.fillStyle = '#ffffff';
    b.fillRect(x - 3, y - 4, 7, 9);
    b.fillStyle = '#6a4a8f';
    b.fillRect(x - 1, y - 3, 3, 1); b.fillRect(x + 1, y - 2, 1, 2); b.fillRect(x, y, 1, 1); b.fillRect(x, y + 2, 1, 1);
  }
  $('story').addEventListener('click', () => { if (sceneName === 'intro') scenes.intro.next(); });

  // ============================================================
  //  УРОВЕНЬ
  // ============================================================
  const FRIEND_KIND = ['bunny', 'leopard', null];
  const DIALOGS = [
    [`Ура! ${BUNNY_NAME} нашлась! 🐰`, `${BUNNY_NAME} научила тебя прыгать как зайчик!\nНажми «прыжок» ещё раз прямо в воздухе — это двойной прыжок.`],
    [`${LEOPARD_NAME} спасён! 🐾`, `${LEOPARD_NAME} мурчит от счастья — это мурчащий магнит!\nТеперь сердечки рядом сами летят к тебе.`],
  ];

  const play = scenes.play = {
    enter(idx) {
      const def = LEVELS[idx];
      this.idx = idx; this.def = def;
      const L = this.L = PHYS.parseLevel(def);
      this.th = ART.theme(def.theme);
      this.layer = ART.buildLevelLayer(L, this.th);
      const p = this.p = PHYS.newPlayer(L);
      p.canDouble = idx >= 1;
      this.magnet = idx >= 2;
      this.time = 0; this.got = 0; this.total = L.hearts.length; this.starsGot = 0;
      this.state = 'play'; this.paused = false;
      this.idle = 0; this.beg = false; this.anim = 0; this.squash = 0; this.stretch = 0;
      this.oops = 0; this.blinkIn = 0; this.rt = 0; this.purr = 0;
      this.trail = [{ x: p.x + P.PW / 2, y: p.y + P.PH, g: true }];
      this.comps = [];
      if (idx >= 1) this.addComp('bunny', p.x - 10, p.y + P.PH);
      if (idx >= 2) this.addComp('leopard', p.x - 20, p.y + P.PH);
      this.friend = L.friend && FRIEND_KIND[idx] ? { kind: FRIEND_KIND[idx], x: L.friend.x, y: L.friend.y, t: 0 } : null;
      this.fx = this.makeAmbient();
      this.cam = { x: 0, y: 0 }; this.snapCam();

      ui.hideAll(); ui.show('hud'); ui.show('controls');
      $('hudStars').classList.toggle('hidden', L.stars.length === 0);
      this.updateHud();
      setBack(() => this.togglePause());
      TG.setColors(def.color);
      Sound.stopMusic();
      // карточка уровня
      $('lcNum').textContent = 'Уровень ' + (idx + 1);
      $('lcName').textContent = def.name;
      $('lcHint').textContent = def.hint;
      ui.show('levelCard');
      const card = $('levelCard'); card.classList.remove('out');
      clearTimeout(this.cardTimer);
      this.cardTimer = setTimeout(() => { card.classList.add('out'); setTimeout(() => ui.hide('levelCard'), 500); }, 3200);
    },
    exit() { clearTimeout(this.cardTimer); },
    addComp(kind, x, y) {
      this.comps.push({ kind, x, y, face: 1, hop: 0, dist: kind === 'bunny' ? 17 : 32, seed: kind === 'bunny' ? 0.7 : 1.9, moving: 0 });
    },
    makeAmbient() {
      const a = [];
      for (let i = 0; i < 40; i++) a.push({ x: Math.random() * 600, y: Math.random() * 600, s: rnd(0.5, 1.2), p: Math.random() * 6 });
      return a;
    },
    camTarget() {
      const L = this.L, p = this.p;
      let tx = p.x + P.PW / 2 - GW / 2 + p.facing * Math.min(28, GW * 0.1);
      tx = L.pw <= GW ? (L.pw - GW) / 2 : clamp(tx, 0, L.pw - GW);
      // ноги Рианы примерно на 56% высоты (в горизонтальном — 64%), под уровнем видно не больше 110px
      let ty = p.y + P.PH - GH * (portrait ? 0.56 : 0.64);
      const maxY = L.ph + 110 - GH;
      ty = Math.min(ty, maxY);
      return { x: tx, y: ty, maxY };
    },
    snapCam() { const c = this.camTarget(); this.cam.x = c.x; this.cam.y = c.y; },
    togglePause() {
      if (this.state !== 'play') return;
      if (this.paused) this.resume(); else this.pause();
    },
    pause() {
      this.paused = true; Input.reset();
      ui.show('pause'); refreshSoundButtons();
    },
    resume() { this.paused = false; ui.hide('pause'); Input.reset(); },
    respawn(msg) {
      const p = this.p;
      p.x = p.safe.x; p.y = p.safe.y; p.vx = 0; p.vy = 0; p.riding = -1; p.onGround = false; p.airJumps = 0;
      this.trail = [{ x: p.x + P.PW / 2, y: p.y + P.PH, g: true }];
      for (const c of this.comps) { c.x = p.x + P.PW / 2 - 8; c.y = p.y + P.PH; }
      this.oops = msg ? 1.4 : 0; this.blinkIn = 0.5;
      puff(p.x + P.PW / 2, p.y + P.PH - 8, 14, '#ffffff');
      spark(p.x + P.PW / 2, p.y + 10, 10, ['#ffffff', '#ffd1e3', '#fff1a8'], 50, 0.6);
    },
    updateHud() {
      $('hudHeartsTxt').textContent = this.got + '/' + this.total;
      $('hudStarsTxt').textContent = this.starsGot + '/' + this.L.stars.length;
    },
    bumpHud(id) { const el = $(id); el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); },

    update(dt) {
      if (this.paused) return;
      const L = this.L, p = this.p;
      this.time += dt;
      PHYS.updateMovers(L, this.time);
      for (const tr of L.tramps) tr.sq = Math.max(0, tr.sq - dt * 4);

      // --- ввод ---
      let inp = { left: false, right: false, jump: false, jumpPressed: false };
      if (this.state === 'play') {
        inp = { left: Input.state.left, right: Input.state.right, jump: Input.state.jump, jumpPressed: Input.takeJump() };
      } else Input.takeJump();

      const ev = [];
      PHYS.step(p, inp, L, dt, ev);
      for (const e of ev) this.onEvent(e);

      // --- анимации Рианы ---
      const moving = Math.abs(p.vx) > 8;
      if (p.onGround && moving) this.anim += Math.abs(p.vx) * dt / 7;
      this.squash = Math.max(0, this.squash - dt * 6);
      this.stretch = Math.max(0, this.stretch - dt * 5);
      this.oops = Math.max(0, this.oops - dt);
      this.blinkIn = Math.max(0, this.blinkIn - dt);
      const active = inp.left || inp.right || inp.jump;
      if (this.state === 'play' && p.onGround && !moving && !active) this.idle += dt; else this.idle = 0;
      const wasBeg = this.beg;
      this.beg = this.idle >= 2 || (this.state === 'rescue' && this.rt > 0.6) || this.state === 'dialog' || this.state === 'done';
      if (this.beg && !wasBeg) { floatHeart(p.x + P.PW / 2, p.y - 2); }
      if (this.beg && Math.random() < dt * 1.3) floatHeart(p.x + P.PW / 2 + rnd(-20, 20), p.y + rnd(0, 6), true);
      updateSequins(dt, this.beg ? 14 : 8);

      // --- след для «паровозика» ---
      const head = { x: p.x + P.PW / 2, y: p.y + P.PH, g: p.onGround };
      const last = this.trail[this.trail.length - 1];
      if (Math.hypot(head.x - last.x, head.y - last.y) > 1) {
        this.trail.push(head);
        if (this.trail.length > 400) this.trail.splice(0, this.trail.length - 400);
      } else { last.g = last.g || head.g; }
      this.updateComps(dt);

      // --- сердечки и звёзды ---
      this.updatePickups(dt);

      // --- малыш, которого надо найти ---
      if (this.friend) {
        const f = this.friend; f.t += dt;
        if (this.state === 'play') {
          if (Math.random() < dt * 0.8) floatHeart(f.x + rnd(-4, 4), f.y - 14, true);
          if (Math.abs(head.x - f.x) < 26 && Math.abs(head.y - f.y) < 44) this.startRescue();
        }
      }
      if (this.state === 'rescue') this.updateRescue(dt);

      // --- выход (уровень 3) ---
      if (L.exit && this.state === 'play' && Math.abs(head.x - L.exit.x) < 14 && Math.abs(head.y - L.exit.y) < 20) this.startExit();
      if (this.state === 'exit') {
        this.rt += dt;
        if (this.rt > 1.4 && L.stars.every(s => s.got)) { this.state = 'done'; this.showResults(); }
      }

      updateParts(dt);
      // --- камера ---
      const c = this.camTarget();
      this.cam.x += (c.x - this.cam.x) * Math.min(1, dt * 6);
      this.cam.y += (c.y - this.cam.y) * Math.min(1, dt * (p.vy > 200 ? 8 : 4));
      this.cam.y = Math.min(this.cam.y, c.maxY);
    },

    onEvent(e) {
      const p = this.p;
      const fx = p.x + P.PW / 2, fy = p.y + P.PH;
      if (e === 'jump') { Sound.play('jump'); TG.haptic.impact('light'); this.stretch = 1; puff(fx, fy, 4); }
      else if (e === 'djump') {
        Sound.play('djump'); TG.haptic.impact('light'); this.stretch = 1;
        spark(fx, fy - 2, 10, ['#ffffff', '#ffd1e3', '#d9c9f2'], 45, 0.5);
        // «заячьи ушки» из искорок
        parts.push({ x: fx - 3, y: fy, vx: -12, vy: 20, life: 0.4, max: 0.4, c: '#ffffff', k: 'puff', g: 0 });
        parts.push({ x: fx + 3, y: fy, vx: 12, vy: 20, life: 0.4, max: 0.4, c: '#ffffff', k: 'puff', g: 0 });
      }
      else if (e === 'land') { this.squash = 1; Sound.play('land'); puff(fx, fy, 5); }
      else if (e === 'bounce') { Sound.play('bounce'); TG.haptic.impact('light'); this.stretch = 1; spark(fx, fy, 8, ['#ffffff', '#ffc6dc'], 50, 0.5); }
      else if (e === 'fell') { Sound.play('oops'); TG.haptic.impact('soft'); this.respawn(true); }
    },

    updateComps(dt) {
      const p = this.p;
      // на движущейся платформе малыши едут вместе с Рианой и садятся рядом
      if (p.riding >= 0 && this.L.movers[p.riding] && this.comps.length) {
        const m = this.L.movers[p.riding];
        const hx = p.x + P.PW / 2;
        const slots = [m.x + 8, m.x + 24, m.x + 40].sort((a, b) => Math.abs(a - hx) - Math.abs(b - hx)).slice(1);
        slots.sort((a, b) => Math.abs(a - hx) - Math.abs(b - hx));
        this.comps.forEach((c, i) => {
          const tx = slots[Math.min(i, slots.length - 1)], ty = m.y;
          const k = Math.min(1, dt * 12);
          const sp = Math.hypot(tx - c.x, ty - c.y);
          c.moving = lerp(c.moving, sp > 3 ? 1 : 0, Math.min(1, dt * 10));
          c.hop += sp * k / 6;
          if (Math.abs(tx - c.x) > 1) c.face = Math.sign(tx - c.x);
          c.x = lerp(c.x, tx, k); c.y = lerp(c.y, ty, Math.min(1, dt * 20));
        });
        // след — прямая линия за Рианой, чтобы после платформы идти плавно
        const back = -p.facing;
        this.trail = [{ x: hx + back * 40, y: m.y, g: true }, { x: hx + back * 20, y: m.y, g: true }, { x: hx, y: m.y, g: true }];
        return;
      }
      const tr = this.trail;
      for (const c of this.comps) {
        let d = c.dist;
        let pt = pointAt(tr, d);
        if (this.beg || this.state !== 'play') {
          // сидим только на земле: ищем ближайшую «земляную» точку следа
          let dd = d;
          while (dd > 0 && !pointAt(tr, dd).g) dd -= 2;
          pt = pointAt(tr, Math.max(dd, c.kind === 'bunny' ? 0 : 14));
          if (dd <= 0) pt = { x: tr[tr.length - 1].x - this.p.facing * (c.kind === 'bunny' ? 17 : 33), y: tr[tr.length - 1].y };
        }
        const k = Math.min(1, dt * 14);
        const nx = lerp(c.x, pt.x, k), ny = lerp(c.y, pt.y, k);
        const vx = (nx - c.x) / dt;
        if (Math.abs(vx) > 4) c.face = Math.sign(vx);
        const sp = Math.hypot(nx - c.x, ny - c.y) / dt;
        c.moving = lerp(c.moving, sp > 12 ? 1 : 0, Math.min(1, dt * 10));
        c.hop += sp * dt / 6;
        c.x = nx; c.y = ny;
      }
    },

    updatePickups(dt) {
      const L = this.L, p = this.p;
      const cx = p.x + P.PW / 2, cy = p.y + P.PH / 2;
      const magR = this.magnet ? 58 : 0;
      let pulled = false;
      for (const h of L.hearts) {
        if (h.got) continue;
        const dx = cx - h.x, dy = cy - h.y, d = Math.hypot(dx, dy);
        if (magR && d < magR) { h.pull = true; }
        if (h.pull) {
          pulled = true;
          const sp = 140 + (magR - Math.min(d, magR)) * 3;
          h.x += dx / (d || 1) * sp * dt; h.y += dy / (d || 1) * sp * dt;
        }
        if (Math.abs(dx) < 11 && Math.abs(dy) < 18) {
          h.got = true; this.got++;
          Sound.play('heart'); TG.haptic.select();
          spark(h.x, h.y, 9, ['#ff7aa5', '#ffffff', '#ffd1e3'], 55, 0.55);
          this.updateHud(); this.bumpHud('hudHearts');
        }
      }
      if (pulled && this.comps.length > 1) this.purr = 1.2;
      this.purr = Math.max(0, this.purr - dt);
      for (const s of L.stars) {
        if (s.got) continue;
        const dx = cx - s.x, dy = cy - s.y, d = Math.hypot(dx, dy);
        if ((magR && d < magR) || this.state === 'exit') s.pull = true;
        if (s.pull) {
          const sp = this.state === 'exit' ? 260 : 150;
          s.x += dx / (d || 1) * sp * dt; s.y += dy / (d || 1) * sp * dt;
        }
        if (Math.abs(dx) < 14 && Math.abs(dy) < 21) {
          s.got = true; this.starsGot++;
          Sound.play('star'); TG.haptic.impact('medium');
          spark(s.x, s.y, 22, ['#ffe07a', '#ffffff', '#fff6c9', '#ffc23d'], 80, 0.9);
          this.updateHud(); this.bumpHud('hudStars');
        }
      }
    },

    startRescue() {
      this.state = 'rescue'; this.rt = 0; this.rescueFx = false;
      Input.reset();
      setBack(null);
      const f = this.friend;
      this.p.facing = Math.sign(f.x - (this.p.x + P.PW / 2)) || 1;
    },
    updateRescue(dt) {
      this.rt += dt;
      const f = this.friend;
      if (!this.rescueFx && this.rt > 0.25) {
        this.rescueFx = true;
        Sound.play('rescue'); TG.haptic.success();
        for (let i = 0; i < 8; i++) floatHeart(f.x + rnd(-10, 10), f.y - rnd(6, 16));
        spark(f.x, f.y - 8, 24, ['#ff7aa5', '#ffffff', '#ffd1e3', '#fff1a8'], 80, 0.9);
      }
      if (f && this.rt > 1.7) {
        this.addComp(f.kind, f.x, f.y);
        const c = this.comps[this.comps.length - 1];
        // новенький сразу прыгает к Риане
        c.x = f.x; c.y = f.y;
        this.friend = null;
        if (f.kind === 'bunny') this.p.canDouble = true;
        if (f.kind === 'leopard') this.magnet = true;
        this.state = 'dialog';
        showDialog(DIALOGS[this.idx], () => { this.state = 'done'; this.showResults(); });
      }
    },
    startExit() {
      this.state = 'exit'; this.rt = 0; Input.reset(); setBack(null);
      TG.haptic.success();
      for (let i = 0; i < 6; i++) floatHeart(this.L.exit.x + rnd(-10, 10), this.L.exit.y - 30);
    },
    showResults() {
      ui.hide('controls'); ui.hide('hud');
      save.hearts[this.idx] = Math.max(save.hearts[this.idx] || 0, this.got);
      save.level = Math.max(save.level, this.idx + 1);
      if (this.idx === 2) save.stars = this.starsGot;
      persist();
      $('resTitle').textContent = `«${this.def.name}» пройден!`;
      $('resHearts').innerHTML = `Собрано <b>${this.got}/${this.total}</b> <span class="h">♥</span>`;
      const st = $('resStars');
      if (this.L.stars.length) { st.classList.remove('hidden'); st.innerHTML = `Звёзды <b>${this.starsGot}/${this.L.stars.length}</b> <span class="s">★</span>`; }
      else st.classList.add('hidden');
      $('resNote').textContent = this.got === this.total ? 'Все сердечки до единого! ✨' : (this.got >= this.total * 0.7 ? 'Отлично получилось!' : 'Главное — малыши нашлись ♥');
      ui.show('results');
      $('resNext').onclick = () => {
        Sound.play('click');
        ui.hide('results');
        fade(() => { if (this.idx < 2) go('play', this.idx + 1); else go('doors'); }, 450);
      };
    },

    // --------- отрисовка ---------
    render() {
      const L = this.L, p = this.p, th = this.th;
      const cx = Math.round(this.cam.x), cy = Math.round(this.cam.y);
      const ct = this.camTarget();
      const gy = Math.round((L.ph - 48) - ct.maxY + (ct.maxY - this.cam.y) * 0.5);
      th.bg(b, cx, cy, this.time, GW, GH, gy);
      this.drawAmbientBack(cx, cy);
      // туман над пропастями
      const fogTop = L.ph - 40 - cy;
      const fg = b.createLinearGradient(0, fogTop, 0, fogTop + 70);
      fg.addColorStop(0, th.fog + '00'); fg.addColorStop(1, th.fog);
      b.fillStyle = fg; b.fillRect(0, fogTop, GW, Math.max(0, GH - fogTop));
      // уровень
      b.drawImage(this.layer, -cx, -cy);
      // свечение фонарей
      if (th.glowDecor) {
        for (const d of L.decor) {
          if (d.k !== 'l') continue;
          const x = d.x + 8 - cx, y = d.y - 24 - cy;
          if (x < -40 || x > GW + 40) continue;
          const a = 0.28 + 0.06 * Math.sin(this.time * 3 + d.x);
          const gr = b.createRadialGradient(x, y, 1, x, y, 26);
          gr.addColorStop(0, `rgba(255,220,140,${a})`); gr.addColorStop(1, 'rgba(255,220,140,0)');
          b.fillStyle = gr; b.fillRect(x - 26, y - 26, 52, 52);
        }
      }
      if (L.exit) this.drawExit(L.exit.x - cx, L.exit.y - cy);
      for (const m of L.movers) th.mover(b, Math.round(m.x - cx), Math.round(m.y - cy), m.w, this.time);
      for (const tr of L.tramps) th.tramp(b, tr.x - cx, tr.y - 5 - cy + 5, tr.sq);
      // сердечки
      for (const h of L.hearts) {
        if (h.got) continue;
        const bob = h.pull ? 0 : Math.round(Math.sin(this.time * 3 + h.ph) * 1.5);
        const x = Math.round(h.x - cx), y = Math.round(h.y - cy + bob);
        if (x < -10 || x > GW + 10) continue;
        b.drawImage(ART.heart.c, x - 5, y - 5);
        if (((this.time + h.ph * 0.3) % 1.6) < 0.12) { b.fillStyle = '#ffffff'; b.fillRect(x + 2, y - 6, 1, 1); b.fillRect(x + 1, y - 5, 3, 1); }
      }
      for (const s of L.stars) {
        if (s.got) continue;
        const x = Math.round(s.x - cx), y = Math.round(s.y - cy + Math.sin(this.time * 2 + s.ph) * 2);
        const gr = b.createRadialGradient(x, y, 2, x, y, 22);
        gr.addColorStop(0, 'rgba(255,240,170,0.55)'); gr.addColorStop(1, 'rgba(255,240,170,0)');
        b.fillStyle = gr; b.fillRect(x - 22, y - 22, 44, 44);
        b.drawImage(ART.star.c, x - 8, y - 8);
        if ((this.time * 2 + s.ph) % 2 < 0.2) { b.fillStyle = '#ffffff'; b.fillRect(x - 11, y - 9, 1, 3); b.fillRect(x - 12, y - 8, 3, 1); }
      }
      // малыш, который ждёт
      if (this.friend) this.drawFriend(cx, cy);
      // компаньоны
      for (let i = this.comps.length - 1; i >= 0; i--) {
        const c = this.comps[i];
        const mode = this.beg || this.state === 'dialog' || this.state === 'done' ? 'beg' : 'idle';
        const hopY = c.moving > 0.3 ? -Math.round(Math.abs(Math.sin(c.hop)) * 3 * c.moving) : 0;
        const spr = buddySprite(c.kind, mode, this.time, c.seed);
        const sq = c.moving > 0.3 && Math.abs(Math.sin(c.hop)) < 0.25 ? 1.08 : 1;
        drawSprite(spr, c.x - cx, c.y - cy + hopY, c.face, sq, 2 - sq);
        if (c.kind === 'leopard' && this.purr > 0 && Math.floor(this.time * 3) % 2 === 0) {
          b.fillStyle = '#ffd1e3'; b.fillRect(Math.round(c.x - cx) + 9, Math.round(c.y - cy) - 18, 1, 1); b.fillRect(Math.round(c.x - cx) + 11, Math.round(c.y - cy) - 20, 1, 1);
        }
      }
      // Риана
      if (!(this.blinkIn > 0 && Math.floor(this.blinkIn * 20) % 2 === 0)) {
        const spr = this.rianaSprite();
        const fx = p.x + P.PW / 2 - cx, fy = p.y + P.PH - cy + (this.walkBob || 0);
        let sx = 1, sy = 1;
        if (this.squash > 0) { sx = 1 + 0.16 * this.squash; sy = 1 - 0.14 * this.squash; }
        else if (this.stretch > 0) { sx = 1 - 0.1 * this.stretch; sy = 1 + 0.1 * this.stretch; }
        drawSprite(spr, fx, fy, p.facing, sx, sy);
        if (sx === 1 && sy === 1) drawSequins(spr, fx, fy, p.facing);
      }
      drawParts(cx, cy);
      this.drawAmbientFront(cx, cy);
    },
    rianaSprite() {
      const p = this.p;
      this.walkBob = 0;
      if (this.beg) return blinkOn(this.time) ? R.begBlink : R.beg;
      if (!p.onGround) return R.jump;
      if (Math.abs(p.vx) > 8) {
        const f = Math.floor(this.anim) % 4;
        if (f === 1 || f === 3) this.walkBob = -1;
        return [R.walk1, R.stand, R.walk2, R.stand][f];
      }
      return blinkOn(this.time) ? R.blink : R.stand;
    },
    drawFriend(cx, cy) {
      const f = this.friend;
      let hopY = 0;
      if (this.state === 'rescue') hopY = -Math.round(Math.abs(Math.sin(this.rt * 8)) * 7);
      else if (f.t % 2.4 < 0.3) hopY = -Math.round(Math.sin((f.t % 2.4) / 0.3 * Math.PI) * 3);
      const shiver = f.kind === 'leopard' && this.state === 'play' && (f.t % 1.5) < 0.3 ? (Math.floor(f.t * 30) % 2 ? 1 : 0) : 0;
      const spr = buddySprite(f.kind, 'beg', f.t, 0.5);
      drawSprite(spr, f.x - cx + shiver, f.y - cy + hopY, -1);
      if (this.state === 'play') {
        const near = Math.abs(this.p.x - f.x) < 110;
        const y = f.y - cy - 24 + Math.sin(f.t * 3) * 2;
        if (near) { b.drawImage(ART.heart.c, Math.round(f.x - cx - 5), Math.round(y - 4)); }
        else qmark(f.x - cx, y);
      }
    },
    drawExit(x, y) {
      x = Math.round(x); y = Math.round(y);
      // фасад с белыми дверями
      ART.px(b, '#f6ead6', x - 30, y - 62, 60, 62);
      ART.px(b, '#e9d9bd', x - 30, y - 62, 60, 3);
      ART.px(b, '#d6a23c', x - 32, y - 64, 64, 2);
      ART.px(b, '#c9a46a', x - 30, y - 2, 60, 2);
      ART.px(b, '#e8d6b6', x - 30, y - 62, 2, 62); ART.px(b, '#e8d6b6', x + 28, y - 62, 2, 62);
      // окна
      [[-24, -50], [14, -50]].forEach(([wx, wy]) => {
        ART.px(b, '#d6a23c', x + wx - 1, y + wy - 1, 12, 16);
        ART.px(b, '#ffd98a', x + wx, y + wy, 10, 14);
        ART.px(b, '#fff1c2', x + wx + 1, y + wy + 1, 3, 3);
        ART.px(b, '#d6a23c', x + wx + 4, y + wy, 1, 14); ART.px(b, '#d6a23c', x + wx, y + wy + 6, 10, 1);
      });
      // двери
      ART.px(b, '#d6a23c', x - 11, y - 40, 22, 40);
      ART.px(b, '#fbf7ee', x - 10, y - 39, 20, 39);
      ART.px(b, '#e0c9a0', x, y - 39, 1, 39);
      ART.goldRect(b, x - 9, y - 36, 8, 14); ART.goldRect(b, x + 2, y - 36, 8, 14);
      ART.goldRect(b, x - 9, y - 19, 8, 16); ART.goldRect(b, x + 2, y - 19, 8, 16);
      ART.px(b, '#d6a23c', x - 2, y - 22, 1, 5); ART.px(b, '#d6a23c', x + 2, y - 22, 1, 5);
      ART.rosette(b, x, y - 46, 4);
      // сияние
      const a = 0.25 + 0.1 * Math.sin(this.time * 3);
      const gr = b.createRadialGradient(x, y - 20, 4, x, y - 20, 40);
      gr.addColorStop(0, `rgba(255,236,170,${a})`); gr.addColorStop(1, 'rgba(255,236,170,0)');
      b.fillStyle = gr; b.fillRect(x - 40, y - 60, 80, 80);
      if (Math.random() < 0.08) spark(this.L.exit.x + rnd(-12, 12), this.L.exit.y - rnd(4, 40), 1, ['#fff6c9', '#ffffff'], 8, 0.8);
    },
    drawAmbientBack(cx, cy) {
      if (this.th.particles !== 'fireflies') return;
      for (const a of this.fx) {
        const x = ((a.x - cx * 0.6 + Math.sin(this.time * a.s + a.p) * 8) % 600 + 600) % 600;
        const y = ((a.y + Math.cos(this.time * a.s * 0.7 + a.p) * 6) % 400);
        if (x > GW) continue;
        b.globalAlpha = 0.4 + 0.4 * Math.sin(this.time * 2 + a.p);
        b.fillStyle = '#ffe9a8'; b.fillRect(Math.round(x), Math.round(y + (GH - 400) * 0.5), 1, 1);
      }
      b.globalAlpha = 1;
    },
    drawAmbientFront(cx, cy) {
      const kind = this.th.particles;
      if (kind === 'fireflies') return;
      for (const a of this.fx) {
        let x, y;
        if (kind === 'snow') {
          x = ((a.x + Math.sin(this.time * a.s + a.p) * 10 - cx * 0.8) % 600 + 600) % 600;
          y = ((a.y + this.time * 18 * a.s - cy * 0.3) % 600 + 600) % 600;
          if (x > GW || y > GH) continue;
          b.globalAlpha = 0.85; b.fillStyle = '#ffffff';
          b.fillRect(Math.round(x), Math.round(y), a.s > 0.9 ? 2 : 1, a.s > 0.9 ? 2 : 1);
        } else {
          x = ((a.x + this.time * 10 * a.s - cx * 0.7) % 600 + 600) % 600;
          y = ((a.y + this.time * 8 * a.s + Math.sin(this.time * 2 + a.p) * 6 - cy * 0.3) % 600 + 600) % 600;
          if (x > GW || y > GH) continue;
          b.globalAlpha = 0.7; b.fillStyle = a.p > 3 ? '#ffc6dc' : '#ffffff';
          b.fillRect(Math.round(x), Math.round(y), 2, 1);
        }
      }
      b.globalAlpha = 1;
    },
    // крупный текст поверх (в разрешении экрана)
    overlay() {
      if (this.oops > 0) {
        const p = this.p;
        const a = Math.min(1, this.oops / 0.3);
        speech('упс!', (p.x + P.PW / 2 - this.cam.x), (p.y - 10 - this.cam.y) - (1.4 - this.oops) * 6, a);
      }
      if (this.purr > 0.6 && this.comps.length > 1 && Math.floor(this.time * 1.2) % 3 === 0) {
        const c = this.comps[1];
        speech('мрр~', c.x - this.cam.x, c.y - 22 - this.cam.y, 0.85, true);
      }
    },
  };

  function pointAt(tr, dist) {
    let acc = 0;
    for (let i = tr.length - 1; i > 0; i--) {
      const a = tr[i], c = tr[i - 1];
      const d = Math.hypot(a.x - c.x, a.y - c.y);
      if (acc + d >= dist) {
        const k = (dist - acc) / (d || 1);
        return { x: lerp(a.x, c.x, k), y: lerp(a.y, c.y, k), g: a.g && c.g };
      }
      acc += d;
    }
    return tr[0];
  }

  function speech(text, gx, gy, alpha, small) {
    const fs = Math.round((small ? 5 : 6.5) * S);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `600 ${fs}px "Pixelify Sans", system-ui, sans-serif`;
    const w = ctx.measureText(text).width + fs * 1.1, h = fs * 1.6;
    const x = gx * S - w / 2, y = gy * S - h;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#e48ab0'; ctx.lineWidth = Math.max(2, S * 0.5);
    roundRect(ctx, x, y, w, h, h / 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(gx * S - fs * 0.3, y + h - 1); ctx.lineTo(gx * S, y + h + fs * 0.5); ctx.lineTo(gx * S + fs * 0.3, y + h - 1); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#8a3a63'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, gx * S, y + h / 2 + 1);
    ctx.restore();
  }
  function roundRect(c, x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }

  // ---------------- диалог (тап для продолжения) ----------------
  let dialogQueue = [], dialogDone = null, dialogReady = 0;
  function showDialog(lines, done) {
    dialogQueue = lines.slice(); dialogDone = done;
    ui.hide('controls');
    nextDialog();
  }
  function nextDialog() {
    if (!dialogQueue.length) { ui.hide('dialog'); const d = dialogDone; dialogDone = null; if (d) d(); return; }
    $('dialogText').textContent = dialogQueue.shift();
    ui.show('dialog');
    const box = $('dialogBox'); box.classList.remove('pop'); void box.offsetWidth; box.classList.add('pop');
    dialogReady = performance.now() + 350;
  }
  $('dialog').addEventListener('click', () => { if (performance.now() < dialogReady) return; Sound.play('page'); nextDialog(); });

  // ============================================================
  //  ФИНАЛ 1: двери
  // ============================================================
  scenes.doors = {
    enter() {
      this.t = 0; this.rx = -20; this.open = 0; this.tOpen = -1; this.flash = 0; this.anim = 0; this.gone = false;
      this.trail = [{ x: -20, y: 0, g: true }];
      this.comps = [{ kind: 'bunny', x: -40, y: 0, face: 1, hop: 0, dist: 17, seed: 0.7, moving: 0 },
        { kind: 'leopard', x: -55, y: 0, face: 1, hop: 0, dist: 32, seed: 1.9, moving: 0 }];
      ui.hideAll();
      setBack(() => fade(() => go('menu')));
      TG.setColors('#f3e7d6');
      Sound.stopMusic();
    },
    floorY() { return Math.round(clamp(GH / 2 + 60, 110, GH - 30)); },
    update(dt) {
      this.t += dt; updateParts(dt); updateSequins(dt);
      const cxs = GW / 2;
      const target = cxs - 8;
      const fy = this.floorY();
      if (this.t > 0.3 && this.rx < target && this.tOpen < 0) { this.rx = Math.min(target, this.rx + 48 * dt); this.anim += 48 * dt / 7; }
      if (this.rx >= target && this.tOpen < 0) {
        this.tOpen = this.t + 0.7;
        floatHeart(this.rx, fy - 36);
      }
      if (this.tOpen > 0 && this.t > this.tOpen) {
        if (this.open === 0) { Sound.play('door'); TG.haptic.impact('medium'); }
        const k = clamp((this.t - this.tOpen) / 1.6, 0, 1);
        this.open = 1 - Math.pow(1 - k, 3);
        if (Math.random() < 0.4) spark(cxs + rnd(-28, 28), fy - rnd(0, 90), 1, ['#ffffff', '#fff1a8'], 10, 0.9);
      }
      if (this.open >= 1 && this.t > this.tOpen + 2.0 && !this.gone) {
        this.gone = true;
        const f = $('fade'); f.style.background = '#fff8e8';
        fade(() => { f.style.background = ''; go('hall'); }, 700);
      }
      // след и малыши
      const head = { x: this.rx, y: fy, g: true };
      const last = this.trail[this.trail.length - 1];
      if (Math.abs(head.x - last.x) > 1) this.trail.push(head);
      for (const c of this.comps) {
        const pt = pointAt(this.trail, c.dist);
        const nx = lerp(c.x, pt.x, Math.min(1, dt * 14));
        const sp = Math.abs(nx - c.x) / dt;
        c.moving = lerp(c.moving, sp > 10 ? 1 : 0, Math.min(1, dt * 10));
        c.hop += sp * dt / 6; c.x = nx; c.y = fy;
      }
    },
    render() {
      const fy = this.floorY(), cxs = Math.round(GW / 2);
      ART.drawWallAndFloor(b, GW, GH, fy, false);
      ART.drawDoors(b, cxs, fy, this.open, this.t);
      const walking = this.rx < GW / 2 - 8 && this.t > 0.3;
      for (let i = this.comps.length - 1; i >= 0; i--) {
        const c = this.comps[i];
        const hopY = c.moving > 0.3 ? -Math.round(Math.abs(Math.sin(c.hop)) * 3) : 0;
        drawSprite(buddySprite(c.kind, this.open > 0.2 ? 'beg' : 'idle', this.t, c.seed), c.x, c.y + hopY, 1);
      }
      let spr = R.stand, bob = 0;
      if (walking) { const f = Math.floor(this.anim) % 4; spr = [R.walk1, R.stand, R.walk2, R.stand][f]; bob = (f % 2) ? -1 : 0; }
      else if (blinkOn(this.t)) spr = R.blink;
      drawSprite(spr, this.rx, fy + bob, 1); drawSequins(spr, this.rx, fy + bob, 1);
      drawParts(0, 0);
    },
  };

  // ============================================================
  //  ФИНАЛ 2: уютный зал, фейерверк из сердечек, письмо
  // ============================================================
  const photo = new Image();
  photo.src = 'assets/riana.jpg';
  const FW_COLS = [['#ff7aa5', '#ffd1e3'], ['#ffd56b', '#fff6c9'], ['#c7a6f5', '#efe6ff'], ['#ff9ec7', '#ffffff'], ['#9fd8ff', '#e8f6ff']];

  scenes.hall = {
    enter(opts) {
      this.t = 0; this.rockets = []; this.nextRocket = 0.4;
      this.typed = 0; this.done = false; this.letterShown = false; this.reread = !!(opts && opts.reread);
      ui.hideAll();
      setBack(() => fade(() => go('menu')));
      TG.setColors('#f8ebd8');
      TG.haptic.success();
      Sound.stopMusic(); Sound.startMusic();
      if (!this.reread) { save.completed = true; save.level = 3; persist(); }
      $('letterText').textContent = ''; $('letterText').classList.remove('done');
      $('letterActions').classList.add('hidden');
      $('letterCard').scrollTop = 0;
    },
    exit() { Sound.stopMusic(); },
    rect() {
      const top = cssToGame(inset.top);
      if (portrait) return { x: 0, y: top, w: GW, h: Math.round(GH * 0.45) - top };
      return { x: 0, y: top, w: Math.round(GW * 0.5), h: GH - top };
    },
    layout() {
      const r = this.rect();
      const floorY = Math.round(r.y + r.h * 0.9);
      const ph = Math.round(Math.min(r.h * 0.5, r.w * 0.42, 96));
      const px0 = Math.round(r.x + r.w / 2 - ph / 2);
      const py0 = Math.round(Math.max(r.y + 12, floorY - 44 - ph));
      return { r, floorY, ph, px0, py0 };
    },
    showLetter() {
      this.letterShown = true;
      ui.show('letter');
      const el = $('letter'); el.classList.remove('rise'); void el.offsetWidth; el.classList.add('rise');
    },
    finishTyping() {
      this.typed = FINAL_MESSAGE.length;
      $('letterText').textContent = FINAL_MESSAGE; $('letterText').classList.add('done');
      if (!this.done) {
        this.done = true;
        $('letterActions').classList.remove('hidden');
        TG.haptic.success();
      }
    },
    update(dt) {
      this.t += dt; updateParts(dt); updateSequins(dt, 12);
      const L = this.layout();
      if (!this.letterShown && this.t > 2.2) this.showLetter();
      // печать по буквам
      if (this.letterShown && !this.done) {
        const ch = FINAL_MESSAGE[Math.floor(this.typed)] || '';
        const slow = ch === '\n' ? 0.25 : ('.,!—'.includes(ch) ? 0.45 : 1);
        this.typed += dt * 30 * slow;
        const n = Math.floor(this.typed);
        if (n >= FINAL_MESSAGE.length) this.finishTyping();
        else {
          const el = $('letterText');
          if (el.dataset.n !== String(n)) {
            el.dataset.n = n;
            el.textContent = FINAL_MESSAGE.slice(0, n);
            const card = $('letterCard');
            if (card.scrollHeight - card.scrollTop - card.clientHeight < 80) card.scrollTop = card.scrollHeight;
          }
        }
      }
      // фейерверк из сердечек
      this.nextRocket -= dt;
      if (this.nextRocket <= 0) {
        this.nextRocket = rnd(0.45, 0.95);
        const r = L.r;
        this.rockets.push({ x: rnd(r.x + 16, r.x + r.w - 16), y: L.floorY, vy: -rnd(90, 120), ty: rnd(r.y + 14, r.y + r.h * 0.45), c: FW_COLS[Math.floor(Math.random() * FW_COLS.length)] });
      }
      for (const k of this.rockets) {
        k.y += k.vy * dt;
        if (Math.random() < 0.6) parts.push({ x: k.x, y: k.y, vx: rnd(-4, 4), vy: 10, life: 0.3, max: 0.3, c: '#fff1c2', k: 'spark', g: 0 });
        if (k.y <= k.ty) {
          k.dead = true; Sound.play('firework');
          const sc = rnd(1.1, 1.6);
          for (let i = 0; i < 36; i++) {
            const a = i / 36 * Math.PI * 2;
            const hx = 16 * Math.pow(Math.sin(a), 3), hy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
            parts.push({ x: k.x, y: k.y, vx: hx * sc * 2.2, vy: hy * sc * 2.2, life: rnd(1.0, 1.4), max: 1.4, c: k.c[i % 2], k: 'fw', g: 14 });
          }
        }
      }
      this.rockets = this.rockets.filter(k => !k.dead);
      if (Math.random() < dt * 1.5) floatHeart(rnd(L.r.x + 10, L.r.x + L.r.w - 10), L.floorY - 6, true);
    },
    render() {
      const { r, floorY, ph, px0, py0 } = this.layout();
      ART.drawWallAndFloor(b, GW, GH, floorY, true);
      ART.drawGarland(b, r.x - 4, r.x + r.w + 4, r.y + 4, Math.min(16, r.h * 0.08), this.t);
      ART.drawFrame(b, px0, py0, ph, ph);
      b.fillStyle = '#3d2235'; b.fillRect(px0, py0, ph, ph);
      if (r.w > 150) { ART.drawVase(b, Math.round(r.x + 18), floorY); ART.drawVase(b, Math.round(r.x + r.w - 18), floorY); }
      const cx = Math.round(r.x + r.w / 2);
      const rs = blinkOn(this.t) ? R.blink : R.stand;
      const bob = Math.round(Math.sin(this.t * 2) * 0.6);
      drawSprite(buddySprite('bunny', 'beg', this.t, 0.4), cx - 24, floorY + Math.round(Math.abs(Math.sin(this.t * 3)) * -1.5), 1);
      drawSprite(buddySprite('leopard', 'beg', this.t, 1.4), cx + 24, floorY + Math.round(Math.abs(Math.sin(this.t * 3 + 1)) * -1.5), -1);
      drawSprite(rs, cx, floorY + bob, 1); drawSequins(rs, cx, floorY + bob, 1);
      drawParts(0, 0);
      this.photoRect = { x: px0, y: py0, w: ph, h: ph };
    },
    overlay() {
      const pr = this.photoRect;
      if (!pr || !photo.complete || !photo.naturalWidth) return;
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      const s = Math.min(photo.naturalWidth, photo.naturalHeight);
      const sx = (photo.naturalWidth - s) / 2, sy = (photo.naturalHeight - s) * 0.25;
      ctx.drawImage(photo, sx, sy, s, s, pr.x * S, pr.y * S, pr.w * S, pr.h * S);
      // мягкий блик на стекле
      const g = ctx.createLinearGradient(pr.x * S, pr.y * S, (pr.x + pr.w) * S, (pr.y + pr.h) * S);
      g.addColorStop(0, 'rgba(255,255,255,0.16)'); g.addColorStop(0.4, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,220,180,0.08)');
      ctx.fillStyle = g; ctx.fillRect(pr.x * S, pr.y * S, pr.w * S, pr.h * S);
      ctx.restore();
    },
  };
  $('letterCard').addEventListener('click', () => { if (sceneName === 'hall' && !scenes.hall.done) scenes.hall.finishTyping(); });
  $('btnReplay').addEventListener('click', e => { e.stopPropagation(); Sound.play('click'); newGame(); });
  $('btnLetterMenu').addEventListener('click', e => { e.stopPropagation(); Sound.play('click'); fade(() => go('menu')); });

  // ---------------- пауза ----------------
  $('btnPause').addEventListener('click', e => { e.stopPropagation(); if (sceneName === 'play') play.togglePause(); });
  $('pauseResume').addEventListener('click', () => { Sound.play('click'); play.resume(); });
  $('pauseSound').addEventListener('click', () => toggleSound());
  $('pauseRespawn').addEventListener('click', () => { Sound.play('click'); play.resume(); play.respawn(false); });
  $('pauseRestart').addEventListener('click', () => { Sound.play('click'); ui.hide('pause'); fade(() => go('play', play.idx)); });
  $('pauseMenu').addEventListener('click', () => { Sound.play('click'); ui.hide('pause'); fade(() => go('menu')); });
  $('levelCard').addEventListener('click', () => { $('levelCard').classList.add('out'); setTimeout(() => ui.hide('levelCard'), 400); });
  const TEST_MODE = new URLSearchParams(location.search).has('test');
  document.addEventListener('visibilitychange', () => {
    if (TEST_MODE) return;
    if (document.hidden) { if (sceneName === 'play' && play.state === 'play' && !play.paused) play.pause(); Sound.stopMusic(); }
    else if (sceneName === 'hall') Sound.startMusic();
  });

  // ---------------- главный цикл ----------------
  let last = performance.now(), acc = 0;
  let manual = false;   // для автотеста: время идёт только через __game.tick
  const DT = 1 / 120;
  function frame(now) {
    let dt = (now - last) / 1000; last = now;
    if (dt > 0.1) dt = 0.1;
    acc += dt;
    let n = 0;
    if (manual) acc = 0;
    while (acc >= DT && n < 14) { if (scene) scene.update(DT); acc -= DT; n++; }
    if (n >= 14) acc = 0;
    if (scene) {
      b.setTransform(1, 0, 0, 1, 0, 0); b.globalAlpha = 1;
      scene.render();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(buf, 0, 0, GW * S, GH * S);
      if (scene.overlay) scene.overlay();
    }
    requestAnimationFrame(frame);
  }

  // ---------------- запрет зума/скролла/меню ----------------
  document.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('gesturestart', e => e.preventDefault());
  document.addEventListener('dblclick', e => e.preventDefault());
  document.addEventListener('touchmove', e => {
    if (e.target.closest && e.target.closest('.scrollable')) return;
    if (e.cancelable) e.preventDefault();
  }, { passive: false });

  // ---------------- старт ----------------
  async function boot() {
    TG.init('#f4c3db');
    resize();
    Input.bind($('controls'));
    const fontReady = (document.fonts && document.fonts.load)
      ? Promise.race([Promise.all([document.fonts.load('16px "Pixelify Sans"'), document.fonts.load('20px "Caveat"')]), new Promise(r => setTimeout(r, 1800))])
      : Promise.resolve();
    await Promise.all([loadSave(), fontReady]);
    $('loading').classList.add('hidden');
    refreshSoundButtons();
    const q = new URLSearchParams(location.search);
    if (q.has('level')) go('play', clamp(+q.get('level') - 1, 0, 2));
    else if (q.has('scene')) go(q.get('scene'));
    else go('menu');
    requestAnimationFrame(t => { last = t; frame(t); });
  }

  // для отладки и автотеста
  window.__game = {
    go, save, get scene() { return sceneName; }, play, scenes,
    set manual(v) { manual = !!v; },
    // прогнать игру вперёд на sec секунд (для автотеста)
    tick(sec) { const n = Math.round(sec / DT); for (let i = 0; i < n; i++) scene.update(DT); scene.render(); ctx.drawImage(buf, 0, 0, GW * S, GH * S); if (scene.overlay) scene.overlay(); },
    teleport(col, row) { const p = play.p; p.x = col * 16 + 3; p.y = (row + 1) * 16 - P.PH; p.vx = p.vy = 0; play.trail = [{ x: p.x + 5, y: p.y + P.PH, g: true }]; play.snapCam(); },
  };

  boot();
})();
