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
    ['bubble', '뽁뽁이', 'hand'], ['keys', '키캡', 'hand', 'wide'], ['pins', '핀 그림판', 'hand', 'fresh'], ['pen', '볼펜', 'hand'], ['soap', '비누 깎기', 'hand'], ['slime', '슬라임', 'hand'], ['zip', '지퍼', 'hand'], ['cube', '큐브', 'hand'], ['switches', '스위치', 'hand'], ['safe', '금고', 'hand'],
    ['blocks', '나무 블록', 'move'], ['spinner', '스피너', 'move'], ['marble', '구슬 길', 'move', 'wide'], ['windup', '태엽', 'move'], ['dice', '주사위', 'move'], ['cradle', '진자', 'move'],
    ['chime', '풍경', 'sound', 'fresh'], ['bowl', '싱잉볼', 'sound'], ['kalimba', '칼림바', 'sound'], ['musicbox', '오르골', 'sound'],
    ['mist', '김 서린 창', 'calm', 'fresh'], ['snow', '스노볼', 'calm'], ['garden', '화분', 'calm'], ['magnet', '자석', 'calm'], ['sand', '모래', 'calm'], ['pond', '연못', 'calm'], ['ink', '먹물', 'calm'], ['fire', '불멍', 'calm']
  ].map(([id, name, group, ...o]) => ({ id, name, group, wide: o.includes('wide'), fresh: o.includes('fresh') }));
  const NAME = Object.fromEntries(TOYS.map((t) => [t.id, t.name]));
  const VER = '27';

  let active = 'home';
  // ---------- 알림과 만진 횟수 ----------
  const COUNT_KEY = 'fidget_desk_count_v1';
  let taps = parseInt(load(COUNT_KEY, 0), 10) || 0, toastTimer = 0;
  const showTaps = () => { $('tap-count').textContent = taps ? taps.toLocaleString('ko-KR') + '번 만짐' : '톡 만져 보세요'; };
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
    prefs.theme = name; if (toy?.dark) name = 'night'; document.body.dataset.theme = name; $('theme-state').textContent = THEMES[prefs.theme][1].split(' ')[0];
    document.querySelector('meta[name="theme-color"]').content = THEMES[name][0]; world?.setTheme(name);
  }
  const pick = (key, v) => all(`[data-${key}]`).forEach((b) => b.setAttribute('aria-checked', String(b.dataset[key] === v)));
  let world = null, toy = null;
  setTheme(prefs.theme); pick('room', prefs.room); pick('tone', prefs.tone);
  const showHaptic = () => { const can = typeof navigator.vibrate === 'function'; btnHaptic.setAttribute('aria-pressed', String(can && prefs.haptic)); btnHaptic.disabled = !can; $('haptic-state').textContent = !can ? '이 기기는 안 돼요' : prefs.haptic ? '켜짐' : '꺼짐'; sound.setHaptic(prefs.haptic); };
  showHaptic();
  $('vol-master').value = prefs.vol; sound.setMasterVolume(prefs.vol / 100); sound.roomMode = prefs.room; sound.toneMode = prefs.tone;

  btnSound.onclick = () => { const on = btnSound.getAttribute('aria-pressed') !== 'true'; btnSound.setAttribute('aria-pressed', String(on)); sound.setEnabled(on); if (!on) world?.foley.quiet(); else sound.playUiTap(); };
  btnHaptic.onclick = () => { prefs.haptic = !prefs.haptic; showHaptic(); savePrefs(); sound.vibrate(18); sound.playUiTap(); };
  btnTheme.onclick = () => { const o = Object.keys(THEMES); setTheme(o[(o.indexOf(prefs.theme) + 1) % o.length]); savePrefs(); toast(THEMES[prefs.theme][1]); sound.playUiTap(); };
  // 되풀이는 창에서 켜고, 켜진 동안에만 위쪽에 멈추는 단추가 생긴다
  const live = $('loop-live');
  btnLoop.onclick = live.onclick = () => sound.toggleLoop((state) => {
    const on = state === 'recording' || state === 'playing'; live.hidden = !on; live.classList.toggle('is-recording', state === 'recording'); live.classList.toggle('is-playing', state === 'playing');
    btnLoop.setAttribute('aria-pressed', String(on)); $('loop-state').textContent = state === 'recording' ? '담는 중' : state === 'playing' ? '되풀이 중' : '6초 담기'; if (state === 'recording') closeSheets();
    toast({ recording: '지금부터 6초 동안 소리를 담아요', playing: '담은 소리를 되풀이해요. 위쪽 빨간 단추로 멈춰요', unsupported: '이 브라우저에서는 소리를 담을 수 없어요', idle: '되풀이를 멈췄어요' }[state]);
  });

  // ---------- 뒤로 가기: 열린 창 닫기 → 첫 화면 → 나가기 ----------
  // 화면 깊이만큼 기록을 쌓아 둔다. 첫 화면 0, 장난감 1, 그 위에 창이 열리면 하나 더
  const SHEETS = ['mixer-backdrop', 'drawer-backdrop', 'note-backdrop'], sheetOpen = () => SHEETS.some((id) => !$(id).hidden);
  let deep = history.state?.d || 0, going = false;
  function track() {
    if (going) return; const want = (active === 'home' ? 0 : 1) + (sheetOpen() ? 1 : 0), url = active === 'home' ? location.pathname : `#${active}`;
    try { if (want < deep) { going = true; history.go(want - deep); setTimeout(() => { if (going) { going = false; deep = history.state?.d || 0; } }, 500); return; } while (deep < want) history.pushState({ d: ++deep }, '', url); if (location.hash !== (active === 'home' ? '' : url)) history.replaceState({ d: deep }, '', url); } catch (_) {}
  }
  window.addEventListener('popstate', (e) => {
    deep = e.state?.d || 0; if (going) { going = false; track(); return; }
    if (sheetOpen()) SHEETS.forEach((id) => { $(id).hidden = true; }); else if (active !== 'home' && deep < 1) show('home'); else if (active === 'home' && NAME[location.hash.slice(1)]) show(location.hash.slice(1)); track();
  });

  // ---------- 배경 소리 ----------
  const openSheet = (id, on) => { $(id).hidden = !on; $(id).firstElementChild.style.transform = ''; sound.playUiTap(); track(); };
  function closeSheets() { SHEETS.forEach((id) => { $(id).hidden = true; }); track(); }
  btnMixer.onclick = $('home-open-mixer').onclick = () => openSheet('mixer-backdrop', true);
  $('mixer-close').onclick = () => openSheet('mixer-backdrop', false);
  $('drawer-close').onclick = () => openSheet('drawer-backdrop', false);
  for (const id of SHEETS) {
    const back = $(id), sheet = back.firstElementChild, grab = sheet.querySelector('.grab'); let y0 = 0, on = false; back.addEventListener('click', (e) => { if (e.target === back) openSheet(id, false); });
    // 손잡이를 잡고 아래로 내려 닫기
    grab.onpointerdown = (e) => { on = true; y0 = e.clientY; grab.setPointerCapture(e.pointerId); }; grab.onpointermove = (e) => { if (on) sheet.style.transform = `translateY(${Math.max(0, e.clientY - y0)}px)`; };
    grab.onpointerup = (e) => { if (!on) return; on = false; if (e.clientY - y0 > 60 || Math.abs(e.clientY - y0) < 6) openSheet(id, false); else sheet.style.transform = ''; }; grab.onpointercancel = () => { on = false; sheet.style.transform = ''; };
  }
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheets(); });
  const badge = () => btnMixer.classList.toggle('is-on', sound.getActiveAmbientCount() > 0);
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
  let flat = false, waveCol = '#fff', waveTheme = '';
  // 조용할 때는 가끔만 들여다보고, 소리가 날 때는 1초에 서른 번 그린다
  function drawWave() {
    const data = document.hidden ? null : sound.getWaveformData(); let loud = 0; if (data) for (let i = 0; i < data.length; i += 4) loud = Math.max(loud, Math.abs(data[i] - 128));
    const quiet = document.hidden || (loud < 1 && !breathOn); setTimeout(() => requestAnimationFrame(drawWave), quiet ? 140 : 20);
    if (document.hidden || (quiet && flat && waveTheme === document.body.dataset.theme && wave.width === (wave.clientWidth * Math.min(devicePixelRatio || 1, 2) | 0))) return; flat = loud < 1;
    if (waveTheme !== document.body.dataset.theme) { waveTheme = document.body.dataset.theme; waveCol = getComputedStyle(document.body).getPropertyValue('--wave').trim(); }
    const d = Math.min(devicePixelRatio || 1, 2), w = wave.clientWidth * d | 0, h = wave.clientHeight * d | 0; if (!w || !h) return; if (wave.width !== w || wave.height !== h) { wave.width = w; wave.height = h; }
    wx.clearRect(0, 0, w, h); wx.strokeStyle = wx.fillStyle = waveCol;
    if (breathOn) { const q = ((performance.now() - breathStart) % 8000) / 8000, on = q < .5, k = .5 - .5 * Math.cos((on ? q * 2 : 2 - q * 2) * Math.PI); cue.textContent = on ? '천천히 들이마시기' : '편안하게 내쉬기'; const bw = w * (.14 + k * .86); wx.globalAlpha = .28; wx.fillRect((w - bw) / 2, 0, bw, h); wx.globalAlpha = 1; }
    wx.globalAlpha = .75; wx.lineWidth = 1.6 * d; wx.beginPath();
    if (data && loud) for (let i = 0; i < data.length; i++) { const e = Math.sin(i / (data.length - 1) * Math.PI), y = h / 2 + (data[i] - 128) / 128 * h * e; i ? wx.lineTo(i / (data.length - 1) * w, y) : wx.moveTo(0, y); } else { wx.moveTo(0, h / 2); wx.lineTo(w, h / 2); }
    wx.stroke(); wx.globalAlpha = 1;
  }
  drawWave();

  // ---------- 도구별로 남는 것: 고른 재질, 만진 양, 모은 것 ----------
  const SAVE_KEY = 'fidget_toys_v1';
  const save = { stars: {}, recent: [], use: {}, skin: {}, data: {}, open: {}, did: {}, note: {}, worn: {}, daily: {}, ...load(SAVE_KEY, {}) };
  let saveTimer = 0; const saveSoon = () => { if (!saveTimer) saveTimer = setTimeout(() => { saveTimer = 0; keep(SAVE_KEY, save); keep(COUNT_KEY, String(taps)); }, 700); };
  window.addEventListener('pagehide', () => { keep(SAVE_KEY, save); keep(COUNT_KEY, String(taps)); });
    const store = {
    touch() { taps++; showTaps(); saveSoon(); hideFinger(); const n = performance.now(); beats.push(n); while (n - beats[0] > 5000) beats.shift(); checkNotes(); },
    // 수첩에 적을 일이 일어났다고 알린다
    find(k) { const o = (save.did[active] ||= {}); o[k] = (o[k] || 0) + 1; saveSoon(); checkNotes(); },
    // 만진 만큼 쌓이고, 다 차면 잠긴 재질이 열린다
    use(n = 1) { const id = active, before = save.use[id] || 0, now = save.use[id] = before + n; saveSoon(); for (const s of toy?.skins || []) if (s.need && before < s.need && now >= s.need) unlock(s); ring(); },
    used: () => save.use[active] || 0,
    get: (k, d) => save.data[active]?.[k] ?? d,
    set(k, v) { (save.data[active] ||= {})[k] = v; saveSoon(); checkNotes(); },
    mem(v) { if (v) keep('fidget_draw_v1', v); else return load('fidget_draw_v1', null); },
    toast(msg) { toast(msg); said = msg; checkNotes(); }, sync: () => syncActions()
  };
  const isOpen = (s) => !s.need || (save.use[active] || 0) >= s.need || full(active);

  // ---------- 발견 수첩: 도구마다 세 가지. 셋을 다 찾으면 잠긴 재질이 바로 열린다 ----------
  const NOTES = window.FIDGET_NOTES || {}, beats = []; let said = '', noteSoon = 0;
  const found = (id) => save.note[id] || 0, countNotes = (id) => [1, 2, 4].filter((b) => found(id) & b).length, full = (id) => !!NOTES[id] && found(id) === 7;
  const allNotes = () => TOYS.reduce((n, t) => n + countNotes(t.id), 0), today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  function look(id) { const did = save.did[id] || {}, e = { say: id === active ? said : '', did: (k) => did[k] || 0, burst: id === active ? beats.length : 0, skins: (save.worn[id] || []).length }; let bits = found(id); (NOTES[id] || []).forEach((q, i) => { try { if (q[2](save.data[id] || {}, e)) bits |= 1 << i; } catch (_) {} }); return bits; }
  // 도구가 띄운 글을 먼저 읽을 수 있게 한 박자 쉬고 알린다
  function checkNotes() { if (noteSoon || active === 'home' || full(active)) return; const id = active; noteSoon = setTimeout(() => { noteSoon = 0; if (id !== active) return; const old = found(id), now = look(id); if (now === old) return; save.note[id] = now; saveSoon(); noteMark(); const i = [0, 1, 2].find((k) => now & (1 << k) && !(old & (1 << k))); setTimeout(() => celebrate(id, i), toastUp() ? 1500 : 150); }, 220); }
  const toastUp = () => $('toast-banner').classList.contains('is-visible');
  function celebrate(id, i) {
    const d = save.daily, mine = d.day === today() && d.toy === id && d.i === i; if (mine && !d.done) { d.done = 1; d.days = (d.days || 0) + 1; saveSoon(); }
    if (id !== active) return; toast(full(id) ? `${NAME[id]} 세 가지를 다 찾았어요. 재질이 모두 열렸어요` : `${mine ? '오늘의 놀이' : '수첩에 적었어요'}: ${NOTES[id][i][0]}`); [0, 90, 200].forEach((t, k) => setTimeout(() => sound.playKalimba([784, 1046.5, 1568][k], true, (k - 1) * .3), t)); sound.vibrate([10, 50, 14]); if (full(id)) ring(); const b = $('btn-note'); b.classList.remove('is-new'); void b.offsetWidth; b.classList.add('is-new');
  }
  function noteMark() { const id = active, n = countNotes(id); $('btn-note').hidden = id === 'home' || !NOTES[id]; $('note-count').textContent = `${n}/3`; $('btn-note').setAttribute('aria-label', `발견 수첩, ${NAME[id] || ''} ${n}개 찾음`); all('.cell').forEach((c) => { c.classList.toggle('is-full', full(c.dataset.target)); }); }
  let noteTab = 0;
  function drawNotes(one) {
    const box = $('note-list'), row = (id) => `<section class="note-toy${full(id) ? ' is-full' : ''}"><button type="button" class="note-head" data-go="${id}">${pic(id, 56)}<strong>${NAME[id]}</strong><span>${countNotes(id)}/3</span></button><ul>${NOTES[id].map((q, i) => { const on = found(id) & (1 << i); return `<li class="${on ? 'is-on' : ''}"><i aria-hidden="true"></i><div><strong>${q[0]}</strong><span>${q[1]}</span></div></li>`; }).join('')}</ul></section>`;
    noteTab = one ? 1 : 0; $('note-title').textContent = one ? `${NAME[active]} 수첩` : `발견 수첩 ${allNotes()} / ${TOYS.length * 3}`; $('note-all').hidden = !one;
    box.innerHTML = one ? row(active) + `<p class="note-tip">${full(active) ? '다 찾았어요. 재질이 모두 열려 있어요.' : '셋을 다 찾으면 잠긴 재질이 바로 열려요.'}</p>` : [...TOYS].sort((a, b) => !!save.open[b.id] - !!save.open[a.id]).map((t) => (save.open[t.id] ? row(t.id) : `<section class="note-toy is-new"><button type="button" class="note-head" data-go="${t.id}">${pic(t.id, 56)}<strong>${t.name}</strong><span>아직 안 열어 봤어요</span></button></section>`)).join('');
    all('[data-go]', box).forEach((b) => { b.onclick = () => { const id = b.dataset.go; $('note-backdrop').hidden = true; if (id === active) { track(); sound.playUiTap(); } else show(id); }; }); $('note-backdrop').firstElementChild.scrollTop = 0;
  }
  $('btn-note').onclick = () => { drawNotes(true); openSheet('note-backdrop', true); };
  $('home-visited-badge').onclick = () => { drawNotes(false); openSheet('note-backdrop', true); };
  $('note-all').onclick = () => { drawNotes(false); sound.playUiTap(); };
  $('note-close').onclick = () => openSheet('note-backdrop', false);
  // 오늘의 놀이: 아직 못 찾은 것 가운데 하루에 하나. 처음 온 사람에게는 보이지 않는다
  function drawDaily() {
    const box = $('home-daily'), d = save.daily; if (!Object.keys(save.open).length) { box.hidden = true; return; }
    if (d.day !== today()) { const pool = TOYS.flatMap((t) => (NOTES[t.id] || []).map((_, i) => [t.id, i]).filter(([id, i]) => !(found(id) & (1 << i)))), easy = pool.filter((q) => q[1] < 2), from = easy.length ? easy : pool, q = from[Math.random() * from.length | 0]; Object.assign(d, { day: today(), toy: q?.[0] || '', i: q?.[1] ?? 0, done: 0 }); saveSoon(); }
    box.hidden = !d.toy; if (!d.toy) return; const q = NOTES[d.toy][d.i]; box.classList.toggle('is-done', !!d.done); box.innerHTML = `${pic(d.toy, 72)}<span><small>${d.done ? `오늘의 놀이를 마쳤어요. 지금까지 ${d.days}일` : '오늘의 놀이'}</small><strong>${NAME[d.toy]}: ${q[0]}</strong><em>${d.done ? '내일 새 놀이가 나와요' : q[1]}</em></span>`; box.onclick = () => show(d.toy);
  }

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
  function chooseSkin(id) { save.skin[active] = id; const wn = (save.worn[active] ||= []); if (!wn.includes(id)) wn.push(id); checkNotes(); saveSoon(); toy.setSkin?.(id); all('.skin', skinBox).forEach((b) => b.setAttribute('aria-checked', String(b.dataset.skin === id))); world?.wake(); }
  function unlock(s) {
    ring(); const b = skinBox.querySelector(`[data-skin="${s.id}"]`); b?.classList.add('just-open'); setTimeout(() => b?.classList.remove('just-open'), 1600);
    toast(`새로 열렸어요: ${s.name}`); [0, 110, 230].forEach((d, i) => setTimeout(() => sound.playKalimba([659.3, 880, 1318.5][i], true, (i - 1) * .3), d)); sound.vibrate([12, 60, 18]);
  }
  function syncActions() {
    actionBox.replaceChildren(...(toy?.actions || []).filter((a) => !a.when || a.when()).map((a) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn small' + (a.accent ? ' accent' : ''); b.textContent = typeof a.label === 'function' ? a.label() : a.label; b.dataset.act = a.id; if (a.on) b.setAttribute('aria-pressed', String(!!a.on())); b.onclick = () => { sound.ensureContext(); if (world) world.touched = performance.now(); store.find(a.id); a.run(); world?.wake(); if (a.on) b.setAttribute('aria-pressed', String(!!a.on())); if (typeof a.label === 'function') b.textContent = a.label(); }; return b; }));
  }

  // ---------- 처음 여는 도구: 손끝 그림이 한 번 시범을 보인다 ----------
  const finger = $('finger'); let fingerAnim = null;
  function hideFinger() { if (finger.hidden) return; fingerAnim?.cancel(); finger.hidden = true; }
  function showFinger() {
    if (save.use[active] || !toy.hint || !world || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const V = world.key.position.constructor, pts = toy.hint.map((q) => world.px(new V(...q))), at = ([x, y], s, o) => ({ transform: `translate(${x}px,${y}px) scale(${s})`, opacity: o });
    finger.hidden = false; const k = [at(pts[0], 1.7, 0), at(pts[0], 1, .95), ...pts.map((p) => at(p, 1, .95)), at(pts[pts.length - 1], 1.7, 0)];
    fingerAnim = finger.animate(k, { duration: 900 + pts.length * 300, iterations: 2, easing: 'ease-in-out', delay: 500, fill: 'both' }); fingerAnim.onfinish = () => { finger.hidden = true; };
  }

  // ---------- 도구 열고 닫기 ----------
  const view = $('toy-view'), home = $('panel-home'), dock = $('toy-dock'), wait = $('toy-wait');
  const pic = (id, size) => `<img src="img/${id}.webp?v=${VER}" alt="" width="${size}" height="${size}" draggable="false">`;
  let enginePromise = null, lostN = 0;
  const engine = () => (enginePromise ||= import(`./toys/world.js`).then(({ World }) => {
    const w = new World($('gl-host'), store); world = w; window.fidgetWorld = w;
    w.inset = (W, H) => (matchMedia('(orientation: landscape) and (max-height: 500px)').matches ? { t: 54, b: 8, l: 64, r: actionBox.childElementCount ? 104 : 16 } : { t: actionBox.childElementCount ? 58 : 14, r: 10, l: 10, b: H < 470 ? 70 : 84 });
    // 폰이 그림판을 거둬 가면 두 번까지는 새로 차리고, 그래도 안 되면 사진으로 바꾼다
    w.onlost = () => { const id = active; world = null; enginePromise = null; w.ro.disconnect(); w.canvas.remove(); try { w.close(); } catch (e) { console.warn(e); } if (id === 'home') return; if (++lostN > 2) { useFlat(id); return; } useFlat(id); setTimeout(() => { if (active === id) { active = ''; show(id); } }, 400); }; w.setTheme(prefs.theme); return w;
  }));
  // 손가락이 닿는 순간부터 받기 시작하면 떼기 전에 준비가 끝난다
  const ready = (id) => { engine().catch(() => {}); import(`./toys/${id}.js`).catch(() => {}); };
  document.addEventListener('pointerdown', (e) => { const b = e.target.closest?.('[data-target]'); if (b && NAME[b.dataset.target] && !window.__noGL) ready(b.dataset.target); }, { passive: true });
  document.addEventListener('touchstart', () => {}, { passive: true }); // 아이폰에서 눌린 모양이 바로 나오게 한다
  for (const k of ['gesturestart', 'dblclick']) document.addEventListener(k, (e) => e.preventDefault()); // 두 손가락으로 만질 때 화면이 커지지 않게
  let ticket = 0;
  async function show(id) {
    if (id === active) { track(); return; } const mine = ++ticket, from = active; active = id; if (navigator.userActivation?.hasBeenActive !== false) { sound.playUiTap(); sound.vibrate(9); }
    all('[data-target]', dock).forEach((b) => { const on = b.dataset.target === id; b.classList.toggle('is-active', on); if (on) { b.setAttribute('aria-current', 'page'); centerDock(b, from !== 'home'); } else b.removeAttribute('aria-current'); });
    hideFinger(); toy = null; document.body.dataset.theme = prefs.theme; const atHome = id === 'home'; $('btn-all-toys').setAttribute('aria-label', atHome ? '도구 서랍 열기' : '첫 화면으로');
    document.body.classList.toggle('in-toy', !atHome); home.hidden = !atHome; view.hidden = atHome;
    $('brand-title').textContent = $('toy-name').textContent = atHome ? '손끝 작업실' : NAME[id]; actionBox.replaceChildren(); skinBox.replaceChildren(); track();
    $('favorite').hidden = atHome;
    $('favorite').setAttribute('aria-pressed', String(!!save.stars[id]));
    said = ''; beats.length = 0; noteMark(); if (atHome) { drawDaily(); visited(); wait.hidden = true; world?.close(); flatOff(); return; }
    save.recent = [id, ...save.recent.filter(key => key !== id)].slice(0, 8);
    save.open[id] = 1; saveSoon(); visited(); view.classList.add('is-loading'); wait.src = `img/${id}.webp?v=${VER}`; wait.hidden = false; world?.close(); flatOff();
    try {
      if (window.__noGL) throw new Error('no webgl');
      const [w, mod] = await Promise.all([engine(), import(`./toys/${id}.js`)]);
      if (mine !== ticket) return; if (w.lost) throw new Error('context lost');
      w.open((W) => { const t = toy = mod.default(W); document.body.dataset.theme = t.dark ? 'night' : prefs.theme; W.setTheme(document.body.dataset.theme); syncActions(); drawSkins(); const want = save.skin[id], s = t.skins?.find((q) => q.id === want && isOpen(q)) || t.skins?.[0]; if (s) { t.setSkin?.(s.id); all('.skin', skinBox).forEach((b) => b.setAttribute('aria-checked', String(b.dataset.skin === s.id))); } return t; }, id);
      requestAnimationFrame(() => { if (mine !== ticket) return; view.classList.remove('is-loading'); wait.hidden = true; if (mine === ticket) showFinger(); });
    } catch (err) { console.warn(err); if (mine === ticket) useFlat(id); }
  }

  // 3D를 못 그리는 기기: 물건 사진이 눌리고 소리가 난다
  const FLAT = { bubble: 'pop', keys: 'thock', switches: 'latch', safe: 'iron', spinner: 'tick', sand: 'leaf', pond: 'drop', kalimba: 'note', cradle: 'chrome', slime: 'rubber', ink: 'leaf', dice: 'wood', musicbox: 'note', fire: 'wood', soap: 'leaf', cube: 'plastic', zip: 'tick', magnet: 'chrome', marble: 'glass', windup: 'latch', bowl: 'note', garden: 'drop', snow: 'glass', blocks: 'wood', pen: 'latch', pins: 'tick', chime: 'note', mist: 'drop' };
  let flat3d = null;
  function flatOff() { flat3d?.remove(); flat3d = null; view.classList.remove('is-flat'); }
  async function useFlat(id) {
    flatOff(); hideFinger(); wait.hidden = true; view.classList.remove('is-loading'); if (id === 'home') return; view.classList.add('is-flat'); actionBox.replaceChildren(); skinBox.replaceChildren(); const { Foley } = await import(`./toys/foley.js`), f = new Foley(); toy = { skins: [] };
    const box = flat3d = document.createElement('button'); box.type = 'button'; box.className = 'flat'; box.setAttribute('aria-label', NAME[id]); box.innerHTML = pic(id, 512); view.prepend(box);
    const NOTES = [392, 440, 523.3, 587.3, 659.3, 784, 880, 1046.5]; let last = 0;
    const play = (e) => { const r = box.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height, k = FLAT[id], pan = x * 1.4 - .7; if (k === 'note') f.note(NOTES[Math.min(7, x * 8 | 0)], .7, { pan }); else if (k === 'drop') f.drop(y, .7, pan); else f.hit(k, .5 + Math.random() * .3, { pan, pitch: 1.25 - y * .5 }); box.style.setProperty('--rx', `${(.5 - y) * 16}deg`); box.style.setProperty('--ry', `${(x - .5) * 16}deg`); };
    box.onpointerdown = (e) => { box.setPointerCapture(e.pointerId); box.classList.add('down'); store.touch(); play(e); }; box.onpointermove = (e) => { if (box.classList.contains('down') && performance.now() - last > 90) { last = performance.now(); play(e); } }; box.onpointerup = box.onpointercancel = () => { box.classList.remove('down'); box.style.setProperty('--rx', '0deg'); box.style.setProperty('--ry', '0deg'); };
  }

  // ---------- 첫 화면과 서랍 ----------
  const cell = (t) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'cell' + (t.wide ? ' wide' : ''); b.dataset.target = t.id; b.innerHTML = `<span class="cell-pic">${pic(t.wide ? t.id + '-wide' : t.id, 256)}</span><strong>${t.name}</strong>${t.fresh ? '<em>새로</em>' : ''}`; b.onclick = () => { $('drawer-backdrop').hidden = true; show(t.id); }; return b; };
  // 종류별로 골라 보기: 첫 화면과 서랍이 같은 단추를 쓴다
  function chips(grid) { grid.append(...TOYS.map(cell)); const box = document.createElement('div'); box.className = 'chips'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', '종류별로 보기'); box.innerHTML = [['', '전체'], ['stars', '★ 즐겨찾기'], ['recent', '최근'], ['new', '안 연 도구'], ...GROUPS].map(([g, n]) => `<button type="button" data-group="${g}" aria-pressed="${!g}">${n}</button>`).join(''); grid.before(box);
    const cells = all('.cell', grid);
    const empty = document.createElement('p');
    empty.className = 'empty-tray';
    empty.setAttribute('role', 'status');
    grid.append(empty);
    let selected = '';
    function pick(g = selected) {
      selected = g;
      all('button', box).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.group === g)));
      const matches = t => {
        if (g === 'recent') return save.recent.includes(t.id);
        if (g === 'stars') return save.stars[t.id];
        if (g === 'new') return !save.open[t.id];
        return !g || t.group === g;
      };
      const order = [...cells];
      if (g === 'recent') order.sort((a,b) => save.recent.indexOf(a.dataset.target) - save.recent.indexOf(b.dataset.target));
      cells.forEach((c,i) => {
        c.hidden = !matches(TOYS[i]);
        c.classList.toggle('starred', !!save.stars[c.dataset.target]);
      });
      grid.prepend(...order);
      empty.hidden = order.some(c => !c.hidden);
      empty.textContent = empty.hidden ? '' : g === 'stars' ? '도구를 열고 위쪽 별을 눌러 담아 보세요.' : g === 'recent' ? '도구를 열면 최근 8개가 여기에 모여요.' : '모든 도구를 열어 봤어요!';
      grid.scrollTop = 0;
    }
    all('button', box).forEach(b => { b.onclick = () => { pick(b.dataset.group); sound.playUiTap(); }; });
    pick();
    return pick;
  }

  $('favorite').onclick = () => {
    const on = !save.stars[active];
    if (on) save.stars[active] = true;
    else delete save.stars[active];
    $('favorite').setAttribute('aria-pressed', String(on));
    saveSoon();
    sound.playUiTap();
    toast(on ? '서랍의 즐겨찾기에 담았어요' : '즐겨찾기에서 뺐어요');
  };
  const pickHome = chips($('home-toy-grid')); const pickDrawer = chips($('toy-grid-picker'));
  dock.innerHTML = `<button type="button" class="dock-item dock-all" id="dock-all"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="3" y="3" width="8" height="8" rx="2.4"/><rect x="13" y="3" width="8" height="8" rx="2.4"/><rect x="3" y="13" width="8" height="8" rx="2.4"/><circle cx="17" cy="17" r="4"/></svg><span>전체</span></button><div class="dock-row" id="dock-row"><button type="button" class="dock-item is-active" data-target="home" aria-current="page"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.500"/><path d="M5.500 9.500V20h13V9.500"/></svg><span>홈</span></button>` + TOYS.map((t, i) => `<button type="button" class="dock-item${!i || TOYS[i - 1].group !== t.group ? ' is-first' : ''}" data-target="${t.id}">${pic(t.id, 44)}<span>${t.name}</span></button>`).join('') + '</div>';
  all('[data-target]', dock).forEach((b) => { b.onclick = () => show(b.dataset.target); });
  const row = $('dock-row'), edge = () => { const v = row.scrollHeight > row.clientHeight + 2, p = v ? row.scrollTop : row.scrollLeft, m = v ? row.scrollHeight - row.clientHeight : row.scrollWidth - row.clientWidth; row.classList.toggle('more-a', p > 4); row.classList.toggle('more-b', p < m - 4); };
  row.addEventListener('scroll', edge, { passive: true }); new ResizeObserver(edge).observe(row);
  row.addEventListener('wheel', (e) => { if (row.scrollWidth > row.clientWidth && !e.deltaX) { row.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
  function centerDock(b, smooth) { const r = row.getBoundingClientRect(), q = b.getBoundingClientRect(); row.scrollTo({ left: row.scrollLeft + q.left - r.left - (r.width - q.width) / 2, top: row.scrollTop + q.top - r.top - (r.height - q.height) / 2, behavior: smooth ? 'smooth' : 'auto' }); }
  function visited() { if (active === 'home') pickHome(); const n = TOYS.filter((t) => save.open[t.id]).length; $('home-visited-badge').textContent = n ? `발견 수첩 ${allNotes()} / ${TOYS.length * 3}` : `도구 ${TOYS.length}가지`; all('.cell').forEach((c) => c.classList.toggle('is-visited', !!save.open[c.dataset.target])); }
  // 예전부터 쓰던 사람은 그동안 한 일을 조용히 옮겨 적는다
  for (const t of TOYS) if (save.open[t.id]) save.note[t.id] = look(t.id); visited(); noteMark(); drawDaily();
  const random = () => { const fresh = TOYS.filter((t) => t.id !== active && !save.open[t.id]), pool = fresh.length ? fresh : TOYS.filter((t) => t.id !== active); $('drawer-backdrop').hidden = true; show(pool[Math.random() * pool.length | 0].id); };
  $('home-random').onclick = $('drawer-random').onclick = random;
  $('btn-all-toys').onclick = () => (active === 'home' ? openDrawer() : show('home'));
  $('dock-all').onclick = () => openDrawer();
  function openDrawer() { pickDrawer(''); all('#toy-grid-picker .cell').forEach((c) => c.classList.toggle('is-current', c.dataset.target === active)); openSheet('drawer-backdrop', true); document.querySelector('#toy-grid-picker .is-current')?.scrollIntoView({ block: 'nearest' }); }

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
  window.addEventListener('keydown', (e) => { if (sheetOpen()) return; if (e.key === '[' || e.key === ']') { const o = ['home', ...TOYS.map((t) => t.id)]; show(o[(o.indexOf(active) + (e.key === ']' ? 1 : o.length - 1)) % o.length]); } else if (!e.repeat && !e.ctrlKey && !e.metaKey) toy?.key?.(e, true); });
  window.addEventListener('keyup', (e) => toy?.key?.(e, false));

  window.fidgetApp = { show, store, save, get toy() { return toy; } };
  // 주소 끝에 장난감 이름이 붙어 있으면 바로 연다. 안내 쪽에서 이어지는 길이다
  const first = location.hash.slice(1); if (NAME[first]) { if (!deep) history.replaceState({ d: 0 }, '', location.pathname); show(first); } else track();
  window.addEventListener('hashchange', () => { const id = location.hash.slice(1); if (NAME[id] && id !== active) show(id); });
  // 첫 화면이 다 뜬 다음 한가할 때 작업대를 미리 차려 두면 첫 장난감이 바로 열린다
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 1200)); window.addEventListener('load', () => setTimeout(() => idle(() => { if (!window.__noGL && !navigator.connection?.saveData) engine().catch(() => {}); }, { timeout: 4000 }), 600));
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js').catch(() => {});
})();
