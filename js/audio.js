// ============================================================
//  Звуки через Web Audio API — всё синтезируется, файлов нет.
// ============================================================
const Sound = (function () {
  'use strict';
  let ac = null, master = null, muted = false;
  let heartCombo = 0, heartComboT = 0;
  let musicTimer = null, musicStep = 0;

  function ensure() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ac = new AC(); } catch (e) { return null; }
      master = ac.createGain();
      master.gain.value = muted ? 0 : 0.55;
      master.connect(ac.destination);
    }
    if (ac.state === 'suspended') { try { ac.resume(); } catch (e) { /* */ } }
    return ac;
  }

  // Разблокировка звука по первому касанию (iOS)
  function unlock() { ensure(); }
  ['pointerdown', 'touchstart', 'keydown'].forEach(ev =>
    window.addEventListener(ev, unlock, { passive: true }));

  function tone(o) {
    const a = ensure(); if (!a || muted) return;
    const t0 = a.currentTime + (o.delay || 0);
    const dur = o.dur || 0.15;
    const osc = a.createOscillator();
    const g = a.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f, t0);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t0 + (o.slide || dur));
    if (o.vib) {
      const lfo = a.createOscillator(), lg = a.createGain();
      lfo.frequency.value = o.vib; lg.gain.value = o.vibDepth || 20;
      lfo.connect(lg); lg.connect(osc.frequency); lfo.start(t0); lfo.stop(t0 + dur + 0.05);
    }
    const vol = o.vol || 0.2;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + (o.attack || 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  function noise(o) {
    const a = ensure(); if (!a || muted) return;
    const t0 = a.currentTime + (o.delay || 0);
    const len = Math.floor(a.sampleRate * o.dur);
    const buffer = a.createBuffer(1, len, a.sampleRate);
    const d = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1);
    const src = a.createBufferSource(); src.buffer = buffer;
    const filt = a.createBiquadFilter(); filt.type = 'bandpass';
    filt.frequency.setValueAtTime(o.f || 800, t0);
    if (o.f2) filt.frequency.exponentialRampToValueAtTime(o.f2, t0 + o.dur);
    filt.Q.value = o.q || 1;
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(o.vol || 0.1, t0 + o.dur * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    src.connect(filt); filt.connect(g); g.connect(master);
    src.start(t0); src.stop(t0 + o.dur + 0.02);
  }

  const N = n => 440 * Math.pow(2, (n - 69) / 12); // MIDI → Гц

  const sfx = {
    heart() {
      // мягкий «блинь», каждое следующее подряд — чуть выше
      const now = performance.now() / 1000;
      heartCombo = (now - heartComboT < 0.9) ? Math.min(heartCombo + 1, 7) : 0;
      heartComboT = now;
      const scale = [0, 2, 4, 7, 9, 12, 14, 16];
      const base = 84 + scale[heartCombo];
      tone({ f: N(base), type: 'sine', dur: 0.18, vol: 0.16 });
      tone({ f: N(base + 7), type: 'sine', dur: 0.22, vol: 0.10, delay: 0.045 });
      tone({ f: N(base + 12), type: 'triangle', dur: 0.12, vol: 0.04, delay: 0.045 });
    },
    jump() { tone({ f: 520, f2: 980, type: 'triangle', dur: 0.13, vol: 0.11, slide: 0.1 }); },
    djump() {
      tone({ f: 760, f2: 1400, type: 'triangle', dur: 0.14, vol: 0.1, slide: 0.1 });
      tone({ f: N(96), type: 'sine', dur: 0.12, vol: 0.05, delay: 0.05 });
    },
    land() { tone({ f: 170, f2: 90, type: 'sine', dur: 0.07, vol: 0.06 }); },
    bounce() { tone({ f: 200, f2: 620, type: 'sine', dur: 0.3, vol: 0.16, slide: 0.22, vib: 18, vibDepth: 30 }); },
    oops() {
      tone({ f: 700, f2: 520, type: 'triangle', dur: 0.16, vol: 0.12 });
      tone({ f: 520, f2: 360, type: 'triangle', dur: 0.22, vol: 0.12, delay: 0.17 });
    },
    star() {
      [88, 91, 95, 100].forEach((n, i) => tone({ f: N(n), type: 'sine', dur: 0.3, vol: 0.1, delay: i * 0.06 }));
      tone({ f: N(112), type: 'triangle', dur: 0.4, vol: 0.04, delay: 0.24 });
    },
    rescue() {
      // короткая радостная мелодия
      const m = [[72, 0], [76, 0.12], [79, 0.24], [84, 0.36], [83, 0.54], [84, 0.66], [88, 0.8]];
      m.forEach(([n, d]) => {
        tone({ f: N(n), type: 'triangle', dur: 0.26, vol: 0.13, delay: d });
        tone({ f: N(n + 12), type: 'sine', dur: 0.2, vol: 0.04, delay: d });
      });
      [60, 64, 67].forEach(n => tone({ f: N(n), type: 'sine', dur: 1.1, vol: 0.05, delay: 0.8 }));
    },
    click() { tone({ f: 900, f2: 1200, type: 'sine', dur: 0.05, vol: 0.06 }); },
    page() { tone({ f: N(79), type: 'sine', dur: 0.12, vol: 0.07 }); tone({ f: N(84), type: 'sine', dur: 0.14, vol: 0.05, delay: 0.06 }); },
    door() {
      noise({ f: 300, f2: 1200, dur: 1.3, vol: 0.05, q: 0.7 });
      [72, 76, 79, 83, 86, 91].forEach((n, i) => tone({ f: N(n), type: 'sine', dur: 0.8, vol: 0.06, delay: 0.3 + i * 0.12 }));
    },
    pop() { tone({ f: N(91 + Math.floor(Math.random() * 8)), type: 'sine', dur: 0.12, vol: 0.05 }); },
    firework() { noise({ f: 1800, f2: 500, dur: 0.35, vol: 0.025, q: 0.6 }); },
  };

  // Мелодия-шкатулка для финала (свой простой вальс)
  const MELODY = [
    76, 0, 79, 84, 0, 83, 81, 0, 79, 77, 0, 76,
    74, 0, 77, 81, 0, 79, 77, 0, 76, 74, 0, 72,
    76, 0, 79, 84, 0, 86, 88, 0, 86, 84, 0, 81,
    79, 0, 77, 76, 0, 74, 72, 0, 0, 0, 0, 0,
  ];
  const BASS = [48, 55, 52, 50, 53, 50, 48, 55, 45, 52, 43, 48, 53, 50, 48, 43];
  function startMusic() {
    stopMusic();
    musicStep = 0;
    const beat = 0.24;
    musicTimer = setInterval(() => {
      if (muted) { musicStep++; return; }
      const n = MELODY[musicStep % MELODY.length];
      if (n) {
        tone({ f: N(n), type: 'sine', dur: 0.9, vol: 0.07 });
        tone({ f: N(n + 12), type: 'sine', dur: 0.35, vol: 0.018 });
      }
      if (musicStep % 3 === 0) {
        const bn = BASS[Math.floor(musicStep / 3) % BASS.length];
        tone({ f: N(bn), type: 'triangle', dur: 0.7, vol: 0.035 });
      }
      musicStep++;
    }, beat * 1000);
  }
  function stopMusic() { if (musicTimer) clearInterval(musicTimer); musicTimer = null; }

  function setMuted(m) {
    muted = !!m;
    if (master) master.gain.value = muted ? 0 : 0.55;
  }

  return {
    play(name) { try { if (sfx[name]) sfx[name](); } catch (e) { /* звук не критичен */ } },
    setMuted, isMuted: () => muted, startMusic, stopMusic, unlock,
  };
})();
