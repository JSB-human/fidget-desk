(() => {
  'use strict';

  const sound = window.fidgetSound;
  const app = window.fidgetApp;

  // ===========================
  // 7. WATER RIPPLE POND
  // ===========================
  const pondFrame = document.getElementById('pond-frame');
  const pondCanvas = document.getElementById('pond-canvas');
  const pondCtx = pondCanvas.getContext('2d');
  const pondRainBtn = document.getElementById('pond-rain');

  let pondRipples = [];
  let pondRainOn = false;
  let pondRainTimer = null;
  let pondAnimId = null;
  let pondDragging = false;
  let lastPondDropTime = 0;

  // Two articulated swimming Koi fish (비단잉어)
  const koiFish = [
    { x: 0.35, y: 0.45, angle: 0.4, speed: 0.0012, boost: 0, phase: 0, body: '#E85A34', spot: '#FFF5EB', size: 1.0 },
    { x: 0.62, y: 0.36, angle: 2.6, speed: 0.0010, boost: 0, phase: 2.1, body: '#F0B642', spot: '#FFF8DF', size: 0.86 }
  ];

  function drawKoi(k, w, h, now) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const curSpeed = k.speed + k.boost;
    k.boost *= 0.94;
    k.phase += 0.12 + k.boost * 18;
    k.angle += Math.sin(now * 0.7 + k.phase * 0.08) * 0.012;
    k.x += Math.cos(k.angle) * curSpeed;
    k.y += Math.sin(k.angle) * curSpeed;

    // Gentle turn-back near pond margins
    if (k.x < 0.14 || k.x > 0.86 || k.y < 0.14 || k.y > 0.86) {
      const toCenter = Math.atan2(0.5 - k.y, 0.5 - k.x);
      let diff = toCenter - k.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      k.angle += diff * 0.045;
    }

    const px = k.x * w;
    const py = k.y * h;
    const len = 28 * dpr * k.size;

    pondCtx.save();
    pondCtx.translate(px, py);
    pondCtx.rotate(k.angle);

    // Soft underwater shadow
    pondCtx.fillStyle = 'rgba(6, 18, 22, 0.28)';
    pondCtx.beginPath();
    pondCtx.ellipse(4 * dpr, 9 * dpr, len * 0.62, len * 0.22, 0, 0, Math.PI * 2);
    pondCtx.fill();

    // Articulated sinuous tail & pectoral fins
    const wag = Math.sin(k.phase) * 6.5 * dpr;
    pondCtx.fillStyle = k.spot;
    pondCtx.globalAlpha = 0.78;
    // Pectoral fins
    pondCtx.beginPath();
    pondCtx.ellipse(len * 0.05, -len * 0.26, len * 0.24, len * 0.11, -0.5, 0, Math.PI * 2);
    pondCtx.ellipse(len * 0.05, len * 0.26, len * 0.24, len * 0.11, 0.5, 0, Math.PI * 2);
    pondCtx.fill();
    // Tail fin
    pondCtx.beginPath();
    pondCtx.moveTo(-len * 0.45, 0);
    pondCtx.quadraticCurveTo(-len * 0.82, wag * 0.6 - len * 0.24, -len * 1.02, wag - len * 0.18);
    pondCtx.quadraticCurveTo(-len * 0.85, wag * 0.8, -len * 1.02, wag + len * 0.18);
    pondCtx.quadraticCurveTo(-len * 0.82, wag * 0.6 + len * 0.24, -len * 0.45, 0);
    pondCtx.fill();
    pondCtx.globalAlpha = 0.94;

    // Streamlined koi body
    const bGrad = pondCtx.createLinearGradient(-len * 0.5, 0, len * 0.55, 0);
    bGrad.addColorStop(0, k.spot);
    bGrad.addColorStop(0.45, k.body);
    bGrad.addColorStop(1, k.body);
    pondCtx.fillStyle = bGrad;
    pondCtx.beginPath();
    pondCtx.moveTo(len * 0.54, 0);
    pondCtx.bezierCurveTo(len * 0.45, -len * 0.27, -len * 0.15, -len * 0.22, -len * 0.52, wag * 0.22);
    pondCtx.bezierCurveTo(-len * 0.15, len * 0.22, len * 0.45, len * 0.27, len * 0.54, 0);
    pondCtx.fill();

    // Koi dorsal white marking
    pondCtx.fillStyle = k.spot;
    pondCtx.beginPath();
    pondCtx.ellipse(len * 0.1, -len * 0.02, len * 0.16, len * 0.11, 0.2, 0, Math.PI * 2);
    pondCtx.fill();

    pondCtx.restore();
  }

  function resizePond() {
    const rect = pondFrame.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    pondCanvas.width = Math.floor(rect.width * dpr);
    pondCanvas.height = Math.floor(rect.height * dpr);
  }

  function addRipple(x, y, maxR = 120, playSound = true) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pan = pondCanvas.width ? ((x / pondCanvas.width) - 0.5) * 1.2 : 0;
    pondRipples.push({ x, y, r: 4 * dpr, maxR: maxR * dpr, alpha: 0.78 });
    if (pondRipples.length > 48) pondRipples.shift();
    if (playSound) sound.playWaterDrop(maxR / 110, pan);
  }

  function renderPond() {
    if (app.getActiveToy() !== 'pond') {
      pondAnimId = null;
      return;
    }
    const w = pondCanvas.width;
    const h = pondCanvas.height;
    const now = performance.now() * 0.001;
    pondCtx.clearRect(0, 0, w, h);

    // Submerged river pebbles on the pond bed
    [
      { x: 0.24, y: 0.72, rx: 0.075, ry: 0.052, rot: 0.3 },
      { x: 0.36, y: 0.79, rx: 0.055, ry: 0.04, rot: -0.4 },
      { x: 0.72, y: 0.28, rx: 0.068, ry: 0.048, rot: 0.6 }
    ].forEach((p) => {
      pondCtx.save();
      pondCtx.translate(w * p.x, h * p.y);
      pondCtx.rotate(p.rot);
      pondCtx.beginPath();
      pondCtx.ellipse(0, 0, w * p.rx, w * p.ry, 0, 0, Math.PI * 2);
      pondCtx.fillStyle = 'rgba(10, 24, 28, 0.34)';
      pondCtx.fill();
      pondCtx.restore();
    });

    // Soft moonlight / skylight shimmer reflection on the deep water surface
    const moonX = w * (0.28 + Math.sin(now * 0.4) * 0.03);
    const moonY = h * 0.24;
    const moonGrad = pondCtx.createRadialGradient(moonX, moonY, 0, moonX, moonY, w * 0.42);
    moonGrad.addColorStop(0, 'rgba(220, 245, 255, 0.14)');
    moonGrad.addColorStop(0.45, 'rgba(150, 210, 225, 0.05)');
    moonGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    pondCtx.fillStyle = moonGrad;
    pondCtx.fillRect(0, 0, w, h);

    // Swimming articulated Koi fish beneath the water surface
    koiFish.forEach((k) => drawKoi(k, w, h, now));

    // Organic wavy lotus pad (수련 잎) + delicate blooming pale-pink lotus flower
    const lx = w * 0.74 + Math.sin(now * 0.8) * 3;
    const ly = h * 0.74 + Math.cos(now * 0.65) * 3;
    const lr = Math.min(w, h) * 0.125;
    pondCtx.save();
    pondCtx.translate(lx, ly);
    pondCtx.rotate(-0.45 + Math.sin(now * 0.45) * 0.04);

    // Soft underwater shadow
    pondCtx.beginPath();
    pondCtx.arc(5, 9, lr * 1.02, 0.24, Math.PI * 2 - 0.24);
    pondCtx.lineTo(5, 9);
    pondCtx.fillStyle = 'rgba(2, 10, 14, 0.44)';
    pondCtx.fill();

    // Rich botanical lotus pad body
    const lGrad = pondCtx.createRadialGradient(-lr * 0.25, -lr * 0.25, 2, 0, 0, lr);
    lGrad.addColorStop(0, '#6B9E78');
    lGrad.addColorStop(0.55, '#3E6E50');
    lGrad.addColorStop(1, '#244532');
    pondCtx.beginPath();
    pondCtx.arc(0, 0, lr, 0.22, Math.PI * 2 - 0.22);
    pondCtx.lineTo(0, 0);
    pondCtx.closePath();
    pondCtx.fillStyle = lGrad;
    pondCtx.fill();

    // Delicate botanical veins
    pondCtx.strokeStyle = 'rgba(190, 235, 200, 0.2)';
    pondCtx.lineWidth = 1.1;
    for (let v = 0; v < 9; v++) {
      const a = 0.42 + v * 0.68;
      pondCtx.beginPath();
      pondCtx.moveTo(0, 0);
      pondCtx.quadraticCurveTo(Math.cos(a + 0.1) * lr * 0.5, Math.sin(a + 0.1) * lr * 0.5, Math.cos(a) * lr * 0.88, Math.sin(a) * lr * 0.88);
      pondCtx.stroke();
    }

    // Blooming pale-pink lotus flower nestled on the pad
    const fx = -lr * 0.22;
    const fy = -lr * 0.16;
    const fr = lr * 0.34;
    for (let p = 0; p < 8; p++) {
      const pa = (p / 8) * Math.PI * 2 + now * 0.04;
      pondCtx.save();
      pondCtx.translate(fx, fy);
      pondCtx.rotate(pa);
      const pGrad = pondCtx.createLinearGradient(0, 0, fr, 0);
      pGrad.addColorStop(0, '#F5C6CE');
      pGrad.addColorStop(1, '#FFF6F8');
      pondCtx.fillStyle = pGrad;
      pondCtx.beginPath();
      pondCtx.ellipse(fr * 0.52, 0, fr * 0.52, fr * 0.22, 0, 0, Math.PI * 2);
      pondCtx.fill();
      pondCtx.restore();
    }
    pondCtx.beginPath();
    pondCtx.arc(fx, fy, fr * 0.22, 0, Math.PI * 2);
    pondCtx.fillStyle = '#F2C96B';
    pondCtx.fill();

    // Single glistening dewdrop
    pondCtx.beginPath();
    pondCtx.arc(lr * 0.32, lr * 0.24, 3.2, 0, Math.PI * 2);
    pondCtx.fillStyle = 'rgba(235, 252, 255, 0.78)';
    pondCtx.fill();
    pondCtx.restore();

    for (let i = pondRipples.length - 1; i >= 0; i--) {
      const rp = pondRipples[i];
      rp.r += 2.2;
      rp.alpha = Math.max(0, 0.78 * (1 - rp.r / rp.maxR));
      if (rp.alpha <= 0.01) {
        pondRipples.splice(i, 1);
        continue;
      }
      pondCtx.beginPath();
      pondCtx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      pondCtx.strokeStyle = `rgba(225, 248, 255, ${rp.alpha})`;
      pondCtx.lineWidth = 2.6;
      pondCtx.stroke();

      if (rp.r > 18) {
        pondCtx.beginPath();
        pondCtx.arc(rp.x, rp.y, rp.r - 12, 0, Math.PI * 2);
        pondCtx.strokeStyle = `rgba(175, 228, 242, ${rp.alpha * 0.48})`;
        pondCtx.lineWidth = 1.4;
        pondCtx.stroke();
      }
    }

    pondAnimId = requestAnimationFrame(renderPond);
  }

  function getPondCoords(e) {
    const rect = pondCanvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (pondCanvas.width / rect.width),
      y: (e.clientY - rect.top) * (pondCanvas.height / rect.height)
    };
  }

  pondCanvas.addEventListener('pointerdown', (e) => {
    pondDragging = true;
    pondCanvas.setPointerCapture(e.pointerId);
    const pt = getPondCoords(e);
    addRipple(pt.x, pt.y, 130, true);
    // Startle nearby Koi fish playfully!
    const nx = pt.x / Math.max(1, pondCanvas.width);
    const ny = pt.y / Math.max(1, pondCanvas.height);
    koiFish.forEach((k) => {
      const dist = Math.hypot(k.x - nx, k.y - ny);
      if (dist < 0.26) {
        k.angle = Math.atan2(k.y - ny, k.x - nx);
        k.boost = 0.0085;
        sound.playKoiSwirl((k.x - 0.5) * 1.1);
      }
    });
    app.updateCounter(1);
    if (!pondAnimId) pondAnimId = requestAnimationFrame(renderPond);
  });

  pondCanvas.addEventListener('pointermove', (e) => {
    if (!pondDragging) return;
    const now = performance.now();
    if (now - lastPondDropTime > 75) {
      lastPondDropTime = now;
      const pt = getPondCoords(e);
      addRipple(pt.x, pt.y, 82, true);
    }
  });

  pondCanvas.addEventListener('pointerup', () => { pondDragging = false; });
  pondCanvas.addEventListener('pointercancel', () => { pondDragging = false; });

  pondRainBtn.addEventListener('click', () => {
    pondRainOn = !pondRainOn;
    pondRainBtn.setAttribute('aria-pressed', String(pondRainOn));
    sound.playUiTap();
    if (pondRainOn) {
      const dropLoop = () => {
        if (!pondRainOn) return;
        if (app.getActiveToy() === 'pond' && pondCanvas.width) {
          addRipple(Math.random() * pondCanvas.width, Math.random() * pondCanvas.height, 70 + Math.random() * 65, true);
          if (!pondAnimId) pondAnimId = requestAnimationFrame(renderPond);
        }
        pondRainTimer = setTimeout(dropLoop, 320 + Math.random() * 520);
      };
      dropLoop();
    } else if (pondRainTimer) {
      clearTimeout(pondRainTimer);
      pondRainTimer = null;
    }
  });

  // ===========================
  // 8. POCKET KALIMBA & WIND CHIME
  // ===========================
  const kalimbaTinesEl = document.getElementById('kalimba-tines');
  const kalimbaBreezeBtn = document.getElementById('kalimba-breeze');
  const kalimbaModeBtns = Array.from(document.querySelectorAll('[data-kalimba-mode]'));

  const TINES_MAJOR = [
    { note: 'E5', hz: 659.25, h: 52 },
    { note: 'C5', hz: 523.25, h: 62 },
    { note: 'G4', hz: 392.00, h: 72 },
    { note: 'C4', hz: 261.63, h: 86 },
    { note: 'D4', hz: 293.66, h: 82 },
    { note: 'E4', hz: 329.63, h: 76 },
    { note: 'A4', hz: 440.00, h: 66 },
    { note: 'D5', hz: 587.33, h: 56 }
  ];

  // Soulful East Asian Hirajoshi / 5-note scale
  const TINES_ORIENTAL = [
    { note: 'F5', hz: 698.46, h: 52 },
    { note: 'C5', hz: 523.25, h: 62 },
    { note: 'G4', hz: 392.00, h: 72 },
    { note: 'C4', hz: 261.63, h: 86 },
    { note: 'Db4', hz: 277.18, h: 82 },
    { note: 'F4', hz: 349.23, h: 76 },
    { note: 'Ab4', hz: 415.30, h: 66 },
    { note: 'Db5', hz: 554.37, h: 56 }
  ];

  let kalimbaMode = 'warm';
  let kalimbaSwiping = false;
  let lastPluckedEl = null;

  function pluckTine(el, hz) {
    el.classList.remove('is-plucked');
    void el.offsetWidth;
    el.classList.add('is-plucked');
    setTimeout(() => el.classList.remove('is-plucked'), 280);
    const idx = tineButtons.indexOf(el);
    const pan = idx >= 0 ? ((idx / 7) - 0.5) * 1.1 : 0;
    sound.playKalimba(hz, kalimbaMode === 'chime', pan);
    app.updateCounter(1);

    // Spawn golden acoustic shimmer spark at plucked tine tip
    if (kalimbaTinesEl && !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
      const spark = document.createElement('span');
      spark.className = 'kalimba-spark';
      spark.style.left = `${el.offsetLeft + el.offsetWidth / 2}px`;
      spark.style.top = `${el.offsetTop + el.offsetHeight - 10}px`;
      kalimbaTinesEl.appendChild(spark);
      setTimeout(() => spark.remove(), 540);
    }
  }

  const tineButtons = TINES_MAJOR.map((t) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'kalimba-tine';
    btn.style.height = `${t.h}%`;
    btn.textContent = t.note;
    btn.dataset.hz = String(t.hz);
    btn.setAttribute('aria-label', `칼림바 ${t.note}`);
    kalimbaTinesEl.appendChild(btn);
    return btn;
  });

  function applyKalimbaTuning() {
    const list = kalimbaMode === 'oriental' ? TINES_ORIENTAL : TINES_MAJOR;
    tineButtons.forEach((btn, i) => {
      btn.textContent = list[i].note;
      btn.dataset.hz = String(list[i].hz);
      btn.setAttribute('aria-label', `칼림바 ${list[i].note}`);
    });
  }

  kalimbaTinesEl.addEventListener('pointerdown', (e) => {
    kalimbaSwiping = true;
    const btn = e.target.closest('.kalimba-tine');
    if (btn) {
      lastPluckedEl = btn;
      pluckTine(btn, Number(btn.dataset.hz));
    }
  });

  kalimbaTinesEl.addEventListener('pointermove', (e) => {
    if (!kalimbaSwiping) return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    if (el && el.classList.contains('kalimba-tine') && el !== lastPluckedEl) {
      lastPluckedEl = el;
      pluckTine(el, Number(el.dataset.hz));
    }
  });

  window.addEventListener('pointerup', () => {
    kalimbaSwiping = false;
    lastPluckedEl = null;
  });

  kalimbaModeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      kalimbaMode = btn.dataset.kalimbaMode;
      kalimbaModeBtns.forEach((b) => {
        const sel = b === btn;
        b.classList.toggle('is-selected', sel);
        b.setAttribute('aria-checked', String(sel));
      });
      applyKalimbaTuning();
      sound.playKalimba(Number(tineButtons[1].dataset.hz), kalimbaMode === 'chime', 0);
    });
  });

  kalimbaBreezeBtn.addEventListener('click', () => {
    const order = [3, 4, 5, 2, 6, 1, 7, 0];
    order.forEach((idx, step) => {
      setTimeout(() => {
        const btn = tineButtons[idx];
        if (btn) pluckTine(btn, Number(btn.dataset.hz));
      }, step * 95);
    });
  });

  // ===========================
  // 9. NEWTON'S CRADLE & BOUNCY BEADS
  // ===========================
  const cradleFrame = document.getElementById('cradle-frame');
  const cradleCanvas = document.getElementById('cradle-canvas');
  const cradleCtx = cradleCanvas.getContext('2d');
  const cradleKickBtn = document.getElementById('cradle-kick');
  const cradleKick2Btn = document.getElementById('cradle-kick2');
  const cradleModeBtns = Array.from(document.querySelectorAll('[data-cradle-mode]'));

  let cradleMode = 'cradle'; // 'cradle' | 'beads'
  let cradleAnimId = null;

  // 5 pendulum balls: angle (rad) & angular velocity + impact flash sparks
  const BALL_COUNT = 5;
  const pendulums = Array.from({ length: BALL_COUNT }, () => ({ a: 0, v: 0 }));
  const impactFlashes = [];
  let draggedBall = -1;

  // Bouncy beads physics state
  let beads = [];
  let draggedBead = -1;
  let lastBeadPointer = null;

  function initBeads() {
    const w = cradleCanvas.width || 320;
    const h = cradleCanvas.height || 360;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const colors = ['#D95D39', '#C6933A', '#4F775C', '#4B7D96', '#7A688A', '#C86D52'];
    beads = colors.map((color, i) => ({
      x: w * (0.22 + (i % 3) * 0.28),
      y: h * (0.3 + Math.floor(i / 3) * 0.32),
      vx: (Math.random() - 0.5) * 6 * dpr,
      vy: (Math.random() - 0.5) * 6 * dpr,
      r: 22 * dpr,
      color
    }));
  }

  function resizeCradle() {
    const rect = cradleFrame.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cradleCanvas.width = Math.floor(rect.width * dpr);
    cradleCanvas.height = Math.floor(rect.height * dpr);
    if (beads.length === 0) initBeads();
  }

  function getCradleGeom() {
    const w = cradleCanvas.width;
    const h = cradleCanvas.height;
    const r = Math.min(w / 16.5, h / 14.5);
    const len = Math.min(h * 0.44, w * 0.35);
    const topY = Math.max(h * 0.17, (h - len - r * 2) * 0.42);
    const startX = w / 2 - ((BALL_COUNT - 1) * r * 2.02) / 2;
    return { w, h, r, len, topY, startX };
  }

  function kickCradle(count) {
    for (let i = 0; i < count; i++) {
      pendulums[i].a = -0.54;
      pendulums[i].v = 0;
    }
    for (let i = count; i < BALL_COUNT; i++) {
      pendulums[i].a = 0;
      pendulums[i].v = 0;
    }
    sound.playUiTap();
    app.updateCounter(1);
    if (!cradleAnimId) cradleAnimId = requestAnimationFrame(renderCradle);
  }

  function stepCradle() {
    const g = 0.012;
    for (let i = 0; i < BALL_COUNT; i++) {
      if (i === draggedBall) continue;
      pendulums[i].v += -g * Math.sin(pendulums[i].a);
      pendulums[i].v *= 0.9985;
      pendulums[i].a += pendulums[i].v;
    }

    // Pairwise elastic collisions between adjacent balls
    for (let pass = 0; pass < 4; pass++) {
      for (let i = 0; i < BALL_COUNT - 1; i++) {
        if (pendulums[i].a > pendulums[i + 1].a) {
          const mid = (pendulums[i].a + pendulums[i + 1].a) / 2;
          pendulums[i].a = mid;
          pendulums[i + 1].a = mid;
          if (pendulums[i].v > pendulums[i + 1].v) {
            const impact = Math.abs(pendulums[i].v - pendulums[i + 1].v);
            const tmp = pendulums[i].v;
            pendulums[i].v = pendulums[i + 1].v * 0.992;
            pendulums[i + 1].v = tmp * 0.992;
            if (impact > 0.014) {
              const { r, len, topY, startX } = getCradleGeom();
              const fx = startX + (i + 0.5) * r * 2.02 + Math.sin(mid) * len;
              const fy = topY + Math.cos(mid) * len;
              impactFlashes.push({ x: fx, y: fy, life: 1.0 });
              sound.playChromeClack(Math.min(1, impact * 12), ((i / 4) - 0.5) * 0.7);
            }
          }
        }
      }
    }
  }

  function stepBeads() {
    const w = cradleCanvas.width;
    const h = cradleCanvas.height;
    beads.forEach((b, idx) => {
      if (idx === draggedBead) return;
      b.x += b.vx;
      b.y += b.vy;
      b.vx *= 0.992;
      b.vy *= 0.992;
      if (b.x - b.r < 0) { b.x = b.r; b.vx = Math.abs(b.vx) * 0.88; if (Math.abs(b.vx) > 2) sound.playDialTick('wood', 0.8); }
      if (b.x + b.r > w) { b.x = w - b.r; b.vx = -Math.abs(b.vx) * 0.88; if (Math.abs(b.vx) > 2) sound.playDialTick('wood', 0.8); }
      if (b.y - b.r < 0) { b.y = b.r; b.vy = Math.abs(b.vy) * 0.88; if (Math.abs(b.vy) > 2) sound.playDialTick('wood', 0.8); }
      if (b.y + b.r > h) { b.y = h - b.r; b.vy = -Math.abs(b.vy) * 0.88; if (Math.abs(b.vy) > 2) sound.playDialTick('wood', 0.8); }
    });

    for (let i = 0; i < beads.length; i++) {
      for (let j = i + 1; j < beads.length; j++) {
        const a = beads[i];
        const b = beads[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minDist = a.r + b.r;
        if (dist > 0 && dist < minDist) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = (minDist - dist) / 2;
          a.x -= nx * overlap; a.y -= ny * overlap;
          b.x += nx * overlap; b.y += ny * overlap;
          const dvx = a.vx - b.vx;
          const dvy = a.vy - b.vy;
          const dot = dvx * nx + dvy * ny;
          if (dot > 0) {
            a.vx -= dot * nx * 0.95; a.vy -= dot * ny * 0.95;
            b.vx += dot * nx * 0.95; b.vy += dot * ny * 0.95;
            if (dot > 1.8) sound.playChromeClack(Math.min(1, dot / 14));
          }
        }
      }
    }
  }

  function renderCradle() {
    if (app.getActiveToy() !== 'cradle') {
      cradleAnimId = null;
      return;
    }
    const w = cradleCanvas.width;
    const h = cradleCanvas.height;
    cradleCtx.clearRect(0, 0, w, h);

    if (cradleMode === 'cradle') {
      stepCradle();
      const { r, len, topY, startX } = getCradleGeom();
      const barLeft = startX - r * 2.5;
      const barWidth = (BALL_COUNT - 1) * r * 2.02 + r * 5.0;
      const baseY = topY + len + r * 2.4;

      // Wooden stand base & brass pillars
      const baseGrad = cradleCtx.createLinearGradient(0, baseY, 0, baseY + 18);
      baseGrad.addColorStop(0, '#9E744A');
      baseGrad.addColorStop(1, '#68472A');
      cradleCtx.fillStyle = baseGrad;
      cradleCtx.beginPath();
      cradleCtx.roundRect(barLeft - 8, baseY, barWidth + 16, 18, 6);
      cradleCtx.fill();

      // Side vertical brass rods
      cradleCtx.fillStyle = '#B88938';
      cradleCtx.fillRect(barLeft + 4, topY, 6, baseY - topY);
      cradleCtx.fillRect(barLeft + barWidth - 10, topY, 6, baseY - topY);

      // Top brushed brass crossbar
      const barGrad = cradleCtx.createLinearGradient(0, topY - 8, 0, topY + 6);
      barGrad.addColorStop(0, '#E8C57B');
      barGrad.addColorStop(1, '#946B24');
      cradleCtx.fillStyle = barGrad;
      cradleCtx.beginPath();
      cradleCtx.roundRect(barLeft, topY - 8, barWidth, 13, 6);
      cradleCtx.fill();

      for (let i = 0; i < BALL_COUNT; i++) {
        const anchorX = startX + i * r * 2.02;
        const bx = anchorX + Math.sin(pendulums[i].a) * len;
        const by = topY + Math.cos(pendulums[i].a) * len;

        // Cast shadow on wooden base
        const heightRatio = Math.max(0.4, 1 - (baseY - by) / (len * 1.4));
        cradleCtx.beginPath();
        cradleCtx.ellipse(bx, baseY + 4, r * 0.85 * heightRatio, r * 0.22 * heightRatio, 0, 0, Math.PI * 2);
        cradleCtx.fillStyle = `rgba(25, 18, 12, ${0.28 * heightRatio})`;
        cradleCtx.fill();

        // Twin V-string illusion
        cradleCtx.beginPath();
        cradleCtx.moveTo(anchorX, topY + 2);
        cradleCtx.lineTo(bx, by);
        cradleCtx.strokeStyle = 'rgba(130, 122, 110, 0.72)';
        cradleCtx.lineWidth = 2;
        cradleCtx.stroke();

        // Studio mirror-chrome steel sphere with softbox & brass rim bounce
        const grad = cradleCtx.createRadialGradient(bx - r * 0.34, by - r * 0.38, r * 0.06, bx, by, r);
        grad.addColorStop(0, '#FFFFFF');
        grad.addColorStop(0.24, '#EEF2F6');
        grad.addColorStop(0.54, '#8A949E');
        grad.addColorStop(0.82, '#343A40');
        grad.addColorStop(0.95, '#766143');
        grad.addColorStop(1, '#262B30');
        cradleCtx.beginPath();
        cradleCtx.arc(bx, by, r, 0, Math.PI * 2);
        cradleCtx.fillStyle = grad;
        cradleCtx.fill();

        // Crisp overhead studio softbox specular glint
        cradleCtx.beginPath();
        cradleCtx.ellipse(bx - r * 0.32, by - r * 0.36, r * 0.24, r * 0.13, -0.6, 0, Math.PI * 2);
        cradleCtx.fillStyle = 'rgba(255, 255, 255, 0.82)';
        cradleCtx.fill();
      }

      // Render crisp collision flash rings
      for (let f = impactFlashes.length - 1; f >= 0; f--) {
        const fl = impactFlashes[f];
        fl.life -= 0.12;
        if (fl.life <= 0) { impactFlashes.splice(f, 1); continue; }
        cradleCtx.beginPath();
        cradleCtx.arc(fl.x, fl.y, (1 - fl.life) * r * 1.4 + 4, 0, Math.PI * 2);
        cradleCtx.strokeStyle = `rgba(255, 240, 200, ${fl.life * 0.8})`;
        cradleCtx.lineWidth = 2.2;
        cradleCtx.stroke();
      }
    } else {
      stepBeads();
      beads.forEach((b) => {
        const grad = cradleCtx.createRadialGradient(b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.1, b.x, b.y, b.r);
        grad.addColorStop(0, 'rgba(255,255,255,0.65)');
        grad.addColorStop(0.45, b.color);
        grad.addColorStop(1, 'rgba(20,16,14,0.85)');
        cradleCtx.beginPath();
        cradleCtx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        cradleCtx.fillStyle = grad;
        cradleCtx.fill();
      });
    }

    cradleAnimId = requestAnimationFrame(renderCradle);
  }

  function getCradleCoords(e) {
    const rect = cradleCanvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (cradleCanvas.width / rect.width),
      y: (e.clientY - rect.top) * (cradleCanvas.height / rect.height)
    };
  }

  cradleCanvas.addEventListener('pointerdown', (e) => {
    const pt = getCradleCoords(e);
    cradleCanvas.setPointerCapture(e.pointerId);
    if (cradleMode === 'cradle') {
      const { r, len, topY, startX } = getCradleGeom();
      for (let i = 0; i < BALL_COUNT; i++) {
        const anchorX = startX + i * r * 2.02;
        const bx = anchorX + Math.sin(pendulums[i].a) * len;
        const by = topY + Math.cos(pendulums[i].a) * len;
        if (Math.hypot(pt.x - bx, pt.y - by) < r * 1.6) {
          draggedBall = i;
          pendulums[i].v = 0;
          break;
        }
      }
    } else {
      for (let i = 0; i < beads.length; i++) {
        if (Math.hypot(pt.x - beads[i].x, pt.y - beads[i].y) < beads[i].r * 1.4) {
          draggedBead = i;
          lastBeadPointer = pt;
          beads[i].vx = 0; beads[i].vy = 0;
          break;
        }
      }
    }
    app.updateCounter(1);
  });

  cradleCanvas.addEventListener('pointermove', (e) => {
    const pt = getCradleCoords(e);
    if (cradleMode === 'cradle' && draggedBall !== -1) {
      const { r, topY, startX } = getCradleGeom();
      const anchorX = startX + draggedBall * r * 2.02;
      const angle = Math.max(-1.1, Math.min(1.1, Math.atan2(pt.x - anchorX, Math.max(20, pt.y - topY))));
      pendulums[draggedBall].a = angle;
      pendulums[draggedBall].v = 0;
    } else if (cradleMode === 'beads' && draggedBead !== -1 && lastBeadPointer) {
      beads[draggedBead].vx = (pt.x - lastBeadPointer.x) * 0.7;
      beads[draggedBead].vy = (pt.y - lastBeadPointer.y) * 0.7;
      beads[draggedBead].x = pt.x;
      beads[draggedBead].y = pt.y;
      lastBeadPointer = pt;
    }
  });

  cradleCanvas.addEventListener('pointerup', () => { draggedBall = -1; draggedBead = -1; lastBeadPointer = null; });
  cradleCanvas.addEventListener('pointercancel', () => { draggedBall = -1; draggedBead = -1; lastBeadPointer = null; });

  cradleKickBtn.addEventListener('click', () => {
    if (cradleMode === 'cradle') kickCradle(1);
    else { beads.forEach((b) => { b.vx += (Math.random() - 0.5) * 18; b.vy += (Math.random() - 0.5) * 18; }); sound.playChromeClack(0.7); }
  });
  cradleKick2Btn.addEventListener('click', () => {
    if (cradleMode === 'cradle') kickCradle(2);
    else { initBeads(); sound.playChromeClack(0.5); }
  });

  cradleModeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      cradleMode = btn.dataset.cradleMode;
      cradleModeBtns.forEach((b) => {
        const sel = b === btn;
        b.classList.toggle('is-selected', sel);
        b.setAttribute('aria-checked', String(sel));
      });
      cradleKickBtn.textContent = cradleMode === 'cradle' ? '1개 톡' : '구슬 흔들기';
      cradleKick2Btn.textContent = cradleMode === 'cradle' ? '2개 톡' : '정렬';
      sound.playUiTap();
    });
  });

  // ===========================
  // 10. PAPER TEAR & FILM PEEL
  // ===========================
  const tearStage = document.getElementById('tear-stage');
  const tearSheet = document.getElementById('tear-sheet');
  const tearHandleLabel = document.getElementById('tear-handle-label');
  const tearUnderText = document.getElementById('tear-under-text');
  const tearResetBtn = document.getElementById('tear-reset');
  const tearModeBtns = Array.from(document.querySelectorAll('[data-tear-mode]'));

  let tearMode = 'paper'; // 'paper' | 'film'
  let tearProgress = 0; // 0..1
  let tearDragging = false;
  let lastTearY = 0;
  let tearCompleted = false;

  function renderTearSheet() {
    const h = tearStage.getBoundingClientRect().height || 360;
    const y = tearProgress * (h + 40);
    const tilt = tearProgress * (tearMode === 'film' ? -5 : 4);
    tearSheet.style.transform = `translateY(${y}px) rotate(${tilt}deg)`;
    tearSheet.style.opacity = tearCompleted ? '0' : String(1 - tearProgress * 0.25);
  }

  function resetTearSheet() {
    tearProgress = 0;
    tearCompleted = false;
    tearSheet.style.transition = 'transform 220ms ease, opacity 200ms ease';
    tearSheet.classList.toggle('mode-film', tearMode === 'film');
    tearHandleLabel.textContent = tearMode === 'film' ? '아래로 천천히 필름 떼기' : '아래로 당겨 종이 찢기';
    tearUnderText.textContent = tearMode === 'film' ? '새 액정처럼 반짝반짝해요' : '깔끔하게 찢어졌어요';
    renderTearSheet();
    sound.playSheetCrinkle();
  }

  tearStage.addEventListener('pointerdown', (e) => {
    if (tearCompleted) {
      resetTearSheet();
      return;
    }
    tearDragging = true;
    tearSheet.style.transition = 'none';
    tearStage.setPointerCapture(e.pointerId);
    lastTearY = e.clientY;
    app.updateCounter(1);
    sound.startTear(tearMode);
  });

  tearStage.addEventListener('pointermove', (e) => {
    if (!tearDragging || tearCompleted) return;
    const dy = e.clientY - lastTearY;
    lastTearY = e.clientY;
    if (dy > 0) {
      const h = Math.max(180, tearStage.getBoundingClientRect().height);
      tearProgress = Math.min(1, tearProgress + dy / (h * 0.82));
      renderTearSheet();
      sound.updateTear(dy, tearMode);

      if (tearProgress >= 0.96) {
        tearCompleted = true;
        tearDragging = false;
        sound.stopTear();
        sound.playBubblePop(tearMode === 'film' ? 'popit' : 'normal');
        tearSheet.style.transition = 'transform 220ms ease, opacity 200ms ease';
        renderTearSheet();
        app.updateCounter(5);
      }
    } else {
      sound.updateTear(0, tearMode);
    }
  });

  function endTear() {
    if (!tearDragging) return;
    tearDragging = false;
    sound.stopTear();
  }
  tearStage.addEventListener('pointerup', endTear);
  tearStage.addEventListener('pointercancel', endTear);

  tearResetBtn.addEventListener('click', resetTearSheet);

  tearModeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      tearMode = btn.dataset.tearMode;
      tearModeBtns.forEach((b) => {
        const sel = b === btn;
        b.classList.toggle('is-selected', sel);
        b.setAttribute('aria-checked', String(sel));
      });
      resetTearSheet();
    });
  });

  // ===========================
  // 11. WOODEN ABACUS (5 Rods × 6 Hardwood Beads)
  // ===========================
  const abacusRodsEl = document.getElementById('abacus-rods');
  const abacusResetBtn = document.getElementById('abacus-reset');
  const ABACUS_ROWS = 5;
  const BEADS_PER_ROW = 6;
  const BEAD_W = 36;
  const abacusState = [];

  function buildAbacus() {
    if (!abacusRodsEl) return;
    abacusRodsEl.innerHTML = '';
    abacusState.length = 0;

    for (let r = 0; r < ABACUS_ROWS; r++) {
      const rodEl = document.createElement('div');
      rodEl.className = 'abacus-rod';
      const beads = [];

      for (let b = 0; b < BEADS_PER_ROW; b++) {
        const beadEl = document.createElement('div');
        beadEl.className = 'abacus-bead' + (b === 0 ? ' is-accent' : '');
        rodEl.appendChild(beadEl);
        beads.push({ el: beadEl, x: b * BEAD_W, side: b < 2 ? 'left' : 'right' });
      }
      abacusRodsEl.appendChild(rodEl);
      abacusState.push({ rodEl, beads, draggingIdx: -1, lastX: 0 });
    }
    layoutAbacusInitial();
  }

  function layoutAbacusInitial() {
    abacusState.forEach((row) => {
      const w = row.rodEl.getBoundingClientRect().width || 300;
      const rightStart = Math.max(BEADS_PER_ROW * BEAD_W, w - BEAD_W);
      row.beads.forEach((bead, i) => {
        bead.x = i < 2 ? i * BEAD_W : rightStart - (BEADS_PER_ROW - 1 - i) * BEAD_W;
        bead.el.style.transform = `translateX(${bead.x}px)`;
      });
    });
  }

  function bindAbacusEvents() {
    abacusState.forEach((row) => {
      row.rodEl.addEventListener('pointerdown', (e) => {
        const rect = row.rodEl.getBoundingClientRect();
        const px = e.clientX - rect.left;
        // Find nearest bead
        let bestIdx = -1;
        let bestDist = 34;
        row.beads.forEach((b, i) => {
          const d = Math.abs(px - (b.x + BEAD_W / 2));
          if (d < bestDist) { bestDist = d; bestIdx = i; }
        });
        if (bestIdx !== -1) {
          row.draggingIdx = bestIdx;
          row.lastX = px;
          row.rodEl.setPointerCapture(e.pointerId);
        }
      });

      row.rodEl.addEventListener('pointermove', (e) => {
        if (row.draggingIdx === -1) return;
        const rect = row.rodEl.getBoundingClientRect();
        const w = rect.width;
        const px = e.clientX - rect.left;
        const dx = px - row.lastX;
        row.lastX = px;

        const idx = row.draggingIdx;
        const minX = idx * BEAD_W;
        const maxX = Math.max(minX, w - (BEADS_PER_ROW - idx) * BEAD_W);
        const prevX = row.beads[idx].x;
        let targetX = Math.max(minX, Math.min(maxX, prevX + dx));
        row.beads[idx].x = targetX;

        let clacked = false;
        // Push beads to the right
        for (let i = idx + 1; i < BEADS_PER_ROW; i++) {
          if (row.beads[i].x < row.beads[i - 1].x + BEAD_W) {
            if (row.beads[i].x - (row.beads[i - 1].x + BEAD_W) < -1.5) clacked = true;
            row.beads[i].x = row.beads[i - 1].x + BEAD_W;
          }
        }
        // Push beads to the left
        for (let i = idx - 1; i >= 0; i--) {
          if (row.beads[i].x > row.beads[i + 1].x - BEAD_W) {
            if (row.beads[i].x - (row.beads[i + 1].x - BEAD_W) > 1.5) clacked = true;
            row.beads[i].x = row.beads[i + 1].x - BEAD_W;
          }
        }

        // Edge stop clack
        if ((prevX > minX + 1 && targetX <= minX) || (prevX < maxX - 1 && targetX >= maxX)) {
          clacked = true;
        }

        row.beads.forEach((b) => { b.el.style.transform = `translateX(${b.x}px)`; });
        if (clacked && Math.abs(dx) > 1.2) {
          const pan = ((targetX / Math.max(1, w)) - 0.5) * 1.1;
          sound.playAbacusClack(Math.min(1, Math.abs(dx) / 14 + 0.35), pan);
          app.updateCounter(1);
        }
      });

      const endDrag = () => { row.draggingIdx = -1; };
      row.rodEl.addEventListener('pointerup', endDrag);
      row.rodEl.addEventListener('pointercancel', endDrag);
    });
  }

  if (abacusResetBtn) {
    abacusResetBtn.addEventListener('click', () => {
      abacusState.forEach((row, rIdx) => {
        setTimeout(() => {
          row.beads.forEach((b, i) => {
            b.el.style.transition = 'transform 190ms cubic-bezier(0.2, 1.1, 0.4, 1)';
            b.x = i * BEAD_W;
            b.el.style.transform = `translateX(${b.x}px)`;
            setTimeout(() => { b.el.style.transition = 'none'; }, 210);
          });
          sound.playAbacusClack(0.85, (rIdx - 2) * 0.2);
        }, rIdx * 55);
      });
      app.updateCounter(3);
    });
  }
  buildAbacus();
  bindAbacusEvents();

  // ===========================
  // 12. SOFT JELLY SLIME (Spring-Mesh Blob)
  // ===========================
  const slimeFrame = document.getElementById('slime-frame');
  const slimeCanvas = document.getElementById('slime-canvas');
  const slimeCtx = slimeCanvas ? slimeCanvas.getContext('2d') : null;
  const slimeSquishBtn = document.getElementById('slime-squish');
  const slimeModeBtns = Array.from(document.querySelectorAll('[data-slime-mode]'));

  let slimeMode = 'butter'; // 'butter' | 'crunch' | 'clear'
  let slimeAnimId = null;
  const SLIME_PTS = 24;
  const slimeNodes = Array.from({ length: SLIME_PTS }, (_, i) => ({
    angle: (i / SLIME_PTS) * Math.PI * 2,
    rOffset: 0,
    vr: 0
  }));
  const slimeBeads = Array.from({ length: 28 }, () => ({
    a: Math.random() * Math.PI * 2,
    d: Math.random() * 0.72,
    s: 3 + Math.random() * 4.5
  }));
  let slimeDragging = false;
  let lastSlimePt = null;
  let lastSlimeSoundTime = 0;

  function resizeSlime() {
    if (!slimeFrame || !slimeCanvas) return;
    const rect = slimeFrame.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    slimeCanvas.width = Math.floor(rect.width * dpr);
    slimeCanvas.height = Math.floor(rect.height * dpr);
  }

  function deformSlime(px, py, strength = 22) {
    const cx = slimeCanvas.width / 2;
    const cy = slimeCanvas.height / 2;
    const touchAngle = Math.atan2(py - cy, px - cx);
    slimeNodes.forEach((n) => {
      let diff = n.angle - touchAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const influence = Math.exp(-(diff * diff) * 3.5);
      n.vr += (influence * strength - (1 - influence) * strength * 0.28);
    });
  }

  function renderSlime() {
    if (app.getActiveToy() !== 'slime' || !slimeCtx) {
      slimeAnimId = null;
      return;
    }
    const w = slimeCanvas.width;
    const h = slimeCanvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const baseR = Math.min(w, h) * 0.34;
    slimeCtx.clearRect(0, 0, w, h);

    // Spring-damper physics + neighbor coupling
    for (let i = 0; i < SLIME_PTS; i++) {
      const n = slimeNodes[i];
      const prev = slimeNodes[(i - 1 + SLIME_PTS) % SLIME_PTS];
      const next = slimeNodes[(i + 1) % SLIME_PTS];
      const force = -0.09 * n.rOffset + 0.045 * (prev.rOffset + next.rOffset - 2 * n.rOffset);
      n.vr = (n.vr + force) * 0.87;
    }
    slimeNodes.forEach((n) => {
      n.rOffset = Math.max(-baseR * 0.42, Math.min(baseR * 0.46, n.rOffset + n.vr));
    });

    const pts = slimeNodes.map((n) => {
      const r = baseR + n.rOffset;
      return { x: cx + Math.cos(n.angle) * r, y: cy + Math.sin(n.angle) * r };
    });

    const traceBlob = (ox = 0, oy = 0) => {
      slimeCtx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const curr = pts[i];
        const next = pts[(i + 1) % pts.length];
        const mx = (curr.x + next.x) / 2 + ox;
        const my = (curr.y + next.y) / 2 + oy;
        if (i === 0) {
          const prev = pts[pts.length - 1];
          slimeCtx.moveTo((prev.x + curr.x) / 2 + ox, (prev.y + curr.y) / 2 + oy);
        }
        slimeCtx.quadraticCurveTo(curr.x + ox, curr.y + oy, mx, my);
      }
      slimeCtx.closePath();
    };

    // Soft drop shadow
    traceBlob(6, 14);
    slimeCtx.fillStyle = 'rgba(25, 20, 15, 0.22)';
    slimeCtx.fill();

    // Slime body gradient by texture mode
    traceBlob(0, 0);
    const grad = slimeCtx.createRadialGradient(cx - baseR * 0.3, cy - baseR * 0.3, baseR * 0.1, cx, cy, baseR * 1.15);
    if (slimeMode === 'butter') {
      grad.addColorStop(0, '#FBE6C2');
      grad.addColorStop(0.55, '#EBB678');
      grad.addColorStop(1, '#C9854B');
    } else if (slimeMode === 'crunch') {
      grad.addColorStop(0, '#D9EFE2');
      grad.addColorStop(0.55, '#86B898');
      grad.addColorStop(1, '#4F7E62');
    } else {
      grad.addColorStop(0, 'rgba(235, 250, 255, 0.92)');
      grad.addColorStop(0.5, 'rgba(135, 206, 224, 0.68)');
      grad.addColorStop(1, 'rgba(65, 138, 162, 0.85)');
    }
    slimeCtx.fillStyle = grad;
    slimeCtx.fill();

    // Crunch foam beads or clear jelly micro-bubbles inside
    if (slimeMode === 'crunch' || slimeMode === 'clear') {
      slimeCtx.save();
      traceBlob(0, 0);
      slimeCtx.clip();
      slimeBeads.forEach((b, idx) => {
        const wobble = slimeNodes[idx % SLIME_PTS].rOffset * 0.55;
        const bx = cx + Math.cos(b.a) * (baseR * b.d + wobble);
        const by = cy + Math.sin(b.a) * (baseR * b.d + wobble);
        slimeCtx.beginPath();
        slimeCtx.arc(bx, by, b.s, 0, Math.PI * 2);
        slimeCtx.fillStyle = slimeMode === 'crunch' ? 'rgba(255, 252, 245, 0.82)' : 'rgba(255, 255, 255, 0.42)';
        slimeCtx.fill();
      });
      slimeCtx.restore();
    }

    // Subsurface scattering (SSS) inner rim glow + dual glossy specular highlights
    traceBlob(0, 0);
    slimeCtx.strokeStyle = slimeMode === 'clear' ? 'rgba(255, 255, 255, 0.65)' : 'rgba(255, 246, 224, 0.42)';
    slimeCtx.lineWidth = 3.2;
    slimeCtx.stroke();

    const avgShift = slimeNodes[0].rOffset * 0.25;
    slimeCtx.beginPath();
    slimeCtx.ellipse(cx - baseR * 0.28 + avgShift, cy - baseR * 0.34, baseR * 0.26, baseR * 0.11, -0.5, 0, Math.PI * 2);
    slimeCtx.fillStyle = 'rgba(255, 255, 255, 0.58)';
    slimeCtx.fill();

    slimeCtx.beginPath();
    slimeCtx.ellipse(cx + baseR * 0.32, cy + baseR * 0.36, baseR * 0.14, baseR * 0.06, -0.5, 0, Math.PI * 2);
    slimeCtx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    slimeCtx.fill();

    slimeAnimId = requestAnimationFrame(renderSlime);
  }

  if (slimeCanvas) {
    const getSlimeCoords = (e) => {
      const rect = slimeCanvas.getBoundingClientRect();
      return {
        x: (e.clientX - rect.left) * (slimeCanvas.width / rect.width),
        y: (e.clientY - rect.top) * (slimeCanvas.height / rect.height)
      };
    };

    slimeCanvas.addEventListener('pointerdown', (e) => {
      slimeDragging = true;
      slimeCanvas.setPointerCapture(e.pointerId);
      const pt = getSlimeCoords(e);
      lastSlimePt = pt;
      deformSlime(pt.x, pt.y, -26);
      const pan = ((pt.x / Math.max(1, slimeCanvas.width)) - 0.5) * 1.1;
      sound.playSlimePoke(slimeMode, pan);
      app.updateCounter(1);
      if (!slimeAnimId) slimeAnimId = requestAnimationFrame(renderSlime);
    });

    slimeCanvas.addEventListener('pointermove', (e) => {
      if (!slimeDragging || !lastSlimePt) return;
      const pt = getSlimeCoords(e);
      const dist = Math.hypot(pt.x - lastSlimePt.x, pt.y - lastSlimePt.y);
      deformSlime(pt.x, pt.y, Math.min(26, dist * 0.9));
      const now = performance.now();
      if (dist > 4 && now - lastSlimeSoundTime > 65) {
        lastSlimeSoundTime = now;
        const pan = ((pt.x / Math.max(1, slimeCanvas.width)) - 0.5) * 1.1;
        sound.playSlimeSquishMove(dist, slimeMode, pan);
      }
      lastSlimePt = pt;
    });

    const endSlime = () => { slimeDragging = false; lastSlimePt = null; };
    slimeCanvas.addEventListener('pointerup', endSlime);
    slimeCanvas.addEventListener('pointercancel', endSlime);
  }

  if (slimeSquishBtn) {
    slimeSquishBtn.addEventListener('click', () => {
      slimeNodes.forEach((n, i) => { n.vr += (i % 2 === 0 ? 18 : -14); });
      sound.playSlimePoke(slimeMode, 0);
      app.updateCounter(1);
      if (!slimeAnimId) slimeAnimId = requestAnimationFrame(renderSlime);
    });
  }

  slimeModeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      slimeMode = btn.dataset.slimeMode;
      slimeModeBtns.forEach((b) => {
        const sel = b === btn;
        b.classList.toggle('is-selected', sel);
        b.setAttribute('aria-checked', String(sel));
      });
      sound.playSlimePoke(slimeMode, 0);
    });
  });

  // ===========================
  // 13. HANJI CALLIGRAPHY INK
  // ===========================
  const inkFrame = document.getElementById('ink-frame');
  const inkCanvas = document.getElementById('ink-canvas');
  const inkCtx = inkCanvas ? inkCanvas.getContext('2d') : null;
  const inkClearBtn = document.getElementById('ink-clear');
  const inkModeBtns = Array.from(document.querySelectorAll('[data-ink-mode]'));

  let inkMode = 'sumi'; // 'sumi' | 'gold' | 'water'
  let inkDrawing = false;
  let lastInkPt = null;
  let lastInkWidth = 14;
  let waterFadeAnimId = null;

  function resizeInk() {
    if (!inkFrame || !inkCanvas) return;
    const rect = inkFrame.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    inkCanvas.width = Math.floor(rect.width * dpr);
    inkCanvas.height = Math.floor(rect.height * dpr);
  }

  function stepWaterFade() {
    if (app.getActiveToy() !== 'ink' || inkMode !== 'water' || !inkCtx) {
      waterFadeAnimId = null;
      return;
    }
    // Slowly evaporate water-brush strokes like magic water-writing paper (수사지)
    inkCtx.save();
    inkCtx.globalCompositeOperation = 'destination-out';
    inkCtx.fillStyle = 'rgba(0, 0, 0, 0.012)';
    inkCtx.fillRect(0, 0, inkCanvas.width, inkCanvas.height);
    inkCtx.restore();
    waterFadeAnimId = requestAnimationFrame(stepWaterFade);
  }

  if (inkCanvas && inkCtx) {
    const getInkCoords = (e) => {
      const rect = inkCanvas.getBoundingClientRect();
      return {
        x: (e.clientX - rect.left) * (inkCanvas.width / rect.width),
        y: (e.clientY - rect.top) * (inkCanvas.height / rect.height)
      };
    };

    const strokeColor = () => {
      const isNight = document.body.getAttribute('data-theme') === 'night';
      if (inkMode === 'gold') return '#C99B3B';
      if (inkMode === 'water') return isNight ? 'rgba(130, 175, 195, 0.72)' : 'rgba(54, 78, 92, 0.68)';
      return isNight ? '#E7DFD1' : '#1E1C19';
    };

    inkCanvas.addEventListener('pointerdown', (e) => {
      inkDrawing = true;
      inkCanvas.setPointerCapture(e.pointerId);
      const pt = getInkCoords(e);
      lastInkPt = pt;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      lastInkWidth = 14 * dpr;

      // Initial ink drop
      inkCtx.beginPath();
      inkCtx.arc(pt.x, pt.y, lastInkWidth * 0.45, 0, Math.PI * 2);
      inkCtx.fillStyle = strokeColor();
      inkCtx.fill();

      sound.startBrush();
      app.updateCounter(1);
      if (inkMode === 'water' && !waterFadeAnimId) waterFadeAnimId = requestAnimationFrame(stepWaterFade);
    });

    inkCanvas.addEventListener('pointermove', (e) => {
      if (!inkDrawing || !lastInkPt) return;
      const pt = getInkCoords(e);
      const dist = Math.hypot(pt.x - lastInkPt.x, pt.y - lastInkPt.y);
      if (dist < 1.5) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      // Slower = thicker ink; faster = tapered dry-brush
      const targetW = Math.max(3 * dpr, Math.min(20 * dpr, (22 - dist * 0.45) * dpr));
      lastInkWidth = lastInkWidth * 0.65 + targetW * 0.35;

      inkCtx.lineCap = 'round';
      inkCtx.lineJoin = 'round';
      inkCtx.strokeStyle = strokeColor();

      // Authentic dry-brush split bristles (갈필) on fast strokes vs rich solid ink on slow strokes
      if (dist > 11 * dpr) {
        const nx = -(pt.y - lastInkPt.y) / dist;
        const ny = (pt.x - lastInkPt.x) / dist;
        [-0.48, -0.24, 0, 0.24, 0.48].forEach((off, idx) => {
          const ox = nx * lastInkWidth * off;
          const oy = ny * lastInkWidth * off;
          inkCtx.beginPath();
          inkCtx.moveTo(lastInkPt.x + ox, lastInkPt.y + oy);
          inkCtx.lineTo(pt.x + ox, pt.y + oy);
          inkCtx.lineWidth = Math.max(1.2 * dpr, lastInkWidth * (idx === 2 ? 0.22 : 0.14));
          inkCtx.globalAlpha = idx === 2 ? 0.85 : 0.62;
          inkCtx.stroke();
        });
        inkCtx.globalAlpha = 1;
      } else {
        inkCtx.lineWidth = lastInkWidth;
        inkCtx.beginPath();
        inkCtx.moveTo(lastInkPt.x, lastInkPt.y);
        inkCtx.lineTo(pt.x, pt.y);
        inkCtx.stroke();
        if (dist < 8 * dpr) {
          inkCtx.globalAlpha = 0.14;
          inkCtx.lineWidth = lastInkWidth * 1.48;
          inkCtx.stroke();
          inkCtx.globalAlpha = 1;
        }
      }

      sound.updateBrush(dist, inkMode === 'water');
      lastInkPt = pt;
    });

    const endInk = () => {
      if (!inkDrawing) return;
      inkDrawing = false;
      lastInkPt = null;
      sound.stopBrush();
    };
    inkCanvas.addEventListener('pointerup', endInk);
    inkCanvas.addEventListener('pointercancel', endInk);
  }

  if (inkClearBtn && inkCtx) {
    inkClearBtn.addEventListener('click', () => {
      inkCtx.clearRect(0, 0, inkCanvas.width, inkCanvas.height);
      sound.playSheetCrinkle();
      app.updateCounter(1);
    });
  }

  inkModeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      inkMode = btn.dataset.inkMode;
      inkModeBtns.forEach((b) => {
        const sel = b === btn;
        b.classList.toggle('is-selected', sel);
        b.setAttribute('aria-checked', String(sel));
      });
      if (inkMode === 'water' && !waterFadeAnimId) waterFadeAnimId = requestAnimationFrame(stepWaterFade);
      sound.playUiTap();
    });
  });

  // ===========================
  // 14. WOODEN DICE TRAY
  // ===========================
  const diceFrame = document.getElementById('dice-frame');
  const diceCanvas = document.getElementById('dice-canvas');
  const diceCtx = diceCanvas ? diceCanvas.getContext('2d') : null;
  const diceRollBtn = document.getElementById('dice-roll');
  const diceCountBtn = document.getElementById('dice-count');
  const diceSumEl = document.getElementById('dice-sum');
  const diceDetailEl = document.getElementById('dice-detail');
  const diceMatBtns = Array.from(document.querySelectorAll('[data-dice-mat]'));

  let diceMaterial = 'wood'; // 'wood' | 'stone' | 'glass'
  let diceCount = 2;
  let diceList = [];
  let diceAnimId = null;
  let diceSwipeStart = null;

  const PIP_MAP = {
    1: [[0, 0]],
    2: [[-0.26, -0.26], [0.26, 0.26]],
    3: [[-0.26, -0.26], [0, 0], [0.26, 0.26]],
    4: [[-0.26, -0.26], [0.26, -0.26], [-0.26, 0.26], [0.26, 0.26]],
    5: [[-0.26, -0.26], [0.26, -0.26], [0, 0], [-0.26, 0.26], [0.26, 0.26]],
    6: [[-0.26, -0.28], [0.26, -0.28], [-0.26, 0], [0.26, 0], [-0.26, 0.28], [0.26, 0.28]]
  };

  function resizeDice() {
    if (!diceFrame || !diceCanvas) return;
    const rect = diceFrame.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const nw = Math.floor(rect.width * dpr);
    const nh = Math.floor(rect.height * dpr);
    if (diceCanvas.width !== nw || diceCanvas.height !== nh) {
      diceCanvas.width = nw;
      diceCanvas.height = nh;
    }
    if (diceList.length === 0) rollDice(0, 0);
    else if (!diceAnimId) renderDice();
  }

  function rollDice(dirX = 0, dirY = 0) {
    const w = diceCanvas.width || 320;
    const h = diceCanvas.height || 360;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = Math.min(w, h) * 0.2;
    diceList = Array.from({ length: diceCount }, (_, i) => {
      const spread = (i - (diceCount - 1) / 2) * (size * 1.45);
      const speed = (12 + Math.random() * 8) * dpr;
      const angle = (dirX || dirY) ? Math.atan2(dirY, dirX) + (Math.random() - 0.5) * 0.7 : Math.random() * Math.PI * 2;
      return {
        x: Math.max(size, Math.min(w - size, w / 2 + spread)),
        y: h / 2 + (Math.random() - 0.5) * 30 * dpr,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.45,
        size,
        val: 1 + Math.floor(Math.random() * 6),
        settled: false
      };
    });
    sound.playDiceHit(diceMaterial, 0.9, 0, true);
    app.updateCounter(1);
    if (diceDetailEl) diceDetailEl.textContent = '데굴데굴 굴러가는 중...';
    if (!diceAnimId) diceAnimId = requestAnimationFrame(renderDice);
  }

  function renderDice() {
    if (app.getActiveToy() !== 'dice' || !diceCtx) {
      diceAnimId = null;
      return;
    }
    const w = diceCanvas.width;
    const h = diceCanvas.height;
    diceCtx.clearRect(0, 0, w, h);

    // Subtle gold-stitched felt tray inner border
    diceCtx.save();
    diceCtx.setLineDash([7, 6]);
    diceCtx.strokeStyle = 'rgba(232, 198, 134, 0.24)';
    diceCtx.lineWidth = 2;
    diceCtx.beginPath();
    diceCtx.roundRect(14, 14, w - 28, h - 28, 14);
    diceCtx.stroke();
    diceCtx.restore();

    let anyMoving = false;
    diceList.forEach((d) => {
      const half = d.size / 2;
      d.x += d.vx;
      d.y += d.vy;
      d.rot += d.vrot;
      d.vx *= 0.945;
      d.vy *= 0.945;
      d.vrot *= 0.935;

      const speed = Math.hypot(d.vx, d.vy);
      if (speed > 2.4 && Math.random() < 0.22) {
        d.val = 1 + Math.floor(Math.random() * 6);
      }

      const pan = ((d.x / Math.max(1, w)) - 0.5) * 1.1;
      if (d.x - half < 8) { d.x = half + 8; d.vx = Math.abs(d.vx) * 0.78; d.vrot *= -0.9; sound.playDiceHit(diceMaterial, Math.min(1, speed / 18), pan, false); }
      if (d.x + half > w - 8) { d.x = w - half - 8; d.vx = -Math.abs(d.vx) * 0.78; d.vrot *= -0.9; sound.playDiceHit(diceMaterial, Math.min(1, speed / 18), pan, false); }
      if (d.y - half < 8) { d.y = half + 8; d.vy = Math.abs(d.vy) * 0.78; sound.playDiceHit(diceMaterial, Math.min(1, speed / 18), pan, false); }
      if (d.y + half > h - 8) { d.y = h - half - 8; d.vy = -Math.abs(d.vy) * 0.78; sound.playDiceHit(diceMaterial, Math.min(1, speed / 18), pan, false); }

      if (speed > 0.35 || Math.abs(d.vrot) > 0.015) anyMoving = true;
      else { d.vx = 0; d.vy = 0; d.vrot = 0; d.settled = true; }
    });

    // Dice-to-dice collisions
    for (let i = 0; i < diceList.length; i++) {
      for (let j = i + 1; j < diceList.length; j++) {
        const a = diceList[i];
        const b = diceList[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minDist = a.size * 1.05;
        if (dist > 0 && dist < minDist) {
          const nx = dx / dist;
          const ny = dy / dist;
          const push = (minDist - dist) / 2;
          a.x -= nx * push; a.y -= ny * push;
          b.x += nx * push; b.y += ny * push;
          const dvx = a.vx - b.vx;
          const dvy = a.vy - b.vy;
          const dot = dvx * nx + dvy * ny;
          if (dot > 0) {
            a.vx -= dot * nx * 0.85; a.vy -= dot * ny * 0.85;
            b.vx += dot * nx * 0.85; b.vy += dot * ny * 0.85;
            sound.playDiceHit(diceMaterial, Math.min(1, dot / 14), ((a.x / Math.max(1, w)) - 0.5), true);
          }
        }
      }
    }

    // Draw dice
    diceList.forEach((d) => {
      diceCtx.save();
      diceCtx.translate(d.x, d.y);
      diceCtx.rotate(d.rot);
      const s = d.size;
      const r = s * 0.18;

      // Cast shadow on felt
      diceCtx.fillStyle = 'rgba(10, 22, 16, 0.36)';
      diceCtx.beginPath();
      diceCtx.roundRect(-s / 2 + 5, -s / 2 + 7, s, s, r);
      diceCtx.fill();

      // Die body by material
      const grad = diceCtx.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2);
      if (diceMaterial === 'wood') {
        grad.addColorStop(0, '#E8CCA0');
        grad.addColorStop(1, '#B3824C');
      } else if (diceMaterial === 'stone') {
        grad.addColorStop(0, '#F4F2EE');
        grad.addColorStop(1, '#C5C0B8');
      } else {
        grad.addColorStop(0, 'rgba(220, 248, 255, 0.88)');
        grad.addColorStop(1, 'rgba(120, 188, 208, 0.72)');
      }
      diceCtx.fillStyle = grad;
      diceCtx.beginPath();
      diceCtx.roundRect(-s / 2, -s / 2, s, s, r);
      diceCtx.fill();
      diceCtx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
      diceCtx.lineWidth = 2;
      diceCtx.stroke();

      // Carved recessed pips with subtle bottom-rim highlight
      const pips = PIP_MAP[d.val] || PIP_MAP[1];
      pips.forEach(([px, py]) => {
        const pr = s * 0.088;
        diceCtx.beginPath();
        diceCtx.arc(px * s + 1, py * s + 1.2, pr, 0, Math.PI * 2);
        diceCtx.fillStyle = 'rgba(255, 255, 255, 0.32)';
        diceCtx.fill();

        diceCtx.beginPath();
        diceCtx.arc(px * s, py * s, pr, 0, Math.PI * 2);
        diceCtx.fillStyle = d.val === 1 ? '#C63D24' : diceMaterial === 'glass' ? '#173A4A' : '#26211C';
        diceCtx.fill();
      });
      diceCtx.restore();
    });

    if (!anyMoving && diceList.length) {
      const sum = diceList.reduce((acc, d) => acc + d.val, 0);
      if (diceSumEl) diceSumEl.textContent = String(sum);
      if (diceDetailEl) diceDetailEl.textContent = diceList.map((d) => d.val).join(' + ');
      diceAnimId = null;
      return;
    }

    diceAnimId = requestAnimationFrame(renderDice);
  }

  if (diceCanvas) {
    diceCanvas.addEventListener('pointerdown', (e) => {
      diceSwipeStart = { x: e.clientX, y: e.clientY };
    });
    diceCanvas.addEventListener('pointerup', (e) => {
      if (!diceSwipeStart) return;
      const dx = e.clientX - diceSwipeStart.x;
      const dy = e.clientY - diceSwipeStart.y;
      diceSwipeStart = null;
      rollDice(dx, dy);
    });
  }

  if (diceRollBtn) diceRollBtn.addEventListener('click', () => rollDice(0, 0));
  if (diceCountBtn) {
    diceCountBtn.addEventListener('click', () => {
      diceCount = (diceCount % 3) + 1;
      diceCountBtn.textContent = `${diceCount}개`;
      rollDice(0, 0);
    });
  }
  diceMatBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      diceMaterial = btn.dataset.diceMat;
      diceMatBtns.forEach((b) => {
        const sel = b === btn;
        b.classList.toggle('is-selected', sel);
        b.setAttribute('aria-checked', String(sel));
      });
      rollDice(0, 0);
    });
  });

  // ===========================
  // 15. HAND-CRANK MUSIC BOX
  // ===========================
  const mbCrankPad = document.getElementById('mb-crank-pad');
  const mbCrankArm = document.getElementById('mb-crank-arm');
  const mbPins = document.getElementById('mb-pins');
  const mbComb = document.getElementById('mb-comb');
  const mbProgressBar = document.getElementById('mb-progress-bar');
  const mbAutoBtn = document.getElementById('mb-auto');
  const mbSongBtns = Array.from(document.querySelectorAll('[data-mb-song]'));

  const MB_SONGS = {
    twinkle: [523.25, 523.25, 783.99, 783.99, 880.00, 880.00, 783.99, 698.46, 698.46, 659.25, 659.25, 587.33, 587.33, 523.25],
    canon: [659.25, 587.33, 523.25, 493.88, 440.00, 392.00, 440.00, 493.88, 523.25, 659.25, 783.99, 659.25, 698.46, 587.33, 523.25],
    lullaby: [659.25, 659.25, 783.99, 659.25, 659.25, 783.99, 659.25, 783.99, 1046.5, 987.77, 880.00, 880.00, 783.99, 587.33, 659.25, 698.46, 587.33]
  };

  let mbSong = 'twinkle';
  let mbAngle = 0;
  let mbAccumDeg = 0;
  let mbNoteIdx = 0;
  let mbDragging = false;
  let mbPrevAngle = 0;
  let mbAutoOn = false;
  let mbAutoId = null;
  const mbTeeth = [];

  if (mbComb) {
    for (let i = 0; i < 12; i++) {
      const t = document.createElement('span');
      t.className = 'mb-tooth';
      mbComb.appendChild(t);
      mbTeeth.push(t);
    }
  }

  function advanceMusicBox(deltaDeg) {
    mbAngle += deltaDeg;
    if (mbCrankArm) mbCrankArm.style.transform = `rotate(${mbAngle}deg)`;
    if (mbPins) mbPins.style.backgroundPosition = `0px ${mbAngle * 0.6}px, 11px ${mbAngle * 0.6 + 7}px`;

    mbAccumDeg += Math.abs(deltaDeg);
    if (mbAccumDeg >= 36) {
      mbAccumDeg -= 36;
      const notes = MB_SONGS[mbSong] || MB_SONGS.twinkle;
      const dir = deltaDeg >= 0 ? 1 : -1;
      const hz = notes[mbNoteIdx];
      mbNoteIdx = (mbNoteIdx + dir + notes.length) % notes.length;
      if (mbProgressBar) mbProgressBar.style.width = `${((mbNoteIdx + 1) / notes.length) * 100}%`;

      const toothIdx = Math.min(11, Math.max(0, Math.round(((hz - 380) / 700) * 11)));
      const pan = ((toothIdx / 11) - 0.5) * 0.9;
      sound.playMusicBoxNote(hz, pan);
      app.updateCounter(1);

      if (mbTeeth[toothIdx]) {
        mbTeeth[toothIdx].classList.add('is-lit');
        setTimeout(() => mbTeeth[toothIdx].classList.remove('is-lit'), 160);
      }
    } else if (Math.abs(deltaDeg) > 4 && Math.random() < 0.25) {
      sound.playCrankGearTick();
    }
  }

  if (mbCrankPad) {
    const getCrankAngle = (e) => {
      const rect = mbCrankPad.getBoundingClientRect();
      return Math.atan2(e.clientY - (rect.top + rect.height / 2), e.clientX - (rect.left + rect.width / 2)) * (180 / Math.PI);
    };
    mbCrankPad.addEventListener('pointerdown', (e) => {
      mbDragging = true;
      mbCrankPad.setPointerCapture(e.pointerId);
      mbPrevAngle = getCrankAngle(e);
    });
    mbCrankPad.addEventListener('pointermove', (e) => {
      if (!mbDragging) return;
      const cur = getCrankAngle(e);
      let d = cur - mbPrevAngle;
      if (d > 180) d -= 360;
      if (d < -180) d += 360;
      mbPrevAngle = cur;
      advanceMusicBox(d);
    });
    const endCrank = () => { mbDragging = false; };
    mbCrankPad.addEventListener('pointerup', endCrank);
    mbCrankPad.addEventListener('pointercancel', endCrank);
  }

  function stepAutoMusicBox() {
    if (!mbAutoOn || app.getActiveToy() !== 'musicbox') {
      mbAutoId = null;
      return;
    }
    advanceMusicBox(1.9);
    mbAutoId = requestAnimationFrame(stepAutoMusicBox);
  }

  if (mbAutoBtn) {
    mbAutoBtn.addEventListener('click', () => {
      mbAutoOn = !mbAutoOn;
      mbAutoBtn.setAttribute('aria-pressed', String(mbAutoOn));
      sound.playUiTap();
      if (mbAutoOn && !mbAutoId) mbAutoId = requestAnimationFrame(stepAutoMusicBox);
    });
  }

  mbSongBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      mbSong = btn.dataset.mbSong;
      mbNoteIdx = 0;
      mbSongBtns.forEach((b) => {
        const sel = b === btn;
        b.classList.toggle('is-selected', sel);
        b.setAttribute('aria-checked', String(sel));
      });
      sound.playMusicBoxNote(MB_SONGS[mbSong][0], 0);
    });
  });

  // ===========================
  // 16. INTERACTIVE CAMPFIRE (불멍)
  // ===========================
  const fireFrame = document.getElementById('fire-frame');
  const fireCanvas = document.getElementById('fire-canvas');
  const fireCtx = fireCanvas ? fireCanvas.getContext('2d') : null;
  const fireAddLogBtn = document.getElementById('fire-add-log');
  const fireCrackleAutoBtn = document.getElementById('fire-crackle-auto');
  const fireModeBtns = Array.from(document.querySelectorAll('[data-fire-mode]'));

  let fireMode = 'warm'; // 'warm' | 'magic' | 'star'
  let fireCrackleAuto = true;
  let fireAnimId = null;
  let fireIntensity = 1.0;
  let lastAutoCrackle = 0;
  const fireSparks = [];

  if (fireCrackleAutoBtn) {
    fireCrackleAutoBtn.addEventListener('click', () => {
      fireCrackleAuto = !fireCrackleAuto;
      fireCrackleAutoBtn.setAttribute('aria-pressed', String(fireCrackleAuto));
      sound.playUiTap();
    });
  }

  function resizeFire() {
    if (!fireFrame || !fireCanvas) return;
    const rect = fireFrame.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    fireCanvas.width = Math.floor(rect.width * dpr);
    fireCanvas.height = Math.floor(rect.height * dpr);
  }

  function spawnFireSparks(x, y, count = 12) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    for (let i = 0; i < count; i++) {
      fireSparks.push({
        x: x + (Math.random() - 0.5) * 24 * dpr,
        y: y + (Math.random() - 0.5) * 16 * dpr,
        vx: (Math.random() - 0.5) * 3.4 * dpr,
        vy: -(2.2 + Math.random() * 4.5) * dpr,
        life: 1.0,
        size: (2 + Math.random() * 3.2) * dpr
      });
    }
    if (fireSparks.length > 120) fireSparks.splice(0, fireSparks.length - 120);
  }

  function getFirePalette() {
    if (fireMode === 'magic') return { outer: 'rgba(42, 180, 145, 0.72)', mid: 'rgba(110, 235, 195, 0.85)', core: '#ECFFF8', spark: '#7CF6CE' };
    if (fireMode === 'star') return { outer: 'rgba(110, 95, 210, 0.72)', mid: 'rgba(235, 185, 110, 0.85)', core: '#FFF7E0', spark: '#FFD98E' };
    return { outer: 'rgba(220, 74, 30, 0.78)', mid: 'rgba(248, 154, 48, 0.88)', core: '#FFF2B8', spark: '#FFB85C' };
  }

  function renderFire() {
    if (app.getActiveToy() !== 'fire' || !fireCtx) {
      fireAnimId = null;
      return;
    }
    const w = fireCanvas.width;
    const h = fireCanvas.height;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const now = performance.now() * 0.004;
    const pal = getFirePalette();
    fireIntensity += (1.0 - fireIntensity) * 0.03;

    fireCtx.clearRect(0, 0, w, h);

    // Ambient warm hearth glow
    const glow = fireCtx.createRadialGradient(w / 2, h * 0.74, 10, w / 2, h * 0.72, w * 0.55 * fireIntensity);
    glow.addColorStop(0, pal.outer);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    fireCtx.globalAlpha = 0.28;
    fireCtx.fillStyle = glow;
    fireCtx.fillRect(0, 0, w, h);
    fireCtx.globalAlpha = 1;

    // Pulsing glowing charcoal ember bed under the logs
    const emberPulse = 0.65 + Math.sin(now * 1.7) * 0.18;
    const bedGrad = fireCtx.createRadialGradient(w / 2, h * 0.83, 6 * dpr, w / 2, h * 0.83, 88 * dpr * fireIntensity);
    bedGrad.addColorStop(0, pal.mid);
    bedGrad.addColorStop(0.5, pal.outer);
    bedGrad.addColorStop(1, 'rgba(0,0,0,0)');
    fireCtx.globalAlpha = 0.55 * emberPulse;
    fireCtx.fillStyle = bedGrad;
    fireCtx.beginPath();
    fireCtx.ellipse(w / 2, h * 0.83, 92 * dpr, 24 * dpr, 0, 0, Math.PI * 2);
    fireCtx.fill();
    fireCtx.globalAlpha = 1;

    // Crossed charred firewood logs with glowing ember fissures
    fireCtx.save();
    fireCtx.translate(w / 2, h * 0.80);
    [-0.24, 0.24].forEach((ang, idx) => {
      fireCtx.save();
      fireCtx.rotate(ang);
      const lg = fireCtx.createLinearGradient(0, -14 * dpr, 0, 14 * dpr);
      lg.addColorStop(0, idx === 0 ? '#5C3A24' : '#4A2D1B');
      lg.addColorStop(1, '#1E1109');
      fireCtx.fillStyle = lg;
      fireCtx.beginPath();
      fireCtx.roundRect(-74 * dpr, -12 * dpr, 148 * dpr, 24 * dpr, 10 * dpr);
      fireCtx.fill();

      // Glowing hot fissures along the charred bark
      fireCtx.strokeStyle = pal.spark;
      fireCtx.globalAlpha = 0.45 * emberPulse * fireIntensity;
      fireCtx.lineWidth = 1.8 * dpr;
      fireCtx.beginPath();
      fireCtx.moveTo(-28 * dpr, -2 * dpr);
      fireCtx.lineTo(-4 * dpr, 3 * dpr);
      fireCtx.lineTo(24 * dpr, -1 * dpr);
      fireCtx.stroke();
      fireCtx.globalAlpha = 1;
      fireCtx.restore();
    });
    fireCtx.restore();

    // Layered animated flame tongues
    const drawFlame = (ox, scale, color, phase) => {
      const sway = Math.sin(now * 1.4 + phase) * 10 * dpr;
      const fh = (105 + Math.sin(now * 2.3 + phase) * 14) * dpr * scale * fireIntensity;
      const fw = 46 * dpr * scale;
      const baseX = w / 2 + ox * dpr;
      const baseY = h * 0.78;

      fireCtx.beginPath();
      fireCtx.moveTo(baseX - fw, baseY);
      fireCtx.quadraticCurveTo(baseX - fw * 0.9, baseY - fh * 0.55, baseX + sway, baseY - fh);
      fireCtx.quadraticCurveTo(baseX + fw * 0.9, baseY - fh * 0.55, baseX + fw, baseY);
      fireCtx.closePath();
      fireCtx.fillStyle = color;
      fireCtx.fill();
    };

    drawFlame(-16, 0.85, pal.outer, 0.7);
    drawFlame(16, 0.82, pal.outer, 2.1);
    drawFlame(0, 1.05, pal.outer, 0);
    drawFlame(0, 0.78, pal.mid, 1.3);
    drawFlame(0, 0.46, pal.core, 2.8);

    // Ambient gentle rising sparks + cozy automatic hearth crackle
    if (Math.random() < 0.14 * fireIntensity) {
      spawnFireSparks(w / 2 + (Math.random() - 0.5) * 50 * dpr, h * 0.68, 1);
    }
    const nowMs = performance.now();
    if (fireCrackleAuto && nowMs - lastAutoCrackle > 900 + Math.random() * 1400) {
      lastAutoCrackle = nowMs;
      if (sound.ctx && sound.ctx.state === 'running') {
        sound._playFireCrackle(0.55 * fireIntensity);
      }
    }

    for (let i = fireSparks.length - 1; i >= 0; i--) {
      const s = fireSparks[i];
      s.x += s.vx + Math.sin(now + i) * 0.6;
      s.y += s.vy;
      s.vy *= 0.985;
      s.life -= 0.016;
      if (s.life <= 0) { fireSparks.splice(i, 1); continue; }
      fireCtx.beginPath();
      fireCtx.arc(s.x, s.y, s.size * s.life, 0, Math.PI * 2);
      fireCtx.fillStyle = pal.spark;
      fireCtx.globalAlpha = s.life;
      fireCtx.fill();
      fireCtx.globalAlpha = 1;
    }

    fireAnimId = requestAnimationFrame(renderFire);
  }

  if (fireCanvas) {
    fireCanvas.addEventListener('pointerdown', (e) => {
      const rect = fireCanvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) * (fireCanvas.width / rect.width);
      const y = (e.clientY - rect.top) * (fireCanvas.height / rect.height);
      const pan = ((x / Math.max(1, fireCanvas.width)) - 0.5) * 1.1;
      fireIntensity = Math.min(1.55, fireIntensity + 0.25);
      spawnFireSparks(x, y, 16);
      sound.playFireSpark(pan, false);
      app.updateCounter(1);
      if (!fireAnimId) fireAnimId = requestAnimationFrame(renderFire);
    });
  }

  if (fireAddLogBtn) {
    fireAddLogBtn.addEventListener('click', () => {
      fireIntensity = 1.6;
      if (fireCanvas) spawnFireSparks(fireCanvas.width / 2, fireCanvas.height * 0.72, 26);
      sound.playFireSpark(0, true);
      app.updateCounter(2);
      if (!fireAnimId) fireAnimId = requestAnimationFrame(renderFire);
    });
  }

  fireModeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      fireMode = btn.dataset.fireMode;
      fireModeBtns.forEach((b) => {
        const sel = b === btn;
        b.classList.toggle('is-selected', sel);
        b.setAttribute('aria-checked', String(sel));
      });
      sound.playFireSpark(0, false);
    });
  });

  // Hook into toy switching for canvas sizing & animation loops
  app.onToyChangeCallbacks.push((target) => {
    if (target === 'pond') {
      requestAnimationFrame(() => {
        resizePond();
        if (!pondAnimId) pondAnimId = requestAnimationFrame(renderPond);
      });
    } else if (target === 'cradle') {
      requestAnimationFrame(() => {
        resizeCradle();
        if (pendulums.every((p) => Math.abs(p.a) < 0.01 && Math.abs(p.v) < 0.01)) {
          pendulums[0].a = -0.65;
        }
        if (!cradleAnimId) cradleAnimId = requestAnimationFrame(renderCradle);
      });
    } else if (target === 'tear') {
      requestAnimationFrame(() => renderTearSheet());
    } else if (target === 'abacus') {
      requestAnimationFrame(() => layoutAbacusInitial());
    } else if (target === 'slime') {
      requestAnimationFrame(() => {
        resizeSlime();
        if (!slimeAnimId) slimeAnimId = requestAnimationFrame(renderSlime);
      });
    } else if (target === 'ink') {
      requestAnimationFrame(() => resizeInk());
    } else if (target === 'dice') {
      requestAnimationFrame(() => {
        resizeDice();
        if (!diceAnimId) diceAnimId = requestAnimationFrame(renderDice);
      });
    } else if (target === 'musicbox') {
      if (mbAutoOn && !mbAutoId) mbAutoId = requestAnimationFrame(stepAutoMusicBox);
    } else if (target === 'fire') {
      requestAnimationFrame(() => {
        resizeFire();
        if (!fireAnimId) fireAnimId = requestAnimationFrame(renderFire);
      });
    }
  });

  window.addEventListener('resize', () => {
    if (app.getActiveToy() === 'pond') resizePond();
    if (app.getActiveToy() === 'cradle') resizeCradle();
    if (app.getActiveToy() === 'abacus') layoutAbacusInitial();
    if (app.getActiveToy() === 'slime') resizeSlime();
    if (app.getActiveToy() === 'ink') resizeInk();
    if (app.getActiveToy() === 'dice') resizeDice();
    if (app.getActiveToy() === 'fire') resizeFire();
  });
})();
