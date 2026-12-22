// ============================================================
//  Управление: мультитач-кнопки ← → прыжок + клавиатура для отладки
// ============================================================
const Input = (function () {
  'use strict';
  const state = { left: false, right: false, jump: false };
  let jumpQueued = false;
  let anyPress = false;
  const keys = { left: false, right: false, jump: false };
  const touch = { left: false, right: false, jump: false };
  let mouse = { left: false, right: false, jump: false };
  let btns = [];

  function sync() {
    const wasJump = state.jump;
    state.left = keys.left || touch.left || mouse.left;
    state.right = keys.right || touch.right || mouse.right;
    state.jump = keys.jump || touch.jump || mouse.jump;
    if (state.jump && !wasJump) jumpQueued = true;
    if (state.left || state.right || state.jump) anyPress = true;
    btns.forEach(b => b.el.classList.toggle('pressed', !!state[b.k]));
  }

  // --- клавиатура ---
  const KEYMAP = {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'jump', KeyW: 'jump', Space: 'jump', KeyZ: 'jump', KeyK: 'jump',
  };
  window.addEventListener('keydown', e => {
    const k = KEYMAP[e.code];
    if (k) { keys[k] = true; sync(); e.preventDefault(); }
  });
  window.addEventListener('keyup', e => {
    const k = KEYMAP[e.code];
    if (k) { keys[k] = false; sync(); e.preventDefault(); }
  });
  window.addEventListener('blur', () => { keys.left = keys.right = keys.jump = false; sync(); });

  // --- тач: пересчитываем нажатые кнопки по всем пальцам сразу ---
  function hit(x, y) {
    // кнопка, в которую попал палец (с запасом по краям), ← → выбираются по ближайшей
    let best = null, bestD = Infinity;
    for (const b of btns) {
      const r = b.el.getBoundingClientRect();
      const pad = r.width * 0.3;
      if (x >= r.left - pad && x <= r.right + pad && y >= r.top - pad * 1.4 && y <= r.bottom + pad) {
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const d = (x - cx) * (x - cx) + (y - cy) * (y - cy);
        if (d < bestD) { bestD = d; best = b.k; }
      }
    }
    return best;
  }
  function onTouches(e) {
    touch.left = touch.right = touch.jump = false;
    for (const t of e.touches) {
      const k = hit(t.clientX, t.clientY);
      if (k) touch[k] = true;
    }
    sync();
    if (e.cancelable) e.preventDefault();
  }

  function bind(container) {
    btns = Array.from(container.querySelectorAll('[data-k]')).map(el => ({ el, k: el.dataset.k }));
    ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach(ev =>
      container.addEventListener(ev, onTouches, { passive: false }));
    // мышь — для отладки на компьютере
    container.addEventListener('mousedown', e => {
      const k = hit(e.clientX, e.clientY);
      if (k) { mouse = { left: false, right: false, jump: false }; mouse[k] = true; sync(); }
    });
    window.addEventListener('mouseup', () => { mouse = { left: false, right: false, jump: false }; sync(); });
  }

  function reset() {
    keys.left = keys.right = keys.jump = false;
    touch.left = touch.right = touch.jump = false;
    mouse = { left: false, right: false, jump: false };
    jumpQueued = false;
    sync();
  }

  return {
    state, bind, reset,
    takeJump() { const j = jumpQueued; jumpQueued = false; return j; },
    takeAny() { const a = anyPress; anyPress = false; return a; },
    // для автотестов
    _set(k, v) { keys[k] = v; sync(); },
  };
})();
