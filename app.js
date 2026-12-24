(() => {
  'use strict';
  const sound = window.fidgetSound;
  const $ = (id) => document.getElementById(id);
  const all = (q, root = document) => [...root.querySelectorAll(q)];
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (_) { return d; } };
  const keep = (k, v) => { try { localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); } catch (_) {} };

  // 서랍에 든 물건. wide: 두 칸짜리, fresh: 처음 열 때까지 '새로' 표시
  const GROUPS = [['hand', '손장난'], ['move', '움직임'], ['sound', '소리'], ['calm', '바라보기']];
  const TOYS = [
    ['bubble', '뽁뽁이', 'hand'], ['keys', '키캡', 'hand', 'wide'], ['soap', '비누 깎기', 'hand', 'fresh'], ['slime', '슬라임', 'hand'], ['zip', '지퍼', 'hand', 'fresh'], ['cube', '큐브', 'hand', 'fresh'], ['switches', '스위치', 'hand'], ['safe', '금고', 'hand'],
    ['spinner', '스피너', 'move'], ['marble', '구슬 길', 'move', 'wide', 'fresh'], ['windup', '태엽', 'move', 'fresh'], ['dice', '주사위', 'move'], ['cradle', '진자', 'move'],
    ['bowl', '싱잉볼', 'sound', 'fresh'], ['kalimba', '칼림바', 'sound'], ['musicbox', '오르골', 'sound'],
    ['garden', '화분', 'calm', 'fresh'], ['magnet', '자석', 'calm', 'fresh'], ['sand', '모래', 'calm'], ['pond', '연못', 'calm'], ['ink', '먹물', 'calm'], ['fire', '불멍', 'calm']
  ].map(([id, name, group, ...o]) => ({ id, name, group, wide: o.includes('wide'), fresh: o.includes('fresh') }));
  const NAME = Object.fromEntries(TOYS.map((t) => [t.id, t.name]));
  const VER = '22';

  // ---------- 알림과 만진 횟수 ----------
  const COUNT_KEY = 'fidget_desk_count_v1';
  let taps = parseInt(load(COUNT_KEY, 0), 10) || 0, toastTimer = 0;
  const showTaps = () => { $('tap-count').textContent = taps.toLocaleString('ko-KR'); };
  showTaps();
  function toast(msg) { const t = $('toast-banner'); t.textContent = msg; t.classList.add('is-visible'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('is-visible'), 2200); }

  // ---------- 설정 ----------
  const PREFS_KEY = 'fidget_desk_prefs_v3';
  const prefs = { theme: 'day', haptic: true, room: 'desk', tone: 'balanced', vol: 88, ...load(PREFS_KEY, {}) };
  const savePrefs = () => keep(PREFS_KEY, prefs);
  const THEMES = { day: ['#2F6F6B', '낮 작업대'], night: ['#14272F', '밤 작업대'], moss: ['#A9C48F', '숲 작업대'] };
  const [btnLoop, btnMixer, btnHaptic, btnSound, btnTheme] = ['btn-loop', 'btn-mixer', 'btn-haptic', 'btn-sound', 'btn-theme'].map($);
  const ambient = all('[data-ambient]');

  function setTheme(name) {
    if (!THEMES[name]) name = 'day';
    prefs.theme = name; if (toy?.dark) name = 'night'; document.body.dataset.theme = name; btnTheme.setAttribute('aria-pressed', String(prefs.theme !== 'day'));
    document.querySelector('meta[name="theme-color"]').content = THEMES[name][0]; world?.setTheme(name);
  }
  const pick = (key, v) => all(`[data-${key}]`).forEach((b) => b.setAttribute('aria-checked', String(b.dataset[key] === v)));
  let world = null, toy = null;
  setTheme(prefs.theme); pick('room', prefs.room); pick('tone', prefs.tone);
  btnHaptic.setAttribute('aria-pressed', String(prefs.haptic)); sound.setHaptic(prefs.haptic);
  $('vol-master').value = prefs.vol; sound.setMasterVolume(prefs.vol / 100); sound.roomMode = prefs.room; sound.toneMode = prefs.tone;

  btnSound.onclick = () => { const on = btnSound.getAttribute('aria-pressed') !== 'true'; btnSound.setAttribute('aria-pressed', String(on)); sound.setEnabled(on); if (!on) world?.foley.quiet(); else sound.playUiTap(); };
  btnHaptic.onclick = () => { prefs.haptic = !prefs.haptic; btnHaptic.setAttribute('aria-pressed', String(prefs.haptic)); sound.setHaptic(prefs.haptic); savePrefs(); sound.vibrate(16); sound.playUiTap(); };
  btnTheme.onclick = () => { const o = Object.keys(THEMES); setTheme(o[(o.indexOf(prefs.theme) + 1) % o.length]); savePrefs(); toast(THEMES[prefs.theme][1]); sound.playUiTap(); };
  btnLoop.onclick = () => sound.toggleLoop((state) => {
    btnLoop.classList.toggle('is-recording', state === 'recording'); btnLoop.classList.toggle('is-playing', state === 'playing');
    btnLoop.setAttribute('aria-pressed', String(state === 'recording' || state === 'playing'));
    toast({ recording: '지금부터 6초 동안 소리를 담아요', playing: '담은 소리를 되풀이해요. 다시 누르면 멈춰요', unsupported: '이 브라우저에서는 소리를 담을 수 없어요', idle: '되풀이를 멈췄어요' }[state]);
  });

  // ---------- 배경 소리 ----------
  const openSheet = (id, on) => { $(id).hidden = !on; sound.playUiTap(); };
  btnMixer.onclick = $('home-open-mixer').onclick = () => openSheet('mixer-backdrop', true);
  $('mixer-close').onclick = () => openSheet('mixer-backdrop', false);
  $('drawer-close').onclick = () => openSheet('drawer-backdrop', false);
  for (const id of ['mixer-backdrop', 'drawer-backdrop']) $(id).addEventListener('click', (e) => { if (e.target === $(id)) openSheet(id, false); });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') { $('mixer-backdrop').hidden = $('drawer-backdrop').hidden = true; } });
  const badge = () => btnMixer.setAttribute('aria-pressed', String(sound.getActiveAmbientCount() > 0));
  function setAmbient(mix) { ambient.forEach((i) => { const v = mix[i.dataset.ambient] || 0; i.value = v; sound.setAmbientLevel(i.dataset.ambient, v / 100); }); badge(); }
  $('vol-master').oninput = (e) => { prefs.vol = +e.target.value; savePrefs(); sound.setMasterVolume(prefs.vol / 100); };
  ambient.forEach((i) => { i.oninput = () => { sound.setAmbientLevel(i.dataset.ambient, i.value / 100); badge(); }; });
  const MIX = { rainy: { rain: 72, brown: 25, wind: 20 }, camp: { brown: 20, fire: 80, wind: 25 }, focus: { rain: 30, brown: 65 }, mute: {} };
  all('[data-preset]').forEach((b) => { b.onclick = () => { setAmbient(MIX[b.dataset.preset]); sound.playUiTap(); }; });
  const setTone = (v) => { prefs.tone = v; sound.setToneMode(v); pick('tone', v); }, setRoom = (v) => { prefs.room = v; sound.setRoomMode(v); pick('room', v); };
  all('[data-tone]').forEach((b) => { b.onclick = () => { setTone(b.dataset.tone); savePrefs(); sound.playKalimba(523.25, false, 0); }; });
  all('[data-room]').forEach((b) => { b.onclick = () => { setRoom(b.dataset.room); savePrefs(); sound.playKalimba(523.25, false, 0); }; });
  function setSleep(min) {
    all('[data-sleep]').forEach((b) => b.classList.toggle('is-on', +b.dataset.sleep === min));
    sound.setSleepTimer(min, () => { ambient.forEach((i) => { i.value = 0; }); badge(); all('[data-sleep]').forEach((b) => b.classList.toggle('is-on', b.dataset.sleep === '0')); toast('배경 소리를 껐어요. 잘 자요'); });
  }
  all('[data-sleep]').forEach((b) => { b.onclick = () => { const m = +b.dataset.sleep; setSleep(m); if (m) toast(`${m}분 뒤에 배경 소리가 꺼져요`); sound.playUiTap(); }; });

  // ---------- 위쪽 소리 물결과 숨 고르기 ----------
  let breathOn = false, breathStart = 0;
  const strip = $('wave-strip'), cue = $('breath-cue'), wave = $('wave-canvas'), wx = wave.getContext('2d');
  function setBreath(on) { breathOn = on; breathStart = performance.now(); $('btn-breath').setAttribute('aria-pressed', String(on)); $('btn-breath').classList.toggle('is-on', on); strip.classList.toggle('is-breathing', on); }
  $('btn-breath').onclick = () => { setBreath(!breathOn); sound.playUiTap(); };
  let flat = false;
  function drawWave() {
    requestAnimationFrame(drawWave); if (document.hidden) return;
    const data = sound.getWaveformData(); let loud = 0; if (data) for (let i = 0; i < data.length; i += 4) loud = Math.max(loud, Math.abs(data[i] - 128));
    if (loud < 1 && !breathOn && flat) return; flat = loud < 1;
    const d = Math.min(devicePixelRatio || 1, 2), w = wave.clientWidth * d | 0, h = wave.clientHeight * d | 0; if (!w || !h) return; if (wave.width !== w || wave.height !== h) { wave.width = w; wave.height = h; }
    wx.clearRect(0, 0, w, h); const col = getComputedStyle(document.body).getPropertyValue('--wave').trim(); wx.strokeStyle = wx.fillStyle = col;
    if (breathOn) { const q = ((performance.now() - breathStart) % 8000) / 8000, on = q < .5, k = .5 - .5 * Math.cos((on ? q * 2 : 2 - q * 2) * Math.PI); cue.textContent = on ? '천천히 들이마시기' : '편안하게 내쉬기'; const bw = w * (.14 + k * .86); wx.globalAlpha = .28; wx.fillRect((w - bw) / 2, 0, bw, h); wx.globalAlpha = 1; }
    wx.globalAlpha = .75; wx.lineWidth = 1.6 * d; wx.beginPath();
    if (data && loud) for (let i = 0; i < data.length; i++) { const e = Math.sin(i / (data.length - 1) * Math.PI), y = h / 2 + (data[i] - 128) / 128 * h * e; i ? wx.lineTo(i / (data.length - 1) * w, y) : wx.moveTo(0, y); } else { wx.moveTo(0, h / 2); wx.lineTo(w, h / 2); }
    wx.stroke(); wx.globalAlpha = 1;
  }
  drawWave();

  // ---------- 도구별로 남는 것: 고른 재질, 만진 양, 모은 것 ----------
  const SAVE_KEY = 'fidget_toys_v1';
  const save = { use: {}, skin: {}, data: {}, open: {}, ...load(SAVE_KEY, {}) };
  let saveTimer = 0; const saveSoon = () => { if (!saveTimer) saveTimer = setTimeout(() => { saveTimer = 0; keep(SAVE_KEY, save); keep(COUNT_KEY, String(taps)); }, 700); };
  window.addEventListener('pagehide', () => { keep(SAVE_KEY, save); keep(COUNT_KEY, String(taps)); });
  let active = 'home';
  const store = {
    touch() { taps++; showTaps(); saveSoon(); hideFinger(); },
    // 만진 만큼 쌓이고, 다 차면 잠긴 재질이 열린다
    use(n = 1) { const id = active, before = save.use[id] || 0, now = save.use[id] = before + n; saveSoon(); for (const s of toy?.skins || []) if (s.need && before < s.need && now >= s.need) unlock(s); ring(); },
    used: () => save.use[active] || 0,
    get: (k, d) => save.data[active]?.[k] ?? d,
    set(k, v) { (save.data[active] ||= {})[k] = v; saveSoon(); },
    toast, sync: () => syncActions()
  };
  const isOpen = (s) => !s.need || (save.use[active] || 0) >= s.need;

  // ---------- 재질 고르기 ----------
  const skinBox = $('toy-skins'), actionBox = $('toy-actions');
  function drawSkins() {
    skinBox.replaceChildren(); if (!toy.skins) return;
    for (const s of toy.skins) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'skin'; b.dataset.skin = s.id; b.setAttribute('role', 'radio'); b.style.setProperty('--sw', s.sw);
      b.onclick = () => { if (!isOpen(s)) { b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope'); sound.vibrate(8); toast(`조금 더 만지면 '${s.name}' 열려요`); return; } chooseSkin(s.id); sound.playUiTap(); };
      skinBox.append(b);
    }
    ring();
  }
  function ring() {
    if (!toy?.skins) return; const used = save.use[active] || 0;
    toy.skins.forEach((s, i) => { const b = skinBox.children[i]; if (!b) return; const open = isOpen(s), prev = Math.max(0, ...toy.skins.slice(0, i).map((q) => q.need || 0)); b.classList.toggle('is-locked', !open); b.style.setProperty('--p', open ? 1 : Math.max(0, Math.min(1, (used - prev) / (s.need - prev))).toFixed(3)); b.setAttribute('aria-label', open ? s.name : `${s.name}, 아직 잠겨 있음`); });
  }
  function chooseSkin(id) { save.skin[active] = id; saveSoon(); toy.setSkin?.(id); all('.skin', skinBox).forEach((b) => b.setAttribute('aria-checked', String(b.dataset.skin === id))); world?.wake(); }
  function unlock(s) {
    ring(); const b = skinBox.querySelector(`[data-skin="${s.id}"]`); b?.classList.add('just-open'); setTimeout(() => b?.classList.remove('just-open'), 1600);
    toast(`새로 열렸어요: ${s.name}`); [0, 110, 230].forEach((d, i) => setTimeout(() => sound.playKalimba([659.3, 880, 1318.5][i], true, (i - 1) * .3), d)); sound.vibrate([12, 60, 18]);
  }
  function syncActions() {
    actionBox.replaceChildren(...(toy?.actions || []).filter((a) => !a.when || a.when()).map((a) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn small' + (a.accent ? ' accent' : ''); b.textContent = typeof a.label === 'function' ? a.label() : a.label; b.dataset.act = a.id; if (a.on) b.setAttribute('aria-pressed', String(!!a.on())); b.onclick = () => { sound.ensureContext(); world?.wake(); a.run(); if (a.on) b.setAttribute('aria-pressed', String(!!a.on())); if (typeof a.label === 'function') b.textContent = a.label(); }; return b; }));
  }

  // ---------- 처음 여는 도구: 손끝 그림이 한 번 시범을 보인다 ----------
  const finger = $('finger'); let fingerAnim = null;
  function hideFinger() { if (finger.hidden) return; fingerAnim?.cancel(); finger.hidden = true; }
  function showFinger() {
    if (save.use[active] || !toy.hint || !world || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const V = world.key.position.constructor, pts = toy.hint.map((q) => world.px(new V(...q))), at = ([x, y], s, o) => ({ transform: `translate(${x}px,${y}px) scale(${s})`, opacity: o });
    finger.hidden = false; const k = [at(pts[0], 1.7, 0), at(pts[0], 1, .95), ...pts.map((p) => at(p, 1, .95)), at(pts[pts.length - 1], 1.7, 0)];
    fingerAnim = finger.animate(k, { duration: 900 + pts.length * 330, iterations: 3, easing: 'ease-in-out', delay: 500, fill: 'both' }); fingerAnim.onfinish = () => { finger.hidden = true; };
  }

  // ---------- 도구 열고 닫기 ----------
  const view = $('toy-view'), home = $('panel-home'), dock = $('toy-dock');
  const pic = (id, size) => `<img src="img/${id}.webp?v=${VER}" alt="" width="${size}" height="${size}" draggable="false">`;
  let enginePromise = null, lostN = 0;
  const engine = () => (enginePromise ||= import(`./toys/world.js`).then(({ World }) => {
    const w = new World($('gl-host'), store); world = w; window.fidgetWorld = w;
    w.inset = (W, H) => (matchMedia('(orientation: landscape) and (max-height: 500px)').matches ? { t: 54, b: 8, l: 64, r: actionBox.childElementCount ? 104 : 16 } : { t: actionBox.childElementCount ? 58 : 14, r: 10, l: 10, b: H < 470 ? 70 : 84 });
    // 폰이 그림판을 거둬 가면 두 번까지는 새로 차리고, 그래도 안 되면 사진으로 바꾼다
    w.onlost = () => { const id = active; world = null; enginePromise = null; w.ro.disconnect(); w.canvas.remove(); try { w.close(); } catch (e) { console.warn(e); } if (id === 'home') return; if (++lostN > 2) { useFlat(id); return; } useFlat(id); setTimeout(() => { if (active === id) { active = ''; show(id); } }, 400); }; w.setTheme(prefs.theme); return w;
  }));
  let ticket = 0;
  async function show(id) {
    if (id === active) return; const mine = ++ticket, from = active; active = id; sound.playUiTap(); sound.vibrate(8);
    all('[data-target]', dock).forEach((b) => { const on = b.dataset.target === id; b.classList.toggle('is-active', on); if (on) { b.setAttribute('aria-current', 'page'); b.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }); } else b.removeAttribute('aria-current'); });
    hideFinger(); toy = null; document.body.dataset.theme = prefs.theme; const atHome = id === 'home';
    document.body.classList.toggle('in-toy', !atHome); home.hidden = !atHome; view.hidden = atHome;
    $('brand-title').textContent = $('toy-name').textContent = atHome ? '손끝 작업실' : NAME[id]; actionBox.replaceChildren(); skinBox.replaceChildren();
    if (atHome) { world?.close(); flatOff(); return; }
    save.open[id] = 1; saveSoon(); visited(); view.classList.add('is-loading'); world?.close(); flatOff();
    try {
      if (window.__noGL) throw new Error('no webgl');
      const [w, mod] = await Promise.all([engine(), import(`./toys/${id}.js`)]);
      if (mine !== ticket) return; if (w.lost) throw new Error('context lost');
      w.open((W) => { const t = toy = mod.default(W); document.body.dataset.theme = t.dark ? 'night' : prefs.theme; W.setTheme(document.body.dataset.theme); syncActions(); drawSkins(); const want = save.skin[id], s = t.skins?.find((q) => q.id === want && isOpen(q)) || t.skins?.[0]; if (s) { t.setSkin?.(s.id); all('.skin', skinBox).forEach((b) => b.setAttribute('aria-checked', String(b.dataset.skin === s.id))); } return t; }, id);
      requestAnimationFrame(() => { view.classList.remove('is-loading'); if (mine === ticket) showFinger(); });
    } catch (err) { console.warn(err); if (mine === ticket) useFlat(id); }
  }

  // 3D를 못 그리는 기기: 물건 사진이 눌리고 소리가 난다
  const FLAT = { bubble: 'pop', keys: 'thock', switches: 'latch', safe: 'iron', spinner: 'tick', sand: 'leaf', pond: 'drop', kalimba: 'note', cradle: 'chrome', slime: 'rubber', ink: 'leaf', dice: 'wood', musicbox: 'note', fire: 'wood', soap: 'leaf', cube: 'plastic', zip: 'tick', magnet: 'chrome', marble: 'glass', windup: 'latch', bowl: 'note', garden: 'drop' };
  let flat3d = null;
  function flatOff() { flat3d?.remove(); flat3d = null; view.classList.remove('is-flat'); }
  async function useFlat(id) {
    flatOff(); hideFinger(); view.classList.remove('is-loading'); if (id === 'home') return; view.classList.add('is-flat'); actionBox.replaceChildren(); skinBox.replaceChildren(); const { Foley } = await import(`./toys/foley.js`), f = new Foley(); toy = { skins: [] };
    const box = flat3d = document.createElement('button'); box.type = 'button'; box.className = 'flat'; box.setAttribute('aria-label', NAME[id]); box.innerHTML = pic(id, 512); view.prepend(box);
    const NOTES = [392, 440, 523.3, 587.3, 659.3, 784, 880, 1046.5]; let last = 0;
    const play = (e) => { const r = box.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height, k = FLAT[id], pan = x * 1.4 - .7; if (k === 'note') f.note(NOTES[Math.min(7, x * 8 | 0)], .7, { pan }); else if (k === 'drop') f.drop(y, .7, pan); else f.hit(k, .5 + Math.random() * .3, { pan, pitch: 1.25 - y * .5 }); box.style.setProperty('--rx', `${(.5 - y) * 16}deg`); box.style.setProperty('--ry', `${(x - .5) * 16}deg`); };
    box.onpointerdown = (e) => { box.setPointerCapture(e.pointerId); box.classList.add('down'); store.touch(); play(e); }; box.onpointermove = (e) => { if (box.classList.contains('down') && performance.now() - last > 90) { last = performance.now(); play(e); } }; box.onpointerup = box.onpointercancel = () => { box.classList.remove('down'); box.style.setProperty('--rx', '0deg'); box.style.setProperty('--ry', '0deg'); };
  }

  // ---------- 첫 화면과 서랍 ----------
  const cell = (t) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'cell' + (t.wide ? ' wide' : ''); b.dataset.target = t.id; b.innerHTML = `<span class="cell-pic">${pic(t.wide ? t.id + '-wide' : t.id, 256)}</span><strong>${t.name}</strong>${t.fresh ? '<em>새로</em>' : ''}`; b.onclick = () => { $('drawer-backdrop').hidden = true; show(t.id); }; return b; };
  // 종류별로 골라 보기: 첫 화면과 서랍이 같은 단추를 쓴다
  function chips(grid) { grid.append(...TOYS.map(cell)); const box = document.createElement('div'); box.className = 'chips'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', '종류별로 보기'); box.innerHTML = [['', '전체'], ...GROUPS].map(([g, n]) => `<button type="button" data-group="${g}" aria-pressed="${!g}">${n}</button>`).join(''); grid.before(box);
    const pick = (g) => { all('button', box).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.group === g))); all('.cell', grid).forEach((c, i) => { c.hidden = !!g && TOYS[i].group !== g; }); grid.scrollTop = 0; }; all('button', box).forEach((b) => { b.onclick = () => { pick(b.dataset.group); sound.playUiTap(); }; }); return pick; }
  chips($('home-toy-grid')); const pickDrawer = chips($('toy-grid-picker'));
  dock.innerHTML = `<button type="button" class="dock-item dock-all" id="dock-all"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="3" y="3" width="8" height="8" rx="2.4"/><rect x="13" y="3" width="8" height="8" rx="2.4"/><rect x="3" y="13" width="8" height="8" rx="2.4"/><circle cx="17" cy="17" r="4"/></svg><span>전체</span></button><button type="button" class="dock-item is-active" data-target="home" aria-current="page"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.500"/><path d="M5.500 9.500V20h13V9.500"/></svg><span>홈</span></button>` + TOYS.map((t, i) => `<button type="button" class="dock-item${!i || TOYS[i - 1].group !== t.group ? ' is-first' : ''}" data-target="${t.id}">${pic(t.id, 44)}<span>${t.name}</span></button>`).join('');
  all('[data-target]', dock).forEach((b) => { b.onclick = () => show(b.dataset.target); });
  dock.addEventListener('wheel', (e) => { if (dock.scrollWidth > dock.clientWidth && !e.deltaX) { dock.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
  function visited() { const n = TOYS.filter((t) => save.open[t.id]).length; $('home-visited-badge').textContent = `${n} / ${TOYS.length} 만져 봤어요`; all('.cell').forEach((c) => c.classList.toggle('is-visited', !!save.open[c.dataset.target])); }
  visited();
  const random = () => { const fresh = TOYS.filter((t) => t.id !== active && !save.open[t.id]), pool = fresh.length ? fresh : TOYS.filter((t) => t.id !== active); $('drawer-backdrop').hidden = true; show(pool[Math.random() * pool.length | 0].id); };
  $('home-random').onclick = $('drawer-random').onclick = random;
  $('btn-all-toys').onclick = $('dock-all').onclick = () => { pickDrawer(''); all('#toy-grid-picker .cell').forEach((c) => c.classList.toggle('is-current', c.dataset.target === active)); openSheet('drawer-backdrop', true); document.querySelector('#toy-grid-picker .is-current')?.scrollIntoView({ block: 'nearest' }); };

  // ---------- 분위기 한 번에 ----------
  const MOODS = {
    'rainy-pond': { theme: 'night', room: 'hall', tone: 'warm', toy: 'pond', mix: { rain: 68, brown: 18, wind: 22 } },
    'focus-keys': { theme: 'moss', room: 'desk', tone: 'tingle', toy: 'keys', mix: { rain: 22, brown: 55 } },
    'camp-fire': { theme: 'night', room: 'desk', tone: 'warm', toy: 'fire', mix: { brown: 15, fire: 70, wind: 20 } },
    'sleep-box': { theme: 'night', room: 'hall', tone: 'warm', toy: 'musicbox', mix: { rain: 35, brown: 40, wind: 15 }, sleep: 10, breath: true }
  };
  all('[data-ritual]').forEach((b) => { b.onclick = async () => { const m = MOODS[b.dataset.ritual]; sound.ensureContext(); setTheme(m.theme); setRoom(m.room); setTone(m.tone); savePrefs(); setAmbient(m.mix); if (m.sleep) setSleep(m.sleep); if (m.breath) setBreath(true); await show(m.toy); toy?.mood?.(); syncActions(); world?.wake(); }; });

  // ---------- 흔들기, 자판 ----------
  let shaken = 0;
  window.addEventListener('devicemotion', (e) => { const a = e.accelerationIncludingGravity; if (!a || !toy?.shake) return; const m = Math.hypot(a.x || 0, a.y || 0, a.z || 0), n = performance.now(); if (m > 21 && n - shaken > 260) { shaken = n; world?.wake(); toy.shake(Math.min(1, (m - 14) / 26)); } });
  window.addEventListener('keydown', (e) => { if (e.key === '[' || e.key === ']') { const o = ['home', ...TOYS.map((t) => t.id)]; show(o[(o.indexOf(active) + (e.key === ']' ? 1 : o.length - 1)) % o.length]); } else if (!e.repeat && !e.ctrlKey && !e.metaKey) toy?.key?.(e, true); });
  window.addEventListener('keyup', (e) => toy?.key?.(e, false));

  window.fidgetApp = { show, store, save, get toy() { return toy; } };
  // 한가할 때 엔진을 미리 받아 두면 첫 도구가 바로 열린다
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 1200)); window.addEventListener('load', () => idle(() => { import(`./toys/world.js`).catch(() => {}); }, { timeout: 4000 }));
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js').catch(() => {});
})();
