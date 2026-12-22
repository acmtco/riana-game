// ============================================================
//  Обёртка над Telegram.WebApp.
//  Каждая функция проверяется через isVersionAtLeast, всё в try/catch.
//  В обычном браузере все вызовы тихо пропускаются.
// ============================================================
const TG = (function () {
  'use strict';
  const wa = (window.Telegram && window.Telegram.WebApp) ? window.Telegram.WebApp : null;
  // Вне Telegram скрипт всё равно создаёт WebApp, но platform = "unknown".
  const inTG = !!(wa && wa.platform && wa.platform !== 'unknown');
  const root = document.documentElement;
  let backHandler = null;

  function ver(v) {
    try { return !!(inTG && typeof wa.isVersionAtLeast === 'function' && wa.isVersionAtLeast(v)); }
    catch (e) { return false; }
  }
  function safe(fn) {
    try { return fn(); } catch (e) { console.warn('[TG]', e && e.message ? e.message : e); return undefined; }
  }

  function applyInsets() {
    let s = { top: 0, bottom: 0, left: 0, right: 0 };
    let c = { top: 0, bottom: 0, left: 0, right: 0 };
    if (ver('8.0')) {
      s = Object.assign(s, wa.safeAreaInset || {});
      c = Object.assign(c, wa.contentSafeAreaInset || {});
    }
    root.style.setProperty('--tg-top', ((s.top || 0) + (c.top || 0)) + 'px');
    root.style.setProperty('--tg-bottom', ((s.bottom || 0) + (c.bottom || 0)) + 'px');
    root.style.setProperty('--tg-left', ((s.left || 0) + (c.left || 0)) + 'px');
    root.style.setProperty('--tg-right', ((s.right || 0) + (c.right || 0)) + 'px');
    window.dispatchEvent(new Event('insetschange'));
  }

  function setColors(color) {
    if (ver('6.1')) {
      safe(() => wa.setHeaderColor(color));
      safe(() => wa.setBackgroundColor(color));
    }
    if (ver('7.10')) safe(() => wa.setBottomBarColor(color));
  }

  function init(color) {
    if (!inTG) { applyInsets(); return; }
    safe(() => wa.ready());
    safe(() => wa.expand());
    setColors(color);
    // Иначе свайп вниз во время игры сворачивает приложение
    if (ver('7.7')) safe(() => wa.disableVerticalSwipes());
    if (ver('6.1')) safe(() => wa.BackButton.onClick(() => { if (backHandler) backHandler(); }));

    if (ver('8.0')) {
      // Полный экран только на телефонах: на компьютере это раздражает
      const mobile = /^(ios|android)/.test(String(wa.platform));
      if (mobile && !wa.isFullscreen) safe(() => wa.requestFullscreen());
      safe(() => wa.lockOrientation());
      ['safeAreaChanged', 'contentSafeAreaChanged', 'viewportChanged'].forEach(ev =>
        safe(() => wa.onEvent(ev, applyInsets)));
      safe(() => wa.onEvent('fullscreenChanged', () => { applyInsets(); safe(() => wa.lockOrientation()); }));
    } else {
      safe(() => wa.onEvent('viewportChanged', applyInsets));
    }
    applyInsets();
  }

  // BackButton: передай функцию, чтобы показать кнопку, или null, чтобы скрыть
  function setBack(handler) {
    backHandler = handler || null;
    if (!ver('6.1')) return;
    if (handler) safe(() => wa.BackButton.show());
    else safe(() => wa.BackButton.hide());
  }

  const haptic = {
    impact(style) { if (ver('6.1')) safe(() => wa.HapticFeedback.impactOccurred(style || 'light')); },
    select() { if (ver('6.1')) safe(() => wa.HapticFeedback.selectionChanged()); },
    success() { if (ver('6.1')) safe(() => wa.HapticFeedback.notificationOccurred('success')); },
  };

  // CloudStorage + запасной localStorage
  const storage = {
    get(key) {
      return new Promise(resolve => {
        let local = null;
        try { local = localStorage.getItem(key); } catch (e) { /* приватный режим */ }
        if (!ver('6.9')) { resolve({ cloud: null, local }); return; }
        let done = false;
        const fin = cloud => { if (done) return; done = true; resolve({ cloud, local }); };
        setTimeout(() => fin(null), 2000);
        try { wa.CloudStorage.getItem(key, (err, val) => fin(err ? null : (val || null))); }
        catch (e) { fin(null); }
      });
    },
    set(key, value) {
      try { localStorage.setItem(key, value); } catch (e) { /* ничего */ }
      if (ver('6.9')) safe(() => wa.CloudStorage.setItem(key, value, () => {}));
    },
  };

  return { inTG, init, setBack, setColors, haptic, storage, ver };
})();
