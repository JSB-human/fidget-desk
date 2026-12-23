(() => {
  'use strict';

  const sound = window.fidgetSound;

  // ===========================
  // Global Counter & Milestone Toast
  // ===========================
  const STORAGE_KEY = 'fidget_desk_count_v1';
  let totalTaps = parseInt(localStorage.getItem(STORAGE_KEY) || '0', 10) || 0;
  const tapCountEl = document.getElementById('tap-count');
  const toastEl = document.getElementById('toast-banner');
  let toastTimer = null;

  const MILESTONES = {
    50: '50회 달성 — 손끝이 풀리기 시작했어요',
    100: '100회 달성 — 오늘의 집중 리듬 완성',
    300: '300회 달성 — ASMR 장인의 경지',
    500: '500회 달성 — 손끝 작업실 단골',
    1000: '1,000회 달성 — 전설의 피젯 마스터'
  };

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('is-visible');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 2400);
  }

  function updateCounter(delta = 1) {
    const prev = totalTaps;
    totalTaps += delta;
    tapCountEl.textContent = totalTaps.toLocaleString('ko-KR');
    try {
      localStorage.setItem(STORAGE_KEY, String(totalTaps));
    } catch (_) {}
    Object.keys(MILESTONES).forEach((m) => {
      const n = Number(m);
      if (prev < n && totalTaps >= n) showToast(MILESTONES[m]);
    });
  }
  tapCountEl.textContent = totalTaps.toLocaleString('ko-KR');

  // Expose helper for toys-extra.js
  window.fidgetApp = {
    updateCounter,
    showToast,
    getActiveToy: () => activeToy,
    onToyChangeCallbacks: []
  };

  // ===========================
  // Topbar Controls & Mixer Sheet + Persisted Settings
  // ===========================
  const PREFS_KEY = 'fidget_desk_prefs_v3';
  let prefs = { theme: 'day', haptic: true, room: 'desk', tone: 'balanced', vol: 88 };
  try {
    const saved = JSON.parse(localStorage.getItem(PREFS_KEY) || 'null');
    if (saved) prefs = { ...prefs, ...saved };
  } catch (_) {}
  function savePrefs() {
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch (_) {}
  }

  // Global whisper-light tactile ripple on desk interactions
  const deskStage = document.getElementById('desk-stage');
  if (deskStage) {
    deskStage.addEventListener('pointerdown', (e) => {
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const dot = document.createElement('span');
      dot.className = 'touch-ripple';
      dot.style.left = `${e.clientX}px`;
      dot.style.top = `${e.clientY}px`;
      document.body.appendChild(dot);
      setTimeout(() => dot.remove(), 400);
    }, { passive: true });
  }

  const btnSound = document.getElementById('btn-sound');
  const btnHaptic = document.getElementById('btn-haptic');
  const btnTheme = document.getElementById('btn-theme');
  const btnMixer = document.getElementById('btn-mixer');
  const btnLoop = document.getElementById('btn-loop');
  const loopLabel = document.getElementById('loop-label');
  const btnBreath = document.getElementById('btn-breath');
  const waveStrip = document.getElementById('wave-strip');
  const breathCue = document.getElementById('breath-cue');
  const mixerLabel = document.getElementById('mixer-label');
  const mixerBackdrop = document.getElementById('mixer-backdrop');
  const mixerClose = document.getElementById('mixer-close');
  const volMaster = document.getElementById('vol-master');
  const ambientInputs = Array.from(document.querySelectorAll('[data-ambient]'));
  const presetBtns = Array.from(document.querySelectorAll('[data-preset]'));
  const roomBtns = Array.from(document.querySelectorAll('[data-room]'));
  const toneBtns = Array.from(document.querySelectorAll('[data-tone]'));
  const sleepBtns = Array.from(document.querySelectorAll('[data-sleep]'));
  const btnAllToys = document.getElementById('btn-all-toys');
  const drawerBackdrop = document.getElementById('drawer-backdrop');
  const drawerClose = document.getElementById('drawer-close');
  const drawerRandom = document.getElementById('drawer-random');
  const drawerStats = document.getElementById('drawer-stats');
  const toyGridPicker = document.getElementById('toy-grid-picker');
  const metaThemeColor = document.querySelector('meta[name="theme-color"]');

  // ASMR Tone EQ Selector
  toneBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      prefs.tone = btn.dataset.tone;
      savePrefs();
      sound.setToneMode(prefs.tone);
      toneBtns.forEach((b) => {
        const sel = b === btn;
        b.classList.toggle('is-selected', sel);
        b.setAttribute('aria-checked', String(sel));
      });
      sound.playKey('thock', false);
    });
  });

  // Room Acoustics Selector
  roomBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      prefs.room = btn.dataset.room;
      savePrefs();
      sound.setRoomMode(prefs.room);
      roomBtns.forEach((b) => {
        const sel = b === btn;
        b.classList.toggle('is-selected', sel);
        b.setAttribute('aria-checked', String(sel));
      });
      sound.playKalimba(523.25, false, 0);
    });
  });

  // Breathing Rhythm Guide (4s inhale / 4s exhale)
  let breathOn = false;
  let breathStart = 0;
  if (btnBreath && waveStrip && breathCue) {
    btnBreath.addEventListener('click', () => {
      breathOn = !breathOn;
      breathStart = performance.now();
      btnBreath.setAttribute('aria-pressed', String(breathOn));
      btnBreath.classList.toggle('is-selected-pill', breathOn);
      waveStrip.classList.toggle('is-breathing', breathOn);
      sound.playUiTap();
    });
  }

  // Restore saved preferences on boot
  const THEME_COLORS = { day: '#2F6F6B', night: '#14272F', moss: '#A9C48F' };
  const THEME_NAMES = { day: '낮 작업대', night: '밤 작업대', moss: '숲 작업대' };
  if (prefs.theme && THEME_COLORS[prefs.theme]) {
    document.body.setAttribute('data-theme', prefs.theme);
    btnTheme.setAttribute('aria-pressed', String(prefs.theme !== 'day'));
    if (metaThemeColor) metaThemeColor.setAttribute('content', THEME_COLORS[prefs.theme]);
  }
  // Register lightweight offline Service Worker (if supported)
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
  btnHaptic.setAttribute('aria-pressed', String(prefs.haptic));
  sound.setHaptic(prefs.haptic);
  volMaster.value = String(prefs.vol);
  sound.setMasterVolume(prefs.vol / 100);
  sound.roomMode = prefs.room;
  sound.toneMode = prefs.tone || 'balanced';
  roomBtns.forEach((b) => {
    const sel = b.dataset.room === prefs.room;
    b.classList.toggle('is-selected', sel);
    b.setAttribute('aria-checked', String(sel));
  });
  toneBtns.forEach((b) => {
    const sel = b.dataset.tone === sound.toneMode;
    b.classList.toggle('is-selected', sel);
    b.setAttribute('aria-checked', String(sel));
  });

  // Sleep Timer
  sleepBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const mins = Number(btn.dataset.sleep);
      sleepBtns.forEach((b) => b.classList.toggle('is-selected-pill', b === btn));
      sound.setSleepTimer(mins, () => {
        ambientInputs.forEach((i) => { i.value = '0'; });
        syncMixerBadge();
        showToast('취침 타이머 종료 — 배경 소리를 껐어요');
      });
      if (mins > 0) showToast(`${mins}분 뒤 배경 소리가 자동으로 꺼집니다`);
      sound.playUiTap();
    });
  });

  // Live Hairline Waveform Visualizer
  const waveCanvas = document.getElementById('wave-canvas');
  const waveCtx = waveCanvas ? waveCanvas.getContext('2d') : null;
  function renderWaveStrip() {
    if (waveCanvas && waveCtx) {
      const rect = waveCanvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.floor(rect.width * dpr);
      const targetH = Math.floor(rect.height * dpr);
      if (targetW && targetH && (waveCanvas.width !== targetW || waveCanvas.height !== targetH)) {
        waveCanvas.width = targetW;
        waveCanvas.height = targetH;
      }
      const w = waveCanvas.width;
      const h = waveCanvas.height;
      waveCtx.clearRect(0, 0, w, h);

      const data = sound.getWaveformData();
      const waveColor = getComputedStyle(document.body).getPropertyValue('--accent').trim() || '#7FB2F0';
      if (breathOn && breathCue) {
        const elapsed = ((performance.now() - breathStart) % 8000) / 8000;
        const isInhale = elapsed < 0.5;
        const prog = isInhale ? elapsed * 2 : (1 - elapsed) * 2;
        breathCue.textContent = isInhale ? '천천히 들이마시기' : '편안하게 내쉬기';
        waveCtx.fillStyle = waveColor;
        waveCtx.globalAlpha = 0.16;
        const barW = w * (0.12 + prog * 0.88);
        waveCtx.fillRect((w - barW) / 2, 0, barW, h);
        waveCtx.globalAlpha = 1;
      }
      waveCtx.beginPath();
      if (data) {
        const step = w / (data.length - 1);
        for (let i = 0; i < data.length; i++) {
          const v = (data[i] - 128) / 128;
          const x = i * step;
          const y = h / 2 + v * (h * 0.46) * 2.1;
          if (i === 0) waveCtx.moveTo(x, y);
          else waveCtx.lineTo(x, y);
        }
      } else {
        waveCtx.moveTo(0, h / 2);
        waveCtx.lineTo(w, h / 2);
      }
      waveCtx.strokeStyle = waveColor;
      waveCtx.globalAlpha = data ? 0.3 : 0.16;
      waveCtx.lineWidth = 4.0 * dpr;
      waveCtx.stroke();
      waveCtx.globalAlpha = data ? 0.95 : 0.45;
      waveCtx.lineWidth = 1.5 * dpr;
      waveCtx.stroke();
      waveCtx.globalAlpha = 1;
    }
    requestAnimationFrame(renderWaveStrip);
  }
  requestAnimationFrame(renderWaveStrip);

  function syncMixerBadge() {
    const count = sound.getActiveAmbientCount();
    btnMixer.setAttribute('aria-pressed', String(count > 0));
    mixerLabel.textContent = count > 0 ? `믹서 ${count}` : '믹서';
  }

  if (btnLoop && loopLabel) {
    btnLoop.addEventListener('click', () => {
      sound.toggleLoop((state) => {
        btnLoop.classList.toggle('is-recording', state === 'recording');
        btnLoop.classList.toggle('is-playing', state === 'playing');
        btnLoop.setAttribute('aria-pressed', String(state !== 'idle' && state !== 'unsupported'));
        if (state === 'recording') {
          loopLabel.textContent = '녹음중';
          showToast('지금 만지는 소리를 최대 6초간 녹음해요');
        } else if (state === 'playing') {
          loopLabel.textContent = '재생중';
          showToast('나만의 ASMR 루프 재생 중 — 다시 누르면 정지');
        } else if (state === 'unsupported') {
          loopLabel.textContent = '루프';
          showToast('이 브라우저에서는 루프 녹음을 지원하지 않아요');
        } else {
          loopLabel.textContent = '루프';
        }
      });
    });
  }

  btnSound.addEventListener('click', () => {
    const next = btnSound.getAttribute('aria-pressed') !== 'true';
    btnSound.setAttribute('aria-pressed', String(next));
    sound.setEnabled(next);
    if (next) sound.playUiTap();
  });

  btnHaptic.addEventListener('click', () => {
    const next = btnHaptic.getAttribute('aria-pressed') !== 'true';
    btnHaptic.setAttribute('aria-pressed', String(next));
    prefs.haptic = next;
    savePrefs();
    sound.setHaptic(next);
    if (next) sound.vibrate(14);
    sound.playUiTap();
  });

  btnTheme.addEventListener('click', () => {
    const order = ['day', 'night', 'moss'];
    const cur = document.body.getAttribute('data-theme') || 'day';
    const nextTheme = order[(order.indexOf(cur) + 1) % order.length];
    document.body.setAttribute('data-theme', nextTheme);
    btnTheme.setAttribute('aria-pressed', String(nextTheme !== 'day'));
    prefs.theme = nextTheme;
    savePrefs();
    if (metaThemeColor) {
      metaThemeColor.setAttribute('content', THEME_COLORS[nextTheme]);
    }
    showToast(THEME_NAMES[nextTheme]);
    sound.playUiTap();
    if (window.rethemeSandCanvas) window.rethemeSandCanvas();
  });

  btnMixer.addEventListener('click', () => {
    mixerBackdrop.hidden = false;
    sound.playUiTap();
  });

  mixerClose.addEventListener('click', () => {
    mixerBackdrop.hidden = true;
    sound.playUiTap();
  });

  mixerBackdrop.addEventListener('click', (e) => {
    if (e.target === mixerBackdrop) mixerBackdrop.hidden = true;
  });

  volMaster.addEventListener('input', () => {
    prefs.vol = Number(volMaster.value);
    savePrefs();
    sound.setMasterVolume(prefs.vol / 100);
  });

  ambientInputs.forEach((input) => {
    input.addEventListener('input', () => {
      sound.setAmbientLevel(input.dataset.ambient, Number(input.value) / 100);
      syncMixerBadge();
    });
  });

  const PRESETS = {
    rainy: { rain: 72, brown: 25, fire: 0, wind: 20 },
    camp: { rain: 0, brown: 20, fire: 80, wind: 25 },
    focus: { rain: 30, brown: 65, fire: 0, wind: 0 },
    mute: { rain: 0, brown: 0, fire: 0, wind: 0 }
  };

  presetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = PRESETS[btn.dataset.preset];
      if (!p) return;
      ambientInputs.forEach((input) => {
        const val = p[input.dataset.ambient] || 0;
        input.value = String(val);
        sound.setAmbientLevel(input.dataset.ambient, val / 100);
      });
      syncMixerBadge();
      sound.playUiTap();
    });
  });

  // ===========================
  // Dock Navigation (Home + 16 Toys)
  // ===========================
  const dockButtons = Array.from(document.querySelectorAll('.dock-item'));
  const toyDockButtons = dockButtons.filter((b) => b.dataset.target !== 'home');
  const panels = Array.from(document.querySelectorAll('.toy-panel'));
  let activeToy = 'home';

  function switchToy(target) {
    if (target === activeToy) return;
    activeToy = target;
    sound.stopAllContinuous();
    sound.playUiTap();
    sound.vibrate(8);

    dockButtons.forEach((btn) => {
      const isMatch = btn.dataset.target === target;
      btn.classList.toggle('is-active', isMatch);
      if (isMatch) {
        btn.setAttribute('aria-current', 'page');
        btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: btn.parentElement.scrollHeight > btn.parentElement.clientHeight + 4 ? 'center' : 'nearest' });
      } else {
        btn.removeAttribute('aria-current');
      }
    });

    panels.forEach((panel) => {
      panel.classList.toggle('is-active', panel.dataset.toy === target);
    });

    if (target === 'sand' && window.resizeSandCanvas) requestAnimationFrame(() => window.resizeSandCanvas());
    if (target === 'switches' && window.syncFaderLayout) requestAnimationFrame(() => window.syncFaderLayout());
    if (target === 'zip' && window.syncZipperLayout) requestAnimationFrame(() => window.syncZipperLayout());
    window.fidgetApp.onToyChangeCallbacks.forEach((fn) => fn(target));
  }

  dockButtons.forEach((btn) => {
    btn.addEventListener('click', () => switchToy(btn.dataset.target));
  });

  // Populate Home Hub 16-Toy Grid & All-16 Quick Drawer
  const TOY_TAGLINES = {
    bubble: '기본 · 왕뽁 · 팝잇',
    keys: '네 가지 타건 소리',
    switches: '토글 · 안전커버',
    dial: '베젤 · 금고 · 스피너',
    sand: '갈퀴 · 돌 · 파문',
    zip: '금속 지퍼 · 자석',
    pond: '비단잉어 · 빗방울',
    kalimba: '원목 · 동양 5음계',
    cradle: '크롬 진자 · 구슬 상자',
    tear: '크라프트 · 보호필름',
    abacus: '5줄 원목 알 연쇄',
    slime: '버터 · 크런치 · 젤리',
    ink: '먹물 · 금묵 · 갈필',
    dice: '원목 · 대리석 · 유리',
    musicbox: '손잡이 크랭크 연주',
    fire: '장작 · 에메랄드 불꽃'
  };

  const visitedToys = new Set();
  const homeToyGrid = document.getElementById('home-toy-grid');
  const homeVisitedBadge = document.getElementById('home-visited-badge');
  const homeRandomBtn = document.getElementById('home-random');
  const homeOpenMixerBtn = document.getElementById('home-open-mixer');

  function updateDrawerStats() {
    if (drawerStats) drawerStats.textContent = `오늘 만진 도구 ${visitedToys.size} / ${toyDockButtons.length}종`;
    if (homeVisitedBadge) homeVisitedBadge.textContent = `${visitedToys.size} / ${toyDockButtons.length} 만져 봤어요`;
  }
  updateDrawerStats();

  if (homeToyGrid) {
    toyDockButtons.forEach((dockBtn, idx) => {
      const target = dockBtn.dataset.target;
      const svg = dockBtn.querySelector('svg');
      const label = dockBtn.querySelector('span')?.textContent || target;
      const num = String(idx + 1).padStart(2, '0');
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'home-toy-card';
      card.dataset.target = target;
      card.innerHTML = `
        <span class="home-toy-icon" aria-hidden="true">${window.fidgetArt(target) || (svg ? svg.outerHTML : '')}</span>
        <span class="home-toy-meta">
          <strong>${label}</strong>
          <span>${TOY_TAGLINES[target] || ''}</span>
        </span>
      `;
      card.addEventListener('click', () => switchToy(target));
      homeToyGrid.appendChild(card);
    });
  }

  function launchRandomToy() {
    const others = toyDockButtons.map((b) => b.dataset.target).filter((t) => t !== activeToy);
    const pick = others[Math.floor(Math.random() * others.length)];
    if (pick) {
      switchToy(pick);
      if (drawerBackdrop) drawerBackdrop.hidden = true;
      sound.playKalimba(659.25, true, 0);
    }
  }

  if (homeRandomBtn) homeRandomBtn.addEventListener('click', launchRandomToy);
  if (homeOpenMixerBtn) {
    homeOpenMixerBtn.addEventListener('click', () => {
      mixerBackdrop.hidden = false;
      sound.playUiTap();
    });
  }

  if (toyGridPicker && btnAllToys && drawerBackdrop) {
    toyDockButtons.forEach((dockBtn) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'grid-toy-btn' + (dockBtn.dataset.target === activeToy ? ' is-current' : '');
      card.dataset.target = dockBtn.dataset.target;
      card.innerHTML = dockBtn.innerHTML;
      card.addEventListener('click', () => {
        switchToy(dockBtn.dataset.target);
        drawerBackdrop.hidden = true;
      });
      toyGridPicker.appendChild(card);
    });

    window.fidgetApp.onToyChangeCallbacks.push((target) => {
      if (target !== 'home') visitedToys.add(target);
      updateDrawerStats();
      Array.from(toyGridPicker.children).forEach((el) => {
        el.classList.toggle('is-current', el.dataset.target === target);
      });
      if (homeToyGrid) {
        Array.from(homeToyGrid.children).forEach((el) => {
          el.classList.toggle('is-visited', visitedToys.has(el.dataset.target));
        });
      }
    });

    if (drawerRandom) drawerRandom.addEventListener('click', launchRandomToy);

    // 1-Tap Curated Mood Rituals
    const RITUALS = {
      'rainy-pond': {
        name: '비 오는 연못 모드',
        theme: 'night', room: 'hall', tone: 'warm', toy: 'pond',
        amb: { rain: 68, brown: 18, fire: 0, wind: 22 }
      },
      'focus-keys': {
        name: '집중 타건 모드',
        theme: 'moss', room: 'desk', tone: 'tingle', toy: 'keys',
        amb: { rain: 22, brown: 55, fire: 0, wind: 0 }
      },
      'camp-fire': {
        name: '캠핑 불멍 모드',
        theme: 'night', room: 'desk', tone: 'warm', toy: 'fire',
        amb: { rain: 0, brown: 15, fire: 75, wind: 20 }
      },
      'sleep-box': {
        name: '잠들기 10분 모드',
        theme: 'night', room: 'hall', tone: 'warm', toy: 'musicbox',
        amb: { rain: 35, brown: 40, fire: 0, wind: 15 },
        sleep: 10, breath: true, autoMusicBox: true
      }
    };

    document.querySelectorAll('[data-ritual]').forEach((chip) => {
      chip.addEventListener('click', () => {
        const r = RITUALS[chip.dataset.ritual];
        if (!r) return;
        // Apply theme
        document.body.setAttribute('data-theme', r.theme);
        btnTheme.setAttribute('aria-pressed', String(r.theme !== 'day'));
        prefs.theme = r.theme;
        if (metaThemeColor) metaThemeColor.setAttribute('content', THEME_COLORS[r.theme]);
        // Apply acoustics & EQ
        prefs.room = r.room;
        prefs.tone = r.tone;
        savePrefs();
        sound.setRoomMode(r.room);
        sound.setToneMode(r.tone);
        roomBtns.forEach((b) => { const s = b.dataset.room === r.room; b.classList.toggle('is-selected', s); b.setAttribute('aria-checked', String(s)); });
        toneBtns.forEach((b) => { const s = b.dataset.tone === r.tone; b.classList.toggle('is-selected', s); b.setAttribute('aria-checked', String(s)); });
        // Apply ambient mix
        ambientInputs.forEach((input) => {
          const val = r.amb[input.dataset.ambient] || 0;
          input.value = String(val);
          sound.setAmbientLevel(input.dataset.ambient, val / 100);
        });
        syncMixerBadge();
        // Optional sleep & breathing & auto musicbox
        if (r.sleep) {
          sleepBtns.forEach((b) => b.classList.toggle('is-selected-pill', Number(b.dataset.sleep) === r.sleep));
          sound.setSleepTimer(r.sleep, () => {
            ambientInputs.forEach((i) => { i.value = '0'; });
            syncMixerBadge();
          });
        }
        if (r.breath && !breathOn && btnBreath) btnBreath.click();
        switchToy(r.toy);
        if (r.autoMusicBox) {
          const mbAuto = document.getElementById('mb-auto');
          if (mbAuto && mbAuto.getAttribute('aria-pressed') !== 'true') mbAuto.click();
        }
        drawerBackdrop.hidden = true;
        showToast(r.name);
      });
    });

    // Mobile Shake-to-Interact (Rolls dice, resets abacus, or shakes marbles)
    let lastShakeTime = 0;
    window.addEventListener('devicemotion', (e) => {
      const acc = e.accelerationIncludingGravity;
      if (!acc) return;
      const mag = Math.hypot(acc.x || 0, acc.y || 0, acc.z || 0);
      const now = performance.now();
      if (mag > 24 && now - lastShakeTime > 900) {
        lastShakeTime = now;
        if (activeToy === 'dice') {
          const btn = document.getElementById('dice-roll');
          if (btn) btn.click();
        } else if (activeToy === 'abacus') {
          const btn = document.getElementById('abacus-reset');
          if (btn) btn.click();
        } else if (activeToy === 'cradle') {
          const btn = document.getElementById('cradle-kick');
          if (btn) btn.click();
        }
      }
    });

    // Desktop '[' and ']' quick tool cycling
    window.addEventListener('keydown', (e) => {
      if (e.key === '[' || e.key === ']') {
        const order = dockButtons.map((b) => b.dataset.target);
        const curIdx = order.indexOf(activeToy);
        const nextIdx = (curIdx + (e.key === ']' ? 1 : -1) + order.length) % order.length;
        switchToy(order[nextIdx]);
      }
    });

    btnAllToys.addEventListener('click', () => {
      drawerBackdrop.hidden = false;
      sound.playUiTap();
    });
    drawerClose.addEventListener('click', () => {
      drawerBackdrop.hidden = true;
      sound.playUiTap();
    });
    drawerBackdrop.addEventListener('click', (e) => {
      if (e.target === drawerBackdrop) drawerBackdrop.hidden = true;
    });
  }

  // ===========================
  // 1. INFINITE BUBBLE WRAP + GIANT + SILICONE POP-IT
  // ===========================
  const bubbleGrid = document.getElementById('bubble-grid');
  const bubbleLeftEl = document.getElementById('bubble-left');
  const bubbleTotalEl = document.getElementById('bubble-total');
  const bubbleSheetsEl = document.getElementById('bubble-sheets');
  const bubbleAutoBtn = document.getElementById('bubble-auto');
  const bubbleResetBtn = document.getElementById('bubble-reset');
  const bubbleModeBtns = Array.from(document.querySelectorAll('[data-bubble-mode]'));

  const POPIT_ROWS = ['#D95D39', '#D69A3A', '#5D8E6B', '#4B7D96', '#8A6799'];
  let bubbleMode = 'normal'; // 'normal' | 'giant' | 'popit'
  let bubbleTotal = 30;
  let bubbleAutoRefill = true;
  let sheetCount = 1;
  let bubblesLeft = 30;
  let isBubbleDragging = false;
  const bubbleTimers = new WeakMap();

  function buildBubbles() {
    bubbleGrid.innerHTML = '';
    bubbleGrid.className = 'bubble-tray' + (bubbleMode === 'giant' ? ' mode-giant' : bubbleMode === 'popit' ? ' mode-popit' : '');
    bubbleTotal = bubbleMode === 'giant' ? 12 : bubbleMode === 'popit' ? 20 : 30;
    bubbleTotalEl.textContent = String(bubbleTotal);

    for (let i = 0; i < bubbleTotal; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'bubble';
      btn.setAttribute('aria-label', `공기방울 ${i + 1}`);
      if (bubbleMode === 'popit') {
        const row = Math.floor(i / 4);
        btn.style.setProperty('--pop-color', POPIT_ROWS[row % POPIT_ROWS.length]);
      }
      bubbleGrid.appendChild(btn);
    }
    bubblesLeft = bubbleTotal;
    bubbleLeftEl.textContent = String(bubblesLeft);
  }

  function popBubble(el) {
    if (!el || !el.classList.contains('bubble')) return;
    const rect = el.getBoundingClientRect();
    const pan = ((rect.left + rect.width / 2) / window.innerWidth - 0.5) * 1.2;
    if (bubbleMode === 'popit') {
      // Pop-It toggles both ways if clicked, or pops inward when dragging
      const wasPopped = el.classList.contains('is-popped');
      if (isBubbleDragging && wasPopped) return;
      el.classList.toggle('is-popped', !wasPopped);
      sound.playBubblePop('popit', pan);
      updateCounter(1);
      bubblesLeft = bubbleTotal - bubbleGrid.querySelectorAll('.bubble.is-popped').length;
      bubbleLeftEl.textContent = String(bubblesLeft);
      if (bubblesLeft === 0) {
        setTimeout(() => {
          sound.playSheetCrinkle();
          Array.from(bubbleGrid.children).forEach((c) => c.classList.remove('is-popped'));
          bubblesLeft = bubbleTotal;
          bubbleLeftEl.textContent = String(bubblesLeft);
        }, 380);
      }
      return;
    }

    if (el.classList.contains('is-popped')) return;
    el.classList.add('is-popping');
    setTimeout(() => {
      el.classList.remove('is-popping');
      el.classList.add('is-popped');
    }, 55);

    sound.playBubblePop(bubbleMode, pan);
    updateCounter(1);
    bubblesLeft = Math.max(0, bubblesLeft - 1);
    bubbleLeftEl.textContent = String(bubblesLeft);

    if (bubbleAutoRefill) {
      const prevTimer = bubbleTimers.get(el);
      if (prevTimer) clearTimeout(prevTimer);
      const timer = setTimeout(() => {
        if (el.classList.contains('is-popped')) {
          el.classList.remove('is-popped');
          bubblesLeft = Math.min(bubbleTotal, bubblesLeft + 1);
          bubbleLeftEl.textContent = String(bubblesLeft);
        }
      }, 1700);
      bubbleTimers.set(el, timer);
    } else if (bubblesLeft === 0) {
      setTimeout(() => resetBubbleSheet(), 400);
    }
  }

  function resetBubbleSheet() {
    sound.playSheetCrinkle();
    sheetCount += 1;
    bubbleSheetsEl.textContent = String(sheetCount);
    Array.from(bubbleGrid.children).forEach((el) => {
      const prevTimer = bubbleTimers.get(el);
      if (prevTimer) clearTimeout(prevTimer);
      el.classList.remove('is-popped', 'is-popping');
    });
    bubblesLeft = bubbleTotal;
    bubbleLeftEl.textContent = String(bubblesLeft);
  }

  bubbleGrid.addEventListener('pointerdown', (e) => {
    const target = e.target.closest('.bubble');
    isBubbleDragging = false;
    if (target) popBubble(target);
    isBubbleDragging = true;
  });

  bubbleGrid.addEventListener('pointermove', (e) => {
    if (!isBubbleDragging) return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    if (el && el.classList.contains('bubble')) popBubble(el);
  });

  window.addEventListener('pointerup', () => { isBubbleDragging = false; });

  bubbleAutoBtn.addEventListener('click', () => {
    bubbleAutoRefill = !bubbleAutoRefill;
    bubbleAutoBtn.setAttribute('aria-pressed', String(bubbleAutoRefill));
    sound.playUiTap();
  });

  bubbleResetBtn.addEventListener('click', resetBubbleSheet);

  bubbleModeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      bubbleMode = btn.dataset.bubbleMode;
      bubbleModeBtns.forEach((b) => {
        const sel = b === btn;
        b.classList.toggle('is-selected', sel);
        b.setAttribute('aria-checked', String(sel));
      });
      buildBubbles();
      sound.playSheetCrinkle();
    });
  });

  buildBubbles();

  // ===========================
  // 2. MECHANICAL KEYCAPS + SPACEBAR + MELODY
  // ===========================
  const macropadGrid = document.getElementById('macropad-grid');
  const spacebarBtn = document.getElementById('keycap-space');
  const switchDescEl = document.getElementById('switch-desc');
  const keysCpsEl = document.getElementById('keys-cps');
  const keysMelodyBtn = document.getElementById('keys-melody');
  const switchSegBtns = Array.from(document.querySelectorAll('[data-switch]'));

  const SWITCH_INFO = {
    thock: '도각도각 묵직한 크리미 조약돌 사운드',
    blue: '찰칵찰칵 경쾌한 청축 클릭 사운드',
    red: '서걱서걱 부드럽고 매끄러운 리니어 타건감',
    brown: '톡 걸리는 은은한 구분감의 저소음 갈축'
  };

  // Pentatonic scale frequencies for Melody mode
  const KEYS = [
    { code: 'KeyQ', label: 'Q', sub: '도', hz: 261.63 },
    { code: 'KeyW', label: 'W', sub: '레', hz: 293.66 },
    { code: 'KeyE', label: 'E', sub: '미', hz: 329.63 },
    { code: 'KeyA', label: 'A', sub: '솔', hz: 392.00 },
    { code: 'KeyS', label: 'S', sub: '라', hz: 440.00, accent: true },
    { code: 'KeyD', label: 'D', sub: '도+', hz: 523.25 },
    { code: 'KeyZ', label: 'Z', sub: '레+', hz: 587.33 },
    { code: 'KeyX', label: 'X', sub: '미+', hz: 659.25 },
    { code: 'KeyC', label: 'C', sub: '솔+', hz: 783.99 }
  ];

  let currentSwitch = 'thock';
  let melodyMode = false;
  const keyTimestamps = [];
  const keyElementsByCode = new Map();

  function recordKeyHit() {
    const now = performance.now();
    keyTimestamps.push(now);
    while (keyTimestamps.length && now - keyTimestamps[0] > 1000) keyTimestamps.shift();
    keysCpsEl.textContent = `${keyTimestamps.length} 타/초`;
  }

  const macropadBezel = document.querySelector('.macropad-bezel');
  let bezelGlowTimer = null;
  function pulseBezel() {
    if (!macropadBezel) return;
    macropadBezel.classList.add('is-glowing');
    if (bezelGlowTimer) clearTimeout(bezelGlowTimer);
    bezelGlowTimer = setTimeout(() => macropadBezel.classList.remove('is-glowing'), 150);
  }

  KEYS.forEach((k, idx) => {
    const colPan = ((idx % 3) - 1) * 0.38;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'keycap' + (k.accent ? ' is-accent' : '');
    btn.setAttribute('aria-label', `키캡 ${k.label}`);
    btn.innerHTML = `<span class="keycap-top"><span>${k.label}</span><span class="keycap-sub">${k.sub}</span></span>`;
    keyElementsByCode.set(k.code, { btn, hz: k.hz, pan: colPan });

    const pressDown = () => {
      if (btn.classList.contains('is-down')) return;
      btn.classList.add('is-down');
      pulseBezel();
      sound.playKey(currentSwitch, false, { pitchHz: melodyMode ? k.hz : null, pan: colPan });
      updateCounter(1);
      recordKeyHit();
    };
    const releaseUp = () => {
      if (!btn.classList.contains('is-down')) return;
      btn.classList.remove('is-down');
      sound.playKey(currentSwitch, true, { pan: colPan });
    };

    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      btn.setPointerCapture(e.pointerId);
      pressDown();
    });
    btn.addEventListener('pointerup', releaseUp);
    btn.addEventListener('pointercancel', releaseUp);
    macropadGrid.appendChild(btn);
  });

  // Spacebar
  const spaceDown = () => {
    if (spacebarBtn.classList.contains('is-down')) return;
    spacebarBtn.classList.add('is-down');
    sound.playKey(currentSwitch, false, { isSpace: true, pitchHz: melodyMode ? 196.0 : null });
    updateCounter(1);
    recordKeyHit();
  };
  const spaceUp = () => {
    if (!spacebarBtn.classList.contains('is-down')) return;
    spacebarBtn.classList.remove('is-down');
    sound.playKey(currentSwitch, true, { isSpace: true });
  };
  spacebarBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    spacebarBtn.setPointerCapture(e.pointerId);
    spaceDown();
  });
  spacebarBtn.addEventListener('pointerup', spaceUp);
  spacebarBtn.addEventListener('pointercancel', spaceUp);

  keysMelodyBtn.addEventListener('click', () => {
    melodyMode = !melodyMode;
    keysMelodyBtn.setAttribute('aria-pressed', String(melodyMode));
    sound.playKey(currentSwitch, false, { pitchHz: melodyMode ? 523.25 : null });
  });

  switchSegBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      currentSwitch = btn.dataset.switch;
      switchSegBtns.forEach((b) => {
        const sel = b === btn;
        b.classList.toggle('is-selected', sel);
        b.setAttribute('aria-checked', String(sel));
      });
      switchDescEl.textContent = SWITCH_INFO[currentSwitch];
      sound.playKey(currentSwitch, false);
    });
  });

  window.addEventListener('keydown', (e) => {
    if (activeToy !== 'keys' || e.repeat) return;
    if (e.code === 'Space') { e.preventDefault(); spaceDown(); return; }
    const entry = keyElementsByCode.get(e.code);
    if (entry && !entry.btn.classList.contains('is-down')) {
      entry.btn.classList.add('is-down');
      sound.playKey(currentSwitch, false, { pitchHz: melodyMode ? entry.hz : null });
      updateCounter(1);
      recordKeyHit();
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space') { spaceUp(); return; }
    const entry = keyElementsByCode.get(e.code);
    if (entry && entry.btn.classList.contains('is-down')) {
      entry.btn.classList.remove('is-down');
      sound.playKey(currentSwitch, true);
    }
  });

  // ===========================
  // 3. SWITCHBOARD + SAFETY GUARD + VU METER
  // ===========================
  const sbToggles = document.getElementById('sb-toggles');
  const vuBars = Array.from(document.querySelectorAll('#vu-bars span'));
  const guardHousing = document.getElementById('guard-housing');
  const guardCover = document.getElementById('guard-cover');
  const guardSwitch = document.getElementById('guard-switch');
  const rocker1 = document.getElementById('rocker-1');
  const latchBtn = document.getElementById('latch-1');
  const toggleUnits = [];
  let faderStep = 3;

  function updateVuMeter() {
    let power = 0;
    toggleUnits.forEach(({ unit }) => { if (unit.classList.contains('is-on')) power += 1; });
    if (rocker1.getAttribute('aria-pressed') === 'true') power += 1;
    if (latchBtn.getAttribute('aria-pressed') === 'true') power += 1;
    if (guardSwitch.getAttribute('aria-pressed') === 'true') power += 2;
    power += Math.round(faderStep / 3);
    const litCount = Math.min(10, power);
    vuBars.forEach((bar, i) => {
      bar.className = '';
      if (i < litCount) {
        bar.className = i >= 8 ? 'lit-hot' : i >= 6 ? 'lit-warn' : 'lit';
      }
    });
  }

  for (let i = 0; i < 4; i++) {
    const unit = document.createElement('div');
    unit.className = 'toggle-unit' + (i === 1 ? ' is-on' : '');
    unit.innerHTML = `
      <span class="toggle-led" aria-hidden="true"></span>
      <button type="button" class="metal-toggle" aria-pressed="${i === 1 ? 'true' : 'false'}" aria-label="금속 토글 ${i + 1}">
        <span class="toggle-nut"><span class="toggle-bat"></span></span>
      </button>
      <span class="sb-caption">CH ${i + 1}</span>
    `;
    const btn = unit.querySelector('.metal-toggle');
    btn.addEventListener('click', () => {
      const next = !unit.classList.contains('is-on');
      unit.classList.toggle('is-on', next);
      btn.setAttribute('aria-pressed', String(next));
      sound.playToggle(next, (i - 1.5) * 0.28);
      updateCounter(1);
      updateVuMeter();
    });
    toggleUnits.push({ unit, btn });
    sbToggles.appendChild(unit);
  }

  rocker1.addEventListener('click', () => {
    const next = rocker1.getAttribute('aria-pressed') !== 'true';
    rocker1.setAttribute('aria-pressed', String(next));
    sound.playRocker(next);
    updateCounter(1);
    updateVuMeter();
  });

  latchBtn.addEventListener('click', () => {
    const next = latchBtn.getAttribute('aria-pressed') !== 'true';
    latchBtn.setAttribute('aria-pressed', String(next));
    sound.playRocker(next);
    updateCounter(1);
    updateVuMeter();
  });

  guardCover.addEventListener('click', () => {
    guardHousing.classList.add('is-open');
    guardCover.setAttribute('aria-expanded', 'true');
    sound.playGuardFlip(true);
    updateCounter(1);
  });

  guardSwitch.addEventListener('click', () => {
    const next = guardSwitch.getAttribute('aria-pressed') !== 'true';
    guardSwitch.setAttribute('aria-pressed', String(next));
    sound.playToggle(next);
    updateCounter(1);
    updateVuMeter();
    if (!next) {
      setTimeout(() => {
        guardHousing.classList.remove('is-open');
        guardCover.setAttribute('aria-expanded', 'false');
        sound.playGuardFlip(false);
      }, 280);
    }
  });

  document.getElementById('switches-all-off').addEventListener('click', () => {
    toggleUnits.forEach(({ unit, btn }, idx) => {
      if (unit.classList.contains('is-on')) {
        setTimeout(() => {
          unit.classList.remove('is-on');
          btn.setAttribute('aria-pressed', 'false');
          sound.playToggle(false);
          updateVuMeter();
        }, idx * 45);
      }
    });
    rocker1.setAttribute('aria-pressed', 'false');
    latchBtn.setAttribute('aria-pressed', 'false');
    guardSwitch.setAttribute('aria-pressed', 'false');
    guardHousing.classList.remove('is-open');
    guardCover.setAttribute('aria-expanded', 'false');
    sound.playRocker(false);
    updateCounter(1);
    updateVuMeter();
  });

  // Detent Fader
  const faderTrack = document.getElementById('fader-track');
  const faderThumb = document.getElementById('fader-thumb');
  const faderVal = document.getElementById('fader-val');
  const FADER_MAX = 6;
  let faderDragging = false;

  function renderFader() {
    const rect = faderTrack.getBoundingClientRect();
    const usable = Math.max(0, rect.width - 56);
    faderThumb.style.transform = `translateX(${(faderStep / FADER_MAX) * usable}px)`;
    faderVal.textContent = `${faderStep} / ${FADER_MAX}`;
    faderTrack.setAttribute('aria-valuenow', String(faderStep));
    updateVuMeter();
  }
  window.syncFaderLayout = renderFader;

  function updateFaderFromPointer(clientX) {
    const rect = faderTrack.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left - 28) / Math.max(1, rect.width - 56)));
    const nextStep = Math.round(ratio * FADER_MAX);
    if (nextStep !== faderStep) {
      faderStep = nextStep;
      renderFader();
      sound.playDetent(faderStep, FADER_MAX);
      updateCounter(1);
    }
  }

  faderTrack.addEventListener('pointerdown', (e) => {
    faderDragging = true;
    faderTrack.setPointerCapture(e.pointerId);
    updateFaderFromPointer(e.clientX);
  });
  faderTrack.addEventListener('pointermove', (e) => { if (faderDragging) updateFaderFromPointer(e.clientX); });
  faderTrack.addEventListener('pointerup', () => { faderDragging = false; });
  faderTrack.addEventListener('pointercancel', () => { faderDragging = false; });
  updateVuMeter();

  // ===========================
  // 4. RATCHET DIAL + FREE SPINNER
  // ===========================
  const dialRing = document.getElementById('dial-ring');
  const dialTicks = document.getElementById('dial-ticks');
  const dialKnob = document.getElementById('dial-knob');
  const dialNumber = document.getElementById('dial-number');
  const dialSub = document.getElementById('dial-sub');
  const dialFlickBtn = document.getElementById('dial-flick');
  const dialSegBtns = Array.from(document.querySelectorAll('[data-dial]'));

  const DIAL_STEPS = 24;
  const STEP_DEG = 360 / DIAL_STEPS;
  let dialMaterial = 'watch';
  let dialAngle = 0;
  let lastDialTickIndex = 0;
  let totalDialTicks = 0;
  let dialVelocity = 0;
  let dialDragging = false;
  let prevPointerAngle = 0;
  let dialAnimId = null;

  for (let i = 0; i < DIAL_STEPS; i++) {
    const tick = document.createElement('span');
    tick.className = 'dial-tick' + (i % 6 === 0 ? ' major' : '');
    tick.style.transform = `rotate(${i * STEP_DEG}deg)`;
    dialTicks.appendChild(tick);
  }

  const DIAL_SUBS = {
    watch: '24단계 정밀 시계 베젤 래칫',
    safe: '묵직하게 걸리는 금고 다이얼',
    wood: '따뜻하고 부드러운 원목 톱니',
    spinner: '마찰 적은 고속 베어링 피젯 스피너'
  };

  function updateDialSub() {
    const turns = Math.floor(totalDialTicks / DIAL_STEPS);
    dialSub.innerHTML = `${DIAL_SUBS[dialMaterial]} · 누적 <strong>${turns}</strong>바퀴`;
  }

  dialSegBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      dialMaterial = btn.dataset.dial;
      dialSegBtns.forEach((b) => {
        const sel = b === btn;
        b.classList.toggle('is-selected', sel);
        b.setAttribute('aria-checked', String(sel));
      });
      updateDialSub();
      sound.playDialTick(dialMaterial, 1);
    });
  });

  function applyDialAngle(angle, speed = 1) {
    dialAngle = angle;
    dialKnob.style.transform = `rotate(${dialAngle}deg)`;
    const tickIndex = Math.round(dialAngle / STEP_DEG);
    if (tickIndex !== lastDialTickIndex) {
      totalDialTicks += Math.abs(tickIndex - lastDialTickIndex);
      lastDialTickIndex = tickIndex;
      const displayVal = ((tickIndex % DIAL_STEPS) + DIAL_STEPS) % DIAL_STEPS;
      dialNumber.textContent = String(displayVal).padStart(2, '0');
      dialKnob.setAttribute('aria-valuenow', String(displayVal));
      sound.playDialTick(dialMaterial, speed);
      updateCounter(1);
      updateDialSub();
    }
  }

  function getPointerAngle(e) {
    const rect = dialRing.getBoundingClientRect();
    return Math.atan2(e.clientY - (rect.top + rect.height / 2), e.clientX - (rect.left + rect.width / 2)) * (180 / Math.PI);
  }

  function stepDialInertia() {
    if (dialDragging) return;
    const friction = dialMaterial === 'spinner' ? 0.982 : 0.935;
    if (Math.abs(dialVelocity) < 0.25) {
      if (dialMaterial === 'spinner') { dialAnimId = null; return; }
      const snapped = Math.round(dialAngle / STEP_DEG) * STEP_DEG;
      dialAngle += (snapped - dialAngle) * 0.3;
      dialKnob.style.transform = `rotate(${dialAngle}deg)`;
      if (Math.abs(snapped - dialAngle) > 0.2) {
        dialAnimId = requestAnimationFrame(stepDialInertia);
      } else {
        dialAngle = snapped;
        dialKnob.style.transform = `rotate(${dialAngle}deg)`;
        dialAnimId = null;
      }
      return;
    }
    dialVelocity *= friction;
    applyDialAngle(dialAngle + dialVelocity, Math.min(2, Math.abs(dialVelocity) / 8));
    dialAnimId = requestAnimationFrame(stepDialInertia);
  }

  dialFlickBtn.addEventListener('click', () => {
    dialVelocity = (dialMaterial === 'spinner' ? 28 : 16) + Math.random() * 10;
    if (dialAnimId) cancelAnimationFrame(dialAnimId);
    dialAnimId = requestAnimationFrame(stepDialInertia);
  });

  dialRing.addEventListener('pointerdown', (e) => {
    dialDragging = true;
    dialVelocity = 0;
    if (dialAnimId) cancelAnimationFrame(dialAnimId);
    dialRing.setPointerCapture(e.pointerId);
    prevPointerAngle = getPointerAngle(e);
  });

  dialRing.addEventListener('pointermove', (e) => {
    if (!dialDragging) return;
    const current = getPointerAngle(e);
    let delta = current - prevPointerAngle;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    prevPointerAngle = current;
    dialVelocity = delta;
    applyDialAngle(dialAngle + delta, Math.min(2, Math.abs(delta) / 6));
  });

  function endDialDrag() {
    if (!dialDragging) return;
    dialDragging = false;
    dialAnimId = requestAnimationFrame(stepDialInertia);
  }
  dialRing.addEventListener('pointerup', endDialDrag);
  dialRing.addEventListener('pointercancel', endDialDrag);

  dialKnob.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); applyDialAngle(dialAngle + STEP_DEG, 1); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); applyDialAngle(dialAngle - STEP_DEG, 1); }
  });

  // ===========================
  // 5. ZEN SAND TRAY (Multi-palette + Ripple Stamp)
  // ===========================
  const sandFrame = document.getElementById('sand-frame');
  const sandCanvas = document.getElementById('sand-canvas');
  const sandCtx = sandCanvas.getContext('2d');
  const sandLayer = document.createElement('canvas');
  const sandLayerCtx = sandLayer.getContext('2d');
  const sandToolBtns = Array.from(document.querySelectorAll('[data-sand-tool]'));
  const sandClearBtn = document.getElementById('sand-clear');
  const sandPaletteBtn = document.getElementById('sand-palette');

  const SAND_PALETTES = [
    { name: '백사장', base: '#DFD3BC', light: '#F3ECDD', dark: '#B5A58B' },
    { name: '흑요석', base: '#343230', light: '#4B4845', dark: '#1D1B19' },
    { name: '벚꽃모래', base: '#E4CFD0', light: '#F7E9EA', dark: '#B89A9D' }
  ];
  let sandPaletteIdx = 0;
  let sandTool = 'rake';
  let sandDrawing = false;
  let draggedStoneIdx = -1;
  let lastSandPt = null;
  let sandStones = [];

  function getSandColors() {
    if (sandPaletteIdx === 0 && document.body.getAttribute('data-theme') === 'night') {
      return SAND_PALETTES[1];
    }
    return SAND_PALETTES[sandPaletteIdx];
  }

  function compositeSand() {
    if (!sandCanvas.width || !sandCanvas.height) return;
    sandCtx.clearRect(0, 0, sandCanvas.width, sandCanvas.height);
    sandCtx.drawImage(sandLayer, 0, 0);
    sandStones.forEach(drawStone);
  }

  function fillFreshSand() {
    const w = sandCanvas.width;
    const h = sandCanvas.height;
    if (!w || !h) return;
    sandLayer.width = w;
    sandLayer.height = h;
    const colors = getSandColors();
    sandLayerCtx.fillStyle = colors.base;
    sandLayerCtx.fillRect(0, 0, w, h);

    const count = Math.floor((w * h) / 38);
    for (let i = 0; i < count; i++) {
      const m = i % 11;
      sandLayerCtx.fillStyle = m === 0 ? 'rgba(255,255,248,0.34)' : i % 2 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(20,15,10,0.09)';
      sandLayerCtx.fillRect(Math.random() * w, Math.random() * h, m === 0 ? 1.8 : 1.4, m === 0 ? 1.8 : 1.4);
    }
    compositeSand();
  }

  function drawStone(st) {
    sandCtx.save();
    sandCtx.translate(st.x, st.y);
    sandCtx.rotate(st.rot);
    sandCtx.beginPath();
    sandCtx.ellipse(3, 5, st.rx, st.ry, 0, 0, Math.PI * 2);
    sandCtx.fillStyle = 'rgba(20, 16, 12, 0.28)';
    sandCtx.fill();

    const grad = sandCtx.createRadialGradient(-st.rx * 0.3, -st.ry * 0.3, 2, 0, 0, Math.max(st.rx, st.ry));
    grad.addColorStop(0, '#8C8780');
    grad.addColorStop(0.6, '#57534E');
    grad.addColorStop(1, '#33302C');
    sandCtx.beginPath();
    sandCtx.ellipse(0, 0, st.rx, st.ry, 0, 0, Math.PI * 2);
    sandCtx.fillStyle = grad;
    sandCtx.fill();
    sandCtx.restore();
  }

  function stampConcentricRipple(cx, cy) {
    const colors = getSandColors();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    [18, 36, 54].forEach((r) => {
      sandLayerCtx.beginPath();
      sandLayerCtx.arc(cx - 1.5 * dpr, cy - 1.5 * dpr, r * dpr, 0, Math.PI * 2);
      sandLayerCtx.strokeStyle = colors.light;
      sandLayerCtx.lineWidth = 5 * dpr;
      sandLayerCtx.stroke();

      sandLayerCtx.beginPath();
      sandLayerCtx.arc(cx + 1.5 * dpr, cy + 1.5 * dpr, r * dpr, 0, Math.PI * 2);
      sandLayerCtx.strokeStyle = colors.dark;
      sandLayerCtx.lineWidth = 4 * dpr;
      sandLayerCtx.stroke();
    });
    compositeSand();
  }

  function resizeSandCanvas() {
    const rect = sandFrame.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    sandCanvas.width = Math.floor(rect.width * dpr);
    sandCanvas.height = Math.floor(rect.height * dpr);
    sandCtx.setTransform(1, 0, 0, 1, 0, 0);
    if (sandStones.length === 0) {
      sandStones = [
        { x: sandCanvas.width * 0.3, y: sandCanvas.height * 0.35, rx: 18 * dpr, ry: 14 * dpr, rot: -0.3 },
        { x: sandCanvas.width * 0.72, y: sandCanvas.height * 0.65, rx: 22 * dpr, ry: 16 * dpr, rot: 0.4 }
      ];
    }
    fillFreshSand();
  }
  window.resizeSandCanvas = resizeSandCanvas;
  window.rethemeSandCanvas = fillFreshSand;

  function drawSandGroove(p1, p2) {
    const colors = getSandColors();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) return;
    const nx = -dy / dist;
    const ny = dx / dist;
    const offsets = sandTool === 'rake' ? [-14 * dpr, 0, 14 * dpr] : [0];
    const width = sandTool === 'rake' ? 6 * dpr : 16 * dpr;

    sandLayerCtx.lineCap = 'round';
    sandLayerCtx.lineJoin = 'round';
    offsets.forEach((off) => {
      const ox = nx * off;
      const oy = ny * off;
      sandLayerCtx.beginPath();
      sandLayerCtx.moveTo(p1.x + ox - 2 * dpr, p1.y + oy - 2 * dpr);
      sandLayerCtx.lineTo(p2.x + ox - 2 * dpr, p2.y + oy - 2 * dpr);
      sandLayerCtx.strokeStyle = colors.light;
      sandLayerCtx.lineWidth = width + 3 * dpr;
      sandLayerCtx.stroke();

      sandLayerCtx.beginPath();
      sandLayerCtx.moveTo(p1.x + ox + 1.5 * dpr, p1.y + oy + 1.5 * dpr);
      sandLayerCtx.lineTo(p2.x + ox + 1.5 * dpr, p2.y + oy + 1.5 * dpr);
      sandLayerCtx.strokeStyle = colors.dark;
      sandLayerCtx.lineWidth = width;
      sandLayerCtx.stroke();

      sandLayerCtx.beginPath();
      sandLayerCtx.moveTo(p1.x + ox, p1.y + oy);
      sandLayerCtx.lineTo(p2.x + ox, p2.y + oy);
      sandLayerCtx.strokeStyle = colors.base;
      sandLayerCtx.lineWidth = width * 0.55;
      sandLayerCtx.stroke();
    });
    compositeSand();
  }

  function getSandCoords(e) {
    const rect = sandCanvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (sandCanvas.width / rect.width),
      y: (e.clientY - rect.top) * (sandCanvas.height / rect.height)
    };
  }

  sandCanvas.addEventListener('pointerdown', (e) => {
    const pt = getSandCoords(e);
    // Check if user grabbed an existing stone to drag it across the sand
    const hitIdx = sandStones.findIndex((st) => Math.hypot(pt.x - st.x, pt.y - st.y) < Math.max(st.rx, st.ry) * 1.25);
    if (hitIdx !== -1) {
      draggedStoneIdx = hitIdx;
      sandCanvas.setPointerCapture(e.pointerId);
      lastSandPt = pt;
      sound.startSandScrape();
      sound.playStoneSettle(((pt.x / Math.max(1, sandCanvas.width)) - 0.5) * 1.1);
      updateCounter(1);
      return;
    }
    if (sandTool === 'stone') {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      sandStones.push({
        x: pt.x, y: pt.y,
        rx: (14 + Math.random() * 10) * dpr,
        ry: (11 + Math.random() * 7) * dpr,
        rot: (Math.random() - 0.5) * 1.4
      });
      if (sandStones.length > 7) sandStones.shift();
      fillFreshSand();
      sound.playStoneSettle(((pt.x / Math.max(1, sandCanvas.width)) - 0.5) * 1.1);
      updateCounter(1);
      return;
    }
    if (sandTool === 'ripple') {
      stampConcentricRipple(pt.x, pt.y);
      sound.playSandBrush();
      sound.vibrate(12);
      updateCounter(1);
      return;
    }
    sandDrawing = true;
    sandCanvas.setPointerCapture(e.pointerId);
    lastSandPt = pt;
    sound.startSandScrape();
    updateCounter(1);
  });

  sandCanvas.addEventListener('pointermove', (e) => {
    const pt = getSandCoords(e);
    if (draggedStoneIdx !== -1 && lastSandPt) {
      const dist = Math.hypot(pt.x - lastSandPt.x, pt.y - lastSandPt.y);
      if (dist >= 2) {
        const prevTool = sandTool;
        sandTool = 'finger';
        drawSandGroove(lastSandPt, pt);
        sandTool = prevTool;
        sandStones[draggedStoneIdx].x = pt.x;
        sandStones[draggedStoneIdx].y = pt.y;
        compositeSand();
        sound.updateSandScrape(dist * 1.1);
        lastSandPt = pt;
      }
      return;
    }
    if (!sandDrawing || !lastSandPt) return;
    const dist = Math.hypot(pt.x - lastSandPt.x, pt.y - lastSandPt.y);
    if (dist >= 2) {
      drawSandGroove(lastSandPt, pt);
      sound.updateSandScrape(dist);
      lastSandPt = pt;
    }
  });

  function endSandDraw() {
    if (draggedStoneIdx !== -1) {
      draggedStoneIdx = -1;
      lastSandPt = null;
      sound.stopSandScrape();
      return;
    }
    if (!sandDrawing) return;
    sandDrawing = false;
    lastSandPt = null;
    sound.stopSandScrape();
  }
  sandCanvas.addEventListener('pointerup', endSandDraw);
  sandCanvas.addEventListener('pointercancel', endSandDraw);

  sandToolBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      sandTool = btn.dataset.sandTool;
      sandToolBtns.forEach((b) => {
        const sel = b === btn;
        b.classList.toggle('is-selected', sel);
        b.setAttribute('aria-checked', String(sel));
      });
      sound.playUiTap();
    });
  });

  sandPaletteBtn.addEventListener('click', () => {
    sandPaletteIdx = (sandPaletteIdx + 1) % SAND_PALETTES.length;
    sandPaletteBtn.textContent = SAND_PALETTES[sandPaletteIdx].name;
    fillFreshSand();
    sound.playSandBrush();
  });

  sandClearBtn.addEventListener('click', () => {
    sandStones = [];
    fillFreshSand();
    sound.playSandBrush();
    sound.vibrate([10, 30, 10]);
    updateCounter(1);
  });

  // ===========================
  // 6. ZIPPER & MAGNETIC SLIDER
  // ===========================
  const zipperTrack = document.getElementById('zipper-track');
  const zipperTeeth = document.getElementById('zipper-teeth');
  const zipperPull = document.getElementById('zipper-pull');
  const ZIP_TEETH_COUNT = 44;
  const toothEls = [];

  for (let i = 0; i < ZIP_TEETH_COUNT; i++) {
    const tooth = document.createElement('span');
    tooth.className = 'zip-tooth ' + (i % 2 === 0 ? 'left' : 'right');
    tooth.style.top = `${(i / (ZIP_TEETH_COUNT - 1)) * 94}%`;
    zipperTeeth.appendChild(tooth);
    toothEls.push({ el: tooth, side: i % 2 === 0 ? -1 : 1, ratio: i / (ZIP_TEETH_COUNT - 1) });
  }

  let zipProgress = 0.22;
  let lastZipTooth = Math.round(zipProgress * ZIP_TEETH_COUNT);
  let zipDragging = false;

  function renderZipper() {
    const rect = zipperTrack.getBoundingClientRect();
    const usable = Math.max(0, rect.height - 68);
    zipperPull.style.transform = `translateY(${4 + zipProgress * usable}px)`;
    zipperPull.setAttribute('aria-valuenow', String(Math.round(zipProgress * 100)));

    toothEls.forEach(({ el, side, ratio }) => {
      if (ratio < zipProgress) {
        const openAmt = Math.min(1, (zipProgress - ratio) * 4.5);
        el.style.transform = `translateX(${side * openAmt * 18}px) rotate(${side * openAmt * 14}deg)`;
      } else {
        el.style.transform = 'translateX(0) rotate(0deg)';
      }
    });
  }
  window.syncZipperLayout = renderZipper;

  function updateZipperFromPointer(clientY) {
    const rect = zipperTrack.getBoundingClientRect();
    const next = Math.max(0, Math.min(1, (clientY - rect.top - 28) / Math.max(1, rect.height - 68)));
    const goingDown = next > zipProgress;
    zipProgress = next;
    renderZipper();

    const toothIdx = Math.round(zipProgress * ZIP_TEETH_COUNT);
    if (toothIdx !== lastZipTooth) {
      lastZipTooth = toothIdx;
      sound.playZipTooth(goingDown);
      updateCounter(1);
    }
  }

  zipperTrack.addEventListener('pointerdown', (e) => {
    zipDragging = true;
    zipperTrack.setPointerCapture(e.pointerId);
    updateZipperFromPointer(e.clientY);
  });
  zipperTrack.addEventListener('pointermove', (e) => { if (zipDragging) updateZipperFromPointer(e.clientY); });
  zipperTrack.addEventListener('pointerup', () => { zipDragging = false; });
  zipperTrack.addEventListener('pointercancel', () => { zipDragging = false; });

  const zipSweepBtn = document.getElementById('zip-sweep');
  let zipSweepId = null;
  if (zipSweepBtn) {
    zipSweepBtn.addEventListener('click', () => {
      if (zipSweepId) cancelAnimationFrame(zipSweepId);
      const target = zipProgress > 0.5 ? 0.04 : 0.96;
      const goingDown = target > zipProgress;
      zipSweepBtn.textContent = goingDown ? '쫙 올리기' : '쫙 내리기';
      const stepZip = () => {
        const diff = target - zipProgress;
        if (Math.abs(diff) < 0.02) {
          zipProgress = target;
          renderZipper();
          zipSweepId = null;
          return;
        }
        zipProgress += diff * 0.16;
        renderZipper();
        const toothIdx = Math.round(zipProgress * ZIP_TEETH_COUNT);
        if (toothIdx !== lastZipTooth) {
          lastZipTooth = toothIdx;
          sound.playZipTooth(goingDown);
          updateCounter(1);
        }
        zipSweepId = requestAnimationFrame(stepZip);
      };
      zipSweepId = requestAnimationFrame(stepZip);
    });
  }

  const magnetPlate = document.getElementById('magnet-plate');
  const SNAP_X = [-24, 0, 24];
  const SNAP_Y = [-32, 0, 32];
  let magSnap = { x: 0, y: 0 };
  let magDragging = false;
  let magStart = { x: 0, y: 0 };
  let magOrigin = { x: 0, y: 0 };

  function setMagnetTransform(x, y, smooth = false) {
    magnetPlate.style.transition = smooth ? 'transform 140ms cubic-bezier(0.2, 1.35, 0.4, 1)' : 'none';
    magnetPlate.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  }
  function nearestVal(v, arr) {
    return arr.reduce((best, cur) => (Math.abs(cur - v) < Math.abs(best - v) ? cur : best), arr[0]);
  }

  magnetPlate.addEventListener('pointerdown', (e) => {
    magDragging = true;
    magnetPlate.setPointerCapture(e.pointerId);
    magStart = { x: e.clientX, y: e.clientY };
    magOrigin = { ...magSnap };
  });
  magnetPlate.addEventListener('pointermove', (e) => {
    if (!magDragging) return;
    const rawX = Math.max(-34, Math.min(34, magOrigin.x + (e.clientX - magStart.x)));
    const rawY = Math.max(-44, Math.min(44, magOrigin.y + (e.clientY - magStart.y)));
    setMagnetTransform(rawX, rawY, false);
    const nx = nearestVal(rawX, SNAP_X);
    const ny = nearestVal(rawY, SNAP_Y);
    if (nx !== magSnap.x || ny !== magSnap.y) {
      magSnap = { x: nx, y: ny };
      const isCenter = nx === 0 && ny === 0;
      magnetPlate.classList.toggle('is-centered', isCenter);
      sound.playMagnetSnap(isCenter);
      updateCounter(1);
    }
  });
  function releaseMagnet() {
    if (!magDragging) return;
    magDragging = false;
    setMagnetTransform(magSnap.x, magSnap.y, true);
  }
  magnetPlate.addEventListener('pointerup', releaseMagnet);
  magnetPlate.addEventListener('pointercancel', releaseMagnet);

  window.addEventListener('resize', () => {
    if (activeToy === 'switches') renderFader();
    if (activeToy === 'zip') renderZipper();
    if (activeToy === 'sand') resizeSandCanvas();
  });
})();
